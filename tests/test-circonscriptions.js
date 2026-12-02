'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗳 Circonscriptions législatives et anciens découpages de la France (niveaux de la carte « France » des diagrammes
 * « Cartes » : assets/data/geo/fr-circo-*.json.gz, fr-cantons-2014, fr-arrondissements-2014, fr-regions-2015, fr-1789-* ;
 * scripts/build-geo-decoupages.js ; assets/js/heritage-diagram-cartes.js) :
 *     node tests/test-circonscriptions.js        (CIRC_SHOTS=dossier pour enregistrer des captures)
 * 1. Sans navigateur : les fichiers se lisent (légers, compressés, crédités dans LICENCES.txt) ; nombres de zones (577
 *    circonscriptions depuis 2012 : 559 tracées, 18 sans tracé et dites dans le fichier ; 1988–2007 : 571 tracées dont
 *    les communes partagées) ; des points connus tombent dans la bonne zone (Tulle, Brive, Ussel, Paris, Rennes, outre-mer,
 *    1789…) ; ni trous ni chevauchements (au-delà d'une petite marge) sur la Corrèze et l'Ille-et-Vilaine ; « automatique
 *    selon la date » ; la case « Niveau de détail » rangée en groupes ; chaque niveau se dessine (source rappelée).
 * 2. Navigateur (Playwright, sinon partie sautée) : carte colorée par circonscriptions à 1440 px, 390 px et en sombre,
 *    sans erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0;
const steps = [];
const step = (name, fn) => steps.push([name, fn]);
const shots = process.env.CIRC_SHOTS || '';

const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sandbox = { window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } };
vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sandbox, { filename: f });
const R = sandbox.window.LCNDA_EXT.diagramRender, DC = sandbox.window.LCNDA_EXT.diagramCartes;

// [fond, niveau, zones au moins, au plus]
const FILES = [['fr-circo-2012', 'circo', 559, 559], ['fr-circo-1988', 'circo88', 600, 620], ['fr-cantons-2014', 'can14', 3700, 3900], ['fr-arrondissements-2014', 'arr14', 330, 345],
    ['fr-regions-2015', 'reg15', 27, 27], ['fr-1789-generalites', 'g1789', 30, 36], ['fr-1789-provinces', 'p1789', 38, 45], ['fr-1789-dioceses', 'd1789', 135, 150], ['fr-1789-bailliages', 'b1789', 400, 440]];
const raw = id => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(appRoot, 'assets/data/geo', id + '.json.gz'))).toString('utf8'));
const at = (b, lon, lat) => DC.zoneOfPlace(b, { lon, lat, name: '', country: '' });

step('les fichiers : compressés, légers (< 1,5 Mo), crédités (source, licence, date), niveaux dans la carte « France »', async () => {
    const lic = fs.readFileSync(path.join(appRoot, 'assets/data/geo/LICENCES.txt'), 'utf8');
    for (const [id, lv, min, max] of FILES) {
        const f = path.join(appRoot, 'assets/data/geo', id + '.json.gz'), size = fs.statSync(f).size;
        assert.ok(size < 1.5e6, `${id} : ${size} octets`); assert.equal(fs.readFileSync(f)[0], 0x1f, `${id} compressé`);
        assert.ok(lic.includes(id + '.json.gz'), `${id} dans LICENCES.txt`);
        assert.ok(DC.MAPS.fr.levels.some(l => l[0] === lv && l[1] === id), `niveau ${lv}`);
        const b = await DC.load(id); assert.ok(b.zones.length >= min && b.zones.length <= max, `${id} : ${b.zones.length} zones`);
        assert.match(b.attr, /^Fond : /); assert.ok(Array.isArray(b.period), `${id} : période`);
    }
    for (const w of ['Licence Ouverte', 'data.gouv.fr', 'Ministère de l’Intérieur', 'Desbœufs', 'Atlas d’Ancien Régime', 'CC BY-SA 4.0', 'COG 2014', '1958', 'Districts']) assert.ok(lic.includes(w), `LICENCES.txt : ${w}`);
});

