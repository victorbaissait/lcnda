'use strict';
/**
 * 🛰 Diagrammes vus d'en haut, lot B : les lumières et le ciel (heritage-diagram-haut-b-def.js, heritage-diagram-haut-b.js, lib/diagram_haut_b.php).
 *   vhlumieres · vhsiecles · vhglobe · vhmeteo, à plat : ce que chaque sorte doit tenir (tests/lib/diagrammes-haut.js), puis des calculs vérifiés à la main.
 * Node seulement. Une seule sorte : HAUT_SEUL=vhglobe node tests/test-diagrammes-haut-b.js
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), H = require('./lib/diagrammes-haut.js');
const FILES = ['heritage-ciel-heure.js', 'heritage-diagram-haut-b-def.js', 'heritage-diagram-haut-b.js'], TOUS = ['vhlumieres', 'vhsiecles', 'vhglobe', 'vhmeteo'], SEUL = process.env.HAUT_SEUL, SORTES = SEUL ? TOUS.filter(k => SEUL.split(',').includes(k)) : TOUS;
const t = H.compteur(), M = H.monde({files: FILES}), X = M.ext.vuHautB;
const POUR = {
    'vhlumieres.liste': {quoi: 'liste', liste: 'mariage'}, 'vhlumieres.reste': {an: '1770'}, 'vhlumieres.pause': {__year: 1769},
    'vhmeteo:bulletins.year': {an: '1914'}, 'vhmeteo:bulletins.text': {an: '1914'},
};
const MUETS = {
    'vhlumieres.cadre=france': 'les lieux de l’exemple vont de Paris à Marseille : la carte montre déjà toute la France ; essayé plus bas, avec trois lieux de Corrèze',
    'vhmeteo.cadre=france': 'pareil : essayé plus bas, avec trois lieux de Corrèze',
    'vhlumieres.reste=40': 'une seule année ne montre pas trois durées : essayé plus bas, année après année',
    'vhglobe.quel=n': 'la première ligne de l’exemple est déjà sa naissance : essayé plus bas, avec une personne dont la première ligne est un mariage',
};

/* ce que répond lib/diagram_haut_b.php ; les lignes d'un vivant (1, 3) et d'une fiche confidentielle (9), que le PHP n'enverrait pas, sont là pour voir que la page les refuse aussi */
const ACTES = [[2, 'n', '14 juillet 1920', '1920-07-14', 1920, '04:30', 'Tulle, Corrèze', 45.27, 1.77, 1, 0], [2, 'm', '6 mai 1949', '1949-05-06', 1949, '10:00', 'Ussel, Corrèze', 45.55, 2.31, 2, 3], [4, 'n', '3 mars 1890', '1890-03-03', 1890, '', 'Tulle, Corrèze', 45.27, 1.77, 1, 0], [4, 'm', '12 avril 1919', '1919-04-12', 1919, '11:00', 'Ussel, Corrèze', 45.55, 2.31, 2, 5],
    [1, 'n', '5 mai 1980', '1980-05-05', 1980, '08:00', 'Lieusecret, Lot', 44, 2, 4, 0], [9, 'n', '14 juillet 1865', '1865-07-14', 1865, '05:00', 'Lieusecret, Lot', 44, 2, 4, 0], [6, 'n', '14 juillet 1915', '1915-07-14', 1915, '21:00', 'Figeac, Lot', 44.6, 2.03, 3, 0]];
const CLICHES = [[1, 2, 1950, 'Ussel, Corrèze', 45.55, 2.31], [2, 1, 2005, 'Lieusecret, Lot', 44, 2], [3, 4, 1914, 'Tulle, Corrèze', 45.27, 1.77], [4, 0, 1930, 'Figeac, Lot', 44.6, 2.03]];
const LECTURES = (what, q) => (what === 'hbphotos' ? {rows: CLICHES} : what === 'hbglobe' ? {rows: ACTES.filter(r => (q.ids ? q.ids.split(',').includes(String(r[0])) : q.jour ? r[1] === 'n' && r[3].endsWith('-' + q.jour) : r[1] === 'n' && r[5]))} : undefined);

