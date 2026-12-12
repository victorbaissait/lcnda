#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v2a — node tests/test-outils-v2a.js
 *   💌 faire-part (heritage-vector-cards.js) : 76 code QR et bloc réponse, 77 exemplaires sur une feuille (repères de coupe), 78 image souvenir
 *   (neutre), fête, remerciements, « réservez la date », 79 deux langues côte à côte, 80 petit arbre (vivants masqués) ;
 *   ✍️ signatures et sceaux (heritage-vector-seal.js) : 81 miroir, 82 galerie et frise, 83 comparer deux signatures, 84 savait signer
 *   (lib/outils_v2a.php, vivants écartés), 85 banderole de devise ;
 *   🔍 comparer des photos (heritage-photo-compare.js) : 86 différence, 87 loupe, 88 grille, 89 miroir, 90 dates et âges, 91 annotations
 *   (enregistrées), 92 GIF du fondu ; 📐 atelier de mise en page ; fenêtres à 390 px en clair et en sombre ; aucune erreur dans la page.
 *   Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-v2a-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jeanne','MAZAUD','female',1,'deceased'),(2,'Paul','LACOMBE','male',0,'living'),(3,'Marie','DURAND','female',0,'deceased'),(4,'Pierre','VALOMBRE','male',0,'deceased'),(5,'Louise','DURAND','female',0,'deceased'),(7,'Jean','LACOMBE','male',0,'deceased')");
