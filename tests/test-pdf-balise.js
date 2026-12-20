'use strict';
/**
 * ♿📄 PDF accessibles (balisés) : le texte « alt » des images (les descriptions écrites pour les lecteurs d'écran, réglage
 * « genealogie-media-alt ») arrive dans le PDF.   flock …/browser.lock node tests/test-pdf-balise.js
 *  1. Sans navigateur (electron/pdf-balise.js) : réglages de Chromium (generateTaggedPDF + generateDocumentOutline), requête
 *     nettoyée (pas de script, pas d'image « lazy »), nom de fichier proposé sûr, chemin de la fenêtre « Enregistrer » revérifié
 *     (absolu, .pdf, pas un dossier, dossier existant), <title> et lang ajoutés s'ils manquent.
 *  2. Statique : chaque printToPDF de l'app (electron/, assets/js) passe par les réglages balisés ; le pont (preload.js) ne donne
 *     jamais de chemin ; le gestionnaire « lcnda:save-pdf » vérifie l'expéditeur (fromApp) avant tout, prend le chemin dans la
 *     fenêtre système seulement et le revérifie (pdfTarget).
 *  3. Le vrai electron/main.js, chargé avec un faux module electron : « lcnda:save-pdf » d'une autre page → « Refusé ».
 *  4. Navigateur (base d'essai tests/prendre-depuis-seed.js) : sans l'app de bureau, la fenêtre « Imprimer » garde « ⤓ PDF » et dit
 *     que Chrome / Edge font un PDF accessible ; avec le pont (window.lcnda.savePdf simulé), « 📄 Enregistrer en PDF accessible »
 *     envoie le document (album photo, livre de famille) et son format ; ce document, rendu en PDF balisé par Chromium (Playwright :
 *     page.pdf({tagged, outline}), le même moteur que printToPDF d'Electron), contient /StructTreeRoot, /Lang, le titre, un
 *     sommaire (/Outlines) et les descriptions des images en /Alt.
 * Ce qui ne s'essaie pas ici : la vraie fenêtre Electron (printToPDF dans une fenêtre cachée, la fenêtre système « Enregistrer »).
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const Module = require('node:module');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const P = require('../electron/pdf-balise.js');
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; console.log('✓ ' + msg); };

/* ── PDF : les flux décompressés, les textes /Alt, /Lang, /Title ── */
function pdfText(buf) {
    const s = buf.toString('latin1'); let all = s; const re = /stream\r?\n/g; let m;
    while ((m = re.exec(s))) { const a = m.index + m[0].length, b = s.indexOf('endstream', a); if (b < 0) break; try { all += '\n' + zlib.inflateSync(Buffer.from(s.slice(a, b), 'latin1')).toString('latin1'); } catch (_) { /* pas compressé */ } }
    return all;
}
function pdfString(tok) {
    let bytes;
    if (tok.startsWith('<')) bytes = Buffer.from(tok.slice(1, -1).replace(/\s+/g, ''), 'hex');
    else {
        const t = tok.slice(1, -1), out = [];
        for (let i = 0; i < t.length; i++) {
            const c = t[i];
            if (c !== '\\') { out.push(c.charCodeAt(0) & 255); continue; }
            const d = t[++i];
            if (/[0-7]/.test(d)) { let o = d; while (o.length < 3 && /[0-7]/.test(t[i + 1])) o += t[++i]; out.push(parseInt(o, 8) & 255); }
            else out.push(({ n: 10, r: 13, t: 9, b: 8, f: 12 })[d] ?? d.charCodeAt(0));
        }
        bytes = Buffer.from(out);
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) { const b = Buffer.from(bytes.subarray(2)); b.swap16(); return b.toString('utf16le'); }
    return bytes.toString('latin1');
}
const pdfStrings = (all, key) => [...all.matchAll(new RegExp(`/${key}\\s*(\\((?:\\\\.|[^\\\\)])*\\)|<[0-9A-Fa-f\\s]*>)`, 'g'))].map(m => pdfString(m[1]));
const norm = s => String(s).normalize('NFC').replace(/[’']/g, "'");

async function main() {
    /* ── 1. sans navigateur ── */
    const o = P.pdfOptions({ paper: 'A5', orientation: 'landscape' });
    ok(o.generateTaggedPDF === true && o.generateDocumentOutline === true && o.preferCSSPageSize === true && o.pageSize === 'A5' && o.landscape === true, 'printToPDF : PDF balisé + sommaire, format de la page (@page) d’abord, A5 paysage');
    ok(P.pdfOptions({ paper: 'custom', size: [254, 127] }).pageSize.width === 5 && P.pdfOptions({ paper: 'Lettre' }).pageSize === 'Letter' && P.pdfOptions({ paper: 'zzz' }).pageSize === 'A4', 'format libre en pouces (127 × 254 mm → 5 × 10 in), Lettre → Letter, inconnu → A4');
    const r = P.cleanRequest('<html><head><script>alert(1)</script></head><body><img src="a.png" loading="lazy" alt="x"></body></html>', { title: 'Livre\u0000 MAZAUD', paper: 'A4', orientation: 'x', size: ['a', 2] });
    ok(!/script/i.test(r.html) && !/lazy/.test(r.html) && /alt="x"/.test(r.html) && r.title === 'Livre  MAZAUD', 'requête nettoyée : ni script, ni image « lazy », ni caractère de contrôle dans le titre');
    ok(r.orientation === 'portrait' && r.size === null && P.cleanRequest(42, {}).error && P.cleanRequest('  ', {}).error && P.cleanRequest('x'.repeat(P.MAX_HTML + 1), {}).error, 'requête refusée : document absent, vide ou trop gros ; format inconnu → portrait, taille illisible ignorée');
    ok(P.safeFileName('../../etc/passwd') === 'etc passwd.pdf' && P.safeFileName('..\\..\\x') === 'x.pdf' && P.safeFileName(' . ') === 'Document.pdf', 'nom proposé : ni / ni \\, ni point au début (fichier caché)');
    ok(P.safeFileName('') === 'Document.pdf' && P.safeFileName('CON') === 'Document.pdf' && P.safeFileName('Album « Les VALOMBRE »') === 'Album « Les VALOMBRE ».pdf' && !/[:*?"<>|]/.test(P.safeFileName('a:b*c?"d<e>f|g')), 'nom proposé : vide ou réservé → Document.pdf, accents et guillemets français gardés, caractères interdits retirés');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdfb-'));
    fs.mkdirSync(path.join(tmp, 'dossier.pdf'));
    ok(P.pdfTarget(path.join(tmp, 'livre')) === path.join(tmp, 'livre.pdf') && P.pdfTarget(path.join(tmp, 'Livre.PDF')) === path.join(tmp, 'Livre.PDF'), 'chemin : .pdf ajouté s’il manque');
    ok(P.pdfTarget('livre.pdf') === '' && P.pdfTarget('') === '' && P.pdfTarget(null) === '' && P.pdfTarget(path.join(tmp, 'a\0b.pdf')) === '' && P.pdfTarget(path.join(tmp, 'dossier.pdf')) === '' && P.pdfTarget(path.join(tmp, 'absent', 'x.pdf')) === '', 'chemin refusé : relatif, vide, avec \\0, un dossier, ou dans un dossier qui n’existe pas');
    const w = P.withTitleAndLang('<p>Jean MAZAUD</p>', 'Fiche <MAZAUD>');
    ok(/<html lang="fr"/.test(w) && /<title>Fiche &lt;MAZAUD&gt;<\/title>/.test(w) && /charset/.test(w), 'document sans <html> : lang="fr", <title> (échappé) et charset ajoutés');
    ok(/<html lang="en"><head>(<meta charset="utf-8">)?<title>Already<\/title>/.test(P.withTitleAndLang('<!doctype html><html lang="en"><head><title>Already</title></head><body></body></html>', 'X')) && /<title>X<\/title>/.test(P.withTitleAndLang('<html><head><title> </title></head></html>', 'X')), 'titre et langue déjà là : gardés ; titre vide : rempli');
    fs.rmSync(tmp, { recursive: true, force: true });

    /* ── 2. statique ── */
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (['node_modules', 'vendor', 'build', 'dist'].includes(e.name) ? [] : walk(path.join(d, e.name))) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
    const calls = [];
    for (const f of [...walk(path.join(root, 'electron')), ...walk(path.join(root, 'assets', 'js'))]) {
        const src = fs.readFileSync(f, 'utf8'); let i = -1;
        while ((i = src.indexOf('printToPDF(', i + 1)) >= 0) calls.push({ f: path.relative(root, f), arg: src.slice(i + 11, src.indexOf(')', i + 11) + 1) });
    }
    ok(calls.length >= 1 && calls.every(c => /^pdfOptions\(/.test(c.arg) || /generateTaggedPDF:\s*true/.test(c.arg)), `chaque printToPDF de l’app est balisé (${calls.map(c => c.f).join(', ')})`);
    const pdfSrc = fs.readFileSync(path.join(root, 'electron', 'pdf-balise.js'), 'utf8');
    ok(/generateTaggedPDF:\s*true/.test(pdfSrc) && /generateDocumentOutline:\s*true/.test(pdfSrc) && /javascript:\s*false/.test(pdfSrc) && !/require\(['"]electron['"]\)/.test(pdfSrc), 'electron/pdf-balise.js : balisé + sommaire, fenêtre cachée sans JavaScript, sans dépendre d’Electron');
    const main = fs.readFileSync(path.join(root, 'electron', 'main.js'), 'utf8');
    const h = main.slice(main.indexOf("ipcMain.handle('lcnda:save-pdf'"), main.indexOf('\n});', main.indexOf("ipcMain.handle('lcnda:save-pdf'")));
    ok(h && /^ipcMain\.handle\('lcnda:save-pdf', async \(event, html, opts\) => \{\s*if \(!fromApp\(event\)\) return \{ ok: false, error: 'Refusé' \};/.test(h), 'main.js : « lcnda:save-pdf » vérifie l’expéditeur (fromApp) avant tout');
    ok(/dialog\.showSaveDialog\(win,/.test(h) && /pdfTarget\(result\.filePath\)/.test(h) && !/opts\.(path|file)/.test(h) && /if \(!file\) return/.test(h), 'main.js : le chemin vient seulement de la fenêtre « Enregistrer », revérifié (pdfTarget)');
    const pre = fs.readFileSync(path.join(root, 'electron', 'preload.js'), 'utf8'), line = pre.split('\n').find(l => /savePdf:/.test(l)) || '';
    ok(/'lcnda:save-pdf'/.test(line) && !/path|file/i.test(line.replace(/savePdf|lcnda:save-pdf/g, '')), 'preload.js : savePdf ne passe que le document et son format (ni chemin ni fichier)');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    ok(pkg.build.files.includes('electron/pdf-balise.js') && /"electron":\s*"\^?(\d+)/.test(JSON.stringify(pkg.devDependencies || {}) + JSON.stringify(pkg.dependencies || {})) && Number((JSON.stringify(pkg.devDependencies || {}) + JSON.stringify(pkg.dependencies || {})).match(/"electron":\s*"\^?(\d+)/)[1]) >= 30, 'package.json : pdf-balise.js dans l’app construite ; Electron ≥ 30 (generateTaggedPDF depuis 29, generateDocumentOutline depuis 30)');

    /* ── 3. le vrai main.js, avec un faux module electron ── */
    const handlers = {}, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdfb-ud-'));
    const mk = name => new Proxy(function () {}, { get: (t, k) => {
        if (k === 'then') return undefined; if (k === Symbol.toPrimitive) return () => ''; if (k === 'isPackaged') return false;
        if (name === 'ipcMain' && (k === 'handle' || k === 'on')) return (ch, fn) => { handlers[ch] = fn; };
        if (k === 'getPath') return () => ud; if (k === 'requestSingleInstanceLock') return () => false; if (k === 'whenReady') return () => new Promise(() => {});
        return mk(`${name}.${String(k)}`); }, apply: () => mk(`${name}()`), construct: () => mk(`new ${name}`) });
    const load0 = Module._load, exit0 = process.exit;
    Module._load = function (req, ...a) { return req === 'electron' ? new Proxy({}, { get: (t, k) => mk(String(k)) }) : load0.call(this, req, ...a); };
    process.exit = () => {};
    try { require('../electron/main.js'); } finally { Module._load = load0; process.exit = exit0; }
    const refused = await handlers['lcnda:save-pdf']?.({ sender: {}, senderFrame: { url: 'http://evil.example/' } }, '<h1>x</h1>', { path: '/tmp/x.pdf' });
    ok(refused && refused.ok === false && refused.error === 'Refusé', 'main.js chargé : « lcnda:save-pdf » venu d’une autre page → « Refusé »');
    fs.rmSync(ud, { recursive: true, force: true });

    /* ── 4. navigateur ── */
    const B = await require('./prendre-depuis-seed.js').start();
    const { page, ctx, api } = B;
    try {
        const ALT4 = 'Place de l’église de Treignac un jour de foire, devant la maison VALOMBRE';
        const ALT5 = 'Jean MAZAUD et Marie LACOMBE devant la ferme DURAND';
        // la description, comme la fenêtre du média l'écrit (réglage « genealogie-media-alt » : localStorage + base)
        const { findPhp, phpRuntimeArgs, devBundledPhp } = require('../electron/php-server.js');
        const php = findPhp([devBundledPhp()]) || 'php';
        const put = spawnSync(php, [...phpRuntimeArgs(php), '-r', `$p = new PDO('sqlite:' . getenv('DB')); $p->prepare("INSERT OR REPLACE INTO app_settings(key, value) VALUES('genealogie-media-alt', ?)")->execute([getenv('ALTS')]); echo 'ok';`],
            { encoding: 'utf8', env: { ...process.env, DB: path.join(B.tmp, 'genealogy.sqlite'), ALTS: JSON.stringify({ 4: ALT4, 5: ALT5 }) } });
        assert.equal(put.stdout, 'ok', put.stderr);
        await page.evaluate(([a, b]) => { const X = window.LCNDA_EXT.access; X.setMediaAlt(4, a); X.setMediaAlt(5, b); }, [ALT4, ALT5]);
        ok(await page.evaluate(() => window.LCNDA_EXT.access.mediaAlt(4)) === ALT4, 'descriptions des médias 4 et 5 écrites (lecteurs d’écran)');

        const dlgOpen = async () => { await page.waitForSelector('dialog.k-print[open] [data-k-go]', { timeout: 30000 }); await page.waitForTimeout(300); };
        const closeDlg = () => page.evaluate(() => document.querySelectorAll('dialog.k-print[open]').forEach(d => d.close()));

        // a) navigateur seul : « ⤓ PDF » et la phrase sur Chrome / Edge
        await page.evaluate(() => { window.LCNDA_UI.openPrintDialog({ title: 'Essai DURAND', html: '<h1>Essai</h1>' }); });
        await dlgOpen();
        const plain = await page.evaluate(() => ({ pdf: document.querySelector('dialog.k-print [data-k-pdf]')?.textContent.trim(), note: document.querySelector('dialog.k-print [data-k-pdfnote]')?.textContent || '', go: !!document.querySelector('dialog.k-print [data-k-go]') }));
        ok(plain.pdf === '⤓ PDF' && plain.go && /Chrome et Edge font un PDF accessible/.test(plain.note), 'navigateur : « ⤓ PDF » et « 🖨 Imprimer » gardés, une ligne dit que Chrome / Edge font un PDF accessible');
        await closeDlg();

        // b) app de bureau (pont simulé) : « 📄 Enregistrer en PDF accessible »
        await page.evaluate(() => { window.__pdf = []; window.lcnda = { savePdf: async (html, o) => { window.__pdf.push({ html, o }); return { ok: true, name: 'essai.pdf', size: 1 }; } }; });
        const sendFromDialog = async () => {
            await dlgOpen();
            const b = await page.evaluate(() => ({ pdf: document.querySelector('dialog.k-print [data-k-pdf]')?.textContent.trim(), note: !!document.querySelector('dialog.k-print [data-k-pdfnote]'), go: !!document.querySelector('dialog.k-print [data-k-go]') }));
            const n0 = await page.evaluate(() => window.__pdf.length);
            await page.click('dialog.k-print [data-k-pdf]');
            await page.waitForFunction(k => window.__pdf.length > k, n0, { timeout: 30000 });
            await page.waitForTimeout(200);
            return { b, sent: await page.evaluate(() => window.__pdf[window.__pdf.length - 1]), open: await page.evaluate(() => !!document.querySelector('dialog.k-print[open]')) };
        };
        // l'album photo (heritage-albums.js : UI.printSheets, alt = la description)
        const al = await page.evaluate(() => window.LCNDA_APP.api('albums_write', {}, { method: 'POST', body: { op: 'create', title: 'Album des VALOMBRE', media_ids: [4, 5], per_page: 2 } }).then(r => (r?.result ?? r)));
        const albumId = al?.album?.id || al?.id; assert.ok(albumId, JSON.stringify(al));
        await page.evaluate(id => window.LCNDA_EXT.albums.print(id), albumId);
        const A1 = await sendFromDialog();
        ok(A1.b.pdf === '📄 Enregistrer en PDF accessible' && !A1.b.note && A1.b.go, 'app de bureau : « 📄 Enregistrer en PDF accessible » à côté de « 🖨 Imprimer » (sans la phrase pour le navigateur)');
        ok(!A1.open && A1.sent.o.title && ['A4', 'A5', 'custom'].includes(A1.sent.o.paper) && ['portrait', 'landscape'].includes(A1.sent.o.orientation) && !('path' in A1.sent.o), 'album : document envoyé avec titre et format (jamais de chemin), la fenêtre se ferme');
        ok(A1.sent.html.includes(`alt="${ALT4}"`) && A1.sent.html.includes(`alt="${ALT5}"`) && /<html lang="fr"/.test(A1.sent.html) && /<title>[^<]+<\/title>/.test(A1.sent.html), 'album : <img alt> = les descriptions, <html lang>, <title>');

        // le livre de famille (lib/family_book.php, comme heritage-book.js : la fenêtre « Imprimer » commune)
        await page.evaluate(async () => {
            const r = await fetch('api.php?action=export_family_book&inline=1&photos=1&photo_count=6&bio=1', { credentials: 'same-origin' });
            let html = await r.text(); const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
            html = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<head>/i, `<head><base href="${base}">`).replace(/<\/head>/i, '<style>.actions{display:none!important}</style></head>');
            window.LCNDA_UI.openPrintDialog({ title: 'Livre de famille MAZAUD', key: 'livre-famille', photos: true, margin: 12, html });
        });
        const L1 = await sendFromDialog();
        ok(L1.sent.html.includes(`alt="${ALT4}"`) && L1.sent.html.includes(`alt="${ALT5}"`) && /<h1>/.test(L1.sent.html) && /<h2/.test(L1.sent.html) && /<h3>/.test(L1.sent.html), 'livre de famille : titres h1–h3 et <img alt> = les descriptions');

        // sombre et 390 px : le bouton tient dans la fenêtre, rien ne déborde
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => { window.LCNDA_UI.openPrintDialog({ title: 'Fiche de Jean MAZAUD', html: '<h1>Jean MAZAUD</h1>' }); });
        await dlgOpen();
        const m390 = await page.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'), b = d.querySelector('[data-k-pdf]').getBoundingClientRect(), r = d.getBoundingClientRect();
            return { w: r.width, sw: document.documentElement.scrollWidth, inside: b.left >= r.left - 1 && b.right <= r.right + 1 && b.width > 0, dsw: d.querySelector('form').scrollWidth - d.querySelector('form').clientWidth }; });
        ok(m390.w <= 390 && m390.sw <= 391 && m390.inside && m390.dsw <= 1, `sombre, 390 px : la fenêtre et « 📄 Enregistrer en PDF accessible » tiennent (${Math.round(m390.w)} px)`);
        await closeDlg(); await page.setViewportSize({ width: 1440, height: 900 }); await page.evaluate(() => { delete document.documentElement.dataset.theme; });

        // le PDF balisé, comme dans l'app de bureau : requête nettoyée, titre + langue, puis printToPDF balisé (Playwright, même moteur)
        const render = async (sent) => {
            const req = P.cleanRequest(sent.html, sent.o), opt = P.pdfOptions(req), p2 = await ctx.newPage();
            await p2.setContent(P.withTitleAndLang(req.html, req.title), { waitUntil: 'load', timeout: 60000 });
            const buf = await p2.pdf({ tagged: opt.generateTaggedPDF, outline: opt.generateDocumentOutline, preferCSSPageSize: opt.preferCSSPageSize, printBackground: opt.printBackground, landscape: opt.landscape, ...(typeof opt.pageSize === 'string' ? { format: opt.pageSize } : { width: opt.pageSize.width + 'in', height: opt.pageSize.height + 'in' }) });
            await p2.close();
            return { buf, all: pdfText(buf) };
        };
        for (const [label, sent, outline] of [['album', A1.sent, false], ['livre de famille', L1.sent, true]]) {
            const { buf, all } = await render(sent);
            const alts = pdfStrings(all, 'Alt').map(norm), langs = pdfStrings(all, 'Lang'), titles = pdfStrings(all, 'Title');
            ok(buf.slice(0, 5).toString() === '%PDF-' && /\/StructTreeRoot/.test(all) && /\/MarkInfo\s*<<[^>]*\/Marked\s+true/.test(all), `${label} : PDF balisé (/StructTreeRoot, /MarkInfo Marked)`);
            ok(alts.includes(norm(ALT4)) && alts.includes(norm(ALT5)), `${label} : les descriptions des images sont dans le PDF (/Alt « ${ALT4.slice(0, 28)}… »)`);
            ok(langs.some(l => /^fr/.test(l)) && titles.some(t => t.trim().length > 0), `${label} : langue (/Lang fr) et titre du document`);
            if (outline) ok(/\/Outlines/.test(all) && /\/H1|\/H2/.test(all), `${label} : sommaire (signets) et titres balisés (/H1, /H2)`);
        }
        ok(B.errs.length === 0, 'aucune erreur JavaScript' + (B.errs.length ? ' : ' + B.errs.join(' | ') : ''));
    } finally { await B.stop(); }
    console.log(`✓ PDF accessibles : ${n} vérifications`);
}
main().then(() => process.exit(0), e => { console.error('✗', e && e.stack || e); process.exit(1); });
