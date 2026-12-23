'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔒 Audit des diagrammes, animations et liens récents (côté page) : chaque attaque trouvée ou essayée, gardée en essai.
 *   node tests/test-audit-diagrammes-recents.js
 *  1. Bac à sable (vm, tous les fichiers des diagrammes déclarés dans index.php) :
 *     - chaque sorte de diagramme (dont les 30 du lot 18, les cartes 10 / 11, « Le plus proche de… », le voyage, le tableau) dessinée
 *       avec des textes piégés partout (<img onerror>, "><svg onload>, javascript:, ${…}, {{…}}) : aucune balise ni attribut qui
 *       s'exécute, ni dans le dessin ni dans le <title>/<desc> de ♿ la phrase ;
 *     - des couleurs piégées dans les lignes (color, fill, icon, url…) : rien ne sort de l'attribut ;
 *     - l'onglet « </> Code » : tous les réglages à des valeurs absurdes (objet, liste, 1e12, texte piégé, __proto__) → ni plantage,
 *       ni balise ; __proto__ ignoré (pas de pollution) ; le code est lu comme des données (JSON.parse, jamais eval) ;
 *     - 📖 récit : ext.storyKit.clean retire <svg/onload>, iframe srcdoc, object data, @import ; pageHtml revérifie les couleurs.
 *  2. Navigateur (Playwright ; sinon sauté), base d'essai piégée (noms et lieux avec des balises, un vivant, une fiche
 *     confidentielle), 390 px sombre :
 *     - des valeurs corrompues dans les clés genealogie-* (« null », « { », nombre, liste…) : l'app démarre quand même ;
 *     - ouvrir / fermer 8 fois une carte des diagrammes : les écoutes du document ne s'empilent pas (Échap des Calques) ;
 *     - sortes récentes « Depuis l'app » puis « </> Code » piégé : rien ne s'exécute ; en consultation, ni vivant ni confidentiel ;
 *     - 📖 récit piégé (étapes, couleurs CSS, place) : rien ne s'exécute, la page HTML exportée n'a ni script ni CSS brut ;
 *     - ♿ « ma phrase » piégée : écrite comme du texte ; aucune erreur JavaScript, aucune boîte confirm / prompt / alert.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const X1 = '<img src=x onerror="window.__xss=(window.__xss||0)+1">', X2 = '"><svg onload="window.__xss=(window.__xss||0)+1">', X3 = '${7*7}{{7*7}}', XJ = 'javascript:alert(1)';
const SECRET = /VIVANTSECRET|CONFSECRET|VIVPLACE/;

/* ═════ 1. Bac à sable ═════ */
const idx = src('index.php');
const files = ['app-i18n.js', ...[...idx.matchAll(/assets\/js\/(heritage-diagram[^"?]*\.js)/g)].map(m => m[1])];
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const el = () => ({style: {}, dataset: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild() {}, append() {}, prepend() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }});
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, performance, Intl, Math, JSON, TextDecoder, TextEncoder, Blob, URL, MutationObserver: class { observe() {} disconnect() {} }, CSS: {escape: s => s},
    fetch: () => new Promise(() => {}), localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, matchMedia: () => ({matches: false, addEventListener() {}}),
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: () => Promise.resolve({})};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {}; sb.window.matchMedia = sb.matchMedia;
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, D = ext.diagramDescribe, CT = ext.diagramCodeTab, SK = ext.storyKit;

/** une balise ou un attribut qui s'exécute (ou charge ailleurs) dans un dessin SVG/HTML : '' si rien */
function scan(out) {
    const re = /<([a-zA-Z][\w:.-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g; let m;
    while ((m = re.exec(out))) {
        const tag = m[1].toLowerCase();
        if (/^(img|script|iframe|foreignobject|object|embed|meta|link|base)$/.test(tag)) return 'balise ' + m[0].slice(0, 140);
        const ar = /[\s/]([^\s=>/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g; let a;
        while ((a = ar.exec(m[2]))) { const nm = a[1].toLowerCase(), v = (a[2] || '').replace(/^["']|["']$/g, '');
            if (/^on/.test(nm)) return 'attribut ' + m[0].slice(0, 140);
            if (/href$|^src$/.test(nm) && /^\s*(javascript|vbscript):/i.test(v)) return 'lien ' + m[0].slice(0, 140); }
    }
    return /<svg\/on/i.test(out) ? 'svg/on' : '';
}
const RECENT = ['seekmap', 'gravitymap', 'basinmap', 'timecarto', 'sidesdiff', 'outliermap', 'viewshed', 'dnaorigin', 'spreadanim', 'splitlines', 'alphamap', 'shiftmap', 'nearestmap', 'voyagemap',
    'l18cosmic', 'l18joys', 'l18orphans', 'l18rank', 'l18cohort', 'l18wnames', 'l18inst', 'l18quals', 'l18portrait', 'l18thread', 'givencount', 'actlang', 'galton', 'benford', 'odometer', 'ruralflow',
    'cousinnear', 'elasticage', 'hats', 'worktime', 'srcshelf', 'webofall', 'ancstreet', 'sunflower', 'chernoff', 'banquet', 'photopalette', 'likert', 'radialtree', 'bubblematrix', 'voronoinest', 'stripedrank', 'shapefall', 'codediagram'];
const J = x => JSON.parse(JSON.stringify(x));
const inject = (v, p, d = 0) => (d > 6 ? v : typeof v === 'string' ? (/^#[0-9a-f]{3,8}$/i.test(v) ? v : p) : Array.isArray(v) ? v.map(x => inject(x, p, d + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, inject(x, p, d + 1)])) : v);

const sandbox = async () => {
    await t('tout se charge ; les sortes récentes sont là', () => {
        assert.deepEqual(loadErr, []);
        const miss = RECENT.filter(k => !K[k]); assert.deepEqual(miss, [], 'sortes manquantes');
    });
    await t('chaque sorte, textes piégés partout (données, titre, réglages texte et couleur) : rien qui s’exécute, ni dans le dessin ni dans ♿ <desc>', () => {
        const bad = [];
        for (const [k, kd] of Object.entries(K)) {
            if (typeof kd.sample !== 'function') continue;
            let s; try { s = J({kind: k, ...kd.sample()}); } catch (_) { continue; }
            for (const p of [X1, X2, XJ, '</text><script>window.__xss=1</script>', X3]) {
                const all = {...inject(s, p), kind: k};
                const txt = {...s, o: {...(s.o || {}), title: p, subtitle: p, source: p, note: p}}; (kd.options || []).forEach(o => { if (['text', 'textarea', 'color'].includes(o.type)) txt.o[o.k] = p; });
                for (const spec of [all, txt]) {
                    let out; try { out = R.svg(spec, 640); out = D ? D.apply(out, spec, {}) : out; } catch (e) { bad.push(`${k} plante : ${e.message}`); continue; }
                    const f = scan(out); if (f) bad.push(`${k} : ${f}`);
                }
            }
        }
        assert.deepEqual(bad, []);
    });
    await t('couleurs, icônes et liens piégés dans les lignes : rien ne sort de l’attribut', () => {
        const PC = 'red"/><img src=x onerror=alert(9)>', bad = [];
        for (const [k, kd] of Object.entries(K)) {
            let s; try { s = J({kind: k, ...kd.sample()}); } catch (_) { continue; }
            Object.values(s).forEach(v => { if (Array.isArray(v)) v.forEach(r => { if (r && typeof r === 'object' && !Array.isArray(r)) Object.assign(r, {color: PC, c: PC, fill: PC, icon: PC, emoji: PC, url: PC, img: PC, photo: PC, href: XJ}); }); });
            (s.series || []).forEach(x => { if (x && typeof x === 'object') x.color = PC; });
            try { const f = scan(R.svg(s, 600)); if (f) bad.push(`${k} : ${f}`); } catch (e) { bad.push(`${k} plante : ${e.message}`); }
        }
        assert.deepEqual(bad, []);
    });
    await t('« </> Code » : réglages absurdes (objet, liste, 1e12, texte piégé, NaN, __proto__) → ni plantage ni balise, pas de pollution', () => {
        const W = [{a: 1}, [1, 2], 1e12, -1e12, X1, true, '', null, 'constructor', '__proto__'], bad = [];
        for (const k of RECENT) {
            const kd = K[k]; const s = J({kind: k, ...kd.sample()}), opts = [...(R.COMMON || []), ...(kd.options || [])];
            for (const w of W) {
                const o = {...(s.o || {})}; opts.forEach(d => { if (d && d.k) o[d.k] = w; });
                let r; try { r = CT.fromCode(JSON.stringify({...s, o}), s); } catch (e) { bad.push(`${k} fromCode plante : ${e.message}`); continue; }
                if (r.err) continue;
                try { const out = R.svg(r.spec, 500), f = scan(out); if (f) bad.push(`${k} ${JSON.stringify(w)} : ${f}`); if (/NaN|Infinity/.test(out.replace(/<(desc|title)[\s\S]*?<\/\1>/g, ''))) bad.push(`${k} ${JSON.stringify(w)} : NaN`); } catch (e) { bad.push(`${k} ${JSON.stringify(w)} plante : ${e.message}`); }
            }
        }
        assert.deepEqual(bad, []);
        const s0 = {kind: 'columns', series: [{name: 'A'}], rows: [{label: 'x', s0: 1}], o: {title: 'T'}};
        const r = CT.fromCode('{"kind":"columns","__proto__":{"polluted":1},"o":{"title":"A","__proto__":{"evil":"x"}},"rows":[{"label":"y","s0":2,"__proto__":{"z":1}}]}', s0);
        assert.ok(!r.err, r.err); assert.equal(r.spec.o.evil, undefined); assert.equal(r.spec.polluted, undefined); assert.equal(({}).polluted, undefined);
        for (const v of ['[]', 'null', '"x"', '{"kind":"inconnu"}', '{', '1e999']) { const x = CT.fromCode(v, s0); assert.ok(x.err || (x.spec && x.spec.kind === 'columns'), v); }
        const code = src('assets/js/heritage-diagram-code.js');
        assert.doesNotMatch(code.replace(/\/\*[\s\S]*?\*\//g, ''), /\beval\s*\(|new Function\s*\(|\bFunction\s*\(|import\s*\(/, 'jamais eval / Function / import()');
    });
    await t('📖 storyKit.clean : <svg/onload>, iframe srcdoc, object data, embed, @import, javascript: retirés', () => {
        const dirty = '<svg/onload=alert(1)><style>@import "https://evil.example/x.css";.a{fill:red}</style><iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe><object data="data:text/html,<script>alert(1)</script>"></object>'
            + '<embed src="data:text/html,x"><image href="https://evil.example/p.png"/><a href=" javascript:alert(1)">x</a><rect/onclick=alert(1) width="2"/><text>Les noces de 1908</text></svg>';
        const c = SK.clean(dirty);
        assert.equal(scan(c), '', c); assert.doesNotMatch(c, /onload|onclick|srcdoc|@import|evil\.example|javascript:|<iframe|<object|<embed/i);
        assert.match(c, /Les noces de 1908/); assert.match(c, /fill:red/, 'le reste du style est gardé');
        const html = SK.pageHtml({title: X1, parts: [{title: X2, text: X1, svg: '<svg><rect width="2"/></svg>'}], o: {bg: 'red;}</style><script>window.__xss=1</script>', fg: '#000000', acc: 'url(https://evil.example)', pos: '"><x'}});
        assert.doesNotMatch(html.replace(/&lt;[\s\S]*?&gt;/g, ''), /<script|<img|onerror|onload|evil\.example/i);
        assert.match(html, /background:#ffffff/, 'couleur fausse : celle de départ');
    });
};

/* ═════ 2. Navigateur ═════ */
const browserPart = async () => {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-dg-recents-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '2'};
    delete env.GENEALOGY_TEST;
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$X1 = '<img src=x onerror="window.__xss=(window.__xss||0)+1">'; $X2 = '"><svg onload="window.__xss=(window.__xss||0)+1">';
$pl = function ($n, $la, $lo) use ($pdo) { $pdo->prepare("INSERT INTO places(name,latitude,longitude,country) VALUES(?,?,?,'France')")->execute([$n, $la, $lo]); return (int) $pdo->lastInsertId(); };
$P = [$pl("Tulle $X1", 45.27, 1.77), $pl("Murat $X2", 45.11, 2.87), $pl('Aurillac', 44.93, 2.44), $pl('Aurillac bis', 44.93, 2.44), $pl('VIVPLACE', 48.85, 2.35)];
$per = function ($f, $l, $g, $ls = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private,occupation) VALUES(?,?,?,?,?,?)")->execute([$f, $l, $g, $ls, $priv, 'Laboureur <b>x</b>']); return (int) $pdo->lastInsertId(); };
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $pl) use ($pdo, $t) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $t($tag), (string) $y, $y, $pl]); };
$ids = [];
for ($i = 0; $i < 30; $i++) { $id = $per("Jean$i $X1", "MAZAUD $X2", $i % 2 ? 'male' : 'female'); $ids[] = $id; $ev($id, 'BIRT', 1800 + $i * 3, $P[$i % 4]); $ev($id, 'DEAT', 1860 + $i * 3, $P[($i + 1) % 4]); }
$v = $per('VIVANTSECRET', 'ZORGLUB', 'male', 'living'); $ev($v, 'BIRT', 1990, $P[4]);
$c = $per('CONFSECRET', 'ZORGLUB', 'female', 'deceased', 1); $ev($c, 'BIRT', 1890, $P[4]); $ev($c, 'DEAT', 1950, $P[4]);
for ($i = 1; $i < 30; $i++) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids[$i - 1], $v]); $f = (int) $pdo->lastInsertId(); $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $ids[$i]]); }
$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids[0], $c]); $f = (int) $pdo->lastInsertId(); $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $v]);
echo json_encode(['ok' => 1]);`], {cwd: appRoot, encoding: 'utf8', env, timeout: 60000});
    if (seed.status !== 0) { fs.rmSync(tmp, {recursive: true, force: true}); throw new Error(seed.stderr || seed.stdout); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch();
    const page = async (init = null) => {
        const ctx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark', acceptDownloads: true});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        await ctx.addInitScript(() => { const c = window.__lc = {}; const nm = x => (x === window ? 'win' : x === document ? 'doc' : null);
            const a = EventTarget.prototype.addEventListener, r = EventTarget.prototype.removeEventListener;
            EventTarget.prototype.addEventListener = function (ty, f, o) { const k = nm(this); if (k) c[k + ':' + ty] = (c[k + ':' + ty] || 0) + 1; return a.call(this, ty, f, o); };
            EventTarget.prototype.removeEventListener = function (ty, f, o) { const k = nm(this); if (k) c[k + ':' + ty] = (c[k + ':' + ty] || 0) - 1; return r.call(this, ty, f, o); }; });
        if (init) await ctx.addInitScript(init.fn, init.arg);
        const p = await ctx.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('boîte ' + d.type() + ' : ' + d.message()); d.dismiss(); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramRecit, null, {timeout: 45000});
        await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        // l'éditeur en fenêtre (l'onglet « Diagrammes » ouvre sinon l'éditeur dans la page)
        await p.evaluate(() => { try { window.LCNDA_EXT.diagrammesOnglet?.setOn?.(false, {undo: false}); } catch (_) {} });
        return {ctx, p, errs};
    };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    const xss = p => p.evaluate(() => window.__xss || 0);
    try {
        await t('navigateur : clés genealogie-* corrompues (« null », « { », nombre, liste, __proto__) → l’app démarre, aucune erreur', async () => {
            const keys = [...new Set([...src('assets/js/app.js').matchAll(/'(genealogie-[a-z0-9-]+)'/g), ...RECENT_FILES().flatMap(f => [...src(f).matchAll(/'((?:genealogie|lcnda)-[a-z0-9-]+)'/g)])].map(m => m[1]).filter(k => !k.endsWith('-')))];
            assert.ok(keys.includes('genealogie-baissait-ui-v2') && keys.includes('genealogie-carte-plus-proche') && keys.includes('genealogie-diagram-perso-rangement'), 'les clés récentes sont essayées');
            for (const bad of ['null', '{', '5', '[1,[2],{}]', '{"__proto__":{"polluted":1},"all":"x","per":[1],"order":{"a":1},"mode":"<img src=x onerror=window.__xss=1>"}']) {
                const {ctx, p, errs} = await page({fn: ([ks, v]) => { try { if (!sessionStorage.getItem('lc-done')) { ks.forEach(k => localStorage.setItem(k, v)); sessionStorage.setItem('lc-done', '1'); } } catch (_) {} }, arg: [keys, bad]});
                try {
                    await p.waitForTimeout(1500);
                    await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'nearestmap'})); await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-preview] svg', {timeout: 20000});
                    assert.deepEqual(errs, [], bad); assert.equal(await xss(p), 0); assert.equal(await p.evaluate(() => ({}).polluted), undefined);
                } finally { await ctx.close(); }
            }
        });
        const {ctx, p, errs} = await page();
        try {
            await t('navigateur : ouvrir / fermer 8 fois une carte des diagrammes → les écoutes du document ne s’empilent pas', async () => {
                const lc = () => p.evaluate(() => ({...window.__lc}));
                for (const kind of ['nearestmap', 'voyagemap']) {
                    const cyc = async () => { await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, {kind: k}), kind); await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-preview] svg', {timeout: 20000}); await p.waitForTimeout(300); await closeAll(p); };
                    await cyc(); await p.waitForTimeout(300); const a = await lc();
                    for (let i = 0; i < 8; i++) await cyc();
                    await p.waitForTimeout(500); const b = await lc();
                    const grow = Object.keys(b).filter(k => k.startsWith('doc:') || k.startsWith('win:')).filter(k => b[k] - (a[k] || 0) >= 8).map(k => `${k} +${b[k] - (a[k] || 0)}`);
                    assert.deepEqual(grow, [], kind);
                }
            });
            await t('navigateur : sortes récentes « Depuis l’app » (base piégée) puis « </> Code » piégé → rien ne s’exécute, pas de défilement de côté', async () => {
                const probs = [];
                for (const k of ['nearestmap', 'voyagemap', 'seekmap', 'splitlines', 'l18thread', 'l18rank', 'givencount', 'webofall', 'radialtree', 'stripedrank', 'voronoinest', 'shapefall', 'codediagram']) {
                    await closeAll(p);
                    await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, {kind: k}), k); await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-preview] svg', {timeout: 20000});
                    const app = await p.$('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                    if (app) { await app.click(); await p.waitForTimeout(300);
                        const go = await p.$('dialog[open] .h-dg-side [data-dg-kappgo]'), fam = await p.$('dialog[open] [data-pp-kind][value="fam"]'), cq = await p.$('dialog[open] [data-cq-go]');
                        if (go && await go.isEnabled()) { await go.click(); await p.waitForTimeout(2000); } else if (cq && await cq.isEnabled()) { if (fam) await fam.check(); await cq.click(); await p.waitForTimeout(3000); } }
                    const code = await p.$('dialog[open].h-dg-dlg [data-dg-tab="code"]');
                    if (code) { await code.click(); await p.waitForSelector('[data-dgc-src]');
                        await p.evaluate(([X1, X2, X3]) => { const ta = document.querySelector('[data-dgc-src]'); let j; try { j = JSON.parse(ta.value); } catch (_) { return; }
                            const inj = (v, d = 0) => (d > 6 ? v : typeof v === 'string' ? (/^#[0-9a-f]{3,8}$/i.test(v) ? v : X1 + v + X2 + X3) : Array.isArray(v) ? v.map(x => inj(x, d + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, a === 'kind' ? b : inj(b, d + 1)])) : v);
                            j = inj(j); j.o = {...(j.o || {}), title: X1, subtitle: X2, source: 'javascript:alert(1)'};
                            ta.focus(); ta.value = JSON.stringify(j); ta.dispatchEvent(new Event('input')); ta.blur(); }, [X1, X2, X3]);
                        await p.waitForTimeout(1000); }
                    const r = await p.evaluate(() => ({bad: [...document.querySelectorAll('dialog[open] *')].filter(e => [...e.attributes].some(a => /^on/i.test(a.name)) || /^(script|iframe|foreignobject)$/i.test(e.localName)).length, over: document.documentElement.scrollWidth > innerWidth + 1}));
                    if (r.bad || r.over) probs.push(`${k} ${JSON.stringify(r)}`);
                }
                assert.deepEqual(probs, []); assert.equal(await xss(p), 0);
            });
            await t('navigateur : 📖 récit piégé (étapes, couleurs CSS, place) et ♿ « ma phrase » piégée → rien ne s’exécute, page HTML sans script ni CSS brut', async () => {
                await closeAll(p);
                const id = await p.evaluate(async ([X1, X2]) => { const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: X1, kind: 'columns', spec: {series: [{name: X1}, {name: X2}], rows: [{label: X1, s0: 1, s1: 2}, {label: X2, s0: 3, s1: 1}], o: {title: X2},
                    story: {o: {bg: 'red;}</style><script>window.__xss=5</script>', fg: '#000000', pos: '"><img src=x onerror=window.__xss=6>'}, steps: [{title: X1, text: X2 + '\n' + X1, act: 'hi', sel: [X1]}, {title: X2, act: 'zoom', from: -5, to: 1e9}, {title: 'f', act: 'filter', q: X1, ser: '1'}, {title: 's', act: 'swap', dg: 99999}, {act: 'nimp', from: 'abc', to: null}]}}}});
                    await window.LCNDA_EXT.diagramsInternals.list(true); return Number(r.result?.id || r.id); }, [X1, X2]);
                assert.ok(id > 0);
                await p.evaluate(id => window.LCNDA_EXT.diagramRecit.openFor(id), id); await p.waitForSelector('dialog.dgr-dlg[open]'); await p.waitForTimeout(1500);
                await p.evaluate(() => { const b = document.querySelector('[data-dgr-add]'); b?.click(); b?.click(); });
                const play = await p.$('[data-dgr-play]'); if (play) { await play.click(); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('dialog.st-play[open]')?.close()); }
                const html = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = await I.get(id); return window.LCNDA_EXT.diagramRecit.exportHtml('x', () => I.specOf(d), {download: false}); }, id);
                assert.ok(html.length > 1000); assert.equal(scan(html.slice(html.indexOf('<body'))), ''); assert.doesNotMatch(html, /<script|__xss=5|<\/style><script/);
                await p.evaluate(() => document.querySelector('dialog.dgr-dlg[open] [data-dgr-close]')?.click()); await p.waitForTimeout(400); await closeAll(p);
                await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), id); await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-preview] svg');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('[data-dgp-xsec="pp-a11y"]', {state: 'attached'});
                await p.$eval('[data-dgp-xsec="pp-a11y"]', d => { d.open = true; d.scrollIntoView(); }); await p.waitForSelector('[data-dgd-pane]');
                await p.check('[data-dgd-k="show"]'); await p.click('[data-dgd-rewrite]'); await p.fill('[data-dgd-text]', X2 + X1); await p.click('[data-dgd-keep]'); await p.waitForTimeout(800);
                const d = await p.evaluate(() => ({desc: document.querySelector('.h-dg-dlg [data-dg-preview] svg desc')?.textContent || '', under: document.querySelector('.dgd-under')?.querySelectorAll('*').length}));
                assert.match(d.desc, /onload=/, 'gardée comme du texte'); assert.equal(d.under, 0, 'sous le diagramme : du texte, aucune balise');
                assert.equal(await xss(p), 0); assert.deepEqual(errs, []);
            });
        } finally { await ctx.close(); }
        await t('navigateur : mode consultation 🔒 — sortes récentes « Depuis l’app » : ni vivant ni fiche confidentielle, rien ne s’exécute', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            const {ctx, p, errs} = await page();
            try {
                assert.ok(await p.evaluate(async () => !!(await window.LCNDA_APP.api('kiosk_state'))?.on), 'consultation active');
                const leaks = [];
                for (const k of ['nearestmap', 'voyagemap', 'l18thread', 'l18rank', 'givencount', 'webofall', 'radialtree', 'stripedrank', 'cousinnear', 'banquet']) {
                    await closeAll(p); await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, {kind: k}), k); await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-preview] svg', {timeout: 20000});
                    const app = await p.$('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                    if (app) { await app.click(); await p.waitForTimeout(300); const go = await p.$('dialog[open] .h-dg-side [data-dg-kappgo]'), cq = await p.$('dialog[open] [data-cq-go]');
                        if (go && await go.isEnabled()) { await go.click(); await p.waitForTimeout(2000); } else if (cq && await cq.isEnabled()) { await cq.click(); await p.waitForTimeout(3000); } }
                    const txt = await p.evaluate(() => (document.querySelector('dialog[open].h-dg-dlg')?.innerText || '') + (document.querySelector('.h-dg-dlg [data-dg-preview]')?.innerHTML || ''));
                    if (SECRET.test(txt)) leaks.push(k);
                    assert.equal(await p.$('dialog[open].h-dg-dlg [data-dgc-src]:not([readonly])'), null, 'pas de code modifiable en consultation');
                }
                assert.deepEqual(leaks, []); assert.equal(await xss(p), 0); assert.deepEqual(errs, []);
            } finally { await ctx.close(); fs.rmSync(path.join(tmp, 'consultation.json'), {force: true}); }
        });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};
function RECENT_FILES() {
    return ['assets/js/heritage-diagram-plus-proche.js', 'assets/js/heritage-diagram-cartes-plus10.js', 'assets/js/heritage-diagram-cartes-plus11.js', 'assets/js/heritage-diagram-perso-rangement.js', 'assets/js/app-aller-vers.js', 'assets/js/app-menu-cache.js',
        'assets/js/app-colis.js', 'assets/js/heritage-recueil-depouillement.js', 'assets/js/heritage-recueil-depouillement2.js', 'assets/js/heritage-anim-scenes12.js', 'assets/js/heritage-anim-scenes16.js', 'assets/js/heritage-anim-cartes.js', 'assets/js/app-etiquettes-partout.js'];
}

(async () => {
    await sandbox();
    await browserPart().catch(e => { failed++; console.error('✗ navigateur', e && e.stack || e); });
    console.log(failed ? `\n${failed} échec(s), ${passed} réussi(s)` : `\n${passed} vérifications réussies`);
    process.exit(failed ? 1 : 0);
})();
