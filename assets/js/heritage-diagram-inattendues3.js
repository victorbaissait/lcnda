/* LCNDA — 🏘️ Toute une rue, maison par maison (idées inattendues 3, maquette validée docs/design/idees-inattendues-3.html) :
 *  un diagramme des 📊 Graphiques : en colonnes les numéros de la rue, en lignes les années de recensement, dans chaque case le ménage
 *  (chef de ménage, nombre de personnes) ; les ménages où vit un ancêtre de la personne de départ sont surlignés.
 *  « Partir des données » : api diagram_lot17&what=n5census (déjà utilisé par 🏡 Histoire d'une maison et 🏘 Les voisins) — sans fiche
 *  confidentielle, sans vivant nommé ; calcul de la grille : LCNDA_I3_CORE.streetGrid (app-inattendues3-core.js, testé dans Node).
 *  Rien ne part sur Internet. Essai : tests/test-inattendues-3.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP, CORE = () => window.LCNDA_I3_CORE;
    const {i18n, esc, num, n0, color, clamp, r1, cut, T, tip, rowsOf, str, C, empty, fold, contrast, mix, INK, MUTED, LINE, base, rootOf, sosaOf, appOf} = L17.H;
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const yes = v => v === true || /^(1|oui|yes|true|x|✓)$/i.test(String(v ?? '').trim());

    function streetgrid(spec, W, fs) {
        const o = spec.o || {}, C0 = CORE(); if (!C0) return empty(W, fs, 'Le calcul de la rue n’est pas chargé : recharge la page.');
        const rows = rowsOf(spec, 'rows', 4000).map(r => ({address: str(r.address, 120), year: str(r.year, 6), household: str(r.household, 60), members: num(r.members), anc: yes(r.anc)}));
        const G = C0.streetGrid(rows, str(o.street, 80));
        if (!G.numbers.length || !G.years.length) return empty(W, fs, 'Ajoute les ménages des recensements : adresse avec le numéro (« 4 rue du Bourg »), année, chef de ménage, nombre de personnes, et coche « ancêtre ».');
        const maxCols = clamp(Math.round(n0(o.maxCols, 14)), 3, 30), nums = G.numbers.slice(0, maxCols), cA = color(o.color, '#d9480f');
        const lw = fs * 3.4, cw = Math.max(fs * 3.2, (W - lw) / nums.length), ch = fs * 2.6, top = fs * 2.8;
        let svg = T(0, fs * .8, cut(`🏘️ ${G.street}`, W, fs), {anchor: 'start', size: fs, weight: 800}), nAnc = 0, nCells = 0;
        nums.forEach((n, i) => { svg += T(lw + i * cw + cw / 2, top - fs * .5, cut(n === '?' ? i18n('sans n°') : `n° ${n}`, cw - 4, fs * .7), {size: fs * .7, weight: 700}); });
        G.years.forEach((y, j) => {
            const y0 = top + j * ch;
            svg += T(lw - fs * .3, y0 + ch / 2, String(y), {anchor: 'end', size: fs * .75, weight: 700});
            nums.forEach((n, i) => {
                const list = G.cells[`${y}|${n}`] || [], x0 = lw + i * cw;
                if (!list.length) { svg += `<rect x="${r1(x0 + 1)}" y="${r1(y0 + 1)}" width="${r1(cw - 2)}" height="${r1(ch - 2)}" fill="none" stroke="${LINE}" stroke-dasharray="3 3"/>`; return; }
                nCells++;
                const anc = list.some(h => h.anc); if (anc) nAnc++;
                const fill = anc ? cA : '#ffffff', ink = anc ? contrast(cA) : INK, h0 = list[0];
                const lab = `${h0.household}${list.length > 1 ? ` +${list.length - 1}` : ''}`, sub = list.reduce((s, h) => s + (h.members || 0), 0);
                svg += `<g data-i3-street="${esc(`${y}|${n}`)}"${anc ? ' data-i3-anc="1"' : ''}>${tip(`${y} · n° ${n} — ${list.map(h => `${h.household}${h.members ? ' (' + h.members + ')' : ''}`).join(' ; ')}`)}`
                    + `<rect x="${r1(x0 + 1)}" y="${r1(y0 + 1)}" width="${r1(cw - 2)}" height="${r1(ch - 2)}" fill="${fill}" stroke="${INK}" stroke-width="${anc ? 2 : 1}"/>`
                    + T(x0 + cw / 2, y0 + ch * .4, cut(lab, cw - 6, fs * .62), {size: fs * .62, weight: anc ? 800 : 600, fill: ink})
                    + (sub ? T(x0 + cw / 2, y0 + ch * .75, i18n('{n} pers.', {n: sub}), {size: fs * .55, fill: anc ? ink : MUTED}) : '') + '</g>';
            });
        });
        const h = top + G.years.length * ch + fs * .5;
        const foot = G.numbers.length > nums.length ? [{k: 'note', text: i18n('{n} numéros de plus ne tiennent pas : augmente « Numéros au plus ».', {n: G.numbers.length - nums.length})}] : [];
        if (G.streets.length > 1) foot.push({k: 'note', text: i18n('Autres rues : {list}', {list: G.streets.filter(s => s[0] !== G.key).slice(0, 6).map(s => s[1]).join(', ')})});
        return {h, svg, legend: [{label: i18n('Un ancêtre vit dans ce ménage'), color: cA}, {label: i18n('Autre ménage'), color: '#ffffff'}], foot,
            desc: i18n('Toute une rue : {s}, {n} numéros, {y} recensements, {a} cases avec un ancêtre.', {s: G.street, n: nums.length, y: G.years.length, a: nAnc}), cells: nCells};
    }
    const sample = () => {
        const rows = [], add = (y, no, h, n, anc) => rows.push({address: `${no} rue du Bourg`, year: String(y), household: h, members: String(n), anc: anc ? '1' : ''});
        [[1836, [[2, 'Jacques LACOMBE', 4], [4, 'Antoine MAZAUD', 5, 1], [6, 'Louis DURAND', 3], [8, 'François VALOMBRE', 6]]],
            [1846, [[2, 'Jacques LACOMBE', 5], [4, 'Antoine MAZAUD', 6, 1], [6, 'Louis DURAND', 4], [8, 'François VALOMBRE', 5], [10, 'Marie LACOMBE', 2]]],
            [1856, [[2, 'Pierre DURAND', 3], [4, 'Jean MAZAUD', 6, 1], [6, 'Louis DURAND', 2], [8, 'Joseph VALOMBRE', 4], [10, 'Marie LACOMBE', 3]]],
            [1866, [[2, 'Pierre DURAND', 4], [4, 'Jean MAZAUD', 7, 1], [8, 'Joseph VALOMBRE', 5], [10, 'Jean MAZAUD fils', 3, 1]]]]
            .forEach(([y, l]) => l.forEach(([no, h, n, a]) => add(y, no, h, n, a)));
        return {o: {title: i18n('Toute une rue, maison par maison (exemple inventé)')}, rows};
    };
    /** depuis la base : les recensements avec une adresse ; « ancêtre » = un ancêtre (8 générations) de la personne de départ dans le ménage */
    async function fromBase(spec) {
        const D = await base(), r = await apiGet('n5census'), anc = new Set([...sosaOf(D, rootOf(D), 8).values()].map(p => p.id));
        const rows = (r?.census || []).filter(c => c.address && c.members?.length).map(c => ({address: c.address, year: String(c.year), household: c.members[0].name, members: String(c.members.length), anc: c.members.some(m => anc.has(m.pid)) ? '1' : ''}));
        if (!rows.length) throw new Error(i18n('Aucun recensement avec une adresse dans ta base : ajoute l’adresse (numéro et rue) aux recensements.'));
        const G = CORE()?.streetGrid(rows, spec.o?.street || '');
        const best = G?.streets.find(s => rows.some(x => x.anc && fold(CORE().address(x.address)?.key || '') === s[0])) || G?.streets[0];
        return {...spec, rows, o: {...(spec.o || {}), street: spec.o?.street || best?.[1] || '', title: i18n('Toute une rue, maison par maison')}};
    }
    const kind = {icon: '🏘️', label: 'Toute une rue, maison par maison (recensements)', group: 'Lieux', render: streetgrid, vector: true, noCrit: true, sample,
        multi: false, multiWhy: 'Une case = un ménage à une date : pas une série de chiffres à laquelle ajouter une autre donnée. Pour comparer deux rues, fais deux diagrammes, un par rue.',
        help: 'Une rue entière : en colonnes les numéros, en lignes les années de recensement, dans chaque case le ménage. Les ménages où vit un ancêtre sont surlignés : on voit la famille déménager de maison en maison, et les voisins rester.',
        grids: [{key: 'rows', label: 'Les ménages', cols: [C('address', 'Adresse (n° et rue)'), C('year', 'Année', 'number'), C('household', 'Chef de ménage'), C('members', 'Personnes', 'number'), C('anc', 'Ancêtre (1 = oui)')]}],
        options: [C('street', 'Rue (vide = la plus suivie)'), C('maxCols', 'Numéros au plus', 'range', {min: 3, max: 30, def: 14}), C('color', 'Couleur des ancêtres', 'color', {def: '#d9480f'})]};
    kind.app = appOf('streetgrid', [['tree', '🏘️ La rue la plus suivie, et mes ancêtres', fromBase]]);
    if (!K.streetgrid) K.streetgrid = kind;
    ext.diagramInattendues3 = {streetgrid};
})();