$t = static function (string $tag) use ($pdo) { $id = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn(); if (!$id) { $pdo->exec("INSERT INTO event_types(name,gedcom_tag) VALUES('$tag','$tag')"); $id = $pdo->lastInsertId(); } return (int) $id; };
$B = $t('BIRT'); $D = $t('DEAT'); $M = $t('MARR');
$pdo->exec("INSERT INTO places(id,name) VALUES(5,'Tulle'),(6,'Brive')");
foreach ([[1,1900,1980],[2,1990,null],[3,1880,1950],[4,1870,1940],[5,1875,1950],[7,1898,1970]] as [$id,$b,$d]) { $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',$id,$B,$b,'$b',5)"); if ($d) $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',$id,$D,$d,'$d',5)"); }
// familles : Pierre + Louise → Jeanne ; Jean + Jeanne → Paul
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,4,5),(2,7,1)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1),(2,2)");
$pdo->exec("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id,signed1,signed2) VALUES('family',1,$M,1895,'1895',6,1,0),('family',2,$M,1925,'1925',5,1,1)");
$mk = static function (string $f, array $c, int $w = 120, int $h = 160) { $img = imagecreatetruecolor($w, $h); imagefill($img, 0, 0, imagecolorallocate($img, ...$c)); $ink = imagecolorallocate($img, 20, 20, 30); imagefilledrectangle($img, 20, 40, 100, 60, $ink); imageline($img, 10, 120, 110, 90, $ink); imagejpeg($img, MEDIA_DIR . '/' . $f, 95); };
$mk('a.jpg', [200, 180, 150]); $mk('b.jpg', [150, 180, 200]); $mk('c.jpg', [190, 200, 170]); $mk('acte.jpg', [235, 225, 200], 400, 300);
$pdo->exec("INSERT INTO media(id,title,media_type,filename,thumbnail,date_text) VALUES(1,'Portrait MAZAUD jeune','image','a.jpg','a.jpg','vers 1910'),(2,'Portrait MAZAUD âgée','image','b.jpg','b.jpg','1935'),(3,'Portrait VALOMBRE','image','c.jpg','c.jpg','1950'),(4,'Acte de mariage VALOMBRE','image','acte.jpg','acte.jpg','1895'),(5,'Acte de mariage LACOMBE','image','acte.jpg','acte.jpg','1925')");
foreach ([1, 2] as $m) { $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES($m,'person',1)"); }
$pdo->exec("INSERT INTO media_tags(media_id,person_id,tag_type,x,y,w,h) VALUES(4,4,'signature',5,10,40,30),(5,4,'signature',10,20,40,30)");
$pdo->exec("INSERT INTO event_witnesses(event_id,person_id,signed) SELECT id,2,1 FROM events WHERE family_id=2 LIMIT 1");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    const newPage = async ({ width = 1400, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, colorScheme: dark ? 'dark' : 'light' });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); } } catch (_) {} }, dark);
        const page = await ctx.newPage(); page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cardInternals && window.LCNDA_EXT?.sealPlus && window.LCNDA_EXT?.openPhotoCompare && window.LCNDA_EXT?.vectorInternals?.docSvg && window.LCNDA_EXT?.layoutKit?.openEditor && window.LCNDA_EXT?.animExport?.gif && window.LCNDA_EXT?.qr, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].forEach(d => { d.dataset.dirty = ''; d.close(); })).then(() => p.waitForTimeout(120));
    const fits = page => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), b = d.getBoundingClientRect(), over = [...d.querySelectorAll('input, select, button, label, p, canvas, table')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > b.right + 1 || r.left < b.left - 1); }).map(e => e.outerHTML.slice(0, 90));
        return { vw: innerWidth, right: b.right, sw: d.scrollWidth, cw: d.clientWidth, over, bg: getComputedStyle(d).backgroundColor }; });
    const flat = o => (o.children || []).concat(o.objs || []).flatMap(c => [c, ...flat(c)]);
    try {
        const page = await newPage();
        const E = (f, a) => page.evaluate(([f, a]) => new Function('a', `return (${f})(a)`)(a), [String(f), a]);
        /* ═════════ 💌 Faire-part ═════════ */
        await t('76 code QR (le générateur ext.qr) et bloc réponse : une bande en bas de la carte, modifiable dans le dessin', async () => {
            const r = await E(async () => { const C = window.LCNDA_EXT.cardInternals, o = { kind: 'invitation', style: 'classique', format: 'c10', fields: [{ key: 'name', role: 'name', value: 'Cousinade VALOMBRE' }], qrOn: true, qrText: 'https://exemple.org/cousinade', rsvpOn: true, rsvpBy: '15 mai', rsvpContact: '06 00 00 00 00' };
                const d = await C.build(o), all = JSON.stringify(d); return { layers: d.objs.map(l => l.name), qr: all.includes('"Code QR"'), rsvp: /Merci de répondre avant le 15 mai/.test(all), boxes: /sera présent/.test(all), contact: all.includes('06 00 00 00 00') }; });
            assert.ok(r.qr && r.rsvp && r.boxes && r.contact, JSON.stringify(r)); assert.ok(r.layers.includes('Code QR, réponse, arbre'), r.layers.join());
        });
        await t('77 plusieurs exemplaires sur une feuille A4 avec repères de coupe (et le nombre voulu)', async () => {
            const r = await E(async () => { const C = window.LCNDA_EXT.cardInternals, o = { kind: 'naissance', style: 'classique', format: 'c10', fields: [{ key: 'name', role: 'name', value: 'Jeanne' }], impose: 'a4', impGap: 4 };
                const d = await C.build(o), d3 = await C.build({ ...o, impose: 'a3' }), d2 = await C.build({ ...o, impose: 'a3', impN: 3, impMarks: false }); return { w: d.w, h: d.h, n: d.impose.n, n3: d3.impose.n, copies: d3.objs.filter(l => /^Exemplaire/.test(l.name)).length, marks: d.objs.some(l => l.name === 'Repères de coupe'), n2: d2.objs.filter(l => /^Exemplaire/.test(l.name)).length, marks2: d2.objs.some(l => l.name === 'Repères de coupe') }; });
            assert.ok(Math.abs(Math.min(r.w, r.h) - 794) < 3, JSON.stringify(r)); assert.equal(r.n, 2, '10 × 15 cm : deux sur un A4 (en paysage)'); assert.ok(r.marks);
            assert.ok(r.n3 >= 4 && r.copies === r.n3, JSON.stringify(r)); assert.equal(r.n2, 3); assert.equal(r.marks2, false);
        });
        await t('78 nouveaux modèles : image souvenir (neutre, sans croix), fête, remerciements, réservez la date ; remplis depuis une fiche', async () => {
            const r = await E(async () => { const C = window.LCNDA_EXT.cardInternals, K = C.KINDS, f = await C.fillFrom('souvenir', 1), d = await C.build({ kind: 'souvenir', style: K.souvenir.style, format: 'im', fields: K.souvenir.fields.map(([key, label, value]) => ({ key, role: key, label, value: key === 'name' ? 'Jeanne MAZAUD' : value })) });
                return { kinds: ['souvenir', 'fete', 'merci', 'savedate'].filter(k => K[k]), style: K.souvenir.style, fill: f.values, json: JSON.stringify(d), fmt: C.FORMATS.some(x => x[0] === 'im') }; });
            assert.deepEqual(r.kinds, ['souvenir', 'fete', 'merci', 'savedate']); assert.equal(r.style, 'souvenir'); assert.ok(r.fmt);
            assert.ok(!/Croix|croix/.test(r.json), 'aucun symbole religieux imposé'); assert.match(r.fill.date, /née le 1900/); assert.match(r.fill.date, /décédée le 1980/); assert.match(r.fill.name, /Jeanne MAZAUD/);
        });
        await t('79 deux langues côte à côte : une colonne par langue, les noms des langues en tête', async () => {
            const r = await E(async () => { const C = window.LCNDA_EXT.cardInternals, d = await C.build({ kind: 'mariage', style: 'classique', format: 'a5', orient: 'land', biOn: true, lang1: 'Français', lang2: 'English', fields: [{ key: 'intro', role: 'intro', value: 'ont la joie de vous annoncer', value2: 'are happy to announce' }, { key: 'name', role: 'name', value: 'Jeanne & Jean', value2: 'Jeanne & Jean' }] });
                const txt = []; const walk = o => { if (o.type === 'text') txt.push([o.text, o.x]); (o.children || []).forEach(walk); }; d.objs.forEach(walk); return { w: d.w, txt }; });
            const fr = r.txt.find(x => /joie/.test(x[0])), en = r.txt.find(x => /happy/.test(x[0]));
            assert.ok(fr && en && fr[1] < r.w / 2 && en[1] > r.w / 2, JSON.stringify(r.txt)); assert.ok(r.txt.some(x => x[0] === 'FRANÇAIS') && r.txt.some(x => x[0] === 'ENGLISH'));
        });
        await t('80 petit arbre depuis la base : trois générations, la personne vivante masquée (sauf choix contraire)', async () => {
            const r = await E(async () => { const A = window.LCNDA_APP, C = window.LCNDA_EXT.cardInternals, tree = (await A.api('outils_v2a', { what: 'tree', id: 2 })).people;
                const o = { kind: 'naissance', style: 'classique', format: 'c15', fields: [{ key: 'name', role: 'name', value: 'Bébé' }], treeOn: true, tree }, j = JSON.stringify(await C.build(o)), j2 = JSON.stringify(await C.build({ ...o, treeLiving: true }));
                return { sosas: tree.map(p => p.sosa), j, j2 }; });
            assert.deepEqual(r.sosas, [1, 2, 3, 6, 7]); assert.ok(r.j.includes('Personne vivante') && !r.j.includes('Paul LACOMBE'), 'vivant masqué');
            assert.ok(r.j.includes('Pierre VALOMBRE') && r.j.includes('1870 – 1940')); assert.ok(r.j2.includes('Paul LACOMBE'));
        });
        await t('76–80 la fenêtre : « En plus » (réglages retenus), deuxième case par champ, 📐 atelier de mise en page', async () => {
            await page.evaluate(() => window.LCNDA_EXT.openCardMaker(null, 'fete')); await page.waitForSelector('dialog[open] .h-fp-x');
            await page.evaluate(() => { const d = document.querySelector('dialog[open]'); d.querySelector('[name=biOn]').click(); d.querySelector('[name=qrOn]').click(); });
            const s = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return { bi: d.querySelector('[data-fp-fields]').classList.contains('is-bi'), f2: d.querySelectorAll('[name^="f2_"]').length, qrbox: !d.querySelector('[data-fp-xfor="qrOn"]').hidden, layout: !!d.querySelector('[data-fp-layout]'), saved: JSON.parse(localStorage.getItem('genealogie-faire-part')).x }; });
            assert.ok(s.bi && s.f2 >= 4 && s.qrbox && s.layout, JSON.stringify(s)); assert.equal(s.saved.biOn, true); assert.equal(s.saved.qrOn, true);
            await page.evaluate(() => document.querySelector('dialog[open] [data-fp-layout]').click()); await page.waitForSelector('dialog.ly-editor', { timeout: 8000 });
            await closeAll(page);
        });
        /* ═════════ ✍️ Signatures et sceaux ═════════ */
        await t('85 banderole de devise sous le sceau (texte qui suit la courbe, modifiable)', async () => {
            const r = await E(() => { const S = window.LCNDA_EXT.sealInternals, d = S.buildSeal({ initials: 'JM', shape: 'wax', color: 'waxred', banner: true, motto: 'Toujours fidèles' }), d0 = S.buildSeal({ initials: 'JM', shape: 'wax', color: 'waxred' });
                const dv = d.objs.find(l => l.name === 'Devise'); return { h: d.h, h0: d0.h, tp: dv && dv.children.find(c => c.type === 'textpath')?.text, svg: window.LCNDA_EXT.vectorInternals.docSvg(d).includes('TOUJOURS FIDÈLES') }; });
            assert.ok(r.h > r.h0, JSON.stringify(r)); assert.equal(r.tp, 'TOUJOURS FIDÈLES'); assert.ok(r.svg);
        });
        await t('81 miroir pour graver : le dessin retourné, noir pur, SVG à la taille réelle téléchargé', async () => {
            const m = await E(() => { const P = window.LCNDA_EXT.sealPlus, V = window.LCNDA_EXT.vectorInternals, svg = V.docSvg(window.LCNDA_EXT.sealInternals.buildSeal({ initials: 'JM', shape: 'stamp', color: 'ink' })); return { flip: P.mirrorSvg(svg).includes('scale(-1 1)'), black: P.mirrorSvg(svg, { black: true }).includes('feColorMatrix') }; });
            assert.ok(m.flip && m.black);
            await page.evaluate(() => window.LCNDA_EXT.sealPlus.openMirror(window.LCNDA_EXT.sealInternals.buildSeal({ initials: 'JM', shape: 'stamp', color: 'ink' }), 'Sceau JM')); await page.waitForSelector('dialog[open] [data-mprev] svg');
            await page.evaluate(() => { const i = document.querySelector('dialog[open] [name=mmm]'); i.value = '30'; i.dispatchEvent(new Event('input', { bubbles: true })); });
            const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('dialog[open] [data-x="svg"]').click())]);
            const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.match(txt, /width="30mm"/); assert.match(txt, /scale\(-1 1\)/);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-sceau-plus'))).mirror.mm, 30);
            await closeAll(page);
        });
        await t('82 ses signatures : la galerie et la frise par année (avec l’âge), depuis les signatures repérées', async () => {
            await page.evaluate(() => window.LCNDA_EXT.openSeals(null, { mode: 'gallery' })); await page.waitForSelector('dialog[open] [data-sl-pane="gallery"]:not([hidden])');
            await page.evaluate(() => document.querySelector('dialog[open] [data-who="slg"]').dispatchEvent(new CustomEvent('cp-pick', { detail: { id: 4, name: 'Pierre VALOMBRE' }, bubbles: true })));
            await page.waitForFunction(() => document.querySelectorAll('dialog[open] .h-sl-gi').length === 2 && document.querySelectorAll('dialog[open] .h-sl-gi img').length === 2, null, { timeout: 8000 });
            const f = await page.evaluate(() => ({ pts: [...document.querySelectorAll('dialog[open] .h-sl-fpt b')].map(b => b.textContent), submit: document.querySelector('dialog[open] [type=submit]').hidden }));
            assert.deepEqual(f.pts, ['1895', '1925']); assert.equal(f.submit, true);
        });
        await t('83 comparer deux signatures : côte à côte puis superposées (transparence), image dessinée', async () => {
            await page.evaluate(() => { const d = document.querySelector('dialog[open]'); d.querySelectorAll('[data-gi]').forEach(c => c.click()); d.querySelector('[data-g="compare"]').click(); });
            await page.waitForSelector('dialog[open] [data-cv]'); await page.waitForTimeout(600);
            await page.evaluate(() => document.querySelector('dialog[open] [data-cm="over"]').click()); await page.waitForTimeout(200);
            const ink = await page.evaluate(() => { const c = document.querySelector('dialog[open] [data-cv]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 600) n++; return n; });
            assert.ok(ink > 200, `de l’encre dessinée : ${ink}`); await closeAll(page);
        });
        await t('84 savait signer : par génération, sexe, lieu, époque ; vivants écartés', async () => {
            const r = await E(async () => { const P = window.LCNDA_EXT.sealPlus, d = await window.LCNDA_APP.api('outils_v2a', { what: 'signstats' }); return { pids: [...new Set(d.rows.map(x => x.pid))].sort(), gen: P.signGroups(d.rows, 'gen'), sex: P.signGroups(d.rows, 'gender'), place: P.signGroups(d.rows, 'place'), q: P.signGroups(d.rows, 'q') }; });
            assert.ok(!r.pids.includes(2), 'Paul (vivant) n’est pas compté'); assert.deepEqual(r.pids, [1, 4, 5, 7]);
            assert.deepEqual(r.gen.map(g => [g.k, g.yes, g.n]), [['Génération 1', 1, 1], ['Génération 2', 1, 2]]);
            const f = r.sex.find(g => g.k === 'Femmes'); assert.equal(f.n, 2); assert.equal(f.pct, 50); assert.ok(r.place.some(g => g.k === 'Brive')); assert.ok(r.q.some(g => g.k === '1875 – 1899'));
            await page.evaluate(() => window.LCNDA_EXT.sealPlus.openSignStats()); await page.waitForSelector('dialog[open] .h-sl-strow');
            await page.evaluate(() => { const s = document.querySelector('dialog[open] [name=sby]'); s.value = 'gender'; s.dispatchEvent(new Event('change', { bubbles: true })); });
            assert.ok(await page.evaluate(() => /Femmes/.test(document.querySelector('dialog[open] [data-sres]').textContent)));
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-sceau-plus'))).stats.by, 'gender');
            await closeAll(page);
        });
        /* ═════════ 🔍 Comparer des photos ═════════ */
        const openCmp = async (p, o) => { await p.evaluate(o => window.LCNDA_EXT.openPhotoCompare(o).then(t => { window.__pc = t; }), o); await p.waitForFunction(() => window.__pc?.state?.a?.img && window.__pc?.state?.b?.img, null, { timeout: 8000 }); await p.waitForTimeout(300); };
        const px = (p, x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('dialog.h-pc-dlg [data-pc-canvas]'), k = c.width / c.getBoundingClientRect().width; return [...c.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data]; }, [x, y]);
        await t('86 mode différence, 89 miroir, 87 loupe : l’image change, sans erreur', async () => {
            await openCmp(page, { a: 1, b: 2, person: 1 });
            await page.evaluate(() => document.querySelector('dialog.h-pc-dlg [data-pc-mode="diff"]').click()); await page.waitForTimeout(150);
            const box = await page.evaluate(() => { const r = document.querySelector('dialog.h-pc-dlg [data-pc-canvas]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
            const c = await px(page, box.w / 2, box.h / 2); assert.ok(c[1] < 40 && c[0] > 60 && c[2] > 60, `différence : vert pareil sur A et B (presque noir), rouge et bleu différents (clairs) : ${c}`);
            await page.evaluate(() => { const i = document.querySelector('dialog.h-pc-dlg [data-pc-mirror="b"]'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); });
            assert.equal(await page.evaluate(() => window.__pc.state.b.mirror), true);
            await page.evaluate(() => { const i = document.querySelector('dialog.h-pc-dlg [data-pc-loupe]'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); });
            await page.mouse.move(box.x + box.w * .45, box.y + box.h * .5); await page.waitForTimeout(100);
            assert.ok(await page.evaluate(() => window.__pc.state.loupe && !!window.__pc.state.hover));
        });
        await t('90 dates des photos (depuis les médias) et âge de chaque personne ; écart', async () => {
            await page.waitForFunction(() => /Écart : 25 ans/.test(document.querySelector('dialog.h-pc-dlg [data-pc-dates]')?.textContent || ''), null, { timeout: 6000 });
            const tx = await page.evaluate(() => document.querySelector('dialog.h-pc-dlg [data-pc-dates]').textContent); assert.match(tx, /Jeanne MAZAUD.*10 ans.*35 ans/s);
        });
        await t('91 annotations : une flèche tracée en glissant, retirée puis remise (↶ Annuler)', async () => {
            await page.evaluate(() => { const i = document.querySelector('dialog.h-pc-dlg [data-pc-loupe]'); i.checked = false; i.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('dialog.h-pc-dlg [data-pc-mode="side"]').click(); document.querySelector('dialog.h-pc-dlg [data-pc-ann="arrow"]').click(); });
            const box = await page.evaluate(() => { const r = document.querySelector('dialog.h-pc-dlg [data-pc-canvas]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
            await page.mouse.move(box.x + box.w * .2, box.y + box.h * .45); await page.mouse.down(); await page.mouse.move(box.x + box.w * .3, box.y + box.h * .55, { steps: 4 }); await page.mouse.up();
            assert.equal(await page.evaluate(() => window.__pc.state.a.ann.length), 1);
            await page.evaluate(() => document.querySelector('dialog.h-pc-dlg [data-pc-ann-undo]').click()); assert.equal(await page.evaluate(() => window.__pc.state.a.ann.length), 0);
            await page.evaluate(() => [...document.querySelectorAll('.toast button, [role=status] button')].find(b => /Annuler/.test(b.textContent))?.click()); await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => window.__pc.state.a.ann.length), 1);
        });
        await t('88 grille de 3 photos ou plus ; tout est enregistré (miroir, annotations, photos en plus, dates) et revient', async () => {
            await page.evaluate(() => window.__pc.addMore(3)); await page.evaluate(() => document.querySelector('dialog.h-pc-dlg [data-pc-mode="grid"]').click()); await page.waitForTimeout(150);
            assert.equal(await page.evaluate(() => window.__pc.state.more.length), 1);
            await page.evaluate(() => window.__pc.save()); await page.waitForFunction(() => window.__pc.state.id > 0 && !window.__pc.state.dirty);
            const rec = await E(async () => (await window.LCNDA_APP.api('photo_comparison', { id: window.__pc.state.id })).comparison);
            assert.equal(rec.mode, 'grid'); assert.deepEqual(rec.settings.more, [3]); assert.equal(rec.settings.mirror.b, true); assert.equal(rec.settings.ann.a.length, 1); assert.equal(rec.settings.dates.a, 'vers 1910');
            const id = rec.id; await closeAll(page); await page.waitForTimeout(200); await openCmp(page, { id });
            await page.waitForFunction(() => window.__pc.state.more.length === 1);
            assert.deepEqual(await page.evaluate(() => [window.__pc.state.mode, window.__pc.state.b.mirror, window.__pc.state.a.ann.length]), ['grid', true, 1]);
        });
        await t('92 le fondu en GIF animé (encodeur ext.animExport.gif) ; 📐 atelier de mise en page', async () => {
            await page.evaluate(() => localStorage.setItem('genealogie-photo-compare', JSON.stringify({ gifSize: 200, gifSteps: 6 })));
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.evaluate(() => window.__pc.exportGif())]);
            const b = fs.readFileSync(await dl.path()); assert.equal(b.subarray(0, 6).toString(), 'GIF89a'); assert.ok(b.length > 1000); assert.match(dl.suggestedFilename(), /fondu\.gif$/);
            await page.evaluate(() => window.__pc.toLayout()); await page.waitForSelector('dialog.ly-editor', { timeout: 8000 });
            await closeAll(page);
        });
        await page.context().close();

        /* ─── 390 px, clair et sombre : chaque fenêtre tient dans l’écran ─── */
        for (const dark of [false, true]) {
            await t(`390 px${dark ? ', sombre' : ', clair'} : faire-part, sceaux (3 onglets), miroir, comparer, statistiques, comparer des photos — rien ne déborde`, async () => {
                const p = await newPage({ width: 390, height: 844, dark });
                const check = async k => { const f = await fits(p); assert.ok(f.right <= f.vw + 1 && f.sw <= f.cw + 1 && !f.over.length, `${k} déborde : ${JSON.stringify(f)}`); if (dark) assert.notEqual(f.bg, 'rgb(255, 255, 255)', `${k} : fond sombre`); };
                await p.evaluate(() => window.LCNDA_EXT.openCardMaker(null, 'souvenir')); await p.waitForSelector('dialog[open] .h-fp-x');
                await p.evaluate(() => { const d = document.querySelector('dialog[open]'); ['biOn', 'qrOn', 'rsvpOn', 'treeOn'].forEach(n => d.querySelector(`[name=${n}]`).click()); const s = d.querySelector('[name=impose]'); s.value = 'a4'; s.dispatchEvent(new Event('change', { bubbles: true })); });
                await check('faire-part'); await closeAll(p);
                for (const mode of ['sign', 'seal', 'gallery']) { await p.evaluate(m => window.LCNDA_EXT.openSeals(null, { mode: m }), mode); await p.waitForSelector(`dialog[open] [data-sl-pane="${mode}"]:not([hidden])`); if (mode === 'seal') await p.evaluate(() => document.querySelector('dialog[open] [name=banner]').click()); await check(`sceaux ${mode}`); await closeAll(p); }
                await p.evaluate(() => window.LCNDA_EXT.sealPlus.openMirror(window.LCNDA_EXT.sealInternals.buildSeal({ initials: 'JM', banner: true, motto: 'Toujours fidèles' }), 'Sceau')); await p.waitForSelector('dialog[open] [data-mprev] svg'); await check('miroir'); await closeAll(p);
                await p.evaluate(() => window.LCNDA_EXT.sealPlus.openSigCompare(null, null)); await p.waitForSelector('dialog[open] [data-cv]'); await check('comparer deux signatures'); await closeAll(p);
                await p.evaluate(() => window.LCNDA_EXT.sealPlus.openSignStats()); await p.waitForSelector('dialog[open] .h-sl-strow'); await check('savait signer'); await closeAll(p);
                await openCmp(p, { a: 1, b: 2, person: 1 });
                const f = await p.evaluate(() => { const d = document.querySelector('dialog.h-pc-dlg'); d.querySelectorAll('details').forEach(x => { x.open = true; }); return { vw: innerWidth, sw: document.documentElement.scrollWidth, dw: d.scrollWidth, dc: d.clientWidth }; });
                assert.ok(f.sw <= f.vw + 1 && f.dw <= f.dc + 1, `comparer des photos déborde : ${JSON.stringify(f)}`);
                await p.context().close();
            });
        }
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})().catch(e => { console.error(e); failed++; finish(); });
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} outils v2a (faire-part, signatures et sceaux, comparer des photos) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
