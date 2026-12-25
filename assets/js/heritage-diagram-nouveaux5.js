/* LCNDA — 📊 Douze diagrammes de plus (mêmes outils que le lot 17 : ext.diagramLot17.H ; données : lib/diagram_nouveaux5.php) :
 *  🦋 butterfly   — Arbre papillon : la personne au centre, la lignée du père à gauche, celle de la mère à droite ;
 *  ⊞ htree       — Arbre en H : 6 à 10 générations sur une page carrée, chaque Sosa à un nœud du H (noms seuls à 9-10 générations) ;
 *  ⚔ warsage     — Mes ancêtres face aux guerres : qui était « en âge d'être mobilisé » (18-45 ans, réglable) pendant chaque guerre
 *                   (guerres de 🧭 Histoire autour : ha-guerres, Wikidata) ; ★ seulement si un service militaire est noté dans la base ;
 *  ⚖ vsaverage   — Mes ancêtres face à la moyenne : âge au premier mariage, enfants par couple, âge au décès des adultes, à côté de la
 *                   moyenne de toute la base (même période) et des repères français sourcés de l'app (assets/data/moyennes-france.json,
 *                   API famille_france : INED, INSEE) ; aucun chiffre national inventé ;
 *  ⁰⁵ heaping     — Âges arrondis : la part des âges finissant par 0 ou 5 et l'indice de Whipple, par période ou par source ;
 *  🤝 filiations  — Filiations particulières : adoption, accueil, reconnaissance, légitimation, enfant trouvé, naissance hors mariage,
 *                   jumeaux et naissances multiples, par génération ;
 *  🏡 househist   — Histoire d'une maison : une bande par ménage, recensement après recensement, et les résidences notées ;
 *  🏘 neighbours  — Les voisins : les ménages notés juste avant et juste après au même recensement, d'un recensement à l'autre ;
 *  🎖 milirun     — Parcours militaire en frise : incorporation, campagnes, blessures, décorations, libération (complète 🎖 Les soldats sur la carte) ;
 *  🎓 schooling   — Écoles et diplômes par génération ;
 *  🚢 emigrun     — Les départs à l'étranger en frise : départ, port, navire, arrivée, retour, et les départs par décennie ;
 *  ⚛ periodic    — Tableau périodique de la famille : une case par ancêtre (symbole, numéro Sosa, années), couleur par branche ou par métier.
 * « Partir des données » : la base (anim_people, sans fiche confidentielle, sans vivant nommé) et api diagram_lot17&what=n5events|n5census|n5ages|n5filiation.
 * Tout est lu et calculé sur l'ordinateur, rien ne part sur Internet (les liens ↗ des sources ne s'ouvrent que sur un clic, et sont cachés en borne).
 * Essai : tests/test-diagrammes-nouveaux5.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, esc, num, n0, color, clamp, r1, fmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, contrast, mix, pick, yearOf, INK, MUTED, LINE, yearAxis, wrap,
        base, rootOf, sosaOf, appOf, PALETTE_OPT} = L17.H;
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList?.contains?.('is-kiosk');
    const isF = v => /^(f|femme|w|female)$/i.test(String(v ?? '').trim());
    const VIV = () => i18n('Personne vivante');

    /* ═════════ outils communs ═════════ */
    /** les lignes Sosa d'un tableau : Map(sosa → {name, dates, trade, symbol}) */
    const sosaRows = spec => { const m = new Map(); rowsOf(spec, 'rows', 2100).forEach(r => { const s = Math.round(num(r.sosa)); if (s >= 1 && s < 2048 && !m.has(s)) m.set(s, {name: str(r.name, 80), dates: str(r.dates, 30), trade: str(r.trade, 60), symbol: str(r.symbol, 3)}); }); return m; };
    const genIdx = s => Math.floor(Math.log2(s));
    /** les ancêtres de la base en lignes Sosa (vivant : sans nom ni dates) */
    async function ancRows(spec, gens, extra = () => ({})) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, gens), rows = [];
        S.forEach((p, s) => { const liv = D.isLiving(p); rows.push({sosa: String(s), name: D.nameOf(p), dates: liv ? '' : [p.by, p.dy].filter(Number.isFinite).join('–'), ...extra(p, liv, D)}); });
        if (rows.length < 2) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        return {D, root, rows};
    }
    /** la génération de chacun par rapport à la personne de départ (1 = elle, 2 = ses parents…) */
    function genFn(D) {
        const root = rootOf(D), g = new Map(); sosaOf(D, root, 14).forEach((p, s) => { if (!g.has(p.id)) g.set(p.id, genIdx(s) + 1); });
        return p => { if (!p) return NaN; if (g.has(p.id)) return g.get(p.id); for (const k of ['fa', 'mo']) { const q = g.get(p[k]); if (q) return q - 1; }
            return Number.isFinite(p.by) && Number.isFinite(root.by) ? 1 + Math.round((root.by - p.by) / 30) : NaN; };
    }
    /** une ligne de vie par personne : people = [{who, ev: [{y, kind, label}]}] ; kinds = {clé: [glyphe, couleur, nom]} */
    function lanes(people, kinds, W, fs, top = 0) {
        const all = people.flatMap(p => p.ev.map(e => e.y)), a = Math.min(...all) - 1, b = Math.max(...all) + 1, L = fs * .4, Wp = W - fs * .8, x = y => L + (y - a) / Math.max(1, b - a) * Wp;
        let svg = '', y0 = top; const lh = fs * .95, two = W >= 640;
        people.forEach((p, pi) => {
            const ev = p.ev.slice(0, 16), ly = y0 + fs * 1.9;
            svg += `<g data-n5-lane="${pi}">${tip(p.who)}` + T(0, y0 + fs * .6, cut(p.who, W, fs * .9), {anchor: 'start', size: fs * .9, weight: 800});
            svg += `<line x1="${r1(x(ev[0].y))}" y1="${r1(ly)}" x2="${r1(x(ev.at(-1).y))}" y2="${r1(ly)}" stroke="${INK}" stroke-width="2"/>`;
            ev.forEach(e => { const [g, c] = kinds[e.kind] || kinds.other; svg += `<g data-n5-ev="${esc(e.kind)}">${tip(`${e.y} — ${kinds[e.kind]?.[2] || ''}${e.label ? ' : ' + e.label : ''}`)}${T(x(e.y), ly, g, {size: fs * 1.15, fill: c, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2"'})}</g>`; });
            const colW = two ? Wp / 2 : Wp, per = two ? Math.ceil(ev.length / 2) : ev.length;
            ev.forEach((e, k) => { const cx = (two && k >= per ? colW : 0) + fs * .2, cy = ly + fs * 1.3 + (two && k >= per ? k - per : k) * lh, [g, c, nm] = kinds[e.kind] || kinds.other;
                svg += T(cx, cy, g, {anchor: 'start', size: fs * .78, fill: c, weight: 700}) + T(cx + fs * 1.1, cy, cut(`${e.y} · ${nm}${e.label ? ' — ' + e.label : ''}`, colW - fs * 1.5, fs * .74), {anchor: 'start', size: fs * .74}); });
            if (p.ev.length > 16) svg += T(fs * .2, ly + fs * 1.3 + per * lh, i18n('… et {n} autres', {n: p.ev.length - 16}), {anchor: 'start', size: fs * .68, fill: MUTED});
            svg += '</g>'; y0 = ly + fs * 1.3 + (per + (p.ev.length > 16 ? 1 : 0)) * lh + fs * .6;
        });
        svg += yearAxis(a, b, x, y0, fs, W < 500 ? 4 : 8);
        return {svg, h: y0 + fs * 1.6};
    }
    const kindLegend = kinds => Object.values(kinds).map(([g, c, nm]) => ({label: `${g} ${nm}`, color: c}));
    /** les années d'un texte (« 1870 », « 1914-1918 ») → [[de, à]] */
    const spans = s => [...String(s ?? '').matchAll(/(\d{4})(?:\s*[-–à]\s*(\d{4}))?/g)].map(m => [+m[1], +(m[2] || m[1])]);

    /* ═════════ 🦋 Arbre papillon ═════════ */
    function butterfly(spec, W, fs) {
        const o = spec.o || {}, M = sosaRows(spec);
        if (!M.has(2) && !M.has(3)) return empty(W, fs, 'Ajoute les ancêtres : le numéro Sosa (1 = la personne, 2 = son père, 3 = sa mère…), le nom et les dates.');
        const maxG = Math.max(...M.keys()) >= 2 ? genIdx(Math.max(...M.keys())) + 1 : 2;
        let G = Math.min(clamp(Math.round(n0(o.gens, 5)), 2, 7), maxG); const minCol = fs * 5.4;
        while (G > 2 && (2 * (G - 1) + 1) * minCol > W) G--;
        const cols = 2 * (G - 1) + 1, cw = W / cols, sh = clamp(fs * 2.7, 26, 64), H = Math.max(2 ** Math.max(0, G - 2), 2) * sh, bw = cw - fs * .5, bh = Math.min(fs * 2.4, sh * .88);
        const cP = color(o.patColor, '#2f6db5'), cM = color(o.matColor, '#b5452f');
        const pos = s => { if (s === 1) return {x: (G - 1 + .5) * cw, y: H / 2, side: 0}; const g = genIdx(s), side = (s >> (g - 1)) === 2 ? -1 : 1, k = s - (side < 0 ? 2 : 3) * 2 ** (g - 1); return {x: (G - 1 + side * g + .5) * cw, y: H / 2 ** (g - 1) * (k + .5), side}; };
        // 🎬 la construction (o.avance, heritage-diagram-anime-construit.js) : génération après génération ; kg = où en est la génération g
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, kg = g => (av === null || !g ? 1 : AX.prog(av, g - 1, G - 1)); if (av !== null) AX.sayGen(av, G);
        let lines = '', boxes = '', n = 0;
        M.forEach((r, s) => { if (genIdx(s) >= G) return; const p = pos(s), fill = p.side < 0 ? mix(cP, '#ffffff', .8) : p.side > 0 ? mix(cM, '#ffffff', .8) : '#fff6dc'; n++;
            [2 * s, 2 * s + 1].forEach(t => { if (!M.has(t) || genIdx(t) >= G) return; const q = pos(t), sd = q.side, x1 = p.x + (s === 1 ? sd : sd) * bw / 2, x2 = q.x - sd * bw / 2, mx = (x1 + x2) / 2, k = kg(genIdx(t)) * 2; if (k <= 0) return;
                lines += `<path d="M${r1(x1)},${r1(p.y)} H${r1(mx)} V${r1(q.y)} H${r1(x2)}" fill="none" stroke="${INK}" stroke-width="1"${k < 1 ? AX.dash(k) : ''}/>`; });
            const box = `<g data-n5-bf="${s}">${tip(`${s}. ${r.name}${r.dates ? ' (' + r.dates + ')' : ''}`)}<rect x="${r1(p.x - bw / 2)}" y="${r1(p.y - bh / 2)}" width="${r1(bw)}" height="${r1(bh)}" fill="${fill}" stroke="${INK}" stroke-width="1.2"/>`
                + T(p.x, p.y - (r.dates ? fs * .38 : 0), cut(r.name || '—', bw - 4, fs * .72), {size: fs * .72, weight: 700}) + (r.dates ? T(p.x, p.y + fs * .5, cut(r.dates, bw - 4, fs * .62), {size: fs * .62, fill: MUTED}) : '') + '</g>'; boxes += av === null ? box : AX.pop(kg(genIdx(s)) * 2 - 1, p.x, p.y, box); });
        const legend = [{label: i18n('Lignée du père'), color: cP}, {label: i18n('Lignée de la mère'), color: cM}];
        return {h: H + fs * .5, svg: lines + boxes, legend, desc: i18n('Arbre papillon : {n} personnes sur {g} générations.', {n, g: G})};
    }
    const sampleAnc = gens => L17.H.sampleAnc(gens);
    const sampleBf = () => ({o: {title: i18n('Arbre papillon (exemple inventé)'), gens: 5}, rows: sampleAnc(5)});
    const bfFrom = async spec => { const {rows, root} = await ancRows(spec, clamp(Math.round(n0(spec.o?.gens, 5)), 2, 7)); return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les ancêtres de {name}', {name: String(root.f || '').trim() || String(root.l || '').toUpperCase()})}}; };

    /* ═════════ ⊞ Arbre en H ═════════ */
    const branchOf = s => (s < 2 ? 0 : s < 4 ? (s === 2 ? 4 : 6) : s >> (genIdx(s) - 2));
    function htree(spec, W, fs) {
        const o = spec.o || {}, M = sosaRows(spec);
        if (M.size < 2) return empty(W, fs, 'Ajoute les ancêtres : le numéro Sosa (1 = la personne, 2 = son père, 3 = sa mère…), le nom et les dates.');
        const G = clamp(Math.round(n0(o.gens, 8)), 6, 10), rt = Math.SQRT1_2, P = new Map();
        const go = (s, x, y, len, hz, g) => { P.set(s, {x, y, g}); if (g >= G - 1) return; const dx = hz ? len : 0, dy = hz ? 0 : len; go(2 * s, x - dx, y - dy, len * rt, !hz, g + 1); go(2 * s + 1, x + dx, y + dy, len * rt, !hz, g + 1); };
        go(1, 0, 0, 1, true, 0);
        const xs = [...P.values()].map(p => p.x), ys = [...P.values()].map(p => p.y), mg = fs * 1.6, S = W - 2 * mg;
        const sc = Math.min(S / (Math.max(...xs) - Math.min(...xs) || 1), S / (Math.max(...ys) - Math.min(...ys) || 1)), cx = W / 2, cy = W / 2;
        const X = p => cx + p.x * sc, Y = p => cy + p.y * sc, namesOnly = G >= 9 || o.labels === 'names';
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, kg = g => (av === null || !g ? 1 : AX.prog(av, g - 1, G - 1)); if (av !== null) AX.sayGen(av, G); // 🎬 génération après génération
        let lines = '', nodes = '', labels = '', n = 0;
        P.forEach((p, s) => { const k = kg(p.g + 1) * 2; if (p.g < G - 1 && k > 0) [2 * s, 2 * s + 1].forEach(t => { const q = P.get(t); lines += `<line${k < 1 ? AX.dash(k) : ''} x1="${r1(X(p))}" y1="${r1(Y(p))}" x2="${r1(X(q))}" y2="${r1(Y(q))}" stroke="${M.has(t) ? INK : LINE}" stroke-width="${p.g < 3 ? 1.4 : .8}"/>`; }); });
        P.forEach((p, s) => {
            const kp = kg(p.g) * 2 - 1; if (kp <= 0) return; const n0s = nodes.length, l0s = labels.length, end = () => { if (kp >= 1) return; nodes = nodes.slice(0, n0s) + AX.pop(kp, X(p), Y(p), nodes.slice(n0s)); labels = labels.slice(0, l0s) + AX.pop(kp, X(p), Y(p), labels.slice(l0s)); };
            const r = M.get(s), avail = sc * rt ** Math.min(p.g, G - 2) * 1.25, f = clamp(avail / 6.5, 3.2, fs * .95), q = f * .7, c = s === 1 ? INK : pick(spec, branchOf(s) - 4, '');
            nodes += `<rect x="${r1(X(p) - q / 2)}" y="${r1(Y(p) - q / 2)}" width="${r1(q)}" height="${r1(q)}" fill="${r ? c : '#ffffff'}" stroke="${r ? INK : LINE}" stroke-width=".6"/>`;
            if (!r || o.labels === 'none') return end(); n++;
            const halo = ' paint-order="stroke" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"';
            labels += `<g data-n5-h="${s}">${tip(`${s}. ${r.name}${r.dates ? ' (' + r.dates + ')' : ''}`)}` + T(X(p), Y(p) - f * .95, cut(r.name, avail, f), {size: f, weight: 700, extra: halo})
                + (!namesOnly && r.dates ? T(X(p), Y(p) + f * 1.05, cut(r.dates, avail, f * .85), {size: f * .85, fill: MUTED, extra: halo}) : '') + '</g>'; end();
        });
        const legend = [4, 5, 6, 7].map(b => ({label: M.get(b)?.name || i18n('Grand-parent {n}', {n: b}), color: pick(spec, b - 4, '')}));
        return {h: W, svg: lines + nodes + labels, legend, desc: i18n('Arbre en H : {n} ancêtres sur {g} générations.', {n, g: G})};
    }
    const sampleH = () => ({o: {title: i18n('Arbre en H (exemple inventé)'), gens: 7}, rows: sampleAnc(7)});
    const hFrom = async spec => { const {rows} = await ancRows(spec, clamp(Math.round(n0(spec.o?.gens, 8)), 6, 10)); return {...spec, rows, o: {...(spec.o || {}), title: i18n('Mes ancêtres en H')}}; };

    /* ═════════ ⚔ Mes ancêtres face aux guerres ═════════ */
    function warsage(spec, W, fs) {
        const o = spec.o || {}; let a0 = n0(o.ageMin, 18), a1 = n0(o.ageMax, 45); if (a1 < a0) [a0, a1] = [a1, a0];
        const ws = rowsOf(spec, 'wars', 60).map(r => ({n: str(r.name, 80), a: yOf(r.from), b: yOf(r.to)})).filter(w => w.n && Number.isFinite(w.a)).map(w => ({...w, b: Number.isFinite(w.b) ? Math.max(w.a, w.b) : w.a})).sort((x, y) => x.a - y.a).slice(0, 16);
        let ps = rowsOf(spec, 'rows', 300).map(r => ({n: str(r.name, 60), f: isF(r.sex), by: yOf(r.born), dy: yOf(r.died), sv: spans(r.served)})).filter(p => p.n && Number.isFinite(p.by));
        if (o.women === 'hide') ps = ps.filter(p => !p.f);
        ps = ps.sort((x, y) => x.by - y.by).slice(0, 60);
        if (!ps.length) return empty(W, fs, 'Ajoute les ancêtres : le nom, homme ou femme, l’année de naissance (et de décès).');
        if (!ws.length) return empty(W, fs, 'Ajoute les guerres : le nom, la première et la dernière année.');
        const cMen = color(o.colorM, '#2f6db5'), cWom = color(o.colorF, '#c0587e');
        const cell = (p, w) => { const lo = Math.max(w.a, p.by + a0), hi = Math.min(w.b, p.by + a1, Number.isFinite(p.dy) ? p.dy : Infinity); return lo <= hi ? {x1: lo - p.by, x2: hi - p.by, sv: p.sv.some(([u, v]) => u <= w.b && v >= w.a)} : null; };
        const lw = clamp(W * .3, fs * 6, fs * 13), cw = (W - lw) / ws.length, hf = fs * .7, head = ws.map(w => cut(`${w.n} (${w.a}${w.b > w.a ? '–' + w.b : ''})`, fs * 13, hf)), hh = Math.max(...head.map(h => textW(h, hf))) + fs;
        let svg = '', y = hh; const rh = fs * 1.55, cnt = ws.map(() => [0, 0]); let hits = 0, served = 0;
        head.forEach((h, i) => { const x = lw + (i + .5) * cw; svg += T(x, hh - fs * .3, h, {anchor: 'start', size: hf, weight: 700, rotate: -90}); });
        ps.forEach((p, pi) => {
            svg += `<g data-n5-war-row="${pi}">` + T(0, y + rh / 2, cut(`${p.f ? '♀' : '♂'} ${p.n} (${p.by})`, lw - fs * .3, fs * .74), {anchor: 'start', size: fs * .74, fill: p.f ? cWom : INK});
            ws.forEach((w, i) => { const c = cell(p, w), x = lw + i * cw, base0 = `x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(cw - 2)}" height="${r1(rh - 2)}"`;
                if (!c) { svg += `<rect ${base0} fill="#f4f5f7" stroke="${LINE}" stroke-width=".5"/>`; return; }
                hits++; cnt[i][p.f ? 1 : 0]++; if (c.sv) served++;
                const fill = p.f ? cWom : cMen;
                svg += `<g data-n5-war="${pi}-${i}"${c.sv ? ' data-n5-served="1"' : ''}>${tip(i18n('{n} : {a} à {b} ans pendant {w}', {n: p.n, a: c.x1, b: c.x2, w: w.n}) + (c.sv ? ' — ' + i18n('service militaire noté dans la base') : ''))}<rect ${base0} fill="${p.f ? mix(fill, '#ffffff', .45) : fill}" stroke="${INK}" stroke-width="${c.sv ? 2.4 : .8}"/>`
                    + (cw > fs * 2.6 ? T(x + cw / 2, y + rh / 2, `${c.sv ? '★ ' : ''}${c.x1}${c.x2 > c.x1 ? '–' + c.x2 : ''}`, {size: fs * .62, fill: p.f ? INK : contrast(fill), weight: 700}) : c.sv ? T(x + cw / 2, y + rh / 2, '★', {size: fs * .7, fill: contrast(fill)}) : '') + '</g>'; });
            svg += '</g>'; y += rh; });
        ws.forEach((w, i) => { svg += T(lw + (i + .5) * cw, y + fs * .7, cw > fs * 3.2 ? `♂${cnt[i][0]} ♀${cnt[i][1]}` : String(cnt[i][0] + cnt[i][1]), {size: fs * .62, fill: MUTED}); });
        const foot = [{k: 'note', text: i18n('« En âge d’être mobilisé » veut dire seulement que l’âge allait de {a} à {b} ans pendant la guerre : ce n’est pas une participation. ★ = un service militaire est noté dans la base pendant cette guerre.', {a: a0, b: a1})},
            {k: 'src', text: i18n('Guerres : Wikidata (CC0), fichier livré avec l’app.')}];
        return {h: y + fs * 1.3, svg, foot, legend: [{label: i18n('Homme en âge d’être mobilisé'), color: cMen}, {label: i18n('Femme du même âge'), color: mix(cWom, '#ffffff', .45)}],
            desc: i18n('{n} ancêtres face à {w} guerres : {h} cases en âge d’être mobilisé, {s} services notés.', {n: ps.length, w: ws.length, h: hits, s: served})};
    }
    const sampleWars = () => ({o: {title: i18n('Mes ancêtres face aux guerres (exemple inventé)')}, wars: [['guerres napoléoniennes', 1803, 1815], ['guerre de Crimée', 1853, 1856], ['guerre franco-allemande de 1870', 1870, 1871], ['Première Guerre mondiale', 1914, 1918], ['Seconde Guerre mondiale', 1939, 1945]].map(([n, a, b]) => ({name: i18n(n), from: String(a), to: String(b)})),
        rows: [['Jean MAZAUD', 'm', 1785, 1850, '1806-1812'], ['Anne VALOMBRE', 'f', 1790, 1861, ''], ['Pierre MAZAUD', 'm', 1832, 1899, '1854-1856'], ['Marie LACOMBE', 'f', 1838, 1910, ''], ['Louis DURAND', 'm', 1848, 1921, '1870'], ['Antoine MAZAUD', 'm', 1880, 1954, '1914-1918'], ['Louise DURAND', 'f', 1885, 1970, ''], ['Joseph LACOMBE', 'm', 1902, 1988, '']]
            .map(([name, sex, b, d, served]) => ({name, sex, born: String(b), died: String(d), served}))});
    const FR_WAR = /france|fran[çc]ais|q361\b|q362\b/i, BIG_FR = new Set(['Q361', 'Q362', 'Q78994', 'Q254106', 'Q46083']);
    async function warsFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 9), ppl = [];
        const mil = await apiGet('n5events', {theme: 'mili'}).then(r => r?.rows || []).catch(() => []), sv = new Map();
        mil.forEach(e => { if (Number.isFinite(e.year)) { if (!sv.has(e.pid)) sv.set(e.pid, []); sv.get(e.pid).push(e.year); } });
        S.forEach(p => { if (D.isLiving(p) || !Number.isFinite(p.by)) return; ppl.push({name: D.nameOf(p), sex: p.g === 'f' ? 'f' : 'm', born: String(p.by), died: Number.isFinite(p.dy) ? String(p.dy) : '', served: [...new Set(sv.get(p.id) || [])].sort().join(', ')}); });
        if (!ppl.length) throw new Error(i18n('Aucun ancêtre avec une année de naissance (événements « Naissance » ou « Baptême »).'));
        const HA = ext.histoireAutour; let all = [];
        try { all = (await HA?.load?.('guerres'))?.rows || []; } catch (_) { all = []; }
        if (!all.length) throw new Error(i18n('La liste des guerres n’est pas installée (🧭 Histoire autour) : ajoute les guerres à la main dans le tableau.'));
        const a = Math.min(...ppl.map(p => +p.born)) + 18, b = Math.max(...ppl.map(p => +p.born)) + 45;
        const ws = all.filter(w => Number.isFinite(w.y) && w.y >= 1600 && w.y <= b && (Number.isFinite(w.y2) ? w.y2 : w.y) >= a && (w.nb || 0) >= 10 && (BIG_FR.has(w.q) || FR_WAR.test([w.n, ...(w.part || []), ...(w.country || [])].join(' '))))
            .sort((x, y) => (y.nb || 0) - (x.nb || 0)).slice(0, 10).map(w => ({name: w.n, from: String(w.y), to: String(Number.isFinite(w.y2) ? w.y2 : w.y)}));
        if (!ws.length) throw new Error(i18n('Aucune guerre de la liste ne tombe pendant la vie de tes ancêtres.'));
        return {...spec, wars: ws, rows: ppl, o: {...(spec.o || {}), title: i18n('Mes ancêtres face aux guerres')}};
    }

    /* ═════════ ⚖ Mes ancêtres face à la moyenne ═════════ */
    const MEASURES = [['marm', 'Âge au premier mariage — hommes', 'ans'], ['marf', 'Âge au premier mariage — femmes', 'ans'], ['kids', 'Enfants par couple (couples avec au moins un enfant)', 'enfants'], ['death', 'Âge au décès des adultes (15 ans et plus)', 'ans']];
    function vsaverage(spec, W, fs) {
        const o = spec.o || {}, cA = color(o.ancColor, '#d9480f'), cB = color(o.baseColor, '#6b7280'), cF = color(o.frColor, '#2a6fdb');
        const rows = rowsOf(spec, 'rows', 200).map(r => ({m: str(r.measure, 10), p: str(r.period, 30), anc: num(r.anc), nA: n0(r.nAnc), bs: num(r.base), nB: n0(r.nBase), lo: num(r.frLo), hi: num(r.frHi), fl: str(r.frLabel, 60)})).filter(r => r.p && Number.isFinite(r.anc));
        if (!rows.length) return empty(W, fs, 'Ajoute des mariages, des naissances et des décès datés à tes ancêtres (au moins une époque à comparer).');
        const lw = clamp(W * .24, fs * 5, fs * 9), Wp = W - lw - fs * 3.2; let svg = '', y = 0;
        MEASURES.forEach(([k, label, unit]) => {
            const L = rows.filter(r => r.m === k); if (!L.length) return;
            const vals = L.flatMap(r => [r.anc, r.bs, r.lo, r.hi]).filter(Number.isFinite), lo = Math.max(0, Math.floor(Math.min(...vals) - 1)), hi = Math.ceil(Math.max(...vals) + 1), x = v => lw + (v - lo) / Math.max(1, hi - lo) * Wp;
            svg += T(0, y + fs * .7, i18n(label), {anchor: 'start', size: fs * .88, weight: 800}); y += fs * 1.6;
            L.forEach((r, i) => { const cy = y + fs * .8;
                svg += `<g data-n5-avg="${k}-${i}">${tip(`${r.p} — ${i18n('mes ancêtres')} ${fmt(r.anc)} (${r.nA})${Number.isFinite(r.bs) ? ` · ${i18n('toute ma base')} ${fmt(r.bs)} (${r.nB})` : ''}${Number.isFinite(r.lo) ? ` · ${i18n('France ≈')} ${fmt(r.lo)}–${fmt(r.hi)} (${r.fl})` : ''}`)}`
                    + T(lw - fs * .4, cy, r.p, {anchor: 'end', size: fs * .72}) + `<line x1="${r1(lw)}" y1="${r1(cy)}" x2="${r1(lw + Wp)}" y2="${r1(cy)}" stroke="${LINE}"/>`;
                if (Number.isFinite(r.lo)) svg += `<rect data-n5-fr="1" x="${r1(x(r.lo) - 2)}" y="${r1(cy - fs * .45)}" width="${r1(Math.max(4, x(r.hi) - x(r.lo) + 4))}" height="${r1(fs * .9)}" fill="${mix(cF, '#ffffff', .55)}" stroke="${cF}"/>`;
                if (Number.isFinite(r.bs)) svg += `<path d="M${r1(x(r.bs))},${r1(cy - fs * .5)} l${r1(fs * .5)},${r1(fs * .5)} l${r1(-fs * .5)},${r1(fs * .5)} l${r1(-fs * .5)},${r1(-fs * .5)} Z" fill="${cB}" stroke="${INK}" stroke-width=".6"/>`;
                svg += `<circle cx="${r1(x(r.anc))}" cy="${r1(cy)}" r="${r1(fs * .42)}" fill="${cA}" stroke="${INK}" stroke-width=".8"/>` + T(lw + Wp + fs * .3, cy, `${fmt(r.anc)}${r.nA < 5 ? ' ⚠' : ''}`, {anchor: 'start', size: fs * .7, weight: 700, fill: cA}) + '</g>';
                y += fs * 1.6; });
            svg += T(lw, y + fs * .3, `${fmt(lo, 0)} ${i18n(unit)}`, {anchor: 'start', size: fs * .6, fill: MUTED}) + T(lw + Wp, y + fs * .3, `${fmt(hi, 0)} ${i18n(unit)}`, {anchor: 'end', size: fs * .6, fill: MUTED}); y += fs * 1.4; });
        // les sources : liens ↗ (cachés en borne)
        const src = rowsOf(spec, 'sources', 12).map(r => ({l: str(r.label, 300), u: /^https:\/\/[\w.-]+(\/[^\s"<>]*)?$/.test(str(r.url, 300)) ? str(r.url, 300) : ''})).filter(s => s.l);
        if (src.length) { svg += T(0, y + fs * .5, i18n('Sources des repères français :'), {anchor: 'start', size: fs * .72, weight: 700}); y += fs * 1.2;
            src.forEach(s => { wrap(`${s.u && !kiosk() ? '↗ ' : ''}${s.l}`, W - fs, fs * .66, 3).forEach((l, i) => { const t = T(0, y + fs * .45, l, {anchor: 'start', size: fs * .66, fill: s.u && !kiosk() ? '#2563c9' : MUTED});
                svg += s.u && !kiosk() && i === 0 ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer" data-n5-src="1">${tip(`↗ ${s.u}`)}${t}</a>` : t; y += fs * .9; }); y += fs * .2; }); }
        return {h: y + fs * .4, svg, legend: [{label: i18n('Mes ancêtres'), color: cA}, {label: i18n('Toute ma base, même époque'), color: cB}, {label: i18n('France ≈ (repère sourcé)'), color: cF}],
            foot: [{k: 'note', text: i18n('Une famille compte peu d’actes : la comparaison se lit en gros (⚠ = moins de 5 personnes). Sans repère français sourcé pour une époque, seule la moyenne de ta base est montrée : aucun chiffre n’est inventé.')}],
            desc: i18n('Mes ancêtres face à la moyenne : {n} comparaisons.', {n: rows.length})};
    }
    const sampleAvg = () => ({o: {title: i18n('Mes ancêtres face à la moyenne (exemple inventé)')}, rows: [
        ['marm', '1750–1799', 27.4, 6, 27.9, 40, 27, 28.5, '1740-1789'], ['marm', '1800–1849', 28.1, 8, 27.2, 61, '', '', ''], ['marf', '1750–1799', 24.8, 6, 25.6, 42, 25, 27, '1740-1789'], ['marf', '1800–1849', 23.9, 8, 24.7, 60, '', '', ''],
        ['kids', '1750–1799', 6.2, 3, 4.9, 30, 4.5, 5.5, '1740-1789'], ['kids', '1800–1849', 5.1, 4, 4.2, 44, '', '', ''], ['death', '1700–1749', 61, 4, 52, 35, '', '', ''], ['death', '1750–1799', 64, 8, 57, 70, '', '', '']]
        .map(([measure, period, anc, nAnc, b, nBase, frLo, frHi, frLabel]) => ({measure, period, anc: String(anc), nAnc: String(nAnc), base: String(b), nBase: String(nBase), frLo: String(frLo), frHi: String(frHi), frLabel})),
        sources: [{label: 'Louis Henry et Jacques Houdaille, « Célibat et âge au mariage aux XVIIIe et XIXe siècles en France », Population (INED), 1979', url: 'https://www.persee.fr/collection/pop'}]});
    async function avgFrom(spec) {
        const D = await base(), root = rootOf(D), anc = new Set([...sosaOf(D, root, 14).values()].map(p => p.id)), first = new Map(), bin = y => Math.floor(y / 50) * 50, acc = new Map();
        const put = (m, b, isA, v) => { const k = m + '|' + b; if (!acc.has(k)) acc.set(k, {m, b, a: [], all: []}); const e = acc.get(k); e.all.push(v); if (isA) e.a.push(v); };
        D.couples.forEach(([a, b, y]) => [a, b].forEach(id => { if (!first.has(id) || first.get(id) > y) first.set(id, y); }));
        D.people.forEach(p => { if (D.isLiving(p) || !Number.isFinite(p.by)) return; const isA = anc.has(p.id);
            if (Number.isFinite(p.dy) && p.dy - p.by >= 15 && p.dy - p.by < 115) put('death', bin(p.by), isA, p.dy - p.by);
            const fm = first.get(p.id); if (Number.isFinite(fm) && fm - p.by >= 12 && fm - p.by <= 80 && p.g !== 'u') put(p.g === 'f' ? 'marf' : 'marm', bin(fm), isA, fm - p.by); });
        const seen = new Set();
        D.couples.forEach(([a, b, y]) => { const k = [a, b].sort().join('-'); if (seen.has(k)) return; seen.add(k); const pa = D.byId.get(a), pb = D.byId.get(b); if (!pa || !pb || D.isLiving(pa) || D.isLiving(pb)) return;
            const kb = new Set(D.kids.get(b) || []), n = (D.kids.get(a) || []).filter(x => kb.has(x)).length; if (n >= 1) put('kids', bin(y), anc.has(a) && anc.has(b), n); });
        let fr = null; try { fr = await A().api('famille_france', {}); } catch (_) { fr = null; }
        const refOf = (m, b) => { const ind = (fr?.indicators || []).find(i => i.key === (m === 'kids' ? 'children' : m === 'death' ? '' : 'age_marriage')); if (!ind) return null;
            let best = null, ov = 0; ind.rows.forEach(r => { const o = Math.min(b + 49, r.to) - Math.max(b, r.from); const v = r.france?.[m === 'marf' ? 'f' : m === 'marm' ? 'h' : 'all'] || (m !== 'kids' ? null : r.france?.all); if (v && o >= 0 && o + 1 > ov) { ov = o + 1; best = {r, v}; } }); return best; };
        const used = new Map(), mean = a => Math.round(a.reduce((s, v) => s + v, 0) / a.length * 10) / 10, rows = [];
        [...acc.values()].filter(e => e.a.length).sort((x, y) => MEASURES.findIndex(m => m[0] === x.m) - MEASURES.findIndex(m => m[0] === y.m) || x.b - y.b).forEach(e => {
            const ref = refOf(e.m, e.b); if (ref && fr?.sources?.[ref.r.source]) used.set(ref.r.source, fr.sources[ref.r.source]);
            rows.push({measure: e.m, period: `${e.b}–${e.b + 49}`, anc: String(mean(e.a)), nAnc: String(e.a.length), base: String(mean(e.all)), nBase: String(e.all.length), frLo: ref ? String(ref.v[0]) : '', frHi: ref ? String(ref.v[1]) : '', frLabel: ref ? String(ref.r.label) : ''}); });
        if (!rows.length) throw new Error(i18n('Aucun ancêtre avec des dates de naissance, de mariage ou de décès : ajoute ces événements datés.'));
        return {...spec, rows, sources: [...used.values()].map(s => ({label: s.label, url: s.url || ''})), o: {...(spec.o || {}), title: i18n('Mes ancêtres face à la moyenne')}};
    }

    /* ═════════ ⁰⁵ Âges arrondis ═════════ */
    const whipple = ages => { const w = ages.filter(a => a >= 23 && a <= 62); return w.length >= 5 ? Math.round(w.filter(a => a % 5 === 0).length * 500 / w.length) : NaN; };
    const W_CLASS = [[105, '#2e7d4f', 'Très précis (Whipple < 105)'], [110, '#7fb04f', 'Assez précis (105 à 110)'], [125, '#e0a526', 'Approximatif (110 à 125)'], [175, '#d9480f', 'Arrondi (125 à 175)'], [Infinity, '#a61e1e', 'Très arrondi (175 et plus)']];
    function heaping(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec, 'rows', 8000).map(r => ({n: str(r.name, 60), y: yOf(r.year), a: Math.round(num(r.age)), s: str(r.src, 40) || i18n('Acte')})).filter(r => Number.isFinite(r.a) && r.a >= 0 && r.a < 120);
        if (rows.length < 3) return empty(W, fs, 'Ajoute des âges : ceux des recensements (onglet Recensements) ou ceux écrits dans les actes (« âgé de 40 ans »).');
        const g = new Map(), keyOf = r => (o.by === 'src' ? r.s : Number.isFinite(r.y) ? `${Math.floor(r.y / 50) * 50}–${Math.floor(r.y / 50) * 50 + 49}` : i18n('Sans date'));
        rows.forEach(r => { const k = keyOf(r); if (!g.has(k)) g.set(k, []); g.get(k).push(r.a); });
        const list = [...g.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 20), lw = clamp(W * .26, fs * 5, fs * 10), Wp = W - lw - fs * 7.5, x = v => lw + v / 100 * Wp;
        let svg = '', y = 0;
        list.forEach(([k, ages], i) => { const adult = ages.filter(a => a >= 10), sh = adult.length ? Math.round(adult.filter(a => a % 5 === 0).length * 100 / adult.length) : 0, wi = whipple(ages), cl = W_CLASS.find(c => !(wi >= c[0])) || W_CLASS[0], c = Number.isFinite(wi) ? cl[1] : '#9aa0a6';
            svg += `<g data-n5-heap="${i}" data-share="${sh}" data-whipple="${Number.isFinite(wi) ? wi : ''}">${tip(i18n('{k} : {s} % des âges finissent par 0 ou 5 ({n} âges)', {k, s: sh, n: adult.length}))}` + T(lw - fs * .4, y + fs * .7, cut(k, lw - fs * .5, fs * .72), {anchor: 'end', size: fs * .72})
                + `<rect x="${r1(lw)}" y="${r1(y + fs * .2)}" width="${r1(Math.max(1, x(sh) - lw))}" height="${r1(fs * 1)}" fill="${c}" stroke="${INK}" stroke-width=".8"/>`
                + T(x(sh) + fs * .3, y + fs * .7, `${sh} %${Number.isFinite(wi) ? ` · W ${wi}` : ''} (${adult.length})`, {anchor: 'start', size: fs * .66, weight: 700}) + '</g>'; y += fs * 1.5; });
        svg += `<line x1="${r1(x(20))}" y1="0" x2="${r1(x(20))}" y2="${r1(y)}" stroke="${INK}" stroke-dasharray="4 3"/>` + T(x(20), y + fs * .5, i18n('20 % : sans arrondi'), {size: fs * .62, fill: MUTED}); y += fs * 1.4;
        // les personnes aux âges sans doute approximatifs
        const per = new Map(); rows.forEach(r => { if (!r.n || !Number.isFinite(r.y) || r.n === VIV()) return; if (!per.has(r.n)) per.set(r.n, []); per.get(r.n).push(r); });
        const flag = [...per.entries()].map(([n, l]) => { const b = l.map(r => r.y - r.a), sp = Math.max(...b) - Math.min(...b), all05 = l.every(r => r.a % 5 === 0 && r.a >= 20); return {n, l, sp, ok: l.length >= 2 && (sp >= 3 || all05)}; }).filter(f => f.ok).sort((a, b) => b.sp - a.sp).slice(0, n0(o.maxPeople, 12));
        if (flag.length) { svg += T(0, y + fs * .5, i18n('Âges probablement approximatifs :'), {anchor: 'start', size: fs * .8, weight: 800}); y += fs * 1.3;
            flag.forEach((f, i) => { const b = f.l.map(r => r.y - r.a), t = `${f.n} : ${f.l.slice(0, 5).map(r => i18n('{a} ans en {y}', {a: r.a, y: r.y})).join(', ')} → ${i18n('né vers {a}–{b}', {a: Math.min(...b), b: Math.max(...b)})}`;
                wrap(t, W - fs, fs * .68, 2).forEach(l => { svg += `<g data-n5-flag="${i}">${T(fs * .3, y + fs * .45, l, {anchor: 'start', size: fs * .68})}</g>`; y += fs * .95; }); }); }
        return {h: y + fs * .5, svg, legend: W_CLASS.map(c => ({label: i18n(c[2]), color: c[1]})), foot: [{k: 'note', text: i18n('Sans arrondi, un âge sur cinq finit par 0 ou 5 (20 %). Indice de Whipple (âges de 23 à 62 ans) : 100 = aucun arrondi, 500 = tous arrondis.')}],
            desc: i18n('Âges arrondis : {n} âges, {g} groupes.', {n: rows.length, g: list.length})};
    }
    const sampleHeap = () => { const rows = [], P = [['Jean MAZAUD', 1801], ['Marie LACOMBE', 1806], ['Pierre DURAND', 1790], ['Anne VALOMBRE', 1812], ['Louis MAZAUD', 1830], ['Jeanne DURAND', 1835]];
        [1836, 1846, 1856, 1866, 1876].forEach((y, k) => P.forEach(([n, b], j) => { const t = y - b, a = k < 3 && (j + k) % 2 ? Math.round(t / 5) * 5 : t; rows.push({name: n, year: String(y), age: String(a), src: i18n('Recensement')}); }));
        [[1820, 'Pierre DURAND', 30], [1832, 'Jean MAZAUD', 30], [1840, 'Anne VALOMBRE', 25], [1859, 'Louis MAZAUD', 30], [1861, 'Marie LACOMBE', 55]].forEach(([y, n, a]) => rows.push({name: n, year: String(y), age: String(a), src: i18n('Mariage')}));
        return {o: {title: i18n('Âges arrondis (exemple inventé)')}, rows}; };
    async function heapFrom(spec) {
        const r = await apiGet('n5ages'), rows = (r?.rows || []).map(x => ({name: x.name, year: String(x.year), age: String(x.age), src: x.src === 'Recensement' ? i18n('Recensement') : x.src}));
        if (rows.length < 3) throw new Error(i18n('Pas assez d’âges dans ta base : ajoute les recensements (avec l’âge de chacun) ou des actes qui disent « âgé de … ans ».'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Âges arrondis dans mes sources')}};
    }

    /* ═════════ 🤝 Filiations particulières ═════════ */
    const FIL = () => ({adopte: ['Adoption', '#6a4c93'], accueil: ['Accueil (enfant élevé dans le foyer)', '#1982c4'], reconnu: ['Reconnaissance', '#2e7d4f'], legitime: ['Légitimation', '#8ac926'],
        trouve: ['Enfant trouvé ou confié', '#e0a526'], horsmariage: ['Naissance hors mariage', '#ff924c'], jumeaux: ['Jumeaux', '#c0587e'], multiple: ['Naissance multiple (3 et plus)', '#a61e1e']});
    function filiations(spec, W, fs) {
        const KF = FIL(), rows = rowsOf(spec, 'rows', 600).map(r => ({n: str(r.name, 60), g: Math.round(num(r.gen)), k: str(r.kind, 20), y: yOf(r.year), note: str(r.note, 100)})).filter(r => r.n && KF[r.k]);
        if (!rows.length) return empty(W, fs, 'Ajoute les filiations : la personne, sa génération, la sorte (adoption, reconnaissance, légitimation, enfant trouvé, jumeaux…). Dans la base : événements « Adoption », « Reconnaissance », liens « adopté » des foyers, mentions des actes.');
        const gens = [...new Set(rows.map(r => (Number.isFinite(r.g) ? r.g : 999)))].sort((a, b) => (spec.o?.order === 'old' ? (b === 999 ? -1 : a === 999 ? 1 : b - a) : a - b)), cnt = {}; rows.forEach(r => { cnt[r.k] = (cnt[r.k] || 0) + 1; });
        let svg = '', y = 0; const ch = fs * 1.5, gap = fs * .3;
        gens.forEach((g, gi) => { const L = rows.filter(r => (Number.isFinite(r.g) ? r.g : 999) === g).sort((a, b) => Object.keys(KF).indexOf(a.k) - Object.keys(KF).indexOf(b.k));
            svg += T(0, y + fs * .7, g === 999 ? i18n('Génération inconnue') : g === 1 ? i18n('Génération 1 (la personne de départ)') : i18n('Génération {n}', {n: g}), {anchor: 'start', size: fs * .85, weight: 800}) + T(W, y + fs * .7, String(L.length), {anchor: 'end', size: fs * .75, fill: MUTED}); y += fs * 1.5;
            let x = 0;
            L.forEach((r, i) => { const [nm, c] = KF[r.k], t = `${r.n}${Number.isFinite(r.y) ? ' · ' + r.y : ''}`, w = Math.min(W, textW(t, fs * .7) + fs * 1.4);
                if (x > 0 && x + w > W) { x = 0; y += ch + gap; }
                svg += `<g data-n5-fil="${gi}-${i}" data-kind="${esc(r.k)}">${tip(`${r.n} — ${i18n(nm)}${r.note ? ' : ' + r.note : ''}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(ch)}" fill="${mix(c, '#ffffff', .7)}" stroke="${INK}" stroke-width="1"/><rect x="${r1(x)}" y="${r1(y)}" width="${r1(fs * .45)}" height="${r1(ch)}" fill="${c}"/>`
                    + T(x + fs * .75, y + ch / 2, cut(t, w - fs * 1, fs * .7), {anchor: 'start', size: fs * .7}) + '</g>'; x += w + gap; });
            y += ch + fs * .9; });
        return {h: y, svg, legend: Object.entries(KF).filter(([k]) => cnt[k]).map(([k, [nm, c]]) => ({label: `${i18n(nm)} (${cnt[k]})`, color: c})),
            foot: [{k: 'note', text: i18n('Ce sont des faits d’état civil, notés avec respect : chaque histoire familiale est singulière.')}], desc: i18n('Filiations particulières : {n} personnes.', {n: rows.length})};
    }
    const sampleFil = () => ({o: {title: i18n('Filiations particulières (exemple inventé)')}, rows: [['Jean MAZAUD', 4, 'reconnu', 1812, ''], ['Jean MAZAUD', 4, 'legitime', 1815, ''], ['Marie DURAND', 4, 'trouve', 1820, ''], ['Pierre LACOMBE', 3, 'jumeaux', 1851, ''], ['Paul LACOMBE', 3, 'jumeaux', 1851, ''],
        ['Louise VALOMBRE', 3, 'horsmariage', 1856, ''], ['Antoine MAZAUD', 2, 'adopte', 1890, ''], ['Anne MAZAUD', 2, 'accueil', 1895, '']].map(([name, gen, kind, year, note]) => ({name, gen: String(gen), kind, year: String(year), note}))});
    async function filFrom(spec) {
        const D = await base(), gOf = genFn(D), r = await apiGet('n5filiation'), map = {'adopté': 'adopte', recueilli: 'accueil', reconnu: 'reconnu', 'légitimé': 'legitime', 'trouvé': 'trouve', naturel: 'horsmariage', jumeau: 'jumeaux'}, rows = [], seen = new Set();
        const add = (p, kind, year, note) => { if (!p || D.isLiving(p) || seen.has(p.id + kind)) return; seen.add(p.id + kind); const g = gOf(p); rows.push({name: D.nameOf(p), gen: Number.isFinite(g) ? String(g) : '', kind, year: Number.isFinite(year) ? String(year) : '', note: str(note, 100)}); };
        (r?.rows || []).forEach(x => add(D.byId.get(x.pid), map[x.kind] || '', Number.isFinite(x.year) ? x.year : D.byId.get(x.pid)?.by, x.text));
        // jumeaux et naissances multiples : mêmes parents, même date de naissance écrite (avec le jour)
        const tw = new Map(); D.people.forEach(p => { if (!(p.fa || p.mo) || !/\d{1,2}\s+\D+\s+\d{3,4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{3,4}/.test(p.bt || '')) return; const k = `${p.fa || 0}|${p.mo || 0}|${fold(p.bt)}`; if (!tw.has(k)) tw.set(k, []); tw.get(k).push(p); });
        tw.forEach(l => { if (l.length >= 2) l.forEach(p => add(p, l.length >= 3 ? 'multiple' : 'jumeaux', p.by, p.bt)); });
        if (!rows.filter(x => x.kind).length) throw new Error(i18n('Aucune filiation particulière trouvée : ajoute les événements « Adoption » ou « Reconnaissance », le lien « adopté » dans le foyer, ou les dates de naissance complètes des jumeaux.'));
        return {...spec, rows: rows.filter(x => x.kind), o: {...(spec.o || {}), title: i18n('Filiations particulières de ma famille')}};
    }

    /* ═════════ 🏡 Histoire d'une maison ═════════ */
    function househist(spec, W, fs) {
        const o = spec.o || {}, want = fold(o.addr), c0 = color(o.color, '#9c755f');
        const rows = rowsOf(spec, 'rows', 3000).map(r => ({ad: str(r.address, 100), y: yOf(r.year), h: str(r.household, 60), n: n0(r.members, 0), k: r.kind === 'resi' ? 'resi' : 'census'})).filter(r => r.ad && r.h && Number.isFinite(r.y) && (!want || fold(r.ad).includes(want)));
        if (!rows.length) return empty(W, fs, want ? 'Aucune ligne pour cette adresse.' : 'Ajoute les habitants : l’adresse, l’année (recensement ou résidence), le ménage (le chef de ménage), le nombre de personnes.');
        const by = new Map(); rows.forEach(r => { const k = fold(r.ad); if (!by.has(k)) by.set(k, {ad: r.ad, l: []}); by.get(k).l.push(r); });
        const adds = [...by.values()].sort((a, b) => b.l.length - a.l.length).slice(0, 4); let svg = '', y = 0, nh = 0;
        adds.forEach((A0, ai) => { const ys = A0.l.map(r => r.y), a = Math.min(...ys) - 2, b = Math.max(...ys) + 3, L = fs * .3, Wp = W - fs * .6, x = v => L + (v - a) / Math.max(1, b - a) * Wp;
            svg += T(0, y + fs * .7, cut(`🏡 ${A0.ad}`, W, fs * .95), {anchor: 'start', size: fs * .95, weight: 800}); y += fs * 1.5; const t0 = y;
            const hs = new Map(); A0.l.forEach(r => { const k = fold(r.h); if (!hs.has(k)) hs.set(k, {h: r.h, l: []}); hs.get(k).l.push(r); });
            const H = [...hs.values()].map(h => ({...h, a: Math.min(...h.l.map(r => r.y)), b: Math.max(...h.l.map(r => r.y))})).sort((p, q) => p.a - q.a || p.b - q.b).slice(0, 14), bh = fs * 1.5;
            [...new Set(A0.l.filter(r => r.k === 'census').map(r => r.y))].forEach(cy => { svg += `<line x1="${r1(x(cy))}" y1="${r1(t0)}" x2="${r1(x(cy))}" y2="${r1(t0 + H.length * (bh + fs * .35))}" stroke="${LINE}" stroke-dasharray="3 3"/>`; });
            H.forEach((h, i) => { const c = pick(spec, i, i === 0 && o.color ? c0 : ''), x1 = x(h.a), x2 = Math.max(x(h.b), x1 + fs * 2.2), by0 = y + i * (bh + fs * .35); nh++;
                svg += `<g data-n5-house="${ai}-${i}">${tip(`${h.h} : ${h.a}${h.b > h.a ? '–' + h.b : ''}`)}<rect x="${r1(x1)}" y="${r1(by0)}" width="${r1(Math.min(x2, L + Wp) - x1)}" height="${r1(bh)}" fill="${mix(c, '#ffffff', .55)}" stroke="${INK}" stroke-width="1"/>`;
                h.l.forEach(r => { svg += r.k === 'resi' ? T(x(r.y), by0 + bh / 2, '◆', {size: fs * .8, fill: c}) : `<circle cx="${r1(x(r.y))}" cy="${r1(by0 + bh / 2)}" r="${r1(fs * .3)}" fill="${c}" stroke="${INK}" stroke-width=".6"/>`; });
                const lab = cut(`${h.h}${h.l.some(r => r.n) ? ' · ' + i18n('{n} pers.', {n: Math.max(...h.l.map(r => r.n))}) : ''}`, Math.max(W - x1 - fs, fs * 3), fs * .68), tx = x1 + textW(lab, fs * .68) + fs > W ? W - fs * .2 : x1 + fs * .9;
                svg += T(tx, by0 + bh / 2, lab, {anchor: tx === x1 + fs * .9 ? 'start' : 'end', size: fs * .68, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2"'}) + '</g>'; });
            y += H.length * (bh + fs * .35) + fs * .2; svg += yearAxis(a, b, x, y, fs, W < 500 ? 4 : 8); y += fs * 2.2; });
        return {h: y, svg, legend: [{label: i18n('● recensement'), color: INK}, {label: i18n('◆ résidence notée'), color: INK}], desc: i18n('Histoire d’une maison : {a} adresses, {n} ménages.', {a: adds.length, n: nh})};
    }
    const sampleHouseH = () => { const A0 = 'Murat, 4 rue du Bourg', rows = [];
        [[1836, 'Antoine MAZAUD', 5], [1841, 'Antoine MAZAUD', 6], [1846, 'Antoine MAZAUD', 6], [1851, 'Jean MAZAUD', 4], [1856, 'Jean MAZAUD', 6], [1861, 'Jean MAZAUD', 7], [1866, 'Pierre DURAND', 3], [1872, 'Pierre DURAND', 4], [1876, 'Pierre DURAND', 5], [1881, 'Louise VALOMBRE', 2]]
            .forEach(([y, h, n]) => rows.push({address: A0, year: String(y), household: h, members: String(n), kind: 'census'}));
        [[1858, 'Jean MAZAUD'], [1868, 'Pierre DURAND']].forEach(([y, h]) => rows.push({address: A0, year: String(y), household: h, members: '', kind: 'resi'}));
        return {o: {title: i18n('Histoire d’une maison (exemple inventé)')}, rows}; };
    const adKey = (ad, pl) => [ad, pl].filter(Boolean).join(', ');
    async function houseFromN5(spec, key) {
        const r = await apiGet('n5census'), D = key === 'tree' ? await base() : null, ids = D ? new Set([...sosaOf(D, rootOf(D), 8).values()].map(p => p.id)) : null, rows = [];
        (r?.census || []).forEach(c => { if (!c.address || !c.members.length) return; rows.push({address: adKey(c.address, c.place), year: String(c.year), household: c.members[0].name, members: String(c.members.length), kind: 'census', _ids: c.members.map(m => m.pid)}); });
        (r?.resi || []).forEach(e => rows.push({address: adKey(e.address, e.place), year: String(e.year), household: e.name, members: '', kind: 'resi', _ids: [e.pid]}));
        const by = new Map(); rows.forEach(x => { const k = fold(x.address); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
        let keys = [...by.keys()]; if (ids) keys = keys.filter(k => by.get(k).some(x => x._ids.some(i => ids.has(i))));
        keys = keys.sort((a, b) => new Set(by.get(b).map(x => x.year)).size - new Set(by.get(a).map(x => x.year)).size).slice(0, 6);
        const out = keys.flatMap(k => by.get(k)).map(({_ids, ...x}) => x);
        if (!out.length) throw new Error(i18n(ids ? 'Aucune adresse où ont vécu la personne de départ ou ses ancêtres : ajoute l’adresse des recensements ou des événements « Résidence ».' : 'Aucune adresse dans ta base : ajoute l’adresse des recensements (onglet Recensements) ou des événements « Résidence ».'));
        return {...spec, rows: out, o: {...(spec.o || {}), addr: '', title: i18n('Histoire d’une maison')}};
    }

    /* ═════════ 🏘 Les voisins ═════════ */
    function neighbours(spec, W, fs) {
        const o = spec.o || {}, span = clamp(Math.round(n0(o.span, 2)), 1, 3);
        const rows = rowsOf(spec, 'rows', 3000).map(r => ({y: yOf(r.year), pl: str(r.place, 80), ord: num(r.order), h: str(r.household, 60), f: r.focus === true || /^(1|oui|yes|true|x)$/i.test(String(r.focus ?? ''))})).filter(r => Number.isFinite(r.y) && Number.isFinite(r.ord) && r.h);
        const years = [...new Set(rows.filter(r => r.f).map(r => r.y))].sort((a, b) => a - b).slice(0, 10);
        if (!years.length) return empty(W, fs, 'Ajoute les ménages de chaque recensement dans l’ordre de la liste (année, lieu, rang, chef de ménage) et coche le ménage suivi.');
        const strips = years.map(y => { const f = rows.find(r => r.f && r.y === y), L = []; for (let d = -span; d <= span; d++) L.push(d === 0 ? f : rows.find(r => r.y === y && r.pl === f.pl && r.ord === f.ord + d) || null); return {y, f, L}; });
        const seen = new Map(); strips.forEach(s => s.L.forEach((r, i) => { if (r && i !== span) { const k = fold(r.h); seen.set(k, (seen.get(k) || 0) + 1); } }));
        const cols = 2 * span + 1, bw = (W - fs * .2 * (cols - 1)) / cols, bh = fs * 2.2, sh = bh + fs * 2.3, cF = color(o.color, '#d9480f'); let svg = '', links = '', y = 0; const pos = new Map(), keep = [...seen.entries()].filter(([, n]) => n >= 2).map(([k]) => k);
        strips.forEach((s, si) => { svg += T(0, y + fs * .6, `${s.y}${s.f.pl ? ' · ' + s.f.pl : ''}`, {anchor: 'start', size: fs * .8, weight: 800}); const by0 = y + fs * 1.3;
            s.L.forEach((r, i) => { const x = i * (bw + fs * .2); if (!r) { svg += `<rect x="${r1(x)}" y="${r1(by0)}" width="${r1(bw)}" height="${r1(bh)}" fill="none" stroke="${LINE}" stroke-dasharray="3 3"/>`; return; }
                const k = fold(r.h), ki = keep.indexOf(k), c = i === span ? cF : ki >= 0 ? pick(spec, ki, '') : '#e9ebee', d = i - span;
                if (i !== span) { if (pos.has(k)) { const p = pos.get(k); links += `<line x1="${r1(p[0])}" y1="${r1(p[1])}" x2="${r1(x + bw / 2)}" y2="${r1(by0)}" stroke="${ki >= 0 ? pick(spec, ki, '') : LINE}" stroke-width="2" stroke-opacity=".7"/>`; } pos.set(k, [x + bw / 2, by0 + bh]); }
                svg += `<g data-n5-nb="${si}-${d}"${ki >= 0 ? ' data-n5-again="1"' : ''}>${tip(`${s.y} — ${r.h}${d ? ' (' + (d > 0 ? '+' : '') + d + ')' : ''}`)}<rect x="${r1(x)}" y="${r1(by0)}" width="${r1(bw)}" height="${r1(bh)}" fill="${i === span ? c : mix(c, '#ffffff', ki >= 0 ? .35 : 0)}" stroke="${INK}" stroke-width="${i === span ? 2 : 1}"/>`
                    + wrap(r.h, bw - fs * .4, fs * .66, 2).map((l, j, a) => T(x + bw / 2, by0 + bh / 2 + (j - (a.length - 1) / 2) * fs * .75, l, {size: fs * .66, weight: i === span ? 800 : 400, fill: i === span ? contrast(c) : INK})).join('') + '</g>'; });
            y += sh; });
        return {h: y, svg: links + svg, legend: [{label: i18n('Le ménage suivi'), color: cF}, ...keep.slice(0, 6).map((k, i) => ({label: i18n('Voisin plusieurs fois : {n}', {n: rows.find(r => fold(r.h) === k)?.h || k}), color: pick(spec, i, '')}))],
            foot: [{k: 'note', text: i18n('Voisins = ménages écrits juste avant ou juste après dans la liste du même recensement (même lieu).')}], desc: i18n('Les voisins : {y} recensements, {n} voisins revus.', {y: years.length, n: keep.length})};
    }
    const sampleNb = () => { const rows = [], add = (y, list, f) => list.forEach((h, i) => rows.push({year: String(y), place: 'Murat', order: String(i + 1), household: h, focus: i === f ? '1' : ''}));
        add(1856, ['Pierre DURAND', 'Jacques LACOMBE', 'Jean MAZAUD', 'François VALOMBRE', 'Louis DURAND'], 2);
        add(1861, ['Jacques LACOMBE', 'Pierre DURAND', 'Jean MAZAUD', 'François VALOMBRE', 'Marie LACOMBE'], 2);
        add(1866, ['Antoine DURAND', 'Pierre DURAND', 'Jean MAZAUD', 'Joseph VALOMBRE', 'Marie LACOMBE'], 2);
        return {o: {title: i18n('Les voisins, recensement après recensement (exemple inventé)')}, rows}; };
    async function nbFrom(spec) {
        const D = await base(), r = await apiGet('n5census'), anc = sosaOf(D, rootOf(D), 8), ids = new Map([...anc.entries()].map(([s, p]) => [p.id, s])), C0 = r?.census || [];
        if (!C0.length) throw new Error(i18n('Aucun recensement dans ta base (onglet Recensements) : ajoute-les, dans l’ordre de la liste, pour voir les voisins.'));
        const cnt = new Map(); C0.forEach(c => c.members.forEach(m => { if (ids.has(m.pid)) cnt.set(m.pid, (cnt.get(m.pid) || 0) + 1); }));
        const who = [...cnt.entries()].sort((a, b) => b[1] - a[1] || ids.get(a[0]) - ids.get(b[0]))[0]?.[0];
        if (!who) throw new Error(i18n('Ni la personne de départ ni ses ancêtres ne figurent dans un recensement de ta base.'));
        const grp = new Map(); C0.forEach(c => { const k = c.year + '|' + fold(c.place); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(c); });
        const rows = [];
        grp.forEach(l => { const i = l.findIndex(c => c.members.some(m => m.pid === who)); if (i < 0) return;
            l.forEach((c, j) => { if (Math.abs(j - i) > 3 || !c.members.length) return; rows.push({year: String(c.year), place: c.place, order: String(j + 1), household: c.members[0].name, focus: j === i ? '1' : ''}); }); });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les voisins de {name}', {name: D.nameOf(D.byId.get(who))})}};
    }

    /* ═════════ 🎖 Parcours militaire en frise ═════════ */
    const MIL = () => ({incorporation: ['▲', '#2f6db5', i18n('Incorporation')], campagne: ['⚑', '#6a4c93', i18n('Campagne')], blessure: ['✚', '#c0392b', i18n('Blessure')], prisonnier: ['■', '#7f6a5a', i18n('Captivité')],
        decoration: ['★', '#d4a017', i18n('Décoration')], liberation: ['●', '#2e7d4f', i18n('Libération')], mpf: ['✝', INK, i18n('Mort pour la France')], other: ['◆', '#5f6670', i18n('Service')]});
    const milKind = (tag, t) => { t = fold(t); return tag === 'MIIN' || /incorpor|conscri|matricul|recrut|engag|appel|revision/.test(t) ? 'incorporation' : /mort pour la france|tue a l.ennemi/.test(t) ? 'mpf' : /bless/.test(t) ? 'blessure' : tag === 'MIAW' || /decor|medaille|croix|legion|citation/.test(t) ? 'decoration'
        : tag === 'MIDE' || /liber|demobil|reform|conge|rendu a la vie/.test(t) ? 'liberation' : /prisonn|captiv/.test(t) ? 'prisonnier' : /campagne|bataille|combat|front|siege|armee d/.test(t) ? 'campagne' : 'other'; };
    function milirun(spec, W, fs) {
        const KM = MIL(), m = new Map();
        rowsOf(spec, 'rows', 600).forEach(r => { const who = str(r.who, 60), y = yOf(r.date); if (!who || !Number.isFinite(y)) return; if (!m.has(who)) m.set(who, []); m.get(who).push({y, kind: KM[r.kind] ? r.kind : 'other', label: str(r.label, 80)}); });
        if (!m.size) return empty(W, fs, 'Ajoute le parcours de chaque soldat : qui, l’année, ce qui s’est passé (incorporation, campagne, blessure, décoration, libération). Dans la base : événements « Service militaire », « Incorporation », « Récompense militaire », « Libération du service ».');
        const people = [...m.entries()].slice(0, clamp(Math.round(n0(spec.o?.max, 12)), 1, 20)).map(([who, ev]) => ({who, ev: ev.sort((a, b) => a.y - b.y)})), L = lanes(people, KM, W, fs);
        return {h: L.h, svg: L.svg, legend: kindLegend(KM), foot: [{k: 'note', text: i18n('Complète la carte « Les soldats sur la carte » : ici, le temps ; là-bas, les lieux.')}], desc: i18n('Parcours militaires : {n} soldats.', {n: people.length})};
    }
    const sampleMil = () => ({o: {title: i18n('Parcours militaires (exemple inventé)')}, rows: [['Pierre MAZAUD', 1853, 'incorporation', '6e régiment de ligne'], ['Pierre MAZAUD', 1854, 'campagne', 'Crimée'], ['Pierre MAZAUD', 1855, 'blessure', 'Sébastopol'], ['Pierre MAZAUD', 1856, 'decoration', 'médaille de Crimée'], ['Pierre MAZAUD', 1860, 'liberation', ''],
        ['Antoine DURAND', 1912, 'incorporation', '139e régiment d’infanterie'], ['Antoine DURAND', 1914, 'campagne', 'contre l’Allemagne'], ['Antoine DURAND', 1916, 'blessure', 'Verdun'], ['Antoine DURAND', 1917, 'decoration', 'croix de guerre'], ['Antoine DURAND', 1919, 'liberation', '']]
        .map(([who, d, kind, label]) => ({who, date: String(d), kind, label}))});
    async function milFrom(spec, key) {
        const D = key === 'tree' ? await base() : null, ids = D ? new Set([...sosaOf(D, rootOf(D), 10).values()].map(p => p.id)) : null, r = await apiGet('n5events', {theme: 'mili'});
        const rows = (r?.rows || []).filter(e => Number.isFinite(e.year) && (!ids || ids.has(e.pid))).map(e => ({who: e.name, date: e.date && yOf(e.date) === e.year ? e.date : String(e.year), kind: milKind(e.tag, `${e.label} ${e.title} ${e.text}`), label: str(e.title || e.text || e.place || (e.from === 'event' ? '' : e.label), 80)}));
        if (!rows.length) throw new Error(i18n('Aucun événement militaire daté dans ta base : ajoute « Service militaire », « Incorporation militaire », « Récompense militaire » ou le dossier militaire de la fiche, avec l’année.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les parcours militaires de la famille')}};
    }

    /* ═════════ 🎓 Écoles et diplômes par génération ═════════ */
    const EDU = () => ({ecole: ['✎', '#2f6db5', i18n('École')], apprentissage: ['⚒', '#9c755f', i18n('Apprentissage')], diplome: ['🎓', '#d4a017', i18n('Diplôme')], formation: ['◆', '#6a4c93', i18n('Formation')]});
    const eduKind = (tag, t) => { t = fold(t); return tag === 'GRAD' || /diplom|certificat|brevet|baccal|licence|doctorat|agregation/.test(t) ? 'diplome' : tag === 'APPR' || /apprenti/.test(t) ? 'apprentissage' : /ecole|lycee|college|pension|scolar|instituteur/.test(t) ? 'ecole' : 'formation'; };
    function schooling(spec, W, fs) {
        const KE = EDU(), rows = rowsOf(spec, 'rows', 600).map(r => ({who: str(r.who, 60), g: Math.round(num(r.gen)), y: yOf(r.year), k: KE[r.kind] ? r.kind : 'formation', l: str(r.label, 80)})).filter(r => r.who);
        if (!rows.length) return empty(W, fs, 'Ajoute les écoles et les diplômes : qui, sa génération, l’année, la sorte (école, apprentissage, diplôme, formation). Dans la base : événements « Formation », « Diplôme », « Apprentissage ».');
        const gens = [...new Set(rows.map(r => (Number.isFinite(r.g) ? r.g : 999)))].sort((a, b) => (spec.o?.order === 'young' ? a - b : b === 999 ? -1 : a === 999 ? 1 : b - a)); let svg = '', y = 0; const ch = fs * 1.5, gap = fs * .3, bw = Math.min(W * .3, fs * 10);
        gens.forEach((g, gi) => { const L = rows.filter(r => (Number.isFinite(r.g) ? r.g : 999) === g).sort((a, b) => (a.y || 0) - (b.y || 0)), cnt = {}; L.forEach(r => { cnt[r.k] = (cnt[r.k] || 0) + 1; });
            svg += T(0, y + fs * .7, g === 999 ? i18n('Génération inconnue') : g === 1 ? i18n('Génération 1 (la personne de départ)') : i18n('Génération {n}', {n: g}), {anchor: 'start', size: fs * .85, weight: 800});
            let bx = W - bw; Object.keys(KE).forEach(k => { if (!cnt[k]) return; const w = bw * cnt[k] / L.length; svg += `<rect x="${r1(bx)}" y="${r1(y + fs * .2)}" width="${r1(w)}" height="${r1(fs)}" fill="${KE[k][1]}" stroke="${INK}" stroke-width=".6"><title>${esc(`${KE[k][2]} : ${cnt[k]}`)}</title></rect>`; bx += w; });
            y += fs * 1.6; let x = 0;
            L.forEach((r, i) => { const [gl, c] = KE[r.k], t = `${gl} ${r.who}${r.l ? ' — ' + r.l : ''}${Number.isFinite(r.y) ? ' (' + r.y + ')' : ''}`, w = Math.min(W, textW(t, fs * .7) + fs);
                if (x > 0 && x + w > W) { x = 0; y += ch + gap; }
                svg += `<g data-n5-edu="${gi}-${i}" data-kind="${r.k}">${tip(t)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(ch)}" fill="${mix(c, '#ffffff', .72)}" stroke="${INK}"/>${T(x + fs * .5, y + ch / 2, cut(t, w - fs * .6, fs * .7), {anchor: 'start', size: fs * .7})}</g>`; x += w + gap; });
            y += ch + fs * .9; });
        return {h: y, svg, legend: kindLegend(KE), desc: i18n('Écoles et diplômes : {n} lignes sur {g} générations.', {n: rows.length, g: gens.length})};
    }
    const sampleEdu = () => ({o: {title: i18n('Écoles et diplômes par génération (exemple inventé)')}, rows: [['Jean MAZAUD', 4, 1840, 'apprentissage', 'forgeron'], ['Marie LACOMBE', 4, 1852, 'ecole', 'école des sœurs'], ['Pierre MAZAUD', 3, 1874, 'diplome', 'certificat d’études'], ['Anne DURAND', 3, 1880, 'ecole', 'école communale'],
        ['Louis MAZAUD', 2, 1902, 'diplome', 'certificat d’études'], ['Louise VALOMBRE', 2, 1910, 'diplome', 'brevet élémentaire'], ['Antoine MAZAUD', 1, 1931, 'formation', 'école normale'], ['Antoine MAZAUD', 1, 1934, 'diplome', 'brevet supérieur']]
        .map(([who, gen, year, kind, label]) => ({who, gen: String(gen), year: String(year), kind, label}))});
    async function eduFrom(spec) {
        const D = await base(), gOf = genFn(D), r = await apiGet('n5events', {theme: 'educ'});
        const rows = (r?.rows || []).map(e => { const g = gOf(D.byId.get(e.pid)); return {who: e.name, gen: Number.isFinite(g) ? String(g) : '', year: Number.isFinite(e.year) ? String(e.year) : '', kind: eduKind(e.tag, `${e.label} ${e.title} ${e.text}`), label: str(e.title || e.text || e.place || e.label, 80)}; });
        if (!rows.length) throw new Error(i18n('Aucune école ni aucun diplôme dans ta base : ajoute les événements « Formation », « Diplôme » ou « Apprentissage ».'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Écoles et diplômes de la famille')}};
    }

    /* ═════════ 🚢 Les départs à l'étranger en frise ═════════ */
    const EMI = () => ({depart: ['⬈', '#2f6db5', i18n('Départ')], arrivee: ['⬊', '#2e7d4f', i18n('Arrivée')], retour: ['↩', '#d9480f', SENS('Retour', 'return')], naturalisation: ['⚐', '#6a4c93', i18n('Naturalisation')], other: ['◆', '#5f6670', i18n('Autre étape')]});
    const emiKind = (tag, t) => { t = fold(t); return tag === 'NATU' || /naturalis/.test(t) ? 'naturalisation' : /retour/.test(t) ? 'retour' : tag === 'IMMI' || /immigr|arriv|debarqu/.test(t) ? 'arrivee' : tag === 'EMIG' || /emigr|depart|embarqu|passeport/.test(t) ? 'depart' : 'other'; };
    const PORT_RX = /(?:[Pp]ort (?:de |du |d['’])|[Ee]mbarqu\p{L}*\s+(?:à|au|a|de|du)\s+)([A-ZÉÈ][\p{L}'’ -]{1,30}?)(?=[,.;)]|\s+(?:sur|à bord|le|la|pour|vers|en)\b|$)/u, SHIP_RX = /(?:[Nn]avire|[Bb]ateau|[Pp]aquebot|[Vv]apeur|trois-mâts|[Vv]oilier|[Àà] bord (?:du|de la|de l['’]|de))\s+(?:«\s*)?([A-ZÉÈ][\p{L}'’ -]{1,30}?)(?=\s*»|[,.;)]|\s+(?:pour|vers|à|au|le|en)\b|$)/u;
    function emigrun(spec, W, fs) {
        const KE = EMI(), m = new Map(), dep = new Map();
        rowsOf(spec, 'rows', 600).forEach(r => { const who = str(r.who, 60), y = yOf(r.year); if (!who || !Number.isFinite(y)) return; const kind = KE[r.kind] ? r.kind : 'other'; if (!m.has(who)) m.set(who, []);
            const bits = [str(r.place, 60), str(r.port, 40) && i18n('port : {p}', {p: str(r.port, 40)}), str(r.ship, 40) && i18n('navire : {s}', {s: str(r.ship, 40)})].filter(Boolean);
            m.get(who).push({y, kind, label: bits.join(' · ')}); if (kind === 'depart') { const d = Math.floor(y / 10) * 10; dep.set(d, (dep.get(d) || 0) + 1); } });
        if (!m.size) return empty(W, fs, 'Ajoute les départs : qui, l’année, l’étape (départ, arrivée, retour, naturalisation), le lieu, le port, le navire. Dans la base : événements « Émigration », « Immigration », « Naturalisation ».');
        const people = [...m.entries()].slice(0, clamp(Math.round(n0(spec.o?.max, 20)), 1, 30)).map(([who, ev]) => ({who, ev: ev.sort((a, b) => a.y - b.y)})), L = lanes(people, KE, W, fs); let svg = L.svg, y = L.h + fs * .4;
        if (dep.size && spec.o?.decades !== false) { const ds = [...dep.keys()].sort((a, b) => a - b), a = ds[0], b = ds.at(-1), n = (b - a) / 10 + 1, mx = Math.max(...dep.values()), bw = (W - fs) / n, hh = fs * 5;
            svg += T(0, y + fs * .5, i18n('Départs par décennie'), {anchor: 'start', size: fs * .85, weight: 800}); y += fs * 1.2;
            for (let i = 0; i < n; i++) { const d = a + i * 10, v = dep.get(d) || 0, h = v / mx * hh;
                svg += `<g data-n5-dec="${d}" data-n="${v}"><rect x="${r1(fs * .5 + i * bw + 1)}" y="${r1(y + hh - h)}" width="${r1(Math.max(1, bw - 2))}" height="${r1(Math.max(h, .5))}" fill="${KE.depart[1]}" stroke="${INK}" stroke-width=".6"/>`
                    + (v ? T(fs * .5 + (i + .5) * bw, y + hh - h - fs * .45, String(v), {size: fs * .62, weight: 700}) : '') + (bw > fs * 2 || i % Math.ceil(fs * 2.2 / bw) === 0 ? T(fs * .5 + (i + .5) * bw, y + hh + fs * .6, `${d}`, {size: fs * .58, fill: MUTED}) : '') + '</g>'; }
            y += hh + fs * 1.4; }
        return {h: y, svg, legend: kindLegend(KE), desc: i18n('Départs à l’étranger : {n} personnes.', {n: people.length})};
    }
    const sampleEmi = () => ({o: {title: i18n('Les départs à l’étranger (exemple inventé)')}, rows: [['Jean MAZAUD', 1857, 'depart', 'Barcelonnette', 'Le Havre', 'Ville de Paris'], ['Jean MAZAUD', 1857, 'arrivee', 'Veracruz', '', ''], ['Jean MAZAUD', 1882, 'retour', 'Barcelonnette', '', ''],
        ['Pierre LACOMBE', 1888, 'depart', 'Oloron', 'Bordeaux', 'Équateur'], ['Pierre LACOMBE', 1888, 'arrivee', 'Buenos Aires', '', ''], ['Pierre LACOMBE', 1901, 'naturalisation', 'Argentine', '', ''],
        ['Marie DURAND', 1912, 'depart', 'Aurillac', 'Le Havre', 'La Lorraine'], ['Marie DURAND', 1912, 'arrivee', 'New York', '', '']].map(([who, y, kind, place, port, ship]) => ({who, year: String(y), kind, place, port, ship}))});
    async function emiFrom(spec) {
        const r = await apiGet('n5events', {theme: 'emig'});
        const rows = (r?.rows || []).filter(e => Number.isFinite(e.year)).map(e => { const t = `${e.title} ${e.text}`; return {who: e.name, year: String(e.year), kind: emiKind(e.tag, `${e.label} ${t}`), place: e.place || e.address, port: t.match(PORT_RX)?.[1]?.trim() || '', ship: t.match(SHIP_RX)?.[1]?.trim() || ''}; });
        if (!rows.length) throw new Error(i18n('Aucun départ à l’étranger daté dans ta base : ajoute les événements « Émigration », « Immigration » ou « Naturalisation », avec l’année (le port et le navire dans la description).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les départs à l’étranger de la famille')}};
    }

    /* ═════════ ⚛ Tableau périodique de la famille ═════════ */
    const TRADES = () => [['terre', /cultiv|labour|agricul|fermier|journalier|vigner|berger|jardin|meunier|bouvier|metayer|propriet|paysan/, 'La terre', '#7a9a3a'], ['art', /forger|menuis|charpent|macon|tisser|tailleur|cordonn|sabot|boulang|tonnel|charron|artisan|couturi|ouvri|fileu|dentell/, 'L’artisanat', '#9c755f'],
        ['com', /march|negoc|commer|aubergi|cabaret|epici|boucher|hotel/, 'Le commerce', '#e0a526'], ['serv', /domest|servant|cuisin|valet|nourric|blanchiss|menagere/, 'Le service', '#c0587e'],
        ['etat', /soldat|militaire|gendarme|instit|cure|pretre|notaire|maire|douan|facteur|employe|fonction|garde/, 'L’État, l’Église, l’école', '#2f6db5'], ['autre', /./, 'Autre métier', '#8e8e93']];
    const symbolOf = (name, own) => { if (own) return own; const w = String(name || '').trim().split(/\s+/).filter(Boolean); if (!w.length || name === VIV()) return '?'; return (w[0][0].toUpperCase() + (w.length > 1 ? w.at(-1)[0].toLowerCase() : '')); };
    /** une case du tableau périodique (numéro, symbole, nom, petit texte) ; blank : une case vide en pointillés (aussi pour ⚛ periodicany, heritage-diagram-plus40a.js) */
    const periodicCell = (x, y, c, {attr = '', key = '', title = '', fill = '#ffffff', num: no = '', symbol = '', name = '', sub = '', blank = false} = {}) => {
        if (blank) return `<rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(c - 2)}" height="${r1(c - 2)}" fill="#ffffff" stroke="${LINE}" stroke-dasharray="3 2"/>` + T(x + c * .12, y + c * .16, no, {anchor: 'start', size: Math.max(5, c * .15), fill: LINE});
        return `<g${attr ? ` ${attr}="${esc(key)}"` : ''}>${tip(title)}<rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(c - 2)}" height="${r1(c - 2)}" fill="${fill}" stroke="${INK}" stroke-width="1.2"/>`
            + T(x + c * .1, y + c * .16, no, {anchor: 'start', size: Math.max(5, c * .15), weight: 700}) + T(x + c / 2, y + c * .46, symbol, {size: Math.max(8, c * .36), weight: 800})
            + T(x + c / 2, y + c * .7, cut(name, c - 4, Math.max(4.5, c * .12)), {size: Math.max(4.5, c * .12)}) + T(x + c / 2, y + c * .86, cut(sub, c - 4, Math.max(4.5, c * .12)), {size: Math.max(4.5, c * .12), fill: MUTED}) + '</g>';
    };
    function periodic(spec, W, fs) {
        const o = spec.o || {}, M = sosaRows(spec);
        if (M.size < 2) return empty(W, fs, 'Ajoute les ancêtres : le numéro Sosa (1 = la personne, 2 = son père, 3 = sa mère…), le nom, les dates (et le métier).');
        const G = Math.min(clamp(Math.round(n0(o.gens, 5)), 3, 6), genIdx(Math.max(...M.keys())) + 1), cols = W >= 640 ? 16 : 8, c = (W - 2) / cols, TR = TRADES(), byTrade = o.colorBy === 'trade';
        const colOf = s => { if (byTrade) { const t = fold(M.get(s)?.trade); if (!t) return '#f1f2f4'; return (TR.find(x => x[1].test(t)) || TR.at(-1))[3]; } return s === 1 ? '#fff6dc' : pick(spec, branchOf(s) - 4, ''); };
        const cellAt = (s, x, y) => { const r = M.get(s);
            return periodicCell(x, y, c, r ? {attr: 'data-n5-el', key: String(s), title: `${s}. ${r.name}${r.dates ? ' (' + r.dates + ')' : ''}${r.trade ? ' — ' + r.trade : ''}`, fill: mix(colOf(s), '#ffffff', byTrade ? .35 : .45), num: String(s), symbol: symbolOf(r.name, r.symbol), name: r.name, sub: r.dates} : {num: String(s), blank: true}); };
        let svg = '', y = 0, top = 0;
        for (let g = 1; g < G; g++) { const n = 2 ** g, s0 = n;
            if (n <= cols) { for (let i = 0; i < n; i++) { const col = i < n / 2 ? i : cols - n + i; svg += cellAt(s0 + i, col * c, y); } y += c; if (g === 1) top = y; continue; }
            y += c * .35; for (let i = 0; i < n; i++) { if (i && i % cols === 0) y += c; svg += cellAt(s0 + i, (i % cols) * c, y); } y += c; }
        // la case clé (la personne de départ) au milieu, comme la légende d'un tableau périodique
        const r1o = M.get(1), kw = c * 2, kx = W / 2 - kw / 2;
        if (r1o) svg += `<g data-n5-el="1">${tip(`1. ${r1o.name}`)}<rect x="${r1(kx)}" y="1" width="${r1(kw)}" height="${r1(kw - 2)}" fill="#fff6dc" stroke="${INK}" stroke-width="2"/>` + T(kx + kw * .07, kw * .1, '1', {anchor: 'start', size: Math.max(6, kw * .09), weight: 700})
            + T(W / 2, kw * .42, symbolOf(r1o.name, r1o.symbol), {size: Math.max(10, kw * .3), weight: 800}) + T(W / 2, kw * .68, cut(r1o.name, kw - 6, Math.max(5, kw * .08)), {size: Math.max(5, kw * .08), weight: 700}) + T(W / 2, kw * .82, cut(r1o.dates, kw - 6, Math.max(5, kw * .075)), {size: Math.max(5, kw * .075), fill: MUTED}) + '</g>';
        y = Math.max(y, kw + c * .2);
        const legend = byTrade ? TR.map(t => ({label: i18n(t[2]), color: t[3]})) : [4, 5, 6, 7].map(b => ({label: i18n('Branche de {n}', {n: M.get(b)?.name || i18n('Grand-parent {n}', {n: b})}), color: pick(spec, b - 4, '')}));
        return {h: y + fs * .5, svg, legend, foot: [{k: 'note', text: i18n('Numéro = numéro Sosa · symbole = initiales du prénom et du nom.')}], desc: i18n('Tableau périodique : {n} ancêtres sur {g} générations.', {n: M.size, g: G}), top};
    }
    const samplePer = () => ({o: {title: i18n('Tableau périodique de la famille (exemple inventé)'), gens: 5}, rows: sampleAnc(5).map((r, i) => ({...r, trade: i18n(['cultivateur', 'forgeron', 'tisserand', 'marchand', 'servante', 'instituteur', 'meunier', 'journalier'][(i * 5) % 8])}))});
    const perFrom = async spec => { const {rows} = await ancRows(spec, clamp(Math.round(n0(spec.o?.gens, 5)), 3, 6), (p, liv) => ({trade: liv ? '' : str(p.occ, 60), symbol: liv ? '?' : ''})); return {...spec, rows, o: {...(spec.o || {}), title: i18n('Le tableau périodique de ma famille')}}; };

    /* ═════════ Le catalogue ═════════ */
    const SOSA_GRID = [{key: 'rows', label: 'Les ancêtres', cols: [C('sosa', 'Sosa', 'number'), C('name', 'Nom'), C('dates', 'Dates')]}];
    const NEW = {
        butterfly: {icon: '🦋', label: 'Arbre papillon (le père à gauche, la mère à droite)', group: 'Généalogie', render: butterfly, vector: true, noCrit: true, sample: sampleBf,
            help: 'La personne au centre ; la lignée de son père s’ouvre à gauche, celle de sa mère à droite, génération après génération, comme les ailes d’un papillon.',
            grids: SOSA_GRID, options: [C('gens', 'Générations', 'range', {min: 2, max: 7, def: 5}), C('patColor', 'Couleur de la lignée du père', 'color', {def: '#2f6db5'}), C('matColor', 'Couleur de la lignée de la mère', 'color', {def: '#b5452f'})]},
        htree: {icon: '⊞', label: 'Arbre en H (6 à 10 générations sur une page carrée)', group: 'Généalogie', render: htree, vector: true, noCrit: true, sample: sampleH,
            help: 'Un arbre compact en forme de H qui se répète : chaque ancêtre (numéro Sosa) est à un nœud, avec son nom et ses dates ; à 9 et 10 générations, les noms seuls. Tout tient sur une page carrée.',
            grids: SOSA_GRID, options: [C('gens', 'Générations', 'range', {min: 6, max: 10, def: 8}), C('labels', 'Textes', 'select', {choices: [['', 'Noms et dates (noms seuls à 9-10 générations)'], ['names', 'Noms seuls'], ['none', 'Aucun']]}), PALETTE_OPT]},
        warsage: {icon: '⚔', label: 'Mes ancêtres face aux guerres (en âge d’être mobilisé)', group: 'Frises', render: warsage, vector: true, noCrit: true, sample: sampleWars,
            help: 'Pour chaque guerre, les ancêtres qui avaient l’âge d’être mobilisés (18 à 45 ans, réglable), hommes et femmes distingués. Ce n’est pas une participation : ★ seulement si un service militaire est noté dans la base.',
            grids: [{key: 'wars', label: 'Les guerres', cols: [C('name', 'Guerre'), C('from', 'Début (année)', 'number'), C('to', 'Fin (année)', 'number')]},
                {key: 'rows', label: 'Les ancêtres', cols: [C('name', 'Nom'), C('sex', 'Homme ou femme', 'select', {choices: [['m', 'Homme'], ['f', 'Femme']]}), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number'), C('served', 'Service noté (années)')]}],
            options: [C('ageMin', 'Âge de', 'number', {def: 18}), C('ageMax', 'à', 'number', {def: 45}), C('women', 'Les femmes', 'select', {choices: [['', 'Les montrer'], ['hide', 'Les cacher']]}), C('colorM', 'Couleur des hommes', 'color', {def: '#2f6db5'}), C('colorF', 'Couleur des femmes', 'color', {def: '#c0587e'})]},
        vsaverage: {icon: '⚖', label: 'Mes ancêtres face à la moyenne (mariage, enfants, décès)', group: 'Vie et mort', render: vsaverage, vector: true, noCrit: true, sample: sampleAvg,
            help: 'L’âge au premier mariage, le nombre d’enfants et l’âge au décès de tes ancêtres, à côté de la moyenne de toute ta base à la même époque et, quand l’app en a un, du repère français sourcé (INED, INSEE).',
            grids: [{key: 'rows', label: 'Les comparaisons', cols: [C('measure', 'Mesure', 'select', {choices: MEASURES.map(m => [m[0], m[1]])}), C('period', 'Époque'), C('anc', 'Mes ancêtres', 'number'), C('nAnc', 'Combien', 'number'), C('base', 'Toute ma base', 'number'), C('nBase', 'Combien (base)', 'number'),
                C('frLo', 'France ≈ de', 'number'), C('frHi', 'France ≈ à', 'number'), C('frLabel', 'Époque du repère')]}, {key: 'sources', label: 'Les sources', cols: [C('label', 'Source'), C('url', 'Lien')]}],
            options: [C('ancColor', 'Couleur de mes ancêtres', 'color', {def: '#d9480f'}), C('baseColor', 'Couleur de ma base', 'color', {def: '#6b7280'}), C('frColor', 'Couleur du repère français', 'color', {def: '#2a6fdb'})]},
        heaping: {icon: '⁰⁵', label: 'Âges arrondis (finissant par 0 ou 5, indice de Whipple)', group: 'Ma recherche', render: heaping, vector: true, noCrit: true, sample: sampleHeap,
            help: 'Dans les actes et les recensements, beaucoup d’âges étaient donnés « à peu près » : 40, 45, 50 ans. La part des âges finissant par 0 ou 5 et l’indice de Whipple, par époque ou par source, et les personnes dont l’âge écrit est sans doute approximatif.',
            grids: [{key: 'rows', label: 'Les âges écrits', cols: [C('name', 'Nom'), C('year', 'Année'), C('age', 'Âge écrit', 'number'), C('src', 'Source (recensement, mariage…)')]}],
            options: [C('by', 'Regrouper', 'select', {choices: [['', 'Par époque'], ['src', 'Par source']]}), C('maxPeople', 'Personnes signalées au plus', 'range', {min: 0, max: 40, def: 12})]},
        filiations: {icon: '🤝', label: 'Filiations particulières (adoption, reconnaissance, jumeaux…)', group: 'Couples et familles', render: filiations, vector: true, noCrit: true, sample: sampleFil,
            help: 'Les enfants adoptés, accueillis, reconnus, légitimés, trouvés ou confiés, les naissances hors mariage, les jumeaux et naissances multiples, génération par génération.',
            grids: [{key: 'rows', label: 'Les filiations', cols: [C('name', 'Nom'), C('gen', 'Génération', 'number'), C('kind', 'Sorte', 'select', {choices: Object.entries(FIL()).map(([k, v]) => [k, v[0]])}), C('year', 'Année'), C('note', 'Note')]}], options: [C('order', 'Ordre des générations', 'select', {choices: [['', 'De la personne de départ vers les ancêtres'], ['old', 'Des ancêtres vers la personne de départ']]})]},
        househist: {icon: '🏡', label: 'Histoire d’une maison (qui a vécu à cette adresse)', group: 'Lieux', render: househist, vector: true, noCrit: true, sample: sampleHouseH,
            help: 'Une adresse, et tous ceux qui y ont vécu : une bande par ménage, recensement après recensement (●), avec les résidences notées (◆).',
            grids: [{key: 'rows', label: 'Les habitants', cols: [C('address', 'Adresse'), C('year', 'Année', 'number'), C('household', 'Ménage (chef de ménage)'), C('members', 'Personnes', 'number'), C('kind', 'Source', 'select', {choices: [['census', 'Recensement'], ['resi', 'Résidence']]})]}],
            options: [C('addr', 'Seulement l’adresse contenant'), C('color', 'Couleur', 'color', {def: '#9c755f'}), PALETTE_OPT]},
        neighbours: {icon: '🏘', label: 'Les voisins (au fil des recensements)', group: 'Lieux', render: neighbours, vector: true, noCrit: true, sample: sampleNb,
            help: 'Le ménage suivi au centre, ses voisins de liste juste avant et juste après, recensement après recensement : les voisins revus plusieurs fois gardent leur couleur et sont reliés.',
            grids: [{key: 'rows', label: 'Les ménages', cols: [C('year', 'Année', 'number'), C('place', 'Lieu'), C('order', 'Rang dans la liste', 'number'), C('household', 'Chef de ménage'), C('focus', 'Suivi (1)')]}],
            options: [C('span', 'Voisins de chaque côté', 'range', {min: 1, max: 3, def: 2}), C('color', 'Couleur du ménage suivi', 'color', {def: '#d9480f'}), PALETTE_OPT]},
        milirun: {icon: '🎖', label: 'Parcours militaire en frise (de l’incorporation à la libération)', group: 'Frises', render: milirun, vector: true, noCrit: true, sample: sampleMil,
            help: 'Pour chaque soldat, une ligne de temps : incorporation, campagnes, blessures, décorations, captivité, libération. Les événements militaires et le dossier militaire des fiches.',
            grids: [{key: 'rows', label: 'Les étapes', cols: [C('who', 'Qui'), C('date', 'Année'), C('kind', 'Étape', 'select', {choices: Object.entries(MIL()).map(([k, v]) => [k, v[2]])}), C('label', 'Détail')]}], options: [C('max', 'Soldats au plus', 'range', {min: 1, max: 20, def: 12})]},
        schooling: {icon: '🎓', label: 'Écoles et diplômes par génération', group: 'Ma recherche', render: schooling, vector: true, noCrit: true, sample: sampleEdu,
            help: 'Les écoles, apprentissages, formations et diplômes de la famille, rangés par génération, des plus anciens aux plus récents.',
            grids: [{key: 'rows', label: 'Les études', cols: [C('who', 'Qui'), C('gen', 'Génération', 'number'), C('year', 'Année'), C('kind', 'Sorte', 'select', {choices: Object.entries(EDU()).map(([k, v]) => [k, v[2]])}), C('label', 'Détail')]}], options: [C('order', 'Ordre des générations', 'select', {choices: [['', 'Des ancêtres vers la personne de départ'], ['young', 'De la personne de départ vers les ancêtres']]})]},
        emigrun: {icon: '🚢', label: 'Les départs à l’étranger en frise (départ, port, navire, retour)', group: 'Lieux', render: emigrun, vector: true, noCrit: true, sample: sampleEmi,
            help: 'Pour chaque personne partie à l’étranger, une ligne de temps : départ, port, navire, arrivée, retour ou naturalisation ; en dessous, les départs par décennie.',
            grids: [{key: 'rows', label: 'Les étapes', cols: [C('who', 'Qui'), C('year', 'Année'), C('kind', 'Étape', 'select', {choices: Object.entries(EMI()).map(([k, v]) => [k, v[2]])}), C('place', 'Lieu'), C('port', 'Port'), C('ship', 'Navire')]}], options: [C('max', 'Personnes au plus', 'range', {min: 1, max: 30, def: 20}), C('decades', 'Départs par décennie', 'check', {def: true})]},
        periodic: {icon: '⚛', label: 'Tableau périodique de la famille (une affiche)', group: 'Généalogie', render: periodic, vector: true, noCrit: true, sample: samplePer,
            help: 'Les ancêtres rangés comme les éléments d’un tableau périodique : une case par ancêtre, avec son numéro Sosa, un symbole fait de ses initiales, ses années ; couleur par branche ou par métier. À imprimer.',
            grids: [{key: 'rows', label: 'Les ancêtres', cols: [C('sosa', 'Sosa', 'number'), C('name', 'Nom'), C('dates', 'Dates'), C('trade', 'Métier'), C('symbol', 'Symbole (facultatif)')]}],
            options: [C('gens', 'Générations', 'range', {min: 3, max: 6, def: 5}), C('colorBy', 'Couleur', 'select', {choices: [['', 'Par branche (les 4 grands-parents)'], ['trade', 'Par métier']]}), PALETTE_OPT]},
    };
    const APPS = {
        butterfly: [['tree', '🌳 Les ancêtres de la personne de départ', bfFrom]],
        htree: [['tree', '🌳 Les ancêtres de la personne de départ', hFrom]],
        warsage: [['tree', '⚔ Mes ancêtres et les guerres de leur vivant', warsFrom]],
        vsaverage: [['tree', '⚖ Mes ancêtres, ma base et les repères français', avgFrom]],
        heaping: [['all', '⁰⁵ Les âges des recensements et des actes', heapFrom]],
        filiations: [['all', '🤝 Les filiations particulières de ma base', filFrom]],
        househist: [['top', '🏡 Les adresses les plus suivies de ma base', houseFromN5], ['tree', '🏡 Les adresses de mes ancêtres', houseFromN5]],
        neighbours: [['tree', '🏘 Les voisins de mes ancêtres aux recensements', nbFrom]],
        milirun: [['all', '🎖 Tous les soldats de ma base', milFrom], ['tree', '🎖 Les soldats parmi mes ancêtres', milFrom]],
        schooling: [['all', '🎓 Les écoles et diplômes de ma base', eduFrom]],
        emigrun: [['all', '🚢 Les départs à l’étranger de ma base', emiFrom]],
        periodic: [['tree', '🌳 Les ancêtres de la personne de départ', perFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => { kind.app = appOf(k, APPS[k] || []); if (!K[k]) K[k] = kind; });
    ext.diagramNouveaux5 = {KINDS: Object.keys(NEW), cell: periodicCell, whipple, milKind, emiKind, eduKind, symbolOf, branchOf, spans, PORT_RX, SHIP_RX};
})();