/* ═════════ Des calculs vérifiés à la main ═════════ */
const pres = (a, b, tol, quoi) => assert.ok(Math.abs(a - b) <= tol, `${quoi} : ${a} au lieu de ${b}`), lignes = R => R.map(([place, year, what, n = 1, branch = '']) => ({place, year: String(year), what, n: String(n), branch}));
const net = s => String(s).replace(/[\u00a0\u202f]/g, ' '), /* ce qui est écrit : sur le plan, puis dessous (les notes et les sources) */ dit = async spec => { const b = await M.corps(spec, 900); return net([...H.textes(b.svg), ...(b.foot || []).map(f => f.text)].join(' ')); }, option = (k, o) => ({...M.V.vals({kind: k, o: {}}), ...o});

function population() {
    const po = X.population(), h = (code, y) => { const r = X.habitants(code, y); return [r.n, r.comment]; }, i = c => po.codes.indexOf(c);
    /* comptés par l'Insee (relevés dans le fichier de l'Insee, base-pop-historiques) */
    assert.deepEqual(h('19272', 1876), [15342, 'compte']); assert.deepEqual(h('19272', 1931), [15021, 'compte']); assert.deepEqual(h('19272', 2025), [13346, 'compte']);
    assert.deepEqual(h('19275', 1886), [5732, 'compte']); assert.deepEqual(h('87085', 1876), [59672, 'compte']); assert.deepEqual(h('75056', 2025), [2089752, 'compte']);
    /* entre deux recensements : Tulle a 15 342 habitants en 1876 et 16 196 en 1881 ; en 1878, 15 342 + 854 × 2/5 = 15 683,6 */
    assert.deepEqual(h('19272', 1878), [15684, 'calcul']);
    /* avant 1876 : le chiffre du département, réparti. La Corrèze a 782 ‰ de ses habitants de 1876 en 1801, 878 ‰ en 1821 */
    assert.deepEqual(h('19272', 1821), [13470, 'estime'], '15 342 × 0,878'); assert.deepEqual(h('19272', 1811), [12734, 'estime'], '15 342 × 0,830, à mi-chemin'); assert.deepEqual(h('19275', 1820), [4067, 'estime'], '4 658 × (0,782 + 0,096 × 19/20)');
    /* la Corse n'a pas de recensement commune par commune avant 1936 dans ce fichier, l'outre-mer avant 1954 */
    assert.equal(h('2A004', 1876)[1], 'estime'); assert.deepEqual(h('2A004', 1936), [25542, 'compte']); assert.deepEqual(h('97209', 1876), [0, 'inconnu']);
    /* les sommes : la France sans la Corse en 1876, tout le pays en 2025, la Corrèze (277 communes) */
    const somme = (r, garde = () => true) => { let n = 0; for (let j = 0; j < po.n; j++) if (garde(j)) n += po.P[j * po.R + r]; return n; };
    assert.equal(somme(0), 38173559); assert.equal(somme(po.R - 1), 68664292); assert.equal(po.codes.filter((c, j) => po.dep[j] === '19').length, 277); assert.equal(somme(0, j => po.dep[j] === '19'), 311439);
    /* le calcul d'un seul coup (l'image) et le calcul d'une commune (les noms) disent la même chose */
    for (const y of [1801, 1823, 1876, 1899, 1939, 1951, 2010, 2025]) { const N = X.habAn(po, y); for (let j = 0; j < po.n; j += 7) pres(N[j], X.habitantsDe(po, j, y)[0], .5, `${po.codes[j]} en ${y}`); }
    assert.ok(i('19272') >= 0);
}
async function siecles() {
    const un = o => dit({...M.spec('vhsiecles'), o: {...M.spec('vhsiecles').o, ...o}, rows: [{place: 'Tulle', text: '', color: ''}, {place: 'Ussel (Corrèze)', text: '', color: ''}]});
    let s = await un({an: '1876'}); for (const m of ['15 342 habitants', '4 658 habitants', 'Nuit imaginée à partir des vrais chiffres']) assert.ok(s.includes(m), `« ${m} » dans : ${s}`); assert.ok(!/≈|environ/.test(s.split('Tulle')[1] || ''));
    s = await un({an: '1821'}); assert.ok(s.includes('Estimé : on n’a que le chiffre du département, réparti comme en 1876.'), s); assert.ok(s.includes('environ 13 000 habitants') && s.includes('environ 4 100 habitants'), 'un chiffre estimé est arrondi : ' + s);
    s = await un({an: '1876', cadre: 'dep', zone: 'Corrèze'}); assert.ok(s.includes('277 communes') && s.includes('311 439 habitants'), s);
    s = await un({an: '1876', ava: 'cote', an2: '2025'}); for (const m of ['15 342', '13 346', '1876', '2025']) assert.ok(s.includes(m), `avant / après : « ${m} » dans : ${s}`);
}
function heures() {
    for (const [mots, min] of [['4 h du matin', 240], ['11 h du soir', 1380], ['midi', 720], ['minuit', 0], ['16:30', 990], ['trois heures de relevée', 900], ['quatre heures et demie du soir', 990], ['sept heures moins le quart du matin', 405], ['midi et quart', 735], ['minuit moins dix', 1430], ['à une heure après midi', 780], ['douze heures du soir', 0], ['25 h', null], ['', null], ['au lever du jour, je crois', null]]) assert.equal(X.heureDe(mots), min, `« ${mots} »`);
    const j = s => { const r = X.jourDe(s); return r && [r.y, r.m, r.d, r.flou].join(' ').trim(); };
    assert.equal(j('14 juillet 1802'), '1802 7 14'); assert.equal(j('25 messidor an X'), '1802 7 14', 'le calendrier républicain'); assert.equal(j('1802-07-14'), '1802 7 14'); assert.equal(j('juillet 1802'), '1802 7 15 jour'); assert.equal(j('vers 1802'), '1802 7 1 mois'); assert.equal(X.jourDe(''), null);
    /* Tulle est à 1,768° à l'est de Greenwich : son Soleil a 1,768 × 4 = 7 min 4 s d'avance. 4 h à Tulle = 3 h 52 min 56 s à Greenwich */
    const tz = X.tz(), tulle = X.trouve({}, 'Tulle'), a = X.moment(X.jourDe('14 juillet 1802'), 240, tulle, tz); pres(a.utc, Date.UTC(1802, 6, 14, 3, 52, 56), 2000, 'l’instant de la naissance'); assert.equal(a.kind, 'soleil'); assert.equal(a.suppose, false); assert.match(a.phrase, /l’heure du soleil de Tulle/);
    /* de 1891 à 1911 : l'heure de Paris, 9 min 21 s d'avance ; l'été 1920, deux heures d'écart de moins : 4 h 30 = 3 h 30 à Greenwich ; en juillet 2010, deux heures */
    pres(X.moment(X.jourDe('1er février 1900'), 720, tulle, tz).utc, Date.UTC(1900, 1, 1, 11, 50, 39), 61000, 'l’heure de Paris'); assert.equal(X.moment(X.jourDe('14 juillet 1920'), 270, tulle, tz).utc, Date.UTC(1920, 6, 14, 3, 30)); assert.equal(X.moment(X.jourDe('14 juillet 2010'), 720, tulle, tz).utc, Date.UTC(2010, 6, 14, 10)); assert.equal(X.moment(X.jourDe('14 janvier 2010'), 720, tulle, tz).utc, Date.UTC(2010, 0, 14, 11));
    /* un endroit écrit par sa position garde l'heure de son pays (Barcelone, 1920 : l'heure de Greenwich) */
    assert.equal(X.moment(X.jourDe('1 mai 1920'), 720, X.trouve({}, 'Barcelone 41.38, 2.17'), tz).utc, Date.UTC(1920, 4, 1, 12));
    /* le Soleil : à 3 h 53 il est midi à (12 − 3,882) × 15 = 121,8° est, plus 1,4° (en juillet, le Soleil a 5 à 6 minutes de retard) ; il est à 21,8° au nord de l'équateur */
    const S = M.V.terre.soleilA(new Date(a.utc)); pres(S[0], 123.2, .4, 'le Soleil est au-dessus de cette longitude'); pres(S[1], 21.8, .2, 'et de cette latitude');
    /* sa hauteur à Tulle : sin h = sin 45,27 sin 21,84 + cos 45,27 cos 21,84 cos 121,3 = 0,264 − 0,339 → −4,3° : l'aube, il monte */
    const h = X.haut(tulle, S); pres(h.h, -4.3, .2, 'la hauteur du Soleil'); assert.equal(h.monte, true); assert.equal(X.etat(h), 'aube');
    assert.deepEqual([[40, true], [0, true], [0, false], [-5, false], [-30, true]].map(([a1, monte]) => X.etat({h: a1, monte})), ['jour', 'leve', 'couche', 'soir', 'nuit']);
}
async function globe() {
    const rows = [{name: 'Jeanne MAZAUD', what: 'mariage', date: '8 mai 1822', time: '11 h du matin', place: 'Ussel (Corrèze)'}, {name: 'Jeanne MAZAUD', what: 'naissance', date: '14 juillet 1802', time: '', place: 'Tulle'}], un = o => dit({...M.spec('vhglobe'), o: {...M.spec('vhglobe').o, qui: '', ...o}, rows});
    /* le réglage « Naissance » choisit sa ligne même si la première est un mariage ; sans heure dans l'acte, midi, et c'est écrit */
    const m = await un({quel: ''}), n = await un({quel: 'n'}); assert.ok(m.includes('8 mai 1822') && m.includes('11 h du matin'), m); assert.ok(n.includes('14 juillet 1802'), n); assert.match(n, /midi/); assert.ok(n.includes('L’acte ne donne pas l’heure : l’app a pris midi.'), n); assert.ok(!m.includes('14 juillet 1802,'));
    /* les étoiles, l'air et les nuages tournent avec la Terre : la place d'un point, calculée à part, est celle que donne la projection des cartes */
    for (const rot of [0, 35, -60, 180]) { const f = M.ext.diagramCartes.fitProj({kind: 'ortho', lon: 20, lat: 40, rot}, [-180, -90, 180, 90], 200, 200, false), ax = X.face([20, 40], rot); for (const [lo, la] of [[20, 60], [60, 20], [-10, 45]]) { const u = X.espace(lo, la), p = f.p(lo, la), sur = a => 100 * (u[0] * a[0] + u[1] * a[1] + u[2] * a[2]); pres(100 + sur(ax.d), p[0], .1, `à droite, tourné de ${rot}°`); pres(100 - sur(ax.h), p[1], .1, `en bas, tourné de ${rot}°`); assert.ok(sur(ax.n) > 0, 'devant'); } }
    /* une heure choisie à la main l'emporte, et l'image le dit */
    const c = await un({quel: 'n', heure: 'moi', hc: '22.25'}); assert.match(c, /10 h 15 du soir/, c); assert.ok(c.includes('Heure choisie : ce n’est pas celle de l’acte.'), c);
}
async function lumieres() {
    assert.deepEqual(H.J([0, 40, -1, 76].map(a => X.reste(a, 40, ''))), [[1, 0], [1, 0], [0, 0], [0, 0]]);
    pres(X.reste(58, 40, '')[0], .5, 1e-9, 'en douceur : 36 ans pour s’éteindre, la moitié à 18 ans'); assert.deepEqual(H.J(X.reste(41, 40, 'coup')), [0, 0], 'd’un coup'); const b = X.reste(41, 40, 'braise'); assert.equal(b[0], 0); pres(b[1], (94 / 95) ** .8, 1e-9, 'la braise dure 2 × 40 + 15 ans');
    /* le film s'arrête 5 ans sur un texte, puis rattrape son retard en 5 ans */
    assert.deepEqual([1761, 1762, 1764, 1767, 1768, 1770, 1772, 1773].map(y => X.anneeDe({o: {__year: y}}, {pause: 5, an: null}, [{y: 1762}])), [1761, 1762, 1762, 1762, 1764, 1768, 1772, 1773]);
    /* Ussel naît en 1700, Tulle en 1760 ; chaque lumière dure 40 ans puis s'éteint d'un coup */
    const spec = o => ({kind: 'vhlumieres', o: {duree: '40', fin: 'coup', ...o}, rows: lignes([['Ussel (Corrèze)', 1700, 'naissance', 2], ['Tulle', 1720, 'mariage'], ['Tulle', 1760, 'décès']]), dates: [{year: '1762', text: 'Les années de disette.'}]});
    const allumes = async (an, o = {}) => (await dit(spec({an: String(an), ...o}))).match(/Aucun lieu allumé|1 lieu allumé|\d+ lieux allumés/)?.[0];
    assert.equal(await allumes(1690), 'Aucun lieu allumé'); assert.equal(await allumes(1710), '1 lieu allumé'); assert.equal(await allumes(1730), '2 lieux allumés'); assert.equal(await allumes(1741), '1 lieu allumé', 'Ussel est éteint'); assert.equal(await allumes(1761), '1 lieu allumé', 'Tulle, son mariage est éteint, son décès brille'); assert.equal(await allumes(1801), 'Aucun lieu allumé');
    assert.equal(await allumes(1730, {quoi: 'n'}), '1 lieu allumé', 'les naissances seules'); assert.equal(await allumes(1730, {quoi: 'liste', liste: 'mariage, décès'}), '1 lieu allumé', 'une liste');
    /* un texte reste écrit 2, 15 ou 40 ans */
    for (const [reste, oui, non] of [[2, 1764, 1765], [15, 1777, 1778], [40, 1802, 1803]]) { assert.ok((await dit(spec({an: String(oui), reste: String(reste)}))).includes('Les années de disette.'), `${reste} ans : encore en ${oui}`); assert.ok(!(await dit(spec({an: String(non), reste: String(reste)}))).includes('disette'), `${reste} ans : fini en ${non}`); }
    assert.ok((await dit(spec({an: '1730'}))).includes('C’est un dessin, pas une photo.'));
}
async function meteo() {
    const R = lignes([['Ussel (Corrèze)', 1800, 'naissance', 4], ['Tulle', 1805, 'naissance', 2], ['Paris', 1860, 'naissance', 5], ['Paris', 1862, 'mariage'], ['Ussel (Corrèze)', 1866, 'naissance', 2], ['Tulle', 1868, 'décès', 3]]), s = {kind: 'vhmeteo', o: {}, rows: R}, G = X.parLieu(s, X.lieux(s, R.map(r => r.place)));
    assert.deepEqual(H.J(G.map(g => [g.nom, g.tot])).sort(), [['Paris', 6], ['Tulle', 5], ['Ussel', 6]]);
    const w = (o, y) => { const op = option('vhmeteo', o), T1 = X.temps(G, op, y); return [T1, X.bulletin(T1, op)]; };
    let [t1, b] = w({}, 1868); assert.equal(t1.total, 7); assert.deepEqual(H.J(t1.pluie.map(x => [x.g.nom, x.n])), [['Paris', 5], ['Ussel', 2]]); assert.equal(b, 'Bulletin de 1868 : fortes averses de naissances sur Paris, quelques berceaux vers Ussel. Belles éclaircies de noces vers Paris. Temps sec vers Tulle.');
    [t1, b] = w({ton: 'serieux'}, 1868); assert.equal(b, 'Bulletin de 1868 : 7 naissances de 1859 à 1868. À Paris (5) et à Ussel (2). Soleil : les mariages (Paris).');
    [t1, b] = w({fen: 1}, 1866); assert.equal(t1.total, 2, 'une seule année'); [t1, b] = w({ton: 'serieux'}, 1830); assert.equal(t1.total, 0); assert.match(b, /rien de 1821 à 1830/);
    /* le vent compare les 25 dernières années aux 25 d'avant : la famille passe d'Ussel (45,55° nord) à Paris (48,86° nord), 3,3° × 111,2 = 368 km tout droit vers le nord */
    const V1 = lignes([['Ussel (Corrèze)', 1835, 'naissance', 6], ['Paris', 1865, 'naissance', 6]]), sv = {kind: 'vhmeteo', o: {}, rows: V1}, Gv = X.parLieu(sv, X.lieux(sv, V1.map(r => r.place))), v = X.temps(Gv, option('vhmeteo', {}), 1868).vent; assert.ok(v, 'du vent'); pres(v.km, 367.5, 2, 'la longueur du chemin'); assert.match(X.bulletin(X.temps(Gv, option('vhmeteo', {}), 1868), option('vhmeteo', {})), /vent du sud : la famille file vers le nord\./);
    assert.equal(X.temps(Gv, option('vhmeteo', {vent: 'non'}), 1868).vent, null);
    /* un bulletin écrit à la main remplace celui de l'app cette année-là, pas les autres */
    const main = an => dit({...M.spec('vhmeteo'), o: {...M.spec('vhmeteo').o, an: String(an)}, bulletins: [{year: '1868', text: 'Grand beau temps sur les berceaux.'}]}); assert.ok((await main(1868)).includes('Grand beau temps sur les berceaux.')); assert.ok(!(await main(1870)).includes('Grand beau temps')); assert.ok((await main(1868)).includes('il n’a pas plu ce jour-là'));
}

