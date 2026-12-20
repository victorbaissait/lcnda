'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📠 Scanner de documents, 🔦 Révélateur d'acte, 📏 Mesurer sur une image (Listes → 🛠️ Outils de modification) :   node tests/test-outils-scan.js
 *  1. moteur (Node, app-outils-scan-engine.js) sur des images fabriquées : une page photographiée de biais → ses 4 coins trouvés,
 *     remise à plat (lignes d'écriture horizontales) ; double page de registre bombée → courbure aplatie, reliure trouvée, deux
 *     pages ; éclairage inégal → noir et blanc lisible (seuil adaptatif) ; encre pâlie sur papier taché → contraste bien meilleur ;
 *     verso qui transparaît → effacé (avec la photo du verso, et sans : estimation) sans perdre la vraie écriture ; DStretch,
 *     canaux, fausses couleurs ; mesures (longueur, surface, angle, étalonnage, toises-pieds-pouces) ;
 *  2. API (lib/outils_scan.php) : projet enregistré, lu, renommé, supprimé puis ↶ Annuler (restore_project) ;
 *  3. navigateur (Playwright ; sinon sauté) : les trois onglets dans 🛠️ Outils de modification ; Scanner : coins trouvés sur une
 *     vraie image des médias, page redressée, double page aplatie et séparée, noir et blanc, plusieurs pages → un PDF dans les
 *     médias (%PDF) et des images (↶ Annuler) ; projet enregistré qui apparaît dans la liste ; Révélateur : contraste amélioré,
 *     verso effacé avec sa photo, « 💾 nouvelle version » (l'original gardé dans media_versions), « 📜 Atelier de transcription » ;
 *     Mesure : étalonnage par deux clics et la fenêtre (50 cm), longueurs, surfaces et angles justes, en mètres et en mesures
 *     anciennes (toise, toise carrée, arpent de Paris, celles du Convertisseur d'autrefois), tableau des mesures ;
 *     « 📤 Envoyer vers… » (les trois destinations) ; 390 px, clair et sombre ; aucune erreur dans la console.
 *  Captures (si SCAN_SHOTS=dossier).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const E = require('../assets/js/app-outils-scan-engine.js');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-scan-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const SHOTS = process.env.SCAN_SHOTS || '';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m} (${a} ≈ ${b} ± ${tol})`);
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchAll(PDO::FETCH_ASSOC));`], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };

