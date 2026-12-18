#!/usr/bin/env node
/* 📦 Colis — « n'importe quoi de l'app » : le registre ext.colis (assets/js/app-colis-types.js).
 *  Une chose de chaque sorte fait l'aller-retour (exportée, mise dans un colis, rouverte, rangée) :
 *  recueil, album, texte, panier, enquête (serveur, lib/colis.php) ; 🧩 tableau (sa photo suit, la case « fiche » ne part pas) ;
 *  🧾 classeur ; 📎 fichier d'outil (.lcnda-carre) rendu à enregistrer. Refusés : un .lcnda-coffre, un fichier avec un mot de passe,
 *  le type « coffre » côté serveur. « ＋ Ajouter autre chose… » liste les sortes et cherche.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND.   node tests/test-colis-types.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phpPath = findPhp([devBundledPhp()]) || 'php';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-colis-types-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute(['Jeanne', 'MAZAUD', 'female', 'deceased']); $pid = (int) $pdo->lastInsertId();
$im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 30, 90, 200)); imagejpeg($im, MEDIA_DIR . '/p1.jpg', 90);
$pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES(?,?,?)")->execute(['Maison DURAND', 'image', 'p1.jpg']); $mid = (int) $pdo->lastInsertId();
echo json_encode(['pid' => $pid, 'mid' => $mid]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const S = JSON.parse(seed.stdout.trim().split('\n').pop());
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', 'pipe']});
    proc.stderr.on('data', d => { const s = String(d); if (/Fatal|Warning|Parse error/.test(s)) console.log('  [php] ' + s.slice(0, 500)); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.route('**/*', r => (/^https?:\/\/127\.0\.0\.1[:/]/.test(r.request().url()) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message)); p.on('response', async r => { if (/colis_import|colis_extra|save_board|save_workbook/.test(r.url()) && process.env.DBG) console.log('  [r]', r.url().replace(/.*action=/, ''), (await r.text().catch(() => '')).slice(0, 400)); }); p.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.colis?.type?.('outil'), null, {timeout: 60000});
        const api = (action, params = {}, body = null) => p.evaluate(([a, q, b]) => window.LCNDA_APP.api(a, q, b ? {method: 'POST', body: b} : {}).then(r => r?.result ?? r, e => ({error: e.message})), [action, params, body]);

        // une chose de chaque sorte
        const rc = await api('save_recueil', {}, {title: 'Registre MAZAUD'});
        const alb = await api('albums_write', {}, {op: 'create', title: 'Album DURAND', media_ids: [S.mid]});
        const td = await api('save_textdoc', {}, {name: 'Souvenirs LACOMBE', data: {sections: [{html: '<p>Il était une fois <b>Valombre</b></p>'}]}});
        const bk = await api('cx_write', {}, {op: 'basket_new', name: 'Panier LACOMBE'});
        const inv = await api('save_investigation', {}, {person_id: S.pid, title: 'Enquête MAZAUD', status: 'open'});
        const bd = await api('save_board', {}, {title: 'Tableau DURAND', data: {items: [
            {id: 'n1', type: 'note', text: 'Note du tableau', x: 0, y: 0, w: 200, h: 100},
            {id: 'm1', type: 'media', media_id: S.mid, x: 300, y: 0, w: 200, h: 150},
            {id: 'p1', type: 'person', person_id: S.pid, x: 0, y: 300, w: 200, h: 100}]}});
        const wb = await api('save_workbook', {}, {name: 'Classeur LACOMBE', kind: 'book', data: {sheets: [{name: 'Feuille 1', cells: {A1: {v: 'Jeanne'}, B1: {v: 1902, ref: {kind: 'person', id: S.pid}}}}]}});
        console.log('  créés :', JSON.stringify({rc, alb: alb?.id, td: td?.id, bk: bk?.id, inv: inv?.id, bd: bd?.id, wb: wb?.id}).slice(0, 300));
        const ids = {recueil: rc?.id || rc?.recueil?.id, album: alb?.id || alb?.album?.id, text: td?.id || td?.doc?.id, basket: bk?.id || bk?.basket?.id, investigation: inv?.id || inv?.investigation?.id, board: bd?.id, workbook: wb?.id};

        await t('« ＋ Ajouter autre chose… » : toutes les sortes, et la recherche', async () => {
            await p.evaluate(() => window.LCNDA_EXT.colis.openBuilder());
            await p.waitForSelector('dialog.cl-build [data-cl-addmore]', {timeout: 20000});
            await p.click('[data-cl-addmore]');
            await p.waitForSelector('[data-cl-types]');
            const kinds = await p.$$eval('[data-cl-type]', b => b.map(x => x.dataset.clType));
            for (const k of ['recueil', 'album', 'text', 'basket', 'investigation', 'person', 'board', 'workbook', 'outil']) assert.ok(kinds.includes(k), `${k} : ${kinds}`);
            await p.fill('[data-cl-q]', 'tableur');
            const shown = await p.$$eval('[data-cl-type]', b => b.filter(x => !x.hidden).map(x => x.dataset.clType));
            assert.ok(shown.includes('workbook') && !shown.includes('album') && !shown.includes('recueil'), String(shown));
            await p.click('[data-cl-type="workbook"]');
            await p.waitForSelector('[data-cl-pick="workbook"]', {timeout: 10000});
            await p.click('[data-cl-pick="workbook"]');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const d = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-colis')).draft);
            assert.ok(d.extras.some(x => x.type === 'workbook'), JSON.stringify(d));
            await p.evaluate(() => localStorage.removeItem('genealogie-colis'));
        });

        await t('Une chose de chaque sorte fait l’aller-retour (exportée, emballée, rouverte, rangée)', async () => {
            const src = ['recueil', 'album', 'text', 'basket', 'investigation'].filter(k => ids[k]).map(k => `${k}:${ids[k]}`);
            assert.ok(src.length >= 4, JSON.stringify(ids));
            const before = JSON.parse(php(`echo json_encode(['b' => (int) $pdo->query('SELECT count(*) FROM boards')->fetchColumn(), 'w' => (int) $pdo->query('SELECT count(*) FROM workbooks')->fetchColumn(), 't' => (int) $pdo->query('SELECT count(*) FROM text_documents')->fetchColumn(), 'a' => (int) $pdo->query('SELECT count(*) FROM photo_albums')->fetchColumn()]);`));
            const carre = JSON.stringify({type: 'lcnda-carre', version: 1, carre: {label: 'Mon carré', color: '#123456'}});
            const r = await p.evaluate(async ([src, board, workbook, carre]) => {
                const C = window.LCNDA_EXT.colis, A = window.LCNDA_APP;
                const post = (a, b) => A.api(a, {}, {method: 'POST', body: b}).then(x => x?.result ?? x);
                const ex = [];
                for (const [type, id] of [['board', board], ['workbook', workbook]]) { const e = await C.type(type).exportItem(id, {}); ex.push({type, ref: id, title: e.title, icon: e.icon, data: e.data, media: e.media || []}); }
                const out = C.type('outil'); const f = new File([carre], 'mon.lcnda-carre');
                // choose() ouvre un sélecteur ; ici on emprunte son contrôle directement
                const e2 = await (async () => { await out.importItem({name: f.name, text: carre}); return {title: f.name, icon: '📎', data: {name: f.name, text: carre}}; })();
                ex.push({type: 'outil', title: e2.title, icon: e2.icon, data: e2.data, media: []});
                ex.push({type: 'coffre', title: 'Coffre', data: {password: 'x'}, media: []}); // jamais
                const b = await post('colis_build', {src, extras: ex, to: 'Paul', from: 'Marie', part: 0, opts: {}});
                let st; do { st = await post('colis_step', {token: b.token}); } while (st.phase !== 'done');
                const blob = await (await fetch(`api.php?action=colis_dl&token=${b.token}&n=1`)).blob();
                await C.openFiles([new File([blob], st.parts[0].name)]);
                return st.parts.length;
            }, [src, ids.board, ids.workbook, carre]);
            assert.strictEqual(r, 1);
            await p.waitForSelector('dialog.cl-recv', {timeout: 30000});
            const txt = await p.$eval('dialog.cl-recv', d => d.textContent);
            for (const w of ['Album DURAND', 'Souvenirs LACOMBE', 'Panier LACOMBE', 'Tableau DURAND', 'Classeur LACOMBE', 'mon.lcnda-carre']) assert.ok(txt.includes(w), `${w} dans « ${txt.slice(0, 500)} »`);
            assert.ok(!/Coffre/.test(txt), 'le coffre ne part jamais');
            await p.click('dialog.cl-recv [data-cl-btn="keep"]');
            await p.waitForSelector('[data-cl-tf]', {timeout: 60000}).catch(async e => { console.log('  vu :', await p.evaluate(() => [...document.querySelectorAll('dialog[open], .ui-toast')].map(d => d.textContent).join(' | ').slice(-900))); throw e; });
            const ad = await p.$eval('dialog.cl-modal[open]', d => d.textContent);
            assert.ok(/mon\.lcnda-carre/.test(ad) && /Mes carrés/.test(ad), ad.slice(0, 300));
            const after = JSON.parse(php(`echo json_encode(['b' => (int) $pdo->query('SELECT count(*) FROM boards')->fetchColumn(), 'w' => (int) $pdo->query('SELECT count(*) FROM workbooks')->fetchColumn(), 't' => (int) $pdo->query('SELECT count(*) FROM text_documents')->fetchColumn(), 'a' => (int) $pdo->query('SELECT count(*) FROM photo_albums')->fetchColumn()]);`));
            assert.strictEqual(after.b, before.b + 1, 'tableau'); assert.strictEqual(after.w, before.w + 1, 'classeur');
            assert.strictEqual(after.t, before.t + 1, 'texte'); assert.strictEqual(after.a, before.a + 1, 'album');
            const nb = JSON.parse(php(`echo (string) $pdo->query('SELECT data_json FROM boards ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.ok(nb.items.some(i => i.type === 'note') && !nb.items.some(i => i.type === 'person'), 'la case « fiche » ne part pas');
            const mi = nb.items.find(i => i.type === 'media'); assert.ok(mi && mi.media_id && mi.media_id !== S.mid, 'la photo du tableau pointe vers sa copie reçue');
            const nw = php(`echo (string) $pdo->query('SELECT data_json FROM workbooks ORDER BY id DESC LIMIT 1')->fetchColumn();`);
            assert.ok(/Jeanne/.test(nw) && !/"ref"/.test(nw), 'classeur sans lien vers une fiche');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /Colis rangé/.test(x.textContent) && x.querySelector('button')).querySelector('button').click());
            await sleep(2500);
            const back = JSON.parse(php(`echo json_encode(['b' => (int) $pdo->query('SELECT count(*) FROM boards')->fetchColumn(), 'w' => (int) $pdo->query('SELECT count(*) FROM workbooks')->fetchColumn(), 't' => (int) $pdo->query('SELECT count(*) FROM text_documents')->fetchColumn(), 'a' => (int) $pdo->query('SELECT count(*) FROM photo_albums')->fetchColumn()]);`));
            assert.deepStrictEqual(back, before, '↶ Annuler enlève tout, tableau et classeur compris');
        });

        await t('📎 Fichiers refusés : .lcnda-coffre, un mot de passe dedans, un faux format', async () => {
            const r = await p.evaluate(async () => {
                const o = window.LCNDA_EXT.colis.type('outil'), res = [];
                for (const [n, txt] of [['x.lcnda-coffre', '{}'], ['r.lcnda-rapport', JSON.stringify({type: 'lcnda-rapport', kind: 'report', cfg: {api_key: 'abc'}})], ['t.lcnda-texte', JSON.stringify({format: 'autre'})], ['c.lcnda-carre', '{"type":"lcnda-carre","__proto__":{"a":1},"version":1}']]) {
                    try { await o.importItem({name: n, text: txt}); res.push('ok'); } catch (e) { res.push(e.message); }
                }
                return res;
            });
            assert.ok(/ne peut pas aller/.test(r[0]), r[0]); assert.ok(/mot de passe ou une clé/.test(r[1]), r[1]); assert.ok(/pas un fichier lisible/.test(r[2]), r[2]); assert.strictEqual(r[3], 'ok');
        });

        await t('Aucune erreur JavaScript, aucun dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