/* ─── Le dessin à plat : ce qu'il montre doit être vrai ─── */
const point = (svg, c) => { const m = svg.match(new RegExp(`data-pc="${c}"[^>]*>(?:<title>[^<]*</title>)?<path d="M(-?[\\d.]+) (-?[\\d.]+)`)); assert.ok(m, `le morceau ${c}`); return [Number(m[1]), Number(m[2])]; };
/** trois lieux de Corrèze : la carte se rapproche toute seule ; « La France » la remontre entière */
const cadres = (kind, role) => async () => { const rows = lignes([['Tulle', 1800, 'naissance', 3], ['Ussel (Corrèze)', 1801, 'naissance', 3], ['Brive-la-Gaillarde', 1802, 'naissance', 3]]), loin = async cadre => { const {svg} = await M.corps({kind, o: {cadre, an: '1803'}, rows}, 900), [a, b] = ['tulle', 'ussel'].map(k => point(svg, `${role}:${k}`)); return Math.hypot(a[0] - b[0], a[1] - b[1]); }, auto = await loin(''), france = await loin('france'); assert.ok(auto > 3 * france, `Tulle – Ussel : ${Math.round(auto)} px de près, ${Math.round(france)} px dans toute la France`); };
/** chaque carré de lumière réunit de vraies communes : aucune n'est oubliée, aucune n'est comptée deux fois */
async function carres() {
    const po = X.population(); for (const [w, h, pas] of [[900, 811, 11.5], [390, 400, 6]]) { const G = X.cases(w, h, pas), B = new Set(G.B.map(b => b[0])); let dehors = 0, loin = 0; for (let i = 0; i < po.n; i++) if (/^97/.test(po.dep[i])) { loin++; assert.equal(G.c[i], -1, 'l’outre-mer n’est pas sur cette carte'); } else if (!B.has(G.c[i])) dehors++; assert.equal(dehors, 0, `${w} px : ${dehors} communes sans case`); assert.equal(loin, 112); assert.ok(G.B.length > 1000, `${G.B.length} cases`); }
    const N = X.habAn(po, 1876), G = X.cases(900, 811, 11.5), S = new Float64Array(G.nx * G.ny); let tout = 0; for (let i = 0; i < po.n; i++) if (G.c[i] >= 0 && N[i] > 0) { S[G.c[i]] += N[i]; tout += N[i]; } pres(S.reduce((a, b) => a + b, 0), tout, 1, 'le total des carrés est celui de la France'); assert.match((await dit({kind: 'vhsiecles', o: {an: '1876'}, rows: []})), new RegExp(`${(tout / 1e6).toFixed(1).replace('.', ',')} millions d’habitants`));
}
/** la nuit dessinée sur le globe est la vraie : un point est dans le noir quand le Soleil y est sous l'horizon */
async function ombre() {
    const dedans = (P, x, y) => P.reduce((n, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return n + (d ? 1 : 0); }, 0) % 2 === 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; let n = 0;
    for (const [lon, lat, rot, soleil] of [[10, 45, 0, [75, 22]], [-60, 10, 0, [-60, -23]], [120, -30, 25, [-50, 5]], [2, 47, 0, [2, 12]], [40, 60, -90, [130, 23]], [0, 0, 0, [179, 0]]]) {
        const A = X.face([lon, lat], rot), s = X.espace(...soleil); for (const k of [-.0157, -.1736]) { const P = X.ombreDe(A, s, k, 500, 400, 300); for (let i = 0; i < 400; i++) { const r = Math.sqrt((i + .5) / 400) * .985, a = i * 2.399963, x = Math.cos(a) * r, y = Math.sin(a) * r, z = Math.sqrt(1 - r * r), v = A.n.map((q, c) => q * z + A.d[c] * x + A.h[c] * y), haut = dot(v, s); if (Math.abs(haut - k) < .02) continue; n++; assert.equal(dedans(P, 500 + x * 300, 400 - y * 300), haut < k, `vue ${lon}, ${lat}, tournée de ${rot}° ; Soleil ${soleil} ; point ${x.toFixed(2)}, ${y.toFixed(2)}`); } }
    } return `${n} points`;
}