/** les images d'essai (aussi injectées dans la page : makeSynth.toString()) */
function makeSynth(E) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    /** une page claire posée de biais sur une table foncée, des lignes d'écriture */
    function skewedPage(W = 800, H = 600, quad = [[150, 90], [640, 60], [690, 520], [120, 540]]) {
        const img = E.mk(W, H), d = img.data, m = E.homography(quad, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const [u, v] = E.project(m, x + 0.5, y + 0.5), i = (y * W + x) * 4; let c;
            if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { const line = v > 0.1 && v < 0.9 && u > 0.08 && u < 0.92 && ((v * 20) % 1) < 0.28; c = line ? [40, 35, 30] : [236, 230, 214]; } else c = [70, 72, 80];
            const nz = (rnd() - 0.5) * 12; d[i] = c[0] + nz; d[i + 1] = c[1] + nz; d[i + 2] = c[2] + nz; d[i + 3] = 255;
        }
        return {img, quad: quad.map(([x, y]) => [x / W, y / H])};
    }
    /** une double page de registre ouverte : les bords haut et bas plongent vers la reliure (foncée, au milieu) */
    function doublePage(W = 1000, H = 700, gx = 0.52) {
        const img = E.mk(W, H), d = img.data, sag = x => 55 * Math.exp(-Math.pow((x - gx * W) / (W * 0.14), 2));
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const t = 30 + sag(x), b = H - 30 - sag(x), i = (y * W + x) * 4; let c;
            if (y < t || y > b) c = [60, 60, 66];
            else { const v = (y - t) / (b - t), gut = Math.abs(x - gx * W) < W * 0.012; const line = v > 0.1 && v < 0.9 && ((v * 12) % 1) < 0.2 && !gut && Math.abs(x - gx * W) > W * 0.04 && x > 40 && x < W - 40; c = gut ? [110, 100, 90] : line ? [45, 40, 35] : [232, 226, 210]; }
            d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
        return {img, sag};
    }
    /** éclairage inégal : sombre à gauche, clair à droite */
    function unevenPage(W = 600, H = 400) {
        const img = E.mk(W, H), d = img.data, ink = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const light = 0.45 + 0.55 * x / W, isInk = ((y % 40) > 14 && (y % 40) < 22 && (x % 30) < 22), i = (y * W + x) * 4, v = (isInk ? 90 : 235) * light; ink[y * W + x] = isInk ? 1 : 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
        return {img, ink};
    }
    /** encre pâlie sur un papier jauni, avec une grosse tache brune */
    function fadedPage(W = 600, H = 400) {
        const img = E.mk(W, H), d = img.data, ink = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const isInk = ((y % 36) > 12 && (y % 36) < 17 && (x % 26) < 18 && x > 30 && x < W - 30), st = Math.exp(-(((x - 380) ** 2) + ((y - 180) ** 2)) / (2 * 90 * 90));
            const paper = [226 - 50 * st, 214 - 60 * st, 186 - 70 * st], c = isInk ? paper.map(v => v - 26) : paper, nz = (rnd() - 0.5) * 6, i = (y * W + x) * 4;
            ink[y * W + x] = isInk ? 1 : 0; d[i] = c[0] + nz; d[i + 1] = c[1] + nz; d[i + 2] = c[2] + nz; d[i + 3] = 255;
        }
        return {img, ink};
    }
    /** recto : vraie écriture + l'écriture du verso qui transparaît (pâle, en miroir) ; verso : sa propre écriture */
    function bleedPair(W = 600, H = 400) {
        const r = E.mk(W, H), v = E.mk(W, H), ink = new Uint8Array(W * H), bleed = new Uint8Array(W * H);
        const isV = (x, y) => ((y % 40) > 22 && (y % 40) < 30 && (x % 34) < 24 && x > 20 && x < W - 20);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const isR = ((y % 40) > 6 && (y % 40) < 14 && (x % 28) < 20 && x > 20 && x < W - 20), mir = isV(W - 1 - x, y), i = (y * W + x) * 4;
            const c = isR ? 55 : mir ? 196 : 236; r.data[i] = c; r.data[i + 1] = c - 3; r.data[i + 2] = c - 10; r.data[i + 3] = 255;
            const cv = isV(x, y) ? 55 : 236; v.data[i] = cv; v.data[i + 1] = cv - 3; v.data[i + 2] = cv - 10; v.data[i + 3] = 255;
            ink[y * W + x] = isR ? 1 : 0; bleed[y * W + x] = !isR && mir ? 1 : 0;
        }
        return {recto: r, verso: v, ink, bleed};
    }
    /** l'écart encre / papier rapporté au bruit du papier : plus grand = plus lisible */
    function contrast(img, ink) { const L = E.lum(img); let si = 0, ni = 0, sp = 0, np = 0, sp2 = 0; for (let p = 0; p < L.length; p++) { if (ink[p]) { si += L[p]; ni++; } else { sp += L[p]; sp2 += L[p] * L[p]; np++; } } const mp = sp / np, sd = Math.sqrt(Math.max(0, sp2 / np - mp * mp)); return (mp - si / ni) / (sd + 4); }
    const meanOn = (img, mask) => { const L = E.lum(img); let s = 0, k = 0; for (let p = 0; p < L.length; p++) if (mask[p]) { s += L[p]; k++; } return s / k; };
    /** la première ligne d'écriture (la rangée foncée) dans une bande de colonnes */
    function firstLine(img, x0, x1) { const L = E.lum(img), W = img.width, H = img.height; let paper = false; for (let y = 0; y < H; y++) { let s = 0; for (let x = x0; x < x1; x++) s += L[y * W + x]; const m = s / (x1 - x0); if (m > 180) paper = true; else if (paper && m < 140) return y; } return -1; } // (la première rangée foncée après le papier)
    return {skewedPage, doublePage, unevenPage, fadedPage, bleedPair, contrast, meanOn, firstLine};
}

