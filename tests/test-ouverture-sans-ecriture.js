'use strict';
/**
 * 📖 Ouvrir l'app n'écrit rien dans la base : les lectures (GET) ne créent aucune table, aucun index, aucune colonne, et ne
 * changent aucune ligne. Les tables « créées à la demande » le sont par les écritures (POST) ; une lecture qui ne les trouve
 * pas répond « vide » (lib/bootstrap.php db_table_exists).       node tests/test-ouverture-sans-ecriture.js
 *
 *  1. serveur (php -S + router.php), sans navigateur : les lectures qui créaient des tables à l'ouverture (Mes listes, Mes trésors,
 *     diagrammes, pistes, arbres en ligne, veille des décès, ma semaine (ADN), cotes, fiche d'une personne, dépenses et pâtures
 *     des animaux, site familial, territoires, enquête photo, successoral) → réponse vide normale, base identique octet pour octet ;
 *  2. navigateur (Playwright ; sinon sauté), Internet coupé, sur une base neuve puis sur la base d'exemple : l'app s'ouvre, le tableau
 *     de bord se remplit ; les écritures (POST) de l'ouverture sont interceptées (comptées, pas envoyées) : seules les lectures
 *     touchent la base, et ni sqlite_master ni le fichier (base + journal WAL) ne changent ; aucune erreur JavaScript.
 *  3. une écriture crée toujours sa table : un territoire enregistré se relit.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]) || 'php';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e.stack || e).split('\n').slice(0, 8).join('\n    ')); } };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const request = (url, { method = 'GET', headers = {}, body = null } = {}) => new Promise((res, rej) => {
    const r = http.request(url, { method, headers }, x => { const c = []; x.on('data', d => c.push(d)); x.on('end', () => res({ status: x.statusCode, headers: x.headers, body: Buffer.concat(c).toString() })); });
    r.on('error', rej); if (body) r.write(body); r.end();
});
const envFor = dir => ({ ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4',
    http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', no_proxy: '', NO_PROXY: '' });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-ouverture-'));
const procs = [];
const stopAll = () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM'); } catch (_) { try { p.kill(); } catch (__) { /* déjà arrêté */ } } } procs.length = 0; };
process.on('exit', () => { stopAll(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ } });

/** une base neuve (comme après « Commencer avec une base vide » : une fiche) ou la base d'exemple */
function makeBase(kind) {
    const dir = path.join(tmp, kind);
    if (kind === 'exemple') {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(appRoot, 'scripts', 'exemple-base.php'), dir], { cwd: appRoot, encoding: 'utf8', timeout: 180000 });
        assert.equal(r.status, 0, r.stderr || r.stdout);
    } else {
        fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/bootstrap.php'; init_empty_database(); db()->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jeanne','Essai','female')"); echo 'ok';`], { cwd: appRoot, env: envFor(dir), encoding: 'utf8' });
        assert.equal(r.stdout.trim().slice(-2), 'ok', r.stderr || r.stdout);
    }
    return dir;
}
/** la structure (sqlite_master), lue sans rien écrire */
function schema(dir) {
    const r = spawnSync(phpPath, ['-r', `$p=new PDO('sqlite:file:'.getenv('DB').'?mode=ro',null,null,[PDO::SQLITE_ATTR_OPEN_FLAGS=>PDO::SQLITE_OPEN_READONLY]); echo json_encode($p->query("SELECT type||' '||name||' '||md5x FROM (SELECT type,name,COALESCE(sql,'') AS md5x FROM sqlite_master) ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN));`],
        { env: { ...process.env, DB: path.join(dir, 'genealogy.sqlite') }, encoding: 'utf8' });
    return JSON.parse(r.stdout);
}
/** l'empreinte du fichier : base + journal WAL (une écriture y laisse forcément sa trace) */
function stamp(dir) {
    const h = crypto.createHash('sha256');
    for (const f of ['genealogy.sqlite', 'genealogy.sqlite-wal']) { const p = path.join(dir, f); h.update(f + ':'); if (fs.existsSync(p)) h.update(fs.readFileSync(p)); }
    return h.digest('hex');
}
const tablesOf = list => list.filter(x => x.startsWith('table ')).map(x => x.split(' ')[1]);
const created = (before, after) => after.filter(x => !before.includes(x)).map(x => x.split(' ').slice(0, 2).join(' '));

