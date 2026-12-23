/* LCNDA — 📊 Diagrammes du lot 18 a (galerie « ＋ Nouveau » ; mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  🌌 l18cosmic   — Calendrier cosmique de la famille : toute l'histoire connue ramenée à une année (ou une vie à 24 heures) ;
 *  🎢 l18joys     — Courbe des joies et des peines : une courbe qui monte avec les naissances et les mariages, descend avec les deuils ;
 *  🕯 l18orphans  — Âge à la perte des parents : à quel âge les enfants ont perdu leur père, leur mère, siècle par siècle ;
 *  👶 l18rank     — Le destin selon le rang de naissance : aîné, cadets, benjamin — mariés, morts jeunes, restés au pays, partis ;
 *  🚶 l18cohort   — Destins d'une génération : les personnes nées dans une décennie, en flux vers ce qu'elles sont devenues ;
 *  💍 l18wnames   — Les noms d'une femme : nom de naissance, « épouse X », « veuve X », « épouse Y » sur une frise ;
 *  🏥 l18inst     — Les institutions d'une vie : école, caserne, hôpital, hospice… (« probable » quand seul un texte en parle) ;
 *  🎖 l18quals    — L'échelle des qualités : sieur, honorable homme, laboureur, journalier… génération par génération ;
 *  🧍 l18portrait — Portrait-robot de la lignée : cheveux, yeux et taille des registres matricules (jamais de photo ni de visage) ;
 *  🎲 l18thread   — Le fil improbable : dans chaque fratrie de la lignée, la part qui a eu des enfants, et la « chance d'être là ».
 * « Partir des données » : la base (anim_people) et api diagram_lot17&what=l18ainst|l18aquals|l18aphys (lib/diagram_lot18a.php), avec la
 * règle des exports : une fiche confidentielle n'est jamais prise, un vivant n'est jamais nommé et ses dates ne sont pas prises.
 * Ce qui est déduit est dit (« probable », « estimé », « d'après le mot de l'acte »). Tout est calculé sur l'ordinateur, rien ne part
 * sur Internet. 📐 Améliorer dans l'atelier de mise en page (ext.diagramPlus7.toLayout). Essai : tests/test-diagrammes-lot18a.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, num, n0, color, clamp, r1, fmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, mix, contrast, pick, rnd, yearOf, NOWY, INK, MUTED, LINE, yearAxis, wrap, lines,
        base, rootOf, sosaOf, km, appOf, PALETTE_OPT} = L17.H;
    const ok = Number.isFinite;
    const yOf = v => { const y = yearOf(v); return y === null || !(y > -3000 && y < 3000) ? NaN : y; }; // une année hors de -3000…3000 n'en est pas une
    const yI = v => { const y = yOf(v); return ok(y) ? Math.floor(y + 1e-9) : NaN; };
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const livingErr = () => new Error(i18n('Cette personne est vivante : ses dates ne sont pas prises. Choisis un ancêtre.'));
    const lifeEvents = (D, p) => (ext.diagramLot17d?.lifeEvents ? ext.diagramLot17d.lifeEvents(D, p) : []);
    const ROMAN = n => [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]].reduce((s, [r, v]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
    /** une note en italique, centrée, sur au plus n lignes → {svg, h} */
    const noteAt = (W, y, s, fs, n = 3) => { const l = wrap(s, W * .96, fs * .66, n), h = l.length * fs * .66 * 1.15; return {svg: lines(W / 2, y + h / 2, l, fs * .66, {fill: MUTED, italic: true}), h: h + fs * .3}; };
    /** une liste numérotée sur 1 ou 2 colonnes → {svg, h} */
    function listAt(W, y, items, fs) {
        const cols = W >= fs * 40 ? 2 : 1, lw = W / cols, lh = fs * 1.12; let svg = '';
        items.forEach((t, j) => { svg += T((j % cols) * lw, y + Math.floor(j / cols) * lh + lh / 2, cut(t, lw - fs * .5, fs * .7), {anchor: 'start', size: fs * .7}); });
        return {svg, h: Math.ceil(items.length / cols) * lh};
    }
    const surnameOf = s => { s = str(s, 80); const caps = s.match(/\b([A-ZÀ-ÝŒ][A-ZÀ-ÝŒ'’ -]*[A-ZÀ-ÝŒ])\s*$/u); return (caps ? caps[1] : s.split(/\s+/).at(-1) || '').toUpperCase(); };
    const yesNo = v => { const t = fold(v); return /^(oui|o|yes|y|1|x|vrai|true)$/.test(t) ? 1 : /^(non|n|no|0|faux|false)$/.test(t) ? 0 : NaN; };
    const pct = v => `${fmt(v * 100, 0)} %`;

    /* ─── outils de la base (sans vivant, sans fiche confidentielle) ─── */
    const dead = (D, p) => !!p && !D.isLiving(p);
    const spousesOf = (D, p) => D.couples.filter(c => c[0] === p.id || c[1] === p.id).map(c => ({q: D.byId.get(c[0] === p.id ? c[1] : c[0]), y: c[2], pl: c[3]})).filter(x => x.q).sort((a, b) => (a.y ?? 9999) - (b.y ?? 9999));
    function siblingsOf(D, p) {
        if (!p.fa && !p.mo) return [p];
        const ids = new Set([...(D.kids.get(p.fa) || []), ...(D.kids.get(p.mo) || [])]);
        return [...ids].map(id => D.byId.get(id)).filter(q => q && (!p.fa || q.fa === p.fa) && (!p.mo || q.mo === p.mo));
    }
    const placeKm = (D, a, b) => { const A1 = D.ll(a), B1 = D.ll(b); return A1 && B1 ? km(A1, B1) : NaN; };
    /** mort ailleurs que là où il est né ? (1 / 0 / NaN) : plus de 15 km à vol d'oiseau, ou un autre nom de lieu sans coordonnées */
    function movedOf(D, p) {
        if (!p.bp || !p.dp) return NaN; if (p.bp === p.dp) return 0;
        const d = placeKm(D, p.bp, p.dp); if (ok(d)) return d > 15 ? 1 : 0;
        return fold(D.placeName(p.bp)) === fold(D.placeName(p.dp)) ? 0 : 1;
    }
    const personOf = (D, key) => { const root = rootOf(D), p = key === 'root' ? root : D.byId.get(root[key]); if (!p) throw new Error(i18n('Cette personne n’est pas dans ta base.')); if (D.isLiving(p)) throw livingErr(); if (!ok(p.by)) throw new Error(i18n('Il faut l’année de naissance de cette personne.')); return p; };

    /* ═════════ 🌌 Calendrier cosmique ═════════ */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    /** t (0 à 1) → le moment de l'année (ou de la journée) */
    function cosmicAt(t, mode) {
        t = clamp(t, 0, 1);
        if (mode === 'day') { const mins = Math.min(1439.99, t * 1440); return {h: Math.floor(mins / 60), mi: Math.floor(mins % 60)}; }
        let d = Math.min(364.9999, t * 365), m = 0; while (m < 11 && d >= MDAYS[m]) { d -= MDAYS[m]; m++; }
        const hrs = (d - Math.floor(d)) * 24; return {m, day: Math.floor(d) + 1, dm: d, h: Math.floor(hrs), mi: Math.floor((hrs % 1) * 60)};
    }
    const hm = (h, mi) => i18n('{h} h {m}', {h, m: String(mi).padStart(2, '0')});
    const cosmicText = (c, mode) => (mode === 'day' ? hm(c.h, c.mi) : i18n('le {d} {m} à {t}', {d: c.day === 1 ? i18n('1er') : c.day, m: i18n(MONTHS[c.m]), t: hm(c.h, c.mi)}));
    const yearsWord = v => (v >= 10 ? fmt(v, 0) : v >= 1 ? fmt(v, 1) : fmt(v, 2));
    function cosmic(spec, W, fs) {
        const o = spec.o || {}, mode = o.mode === 'day' ? 'day' : '';
        const ev = rowsOf(spec, 'rows', 400).map((r, i) => ({i, y: yOf(r.date), label: str(r.label, 80), who: str(r.who, 60)})).filter(e => ok(e.y) && e.label);
        if (!ev.length) return empty(W, fs, mode ? 'Pas encore assez de données pour ramener une vie à 24 heures : ajoute des moments (une année et ce qui s’est passé).' : 'Pas encore assez de données pour le calendrier cosmique : ajoute des moments datés (une année et ce qui s’est passé).');
        let a = ok(yOf(o.from)) ? yOf(o.from) : Math.min(...ev.map(e => e.y)), b = ok(yOf(o.to)) ? yOf(o.to) + .999 : mode ? Math.max(...ev.map(e => e.y)) + .999 : NOWY + .999;
        if (!(b > a)) b = a + 1;
        const list = ev.filter(e => e.y >= a - 1e-9 && e.y <= b + 1e-9).sort((p, q) => p.y - q.y || p.i - q.i).map((e, k) => { const t = (e.y - a) / (b - a); return {...e, k: k + 1, t, c: cosmicAt(t, mode)}; });
        if (!list.length) return empty(W, fs, 'Aucun moment entre le début et la fin choisis.');
        const c0 = color(o.color, pick(spec, 0, '')), span = b - a; let svg = '', y = 0;
        const head = mode ? i18n('0 h = {a} · minuit = {b} · 1 heure ≈ {h} ans', {a: Math.floor(a), b: Math.floor(b), h: yearsWord(span / 24)})
            : i18n('1er janvier, 0 h = {a} · 31 décembre, minuit = {b} · 1 jour ≈ {d} ans', {a: Math.floor(a), b: Math.floor(b), d: yearsWord(span / 365)});
        const hl = wrap(head, W * .98, fs * .74, 2); svg += lines(W / 2, fs * (hl.length > 1 ? 1 : .6), hl, fs * .74, {weight: 700, fill: INK}); y = fs * (hl.length > 1 ? 2.4 : 1.4);
        const dot = (x, yy, e, r) => `<g data-l18-ev="${e.i}">${tip(`${e.k}. ${cosmicText(e.c, mode)} — ${e.label} (${Math.floor(e.y)})${e.who ? ' · ' + e.who : ''}`)}<circle cx="${r1(x)}" cy="${r1(yy)}" r="${r1(r)}" fill="${c0}" stroke="${INK}" stroke-width=".8"/></g>`;
        if (mode) { // une vie en 24 heures : un cadran
            const S = Math.min(W, 460), cx = W / 2, Rr = S / 2 - fs * 2.2, cy = y + S / 2;
            svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>`;
            for (let h = 0; h < 24; h++) { const an = -Math.PI / 2 + h / 24 * Math.PI * 2, x1 = cx + Math.cos(an) * Rr, y1 = cy + Math.sin(an) * Rr, l = h % 6 ? fs * .3 : fs * .6;
                svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(cx + Math.cos(an) * (Rr - l))}" y2="${r1(cy + Math.sin(an) * (Rr - l))}" stroke="${INK}"/>`;
                if (h % 3 === 0) svg += T(cx + Math.cos(an) * (Rr - fs * 1.3), cy + Math.sin(an) * (Rr - fs * 1.3), i18n('{h} h', {h}), {size: fs * .66, fill: MUTED}); }
            let lastA = -9, ring = 0;
            list.forEach(e => { const an = -Math.PI / 2 + e.t * Math.PI * 2; ring = an - lastA < .16 ? (ring + 1) % 3 : 0; lastA = an; const rr = Rr + fs * (.85 + ring * .75);
                svg += dot(cx + Math.cos(an) * Rr, cy + Math.sin(an) * Rr, e, fs * .3) + T(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, String(e.k), {size: fs * .58, weight: 800}); });
            svg += T(cx, cy - fs * .4, cut(str(o.who, 60) || i18n('Une vie'), Rr * 1.4, fs * .9), {size: fs * .9, weight: 800}) + T(cx, cy + fs * .7, i18n('en 24 heures'), {size: fs * .72, fill: MUTED});
            y += S + fs * .4;
        } else { // toute l'histoire en une année : 12 mois
            const cols = W >= 760 ? 6 : W >= 520 ? 4 : 3, mw = W / cols, bh = fs * 3, byM = new Map();
            list.forEach(e => { if (!byM.has(e.c.m)) byM.set(e.c.m, []); byM.get(e.c.m).push(e); });
            for (let m = 0; m < 12; m++) { const x = (m % cols) * mw, yy = y + Math.floor(m / cols) * (bh + fs * .4), has = byM.get(m) || [];
                svg += `<rect x="${r1(x + 2)}" y="${r1(yy)}" width="${r1(mw - 4)}" height="${r1(bh)}" fill="${has.length ? mix(c0, '#ffffff', .82) : '#ffffff'}" stroke="${INK}" stroke-width="1.2"/>`
                    + T(x + fs * .4, yy + fs * .7, cut(i18n(MONTHS[m]), mw - fs * 2.4, fs * .7), {anchor: 'start', size: fs * .7, weight: 700}) + (has.length ? T(x + mw - fs * .4, yy + fs * .7, String(has.length), {anchor: 'end', size: fs * .62, fill: MUTED}) : '');
                const ax0 = x + fs * .5, ax1 = x + mw - fs * .5, ay = yy + bh * .68; svg += `<line x1="${r1(ax0)}" y1="${r1(ay)}" x2="${r1(ax1)}" y2="${r1(ay)}" stroke="${LINE}" stroke-width="1.4"/>`;
                has.forEach(e => { svg += dot(ax0 + e.c.dm / MDAYS[m] * (ax1 - ax0), ay, e, fs * .26); }); }
            y += Math.ceil(12 / cols) * (bh + fs * .4) + fs * .3;
            // décembre jour par jour (là où se tient presque toute l'histoire récente), puis le 31 décembre heure par heure
            const zoom = (items, title, n, at, labelOf) => {
                if (!items.length) return; const L = fs * .6, Wp = W - fs * 1.2, x = v => L + v / n * Wp;
                svg += T(0, y + fs * .6, title, {anchor: 'start', size: fs * .8, weight: 800}); y += fs * 1.6;
                svg += `<line x1="${r1(L)}" y1="${r1(y + fs * 1.6)}" x2="${r1(L + Wp)}" y2="${r1(y + fs * 1.6)}" stroke="${INK}" stroke-width="1.2"/>`;
                labelOf.forEach(([v, s]) => { svg += `<line x1="${r1(x(v))}" y1="${r1(y + fs * 1.6)}" x2="${r1(x(v))}" y2="${r1(y + fs * 1.9)}" stroke="${INK}"/>` + T(x(v), y + fs * 2.4, s, {size: fs * .6, fill: MUTED}); });
                let last = -1e9, lvl = 0; items.forEach(e => { const px = x(at(e)); lvl = px - last < fs * 1.1 ? (lvl + 1) % 2 : 0; last = px; svg += dot(px, y + fs * 1.6, e, fs * .3) + T(px, y + fs * .95 - lvl * fs * .7, String(e.k), {size: fs * .56, weight: 800}); });
                y += fs * 3;
            };
            const dec = list.filter(e => e.c.m === 11);
            zoom(dec, i18n('Décembre, jour par jour'), 31, e => e.c.dm, [[0, '1'], [7, '8'], [14, '15'], [21, '22'], [28, '29'], [31, '31']]);
            const last = list.filter(e => e.c.m === 11 && e.c.day === 31);
            if (last.length > 1) zoom(last, i18n('Le 31 décembre, heure par heure'), 24, e => e.c.h + e.c.mi / 60, [[0, i18n('{h} h', {h: 0})], [6, i18n('{h} h', {h: 6})], [12, i18n('{h} h', {h: 12})], [18, i18n('{h} h', {h: 18})], [24, i18n('minuit')]]);
        }
        const maxL = clamp(Math.round(n0(o.maxLabels, 30)), 5, 80), shown = list.length > maxL ? [...list.slice(0, 3), null, ...list.slice(-(maxL - 3))] : list;
        const L = listAt(W, y + fs * .2, shown.map(e => (e ? `${e.k}. ${cosmicText(e.c, mode)} — ${e.label} (${Math.floor(e.y)})` : '…')), fs); svg += L.svg; y += L.h + fs * .5;
        const N = noteAt(W, y, i18n('Les dates sont ramenées à l’échelle : ce sont des repères, pas des dates réelles.'), fs, 2); svg += N.svg; y += N.h;
        return {h: y + fs * .2, svg, legend: [], desc: i18n('Calendrier cosmique : {n} moments de {a} à {b}.', {n: list.length, a: Math.floor(a), b: Math.floor(b)})};
    }
    const sampleCosmic = () => ({o: {title: i18n('La famille en une seule année'), subtitle: i18n('Exemple inventé'), maxLabels: 30}, rows: [
        [1612, 'le plus ancien acte : baptême d’Antoine MAZAUD à Murat'], [1655, 'mariage de Pierre MAZAUD et Anne LACOMBE'], [1709, 'le grand hiver : la moitié du troupeau perdue'], [1748, 'Jean MAZAUD devient meunier'], [1789, 'Louis MAZAUD signe le cahier du village'],
        [1832, 'naissance de Jean MAZAUD'], [1860, 'mariage avec Marie LACOMBE'], [1885, 'Pierre MAZAUD part travailler à Paris'], [1914, 'Pierre MAZAUD est mobilisé'], [1924, 'naissance de Paul MAZAUD'], [1958, 'naissance de Louise DURAND'], [1999, 'Paul MAZAUD retrouve le moulin'], [2015, 'début des recherches sur la famille VALOMBRE']]
        .map(([date, label]) => ({date: String(date), label: i18n(label), who: ''}))});
    async function cosmicFrom(spec, key) {
        const D = await base(), root = rootOf(D);
        if (key !== 'tree') { const p = personOf(D, key);
            const rows = lifeEvents(D, p).filter(e => e.y >= p.by).map(e => ({date: String(e.y), label: e.what, who: D.nameOf(p)}));
            return {...spec, rows, o: {...(spec.o || {}), mode: 'day', from: String(p.by), to: ok(p.dy) ? String(p.dy) : '', who: D.nameOf(p), title: i18n('La vie de {name} en 24 heures', {name: D.nameOf(p)})}}; }
        const S = sosaOf(D, root, 9), ids = new Set([...S.values()].map(p => p.id)), out = [], seenPl = new Set();
        [...S.values()].filter(p => dead(D, p) && ok(p.by)).sort((p, q) => p.by - q.by).forEach(p => { const pl = D.placeName(p.bp), isNew = pl && !seenPl.has(fold(pl)); if (pl) seenPl.add(fold(pl));
            out.push({date: String(p.by), label: isNew && seenPl.size > 1 ? i18n('{n} naît à {pl}, une première pour la famille', {n: D.nameOf(p), pl}) : i18n('naissance de {n}', {n: D.nameOf(p)}), who: D.nameOf(p), w: isNew ? 2 : 1}); });
        D.couples.forEach(([x, z, y]) => { const p = D.byId.get(x), q = D.byId.get(z); if (ids.has(x) && ids.has(z) && dead(D, p) && dead(D, q) && ok(y)) out.push({date: String(y), label: i18n('mariage de {a} et {b}', {a: D.nameOf(p), b: D.nameOf(q)}), who: '', w: 1}); });
        if (out.length < 2) throw new Error(i18n('Pas encore assez de données : il faut au moins deux ancêtres (non vivants) datés.'));
        out.sort((p, q) => Number(p.date) - Number(q.date)); out[0].label = i18n('le plus ancien moment connu : {l}', {l: out[0].label});
        let rows = out; if (rows.length > 40) { const keep = new Set([rows[0], ...rows.filter(r => r.w > 1), ...rows.slice(-12)]); rows = rows.filter(r => keep.has(r)).slice(0, 28); const rest = out.filter(r => !keep.has(r)); for (let i = 0; rows.length < 40 && i < rest.length; i += Math.max(1, Math.floor(rest.length / 12))) rows.push(rest[i]); rows.sort((p, q) => Number(p.date) - Number(q.date)); }
        return {...spec, rows: rows.map(({date, label, who}) => ({date, label, who})), o: {...(spec.o || {}), mode: '', from: '', to: '', title: i18n('L’histoire de ma famille en une seule année')}};
    }

    /* ═════════ 🎢 Courbe des joies et des peines ═════════ */
    const JOY_RX = [[/d[ée]c[èe]s|deuil|mort|perd|enterr|inhum|veuf|veuve/i, -3], [/mariage|noces|union|fian[çc]/i, 3], [/naissance|bapt[êe]me|\bn[ée]e?\b/i, 2], [/d[ée]part|exil|quitte|[ée]migr|mobilis|guerre|faillite|incendie|maladie/i, -1], [/retour|achat|propri[ée]taire|dipl[ôo]me|r[ée]ussite|h[ée]ritage/i, 1]];
    const joyWeight = label => { for (const [rx, w] of JOY_RX) if (rx.test(String(label))) return w; return 0; };
    function joys(spec, W, fs) {
        const o = spec.o || {}; let b = yI(o.birth);
        const ev = rowsOf(spec, 'rows', 300).map((r, i) => { const label = str(r.label, 70), w0 = num(r.weight); return {i, y: yOf(r.date), label, w: ok(w0) ? clamp(w0, -10, 10) : joyWeight(label), est: !ok(w0)}; }).filter(e => ok(e.y) && e.label).sort((p, q) => p.y - q.y || p.i - q.i);
        if (!ev.length) return empty(W, fs, 'Pas encore assez de données pour la courbe : ajoute des moments de la vie (une année, ce qui s’est passé, et un poids de −5 à +5).');
        if (ok(b) && (b < ev[0].y - 130 || b > ev[0].y + 1)) b = NaN; // une naissance absurde (bien avant ou après les moments) est oubliée
        const half = clamp(n0(o.memory, 6), 0, 40), y0 = ok(b) ? Math.min(b, ev[0].y) : ev[0].y, d0 = yI(o.death), d = ok(d0) && d0 >= ev.at(-1).y - 1 && d0 <= y0 + 130 ? d0 : NaN, y1 = ok(d) && d > y0 ? d + .999 : Math.max(y0 + 1, ev.at(-1).y + 2);
        const byAge = o.axis !== 'year' && ok(b), vAt = t => ev.reduce((s, e) => s + (e.y <= t ? e.w * (half ? Math.pow(.5, (t - e.y) / half) : 1) : 0), 0);
        const step = Math.max(.05, (y1 - y0) / 400), pts = []; for (let t = y0; t <= y1 + 1e-9; t += step) pts.push([t, vAt(t)]);
        const vmax = Math.max(1, ...pts.map(p => Math.abs(p[1]))), H = clamp(W * .42, 170, 340), L = fs * 1.4, Wp = W - L - fs * .8, top = fs * .6, mid = top + H / 2;
        const x = t => L + (t - y0) / (y1 - y0) * Wp, yv = v => mid - v / vmax * (H / 2 - fs * .5), up = color(o.colorUp, '#59a14f'), down = color(o.colorDown, '#e15759');
        const path = f => pts.map(([t, v], k) => `${k ? 'L' : 'M'}${r1(x(t))},${r1(yv(f(v)))}`).join('');
        let svg = `<path d="${path(v => Math.max(0, v))}L${r1(x(y1))},${r1(mid)}L${r1(x(y0))},${r1(mid)}Z" fill="${up}" fill-opacity=".35"/>`
            + `<path d="${path(v => Math.min(0, v))}L${r1(x(y1))},${r1(mid)}L${r1(x(y0))},${r1(mid)}Z" fill="${down}" fill-opacity=".35"/>`
            + `<line x1="${r1(L)}" y1="${r1(mid)}" x2="${r1(L + Wp)}" y2="${r1(mid)}" stroke="${INK}" stroke-width="1"/>`
            + `<path d="${path(v => v)}" fill="none" stroke="${INK}" stroke-width="2"/>`
            + T(L + fs * .2, top + fs * .4, i18n('↑ joies'), {anchor: 'start', size: fs * .7, weight: 700, fill: mix(up, INK, .4)}) + T(L + fs * .2, top + H - fs * .4, i18n('↓ peines'), {anchor: 'start', size: fs * .7, weight: 700, fill: mix(down, INK, .4)});
        // les années (ou les âges) en bas
        if (byAge) { const span = y1 - b, st = span > 80 ? (W < 500 ? 20 : 10) : span > 40 ? 10 : 5; for (let a = 0; b + a <= y1; a += st) { if (b + a < y0) continue; svg += `<line x1="${r1(x(b + a))}" y1="${r1(top + H)}" x2="${r1(x(b + a))}" y2="${r1(top + H + fs * .3)}" stroke="${INK}"/>` + T(x(b + a), top + H + fs * .9, String(a), {size: fs * .7, fill: MUTED}); }
            svg += T(L + Wp, top + H + fs * 1.8, i18n('âge (ans)'), {anchor: 'end', size: fs * .66, fill: MUTED}); }
        else svg += yearAxis(y0, y1, x, top + H, fs, W < 500 ? 4 : 8);
        let lastX = -1e9, lvl = 0;
        ev.forEach((e, k) => { const px = x(e.y), py = yv(vAt(e.y)), c = e.w > 0 ? up : e.w < 0 ? down : MUTED, s = fs * .38, dir = e.w >= 0 ? -1 : 1;
            lvl = px - lastX < fs * 1.2 ? lvl + 1 : 0; lastX = px;
            svg += `<g data-l18-moment="${e.i}">${tip(`${k + 1}. ${Math.floor(e.y)} : ${e.label} (${e.w > 0 ? '+' : ''}${fmt(e.w, 1)}${e.est ? ' ' + i18n('estimé') : ''})`)}<path d="M${r1(px)},${r1(py + dir * s * 1.2)} L${r1(px - s)},${r1(py - dir * s * .6)} L${r1(px + s)},${r1(py - dir * s * .6)}Z" fill="${c}" stroke="${INK}" stroke-width=".8"/></g>`
                + T(px, clamp(py + dir * fs * (1.15 + (lvl % 3) * .75), top + fs * .3, top + H - fs * .3), String(k + 1), {size: fs * .58, weight: 800}); });
        let y = top + H + fs * 2.4;
        const it = ev.map((e, k) => `${k + 1}. ${Math.floor(e.y)}${byAge ? ` (${Math.floor(e.y) - b} ${i18n('ans')})` : ''} : ${e.label} (${e.w > 0 ? '+' : ''}${fmt(e.w, 1)}${e.est ? ', ' + i18n('estimé') : ''})`);
        const Lt = listAt(W, y, it.slice(0, 40), fs); svg += Lt.svg; y += Lt.h + fs * .4;
        const N = noteAt(W, y, i18n('Chaque moment pousse la courbe vers le haut (joie) ou vers le bas (peine), puis son effet s’efface peu à peu (mémoire : {h} ans). Les poids marqués « estimé » sont devinés d’après les mots : change-les dans le tableau.', {h: fmt(half, 0)}), fs, 3);
        svg += N.svg; y += N.h;
        return {h: y + fs * .2, svg, legend: [], desc: i18n('Courbe des joies et des peines : {n} moments.', {n: ev.length})};
    }
    const sampleJoys = () => ({o: {title: i18n('Joies et peines d’une vie'), subtitle: i18n('Exemple inventé'), who: 'Marie LACOMBE', birth: 1838, death: 1905, memory: 6}, rows: [
        [1851, 'décès de sa mère', -3], [1860, 'mariage avec Jean MAZAUD', 3], [1861, 'naissance de Pierre', 2], [1863, 'naissance d’Anne', 2], [1866, 'décès d’Anne, 3 ans', -4], [1868, 'naissance de Louise', 2], [1870, 'hiver très dur, troupeau perdu', -2],
        [1872, 'décès de son père', -2], [1881, 'achat de la ferme', 2], [1885, 'départ de Pierre pour Paris', -1], [1889, 'décès de Jean, son mari', -4], [1894, 'mariage de Pierre', 2], [1896, 'naissance de son premier petit-enfant', 2]]
        .map(([date, label, weight]) => ({date: String(date), label: i18n(label), weight: String(weight)}))});
    async function joysFrom(spec, key) {
        const D = await base(), p = personOf(D, key), end = ok(p.dy) ? p.dy : p.by + 100, rows = [], add = (y, label, w) => { if (ok(y) && y >= p.by && y <= end) rows.push({date: String(y), label, weight: String(w)}); };
        spousesOf(D, p).forEach(({q, y}) => { if (!dead(D, q)) return; add(y, i18n('mariage avec {n}', {n: D.nameOf(q)}), 3); add(q.dy, i18n('décès de son conjoint, {n}', {n: D.nameOf(q)}), -4); });
        (D.kids.get(p.id) || []).map(id => D.byId.get(id)).filter(q => dead(D, q)).forEach(q => { add(q.by, i18n('naissance de {n}', {n: q.f || D.nameOf(q)}), 2); if (ok(q.dy) && ok(q.by)) add(q.dy, i18n('décès de {n}, {a} ans', {n: q.f || D.nameOf(q), a: q.dy - q.by}), q.dy - q.by < 15 ? -4 : -3);
            let g = 0; (D.kids.get(q.id) || []).map(id => D.byId.get(id)).filter(z => dead(D, z) && ok(z.by)).sort((u, v) => u.by - v.by).forEach(z => { if (g++ < 3) add(z.by, i18n('naissance d’un petit-enfant, {n}', {n: z.f || D.nameOf(z)}), 1); }); });
        [['fa', 'décès de son père'], ['mo', 'décès de sa mère']].forEach(([k, w]) => { const q = D.byId.get(p[k]); if (dead(D, q)) add(q.dy, i18n(w), -2); });
        siblingsOf(D, p).filter(q => q.id !== p.id && dead(D, q)).forEach(q => add(q.dy, i18n('décès de {n}, frère ou sœur', {n: q.f || D.nameOf(q)}), -1));
        if (!rows.length) throw new Error(i18n('Aucun moment daté autour de cette personne (mariage, enfants, deuils).'));
        rows.sort((u, v) => Number(u.date) - Number(v.date));
        return {...spec, rows, o: {...(spec.o || {}), who: D.nameOf(p), birth: String(p.by), death: ok(p.dy) ? String(p.dy) : '', title: i18n('Les joies et les peines de {name}', {name: D.nameOf(p)})}};
    }

    /* ═════════ 🕯 Âge à la perte des parents ═════════ */
    /** l'âge de l'enfant quand le parent meurt (0 si posthume) ; NaN si inconnu ou si l'enfant est mort avant */
    function lossAge(born, parentDied, died) {
        if (!ok(born) || !ok(parentDied)) return NaN; const a = parentDied - born;
        if (a < -1) return NaN; if (ok(died) && died < parentDied) return NaN; return Math.max(0, a);
    }
    function orphans(spec, W, fs) {
        const o = spec.o || {}, step = o.step === '50' ? 50 : 100, show = o.show === 'fa' || o.show === 'mo' ? o.show : '', l1 = clamp(Math.round(n0(o.limit1, 10)), 1, 40), l2 = clamp(Math.round(n0(o.limit2, 20)), l1 + 1, 60), maxA = clamp(Math.round(n0(o.maxAge, 60)), 20, 100);
        const all = rowsOf(spec, 'rows', 4000).map((r, i) => { const b = yI(r.born), d = yI(r.died), f = yI(r.fatherDied), m = yI(r.motherDied); return {i, who: str(r.who, 60), b, fa: lossAge(b, f, d), mo: lossAge(b, m, d), fpost: ok(b) && ok(f) && f < b, fKnown: ok(f), mKnown: ok(m)}; }).filter(x => ok(x.b));
        const use = new Set(all.filter(x => (show !== 'mo' && ok(x.fa)) || (show !== 'fa' && ok(x.mo))));
        if (!use.size) return empty(W, fs, 'Pas encore assez de données pour l’âge à la perte des parents : il faut l’année de naissance des enfants et l’année de décès de leurs parents.');
        const groups = new Map(); all.forEach(x => { const k = Math.floor(x.b / step) * step; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
        const keys = [...groups.keys()].sort((p, q) => p - q).filter(k => groups.get(k).some(x => use.has(x))).slice(-12);
        const lab = clamp(fs * 6.4, 64, W * .3), L = lab + fs * .3, Wp = W - L - fs * .6, x = a => L + clamp(a, 0, maxA) / maxA * Wp, rowH = clamp(fs * 3, 36, 70), cF = color(o.colorFa, pick(spec, 0, '')), cM = color(o.colorMo, pick(spec, 1, ''));
        let svg = '', y = 0;
        // la légende, en place
        const lg = [[cF, i18n('● père'), show !== 'mo'], [cM, i18n('◆ mère'), show !== 'fa']].filter(z => z[2]); let lx = 0;
        lg.forEach(([c, t]) => { svg += T(lx, fs * .6, t, {anchor: 'start', size: fs * .74, weight: 700, fill: c}); lx += textW(t, fs * .74) + fs; });
        svg += T(lx, fs * .6, cut(i18n('traits : {a} et {b} ans', {a: l1, b: l2}), W - lx, fs * .66), {anchor: 'start', size: fs * .66, fill: MUTED}); y = fs * 1.5;
        keys.forEach((k, gi) => { const g = groups.get(k), yy = y, r = rnd('orph' + k), name = step === 100 ? i18n('{c}e siècle', {c: ROMAN(Math.floor(k / 100) + 1)}) : `${k}–${k + step - 1}`;
            svg += `<rect x="${r1(L)}" y="${r1(yy)}" width="${r1(Wp)}" height="${r1(rowH)}" fill="${gi % 2 ? '#f6f7f9' : '#ffffff'}" stroke="${LINE}"/>`;
            [l1, l2].forEach(v => { svg += `<line x1="${r1(x(v))}" y1="${r1(yy)}" x2="${r1(x(v))}" y2="${r1(yy + rowH)}" stroke="${INK}" stroke-dasharray="3 3" stroke-opacity=".6"/>`; });
            svg += T(lab, yy + rowH * .38, cut(name, lab - fs * .2, fs * .78), {anchor: 'end', size: fs * .78, weight: 800}) + T(lab, yy + rowH * .72, i18n('{n} enfants', {n: g.length}), {anchor: 'end', size: fs * .6, fill: MUTED});
            const dots = []; g.forEach(z => { if (show !== 'mo' && ok(z.fa)) dots.push([z, z.fa, 'fa']); if (show !== 'fa' && ok(z.mo)) dots.push([z, z.mo, 'mo']); });
            dots.slice(0, 400).forEach(([z, a, w]) => { const px = x(a), py = yy + rowH * (.15 + r() * .7), s = clamp(fs * .26, 2, 5), c = w === 'fa' ? cF : cM, t = `${z.who || i18n('Sans nom')} (${z.b}) : ${w === 'fa' ? i18n('perd son père à {a} ans', {a}) : i18n('perd sa mère à {a} ans', {a})}${w === 'fa' && z.fpost ? ' — ' + i18n('enfant posthume') : ''}`;
                svg += `<g>${tip(t)}${w === 'fa' ? `<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(s)}" fill="${c}" fill-opacity=".8" stroke="${INK}" stroke-width=".5"/>` : `<path d="M${r1(px)},${r1(py - s * 1.3)}L${r1(px + s * 1.1)},${r1(py)}L${r1(px)},${r1(py + s * 1.3)}L${r1(px - s * 1.1)},${r1(py)}Z" fill="${c}" fill-opacity=".8" stroke="${INK}" stroke-width=".5"/>`}</g>`; });
            // la part des orphelins (au moins un parent) parmi ceux dont on connaît les deux décès
            const known = g.filter(z => z.fKnown && z.mKnown), lost = lim => known.filter(z => Math.min(ok(z.fa) ? z.fa : 1e9, ok(z.mo) ? z.mo : 1e9) < lim).length;
            const txt = known.length ? i18n('orphelin avant {a} ans : {p} · avant {b} ans : {q} (sur {n} enfants dont on connaît les deux décès)', {a: l1, p: pct(lost(l1) / known.length), b: l2, q: pct(lost(l2) / known.length), n: known.length}) : i18n('les deux décès ne sont jamais connus ensemble');
            svg += T(L, yy + rowH + fs * .62, cut(txt, W - L, fs * .62), {anchor: 'start', size: fs * .62, fill: INK});
            y += rowH + fs * 1.4; });
        for (let a = 0; a <= maxA; a += maxA > 60 ? 20 : 10) svg += T(x(a), y + fs * .1, String(a), {size: fs * .66, fill: MUTED});
        svg += T(L + Wp, y + fs * 1, i18n('âge de l’enfant à la mort du parent (ans)'), {anchor: 'end', size: fs * .64, fill: MUTED}); y += fs * 1.6;
        const N = noteAt(W, y, i18n('Un enfant né après la mort de son père (posthume) est compté à 0 an. Un parent mort après son enfant ne compte pas.'), fs, 2); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Âge à la perte des parents : {n} enfants.', {n: use.size})};
    }
    const sampleOrphans = () => { const r = rnd('orphelins'), rows = [], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], F = ['Jean', 'Marie', 'Pierre', 'Anne', 'Louis', 'Jeanne', 'Antoine', 'Louise'];
        for (let i = 0; i < 90; i++) { const b = 1680 + Math.floor(i * 2.6), early = b < 1800 ? .55 : .3, fa = b + Math.round(r() < early ? r() * 25 - 1 : 20 + r() * 40), mo = b + Math.round(r() < early ? r() * 28 : 22 + r() * 45);
            rows.push({who: `${F[i % 8]} ${S[i % 4]}`, born: String(b), died: String(b + 30 + Math.round(r() * 40)), fatherDied: i % 9 === 4 ? '' : String(fa), motherDied: i % 11 === 6 ? '' : String(mo)}); }
        return {o: {title: i18n('La perte des parents'), subtitle: i18n('Exemple inventé'), step: '50'}, rows}; };
    async function orphansFrom(spec, key) {
        const D = await base(), root = rootOf(D); let people = D.people;
        if (key === 'tree') { const anc = [...sosaOf(D, root, 10).values()], ids = new Set(); anc.forEach(p => siblingsOf(D, p).forEach(q => ids.add(q.id))); people = [...ids].map(id => D.byId.get(id)); }
        const rows = people.filter(p => dead(D, p) && ok(p.by)).map(p => { const f = D.byId.get(p.fa), m = D.byId.get(p.mo), fd = dead(D, f) && ok(f.dy) ? f.dy : NaN, md = dead(D, m) && ok(m.dy) ? m.dy : NaN;
            return ok(fd) || ok(md) ? {who: D.nameOf(p), born: String(p.by), died: ok(p.dy) ? String(p.dy) : '', fatherDied: ok(fd) ? String(fd) : '', motherDied: ok(md) ? String(md) : ''} : null; }).filter(Boolean).sort((u, v) => Number(u.born) - Number(v.born)).slice(0, 1500);
        if (!rows.length) throw new Error(i18n('Aucun enfant de ta base n’a à la fois son année de naissance et l’année de décès d’un parent.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'tree' ? 'À quel âge mes ancêtres et leurs frères et sœurs ont perdu leurs parents' : 'À quel âge on perdait ses parents, dans ma base')}};
    }

    /* ═════════ 👶 Le destin selon le rang de naissance ═════════ */
    const RANKS = [['aine', 'Aîné(e)'], ['r2', '2e'], ['r3', '3e'], ['r4', '4e et suivants'], ['benj', 'Benjamin(e)']];
    const OUTS = [['married', 'marié(e)'], ['kids', 'a eu des enfants'], ['young', 'mort avant 15 ans'], ['stayed', 'mort au pays natal'], ['left', 'mort ailleurs']];
    const rankKey = (r, n) => (r <= 1 ? 'aine' : r >= n ? 'benj' : r === 2 ? 'r2' : r === 3 ? 'r3' : 'r4');
    /** chaque ligne → {rk, out: {married, kids, young, stayed, left}} (1, 0 ou NaN) */
    function rankRows(spec) {
        const o = spec.o || {}, sex = ['m', 'f'].includes(o.sex) ? o.sex : '';
        const rows = rowsOf(spec, 'rows', 4000).map((r, i) => ({i, who: str(r.who, 60), fam: str(r.family, 80), sex: fold(r.sex).slice(0, 1), b: yI(r.born), d: yI(r.died), rank: Math.round(num(r.rank)), size: Math.round(num(r.size)), mar: yesNo(r.married), kids: num(r.kids), bp: fold(r.bplace), dp: fold(r.dplace)}));
        const fams = new Map(); rows.forEach(x => { if (!x.fam) return; if (!fams.has(x.fam)) fams.set(x.fam, []); fams.get(x.fam).push(x); });
        fams.forEach(l => { const s = l.filter(x => ok(x.b)).sort((p, q) => p.b - q.b || p.i - q.i); s.forEach((x, k) => { if (!(x.rank >= 1)) { x.rank = k + 1; x.size = s.length; } }); });
        return rows.filter(x => x.rank >= 1 && (x.size >= 2 || !ok(x.size)) && (!sex || x.sex === sex || (sex === 'f' && x.sex === 'w'))).map(x => {
            const n = ok(x.size) ? x.size : x.rank, young = ok(x.b) && ok(x.d) ? (x.d - x.b < 15 ? 1 : 0) : NaN;
            const kids = ok(x.kids) ? (x.kids > 0 ? 1 : 0) : NaN, mar = ok(x.mar) ? x.mar : kids === 1 ? 1 : NaN, moved = x.bp && x.dp ? (x.bp === x.dp ? 0 : 1) : NaN;
            return {...x, rk: rankKey(x.rank, n), out: {married: young === 1 ? (ok(mar) ? mar : 0) : mar, kids: young === 1 ? 0 : kids, young, stayed: young === 1 ? NaN : ok(moved) ? 1 - moved : NaN, left: young === 1 ? NaN : moved}};
        });
    }
    function rankfate(spec, W, fs) {
        const o = spec.o || {}, list = rankRows(spec);
        if (!list.length) return empty(W, fs, 'Pas encore assez de données pour le destin selon le rang : ajoute des fratries (la famille, l’année de naissance de chaque enfant, et ce qu’il est devenu).');
        const cell = (rk, ok2) => { const l = list.filter(x => x.rk === rk && ok(x.out[ok2])), y1 = l.filter(x => x.out[ok2] === 1); return {n: l.length, yes: y1.length, who: y1.map(x => x.who).filter(Boolean)}; };
        const whoTip = c => (c && c.who && c.who.length ? ' — ' + c.who.slice(0, 6).join(', ') + (c.who.length > 6 ? '…' : '') : '');
        const ranks = RANKS.filter(([k]) => list.some(x => x.rk === k)), outs = OUTS.filter(([k]) => o.hide !== k);
        let svg = '', y = 0;
        const bar = (x0, yy, w, h, v, c, n, yes, cc) => (n ? `<g>${tip(`${pct(v)} (${yes}/${n})${whoTip(cc)}`)}<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(w)}" height="${r1(h)}" fill="#ffffff" stroke="${INK}" stroke-width=".8"/><rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(Math.max(0, w * v))}" height="${r1(h)}" fill="${c}"/></g>` : `<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(w)}" height="${r1(h)}" fill="#f2f3f5" stroke="${LINE}"/>`);
        if (W >= 560) { // un tableau : un rang par ligne, un destin par colonne
            const lab = clamp(fs * 8, 90, W * .22), cw = (W - lab) / outs.length, rh = clamp(fs * 2.6, 28, 50);
            outs.forEach(([k, t], j) => { svg += lines(lab + (j + .5) * cw, fs * 1.1, wrap(i18n(t), cw - fs * .4, fs * .7, 2), fs * .7, {weight: 800, fill: mix(pick(spec, j, ''), INK, .35)}); });
            y = fs * 2.4;
            ranks.forEach(([rk, rt], ri) => { const n = list.filter(x => x.rk === rk).length, yy = y + ri * rh;
                svg += `<rect x="0" y="${r1(yy)}" width="${r1(W)}" height="${r1(rh)}" fill="${ri % 2 ? '#f6f7f9' : '#ffffff'}"/>` + T(fs * .2, yy + rh * .38, i18n(rt), {anchor: 'start', size: fs * .8, weight: 800}) + T(fs * .2, yy + rh * .74, i18n('{n} enfants', {n}), {anchor: 'start', size: fs * .6, fill: MUTED});
                outs.forEach(([k], j) => { const c = cell(rk, k), v = c.n ? c.yes / c.n : 0, x0 = lab + j * cw + fs * .3, bw = cw - fs * 3.4;
                    svg += bar(x0, yy + rh * .22, bw, rh * .36, v, pick(spec, j, ''), c.n, c.yes, c) + T(x0 + bw + fs * .25, yy + rh * .4, c.n ? pct(v) : '—', {anchor: 'start', size: fs * .7, weight: 700}) + (c.n ? T(x0, yy + rh * .8, `${c.yes}/${c.n}`, {anchor: 'start', size: fs * .56, fill: MUTED}) : ''); }); });
            y += ranks.length * rh + fs * .6;
        } else { // étroit : un bloc par destin, un rang par ligne
            const lab = clamp(fs * 6.5, 70, W * .34), bw = W - lab - fs * 3.4, rh = fs * 1.5;
            outs.forEach(([k, t], j) => { svg += T(0, y + fs * .7, i18n(t), {anchor: 'start', size: fs * .8, weight: 800, fill: mix(pick(spec, j, ''), INK, .35)}); y += fs * 1.4;
                ranks.forEach(([rk, rt]) => { const c = cell(rk, k), v = c.n ? c.yes / c.n : 0;
                    svg += T(lab - fs * .3, y + rh * .45, cut(i18n(rt), lab - fs * .4, fs * .7), {anchor: 'end', size: fs * .7}) + bar(lab, y + rh * .15, bw, rh * .6, v, pick(spec, j, ''), c.n, c.yes, c) + T(lab + bw + fs * .25, y + rh * .45, c.n ? pct(v) : '—', {anchor: 'start', size: fs * .66, weight: 700}); y += rh; });
                y += fs * .5; });
        }
        const N = noteAt(W, y, i18n('Rang d’après les années de naissance des frères et sœurs connus. « Mort ailleurs » : décédé dans un autre lieu que celui de sa naissance. Chaque part est calculée sur les enfants dont on le sait (le nombre est écrit sous la barre).'), fs, 3);
        svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Destin selon le rang de naissance : {n} enfants.', {n: list.length})};
    }
    const sampleRank = () => { const r = rnd('rang'), rows = [], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], F = {m: ['Jean', 'Pierre', 'Antoine', 'Louis', 'Joseph'], f: ['Marie', 'Anne', 'Louise', 'Jeanne', 'Catherine']}, P = ['Murat', 'Dienne', 'Allanche'], FAR = ['Paris', 'Lyon', 'Clermont-Ferrand'];
        for (let f = 0; f < 14; f++) { const n = 3 + (f % 5), y0 = 1760 + f * 9, fam = `${S[f % 4]} × ${S[(f + 1) % 4]} (${y0})`;
            for (let k = 0; k < n; k++) { const sex = (f + k) % 2 ? 'f' : 'm', b = y0 + k * 2, young = r() < .22 + k * .02, first = k === 0, mar = !young && r() < (first ? .9 : .55), left = !young && r() < (first ? .1 : .25 + k * .07);
                rows.push({who: `${F[sex][k % 5]} ${S[f % 4]}`, family: fam, sex, born: String(b), died: String(young ? b + Math.floor(r() * 12) : b + 30 + Math.floor(r() * 45)), rank: '', size: '', married: young ? 'non' : mar ? 'oui' : 'non', kids: young || !mar ? '0' : String(1 + Math.floor(r() * 6)), bplace: P[f % 3], dplace: young ? P[f % 3] : left ? FAR[k % 3] : P[f % 3]}); } }
        return {o: {title: i18n('Aînés, cadets, benjamins'), subtitle: i18n('Exemple inventé')}, rows}; };
    async function rankFrom(spec, key) {
        const D = await base(), root = rootOf(D), fams = new Map();
        let people = D.people; if (key === 'tree') { const ids = new Set(); [...sosaOf(D, root, 10).values()].forEach(p => siblingsOf(D, p).forEach(q => ids.add(q.id))); people = [...ids].map(id => D.byId.get(id)); }
        people.forEach(p => { if (!p || (!p.fa && !p.mo)) return; const k = `${p.fa || 0}-${p.mo || 0}`; if (!fams.has(k)) fams.set(k, []); fams.get(k).push(p); });
        const married = new Set(D.couples.flatMap(c => [c[0], c[1]])), rows = [];
        fams.forEach(l => { const all = siblingsOf(D, l[0]).filter(q => ok(q.by)).sort((u, v) => u.by - v.by || u.id - v.id); if (all.length < 2) return;
            const fa = D.byId.get(l[0].fa), mo = D.byId.get(l[0].mo), fam = `${String((dead(D, fa) ? fa.l : '') || l[0].l || '').toUpperCase()} × ${String((dead(D, mo) ? mo.l : '') || '?').toUpperCase()} (${all[0].by})`;
            all.forEach((p, k) => { if (!dead(D, p)) return; const mv = movedOf(D, p);
                rows.push({who: D.nameOf(p), family: fam, sex: p.g === 'f' ? 'f' : p.g === 'm' ? 'm' : '', born: String(p.by), died: ok(p.dy) ? String(p.dy) : '', rank: String(k + 1), size: String(all.length), married: married.has(p.id) ? 'oui' : ok(p.dy) && ok(p.by) && p.dy - p.by >= 15 ? 'non' : '',
                    kids: String((D.kids.get(p.id) || []).length), bplace: D.placeName(p.bp), dplace: ok(mv) ? (mv ? D.placeName(p.dp) : D.placeName(p.bp)) : D.placeName(p.dp)}); }); });
        if (rows.length < 4) throw new Error(i18n('Pas encore assez de fratries datées dans ta base (au moins deux enfants avec leur année de naissance).'));
        return {...spec, rows: rows.slice(0, 3000), o: {...(spec.o || {}), title: i18n('Aînés, cadets, benjamins : que sont-ils devenus ?')}};
    }

    /* ═════════ 🚶 Destins d'une génération (Sankey) ═════════ */
    const FATES = ['mort avant 5 ans', 'mort avant 20 ans', 'célibataire (probable)', 'marié(e), sans enfant connu', 'parent, resté au pays', 'parent, mort ailleurs', 'devenir inconnu'];
    function cohort(spec, W, fs) {
        const o = spec.o || {}, norm = o.norm === 'pct', m = new Map(), G = [], F = [];
        rowsOf(spec, 'rows', 500).forEach(r => { const g = str(r.group, 50), f = str(r.fate, 50), v = num(r.count); if (!g || !f || !ok(v) || v <= 0) return; if (!G.includes(g)) G.push(g); if (!F.includes(f)) F.push(f); m.set(g + '\u0001' + f, (m.get(g + '\u0001' + f) || 0) + v); });
        if (!m.size) return empty(W, fs, 'Pas encore assez de données pour les destins d’une génération : ajoute une génération (nés en…), un destin et un nombre de personnes.');
        const fr = FATES.map(x => i18n(x)); F.sort((a, b) => (fr.indexOf(a) < 0 ? 99 : fr.indexOf(a)) - (fr.indexOf(b) < 0 ? 99 : fr.indexOf(b))); const groups = G.slice(0, 8), fates = F.slice(0, 12);
        const v = (g, f) => m.get(g + '\u0001' + f) || 0, tot = g => fates.reduce((s, f) => s + v(g, f), 0), TOT = groups.reduce((s, g) => s + tot(g), 0) || 1;
        const w = g => (norm ? 1 / groups.length : tot(g) / TOT), Hs = clamp(fs * 6 * Math.max(groups.length, fates.length * .7), 200, 560), gap = fs * .7;
        const hL = groups.map(g => w(g) * (Hs - gap * (groups.length - 1))), flow = (g, f) => (tot(g) ? v(g, f) / tot(g) : 0) * hL[groups.indexOf(g)];
        const hR = fates.map(f => groups.reduce((s, g) => s + flow(g, f), 0)), gapR = (Hs - hR.reduce((s, h) => s + h, 0)) / Math.max(1, fates.length - 1);
        const labL = clamp(Math.max(...groups.map(g => textW(g, fs * .76))) + fs * .6, W * .16, W * .3), labR = clamp(Math.max(...fates.map(f => textW(f, fs * .72))) + fs * .6, W * .22, W * .36), nw = fs * .6, x1 = labL + nw, x2 = W - labR - nw, top = fs * .4;
        let svg = '', yy = top; const yL = [], yR = [];
        groups.forEach((g, i) => { yL.push(yy); yy += hL[i] + gap; }); yy = top; fates.forEach((f, j) => { yR.push(yy); yy += hR[j] + Math.max(fs * .3, gapR); });
        const offL = groups.map(() => 0), offR = fates.map(() => 0), xm = (x1 + x2) / 2;
        groups.forEach((g, i) => fates.forEach((f, j) => { const h = flow(g, f); if (h <= 0) return; const a = yL[i] + offL[i], b = yR[j] + offR[j]; offL[i] += h; offR[j] += h;
            svg += `<path d="M${r1(x1)},${r1(a)} C${r1(xm)},${r1(a)} ${r1(xm)},${r1(b)} ${r1(x2)},${r1(b)} L${r1(x2)},${r1(b + h)} C${r1(xm)},${r1(b + h)} ${r1(xm)},${r1(a + h)} ${r1(x1)},${r1(a + h)}Z" fill="${pick(spec, j, '')}" fill-opacity=".5" stroke="${pick(spec, j, '')}" stroke-width=".5">${tip(`${g} → ${f} : ${fmt(v(g, f), 0)} (${pct(v(g, f) / (tot(g) || 1))})`)}</path>`; }));
        groups.forEach((g, i) => { svg += `<rect x="${r1(labL)}" y="${r1(yL[i])}" width="${r1(nw)}" height="${r1(Math.max(1, hL[i]))}" fill="${INK}"/>` + T(labL - fs * .3, yL[i] + hL[i] / 2 - fs * .35, cut(g, labL - fs * .4, fs * .76), {anchor: 'end', size: fs * .76, weight: 800}) + T(labL - fs * .3, yL[i] + hL[i] / 2 + fs * .5, i18n('{n} personnes', {n: fmt(tot(g), 0)}), {anchor: 'end', size: fs * .6, fill: MUTED}); });
        fates.forEach((f, j) => { const tf = groups.reduce((s, g) => s + v(g, f), 0); svg += `<rect x="${r1(x2)}" y="${r1(yR[j])}" width="${r1(nw)}" height="${r1(Math.max(1, hR[j]))}" fill="${pick(spec, j, '')}" stroke="${INK}" stroke-width=".6"/>`
            + T(x2 + nw + fs * .3, yR[j] + hR[j] / 2 - (hR[j] > fs * 1.6 ? fs * .35 : 0), cut(f, labR - fs * .4, fs * .72), {anchor: 'start', size: fs * .72, weight: 700}) + (hR[j] > fs * 1.6 ? T(x2 + nw + fs * .3, yR[j] + hR[j] / 2 + fs * .5, norm ? '' : fmt(tf, 0), {anchor: 'start', size: fs * .6, fill: MUTED}) : ''); });
        let y = Math.max(yy, top + Hs) + fs * .6;
        groups.forEach(g => { const t = `${g} : ` + fates.filter(f => v(g, f) > 0).map(f => `${f} ${pct(v(g, f) / (tot(g) || 1))}`).join(' · '); const l = wrap(t, W, fs * .66, 3); l.forEach((s, k) => { svg += T(0, y + fs * .5 + k * fs * .76, s, {anchor: 'start', size: fs * .66}); }); y += l.length * fs * .76 + fs * .3; }); y += fs * .3;
        const N = noteAt(W, y, i18n('« Célibataire (probable) » : mort adulte sans mariage trouvé dans la base. « Mort ailleurs » : décédé à plus de 15 km à vol d’oiseau de son lieu de naissance.') + (norm ? ' ' + i18n('Chaque génération compte pour 100 %.') : ''), fs, 3); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Destins d’une génération : {n} générations, {m} personnes.', {n: groups.length, m: fmt(TOT, 0)})};
    }
    const sampleCohort = () => ({o: {title: i18n('Destins d’une génération'), subtitle: i18n('Exemple inventé'), norm: 'pct'}, rows: [
        ['nés 1750–1759', 0, 38], ['nés 1750–1759', 1, 14], ['nés 1750–1759', 2, 9], ['nés 1750–1759', 3, 6], ['nés 1750–1759', 4, 27], ['nés 1750–1759', 5, 4], ['nés 1750–1759', 6, 12],
        ['nés 1850–1859', 0, 21], ['nés 1850–1859', 1, 9], ['nés 1850–1859', 2, 11], ['nés 1850–1859', 3, 9], ['nés 1850–1859', 4, 24], ['nés 1850–1859', 5, 19], ['nés 1850–1859', 6, 7]]
        .map(([group, f, count]) => ({group: i18n(group), fate: i18n(FATES[f]), count: String(count)}))});
    /** le destin d'une personne (une des FATES) */
    function fateOf(D, p, married, kids) {
        const age = ok(p.dy) && ok(p.by) ? p.dy - p.by : NaN;
        if (ok(age) && age < 5) return 0; if (kids > 0) return movedOf(D, p) === 1 ? 5 : 4; if (married) return 3;
        if (ok(age) && age < 20) return 1; if (ok(age)) return 2; return 6;
    }
    async function cohortFrom(spec, key) {
        const D = await base(), married = new Set(D.couples.flatMap(c => [c[0], c[1]])), dec = new Map();
        D.people.forEach(p => { if (!dead(D, p) || !ok(p.by) || p.by > NOWY - 110) return; const d = Math.floor(p.by / 10) * 10; if (!dec.has(d)) dec.set(d, []); dec.get(d).push(p); });
        const best = [...dec.entries()].filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length);
        if (!best.length) throw new Error(i18n('Pas encore assez de naissances datées dans une même décennie (au moins 3 personnes).'));
        let pickD; if (key === 'two') { const a = best.find(([d]) => d < 1800), b = best.find(([d]) => d >= 1800); pickD = [a, b].filter(Boolean); if (pickD.length < 2) pickD = best.slice(0, 2); } else pickD = best.slice(0, 3);
        pickD.sort((a, b) => a[0] - b[0]);
        const rows = []; pickD.forEach(([d, l]) => { const c = new Array(FATES.length).fill(0); l.forEach(p => { c[fateOf(D, p, married.has(p.id), (D.kids.get(p.id) || []).length)]++; });
            c.forEach((n, f) => { if (n) rows.push({group: i18n('nés {a}–{b}', {a: d, b: d + 9}), fate: i18n(FATES[f]), count: String(n)}); }); });
        return {...spec, rows, o: {...(spec.o || {}), norm: 'pct', title: i18n('Ce que sont devenus les enfants d’une même décennie')}};
    }

    /* ═════════ 💍 Les noms d'une femme ═════════ */
    function wnamesSegs(w, nee) {
        const out = [], maiden = w.maiden; let cur = w.b, name = maiden, kind = 'maiden';
        const ms = w.m.filter(x => ok(x.y)).sort((a, b) => a.y - b.y), end = ok(w.d) ? w.d : Math.max(cur + 1, ...ms.map(x => x.y + 1), ...ms.map(x => (ok(x.hd) ? x.hd + 1 : 0)));
        const push = (a, b, n, k, h) => { if (ok(a) && ok(b) && b > a) out.push({a, b, n, k, h}); };
        ms.forEach((x, i) => { const s = x.h, next = ms[i + 1]?.y, stop = Math.min(ok(next) ? next : Infinity, end);
            push(cur, x.y, name, kind); name = nee ? i18n('{s} née {m}', {s, m: maiden}) : i18n('épouse {s}', {s}); kind = 'wife';
            if (ok(x.hd) && x.hd >= x.y && x.hd < stop) { push(x.y, x.hd, name, kind, x.full); name = nee ? i18n('veuve {s} née {m}', {s, m: maiden}) : i18n('veuve {s}', {s}); kind = 'widow'; push(x.hd, stop, name, kind, x.full); cur = stop; }
            else { push(x.y, stop, name, kind, x.full); cur = stop; } });
        if (!ms.length) push(cur, end, name, kind);
        return {segs: out, end, open: !ok(w.d)};
    }
    function wnames(spec, W, fs) {
        const o = spec.o || {}, nee = o.naming === 'nee', women = new Map();
        rowsOf(spec, 'rows', 300).forEach(r => { const who = str(r.who, 60); if (!who) return; if (!women.has(who)) women.set(who, {who, maiden: surnameOf(who), b: NaN, d: NaN, m: []}); const w = women.get(who);
            if (!ok(w.b)) w.b = yI(r.born); if (!ok(w.d)) w.d = yI(r.died); const my = yI(r.married), h = str(r.husband, 60); if (ok(my) && h) w.m.push({y: my, h: surnameOf(h), full: h, hd: yI(r.husbandDied)}); });
        const list = [...women.values()].map(w => { if (!ok(w.b)) w.b = w.m.length ? Math.min(...w.m.map(x => x.y)) - 20 : NaN; return w; }).filter(w => ok(w.b)).slice(0, 8);
        if (!list.length) return empty(W, fs, 'Pas encore assez de données pour les noms d’une femme : ajoute une femme (son nom de naissance, sa naissance), ses mariages et la mort de ses maris.');
        const S = list.map(w => ({w, ...wnamesSegs(w, nee)})), a = Math.min(...S.map(s => s.w.b)), b = Math.max(...S.map(s => s.end)), L = fs * .4, Wp = W - L * 2, x = t => L + (t - a) / Math.max(1, b - a) * Wp;
        const sur = []; S.forEach(s => s.segs.forEach(g => { const k = g.k === 'maiden' ? s.w.maiden : surnameOf(g.n.replace(/ née .*$/u, '')); if (!sur.includes(k)) sur.push(k); }));
        const colOf = g => pick(spec, sur.indexOf(g.k === 'maiden' ? g.n : surnameOf(g.n.replace(/ née .*$/u, ''))), ''), bh = clamp(fs * 1.9, 18, 34);
        let svg = '', y = 0;
        S.forEach((s, i) => { const w = s.w; svg += T(0, y + fs * .6, cut(`${w.who} (${w.b}–${ok(w.d) ? w.d : '?'})`, W, fs * .82), {anchor: 'start', size: fs * .82, weight: 800}); y += fs * 1.3;
            s.segs.forEach(g => { const x1 = x(g.a), x2 = x(g.b), c = colOf(g), widow = g.k === 'widow';
                svg += `<g data-l18-name="${i}">${tip(`${g.a}–${g.b} : ${g.n}${g.h ? ' (' + g.h + ')' : ''}`)}<rect x="${r1(x1)}" y="${r1(y)}" width="${r1(Math.max(1, x2 - x1))}" height="${r1(bh)}" fill="${widow ? mix(c, '#ffffff', .7) : g.k === 'maiden' ? mix(c, '#ffffff', .35) : c}" stroke="${INK}" stroke-width="${widow ? 1.2 : .9}"${widow ? ' stroke-dasharray="4 3"' : ''}/>`;
                const t = cut(g.n, x2 - x1 - fs * .4, fs * .66); if (t) svg += T(x1 + fs * .2, y + bh / 2, t, {anchor: 'start', size: fs * .66, weight: 700, fill: widow || g.k === 'maiden' ? INK : contrast(c)});
                svg += '</g>'; });
            if (s.open) svg += T(x(s.end) + fs * .2, y + bh / 2, '…', {anchor: 'start', size: fs * .8, fill: MUTED});
            y += bh + fs * .3;
            const names = [...new Set(s.segs.map(g => g.n))], l = wrap(i18n('À chercher dans les actes sous : {l}', {l: names.join(' · ')}), W, fs * .64, 2);
            l.forEach((t, k) => { svg += T(0, y + fs * .45 + k * fs * .74, t, {anchor: 'start', size: fs * .64, fill: MUTED, italic: true}); }); y += l.length * fs * .74 + fs * .8; });
        svg += yearAxis(a, b, x, y, fs, W < 500 ? 4 : 8); y += fs * 1.8;
        const N = noteAt(W, y, i18n('Plein : épouse · clair : nom de naissance · pointillé : veuve. Une femme gardait son nom de naissance dans les actes ; « épouse » et « veuve » disent comment on la désignait aussi.'), fs, 3); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Les noms d’une femme : {n} femmes.', {n: list.length})};
    }
    const sampleWnames = () => ({o: {title: i18n('Les noms d’une femme'), subtitle: i18n('Exemple inventé')}, rows: [
        ['Marie LACOMBE', 1801, 1872, 1822, 'Jean MAZAUD', 1838], ['Marie LACOMBE', 1801, 1872, 1841, 'Pierre DURAND', 1859], ['Anne VALOMBRE', 1834, 1910, 1856, 'Louis MAZAUD', 1890], ['Jeanne DURAND', 1862, 1931, 1881, 'Antoine LACOMBE', 1886], ['Jeanne DURAND', 1862, 1931, 1889, 'Joseph VALOMBRE', 1917]]
        .map(([who, born, died, married, husband, husbandDied]) => ({who, born: String(born), died: String(died), married: String(married), husband, husbandDied: String(husbandDied)}))});
    async function wnamesFrom(spec, key) {
        const D = await base(), root = rootOf(D);
        let women = key === 'line' ? [...sosaOf(D, root, 8).entries()].filter(([s]) => s % 2 === 1 && s > 1).map(([, p]) => p) : D.people.filter(p => p.g === 'f' && spousesOf(D, p).length >= 2);
        women = women.filter(p => dead(D, p) && p.g !== 'm' && spousesOf(D, p).length).sort((p, q) => spousesOf(D, q).length - spousesOf(D, p).length || (p.by ?? 9999) - (q.by ?? 9999)).slice(0, 8);
        const rows = []; women.forEach(p => spousesOf(D, p).forEach(({q, y}) => { rows.push({who: D.nameOf(p), born: ok(p.by) ? String(p.by) : '', died: ok(p.dy) ? String(p.dy) : '', married: ok(y) ? String(y) : '', husband: D.nameOf(q), husbandDied: dead(D, q) && ok(q.dy) ? String(q.dy) : ''}); }));
        if (!rows.some(r => r.married)) throw new Error(i18n(key === 'line' ? 'Aucune de tes ancêtres (côté femmes) n’a un mariage daté dans ta base.' : 'Aucune femme de ta base n’a été mariée deux fois avec des dates.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'line' ? 'Les noms qu’ont portés mes ancêtres' : 'Les noms des femmes remariées de ma base')}};
    }

    /* ═════════ 🏥 Les institutions d'une vie ═════════ */
    const INST = [['ecole', '🏫', 'école'], ['college', '🎓', 'collège, lycée'], ['caserne', '🪖', 'caserne, régiment'], ['hopital', '🏥', 'hôpital'], ['hospice', '🛏', 'hospice'], ['asile', '🧱', 'asile'], ['couvent', '🏛', 'couvent'], ['orphelinat', '🧸', 'orphelinat'], ['prison', '🔒', 'prison'], ['autre', '🏢', 'autre institution']];
    const instOf = k => INST.find(x => x[0] === k) || INST.at(-1);
    function inst(spec, W, fs) {
        const o = spec.o || {}, people = new Map();
        rowsOf(spec, 'lives', 40).forEach(r => { const who = str(r.who, 60); if (who) people.set(who, {who, b: yI(r.born), d: yI(r.died), l: []}); });
        rowsOf(spec, 'rows', 600).forEach((r, i) => { const who = str(r.who, 60), a = yI(r.from), b0 = yI(r.to); if (!who || !ok(a)) return; if (!people.has(who)) people.set(who, {who, b: NaN, d: NaN, l: []});
            people.get(who).l.push({i, a, b: ok(b0) && b0 >= a ? b0 + 1 : a + 1, k: instOf(str(r.kind, 20))[0], pl: str(r.place, 60), prob: /prob/i.test(str(r.sure, 20))}); });
        const list = [...people.values()].filter(p => p.l.length).slice(0, 6);
        if (!list.length) return empty(W, fs, 'Pas encore assez de données pour les institutions d’une vie : ajoute qui, l’année d’entrée (et de sortie), la sorte (école, caserne, hôpital…) et le lieu.');
        const ys = list.flatMap(p => [...p.l.flatMap(s => [s.a, s.b]), p.b, p.d].filter(ok)), a = Math.min(...ys), b = Math.max(a + 2, ...ys), wide = W >= 520;
        const lab = wide ? clamp(fs * 9, 100, W * .26) : fs * 1.8, L = lab + fs * .3, Wp = W - L - fs * .5, x = t => L + (t - a) / (b - a) * Wp, lh = clamp(fs * 1.7, 18, 30);
        let svg = '', y = 0, probN = 0;
        list.forEach((p, pi) => { svg += T(0, y + fs * .65, cut(`${p.who}${ok(p.b) ? ` (${p.b}–${ok(p.d) ? p.d : '?'})` : ''}`, W, fs * .84), {anchor: 'start', size: fs * .84, weight: 800, fill: mix(pick(spec, pi, ''), INK, .3)}); y += fs * 1.4;
            if (ok(p.b)) svg += `<line x1="${r1(x(p.b))}" y1="${r1(y)}" x2="${r1(x(ok(p.d) ? p.d : b))}" y2="${r1(y)}" stroke="${INK}" stroke-width="2"${ok(p.d) ? '' : ' stroke-dasharray="5 4"'}/>`;
            y += fs * .5;
            const kinds = [...new Set(p.l.sort((u, v) => u.a - v.a).map(s => s.k))];
            kinds.forEach(k => { const [, ic, nm] = instOf(k), c = pick(spec, INST.findIndex(z => z[0] === k), '');
                svg += `<rect x="${r1(L)}" y="${r1(y)}" width="${r1(Wp)}" height="${r1(lh)}" fill="#f6f7f9" stroke="${LINE}" stroke-width=".6"/>` + T(lab, y + lh / 2, wide ? cut(`${ic} ${i18n(nm)}`, lab - fs * .3, fs * .72) : ic, {anchor: 'end', size: fs * .72, weight: 700});
                p.l.filter(s => s.k === k).forEach(s => { const x1 = x(s.a), x2 = Math.max(x1 + 3, x(s.b)); if (s.prob) probN++;
                    svg += `<g data-l18-inst="${s.i}">${tip(`${p.who} — ${ic} ${i18n(nm)} : ${s.a}${s.b - 1 > s.a ? '–' + (s.b - 1) : ''}${s.pl ? ', ' + s.pl : ''}${s.prob ? ' (' + i18n('probable') + ')' : ''}`)}<rect x="${r1(x1)}" y="${r1(y + lh * .14)}" width="${r1(x2 - x1)}" height="${r1(lh * .72)}" fill="${s.prob ? mix(c, '#ffffff', .6) : c}" stroke="${INK}" stroke-width="1"${s.prob ? ' stroke-dasharray="3 2"' : ''}/>`;
                    const t = cut([o.places === false ? '' : s.pl, s.prob ? i18n('probable') : ''].filter(Boolean).join(' · '), W - x2 - fs * .4, fs * .6); if (t) svg += T(x2 + fs * .25, y + lh / 2, t, {anchor: 'start', size: fs * .6, fill: s.prob ? MUTED : INK, italic: s.prob});
                    svg += '</g>'; });
                y += lh + fs * .15; });
            y += fs * .8; });
        svg += yearAxis(a, b, x, y, fs, W < 500 ? 4 : 8); y += fs * 1.8;
        const N = noteAt(W, y, i18n('Trait plein : sûr (le type de l’événement ou le lieu le dit). Pointillé : probable (seul un texte en parle).') + (probN ? ' ' + i18n('{n} passages probables.', {n: probN}) : ''), fs, 2); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Les institutions d’une vie : {n} personnes.', {n: list.length})};
    }
    const sampleInst = () => ({o: {title: i18n('Les murs d’une vie'), subtitle: i18n('Exemple inventé')},
        lives: [['Pierre MAZAUD', 1861, 1934], ['Louise DURAND', 1872, 1951]].map(([who, born, died]) => ({who, born: String(born), died: String(died)})),
        rows: [['Pierre MAZAUD', 1867, 1873, 'ecole', 'Murat', ''], ['Pierre MAZAUD', 1882, 1885, 'caserne', 'Clermont-Ferrand', ''], ['Pierre MAZAUD', 1884, 1884, 'hopital', 'hôpital militaire', 'probable'], ['Pierre MAZAUD', 1914, 1915, 'caserne', 'Aurillac', ''], ['Pierre MAZAUD', 1931, 1934, 'hospice', 'Saint-Flour', ''],
            ['Louise DURAND', 1876, 1878, 'orphelinat', 'Aurillac', 'probable'], ['Louise DURAND', 1878, 1886, 'ecole', 'Aurillac', ''], ['Louise DURAND', 1886, 1889, 'college', 'Clermont-Ferrand', ''], ['Louise DURAND', 1947, 1951, 'hopital', 'Aurillac', '']]
            .map(([who, from, to, kind, place, sure]) => ({who, from: String(from), to: String(to), kind, place: i18n(place), sure}))});
    async function instFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('l18ainst'), all = r?.rows || [];
        let ids; if (key === 'root') ids = new Set([root.id]); else if (key === 'tree') ids = new Set([...sosaOf(D, root, 5).values()].map(p => p.id));
        else { const c = new Map(); all.forEach(x => c.set(x.pid, (c.get(x.pid) || 0) + 1)); ids = new Set([...c.entries()].sort((u, v) => v[1] - u[1]).slice(0, 6).map(e => e[0])); }
        const by = new Map(); all.filter(x => ids.has(x.pid) && dead(D, D.byId.get(x.pid))).forEach(x => { const k = x.pid + '|' + x.kind; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
        const rows = []; by.forEach(l => { l.sort((u, v) => u.year - v.year); let cur = null;
            l.forEach(x => { if (cur && x.year - cur.to <= 2 && (cur.place === (x.place || cur.place))) { cur.to = x.year; cur.sure = cur.sure || x.sure; } else { if (cur) rows.push(cur); cur = {pid: x.pid, who: x.name, from: x.year, to: x.year, kind: x.kind, place: x.place, sure: x.sure}; } }); if (cur) rows.push(cur); });
        if (!rows.length) throw new Error(i18n(key === 'root' ? 'Aucune école, caserne, hôpital ou hospice noté pour la personne de départ (événements, lieux, notes).' : 'Aucune école, caserne, hôpital ou hospice noté pour ces personnes (événements, lieux, notes).'));
        const pids = [...new Set(rows.map(x => x.pid))].slice(0, 6), keep = rows.filter(x => pids.includes(x.pid)).sort((u, v) => pids.indexOf(u.pid) - pids.indexOf(v.pid) || u.from - v.from);
        const lives = pids.map(id => D.byId.get(id)).filter(Boolean).map(p => ({who: D.nameOf(p), born: ok(p.by) ? String(p.by) : '', died: ok(p.dy) ? String(p.dy) : ''}));
        return {...spec, lives, rows: keep.map(x => ({who: x.who, from: String(x.from), to: String(x.to), kind: x.kind, place: x.place, sure: x.sure ? '' : 'probable'})), o: {...(spec.o || {}), title: i18n(key === 'root' ? 'Les murs traversés par {name}' : 'Les murs traversés par la famille', {name: D.nameOf(root)})}};
    }

    /* ═════════ 🎖 L'échelle des qualités ═════════ */
    const RUNGS = ['bras (journalier, domestique)', 'petit exploitant (vigneron, métayer)', 'laboureur, artisan', 'marchand, honorable homme', 'sieur, maître, bourgeois', 'écuyer, noblesse'];
    const QUAL_RX = [
        [6, /[ée]cuyer|chevalier|messire|noble homme|noble dame|seigneur|baron|comte|marquis|vicomte|\bduc\b|damoiselle/i],
        [5, /\bsieur\b|bourgeois|\bmonsieur\b|ma[îi]tre\b|\bme\b|notaire|avocat|m[ée]decin|chirurgien|rentier|officier|capitaine|procureur|greffier|juge/i],
        [4, /honorable|marchand|n[ée]gociant|propri[ée]taire|aubergiste|h[ôo]telier|fabricant|commer[çc]ant|boucher/i],
        [3, /laboureur|fermier|meunier|mar[ée]chal|forgeron|tisserand|cordonnier|menuisier|charpentier|ma[çc]on|boulanger|tailleur|sabotier|charron|tonnelier|artisan/i],
        [2, /vigneron|m[ée]tayer|cultivateur|bordier|closier|colon|p[êe]cheur|cultivatrice/i],
        [1, /journali[èe]re?|manouvri|brassier|domestique|valet|servante|berg[èe]re?|mendiant|ouvri[èe]re?|portefaix|gardeur|gardeuse/i]];
    /** le niveau estimé d'une qualité (1 à 6) ; NaN si le mot n'est pas connu */
    const qualLevel = t => { const s = String(t || ''); for (const [lv, rx] of QUAL_RX) if (rx.test(s)) return lv; return NaN; };
    function quals(spec, W, fs) {
        const o = spec.o || {}, byYear = o.x === 'year';
        const items = rowsOf(spec, 'rows', 1500).map((r, i) => { const q = str(r.qual, 60), own = Math.round(num(r.level)), lv = ok(own) && own >= 1 ? clamp(own, 1, 6) : qualLevel(q); return {i, who: str(r.who, 60), q, g: num(r.gen), y: yI(r.year), lv, est: !(ok(own) && own >= 1)}; })
            .filter(x => ok(x.lv) && (byYear ? ok(x.y) : ok(x.g)));
        if (!items.length) return empty(W, fs, byYear ? 'Pas encore assez de données pour l’échelle : ajoute des qualités avec leur année (sieur, laboureur, journalier…).' : 'Pas encore assez de données pour l’échelle : ajoute des qualités avec leur génération (sieur, laboureur, journalier…).');
        const lab = clamp(W * .26, 76, 190), L = lab + fs * .4, Wp = W - L - fs * .6, H = clamp(fs * 16, 200, 380), top = fs * .6, ry = lv => top + (6 - lv + .5) / 6 * H, c = color(o.color, pick(spec, 0, '')), cAvg = color(o.avgColor, pick(spec, 1, ''));
        let svg = '';
        RUNGS.forEach((t, k) => { const lv = k + 1, yy = ry(lv); svg += `<line x1="${r1(L)}" y1="${r1(yy)}" x2="${r1(L + Wp)}" y2="${r1(yy)}" stroke="${INK}" stroke-width="${lv === 1 || lv === 6 ? 1.6 : .8}"/>`
            + lines(lab, yy, wrap(i18n(t), lab - fs * .3, fs * .64, 2), fs * .64, {anchor: 'end', fill: MUTED}); });
        svg += `<line x1="${r1(L)}" y1="${r1(top)}" x2="${r1(L)}" y2="${r1(top + H)}" stroke="${INK}" stroke-width="2.2"/><line x1="${r1(L + Wp)}" y1="${r1(top)}" x2="${r1(L + Wp)}" y2="${r1(top + H)}" stroke="${INK}" stroke-width="2.2"/>`;
        let cols, xOf, avg = [];
        if (byYear) { const a = Math.min(...items.map(x => x.y)), b = Math.max(a + 10, ...items.map(x => x.y)); xOf = t => L + fs * .6 + (t - a) / (b - a) * (Wp - fs * 1.2);
            const bins = new Map(); items.forEach(x => { const k = Math.floor(x.y / 25) * 25; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(x.lv); }); avg = [...bins.entries()].sort((p, q) => p[0] - q[0]).map(([k, l]) => [xOf(clamp(k + 12.5, a, b)), l.reduce((s, v) => s + v, 0) / l.length, l.length]);
            svg += yearAxis(a, b, xOf, top + H + fs * .2, fs, W < 500 ? 4 : 7); cols = null;
        } else { cols = [...new Set(items.map(x => x.g))].sort((p, q) => q - p); const cw = Wp / cols.length; xOf = g => L + (cols.indexOf(g) + .5) * cw;
            cols.forEach(g => { const l = items.filter(x => x.g === g), ys = l.map(x => x.y).filter(ok); avg.push([xOf(g), l.reduce((s, x) => s + x.lv, 0) / l.length, l.length]);
                svg += T(xOf(g), top + H + fs * .7, i18n('G{g}', {g: fmt(g, 0)}), {size: fs * .74, weight: 800}) + (ys.length ? T(xOf(g), top + H + fs * 1.5, i18n('vers {y}', {y: Math.round(ys.reduce((s, v) => s + v, 0) / ys.length)}), {size: fs * .58, fill: MUTED}) : ''); }); }
        // les points (écartés dans leur case), puis la moyenne
        const seen = new Map(), labels = o.labels === 'none' ? '' : o.labels === 'who' ? 'who' : 'q', few = items.length <= clamp(Math.round(n0(o.maxNames, 24)), 0, 200);
        items.forEach(x => { const k = (byYear ? Math.round(xOf(x.y) / (fs * 1.2)) : x.g) + '|' + x.lv, n = seen.get(k) || 0; seen.set(k, n + 1);
            const cx = (byYear ? xOf(x.y) : xOf(x.g)) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * fs * .75, cy = ry(x.lv) - fs * .02 - (Math.floor(n / 8) % 2) * fs * .4;
            svg += `<g data-l18-qual="${x.i}">${tip(`${x.who}${ok(x.y) ? ' (' + x.y + ')' : ''} : ${x.q || '—'} → ${i18n(RUNGS[x.lv - 1])}${x.est ? ' — ' + i18n('niveau estimé') : ''}`)}<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(clamp(fs * .34, 3, 7))}" fill="${c}" fill-opacity="${x.est ? .75 : 1}" stroke="${INK}" stroke-width="${x.est ? .6 : 1.2}"/></g>`;
            if (labels && few && n < 1) svg += T(cx, cy - fs * .62, cut(labels === 'who' ? x.who : x.q, fs * 6, fs * .56), {size: fs * .56, fill: INK}); });
        if (o.avg !== false && avg.length > 1) svg += `<path d="${avg.map(([px, v], k) => `${k ? 'L' : 'M'}${r1(px)},${r1(ry(v))}`).join('')}" fill="none" stroke="${cAvg}" stroke-width="3" stroke-linejoin="round"/>` + avg.map(([px, v]) => `<rect x="${r1(px - fs * .25)}" y="${r1(ry(v) - fs * .25)}" width="${r1(fs * .5)}" height="${r1(fs * .5)}" fill="${cAvg}" stroke="${INK}"/>`).join('');
        let y = top + H + fs * (byYear ? 2.2 : 2.3);
        if (o.avg !== false && avg.length > 1) { svg += `<line x1="0" y1="${r1(y)}" x2="${r1(fs * 1.4)}" y2="${r1(y)}" stroke="${cAvg}" stroke-width="3"/>` + T(fs * 1.7, y, i18n('le niveau moyen'), {anchor: 'start', size: fs * .68}); y += fs * .9; }
        const N = noteAt(W, y, i18n('Le niveau est estimé d’après le mot de l’acte (une échelle simple, à corriger dans la colonne « Niveau ») ; un point pâle est un niveau estimé. Les mots varient selon les régions et les époques.'), fs, 3); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('L’échelle des qualités : {n} mentions.', {n: items.length})};
    }
    const sampleQuals = () => ({o: {title: i18n('L’échelle des qualités'), subtitle: i18n('Exemple inventé')}, rows: [
        ['Antoine MAZAUD', 7, 1660, 'journalier'], ['Anne LACOMBE', 7, 1665, 'servante'], ['Pierre MAZAUD', 6, 1690, 'vigneron'], ['Jean DURAND', 6, 1688, 'laboureur'], ['Jean MAZAUD', 5, 1722, 'laboureur'], ['Louis VALOMBRE', 5, 1725, 'marchand'],
        ['Jacques MAZAUD', 4, 1755, 'honorable homme, marchand'], ['Marie DURAND', 4, 1760, 'fille de laboureur'], ['Joseph MAZAUD', 3, 1790, 'sieur, propriétaire'], ['François LACOMBE', 3, 1788, 'maître tisserand'], ['Jean MAZAUD', 2, 1825, 'cultivateur'], ['Louis DURAND', 2, 1830, 'journalier'], ['Pierre MAZAUD', 1, 1861, 'propriétaire cultivateur']]
        .map(([who, gen, year, qual]) => ({who, gen: String(gen), year: String(year), qual: i18n(qual), level: ''}))});
    async function qualsFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('l18aquals'), all = r?.rows || [], S = sosaOf(D, root, 10), genOf = new Map();
        S.forEach((p, s) => { const g = Math.floor(Math.log2(s)) + 1; if (!genOf.has(p.id) || genOf.get(p.id) > g) genOf.set(p.id, g); });
        const rows = []; all.forEach(x => { const p = D.byId.get(x.pid); if (!dead(D, p) || (key === 'tree' && !genOf.has(x.pid))) return; if (!ok(qualLevel(x.text)) && x.src !== 'titleq') return;
            const y = ok(x.year) ? x.year : ok(p.by) ? p.by + 25 : NaN; if (key === 'all' && !ok(y)) return;
            rows.push({who: x.name, gen: genOf.has(x.pid) ? String(genOf.get(x.pid)) : '', year: ok(y) ? String(y) : '', qual: x.text, level: ''}); });
        if (!rows.length) throw new Error(i18n('Aucune qualité ni métier reconnu dans ta base (champ « Titre, qualité, fonction », préfixe du nom, métiers).'));
        const seen = new Set(), uniq = rows.filter(x => { const k = x.who + '|' + fold(x.qual); if (seen.has(k)) return false; seen.add(k); return true; });
        return {...spec, rows: uniq.slice(0, 1200), o: {...(spec.o || {}), x: key === 'all' ? 'year' : '', title: i18n(key === 'all' ? 'Les qualités de ma base, au fil des années' : 'L’échelle des qualités de mes ancêtres')}};
    }

    /* ═════════ 🧍 Portrait-robot de la lignée ═════════ */
    const HAIR = [['blond', /blond/i, '#e3c16f'], ['roux', /roux|rouge|ardent/i, '#b5532a'], ['châtain clair', /ch[âa]tain.{0,3}clair/i, '#a8743f'], ['châtain', /ch[âa]tain/i, '#7a4e2a'], ['brun', /brun/i, '#4a2c17'], ['noir', /noir/i, '#1d1a18'], ['gris', /gris|grisonn/i, '#9a9a9a'], ['blanc', /blanc/i, '#ececec']];
    const EYES = [['bleus', /bleu/i, '#3f78c8'], ['gris', /gris/i, '#8a939c'], ['verts', /vert|verd/i, '#4f9a55'], ['roux', /roux/i, '#a8643a'], ['châtains', /ch[âa]tain/i, '#7a5230'], ['marron', /marron|brun/i, '#5d3a1e'], ['noirs', /noir/i, '#201a16']];
    const wordOf = (list, t) => { const s = String(t || ''); return list.find(x => x[1].test(s)) || null; };
    /** une taille écrite (« 1 m 65 », « 1,65 m », « 165 cm », « 1.654 ») → cm ; NaN sinon */
    function heightCm(t) {
        const s = String(t ?? '').replace(/\s+/g, ' ').trim(); if (!s) return NaN; let m;
        if ((m = s.match(/(\d)\s*m\s*(\d{2,3})/i))) return Number(m[1]) * 100 + Number(m[2].slice(0, 2)) + (m[2].length > 2 ? Number(m[2][2]) / 10 : 0);
        if ((m = s.match(/(\d{2,3}(?:[.,]\d)?)\s*cm/i))) return Number(m[1].replace(',', '.'));
        if ((m = s.match(/\b([12])[.,](\d{2,3})\b/))) return Number(m[1]) * 100 + Number(m[2].padEnd(3, '0')) / 10;
        if ((m = s.match(/^(\d{3}(?:[.,]\d)?)$/))) return Number(m[1].replace(',', '.'));
        return NaN;
    }
    /** un signalement écrit (« cheveux châtains, yeux gris, taille 1 m 65 ») → {hair, eyes, cm} */
    function readSignal(t) {
        const s = String(t || ''), h = s.match(/cheveux\s*:?\s*([^,;.]+)/i), e = s.match(/yeux\s*:?\s*([^,;.]+)/i), tl = s.match(/taille\s*:?\s*([^,;]+)/i);
        return {hair: h ? h[1].trim() : '', eyes: e ? e[1].trim() : '', cm: heightCm(tl ? tl[1] : s)};
    }
    function portrait(spec, W, fs) {
        const o = spec.o || {}, byBranch = o.by === 'branch';
        const items = rowsOf(spec, 'rows', 600).map((r, i) => { const hw = wordOf(HAIR, r.hair), ew = wordOf(EYES, r.eyes); let cm = num(r.height); if (ok(cm) && cm < 3) cm *= 100; if (!ok(cm)) cm = heightCm(r.height);
            return {i, who: str(r.who, 60), g: str(r.gen, 30), br: str(r.branch, 30), hair: str(r.hair, 40), eyes: str(r.eyes, 40), hw, ew, cm: ok(cm) && cm > 100 && cm < 230 ? cm : NaN}; }).filter(x => x.who && (x.hw || x.ew || ok(x.cm)));
        if (!items.length) return empty(W, fs, 'Pas encore assez de données pour le portrait-robot : ajoute des signalements (couleur des cheveux, des yeux, taille) tirés des registres matricules ou des passeports.');
        const keyOf = x => (byBranch ? x.br || i18n('Sans branche') : x.g || i18n('Sans génération')), G = []; items.forEach(x => { if (!G.includes(keyOf(x))) G.push(keyOf(x)); });
        if (G.every(g => ok(num(g)))) G.sort((p, q) => num(p) - num(q));
        const cw = clamp(fs * 8.6, 104, 160), cols = Math.max(1, Math.floor(W / cw)), cwR = W / cols, ch = fs * 4.8, lo = 140, hi = 195;
        let svg = '', y = 0;
        const pastille = (cx, cy, w, cap) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(fs * .5)}" fill="${w ? w[2] : '#ffffff'}" stroke="${INK}" stroke-width="1"${w ? '' : ' stroke-dasharray="2 2"'}/>` + (w ? '' : T(cx, cy, '?', {size: fs * .55, fill: MUTED})) + T(cx, cy + fs * .95, cap, {size: fs * .5, fill: MUTED});
        G.slice(0, 14).forEach(g => { const l = items.filter(x => keyOf(x) === g).slice(0, 36), hs = l.map(x => x.cm).filter(ok), top = (list, k) => { const c = new Map(); l.forEach(x => { if (x[k]) c.set(x[k][0], (c.get(x[k][0]) || 0) + 1); }); const b = [...c.entries()].sort((p, q) => q[1] - p[1])[0]; return b ? `${i18n(b[0])} ×${b[1]}` : '—'; };
            const head = byBranch ? g : ok(num(g)) ? i18n('Génération {g}', {g}) : g;
            svg += T(0, y + fs * .65, cut(head, W, fs * .86), {anchor: 'start', size: fs * .86, weight: 800});
            const sum = [hs.length ? i18n('taille moyenne {t} m (sur {n})', {t: fmt(hs.reduce((s, v) => s + v, 0) / hs.length / 100, 2), n: hs.length}) : '', i18n('cheveux : {w}', {w: top(HAIR, 'hw')}), i18n('yeux : {w}', {w: top(EYES, 'ew')})].filter(Boolean).join(' · ');
            const sl = wrap(sum, W, fs * .64, 2); sl.forEach((t, k) => { svg += T(0, y + fs * 1.45 + k * fs * .74, t, {anchor: 'start', size: fs * .64, fill: MUTED}); }); y += fs * 1.25 + sl.length * fs * .74 + fs * .3;
            l.forEach((x, k) => { const cx = (k % cols) * cwR, cy = y + Math.floor(k / cols) * (ch + fs * .4), w = cwR - fs * .4, bx = cx + w - fs * 1.2, bh = ch - fs * 1.6;
                svg += `<g data-l18-sign="${x.i}">${tip(`${x.who} : ${[x.hair && i18n('cheveux {w}', {w: x.hair}), x.eyes && i18n('yeux {w}', {w: x.eyes}), ok(x.cm) && i18n('taille {t} m', {t: fmt(x.cm / 100, 2)})].filter(Boolean).join(', ')}`)}`
                    + `<rect x="${r1(cx)}" y="${r1(cy)}" width="${r1(w)}" height="${r1(ch)}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>`
                    + T(cx + fs * .3, cy + fs * .7, cut(x.who, w - fs * 1.8, fs * .64), {anchor: 'start', size: fs * .64, weight: 700})
                    + pastille(cx + fs * 1, cy + fs * 2.1, x.hw, i18n('cheveux')) + pastille(cx + fs * 2.9, cy + fs * 2.1, x.ew, i18n('yeux'))
                    + `<rect x="${r1(bx)}" y="${r1(cy + fs * 1.1)}" width="${r1(fs * .7)}" height="${r1(bh)}" fill="#f2f3f5" stroke="${INK}" stroke-width=".6"/>`;
                if (ok(x.cm)) { const f = clamp((x.cm - lo) / (hi - lo), 0, 1); svg += `<rect x="${r1(bx)}" y="${r1(cy + fs * 1.1 + bh * (1 - f))}" width="${r1(fs * .7)}" height="${r1(bh * f)}" fill="${color(o.heightColor, pick(spec, 0, ''))}"/>` + T(bx - fs * .2, cy + ch - fs * .5, `${fmt(x.cm / 100, 2)} m`, {anchor: 'end', size: fs * .58, weight: 700}); }
                svg += '</g>'; });
            y += Math.ceil(l.length / cols) * (ch + fs * .4) + fs * .6; });
        const N = noteAt(W, y, i18n('Les couleurs sont approchées d’après les mots des registres matricules et des passeports. La barre à droite de chaque fiche est la taille (de 1,40 m à 1,95 m). Ni photo, ni visage.'), fs, 3); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Portrait-robot de la lignée : {n} signalements.', {n: items.length})};
    }
    const samplePortrait = () => ({o: {title: i18n('Portrait-robot de la lignée'), subtitle: i18n('Exemple inventé')}, rows: [
        ['Antoine MAZAUD', 5, 'côté père', 'châtains', 'gris', '1 m 62'], ['Louis LACOMBE', 5, 'côté mère', 'noirs', 'marron', '1 m 58'], ['Jean MAZAUD', 4, 'côté père', 'châtain clair', 'bleus', '1 m 66'], ['Joseph DURAND', 4, 'côté mère', 'bruns', 'gris', '1 m 60'],
        ['Pierre MAZAUD', 3, 'côté père', 'châtains', 'gris', '1 m 68'], ['François VALOMBRE', 3, 'côté mère', 'blonds', 'bleus', '1 m 71'], ['Paul MAZAUD', 2, 'côté père', 'châtains', 'bleus', '1 m 74'], ['Louis DURAND', 2, 'côté mère', 'roux', 'verts', '1 m 69']]
        .map(([who, gen, branch, hair, eyes, height]) => ({who, gen: String(gen), branch: i18n(branch), hair: i18n(hair), eyes: i18n(eyes), height}))});
    async function portraitFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('l18aphys'), S = sosaOf(D, root, 10), info = new Map();
        S.forEach((p, s) => { const g = Math.floor(Math.log2(s)) + 1; if (!info.has(p.id) || info.get(p.id).g > g) info.set(p.id, {g, br: s === 1 ? '' : (s >> (g - 2)) === 2 ? i18n('côté père') : i18n('côté mère')}); });
        const m = new Map(); (r?.rows || []).forEach(x => { const p = D.byId.get(x.pid); if (!dead(D, p) || (key === 'tree' && !info.has(x.pid))) return; const s = readSignal(x.text), cur = m.get(x.pid) || {who: x.name, hair: '', eyes: '', cm: NaN};
            cur.hair = cur.hair || x.hair || s.hair; cur.eyes = cur.eyes || x.eyes || s.eyes; if (!ok(cur.cm)) cur.cm = ok(x.cm) ? x.cm : s.cm; m.set(x.pid, cur); });
        const rows = [...m.entries()].map(([pid, x]) => { const p = D.byId.get(pid), inf = info.get(pid); return {who: x.who, gen: inf ? String(inf.g) : ok(p.by) ? i18n('nés vers {y}', {y: Math.floor(p.by / 25) * 25}) : '', branch: inf ? inf.br : '', hair: x.hair, eyes: x.eyes, height: ok(x.cm) ? `${fmt(x.cm / 100, 2)} m` : ''}; })
            .filter(x => x.hair || x.eyes || x.height);
        if (!rows.length) throw new Error(i18n('Aucun signalement dans ta base (champ « Signalement physique », dossier militaire, événement « Description physique »).'));
        return {...spec, rows: rows.slice(0, 600), o: {...(spec.o || {}), by: '', title: i18n(key === 'tree' ? 'Le portrait-robot de ma lignée' : 'Les signalements de ma base')}};
    }

    /* ═════════ 🎲 Le fil improbable ═════════ */
    /** chaque génération : part des frères et sœurs qui ont eu des enfants, et la chance cumulée */
    function threadCalc(spec) {
        const list = rowsOf(spec, 'rows', 60).map((r, i) => ({i, g: num(r.gen), who: str(r.who, 60), b: yI(r.born), n: Math.round(num(r.siblings)), young: clamp(Math.round(n0(r.young, 0)), 0, 99), par: Math.round(num(r.parents))})).filter(x => x.n >= 1 && x.n <= 99 && x.par >= 1)
            .map(x => ({...x, par: Math.min(x.par, x.n), young: Math.min(x.young, x.n - Math.min(x.par, x.n))}));
        if (list.every(x => ok(x.g))) list.sort((p, q) => q.g - p.g); let ch = 1;
        list.forEach(x => { x.share = x.par / x.n; ch *= x.share; x.chance = ch; });
        return {list, chance: ch};
    }
    const oneIn = v => (v > 0 ? fmt(Math.max(1, Math.round(1 / v)), 0) : '∞');
    function thread(spec, W, fs) {
        const o = spec.o || {}, {list, chance} = threadCalc(spec);
        if (!list.length) return empty(W, fs, 'Pas encore assez de données pour le fil improbable : pour chaque ancêtre, ajoute le nombre de frères et sœurs (lui compris) et combien ont eu des enfants.');
        const rw = clamp(fs * 6, 70, 120), Wf = W - rw - fs * .4, step = clamp(fs * 1.15, 12, 24), rr = clamp(fs * .42, 4, 9), maxF = Math.max(3, Math.floor(Wf / step)), rh = fs * 3.4, cT = color(o.threadColor, pick(spec, 2, '')), cP = color(o.color, pick(spec, 0, ''));
        let svg = '', y = 0;
        // la légende, en place
        const lg = [['●', i18n('a eu des enfants')], ['○', i18n('adulte sans enfant connu, ou devenir inconnu')], ['×', i18n('mort avant l’âge adulte')], ['◎', i18n('l’ancêtre')]]; let lx = 0, ly = fs * .6;
        lg.forEach(([s, t]) => { const w = textW(`${s} ${t}`, fs * .66) + fs; if (lx + w > W && lx > 0) { lx = 0; ly += fs * .95; } svg += T(lx, ly, `${s} ${t}`, {anchor: 'start', size: fs * .66, fill: MUTED}); lx += w; }); y = ly + fs * .9;
        const anc = [];
        list.forEach((x, k) => { const yy = y + k * rh, fy = yy + fs * 2.1;
            svg += T(0, yy + fs * .75, cut(`${ok(x.g) ? i18n('G{g}', {g: fmt(x.g, 0)}) + ' · ' : ''}${x.who || i18n('Sans nom')}${ok(x.b) ? ` (${x.b})` : ''}`, Wf, fs * .74), {anchor: 'start', size: fs * .74, weight: 800});
            const show = Math.min(x.n, maxF), more = x.n - show, kinds = []; for (let j = 0; j < x.n; j++) kinds.push(j === 0 ? 'anc' : j < x.par ? 'par' : j < x.par + (x.n - x.par - x.young) ? 'adult' : 'young');
            kinds.slice(0, more > 0 ? show - 1 : show).forEach((kd, j) => { const cx = rr + 2 + j * step;
                svg += kd === 'young' ? `<path d="M${r1(cx - rr * .7)},${r1(fy - rr * .7)}L${r1(cx + rr * .7)},${r1(fy + rr * .7)}M${r1(cx + rr * .7)},${r1(fy - rr * .7)}L${r1(cx - rr * .7)},${r1(fy + rr * .7)}" stroke="${MUTED}" stroke-width="1.6"/>`
                    : `<circle cx="${r1(cx)}" cy="${r1(fy)}" r="${r1(rr)}" fill="${kd === 'adult' ? '#ffffff' : cP}" stroke="${INK}" stroke-width="${kd === 'anc' ? 2.2 : 1}"/>` + (kd === 'anc' ? `<circle cx="${r1(cx)}" cy="${r1(fy)}" r="${r1(rr + 3)}" fill="none" stroke="${cT}" stroke-width="2"/>` : ''); });
            if (more > 0) svg += T(rr + 2 + (show - 1) * step, fy, `+${more}`, {size: fs * .6, weight: 700, fill: MUTED});
            anc.push([rr + 2, fy]);
            svg += `<g data-l18-gen="${x.i}">${tip(`${x.who} : ${x.par} / ${x.n} ${i18n('ont eu des enfants')} ; ${x.young} ${i18n('morts avant l’âge adulte')}`)}`
                + T(W, yy + fs * .9, i18n('1 sur {n}', {n: fmt(x.n / x.par, x.n / x.par < 10 ? 1 : 0)}), {anchor: 'end', size: fs * .78, weight: 800, fill: cP}) + T(W, yy + fs * 1.9, i18n('en tout : 1 sur {n}', {n: oneIn(x.chance)}), {anchor: 'end', size: fs * .62, fill: MUTED}) + '</g>'; });
        // le fil : d'un ancêtre au suivant
        if (anc.length > 1) svg = `<path d="${anc.map(([px, py], k) => `${k ? 'L' : 'M'}${r1(px)},${r1(py + (k ? -rr - 3 : rr + 3))}${k < anc.length - 1 ? `L${r1(px)},${r1(py + rr + 3)}` : ''}`).join('')}" fill="none" stroke="${cT}" stroke-width="2.4"/>` + svg;
        y += list.length * rh + fs * .4;
        svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(fs * 2.6)}" fill="${mix(cT, '#ffffff', .85)}" stroke="${INK}" stroke-width="1.4"/>` + T(W / 2, y + fs * 1.3, cut(i18n('Une chance sur {n} d’être là (estimation)', {n: oneIn(chance)}), W - fs, fs * 1.05), {size: fs * 1.05, weight: 800}); y += fs * 3.1;
        const N = noteAt(W, y, i18n('Pour chaque génération, la part des frères et sœurs qui ont eu des enfants ; « en tout » multiplie ces parts. C’est une estimation tirée de ta propre famille : un frère ou une sœur au devenir inconnu compte comme sans descendance.'), fs, 3); svg += N.svg; y += N.h;
        return {h: y, svg, legend: [], desc: i18n('Le fil improbable : {n} générations, une chance sur {c}.', {n: list.length, c: oneIn(chance)})};
    }
    const sampleThread = () => ({o: {title: i18n('Le fil improbable'), subtitle: i18n('Exemple inventé')}, rows: [
        [7, 'Antoine MAZAUD', 1668, 9, 5, 2], [6, 'Pierre MAZAUD', 1701, 7, 3, 3], [5, 'Jean MAZAUD', 1735, 11, 6, 2], [4, 'Jacques MAZAUD', 1768, 6, 2, 3], [3, 'Joseph MAZAUD', 1801, 8, 3, 4], [2, 'Jean MAZAUD', 1832, 5, 1, 3]]
        .map(([gen, who, born, siblings, young, parents]) => ({gen: String(gen), who, born: String(born), siblings: String(siblings), young: String(young), parents: String(parents)}))});
    async function threadFrom(spec, key) {
        const D = await base(), root = rootOf(D), adult = clamp(Math.round(n0(spec.o?.adult, 15)), 10, 25), rows = []; let p = root, g = 1;
        while (p && g < 14) { const nx = D.byId.get(key === 'mothers' ? p.mo : p.fa); if (!nx) break; p = nx; g++;
            const sib = siblingsOf(D, p); if (!sib.length) continue;
            const par = sib.filter(q => (D.kids.get(q.id) || []).length > 0 || q.id === p.id).length, young = sib.filter(q => q.id !== p.id && ok(q.dy) && ok(q.by) && q.dy - q.by < adult && !(D.kids.get(q.id) || []).length).length;
            rows.push({gen: String(g), who: D.nameOf(p), born: dead(D, p) && ok(p.by) ? String(p.by) : '', siblings: String(sib.length), young: String(young), parents: String(par)}); }
        if (!rows.length) throw new Error(i18n('Il faut au moins les parents de la personne de départ et leurs frères et sœurs.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'mothers' ? 'Le fil improbable, de mère en mère' : 'Le fil improbable, de père en père')}};
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page (comme le lot « 7 manquants ») ═════════ */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18a-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.l18aLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }

    /* ═════════ Le catalogue ═════════ */
    const WHY = 'Un dessin à une seule histoire : ses données sont celles d’une personne ou d’une liste précise.';
    const NEW = {
        l18cosmic: {icon: '🌌', label: 'Calendrier cosmique de la famille (toute l’histoire en une année)', group: 'Frises', render: cosmic, sample: sampleCosmic,
            help: 'Toute l’histoire connue de la famille ramenée à une seule année : le plus ancien moment tombe le 1er janvier à 0 h, aujourd’hui le 31 décembre à minuit. On voit d’un coup que presque tout se passe en décembre. Réglage « Une vie en 24 heures » : une seule vie sur un cadran.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('date', 'Année (ou date)'), C('label', 'Ce qui s’est passé'), C('who', 'Qui (facultatif)')]}],
            options: [C('mode', 'Échelle', 'select', {choices: [['', 'Toute l’histoire en une année'], ['day', 'Une vie en 24 heures']]}), C('from', 'Début (année, vide = le plus ancien)', 'number'), C('to', 'Fin (année, vide = aujourd’hui)', 'number'), C('who', 'Nom écrit au centre du cadran'),
                C('maxLabels', 'Moments écrits au plus', 'range', {min: 5, max: 80, def: 30}), COLOR('color', 'Couleur des moments', '#4e79a7')]},
        l18joys: {icon: '🎢', label: 'Courbe des joies et des peines (une vie au fil de l’âge)', group: 'Frises', render: joys, sample: sampleJoys,
            help: 'Pour une personne, une courbe qui monte avec les naissances et les mariages, et qui descend avec les deuils (un enfant, le conjoint, un parent) et les départs. Chaque moment a un poids de −5 à +5 (deviné d’après les mots si on le laisse vide) et son effet s’efface peu à peu.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('date', 'Année'), C('label', 'Ce qui s’est passé'), C('weight', 'Poids (−5 à +5, vide = estimé)', 'number')]}],
            options: [C('who', 'Nom de la personne'), C('birth', 'Naissance (année)', 'number'), C('death', 'Décès (année)', 'number'), C('memory', 'Mémoire : l’effet diminue de moitié en (ans, 0 = jamais)', 'range', {min: 0, max: 30, def: 6}),
                C('axis', 'En bas', 'select', {choices: [['', 'L’âge'], ['year', 'Les années']]}), COLOR('colorUp', 'Couleur des joies', '#59a14f'), COLOR('colorDown', 'Couleur des peines', '#e15759')]},
        l18orphans: {icon: '🕯', label: 'Âge à la perte des parents (siècle par siècle)', group: 'Couples et familles', render: orphans, sample: sampleOrphans,
            help: 'Pour chaque époque, à quel âge les enfants ont perdu leur père (rond) et leur mère (losange), et la part d’orphelins avant 10 et 20 ans. On voit l’ampleur du phénomène autrefois, et comment il recule.',
            grids: [{key: 'rows', label: 'Les enfants', cols: [C('who', 'Enfant'), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année, facultatif)', 'number'), C('fatherDied', 'Décès du père (année)', 'number'), C('motherDied', 'Décès de la mère (année)', 'number')]}],
            options: [C('step', 'Regrouper par', 'select', {choices: [['', 'Siècle'], ['50', 'Demi-siècle']]}), C('show', 'Montrer', 'select', {choices: [['', 'Le père et la mère'], ['fa', 'Le père seulement'], ['mo', 'La mère seulement']]}),
                C('limit1', 'Premier âge repère', 'range', {min: 1, max: 40, def: 10}), C('limit2', 'Second âge repère', 'range', {min: 2, max: 60, def: 20}), C('maxAge', 'Âges montrés jusqu’à', 'range', {min: 20, max: 100, def: 60}),
                COLOR('colorFa', 'Couleur du père', '#4e79a7'), COLOR('colorMo', 'Couleur de la mère', '#e15759')]},
        l18rank: {icon: '👶', label: 'Le destin selon le rang de naissance (aîné, cadets, benjamin)', group: 'Couples et familles', render: rankfate, sample: sampleRank,
            help: 'Aîné, cadets, benjamin : pour chaque rang dans la fratrie, la part qui s’est mariée, a eu des enfants, est morte avant 15 ans, est morte au pays natal ou ailleurs. Le droit d’aînesse se lit dans les chiffres.',
            grids: [{key: 'rows', label: 'Les enfants', cols: [C('who', 'Enfant'), C('family', 'Famille (les parents)'), C('sex', 'Sexe', 'select', {choices: [['', '—'], ['m', 'Homme'], ['f', 'Femme']]}), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number'),
                C('rank', 'Rang (vide = calculé)', 'number'), C('size', 'Taille de la fratrie (vide = calculée)', 'number'), C('married', 'Marié(e)', 'select', {choices: [['', '?'], ['oui', 'Oui'], ['non', 'Non']]}), C('kids', 'Nombre d’enfants', 'number'), C('bplace', 'Lieu de naissance'), C('dplace', 'Lieu de décès')]}],
            options: [C('sex', 'Enfants montrés dans le dessin', 'select', {choices: [['', 'Tous'], ['m', 'Les garçons'], ['f', 'Les filles']], src: false}), C('hide', 'Cacher une colonne', 'select', {choices: [['', 'Aucune'], ...OUTS.map(([k, t]) => [k, t])]}), PALETTE_OPT]},
        l18cohort: {icon: '🚶', label: 'Destins d’une génération (en flux, comme un Sankey)', group: 'Couples et familles', render: cohort, sample: sampleCohort,
            help: 'Toutes les personnes nées dans une décennie, en flux vers ce qu’elles sont devenues : mortes avant 5 ans, avant 20 ans, célibataires, mariées sans enfant, parents restés au pays ou partis. Deux générations côte à côte (1750 et 1850) se comparent d’un coup d’œil.',
            grids: [{key: 'rows', label: 'Les destins', cols: [C('group', 'Génération (nés en…)'), C('fate', 'Destin'), C('count', 'Nombre de personnes', 'number')]}],
            options: [C('norm', 'Taille des générations', 'select', {choices: [['', 'Selon le nombre de personnes'], ['pct', 'Chaque génération à 100 %']]}), PALETTE_OPT]},
        l18wnames: {icon: '💍', label: 'Les noms d’une femme (née, épouse, veuve)', group: 'Frises', render: wnames, sample: sampleWnames,
            help: 'Sur une frise, les noms sous lesquels une femme apparaît dans les actes : son nom de naissance, « épouse X », « veuve X », « épouse Y »… Utile pour chercher sous le bon nom. Une ligne par mariage.',
            grids: [{key: 'rows', label: 'Les mariages (une ligne par mariage)', cols: [C('who', 'La femme (nom de naissance)'), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number'), C('married', 'Mariage (année)', 'number'), C('husband', 'Le mari'), C('husbandDied', 'Décès du mari (année)', 'number')]}],
            options: [C('naming', 'Écrire', 'select', {choices: [['', '« épouse MAZAUD », « veuve MAZAUD »'], ['nee', '« MAZAUD née LACOMBE »']]}), PALETTE_OPT]},
        l18inst: {icon: '🏥', label: 'Les institutions d’une vie (école, caserne, hôpital, hospice…)', group: 'Frises', render: inst, sample: sampleInst,
            help: 'Sur une frise, les murs traversés par une vie : école, collège, caserne, hôpital, hospice, orphelinat… Quand seule une note en parle, le passage est marqué « probable » (en pointillé).',
            grids: [{key: 'rows', label: 'Les passages', cols: [C('who', 'Qui'), C('from', 'Entrée (année)'), C('to', 'Sortie (année, facultatif)'), C('kind', 'Institution', 'select', {choices: INST.map(([k, ic, t]) => [k, `${ic} ${t}`])}), C('place', 'Lieu'), C('sure', 'Certitude', 'select', {choices: [['', 'Sûr'], ['probable', 'Probable']]})]},
                {key: 'lives', label: 'Les vies (facultatif)', cols: [C('who', 'Qui'), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number')]}],
            options: [C('places', 'Écrire le lieu près des barres', 'check', {def: true}), PALETTE_OPT]},
        l18quals: {icon: '🎖', label: 'L’échelle des qualités (sieur, laboureur, journalier… par génération)', group: 'Généalogie', render: quals, sample: sampleQuals,
            help: 'Sieur, honorable homme, maître, laboureur, journalier : les qualités écrites dans les actes posées sur une échelle, génération après génération, avec le niveau moyen. On voit la famille monter ou descendre avec les mots mêmes des actes.',
            grids: [{key: 'rows', label: 'Les qualités', cols: [C('who', 'Qui'), C('gen', 'Génération (1 = la personne de départ)', 'number'), C('year', 'Année'), C('qual', 'Qualité ou métier (comme dans l’acte)'), C('level', 'Niveau 1 à 6 (vide = estimé)', 'number')]}],
            options: [C('x', 'En bas', 'select', {choices: [['', 'Les générations'], ['year', 'Les années']]}), C('labels', 'Écrit près des points', 'select', {choices: [['', 'Le mot de l’acte'], ['who', 'Le nom'], ['none', 'Rien']]}),
                C('maxNames', 'Écrire quand il y a au plus (points)', 'range', {min: 0, max: 200, def: 24}), C('avg', 'Le niveau moyen', 'check', {def: true}), COLOR('color', 'Couleur des points', '#4e79a7'), COLOR('avgColor', 'Couleur du niveau moyen', '#f28e2b')]},
        l18portrait: {icon: '🧍', label: 'Portrait-robot de la lignée (cheveux, yeux, taille des registres)', group: 'Généalogie', render: portrait, sample: samplePortrait,
            help: 'Les signalements des registres matricules et des passeports, génération par génération : une pastille pour la couleur des cheveux, une pour les yeux, et la taille. Jamais de photo ni d’analyse de visage : seulement les mots écrits dans les registres.',
            grids: [{key: 'rows', label: 'Les signalements', cols: [C('who', 'Qui'), C('gen', 'Génération ou groupe'), C('branch', 'Branche'), C('hair', 'Cheveux'), C('eyes', 'Yeux'), C('height', 'Taille (1 m 65, 165 cm…)')]}],
            options: [C('by', 'Regrouper par', 'select', {choices: [['', 'Génération'], ['branch', 'Branche']]}), COLOR('heightColor', 'Couleur de la taille', '#4e79a7')]},
        l18thread: {icon: '🎲', label: 'Le fil improbable (la chance d’être là)', group: 'Généalogie', render: thread, sample: sampleThread,
            help: 'Pour chaque ancêtre de la lignée : parmi ses frères et sœurs, combien sont morts jeunes, combien ont eu des enfants. Le produit de ces parts donne une « chance d’être là », tirée de la vraie mortalité de chaque fratrie et non d’une moyenne.',
            grids: [{key: 'rows', label: 'Les générations', cols: [C('gen', 'Génération', 'number'), C('who', 'L’ancêtre'), C('born', 'Naissance (année)', 'number'), C('siblings', 'Frères et sœurs (lui compris)', 'number'), C('young', 'Morts avant l’âge adulte', 'number'), C('parents', 'Ont eu des enfants (lui compris)', 'number')]}],
            options: [C('adult', 'Âge adulte (pour « Partir des données »)', 'range', {min: 10, max: 25, def: 15}), COLOR('color', 'Couleur des frères et sœurs', '#4e79a7'), COLOR('threadColor', 'Couleur du fil', '#e15759')]},
    };
    const APPS = {
        l18cosmic: [['tree', '🌳 Mes ancêtres : toute l’histoire en une année', cosmicFrom], ['root', '🌳 La vie de la personne de départ en 24 heures', cosmicFrom], ['fa', '🌳 La vie de son père en 24 heures', cosmicFrom], ['mo', '🌳 La vie de sa mère en 24 heures', cosmicFrom]],
        l18joys: [['root', '🌳 La personne de départ', joysFrom], ['fa', '🌳 Son père', joysFrom], ['mo', '🌳 Sa mère', joysFrom]],
        l18orphans: [['tree', '🌳 Mes ancêtres et leurs frères et sœurs', orphansFrom], ['all', '🌳 Toute ma base', orphansFrom]],
        l18rank: [['all', '🌳 Toutes les fratries de ma base', rankFrom], ['tree', '🌳 Les fratries de mes ancêtres', rankFrom]],
        l18cohort: [['two', '🌳 Deux générations : la plus remplie avant 1800 et après', cohortFrom], ['three', '🌳 Les trois décennies les plus remplies', cohortFrom]],
        l18wnames: [['line', '🌳 Mes ancêtres (côté femmes)', wnamesFrom], ['remar', '💍 Les femmes remariées de ma base', wnamesFrom]],
        l18inst: [['root', '🌳 La personne de départ', instFrom], ['tree', '🌳 La personne de départ et ses ancêtres (5 générations)', instFrom], ['all', '🏥 Les six personnes qui en ont le plus', instFrom]],
        l18quals: [['tree', '🌳 Mes ancêtres, génération par génération', qualsFrom], ['all', '🌳 Toute ma base, au fil des années', qualsFrom]],
        l18portrait: [['tree', '🌳 Ma lignée (ancêtres directs)', portraitFrom], ['all', '🧍 Tous les signalements de ma base', portraitFrom]],
        l18thread: [['line', '🌳 De père en père', threadFrom], ['mothers', '🌳 De mère en mère', threadFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        Object.assign(kind, {noLegend: true, vector: true, noCrit: true, multi: false, multiWhy: WHY, app: appOf(k, APPS[k] || []), afterDraw: (prev, api) => { try { layoutButton(prev, api); } catch (_) {} }});
        if (!K[k]) K[k] = kind;
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /calendrier cosmique|toute l.?histoire (de la famille )?en (une|un) an|une vie en 24 ?h|vie en (une )?journee/, kind: 'l18cosmic', first: true, reason: 'Le calendrier cosmique : toute l’histoire en une année.'},
        {rx: /joies? et (des |les )?peines?|courbe (des|de) (joies?|bonheur|emotions?)|hauts et (les |des )?bas d.une vie/, kind: 'l18joys', first: true, reason: 'La courbe des joies et des peines d’une vie.'},
        {rx: /perte des parents|perdu (son|leur|ses) (pere|mere|parents)|orphelins? (avant|par siecle|au fil)|age (a la|au) (mort|deces) (du|des) parents?/, kind: 'l18orphans', first: true, reason: 'L’âge à la perte des parents, siècle par siècle.'},
        {rx: /rang de naissance.*(destin|devenu|marie)|destin.*(aine|cadet|benjamin)|droit d.ainesse|aines? et (les )?cadets?/, kind: 'l18rank', first: true, reason: 'Le destin selon le rang de naissance.'},
        {rx: /destins? d.une generation|que sont (ils )?devenus|ce que sont devenus|devenir des enfants nes/, kind: 'l18cohort', first: true, reason: 'Les destins d’une génération, en flux.'},
        {rx: /noms? d.une femme|epouse .* veuve|nom de jeune fille|noms? portes? par (une|les) femmes?/, kind: 'l18wnames', first: true, reason: 'Les noms d’une femme : née, épouse, veuve.'},
        {rx: /institutions? (d.une|de la) vie|murs? traverses?|(ecole|caserne|hopital|hospice|orphelinat)s? (d.une|de sa|dans la) vie/, kind: 'l18inst', first: true, reason: 'Les institutions d’une vie, sur une frise.'},
        {rx: /echelle des qualites|qualites? des actes|qualificatifs?|honorable homme|\bsieur\b|ascension sociale|echelle sociale/, kind: 'l18quals', first: true, reason: 'L’échelle des qualités, génération par génération.'},
        {rx: /portrait.?robot|signalements?|couleur des (yeux|cheveux)|cheveux et (les )?yeux/, kind: 'l18portrait', first: true, reason: 'Le portrait-robot de la lignée (cheveux, yeux, taille).'},
        {rx: /fil improbable|chance d.etre (la|ne)|probabilite d.exister|(suis|etre) (la|ne) par hasard/, kind: 'l18thread', first: true, reason: 'Le fil improbable : la chance d’être là.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot18a = {KINDS: Object.keys(NEW), cosmicAt, joyWeight, lossAge, rankRows, fateOf, wnamesSegs, qualLevel, heightCm, readSignal, threadCalc, surnameOf, INST, FATES, HAIR, EYES, RUNGS, MONTHS, RANKS, OUTS};
})();