(async () => {
    /* ═════ 1. Le moteur, dans Node ═════ */
    const S = makeSynth(E);
    const sk = S.skewedPage(), f = E.findCorners(sk.img);
    ok(f.found, 'les bords de la page sont trouvés');
    f.corners.forEach((c, i) => { near(c[0], sk.quad[i][0], 0.02, `coin ${i + 1} : x`); near(c[1], sk.quad[i][1], 0.02, `coin ${i + 1} : y`); });
    const flat = E.warp(sk.img, f.corners);
    near(S.firstLine(flat, Math.round(flat.width * 0.1), Math.round(flat.width * 0.3)), S.firstLine(flat, Math.round(flat.width * 0.7), Math.round(flat.width * 0.9)), 2, 'page remise à plat : la première ligne est horizontale');
    ok(flat.width / flat.height > 1.05 && flat.width / flat.height < 1.3, `proportions de la page gardées (${flat.width} × ${flat.height})`);
    const plain = E.mk(400, 300); plain.data.fill(200); ok(!E.findCorners(plain).found, 'image unie : pas de bord trouvé, coins près des bords');
    const dp = S.doublePage(), fl = E.flattenPage(dp.img);
    ok(fl.changed, 'double page : courbure repérée');
    near(S.firstLine(fl.img, 90, 110), S.firstLine(fl.img, 450, 470), 3, 'double page aplatie : les lignes près de la reliure sont au niveau des autres');
    ok(S.firstLine(dp.img, 450, 470) - S.firstLine(dp.img, 90, 110) > 25, 'avant : elles plongeaient vers la reliure');
    const gt = E.findGutter(fl.img); near(gt.x, 0.52, 0.02, 'reliure trouvée'); ok(gt.sure, 'reliure nette');
    const two = E.splitAt(fl.img, gt.x); eq(two.length, 2, 'deux pages'); eq(two[0].width + two[1].width, fl.img.width, 'rien de perdu en séparant');
    const pages = E.processPage(dp.img, {corners: [[0, 0], [1, 0], [1, 1], [0, 1]], flatten: true, split: true, mode: 'bw'}); eq(pages.length, 2, 'toute la chaîne : deux pages');
    ok(pages.every(p => { for (let i = 0; i < p.data.length; i += 4) if (p.data[i] !== 0 && p.data[i] !== 255) return false; return true; }), 'noir et blanc : seulement du noir et du blanc');
    const un = S.unevenPage(), bw = E.adaptiveBW(un.img, {force: 30}); let ki = 0, ni = 0, kp = 0, np = 0;
    for (let p = 0; p < un.ink.length; p++) { const b = bw.data[p * 4] === 0; if (un.ink[p]) { ni++; ki += b; } else { np++; kp += !b; } }
    ok(ki / ni > 0.95 && kp / np > 0.97, `éclairage inégal : écriture noire (${(ki / ni).toFixed(3)}), papier blanc (${(kp / np).toFixed(3)})`);
    let gk = 0; const t0 = E.otsu(E.lum(un.img)); for (let p = 0; p < un.ink.length; p++) if (!un.ink[p] && E.lum(un.img)[p] <= t0) gk++; // (un seuil unique noircirait le côté sombre)
    ok(gk / np > 0.1, 'un seuil unique aurait noirci une partie du papier (le seuil adaptatif est utile)');
    eq(E.rotate90(E.mk(30, 20), 1).width, 20, 'quart de tour');
    const fp = S.fadedPage(), c0 = S.contrast(fp.img, fp.ink), c1 = S.contrast(E.reveal(fp.img, {stains: true, faded: 70}), fp.ink);
    ok(c1 > c0 * 2.5, `encre pâlie : contraste ${c0.toFixed(2)} → ${c1.toFixed(2)}`);
    const sep = E.separate(fp.img), stainL = E.lum(sep.stains); ok(stainL[180 * 600 + 380] < stainL[20 * 600 + 20] - 30, 'séparer encre et taches : la tache est dans le calque des taches');
    const inkL = E.lum(sep.ink); near(inkL[180 * 600 + 380 + 9], inkL[20 * 600 + 20], 18, 'et le papier de l’encre est uni, tache retirée');
    ok(S.contrast(E.reveal(fp.img, {dstretch: 70}), fp.ink) > c0 * 1.3, 'décorrélation (DStretch) : plus lisible');
    const bp = S.bleedPair(), bw0 = S.meanOn(bp.recto, bp.bleed), withV = E.reveal(bp.recto, {bleed: 90}, {verso: bp.verso}), est = E.reveal(bp.recto, {bleed: 90});
    ok(S.meanOn(withV, bp.bleed) > 240 && S.meanOn(withV, bp.ink) < 90, `verso effacé avec sa photo (${bw0.toFixed(0)} → ${S.meanOn(withV, bp.bleed).toFixed(0)}), écriture gardée (${S.meanOn(withV, bp.ink).toFixed(0)})`);
    ok(S.meanOn(est, bp.bleed) > bw0 + 15 && S.meanOn(est, bp.ink) < 90, `verso estimé sans sa photo : éclairci (${S.meanOn(est, bp.bleed).toFixed(0)}), écriture gardée`);
    ['r', 'g', 'b', 'pc1', 'pc2', 'pc3'].forEach(ch => { const o = E.reveal(fp.img, {channel: ch}); ok(o.data[0] === o.data[1] && o.data[1] === o.data[2], `canal ${ch} en gris`); });
    const fc = E.reveal(fp.img, {false: 'thermal'}); ok(fc.data[0] !== fc.data[2] || fc.data[1] !== fc.data[2], 'fausses couleurs');
    const inv = E.reveal(plain, {invert: true}); eq(inv.data[0], 55, 'inversion');
    eq(E.cleanRecipe({faded: 400, channel: 'x', false: 'nope', dx: -99}), {stains: false, show: 'ink', faded: 100, bleed: 0, dx: -20, dy: 0, dstretch: 0, space: 'rgb', channel: '', false: '', invert: false}, 'réglages nettoyés');
    // mesures : 200 px = 1 toise (1,949036 m)
    const TOISE = 1.949036, mpp = E.calibrate([100, 100], [300, 100], TOISE);
    near(E.measure({t: 'line', pts: [[0, 0], [400, 0]]}, mpp).base, 2 * TOISE, 1e-9, 'longueur : 2 toises');
    near(E.measure({t: 'poly', pts: [[0, 0], [200, 0], [200, 200]]}, mpp).base, 2 * TOISE, 1e-9, 'ligne brisée');
    near(E.measure({t: 'area', pts: [[0, 0], [200, 0], [200, 200], [0, 200]]}, mpp).base, TOISE * TOISE, 1e-9, 'surface : 1 toise carrée');
    near(E.measure({t: 'angle', pts: [[0, 100], [0, 0], [100, 0]]}, mpp).base, 90, 1e-9, 'angle droit');
    near(E.measure({t: 'angle', pts: [[100, 0], [0, 0], [100, 100]]}, mpp).base, 45, 1e-9, 'angle de 45°');
    const units = [{label: 'toise', value: TOISE}, {label: 'pied', value: 0.324839}, {label: 'pouce', value: 0.02707}];
    const cp = E.compound(TOISE + 2 * 0.324839 + 3 * 0.02707, units); eq(cp.map(x => [x.unit.label, x.n]), [['toise', 1], ['pied', 2], ['pouce', 3]], '1 toise 2 pieds 3 pouces');
    near(E.toUnit(3418.86, {value: 3418.86}), 1, 1e-12, 'unité : 1 arpent');
    console.log(`✓ moteur : ${n} vérifications`);

    /* ═════ 2 et 3. Serveur, API, navigateur ═════ */
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jean','MAZAUD','male')"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    const port = Number(process.env.SCAN_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'post_max_size=256M', '-d', 'upload_max_filesize=128M', '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null;
    try {
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        const page = await ctx.newPage(); const errors = [];
        page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.outilsScan && window.LCNDA_SCAN && window.LCNDA_EXT?.rtImportImage && window.LCNDA_APP.state.csrf, null, { timeout: 60000 });
        await page.evaluate(`window.__SYN = (${makeSynth.toString()})(window.LCNDA_SCAN);
            window.__toMedia = async (img, name) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
                const b = await new Promise(r => c.toBlob(r, 'image/png')); const res = await window.LCNDA_EXT.rtImportImage(new File([b], name + '.png', {type: 'image/png'})); return {id: Number(res.media_id), filename: res.filename, title: name}; };`); // (un <script> ajouté sans le jeton de la page serait refusé : lib/csp.php)
        const post = (action, body) => page.evaluate(async ({ action, body }) => { try { return { ok: true, r: await window.LCNDA_APP.api(action, {}, { method: 'POST', body }) }; } catch (e) { return { ok: false, e: e.message }; } }, { action, body });
        const get = (action, q) => page.evaluate(async ({ action, q }) => window.LCNDA_APP.api(action, q), { action, q });
        const open = sel => page.waitForSelector(sel, { state: 'visible', timeout: 20000 });
        const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name) }); };
        const media = await page.evaluate(async () => { const S = window.__SYN; return {
            skew: await window.__toMedia(S.skewedPage().img, 'Acte de biais'), dbl: await window.__toMedia(S.doublePage().img, 'Registre ouvert'),
            faded: await window.__toMedia(S.fadedPage().img, 'Acte pâli'), recto: await window.__toMedia(S.bleedPair().recto, 'Recto'), verso: await window.__toMedia(S.bleedPair().verso, 'Verso'),
            plan: await (async () => { const E = window.LCNDA_SCAN, img = E.mk(1000, 500); img.data.fill(255); return window.__toMedia(img, 'Plan du jardin'); })()}; });
        ok(Object.values(media).every(m => m.id > 0 && m.filename), 'images d’essai rangées dans les médias');

        /* — 🛠️ Outils de modification : les trois onglets — */
        await page.evaluate(() => window.LCNDA_EXT.openEditToolTab('scanner')); await open('.h-et-page');
        const tabs = await page.$$eval('[data-et-tab]', b => b.map(x => x.dataset.etTab));
        ok(['scanner', 'revealer', 'measure'].every(k => tabs.includes(k)), `les trois onglets (${tabs.filter(k => /scanner|revealer|measure/.test(k))})`);
        ok(/Nouveau scan/.test(await page.textContent('.h-et-page')), 'onglet Scanner : « ＋ Nouveau scan »');

        /* — 📠 Scanner — */
        await page.click('[data-et-new]'); await open('dialog.h-osc-dlg[data-k="scan"]');
        await page.evaluate(m => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.addMedia([m]), media.skew);
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')?._osc?.state.pages[0]?.corners);
        const sc = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc; return {c: t.state.pages[0].corners, found: t.state.pages[0].found, txt: document.querySelector('[data-sc-found]').textContent}; });
        ok(sc.found && /4 coins/.test(sc.txt), 'Scanner : bords trouvés tout seuls (message)');
        sc.c.forEach((c, i) => { near(c[0], sk.quad[i][0], 0.02, `Scanner, coin ${i + 1} : x`); near(c[1], sk.quad[i][1], 0.02, `Scanner, coin ${i + 1} : y`); });
        await shot('a-coins.png');
        // un coin glissé à la souris
        const drag = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc, c = t.state.pages[0].corners[0], s = t.srcCanvas, p = t.stage.toScr([c[0] * s.width, c[1] * s.height]), r = t.stage.cv.getBoundingClientRect(); return {x: r.left + p[0], y: r.top + p[1], before: c.slice()}; });
        await page.mouse.move(drag.x, drag.y); await page.mouse.down(); await page.mouse.move(drag.x + 30, drag.y + 20, { steps: 4 }); await page.mouse.up();
        const moved = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.pages[0].corners[0]);
        ok(moved[0] > drag.before[0] + 0.01 && moved[1] > drag.before[1] + 0.01, 'un coin se glisse à la souris');
        await page.click('dialog.h-osc-dlg[data-k="scan"] [data-sc="auto"] >> nth=0'); await page.waitForTimeout(300);
        await page.click('[data-sc-view="result"]'); await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.resultCanvas);
        const straight = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc, c = t.resultCanvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height), S = window.__SYN; return [S.firstLine(d, Math.round(c.width * 0.1), Math.round(c.width * 0.3)), S.firstLine(d, Math.round(c.width * 0.7), Math.round(c.width * 0.9))]; });
        near(straight[0], straight[1], 3, 'Scanner : la page affichée est redressée');
        await shot('b-redressee.png');
        // la double page : aplatie, séparée, noir et blanc
        await page.evaluate(m => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.addMedia([m]), media.dbl);
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.cur === 1 && document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.pages[1].corners);
        await page.click('[data-sc-opt="flatten"] + i'); await page.click('[data-sc-opt="split"] + i'); await page.waitForTimeout(900);
        const dpg = await page.evaluate(() => { const p = document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.pages[1]; return {flatten: p.flatten, split: p.split, gutter: p.gutter}; });
        ok(dpg.flatten && dpg.split, 'double page : aplatir et séparer cochés');
        near(dpg.gutter, 0.52, 0.04, 'double page : reliure trouvée');
        await page.click('[data-sc-mode="bw"]'); await page.waitForTimeout(900);
        const bwr = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc, c = t.resultCanvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let other = 0, dark = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 0 && d[i] < 255 && !(d[i] === d[i + 1] && d[i + 1] === d[i + 2])) other++; if (d[i] === 0) dark++; } return {w: c.width, h: c.height, other, dark, mode: t.state.pages[1].mode}; });
        ok(bwr.mode === 'bw' && bwr.other === 0 && bwr.dark > 100, 'noir et blanc lisible');
        ok(bwr.w > bwr.h, `deux pages côte à côte dans l’aperçu (${bwr.w} × ${bwr.h})`);
        await shot('c-double-page.png');
        // plusieurs pages → PDF dans les médias, puis images (↶ Annuler)
        const pdf = await page.evaluate(async () => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.out.pdfMedia());
        ok(pdf?.id > 0 && /\.pdf$/i.test(pdf.filename), `PDF rangé dans les médias (${pdf?.filename})`);
        ok(fs.readFileSync(path.join(dir, 'media', pdf.filename)).subarray(0, 5).toString() === '%PDF-', 'le fichier est un vrai PDF');
        const pdfTxt = fs.readFileSync(path.join(dir, 'media', pdf.filename)).toString('latin1'); eq((pdfTxt.match(/\/Type\s*\/Page\b/g) || []).length, 3, 'le PDF a 3 pages (1 page + une double page séparée)');
        const imgs = await page.evaluate(async () => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.out.imgMedia());
        eq(imgs.length, 3, 'les 3 pages rangées en images dans les médias');
        ok(imgs.every(m => fs.existsSync(path.join(dir, 'media', m.filename))), 'fichiers des pages présents');
        await page.locator('.ui-toast-acts button', { hasText: 'Annuler' }).last().click();
        await page.waitForFunction(() => /Annulé/.test(document.body.textContent));
        const left = sql(`SELECT count(*) AS n FROM media WHERE id IN (${imgs.map(m => m.id).join(',')})`)[0].n;
        eq(left, 0, '↶ Annuler retire les pages rangées');
        eq(sql(`SELECT count(*) AS n FROM media WHERE id IN (${media.skew.id}, ${media.dbl.id})`)[0].n, 2, 'les photos de départ restent');
        // le projet
        await page.fill('dialog.h-osc-dlg[data-k="scan"] [data-osc-name]', 'Registre de Valombre 1789');
        await page.click('dialog.h-osc-dlg[data-k="scan"] [data-osc-cmd="save"]'); await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.id > 0);
        const sid = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.id);
        const pj = (await get('scan_tool_project', { id: sid })).project;
        ok(pj.kind === 'scan' && pj.doc.pages.length === 2 && pj.doc.pages[1].split && pj.doc.pages[1].mode === 'bw', 'projet du scan enregistré (2 pages, réglages)');
        await page.click('dialog.h-osc-dlg[data-k="scan"] [data-osc-cmd="close"]'); await page.waitForSelector('dialog.h-osc-dlg[data-k="scan"]', { state: 'detached' });
        await page.waitForFunction(() => /Registre de Valombre 1789/.test(document.querySelector('.h-et-page')?.textContent || ''));
        ok(true, 'le scan apparaît dans 🛠️ Outils de modification → 📠');
        // rouvert depuis la liste
        await page.evaluate(id => window.LCNDA_EXT.outilsScan.openScanner({id}), sid); await open('dialog.h-osc-dlg[data-k="scan"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')?._osc?.srcCanvas);
        eq(await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')._osc.state.pages.length), 2, 'projet rouvert : 2 pages');

        /* — 390 px, clair et sombre (le Scanner ouvert) — */
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
        const over = await page.evaluate(() => { const d = document.querySelector('dialog.h-osc-dlg[open]'); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - 390, d.getBoundingClientRect().right - 390, ...[...d.querySelectorAll('.h-osc-side, .h-osc-bar, .ui-topbar')].map(e => e.scrollWidth - e.clientWidth)); });
        ok(over <= 1, `390 px : rien ne déborde (${over})`);
        await shot('d-390.png');
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(200);
        const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.h-osc-side')).backgroundColor); ok(!/255, 255, 255/.test(bg), `sombre : le panneau est sombre (${bg})`);
        await shot('e-390-sombre.png');
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.keyboard.press('Escape'); await page.waitForSelector('dialog.h-osc-dlg[data-k="scan"]', { state: 'detached' });

        /* — API : renommer, supprimer, ↶ Annuler — */
        ok((await post('scan_tool_write', { op: 'rename', id: sid, name: 'Registre de Valombre (1789)' })).ok, 'renommer');
        const del = await post('scan_tool_write', { op: 'delete', id: sid }); ok(del.ok && del.r.undo, 'supprimé, avec un jeton pour ↶ Annuler');
        eq((await get('scan_tool_projects', { kind: 'scan' })).items.length, 0, 'plus dans la liste');
        ok((await post('restore_project', { undo: del.r.undo })).ok, '↶ Annuler');
        eq((await get('scan_tool_projects', { kind: 'scan' })).items.map(x => x.name), ['Registre de Valombre (1789)'], 'le scan est revenu, renommé');
        ok(!(await post('scan_tool_write', { op: 'save', kind: 'autre', name: 'x', doc: {} })).ok, 'outil inconnu refusé');

        /* — 🔦 Révélateur — */
        await page.evaluate(m => window.LCNDA_EXT.outilsScan.openRevealer({media: m}), media.faded); await open('dialog.h-osc-dlg[data-k="reveal"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')?._osc?.result);
        await page.click('[data-rv-preset="faded"]'); await page.waitForTimeout(500);
        const rc = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc, S = window.__SYN, ink = S.fadedPage().ink, g = c => c.getContext('2d').getImageData(0, 0, c.width, c.height); return [S.contrast(g(t.orig), ink), S.contrast(g(t.result), ink), t.state.recipe.faded]; });
        ok(rc[2] === 70 && rc[1] > rc[0] * 2.5, `Révélateur, encre pâlie : contraste ${rc[0].toFixed(2)} → ${rc[1].toFixed(2)}`);
        // la loupe comparée : l'original sous la souris
        const box = await page.$eval('dialog.h-osc-dlg[data-k="reveal"] [data-osc-stage]', e => { const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
        await page.mouse.move(box.x, box.y); await page.waitForTimeout(150);
        ok(await page.evaluate(() => !!document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc.stage.hover), 'loupe comparée sous la souris');
        await shot('f-revelateur.png');
        for (const k of ['stains', 'dstretch', 'false', 'neg', 'bleed']) { await page.click(`[data-rv-preset="${k}"]`); await page.waitForTimeout(250); }
        await page.selectOption('[data-rv-opt="channel"]', 'pc2'); await page.waitForTimeout(400);
        eq(await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc.state.recipe.channel), 'pc2', 'canal choisi');
        await page.click('[data-rv-preset="faded"]'); await page.waitForTimeout(400);
        // nouvelle version : l'original gardé
        const before = sql(`SELECT filename FROM media WHERE id=${media.faded.id}`)[0].filename;
        await page.click('[data-rv="version"]'); await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc.state.saved);
        const vers = sql(`SELECT filename, label, is_original FROM media_versions WHERE media_id=${media.faded.id} ORDER BY id`);
        ok(vers.length === 2 && vers[0].is_original === 1 && vers[0].filename === before && /Révélateur/.test(vers[1].label), `nouvelle version, l’original gardé (${vers.map(v => v.label).join(' | ')})`);
        ok(fs.existsSync(path.join(dir, 'media', before)) && sql(`SELECT filename FROM media WHERE id=${media.faded.id}`)[0].filename === vers[1].filename, 'le fichier d’origine est toujours là, la nouvelle version est affichée');
        // vers l'Atelier de transcription (l'ouverture est seulement notée ici)
        const atl = await page.evaluate(async () => { const E = window.LCNDA_EXT, was = E.openActTranscriber; let got = null; E.openActTranscriber = o => { got = o; }; try { await document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc.toAtelier(document.body); } finally { E.openActTranscriber = was; } return got; });
        ok(atl && atl.mediaId === media.faded.id, 'envoyé vers l’Atelier de transcription (la nouvelle version)');
        await page.click('dialog.h-osc-dlg[data-k="reveal"] [data-osc-cmd="save"]'); await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc.state.id > 0);
        eq((await get('scan_tool_projects', { kind: 'reveal' })).items.length, 1, 'projet du Révélateur enregistré');
        await page.keyboard.press('Escape'); await page.waitForSelector('dialog.h-osc-dlg[data-k="reveal"]', { state: 'detached' });
        // le verso qui transparaît, avec sa photo
        await page.evaluate(([r, v]) => window.LCNDA_EXT.outilsScan.openRevealer({media: r, verso: v, recipe: {stains: true, bleed: 90}}), [media.recto, media.verso]); await open('dialog.h-osc-dlg[data-k="reveal"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')?._osc?.result);
        const bl = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')._osc, S = window.__SYN, p = S.bleedPair(), g = c => c.getContext('2d').getImageData(0, 0, c.width, c.height); return {b0: S.meanOn(g(t.orig), p.bleed), b1: S.meanOn(g(t.result), p.bleed), i1: S.meanOn(g(t.result), p.ink), txt: document.querySelector('[data-rv-verso]').textContent}; });
        ok(bl.b1 > 238 && bl.i1 < 100 && /miroir/.test(bl.txt), `verso effacé avec sa photo (${bl.b0.toFixed(0)} → ${bl.b1.toFixed(0)}), écriture gardée (${bl.i1.toFixed(0)})`);
        await shot('g-verso.png');
        await page.click('dialog.h-osc-dlg[data-k="reveal"] [data-osc-cmd="close"]'); await page.waitForSelector('dialog.h-osc-dlg[data-k="reveal"]', { state: 'detached' });

        /* — 📏 Mesurer — */
        await page.evaluate(m => window.LCNDA_EXT.outilsScan.openMeasure({media: m}), media.plan); await open('dialog.h-osc-dlg[data-k="measure"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')?._osc?.stage.src);
        const U = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.unitsFor().units.map(u => u.id));
        ok(['old:paris:toise', 'old:paris:pied', 'old:paris:aune', 'old:paris:arpent', 'old:paris:toise2'].every(k => U.includes(k)), 'les mesures anciennes de l’app (toise, pied, aune, arpent, toise carrée)');
        // étalonner à la souris : 2 clics sur 200 px, puis 50 cm dans la fenêtre
        await page.click('[data-ms-tool="calib"]');
        const pts = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc, r = t.stage.cv.getBoundingClientRect(); return [[100, 100], [300, 100]].map(p => { const q = t.stage.toScr(p); return [r.left + q[0], r.top + q[1]]; }); });
        for (const [x, y] of pts) { await page.mouse.click(x, y); await page.waitForTimeout(80); }
        await open('dialog.h-modal [name=len]'); await page.fill('dialog.h-modal [name=len]', '50'); await page.selectOption('dialog.h-modal [name=unit]', 'cm'); await page.click('dialog.h-modal [type=submit]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.state.calib);
        const cal = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.state.calib);
        near(cal.m, 0.5, 1e-9, 'étalonné : 50 cm'); near(Math.hypot(cal.b[0] - cal.a[0], cal.b[1] - cal.a[1]), 200, 3, 'sur 200 pixels');
        ok(/Étalonné/.test(await page.textContent('[data-ms-cal]')), 'l’étalonnage est affiché');
        // une longueur tracée à la souris : 400 px = 1 m
        await page.click('[data-ms-tool="line"]');
        const lp = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc, r = t.stage.cv.getBoundingClientRect(); return [[100, 300], [500, 300]].map(p => { const q = t.stage.toScr(p); return [r.left + q[0], r.top + q[1]]; }); });
        for (const [x, y] of lp) { await page.mouse.click(x, y); await page.waitForTimeout(80); }
        const l1 = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc; return {n: t.state.shapes.length, base: t.measureOf(t.state.shapes[0]).base, txt: t.fmtOf(0)}; });
        ok(l1.n === 1, 'une longueur tracée'); near(l1.base, 1, 0.02, `longueur mesurée : ${l1.txt}`);
        // calibrage exact en toises pour la suite : 200 px = 1 toise
        const T = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc; t.setCalib([100, 100], [300, 100], 1, 'old:paris:toise'); t.state.shapes = []; return {
            line: t.addShape('line', [[0, 0], [400, 0]]).base, area: t.addShape('area', [[0, 0], [200, 0], [200, 200], [0, 200]]).base, angle: t.addShape('angle', [[0, 100], [0, 0], [100, 0]]).base,
            poly: t.addShape('poly', [[0, 0], [200, 0], [200, 100]], 'Mur du jardin').base}; });
        near(T.line, 2 * TOISE, 1e-6, 'longueur : 2 toises en mètres'); near(T.area, TOISE * TOISE, 1e-6, 'surface : 1 toise carrée en m²'); near(T.angle, 90, 1e-9, 'angle : 90°'); near(T.poly, 1.5 * TOISE, 1e-6, 'ligne brisée : 1,5 toise');
        await page.selectOption('[data-ms-opt="ulong"]', 'old:paris:toise'); await page.selectOption('[data-ms-opt="usurf"]', 'old:paris:toise2'); await page.waitForTimeout(150);
        const tx = await page.evaluate(() => { const t = document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc; return [0, 1, 2, 3].map(i => t.fmtOf(i)); });
        ok(/^2 toises? /.test(tx[0]) && /3,898 m/.test(tx[0]), `en toises et en mètres : « ${tx[0]} »`);
        ok(/^1 toise carrée/.test(tx[1]) && /3,8 m²|3,79 m²|3,8 m/.test(tx[1]), `en toises carrées : « ${tx[1]} »`);
        ok(/^90°$/.test(tx[2]), `angle : « ${tx[2]} »`);
        ok(/1 toise 3 pied/.test(tx[3]), `toises, pieds, pouces : « ${tx[3]} »`);
        await page.selectOption('[data-ms-opt="usurf"]', 'old:paris:arpent'); await page.waitForTimeout(100);
        const arp = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.fmtOf(1));
        ok(/^0,0011 arpent de Paris · 3,8 m²$/.test(arp), `en arpents de Paris (1 toise carrée = 3,79874 / 3418,86 arpent) : « ${arp} »`);
        ok(/arpent/.test(await page.textContent('[data-ms-list]')), 'la liste des mesures suit l’unité choisie');
        await page.selectOption('[data-ms-opt="ulong"]', 'm'); await page.waitForTimeout(100);
        ok(/^3,898 m$/.test(await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.fmtOf(0))), 'retour au mètre');
        const rows = await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.rows());
        ok(rows.length === 5 && rows[4][0] === 'Mur du jardin' && /2,9236/.test(rows[4][3]), 'tableau des mesures (nom, valeur, mètres)');
        const ann = await page.evaluate(async () => { const c = await document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.annotated(); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let blue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 200 && d[i] < 80) blue++; return {w: c.width, blue}; });
        ok(ann.w === 1000 && ann.blue > 200, 'image annotée en pleine taille, les traits dessinés');
        await shot('h-mesure.png');
        await page.click('dialog.h-osc-dlg[data-k="measure"] [data-osc-cmd="save"]'); await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')._osc.state.id > 0);
        const mp = (await get('scan_tool_projects', { kind: 'measure' })).items; ok(mp.length === 1, 'projet de mesures enregistré');
        const mdoc = (await get('scan_tool_project', { id: mp[0].id })).project.doc; ok(mdoc.calib.unit === 'old:paris:toise' && mdoc.shapes.length === 4, 'étalonnage et mesures gardés');
        await page.keyboard.press('Escape'); await page.waitForSelector('dialog.h-osc-dlg[data-k="measure"]', { state: 'detached' });

        /* — 📤 Envoyer vers… — */
        const tg = await page.evaluate(() => ({img: window.LCNDA_EXT.sendTargetsFor('image').map(t => t.key), imgs: window.LCNDA_EXT.sendTargetsFor('images').map(t => t.key)}));
        ok(['scanner', 'revealer', 'measure'].every(k => tg.img.includes(k)) && tg.imgs.includes('scanner'), 'Envoyer vers… : Scanner, Révélateur, Mesure');
        await page.evaluate(m => window.LCNDA_EXT.sendTo('image', {media: m}, {to: 'measure'}), media.skew); await open('dialog.h-osc-dlg[data-k="measure"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]')?._osc?.stage.src);
        ok(/Acte de biais/.test(await page.textContent('[data-ms-title]')), 'Envoyer vers → Mesurer sur l’image');
        await page.keyboard.press('Escape'); await page.waitForSelector('dialog.h-osc-dlg[data-k="measure"]', { state: 'detached' });
        await page.evaluate(ms => window.LCNDA_EXT.sendTo('images', {medias: ms}, {to: 'scanner'}), [media.skew, media.dbl]); await open('dialog.h-osc-dlg[data-k="scan"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]')?._osc?.state.pages.length === 2);
        ok(true, 'Envoyer vers → Scanner (deux images)');
        await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="scan"]').close());
        await page.evaluate(m => window.LCNDA_EXT.sendTo('image', {media: m}, {to: 'revealer'}), media.recto); await open('dialog.h-osc-dlg[data-k="reveal"]');
        await page.waitForFunction(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]')?._osc?.result);
        ok(true, 'Envoyer vers → Révélateur');
        // 390 px sur le Révélateur et la Mesure aussi
        await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
        const over2 = await page.evaluate(() => { const d = document.querySelector('dialog.h-osc-dlg[open]'); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - 390, ...[...d.querySelectorAll('.h-osc-side, .h-osc-bar, .ui-topbar, .ui-section-body')].map(e => e.scrollWidth - e.clientWidth)); });
        ok(over2 <= 1, `390 px, Révélateur : rien ne déborde (${over2})`);
        await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="reveal"]').close());
        await page.evaluate(m => window.LCNDA_EXT.outilsScan.openMeasure({media: m}), media.plan); await open('dialog.h-osc-dlg[data-k="measure"]'); await page.waitForTimeout(400);
        const over3 = await page.evaluate(() => { const d = document.querySelector('dialog.h-osc-dlg[open]'); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - 390, ...[...d.querySelectorAll('.h-osc-side, .h-osc-bar, .ui-topbar, .ui-section-body')].map(e => e.scrollWidth - e.clientWidth)); });
        ok(over3 <= 1, `390 px, Mesure : rien ne déborde (${over3})`);
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(200);
        ok(!/255, 255, 255/.test(await page.evaluate(() => getComputedStyle(document.querySelector('.h-osc-side')).backgroundColor)), 'sombre, Mesure');
        await shot('i-mesure-390-sombre.png');
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        await page.evaluate(() => document.querySelector('dialog.h-osc-dlg[data-k="measure"]').close());
        eq(errors, [], 'aucune erreur dans la console');
    } finally {
        if (browser) await browser.close();
        proc.kill();
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(`✓ ${n} vérifications du Scanner, du Révélateur et de la Mesure (moteur, API et navigateur)`);
})().catch(e => { console.error(e); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} process.exit(1); });
