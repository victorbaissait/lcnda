'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧹 Petits restes (harmonisation 32) : node tests/test-petits-restes.js
 * 1. « Mon site web » est le nom de l'outil partout (le nom par défaut d'un nouveau site reste « Mon site » : c'est son titre).
 * 2. 🤔 « Voir aussi » : le calcul de « Montrée aussi dans » (lib/liens_outils.php, lio_hypo_places) repris par lio_hypo_also dans
 *    le bloc « 🎲 Hypothèses en % » (et sa copie des modèles), le tableau « pour / contre », le champ de fiche, l'enquête photo ;
 *    l'endroit où l'on est n'est pas redonné ; rien pour une personne confidentielle ; un GET n'écrit rien.
 * 3. 📊 Graphiques : « Sans le fond (moins d’encre) » dans les exports d'un arbre qui a un fond du catalogue commun.
 * 4. 🖼 Collage : un fond du catalogue commun (LCNDA_FOND_PARTOUT) ; les anciens collages se dessinent comme avant.
 * 5. 🕘 Versions : cocher les cases de comparaison ne compte pas comme une saisie (Échap ferme sans « Fermer sans enregistrer ? »).
 * 1440 px clair et 390 px sombre, rien ne déborde, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0;
const steps = [];
const step = (name, fn) => steps.push([name, fn]);

