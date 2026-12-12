'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✒️ 📐 Outils v1b — dessin vectoriel (heritage-vector-v1b.js) et mise en page des livres (heritage-layout-v1b.js) :   node tests/test-outils-v1b.js
 *   moteur (Node) : 30 décalage, 31 coins arrondis, 32 ciseaux et gomme, 33 (diviser : navigateur), 34 symboles, 35 nuancier global,
 *   36 effets, 37 styles de texte ; 38 rechercher et remplacer, 39 tableaux, 41 renvois, 42 import (Word → HTML), 43 sections en chiffres
 *   romains, 44 PDF/X-1a CMJN, 45 légendes (modèle) ;
 *   navigateur : chaque outil dans l’éditeur (menus, fenêtres, résultat dans le document), 40 veuves et orphelines, 45 légendes depuis la base
 *   sans les vivants ni les confidentiels, 44 sortie imprimeur téléchargée ; les fenêtres à 390 px en clair et en sombre (rien ne dépasse) ;
 *   aucune erreur dans la page. Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const VX = require('../assets/js/heritage-vector-v1b.js');
const LY = require('../assets/js/heritage-layout-v1b.js');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-v1b-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const py = (code, ...args) => spawnSync('python3', ['-I', '-c', code, ...args], { encoding: 'utf8' });
const hasPy = mod => py(`import ${mod}`).status === 0;
const sq = (x, y, s) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }].map(p => ({ ...p, i: null, o: null }));

