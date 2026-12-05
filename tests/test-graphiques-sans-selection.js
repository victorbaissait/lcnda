'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Graphiques ouvert sur un écran « lent » ou sans personne choisie : jamais la page « ERREUR ».
 *     node tests/test-graphiques-sans-selection.js
 * Un vrai « php -S » sur une base neuve, puis un navigateur (Playwright ; sinon sauté), avec des réponses du serveur
 * ralenties (comme une grosse base) :
 *  1. « Mes graphiques » (cw_…) : la page se dessine, PUIS ses chiffres arrivent (loadData). L'attente commune de
 *     renderGraph (250 ms) remplaçait la page déjà dessinée par le sablier, et la suite écrivait dans `.card-grid` disparue :
 *     « ERREUR — Cannot set properties of null (setting 'innerHTML') » ;
 *  2. le sablier (ascendants / descendants) sans personne, ou avec une personne qui n'existe plus : un écran calme,
 *     pas « Cannot read properties of null (reading 'person') » ;
 *  3. l'attente commune s'affiche toujours quand rien n'est encore dessiné.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-graph-sel-'));
const dir = path.join(tmp, 'a');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
{
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Joseph','Martin','male')");
$p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Marie','Durand','female')"); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

(async () => {
    let failed = 0;
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, test sauté'); process.exit(0); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const post = async (action, body) => (await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) })).json();
    // un de « Mes graphiques » qui lit les chiffres de l'app (graph_stats) : sa page se dessine avant ses chiffres
    await post('graphs_write', { op: 'import', defs: [{ id: 'cw_lent00001', name: 'Noms de famille (lent)', icon: '📈', kind: 'appstat', statType: 'surnames', inStats: true, width: '12', style: 'columns' }] });

    const browser = await pw.chromium.launch();
    const SLOW = /[?&]action=(graph_stats|tree)\b/;
    const fresh = async () => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
        const p = await ctx.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        // comme une grosse base : ces réponses arrivent bien après l'attente commune (250 ms)
        await p.route(/api\.php/, async r => { if (SLOW.test(r.request().url())) await new Promise(x => setTimeout(x, 900)); r.continue(); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph && window.LCNDA_EXT?.renderCustomStat, null, { timeout: 20000 });
        return { ctx, p, errors };
    };
    const openGraph = (p, extra) => p.evaluate(async extra => {
        const A = window.LCNDA_APP; Object.assign(A.state, { graphTab: 'types' }, extra);
        await A.setModule('graphiques');
    }, extra);
    const wsText = p => p.evaluate(() => document.getElementById('workspace').innerText.replace(/\s+/g, ' ').trim());
    const noError = async (p, errors) => {
        const txt = await wsText(p);
        assert.doesNotMatch(txt, /^ERREUR|Cannot (set|read) properties/, 'la page « ERREUR » : ' + txt.slice(0, 160));
        assert.deepEqual(errors, [], 'aucune erreur JavaScript');
        return txt;
    };

    await t('« Mes graphiques » lent : la page reste, ses chiffres arrivent (pas « setting innerHTML »)', async () => {
        const { ctx, p, errors } = await fresh();
        await openGraph(p, { graphMode: 'stats', graphStatsType: 'cw_lent00001' });
        await p.waitForTimeout(300);
        const txt = await noError(p, errors);
        assert.match(txt, /Noms de famille \(lent\)/, 'le titre du graphique');
        assert.ok(await p.$('#workspace .card-grid .card'), 'la carte du résultat est dessinée');
        assert.equal(await p.$('#workspace .loading-screen, #workspace .ui-spinner, #workspace [role="progressbar"]'), null, 'pas resté sur l’attente');
        await ctx.close();
    });

    for (const [label, pid] of [['sans personne', 0], ['personne disparue', 99999], ['personne inconnue (null)', null]]) {
        await t(`sablier ${label} : un écran calme, pas « reading 'person' »`, async () => {
            const { ctx, p, errors } = await fresh();
            await openGraph(p, { graphMode: 'hourglass', currentPersonId: pid });
            await p.waitForTimeout(300);
            const txt = await noError(p, errors);
            assert.ok(await p.$('#workspace .graph-layout .hourglass-grid'), 'le sablier et sa barre d’outils sont dessinés');
            assert.match(txt, /Aucune relation disponible/, 'chaque moitié dit qu’il n’y a rien à montrer');
            await ctx.close();
        });
    }

    await t('sablier avec une personne : toujours dessiné', async () => {
        const { ctx, p, errors } = await fresh();
        await openGraph(p, { graphMode: 'hourglass', currentPersonId: 1 });
        await noError(p, errors);
        assert.ok(await p.$('#workspace .hourglass-grid [data-tree-person="1"]'), 'Joseph au centre');
        await ctx.close();
    });

    await t('rien encore dessiné : l’attente commune s’affiche', async () => {
        const { ctx, p, errors } = await fresh();
        const run = openGraph(p, { graphMode: 'ancestors', currentPersonId: 1 });
        await p.waitForTimeout(550);
        const spinning = await p.evaluate(() => !document.querySelector('#workspace .graph-layout') && /Chargement du graphique/.test(document.getElementById('workspace').innerText));
        assert.ok(spinning, 'le sablier « Chargement du graphique… » pendant l’attente');
        await run;
        await noError(p, errors);
        assert.ok(await p.$('#workspace .tree-stage [data-tree-person="1"]'), 'puis l’arbre');
        await ctx.close();
    });

    await browser.close();
    proc.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
