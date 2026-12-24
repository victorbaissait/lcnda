#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧪 Audit « fichiers reçus de l'extérieur » — un utilisateur qui fait n'importe quoi, et des fichiers piégés.
 *  flock …/browser.lock node tests/test-audit-fichiers.js
 *  Zone : 🗜 Archives (ouvrir / compresser), 📧 Ranger un mail reçu (.eml, texte collé), 👁 Regarder un fichier (HTML, .zip, image),
 *  ℹ️ Infos du fichier, 🔄 Convertisseur (GEDCOM → CSV côté serveur), 🧰 Petits outils (hub, comparer des textes, mèmes, GIF).
 *  Ce qui est essayé : fichiers vides (0 octet), abîmés, mauvaise extension, noms piégés (« ../ », chemin absolu, <script>, guillemets,
 *  emoji, retours à la ligne), bombes de décompression, mail HTML qui voudrait charger une image distante (pistage) ou lancer du code,
 *  pièce jointe .exe, double-clic sur « Ranger », ouvrir / fermer vite, 390 px en thème sombre.
 *  Injections : SQL dans les paramètres (« ' OR 1=1 -- », ids non entiers, ids en tableau), HTML/JS (onerror, onload, javascript:),
 *  formules dans le CSV produit (= + - @), en-têtes (retours à la ligne dans un nom de fichier téléchargé), __proto__ dans un réglage,
 *  texte énorme dans le comparateur (pas de blocage).
 *  Vérifié à chaque fois : aucune erreur JS, aucune requête hors de 127.0.0.1, un message clair, rien d'écrit par un GET, rien de cassé.
 *  Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-audit-fichiers-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0;
const t = async (name, fn) => { if (process.env.AF_ONLY && !new RegExp(process.env.AF_ONLY).test(name)) return; try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n   ', e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n    ') : e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const finish = () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} audit des fichiers reçus : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); };