/* ── 1. Sans navigateur ── */
step('1. « Mon site web » est le nom de l’outil (menu, fenêtre des versions, messages)', () => {
    const sw = read('assets/js/heritage-site-web.js');
    assert.match(sw, /label: 'Mon site web', what: 'site'/);
    assert.match(sw, /tool: 'Mon site web'/);
    assert.ok(!/(?:tool|label): 'Mon site'[,}]/.test(sw), 'plus de « Mon site » comme nom d’outil');
    assert.ok(!/toast\(i18n\('Mon site (?!web)/.test(sw) && !/toast\('Mon site (?!web)/.test(sw));
});
step('2. 🤔 « Voir aussi » : un seul calcul, branché dans les cinq endroits', () => {
    const php = read('lib/liens_outils.php');
    assert.match(php, /function lio_hypo_places\(/);
    assert.match(php, /function lio_hypo\(PDO[\s\S]*?lio_hypo_places\(\$pdo, \$pid/);
    assert.match(php, /function lio_hypo_also\([\s\S]*?lio_hypo_places\(\$pdo, \$pid, \$titles, \$skip, true[,)]/);
    assert.match(php, /'lio_hypo_also' => lio_hypo_also\(\$pdo, \$_GET\)/);
    const hooks = {
        'assets/js/heritage-enquete-blocs2.js': 'hypoAlso?.({investigation_id: inv})',
        'assets/js/heritage-blocs-communs.js': 'hypoAlso?.({investigation_id: inv})',
        'assets/js/heritage-boards-plus-b.js': 'hypoAlso?.({board_id: c.id})',
        'assets/js/heritage-champs-plus-c.js': 'hypoAlso?.({person_id: pid})',
        'assets/js/heritage-enquete-photo-aides.js': 'hypoAlso?.({photo_id: api.inq.id})',
    };
    for (const [f, h] of Object.entries(hooks)) assert.ok(read(f).includes(h), `${f} : ${h}`);
    assert.match(read('assets/js/app-liens-outils.js'), /hypoAlso, fillHypoAlso/);
});
step('3. 📊 « Sans le fond » : la case commune (LCNDA_FOND_PARTOUT.exportCheck) dans les exports d’un arbre', () => {
    const app = read('assets/js/app.js'), gp = read('assets/js/app-graphiques.js');
    assert.match(app, /graphHasFond\(\)&&FP\?\.exportCheck\?\[FP\.exportCheck\(/);
    for (const f of ['printGraphExport(true,{nobg', 'exportGraphImage(\'png\',{...o,nobg', 'exportGraphSvg({...o,nobg']) assert.ok(app.includes(f), f);
    assert.match(gp, /gpNoFondOption\(\)/);
    assert.match(read('assets/js/app-arbre-design.js'), /el\.dataset\.tdFond = /);
});
step('4. 🖼 Collage : le fond du catalogue commun, rien de recréé', () => {
    const c = read('assets/js/heritage-collage.js');
    for (const f of ['FP.open(', 'FP.button(', 'FP.draw(', 'FP.snap(', 'FPc()?.exportCheck']) assert.ok(c.includes(f), f);
});
step('5. 🕘 Versions : les cases « comparer » ne marquent pas la fenêtre comme modifiée', () => {
    assert.match(read('assets/js/app-versions.js'), /<input type="checkbox" data-no-dirty data-vers-check=/);
    assert.match(read('assets/js/app.js'), /addEventListener\('change',event=>\{const d=event\.target\.closest\?\.\('dialog'\);if\(d&&d\.id!=='lightbox'&&d\.dataset\.dirty!=='1'&&!event\.target\.matches\('\[type="file"\]'\)&&!event\.target\.closest\('\[data-no-dirty\]'\)\)/);
});
step('FAQ (français et 7 langues), textes traduits, ?v= dans index.php, code valide', () => {
    const more = read('assets/js/heritage-more.js');
    for (const q of ['Où retrouver les autres endroits qui pèsent des hypothèses pour une personne ?', 'Comment imprimer ou exporter un arbre sans son fond ?', 'Comment mettre un fond (papier, kraft, carreaux…) derrière un collage de photos ?', 'Les tableaux « pour / contre » comptent-ils dans « Montrée aussi dans » et « Voir aussi » ?']) assert.ok(more.includes(q), q);
    for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) assert.equal(read(`assets/i18n/faq/src/${l}/petits-restes.tsv`).trim().split('\n').length, 4, l);
    assert.match(read('assets/i18n/src/petits-restes.tsv'), /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl\nFond du collage ¦ /);
    const idx = read('index.php');
    for (const f of ['app.js', 'app-versions.js', 'app-arbre-design.js', 'app-graphiques.js', 'heritage-collage.js', 'app-liens-outils.js', 'heritage-enquete-blocs2.js', 'heritage-blocs-communs.js', 'heritage-boards-plus-b.js', 'heritage-champs-plus-c.js', 'heritage-enquete-photo-aides.js']) {
        assert.match(idx, new RegExp(`assets/js/${f.replace(/\./g, '\\.')}\\?v=\\d+`), f);
        assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js', f)]).status, 0, f);
    }
    // le code ajouté ici : jamais de boîte du navigateur, jamais « Personne #id »
    for (const f of ['assets/js/app-liens-outils.js', 'assets/js/heritage-collage.js', 'assets/js/app-graphiques.js', 'lib/liens_outils.php']) {
        const src = read(f).replace(/confirmBox\(/g, '');
        assert.ok(!/(?<![.\w])(?:window\.)?(?:confirm|prompt|alert)\(/.test(src), `${f} : pas de boîte du navigateur`);
        assert.ok(!/['"`]Personne #/.test(src), `${f} : jamais « Personne # »`);
    }
});

/* ── 2. Serveur + navigateur ── */
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-petits-restes-'));
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const phpRun = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) });

(async () => {
    for (const [name, fn] of steps) { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } }
    if (!phpPath || !chromium) { console.log('— navigateur : PHP ou Playwright absent, partie sautée'); process.exit(failed ? 1 : 0); }
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const board = JSON.stringify({ items: [{ id: 'f1', type: 'frame', title: '👍 POUR', side: 'pour', x: 0, y: 0, w: 400, h: 400 }, { id: 'f2', type: 'frame', title: '👎 CONTRE', side: 'contre', x: 420, y: 0, w: 400, h: 400 }] });
    const r = phpRun(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','Mazaud','male','deceased'),('Marie','Lacombe','female','deceased')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Paul','Valombre','male','deceased',1)"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/enquetes_plus.php'; enqp_ensure($pdo);
$pdo->exec("INSERT INTO investigations(person_id,title,question,status) VALUES(1,'Les parents de Jean MAZAUD','Qui sont ses parents ?','open'),(3,'Le secret VALOMBRE','?','open')");
$pdo->exec("INSERT INTO investigation_extras(investigation_id,perso) VALUES(1,'{\"bx\":{\"hypo\":[{\"id\":\"h1\",\"t\":\"Pierre DURAND\",\"p\":60}]},\"hypo\":[{\"id\":\"h1\"}]}'),(2,'{\"hypo\":[{\"id\":\"h1\"}]}')");
hypothesis_compare_schema($pdo);
$pdo->exec("INSERT INTO hypotheses(person_id,type,title,status) VALUES(1,'other','Qui est le père de Jean ?','open'),(1,'other','Qui est le père de Jean ?','open'),(3,'other','Le père de Paul','open')");
$pdo->exec("CREATE TABLE IF NOT EXISTS boards (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER, title TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '🧩', color TEXT NOT NULL DEFAULT '#0066cc', owner_type TEXT NOT NULL DEFAULT '', owner_id INTEGER NOT NULL DEFAULT 0, part TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', thumb TEXT NOT NULL DEFAULT '', item_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$s = $pdo->prepare("INSERT INTO boards(title,owner_type,owner_id,data_json) VALUES(?,?,?,?)"); $s->execute(['Pour ou contre DURAND','investigation',1,${JSON.stringify(board)}]);
echo 'ok';`);
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    const hasTable = () => phpRun(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo $p->query("SELECT count(*) FROM sqlite_master WHERE name='tool_links'")->fetchColumn();`).stdout.trim();
    const browser = await chromium.launch();
    try {
        for (const [w, dark] of [[1440, false], [390, true]]) {
            const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
            const p = await ctx.newPage(); const errors = [];
            p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|422|409/.test(m.text())) errors.push(m.text()); });
            await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(1800);
            if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const tag = `${w}${dark ? '-sombre' : ''}`;
            const api = (action, q = {}) => p.evaluate(async ([a, q]) => { try { return await window.LCNDA_APP.api(a, q); } catch (e) { return { __error: e.message || String(e) }; } }, [action, q]);
            const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.dirty = ''; d.close(); }));
            const noOverflow = async what => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(o.sw <= o.iw + 1, `${what} : ${o.sw} > ${o.iw}`); };

            if (!dark) {
                await t(`${tag} 2. lio_hypo_also : les autres endroits, pas celui où l’on est ; rien pour une personne confidentielle ; GET sans écriture`, async () => {
                    const a = await api('lio_hypo_also', { investigation_id: 1 });
                    const k = a.places.map(x => `${x.kind}:${x.id}`);
                    assert.ok(k.includes('hypothesis:1') && k.includes('hypothesis:2') && k.includes('board:1'), k.join(' '));
                    assert.ok(!k.includes('investigation:1'), 'pas l’enquête où l’on est');
                    const b = (await api('lio_hypo_also', { board_id: 1 })).places.map(x => `${x.kind}:${x.id}`);
                    assert.ok(b.includes('investigation:1') && !b.includes('board:1'), b.join(' '));
                    assert.ok((await api('lio_hypo_also', { person_id: 1 })).places.some(x => x.kind === 'investigation'));
                    assert.deepEqual((await api('lio_hypo_also', { investigation_id: 2 })).places, [], 'personne confidentielle : rien');
                    assert.deepEqual((await api('lio_hypo_also', { person_id: 3 })).places, []);
                    assert.deepEqual((await api('lio_hypo_also', {})).places, []);
                    // la fenêtre « Hypothèses à comparer » garde son calcul (même fonction) : l'autre hypothèse, le tableau pour / contre
                    const h = (await api('lio_hypo', { hypothesis_id: 1 })).places.map(x => `${x.kind}:${x.id}`);
                    assert.ok(h.includes('hypothesis:2') && h.includes('investigation:1') && h.includes('board:1') && !h.includes('hypothesis:1'), h.join(' '));
                    // réglage « Compter aussi les tableaux pour / contre » décoché (pour=0) : le tableau à colonnes 👍 / 👎 n'est plus compté (comme avant)
                    assert.ok(!(await api('lio_hypo', { hypothesis_id: 1, pour: 0 })).places.some(x => x.kind === 'board'), 'pour=0 : sans le tableau pour / contre');
                    assert.ok(!(await api('lio_hypo_also', { investigation_id: 1, pour: 0 })).places.some(x => x.kind === 'board'), 'pour=0 : Voir aussi sans le tableau');
                    assert.equal(hasTable(), '0');
                });
            }
            await t(`${tag} 2. « 🤔 Voir aussi » : une ligne de liens ↗ quand il y a quelque chose, rien sinon`, async () => {
                await p.evaluate(() => { const s = document.createElement('section'); s.id = 'pr-t'; s.style.cssText = 'padding:0 16px';
                    s.innerHTML = (window.LCNDA_EXT.liensOutils.hypoAlso({investigation_id: 1}) || '') + `<div id="pr-none">${window.LCNDA_EXT.liensOutils.hypoAlso({investigation_id: 2}) || ''}</div>`;
                    document.getElementById('workspace').prepend(s); });
                await p.waitForSelector('#pr-t .lio-also .lio-go', { timeout: 10000 });
                const o = await p.evaluate(() => ({ txt: document.querySelector('#pr-t .lio-also').textContent, none: document.querySelector('#pr-none').textContent.trim(),
                    right: Math.max(...[...document.querySelectorAll('#pr-t .lio-go')].map(b => b.getBoundingClientRect().right)), iw: innerWidth }));
                assert.match(o.txt, /🤔 Voir aussi :/); assert.match(o.txt, /Qui est le père de Jean/); assert.equal(o.none, '');
                assert.ok(o.right <= o.iw + 1, JSON.stringify(o));
                await noOverflow('Voir aussi');
                await p.evaluate(() => document.getElementById('pr-t').remove());
            });
            await t(`${tag} 5. 🕘 Versions : cocher « comparer » ne compte pas comme une saisie, Échap ferme sans question`, async () => {
                await p.evaluate(() => { window.LCNDA_UI.openVersions({title: 'Essai', tool: 'Essai', kind: 'text', list: async () => [{id: 1, label: 'Version A', created_at: '2026-12-01 10:00:00', info: ''}, {id: 2, label: 'Version B', created_at: '2026-12-02 10:00:00', info: ''}], now: {info: ''}, preview: async v => ({text: v ? 'ancien texte' : 'texte actuel'})}); });
                await p.waitForSelector('dialog.ui-vers[open] [data-vers-check]', { timeout: 8000 });
                const n = await p.evaluate(() => document.querySelectorAll('dialog.ui-vers[open] [data-vers-check]').length); assert.ok(n >= 2);
                await p.locator('dialog.ui-vers[open] [data-vers-check]').nth(0).check(); await p.locator('dialog.ui-vers[open] [data-vers-check]').nth(1).check();
                assert.notEqual(await p.evaluate(() => document.querySelector('dialog.ui-vers[open]').dataset.dirty), '1');
                await p.keyboard.press('Escape'); await p.waitForTimeout(300);
                const st = await p.evaluate(() => ({ open: !!document.querySelector('dialog.ui-vers[open]'), ask: [...document.querySelectorAll('dialog[open]')].some(d => /Fermer sans enregistrer/.test(d.textContent)) }));
                assert.ok(!st.ask, 'pas de « Fermer sans enregistrer ? »'); assert.ok(!st.open, 'fermée');
                // une vraie saisie, elle, compte toujours
                await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'pr-dlg'; d.innerHTML = '<input name="x"><input type="checkbox" data-no-dirty name="y">'; document.body.appendChild(d); d.showModal(); });
                await p.locator('#pr-dlg [name="y"]').check(); assert.notEqual(await p.evaluate(() => document.getElementById('pr-dlg').dataset.dirty), '1');
                await p.fill('#pr-dlg [name="x"]', 'MAZAUD'); assert.equal(await p.evaluate(() => document.getElementById('pr-dlg').dataset.dirty), '1');
                await p.evaluate(() => { const d = document.getElementById('pr-dlg'); d.dataset.dirty = ''; d.close(); d.remove(); });
                await closeAll();
            });
            await t(`${tag} 4. 🖼 Collage : choisir un fond du catalogue, il se dessine ; « Sans le fond » à l’export ; un ancien collage comme avant`, async () => {
                const dlg = await p.evaluate(async () => { const d = await window.LCNDA_EXT.openCollage({}); return !!d; }); assert.ok(dlg);
                await p.waitForSelector('dialog.h-cl-dlg[open] [data-cl-fond]', { timeout: 8000 });
                await p.click('dialog.h-cl-dlg[open] [data-cl-fond]');
                await p.waitForSelector('.lcf-pop [data-lcf-group="matieres"]', { timeout: 8000 });
                if (!(await p.$('.lcf-pop [data-lcf-group="matieres"][aria-expanded="true"]'))) await p.click('.lcf-pop [data-lcf-group="matieres"]');
                await p.click('.lcf-pop [data-lcf-kind="liege"]'); await p.waitForTimeout(150);
                await p.click('.lcf-pop [data-lcp-x]'); assert.equal(await p.$('.lcf-pop'), null, 'le panneau se ferme');
                const o = await p.evaluate(async () => {
                    const d = document.querySelector('dialog.h-cl-dlg[open]'), C = d._collage.state, I = window.LCNDA_EXT.collageInternals;
                    const px = cv => { const g = cv.getContext('2d'), w = cv.width, h = cv.height, data = g.getImageData(0, 0, w, Math.max(1, Math.round(h * 0.03))).data; const set = new Set(); for (let i = 0; i < data.length; i += 4 * 7) set.add(data[i] + ',' + data[i + 1] + ',' + data[i + 2]); return set.size; };
                    const withFond = await I.canvasOf({...C}, {long: 600}), noFond = await I.canvasOf({...C}, {long: 600, nobg: true});
                    const old = {...C}; delete old.fond; delete old.fondP; const oldCv = await I.canvasOf(old, {long: 600});
                    const g = oldCv.getContext('2d').getImageData(2, 2, 1, 1).data, hex = '#' + [...g].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
                    return {fond: C.fond, a: px(withFond), b: px(noFond), oldHex: hex, bg: C.bg, label: d.querySelector('[data-cl-fond]').textContent, off: !!d.querySelector('[data-cl-fondoff]')};
                });
                assert.equal(o.fond, 'fond:liege'); assert.match(o.label, /🧩/); assert.ok(o.a > o.b, `le motif se dessine (${o.a} couleurs) et « Sans le fond » l’enlève (${o.b})`);
                assert.equal(o.oldHex.toLowerCase(), o.bg.toLowerCase(), 'sans fond : la couleur seule, comme avant');
                assert.ok(o.off, '« Sans motif » proposé');
                await p.click('dialog.h-cl-dlg[open] [data-cl-cmd="export"]');
                await p.waitForSelector('[data-ui-check="nobg"]', { timeout: 8000 });
                await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].filter(d => d.querySelector('[data-ui-check="nobg"]')).forEach(d => d.close()));
                await p.click('dialog.h-cl-dlg[open] [data-cl-fondoff]');
                assert.equal(await p.evaluate(() => document.querySelector('dialog.h-cl-dlg[open]')._collage.state.fond), undefined);
                await noOverflow('collage');
                await closeAll();
            });
            await t(`${tag} 3. 📊 Un arbre avec un fond du catalogue : « Sans le fond » dans ⤓ Exporter (et seulement là)`, async () => {
                const o = await p.evaluate(async () => {
                    const ws = document.getElementById('workspace');
                    ws.innerHTML = '<section class="graph-layout"><div class="tree-stage"><div class="tree-scale-content"><div class="tree td-on" data-td-fond="fond:kraft" style="--td-bg:linear-gradient(red,blue);width:300px;height:200px">MAZAUD</div></div></div></section>';
                    await window.LCNDA_APP.openGraphExportDialog();
                    await new Promise(r => setTimeout(r, 400));
                    const has = !!document.querySelector('dialog[open] [data-ui-check="nobg"]');
                    document.querySelectorAll('dialog[open]').forEach(d => d.close());
                    ws.querySelector('.tree').removeAttribute('data-td-fond');
                    await window.LCNDA_APP.openGraphExportDialog(); await new Promise(r => setTimeout(r, 400));
                    const without = !!document.querySelector('dialog[open] [data-ui-check="nobg"]');
                    document.querySelectorAll('dialog[open]').forEach(d => d.close());
                    return {has, without};
                });
                assert.ok(o.has, 'la case est là avec un fond du catalogue'); assert.ok(!o.without, 'pas de case sans fond du catalogue');
            });
            await t(`${tag} aucune erreur JavaScript`, async () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(failed ? `✗ ${failed} échec(s)` : '✓ tout est bon');
    process.exit(failed ? 1 : 0);
})();
