'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v3b :   node tests/test-outils-v3b.js     (SHOTS=dossier pour garder des captures)
 *  🖼 Retouche (heritage-retouch-outils.js, calculs app-retouch-outils-engine.js) : 22 yeux rouges, 23 densité −/+ éponge doigt,
 *     24 mélangeur / couleur sélective / balance, 25 histogramme et pipette, 26 correction d'objectif, 27 séparation de fréquences,
 *     28 plusieurs photos scannées ensemble (nouveaux médias, ↶), 29 fusion HDR et empilement de netteté.
 *  🔎 Enquête photo (heritage-enquete-photo-outils.js, heritage-enquete-son.js, calculs app-enquete-outils-engine.js, serveur
 *     lib/enquete_photo_video.php) : 153 ELA et zones recopiées (limites dites), 154 histogramme RVB et niveaux, 155 déflouer,
 *     156 un visage à plusieurs âges (photos de l'app seulement, serveur zv_face_ages), 157 rapport PDF (liens ↗ cliquables),
 *     158 enquête sur un son (spectrogramme, ronflement, craquements, supports datés).
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Navigateur : chaque outil ouvert, utilisé, posé (historique, indice, média) ; 390 px clair et sombre sans débordement ; aucune erreur JS.
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const R = require('../assets/js/app-retouch-outils-engine.js');
const E = require('../assets/js/app-enquete-outils-engine.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/app-retouch-outils-engine.js', 'assets/js/heritage-retouch-outils.js', 'assets/js/app-enquete-outils-engine.js', 'assets/js/heritage-enquete-photo-outils.js', 'assets/js/heritage-enquete-son.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const img = (M, W, H, f) => { const im = M.mk(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) im.data.set([...f(x, y), 255], (y * W + x) * 4); return im; };
const px = (im, x, y) => [...im.data.slice((y * im.width + x) * 4, (y * im.width + x) * 4 + 3)];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** un son de 6 s : ronflement 50 Hz, une voix (440 Hz), des craquements — en WAV 16 bits */
function makeSound(sr = 16000, sec = 6) {
    const L = sr * sec, x = new Float32Array(L);
    for (let i = 0; i < L; i++) { const tt = i / sr; x[i] = 0.02 * Math.sin(2 * Math.PI * 50 * tt) + 0.01 * Math.sin(2 * Math.PI * 100 * tt) + (tt % 2 < 1 ? 0.3 * Math.sin(2 * Math.PI * 440 * tt) * Math.sin(2 * Math.PI * 3 * tt) : 0) + (rnd() - 0.5) * 0.01; }
    for (let k = 0; k < 60; k++) x[Math.floor(rnd() * L)] += 0.8;
    return { x, sr };
}
function wav({ x, sr }) {
    const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
    for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
    return b;
}

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('22 👁 yeux rouges : la pupille rouge devient sombre, la peau ne change pas ; « Chercher » trouve les deux yeux', () => {
        const mkFace = () => img(R, 400, 300, (x, y) => (Math.hypot(x - 100, y - 100) < 8 || Math.hypot(x - 160, y - 100) < 8 ? [210, 30, 40] : [200, 170, 150]));
        const a = mkFace(), n = R.redEye(a, 100, 100, 12, { strength: 1 });
        assert.ok(n > 50, `pixels corrigés : ${n}`); const p = px(a, 100, 100); assert.ok(p[0] < 120 && p[0] - p[1] < 40, `pupille : ${p}`); assert.deepEqual(px(a, 10, 10), [200, 170, 150]);
        const f = R.findRedEyes(mkFace()); assert.equal(f.length, 2); assert.ok(f.every(e => Math.abs(e.y - 100) < 3));
    });
    await t('23 ☀ densité − éclaircit, ● densité + fonce, 🧽 éponge désature, 👆 doigt étire', () => {
        let a = img(R, 20, 20, () => [100, 100, 100]); R.dab(a, 'dodge', 10, 10, 5, 1, { range: 'midtones' }); assert.ok(px(a, 10, 10)[0] > 130); assert.equal(px(a, 0, 0)[0], 100);
        a = img(R, 20, 20, () => [100, 100, 100]); R.dab(a, 'burn', 10, 10, 5, 1, { range: 'midtones' }); assert.ok(px(a, 10, 10)[0] < 80);
        a = img(R, 20, 20, () => [200, 100, 50]); R.dab(a, 'sponge', 10, 10, 5, 1, { sponge: 'desat' }); const s = px(a, 10, 10); assert.ok(s[0] - s[2] < 150, `désaturé : ${s}`);
        a = img(R, 20, 20, x => (x < 10 ? [0, 0, 0] : [255, 255, 255])); const o = {}; for (let x = 5; x < 15; x++) R.dab(a, 'smudge', x, 10, 3, 0.8, o); assert.ok(px(a, 12, 10)[0] < 200);
    });
    await t('24 🎛 mélangeur (échange), couleur sélective (moins de rouge dans les rouges), balance (bleu dans les ombres)', () => {
        let a = img(R, 2, 1, () => [200, 100, 50]); R.channelMix(a, { r: [0, 100, 0, 0], g: [100, 0, 0, 0], b: [0, 0, 100, 0] }); assert.deepEqual(px(a, 0, 0), [100, 200, 50]);
        a = img(R, 2, 1, () => [200, 40, 40]); R.selectiveColor(a, { reds: { c: 50, m: 0, y: 0, k: 0 } }); assert.ok(px(a, 0, 0)[0] < 190);
        a = img(R, 2, 1, () => [60, 60, 60]); R.colorBalance(a, { shadows: [0, 0, 60] }); const b = px(a, 0, 0); assert.ok(b[2] > b[0], `bleu : ${b}`);
        assert.equal(R.SEL_KEYS.length, 9);
    });
    await t('25 📊 histogramme (moyenne, blancs purs, valeurs vides) et pipette RVB / TSL / code', () => {
        const a = img(R, 10, 10, x => [x * 25, 0, 255]), h = R.histogram(a);
        assert.equal(h.n, 100); assert.ok(Math.abs(h.stats.r.mean - 112.5) < 1); assert.equal(h.stats.b.clipHigh, 1); assert.ok(h.stats.r.gaps > 200);
        const i = R.infoAt(a, 3, 3, 0); assert.deepEqual([i.r, i.g, i.b, i.hex], [75, 0, 255, '#4b00ff']); assert.ok(i.h > 250 && i.h < 300);
    });
    await t('26 🔭 objectif : la distorsion déplace les lignes, le vignetage éclaircit les coins, même taille', () => {
        const a = img(R, 60, 40, x => [x % 10 < 5 ? 255 : 0, 128, 128]), d = R.lens(a, { distort: 40 }); assert.equal(d.width, 60); assert.notDeepEqual(px(d, 4, 4), px(a, 4, 4));
        const g = img(R, 60, 40, () => [100, 100, 100]), v = R.lens(g, { vignette: 80 }); assert.ok(px(v, 1, 1)[0] > px(v, 30, 20)[0]);
    });
    await t('27 🧵 séparation de fréquences : tons + texture redonnent l’image exacte ; lisser la texture adoucit', () => {
        const a = img(R, 30, 30, () => [40 + rnd() * 160, 100, 50]), fs2 = R.freqSplit(a, 3), m = R.freqMerge(fs2); let md = 0;
        for (let i = 0; i < m.data.length; i++) md = Math.max(md, Math.abs(m.data[i] - a.data[i])); assert.equal(md, 0);
        R.flattenHigh(fs2, 15, 15, 10, 1); const m2 = R.freqMerge(fs2); let diff = 0; for (let i = 0; i < m2.data.length; i++) diff += Math.abs(m2.data[i] - a.data[i]); assert.ok(diff > 0);
    });
    await t('28 🗂 plusieurs photos sur la vitre : deux trouvées, la penchée à ≈ 11°', () => {
        const a = img(R, 300, 200, (x, y) => { const inA = x > 20 && x < 120 && y > 20 && y < 150, X = x - 200, Y = y - 100, rx = X * Math.cos(0.2) + Y * Math.sin(0.2), ry = -X * Math.sin(0.2) + Y * Math.cos(0.2); return inA ? [90, 60, 40] : Math.abs(rx) < 50 && Math.abs(ry) < 35 ? [40, 80, 120] : [250, 250, 250]; });
        const q = R.detectPhotos(a); assert.equal(q.length, 2); assert.ok(q.some(p => Math.abs(Math.abs(p.angle) - 11.46) < 1.5), JSON.stringify(q.map(p => p.angle)));
        q.forEach(p => assert.equal(p.corners.length, 4));
    });
    await t('29 🌗 fusion HDR garde le détail des deux expositions ; 🎯 empilement de netteté ; recalage d’un petit décalage', () => {
        const dark = img(R, 64, 64, x => (x < 32 ? [20, 20, 20] : [120, 120, 120])), bright = img(R, 64, 64, x => (x < 32 ? [130, 130, 130] : [250, 250, 250]));
        const F = R.exposureFusion([dark, bright]); assert.ok(px(F, 10, 32)[0] > 40 && px(F, 50, 32)[0] < 245, `${px(F, 10, 32)} ${px(F, 50, 32)}`);
        const sharp = img(R, 64, 64, (x, y) => (((x >> 1) + (y >> 1)) % 2 ? [255, 255, 255] : [0, 0, 0]));
        const A0 = img(R, 64, 64, (x, y) => (x < 32 ? px(sharp, x, y) : [128, 128, 128])), B0 = img(R, 64, 64, (x, y) => (x >= 32 ? px(sharp, x, y) : [128, 128, 128]));
        const S = R.focusStack([A0, B0]); let e = 0; for (let p = 0; p < 4096; p++) e += Math.abs(S.data[p * 4] - sharp.data[p * 4]); assert.ok(e / 4096 < 20, `écart ${e / 4096}`);
        const w = img(R, 120, 90, (x, y) => { const v = 128 + 60 * Math.sin(x / 5) * Math.cos(y / 7) + 40 * Math.sin((x + y) / 11); return [v, v, v]; });
        assert.deepEqual(R.alignShift(w, R.shift(w, 3, -2)), [-3, 2]);
    });
    await t('153 🕵 ELA (un bloc qui réagit autrement) et zones recopiées (le vrai décalage, rien sur une image propre)', () => {
        const e = E.ela(img(E, 64, 64, () => [100, 100, 100]), img(E, 64, 64, (x, y) => [x >= 16 && x < 32 && y >= 32 && y < 48 ? 115 : 100 + (x + y) % 2, 100, 100]));
        assert.equal(e.img.width, 64); assert.equal(e.outliers.length, 1); assert.deepEqual([e.outliers[0].x, e.outliers[0].y], [0.25, 0.5]);
        const noise = new Float32Array(200 * 150).map(() => rnd() * 255);
        const cl = img(E, 200, 150, (x, y) => { let sx = x, sy = y; if (x >= 120 && x < 160 && y >= 80 && y < 120) { sx = x - 90; sy = y - 60; } const v = noise[sy * 200 + sx] * 0.5 + 60; return [v, v * 0.9, v * 0.8]; });
        const cz = E.cloneZones(cl); assert.equal(cz.groups.length, 1); assert.ok(Math.abs(Math.abs(cz.groups[0].dx) - 0.45) < 0.03, JSON.stringify(cz.groups[0]));
        assert.equal(E.cloneZones(img(E, 200, 150, (x, y) => { const v = noise[y * 200 + x] * 0.5 + 60; return [v, v, v]; })).groups.length, 0);
        const L = src('assets/js/heritage-enquete-photo-outils.js'); assert.match(L, /Ce que l’outil ne peut pas dire/); assert.match(L, /réenregistrée plusieurs fois/);
    });
    await t('154 📊 histogramme lu : peigne et sépia reconnus ; niveaux automatiques', () => {
        const h = E.histogram(img(E, 50, 50, x => { const v = (x * 5) & ~7; return [v + 30, v + 15, v]; })), ks = E.readHistogram(h).map(r => r.k);
        assert.ok(ks.includes('comb') && ks.includes('sepia'), ks.join()); const lv = E.autoLevels(h); assert.ok(lv.r.black > 0 && lv.b.white < 255, JSON.stringify(lv));
        const L = E.levels(img(E, 2, 1, () => [100, 100, 100]), { r: { black: 50, white: 150, gamma: 1 }, g: { black: 0, white: 255, gamma: 1 }, b: { black: 0, white: 255, gamma: 1 } }); assert.equal(px(L, 0, 0)[0], 128);
    });
    await t('155 🔍 déconvolution : la netteté mesurée remonte nettement (mise au point et bougé)', () => {
        const sharp = img(E, 60, 60, (x, y) => (((x / 6 | 0) + (y / 6 | 0)) % 2 ? [220, 220, 220] : [30, 30, 30]));
        const P = [0, 1, 2].map(c => { const a = new Float32Array(3600); for (let p = 0; p < 3600; p++) a[p] = sharp.data[p * 4 + c]; return E.conv(a, 60, 60, { type: 'gauss', sigma: 1.5 }); });
        const bl = E.mk(60, 60); for (let p = 0; p < 3600; p++) { for (let c = 0; c < 3; c++) bl.data[p * 4 + c] = P[c][p]; bl.data[p * 4 + 3] = 255; }
        const dc = E.deconvolve(bl, { type: 'gauss', sigma: 1.5 }, { iters: 20 }); assert.ok(E.sharpness(dc) > E.sharpness(bl) * 2);
        assert.equal(E.deconvolve(bl, { type: 'line', len: 7, angle: 30 }, { iters: 3 }).width, 60);
        assert.match(src('assets/js/heritage-enquete-photo-outils.js'), /rtPlus\?\.algo\?\.upscaleCanvas|rtPlus\.algo\.upscaleCanvas/, 'reprend l’agrandissement ×2 / ×4 de la Retouche');
    });
    await t('156 👤 visages : seulement les photos de l’app (aucun appel en ligne, aucune reconnaissance automatique)', () => {
        const L = src('assets/js/heritage-enquete-photo-outils.js'); assert.match(L, /zv_face_ages/); assert.match(L, /Aucune reconnaissance automatique, aucune recherche en ligne/);
        assert.match(src('lib/enquete_photo_video.php'), /'zv_face_ages' => epv_face_ages\(/);
    });
    await t('157 📄 PDF : en-tête, lien ↗ cliquable (URI), javascript: refusé, table xref', () => {
        const pdf = E.makePdf([{ jpeg: new Uint8Array([255, 216, 255, 217]), imgW: 1, imgH: 1, w: 595, h: 842, links: [{ x: 10, y: 10, w: 50, h: 12, url: 'https://fr.wikipedia.org/wiki/Test' }, { x: 1, y: 1, w: 1, h: 1, url: 'javascript:alert(1)' }] }], { title: 'Enquête « MAZAUD »' });
        const s = Buffer.from(pdf).toString('latin1'); assert.ok(s.startsWith('%PDF-')); assert.match(s, /\/URI \(https:\/\/fr\.wikipedia\.org/); assert.doesNotMatch(s, /javascript/); assert.match(s, /startxref/);
    });
    await t('158 🎙 son : ronflement 50 Hz, craquements, spectrogramme ; supports datés avec source ↗', () => {
        const { x, sr } = makeSound(), a = E.analyseSound([x], sr);
        assert.equal(a.hum?.hz, 50); assert.ok(a.clicksPerMin > 20, `${a.clicksPerMin}`); assert.ok(Math.abs(a.duration - 6) < 0.1);
        const g = E.guessSupports(a); assert.ok(g.length >= 1 && g.length <= 3); assert.ok(g.every(s => /^https:\/\/fr\.wikipedia\.org\//.test(s.url) && s.from < s.to));
        assert.ok(E.SUPPORTS.length >= 8 && E.SUPPORTS.every(s => /^https:\/\//.test(s.url)));
        const sp = E.spectrogram(x, sr, { size: 512, cols: 120 }); assert.equal(sp.cols, 120); assert.ok(sp.bins > 100);
    });
    await t('index.php, ?v=, réglages enregistrés (app.js et api.php), nouveau genre d’enquête « son »', () => {
        const I = src('index.php');
        for (const f of FILES) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        for (const k of ['genealogie-retouch-outils', 'genealogie-enquete-outils']) { assert.ok(src('assets/js/app.js').includes(`'${k}'`), k); assert.ok(src('api.php').includes(`'${k}'`), k); }
        assert.match(src('lib/enquete_photo_video.php'), /EPV_INQ_KINDS = \['photo', 'journal', 'video', 'son'\]/);
        const S = src('assets/js/heritage-studio.js'); for (const k of ['redEye', 'dodge', 'colors', 'histo', 'lens', 'freq', 'split', 'merge']) assert.ok(S.includes(`'plus:${k}'`), k);
        assert.match(src('assets/js/app-enquetes-six.js'), /new-sound-inquiry/); assert.match(src('assets/js/heritage-enquete-photo.js'), /kind === 'son' && ext\.enqueteSon/);
    });
    await t('rien vers Internet (pas de fetch extérieur), pas de confirm(), 📐 atelier de mise en page proposé', () => {
        for (const f of FILES) { const s = src(f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /\bconfirm\(/, f); }
        assert.ok((src('assets/js/heritage-enquete-photo-outils.js').match(/Améliorer dans l’atelier de mise en page/g) || []).length >= 2);
    });
    await t('textes traduits : chaque T(\'…\') des nouveaux fichiers est dans en.json ; TSV outils-v3b à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of [...FILES, 'assets/js/heritage-studio.js']) for (const m of src(f).matchAll(/\bT\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v3b.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        assert.equal(en['👁 Yeux rouges…'], '👁 Red eyes…'); assert.equal(en['Nouvelle enquête sur un son'], 'New sound investigation');
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v3b-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    fs.writeFileSync(path.join(media, 'son.wav'), wav(makeSound()));
    const seedIds = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jeanne','LACOMBE','female','deceased')");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, date_text) VALUES(?, ?, ?, ?, ?)"); $m = [];
// la vitre du scanner : deux photos, l'une droite (avec deux yeux rouges), l'autre penchée
$im = imagecreatetruecolor(600, 450); imagefill($im, 0, 0, imagecolorallocate($im, 250, 250, 250));
imagefilledrectangle($im, 40, 40, 260, 220, imagecolorallocate($im, 200, 170, 150)); $red = imagecolorallocate($im, 210, 30, 40);
imagefilledellipse($im, 110, 120, 16, 16, $red); imagefilledellipse($im, 180, 120, 16, 16, $red);
$c = [430, 300]; $pts = []; foreach ([[-100, -70], [100, -70], [100, 70], [-100, 70]] as [$x, $y]) { $a = 0.18; $pts[] = (int) round($c[0] + $x * cos($a) - $y * sin($a)); $pts[] = (int) round($c[1] + $x * sin($a) + $y * cos($a)); }
imagefilledpolygon($im, $pts, imagecolorallocate($im, 60, 80, 110));
imagepng($im, MEDIA_DIR . '/vitre.png'); $ins->execute(['Scan de la boîte DURAND', 'image', 'vitre.png', 'vitre.png', '']); $m['vitre'] = (int) $pdo->lastInsertId();
$im2 = imagecreatetruecolor(600, 450); imagefill($im2, 0, 0, imagecolorallocate($im2, 255, 255, 255)); imagefilledrectangle($im2, 40, 40, 260, 220, imagecolorallocate($im2, 240, 220, 200)); imagepng($im2, MEDIA_DIR . '/clair.png');
// la photo de l'enquête : du grain, un morceau recopié (aligné sur la grille JPEG)
mt_srand(3); $ph = imagecreatetruecolor(320, 240); for ($y = 0; $y < 240; $y++) for ($x = 0; $x < 320; $x++) { $v = 60 + mt_rand(0, 120); imagesetpixel($ph, $x, $y, imagecolorallocate($ph, $v, (int) ($v * 0.9), (int) ($v * 0.8))); }
imagecopy($ph, $ph, 232, 144, 48, 48, 48, 48); imagejpeg($ph, MEDIA_DIR . '/rue.jpg', 96);
$ins->execute(['La rue VALOMBRE', 'image', 'rue.jpg', 'rue.jpg', '']); $m['rue'] = (int) $pdo->lastInsertId();
// deux portraits de Jeanne, en 1920 et vers 1950, avec son visage marqué à la main
foreach ([['p1920.png', 'Jeanne en 1920', '1920', [180, 150, 120]], ['p1950.png', 'Jeanne vers 1950', 'vers 1950', [150, 150, 150]]] as [$f, $tt, $d, $col]) {
  $q = imagecreatetruecolor(200, 200); imagefill($q, 0, 0, imagecolorallocate($q, 230, 230, 230)); imagefilledellipse($q, 100, 90, 70, 90, imagecolorallocate($q, ...$col)); imagepng($q, MEDIA_DIR . "/$f");
  $ins->execute([$tt, 'image', $f, $f, $d]); $id = (int) $pdo->lastInsertId(); $m[$f] = $id;
  $pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?, 1, 30, 20, 40, 50)")->execute([$id]); }
$ins->execute(['Cassette « Noël chez les MAZAUD »', 'audio', 'son.wav', '', '']); $m['son'] = (int) $pdo->lastInsertId();
echo json_encode($m);`));
    const mediaCount = () => Number(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo $p->query('SELECT COUNT(*) FROM media')->fetchColumn();`));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-retouch-mode', 'advanced'); } catch (_) {} window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’enquête (déjà là) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_EXT?.rtPlus?.merge && window.LCNDA_EXT?.openRetouch && window.LCNDA_EXT?.enquetePhotoPlus?._outils3b && window.LCNDA_EXT?.enqueteSon && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const post = (op, b = {}) => page.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const get = (op, q = {}) => page.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(x => { if (x.querySelector('button')) x.remove(); }));
        const undoClick = async () => { await sleep(200); const ok = await page.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(900); return ok; };

        /* ── 🖼 la Retouche ── */
        const D = 'dialog.h-retouch';
        await page.evaluate(id => { const S = window.LCNDA_APP.state; S.lightboxMedia = [{ id, filename: 'vitre.png', title: 'Scan de la boîte DURAND', media_type: 'image' }]; S.lightboxIndex = 0; window.LCNDA_EXT.openRetouch('', null, { advanced: true }); }, seedIds.vitre);
        await page.waitForSelector(`${D} [data-rt-canvas]`); await sleep(500);
        const cmd = async (k, sel) => { await page.evaluate(([d, kk]) => document.querySelector(`${d} [data-rt-cmd="plus:${kk}"]`).click(), [D, k]); await page.waitForSelector(`${D} ${sel}`, { timeout: 15000 }); await sleep(200); };
        const history = () => page.$$eval(`${D} .h-rt-history li span`, l => l.map(s => s.textContent));
        const ok = async cls => { await page.click(`${D} .${cls} [data-v3-ok]`); await page.waitForFunction(([d, c]) => !document.querySelector(`${d} .${c}`), [D, cls], { timeout: 20000 }); await sleep(300); };
        const at = async (sel, fx, fy) => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width * fx, b.y + b.height * fy]; };
        const drag = async (sel, a, b2) => { const [x0, y0] = await at(sel, ...a), [x1, y1] = await at(sel, ...b2); await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await page.mouse.move(x1, y1, { steps: 4 }); await page.mouse.up(); };
        await t('🧰 menu Image › Plus d’outils : les huit commandes sont là', async () => {
            const ks = await page.$$eval(`${D} [data-rt-cmd^="plus:"]`, l => l.map(b => b.dataset.rtCmd)); for (const k of ['redEye', 'dodge', 'colors', 'histo', 'lens', 'freq', 'split', 'merge']) assert.ok(ks.includes('plus:' + k), k);
        });
        await t('22 👁 un clic sur chaque œil : la pupille est corrigée, ↶ annule le clic, « Appliquer » pose un calque', async () => {
            await cmd('redEye', '.h-rt-v3-redeye [data-re-cv]'); const cv = `${D} .h-rt-v3-redeye [data-re-cv]`;
            const red = () => page.$eval(cv, c => [...c.getContext('2d').getImageData(110, 120, 1, 1).data].slice(0, 3));
            assert.ok((await red())[0] > 180);
            await page.mouse.click(...await at(cv, 110 / 600, 120 / 450)); await sleep(100); assert.ok((await red())[0] < 140, `après : ${await red()}`);
            await page.click(`${D} [data-re-undo]`); assert.ok((await red())[0] > 180, 'annulé');
            await page.click(`${D} [data-re-find]`); await sleep(150); assert.ok((await red())[0] < 140, 'trouvé tout seul');
            await ok('h-rt-v3-redeye'); assert.ok((await history()).some(s => /Yeux rouges/.test(s)));
        });
        await t('25 📊 histogramme et pipette : statistiques, un point posé (RVB, TSL, code), enlevé', async () => {
            await cmd('histo', '.h-rt-v3-histo [data-hi-cv]'); const P = `${D} .h-rt-v3-histo`;
            assert.ok((await page.$$(`${P} [data-hi-stats] tr`)).length >= 7);
            await page.mouse.click(...await at(`${P} [data-hi-cv]`, 0.5, 0.05)); await sleep(150);
            const row = await page.textContent(`${P} [data-hi-pts] tbody tr`); assert.match(row, /250, 250, 250/); assert.match(row, /#fafafa/);
            await page.click(`${P} [data-hi-del="0"]`); assert.match(await page.textContent(`${P} [data-hi-pts]`), /Aucun point/);
            await page.click(`${P} [data-v3-cancel]`); await sleep(200);
        });
        await t('28 🗂 deux photos repérées sur la vitre ; « Créer 2 médias » ; ↶ les retire', async () => {
            const n0 = mediaCount(); await cmd('split', '.h-rt-v3-split [data-sp-svg] [data-sp-q]'); const P = `${D} .h-rt-v3-split`;
            assert.equal((await page.$$(`${P} [data-sp-q]`)).length, 2); assert.match(await page.textContent(`${P} [data-v3-ok]`), /2/);
            await shot('v3b-split.png'); await page.click(`${P} [data-v3-ok]`);
            await page.waitForFunction(p => !document.querySelector(p), P, { timeout: 20000 }); await sleep(300);
            assert.equal(mediaCount(), n0 + 2); assert.ok(await undoClick(), 'bouton ↶'); await sleep(500); assert.equal(mediaCount(), n0);
            await clearToasts();
        });
        await t('26 🔭 correction d’objectif : distorsion réglée, grille, calque posé', async () => {
            await cmd('lens', '.h-rt-v3-lens [data-ln-cv]');
            await page.$eval(`${D} .h-rt-v3-lens [data-v3="distort"]`, i => { i.value = '30'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
            assert.ok(await page.$(`${D} .h-rt-v3-lens [data-ln-grid-svg]`)); await ok('h-rt-v3-lens'); assert.ok((await history()).some(s => /Correction d’objectif/.test(s)));
        });
        await t('27 🧵 séparation de fréquences : un coup de pinceau « lisser les tons », calque posé', async () => {
            await cmd('freq', '.h-rt-v3-freq [data-fq-cv]'); await drag(`${D} .h-rt-v3-freq [data-fq-cv]`, [0.1, 0.2], [0.4, 0.4]); await sleep(200);
            assert.equal(await page.$eval(`${D} [data-fq-undo]`, b => b.disabled), false); await ok('h-rt-v3-freq'); assert.ok((await history()).some(s => /Séparation de fréquences/.test(s)));
        });
        await t('23 ☀ densité − : un coup de pinceau éclaircit, ↶ annule le coup, calque posé', async () => {
            await cmd('dodge', '.h-rt-v3-dodge [data-dd-cv]'); const cv = `${D} .h-rt-v3-dodge [data-dd-cv]`;
            await page.click(`${D} .h-rt-v3-dodge [data-v3s="tool:burn"]`); await drag(cv, [0.15, 0.2], [0.4, 0.25]); await sleep(150);
            assert.equal(await page.$eval(`${D} [data-dd-undo]`, b => b.disabled), false); await ok('h-rt-v3-dodge'); assert.ok((await history()).some(s => /Densité et éponge/.test(s)));
        });
        await t('29 🌗 fusion HDR avec une photo plus claire de la même vue (depuis l’ordinateur)', async () => {
            await cmd('merge', '.h-rt-v3-merge [data-mg-list]'); await page.setInputFiles(`${D} .h-rt-v3-merge [data-mg-file]`, path.join(media, 'clair.png'));
            await page.waitForFunction(d => !document.querySelector(`${d} .h-rt-v3-merge [data-v3-ok]`).disabled, D, { timeout: 10000 });
            await ok('h-rt-v3-merge'); assert.ok((await history()).some(s => /Fusion HDR/.test(s)));
        });
        await t('24 🎛 mélangeur : modèle « noir et blanc, filtre rouge », calque posé', async () => {
            await cmd('colors', '.h-rt-v3-colors [data-cl-cv]'); await page.selectOption(`${D} .h-rt-v3-colors [data-cl-mp]`, 'bwred'); await sleep(200);
            assert.equal(await page.$eval(`${D} .h-rt-v3-colors [data-cl-mono]`, i => i.checked), true);
            await ok('h-rt-v3-colors'); assert.ok((await history()).some(s => /Couleurs \(mélangeur/.test(s)));
        });
        await t('réglages gardés dans genealogie-retouch-outils', async () => {
            const s = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-retouch-outils') || '{}')); assert.ok(s.redeye && s.dodge && s.split, Object.keys(s).join());
        });
        await t('390 px clair et sombre : les panneaux de la Retouche ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const theme of ['light', 'dark']) {
                await page.emulateMedia({ colorScheme: theme }); await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await cmd('histo', '.h-rt-v3-histo [data-hi-cv]');
                const o = await page.$eval(`${D} .h-rt-v3-histo`, p => ({ sw: p.scrollWidth, cw: p.clientWidth, r: p.getBoundingClientRect().right }));
                assert.ok(o.sw <= o.cw + 1 && o.r <= 391, `${theme} ${JSON.stringify(o)}`); await shot(`v3b-histo-390-${theme}.png`);
                await page.click(`${D} .h-rt-v3-histo [data-v3-cancel]`); await sleep(150);
            }
            await page.setViewportSize({ width: 1400, height: 950 }); await page.emulateMedia({ colorScheme: 'light' }); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await page.evaluate(d => document.querySelector(d)?.close(), D); await sleep(300);
        });

        /* ── 🔎 l'enquête photo ── */
        const q = await post('create', { media_ids: [seedIds.rue], title: 'La rue VALOMBRE' }), ID = q.id;
        await post('link_save', { inquiry_id: ID, kind: 'person', ref_id: 1 });
        await post('clue_save', { inquiry_id: ID, kind: 'lieu', text: 'Enseigne de la boulangerie DURAND', certainty: 'probable', url: 'https://fr.wikipedia.org/wiki/Boulangerie' });
        await page.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), ID); await page.waitForSelector('dialog.ep-dlg', { timeout: 15000 }); await sleep(600);
        const Q = 'dialog.epo-dlg[open]';
        const openAide = async k => { await page.evaluate(() => document.querySelectorAll('dialog.epo-dlg[open]').forEach(d => d.close())); await page.evaluate(k2 => window.LCNDA_EXT.enquetePhotoPlus.open(k2, window.LCNDA_EXT.enquetePhoto.current.api()), k); await page.waitForSelector(Q, { timeout: 8000 }); await sleep(300); };
        await t('les cinq aides sont dans la grille, chacune une fois', async () => {
            await page.evaluate(() => { const c = window.LCNDA_EXT.enquetePhoto.current; c.st.panel = 'aides'; c.renderSide(); }); await sleep(200);
            const ks = await page.$$eval('dialog.ep-dlg [data-ep-aidek]', l => l.map(b => b.dataset.epAidek));
            for (const k of ['retouche3b', 'histo3b', 'deflou3b', 'ages3b', 'pdf3b']) assert.equal(ks.filter(x => x === k).length, 1, k);
        });
        await t('153 🕵 ELA puis zones recopiées : résultats dits, limites affichées, indice gardé', async () => {
            await openAide('retouche3b'); assert.match(await page.textContent(`${Q} .epo-limits`), /messagerie/);
            await page.click(`${Q} [data-epo-ela]`); await page.waitForFunction(s => /ELA/.test(document.querySelector(`${s} [data-epo-out]`)?.textContent || ''), Q, { timeout: 15000 });
            await page.click(`${Q} [data-epo-clone]`); await page.waitForFunction(s => /Zones recopiées : 1/.test(document.querySelector(`${s} [data-epo-out]`)?.textContent || ''), Q, { timeout: 15000 });
            const n0 = (await get('get', { id: ID })).inquiry.clues.length; await page.click(`${Q} [data-epo-keep]`); await sleep(800);
            const c = (await get('get', { id: ID })).inquiry.clues; assert.equal(c.length, n0 + 1); assert.match(c[c.length - 1].why || '', /ELA/);
            await clearToasts();
        });
        await t('154 📊 histogramme RVB : lecture, niveaux automatiques, aperçu', async () => {
            await openAide('histo3b'); assert.ok((await page.$$(`${Q} [data-epo-read] li`)).length >= 1);
            await page.click(`${Q} [data-epo-auto]`); await sleep(200); assert.ok(await page.$eval(`${Q} [data-epo-pv]`, c => c.width > 10));
        });
        await t('155 🔍 déflouer un détail : cadre glissé, netteté mesurée avant → après', async () => {
            await openAide('deflou3b'); const cv = `${Q} [data-epo-stage] canvas`; await drag(cv, [0.2, 0.2], [0.5, 0.5]);
            await page.click(`${Q} [data-epo-go]`); await page.waitForFunction(s => /→/.test(document.querySelector(`${s} [data-epo-sharp]`)?.textContent || ''), Q, { timeout: 30000 });
            const [a, b] = (await page.textContent(`${Q} [data-epo-sharp]`)).match(/\d+/g).map(Number); assert.ok(b > a, `${a} → ${b}`);
        });
        await t('156 👤 serveur : les visages marqués à la main, rangés par année (cadres en 0–1)', async () => {
            const r = await get('zv_face_ages', { person_id: 1 }); assert.equal(r.person.name.includes('LACOMBE'), true);
            assert.deepEqual(r.faces.map(f => f.year), [1920, 1950]); assert.ok(Math.abs(r.faces[0].x - 0.3) < 1e-6 && Math.abs(r.faces[0].w - 0.4) < 1e-6);
            const p = await get('zv_tag_people', {}); assert.ok(p.people.some(x => x.id === 1 && x.n === 2));
        });
        await t('156 👤 la planche : deux visages côte à côte, un écarté puis repris, ⤓ PNG', async () => {
            await openAide('ages3b'); await page.waitForFunction(s => document.querySelectorAll(`${s} [data-epo-faces] figure`).length === 2, Q, { timeout: 10000 });
            assert.match(await page.textContent(`${Q} [data-epo-faces]`), /1920[\s\S]*1950/);
            await page.click(`${Q} [data-epo-f="0"]`); assert.ok(await page.$(`${Q} [data-epo-f="0"].is-off`)); await page.click(`${Q} [data-epo-f="0"]`);
            const dl = page.waitForEvent('download', { timeout: 8000 }); await page.click(`${Q} [data-epo-png]`); assert.match((await dl).suggestedFilename(), /\.png$/);
            assert.ok(await page.$(`${Q} [data-epo-layout]`), '📐');
        });
        await t('157 📄 rapport PDF : aperçu des pages, PDF téléchargé avec le lien ↗ de la source', async () => {
            await openAide('pdf3b'); await page.waitForFunction(s => document.querySelectorAll(`${s} [data-epo-pages] canvas`).length >= 1, Q, { timeout: 20000 });
            const dl = page.waitForEvent('download', { timeout: 30000 }); await page.click(`${Q} [data-epo-pdf]`); const d = await dl;
            const file = path.join(tmp, 'r.pdf'); await d.saveAs(file); const s = fs.readFileSync(file).toString('latin1');
            assert.ok(s.startsWith('%PDF-')); assert.match(s, /\/URI \(https:\/\/fr\.wikipedia\.org\/wiki\/Boulangerie\)/); fs.rmSync(file);
            await shot('v3b-pdf.png');
        });
        await t('390 px clair et sombre : les aides ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const theme of ['light', 'dark']) {
                await page.emulateMedia({ colorScheme: theme }); await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of ['retouche3b', 'ages3b']) { await openAide(k); const o = await page.$eval(Q, d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${k} ${theme} ${JSON.stringify(o)}`); }
                await shot(`v3b-ages-390-${theme}.png`);
            }
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await page.setViewportSize({ width: 1400, height: 950 });
            await page.emulateMedia({ colorScheme: 'light' }); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
        });

        /* ── 🎙 l'enquête sur un son ── */
        await t('158 🎙 « Nouvelle enquête sur un son » : la fenêtre s’ouvre (choisir ou importer)', async () => {
            await page.evaluate(() => window.LCNDA_EXT.enqueteSon.newSound()); await page.waitForSelector('dialog[open] [data-eso-pick]');
            assert.ok(await page.$('dialog[open] input[type=file][accept="audio/*"]')); await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        let SID = 0;
        await t('158 🎙 l’enquête « son » s’ouvre depuis l’enquête photo : spectrogramme, ronflement 50 Hz, craquements, supports datés ↗', async () => {
            SID = (await post('create', { media_ids: [seedIds.son], title: 'Cassette MAZAUD', kind: 'son' })).id;
            assert.equal((await get('get', { id: SID })).inquiry.kind, 'son');
            await page.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), SID); await page.waitForSelector('dialog.eso-dlg[open] [data-eso-found]', { timeout: 15000 });
            await page.waitForFunction(() => /50 Hz/.test(document.querySelector('dialog.eso-dlg [data-eso-found]')?.textContent || ''), null, { timeout: 30000 });
            const found = await page.textContent('dialog.eso-dlg [data-eso-found]'); assert.match(found, /craquements par minute/); assert.match(found, /Durée : 0:06/);
            assert.ok((await page.$$('dialog.eso-dlg [data-eso-sup] .eso-best li')).length >= 1); assert.ok((await page.$$('dialog.eso-dlg [data-eso-sup] a[href^="https://fr.wikipedia.org/"]')).length >= 2);
            assert.ok(await page.$eval('dialog.eso-dlg [data-eso-cv]', c => c.width > 100));
        });
        await t('158 🎙 « ＋ Indice » garde un constat ; un support gardé porte ses années', async () => {
            const n0 = (await get('get', { id: SID })).inquiry.clues.length;
            await page.click('dialog.eso-dlg [data-eso-keep="1"]'); await sleep(700); await page.click('dialog.eso-dlg [data-eso-sup-keep]'); await sleep(800);
            const c = (await get('get', { id: SID })).inquiry.clues; assert.equal(c.length, n0 + 2); const s = c.find(x => /Support possible/.test(x.text)); assert.ok(s && s.date_from > 1800 && /^https:/.test(s.url), JSON.stringify(s));
            assert.ok((await page.$$('dialog.eso-dlg [data-eso-clues] li')).length >= 2);
        });
        await t('390 px clair et sombre : l’écran du son ne déborde pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const theme of ['light', 'dark']) {
                await page.emulateMedia({ colorScheme: theme }); await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme); await sleep(200);
                const o = await page.$eval('dialog.eso-dlg', d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${theme} ${JSON.stringify(o)}`);
                await shot(`v3b-son-390-${theme}.png`);
            }
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} outils v3b (retouche, enquête photo, son) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
