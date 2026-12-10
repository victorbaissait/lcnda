/* LCNDA — 🗺 Carte : les 20 ajouts de la colonne « Affichage » (rien dans la barre du haut).
 *  Affichage (un à la fois, lettres O à X ; app-carte.js : state.mapDisplay) :
 *   O ⚪ Cercles proportionnels (taille = nombre d'événements du lieu) · P ⬢ Alvéoles (hexagones) ·
 *   Q 👤 Un point par personne (naissance ou décès, au choix) · R 〰 Lignes de vie (naissance → mariage → décès) ·
 *   S 🔤 Couleur par nom (légende des noms les plus fréquents) · T 🌳 Couleur par branche (côté du père / de la mère, ou les
 *   4 quartiers des grands-parents) · U 🪜 Couleur par génération · V 🕰 Couleur par siècle ou période ·
 *   W ◌ Contour des branches (une enveloppe autour des lieux de chaque branche) ·
 *   X ◎ Anneaux de distance (10 / 25 / 50 km, réglables, autour du lieu d'origine choisi avec le choix de lieu commun).
 *  Options (cumulables) : № Sosa · ⬆ ancêtres directs seulement · 🏷 noms des lieux · ⏳ âge au décès (nuancé) ·
 *   ✅ fiabilité (plein = sourcé, creux = sans source, pointillé = hypothèse) · 🏛 frontières de l'époque (CShapes et cartes
 *   anciennes, comme « Avec les frontières de l'époque ») · ⛪ provinces et diocèses de 1789 (contours livrés) ·
 *   📏 échelle et nord · 🔭 petite carte d'ensemble · 🖨 mode impression (fond clair, grands textes, légende complète, A4).
 * Tout se dessine sur un canvas ou en SVG ; les regroupements (par lieu, par hexagone, enveloppes, contours) sont gardés en
 * mémoire : un déplacement de la carte ne refait que le dessin (4 000 événements et plus).
 * Couleurs : celles de « Couleurs de la carte » (app-carte-couleurs.js) ; la seule couleur à soi (les anneaux) passe par
 * UI.colorField. Réglages : localStorage « genealogie-map-options » (le même que Regrouper, Camembert, Légende…).
 * Données des personnes : cartes_perso&op=map_people (lib/carte_ajouts.php, lecture seule). Essai : tests/test-carte-affichages.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const k of ['mapSetup', 'mapDraw', 'mapAfterDraw', 'mapLegendRows']) ext[k] = ext[k] || [];
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, S = () => A().state || {}, KC = () => window.LCNDA_CARTE_COULEURS, PARTS = () => window.LCNDA_PARTS || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = (n, d = 0) => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n, {maximumFractionDigits: d}) : Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d}));
    const pl = (n, one) => (A().plural ? A().plural(n, one) : `${n} ${one}`);
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const isF = Number.isFinite;
    const OPT_KEY = 'genealogie-map-options';
    const DEF = {personPlace: 'birth', branchMode: 'side', period: 100, rings: [10, 25, 50], ringColor: '#c2255c', origin: null, provLevel: 'provinces'};
    const raw = () => { try { const v = JSON.parse(localStorage.getItem(OPT_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const opts = () => ({...DEF, ...raw()});
    const setOpts = patch => { try { localStorage.setItem(OPT_KEY, JSON.stringify({...raw(), ...patch})); } catch (_) {} };
    const on = k => !!raw()[k];
    const hex = c => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : '#c2255c');
    const redraw = () => { if (S().module === 'carte' && document.getElementById('map-stage')) (PARTS().drawMap || A().drawMap)?.(); };
    const residebar = () => { A().persistUiState?.(); A().renderSidebar?.(); };

    /* ═════ les affichages et les options (la colonne de gauche les montre : app-carte.js) ═════ */
    const MODES = [
        ['prop', 'O', '⚪', 'Cercles proportionnels', 'La taille de chaque cercle suit le nombre d’événements du lieu'],
        ['hex', 'P', '⬢', 'Alvéoles', 'Les événements comptés par hexagone : plus c’est foncé, plus il y en a'],
        ['person', 'Q', '👤', 'Un point par personne', 'Le lieu de naissance ou de décès de chaque personne, au choix'],
        ['lines', 'R', '〰', 'Lignes de vie', 'Naissance → mariage → décès de chaque personne, en traits fins'],
        ['surname', 'S', '🔤', 'Couleur par nom', 'Chaque lieu en parts colorées selon les noms de famille ; la légende donne les plus fréquents'],
        ['branch', 'T', '🌳', 'Couleur par branche', 'Côté du père ou de la mère, ou les quartiers des 4 grands-parents'],
        ['gen', 'U', '🪜', 'Couleur par génération', 'G1 = la personne de départ, G2 ses parents, G3 ses grands-parents…'],
        ['century', 'V', '🕰', 'Couleur par siècle', 'Chaque événement coloré selon son siècle ou sa période'],
        ['hull', 'W', '◌', 'Contour des branches', 'Une enveloppe autour des lieux de chaque branche'],
        ['rings', 'X', '◎', 'Anneaux de distance', 'Des cercles à 10, 25 et 50 km (réglables) autour du lieu d’origine de la famille'],
    ];
    /** ces affichages remplacent les marqueurs (les anneaux gardent les marqueurs) */
    const CANVAS = ['prop', 'hex', 'person', 'lines', 'surname', 'branch', 'gen', 'century', 'hull'];
    const OPTIONS = [
        ['sosa', '№', 'Numéros Sosa', 'Le numéro Sosa à côté des points des ancêtres directs'],
        ['ancestors', '⬆', 'Ancêtres directs seulement', 'Seulement les événements des ancêtres directs (Sosa) de la personne de départ'],
        ['labels', '🏷', 'Noms des lieux', 'Le nom des lieux les plus importants, sans chevauchement'],
        ['age', '⏳', 'Âge au décès', 'Plus le point est foncé, plus les personnes sont mortes âgées'],
        ['reliab', '✅', 'Fiabilité', 'Point plein = sourcé ; creux = sans source ; pointillé = hypothèse'],
        ['borders', '🏛', 'Frontières de l’époque', 'Les pays de l’année montrée (Animation, filtre des années ou milieu de la période), sous les points'],
        ['provinces', '⛪', 'Provinces et diocèses (1789)', 'Les provinces ou les diocèses de 1789 en fond (contours livrés avec l’app)'],
        ['scale', '📏', 'Échelle et nord', 'Une barre d’échelle et la flèche du nord'],
        ['minimap', '🔭', 'Petite carte d’ensemble', 'Une petite carte de tous les points dans un coin, avec le cadre de la vue (clic = y aller)'],
        ['print', '🖨', 'Mode impression', 'Fond clair, grands textes, légende complète ; prêt pour une feuille A4'],
    ];
    const active = () => { const st = S(); return CANVAS.includes(st.mapDisplay) && !['life', 'cemetery', 'mine', 'photos'].includes(st.mapMode); };
    const isMine = () => ['life', 'cemetery', 'mine', 'photos'].includes(S().mapMode);
    /** une option qu'on ne peut pas encore allumer : {soon: true, note} */
    function optState(k) {
        if (k === 'provinces' && !ext.diagramCartes?.load) return {soon: true, note: T('Les contours de 1789 ne sont pas chargés dans cette version de l’app.')};
        if (k === 'borders' && !ext.diagramCartesPlus4?.loadBorders && !ext.mondeContexte?.load) return {soon: true, note: T('Les frontières de l’époque ne sont pas disponibles dans l’app.')};
        return {};
    }

    /* ═════ couleurs (celles de « Couleurs de la carte ») ═════ */
    const DEFC = {births: '#2b8a3e', marriages: '#c2255c', deaths: '#495057', burials: '#7048e8', residences: '#1971c2', census: '#0b7285', events: '#e8590c'};
    const kc = k => (KC()?.color ? KC().color(k) : DEFC[k] || '#0066cc');
    const PAL = ['residences', 'marriages', 'births', 'events', 'burials', 'census', 'deaths'];
    const mix = (c, d, t) => { const a = hexRgb(c), b = hexRgb(d); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    function hexRgb(c) { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); const r = /rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(String(c)); return r ? [+r[1], +r[2], +r[3]] : [0, 102, 204]; }
    const rgba = (c, a) => { const [r, g, b] = hexRgb(c); return `rgba(${r},${g},${b},${a})`; };
    /** la i-ème couleur d'une légende : les 7 couleurs des sortes, puis plus claires */
    const pal = i => { const c = kc(PAL[i % PAL.length]), round = Math.floor(i / PAL.length); return round ? mix(c, '#ffffff', Math.min(.6, .38 * round)) : c; };
    const GREY = '#9aa0a6';
    const kindKey = p => (KC()?.kindOf ? KC().kindOf(p) : 'events');
    const ink = () => { const st = document.getElementById('map-stage'); const v = st ? getComputedStyle(st).getPropertyValue('--ink').trim() : ''; return /^#|rgb/.test(v) ? v : '#111111'; };

    /* ═════ les fiches (cartes_perso&op=map_people) ═════ */
    let people = null, peopleT = 0, peopleBusy = null, peopleLoc = '', ver = 0;
    function loadPeople(force = false) {
        const loc = S().mapLocationMode === 'precise' ? 'precise' : 'city';
        if (peopleBusy) return peopleBusy;
        if (!force && people && peopleLoc === loc && Date.now() - peopleT < 120000) return Promise.resolve(people);
        peopleBusy = A().api('cartes_perso', {op: 'map_people', loc}).then(r => {
            const by = new Map();
            Object.entries(r.people || {}).forEach(([id, v]) => by.set(Number(id), {g: v[0], sosa: v[1], gen: v[2], side: v[3], q: v[4], ln: v[5], b: v[6], m: v[7], d: v[8]}));
            people = {by, src: new Set((r.src || []).map(Number)), hyp: new Set((r.hyp || []).map(Number)), origin: r.origin || null, root: Number(r.root) || 0};
            peopleT = Date.now(); peopleLoc = loc; ver++;
            redraw(); return people;
        }).catch(e => { toast(e.message, 'error'); return null; }).finally(() => { peopleBusy = null; });
        return peopleBusy;
    }
    /** les fiches, si elles sont là (sinon on les demande et la carte se redessine) */
    const peopleNow = () => { const loc = S().mapLocationMode === 'precise' ? 'precise' : 'city'; if (!people || peopleLoc !== loc || Date.now() - peopleT > 120000) loadPeople(); return people && peopleLoc === loc ? people : (people || null); };
    async function ancestors() { const p = await loadPeople(); if (!p) return null; const s = new Set(); p.by.forEach((v, id) => { if (v.sosa > 0) s.add(id); }); return s; }
    const ageOf = r => (r?.b?.[0] && r?.d?.[0] && r.d[0] >= r.b[0] && r.d[0] - r.b[0] < 125 ? r.d[0] - r.b[0] : null);

    /* ═════ les points (une seule projection, au zoom 0 ; un déplacement ne refait que le dessin) ═════ */
    const coordOf = p => {
        const st = S(), pr = (st.mapLocationMode === 'precise' || st.mapLocationMode === 'combined') && p.precise_lat != null && p.precise_lon != null;
        const la = Number(pr ? p.precise_lat : p.latitude), lo = Number(pr ? p.precise_lon : p.longitude);
        return isF(la) && isF(lo) && !(Math.abs(la) < 1e-6 && Math.abs(lo) < 1e-6) && Math.abs(la) <= 85 && Math.abs(lo) <= 180 ? [la, lo] : null;
    };
    const nx = lo => A().lngToX(lo, 0), ny = la => A().latToY(la, 0);
    let baseMemo = {k: '', pts: null, v: null};
    /** les points montrés (l'Animation : jusqu'à l'année choisie), avec leur position au zoom 0 */
    function base() {
        const st = S(), pts = st.mapPoints || [], k = `${st.mapLocationMode}|${st.mapMode === 'timeline' ? st.mapTimelineYear : ''}|${pts.length}`;
        if (baseMemo.pts === pts && baseMemo.k === k) return baseMemo.v;
        const y = st.mapMode === 'timeline' && st.mapTimelineYear ? Number(st.mapTimelineYear) : 0, out = [];
        for (const p of pts) { if (y && !(Number(p.year) > 0 && Number(p.year) <= y)) continue; const c = coordOf(p); if (c) out.push({p, x: nx(c[1]), y: ny(c[0]), la: c[0], lo: c[1]}); }
        baseMemo = {k, pts, v: out}; return out;
    }
    const placeKey = b => String(b.p.place_id || `${b.la.toFixed(4)},${b.lo.toFixed(4)}`);

    /* ── les catégories d'un événement, selon l'affichage ── */
    const surnameOf = p => { const r = people?.by.get(Number(p.person_id)); const n = String(r?.ln || String(p.last_name || '').split(/\s+\/\s+/)[0] || '').trim(); return n ? n.toLocaleUpperCase('fr-FR') : ''; };
    const SIDE_LAB = {1: 'Côté du père', 2: 'Côté de la mère', 3: 'Les deux côtés', 0: 'Sans lien avec la personne de départ'};
    const Q_LAB = {1: 'Grand-père paternel', 2: 'Grand-mère paternelle', 3: 'Grand-père maternel', 4: 'Grand-mère maternelle'};
    const SIDE_COL = {1: 'residences', 2: 'marriages', 3: 'events'}, Q_COL = {1: 'residences', 2: 'census', 3: 'marriages', 4: 'burials'};
    function branchOf(pid) {
        const r = people?.by.get(Number(pid)); if (!r || !r.side) return 'n';
        if (opts().branchMode === 'quarter' && r.q) return 'q' + r.q;
        return 's' + r.side;
    }
    const branchLabel = c => (c === 'n' ? T(SIDE_LAB[0]) : c[0] === 'q' ? T(Q_LAB[c.slice(1)]) : T(SIDE_LAB[c.slice(1)]));
    const branchColor = c => (c === 'n' ? GREY : c[0] === 'q' ? kc(Q_COL[c.slice(1)]) : kc(SIDE_COL[c.slice(1)] || 'events'));
    const periodStep = () => ([100, 50, 25].includes(Number(opts().period)) ? Number(opts().period) : 100);
    function periodOf(y, step = periodStep()) {
        y = Number(y); if (!(y > 0)) return null;
        if (step === 100) { const c = Math.floor((y - 1) / 100) + 1; return {k: c * 100, label: T('{n}e siècle', {n: c})}; }
        const a = Math.floor(y / step) * step; return {k: a, label: `${a}–${a + step - 1}`};
    }
    /** {cat(b) → clé, label(clé), color(clé, rang), order} pour l'affichage courant */
    let czMemo = {k: '', v: null, bs: null};
    function categorizer(mode) {
        const k = `${mode}|${baseMemo.k}|${ver}|${mode === 'century' ? periodStep() : mode === 'branch' || mode === 'hull' ? opts().branchMode : ''}|${people ? 1 : 0}`;
        if (czMemo.k !== k || czMemo.bs !== base()) czMemo = {k, v: categorizer0(mode), bs: base()};
        return czMemo.v;
    }
    function categorizer0(mode) {
        if (mode === 'surname') {
            const cnt = new Map(); base().forEach(b => { const n = surnameOf(b.p); if (n) cnt.set(n, (cnt.get(n) || 0) + 1); });
            const top = [...cnt.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).slice(0, 8).map(x => x[0]), rank = new Map(top.map((n, i) => [n, i]));
            return {cat: b => { const n = surnameOf(b.p); return rank.has(n) ? n : '~'; }, label: c => (c === '~' ? T('Autres noms') : c), color: c => (c === '~' ? GREY : pal(rank.get(c))), order: c => (c === '~' ? 99 : rank.get(c)), sig: top.join('|')};
        }
        if (mode === 'branch' || mode === 'hull') return {cat: b => branchOf(b.p.person_id), label: branchLabel, color: branchColor, order: c => (c === 'n' ? 99 : c.charCodeAt(0) * 10 + Number(c.slice(1))), sig: opts().branchMode};
        if (mode === 'gen') {
            return {cat: b => { const r = people?.by.get(Number(b.p.person_id)); return r == null || r.gen == null ? 'n' : r.gen >= 1 ? 'g' + r.gen : 'd'; },
                label: c => (c === 'n' ? T(SIDE_LAB[0]) : c === 'd' ? T('Descendants de la personne de départ') : T('Génération {g}', {g: c.slice(1)})),
                color: c => (c === 'n' ? GREY : c === 'd' ? kc('deaths') : pal(Number(c.slice(1)) - 1)), order: c => (c === 'n' ? 999 : c === 'd' ? 0 : Number(c.slice(1))), sig: ''};
        }
        if (mode === 'century') {
            const step = periodStep(), labels = new Map(); base().forEach(b => { const q = periodOf(b.p.year, step); if (q && !labels.has(String(q.k))) labels.set(String(q.k), q.label); });
            const rank = new Map([...labels.keys()].sort((a, b) => a - b).map((k, i) => [k, i]));
            return {cat: b => { const q = periodOf(b.p.year, step); return q ? String(q.k) : 'n'; }, label: c => (c === 'n' ? T('Sans date') : labels.get(c) || c), color: c => (c === 'n' ? GREY : pal(rank.get(c))), order: c => (c === 'n' ? 1e9 : Number(c)), sig: String(step)};
        }
        return {cat: b => kindKey(b.p), label: c => (KC()?.kindName ? KC().kindName(c) : c), color: c => kc(c), order: c => PAL.indexOf(c), sig: ''};
    }
    const colorSig = () => (KC()?.KEYS || PAL).map(k => kc(k)).join('');

    /* ── par lieu : nombre, parts (gardé jusqu'au prochain changement de données ou de réglage) ── */
    let groupMemo = {k: '', v: null};
    function placeGroups(mode) {
        const bs = base(), cz = categorizer(mode), k = `${mode}|${baseMemo.k}|${ver}|${cz.sig}|${colorSig()}`;
        if (groupMemo.k === k && groupMemo.bs === bs) return groupMemo.v;
        const m = new Map();
        bs.forEach(b => { const key = placeKey(b); let g = m.get(key); if (!g) { g = {x: b.x, y: b.y, n: 0, cats: new Map(), items: [], kinds: new Map()}; m.set(key, g); } g.n++; g.items.push(b.p); const c = cz.cat(b); g.cats.set(c, (g.cats.get(c) || 0) + 1); const kk = kindKey(b.p); g.kinds.set(kk, (g.kinds.get(kk) || 0) + 1); });
        const list = [...m.values()]; let max = 1; const tot = new Map();
        list.forEach(g => { if (g.n > max) max = g.n; g.cats.forEach((n, c) => tot.set(c, (tot.get(c) || 0) + n)); g.top = [...g.kinds.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'events'; });
        list.sort((a, b) => b.n - a.n);
        const v = {list, max, tot, cz};
        groupMemo = {k, bs, v}; return v;
    }

    /* ── ⬢ alvéoles : par zoom ── */
    let hexMemo = {k: '', v: null};
    const HEX_R = 16;
    function hexBins(z) {
        const bs = base(), k = `${z}|${baseMemo.k}|${colorSig()}`;
        if (hexMemo.k === k && hexMemo.bs === bs) return hexMemo.v;
        const sc = 2 ** z, w = Math.sqrt(3) * HEX_R, h = 1.5 * HEX_R, m = new Map(); let max = 1;
        bs.forEach(b => {
            const px = b.x * sc, py = b.y * sc;
            // le centre d'hexagone le plus proche (lignes décalées d'une demi-largeur)
            let r = Math.round(py / h), q = Math.round(px / w - (r & 1) / 2), best = null, bd = Infinity;
            for (const [dr, dq] of [[0, 0], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const rr = r + dr, qq = q + dq, cx = (qq + (rr & 1) / 2) * w, cy = rr * h, d = (cx - px) ** 2 + (cy - py) ** 2; if (d < bd) { bd = d; best = [rr, qq, cx, cy]; } }
            const key = best[0] + ':' + best[1]; let c = m.get(key); if (!c) { c = {cx: best[2], cy: best[3], n: 0, kinds: new Map()}; m.set(key, c); }
            c.n++; const kk = kindKey(b.p); c.kinds.set(kk, (c.kinds.get(kk) || 0) + 1); if (c.n > max) max = c.n;
        });
        const list = [...m.values()]; list.forEach(c => { c.top = [...c.kinds.entries()].sort((a, b) => b[1] - a[1])[0][0]; });
        const v = {list, max};
        hexMemo = {k, bs, v}; return v;
    }

    /* ── 👤 un point par personne, 〰 lignes de vie : depuis les fiches ── */
    let personMemo = {k: '', v: null};
    function personPts() {
        const P = peopleNow(); if (!P) return null;
        const pts = S().mapPoints || [], where = opts().personPlace === 'death' ? 'd' : 'b', k = `${where}|${ver}|${pts.length}|${S().mapTimelineYear || ''}|${S().mapMode}`;
        if (personMemo.k === k && personMemo.pts === pts) return personMemo.v;
        const ids = new Set(), byPerson = new Map();
        base().forEach(b => { const id = Number(b.p.person_id); if (!id) return; ids.add(id); let a = byPerson.get(id); if (!a) byPerson.set(id, a = []); a.push(b.p); });
        const m = new Map(), lines = [];
        const y = S().mapMode === 'timeline' && S().mapTimelineYear ? Number(S().mapTimelineYear) : 0;
        ids.forEach(id => {
            const r = P.by.get(id); if (!r) return;
            const at = r[where];
            if (at && at[1] != null && !(y && !(at[0] > 0 && at[0] <= y))) {
                const key = `${at[1]},${at[2]}`; let g = m.get(key);
                if (!g) { g = {x: nx(at[2]), y: ny(at[1]), la: at[1], lo: at[2], n: 0, ids: [], ev: []}; m.set(key, g); }
                g.n++; g.ids.push(id); g.ev.push(at[3]);
            }
            const seq = [r.b, r.m, r.d].map((a, i) => (a && a[1] != null && !(y && a[0] > y) ? {x: nx(a[2]), y: ny(a[1]), i} : null)).filter(Boolean);
            for (let i = 1; i < seq.length; i++) if (seq[i].x !== seq[i - 1].x || seq[i].y !== seq[i - 1].y) lines.push([seq[i - 1].x, seq[i - 1].y, seq[i].x, seq[i].y, seq[i].i === 1 ? 0 : 1]);
        });
        const list = [...m.values()].sort((a, b) => b.n - a.n); let max = 1; list.forEach(g => { if (g.n > max) max = g.n; });
        const v = {list, max, lines, byPerson, where, persons: ids.size};
        personMemo = {k, pts, v}; return v;
    }

    /* ── ◌ enveloppes des branches (monotone chain, au zoom 0) ── */
    let hullMemo = {k: '', v: null};
    function hull(pts) {
        const p = [...new Map(pts.map(q => [q[0].toFixed(5) + ',' + q[1].toFixed(5), q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        if (p.length < 3) return p;
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
        return lo.slice(0, -1).concat(up.slice(0, -1));
    }
    function hulls() {
        if (!peopleNow()) return null;
        const bs = base(), k = `${baseMemo.k}|${ver}|${opts().branchMode}|${colorSig()}`;
        if (hullMemo.k === k && hullMemo.bs === bs) return hullMemo.v;
        const by = new Map(); bs.forEach(b => { const c = branchOf(b.p.person_id); if (c === 'n') return; let a = by.get(c); if (!a) by.set(c, a = []); a.push([b.x, b.y]); });
        const v = [...by.entries()].map(([c, a]) => ({c, poly: hull(a), n: a.length})).sort((a, b) => b.n - a.n);
        hullMemo = {k, bs, v}; return v;
    }

    /* ── ◎ anneaux : le centre (choisi, ou la naissance la plus fréquente des ancêtres) ── */
    const R_KM = 6371, rad = d => d * Math.PI / 180;
    const dest = ([la, lo], d, c) => { const δ = d / R_KM, θ = rad(c), φ1 = rad(la), λ1 = rad(lo), φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)); return [φ2 * 180 / Math.PI, (λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2))) * 180 / Math.PI]; };
    function origin() { const o = opts().origin; if (o && isF(Number(o.lat)) && isF(Number(o.lon))) return {...o, chosen: true}; const P = peopleNow(); return P?.origin ? {...P.origin, title: P.origin.name, chosen: false} : null; }
    const ringKm = () => { const r = (Array.isArray(opts().rings) ? opts().rings : DEF.rings).map(Number).filter(x => x > 0 && x <= 5000); return (r.length ? r : DEF.rings).slice(0, 3).sort((a, b) => a - b); };
    let ringMemo = {k: '', v: null};
    function rings() {
        const o = origin(); if (!o) return null;
        const r = ringKm(), k = `${o.lat},${o.lon}|${r.join(',')}`;
        if (ringMemo.k === k) return ringMemo.v;
        const v = {o: {x: nx(Number(o.lon)), y: ny(Number(o.lat))}, list: r.map(km => ({km, pts: Array.from({length: 97}, (_, i) => { const [la, lo] = dest([Number(o.lat), Number(o.lon)], km, i * 3.75); return [nx(lo), ny(la)]; })}))};
        ringMemo = {k, v}; return v;
    }

    /* ═════ le dessin ═════ */
    let F = null, hits = [];
    function ctxOf(stage) {
        const cv = stage.querySelector('#cav-canvas'); if (!cv) return null;
        const dpr = Math.min(2, window.devicePixelRatio || 1), W = F.width, H = F.height;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
        const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); return c;
    }
    const sx = x => x * 2 ** F.z - F.left, sy = y => y * 2 ** F.z - F.top;
    const inV = (x, y, m = 30) => x > -m && y > -m && x < F.width + m && y < F.height + m;
    function pie(c, x, y, r, parts, stroke) {
        const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
        if (parts.length === 1) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = parts[0][0]; c.fill(); }
        else { let a = -Math.PI / 2; parts.forEach(([col, n]) => { const b = a + n / tot * Math.PI * 2; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, b); c.closePath(); c.fillStyle = col; c.fill(); a = b; }); }
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = 1.3; c.strokeStyle = stroke; c.stroke();
    }
    function drawCanvas(stage) {
        const c = ctxOf(stage); hits = []; if (!c) return;
        if (!active()) return;
        const mode = S().mapDisplay, stroke = ink(), big = on('print') ? 1.25 : 1;
        if (mode === 'prop') {
            const g = placeGroups('kind');
            for (let i = g.list.length - 1; i >= 0; i--) { const q = g.list[i], x = sx(q.x), y = sy(q.y), r = (4 + 26 * Math.sqrt(q.n / g.max)) * big; if (!inV(x, y, r)) continue; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = rgba(kc(q.top), .55); c.fill(); c.lineWidth = 1.5; c.strokeStyle = stroke; c.stroke(); hits.push({x, y, r, g: q}); }
            return;
        }
        if (mode === 'hex') {
            const hb = hexBins(F.z), R = HEX_R - .8;
            hb.list.forEach(h => { const x = h.cx - F.left, y = h.cy - F.top; if (!inV(x, y, R)) return; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](x + R * Math.cos(a), y + R * Math.sin(a)); } c.closePath(); c.fillStyle = rgba(kc(h.top), .18 + .72 * Math.sqrt(h.n / hb.max)); c.fill(); c.lineWidth = 1; c.strokeStyle = rgba(hexRgbStr(stroke), .55); c.stroke(); hits.push({x, y, r: R, hexN: h.n}); });
            return;
        }
        if (mode === 'person' || mode === 'lines') {
            const P = personPts(); if (!P) return;
            if (mode === 'lines') {
                const cols = [kc('marriages'), kc('deaths')];
                [0, 1].forEach(t => { c.beginPath(); P.lines.forEach(l => { if (l[4] !== t) return; const x1 = sx(l[0]), y1 = sy(l[1]), x2 = sx(l[2]), y2 = sy(l[3]); if (Math.max(x1, x2) < -20 || Math.min(x1, x2) > F.width + 20 || Math.max(y1, y2) < -20 || Math.min(y1, y2) > F.height + 20) return; c.moveTo(x1, y1); c.lineTo(x2, y2); }); c.lineWidth = 1 * big; c.strokeStyle = rgba(cols[t], .5); c.stroke(); });
                personDots(c, P, 2.2, stroke, true); return; // (les points : naissance ou décès, au choix)
            }
            personDots(c, P, 0, stroke, false); return;
        }
        if (mode === 'hull') {
            const H = hulls();
            (H || []).forEach(h => { if (h.poly.length < 2) return; const col = branchColor(h.c); c.beginPath(); h.poly.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](sx(q[0]), sy(q[1]))); c.closePath(); c.fillStyle = rgba(col, .12); c.fill(); c.lineWidth = 2.5; c.setLineDash([7, 4]); c.strokeStyle = col; c.stroke(); c.setLineDash([]); });
        }
        // 🔤 🌳 🪜 🕰 ◌ : un rond par lieu, en parts
        if (['surname', 'branch', 'gen', 'century', 'hull'].includes(mode)) {
            if (['branch', 'gen', 'hull'].includes(mode) && !peopleNow()) return;
            const g = placeGroups(mode), cz = g.cz;
            for (let i = g.list.length - 1; i >= 0; i--) {
                const q = g.list[i], x = sx(q.x), y = sy(q.y), r = (mode === 'hull' ? 3.5 : 5 + Math.min(12, 2.6 * Math.log2(q.n))) * big; if (!inV(x, y, r)) continue;
                pie(c, x, y, r, [...q.cats.entries()].sort((a, b) => cz.order(a[0]) - cz.order(b[0])).map(([k, n]) => [cz.color(k), n]), stroke); hits.push({x, y, r, g: q});
            }
        }
    }
    const hexRgbStr = c => { const [r, g, b] = hexRgb(c); return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''); };
    /** les points des personnes : ⏳ âge, ✅ fiabilité, № Sosa compris */
    function personDots(c, P, fixed, stroke, small) {
        const base = kc(P.where === 'd' ? 'deaths' : 'births'), age = on('age'), rel = on('reliab'), PP = people, big = on('print') ? 1.25 : 1;
        for (let i = P.list.length - 1; i >= 0; i--) {
            const q = P.list[i], x = sx(q.x), y = sy(q.y), r = (fixed || (4 + Math.min(12, 2.6 * Math.log2(q.n)))) * big; if (!inV(x, y, r)) continue;
            let col = base;
            if (age) { const ages = q.ids.map(id => ageOf(PP.by.get(id))).filter(v => v != null); col = ages.length ? mix(base, '#ffffff', Math.max(0, .82 - .82 * Math.min(1, (ages.reduce((s, v) => s + v, 0) / ages.length) / 90))) : mix(base, '#ffffff', .85); }
            const st = rel ? relOf(q.ev) : 'src';
            c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
            if (st === 'src') { c.fillStyle = col; c.fill(); c.lineWidth = small ? .8 : 1.3; c.strokeStyle = stroke; c.setLineDash([]); c.stroke(); }
            else { c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = col === base || !age ? base : col; c.setLineDash(st === 'hyp' ? [3, 2] : []); c.stroke(); c.setLineDash([]); }
            hits.push({x, y, r: Math.max(r, 6), pg: q});
        }
    }
    /** ✅ un groupe d'événements : 'src' tous sourcés, 'hyp' au moins une hypothèse, 'none' sinon */
    function relOf(evIds) { const P = people; if (!P) return 'src'; let all = true; for (const id of evIds) { if (P.hyp.has(Number(id))) return 'hyp'; if (!P.src.has(Number(id))) all = false; } return all && evIds.length ? 'src' : 'none'; }

    /* ── 🏛 ⛪ sous les points : en coordonnées du monde, gardées par zoom ; un déplacement ne change que le décalage ── */
    let underMemo = {k: '', html: '', box: null};
    function yearShown() {
        const st = S();
        if (st.mapMode === 'timeline' && Number(st.mapTimelineYear)) return Number(st.mapTimelineYear);
        const f = Number(st.mapYearFrom) || 0, t = Number(st.mapYearTo) || 0;
        if (f && t) return Math.round((f + t) / 2); if (t) return t; if (f) return f;
        const ys = (st.mapPoints || []).map(p => Number(p.year)).filter(y => y > 0).sort((a, b) => a - b);
        return ys.length ? ys[Math.floor(ys.length / 2)] : 0;
    }
    let bordersD = null, bordersBusy = false, bordersErr = '';
    function bordersData() {
        if (bordersD || bordersBusy || bordersErr) return bordersD;
        bordersBusy = true;
        const P4 = ext.diagramCartesPlus4, M = ext.mondeContexte;
        const p = P4?.loadBorders ? P4.loadBorders() : M?.load ? M.load().then(B => ({B, Mp: null})) : Promise.reject(new Error(T('Les frontières de l’époque ne sont pas disponibles dans l’app.')));
        p.then(D => { if (!D) throw new Error(T('Les frontières de l’époque ne sont pas disponibles dans l’app.')); bordersD = D; redraw(); }).catch(e => { bordersErr = e.message || 'x'; redraw(); }).finally(() => { bordersBusy = false; });
        return null;
    }
    function bordersAt(y) {
        const D = bordersData(); if (!D || !y) return null;
        const P4 = ext.diagramCartesPlus4; if (P4?.bordersAt) return P4.bordersAt(D, y);
        const M = ext.mondeContexte; if (!D.B || !M || y < 1816 || y > 2019) return null;
        const B = D.B, d = Math.round(y) * 10000 + 701;
        return {src: 'cshapes', year: Math.round(y), list: M.entsAt(B, d).map(e => ({key: 'c' + e.gw, name: M.nameAt(B, e.gw, d), box: B.raw.box[e.g].map(v => v * B.q), polys: () => M.rings(B, e.g)}))};
    }
    const provBase = () => { const lv = opts().provLevel === 'dioceses' ? 'fr-1789-dioceses' : 'fr-1789-provinces'; return {lv, data: provData(lv)}; };
    const PROV = {};
    function provData(lv) {
        if (PROV[lv]) return PROV[lv].data;
        const dc = ext.diagramCartes; if (!dc?.load) return null;
        PROV[lv] = {data: null};
        dc.load(lv).then(b => { PROV[lv].data = b; redraw(); }).catch(e => { PROV[lv] = {data: null, failed: e.message || 'x'}; redraw(); });
        return null;
    }
    /** un anneau [lon, lat, lon, lat…] → un chemin au zoom z (en pixels du monde, points à moins d'un pixel sautés) */
    function ringPath(r, z) {
        const k = 2 ** z; let d = '', px = NaN, py = NaN, n = 0;
        for (let i = 0; i < r.length; i += 2) { const x = nx(r[i]) * k, y = ny(Math.max(-85, Math.min(85, r[i + 1]))) * k; if (n && Math.abs(x - px) < 1 && Math.abs(y - py) < 1) continue; d += `${n ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y; n++; }
        return n > 2 ? d + 'Z' : '';
    }
    function drawUnder(stage) {
        const svg = stage.querySelector('#cav-under'); if (!svg) return;
        svg.setAttribute('viewBox', `0 0 ${F.width} ${F.height}`);
        const wantB = on('borders') && !optState('borders').soon, wantP = on('provinces') && !optState('provinces').soon;
        if (!wantB && !wantP) { if (underMemo.html) { svg.innerHTML = ''; underMemo = {k: '', html: '', box: null}; } return; }
        const k2 = 2 ** F.z, view = [F.left - F.width, F.top - F.height, F.left + 2 * F.width, F.top + 2 * F.height];
        const yb = wantB ? bordersAt(yearShown()) : null, pv = wantP ? provBase() : null;
        const sig = `${F.z}|${wantB ? (yb ? yb.src + yb.year : bordersErr ? 'err' : 'wait') : ''}|${wantP ? pv.lv + (pv.data ? 'ok' : 'wait') : ''}|${colorSig()}`;
        const b = underMemo.box, inside = b && F.left >= b[0] && F.top >= b[1] && F.left + F.width <= b[2] && F.top + F.height <= b[3];
        if (underMemo.k !== sig || !inside) {
            // la zone gardée : trois écrans de large ; on ne refait les chemins que si la vue en sort ou si le zoom change
            const bx = view, lonA = A().xToLng(bx[0], F.z), lonB = A().xToLng(bx[2], F.z), latA = A().yToLat(bx[3], F.z), latB = A().yToLat(bx[1], F.z);
            const vb = [lonA, latA, lonB, latB], hit = bb => !(bb[2] < vb[0] || bb[0] > vb[2] || bb[3] < vb[1] || bb[1] > vb[3]);
            let h = '';
            if (yb) {
                yb.list.forEach((e, i) => { if (!hit(e.box)) return; let d = ''; e.polys().forEach(poly => poly.forEach(r => { d += ringPath(r, F.z); })); if (!d) return; h += `<path d="${d}" fill="${pal(i % 14)}" fill-opacity=".13" fill-rule="evenodd" stroke="#5a3d1e" stroke-width="1.4" stroke-linejoin="round"><title>${esc(e.name)}</title></path>`; });
                yb.list.forEach(e => { if (!hit(e.box)) return; const w = (nx(e.box[2]) - nx(e.box[0])) * k2; if (w < 70) return; const cx = (nx(e.box[0]) + nx(e.box[2])) / 2 * k2, cy = (ny(e.box[1]) + ny(e.box[3])) / 2 * k2; h += `<text x="${cx.toFixed(0)}" y="${cy.toFixed(0)}" text-anchor="middle" font-size="${on('print') ? 15 : 12}" font-weight="700" fill="#3a2810" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(e.name)}</text>`; });
            }
            if (pv?.data) {
                const zs = pv.data.zones || [];
                zs.forEach(z => { if (!z.bbox || !hit(z.bbox)) return; let d = ''; z.polys.forEach(poly => poly.forEach(r => { d += ringPath(r, F.z); })); if (d) h += `<path d="${d}" fill="none" stroke="#7a4f1d" stroke-width="1.3" stroke-dasharray="5 3" stroke-opacity=".85"><title>${esc(z.name)}</title></path>`; });
                zs.forEach(z => { if (!z.bbox || !hit(z.bbox)) return; const w = (nx(z.bbox[2]) - nx(z.bbox[0])) * k2; if (w < 60) return; const lab = z.label && isF(z.label[0]) ? z.label : [(z.bbox[0] + z.bbox[2]) / 2, (z.bbox[1] + z.bbox[3]) / 2]; h += `<text x="${(nx(lab[0]) * k2).toFixed(0)}" y="${(ny(lab[1]) * k2).toFixed(0)}" text-anchor="middle" font-size="${on('print') ? 14 : 11}" font-style="italic" fill="#7a4f1d" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(z.name)}</text>`; });
            }
            underMemo = {k: sig, html: h, box: [view[0] + F.width * .1, view[1] + F.height * .1, view[2] - F.width * .1, view[3] - F.height * .1]};
            svg.innerHTML = `<g data-cav-shift transform="translate(${(-F.left).toFixed(1)} ${(-F.top).toFixed(1)})">${h}</g>`;
            return;
        }
        svg.querySelector('[data-cav-shift]')?.setAttribute('transform', `translate(${(-F.left).toFixed(1)} ${(-F.top).toFixed(1)})`);
    }

    /* ── au-dessus : anneaux, № Sosa, 🏷 noms, 📏 échelle et nord ── */
    function niceKm(m) { const v = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]; let best = v[0]; for (const x of v) if (x <= m) best = x; return best; }
    function drawTop(stage, d) {
        const svg = stage.querySelector('#cav-top'); if (!svg) return;
        svg.setAttribute('viewBox', `0 0 ${F.width} ${F.height}`);
        const big = on('print') ? 1.3 : 1, stroke = ink(); let h = '';
        // ◎ anneaux
        if (S().mapDisplay === 'rings' && !isMine()) {
            const R = rings(), col = hex(opts().ringColor);
            if (R) {
                R.list.forEach(r => { const dd = r.pts.map((q, i) => `${i ? 'L' : 'M'}${sx(q[0]).toFixed(1)} ${sy(q[1]).toFixed(1)}`).join('') + 'Z'; h += `<path d="${dd}" fill="none" stroke="${col}" stroke-width="2.5" stroke-dasharray="8 5"></path>`; const top = r.pts[0]; h += `<text x="${sx(top[0]).toFixed(1)}" y="${(sy(top[1]) - 5).toFixed(1)}" text-anchor="middle" font-size="${Math.round(12 * big)}" font-weight="800" fill="${col}" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(`${nf(r.km)} km`)}</text>`; });
                const ox = sx(R.o.x), oy = sy(R.o.y), o = origin();
                h += `<g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)})"><circle r="7" fill="${col}" stroke="#111" stroke-width="2"></circle><circle r="2.5" fill="#fff"></circle><text y="-12" text-anchor="middle" font-size="${Math.round(13 * big)}" font-weight="800" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(String(o?.title || o?.name || '').split(',')[0])}</text></g>`;
            }
        }
        // № Sosa : le plus petit numéro du lieu
        if (on('sosa') && !isMine() && people) {
            const lab = [];
            if (S().mapDisplay === 'person' && active()) { (personPts()?.list || []).forEach(q => { let s = 0; q.ids.forEach(id => { const v = people.by.get(id)?.sosa || 0; if (v && (!s || v < s)) s = v; }); if (s) lab.push([sx(q.x), sy(q.y), s, q.ids.filter(id => people.by.get(id)?.sosa).length]); }); }
            else (d?.groups || []).forEach(g => { let s = 0, n = 0; const seen = new Set(); (g.events || [g]).forEach(e => { const id = Number(e.person_id); if (seen.has(id)) return; seen.add(id); const v = people.by.get(id)?.sosa || 0; if (v) { n++; if (!s || v < s) s = v; } }); if (s) lab.push([g._x, g._y, s, n]); });
            lab.filter(l => inV(l[0], l[1], 0)).sort((a, b) => a[2] - b[2]).slice(0, 150).forEach(([x, y, s, n]) => { const t = n > 1 ? `${s}+` : String(s), w = (t.length * 7 + 8) * big; h += `<g transform="translate(${(x + 9).toFixed(1)} ${(y - 18 * big).toFixed(1)})"><rect width="${w.toFixed(0)}" height="${Math.round(15 * big)}" fill="#fff8db" stroke="#111" stroke-width="1.2"></rect><text x="${(w / 2).toFixed(1)}" y="${(11 * big).toFixed(1)}" text-anchor="middle" font-size="${Math.round(11 * big)}" font-weight="800" fill="#111">${esc(t)}</text></g>`; });
        }
        // 🏷 noms des lieux : les plus gros d'abord, sans chevauchement
        if (on('labels') && d?.groups?.length) {
            const taken = [], fs = Math.round(12 * big), out = [];
            [...d.groups].filter(g => g._x >= 0 && g._y >= 0 && g._x <= F.width && g._y <= F.height).sort((a, b) => (b.count || 1) - (a.count || 1)).some(g => {
                const name = String(g.name || '').split(',')[0].trim(); if (!name) return false;
                const w = name.length * fs * .58 + 6, x = g._x + 12, y = g._y - fs / 2 - 2, box = [x, y, x + w, y + fs + 4];
                if (box[2] > F.width) { box[0] = g._x - 12 - w; box[2] = g._x - 12; }
                if (taken.some(t => !(box[2] < t[0] || box[0] > t[2] || box[3] < t[1] || box[1] > t[3]))) return false;
                taken.push(box); out.push(`<text x="${box[0].toFixed(1)}" y="${(box[1] + fs).toFixed(1)}" font-size="${fs}" font-weight="700" fill="#111" stroke="#fff" stroke-width="3.5" paint-order="stroke">${esc(name)}</text>`);
                return out.length >= (on('print') ? 40 : 60);
            });
            h += out.join('');
        }
        // 📏 échelle et nord (en bas à droite, au-dessus de la petite carte)
        if (on('scale')) {
            const lat = A().yToLat(F.top + F.height / 2, F.z), mpp = 40075016.686 * Math.cos(rad(lat)) / (256 * 2 ** F.z), maxPx = Math.min(160, F.width * .35), km = niceKm(maxPx * mpp / 1000), px = km * 1000 / mpp;
            const right = F.width - 14, bottom = F.height - 14 - (on('minimap') ? miniSize().h + 12 : 0), x0 = right - px, fs = Math.round(12 * big);
            h += `<g class="cav-scale"><rect x="${(x0 - 6).toFixed(1)}" y="${(bottom - 22 - fs).toFixed(1)}" width="${(px + 12).toFixed(1)}" height="${(28 + fs).toFixed(1)}" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="1.5"></rect>`
                + `<path d="M${x0.toFixed(1)} ${(bottom - 10).toFixed(1)}V${(bottom - 4).toFixed(1)}H${right.toFixed(1)}V${(bottom - 10).toFixed(1)}" fill="none" stroke="#111" stroke-width="2.5"></path><rect x="${x0.toFixed(1)}" y="${(bottom - 8).toFixed(1)}" width="${(px / 2).toFixed(1)}" height="4" fill="#111"></rect>`
                + `<text x="${((x0 + right) / 2).toFixed(1)}" y="${(bottom - 14).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="#111">${esc(`${nf(km)} km`)}</text></g>`;
            const ax = right - 14, ay = bottom - 42 - fs - 30 * big;
            h += `<g class="cav-north" transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${big})"><rect x="-14" y="-16" width="28" height="44" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="1.5"></rect><path d="M0 -10 L8 12 L0 6 L-8 12 Z" fill="#111"></path><text y="25" text-anchor="middle" font-size="11" font-weight="900" fill="#111">N</text></g>`;
            scaleKm = km;
        }
        svg.innerHTML = h;
        void stroke;
    }
    let scaleKm = 0;

    /* ── ✅ ⏳ sur les marqueurs (affichage F et anneaux) ── */
    function paintMarkers(d) {
        const rel = on('reliab'), age = on('age');
        const els = document.querySelectorAll('#map-overlay [data-map-group]');
        if (!els.length) return;
        if ((!rel && !age) || !people) { els.forEach(el => { el.classList.remove('cav-rel-none', 'cav-rel-hyp', 'cav-aged'); el.style.removeProperty('--cav-shade'); }); return; }
        const byKey = new Map(d.groups.map(x => [d.gKey(x), x]));
        els.forEach(el => {
            const g = byKey.get(el.dataset.mapGroup); if (!g) return; const evs = g.events || [g];
            if (rel) { const r = relOf(evs.map(e => e.id)); el.classList.toggle('cav-rel-none', r === 'none'); el.classList.toggle('cav-rel-hyp', r === 'hyp'); }
            if (age) { const ages = [...new Set(evs.map(e => Number(e.person_id)).filter(Boolean))].map(id => ageOf(people.by.get(id))).filter(v => v != null); const a = ages.length ? ages.reduce((s, v) => s + v, 0) / ages.length : null; el.classList.add('cav-aged'); el.style.setProperty('--cav-shade', a == null ? '15%' : `${Math.round(18 + 82 * Math.min(1, a / 90))}%`); if (a != null) el.title = T('Âge moyen au décès : {n} ans', {n: Math.round(a)}); }
        });
    }

    /* ── 🔭 petite carte d'ensemble : les points dessinés une fois, seul le cadre bouge ── */
    const miniSize = () => (F && F.width < 600 ? {w: 120, h: 90} : {w: 170, h: 124});
    let miniMemo = {k: '', img: null, fr: null};
    function drawMini(stage) {
        let box = stage.querySelector('#cav-mini');
        if (!on('minimap') || isMine()) { box?.remove(); return; }
        const {w, h} = miniSize();
        if (!box) {
            box = document.createElement('div'); box.id = 'cav-mini'; box.className = 'cav-mini'; box.setAttribute('role', 'button'); box.tabIndex = 0;
            box.title = T('Petite carte d’ensemble : clique pour y aller'); box.setAttribute('aria-label', T('Petite carte d’ensemble : clique pour y aller'));
            box.innerHTML = `<canvas class="cav-mini-canvas"></canvas>`; stage.appendChild(box);
            box.addEventListener('pointerdown', e => e.stopPropagation()); box.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
            box.addEventListener('click', e => { const fr = miniMemo.fr; if (!fr) return; const r = box.querySelector('canvas').getBoundingClientRect(), X = (e.clientX - r.left - fr.ox) / fr.k + fr.x0, Y = (e.clientY - r.top - fr.oy) / fr.k + fr.y0; const st = S(); st.mapCenter = {lon: A().xToLng(X, 0), lat: Math.max(-85, Math.min(85, A().yToLat(Y, 0)))}; A().persistUiState?.(); redraw(); });
        }
        const cv = box.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; miniMemo.k = ''; }
        const bs = base(), k = `${baseMemo.k}|${w}|${colorSig()}|${document.documentElement.dataset.theme || ''}`;
        if (miniMemo.k !== k || miniMemo.bs !== bs) {
            const xs = bs.map(b => b.x).sort((a, b) => a - b), ys = bs.map(b => b.y).sort((a, b) => a - b), q = (a, f) => a[Math.max(0, Math.min(a.length - 1, Math.floor(a.length * f)))];
            let x0 = xs.length ? q(xs, .02) : nx(-5), x1 = xs.length ? q(xs, .98) : nx(9), y0 = ys.length ? q(ys, .02) : ny(51.5), y1 = ys.length ? q(ys, .98) : ny(42);
            const pad = Math.max(x1 - x0, y1 - y0, .02) * .15; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
            const kk = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = (w - (x1 - x0) * kk) / 2, oy = (h - (y1 - y0) * kk) / 2;
            const off = document.createElement('canvas'); off.width = w * dpr; off.height = h * dpr; const c = off.getContext('2d'); c.scale(dpr, dpr);
            const dark = document.documentElement.dataset.theme === 'dark' && !on('print');
            c.fillStyle = dark ? '#22262b' : '#eef0ec'; c.fillRect(0, 0, w, h);
            const seen = new Set();
            bs.forEach(b => { const px = Math.round(ox + (b.x - x0) * kk), py = Math.round(oy + (b.y - y0) * kk), key = px * 4096 + py; if (seen.has(key)) return; seen.add(key); c.fillStyle = kc(kindKey(b.p)); c.fillRect(px - 1, py - 1, 3, 3); });
            miniMemo = {k, bs, img: off, fr: {x0, y0, k: kk, ox, oy}};
        }
        const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(miniMemo.img, 0, 0);
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const fr = miniMemo.fr, s = 2 ** F.z, rx = fr.ox + (F.left / s - fr.x0) * fr.k, ry = fr.oy + (F.top / s - fr.y0) * fr.k, rw = F.width / s * fr.k, rh = F.height / s * fr.k;
        c.lineWidth = 2; c.strokeStyle = '#d9480f'; c.fillStyle = 'rgba(217,72,15,.12)'; c.fillRect(rx, ry, Math.max(4, rw), Math.max(4, rh)); c.strokeRect(rx, ry, Math.max(4, rw), Math.max(4, rh));
    }

    /* ── le clic sur un rond du canvas : la bulle du lieu (celle des marqueurs) ── */
    let downAt = null;
    function onStageDown(e) { downAt = [e.clientX, e.clientY]; }
    function onStageClick(e) {
        if (!active() || !hits.length || e.target.closest('button,a,input,select,aside,.cpl-side,#cav-mini,.map-legend,.map-tooltip')) return;
        if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
        const st = document.getElementById('map-stage'), r = st.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        let best = null, bd = Infinity; hits.forEach(h => { const dd = Math.hypot(h.x - x, h.y - y); if (dd <= Math.max(10, h.r) && dd < bd) { bd = dd; best = h; } });
        if (!best || best.hexN) return;
        let items;
        if (best.g) items = best.g.items;
        else { const P = personPts(); const tags = P.where === 'd' ? ['DEAT', 'BURI', 'CREM'] : ['BIRT', 'CHR', 'BAPM']; items = best.pg.ids.flatMap(id => { const a = P.byPerson.get(id) || []; const m = a.filter(p => tags.includes(String(p.gedcom_tag))); return m.length ? m : a.slice(0, 1); }); }
        if (!items?.length) return;
        PARTS().showMapTooltip?.({target: st, clientX: e.clientX, clientY: e.clientY}, {...items[0], events: items}, true);
    }

    /* ═════ la légende ═════ */
    const sw = (col, extra = '') => `<i style="background:${col};${extra}"></i>`;
    function legendRows() {
        if (isMine()) return '';
        const mode = S().mapDisplay; let rows = '';
        const settings = !document.body.classList.contains('is-kiosk') && KC()?.goSettings ? `<a href="#" class="map-legend-cfg" data-kc-settings title="${esc(T(KC()?.HELP || ''))}">⚙️ ${esc(T('Couleurs…'))}</a>` : '';
        if (active() || mode === 'rings') {
            if (mode === 'prop') { const g = placeGroups('kind'); rows += `<span>${esc(T('⚪ Taille = nombre d’événements du lieu'))}</span>`; [g.max, Math.max(1, Math.round(g.max / 4)), 1].filter((v, i, a) => a.indexOf(v) === i).forEach(n => { const r = Math.round(4 + 26 * Math.sqrt(n / g.max)); rows += `<span>${sw('transparent', `width:${Math.min(26, r)}px;height:${Math.min(26, r)}px;border-radius:50%;border:1.5px solid #111`)}${esc(pl(n, 'événement'))}</span>`; }); rows += kindRows([...g.tot.entries()]); }
            else if (mode === 'hex') { const hb = F ? hexBins(F.z) : null; rows += `<span>${esc(T('⬢ Une alvéole = les événements proches ; plus foncé = plus nombreux'))}</span>`; if (hb) rows += `<small>${esc(T('Jusqu’à {n} dans une alvéole', {n: nf(hb.max)}))}</small>`; rows += kindRows([...base().reduce((m, b) => { const k = kindKey(b.p); m.set(k, (m.get(k) || 0) + 1); return m; }, new Map()).entries()]); }
            else if (mode === 'person') { const P = personPts(); rows += P ? `<span>${sw(kc(P.where === 'd' ? 'deaths' : 'births'))}${esc(T(P.where === 'd' ? '👤 Lieu de décès · {n}' : '👤 Lieu de naissance · {n}', {n: pl(P.persons, 'personne')}))}</span>` : `<small>${esc(T('chargement…'))}</small>`; }
            else if (mode === 'lines') { const P = personPts(); rows += `<span>${sw(kc(P?.where === 'd' ? 'deaths' : 'births'), 'border-radius:50%')}${esc(T(P?.where === 'd' ? 'Décès' : 'Naissance'))}</span><span>${sw(kc('marriages'), 'height:3px')}${esc(T('Naissance → mariage'))}</span><span>${sw(kc('deaths'), 'height:3px')}${esc(T('Mariage → décès'))}</span>${P ? `<small>${esc(pl(P.lines.length, 'trait tracé'))}</small>` : `<small>${esc(T('chargement…'))}</small>`}`; }
            else if (['surname', 'branch', 'gen', 'century', 'hull'].includes(mode)) {
                if (['branch', 'gen', 'hull'].includes(mode) && !people) rows += `<small>${esc(T('chargement…'))}</small>`;
                else {
                    const g = placeGroups(mode), cz = g.cz;
                    if (mode === 'hull') rows += `<span>${sw('transparent', 'border:2px dashed #111')}${esc(T('◌ Contour des lieux de chaque branche'))}</span>`;
                    rows += [...g.tot.entries()].sort((a, b) => cz.order(a[0]) - cz.order(b[0])).slice(0, 14).map(([k, n]) => `<span>${sw(cz.color(k))}${esc(cz.label(k))} <small>${nf(n)}</small></span>`).join('');
                    if (['branch', 'gen', 'hull'].includes(mode) && people && !people.root) rows += `<small>${esc(T('Choisis d’abord la personne de départ (Sosa 1).'))}</small>`;
                }
            }
            else if (mode === 'rings') { const o = origin(); rows += o ? `<span>${sw('transparent', `border:2px dashed ${hex(opts().ringColor)};border-radius:50%`)}${esc(T('◎ {r} km autour de {p}', {r: ringKm().join(' · '), p: String(o.title || o.name || '').split(',')[0]}))}</span>` : `<small>${esc(people ? T('Choisis le lieu d’origine dans la colonne de gauche.') : T('chargement…'))}</small>`; }
            if (mode !== 'rings') rows += settings;
        }
        if (on('sosa')) rows += `<span>${sw('#fff8db', 'border:1.5px solid #111')}${esc(T('№ Numéro Sosa (le plus petit du lieu ; « + » : plusieurs ancêtres)'))}</span>`;
        if (on('labels')) rows += `<span>🏷 ${esc(T('Noms des lieux les plus fréquentés'))}</span>`;
        if (on('age')) { const c = kc(S().mapDisplay === 'person' && opts().personPlace !== 'death' ? 'births' : 'deaths'); rows += `<span>⏳ ${esc(T('Âge au décès'))}</span>` + [[20, '< 30'], [50, '30 – 60'], [75, '60 – 80'], [90, '80 +']].map(([a, l]) => `<span>${sw(mix(c, '#ffffff', Math.max(0, .82 - .82 * Math.min(1, a / 90))))}${esc(T('{a} ans', {a: l}))}</span>`).join('') + `<span>${sw(mix(c, '#ffffff', .85))}${esc(T('Âge inconnu'))}</span>`; }
        if (on('reliab')) rows += `<span>${sw('#555')}${esc(T('Plein : sourcé'))}</span><span>${sw('#fff', 'border:2.5px solid #555')}${esc(T('Creux : sans source'))}</span><span>${sw('#fff', 'border:2.5px dashed #555')}${esc(T('Pointillé : hypothèse'))}</span>`;
        if (on('borders')) { const y = yearShown(), b = bordersD ? bordersAt(y) : null; rows += `<span>${sw('#e6a157', 'opacity:.6;border:1.5px solid #5a3d1e')}${esc(b ? T('🏛 Frontières de {y}', {y: String(b.year)}) : bordersErr ? T('🏛 Frontières : {e}', {e: bordersErr}) : bordersD ? T('🏛 Pas de frontières connues pour {y}', {y: String(y || '—')}) : T('🏛 Frontières : chargement…'))}</span>${b ? `<small>${esc(b.src === 'cshapes' ? T('CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0') : T('Cartes anciennes (Historical Basemaps), avant 1816'))}</small>` : ''}`; }
        if (on('provinces')) { const st = optState('provinces'); rows += st.soon ? `<small>⛪ ${esc(T('bientôt'))} — ${esc(st.note)}</small>` : `<span>${sw('transparent', 'border:1.5px dashed #7a4f1d')}${esc(T(opts().provLevel === 'dioceses' ? '⛪ Diocèses de 1789' : '⛪ Provinces de 1789'))}</span>`; }
        if (on('scale') && scaleKm) rows += `<span>📏 ${esc(T('Échelle : la barre = {d}', {d: `${nf(scaleKm)} km`}))}</span>`;
        if (on('minimap')) rows += `<span>${sw('rgba(217,72,15,.15)', 'border:2px solid #d9480f')}${esc(T('🔭 Petite carte : le cadre orange = la vue'))}</span>`;
        if (on('print')) rows += `<span>🖨 ${esc(T('Mode impression (A4)'))}</span>`;
        return rows;
    }
    function kindRows(entries) { const K = KC(); return entries.sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span>${sw(kc(k))}${esc(K?.kindName ? K.kindName(k) : k)} <small>${nf(n)}</small></span>`).join(''); }

    /* ═════ la colonne de gauche : les réglages sous l'affichage ou l'option allumée ═════ */
    const seg = (label, key, items, cur) => (UI().segmented ? UI().segmented({cls: 'sm', label: T(label), items: items.map(([v, l]) => ({on: String(cur) === String(v), attrs: `data-cav-set="${key}" data-cav-v="${esc(v)}"`, html: esc(T(l))}))}) : items.map(([v, l]) => `<button type="button" class="button small ${String(cur) === String(v) ? '' : 'secondary'}" data-cav-set="${key}" data-cav-v="${esc(v)}">${esc(T(l))}</button>`).join(''));
    function subHtml(mode) {
        const o = opts();
        if (mode === 'person') return `<div class="cav-sub">${seg('Lieu montré', 'personPlace', [['birth', 'Naissance'], ['death', 'Décès']], o.personPlace)}</div>`;
        if (mode === 'branch' || mode === 'hull') return `<div class="cav-sub">${seg('Branches', 'branchMode', [['side', 'Père / mère'], ['quarter', '4 grands-parents']], o.branchMode)}</div>`;
        if (mode === 'century') return `<div class="cav-sub">${seg('Période', 'period', [[100, 'Siècle'], [50, '50 ans'], [25, '25 ans']], o.period)}</div>`;
        if (mode === 'rings') {
            const P = window.LCNDA_PICKER, org = origin(), ch = o.origin && isF(Number(o.origin.lat));
            const field = P?.pickerField ? P.pickerField({name: 'map_origin', hiddenName: false, kind: 'place', allowCreate: false, placeholder: T('Lieu d’origine…'), value: ch ? {id: Number(o.origin.id), title: o.origin.title || '', kind: 'place'} : null}) : '';
            return `<div class="cav-sub cav-sub-rings"><span class="cav-sub-l">${esc(T('Centre'))}</span><div class="pk-host" data-cav-origin>${field}</div>
                ${!ch && org ? `<small class="muted">${esc(T('Proposé : {p} (la naissance la plus fréquente des ancêtres)', {p: String(org.title || org.name || '').split(',')[0]}))}</small>` : ''}${ch ? `<button type="button" class="link-button" data-cav-origin-reset>↺ ${esc(T('Lieu proposé'))}</button>` : ''}
                <span class="cav-sub-l">${esc(T('Distances (km)'))}</span><span class="cav-rings-in">${ringKm().map((v, i) => `<input type="number" min="1" max="5000" step="1" value="${v}" data-cav-ring="${i}" aria-label="${esc(T('Anneau {n} (km)', {n: i + 1}))}">`).join('')}</span>
                <span class="cav-sub-l">${esc(T('Couleur'))}</span><span data-cav-color="ringColor"></span></div>`;
        }
        return '';
    }
    function optSubHtml(k) {
        const o = opts();
        if (k === 'provinces' && !optState('provinces').soon) return `<div class="cav-sub">${seg('Contours de 1789', 'provLevel', [['provinces', 'Provinces'], ['dioceses', 'Diocèses']], o.provLevel)}</div>`;
        if (k === 'print') return `<div class="cav-sub"><button type="button" class="button small" data-cav-print>🖨 ${esc(T('Imprimer en A4'))}</button><small class="muted">${esc(T('La carte, sa légende complète et son titre, sur une page A4 couchée.'))}</small></div>`;
        if (k === 'borders') { const y = yearShown(); return `<div class="cav-sub"><small class="muted">${esc(y ? T('Année montrée : {y} (suit l’Animation et le filtre des années)', {y: String(y)}) : T('Suit l’Animation et le filtre des années'))}</small></div>`; }
        if (k === 'ancestors' && people && !people.root) return `<div class="cav-sub"><small class="muted">${esc(T('Choisis d’abord la personne de départ (Sosa 1).'))}</small></div>`;
        return '';
    }
    function bindSide(box) {
        box.querySelectorAll('[data-cav-set]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const k = b.dataset.cavSet, v = /^\d+$/.test(b.dataset.cavV) ? Number(b.dataset.cavV) : b.dataset.cavV; if (opts()[k] === v) return; setOpts({[k]: v}); residebar(); redraw(); }));
        box.querySelectorAll('[data-cav-ring]').forEach(inp => inp.addEventListener('change', () => { const vals = [...box.querySelectorAll('[data-cav-ring]')].map(x => Math.round(Number(x.value))).filter(x => x > 0 && x <= 5000); if (!vals.length) return; setOpts({rings: vals.sort((a, b) => a - b)}); redraw(); }));
        box.querySelector('[data-cav-origin]')?.addEventListener('picker-change', async e => {
            const it = e.detail?.item, before = opts().origin;
            if (!it || it.free || !Number(it.id)) { if (before) { setOpts({origin: null}); residebar(); redraw(); } return; }
            try {
                const r = await A().api('cartes_perso', {op: 'map_place', id: Number(it.id)}), p = r.place || {};
                if (p.lat == null || p.lon == null) { toast(T('« {x} » n’a pas encore de position sur la carte.', {x: p.name || it.title || ''}), 'error'); return; }
                setOpts({origin: {id: Number(p.id), title: it.title || p.name, lat: p.lat, lon: p.lon}}); residebar(); redraw();
                undoToast(T('Centre des anneaux : {p}', {p: p.name || it.title || ''}), {undo: () => { setOpts({origin: before || null}); residebar(); redraw(); }});
            } catch (er) { toast(er.message, 'error'); }
        });
        box.querySelector('[data-cav-origin-reset]')?.addEventListener('click', e => { e.preventDefault(); const before = opts().origin; setOpts({origin: null}); residebar(); redraw(); undoToast(T('Centre des anneaux : le lieu proposé'), {undo: () => { setOpts({origin: before}); residebar(); redraw(); }}); });
        box.querySelector('[data-cav-print]')?.addEventListener('click', e => { e.preventDefault(); PARTS().mapPrint?.(); });
        box.querySelectorAll('[data-cav-color]').forEach(slot => {
            const k = slot.dataset.cavColor, U = UI(); if (!U.colorField || slot.firstChild) return; // les couleurs : seulement par le champ commun
            const cf = U.colorField({value: hex(opts()[k]), compact: true}); slot.appendChild(cf);
            cf.input.addEventListener('change', () => { const v = hex(cf.value), before = opts()[k]; if (v === before) return; setOpts({[k]: v}); redraw(); undoToast(T('Couleur changée'), {undo: () => { setOpts({[k]: before}); residebar(); redraw(); }}); });
        });
        if (['person', 'lines', 'branch', 'gen', 'hull', 'rings'].includes(S().mapDisplay) || ['sosa', 'ancestors', 'age', 'reliab'].some(on)) loadPeople();
    }

    /* ═════ branchement dans la Carte ═════ */
    ext.mapSetup.push(() => {
        const stage = document.getElementById('map-stage'); if (!stage) return;
        const route = stage.querySelector('#map-route-layer'), overlay = stage.querySelector('#map-overlay');
        if (!stage.querySelector('#cav-under')) route?.insertAdjacentHTML('beforebegin', '<svg class="cav-svg cav-under" id="cav-under" aria-hidden="true"></svg>');
        if (!stage.querySelector('#cav-canvas')) overlay?.insertAdjacentHTML('beforebegin', '<canvas class="cav-canvas" id="cav-canvas" aria-hidden="true"></canvas>');
        if (!stage.querySelector('#cav-top')) overlay?.insertAdjacentHTML('afterend', '<svg class="cav-svg cav-top" id="cav-top" aria-hidden="true"></svg>');
        stage.addEventListener('pointerdown', onStageDown, true);
        stage.addEventListener('click', onStageClick);
        underMemo = {k: '', html: '', box: null}; miniMemo.k = '';
    });
    ext.mapDraw.push(c => { F = c; });
    ext.mapAfterDraw.push(d => {
        const stage = F?.stage; if (!stage?.isConnected || S().module !== 'carte') return;
        stage.classList.toggle('cav-print', on('print'));
        stage.classList.toggle('cav-on', active());
        if (on('sosa') || on('age') || on('reliab') || (active() && ['person', 'lines', 'branch', 'gen', 'hull', 'surname'].includes(S().mapDisplay)) || S().mapDisplay === 'rings') peopleNow();
        drawUnder(stage);
        drawCanvas(stage);
        drawTop(stage, d);
        paintMarkers(d);
        drawMini(stage);
    });
    ext.mapLegendRows.push(() => legendRows());

    ext.carteAffichages = {MODES, CANVAS, OPTIONS, optState, subHtml, optSubHtml, bindSide, ancestors, loadPeople, opts, setOpts, yearShown, legendRows,
        state: () => ({people: people ? {n: people.by.size, src: people.src.size, hyp: people.hyp.size, root: people.root, origin: people.origin} : null, hits: hits.length, scaleKm, groups: active() ? (S().mapDisplay === 'hex' ? hexBins(F.z).list.length : ['person', 'lines'].includes(S().mapDisplay) ? personPts()?.list.length : placeGroups(['prop'].includes(S().mapDisplay) ? 'kind' : S().mapDisplay).list.length) : 0,
            lines: S().mapDisplay === 'lines' ? personPts()?.lines.length : 0, hulls: S().mapDisplay === 'hull' ? (hulls() || []).length : 0, rings: rings()?.list.length || 0, border: on('borders') ? (bordersD ? (bordersAt(yearShown())?.year || 0) : -1) : 0, under: (underMemo.html.match(/<path/g) || []).length})};
})();
(() => { const A = window.LCNDA_APP; if (A?.state?.module === 'carte' && A.state.bootstrap) A.renderSidebar?.(); })(); // la colonne attendait ce fichier (O–X, options)
