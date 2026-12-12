'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🖼 Collage et planche de photos, ✍️ police d'écriture d'un ancêtre, 🎞 GIF simple du Montage, 📤 Envoyer vers… :
 *   node tests/test-outils-collage.js
 *  1. Node : la police TrueType (table des tables triée, sommes de contrôle, « head » 0x5F0F3CF5 et ajustement, cmap, glyphes) ;
 *     hauteurs des lettres ; cases des modèles du collage ; ordre aller-retour du GIF.
 *  2. API (lib/outils_docs.php) : projets enregistrés, renommés, supprimés puis ↶ remis (restore_project) ; modèles « 4 générations »,
 *     « la fratrie », « un couple » depuis les fiches (le vivant marqué hidden ; en mode consultation, son nom ne part pas) ;
 *     écriture refusée en mode consultation.
 *  3. Navigateur (Playwright ; sinon sauté) : chaque modèle de collage avec ses légendes tirées des fiches — à l'export (PNG, PDF),
 *     jamais le nom d'un vivant (le texte dessiné est relevé) ; 📐 atelier de mise en page (cadres + blocs de texte, sans le vivant) ;
 *     ✍️ des lettres découpées (une au cliquer-glisser) dans l'image d'un média, police installée → dans le sélecteur commun et utilisée
 *     dans le titre du collage et dans « 🏷 Un titre » (atelier : bloc de texte dans cette police) ; 🎞 GIF simple : GIF89a valide,
 *     en boucle (NETSCAPE2.0), aller-retour, texte ; bouton « 🎞 GIF simple » de l'onglet Montage ; 📤 Envoyer vers… (nouvelles
 *     entrées) ; Outils de modification (onglets, supprimer → ↶ Annuler) ; 390 px clair et sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE.  Captures : COLLAGE_SHOTS=dossier
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const HF = require('../assets/js/heritage-ecriture.js');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-collage-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const SHOTS = process.env.COLLAGE_SHOTS || '';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $s = $p->query(${JSON.stringify(q).replace(/\$/g, '\\$')}); echo json_encode($s ? $s->fetchAll(PDO::FETCH_ASSOC) : []);`], { cwd: appRoot, encoding: 'utf8', env }); return JSON.parse(r.stdout || '[]'); };
/** les tables d'une police TrueType → {tag: {off, len, sum}} */
function ttfTables(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), nT = dv.getUint16(4), out = {}, tags = [];
    for (let i = 0; i < nT; i++) { const o = 12 + i * 16, tag = String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); tags.push(tag); out[tag] = { sum: dv.getUint32(o + 4), off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) }; }
    out._tags = tags; return out;
}
const sum32 = (b, off, len) => { let s = 0; const L = (len + 3) & ~3; for (let i = 0; i < L; i += 4) s = (s + (((b[off + i] << 24) | ((b[off + i + 1] || 0) << 16) | ((b[off + i + 2] || 0) << 8) | (b[off + i + 3] || 0)) >>> 0)) >>> 0; return s; };
/** les images d'un GIF (descripteurs 0x2C) et la présence de la boucle */
function gifInfo(buf) {
    const b = Buffer.from(buf); let frames = 0, i = 13 + 3 * (2 << (b[10] & 7)), loop = false;
    while (i < b.length) {
        const t = b[i];
        if (t === 0x3B) return { frames, loop, end: i === b.length - 1, head: b.subarray(0, 6).toString() };
        if (t === 0x21) { if (b[i + 1] === 0xFF && b.subarray(i + 3, i + 14).toString() === 'NETSCAPE2.0') loop = b.readUInt16LE(i + 16) === 0; i += 2; while (b[i]) i += b[i] + 1; i++; continue; }
        if (t === 0x2C) { frames++; const pk = b[i + 9]; i += 10; if (pk & 0x80) i += 3 * (2 << (pk & 7)); i++; while (b[i]) i += b[i] + 1; i++; continue; }
        throw new Error('GIF illisible à ' + i);
    }
    return { frames, loop, end: false, head: b.subarray(0, 6).toString() };
}

(async () => {
    /* ═════ 1. Node ═════ */
    {
        const sq = [[[100, 0], [100, 400], [300, 400], [300, 0]]];
        const ttf = HF.buildTtf({ family: 'Écriture de Louis MAZAUD', glyphs: [{ cp: 98, adv: 400, contours: sq }, { cp: 65, adv: 500, contours: [[[50, 0], [250, 700], [450, 0]]] }, { cp: 0xE000, adv: 400, contours: sq }] });
        const tb = ttfTables(ttf);
        eq(tb._tags, ['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post'], 'police : tables triées');
        ok(Buffer.from(ttf.subarray(0, 4)).equals(Buffer.from([0, 1, 0, 0])), 'police : en-tête TrueType 00010000');
        ok(tb._tags.every(t => t === 'head' || sum32(ttf, tb[t].off, tb[t].len) === tb[t].sum), 'police : sommes de contrôle des tables');
        const dv = new DataView(ttf.buffer); ok(dv.getUint32(tb.head.off + 12) === 0x5F0F3CF5, 'police : nombre magique de « head »');
        ok(sum32(ttf, 0, ttf.length) === 0xB1B0AFBA, 'police : ajustement de la somme de contrôle');
        eq(dv.getUint16(tb.maxp.off + 4), 5, 'police : .notdef, espace et 3 lettres');
        eq(dv.getUint16(tb.hhea.off + 34), 5, 'police : une largeur par glyphe');
        eq(tb.head.len, 54, 'police : « head » de 54 octets'); eq(tb['OS/2'].len, 96, 'police : « OS/2 » version 4');
        ok(Buffer.from(ttf.subarray(tb.name.off, tb.name.off + tb.name.len)).includes(Buffer.from('MAZAUD', 'utf16le').swap16()), 'police : le nom de la famille dans « name »');
        eq(HF.bandOf('a'), [0, 470], 'lettre courte'); eq(HF.bandOf('g'), [-240, 470], 'lettre qui descend'); eq(HF.bandOf('l'), [0, 730], 'lettre qui monte'); eq(HF.bandOf('é'), [0, 700], 'lettre accentuée');
        const lp = HF.loopsToContours([{ pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }] }], { x: 0, y: 0, w: 10, h: 10 }, [0, 470]);
        ok(lp.contours[0].length === 4 && Math.max(...lp.contours[0].map(p => p[1])) === 470 && Math.min(...lp.contours[0].map(p => p[1])) === 0 && lp.adv === 570, 'contours : à la hauteur de la lettre, avec les approches');
        const area = c => c.reduce((a, p, i) => { const q = c[(i + 1) % c.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
        ok(area(lp.contours[0]) < 0, 'contours : contour extérieur dans le sens horaire (police)');
        console.log(`✓ Node : ${n} vérifications`);
    }

    /* ═════ 2 et 3. Serveur, API, navigateur ═════ */
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
$P = [['Louis','MAZAUD','male',1850,1920,'deceased'],['Pierre','MAZAUD','male',1880,1950,'deceased'],['Jean','MAZAUD','male',1910,1990,'deceased'],['Paul','MAZAUD','male',1990,null,'living'],['Marie','MAZAUD','female',1988,null,'living'],['Anne','LACOMBE','female',1912,2000,'deceased'],['Rose','MAZAUD','female',1913,1999,'deceased']];
foreach ($P as [$f,$l,$g,$b,$d,$st]) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f,$l,$g,$st]); $id = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text) VALUES('person',?,?,?,?)")->execute([$id,$t('BIRT'),$b,(string)$b]);
  if ($d) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text) VALUES('person',?,?,?,?)")->execute([$id,$t('DEAT'),$d,(string)$d]); } }
// Louis → Pierre → Jean (+ Rose, sa sœur) ; Jean × Anne LACOMBE (1935) → Paul et Marie
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)")->execute([$a,$b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $k) { $pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([$f,$k]); } return $f; };
$fam(1, null, [2]); $fam(2, null, [3, 7]); $f = $fam(3, 6, [4, 5]);
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text) VALUES('family',?,?,1935,'1935')")->execute([$f,$t('MARR')]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    const port = Number(process.env.COLLAGE_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'post_max_size=64M', '-d', 'upload_max_filesize=32M', '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null;
    try {
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        const page = await ctx.newPage(); const errors = [];
        page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
        page.on('dialog', d => { errors.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.openCollage && window.LCNDA_EXT?.openHandwriting && window.LCNDA_EXT?.openGifSimple && window.LCNDA_APP.state.csrf && window.LCNDA_EXT.layoutKit, null, { timeout: 60000 });
        const post = (action, body) => page.evaluate(async ({ action, body }) => { try { return { ok: true, r: await window.LCNDA_APP.api(action, {}, { method: 'POST', body }) }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } }, { action, body });
        const get = (action, q) => page.evaluate(async ({ action, q }) => { try { return await window.LCNDA_APP.api(action, q); } catch (e) { return { error: e.message }; } }, { action, q });
        /** une photo faite par le navigateur (couleur, un repère), rangée dans les médias → {id, filename} */
        const seedPhoto = (title, color, text = '') => page.evaluate(async ({ title, color, text }) => {
            const c = document.createElement('canvas'); c.width = text ? 900 : 480; c.height = text ? 300 : 360; const x = c.getContext('2d');
            if (text) { x.fillStyle = '#f3ead6'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#2a1d12'; x.font = 'bold 170px Georgia, serif'; x.fillText(text, 40, 220); }
            else { x.fillStyle = color; x.fillRect(0, 0, 480, 360); x.fillStyle = '#fff'; x.fillRect(180, 120, 120, 120); }
            const blob = await new Promise(r => c.toBlob(r, text ? 'image/png' : 'image/jpeg', 0.9)); const r = await window.LCNDA_EXT.rtUploadCopy(blob, { title }); return { id: Number(r.media_id || r.id), filename: r.filename, title };
        }, { title, color, text });
        const photos = [];
        for (const [i, c] of ['#8e5b3a', '#3a6e8e', '#5a8e3a', '#8e3a6e', '#6e6e3a', '#3a3a8e', '#8e8e8e'].entries()) photos.push(await seedPhoto(`Portrait ${i + 1}`, c));
        photos.forEach((p, i) => sql(`UPDATE persons SET portrait_media_id=${p.id} WHERE id=${i + 1}`));
        photos.forEach((p, i) => sql(`INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(${p.id}, 'person', ${i + 1}, 1)`));
        ok(photos.every(p => p.id > 0 && p.filename), 'sept portraits rangés dans les médias, un par fiche');

        /* ═════ 2. API ═════ */
        let res = await get('collage_family', { id: 4, what: 'line', side: 'father' });
        eq(res.people.map(p => p.id), [4, 3, 2, 1], '4 générations : Paul, Jean, Pierre, Louis');
        ok(res.people[0].hidden && !res.people[3].hidden && res.people[3].name === 'Louis MAZAUD' && res.people[3].years === '1850 – 1920' && res.people[3].photo?.id === photos[0].id, 'le vivant marqué « hidden » ; Louis : nom, dates, portrait');
        res = await get('collage_family', { id: 3, what: 'siblings' }); eq(res.people.map(p => p.id), [3, 7], 'la fratrie de Jean (par année de naissance)');
        res = await get('collage_family', { id: 3, what: 'couple' }); eq([res.people.map(p => p.id), res.marriage_year], [[3, 6], 1935], 'un couple : Jean et Anne LACOMBE, mariage en 1935');
        res = await get('collage_family', { id: 4, what: 'couple' }); ok(res.people.length === 1 && res.marriage_year === null, 'un vivant sans conjoint : seul, sans année');
        res = await get('collage_family', { id: 1, what: 'nimporte' }); ok(/Modèle inconnu/.test(res.error || ''), 'modèle inconnu refusé');
        let w = await post('tool_doc_write', { op: 'save', kind: 'collage', name: 'Essai', data: { slots: [{ filename: 'a.jpg' }] }, thumb: 'javascript:alert(1)' });
        const did = (w.r.result || w.r).id; ok(w.ok && did > 0 && sql(`SELECT thumb FROM tool_docs WHERE id=${did}`)[0].thumb === '', 'projet enregistré (vignette douteuse refusée)');
        ok(!(await post('tool_doc_write', { op: 'save', kind: 'virus', name: 'x', data: {} })).ok, 'sorte de projet inconnue refusée');
        ok((await post('tool_doc_write', { op: 'rename', id: did, name: 'Planche MAZAUD' })).ok && (await get('tool_docs', { kind: 'collage' })).docs[0].name === 'Planche MAZAUD', 'projet renommé');
        w = await post('tool_doc_write', { op: 'delete', id: did }); const tok = (w.r.result || w.r).undo;
        ok(w.ok && /^[0-9a-f]{24}$/.test(tok) && !(await get('tool_docs', { kind: 'collage' })).docs.length, 'projet supprimé (jeton ↶)');
        ok((await post('restore_project', { undo: tok })).ok && (await get('tool_docs', { kind: 'collage' })).docs[0]?.id === did, '↶ Annuler : le projet revient avec son numéro');
        ok((await post('tool_doc_write', { op: 'delete', id: did })).ok, 'projet d’essai supprimé');
        ok((await post('kiosk_enter', { password: '1234' })).ok, 'mode consultation : entrer');
        const kw = await post('tool_doc_write', { op: 'save', kind: 'collage', name: 'x', data: {} }); ok(!kw.ok && kw.status === 423, 'mode consultation : rien ne s’enregistre');
        res = await get('collage_family', { id: 4, what: 'line' }); ok(res.people[0].name === '' && res.people[0].years === '' && res.people[1].name === 'Jean MAZAUD', 'mode consultation : le nom du vivant ne part pas');
        ok((await post('kiosk_exit', { password: '1234' })).ok, 'mode consultation : sortir');

        /* ═════ 3. Navigateur ═════ */
        // le texte dessiné dans les canevas d'export (hors de la page) est relevé : aucun vivant nommé à l'export (l'aperçu de travail, lui, montre tout)
        await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, f = P.fillText; window.__texts = []; P.fillText = function (t, ...a) { if (!this.canvas.isConnected) window.__texts.push(String(t)); return f.call(this, t, ...a); }; });
        const texts = () => page.evaluate(() => { const t = window.__texts.slice(); window.__texts.length = 0; return t; });
        const D = '.h-cl-dlg[open]';
        const tplSlots = async (tpl, pid, side) => page.evaluate(async ({ tpl, pid, side }) => { const d = document.querySelector('.h-cl-dlg[open]'), c = d._collage; d.querySelector(`[data-cl-tpl="${tpl}"]`).click(); await new Promise(r => setTimeout(r, 400)); document.querySelectorAll('dialog[open]').forEach(x => { if (x !== d) x.close(); }); await new Promise(r => setTimeout(r, 50)); if (side) { const s = d.querySelector('select[name=side]'); s.value = side; s.dispatchEvent(new Event('input', { bubbles: true })); } if (pid) await c.fillFamily(pid); return c.state.slots.map(s => (s ? { pid: s.personId, f: s.filename, name: s.name, hidden: s.hidden } : null)); }, { tpl, pid, side });
        await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.openCollage(); });
        await page.waitForSelector(D);
        // un modèle de famille ouvre le choix de la personne : il est fermé, et la personne donnée directement
        let sl = await tplSlots('gen4', 4, 'father');
        eq(sl.map(s => s?.pid), [1, 2, 3, 4], '👪 4 générations : de l’arrière-grand-parent à l’enfant, chacun avec son portrait');
        ok(sl.every(s => s.f) && sl[3].hidden && !sl[0].hidden, '👪 photos posées ; Paul (vivant) marqué');
        await texts();
        // ⤓ PNG par la fenêtre d'export commune, « Masquer les vivants » coché
        await page.click(`${D} [data-cl-cmd="export"]`); await page.waitForSelector('dialog.ui-export[open]');
        ok(await page.isChecked('dialog.ui-export[open] [data-ui-check="hide"]'), 'export : « Masquer les vivants » coché au départ');
        await page.click('dialog.ui-export[open] .ui-export-fmt[data-fmt="png"]');
        let [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog.ui-export[open] [data-ui-go]')]);
        let file = await dl.path(); let buf = fs.readFileSync(file);
        ok(buf.subarray(1, 4).toString() === 'PNG' && buf.length > 20000, `PNG exporté (${buf.length} octets)`);
        let tx = await texts();
        ok(tx.includes('Louis MAZAUD') && tx.includes('1850 – 1920') && tx.includes('Jean MAZAUD'), 'PNG : légendes tirées des fiches (nom + dates)');
        ok(!tx.some(t => /Paul/.test(t)), 'PNG : le vivant n’est jamais nommé');
        // ⤓ PDF
        await page.click(`${D} [data-cl-cmd="export"]`); await page.waitForSelector('dialog.ui-export[open]'); await page.click('dialog.ui-export[open] .ui-export-fmt[data-fmt="pdf"]');
        [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog.ui-export[open] [data-ui-go]')]);
        buf = fs.readFileSync(await dl.path()); ok(buf.subarray(0, 5).toString() === '%PDF-' && /%%EOF\s*$/.test(buf.subarray(-8).toString()) && /\/DCTDecode/.test(buf.toString('latin1')), 'PDF exporté (une page, image JPEG)');
        tx = await texts(); ok(tx.includes('Pierre MAZAUD') && !tx.some(t => /Paul/.test(t)), 'PDF : sans le vivant');
        // 📐 atelier de mise en page : le document est relevé, puis l'atelier s'ouvre vraiment
        await page.evaluate(() => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; window.__ly = null; K.openEditor = a => { window.__ly = a; K.openEditor = o; return o(a); }; });
        await page.click(`${D} [data-cl-cmd="layout"]`); await page.waitForFunction(() => window.__ly);
        const ly = await page.evaluate(() => { const it = window.__ly.doc.pages[0].items; return { frames: it.filter(x => x.type === 'frame' && /^media\//.test(x.src)).length, html: it.filter(x => x.type === 'text').map(x => x.html).join(' ') }; });
        ok(ly.frames === 4 && /Louis MAZAUD/.test(ly.html) && /1880 – 1950/.test(ly.html) && !/Paul/.test(ly.html), '📐 atelier : 4 cadres photo et des légendes en blocs de texte, sans le vivant');
        await page.waitForTimeout(600);
        ok(await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].some(d => !d.classList.contains('h-cl-dlg') && d.querySelector('[data-ly-cmd], .ly-canvas, [class*="ly-"]'))), '📐 l’atelier de mise en page est ouvert');
        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('h-cl-dlg')) d.close(); })); await page.waitForTimeout(200);
        await texts();
        // les autres modèles
        sl = await tplSlots('couple', 3); eq(sl.map(s => s?.pid), [3, 6], '💑 un couple : Jean et Anne');
        const ttl = await page.evaluate(() => document.querySelector('.h-cl-dlg[open]')._collage.state.title); ok(ttl === 'Mariage en 1935', `💑 titre « Mariage en 1935 » (${ttl})`);
        sl = await tplSlots('siblings', 4); eq(sl.map(s => s?.pid), [5, 4], '👧 la fratrie de Paul : Marie, Paul');
        await page.evaluate(async () => { const c = document.querySelector('.h-cl-dlg[open]')._collage; await c.canvasOf({ long: 600 }); }); tx = await texts();
        ok(!tx.some(t => /Paul|Marie/.test(t)), '👧 export : deux vivants, aucun nom');
        sl = await tplSlots('ba'); ok(sl.length === 2, '◐ avant / après : deux cases');
        await page.evaluate(async ph => { const c = document.querySelector('.h-cl-dlg[open]')._collage, s = c.state; s.slots = [{ mediaId: ph[0].id, filename: ph[0].filename, title: 'Avant' }, { mediaId: ph[1].id, filename: ph[1].filename, title: 'Après' }]; c.state = s; await c.canvasOf({ long: 600 }); }, photos);
        tx = await texts(); ok(tx.includes('Avant') && tx.includes('Après'), '◐ légendes « Avant » et « Après »');
        for (const t of ['grid', 'big2', 'big3', 'strip']) {
            const nCells = await page.evaluate(async ({ t, ph }) => { const d = document.querySelector('.h-cl-dlg[open]'), c = d._collage; d.querySelector(`[data-cl-tpl="${t}"]`).click(); const s = c.state; s.slots = s.slots.map((x, i) => x || { mediaId: ph[i].id, filename: ph[i].filename, title: ph[i].title, personId: i + 1, name: '', years: '' }); c.state = s; const cv = await c.canvasOf({ long: 500 }); return { cells: window.LCNDA_EXT.collageInternals.cellsOf(t, s.slots.length, s.cols, s.rows).cells.length, w: cv.width }; }, { t, ph: photos });
            ok(nCells.cells >= 2 && nCells.w === 500, `modèle « ${t} » : ${nCells.cells} cases dessinées`);
        }
        // une case : choisir une photo dans la fenêtre commune → la personne liée est reprise (nom + dates)
        await page.evaluate(() => { const d = document.querySelector('.h-cl-dlg[open]'); d.querySelector('[data-cl-tpl="grid"]').click(); const c = d._collage, s = c.state; s.slots = [null, null, null, null]; c.state = s; });
        await page.click(`${D} [data-cl-cmd="photo"]`); await page.waitForSelector('dialog[open] .mpk-tile, dialog[open] [data-mpk-item], dialog[open] .mpk-grid button', { timeout: 15000 });
        await page.click('dialog[open] .mpk-tile >> nth=0');
        const okBtn = page.locator('dialog[open] button:has-text("Choisir")').last(); if (await okBtn.count()) await okBtn.click().catch(() => {});
        await page.waitForFunction(() => document.querySelector('.h-cl-dlg[open]')._collage.state.slots[0]?.personId > 0, null, { timeout: 10000 });
        ok(await page.evaluate(() => { const s = document.querySelector('.h-cl-dlg[open]')._collage.state.slots[0]; return !!s.filename && s.personId > 0 && !!s.name; }), 'case : photo choisie dans la fenêtre commune, la fiche liée reprise');
        // enregistrer → dans Outils de modification
        await page.fill(`${D} [data-cl-name]`, 'Les MAZAUD');
        await page.click(`${D} [data-cl-cmd="save"]`); await page.waitForFunction(() => document.querySelector('.h-cl-dlg[open]')._collage.id > 0);
        ok(sql("SELECT name FROM tool_docs WHERE kind='collage'")[0]?.name === 'Les MAZAUD', 'collage enregistré');

        // 390 px, clair puis sombre
        const over = sel => page.evaluate(s => { const d = document.querySelector(s); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - 390, d.getBoundingClientRect().right - 390); }, sel);
        const darkOk = sel => page.evaluate(s => { const b = document.querySelector(s); return getComputedStyle(b).backgroundColor; }, sel);
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
        let o = await over(D); ok(o <= 1, `collage, 390 px : rien ne déborde (${o})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'collage-390.png') });
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(200);
        let bg = await darkOk(`${D} .h-cl-box`); ok(!/255, 255, 255/.test(bg), `collage, sombre : panneaux sombres (${bg})`);
        o = await over(D); ok(o <= 1, `collage, 390 px sombre : rien ne déborde (${o})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'collage-390-sombre.png') });
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({ width: 1440, height: 900 });
        await page.evaluate(() => document.querySelector('.h-cl-dlg[open]').close());

        /* — ✍️ La police d'écriture d'un ancêtre — */
        const acte = await seedPhoto('Lettre de Louis', '', 'Abc');
        const E = '.h-ecr-dlg[open]';
        await page.evaluate(m => window.LCNDA_EXT.sendTo('image', { media: m }, { to: 'ecriture' }), acte);
        await page.waitForSelector(`${E} .h-ecr-in img`); await page.waitForFunction(() => document.querySelector('.h-ecr-dlg[open] .h-ecr-in img')?.complete && document.querySelector('.h-ecr-dlg[open] .h-ecr-in img').naturalWidth > 0 && document.querySelector('.h-ecr-dlg[open] .h-ecr-in img').offsetWidth > 0);
        ok(true, '📤 Envoyer vers → ✍️ : l’image du média s’ouvre dans l’écriture');
        await page.fill(`${E} [data-ecr-name]`, 'Écriture de Louis');
        await page.fill(`${E} [data-ecr-char]`, 'A');
        // cliquer-glisser autour du « A » (x 30…160, y 70…230 dans l'image de 900 × 300)
        const box = await page.locator(`${E} .h-ecr-in img`).boundingBox(), k = box.width / 900;
        await page.mouse.move(box.x + 28 * k, box.y + 60 * k); await page.mouse.down(); await page.mouse.move(box.x + 100 * k, box.y + 150 * k, { steps: 4 }); await page.mouse.move(box.x + 160 * k, box.y + 240 * k, { steps: 4 }); await page.mouse.up();
        await page.waitForFunction(() => document.querySelector('.h-ecr-dlg[open]')._ecr.data.glyphs.A?.length === 1, null, { timeout: 10000 });
        ok(await page.locator(`${E} [data-ecr-letter="A"]`).count() === 1 && await page.locator(`${E} .h-ecr-box`).count() >= 1, '✍️ « A » découpé au cliquer-glisser, vectorisé, encadré sur l’image');
        const cuts = await page.evaluate(async () => { const e = document.querySelector('.h-ecr-dlg[open]')._ecr; await e.cut('b', { x: 160, y: 40, w: 120, h: 200 }); await e.cut('c', { x: 270, y: 90, w: 110, h: 150 }); await e.cut('b', { x: 158, y: 38, w: 124, h: 204 }); const g = e.data.glyphs; return { b: g.b.length, c: g.c.length, pts: g.A[0].contours.reduce((a, c) => a + c.length, 0), bandA: Math.max(...g.A[0].contours.flat().map(p => p[1])) }; });
        ok(cuts.b === 2 && cuts.c === 1 && cuts.pts > 6 && Math.abs(cuts.bandA - 700) <= 2, `✍️ « b » (2 variantes), « c » ; « A » à la hauteur d’une capitale (${cuts.bandA})`);
        await page.click(`${E} [data-ecr-cmd="install"]`);
        await page.waitForFunction(() => document.querySelector('.h-ecr-dlg[open]')._ecr.data.fontId, null, { timeout: 15000 });
        const font = await page.evaluate(async () => { const D = document.querySelector('.h-ecr-dlg[open]')._ecr.data, F = window.LCNDA_FONTS; await document.fonts.load(`40px "${D.fontName}"`); const ff = [...document.fonts].find(f => f.family.replace(/"/g, '') === D.fontName);
            const c = document.createElement('canvas').getContext('2d'); c.font = `60px "${D.fontName}", monospace`; const w1 = c.measureText('Abc').width; c.font = '60px monospace'; const w2 = c.measureText('Abc').width;
            const opts = F.options('', { format: 'key' }); return { id: D.fontId, name: D.fontName, status: ff?.status, inList: F.files().some(f => f.id === D.fontId), inPicker: opts.includes(D.fontName) && opts.includes('file:' + D.fontId), stack: F.stack('file:' + D.fontId), w1, w2 }; });
        ok(font.name === 'Écriture de Louis' && font.status === 'loaded', `🔤 police installée et chargée par le navigateur (${font.status})`);
        ok(font.inList && font.inPicker && /Écriture de Louis/.test(font.stack), '🔤 dans « Mes polices importées » du sélecteur de police commun');
        ok(Math.abs(font.w1 - font.w2) > 1, `🔤 le texte s’écrit avec les lettres découpées (largeur ${Math.round(font.w1)} au lieu de ${Math.round(font.w2)})`);
        ok(sql("SELECT name FROM tool_docs WHERE kind='ecriture'")[0]?.name === 'Écriture de Louis', '✍️ écriture enregistrée (Mes écritures)');
        // 🏷 un titre : rendu avec les variantes, puis dans l'atelier en bloc de texte écrit dans cette police
        await page.click(`${E} [data-ecr-cmd="title"]`); await page.waitForSelector('dialog[open] [data-t-prev]');
        ok(await page.evaluate(() => document.querySelector('dialog[open] [data-t-prev]').width > 50), '🏷 aperçu du titre');
        await page.fill('dialog[open] [data-t-text]', 'Abc bc');
        await page.evaluate(() => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; window.__ly = null; K.openEditor = a => { window.__ly = a; K.openEditor = o; return Promise.resolve(); }; });
        await page.click('dialog[open] [data-t-layout]'); await page.waitForFunction(() => window.__ly);
        ok(await page.evaluate(() => window.__ly.doc.pages[0].items.some(x => x.type === 'text' && /font-family:Écriture de Louis/.test(x.html) && /Abc bc/.test(x.html))), '📐 le titre est un bloc de texte modifiable dans la police de l’ancêtre');
        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('h-ecr-dlg')) d.close(); }));
        // 390 px clair et sombre
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
        o = await over(E); ok(o <= 1, `écriture, 390 px : rien ne déborde (${o})`);
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(200);
        bg = await darkOk(`${E} .h-ecr-boxp`); ok(!/255, 255, 255/.test(bg), `écriture, sombre : panneaux sombres (${bg})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'ecriture-390-sombre.png') });
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({ width: 1440, height: 900 });
        await page.evaluate(() => document.querySelector('.h-ecr-dlg[open]').close());
        // la police dans le titre d'un collage
        await page.evaluate(id => { window.LCNDA_EXT.openCollage({ medias: [] }); const d = document.querySelector('.h-cl-dlg[open]'); const s = d.querySelector('select[name=titleFont]'); s.value = 'file:' + id; s.dispatchEvent(new Event('input', { bubbles: true })); const t = d.querySelector('input[name=title]'); t.value = 'Abc'; t.dispatchEvent(new Event('input', { bubbles: true })); }, font.id);
        await page.waitForSelector(D);
        const usedFont = await page.evaluate(async () => { const P = CanvasRenderingContext2D.prototype, f = P.fillText, fonts = []; P.fillText = function (t, ...a) { if (t === 'Abc') fonts.push(this.font); return f.call(this, t, ...a); }; await document.querySelector('.h-cl-dlg[open]')._collage.canvasOf({ long: 400 }); P.fillText = f; return fonts; });
        ok(usedFont.some(f => /Écriture de Louis/.test(f)), '🖼 le titre du collage écrit avec la police de l’ancêtre');
        await page.evaluate(() => document.querySelector('.h-cl-dlg[open]').close());

        /* — 🎞 GIF simple — */
        const G = '.h-gif-dlg[open]';
        await page.evaluate(ph => window.LCNDA_EXT.sendTo('images', { medias: ph.slice(0, 3) }, { to: 'gif' }), photos);
        await page.waitForSelector(G); await page.waitForSelector(`${G} [data-gif-prev] img`, { timeout: 15000 });
        ok(await page.locator(`${G} .h-gif-list li`).count() === 3, '📤 Envoyer vers → 🎞 : trois photos dans le GIF simple');
        await page.check(`${G} input[name=boomerang]`); await page.fill(`${G} input[name=text]`, 'Les MAZAUD'); await page.selectOption(`${G} select[name=width]`, '320');
        await page.waitForTimeout(500);
        [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${G} [data-gif-cmd="download"]`)]);
        buf = fs.readFileSync(await dl.path()); let gi = gifInfo(buf);
        ok(gi.head === 'GIF89a' && gi.end && gi.loop && gi.frames === 4, `GIF valide, en boucle, aller-retour 1-2-3-2 (${gi.frames} images)`);
        eq([buf.readUInt16LE(6), buf.readUInt16LE(8) > 0], [320, true], 'GIF : 320 px de large');
        await page.evaluate(() => { const d = document.querySelector('.h-gif-dlg[open]'); const f = d.querySelector('input[name=fade]'); f.checked = true; f.dispatchEvent(new Event('input', { bubbles: true })); const l = d.querySelector('input[name=loop]'); l.checked = false; l.dispatchEvent(new Event('input', { bubbles: true })); });
        const fadeGif = await page.evaluate(async () => Array.from((await document.querySelector('.h-gif-dlg[open]')._gif.make({ width: 160 })).bytes));
        gi = gifInfo(fadeGif); ok(gi.frames > 8 && !gi.loop && gi.end, `GIF avec fondu, une seule fois (${gi.frames} images, sans boucle)`);
        await page.fill(`${G} [data-gif-name]`, 'Mon GIF'); await page.click(`${G} [data-gif-cmd="save"]`);
        await page.waitForFunction(() => document.querySelector('.h-gif-dlg[open]')._gif.id > 0); ok(sql("SELECT count(*) n FROM tool_docs WHERE kind='gif'")[0].n === 1, '🎞 GIF enregistré (Mes GIF)');
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
        o = await over(G); ok(o <= 1, `GIF, 390 px : rien ne déborde (${o})`);
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(200);
        bg = await darkOk(`${G} .h-gif-box`); ok(!/255, 255, 255/.test(bg), `GIF, sombre : panneaux sombres (${bg})`);
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({ width: 1440, height: 900 });
        await page.evaluate(() => document.querySelector('.h-gif-dlg[open]').close());

        /* — 📤 Envoyer vers… : les nouvelles entrées — */
        const tg = await page.evaluate(() => ({ image: window.LCNDA_EXT.sendTargetsFor('image').map(t => t.key), images: window.LCNDA_EXT.sendTargetsFor('images').map(t => t.key) }));
        ok(tg.image.includes('collage') && tg.image.includes('ecriture') && tg.images.includes('collage') && tg.images.includes('gif'), '📤 Envoyer vers… : Collage, Écriture, GIF simple proposés');
        await page.evaluate(ph => window.LCNDA_EXT.sendTo('images', { medias: ph.slice(0, 5) }, { to: 'collage' }), photos); await page.waitForSelector(D);
        ok(await page.evaluate(() => document.querySelector('.h-cl-dlg[open]')._collage.state.slots.filter(s => s?.filename).length === 5), '📤 → 🖼 : cinq photos dans un nouveau collage');
        // le collage part à son tour vers un outil (📤 du collage : le menu commun, sans lui-même)
        await page.click(`${D} [data-cl-cmd="send"]`); await page.waitForSelector('.ui-actmenu', { timeout: 8000 });
        const menu = await page.evaluate(() => (document.querySelector('.ui-actmenu')?.textContent || ''));
        ok(/Retouche|Dessin vectoriel|Mise en page/.test(menu) && !/nouveau collage/.test(menu), '📤 du collage : les outils qui reçoivent une image, sans le collage');
        await page.keyboard.press('Escape'); await page.waitForTimeout(150);
        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await page.waitForTimeout(200);

        /* — 🛠️ Outils de modification : les onglets, 🎞 GIF simple dans le Montage, supprimer → ↶ Annuler — */
        await page.evaluate(() => window.LCNDA_EXT.openEditToolTab('montage')); await page.waitForSelector('.h-et-page [data-et-x="gifsimple"]');
        await page.click('.h-et-page [data-et-x="gifsimple"]'); await page.waitForSelector(G); ok(true, '🎬 onglet Montage : « 🎞 GIF simple » ouvre le mode simple');
        await page.evaluate(() => document.querySelector('.h-gif-dlg[open]').close());
        // l'écran est rangé par familles (maquette « Outils de modification ») : la famille 🖼️ Image d'abord, puis l'onglet
        if (await page.$('.h-et-page [data-et-fam="img"]')) await page.click('.h-et-page [data-et-fam="img"]');
        await page.click('.h-et-page [data-et-tab="collage"]'); await page.waitForSelector('.h-et-page [data-et-del]');
        ok(/Les MAZAUD/.test(await page.textContent('.h-et-page')), '🖼 onglet « Collage et planche de photos » : le collage enregistré');
        await page.click('.h-et-page [data-et-del] >> nth=0'); await page.waitForFunction(() => !/Les MAZAUD/.test(document.querySelector('.h-et-page [data-et-list]')?.textContent || 'Les MAZAUD'));
        ok(!sql("SELECT count(*) n FROM tool_docs WHERE kind='collage'")[0].n, 'collage supprimé tout de suite (sans « Es-tu sûr ? »)');
        await page.click('.ui-undo-toast button, [data-undo], .toast button:has-text("Annuler")');
        await page.waitForFunction(() => /Les MAZAUD/.test(document.querySelector('.h-et-page [data-et-list]')?.textContent || ''), null, { timeout: 8000 });
        ok(sql("SELECT count(*) n FROM tool_docs WHERE kind='collage'")[0].n === 1, '↶ Annuler : le collage revient');
        if (await page.$('.h-et-page [data-et-fam="txt"]')) await page.click('.h-et-page [data-et-fam="txt"]');
        await page.click('.h-et-page [data-et-tab="ecriture"]'); await page.waitForFunction(() => /Écriture de Louis/.test(document.querySelector('.h-et-page')?.textContent || ''));
        ok(true, '✍️ onglet « Mes écritures » : l’écriture enregistrée');
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
        o = await page.evaluate(() => document.documentElement.scrollWidth - 390); ok(o <= 1, `Outils de modification, 390 px : rien ne déborde (${o})`);
        eq(errors, [], 'aucune erreur dans la console, aucun dialogue du navigateur');
    } finally {
        if (browser) await browser.close();
        proc.kill();
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(`✓ ${n} vérifications : collage, écriture d’un ancêtre, GIF simple, Envoyer vers`);
})().catch(e => { console.error(e); process.exit(1); });