/* ═════ des fichiers piégés, fabriqués ici ═════ */
/** un TAR (ustar) avec les noms donnés tels quels, même « ../ » ou absolus */
function tarOf(entries) {
    const blocks = [];
    for (const [name, text] of entries) {
        const data = Buffer.from(text, 'utf8'), h = Buffer.alloc(512);
        h.write(name.slice(0, 99), 0, 'utf8'); h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
        h.write(data.length.toString(8).padStart(11, '0') + '\0', 124); h.write('14000000000\0', 136); h.write('        ', 148); h.write('0', 156); h.write('ustar\0', 257); h.write('00', 263);
        let sum = 0; for (const b of h) sum += b; h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
        blocks.push(h, data, Buffer.alloc((512 - (data.length % 512)) % 512));
    }
    blocks.push(Buffer.alloc(1024));
    return Buffer.concat(blocks);
}
const XSS = '<img src=x onerror="window.__pwned=1">';
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const EML_EVIL = [
    `From: =?utf-8?B?${b64('<svg onload="window.__pwned=2"> VALOMBRE')}?= <mairie@valombre.example>`,
    'To: moi@exemple.example',
    `Subject: =?utf-8?B?${b64(`Acte ${XSS} ' OR 1=1 -- "; DROP TABLE notes; --`)}?=`,
    'Date: Mon, 14 Dec 2026 09:30:00 +0100',
    'Message-ID: <piege-1@valombre.example>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="SEP"',
    '',
    '--SEP',
    'Content-Type: text/html; charset=utf-8',
    '',
    '<html><body><p>Bonjour, voici l’acte de Louise DURAND.</p><img src="http://pistage.example/oeil.gif?qui=moi"><img src="https://pistage.example/b.png">',
    '<a href="javascript:window.__pwned=3">clic</a><script>window.__pwned=4</script><iframe src="https://pistage.example/f"></iframe>',
    '<div style="background:url(https://pistage.example/c.png)">x</div></body></html>',
    '--SEP',
    'Content-Type: application/octet-stream; name="facture.pdf.exe"',
    'Content-Disposition: attachment; filename="facture.pdf.exe"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from('MZ\x90\x00 pas un vrai programme').toString('base64'),
    '--SEP',
    'Content-Type: application/pdf',
    `Content-Disposition: attachment; filename="\\"><img src=x onerror=window.__pwned=5> été 🌳.pdf"`,
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from('%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<<>>\n%%EOF\n').toString('base64'),
    '--SEP--',
    '',
].join('\r\n');

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, essai sauté'); return finish(); }
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const q = sql => JSON.parse(php(`require 'lib/bootstrap.php'; echo json_encode(db()->query(base64_decode('${Buffer.from(sql).toString('base64')}'))->fetchAll(PDO::FETCH_ASSOC));`));
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jean','MAZAUD','male',1,'deceased'),(2,'Paul','LACOMBE','male',0,'living'),(3,'Louise','DURAND','female',0,'deceased')");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status,is_private) VALUES(4,'Anne','VALOMBRE','female',0,'deceased',1)");`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [], natives = [];
    const newPage = async ({ width = 1440, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); }
            localStorage.setItem('genealogie-archives', '{"__proto__":{"pollue":1},"constructor":{"prototype":{"pollue":2}},"format":"<img src=x onerror=window.__pwned=9>"}'); } catch (_) {} }, dark);
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort());
        const page = await ctx.newPage(); page.setDefaultTimeout(15000);
        page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        page.on('dialog', d => { natives.push(d.type()); d.dismiss().catch(() => {}); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/([a-c]\.)?(tile\.openstreetmap\.(org|fr)|server\.arcgisonline\.com)\//.test(u)) outside.push(u); });
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.archiver && window.LCNDA_EXT?.rangerMail && window.LCNDA_EXT?.outilsB?.openRegarder && window.LCNDA_EXT?.petitsOutils?.open && window.LCNDA_ARCHIVER && window.LCNDA_SHEET, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].forEach(d => d.close())).then(() => sleep(120));
    const toasts = p => p.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].map(x => x.textContent).join(' | '));
    const clearToasts = p => p.evaluate(() => document.querySelectorAll('.ui-toast, .toast').forEach(x => x.remove()));
    const waitToast = async (p, re, ms = 20000) => { for (let i = 0; i < ms / 100; i++) { const s = await toasts(p); if (re.test(s)) return s; await sleep(100); } throw new Error(`message attendu ${re} ; vu : ${await toasts(p)}`); };
    const pwned = p => p.evaluate(() => window.__pwned);
    /** donner un fichier à la page (base64 → File) */
    const fileJs = 'window.__mk = (b, n, ty) => new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], n, {type: ty || ""});';
    try {
        const page = await newPage();
        await page.evaluate(fileJs);
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const raw = async (qs, init = {}) => { const r = await fetch(base + 'api.php?' + qs, init); return { status: r.status, text: await r.text(), headers: Object.fromEntries(r.headers) }; };
        const openArchive = (b, name) => page.evaluate(([bb, n]) => { window.LCNDA_EXT.archiver.open([window.__mk(bb, n)]); }, [b, name]);

        /* ═════ 🗜 Archives ═════ */
        await t('🗜 archive vide (0 octet), abîmée, mauvaise extension, faux 7z, faux RAR : un message clair, pas de fenêtre cassée', async () => {
            const cases = [['', 'vide.zip'], [Buffer.from('ceci n’est pas une archive').toString('base64'), 'faux.zip'], [Buffer.from('PK\x03\x04 tronqué').toString('base64'), 'tronque.zip'],
                [Buffer.concat([Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]), Buffer.alloc(200, 7)]).toString('base64'), 'faux.7z'], [Buffer.from('Rar!\x1a\x07\x00 n’importe quoi').toString('base64'), 'faux.rar'],
                [Buffer.from('juste du texte').toString('base64'), 'photo.jpg.tar.gz'], [Buffer.from('x').toString('base64'), `"><script>window.__pwned=6</script> 🌳 été.zip`]];
            for (const [b, n] of cases) {
                await clearToasts(page);
                await openArchive(b, n);
                const s = await waitToast(page, /ne s’ouvre pas|n’est pas|abîm|inconnu|Aucun|zip valide|refusé|trop|vide|Format|RAR/i);
                assert.ok(!/undefined|\[object|TypeError|null/.test(s), `${n} : ${s}`);
                assert.equal(await page.$('.arv-modal[open]'), null, `${n} : pas de fenêtre d’archive`);
                await closeAll(page);
            }
            assert.equal(await pwned(page), undefined);
        });
        await t('🗜 zip slip : « ../ », chemin absolu, lettre de lecteur refusés et comptés ; un nom <img onerror> reste du texte', async () => {
            await clearToasts(page);
            await page.evaluate(async x => { const blob = window.LCNDA_SHEET.zipStore([{ name: '../../evil.txt', data: 'non' }, { name: '/etc/abs.txt', data: 'non' }, { name: 'C:/Windows/win.txt', data: 'non' }, { name: 'a/../../b.txt', data: 'non' },
                { name: `dossier/${x}.txt`, data: 'acte de Jean MAZAUD' }, { name: 'normal été 🌳.txt', data: 'ok' }]); window.LCNDA_EXT.archiver.open([new File([blob], 'piege.zip')]); }, XSS);
            await page.waitForSelector('.arv-modal[open] [data-ar-list]');
            const s = await page.evaluate(() => { const d = document.querySelector('.arv-modal[open]'); return { note: d.querySelector('.arv-note')?.textContent || '', items: [...d.querySelectorAll('.arv-p')].map(x => x.textContent), imgs: d.querySelectorAll('.arv-list img').length }; });
            assert.match(s.note, /4 refusé/); assert.deepEqual(s.items.sort(), [`dossier/${XSS}.txt`, 'normal été 🌳.txt'].sort()); assert.equal(s.imgs, 0);
            await page.click('.arv-modal[open] [data-ar-prev="0"]'); await sleep(300);
            assert.equal(await pwned(page), undefined);
            await closeAll(page);
        });
        await t('🗜 TAR avec « ../ » et chemin absolu : refusés', async () => {
            const tar = tarOf([['../hors.txt', 'non'], ['/root/abs.txt', 'non'], ['bon/acte DURAND.txt', 'oui']]);
            await openArchive(tar.toString('base64'), 'piege.tar'); await page.waitForSelector('.arv-modal[open] [data-ar-list]');
            const s = await page.evaluate(() => ({ note: document.querySelector('.arv-modal[open] .arv-note')?.textContent || '', items: [...document.querySelectorAll('.arv-modal[open] .arv-p')].map(x => x.textContent) }));
            assert.match(s.note, /2 refusé/); assert.deepEqual(s.items, ['bon/acte DURAND.txt']);
            await closeAll(page);
        });
        await t('🗜 bombes : zip et gzip de zéros (rapport énorme) refusés avec un message clair', async () => {
            for (const kind of ['zip', 'gz']) {
                await clearToasts(page);
                await page.evaluate(async k => { const zeros = new Uint8Array(24 * 1048576);
                    const blob = k === 'zip' ? await window.LCNDA_SHEET.makeZip([{ name: 'zeros.bin', data: zeros }]) : await new Response(new Blob([zeros]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
                    window.LCNDA_EXT.archiver.open([new File([blob], k === 'zip' ? 'bombe.zip' : 'bombe.bin.gz')]); }, kind);
                const s = await waitToast(page, /bombe|trop gros/i, 30000);
                assert.ok(!/TypeError|undefined/.test(s), s);
                assert.equal(await page.$('.arv-modal[open]'), null, kind);
            }
        });
        await t('🗜 ouvrir deux fois de suite très vite, fermer au milieu : rien ne casse', async () => {
            await page.evaluate(() => { const b = window.LCNDA_SHEET.zipStore([{ name: 'a.txt', data: 'MAZAUD' }]); const f = new File([b], 'double.zip'); window.LCNDA_EXT.archiver.open([f]); window.LCNDA_EXT.archiver.open([f]); });
            await sleep(50); await closeAll(page); await sleep(800); await closeAll(page);
            await page.evaluate(() => { const b = window.LCNDA_SHEET.zipStore([{ name: 'a.txt', data: 'MAZAUD' }]); window.LCNDA_EXT.archiver.open([new File([b], 'encore.zip')]); });
            await page.waitForSelector('.arv-modal[open] [data-ar-list]'); await closeAll(page);
        });
        await t('🗜 un réglage piégé (__proto__, constructor, <img>) dans localStorage : pas de pollution, rien d’exécuté', async () => {
            await page.evaluate(() => { window.LCNDA_EXT.archiver.compressFiles([new File(['acte de Louise DURAND'], 'acte DURAND.txt')]); });
            await page.waitForSelector('dialog[open]'); await sleep(400);
            assert.equal(await page.evaluate(() => ({}).pollue), undefined); assert.equal(await pwned(page), undefined);
            await closeAll(page);
        });

        /* ═════ 📧 Ranger un mail reçu ═════ */
        await t('📧 mail vide (0 octet), .msg abîmé, texte collé vide : un message clair', async () => {
            for (const [b, n] of [['', 'vide.eml'], [Buffer.from('pas un mail outlook').toString('base64'), 'abime.msg']]) {
                await clearToasts(page);
                await page.evaluate(([bb, nn]) => { window.LCNDA_EXT.rangerMail.openFile(window.__mk(bb, nn)); }, [b, n]);
                await sleep(600);
                const s = (await toasts(page)) + ' ' + (await page.evaluate(() => document.querySelector('dialog[open]')?.textContent || ''));
                assert.ok(s.trim().length > 3 && !/TypeError|undefined|\[object/.test(s), `${n} : ${s.slice(0, 200)}`);
                await closeAll(page);
            }
            await clearToasts(page);
            await page.evaluate(() => { window.LCNDA_EXT.rangerMail.openText('   '); });
            await sleep(400); await closeAll(page);
        });
        await t('📧 mail piégé : sujet / expéditeur <svg onload>, HTML avec images distantes, javascript:, <script> ; rien ne s’exécute ni ne se charge', async () => {
            await page.evaluate(b => { window.LCNDA_EXT.rangerMail.openFile(window.__mk(b, 'piege 🌳.eml', 'message/rfc822')); }, Buffer.from(EML_EVIL, 'utf8').toString('base64'));
            await page.waitForSelector('.rm-dlg[open] [name=rm_subject]'); await sleep(500);
            const s = await page.evaluate(() => { const d = document.querySelector('.rm-dlg[open]'); return { subj: d.querySelector('[name=rm_subject]').value, from: d.querySelector('[name=rm_from]').value, text: d.querySelector('[name=rm_text]').value,
                imgs: d.querySelectorAll('img, svg[onload], iframe, script').length, atts: [...d.querySelectorAll('[data-rm-att]')].map(c => ({ name: c.closest('label').querySelector('.rm-att-n').textContent, on: c.checked, dis: c.disabled })) }; });
            assert.match(s.subj, /<img src=x onerror="window.__pwned=1">/); assert.match(s.subj, /' OR 1=1 --/); assert.match(s.from, /<svg onload/);
            assert.ok(!/pistage\.example|__pwned=4/.test(s.text), 'ni adresse d’image ni script dans le texte gardé');
            assert.equal(s.imgs, 0);
            const exe = s.atts.find(a => /\.exe$/.test(a.name)); assert.ok(exe && exe.dis && !exe.on, 'la pièce .exe ne se range pas');
            assert.equal(await pwned(page), undefined); assert.deepEqual(outside, []);
        });
        await t('📧 double-clic sur « Ranger » : un seul mail rangé ; le texte « \' OR 1=1 -- » est gardé tel quel ; ↶ remet tout', async () => {
            const before = q('SELECT count(*) AS n FROM notes')[0].n;
            await page.evaluate(() => { const b = document.querySelector('.rm-dlg[open] button[type=submit]'); b.click(); b.click(); b.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
            for (let i = 0; i < 100 && await page.$('.rm-dlg[open]'); i++) await sleep(100);
            const msg = await waitToast(page, /Mail rangé|ne correspond pas|n’a pas pu/);
            const rows = q('SELECT id, subject, note_id FROM mails_recus');
            if (/Mail rangé/.test(msg)) {
                assert.equal(rows.length, 1, 'un seul mail rangé');
                assert.match(rows[0].subject, /' OR 1=1 -- "; DROP TABLE notes; --/);
                assert.equal(q('SELECT count(*) AS n FROM notes')[0].n, before + 1);
                assert.ok(q("SELECT 1 AS x FROM sqlite_master WHERE name='notes'").length, 'la table notes est toujours là');
                const media = q('SELECT filename FROM media'); assert.ok(media.every(m => /^[0-9a-f]{32}\.[a-z0-9]+$/.test(m.filename)), 'les pièces jointes ont un nom tiré au hasard, pas le nom piégé');
                const undo = await page.evaluate(id => window.LCNDA_APP.api('rm_write', {}, { method: 'POST', body: { op: 'undo', id } }).catch(e => ({ error: e.message })), rows[0].id);
                assert.ok(!undo.error, JSON.stringify(undo)); assert.equal(q('SELECT count(*) AS n FROM mails_recus')[0].n, 0); assert.equal(q('SELECT count(*) AS n FROM media')[0].n, 0);
                assert.deepEqual(fs.readdirSync(path.join(tmp, 'media')), [], 'les fichiers des pièces jointes sont effacés');
            } else { assert.equal(rows.length, 0, 'refusé en entier : rien d’écrit à moitié'); assert.deepEqual(fs.readdirSync(path.join(tmp, 'media')), []); }
            assert.equal(await pwned(page), undefined);
            await closeAll(page);
        });
        await t('📧 texte collé énorme (2 Mo, sans retour à la ligne) : lu sans bloquer la page', async () => {
            const t0 = Date.now();
            await page.evaluate(() => { window.LCNDA_EXT.rangerMail.openText('De : ' + 'A'.repeat(1000) + ' <x@valombre.example>\nObjet : ' + '('.repeat(5000) + '\n' + 'Louise DURAND '.repeat(150000)); });
            await page.waitForSelector('.rm-dlg[open] [name=rm_text]', { timeout: 20000 });
            assert.ok(Date.now() - t0 < 15000, `${Date.now() - t0} ms`);
            await closeAll(page);
        });

        /* ═════ 👁 Regarder un fichier, ℹ️ Infos du fichier ═════ */
        await t('👁 HTML reçu : ni script, ni image distante, ni javascript: ; zip avec « ../ » ; image abîmée et vide', async () => {
            const html = `<h1>Acte</h1>${XSS}<img src="https://pistage.example/r.png"><img src="//pistage.example/s.png"><img srcset="https://pistage.example/t.png 2x"><svg><image href="https://pistage.example/u.png"/></svg>
                <a href="javascript:parent.__pwned=7">x</a><script>parent.__pwned=8</script><link rel=stylesheet href="https://pistage.example/s.css"><style>@import url(https://pistage.example/i.css); body{background:url(https://pistage.example/bg.png)}</style>
                <meta http-equiv="refresh" content="0;url=https://pistage.example/"><video poster="https://pistage.example/p.png"></video><input type=image src="https://pistage.example/in.png">`;
            await page.evaluate(b => { window.LCNDA_EXT.outilsB.openRegarder({ file: window.__mk(b, `"><b>gras</b>.html`, 'text/html') }); }, Buffer.from(html).toString('base64'));
            await page.waitForSelector('dialog[open] iframe.ob-frame'); await sleep(800);
            const fr = await page.evaluate(() => { const f = document.querySelector('dialog[open] iframe.ob-frame'); return { sandbox: f.getAttribute('sandbox'), meta: document.querySelector('dialog[open] [data-ob-meta]').innerHTML }; });
            assert.equal(fr.sandbox, ''); assert.ok(!/<b>gras/.test(fr.meta), 'le nom du fichier est du texte');
            assert.equal(await pwned(page), undefined); assert.deepEqual(outside, []);
            await closeAll(page);
            await page.evaluate(() => { const b = window.LCNDA_SHEET.zipStore([{ name: '../x.txt', data: 'non' }, { name: 'ok.txt', data: 'MAZAUD' }]); window.LCNDA_EXT.outilsB.openRegarder({ file: new File([b], 'r.zip') }); });
            await page.waitForSelector('dialog[open] .ob-zip'); assert.deepEqual(await page.$$eval('dialog[open] .ob-zip button', b => b.map(x => x.textContent)), ['ok.txt']);
            await closeAll(page);
            for (const [b, n] of [['', 'vide.jpg'], [Buffer.from('\xFF\xD8\xFF\xE1\x00\x10Exif\x00\x00MM\x00*\x00\x00\x00\x08 abîmé').toString('base64'), 'abime.jpg'], [Buffer.from('GIF89a').toString('base64'), 'mauvaise-extension.png']]) {
                await page.evaluate(([bb, nn]) => { window.LCNDA_EXT.outilsB.openRegarder({ file: window.__mk(bb, nn, 'image/jpeg') }); }, [b, n]);
                await page.waitForSelector('dialog[open] [data-ob-view]'); await sleep(700);
                const chip = await page.$('dialog[open] [data-if-chip]'); if (chip) { await chip.click(); await sleep(700); }
                await closeAll(page);
            }
        });

        /* ═════ 🔄 Convertisseur (serveur) ═════ */
        const GED = '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME =HYPERLINK("pistage.example";"clic") /MAZAUD/\n1 SEX M\n1 BIRT\n2 DATE 1901\n2 PLAC @SOMME(A1)\n0 @I2@ INDI\n1 NAME +cmd|\' /C calc\'!A0 /-DURAND/\n1 SEX F\n0 TRLR\n';
        const conv = (body, name, target, { csrf = true, method = 'POST' } = {}) => page.evaluate(async ([b, n, tg, c, m]) => {
            const fd = new FormData(); if (b !== null) fd.append('file', new File([b], n)); fd.append('target', tg); if (c) fd.append('csrf', window.LCNDA_APP.state.csrf);
            const r = await fetch('api.php?action=conv_gedcom', m === 'GET' ? {} : { method: 'POST', body: fd, headers: c ? { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } : {} });
            return { status: r.status, text: await r.text(), cd: r.headers.get('content-disposition') || '', inj: r.headers.get('x-injecte') };
        }, [body, name, target, csrf, method]);
        await t('🔄 GEDCOM → CSV : une formule (= + - @) dans un nom ou un lieu n’est jamais calculée par le tableur', async () => {
            const r = await conv(GED, 'arbre.ged', 'csv');
            assert.equal(r.status, 200, r.text.slice(0, 200));
            const cells = r.text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).flatMap(l => l.split(';').map(c => c.replace(/^"|"$/g, '')));
            const risky = cells.filter(c => /^[=+@]/.test(c) || (/^-/.test(c) && !/^-?\d/.test(c)));
            assert.deepEqual(risky, [], 'cellules qui seraient calculées');
            assert.match(r.text, /'=HYPERLINK/); assert.match(r.text, /MAZAUD/);
        });
        await t('🔄 nom de fichier piégé (retour à la ligne, guillemets, <script>) : pas d’en-tête injecté, téléchargement propre', async () => {
            const r = await conv(GED, 'a"b\r\nX-Injecte: 1\r\n<script>.ged', 'utf8');
            assert.equal(r.status, 200); assert.equal(r.inj, null); assert.ok(!/[\r\n<>]/.test(r.cd) && /attachment/.test(r.cd), r.cd);
        });
        await t('🔄 fichier vide, pas un GEDCOM, format inconnu, GET, sans jeton CSRF : refusés avec un message', async () => {
            let r = await conv('', 'vide.ged', 'csv'); assert.equal(r.status, 422); assert.match(JSON.parse(r.text).error, /vide|reçu/);
            r = await conv('MZ binaire', 'faux.ged', 'csv'); assert.equal(r.status, 422); assert.match(JSON.parse(r.text).error, /GEDCOM/);
            r = await conv(GED, 'a.ged', "csv' OR 1=1 --"); assert.equal(r.status, 422);
            r = await conv(GED, 'a.ged', 'csv', { method: 'GET' }); assert.equal(r.status, 405);
            r = await conv(GED, 'a.ged', 'csv', { csrf: false }); assert.ok(r.status >= 400 && r.status < 500, String(r.status));
        });
        await t('🔄 la fenêtre du convertisseur avec un fichier de 0 octet au nom piégé : pas d’erreur', async () => {
            await page.evaluate(x => { window.LCNDA_EXT.convertir.open({ files: [new File([], `${x} vide.ged`)] }); }, XSS);
            await page.waitForSelector('dialog[open]'); await sleep(600);
            assert.equal(await pwned(page), undefined); await closeAll(page);
        });

        /* ═════ Injections dans les lectures (GET) ═════ */
        await t('💉 injections SQL dans les paramètres : pas d’erreur serveur, pas de fuite, aucune écriture par un GET', async () => {
            const tables = q("SELECT count(*) AS n FROM sqlite_master")[0].n;
            const qs = ["action=arch_items&scope=' OR 1=1 --&id=1", 'action=arch_items&scope=person&id=1 OR 1=1', 'action=arch_items&scope=media&ids=1,2) OR (1=1', 'action=arch_items&scope=media&ids[]=1&ids[]=2',
                'action=arch_items&scope[]=person&id=1', 'action=arch_items&scope=person&id[]=1', 'action=arch_items&scope=person&id=-1', 'action=arch_items&scope=person&id=99999999999999999999',
                "action=rm_courriers&message_id=' OR 1=1 --", 'action=rm_courriers&message_id[]=x', 'action=rm_thread&courrier_id=abc', "action=rm_thread&courrier_id=1' OR '1'='1", 'action=rm_counts&x=%00', 'action=rm_write&op=save', 'action=conv_gedcom&target=csv'];
            for (const s of qs) {
                const r = await raw(s);
                assert.ok(r.status < 500, `${s} → ${r.status} ${r.text.slice(0, 200)}`);
                assert.ok(!/Fatal|Stack trace|PDOException|SQLSTATE/i.test(r.text), `${s} → ${r.text.slice(0, 200)}`);
            }
            const ok = JSON.parse((await raw('action=arch_items&scope=person&id=2')).text);
            assert.equal(ok.person_why, 'personne vivante', 'une fiche vivante est marquée, rien ne part en partage');
            assert.equal(JSON.parse((await raw('action=arch_items&scope=person&id=4')).text).person_why, 'fiche confidentielle');
            assert.equal(q("SELECT count(*) AS n FROM sqlite_master")[0].n, tables, 'aucune table créée par un GET');
        });
        await t('💉 écritures sans jeton CSRF ou en GET : refusées', async () => {
            const mails = q("SELECT count(*) AS n FROM sqlite_master WHERE name='mails_recus'")[0].n ? q('SELECT count(*) AS n FROM mails_recus')[0].n : 0;
            let r = await raw('action=rm_write', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'save', data: { subject: 'x' } }) });
            assert.ok(r.status >= 400 && r.status < 500, String(r.status)); assert.equal(mails ? q('SELECT count(*) AS n FROM mails_recus')[0].n : 0, mails, 'rien rangé');
            r = await raw('action=arch_items&scope=person&id=1', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': await page.evaluate(() => window.LCNDA_APP.state.csrf) }, body: '{}' });
            assert.ok([403, 405, 419].includes(r.status), String(r.status));
        });
        await t('💉 __proto__ dans le JSON d’un mail envoyé : rangé comme un texte, rien de pollué', async () => {
            const r = await page.evaluate(async () => { const fd = new FormData(); fd.append('op', 'save'); fd.append('csrf', window.LCNDA_APP.state.csrf);
                fd.append('data', '{"__proto__":{"admin":1},"constructor":{"prototype":{"x":1}},"subject":"__proto__","text":"constructor","person_id":"1 OR 1=1","courrier_id":["1"],"date":"2026-02-30"}');
                const x = await fetch('api.php?action=rm_write', { method: 'POST', body: fd, headers: { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } }); return { status: x.status, j: await x.json().catch(() => null) }; });
            assert.equal(r.status, 422, JSON.stringify(r)); assert.match(r.j.error, /Date/);
            assert.equal(q('SELECT count(*) AS n FROM mails_recus')[0]?.n ?? 0, 0);
            assert.equal(await page.evaluate(() => ({}).admin), undefined);
        });

        /* ═════ 🧰 Petits outils ═════ */
        await t('🧰 hub : recherche avec des caractères de regex et du HTML ; ouvrir / fermer chaque outil très vite', async () => {
            for (const s of ['(((a+)+)+$', XSS, '\\', '[', '*', '%_', "' OR 1=1 --", '🌳'.repeat(300)]) {
                await page.evaluate(x => { window.LCNDA_EXT.petitsOutils.open({ q: x }); }, s); await page.waitForSelector('dialog[open] [data-po-list]'); await sleep(150);
                assert.equal(await pwned(page), undefined); await closeAll(page);
            }
            await page.evaluate(() => { const E = window.LCNDA_EXT; E.memes?.open?.({}); E.gifMaker?.open?.({ images: [] }); E.textTools?.open?.({}); });
            await sleep(400); await closeAll(page);
            await page.evaluate(() => { for (let i = 0; i < 5; i++) { window.LCNDA_EXT.memes?.open?.({}); document.querySelectorAll('dialog[open]').forEach(d => d.close()); } });
            await sleep(300); await closeAll(page);
        });
        await t('🧰 comparer deux textes énormes et tout différents : le résultat vient sans bloquer la page', async () => {
            await page.evaluate(() => { const w = n => Array.from({ length: 60000 }, (_, i) => `${n}${i}`).join(' '); window.LCNDA_EXT.textTools.open({ texts: [{ name: '<b>A</b>', text: w('mazaud') }, { name: 'B', text: w('durand') }] }); });
            await page.waitForSelector('dialog[open] [data-tx="run"]');
            const t0 = Date.now();
            await page.evaluate(() => document.querySelector('dialog[open] [data-tx="run"]').click());
            await page.waitForFunction(() => /différence|même chose/.test(document.querySelector('dialog[open] [data-tx-sum]')?.textContent || ''), null, { timeout: 30000 });
            const ms = Date.now() - t0; assert.ok(ms < 15000, `${ms} ms`);
            assert.equal(await page.$('dialog[open] [data-tx-legend] b'), null, 'le nom du texte est du texte');
            await closeAll(page);
        });
        await t('🧰 GIF sans image, mème sans image : on clique partout, pas d’erreur', async () => {
            await page.evaluate(() => { window.LCNDA_EXT.gifMaker.open({ images: [] }); }); await page.waitForSelector('dialog[open]'); await sleep(300);
            await page.evaluate(() => { const d = document.querySelector('dialog[open]'); [...d.querySelectorAll('button')].filter(b => !/fermer|close|×/i.test(b.textContent + (b.getAttribute('aria-label') || '')) && !b.closest('[data-gf-outs]')).slice(0, 25).forEach(b => { try { b.click(); } catch (_) {} }); });
            await sleep(800); await closeAll(page);
            await page.evaluate(() => { window.LCNDA_EXT.memes.open({}); }); await page.waitForSelector('dialog[open]'); await sleep(300);
            await page.evaluate(() => { const d = document.querySelector('dialog[open]'); d.querySelectorAll('input[type=text]').forEach(i => { i.value = '<img src=x onerror=window.__pwned=10>' + 'é'.repeat(500); i.dispatchEvent(new Event('input', { bubbles: true })); }); });
            await sleep(500); assert.equal(await pwned(page), undefined); await closeAll(page);
        });

        /* ═════ 390 px, sombre ═════ */
        await t('390 px, thème sombre : archive, mail, regarder, hub — rien ne déborde de l’écran', async () => {
            const p = await newPage({ width: 390, height: 844, dark: true }); await p.evaluate(fileJs);
            const check = async what => { await sleep(500); const m = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); const b = d?.getBoundingClientRect(); return { page: document.documentElement.scrollWidth, right: b ? b.right : 0, over: d ? [...d.querySelectorAll('button, input, select, p, li, label')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('[class*="scroll"], .arv-list, .rm-tw, .ob-seg, .po-strip'); }).map(e => e.outerHTML.slice(0, 80)) : [] }; });
                assert.ok(m.page <= 391, `${what} : page ${m.page}`); assert.ok(m.right <= 391, `${what} : fenêtre ${m.right}`); assert.deepEqual(m.over, [], what); await closeAll(p); };
            await p.evaluate(() => { const b = window.LCNDA_SHEET.zipStore([{ name: 'un nom de fichier vraiment très très long pour voir si la ligne déborde de l’écran du téléphone de Louise DURAND.txt', data: 'x' }]); window.LCNDA_EXT.archiver.open([new File([b], 'long.zip')]); });
            await p.waitForSelector('.arv-modal[open]'); await check('archive');
            await p.evaluate(b => { window.LCNDA_EXT.rangerMail.openFile(window.__mk(b, 'piege.eml')); }, Buffer.from(EML_EVIL, 'utf8').toString('base64')); await p.waitForSelector('.rm-dlg[open] [name=rm_subject]'); await check('mail');
            await p.evaluate(() => { window.LCNDA_EXT.outilsB.openRegarder({ file: new File(['Jean MAZAUD '.repeat(2000)], 'long.txt', { type: 'text/plain' }) }); }); await p.waitForSelector('dialog[open] pre'); await check('regarder');
            await p.evaluate(() => { window.LCNDA_EXT.petitsOutils.open({}); }); await p.waitForSelector('dialog[open] [data-po-list]'); await check('hub');
            await p.context().close();
        });

        /* ═════ consultation ═════ */
        await t('mode consultation : convertir, ranger un mail, compresser refusés ; les fenêtres ne s’ouvrent pas', async () => {
            const postp = (a, b) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: y }).catch(e => ({ error: e.message })), [a, b]);
            assert.ok(!(await postp('kiosk_enter', { password: '1234' })).error);
            const p = await newPage(); await p.evaluate(fileJs);
            await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 20000 });
            assert.equal((await raw('action=arch_items&scope=person&id=1')).status, 403);
            const c = await p.evaluate(async () => { const fd = new FormData(); fd.append('file', new File(['0 HEAD\n0 TRLR\n'], 'a.ged')); fd.append('target', 'csv'); fd.append('csrf', window.LCNDA_APP.state.csrf); return (await fetch('api.php?action=conv_gedcom', { method: 'POST', body: fd, headers: { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } })).status; });
            assert.equal(c, 423);
            await p.evaluate(() => { window.LCNDA_EXT.rangerMail.openText('De : MAZAUD\nObjet : essai\n\ntexte'); }); await sleep(400); assert.equal(await p.$('.rm-dlg[open]'), null);
            await p.evaluate(() => { window.LCNDA_EXT.archiver.open([new File(['x'], 'a.zip')]); }); await sleep(400); assert.equal(await p.$('.arv-modal[open]'), null);
            await p.evaluate(async () => { await fetch('api.php?action=kiosk_exit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify({ password: '1234', csrf: window.LCNDA_APP.state.csrf }) }); });
            await p.context().close();
        });

        await t('après tout ça, l’app marche encore : la liste des personnes se lit', async () => {
            const r = await api('list', { type: 'persons' }); assert.ok(!r.error, JSON.stringify(r).slice(0, 200));
            assert.ok(JSON.stringify(r).includes('MAZAUD'));
        });
        await t('aucune requête hors de l’app (127.0.0.1)', () => assert.deepEqual(outside, []));
        await t('aucune erreur JS dans la page, jamais de confirm() / alert() / prompt(), aucun code injecté exécuté', async () => { assert.deepEqual(errors, []); assert.deepEqual(natives, []); });
    } finally { await browser.close(); srv.kill(); }
    finish();
})().catch(e => { console.error(e); failed++; finish(); });
