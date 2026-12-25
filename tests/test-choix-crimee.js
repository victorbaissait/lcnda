'use strict';
/**
 * 🗺 Fonds de carte livrés : la Crimée est dessinée avec l'Ukraine (scripts/crimee-ukraine.py). Sans navigateur.
 *     node tests/test-choix-crimee.js [racine]     (racine : un autre dossier de l'app, pour comparer)
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const data = path.join(root, 'assets/data');
const read = f => { const b = fs.readFileSync(path.join(data, f)); return JSON.parse(f.endsWith('.gz') ? zlib.gunzipSync(b) : b); };
const SIMF = [34.10, 44.95], SEV = [33.55, 44.58], KERTCH = [36.40, 45.33], TAMAN = [36.95, 45.20], MOSCOU = [37.6, 55.75], KIEV = [30.5, 50.45];

const arcsOf = t => t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * t.transform.scale[0] + t.transform.translate[0], y * t.transform.scale[1] + t.transform.translate[1]]; }); });
const ring = (A, idx) => idx.reduce((out, i) => { const a = i >= 0 ? A[i] : A[~i].slice().reverse(); return out.concat(out.length ? a.slice(1) : a); }, []);
const polys = g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []);
const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x1, y1] = r[i], [x2, y2] = r[j]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; } return c; };
const load = f => { const d = read(f); return {d, A: arcsOf(d.topo), Z: d.topo.objects.z.geometries}; };
/** les codes des zones qui contiennent le point */
const at = (m, pt) => m.Z.filter(g => polys(g).some(p => inRing(pt, ring(m.A, p[0])) && !p.slice(1).some(h => inRing(pt, ring(m.A, h))))).map(g => g.properties.i);
const area = (m, code) => m.Z.filter(g => g.properties.i === code).reduce((s, g) => s + polys(g).reduce((t, p) => t + p.reduce((u, r) => { const q = ring(m.A, r); let a = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) a += q[j][0] * q[i][1] - q[i][0] * q[j][1]; return u + a / 2; }, 0), 0), 0);
/** topologie : chaque arc sert, au plus une fois dans chaque sens ; chaque anneau se referme */
function sound(m, label) {
    const used = new Map();
    m.Z.forEach(g => polys(g).forEach(p => p.forEach(r => {
        r.forEach(i => used.set(i, (used.get(i) || 0) + 1));
        const q = ring(m.A, r);
        assert.ok(Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < 0.02, `${label} : anneau ouvert (${g.properties.i})`);
        r.reduce((end, i) => { const a = i >= 0 ? m.A[i] : m.A[~i].slice().reverse(); if (end) assert.ok(Math.hypot(end[0] - a[0][0], end[1] - a[0][1]) < 0.02, `${label} : trou dans un anneau (${g.properties.i})`); return a[a.length - 1]; }, null);
    })));
    // (le fond d’origine a déjà un minuscule arc de deux points répété en Corée du Nord : sans rapport)
    used.forEach((n, i) => { if (m.d.topo.arcs[i >= 0 ? i : ~i].length > 2) assert.equal(n, 1, `${label} : arc ${i} tracé deux fois dans le même sens`); });
    const seen = new Set([...used.keys()].map(i => (i >= 0 ? i : ~i)));
    assert.equal(seen.size, m.d.topo.arcs.length, `${label} : arc qui ne sert plus`);
}
/** aucun arc (hors la côte) ne sépare la presqu'île du continent ukrainien */
function noBorder(m, code, label) {
    const z = m.Z.find(g => g.properties.i === code);
    const ps = polys(z).filter(p => inRing(SIMF, ring(m.A, p[0])));
    assert.equal(ps.length, 1, `${label} : la Crimée est en un seul morceau de ${code}`);
    assert.ok(inRing([32.6, 49], ring(m.A, ps[0][0])) || inRing(KIEV, ring(m.A, ps[0][0])), `${label} : ce morceau est aussi le continent`);
}

