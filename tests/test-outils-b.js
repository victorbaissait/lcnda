#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Petits outils, lot B — node tests/test-outils-b.js (navigateur : flock …/browser.lock node tests/test-outils-b.js)
 *   ▦ QR : l'encodeur ext.qr (heritage-qr.js) jusqu'à la version 40, niveaux L/M/Q/H, relu par jsQR (livré) ; les anciens appels inchangés ;
 *     la fenêtre : 1 500 caractères, ⤓ PNG / SVG (signature et taille), contraste, 🖨 ;
 *   📷 Lire : une photo d'un QR → le texte, ⧉, ↗, 📝 ; le message « codes-barres » sans lecteur intégré ;
 *   👁 Regarder : image, PDF, CSV, .docx, .ged (résumé), .html isolé (aucun script ne tourne), .zip (liste, puis un élément) ;
 *     « ＋ Ajouter à mes documents » (↶ Annuler) ; rien n'est rangé sans clic ;
 *   🔢 Numéros : Sosa ↔ d'Aboville de la même personne, racine d'Aboville le temps du calcul, romains, 7bre → septembre ;
 *   🎨 Palette : les couleurs d'une image, « Utiliser dans mes couleurs » (↶ Annuler), nuancier PNG ;
 *   ⏳ Compte à rebours : plusieurs, sonnerie (WebAudio) à la fin, continue après un changement d'écran et un rechargement ;
 *   🎙 Transcrire : modèle choisi sur l'ordinateur (faux modèle « lmgg » + faux moteur), passages avec l'heure, .srt, note ;
 *     le vrai moteur whisper.cpp (WebAssembly livré) se charge sans Internet et refuse proprement un faux modèle ;
 *   🧰 les 7 outils inscrits dans la page Petits outils ; 1440 / 390 px, clair / sombre ; consultation ; aucune requête externe ;
 *   aucune erreur dans la page. Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-b-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