async function server(dir) {
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore', detached: true });
    procs.push(proc);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 200; i++) { try { await request(base + 'robots.txt'); break; } catch (_) { await sleep(100); } }
    return { base, stop: async () => { try { process.kill(-proc.pid, 'SIGTERM'); } catch (_) { /* déjà arrêté */ } procs.splice(procs.indexOf(proc), 1); await sleep(400); } };
}

// les lectures qui créaient des tables (ou des colonnes, des index) à l'ouverture de l'app, avant
const READS = [
    'ulist_index', 'tresors_mes', 'diagrams', 'pistes_job', 'pistes_count', 'pistes_about', 'pistes_list', 'enligne_status', 'enligne_lines&site=geneanet',
    'vd_list', 'vd_status', 'semaine', 'enquetes_plus&op=cotes_known', 'suivi&op=plus_expenses', 'suivi&op=plus_pastures', 'fc_count',
    'terr_list&full=1', 'terr_get&id=1', 'ep&op=counts', 'successoral&op=p2_settings', 'successoral&op=index', 'custom_blocks_defs',
];

(async () => {
    console.log('Serveur (sans navigateur)');
    for (const kind of ['neuve', 'exemple']) {
        const dir = makeBase(kind);
        fs.cpSync(dir, path.join(tmp, kind + '-nav'), { recursive: true }); // la même base intacte, pour le navigateur (plus bas)
        await t(`base ${kind} : ${READS.length} lectures de l'ouverture + la fiche d'une personne → réponses vides normales, base identique`, async () => {
            const s0 = schema(dir), f0 = stamp(dir);
            const srv = await server(dir);
            const pid = kind === 'exemple' ? 11 : 1;
            const out = {};
            try {
                for (const a of [...READS, `person&id=${pid}`, 'dates_feter&period=today&who=all&kinds=birth%2Cunion%2Cdeath']) {
                    const r = await request(srv.base + 'api.php?action=' + a);
                    assert.equal(r.status, 200, `${a} : ${r.status} ${r.body.slice(0, 300)}`);
                    out[a.split('&')[0] + (a.includes('op=') ? ':' + a.match(/op=(\w+)/)[1] : '')] = JSON.parse(r.body);
                }
            } finally { await srv.stop(); }
            const s1 = schema(dir);
            assert.deepEqual(created(s0, s1), [], 'créé par une lecture');
            assert.deepEqual(s1, s0, 'structure changée par une lecture');
            assert.equal(stamp(dir), f0, 'le fichier de la base a été écrit par une lecture');
            // les réponses : vides, et de la même forme qu'avant
            assert.deepEqual(out.ulist_index, { lists: [] });
            assert.deepEqual(out.tresors_mes, { items: [] });
            assert.ok(Array.isArray(out.diagrams.diagrams));
            assert.deepEqual(out.pistes_job, { job: null });
            assert.equal(out.pistes_count.new, 0); assert.equal(out.pistes_count.job, null);
            assert.equal(out.pistes_list.total, 0); assert.deepEqual(out.pistes_list.rows, []);
            assert.ok(Array.isArray(out.pistes_about.sources) && out.pistes_about.counts.new === 0);
            assert.ok(out.enligne_status.sites && Object.keys(out.enligne_status.sites).length > 0);
            for (const s of Object.values(out.enligne_status.sites)) { assert.equal(s.last_sent_at, null); assert.equal(s.pending, 0); assert.equal(s.reminder_days, 0); }
            assert.deepEqual(out.enligne_lines.items, []);
            assert.deepEqual(out.vd_list.items, []); assert.equal(out.vd_list.pending, 0); assert.equal(out.vd_status.last_run, '');
            assert.ok(Array.isArray(out.semaine.items || out.semaine) || typeof out.semaine === 'object');
            assert.equal(typeof out['enquetes_plus:cotes_known'].known, 'object');
            assert.deepEqual(out['suivi:plus_expenses'].expenses, []);
            assert.deepEqual(out['suivi:plus_pastures'].moves, []); assert.deepEqual(out['suivi:plus_pastures'].transhumances, []);
            assert.deepEqual(out.fc_count, { pending: 0 });
            assert.deepEqual(out.terr_list, { territories: [] }); assert.deepEqual(out.terr_get, { territory: null });
            assert.deepEqual(out['ep:counts'].counts, []);
            assert.ok(out['successoral:p2_settings'].p2 && out['successoral:p2_settings'].defaults);
            assert.ok(Array.isArray(out['successoral:index'].bases) && out['successoral:index'].bases[0].cases.length === 0);
            assert.ok(Array.isArray(out.custom_blocks_defs.blocks));
            assert.equal(out.person.person.id, pid); assert.ok(Array.isArray(out.person.heritage.acts)); // 📜 « Actes et transcriptions » : vide, sans créer les tables de l'Atelier
        });
        if (kind === 'neuve') await t('base neuve : une écriture crée toujours sa table (un territoire enregistré se relit)', async () => {
            const d2 = path.join(tmp, 'neuve-ecrit'); fs.cpSync(dir, d2, { recursive: true });
            const srv = await server(d2);
            try {
                const jar = []; const boot = await request(srv.base + 'api.php?action=bootstrap');
                for (const c of [].concat(boot.headers['set-cookie'] || [])) jar.push(c.split(';')[0]);
                const csrf = JSON.parse(boot.body).csrf; assert.ok(csrf);
                const body = JSON.stringify({ csrf, territory: { name: 'Mon pays', kind: 'dessin', rings: [[[1.5, 45.1], [1.7, 45.1], [1.7, 45.3], [1.5, 45.1]]] } });
                const w = await request(srv.base + 'api.php?action=terr_save', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Cookie: jar.join('; ') }, body });
                assert.equal(w.status, 200, w.body.slice(0, 300));
                const l = JSON.parse((await request(srv.base + 'api.php?action=terr_list')).body);
                assert.deepEqual(l.territories.map(x => x.name), ['Mon pays']);
            } finally { await srv.stop(); }
            assert.ok(tablesOf(schema(d2)).includes('territories'));
        });
    }

    let chromium = null;
    try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    if (!chromium) { console.log('  (Playwright absent : partie navigateur sautée)'); }
    else {
        console.log('Navigateur');
        const browser = await chromium.launch();
        try {
            for (const kind of ['neuve', 'exemple']) {
                const dir = path.join(tmp, kind + '-nav');
                await t(`base ${kind} : ouvrir l'app (tableau de bord compris) ne crée aucune table et n'écrit rien par les lectures`, async () => {
                    const s0 = schema(dir), f0 = stamp(dir);
                    const srv = await server(dir);
                    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
                    let gets = 0; const posts = []; const errs = []; let outside = 0;
                    try {
                        // Internet coupé (tuiles des cartes comprises : tile.openstreetmap.org…) ; les écritures de l'ouverture (réglages gardés) : comptées, pas envoyées
                        await ctx.route(url => !String(url).startsWith(srv.base), r => { outside++; return r.abort(); });
                        await ctx.route(url => String(url).startsWith(srv.base + 'api.php'), r => {
                            const rq = r.request();
                            if (rq.method() === 'GET' || rq.method() === 'HEAD') { gets++; return r.continue(); }
                            posts.push(rq.url().replace(srv.base, '').slice(0, 80));
                            return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
                        });
                        const page = await ctx.newPage();
                        page.on('pageerror', e => errs.push(e.message));
                        await page.goto(srv.base);
                        await page.waitForFunction(() => !!(window.LCNDA_APP && window.LCNDA_APP.state && window.LCNDA_APP.state.csrf && document.querySelector('#workspace') && document.querySelector('#workspace').children.length), null, { timeout: 90000 });
                        await page.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, { timeout: 60000 }).catch(() => {});
                        await sleep(7000); // le tableau de bord et ses widgets se remplissent
                        const shown = await page.evaluate(() => document.querySelector('#workspace').innerText.length);
                        assert.ok(shown > 50, `écran vide (${shown} caractères)`);
                    } finally { await ctx.close(); await srv.stop(); }
                    console.log(`    (${gets} lectures, ${posts.length} écriture(s) interceptée(s)${posts.length ? ' : ' + posts.join(', ') : ''} ; ${outside} requête(s) hors de l'app bloquée(s))`);
                    assert.ok(gets > 30, `${gets} lectures seulement`);
                    const s1 = schema(dir);
                    assert.deepEqual(created(s0, s1), [], 'créé par les lectures de l’ouverture');
                    assert.deepEqual(s1, s0, 'structure changée par les lectures de l’ouverture');
                    assert.equal(stamp(dir), f0, 'le fichier de la base a été écrit par les lectures de l’ouverture');
                    assert.deepEqual(errs, [], 'erreurs JavaScript');
                });
            }
        } finally { await browser.close(); }
    }
    stopAll();
    console.log(`\n${pass} réussi(s), ${fail} échec(s)`);
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); stopAll(); process.exit(1); });
