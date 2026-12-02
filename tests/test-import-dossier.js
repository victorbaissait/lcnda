#!/usr/bin/env node
/* 📁 Documents → « Importer un dossier (avec ses sous-dossiers) » (assets/js/app-import-dossier.js, electron/import-folder.js,
 * lib/lots.php lot_dup_check) :
 *  1. dans Node : chemins sûrs (« .. », chemin absolu refusés), tri des fichiers (format, taille, vide, caché) avec la raison,
 *     contenu vérifié (premiers octets), empreinte sha256 (aussi sans crypto.subtle), doublons, « Arrêter », plan des dossiers
 *     de Documents (3 niveaux, dossiers existants repris), étiquettes ;
 *  2. l'application de bureau : le parcours du dossier ne suit aucun lien symbolique, rien n'est lu hors du dossier choisi ;
 *  3. la page : le dossier choisi (avec ses sous-dossiers), « Voilà ce qui va entrer » (par sous-dossier, doublons, laissés de côté
 *     et pourquoi), l'import avec sa barre de progression, les sous-dossiers en 📁 dossiers de Documents ou en 🏷 étiquettes,
 *     « ↶ Annuler » qui retire tout ; mode consultation : rien. Noms inventés.
 *   node tests/test-import-dossier.js */
'use strict';
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const I = require('../assets/js/app-import-dossier.js');
const EF = require('../electron/import-folder.js');

let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5d3c1f60000000049454e44ae426082', 'hex');
const png = tag => Buffer.concat([PNG, Buffer.from(String(tag))]); // des PNG différents (les octets après IEND sont ignorés)
const JPG = tag => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('JFIF lcnda ' + tag), Buffer.from([0xFF, 0xD9])]);

