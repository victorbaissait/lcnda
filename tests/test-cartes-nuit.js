'use strict';
/**
 * 🌙 ✂ ✨ La nuit sous toutes les cartes, la découpe à la forme d'un territoire et les traits bordés
 * (heritage-diagram-fond-carte.js autour du dessin, heritage-diagram-haut-a.js pour le calcul : ext.diagramHautA.cartes).
 *   1. sans réglage, aucune des cartes de l'app ne passe par ce chemin : R.prepare les laisse telles quelles ;
 *   2. avec un réglage : la bonne forme (villes dedans et dehors), les noms entiers, ce qui dépasse coupé ou gardé, le cadrage, les crédits, des identifiants uniques ;
 *   3. le fond de nuit, les photos et le relief, dans toutes les cartes qui ont le fond commun ;
 *   4. les réglages sont bornés, un nom inconnu est dit simplement, le gros fichier n'est demandé qu'une fois ; rien n'est demandé à Internet.
 * Node seulement, sans navigateur : node tests/test-cartes-nuit.js
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), {tardFiles} = require('./lib/diagrammes-tard.js');
const RACINE = path.resolve(__dirname, '..'), JS = path.join(RACINE, 'assets/js'), HAUT = ['heritage-frontieres.js', 'app-vue-haut-dessin.js', 'app-vue-haut-terre.js', 'app-vue-haut-plan.js', 'heritage-diagram-haut-a-def.js', 'heritage-diagram-haut-a.js'];
const H = require('./lib/diagrammes-haut.js'); let ok = 0, ko = 0; const t = async (nom, f) => { try { await f(); ok++; console.log('✓', nom); } catch (e) { ko++; console.error('✗', nom, '\n ', String(e?.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

/** l'app, dans l'ordre d'index.php, sans navigateur ; demandes : ce qui sortirait de l'app */
function monde() {
    const demandes = [], lazy = {n: 0, libre: null}, elt = () => new Proxy(function () {}, {get: (o, k) => (k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' ? {} : k === 'classList' ? {add() {}, remove() {}, contains: () => false, toggle() {}} : k === 'length' ? 0 : k === Symbol.iterator ? function * () {} : elt()), set: () => true, apply: () => null});
    const lire = async u => { const f = path.join(RACINE, String(u).split('?')[0]); if (/^(https?:)?\/\//.test(String(u)) || !fs.existsSync(f)) { demandes.push(String(u)); throw new TypeError('fetch ' + u); } return new Response(fs.readFileSync(f)); };
    const muet = {...console, error() {}, warn() {}}, sb = {window: {}, console: muet, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Intl, TextEncoder, TextDecoder, URL, URLSearchParams, performance, queueMicrotask, MutationObserver: class {observe() {} disconnect() {}}, ResizeObserver: class {observe() {}}, IntersectionObserver: class {observe() {}}, fetch: lire, Response, Blob, DecompressionStream, atob, btoa,
        localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, navigator: {language: 'fr', userAgent: 'node'}, location: {href: 'http://x/', search: '', hash: ''}, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame() {}, matchMedia: () => ({matches: false, addEventListener() {}}),
        document: {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, readyState: 'complete', currentScript: null, createElement: elt}};
    Object.assign(sb.window, sb, {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}}); sb.window.window = sb.window; sb.globalThis = sb; vm.createContext(sb);
    const charge = f => vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), sb, {filename: f}), php = fs.readFileSync(path.join(RACINE, 'index.php'), 'utf8'), liste = [...php.matchAll(/assets\/js\/([a-z0-9-]+\.js)\?v=/g)].map(m => m[1]).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagrams.js');
    const avant = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'app-course-core.js', 'app-ages-core.js', 'app-kinship.js'].filter(f => fs.existsSync(path.join(JS, f)));
    for (const f of new Set([...avant, ...liste, ...tardFiles(RACINE)])) if (!HAUT.includes(f)) { try { charge(f); } catch (_) { /* un fichier d'écran : sans navigateur, il ne sert pas ici */ } }
    const ext = sb.window.LCNDA_EXT; sb.window.LCNDA_LAZY = {load: g => { lazy.n++; lazy.g = g; HAUT.forEach(charge); ext.vuHaut.terre.moteur = H.moteur(demandes); return Promise.resolve(true); }};
    ext.diagramFondCarte.accroche(); return {sb, ext, R: ext.diagramRender, F: ext.diagramFondCarte, demandes, lazy};
}
const {sb, ext, R, F, demandes, lazy} = monde(), CARTES = Object.keys(R.KINDS).filter(k => R.KINDS[k].group === 'Cartes');
const spec = (k, o = {}) => { const s = JSON.parse(JSON.stringify(R.KINDS[k].sample?.() || {})); return {kind: k, ...s, o: {...(s.o || {}), ...o}}; };
async function dessine(k, o = {}, W = 900) { const s = spec(k, o); let v = ''; for (let i = 0; i < 240; i++) { v = R.svg(s, W); if (!/data-geo-wait=/.test(v)) break; await new Promise(r => setTimeout(r, 25)); } return v; }
const nu = v => v.replace(/href="data:[^"]*"/g, 'href=""'), textes = v => [...v.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => m[1].replace(/<[^>]*>/g, '')), pied = v => textes(v).join(' ').replace(/[\u00a0\u202f]/g, ' ');
/** les anneaux de la découpe d'une carte, et si un point y est */
const anneaux = d => { const L = []; let c = null, x = 0, y = 0; for (const [, k, n] of d.matchAll(/([MLlZ])([^MLlZ]*)/g)) { const v = (n.match(/-?(?:\d*\.\d+|\d+)/g) || []).map(Number); for (let i = 0; i + 1 < v.length; i += 2) { if (k === 'l') { x += v[i]; y += v[i + 1]; } else { x = v[i]; y = v[i + 1]; } if (k === 'M' && !i) L.push(c = []); c.push([x, y]); } } return L; };
const dans = (L, x, y) => L.reduce((a, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return a !== d; }, false);
const decoupe = v => { const m = v.match(/<clipPath id="(dgm\d+)c"><path d="([^"]*)" clip-rule="evenodd"\/><\/clipPath>/); return m ? {uid: m[1], L: anneaux(m[2])} : null; };
const propre = v => { const ids = [...v.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]), D = ids.filter((x, i) => ids.indexOf(x) !== i); assert.deepEqual(D, [], 'identifiants en double'); for (const [, id] of v.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `découpe absente : ${id}`); assert.doesNotMatch(nu(v), /NaN|undefined|Dessin impossible/); const o = (v.match(/<g\b(?![^>]*\/>)/g) || []).length, f = (v.match(/<\/g>/g) || []).length; assert.equal(o, f, `${o} groupes ouverts, ${f} fermés`); };

