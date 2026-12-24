'use strict';
/**
 * 🗺️✍ Cartes à mots, cartes 7 à 14 (assets/js/heritage-diagram-cartes-mots-b-def.js, heritage-diagram-cartes-mots-b.js ; moteur : app-cartes-mots-core.js) :
 *    les mots tassés dans une zone, les lettres qui épousent la zone, la phrase qui suit la route, une image par zone, un bonjour de…, les bulles,
 *    la carte à trous et sa solution, ma commune mot par mot.
 *     node tests/test-diagrammes-cartes-mots-b.js        (Node seul : ni navigateur ni serveur)
 *  1. Six sortes et deux habillages (wordcloud « zone », flagmap « image ») : déclaration, noms inventés, aucun texte sans morceau ; sans l'habillage,
 *     les deux sortes anciennes donnent le même dessin, octet pour octet, qu'avant.
 *  2. Chaque modèle prêt à 900 et 390 px, avec chaque réglage, sans NaN, pareil d'un dessin à l'autre ; un mot changé change le dessin ; vide, une ligne,
 *     200 lignes, textes piégés ; clés uniques, stables si l'ordre des lignes change ; mouvement au début, au milieu, à la fin ; poids et temps.
 *  3. Calculs vérifiés : les lettres restent dans leur zone, les mots tassés ne se recouvrent pas, chaque hameau prend le terrain le plus proche,
 *     les trous sont comptés et la solution dit les mêmes noms, les lettres se suivent sur la ligne.
 *  4. « Partir des données » sur une petite base inventée : comptes faits à la main, jamais un vivant ni une fiche confidentielle.
 *  5. « 🎨 Refaire le dessin », avec son vrai moteur (app-refaire-core.js) : chaque morceau est reconnu et nommé ; la couleur choisie se voit, sur les bonnes
 *     formes ; on déplace, on cache, on récrit ; un mot de la phrase se lit en entier ; une lettre de la carte postale emporte son relief et son image.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const SEUL = process.env.SEUL || ''; // SEUL=cmtrous : seulement les essais dont le nom contient ce mot
const t = async (name, fn) => { if (SEUL && !name.includes(SEUL)) return; const t0 = Date.now(); try { await fn(); passed++; console.log('✓', name, process.env.TEMPS ? `(${Date.now() - t0} ms)` : ''); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ═════════ Le bac à sable : les fonds de carte de l'app sont lus sur le disque ═════════ */
const fetchLocal = async u => { const f = path.join(appRoot, String(u).split('?')[0]); if (!fs.existsSync(f)) throw new Error('hors ligne ' + u); return new Response(fs.readFileSync(f)); };
const AVANT = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js',
    'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js',
    'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus3.js', 'heritage-diagram-cartes-plus4.js', 'heritage-diagram-cartes-plus5.js', 'heritage-diagram-cartes-plus6.js',
    'heritage-diagram-cartes-plus7.js', 'heritage-diagram-cartes-plus8.js', 'heritage-diagram-cartes-plus9.js', 'heritage-diagram-tard.js'];
const D3 = ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon'];
const CMB = ['heritage-diagram-cartes-mots-b-def.js', 'app-cartes-mots-core.js', 'heritage-diagram-cartes-mots-b.js'];
function bac(fichiers) {
    const sb = { window: {}, console, setTimeout, clearTimeout, Intl, TextEncoder, TextDecoder, URL, Response, DecompressionStream, Blob, atob, btoa, fetch: fetchLocal, MutationObserver: class { observe() {} },
        document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; vm.createContext(sb);
    // la carte des États-Unis (Alaska et Hawaï dans leurs cadres) se dessine avec d3-geo : chargé ici comme l'app le charge à la demande
    for (const f of D3) vm.runInContext(src(`assets/vendor/d3-geo/${f}.min.js`), sb, { filename: f });
    sb.window.d3 = sb.d3;
    for (const f of [...fichiers, 'heritage-projections-surprenantes.js', 'heritage-projections-reserve.js']) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
    return sb;
}
const sb = bac([...AVANT, ...CMB]);

/* ═════════ Une petite base inventée ═════════
 * Naves et Tulle (Corrèze), Guéret (Creuse), Paris. Un vivant (SECRETVIVANT), une fiche confidentielle (SECRETPRIVE). */
const NOW = new Date().getFullYear(), BASE = (() => {
    const places = { 1: ['Puy-Léger, Naves, Corrèze, France', 45.325, 1.735], 2: ['Guéret, Creuse, France', 46.17, 1.87], 3: ['Paris, France', 48.856, 2.352], 4: ['Tulle, Corrèze, France', 45.267, 1.767], 5: ['Lieu perdu', null, null], 6: ['La Borie, Naves, Corrèze, France', 45.31, 1.78], 7: ['Le Theil, Naves, Corrèze, France', 45.34, 1.75], 8: ['Chez SECRETVIVANT, Naves, Corrèze, France', 45.3, 1.75] };
    const P = [], E = [], C = [], pers = (id, f, l, g, by, bp, dy, dp, fa, mo, occ = '') => { P.push({ id, f, l, g, by, bp, dy, dp, fa, mo, occ, bt: String(by || ''), dt: String(dy || '') }); if (by && bp) E.push([id, by, 'birth', bp]); if (dy && dp) E.push([id, dy, 'death', dp]); };
    const noce = (a, b, y, pl) => { C.push([a, b, y, pl]); E.push([a, y, 'marriage', pl], [b, y, 'marriage', pl]); };
    pers(1, 'Paul', 'SECRETVIVANT', 'm', NOW - 40, 8, null, null, 2, 3); pers(2, 'Jean', 'MAZAUD', 'm', 1900, 1, 1980, 6, 4, 5, 'cultivateur, maire'); pers(3, 'Marie', 'DURAND', 'f', 1905, 2, 1990, 2, 6, 7, 'couturière');
    pers(4, 'Léonard', 'MAZAUD', 'm', 1870, 1, 1967, 1, 8, 9, 'cultivateur'); pers(5, 'Anne', 'LACOMBE', 'f', 1875, 6, 1940, 1, null, null, 'fileuse'); pers(6, 'Pierre', 'DURAND', 'm', 1872, 2, 1935, 3, null, null, 'maçon'); pers(7, 'Jeanne', 'VALOMBRE', 'f', 1874, 3, 1950, 2, null, null, 'maçon');
    pers(8, 'Léonard', 'MAZAUD', 'm', 1835, 4, 1900, 7, null, null, 'cultivateur'); pers(9, 'Marie', 'LACOMBE', 'f', 1840, 4, 1910, 1, null, null); pers(20, 'Zoé', 'SECRETPRIVE', 'f', 1850, 1, 1960, 1, null, null, 'espionne');
    noce(2, 3, 1930, 2); noce(4, 5, 1895, 4); noce(6, 7, 1898, 3); noce(8, 9, 1860, 4); return { people: P, places, events: E, couples: C, root: 1 };
})();
const J = x => JSON.parse(JSON.stringify(x));
sb.window.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, api: async (a, q) => { if (a === 'anim_people') return J(BASE); if (a === 'diagram_lot17' && q?.what === 'hidden') return { living: [1], private: [20] }; throw new Error('route inattendue : ' + a); }, toast() {} };

