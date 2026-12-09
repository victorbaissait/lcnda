'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Design des arbres, les restes de la tâche 77-3 (app-arbre-design.js, app-arbre-design-formes.js, app-arbre-calques.js) :
 *     node tests/test-arbre-design-4.js        (TD4_SHOTS=dossier pour garder des captures)
 * 1. l'aperçu en direct reste en vue (collant) en faisant défiler les réglages ; à 390 px, compact et collant, sans débordement ;
 * 2. à 390 px, le message « ↶ Annuler » ne couvre jamais le bas collant (💾 Enregistrer mon design) ;
 * 3. l'anneau de rencontre d'un couple : dessiné une seule fois (aperçu et vrai arbre, même quand les couleurs diffèrent) ;
 * 4. une forme de lien à moi ('custom', 'mine:<id>') dessinée en SVG : le coude CSS d'avant ne se montre pas en plus ;
 * 5. la bande « Règle + années » (regle) et la règle d'avant (ruler) écrivent les années (aperçu et vrai arbre) ;
 * 6. le trait double suit le thème (sombre) ou la couleur de fond choisie, jamais blanc d'office.
 * Familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.TD4_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

function sandbox(store = {}) {
    const ls = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {addEventListener() {}, LCNDA_EXT: {}};
    const sb = {window: win, localStorage: ls, document: {documentElement: {lang: 'fr'}}, console, Date, Intl, JSON, Math, setTimeout, clearTimeout};
    win.localStorage = ls; vm.createContext(sb);
    vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/app-arbre-design-formes.js'), 'utf8'), sb, {filename: 'app-arbre-design-formes.js'});
    return {S: win.LCNDA_EXT.treeDesignShapes};
}

