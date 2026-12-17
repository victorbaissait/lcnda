#!/usr/bin/env node
/* Ω Caractères spéciaux, la suite (assets/js/app-glyphes.js, assets/css/glyphes.css ; maquette docs/design/caracteres-speciaux.html).
 *  A. Sans navigateur : une seule liste ; les listes d'avant (traitement de texte + carré, Studio) restent telles quelles en « Simple » ;
 *     aucun signe d'avant n'est perdu ; les 8 familles nouvelles ; noms des signes et recherche ; partage strict (import piégé refusé).
 *  B. Navigateur 1440 : le carré Ω est comme avant au départ (mode simple) ; ⚙️ Présentation → Complet ; recherche, clic tapé dans la
 *     case, 🕘 récents, ⭐ favori (clic droit) et ordre ; espaces visibles avec leur nom ; ✏️ famille à soi créée, partagée (code, fichier),
 *     supprimée puis ↶ Annuler, importée ; import piégé (code et fichier) refusé ; le même réglage dans le traitement de texte et le Studio.
 *  C. 390 px, thème sombre : rien ne déborde. D. Consultation 🔒 : on s'en sert, rien n'est écrit. Aucune erreur JS, jamais de alert().
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-caracteres-speciaux.js   (GLYPHES_SHOTS=dossier pour garder des captures) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const vm = require('vm');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const SHOTS = process.env.GLYPHES_SHOTS || '';
const RELIG = ['✝', '✞', '✡', '☪', '☦', '☩', '♰', '♱'];

/* ═════ A. le module, sans navigateur ═════ */
const store = {};
const sandbox = {console, setTimeout, clearTimeout, URL, Blob: class {}, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), escape, unescape,
    localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }},
    document: {body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}}}, CustomEvent: class { constructor(n) { this.type = n; } }};
sandbox.window = sandbox; sandbox.dispatchEvent = () => {};
vm.createContext(sandbox);
vm.runInContext(read('assets/js/heritage-alphabets-data.js'), sandbox);
vm.runInContext(read('assets/js/app-glyphes.js'), sandbox);
const G0 = sandbox.LCNDA_GLYPHES;
// ce qui sort du bac à sable est remis en objets de ce monde-ci (assert compare aussi les prototypes)
const plain = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const G = new Proxy(G0, {get: (o, k) => (typeof o[k] === 'function' ? (...a) => { let r; try { r = o[k](...a); } catch (e) { throw new Error(String(e && e.message)); } return r && typeof r === 'object' ? plain(r) : r; } : o[k])});