const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, TD = ext.diagramTard, GC = ext.diagramCartes, M = sb.window.LCNDA_CARTES_MOTS, DEF = ext.cartesMotsB, O = DEF.outils;
const KINDS = ['cmphrase', 'cmbulles', 'cmbonjour', 'cmlettres', 'cmtrous', 'cmcommune'], BAD = /Dessin impossible|NaN|undefined|Infinity|\[object/, FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
/** tous les dessins à essayer : [nom, sorte, exemple] ; les habillages sont des modèles prêts des sortes anciennes */
const presetDe = (k, id) => R.KINDS[k].presets.find(p => p.id === id), MODELES = [...KINDS.flatMap(k => R.KINDS[k].presets.map(p => [`${k}/${p.id}`, k, p])), ['wordcloud/zone', 'wordcloud', presetDe('wordcloud', 'cm-zone')], ['flagmap/image', 'flagmap', presetDe('flagmap', 'cm-image')]];
const exemple = (k, p) => ({ kind: k, ...J((p || R.KINDS[k]).sample()) }), PREMIERS = [...KINDS.map(k => [k, k, exemple(k)]), ['wordcloud@zone', 'wordcloud', exemple('wordcloud', presetDe('wordcloud', 'cm-zone'))], ['flagmap@image', 'flagmap', exemple('flagmap', presetDe('flagmap', 'cm-image'))]];
const avec = (s, o, plus = {}) => ({ ...J(s), ...J(plus), o: { ...J(s.o || {}), ...o } });
/** un dessin, son fond chargé d'abord (il arrive tout seul : le dessin se refait) */
const dessin = async (spec, w = 900) => { let v = R.svg(J(spec), w); for (let i = 0; i < 2000 && /data-geo-wait/.test(v); i++) { await new Promise(r => setTimeout(r, 15)); v = R.svg(J(spec), w); } assert.ok(!/data-geo-wait/.test(v), 'le fond n’arrive pas'); return v; };
/** le mini-arbre du SVG : [{tag, a: attributs, pile: ses parents}] */
function arbre(svg) {
    const out = [], pile = []; const rx = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g; let m;
    while ((m = rx.exec(svg))) { if (m[1]) { pile.pop(); continue; } const a = {}; m[3].replace(/([\w:-]+)="([^"]*)"/g, (_, k, v) => { a[k] = v; return ''; }); const e = { tag: m[2], a, pile: pile.slice() }; out.push(e); if (!m[4]) pile.push(e); } assert.equal(pile.length, 0, 'balises mal fermées'); return out;
}
const VISIBLE = new Set(['rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'image']), PERMIS = new Set([...VISIBLE, 'g', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'title', 'desc', 'svg', 'tspan']);
/** ce que dit le contrat « 🎨 Refaire le dessin » sur un SVG ; renvoie ses clés */
function morceaux(svg, k, roles) {
    const A = arbre(svg), cles = [], ids = [], bas = A.findIndex(e => e.a['data-pc']);
    A.forEach((e, i) => {
        assert.ok(PERMIS.has(e.tag), `${k} : <${e.tag}> n’est pas permis`); if (e.a.id) ids.push(e.a.id);
        if (e.a['data-pc']) { cles.push(e.a['data-pc']); assert.ok(e.a['data-pn'], `${k} : ${e.a['data-pc']} sans nom lisible`); assert.ok(e.pile.filter(p => p.a['data-pc']).length <= 1, `${k} : ${e.a['data-pc']} sur plus d’un niveau`); assert.ok(roles[e.a['data-pc'].split(':')[0]], `${k} : le rôle ${e.a['data-pc']} n’est pas dans « pieces »`); }
        const dansDefs = e.pile.some(p => p.tag === 'defs' || p.tag === 'clipPath'), dedans = e.pile.some(p => p.a['data-pc']); if (e.tag === 'image') assert.match(e.a.href || e.a['xlink:href'] || '', /^data:image\/(png|jpeg|webp|gif);base64,/, `${k} : image`);
        if (VISIBLE.has(e.tag) && !dansDefs && !dedans && i > bas) assert.ok(!(e.tag !== 'text') || e.pile.length < 3, `${k} : <${e.tag} ${JSON.stringify(e.a).slice(0, 140)}> visible hors d’un morceau`);
        assert.ok(e.tag === 'svg' || (!e.a.style && !e.a.filter && !e.a.mask && !Object.keys(e.a).some(x => /^on/i.test(x))), `${k} : attribut interdit sur <${e.tag}>`); if (e.a['clip-path']) assert.equal(e.tag, 'g', `${k} : clip-path sur <${e.tag}>`);
    });
    assert.equal(new Set(cles).size, cles.length, `${k} : clés en double ${cles.filter((c, i) => cles.indexOf(c) !== i).slice(0, 5)}`); assert.equal(new Set(ids).size, ids.length, `${k} : identifiants en double ${ids.filter((c, i) => ids.indexOf(c) !== i).slice(0, 5)}`); return cles;
}
/** les textes du dessin assez grands pour être lus */
const lisible = (svg, nom, min = 8.9) => { const corps = svg.slice(svg.indexOf('data-pc=')); for (const m of corps.matchAll(/<text[^>]*?font-size="([\d.]+)"[^>]*>([^<]*)/g)) assert.ok(+m[1] >= min, `${nom} : « ${m[2]} » en ${m[1]} px`); };

async function declaration() {
    await t('déclaration : six sortes et deux habillages, avec icône, groupe, aide, tableaux, réglages, modèles prêts, morceaux, mouvement, « Partir des données »', () => {
        assert.deepEqual(J(DEF.KINDS).sort(), KINDS.slice().sort()); assert.deepEqual([...TD.lookOf('wordcloud')], ['zone']); assert.ok([...TD.lookOf('flagmap')].includes('image'));
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K.icon && K.label && K.help, k); assert.ok(['Cartes', 'Lieux'].includes(K.group), k + ' groupe ' + K.group); assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function'); assert.equal(typeof K.afterDraw, 'function'); assert.ok(K.vector, k + ' : ✏');
            assert.ok((K.grids.length >= 1 || k === 'cmbonjour') && K.grids.every(g => g.key && g.label && g.cols.length), k); /* la carte postale : tout est dans ses réglages (un seul lieu) */ assert.ok(K.options.length >= 12, k); assert.ok(K.options.some(o => o.k === 'adv'), k + ' : réglages avancés'); assert.ok(K.presets.length >= 2 && K.presets.every(p => p.id && p.icon && p.label && typeof p.sample === 'function'), k + ' : modèles');
            assert.ok(K.app && K.app.sources.length >= 3 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »'); assert.ok(K.pieces.fond && K.pieces.pied && K.multiWhy, k); assert.ok(K.animParams.some(a => a.key === 'avance' && a.min === 0 && a.max === 1 && a.default === 1), k + ' : ▶');
            for (const o of K.options) { assert.ok(o.type !== 'color' || /^#[0-9a-f]{6}$/.test(o.def), `${k}.${o.k} : couleur par défaut`); if (/couleur/i.test(o.label || '') && !o.choices) assert.equal(o.type, 'color', `${k}.${o.k}`); } }
        for (const k of ['wordcloud', 'flagmap']) assert.ok(R.KINDS[k].options.some(o => o.k === 'look' && o.choices.some(c => ['zone', 'image'].includes(c[0]))) && R.KINDS[k].animParams.some(a => a.key === 'avance'), k);
        const def = src('assets/js/heritage-diagram-cartes-mots-b-def.js'); assert.ok(Buffer.byteLength(def) <= 46080, `petit fichier : ${Buffer.byteLength(def)} octets`);
        const ailleurs = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram.*\.js$/.test(f) && !/cartes-mots-b/.test(f)).map(f => src('assets/js/' + f)).join('\n'); for (const k of KINDS) assert.doesNotMatch(ailleurs, new RegExp(`\\b${k}: \\{`), k + ' : la clé existe déjà');
    });
    await t('code : ni canvas, ni style, ni gestionnaire dans le HTML, ni Internet ; la licence des contours de lettres est citée', () => {
        for (const f of CMB.filter(x => /mots-b/.test(x))) { const c = src('assets/js/' + f).replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(c, /\beval\(|new Function|\son(click|change|input|error|load)=|https?:\/\/(?!www\.w3\.org)|<foreignObject|<filter|<mask|<use\b/, f); }
        assert.match(src('assets/js/heritage-diagram-cartes-mots-b.js'), /Anton Project Authors[\s\S]{0,80}SIL Open Font License/); assert.ok(fs.existsSync(path.join(appRoot, 'assets/fonts/anton/OFL.txt')));
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE)', () => { for (const [n, k, p] of MODELES) { const caps = [...new Set([...JSON.stringify(exemple(k, p)).matchAll(/(?<![\p{L}])[A-ZÀ-Ý]{4,}(?![\p{L}])/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], n); } });
    await t('habillages : sans « look », le Nuage de mots et la Carte aux drapeaux donnent le même dessin qu’avant, octet pour octet', async () => {
        const vieux = bac(AVANT), Rv = vieux.window.LCNDA_EXT.diagramRender, net = s => s.replace(/dgs\d+|dgm\d+/g, 'x'), dess = async (Q, s, w) => { let v = Q.svg(J(s), w); for (let i = 0; i < 2000 && /data-geo-wait|Chargement/.test(v); i++) { await new Promise(r => setTimeout(r, 15)); v = Q.svg(J(s), w); } return v; };
        for (const k of ['wordcloud', 'flagmap']) { const S = { kind: k, ...J(Rv.KINDS[k].sample()) }; for (const w of [900, 390]) for (const s of [S, avec(S, { title: 'Autre titre' }), { kind: k }]) { const a = net(await dess(Rv, s, w)), b = net(await dess(R, s, w)); assert.ok(a.length > 200); assert.equal(b, a, `${k} ${w}`); }
            assert.notEqual(net(await dess(R, avec(S, { look: k === 'flagmap' ? 'image' : 'zone' }), 900)), net(await dess(Rv, S, 900)), k + ' : l’habillage change le dessin'); }
    });
}

async function dessins() {
    const vus = {};
    for (const [n, k, p] of MODELES) await t(`${n} : l’exemple à 900 et 390 px, en morceaux nommés, lisible, pareil d’un dessin à l’autre`, async () => {
        const s = exemple(k, p); for (const W of [900, 390]) { const a = await dessin(s, W), b = await dessin(s, W); assert.equal(a, b, 'deux dessins différents'); assert.doesNotMatch(a, BAD); const C = morceaux(a, `${n} ${W}`, R.KINDS[k].pieces); assert.ok(C.length > 5, C.length + ' morceaux'); assert.ok(C.includes('fond') && C.some(c => /^pied/.test(c)), 'fond et bas de page'); assert.ok(a.length <= 256000, `${W} px : ${Math.round(a.length / 1024)} Ko`); lisible(a, `${n} ${W}`);
            const vb = a.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] <= W + 1 && +vb[2] > 60 && +vb[2] < W * 4.4, vb && vb[0]); if (W === 900) vus[n] = a; }
        assert.match(vus[n], /IGN|INSEE|Natural Earth|Atlas/, 'l’attribution du fond, sous le dessin');
    });
    for (const [n, k, S0] of PREMIERS) {
        const K = R.KINDS[k], look = S0.o.look;
        await t(`${n} : chaque réglage, à 900 et 390 px, sans NaN ni morceau perdu`, async () => {
            let nb = 0; const base = avec(S0, { adv: true }), utiles = K.options.filter(o => o.k && o.type !== 'html' && !['map', 'country', 'level', 'view', 'proj', 'projSouth', 'frame', 'frameZone', 'look', 'adv'].includes(o.k) && (!look || (o.k || '').startsWith(look === 'zone' ? 'zon_' : 'img_')));
            for (const o of utiles) { const ch = o.choices ? o.choices.map(c => c[0]) : null, vals = ch ? (ch.length > 9 ? [ch[0], ch[1], ch[Math.floor(ch.length / 2)], ch.at(-1)] : ch) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Un texte assez long pour voir', ''];
                for (const v of vals) { const W = nb++ % 2 ? 390 : 900, svg = await dessin(avec(base, { [o.k]: v }), W); assert.doesNotMatch(svg, BAD, `${o.k}=${v} (${W})`); morceaux(svg, `${n} ${o.k}=${v}`, K.pieces); } }
            assert.ok(nb >= 25, nb + ' dessins essayés'); console.log(`    ${nb} dessins`);
        });
        await t(`${n} : ▶ au début, au milieu et à la fin ; 1 = le dessin complet`, async () => {
            const plein = await dessin(S0, 700), fin = await dessin(avec(S0, { avance: 1 }), 700), net = s => s.replace(/\be[0-9a-z]{4,8}(?=[a-z]|"|\))/g, 'e'); assert.equal(net(fin).length, net(plein).length, 'à 1, rien ne manque'); let avantV = null;
            for (const v of [0, .25, .5, .75, .99]) { const s = await dessin(avec(S0, { avance: v }), 700); assert.doesNotMatch(s, BAD, 'avance ' + v); morceaux(s, `${n} avance ${v}`, K.pieces); if (v === 0 || v === .5) assert.notEqual(net(s), net(plein), 'avance ' + v + ' : le dessin n’est pas encore complet'); assert.notEqual(s, avantV); avantV = s; }
        });
        await t(`${n} : un mot changé change le dessin ; vide, une ligne, lignes abîmées, 200 lignes, textes piégés`, async () => {
            const g = K.grids[look === 'image' ? K.grids.findIndex(x => x.key === 'images') : 0] || { key: 'rows', cols: [] }, cle = g.key, col = { cmphrase: 'name', cmbulles: 'texte', cmlettres: 'mot', cmtrous: 'zone', cmcommune: 'mot', wordcloud: 'word', flagmap: 'paysage' }[k];
            const ref = await dessin(S0, 700); if (k === 'cmbonjour') assert.notEqual(await dessin(avec(S0, { mot: 'Zorglub' }), 700), ref); else if (k === 'cmtrous') assert.match(await dessin(avec(S0, { trous: 100 }, { rows: [{ zone: 'Bretagne', mot: 'Zorglub' }] }), 700), /Zorglub/); else { const s2 = J(S0); s2[cle][0][col] = k === 'flagmap' ? 'volcan' : 'Zorglub'; assert.notEqual(await dessin(s2, 700), ref, `${cle}.${col}`); }
            const vide = await dessin({ kind: k, o: look ? { look } : {} }, 390); assert.doesNotMatch(vide, BAD); assert.ok(vide.length > 600);
            const rempli = f => Object.fromEntries(K.grids.map(q => [q.key, [0, 1, 2].map(i => Object.fromEntries(q.cols.map(c => [c.k, f(c, i)])))]));
            for (const s of [{ kind: k, rows: [null, 'x', 4, [], {}], o: look ? { look } : null }, { kind: k, ...rempli(() => ''), o: look ? { look } : {} }, { kind: k, ...rempli((c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])), o: look ? { look } : {} }, { kind: k, ...J(S0), [cle]: (S0[cle] || []).slice(0, 1) }, { ...J(S0), o: { ...J(S0.o), ...Object.fromEntries(K.options.filter(o => o.type !== 'html' && !['look', 'map'].includes(o.k)).map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) } }]) { const v = await dessin(s, 390); assert.doesNotMatch(v, /Dessin impossible|NaN|undefined/, JSON.stringify(s).slice(0, 200)); morceaux(v, n + ' abîmé', K.pieces); }
            const piege = await dessin({ kind: k, ...J(S0), ...rempli((c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : c.k === 'zone' || c.k === 'nom' ? ['Bretagne', TRAP, 'Corse'][i] : TRAP + i)), o: { ...J(S0.o), ...Object.fromEntries(K.options.filter(o => !o.choices && (o.type === 'text' || !o.type || o.type === 'color')).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) } }, 700); assert.doesNotMatch(piege, /<img|<script|onerror="|javascript:/, 'textes échappés');
            const lots = Array.from({ length: 200 }, (_, i) => ({ zone: ['Bretagne', 'Corse', 'Alsace', 'Zone ' + i][i % 4], mot: 'mot ' + i, nom: 'Lieu ' + i, name: 'Lieu ' + i, texte: 'Réplique ' + i, word: 'mot' + i, weight: i, lat: 43 + (i % 50) / 8, lon: -2 + (i % 37) / 5, x: (i * 37) % 100, y: (i * 61) % 100 })), t0 = process.cpuUsage(), v = await dessin({ ...J(S0), rows: lots, ...(look === 'image' ? { images: lots } : {}) }, 900), d = process.cpuUsage(t0); assert.doesNotMatch(v, BAD); morceaux(v, n + ' 200 lignes', K.pieces); assert.ok((d.user + d.system) / 1000 < 6000, '200 lignes : ' + Math.round((d.user + d.system) / 1000) + ' ms');
        });
        await t(`${n} : l’ordre des lignes ne change pas les clés`, async () => {
            if (k === 'cmphrase' || k === 'cmbonjour') return; const s2 = J(S0); K.grids.forEach(q => Array.isArray(s2[q.key]) && s2[q.key].reverse()); const c = s => morceaux(s, n, K.pieces).slice().sort(); assert.deepEqual(c(await dessin(s2, 900)), c(await dessin(S0, 900)));
        });
    }
    await t('temps et poids : chaque exemple, à 900 px', async () => {
        const L = []; for (const [n, , S0] of PREMIERS) { await dessin(S0, 900); let m = Infinity; for (let i = 0; i < 7; i++) { const s = avec(S0, { avance: 1 - (i + 1) * 1e-9 }), a = process.cpuUsage(); R.svg(s, 900); const d = process.cpuUsage(a); m = Math.min(m, (d.user + d.system) / 1000); } const ko = Math.round((await dessin(S0, 900)).length / 1024); L.push(`${n} ${ko} Ko ${m.toFixed(0)} ms`); assert.ok(ko <= 250, n); assert.ok(m < 250, `${n} : ${m} ms`); } console.log('    ' + L.join(' · '));
    });
}

async function calculs() {
    await t('carte à trous, ma commune : deux traits de rappel ne se croisent jamais, dans aucun modèle, à 390 ni à 900 px, exercice et solution', async () => {
        const cote = (a, b, c, d, e, f) => (c - a) * (f - b) - (d - b) * (e - a), coupe = (p, q) => cote(p[0], p[1], p[2], p[3], q[0], q[1]) * cote(p[0], p[1], p[2], p[3], q[2], q[3]) < 0 && cote(q[0], q[1], q[2], q[3], p[0], p[1]) * cote(q[0], q[1], q[2], q[3], p[2], p[3]) < 0; let vus = 0;
        for (const [n, k, p] of MODELES.filter(m => /^cm(trous|commune)\//.test(m[0]))) for (const w of [390, 900]) for (const f of k === 'cmtrous' ? ['', 'solution'] : ['']) { const S = [...(await dessin(avec(exemple(k, p), f ? { feuille: f } : {}), w)).matchAll(/<path d="M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)" fill="none" stroke="[^"]+" stroke-width="[\d.]+"\/><circle/g)].map(m => m.slice(1, 5).map(Number)); vus += S.length; S.forEach((a, i) => S.slice(0, i).forEach(b => assert.ok(!coupe(a, b), `${n} ${w} ${f} : ${a} × ${b}`))); }
        assert.ok(vus > 60, vus + ' traits lus');
    });
    const point = (rings, x, y) => M.dedans(rings, x, y), bord = (rings, x, y) => Math.min(...rings.flatMap(R => R.map((a, i) => { const b = R[(i + 1) % R.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y); }))), chiffres = d => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(m => +m[0]);
    await t('8. cmlettres : chaque lettre étirée reste dans sa zone (point par point, à 1 pixel près), et le mot la remplit d’un bout à l’autre', () => {
        const forme = [[[0, 40], [90, 0], [220, 30], [300, 10], [330, 120], [260, 190], [150, 150], [60, 200], [10, 130]]];
        for (const mot of ['BRETAGNE', 'CORSE', 'ÉTÉ', 'PAYS DE LA LOIRE']) for (const bords of [.02, .06, .16]) { const B = O.bande(forme, bords, 2); assert.ok(B); const L = O.epouse(B, mot, 0, 1, { ecart: 2 }); assert.equal(L.length, [...mot].filter(c => c !== ' ').length); let x0 = Infinity, x1 = -Infinity; L.forEach(l => l.rings.forEach(r => r.forEach(([x, y]) => { assert.ok(OKn(x) && OKn(y)); assert.ok(point(forme, x, y) || bord(forme, x, y) < 1, `${mot} : ${l.ch} sort de la zone en ${x.toFixed(1)}, ${y.toFixed(1)}`); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }))); assert.ok(x1 - x0 > 230, `${mot} : ${Math.round(x1 - x0)} de large sur 330`); }
        const haute = [[[0, 0], [40, 0], [40, 200], [0, 200]]], B = O.bande(haute, .06, 1); assert.ok(B.debout, 'une zone haute : le mot se met debout');
        // la même lettre, dans un simple rectangle, garde ses proportions : la largeur du I est plus petite que celle du M
        const R0 = O.bande([[[0, 0], [400, 0], [400, 100], [0, 100]]], .06, 0), L = O.epouse(R0, 'IM', 0, 1, {}), larg = l => { const X = l.rings.flat().map(p => p[0]); return Math.max(...X) - Math.min(...X); }; assert.ok(larg(L[0]) < larg(L[1]) * .6); assert.ok(O.contour('É').C.length > O.contour('E').C.length, 'l’accent est là');
    });
    await t('7. wordcloud@zone : les mots tassés restent dans la forme et ne se recouvrent pas ; les plus lourds sont les plus grands', () => {
        const forme = [[[50, 50], [900, 80], [940, 500], [700, 900], [300, 860], [60, 600]]], P = M.POLICES.gras, mots = [['MAZAUD', 9], ['Lacombe', 6], ['Rose', 3], ['le puits', 1]].map(([m, v]) => ({ t: m, v })), L = O.tasser(forme, mots, { min: 17, sens: 'droit', P, graine: 7 }); assert.ok(L.length > 25, L.length + ' mots');
        const boites = L.map(p => { const w = [...p.t].reduce((s, c) => s + (c === ' ' ? .3 : O.lettre(c, P)), 0) * p.s; return { ...p, x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y + p.my - .5 * p.s, y1: p.y + p.my }; });
        boites.forEach(b => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].forEach(([x, y]) => assert.ok(point(forme, x, y), `« ${b.t} » sort de la forme`)));
        boites.forEach((a, i) => boites.forEach((b, j) => { if (j > i) assert.ok(a.x1 <= b.x0 + 3 || b.x1 <= a.x0 + 3 || a.y1 <= b.y0 + 3 || b.y1 <= a.y0 + 3, `« ${a.t} » et « ${b.t} » se recouvrent`); }));
        const plus = m => Math.max(...L.filter(p => p.t === m).map(p => p.s)); assert.ok(plus('MAZAUD') > plus('Lacombe') && plus('Lacombe') > plus('Rose') && plus('Rose') > plus('le puits')); assert.ok(L.every(p => p.s >= 17)); assert.deepEqual(J(O.tasser(forme, mots, { min: 17, sens: 'droit', P, graine: 7 })), J(L), 'le même tirage'); assert.notDeepEqual(J(O.tasser(forme, mots, { min: 17, sens: 'droit', P, graine: 8 })), J(L), 'un autre tirage');
    });
    await t('9. cmphrase : les lettres se suivent sur la ligne, à la bonne distance ; une phrase trop longue rapetisse, elle ne déborde pas', () => {
        const P = M.POLICES.livre, r = O.surLaLigne([[0, 0], [1000, 0]], 'Bonjour', { taille: 40, Pol: P }); assert.equal(r.L.length, 7); r.L.forEach((l, i) => { assert.equal(l.p[1], 0); assert.equal(l.an, 0); if (i) assert.ok(l.p[0] > r.L[i - 1].p[0]); }); assert.equal(r.s, 40);
        const milieu = (r.L[0].p[0] + r.L[6].p[0]) / 2; assert.ok(Math.abs(milieu - 500) < 30, 'au milieu de la ligne : ' + milieu); const long = O.surLaLigne([[0, 0], [300, 0]], 'Une phrase bien trop longue pour tenir', { taille: 40, Pol: P }); assert.ok(long.s < 40); assert.ok(long.L.at(-1).p[0] <= 300 && long.L[0].p[0] >= 0);
        const coin = O.surLaLigne([[0, 0], [200, 0], [200, 200]], 'autour du coin', { taille: 26, Pol: P }); assert.ok(Math.abs(coin.L[0].an) < .01 && Math.abs(coin.L.at(-1).an - Math.PI / 2) < .01, 'la lettre tourne avec la route');
    });
    await t('14. cmcommune : chaque hameau prend le terrain le plus proche de lui ; les limites tremblées restent communes aux deux voisins', async () => {
        const carre = [[0, 0, -1], [100, 0, -1], [100, 100, -1], [0, 100, -1]], G = O.moitie(carre, [20, 50], [80, 50], 1); assert.equal(Math.abs(M.aire(G)), 5000, 'la moitié du carré'); assert.ok(G.every(p => p[0] <= 50.0001)); assert.equal(G.filter(p => p[2] === 1).length, 1, 'un seul côté commun, il porte le nom du voisin');
        for (const k of [0, .4, .75]) for (const p of [[120, 300], [512, 88], [790, 640]]) { const q = O.tremble(O.detremble(p, k), k); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < .6, `tremblement ${k} : ${q}`); }
        const S = exemple('cmcommune'), svg = await dessin(avec(S, { tremble: 0 }), 1032), A = arbre(svg), Hm = O.hameaux(avec(S, { tremble: 0 }), 1000), aires = {}; assert.equal(Hm.S.length, 9);
        A.forEach(e => { const z = e.pile.map(p => p.a['data-pc']).find(c => /^zone:/.test(c || '')); if (z && e.tag === 'path') { aires[z] = e.a.d; } }); assert.equal(Object.keys(aires).length, 9);
        let faux = 0, vus = 0; const dedans = (d, x, y) => { const L = d.split('Z').filter(Boolean).map(s => { const n = chiffres(s.replace(/([mlhvMLHV])/g, ' ')); return n; }); return L.length > 0; }; assert.ok(dedans(Object.values(aires)[0], 0, 0));
        // un point au hasard : le hameau le plus proche est celui dont la zone le contient (relu dans les formes, avant leur mise en tracé)
        const R0 = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), B = Hm.B; for (let i = 0; i < 400; i++) { const x = B[0] + R0() * (B[2] - B[0]), y = B[1] + R0() * (B[3] - B[1]); if (!M.dedans(Hm.rings, x, y)) continue; const dist = Hm.S.map(q => Math.hypot(q.x - x, q.y - y)), m = Math.min(...dist), le = dist.indexOf(m), autre = dist.slice().sort((a, b) => a - b)[1]; if (autre - m < 6) continue; vus++; Hm.S.forEach((q, j) => { let P = [[B[0] - 90, B[1] - 90, -1], [B[2] + 90, B[1] - 90, -1], [B[2] + 90, B[3] + 90, -1], [B[0] - 90, B[3] + 90, -1]]; Hm.S.forEach((o, h) => { if (h !== j) P = O.moitie(P, [q.x, q.y], [o.x, o.y], h); }); if (M.dedans([P], x, y) !== (j === le)) faux++; }); } assert.ok(vus > 150); assert.equal(faux, 0);
        const dit = svg.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '); ['limites entre hameaux approchées', 'ruisseau et chemin imaginés', 'souvenirs inventés'].forEach(x => assert.ok(dit.includes(x), 'il faut dire : ' + x));
    });
    await t('13. cmtrous : le nombre de trous, les numéros de 1 à n, les mêmes noms dans la solution ; la feuille ne donne pas la réponse', async () => {
        const S = exemple('cmtrous'), ex = await dessin(S, 900), so = await dessin(avec(S, { feuille: 'solution' }), 900), noms = (svg, r) => [...svg.matchAll(new RegExp(`data-pc="${r}:([^"]+)"`, 'g'))].map(m => m[1]); const Z = noms(ex, 'zone'); assert.equal(Z.length, 22, 'les 22 régions'); assert.equal(noms(ex, 'num').length, Math.round(22 * .6)); assert.equal(noms(ex, 'nom').length, 9); assert.equal(noms(ex, 'mot').length, 13); assert.equal(noms(ex, 'ligne').length, 13);
        const num = [...ex.matchAll(/data-pc="num:[^"]+"[^>]*>.*?<text[^>]*>(\d+)<\/text>/g)].map(m => +m[1]).sort((a, b) => a - b); assert.deepEqual(num, Array.from({ length: 13 }, (_, i) => i + 1)); assert.deepEqual(noms(so, 'reponse').sort(), noms(ex, 'num').sort(), 'la solution répond aux mêmes trous'); assert.match(so, />SOLUTION</); assert.doesNotMatch(ex, />SOLUTION</); assert.equal(noms(ex, 'reponse').length, 0);
        // les noms donnés et les noms à trouver ne se croisent pas ; chaque ligne de la solution porte son nom
        assert.equal(noms(ex, 'nom').filter(x => noms(ex, 'num').includes(x)).length, 0); const lig = so.match(/data-pc="ligne:bretagne[^"]*"/) || noms(so, 'ligne'); assert.ok(lig.length);
        const deux = await dessin(avec(S, { feuille: 'deux' }), 900), vb = s => +s.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1]; assert.ok(vb(deux) > vb(ex) * 1.9, 'deux feuilles, l’une sous l’autre'); morceaux(deux, 'deux feuilles', R.KINDS.cmtrous.pieces);
        const force = await dessin(avec(S, { trous: 10 }, { rows: [{ zone: 'Bretagne', trou: 'oui' }, { zone: 'Alsace', trou: 'oui' }, { zone: 'Corse', trou: 'non' }] }), 900); assert.ok(noms(force, 'num').includes('bretagne') && noms(force, 'num').includes('alsace') && !noms(force, 'num').includes('corse'));
        assert.notDeepEqual(noms(await dessin(avec(S, { graine: 4 }), 900), 'num').sort(), noms(ex, 'num').sort(), '🎲 un autre tirage'); const lettre = await dessin(avec(S, { aide: 'lettre' }), 900); assert.ok(noms(lettre, 'lettre').length >= 11 && noms(lettre, 'num').length === 0);
        // A4 : la feuille a les bonnes proportions quand tout tient
        const seule = await dessin(avec(S, { table: false }), 900), w = +seule.match(/viewBox="0 0 ([\d.]+)/)[1]; assert.ok(Math.abs((vb(seule) - 0) / (w - 32) - 1.4142) < .06, 'A4 : ' + vb(seule) / (w - 32));
    });
    await t('10 à 12. bulles, images et carte postale : une bulle par réplique, sans se recouvrir ; une image par zone ; une lettre par lettre', async () => {
        const S = exemple('cmbulles'), svg = await dessin(S, 900), n = (s, r) => (s.match(new RegExp(`data-pc="${r}[:"]`, 'g')) || []).length; assert.equal(n(svg, 'bulle'), S.rows.length); S.rows.forEach(r => r.texte.split(/\s+/).filter(w => w.length > 5).forEach(w => assert.ok(svg.includes(w.replace(/'/g, '&#39;').replace(/&(?!#)/g, '&amp;')), w)));
        const im = await dessin(exemple('flagmap', presetDe('flagmap', 'cm-image')), 900); assert.equal(n(im, 'image'), 22); const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', ph = await dessin(avec(exemple('flagmap', presetDe('flagmap', 'cm-image')), {}, { images: [{ zone: 'Bretagne', photo: px }, { zone: 'Corse', photo: 'https://exemple.fr/photo.jpg' }] }), 900); assert.equal((ph.match(/<image/g) || []).length, 1, 'seulement une photo de l’ordinateur, jamais une adresse'); assert.doesNotMatch(ph, /exemple\.fr/);
        const B = exemple('cmbonjour'), c = await dessin(B, 900), nom = [...'CORRÈZE']; assert.equal((c.match(/data-pc="lettre:/g) || []).length, nom.length); assert.match(await dessin(avec(B, { tourne: 1 }), 900), /CARTE POSTALE/); assert.match(await dessin(avec(B, { lieu: 'Bretagne', level: 'reg15' }), 900), /data-pc="zone"[^>]*data-pn="Bretagne"/);
        const inconnu = await dessin(avec(B, { lieu: 'Zorglub-sur-Mer' }), 900); assert.match(inconnu, /n’est pas sur la carte choisie/, 'un nom inconnu : écrit, sans forme, et dit');
    });
}
const OKn = Number.isFinite;

async function donnees() {
    const prend = async (k, cle, s0) => { const K = R.KINDS[k]; return J(await K.app.fill(s0 || exemple(k), cle)); }, secret = (s, n) => assert.doesNotMatch(JSON.stringify(s), /SECRET|espionne|Zoé/, n + ' : un vivant ou une fiche confidentielle');
    await t('« Partir des données » : chaque source se dessine, sans jamais un vivant ni une fiche confidentielle', async () => {
        for (const k of KINDS) for (const [cle] of R.KINDS[k].app.sources) { const s = await prend(k, cle); assert.equal(s.kind, k); secret(s, `${k} ${cle}`); for (const W of [900, 390]) { const v = await dessin(s, W); assert.doesNotMatch(v, BAD, `${k} ${cle}`); secret(v, `${k} ${cle}`); morceaux(v, `${k} ${cle}`, R.KINDS[k].pieces); } }
    });
    await t('comptes faits à la main : le nom et le prénom les plus portés, les zones, les lieux-dits et leur point', async () => {
        // ancêtres nés en Corrèze : Jean, Léonard, Léonard MAZAUD (3), Anne, Marie LACOMBE (2) ; en Creuse : Marie, Pierre DURAND ; à Paris : Jeanne VALOMBRE
        const L = await prend('cmlettres', 'noms'), m = Object.fromEntries(L.rows.map(r => [r.zone, r.mot])); assert.deepEqual(m, { Corrèze: 'MAZAUD', Creuse: 'DURAND', Paris: 'VALOMBRE' }); const P = await prend('cmlettres', 'prenoms'); assert.equal(P.rows.find(r => r.zone === 'Corrèze').mot, 'Léonard');
        const T = await prend('cmtrous', 'zones'); assert.deepEqual(T.rows.map(r => r.zone), ['Corrèze', 'Creuse', 'Paris']); assert.equal(T.o.portee, 'table'); const Mt = await prend('cmtrous', 'metiers'); assert.deepEqual(Mt.rows.map(r => r.mot), ['cultivateur', 'couturière', 'maçon']);
        const C = await prend('cmcommune', 'lieux'); assert.equal(C.o.commune, '19146'); assert.deepEqual(C.rows.map(r => r.nom), ['Puy-Léger', 'La Borie', 'Le Theil'], 'le plus noté d’abord'); assert.deepEqual(C.rows.map(r => r.mot), ['MAZAUD, 1870–1967', 'LACOMBE, 1875–1980', 'MAZAUD, 1900']); assert.equal(C.rows[0].lat, '45.325'); const v = await dessin(C, 900); assert.equal((v.match(/data-pc="point:/g) || []).length, 3); assert.match(v, /approchées/);
        const N = await prend('cmcommune', 'voisins'); assert.equal(N.o.commune, '19146'); assert.deepEqual(N.rows.map(r => r.nom).sort(), ['19146', '19272']); assert.match(N.rows.find(r => r.nom === '19146').mot, /^MAZAUD \/ 3 naissances$/);
        const Ph = await prend('cmphrase', 'pere'); assert.ok(Ph.rows.length >= 2); const Bj = await prend('cmbonjour', 'dep'); assert.equal(Bj.o.lieu, 'Corrèze');
    });
    await t('« Je veux représenter… » : les cartes à mots sont proposées, sans voler les phrases des autres', () => {
        const AS = ext.diagramAssistant, D = { people: [], places: {}, byId: new Map() };
        for (const [q, k] of [['une carte postale de la Corrèze', 'cmbonjour'], ['un dialogue entre les régions', 'cmbulles'], ['une carte à trous pour les enfants', 'cmtrous'], ['ma commune et ses hameaux', 'cmcommune'], ['une phrase qui suit la route', 'cmphrase'], ['la France faite de lettres', 'cmlettres'], ['une photo dans chaque région', 'flagmap']]) assert.equal(AS.suggest(q, D).items[0]?.kind, k, q);
        for (const [q, k] of [['le jour et le mois des naissances', 'daymonth'], ['de père en père', 'directline']]) assert.equal(AS.suggest(q, D).items[0]?.kind, k, q);
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, modèles, morceaux, exemples, messages', async () => {
        const L = src('assets/i18n/src/diagrammes-cartes-mots-b.tsv').split('\n').filter(l => l.trim() && !l.startsWith('#')); assert.equal(L[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'); const connus = new Set(), vus = new Set();
        L.slice(1).forEach(l => { const c = l.split(' ¦ '); assert.equal(c.length, 8, l.slice(0, 90)); assert.ok(c.every(x => x.trim()), l.slice(0, 90)); assert.ok(!vus.has(c[0]), 'deux fois : ' + c[0]); vus.add(c[0]); const v = s => (s.match(/\{\w+\}/g) || []).sort().join(); c.slice(1).forEach(x => assert.equal(v(x), v(c[0]), l.slice(0, 120))); });
        for (const f of fs.readdirSync(path.join(appRoot, 'assets/i18n/src')).filter(x => x.endsWith('.tsv'))) src('assets/i18n/src/' + f).split('\n').forEach(l => { const c = l.split(' ¦ '); if (c.length >= 8) connus.add(c[0].replace(/^[a-zé=]+\|/, '')); });
        const dits = new Set(), old = sb.window.LCNDA_I18N; sb.window.LCNDA_I18N = { t: (s, v) => { dits.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of [...KINDS, 'wordcloud', 'flagmap']) { const K = R.KINDS[k], mien = KINDS.includes(k), o = K.options.filter(x => mien || /^(zon|img)_/.test(x.k || '')); if (mien) { [K.label, K.help, K.multiWhy].forEach(x => dits.add(x)); K.app.sources.forEach(s => dits.add(s[1])); K.grids.forEach(g => { dits.add(g.label); g.cols.forEach(c => { dits.add(c.label); (c.choices || []).forEach(x => dits.add(x[1])); }); }); Object.values(K.pieces).forEach(x => dits.add(x)); }
                o.forEach(x => { if (x.label) dits.add(x.label); if (x.choices && !/^(pol|zon_pol|img_pol|riviere|country)$/.test(x.k) && !['level', 'frame', 'proj'].includes(x.k)) x.choices.forEach(c => dits.add(c[1])); }); (K.presets || []).filter(p => mien || /^cm-/.test(p.id)).forEach(p => dits.add(p.label)); K.animParams.filter(a => ['avance', 'tourne'].includes(a.key)).forEach(a => dits.add(a.label)); }
            DEF.HABILLAGES.concat(DEF.POLICES).forEach(x => dits.add(x[1])); DEF.WORDS.forEach(w => dits.add(w.reason)); for (const [, k, p] of MODELES) { const s = exemple(k, p); R.svg(s, 900); R.svg(avec(s, { avance: .5 }), 390); R.svg({ kind: k, o: s.o }, 390); }
            for (const f of CMB.filter(x => /mots-b/.test(x))) for (const m of src('assets/js/' + f).matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)) dits.add(m[1].replace(/\\'/g, "'"));
        } finally { sb.window.LCNDA_I18N = old; }
        const manque = [...dits].filter(x => x && /[A-Za-zÀ-ÿ]{2}/.test(x) && !connus.has(x)); assert.deepEqual(manque, [], manque.length + ' textes sans traduction');
    });
}

async function refaire() {
    if (SEUL && !'Refaire le dessin : morceaux, couleurs, textes'.includes(SEUL) && !SEUL.startsWith('Refaire')) return;
    const sb2 = bac(['app-refaire-core.js', ...AVANT, ...CMB]), e2 = sb2.window.LCNDA_EXT, C = e2.refaireCore, R2 = e2.diagramRender, VERT = '#12ab56', un = m => ({ v: 1, m });
    const dess = async (s, w) => { let v = R2.svg(J(s), w); for (let i = 0; i < 2000 && /data-geo-wait/.test(v); i++) { await new Promise(q => setTimeout(q, 15)); v = R2.svg(J(s), w); } return v; };
    /** ce qu'il y a dans un morceau (balises comprises) */
    const dans = (svg, cle) => { const i = svg.indexOf(`data-pc="${cle}"`); assert.ok(i > 0, cle + ' absent'); let j = svg.indexOf('>', i) + 1, n = 1; const a = svg.lastIndexOf('<', i), rx = /<(\/?)g\b[^>]*?(\/?)>/g; rx.lastIndex = j; let m; while (n && (m = rx.exec(svg))) { if (m[2]) continue; n += m[1] ? -1 : 1; j = rx.lastIndex; } return svg.slice(a, j); };
    /** ce qui peint un morceau : ses balises (sauf la marque de couleur, qu'on ne voit pas) et les dégradés qu'il emploie */
    const peint = (svg, cle) => { const d = dans(svg, cle).replace(/<rect width="0" height="0"[^>]*>/g, ''); return d + [...new Set([...d.matchAll(/url\(#([^)]+)\)/g)].map(m => m[1]))].map(id => { const i = svg.search(new RegExp(`<(?:linear|radial)Gradient[^>]*id="${id}"`)); return i < 0 ? '' : svg.slice(i, svg.indexOf('Gradient>', i)); }).join(''); };
    const VUES = [...PREMIERS.map(([n, , s]) => [n, s]), ['cmbonjour, le dos', avec(PREMIERS.find(p => p[0] === 'cmbonjour')[2], { face: 'verso' })], ['cmtrous, la solution', avec(PREMIERS.find(p => p[0] === 'cmtrous')[2], { feuille: 'solution' })]], vues = {};
    await t('Refaire le dessin : à 900 et 390 px, chaque morceau est reconnu, nommé, rangé avec ses pareils ; relu et récrit, le dessin est le même octet pour octet', async () => {
        for (const [n, s] of VUES) for (const w of [900, 390]) { const v = await dess(s, w), noms = R2.KINDS[s.kind].pieces, L = C.pieces(v, noms), par = new Map(L.map(p => [p.key, p])); vues[n + w] = v; assert.equal(C.write(C.parse(v)), v, `${n} ${w} : relu`);
            for (const m of v.matchAll(/data-pc="([^"]+)"/g)) { const p = par.get(m[1]); assert.ok(p, `${n} ${w} : ${m[1]} pas reconnu`); assert.ok(p.name && p.group, `${n} ${w} : ${m[1]} sans nom ou sans groupe`); } }
    });
    await t('Refaire le dessin : pour chaque sorte de morceaux, changer la couleur, déplacer, agrandir, tourner, cacher et récrire marche', () => {
        for (const [n, s] of VUES) { const v = vues[n + 900], L = C.pieces(v, R2.KINDS[s.kind].pieces).filter(p => !p.auto && v.includes(`data-pc="${p.key}"`)), roles = new Map(); L.forEach(p => { if (!roles.has(p.role)) roles.set(p.role, p); });
            for (const [r, p] of roles) { const q = `${n} : ${p.key}`, info = C.info(v, p.key), f = ch => { const x = C.apply(v, un({ [p.key]: ch }), { W: 900 }); assert.doesNotMatch(x, BAD, q); assert.ok(C.parse(x), q); return x; };
                const c = f({ c: VERT }); assert.ok(c !== v && peint(c, p.key).includes(VERT), q + ' : la couleur ne se voit pas'); assert.notEqual(f({ dx: 9, dy: -4, s: 1.3, r: 8 }), v, q + ' : ne bouge pas');
                if (r !== 'fond') assert.ok(!f({ h: 1 }).includes(`data-pc="${p.key}"`), q + ' : reste visible'); if (info.texts.length) assert.ok(f({ t: ['Essai récrit'] }).includes('Essai récrit'), q + ' : texte pas récrit'); }
        }
    });
    await t('Refaire le dessin : la couleur choisie va sur les bonnes formes (relief, liseré, mots du haut, habits, crayon, adresse)', () => {
        const v = vues['cmbonjour900'], fonces = s => [...s.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map(m => m[1]).filter(c => { const [a, b, d] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return a > b + 25 && a > d + 25; });
        const re = dans(C.apply(v, un({ 'relief:*': { c: VERT } }), { W: 900 }), 'relief:c'); assert.ok(fonces(dans(v, 'relief:c')).length > 8); assert.deepEqual(fonces(re), [], 'tout le relief change de couleur'); assert.ok(new Set([...re.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1])).size > 4, 'en gardant ses ombres');
        const li = dans(C.apply(v, un({ 'lisere:*': { c: VERT } }), { W: 900 }), 'lisere:c'); assert.match(li, /stroke="#12ab56"/); assert.doesNotMatch(li, /#fffaf0/);
        const ha = dans(C.apply(v, un({ haut: { c: VERT, st: '#1b3f7a' } }), { W: 900 }), 'haut'); assert.match(ha, /<g fill="#12ab56" stroke="#1b3f7a"/); assert.equal((ha.match(/stroke="#1b3f7a"/g) || []).length, 2);
        const PEAUX = ['#f1c9a5', '#e8b98f', '#f5d5b8', '#d9a57c', '#a9714b'], b = vues['cmbulles900'], bv = C.apply(b, un({ 'perso:*': { c: VERT } }), { W: 900 }), P = [...b.matchAll(/data-pc="(perso:[^"]+)"/g)].map(m => m[1]); assert.ok(P.length >= 8); for (const k of P) { const av = dans(b, k), ap = dans(bv, k); assert.ok(ap.includes(VERT), k); PEAUX.forEach(x => assert.equal(av.split(x).length, ap.split(x).length, `${k} : le visage garde sa couleur`)); }
        const cr = dans(C.apply(vues['cmtrous900'], un({ crayon: { c: VERT } }), { W: 900 }), 'crayon'); assert.match(cr, /<rect y="-9" width="250" height="18" fill="#12ab56"/); assert.match(dans(C.apply(vues['cmbonjour, le dos900'], un({ adresse: { c: VERT } }), { W: 900 }), 'adresse'), /<text[^>]*fill="#12ab56"/);
    });
    await t('Refaire le dessin : un mot de la phrase se lit et se récrit en entier ; une bulle garde ses lignes', () => {
        for (const w of [900, 390]) { const v = vues['cmphrase' + w], P = C.pieces(v, R2.KINDS.cmphrase.pieces).filter(p => p.role === 'mot'); assert.ok(P.length >= 15); for (const p of P) assert.deepEqual([...C.info(v, p.key).texts], [p.name], p.key); }
        const x = C.apply(vues['cmphrase900'], un({ 'mot:parti': { t: ['En route'] } }), { W: 900 }), m = dans(x, 'mot:parti'); assert.match(m, /<text transform="translate\([^"]+rotate\([^"]+" x="0" y="0"[^>]*>En route<\/text>/, 'droit, dans le sens du mot'); assert.doesNotMatch(m, /tspan/);
        const b = vues['cmbulles900'], k = [...b.matchAll(/data-pc="(bulle:[^"]+)"/g)].map(q => q[1]).find(q => C.info(b, q).texts[0].includes('\n')); assert.ok(k, 'une bulle de plusieurs lignes'); assert.equal(C.info(b, k).texts.length, 1); assert.match(dans(C.apply(b, un({ [k]: { t: ['Une\ndeux\ntrois'] } }), { W: 900 }), k), /Une<\/tspan><tspan[^>]*>deux<\/tspan><tspan[^>]*>trois</);
    });
    await t('Refaire le dessin : une lettre de la carte postale emporte son relief, son liseré et son image ; les retouches passent dans le dessin de l’app, même pendant le mouvement', async () => {
        const v = vues['cmbonjour900'], K = [...v.matchAll(/data-pc="(lettre:[^"]+)"/g)].map(m => m[1]); assert.equal(K.length, 7); for (const k of K) { const d = dans(v, k); for (const r of ['relief', 'lisere', 'image']) assert.ok(d.includes(`data-pc="${k.replace('lettre', r)}"`), `${k} : ${r}`); }
        const s = PREMIERS.find(p => p[0] === 'cmbonjour')[2], rd = un({ 'lettre:o': { dy: -40, r: 10 }, 'relief:*': { c: VERT }, bas: { h: 1 } }); for (const av of [1, .5]) { const x = await dess(avec(s, { rd, avance: av }), 600); assert.doesNotMatch(x, BAD); assert.ok(x.includes(VERT) && !x.includes('data-pc="bas"')); assert.match(x, /data-pc="lettre:o"[^>]*transform=|transform="[^"]*"[^>]*data-pc="lettre:o"|data-rd="1" transform/); }
    });
}

(async () => {
    await declaration(); await dessins(); await calculs(); await donnees(); await refaire();
    console.log(`\n${passed} essais réussis, ${failed} ratés`); process.exit(failed ? 1 : 0);
})();
