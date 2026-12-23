'use strict';
/**
 * 🧶 Diagrammes étonnants, lot d « Du papier et du fil » (assets/js/heritage-diagram-etonnants-d-def.js et heritage-diagram-etonnants-d.js) :
 *    🪢 cordes à nœuds, 🧣 écharpe, 🪡 frise brodée, 🧾 le portrait en noms (habillage du Calligramme), 🧵 les matières (toutes les sortes).
 *     node tests/test-diagrammes-etonnants-d.js        (Node seulement, sans navigateur ni PHP)
 *  Vérifie : la déclaration, le chargement en deux temps, chaque réglage à 900 et 390 px, le même dessin deux fois de suite, les morceaux
 *  (tout ce qui se voit est dans un morceau, clés uniques, clés stables quand on change l'ordre), les formes permises, les données vides ou
 *  piégées, « Partir des données » sans vivant ni fiche confidentielle, le mouvement, des calculs refaits à la main, et surtout :
 *  sans o.look et sans o.matiere, aucun diagramme de l'app ne change d'un octet.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const DEF = 'heritage-diagram-etonnants-d-def.js', GROS = 'heritage-diagram-etonnants-d.js', TARD = 'heritage-diagram-tard.js';

/* toutes les sortes de l'app, comme index.php les charge (sans les autres lots « étonnants » : leurs dessins ont leurs essais) */
const FILES = ['app-i18n.js', 'app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', ...[...src('index.php').matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1])]
    .filter((f, i, l) => l.indexOf(f) === i && f !== 'app-diagrammes-onglet.js' && !/etonnants|cartes-mots|diagram-refaire/.test(f) && f !== TARD);
