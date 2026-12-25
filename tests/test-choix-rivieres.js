'use strict';
/**
 * 🌊 Les rivières du reste du monde (lots 11 et suivants) :
 *     node tests/test-choix-rivieres.js      (SHOTS=dossier pour les captures ; --sans-navigateur)
 * 1. Sans navigateur : codes uniques, noms français, cadres, chaque lot sous la limite, tout code connu de l’app ET d’osm.py,
 *    les pays du monde couverts, le travail GitHub.
 * 2. Navigateur : la liste des pays rangée par continent, la recherche, « Voir lesquels sont prêts » avec un faux sommaire,
 *    « Tout ce continent », un pays pas encore fabriqué sans erreur, rien demandé sans clic, 1440 clair et 390 sombre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.log('✗', name, '—', String(e && e.message || e).split('\n')[0].slice(0, 160)); } };
const SHOTS = process.env.SHOTS || '';
const finish = tmp => { fs.rmSync(tmp, {recursive: true, force: true}); console.log(`${n} réussis, ${failed} échecs`); process.exitCode = failed ? 1 : 0; };

/** les deux fichiers de l’app, hors navigateur : la table des pays et la liste des packs */
function app() {
    const sb = {console, setTimeout, clearTimeout}; sb.window = sb; vm.createContext(sb);
    vm.runInContext(read('assets/js/heritage-diagram-fleuves.js'), sb);
    vm.runInContext(read('assets/js/app-grands-packs.js'), sb);
    return sb.LCNDA_EXT;
}
const py = code => { const r = spawnSync('python3', ['-I', '-c', `import sys,json\nsys.dont_write_bytecode=True\nsys.path.insert(0,${JSON.stringify(path.join(appRoot, 'scripts/fleuves-bassins'))})\nimport osm as O\n${code}`], {encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
const lots = () => read('scripts/fleuves-bassins/lots.txt').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(','));
const GROUPES = {sn: /Sénégal et Gambie/, ht: /Haïti et République dominicaine/, my: /Malaisie, Singapour et Brunei/, il: /Israël et Palestine/, sa: /Golfe/, za: /Afrique du Sud et Lesotho/, gg: /Jersey et Guernesey/, as: /Samoa américaines, Guam et Mariannes/};

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-choix-riv-'));
    await t('🌍 la table des pays : codes uniques, noms français, cadre et poids, groupes nommés clairement', () => {
        const EXT = app(), GP = EXT.grandsPacks, ids = GP.KNOWN.filter(id => /^tl-fleuves_osm_/.test(id));
        assert.ok(ids.length >= 190, `${ids.length} pays`); assert.equal(new Set(ids).size, ids.length);
        const src = read('assets/js/heritage-diagram-fleuves.js'), table = src.slice(src.indexOf('const MONDE = {'), src.indexOf('const INCLUS'));
        const codes = [...table.matchAll(/\b([a-z]{2}): \['/g)].map(m => m[1]); assert.equal(new Set(codes).size, codes.length, 'un code deux fois');
        const noms = new Set();
        for (const id of ids) {
            const cc = id.slice(-2), nom = GP.nameOf(id); assert.ok(GP.ID_RE.test(id), id); assert.ok(GP.approx(id) > 0 && GP.approx(id) <= 50e6, id);
            assert.match(nom, /^🌊 .+ · .{3,} \(OpenStreetMap\)$/, nom); assert.ok(!noms.has(nom), nom); noms.add(nom);
            const m = EXT.fleuvesMonde.neufs[cc]; if (m) { const [o, s, e, no] = m.box; assert.ok(o < e && s < no && o >= -180 && e <= 180 && s >= -90 && no <= 90, cc); assert.ok(EXT.fleuvesMonde.continents[m.cont], cc); }
        }
        for (const [cc, re] of Object.entries(GROUPES)) assert.match(GP.nameOf('tl-fleuves_osm_' + cc), re);
        for (const cc of ['gp', 'mq', 'gf', 're', 'yt', 'nc', 'pf', 'wf']) assert.ok(EXT.fleuvesMonde.neufs[cc], 'outre-mer ' + cc);
        for (const [a, b] of Object.entries(EXT.fleuvesMonde.inclus)) { assert.ok(!ids.includes('tl-fleuves_osm_' + a), a + ' a déjà un pack'); assert.ok(ids.includes('tl-fleuves_osm_' + b), a + ' → ' + b); }
    });
    await t('📋 lots.txt : chaque lot ≤ 6 Go d’extraits (estimations), aucun pays deux fois, les nouveaux tous dans un lot', () => {
        const L = lots(), mo = py('print(json.dumps(O.EXTRAIT_MO))'), tous = L.flat(), EXT = app();
        assert.ok(L.length >= 8, 'des lots'); assert.equal(new Set(tous).size, tous.length, 'un pays deux fois');
        L.forEach((l, i) => { const s = l.reduce((a, cc) => { assert.ok(mo[cc], 'taille inconnue : ' + cc); return a + mo[cc]; }, 0); assert.ok(s <= 7500 && (l.length === 1 || s <= 6000), `lot ${i + 11} : ${s} Mo`); });
        for (const cc of Object.keys(EXT.fleuvesMonde.neufs)) assert.ok(tous.includes(cc), cc + ' absent des lots');
        assert.ok(tous.includes('ca'), 'le Canada refait (Yukon)');
    });
    await t('🐍 osm.py : chaque code de l’app a son extrait, les groupes aussi ; avec un index, le code ISO rattrape un chemin changé', () => {
        const codes = app().grandsPacks.KNOWN.filter(id => /^tl-fleuves_osm_/.test(id)).map(id => id.slice(-2));
        const got = py(`print(json.dumps({c: O.extracts_for(c) for c in ${JSON.stringify(codes)}}))`);
        for (const c of codes) assert.ok(got[c].length, c);
        assert.deepEqual(got.za, ['africa/south-africa', 'africa/lesotho']); assert.deepEqual(got.sn, ['africa/senegal-and-gambia']);
        const inclus = app().fleuvesMonde.inclus, pinc = py('print(json.dumps(O.INCLUDED))');
        assert.deepEqual(pinc, JSON.parse(JSON.stringify(inclus)), 'les deux listes des codes inclus');
        const r = py(`ix={'features':[{'properties':{'id':'cabo','urls':{'pbf':'https://download.geofabrik.de/africa/cabo-verde-latest.osm.pbf'},'iso3166-1:alpha2':['CV']}},{'properties':{'id':'x','urls':{'pbf':'https://download.geofabrik.de/africa/nouveau-latest.osm.pbf'},'iso3166-1:alpha2':['ZZ']}}]}\nprint(json.dumps([O.extracts_for('cv',ix), O.verify(ix,['cv','ne'])]))`);
        assert.deepEqual(r[0], ['africa/cabo-verde']); assert.deepEqual(r[1], [['ne'], ['africa/nouveau']]);
    });
    await t('🌐 les pays du monde de l’app : tous couverts, sauf les petites îles sans extrait ou sans aucun cours d’eau (Nauru)', () => {
        const EXT = app(), ids = new Set(EXT.grandsPacks.KNOWN.filter(id => /^tl-fleuves_osm_/.test(id)).map(id => id.slice(-2)));
        const manque = JSON.parse(read('assets/data/geo/communes-monde.json')).countries.map(c => c.c.toLowerCase()).filter(cc => cc !== 'fr' && !ids.has(cc) && !EXT.fleuvesMonde.inclus[cc]);
        assert.deepEqual(manque.sort(), ['ag', 'bb', 'dm', 'gd', 'kn', 'lc', 'nr', 'tt', 'vc', 'vi'], manque.join(' '));
    });
    await t('⚙️ le travail GitHub : codes inclus sautés, index vérifié, Yukon découpé dans le Canada, renvoi à lots.txt', () => {
        const y = read('.github/workflows/fleuves-bassins.yml');
        for (const re of [/osm-inclus/, /osm-verifie/, /osmium extract .*-141\.1,59\.9,-123\.7,69\.7/, /ca:\$Y "\* \|\| .*ca:\$Y\/yukon "\*/, /"ca:\$Y\/yukon" \] \|\| RESTE/, /scripts\/fleuves-bassins\/lots\.txt/]) assert.match(y, re);
    });

    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!php || !chromium || process.argv.includes('--sans-navigateur')) { console.log('— navigateur sauté'); return finish(tmp); }
    /* le faux sommaire : presque tous les pays, sauf l’Asie (« pas encore fabriqués ») et l’Amérique du Sud (sauf deux) */
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    const EXT = app(), packs = {};
    const pack = cc => zlib.gzipSync(JSON.stringify({v: 1, kind: 'fleuves', scope: 'osm_' + cc, country: cc, built: '2026-12-20', licence: 'ODbL 1.0 (Open Database License)', attribution: '© les contributeurs d’OpenStreetMap', source: 'essai', url: 'https://www.openstreetmap.org/copyright', streams: true, bbox: [-70, 3, -69, 4], basins: {o0: {name: 'Essai', km: 50}}, rows: [['o0', 3, 'Essai', [[-70, 3, -69, 4]], 'r']]}));
    for (const id of EXT.grandsPacks.KNOWN.filter(i => /^tl-fleuves_osm_/.test(i))) {
        const cc = id.slice(-2), k = EXT.fleuvesMonde.contDe(cc);
        if (k === 'as' || (k === 'sa' && !['gf', 'co'].includes(cc))) continue;
        const b = pack(cc); if (k === 'sa') fs.writeFileSync(path.join(gpDir, id + '.json.gz'), b);
        packs[id] = {name: id + '.json.gz', size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), built: '2026-12-20', rows: 1, licence: 'ODbL 1.0', source: 'essai'};
    }
    fs.writeFileSync(path.join(gpDir, 'telech-l-manifest.json'), JSON.stringify({version: '2026-12-20', packs}));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir, LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres')};
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(1,'Jean','MAZAUD','male','deceased',1,0)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (!String(seed.stdout).includes('ok')) { console.log('✗ base d’essai', (seed.stderr || seed.stdout).slice(0, 300)); failed++; return finish(tmp); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch();
    try {
        for (const [tag, opts] of [['390-sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}], ['1440-clair', {viewport: {width: 1440, height: 900}}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], asked = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('request', r => { if (/gp_dl_/.test(r.url())) asked.push(r.url()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base, {waitUntil: 'domcontentloaded'});
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramFleuves && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 60000});
            if (tag.includes('sombre')) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const Q = 'dialog[open] [data-fb-osm-offer]';
            const noSide = async () => { const w = await p.evaluate(q => { const box = document.querySelector(q), r = box.getBoundingClientRect();
                return [document.documentElement.scrollWidth - innerWidth, [...box.querySelectorAll('*')].filter(e => e.getClientRects().length && (e.getBoundingClientRect().right > r.right + 1 || e.getBoundingClientRect().left < r.left - 1)).length]; }, Q); assert.ok(w[0] <= 1 && w[1] === 0, 'ça déborde : ' + w); };
            const ferme = () => p.evaluate(() => document.querySelectorAll('#toast-region > *').forEach(e => e.remove())); // l’avis du bas couvrirait le bouton
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await ferme(); const vp = p.viewportSize(); await p.setViewportSize({width: vp.width, height: 2400}); await p.$eval(Q + ' .fb-osm-more', e => e.scrollIntoView()); await p.screenshot({path: path.join(SHOTS, `${name}-${tag}.png`)}); await p.setViewportSize(vp); } };
            await p.evaluate(() => { const K = window.LCNDA_EXT.diagramRender.KINDS.fleuves, s = {kind: 'fleuves', ...(K.sample ? K.sample() : {})}; s.o = {...(s.o || {}), scale: 'region', pays: ''}; window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Fleuves'}); });
            await p.waitForSelector(Q + ' .fb-osm-more', {timeout: 40000});
            await p.waitForTimeout(1500); // les redessins du départ
            await t(`${tag} : la liste repliée, puis six continents repliés avec leur nombre ; rien demandé à Internet`, async () => {
                // la première fois, tout est replié ; ensuite l’app se souvient de ce qui était ouvert (app-ui.js)
                const ouvert = () => p.$eval(Q + ' .fb-osm-more', e => e.open);
                if (tag === '390-sombre') assert.equal(await ouvert(), false, 'la liste part repliée');
                if (!await ouvert()) await p.click(Q + ' .fb-osm-more > summary');
                const r = await p.$$eval(Q + ' [data-fb-cont]', l => l.map(d => [d.querySelector('summary').textContent, d.open, d.querySelectorAll('li').length, d.querySelector('[data-fb-osm-all]').textContent]));
                assert.equal(r.length, 6, JSON.stringify(r)); assert.ok(r.every(x => (tag !== '390-sombre' || !x[1]) && /\(\d+\)$/.test(x[0]) && x[0].includes(`(${x[2]})`)), JSON.stringify(r));
                assert.ok(r.reduce((a, x) => a + x[2], 0) > 180); assert.ok(r.every(x => /Tout ce continent \(≈ /.test(x[3])), r[0][3]);
                assert.deepEqual(asked, []); await noSide(); await shot('riv-continents');
            });
            await t(`${tag} : un continent ouvert, chaque pays avec son poids ; la recherche trouve « gambie », « qatar », « reunion »`, async () => {
                if (!await p.$eval(Q + ' [data-fb-cont="af"]', e => e.open)) await p.click(Q + ' [data-fb-cont="af"] > summary');
                assert.match(await p.$eval(Q + ' li[data-fb-osm-cc="cm"]', e => e.textContent), /Cameroun.*📦 Installer \(≈ /);
                await noSide(); await shot('riv-afrique');
                const cherche = async q => { await p.fill(Q + ' [data-fb-osm-q]', q); return p.$$eval(Q + ' [data-fb-cont] li', l => l.filter(e => !e.hidden && !e.closest('[data-fb-cont]').hidden).map(e => e.dataset.fbOsmCc)); };
                assert.deepEqual(await cherche('gambie'), ['sn']); assert.deepEqual(await cherche('Qatar'), ['sa']); assert.deepEqual(await cherche('réunion'), ['re']);
                await noSide(); assert.deepEqual(await cherche('zzzz'), []); assert.equal(await p.$eval(Q + ' [data-fb-osm-none]', e => e.hidden), false);
                assert.ok((await cherche('')).length > 180);
            });
            await t(`${tag} : un pays pas encore fabriqué : « n’est pas encore en ligne », aucune erreur, rien d’installé`, async () => {
                if (tag !== '390-sombre') return;
                if (!await p.$eval(Q + ' [data-fb-cont="as"]', e => e.open)) await p.click(Q + ' [data-fb-cont="as"] > summary'); await p.click(Q + ' li[data-fb-osm-cc="kh"] [data-gp-install]');
                await p.waitForFunction(() => /Cambodge.*n’est pas encore en ligne/.test(document.body.textContent), null, {timeout: 20000});
                assert.ok(!/installation n’a pas marché/.test(await p.evaluate(() => document.body.textContent)));
                assert.deepEqual(await p.evaluate(async () => window.LCNDA_EXT.grandsPacks.installed()), []);
            });
            await t(`${tag} : « 🔎 Voir lesquels sont prêts » : les vrais poids, les autres « Pas encore en ligne »`, async () => {
                await ferme();
                await p.click(Q + ' [data-fb-osm-ready]');
                await p.waitForFunction(q => /Pas encore en ligne/.test(document.querySelector(q + ' li[data-fb-osm-cc="kh"]')?.textContent || ''), Q, {timeout: 20000});
                const r = await p.evaluate(q => [document.querySelector(q + ' li[data-fb-osm-cc="cm"]').textContent, document.querySelector(q + ' [data-fb-cont="as"] [data-fb-osm-all]').hidden], Q);
                assert.match(r[0], /Installer/); assert.equal(r[1], true, 'rien de prêt en Asie : pas de « Tout ce continent »');
                await noSide(); await shot('riv-prets');
            });
            await t(`${tag} : « 📦 Tout ce continent » : les deux pays prêts d’Amérique du Sud, et eux seuls`, async () => {
                if (tag !== '390-sombre') return;
                await ferme(); await p.click(Q + ' [data-fb-cont="sa"] > summary'); await p.click(Q + ' [data-fb-cont="sa"] [data-fb-osm-all]');
                for (let i = 0; i < 40; i++) { const got = await p.evaluate(async () => (await window.LCNDA_EXT.grandsPacks.installed()).sort()); if (got.length === 2) break; await p.waitForTimeout(500); }
                assert.deepEqual(await p.evaluate(async () => (await window.LCNDA_EXT.grandsPacks.installed()).sort()), ['tl-fleuves_osm_co', 'tl-fleuves_osm_gf']);
            });
            await t(`${tag} : aucune erreur JavaScript`, () => assert.deepEqual(errors, []));
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); }
    finish(tmp);
})();
