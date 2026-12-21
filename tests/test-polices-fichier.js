'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📥 Importer un fichier de police (.ttf .otf .woff .woff2) dans la fenêtre commune des polices (assets/js/app-fonts.js,
 * lib/polices_fichier.php) :   node tests/test-polices-fichier.js   (PF_SHOTS=dossier : des captures)
 *  A. sans navigateur : une police d'essai fabriquée ici (une vraie police TrueType, minuscule) ; « file:… » inconnue → pile vide.
 *  B. dans l'app (php -S + Chromium) : « 📥 Importer un fichier de police… » dans la fenêtre commune → nom lu dans la table
 *     « name », renommé, aperçu, importé ; « Mes polices importées » ; appliquée à un texte (font-family calculée,
 *     document.fonts.check) ; toujours là après un rechargement (même sans la copie du navigateur) ; dans les menus de polices ;
 *     ✎ renommée (l'ancien nom marche encore) ; 🗑 supprimée puis « ↶ Annuler » ; un faux .ttf, un .txt, un fichier trop gros :
 *     refusés avec un message clair (dans la page ET par le serveur) ; aucun chemin de dehors ; le SVG exporté d'un diagramme et
 *     la page à imprimer contiennent l'@font-face ; WOFF : le nom lu dans la table décompressée ; mode consultation : pas
 *     d'import (bouton éteint, serveur 423) ; 390 px en thème sombre : rien ne dépasse ; console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.PF_SHOTS || '';
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`${failed ? '✗' : '✓'} polices importées (fichier) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); };

/* ═════ Une police TrueType minuscule, fabriquée ici (rien n'est téléchargé) : 95 glyphes « rectangle » (U+0020 à U+007E) ═════ */
function makeTtf(family = 'LCNDA Essai') {
    const u16 = v => { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff); return b; }, i16 = v => { const b = Buffer.alloc(2); b.writeInt16BE(v); return b; };
    const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
    const cat = (...a) => Buffer.concat(a.map(x => (Buffer.isBuffer(x) ? x : Buffer.from(x))));
    const NG = 96; // .notdef + 95
    const box = cat(i16(1), i16(100), i16(0), i16(500), i16(700), u16(3), u16(0), Buffer.from([1, 1, 1, 1]), i16(100), i16(0), i16(400), i16(0), i16(0), i16(700), i16(0), i16(-700), Buffer.alloc(2));
    const glyf = cat(...Array.from({ length: NG - 1 }, () => box)); // .notdef : vide
    const loca = cat(u32(0), ...Array.from({ length: NG }, (_, i) => u32(i * box.length)));
    const head = cat(u32(0x10000), u32(0x10000), u32(0), u32(0x5F0F3CF5), u16(0x000B), u16(1000), Buffer.alloc(16), i16(0), i16(0), i16(600), i16(700), u16(0), u16(8), i16(2), i16(1), i16(0));
    const hhea = cat(u32(0x10000), i16(800), i16(-200), i16(0), u16(600), i16(0), i16(0), i16(500), i16(1), i16(0), i16(0), Buffer.alloc(8), i16(0), u16(NG));
    const maxp = cat(u32(0x10000), u16(NG), u16(4), u16(1), u16(0), u16(0), u16(2), Buffer.alloc(16));
    const hmtx = cat(u16(600), i16(0), ...Array.from({ length: NG - 1 }, () => cat(u16(600), i16(100))));
    const os2 = cat(u16(1), i16(600), u16(400), u16(5), u16(0), Buffer.alloc(20), i16(0), Buffer.alloc(10), Buffer.alloc(16), Buffer.from('LCND'), u16(0x40), u16(0x20), u16(0x7E), i16(800), i16(-200), i16(0), u16(800), u16(200), u32(1), u32(0));
    const post = cat(u32(0x30000), u32(0), i16(-100), i16(50), u32(0), Buffer.alloc(16));
    const cmapSub = cat(u16(4), u16(32), u16(0), u16(4), u16(4), u16(1), u16(0), u16(0x7E), u16(0xFFFF), u16(0), u16(0x20), u16(0xFFFF), u16((1 - 0x20) & 0xffff), u16(1), u16(0), u16(0));
    const cmap = cat(u16(0), u16(1), u16(3), u16(1), u32(12), cmapSub);
    const strs = [[1, family], [2, 'Regular'], [4, family + ' Regular'], [6, family.replace(/\s+/g, '') + '-Regular']].map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()]);
    let off = 0; const recs = strs.map(([id, b]) => { const r = cat(u16(3), u16(1), u16(0x409), u16(id), u16(b.length), u16(off)); off += b.length; return r; });
    const name = cat(u16(0), u16(strs.length), u16(6 + 12 * strs.length), ...recs, ...strs.map(x => x[1]));
    const tables = { 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post };
    const tags = Object.keys(tables).sort(), n = tags.length;
    const sum = b => { const p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); let s = 0; for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };
    let es = 0; while ((2 << es) <= n) es++; const sr = (1 << es) * 16;
    let at = 12 + 16 * n; const dir = [], data = [];
    for (const tg of tags) { const b = tables[tg]; dir.push(cat(Buffer.from(tg), u32(sum(b)), u32(at), u32(b.length))); const p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); data.push(p); at += p.length; }
    const font = cat(u32(0x10000), u16(n), u16(sr), u16(es), u16(n * 16 - sr), ...dir, ...data);
    const headAt = 12 + 16 * n + data.slice(0, tags.indexOf('head')).reduce((a, b) => a + b.length, 0);
    font.writeUInt32BE((0xB1B0AFBA - sum(font)) >>> 0, headAt + 8);
    return font;
}
/** une police TrueType / OpenType → WOFF (chaque table compressée par zlib quand c'est plus court) */
function toWoff(ttf) {
    const n = ttf.readUInt16BE(4), rows = [];
    for (let i = 0; i < n; i++) { const o = 12 + 16 * i; rows.push({ tag: ttf.slice(o, o + 4), sum: ttf.readUInt32BE(o + 4), data: ttf.slice(ttf.readUInt32BE(o + 8), ttf.readUInt32BE(o + 8) + ttf.readUInt32BE(o + 12)) }); }
    let at = 44 + 20 * n; const dir = [], body = [];
    for (const r of rows) {
        const z = zlib.deflateSync(r.data), c = z.length < r.data.length ? z : r.data, pad = Buffer.alloc((4 - c.length % 4) % 4);
        const d = Buffer.alloc(20); r.tag.copy(d, 0); d.writeUInt32BE(at, 4); d.writeUInt32BE(c.length, 8); d.writeUInt32BE(r.data.length, 12); d.writeUInt32BE(r.sum, 16); dir.push(d); body.push(c, pad); at += c.length + pad.length;
    }
    const h = Buffer.alloc(44); h.write('wOFF', 0); ttf.copy(h, 4, 0, 4); h.writeUInt32BE(at, 8); h.writeUInt16BE(n, 12); h.writeUInt32BE(ttf.length, 16); h.writeUInt16BE(1, 20);
    return Buffer.concat([h, ...dir, ...body]);
}
/** une petite police TrueType de l'ordinateur (si elle existe : copiée), sinon celle fabriquée ici */
function systemTtf() {
    if (process.env.PF_FABRIQUEE) return null;
    const out = [];
    const walk = (d, depth = 0) => { if (depth > 4 || out.length > 40) return; let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; } for (const e of l) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (/\.ttf$/i.test(e.name)) { try { const st = fs.statSync(p); if (st.size > 1000 && st.size < 1500000) out.push([p, st.size]); } catch (_) {} } } };
    for (const d of ['/usr/share/fonts', '/usr/local/share/fonts', '/Library/Fonts', '/System/Library/Fonts', 'C:\\Windows\\Fonts']) walk(d);
    out.sort((a, b) => a[1] - b[1]);
    for (const [p] of out) { const b = fs.readFileSync(p); if (b.readUInt32BE(0) === 0x10000 || b.slice(0, 4).toString() === 'true') return b; }
    return null;
}

(async () => {
    /* ═════ A. sans navigateur ═════ */
    const F = require('../assets/js/app-fonts.js');
    const made = makeTtf();
    await t('A. une police TrueType fabriquée ici (en-tête 00010000, 10 tables) ; « file:… » inconnue → pile vide', async () => {
        assert.equal(made.readUInt32BE(0), 0x10000); assert.equal(made.readUInt16BE(4), 10); assert.ok(made.length < 6000, made.length + ' octets');
        assert.equal(F.stack('file:0123456789abcdef01234567'), ''); assert.deepEqual(F.files(), []); assert.equal(typeof F.importFile, 'function'); assert.equal(typeof F.embedHtml, 'function');
    });

    /* ═════ B. dans l'app ═════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : partie navigateur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-polices-fichier-')); fs.mkdirSync(path.join(tmp, 'media'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    // les fichiers d'essai
    const sys = systemTtf(), ttf = sys || made, FAM = sys ? null : 'LCNDA Essai';
    const files = path.join(tmp, 'fichiers'); fs.mkdirSync(files);
    const fp = n => path.join(files, n);
    fs.writeFileSync(fp('essai-police.ttf'), ttf);
    fs.writeFileSync(fp('faux.ttf'), 'Ceci est un simple texte renommé en .ttf : pas une police.\n');
    fs.writeFileSync(fp('notes.txt'), 'des notes\n');
    const big = Buffer.alloc(10 * 1024 * 1024 + 4096); big.writeUInt32BE(0x10000, 0); fs.writeFileSync(fp('gros.ttf'), big);
    const woff = toWoff(ttf);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'upload_max_filesize=32M', '-d', 'post_max_size=40M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile|ERR_/.test(m.text())) errors.push(m.text()); }); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, { timeout }).catch(() => { throw new Error('attente : ' + what); });
    const ready = p => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FONTS?.open && window.LCNDA_APP?.undoToast, null, { timeout: 30000 });
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
    /** ouvre la fenêtre commune (sa réponse dans window.__pick) */
    const openPicker = async (p, o = {}) => { await p.evaluate(o2 => { window.__pick = 'ouverte'; window.LCNDA_FONTS.open(o2).then(v => { window.__pick = v; }); }, o); await p.waitForSelector('dialog.lcf-dlg[open] .lcf-row'); await until(p, () => !document.querySelector('dialog.lcf-dlg [data-lcf-imp]').disabled || !document.querySelector('[data-lcf-ro]').hidden, null, 'liste du serveur'); };
    /** « 📥 Importer un fichier de police… » → le fichier choisi */
    const choose = async (p, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('dialog.lcf-dlg [data-lcf-imp]')]); await fc.setFiles(file); };
    const msg = p => p.$eval('dialog.lcf-dlg [data-lcf-imsg]', e => ({ text: e.textContent, cls: e.className, hidden: e.hidden }));
    /** un envoi direct au serveur (sans la page : ses propres vérifications) */
    const post = (p, action, file, name) => p.evaluate(async ([a, b64, n]) => {
        const fd = new FormData(); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('file', new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]), n);
        const r = await fetch('api.php?action=' + a, { method: 'POST', body: fd }); return { status: r.status, body: await r.json().catch(() => ({})) };
    }, [action, file.toString('base64'), name]);
    const NAME = 'Police Essai LCNDA', NAME2 = 'Police Renommée LCNDA';
    let id = '';
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        const page = await ctx.newPage(); watch(page);
        await page.goto(base); await ready(page);

        await t('B1. « 📥 Importer un fichier de police… » : le nom lu dans le fichier, un aperçu, renommé, importé et choisi', async () => {
            await openPicker(page, { value: 'georgia' });
            await choose(page, fp('essai-police.ttf'));
            await page.waitForSelector('dialog.lcf-dlg [data-lcf-panel]:not([hidden])');
            const got = await page.$eval('dialog.lcf-dlg [data-lcf-iname]', e => e.value);
            if (FAM) assert.equal(got, FAM, 'le nom de la table « name »'); else assert.ok(got && !/essai-police/.test(got), `le nom lu dans le fichier : ${got}`);
            assert.match(await page.$eval('dialog.lcf-dlg [data-lcf-iprev]', e => e.style.fontFamily), /LCNDA apercu/, 'l’aperçu dans la police');
            await shot(page, 'import-panneau-1400');
            await page.fill('dialog.lcf-dlg [data-lcf-iname]', NAME + '<script>"');
            await page.click('dialog.lcf-dlg [data-lcf-iok]');
            await until(page, () => /is-ok/.test(document.querySelector('dialog.lcf-dlg [data-lcf-imsg]').className), null, 'importée');
            const m = await msg(page); assert.match(m.text, /importée/);
            const row = await page.$eval('dialog.lcf-dlg .lcf-row.on', e => ({ id: e.dataset.lcfId, txt: e.querySelector('.lcf-name').textContent }));
            assert.match(row.id, /^file:[a-f0-9]{24}$/); id = row.id.slice(5);
            assert.ok(row.txt.startsWith(NAME + 'script'), 'nom nettoyé (ni < > ni guillemets) : ' + row.txt);
            await page.click('dialog.lcf-dlg [data-lcf-ok]'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            const v = await page.evaluate(() => window.__pick);
            assert.equal(v.key, 'file:' + id); assert.equal(v.name, NAME + 'script');
            await page.evaluate(([i, n]) => window.LCNDA_FONTS.renameFile(i, n), [id, NAME]); // le nom d'essai, sans la queue « script »
            assert.equal(await page.evaluate(i => window.LCNDA_FONTS.stack('file:' + i), id), `"${NAME}",system-ui,sans-serif`, 'la clé file:… se résout par stack()');
            const files = fs.readdirSync(path.join(tmp, 'polices')); assert.deepEqual(files.sort(), [id + '.ttf', 'index.json'].sort(), 'rangée sous un nom tiré au hasard');
            assert.deepEqual(fs.readFileSync(path.join(tmp, 'polices', id + '.ttf')), ttf, 'les octets gardés tels quels');
        });

        const applied = (p, n) => p.evaluate(async fam => {
            let el = document.getElementById('pf-essai'); if (!el) { el = document.createElement('div'); el.id = 'pf-essai'; el.style.cssText = 'position:fixed;left:0;top:0;font-size:40px;white-space:nowrap'; el.textContent = 'Jeanne VALOMBRE 1850 mmm'; document.body.appendChild(el); }
            el.style.fontFamily = fam ? window.LCNDA_FONTS.stack(window.LCNDA_FONTS.rowOf(fam, 'name')?.[0] || '') : 'system-ui,sans-serif';
            await document.fonts.load(`40px "${fam}"`, 'Jeanne'); await document.fonts.ready;
            const w = el.getBoundingClientRect().width; el.style.fontFamily = 'system-ui,sans-serif'; const w0 = el.getBoundingClientRect().width;
            el.style.fontFamily = window.LCNDA_FONTS.stack(window.LCNDA_FONTS.rowOf(fam, 'name')?.[0] || '');
            return { css: getComputedStyle(el).fontFamily, check: document.fonts.check(`40px "${fam}"`), loaded: [...document.fonts].some(f => f.family.replace(/"/g, '') === fam && f.status === 'loaded'), w, w0 };
        }, n);
        await t('B2. appliquée à un texte : font-family calculée, document.fonts.check, la largeur change ; servie en font/ttf + nosniff', async () => {
            const a = await applied(page, NAME);
            assert.match(a.css, new RegExp(`^"?${NAME}"?,`), a.css); assert.ok(a.check, 'document.fonts.check'); assert.ok(a.loaded, 'FontFace chargée'); assert.notEqual(Math.round(a.w), Math.round(a.w0), 'dessinée dans la police');
            const h = await page.evaluate(async i => { const r = await fetch('api.php?action=polices_fichier_file&id=' + i); return { t: r.headers.get('content-type'), n: r.headers.get('x-content-type-options'), s: r.status }; }, id);
            assert.deepEqual(h, { t: 'font/ttf', n: 'nosniff', s: 200 });
            const bad = await page.evaluate(async () => Promise.all(['../index', '..%2F..%2Fapi', 'zzzz', '0123456789abcdef01234567'].map(async x => (await fetch('api.php?action=polices_fichier_file&id=' + x)).status)));
            assert.deepEqual(bad, [404, 404, 404, 404], 'aucun chemin de dehors');
        });

        await t('B3. toujours là après un rechargement (même sans la copie du navigateur) ; dans les menus de polices de l’app', async () => {
            await page.reload(); await ready(page);
            assert.equal(await page.evaluate(i => window.LCNDA_FONTS.stack('file:' + i), id), `"${NAME}",system-ui,sans-serif`, 'tout de suite (copie gardée)');
            await page.evaluate(() => localStorage.removeItem('lcnda-polices-importees')); await page.reload(); await ready(page);
            await until(page, i => window.LCNDA_FONTS.files().some(f => f.id === i), id, 'relue sur le serveur');
            const a = await applied(page, NAME); assert.ok(a.check && a.loaded, 'chargée après rechargement');
            const o = await page.evaluate(i => { const h = window.LCNDA_FONTS.options('file:' + i); return { sel: /<option value="file:[a-f0-9]+"[^>]*selected/.test(h), g: /data-lcf-g="file"/.test(h), all: window.LCNDA_FONTS.all().some(r => r[0] === 'file:' + i), name: window.LCNDA_FONTS.options('Police Essai LCNDA', { format: 'name' }).includes('selected') }; }, id);
            assert.deepEqual(o, { sel: true, g: true, all: true, name: true });
            // Réglages → Apparence : le menu de la police de l'app la propose
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'look_theme'; (A.state.regATab ||= {}).look_theme = 'Texte et liens'; A.setModule('maintenance'); });
            await page.waitForSelector('#font-family-select', { state: 'attached', timeout: 20000 });
            assert.ok(await page.$eval('#font-family-select', (s, i) => !!s.querySelector(`option[value="file:${i}"]`), id), 'Apparence → police de l’app');
        });

        await t('B4. ✎ renommée : la liste, la pile, l’ancien nom marche encore (un outil qui a gardé le nom)', async () => {
            await openPicker(page, { value: 'file:' + id });
            await page.selectOption('dialog.lcf-dlg [data-lcf-fam]', 'file');
            assert.equal(await page.$$eval('dialog.lcf-dlg .lcf-row', l => l.length), 1);
            await page.click(`dialog.lcf-dlg [data-lcf-ren="${id}"]`);
            await page.fill('dialog.lcf-dlg [data-lcf-iname]', NAME2); await page.press('dialog.lcf-dlg [data-lcf-iname]', 'Enter');
            await until(page, n => [...document.querySelectorAll('dialog.lcf-dlg .lcf-row .lcf-name')].some(e => e.textContent.startsWith(n)), NAME2, 'renommée dans la liste');
            assert.match((await msg(page)).text, /renommée/);
            assert.ok(await page.$eval('dialog[open].lcf-dlg', e => e.open), 'la fenêtre reste ouverte');
            await page.keyboard.press('Escape'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            assert.equal(await page.evaluate(i => window.LCNDA_FONTS.label('file:' + i), id), NAME2);
            const f = await page.evaluate(i => window.LCNDA_FONTS.files().find(x => x.id === i), id); assert.equal(f.aliases[0], NAME, 'l’ancien nom gardé'); assert.equal(f.name, NAME2);
            const a2 = await applied(page, NAME2); assert.ok(a2.check && a2.loaded, 'le nouveau nom');
            const a1 = await page.evaluate(async n => { await document.fonts.load(`40px "${n}"`, 'J'); return document.fonts.check(`40px "${n}"`); }, NAME); assert.ok(a1, 'l’ancien nom');
        });

        await t('B5. 🗑 supprimée tout de suite, puis « ↶ Annuler » la remet (jamais de confirm())', async () => {
            await openPicker(page, { value: 'georgia' });
            await page.selectOption('dialog.lcf-dlg [data-lcf-fam]', 'file');
            await page.click(`dialog.lcf-dlg [data-lcf-del="${id}"]`);
            await until(page, () => !document.querySelector('dialog.lcf-dlg .lcf-row'), null, 'plus dans la liste');
            assert.match(await page.$eval('dialog.lcf-dlg .lcf-list', e => e.textContent), /Aucune police importée/);
            assert.equal(await page.evaluate(() => window.LCNDA_FONTS.files().length), 0);
            const st = await page.evaluate(async () => (await (await fetch('api.php?action=polices_fichier_list')).json()).fonts.length); assert.equal(st, 0, 'supprimée sur le serveur');
            const undo = page.locator('.toast button', { hasText: 'Annuler' }).last(); await undo.waitFor({ timeout: 5000 });
            assert.match(await page.locator('.toast', { hasText: NAME2 }).last().textContent(), /supprimée/);
            await undo.click();
            await until(page, i => !!document.querySelector(`dialog.lcf-dlg .lcf-row[data-lcf-id="file:${i}"]`), id, 'remise dans la fenêtre ouverte');
            assert.equal(await page.evaluate(i => window.LCNDA_FONTS.label('file:' + i), id), NAME2);
            assert.ok(fs.existsSync(path.join(tmp, 'polices', id + '.ttf')));
            await page.keyboard.press('Escape'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
        });

        await t('B6. un faux .ttf, un .txt, un fichier trop gros : refusés avec un message clair (la page, puis le serveur)', async () => {
            await openPicker(page, { value: 'georgia' });
            for (const [f, re] of [['faux.ttf', /pas une police valable : son contenu/], ['notes.txt', /pas une police : choisis un fichier \.ttf/], ['gros.ttf', /trop gros \(10 Mo au plus\)/]]) {
                await choose(page, fp(f));
                await until(page, () => /is-error/.test(document.querySelector('dialog.lcf-dlg [data-lcf-imsg]').className), null, 'refus de ' + f);
                const m = await msg(page); assert.match(m.text, re, f); assert.ok(!m.hidden);
                assert.ok(await page.$eval('dialog.lcf-dlg [data-lcf-panel]', e => e.hidden), 'pas de panneau d’import');
            }
            await shot(page, 'import-refus-1400');
            await page.keyboard.press('Escape'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            // le serveur vérifie lui aussi (envoi direct, sans la page)
            const s1 = await post(page, 'polices_fichier_add', fs.readFileSync(fp('faux.ttf')), 'faux.ttf'); assert.equal(s1.status, 422); assert.match(s1.body.error, /pas une police valable/);
            const s2 = await post(page, 'polices_fichier_add', ttf, 'police.php'); assert.equal(s2.status, 422); assert.match(s2.body.error, /pas une police : choisis/);
            const s3 = await post(page, 'polices_fichier_add', big, 'gros.ttf'); assert.equal(s3.status, 422); assert.match(s3.body.error, /trop gros/);
            const s4 = await post(page, 'polices_fichier_add', woff, 'police.ttf'); assert.equal(s4.status, 422); assert.match(s4.body.error, /ne correspond pas à son extension/);
            const s5 = await page.evaluate(async () => { const fd = new FormData(); fd.append('file', new Blob(['x']), 'a.ttf'); return (await fetch('api.php?action=polices_fichier_add', { method: 'POST', body: fd })).status; }); assert.equal(s5, 419, 'sans jeton CSRF');
            assert.deepEqual(fs.readdirSync(path.join(tmp, 'polices')).sort(), [id + '.ttf', 'index.json'].sort(), 'rien d’autre rangé');
        });

        await t('B7. WOFF : le nom lu dans la table « name » décompressée ; accepté par le serveur', async () => {
            const nm = await page.evaluate(async ([a, b]) => { const mk = (b64, n) => new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], n); const x = await window.LCNDA_FONTS.inspectFile(mk(a, 'x.ttf')), y = await window.LCNDA_FONTS.inspectFile(mk(b, 'autre-nom.woff')); return [x.name, y.name, y.ext]; }, [ttf.toString('base64'), woff.toString('base64')]);
            assert.equal(nm[1], nm[0], 'même nom que le TTF'); assert.notEqual(nm[1], 'autre nom'); assert.equal(nm[2], 'woff');
            const s = await post(page, 'polices_fichier_add', woff, 'essai.woff'); assert.equal(s.status, 200); assert.equal(s.body.font.ext, 'woff');
            const ok = await page.evaluate(async i => { const r = await fetch('api.php?action=polices_fichier_file&id=' + i); return r.headers.get('content-type'); }, s.body.font.id); assert.equal(ok, 'font/woff');
            await page.evaluate(i => window.LCNDA_FONTS.deleteFile(i), s.body.font.id);
        });

        await t('B8. exports : le SVG d’un diagramme (⤓ SVG) et la page à imprimer contiennent l’@font-face de la police importée', async () => {
            await page.evaluate(() => window.LCNDA_FONTS.loadFiles(true));
            await until(page, () => !!window.LCNDA_EXT?.diagramsInternals && !!window.LCNDA_EXT?.diagramRender, null, 'diagrammes chargés', 30000);
            const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(async i => {
                const I = window.LCNDA_EXT.diagramsInternals, R = window.LCNDA_EXT.diagramRender, s = { kind: 'columns', ...R.KINDS.columns.sample() };
                s.o = { ...(s.o || {}), tx: { note: { text: 'Les MAZAUD de Naves', font: 'file:' + i } } };
                await I.exportAs('svg', 'Polices importées', s);
            }, id)]);
            const svg = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(svg, new RegExp(`font-family="&quot;${NAME2}&quot;`), 'le texte dans la police');
            assert.match(svg, new RegExp(`@font-face\\{font-family:"${NAME2}";src:url\\(data:font/ttf;base64,`), '@font-face dans le fichier');
            const b64 = svg.match(/data:font\/ttf;base64,([A-Za-z0-9+/=]+)/)[1]; assert.deepEqual(Buffer.from(b64, 'base64'), ttf, 'la police entière');
            const valid = await page.evaluate(x => !new DOMParser().parseFromString(x, 'image/svg+xml').querySelector('parsererror'), svg); assert.ok(valid, 'SVG valide');
            const html = await page.evaluate(n => window.LCNDA_FONTS.embedHtml(`<!doctype html><html><head><title>x</title></head><body><p style="font-family:&quot;${n}&quot;,serif">Jeanne</p></body></html>`), NAME2);
            assert.match(html, new RegExp(`<head><style data-lcnda-fonts="1">@font-face\\{font-family:"${NAME2}"`), 'page à imprimer');
            assert.equal(await page.evaluate(() => window.LCNDA_FONTS.embedSvg('<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Georgia">Jeanne Police Renommée LCNDA</text></svg>')), '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Georgia">Jeanne Police Renommée LCNDA</text></svg>', 'un texte qui cite le nom sans l’employer : rien d’ajouté');
        });

        await t('B9. 390 px, thème sombre : la fenêtre, le panneau d’import et les messages ne dépassent pas', async () => {
            const q = await ctx.newPage(); watch(q); await q.setViewportSize({ width: 390, height: 844 });
            await q.goto(base); await ready(q);
            await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openPicker(q, { value: 'file:' + id });
            const over = () => q.evaluate(() => { const W = document.documentElement.clientWidth, out = []; document.querySelectorAll('dialog.lcf-dlg, dialog.lcf-dlg *').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1) && !e.closest('.lcf-list')) out.push(e.className || e.tagName); }); return { out: out.slice(0, 5), scroll: document.documentElement.scrollWidth - W }; });
            await q.selectOption('dialog.lcf-dlg [data-lcf-fam]', 'file');
            let o = await over(); assert.deepEqual(o.out, []); assert.ok(o.scroll <= 0);
            const acts = await q.$eval('dialog.lcf-dlg .lcf-row .lcf-acts', e => { const b = e.getBoundingClientRect(), l = e.closest('.lcf-list').getBoundingClientRect(); return b.right <= l.right + 1 && b.width > 40; }); assert.ok(acts, '✎ 🗑 visibles dans la ligne');
            await choose(q, fp('essai-police.ttf')); await q.waitForSelector('dialog.lcf-dlg [data-lcf-panel]:not([hidden])');
            await q.fill('dialog.lcf-dlg [data-lcf-iname]', 'Un nom de police vraiment très long pour voir si quelque chose déborde à 390 px');
            o = await over(); assert.deepEqual(o.out, [], 'panneau d’import'); assert.ok(o.scroll <= 0);
            const dark = await q.$eval('dialog.lcf-dlg [data-lcf-panel]', e => getComputedStyle(e).backgroundColor); assert.equal(dark, 'rgb(36, 36, 36)', 'panneau sombre');
            await shot(q, 'import-390-sombre');
            const actBg = await q.$eval('dialog.lcf-dlg .lcf-act', e => getComputedStyle(e).backgroundColor); assert.equal(actBg, 'rgb(36, 36, 36)', '✎ 🗑 sombres');
            await q.click('dialog.lcf-dlg [data-lcf-icancel]');
            await choose(q, fp('faux.ttf')); await until(q, () => /is-error/.test(document.querySelector('dialog.lcf-dlg [data-lcf-imsg]').className), null, 'refus');
            o = await over(); assert.deepEqual(o.out, [], 'message d’erreur');
            const errBg = await q.$eval('dialog.lcf-dlg [data-lcf-imsg]', e => getComputedStyle(e).backgroundColor); assert.equal(errBg, 'rgb(58, 22, 22)', 'message sombre');
            await shot(q, 'refus-390-sombre');
            await q.keyboard.press('Escape'); await q.close();
        });

        await t('B10. mode consultation (lecture seule) : pas d’import (bouton éteint, raison dite ; le serveur refuse en 423)', async () => {
            await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'essai-1234' } }));
            await page.reload(); await ready(page);
            await openPicker(page, { value: 'georgia' });
            await until(page, () => document.querySelector('dialog.lcf-dlg [data-lcf-imp]').disabled && !document.querySelector('dialog.lcf-dlg [data-lcf-ro]').hidden, null, 'bouton éteint');
            assert.match(await page.$eval('dialog.lcf-dlg [data-lcf-ro]', e => e.textContent), /Lecture seule/);
            await page.selectOption('dialog.lcf-dlg [data-lcf-fam]', 'file');
            assert.equal(await page.$$eval('dialog.lcf-dlg .lcf-acts', l => l.length), 0, 'ni ✎ ni 🗑');
            assert.equal(await page.$$eval('dialog.lcf-dlg .lcf-row', l => l.length), 1, 'la police reste utilisable');
            await page.keyboard.press('Escape');
            const s = await post(page, 'polices_fichier_add', ttf, 'essai.ttf'); assert.equal(s.status, 423); assert.match(s.body.error, /Mode consultation/);
            const d = await page.evaluate(async i => (await fetch('api.php?action=polices_fichier_delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: i, csrf: window.LCNDA_APP.state.csrf }) })).status, id); assert.equal(d, 423);
            const out = await page.evaluate(async () => { const r = await fetch('api.php?action=kiosk_exit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify({ password: 'essai-1234', csrf: window.LCNDA_APP.state.csrf }) }); return (await r.json()).on; });
            assert.equal(out, false, 'sortie du mode consultation');
        });

        await t('B11. console propre', async () => { assert.deepEqual(errors.filter(e => !/net::|ResizeObserver/.test(e)), []); });
    } finally {
        await browser.close(); srv.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