step('circonscriptions depuis 2012 : 577 (559 tracées, 18 sans tracé dites dans le fichier), codes « 19-01 », noms, départements', async () => {
    const b = DC.loaded('fr-circo-2012'), r = raw('fr-circo-2012');
    assert.equal(b.zones.length + r.missing.etranger + r.missing.com.length, 577);
    assert.equal(new Set(b.zones.map(z => z.id)).size, 559, 'codes uniques');
    const z = b.zones.find(x => x.id === '19-01'); assert.equal(z.name, '1re circonscription de la Corrèze'); assert.equal(z.parent, '19');
    assert.equal(b.zones.find(x => x.id === '59-21').name, '21e circonscription du Nord');
    assert.equal(b.zones.find(x => x.id === '01-01').name, '1re circonscription de l\'Ain');
    assert.equal(b.zones.find(x => x.id === '13-16').name, '16e circonscription des Bouches-du-Rhône');
    assert.equal(b.zones.filter(x => x.parent === '75').length, 18); assert.equal(b.zones.filter(x => x.parent === '974').length, 7);
    assert.ok(b.zones.filter(x => x.outre).length === 20, 'outre-mer en encarts : 19 + Saint-Pierre-et-Miquelon');
    for (const q of ['19-01', '1901', 'Corrèze 1', '1re circonscription de la Corrèze']) assert.equal(DC.matchZone(b, q), z, q);
});

step('circonscriptions 1988–2007 : 571 tracées (555 + 16 d’outre-mer), communes partagées nommées, codes en autres noms', async () => {
    const b = DC.loaded('fr-circo-1988'), own = new Set(b.zones.filter(z => z.id).map(z => z.id)), all = new Set(own);
    b.zones.filter(z => !z.id).forEach(z => z.alt.filter(a => /^\w{2,3}-\d\d$/.test(a)).forEach(a => all.add(a)));
    assert.equal(all.size, 571, `${all.size} circonscriptions`); assert.equal([...all].filter(c => !/^97/.test(c)).length, 555);
    assert.equal(b.zones.filter(z => z.parent === '19' && z.id).length, 3, 'Corrèze : 3 circonscriptions avant 2012 (2 depuis)');
    const paris = b.zones.find(z => z.name.startsWith('Paris :')); assert.ok(paris, 'Paris partagée'); assert.equal(paris.name, 'Paris : 1re à 21e circonscriptions');
    assert.equal(DC.matchZone(b, '75-07'), paris, '« 75-07 » → la zone de Paris (pas de tracé plus fin)');
    assert.ok(b.zones.filter(z => !z.id).length >= 80, 'communes partagées');
});

step('des points connus tombent dans la bonne circonscription (point dans le polygone), pour chaque découpage', async () => {
    const c12 = DC.loaded('fr-circo-2012'), c88 = DC.loaded('fr-circo-1988');
    const P = { Tulle: [1.7703, 45.2669], Brive: [1.5321, 45.1589], Ussel: [2.3103, 45.5481], 'Tour Eiffel': [2.2945, 48.8584], 'Hôtel de Ville': [2.3522, 48.8566], Montmartre: [2.3431, 48.8867],
        Nation: [2.3958, 48.8483], Rennes: [-1.6794, 48.1147], 'Vitré': [-1.2094, 48.1236], 'Pointe-à-Pitre': [-61.5331, 16.2411], 'Saint-Denis (Réunion)': [55.4481, -20.8823], Ajaccio: [8.7369, 41.9192] };
    // depuis 2012 : d'après les contours de data.gouv.fr (avant simplification)
    const E12 = { Tulle: '19-01', Brive: '19-02', Ussel: '19-01', 'Tour Eiffel': '75-02', 'Hôtel de Ville': '75-07', Montmartre: '75-18', Nation: '75-08', Rennes: '35-08', 'Vitré': '35-05', 'Pointe-à-Pitre': '971-01', 'Saint-Denis (Réunion)': '974-01', Ajaccio: '2A-01' };
    for (const [k, [lon, lat]] of Object.entries(P)) assert.equal(at(c12, lon, lat)?.id, E12[k], `2012 : ${k}`);
    // 1988–2007 : d'après les bureaux de vote de 2007 ; une grande ville partagée → sa zone (Paris, Rennes, Ajaccio)
    const E88 = { Tulle: '19-01', Brive: '19-02', Ussel: '19-03', 'Vitré': '35-05', 'Pointe-à-Pitre': '971-01', 'Saint-Denis (Réunion)': '974-01' };
    for (const [k, id] of Object.entries(E88)) assert.equal(at(c88, ...P[k])?.id, id, `1988 : ${k}`);
    for (const [k, nm] of [['Tour Eiffel', 'Paris : 1re à 21e circonscriptions'], ['Rennes', 'Rennes : 1re à 3e et 5e circonscriptions'], ['Ajaccio', 'Ajaccio : 1re, 2e circonscriptions']]) assert.equal(at(c88, ...P[k])?.name, nm, `1988 : ${k}`);
    // anciens découpages
    const T = { 'fr-regions-2015': [[1.7703, 45.2669, 'Limousin'], [-1.6794, 48.1147, 'Bretagne'], [5.0415, 47.3220, 'Bourgogne'], [55.4481, -20.8823, 'La Réunion']],
        'fr-cantons-2014': [[2.3103, 45.5481, 'Ussel (plusieurs cantons)'], [2.1453, 45.5361, 'Canton de Meymac'], [2.0490, 45.4064, 'Canton d\'Égletons'], [0.1079, 49.4944, 'Le Havre (plusieurs cantons)'], [1.4106, 49.2405, 'Canton des Andelys']],
        'fr-arrondissements-2014': [[1.5321, 45.1589, 'Arrondissement de Brive-la-Gaillarde'], [1.7703, 45.2669, 'Arrondissement de Tulle']],
        'fr-1789-generalites': [[1.7703, 45.2669, 'Généralité de Limoges'], [-1.6794, 48.1147, 'Généralité de Rennes']], 'fr-1789-provinces': [[-1.6794, 48.1147, 'Bretagne'], [1.7703, 45.2669, 'Limousin']],
        'fr-1789-dioceses': [[1.7703, 45.2669, 'Diocèse de Tulle']] };
    for (const [id, list] of Object.entries(T)) for (const [lon, lat, ...names] of list) { const z = at(DC.loaded(id), lon, lat); assert.ok(z && names.includes(z.name), `${id} (${lon}, ${lat}) : ${z?.name}`); }
    assert.equal(at(DC.loaded('fr-1789-provinces'), 6.8696, 45.9237), null, 'Chamonix : la Savoie n’était pas au royaume en 1789');
});

