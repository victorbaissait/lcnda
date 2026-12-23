'use strict';
/**
 * ⚙️ Personnaliser ++ (heritage-diagram-perso-plus2.js) — dix réglages de plus pour les diagrammes.
 *     node tests/test-diagram-perso-plus2.js            (DGP2_SHOTS=dossier : captures)
 * Bac à sable (les fichiers de diagrammes, dans l'ordre d'index.php) :
 *   0. chargé une fois, après les autres fichiers de Personnaliser ; sans o.p2 rien ne change ; p2 dans les styles enregistrés ;
 *   1. dégradés (vertical, horizontal, deux couleurs, de la couleur vers plus clair) ;
 *   2. barres en pictogrammes (1 = N, le dernier coupé) ;
 *   3. espace entre les groupes, entre les barres, entre les parts ;
 *   4. couleur selon une règle (moyenne, valeur) ;
 *   5. max, min, dernière valeur marqués (étiquette et point) ;
 *   6. étiquettes qui ne se chevauchent jamais (décalées, petit trait) ;
 *   7. deux polices (titre, texte) ;
 *   8. axes : décennies / siècles, étiquettes penchées 0 / 45 / 90°, axe coupé, quadrillage pointillé / couleur / horizontal ;
 *   9. couleurs prises d'une image (k-moyennes) ;
 *  10. versions : 10 au plus, horodatées, revenir à une version (et ↶) ;
 *  + textes traduits (assets/i18n/src/diagrammes-perso-plus2.tsv).
 * Navigateur (PHP + Playwright, sinon sauté) : l'éditeur, ⚙️ Personnaliser, les sections, UI.colorField, aperçu et export changés,
 * une image de l'ordinateur → palette, une version gardée puis remise (↶ Annuler), 390 px en sombre sans débordement, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const idx = src('index.php');
const files = ['app-i18n.js', ...[...idx.matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1]).filter(f => f !== 'app-diagrammes-onglet.js')];
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const STORE = new Map();
const el = () => ({style: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, dataset: {}});
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, MutationObserver: class { observe() {} }, CSS: {escape: s => s},
    fetch: () => new Promise(() => {}),
    localStorage: {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)},
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: () => Promise.resolve({})};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
sb.window.LCNDA_FONTS = {stack: k => ({georgia: '"Georgia",serif', courier: '"Courier New",monospace'}[k] || '')};
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P2 = ext.diagramPerso2, PS = ext.diagramPerso;
ext.diagramAppOpts?.wireMaps?.(); ext.diagramPerso?.hook?.(); ext.diagramPersoPlus?.install?.(); P2?.install?.();
const J = v => JSON.parse(JSON.stringify(v));
const norm = svg => { let out = String(svg).replace(/dgs\d+/g, '').replace(/data-(geo|lay|fb)-wait="[a-z]+\d+"/g, ''); const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]; ids.forEach((id, n) => { out = out.split(`"${id}"`).join(`"#${n}"`).split(`#${id})`).join(`#${n})`).split(`"#${id}"`).join(`"##${n}"`); }); return out; }; // aussi href="#id" (un texte le long d'un tracé)
const sample = k => ({kind: k, o: {}, ...J(R.KINDS[k].sample ? R.KINDS[k].sample() : {})});
const cols = (p2, o = {}) => ({kind: 'columns', series: [{name: 'Baptêmes'}], rows: [['1700', 32], ['1710', 28], ['1720', 35], ['1730', 18], ['1740', 30], ['1750', 41]].map(([label, s0]) => ({label, s0})), o: {title: 'Baptêmes', ...o, ...(p2 ? {p2} : {})}});
const pie = p2 => ({kind: 'pie', series: [{name: 'Personnes'}], rows: [{label: 'Femmes', s0: 512}, {label: 'Hommes', s0: 498}, {label: 'Inconnu', s0: 23}], o: {title: 'Femmes et hommes', ...(p2 ? {p2} : {})}});
const sec = id => (ext.diagramPersoExtra || []).find(x => x.id === id);
const secHtml = (id, s) => { const x = sec(id); return x && (!x.when || x.when(s)) ? x.html(s) : ''; };
const rects = svg => [...svg.matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"[^>]*data|<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"><title>/g)].map(m => ({x: +(m[1] ?? m[6]), y: +(m[2] ?? m[7]), w: +(m[3] ?? m[8]), h: +(m[4] ?? m[9]), fill: m[5] ?? m[10]}));
const barsOf = svg => [...svg.matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"><title>([^<]*)<\/title><\/rect>/g)].map(m => ({x: +m[1], y: +m[2], w: +m[3], h: +m[4], fill: m[5], t: m[6]}));
const vals = svg => [...svg.matchAll(/<text class="dg-val[^"]*" x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]*)<\/text>/g)].map(m => ({x: +m[1], y: +m[2], size: +m[3], anchor: m[4], s: m[5]}));

/* ── le vrai éditeur, dans un navigateur (sauté sans PHP ou sans Playwright) ── */
const {spawn, spawnSync} = require('node:child_process');
const os = require('node:os');
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const SHOTS = process.env.DGP2_SHOTS || '';
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
async function browserPart() {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dgp2-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r0 = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r0.status !== 0) throw new Error(r0.stderr || r0.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    let browser;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        browser = await chromium.launch({});
        for (const [label, vp, scheme] of [['1360 px', {width: 1360, height: 900}, 'light'], ['sombre, 390 px', {width: 390, height: 844}, 'dark']]) {
            const ctx = await browser.newContext({viewport: vp, colorScheme: scheme}), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso2, null, {timeout: 30000}); await p.waitForTimeout(400);
            if (scheme === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const e = await p.$('.h-dg-dlg'); await (e || p).screenshot({path: path.join(SHOTS, `${name}-${vp.width}.png`)}); };
            const prev = () => p.evaluate(() => document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || '');
            const specNow = () => p.evaluate(() => document.querySelector('.h-dg-dlg')._spec());
            const waitPrev = (re, ms = 8000) => p.waitForFunction(r => new RegExp(r).test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), re.source, {timeout: ms});
            const openSecs = () => p.evaluate(() => document.querySelectorAll('.h-dg-dlg [data-dgp-xsec^="p2-"]').forEach(d => { d.open = true; }));
            await t(`navigateur (${label}) : ⚙️ Personnaliser a les sept sections ; dégradé, pictogrammes, règle, max, polices, axes changent l’aperçu et l’export`, async () => {
                await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai ++'}), cols(null)); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
                await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
                for (const id of ['p2-grad', 'p2-bars', 'p2-values', 'p2-fonts', 'p2-axes', 'p2-image', 'p2-versions']) assert.ok(await p.$(`.h-dg-dlg [data-dgp-xsec="${id}"]`), id);
                await openSecs();
                await p.selectOption('.h-dg-dlg [data-dgp2="grad.dir"]', 'v'); await waitPrev(/linearGradient id="dgp2g/);
                await openSecs();
                // les couleurs : UI.colorField (pas d'input type=color brut)
                await p.waitForFunction(() => document.querySelectorAll('.h-dg-dlg [data-dgp2-pane] .ui-color input[data-dgp2="grad.c1"]').length === 1, null, {timeout: 5000});
                assert.equal(await p.$('.h-dg-dlg [data-dgp2-pane] [data-dgp2-cf]'), null, 'tous les emplacements de couleur sont montés');
                await p.evaluate(() => { const i = document.querySelector('.h-dg-dlg input[data-dgp2="grad.c1"]'); i.value = '#ff0000'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); });
                await waitPrev(/stop-color="#ff0000"/);
                await p.check('.h-dg-dlg [data-dgp2="picto.on"]'); await waitPrev(/class="dgp2-picto"/); await openSecs();
                await p.click('.h-dg-dlg [data-dgp2-icon="house"]'); await openSecs();
                await p.check('.h-dg-dlg [data-dgp2="rule.on"]'); await openSecs();
                await p.check('.h-dg-dlg [data-dgp2="mark.max"]'); await waitPrev(/dgp2-marklab[^>]*>Max : 41</); await openSecs();
                await p.selectOption('.h-dg-dlg [data-dgp2="ax.dates"]', 'century'); await waitPrev(/>XVIIIe s\.</); await openSecs();
                await p.selectOption('.h-dg-dlg [data-dgp2="ax.rot"]', '45'); await waitPrev(/rotate\(-45 /); await openSecs();
                await p.evaluate(() => { window.LCNDA_FONTS.open = async () => ({value: 'courier', key: 'courier'}); });
                await p.click('.h-dg-dlg [data-dgp2-font="fontT"]'); await waitPrev(/Courier New/); await openSecs();
                const s = await specNow();
                assert.equal(s.o.p2.grad.dir, 'v'); assert.equal(s.o.p2.grad.c1, '#ff0000'); assert.equal(s.o.p2.picto.icon, 'house'); assert.ok(s.o.p2.rule.on); assert.ok(s.o.p2.mark.max); assert.equal(s.o.p2.ax.rot, '45'); assert.equal(s.o.p2.fontT, 'courier');
                // l'export (SVG, PNG, PDF) part du même dessin
                const ex = await p.evaluate(sp => window.LCNDA_EXT.diagramRender.svg(sp), s);
                for (const re of [/linearGradient/, /dgp2-picto/, /Max : 41/, /XVIIIe s\./, /rotate\(-45 /, /Courier New/]) assert.match(ex, re);
                await shot('perso-plus2');
                const over = await p.evaluate(() => { const d = document.querySelector('.h-dg-dlg'); return [...d.querySelectorAll('[data-dgp2-pane] *')].filter(e => e.getBoundingClientRect().right > d.getBoundingClientRect().right + 1 && e.offsetParent).map(e => e.tagName + '.' + e.className).slice(0, 5); });
                assert.deepEqual(over, [], 'rien ne dépasse');
            });
            await t(`navigateur (${label}) : couleurs prises d’une image (fichier, puis photo de l’app) ; ↶ Annuler remet la palette`, async () => {
                const b64 = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 20; const g = c.getContext('2d'); g.fillStyle = '#c0392b'; g.fillRect(0, 0, 20, 20); g.fillStyle = '#2471a3'; g.fillRect(20, 0, 20, 20); return c.toDataURL('image/png').split(',')[1]; });
                await p.setInputFiles('.h-dg-dlg [data-dgp2-imgfile]', {name: 'blason.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64')});
                await p.waitForFunction(() => (document.querySelector('.h-dg-dlg')._spec().o.colors || []).length >= 2, null, {timeout: 8000});
                const c = (await specNow()).o.colors; assert.ok(c.includes('#c0392b') && c.includes('#2471a3'), c.join(','));
                await p.locator('.toast-region button:has-text("Annuler")').last().click(); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg')._spec().o.colors, null, {timeout: 5000});
                await p.evaluate(d => { window.LCNDA_PICKER.openMediaPicker = async () => ({id: 1, title: 'Photo de famille', thumb: 'data:image/png;base64,' + d}); }, b64);
                await openSecs(); await p.click('.h-dg-dlg [data-dgp2-imgapp]');
                await p.waitForFunction(() => (document.querySelector('.h-dg-dlg')._spec().o.colors || []).includes('#2471a3'), null, {timeout: 8000});
                await openSecs(); assert.ok(await p.$('.h-dg-dlg .dgp2-pal i'), 'la palette se montre');
            });
            await t(`navigateur (${label}) : versions — gardée toute seule après une série de changements, remise avec « ↶ Revenir à cette version », ↶ Annuler`, async () => {
                await p.waitForTimeout(1800); await openSecs();
                const n0 = (await specNow()).o.p2h?.length || 0; assert.ok(n0 >= 1, 'au moins une version gardée');
                await p.selectOption('.h-dg-dlg [data-dgp2="grad.dir"]', ''); await p.waitForFunction(() => !/linearGradient/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''));
                await p.waitForTimeout(1800); await openSecs();
                const h = (await specNow()).o.p2h; assert.equal(h.length, n0 + 1); assert.equal(h[h.length - 1].o.p2.grad.dir, 'v', 'la version d’avant a le dégradé');
                assert.ok(Math.abs(h[h.length - 1].t - Date.now()) < 60000, 'horodatée');
                await p.click(`.h-dg-dlg [data-dgp2-restore="${h.length - 1}"]`); await waitPrev(/linearGradient/);
                assert.equal((await specNow()).o.p2.grad.dir, 'v');
                await p.locator('.toast-region button:has-text("Annuler")').last().click(); await p.waitForFunction(() => !/linearGradient/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 5000});
                await openSecs(); assert.ok(await p.$('.h-dg-dlg .dgp2-vers li'), 'la liste des versions');
                await shot('perso-plus2-versions');
                await p.keyboard.press('Escape');
            });
            await t(`navigateur (${label}) : aucune erreur JavaScript`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { if (browser) await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}

(async () => {
    await t('0. chargé une fois, après les autres fichiers de Personnaliser ; sans o.p2 rien ne change ; p2 dans les styles enregistrés', () => {
        assert.deepEqual(loadErr, []);
        assert.ok(files.includes('heritage-diagram-perso-plus2.js'));
        for (const f of ['heritage-diagram-perso.js', 'heritage-diagram-perso-plus.js', 'heritage-diagram-calques.js']) assert.ok(files.indexOf('heritage-diagram-perso-plus2.js') > files.indexOf(f), f);
        assert.ok(R.p2 && R.__p2Finish);
        P2.install(); assert.equal(R.svg(cols({grad: {dir: 'v', c1: '#ff0000', c2: '#0000ff'}}), 600).match(/<linearGradient/g).length, 1, 'branché une seule fois');
        const bad = [];
        for (const k of Object.keys(R.KINDS)) { const s = sample(k), a = norm(R.svg(J(s), 900)), b = norm(R.svg({...J(s), o: {...J(s).o, p2: {}}}, 900));
            if (a !== b || /dgp2|dg-val/.test(a)) bad.push(k); }
        assert.deepEqual(bad, []);
        assert.ok(PS.STYLE_KEYS.includes('p2'));
        const s = cols({grad: {dir: 'h'}, mark: {max: true}, ax: {gdash: true, junk: 'x'}, evil: '"><script>'});
        const st = PS.currentStyle(s); assert.deepEqual(J(st.v.p2), {grad: {dir: 'h'}, mark: {max: true}, ax: {gdash: true}});
        const other = cols(null); PS.applyStyle(other, st); assert.deepEqual(J(other.o.p2), {grad: {dir: 'h'}, mark: {max: true}, ax: {gdash: true}}, 'appliqué avec le style');
        assert.deepEqual(J(PS.cleanStyle({p2: {grad: {dir: 'x'}}})), {}, 'un style sans p2 valable n’en a pas');
    });

    await t('1. dégradés : vertical, horizontal, deux couleurs, de la couleur de chaque barre vers plus clair', () => {
        const v = R.svg(cols({grad: {dir: 'v'}}), 600), g = v.match(/<linearGradient id="(dgp2g[^"]+)" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="(#[0-9a-f]{6})"\/><stop offset="1" stop-color="(#[0-9a-f]{6})"\/>/);
        assert.ok(g, 'vertical'); assert.equal(g[3], '#4e79a7'); assert.notEqual(g[2], g[3]);
        assert.match(v, new RegExp(`fill="url\\(#${g[1]}\\)"`)); assert.match(v, /class="dg-bg"[^>]*fill="#ffffff"/, 'le fond reste plein');
        assert.match(R.svg(cols({grad: {dir: 'h'}}), 600), /x1="0" y1="0" x2="1" y2="0"/);
        const two = R.svg(pie({grad: {dir: 'v', c1: '#ff0000', c2: '#00ff00'}}), 500);
        assert.equal(two.match(/<linearGradient/g).length, 1); assert.match(two, /stop-color="#ff0000"/); assert.match(two, /stop-color="#00ff00"/);
        assert.match(R.svg({...sample('area'), o: {p2: {grad: {dir: 'v'}}}}, 600), /fill="url\(#dgp2g[^)]+\)" fill-opacity=".25"/, 'la zone d’une aire');
        assert.match(R.svg({...sample('treemap'), o: {p2: {grad: {dir: 'h'}}}}, 600), /linearGradient/, 'tous les diagrammes');
    });

    await t('2. barres en pictogrammes : 1 pictogramme = N, le dernier coupé à la longueur de la barre', () => {
        const out = R.svg(cols({picto: {on: true, per: 10, icon: 'star'}}), 600);
        const g = [...out.matchAll(/<g class="dgp2-picto"><title>([^<]*)<\/title><clipPath id="(dgp2c\d+)"><rect[^>]*\/><\/clipPath><g clip-path="url\(#\2\)">([\s\S]*?)<\/g><\/g>/g)];
        assert.equal(g.length, 6);
        const per = g.map(m => (m[3].match(/<path /g) || []).length); assert.deepEqual(per, [4, 3, 4, 2, 3, 5], 'ceil(valeur / 10)');
        assert.ok(g.every(m => m[3].includes(P2.ICONS.star[1])), 'l’étoile');
        const hb = R.svg({kind: 'bars', series: [{name: 'P'}], rows: [{label: 'A', s0: 6}], o: {p2: {picto: {on: true}}}}, 600);
        assert.equal((hb.match(/dgp2-picto[\s\S]*?<\/g><\/g>/)[0].match(/<path /g) || []).length, 6, 'barres horizontales, 1 = 1 par défaut');
        const st = R.svg({...sample('stacked'), o: {p2: {picto: {on: true}}}}, 600); assert.doesNotMatch(st, /dgp2-picto/, 'pas sur les empilés');
        assert.match(secHtml('p2-bars', cols(null)), /data-dgp2="picto.on"/); assert.doesNotMatch(secHtml('p2-bars', {kind: 'stacked', o: {}}), /picto.on/);
    });

    await t('3. espacement et largeur des barres et des parts', () => {
        const w0 = barsOf(R.svg(cols(null), 600))[0].w, w1 = barsOf(R.svg(cols({gap: 0}), 600))[0].w, w2 = barsOf(R.svg(cols({gap: 70}), 600))[0].w;
        assert.ok(w1 > w0 && w2 < w0, `${w2} < ${w0} < ${w1}`);
        const two = {kind: 'columns', series: [{name: 'A'}, {name: 'B'}], rows: [{label: 'x', s0: 3, s1: 4}], o: {}};
        const b0 = barsOf(R.svg(two, 600)), b1 = barsOf(R.svg({...two, o: {p2: {inner: 40}}}, 600));
        assert.ok(b1[1].x - (b1[0].x + b1[0].w) > b0[1].x - (b0[0].x + b0[0].w), 'plus d’espace entre les barres d’un groupe');
        assert.match(R.svg(pie({pgap: 6}), 500), /<path [^>]*stroke="#fff" stroke-width="6"/);
        assert.match(secHtml('p2-bars', pie(null)), /data-dgp2="pgap"/); assert.match(secHtml('p2-bars', cols(null)), /data-dgp2="gap"/);
    });

    await t('4. couleur selon une règle : au-dessus / en dessous de la moyenne ou d’une valeur', () => {
        const b = barsOf(R.svg(cols({rule: {on: true}}), 600)); // moyenne = 30,67
        assert.deepEqual(b.map(x => x.fill), ['#2e8b57', '#d1495b', '#2e8b57', '#d1495b', '#d1495b', '#2e8b57']);
        const b2 = barsOf(R.svg(cols({rule: {on: true, ref: 'value', v: 30, hi: '#000000', lo: '#ffff00'}}), 600));
        assert.deepEqual(b2.map(x => x.fill), ['#000000', '#ffff00', '#000000', '#ffff00', '#000000', '#000000'], 'égal : au-dessus');
        assert.match(R.svg({...sample('line'), o: {p2: {rule: {on: true}}}}, 600), /<circle [^>]*fill="#d1495b"/, 'les points d’une courbe');
        assert.equal((R.svg(pie({rule: {on: true}}), 500).match(/fill="#2e8b57"/g) || []).length, 2, 'les parts');
    });

    await t('5. le plus grand, le plus petit, la dernière valeur : marqués tout seuls (étiquette et point)', () => {
        const out = R.svg(cols({mark: {max: true, min: true, last: true}}), 600);
        assert.match(out, /dgp2-marklab"[^>]*>Max · Dernier : 41</); assert.match(out, /dgp2-marklab"[^>]*>Min : 18</);
        assert.equal((out.match(/class="dgp2-mark"/g) || []).length, 2);
        assert.equal(vals(out).filter(v => v.s === '41').length, 0, 'le nombre écrit n’est pas en double');
        const ln = R.svg({...sample('line'), o: {p2: {mark: {last: true}}}}, 600); assert.equal((ln.match(/>Dernier : /g) || []).length, 2, 'une par courbe');
        assert.match(R.svg(pie({mark: {max: true}}), 500), />Max : 512</);
        assert.match(secHtml('p2-values', cols(null)), /data-dgp2="mark.last"/);
    });

    await t('6. étiquettes qui ne se chevauchent jamais : décalées, avec un petit trait de rappel', () => {
        const s = {kind: 'line', series: [{name: 'A'}, {name: 'B'}, {name: 'C'}], rows: ['1', '2', '3', '4'].map((label, i) => ({label, s0: 10 + i, s1: 10.2 + i, s2: 10.4 + i})), o: {}};
        const boxes = svg => vals(svg).map(l => { const w = R.textW(l.s, l.size) + 3, h = l.size * 1.15, x0 = l.anchor === 'middle' ? l.x - w / 2 : l.anchor === 'end' ? l.x - w : l.x; return {x0, x1: x0 + w, y0: l.y - h / 2, y1: l.y + h / 2}; });
        const overlaps = B => { let n = 0; B.forEach((a, i) => B.slice(i + 1).forEach(b => { if (a.x0 < b.x1 - .01 && b.x0 < a.x1 - .01 && a.y0 < b.y1 - .01 && b.y0 < a.y1 - .01) n++; })); return n; };
        assert.ok(overlaps(boxes(R.svg({...s, o: {p2: {mark: {}}, ...{}}}, 600))) > 0 || overlaps(boxes(R.svg({...s, o: {p2: {gap: 22}}}, 600))) > 0, 'sans le réglage, elles se chevauchent');
        const out = R.svg({...s, o: {p2: {noOverlap: true, mark: {max: true}}}}, 600);
        assert.equal(overlaps(boxes(out)), 0); assert.match(out, /class="dgp2-lead"/);
        assert.ok(vals(out).length >= 6, 'la plupart restent écrites');
    });

    await t('7. deux polices : titre et texte (la liste commune des polices)', () => {
        const out = R.svg(cols({fontT: 'georgia', fontB: 'courier'}), 600);
        assert.match(out, /^<svg [^>]*font-family="'Courier New',monospace"/);
        assert.match(out, /<text font-family="(?:&#39;|&quot;)Georgia(?:&#39;|&quot;),serif" [^>]*>Baptêmes<\/text>/);
        const own = R.svg(cols({fontT: 'georgia'}, {tx: {title: {font: 'courier'}}}), 600); assert.match(own, /<text font-family="(?:&#39;|&quot;)Courier New(?:&#39;|&quot;),monospace" [^>]*>Baptêmes<\/text>/, 'la police d’un texte précis passe devant');
        assert.equal(P2.clean({fontT: 'x"><b>'}).fontT, 'xb');
        assert.match(secHtml('p2-fonts', cols(null)), /data-dgp2-font="fontT"[\s\S]*data-dgp2-font="fontB"/);
    });

    await t('8. axes : décennies / siècles, étiquettes penchées, axe coupé, quadrillage', () => {
        const c = R.svg(cols({ax: {dates: 'century'}}), 600);
        assert.equal((c.match(/>XVIIIe s\.</g) || []).length, 1, 'une seule fois le siècle'); assert.doesNotMatch(c, />17[0-5]0</);
        const d = R.svg({...cols(null), rows: [['1703', 3], ['1715', 4], ['1718', 5]].map(([label, s0]) => ({label, s0})), o: {p2: {ax: {dates: 'decade'}}}}, 600);
        assert.equal((d.match(/>années 1700</g) || []).length, 1); assert.equal((d.match(/>années 1710</g) || []).length, 1);
        assert.match(R.svg(cols({ax: {rot: '90'}}), 600), /rotate\(-90 /); assert.match(R.svg(cols({ax: {rot: '45'}}), 600), /rotate\(-45 /);
        const long = {...cols(null), rows: ['Laboureur à Tulle', 'Journalier de Brive', 'Tisserand d’Ussel', 'Meunier', 'Charpentier', 'Marchand'].map((label, i) => ({label, s0: i + 1}))};
        assert.match(R.svg(long, 400), /rotate\(-40 /); assert.doesNotMatch(R.svg({...long, o: {p2: {ax: {rot: '0'}}}}, 400), /rotate\(-/, 'droites');
        const brk = R.svg(cols({ax: {brk: true}}), 600); assert.match(brk, /class="dg-brk"/);
        const ticks = [...brk.matchAll(/text-anchor="end"[^>]*>(\d+)</g)].map(m => +m[1]); assert.ok(Math.min(...ticks) > 0, 'l’axe ne commence pas à 0 : ' + ticks);
        assert.doesNotMatch(R.svg(cols({ax: {brk: true}, picto: {on: true}}), 600), /dg-brk/, 'pas avec des pictogrammes');
        const g = R.svg({...sample('bars'), o: {p2: {ax: {gdash: true, gcol: '#ff0000'}}}}, 600);
        assert.match(g, /<line class="dg-grid"[^>]*stroke="#ff0000" stroke-opacity=".55"[^>]*stroke-dasharray="4 4"\/>/);
        assert.doesNotMatch(R.svg({...sample('bars'), o: {p2: {ax: {gonly: 'h'}}}}, 600), /class="dg-grid"/, 'barres : quadrillage vertical retiré');
        assert.match(R.svg(cols({ax: {gonly: 'h'}}), 600), /class="dg-grid"/, 'colonnes : quadrillage horizontal gardé');
        assert.match(secHtml('p2-axes', cols(null)), /data-dgp2="ax.rot"/); assert.doesNotMatch(secHtml('p2-axes', {kind: 'bars', o: {}}), /ax.rot/);
    });

    await t('9. couleurs prises d’une image : k-moyennes (même image, même palette), posées comme palette du diagramme', () => {
        const px = []; for (let i = 0; i < 60; i++) px.push([200 + (i % 5), 30, 40]); for (let i = 0; i < 30; i++) px.push([20, 90, 200 + (i % 3)]); for (let i = 0; i < 10; i++) px.push([250, 250, 250]);
        const pal = P2.kmeans(px, 3); assert.equal(pal.length, 3);
        const near = (h, rgb) => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return v.every((x, i) => Math.abs(x - rgb[i]) < 8); };
        assert.ok(near(pal[0], [202, 30, 40]), pal[0]); assert.ok(near(pal[1], [20, 90, 201]), pal[1]); assert.ok(near(pal[2], [250, 250, 250]), pal[2]);
        assert.deepEqual(J(P2.kmeans(px, 3)), J(pal), 'même résultat à chaque fois');
        assert.deepEqual(J(P2.kmeans([], 4)), []);
        const s = cols(null, {palette: 'mer', style: 'sobre'}), before = P2.applyPalette(s, pal);
        assert.deepEqual(J(s.o.colors), J(pal)); assert.equal(s.o.palette, undefined); assert.equal(s.o.style, 'sobre*'); assert.equal(before.palette, 'mer');
        assert.match(R.svg(s, 600), new RegExp(`fill="${pal[0]}"`));
        assert.match(secHtml('p2-image', s), /data-dgp2-imgapp[\s\S]*data-dgp2-imgfile/); assert.match(secHtml('p2-image', s), /class="dgp2-pal"/);
    });

    await t('10. versions : 10 au plus, horodatées, revenir à une version, l’état d’avant gardé ; les images ne sont pas recopiées', () => {
        const s = cols({grad: {dir: 'v'}});
        for (let i = 0; i < 14; i++) { s.o.title = 'T' + i; assert.ok(P2.pushVersion(s, P2.snapOf(s.o), 1700000000000 + i * 60000)); }
        assert.equal(s.o.p2h.length, 10); assert.equal(s.o.p2h[0].o.title, 'T4'); assert.equal(s.o.p2h[9].t, 1700000000000 + 13 * 60000);
        assert.equal(P2.pushVersion(s, P2.snapOf(s.o)), false, 'la même que la dernière : rien');
        assert.equal(P2.snapOf(s.o).p2h, undefined, 'l’historique n’est pas dans une version');
        s.o.title = 'Maintenant'; s.o.p2 = {grad: {dir: 'h'}}; s.o.pp = {sig: {logo: 'data:image/png;base64,' + 'A'.repeat(6000)}};
        const snap = P2.snapOf(s.o); assert.ok(JSON.stringify(snap).length < 3000, 'le logo n’est pas recopié');
        const before = P2.restoreVersion(s, 2);
        assert.equal(before.title, 'Maintenant'); assert.equal(s.o.title, 'T6'); assert.equal(s.o.p2.grad.dir, 'v');
        assert.equal(s.o.p2h.length, 10); assert.equal(s.o.p2h[9].o.title, 'Maintenant', 'l’état d’avant devient une version');
        assert.equal(P2.restoreVersion(s, 99), null);
        const k = {o: {pp: {sig: {logo: 'data:x' + 'B'.repeat(5000)}}, title: 'A'}}; P2.pushVersion(k, P2.snapOf(k.o)); k.o.title = 'B'; P2.restoreVersion(k, 0);
        assert.equal(k.o.title, 'A'); assert.ok(k.o.pp.sig.logo.length > 5000, 'l’image reprise de l’état actuel');
        assert.equal(P2.diffCount({a: 1, b: 2, p2h: []}, {a: 1, b: 3}), 1);
        const h = secHtml('p2-versions', s); assert.match(h, /data-dgp2-restore="9"/); assert.match(h, /↶ Revenir à cette version/); assert.match(h, /data-dgp2-snap/);
        assert.match(secHtml('p2-versions', cols(null)), /Pas encore de version/);
        assert.doesNotMatch(JSON.stringify(PS.currentStyle(s).v), /p2h/, 'pas dans le style');
    });

    await t('les textes neufs sont traduits (en, es, de, it, pt, pl, nl)', () => {
        const code = src('assets/js/heritage-diagram-perso-plus2.js'), keys = new Set();
        for (const m of code.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]);
        for (const m of code.matchAll(/(?:row|rowDiv|grp)\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]);
        for (const m of code.matchAll(/tog\([^)]*?, '((?:[^'\\]|\\.)*)'\)/g)) keys.add(m[1]);
        Object.values(P2.ICONS).forEach(([l]) => keys.add(l)); ['Max', 'Min', 'Dernier', 'Police du titre', 'Police du texte', '{n} réglages différents', '{n} réglage différent', 'Aucun', 'Vertical (de haut en bas)', 'Siècles (XVIIIe s.)', 'Debout (90°)', 'Seulement horizontales'].forEach(k => keys.add(k));
        for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${lang}.json`)); const miss = [...keys].filter(k => typeof d[k] !== 'string'); assert.deepEqual(miss, [], lang); }
    });

    try { await browserPart(); } catch (e) { failed++; console.error('✗ navigateur', e); }
    console.log(`\n${passed} ✓, ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
