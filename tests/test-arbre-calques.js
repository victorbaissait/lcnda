'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Les calques des vrais arbres de Graphiques (assets/js/app-arbre-calques.js, assets/css/arbre-calques.css, app-graphiques.js) :
 *     node tests/test-arbre-calques.js
 * Un vrai « php -S » sur une base neuve (une ascendance complète fictive MAZAUD / LACOMBE / DURAND / VALOMBRE de 10 générations,
 * 1 023 personnes), puis un navigateur (Playwright ; sinon sauté) :
 *  1. un design « courbes + flèche » : les liens sont un SVG dans le vrai arbre, avec la flèche ; les liens CSS sont cachés ;
 *  2. un design coudé d'avant (trait plein, couleur du parent) : le tracé SVG retombe sur les liens CSS d'avant ;
 *  3. la bande des générations : « Moi / Mes parents / … » par rangée, en face des cases ; descendance « Enfants… » ; sablier ;
 *  4. le zoom : les liens suivent ; 5. 🪶 aperçu allégé : les liens CSS reviennent ;
 *  6. impression, export SVG (et PNG si le navigateur sait), grand format à assembler : les liens et la bande y sont, id uniques ;
 *  7. 10 générations : une passe de mesure par dessin, rapide ; 8. 390 px : rien ne déborde ; 9. console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-arbre-calques-'));
const dir = path.join(tmp, 'a');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
if (phpPath) {
    // la personne n° s est le Sosa s : son père 2s, sa mère 2s+1 (10 générations : 1 à 1023) ; Jeanne (1) a aussi deux enfants
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->beginTransaction();
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)');
$men = ['Pierre', 'Louis', 'Jean', 'Antoine']; $women = ['Marie', 'Rose', 'Anne', 'Odile']; $names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($s = 1; $s <= 1023; $s++) { $m = $s % 2 === 0; $ins->execute([$s === 1 ? 'Jeanne' : ($m ? $men[$s % 4] : $women[$s % 4]).' '.$s, $names[intdiv($s, 2) % 4], $s === 1 || !$m ? 'female' : 'male']); }
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
for ($s = 1; $s <= 511; $s++) { $fam->execute([2 * $s, 2 * $s + 1]); $kid->execute([(int) $p->lastInsertId(), $s, 0]); }
$ins->execute(['Paul', 'DURAND', 'male']); $paul = (int) $p->lastInsertId();
$fam->execute([$paul, 1]); $f = (int) $p->lastInsertId();
$ins->execute(['Luc', 'DURAND', 'male']); $kid->execute([$f, (int) $p->lastInsertId(), 0]);
$ins->execute(['Claire', 'DURAND', 'female']); $kid->execute([$f, (int) $p->lastInsertId(), 1]);
$p->commit(); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const ORANGE = '#e8590c';
const SHOTS = process.env.TC_SHOTS || ''; // un dossier : des captures pour regarder