function bac(lot) {
    const store = new Map(), ecoute = {};
    const el = () => ({style: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, dataset: {}});
    const sb = {window: {}, console: {log() {}, warn() {}, info() {}, error: (...a) => sb.erreurs.push(a.map(String).join(' '))}, erreurs: [], setTimeout, clearTimeout, performance: {now: () => 0} /* une horloge arrêtée : les dessins bornés par le temps (réseau) sont comparables */, Intl, Math, JSON, TextDecoder, TextEncoder, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, fetch: u => (/climat/.test(u) ? Promise.reject(new Error('hors ligne')) : new Promise(() => {})),
        localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
        document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener: (k, f) => (ecoute[k] = ecoute[k] || []).push(f), createElement: el, getElementById: () => null}};
    sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: () => Promise.resolve({})}; sb.window.LCNDA_LAZY = {load: () => new Promise(() => {})}; sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
    vm.createContext(sb); const rate = []; const run = f => { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { rate.push(f + ' : ' + e.message); } };
    FILES.forEach(run); if (lot) { run(TARD); run(DEF); }
    const ext = sb.window.LCNDA_EXT; ext.diagramAppOpts?.wireMaps?.(); ext.diagramPerso?.hook?.(); ext.diagramPersoPlus?.install?.(); ext.diagramPerso2?.install?.(); ext.diagramPerso3?.install?.();
    return {sb, ext, R: ext.diagramRender, rate, run, ecoute};
}
const AV = bac(false), B = bac(true), ext = B.ext, R = B.R, K = R.KINDS;
const J = x => JSON.parse(JSON.stringify(x)), sansId = s => String(s).replace(/dgs\d+/g, '').replace(/data-(geo|lay)-wait="[a-z]+\d+"/g, '');
/** le même dessin, aux noms des dégradés près (ils viennent des réglages) */
const sansNoms = svg => { let out = sansId(svg); [...new Set([...out.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))].forEach((id, i) => { out = out.split(`"${id}"`).join(`"#${i}"`).split(`#${id})`).join(`#${i})`); }); return out; };
const KINDS = ['etcordes', 'etecharpe', 'etfrise'], BAD = /Dessin impossible|NaN|undefined|Infinity/, TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const ex = (k, o = {}) => { const s = J(K[k].sample()); return {kind: k, ...s, o: {...(s.o || {}), ...o}}; };
const NOMS = ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD', 'Anne DURAND', 'Louis VALOMBRE', 'Rose DURAND'];
const port = (o = {}, noms = NOMS) => ({kind: 'calligram', rows: noms.map(text => ({text})), o: {look: 'portrait', ...o}});
const TOUS = () => [...KINDS.map(k => ex(k)), port()];
const cles = s => [...s.matchAll(/data-pc="([^"]*)"/g)].map(m => m[1]);
/** les éléments visibles hors d'un morceau, et la profondeur des morceaux */
function dehors(svg) {
    const out = []; let def = 0, max = 0; const pile = [];
    for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g)) { const [, fin, nom, at, seul] = m;
        if (/^(defs|clipPath|pattern|linearGradient|radialGradient|title)$/.test(nom)) { if (fin) def--; else if (!seul) def++; continue; } if (def) continue;
        if (nom === 'g') { if (fin) pile.pop(); else if (!seul) { pile.push(/\bdata-pc="/.test(at)); max = Math.max(max, pile.filter(Boolean).length); } continue; }
        if (!fin && /^(rect|circle|ellipse|line|polyline|polygon|path|text|image)$/.test(nom) && !pile.some(Boolean)) out.push(m[0].slice(0, 90)); }
    return {out, max, reste: pile.length + def};
}
const valeurs = o => (o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'range' ? [o.min, o.max] : o.type === 'number' ? [1800] : o.type === 'color' ? ['#123456'] : o.type === 'html' ? [] : ['Un titre']);
const actifs = (k, look) => K[k].options.filter(o => (look ? /^p[A-Z]/.test(o.k) : o.k !== 'look'));

process.on('exit', c => { if (!c && !fini) { console.error('✗ l’essai s’est arrêté avant la fin'); process.exitCode = 1; } });
let fini = false;
(async () => {
    await t('tous les fichiers se chargent, avec et sans le lot', () => { assert.deepEqual(B.rate, AV.rate); assert.ok(Object.keys(AV.R.KINDS).length > 300, `${Object.keys(AV.R.KINDS).length} sortes`); assert.equal(Object.keys(K).length, Object.keys(AV.R.KINDS).length + 3); });

    await t('la déclaration : icône, groupe déjà connu, aide, tableaux, réglages, exemple inventé, sources, morceaux, mouvement', () => {
        const groupes = new Set(Object.values(AV.R.KINDS).map(k => k.group));
        for (const k of KINDS) { const D = K[k], S = D.sample(); assert.ok(S.o.title && !('title' in S), k + ' : le titre de l’exemple est dans o.title, là où l’app le lit'); assert.ok(R.svg(ex(k), 900).includes(S.o.title), k + ' : le titre se voit'); assert.ok(D.icon && D.label && D.help && groupes.has(D.group), k + ' ' + D.group); assert.ok(D.grids[0].cols.length >= 4); assert.ok(D.options.length >= 12, k + ' : réglages'); assert.ok(D.options.some(o => o.k === 'adv'), k + ' : réglages avancés à part');
            assert.ok(D.app.sources.length >= 4 && D.app.sources.at(-1)[0] === 'ex'); assert.ok(D.pieces.fond && Object.keys(D.pieces).length >= 4); assert.equal(D.animParams[0].key, 'avance'); assert.equal(D.animParams[0].default, 1); assert.equal(D.multi, false); assert.ok(D.multiWhy);
            assert.equal(new Set(D.options.map(o => o.k)).size, D.options.length, k + ' : réglages en double'); assert.doesNotMatch(D.label + D.help, /'/, k + ' : apostrophe droite'); }
        const caps = [...JSON.stringify([...KINDS.map(k => K[k].sample()), K.calligram.presets[1].sample()]).matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]).filter(w => !/^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/.test(w)); assert.deepEqual(caps, []);
        assert.ok(src('assets/js/' + DEF).length <= 46080, 'le petit fichier reste petit');
    });

    await t('en deux temps : « Chargement du dessin… » d’abord, le dessin quand le gros fichier est là', () => {
        for (const s of TOUS()) { assert.match(R.svg(s, 900), /Chargement du dessin…/, s.kind); assert.equal(ext.diagramTard.wants(s), true); }
        assert.equal(ext.diagramTard.wants({kind: 'calligram', o: {}}), false, 'le Calligramme de toujours n’attend rien');
        B.run(GROS); assert.deepEqual(B.rate, AV.rate); for (const s of TOUS()) { assert.doesNotMatch(R.svg(s, 900), /Chargement du dessin/); assert.equal(ext.diagramTard.wants(s), false); }
    });

    await t('chaque réglage à 900 et 390 px : jamais NaN, rien hors d’un morceau, le poids tenu, le même dessin deux fois', () => {
        let n = 0; for (const [s0, look] of [...KINDS.map(k => [ex(k, {adv: true}), 0]), [port({pAdv: true}), 1]]) for (const W of [900, 390]) {
            const base = R.svg(s0, W); assert.equal(sansId(base), sansId(R.svg(J(s0), W)), s0.kind + ' : deux fois le même'); assert.ok(base.length < 250 * 1024, `${s0.kind} ${W} : ${Math.round(base.length / 1024)} Ko`);
            for (const o of actifs(s0.kind, look)) for (const v of valeurs(o)) { const s = J(s0); s.o[o.k] = v; const svg = R.svg(s, W); n++; assert.doesNotMatch(svg, BAD, `${s.kind} ${W} ${o.k}=${v}`); const d = dehors(K[s.kind].render(s, W - 32, 12).svg); assert.deepEqual(d.out, [], `${s.kind} ${W} ${o.k}=${v}`); assert.ok(d.max <= 2 && d.reste === 0, `${s.kind} ${o.k}=${v} : morceaux imbriqués ${d.max}`); }
        } assert.ok(n > 250, n + ' essais');
    });

    await t('formes et couleurs permises seulement (ni filtre, ni masque, ni classe, ni image cachée) ; textes lisibles à 390 px', () => {
        for (const s of TOUS()) for (const W of [900, 390]) { const {svg} = K[s.kind].render(s, W - 32, 12); assert.doesNotMatch(svg, /<(filter|mask|foreignObject|symbol|use|style|script|image)\b/, s.kind); assert.doesNotMatch(svg, /\sclass=|\sstyle=|\son\w+=/, s.kind);
            for (const m of svg.matchAll(/\s(?:fill|stroke|stop-color)="([^"]*)"/g)) assert.match(m[1], /^(none|#[0-9a-f]{6}|url\(#[\w-]+\))$/i, s.kind + ' ' + m[1]);
            const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length); for (const m of svg.matchAll(/url\(#([\w-]+)\)/g)) assert.ok(ids.includes(m[1]), s.kind + ' : ' + m[1]);
            if (W === 390) for (const m of svg.matchAll(/<(?:text|g data-pc="nom:)[^>]*font-size="([\d.]+)"/g)) assert.ok(Number(m[1]) >= 8.9, `${s.kind} : texte de ${m[1]} px`); }
    });

    await t('les morceaux : clés uniques, rôles déclarés, les mêmes quand les lignes changent d’ordre ou de chiffres', () => {
        for (const s of [...KINDS.map(k => ex(k)), port()]) { const svg = R.svg(s, 900), l = cles(svg); assert.equal(new Set(l).size, l.length, s.kind + ' : clé en double'); for (const c of l) assert.ok(K[s.kind].pieces[c.split(':')[0]], `${s.kind} : rôle ${c}`);
            const tri = x => x.filter(c => !/^scene:.*:arbre$/.test(c)).sort(), r = J(s); r.rows.reverse(); assert.deepEqual(tri(cles(R.svg(r, 900))), tri(l), s.kind + ' : ordre changé'); } // l'arbre brodé entre deux scènes suit celle qui est à sa gauche : lui seul peut changer de voisine
        const a = ex('etcordes'), b = J(a); b.rows[0].kids = '2'; b.rows[0].age = 40; assert.deepEqual(cles(R.svg(b, 900)), cles(R.svg(a, 900)));
        const h = ex('etcordes'); h.rows = [{name: 'Jean', branch: 'A', kids: 2, age: 50, year: 1700}, {name: 'Jean', branch: 'A', kids: 3, age: 60, year: 1735}]; assert.match(R.svg(h, 900), /data-pc="corde:jean"[\s\S]*data-pc="corde:jean-1735"/, 'deux homonymes : l’année en plus');
        assert.match(R.svg(ex('etfrise'), 900), /data-pc="scene:naissance"[\s\S]*data-pc="scene:naissance:mere" data-pn="La mère"/);
    });

    await t('un chiffre ou un mot changé change le dessin', () => {
        for (const [k, c, v] of [['etcordes', 'kids', '1'], ['etcordes', 'age', 20], ['etecharpe', 'births', 9], ['etfrise', 'text', 'Ici naît Rose'], ['etfrise', 'scene', 'forge']]) { const s = ex(k), z = J(s); z.rows[1][c] = v; assert.notEqual(R.svg(z, 900), R.svg(s, 900), k + ' ' + c); }
        assert.notEqual(R.svg(port(), 900), R.svg(port({}, [...NOMS.slice(1), 'Paul MAZAUD']), 900));
    });

    await t('vide, une seule ligne, lignes abîmées, 200 lignes, réglages absurdes : une phrase simple ou un dessin, jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [900, 390]) { assert.match(R.svg({kind: k}, W), /Pas encore assez de données pour [^<]+ : [^<]+/, k); assert.match(R.svg({kind: k, rows: [null, 'x', 4, [], {}], o: null}, W), /Pas encore assez/, k); }
        assert.match(R.svg(port({}, []), 900), /Pas encore assez/); assert.match(R.svg({...ex('etecharpe'), rows: [{year: 1800, births: 3}]}, 900), /Pas encore assez/, 'une seule année ne fait pas une écharpe');
        assert.doesNotMatch(R.svg({kind: 'etcordes', rows: [{name: 'Jean', kids: '3'}]}, 900), /Pas encore|NaN/); assert.doesNotMatch(R.svg({kind: 'etfrise', rows: [{scene: 'noce'}]}, 390), /Pas encore|NaN/); assert.doesNotMatch(R.svg(port({}, ['Jean MAZAUD']), 390), /Pas encore|NaN/);
        const mille = {etcordes: Array.from({length: 200}, (_, i) => ({name: 'Jean' + i, branch: 'B' + i % 12, kids: `${i % 14}+${i % 3}`, age: i % 100, year: 1600 + i})), etecharpe: Array.from({length: 200}, (_, i) => ({year: 1700 + i, births: i % 9, alive: i, temp: 9 + i % 5})), etfrise: Array.from({length: 200}, (_, i) => ({scene: ['naissance', 'noce', 'zzz'][i % 3], text: 'Scène ' + i}))};
        for (const k of KINDS) for (const W of [900, 390]) { const svg = R.svg({kind: k, rows: mille[k], o: {}}, W); assert.doesNotMatch(svg, BAD, k); assert.ok(svg.length < 1.6e6, `${k} : ${svg.length}`); } assert.match(R.svg({kind: 'etfrise', rows: mille.etfrise}, 900), /Les 20 premières scènes sur 100/, 'cent lignes lues au plus, et c’est dit');
        assert.doesNotMatch(R.svg(port({}, Array.from({length: 600}, (_, i) => `Prénom${i} MAZAUD`)), 900), BAD);
        for (const s of TOUS()) for (const v of ['x', -1e9, 1e9, null, {}, []]) { const z = J(s); K[s.kind].options.forEach(o => { if (o.k !== 'look') z.o[o.k] = v; }); assert.doesNotMatch(R.svg(z, 700), /Dessin impossible|NaN/, `${s.kind} ${JSON.stringify(v)}`); }
    });

    await t('textes et couleurs piégés : échappés', () => {
        for (const s of TOUS()) { const z = J(s); z.rows = z.rows.slice(0, 12).map((r, i) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' || k === 'scene' ? v : TRAP + i]))); K[s.kind].options.forEach(o => { if (o.k !== 'look' && !o.choices) z.o[o.k] = o.type === 'color' ? 'url(javascript:x)' : TRAP; }); z.o.adv = z.o.pAdv = true; z.o.matiere = {k: '"><script>', e: 'url(javascript:x)'}; const svg = R.svg(z, 700); assert.doesNotMatch(svg, /<img|<script|onerror="|javascript:/, s.kind); }
    });

    await t('le mouvement : 0, la moitié, tout ; 1 est le dessin complet ; chaque image se calcule seule', () => {
        const nb = s => (s.match(/<(?:path|text|rect|ellipse|circle|tspan)\b/g) || []).length;
        for (const s of TOUS()) { const f = a => R.svg({...s, o: {...s.o, avance: a}}, 900); assert.equal(sansNoms(f(1)), sansNoms(R.svg(s, 900)), s.kind + ' : 1 = complet');
            const a = f(0), b = f(.5), c = f(1); for (const x of [a, b, c]) assert.doesNotMatch(x, BAD, s.kind); assert.ok(nb(a) < nb(b) && nb(b) < nb(c), `${s.kind} : ${nb(a)} < ${nb(b)} < ${nb(c)}`); assert.equal(f(.5), b, s.kind); }
        const z = ex('etcordes', {mouv: 'balance'}); assert.notEqual(R.svg({...z, o: {...z.o, avance: .2}}, 900), R.svg({...z, o: {...z.o, avance: .4}}, 900));
        const cal = ext.diagramRender.KINDS.calligram; assert.equal(cal.animParams[0].key, 'avance'); const v = {...J(cal.sample()), kind: 'calligram'}, l = a => (R.svg({...v, o: {...v.o, avance: a}}, 900).match(/data-p4b-cl=/g) || []).length; assert.equal(l(1), l(undefined)); assert.equal(l(0), 0); assert.equal(l(.5), Math.ceil(l(1) / 2)); assert.equal(l(''), l(1));
    });

    await t('calculs refaits à la main : l’écharpe (laines, rangs, mètres, pelotes, patron)', () => {
        const ED = ext.diagramEtonnantsD, s = {kind: 'etecharpe', rows: [[1800, 0], [1801, 1], [1802, 2], [1803, 0], [1804, 4]].map(([year, births]) => ({year, births})), o: {}}, D = ED.tricot(s);
        assert.deepEqual(J([D.a, D.b, D.R, D.cl]), [1800, 1804, 10, [0, 1, 2, 0, 4]]); // deux rangs par an, une laine par nombre de naissances
        assert.ok(Math.abs(D.met[0] - 2 * 2 * 45 * .018 * 1.1) < 1e-9, 'laine A : 2 années × 2 rangs × 45 mailles × 1,8 cm + 10 %'); assert.ok(Math.abs(D.l - 25) < 1e-9, '45 mailles à 18 pour 10 cm = 25 cm'); assert.ok(Math.abs(D.L - 10 / 24 * 10) < 1e-9); assert.deepEqual(J(D.lab), ['aucune naissance', '1 naissance', '2 naissances', '3 naissances', '4 naissances']);
        const p = ED.patron(s); assert.match(p, /Rangs 1 à 2 : laine A \(1800\)/); assert.match(p, /Rangs 7 à 8 : laine A \(1803\)\nRangs 9 à 10 : laine E \(1804\)/); assert.match(p, /25 cm sur 4 cm/); assert.match(p, /Rabats toutes les mailles\./);
        const deux = ED.tricot({...s, rows: [...s.rows, {year: 1803, births: 1}]}); assert.equal(deux.cl[3], 1, 'deux lignes de la même année s’ajoutent');
        const t0 = ED.tricot({...s, o: {quoi: 'temp'}, rows: [9, 10, 11, 12, 13].map((temp, i) => ({year: 1800 + i, temp}))}); assert.deepEqual(J(t0.cl), [0, 1, 2, 3, 4]);
        assert.equal(ED.tricot(ex('etecharpe')).tot, 412); assert.match(R.svg(ex('etecharpe'), 900), /data-pc="rang:1866"/);
    });
    await t('calculs refaits à la main : cordes, scènes, portrait', () => {
        const T = ext.diagramEtonnantsD.test; assert.deepEqual(J(T.partsOf('5+4')), [5, 4]); assert.deepEqual(J(T.partsOf('0')), [0]); assert.ok(Number.isNaN(T.partsOf('?')[0]));
        assert.equal(T.sceneOf('École'), 'ecole'); assert.equal(T.sceneOf('mariage'), 'noce'); assert.equal(T.sceneOf('les labours'), 'moisson'); assert.equal(T.sceneOf('constructor'), ''); assert.equal(T.sceneOf('Retour'), 'retour');
        const noeuds = s => (s.match(/data-pc="corde:jean:noeuds"[\s\S]*?data-pc="corde:jean:boucle"/) || [''])[0].split('<ellipse cx=').length - 1; const c = n => ({kind: 'etcordes', rows: [{name: 'Jean', branch: 'A', kids: n, age: 80}], o: {}}); assert.equal(noeuds(R.svg(c(7), 900)), 7, 'sept enfants, sept nœuds'); assert.equal(noeuds(R.svg({...c(7), o: {noeud: 'dix'}}, 900)), 8, '80 ans, huit nœuds'); assert.equal(noeuds(R.svg(c(0), 900)), 0);
        const g = T.grisDe(Uint8ClampedArray.from({length: 224 * 280 * 4}, (_, i) => (i % 4 === 3 ? 255 : (i >> 2) % 224 < 112 ? 0 : 255)), 224, 280); assert.equal(g.length, T.TW * T.TH); assert.ok(g[0] < g[T.TW - 1] || g[0] !== g[T.TW - 1]); assert.equal(g.slice(0, T.TW), g.slice(T.TW, 2 * T.TW)); assert.match(R.svg(port({pQui: 'photo', pPhoto: g}), 900), /data-pc="nom:jean-mazaud"/); assert.match(R.svg(port({pQui: 'photo', pPhoto: g + '"><script>'}), 900), /Choisis ta photo dans les réglages/);
        const s = R.svg(port({pNom: 'Rose DURAND'}), 900), rose = s.match(/data-pc="nom:rose-durand"[\s\S]*?<\/g>/)[0]; assert.match(rose, /fill="#ff8a3d"/); assert.doesNotMatch(rose, /<tspan/); assert.equal((s.match(/#ff8a3d/g) || []).length, (rose.match(/#ff8a3d/g) || []).length, 'seul le nom choisi s’allume');
        // sur un téléphone, les lettres restent à 9 px, donc moins nombreuses : le portrait se rapproche du visage et le dit ; en grand, ou avec de grosses lettres voulues, il est entier
        const pied = (o, W) => JSON.stringify(K.calligram.render(port(o), W, 12).foot || []), PRES = /Vu de près, car l’écran est petit/; assert.match(pied({}, 358), PRES); assert.doesNotMatch(pied({}, 868), PRES); assert.doesNotMatch(pied({pTaille: 26}, 358), PRES);
        const bande = Array.from({length: T.TW * T.TH}, (_, i) => (i % T.TW < 9 ? '/' : 'A')).join(''), clair = W => (K.calligram.render(port({pQui: 'photo', pPhoto: bande}), W, 12).svg.match(/fill-opacity="1"/g) || []).length; assert.ok(clair(868) > 20, 'en grand, la bande claire du bord gauche se voit'); assert.equal(clair(358), 0, 'de près, le bord n’est plus dans le cadre');
    });

    await t('« Partir des données » : ni vivant ni fiche confidentielle, pas même leur date de mariage', async () => {
        const P = (id, f, l, g, by, dy, fa = 0, mo = 0, x = {}) => ({id, f, l, g, by, dy, fa, mo, ...x});
        const D0 = {root: 1, places: {}, people: [P(1, 'Zoltan', 'VIVANTUS', 'm', 1955, NaN, 2, 3), P(2, 'Joseph', 'MAZAUD', 'm', 1901, 1972, 4, 5, {occ: 'forgeron'}), P(3, 'Marie', 'LACOMBE', 'f', 1905, 1980, 6, 7), P(4, 'Pierre', 'MAZAUD', 'm', 1870, 1940, 8, 9, {occ: 'cultivateur'}), P(5, 'Jeanne', 'DURAND', 'f', 1874, 1933), P(6, 'Antoine', 'LACOMBE', 'm', 1868, 1930), P(7, 'Cachette', 'SECRETUS', 'f', 1872, 1950), P(8, 'Jean', 'MAZAUD', 'm', 1835, 1901), P(9, 'Anne', 'DURAND', 'f', 1840, 1911), P(10, 'Ysolde', 'VIVANTUS', 'f', 1958, NaN, 2, 3), P(11, 'Berthe', 'MAZAUD', 'f', 1899, 1920, 4, 5), P(12, 'Wilfrid', 'VIVANTUS', 'm', 1930, NaN)],
            couples: [[4, 5, 1898], [2, 3, 1925], [6, 7, 1897], [8, 9, 1862], [3, 12, 1977]], events: [[4, 1891, 'military', 0]]};
        ext.diagramManquants.loadBase = async () => D0; B.sb.window.LCNDA_APP.api = async () => ({living: [1, 10, 12], private: [7]});
        for (const k of KINDS) for (const [src0] of K[k].app.sources) { if (src0 === 'ex') continue; let s; try { s = await K[k].app.fill({kind: k, o: {}}, src0); } catch (e) { assert.match(e.message, /vivante|Trop peu|Pas assez/, `${k} ${src0} : ${e.message}`); continue; }
            const txt = JSON.stringify(s); assert.doesNotMatch(txt, /Zoltan|Ysolde|Wilfrid|VIVANTUS|Cachette|SECRETUS|#\d+"/i, `${k} ${src0}`); if (k === 'etecharpe') s.rows.filter(r => [1955, 1958, 1977, 1872, 1897].includes(r.year)).forEach(r => assert.equal(r.births + r.marriages, 0, `${src0} : ${r.year} ne compte ni vivant ni confidentiel`)); else assert.doesNotMatch(txt, /1977|1955|1958/, `${k} ${src0}`); assert.equal(s.kind, k); assert.ok(s.rows.length); assert.ok(s.o.title && !('title' in s), `${k} ${src0} : le titre est dans o.title, là où l’app le lit`); for (const W of [900, 390]) assert.doesNotMatch(R.svg(s, W), BAD, `${k} ${src0}`); }
        const f = await K.etfrise.app.fill({kind: 'etfrise', o: {}}, 'best'); assert.deepEqual(J(f.rows.map(r => r.scene)), ['naissance', 'guerre', 'noce', 'moisson', 'repos']); assert.match(JSON.stringify(f.rows), /Ici naît Pierre[\s\S]*Ici il épouse Jeanne/); assert.ok(f.rows.some(r => r.scene === 'moisson' && r.text === 'cultivateur'));
        const c = await K.etcordes.app.fill({kind: 'etcordes', o: {}}, 'kids'), pierre = c.rows.find(r => r.name === 'Pierre'); assert.equal(String(pierre.kids), '2'); assert.equal(pierre.age, 70);
        const e = await K.etecharpe.app.fill({kind: 'etecharpe', o: {}}, 'all'), an = y => e.rows.find(r => r.year === y); assert.equal(an(1901).births, 1); assert.equal(an(1901).deaths, 1); assert.equal(an(1925).marriages, 1); assert.equal(an(1897).marriages, 0, 'un mariage avec une fiche confidentielle ne compte pas'); assert.equal(an(1900).alive, 6, 'en vie en 1900 : Pierre, Jeanne, Antoine, Jean, Anne et Berthe');
    });

    await t('le portrait : une tuile à lui, le Calligramme de toujours inchangé à l’octet près (formes, tailles, couleurs)', () => {
        const cal = K.calligram; assert.equal(cal.presets.length, 2); assert.equal(cal.presets[1].sample().o.look, 'portrait'); assert.equal(cal.sample().o.look, undefined); assert.equal(cal.options.find(o => o.k === 'look').choices.length, 2);
        for (const W of [900, 390]) for (const o of [{}, {shape: 'tree'}, {shape: 'heart', bold: true}, {shape: 'circle', sep: 'space'}, {shape: 'custom', path: 'M0 0L100 0L50 90Z', repeat: false}, {textSize: 2, outline: false, textColor: '#123456'}]) { const s = {kind: 'calligram', ...J(AV.R.KINDS.calligram.sample())}; s.o = {...s.o, ...o}; assert.equal(sansId(R.svg(s, W)), sansId(AV.R.svg(s, W)), JSON.stringify(o)); }
        const vis = (s, k) => { const o = cal.options.find(x => x.k === k); return !o.when || !!o.when(s); }; assert.ok(vis({o: {}}, 'shape') && !vis({o: {look: 'portrait'}}, 'shape') && vis({o: {look: 'portrait'}}, 'pQui') && !vis({o: {}}, 'pQui') && vis({o: {look: 'portrait'}}, 'look'));
        const noms = port(); vis(noms, 'pNom'); assert.deepEqual(J(cal.options.find(o => o.k === 'pNom').choices.map(c => c[0])), ['', ...NOMS]); vis(port({pLum: 'jour'}), 'pFond'); assert.equal(cal.options.find(o => o.k === 'pFond').def, '#f7efdd'); vis(port(), 'pFond'); assert.equal(cal.options.find(o => o.k === 'pFond').def, '#0e1526');
    });

    /* ═════════ 🧵 Les matières ═════════ */
    const M = ext.diagramMatieres, textes = s => [...s.matchAll(/<text\b[^>]*>[\s\S]*?<\/text>/g)].map(m => m[0]).join('');
    await t('les matières : sans o.matiere, aucune des sortes de l’app ne change d’un octet', () => {
        let n = 0, sautees = []; for (const k of Object.keys(AV.R.KINDS)) { const s0 = AV.R.KINDS[k].sample; if (typeof s0 !== 'function') continue; let s; try { s = {kind: k, ...J(s0())}; } catch (_) { continue; } const a = sansId(AV.R.svg(J(s), 700)); if (a !== sansId(AV.R.svg(J(s), 700))) { sautees.push(k); continue; } // une sorte qui n'est pas la même deux fois de suite (l'heure, un hasard) ne prouve rien
            assert.equal(sansId(R.svg(J(s), 700)), a, k); n++; } console.log(`   ${n} sortes comparées${sautees.length ? `, ${sautees.length} pas comparables : ${sautees.join(', ')}` : ''}`); assert.ok(n > 300, n + ' sortes');
        const s = {kind: 'pie', ...J(AV.R.KINDS.pie.sample())}; for (const v of [null, '', 'bois', {}, {k: 'zzz'}, {k: 'constructor'}, []]) assert.equal(sansId(R.svg({...s, o: {...s.o, matiere: v}}, 700)), sansId(AV.R.svg(s, 700)), JSON.stringify(v));
    });
    await t('chaque matière : des motifs à la place des aplats, textes et fond intacts, déterministe', () => {
        assert.deepEqual(J(M.LIST.map(x => x[0])), ['neon', 'craie', 'papier', 'plan', 'gravure', 'feutre', 'broderie', 'aquarelle', 'bois', 'lin', 'tricot']);
        for (const k of ['columns', 'pie', 'treemap', 'sankey', 'etcordes']) { const s0 = {kind: k, ...J(K[k].sample())}, sans = R.svg(s0, 800); for (const [m] of M.LIST) { const s = {...s0, o: {...(s0.o || {}), matiere: {k: m}}}, svg = R.svg(s, 800); assert.doesNotMatch(svg, BAD, `${k} ${m}`); assert.equal(sansId(svg), sansId(R.svg(J(s), 800)), `${k} ${m} : deux fois le même`); assert.match(svg, /<pattern id=/, `${k} ${m}`);
            assert.equal(textes(svg), textes(sans), `${k} ${m} : textes`); const fond = x => (x.match(/<rect class="dg-bg"[^>]*>/) || [''])[0]; assert.equal(fond(svg), fond(sans)); const ids = [...svg.matchAll(/<pattern id="([^"]+)"/g)].map(x => x[1]); assert.equal(new Set(ids).size, ids.length); assert.ok(ids.length <= 36); for (const x of svg.matchAll(/fill="url\(#(e[0-9a-z]+m\d+)\)"/g)) assert.ok(ids.includes(x[1])); assert.ok(svg.length < sans.length + 90000, `${k} ${m} : + ${svg.length - sans.length} octets`); } }
        const f = R.svg(ex('etcordes', {matiere: {k: 'bois'}}), 900), morceau = f.match(/data-pc="fond"[\s\S]*?<\/g>/)[0]; assert.doesNotMatch(morceau, /e[0-9a-z]+m\d+/, 'le morceau « fond » n’est jamais habillé');
    });
    await t('les réglages d’une matière : bornés et propres ; une seule encre ; gardés par les styles enregistrés', () => {
        assert.deepEqual(J(M.clean({k: 'bois', f: 999, t: 1, e: '#ABCDEF', x: 1})), {k: 'bois', f: 100, t: 50, e: '#abcdef'}); assert.deepEqual(J(M.clean({k: 'lin', f: '', t: null, e: 'red'})), {k: 'lin'}); for (const v of [null, 1, 'bois', {}, {k: 'toString'}, {k: '__proto__'}]) assert.equal(M.clean(v), null);
        const PS = ext.diagramPerso; assert.ok(PS.STYLE_KEYS.includes('matiere')); assert.deepEqual(J(PS.cleanStyle({matiere: {k: 'craie', f: 50}, lineW: 2})), {lineW: 2, matiere: {k: 'craie', f: 50}}); assert.equal(PS.cleanStyle({matiere: {k: 'x'}}).matiere, undefined);
        const s = {kind: 'pie', ...J(K.pie.sample())}; PS.applyStyle(s, {id: 'x', name: 'x', v: {matiere: {k: 'tricot'}}}); assert.equal(s.o.matiere.k, 'tricot'); assert.match(R.svg(s, 700), /<pattern id=/); PS.applyStyle(s, null); assert.equal(s.o.matiere, undefined, 'sans style : la matière s’en va avec le reste');
        const u = R.svg({kind: 'pie', ...J(K.pie.sample()), o: {matiere: {k: 'gravure', e: '#112233'}}}, 700); assert.match(u, /<pattern id=/);
    });
    await t('⚙️ Personnaliser : la section est là ; les autres habillages (dégradés, hachures, cadre) marchent toujours avec elle', () => {
        const sec = ext.diagramPersoExtra.find(x => x.id === 'matieres'); assert.match(sec.title, /Les matières/); const s = {kind: 'pie', ...J(K.pie.sample())}, h = sec.html(s); for (const [m] of M.LIST) assert.ok(h.includes(`data-dgmat="${m}"`), m); assert.doesNotMatch(h, /\son\w+=/); assert.doesNotMatch(h, /data-dgmat-v="f"/); assert.match(sec.html({...s, o: {matiere: {k: 'bois', e: '#112233'}}}), /data-dgmat-v="f"[\s\S]*data-dgmat-v="t"[\s\S]*data-dgmat-v="e"/);
        // le vrai geste : un clic sur une carte, puis « Couleurs unies »
        const L = {}, api = {n: 0, s, spec() { return this.s; }, changed() { this.n++; }}; sec.bind({addEventListener: (k, f) => (L[k] = f)}, api, {}); const bouton = m => ({dataset: {dgmat: m}, hasAttribute: () => false, closest: q => (q === 'button' ? bouton(m) : {})}); L.click({target: bouton('craie')}); assert.equal(s.o.matiere.k, 'craie'); L.click({target: bouton('')}); assert.equal(s.o.matiere, undefined); assert.equal(api.n, 2);
        for (const p of [{p2: {grad: {on: 1, dir: 'v'}}}, {pp: {hatch: true}}, {p2: {frame: {k: 'double'}}}]) { const o = {...s.o, ...p}, a = R.svg({...s, o}, 700), b = R.svg({...s, o: {...o, matiere: {k: 'bois'}}}, 700); assert.doesNotMatch(b, BAD); assert.equal(textes(a), textes(b), JSON.stringify(p)); assert.equal(sansId(a), sansId(AV.R.svg({...s, o}, 700)), JSON.stringify(p)); }
    });

    await t('« Je veux représenter… » propose les nouvelles sortes, sans voler les phrases des autres', () => {
        const D = {people: [], places: {}, byId: new Map()}, AS = ext.diagramAssistant; for (const [q, kind, look] of [['des cordes à nœuds', 'etcordes'], ['un quipu de la famille', 'etcordes'], ['une écharpe', 'etecharpe'], ['tricoter les naissances', 'etecharpe'], ['une frise brodée', 'etfrise'], ['un portrait en noms', 'calligram', 'portrait'], ['un visage fait de noms', 'calligram', 'portrait']]) { const it = AS.suggest(q, D).items[0]; assert.equal(it?.kind, kind, q); if (look) assert.equal(it.spec.o.look, look, q); }
        const D2 = {people: [], places: {}, byId: new Map()}; for (const q of ['la loi de Benford', 'l’exode rural', 'le jour et le mois des naissances', 'les terres de la famille', 'un trombinoscope', 'les visages de mes ancêtres']) assert.equal(AS.suggest(q, D2).items[0]?.kind, AV.ext.diagramAssistant.suggest(q, D2).items[0]?.kind, q);
    });

    await t('le temps de calcul (processeur) : 60 ms au plus une fois lancé', () => {
        for (const s of TOUS()) { let best = 1e9; for (let i = 0; i < 9; i++) { const a = process.cpuUsage(); R.svg(s, 900); const b = process.cpuUsage(a); best = Math.min(best, (b.user + b.system) / 1000); } assert.ok(best <= 60, `${s.kind} : ${best.toFixed(0)} ms`); }
    });

    await t('les traductions : huit colonnes remplies, chaque texte des réglages, des morceaux et des dessins', () => {
        const L = src('assets/i18n/src/diagrammes-etonnants-d.tsv').trim().split('\n'), H = L[0].split('¦').map(x => x.trim()); assert.deepEqual(H, ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl']); const F = new Map(); L.slice(1).forEach((l, i) => { if (!l.trim() || l.startsWith('#')) return; /* ligne de titre, comme dans les autres .tsv */ const c = l.split('¦').map(x => x.trim()); assert.equal(c.length, 8, `ligne ${i + 2}`); assert.ok(c.every(Boolean), `ligne ${i + 2} : case vide`); assert.ok(!F.has(c[0]), 'en double : ' + c[0]); F.set(c[0], c); const v = x => (x.match(/\{\w+\}/g) || []).sort().join(); c.slice(1).forEach((x, j) => { assert.equal(v(x), v(c[0]), `${H[j + 1]} : ${c[0]}`); assert.doesNotMatch(x, /[«»] /, `${H[j + 1]} : guillemets français`); }); });
        const connus = new Set(fs.readdirSync(path.join(appRoot, 'assets/i18n/src')).filter(f => f.endsWith('.tsv')).flatMap(f => src('assets/i18n/src/' + f).split('\n').map(l => l.split('¦')[0].trim()))); const manque = new Set(), voir = s => { if (typeof s === 'string' && /[a-zà-ÿ]{2}/i.test(s) && !connus.has(s.trim())) manque.add(s); };
        for (const k of KINDS) { const D = K[k]; [D.label, D.help, D.multiWhy, ...Object.values(D.pieces), ...D.app.sources.map(x => x[1]), ...D.animParams.map(x => x.label), ...D.grids.flatMap(g => [g.label, ...g.cols.map(c => c.label)]), ...D.options.flatMap(o => [o.label, ...(o.choices || []).map(c => c[1])])].forEach(voir); }
        { const N = F.get('naissance, école, noce, moisson, forge, guerre, départ, retour, repos'), C0 = F.get(K.etfrise.grids[0].cols[0].label); N.forEach((x, j) => { assert.equal(x.split(', ').length, 9, H[j] + ' : neuf scènes'); assert.ok(C0[j].endsWith(`(${x})`), H[j] + ' : la colonne et les scènes disent les mêmes mots'); }); }
        const cal = K.calligram; [cal.presets[1].label, cal.animParams[0].label, ...Object.values(cal.pieces), ...cal.options.filter(o => /^p[A-Z]/.test(o.k)).flatMap(o => [o.label, ...(o.k === 'pNom' ? [] : o.choices || []).map(c => c[1])]), ...M.LIST.map(x => x[1])].forEach(voir); assert.deepEqual([...manque], []);
    });

    await t('« 🎨 Refaire le dessin » : chaque sorte de morceau se recolore, se cache, se déplace, se réécrit ; tous les pareils aussi ; avec une matière aussi', () => {
        vm.runInContext(src('assets/js/app-refaire-core.js'), B.sb, {filename: 'app-refaire-core.js'}); const RC = ext.refaireCore, sans = s => sansNoms(s);
        const cas = [...TOUS(), ex('etcordes', {fond: 'pierre', forme: 'cercle'}), ex('etecharpe', {fond: 'neige', montrerPatron: true}), ex('etfrise', {fond: 'bois', bord: 'roulee'}), port({pLum: 'jour', pFondM: 'papier', pTitre: 'Ceux d’avant', title: 'Titre'})];
        for (const s of cas) {
            const avec = (m, o = {}) => R.svg({...s, o: {...s.o, ...o, rd: {v: 1, W: 900, m}}}, 900), nu = R.svg(s, 900), L = RC.pieces(nu, K[s.kind].pieces || {}), K1 = cles(nu), vus = new Set(); assert.equal(RC.apply(nu, null), nu);
            // un morceau à moi n'a jamais le nom d'un morceau de l'app (le titre, la source…) : ses retouches ne passeraient pas de l'un à l'autre
            K1.forEach(k => { assert.ok(L.some(p => p.key === k), `${s.kind} : « ${k} » est dans la liste`); assert.doesNotMatch(k.split(':')[0], /^(titre|sous-titre|legende|source|note|groupes)$/); });
            for (const k of K1) { const [role, , dedans] = k.split(':'), g = `${role}|${dedans || ''}`; if (vus.has(g)) continue; vus.add(g);
                const c = avec({[k]: {c: '#00aa55'}}); assert.match(c, /#00aa55/, `${s.kind} ${k} : la couleur demandée se voit`); assert.doesNotMatch(c, BAD); if (role === 'fond') continue;
                assert.ok(!cles(avec({[k]: {h: 1}})).includes(k), `${s.kind} ${k} : caché`); assert.match(avec({[k]: {dx: 20, dy: 5}}), /<g data-rd="1" transform="translate\(20 5\)"/, `${s.kind} ${k} : déplacé`); }
            const roles = [...new Set(K1.map(k => k.split(':')[0]))].filter(r => r !== 'fond'); for (const r of roles) assert.notEqual(avec({[r + ':*']: {c: '#00aa55'}}), nu, `${s.kind} : tous les « ${r} »`);
            // une matière en plus : le morceau recoloré prend la même matière, dans sa nouvelle couleur
            const k = K1.find(x => /^(corde|rang|scene|nom):/.test(x)), bois = {matiere: {k: 'bois'}}, m0 = R.svg({...s, o: {...s.o, ...bois}}, 900), m1 = avec({[k]: {c: '#00aa55'}}, bois); assert.notEqual(m1, m0, `${s.kind} ${k} : la couleur avec une matière`); if (s.kind !== 'calligram') assert.ok((m1.match(/<pattern\b/g) || []).length >= 1 && sans(m1) !== sans(c0(s, k)), `${s.kind} : la matière reste`);
        }
        function c0(s, k) { return R.svg({...s, o: {...s.o, rd: {v: 1, W: 900, m: {[k]: {c: '#00aa55'}}}}}, 900); }
        const f = R.svg({...ex('etfrise'), o: {rd: {v: 1, W: 900, m: {[cles(R.svg(ex('etfrise'), 900)).find(k => /^scene:.*:legende$/.test(k)) || 'x']: {t: 'Ici naît Jeanne'}}}}}, 900); assert.match(f, /Ici naît Jeanne/, 'une légende brodée se réécrit');
        // la couleur demandée est la couleur obtenue : celle de la corde, de la laine ou de l'encre, jamais celle d'une ombre
        const main = (s, k) => RC.info(R.svg(s, 900), k)?.color, co = ex('etcordes'), kc = cles(R.svg(co, 900)), e0 = ex('etecharpe'), jean = kc.find(k => /^corde:[^:]+$/.test(k));
        for (const q of ['', ':fil', ':noeuds', ':boucle']) assert.equal(main(co, jean + q), '#b5432f', `la corde${q} : la couleur de sa branche`); assert.equal(main({...co, o: {...co.o, noms: 'etiquette'}}, kc.find(k => /etienne$/.test(k))), '#2f6f8f', 'une corde sans nœud, avec son étiquette'); assert.equal(main(co, 'barre'), '#a98458');
        const D = ext.diagramEtonnantsD.tricot(e0); assert.equal(main(e0, 'tricot'), D.cols[D.N.indexOf(Math.max(...D.N))], 'l’écharpe : sa laine la plus employée'); for (const f of ['pierre', 'bois', 'mur', 'lin']) assert.equal(main(ex('etcordes', {fond: f}), 'fond~2'), {pierre: '#c4b8a2', bois: '#cda678', mur: '#f3efe7', lin: '#e9dcc3'}[f], `le fond ${f}`);
        // une année de l'écharpe se touche : les mailles et la lumière posées dessus laissent passer le doigt (et la bulle)
        const tr = R.svg(e0, 900); assert.equal((tr.match(/<g transform="matrix\([^"]*"><g data-pc="rang:/g) || []).length, (tr.match(/<\/g><g pointer-events="none">/g) || []).length); assert.match(tr, /fill="url\(#[^)]*o\)" pointer-events="none"/);
        // un nom du portrait change d'un bloc, sombre ou clair : le visage reste ; la peau d'une mariée ne change pas avec sa robe
        const pp = port(), k1 = cles(R.svg(pp, 900)).find(k => /^nom:/.test(k)), bout = (v, k) => { const i = v.indexOf(`data-pc="${k}"`); return v.slice(i, v.indexOf('</g>', i)); }, avant = bout(R.svg(pp, 900), k1), apres = bout(R.svg({...pp, o: {...pp.o, rd: {v: 1, W: 900, m: {[k1]: {c: '#00aa55'}}}}}, 900), k1); assert.ok(!/#ffe9c6/.test(apres) && /fill="#00aa55"/.test(apres)); assert.deepEqual(apres.match(/fill-opacity="[^"]*"/g), avant.match(/fill-opacity="[^"]*"/g));
        const no = {kind: 'etfrise', o: {}, rows: [{scene: 'noce', text: 'Ici la noce'}]}, mar = cles(R.svg(no, 900)).find(k => /:mariee$/.test(k)), robe = bout(R.svg({...no, o: {rd: {v: 1, W: 900, m: {[mar]: {c: '#00aa55'}}}}}, 900), mar); assert.ok(!/#a5432f/.test(robe) && (robe.match(/#eedeb5/g) || []).length >= 3, 'la robe change, pas le visage ni les mains');
        // sur un diagramme ordinaire : la barre recolorée est dessinée en « plan » dans sa nouvelle couleur, plus aucun aplat de cette couleur
        const barres = {kind: 'bars', ...J(K.bars.sample())}, P = RC.pieces(R.svg(barres, 900), {}).find(p => /^a:/.test(p.key)), mv = R.svg({...barres, o: {...barres.o, matiere: {k: 'plan'}, rd: {v: 1, W: 900, m: {[P.key]: {c: '#00aa55'}}}}}, 900), [, defs, reste] = mv.match(/^<svg\b[^>]*><defs>([\s\S]*?)<\/defs>([\s\S]*)$/);
        assert.match(defs, /<rect width="24" height="24" fill="#00aa55"\/>/); assert.doesNotMatch(reste, /fill="#00aa55"/);
    });

    await t('dans les sept autres langues : tout ce que les dessins écrivent est traduit ; les scènes se tapent dans la langue', async () => {
        const D = new Map(); fs.readdirSync(path.join(appRoot, 'assets/i18n/src')).filter(f => f.endsWith('.tsv')).forEach(f => src('assets/i18n/src/' + f).split('\n').forEach(l => { const c = l.split('¦').map(x => x.trim()); if (c.length >= 8 && !l.startsWith('#') && !D.has(c[0])) D.set(c[0], c); }));
        const manque = new Set(), W = B.sb.window, T = ext.diagramEtonnantsD.test, SC = ['naissance', 'ecole', 'noce', 'moisson', 'forge', 'guerre', 'depart', 'retour', 'repos'], rows = (n, f) => Array.from({length: n}, (_, i) => f(i));
        const cas = () => [...KINDS.flatMap(k => [ex(k), {kind: k, rows: [], o: {}}]), port(), port({}, []), port({pQui: 'photo'}), port({pNom: 'Rose DURAND', pTitre: 'Titre'}), port({pTaille: 26}, rows(400, i => 'Nom ' + i)),
            ex('etcordes', {noeud: 'dix'}), ex('etcordes', {noeud: 'demenagement', couleurs: 'sexe'}), ex('etcordes', {noeud: 'acte', couleurs: 'siecle'}), {kind: 'etcordes', o: {}, rows: rows(45, i => ({name: 'Jean', branch: 'A', kids: i < 1 ? '' : 60, age: i < 3 ? '' : 60}))}, {kind: 'etcordes', o: {}, rows: [{name: 'Jean', kids: '', age: ''}, {name: 'Marie', kids: 0, age: 30}]},
            ...['vie', 'deces', 'mariages', 'temp'].map(quoi => ex('etecharpe', {quoi, montrerPatron: true, forme: 'couverture'})), {kind: 'etecharpe', o: {point: 'mousse', rangs: '1', montrerPatron: true}, rows: rows(9, i => ({year: 1800 + i, births: i % 4 ? i : ''}))}, {kind: 'etecharpe', o: {}, rows: rows(9, i => ({year: 1800 + i, births: i === 4 ? '' : i}))},
            {kind: 'etfrise', o: {}, rows: [...SC.map(scene => ({scene})), {scene: 'zzz', text: 'Mot'}]}, {kind: 'etfrise', o: {}, rows: rows(24, i => ({scene: i < 3 ? 'zzz' : 'noce', text: 'Mot', who: 'Jean, Marie'}))}];
        try { ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].forEach((lang, j) => {
            W.LCNDA_I18N = {lang, t: (s, v) => { const c = D.get(String(s).trim()); if (!c && /[a-zà-ÿ]{3}/i.test(s)) manque.add(s); return (c ? c[j + 1] : String(s)).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)); }};
            for (const s of cas()) for (const w of j ? [900] : [900, 390]) { const svg = R.svg(s, w); assert.doesNotMatch(svg, BAD, `${lang} ${s.kind}`); assert.doesNotMatch(svg, /\{(?:n|name|what|fill|k|l|m|w|p|r|h|a|b|y|year)\}/, `${lang} ${s.kind} : une variable reste écrite`); if (!j) for (const x of svg.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+x[1] >= 9 || w > 390, `${lang} ${s.kind} : ${x[1]} px`); }
            ext.diagramEtonnantsD.patron(ex('etecharpe')); D.get('naissance, école, noce, moisson, forge, guerre, départ, retour, repos')[j + 1].split(', ').forEach((x, i) => assert.equal(T.sceneOf(x), SC[i], `${lang} : « ${x} »`));
        }); } finally { delete W.LCNDA_I18N; }
        assert.deepEqual([...manque], []);
    });

    console.log(`\n${passed} réussis, ${failed} en échec`); fini = true; process.exit(failed ? 1 : 0);
})();
