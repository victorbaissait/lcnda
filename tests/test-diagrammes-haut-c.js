'use strict';
/**
 * 🛰 Diagrammes vus d'en haut, lot C : la photo aérienne et le village (heritage-diagram-haut-c-def.js, heritage-diagram-haut-c.js, lib/diagram_haut_c.php).
 *   vhvillage · vhterres · vhespace · vhnoirblanc · vharbre : ce que chaque sorte doit tenir (tests/lib/diagrammes-haut.js), puis des calculs vérifiés à la main.
 * Node seulement, aucune demande sur Internet (les photos, le cadastre et les rues sont de fausses réponses). Une seule sorte : HAUT_SEUL=vhterres node tests/test-diagrammes-haut-c.js
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), H = require('./lib/diagrammes-haut.js');
const FILES = ['heritage-diagram-haut-c-def.js', 'heritage-diagram-haut-c.js'], TOUS = ['vhvillage', 'vhterres', 'vhespace', 'vhnoirblanc', 'vharbre'], SEUL = process.env.HAUT_SEUL, SORTES = SEUL ? TOUS.filter(k => SEUL.split(',').includes(k)) : TOUS;
const t = H.compteur(), M = H.monde({files: FILES}), X = M.ext.diagramHautC, J = H.J;
const POUR = {
    'vhvillage:forme.lat': {coupe: 'dessin'}, 'vhvillage:forme.lon': {coupe: 'dessin'}, 'vhespace.vitesse': {avance: .3},
    'vhterres:rows.who': {adv: true, qui: true}, 'vhterres:rows.place': {ordre: 'commune'}, 'vhterres:rows.prix': {adv: true, prix: true}, 'vharbre:rows.job': {adv: true, eMetier: true},
};
const MUETS = {
    ...Object.fromEntries(['vhterres.vif', 'vharbre.vif', 'vhespace.vif', 'vhvillage.vif', 'vhvillage.clair'].map(k => [k, 'sans photo, rien à raviver : essayé plus bas, avec de fausses photos'])), 'vhterres:rows.area': 'l’outil écrit un mot au hasard, qui n’est pas une surface : essayé plus bas',
    'vhnoirblanc.dates': 'l’exemple est un village imaginé : il ne donne jamais de date ; essayé plus bas, sur un vrai plan',
    'vharbre:rows.lat': 'la position ne sert qu’à choisir la photo : essayé plus bas, avec de fausses photos', 'vharbre:rows.lon': 'la position ne sert qu’à choisir la photo : essayé plus bas, avec de fausses photos',
};

/* ═════════ Lire un dessin : les points d'un tracé, un morceau, la réglette ═════════ */
const pres = (a, b, tol, quoi) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, `${quoi} : ${a} au lieu de ${b}`), net = s => String(s).replace(/[\u00a0\u202f]/g, ' ');
const aire = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), milieu = P => { const x = P.map(p => p[0]), y = P.map(p => p[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
/** les tracés d'un « d », point par point (les courbes : leurs bouts) */
function traces(d) {
    const out = []; let x = 0, y = 0, x0 = 0, y0 = 0, P = null; for (const [, c, a] of d.matchAll(/([MmLlHhVvZzCcQqAa])([^MmLlHhVvZzCcQqAa]*)/g)) {
        const n = (a.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number), r = c === c.toLowerCase(), pas = {m: 2, l: 2, h: 1, v: 1, c: 6, q: 4, a: 7}[c.toLowerCase()]; if (!pas) { x = x0; y = y0; continue; }
        for (let i = 0; i + pas <= n.length; i += pas) { const C = c.toLowerCase(), u = n[i + pas - 2], v = n[i + pas - 1]; if (C === 'h') x = v + (r ? x : 0); else if (C === 'v') y = v + (r ? y : 0); else { x = u + (r ? x : 0); y = v + (r ? y : 0); } if (C === 'm' && !i) { P = []; out.push(P); x0 = x; y0 = y; } P.push([x, y]); }
    } return out;
}
/** ce que contient un morceau */
const morceau = (svg, cle) => { const i = svg.indexOf(`<g data-pc="${cle}"`); assert.ok(i >= 0, `morceau absent : ${cle}`); let n = 0; for (const m of svg.slice(i).matchAll(/<(\/?)g\b[^>]*?(\/?)>/g)) { if (m[1]) n--; else if (!m[2]) n++; if (!n) return svg.slice(i, i + m.index); } throw new Error('morceau sans fin'); };
/** la plus grande forme d'un morceau */
const forme = (svg, cle) => [...morceau(svg, cle).matchAll(/ d="([^"]+)"/g)].flatMap(m => traces(m[1])).sort((a, b) => aire(b) - aire(a))[0];
/** la réglette : combien de points d'image pour un mètre */
const metre = svg => { const s = morceau(svg, 'echelle'), P = traces(/ d="([^"]+)"/.exec(s)[1])[0], [, n, u] = /([\d ]+) (km|m)$/.exec(net(H.textes(s + '</g>')[0])); return (Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0]))) / (Number(n.replace(/ /g, '')) * (u === 'km' ? 1000 : 1)); };
const dessin = (k, x = {}, W = 900) => M.corps(M.spec(k, x), W), dit = b => net([...H.textes(b.svg), ...J(b.foot || []).map(f => f.text)].join(' | ')); /* les mots du dessin, puis les notes dessous */
/** le Grand Pré de l'exemple, en mètres ; sa surface par la formule des lacets */
const PRE = '0,259 53,35 99,46 100,41 107,44 120,0 186,22 181,107 157,166 125,259 116,306 61,296 21,267'.split(' ').map(p => p.split(',').map(Number));
/** une ligne d'une terre carrée, posée à un endroit, de c mètres de côté */
const G0 = X.local(1.51, 45.38), carre = (x, y, c) => [[x - c / 2, y - c / 2], [x + c / 2, y - c / 2], [x + c / 2, y + c / 2], [x - c / 2, y + c / 2]], enTexte = P => P.map(p => { const [lon, lat] = G0.g(...p); return `${lat.toFixed(6)} ${lon.toFixed(6)}`; }).join(', '), lieuDe = (x, y) => { const [lon, lat] = G0.g(x, y); return {lat: String(lat), lon: String(lon)}; };

/* ═════════ Des calculs vérifiés à la main ═════════ */
async function surfaces() {
    const S = X.surfaceDe; pres(S('3,55 ha'), 35500, 1e-6, '3,55 ha'); pres(S('1 ha 20 a 35 ca'), 12035, 1e-6, '1 ha 20 a 35 ca'); pres(S('45 ares'), 4500, 1e-6, '45 ares'); pres(S('8500'), 8500, 0, '8500'); pres(S('850 m²'), 850, 0, '850 m²');
    /* l'arpent de Paris : 100 perches carrées de 18 pieds ; un pied vaut 0,324 839 4 m. La sétérée et les journaux changent avec la région */
    const arpent = 100 * (18 * .3248394) ** 2; pres(arpent, 3418.87, .01, 'l’arpent, à la main'); pres(S('12 arpents', 'paris'), 12 * arpent, 1, '12 arpents'); pres(X.uneMesure('paris:arpent').m2, arpent, .1, 'l’arpent des réglages');
    assert.ok(S('3 journaux', 'bretagne') > S('3 journaux', 'bourgogne'), 'un journal de Bretagne est plus grand que celui de Bourgogne'); for (const v of ['', 'abc', '0', '-5', null, undefined, '1e12']) assert.equal(S(v, 'paris'), null, String(v));
    /* l'exemple : le contour écrit en latitudes et longitudes redonne la surface comptée en mètres */
    pres(aire(PRE), 35272, .5, 'le Grand Pré, à la main'); const {L} = X.terresDe(M.spec('vhterres'), M.V.vals(M.spec('vhterres'))), m2 = Object.fromEntries(L.map(e => [e.nom, e.m2])); pres(m2['Le Grand Pré'], aire(PRE), 35, 'le Grand Pré, à un millième près (les coins sont écrits à 10 cm près)');
    for (const [nom, v] of Object.entries({'La Vigne haute': 15798, 'Champ du Moulin': 11268, 'Les Châtaigniers': 9235, 'Le Pré de l’étang': 7830, 'La Chènevière': 6578, 'Le Bois MAZAUD': 5152, 'Le Clos VALOMBRE': 3419})) pres(m2[nom], v, v / 1000, nom);
    const b = await dessin('vhterres'); assert.match(net(b.desc), /^8 terres dessinées à la même échelle, 9,46 ha en tout : Le Grand Pré, 3,53 ha ; /);
    /* une case de 0,001° à 45,27° de latitude : 111,137 m sur 78,476 m */
    const un = (r, o = {}) => X.terresDe({kind: 'vhterres', o, rows: [].concat(r)}, M.V.vals({kind: 'vhterres', o})).L; pres(un({name: 'A', forme: '45.27 1.77, 45.27 1.771, 45.271 1.771, 45.271 1.77'})[0].m2, 111.137 * 78.476, 3, 'une case de degrés');
    assert.equal(un({name: 'A', forme: '120 x 80'})[0].m2, 9600); assert.equal(un({name: 'A', forme: '120 x 80', area: '1 ha'})[0].m2, 10000, 'la surface écrite l’emporte sur le calcul'); const f = un({name: 'A', area: '4 ha'})[0]; assert.ok(f.inconnue); pres(f.w, 200, 1e-6, 'une terre sans contour : un carré de même surface');
    assert.equal(un({name: 'Sans rien'}).length, 0); assert.match(dit(await dessin('vhterres', {rows: [{name: 'A', forme: '120 x 80'}, {name: 'Sans rien'}]})), /1 (ligne|terre)/, 'une ligne sans surface est annoncée');
}
async function memeEchelle() {
    /* la même échelle : points d'image au carré ÷ mètres carrés, le même nombre pour toutes, et c'est celui de la réglette */
    for (const [W, o] of [[900, {}], [390, {}], [900, {ordre: 'date'}], [900, {vh: {pf: 'debout'}}], [900, {adv: true, colonnes: 3}], [390, {adv: true, colonnes: 2}]]) {
        const s = M.spec('vhterres', {o: {remplir: 'contour', ombreP: false, ...o}}), b = await M.corps(s, W), k = metre(b.svg), {L} = X.terresDe(s, M.V.vals(s)); assert.equal(L.length, 8);
        L.forEach(e => pres(Math.sqrt(aire(forme(b.svg, `terre:${e.cle}`)) / e.m2) / k, 1, .02, `${e.nom} ${W} ${JSON.stringify(o)}`));
    }
    /* l'ordre choisi */
    const ordre = async o => { const s = M.spec('vhterres', {o}); return J(X.terresDe(s, M.V.vals(s)).L.map(e => e.nom)); }, R = M.spec('vhterres').rows; const g = await ordre({}); assert.equal(g[0], 'Le Grand Pré'); assert.equal(g[7], 'Le Clos VALOMBRE');
    assert.deepEqual(await ordre({ordre: 'date'}), [...R].sort((a, b) => a.year - b.year).map(r => r.name)); assert.equal((await ordre({ordre: 'proprio'}))[0], 'Le Clos VALOMBRE', 'Anne VALOMBRE vient d’abord'); assert.deepEqual((await ordre({ordre: 'commune'})).slice(0, 3), ['Les Châtaigniers', 'Le Pré de l’étang', 'Le Clos VALOMBRE'], 'Uzerche avant Vigeois, puis de la plus grande à la plus petite');
    /* l'étiquette */
    assert.match(dit(await dessin('vhterres')), /3,53 ha · dot, 1812/); assert.match(dit(await dessin('vhterres', {o: {mesure: 'anc'}})), /10,3 arpents de Paris/, '35 272 ÷ 3 418,87 = 10,32'); assert.match(dit(await dessin('vhterres', {o: {adv: true, prix: true, qui: true}})), /640 livres/); assert.doesNotMatch(dit(await dessin('vhterres')), /640 livres/);
}
function globe() {
    /* la Terre est une boule de 6 371 009 m : 1° vers le nord monte de R × sin 1° ; 1° vers l'est, à 45°, avance de R × cos 45° × sin 1° */
    const G = X.globe([2, 45]), R = 6371008.8, r = Math.PI / 180, [cx, cy] = G.m(2, 45); pres(cx, 0, 1e-6, 'le milieu'); pres(cy, 0, 1e-6, 'le milieu'); pres(G.m(2, 46)[1], -R * Math.sin(r), 1, '1° au nord'); pres(R * Math.sin(r), 111189, 1, 'à la main'); pres(G.m(3, 45)[0], R * Math.cos(45 * r) * Math.sin(r), 1, '1° à l’est');
    pres(G.m(2, 44)[1], R * Math.sin(r), 1, '1° au sud'); pres(G.m(2 + 180, 45)?.[0] ?? -1, -1, 0, 'l’autre côté de la Terre ne se voit pas'); assert.equal(G.m(2, -46), null, 'plus d’un quart de tour'); assert.ok(G.m(2, -44)); assert.ok(G.g(R * 1.01, 0).every(Number.isNaN), 'hors de la boule : l’espace');
    for (const p of [[2, 45], [1.51, 45.4], [-4, 48], [9, 42], [30, 10], [-60, 20]]) { const m = G.m(...p), q = G.g(...m); pres(q[0], p[0], 1e-7, 'aller et retour'); pres(q[1], p[1], 1e-7, 'aller et retour'); }
    /* près de la maison, la boule et le plan disent la même chose */
    const L = X.local(2, 45); for (const [x, y] of [[100, 0], [0, 100], [-70, 40]]) { const a = G.m(...L.g(x, y)); pres(a[0], x, .5, 'x'); pres(a[1], y, .5, 'y'); }
}
async function film() {
    const H1 = [16, 14, 12, 9.4, 5], f = (a, v = '', r = false) => X.allure(a, H1, v, r); for (const v of ['', 'douce', 'rapide']) {
        const L = Array.from({length: 201}, (_, i) => f(i / 200, v)); pres(L[0].l, 16, 1e-9, 'le départ'); pres(L[200].l, 5, 1e-9, 'l’arrivée'); pres(L[200].f, 1, 1e-9, 'la fin est affichée'); assert.equal(L[0].f, 0); L.forEach((e, i) => { if (i) { assert.ok(e.l <= L[i - 1].l + 1e-9, `${v} : on ne remonte jamais`); assert.ok(L[i - 1].l - e.l < .6, `${v} : pas de saut`); } });
        const arrets = H1.slice(1, -1).filter(h => L.filter(e => Math.abs(e.l - h) < 1e-9).length > 3).length; assert.equal(arrets, v === 'rapide' ? 0 : 3, `${v} : les arrêts`);
    }
    const R = Array.from({length: 201}, (_, i) => f(i / 200, '', true)); pres(R[200].l, 16, 1e-9, 'le retour finit où il a commencé'); assert.ok(Math.min(...R.map(e => e.l)) < 5.0001, 'il est passé par la maison');
    /* les arrêts : du plus haut au plus bas, dans l'ordre, avec leurs textes ; la réglette dit la vraie taille */
    const n = async o => H.cles((await dessin('vhespace', {o})).svg).filter(k => k.startsWith('arret:')).map(k => k.slice(6)); assert.deepEqual(await n({}), ['terre', 'pays', 'departement', 'commune', 'maison']); assert.deepEqual(await n({arPays: false, arDep: false}), ['terre', 'commune', 'maison']); assert.deepEqual(await n({adv: true, depart: 'europe', arrivee: 'village'}), ['europe', 'pays', 'departement', 'commune', 'village']);
    const echelle = async a => 900 / metre((await dessin('vhespace', {o: {avance: a}})).svg), larg = []; for (const a of [0, .2, .4, .6, .8]) larg.push(await echelle(a)); larg.forEach((v, i) => i && assert.ok(v < larg[i - 1] * 1.001, `on descend : ${larg.map(Math.round)}`)); assert.ok(larg[0] > 6e6, 'au départ, la Terre entière tient dans l’image'); assert.ok(larg[4] < 700, 'à la fin, on voit la maison');
    /* une affiche : cinq ronds ; la vitesse choisie donne la durée du film */
    const A = await dessin('vhespace', {o: {vue: 'affiche'}}); assert.equal(H.cles(A.svg).filter(k => k.startsWith('rond:')).length, 5); for (const [v, s] of [['', 14], ['douce', 24], ['rapide', 8]]) { await dessin('vhespace', {o: {vitesse: v}}); assert.equal(X.duree(), s); }
}
async function plan() {
    /* un plan gardé : des décimètres, en pas relatifs ; relu, il redonne les mêmes maisons */
    assert.equal(X.ecrirePlan([['m1850', [[0, 0], [10, 0], [10, 8.04], [0, 8]]]]), 'm1850:0 0 100 0 0 80 -100 0'); const lu = X.lirePlan({b: 'm1850:0 0 100 0 0 80 -100 0;e:0 0 50 0 0 50', lat: 45, lon: 2, m: 300}); assert.deepEqual(J(lu.maisons[0].P), [[0, 0], [10, 0], [10, 8], [0, 8]]); assert.deepEqual([lu.maisons[0].an, lu.maisons[0].t, lu.maisons[1].t], [1850, 'maison', 'eglise']);
    for (const p of [null, 'x', {b: 3}, {b: 'm:1 2', lat: 'a', lon: 2}]) assert.equal(X.lirePlan(p), null);
    /* les maisons reçues : trop petites, sans forme ou trop loin, elles ne sont pas gardées ; les plus proches d'abord */
    const it = (h, an, x, y, c) => [h, an, carre(x, y, c).flatMap(p => G0.g(...p))], recu = [it('m', 1850, 60, 0, 20), it('m', 0, 0, 0, 10), it('m', 1900, 5, 5, 1), it('e', 1500, -60, -60, 16), it('m', 1900, 900, 0, 12), ['m', 1900, [1.5, 45.3, 1.6, 45.4]], ['m', 1900, null], ['m', 1900, [1, 2, 'a', 4, 5, 6]], null];
    const p = X.planDepuis(recu, [1.51, 45.38], 200); assert.deepEqual(p.b.split(';').map(s => s.split(':')[0]), ['m', 'm1850', 'e1500']); assert.ok(!p.coupe); pres(aire(X.lirePlan({...p, lat: 45.38, lon: 1.51, m: 200}).maisons[1].P), 400, 4, 'une maison de 20 m de côté');
    assert.equal(X.planDepuis(null, [1.51, 45.38], 200).b, ''); const ligne = {type: 'LineString', coordinates: Array.from({length: 21}, (_, i) => G0.g(i * 100 - 1000, 0))}, r = X.ruesDepuis([{geometry: ligne, properties: {layer: 'street', k: 'rue'}}, {geometry: ligne, properties: {layer: 'water', k: 'river'}}, {geometry: ligne, properties: {layer: 'autre'}}], [1.51, 45.38], 200);
    const rue = X.lirePlan({b: 'm:0 0 50 0 0 50', ...r, lat: 45.38, lon: 1.51, m: 200}); assert.equal(rue.rues.length, 1); assert.equal(rue.eaux.length, 1); assert.equal(rue.rues[0].w, 6); pres(dist(rue.rues[0].P[0], rue.rues[0].P[1]), 600, 1, 'une rue de 2 km : seulement les tronçons qui passent dans le plan (de −300 à 300 m)');
    /* mes maisons : celle qui est sous le point est montrée, à sa place et à l'échelle ; sa date est la vraie, jamais une date imaginée */
    const rows = [{num: '1', name: 'Maison MAZAUD', ...lieuDe(1, 1), hab: '6', year: '1836', color: ''}, {num: '2', name: 'Ferme VALOMBRE', ...lieuDe(63, 2), hab: '', year: '', color: ''}, {num: '3', name: 'Très loin', ...lieuDe(9000, 0), hab: '', year: '', color: ''}], o = {lieu: 'Essai', plan: {src: 'ign', nom: 'Essai', lat: 45.38, lon: 1.51, m: 200, ...p}, large: 240, adv: true, habitants: true, dates: true};
    const b = await dessin('vhnoirblanc', {rows, o}), k = metre(b.svg), A = forme(b.svg, 'montree:maison-mazaud'), F = forme(b.svg, 'montree:ferme-valombre'); pres(aire(A) / k ** 2, 100, 4, '10 m de côté'); pres(aire(F) / k ** 2, 400, 10, '20 m de côté'); pres(dist(milieu(A), milieu(F)) / k, 60, 1, 'à 60 m l’une de l’autre'); assert.match(dit(b), /6 habitants en 1836/); assert.match(dit(b), /construite en 1850/); assert.doesNotMatch(dit(b), /Très loin/);
    assert.match(net(b.desc), /3 maisons/); assert.deepEqual(J(b.foot).filter(f => f.k === 'src').map(f => f.keep), [true], 'le crédit de l’IGN reste'); assert.doesNotMatch(dit(await dessin('vhnoirblanc', {o: {adv: true, dates: true}})), /construite|vers 1/, 'un village imaginé ne donne aucune date');
}
async function decoupes() {
    /* un cercle de 300 m de rayon ; une parcelle ; une forme dessinée : la réglette dit la même chose */
    const tour = b => { const P = forme(b.svg, 'contour'), k = metre(b.svg); return [aire(P) / k ** 2, k]; }; for (const W of [900, 390]) pres(tour(await dessin('vhvillage', {o: {coupe: 'cercle', rayon: 300, adv: true}}, W))[0] / (Math.PI * 300 ** 2), 1, .02, 'le cercle');
    pres(tour(await dessin('vhvillage', {o: {coupe: 'parcelle'}}))[0] / aire(PRE), 1, .02, 'le Grand Pré'); const L = carre(0, 0, 400), rows = [{name: 'Ici', sorte: 'maison', ...lieuDe(100, 50), texte: '', taille: '', geo: ''}, {name: 'Là', sorte: 'maison', ...lieuDe(-100, 50), texte: '', taille: '', geo: ''}];
    const b = await dessin('vhvillage', {rows, forme: L.map(p => lieuDe(...p)), o: {coupe: 'dessin', adv: true, repS: 'rond'}}); pres(tour(b)[0] / 160000, 1, .02, 'un carré de 400 m'); const c = n => milieu(forme(b.svg, 'repere:' + n)); pres(dist(c('ici'), c('la')) / metre(b.svg), 200, 3, 'deux maisons à 200 m');
    /* le passage de 1950 à aujourd'hui : l'un, puis les deux, puis l'autre ; à la fin, il revient où on a dit */
    const quoi = async o => { const s = (await dessin('vhvillage', {o})).svg; return ['avant', 'apres', 'curseur'].filter(x => H.cles(s).includes(x)).join(' '); }; assert.equal(await quoi({avance: 0}), 'avant'); assert.equal(await quoi({avance: .4}), 'avant apres curseur'); assert.equal(await quoi({avance: .75}), 'apres'); assert.equal(await quoi({annee: '1950'}), 'avant'); assert.equal(await quoi({annee: 'auj'}), 'apres');
    const ou = async o => milieu(traces(/ d="([^"]+)"/.exec(morceau((await dessin('vhvillage', {o})).svg, 'curseur'))[1])[0])[0]; pres(await ou({}), milieu(forme((await dessin('vhvillage')).svg, 'contour'))[0], 1, 'à la fin, au milieu de la commune'); assert.ok(await ou({adv: true, arret: .8}) !== await ou({adv: true, arret: .2}));
    /* ce qui manque est dit, avec quoi faire */
    for (const [x, r] of [[{o: {lieu: 'Zzzzz'}}, /Je ne trouve pas la commune Zzzzz/], [{o: {coupe: 'dessin'}, forme: []}, /au moins trois points/], [{o: {coupe: 'parcelle'}, rows: []}, /Aucune parcelle n’a de contour/], [{o: {lieu: ''}, rows: []}, /Écris le nom de ta commune dans « 🎛️ Réglages → La commune »/], [{o: {coupe: 'cercle', centre: 'Nulle part', adv: true}}, /Centre pas trouvé : écris le nom d’un repère/]]) assert.match(dit(await dessin('vhvillage', x)).replace(/ \| /g, ' '), r);
}
async function arbre() {
    /* une case par ancêtre : le père à gauche, la mère à droite, l'enfant au milieu, une rangée plus bas */
    const R = M.spec('vharbre').rows, nom = new Map(R.map(r => [Number(r.sosa), r.name])), cle = n => 'case:' + nom.get(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); for (const [o, W] of [[{}, 900], [{}, 390], [{forme: 'carre'}, 900], [{gens: 3}, 900]]) {
        const {svg} = await dessin('vharbre', {o}, W), n = o.gens === 3 ? 7 : 15, c = i => milieu(traces(/<clipPath[^>]*><path d="([^"]+)"/.exec(morceau(svg, cle(i)))[1]).flat()); assert.equal(H.cles(svg).filter(k => k.startsWith('case:')).length, n); for (let i = 1; i * 2 + 1 <= n; i++) { const [e, p, m] = [i, i * 2, i * 2 + 1].map(c); assert.ok(p[0] < m[0]); pres(e[0], (p[0] + m[0]) / 2, 1, 'l’enfant entre ses parents'); assert.ok(e[1] > p[1] && e[1] > m[1], 'la personne en bas'); }
    }
    /* le lieu choisi, avec son année ; quelqu'un qu'on ne connaît pas garde sa place */
    for (const [lieuDe1, r] of [['', /Lucie, 1921 \| Meymac/], ['mariage', /Lucie, 1945 \| Tulle/], ['deces', /Lucie, 1999 \| Ussel/], ['maison', /Lucie, 1950 \| Meymac/]]) assert.match(dit(await dessin('vharbre', {o: {lieuDe: lieuDe1}})), r);
    const sans2 = await dessin('vharbre', {rows: R.filter(r => Number(r.sosa) !== 2)}); assert.ok(H.cles(sans2.svg).includes('case:s2')); assert.doesNotMatch(dit(sans2), /Pierre/); assert.match(sans2.desc, /14 cases/); assert.match(dit(await dessin('vharbre', {rows: [...R, {sosa: '', name: 'Paul DURAND', what: 'naissance', place: 'Tulle'}]})), /1 ligne sans numéro/);
}

/* ═════════ Un clic : les photos, les maisons (de fausses réponses, jamais Internet) ═════════ */
const MAIRIES = {19285: [45.3796, 1.5163], 19136: [45.5367, 2.1466], 19272: [45.2694, 1.768], 19275: [45.5456, 2.3119]}, NOMS = /MAZAUD|LACOMBE|DURAND|VALOMBRE|Lucie|Pierre|Grand Pr|Vigne/i;
function enLigne() {
    const appels = [], rue = {type: 'Feature', properties: {layer: 'street', k: 'rue'}, geometry: {type: 'LineString', coordinates: [[-90, 30], [90, 30]].map(p => X.local(1.5163, 45.3796).g(...p))}}, bord = {type: 'Feature', properties: {layer: 'boundary'}, geometry: {type: 'Polygon', coordinates: [[...carre(0, 0, 5000), carre(0, 0, 5000)[0]].map(p => X.local(1.5163, 45.3796).g(...p))]}};
    const api = async (action, q) => { appels.push([action, J(q)]); if (action === 'diagram_haut_c' && q.what === 'village') { const m = MAIRIES[q.insee]; if (!m) throw new Error('Mairie inconnue.'); return {ok: true, lat: m[0], lon: m[1]}; } if (action === 'diagram_haut_c' && q.what === 'maisons') { const c = [Number(q.lon), Number(q.lat)], l = X.local(...c); return {ok: true, items: [[0, 0, 12], [40, 10, 9], [-30, 35, 10]].map(([x, y, d], i) => ['m', 1800 + i * 10, carre(x, y, d).flatMap(p => l.g(...p))])}; } if (action === 'cl_streets') return {ok: true, features: q.insee ? [bord] : [rue]}; throw new Error('route inconnue ' + action); };
    const P = H.monde({files: FILES, internet: true, api}); const vrai = P.V.terre.moteur.data; P.V.terre.moteur.data = (c, type) => vrai(c, type).replace(/=+$/, '') + 'A'.repeat(Math.round(c.width * c.height * .55)); /* une vraie photo pèse à peu près un demi-signe par point */ return {P, appels, A: P.ext.diagramHautC.ACTIONS};
}
async function photos() {
    const {P, appels, A} = enLigne(), attendu = {vhvillage: [2, /1950 à 1965 : IGN/], vhterres: [7, /Photo aérienne : IGN/], vhespace: [6, /Photo aérienne : IGN/], vharbre: [null, /Photo aérienne : IGN/]}, bilan = [];
    for (const k of SORTES.filter(x => attendu[x])) {
        const s = P.spec(k), avant = H.pareil((await P.corps(s, 900)).svg), n0 = P.demandes.length, dits = [], r = await A[k].photos(s, x => dits.push(x)); Object.assign(s.o, J(r.o)); r.rows?.(s); const n1 = P.demandes.length, im = Object.values(s.o.vhImgs), ko = JSON.stringify(s).length;
        assert.ok(n1 > n0, 'des images sont demandées'); if (attendu[k][0]) assert.equal(im.length, attendu[k][0], `${k} : combien d’images`); assert.ok(ko < 1.5e6, `${k} : ${Math.round(ko / 1000)} Ko, plus que ce que le serveur garde`); assert.ok(dits.some(x => /^Photo 1 sur/.test(x)), 'l’avancement est dit'); assert.match(r.dit, /[Pp]hotos? /);
        const b = await P.corps(s, 900); assert.notEqual(H.pareil(b.svg), avant); assert.ok(b.foot.some(f => f.k === 'src' && f.keep === true && attendu[k][1].test(f.text)), `${k} : le crédit de la photo`); assert.equal(P.demandes.length, n1, 'dessiner ne demande rien'); assert.equal(H.pareil((await P.corps(s, 900)).svg), H.pareil(b.svg), 'toujours pareil');
        const encore = await A[k].photos(s, () => {}); assert.equal(P.demandes.length, n1, `${k} : un deuxième clic ne redemande pas ce qu’on a`); assert.equal(Object.keys(encore.o.vhImgs).length, im.length); const sans = await A[k]['sans-photos'](s); assert.equal(sans.o.vhImgs, null); bilan.push(`${k} ${im.length} images, ${n1 - n0} morceaux`);
        for (const [cle, V3] of [['vif', [0, .2, 1]], ...(k === 'vhvillage' ? [['clair', [-1, 0, .6]]] : [])]) { const L = []; for (const v of V3) L.push(H.pareil((await P.corps({...s, o: {...s.o, adv: true, [cle]: v, ...(k === 'vhespace' ? {avance: .5} : {})}}, 900)).svg)); assert.equal(new Set(L).size, 3, `${k}.${cle} : les photos ravivées`); }
        if (k === 'vharbre') { const s2 = P.spec(k); s2.rows = s2.rows.filter(x => x.sosa === 1); const cas = async (lat, lon) => { const n = P.demandes.length, x = J(s2); x.rows.forEach(l => { l.lat = lat; l.lon = lon; }); await A[k].photos(x, () => {}); return P.demandes.slice(n).join(); }; const a = await cas(47, 2), b2 = await cas(47.2, 2), c2 = await cas(47, 2.3); assert.equal(new Set([a, b2, c2]).size, 3, 'la photo suit la latitude et la longitude'); }
    }
    /* seule une place est envoyée : ni nom, ni date */
    P.demandes.forEach(u => assert.match(u, /^https:\/\/(data\.geopf\.fr\/wmts\?|gibs\.earthdata\.nasa\.gov\/wmts\/)/)); assert.doesNotMatch(decodeURIComponent(P.demandes.join(' ')) + JSON.stringify(appels), NOMS); appels.forEach(([a, q]) => assert.ok(['diagram_haut_c', 'cl_streets'].includes(a) && Object.keys(q).every(x => ['what', 'insee', 'bbox', 'lat', 'lon', 'm'].includes(x)), `${a} ${JSON.stringify(q)}`));
    /* pour un invité, rien ne part */
    const n = P.demandes.length; P.sb.Image = class {}; P.sb.window.LCNDA_GUEST = true; assert.ok(P.V.terre.invite()); for (const k of SORTES.filter(x => attendu[x])) await assert.rejects(A[k].photos(P.spec(k), () => {}), /consultation/); assert.equal(P.demandes.length, n); return bilan.join(' · ');
}
async function vraiPlan() {
    const {P, A} = enLigne(), s = P.spec('vhnoirblanc'), r = await A.vhnoirblanc.maisons(s, () => {}); Object.assign(s.o, J(r.o)); assert.equal(s.o.plan.b.split(';').length, 3); assert.match(r.dit, /ne sera plus demandé/); const b = await P.corps(s, 900); assert.match(b.desc, /3 maisons/); assert.doesNotMatch(dit(b), /imaginé/i);
    assert.deepEqual(J(b.foot).filter(f => f.k === 'src').map(f => f.keep), [true, true]); assert.match(b.foot.map(f => f.text).join(' '), /IGN, BD TOPO.*OpenStreetMap/); const vide = await A.vhnoirblanc['sans-maisons'](s); assert.equal(vide.o.plan, null); assert.equal(P.demandes.length, 0, 'tout passe par l’app');
}

/* ═════════ Les mots qui mènent aux diagrammes, la durée des films ═════════ */
async function mots() {
    const su = q => M.ext.diagramAssistantWords.find(w => w.rx.test(` ${q} `))?.kind, dits = {vhespace: ['un film qui descend de l espace jusqu a ma maison', 'zoomer jusqu au toit de la maison'], vharbre: ['un arbre avec les villages vus d avion', 'mon arbre en photos aeriennes'], vhnoirblanc: ['le plan du village en noir et blanc', 'seulement les maisons'], vhterres: ['mes terres a la meme echelle', 'comparer les parcelles de la famille'], vhvillage: ['la photo aerienne de ma commune', 'decouper mon village vu du ciel', 'mon village en 1950']};
    for (const k of SORTES) dits[k].forEach(q => assert.equal(su(q), k, q)); assert.equal(su('les prenoms les plus donnes'), undefined); assert.ok(M.ext.diagramAssistantWords.filter(w => TOUS.includes(w.kind)).every(w => w.reason && w.first));
    const Z = H.monde({files: FILES}), B = {}; Z.ext.animeConstruit = {BUILD: B}; Z.sb.console = {...console, warn() {}, error() {}}; /* il est lu une deuxième fois */ vm.runInContext(fs.readFileSync(path.join(H.RACINE, 'assets/js', FILES[0]), 'utf8'), Z.sb); assert.deepEqual(Object.keys(B).sort(), [...TOUS].sort()); TOUS.forEach(k => assert.ok(B[k] >= 8 && B[k] <= 24, k)); await Z.corps(Z.spec('vhespace', {o: {vitesse: 'douce'}}), 900); assert.equal(B.vhespace, 24, 'la durée suit la vitesse choisie');
}

/* ═════════ « Partir des données » : ce que répondent le cadastre, les recensements et les actes ; des vivants (1, 3) sont dedans pour voir que la page les refuse aussi ═════════ */
const champ = (lon, lat, d) => ({type: 'Polygon', coordinates: [[[lon, lat], [lon + d, lat], [lon + d, lat + d], [lon, lat + d], [lon, lat]]]}), qui = (id, name, role, from) => ({id, name, role, from, to: ''}), parcelle = (section, numero, lieu_dit, surface_m2, nature, people, geometry) => ({title: `${section} ${numero}`, insee: '19272', commune: 'Tulle', section, numero, lieu_dit, surface_m2, nature, people, geometry});
const PARCELLES = {items: [parcelle('A', '12', 'Le Grand Pré', 8750, 'pré', [qui(4, 'Paul MAZAUD', 'propriétaire', '1921')], champ(1.77, 45.27, .001)), parcelle('B', '7', 'Lieusecret', 100, 'bois', [qui(1, 'Vivien SECRETVIVANT', 'propriétaire', '2005')], champ(1.78, 45.27, .001)), parcelle('B', '8', 'Lieusecret', 100, 'bois', [qui(9, 'Zoé CONFIDENTIELLE', 'propriétaire', '1901')], null),
    parcelle('B', '9', 'Lieusecret', 100, 'bois', [qui(0, 'Lucie VIVANTEMERE', '', '2001')], null), parcelle('C', '3', '', null, 'vigne', [qui(0, 'Lucie VIVANTEMERE', '', '2001'), qui(8, 'Louis MAZAUD', 'achat', '12/03/1891')], null)]};
const maison = (house, name, role, age, pid) => ({house, year: 1921, place: house === '1' ? '3 rue du Trech, Tulle, Corrèze' : 'Tulle, Corrèze', name, role, age, occ: '', pid}), MENAGES = {rows: [maison('1', 'Paul MAZAUD', 'chef', 31, 4), maison('1', 'Anne LACOMBE', 'femme', 26, 5), maison('1', 'Personne vivante', 'fille', null, 0), maison('1', 'Lucie VIVANTEMERE', 'fille', 2, 3), maison('2', 'Louis MAZAUD', 'chef', 61, 8)]};
const ACTES = {rows: [{who: 'Louis MAZAUD', year: 1891, what: 'Achat', text: 'Achat d’une vigne de deux arpents au prix de trois cents livres tournois', place: 'Tulle, Corrèze'}, {who: 'Pierre MAZAUD', year: 1860, what: 'Partage', text: 'Partage : un pré de 3 journaux et un bois de 45 ares', place: 'Ussel, Corrèze'}, {who: 'Marc LACOMBE', year: 1900, what: 'Bail', text: 'Bail d’une maison', place: 'Ussel, Corrèze'}], parcels: []};
const QUOI = w => ({cadastre_parcels: PARCELLES, households: MENAGES, deeds: ACTES})[w], prendre = (L, ...c) => J(L).map(r => c.map(k => r[k]).join(' ').trim());
async function partir(N) {
    const p = async (k, s) => (await N.K[k].app.fill(N.spec(k), s)), veut = k => SORTES.includes(k);
    /* cinq ancêtres sont nés à Figeac, quatre à Tulle, deux à Ussel ; le plus ancien est né à Tulle en 1828 */
    if (veut('vhvillage')) { const a = await p('vhvillage', 'most'); assert.equal(a.o.lieu, 'Figeac'); assert.deepEqual(prendre(a.rows, 'name', 'texte'), ['Figeac de 1870 à 1999']); const b = await p('vhvillage', 'old'); assert.equal(b.o.title, 'Tulle, le village de Pierre MAZAUD'); assert.equal(b.o.geo.insee, '19272'); assert.deepEqual(prendre(b.rows, 'name', 'sorte', 'texte'), ['Pierre MAZAUD maison naissance en 1828', 'Le Grand Pré parcelle en 1921']); assert.equal(b.o.vhImgs, undefined); }
    if (veut('vhterres')) { assert.deepEqual(prendre((await p('vhterres', 'parcelles')).rows, 'name', 'who', 'area', 'acte', 'year', 'nature'), ['Le Grand Pré Paul MAZAUD 8750 m² propriétaire 1921 pre', 'C 3 Louis MAZAUD  achat 1891 vigne']); assert.deepEqual(prendre((await p('vhterres', 'actes')).rows, 'name', 'who', 'place', 'area', 'acte', 'year', 'prix'), ['Vigne Louis MAZAUD Tulle 2 arpents Achat 1891 300 livres tournois', 'Pré Pierre MAZAUD Ussel 3 journaux Partage 1860', 'Bois Pierre MAZAUD Ussel 45 ares Partage 1860']); }
    if (veut('vhnoirblanc')) { const a = await p('vhnoirblanc', 'census'); assert.equal(a.o.title, 'Tulle, recensement de 1921'); assert.deepEqual(prendre(a.rows, 'num', 'name', 'hab', 'year'), ['1 3 rue du Trech 2 1921', '2 Louis MAZAUD 1 1921'], 'les deux personnes vivantes ne sont pas comptées'); assert.equal((await p('vhnoirblanc', 'home')).o.lieu, 'Figeac', '16 faits à Figeac, 13 à Ussel, 11 à Tulle'); }
    if (veut('vharbre')) { const a = await p('vharbre', 'sosa'); assert.deepEqual(prendre(a.rows.filter(r => r.what === 'naissance'), 'sosa', 'name', 'place', 'year'), ['2 Jean MAZAUD Tulle 1920', '4 Paul MAZAUD Tulle 1890', '5 Anne LACOMBE Ussel 1895', '6 Luc DURAND Figeac 1915', '7 Rose VALOMBRE Figeac 1918', '8 Louis MAZAUD Tulle 1860', '10 Marc LACOMBE Ussel 1866', '11 Eva DURAND Figeac 1870', '12 Léon DURAND Figeac 1880', '13 Marthe VALOMBRE Figeac 1884', '16 Pierre MAZAUD Tulle 1828']); assert.deepEqual(prendre(a.rows.filter(r => r.what === 'mariage' && ['2', '8'].includes(r.sosa)), 'name'), [], 'un mariage avec une personne vivante ou confidentielle n’est pas montré'); assert.equal(a.rows.length, 32); }
    if (veut('vhespace')) { const a = await p('vhespace', 'maison'); assert.deepEqual([a.o.lieu, a.o.finNom, a.o.finDate, a.o.geo.dep], ['Figeac', 'La famille DURAND', 'de 1870 à 1999', 'Lot']); const b = await p('vhespace', 'ancien'); assert.deepEqual([b.o.lieu, b.o.finNom, b.o.finDate, b.o.geo.dep], ['Tulle', 'Pierre MAZAUD', 'naissance en 1828', 'Corrèze']); }
}

(async () => {
    const pour = (...L) => L.some(k => SORTES.includes(k));
    await H.eprouve(t, M, SORTES, {pour: POUR, muets: MUETS});
    if (pour('vhterres')) { await t('les surfaces, comptées à la main', surfaces); await t('les terres sont toutes à la même échelle, celle de la réglette', memeEchelle); }
    if (pour('vhespace')) { await t('la Terre vue de l’espace : une boule, sans raccord jusqu’au toit', globe); await t('le film : il descend, il s’arrête où on a dit, il dure ce qu’on a choisi', film); }
    if (pour('vhnoirblanc')) await t('le plan des maisons : gardé court, relu juste, à l’échelle', plan);
    if (pour('vhvillage')) await t('les découpes à l’échelle, le passage de 1950 à aujourd’hui, les phrases qui aident', decoupes);
    if (pour('vharbre')) await t('l’arbre des villages : chacun à sa place, le lieu choisi', arbre);
    if (pour('vhvillage', 'vhterres', 'vhespace', 'vharbre')) await t('les photos : sur un clic, gardées, pas trop lourdes, leur crédit reste, aucun nom ne part', photos);
    if (pour('vhnoirblanc')) await t('les vraies maisons : sur un clic, gardées, leur crédit reste', vraiPlan);
    await t('« Je veux représenter… » et la durée des films', mots);
    const N = await H.donnees(t, FILES, SORTES, {quoi: QUOI}); await t('« Partir des données » : les lignes, vérifiées à la main sur la petite base', () => partir(N));
    t.fin();
})();
