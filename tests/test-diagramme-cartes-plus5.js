'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Onze cartes de plus (vague 5) : assets/js/heritage-diagram-cartes-plus5.js, lib/cartes_plus5.php.
 *     node tests/test-diagramme-cartes-plus5.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus5.js)
 *  1. Bac à sable (Node) : les 11 sortes rangées dans « Cartes », chaque exemple dessiné (SVG bien formé), et les calculs :
 *     prénom le plus donné par zone, âge médian et zones « trop peu » hachurées, traits décès → sépulture seulement quand les lieux
 *     diffèrent, parcours dans l'ordre des dates, chemins de vie, quartiers et leurs couleurs, part de signatures, tailles des noms
 *     et aucun chevauchement, communes disparues, roses de 12 mois qui font le compte, nombre de lignes de crête ; le 🗺 fond de
 *     ⚙️ Personnaliser sur chaque carte ; textes piégés échappés ; traduits dans les 7 premières langues ; index.php et api.php.
 *  2. Serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, BESSE, VIALLE en Corrèze) : les données des 9 demandes,
 *     jamais un vivant ni une fiche confidentielle ; les communes disparues d'après l'historique INSEE livré avec l'app.
 *  3. Navigateur (Playwright ; sinon sauté) à 1440 px clair et 390 px sombre : les 11 vignettes dans la galerie « Cartes »,
 *     chaque carte prise « Depuis l'app », sans défilement de côté ; SVG d'export valides ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const KINDS = ['firstnamemap', 'longevitymap', 'burialmap', 'soldiermap', 'familylivesmap', 'quartersmap', 'signmap', 'typomap', 'lostcommunesmap', 'seasonsmap', 'ridgemap'];
const SECRET = /Claire MAZAUD|Luc DURAND|Claire|Luc /;

/* ═════ 1. Bac à sable ═════ */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sandbox = {window: {}, console, setTimeout, clearTimeout, performance, Intl, TextDecoder, Response, Blob, DecompressionStream, MutationObserver: class { observe() {} },
    document: {documentElement: {}, querySelectorAll: () => [], addEventListener() {}},
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sandbox.window.LCNDA_APP = {state: {}};
vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus5.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sandbox, {filename: f});
const ext = sandbox.window.LCNDA_EXT, R = ext.diagramRender, X = ext.diagramCartesPlus5, P5 = X.P5;
const J = v => JSON.parse(JSON.stringify(v));
const draw = async (spec, W = 900) => { let s = J(spec); s = await R.KINDS[s.kind].resolve(s); let svg = R.svg(s, W); for (let i = 0; i < 20 && /data-geo-wait/.test(svg); i++) { await new Promise(r => setTimeout(r, 100)); s = await R.KINDS[s.kind].resolve(J(spec)); svg = R.svg(s, W); } return svg; };
const attrs = (svg, cls) => [...svg.matchAll(new RegExp(`<[a-z]+ class="${cls}"([^>]*)>`, 'g'))].map(m => Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])));
const at = (n, la, lo) => `${n} ${la}, ${lo}`;
const TULLE = at('Tulle', 45.2694, 1.768), NAVES = at('Naves', 45.3118, 1.7521), SEILHAC = at('Seilhac', 45.3667, 1.7167), MEYMAC = at('Meymac', 45.5361, 2.1464), LIMOGES = at('Limoges', 45.8336, 1.2611), BRIVE = at('Brive', 45.159, 1.533);
const TRAP = '<img src=x onerror=alert(1)>"\'&';

