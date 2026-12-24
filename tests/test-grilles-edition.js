'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔲 « Ma propre grille » (carte en grille, assets/js/heritage-diagram-cartes-plus3.js) : éditer une grille.
 *     node tests/test-grilles-edition.js        (captures : SHOT=dossier node tests/test-grilles-edition.js, deviceScaleFactor 2)
 *  1. Bac à sable (sans navigateur) :
 *     · la grille garde ses groupes, sa séparation et sa taille (cleanGrid : tout vérifié, borné) ;
 *     · une case liée prend les données : département d'outre-mer (971 Guadeloupe, par le code de la base ou par le tracé),
 *       pays, province ; le plus précis d'abord (971 avant le pays France) ; une case sans lien est signalée sous le dessin ;
 *     · la séparation entre groupes, dans le dessin : un trait (au bon endroit, épaisseur, couleur), un fond, un contour par
 *       groupe, un espace ; en carrés et en alvéoles ; les cases restent des « .cq3-tile > rect » (Studio d'animation) ;
 *     · les rangées et colonnes vides du bord ne font pas de blanc dans le dessin.
 *  2. Navigateur (serveur PHP, base fictive MAZAUD, LACOMBE, DURAND, VALOMBRE ; Playwright, sinon sauté) :
 *     place autour (＋ rangée, ＋ colonne, － vide, refus si pleine) ; case vierge « pas liée » puis « Lier à… » 971 ;
 *     ↶ Annuler (bouton et ⌘Z / Ctrl+Z) ; « Ajouter un pays avec ses subdivisions » (Belgique, posée à côté, en groupe) ;
 *     plusieurs cases (Maj-clic, rectangle à la souris) déplacées ensemble (flèches, glisser), refus sur une case prise et
 *     « décaler » ; groupes nommés ; séparation choisie, enregistrée, appliquée dans l'aperçu (et le dessin du Studio
 *     d'animation) ; la personne née en Guadeloupe comptée dans la case 971 ; 390 px sans débordement, « Mode sélection ».
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOT = process.env.SHOT || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ═════ 1. Bac à sable ═════ */
const readFile = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = { window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
    fetch: async url => { const b = readFile(url); return { ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } };
const STORE = new Map(); sb.localStorage = { getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k) };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus3.js']) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P3 = ext.diagramCartesPlus3;
const draw = async (spec, W = 900) => { const s = await R.KINDS.tilegrid.resolve({ kind: 'tilegrid', ...JSON.parse(JSON.stringify(spec)) }); const svg = R.svg(s, W); assert.doesNotMatch(svg, /Chargement/); return svg; };
const place = (n, lat, lon) => `${n} ${lat}, ${lon}`;
const ev = (label, date, pid, name, extra = {}) => ({ label, date: String(date), what: 'n', pid, name, ...extra });
const PAP = place('Pointe-à-Pitre', 16.241, -61.533), TULLE = place('Tulle', 45.2694, 1.768), BXL = place('Bruxelles', 50.8466, 4.3528), LIEGE = place('Liège', 50.6326, 5.5797);
const tileN = (svg, code) => Number((svg.match(new RegExp(`data-cq3-tile="${code.replace(/[?.*+]/g, '\\$&')}" data-n="(-?\\d+)"`)) || [])[1]);
const J = x => JSON.parse(JSON.stringify(x));
const useGrid = g => { P3.writeGrids([g]); return 'my:' + g.id; };

const sandbox = async () => {
    await t('la grille garde ses groupes, sa séparation et sa taille ; ce qui ne va pas est laissé de côté', () => {
        const TRAP = '<img src=x onerror=alert(1)>';
        const g = J(P3.cleanGrid({ id: 'g1', name: 'Essai', cols: 14, rows: 999, groups: [{ id: 'fr', name: 'France', color: '#FF0000' }, { id: 'be', name: TRAP, color: 'red;x' }, { id: 'fr', name: 'doublon' }, { id: '../x', name: 'mauvais' }],
            sep: { mode: 'fill', w: 40, color: 'javascript:' }, cells: [{ code: '19', c: 0, r: 0, grp: 'fr' }, { code: 'BXL', c: 1, r: 0, grp: 'be' }, { code: 'X', c: 2, r: 0, grp: 'zz' }] }));
        assert.deepEqual(g.groups.map(x => x.id), ['fr', 'be'], 'groupes : numéros valides, sans doublon');
        assert.equal(g.groups[0].color, '#ff0000'); assert.match(g.groups[1].color, /^#[0-9a-f]{6}$/, 'couleur douteuse remplacée'); assert.equal(g.groups[1].name, TRAP, 'le nom est gardé tel quel (échappé au dessin)');
        assert.deepEqual([g.cells[0].grp, g.cells[1].grp, g.cells[2].grp], ['fr', 'be', undefined], 'un groupe inconnu est oublié');
        assert.deepEqual(g.sep, { mode: 'fill', w: 12, color: '#1d1d1f' }); assert.equal(g.cols, 14); assert.equal(g.rows, 81);
        assert.deepEqual(J(P3.cleanGrid({ cells: [] }).sep), { mode: 'none', w: 3, color: '#1d1d1f' }, 'au départ : pas de séparation');
        assert.equal(P3.cleanGrid({ sep: { mode: 'boum' } }).sep.mode, 'none');
    });

    await t('une case liée prend les données : 971 Guadeloupe (code de la base ou tracé), pays, province ; la plus précise d’abord ; sans lien = signalée', async () => {
        const g = P3.cleanGrid({ id: 'dom1', name: 'France et outre-mer', cells: [
            { code: '19', label: 'Corrèze', c: 0, r: 0, ref: { t: 'zone', base: 'fr-departements', id: '19' } },
            { code: '971', label: 'Guadeloupe', c: 2, r: 0, ref: { t: 'zone', base: 'fr-departements', id: '971' } },
            { code: 'FR', label: 'France (le reste)', c: 0, r: 1, ref: { t: 'zone', base: 'monde-50m', id: 'FR' } },
            { code: 'BRU', label: 'Bruxelles', c: 4, r: 0, ref: { t: 'zone', base: 'be-provinces', id: 'BE10' } },
            { code: 'BE', label: 'Belgique', c: 4, r: 1, ref: { t: 'zone', base: 'monde-50m', id: 'BE' } },
            { code: '?', label: '', c: 5, r: 5, ref: null }] });
        const rows = [ev(PAP, 1860, 1, 'Rose VALOMBRE', { zone: '971' }), ev(PAP, 1862, 2, 'Jean LACOMBE'), ev('Pointe-à-Pitre', 1863, 3, 'Anne MAZAUD', { zone: '971' }),
            ev(TULLE, 1850, 4, 'Pierre MAZAUD', { zone: '19' }), ev(BXL, 1870, 5, 'Paul DURAND'), ev(LIEGE, 1871, 6, 'Marie DURAND'), ev(place('Paris', 48.857, 2.352), 1880, 7, 'Louis DURAND', { zone: '75' })];
        const svg = await draw({ o: { grid: useGrid(g), title: '' }, rows, places: { 'pointe a pitre': { lat: 16.241, lon: -61.533 } } });
        assert.equal(tileN(svg, '971'), 3, 'les trois naissances de Guadeloupe (code 971 de la base, et par le tracé) dans la case 971, pas dans « France »');
        assert.equal(tileN(svg, '19'), 1); assert.equal(tileN(svg, 'FR'), 1, 'Paris (75, pas sur la grille) : dans la case du pays');
        assert.equal(tileN(svg, 'BRU'), 1, 'Bruxelles : dans sa province'); assert.equal(tileN(svg, 'BE'), 1, 'Liège : dans le pays (pas de case pour sa province)');
        assert.equal(tileN(svg, '?'), 0); assert.match(svg, /1 case sans lien \(aucune donnée\)/, 'la case sans lien est signalée sous le dessin');
        // sans la case « pays » : la Guadeloupe se trouve encore par le tracé seul, sans code de la base
        const g2 = P3.cleanGrid({ id: 'dom2', name: 'DOM', cells: [{ code: '971', c: 0, r: 0, ref: { t: 'zone', base: 'fr-departements', id: '971' } }, { code: '972', c: 1, r: 0, ref: { t: 'zone', base: 'fr-departements', id: '972' } }] });
        const svg2 = await draw({ o: { grid: useGrid(g2) }, rows: [ev(PAP, 1860, 1, 'Rose VALOMBRE'), ev(place('Fort-de-France', 14.6, -61.07), 1861, 2, 'Jean LACOMBE', { zone: '972' })] });
        assert.equal(tileN(svg2, '971'), 1); assert.equal(tileN(svg2, '972'), 1);
    });

    const twoGroups = (sep, shape = 'square') => P3.cleanGrid({ id: 'sep1', name: 'Deux pays', shape, sep, groups: [{ id: 'fr', name: 'France', color: '#2563c9' }, { id: 'be', name: 'Belgique', color: '#d9480f' }],
        cells: [{ code: 'A', c: 0, r: 0, grp: 'fr', ref: { t: 'zone', base: 'monde-50m', id: 'FR' } }, { code: 'B', c: 1, r: 0, grp: 'be', ref: { t: 'zone', base: 'monde-50m', id: 'BE' } },
            { code: 'C', c: 0, r: 1, grp: 'fr', ref: { t: 'zone', base: 'monde-50m', id: 'ES' } }, { code: 'D', c: 1, r: 1, grp: 'be', ref: { t: 'zone', base: 'monde-50m', id: 'NL' } }] });
    await t('la séparation dans le dessin : un trait au bon endroit (épaisseur, couleur), un fond, un contour par groupe, un espace, ou rien', async () => {
        const at = (svg, code) => { const m = svg.match(new RegExp(`data-cq3-tile="${code}"[^>]*data-x="([\\d.]+)" data-y="([\\d.]+)"[^>]*><rect x="([\\d.]+)" y="([\\d.]+)" width="([\\d.]+)" height="([\\d.]+)"`)); return m.slice(1).map(Number); };
        const none = await draw({ o: { grid: useGrid(twoGroups({ mode: 'none' })) }, rows: [] });
        assert.doesNotMatch(none, /cq3-sep|cq3-grpbg|data-cq3-sep=/, 'rien');
        const line = await draw({ o: { grid: useGrid(twoGroups({ mode: 'line', w: 5, color: '#ff0000' })) }, rows: [] });
        assert.match(line, /data-cq3-sep="line"/); const g = line.match(/<g class="cq3-sep" fill="none" stroke="([^"]+)" stroke-width="([\d.]+)"[^>]*>(.*?)<\/g>/);
        assert.equal(g[1], '#ff0000'); assert.equal(g[2], '5');
        const L = [...g[3].matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
        assert.equal(L.length, 2, 'deux bouts de trait : entre A et B, entre C et D (rien entre A et C : même groupe)');
        const [ax, , , , aw] = at(line, 'A'), [bx] = at(line, 'B'); const mid = (ax + bx) / 2;
        assert.ok(L.every(([x1, , x2]) => Math.abs(x1 - mid) < 1 && Math.abs(x2 - mid) < 1), 'le trait passe entre les deux colonnes'); assert.ok(aw > 0);
        const fill = await draw({ o: { grid: useGrid(twoGroups({ mode: 'fill' })) }, rows: [] });
        const bg = fill.match(/<g class="cq3-grpbg">(.*?)<\/g>/)[1]; assert.equal((bg.match(/fill="#2563c9"/g) || []).length, 2); assert.equal((bg.match(/fill="#d9480f"/g) || []).length, 2, 'un fond par groupe, de sa couleur');
        assert.ok(fill.indexOf('cq3-grpbg') < fill.indexOf('class="cq3-tile"'), 'le fond sous les cases'); assert.match(fill, /class="cq3-grpkey"[^]*France[^]*Belgique/, 'les noms des groupes sous le dessin');
        const out = await draw({ o: { grid: useGrid(twoGroups({ mode: 'outline', w: 3 })) }, rows: [] });
        const ol = out.match(/<g class="cq3-sep"[^>]*>(.*?)<\/g>/)[1]; assert.equal((ol.match(/stroke="#2563c9"/g) || []).length, 6, 'le contour du groupe France : 6 bords (deux cases l’une sur l’autre)'); assert.equal((ol.match(/stroke="#d9480f"/g) || []).length, 6);
        const gap = await draw({ o: { grid: useGrid(twoGroups({ mode: 'gap', w: 4 })) }, rows: [] }), noGap = at(none, 'A'), withGap = at(gap, 'A');
        assert.ok(withGap[4] < noGap[4] - 3, `un espace entre les groupes : la case rétrécit du côté de l’autre groupe (${noGap[4]} → ${withGap[4]})`); assert.equal(withGap[5], noGap[5], 'pas du côté de son propre groupe');
        const hex = await draw({ o: { grid: useGrid(twoGroups({ mode: 'line', w: 2 }, 'hex')) }, rows: [] });
        assert.match(hex, /data-cq3-shape="hex"/); assert.ok((hex.match(/<g class="cq3-sep"[^>]*>(.*?)<\/g>/)[1].match(/<line /g) || []).length >= 2, 'alvéoles : trait entre les groupes');
        for (const s of [line, fill, out, gap]) assert.equal((s.match(/<g class="cq3-tile"[^>]*><rect /g) || []).length, 4, 'les cases restent « .cq3-tile > rect » (Studio d’animation : « Les cases »)');
        const sel = R.KINDS.tilegrid.animElements.find(e => e.key === 'cells').sel; assert.equal(sel, '.cq3-tile > rect, .cq3-tile > path');
        const TRAP = '<img src=x onerror=alert(1)>', tg = twoGroups({ mode: 'fill' }); tg.groups[0].name = TRAP; assert.doesNotMatch(await draw({ o: { grid: useGrid(tg) }, rows: [] }), /<img/, 'nom de groupe échappé');
    });

    await t('rangées et colonnes vides du bord : pas de blanc dans le dessin (alvéoles : le décalage gardé)', async () => {
        const base = { id: 'pad', name: 'Pad', cells: [{ code: 'A', c: 0, r: 0, ref: { t: 'zone', base: 'monde-50m', id: 'FR' } }, { code: 'B', c: 1, r: 1, ref: { t: 'zone', base: 'monde-50m', id: 'BE' } }] };
        const a = await draw({ o: { grid: useGrid(P3.cleanGrid(base)) }, rows: [] });
        const shifted = P3.cleanGrid({ ...base, cols: 20, rows: 20, cells: base.cells.map(x => ({ ...x, c: x.c + 3, r: x.r + 3 })) });
        const b = await draw({ o: { grid: useGrid(shifted) }, rows: [] });
        const pos = s => [...s.matchAll(/data-cq3-tile="(\w)"[^>]*data-c="(\d+)" data-r="(\d+)" data-x="([\d.]+)" data-y="([\d.]+)"/g)].map(m => m.slice(1).join(','));
        assert.deepEqual(pos(b), pos(a), 'même dessin, que la grille ait de la place autour ou non');
        const hx = await draw({ o: { grid: useGrid(P3.cleanGrid({ ...shifted, shape: 'hex' })) }, rows: [] });
        assert.deepEqual([...hx.matchAll(/data-cq3-tile="(\w)"[^>]*data-c="(\d+)" data-r="(\d+)"/g)].map(m => m.slice(1).join(',')), ['A,0,1', 'B,1,2'], 'alvéoles : une rangée paire ôtée en haut, pas une impaire');
        STORE.clear();
    });
};

/* ═════ 2. Serveur et navigateur ═════ */
const serverPart = async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-grilles-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Tulle','Corrèze','France',45.2694,1.7680,'19','19272'),(2,'Pointe-à-Pitre','Guadeloupe','France',16.241,-61.533,'971','97120'),
 (3,'Bruxelles','','Belgique',50.8466,4.3528,'',''),(4,'Naves','Corrèze','France',45.3118,1.7521,'19','19146')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,0)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'Pierre','MAZAUD','male',1850,1],[2,'Rose','VALOMBRE','female',1860,2],[3,'Jean','LACOMBE','male',1870,2],[4,'Paul','DURAND','male',1880,3],[5,'Marie','MAZAUD','female',1855,4]] as [$id,$f,$l,$g,$y,$pl]) {
    $ins->execute([$id,$f,$l,$g,'deceased',$id === 1 ? 1 : 0]); $ev->execute(['person',$id,null,$t('BIRT'),(string)$y,$y,$pl]); $ev->execute(['person',$id,null,$t('DEAT'),(string)($y+60),$y+60,1]);
}
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        await browserPart(base);
    } finally { proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
};

