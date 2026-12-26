/* 🌳 Les cases de l'arbre se lisent, en clair comme en sombre. Ce que ces essais gardent :
 *   1. pour chacun des dessins de départ, et sans dessin choisi : chaque nom, chaque date et chaque lien de parenté tranche sur sa case
 *      (contraste de 4,5 au moins, comme dans les règles d'accessibilité) ;
 *   2. thème sombre : les cases « comme l'application » sont sombres (elles étaient restées blanches), aperçu allégé et mini-plan compris ;
 *   3. sous la souris, et avec des couleurs homme / femme choisies, tout se lit encore ;
 *   4. un arbre exporté depuis le thème sombre sort sur fond clair, lisible ;
 *   5. les vingt formes de case (pilule, losange, blason…) : aucune ligne ne sort de la forme.
 * node tests/test-cartes-arbre-lisibles.js   (VOIR=<dossier> : garde une image de chaque cas ; SEUL='formes' : une étape) */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = require('./robot-maladroit.js');
const SEED = "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); }";
let ok = 0, ko = 0;
const t = async (nom, f) => { if (process.env.SEUL && !new RegExp(process.env.SEUL).test(nom)) return; try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log('  ✗ ' + nom + '\n      ' + String(e.message).split('\n').slice(0, 6).join('\n      ')); } };

/** dans la page : le texte le moins lisible de toutes les cases, et la couleur des cases */
const LISIBLE = sel => {
    const c = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas').getContext('2d', {willReadFrequently: true}); // aussi dans un dessin SVG
    const rgb = (v, f) => { c.fillStyle = f ? `rgb(${f.join()})` : '#fff'; c.fillRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = x => x.map(n => (n /= 255) <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
    const ecart = (x, y) => { const [h, b] = [lum(x), lum(y)].sort((m, n) => n - m); return (h + .05) / (b + .05); }, vide = v => v === 'transparent' || /, 0\)$/.test(v);
    let pire = 99, quoi = '', n = 0; const fonds = new Set();
    for (const e of document.querySelectorAll(sel)) {
        let fond = getComputedStyle(e).backgroundColor; const svg = e.querySelector(':scope > svg.td-shape');
        if (svg) { const q = [...svg.querySelectorAll('*')].map(x => getComputedStyle(x).fill).find(x => x && x !== 'none' && !vide(x)); if (q) fond = q; }
        for (let x = e.parentElement; vide(fond) && x; x = x.parentElement) fond = getComputedStyle(x).backgroundColor;
        const F = rgb(fond); fonds.add(F.join()); const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let m = w.nextNode(); m; m = w.nextNode()) {
            const dessin = m.parentElement.closest('svg'); if (!m.textContent.trim() || m.parentElement.closest('.lc-av') || (dessin && e.contains(dessin))) continue; let o = 1; for (let x = m.parentElement; x && x !== e; x = x.parentElement) o *= Number(getComputedStyle(x).opacity);
            const T = rgb(getComputedStyle(m.parentElement).color, F).map((v, i) => v * o + F[i] * (1 - o)), k = ecart(T, F); n++; if (k < pire) { pire = k; quoi = m.textContent.trim().slice(0, 40); }
        }
    }
    return {pire: Math.round(pire * 10) / 10, quoi, n, fonds: [...fonds], sombre: [...fonds].every(f => lum(f.split(',').map(Number)) < .1)};
};

/** dans la page : les lignes de texte dont un coin sort de la forme de leur case (arrondi CSS ou dessin) */
const HORS = () => {
    let n = 0; const hors = [];
    for (const e of document.querySelectorAll('#workspace .tree-card')) {
        const b = e.getBoundingClientRect(), svg = e.querySelector(':scope > svg.td-shape'), r = getComputedStyle(e).borderRadius.split(' ')[0], R = parseFloat(r) || 0, f = R ? Math.min(1, b.width / (2 * R), b.height / (2 * R)) : 0;
        const rx = /%/.test(r) ? b.width * R / 100 : R * f, ry = /%/.test(r) ? b.height * R / 100 : R * f, aire = x => { const q = x.getBoundingClientRect(); return q.width * q.height; };
        const forme = svg && [...svg.querySelectorAll('path, rect, ellipse, polygon, circle')].sort((x, y) => aire(y) - aire(x))[0];
        const dedans = (x, y) => {
            if (forme) { const q = new DOMPoint(x, y).matrixTransform(forme.getScreenCTM().inverse()); return forme.isPointInFill(q) || forme.isPointInStroke(q); }
            if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false;
            const dx = x < b.left + rx ? b.left + rx - x : x > b.right - rx ? x - (b.right - rx) : 0, dy = y < b.top + ry ? b.top + ry - y : y > b.bottom - ry ? y - (b.bottom - ry) : 0; return !(dx && dy) || (dx / rx) ** 2 + (dy / ry) ** 2 <= 1;
        };
        const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let m = w.nextNode(); m; m = w.nextNode()) {
            if (!m.textContent.trim() || m.parentElement.closest('svg, .lc-av')) continue; const g = document.createRange(); g.selectNodeContents(m);
            for (const c of g.getClientRects()) { if (c.width < 3) continue; n++; const h = c.height * .22; if ([[c.left + 1, c.top + h], [c.right - 1, c.top + h], [c.left + 1, c.bottom - h], [c.right - 1, c.bottom - h]].some(([x, y]) => !dedans(x, y))) hors.push(m.textContent.trim().slice(0, 30)); }
        }
    }
    return {n, hors};
};