step('ni trous ni chevauchements (marge : tracés simplifiés) : Corrèze, Ille-et-Vilaine, Paris', async () => {
    const dep = await DC.load('fr-departements');
    for (const id of ['fr-circo-2012', 'fr-circo-1988', 'fr-cantons-2014']) for (const d of ['19', '35', '75']) {
        const b = DC.loaded(id), D = dep.zones.find(z => z.id === d), zs = b.zones.filter(z => z.parent === d), bb = D.bbox;
        let inside = 0, gap = 0, over = 0;
        for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) { const x = bb[0] + (bb[2] - bb[0]) * (i + .5) / 60, y = bb[1] + (bb[3] - bb[1]) * (j + .5) / 60; if (!DC.inZone(D, x, y)) continue; inside++;
            const n = zs.filter(z => DC.inZone(z, x, y)).length; if (n === 0) gap++; else if (n > 1) over++; }
        assert.ok(inside > 300, `${id} ${d}`); assert.ok(over === 0, `${id} ${d} : ${over} points dans deux zones`); assert.ok(gap / inside < (d === '75' ? .08 : .03), `${id} ${d} : ${gap} / ${inside} points sans zone`); // Paris : petit, son bord simplifié pèse plus
    }
});

step('« automatique selon la date » : le découpage de l’année choisie, sinon de la fin de la période des chiffres', async () => {
    const lv = o => DC.levelOf({ map: 'fr', ...o })[1];
    assert.equal(lv({ level: 'circoA', decoupageYear: 1995 }), 'fr-circo-1988'); assert.equal(lv({ level: 'circoA', decoupageYear: 2012 }), 'fr-circo-2012');
    assert.equal(lv({ level: 'circoA', autoYear: 2007 }), 'fr-circo-1988'); assert.equal(lv({ level: 'circoA' }), 'fr-circo-2012');
    assert.equal(lv({ level: 'regA', decoupageYear: 2015 }), 'fr-regions-2015'); assert.equal(lv({ level: 'regA', decoupageYear: 2016 }), 'fr-regions');
    assert.equal(lv({ level: 'circoA', decoupageYear: '' }), 'fr-circo-2012');
});

step('la case « Niveau de détail » : groupes « Aujourd’hui », « Selon la date », « Anciens découpages » ; réglage de l’année', () => {
    const opts = R.KINDS.choropleth.options, L = opts.find(o => o.k === 'level' && o.choices.some(c => c[0] === 'circo'));
    assert.equal(typeof L.groups, 'function'); const G = L.groups({ o: { map: 'fr' } });
    assert.equal(JSON.stringify(G.map(g => g[0])), JSON.stringify(['Aujourd’hui', 'Selon la date', 'Anciens découpages']));
    assert.ok(G[0][1].some(c => c[0] === 'circo') && G[1][1].some(c => c[0] === 'circoA') && G[2][1].some(c => c[0] === 'circo88') && G[2][1].some(c => c[0] === 'b1789'));
    const filtered = { ...L, choices: L.choices.filter(c => c[0] !== 'com') }; assert.ok(!filtered.groups({}).flatMap(g => g[1]).some(c => c[0] === 'com'), 'les choix filtrés par une sorte restent filtrés');
    const y = opts.find(o => o.k === 'decoupageYear'); assert.ok(y && y.when({ o: { map: 'fr', level: 'circoA' } }) && !y.when({ o: { map: 'fr', level: 'circo' } }));
});

