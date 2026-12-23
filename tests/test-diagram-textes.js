#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔤 Les textes autour du dessin d'un diagramme (o.tx : heritage-diagrams-render.js, footOf / footSvg ; panneau : heritage-diagram-textes.js).
 *     node tests/test-diagram-textes.js        (captures : SHOT=dossier, deviceScaleFactor 2)
 *  1. Bac à sable (sans navigateur), carte en grille à deux groupes (fond par groupe) :
 *     la légende des groupes, la note, la source posées par le rendu commun, dans cet ordre, sous le dessin ; chacune se cache,
 *     change de texte (note ; source par o.source), de taille, de couleur, de police (liste commune, app-fonts.js), de graisse,
 *     d'alignement ; la taille des carrés de couleur (groupes, légende) ; la place (au-dessus, à droite) et l'espacement ;
 *     la légende des couleurs aussi (taille, carrés, cachée) ; une autre sorte (colonnes) prend une note et une source à soi.
 *  2. Navigateur (serveur PHP, base fictive MAZAUD, LACOMBE, DURAND, VALOMBRE) : ⚙️ Personnaliser → 🔤 Textes autour du dessin :
 *     note réécrite, taille, police « Très lisible », source cachée → l'aperçu suit ; ↶ Annuler ; enregistré avec le diagramme ;
 *     le SVG du diagramme enregistré (export) identique ; la police embarquée mise dans le fichier exporté ; le Studio
 *     d'animation reprend ces réglages ; 390 px sans débordement.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOT = process.env.SHOT || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ═════ 1. Bac à sable ═════ */