/** le bouton « 🔊 Lire le bulletin » : dans une fausse fenêtre, avec une fausse voix */
function voix() {
    const {sb, ext, K} = M, avant = {createElement: sb.document.createElement, MutationObserver: sb.MutationObserver, access: ext.access}, dits = []; let guette = null, bouton = null, kind = 'vhmeteo', bulletin = 'Bulletin de 1868 : grand beau temps.', arrets = 0;
    const fait = () => { const b = {style: {}, dataset: {}, at: {}, clic: null, isConnected: false, setAttribute(k, v) { b.at[k] = v; }, getAttribute: k => b.at[k] ?? null, addEventListener: (n, f) => { b.clic = f; }, remove() { b.isConnected = false; bouton = null; }}; return b; };
    const exp = {before: b => { b.isConnected = true; if (b.dataset.hbVoix) { assert.equal(bouton, null, 'un seul bouton'); bouton = b; } }}, dlg = {querySelector: s => (s === '[data-dg-expdlg]' ? exp : s === '[data-hb-voix]' ? bouton : null)}, prev = {closest: () => dlg, querySelector: s => (/bulletin/.test(s) && bulletin ? {textContent: bulletin} : null)}, api = {spec: () => ({kind})};
    Object.assign(sb, {setInterval: () => 1, clearInterval() {}, MutationObserver: class { constructor(f) { guette = f; } observe() {} disconnect() { guette = null; } }}); sb.document.createElement = fait; ext.access = {speak: s => { dits.push(s); return true; }, stop: () => { arrets++; }};
    try {
        K.vhmeteo.afterDraw(prev, api); K.vhmeteo.afterDraw(prev, api); assert.equal(bouton?.textContent, '🔊 Lire le bulletin'); bouton.clic(); assert.deepEqual(dits, ['Bulletin de 1868 : grand beau temps.']); assert.equal(bouton.textContent, '⏹ Arrêter la lecture'); bouton.clic(); assert.equal(arrets, 1); assert.equal(bouton.textContent, '🔊 Lire le bulletin');
        bulletin = 'Bulletin de 1869 : quelques gouttes sur Tulle.'; bouton.clic(); assert.equal(dits[1], bulletin, 'il lit le bulletin de l’année montrée'); kind = 'bar'; guette(); assert.equal(bouton, null, 'une autre sorte de dessin : le bouton s’en va'); assert.equal(arrets, 2, 'et la voix se tait');
        kind = 'vhmeteo'; bulletin = ''; K.vhmeteo.afterDraw(prev, api); assert.equal(bouton, null, 'pas de bulletin, pas de bouton');
    } finally { sb.document.createElement = avant.createElement; sb.MutationObserver = avant.MutationObserver; ext.access = avant.access; delete sb.setInterval; delete sb.clearInterval; }
}
/** le PHP qui lit la base : il ne fait que lire, il ne va pas sur Internet, il retire d'abord vivants et confidentiel (essayé à part sur une vraie petite base) */
function php() {
    const src = fs.readFileSync(path.join(H.RACINE, 'lib/diagram_haut_b.php'), 'utf8'), code = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''); assert.doesNotMatch(code, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|REPLACE INTO|CREATE)\b/); assert.doesNotMatch(code, /https?:|curl_|file_get_contents|fsockopen/);
    for (const f of ['dhb_globe', 'dhb_photos']) { const c = code.slice(code.indexOf(`function ${f}(`)); assert.ok(c.indexOf('dhb_hidden($pdo)') > 0 && c.indexOf('dhb_hidden($pdo)') < c.search(/SELECT/), `${f} : le confidentiel est retiré avant de lire`); assert.match(c.slice(0, c.indexOf('\n}\n')), /isset\(\$hid\[|array_intersect_key\(\$hid/); }
}

(async () => {
    await H.eprouve(t, M, SORTES, {pour: POUR, muets: MUETS, ordre: {vhglobe: false}}); // le globe : la première ligne du tableau est celle du dessin
    await H.donnees(t, FILES, SORTES, {quoi: LECTURES});
    await X.pret(); const veut = k => SORTES.includes(k);
    if (veut('vhsiecles')) { await t('les habitants : Tulle, Ussel, Paris, la Corrèze, comptés, entre deux recensements, avant 1876', population); await t('la nuit d’autrefois : « imaginé », « estimé », les villages et leurs habitants, avant et après', siecles); await t('les carrés de lumière : aucune commune oubliée, le compte est juste', carres); }
    if (veut('vhglobe')) { await t('l’heure et la date d’un acte, l’heure du soleil, l’heure de Paris, l’heure d’été, la hauteur du Soleil', heures); await t('le globe : l’évènement choisi, midi sans heure, l’heure choisie', globe); await t('le globe : la nuit dessinée est bien là où le Soleil est couché', ombre); }
    if (veut('vhlumieres')) { await t('les lumières : elles durent, s’éteignent, le film s’arrête sur un texte', lumieres); await t('les lumières : le cadre suit les lieux, « La France » la montre entière', cadres('vhlumieres', 'lumiere')); }
    if (veut('vhmeteo')) { await t('la météo : pluie, soleil, vent et bulletins, comptés à la main', meteo); await t('la météo : le cadre suit les lieux, « La France » la montre entière', cadres('vhmeteo', 'nom')); await t('le bouton « Lire le bulletin »', voix); }
    await t('le PHP du lot : lecture seule, rien en ligne, le confidentiel retiré d’abord', php);
    t.fin();
})().catch(e => { console.error(e); process.exit(1); });