step('chaque niveau se dessine (carte colorée, 900 et 390 px), lignes rattachées, source rappelée, encarts d’outre-mer regroupés', async () => {
    const rows = [{ label: '1re circonscription de la Corrèze', s0: 5 }, { label: '19-02', s0: 3 }, { label: 'Paris', s0: 7 }, { label: '974-01', s0: 2 }, { label: '<img src=x onerror=alert(1)>', s0: 1 }];
    for (const [id, level] of FILES.map(f => [f[0], f[1]]).concat([['', 'circoA'], ['', 'regA']])) for (const W of [900, 390]) {
        const spec = await R.KINDS.choropleth.resolve({ kind: 'choropleth', o: { map: 'fr', level, labels: 'both' }, series: [{ name: 'N' }], rows });
        const s = R.svg(spec, W); assert.doesNotMatch(s, /NaN|Infinity|Dessin impossible|data-geo-wait|<img/, `${level} ${W}`); assert.match(s, /Fond : /, level);
    }
    const s = R.svg(await R.KINDS.choropleth.resolve({ kind: 'choropleth', o: { map: 'fr', level: 'circo' }, series: [{ name: 'N' }], rows }), 900);
    assert.match(s, /<title>1re circonscription de la Corrèze \(19-01\) : 5/); assert.match(s, /<title>2e circonscription de la Corrèze \(19-02\) : 3/);
    assert.match(s, /Fond : data\.gouv\.fr, Ministère de l’Intérieur \(Licence Ouverte\)/);
    assert.equal((s.match(/>La Réunion<\/text>/g) || []).length, 1, 'un seul encart pour les 7 circonscriptions de La Réunion');
    const s88 = R.svg(await R.KINDS.choropleth.resolve({ kind: 'choropleth', o: { map: 'fr', level: 'circo88' }, series: [{ name: 'N' }], rows }), 900);
    assert.match(s88, /<title>Paris : 1re à 21e circonscriptions : 7/); assert.match(s88, /législatives 2007/);
    const t0 = performance.now(); R.svg(await R.KINDS.choropleth.resolve({ kind: 'choropleth', o: { map: 'fr', level: 'can14' }, series: [{ name: 'N' }], rows }), 900); assert.ok(performance.now() - t0 < 1500, 'cantons : dessin rapide');
});

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-circo-'));
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const SEED = String.raw`<?php
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
echo 'ok';`;

(async () => {
    for (const [name, fn] of steps) { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const seedFile = path.join(tmp, 'seed.php'); fs.writeFileSync(seedFile, SEED);
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), seedFile], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) });
    if (r.status !== 0 || !/ok/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    try {
        for (const [label, opts] of [['clair, 1440 px', { viewport: { width: 1440, height: 900 } }], ['sombre, 390 px', { viewport: { width: 390, height: 844 }, colorScheme: 'dark' }], ['sombre, 1440 px', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.diagramCartes, null, { timeout: 20000 });
            await t(`carte colorée par circonscriptions, avant et depuis 2012, et anciens découpages (${label})`, async () => {
                const out = await p.evaluate(async W => { const R = window.LCNDA_EXT.diagramRender, res = [];
                    const box = document.createElement('div'); box.id = 'circ-test'; box.style.cssText = `width:${W}px;background:var(--bg, #fff)`; document.body.prepend(box);
                    for (const level of ['circo', 'circo88', 'circoA', 'can14', 'b1789']) {
                        const spec = await R.KINDS.choropleth.resolve({ kind: 'choropleth', o: { map: 'fr', level, title: 'Circonscriptions' }, series: [{ name: 'Naissances' }], rows: [{ label: '19-01', s0: 4 }, { label: '19-02', s0: 2 }, { label: 'Paris', s0: 9 }] });
                        const svg = R.svg(spec, Math.min(W - 32, 900)); box.innerHTML = svg;
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) res.push(level + ' : XML');
                        if (!/Fond : /.test(svg) || /NaN|data-geo-wait/.test(svg)) res.push(level + ' : dessin');
                    }
                    return res; }, opts.viewport.width);
                assert.deepEqual(out, []);
                if (shots) { fs.mkdirSync(shots, { recursive: true }); await (await p.$('#circ-test')).screenshot({ path: path.join(shots, `circo-${opts.viewport.width}${opts.colorScheme ? '-sombre' : ''}.png`) }); }
                assert.deepEqual(errors, []);
            });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