async function browserPart(base) {
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); await p.screenshot({ path: path.join(SHOT, name + '.png') }); } };
    const open = async (ctx, errors) => {
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus3 && window.LCNDA_EXT?.openDiagramEditor, null, { timeout: 40000 });
        return p;
    };
    try {
        const errors = [];
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1, acceptDownloads: true });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        const p = await open(ctx, errors);
        const cur = () => p.evaluate(() => { const d = document.querySelector('dialog.cq3g-dlg'); return [...d.querySelectorAll('[data-cq3g-cell]')].map(b => ({ i: Number(b.dataset.cq3gCell), code: b.textContent, sel: b.classList.contains('is-sel'), nolink: b.classList.contains('is-nolink'), lab: b.getAttribute('aria-label') })); });
        const cr = lab => { const m = lab.match(/colonne (\d+), ligne (\d+)/); return [Number(m[1]) - 1, Number(m[2]) - 1]; };
        const dims = () => p.evaluate(() => { const rows = document.querySelectorAll('.cq3g-dlg .cq3g-r'); return [rows[0].children.length, rows.length]; });
        const byCode = async code => (await cur()).find(x => x.code === code);
        const msgTxt = () => p.$eval('[data-cq3g-msg]', e => e.textContent);
        const noSide = async () => { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté'); assert.ok(await p.$eval('dialog.cq3g-dlg', d => d.scrollWidth <= d.clientWidth + 1), 'la fenêtre tient dans la largeur'); };

        await t('navigateur : place autour — ＋ rangée en haut / en bas, ＋ colonne, － une vide, refus si elle n’est pas vide ; ↶ Annuler', async () => {
            await p.evaluate(() => { try { localStorage.removeItem('genealogie-diagram-grilles'); } catch (_) {} window.LCNDA_EXT.openDiagramEditor(null, { kind: 'tilegrid' }); });
            await p.waitForSelector('[data-dg-preview] svg .cq3-grid', { state: 'attached', timeout: 20000 });
            await p.click('[data-dg-tab="app"]'); await p.click('[data-cq-go]');
            await p.waitForFunction(() => /data-cq3-tile="19" data-n="[1-9]/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, { timeout: 15000 });
            await p.click('[data-cq3g-open]'); await p.waitForSelector('dialog.cq3g-dlg[open]');
            await p.selectOption('[data-cq3g-from]', ''); await p.click('[data-cq3g-copy]'); await p.waitForFunction(() => document.querySelectorAll('[data-cq3g-cell]').length === 96);
            if (SHOT) await shot(p, 'apres-editeur-1440-depart');
            const [c0, r0] = await dims(), dunk = cr((await byCode('29')).lab);
            await p.click('[data-cq3g-grow="top"]'); assert.deepEqual(await dims(), [c0, r0 + 1]); assert.deepEqual(cr((await byCode('29')).lab), [dunk[0], dunk[1] + 1], 'tout descend d’une rangée');
            await p.click('[data-cq3g-grow="left"]'); assert.deepEqual(cr((await byCode('29')).lab), [dunk[0] + 1, dunk[1] + 1], 'et se décale d’une colonne');
            await p.click('[data-cq3g-grow="bottom"]'); await p.click('[data-cq3g-grow="bottom"]'); await p.click('[data-cq3g-grow="right"]'); assert.deepEqual(await dims(), [c0 + 2, r0 + 3]);
            await p.click('[data-cq3g-shrink="bottom"]'); assert.deepEqual(await dims(), [c0 + 2, r0 + 2], 'une rangée vide retirée');
            await p.click('[data-cq3g-shrink="top"]'); assert.deepEqual(cr((await byCode('29')).lab), [dunk[0] + 1, dunk[1]], 'la rangée vide du haut retirée');
            await p.click('[data-cq3g-shrink="top"]'); assert.match(await msgTxt(), /n’est pas vide/, 'refus : la rangée du haut n’est pas vide'); assert.deepEqual(cr((await byCode('29')).lab), [dunk[0] + 1, dunk[1]]);
            await p.click('[data-cq3g-undo]'); assert.deepEqual(cr((await byCode('29')).lab), [dunk[0] + 1, dunk[1] + 1], '↶ Annuler : la rangée revient');
            await p.click('[data-cq3g-close]');
            // la place autour se garde : 2 rangées vides en bas pour l'outre-mer
            await p.click('[data-cq3g-open]'); await p.waitForSelector('dialog.cq3g-dlg[open]');
            await p.selectOption('[data-cq3g-from]', ''); await p.click('[data-cq3g-copy]'); await p.waitForFunction(() => document.querySelectorAll('[data-cq3g-cell]').length === 96);
            await p.fill('[data-cq3g-name]', 'France, outre-mer et Belgique');
            await p.click('[data-cq3g-grow="bottom"]'); await p.click('[data-cq3g-grow="bottom"]');
        });

        await t('navigateur : une case vierge est « pas liée » ; « Lier à… » 971 (par le code) → Guadeloupe ; ⌘Z / Ctrl+Z annule ; « Ajouter » se pose sur la place choisie', async () => {
            const [, nr] = await dims();
            await p.click(`[data-cq3g-slot="0,${nr - 1}"]`); assert.ok(await p.$(`[data-cq3g-slot="0,${nr - 1}"].is-here`), 'la place vide est choisie');
            await p.click('[data-cq3g-blank]');
            const blank = await byCode('?'); assert.ok(blank && blank.nolink, 'la case vierge est marquée « pas liée »'); assert.deepEqual(cr(blank.lab), [0, nr - 1]);
            assert.match(await p.$eval('[data-cq3g-link]', e => e.textContent), /Pas liée : elle ne montrera aucune donnée/);
            await p.waitForSelector('[data-cq3g-linkbox]:not([hidden])');
            if (SHOT) await shot(p, 'apres-case-pas-liee-1440');
            await p.fill('[data-cq3g-lq]', '971'); const pick = p.locator('[data-cq3g-lpick]', { hasText: 'Guadeloupe' }).first(); await pick.waitFor({ timeout: 10000 }); await pick.click();
            assert.match(await p.$eval('[data-cq3g-link]', e => e.textContent), /Liée à : 971 · Départements de France/);
            const g = await byCode('971'); assert.ok(g && !g.nolink, 'le code de la case devient 971');
            await p.focus(`[data-cq3g-cell="${g.i}"]`); await p.keyboard.press('ControlOrMeta+z');
            assert.ok((await byCode('?'))?.nolink, '⌘Z : de nouveau pas liée');
            await p.keyboard.press('ControlOrMeta+z'); assert.equal(await byCode('?'), undefined, '⌘Z : la case vierge s’en va');
            // de nouveau : Ajouter → Départements de France → « Martinique » sur une place choisie ; et la case Guadeloupe liée
            const [, nr2] = await dims();
            await p.click(`[data-cq3g-slot="1,${nr2 - 1}"]`); await p.selectOption('[data-cq3g-src]', 'fr-departements'); await p.fill('[data-cq3g-q]', 'Martinique');
            const add = p.locator('[data-cq3g-add]', { hasText: 'Martinique' }).first(); await add.waitFor({ timeout: 10000 }); await add.click();
            assert.deepEqual(cr((await byCode('972')).lab), [1, nr2 - 1], 'posée sur la place choisie');
            await p.click(`[data-cq3g-slot="0,${nr2 - 1}"]`); await p.click('[data-cq3g-blank]'); await p.fill('[data-cq3g-lq]', 'Guadeloupe'); await p.selectOption('[data-cq3g-lsrc]', 'fr-departements');
            const pk = p.locator('[data-cq3g-lpick]', { hasText: 'Guadeloupe' }).first(); await pk.waitFor({ timeout: 10000 }); await pk.click();
            assert.ok(await byCode('971'));
        });

        let beCount = 0;
        await t('navigateur : « Ajouter un pays avec ses subdivisions » (Belgique) : posé à côté, en groupe, trait par défaut ; ↶ Annuler', async () => {
            const n0 = (await cur()).length, maxC = Math.max(...(await cur()).map(x => cr(x.lab)[0]));
            assert.match(await p.$eval('[data-cq3g-blknote]', e => e.textContent), /\d{3} pays ont leurs régions/);
            await p.selectOption('[data-cq3g-blk]', 'be'); await p.click('[data-cq3g-addblk]');
            await p.waitForFunction(n => document.querySelectorAll('[data-cq3g-cell]').length > n, n0, { timeout: 10000 });
            const all = await cur(), fresh = all.filter(x => x.i >= n0); beCount = fresh.length; assert.equal(beCount, 11, 'les 11 provinces (Bruxelles comprise)');
            assert.ok(fresh.every(x => x.sel && !x.nolink), 'déjà choisies, toutes liées');
            assert.ok(Math.min(...fresh.map(x => cr(x.lab)[0])) === maxC + 2, 'à droite, une colonne vide entre les deux pays');
            const G = await p.$$eval('[data-cq3g-gname]', l => l.map(e => e.value)); assert.equal(G.length, 2, 'deux groupes : ce qui était là, et la Belgique'); assert.match(G[1], /Belgique/);
            assert.equal(await p.$eval('[data-cq3g-sep]', s => s.value), 'line', 'un trait entre les groupes, au départ');
            await p.click('[data-cq3g-undo]'); assert.equal((await cur()).length, n0, '↶ : le bloc s’en va'); assert.equal(await p.$$eval('[data-cq3g-gname]', l => l.length), 0);
            await p.click('[data-cq3g-addblk]'); await p.waitForFunction(n => document.querySelectorAll('[data-cq3g-cell]').length > n, n0, { timeout: 10000 });
            await p.locator('[data-cq3g-gname]').nth(0).fill('France'); await p.locator('[data-cq3g-gname]').nth(1).fill('Belgique');
            assert.deepEqual(await p.$$eval('[data-cq3g-gname]', l => l.map(e => e.value)), ['France', 'Belgique']);
            assert.match(await p.$eval('[data-cq3g-multi]', e => (e.hidden ? '' : 'ok')), /ok/, 'la barre des cases choisies');
            // 🗑 Supprimer le groupe et ses cases : la Belgique s'en va d'un coup, la France reste ; ↶ la remet
            const bid = await p.locator('[data-cq3g-gname]').nth(1).getAttribute('data-cq3g-gname');
            await p.click(`[data-cq3g-gtrash="${bid}"]`);
            assert.equal((await cur()).length, n0, '🗑 : les 11 provinces enlevées'); assert.deepEqual(await p.$$eval('[data-cq3g-gname]', l => l.map(e => e.value)), ['France'], 'le groupe Belgique a disparu, la France reste');
            await p.click('[data-cq3g-undo]'); assert.equal((await cur()).length, n0 + 11, '↶ : la Belgique revient');
            assert.deepEqual(await p.$$eval('[data-cq3g-gname]', l => l.map(e => e.value)), ['France', 'Belgique'], '↶ : son groupe aussi');
        });

        await t('navigateur : plusieurs cases bougées ensemble — flèches, glisser, refus sur une case prise et « décaler », Maj-clic, rectangle ; ↶', async () => {
            const before = (await cur()).filter(x => x.sel).map(x => cr(x.lab));
            const first = (await cur()).find(x => x.sel);
            await p.focus(`[data-cq3g-cell="${first.i}"]`); await p.keyboard.press('ArrowDown');
            const after = (await cur()).filter(x => x.sel).map(x => cr(x.lab)); assert.equal(after.length, beCount);
            assert.deepEqual(after, before.map(([c, r]) => [c, r + 1]), 'flèche ↓ : toute la sélection descend d’une rangée');
            await p.keyboard.press('ControlOrMeta+z'); assert.deepEqual((await cur()).filter(x => x.sel).map(x => cr(x.lab)), before, '⌘Z : revenue');
            // vers la gauche jusqu'à la France : refusé sur une case prise (rien ne bouge), puis « décaler »
            const f2 = (await cur()).find(x => x.sel); await p.focus(`[data-cq3g-cell="${f2.i}"]`);
            let steps = 0;
            for (let k = 0; k < 8; k++) { await p.keyboard.press('ArrowLeft'); if (/Place prise par/.test(await msgTxt())) break; steps++; }
            assert.ok(steps >= 1 && steps < 8, `refusé quand une case est prise (${steps} pas possibles avant)`);
            assert.deepEqual((await cur()).filter(x => x.sel).map(x => cr(x.lab)), before.map(([c, r]) => [c - steps, r]), 'rien n’a bougé au pas refusé');
            await p.click('[data-cq3g-shove]'); const moved = await cur();
            assert.deepEqual(moved.filter(x => x.sel).map(x => cr(x.lab)), before.map(([c, r]) => [c - steps - 1, r]), '« décaler » : la sélection est posée');
            assert.equal(new Set(moved.map(x => cr(x.lab).join(','))).size, moved.length, 'jamais deux cases au même endroit'); assert.match(await msgTxt(), /^(1 case décalée|\d+ cases décalées) vers la droite/);
            for (let k = 0; k <= steps; k++) await p.click('[data-cq3g-undo]');
            assert.deepEqual((await cur()).filter(x => x.sel).map(x => cr(x.lab)), before, '↶ : comme avant');
            // glisser : toute la sélection suit la case glissée (trois rangées plus bas, place libre)
            const top = (await cur()).filter(x => x.sel).sort((a, b) => cr(a.lab)[1] - cr(b.lab)[1] || cr(a.lab)[0] - cr(b.lab)[0])[0], [tc, tr] = cr(top.lab);
            await p.$eval(`[data-cq3g-cell="${top.i}"]`, e => e.scrollIntoView({ block: 'center' })); await p.dragAndDrop(`[data-cq3g-cell="${top.i}"]`, `[data-cq3g-slot="${tc},${tr + 3}"]`);
            assert.deepEqual((await cur()).filter(x => x.sel).map(x => cr(x.lab)), before.map(([c, r]) => [c, r + 3]), 'glissée : tout le groupe a suivi (trois rangées plus bas)');
            await p.click('[data-cq3g-undo]'); assert.deepEqual((await cur()).filter(x => x.sel).map(x => cr(x.lab)), before);
            // Maj-clic : deux départements ; Esc ; rectangle à la souris
            const d19 = await byCode('19'), d23 = await byCode('23');
            await p.click(`[data-cq3g-cell="${d19.i}"]`); await p.click(`[data-cq3g-cell="${d23.i}"]`, { modifiers: ['Shift'] });
            assert.deepEqual((await cur()).filter(x => x.sel).map(x => x.code).sort(), ['19', '23']); assert.match(await p.$eval('[data-cq3g-count]', e => e.textContent), /2 cases choisies/);
            const slot0 = await p.$('[data-cq3g-slot="0,0"]'), b0 = await slot0.boundingBox(), t29 = await (await p.$(`[data-cq3g-cell="${(await byCode('29')).i}"]`)).boundingBox();
            await p.mouse.move(b0.x + 3, b0.y + 3); await p.mouse.down(); await p.mouse.move(t29.x + 10, t29.y + 10, { steps: 6 }); await p.mouse.up();
            const boxed = (await cur()).filter(x => x.sel).map(x => x.code); assert.ok(boxed.includes('29') && boxed.includes('22') && !boxed.includes('19') && !boxed.includes('23'), 'rectangle : les cases entourées (' + boxed.join(' ') + ')');
            if (SHOT) await shot(p, 'apres-selection-rectangle-1440');
            await p.click('[data-cq3g-unsel]');
        });

        await t('navigateur : séparation choisie (fond par groupe), enregistrée, appliquée dans l’aperçu ; la personne née en Guadeloupe dans la case 971 ; le Studio d’animation dessine pareil', async () => {
            await p.selectOption('[data-cq3g-sep]', 'fill'); await p.click('[data-cq3g-undo]'); assert.equal(await p.$eval('[data-cq3g-sep]', s => s.value), 'line', '↶ sur la séparation');
            await p.selectOption('[data-cq3g-sep]', 'fill');
            await p.click('[data-cq3g-save]');
            const G = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids.find(g => g.name === 'France, outre-mer et Belgique'));
            assert.equal(G.sep.mode, 'fill'); assert.deepEqual(G.groups.map(g => g.name), ['France', 'Belgique']); assert.ok(G.cells.some(c => c.code === '971' && c.ref?.id === '971' && c.ref.base === 'fr-departements'));
            assert.equal(G.cells.filter(c => c.grp === G.groups[1].id).length, 11);
            if (SHOT) { await p.$eval('dialog.cq3g-dlg', d => { d.scrollTop = 0; }); await shot(p, 'apres-editeur-1440'); await p.$eval('dialog.cq3g-dlg', d => { d.scrollTop = d.scrollHeight; }); await shot(p, 'apres-editeur-1440-bas'); }
            await p.click('[data-cq3g-use]'); await p.waitForSelector('dialog.cq3g-dlg', { state: 'detached' });
            await p.waitForFunction(() => { const h = document.querySelector('[data-dg-preview]')?.innerHTML || ''; return /data-cq3-sep="fill"/.test(h) && /cq3-grpbg/.test(h); }, null, { timeout: 15000 });
            const h = await p.$eval('[data-dg-preview]', e => e.innerHTML);
            assert.equal(Number(h.match(/data-cq3-tile="971" data-n="(\d+)"/)[1]), 2, 'Rose VALOMBRE et Jean LACOMBE, nés à Pointe-à-Pitre : comptés dans la case 971');
            assert.ok(Number(h.match(/data-cq3-tile="BRU" data-n="(\d+)"/)?.[1]) >= 1, 'Paul DURAND, né à Bruxelles : dans sa province');
            assert.ok(Number(h.match(/data-cq3-tile="19" data-n="(\d+)"/)[1]) >= 2, 'Tulle et Naves : en Corrèze');
            assert.match(h, /class="cq3-grpkey"[^]*France[^]*Belgique/);
            if (SHOT) { await p.$eval('[data-dg-preview]', e => e.scrollIntoView()); await shot(p, 'apres-apercu-fond-par-groupe-1440'); }
            const anim = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, g = JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids[0];
                const s0 = R.KINDS.tilegrid.sample(), spec = await R.KINDS.tilegrid.resolve({ kind: 'tilegrid', ...s0, o: { ...s0.o, grid: 'my:' + g.id } });
                const ar = window.LCNDA_EXT.animRender; if (!ar?.diagramSvgAt) return R.svg(spec, 640);
                const out = await ar.diagramSvgAt({ type: 'diagram', spec, dur: 4 }, 640, 360, .5, 1); return out?.svg || ''; });
            assert.match(anim, /data-cq3-sep="fill"/, 'le dessin du Studio d’animation a la même séparation'); assert.match(anim, /<g class="cq3-tile"[^>]*><rect /);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
        });

        await t('navigateur : 390 px — sans débordement, « Mode sélection » au doigt (deux touches = deux cases), déplacées ensemble', async () => {
            const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, hasTouch: true, isMobile: true });
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            const q = await open(c2, errors);
            await q.evaluate(() => window.LCNDA_EXT.diagramCartesPlus3.openGridEditor({})); await q.waitForSelector('dialog.cq3g-dlg[open]');
            await q.selectOption('[data-cq3g-from]', 'reg'); await q.click('[data-cq3g-copy]'); await q.waitForFunction(() => document.querySelectorAll('[data-cq3g-cell]').length === 18);
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté'); assert.ok(await q.$eval('dialog.cq3g-dlg', d => d.scrollWidth <= d.clientWidth + 1));
            await q.tap('[data-cq3g-selmode]'); assert.equal(await q.$eval('[data-cq3g-selmode]', b => b.getAttribute('aria-pressed')), 'true');
            const ids = await q.$$eval('[data-cq3g-cell]', l => l.filter(b => /GUA|MTQ/.test(b.textContent)).map(b => b.dataset.cq3gCell));
            for (const i of ids) await q.tap(`[data-cq3g-cell="${i}"]`);
            assert.equal(await q.$$eval('[data-cq3g-cell].is-sel', l => l.length), 2, 'deux touches : deux cases');
            const pos = () => q.$$eval('[data-cq3g-cell].is-sel', l => l.map(b => b.getAttribute('aria-label').match(/colonne \d+, ligne \d+/)[0]));
            const p0 = await pos(); await q.focus(`[data-cq3g-cell="${ids[0]}"]`); await q.keyboard.press('ArrowDown'); assert.notDeepEqual(await pos(), p0, 'déplacées ensemble');
            assert.equal((await pos()).length, 2);
            await q.selectOption('[data-cq3g-sep]', 'outline');
            if (SHOT) { await shot(q, 'apres-editeur-390'); await q.$eval('dialog.cq3g-dlg', d => { d.scrollTop = d.scrollHeight; }); await shot(q, 'apres-editeur-390-bas'); }
            assert.ok(await q.$eval('dialog.cq3g-dlg', d => d.scrollWidth <= d.clientWidth + 1), 'en bas aussi');
            await c2.close();
        });
        await t('navigateur : ✎ renommer une grille enregistrée — le nom suit dans « Mes grilles » en tapant, enregistré en quittant le champ ; vide = l’ancien nom revient', async () => {
            await p.evaluate(() => window.LCNDA_EXT.diagramCartesPlus3.openGridEditor({})); await p.waitForSelector('dialog.cq3g-dlg[open]');
            const id = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids[0].id);
            await p.selectOption('[data-cq3g-pick]', id); await p.waitForTimeout(100);
            await p.fill('[data-cq3g-name]', 'Grille MAZAUD et VALOMBRE');
            assert.equal((await p.$eval('[data-cq3g-pick]', s => s.selectedOptions[0].textContent)).trim(), 'Grille MAZAUD et VALOMBRE', 'la liste suit en tapant');
            await p.press('[data-cq3g-name]', 'Tab');
            await p.waitForFunction(id => JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids.find(g => g.id === id)?.name === 'Grille MAZAUD et VALOMBRE', id, { timeout: 5000 });
            await p.fill('[data-cq3g-name]', '   '); await p.press('[data-cq3g-name]', 'Tab');
            assert.equal(await p.$eval('[data-cq3g-name]', i => i.value), 'Grille MAZAUD et VALOMBRE', 'un nom vide : l’ancien revient');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
        });
        await t('navigateur : aucune erreur JavaScript', () => assert.deepEqual(errors, []));
        await ctx.close();
    } finally { await browser.close(); }
}

(async () => {
    await sandbox();
    if (!process.env.GRILLES_SANDBOX_ONLY) try { await serverPart(); } catch (e) { failed++; console.error('✗ serveur / navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 🔲 Édition des grilles : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
