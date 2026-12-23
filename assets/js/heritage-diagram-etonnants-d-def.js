/* LCNDA — 🧶 Diagrammes étonnants, lot d « Du papier et du fil » (maquette docs/design/diagrammes-etonnants.html) : le petit fichier.
 *  🪢 etcordes  — Les cordes à nœuds : une corde par personne, un nœud par enfant (ou dix ans, un déménagement, un acte), une couleur par branche ;
 *  🧣 etecharpe — L'écharpe de la famille : un rang par année, une laine par nombre de naissances, et le patron à tricoter ;
 *  🪡 etfrise   — La frise brodée d'une vie : des scènes au fil de laine sur une toile, avec leurs légendes ;
 *  🧾 calligram, habillage « portrait » — Le portrait en noms : les noms font l'ombre et la lumière d'un visage ;
 *  🧵 o.matiere — Les matières (néon, craie, papier découpé, plan d'architecte, gravure, feutre, broderie, aquarelle, bois, lin, tricot) :
 *                 une option commune à TOUS les diagrammes, rangée dans ⚙️ Personnaliser › « Les matières », appliquée au dessin fini (R.finish).
 * Ici : les noms, les aides, les tableaux, les réglages, les exemples (la galerie en a besoin tout de suite) et le moteur des matières.
 * Les dessins : heritage-diagram-etonnants-d.js (gros, chargé à la demande par ext.diagramTard, groupe « etonnants-d »).
 * Essai : tests/test-diagrammes-etonnants-d.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = ext.diagramRender, TD = ext.diagramTard; if (!R?.KINDS || !TD || ext.diagramEtonnantsD) return;
    const LOT = 'etonnants-d';
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const ADV = () => C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const advd = list => list.map(o => ({...o, when: s => !!s.o?.adv && (!o.when || o.when(s))}));
    const AVANCE = label => [{key: 'avance', label, min: 0, max: 1, step: .01, default: 1}];
    const WHY = 'Ce dessin raconte une seule famille à la fois : pour en comparer deux, fais deux diagrammes.';

    /* ═════════ 🧣 L'écharpe : les laines, les rangs, le patron (utilisés par le dessin et par l'onglet Personnaliser) ═════════ */
    const h17 = () => ext.diagramLot17.H, ABC = 'ABCDEFGH', clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const LAINES = {hiver: ['#e9edf2', '#9cc3dd', '#4d8fbd', '#24507f', '#b3262e'], foret: ['#efe6d0', '#c5cf9a', '#7f9f5c', '#3d6b45', '#c9742b'], rose: ['#f4ece6', '#e9c1bd', '#cf8488', '#94424f', '#3f3a55'], feu: ['#3a3f55', '#7d5a8c', '#d8615d', '#f2a14b', '#f9e2a0']};
    const QUOI = {'': ['births', 'aucune naissance', '1 naissance', '{n} naissances'], deces: ['deaths', 'aucun décès', '1 décès', '{n} décès'], mariages: ['marriages', 'aucun mariage', '1 mariage', '{n} mariages'], vie: ['alive', '', '', '{n} en vie'], temp: ['temp', '', '', '{n} °C']};
    /** les couleurs des laines : tirées de la palette, chacune remplaçable */
    function lainesOf(o) { const H = h17(), B = LAINES[o.laines] || LAINES.hiver, K = clamp(Math.round(H.num(o.nbLaines) || 5), 2, 8); return Array.from({length: K}, (_, i) => { const x = i * 4 / (K - 1), a = Math.min(3, Math.floor(x)); return H.color(o['laine' + ABC[i]], K === 5 ? B[i] : H.mix(B[a], B[a + 1], x - a)); }); }
    /** le tricot : une laine par année, les rangs, les mètres et les pelotes (estimés) ; null s'il n'y a pas assez d'années */
    function tricot(spec) {
        const H = h17(), o = spec.o || {}, Q = QUOI[o.quoi] || QUOI[''], cont = o.quoi === 'vie' || o.quoi === 'temp', m = new Map(); let lo = Infinity, hi = -Infinity;
        H.rowsOf(spec, 'rows', 3000).forEach(r => { const y = H.yearOf(r.year), v = H.num(r[Q[0]]); if (y === null || !Number.isInteger(y)) return; if (Number.isFinite(v)) { lo = Math.min(lo, y); hi = Math.max(hi, y); m.set(y, (cont ? 0 : m.get(y) || 0) + Math.max(cont ? -80 : 0, v)); } });
        if (!m.size) return null; const de = H.num(o.de), a0 = H.num(o.a); let a = Number.isFinite(de) ? clamp(Math.round(de), lo, hi) : lo, b = Number.isFinite(a0) ? clamp(Math.round(a0), lo, hi) : hi; if (b < a) [a, b] = [b, a]; if (b - a > 399) a = b - 399; if (b - a < 4) return null;
        const cols = lainesOf(o), K = cols.length, S = []; let trous = 0; for (let y = a; y <= b; y++) { if (m.has(y)) S.push(m.get(y)); else if (cont) { trous++; S.push(S.length ? S[S.length - 1] : m.get(lo)); } else S.push(0); }
        const n = v => H.fmt(v, o.quoi === 'temp' ? 1 : 0), w = v => i18n(Q[3], {n: v}); let lab, cl;
        if (cont) { const min = Math.min(...S), max = Math.max(...S), p = o.quoi === 'temp' ? Math.max(.1, (max - min) / K) : Math.max(1, Math.ceil((max - min + 1) / K)); cl = S.map(v => clamp(Math.floor((v - min) / p), 0, K - 1)); lab = cols.map((_, i) => w(o.quoi === 'temp' ? `${n(min + i * p)}–${n(min + (i + 1) * p)}` : p === 1 ? n(min + i) : `${n(min + i * p)}–${n(min + (i + 1) * p - 1)}`)); }
        else { const max = Math.max(...S); let p = 1; while (S.filter(v => v > Math.max(1, K - 2) * p).length > S.length * .35) p++; // la dernière laine : les années les plus pleines, un tiers au plus
            cl = S.map(v => clamp(Math.ceil(v / p), 0, K - 1)); lab = cols.map((_, i) => (i === 0 ? i18n(Q[1]) : i === K - 1 && max > i * p ? w(`${n((i - 1) * p + 1)}+`) : p === 1 ? (i === 1 ? i18n(Q[2]) : w(i)) : w(`${n((i - 1) * p + 1)}–${n(i * p)}`))); }
        const rp = [1, 2, 4].includes(H.num(o.rangs)) ? H.num(o.rangs) : 2, ms = clamp(Math.round(H.num(o.mailles) || 45), 24, 60) * (o.forme === 'couverture' ? 3 : 1), mousse = o.point === 'mousse', R = cl.length * rp, rg = mousse ? 36 : 24, N = cols.map(() => 0); cl.forEach(k => N[k]++);
        const met = N.map(x => x * rp * ms * .018 * 1.1), pel = met.map(x => x / 90); // 1,8 cm de fil par maille, 10 % de marge, 90 m par pelote de 50 g
        return {a, b, cl, lab, cols, rp, ms: Math.min(ms, 90), mailles: ms, mousse, R, rg, N, met, pel, L: R / rg * 10, l: ms / 18 * 10, tot: S.reduce((x, y) => x + y, 0), cont, trous, S};
    }
    const resume = (spec, D) => { const H = h17(), o = spec.o || {}, sum = cont => (cont ? '' : i18n((QUOI[o.quoi] || QUOI[''])[3], {n: H.fmt(D.tot, 0)}) + ', '); return sum(D.cont) + i18n('{r} rangs de {m} mailles : {l} cm sur {h} cm. Laine : environ {w} m, {p} pelotes à acheter (estimé : prends une pelote de plus).', {r: H.fmt(D.R, 0), m: D.mailles, l: Math.round(D.l), h: H.fmt(D.L, 0), w: H.fmt(D.met.reduce((a, b) => a + b, 0), 0), p: D.pel.reduce((a, b) => a + (b ? Math.ceil(b) : 0), 0)}); };
    /** le patron, une ligne par bande de couleur */
    function patron(spec) {
        const D = tricot(spec); if (!D) return ''; const p = [], w = i => ABC[i];
        p.push(i18n('Taille : {l} cm sur {h} cm, sans les franges (estimé : 18 mailles et {r} rangs = 10 cm).', {l: Math.round(D.l), h: Math.round(D.L), r: D.rg}), i18n('Il te faut : des aiguilles de 5 mm, de la laine de 90 m pour 50 g. {w} (estimé, avec 10 % de marge).', {w: D.pel.map((x, i) => (x ? i18n(Math.ceil(x) > 1 ? '{w} : {n} pelotes' : '{w} : {n} pelote', {w: w(i), n: Math.ceil(x)}) : '')).filter(Boolean).join(' ; ')}),
            i18n(D.mousse ? 'Point mousse : tout à l’endroit. Les bords restent plats.' : 'Jersey : un rang endroit, un rang envers. Les bords roulent un peu : tricote les 4 premières et les 4 dernières mailles au point mousse.'), i18n(D.rp === 1 ? 'Un seul rang par an : prends des aiguilles circulaires, pour repartir du côté où attend la laine.' : 'La laine revient toujours du même côté : laisse-la monter le long du bord.'), '', i18n('Monte {n} mailles en laine {w}.', {n: D.mailles, w: w(D.cl[0])}));
        for (let i = 0, r = 1; i < D.cl.length;) { let j = i; while (j + 1 < D.cl.length && D.cl[j + 1] === D.cl[i]) j++; const k = (j - i + 1) * D.rp, y = j > i ? `${D.a + i}–${D.a + j}` : String(D.a + i); p.push(k > 1 ? i18n('Rangs {a} à {b} : laine {w} ({y})', {a: r, b: r + k - 1, w: w(D.cl[i]), y}) : i18n('Rang {a} : laine {w} ({y})', {a: r, w: w(D.cl[i]), y})); r += k; i = j + 1; }
        p.push(i18n('Rabats toutes les mailles.')); return p.join('\n');
    }
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const patronHtml = s => { let t = ''; try { t = patron(s); } catch (e) { console.error(e); } return t ? `<details><summary>🧶 ${esc(i18n('Le patron à tricoter'))}</summary><textarea readonly rows="12" data-etd-patron aria-label="${esc(i18n('Le patron à tricoter'))}">${esc(t)}</textarea><button type="button" class="button small secondary" data-etd-copier>${esc(i18n('Copier le patron'))}</button></details>` : ''; };
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const b = e.target?.closest?.('[data-etd-copier]'), t = b?.parentNode?.querySelector?.('[data-etd-patron]'); if (!t) return; t.select(); const ok = () => root.LCNDA_APP?.toast?.(i18n('Patron copié.')); if (root.navigator?.clipboard?.writeText) root.navigator.clipboard.writeText(t.value).then(ok, () => { try { document.execCommand('copy'); ok(); } catch (_) { /* le texte reste sélectionné */ } }); else { try { document.execCommand('copy'); ok(); } catch (_) { /* le texte reste sélectionné */ } } });
    /** l'exemple : des naissances inventées de 1760 à 1919, puis des vies et des mariages (toujours les mêmes) */
    function exempleTricot() {
        let s = 1760; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, A = 1760, nb = 160, nais = [], vie = new Array(nb).fill(0), dec = new Array(nb).fill(0), mar = new Array(nb).fill(0);
        for (let a = A; a < A + nb; a++) { const l = 1.3 + 2.5 * Math.exp(-(((a - 1866) / 34) ** 2)) + .5 * Math.sin(a / 6); let k = 0, p = Math.exp(-l), q = p; const u = r(); while (u > q && k < 9) { k++; p *= l / k; q += p; } nais.push(k); }
        let t = nais.reduce((x, y) => x + y, 0); while (t !== 412) { const i = r() * nb | 0; if (t < 412) { nais[i]++; t++; } else if (nais[i]) { nais[i]--; t--; } }
        const pose = (i, n) => { for (let j = Math.max(0, i); j < Math.min(nb, i + n); j++) vie[j]++; if (i + n < nb && i + n >= 0) dec[i + n]++; }; for (let i = 0; i < 34; i++) pose(-1, 1 + r() * 52 | 0); nais.forEach((k, i) => { for (let j = 0; j < k; j++) { const n = r() < .24 ? 1 + r() * 5 | 0 : 38 + r() * 48 | 0; pose(i, n); if (n > 30 && r() < .55 && i + 26 < nb) mar[i + 22 + (r() * 9 | 0)] += 1; } });
        return nais.map((k, i) => ({year: A + i, births: k, deaths: dec[i], marriages: Number.isFinite(mar[i]) ? mar[i] : 0, alive: vie[i], temp: Math.round((9.1 + .9 * Math.sin(i / 11) + i * .004 + (r() - .5) * 1.5) * 10) / 10}));
    }

    /* ═════════ Les sortes ═════════ */
    TD.declare(LOT, {
        etcordes: {icon: '🪢', label: 'Cordes à nœuds', group: 'Généalogie', noLegend: true, multi: false, multiWhy: WHY,
            help: 'Une corde par personne, un nœud par enfant, une couleur par branche. Dans les Andes, les Incas tenaient leurs comptes avec des cordes à nœuds, les quipus : on leur emprunte l’idée, avec respect, pas leur façon de lire. « 5+4 » : cinq enfants du premier mariage, quatre du second, sur une petite corde à part.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Prénom'), C('branch', 'Branche'), C('kids', 'Enfants (5+4 : deux mariages)'), C('age', 'Âge au décès', 'number'), C('year', 'Naissance (année)', 'number'), C('sex', 'Sexe (h ou f)'), C('moves', 'Déménagements', 'number'), C('acts', 'Actes trouvés', 'number')]}],
            options: [
                C('noeud', 'Un nœud =', 'select', {choices: [['', 'Un enfant'], ['dix', 'Dix ans de vie'], ['demenagement', 'Un déménagement'], ['acte', 'Un acte trouvé']]}),
                C('longueur', 'La longueur dit l’âge', 'check', {def: true}),
                C('tri', 'Ranger les cordes', 'select', {choices: [['', 'Comme dans le tableau'], ['branche', 'Par branche'], ['age', 'De la plus longue à la plus courte'], ['annee', 'Par année de naissance']]}),
                C('grosseur', 'Grosseur des cordes', 'range', {min: 9, max: 24, step: 1, def: 16}),
                C('couleurs', 'La couleur dit', 'select', {choices: [['', 'La branche'], ['siecle', 'Le siècle'], ['sexe', 'Homme ou femme']]}),
                C('c1', 'Couleur 1', 'color', {def: '#b5432f'}), C('c2', 'Couleur 2', 'color', {def: '#2f6f8f'}), C('c3', 'Couleur 3', 'color', {def: '#c8922e'}), C('c4', 'Couleur 4', 'color', {def: '#5d7a3c'}),
                C('cHaut', 'La corde du haut', 'color', {def: '#a98458'}), ADV(),
                ...advd([
                    C('forme', 'Forme', 'select', {choices: [['', 'Cordes droites'], ['cercle', 'Cordes en cercle']]}),
                    C('sorteNoeud', 'Sorte de nœud', 'select', {choices: [['', 'Nœud simple'], ['long', 'Nœud long (plusieurs tours)'], ['double', 'Nœud double']]}),
                    C('second', 'Une petite corde par remariage', 'check', {def: true}),
                    C('deux', 'Cordes à deux couleurs', 'check'), C('cDeux', 'La deuxième couleur', 'color', {def: '#f1e4c6', when: s => !!s.o?.deux}),
                    C('noms', 'Les prénoms', 'select', {choices: [['', 'Au-dessus, en biais'], ['etiquette', 'Sur une étiquette de papier'], ['bout', 'Au bout de la corde'], ['non', 'Sans prénom']]}),
                    C('fond', 'Fond', 'select', {choices: [['', 'Toile de lin'], ['pierre', 'Mur de pierre'], ['bois', 'Planches de bois'], ['mur', 'Mur blanc']]}),
                    C('ombre', 'Ombre des cordes', 'check', {def: true}),
                    C('titreNoeud', 'Écrire ce que dit un nœud', 'check', {def: true}),
                    C('cle', 'Montrer les couleurs en bas', 'check', {def: true}),
                    C('mouv', 'Le mouvement', 'select', {choices: [['', 'Les cordes se nouent l’une après l’autre'], ['balance', 'Les cordes balancent']]}),
                ])],
            apps: [['tree', '🌳 Mes ancêtres'], ['desc', '👶 Les descendants d’un aïeul'], ['kids', '👪 Ceux qui ont eu le plus d’enfants'], ['old', '🎂 Ceux qui ont vécu le plus longtemps']],
            pieces: {fond: 'Le fond', dit: 'Ce que dit un nœud', barre: 'La corde du haut', corde: 'Les cordes', cle: 'Les couleurs'},
            animParams: AVANCE('Les cordes se nouent'),
            sample: () => ({o: {title: i18n('Les cordes de la famille')}, rows: [['Jean', 'Mazaud', '7', 84, 1742, 'h', 1, 9], ['Jeanne', 'Lacombe', '7', 76, 1748, 'f', 2, 7], ['Louis', 'Mazaud', '4', 61, 1771, 'h', 3, 6], ['Marie', 'Durand', '4', 69, 1776, 'f', 1, 5], ['Antoine', 'Valombre', '5+4', 58, 1780, 'h', 2, 8], ['Rose', 'Valombre', '3', 80, 1804, 'f', 4, 6], ['Pierre', 'Durand', '11', 71, 1801, 'h', 0, 12], ['Anne', 'Lacombe', '8', 45, 1809, 'f', 1, 4], ['Joseph', 'Mazaud', '2', 66, 1834, 'h', 5, 7], ['Louise', 'Valombre', '6', 90, 1838, 'f', 2, 10], ['Étienne', 'Lacombe', '0', 31, 1840, 'h', 3, 3], ['Catherine', 'Durand', '3+2', 52, 1845, 'f', 2, 5]]
                .map(([name, branch, kids, age, year, sex, moves, acts]) => ({name, branch, kids, age, year, sex, moves, acts}))})},
        etecharpe: {icon: '🧣', label: 'Écharpe de la famille', group: 'Art et son', noLegend: true, multi: false, multiWhy: WHY,
            help: 'Un rang par année, une laine par nombre de naissances (ou de décès, de mariages, de personnes en vie), et le vrai patron à tricoter : rangs, couleurs, pelotes. Le « Tapis de famille » tisse une rangée par personne ; ici, c’est le temps, et tu peux le porter. La laine est estimée : prends une pelote de plus.',
            grids: [{key: 'rows', label: 'Les années', cols: [C('year', 'Année', 'number'), C('births', 'Naissances', 'number'), C('deaths', 'Décès', 'number'), C('marriages', 'Mariages', 'number'), C('alive', 'En vie', 'number'), C('temp', 'Température (°C)', 'number')]}],
            options: [
                C('quoi', 'La laine dit', 'select', {choices: [['', 'Les naissances de l’année'], ['vie', 'Les personnes en vie'], ['deces', 'Les décès de l’année'], ['mariages', 'Les mariages de l’année'], ['temp', 'La température de l’année']]}),
                C('de', 'De (année)', 'number'), C('a', 'À (année)', 'number'),
                C('rangs', 'Rangs par année', 'select', {choices: [['', '2 rangs (le plus facile)'], ['1', '1 rang'], ['4', '4 rangs (deux fois plus long)']]}),
                C('mailles', 'Mailles', 'range', {min: 24, max: 60, step: 1, def: 45}),
                C('point', 'Le point de tricot', 'select', {choices: [['', 'Jersey (des petits V)'], ['mousse', 'Point mousse (bords plats)']]}),
                C('frange', 'Des franges', 'check', {def: true}),
                C('laines', 'Les laines', 'select', {choices: [['', 'Hiver'], ['foret', 'Forêt'], ['rose', 'Vieux rose'], ['feu', 'Couchant']]}),
                C('patronTexte', 'Le patron', 'html', {html: patronHtml}), C('montrerPatron', 'Écrire le patron sous le tricot', 'check'), ADV(),
                ...advd([
                    C('forme', 'Forme', 'select', {choices: [['', 'Écharpe'], ['couverture', 'Couverture (trois fois plus large)']]}),
                    C('nbLaines', 'Nombre de laines', 'range', {min: 2, max: 8, step: 1, def: 5}),
                    ...[...ABC].map((l, i) => C('laine' + l, `Laine ${l}`, 'color', {def: LAINES.hiver[i] || '#777777', when: s => i < (Number(s.o?.nbLaines) || 5)})),
                    C('annees', 'Les années au bord', 'check', {def: true}),
                    C('fond', 'Fond', 'select', {choices: [['', 'Planches de bois'], ['neige', 'Neige'], ['lin', 'Toile de lin'], ['mur', 'Mur blanc']]}),
                ])],
            apps: [['all', '👪 Toute la famille'], ['tree', '🌳 Mes ancêtres'], ['couple', '👶 Un couple d’ancêtres et ses descendants']],
            pieces: {fond: 'Le fond', tricot: 'Le tricot', rang: 'Les rangs', frange: 'Les franges', annee: 'Les années', pelote: 'Les laines', aiguille: 'L’aiguille', patron: 'Le patron'},
            animParams: AVANCE('Rang par rang'),
            sample: () => ({o: {title: i18n('L’écharpe de la famille')}, rows: exempleTricot()})},
        etfrise: {icon: '🪡', label: 'Frise brodée d’une vie', group: 'Frises', noLegend: true, multi: false, multiWhy: WHY,
            help: 'Une vie en quelques scènes, au fil de laine sur toile, à la manière des broderies du Moyen Âge : la naissance, l’école, la noce, la moisson, la forge, la guerre, le départ, le retour, le repos. Les légendes se brodent avec tes mots. Les gens sont dessinés, pas ressemblants. (Le marquoir au point de croix des Trésors, lui, brode des lettres et des grilles.)',
            grids: [{key: 'rows', label: 'Les scènes', cols: [C('scene', 'Scène (naissance, école, noce, moisson, forge, guerre, départ, retour, repos)'), C('text', 'Légende brodée'), C('year', 'Année'), C('who', 'Prénoms (au-dessus des têtes)')]}],
            options: [
                C('cTerre', 'Laine terre', 'color', {def: '#a5432f'}), C('cBleu', 'Laine bleue', 'color', {def: '#3f6a78'}), C('cVert', 'Laine verte', 'color', {def: '#6f8146'}), C('cOcre', 'Laine ocre', 'color', {def: '#c99a3e'}), C('cToile', 'La toile', 'color', {def: '#e8dcc0'}), ADV(),
                ...advd([
                    C('parBande', 'Scènes par bande', 'select', {choices: [['', 'Selon la largeur'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]}),
                    C('cContour', 'Le fil du contour', 'color', {def: '#4a2c1c'}), C('capitales', 'Légendes en capitales', 'check'), C('annees', 'L’année après la légende', 'check', {def: true}), C('prenoms', 'Les prénoms au-dessus des têtes', 'check', {def: true}),
                    C('bordure', 'Les bordures (oiseaux, fleurs, chiens)', 'check', {def: true}), C('bord', 'Le bord de la toile', 'select', {choices: [['', 'Ourlé'], ['cadre', 'Dans un cadre'], ['roulee', 'Roulé aux deux bouts']]}), C('usee', 'Toile usée, avec des taches', 'check', {def: true}),
                    C('fond', 'Fond', 'select', {choices: [['', 'Table sombre'], ['bois', 'Planches de bois'], ['lin', 'Toile de lin'], ['mur', 'Mur blanc']]}),
                ])],
            apps: [['best', '👴 L’ancêtre dont on sait le plus'], ['old', '🕰 Mon plus ancien ancêtre daté'], ['start', '🌳 La personne de départ']],
            pieces: {fond: 'Le fond', toile: 'La toile', bordure: 'Les bordures', scene: 'Les scènes', aiguille: 'L’aiguille'},
            animParams: AVANCE('La broderie avance point par point'),
            sample: () => ({o: {title: i18n('La vie de {name}, brodée', {name: 'Pierre'})}, rows: [['naissance', 'Ici naît {name}', 'Pierre'], ['noce', 'Ici il épouse {name}', 'Jeanne'], ['moisson', 'Ici on moissonne'], ['depart', 'Ici {name} part au loin', 'Louis']].map(([scene, text, name]) => ({scene, text: i18n(text, {name}), year: '', who: ''}))})},
    });

    /* ═════════ 🧵 Les matières : o.matiere = {k, f (force, 20 à 100), t (grain, 50 à 200), e (une seule encre, « #rrggbb » ou rien)} ═════════
     * Au tout dernier moment (R.finish), chaque aplat du dessin fini devient un motif <pattern> de la même teinte : la clarté reste proche,
     * les textes posés dessus restent lisibles. Jamais touchés : les textes, le fond (dg-bg, un morceau « fond », un rectangle qui couvre tout),
     * les ombres et les voiles transparents, le blanc, ce qui est dans <defs>. Sans o.matiere : le dessin ressort tel quel, à l'octet près. */
    const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); return .3 * v[0] + .59 * v[1] + .11 * v[2]; };
    const q2 = v => String(Math.round(v * 100) / 100), tr = (d, c, w, op, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}" stroke-opacity="${q2(op)}"${more}/>`, aplat = (w, h, c) => `<rect width="${w}" height="${h}" fill="${c}"/>`, RR = ' stroke-linecap="round"';
    /** une vague qui se raccorde d'un carreau à l'autre */
    const vague = (w, y, a) => `M0 ${q2(y)}Q${q2(w / 4)} ${q2(y - a)} ${q2(w / 2)} ${q2(y)}T${w} ${q2(y)}`;
    /** chaque matière : un carreau {w, h, r (penché), s (le dessin)} pour une couleur c, de force k (0 à 1), i : le rang de la couleur */
    const MAT = {
        neon: ['Néon', (c, k, m) => { const n = lum(c) < .62, b = m(c, n ? '#07040e' : '#ffffff', n ? .62 * k : .3 * k); return {w: 60, h: 13, r: -35, s: aplat(60, 13, b) + tr('M0 6.5H60', c, 11, .35 * k) + tr('M0 6.5H60', c, 6.4, .6 * k) + tr('M0 6.5H60', m(c, '#ffffff', .3), 3.2, .95) + tr('M0 6.5H60', '#ffffff', 1.3, .9 * k)}; }],
        craie: ['Craie', (c, k, m, r) => { let a = '', b = '', d = '', g = ''; for (let j = 0; j < 9; j++) { const y = j * 7 + r() * 3; a += `M${q2(r() * 12)} ${q2(y)}h${q2(18 + r() * 34)}`; b += `M${q2(20 + r() * 20)} ${q2(y + 3.2)}h${q2(8 + r() * 20)}`; d += `M${q2(r() * 40)} ${q2(y + 5)}h${q2(6 + r() * 18)}`; } for (let j = 0; j < 46; j++) g += `M${q2(r() * 63)} ${q2(r() * 63)}h.1`; return {w: 63, h: 63, r: -42, s: aplat(63, 63, m(c, '#ffffff', .1 * k)) + tr(a, '#ffffff', 3.4, .26 * k, RR) + tr(b, '#ffffff', 1.6, .5 * k, RR) + tr(d, m(c, '#000000', .5), 1.3, .3 * k, RR) + tr(g, '#ffffff', 1.5, .6 * k, RR)}; }],
        papier: ['Papier découpé', (c, k, m, r) => { let a = '', b = '', g = '', h = ''; for (let j = 0; j < 40; j++) { const l = 2 + r() * 4, z = r() * 6.3, x = 7 + r() * 66, y = 7 + r() * 66, d = `M${q2(x)} ${q2(y)}q${q2(Math.cos(z) * l)} ${q2(Math.sin(z) * l)} ${q2(Math.cos(z + .4) * l * 1.7)} ${q2(Math.sin(z + .4) * l * 1.7)}`; if (j % 2) a += d; else b += d; } for (let j = 0; j < 90; j++) { const d = `M${q2(1 + r() * 78)} ${q2(1 + r() * 78)}h.1`; if (j % 2) g += d; else h += d; } return {w: 80, h: 80, r: 0, s: aplat(80, 80, c) + tr(a, '#ffffff', .7, .42 * k, RR) + tr(b, m(c, '#000000', .7), .6, .26 * k, RR) + tr(g, '#000000', 1.2, .16 * k, RR) + tr(h, '#ffffff', 1.4, .26 * k, RR)}; }],
        plan: ['Plan d’architecte', (c, k, m, r, i) => { const ink = lum(c) > .66 ? m(c, '#000000', .62) : '#ffffff', H8 = ['M-1 13L13 -1M-1 25L25 -1M11 25L25 11', 'M-1 11L13 25M-1 -1L25 25M11 -1L25 13', 'M0 6H24M0 18H24', 'M6 0V24M18 0V24', 'M-1 -1L25 25M-1 25L25 -1', 'M0 12H24M12 0V12M0 12V24M24 12V24'][i % 6]; return {w: 24, h: 24, r: 0, s: aplat(24, 24, c) + tr(H8, ink, 1.1, .8 * k) + tr('M0 0H24M0 0V24', ink, .5, .3 * k)}; }],
        gravure: ['Gravure', (c, k, m) => { const l = lum(c), w = 4; let a = '', b = ''; const e = 1 + (1 - l) * 1.5, t = (x, y) => `M${x} ${q2(y)}Q${x + 15} ${q2(y - e * .75)} ${x + 30} ${q2(y - e * .5)}T${x + 60} ${q2(y)}Q${x + 45} ${q2(y + e * .85)} ${x + 30} ${q2(y + e * .5)}T${x} ${q2(y)}Z`; for (let j = 0; j < 6; j++) { const y = j * w + 2, x = [0, 22, 41, 11, 52, 31][j]; a += t(x, y) + (x ? t(x - 60, y) : ''); } if (l < .52) for (let j = -2; j < 11; j++) b += `M${j * 6} 24L${j * 6 + 12} 0`; return {w: 60, h: 24, r: -28, s: aplat(60, 24, m(c, '#f1e7d0', .24 * k)) + tr('M0 2H60M0 6H60M0 10H60M0 14H60M0 18H60M0 22H60', '#16110c', .45, .75 * k) + `<path d="${a}" fill="#16110c" fill-opacity="${q2(.82 * k)}"/>` + (b ? tr(b, '#16110c', .55, .55 * k) : '')}; }],
        feutre: ['Feutre', (c, k, m, r) => { let a = '', b = ''; for (let j = 0; j < 8; j++) { a += vague(120, r() * 40, 1 + r() * 2); b += vague(120, r() * 40, -1 - r() * 2); } return {w: 120, h: 40, r: -31, s: aplat(120, 40, m(c, '#ffffff', .1 * k)) + `<path d="M0 0H120V3.4Q90 5.6 60 3.6T0 3.4Z" fill="${m(c, '#000000', .34)}" fill-opacity="${q2(.62 * k)}"/><path d="M0 20Q30 18 60 20T120 20V23.6Q90 25.6 60 23.4T0 23.6Z" fill="${m(c, '#000000', .34)}" fill-opacity="${q2(.62 * k)}"/>` + tr(a, m(c, '#000000', .4), 1.1, .26 * k) + tr(b, '#ffffff', 1.3, .3 * k)}; }],
        broderie: ['Broderie', (c, k, m) => { let d = '', a = '', b = '', g = ''; for (let j = 0; j < 4; j++) for (const x of [-28, 0, 28]) { const X = x + [0, 14, 7, 21][j], y = j * 3.6 + 1.8, s = `M${X + 1} ${q2(y + .6)}L${X + 26} ${q2(y - .6)}`; d += `M${X + 1.5} ${q2(y + 1.6)}L${X + 27} ${q2(y + .5)}`; if (j % 2) a += s; else b += s; g += `M${X + 5} ${q2(y - .1)}L${X + 21} ${q2(y - .9)}`; } return {w: 28, h: 14.4, r: 24, s: aplat(28, 14.4, m(c, '#000000', .3 * k)) + tr(d, '#000000', 1.4, .35 * k, RR) + tr(a, c, 3, 1, RR) + tr(b, m(c, '#ffffff', .14 * k), 3, 1, RR) + tr(g, '#ffffff', .9, .55 * k, RR)}; }],
        aquarelle: ['Aquarelle', (c, k, m, r) => { let s = ''; const S = 150; for (let j = 0; j < 13; j++) { const x = r() * S, y = r() * S, R0 = 12 + r() * 30, l = j % 3 === 0, P = Array.from({length: 9}, (_, q) => { const z = q / 9 * 6.283, d = R0 * (.62 + r() * .7); return [Math.cos(z) * d, Math.sin(z) * d * .85]; }), mid = q => { const A = P[q % 9], B = P[(q + 1) % 9]; return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; };
            for (const X of [x - S, x, x + S]) for (const Y of [y - S, y, y + S]) if (X > -R0 * 1.4 && X < S + R0 * 1.4 && Y > -R0 * 1.4 && Y < S + R0 * 1.4) { const M0 = mid(8), d = `M${q2(X + M0[0])} ${q2(Y + M0[1])}` + P.map((p, q) => { const n = mid(q); return `Q${q2(X + p[0])} ${q2(Y + p[1])} ${q2(X + n[0])} ${q2(Y + n[1])}`; }).join('') + 'Z'; s += `<path d="${d}" fill="${l ? '#ffffff' : m(c, '#000000', .25)}" fill-opacity="${q2((l ? .2 : .1) * k)}" stroke="${m(c, '#000000', .35)}" stroke-width="1" stroke-opacity="${q2((l ? .06 : .16) * k)}"/>`; } } return {w: S, h: S, r: 0, s: aplat(S, S, m(c, '#ffffff', .2 * k)) + s}; }],
        bois: ['Bois', (c, k, m, r) => { let a = '', b = ''; for (let j = 0; j < 14; j++) { const y = 3 + j * 6.4 + r() * 3, v = 1 + r() * 5; if (j % 3) a += vague(180, y, v); else b += vague(180, y, -v); } return {w: 180, h: 96, r: 90, s: aplat(180, 96, c) + aplat(180, 48, m(c, '#ffffff', .1 * k)) + tr(a, '#281200', 1.2, .34 * k) + tr(b, '#fff0d7', 1.4, .4 * k) + tr('M0 48H180M0 96H180', '#140800', 1.8, .55 * k) + tr('M0 1.4H180M0 49.6H180', '#fff0dc', 1, .4 * k)}; }],
        lin: ['Toile de lin', (c, k, m) => ({w: 6, h: 6, r: 0, s: aplat(6, 6, m(c, '#000000', .14 * k)) + tr('M.4 1.5H2.9M3.4 4.5H5.9', m(c, '#ffffff', .3 * k), 2.3, 1) + tr('M4.5 .3V2.8M1.5 3.3V5.8', m(c, '#ffffff', .1 * k), 2.3, 1)})],
        tricot: ['Tricot', (c, k, m) => { const e = (x, a, f) => [-10, 0, 10].map(y => `<ellipse cx="${x}" cy="${y + 5}" rx="2.7" ry="6.6" transform="rotate(${a} ${x} ${y + 5})" fill="${f}"/>`).join(''); return {w: 12, h: 10, r: 0, s: aplat(12, 10, m(c, '#000000', .45 * k)) + e(3.1, -27, m(c, '#ffffff', .12 * k)) + e(8.9, 27, m(c, '#000000', .1 * k)) + tr('M1.6 1.5L4.2 6.6M7.6 6.6L10.2 1.5', '#ffffff', .7, .4 * k, RR)}; }],
    };
    const FIN = new Set(['craie', 'broderie', 'tricot', 'feutre']); // celles qui brouillent un dessin très détaillé
    /** un réglage propre (liste fermée, nombres bornés, une couleur #rrggbb), ou null */
    function cleanMat(v) { if (!v || typeof v !== 'object' || !MAT[v.k] || !Object.prototype.hasOwnProperty.call(MAT, v.k)) return null; const o = {k: v.k}, f = Number(v.f), t = Number(v.t); if (Number.isFinite(f) && v.f !== '' && v.f !== null) o.f = clamp(Math.round(f), 20, 100); if (Number.isFinite(t) && v.t !== '' && v.t !== null) o.t = clamp(Math.round(t), 50, 200); if (/^#[0-9a-f]{6}$/i.test(v.e || '')) o.e = v.e.toLowerCase(); return o; }
    function carreau(id, v, c, i) { const H = h17(), k = (v.f ?? 80) / 100, base = v.e ? H.mix(v.e, '#ffffff', clamp(lum(c) * .85, 0, .85)) : c, T = MAT[v.k][1](base, k, H.mix, H.rnd(`${v.k}${i}`), i), z = (v.t ?? 100) / 100; return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${T.w}" height="${T.h}"${T.r || z !== 1 ? ` patternTransform="${T.r ? `rotate(${T.r})` : ''}${z !== 1 ? `scale(${z})` : ''}"` : ''}>${T.s}</pattern>`; }
    const TOK = /<(\/?)(?:defs|clipPath|mask|pattern|marker|symbol)\b[^>]*?(\/?)>|<(?:rect|path|polygon|circle|ellipse)\b[^>]*>|<(\/?)g\b[^>]*>/g, FILL = /(\sfill=")(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})"/;
    const BGCLASS = /\sclass="[^"]*\b(?:dg-bg|dgd-frame|dgp2-mark|dgpp-[a-z]+)\b/, SOFT = /\s(?:fill-)?opacity="(?:0|0?\.[0-3]\d*)"/;
    /** passe sur chaque aplat à remplacer : fn(couleur en 6 chiffres) → la nouvelle valeur de fill, ou null */
    function aplats(svg, fn) {
        const box = (svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || []).slice(1).map(Number); let def = 0, g = 0, skip = 0;
        return svg.replace(TOK, (m, d0, d1, g0) => {
            if (d0 !== undefined) { if (d0) def = Math.max(0, def - 1); else if (!d1) def++; return m; }
            if (g0 !== undefined) { if (g0) { if (skip === g) skip = 0; g--; } else if (!m.endsWith('/>')) { g++; if (!skip && (/\sdata-pc="fond(?::[^"]*)?"/.test(m) || BGCLASS.test(m))) skip = g; } return m; }
            if (def || skip || BGCLASS.test(m) || SOFT.test(m) || /width="100%"/.test(m)) return m; const f = m.match(FILL); if (!f) return m;
            if (m.startsWith('<rect') && box[0]) { const w = Number((m.match(/\swidth="([\d.]+)"/) || [])[1]), h = Number((m.match(/\sheight="([\d.]+)"/) || [])[1]); if (w > box[0] * .86 && h > box[1] * .45) return m; }
            if (m.startsWith('<circle') && Number((m.match(/\sr="([\d.]+)"/) || [])[1]) < 2.4) return m;
            let c = f[2].toLowerCase(); if (c.length === 4) c = '#' + c.slice(1).replace(/./g, x => x + x); const l = lum(c); if (l > .965 || l < .004) return m;
            const u = fn(c); return u ? m.replace(FILL, `$1${u}"`) : m;
        });
    }
    const vu = {n: 0, couleurs: 0};
    function matiere(svg, spec) {
        const v = cleanMat(spec?.o?.matiere); if (!v || !/^<svg\b/.test(svg) || /data-geo-wait=/.test(svg)) return svg;
        const cols = new Map(); let nb = 0; aplats(svg, c => { nb++; cols.set(c, 0); return null; }); if (!cols.size) return svg;
        let st = 1; const near = c => (st === 1 ? c : '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) / st) * st).toString(16).padStart(2, '0')).join('')); // beaucoup de teintes (une carte) : les plus proches ensemble
        while (st < 64 && new Set([...cols.keys()].map(near)).size > 36) st *= 2;
        const id = TD.idOf(spec, 'm'), pats = new Map(); [...cols.keys()].forEach(c => { const q = near(c); if (!pats.has(q)) pats.set(q, `${id}${pats.size}`); cols.set(c, pats.get(q)); });
        vu.n = nb; vu.couleurs = pats.size; const defs = [...pats].map(([c, p], i) => carreau(p, v, c, i)).join('');
        return aplats(svg, c => `url(#${cols.get(c)})`).replace(/^<svg\b[^>]*>/, m => `${m}<defs>${defs}</defs>`);
    }
    // chaque réglage de l'app s'ajoute à R.finish sans remplacer les autres : ici, la matière d'abord, puis tout ce qui était déjà là (cadre, format…)
    const install = () => { const DR = ext.diagramRender; if (!DR || DR.__matFinish) return !!DR; DR.__matFinish = true; const before = typeof DR.finish === 'function' ? DR.finish : null;
        DR.finish = (svg, spec) => { let a = svg; if (spec?.o?.matiere) { try { a = matiere(svg, spec); } catch (e) { console.error(e); a = svg; } } return before ? before(a, spec) : a; }; return true; };
    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
    // ⚙️ Personnaliser › Les matières
    const FONDS = {neon: ['#15101d', '#f7f2ff'], craie: ['#26352f', '#fbfaf2'], papier: ['#efe3cb', '#3a2a1c'], plan: ['#144a92', '#f3f8ff'], gravure: ['#f1e7d0', '#1d1712'], feutre: ['#fffefb', '#1c1b22'], broderie: ['#e6dbc2', '#3a2a24'], aquarelle: ['#fdfbf5', '#2b2a3a'], bois: ['#f4ead8', '#3b2a17'], lin: ['#efe6d3', '#3b2a17'], tricot: ['#f6f1ea', '#33272b']};
    const lecture = () => !!(typeof document !== 'undefined' && document.body?.classList?.contains?.('is-kiosk')) || !!root.LCNDA_GUEST;
    const vignette = k => { const cs = ['#4e79a7', '#e08a2e', '#59a14f'], P = cs.map((c, i) => carreau(`dgmv-${k}-${i}`, {k, t: 60}, c, i)).join(''); return `<svg viewBox="0 0 96 46" width="96" height="46" aria-hidden="true"><defs>${P}</defs><rect x="2" y="18" width="16" height="26" fill="url(#dgmv-${k}-0)"/><rect x="21" y="6" width="16" height="38" fill="url(#dgmv-${k}-1)"/><rect x="40" y="26" width="16" height="18" fill="url(#dgmv-${k}-2)"/><circle cx="77" cy="24" r="18" fill="url(#dgmv-${k}-0)"/><path d="M77 24V6A18 18 0 0 1 92.6 33Z" fill="url(#dgmv-${k}-1)"/></svg>`; };
    function matHtml(s) {
        const v = cleanMat(s.o?.matiere), ro = lecture() ? ' disabled' : '';
        return `<div class="h-dgp-grid" data-dgmat-pane><div class="h-dgp-cards"><button type="button" class="h-dgp-card${v ? '' : ' is-active'}" data-dgmat="" aria-pressed="${!v}"${ro}><b>${esc(i18n('Couleurs unies'))}</b><small>${esc(i18n('comme avant'))}</small></button>${Object.entries(MAT).map(([k, [label]]) => `<button type="button" class="h-dgp-card${v?.k === k ? ' is-active' : ''}" data-dgmat="${k}" aria-pressed="${v?.k === k}"${ro}>${vignette(k)}<b>${esc(i18n(label))}</b></button>`).join('')}</div>${v ? `
            <label class="h-dgp-row"><span>${esc(i18n('Force'))}</span><input type="range" min="20" max="100" step="5" value="${v.f ?? 80}" data-dgmat-v="f"${ro}></label>
            <label class="h-dgp-row"><span>${esc(i18n('Taille du grain'))}</span><input type="range" min="50" max="200" step="10" value="${v.t ?? 100}" data-dgmat-v="t"${ro}></label>
            <label class="ui-toggle"><input type="checkbox" data-dgmat-one${v.e ? ' checked' : ''}${ro}><i></i>${esc(i18n('Une seule encre'))}</label>${v.e ? `<label class="h-dgp-row"><span>${esc(i18n('Couleur de l’encre'))}</span><input type="color" value="${v.e}" data-dgmat-v="e"${ro}></label>` : ''}
            <div class="h-dgp-acts"><button type="button" class="button small secondary" data-dgmat-fond${ro}>${esc(i18n('Mettre le fond et l’encre assortis'))}</button></div>${FIN.has(v.k) && vu.n > 260 ? `<small class="ui-hint">${esc(i18n('Ce dessin a beaucoup de petites formes ({n}) : dans cette matière, elles se lisent moins bien. Essaie « {m} », plus fin.', {n: vu.n, m: i18n('Papier découpé')}))}</small>` : ''}` : ''}</div>`;
    }
    function matBind(el, api, sig) {
        const put = (f, redraw = true) => { if (lecture()) return; const s = api.spec(); s.o = s.o || {}; const v = cleanMat(f({...(cleanMat(s.o.matiere) || {})})); if (v) s.o.matiere = v; else delete s.o.matiere; api.changed(redraw); };
        el.addEventListener('click', e => { const b = e.target?.closest?.('button'); if (!b || !b.closest('[data-dgmat-pane]') || lecture()) return;
            if (b.dataset.dgmat !== undefined) return put(v => ({...v, k: b.dataset.dgmat}));
            if (b.hasAttribute('data-dgmat-fond')) { const s = api.spec(), v = cleanMat(s.o?.matiere), F = v && FONDS[v.k]; if (!F) return; const old = ['bg', 'bgColor', 'fg'].map(k => [k, s.o[k]]), set = l => { const o = api.spec().o; l.forEach(([k, x]) => { if (x === undefined) delete o[k]; else o[k] = x; }); api.changed(true); }, neu = [['bg', 'custom'], ['bgColor', F[0]], ['fg', F[1]]]; set(neu); root.LCNDA_APP?.undoToast?.(i18n('Fond assorti mis.'), {undo: () => set(old), redo: () => set(neu)}); } }, sig);
        el.addEventListener('input', e => { const t = e.target, k = t?.dataset?.dgmatV; if (k && t.closest('[data-dgmat-pane]')) put(v => ({...v, [k]: k === 'e' ? t.value : Number(t.value)}), false); }, sig);
        el.addEventListener('change', e => { const t = e.target; if (t?.hasAttribute?.('data-dgmat-one')) put(v => ({...v, e: t.checked ? '#2b3a55' : ''})); }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'matieres', title: '🧵 ' + i18n('Les matières (bois, papier, fil…)'), hint: i18n('Le même diagramme, dessiné en craie, en bois, au fil… Les textes et le fond ne changent pas.'), html: matHtml, bind: matBind});
    ext.diagramMatieres = {LIST: Object.entries(MAT).map(([k, [label]]) => [k, label]), clean: cleanMat, finish: matiere, html: matHtml, FONDS};

    /* ═════════ 🧾 Le portrait en noms : un habillage du Calligramme ═════════ */
    const cal = R.KINDS.calligram;
    if (cal) {
        // le Calligramme d'avant s'écrit aussi ligne par ligne (avance < 1) ; sans ce réglage, pas un octet ne change
        const ecrit = cal.render, avant = cal.afterDraw;
        cal.render = function (spec, W, fs) { const r = ecrit.call(this, spec, W, fs), a = spec?.o?.avance, v = a === undefined || a === null || a === '' ? 1 : Number(a); if (!(v >= 0 && v < 1) || !r?.svg) return r; const nb = (r.svg.match(/<text data-p4b-cl="/g) || []).length * v; return {...r, svg: r.svg.replace(/<text data-p4b-cl="(\d+)"[^>]*>[^<]*<\/text>/g, (m, k) => (Number(k) < nb ? m : ''))}; };
        if (!cal.animParams) cal.animParams = AVANCE('Le texte s’écrit ligne par ligne');
        cal.afterDraw = function (prev, api) { ext.diagramEtonnantsD.api = api; return avant?.call(this, prev, api); };
        let vue = {}; // le diagramme montré : « when » passe juste avant l'affichage de chaque réglage
        const por = s => { vue = s; return s.o?.look === 'portrait'; }, padv = s => por(s) && !!s.o?.pAdv, P = (k, label, type = 'text', extra = {}) => ({k, label, type, when: por, ...extra}), jour = () => vue.o?.pLum === 'jour', deux = (a, b) => ({get def() { return jour() ? b : a; }});
        const teinte = (k, label, a, b, when = por) => Object.defineProperty({k, label, type: 'color', when}, 'def', {enumerable: true, get: deux(a, b).__lookupGetter__('def')});
        (cal.options || []).forEach(x => { const w = x.when; x.when = s => s.o?.look !== 'portrait' && (!w || w(s)); });
        TD.look(LOT, 'calligram', {portrait: {label: 'Le portrait en noms', pieces: {fond: 'Le fond', nom: 'Les noms écrits', plaque: 'Le titre sous le portrait'}, options: [
            P('pQui', 'Le modèle', 'select', {choices: [['', 'L’aïeul au chapeau (inventé)'], ['femme', 'L’aïeule à la coiffe (inventée)'], ['profil', 'Un profil en ombre'], ['maison', 'La maison sous la lune'], ['photo', 'Une vieille photo à toi']]}),
            P('pPhotoB', '', 'html', {when: s => por(s) && s.o?.pQui === 'photo', html: s => (lecture() ? '' : `<label class="button small secondary">📷 ${esc(i18n(s.o?.pPhoto ? 'Changer de photo…' : 'Choisir la photo…'))}<input type="file" accept="image/*" data-etd-photo hidden></label><small class="ui-hint">${esc(i18n('Un visage de près, bien éclairé, et une personne disparue. La photo reste sur cet ordinateur : le diagramme n’en garde que 112 points de gris sur 140.'))}</small>`)}),
            P('pLum', 'La lumière', 'select', {choices: [['', 'Lettres claires dans la nuit'], ['jour', 'Encre sur papier']]}),
            P('pTaille', 'Taille des lettres', 'range', {min: 8, max: 26, step: 1, def: 10}), P('pContraste', 'Contraste', 'range', {min: 30, max: 130, step: 1, def: 56}),
            Object.defineProperty(P('pNom', 'Le nom qui s’allume partout', 'select'), 'choices', {enumerable: true, get: () => [['', i18n('Aucun')], ...[...new Set((vue.rows || []).map(r => String(r?.text ?? '').trim()).filter(Boolean))].slice(0, 600).map(x => [x, x])]}),
            teinte('pFond', 'Fond', '#0e1526', '#f7efdd'), teinte('pEncre', 'Couleur du texte', '#ffe9c6', '#2a1b12'), teinte('pAllume', 'Couleur du nom allumé', '#ff8a3d', '#c62828'),
            P('pAdv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false}),
            P('pLignes', 'Les lignes de texte', 'select', {when: padv, choices: [['', 'Droites'], ['vagues', 'En vagues']]}), P('pDeux', 'Une seconde encre dans les demi-teintes', 'check', {when: padv}), teinte('pEncre2', 'La seconde encre', '#e07a3a', '#a5432f', s => padv(s) && !!s.o?.pDeux), P('pFamille', 'Une couleur par nom de famille', 'check', {when: padv}),
            P('pMaj', 'Les noms en capitales', 'check', {when: padv, def: true}), P('pOrdre', 'L’ordre des noms', 'select', {when: padv, choices: [['', 'Celui du tableau'], ['alpha', 'Alphabétique']]}), P('pPolice', 'Les caractères', 'select', {when: padv, choices: [['', 'Ceux de l’app'], ['serif', 'Livre ancien'], ['mono', 'Machine à écrire']]}),
            P('pMarge', 'Marge (en % de la largeur)', 'range', {when: padv, min: 0, max: 15, step: 1, def: 3}), P('pTitre', 'Un titre sous le portrait', 'text', {when: padv}), P('pFondM', 'Le grain de la feuille', 'select', {when: padv, choices: [['', 'Unie'], ['papier', 'Vieux papier'], ['toile', 'Toile']]}),
        ]}});
        // une tuile à lui dans la galerie ; le Calligramme de toujours garde la sienne (sans l'habillage retenu de la dernière fois)
        const modele = cal.sample, sans = s => { ['look', 'pNom', 'pPhoto', 'avance'].forEach(k => delete s.o?.[k]); if (s.o?.pQui === 'photo') delete s.o.pQui; return s; };
        cal.sample = () => sans(modele());
        if (!cal.presets) cal.presets = [{id: 'forme', icon: cal.icon, label: cal.label, sample: cal.sample}, {id: 'portrait', icon: '🧾', label: 'Le portrait en noms (un visage écrit)', sample: () => { const s = cal.sample(); return {...s, o: {...s.o, title: i18n('Ceux d’avant nous (exemple inventé)'), look: 'portrait'}, rows: [...s.rows, ...['Étienne VALOMBRE', 'Joseph MAZAUD', 'Catherine VALOMBRE', 'François DURAND', 'Marguerite LACOMBE', 'Léonard MAZAUD', 'Françoise DURAND', 'Martial VALOMBRE', 'Léonie MAZAUD', 'Émile LACOMBE', 'Adèle VALOMBRE', 'Mathilde MAZAUD'].map(text => ({text}))]}; }}];
    }

    /* ═════════ 💬 « Je veux représenter… » ═════════ */
    ext.diagramAssistantWords = [
        {rx: /cordes? a n(oe|œ)uds?|n(oe|œ)uds? (de|sur) (la |une |des )?cordes?|quipus?|khipus?/, kind: 'etcordes', reason: 'Les cordes à nœuds : une corde par personne, un nœud par enfant.'},
        {rx: /echarpes?|tricot\w*|pelotes?|couverture (de|en) (laine|annees)/, kind: 'etecharpe', reason: 'L’écharpe de la famille : deux rangs par année, avec son patron à tricoter.'},
        {rx: /frises? brodee|brod(er|erie|eries|ee|ees)\b|vie en scenes|scenes? de (la |sa )?vie/, kind: 'etfrise', reason: 'Une vie en scènes brodées : la naissance, la noce, la moisson, le départ…'},
        {rx: /(portraits?|visages?) (en|avec|fait de|faits de|ecrits? avec) (des |les )?(noms|prenoms|lettres|mots)|noms? qui (font|dessinent|forment) un visage/, kind: 'calligram', preset: 'portrait', reason: 'Le portrait en noms : les noms de la famille dessinent un visage.'},
        ...(ext.diagramAssistantWords || [])];

    ext.diagramEtonnantsD = {LOT, KINDS: ['etcordes', 'etecharpe', 'etfrise'], tricot, patron, resume, lainesOf};
})();