const readFile = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
    fetch: async url => { const b = readFile(url); return {ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
const STORE = new Map(); sb.localStorage = {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)};
vm.createContext(sb);
for (const f of ['app-fonts.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus3.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P3 = ext.diagramCartesPlus3, F = sb.window.LCNDA_FONTS;
const GRID = P3.cleanGrid({id: 'tx1', name: 'Deux pays', shape: 'square', sep: {mode: 'fill'}, groups: [{id: 'fr', name: 'Départements de France (96)', color: '#2563c9'}, {id: 'be', name: 'Provinces de Belgique', color: '#d9480f'}],
    cells: [{code: 'A', c: 0, r: 0, grp: 'fr', ref: {t: 'zone', base: 'monde-50m', id: 'FR'}}, {code: 'B', c: 1, r: 0, grp: 'be', ref: {t: 'zone', base: 'monde-50m', id: 'BE'}},
        {code: 'C', c: 0, r: 1, grp: 'fr', ref: {t: 'zone', base: 'monde-50m', id: 'ES'}}, {code: 'D', c: 1, r: 1, grp: 'be', ref: {t: 'zone', base: 'monde-50m', id: 'NL'}}]});
P3.writeGrids([GRID]);
const rows = [{label: 'Paris 48.86, 2.35', date: '1880', what: 'n', pid: 1, name: 'Pierre MAZAUD'}, {label: 'Bruxelles 50.85, 4.35', date: '1885', what: 'n', pid: 2, name: 'Marie LACOMBE'}];
const draw = async (o = {}, W = 900) => { const s = await R.KINDS.tilegrid.resolve({kind: 'tilegrid', o: {grid: 'my:tx1', title: 'Les DURAND', ...JSON.parse(JSON.stringify(o))}, rows: JSON.parse(JSON.stringify(rows))}); const svg = R.svg(s, W); assert.doesNotMatch(svg, /Chargement/); return svg; };
const grp = svg => svg.match(/<g class="cq3-grpkey">(.*?)<\/g>/)?.[1] || '';
const note = svg => svg.match(/<g class="dg-fnote">(.*?)<\/g>/)?.[1] || '';
const srcG = svg => svg.match(/<g class="dg-src">(.*?)<\/g>/)?.[1] || '';
const fsz = s => Number(s.match(/font-size="([\d.]+)"/)?.[1]);
const ys = s => [...s.matchAll(/<text[^>]* y="([\d.]+)"/g)].map(m => Number(m[1]));
const sandbox = async () => {
    await t('bac à sable : légende des groupes, note, source — posées par le rendu commun, dans l’ordre, sous le dessin', async () => {
        const svg = await draw();
        assert.match(grp(svg), /Départements de France \(96\)[^]*Provinces de Belgique/); assert.match(note(svg), /Un carré par zone/); assert.match(srcG(svg), /Source : ta généalogie \(LCNDA\)/);
        assert.ok(svg.indexOf('cq3-grpkey') < svg.indexOf('dg-fnote') && svg.indexOf('dg-fnote') < svg.indexOf('dg-src'), 'groupes, note, source');
        const gridY = Number(svg.match(/<g transform="translate\([\d.]+ ([\d.]+)\)"><g data-c2-total/)[1]);
        assert.ok(Math.min(...ys(grp(svg))) > gridY + 40, 'sous la grille'); assert.ok(Math.min(...ys(note(svg))) > Math.max(...ys(grp(svg))), 'la note sous les groupes'); assert.ok(Math.min(...ys(srcG(svg))) > Math.max(...ys(note(svg))));
        assert.equal(svg.match(/Un carré par zone/g).length, 1, 'une seule fois (plus dans le corps)');
    });
    await t('bac à sable : chacun se cache, change de texte, de taille, de couleur, de police, de graisse, d’alignement', async () => {
        const a = await draw();
        const b = await draw({tx: {grp: {hide: true}, note: {text: 'Une case par zone chez les VALOMBRE'}}, source: 'Source : registres de Tulle'});
        assert.equal(grp(b), '', 'groupes cachés'); assert.match(note(b), /VALOMBRE/); assert.doesNotMatch(b, /Un carré par zone/); assert.match(srcG(b), /registres de Tulle/); assert.doesNotMatch(b, /ta généalogie \(LCNDA\)/);
        const c = await draw({tx: {note: {size: 2, color: '#ff0000', font: 'legible', weight: 700, align: 'right'}, src: {hide: true}}});
        assert.equal(fsz(note(c)), Math.round(fsz(note(a)) * 2 * 100) / 100, 'taille × 2'); assert.match(note(c), /fill="#ff0000"/); assert.match(note(c), /font-weight="700"/); assert.match(note(c), /text-anchor="end"/);
        assert.match(note(c), new RegExp(`font-family="${F.stack('legible').replace(/"/g, '&quot;').replace(/[()]/g, '\\$&')}"`), 'la police de la liste commune');
        assert.equal(srcG(c), '', 'source cachée'); assert.doesNotMatch(c, /class="dg-src"/);
        const d = await draw({tx: {grp: {sw: 2, size: 1.5}}});
        const sq = s => Number(s.match(/<rect [^>]*?\swidth="([\d.]+)"/)[1]); assert.ok(Math.abs(sq(grp(d)) - sq(grp(a)) * 3) < .2, `carrés : × 1,5 (taille) × 2 (carrés) : ${sq(grp(a))} → ${sq(grp(d))}`);
    });
    await t('bac à sable : place (au-dessus, à droite) et espacement ; légende des couleurs (taille, carrés, cachée)', async () => {
        const a = await draw(), up = await draw({tx: {pos: 'above'}}), right = await draw({tx: {pos: 'right'}});
        const gy = s => Number(s.match(/<g transform="translate\(([\d.]+) ([\d.]+)\)"><g data-c2-total/).slice(1, 3)[1]), gx = s => Number(s.match(/<g transform="translate\(([\d.]+) ([\d.]+)\)"><g data-c2-total/)[1]);
        assert.ok(Math.max(...ys(srcG(up))) < gy(up), 'au-dessus : la source avant la grille'); assert.ok(gy(up) > gy(a));
        assert.ok(Math.min(...[...srcG(right).matchAll(/x="([\d.]+)"/g)].map(m => Number(m[1]))) > 900 * .5, 'à droite : la source dans la colonne de droite');
        const g0 = await draw({tx: {gap: 0}}), g3 = await draw({tx: {gap: 3}});
        assert.ok(Math.min(...ys(srcG(g3))) - Math.max(...ys(grp(g3))) > Math.min(...ys(srcG(g0))) - Math.max(...ys(grp(g0))) + 10, 'plus d’espace entre les textes');
        const L = s => s.match(/<g class="dg-legend">(.*?)<\/g>/)?.[1] || '';
        const l1 = await draw({__ae: 1}), l2 = await draw({__ae: 1, tx: {leg: {size: 1.5, sw: 2, color: '#00aa00'}}}), l3 = await draw({__ae: 1, tx: {leg: {hide: true}}});
        assert.ok(fsz(L(l2)) > fsz(L(l1)) * 1.4); assert.match(L(l2), /fill="#00aa00"/); assert.equal(L(l3), '', 'légende cachée');
    });
    await t('bac à sable : une autre sorte (colonnes) prend une note et une source à soi, avec le même style', async () => {
        const s = {kind: 'columns', ...R.KINDS.columns.sample()}; s.o = {...(s.o || {}), source: 'Source : état civil de Naves', tx: {note: {text: 'Les MAZAUD comptés deux fois', size: 1.5}, src: {font: 'dys'}}};
        const svg = R.svg(s); assert.match(note(svg), /Les MAZAUD comptés deux fois/); assert.match(srcG(svg), /état civil de Naves/); assert.match(srcG(svg), /OpenDyslexic/);
        assert.deepEqual(Object.keys(R.footOf(s.o, {foot: [{k: 'src', text: 'x'}, {k: 'warn', text: 'w'}]}).reduce((m, x) => ({...m, [x.k]: 1}), {})), ['warn', 'note', 'src']);
    });
    await t('bac à sable : la liste des polices est la liste commune (app-fonts.js) ; une police embarquée va dans le SVG exporté', async () => {
        assert.ok(F.LIST.length >= 17 && F.LIST.some(x => x[0] === 'legible') && F.LIST.some(x => x[0] === 'dys'));
        const svg = await F.embedSvg(await draw({tx: {note: {font: 'legible'}}}));
        assert.match(svg, /<style data-lcnda-fonts="1">@font-face\{font-family:"Atkinson Hyperlegible";[^}]*src:url\(data:/, 'la police mise dans le fichier');
        assert.equal(await F.embedSvg('<svg></svg>'), '<svg></svg>', 'rien sans police embarquée');
    });
};

/* ═════ 2. Navigateur ═════ */
const php = findPhp([devBundledPhp()]);
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dgtx-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/paths.php'; (new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Bruxelles',50.85,4.35)");
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,'deceased',?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[1,'Pierre','MAZAUD','male',1880,1],[2,'Marie','LACOMBE','female',1885,2],[3,'Jean','DURAND','male',1910,1],[4,'Rose','VALOMBRE','female',1912,2]] as [$id,$f,$l,$g,$b,$pl]) { $ins->execute([$id,$f,$l,$g,$id === 3 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,$pl]); }
echo "ok";`], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramTextes && window.LCNDA_EXT?.diagramCartesPlus3 && window.LCNDA_FONTS, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const PV = '.h-dg-dlg [data-dg-preview] svg';
    const specO = p => p.evaluate(() => document.querySelector('.h-dg-dlg')._spec().o);
    const open = async (p, name, w = 1440) => {
        await p.evaluate(([g, n]) => { const P3 = window.LCNDA_EXT.diagramCartesPlus3; P3.writeGrids([P3.cleanGrid(g)]); const host = document.createElement('div'); host.id = 'tx-host'; document.body.prepend(host);
            const K = window.LCNDA_EXT.diagramRender.KINDS.tilegrid, s0 = K.sample(); window.LCNDA_EXT.openDiagramEditor(null, {spec: {...s0, kind: 'tilegrid', o: {...(s0.o || {}), grid: 'my:tx1', title: 'Les VALOMBRE'}}, name: n, host}); }, [GRID, name]);
        await until(p, s => document.querySelector(s + ' .cq3-grpkey') && document.querySelector(s + ' .dg-fnote:not(.dg-fwarn)'), PV, 'grille dessinée, groupes et note');
        await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
        await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="dgtx"]').forEach(d => { d.open = true; })); await p.waitForSelector('[data-dgtx-pane] [data-dgtx-el="grp"]');
        void w;
    };
    const NAME = 'Grille des DURAND';
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, deviceScaleFactor: SHOT ? 2 : 1});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        const p = await ctx.newPage(); watch(p); await ready(p);
        await open(p, NAME);
        if (SHOT) { fs.mkdirSync(SHOT, {recursive: true}); await p.screenshot({path: path.join(SHOT, 'diagramme-textes-avant-1440.png')}); }
        await t('navigateur : la section 🔤 liste la légende, les groupes, la note, la source ; la liste des polices est la liste commune', async () => {
            assert.deepEqual(await p.$$eval('[data-dgtx-el]', l => l.map(x => x.dataset.dgtxEl)), ['title', 'sub', 'leg', 'grp', 'note', 'src']); // le titre et le sous-titre réglés ici aussi (⚙️ Personnaliser +)
            const n = await p.$$eval('[data-dgtx-el="note"] [data-p="font"] option:not([data-lcf-act])', o => o.map(x => x.value));
            assert.equal(await p.$$eval('[data-dgtx-el="note"] [data-p="font"] option[data-lcf-act]', o => o.length), 2, '« Autre police… » et « Polices de mon ordinateur… »');
            assert.deepEqual(n, await p.evaluate(() => window.LCNDA_FONTS.LIST.map(x => x[0])), 'les polices de la liste commune');
            assert.equal(n.length, await p.evaluate(() => window.LCNDA_EXT.tresorDesign.FONTS.length), 'autant que 🎨 Design de ce trésor');
            assert.match(await p.$eval('[data-dgtx-el="note"] [data-p="text"]', e => e.placeholder), /Un carré par zone/, 'le texte de départ en indication');
        });
        await t('navigateur : note réécrite, plus grande, « Très lisible » ; source cachée → l’aperçu suit ; ↶ Annuler', async () => {
            await p.fill('[data-dgtx-el="note"] [data-p="text"]', 'Une case par zone chez les LACOMBE'); await p.press('[data-dgtx-el="note"] [data-p="text"]', 'Tab');
            await until(p, s => /LACOMBE/.test(document.querySelector(s + ' .dg-fnote:not(.dg-fwarn)')?.textContent || ''), PV, 'note réécrite'); await p.waitForTimeout(450);
            const f0 = await p.$eval(`${PV} .dg-fnote:not(.dg-fwarn) text`, e => Number(e.getAttribute('font-size')));
            await p.$eval('[data-dgtx-el="note"] [data-p="size"]', e => { e.value = '2'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, ([s, f]) => Number(document.querySelector(s + ' .dg-fnote:not(.dg-fwarn) text')?.getAttribute('font-size')) > f * 1.9, [PV, f0], 'note × 2'); await p.waitForTimeout(450);
            await p.selectOption('[data-dgtx-el="note"] [data-p="font"]', 'legible');
            await until(p, s => /Atkinson Hyperlegible/.test(document.querySelector(s + ' .dg-fnote:not(.dg-fwarn) text')?.getAttribute('font-family') || ''), PV, 'police « Très lisible »'); await p.waitForTimeout(450);
            await p.click('[data-dgtx-el="src"] [data-p="hide"]');
            await until(p, s => !document.querySelector(s + ' .dg-src'), PV, 'source cachée'); await p.waitForTimeout(450);
            const o = await specO(p); assert.deepEqual(o.tx, {note: {text: 'Une case par zone chez les LACOMBE', size: 2, font: 'legible'}, src: {hide: true}});
            assert.ok(await p.evaluate(() => document.fonts.check('16px "Atkinson Hyperlegible"')), 'la police embarquée est chargée dans la page');
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'diagramme-textes-apres-1440.png')});
            await p.click('.h-dg-dlg [data-dg-undo]');
            await until(p, s => !!document.querySelector(s + ' .dg-src'), PV, '↶ : la source revient');
            assert.deepEqual((await specO(p)).tx, {note: {text: 'Une case par zone chez les LACOMBE', size: 2, font: 'legible'}});
            await p.click('.h-dg-dlg [data-dg-redo]'); await until(p, s => !document.querySelector(s + ' .dg-src'), PV, '↷ : cachée de nouveau');
        });
        await t('navigateur : enregistré avec le diagramme ; le SVG enregistré (export) pareil ; la police mise dans le fichier ; repris par le Studio d’animation', async () => {
            let ok = false; for (let i = 0; i < 40 && !ok; i++) { ok = await p.evaluate(n => window.LCNDA_APP.api('diagrams').then(r => (r.diagrams || []).some(d => d.name === n && d.spec?.o?.tx?.src?.hide)), NAME); if (!ok) await p.waitForTimeout(500); }
            assert.ok(ok, 'enregistré tout seul (« ✓ Enregistré »)');
            const r2 = await p.evaluate(async n => { const d = (await window.LCNDA_APP.api('diagrams')).diagrams.find(x => x.name === n && x.spec?.o?.tx?.src?.hide); d.spec = {...d.spec, kind: d.kind}; const svg = await window.LCNDA_EXT.diagramSvg(d.id);
                const emb = await window.LCNDA_FONTS.embedSvg(svg); const an = await window.LCNDA_EXT.animRender.diagramSvgAt({id: 'sx', type: 'diagram', spec: d.spec, dur: 4, minText: 0}, 640, 360, .5, 1);
                const an2 = await window.LCNDA_EXT.animRender.diagramSvgAt({id: 'sx2', type: 'diagram', spec: d.spec, dur: 4, minText: 0, els: {dgNote: {text: 'Dans la vidéo, les MAZAUD'}, dgSource: {text: 'Source : registres'}}}, 640, 360, .5, 1);
                return {tx: d.spec.o.tx, svg, emb: /@font-face\{font-family:"Atkinson Hyperlegible"[^}]*data:/.test(emb), an: an.svg, an2: an2.svg}; }, NAME);
            assert.equal(r2.tx.note.font, 'legible'); assert.match(r2.svg, /Une case par zone chez les LACOMBE/); assert.doesNotMatch(r2.svg, /class="dg-src"/);
            assert.ok(r2.emb, 'la police embarquée dans le fichier exporté');
            assert.match(r2.an, /Une case par zone chez les LACOMBE/, 'le Studio reprend la note'); assert.doesNotMatch(r2.an, /class="dg-src"/, 'et la source cachée');
            assert.match(r2.an, /@font-face\{font-family:"Atkinson Hyperlegible"/, 'la police dans l’image du Studio');
            assert.match(r2.an2, /Dans la vidéo, les MAZAUD/, 'la scène change la note à part'); assert.doesNotMatch(r2.an2, /chez les LACOMBE/);
        });
        await t('navigateur : ↺ Tout remettre comme au départ', async () => {
            await p.click('[data-dgtx-resetall]');
            await until(p, s => /Un carré par zone/.test(document.querySelector(s + ' .dg-fnote:not(.dg-fwarn)')?.textContent || '') && document.querySelector(s + ' .dg-src'), PV, 'comme au départ');
            assert.equal((await specO(p)).tx, undefined);
        });
        await t('navigateur : 390 px — la section ouverte sans défilement de côté', async () => {
            const q = await (await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: SHOT ? 2 : 1})).newPage(); watch(q); await ready(q);
            await open(q, 'Petit écran');
            await q.$eval('[data-dgtx-el="note"]', e => e.scrollIntoView());
            const m = await q.evaluate(() => ({doc: document.documentElement.scrollWidth, side: [...document.querySelectorAll('[data-dgtx-pane] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5)}));
            assert.ok(m.doc <= 390, 'page ' + m.doc); assert.deepEqual(m.side, []);
            if (SHOT) await q.screenshot({path: path.join(SHOT, 'diagramme-textes-390.png')});
            await q.close();
        });
        await t('navigateur : aucune erreur JavaScript', async () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ ${passed} essais : les textes autour du dessin se règlent.`);
    process.exit(failed ? 1 : 0);
})();
