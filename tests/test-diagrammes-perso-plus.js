'use strict';
/**
 * ⚙️ Personnaliser + (heritage-diagram-perso-plus.js) — pour TOUS les diagrammes, ceux à venir compris.
 *     node tests/test-diagrammes-perso-plus.js
 * Bac à sable (tous les fichiers de diagrammes, dans l'ordre d'index.php, avec app-i18n.js) :
 *  1. sans réglage (pas de spec.o.pp, pas de couleur nommée) : chaque type dessine EXACTEMENT comme avant ;
 *  2. chaque type a les sections (couleurs, nombres, signature, effets, langue, accessibilité ; légende ; nord et échelle des cartes),
 *     et chaque réglage de présentation qui a quitté « Réglages » a une place dans ⚙️ Personnaliser (titre, sous-titre, source,
 *     alignement, légende, couleurs par défaut, largeur, et ceux propres au type) ;
 *  3. titre / sous-titre réglés à part ; format (A4 portrait, bandeau, 9:16) ; marges, bordure, ombre du cadre ; signature ;
 *     couleurs fixées par nom ; hachures ; mise en avant ; nombres ; légende (en haut, titre, ordre) ; effets ; nord et échelle ;
 *     langue du diagramme ; description et contraste ; taille du texte d'un type qui garde o.scale pour lui ;
 *  4. textes neufs traduits (assets/i18n/src/diagrammes-perso-plus.tsv).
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
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, PP = ext.diagramPersoPlus, DS = ext.diagramSource, I18N = sb.window.LCNDA_I18N;
ext.diagramAppOpts?.wireMaps?.();
ext.diagramPerso?.hook?.(); PP?.install?.();
const J = v => JSON.parse(JSON.stringify(v));
const norm = svg => { let out = String(svg).replace(/dgs\d+/g, '').replace(/data-(geo|lay|fb)-wait="[a-z]+\d+"/g, ''); const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]; ids.forEach((id, n) => { out = out.split(`"${id}"`).join(`"#${n}"`).split(`#${id})`).join(`#${n})`); }); return out; };
const KINDS = Object.keys(R.KINDS);
const sample = k => ({kind: k, o: {}, ...J(R.KINDS[k].sample ? R.KINDS[k].sample() : {})});
const vb = svg => svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
const sec = id => (ext.diagramPersoExtra || []).find(x => x.id === id);
const secHtml = (id, s) => { const x = sec(id); return x && (!x.when || x.when(s)) ? x.html(s) : ''; };
const pie = (o = {}) => ({kind: 'pie', series: [{name: 'Personnes'}], rows: [{label: 'Femmes', s0: 512}, {label: 'Hommes', s0: 498}, {label: 'Inconnu', s0: 23}], o: {title: 'Femmes et hommes', ...o}});

/* ── le vrai éditeur, dans un navigateur (sauté sans PHP ou sans Playwright) ── */
const {spawn, spawnSync} = require('node:child_process');
const os = require('node:os');
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
const SHOTS = process.env.DGPP_SHOTS || '';
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
async function browserPart() {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dgpp-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r0 = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r0.status !== 0) throw new Error(r0.stderr || r0.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    let browser;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        browser = await chromium.launch(exe ? {executablePath: exe} : {});
        for (const [label, vp, scheme] of [['1360 px', {width: 1360, height: 900}, 'light'], ['sombre, 390 px', {width: 390, height: 844}, 'dark']]) {
            const ctx = await browser.newContext({viewport: vp, colorScheme: scheme}), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPersoPlus, null, {timeout: 30000}); await p.waitForTimeout(400);
            if (scheme === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const e = await p.$('.h-dg-dlg'); await (e || p).screenshot({path: path.join(SHOTS, `${name}-${vp.width}.png`)}); };
            const spec = {kind: 'pie', series: [{name: 'Personnes'}], rows: [{label: 'Femmes', s0: 512}, {label: 'Hommes', s0: 498}, {label: 'Inconnu', s0: 23}], o: {title: 'Femmes et hommes'}};
            await t(`navigateur (${label}) : Réglages sans titre ni couleurs ; ⚙️ Personnaliser a les sections, un réglage change l’aperçu`, async () => {
                await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai'}), spec); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-dgs-sum]');
                for (const k of ['title', 'subtitle', 'palette', 'legend', 'width', 'bg', 'fg']) assert.equal(await p.$(`.h-dg-dlg [data-opt="${k}"]`), null, k + ' plus dans Réglages');
                await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
                for (const id of ['pp-colors', 'pp-num', 'pp-legend', 'pp-sig', 'pp-fx', 'pp-lang', 'pp-a11y', 'dgtx', 'dgd-format']) assert.ok(await p.$(`.h-dg-dlg [data-dgp-xsec="${id}"]`), id);
                await p.evaluate(() => document.querySelectorAll('.h-dg-dlg [data-dgp-xsec]').forEach(d => { d.open = true; }));
                await p.fill('.h-dg-dlg [data-dgpp="legT"]', 'Sexe'); await p.press('.h-dg-dlg [data-dgpp="legT"]', 'Tab');
                await p.waitForFunction(() => /dg-legtitle[^>]*>Sexe</.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 8000});
                await p.check('.h-dg-dlg [data-dgpp="fx.shadow"]');
                await p.waitForFunction(() => /feDropShadow/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 8000});
                await p.selectOption('.h-dg-dlg [data-dgpp="frame.shadow"]', 'offset');
                await p.waitForFunction(() => /dgpp-frsh/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 8000});
                await p.fill('.h-dg-dlg [data-dgtx="title"][data-p="text"]', 'Les MAZAUD'); await p.press('.h-dg-dlg [data-dgtx="title"][data-p="text"]', 'Tab');
                await p.waitForFunction(() => />Les MAZAUD</.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 8000});
                await p.evaluate(() => document.querySelector('.h-dg-dlg [data-dgp-xsec="pp-sig"]')?.scrollIntoView());
                await shot('perso-plus');
                const over = await p.evaluate(() => { const d = document.querySelector('.h-dg-dlg'); return [...d.querySelectorAll('[data-dgpp-pane] *, .dgtx *')].filter(e => e.getBoundingClientRect().right > d.getBoundingClientRect().right + 1 && e.offsetParent).map(e => e.tagName + '.' + e.className).slice(0, 5); });
                assert.deepEqual(over, [], 'rien ne dépasse');
            });
            await t(`navigateur (${label}) : aucune erreur JavaScript`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { if (browser) await browser.close(); proc.kill(); }
}

