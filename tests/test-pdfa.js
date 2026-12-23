'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗄 « PDF/A pour l'archivage » de la fenêtre « Imprimer » (electron/pdfa.js) :
 *   flock …/browser2.lock timeout 1200 node tests/test-pdfa.js
 *  1. sans navigateur : un PDF fait par pdf-lib, piégé (JavaScript, action Launch, /AA, fichier joint, lien caché, image
 *     /Interpolate, transparence sans espace de couleur) → toPdfA retire tout, ajoute XMP pdfaid 2/B, OutputIntent sRGB, /ID ;
 *     check() voit la police seulement nommée (Helvetica) ; un PDF chiffré est refusé ;
 *  2. Chromium (Playwright, le même moteur que printToPDF de l'app de bureau) : un vrai PDF balisé avec une police de l'app
 *     (Atkinson Hyperlegible, OFL), de la transparence et un lien → repris : check() OK, polices intégrées, ni chiffrement ni
 *     JavaScript ; pypdf (strict) le relit si présent ; veraPDF (libre, MPL/GPL) le valide en PDF/A-2b s'il est là
 *     (LCNDA_VERAPDF_CP = dossier de ses .jar, ou « verapdf » dans le PATH) — sinon c'est dit, et seule la vérification de l'app compte ;
 *  3. la fenêtre « Imprimer » (app de bureau simulée) : choix « PDF normal / PDF/A pour l'archivage », bouton qui suit,
 *     pdfa: true envoyé, message « vérifié par l’app, pas par un validateur officiel » ; dans un navigateur : la note seulement ;
 *  4. le câblage : preload, pdf-balise.cleanRequest, main.js (lcnda:save-pdf), package.json.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const L = require('../assets/vendor/pdf-lib/pdf-lib.min.js');
const P = require('../electron/pdfa.js');
const { icc } = require('../assets/js/heritage-layout-pdfa.js');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-pdfa-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const py = (code, ...args) => spawnSync('python3', ['-I', '-c', code, ...args], { encoding: 'utf8' });
const hasPy = (mod) => py(`import ${mod}`).status === 0;
const N = (s) => L.PDFName.of(s);
const latin = (u8) => Buffer.from(u8).toString('latin1');

/** veraPDF, s'il est là : 'PASS' | 'FAIL …' | null */
function veraPdf(file) {
  const cp = process.env.LCNDA_VERAPDF_CP;
  let r = null;
  if (cp && fs.existsSync(cp)) {
    const runner = path.join(tmp, 'Run.java');
    fs.writeFileSync(runner, 'public class Run { public static void main(String[] a) throws Exception { org.verapdf.gf.foundry.VeraGreenfieldFoundryProvider.initialise(); org.verapdf.cli.VeraPdfCli.main(a); } }\n');
    r = spawnSync('java', ['-cp', path.join(cp, '*'), runner, '-f', '2b', '--format', 'text', file], { encoding: 'utf8', timeout: 300000 });
  } else {
    const w = spawnSync('verapdf', ['--version'], { encoding: 'utf8' });
    if (w.error) return null;
    r = spawnSync('verapdf', ['-f', '2b', '--format', 'text', file], { encoding: 'utf8', timeout: 300000 });
  }
  const line = String(r.stdout || '').split('\n').find((l) => /^(PASS|FAIL) /.test(l));
  return line ? line.split(' ')[0] + (line.startsWith('FAIL') ? ' ' + String(r.stdout).slice(0, 4000) : '') : 'ERREUR ' + String(r.stderr || '').slice(-800);
}

(async () => {
  /* ── 1. sans navigateur ── */
  const trapped = await (async () => {
    const d = await L.PDFDocument.create(); const ctx = d.context;
    const pg = d.addPage([300, 300]); const f = await d.embedFont(L.StandardFonts.Helvetica); pg.drawText('Leonie', { x: 20, y: 250, size: 20, font: f });
    const js = ctx.register(ctx.obj({ Type: 'Action', S: 'JavaScript', JS: L.PDFString.of('app.alert(1)') }));
    d.catalog.set(N('OpenAction'), js);
    d.catalog.set(N('AA'), ctx.obj({ WC: js }));
    d.catalog.set(N('Names'), ctx.obj({ JavaScript: ctx.obj({ Names: [L.PDFString.of('x'), js] }), EmbeddedFiles: ctx.obj({ Names: [] }) }));
    const launch = ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10], F: 2, A: ctx.obj({ S: 'Launch', F: L.PDFString.of('calc.exe') }) });
    const snd = ctx.obj({ Type: 'Annot', Subtype: 'Sound', Rect: [0, 0, 10, 10] });
    pg.node.set(N('Annots'), ctx.obj([ctx.register(launch), ctx.register(snd)]));
    pg.node.set(N('AA'), ctx.obj({ O: js }));
    pg.node.set(N('Group'), ctx.obj({ S: 'Transparency' }));
    ctx.register(ctx.obj({ Type: 'ExtGState', TR: N('Identity') }));
    ctx.register(ctx.stream(new Uint8Array([255, 0, 0]), { Type: 'XObject', Subtype: 'Image', Width: 1, Height: 1, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Interpolate: true }));
    return d.save({ useObjectStreams: false });
  })();
  let fixed = null;
  await t('1a. un PDF piégé : check() voit tout ce qui manque ou gêne', async () => {
    const r = await P.check(trapped, { PDFLib: L }); const codes = new Set(r.issues.map((i) => i.code));
    assert.equal(r.ok, false);
    for (const c of ['xmp', 'outputintent', 'js', 'aa', 'embedded', 'annot', 'annot-flag', 'interpolate', 'transfer', 'fonts', 'action']) assert.ok(codes.has(c), `${c} vu (${[...codes]})`);
  });
  await t('1b. toPdfA : XMP pdfaid 2/B sans filtre, OutputIntent sRGB, /ID, informations = XMP, en-tête 1.7 ; plus rien qui s’exécute', async () => {
    fixed = await P.toPdfA(trapped, { PDFLib: L, icc: icc(), meta: { title: 'Fiche de Léonie (été)', author: 'Victor', lang: 'fr', keywords: 'famille', date: new Date('2026-12-22T10:30:00Z') } });
    const s = latin(fixed), u = Buffer.from(fixed).toString('utf8');
    assert.ok(s.startsWith('%PDF-1.7\n%'));
    assert.match(u, /<pdfaid:part>2<\/pdfaid:part><pdfaid:conformance>B<\/pdfaid:conformance>/);
    assert.match(u, /<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Fiche de Léonie \(été\)<\/rdf:li>/);
    assert.match(u, /<xmp:CreateDate>2026-12-22T10:30:00Z<\/xmp:CreateDate>/); assert.match(s, /\/CreationDate \(D:20261222103000Z\)/);
    assert.match(s, /\/S \/GTS_PDFA1/); assert.match(s, /\/ID \[ ?<[0-9a-f]{32}> <[0-9a-f]{32}> ?\]/i);
    assert.ok(!/\/JavaScript|\/JS |\/JS\(|\/Launch|\/EmbeddedFiles|\/Encrypt|\/Interpolate|\/AA |\/TR \//.test(s), 'rien d’interdit');
    assert.ok(!/\/Sound/.test(s), 'annotation son retirée');
    const r = await P.check(fixed, { PDFLib: L });
    assert.deepEqual(r.issues.map((i) => i.code), ['fonts'], 'il ne reste que la police non intégrée : ' + JSON.stringify(r.issues));
    assert.match(r.issues[0].msg, /Helvetica/);
    fs.writeFileSync(path.join(tmp, 'piege.pdf'), fixed);
  });
  await t('1c. un lien caché devient imprimable ; la page transparente reçoit son espace de couleur', async () => {
    const d = await L.PDFDocument.load(fixed); const pg = d.getPages()[0];
    const an = d.context.lookup(pg.node.lookup(N('Annots')).get(0)); assert.equal(an.lookup(N('F')).asNumber(), 4); assert.equal(an.get(N('A')), undefined, 'action Launch retirée');
    assert.equal(String(pg.node.lookup(N('Group')).get(N('CS'))), '/DeviceRGB');
  });
  await t('1d. un PDF chiffré est refusé, check() le dit', async () => {
    const d = await L.PDFDocument.create(); d.addPage([100, 100]);
    d.context.trailerInfo.Encrypt = d.context.register(d.context.obj({ Filter: 'Standard', V: 1, R: 2, O: L.PDFString.of('x'), U: L.PDFString.of('y'), P: -4 }));
    const enc = await d.save({ useObjectStreams: false });
    assert.match(latin(enc), /\/Encrypt/);
    await assert.rejects(() => P.toPdfA(enc, { PDFLib: L, icc: icc() }), /chiffré/);
    assert.ok((await P.check(enc, { PDFLib: L })).issues.some((i) => i.code === 'encrypt'));
  });
  await t('1e. sans profil ou sans pdf-lib : erreur claire', async () => {
    await assert.rejects(() => P.toPdfA(trapped, { PDFLib: L }), /profil/);
    await assert.rejects(() => P.toPdfA(trapped, { icc: icc() }), /pdf-lib/);
  });

  /* ── 4. le câblage ── */
  await t('4. preload → pdf-balise.cleanRequest → main.js (pdfa.toPdfA puis check) ; package.json emporte electron/pdfa.js', () => {
    const pre = fs.readFileSync(path.join(appRoot, 'electron/preload.js'), 'utf8'), main = fs.readFileSync(path.join(appRoot, 'electron/main.js'), 'utf8');
    assert.match(pre, /pdfa: o\.pdfa === true/);
    const B = require('../electron/pdf-balise.js');
    assert.equal(B.cleanRequest('<p>x</p>', { pdfa: true }).pdfa, true); assert.equal(B.cleanRequest('<p>x</p>', { pdfa: 'oui' }).pdfa, false);
    assert.match(main, /const pdfaPost = require\('\.\/pdfa'\)/); assert.match(main, /pdfaPost\.toPdfA\(pdf/); assert.match(main, /verdict = await pdfaPost\.check\(pdf/);
    assert.ok(JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8')).build.files.includes('electron/pdfa.js'));
    for (const lic of ['assets/fonts/atkinson-hyperlegible/OFL.txt', 'assets/fonts/anton/OFL.txt', 'assets/fonts/opendyslexic/OFL.txt', 'assets/vendor/pdf-lib/LICENSE.md']) assert.ok(fs.existsSync(path.join(appRoot, lic)), lic);
  });

  /* ── 2. Chromium ── */
  let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
  if (!pw) { console.log('— Chromium : Playwright absent, parties 2 et 3 sautées'); return finish(); }
  const browser = await pw.chromium.launch(); const errors = [];
  try {
    await t('2. un vrai PDF balisé de Chromium, police de l’app (OFL) : repris, vérifié par l’app' + (process.env.LCNDA_VERAPDF_CP ? ', validé par veraPDF' : ''), async () => {
      const page = await browser.newPage();
      const font = fs.readFileSync(path.join(appRoot, 'assets/fonts/atkinson-hyperlegible/atkinson-hyperlegible-latin-400-normal.woff2')).toString('base64');
      await page.setContent(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Livre de Léonie</title><style>@font-face{font-family:Atk;src:url(data:font/woff2;base64,${font})}body{font-family:Atk}.v{opacity:.5;background:rgba(200,0,0,.3)}</style></head><body><h1>Léonie Martin, été 1890</h1><p class="v">Un passage à demi transparent.</p><p><a href="https://example.org/">un lien</a></p><ul><li>Né à Brive</li></ul></body></html>`);
      const raw = await page.pdf({ format: 'A4', printBackground: true, tagged: true, outline: true }); await page.close();
      const before = await P.check(raw, { PDFLib: L });
      assert.ok(before.issues.some((i) => i.code === 'xmp') && before.issues.some((i) => i.code === 'outputintent'), 'le PDF de Chromium seul n’est pas PDF/A');
      const out = await P.toPdfA(raw, { PDFLib: L, icc: icc(), meta: { title: 'Livre de Léonie', lang: 'fr' } });
      const r = await P.check(out, { PDFLib: L }); assert.deepEqual(r.issues, [], JSON.stringify(r.issues)); assert.equal(r.ok, true);
      const s = latin(out);
      assert.match(s, /\/FontFile2|\/FontFile3|\/FontFile /, 'police intégrée'); assert.match(s, /\/StructTreeRoot/, 'toujours balisé'); assert.ok(!/\/Encrypt|\/JavaScript/.test(s));
      const file = path.join(tmp, 'chromium-a.pdf'); fs.writeFileSync(file, out);
      if (hasPy('pypdf')) {
        const q = py('import sys,pypdf;r=pypdf.PdfReader(sys.argv[1],strict=True);print(len(r.pages),r.metadata["/Title"],r.trailer["/Root"]["/OutputIntents"][0]["/S"],r.trailer["/Root"]["/Lang"])', file);
        assert.equal(q.stdout.trim(), '1 Livre de Léonie /GTS_PDFA1 fr', q.stderr);
      }
      const v = veraPdf(file);
      if (v === null) console.log('  — veraPDF absent : vérifié par l’app seulement (pas par un validateur officiel)');
      else { assert.equal(v, 'PASS', 'veraPDF PDF/A-2b : ' + v); console.log('  ✓ veraPDF : PDF/A-2b PASS'); }
    });

    /* ── 3. la fenêtre « Imprimer » ── */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— fenêtre « Imprimer » : PHP absent, partie sautée'); return; }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jean','Martin','male',1,'deceased')"); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const port = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    try {
      for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise((res) => setTimeout(res, 100)); } }
      const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } }), page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
      await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.openPrintDialog);
      const open = () => page.evaluate(() => { window.__res = window.LCNDA_UI.openPrintDialog({ title: 'Fiche de Jean', key: 'essai-pdfa', html: '<!doctype html><html lang="fr"><head><title>Fiche de Jean</title></head><body><h1>Jean Martin</h1></body></html>' }); });
      await t('3a. navigateur : pas de choix PDF/A, une note qui dit où le faire', async () => {
        await open(); await page.waitForSelector('dialog.k-print[open]');
        assert.equal(await page.locator('dialog.k-print[open] [data-k-pdfkind]').count(), 0);
        assert.match(await page.locator('dialog.k-print[open] [data-k-pdfanote]').innerText(), /PDF\/A pour l’archivage : avec l’app de bureau/);
        await page.click('dialog.k-print[open] [data-k-x]'); await page.waitForSelector('dialog.k-print', { state: 'detached' });
      });
      await t('3b. app de bureau : « PDF normal / PDF/A pour l’archivage » (✓ · ✗), le bouton suit, pdfa: true envoyé, message honnête', async () => {
        await page.evaluate(() => { window.__sent = []; window.lcnda = Object.assign(window.lcnda || {}, { savePdf: async (html, o) => { window.__sent.push(o); return { ok: true, name: 'Fiche de Jean.pdf', ...(o.pdfa ? { pdfa: { ok: true, issues: [] } } : {}) }; } }); });
        await open(); await page.waitForSelector('dialog.k-print[open] [data-k-pdfkind]');
        const radios = page.locator('dialog.k-print[open] [data-k-pdfkind] input[type=radio]');
        assert.equal(await radios.count(), 2);
        const txt = await page.locator('dialog.k-print[open] [data-k-pdfkind]').innerText();
        assert.match(txt, /PDF normal/); assert.match(txt, /PDF\/A pour l’archivage/); assert.match(txt, /✓ fait pour durer/); assert.match(txt, /✗ un peu plus lourd/);
        assert.equal(await page.locator('dialog.k-print[open] [data-k-pdfdesk]').innerText(), '📄 Enregistrer en PDF accessible');
        await page.check('dialog.k-print[open] input[name="k-pdfkind"][value="pdfa"]');
        assert.equal(await page.locator('dialog.k-print[open] [data-k-pdfdesk]').innerText(), '🗄 Enregistrer en PDF/A');
        await page.click('dialog.k-print[open] [data-k-pdfdesk]'); await page.waitForSelector('dialog.k-print', { state: 'detached' });
        const sent = await page.evaluate(() => window.__sent); assert.equal(sent.length, 1); assert.equal(sent[0].pdfa, true); assert.equal(sent[0].title, 'Fiche de Jean');
        await page.waitForFunction(() => /vérifié par l’app, pas par un validateur officiel/.test(document.body.innerText));
      });
      await t('3c. le choix est retenu (la fois suivante : PDF/A déjà coché) ; PDF normal → pdfa: false', async () => {
        await open(); await page.waitForSelector('dialog.k-print[open] [data-k-pdfkind]');
        assert.equal(await page.isChecked('dialog.k-print[open] input[name="k-pdfkind"][value="pdfa"]'), true);
        await page.check('dialog.k-print[open] input[name="k-pdfkind"][value="normal"]');
        await page.click('dialog.k-print[open] [data-k-pdfdesk]'); await page.waitForSelector('dialog.k-print', { state: 'detached' });
        const sent = await page.evaluate(() => window.__sent); assert.equal(sent.at(-1).pdfa, false);
      });
      await t('3d. aucune erreur dans la page, aucun confirm/alert', () => assert.deepEqual(errors, []));
    } finally { srv.kill(); }
  } finally { await browser.close(); }
  finish();
})().catch((e) => { failed++; console.error('✗', e && e.stack || e); finish(); });
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} PDF/A pour l’archivage : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
