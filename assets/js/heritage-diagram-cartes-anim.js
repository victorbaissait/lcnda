/* LCNDA — 🎞 Les trois cartes animées, aussi en diagrammes (Graphiques → Diagrammes → Nouveau diagramme → Cartes) :
 *   🌠 glowtrails — Traînées lumineuses ; 🏡 settlemap — La famille s'installe ; 📊 map2bar — De la carte à la barre.
 * L'image fixe : la dernière image (tous les traits, tous les foyers, la barre entière) sur le fond des cartes de Graphiques
 * (ext.diagramCartesPlus2.H.frame : le 🗺 fond de ⚙️ Personnaliser s'applique). Sous l'aperçu : « ▶ Aperçu » (l'animation elle-même,
 * dessinée par le moteur du Studio, heritage-anim-cartes.js ; « Réduire les animations » : la dernière image, sans mouvement) et
 * « 🎞 Animer » (le Studio s'ouvre sur cette scène : sa RECETTE — la base relue, ce diagramme enregistré relu par son numéro, ou
 * l'exemple — et ses réglages ; couleurs, textes, caméra ◆, puis MP4 / WebM / GIF ou le Montage vidéo).
 * « Depuis l'app » : api.php?action=anim_cartes (lib/anim_cartes.php) — jamais un vivant ni une fiche confidentielle, aucun nom de
 * personne. Exemples : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE. Essai : tests/test-anim-cartes.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, AC = ext.animCartes; if (!P2 || !AC) return;
    const {T: TX, esc, num, clamp, r1, r2, str, C, pl, yearOf, emptyMsg, frame, pane, bindGo, sel, val, mapOpts, REC, i18n, A, GC} = P2.H;
    const rows = (spec, key = 'rows') => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object').slice(0, 40000);
    const okLL = (la, lo) => Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 85 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0);
    const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const SRC = () => i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.');
    const DEMO = () => i18n('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.');
    const CAPN = 3000;
    const proHtml = (k, v) => { const t = AC.PRO[`${k}:${v}`]; return t ? `<small class="ui-hint">${esc(i18n(t))}</small>` : ''; };
    const DEFS = {mode: 'both', dialStyle: 'ring', by: 'occ'}, PKEY = {dialStyle: 'dial'};
    const PRO = k => C(k + 'Pro', '', 'html', {html: s => proHtml(PKEY[k] || k, k === 'longOnly' ? (s.o?.longOnly ? 'on' : '') : String(s.o?.[k] || DEFS[k] || ''))});
    const LOOKSEL = [C('look', 'Allure (pour l’animation)', 'select', {choices: Object.entries(AC.LOOKS).map(([k, L]) => [k, L.label])}), C('lookPro', '', 'html', {html: s => `<small class="ui-hint">${esc(i18n((AC.LOOKS[s.o?.look] || AC.LOOKS.dark).pro))}</small>`})];

    /* ═════ l'image fixe (la dernière image) ═════ */
    const curve = (x1, y1, x2, y2, bend) => { const mx = (x1 + x2) / 2 + (y2 - y1) * bend, my = (y1 + y2) / 2 - (x2 - x1) * bend; return `M${r1(x1)},${r1(y1)} Q${r1(mx)},${r1(my)} ${r1(x2)},${r1(y2)}`; };
    const KCOL = {l: '#2f8a3a', g: '#1f6fbf', one: '#c2611a'}, HCOL = {k: '#d07a10', c: '#2a6a9a', s: '#6b6b6b'};
    const dataOf = (type, spec) => AC.fromSpec(type, {kind: type, rows: rows(spec)});
    function foot(spec, h, fs, w, lines) { let svg = '', y = h; lines.forEach(t => { svg += TX(0, y + fs * .8, t, {size: fs * .72, fill: '#555'}); y += fs * 1.1; }); if (spec.o?.source) { svg += TX(0, y + fs * .8, spec.o.source, {size: fs * .66, fill: '#777'}); y += fs * 1.1; } return {svg, h: y}; }
    function glowtrails(spec, W, fs) {
        const o = spec.o || {}, d = dataOf('glowtrails', spec), tr = AC.core.trailsOf(d, o.cap || CAPN);
        const F = frame(spec, W, fs, tr.list.flatMap(t => [t.a, t.b])); if (F.wait) return F.wait;
        let svg = `<g data-c2-total="${tr.n}" data-acm-kind="glowtrails"></g>` + F.open + '<g class="acm-trails" fill="none" stroke-linecap="round">';
        tr.list.forEach(t => { const [x1, y1] = F.pr.p(t.a[0], t.a[1]), [x2, y2] = F.pr.p(t.b[0], t.b[1]); if (!Number.isFinite(x1) || !Number.isFinite(x2)) return; svg += `<path d="${curve(x1, y1, x2, y2, t.bend)}" stroke="${KCOL[o.colorBy === 'one' ? 'one' : t.k] || KCOL.one}" stroke-opacity=".35" stroke-width="${r2(clamp(W / 600, .8, 2) * clamp(num(o.width) || 1, .2, 5))}"/>`; });
        svg += '</g>' + F.close;
        const f = foot(spec, F.h, fs, W, tr.capped ? [i18n('{n} traînées montrées sur {t}, prises régulièrement sur toute la période.', {n: String(tr.shown), t: String(tr.n)})] : []);
        if (!tr.n) svg += emptyMsg(F.w, F.h, fs, 'Prends les déplacements de ta famille (« Depuis l’app ») : il faut deux lieux et une année.');
        const kinds = [...new Set(tr.list.map(t => (o.colorBy === 'one' ? 'one' : t.k)))];
        return {h: f.h, svg: svg + f.svg, geo: F.geo, legend: kinds.map(k => ({label: i18n({l: 'Une vie : naissance → résidences → décès', g: 'D’un parent à l’enfant', one: 'Le trajet'}[k] || k), color: KCOL[k] || KCOL.one, type: 'line'})),
            desc: i18n('Traînées lumineuses : {n}.', {n: pl(tr.n, 'déplacement')})};
    }
    function settlemap(spec, W, fs) {
        const o = spec.o || {}, H0 = AC.core.homesOf(dataOf('settlemap', spec), o.link || 'far'), list = AC.core.capList(H0, clamp(num(o.cap) || CAPN, 50, CAPN));
        const F = frame(spec, W, fs, list.flatMap(h => (h.link ? [h.at, h.link] : [h.at]))); if (F.wait) return F.wait;
        const kms = list.filter(h => h.link).map(h => h.km).sort((a, b) => a - b), minKm = o.longOnly && kms.length ? kms[clamp(Math.floor(kms.length * (1 - clamp(num(o.longPct) || 25, 5, 100) / 100)), 0, kms.length - 1)] : 0;
        let svg = `<g data-c2-total="${H0.length}" data-acm-kind="settlemap"></g>` + F.open + '<g class="acm-links" fill="none" stroke="#555" stroke-opacity=".35">';
        list.forEach(h => { if (!h.link || h.km < minKm || o.lines === false) return; const [px, py] = F.pr.p(h.link[0], h.link[1]), [x, y] = F.pr.p(h.at[0], h.at[1]); if (Number.isFinite(px) && Number.isFinite(x)) svg += `<path d="M${r1(px)},${r1(py)} Q${r1((px + x) / 2)},${r1((py + y) / 2 - Math.min(80, Math.hypot(x - px, y - py) * .35))} ${r1(x)},${r1(y)}"/>`; });
        svg += '</g><g class="acm-homes">';
        list.forEach(h => { const [x, y] = F.pr.p(h.at[0], h.at[1]); if (Number.isFinite(x)) svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${h.type === 's' ? 2 : h.type === 'c' ? 3 : 4}" fill="${HCOL[h.type]}" fill-opacity=".85"/>`; });
        svg += '</g>' + F.close;
        const f = foot(spec, F.h, fs, W, H0.length ? [i18n('{n} foyers, de {a} à {b}.', {n: String(H0.length), a: String(H0[0].y), b: String(H0[H0.length - 1].y)})] : []);
        if (!H0.length) svg += emptyMsg(F.w, F.h, fs, 'Prends les foyers de ta famille (« Depuis l’app ») : il faut un lieu et une année.');
        return {h: f.h, svg: svg + f.svg, geo: F.geo, legend: ['k', 'c', 's'].map(k => ({label: i18n({k: 'Familles avec enfants', c: 'Couples', s: 'Personnes seules'}[k]), color: HCOL[k]})), desc: i18n('La famille s’installe : {n}.', {n: pl(H0.length, 'foyer')})};
    }
    function map2bar(spec, W, fs) {
        const o = spec.o || {}, d = dataOf('map2bar', spec), CT = AC.core.catsOf(d, Array.isArray(o.order) ? o.order : []);
        const pts = (d.rows || []).map(r => { const p = d.places[r[0]]; return p ? {at: [p[2], p[1]], c: CT.groupOf.get(String(r[2])) || String(r[2])} : null; }).filter(Boolean);
        const F = frame(spec, W, fs, pts.map(x => x.at)); if (F.wait) return F.wait;
        const colOf = k => CT.list.find(c => c.key === k)?.color || '#888';
        let svg = `<g data-c2-total="${CT.total}" data-acm-kind="map2bar" data-acm-pct="${CT.list.map(c => c.pct).join(',')}"></g>` + F.open + '<g class="acm-pts">';
        AC.core.capList(pts, CAPN).forEach(x => { const [px, py] = F.pr.p(x.at[0], x.at[1]); if (Number.isFinite(px)) svg += `<rect x="${r1(px - 1.5)}" y="${r1(py - 1.5)}" width="3" height="3" fill="${colOf(x.c)}" fill-opacity=".8"/>`; });
        svg += '</g>' + F.close;
        let y = F.h + fs * .8, x = 0; const bh = fs * 1.6;
        svg += `<g class="acm-bar"><rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(bh)}" fill="none" stroke="#888"/>`;
        CT.list.forEach(c => { const w = W * c.pct / 100; svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(bh)}" fill="${c.color}"><title>${esc(`${c.label} : ${c.pct} %`)}</title></rect>`; x += w; });
        svg += '</g>'; y += bh + fs * .6;
        const cols = W < 520 ? 1 : 2, cw = W / cols;
        CT.list.forEach((c, i) => { const cx = (i % cols) * cw, cy = y + Math.floor(i / cols) * fs * 1.3; svg += `<rect x="${r1(cx)}" y="${r1(cy)}" width="${r2(fs * .8)}" height="${r2(fs * .8)}" fill="${c.color}"/>` + TX(cx + fs, cy + fs * .45, `${c.label} · ${c.pct} %`, {size: fs * .8}); });
        y += Math.ceil(CT.list.length / cols) * fs * 1.3;
        const f = foot(spec, y, fs, W, []);
        if (!CT.list.length) svg += emptyMsg(F.w, F.h, fs, 'Prends les points de ta famille (« Depuis l’app ») : il faut un lieu.');
        return {h: f.h, svg: svg + f.svg, geo: F.geo, legend: [], desc: i18n('De la carte à la barre : {n}.', {n: CT.list.map(c => `${c.label} ${c.pct} %`).join(', ')})};
    }

    /* ═════ « Depuis l'app » ═════ */
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['desc', 'Mes descendants'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const nm = (P, id) => { const p = P?.[id] ?? P?.[String(id)]; return p && okLL(Number(p[1]), Number(p[2])) ? p : null; };
    async function fetchRows(type, q) {
        const r = await A().api('anim_cartes', q); if (r.error) throw new Error(r.error); const P = r.places || {};
        if (type === 'glowtrails') return (r.rows || []).map(([a, b, y, k]) => { const x = nm(P, a), z = nm(P, b); return x && z ? {a: x[0], alat: String(x[1]), alon: String(x[2]), b: z[0], blat: String(z[1]), blon: String(z[2]), year: String(y), kind: k} : null; }).filter(Boolean);
        if (type === 'settlemap') return AC.core.homesOf(r, 'far').map(h => ({year: String(h.y), place: h.name, lat: String(h.at[1]), lon: String(h.at[0]), type: h.type, parent: '', plat: h.link ? String(h.link[1]) : '', plon: h.link ? String(h.link[0]) : '', kids: String(h.kids)}));
        const cats = new Map((r.cats || []).map(([k, l, c]) => [String(k), [i18n(String(l || k)), c]]));
        return (r.rows || []).map(([p, y, c]) => { const x = nm(P, p), m = cats.get(String(c)) || [String(c), '']; return x ? {place: x[0], lat: String(x[1]), lon: String(x[2]), year: String(y), cat: m[0], color: m[1] || ''} : null; }).filter(Boolean);
    }
    const fromApp = type => ({
        html: () => pane({glowtrails: '🌠 Les déplacements de ta famille', settlemap: '🏡 Les foyers de ta famille', map2bar: '📊 Les points de ta famille, rangés'}[type],
            'Jamais un vivant ni une fiche confidentielle, aucun nom de personne. La recette est gardée : « 🎞 Animer » relira la base.',
            sel('pop', 'Qui', POP) + (type === 'glowtrails' ? sel('mode', 'Quels déplacements', [['both', 'Toute une vie et de parent à enfant'], ['life', 'Une vie : naissance → résidences → décès'], ['gen', 'Du lieu d’un parent à celui de l’enfant']]) : '')
            + (type === 'map2bar' ? sel('by', 'Ranger par', [['occ', 'Le métier du père (naissances)'], ['event', 'La sorte d’événement'], ['side', 'Le côté (père ou mère)'], ['surname', 'Le nom de famille']]) : '')),
        bind: (box, io) => bindGo(box, async () => {
            const q = {what: type === 'glowtrails' ? 'moves' : type === 'settlemap' ? 'homes' : 'bar', pop: val(box, 'pop') || 'all'};
            if (type === 'glowtrails') q.mode = val(box, 'mode') || 'both'; if (type === 'map2bar') q.by = val(box, 'by') || 'occ';
            const s = io.spec(); s.rows = await fetchRows(type, q);
            if (!s.rows.length) throw new Error(i18n('Rien à montrer avec un lieu connu pour ce choix.'));
            s.o = {...(s.o || {}), src: 'family', pop: q.pop, ...(q.mode ? {mode: q.mode} : {}), ...(q.by ? {by: q.by, order: []} : {}), source: SRC()};
            io.apply(s); return pl(s.rows.length, 'ligne');
        }),
    });

    /* ═════ les exemples ═════ */
    const sampleRows = type => {
        const d = AC.sampleData(type), P = d.places;
        if (type === 'glowtrails') return d.rows.map(([a, b, y, k]) => ({a: P[a][0], alat: String(P[a][1]), alon: String(P[a][2]), b: P[b][0], blat: String(P[b][1]), blon: String(P[b][2]), year: String(y), kind: k}));
        if (type === 'settlemap') return AC.core.homesOf(d, 'far').map(h => ({year: String(h.y), place: h.name, lat: String(h.at[1]), lon: String(h.at[0]), type: h.type, parent: '', plat: h.link ? String(h.link[1]) : '', plon: h.link ? String(h.link[0]) : '', kids: String(h.kids)}));
        const cats = new Map(d.cats.map(([k, l, c]) => [k, [i18n(l), c]]));
        return d.rows.map(([p, y, c]) => ({place: P[p][0], lat: String(P[p][1]), lon: String(P[p][2]), year: String(y), cat: cats.get(c)[0], color: cats.get(c)[1]}));
    };
    const sample = type => () => ({o: {title: i18n({glowtrails: 'La famille en mouvement', settlemap: 'La famille s’installe', map2bar: 'De quoi la famille vivait-elle ?'}[type]), src: 'sample', source: DEMO(), map: 'fr', look: 'dark'}, rows: sampleRows(type)});

    /* ═════ ▶ Aperçu (le moteur du Studio, sur un canevas) et 🎞 Animer ═════ */
    const sceneOf = (type, spec, api) => {
        const sc = AC.TYPES[type].make({}), o = spec?.o || {};
        if (o.look && AC.LOOKS[o.look]) AC.applyLook(sc, o.look);
        return Object.assign(sc, AC.sceneFromSpec(type, spec, {id: api?.id?.() || 0, name: api?.name?.() || ''}));
    };
    function bar(prev, type, api) {
        const host = prev.parentElement; if (!host) return;
        let b = host.querySelector(':scope > .acm-bar-x');
        if (!b) {
            b = document.createElement('div'); b.className = 'acm-bar-x'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', i18n('L’animation'));
            b.innerHTML = `<div class="acm-bar-row"><button type="button" class="button small secondary" data-acm-play aria-pressed="false">▶ ${esc(i18n('Aperçu'))}</button>${ext.openAnimStudio ? `<button type="button" class="button small" data-acm-anim title="${esc(i18n('Le Studio d’animation : couleurs, textes, caméra ◆, musique, puis MP4, WebM, GIF ou le Montage vidéo'))}">🎞 ${esc(i18n('Animer'))}</button>` : ''}<small class="muted" data-acm-st></small></div><canvas class="acm-cv" width="640" height="360" hidden></canvas>`;
            prev.after(b);
            new MutationObserver(() => { const k = prev.querySelector('[data-acm-kind]')?.getAttribute('data-acm-kind'); b.hidden = !k; if (k) b.dataset.kind = k; }).observe(prev, {childList: true, subtree: false});
            b.addEventListener('click', async e => {
                const kind = b.dataset.kind || type, spec = JSON.parse(JSON.stringify(b._api?.spec?.() || {}));
                if (e.target.closest('[data-acm-anim]')) { stop(b); ext.openAnimStudio({scene: sceneOf(kind, spec, b._api)}); return; }
                const pb = e.target.closest('[data-acm-play]'); if (!pb) return;
                if (b._raf) { stop(b); return; }
                play(b, kind, spec);
            });
        }
        b._api = api; b.dataset.kind = type; b.hidden = false; stop(b);
    }
    function stop(b) { cancelAnimationFrame(b._raf || 0); b._raf = 0; const pb = b.querySelector('[data-acm-play]'); if (pb) { pb.textContent = `▶ ${i18n('Aperçu')}`; pb.setAttribute('aria-pressed', 'false'); } }
    async function play(b, type, spec) {
        const R = ext.animRender, cv = b.querySelector('canvas'), st = b.querySelector('[data-acm-st]'), pb = b.querySelector('[data-acm-play]'); if (!R || !cv) return;
        const sc = {...sceneOf(type, spec, null), id: 'acm-prev-' + type, src: rows(spec).length ? 'rows' : 'sample', rows: rows(spec).slice(0, 20000), dur: 8}, proj = {scenes: [sc], bg: '#000000'};
        cv.hidden = false; const g = cv.getContext('2d'); st.textContent = i18n('Préparation…');
        try { await R.prepare(sc, cv.width, cv.height); } catch (err) { st.textContent = err.message || String(err); return; }
        if (calm()) { await R.drawFrame(g, proj, 8, cv.width, cv.height); st.textContent = i18n('Mouvements réduits : la dernière image, sans mouvement.'); return; }
        st.textContent = ''; pb.textContent = `⏸ ${i18n('Pause')}`; pb.setAttribute('aria-pressed', 'true');
        const t0 = performance.now(); let busy = false;
        const loop = async now => { if (!b.isConnected) return; const t = ((now - t0) / 1000) % 9; if (!busy) { busy = true; await R.drawFrame(g, proj, Math.min(8, t), cv.width, cv.height); busy = false; } b._raf = requestAnimationFrame(loop); };
        b._raf = requestAnimationFrame(loop);
    }
    const afterDraw = type => (prev, api) => { P2.H.afterDraw(prev, api); bar(prev, type, api); };

    /* ═════ rangées dans « Cartes » ═════ */
    const COMMON = [C('title', 'Titre'), ...LOOKSEL, C('cap', 'Au plus (traits ou points dessinés)', 'range', {min: 50, max: CAPN, step: 50, def: CAPN}), ...mapOpts.filter(x => x.k !== 'fit'), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND})];
    const KINDS = {
        glowtrails: ['🌠', 'Traînées lumineuses (les déplacements, animés)', glowtrails,
            [{key: 'rows', label: 'Les déplacements (un par ligne)', cols: [C('a', 'D’où (lieu)'), C('alat', 'Latitude', 'number'), C('alon', 'Longitude', 'number'), C('b', 'Vers où (lieu)'), C('blat', 'Latitude', 'number'), C('blon', 'Longitude', 'number'), C('year', 'Année'), C('kind', 'Sorte (l : une vie, g : parent → enfant)')]}],
            [REC, C('mode', 'Quels déplacements', 'select', {choices: [['both', 'Toute une vie et de parent à enfant'], ['life', 'Une vie : naissance → résidences → décès'], ['gen', 'Du lieu d’un parent à celui de l’enfant']], when: s => s.o?.src === 'family'}), PRO('mode'),
                C('colorBy', 'Couleurs', 'select', {choices: [['kind', 'Selon la sorte de déplacement'], ['one', 'Une seule couleur']]}), C('glow', 'Lueur', 'range', {min: 0, max: 1, step: .05, def: .6}), C('trailLen', 'Longueur des traînées', 'range', {min: .05, max: 1, step: .05, def: .45}), C('width', 'Épaisseur des traits', 'range', {min: .2, max: 5, step: .1, def: 1}),
                C('dialStyle', 'Allure du cadran', 'select', {choices: [['ring', 'Anneau qui se remplit'], ['ticks', 'Graduations (horloge)'], ['minimal', 'Sobre']]}), PRO('dialStyle'), C('periods', 'Titres des périodes (« 1750 Le Limousin ; 1800 Les départs »)'), ...COMMON]],
        settlemap: ['🏡', 'La famille s’installe (foyers année après année, animés)', settlemap,
            [{key: 'rows', label: 'Les foyers (un par ligne)', cols: [C('year', 'Année'), C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('type', 'Sorte (k : avec enfants, c : couple, s : seul)'), C('parent', 'Lieu de naissance d’un parent'), C('plat', 'Latitude', 'number'), C('plon', 'Longitude', 'number'), C('kids', 'Enfants', 'number')]}],
            [REC, C('longOnly', 'Seulement les traits les plus longs', 'check', {def: false}), PRO('longOnly'), C('longPct', 'Part des traits gardés', 'range', {unit: '%', min: 5, max: 100, step: 5, def: 25, when: s => !!s.o?.longOnly}), C('lineLife', 'Les traits restent', 'range', {unit: 'ans', min: .5, max: 60, step: .5, def: 8}), C('dot', 'Taille des points', 'range', {min: .2, max: 5, step: .1, def: 1}), ...COMMON]],
        map2bar: ['📊', 'De la carte à la barre (les points s’envolent dans une barre)', map2bar,
            [{key: 'rows', label: 'Les points (un par ligne)', cols: [C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année'), C('cat', 'Catégorie'), C('color', 'Couleur', 'color')]}],
            [REC, C('subtitle', 'Sous-titre'), C('barH', 'Hauteur de la barre', 'range', {min: .3, max: 3, step: .1, def: 1}), C('legendCols', 'Colonnes de la légende', 'range', {min: 1, max: 3, step: 1, def: 2}), ...COMMON]],
    };
    Object.entries(KINDS).forEach(([k, [icon, label, fn, grids, options]]) => P2.add(k, {icon, label, render: GC.remember(fn), noLegend: k === 'map2bar', afterDraw: afterDraw(k), multi: false, multiWhy: 'Une seule donnée à la fois.',
        grids, options, sample: sample(k), fromApp: fromApp(k), describe: spec => i18n('{t} : {n}.', {t: i18n(label), n: pl(rows(spec).length, 'ligne')})}));

    if (typeof document !== 'undefined') {
        const css = `.acm-bar-x{display:flex;flex-direction:column;gap:6px;margin:6px 0;max-width:100%;box-sizing:border-box}.acm-bar-x[hidden]{display:none}
.acm-bar-row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;min-width:0}.acm-bar-x .button{border-radius:0}
.acm-cv{width:100%;max-width:640px;height:auto;border:2px solid var(--ink,#111);box-shadow:4px 4px 0 var(--blue,#2f6fed);background:#0b0d12}`;
        const put = () => { if (document.getElementById('acm-dg-css') || !document.head) return; const st = document.createElement('style'); st.id = 'acm-dg-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    /* « Graphique » : des points de départ tout prêts dans « Depuis l'app », comme les autres cartes */
    const POPSET = extra => POP.map(([k, l]) => [l, {'[data-cq="pop"]': k, ...extra}]);
    const PRESETS = {
        glowtrails: [...POPSET({'[data-cq="mode"]': 'both'}), ['Une vie : naissance → résidences → décès', {'[data-cq="mode"]': 'life', '[data-cq="pop"]': 'all'}], ['Du lieu d’un parent à celui de l’enfant', {'[data-cq="mode"]': 'gen', '[data-cq="pop"]': 'all'}]],
        settlemap: POPSET({}),
        map2bar: [['De quoi la famille vivait-elle ?', {'[data-cq="by"]': 'occ', '[data-cq="pop"]': 'all'}], ['La sorte d’événement', {'[data-cq="by"]': 'event', '[data-cq="pop"]': 'all'}], ['Le côté (père ou mère)', {'[data-cq="by"]': 'side', '[data-cq="pop"]': 'anc'}], ['Le nom de famille', {'[data-cq="by"]': 'surname', '[data-cq="pop"]': 'all'}], ...POPSET({'[data-cq="by"]': 'occ'})],
    };
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v.map(([l, set]) => [i18n(l), set]); }); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    ext.diagramCartesAnim = {KINDS: Object.keys(KINDS), sceneOf, sampleRows, fetchRows};
})();