let failed = 0, count = 0;
let beforeEach = null;
const t = async (name, fn) => { if (process.env.OB_ONLY && !new RegExp(process.env.OB_ONLY).test(name)) return; if (beforeEach) await beforeEach().catch(() => {}); try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    /* ═════ Node : l'encodeur de QR, relu par jsQR ═════ */
    global.window = {};
    require('../assets/js/heritage-qr.js');
    const jsQR = require('../assets/vendor/jsqr/jsQR.js');
    const Q = global.window.LCNDA_EXT.qr;
    const decode = (text, ecc) => { const q = Q.encode(text, { ecc, maxVersion: 40 }), sc = 3, z = 4, N = (q.size + 2 * z) * sc, d = new Uint8ClampedArray(N * N * 4);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const mx = Math.floor(x / sc) - z, my = Math.floor(y / sc) - z, dark = mx >= 0 && my >= 0 && mx < q.size && my < q.size && q.modules[my][mx], i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = dark ? 0 : 255; d[i + 3] = 255; }
        const r = jsQR(d, N, N); return { ok: !!r && r.data === text, v: q.version, ecc: q.ecc }; };
    await t('QR : versions 1 à 40, niveaux L / M / Q / H, chaque code relu par jsQR (y compris la version 32)', () => {
        const txt = n => Array.from({ length: n }, (_, i) => 'MAZAUD-1768/'[i % 12]).join('');
        const seen = new Set();
        for (const e of ['L', 'M', 'Q', 'H']) for (const n of [1, 40, 213, 600, 1200, Q.maxBytes(e, { maxVersion: 40 })]) { if (n > Q.maxBytes(e, { maxVersion: 40 })) continue; const r = decode(txt(n), e); assert.ok(r.ok, `${e} ${n} → v${r.v}`); assert.equal(r.ecc, e); seen.add(r.v); }
        assert.ok(seen.has(40)); assert.deepEqual(['L', 'M', 'Q', 'H'].map(e => Q.maxBytes(e, { maxVersion: 40 })), [2953, 2331, 1663, 1273]);
        assert.ok(decode('Né à Tulle — « VALOMBRE » ✓', 'H').ok, 'UTF-8');
        assert.equal(Q.encode(txt(1500), { ecc: 'M', maxVersion: 40 }).version, 32); assert.ok(decode(txt(1500), 'M').ok, 'version 32');
        assert.throws(() => Q.encode(txt(2954), { ecc: 'L', maxVersion: 40 }), /Trop long/);
    });
    await t('QR : les anciens appels ne changent pas (niveau M, même version, même dessin qu’avant pour un petit texte)', () => {
        const s = Q.svg('https://exemple.org/cousinade'), e = Q.encode('https://exemple.org/cousinade');
        assert.equal(e.ecc, 'M'); assert.equal(e.version, 3); assert.equal(s.version, 3); assert.ok(/^<svg [^>]*viewBox="0 0 37 37"/.test(s.svg), s.svg.slice(0, 80));
        assert.equal(Q.versionFor('https://exemple.org/cousinade'), 3); assert.equal(Q.maxBytes(), 213); assert.throws(() => Q.encode('w'.repeat(214)), /213 caractères/, 'sans {maxVersion: 40}, la limite d’avant (version 10)');
        // le dessin d'une version 1 à 10 est exactement celui d'avant : empreintes relevées avec l'ancien heritage-qr.js (v1–10, niveau M)
        const fp = q => require('node:crypto').createHash('sha1').update(q.modules.map(r => r.map(b => (b ? 1 : 0)).join('')).join('|')).digest('hex').slice(0, 12);
        const prints = ['Jeanne MAZAUD 1868', 'https://exemple.org/cousinade', 'x'.repeat(100), 'Né à Tulle — VALOMBRE '.repeat(8)].map(s => { const q = Q.encode(s); return `${q.version}:${q.mask}:${fp(q)}`; });
        assert.deepEqual(prints, ['2:1:5737794bb0c1', '3:6:f9d3e0abb274', '6:3:4079425f2380', '10:4:9162f96bf8d2']);
    });
    delete global.window;

    /* ═════ Navigateur ═════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jeanne','MAZAUD','female',0,'deceased'),(2,'Paul','LACOMBE','male',1,'deceased'),(4,'Pierre','VALOMBRE','male',0,'deceased'),(5,'Louise','DURAND','female',0,'deceased'),(7,'Jean','LACOMBE','male',0,'deceased')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,4,5),(2,7,1)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1),(2,2)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    const newPage = async ({ width = 1440, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, colorScheme: dark ? 'dark' : 'light' });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); } } catch (_) {}
            // une fausse carte son : on compte les notes de la sonnerie (aucun son dans l'essai)
            window.__notes = 0; class FakeAC { constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; } resume() {} createOscillator() { window.__notes++; return { type: '', frequency: { value: 0 }, connect: x => x, start() {}, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: x => x }; } decodeAudioData(b) { return new (window.__RealAC)().decodeAudioData(b); } close() {} }
            window.__RealAC = window.AudioContext; window.AudioContext = FakeAC; }, dark);
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort()); // sans Internet (les requêtes restent comptées plus bas)
        const page = await ctx.newPage(); page.setDefaultTimeout(10000); if (process.env.OB_DEBUG) page.on('console', m => console.log('   [page]', m.type(), m.text())); page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', q => { const u = q.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/([a-c]\.)?(tile\.openstreetmap\.(org|fr)|server\.arcgisonline\.com)\//.test(u)) outside.push(u); }); // les fonds de carte du tableau de bord (hors de ces outils) ne comptent pas
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.outilsB?.openTranscrire && window.LCNDA_EXT?.outilsB?.openRegarder && window.LCNDA_EXT?.qr && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.petitsOutils?.list, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].forEach(d => d.close())).then(() => p.waitForTimeout(120));
    const dlg = '.ob-dlg[open]';
    const drop = async (p, files, sel = `${dlg} .ui-drop input[type=file]`) => { await p.setInputFiles(sel, files); };
    const fits = page => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), b = d.getBoundingClientRect(); const over = [...d.querySelectorAll('input, select, button, label, p, canvas, table, svg, img, textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > b.right + 1 && !e.closest('.ob-scroll, .ob-seg'); }).map(e => e.outerHTML.slice(0, 80));
        return { vw: innerWidth, right: b.right, sw: d.scrollWidth, cw: d.clientWidth, over, bg: getComputedStyle(d).backgroundColor, page: document.documentElement.scrollWidth }; });
    // de petits fichiers fabriqués dans l'essai
    const csv = { name: 'recensement.csv', mimeType: 'text/csv', buffer: Buffer.from('Nom;Prénom;Âge\nMAZAUD;Jeanne;32\nVALOMBRE;Pierre;58\n') };
    const ged = { name: 'arbre-recu.ged', mimeType: 'application/octet-stream', buffer: Buffer.from('0 HEAD\n1 SOUR GeneaTest\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Jeanne /MAZAUD/\n1 BIRT\n2 DATE 12 MAR 1868\n1 DEAT\n2 DATE 1950\n0 @I2@ INDI\n1 NAME Pierre /VALOMBRE/\n0 @I3@ INDI\n1 NAME Louise /DURAND/\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n0 @S1@ SOUR\n1 TITL Registre\n0 TRLR\n') };
    const html = { name: 'page.html', mimeType: 'text/html', buffer: Buffer.from('<h1>Lettre de DURAND</h1><script>parent.__ran=1</script><img src="https://exemple.org/x.png"><p>Bonjour</p>') };
    const pdf = (() => { const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>'];
        const stream = 'BT /F1 12 Tf 20 100 Td ET 0 0 1 rg 20 20 160 60 re f'; objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
        let out = '%PDF-1.4\n', offs = []; objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
        const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
        return { name: 'acte.pdf', mimeType: 'application/pdf', buffer: Buffer.from(out, 'latin1') }; })();
    const wav = (() => { const sr = 16000, n = sr, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
        for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / sr * 2 * Math.PI * 440) * 8000), 44 + i * 2); return { name: 'interview-MAZAUD.wav', mimeType: 'audio/wav', buffer: b }; })();
    try {
        const page = await newPage();
        beforeEach = () => closeAll(page); // une vérification ratée ne laisse pas sa fenêtre ouverte pour la suivante
        const E = (f, a) => page.evaluate(([f, a]) => new Function('a', `return (${f})(a)`)(a), [String(f), a]);
        const png = async (colors = ['#7a2a2a', '#2f6b3a', '#e8dcc4']) => Buffer.from(await E(c => { const cv = document.createElement('canvas'); cv.width = 90; cv.height = 60; const x = cv.getContext('2d'); c.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * 30, 0, 30, 60); }); return cv.toDataURL('image/png').split(',')[1]; }, colors), 'base64');

        await t('🧰 les 7 outils sont dans la page Petits outils (groupes de la maquette) et s’ouvrent depuis elle', async () => {
            const keys = await E(() => window.LCNDA_EXT.petitsOutils.list().map(o => `${o.key}:${o.group}`));
            for (const k of ['regarder:fichiers', 'qr:textes', 'lire_qr:textes', 'numeros:textes', 'palette:images', 'rebours:calculs', 'transcrire:images']) assert.ok(keys.includes(k), `${k} ∉ ${keys.join()}`);
            await E(() => window.LCNDA_EXT.petitsOutils.open({ q: 'romain' })); await page.waitForSelector('dialog.po-hub[open] [data-po-open="numeros"]');
            await page.click('dialog.po-hub[open] [data-po-open="numeros"]'); await page.waitForSelector(`${dlg} [data-ob-p="sosa"]`); await closeAll(page);
        });

        /* ─── ▦ QR ─── */
        await t('▦ QR code : 1 500 caractères en L, aperçu, version, ligne ✓ · ✗ du niveau, compteur ; ⤓ PNG et SVG (fenêtre d’export commune)', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openQr()); await page.waitForSelector(`${dlg} [data-ob-qrt]`);
            await page.fill(`${dlg} [data-ob-qrt]`, 'x'.repeat(1500));
            await page.click(`${dlg} [data-ob-seg="ecc"] [data-v="L"]`);
            const s = await page.evaluate(() => { const d = document.querySelector('.ob-dlg[open]'); return { svg: !!d.querySelector('[data-ob-prev] svg'), ver: d.querySelector('[data-ob-ver]').textContent, pc: d.querySelector('[data-ob-eccpc]').textContent, cnt: d.querySelector('[data-ob-count]').textContent, pcs: d.querySelectorAll('.ob-pc').length }; });
            assert.ok(s.svg && /Version (2[6-9]|3\d)/.test(s.ver) && /✓ .* · ✗ /.test(s.pc) && /1500 \/ 2953/.test(s.cnt) && s.pcs >= 3, JSON.stringify(s));
            await page.click(`${dlg} [data-ob-seg="ecc"] [data-v="H"]`);
            assert.ok(await page.$eval(`${dlg} [data-ob-prev]`, e => /Trop long/.test(e.textContent)), 'H : trop long dit clairement');
            await page.click(`${dlg} [data-ob-seg="ecc"] [data-v="M"]`); await page.fill(`${dlg} [data-ob-qrt]`, 'https://exemple.org/famille-VALOMBRE');
            for (const fmt of ['png', 'svg']) {
                await page.click(`${dlg} [data-ob-act="export"]`); await page.waitForSelector('dialog.ui-export[open]');
                await page.click(`dialog.ui-export[open] [data-fmt="${fmt}"]`);
                const [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog.ui-export[open] [data-ui-go]')]);
                const buf = fs.readFileSync(await dl.path());
                if (fmt === 'png') { assert.ok(buf.slice(1, 4).toString() === 'PNG' && buf.length > 1000, `PNG ${buf.length}`); assert.ok(buf.readUInt32BE(16) >= 512, 'largeur'); }
                else assert.ok(/^<svg[^>]+viewBox/.test(buf.toString()) && /<path d="M/.test(buf.toString()), 'SVG');
                assert.match(dl.suggestedFilename(), new RegExp(`\\.${fmt}$`));
            }
        });
        await t('▦ QR : couleurs (UI.colorField) avec avertissement de contraste ; 🖨 par la fenêtre d’impression commune', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openQr({ text: 'https://exemple.org/famille-VALOMBRE' })); await page.waitForSelector(`${dlg} [data-ob-qrt]`);
            await page.evaluate(() => { const d = document.querySelector('.ob-dlg[open]'), f = d.querySelector('[data-ob-c="dark"] .ui-color input') || d.querySelector('[data-ob-c="dark"] input'); f.value = '#eeeeee'; f.dispatchEvent(new Event('input', { bubbles: true })); });
            assert.ok(await page.$eval(`${dlg} [data-ob-contrast]`, e => /contraste/.test(e.textContent)), 'avertissement');
            await page.evaluate(() => { const d = document.querySelector('.ob-dlg[open]'), f = d.querySelector('[data-ob-c="dark"] .ui-color input') || d.querySelector('[data-ob-c="dark"] input'); f.value = '#1a1a40'; f.dispatchEvent(new Event('input', { bubbles: true })); });
            assert.equal(await page.$eval(`${dlg} [data-ob-contrast]`, e => e.textContent.trim()), '');
            await page.click(`${dlg} [data-ob-act="print"]`); await page.waitForSelector('dialog.k-print[open], dialog[open] .k-print, .k-print', { timeout: 8000 });
            await closeAll(page);
        });

        /* ─── 📷 Lire ─── */
        await t('📷 Lire : une photo d’un QR code → le texte ; ⧉ ↗ (lien explicite) 📝 ; message clair pour les codes-barres sans lecteur', async () => {
            const qrPng = Buffer.from(await E(() => { const q = window.LCNDA_EXT.qr.encode('https://exemple.org/tombe-MAZAUD'), sc = 6, z = 4, N = (q.size + z * 2) * sc, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.fillStyle = '#000'; q.modules.forEach((r, y) => r.forEach((on, xx) => { if (on) x.fillRect((xx + z) * sc, (y + z) * sc, sc, sc); })); return cv.toDataURL('image/png').split(',')[1]; }), 'base64');
            await E(() => window.LCNDA_EXT.outilsB.openLireQr()); await page.waitForSelector(`${dlg} [data-ob-res]`, { state: 'attached' });
            const native = await E(() => 'BarcodeDetector' in window);
            if (!native) assert.ok(await page.$eval(dlg, d => /codes-barres \(traits\) ne se lisent pas sur cet ordinateur/.test(d.textContent)));
            await drop(page, { name: 'plaque.png', mimeType: 'image/png', buffer: qrPng });
            await page.waitForSelector(`${dlg} [data-ob-res] li`, { timeout: 10000 });
            const li = await page.$eval(`${dlg} [data-ob-res] li`, e => ({ val: e.querySelector('.ob-val').textContent, open: e.querySelector('[data-r="open"]')?.textContent || '', note: !!e.querySelector('[data-r="note"]'), copy: !!e.querySelector('[data-r="copy"]') }));
            assert.equal(li.val, 'https://exemple.org/tombe-MAZAUD'); assert.ok(/↗ .*exemple\.org/.test(li.open) && li.note && li.copy, JSON.stringify(li));
            assert.ok(await E(() => !!window.jsQR || 'BarcodeDetector' in window), 'jsQR chargé à la demande');
            await closeAll(page);
        });

        /* ─── 👁 Regarder ─── */
        await t('👁 Regarder : image, PDF (pdf.js), CSV (tableur), .ged (résumé, noms), .html isolé (aucun script, rien d’externe), .docx — rien n’est rangé', async () => {
            const before = await E(() => window.LCNDA_APP.api('media_list').then(r => (r.media || r.items || r).length).catch(() => -1));
            await E(() => window.LCNDA_EXT.outilsB.openRegarder()); await page.waitForSelector(`${dlg} [data-ob-view]`);
            await drop(page, { name: 'portrait.png', mimeType: 'image/png', buffer: await png() }); await page.waitForSelector(`${dlg} [data-ob-view] img`);
            assert.ok(await page.$eval(`${dlg} [data-ob-acts]`, e => /Ajouter à mes documents/.test(e.textContent)));
            await drop(page, pdf); await page.waitForSelector(`${dlg} [data-ob-view] canvas`, { timeout: 15000 });
            assert.ok(await page.$eval(`${dlg} [data-ob-view]`, e => /Page 1 sur 1/.test(e.textContent)));
            await drop(page, csv); await page.waitForSelector(`${dlg} [data-ob-view] table`);
            assert.ok(await page.$eval(`${dlg} [data-ob-view] table`, e => /VALOMBRE/.test(e.textContent) && /Âge/.test(e.textContent)));
            await drop(page, ged); await page.waitForSelector(`${dlg} [data-ob-gl] li`);
            const g = await page.$eval(`${dlg} [data-ob-view]`, e => e.textContent);
            assert.ok(/3 personnes/.test(g) && /1 famille/.test(g) && /GEDCOM 5\.5\.1/.test(g) && /GeneaTest/.test(g) && /Jeanne MAZAUD/.test(g) && /1868/.test(g), g.slice(0, 300));
            await drop(page, html); await page.waitForSelector(`${dlg} iframe.ob-frame`);
            const fr = await page.$eval(`${dlg} iframe.ob-frame`, f => ({ sb: f.getAttribute('sandbox'), csp: /default-src 'none'/.test(f.srcdoc) }));
            await page.waitForTimeout(300); assert.equal(fr.sb, ''); assert.ok(fr.csp); assert.equal(await E(() => window.__ran || 0), 0, 'le script de la page n’a pas tourné');
            const docx = await E(async () => { const T = window.LCNDA_TEXT, d = T.newDoc(); d.sections = [{ page: null, blocks: [T.para([T.run('Souvenirs de Louise DURAND')])] }]; const b = await T.toDocx(d); const u8 = b instanceof Uint8Array ? b : new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b); let s = ''; u8.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); });
            await drop(page, { name: 'souvenirs.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(docx, 'base64') });
            await page.waitForSelector(`${dlg} iframe.ob-frame`); await page.waitForTimeout(200);
            assert.ok(await page.$eval(`${dlg} iframe.ob-frame`, f => /Louise DURAND/.test(f.srcdoc)), 'docx lu');
            assert.equal(await E(() => window.LCNDA_APP.api('media_list').then(r => (r.media || r.items || r).length).catch(() => -1)), before, 'rien n’a été rangé');
        });
        await t('👁 Regarder : un .zip → la liste, puis un élément regardé, et ◀ retour', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openRegarder()); await page.waitForSelector(`${dlg} [data-ob-view]`, { state: 'attached' });
            const zipB64 = await E(async () => { const S = window.LCNDA_SHEET, z = await S.makeZip([{ name: 'notes/lettre.txt', data: new TextEncoder().encode('Chère cousine VALOMBRE') }, { name: 'liste.csv', data: new TextEncoder().encode('a;b\n1;2\n') }]); const u8 = z instanceof Uint8Array ? z : new Uint8Array(z instanceof Blob ? await z.arrayBuffer() : z); let s = ''; u8.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); });
            await drop(page, { name: 'envoi.zip', mimeType: 'application/zip', buffer: Buffer.from(zipB64, 'base64') }); await page.waitForSelector(`${dlg} .ob-zip [data-zi]`);
            assert.ok(await page.$eval(`${dlg} [data-ob-view]`, e => /2 éléments/.test(e.textContent)));
            await page.click(`${dlg} .ob-zip [data-zi]:has-text("lettre.txt")`); await page.waitForSelector(`${dlg} [data-ob-view] pre`);
            assert.ok(await page.$eval(`${dlg} [data-ob-view] pre`, e => /VALOMBRE/.test(e.textContent)));
            await page.click(`${dlg} [data-ob-back]`); await page.waitForSelector(`${dlg} .ob-zip [data-zi]`);
        });
        await t('👁 « ＋ Ajouter à mes documents » : l’image entre dans les médias, ↶ Annuler la retire', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openRegarder()); await page.waitForSelector(`${dlg} [data-ob-view]`, { state: 'attached' });
            await drop(page, { name: 'portrait-LACOMBE.png', mimeType: 'image/png', buffer: await png(['#055dff', '#ffffff', '#111111']) }); await page.waitForSelector(`${dlg} [data-ob-view] img`);
            await page.click(`${dlg} [data-ob-act="add"]`);
            await page.waitForFunction(() => [...document.querySelectorAll('.toast, [role=status], .h7, .app-toast')].some(e => /est dans tes médias/.test(e.textContent)), null, { timeout: 10000 });
            const n = await E(() => window.LCNDA_APP.api('picker_search', { kind: 'media', q: 'portrait-LACOMBE' }).then(r => (r.items || []).length).catch(() => -1));
            const db = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/bootstrap.php'; echo db()->query("SELECT count(*) FROM media WHERE title LIKE 'portrait-LACOMBE%'")->fetchColumn();`], { cwd: appRoot, encoding: 'utf8', env });
            assert.equal(db.stdout.trim(), '1', `${db.stdout} ${db.stderr} ${n}`);
            await page.click('text=↶ Annuler'); await page.waitForTimeout(800);
            const db2 = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/bootstrap.php'; echo db()->query("SELECT count(*) FROM media WHERE title LIKE 'portrait-LACOMBE%'")->fetchColumn();`], { cwd: appRoot, encoding: 'utf8', env });
            assert.equal(db2.stdout.trim(), '0', 'annulé');
            await closeAll(page);
        });

        /* ─── 🔢 Numéros ─── */
        await t('🔢 Sosa ↔ d’Aboville de la même personne (numéros déjà calculés par l’app, racine d’Aboville le temps du calcul)', async () => {
            await E(async () => { await window.LCNDA_APP.useStartPerson(2); localStorage.removeItem('genealogie-daboville-map'); localStorage.removeItem('genealogie-daboville-root'); });
            await E(() => window.LCNDA_EXT.outilsB.openNumeros()); await page.waitForSelector(`${dlg} [data-ob-in="sosa"]`);
            await page.fill(`${dlg} [data-ob-in="sosa"]`, '3'); await page.waitForFunction(() => /MAZAUD/.test(document.querySelector('.ob-dlg[open] [data-ob-out="sosa"]').textContent)); // le nom arrive un peu après
            let o = await page.$eval(`${dlg} [data-ob-out="sosa"]`, e => e.textContent);
            assert.ok(/MAZAUD/.test(o) && /pas encore de numérotation d’Aboville/.test(o), o);
            await page.click(`${dlg} [data-ob-act="dabroot"]`); await page.waitForFunction(() => { const x = document.querySelector('.ob-dlg[open] [data-ob-out="sosa"]').textContent; return /d’Aboville 1\.1(?![.\d])/.test(x) && /VALOMBRE/.test(x); });
            o = await page.$eval(`${dlg} [data-ob-out="sosa"]`, e => e.textContent); assert.ok(/VALOMBRE/.test(o) && /rien n’est changé/.test(o), o);
            assert.equal(await E(() => localStorage.getItem('genealogie-daboville-root')), null, 'la racine de la liste n’a pas changé');
            // la numérotation d'Aboville de l'app (racine : Pierre VALOMBRE) → d'Aboville 1.1.1 = Paul = Sosa 1
            await E(async () => { const r = await window.LCNDA_APP.api('daboville_map', { root_id: 4 }); localStorage.setItem('genealogie-daboville-root', '4'); localStorage.setItem('genealogie-daboville-map', JSON.stringify(r.map)); });
            await closeAll(page); await E(() => window.LCNDA_EXT.outilsB.openNumeros()); await page.waitForSelector(`${dlg} [data-ob-in="dab"]`);
            await page.fill(`${dlg} [data-ob-in="dab"]`, '1.1.1'); await page.waitForFunction(() => /LACOMBE/.test(document.querySelector('.ob-dlg[open] [data-ob-out="sosa"]').textContent));
            o = await page.$eval(`${dlg} [data-ob-out="sosa"]`, e => e.textContent); assert.ok(/LACOMBE/.test(o) && /Sosa 1(?!\d)/.test(o), o);
            assert.equal(await page.$eval(`${dlg} [data-ob-in="sosa"]`, e => e.value), '1');
        });
        await t('🔢 chiffres romains ↔ arabes (formes des actes) et 7bre, 8bre, Xbre → le mois et la date', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openNumeros()); await page.waitForSelector(`${dlg} [data-ob-seg="tab"]`);
            const R = await E(() => { const N = window.LCNDA_EXT.outilsB.numeros; return [N.fromRoman('MDCCLXVIII').n, N.toRoman(1768), N.fromRoman('iiijxx').n, N.fromRoman('vj').n, N.fromRoman('iiij').n, N.toRoman(3999), N.fromRoman('ABC'), N.readMonths('le 3 7bre 1768').pretty, N.readMonths('Xbre').found[0].month, N.readMonths('12 9ᵇʳᵉ 1790').pretty, N.readMonths('8bris').found[0].month, N.fromRoman('MDCCLXXX').n, N.fromRoman('XXX').n, N.fromRoman('vjxx').n]; });
            assert.deepEqual(R, [1768, 'MDCCLXVIII', 80, 6, 4, 'MMMCMXCIX', null, '3 septembre 1768', 12, '12 novembre 1790', 10, 1780, 30, 120]);
            await page.click(`${dlg} [data-ob-seg="tab"] [data-v="roman"]`); await page.fill(`${dlg} [data-ob-in="roman"]`, 'mdcclxviij');
            assert.ok(await page.$eval(`${dlg} [data-ob-out="roman"]`, e => /1[\s\u202f.,]?768/.test(e.textContent) && /Forme ancienne/.test(e.textContent)));
            await page.click(`${dlg} [data-ob-seg="tab"] [data-v="mois"]`); await page.fill(`${dlg} [data-ob-in="mois"]`, 'le 3 7bre 1768');
            assert.ok(await page.$eval(`${dlg} [data-ob-out="mois"]`, e => /3 septembre 1768/.test(e.textContent)));
            await closeAll(page);
        });

        /* ─── 🎨 Palette ─── */
        await t('🎨 Palette : les couleurs de l’image (hex / RVB / TSL), « Utiliser dans mes couleurs » puis ↶ Annuler, nuancier PNG', async () => {
            const before = await E(() => localStorage.getItem('genealogie-recent-colors'));
            await E(() => window.LCNDA_EXT.outilsB.openPalette()); await page.waitForSelector(`${dlg} [data-ob-pn]`);
            await drop(page, { name: 'blason.png', mimeType: 'image/png', buffer: await png() }); await page.waitForSelector(`${dlg} .ob-swi`);
            const sw = await page.$$eval(`${dlg} .ob-swi b`, l => l.map(e => e.textContent));
            assert.ok(sw.length >= 3 && ['#7a2a2a', '#2f6b3a', '#e8dcc4'].every(c => sw.includes(c)), sw.join());
            assert.ok(await page.$eval(`${dlg} .ob-swi`, e => /RVB \d+, \d+, \d+/.test(e.textContent) && /TSL \d+°/.test(e.textContent)));
            await page.click(`${dlg} [data-ob-act="mine"]`);
            const rc = await E(() => JSON.parse(localStorage.getItem('genealogie-recent-colors') || '[]')); assert.ok(['#7a2a2a', '#2f6b3a', '#e8dcc4'].every(c => rc.includes(c)), rc.join());
            await page.click('text=↶ Annuler'); await page.waitForTimeout(300);
            assert.equal(await E(() => localStorage.getItem('genealogie-recent-colors')), before);
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${dlg} [data-ob-act="png"]`)]);
            const b = fs.readFileSync(await dl.path()); assert.ok(b.slice(1, 4).toString() === 'PNG' && b.readUInt32BE(16) === 900, 'nuancier');
            assert.ok(await page.$(`${dlg} [data-ob-act="layout"]`), '📐');
            await closeAll(page);
        });

        /* ─── ⏳ Compte à rebours ─── */
        await t('⏳ Compte à rebours : deux à la fois, sonnerie à la fin (WebAudio), continue après un changement d’écran ; ↶ Annuler une suppression', async () => {
            await E(() => window.LCNDA_EXT.outilsB.openRebours()); await page.waitForSelector(`${dlg} [data-ob-rbn]`);
            await page.fill(`${dlg} [data-ob-rbn]`, 'Archives de Tulle'); await page.click(`${dlg} [data-ob-quick="30"]`);
            await page.fill(`${dlg} [data-ob-rbn]`, 'Thé'); await page.fill(`${dlg} [data-ob-m]`, '0'); await page.fill(`${dlg} [data-ob-s]`, '2'); await page.click(`${dlg} [data-ob-act="go"]`);
            assert.equal(await page.$$eval(`${dlg} .ob-timer`, l => l.length), 2);
            await closeAll(page); await E(() => window.LCNDA_APP.setModule('listes')); await page.waitForTimeout(300);
            assert.ok(await page.$eval('.ob-pill', e => /Thé/.test(e.textContent)), 'la pastille montre le prochain');
            await page.waitForFunction(() => window.__notes > 0, null, { timeout: 6000 });
            const st = await E(() => JSON.parse(sessionStorage.getItem('lcnda-outils-rebours'))); assert.ok(st.find(x => x.name === 'Thé').rang && !st.find(x => x.name === 'Archives de Tulle').rang);
            await E(() => window.LCNDA_EXT.outilsB.openRebours()); await page.waitForSelector(`${dlg} .ob-timer.is-done`);
            await page.click(`${dlg} .ob-timer.is-done [data-ob-t="del"]`); assert.equal(await page.$$eval(`${dlg} .ob-timer`, l => l.length), 1);
            await page.click('text=↶ Annuler'); await page.waitForTimeout(300); assert.equal(await page.$$eval(`${dlg} .ob-timer`, l => l.length), 2);
            assert.ok(await page.$eval(dlg, d => /✓ .* · ✗ /.test(d.querySelector('.ob-pc').textContent)), 'ligne ✓ · ✗ de la sonnerie');
            await closeAll(page);
        });
        await t('⏳ après un rechargement de la page, les comptes à rebours de la session reprennent', async () => {
            await page.reload(); await page.waitForFunction(() => window.LCNDA_EXT?.outilsB?.rebours);
            await page.waitForSelector('.ob-pill'); assert.ok(await page.$eval('.ob-pill', e => /Archives de Tulle/.test(e.textContent)));
            await E(() => sessionStorage.removeItem('lcnda-outils-rebours')); await E(() => window.LCNDA_EXT.outilsB.rebours.tick());
        });

        /* ─── 🎙 Transcrire ─── */
        await t('🎙 Transcrire : modèles avec taille et source, rien de téléchargé sans clic ; modèle choisi sur l’ordinateur ; passages avec l’heure ; .srt ; note', async () => {
            await E(() => { window.LCNDA_EXT.outilsB.whisperStub = { initWhisper: async o => { window.__model = o.filePath; return { transcribeData: (pcm, opt) => { window.__pcm = pcm.length; window.__lang = opt.language; return { stop: async () => {}, promise: Promise.resolve({ result: '', isAborted: false, segments: [{ text: ' Bonjour, ici Jeanne MAZAUD.', t0: 0, t1: 50 }, { text: ' Née à Tulle.', t0: 50, t1: 100 }] }) }; }, release: async () => {} }; } }; });
            await E(() => window.LCNDA_EXT.outilsB.openTranscrire()); await page.waitForSelector(`${dlg} [data-ob-models] li`);
            const m = await page.$eval(`${dlg} [data-ob-models]`, e => ({ n: e.querySelectorAll('li').length, dl: [...e.querySelectorAll('[data-m="dl"]')].map(b => b.textContent + '|' + b.title), pc: e.querySelectorAll('.ob-pc').length }));
            assert.ok(m.n >= 5 && m.pc >= 5 && m.dl.some(x => /75 Mo.*huggingface\.co\)\|https:\/\/huggingface\.co\/ggerganov\/whisper\.cpp\/resolve\/main\/ggml-tiny\.bin/.test(x)), JSON.stringify(m));
            assert.ok(await page.$eval(`${dlg} [data-ob-act="go"]`, b => b.disabled), 'pas de modèle : Transcrire grisé');
            const fake = Buffer.concat([Buffer.from('lmgg'), Buffer.alloc(1100 * 1024, 7)]); // plus d'1 Mo : en dessous, refusé (tronqué)
            await page.setInputFiles(`${dlg} [data-ob-pick]`, { name: 'ggml-tiny.bin', mimeType: 'application/octet-stream', buffer: fake });
            await page.waitForFunction(() => /gardé sur cet ordinateur/.test(document.querySelector('.ob-dlg[open] [data-ob-pstat]').textContent));
            assert.ok(await E(() => JSON.parse(localStorage.getItem('genealogie-transcrire-ici')).cur === 'ggml-tiny.bin'));
            assert.ok(await E(async () => !!(await (await caches.open('lcnda-whisper-ici')).match(new URL('lcnda-whisper-ici/ggml-tiny.bin', location.href).href))), 'gardé dans le cache « -ici »');
            await page.setInputFiles(`${dlg} [data-ob-pick]`, { name: 'pas-un-modele.bin', mimeType: 'application/octet-stream', buffer: Buffer.from('bonjour') });
            await page.waitForFunction(() => /n’est pas un modèle Whisper/.test(document.querySelector('.ob-dlg[open] [data-ob-pstat]').textContent));
            await drop(page, wav); await page.waitForFunction(() => !document.querySelector('.ob-dlg[open] [data-ob-act="go"]').disabled);
            await page.click(`${dlg} [data-ob-act="go"]`); await page.waitForSelector(`${dlg} [data-ob-lines] li`, { timeout: 15000 });
            const lines = await page.$$eval(`${dlg} [data-ob-lines] li`, l => l.map(e => e.querySelector('button').textContent + ' ' + e.querySelector('input').value));
            assert.deepEqual(lines, ['0:00 Bonjour, ici Jeanne MAZAUD.', '0:00 Née à Tulle.']);
            assert.ok(await E(() => window.__pcm >= 15000 && window.__pcm <= 17000 && window.__lang === 'fr' && /^blob:/.test(window.__model)), '16 kHz mono, langue, modèle local');
            await page.fill(`${dlg} [data-ob-line="1"]`, 'Née à Tulle en 1868.');
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${dlg} [data-ob-act="srt"]`)]);
            const srt = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(/^1\n00:00:00,000 --> 00:00:00,500\nBonjour, ici Jeanne MAZAUD\.\n/.test(srt) && /Née à Tulle en 1868\./.test(srt), srt);
            await page.click(`${dlg} [data-ob-act="note"]`); await page.waitForSelector('dialog[open] .pk'); await page.click('dialog[open]:last-of-type [type=submit]');
            await page.waitForTimeout(800);
            const db = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/bootstrap.php'; echo db()->query("SELECT body FROM notes WHERE title LIKE '%Transcription%'")->fetchColumn();`], { cwd: appRoot, encoding: 'utf8', env });
            assert.ok(/\[0:00\] Née à Tulle en 1868\./.test(db.stdout), db.stdout + db.stderr);
            await closeAll(page); await E(() => { delete window.LCNDA_EXT.outilsB.whisperStub; });
        });
        await t('🎙 le vrai moteur whisper.cpp (WebAssembly livré) se charge sans Internet et refuse proprement un faux modèle', async () => {
            const res = await E(async () => { const m = await import(new URL('assets/vendor/whisper/index.js?v=1', location.href).href); try { m.configureWasm({ threads: false }); } catch (_) {}
                const u = URL.createObjectURL(new Blob([new Uint8Array([0x6e, 0x6f, 0x70, 0x65, 1, 2, 3, 4])])); // mauvaise signature : whisper.cpp doit répondre « bad magic »
                try { return await Promise.race([m.initWhisper({ filePath: u, cacheModel: false }).then(() => 'accepté ?!'), new Promise(r => setTimeout(() => r('aucune réponse en 30 s'), 30000))]); } catch (e) { return String(e && e.message || e); } });
            assert.match(res, /Failed to initialize whisper context/, 'le WebAssembly livré a tourné et a refusé le modèle');
            console.log('   (message du moteur : ' + res.slice(0, 140) + ')');
        });

        /* ─── consultation ─── */
        await t('🔒 consultation : rien ne s’écrit (pas de « ＋ Ajouter », pas de « 📝 Garder en note »)', async () => {
            await E(() => document.body.classList.add('is-kiosk'));
            await E(() => window.LCNDA_EXT.outilsB.openRegarder()); await drop(page, { name: 'p.png', mimeType: 'image/png', buffer: await png() }); await page.waitForSelector(`${dlg} [data-ob-view] img`);
            assert.equal(await page.$(`${dlg} [data-ob-act="add"]`), null); await closeAll(page);
            await E(() => window.LCNDA_EXT.outilsB.openTranscrire()); await page.waitForSelector(`${dlg} [data-ob-models]`);
            assert.equal(await page.$(`${dlg} [data-ob-act="note"]`), null); await closeAll(page);
            await E(() => document.body.classList.remove('is-kiosk'));
        });
        await page.context().close();

        /* ─── 390 px, clair et sombre ─── */
        for (const dark of [false, true]) {
            await t(`390 px${dark ? ', sombre' : ', clair'} : les 7 fenêtres tiennent dans l’écran`, async () => {
                const p = await newPage({ width: 390, height: 844, dark });
                for (const [fn, sel] of [['openRegarder', '[data-ob-view]'], ['openQr', '[data-ob-prev] svg, [data-ob-prev] span'], ['openLireQr', '[data-ob-res]'], ['openNumeros', '[data-ob-in="sosa"]'], ['openPalette', '[data-ob-pn]'], ['openRebours', '[data-ob-rbn]'], ['openTranscrire', '[data-ob-models] li']]) {
                    await p.evaluate(f => window.LCNDA_EXT.outilsB[f](), fn); await p.waitForSelector(`${dlg} ${sel.split(', ').join(`, ${dlg} `)}`, { state: 'attached' });
                    if (fn === 'openQr') await p.fill(`${dlg} [data-ob-qrt]`, 'https://exemple.org/une-adresse-assez-longue-pour-voir');
                    await p.evaluate(() => document.querySelectorAll('.ob-dlg[open] details').forEach(x => { x.open = true; }));
                    const f = await fits(p); assert.ok(f.right <= f.vw + 1 && f.sw <= f.cw + 1 && !f.over.length && f.page <= f.vw + 1, `${fn} déborde : ${JSON.stringify(f)}`);
                    if (dark) assert.notEqual(f.bg, 'rgb(255, 255, 255)', `${fn} : fond sombre`);
                    await closeAll(p);
                }
                await p.context().close();
            });
        }
        await t('aucune requête hors de l’app (rien n’est envoyé, aucun modèle téléchargé sans clic)', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})().catch(e => { console.error(e); failed++; finish(); });
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} petits outils, lot B : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