(async () => {
    /* ═════════ 1. dans Node ═════════ */
    await t('chemins : « .. », chemin absolu, lecteur Windows, caractère nul refusés ; les « \\ » deviennent « / »', async () => {
        assert.deepEqual(I.cleanRel('Photos/Mariage/a.png'), ['Photos', 'Mariage', 'a.png']);
        assert.deepEqual(I.cleanRel('Photos\\b.png'), ['Photos', 'b.png']);
        for (const bad of ['../etc/passwd', 'Photos/../../x.png', '/etc/x.png', 'C:/x.png', 'a/./b.png', 'a//b.png', 'a\0.png', '']) assert.equal(I.cleanRel(bad), null, bad);
    });
    await t('tri : images, PDF, sons, vidéos gardés ; Word, TIFF, caché, vide, trop gros, sans extension laissés de côté avec la raison', async () => {
        const r = I.classify([{rel: 'D/a.JPG', size: 10}, {rel: 'D/S/b.pdf', size: 10}, {rel: 'D/c.mp3', size: 10}, {rel: 'D/lettre.docx', size: 10}, {rel: 'D/scan.tif', size: 10},
            {rel: 'D/.DS_Store', size: 10}, {rel: 'D/.cache/x.png', size: 10}, {rel: 'D/vide.png', size: 0}, {rel: 'D/gros.png', size: 70 * 1048576}, {rel: 'D/LISEZMOI', size: 5}, {rel: '../x.png', size: 3}],
            {limit: k => (k === 'image' ? 60 : 120) * 1048576});
        assert.deepEqual(r.items.map(x => [x.rel, x.kind, x.dir.join('/')]), [['D/a.JPG', 'image', 'D'], ['D/S/b.pdf', 'pdf', 'D/S'], ['D/c.mp3', 'audio', 'D']]);
        const why = Object.fromEntries(r.skipped.map(s => [s.rel, s.why]));
        assert.match(why['D/lettre.docx'], /Word/); assert.match(why['D/scan.tif'], /TIFF/); assert.match(why['D/.DS_Store'], /caché/); assert.match(why['D/.cache/x.png'], /caché/);
        assert.match(why['D/vide.png'], /vide/); assert.match(why['D/gros.png'], /trop gros/); assert.match(why['D/LISEZMOI'], /sans extension/); assert.match(why['../x.png'], /chemin refusé/);
        const many = I.classify(Array.from({length: 5}, (_, i) => ({rel: `D/${i}.png`, size: 1})), {maxFiles: 3}); assert.equal(many.items.length, 3); assert.equal(many.skipped.length, 2);
    });
    await t('contenu vérifié : un faux PNG (du texte) est refusé, un vrai PNG, JPEG, PDF passe', async () => {
        assert.ok(I.sniff(new Uint8Array(PNG), 'png')); assert.ok(I.sniff(new Uint8Array(JPG(1)), 'jpg')); assert.ok(I.sniff(new Uint8Array(Buffer.from('%PDF-1.4 x')), 'pdf'));
        assert.ok(!I.sniff(new Uint8Array(Buffer.from('bonjour')), 'png')); assert.ok(!I.sniff(new Uint8Array(PNG), 'jpg'));
    });
    await t('empreinte sha256 : la même que celle de Node (aussi le calcul de secours, sans crypto.subtle)', async () => {
        for (const n of [0, 1, 55, 56, 63, 64, 65, 1000, 70001]) {
            const b = crypto.randomBytes(n), want = crypto.createHash('sha256').update(b).digest('hex');
            assert.equal(I.sha256js(new Uint8Array(b)), want, `longueur ${n}`); assert.equal(await I.sha256Hex(new Uint8Array(b)), want);
        }
    });
    await t('doublons dans le dossier : un fichier identique (autre nom) n’entre qu’une fois ; « Arrêter » interrompt la lecture', async () => {
        const files = {'D/a.png': png('a'), 'D/S/copie de a.png': png('a'), 'D/b.png': png('b'), 'D/faux.png': Buffer.from('texte')};
        const c = I.classify(Object.entries(files).map(([rel, b]) => ({rel, size: b.length})));
        const f = await I.fingerprint(c.items, it => new Uint8Array(files[it.rel]));
        assert.deepEqual(f.items.map(x => x.rel), ['D/a.png', 'D/b.png']); assert.deepEqual(f.dupInside.map(x => [x.rel, x.of]), [['D/S/copie de a.png', 'D/a.png']]);
        assert.match(f.skipped[0].why, /ne correspond pas/);
        let n = 0; await assert.rejects(I.fingerprint(c.items, it => new Uint8Array(files[it.rel]), {stop: () => ++n > 2}), e => e.stopped === true);
        const g = I.groupsOf(f.items, {dups: f.dupInside, skipped: f.skipped});
        assert.deepEqual(g.map(x => [x.dir, x.n, x.dups, x.skipped]), [['D', 2, 0, 1], ['D/S', 0, 1, 0]]);
    });
    await t('📁 plan des dossiers : 3 niveaux au plus (le reste joint « › »), un dossier existant au même endroit est repris, 200 au plus', async () => {
        let k = 0; const newId = () => 'f_n' + (++k);
        const existing = {folders: [{id: 'f_old', name: 'Photos', parent: null}], of: {'5': 'f_old'}, closed: []};
        const plan = I.folderPlan([['Photos', 'Mariage'], ['Photos', 'Vacances', '1962', 'Été'], ['Photos']], existing, {newId});
        assert.deepEqual(plan.data.folders.map(f => [f.id, f.name, f.parent]), [['f_old', 'Photos', null], ['f_n1', 'Mariage', 'f_old'], ['f_n2', 'Vacances', 'f_old'], ['f_n3', '1962 › Été', 'f_n2']]);
        assert.deepEqual(plan.created, ['f_n1', 'f_n2', 'f_n3']); assert.equal(plan.folderOf.get('Photos/Vacances/1962/Été'), 'f_n3'); assert.equal(plan.folderOf.get('Photos'), 'f_old');
        assert.equal(existing.folders.length, 1, 'le rangement d’avant n’est pas touché');
        const lim = I.folderPlan(Array.from({length: 10}, (_, i) => [`D${i}`]), null, {newId, maxFolders: 4}); assert.equal(lim.data.folders.length, 4); assert.equal(lim.folderOf.size, 4);
        assert.deepEqual(I.tagsOf(['Photos', ' Mariage ', 'Photos']), ['Photos', 'Mariage']);
    });

    /* ═════════ 2. l'application de bureau ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-idos-'));
    await t('bureau : le parcours ne suit aucun lien symbolique (fichier ou dossier), laisse les cachés ; rien n’est lu hors du dossier', async () => {
        const base = path.join(tmp, 'bureau'), dir = path.join(base, 'Album'), out = path.join(base, 'Ailleurs');
        fs.mkdirSync(path.join(dir, 'Sous'), {recursive: true}); fs.mkdirSync(out);
        fs.writeFileSync(path.join(dir, 'a.png'), png('a')); fs.writeFileSync(path.join(dir, 'Sous', 'b.png'), png('b')); fs.writeFileSync(path.join(dir, '.cache'), 'x');
        fs.writeFileSync(path.join(out, 'secret.png'), png('secret'));
        fs.symlinkSync(out, path.join(dir, 'lien-dossier')); fs.symlinkSync(path.join(out, 'secret.png'), path.join(dir, 'lien.png'));
        const s = EF.scanFolder(dir);
        assert.deepEqual(s.files.map(f => f.rel), ['a.png', 'Sous/b.png']);
        assert.deepEqual(s.skipped.map(x => x.rel).sort(), ['.cache', 'lien-dossier', 'lien.png']);
        assert.ok(s.skipped.filter(x => /lien/.test(x.rel)).every(x => /lien/.test(x.why)));
        assert.deepEqual(EF.readInside(s.root, 'Sous/b.png'), png('b'));
        for (const bad of ['../Ailleurs/secret.png', 'lien.png', 'lien-dossier/secret.png', path.join(out, 'secret.png'), 'Sous/../../Ailleurs/secret.png', 'a.exe', '']) assert.throws(() => EF.readInside(s.root, bad), undefined, bad);
    });

    /* ═════════ 3. la page ═════════ */
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    fs.writeFileSync(path.join(tmp, 'media', 'deja.png'), png('déjà là'));
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Anselme','VERDALIN','male','deceased',1)");
$pdo->exec("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(1,'Déjà là','deja.png','deja.png','image')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    // le dossier à importer
    const D = path.join(tmp, 'Photos VERDALIN');
    const put = (rel, b) => { fs.mkdirSync(path.dirname(path.join(D, rel)), {recursive: true}); fs.writeFileSync(path.join(D, rel), b); };
    put('portrait.png', png('portrait')); put('Mariage/sortie.png', png('sortie')); put('Mariage/sortie (copie).png', png('sortie'));
    put('Vacances/1962/Ete/plage.jpg', JPG('plage')); // (Playwright envoie vide un fichier dont le chemin a un accent : un nom sans accent ici) put('Actes/naissance.pdf', Buffer.from('%PDF-1.4\n% acte\n%%EOF\n'));
    put('Mariage/lettre.docx', Buffer.from('PK\x03\x04 word')); put('faux.png', Buffer.from('ce n’est pas une image')); put('vide.png', Buffer.alloc(0)); put('deja-la.png', png('déjà là'));

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const p = await (await browser.newContext({viewport: {width: 1280, height: 900}})).newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_IMPORT_DOSSIER && window.LCNDA_EXT?.onglets?.documents, null, {timeout: 30000});
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const docs = () => p.evaluate(async () => (await window.LCNDA_APP.api('onglets', {op: 'documents'})).documents.map(d => d.title).sort());

        await t('serveur : lot_dup_check trouve un fichier déjà dans les médias (même taille, même empreinte), pas un autre', async () => {
            const h = b => crypto.createHash('sha256').update(b).digest('hex');
            const r = await post('lot_dup_check', {items: [{size: png('déjà là').length, sha256: h(png('déjà là'))}, {size: png('autre').length, sha256: h(png('autre'))}, {size: 3, sha256: 'pas-une-empreinte'}]});
            assert.deepEqual(r.dups, {[h(png('déjà là'))]: 1});
        });

        await p.evaluate(() => { localStorage.setItem('genealogie-menu-documents', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); location.hash = '#documents'; });
        await p.waitForSelector('#workspace [data-ong-importdir]', {timeout: 20000});
        const choose = async () => {
            await p.click('#workspace [data-ong-importdir]'); await p.waitForSelector('dialog.idos[open] [data-idos-pick]');
            const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('dialog.idos[open] [data-idos-pick]')]);
            assert.ok(fc.isMultiple()); await fc.setFiles(D);
            await p.waitForSelector('dialog.idos[open] .idos-groups', {timeout: 20000});
        };
        await t('page : « 📁 Importer un dossier » → le dossier et ses sous-dossiers ; par sous-dossier, doublons, laissés de côté et pourquoi', async () => {
            await choose();
            if (process.env.SHOT) await p.screenshot({path: process.env.SHOT + '-apercu.png'});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.idos[open]');
                return {sum: d.querySelector('.idos-sum').textContent, rows: [...d.querySelectorAll('.idos-row:not(.idos-head)')].map(x => [...x.children].map(c => c.textContent.trim())),
                    det: [...d.querySelectorAll('.idos-det')].map(x => x.textContent.replace(/\s+/g, ' ')), go: d.querySelector('[data-idos-go]').textContent}; });
            if (!/4 fichiers à importer/.test(r.sum)) console.log(JSON.stringify(r.rows), JSON.stringify(fs.readdirSync(D, {recursive: true})), await p.evaluate(() => window.__idosDbg));
            assert.match(r.sum, /4 fichiers à importer/); assert.match(r.sum, /2 doublons/); assert.match(r.sum, /3 laissés de côté/);
            assert.deepEqual(r.rows, [['📁 Photos VERDALIN', '1', '1', '2'], ['📁 Photos VERDALIN/Actes', '1', '—', '—'], ['📁 Photos VERDALIN/Mariage', '1', '1', '1'], ['📁 Photos VERDALIN/Vacances/1962/Ete', '1', '—', '—']]);
            assert.match(r.det[0], /sortie( \(copie\))?\.png — identique à Photos VERDALIN\/Mariage\/sortie( \(copie\))?\.png/); assert.match(r.det[0], /deja-la\.png — déjà dans les médias/);
            assert.match(r.det[1], /lettre\.docx — format Word non accepté/); assert.match(r.det[1], /faux\.png — le contenu ne correspond pas/); assert.match(r.det[1], /vide\.png — fichier vide/);
            assert.match(r.go, /Importer 4 fichiers/);
        });
        let ids = [];
        await t('page : import (barre de progression) ; les sous-dossiers deviennent des 📁 dossiers de Documents (3 niveaux)', async () => {
            await p.click('dialog.idos[open] [data-idos-mode="folders"]');
            await p.click('dialog.idos[open] [data-idos-go]');
            await p.waitForFunction(() => !document.querySelector('dialog.idos[open]'), null, {timeout: 30000});
            await p.waitForFunction(() => /4 fichiers importés depuis « Photos VERDALIN »/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 10000});
            assert.deepEqual(await docs(), ['Déjà là', 'naissance', 'plage', 'portrait', 'sortie']);
            const sf = await p.evaluate(() => { const d = window.LCNDA_SIDE_FOLDERS.read('document'); const path = id => { const o = []; let f = d.folders.find(x => x.id === id); while (f) { o.unshift(f.name); f = d.folders.find(x => x.id === f.parent); } return o.join(' / '); };
                return {folders: d.folders.length, of: Object.fromEntries(Object.entries(d.of).map(([k, v]) => [k, path(v)]))}; });
            const byTitle = await p.evaluate(async () => Object.fromEntries((await window.LCNDA_APP.api('onglets', {op: 'documents'})).documents.map(d => [d.title, String(d.id)])));
            ids = ['naissance', 'plage', 'portrait', 'sortie'].map(x => Number(byTitle[x]));
            assert.equal(sf.of[byTitle.portrait], 'Photos VERDALIN'); assert.equal(sf.of[byTitle.sortie], 'Photos VERDALIN / Mariage');
            assert.equal(sf.of[byTitle.plage], 'Photos VERDALIN / Vacances / 1962 › Ete'); assert.equal(sf.of[byTitle.naissance], 'Photos VERDALIN / Actes');
            assert.equal(sf.folders, 5);
        });
        await t('page : « ↶ Annuler » retire tout le lot et les dossiers créés', async () => {
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /Photos VERDALIN/.test(x.textContent))?.querySelector('button')?.click());
            await p.waitForFunction(() => /Annulé/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 15000});
            assert.deepEqual(await docs(), ['Déjà là']);
            assert.deepEqual(await p.evaluate(() => window.LCNDA_SIDE_FOLDERS.read('document').folders.length), 0);
            const files = fs.readdirSync(path.join(tmp, 'media')).filter(f => /^[a-f0-9]{32}\./.test(f)); assert.deepEqual(files, [], 'les fichiers copiés sont effacés');
        });
        await t('page : « 🏷 Étiquettes » : un nom de dossier par étiquette', async () => {
            await choose();
            await p.click('dialog.idos[open] [data-idos-mode="tags"]'); await p.click('dialog.idos[open] [data-idos-go]');
            await p.waitForFunction(() => !document.querySelector('dialog.idos[open]'), null, {timeout: 30000});
            await p.waitForFunction(() => /4 fichiers importés/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 10000});
            const labels = (await p.evaluate(async () => (await window.LCNDA_APP.api('my_lists')).labels.map(l => l.name))).sort();
            for (const l of ['Photos VERDALIN', 'Mariage', 'Vacances', '1962', 'Ete', 'Actes']) assert.ok(labels.includes(l), `${l} dans ${labels}`);
            assert.equal(await p.evaluate(() => Object.keys(window.LCNDA_SIDE_FOLDERS.read('document').of).length), 0, 'pas de dossier en mode étiquettes');
            assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-import-dossier-rangement')), 'tags', 'le choix est retenu');
        });
        await t('page : un deuxième import du même dossier ne remet rien (tout est déjà dans les médias)', async () => {
            await choose();
            const r = await p.evaluate(() => ({sum: document.querySelector('dialog.idos[open] .idos-sum').textContent, go: document.querySelector('dialog.idos[open] [data-idos-go]').hidden}));
            assert.match(r.sum, /0 fichier à importer/); assert.ok(r.go, 'pas de bouton « Importer »');
            await p.click('dialog.idos[open] .modal-actions [data-idos-x]');
        });
        await t('largeur de téléphone : la fenêtre et sa liste tiennent sans défilement horizontal', async () => {
            await p.setViewportSize({width: 375, height: 760}); await choose();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.idos[open]'); return {w: d.getBoundingClientRect().width, sw: document.documentElement.scrollWidth, gw: d.querySelector('.idos-groups').scrollWidth - d.querySelector('.idos-groups').clientWidth}; });
            assert.ok(r.w <= 375 && r.sw <= 380 && r.gw <= 1, JSON.stringify(r));
            await p.click('dialog.idos[open] .modal-actions [data-idos-x]'); await p.setViewportSize({width: 1280, height: 900});
        });
        await t('mode consultation : pas de bouton, et la fenêtre refuse de s’ouvrir', async () => {
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.onglets.documents.render(); });
            await sleep(400);
            assert.equal(await p.$('#workspace [data-ong-importdir]'), null);
            assert.equal(await p.evaluate(() => window.LCNDA_IMPORT_DOSSIER.open()), null); assert.equal(await p.$('dialog.idos[open]'), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec sur ${passed + fails}` : `L’import d’un dossier marche (${passed} essais).`);
    process.exit(fails ? 1 : 0);
})();
