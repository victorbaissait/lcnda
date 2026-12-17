#!/usr/bin/env node
/* 🧰 Petits outils (A) : la page (recherche, ⭐ favoris, registre ext.petitsOutils.add), 🎞 Faiseur de GIF, 😂 Mèmes, 🔤 Outils texte
 *  (assets/js/app-petits-outils*.js, assets/css/petits-outils.css ; maquette docs/design/petits-outils.html).
 *  1. Dans Node : l'encodeur GIF commun (délais par image, couleurs, tramage, tours) ; nettoyer, accents, majuscules, compter.
 *  2. Navigateur 1440 : la page liste les outils qui existent (pas de lien mort), recherche, ⭐, un outil inscrit par un autre fichier ;
 *     le faiseur de GIF fabrique un vrai GIF / APNG / WebP (signatures, délais) ; ⧉ × ↶ ; le mème (Anton chargée, PNG, JPG) ;
 *     comparer 3 textes (mot à mot, ✓ garder, la majorité), côte à côte à deux ; nettoyer.
 *  3. 390 px et sombre : rien ne déborde ; consultation 🔒 : pas de mèmes ; aucune erreur, aucune requête hors de l'app.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   flock …/browser.lock node tests/test-petits-outils-a.js */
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

(async () => {
    /* ═════ 1. Node ═════ */
    const EX = require('../assets/js/heritage-anim-export.js');
    const TT = require('../assets/js/app-petits-outils-texte.js');
    await t('Node : GIF commun — délais par image, nombre de tours, 32 couleurs, tramage ; sans option, le même fichier', () => {
        const w = 16, h = 8, fr = k => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = (i * 13 + k * 40) & 255; d[i * 4 + 1] = (i * 7) & 255; d[i * 4 + 2] = (k * 90) & 255; d[i * 4 + 3] = 255; } return d; };
        const frames = [fr(0), fr(1), fr(2)];
        const a = EX.gif({w, h, frames, delay: 8, loop: true}), b = EX.gif({w, h, frames, delay: 8, loop: true, colors: 256, dither: false, delays: null, loops: 0});
        assert.strictEqual(Buffer.from(a.slice(0, 6)).toString(), 'GIF89a');
        assert.deepStrictEqual(Buffer.from(a), Buffer.from(b), 'options par défaut : même fichier');
        const c = EX.gif({w, h, frames, delays: [10, 50, 200], loop: true, loops: 2, colors: 32, dither: true});
        const gce = []; for (let i = 0; i < c.length - 5; i++) if (c[i] === 0x21 && c[i + 1] === 0xF9 && c[i + 2] === 4) gce.push(c[i + 4] | (c[i + 5] << 8));
        assert.deepStrictEqual(gce, [10, 50, 200], 'un délai par image');
        const ns = Buffer.from(c).indexOf('NETSCAPE2.0'); assert.ok(ns > 0); assert.strictEqual(c[ns + 13] | (c[ns + 14] << 8), 2, '3 fois = 2 tours en plus');
        const once = EX.gif({w, h, frames, loop: false}); assert.strictEqual(Buffer.from(once).indexOf('NETSCAPE2.0'), -1, '1 fois : pas de boucle');
        const p32 = EX.palette([fr(0), fr(1)], 32); const used = new Set(); for (let x = 0; x < 32768; x++) used.add(p32.lut[x]); assert.ok(used.size <= 32, `≤ 32 couleurs utilisées (${used.size})`);
    });
    await t('Node : nettoyer (espaces, lignes coupées, césures), accents, majuscules, compter', () => {
        assert.strictEqual(TT.clean('Pierre  MAZAUD,  né\nà VALOMBRE le 3 mars.\n\n\n\nJean-Bap-\ntiste DURAND'), 'Pierre MAZAUD, né à VALOMBRE le 3 mars.\n\nJean-Baptiste DURAND');
        assert.strictEqual(TT.unaccent('Élise Lacombe, sœur, née à Pézénas'), 'Elise Lacombe, soeur, nee a Pezenas');
        assert.strictEqual(TT.caseOf('jeanne lacombe', 'title'), 'Jeanne Lacombe');
        assert.strictEqual(TT.caseOf('PIERRE EST NÉ. IL VIT.', 'sentence'), 'Pierre est né. Il vit.');
        assert.strictEqual(TT.caseOf('durand', 'upper'), 'DURAND');
        const c = TT.counts('Pierre MAZAUD est né.\n\nIl a vécu à VALOMBRE.'); assert.strictEqual(c.words, 9); assert.strictEqual(c.paragraphs, 2); assert.strictEqual(c.sentences, 2);
    });

    /* ═════ 2. le serveur et le navigateur ═════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-petits-outils-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Jeanne','LACOMBE','female','deceased'),('Louis','DURAND','male','living')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [];
    const watch = (p, tag) => {
        p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
        p.on('dialog', d => { errs.push(`${tag} : dialogue du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
        p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/(tile\.openstreetmap\.org|server\.arcgisonline\.com)\//.test(u)) outside.push(`${tag} : ${u}`); }); // les fonds de carte du tableau de bord (hors de ces outils) ne comptent pas
    };
    const ready = p => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.petitsOutils?.open && window.LCNDA_EXT?.gifMaker && window.LCNDA_EXT?.memes && window.LCNDA_EXT?.textTools?.open && window.LCNDA_EXT?.txCompare?.merge, null, {timeout: 30000});
    const overflow = p => p.evaluate(() => { const d = document.querySelector('dialog.po-dlg[open]'); if (!d) return 'pas de fenêtre'; const out = []; if (d.scrollWidth > d.clientWidth + 1) out.push(`fenêtre ${d.scrollWidth} > ${d.clientWidth}`); if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page'); d.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.po-strip,.po-cmp')) out.push(`${e.tagName}.${e.className} ${Math.round(r.right)}`); }); return out.slice(0, 5).join(' ; '); });
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(150));
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p, '1440');
        await p.goto(base); await ready(p); await sleep(800);

        await t('🧰 la page : groupes, chaque outil montré s’ouvre (aucun lien mort), recherche, carré 🧰 caché au départ', async () => {
            const r = await p.evaluate(() => { const E = window.LCNDA_EXT; return {list: E.petitsOutils.list().map(o => o.key), carre: !!E.carres?.byId?.('petits_outils'), off: !!document.getElementById('tb-go-act_petits_outils')?.hasAttribute('data-tb-off')}; });
            for (const k of ['calculette', 'dates', 'monnaies', 'doublons_images', 'comparer_photos', 'mesurer', 'capture', 'minuteur', 'distances', 'signatures', 'scanner', 'gif', 'memes', 'texte']) assert.ok(r.list.includes(k), 'outil ' + k);
            assert.strictEqual(r.carre, true, 'carré 🧰 inscrit'); assert.strictEqual(r.off, true, 'caché au départ');
            await p.evaluate(() => { window.LCNDA_EXT.petitsOutils.add({key: 'essai_b', group: 'textes', icon: '▦', title: 'Outil VALOMBRE', desc: 'inscrit par un autre fichier', open: () => { window.__essaiB = 1; }}); window.LCNDA_EXT.petitsOutils.add({key: 'absent', title: 'Absent', when: () => false, open: () => {}}); });
            await p.evaluate(() => { const b = document.createElement('button'); b.dataset.petitsOutilsOpen = ''; b.id = 'po-essai'; document.body.appendChild(b); }); await p.click('#po-essai'); await sleep(200);
            const ui = await p.evaluate(() => { const d = document.querySelector('dialog.po-hub[open]'); return {open: !!d, groups: [...d.querySelectorAll('.po-grp')].map(g => g.textContent), keys: [...d.querySelectorAll('[data-po-open]')].map(b => b.dataset.poOpen), desc: [...d.querySelectorAll('.po-tool-go small')].every(s => s.textContent.trim())}; });
            assert.strictEqual(ui.open, true); assert.ok(ui.groups.length >= 4, ui.groups.join(', '));
            assert.ok(ui.keys.includes('essai_b') && !ui.keys.includes('absent'), 'inscrit montré, absent caché');
            assert.ok(ui.desc, 'chaque outil a sa ligne');
            await p.fill('dialog.po-hub [data-po-q]', 'gif'); await sleep(100);
            const found = await p.$$eval('dialog.po-hub [data-po-open]', bs => bs.map(b => b.dataset.poOpen)); assert.ok(found.includes('gif') && !found.includes('calculette'), found.join(','));
            await p.fill('dialog.po-hub [data-po-q]', 'Républicain'); await sleep(100); assert.ok((await p.$$eval('dialog.po-hub [data-po-open]', bs => bs.map(b => b.dataset.poOpen))).includes('dates'), '« Républicain » → dates (sans accents ni majuscules)');
            await p.fill('dialog.po-hub [data-po-q]', ''); await sleep(100);
            await p.click('dialog.po-hub [data-po-fav="texte"]'); await sleep(150);
            const fav = await p.evaluate(() => ({first: document.querySelector('dialog.po-hub .po-grp')?.textContent || '', inFav: document.querySelector('dialog.po-hub .po-tools [data-po-key]')?.dataset.poKey, saved: JSON.parse(localStorage.getItem('genealogie-petits-outils') || '{}').fav}));
            assert.ok(/⭐/.test(fav.first) && fav.inFav === 'texte' && fav.saved.includes('texte'), JSON.stringify(fav));
            await p.click('dialog.po-hub [data-po-open="essai_b"]'); await sleep(150);
            assert.strictEqual(await p.evaluate(() => window.__essaiB === 1 && !document.querySelector('dialog.po-hub[open]')), true, 'ouvre l’outil et ferme la page');
            await p.evaluate(() => window.LCNDA_EXT.petitsOutils.open()); await sleep(150); await p.click('dialog.po-hub [data-po-open="calculette"]'); await sleep(400);
            assert.strictEqual(await p.evaluate(() => !!window.LCNDA_EXT.calculator.isOpen()), true, 'la calculette (existante) s’ouvre');
            await p.evaluate(() => window.LCNDA_EXT.calculator.close());
        });

        // des images de test, faites dans la page
        const imgs = await p.evaluate(() => [['#c0392b', 'MAZAUD'], ['#2f6db5', 'LACOMBE'], ['#1a7f37', 'DURAND']].map(([c, n]) => { const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 320, 240); gr.addColorStop(0, c); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, 320, 240); g.fillStyle = '#000'; g.font = '30px serif'; g.fillText(n, 20, 120); return {src: cv.toDataURL('image/png'), name: n}; }));

        await t('🎞 faiseur de GIF : vrai GIF (délais par image, 32 couleurs), ⧉ × ↶, estimation ; APNG et WebP animés', async () => {
            await p.evaluate(im => window.LCNDA_EXT.gifMaker.open({images: im}), imgs); await sleep(1200);
            const st = await p.evaluate(() => { const d = document.querySelector('dialog.po-gif[open]'); return {n: d._gif.frames.length, strip: d.querySelectorAll('.po-fr[data-i]').length, info: d.querySelector('[data-gf-info]').textContent, prev: !!d.querySelector('[data-gf-prev] img'), hints: d.querySelectorAll('.po-hint').length, adv: d.querySelector('details.po-adv').open}; });
            assert.strictEqual(st.n, 3); assert.strictEqual(st.strip, 3); assert.ok(/≈/.test(st.info), 'poids estimé : ' + st.info); assert.ok(st.prev, 'aperçu'); assert.ok(st.hints >= 8, 'lignes ✓ · ✗'); assert.strictEqual(st.adv, false, 'réglages avancés fermés au départ');
            await p.click('dialog.po-gif [data-gf-dup="0"]'); await p.click('dialog.po-gif [data-gf-del="3"]'); await sleep(200);
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.po-gif')._gif.frames.length), 3);
            const undo = await p.$('.toast button, [data-undo], .undo-toast button'); if (undo) { await undo.click().catch(() => {}); await sleep(200); }
            await p.evaluate(() => { const d = document.querySelector('dialog.po-gif'); const f = d._gif.frames; while (f.length > 3) f.pop(); f[0].dur = .1; f[1].dur = .5; f[2].dur = 2; d._gif.strip(); });
            await p.evaluate(() => { document.querySelector('dialog.po-gif details.po-adv').open = true; }); await p.click('dialog.po-gif [data-gf-colors="32"]'); await p.click('dialog.po-gif [data-gf-size="320"]');
            const hint = await p.$eval('dialog.po-gif [data-hint-of="colors"]', e => e.textContent); assert.ok(/✓.*·.*✗/.test(hint), hint);
            const g = await p.evaluate(async () => { const d = document.querySelector('dialog.po-gif'), r = await d._gif.make({out: 'gif'}), b = new Uint8Array(await r.blob.arrayBuffer()), dl = []; for (let i = 0; i < b.length - 5; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 4) dl.push(b[i + 4] | (b[i + 5] << 8)); return {sig: String.fromCharCode(...b.slice(0, 6)), w: b[6] | (b[7] << 8), dl, size: b.length}; });
            assert.strictEqual(g.sig, 'GIF89a'); assert.strictEqual(g.w, 320); assert.deepStrictEqual(g.dl, [10, 50, 200], 'durées par image');
            const ap = await p.evaluate(async () => { const r = await document.querySelector('dialog.po-gif')._gif.make({out: 'apng'}), b = new Uint8Array(await r.blob.arrayBuffer()), s = new TextDecoder('latin1').decode(b); return {png: b[1] === 0x50 && b[2] === 0x4E, actl: s.indexOf('acTL') > 0, fctl: s.split('fcTL').length - 1, fdat: s.indexOf('fdAT') > 0, ext: r.ext}; });
            assert.ok(ap.png && ap.actl && ap.fdat && ap.fctl === 3 && ap.ext === 'png', JSON.stringify(ap));
            const wp = await p.evaluate(async () => { const c = document.createElement('canvas'); if (!c.toDataURL('image/webp').startsWith('data:image/webp')) return {skip: true}; const r = await document.querySelector('dialog.po-gif')._gif.make({out: 'webp'}), b = new Uint8Array(await r.blob.arrayBuffer()), s = new TextDecoder('latin1').decode(b); return {riff: s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP', anim: s.indexOf('ANIM') > 0, anmf: s.split('ANMF').length - 1, size: new DataView(b.buffer).getUint32(4, true) + 8 === b.length}; });
            if (!wp.skip) assert.ok(wp.riff && wp.anim && wp.anmf === 3 && wp.size, JSON.stringify(wp));
            // une vraie image lisible par le navigateur
            const ok = await p.evaluate(async () => { const r = await document.querySelector('dialog.po-gif')._gif.make({out: 'gif'}); return new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); i.src = URL.createObjectURL(r.blob); }); });
            assert.strictEqual(ok, 320, 'le GIF s’ouvre');
            await p.click('dialog.po-gif [data-gf="make"]'); await sleep(1500);
            assert.strictEqual(await p.$eval('dialog.po-gif [data-gf="dl"]', b => b.disabled), false, '⤓ prêt');
            await closeAll(p);
        });

        await t('😂 mèmes : Anton (fichier de l’app), Impact seulement si installée, textes, PNG et JPG, texte en plus', async () => {
            await p.evaluate(im => window.LCNDA_EXT.memes.open({src: im.src, name: 'Mème MAZAUD', top: 'Quand tu trouves enfin', bottom: 'l’acte de 1782'}), imgs[0]); await sleep(800);
            const r = await p.evaluate(async () => { const d = document.querySelector('dialog.po-meme[open]'), cv = d.querySelector('canvas'); const px = cv.getContext('2d').getImageData(cv.width / 2 - 60, 6, 120, 30).data; let white = 0, black = 0; for (let i = 0; i < px.length; i += 4) { if (px[i] > 240 && px[i + 1] > 240 && px[i + 2] > 240) white++; if (px[i] < 20 && px[i + 1] < 20 && px[i + 2] < 20) black++; }
                const png = new Uint8Array(await (await d._meme.blob('image/png')).arrayBuffer()), jpg = new Uint8Array(await (await d._meme.blob('image/jpeg', .9)).arrayBuffer());
                return {anton: document.fonts.check('30px "LCNDA Anton"'), white, black, png: png[1] === 0x50 && png[2] === 0x4E && png[3] === 0x47, jpg: jpg[0] === 0xFF && jpg[1] === 0xD8, impactBtn: d.querySelector('[data-mm-font="impact"]').disabled, impact: window.LCNDA_EXT.memes.impactInstalled(), hint: d.querySelector('[data-hint-of="font"]').textContent}; });
            assert.ok(r.anton, 'Anton chargée'); assert.ok(r.white > 20 && r.black > 20, `texte blanc bordé de noir (${r.white}/${r.black})`); assert.ok(r.png && r.jpg, 'PNG et JPG');
            assert.strictEqual(r.impactBtn, !r.impact, 'Impact proposée seulement si installée'); assert.ok(/✓.*✗/.test(r.hint));
            await p.click('dialog.po-meme [data-mm="extra"]'); await sleep(100); await p.click('dialog.po-meme [data-mm-style="bubble"]'); await sleep(100);
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.po-meme')._meme.state.extras.length), 1);
            const fontReq = await p.evaluate(() => performance.getEntriesByType('resource').filter(e => /anton/.test(e.name)).map(e => e.name)); assert.ok(fontReq.every(u => u.includes('assets/fonts/anton/')), 'police de l’app : ' + fontReq.join(','));
            await closeAll(p);
        });

        await t('🔤 comparer 3 textes (mot à mot, couleurs, ✓ garder, la majorité) ; à deux, côte à côte ; nettoyer avec ↶', async () => {
            const texts = [{name: 'Lecture 1', text: 'Le 3 mars 1782 est né Pierre MAZAUD fils de Jean et de Jeanne LACOMBE'}, {name: 'Lecture 2', text: 'Le 3 mars 1782 est né Pierre MASAUD fils de Jean et de Jeanne LACOMBE'}, {name: 'Lecture 3', text: 'Le 5 mars 1782 est né Pierre MAZAUD fils de Jean et de Jeanne LACOMBE'}];
            await p.evaluate(x => window.LCNDA_EXT.textTools.open({texts: x}), texts); await sleep(300);
            await p.click('dialog.po-txt [data-tx="run"]'); await sleep(200);
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.po-txt'); return {diffs: d.querySelectorAll('.po-diff').length, vars: d.querySelectorAll('.po-var').length, sum: d.querySelector('[data-tx-sum]').textContent, merged: d.querySelector('[data-tx-merged]').value, colors: new Set([...d.querySelectorAll('.po-legend .po-dot')].map(e => e.style.background)).size}; });
            assert.strictEqual(r.diffs, 2, r.sum); assert.strictEqual(r.vars, 4); assert.strictEqual(r.colors, 3, 'une couleur par texte'); assert.ok(r.merged.startsWith('Le 3 mars'));
            await p.click('dialog.po-txt [data-tx-pick$=":2"]'); await sleep(100);
            assert.ok((await p.$eval('dialog.po-txt [data-tx-merged]', e => e.value)).startsWith('Le 5 mars'), '✓ garder la version du texte C');
            await p.click('dialog.po-txt [data-tx="major"]'); await sleep(100);
            assert.strictEqual(await p.$eval('dialog.po-txt [data-tx-merged]', e => e.value), texts[0].text, 'la majorité');
            await p.click('dialog.po-txt [data-tx-del="2"]'); await sleep(100); await p.click('dialog.po-txt [data-tx="run"]'); await p.click('dialog.po-txt [data-tx-view="side"]'); await sleep(100);
            assert.ok(await p.evaluate(() => !!document.querySelector('dialog.po-txt .po-side2 del') && !!document.querySelector('dialog.po-txt .po-side2 ins')), 'côte à côte (UI.versionsDiff)');
            await p.click('dialog.po-txt [data-tx-tab="clean"]'); await p.fill('dialog.po-txt [data-tx-work]', 'Jeanne   LACOMBE  née\nà VALOMBRE'); await p.click('dialog.po-txt [data-tx-op="clean"]'); await sleep(100);
            assert.strictEqual(await p.$eval('dialog.po-txt [data-tx-work]', e => e.value), 'Jeanne LACOMBE née à VALOMBRE');
            assert.ok(/4 mots|5 mots/.test(await p.$eval('dialog.po-txt [data-tx-count]', e => e.textContent)));
            await closeAll(p);
        });

        await t('les outils existants gardent leur place : bouton 🧰 dans Outils de modification, ⌘K « petits_outils »', async () => {
            await p.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'edit_tools'; return window.LCNDA_APP.setModule('listes'); }); await sleep(1500);
            assert.strictEqual(await p.evaluate(() => !!document.querySelector('.h-et-page [data-petits-outils-open]')), true, 'bouton dans Outils de modification');
            assert.ok(/petits_outils/.test(fs.readFileSync(path.join(root, 'assets/js/heritage-shortcuts.js'), 'utf8')));
        });
        await ctx.close();

        /* ═════ 3. 390 px, sombre ═════ */
        const ctx2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
        await ctx2.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} });
        const q = await ctx2.newPage(); watch(q, '390 sombre');
        await q.goto(base); await ready(q); await sleep(800);
        await t('390 px et sombre : la page, le GIF, le mème, les textes ne débordent pas', async () => {
            for (const [name, fn] of [['page', () => window.LCNDA_EXT.petitsOutils.open()], ['gif', () => window.LCNDA_EXT.gifMaker.open()], ['meme', () => window.LCNDA_EXT.memes.open()], ['texte', () => window.LCNDA_EXT.textTools.open()]]) {
                await q.evaluate(fn); await sleep(600); if (name === 'gif') await q.evaluate(() => { document.querySelector('dialog.po-gif details.po-adv').open = true; }); await sleep(100);
                const o = await overflow(q); assert.strictEqual(o, '', `${name} : ${o}`);
                await closeAll(q);
            }
        });
        await ctx2.close();

        /* ═════ consultation 🔒 ═════ */
        kioskOn(true);
        const ctx3 = await browser.newContext({viewport: {width: 1280, height: 860}});
        const k = await ctx3.newPage(); watch(k, 'consultation');
        await k.goto(base); await ready(k); await sleep(600);
        await t('consultation 🔒 : pas de mèmes, rien qui modifie ; les outils texte sans « Prendre dans l’app » ni « Garder »', async () => {
            const r = await k.evaluate(() => ({kiosk: document.body.classList.contains('is-kiosk'), list: window.LCNDA_EXT.petitsOutils.list().map(o => o.key)}));
            assert.ok(r.kiosk); assert.ok(!r.list.includes('memes'), 'pas de mèmes'); assert.ok(!r.list.includes('capture') && !r.list.includes('doublons_images'), 'rien qui modifie');
            await k.evaluate(() => window.LCNDA_EXT.memes.open()); await sleep(200); assert.strictEqual(await k.evaluate(() => !!document.querySelector('dialog.po-meme[open]')), false);
            await k.evaluate(() => window.LCNDA_EXT.textTools.open()); await sleep(200);
            assert.strictEqual(await k.evaluate(() => !document.querySelector('dialog.po-txt [data-tx-from]') && !document.querySelector('dialog.po-txt [data-tx="keep"]')), true);
        });
        await ctx3.close(); kioskOn(false);

        await t('aucune erreur JavaScript, aucune requête hors de l’app', async () => {
            assert.deepStrictEqual(errs, []); assert.deepStrictEqual(outside, []);
        });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `\n✗ ${fails} essai(s) en échec` : '\n✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