const tests = [];
const test = (n, f) => tests.push([n, f]);
let failed = 0;

for (const [f, zones] of [['geo/monde-110m.json', 177], ['geo/monde-50m.json', 241]]) {
    test(`${f} : Simferopol, Sébastopol et Kertch en Ukraine, Taman en Russie, aucun trait entre la Crimée et l’Ukraine`, () => {
        const m = load(f);
        assert.equal(m.Z.length, zones, 'nombre de pays inchangé');
        for (const p of f.includes('50m') ? [SIMF, SEV, KERTCH] : [SIMF, KERTCH]) assert.deepEqual(at(m, p), ['UA']);
        assert.deepEqual(at(m, TAMAN), ['RU']); assert.deepEqual(at(m, MOSCOU), ['RU']);
        noBorder(m, 'UA', f); sound(m, f);
    });
}
test('surfaces : ce que la Russie perd, l’Ukraine le gagne exactement ; les autres pays ne bougent pas', () => {
    // mesures du fond d’origine (world-atlas), en degrés carrés
    const ORIG = {"geo/monde-110m.json":{"somme":1311.8387,"ua":70.4855,"ru":1241.3533,"autres":16797.1932},"geo/monde-50m.json":{"somme":1377.8426,"ua":70.4853,"ru":1307.3573,"autres":17053.0938}};
    for (const [f, o] of Object.entries(ORIG)) {
        const m = load(f), ua = Math.abs(area(m, 'UA')), ru = Math.abs(area(m, 'RU'));
        const autres = m.Z.filter(g => !['RU', 'UA'].includes(g.properties.i)).reduce((s, g) => s + Math.abs(area(m, g.properties.i)), 0);
        assert.ok(Math.abs(ua + ru - o.somme) < 1e-3, `${f} : somme ${(ua + ru).toFixed(4)}`);
        assert.ok(ua - o.ua > 2 && ua - o.ua < 4.5 && Math.abs((ua - o.ua) - (o.ru - ru)) < 1e-3, `${f} : transfert ${(ua - o.ua).toFixed(3)}`);
        assert.ok(Math.abs(autres - o.autres) < 1e-3, `${f} : autres pays`);
    }
});
test('continents.json : la presqu’île est du côté de l’Europe (avec l’Ukraine), sans trait', () => {
    const m = load('geo/continents.json');
    assert.equal(m.Z.length, 7);
    assert.deepEqual(at(m, SIMF), ['EU']); assert.deepEqual(at(m, TAMAN), ['AS']);
    noBorder(m, 'EU', 'continents'); sound(m, 'continents');
});
test('régions par pays : UA-43 et UA-40 dans le fichier de l’Ukraine, plus dans celui de la Russie (et ses grandes régions)', () => {
    const ru = load('geo/pays/adm1-RU.json.gz'), ua = load('geo/pays/adm1-UA.json.gz'), reg = load('geo/pays/reg-RU.json.gz');
    assert.deepEqual(at(ua, SIMF), ['UA-43']); assert.deepEqual(at(ua, SEV), ['UA-40']);
    for (const m of [ru, reg]) { assert.deepEqual(at(m, SIMF), []); assert.deepEqual(at(m, SEV), []); }
    assert.equal(at(ru, TAMAN).length, 1); assert.equal(at(reg, TAMAN).length, 1);
    sound(reg, 'reg-RU');
    const idx = read('geo/pays/index.json').countries, c = code => idx.find(x => x.c === code);
    assert.equal(c('UA').k, ua.Z.length); assert.equal(c('RU').k, ru.Z.length);
    assert.ok(c('UA').v[1] <= 44.45, 'le cadrage de l’Ukraine descend jusqu’au sud de la Crimée');
    assert.ok(ua.d.bbox[1] <= 44.45);
});
test('carte hors ligne (ne-monde-50m) et carte du droit de vote (world-110m)', () => {
    const ne = read('ne-monde-50m.json.gz').countries;
    const holds = (n, [x, y]) => ne.find(c => c.n === n).r.some(r => inRing([x * 100, y * 100], Array.from({length: r.length / 2}, (_, i) => [r[2 * i], r[2 * i + 1]])));
    assert.ok(holds('Ukraine', SIMF) && !holds('Russia', SIMF) && holds('Russia', TAMAN));
    // la même projection que scripts/build-world-map.js
    const ne1 = (lon, lat) => { const l = lon * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2; return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; };
    const mx = ne1(180, 0)[0], my = ne1(0, 84)[1], k = 1000 / (2 * mx), xy = ([a, b]) => { const [x, y] = ne1(a, b); return [(x + mx) * k, (my - y) * k]; };
    const w = read('world-110m.json').countries;
    const has = (id, pt) => w.find(c => c.id === id).d.match(/M[^M]+/g).some(s => inRing(xy(pt), [...s.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(q => [+q[1], +q[2]])));
    assert.ok(has('804', SIMF) && !has('643', SIMF) && has('643', TAMAN));
});
test('le moteur de cartes de l’app : un lieu à Simferopol tombe en Ukraine, la nouvelle version des fichiers est demandée', async () => {
    const urls = [];
    const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream,
        fetch: async u => { urls.push(String(u)); const b = fs.readFileSync(path.join(root, String(u).split('?')[0])); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)}; }};
    vm.createContext(sb);
    for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js']) vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, {filename: f});
    const DC = sb.window.LCNDA_EXT.diagramCartes;
    for (const id of ['monde-110m', 'monde-50m']) {
        const g = await DC.load(id);
        assert.equal(DC.zoneAt(g, SIMF[0], SIMF[1])?.id, 'UA', id);
    }
    assert.ok(urls.every(u => /\?v=3$/.test(u)), urls.join(' '));
});
test('plus aucun lecteur ne demande l’ancien fichier gardé par le navigateur', () => {
    for (const f of ['heritage-enquete-photo-maisons.js', 'heritage-mini-carte.js', 'noms-lieux-monde.js', 'heritage-guerres-temps.js', 'heritage-voters.js']) {
        const s = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
        assert.ok(!/(monde-(110|50)m|world-110m)\.json['`]/.test(s.replace(/^\s*\*.*$/gm, '')), f);
    }
    assert.ok(fs.readFileSync(path.join(root, 'lib/offline_map.php'), 'utf8').includes("offline-tiles/w2-"), 'les tuiles hors ligne sont redessinées');
});
test('crédit, sommaire des données à jour, script « déjà fait » quand on le relance', () => {
    assert.ok(fs.readFileSync(path.join(data, 'geo/LICENCES.txt'), 'utf8').includes('Fond Natural Earth, retouché : la Crimée est dessinée avec l\'Ukraine (frontières reconnues par l\'ONU).'));
    const man = fs.readFileSync(path.join(data, 'manifest.json'), 'utf8'); JSON.parse(man);
    for (const f of ['geo/monde-110m.json', 'geo/monde-50m.json', 'geo/continents.json', 'geo/pays/adm1-RU.json.gz', 'geo/pays/adm1-UA.json.gz', 'geo/pays/reg-RU.json.gz', 'geo/pays/index.json', 'ne-monde-50m.json.gz', 'world-110m.json']) {
        const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(data, f))).digest('hex');
        assert.ok(man.includes(sha), `manifest.json : ${f}`);
    }
    const r = spawnSync('python3', [path.join(root, 'scripts/crimee-ukraine.py')], {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    assert.equal((r.stdout.match(/déjà fait/g) || []).length, 7, r.stdout);
});

(async () => {
    for (const [n, f] of tests) { try { await f(); console.log('  ✓ ' + n); } catch (e) { failed++; console.log('  ✗ ' + n + ' — ' + String(e.message).split('\n')[0].slice(0, 120)); } }
    console.log(`${tests.length - failed}/${tests.length}`);
    process.exitCode = failed ? 1 : 0;
})();