(async () => {
    await t('A. une seule liste : les trois endroits la lisent (plus de GLYPHS ni RT_GLYPH_SETS à part)', () => {
        assert.ok(G && typeof G.sets === 'function');
        const wp = read('assets/js/heritage-traitement-texte-outils.js'), st = read('assets/js/heritage-studio.js'), cr = read('assets/js/app-carres-plus.js');
        assert.match(wp, /GL\(\)\.sets\('wp'\)/); assert.ok(!/'Typographie française', '« »/.test(wp), 'plus de liste dans le traitement de texte');
        assert.match(st, /RT_GL\(\)\.sets\('studio'\)/); assert.ok(!/const RT_GLYPH_SETS = \[/.test(st), 'plus de liste dans le Studio');
        assert.match(cr, /GLY\(\)\?\.sets\?\.\('carre'\)/);
        const idx = read('index.php'); assert.ok(idx.indexOf('app-glyphes.js') > 0 && idx.indexOf('app-glyphes.js') < idx.indexOf('heritage-studio.js?v') && idx.indexOf('app-glyphes.js') < idx.indexOf('heritage-traitement-texte-outils.js'), 'chargé avant le Studio et le traitement de texte');
        assert.ok(idx.includes('assets/css/glyphes.css'));
    });
    await t('A. « Simple (comme avant) » : les familles d’avant, telles quelles', () => {
        const wp = G.sets('wp');
        assert.deepStrictEqual(wp.map(s => s[0]), ['fr', 'genea', 'old', 'acc', 'greek', 'cyr', 'money', 'sym', 'math']);
        assert.deepStrictEqual(wp.map(s => s[1]), ['Typographie française', 'Généalogie', 'Lettres et abréviations anciennes', 'Lettres accentuées', 'Grec', 'Cyrillique', 'Monnaies et chiffres', 'Symboles et flèches', 'Mathématiques']);
        assert.ok(wp[0][2].includes('\u202F') && wp[0][2].includes('\u00A0'), 'les deux espaces de la typographie');
        assert.ok(wp[2][2].includes('ſ') && wp[2][2].length > 40, 'lettres anciennes calculées depuis les langues');
        assert.deepStrictEqual(G.sets('carre').map(s => s[0]), wp.map(s => s[0]), 'le carré : la même liste que le traitement de texte');
        const st = G.sets('studio');
        assert.strictEqual(st.length, 9 + 19, '9 familles et 19 tableaux Unicode');
        assert.deepStrictEqual(st.slice(0, 9).map(s => s[0]), ['fr', 'genea', 'accents', 'lig', 'money', 'sym', 'arrows', 'math', 'greek']);
        assert.ok(st.find(s => s[0] === 'u:0x2500:0x257F')[2].includes('├'), 'tableau Unicode calculé');
        assert.strictEqual(G.mode(), 'simple', 'au départ : simple');
    });
    await t('A. rien n’est perdu : chaque signe des deux listes d’avant est dans une famille du mode complet', () => {
        const all = new Set(G.FAMILIES.flatMap(f => (f.subs ? f.subs().flatMap(s => s.chars) : f.chars())));
        const lost = [...G.legacy('wp'), ...G.legacy('studio').filter(s => !s[0].startsWith('u:'))].flatMap(s => s[2]).filter(c => !all.has(c));
        assert.deepStrictEqual(lost, []);
        assert.ok(G.families({all: true}).filter(f => f.group === 'curious').length === 19, 'les tableaux Unicode du Studio restent (pour les curieux)');
    });
    await t('A. les 8 familles nouvelles, rangées par groupes, sans signe religieux ajouté', () => {
        const nw = G.FAMILIES.filter(f => f.isNew).map(f => f.key);
        assert.deepStrictEqual(Array.from(nw).sort(), ['acte', 'alpha', 'api', 'arbre', 'espaces', 'expo', 'langues', 'poids']);
        for (const g of ['fr', 'genea', 'lang', 'signs']) assert.ok(G.FAMILIES.some(f => f.group === g), g);
        assert.ok(G.charsOf('acte').includes('[illisible]') && G.charsOf('acte').includes('‸'));
        assert.ok(G.charsOf('expo').includes('Mᵐᵉ') && G.charsOf('expo').includes('ᵃ'));
        assert.ok(G.charsOf('poids').includes('℔') && G.charsOf('poids').includes('₶') && G.charsOf('poids').includes('l. s. d.'));
        assert.ok(G.charsOf('langues').includes("c'h"), 'Breton au départ');
        const subs = G.FAMILIES.find(f => f.key === 'langues').subs().map(s => s.id); for (const l of ['br', 'oc', 'ca', 'co', 'pl', 'it', 'de']) assert.ok(subs.includes(l), 'langue ' + l);
        const sc = G.FAMILIES.find(f => f.key === 'alpha').subs(); assert.deepStrictEqual(Array.from(sc, s => s.id), ['he', 'ar', 'hy', 'ka']); assert.ok(sc.every(s => s.chars.length >= 20));
        assert.ok(G.charsOf('api').includes('ʃ') && G.charsOf('arbre').includes('├── '));
        assert.ok(G.charsOf('espaces').includes('\u202F') && G.charsOf('espaces').includes('\u00AD'));
        const added = nw.flatMap(k => G.charsOf(k)); assert.deepStrictEqual(Array.from(added.filter(c => RELIG.includes(c))), [], 'pas de signe religieux ajouté');
    });
    await t('A. le nom des signes et la recherche par le nom', () => {
        assert.strictEqual(G.name('⚭'), 'marié'); assert.strictEqual(G.name('\u202F'), 'espace fine insécable (avant ; : ! ? »)'); assert.strictEqual(G.name('ᵃ'), 'a en exposant');
        assert.match(G.label('—'), /tiret long.*U\+2014/);
        const s = q => G.search(q);
        assert.ok(s('marié').includes('⚭') && s('marié').includes('∞'), 'marié');
        assert.strictEqual(s('tiret long')[0], '—');
        assert.ok(s('livre').includes('℔') && s('livre').includes('₶'), 'livre');
        assert.ok(s('sœur').includes('œ') && s('soeur').includes('œ'), 'sœur');
        assert.ok(s('Madame').includes('Mᵐᵉ'));
        assert.deepStrictEqual(s('U+2020'), ['†']);
        assert.deepStrictEqual(s(''), []);
    });
    await t('A. partage strict : un vrai code passe ; tout le reste est refusé, jamais de HTML', () => {
        const code = G.codeOf({name: 'Mes signes des registres de Valombre', items: ['⚭', 'Vᵛᵉ', '[illisible]', 'feu Jean']});
        assert.ok(code.startsWith('LCNDA-GLYPHES-1:'));
        assert.deepStrictEqual(JSON.parse(JSON.stringify(G.parseShared(code))), {name: 'Mes signes des registres de Valombre', items: ['⚭', 'Vᵛᵉ', '[illisible]', 'feu Jean']});
        assert.strictEqual(G.parseShared(JSON.stringify({lcnda: 'glyphes', v: 1, name: 'MAZAUD', items: ['†']})).name, 'MAZAUD', 'le fichier JSON aussi');
        const enc = o => 'LCNDA-GLYPHES-1:' + Buffer.from(JSON.stringify(o), 'utf8').toString('base64');
        const traps = [enc({lcnda: 'glyphes', v: 1, name: 'x', items: ['<img src=x onerror=alert(1)>']}), enc({lcnda: 'glyphes', v: 1, name: '<script>alert(1)</script>', items: ['†']}),
            enc({lcnda: 'glyphes', v: 1, name: 'x', items: ['†'], html: '<b>'}), enc({lcnda: 'glyphes', v: 1, name: 'x', items: ['javascript:alert(1)']}), enc({lcnda: 'carre', v: 1, name: 'x', items: ['†']}),
            enc({lcnda: 'glyphes', v: 1, name: 'x', items: ['a'.repeat(40)]}), enc({lcnda: 'glyphes', v: 1, name: 'x', items: Array.from({length: 250}, (_, i) => String(i))}), enc({lcnda: 'glyphes', v: 1, name: 'x', items: []}),
            'LCNDA-GLYPHES-1:%%%pas-du-base64', '{pas du json', 'x'.repeat(30000), '', JSON.stringify([1, 2]), JSON.stringify({lcnda: 'glyphes', v: 1, name: 'x', items: [{toString: 1}]})];
        traps.forEach((c, i) => assert.throws(() => G.parseShared(c), e => e instanceof Error && e.message.length > 5, 'piège ' + i));
    });

    /* ═════ B. dans le navigateur ═════ */
    if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); console.log(`${fails ? '✗' : '✓'} caractères spéciaux : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-glyphes-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Jeanne','LACOMBE','female','deceased'),('Louis','DURAND','male','deceased')");
$pdo->exec("INSERT INTO media(title,media_type,filename,thumbnail) VALUES('Portrait','image','portrait.png','portrait.png')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    fs.writeFileSync(path.join(tmp, 'media', 'portrait.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64')); // une image d’essai (1 point) pour le Studio
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = (p, tag) => {
        p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
        p.on('dialog', d => { errs.push(`${tag} : dialogue du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
    };
    const ready = p => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_GLYPHES && window.LCNDA_EXT?.carres?.plus && window.LCNDA_APPARENCE?.topbarSetShown && document.getElementById('tb-go-act_caracteres'), null, {timeout: 30000});
    const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, n + '.png')}); } };
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-reglages-presentation', 'old'); } catch (_) {} });
        const p = await ctx.newPage(); watch(p, '1440');
        await p.goto(base); await ready(p); await sleep(1200);
        const closePops = () => p.evaluate(() => { window.LCNDA_EXT.carres.closePop(false); document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); }); }).then(() => sleep(200));
        await p.evaluate(() => window.LCNDA_APPARENCE.topbarSetShown('act_caracteres', true)); await sleep(400);
        const openSq = () => p.evaluate(() => document.getElementById('tb-go-act_caracteres').click()).then(() => sleep(400));
        const POP = '.lc-cr-p-chars';
        const prefs = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-glyphes') || 'null'));
        const toastText = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | '));

        await t('B. au départ, le carré Ω est comme avant : une liste, des boutons, rien d’autre (et ⚙️ pour changer)', async () => {
            await p.evaluate(() => { const i = document.createElement('input'); i.id = 't-char'; document.body.appendChild(i); i.focus(); });
            await openSq();
            const r = await p.evaluate(sel => { const el = document.querySelector(sel); return {opts: [...el.querySelectorAll('[data-cr-gs] option')].map(o => o.value), keys: [...el.querySelectorAll('.lc-cr-glyphs [data-cr-ch]')].map(b => b.dataset.crCh), full: !!el.querySelector('[data-gl-view]'), search: !!el.querySelector('input[type=search]'), cfg: !!el.querySelector('[data-cr-glcfg]'), sel: el.querySelector('[data-cr-gs]').value}; }, POP);
            assert.deepStrictEqual(r.opts, ['fr', 'genea', 'old', 'acc', 'greek', 'cyr', 'money', 'sym', 'math'], 'les 9 familles d’avant');
            assert.strictEqual(r.sel, 'genea', 'Généalogie d’abord, comme avant');
            assert.ok(r.keys.length > 20 && !r.full && !r.search && r.cfg, JSON.stringify(r));
            assert.deepStrictEqual(r.keys.filter(c => RELIG.includes(c) || !c.trim()), [], 'ni signe religieux ni espace invisible');
            await p.click(`${POP} .lc-cr-glyphs [data-cr-ch]`); await sleep(200);
            assert.ok((await p.$eval('#t-char', e => e.value)).length >= 1, 'tapé dans la case');
            assert.strictEqual(await prefs(), null, 'rien d’écrit en mode simple');
            await shot(p, '1-simple');
        });

        await t('B. ⚙️ Présentation : Simple / Complet avec leurs ✓ · ✗, réglages avancés ; Complet d’un clic', async () => {
            await p.click(`${POP} [data-cr-glcfg]`); await sleep(300);
            const r = await p.evaluate(sel => { const el = document.querySelector(sel); return {modes: [...el.querySelectorAll('[data-gl-mode]')].map(b => b.dataset.glMode + (b.classList.contains('is-active') ? '*' : '')), pc: [...el.querySelectorAll('.lc-gl-pc')].map(x => x.textContent), adv: !!el.querySelector('[data-gl-adv] [data-gl-add="acte"]')}; }, POP);
            assert.deepStrictEqual(r.modes, ['simple*', 'complet']);
            assert.ok(r.pc.length === 2 && r.pc.every(x => x.includes('✓') && x.includes('✗')), 'chaque option a sa ligne ✓ · ✗');
            assert.ok(r.adv, 'en simple : on peut ajouter les familles nouvelles');
            await shot(p, '2-reglages');
            await p.click(`${POP} [data-gl-mode="complet"]`); await sleep(200);
            assert.strictEqual((await prefs()).mode, 'complet');
            await p.click(`${POP} [data-gl-back]`); await sleep(300);
            const f = await p.evaluate(sel => { const el = document.querySelector(sel); return {full: !!el.querySelector('[data-gl-view="full"]'), groups: [...el.querySelectorAll('[data-gl-fam] optgroup')].map(g => g.label), fam: el.querySelector('[data-gl-fam]').value, keys: [...el.querySelectorAll('[data-gl-body] [data-gl]')].map(b => b.dataset.gl)}; }, POP);
            assert.ok(f.full, 'le panneau complet');
            assert.deepStrictEqual(f.groups, ['Écrire en français', 'Généalogie et vieux papiers', 'Langues et alphabets', 'Chiffres, signes, dessins']);
            assert.strictEqual(f.fam, 'acte'); assert.ok(f.keys.includes('[illisible]') && f.keys.includes('‸'), '✍️ Transcrire un acte');
        });

        await t('B. complet : 🔎 par le nom, clic tapé dans la case, 🕘 récents, nom au survol', async () => {
            await p.focus('#t-char'); await p.evaluate(() => { document.getElementById('t-char').value = ''; });
            await p.fill(`${POP} [data-gl-q]`, 'marié'); await sleep(250);
            const res = await p.$$eval(`${POP} [data-gl-body] [data-gl]`, b => b.map(x => x.dataset.gl));
            assert.ok(res.includes('⚭') && res.includes('∞'), res.join(' '));
            assert.match(await p.$eval(`${POP} [data-gl="⚭"]`, b => b.title), /marié/);
            await p.click(`${POP} [data-gl="⚭"]`); await sleep(250);
            assert.strictEqual(await p.$eval('#t-char', e => e.value), '⚭');
            await p.fill(`${POP} [data-gl-q]`, ''); await sleep(250);
            assert.deepStrictEqual((await prefs()).rec, ['⚭']);
            assert.ok(await p.evaluate(sel => [...document.querySelectorAll(`${sel} .lc-gl-lab`)].some(l => /Récents/.test(l.textContent)), POP), '🕘 Récents');
        });

        await t('B. ⭐ favori au clic droit, ← → pour l’ordre, retrait avec ↶ Annuler', async () => {
            await p.selectOption(`${POP} [data-gl-fam]`, 'genea'); await sleep(200);
            await p.click(`${POP} [data-gl-body] .lc-gl-keys:last-of-type [data-gl="†"]`, {button: 'right'}); await sleep(200);
            assert.ok(await p.$eval(`${POP} [data-gl-menu]`, m => !m.hidden && /décédé/.test(m.textContent)), 'le menu montre le nom');
            await p.click(`${POP} [data-gl-fav]`); await sleep(200);
            await p.click(`${POP} [data-gl-body] .lc-gl-keys:last-of-type [data-gl="°"]`, {button: 'right'}); await sleep(150); await p.click(`${POP} [data-gl-fav]`); await sleep(200);
            assert.deepStrictEqual((await prefs()).fav, ['†', '°']);
            await p.click(`${POP} [data-gl-body] [data-gl="°"]`, {button: 'right'}); await sleep(150); await p.click(`${POP} [data-gl-mv="-1"]`); await sleep(200);
            assert.deepStrictEqual((await prefs()).fav, ['°', '†'], 'remis dans l’ordre');
            assert.ok(await p.$(`${POP} .lc-gl-k.is-fav`), '★ sur la touche');
            await p.click(`${POP} [data-gl-mx]`); await sleep(100);
            await p.click(`${POP} [data-gl-body] [data-gl="°"]`, {button: 'right'}); await sleep(150); await p.click(`${POP} [data-gl-fav]`); await sleep(250);
            assert.deepStrictEqual((await prefs()).fav, ['†']);
            await p.evaluate(() => [...document.querySelectorAll('.toast button')].filter(b => /Annuler/.test(b.textContent)).pop()?.click()); await sleep(400);
            assert.deepStrictEqual((await prefs()).fav, ['°', '†'], '↶ Annuler remet le favori');
            await shot(p, '3-complet');
        });

        await t('B. ␣ Espaces spéciales : chaque bouton porte son nom (plus d’espace invisible)', async () => {
            await p.selectOption(`${POP} [data-gl-fam]`, 'espaces'); await sleep(200);
            const sp = await p.$$eval(`${POP} [data-gl-body] .lc-gl-keys:last-of-type .lc-gl-k`, b => b.map(x => ({sp: x.classList.contains('is-sp'), txt: x.textContent.trim(), w: x.getBoundingClientRect().width})));
            assert.ok(sp.length >= 8 && sp.filter(x => x.txt !== '‑').every(x => x.sp && x.txt.length >= 3 && x.w > 30), JSON.stringify(sp)); // ‑ (trait d’union insécable) se voit : son nom au survol
            assert.ok(sp.some(x => x.txt === 'fine insécable'));
            await p.selectOption(`${POP} [data-gl-fam]`, 'langues'); await sleep(200);
            await p.click(`${POP} [data-gl-sub="ca"]`); await sleep(200);
            assert.ok((await p.$$eval(`${POP} [data-gl-body] [data-gl]`, b => b.map(x => x.dataset.gl))).includes('l·l'), 'catalan : l·l');
            assert.strictEqual((await prefs()).lang, 'ca');
        });

        let code = '';
        await t('B. ✏️ une famille à soi : créée, ordonnée, montrée en haut du menu, partagée par code et par fichier', async () => {
            await p.click(`${POP} [data-gl-mine]`); await sleep(200);
            await p.click(`${POP} [data-gl-newfam]`); await sleep(200);
            await p.fill(`${POP} [data-gl-name]`, 'Mes signes des registres de Valombre');
            for (const v of ['[illisible]', 'feu Jean', 'Vᵛᵉ']) { await p.fill(`${POP} [data-gl-new]`, v); await p.press(`${POP} [data-gl-new]`, 'Enter'); await sleep(120); }
            await p.fill(`${POP} [data-gl-new]`, 'marié'); await sleep(250);
            await p.click(`${POP} [data-gl-sugg] [data-gl-put="⚭"]`); await sleep(150);
            await p.click(`${POP} [data-gl-emv="-1"][data-i="3"]`); await sleep(150);
            assert.deepStrictEqual(await p.$$eval(`${POP} .lc-gl-chip b`, b => b.map(x => x.textContent)), ['[illisible]', 'feu Jean', '⚭', 'Vᵛᵉ']);
            await p.fill(`${POP} [data-gl-new]`, '<b>gras</b>'); await p.click(`${POP} [data-gl-addok]`); await sleep(150);
            assert.strictEqual(await p.$$eval(`${POP} .lc-gl-chip`, c => c.length), 4, 'une balise ne passe pas');
            await p.click(`${POP} [data-gl-save]`); await sleep(300);
            const pr = await prefs(); assert.strictEqual(pr.mine.length, 1); assert.deepStrictEqual(pr.mine[0].items, ['[illisible]', 'feu Jean', '⚭', 'Vᵛᵉ']);
            await p.click(`${POP} [data-gl-share]`); await sleep(200);
            code = await p.$eval(`${POP} [data-gl-code]`, e => e.value); assert.ok(code.startsWith('LCNDA-GLYPHES-1:'));
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click(`${POP} [data-gl-file]`)]);
            assert.match(dl.suggestedFilename(), /\.lcnda-glyphes$/);
            const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); assert.deepStrictEqual(Object.keys(file).sort(), ['items', 'lcnda', 'name', 'v']);
            await p.click(`${POP} [data-gl-back]`); await sleep(150); await p.click(`${POP} [data-gl-back]`); await sleep(250);
            const top = await p.evaluate(sel => { const g = document.querySelector(`${sel} [data-gl-fam] optgroup`); return {label: g.label, opt: g.querySelector('option').textContent, cur: document.querySelector(`${sel} [data-gl-fam]`).value}; }, POP);
            assert.strictEqual(top.label, '✏️ Mes familles'); assert.match(top.opt, /Valombre/); assert.match(top.cur, /^p:/, 'ouverte sur la nouvelle famille');
            await p.focus('#t-char'); await p.evaluate(() => { document.getElementById('t-char').value = ''; });
            await p.click(`${POP} [data-gl-body] [data-gl="feu Jean"]`); await sleep(200);
            assert.strictEqual(await p.$eval('#t-char', e => e.value), 'feu Jean', 'un petit mot tapé d’un clic');
        });

        await t('B. 🗑 supprimer → ↶ Annuler ; 📥 ajouter une famille reçue ; import piégé (code, fichier) refusé', async () => {
            await p.click(`${POP} [data-gl-mine]`); await sleep(200);
            await p.click(`${POP} [data-gl-del]`); await sleep(250);
            assert.strictEqual((await prefs()).mine.length, 0);
            await p.evaluate(() => [...document.querySelectorAll('.toast button')].filter(b => /Annuler/.test(b.textContent)).pop()?.click()); await sleep(400);
            assert.strictEqual((await prefs()).mine.length, 1, '↶ Annuler la remet');
            await p.click(`${POP} [data-gl-back]`); await sleep(150); await p.click(`${POP} [data-gl-mine]`); await sleep(200);
            await p.click(`${POP} [data-gl-imp]`); await sleep(200);
            await p.fill(`${POP} [data-gl-icode]`, code); await p.click(`${POP} [data-gl-iok]`); await sleep(300);
            assert.strictEqual((await prefs()).mine.length, 2, 'la famille reçue est ajoutée');
            const trap = 'LCNDA-GLYPHES-1:' + Buffer.from(JSON.stringify({lcnda: 'glyphes', v: 1, name: 'Piège', items: ['<img src=x onerror="window.__pwn=1">']}), 'utf8').toString('base64');
            await p.click(`${POP} [data-gl-imp]`); await sleep(200);
            await p.fill(`${POP} [data-gl-icode]`, trap); await p.click(`${POP} [data-gl-iok]`); await sleep(300);
            assert.match(await toastText(), /Refusé/); assert.strictEqual((await prefs()).mine.length, 2, 'rien ajouté');
            const f = path.join(tmp, 'piege.lcnda-glyphes'); fs.writeFileSync(f, JSON.stringify({lcnda: 'glyphes', v: 1, name: 'Piège', items: ['†'], script: 'alert(1)'}));
            await p.setInputFiles(`${POP} [data-gl-ifile]`, f); await sleep(500);
            assert.strictEqual((await prefs()).mine.length, 2, 'fichier piégé refusé');
            assert.strictEqual(await p.evaluate(() => window.__pwn || 0), 0, 'aucun HTML exécuté');
            await p.click(`${POP} [data-gl-back]`); await sleep(150); await p.click(`${POP} [data-gl-back]`); await sleep(200);
        });

        await t('B. le même réglage dans le traitement de texte : panneau complet, clic posé dans le texte ; retour en Simple', async () => {
            await closePops();
            await p.evaluate(async () => { const ed = await window.LCNDA_EXT.openTextDoc({name: 'Notes MAZAUD', data: {sections: [{html: '<p data-st="normal">Pierre MAZAUD </p>'}], comments: []}}); await new Promise(r => setTimeout(r, 900)); ed.focusEnd?.(false); ed.run('chars'); await new Promise(r => setTimeout(r, 700)); });
            const D = 'dialog[open] [data-wp-glh]';
            await p.waitForSelector(`${D} [data-gl-view="full"]`, {timeout: 8000});
            await p.selectOption(`${D} [data-gl-fam]`, 'genea'); await sleep(200);
            await p.click(`${D} [data-gl-body] .lc-gl-keys:last-of-type [data-gl="⚭"]`); await sleep(400);
            assert.ok(await p.evaluate(() => /⚭/.test(window.LCNDA_EXT.textDocKit.current.$('.wp-body')?.textContent || document.querySelector('.wp-body')?.textContent || '')), '⚭ dans le texte');
            await p.click(`${D} [data-gl-cfg]`); await sleep(200); await p.click(`${D} [data-gl-mode="simple"]`); await sleep(150); await p.click(`${D} [data-gl-back]`); await sleep(300);
            const r = await p.evaluate(d => ({opts: [...document.querySelectorAll(`${d} [data-set] option`)].map(o => o.value), keys: document.querySelectorAll(`${d} [data-list] [data-g]`).length, sp: [...document.querySelectorAll(`${d} [data-list] .wp-glyph-sp`)].map(b => b.textContent)}), D);
            assert.deepStrictEqual(r.opts.slice(0, 9), ['fr', 'genea', 'old', 'acc', 'greek', 'cyr', 'money', 'sym', 'math'], 'la fenêtre d’avant');
            assert.ok(r.keys > 20);
            assert.strictEqual((await prefs()).mode, 'simple');
            await p.selectOption(`${D} [data-set]`, 'fr'); await sleep(200);
            const sp = await p.$$eval(`${D} [data-list] .wp-glyph-sp`, b => b.map(x => x.textContent));
            assert.deepStrictEqual(sp, ['fine insécable', 'insécable'], 'les espaces portent leur nom');
            await closePops();
        });

        await t('B. et dans le Studio (Ω Glyphes) : simple comme avant, complet partagé', async () => {
            await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const S = window.LCNDA_APP.state; S.lightboxMedia = [{id: 1, filename: 'portrait.png', title: 'Portrait', media_type: 'image'}]; S.lightboxIndex = 0; window.LCNDA_EXT.openRetouch('', null, {advanced: true}); });
            const D = 'dialog.h-retouch';
            await p.waitForSelector(`${D} [data-rt-canvas]`, {timeout: 15000}); await sleep(500);
            await p.evaluate(d => { document.querySelector(`${d} [data-rt-tab="char"]`)?.click(); document.querySelector(`${d} [data-rt-chpage="glyph"]`)?.click(); }, D); await sleep(300);
            const s = await p.evaluate(d => ({simple: !document.querySelector(`${d} [data-rt-glsimple]`).hidden, vals: [...document.querySelectorAll(`${d} [data-rt-glset] option`)].map(o => o.value), keys: document.querySelectorAll(`${d} [data-rt-glgrid] [data-rt-gl]`).length}), D);
            const before = await p.evaluate(() => window.LCNDA_GLYPHES.legacyStudio().map(x => x[0])), added = ((await prefs()) || {}).add || [];
            assert.strictEqual(s.simple, true); assert.strictEqual(before.length, 28);
            assert.deepStrictEqual(s.vals.slice(0, 28), before, 'les 28 jeux d’avant, dans le même ordre');
            assert.deepStrictEqual(s.vals.slice(28), added, 'puis seulement les familles cochées dans les réglages avancés');
            assert.ok(s.keys > 20);
            await p.evaluate(d => document.querySelector(`${d} [data-rt-glcfg]`).click(), D); await sleep(200);
            await p.evaluate(d => document.querySelector(`${d} [data-rt-glfull] [data-gl-mode="complet"]`).click(), D); await sleep(150);
            await p.evaluate(d => document.querySelector(`${d} [data-rt-glfull] [data-gl-back]`).click(), D); await sleep(300);
            const f = await p.evaluate(d => ({full: !!document.querySelector(`${d} [data-rt-glfull]:not([hidden]) [data-gl-view="full"]`), mine: [...document.querySelectorAll(`${d} [data-gl-fam] optgroup`)].map(g => g.label)[0], simpleHidden: document.querySelector(`${d} [data-rt-glsimple]`).hidden}), D);
            assert.deepStrictEqual(f, {full: true, mine: '✏️ Mes familles', simpleHidden: true}, 'les familles à soi aussi dans le Studio');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); })); await sleep(300);
        });
        await p.evaluate(() => document.getElementById('t-char')?.remove());

        await t('C. 390 px, thème sombre : le panneau complet et les réglages ne débordent pas', async () => {
            const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            const q = await c2.newPage(); watch(q, '390');
            await q.goto(base); await ready(q); await sleep(800);
            await q.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); localStorage.setItem('genealogie-glyphes', JSON.stringify({mode: 'complet', fav: ['⚭', '†', 'Mᵐᵉ'], rec: ['°', '[illisible]'], fam: 'espaces'})); window.LCNDA_APPARENCE.topbarSetShown('act_caracteres', true); }); await sleep(1500);
            await q.evaluate(() => document.getElementById('tb-go-act_caracteres').click()); await sleep(500);
            const m = () => q.evaluate(() => { const el = document.querySelector('.lc-cr-p-chars'), r = el.getBoundingClientRect(), inner = [...el.querySelectorAll('.lc-gl *')].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect().right);
                return {dark: document.documentElement.dataset.theme, page: document.documentElement.scrollWidth - innerWidth, popRight: Math.round(r.right - innerWidth), pop: el.scrollWidth - el.clientWidth, inner: Math.round(Math.max(...inner) - r.right), full: !!el.querySelector('[data-gl-view]')}; });
            const a = await m();
            assert.strictEqual(a.dark, 'dark'); assert.ok(a.full, 'complet');
            assert.ok(a.page <= 0 && a.popRight <= 0 && a.pop <= 1 && a.inner <= 1, JSON.stringify(a));
            if (SHOTS) await q.screenshot({path: path.join(SHOTS, '4-390-sombre.png')});
            await q.click('.lc-cr-p-chars [data-gl-cfg]'); await sleep(200); await q.click('.lc-cr-p-chars [data-gl-adv] summary'); await sleep(200);
            const b = await m(); assert.ok(b.page <= 0 && b.popRight <= 0 && b.pop <= 1 && b.inner <= 1, 'réglages : ' + JSON.stringify(b));
            if (SHOTS) await q.screenshot({path: path.join(SHOTS, '5-390-reglages.png')});
            await c2.close();
        });

        await t('D. consultation 🔒 : on s’en sert, rien n’est écrit (récents, favoris, familles)', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-glyphes', JSON.stringify({mode: 'complet', fam: 'genea'})));
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_GLYPHES && document.body.classList.contains('is-kiosk') && document.getElementById('tb-go-act_caracteres'), null, {timeout: 30000}); await sleep(1200);
                const before = await p.evaluate(() => localStorage.getItem('genealogie-glyphes'));
                await openSq();
                await p.click(`${POP} [data-gl-body] [data-gl="⚭"]`); await sleep(250);
                assert.ok(await p.evaluate(sel => [...document.querySelectorAll(`${sel} .lc-gl-lab`)].some(l => /Récents/.test(l.textContent)), POP), 'les récents vivent le temps de la page');
                await p.click(`${POP} [data-gl-body] [data-gl="†"]`, {button: 'right'}); await sleep(150); await p.click(`${POP} [data-gl-fav]`); await sleep(250);
                assert.match(await toastText(), /consultation/i);
                await p.click(`${POP} [data-gl-mine]`); await sleep(200); await p.click(`${POP} [data-gl-newfam]`); await sleep(200);
                assert.ok(!(await p.$(`${POP} [data-gl-name]`)), 'pas de création');
                assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-glyphes')), before, 'rien d’écrit');
            } finally { kioskOn(false); }
            await closePops();
        });

        await t('aucune erreur JS, jamais de alert() / confirm() / prompt()', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
    }
    console.log(`${fails ? '✗' : '✓'} caractères spéciaux : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