(async () => {
    await t(`sans réglage, aucune des ${CARTES.length} cartes ne passe par ici ; un réglage inconnu non plus`, () => {
        assert.ok(CARTES.length > 90, `${CARTES.length} cartes`); for (const k of CARTES) for (const o of [{}, {mapBg: 'night'}, {mapCut: 'constructor'}, {mapCut: '<script>'}, {mapTr: 'x', mapTrW: 1, mapTrPas: 'oui'}]) { const s = spec(k, o), p = R.prepare(s, R.KINDS[k], 900); assert.ok(!p || p.kind === R.KINDS[k], `${k} ${JSON.stringify(o)}`); }
        assert.equal(F.habille({mapBg: 'lumieres'}), true); assert.equal(F.habille({mapCut: 'dep'}), true); assert.equal(F.habille({}), false); assert.equal(R.prepare(spec('columns', {mapCut: 'auj'}), R.KINDS.columns, 900), null, 'un diagramme qui n’est pas une carte');
    });
    await t('le gros fichier est demandé une fois, et seulement si l’on s’en sert', async () => {
        await dessine('bubblemap'); assert.equal(lazy.n, 0); assert.match(R.svg(spec('bubblemap', {mapCut: 'auj'}), 900), /data-geo-wait="tard/, 'un dessin d’attente'); await dessine('bubblemap', {mapCut: 'auj'}); await dessine('bubblemap', {mapBg: 'lumieres'}); assert.deepEqual([lazy.n, lazy.g], [1, 'haut-a']);
    });
    const P = (v, k = 'bubblemap') => { const m = [...v.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+"[^>]*class="dgm-b"/g)].map(x => [+x[1], +x[2]]); assert.ok(m.length, k); return m; };
    await t('découpée à la forme de la France : ses villes dedans, le Rhin et la mer dehors ; cadrée, créditée, propre', async () => {
        const v = await dessine('bubblemap', {mapCut: 'auj'}), d = decoupe(v); propre(v); assert.ok(d); P(v).forEach(([x, y]) => assert.ok(dans(d.L, x, y), `un rond à ${x}, ${y} est dehors`)); assert.ok(!dans(d.L, 4, 4) && !dans(d.L, 4, 300)); assert.match(pied(v), /Contours : IGN, Admin Express/);
        const X = d.L.flat().map(p => p[0]), Y = d.L.flat().map(p => p[1]), W = Number(v.match(/data-geo-hit="1" width="([\d.]+)"/)[1]); assert.ok(Math.max(...X) - Math.min(...X) > W * .6 && Math.min(...X) > 0 && Math.max(...X) < W, 'la carte se cadre sur la forme'); assert.ok(Math.min(...Y) > 0);
        assert.match(v, /<polyline points="[^"]+" fill="#1d4ed8"/, 'l’ombre bleue'); const nue = await dessine('bubblemap', {mapCut: 'auj', mapCutOmbre: false}); assert.ok(!/<polyline(?![^>]*fill="none")/.test(nue) && !/data-map-ombre/.test(nue), 'sans ombre (les seuls traits qui restent : ceux de la légende)'); assert.ok(!/data-geo-hit="1"[^>]*stroke=/.test(v), 'plus de cadre gris autour');
    });
    await t('un département : ce qui dépasse est coupé, les noms de dedans restent entiers, et c’est dit ; « gardé entier » garde tout', async () => {
        const o = {mapCut: 'dep', mapCutNom: 'Ille-et-Vilaine'}, v = await dessine('bubblemap', o), T = textes(v), d = decoupe(v); propre(v); assert.ok(T.some(x => /^Rennes/.test(x)) && T.some(x => /^Fougères/.test(x)), 'Rennes et Fougères sont écrits'); for (const x of ['Paris', 'Nantes', 'Brest']) assert.ok(!T.some(y => y.startsWith(x)), `${x} n’est pas dans le département`);
        const noms = v.slice(v.indexOf('data-map-noms="1"')), dedans = v.slice(0, v.indexOf('data-map-noms="1"')); assert.match(noms, /<text[^>]*>Rennes/); assert.ok(!/<text[^>]*>Rennes/.test(dedans), 'le nom est écrit une fois, hors de la découpe'); assert.match(pied(v), /Seul ce qui est dans la forme est montré/); assert.equal(d.L.length >= 1, true);
        const g = await dessine('bubblemap', {...o, mapCutO: 'garde', mapCutZ: false}); propre(g); assert.ok(textes(g).some(x => /^Paris/.test(x)) && /Seul ce qui est dans le cadre est montré/.test(pied(g)));
    });
    await t('le crédit de la carte : écrit en gris foncé sur le papier, jamais sous la forme ni sous son ombre', async () => {
        for (const [k, o, W] of [['bubblemap', {mapCut: 'region', mapCutNom: 'Bretagne', mapBg: 'etages'}, 390], ['bubblemap', {mapCut: 'dep', mapCutNom: 'Oise', mapCutS: 'double'}, 390], ['bubblemap', {mapCut: 'dep', mapCutNom: 'Savoie'}, 900], ['choropleth', {mapCut: 'auj', mapBg: 'lumieres', mapCutS: 'double'}, 900], ['flowmap', {mapCut: 'france', mapCutAn: 1811, mapBg: 'lumieres'}, 390]]) {
            const v = await dessine(k, o, W), c = v.match(/<text\b([^>]*)>(Fond : [^<]*)/), g = a => Number(c[1].match(new RegExp(` ${a}="([-\\d.]+)"`))[1]); assert.ok(c, k); assert.match(c[1], / fill="#555555"/); const x0 = g('x') - c[2].length * g('font-size') * .5, haut = g('y') - g('font-size'), bas = Math.max(...[...v.matchAll(/<g data-map-ombre[^>]*>([\s\S]*?)<\/g>/g)].flatMap(m => [...m[1].matchAll(/points="([^"]*)"[^>]*stroke-width="([\d.]+)"/g)].flatMap(p => p[1].split(' ').map(q => q.split(',').map(Number)).filter(q => q[0] > x0).map(q => q[1] + Number(p[2]) / 2)))); assert.ok(bas < haut, `${k} ${JSON.stringify(o)} ${W} : la forme descend à ${bas.toFixed(1)}, le crédit commence à ${haut.toFixed(1)}`);
        }
    });
    await t('le pays de ma famille : les départements où la carte montre quelque chose', async () => {
        const v = await dessine('bubblemap', {mapCut: 'famille'}), d = decoupe(v); propre(v); P(v).forEach(([x, y]) => assert.ok(dans(d.L, x, y))); const c = await dessine('choropleth', {mapCut: 'famille'}); propre(c); assert.ok(decoupe(c), 'une carte colorée aussi');
    });
    await t('un nom inconnu, une carte sans lieu : la carte entière, et une phrase simple', async () => {
        const v = await dessine('bubblemap', {mapCut: 'dep', mapCutNom: 'Zzyzx'}); propre(v); assert.equal(decoupe(v), null); assert.match(pied(v), /« Zzyzx » : aucun nom comme celui-là/); const e = await dessine('bubblemap', {mapCut: 'dep', mapCutNom: '<img src=x onerror=alert(1)>"\''}); assert.doesNotMatch(e, /<img|onerror=alert\(1\)>"/); propre(e);
    });
    await t('les quatre bords, et une province de 1789', async () => {
        for (const mapCutS of ['', 'double', 'gris', 'noir']) { const v = await dessine('flowmap', {mapCut: 'auj', mapCutS}); propre(v); assert.equal(/<rect width="[\d.]+" height="[\d.]+" fill="none" stroke="#080808"/.test(v), ['gris', 'noir'].includes(mapCutS), mapCutS); } const p = await dessine('choropleth', {mapCut: 'prov', mapCutNom: 'Bretagne'}); propre(p); assert.match(pied(p), /Limites de 1789 approchées/); assert.ok(!/Paris et petite couronne/.test(p), 'pas de vignette de Paris en Bretagne');
    });
    await t('la nuit à plat : noire, des carrés de lumière, des textes blancs bordés de noir, le crédit de la NASA', async () => {
        const v = await dessine('flowmap', {mapBg: 'lumieres'}); propre(v); assert.match(v, /data-map-bg="lumieres"><rect width="[\d.]+" height="[\d.]+" fill="#0[0-9a-f]{5}"\/><path d="M/); assert.match(pied(v), /NASA, Black Marble 2016/); assert.ok(textes(v).includes('Rennes')); assert.match(v, /<text[^>]*fill="#ff{4}[ef]" stroke="#0[0-9a-f]{5}"[^>]*paint-order="stroke">Rennes/);
        const long = async o => (await dessine('flowmap', {mapBg: 'lumieres', ...o})).length, base = v.length; assert.ok(await long({mapBgTrame: 2}) < base && await long({mapBgForce: 2.4}) > base, 'taille des carrés, force des lumières'); assert.notEqual(await dessine('flowmap', {mapBg: 'lumieres', mapBgLum: 'glace'}), v);
        const c = await dessine('choropleth', {mapBg: 'lumieres'}); propre(c); assert.ok(/class="dgm-z" d="[^"]*" fill="none" pointer-events="all"/.test(c), 'une zone sans chiffre laisse voir la nuit');
    });
    await t('les traits : bordés, plus épais, des petits carrés qui avancent', async () => {
        const v0 = await dessine('flowmap'), n = s => (s.match(/data-map-pas="1"/g) || []).length, g = s => [...s.matchAll(/<path d="M[^"]*" fill="none" stroke="#c0392b"[^>]*stroke-width="([\d.]+)"/g)].map(m => +m[1]), b = await dessine('flowmap', {mapTr: 'blanc'}); propre(b); const bords = s => (s.match(/<path d="M[^"]*" fill="none" stroke-linecap="round" stroke="#ff{4}[ef]"/g) || []).length; assert.deepEqual([g(v0).length, bords(v0), bords(b)], [9, 0, 9], 'neuf flèches, neuf bords blancs');
        const e = g(await dessine('flowmap', {mapTrW: 2})), e0 = g(v0); assert.ok(e.length === 9 && e.every((w, i) => Math.abs(w - e0[i] * 2) < .02), `deux fois plus épais : ${e0} → ${e}`); const a = await dessine('flowmap', {mapTrPas: true}), z = await dessine('flowmap', {mapTrPas: true, mapTrT: .4}); assert.ok(n(a) >= 9 && n(a) === n(z) && a !== z, `${n(a)} petits carrés`);
        const pos = s => [...s.matchAll(/data-map-pas="1" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)"/g)].map(m => [+m[1] + m[3] / 2, +m[2] + m[3] / 2]), F2 = [...v0.matchAll(/<path d="M([\d.]+) ([\d.]+)Q([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)" fill="none" stroke="#c0392b"/g)].map(m => m.slice(1).map(Number)), q = (f, u) => [0, 1].map(i => (1 - u) ** 2 * f[i] + 2 * u * (1 - u) * f[2 + i] + u * u * f[4 + i]), loin = pos(a).filter(([x, y]) => !F2.some(f => Array.from({length: 201}, (_, i) => q(f, i / 200)).some(p => Math.hypot(p[0] - x, p[1] - y) < 2))); assert.deepEqual(loin, [], 'chaque petit carré est sur une flèche');
        assert.ok(R.KINDS.flowmap.animParams.some(p => p.key === 'mapTrT' && p.when({o: {mapTrPas: true}}) && !p.when({o: {}})), 'le Studio d’animation les fait avancer');
    });
    await t('toutes les cartes qui ont le fond commun : la nuit, le jour, le relief, la découpe, sans une faute', async () => {
        const sans = []; let n = 0; for (const [i, k] of CARTES.entries()) { const o = [{mapBg: 'lumieres', mapCut: 'auj'}, {mapBg: 'photonuit', mapTr: 'blanc', mapTrPas: true}, {mapBg: 'photojour', mapCut: 'region', mapCutNom: 'Bretagne', mapCutS: 'gris'}, {mapBg: 'etages', mapCut: 'famille'}][i % 4], v = await dessine(k, o, i % 3 ? 900 : 390); if (!/data-map-bg=/.test(v)) { sans.push(k); continue; } try { propre(v); } catch (e) { throw new Error(`${k} ${JSON.stringify(o)} : ${e.message}`); } n++; } assert.ok(n >= 75, `${n} cartes`); console.log(`    ${n} cartes habillées ; ${sans.length} ont leur propre fond : ${sans.join(', ')}`);
    });
    await t('de trop près, l’image de la NASA n’a plus de détail : c’est dit ; dans un département, non', async () => {
        assert.match(pied(await dessine('bubblemap', {mapBg: 'photojour', mapCut: 'com', mapCutNom: 'Vitré'})), /n’a plus de détail/); assert.doesNotMatch(pied(await dessine('bubblemap', {mapBg: 'photojour', mapCut: 'dep', mapCutNom: 'Ille-et-Vilaine'})), /n’a plus de détail/);
    });
    await t('le panneau : la forme, son nom, son année, ses bords, les traits ; un choix remis au départ n’est pas gardé ; les invités ne changent rien', () => {
        const X = ext.diagramPersoExtra.find(x => x.id === 'fond-carte'), html = s => X.html(s, {}), s = spec('bubblemap', {mapCut: 'dep', mapCutNom: '"><b>x'}), h = html(s); assert.doesNotMatch(h, /"><b>x/); for (const k of ['mapCut', 'mapCutNom', 'mapCutS', 'mapCutO', 'mapCutOmbre', 'mapCutZ', 'mapTr', 'mapTrW', 'mapTrPas']) assert.ok(h.includes(`data-fdc-hab="${k}"`), k); assert.match(h, /<datalist[^>]*>.*Ille-et-Vilaine/s, 'les noms sont proposés'); assert.match(html(spec('bubblemap', {mapCut: 'france'})), /data-fdc-hab="mapCutAn"/); assert.match(html(spec('bubblemap', {mapBg: 'lumieres'})), /data-fdc-hab="mapBgTrame"/); assert.ok(!/data-fdc-hab="mapBgTrame"/.test(h));
        const S0 = spec('bubblemap'), O0 = JSON.stringify(S0.o), E = {}; X.bind({addEventListener: (n, f) => { E[n] = f; }}, {spec: () => S0, changed() {}}, {}); const mets = (k, value, type = 'select-one') => { try { E.change({target: {dataset: {fdcHab: k}, type, value, checked: value === true, matches: () => false, closest: () => ({})}}); } catch (e) { if (!/undoToast/.test(e.message)) throw e; } };
        mets('mapCut', 'region'); mets('mapCutNom', 'Bretagne', 'text'); assert.deepEqual([S0.o.mapCut, S0.o.mapCutNom], ['region', 'Bretagne']); mets('mapCut', 'auj'); assert.deepEqual([S0.o.mapCut, S0.o.mapCutNom], ['auj', undefined], 'le nom d’avant est oublié'); mets('mapTrW', '2.5', 'range'); assert.equal(S0.o.mapTrW, 2.5); mets('mapTrW', '1', 'range'); mets('mapCutOmbre', false, 'checkbox'); assert.equal(S0.o.mapCutOmbre, false); mets('mapCutOmbre', true, 'checkbox'); mets('mapCut', ''); assert.equal(JSON.stringify(S0.o), O0, 'revenu au départ : rien de plus dans le diagramme');
        sb.document.body = {classList: {contains: c => c === 'is-kiosk'}}; mets('mapCut', 'auj'); assert.equal(JSON.stringify(S0.o), O0, 'un invité ne change rien'); assert.ok([...html(spec('bubblemap', {mapCut: 'auj'})).matchAll(/<(?:select|input)[^>]*data-fdc-hab[^>]*>/g)].every(m => / disabled/.test(m[0])), 'tout est en lecture seule'); delete sb.document.body;
    });
    await t('la galerie : « La nuit sous ta carte » et « Une carte découpée », une seule fois chacune ; les mots de « Je veux représenter… » y mènent', async () => {
        ext.diagramFondCarte.accroche(); assert.deepEqual([...R.KINDS.flowmap.presets.map(p => p.id)], ['base', 'araignee', 'nuit'], 'la « Carte en étoile », posée par un fichier chargé après, est toujours là'); const su = q => ext.diagramAssistantWords.find(w => w.rx.test(` ${q} `));
        for (const [k, id, o, dits] of [['flowmap', 'nuit', {mapBg: 'lumieres', mapCut: 'auj'}, ['ma carte des migrations de nuit', 'la nuit sous ma carte']], ['bubblemap', 'decoupe', {mapBg: 'etages', mapCut: 'region'}, ['decouper ma carte a la forme de ma region', 'une carte decoupee']]]) {
            const K = R.KINDS[k], P = K.presets, L = P.filter(p => p.id === id); assert.equal(L.length, 1, k + ' : ' + L.length + ' tuile(s)'); assert.equal(P[0].sample, K.sample, 'le premier modèle reste l’exemple de la carte'); assert.ok(L[0].icon && L[0].label);
            const s = L[0].sample(), nue = K.sample(); for (const [a, b] of Object.entries(o)) assert.equal(s.o[a], b, a); assert.deepEqual(s.rows, nue.rows, 'les mêmes lignes'); assert.ok(!nue.o.mapBg && !nue.o.mapCut, 'l’exemple de la carte n’a pas changé');
            for (const W of [900, 390]) { let v = ''; for (let i = 0; i < 240; i++) { v = R.svg({kind: k, ...JSON.parse(JSON.stringify(s))}, W); if (!/data-geo-wait=/.test(v)) break; await new Promise(r => setTimeout(r, 25)); } assert.doesNotMatch(v, /Dessin impossible|NaN|undefined|data-geo-wait/); assert.match(v, /data-pc="fdc|<clipPath/, 'habillée'); }
            for (const q of dits) { const w = su(q); assert.equal(w?.kind, k, q); assert.equal(w.preset, id, q); }
        }
        assert.equal(su('ou sont nes mes ancetres'), undefined); assert.equal(su('les naissances la nuit'), undefined);
    });
    await t('rien n’a été demandé à Internet', () => assert.deepEqual(demandes, []));
    console.log(`${ok} ✓  ${ko} ✗`); process.exit(ko ? 1 : 0);
})();
