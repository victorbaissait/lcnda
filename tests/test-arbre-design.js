'use strict';
/**
 * 🎨 Créer mon design d’arbre (assets/js/app-arbre-design.js, assets/css/arbre-design.css) :
 *     node tests/test-arbre-design.js        (TD_SHOTS=dossier pour garder des captures, TD_PORT=port, TD_TMP=dossier)
 * 1. Sans navigateur (bac à sable) : design par défaut « Comme l’application », reprise des anciens réglages (sans les effacer,
 *    sans « # 123 »), validation stricte (couleurs, textes, nombres, champs inconnus), cases échappées, règles du trait,
 *    coins en pixels (tous, coin par coin), « sans source », liens, légende, import piégé refusé, textes traduits.
 * 2. Navigateur (Playwright + PHP ; sinon partie sautée), sur un « php -S » à lui avec une base vide : l'éditeur ouvert dans l'app,
 *    trait changé, ordre du contenu, dessin « sans source », coins en pixels → clé 'genealogie-tree-design' et aperçu ;
 *    toutes les couleurs de tous les onglets passent par le sélecteur de l'app (aucun input type=color) ; enregistrer, supprimer
 *    puis ↶ Annuler ; export puis import d'un .lcnda-arbre.json (et un fichier piégé refusé) ; ↶ global ; 390 px sans débordement,
 *    thème sombre ; console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const FILE = path.join(appRoot, 'assets/js/app-arbre-design.js');
const SHOTS = process.env.TD_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const TRAP = '<img src=x onerror=alert(1)>"\'&';

/* ── 1. Bac à sable ── */
function sandbox(store = {}) {
    const ls = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {addEventListener() {}, LCNDA_EXT: {}};
    const sb = {window: win, localStorage: ls, document: {documentElement: {lang: 'fr'}}, console, Date, Intl, JSON, Math, setTimeout, clearTimeout};
    win.localStorage = ls;
    vm.createContext(sb);
    vm.runInContext(fs.readFileSync(FILE, 'utf8'), sb, {filename: 'app-arbre-design.js'});
    return {api: win.LCNDA_EXT.treeDesign, store};
}
const J = v => JSON.parse(JSON.stringify(v));
const P = {id: 123, first_name: 'Pierre', last_name: 'MAZAUD', gender: 'male', birth_date: '02/07/1901', death_date: '18/01/1975', occupation: 'Menuisier', living_status: 'deceased', marr_date: '1925'};