const sandboxPart = async () => {
    await t('les 11 sortes au catalogue, groupe « Cartes » : icône, nom, tableau, réglages, exemple, « Depuis l’app »', () => {
        assert.deepEqual(J(X.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K, k); assert.equal(K.group, 'Cartes', k);
            assert.ok(K.icon && K.label && typeof K.render === 'function' && typeof K.sample === 'function' && K.grids.length && K.options.length >= 5, k);
            assert.ok(K.fromApp && typeof K.fromApp.html === 'function' && typeof K.fromApp.bind === 'function', k + ' : Depuis l’app'); assert.equal(typeof K.resolve, 'function'); }
        const labels = KINDS.map(k => R.KINDS[k].label); assert.equal(new Set(labels).size, 11);
        const others = Object.entries(R.KINDS).filter(([k, K]) => K.group === 'Cartes' && !KINDS.includes(k)).map(([, K]) => K.label);
        for (const l of labels) assert.ok(!others.includes(l), 'pas un doublon : ' + l);
    });
    await t('chaque exemple se dessine (fond chargé), SVG bien formé, sans erreur ; exemple avec les familles inventées', async () => {
        for (const k of KINDS) { const svg = await draw({kind: k, ...R.KINDS[k].sample()});
            assert.match(svg, /^<svg[^>]+viewBox="0 0 900 \d+/, k); assert.doesNotMatch(svg, /Dessin impossible|data-geo-wait|NaN|undefined/, k); assert.match(svg, /data-geo-map=/, k);
            for (const [, name, a] of svg.matchAll(/<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*\/?>/g)) assert.equal(a.replace(/\s+[^\s=>\/]+="[^"]*"/g, '').trim(), '', `${k} : <${name}>`);
            const open = (svg.match(/<g[\s>]/g) || []).length, close = (svg.match(/<\/g>/g) || []).length; assert.equal(open, close, k + ' : <g> fermés'); }
        const all = JSON.stringify(KINDS.map(k => R.KINDS[k].sample()));
        assert.match(all, /MAZAUD/); assert.match(all, /LACOMBE/); assert.match(all, /DURAND/);
    });
    await t('👶 prénoms : le plus donné par zone (égalité → ordre alphabétique), les 3 premiers dans la bulle, le premier prénom ou tous', async () => {
        const rows = [['Jean', NAVES], ['Jean Baptiste', NAVES], ['Pierre', NAVES], ['Marie', TULLE], ['Marie', TULLE], ['Anne', TULLE], ['Louise', TULLE], ['Pierre', SEILHAC], ['Antoine', SEILHAC]].map(([first, label], i) => ({label, first, date: String(1800 + i), name: 'X' + i}));
        const top = P5.topNames(rows.filter(r => r.label === NAVES)); assert.equal(top[0].name, 'Jean'); assert.equal(top[0].n, 2);
        assert.deepEqual(J(P5.topNames(rows.filter(r => r.label === NAVES), true).map(x => [x.name, x.n])), [['Jean', 2], ['Baptiste', 1], ['Pierre', 1]], 'tous les prénoms');
        assert.equal(P5.topNames([{first: 'Pierre'}, {first: 'Antoine'}])[0].name, 'Antoine', 'égalité : ordre alphabétique');
        assert.deepEqual(J(X.firstOf('JEAN-BAPTISTE (dit Baptiste) M.', true)), ['Jean-Baptiste']);
        const svg = await draw({kind: 'firstnamemap', o: {map: 'fr', tmode: 'all'}, rows});
        const z = attrs(svg, 'p5-fn'), by = n => z.find(x => x['data-p5-zone'] === n);
        assert.equal(z.length, 3); assert.equal(by('Naves')['data-p5-top'], 'Jean'); assert.equal(by('Tulle')['data-p5-top'], 'Marie'); assert.equal(by('Seilhac')['data-p5-top'], 'Antoine');
        assert.match(svg, /<title>Tulle : Marie 2, Anne 1, Louise 1 · 4 personnes<\/title>/, 'les trois premiers dans la bulle');
        const c18 = await draw({kind: 'firstnamemap', o: {map: 'fr', at: '1800'}, rows: [...rows, {label: NAVES, first: 'Louis', date: '1905'}, {label: NAVES, first: 'Louis', date: '1906'}, {label: NAVES, first: 'Louis', date: '1907'}]});
        assert.equal(attrs(c18, 'p5-fn').find(x => x['data-p5-zone'] === 'Naves')['data-p5-top'], 'Jean', 'XIXe siècle : sans les Louis du XXe'); assert.match(c18, /19e siècle/);
        const dep = await draw({kind: 'firstnamemap', o: {map: 'fr', tmode: 'all', zoneBy: 'dep'}, rows: rows.map(r => ({...r, zone: '19'}))});
        assert.equal(attrs(dep, 'p5-fn').length, 1); assert.match(dep, /data-p5-zone="Corrèze \(19\)"/); assert.match(dep, /class="dgm-z"[^>]*fill="#/, 'département coloré');
    });
    await t('⏳ longévité : âge médian par zone, moyenne au choix, moins de 3 → hachuré « trop peu », enfants à part', async () => {
        assert.deepEqual(J(P5.zoneAges([{age: 50}, {age: 70}, {age: 90}, {age: 64}])), {n: 4, med: 67, mean: 68.5, few: false});
        assert.equal(P5.zoneAges([{age: 50}, {age: 70}]).few, true);
        const rows = [...[70, 60, 80].map(a => ({label: NAVES, age: a})), ...[40, 50, 66, 70].map(a => ({label: TULLE, age: a})), ...[90, 2].map(a => ({label: MEYMAC, age: a}))].map((r, i) => ({...r, name: 'P' + i, date: '1900'}));
        const svg = await draw({kind: 'longevitymap', o: {map: 'fr'}, rows}), z = attrs(svg, 'p5-age'), by = n => z.find(x => x['data-p5-zone'] === n);
        assert.equal(by('Naves')['data-p5-age'], '70'); assert.equal(by('Tulle')['data-p5-age'], '58'); assert.equal(by('Naves')['data-p5-n'], '3');
        assert.equal(by('Meymac')['data-p5-few'], '1'); assert.equal(by('Naves')['data-p5-few'], undefined);
        assert.match(svg, /<pattern id="p5h\d+"/); assert.match(svg, /data-p5-zone="Meymac"[^]*?fill="url\(#p5h\d+\)"/, 'Meymac hachuré');
        assert.match(svg, /trop peu \(moins de 3\)/, 'dans la légende');
        const mean = attrs(await draw({kind: 'longevitymap', o: {map: 'fr', stat: 'mean'}, rows}), 'p5-age'); assert.equal(mean.find(x => x['data-p5-zone'] === 'Tulle')['data-p5-age'], '56.5');
        const adult = attrs(await draw({kind: 'longevitymap', o: {map: 'fr', kids: 'adult'}, rows}), 'p5-age'); assert.equal(adult.find(x => x['data-p5-zone'] === 'Meymac')['data-p5-n'], '1', 'sans l’enfant mort à 2 ans');
        const min2 = attrs(await draw({kind: 'longevitymap', o: {map: 'fr', minN: 2}, rows}), 'p5-age'); assert.equal(min2.find(x => x['data-p5-zone'] === 'Meymac')['data-p5-few'], undefined);
        const birth = attrs(await draw({kind: 'longevitymap', o: {map: 'fr', where: 'birth'}, rows: rows.map(r => ({...r, birth: LIMOGES}))}), 'p5-age'); assert.deepEqual(birth.map(x => x['data-p5-zone']), ['Limoges'], 'placés à la naissance');
    });
    await t('🪦 mort et sépulture : un trait seulement quand les lieux diffèrent, regroupés, et le compte de ceux inhumés ailleurs', async () => {
        const rows = [{label: TULLE, to: NAVES, name: 'A'}, {label: TULLE, to: NAVES, name: 'B'}, {label: LIMOGES, to: SEILHAC, name: 'C'}, {label: NAVES, to: NAVES, name: 'D'}, {label: TULLE, to: at('Tulle', 45.2694, 1.768), name: 'E'}, {label: 'Nulle-part', to: NAVES, name: 'F'}];
        const svg = await draw({kind: 'burialmap', o: {map: 'fr'}, rows}), L = attrs(svg, 'p5-bur');
        assert.equal(L.length, 2); const tn = L.find(x => x['data-p5-from'] === 'Tulle'); assert.equal(tn['data-p5-to'], 'Naves'); assert.equal(tn['data-p5-n'], '2');
        assert.ok(L.find(x => x['data-p5-from'] === 'Limoges' && x['data-p5-to'] === 'Seilhac'));
        assert.match(svg, /3 sur 5 inhumés ailleurs que là où ils sont morts \(60 %\)/); assert.match(svg, /Lieux sans position : Nulle-part/);
        assert.equal(attrs(svg, 'p5-bur-s').length, 0); assert.ok(attrs(await draw({kind: 'burialmap', o: {map: 'fr', only: 'all'}, rows}), 'p5-bur-s').length >= 1, 'sur place : points gris si demandé');
        const same = await draw({kind: 'burialmap', o: {map: 'fr'}, rows: [{label: NAVES, to: NAVES}]}); assert.equal(attrs(same, 'p5-bur').length, 0); assert.match(same, /Tous sont inhumés là où ils sont morts/);
    });
    await t('🎖 soldats : un parcours par soldat dans l’ordre des dates (sans date : à la fin), une couleur par guerre', async () => {
        const rows = [{label: LIMOGES, date: '1915-03-02', kind: 'blessure', name: 'Paul MAZAUD'}, {label: TULLE, date: '1912-10-08', kind: 'recrutement', name: 'Paul MAZAUD'}, {label: MEYMAC, date: '', kind: 'service', name: 'Paul MAZAUD'}, {label: BRIVE, date: '1913', kind: 'garnison', name: 'Paul MAZAUD'},
            {label: NAVES, date: '1793-04-01', kind: 'service', name: 'Antoine DURAND'}, {label: SEILHAC, date: '1792', kind: 'recrutement', name: 'Antoine DURAND'}, {label: TULLE, date: '1940-06-14', kind: 'mort', name: 'Louis LACOMBE'}];
        const B = [ext.diagramCartes.loaded('monde-110m')]; await ext.diagramCartes.load('monde-110m');
        const it = P5.itineraries(rows.map(r => ({r, place: r.label.split(' ')[0], y: r.date ? Number(r.date.slice(0, 4)) : null, pid: 0})));
        assert.deepEqual(J(it.map(s => s.name)), ['Antoine DURAND', 'Paul MAZAUD', 'Louis LACOMBE'], 'les plus anciens d’abord');
        assert.deepEqual(J(it[1].steps.map(p => p.place)), ['Tulle', 'Brive', 'Limoges', 'Meymac'], 'dans l’ordre des dates');
        assert.equal(it[1].war[2], 'De 1872 à 1913'); assert.equal(it[0].war[2], 'Révolution et Empire'); assert.equal(it[2].war[2], 'Seconde Guerre mondiale (1939-1945)');
        const svg = await draw({kind: 'soldiermap', o: {map: 'fr'}, rows}), S = attrs(svg, 'p5-sol');
        assert.equal(S.length, 3); assert.equal(S.find(x => x['data-p5-who'] === 'Paul MAZAUD')['data-p5-steps'], 'Tulle|Brive|Limoges|Meymac');
        assert.match(svg, /Révolution et Empire · 1 soldat/); assert.ok(B);
        const w = attrs(await draw({kind: 'soldiermap', o: {map: 'fr', war: 'Révolution et Empire'}, rows}), 'p5-sol'); assert.deepEqual(w.map(x => x['data-p5-who']), ['Antoine DURAND']);
    });
    await t('🧵 toutes les vies : naissance d’abord, puis par date, décès et sépulture à la fin ; une couleur par personne', async () => {
        const rows = [{label: LIMOGES, date: '', tag: 'DEAT', name: 'Marie MAZAUD'}, {label: TULLE, date: '1848-02-01', tag: 'MARR', name: 'Marie MAZAUD'}, {label: NAVES, date: '', tag: 'BIRT', name: 'Marie MAZAUD'}, {label: SEILHAC, date: '1866', tag: 'CENS', name: 'Marie MAZAUD'}, {label: MEYMAC, date: '1902', tag: 'BURI', name: 'Marie MAZAUD'},
            {label: NAVES, date: '1820-03-02', tag: 'BIRT', name: 'Jean MAZAUD'}, {label: BRIVE, date: '1890', tag: 'DEAT', name: 'Jean MAZAUD'}, {label: BRIVE, date: '1890', tag: 'RESI', name: 'Jean MAZAUD'}];
        const svg = await draw({kind: 'familylivesmap', o: {map: 'fr'}, rows}), L = attrs(svg, 'p5-life');
        assert.equal(L.length, 2); assert.equal(L.find(x => x['data-p5-who'] === 'Marie MAZAUD')['data-p5-steps'], 'Naves|Tulle|Seilhac|Meymac|Limoges');
        assert.equal(L.find(x => x['data-p5-who'] === 'Jean MAZAUD')['data-p5-steps'], 'Naves|Brive|Brive', 'même année : la résidence avant le décès');
        const strokes = [...svg.matchAll(/class="p5-life"[^>]*>(?:<title>[^<]*<\/title>)?<path d="[^"]*" fill="none" stroke="(#[0-9a-f]{6})"/g)].map(m => m[1]); assert.equal(new Set(strokes).size, 2, 'deux couleurs');
        assert.match(svg, />Jean MAZAUD<\/text>/, 'la légende liste les personnes');
    });
    await t('🧩 quartiers : numéro Sosa → quartier, une couleur par quartier, camembert où plusieurs se rencontrent', async () => {
        assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 15, 16, 23, 31, 3, 1].map(s => P5.quarterOf(s, 4)), [0, 1, 2, 3, 0, 0, 1, 3, 0, 1, 3, -1, -1]);
        assert.deepEqual([8, 15, 16, 17, 31, 63].map(s => P5.quarterOf(s, 8)), [0, 7, 0, 0, 7, 7]); assert.deepEqual([16, 31, 32, 33, 63].map(s => P5.quarterOf(s, 16)), [0, 15, 0, 0, 15]);
        const rows = [{label: NAVES, q: 0, name: 'A'}, {label: NAVES, q: 0, name: 'B'}, {label: TULLE, q: 0, name: 'A'}, {label: TULLE, q: 2, name: 'C'}, {label: MEYMAC, q: 3, name: 'D'}];
        const svg = await draw({kind: 'quartersmap', o: {map: 'fr', n: '4'}, groups: [{who: 'Antoine MAZAUD'}, {who: ''}, {who: 'Louis LACOMBE'}, {who: 'Anne VIALLE'}], rows}), Q = attrs(svg, 'p5-q'), by = n => Q.find(x => x['data-p5-place'] === n);
        assert.equal(by('Naves')['data-p5-q'], '0'); assert.equal(by('Tulle')['data-p5-q'], '0,2'); assert.equal(by('Meymac')['data-p5-q'], '3');
        const naves = svg.slice(svg.indexOf('data-p5-place="Naves"')), tulle = svg.slice(svg.indexOf('data-p5-place="Tulle"'));
        assert.match(naves, /^[^]*?<circle[^>]*fill="#1f6fd1"/, 'quartier 0 : bleu'); assert.match(tulle.slice(0, 900), /<path d="M[^"]+" fill="#1f6fd1"[^>]*\/><path d="M[^"]+" fill="#2f9e44"/, 'Tulle : deux parts (bleu, vert)');
        assert.match(svg, /Grand-père paternel \(Antoine MAZAUD\) · 2 lieux/); assert.match(svg, /1 où plusieurs quartiers se rencontrent/);
    });
    await t('✍️ savait signer : part de ceux qui ont signé par zone et période, hachuré quand on ne sait pas', async () => {
        assert.deepEqual(J(P5.signShare([{signed: '1'}, {signed: '1'}, {signed: '0'}, {signed: ''}])), {yes: 2, no: 1, unk: 1, share: 2 / 3});
        assert.ok(Number.isNaN(P5.signShare([{signed: ''}]).share));
        const rows = [...['1', '1', '1', '0'].map(s => ({label: TULLE, signed: s, date: '1810'})), ...['0', '0', '1'].map(s => ({label: NAVES, signed: s, date: '1820'})), ...['', ''].map(s => ({label: MEYMAC, signed: s, date: '1830'})), {label: NAVES, signed: '1', date: '1890'}].map((r, i) => ({...r, role: i % 2 ? 'f' : 'h'}));
        const svg = await draw({kind: 'signmap', o: {map: 'fr', tmode: 'all'}, rows}), S = attrs(svg, 'p5-sign'), by = n => S.find(x => x['data-p5-zone'] === n);
        assert.equal(by('Tulle')['data-p5-share'], '0.75'); assert.equal(by('Naves')['data-p5-share'], '0.5'); assert.equal(by('Meymac')['data-p5-share'], ''); assert.equal(by('Meymac')['data-p5-unk'], '2');
        assert.match(svg, /data-p5-zone="Meymac"[^>]*>(?:<title>[^<]*<\/title>)?<circle[^>]*fill="url\(#p5h\d+\)"/, 'Meymac hachuré');
        assert.match(svg, />75 %</); assert.match(svg, /63 % ont signé \(5 sur 8\) · 2 sans réponse/);
        const half = attrs(await draw({kind: 'signmap', o: {map: 'fr', at: '1800'}, rows}), 'p5-sign'); assert.equal(half.find(x => x['data-p5-zone'] === 'Naves')['data-p5-share'], '0.33', '1800-1849 : sans l’acte de 1890');
        const wives = attrs(await draw({kind: 'signmap', o: {map: 'fr', tmode: 'all', who: 'f'}, rows}), 'p5-sign'); assert.equal(wives.reduce((a, x) => a + Number(x['data-p5-yes']) + Number(x['data-p5-no']) + Number(x['data-p5-unk']), 0), 5);
        assert.equal(R.KINDS.signmap.time.range({rows})[0], 1800);
    });
    await t('🔤 typographique : taille selon le nombre, aucun nom ne chevauche un autre, couleur de la sorte la plus fréquente, sans fond par défaut', async () => {
        const counts = {Tulle: 30, Naves: 12, Seilhac: 5, Meymac: 3, Brive: 9, Limoges: 1}, L = {Tulle: TULLE, Naves: NAVES, Seilhac: SEILHAC, Meymac: MEYMAC, Brive: BRIVE, Limoges: LIMOGES};
        const rows = Object.entries(counts).flatMap(([p, n]) => Array.from({length: n}, (_, i) => ({label: L[p], tag: p === 'Brive' ? 'DEAT' : i % 3 ? 'BIRT' : 'MARR'})));
        const svg = await draw({kind: 'typomap', o: {map: 'fr'}, rows}), T = [...svg.matchAll(/<text class="p5-typo" data-p5-n="(\d+)" data-p5-w="([\d.]+)" data-p5-h="([\d.]+)" x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)"[^>]*fill="([^"]+)"[^>]*>(?:<title>[^<]*<\/title>)?([^<]+)</g)].map(m => ({n: +m[1], w: +m[2], h: +m[3], x: +m[4], y: +m[5], size: +m[6], fill: m[7], text: m[8]}));
        assert.ok(T.length >= 5, T.length + ' noms');
        const sorted = [...T].sort((a, b) => b.n - a.n); for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].size <= sorted[i - 1].size + 1e-9, `taille : ${sorted[i - 1].text} ≥ ${sorted[i].text}`);
        assert.ok(T.find(x => x.text === 'Tulle').size > T.find(x => x.text === 'Naves').size * 1.2);
        for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; assert.ok(Math.abs(a.x - b.x) * 2 >= a.w + b.w - .5 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - .5, `${a.text} chevauche ${b.text}`); }
        assert.equal(T.find(x => x.text === 'Brive').fill, '#5b6573', 'Brive : décès'); assert.equal(T.find(x => x.text === 'Tulle').fill, '#2f7d4f', 'Tulle : naissances');
        assert.doesNotMatch(svg, /data-map-bg|class="dgm-z"|Fond : /, 'sans fond de carte par défaut');
        const lin = await draw({kind: 'typomap', o: {map: 'fr', scale: 'lin'}, rows}); assert.match(lin, /class="p5-typo"/);
        const withMap = await draw({kind: 'typomap', o: {map: 'fr', base: 'map'}, rows}); assert.match(withMap, /Fond : /);
        const lay = P5.layoutLabels([{x: 50, y: 50, w: 40, h: 10}, {x: 52, y: 51, w: 40, h: 10}, {x: 51, y: 50, w: 40, h: 10}], 200, 200);
        assert.ok(lay.every(b => b.shown)); for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(Math.abs(lay[i].X - lay[j].X) * 2 >= 80 || Math.abs(lay[i].Y - lay[j].Y) * 2 >= 20);
        assert.equal(P5.layoutLabels([{x: 5, y: 5, w: 400, h: 10}], 100, 100)[0].shown, false, 'trop grand pour le cadre : caché');
    });
    await t('🏚 communes disparues : ancienne commune → commune d’aujourd’hui et date, rien d’inventé, la source INSEE avec ↗', async () => {
        const svg = await draw({kind: 'lostcommunesmap', o: {map: 'fr'}, rows: [{label: at('Saint-Bonnet-Avalouze', 45.2549, 1.8344), to: at('Laguenne-sur-Avalouze', 45.242, 1.781), date: '2019-01-01', kind: 'gone', mod: 'création de commune nouvelle', as: 'déléguée', n: 4}, {label: at('Laguenne', 45.242, 1.781), to: at('Laguenne-sur-Avalouze', 45.242, 1.781), date: '2019-01-01', kind: 'rename', mod: 'création de commune nouvelle'}]});
        const G = attrs(svg, 'p5-gone'); assert.equal(G.length, 2);
        assert.deepEqual(G.map(x => [x['data-p5-old'], x['data-p5-now'], x['data-p5-date'], x['data-p5-kind']]), [['Saint-Bonnet-Avalouze', 'Laguenne-sur-Avalouze', '2019-01-01', 'gone'], ['Laguenne', 'Laguenne-sur-Avalouze', '2019-01-01', 'rename']]);
        assert.match(svg, /Saint-Bonnet-Avalouze : rattachée à Laguenne-sur-Avalouze le 1 janvier 2019 \(création de commune nouvelle\) · commune déléguée/);
        assert.match(svg, /Laguenne s’appelle aujourd’hui Laguenne-sur-Avalouze/); assert.equal(attrs(svg, 'p5-gone-l').length, 1, 'un trait vers la commune d’aujourd’hui (pas pour un nom changé)');
        const none = await draw({kind: 'lostcommunesmap', o: {map: 'fr'}, installed: false, rows: []}); assert.match(none, /L’historique des communes de l’INSEE n’est pas là : rien n’est montré/); assert.equal(attrs(none, 'p5-gone').length, 0);
        const zero = await draw({kind: 'lostcommunesmap', o: {map: 'fr'}, checked: 12, rows: []}); assert.match(zero, /Aucun de tes lieux n’a disparu ni changé de nom depuis 1943/);
        const js = src('assets/js/heritage-diagram-cartes-plus5.js'); assert.match(js, /↗ \{url\}/); assert.match(js, /https:\/\/www\.insee\.fr\/fr\/information\/2560452/);
    });
    await t('🌸 saisons : 12 parts par rose, la somme fait le compte, Carême et Avent marqués pour les mariages', async () => {
        assert.deepEqual(J(P5.monthsOf([{date: '1850-03-12'}, {date: '1851-03'}, {date: '12 décembre 1852'}, {date: '1853'}, {date: '1854-00-00'}])), [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
        const rows = []; [[TULLE, [1, 1, 2, 2, 5, 6, 7, 9, 10, 11, 11, 1, 2]], [NAVES, [1, 2, 6, 7, 10, 11, 1, 2, 11, 6, 7, 5]], [MEYMAC, [3, 4]]].forEach(([p, ms]) => ms.forEach((m, i) => rows.push({label: p, date: `${1800 + i}-${String(m).padStart(2, '0')}-10`, tag: 'MARR'})));
        rows.push({label: TULLE, date: '1850', tag: 'MARR'}, {label: TULLE, date: '1850-05-01', tag: 'BIRT'});
        const svg = await draw({kind: 'seasonsmap', o: {map: 'fr', ev: 'marriages', minN: 5}, rows}), Z = attrs(svg, 'p5-rose');
        assert.equal(Z.length, 2, 'Meymac : trop peu (2 < 5)');
        for (const z of Z) { const m = z['data-p5-months'].split(',').map(Number); assert.equal(m.length, 12); assert.equal(m.reduce((a, b) => a + b, 0), Number(z['data-p5-total'])); }
        assert.equal(Z.find(z => z['data-p5-zone'] === 'Tulle')['data-p5-total'], '13'); assert.equal(Z.find(z => z['data-p5-zone'] === 'Tulle')['data-p5-months'], '3,3,0,0,1,1,1,0,1,1,2,0');
        const wedges = [...svg.matchAll(/class="p5-wedge" data-p5-m="(\d+)" data-p5-c="(\d+)"/g)]; assert.ok(wedges.length > 0);
        assert.match(svg, /data-p5-church="3"/); assert.match(svg, /data-p5-church="12"/); assert.match(svg, /Carême/); assert.match(svg, /1 sans mois connu/);
        const births = await draw({kind: 'seasonsmap', o: {map: 'fr', minN: 1}, rows}); assert.equal(attrs(births, 'p5-rose').length, 1); assert.doesNotMatch(births, /data-p5-church/);
    });
    await t('〰️ lignes de crête : le nombre de lignes demandé, des bosses là où il y a des événements, clair ou sombre', async () => {
        const rows = [...Array(40).fill(TULLE), ...Array(10).fill(LIMOGES), MEYMAC].map(label => ({label}));
        const svg = await draw({kind: 'ridgemap', o: {map: 'fr', lines: 24}, rows}); assert.equal((svg.match(/class="p5-ridge"/g) || []).length, 24);
        const R2 = P5.ridgeLines([[100, 100]], 200, 250, 4, 40); assert.equal(R2.lines.length, 4);
        const near = R2.lines.reduce((b, l) => (Math.abs(l.y0 - 100) < Math.abs(b.y0 - 100) ? l : b)); assert.ok(near.d[20] > .95 && near.d[0] < .05, 'la bosse est sous le point');
        assert.match(await draw({kind: 'ridgemap', o: {map: 'fr', lines: 10, style: 'dark'}, rows}), /fill="#111111"/);
        assert.equal((( await draw({kind: 'ridgemap', o: {map: 'fr', lines: 500}, rows})).match(/class="p5-ridge"/g) || []).length, 120, 'borné à 120');
    });
    await t('🗺 le fond de ⚙️ Personnaliser marche sur les 11 cartes (couleur unie, aucun fond)', async () => {
        for (const k of KINDS) { const s0 = R.KINDS[k].sample();
            assert.match(await draw({kind: k, ...s0, o: {...s0.o, mapBg: 'color', mapBgColor: '#123456'}}), /data-map-bg="color"[^>]*>[^]*?fill="#123456"/, k);
            assert.match(await draw({kind: k, ...s0, o: {...s0.o, mapBg: 'none'}}), /data-map-bg="none"/, k); }
    });
    await t('textes piégés échappés, couleurs et nombres absurdes bornés', async () => {
        for (const k of KINDS) { const s = {kind: k, o: {map: 'fr', title: TRAP, height: '1e9', lines: 'NaN', minN: '-4', show: '99', dotSize: 'x', n: TRAP, lineColor: 'red;x', textColor: 'url(x)'}, groups: [{who: TRAP}],
            rows: Array.from({length: 12}, (_, i) => ({label: i % 2 ? TULLE : TRAP, to: TRAP + i, first: TRAP, name: TRAP, date: TRAP, kind: TRAP, tag: TRAP, signed: TRAP, role: TRAP, q: TRAP, age: TRAP, note: TRAP, mod: TRAP, as: TRAP, n: '1e400', life: TRAP, zone: TRAP}))};
            const svg = await draw(s); assert.doesNotMatch(svg, /<img|onerror=alert\(1\)>|NaN/, k); assert.match(svg, /&lt;img/, k + ' : échappé'); }
    });
    await t('textes visibles traduits dans les 7 premières langues (en, es, de, it, pt, pl, nl)', () => {
        const XT = require('../scripts/i18n-extract.js'), file = path.join(appRoot, 'assets/js/heritage-diagram-cartes-plus5.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s) => { if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const extra = ['fusion simple', 'création de commune nouvelle', 'fusion-association', 'changement de nom', 'suppression', 'déléguée', 'associée', 'Grande Guerre (1914-1918)', 'Entre-deux-guerres', 'Seconde Guerre mondiale (1939-1945)', 'garnison', 'blessure', 'recrutement', 'mort à la guerre', 'recensement', 'armée', 'Ancien Régime'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const dict = XT.loadDict(l), miss = new Set();
            XT.tCalls(file).forEach(x => { if (/^[a-z_0-9.]+$/.test(x.text)) return; if (!((x.ctx && dict[`${x.ctx}|${x.text}`] != null) || dict[x.text] != null)) miss.add(x.text); });
            XT.textsOfFile(file).forEach(x => { if (!has(dict, x.text)) miss.add(x.text); }); extra.forEach(x => { if (dict[x] == null) miss.add(x); });
            assert.deepEqual([...miss], [], l); }
        assert.match(src('assets/i18n/src/diagramme-cartes-plus5.tsv'), /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl\n/);
    });
    await t('« Graphique » : au moins deux points de départ pour chacune des 11 cartes, sur les champs de leur panneau', () => {
        const G = {PANELS: {}}; ext.diagramGraphique = G; X.presets();
        for (const k of KINDS) { const list = G.PANELS[k]; assert.ok(list && list.length >= 2, k);
            const html = R.KINDS[k].fromApp.html({o: {}}); for (const [, set] of list) for (const sel of Object.keys(set)) assert.ok(html.includes(sel.replace(/^\[|\]$/g, '')), `${k} : ${sel} absent du panneau`); }
        delete ext.diagramGraphique;
    });
    await t('exports journalisés : chaque sorte autorisée par lib/verrou.php et nommée dans assets/js/app-verrou.js', () => {
        const v = src('lib/verrou.php'), j = src('assets/js/app-verrou.js'), line = v.split('\n').find(l => l.includes("'travelmap'") && l.includes('Demande inconnue'));
        assert.ok(line, 'la liste des cartes de lib/verrou.php');
        for (const k of KINDS) { assert.ok(line.includes(`'${k}'`), 'verrou.php : ' + k); assert.match(j, new RegExp(`\\bmap_${k}: '[^']+'`), 'app-verrou.js : map_' + k); }
    });
    await t('chargé par l’app (index.php après la vague 4, ?v=) ; api.php ; lecture seule, aucun appel en ligne', () => {
        const idx = src('index.php'), a = idx.indexOf('heritage-diagram-cartes-plus5.js?v='), b = idx.indexOf('heritage-diagram-cartes-plus4.js'), c = idx.indexOf('heritage-diagram-cartes-plus2.js');
        assert.ok(a > 0 && a > c && (b < 0 || a > b), 'après plus4 (sinon plus3, plus2)'); assert.match(idx, /heritage-diagram-cartes-plus5\.js\?v=\d+" defer/);
        assert.match(src('api.php'), /'cartes_plus5' => \(static function \(\) use \(\$pdo\) \{ require_once __DIR__ \. '\/lib\/cartes_plus5\.php'/);
        const js = src('assets/js/heritage-diagram-cartes-plus5.js'), php = src('lib/cartes_plus5.php');
        assert.doesNotMatch(js, /method:\s*'POST'|fetch\(|XMLHttpRequest|\.post\(/); assert.doesNotMatch(php, /curl_|file_get_contents\('http|cp_http_get|INSERT |UPDATE |DELETE /);
        assert.match(php, /cp_hidden\(\$pdo\)/);
    });
};

/* ═════ 2. Serveur, 3. Navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const serverPart = async () => {
    if (!php) { console.log('— PHP absent : serveur et navigateur sautés'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cartes5-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres'), PHP_CLI_SERVER_WORKERS: '4'});
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Naves','Corrèze','France',45.3118,1.7521,'19','19146'),(2,'Tulle','Corrèze','France',45.2694,1.7680,'19','19272'),(3,'Seilhac','Corrèze','France',45.3667,1.7167,'19','19258'),
 (4,'Laguenne','Corrèze','France',45.2420,1.7810,'19','19101'),(5,'Saint-Bonnet-Avalouze','Corrèze','France',45.2549,1.8344,'19','19185'),(6,'Limoges','Haute-Vienne','France',45.8336,1.2611,'87','87085'),
 (7,'Meymac','Corrèze','France',45.5361,2.1464,'19','19136'),(8,'Verdun','Meuse','France',49.1598,5.3844,'55','55545')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Pierre','MAZAUD','male','deceased',0,0],[3,'Marie','LACOMBE','female','deceased',0,0],[4,'Antoine','MAZAUD','male','deceased',0,0],[5,'Jeanne','DURAND','female','deceased',0,0],
  [6,'Louis','LACOMBE','male','deceased',0,0],[7,'Anne','VIALLE','female','deceased',0,0],[8,'Jacques','MAZAUD','male','deceased',0,0],[12,'Martin','LACOMBE','male','deceased',0,0],
  [10,'Paul','MAZAUD','male','deceased',0,0],[11,'Rose','MAZAUD','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Luc','DURAND','male','deceased',0,1],
  [40,'Jean','BESSE','male','deceased',0,0],[41,'Jean Baptiste','BESSE','male','deceased',0,0],[42,'Pierre','BESSE','male','deceased',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("UPDATE persons SET mort_pour_la_france='yes' WHERE id=10");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(2,4,5),(3,6,7),(4,8,NULL),(5,12,NULL),(6,1,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1),(1,10),(1,11),(2,2),(3,3),(4,4),(5,6),(6,20)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title,cause) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','4 mars 1900',1900,'1900-03-04',2,'',''],[2,'person',1,null,'DEAT','1970',1970,'1970-00-00',2,'',''],
  [3,'person',2,null,'BIRT','1er mai 1870',1870,'1870-05-01',1,'',''],[4,'person',2,null,'DEAT','1er février 1940',1940,'1940-02-01',2,'',''],[5,'person',2,null,'BURI','1940',1940,'1940-02-03',1,'',''],
  [6,'person',3,null,'BIRT','1875',1875,'1875-00-00',4,'',''],[7,'person',3,null,'DEAT','1950',1950,'1950-07-01',2,'',''],[8,'person',3,null,'BURI','1950',1950,'1950-07-03',2,'',''],
  [9,'person',4,null,'BIRT','1840',1840,'1840-01-15',1,'',''],[10,'person',4,null,'DEAT','1910',1910,'1910-12-01',1,'',''],[11,'person',5,null,'BIRT','1845',1845,'1845-06-01',3,'',''],
  [12,'person',6,null,'BIRT','1845',1845,'1845-02-01',5,'',''],[13,'person',7,null,'BIRT','1850',1850,'1850-03-01',7,'',''],[14,'person',8,null,'BIRT','1810',1810,'1810-00-00',1,'',''],[15,'person',12,null,'BIRT','1815',1815,'1815-00-00',4,'',''],
  [16,'family',null,1,'MARR','12 juin 1898',1898,'1898-06-12',2,'',''],[17,'family',null,2,'MARR','1868',1868,'1868-00-00',1,'',''],
  [18,'person',10,null,'BIRT','1902',1902,'1902-04-04',2,'',''],[19,'person',10,null,'MISE','1922',1922,'1922-10-01',6,'Service au 78e régiment',''],[20,'person',10,null,'OCCU','1924',1924,'1924-00-00',7,'soldat',''],
  [21,'person',10,null,'DEAT','10 juin 1944',1944,'1944-06-10',8,'','tué à l’ennemi'],[22,'person',11,null,'BIRT','1905',1905,'1905-08-09',2,'',''],[23,'person',11,null,'RESI','1930',1930,'1930-00-00',6,'',''],[24,'person',11,null,'DEAT','1980',1980,'1980-01-01',6,'',''],
  [25,'person',20,null,'BIRT','1990',1990,'1990-05-05',2,'',''],[26,'person',21,null,'BIRT','1850',1850,'1850-01-01',2,'',''],[27,'person',21,null,'DEAT','1920',1920,'1920-01-01',2,'',''],[28,'person',21,null,'MISE','1870',1870,'1870-08-01',6,'',''],
  [29,'person',40,null,'BIRT','1800',1800,'1800-02-02',1,'',''],[30,'person',40,null,'DEAT','1870',1870,'1870-02-02',1,'',''],[31,'person',41,null,'BIRT','1805',1805,'1805-03-03',1,'',''],[32,'person',41,null,'DEAT','1865',1865,'1865-03-03',1,'',''],
  [33,'person',42,null,'BIRT','1810',1810,'1810-04-04',1,'',''],[34,'person',42,null,'DEAT','1890',1890,'1890-04-04',1,'','']];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
$pdo->exec("UPDATE events SET signed1=1, signed2=0 WHERE id=16");
$pdo->exec("INSERT INTO event_witnesses(event_id,person_id,note,signed) VALUES(16,4,'témoin',1),(16,20,'témoin',1),(16,21,'témoin',0)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); failed++; return; }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async q => (await fetch(`${base}api.php?action=cartes_plus5&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
    const noSecret = r => { assert.doesNotMatch(JSON.stringify(r), /Claire|Luc DURAND/); };
    const noPid = (rows, col = 0) => assert.ok(!rows.some(x => [20, 21].includes(x[col])), 'ni vivante ni fiche confidentielle');
    try {
        await t('serveur 👶 prénoms : un par personne, au lieu de naissance — jamais un vivant ni une fiche confidentielle', async () => {
            const r = await get({what: 'names'}); noSecret(r); noPid(r.rows);
            assert.deepEqual(r.rows.find(x => x[0] === 1), [1, 2, '1900-03-04', 'Jean', 'm']); assert.deepEqual(r.rows.find(x => x[0] === 41).slice(1, 4), [1, '1805-03-03', 'Jean Baptiste']);
            assert.equal(r.places[2][0], 'Tulle'); assert.equal(r.places[2][1], '19');
            const pat = await get({what: 'names', pop: 'pat', root: 1}); assert.deepEqual(pat.rows.map(x => x[0]).sort((a, b) => a - b), [2, 4, 5, 8], 'côté père');
        });
        await t('serveur ⏳ longévité : seulement les deux dates, l’âge au jour près', async () => {
            const r = await get({what: 'ages'}); noSecret(r); noPid(r.rows);
            const p2 = r.rows.find(x => x[0] === 2); assert.deepEqual(p2, [2, 2, 1, 1870, 1940, 69, 'm'], 'né le 1er mai 1870, mort le 1er février 1940 : 69 ans');
            assert.ok(!r.rows.some(x => x[0] === 5), 'Jeanne : sans décès'); assert.equal(r.rows.find(x => x[0] === 42)[5], 80); assert.ok(r.no_dates >= 0);
        });
        await t('serveur 🪦 sépultures : lieu du décès et lieu d’inhumation', async () => {
            const r = await get({what: 'burials'}); noSecret(r); noPid(r.rows);
            assert.deepEqual(r.rows.find(x => x[0] === 2), [2, 2, 1, '1940-02-01']); assert.deepEqual(r.rows.find(x => x[0] === 3).slice(0, 3), [3, 2, 2]); assert.equal(r.rows.length, 2);
        });
        await t('serveur 🎖 soldats : événement militaire, métier « soldat », « Mort pour la France » ; ce qui a servi est compté', async () => {
            const r = await get({what: 'soldiers'}); noSecret(r); noPid(r.rows);
            const p = r.rows.filter(x => x[0] === 10); assert.equal(p.length, 3, JSON.stringify(r.rows));
            assert.deepEqual(p.find(x => x[1] === 6).slice(0, 4), [10, 6, '1922-10-01', 'service']); assert.equal(p.find(x => x[1] === 7)[3], 'métier'); assert.deepEqual(p.find(x => x[1] === 8).slice(2, 5), ['1944-06-10', 'mort', 'Mort pour la France']);
            assert.deepEqual(r.sources, {events: 1, occupations: 1, poilu: 0, mpf: 1}); assert.equal(r.people[10], 'Paul MAZAUD');
        });
        await t('serveur 🧵 vies : les frères et sœurs, la personne et ses enfants, une liste demandée', async () => {
            const r = await get({what: 'lives', set: 'siblings', root: 1}); noSecret(r); noPid(r.rows);
            assert.deepEqual([...new Set(r.rows.map(x => x[0]))].sort((a, b) => a - b), [1, 10, 11]); assert.ok(r.rows.some(x => x[0] === 11 && x[1] === 6 && x[3] === 'RESI'));
            assert.equal(r.root.name, 'Jean MAZAUD'); assert.deepEqual(r.years['11'], [1905, 1980]);
            const c = await get({what: 'lives', set: 'couple', root: 1}); assert.deepEqual([...new Set(c.rows.map(x => x[0]))], [1], 'l’enfant vivant n’est jamais pris');
            const d = await get({what: 'lives', set: 'desc', root: 4, gens: 2}); assert.deepEqual([...new Set(d.rows.map(x => x[0]))].sort((a, b) => a - b), [1, 2, 4, 10, 11]);
            assert.match((await get({what: 'lives', set: 'list'})).error, /liste/);
        });
        await t('serveur 🧩 quartiers : chaque ancêtre dans son quartier (4 et 8), les ancêtres nommés', async () => {
            const r = await get({what: 'quarters', root: 1, n: 4}); noSecret(r); noPid(r.rows);
            const q = pid => [...new Set(r.rows.filter(x => x[0] === pid).map(x => x[4]))];
            assert.deepEqual([4, 5, 6, 7, 8, 12].map(q), [[0], [1], [2], [3], [0], [2]]); assert.ok(!r.rows.some(x => [1, 2, 3].includes(x[0])), 'ni la personne ni ses parents');
            assert.deepEqual(r.groups.map(g => g.who), ['Antoine MAZAUD', 'Jeanne DURAND', 'Louis LACOMBE', 'Anne VIALLE']); assert.equal(r.n, 4);
            const r8 = await get({what: 'quarters', root: 1, n: 8}); assert.deepEqual([...new Set(r8.rows.map(x => x[4]))].sort(), [0, 4]); assert.equal(r8.groups[0].who, 'Jacques MAZAUD'); assert.equal(r8.groups.length, 8);
        });
        await t('serveur ✍️ signatures : époux, épouse, témoins ; un mariage sans réponse = « on ne sait pas »', async () => {
            const r = await get({what: 'signers'}); noSecret(r); noPid(r.rows);
            assert.deepEqual(r.rows.find(x => x[0] === 2), [2, 2, '1898-06-12', 1, 'h']); assert.deepEqual(r.rows.find(x => x[0] === 3), [3, 2, '1898-06-12', 0, 'f']);
            assert.deepEqual(r.rows.find(x => x[0] === 5), [5, 1, '1868', null, 'f']); assert.deepEqual(r.rows.find(x => x[4] === 'w'), [4, 2, '1898-06-12', 1, 'w']); assert.equal(r.rows.filter(x => x[4] === 'w').length, 1);
        });
        await t('serveur 🔤 🌸 〰️ événements : avec le mois quand il est connu, filtrés par sorte', async () => {
            const r = await get({what: 'events'}); noSecret(r); noPid(r.rows);
            assert.ok(r.rows.some(x => x[0] === 1 && x[2] === '1900-03-04' && x[3] === 'BIRT')); assert.ok(r.rows.some(x => x[0] === 3 && x[3] === 'MARR'), 'le mariage compte pour les deux');
            const b = await get({what: 'events', ev: 'births'}); assert.ok(b.rows.every(x => ['BIRT', 'CHR', 'BAPM'].includes(x[3])));
        });
        await t('serveur 🏚 communes disparues : Saint-Bonnet-Avalouze → Laguenne-sur-Avalouze, Laguenne renommée (INSEE, 2019) ; rien pour Tulle', async () => {
            const r = await get({what: 'gone'}); assert.equal(r.installed, true, JSON.stringify(r).slice(0, 200));
            const sb = r.items.find(x => x.name === 'Saint-Bonnet-Avalouze'), lg = r.items.find(x => x.name === 'Laguenne');
            assert.equal(sb.kind, 'gone'); assert.equal(sb.code, '19185'); assert.equal(sb.now_code, '19101'); assert.equal(sb.now_name, 'Laguenne-sur-Avalouze'); assert.equal(sb.date, '2019-01-01'); assert.equal(sb.mod, 'création de commune nouvelle'); assert.equal(sb.as, 'déléguée');
            assert.equal(lg.kind, 'rename'); assert.equal(lg.now_name, 'Laguenne-sur-Avalouze'); assert.equal(lg.date, '2019-01-01');
            assert.ok(!r.items.some(x => ['Tulle', 'Naves', 'Limoges', 'Verdun'].includes(x.name)), 'les communes toujours là ne sont pas listées'); assert.ok(r.checked >= 6);
            assert.match(r.source.url, /^https:\/\/www\.insee\.fr\//); assert.ok(r.items.every(x => x.lat !== null && x.now_lat !== null));
            assert.equal((await get({what: 'nope'})).error, 'Demande inconnue.');
        });
        await browserPart(base);
    } finally { proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};

const EXPECT = {firstnamemap: 'Jean', longevitymap: 'Naves', burialmap: 'Naves', soldiermap: 'Paul MAZAUD', familylivesmap: 'Jean MAZAUD', quartersmap: 'Antoine MAZAUD', signmap: 'Tulle', typomap: 'Tulle', lostcommunesmap: 'Saint-Bonnet-Avalouze', seasonsmap: 'roses (au moins', ridgemap: 'p5-ridge'};
async function browserPart(base) {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), narrow = opts.viewport.width < 500, tag = narrow ? '390-sombre' : '1440', errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus5 && window.LCNDA_EXT?.diagramsInternals, null, {timeout: 30000});
            if (narrow) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            await t(`galerie « Nouveau diagramme » : les 11 vignettes dans « Cartes », dessinées (${label})`, async () => {
                await p.evaluate(() => { window.__chose = window.LCNDA_EXT.diagramsInternals.chooseType(); });
                await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 20000});
                const tiles = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                const labels = await p.evaluate(ks => ks.map(k => window.LCNDA_EXT.diagramRender.KINDS[k].label), KINDS);
                for (const l of labels) { const tl = tiles.find(x => x.text.includes(l)); assert.ok(tl, l); assert.ok(tl.map, l + ' : vignette'); assert.equal(tl.group, 'Cartes', l); }
                await noSide(); await shot(p, `galerie-${tag}`);
                await p.click('dialog.h-dg-gallery [data-close]');
            });
            for (const kind of KINDS) {
                await t(`${kind} : exemple, « Depuis l’app », sans vivant ni fiche confidentielle (${label})`, async () => {
                    await closeAll(p); await p.evaluate(k => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k}); }, kind);
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 20000});
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                    await p.waitForSelector('dialog[open] .h-dg-side [data-dgg]', {timeout: 8000});
                    const g = await p.$$eval('dialog[open] .h-dg-side [data-dgg] option', os => os.filter(o => o.value && !o.disabled).map(o => o.textContent));
                    assert.ok(g.length >= 2, `« Graphique » : ${g.length} choix`);
                    if (kind === 'familylivesmap') { await p.selectOption('dialog[open] [data-dgg]', '1'); await p.waitForFunction(() => document.querySelector('[data-cq="set"]')?.value === 'couple', null, {timeout: 8000}); }
                    await p.click('[data-cq-go]');
                    await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, {timeout: 20000});
                    const msg = await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'); assert.match(msg, /^✓/, msg);
                    await p.waitForFunction(w => (document.querySelector('[data-dg-preview]')?.innerHTML || '').includes(w) && document.querySelector('[data-dg-preview] svg [data-geo-map]') && !document.querySelector('[data-dg-preview] [data-geo-wait]'), EXPECT[kind], {timeout: 20000});
                    const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(svg, /Claire MAZAUD|Luc DURAND/);
                    await noSide(); await shot(p, `${kind}-${tag}`);
                    await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]'); await noSide();
                    await closeAll(p);
                });
            }
            await t(`les 11 cartes : SVG d’export valides qui s’ouvrent comme une image (${label})`, async () => {
                const bad = await p.evaluate(async ks => { const R = window.LCNDA_EXT.diagramRender, out = [];
                    for (const k of ks) { const s0 = R.KINDS[k].sample(); let svg = ''; for (let i = 0; i < 30; i++) { svg = R.svg(await R.KINDS[k].resolve({kind: k, ...s0}), 900); if (!/data-geo-wait/.test(svg)) break; await new Promise(r => setTimeout(r, 150)); }
                        if (!/data-geo-map/.test(svg) || /data-geo-wait/.test(svg)) out.push(k + ' : pas de carte');
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' : XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' : image'); }
                    return out; }, KINDS);
                assert.deepEqual(bad, []);
            });
            await t(`aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); }
}

(async () => {
    await sandboxPart();
    await serverPart();
    console.log(failed ? `✗ ${failed} échec(s) sur ${passed + failed}` : `✓ 🗺️ Cartes, vague 5 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