(async () => {
    /* ═════════ Moteur : dessin vectoriel ═════════ */
    await t('31 coins arrondis : un carré de 100 au rayon 10 → 8 points (2 par coin, avec poignées) ; rayon 0 : rien', () => {
        const o = { id: 'a', type: 'path', closed: true, pts: sq(0, 0, 100), rc: 10 }, v = VX.rounded(o);
        assert.equal(v.pts.length, 8); assert.equal(v.rc, undefined); assert.ok(v.pts.some(p => p.o || p.i), 'des courbes');
        assert.ok(v.pts.every(p => p.x >= -0.01 && p.x <= 100.01), 'reste dans la forme');
        assert.equal(VX.rounded({ ...o, rc: 0 }), null);
    });
    await t('32 ciseaux : un carré fermé coupé au milieu d’un côté s’ouvre ; un trait ouvert devient deux ; trop loin : rien', () => {
        const c = VX.splitPathAt({ id: 'a', type: 'path', closed: true, pts: sq(0, 0, 100) }, 50, 0, 6, () => 'n');
        assert.equal(c.length, 1); assert.equal(c[0].closed, false); assert.deepEqual([c[0].pts[0].x, c[0].pts[0].y], [50, 0]);
        const line = { id: 'b', type: 'path', closed: false, pts: [{ x: 0, y: 0, i: null, o: null }, { x: 100, y: 0, i: null, o: null }] };
        const two = VX.splitPathAt(line, 40, 1, 6, () => 'n'); assert.equal(two.length, 2); assert.equal(two[0].pts.at(-1).x, 40);
        assert.equal(VX.splitPathAt(line, 40, 30), null);
    });
    await t('32 gomme : un trait traversé au milieu laisse deux morceaux', () => {
        const line = { id: 'b', type: 'path', closed: false, stroke: '#000000', sw: 2, pts: [{ x: 0, y: 0, i: null, o: null }, { x: 200, y: 0, i: null, o: null }] };
        const r = VX.erasePolyline(line, [[100, -30], [100, 30]], 10, () => 'n' + Math.random());
        assert.ok(Array.isArray(r) && r.length === 2, JSON.stringify(r)?.slice(0, 200));
    });
    await t('34 35 37 le document garde symboles, nuancier et styles (nettoyés) ; ce qui est faux est jeté', () => {
        const d = VX.cleanDocExtra({ swatches: [{ id: 's1', name: 'Bleu VALOMBRE', c: '#1A2B3C', global: true }, { id: 'x', c: 'rouge' }], symbols: [{ id: 'y1', name: '<b>Blason</b>', w: 10, h: 10, objs: [{ id: 'r', type: 'rect', x: 0, y: 0, w: 10, h: 10 }] }], pstyles: [{ id: 'p1', name: 'Titre', size: 40, bold: 1, font: 'Georgia<script>' }] });
        assert.deepEqual(d.swatches, [{ id: 's1', name: 'Bleu VALOMBRE', c: '#1a2b3c', global: true }]);
        assert.equal(d.symbols.length, 1); assert.ok(!/[<>]/.test(d.symbols[0].name)); assert.equal(d.pstyles[0].bold, true); assert.ok(!/[<>]/.test(d.pstyles[0].font));
        assert.deepEqual(VX.cleanDocExtra({}), {});
    });
    await t('35 couleur globale : la changer recolore toutes les formes liées (symboles compris) ; remplacer une couleur partout', () => {
        const doc = { objs: [{ id: 'a', type: 'rect', fill: '#111111', fillSw: 's1' }, { id: 'b', type: 'group', children: [{ id: 'c', type: 'rect', stroke: '#111111', strokeSw: 's1', fill: 'none' }] }], symbols: [{ id: 'y', objs: [{ id: 'd', type: 'rect', fill: '#111111', fillSw: 's1' }] }] };
        assert.equal(VX.recolorGlobal(doc, 's1', '#abcdef'), 3); assert.equal(doc.objs[1].children[0].stroke, '#abcdef'); assert.equal(doc.symbols[0].objs[0].fill, '#abcdef');
        assert.equal(VX.replaceColor(doc, '#ABCDEF', '#ff0000'), 3);
    });
    await t('36 effets : ombre, lueur et fusion → un filtre SVG dans les defs et mix-blend-mode ; sans effet : rien', () => {
        const defs = [], o = { id: 'r1', type: 'rect', x: 0, y: 0, w: 10, h: 10, sw: 0, fx: { shadow: { dx: 4, dy: 4, blur: 6, c: '#000000', op: 0.5 }, glow: { size: 6, c: '#f4c430', op: 0.8 }, blend: 'multiply' } };
        const svg = VX.fxSvg(o, defs, 'p', ' data-vx="r1"', () => '<rect/>', { rbox: () => ({ x: 0, y: 0, w: 10, h: 10 }) });
        assert.match(svg, /filter="url\(#pxr1\)"/); assert.match(svg, /mix-blend-mode:multiply/); assert.match(defs[0], /feOffset/); assert.match(defs[0], /feMerge/);
        assert.equal(VX.cleanFx({ blend: 'normal' }), null); assert.equal(VX.fxSvg({ id: 'z' }, [], 'p', '', () => ''), null);
    });
    await t('37 styles de texte : le style de paragraphe puis de caractère s’appliquent ; un style disparu est oublié', () => {
        const doc = { pstyles: [{ id: 'p1', size: 40, bold: true, font: 'Garamond' }], cstyles: [{ id: 'c1', fill: '#aa0000' }] }, o = { type: 'text', text: 'LACOMBE', size: 12, pst: 'p1', cst: 'c1' };
        assert.equal(VX.applyTextStyle(doc, o), true); assert.deepEqual([o.size, o.bold, o.font, o.fill], [40, true, 'Garamond', '#aa0000']);
        const o2 = { type: 'text', pst: 'gone' }; VX.applyTextStyle(doc, o2); assert.equal(o2.pst, undefined);
    });

    /* ═════════ Moteur : mise en page ═════════ */
    await t('43 sections : chiffres romains puis arabes, préfixe, sans numéro ; sans section : 1, 2, 3 (premier numéro du document)', () => {
        assert.deepEqual([1, 4, 9, 14, 40, 1994].map(LY.toRoman), ['i', 'iv', 'ix', 'xiv', 'xl', 'mcmxciv']); assert.equal(LY.toAlpha(28), 'ab');
        const d = { page: { start: 1 }, sections: [{ at: 0, style: 'roman', start: 1 }, { at: 3, style: 'arabic', start: 1 }, { at: 6, style: 'ALPHA', start: 1, prefix: 'Annexe ' }] };
        assert.deepEqual([0, 1, 2, 3, 4, 6, 7].map(i => LY.folio(d, i)), ['i', 'ii', 'iii', '1', '2', 'Annexe A', 'Annexe B']);
        assert.equal(LY.folio({ page: { start: 5 } }, 2), '7'); assert.equal(LY.folio({ page: {}, sections: [{ at: 0, style: 'none' }] }, 0), '');
        const c = LY.cleanExtra({ sections: [{ at: 3, style: 'pirate', start: -2 }, { at: 3, style: 'roman' }, { at: 0, style: 'roman', prefix: '<b>' }], keep: { on: 1, orphans: 9 } });
        assert.deepEqual(c.sections.map(s => [s.at, s.style, s.start]), [[0, 'roman', 1], [3, 'arabic', 1]]); assert.equal(c.sections[0].prefix, 'b'); assert.deepEqual(c.keep, { on: true, orphans: 5, widows: 2, heads: true });
        assert.deepEqual(LY.cleanExtra({}), {});
    });
    await t('38 rechercher et remplacer : seulement dans le texte (jamais les balises), majuscules, mot entier, caractères spéciaux', () => {
        const h = '<p data-ps="ps-body" style="color:#123">Jean MAZAUD &amp; Mazaud, MAZAUDIÈRE</p>';
        assert.deepEqual(LY.replaceInHtml(h, 'mazaud', 'LACOMBE', { word: true }), { html: '<p data-ps="ps-body" style="color:#123">Jean LACOMBE &amp; LACOMBE, MAZAUDIÈRE</p>', n: 2 });
        assert.equal(LY.replaceInHtml(h, 'Mazaud', 'X', { cs: true }).n, 1); assert.equal(LY.replaceInHtml(h, 'ps-body', 'X').n, 0, 'pas dans les attributs');
        assert.equal(LY.replaceInHtml(h, '&', 'et').html.includes('Jean MAZAUD et Mazaud'), true); assert.equal(LY.replaceInHtml(h, 'a+b', 'x').n, 0);
        assert.equal(LY.countInHtml('<p>DURAND</p><p>durand</p>', 'durand').length, 2);
    });
    await t('39 tableau : en-tête, cases jamais vides, titre ; tailles bornées', () => {
        const h = LY.tableHtml(3, 2, { head: true, caption: 'Les enfants DURAND', cells: [['Prénom', 'Naissance'], ['Paul', '1901']] });
        assert.match(h, /^<table><caption>Les enfants DURAND<\/caption><thead><tr><th>Prénom<\/th><th>Naissance<\/th><\/tr><\/thead><tbody><tr><td>Paul<\/td><td>1901<\/td><\/tr><tr><td> <\/td>/);
        assert.equal((LY.tableHtml(999, 99).match(/<tr>/g) || []).length, 200);
    });
    await t('41 renvois : vers un titre, une personne (nom écrit dans le texte), une photo ; introuvable : « ? » ; le numéro suit les sections', () => {
        const V = { page: { start: 1 }, pages: [
            { items: [{ id: 't1', type: 'text', x: 0, y: 0, html: '<p>voir page <span data-xref="t:les-valombre">?</span>, <span data-xref="n:jeanne-mazaud">?</span>, <span data-xref="m:7">?</span>, <span data-xref="t:absent">x</span></p>' }] },
            { items: [{ id: 'f', type: 'frame', mediaId: 7, x: 0, y: 0 }] },
            { items: [{ id: 't3', type: 'text', x: 0, y: 0, html: '<p data-ps="ps-chapter">Les VALOMBRE</p><p>Avec MAZAUD Jeanne.</p>' }] }] };
        LY.fillXrefs(V); assert.match(V.pages[0].items[0].html, /t:les-valombre">3<.*n:jeanne-mazaud">3<.*m:7">2<.*t:absent">\?</);
        V.sections = [{ at: 0, style: 'roman', start: 1 }]; LY.fillXrefs(V, i => LY.folio(V, i)); assert.match(V.pages[0].items[0].html, /t:les-valombre">iii</);
    });
    await t('42 import : un document du traitement de texte → titres en styles, gras, listes, vrai tableau avec en-tête, images à part', () => {
        const doc = { sections: [{ blocks: [{ t: 'p', st: 'h1', runs: [{ x: 'Chez les LACOMBE' }] }, { t: 'p', runs: [{ x: 'Un ' }, { x: 'grand', b: true }, { x: ' jour' }] }, { t: 'p', list: { k: 'ul' }, runs: [{ x: 'pain' }] },
            { t: 'table', head: 1, rows: [[{ blocks: [{ t: 'p', runs: [{ x: 'Nom' }] }] }, { blocks: [{ t: 'p', runs: [{ x: 'Année' }] }] }], [{ blocks: [{ t: 'p', runs: [{ x: 'Paul' }] }] }, { cs: 1, blocks: [] }]] },
            { t: 'img', src: 'media/a.jpg', cap: 'La ferme' }, { t: 'img', src: 'https://ailleurs/x.jpg' }] }] };
        const r = LY.docToHtml(doc);
        assert.match(r.html, /^<p data-ps="ps-chapter">Chez les LACOMBE<\/p><p data-ps="ps-body">Un <b>grand<\/b> jour<\/p><p data-ps="ps-list">• pain<\/p><table><thead><tr><th>Nom<\/th><th>Année<\/th><\/tr><\/thead><tbody><tr><td>Paul<\/td><td> <\/td><\/tr><\/tbody><\/table>$/);
        assert.deepEqual(r.images, [{ src: 'media/a.jpg', cap: 'La ferme' }]); assert.equal(r.tables, 1);
    });
    await t('45 légendes : modèle {personnes}, {lieu}, {date} ; ce qui manque disparaît avec sa ponctuation', () => {
        assert.equal(LY.captionText('{personnes}, {lieu}, {date}', { people: ['Jeanne MAZAUD', 'Paul DURAND'], place: 'Tulle', date: '1921' }), 'Jeanne MAZAUD et Paul DURAND, Tulle, 1921');
        assert.equal(LY.captionText('{titre} — {personnes}, {lieu} ({date})', { title: 'Noces', people: [], place: '', date: '1921' }), 'Noces (1921)');
        assert.equal(LY.captionText('{personnes}, {lieu}', {}), '');
    });
    await t('44 PDF/X-1a : version 1.3, OutputIntent GTS_PDFX (FOGRA39), CMJN, TrimBox dans BleedBox, renvois justes' + (hasPy('pypdf') ? ', relu par pypdf' : ''), () => {
        assert.deepEqual(LY.rgbToCmyk(255, 255, 255), [0, 0, 0, 0]); assert.deepEqual(LY.rgbToCmyk(0, 0, 0), [0, 0, 0, 255]); assert.deepEqual(LY.rgbToCmyk(255, 0, 0), [0, 255, 255, 0]);
        const tac = LY.rgbToCmyk(20, 10, 40, 260); assert.ok(tac.reduce((a, b) => a + b, 0) <= 260 * 2.55 + 2, `limite d’encre : ${tac}`);
        const pdf = Buffer.from(LY.pdfx([{ data: new Uint8Array([0, 0, 0, 0, 0, 255, 255, 0]), w: 2, h: 1, trimW: 283.46, trimH: 283.46, bleed: 8.5 }], { title: 'Livre VALOMBRE', profile: 'fogra39', date: new Date('2026-12-01T10:00:00Z') }));
        const s = pdf.toString('latin1'); assert.ok(s.startsWith('%PDF-1.3\n'));
        assert.match(s, /\/S \/GTS_PDFX \/OutputConditionIdentifier \(FOGRA39\)/); assert.match(s, /\/GTS_PDFXVersion \(PDF\/X-1:2001\)/); assert.match(s, /\/Trapped \/False/);
        assert.match(s, /\/ColorSpace \/DeviceCMYK/); assert.match(s, /\/MediaBox \[0 0 300.46 300.46\] \/BleedBox \[0 0 300.46 300.46\] \/TrimBox \[8.5 8.5 291.96 291.96\]/);
        const xref = Number(/startxref\n(\d+)/.exec(s)[1]); const rows = s.slice(xref).split('\n').slice(3).filter(l => / 00000 n $/.test(l)).map(l => Number(l.slice(0, 10)));
        rows.forEach((o, k) => assert.ok(s.slice(o).startsWith(`${k + 1} 0 obj`), `objet ${k + 1}`));
        fs.writeFileSync(path.join(tmp, 'x.pdf'), pdf);
        if (hasPy('pypdf')) { const r = py('import sys,pypdf;r=pypdf.PdfReader(sys.argv[1],strict=True);p=r.pages[0];print(len(r.pages),r.trailer["/Root"]["/OutputIntents"][0]["/S"],[round(float(v),1) for v in p.trimbox])', path.join(tmp, 'x.pdf')); assert.equal(r.stdout.trim(), '1 /GTS_PDFX [8.5, 8.5, 292.0, 292.0]', r.stderr); }
    });

    /* ═════════ Navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jeanne','MAZAUD','female',1,'deceased'),(2,'Paul','LACOMBE','male',0,'living'),(3,'Marie','DURAND','female',0,'deceased')");
$pdo->exec("UPDATE persons SET is_private=1 WHERE id=3");
$img = imagecreatetruecolor(60, 80); imagefill($img, 0, 0, imagecolorallocate($img, 40, 90, 200)); imagejpeg($img, MEDIA_DIR . '/noces.jpg', 95);
$pdo->exec("INSERT INTO places(id,name) VALUES(5,'Tulle')");
$pdo->exec("INSERT INTO media(id,title,media_type,filename,thumbnail,date_text) VALUES(1,'Noces VALOMBRE','image','noces.jpg','noces.jpg','1921')");
try { $pdo->exec("UPDATE media SET place_id=5 WHERE id=1"); } catch (Throwable $e) {}
foreach ([1, 2, 3] as $pid) { $pdo->exec("INSERT INTO media_tags(media_id,person_id) VALUES(1,$pid)"); }
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    const newPage = async ({ width = 1400, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, colorScheme: dark ? 'dark' : 'light' });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); } } catch (_) {} }, dark);
        const page = await ctx.newPage(); page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.layoutKit && window.LCNDA_EXT?.layoutV1b?.attach && window.LCNDA_EXT?.vectorV1b?.attach && window.LCNDA_EXT?.openLayoutDoc && window.LCNDA_EXT?.openVectorEditor && window.LCNDA_TEXT?.readFile, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const layoutDoc = () => ({ page: { w: 148, h: 210, margin: { t: 15, b: 15, i: 15, o: 15 } }, title: 'Livre VALOMBRE',
        masters: [{ id: 'A', name: 'A', items: [{ id: 'fo', type: 'text', x: 15, y: 198, w: 118, h: 8, html: '<p data-ps="ps-folio">{page}</p>' }] }],
        pages: [{ id: 'p1', master: 'A', items: [{ id: 't1', type: 'text', x: 15, y: 15, w: 118, h: 60, html: '<p data-ps="ps-body">Famille MAZAUD, voir page <span data-xref="t:les-valombre">?</span>.</p><p data-ps="ps-body">Encore MAZAUD ici.</p>' }] },
            { id: 'p2', master: 'A', items: [{ id: 'f2', type: 'frame', x: 20, y: 20, w: 80, h: 60, src: 'media/noces.jpg', mediaId: 1, fit: 'fit' }] },
            { id: 'p3', master: 'A', items: [{ id: 't3', type: 'text', x: 15, y: 15, w: 118, h: 80, html: '<p data-ps="ps-chapter">Les VALOMBRE</p><p data-ps="ps-body">Texte du chapitre.</p>' }] }] });
    const openLayout = async page => {
        const id = await page.evaluate(async d => { const K = window.LCNDA_EXT.layoutKit; return (await window.LCNDA_APP.api('save_layout_doc', {}, { method: 'POST', body: { name: 'Livre VALOMBRE', is_design: 0, doc: K.cleanDoc(d) } })).result.id; }, layoutDoc());
        await page.evaluate(id => window.LCNDA_EXT.openLayoutDoc(id, () => {}), id); await page.waitForSelector('dialog.ly-editor'); await page.waitForTimeout(500);
    };
    const lyCmd = async (page, k) => { await page.evaluate(() => [...document.querySelectorAll('.h-modal[open]')].forEach(d => d.close())); await page.waitForTimeout(80); await page.evaluate(k => document.querySelector(`dialog.ly-editor [data-ly-cmd="${k}"]`).click(), k); };
    const LI = (page, f) => page.evaluate(f);
    const topDlg = '.h-modal[open]';
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('.h-modal[open]')].forEach(d => d.close())).then(() => p.waitForTimeout(80));
    const fits = page => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), b = d.getBoundingClientRect(), over = [...d.querySelectorAll('input, select, button, label, p')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > b.right + 1 || r.left < b.left - 1); }).map(e => e.outerHTML.slice(0, 80));
        return { vw: innerWidth, right: b.right, sw: d.scrollWidth, cw: d.clientWidth, over, bg: getComputedStyle(d).backgroundColor, fg: getComputedStyle(d).color }; });
    try {
        /* ─── ✒️ dessin vectoriel ─── */
        const page = await newPage();
        await page.evaluate(() => window.LCNDA_EXT.openVectorEditor({})); await page.waitForSelector('.vx-dlg [data-vx-stage]'); await page.waitForTimeout(400);
        const V = (f, a) => page.evaluate(([f, a]) => new Function('V', 'a', `return (${f})(V, a)`)(window.LCNDA_EXT.vectorCurrent, a), [String(f), a]);
        const scr = (x, y) => page.evaluate(([x, y]) => { const w = document.querySelector('.vx-dlg [data-vx-world]'), m = w.getScreenCTM(), p = new DOMPoint(x, y).matrixTransform(m); return [p.x, p.y]; }, [x, y]);
        const drag = async (pts) => { const s = []; for (const p of pts) s.push(await scr(...p)); await page.mouse.move(...s[0]); await page.mouse.down(); for (const p of s.slice(1)) await page.mouse.move(...p, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300); };
        const reset = objs => V((V, objs) => { V.doc.objs.splice(0); V.addObjs(JSON.parse(JSON.stringify(objs)), 'essai'); V.doc.objs.splice(0, V.doc.objs.length, ...objs); V.select([]); return V.doc.objs.length; }, objs); // à leur place exacte (addObjs les centre)
        const rect = (id, x, y, w, h, fill = '#3366cc') => ({ id, type: 'rect', x, y, w, h, fill, stroke: 'none', sw: 0 });
        const vxCmd = async k => { await closeAll(page); await page.evaluate(k => document.querySelector(`.vx-dlg [data-vx-cmd="${k}"]`).click(), k); };
        await t('30 ⧈ Objet → Décaler le tracé : la fenêtre montre l’aperçu, « Décaler » ajoute un contour plus grand', async () => {
            await reset([rect('r1', 100, 100, 200, 120)]); await V(V => V.select(V.doc.objs.map(o => o.id)));
            await vxCmd('v1b_offset'); await page.waitForSelector(`${topDlg} [name="d"]`); await page.fill(`${topDlg} [name="d"]`, '12'); await page.dispatchEvent(`${topDlg} [name="d"]`, 'input'); await page.waitForTimeout(300);
            assert.ok(await page.$('.vx-dlg [data-v1b-ov] path'), 'aperçu bleu');
            await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(500);
            const objs = await V(V => V.doc.objs.map(o => ({ type: o.type, name: o.name, b: window.LCNDA_EXT.vectorInternals.box(o) })));
            assert.equal(objs.length, 2, JSON.stringify(objs)); const b = objs.find(o => o.name !== undefined && o.type !== 'rect')?.b || objs[1].b; assert.ok(b.w > 220 && b.w < 232 && b.h > 140 && b.h < 152, JSON.stringify(b));
        });
        await t('31 ◜ coins arrondis en direct (polygone) : dessinés en courbes, puis « figer » les change en points', async () => {
            await reset([{ id: 'pg', type: 'polygon', x: 100, y: 100, w: 200, h: 200, n: 6, rc: 18, fill: '#cc3366', stroke: 'none', sw: 0 }]); await V(V => V.select(V.doc.objs.map(o => o.id)));
            const d = await page.$eval('.vx-dlg [data-vx-content] [data-vx]', e => (e.getAttribute('d') || e.querySelector('path')?.getAttribute('d') || '')); assert.match(d, /C/, d.slice(0, 80));
            await vxCmd('v1b_roundbake'); await page.waitForTimeout(300);
            const o = await V(V => V.doc.objs[0]); assert.equal(o.type, 'path'); assert.equal(o.rc, undefined); assert.equal(o.pts.length, 12);
        });
        await t('32 ✂️ ciseaux (C) sur un carré : il s’ouvre ; 🔪 cutter (K) à travers un rectangle : deux morceaux ; 🧽 gomme (E) sur un trait : deux morceaux', async () => {
            await reset([{ id: 'sq', type: 'path', closed: true, pts: sq(100, 100, 200), fill: 'none', stroke: '#000000', sw: 3 }]);
            await V(V => V.setTool('v1b_scissors')); const [x, y] = await scr(200, 100); await page.mouse.click(x, y); await page.waitForTimeout(300);
            let o = await V(V => V.doc.objs.map(o => ({ type: o.type, closed: o.closed }))); assert.deepEqual(o, [{ type: 'path', closed: false }]);
            await reset([rect('k', 100, 100, 200, 100)]); await V(V => { V.select([]); V.setTool('v1b_knife'); }); await drag([[200, 60], [205, 150], [210, 240]]);
            o = await V(V => V.doc.objs.length); assert.equal(o, 2, 'deux morceaux');
            await reset([{ id: 'ln', type: 'path', closed: false, pts: [{ x: 100, y: 300, i: null, o: null }, { x: 400, y: 300, i: null, o: null }], fill: 'none', stroke: '#000000', sw: 4 }]);
            await V(V => { V.select([]); V.setTool('v1b_eraser'); }); await drag([[250, 260], [250, 300], [250, 340]]);
            o = await V(V => V.doc.objs.length); assert.equal(o, 2, 'trait gommé en deux');
        });
        await t('33 ✂ Diviser deux rectangles qui se chevauchent : un groupe de 3 zones ; ◒ création de forme (B) en glissant sur deux zones : réunies ; ⊚ tracé composé (avec un trou)', async () => {
            await reset([rect('a', 100, 100, 200, 120, '#ff0000'), rect('b', 200, 150, 200, 120, '#0000ff')]);
            await V(V => { V.select(V.doc.objs.map(o => o.id)); }); await vxCmd('v1b_divide'); await page.waitForTimeout(500);
            const g = await V(V => V.doc.objs.map(o => ({ type: o.type, n: (o.children || []).length }))); assert.deepEqual(g, [{ type: 'group', n: 3 }]);
            await reset([rect('a', 100, 100, 200, 120, '#ff0000'), rect('b', 200, 150, 200, 120, '#0000ff')]);
            await V(V => { V.select(V.doc.objs.map(o => o.id)); V.setTool('v1b_builder'); }); await page.waitForTimeout(300); await drag([[150, 130], [250, 180], [350, 250]]);
            const n = await V(V => V.doc.objs.length); assert.equal(n, 1, 'une seule forme');
            await reset([rect('o', 100, 100, 200, 200, '#008800'), rect('i', 150, 150, 100, 100, '#008800')]);
            await V(V => V.select(V.doc.objs.map(o => o.id))); await vxCmd('v1b_compound'); await page.waitForTimeout(400);
            const c = await V(V => V.doc.objs.map(o => [o.type, o.rule || o.fillRule || '', (o.d || '').split('M').length - 1])); assert.equal(c.length, 1); assert.ok(c[0][2] >= 2 || c[0][0] === 'svgpath', JSON.stringify(c));
        });
        await t('34 🔣 symbole : « Nouveau symbole » lie l’objet ; la bibliothèque place une 2e instance ; redéfinir change les deux', async () => {
            await reset([rect('s', 100, 100, 60, 60, '#aa5500')]); await V(V => V.select([V.doc.objs[0].id])); await vxCmd('v1b_tosymbol'); await page.waitForTimeout(300);
            const s = await V(V => ({ syms: (V.doc.symbols || []).length, inst: V.doc.objs.filter(o => o.sym).length })); assert.deepEqual(s, { syms: 1, inst: 1 });
            await vxCmd('v1b_symbols'); await page.waitForSelector(`${topDlg} [data-v1b-syms]`); await page.click(`${topDlg} [data-v1b-syms] [data-sym] button`); await page.waitForTimeout(300);
            await page.keyboard.press('Escape'); await page.waitForTimeout(200);
            assert.equal(await V(V => V.doc.objs.filter(o => o.sym).length), 2);
        });
        await t('35 🎨 couleur globale : changée dans le nuancier, toutes les formes liées suivent en direct', async () => {
            await reset([{ ...rect('g1', 100, 100, 50, 50, '#123456'), fillSw: 's1' }, { ...rect('g2', 200, 100, 50, 50, '#123456'), fillSw: 's1' }]);
            await V(V => { V.doc.swatches = [{ id: 's1', name: 'Bleu VALOMBRE', c: '#123456', global: true }]; });
            await vxCmd('v1b_swatches'); await page.waitForSelector(`${topDlg} [data-sw="s1"] [data-v1b-swc]`);
            await page.$eval(`${topDlg} [data-sw="s1"] [data-v1b-swc]`, i => { i.value = '#ff8800'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(200);
            assert.deepEqual(await V(V => V.doc.objs.map(o => o.fill)), ['#ff8800', '#ff8800']); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        });
        await t('36 ✨ effets : ombre portée et fusion « Produit » → un filtre et mix-blend-mode dans le dessin', async () => {
            await reset([{ ...rect('e', 100, 100, 80, 80, '#336699'), fx: { shadow: { dx: 6, dy: 6, blur: 8, c: '#000000', op: 0.5 }, blend: 'multiply' } }]); await V(V => V.select([V.doc.objs[0].id]));
            const html = await page.$eval('.vx-dlg [data-vx-content]', e => e.innerHTML); assert.match(html, /filter="url\(#/); assert.match(html, /mix-blend-mode:\s*multiply/);
            assert.ok(await page.$('.vx-dlg [data-v1b="fx.shadow.dx"]'), 'les réglages dans le panneau');
        });
        await t('37 ¶ styles : la fenêtre liste « Titre MAZAUD » ; un texte qui a ce style prend sa taille', async () => {
            await reset([{ id: 'tx', type: 'text', x: 100, y: 100, text: 'LACOMBE', size: 12, font: 'Georgia', fill: '#000000', pst: 'p1' }]);
            await V(V => { V.doc.pstyles = [{ id: 'p1', name: 'Titre MAZAUD', size: 44, bold: true }]; window.LCNDA_EXT.vectorV1b.syncTextStyles(V.doc); V.select([V.doc.objs[0].id]); });
            assert.equal(await V(V => V.doc.objs[0].size), 44);
            await vxCmd('v1b_styles'); await page.waitForSelector(topDlg); assert.ok((await page.$eval(topDlg, d => d.innerHTML)).includes('Titre MAZAUD')); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        });
        await t('📐 Objet → « Améliorer dans l’atelier de mise en page » ouvre la mise en page avec le dessin en image', async () => {
            await vxCmd('v1b_tolayout'); await page.waitForSelector('dialog.ly-editor'); await page.waitForTimeout(400);
            const src = await page.evaluate(() => window.LCNDA_EXT.layoutInternals.doc.pages[0].items[0].src || ''); assert.match(src, /^data:image\/svg\+xml;base64,/);
            await page.evaluate(() => { document.querySelector('dialog.ly-editor').dataset.dirty = ''; document.querySelector('dialog.ly-editor').close(); }); await page.waitForTimeout(200);
        });
        await page.evaluate(() => { const d = document.querySelector('.vx-dlg'); d?.close?.(); d?.remove(); });

        /* ─── 📐 mise en page ─── */
        await openLayout(page);
        await t('41 ↪ renvoi vers « Les VALOMBRE » : « voir page 3 » ; une page insérée avant → 4', async () => {
            assert.match(await LI(page, () => window.LCNDA_EXT.layoutKit.resolveDoc(window.LCNDA_EXT.layoutInternals.doc).pages[0].items[0].html), /data-xref="t:les-valombre">3</);
            await page.evaluate(() => window.LCNDA_EXT.layoutInternals.doc.pages.splice(1, 0, { id: 'px', master: 'A', items: [] }));
            assert.match(await LI(page, () => window.LCNDA_EXT.layoutKit.resolveDoc(window.LCNDA_EXT.layoutInternals.doc).pages[0].items[0].html), /data-xref="t:les-valombre">4</);
            await page.evaluate(() => window.LCNDA_EXT.layoutInternals.doc.pages.splice(1, 1));
            await lyCmd(page, 'v1b_xref'); await page.waitForSelector(`${topDlg} [name="kind"]`); assert.match(await page.$eval(`${topDlg} [data-lyv1b-prev]`, e => e.textContent), /3/); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        });
        await t('43 🔢 sections : « Pages du début en i, ii, iii… » → le folio et le renvoi passent en chiffres romains', async () => {
            await lyCmd(page, 'v1b_sections'); await page.waitForSelector(`${topDlg} [data-lyv1b-preset]`); await page.click(`${topDlg} [data-lyv1b-preset]`);
            assert.match(await page.$eval(`${topDlg} [data-lyv1b-sprev]`, e => e.textContent), /i · ii · iii/); await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(400);
            const r = await LI(page, () => { const K = window.LCNDA_EXT.layoutKit, d = window.LCNDA_EXT.layoutInternals.doc; return [d.sections, K.resolveDoc(d).pages[0].items[0].html, K.pageHtml(K.resolveDoc(d), 1)]; });
            assert.equal(r[0][0].style, 'roman'); assert.match(r[1], />iii</); assert.match(r[2], /ps-folio[^>]*>ii</);
        });
        await t('38 🔎 Rechercher « MAZAUD » : 2 endroits listés ; « Remplacer tout » par LACOMBE ; ↶ remet comme avant', async () => {
            await lyCmd(page, 'v1b_find'); await page.waitForSelector(`${topDlg} [name="find"]`); await page.fill(`${topDlg} [name="find"]`, 'MAZAUD'); await page.waitForTimeout(150);
            assert.equal(await page.$$eval(`${topDlg} [data-lyv1b-hits] li`, l => l.length), 2); await page.fill(`${topDlg} [name="rep"]`, 'LACOMBE'); await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(400);
            const h = await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages[0].items[0].html); assert.equal((h.match(/LACOMBE/g) || []).length, 2); assert.ok(!/MAZAUD/.test(h));
            assert.ok(await page.evaluate(() => /↶/.test(document.body.innerText)), 'le message avec ↶ Annuler');
            await page.evaluate(() => document.querySelector('dialog.ly-editor [data-ly-cmd="undo"]').click()); await page.waitForTimeout(300);
            assert.match(await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages[0].items[0].html), /MAZAUD/);
        });
        await t('39 ▦ Objet → Tableau sur un bloc choisi : un vrai tableau (en-tête) ajouté au texte', async () => {
            await page.evaluate(() => document.querySelector('dialog.ly-editor [data-ly-cmd="last"]').click()); await page.waitForTimeout(300);
            await page.click('dialog.ly-editor .ly-item[data-id="t3"]', { force: true }); await page.waitForTimeout(200);
            await lyCmd(page, 'v1b_table'); await page.waitForSelector(`${topDlg} [name="rows"]`); await page.fill(`${topDlg} [name="rows"]`, '3'); await page.fill(`${topDlg} [name="cols"]`, '2'); await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(400);
            const h = await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages.at(-1).items.find(x => x.id === 't3').html); assert.match(h, /<table><thead><tr><th>/); assert.equal((h.match(/<tr>/g) || []).length, 3);
        });
        await t('39 ▦ un long tableau dans deux blocs chaînés : coupé entre deux lignes, l’en-tête se répète dans le second', async () => {
            const r = await LI(page, () => { const K = window.LCNDA_EXT.layoutKit, rows = Array.from({ length: 40 }, (_, i) => `<tr><td>DURAND ${i}</td><td>${1900 + i}</td></tr>`).join('');
                const d = K.cleanDoc({ page: { w: 148, h: 210 }, pages: [{ id: 'a', items: [{ id: 'c1', type: 'text', x: 10, y: 10, w: 100, h: 50, next: 'c2', html: `<table><thead><tr><th>Nom</th><th>Année</th></tr></thead><tbody>${rows}</tbody></table>` }, { id: 'c2', type: 'text', x: 10, y: 80, w: 100, h: 120 }] }] });
                const V = K.resolveDoc(d); return V.pages[0].items.map(x => x.html); });
            assert.match(r[1], /^<table><thead><tr[^>]*><th>Nom<\/th>/); const last = r[0].match(/<tr>(?:(?!<tr>).)*<\/tr><\/tbody>/)?.[0] || ''; assert.match(last, /DURAND \d+/, 'pas de ligne vide en bas');
            const a = (r[0].match(/DURAND (\d+)/g) || []).length, b = (r[1].match(/DURAND (\d+)/g) || []).length; assert.equal(a + b, 40, `${a} + ${b}`); assert.ok(a > 2 && b > 2);
        });
        await t('40 ¶ veuves et orphelines : sans réglage, une ligne seule reste en bas ; avec, le paragraphe passe entier au bloc suivant (et son titre avec lui)', async () => {
            const r = await LI(page, () => { const K = window.LCNDA_EXT.layoutKit, st = 'font-family:monospace;font-size:10pt;line-height:5mm';
                const B = `<p data-ps="ps-head" style="${st}">Chez VALOMBRE</p><p data-ps="ps-body" style="${st}">${'bbbb '.repeat(60)}</p>`;
                const run = (n, keep) => { const d = K.cleanDoc({ page: { w: 148, h: 210 }, keep, pages: [{ id: 'a', items: [{ id: 'c1', type: 'text', x: 10, y: 10, w: 60, h: 40, next: 'c2', html: `<p data-ps="ps-body" style="${st}">${'aaaa '.repeat(n)}</p>${B}` }, { id: 'c2', type: 'text', x: 10, y: 80, w: 60, h: 120 }] }] }); return K.resolveDoc(d).pages[0].items[0].html; };
                const bs = h => (h.match(/bbbb/g) || []).length; let best = null;
                for (let n = 1; n < 70; n++) { const k = bs(run(n)); if (k > 0 && (!best || k < best.k)) best = { n, k }; }
                const on = run(best.n, { on: true, orphans: 2, widows: 2, heads: true }); return { best, on: bs(on), head: /Chez VALOMBRE/.test(on), off: run(best.n) }; });
            assert.ok(r.best && r.best.k > 0 && r.best.k <= 12, `une seule ligne de « bbbb » en bas sans réglage (${JSON.stringify(r.best)})`);
            assert.equal(r.on, 0, 'avec le réglage : rien du paragraphe en bas'); assert.equal(r.head, false, 'le titre part avec son paragraphe');
            await lyCmd(page, 'v1b_keep'); await page.waitForSelector(`${topDlg} [name="on"]`); await page.check(`${topDlg} [name="on"]`); await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(300);
            assert.deepEqual(await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.keep), { on: true, orphans: 2, widows: 2, heads: true });
        });
        await t('42 ⤒ Importer un texte : un .docx (fait par le traitement de texte) → nouvelles pages, chapitre, vrai tableau', async () => {
            const b64 = await page.evaluate(async () => { const TX = window.LCNDA_TEXT, d = TX.fromMarkdown('# Chez les LACOMBE\n\nUn **grand** jour à Tulle.\n\n| Nom | Année |\n|---|---|\n| Paul | 1901 |\n'); const out = await TX.toDocx(d.doc || d); const u = new Uint8Array(await (out instanceof Blob ? out : new Blob([out])).arrayBuffer()); let s = ''; u.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); });
            const n0 = await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages.length);
            await lyCmd(page, 'v1b_import'); await page.waitForSelector(`${topDlg} [name="file"]`);
            await page.setInputFiles(`${topDlg} [name="file"]`, { name: 'recit-lacombe.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(b64, 'base64') });
            await page.click(`${topDlg} button[type="submit"]`); await page.waitForFunction(n0 => window.LCNDA_EXT.layoutInternals.doc.pages.length > n0, n0, { timeout: 20000 }); await page.waitForTimeout(500);
            const h = await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages.flatMap(p => p.items).filter(x => x.type === 'text').map(x => x.html).join(''));
            assert.match(h, /data-ps="ps-chapter">Chez les LACOMBE/); assert.match(h, /<b>grand<\/b>/); assert.match(h, /<table><thead><tr><th>(<b>)?Nom(<\/b>)?<\/th>.*<td>Paul<\/td>/s);
        });
        await t('45 🏷 légendes automatiques : « Jeanne MAZAUD, Tulle, 1921 » ; le vivant (LACOMBE) et la confidentielle (DURAND) jamais nommés', async () => {
            const api = await page.evaluate(() => window.LCNDA_APP.api('layout_captions', { ids: '1' })); const c = api.captions['1'];
            assert.deepEqual(c.people, ['Jeanne MAZAUD']); assert.equal(c.hidden, 2); assert.equal(c.date, '1921'); assert.ok(!JSON.stringify(api).match(/LACOMBE|DURAND|Paul|Marie/));
            await lyCmd(page, 'v1b_captions'); await page.waitForSelector(`${topDlg} [name="tpl"]`); await page.selectOption(`${topDlg} [name="scope"]`, 'all'); await page.click(`${topDlg} button[type="submit"]`); await page.waitForTimeout(600);
            const caps = await LI(page, () => window.LCNDA_EXT.layoutInternals.doc.pages.flatMap(p => p.items).filter(x => x.name === 'Légende auto' || /Légende/.test(x.name || '')).map(x => x.html).join('|'));
            assert.match(caps, /Jeanne MAZAUD/); assert.ok(!/LACOMBE|DURAND/.test(caps), caps); if (c.place) assert.match(caps, /Tulle/);
            assert.ok(await LI(page, () => Object.keys(window.LCNDA_EXT.layoutInternals.doc.capmap || {}).includes('f2')), 'la légende reste liée à sa photo');
        });
        await t('44 🖨 Exporter → Imprimeur (PDF/X) : un PDF/X-1a en CMJN téléchargé' + (hasPy('pypdf') ? ', relu par pypdf' : ''), async () => {
            await page.evaluate(() => { window.LCNDA_EXT.layoutInternals.doc.pages.splice(3); }); await page.waitForTimeout(100);
            await lyCmd(page, 'export'); await page.waitForSelector('dialog.ui-export[open] [data-fmt="printer"]'); await page.click('dialog.ui-export[open] [data-fmt="printer"]');
            const dlP = page.waitForEvent('download', { timeout: 120000 }); await page.click('dialog.ui-export[open] [data-ui-go]'); const dl = await dlP;
            assert.match(dl.suggestedFilename(), /\.pdf$/); fs.copyFileSync(await dl.path(), path.join(tmp, 'p.pdf'));
            const s = fs.readFileSync(path.join(tmp, 'p.pdf')).toString('latin1'); assert.match(s, /\/GTS_PDFX/); assert.match(s, /\/DeviceCMYK/); assert.match(s, /\/TrimBox/); assert.match(s, /\/FlateDecode/);
            if (hasPy('pypdf')) { const q = py('import sys,pypdf;r=pypdf.PdfReader(sys.argv[1],strict=True);print(len(r.pages))', path.join(tmp, 'p.pdf')); assert.equal(q.status, 0, q.stderr); assert.ok(Number(q.stdout.trim()) >= 3); }
        });
        await t('⌘F ouvre « Rechercher et remplacer » dans la mise en page', async () => {
            await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(200); await page.evaluate(() => [...document.querySelectorAll('.h-modal[open], dialog.ui-export[open]')].forEach(d => d.close()));
            await page.focus('dialog.ly-editor'); await page.keyboard.press('Control+f'); await page.waitForSelector(`${topDlg} [name="find"]`, { timeout: 3000 }); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        });
        await page.context().close();

        /* ─── 390 px, clair et sombre : chaque fenêtre tient dans l’écran ─── */
        for (const dark of [false, true]) {
            await t(`390 px${dark ? ', sombre' : ', clair'} : les fenêtres des outils v1b tiennent dans l’écran (mise en page et dessin)`, async () => {
                const p = await newPage({ width: 390, height: 844, dark }); await openLayout(p);
                await p.evaluate(() => { const LI = window.LCNDA_EXT.layoutInternals; return LI; });
                for (const k of ['v1b_find', 'v1b_table', 'v1b_xref', 'v1b_captions', 'v1b_import', 'v1b_sections', 'v1b_keep', 'v1b_printer']) {
                    await lyCmd(p, k); const got = await p.waitForSelector(topDlg, { timeout: 4000 }).catch(() => null);
                    if (!got) { if (k === 'v1b_captions') continue; throw new Error(`pas de fenêtre pour ${k}`); }
                    const f = await fits(p); assert.ok(f.right <= f.vw + 1 && f.sw <= f.cw + 1 && !f.over.length, `${k} déborde : ${JSON.stringify(f)}`);
                    if (dark) assert.notEqual(f.bg, 'rgb(255, 255, 255)', `${k} : fond sombre`);
                    await p.evaluate(() => [...document.querySelectorAll('.h-modal[open]')].forEach(d => d.close())); await p.waitForTimeout(120);
                }
                await p.evaluate(() => { const d = document.querySelector('dialog.ly-editor'); d.dataset.dirty = ''; d.close(); }); await p.waitForTimeout(200);
                await p.evaluate(() => window.LCNDA_EXT.openVectorEditor({})); await p.waitForSelector('.vx-dlg [data-vx-stage]'); await p.waitForTimeout(300);
                await p.evaluate(() => { const V = window.LCNDA_EXT.vectorCurrent; V.addObjs([{ id: 'r', type: 'rect', x: 10, y: 10, w: 80, h: 60, fill: '#336699', stroke: 'none', sw: 0 }], 'essai'); });
                for (const k of ['v1b_offset', 'v1b_symbols', 'v1b_swatches', 'v1b_replace', 'v1b_styles']) {
                    await p.evaluate(k => document.querySelector(`.vx-dlg [data-vx-cmd="${k}"]`).click(), k); await p.waitForSelector(topDlg, { timeout: 4000 }).catch(async () => { throw new Error(`pas de fenêtre pour ${k} : ${await p.evaluate(() => document.querySelector('.toast, [role=status]')?.textContent || '')}`); });
                    const f = await fits(p); assert.ok(f.right <= f.vw + 1 && f.sw <= f.cw + 1 && !f.over.length, `${k} déborde : ${JSON.stringify(f)}`);
                    await p.evaluate(() => [...document.querySelectorAll('.h-modal[open]')].forEach(d => d.close())); await p.waitForTimeout(150);
                }
                await p.context().close();
            });
        }
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} outils v1b (dessin vectoriel, mise en page) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