(async () => {
    await t('tout se charge ; heritage-diagram-perso-plus.js est déclaré dans index.php, après les autres fichiers de Personnaliser', () => {
        assert.deepEqual(loadErr, []);
        assert.ok(files.includes('heritage-diagram-perso-plus.js'));
        assert.ok(files.indexOf('heritage-diagram-perso-plus.js') > files.indexOf('heritage-diagram-perso.js'));
        assert.ok(files.indexOf('heritage-diagram-perso-plus.js') > files.indexOf('heritage-diagram-donnees.js'));
        assert.ok(R.__ppFinish && R.finish, 'branché sur R.finish');
        assert.equal(R.svg(pie({pp: {fx: {gray: true}}}), 600).match(/type="saturate"/g).length, 1, 'branché une seule fois');
        assert.ok(R.__ppPrepare, 'branché sur R.prepare');
    });

    await t('sans réglage : chaque type (et chaque exemple) dessine exactement comme avant', () => {
        const bad = [];
        for (const k of KINDS) {
            const s = sample(k); let a, b;
            try { PP.off = true; a = norm(R.svg(J(s), 900)); } finally { PP.off = false; }
            b = norm(R.svg(J(s), 900));
            if (a !== b) bad.push(k);
        }
        assert.deepEqual(bad, []);
    });

    await t('chaque type a les sections de Personnaliser + ; un type à venir les a aussi (rien à déclarer)', () => {
        const ids = ['pp-colors', 'pp-num', 'pp-legend', 'pp-sig', 'pp-fx', 'pp-map', 'pp-lang', 'pp-a11y'];
        ids.forEach(id => assert.ok(sec(id), id));
        const miss = [];
        for (const k of KINDS) { const s = sample(k); for (const id of ['pp-colors', 'pp-num', 'pp-sig', 'pp-fx', 'pp-lang', 'pp-a11y']) if (!secHtml(id, s)) miss.push(`${k}:${id}`);
            if (R.KINDS[k].group === 'Cartes' && !secHtml('pp-map', s)) miss.push(k + ':pp-map'); }
        assert.deepEqual(miss, []);
        R.KINDS.__futur = {label: 'Type à venir', group: 'Chiffres', render: () => ({h: 40, svg: '<rect x="0" y="0" width="40" height="40" fill="#4e79a7"/>', legend: [{label: 'A', color: '#4e79a7'}]}), options: []};
        try { const s = {kind: '__futur', o: {pp: {fx: {gray: true}, sig: {family: 'Famille DURAND'}}}};
            for (const id of ['pp-colors', 'pp-num', 'pp-legend', 'pp-sig', 'pp-fx', 'pp-lang', 'pp-a11y']) assert.ok(secHtml(id, s), id);
            const out = R.svg(s, 600); assert.match(out, /feColorMatrix type="saturate"/); assert.match(out, /Famille DURAND/);
        } finally { delete R.KINDS.__futur; }
    });

    await t('la présentation qui a quitté « Réglages » a une place dans ⚙️ Personnaliser (titre, sous-titre, source, légende, couleurs, largeur, et celle de chaque type)', () => {
        const T = ext.diagramTextes; assert.ok(T);
        const s0 = {kind: 'columns', o: {title: 'Baptêmes', subtitle: 'Tulle', source: 'Registres'}, rows: [], series: []};
        const tx = T.html(s0);
        assert.match(tx, /data-dgtx="title" data-p="text" value="Baptêmes"/); assert.match(tx, /data-dgtx="sub" data-p="text" value="Tulle"/);
        assert.match(tx, /data-dgtx="src" data-p="text" value="Registres"/); assert.match(tx, /data-dgtx="title" data-p="align"/);
        assert.match(secHtml('pp-legend', s0), /data-opt="legend"/); assert.match(secHtml('pp-colors', s0), /data-opt="palette"/); assert.match(PP.frameHtml(s0), /data-opt="width"/);
        const miss = [];
        for (const k of KINDS) { const s = sample(k), all = ['pp-colors', 'pp-num', 'pp-legend'].map(id => secHtml(id, s)).join('') + PP.frameHtml(s);
            DS.ownPresentation(k).filter(o => !o.when || o.when(s)).forEach(o => { if (!all.includes(`data-opt="${o.k}"`)) miss.push(`${k}.${o.k}`); }); }
        assert.deepEqual(miss, []);
        // et plus dans « Réglages »
        const left = KINDS.flatMap(k => DS.settingsOptions(k).filter(o => DS.PRESENTATION.includes(o.k) || (o.k === 'values' && o.label !== 'Les valeurs')).map(o => k + '.' + o.k));
        assert.deepEqual(left, []);
    });

    await t('pas deux réglages du même nom dans une même section de Personnaliser +', () => {
        const bad = [];
        for (const k of KINDS) { const s = sample(k);
            for (const id of ['pp-colors', 'pp-num', 'pp-legend', 'pp-sig', 'pp-fx', 'pp-map', 'pp-lang', 'pp-a11y', 'dgtx']) {
                const h = id === 'dgtx' ? '' : secHtml(id, s) + (id === 'pp-colors' ? '' : ''); if (!h) continue;
                const labels = [...h.matchAll(/<label class="h-dgp-row"><span>([^<]+)<\/span>|<label>([^<]+)<select|<label>([^<]+) <output>|<label class="ui-toggle"><input[^>]*><i><\/i>([^<]+)<\/label>/g)].map(m => (m[1] || m[2] || m[3] || m[4]).trim());
                const seen = new Set(); labels.forEach(l => { if (seen.has(l)) bad.push(`${k}/${id} : « ${l} »`); seen.add(l); });
            }
            const f = PP.frameHtml(s), fl = [...f.matchAll(/<span>([^<]+)<\/span>|<label>([^<]+)</g)].map(m => (m[1] || m[2]).trim()), fs2 = new Set(); fl.forEach(l => { if (fs2.has(l)) bad.push(`${k}/format : « ${l} »`); fs2.add(l); });
        }
        assert.deepEqual(bad, []);
    });

    await t('🔤 titre et sous-titre réglés chacun à part (taille, couleur, police, graisse, alignement)', () => {
        const base = R.svg(pie(), 600), out = R.svg(pie({subtitle: 'Tulle, 1850', titleAlign: 'right', tx: {title: {size: 2, color: '#aa0000', weight: 800}, sub: {align: 'left', color: '#005500', size: .8}}}), 600);
        const ttl = out.match(/<g class="dg-title">?[\s\S]*?<text[^>]*>Femmes et hommes<\/text>|<text[^>]*>Femmes et hommes<\/text>/)[0];
        assert.match(ttl, /font-size="38.4"/); assert.match(ttl, /text-anchor="end"/); assert.match(ttl, /fill="#aa0000"/); assert.match(ttl, /font-weight="800"/);
        const sub = out.match(/<text[^>]*>Tulle, 1850<\/text>/)[0];
        assert.match(sub, /text-anchor="start"/); assert.match(sub, /fill="#005500"/); assert.match(sub, /font-size="10.08"/);
        assert.match(base.match(/<text[^>]*>Femmes et hommes<\/text>/)[0], /font-size="19.2".*text-anchor="middle".*font-weight="700"/);
        assert.ok(vb(out)[1] > vb(base)[1], 'le grand titre prend sa place');
    });

    await t('🖼 format : A4 portrait, bandeau, 9:16 (en plus de 16:9, A4 paysage, carré) ; marges, bordure, ombre du cadre', () => {
        const s = pie();
        for (const [f, r] of [['a4p', 210 / 297], ['banner', 3], ['916', 9 / 16], ['a4', 297 / 210], ['169', 16 / 9], ['carre', 1]]) { const [w, h] = vb(R.svg({...s, o: {...s.o, format: f}}, 900)); assert.ok(Math.abs(w / h - r) < .02, `${f} : ${w}×${h}`); }
        const [w0, h0] = vb(R.svg(s, 600)), out = R.svg({...s, o: {...s.o, pp: {frame: {margin: 20, bw: 3, bc: '#123456', shadow: 'offset'}}}}, 600), [w1, h1] = vb(out);
        assert.equal(w1, Math.ceil(w0 + 40 + 6 + 6)); assert.equal(h1, Math.ceil(h0 + 40 + 6 + 6));
        assert.match(out, /class="dgpp-frame"[^>]*stroke="#123456" stroke-width="3"/); assert.match(out, /class="dgpp-frsh"[^>]*fill="#3b6fd8"/);
        assert.match(out, /<g class="dgpp-in" transform="translate\(23 23\)">/);
        assert.doesNotMatch(out, /class="dg-bg" width="100%"/, 'le fond du dessin ne couvre pas l’ombre du cadre');
        const soft = R.svg({...s, o: {...s.o, pp: {frame: {shadow: 'soft'}}}}, 600); assert.match(soft, /feDropShadow/);
        const fh = PP.frameHtml(s); assert.match(fh, /data-dgpp="frame.margin"/); assert.match(fh, /data-dgpp="frame.shadow"/);
        const dg = src('assets/js/heritage-diagram-donnees.js'); assert.match(dg, /diagramPersoPlus\?\.frameHtml/); for (const k of ['a4p', 'banner', '916']) assert.match(dg, new RegExp(`\\['${k}'`));
    });

    await t('✍️ signature : famille, date, source automatique, numéro de figure, image dans un coin, filigrane ; le format garde sa forme', () => {
        const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
        const s = pie({pp: {sig: {family: 'Famille LACOMBE', date: true, dateText: '6 décembre 2026', src: true, fig: '3', logo, logoPos: 'tl', logoSize: 40, wm: {on: true, text: 'Brouillon', op: 20}}}});
        const out = R.svg(s, 600);
        assert.match(out, /class="dgpp-foot"[^>]*>Famille LACOMBE · 6 décembre 2026 · Source : mes recherches<\/text>/);
        assert.match(out, />Figure 3 — Femmes et hommes</);
        assert.match(out, /<image class="dgpp-logo" href="data:image\/png;base64,[^"]+" x="10" y="10" width="40" height="40"/);
        assert.match(out, /class="dgpp-wm"[^>]*fill-opacity="0.2"[^>]*>Brouillon</);
        const own = R.svg(pie({source: 'Registres de Tulle', pp: {sig: {src: true}}}), 600); assert.doesNotMatch(own, /dgpp-foot/, 'ma source écrite : pas de source automatique en plus');
        const [w, h] = vb(R.svg({...s, o: {...s.o, format: '169'}}, 900)); assert.ok(Math.abs(w / h - 16 / 9) < .02, 'la signature est dans le format');
        // une image qui n'en est pas une n'entre pas dans le dessin
        assert.doesNotMatch(R.svg(pie({pp: {sig: {logo: 'javascript:alert(1)'}}}), 600), /dgpp-logo|javascript/);
        const wmImg = R.svg(pie({pp: {sig: {logo, logoPos: 'none', wm: {on: true, img: true}}}}), 600); assert.match(wmImg, /<image class="dgpp-wm"/); assert.doesNotMatch(wmImg, /dgpp-logo/);
    });

    await t('🎨 couleurs fixées par nom (genealogie-diagram-couleurs-noms), pour tous les diagrammes ; « ne pas les appliquer » ; mise en avant ; hachures', () => {
        assert.equal(PP.NAMED_KEY, 'genealogie-diagram-couleurs-noms');
        const before = R.svg(pie(), 600);
        PP.putNamed({'Femmes': '#ff00aa', 'hommes ': '#00aaff', 'bad': 'javascript:x'});
        try {
            assert.deepEqual(J(PP.named()), {Femmes: '#ff00aa', hommes: '#00aaff'});
            const out = R.svg(pie(), 600); assert.match(out, /#ff00aa/); assert.match(out, /#00aaff/);
            const bars = R.svg({kind: 'columns', series: [{name: 'Femmes'}, {name: 'Hommes'}], rows: [{label: '1850', s0: 3, s1: 4}], o: {}}, 600); assert.match(bars, /#ff00aa/); assert.match(bars, /#00aaff/);
            assert.equal(norm(R.svg(pie({pp: {named: false}}), 600)).replace(/^(<svg[^>]*>)<title>[^<]*<\/title><desc>[^<]*<\/desc>/, '$1'), norm(before), 'pas appliquées à ce diagramme');
            assert.match(secHtml('pp-colors', pie()), /data-dgpp-name="Femmes"[\s\S]*?value="#ff00aa"/);
        } finally { PP.putNamed({}); }
        const hl = R.svg(pie({pp: {hl: 'Hommes'}}), 600); assert.equal((hl.match(/#c8c8c8/g) || []).length >= 2, true, 'les autres en gris');
        const ser = R.svg({kind: 'line', series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [{label: '1700', s0: 3, s1: 4}, {label: '1710', s0: 5, s1: 2}], o: {pp: {hl: 'Sépultures'}}}, 600); assert.match(ser, /#c8c8c8/);
        const ht = R.svg(pie({pp: {hatch: true}}), 600); assert.match(ht, /<pattern id="dgpph\d+pt\d"/); assert.match(ht, /fill="url\(#dgpph\d+pt\d\)" data-pat="1"/);
        assert.equal(R.svg(pie({patterns: true, pp: {hatch: true}}), 600).includes('dgpph'), false, 'les motifs d’une carte de zones passent devant');
    });

    await t('🔢 nombres : décimales, séparateur, unité ; une année reste écrite telle quelle', () => {
        assert.equal(PP.fmtNum('1234.5', {dec: 1, grp: 'space'}, 'fr-FR'), '1\u00a0234,5');
        assert.equal(PP.fmtNum('1234.5', {dec: 1, grp: 'space'}, 'en-GB'), '1\u00a0234.5');
        assert.equal(PP.fmtNum('12', {dec: 2}, 'fr-FR'), '12,00');
        assert.equal(PP.fmtNum('40 %', {dec: 0, unit: ''}, 'fr-FR'), '40 %');
        assert.equal(PP.fmtNum('512', {unit: 'pers.'}, 'fr-FR'), '512 pers.');
        assert.equal(PP.fmtNum('1850', {dec: 0, grp: 'space'}, 'fr-FR'), null);
        assert.equal(PP.fmtNum('Laboureur', {dec: 0}, 'fr-FR'), null);
        assert.equal(PP.fmtNum('25000', {grp: 'none'}, 'en-GB'), '25000');
        const out = R.svg({kind: 'columns', series: [{name: 'Personnes'}], rows: [{label: 'Laboureur', s0: 64}, {label: 'Meunier', s0: 9}], o: {values: true, pp: {nf: {dec: 1}}}}, 600);
        assert.match(out, />64,0</); assert.match(out, />9,0</);
        assert.match(secHtml('pp-num', {kind: 'columns', o: {}}), /data-opt="values"/, 'les nombres écrits sur le dessin : ici, plus dans Réglages');
    });

    await t('🏷 légende : en haut, titre, ordre ; carte : nombre de classes et découpage', () => {
        const s = {kind: 'columns', series: [{name: 'Baptêmes'}, {name: 'Sépultures'}, {name: 'Mariages'}], rows: [{label: '1700', s0: 3, s1: 4, s2: 1}], o: {}};
        const top = R.svg({...s, o: {legend: 'top', pp: {legT: 'Actes', legO: 'az'}}}, 600);
        const iT = top.indexOf('class="dg-legtitle"'), iB = top.indexOf('<g transform="translate(');
        assert.ok(iT > 0 && iT < iB, 'la légende et son titre avant le dessin'); assert.match(top, /class="dg-legtitle"[^>]*>Actes</);
        const leg = re => [...re.matchAll(/rx="2" fill="[^"]+"\/><text[^>]*>([^<]+)</g)].map(m => m[1]);
        assert.deepEqual(leg(top), ['Baptêmes', 'Mariages', 'Sépultures']); assert.ok(top.indexOf('rx="2"') < iB, 'en haut');
        assert.deepEqual(leg(R.svg({...s, o: {pp: {legO: 'rev'}}}, 600)), ['Mariages', 'Sépultures', 'Baptêmes']);
        assert.deepEqual(leg(R.svg(s, 600)), ['Baptêmes', 'Sépultures', 'Mariages'], 'sans réglage : l’ordre du dessin');
        const ch = secHtml('pp-legend', {kind: 'choropleth', o: {colorMode: 'classes'}});
        assert.match(ch, /data-opt="classes"/); assert.match(ch, /data-opt="method"/);
        assert.ok(!DS.settingsOptions('choropleth').some(o => ['classes', 'method', 'breaks'].includes(o.k)), 'plus dans Réglages');
        assert.ok(DS.settingsOptions('choropleth').some(o => o.k === 'colorMode'), 'le genre de couleurs reste dans Réglages');
    });

    await t('✨ effets : ombre portée, trait à la main, vieux papier, noir et blanc', () => {
        const out = R.svg(pie({pp: {fx: {shadow: true, hand: true, handK: 5, paper: true, gray: true}}}), 600);
        assert.match(out, /feDropShadow/); assert.match(out, /feDisplacementMap[^>]*scale="5"/); assert.match(out, /class="dgpp-paper"/); assert.match(out, /type="saturate" values="0"/);
        assert.doesNotMatch(out, /class="dg-bg"[^>]*fill="#ffffff"/, 'le fond blanc laisse voir le papier');
        assert.match(R.svg(pie({format: '169', pp: {fx: {paper: true}}}), 900), /<rect class="dg-bg"[^>]*fill="none"/, 'avec un format aussi');
        assert.equal((out.match(/class="dgpp-fx"/g) || []).length, 3);
        const at = PP.headEnd(out); assert.ok(out.slice(at).startsWith('<g class="dgpp-fx"') || out.slice(at).startsWith('<defs>'), 'le fond n’est pas filtré');
    });

    await t('🧭 carte : rose des vents, étoile ; échelle en trait ou en barre (dans la flèche et l’échelle des calques)', () => {
        const north = '<svg viewBox="0 0 100 100" width="100" height="100"><g data-cq="nord" transform="translate(80 30)"><circle r="17" fill="#ffffff" fill-opacity=".72"/><g transform="rotate(4.5)"><path d="M0 -11Z" fill="#1d1d1f"/><text y="-12">N</text></g></g><g data-cq="echelle" transform="translate(10 90)"><rect x="-6" y="-14" width="60" height="20" fill="#ffffff"/><rect x="0" y="0" width="12" height="5" fill="#1d1d1f"/><rect x="12" y="0" width="12" height="5" fill="#ffffff"/><text x="0" y="-4">0</text></g></svg>';
        const rose = PP.mapMarks(north, {o: {cq: {ns: 'rose', ss: 'line'}}});
        assert.equal((rose.match(/<path d="M[^"]*Z" fill="#1d1d1f"\/>/g) || []).length, 8); assert.match(rose, /rotate\(4.5\)/);
        assert.match(rose, /<g data-cq="echelle"[^>]*><rect x="-6"[\s\S]*<path d="M0 -2V5H24V-2" fill="none"/);
        assert.equal((PP.mapMarks(north, {o: {cq: {ns: 'star'}}}).match(/<path d="M[^"]*Z" fill="#1d1d1f"\/>/g) || []).length, 4);
        assert.match(PP.mapMarks(north, {o: {cq: {ss: 'bar'}}}), /<rect x="0" y="0" width="24" height="5" fill="#1d1d1f"\/>/);
        assert.equal(PP.mapMarks(north, {o: {}}), north);
        const m = secHtml('pp-map', {kind: 'choropleth', o: {}}); assert.match(m, /data-dgpp-cq="ns"/); assert.match(m, /Zooms et îles/); assert.equal(secHtml('pp-map', pie()), '');
    });

    await t('🌐 langue du diagramme : les textes de l’app dans une autre langue, jamais les données ; xml:lang', () => {
        I18N.provide('en', {'Hommes': 'Men', 'Inconnu': 'Unknown', '_meta': {lang: 'en'}});
        const out = R.svg(pie({pp: {lang: 'en'}}), 600);
        assert.match(out, />Men</); assert.match(out, />Unknown</); assert.match(out, /xml:lang="en"/);
        assert.match(out, />Femmes et hommes</, 'le titre (à moi) n’est pas une clé : il reste');
        assert.equal(PP.trText('Hommes', 'fr'), null);
    });

    await t('♿ description écrite toute seule dans l’image (title, desc), la mienne à la place ; contraste faible signalé', () => {
        const out = R.svg(pie({pp: {fx: {shadow: true}}}), 600);
        assert.match(out, /^<svg[^>]*><title>Femmes et hommes<\/title><desc>[^<]*Femmes et hommes[^<]*3 éléments\.[^<]*Femmes \(512\)[^<]*Inconnu \(23\)/);
        assert.match(R.svg(pie({pp: {alt: 'Ma description à moi'}}), 600), /<desc>Ma description à moi<\/desc>/);
        assert.doesNotMatch(R.svg(pie({pp: {desc: false, fx: {gray: true}}}), 600), /^<svg[^>]*><title>/);
        const bad = PP.contrastIssues({o: {fg: '#eeeeee'}}, ''); assert.ok(bad.length && bad[0].r < 4.5);
        assert.deepEqual(J(PP.contrastIssues({o: {}}, '')), []);
        assert.match(secHtml('pp-a11y', pie({fg: '#dddddd'})), /Contraste faible/);
    });

    await t('taille du texte d’un type qui garde o.scale pour lui (calendrier, rose des mois…) : o.fontScale, l’échelle du type reste', () => {
        const s = sample('monthrose'); s.o = {...s.o, scale: 'linear'};
        const a = R.svg(s, 600), b = R.svg({...s, o: {...s.o, fontScale: 1.5}}, 600);
        assert.notEqual(a, b); assert.match(b, /font-size="28.8"/);
        const P = ext.diagramPerso, st = P.styles().find(x => x.id === 'archive'), sp = P.applyStyle(J(s), st);
        assert.equal(sp.o.scale, 'linear', 'l’échelle du type gardée'); assert.equal(sp.o.fontScale, 1.05);
        const sp2 = P.applyStyle({kind: 'columns', o: {}}, st); assert.equal(sp2.o.scale, 1.05); assert.equal(sp2.o.fontScale, undefined);
        assert.equal(P.cleanStyle({fontScale: 1.4, scale: 'linear'}).scale, 1.4);
        const deco = P.applyStyle({kind: 'decotree', o: {bg: '#fdf0d5'}}, st); assert.equal(deco.o.bg, '#fdf0d5', 'la couleur du fond d’un arbre décoratif gardée');
    });

    await t('écrire un réglage : o.pp propre (une valeur vide s’efface, o.pp vide disparaît) ; false gardé', () => {
        const s = {kind: 'pie', o: {}};
        PP.setPath(s, 'frame.margin', 12); assert.deepEqual(J(s.o.pp), {frame: {margin: 12}});
        PP.setPath(s, 'named', false); assert.equal(s.o.pp.named, false);
        PP.setPath(s, 'named', ''); PP.setPath(s, 'frame.margin', ''); assert.equal(s.o.pp, undefined);
    });

    await t('FAQ, export : la FAQ en parle ; l’export part de R.svg (tout y est)', () => {
        const more = src('assets/js/heritage-more.js');
        assert.match(more, /Personnaliser \+|couleurs fixées par nom/i);
        assert.match(src('assets/js/heritage-diagrams.js'), /R\(\)\.svg\(|diagramRender\.svg\(/);
    });

    await t('textes neufs : dans assets/i18n/src/diagrammes-perso-plus.tsv (8 langues) et dans en.json', () => {
        const tsv = src('assets/i18n/src/diagrammes-perso-plus.tsv').split('\n').filter(Boolean);
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const en = JSON.parse(src('assets/i18n/en.json'));
        const need = ['Couleurs fixées par nom', 'Hachures', 'Mettre en avant', 'Signature, image, filigrane', 'Effets', 'Langue du diagramme', 'Accessibilité', 'A4 portrait', 'Bandeau', 'Marges', 'Ombre du cadre', 'Titre de la légende', 'Le titre', 'Le sous-titre', 'Alignement du titre', 'Figure {n} — {t}', 'Source : mes recherches', 'Nord et échelle de la carte'];
        need.forEach(k => assert.ok(typeof en[k] === 'string' && en[k], k));
    });

    await browserPart();
    console.log(`\n${passed} ✓, ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