(async () => {
    let failed = 0;
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, test sauté'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await pw.chromium.launch();
    let ctx, p;
    const errors = [];
    try {
        ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
        p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph && window.LCNDA_EXT?.treeLayers && window.LCNDA_EXT?.treeDesignShapes, null, { timeout: 30000 });
        const open = extra => p.evaluate(async extra => {
            const A = window.LCNDA_APP; Object.assign(A.state, { graphTab: 'types', currentPersonId: 1, graphZoom: 1, graphCompare: { ...A.state.graphCompare, enabled: false } }, extra);
            if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques');
        }, extra);
        const ready = async () => { await p.waitForSelector('#workspace .tree-stage .tree[data-gp-kind]', { timeout: 30000 }); await p.waitForTimeout(350); };
        /** le design : celui en cours, avec ces morceaux (link, layout.band) remplacés */
        const setDesign = patch => p.evaluate(patch => {
            const T = window.LCNDA_EXT.treeDesign, d = T.current();
            if (patch.link) d.link = { ...d.link, ...patch.link };
            if (patch.band) d.layout.band = { ...d.layout.band, ...patch.band };
            localStorage.setItem('genealogie-tree-design', JSON.stringify(T.clean(d)));
        }, patch);
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const shot = async name => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        const CURVE = { shape: 'curve', curve: 50, style: 'custom', color: ORANGE, width: 3, bySex: false, mk: { dash: [], cap: 'round', start: 'none', end: 'arrow', junction: 'none', radius: 0 } };

        await t('courbes + flèche : un SVG de liens dans le vrai arbre, flèche comprise ; les liens CSS sont cachés', async () => {
            await p.evaluate(() => { localStorage.removeItem('genealogie-tree-lite'); localStorage.removeItem('genealogie-graph-marks'); });
            await setDesign({ link: CURVE, band: { on: false } });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(() => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), svg = tree.querySelector(':scope > .gp-calques > svg.gp-links');
                const lis = [...tree.querySelectorAll('li')].filter(li => li.parentElement.closest('li'));
                const paths = svg ? [...svg.querySelectorAll('path[marker-end]')] : [];
                return { kind: tree.dataset.gpKind, svg: !!svg, cls: tree.classList.contains('gp-svg-links'), paths: paths.length, lis: lis.length,
                    curve: paths.every(x => /C/.test(x.getAttribute('d'))), stroke: paths[0]?.getAttribute('stroke'), arrow: svg ? !!svg.querySelector('marker[id$="-arrow"]') : false,
                    marker: paths[0]?.getAttribute('marker-end') || '', after: getComputedStyle(lis[0], '::after').content, before: getComputedStyle(lis[0], '::before').content,
                    ulb: getComputedStyle(tree.querySelector('ul ul'), '::before').content, under: svg ? svg.compareDocumentPosition(tree.querySelector('.tree-card')) & Node.DOCUMENT_POSITION_FOLLOWING : 0 };
            });
            assert.equal(r.kind, 'asc'); assert.ok(r.svg, 'un SVG de liens'); assert.ok(r.cls, 'la classe qui cache les liens CSS');
            assert.equal(r.paths, r.lis, 'un lien par case (sauf la personne de départ) : ' + r.paths + ' / ' + r.lis);
            assert.ok(r.curve, 'des courbes'); assert.equal(r.stroke, ORANGE); assert.ok(r.arrow, 'la flèche'); assert.match(r.marker, /^url\(#gpl[a-z0-9]+g\d+-arrow\)$/);
            assert.equal(r.after, 'none'); assert.equal(r.before, 'none'); assert.equal(r.ulb, 'none');
            assert.ok(r.under, 'le SVG est sous les cases');
            noError();
        });

        await t('coudés d’avant (trait plein, couleur du parent) : le même tracé que les liens CSS d’avant', async () => {
            await setDesign({ link: { shape: 'elbow', style: '', dash: 'solid', color: '', width: 2, bySex: true, mk: {} } });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(() => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), svg = tree.querySelector('svg.gp-links');
                if (!svg) return { svg: false };
                const ds = [...svg.querySelectorAll(':scope > g > path')].map(x => x.getAttribute('d'));
                const colors = new Set([...svg.querySelectorAll(':scope > g > path')].map(x => x.getAttribute('stroke')));
                // les liens CSS d'avant : on les remet un instant pour lire leur place (bordures des ::before / ::after)
                tree.classList.remove('gp-svg-links');
                const T = tree.getBoundingClientRect(), k = T.width / tree.offsetWidth, px = v => parseFloat(v) || 0;
                const want = [];
                tree.querySelectorAll('li').forEach(li => {
                    if (!li.parentElement.closest('li')) return;
                    const a = getComputedStyle(li, '::after'), ul = li.parentElement, ub = getComputedStyle(ul, '::before');
                    if (a.content === 'none' || a.display === 'none') return; // (enfant unique : pas de barre)
                    const r = li.getBoundingClientRect(), u = ul.getBoundingClientRect(), bw = px(a.borderLeftWidth), bt = px(a.borderTopWidth) || px(getComputedStyle(li, '::before').borderTopWidth);
                    want.push({ x1: (r.left - T.left) / k + px(a.left) + bw / 2, y1: (r.top - T.top) / k + px(a.top) + px(a.height), m: (r.top - T.top) / k + px(a.top) + bt / 2,
                        x2: (u.left - T.left) / k + px(ub.left) + px(ub.borderLeftWidth) / 2, y2: (u.top - T.top) / k + px(ub.top) });
                });
                tree.classList.add('gp-svg-links');
                const got = ds.map(d => { const m = /^M\s*([\d.-]+)\s+([\d.-]+)\s*V\s*([\d.-]+)\s*H\s*([\d.-]+)\s*V\s*([\d.-]+)$/.exec(d.trim()); return m ? { x1: +m[1], y1: +m[2], m: +m[3], x2: +m[4], y2: +m[5] } : null; });
                const bad = []; let ok = 0;
                want.forEach(w => { const g = got.find(g => g && Math.abs(g.x1 - w.x1) < 1.5 && Math.abs(g.y1 - w.y1) < 1.5);
                    if (g && Math.abs(g.m - w.m) < 1.5 && Math.abs(g.x2 - w.x2) < 1.5 && Math.abs(g.y2 - w.y2) < 1.5) ok++; else bad.push({ w, g }); });
                return { svg: true, n: ds.length, parsed: got.filter(Boolean).length, want: want.length, ok, bad: bad.slice(0, 3), colors: [...colors] };
            });
            assert.ok(r.svg, 'la couleur du parent passe par le SVG');
            assert.equal(r.parsed, r.n, 'des équerres « M x y V m H x V y » (le tracé d’avant)');
            assert.ok(r.want >= 10, 'des liens CSS à comparer : ' + r.want);
            assert.equal(r.ok, r.want, 'chaque lien retombe sur le lien CSS d’avant : ' + JSON.stringify(r.bad));
            assert.ok(r.colors.length >= 2, 'homme et femme : deux couleurs ' + r.colors);
            // sans « couleur du parent » : le dessin CSS d'avant, tel quel
            await setDesign({ link: { bySex: false } });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const css = await p.evaluate(() => { const tree = document.querySelector('#workspace .tree[data-gp-kind]'); return { svg: !!tree.querySelector('svg.gp-links'), cls: tree.classList.contains('gp-svg-links'), why: window.LCNDA_EXT.treeLayers.wanted(tree).why }; });
            assert.deepEqual(css, { svg: false, cls: false, why: 'css' });
            noError();
        });

        await t('la bande : « Moi / Mes parents / … » par rangée, en face des cases ; descendance ; sablier', async () => {
            const custom = ['Moi', 'Mes parents', 'Mes grands-parents', 'Mes arrière-grands-parents', 'Mes trisaïeux'];
            await setDesign({ link: CURVE, band: { on: true, kind: 'pleine', names: 'custom', custom, num: 'none', color: '#2f9e44' } });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(() => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), T = tree.getBoundingClientRect();
                const bands = [...tree.querySelectorAll(':scope > .gp-calques .gp-band')].map(b => { const r = b.getBoundingClientRect(); return { g: +b.dataset.gen, txt: b.textContent.trim(), top: r.top, bottom: r.bottom, bg: getComputedStyle(b).backgroundColor }; });
                // chaque case de la rangée g est dans la bande g
                const miss = []; const walk = (ul, g) => [...ul.children].forEach(li => { const c = li.querySelector(':scope > .tree-node-shell .tree-card'); if (c) { const r = c.getBoundingClientRect(), y = (r.top + r.bottom) / 2, b = bands.find(x => x.g === g); if (!b || y < b.top || y > b.bottom) miss.push(g); } const sub = li.querySelector(':scope > ul'); if (sub) walk(sub, g + 1); });
                walk(tree.querySelector(':scope > ul'), 0);
                const firstCard = tree.querySelector('.tree-card').getBoundingClientRect(), lab = tree.querySelector('.gp-band .tds-band-lab').getBoundingClientRect();
                return { pad: tree.classList.contains('gp-band-pad'), bands, miss, labelLeftOfCards: lab.right <= Math.min(...[...tree.querySelectorAll('.tree-card')].map(c => c.getBoundingClientRect().left)) + 1, firstCard: firstCard.left - T.left };
            });
            await shot('bande-ascendants');
            assert.ok(r.pad, 'la place des étiquettes'); assert.equal(r.bands.length, 5, 'profondeur 4 : 5 générations');
            assert.deepEqual(r.bands.map(b => b.txt), custom);
            assert.deepEqual(r.miss, [], 'chaque case dans la bande de sa génération');
            assert.ok(r.labelLeftOfCards, 'les étiquettes ne passent pas sous les cases');
            assert.match(r.bands[0].bg, /rgba\(47, 158, 68/, 'la couleur de la bande');
            // numérotation + noms d'avant, en descendance (Paul DURAND → Jeanne → ses enfants) : « Enfants » et pas « Parents »
            await setDesign({ band: { names: 'word', num: 'roman', numPos: 'before', kind: 'band' } });
            await open({ graphMode: 'descendants', graphDepth: 3, currentPersonId: 2 }); await ready();
            const d = await p.evaluate(() => { const tree = document.querySelector('#workspace .tree[data-gp-kind]'); return { kind: tree.dataset.gpKind, txt: [...tree.querySelectorAll('.gp-band')].map(b => b.textContent.trim()) }; });
            assert.equal(d.kind, 'desc'); assert.deepEqual(d.txt.slice(0, 3), ['I. Moi', 'II. Enfants', 'III. Petits-enfants']);
            await open({ graphMode: 'hourglass', graphDepth: 3, currentPersonId: 1 }); await ready();
            await shot('sablier');
            const h = await p.evaluate(() => [...document.querySelectorAll('#workspace .hourglass-grid .tree[data-gp-kind]')].map(tree => ({ kind: tree.dataset.gpKind, bands: tree.querySelectorAll('.gp-band').length, first: tree.querySelector('.gp-band')?.textContent.trim(), links: !!tree.querySelector('svg.gp-links'), ids: [...tree.querySelectorAll('[id]')].map(x => x.id) })));
            assert.deepEqual(h.map(x => x.kind), ['asc', 'desc']);
            assert.ok(h.every(x => x.bands >= 2 && x.links), 'les deux moitiés du sablier : bande et liens');
            assert.equal(h[0].first, 'I. Moi'); assert.equal(h[1].first, 'I. Moi');
            const ids = h.flatMap(x => x.ids).filter(x => /^gpl/.test(x)); assert.equal(new Set(ids).size, ids.length, 'des id propres à chaque arbre');
            noError();
        });

        await t('comparaison : deux arbres, chacun ses calques', async () => {
            await open({ graphMode: 'ancestors', graphDepth: 3, graphCompare: { enabled: true, a: 1, b: 2, aName: 'Jeanne MAZAUD', bName: 'Pierre', orientation: 'vertical' } });
            await ready();
            const c = await p.evaluate(() => [...document.querySelectorAll('#workspace .graph-compare-tree .tree[data-gp-kind]')].map(tree => ({ links: tree.querySelectorAll('svg.gp-links path').length, bands: tree.querySelectorAll('.gp-band').length })));
            await p.evaluate(() => { window.LCNDA_APP.state.graphCompare.enabled = false; });
            assert.equal(c.length, 2); assert.ok(c.every(x => x.links > 0 && x.bands > 0), JSON.stringify(c));
            noError();
        });

        await t('le zoom : les liens suivent (redessinés, toujours sur les cases)', async () => {
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const at = () => p.evaluate(() => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), svg = tree.querySelector('svg.gp-links'), path = svg.querySelector(':scope > g > path'), M = path.getScreenCTM(), pt = path.getPointAtLength(0);
                const x = M.a * pt.x + M.c * pt.y + M.e, y = M.b * pt.x + M.d * pt.y + M.f;
                // la case la plus proche du début du lien (le haut de la case enfant)
                const d = Math.min(...[...tree.querySelectorAll('li li > .tree-node-shell')].map(s => { const r = s.getBoundingClientRect(); return Math.hypot((r.left + r.right) / 2 - x, r.top - y); }));
                return { d, draws: window.LCNDA_EXT.treeLayers.stats.draws, zoom: window.LCNDA_APP.state.graphZoom };
            });
            const a = await at();
            await p.evaluate(() => { const z = document.getElementById('graph-zoom'); z.value = '0.6'; z.dispatchEvent(new Event('input', { bubbles: true })); });
            await p.waitForTimeout(400);
            const b = await at();
            assert.equal(b.zoom, 0.6); assert.ok(b.draws > a.draws, 'redessiné après le zoom');
            assert.ok(a.d < 3 && b.d < 3, `le lien part de la case (${a.d.toFixed(2)} / ${b.d.toFixed(2)} px)`);
            await p.evaluate(() => { const z = document.getElementById('graph-zoom'); z.value = '1'; z.dispatchEvent(new Event('input', { bubbles: true })); });
            // replier une branche : redessiné sans le lien des cases cachées
            const n0 = await p.evaluate(() => document.querySelectorAll('#workspace svg.gp-links > g > path').length);
            await p.evaluate(() => { const ul = document.querySelector('#workspace .tree > ul > li > ul > li > ul'); ul.hidden = true; });
            await p.waitForTimeout(400);
            const n1 = await p.evaluate(() => document.querySelectorAll('#workspace svg.gp-links > g > path').length);
            assert.ok(n1 < n0, `branche repliée : ${n0} → ${n1} liens`);
            noError();
        });

        await t('🪶 aperçu allégé : les liens CSS d’avant, sans calque', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-tree-lite', JSON.stringify({ mode: 'always', from: 20, max: 3000 })));
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(() => { const tree = document.querySelector('#workspace .tree[data-gp-kind]'), li = tree.querySelector('li li'); return { lite: tree.classList.contains('gp-lite'), lay: !!tree.querySelector('.gp-calques'), cls: tree.classList.contains('gp-svg-links'), pad: tree.classList.contains('gp-band-pad'), after: getComputedStyle(li, '::after').content, why: window.LCNDA_EXT.treeLayers.wanted(tree).why }; });
            await p.evaluate(() => localStorage.removeItem('genealogie-tree-lite'));
            assert.deepEqual(r, { lite: true, lay: false, cls: false, pad: false, after: '""', why: 'lite' });
            noError();
        });

        await t('impression, export SVG / PNG et grand format : les liens et la bande y sont, id uniques', async () => {
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(async () => {
                const U = window.LCNDA_UI, A = window.LCNDA_APP, out = {};
                const keep = { print: U.openPrintDialog, exp: U.openExportDialog, sheets: U.printSheets, url: URL.createObjectURL };
                try {
                    U.openPrintDialog = o => { const h = typeof o.html === 'function' ? o.html({ pageMm: [210, 297], cols: 2, overlap: 10, map: true, marks: true }) : o.html; out.print ||= h; }; // le premier : 🖨 ; le second : le grand format
                    document.querySelector('[data-gp-print]').click();
                    // 🧩 grand format : printSheets reçoit les feuilles
                    U.printSheets = o => { out.sheets = o.pages.map(x => x.html); return ''; };
                    document.querySelector('[data-gp-poster]').click();
                    let blobs = [];
                    URL.createObjectURL = b => { blobs.push(b); return keep.url.call(URL, b); };
                    let formats = null; U.openExportDialog = o => { formats = o.formats; };
                    await A.openGraphExportDialog();
                    blobs = []; const svgF = formats.find(f => f.id === 'svg'); await svgF.run({ filename: 'arbre.svg' });
                    const svgBlob = blobs.find(b => /svg/.test(b.type)); out.svg = svgBlob ? await svgBlob.text() : '';
                    const png = formats.find(f => f.id === 'png');
                    if (png) {
                        blobs = []; await png.run({ filename: 'arbre.png', quality: 96 });
                        const pb = blobs.find(b => b.type === 'image/png');
                        if (pb) {
                            const img = await createImageBitmap(pb), c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
                            const g = c.getContext('2d'); g.drawImage(img, 0, 0); const px = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
                            for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - 0xe8) < 18 && Math.abs(px[i + 1] - 0x59) < 18 && Math.abs(px[i + 2] - 0x0c) < 18) n++;
                            out.pngOrange = n;
                        }
                    } else out.pngOrange = -1;
                } finally { U.openPrintDialog = keep.print; U.openExportDialog = keep.exp; U.printSheets = keep.sheets; URL.createObjectURL = keep.url; }
                return out;
            });
            assert.match(r.print || '', /class="gp-links"/, 'impression : les liens'); assert.match(r.print, /class="gp-band"/, 'impression : la bande'); assert.match(r.print, /marker-end="url\(#gpl/);
            assert.match(r.print, /Mes parents|II\. Parents|Parents/, 'impression : les noms de la bande');
            assert.match(r.svg, /class="gp-links"/, 'export SVG : les liens'); assert.match(r.svg, /<path[^>]+marker-end/); assert.match(r.svg, /gp-band/);
            if (r.pngOrange >= 0) assert.ok(r.pngOrange > 200, 'export PNG : les liens orange sont dans l’image (' + r.pngOrange + ' points)');
            else {
                // ce navigateur sans écran refuse de peindre l'image dans un canevas : le dessin SVG exporté (celui que l'export PNG peint) est photographié
                const p2 = await ctx.newPage();
                try {
                    const [, sw, sh] = /width="(\d+)" height="(\d+)"/.exec(r.svg) || [0, 1400, 900]; await p2.setViewportSize({ width: Math.min(6000, +sw), height: Math.min(3000, +sh) }); // comme l'export PNG : le dessin SVG chargé en image
                    await p2.setContent(`<!doctype html><body style="margin:0"><img src="data:image/svg+xml;base64,${Buffer.from(r.svg).toString('base64')}"></body>`);
                    await p2.waitForFunction(() => document.querySelector('img').complete, null, { timeout: 20000 }); await p2.waitForTimeout(300);
                    const shot = (await p2.screenshot({ type: 'png' })).toString('base64');
                    if (SHOTS) { fs.writeFileSync(path.join(SHOTS, 'export.png'), Buffer.from(shot, 'base64')); fs.writeFileSync(path.join(SHOTS, 'export.svg'), r.svg); }
                    const n = await p2.evaluate(async b64 => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
                        const px = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - 0xe8) < 18 && Math.abs(px[i + 1] - 0x59) < 18 && Math.abs(px[i + 2] - 0x0c) < 18) n++; return n; }, shot);
                    assert.ok(n > 200, 'l’image du dessin exporté montre les liens orange (' + n + ' points)');
                } finally { await p2.close(); }
            }
            assert.ok(r.sheets && r.sheets.length >= 2, 'des feuilles');
            const all = r.sheets.join('');
            assert.match(all, /class="gp-links"/); assert.match(all, /gp-band/);
            const ids = [...all.matchAll(/\bid="(gpl[^"]+)"/g)].map(m => m[1]); assert.ok(ids.length > 0); assert.equal(new Set(ids).size, ids.length, 'des id uniques d’une feuille à l’autre');
            const refs = [...all.matchAll(/url\(#(gpl[^)]+)\)/g)].map(m => m[1]); assert.ok(refs.every(x => ids.includes(x)), 'chaque flèche renvoie à un id présent');
            noError();
        });

        await t('10 générations : une passe de mesure par dessin, rapide', async () => {
            await open({ graphMode: 'ancestors', graphDepth: 9 }); await ready(); // (profondeur 9 : la personne + 9 générations = 10 rangées, 1 023 cases)
            await p.waitForTimeout(300);
            const r = await p.evaluate(() => {
                const L = window.LCNDA_EXT.treeLayers, s0 = { ...L.stats }, t0 = performance.now(); L.draw(); const ms = performance.now() - t0;
                return { cards: document.querySelectorAll('#workspace .tree .tree-card').length, paths: document.querySelectorAll('#workspace svg.gp-links > g > path').length, bands: document.querySelectorAll('#workspace .gp-band').length,
                    passes: L.stats.passes - s0.passes, draws: L.stats.draws - s0.draws, ms, lite: !!document.querySelector('#workspace .gp-lite') };
            });
            assert.ok(!r.lite); assert.ok(r.cards >= 1023, 'cases : ' + r.cards); assert.ok(r.paths >= 1022, 'liens : ' + r.paths); assert.equal(r.bands, 10);
            assert.equal(r.passes, 1, 'une passe de mesure'); assert.equal(r.draws, 1);
            assert.ok(r.ms < 600, `dessiné en ${Math.round(r.ms)} ms`);
            // au repos : pas de dessin en boucle (le ResizeObserver ne relance rien)
            const d0 = await p.evaluate(() => window.LCNDA_EXT.treeLayers.stats.draws); await p.waitForTimeout(600);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.treeLayers.stats.draws), d0, 'aucun dessin en boucle');
            noError();
        });

        await t('390 px : rien ne déborde ; thème sombre', async () => {
            await p.setViewportSize({ width: 390, height: 800 });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, svg: !!document.querySelector('#workspace svg.gp-links'), bands: document.querySelectorAll('#workspace .gp-band').length }));
            assert.ok(r.sw <= 390 && r.bw <= 390, `largeur ${r.sw} / ${r.bw}`); assert.ok(r.svg && r.bands === 5, JSON.stringify(r));
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await setDesign({ link: { ...{ color: '' } } });
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            await shot('sombre-390');
            const dk = await p.evaluate(() => { const s = document.querySelector('#workspace svg.gp-links'); return { stroke: s.querySelector(':scope > g > path').getAttribute('stroke'), color: getComputedStyle(s).color }; });
            assert.equal(dk.stroke, 'currentColor', 'couleur « comme l’app »'); assert.notEqual(dk.color, 'rgb(0, 0, 0)', 'clair sur fond sombre : ' + dk.color);
            await p.evaluate(() => { delete document.documentElement.dataset.theme; });
            await p.setViewportSize({ width: 1280, height: 860 });
            noError();
        });

        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close().catch(() => {});
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTous les essais des calques des arbres passent.');
})();
