'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Couleurs qui se lisent mal : node tests/test-contraste-couleurs.js
 *  1. les sources : UNE seule fonction de contraste (contrastRatio, seuil CONTRAST_MIN = 4,5) pour « ✎ Mes thèmes » et
 *     l'avertissement sous « Couleur principale » ; les chiffres des stats en couleur de palette passent par .stats-ink ;
 *  2. le navigateur (Playwright ; sinon sauté) :
 *     - Réglages → Apparence (ancienne et nouvelle présentation) : Preset « Sombre » + #0066cc → « ⚠️ Sur ce fond, cette couleur
 *       se lit mal (contraste 2,8 : il faut 4,5). » ; « Prendre la couleur du thème » remet #4d9fff (K2, « ✓ Enregistré »),
 *       ↶ Annuler la remet, l'avertissement suit tout seul (Preset, couleur), un clic sur la phrase n'ouvre pas le choix de
 *       couleur, gardé après rechargement, 390 px sans débordement ;
 *     - Graphiques → Statistiques en sombre : les chiffres écrits dans une couleur de la palette ≥ 4,5:1 (les 40 couleurs de départ
 *       + des couleurs foncées au hasard), les barres gardent la couleur choisie, en clair le chiffre est foncé jusqu’à 4,5:1 ; les étiquettes des
 *       nuages de mots lisibles en sombre ;
 *     - aucune erreur (pageerror, console.error, réponse 4xx/5xx).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${count} réussis, ${failed} en échec`); process.exit(failed ? 1 : 0); };

(async () => {
    /* ═════ 1. les sources ═════ */
    await t('une seule fonction de contraste, partagée par « ✎ Mes thèmes » et « Couleur principale »', () => {
        const src = read('assets/js/app.js');
        assert.equal((src.match(/const contrastRatio=/g) || []).length, 1);
        assert.match(src, /const CONTRAST_MIN=4\.5;/);
        assert.match(src, /const lum=contrastLum,ratio=contrastRatio;/, '« ✎ Mes thèmes » reprend la fonction commune');
        assert.match(src, /ratio\(ink,o\[k\]\)<CONTRAST_MIN/);
        assert.match(src, /contrastRatio\(blue,c\)/, 'l’avertissement utilise la même fonction');
        assert.doesNotMatch(src, /<strong style="color:\$\{palette/, 'chiffre de stat écrit en couleur de palette sans .stats-ink');
        const css = read('assets/css/app.css');
        assert.match(css, /\.stats-ink \{ color: var\(--stat-c, inherit\); \}/);
        assert.match(css, /:root\[data-theme="dark"\] \.stats-ink \{ color: oklch\(from var\(--stat-c\) max\(l, \.75\) c h\); \}/);
        assert.match(css, /\.ui-hint\.is-warn/);
        assert.match(read('assets/js/heritage-more.js'), /Sur ce fond, cette couleur se lit mal/, 'entrée de la FAQ');
    });

    /* un écran qui écrit « var(--fond-doux, #eef0f4) » sans que ce nom existe garde son secours clair en thème sombre : texte clair sur fond clair */
    await t('thème sombre : chaque couleur demandée par un écran existe, ou son secours se lit aussi en sombre', () => {
        const dir = path.join(root, 'assets/css'), css = fs.readdirSync(dir).filter(f => f.endsWith('.css') && !/^(apparence-traits|designs-gen)\.css$/.test(f)).map(f => [f, read('assets/css/' + f).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))]);
        const js = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js')).map(f => read('assets/js/' + f)).join('\n'), tout = css.map(x => x[1]).join('\n') + js;
        const noms = new Set([...tout.matchAll(/(?<!var\(\s*)(--[a-zA-Z][\w-]*)\s*['"`]?\s*[:,]/g)].map(m => m[1]));
        const lum = h => { const c = h.length === 4 ? h.slice(1).replace(/./g, x => x + x) : h.slice(1, 7), [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
        const rates = [];
        css.forEach(([f, src]) => { for (const m of src.matchAll(/(?<![-\w])(background|background-color|color|fill)\s*:\s*var\((--[a-zA-Z][\w-]*)\s*,\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\s*\)/g)) {
            if (noms.has(m[2]) || /^--(person-badge|lc-|battue-|mt-i-|gender-|td-|apa-|cv-)/.test(m[2])) continue; // des couleurs que l'on choisit soi-même, par paires
            const i = src.lastIndexOf('{', m.index), regle = src.slice(i + 1, src.indexOf('}', m.index)); if (/background(-color)?\s*:\s*var\([^)]*#/.test(regle) && /(?<![-\w])color\s*:\s*var\(--(?!ink|muted|white|paper)[^)]*#/.test(regle)) continue; // le fond et le texte vont ensemble : ils se lisent dans les deux thèmes
            const l = lum(m[3]); if (m[1].startsWith('background') ? l > .55 : l < .12) rates.push(`${f}:${src.slice(0, m.index).split('\n').length} ${m[1]}: ${m[2]} (secours ${m[3]})`);
        } });
        assert.deepEqual(rates, [], 'à définir dans :root[data-theme="dark"] (app.css)');
        // une couleur de FOND (gris foncé en sombre) prise pour écrire : invisible en sombre
        const FOND = /(?<![-\w])color\s*:\s*var\(--(soft|soft-bg|grey-bg|grey-soft|blue-bg|blue-soft|green-bg|yel-bg|yellow-soft|soft-yellow|paper-soft|accent-soft|parch)\b/g;
        const ecrits = [...css, ['assets/js', js]].flatMap(([f, src]) => [...src.matchAll(FOND)].map(m => `${f}:${src.slice(0, m.index).split('\n').length} ${m[0]}`));
        assert.deepEqual(ecrits, [], 'un texte écrit avec une couleur de fond : prends var(--ink) ou var(--muted)');
    });

    /* le bleu de l'app est foncé en clair, clair en sombre : le texte écrit dessus prend --on-blue (ou --on-blue-bright), jamais un blanc écrit en dur */
    const blocs = src => [...src.matchAll(/\{([^{}]{0,900})\}/g)].map(m => { const d = Math.max(...['{', '}', ';', '`'].map(c => src.lastIndexOf(c, m.index - 1))); return {sel: src.slice(d + 1, m.index).replace(/\s+/g, ' ').trim(), corps: m[1], ligne: src.slice(0, m.index).split('\n').length}; });
    const feuilles = () => [...fs.readdirSync(path.join(root, 'assets/css')).filter(f => f.endsWith('.css') && !/^(apparence-traits|designs-gen)\.css$/.test(f)).map(f => 'assets/css/' + f), ...fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js') && !/\.min\./.test(f)).map(f => 'assets/js/' + f)]
        .map(f => [f, blocs(read(f).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')))]);
    await t('le texte écrit sur le bleu de l’app prend la couleur qui s’y lit, jamais un blanc écrit en dur', () => {
        // le bleu de l'app, et celui que chaque outil ou page à part s'est donné (clair, lui aussi, en sombre)
        const BLEU = /background(-color)?\s*:\s*var\(--(blue|blue-bright|(ui|sw|xl|wp|cm|qn|cv|fam|fs|tw|gl|jcs)-blue|bp-sought|(cv|gia|i2b|i3)-shadow)\s*(,[^)]*)?\)/, BLANC = /(?<![-\w])color\s*:\s*(#fff(fff)?|white|rgba\(255, ?255, ?255[^)]*\))(?![-\w])/i;
        const l = feuilles(), dur = l.flatMap(([f, r]) => r.filter(x => BLEU.test(x.corps) && BLANC.test(x.corps)).map(x => `${f}:${x.ligne} ${x.sel.slice(-80)}`));
        assert.deepEqual(dur, [], 'écris color: var(--on-blue, #fff), ou var(--on-blue-bright, #fff) sur --blue-bright et sur le bleu d’un outil (une page à part : sa propre encre, --fam-on, --gl-on…)');
        // une case qui devient bleue quand on la survole ou la choisit : ses petits textes suivent sa couleur
        const pale = l.filter(([f]) => f.endsWith('.css')).flatMap(([f, r]) => r.filter(x => /(:hover|\.is-active|\.is-on|\[aria-pressed)/.test(x.sel) && /(?<![-\w])color\s*:\s*rgba\(255, ?255, ?255/.test(x.corps)).map(x => `${f}:${x.ligne} ${x.sel.slice(-80)}`));
        assert.deepEqual(pale, [], 'écris color: inherit; opacity: .85');
    });
    await t('thème sombre : une ombre ou un fond de barre de défilement clair, écrit en dur, laisse sa place à celui du thème', () => {
        const lum = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); const f = i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(0) + .7152 * f(2) + .0722 * f(4); };
        // dessins et papiers qui gardent leurs couleurs dans les deux thèmes ; palette pour daltoniens (access.css)
        const garde = /^(access|bunker|diagrams|jeu|designs-gen|apparence-traits)/, mal = [], dir = path.join(root, 'assets/css');
        for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.css') && !garde.test(f))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
            if (/goose/.test(m[1]) || /data-theme="?light/.test(m[1])) continue;
            for (const x of m[2].matchAll(/box-shadow:\s*(?:inset )?-?\d+px -?\d+px 0(?:px)?(?: -?\d+px)? (#[0-9a-fA-F]{3,6})\b/g)) if (lum(x[1]) > .45) mal.push(`${f} · ${m[1].trim().slice(-60)} : ombre ${x[1]}`);
            for (const x of m[2].matchAll(/scrollbar-color:\s*\S+ (#[0-9a-fA-F]{3,6})\b/g)) if (lum(x[1]) > .45 && !/lnv-sb/.test(m[1])) mal.push(`${f} · ${m[1].trim().slice(-60)} : barre ${x[1]}`);
        }
        assert.deepEqual(mal, [], 'écrire var(--ombre-pale, #…), --ombre-verte, --ombre-ambre, --ombre-rouge ou --barre-fond (assets/css/app.css)');
        const sombre = /:root\[data-theme="dark"\]\s*\{[^}]*--shadow-small[^}]*\}/.exec(read('assets/css/app.css'))?.[0] || ''; for (const v of ['pale', 'verte', 'ambre', 'rouge', 'grise']) assert.match(sombre, new RegExp(`--ombre-${v}: rgba`), v); assert.match(sombre, /--barre-fond: #/);
    });
    await t('un en-tête de tableau de l’app dont on change le fond dit aussi la couleur de son texte (sinon : blanc sur blanc)', () => {
        const js = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js')).map(f => read('assets/js/' + f)).join('\n'), tables = [...js.matchAll(/class="([^"]*\bdata-table\b[^"]*)"/g)].map(m => m[1].split(/[^\w-]+/));
        const l = feuilles().filter(([f]) => f.endsWith('.css')).flatMap(([f, r]) => r.filter(x => /(^|[\s>(,])th(?![\w-])/.test(x.sel) && /background(-color)?\s*:\s*(?!var\(--blue|inherit|transparent|none)/.test(x.corps) && !/(?<![-\w])color\s*:/.test(x.corps))
            .filter(x => [...x.sel.matchAll(/\.([\w-]+)/g)].some(m => m[1] !== 'data-table' && tables.some(c => c.includes(m[1])))).map(x => `${f}:${x.ligne} ${x.sel.slice(-80)}`));
        assert.ok(tables.length > 20, `tableaux lus : ${tables.length}`); assert.deepEqual(l, []);
    });

    /* ═════ 2. le navigateur ═════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null;
    try { const {findPhp, devBundledPhp} = require('../electron/php-server'); phpPath = findPhp([devBundledPhp()]); } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); finish(); return; }
    const {phpRuntimeArgs} = require('../electron/php-server');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-contraste-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Louise','BORIE','female','deceased'),('Antoine','BORIE','male','deceased'),('Marie','LEROY','female','unknown')");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.CONTRASTE_APP_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [];
    const open = async (w = 1440, pres = 'old') => {
        const page = await browser.newPage({viewport: {width: w, height: 900}});
        await page.addInitScript(pres => { try { if (!localStorage.getItem('genealogie-reglages-presentation')) localStorage.setItem('genealogie-reglages-presentation', pres); } catch (_) {} }, pres);
        page.on('pageerror', e => errs.push(`${w}px : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`${w}px console : ${m.text()}`); });
        page.on('response', res => { if (res.status() >= 400 && res.url().startsWith(base)) errs.push(`${w}px HTTP ${res.status()} ${res.url()}`); });
        await page.route(u => !u.toString().startsWith(base), rt => rt.abort());
        await page.goto(base, {waitUntil: 'load'}); await page.waitForTimeout(1200);
        return page;
    };
    const setDesign = (page, d) => page.evaluate(d => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, ...d})); window.LCNDA_APP.applyDesign(); }, d);
    const toApparence = page => page.evaluate(async () => { const A = window.LCNDA_APP; A.state.maintenanceTab = A.reglagesA?.() ? 'look_theme' : 'design'; await A.setModule('maintenance'); });
    const hint = page => page.evaluate(() => { const h = document.querySelector('#design-form [data-blue-contrast]'); return h ? {text: h.textContent.trim(), visible: !!h.offsetParent, button: !!h.querySelector('[data-blue-theme]')} : null; });
    const blue = page => page.evaluate(() => ({field: document.querySelector('#design-form [name="blue"]').value.toLowerCase(), saved: String(JSON.parse(localStorage.getItem('genealogie-design') || '{}').blue || '').toLowerCase(), css: getComputedStyle(document.documentElement).getPropertyValue('--blue').trim().toLowerCase()}));
    const typeBlue = (page, c) => page.evaluate(c => { const i = document.querySelector('#design-form [name="blue"]'); i.value = c; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); }, c);
    const WARN = '⚠️ Sur ce fond, cette couleur se lit mal (contraste 2,8 : il faut 4,5).';
    try {
        for (const pres of ['old', 'new']) {
            await t(`Apparence (${pres === 'old' ? 'ancienne' : 'nouvelle'} présentation) : l’avertissement, « Prendre la couleur du thème », ↶ Annuler, Preset, rechargement`, async () => {
                const page = await open(1440, pres);
                await setDesign(page, {preset: 'dark', blue: '#0066cc'});
                await toApparence(page); await page.waitForSelector('#design-form [name="blue"]'); await page.waitForTimeout(400);
                let h = await hint(page);
                assert.ok(h && h.visible, 'avertissement visible');
                assert.ok(h.text.startsWith(WARN), h.text);
                assert.ok(h.button, 'bouton « Prendre la couleur du thème »');
                // un clic sur la phrase n'ouvre pas la fenêtre de couleur
                await page.click('#design-form [data-blue-contrast]', {position: {x: 6, y: 6}}); await page.waitForTimeout(250);
                assert.equal(await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].length), 0, 'aucune fenêtre ouverte');
                // le bouton remet la couleur du thème, gardée tout de suite (K2) avec ↶ Annuler
                await page.click('[data-blue-theme]'); await page.waitForTimeout(1100);
                assert.deepEqual(await blue(page), {field: '#4d9fff', saved: '#4d9fff', css: '#4d9fff'});
                assert.equal(await hint(page), null, 'avertissement parti');
                assert.equal(await page.evaluate(() => document.querySelector('#design-form .ui-color .ui-sw')?.style.getPropertyValue('--c').trim().toLowerCase()), '#4d9fff', 'la pastille C2 suit');
                assert.match(await page.evaluate(() => document.querySelector('.ui-ph-saved')?.textContent || ''), /Enregistré/);
                const undo = await page.evaluateHandle(() => [...document.querySelectorAll('.toast button')].find(b => /Annuler/.test(b.textContent)));
                assert.ok(await undo.evaluate(b => !!b), 'message H7 avec « ↶ Annuler »');
                await undo.evaluate(b => b.click());
                await page.waitForFunction(() => document.querySelector('#design-form [data-blue-contrast]') && document.querySelector('#design-form [name="blue"]')?.value.toLowerCase() === '#0066cc', null, {timeout: 20000}).catch(() => {}); // (la page se redessine : on attend l'état, pas une durée)
                assert.equal((await blue(page)).saved, '#0066cc', '↶ Annuler remet la couleur d’avant');
                h = await hint(page); assert.ok(h && h.text.startsWith(WARN), 'l’avertissement revient après ↶ Annuler');
                // il suit la couleur et le Preset tout seul
                await typeBlue(page, '#7fb8ff'); await page.waitForTimeout(150);
                assert.equal(await hint(page), null, 'couleur claire sur fond sombre : rien');
                await typeBlue(page, '#0066cc'); await page.waitForTimeout(150);
                assert.ok(await hint(page), 'de nouveau foncée : l’avertissement');
                await page.selectOption('#design-form [name="preset"]', 'portfolio'); await page.waitForTimeout(150);
                assert.equal(await hint(page), null, 'Preset clair (sa couleur) : rien');
                await typeBlue(page, '#ffdd55'); await page.waitForTimeout(150);
                h = await hint(page); assert.ok(h && /contraste 1,\d : il faut 4,5/.test(h.text), 'jaune pâle sur fond clair : avertissement');
                await page.selectOption('#design-form [name="preset"]', 'dark'); await page.waitForTimeout(150);
                // (choisir un Preset reprend sa couleur : #4d9fff, lisible)
                assert.equal(await hint(page), null);
                // gardé après rechargement
                await typeBlue(page, '#0066cc'); await page.waitForTimeout(1500);
                assert.equal((await blue(page)).saved, '#0066cc');
                await page.reload({waitUntil: 'load'}); await page.waitForTimeout(1200);
                await toApparence(page); await page.waitForSelector('#design-form [name="blue"]'); await page.waitForTimeout(400);
                h = await hint(page); assert.ok(h && h.text.startsWith(WARN), 'après rechargement');
                await page.close();
            });
        }
        await t('390 px : l’avertissement tient dans l’écran', async () => {
            const page = await open(390, 'old');
            await setDesign(page, {preset: 'dark', blue: '#0066cc'});
            await toApparence(page); await page.waitForSelector('#design-form [data-blue-contrast]'); await page.waitForTimeout(300);
            const m = await page.evaluate(() => { const h = document.querySelector('#design-form [data-blue-contrast]'), r = h.getBoundingClientRect(), b = h.querySelector('[data-blue-theme]').getBoundingClientRect(); return {right: Math.max(r.right, b.right), w: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth}; });
            assert.ok(m.right <= m.w + 1, `dépasse : ${m.right} > ${m.w}`);
            assert.ok(m.scroll <= m.w + 1, `défilement horizontal : ${m.scroll} > ${m.w}`);
            await page.screenshot({path: path.join(tmp, 'contraste-390.png')});
            await page.close();
        });

        /* les statistiques */
        const statsAt = async (page, type) => { await page.evaluate(async ty => { const A = window.LCNDA_APP; A.state.graphMode = 'stats'; A.state.graphStatsType = ty; A.state.currentPersonId = 1; await A.setModule('graphiques'); }, type); await page.waitForSelector('.stats-stage'); await page.waitForTimeout(300); };
        // les 40 couleurs de départ + des couleurs foncées au hasard, dans une vraie carte d'indicateur et une ligne de mesure
        const probe = (page, colors) => page.evaluate(colors => {
            const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
            const rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
            const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
            const hex = a => '#' + a.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
            const box = document.createElement('div'); box.className = 'stats-stage'; box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999';
            box.innerHTML = `<div class="stats-indicator-grid">${colors.map(c => `<article class="stats-indicator-card"><span>x</span><strong class="stats-ink" style="--stat-c:${c}">42 %</strong></article>`).join('')}</div>
                <div class="stats-custom-grid"><section class="stats-custom-panel">${colors.map(c => `<div class="stats-metric-row"><span>x</span><strong class="stats-ink" style="--stat-c:${c}">71 ans</strong><small>3 pers.</small></div>`).join('')}</section></div>
                <div class="stats-word-cloud"><section><div>${colors.map(c => `<span class="stats-word-chip" style="--chip-color:${c}">Jean <small>4</small></span>`).join('')}</div></section></div>`;
            document.body.appendChild(box);
            const bgOf = el => { const layers = []; for (let e = el; e; e = e.parentElement) { const a = rgb(getComputedStyle(e).backgroundColor); if (a[3] > 0) { layers.push(a); if (a[3] >= .99) break; } } let c = [255, 255, 255]; layers.reverse().forEach(l => { c = c.map((v, i) => v * (1 - l[3]) + l[i] * l[3]); }); return c; };
            const r = el => { const a = lum(rgb(getComputedStyle(el).color)), b = lum(bgOf(el)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
            const ink = [...box.querySelectorAll('.stats-ink')].map((el, i) => ({c: colors[i % colors.length], got: hex(rgb(getComputedStyle(el).color)), r: r(el)}));
            const chips = [...box.querySelectorAll('.stats-word-chip, .stats-word-chip small')].map(el => ({c: el.closest('.stats-word-chip').style.getPropertyValue('--chip-color'), r: r(el)}));
            box.remove();
            return {ink, chips};
        }, colors);
        const randomDark = Array.from({length: 40}, (_, i) => { const x = (i * 2654435761) >>> 0; return '#' + [x & 0x7f, (x >> 8) & 0x7f, (x >> 16) & 0x7f].map(v => v.toString(16).padStart(2, '0')).join(''); });
        await t('Statistiques en sombre : les chiffres en couleur de palette ≥ 4,5:1, les barres gardent la couleur, en clair aussi', async () => {
            const page = await open(1440, 'old');
            const pal = await page.evaluate(() => window.LCNDA_APP.getStatsColors().map(c => c.toLowerCase()));
            // en clair : exactement la couleur choisie (comme avant)
            await setDesign(page, {preset: 'portfolio', blue: '#0066cc'});
            const light = await probe(page, pal);
            // en clair aussi, le chiffre est assez foncé (≥ 4,5:1 sur blanc) ; une couleur déjà assez foncée ne bouge pas
            const lightBad = light.ink.filter(x => x.r < 4.5).map(x => `${x.c} → ${x.got} : ${x.r.toFixed(2)}`);
            assert.deepEqual(lightBad, [], lightBad.slice(0, 5).join('\n'));
            assert.ok(light.ink.some(x => x.got === x.c), 'les couleurs déjà foncées restent telles quelles');
            // en sombre (preset « Sombre », avec #0066cc comme couleur principale : le cas signalé)
            await setDesign(page, {preset: 'dark', blue: '#0066cc'});
            const dark = await probe(page, [...pal, ...randomDark]);
            const bad = dark.ink.filter(x => x.r < 4.5).map(x => `${x.c} → ${x.got} : ${x.r.toFixed(2)}`);
            assert.deepEqual(bad, [], bad.slice(0, 5).join('\n'));
            const badChips = dark.chips.filter(x => x.r < 4.5).map(x => `${x.c} : ${x.r.toFixed(2)}`);
            assert.deepEqual(badChips, [], 'nuage de mots en sombre : ' + badChips.slice(0, 5).join(', '));
            // un vrai écran : Complétude des données (pourcentages) ; une distribution à barres
            await statsAt(page, 'completeness');
            const real = await page.evaluate(() => [...document.querySelectorAll('.stats-stage .stats-ink')].map(el => el.textContent));
            assert.ok(real.length > 0 && real.some(x => /%/.test(x)), 'des pourcentages affichés');
            const realBad = await page.evaluate(() => {
                const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
                const rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
                const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
                return [...document.querySelectorAll('.stats-ink')].map(el => { const a = lum(rgb(getComputedStyle(el).color)), b = lum(rgb(getComputedStyle(el.closest('.stats-indicator-card, .stats-custom-panel')).backgroundColor)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }).filter(x => x < 4.5);
            });
            assert.deepEqual(realBad, [], 'pourcentages de « Complétude des données » en sombre');
            await statsAt(page, 'sex_distribution');
            const bars = await page.evaluate(() => [...document.querySelectorAll('.stats-chart-bar')].map(b => b.style.background || b.style.backgroundColor));
            const palRgb = await page.evaluate(pal => pal.map(c => { const d = document.createElement('i'); d.style.background = c; return d.style.background; }), pal);
            assert.ok(bars.length > 0, 'des barres');
            bars.forEach((b, i) => assert.equal(b, palRgb[i % palRgb.length], 'barre de la couleur choisie'));
            await page.screenshot({path: path.join(tmp, 'contraste-stats-sombre.png')});
            await page.close();
        });
        await t('Preset « Sombre » : le texte des boutons bleus se lit (noir sur bleu clair, blanc sur bleu foncé)', async () => {
            const page = await open(1440, 'old');
            for (const blue of ['#4d9fff', '#0066cc']) {
                await setDesign(page, {preset: 'dark', blue});
                const r = await page.evaluate(() => {
                    const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
                    const rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
                    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
                    const b = document.createElement('button'); b.className = 'button'; b.textContent = 'Enregistrer'; document.body.appendChild(b);
                    const cs = getComputedStyle(b), a = lum(rgb(cs.color)), c = lum(rgb(cs.backgroundColor)); b.remove();
                    return (Math.max(a, c) + .05) / (Math.min(a, c) + .05);
                });
                assert.ok(r >= 4.5, `${blue} : contraste ${r.toFixed(2)}`);
            }
        });
        await t('clair, sombre et contraste élevé : la croix d’une bulle de carte, un en-tête de tableau, une étape, une pastille choisie, une petite légende se lisent', async () => {
            const page = await open(1440, 'old');
            const mesure = () => page.evaluate(() => {
                const cv = document.createElement('canvas').getContext('2d', {willReadFrequently: true}), rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
                const lum = c => c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), sur = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
                const fond = e => { for (let x = e; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); if (c[3] > .99) return c; } return [255, 255, 255, 1]; };
                const boite = document.createElement('dialog'); boite.className = 'modal'; boite.open = true; boite.style.cssText = 'display:block;position:fixed;left:0;top:0;z-index:9999'; boite.innerHTML = `<div class="map-tooltip" style="position:static"><button type="button" class="map-tooltip-close" data-v>×</button></div>
                    <table class="data-table vl-table"><thead><tr><th data-v>Ordre</th></tr></thead></table><div class="i36c-page"><table class="data-table i36c-table"><thead><tr><th data-v>Ordre</th></tr></thead></table></div>
                    <ol class="crp-steps"><li class="is-cur" data-v>2</li></ol><button type="button" class="tp-chip" aria-pressed="true" data-v>Tous</button><button type="button" class="dgs-tab is-active" data-v>Tous</button><button type="button" class="pq-tab is-on" data-v>Plaque</button>
                    <div class="oe-steps"><button type="button" class="is-active" data-v>1</button></div><button type="button" class="lap-chip is-on" data-v>Tous</button><p class="ui-font-empty" data-v>Rien</p><div class="pf-lb"><small data-v>18</small></div><div class="sp9-paper"><h2 data-v>Pièces</h2></div>`;
                document.body.append(boite); const l = [...boite.querySelectorAll('[data-v]')].map(e => { const f = fond(e), c = sur(rgba(getComputedStyle(e).color), f), [a, b] = [lum(c), lum(f)].sort((x, y) => y - x); return [e.className || e.parentElement.closest('[class]').className, Math.round((a + .05) / (b + .05) * 10) / 10]; });
                boite.remove(); return l;
            });
            for (const preset of ['default', 'dark']) for (const fort of [false, true]) {
                await setDesign(page, {preset, blue: ''}); await page.evaluate(f => document.documentElement.classList.toggle('a11y-contrast', f), fort);
                const l = await mesure(); assert.equal(l.length, 12); assert.deepEqual(l.filter(x => x[1] < 4.5), [], `${preset}${fort ? ', contraste élevé' : ''} : ${JSON.stringify(l)}`);
            }
            await page.evaluate(() => document.documentElement.classList.remove('a11y-contrast')); await page.close();
        });
        await t('aucune erreur (pageerror, console.error, 4xx/5xx)', () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close();
        proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    finish();
})();