(async () => {
    await t('défaut « Comme l’application » : nom en gras, années, cases de 175 px, ombre, aucun numéro de fiche', () => {
        const {api} = sandbox();
        const d = api.current(); assert.equal(d.start, 'lcnda'); assert.equal(d.v, 1);
        assert.deepEqual(d.fields.filter(f => f.on).map(f => f.k), ['first', 'last', 'years']);
        const html = api.cardHtml(P, {sosa: 2});
        assert.match(html, /<strong class="td-line td-name"[^>]*>.*Pierre.*MAZAUD/); assert.match(html, /02\/07\/1901 — 18\/01\/1975/);
        assert.doesNotMatch(html, /123/);
        const st = api.cardStyle(P, {sosa: 2}); assert.match(st, /width:175px/); assert.match(st, /border:2px solid var\(--ink\)/); assert.match(st, /box-shadow:var\(--shadow-small/);
        assert.equal(d.fields.length, api.FIELD_KEYS.length); assert.ok(api.FIELD_KEYS.length >= 17);
        assert.equal(api.starts().join(','), 'blank,lcnda,parchemin,pastel,fan,nb');
    });
    await t('reprise des anciens réglages, une fois, sans les effacer (et sans « # 123 »)', () => {
        const store = {'genealogie-tree-card-fields': JSON.stringify({occupation: true, marr: true, id: true}), 'genealogie-gender-colors': JSON.stringify({male: {bg: '#ddeeff', text: '#000000'}, female: {bg: '#ffe0ee', text: '#000000'}}), 'genealogie-designs': JSON.stringify({ver: 2, a5: {v: 'medaillon', tw: 190, sosa: true}})};
        const {api} = sandbox(store);
        const d = api.current(), on = d.fields.filter(f => f.on).map(f => f.k);
        assert.ok(on.includes('job') && on.includes('marr') && on.includes('sosa'), on.join());
        assert.equal(d.box.male, '#ddeeff'); assert.equal(d.box.female, '#ffe0ee'); assert.equal(d.box.width, 190); assert.equal(d.box.shape, 'oval');
        const html = api.cardHtml(P, {sosa: 2}); assert.match(html, /Menuisier/); assert.match(html, /∞ 1925/); assert.match(html, /n° 2/); assert.doesNotMatch(html, /# ?123/);
        assert.ok(store['genealogie-tree-card-fields'] && store['genealogie-designs'] && store['genealogie-gender-colors'], 'anciens réglages gardés');
        assert.equal(store['genealogie-tree-design'], undefined, 'rien d’écrit avant une vraie modification');
    });
    await t('validation stricte : couleurs, textes, nombres, champs inconnus ou en double', () => {
        const {api} = sandbox();
        const d = api.clean({name: TRAP, link: {color: 'red;background:url(x)', width: '1e9', shape: 'zz'}, box: {male: 'javascript:1', width: -5, radiusAll: 500, rTL: 'x'}, border: {color: ''}, ns: {text: '<b>x</b>', style: '__proto__'},
            fields: [{k: 'id', on: true}, {k: 'last', on: true, color: 'url(x)', size: 9999}, {k: 'last', on: false}, {k: '__proto__'}], font: 'Comic', title: {text: 'a\u0000<script>'}, extra: {x: 1}});
        assert.doesNotMatch(d.name, /[<>]/); assert.equal(d.link.color, ''); assert.equal(d.link.width, 10); assert.equal(d.link.shape, 'elbow');
        assert.equal(d.box.male, '#ffffff'); assert.equal(d.box.width, 60); assert.equal(d.box.radiusAll, 60); assert.equal(d.box.rTL, 8);
        assert.equal(d.ns.text, 'bx/b'); assert.equal(d.ns.style, 'dashed'); assert.equal(d.font, 'app'); assert.equal(d.title.text, 'ascript'); assert.equal(d.extra, undefined);
        assert.equal(d.fields[0].k, 'last'); assert.equal(d.fields[0].color, ''); assert.equal(d.fields[0].size, 200); assert.ok(!d.fields.some(f => f.k === 'id'));
        assert.equal(new Set(d.fields.map(f => f.k)).size, d.fields.length);
    });
    await t('cases : textes piégés échappés, ordre et mise en forme, formats de date, conditions', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current(); d.fields = [{k: 'last', on: true, bold: true}, {k: 'first', on: true, inline: true, italic: true}, {k: 'birth', on: true, date: 'full', abbr: 'word'}, {k: 'job', on: true, cond: 'root'}, {k: 'sosa', on: true, abbr: 'word', cond: 'gen2'}];
        store['genealogie-tree-design'] = JSON.stringify(d);
        const evil = {...P, first_name: TRAP, last_name: TRAP, labels: [TRAP]};
        const h = api.cardHtml(evil, {sosa: 5}); assert.doesNotMatch(h, /<img/); assert.match(h, /&lt;img/);
        const h2 = api.cardHtml(P, {sosa: 2, isRoot: false});
        assert.ok(h2.indexOf('MAZAUD') < h2.indexOf('Pierre'), 'ordre'); assert.match(h2, /font-weight:700;">MAZAUD/); assert.match(h2, /font-style:italic;">Pierre/);
        assert.match(h2, /Naissance : 2 juillet 1901/); assert.doesNotMatch(h2, /Menuisier/); assert.match(h2, /Sosa 2/);
        assert.match(api.cardHtml(P, {sosa: 1}), /Menuisier/); assert.doesNotMatch(api.cardHtml(P, {sosa: 4}), /Sosa 4/);
        assert.match(api.cardHtml({first_name: 'Rose', kids: 3, src: 0, age: 77, labels: [{name: 'Corrèze'}], partners: [{first_name: 'Paul', last_name: 'DURAND'}]}, {}), /Rose/);
    });
    await t('trait : règles (sexe, génération, branche, statut, personne de départ) avec leurs couleurs ; coins en pixels', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current(); Object.assign(d.rules, {sex: true, male: '#112233', gen: true, genStep: 0.5, genColor: '#445566', status: true, deadStyle: 'dashed', deadColor: '#778899', root: true, rootWidth: 6, rootColor: '#aa0000'});
        Object.assign(d.box, {radiusExact: true, radiusAll: 14}); d.border.width = 3;
        store['genealogie-tree-design'] = JSON.stringify(d);
        const s4 = api.cardStyle(P, {sosa: 4}); assert.match(s4, /border:2px dashed #778899/); assert.match(s4, /border-radius:14px/);
        const s1 = api.cardStyle(P, {sosa: 1}); assert.match(s1, /border:6px dashed #aa0000/);
        d.rules.status = false; d.box.radiusEach = true; Object.assign(d.box, {rTL: 1, rTR: 2, rBR: 3, rBL: 4}); store['genealogie-tree-design'] = JSON.stringify(d);
        const s2 = api.cardStyle(P, {sosa: 4}); assert.match(s2, /border-radius:1px 2px 3px 4px/); assert.match(s2, /border:2px solid #/); assert.doesNotMatch(s2, /#112233/, 'génération plus pâle');
        assert.match(api.cardClass(P, {sosa: 5}), /td-br-pat/); assert.match(api.cardClass(P, {sosa: 6}), /td-br-mat/);
    });
    await t('« sans source » : 7 dessins, pastille et texte, vivants épargnés, légende ; liens', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current();
        for (const [st, re] of [['dashed', /outline:\d+px dashed/], ['outline', /outline:\d+px solid/], ['hatch', /repeating-linear-gradient/], ['color', /background-color:#/], ['fade', /opacity:0\./]]) {
            d.ns.style = st; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardStyle(P, {sosa: 2, nosource: true}), re, st); assert.match(api.cardClass(P, {sosa: 2, nosource: true}), new RegExp(`td-ns-${st}`));
            assert.doesNotMatch(api.cardStyle(P, {sosa: 2}), /outline|repeating|opacity/);
        }
        d.ns.style = 'dot'; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardHtml(P, {nosource: true}), /td-ns-badge/);
        d.ns.style = 'text'; d.ns.text = 'à sourcer'; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardHtml(P, {nosource: true}), /à sourcer/);
        d.ns.crit.livingSkip = true; store['genealogie-tree-design'] = JSON.stringify(d); assert.doesNotMatch(api.cardHtml({...P, living_status: 'living'}, {nosource: true}), /à sourcer/);
        assert.equal(api.nsStyle().style, 'text'); assert.match(api.legendHtml(), /Sans source/);
        d.link = {...d.link, shape: 'curve', dash: 'dashed', color: '#123456', bySex: true}; store['genealogie-tree-design'] = JSON.stringify(d);
        const L = api.linkStyle(); assert.equal(L.dasharray, '6 4'); assert.match(L.path(0, 0, 10, 50), /^M0 0 C/); assert.equal(L.colorFor({gender: 'female'}), d.rules.female);
        d.ns.on = false; store['genealogie-tree-design'] = JSON.stringify(d); assert.equal(api.cardClass(P, {nosource: true}).includes('td-ns'), false);
    });
    await t('import : fichier valide accepté, piégé ou étranger refusé', () => {
        const {api} = sandbox();
        const d = api.parseImport(JSON.stringify({lcnda: 'design-arbre', version: 1, design: {name: TRAP, border: {color: '#ff0000'}}}));
        assert.equal(d.border.color, '#ff0000'); assert.doesNotMatch(d.name, /[<>]/);
        assert.throws(() => api.parseImport('{"x":1}')); assert.throws(() => api.parseImport('pas du json')); assert.throws(() => api.parseImport(JSON.stringify({lcnda: 'design-arbre', version: 9, design: {}})));
        const html = api.previewHtml(d, 600); assert.match(html, /MAZAUD/); assert.doesNotMatch(html, /<img src=x/);
    });
    await t('textes traduits : chaque t(…) et N(…) existe dans en.json', () => {
        const src = fs.readFileSync(FILE, 'utf8'), en = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/en.json'), 'utf8'));
        const keys = new Set([...src.matchAll(/\b(?:t|N)\('((?:\\.|[^'\\])*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
        for (const m of src.matchAll(/word\(a, '[^']*', '([^']+)'/g)) keys.add(m[1]);
        const miss = [...keys].filter(k => !(k in en)); assert.deepEqual(miss, []);
        assert.ok(keys.size > 200);
    });

    /* ── 2. Navigateur ── */
    let chromium = null;
    for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    if (!chromium || !php) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    const tmpRoot = process.env.TD_TMP || os.tmpdir(); fs.mkdirSync(tmpRoot, {recursive: true});
    const tmp = fs.mkdtempSync(path.join(tmpRoot, 'lcnda-td-'));
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const init = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(tmp)});
    if (init.status !== 0) { console.error(init.stderr || init.stdout); process.exit(1); }
    const port = Number(process.env.TD_PORT) || await freePort();
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(tmp), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesign && window.LCNDA_UI?.colorField && window.LCNDA_UI?.presetsFrame, null, {timeout: 30000}); await p.waitForTimeout(300); };
    const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tree-design') || 'null'));
    const open = async (p, tab = 'layout') => { await p.evaluate(tab => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({tab, name: 'Jeanne MAZAUD'}); }, tab); await p.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); };
    const tab = async (p, k) => { await p.click(`.td-editor [data-td-tab="${k}"]`); await p.waitForTimeout(60); };
    const setRange = (p, k, v) => p.evaluate(([k, v]) => { const r = document.querySelector(`.td-editor input[data-k="${k}"]`); r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, [k, v]).then(() => p.waitForTimeout(80));
    const toggle = async (p, k, on = true) => { const c = await p.$eval(`.td-editor input[data-k="${k}"]`, i => i.checked); if (c !== on) await p.click(`.td-editor label.ui-toggle:has(input[data-k="${k}"])`); await p.waitForTimeout(40); };
    const firstCardStyle = async p => { await p.waitForTimeout(80); return p.$eval('.td-editor .td-preview .td-card', c => c.getAttribute('style')); };
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const importVia = async (p, file, ok = true) => {
        await p.click('.td-editor [data-td-import]'); await p.waitForSelector('dialog.k-import[open]');
        await p.setInputFiles('dialog.k-import input[type=file]', file); await p.waitForSelector('dialog.k-import [data-k-go]:not([hidden])');
        if (ok) { await p.click('dialog.k-import [data-k-go]'); } else { assert.ok(await p.$eval('dialog.k-import [data-k-go]', b => b.disabled), 'import refusé'); await p.click('dialog.k-import .modal-actions [data-k-x]'); }
        await p.waitForSelector('dialog.k-import', {state: 'detached'}); await p.waitForTimeout(150);
    };
    try {
        const ctx = await browser.newContext({viewport: {width: 1360, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await open(p, 'boxes');
        await t('l’éditeur s’ouvre dans l’app : 7 onglets, 6 départs, aperçu de l’arbre fictif, « 💾 Réglages enregistrés »', async () => {
            assert.equal(await p.$$eval('.td-editor [data-td-tab]', b => b.length), 7);
            assert.equal(await p.$$eval('.td-editor [data-td-start]', b => b.length), 6);
            assert.equal(await p.$$eval('.td-editor .td-preview .td-card', b => b.length), 7);
            assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /Jeanne.*MAZAUD/);
            assert.match(await p.$eval('.td-editor .ui-presets-head', e => e.textContent), /💾 Réglages enregistrés/);
            assert.doesNotMatch(await p.$eval('.td-editor', e => e.textContent), /#\s?\d+|Personne #/);
        });
        await t('trait des cases : épaisseur, style, coins en pixels (tous puis coin par coin) → clé enregistrée et aperçu', async () => {
            await setRange(p, 'border.width', 5);
            await p.selectOption('.td-editor select[data-k="border.style"]', 'dashed');
            let s = await stored(p); assert.equal(s.border.width, 5); assert.equal(s.border.style, 'dashed');
            assert.match(await firstCardStyle(p), /border:5px dashed/);
            await toggle(p, 'box.radiusExact'); await setRange(p, 'box.radiusAll', 22);
            s = await stored(p); assert.equal(s.box.radiusExact, true); assert.equal(s.box.radiusAll, 22);
            assert.equal(await p.$eval('.td-editor .td-preview .td-card', c => getComputedStyle(c).borderTopLeftRadius), '22px');
            await toggle(p, 'box.radiusEach'); for (const [k, v] of [['box.rTL', 0], ['box.rTR', 30], ['box.rBR', 5], ['box.rBL', 60]]) await setRange(p, k, v);
            assert.equal(await p.$eval('.td-editor .td-preview .td-card', c => { const cs = getComputedStyle(c); return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].join(' '); }), '0px 30px 5px 60px');
            s = await stored(p); assert.deepEqual([s.box.rTL, s.box.rTR, s.box.rBR, s.box.rBL], [0, 30, 5, 60]);
            assert.equal(await p.$$eval('.td-editor [data-k="box.rTL"]', x => x.length), 1);
            assert.ok(await p.$('.td-editor .ui-range:has(input[data-k="box.rTL"]) .ui-num-input'), 'nombre en px à côté du curseur');
        });
        await t('ordre du contenu (↓ puis ⚙ gras) → clé et aperçu', async () => {
            await tab(p, 'content');
            // ↑ ↓ (cachés à la souris quand on peut glisser ⠿, comme partout dans l'app) : le clic du clavier ou du doigt
            await p.$eval('.td-editor [data-td-fields] li[data-f="first"] [data-fmv="1"]', b => b.click()); await p.waitForTimeout(80);
            let s = await stored(p); assert.equal(s.fields[0].k, 'last'); assert.equal(s.fields[1].k, 'first');
            const txt = await p.$eval('.td-editor .td-preview .td-card .td-line', e => e.textContent); assert.match(txt, /^MAZAUD/);
            await p.click('.td-editor [data-fopen="years"]');
            await p.selectOption('.td-editor select[data-fs="date"]', 'year'); await p.waitForTimeout(100);
            s = await stored(p); assert.equal(s.fields.find(f => f.k === 'years').date, 'year');
            assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /1932–2019/);
            await p.click('.td-editor [data-td-fields] li[data-f="job"] input[data-fon]'); await p.waitForTimeout(80);
            // glisser ⠿ : « Métier » tout en haut
            await p.click('.td-editor [data-fopen="years"]'); await p.waitForTimeout(60);
            await p.evaluate(() => { const L = f => document.querySelector(`.td-editor [data-td-fields] li[data-f="${f}"]`), dt = new DataTransfer(), ev = (el, type) => el.dispatchEvent(new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: dt}));
                ev(L('job'), 'dragstart'); ev(L('last'), 'dragover'); ev(L('last'), 'drop'); ev(L('job') || L('last'), 'dragend'); });
            await p.waitForTimeout(120); s = await stored(p); assert.equal(s.fields[0].k, 'job', s.fields.slice(0, 4).map(f => f.k).join());
            assert.match(await p.$eval('.td-editor .td-preview .td-card .td-line', e => e.textContent), /Institutrice/);
            s = await stored(p); assert.ok(s.fields.find(f => f.k === 'job').on); assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /Institutrice/);
        });
        await t('dessin « sans source » : hachures puis pastille → clé et aperçu (Rose DURAND, Antoine LACOMBE)', async () => {
            await tab(p, 'ns');
            await p.click('.td-editor [data-td-ns="hatch"]'); await p.waitForTimeout(100);
            assert.equal((await stored(p)).ns.style, 'hatch');
            assert.deepEqual(await p.$$eval('.td-editor .td-preview .td-ns-hatch', b => b.map(x => x.title)), ['Rose DURAND', 'Antoine LACOMBE']);
            assert.match(await p.$eval('.td-editor .td-preview .td-ns-hatch', c => c.getAttribute('style')), /repeating-linear-gradient/);
            await p.click('.td-editor [data-td-ns="dot"]'); await p.waitForTimeout(100);
            assert.equal(await p.$$eval('.td-editor .td-preview .td-ns-badge', b => b.length), 2);
        });
        await t('↶ global : revient en arrière (pastille → hachures)', async () => {
            await p.click('.td-editor [data-td-undo]');
            assert.equal((await stored(p)).ns.style, 'hatch');
            await p.click('.td-editor [data-td-ns="dot"]');
        });
        await t('toutes les couleurs, dans tous les onglets, passent par le sélecteur de l’app (jamais input type=color)', async () => {
            // tout ce qui a une couleur est allumé, pour que chaque champ soit visible
            await p.evaluate(() => { const d = window.LCNDA_EXT.treeDesign.current(); Object.assign(d.rules, {sex: true, gen: true, branch: true, status: true, root: true}); d.box.fill = 'sex'; d.title.on = true; d.legend = true; d.bg.kind = 'grad'; d.link.bySex = false; d.ns.style = 'dashed'; localStorage.setItem('genealogie-tree-design', JSON.stringify(d)); });
            await open(p, 'layout');
            const want = {links: ['link.color'], boxes: ['box.male', 'box.female', 'box.other', 'box.text', 'border.color', 'rules.male', 'rules.female', 'rules.genColor', 'rules.pat', 'rules.mat', 'rules.deadColor', 'rules.checkColor', 'rules.rootColor'],
                ns: ['ns.color'], bg: ['bg.c1', 'bg.c2', 'title.color', 'title.legendColor']};
            let total = 0;
            for (const k of ['layout', 'links', 'boxes', 'content', 'ns', 'bg', 'font']) {
                await tab(p, k);
                if (k === 'content') { for (const f of ['first', 'last', 'years']) await p.click(`.td-editor [data-fopen="${f}"]`); }
                const info = await p.evaluate(() => ({native: document.querySelectorAll('.td-editor input[type=color]').length, keys: [...document.querySelectorAll('.td-editor .ui-color[data-td-color]')].map(w => w.dataset.tdColor),
                    bare: [...document.querySelectorAll('.td-editor [data-k], .td-editor [data-fs="color"]')].filter(i => /color|male|female|other|text|pat|mat|c1|c2/i.test(i.dataset.k || i.dataset.fs) && i.type !== 'checkbox' && i.tagName === 'INPUT' && i.type !== 'range' && !i.closest('.ui-color') && !['ns.text', 'title.text'].includes(i.dataset.k)).length}));
                assert.equal(info.native, 0, `${k} : input type=color`); assert.equal(info.bare, 0, `${k} : couleur sans sélecteur`);
                for (const w of want[k] || []) assert.ok(info.keys.includes(w), `${k} : ${w} (${info.keys.join(', ')})`);
                if (k === 'content') assert.equal(info.keys.filter(x => x.startsWith('fields.')).length, 3);
                const n = await p.$$eval('.td-editor .ui-color[data-td-color] .ui-color-btn', b => b.length);
                for (let i = 0; i < n; i++) {
                    await p.$$eval('.td-editor .ui-color[data-td-color] .ui-color-btn', (b, i) => b[i].click(), i);
                    await p.waitForSelector('.ui-colorbox', {state: 'visible', timeout: 3000});
                    await p.keyboard.press('Escape'); await p.waitForTimeout(40);
                    if (!await p.$('.td-editor[open]')) await open(p, k);
                    total++;
                }
            }
            assert.ok(total >= 21, `${total} couleurs`);
            // une couleur choisie dans le sélecteur de l'app arrive dans la clé et l'aperçu
            await tab(p, 'boxes');
            await p.click('.td-editor .ui-color[data-td-color="border.color"] .ui-color-btn');
            await p.click('.ui-colorbox .ui-sw-btn[data-c]:not([data-c=""])');
            await p.waitForTimeout(80);
            const c = (await stored(p)).border.color; assert.match(c, /^#[0-9a-f]{6}$/);
            if (await p.$('.ui-colorbox')) await p.keyboard.press('Escape');
        });
        await t('enregistrer sous un nom, supprimer puis ↶ Annuler ; renommer', async () => {
            if (!await p.$('.td-editor[open]')) await open(p, 'layout');
            await p.fill('.td-editor [data-td-name]', 'Arbre du salon MAZAUD');
            await p.click('.td-editor [data-td-save]');
            const list = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs') || '{}')).map(x => x.name));
            assert.deepEqual(await list(), ['Arbre du salon MAZAUD']);
            assert.match(await p.$eval('.td-editor [data-td-dirty]', e => e.textContent), /enregistré sous ce nom/);
            await p.click('.td-editor [data-td-dup]'); assert.equal((await list()).length, 2);
            const head = await p.$('.td-editor .ui-presets-head'); if (await head.getAttribute('aria-expanded') !== 'true') await head.click();
            assert.equal(await p.$$eval('.td-editor .ui-presets-list li', l => l.length), 2);
            await p.click('.td-editor .ui-presets-list li:first-child [data-ps-more]');
            await p.click('.ui-pop button:has-text("Supprimer"), [role=menu] button:has-text("Supprimer")');
            assert.equal((await list()).length, 1);
            await p.click('.toast button:has-text("Annuler"), .toast-layer button:has-text("Annuler"), button:has-text("↶ Annuler") >> nth=-1');
            await p.waitForTimeout(150);
            assert.equal((await list()).length, 2, 'remis par ↶ Annuler');
        });
        await t('export puis import d’un .lcnda-arbre.json ; fichier piégé refusé', async () => {
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.td-editor [data-td-export]')]);
            assert.match(dl.suggestedFilename(), /\.lcnda-arbre\.json$/);
            const file = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(file);
            const j = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(j.lcnda, 'design-arbre'); assert.equal(j.design.ns.style, (await stored(p)).ns.style);
            j.design.name = 'Pour la cousinade VALOMBRE'; j.design.border.color = '#00aa00'; j.design.rules = {}; fs.writeFileSync(file, JSON.stringify(j));
            await importVia(p, file);
            const s = await stored(p); assert.equal(s.name, 'Pour la cousinade VALOMBRE'); assert.equal(s.border.color, '#00aa00');
            assert.match(await firstCardStyle(p), /#00aa00/);
            assert.equal(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs'))).some(x => x.name === 'Pour la cousinade VALOMBRE')), true, 'gardé dans Mes designs');
            const bad = path.join(tmp, 'piege.lcnda-arbre.json'); fs.writeFileSync(bad, JSON.stringify({lcnda: 'design-arbre', version: 1, design: {name: TRAP, border: {color: 'red;x:url(y)'}, title: {on: true, text: TRAP}}}));
            await importVia(p, bad);
            const s2 = await stored(p); assert.doesNotMatch(JSON.stringify(s2), /<img|url\(y\)/); assert.equal(await p.$$eval('.td-editor img[src="x"], img[src="x"]', x => x.length), 0);
            const other = path.join(tmp, 'autre.json'); fs.writeFileSync(other, '{"lcnda":"autre"}');
            await importVia(p, other, false);
            assert.equal((await stored(p)).name, s2.name, 'fichier étranger : rien ne change');
        });
        await t('« ↺ Comme au départ », départs et thèmes, onChange et applyTo', async () => {
            const n = await p.evaluate(() => { window.__tdN = 0; window.LCNDA_EXT.treeDesign.onChange(() => { window.__tdN++; }); return 0; });
            await p.click('.td-editor [data-td-start="parchemin"]'); let s = await stored(p); assert.equal(s.start, 'parchemin'); assert.equal(s.border.style, 'double');
            await tab(p, 'font'); await p.click('.td-editor [data-td-theme="nuit"]'); s = await stored(p); assert.equal(s.theme, 'nuit');
            await p.click('.td-editor [data-td-reset]'); s = await stored(p); assert.equal(s.theme, ''); assert.equal(s.start, 'parchemin');
            assert.ok(await p.evaluate(() => window.__tdN) >= 3 + n);
            const cls = await p.evaluate(() => { const el = document.createElement('div'); window.LCNDA_EXT.treeDesign.applyTo(el); return el.className + '|' + el.style.getPropertyValue('--td-link-w'); });
            assert.match(cls, /td-on td-l-curve/); assert.match(cls, /\|2px/);
            await shot(p, 'td-1360');
        });
        await t('390 px, thème sombre : rien ne dépasse, dans chaque onglet', async () => {
            const m = await ctx.newPage(); watch(m); await m.setViewportSize({width: 390, height: 844}); await ready(m);
            await m.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await open(m, 'layout');
            for (const k of ['layout', 'links', 'boxes', 'content', 'ns', 'bg', 'font']) {
                await tab(m, k);
                if (k === 'content') await m.click('.td-editor [data-fopen="last"]');
                if (k === 'boxes') { await toggle(m, 'box.radiusExact'); await toggle(m, 'box.radiusEach'); }
                const over = await m.evaluate(() => { const vw = document.documentElement.clientWidth, bad = [];
                    document.querySelectorAll('.td-editor *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1) && !e.closest('.td-pv-canvas')) bad.push(`${e.tagName}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`); });
                    return {bad: bad.slice(0, 5), sw: document.documentElement.scrollWidth, vw}; });
                assert.deepEqual(over.bad, [], k); assert.ok(over.sw <= over.vw + 1, `${k} : défilement horizontal`);
            }
            const fit = await m.$eval('.td-editor .td-preview', e => e.scrollWidth <= e.clientWidth + 1); assert.ok(fit, 'aperçu à la largeur');
            await shot(m, 'td-390-sombre'); await m.close();
        });
        await t('console propre', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    process.exit(failed ? 1 : 0);
})();