(async () => {
    await t('linksSvg : un anneau par couple même en plusieurs appels (opts.seen partagé) ; le trait double prend le fond donné', () => {
        const {S} = sandbox();
        const seen = new Set(), o = {shape: 'custom', shapeMk: {dot: 'ring'}, width: 2, inner: true, seen};
        const a = S.linksSvg([[100, 100, 40, 20]], {...o, uid: 'a', color: '#1c7ed6'}), b = S.linksSvg([[100, 100, 160, 20]], {...o, uid: 'b', color: '#d6336c'});
        assert.equal(((a + b).match(/<circle cx="100" cy="60"/g) || []).length, 1, 'un seul anneau pour le couple');
        assert.equal((S.linksSvg([[100, 100, 160, 20]], {...o, seen: undefined, uid: 'c'}).match(/<circle cx="100" cy="60"/g) || []).length, 1, 'sans seen : comme avant');
        const dbl = S.strokeLayers('double', '#080808', 2, null, 'var(--white, #fff)');
        assert.equal(dbl[1].stroke, 'var(--white, #fff)', 'le creux du trait double suit le thème');
        assert.equal(S.strokeLayers('double', '#080808', 2, null, '#F0E0C0')[1].stroke, '#f0e0c0', 'ou la couleur choisie');
        assert.equal(S.strokeLayers('double', '#080808', 2)[1].stroke, '#ffffff', 'sans fond : blanc comme avant');
        assert.equal(S.strokeLayers('double', '#080808', 2, null, 'url(x)" onload="x')[1].stroke, '#ffffff', 'valeur piégée refusée');
        assert.match(S.linksSvg([[0, 0, 40, 80]], {style: 'double', bg: 'var(--white, #fff)', uid: 'd', inner: true}), /stroke="var\(--white, #fff\)"/);
        assert.match(S.bandLook('regle', 1, null, {label: 'Parents', years: 'vers 1903'}).html, /vers 1903/);
    });

    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-td4-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
    // la personne n° s est le Sosa s (4 générations), née vers 1932 - 30 × sa génération
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)');
$men = ['Pierre', 'Louis', 'Jean', 'Antoine']; $women = ['Marie', 'Rose', 'Anne', 'Odile']; $names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($s = 1; $s <= 15; $s++) { $m = $s % 2 === 0; $ins->execute([$s === 1 ? 'Jeanne' : ($m ? $men[$s % 4] : $women[$s % 4]), $names[intdiv($s, 2) % 4], $s === 1 || !$m ? 'female' : 'male']); }
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
for ($s = 1; $s <= 7; $s++) { $fam->execute([2 * $s, 2 * $s + 1]); $kid->execute([(int) $p->lastInsertId(), $s, 0]); }
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$bt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
for ($s = 1; $s <= 15; $s++) { $y = 1932 - 30 * (int) floor(log($s, 2)) + ($s % 3); $ev->execute([$s, $bt, (string) $y, $y, $y . '-01-01']); }
echo $bt ? 'ok' : 'no-birt';`], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesign && window.LCNDA_EXT?.treeDesignShapes && window.LCNDA_EXT?.treeLayers, null, {timeout: 60000}); await p.waitForTimeout(300); };
    const open = async (p, tab = 'links') => { await p.evaluate(tab => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({tab, name: 'Jeanne MAZAUD'}); }, tab); await p.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); await p.waitForTimeout(200); };
    const setDesign = (p, fn) => p.evaluate(src => { const T = window.LCNDA_EXT.treeDesign, d = T.current(); (0, eval)(src)(d); localStorage.setItem('genealogie-tree-design', JSON.stringify(T.clean(d))); }, String(fn));
    const dark = p => p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    const graph = async p => {
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        await p.evaluate(async () => { const A = window.LCNDA_APP; Object.assign(A.state, {graphTab: 'types', currentPersonId: 1, graphMode: 'ancestors', graphDepth: 4, graphZoom: 1}); if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques'); });
        await p.waitForSelector('#workspace .tree[data-gp-kind] .gp-calques', {timeout: 30000}); await p.waitForTimeout(400);
    };
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    const rgb = s => (String(s).match(/\d+/g) || []).slice(0, 3).map(Number);
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        const p = await ctx.newPage(); watch(p); await ready(p);

        await t('1. grand écran : l’aperçu en direct reste en vue en faisant défiler les réglages', async () => {
            await open(p, 'content');
            const r = await p.evaluate(async () => {
                const dlg = document.querySelector('.td-editor'), st = document.querySelector('.td-editor .td-pv-sticky'), head = dlg.querySelector('.modal-head').getBoundingClientRect();
                const before = st.getBoundingClientRect().top; dlg.scrollTop = Math.min(700, dlg.scrollHeight - dlg.clientHeight); await new Promise(res => setTimeout(res, 120));
                const a = st.getBoundingClientRect(), foot = dlg.querySelector('.td-foot').getBoundingClientRect();
                return {pos: getComputedStyle(st).position, scrolled: dlg.scrollTop, before, top: a.top, bottom: a.bottom, head: head.bottom, foot: foot.top, pv: st.contains(document.querySelector('[data-td-preview]'))};
            });
            assert.equal(r.pos, 'sticky'); assert.ok(r.pv, 'l’aperçu est dans le bloc collant');
            assert.ok(r.scrolled > 200, 'la fenêtre défile (' + r.scrolled + ')');
            assert.ok(Math.abs(r.top - r.head) <= 2, `collé sous le haut de la fenêtre (${r.top} / ${r.head})`);
            assert.ok(r.bottom <= r.foot + 1, 'au-dessus du bas collant');
            noError();
        });

        await t('3. 5. 6. aperçu : un anneau par couple, années de la règle, trait double qui suit le thème ou le fond choisi', async () => {
            await setDesign(p, d => { d.link.shape = 'custom'; d.link.shapeMk = {dot: 'ring'}; d.link.bySex = true; d.link.style = 'double'; d.layout.band.on = true; d.layout.band.kind = 'regle'; d.layout.orient = 'up'; d.bg.c1 = ''; });
            await p.reload(); await ready(p); await dark(p); await open(p, 'links');
            const r = await p.evaluate(() => {
                const svg = document.querySelector('.td-editor .td-pv-links'), rings = [...svg.querySelectorAll(':scope > circle')].map(c => `${c.getAttribute('cx')},${c.getAttribute('cy')}`);
                const inner = [...svg.querySelectorAll(':scope > path')].filter((x, i) => i % 2 === 1).map(x => getComputedStyle(x).stroke);
                return {rings, uniq: new Set(rings).size, links: svg.querySelectorAll(':scope > path').length, inner, bands: [...document.querySelectorAll('.td-editor .td-pv-band')].map(b => b.textContent)};
            });
            assert.equal(r.links, 12, 'six liens, deux traits chacun (double)');
            assert.equal(r.rings.length, 3, 'trois couples, trois anneaux : ' + r.rings.join(' '));
            assert.equal(r.uniq, 3);
            assert.ok(r.inner.length === 6 && r.inner.every(s => rgb(s).some(v => v < 200)), 'le creux du trait double n’est pas blanc en sombre : ' + r.inner.join(' '));
            assert.match(r.bands.join(' | '), /vers 1932.*vers 1903.*vers 1873/, 'les années de la règle : ' + r.bands.join(' | '));
            assert.doesNotMatch(r.bands.join(''), /1 932/, 'années sans espace de milliers');
            // l'ancienne règle aussi
            await setDesign(p, d => { d.layout.band.kind = 'ruler'; d.bg.c1 = '#f0e0c0'; });
            await p.reload(); await ready(p); await open(p, 'links');
            const o = await p.evaluate(() => ({bands: [...document.querySelectorAll('.td-editor .td-pv-band')].map(b => b.textContent).join(' | '), inner: document.querySelectorAll('.td-editor .td-pv-links > path')[1].getAttribute('stroke')}));
            assert.match(o.bands, /vers 1903/); assert.doesNotMatch(o.bands, /1 903/);
            assert.equal(o.inner, '#f0e0c0', 'le creux prend la couleur de fond choisie');
            await shot(p, 'apercu');
            noError();
        });

        await t('3. 4. 5. 6. vrai arbre : un anneau par couple, pas de coude CSS sous la forme SVG, années de la règle, trait double sombre', async () => {
            await setDesign(p, d => { d.layout.band.kind = 'regle'; d.bg.c1 = ''; });
            await p.reload(); await ready(p); await dark(p); await graph(p);
            const r = await p.evaluate(() => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), svg = tree.querySelector('svg.gp-links');
                const rings = [...svg.querySelectorAll('circle')].filter(c => !c.closest('defs')).map(c => `${c.getAttribute('cx')},${c.getAttribute('cy')}`);
                const pseudo = () => [...tree.querySelectorAll('li, ul')].flatMap(e => ['::before', '::after'].map(ps => getComputedStyle(e, ps).content)).filter(c => c !== 'none' && c !== 'normal').length;
                const n1 = pseudo();
                const inner = [...svg.querySelectorAll('g > path')].filter(x => /var\(--white/.test(x.getAttribute('stroke') || '')).map(x => getComputedStyle(x).stroke);
                const couples = [...tree.querySelectorAll('li > ul')].filter(u => !u.hidden && u.querySelector(':scope > li')).length;
                return {rings: rings.length, uniq: new Set(rings).size, couples, n1, inner, bands: [...tree.querySelectorAll('.gp-band')].map(b => b.textContent)};
            });
            assert.ok(r.couples >= 7, 'au moins sept couples (' + r.couples + ')'); assert.equal(r.rings, r.couples, 'un anneau par couple, au centre commun');
            assert.equal(r.uniq, r.rings, 'aucun anneau en double');
            assert.equal(r.n1, 0, 'le coude CSS ne se montre pas sous la forme SVG');
            assert.ok(r.inner.length >= 14 && r.inner.every(s => rgb(s).some(v => v < 200)), 'le creux du trait double suit le thème sombre : ' + r.inner.slice(0, 3).join(' '));
            assert.ok(r.bands.length >= 4, 'une bande par rangée (les « + ? » compris)');
            assert.match(r.bands.join(' | '), /vers 193\d.*vers 190\d.*vers 187\d.*vers 184\d/, 'les années sous les noms : ' + r.bands.join(' | '));
            // 'mine:<id>' : pareil
            await p.evaluate(() => { const S = window.LCNDA_EXT.treeDesignShapes, T = window.LCNDA_EXT.treeDesign, id = S.mine.add('linkShape', 'Lien DURAND', {bar: 30, dot: 'ring'}), d = T.current(); d.link.shape = 'mine:' + id; localStorage.setItem('genealogie-tree-design', JSON.stringify(T.clean(d))); });
            await p.reload(); await ready(p); await graph(p);
            const m = await p.evaluate(() => { const tree = document.querySelector('#workspace .tree[data-gp-kind]'); return {svg: !!tree.querySelector('svg.gp-links'), pseudo: [...tree.querySelectorAll('li, ul')].flatMap(e => ['::before', '::after'].map(ps => getComputedStyle(e, ps).content)).filter(c => c !== 'none' && c !== 'normal').length}; });
            assert.deepEqual(m, {svg: true, pseudo: 0});
            await shot(p, 'arbre');
            noError();
        });
        await ctx.close();

        await t('1. 2. 390 px, sombre : aperçu compact et collant ; le message ↶ Annuler ne couvre pas le bas collant ; rien ne déborde', async () => {
            const c2 = await browser.newContext({viewport: {width: 390, height: 800}, colorScheme: 'dark'});
            const q = await c2.newPage(); watch(q); await ready(q); await dark(q);
            await open(q, 'links');
            await q.click('.td-editor [data-td-start] >> nth=1'); // « Départ : … » avec ↶ Annuler dans le message
            await q.waitForSelector('.toast-region .ui-toast, .toast-region > *');
            const look = () => q.evaluate(() => {
                const dlg = document.querySelector('.td-editor'), tr = document.querySelector('.toast-region'), foot = dlg.querySelector('.td-foot').getBoundingClientRect(), save = dlg.querySelector('[data-td-savemain]').getBoundingClientRect();
                const toasts = [...tr.children].map(x => x.getBoundingClientRect()).filter(x => x.height);
                const hit = toasts.some(a => a.bottom > foot.top + 0.5 && a.top < foot.bottom);
                const st = dlg.querySelector('.td-pv-sticky').getBoundingClientRect(), head = dlg.querySelector('.modal-head').getBoundingClientRect();
                const W = document.documentElement.clientWidth, over = [...dlg.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).slice(0, 4).map(e => e.className);
                return {dlgBottom: Math.round(dlg.getBoundingClientRect().bottom), toasts: toasts.length, hit, footBottom: Math.round(foot.bottom), saveVisible: save.top >= 0 && save.bottom <= innerHeight + 0.5, stickyTop: Math.round(st.top), head: Math.round(head.bottom), stH: Math.round(st.height), over, sw: document.documentElement.scrollWidth};
            });
            for (const ms of [0, 60, 300]) {
                await q.waitForTimeout(ms); const a = await look();
                assert.ok(a.toasts >= 1, 'un message'); assert.ok(!a.hit, `le message ne couvre pas le bas (${ms} ms)`); assert.ok(a.saveVisible, `💾 visible (${ms} ms)`);
                assert.ok(Math.abs(a.footBottom - a.dlgBottom) <= 4, `le bas reste collé en bas de la fenêtre (${a.footBottom} / ${a.dlgBottom})`);
            }
            await q.evaluate(() => { const d = document.querySelector('.td-editor'); d.scrollTop = d.scrollHeight; }); await q.waitForTimeout(150);
            const b = await look();
            assert.ok(!b.hit && b.saveVisible, 'tout en bas aussi : ' + JSON.stringify(b));
            assert.ok(Math.abs(b.stickyTop - b.head) <= 2, `l’aperçu reste collé sous le haut (${b.stickyTop} / ${b.head})`);
            assert.ok(b.stH <= 0.4 * 800, 'aperçu compact (' + b.stH + ' px)');
            assert.deepEqual(b.over, [], 'rien ne dépasse'); assert.ok(b.sw <= 390, 'pas de défilement de côté');
            await shot(q, 'w390');
            await c2.close();
            noError();
        });
        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    process.exit(failed ? 1 : 0);
})();