(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 960, seed: SEED, context: {acceptDownloads: true}}), p = B.page;
    try {
        await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)));
        const jean = Number((await B.sql("SELECT id FROM persons WHERE first_name='Jean' AND last_name='Lavaudrin'"))[0][0]);
        const theme = m => p.evaluate(m => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: m === 'sombre' ? 'dark' : 'default'})); A.applyDesign(); }, m);
        const arbre = async dessin => {
            await p.evaluate(([i, k]) => {
                const T = window.LCNDA_EXT.treeDesign; if (k) localStorage.setItem(T.KEY || 'genealogie-tree-design', JSON.stringify(T.fromStart(k))); else localStorage.removeItem(T.KEY || 'genealogie-tree-design');
                Object.assign(window.LCNDA_APP.state, {currentPersonId: i, graphMode: 'ancestors', graphTab: 'types', graphDepth: 4, graphZoom: 1}); return window.LCNDA_APP.setModule('graphiques');
            }, [jean, dessin]);
            await p.waitForSelector('#workspace .tree-card'); await p.mouse.move(2, 2); await B.quiet(500);
            await p.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect?.getTiming?.().iterations !== Infinity), null, {timeout: 3000}).catch(() => 0);
        };
        const garde = nom => (process.env.VOIR ? p.screenshot({path: path.join(process.env.VOIR, `cartes-${nom}.jpg`), type: 'jpeg', quality: 80}) : null);
        await arbre(''); const dessins = await p.evaluate(() => window.LCNDA_EXT.treeDesign.starts().map(x => (typeof x === 'string' ? x : x.k || x.key || x.id || x[0])));
        assert.ok(dessins.length >= 8, dessins.join());
        for (const m of ['clair', 'sombre']) await t(`thème ${m} : les noms, les dates et les liens se lisent avec chacun des ${dessins.length} dessins de départ`, async () => {
            await theme(m); const rates = [];
            for (const d of ['', ...dessins]) { await arbre(d); const r = await p.evaluate(LISIBLE, '#workspace .tree-card'); assert.ok(r.n >= 20, `${d} : ${r.n} textes`); if (r.pire < 4.5) rates.push(`${d || 'sans dessin choisi'} : ${r.pire} « ${r.quoi} » sur ${r.fonds[0]}`); await garde(`${m}-${d || 'rien'}`); }
            assert.deepEqual(rates, []);
        });
        await t('thème sombre : les cases « comme l’application » sont sombres, le mini-plan aussi', async () => {
            await theme('sombre'); await arbre(''); const r = await p.evaluate(LISIBLE, '#workspace .tree-card'); assert.ok(r.sombre, 'fond des cases : ' + r.fonds.join(' | '));
            const plan = await p.evaluate(() => { const b = document.querySelector('#workspace .gp-minimap:not([hidden])'), c = b?.querySelector('canvas'); if (!c?.width) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let clairs = 0, n = 0; for (let i = 0; i < d.length; i += 4) { n++; if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) clairs++; } return clairs / n; });
            assert.ok(plan !== null, 'le mini-plan n’est pas à l’écran'); assert.ok(plan < .1, `mini-plan encore blanc (${Math.round(plan * 100)} %)`);
        });
        await t('thème sombre : sous la souris, la case bleue se lit', async () => {
            await arbre(''); const c = p.locator('#workspace .tree-card').first(); await c.hover();
            await p.waitForFunction(() => { const e = document.querySelector('#workspace .tree-card:hover'); return e && !e.getAnimations({subtree: true}).some(a => a.playState === 'running'); }, null, {timeout: 5000});
            const r = await p.evaluate(LISIBLE, '#workspace .tree-card:hover'); assert.ok(r.pire >= 4.5, `${r.pire} « ${r.quoi} » sur ${r.fonds}`); await garde('sombre-souris');
        });
        await t('thème sombre, aperçu allégé : cases sombres et lisibles', async () => {
            await arbre(''); await p.click('#gp-lite'); await p.locator('dialog[open] label', {hasText: 'Toujours'}).first().click();
            await p.locator('dialog[open] button', {hasText: 'Fermer'}).last().click(); await p.waitForSelector('dialog[open]', {state: 'detached'}).catch(() => 0); await arbre('');
            assert.equal(await p.getAttribute('#gp-lite', 'aria-pressed'), 'true'); const r = await p.evaluate(LISIBLE, '#workspace .tree-card'); assert.ok(r.pire >= 4.5, `${r.pire} « ${r.quoi} » sur ${r.fonds}`); assert.ok(r.sombre, r.fonds.join(' | ')); await garde('sombre-allege');
            await p.click('#gp-lite'); await p.locator('dialog[open] label', {hasText: 'Tout seul'}).first().click(); await p.locator('dialog[open] button', {hasText: 'Fermer'}).last().click();
        });
        await t('couleurs homme / femme choisies : lisibles dans les deux thèmes', async () => {
            await p.evaluate(() => { localStorage.setItem('genealogie-gender-colors', JSON.stringify({male: {bg: '#cfe2ff', text: '#10305a'}, female: {bg: '#5b1a36', text: '#ffffff'}, unknown: {bg: '#ffffff', text: '#000000'}})); });
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.treeDesign);
            for (const m of ['clair', 'sombre']) { await theme(m); await arbre(''); const r = await p.evaluate(LISIBLE, '#workspace .tree-card'); await garde('choisies-' + m); assert.ok(r.pire >= 4.5, `${m} : ${r.pire} « ${r.quoi} » sur ${r.fonds.join(' | ')}`); assert.ok(r.fonds.includes('207,226,255') && r.fonds.includes('91,26,54'), m + ' : ' + r.fonds.join(' | ')); }
            await p.evaluate(() => localStorage.removeItem('genealogie-gender-colors')); await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.treeDesign);
        });
        await t('exporté depuis le thème sombre : l’arbre sort clair, lisible', async () => {
            await theme('sombre'); await arbre(''); await p.evaluate(() => document.querySelector('[data-graph-export="dialog"]').click()); await p.click('dialog.ui-export .ui-export-fmt[data-fmt="svg"]');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog.ui-export[open] [data-ui-go]')]); const f = path.join(B.data || require('node:os').tmpdir(), 'arbre-sombre.svg'); await dl.saveAs(f);
            const q = await p.context().newPage(); await q.goto('file://' + f); const r = await q.evaluate(LISIBLE, '.tree-card'); await q.close(); fs.unlinkSync(f);
            assert.ok(r.n >= 20, r.n + ' textes'); assert.ok(r.pire >= 4.5, `${r.pire} « ${r.quoi} » sur ${r.fonds}`); assert.ok(r.fonds.every(x => x === '255,255,255'), r.fonds.join(' | '));
        });
        await t('les vingt formes de case : aucune ligne ne sort de sa forme', async () => {
            await theme('clair'); const formes = await p.evaluate(() => ['rect', 'round', 'pill', 'cut', 'oval', ...window.LCNDA_EXT.treeDesignShapes.BOX_SHAPES.map(x => x.k)].filter((x, i, a) => a.indexOf(x) === i && !/custom|mine/.test(x))), rates = []; assert.ok(formes.length >= 20, formes.join());
            for (const k of formes) {
                await p.evaluate(([i, k]) => {
                    const T = window.LCNDA_EXT.treeDesign, d = T.fromStart('photo'); d.box.shape = k; for (const f of d.fields) if (/job/.test(f.k)) f.on = true; localStorage.setItem(T.KEY || 'genealogie-tree-design', JSON.stringify(d));
                    Object.assign(window.LCNDA_APP.state, {currentPersonId: i, graphMode: 'ancestors', graphTab: 'types', graphDepth: 4, graphZoom: 1}); return window.LCNDA_APP.setModule('graphiques');
                }, [jean, k]);
                await p.waitForSelector(`#workspace .tree-card.td-shape-${k}`); await B.quiet(300); const r = await p.evaluate(HORS); await garde('forme-' + k); assert.ok(r.n > 100, `${k} : ${r.n} lignes`); if (r.hors.length) rates.push(`${k} : ${r.hors.length} ligne(s), « ${r.hors[0]} »`);
            }
            assert.deepEqual(rates, []);
        });
        await t('aucune erreur dans la page', async () => assert.deepEqual(B.take().map(String).slice(0, 4), []));
    } finally { await B.stop(); }
    console.log(ko ? `\n${ko} rouge(s), ${ok} vert(s).` : `\nTout est bon (${ok}).`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
