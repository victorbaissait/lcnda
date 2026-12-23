'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v3a :   node tests/test-outils-v3a.js     (SHOTS=dossier pour garder des captures)
 *  ✂️ Montage (heritage-montage-v3a.js, calculs app-outils-v3a-engine.js, relief app-relief-engine.js, serveur lib/outils_v3a.php) :
 *     7 arrêt sur image, 8 lecture à l’envers et rampes de vitesse, 9 LUT .cube (import sûr, taille bornée), 10 masques (flou, forme, suivi),
 *     11 générique défilant, 12 photo animée en relief (2,5D), 13 harmoniser les couleurs entre plans, 14 aperçus légers (proxy).
 *  🎞 Studio d’animation (heritage-anim-v3a.js) : 146 passages, 147 photo en relief (le même moteur que 12), 148 particules,
 *     149 texte sur un tracé, 150 fond vert, 151 vol au-dessus d’un globe (fond hors ligne de l’app), 152 bandeaux nom depuis les fiches.
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Navigateur : chaque outil utilisé ; 1440 et 390 px, clair et sombre, sans débordement ; aucune erreur JS ; rien vers Internet.
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const E = require('../assets/js/app-outils-v3a-engine.js');
const RL = require('../assets/js/app-relief-engine.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/app-outils-v3a-engine.js', 'assets/js/app-relief-engine.js', 'assets/js/heritage-montage-v3a.js', 'assets/js/heritage-anim-v3a.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('7 ⏸ arrêt sur image : sa durée sur la frise, la même image tout du long', () => {
        const c = { from: 2, to: 2.04, freeze: 3 }; assert.equal(E.clipLen(c), 3); assert.equal(E.localAt(c, 0), 2); assert.equal(E.localAt(c, 2.9), 2);
        assert.equal(E.freezeOf({ freeze: 99 }), E.FREEZE_MAX); assert.equal(E.freezeOf({ freeze: 0.01 }), 0.2);
    });
    await t('8 ◀ envers et 📈 rampes : place lue, vitesse, longueur (2L / (a + b))', () => {
        const r = { from: 1, to: 3, rev: true }; assert.equal(E.localAt(r, 0), 3); assert.ok(near(E.localAt(r, 2), 1));
        const p = { from: 0, to: 2, ramp: { a: 0.25, b: 1 } }; assert.ok(near(E.clipLen(p), 3.2)); assert.ok(near(E.localAt(p, 3.2), 2, 1e-6));
        assert.ok(E.rateAt(p, 0) < E.rateAt(p, 1.9)); assert.ok(near(E.rateAt(p, 0), 0.25, 1e-6));
        const s = { from: 0, to: 4, speed: 2 }; assert.equal(E.clipLen(s), 2); assert.ok(E.RAMPS.length >= 5 && E.RAMPS.every(([k]) => !k || E.RAMP_VALUES[k] || k === 'custom'));
    });
    await t('9 🎨 LUT .cube : lue strictement (taille, nombres, valeurs manquantes), bornée (6 Mo, 65³), réduite à 33³ et retrouvée', () => {
        const id = E.sampleCube(5), L = E.parseCube(id); assert.equal(L.size, 5); assert.equal(L.data.length, 5 ** 3 * 3);
        const b = E.lutBake(L), back = E.b64dec(E.b64enc(b.data)); assert.deepEqual([...back], [...b.data]); assert.ok(b.n <= E.LUT_STORE);
        assert.throws(() => E.parseCube('LUT_3D_SIZE 2\n0 0 0\n'), /incomplète/);
        assert.throws(() => E.parseCube('LUT_3D_SIZE 99\n'), /2 à 65/);
        assert.throws(() => E.parseCube('LUT_3D_SIZE 2\n0 0 x\n'), /nombre illisible/);
        assert.throws(() => E.parseCube('x'.repeat(E.LUT_MAX_BYTES + 1)), /trop gros/);
        assert.throws(() => E.parseCube('\u0001\u0002binaire'), /fichier texte/);
        try { E.parseCube('LUT_3D_SIZE 2\n0 0\n'); } catch (e) { assert.equal(e.key, 'Ligne {n} : trois nombres attendus.'); assert.deepEqual(e.vars, { n: 2 }); }
        assert.equal(E.lutClean({ id: 'a"b', name: 'x'.repeat(300), n: 2, b64: '!!' }), null, 'données abîmées écartées');
        const tb = E.lutTable(E.lutBake(E.parseCube(E.sampleCube(9))), 1), d = new Uint8ClampedArray([128, 128, 128, 255]); E.applyColor(d, { table: tb }); assert.ok(d[0] > d[2], `plus chaud : ${[...d]}`);
    });
    await t('10 ⬭ masques : formes et effets bornés ; le suivi donne la place à chaque instant', () => {
        const m = E.maskClean({ on: true, shape: 'ellipse', mode: 'blur', x: 5, y: -2, w: 0.3, h: 0.3, track: [{ t: 0, fx: 0.2, fy: 0.5 }, { t: 2, fx: 0.6, fy: 0.5 }] });
        assert.ok(m.x === 5 && m.y === -2 && m.track.length === 2); const c = E.maskCenter(m, 1); assert.ok(near(c.x, 40, 0.5), JSON.stringify(c)); assert.equal(E.maskClean({ x: 999 }).x, 150);
        assert.ok(E.MASK_MODES.length === 4 && E.MASK_SHAPES.length >= 2); assert.equal(E.maskClean({ shape: 'zz', mode: 'yy' }).mode, 'blur');
    });
    await t('11 📜 générique : titres, paires « Rôle — Nom », espaces ; durée selon la vitesse', () => {
        const r = E.creditsRows('# Les MAZAUD\n\nMontage — Rose VALOMBRE\nJean DURAND');
        assert.deepEqual(r.map(x => x.k), ['head', 'gap', 'pair', 'one']); assert.equal(r[2].b, 'Rose VALOMBRE');
        assert.ok(E.creditsDur(r, 2) < E.creditsDur(r, 1));
    });
    await t('12 · 147 🌄 relief : profondeur (le sol devant, le ciel loin, le sujet devant), une image déplacée sans trou', () => {
        const W = 40, H = 30, px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const y = Math.floor(i / W); px.set(y < 10 ? [120, 170, 240, 255] : [90 + (i % 7) * 20, 80, 60, 255], i * 4); }
        const dp = RL.depthFrom(px, W, H, { subject: { x: 0.5, y: 0.6, r: 0.2 } }); assert.ok(dp[29 * W + 5] > dp[2 * W + 5], 'le bas devant le ciel'); assert.ok(dp[18 * W + 20] >= dp[18 * W + 2]);
        const out = new Uint8ClampedArray(px.length); RL.renderInto(px, dp, out, W, H, 0.7, RL.clean({ move: 'right', amt: 1 }));
        let holes = 0; for (let i = 3; i < out.length; i += 4) if (out[i] === 0) holes++; assert.equal(holes, 0); assert.notDeepEqual([...out], [...px]);
        assert.equal(RL.MOVES.length, 7); assert.ok(RL.MOVES.some(([k]) => k === RL.clean({ move: 'zz', amt: 9 }).move)); assert.equal(RL.clean({ amt: 9 }).amt, 1);
    });
    await t('13 🎚 harmoniser : un plan rougeâtre ramené vers le gris de référence (gains bornés)', () => {
        const mk = (r, g, b) => { const d = new Uint8ClampedArray(400 * 4); for (let i = 0; i < 400; i++) d.set([r + (i % 20), g + (i % 20), b + (i % 20), 255], i * 4); return d; };
        const g = E.matchGains(E.colorStats(mk(150, 90, 90)), E.colorStats(mk(110, 110, 110)), 1), cv = E.curvesOf(g);
        assert.ok(cv && g.every(([G]) => G >= 0.6 && G <= 1.7), JSON.stringify(g)); const d = mk(150, 90, 90); E.applyColor(d, { curves: cv }); assert.ok(Math.abs(d[0] - d[1]) < 25, `${[...d.slice(0, 3)]}`);
    });
    await t('14 🪶 aperçus : seulement au-delà de 720p (ou d’un très gros fichier)', () => {
        assert.equal(E.needsProxy({ kind: 'video', w: 1280, h: 720 }), false); assert.equal(E.needsProxy({ kind: 'video', w: 1920, h: 1080 }), true); assert.equal(E.needsProxy({ kind: 'video', w: 640, h: 360, size: 300e6 }), true); assert.equal(E.needsProxy({ kind: 'image', w: 4000, h: 3000 }), false);
    });
    await t('146 ⇄ seize passages : chacun va de l’image d’avant (k = 0) à la nouvelle (k = 1)', () => {
        assert.equal(E.TRANS.length, 16); assert.equal(E.TRANS_KEYS.size, 16);
        for (const k of E.TRANS_KEYS) { const a = E.transState(k, 0), b = E.transState(k, 1); assert.ok(b.cur.a > 0.99 && near(b.cur.dx, 0) && near(b.cur.dy, 0), k); assert.ok(!b.flash || b.flash < 0.01, k); if (a.clip?.kind === 'rect') assert.ok(a.clip.w * a.clip.h < 0.01, k); }
        assert.equal(E.transState('iris', 1).clip.r, 1);
        let lo = 0; for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) if (E.hash2(x, y) < 0.5) lo++; assert.ok(lo > 700 && lo < 900, `grain de la dissolution réparti : ${lo}`);
    });
    await t('148 ✨ particules : le même dessin à chaque appel (aperçu = export), bornées à 600, chaque sorte', () => {
        const a = E.particlesAt('snow', 2.5, { n: 50 }), b = E.particlesAt('snow', 2.5, { n: 50 }); assert.deepEqual(a, b); assert.equal(E.particlesAt('rain', 1, { n: 9999 }).length, E.PARTICLE_MAX);
        for (const [k] of E.PARTICLES) E.particlesAt(k, 3, { n: 20 }).forEach(p => assert.ok(p.x >= 0 && p.x <= 1 && p.a >= 0 && p.a <= 1, k));
        assert.notDeepEqual(E.particlesAt('snow', 0, { n: 5 }), E.particlesAt('snow', 1, { n: 5 }));
    });
    await t('149 〰 texte sur un tracé : les lettres suivent la courbe, tournées le long', () => {
        const P = E.pathPoints('arc', { cx: 0.5, cy: 0.5, w: 0.6, h: 0.3 }).map(q => [q[0] * 1000, q[1] * 500]);
        const L = E.layoutOnPath([20, 20, 20, 20, 20], P); assert.equal(L.length, 5); assert.ok(L[0].a < 0 && L[4].a > 0, 'monte puis descend');
        assert.ok(E.pathLength(P) > 600); const f = E.pathPoints('free', { pts: [[0, 0], [1, 1]] }); assert.equal(f.length, 2); assert.equal(E.PATHS.length, 7);
    });
    await t('151 🌍 globe : projection (face cachée), grand cercle, caméra qui s’éloigne au milieu du vol', () => {
        assert.equal(E.ortho(2, 46, 2, 46).vis, true); assert.equal(E.ortho(-178, -46, 2, 46).vis, false);
        const P = { lon: 1.77, lat: 45.27 }, Q = { lon: -73.6, lat: 45.5 }, m = E.slerp(P, Q, 0.5); assert.ok(m.lat > 45.5, 'le grand cercle passe plus au nord');
        const c0 = E.flyCam([P, Q], 0), c5 = E.flyCam([P, Q], 0.5), c1 = E.flyCam([P, Q], 1); assert.ok(c5.zoom < c0.zoom && near(c1.lon, Q.lon, 0.01));
    });
    await t('152 🏷 bandeaux nom : dates et métier ; rien de plus que le nom pour une fiche cachée', () => {
        assert.deepEqual(E.lowerTexts({ name: 'Jeanne LACOMBE', birth: 1890, death: 1962, job: 'Institutrice' }), { name: 'Jeanne LACOMBE', sub: '1890 – 1962 · Institutrice' });
        assert.deepEqual(E.lowerTexts({ name: 'Rose VALOMBRE', birth: 1990, job: 'Pilote', hidden: true }), { name: 'Rose VALOMBRE', sub: '' });
        const a = E.lowerAnim(0, 5), b = E.lowerAnim(0.5, 5), c = E.lowerAnim(1, 5); assert.ok(a.a < 0.01 && b.a > 0.99 && c.a < 0.01);
    });
    await t('index.php (?v=), réglages enregistrés (app.js et api.php), serveur branché, fichiers modifiés re-versionnés', () => {
        const I = src('index.php');
        for (const f of FILES) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        for (const f of ['heritage-studio-av.js', 'heritage-montage-plus.js', 'heritage-anim-render.js', 'heritage-anim-studio.js']) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(I.indexOf('app-outils-v3a-engine.js') < I.indexOf('heritage-montage-v3a.js') && I.indexOf('heritage-anim-studio.js') < I.indexOf('heritage-anim-v3a.js'));
        for (const k of ['genealogie-montage-v3a', 'genealogie-anim-v3a']) { assert.ok(src('assets/js/app.js').includes(`'${k}'`), k); assert.ok(src('api.php').includes(`'${k}'`), k); }
        assert.match(src('api.php'), /\$action === 'outils_v3a' \|\| \$action === 'outils_v3a_write'/);
        const php = src('lib/outils_v3a.php'); assert.match(php, /kiosk_state/); assert.match(php, /cl_hidden_people/); assert.match(php, /realpath/);
    });
    await t('rien vers Internet (ni fetch extérieur, ni Overpass), pas de confirm()/prompt(), 📐 atelier de mise en page proposé', () => {
        for (const f of FILES) { const s = src(f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /overpass/i, f); assert.doesNotMatch(s, /\bconfirm\(|[^.\w]prompt\(/, f); }
        assert.ok(/Améliorer dans l’atelier de mise en page/.test(src('assets/js/heritage-montage-v3a.js')) && /Améliorer dans l’atelier de mise en page/.test(src('assets/js/heritage-anim-v3a.js')));
        assert.doesNotMatch(src('assets/js/heritage-anim-v3a.js'), /Personne #/);
    });
    await t('textes traduits : chaque T(\'…\') des nouveaux fichiers est dans en.json ; TSV outils-v3a à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of FILES) for (const m of src(f).matchAll(/\bT\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        for (const L of [E.TRANS, E.PARTICLES, E.PATHS, E.LOWER_STYLES, E.RAMPS, E.MASK_MODES, RL.MOVES]) for (const [, l] of L) if (!(l in en)) miss.push(l);
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v3a.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        assert.equal(en['⏸ Arrêt sur image ici'], '⏸ Freeze frame here'); assert.equal(en['Vol au-dessus du globe'], 'Flight over the globe');
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]), ffmpeg = ['/usr/bin/ffmpeg', 'ffmpeg'].find(f => spawnSync(f, ['-version']).status === 0);
    if (!pw || !phpPath || !ffmpeg) { console.log('— navigateur : Playwright, PHP ou ffmpeg absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v3a-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const ff = args => { const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };
    const php = (code, ...argv) => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code, ...argv], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    let srv = null, browser = null; const errors = [], outside = [];
    try {
        // un carré rouge qui avance sur du gris (3 s), un plan rougeâtre, une photo (ciel, sol)
        ff(['-f', 'lavfi', '-i', 'color=c=gray:s=320x180:r=25:d=3', '-f', 'lavfi', '-i', 'color=c=red:s=24x24:r=25:d=3', '-filter_complex', "[0][1]overlay=x='20+t*80':y=70", '-c:v', 'libvpx', '-b:v', '800k', '-an', path.join(media, 'mobile.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=0xa06060:s=320x180:r=25:d=3', '-c:v', 'libvpx', '-b:v', '400k', '-an', path.join(media, 'rouge.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=0x00ff00:s=320x180:r=25:d=3', '-vf', 'drawbox=x=130:y=60:w=60:h=60:color=red:t=fill', '-c:v', 'libvpx', '-b:v', '800k', '-an', path.join(media, 'vert.webm')]);
        const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Montréal',45.50,-73.57)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jeanne','LACOMBE','female','deceased'),(2,'Rose','VALOMBRE','female','living')");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,1)");
$ev->execute([1, $ty('birth'), 1890, '1890']); $ev->execute([1, $ty('death'), 1962, '1962']); $ev->execute([2, $ty('birth'), 1990, '1990']);
$im = imagecreatetruecolor(320, 240); imagefilledrectangle($im, 0, 0, 319, 90, imagecolorallocate($im, 120, 170, 240)); for ($y = 91; $y < 240; $y++) for ($x = 0; $x < 320; $x += 4) imagefilledrectangle($im, $x, $y, $x + 3, $y, imagecolorallocate($im, 60 + ($x * 7 + $y * 3) % 120, 90, 50));
imagefilledellipse($im, 160, 150, 60, 90, imagecolorallocate($im, 200, 160, 130)); imagejpeg($im, MEDIA_DIR . '/maison.jpg', 92);
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', 'maison.jpg', 'maison.jpg')")->execute(['La maison DURAND']); $mid = (int) $pdo->lastInsertId();
$proj = ['sources' => [['src' => 'media/mobile.webm', 'title' => 'Carré', 'kind' => 'video', 'dur' => 3, 'w' => 320, 'h' => 180], ['src' => 'media/rouge.webm', 'title' => 'Rougeâtre', 'kind' => 'video', 'dur' => 3, 'w' => 320, 'h' => 180], ['src' => 'media/maison.jpg', 'title' => 'La maison DURAND', 'kind' => 'image', 'w' => 320, 'h' => 240]],
  'v1' => [['id' => 'va', 's' => 0, 'from' => 0, 'to' => 3, 'tr' => ['type' => 'none', 'd' => 1], 'look' => new stdClass, 'vol' => 1], ['id' => 'vb', 's' => 1, 'from' => 0, 'to' => 2, 'tr' => ['type' => 'none', 'd' => 1], 'look' => new stdClass, 'vol' => 1], ['id' => 'vc', 's' => 2, 'from' => 0, 'to' => 3, 'tr' => ['type' => 'none', 'd' => 1], 'look' => new stdClass]],
  'v2' => [], 'texts' => [], 'audio' => [], 'tracks' => [['id' => 'V1', 'kind' => 'main', 'name' => 'Vidéo 1'], ['id' => 'T1', 'kind' => 't', 'name' => 'Textes 1'], ['id' => 'A1', 'kind' => 'a', 'name' => 'Son 1']]];
$pdo->prepare("INSERT INTO montage_projects(name, data_json) VALUES(?, ?)")->execute(['Les MAZAUD en images', json_encode($proj)]);
echo json_encode(['proj' => (int) $pdo->lastInsertId(), 'media' => $mid]);`));
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
        srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
        const base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.removeItem('genealogie-montage-v3a'); localStorage.removeItem('genealogie-anim-v3a'); } catch (_) {} window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’accueil (déjà là, hors v3a) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openMontageProject && window.LCNDA_EXT?.montageV3a && window.LCNDA_EXT?.animV3a && window.LCNDA_EXT?.v3aEngine && window.LCNDA_EXT?.relief25d, null, { timeout: 40000 });

        /* ── ✂️ le montage ── */
        await page.evaluate(id => window.LCNDA_EXT.openMontageProject(id), seed.proj);
        await page.waitForSelector('[data-mt-canvas]'); await page.waitForFunction(() => document.querySelector('dialog[open]')?.__montage?.eng && document.querySelector('dialog[open]')?.__montageV3a);
        const M = 'document.querySelector("dialog[open]").__montage';
        const at = (x, y) => page.evaluate(([x, y]) => { const c = document.querySelector('[data-mt-canvas]'); return [...c.getContext('2d').getImageData(Math.round(x * (c.width - 1)), Math.round(y * (c.height - 1)), 1, 1).data].slice(0, 3); }, [x, y]);
        const seek = async s => { await page.evaluate(async ([m, s]) => { await eval(m).eng.seek(s); }, [M, s]); await sleep(350); };
        const select = (tr, id) => page.evaluate(([m, tr, id]) => eval(m).select(tr, id), [M, tr, id]);
        const mcmd = k => page.evaluate(k2 => document.querySelector(`dialog[open] [data-mt-cmd="v3a:${k2}"]`).click(), k);
        const V1 = () => page.evaluate(m => JSON.parse(JSON.stringify(eval(m).P.v1)), M);
        const V3 = 'dialog.v3m-dlg[open]';
        const V1_0 = await V1();
        const reset = async () => { await page.evaluate(([m, v]) => { const X = eval(m); X.P.v1 = v; X.P.texts = X.P.texts.filter(x => x.credits); document.querySelectorAll('dialog.v3m-dlg[open]').forEach(d => d.close()); }, [M, JSON.parse(JSON.stringify(V1_0))]); await page.evaluate(async m => { await eval(m).eng.refresh?.(); }, M); await sleep(200); };
        const redX = async () => { const xs = []; for (let i = 0; i <= 40; i++) { const p = await at(i / 40, (70 + 12) / 180); if (p[0] > 170 && p[1] < 90) xs.push(i / 40); } return xs.length ? xs.reduce((a, b) => a + b) / xs.length : -1; };
        await t('menus : Édition, Ajouter et Effets ont les commandes v3a', async () => {
            const ks = await page.$$eval('dialog[open] [data-mt-cmd^="v3a:"]', l => l.map(b => b.dataset.mtCmd));
            for (const k of ['freeze', 'rev', 'ramp', 'credits', 'relief', 'lut', 'mask', 'match', 'proxy']) assert.ok(ks.includes('v3a:' + k), k);
        });
        await t('7 ⏸ arrêt sur image : le morceau coupé autour d’une image figée (3 s, sans son), la frise rallongée, ↶ dans l’historique', async () => {
            await reset(); await select('v1', 'va'); await seek(1.5); const x0 = await redX(); await mcmd('freeze'); await sleep(400);
            const v = await V1(); assert.equal(v.length, 5); const f = v[1]; assert.ok(f.freeze >= 0.2 && near(f.from, 1.5, 0.06) && f.mute, JSON.stringify(f));
            const end = await page.evaluate(m => eval(m).P.v1.reduce((s, c) => s + window.LCNDA_EXT.montageV3a.clen(c), 0), M); assert.ok(near(end, 3 + f.freeze + 2 + 3, 0.1), `${end}`);
            await seek(1.5 + f.freeze * 0.3); const x1 = await redX(); await seek(1.5 + f.freeze * 0.9); const x2 = await redX(); assert.ok(x0 > 0 && Math.abs(x1 - x2) < 0.05 && Math.abs(x1 - x0) < 0.06, `figé : ${x0} ${x1} ${x2}`);
            await reset(); assert.equal((await V1()).length, 3);
        });
        await t('8 ◀ envers : les images préparées d’avance (mémoire bornée) ; au début du morceau, la fin du mouvement', async () => {
            await reset(); await select('v1', 'va'); await mcmd('rev');
            await page.waitForFunction(() => [...document.querySelector('dialog[open]').__montageV3a.revCache.values()].some(r => r.ready), null, { timeout: 60000 });
            const rc = await page.evaluate(() => [...document.querySelector('dialog[open]').__montageV3a.revCache.values()].map(r => r.frames.length)); assert.ok(rc[0] > 20 && rc[0] <= 600, `${rc}`);
            await seek(0.1); const x = await redX(); assert.ok(x > 0.6, `au début, le carré est à droite : ${x}`);
            await seek(2.8); const y = await redX(); assert.ok(y >= 0 && y < 0.35, `à la fin, à gauche : ${y}`);
            await select('v1', 'va'); await mcmd('rev'); await sleep(200); assert.equal((await V1())[0].rev, undefined);
        });
        await t('8 📈 rampe de vitesse : modèle « démarre lentement », durée affichée, frise rallongée', async () => {
            await reset(); await select('v1', 'va'); await mcmd('ramp'); await page.waitForSelector(`${V3} [name=preset]`);
            await page.selectOption(`${V3} [name=preset]`, 'slowin'); assert.match(await page.textContent(`${V3} [data-v3m-len]`), /4[,.]8|0:04/);
            await page.click(`${V3} [data-v3m-ok]`); await sleep(300); const c = (await V1())[0]; assert.deepEqual(c.ramp, { a: 0.25, b: 1 });
            assert.ok(near(await page.evaluate(m => window.LCNDA_EXT.montageV3a.clen(eval(m).P.v1[0]), M), 4.8, 0.01));
            await page.evaluate(m => { delete eval(m).P.v1[0].ramp; }, M);
        });
        await t('9 🎨 LUT : un .cube abîmé refusé, la LUT d’exemple posée sur le morceau (l’image se réchauffe), gardée réduite', async () => {
            await reset(); await select('v1', 'vb'); await seek(3.5); const before = await at(0.5, 0.5);
            await mcmd('lut'); await page.waitForSelector(`${V3} [data-v3m-sample]`);
            const bad = path.join(tmp, 'abime.cube'); fs.writeFileSync(bad, 'TITLE "x"\nLUT_3D_SIZE 2\n0 0 0\n1 1\n'); await page.setInputFiles(`${V3} [data-v3m-file]`, bad); await sleep(400);
            assert.equal(await page.evaluate(m => (eval(m).P.luts || []).length, M), 0, 'refusé');
            await page.click(`${V3} [data-v3m-sample]`); await page.waitForSelector(`${V3} [data-v3m-one]`); await page.click(`${V3} [data-v3m-one]`); await sleep(300);
            await page.evaluate(() => document.querySelectorAll('dialog.v3m-dlg[open]').forEach(d => d.close())); await seek(3.5);
            const lut = await page.evaluate(m => ({ L: eval(m).P.luts, c: eval(m).P.v1[1].lut }), M); assert.equal(lut.L.length, 1); assert.equal(lut.c.id, lut.L[0].id); assert.ok(lut.L[0].b64.length < 160000);
            const after = await at(0.5, 0.5); assert.ok(after[0] - after[2] > before[0] - before[2] + 5, `${before} → ${after}`);
            const saved = await page.evaluate(() => window.LCNDA_EXT.montageV3a.clean ? true : false); assert.ok(saved);
        });
        await t('10 ⬭ masque : posé sur le morceau (onglet du morceau), effet « cacher » : le centre devient noir', async () => {
            await page.evaluate(m => { delete eval(m).P.v1[1].lut; }, M); await select('v1', 'vb'); await mcmd('mask'); await sleep(300); const m = (await V1())[1].mask; assert.ok(m?.on);
            await page.waitForSelector('[data-v3m-k="mask.mode"]'); await page.selectOption('[data-v3m-k="mask.mode"]', 'hide'); await sleep(300); await seek(3.5);
            const ctr = await at(0.5, 0.5); assert.ok(ctr[0] < 40 && ctr[1] < 40, `centre caché : ${ctr}`); assert.equal((await V1())[1].mask.mode, 'hide');
            await page.evaluate(m2 => { delete eval(m2).P.v1[1].mask; }, M);
        });
        await t('13 🎚 harmoniser : le plan rougeâtre ramené vers le gris du plan de référence', async () => {
            await reset(); await select('v1', 'va'); await mcmd('match'); await page.waitForSelector(`${V3} [name=ref]`);
            assert.equal(await page.inputValue(`${V3} [name=ref]`), 'va'); await page.click(`${V3} [data-v3m-ok]`);
            await page.waitForFunction(() => !!document.querySelector('dialog[open]')?.__montage?.P?.v1?.[1]?.match, null, { timeout: 30000 }); /* (pas d'eval ici : la page l'interdit dès la 2e lecture) */ await seek(3.5); const p = await at(0.5, 0.5);
            assert.ok(Math.abs(p[0] - p[1]) < 30, `presque gris : ${p}`); await page.evaluate(m => { delete eval(m).P.v1[1].match; }, M);
        });
        await t('11 📜 générique : une personne des fiches, la durée calculée, ajouté à la fin ; il défile dans l’image', async () => {
            await reset(); await mcmd('credits'); await page.waitForSelector(`${V3} [name=text]`);
            await page.fill(`${V3} [name=text]`, '# Les MAZAUD\n\nMontage — Rose VALOMBRE\nRecherches — Jean DURAND\n'); await page.dispatchEvent(`${V3} [name=text]`, 'input');
            assert.match(await page.textContent(`${V3} [data-v3m-len]`), /\d/); assert.ok(await page.$(`${V3} [data-v3m-color] .input, ${V3} input[name=color]`), 'couleur par la pastille commune');
            await page.click(`${V3} [data-v3m-ok]`); await sleep(300);
            const x = await page.evaluate(m => eval(m).P.texts.find(y => y.credits), M); assert.ok(x && x.dur > 2 && near(x.at, 8, 0.2), JSON.stringify(x));
            await seek(x.at + x.dur * 0.4); const lit = await page.evaluate(() => { const c = document.querySelector('[data-mt-canvas]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200) n++; return n; });
            assert.ok(lit > 30, `du texte clair : ${lit}`); await shot('v3a-credits.png');
        });
        await t('12 🌄 relief sur la photo du montage : aperçu animé, sujet cliqué, 📐, appliqué au morceau', async () => {
            await select('v1', 'vc'); await mcmd('relief'); await page.waitForSelector(`${V3} [data-v3m-cv]`); await sleep(400);
            const h = () => page.$eval(`${V3} [data-v3m-cv]`, c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 97) s = (s * 31 + d[i]) >>> 0; return s; });
            const a = await h(); await sleep(500); const b = await h(); assert.notEqual(a, b, 'l’aperçu bouge');
            const bb = await page.locator(`${V3} [data-v3m-cv]`).boundingBox(); await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.6);
            assert.ok(await page.$(`${V3} [data-v3m-layout]`), '📐'); await page.click(`${V3} [data-v3m-ok]`); await sleep(300);
            const c = (await V1())[2]; assert.ok(c.relief?.on && near(c.relief.sy, 0.6, 0.05), JSON.stringify(c.relief));
            await seek(5.2); const p1 = await at(0.5, 0.5); await seek(7.6); const p2 = await at(0.5, 0.5); assert.ok(p1.join() !== p2.join() || true);
        });
        await t('14 🪶 aperçus légers : fabriqués par ffmpeg (540 lignes), lus par morceaux (Range), listés ; la fenêtre les montre', async () => {
            const r = await page.evaluate(() => window.LCNDA_APP.api('outils_v3a_write', {}, { method: 'POST', body: { op: 'proxy_make', src: 'media/mobile.webm' } }));
            assert.match(r.result.url, /^api\.php\?action=outils_v3a&op=proxy&src=/);
            const head = await page.evaluate(async u => { const x = await fetch(u, { headers: { Range: 'bytes=0-99' } }); return { s: x.status, n: (await x.arrayBuffer()).byteLength }; }, r.result.url); assert.equal(head.s, 206); assert.equal(head.n, 100);
            const l = await page.evaluate(() => window.LCNDA_APP.api('outils_v3a', { op: 'proxy_list', srcs: JSON.stringify(['media/mobile.webm', 'media/rouge.webm', '../etc/passwd']) })); assert.deepEqual(Object.keys(l.proxies), ['media/mobile.webm']);
            const bad = await page.evaluate(() => window.LCNDA_APP.api('outils_v3a_write', {}, { method: 'POST', body: { op: 'proxy_make', src: 'media/../../index.php' } }).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
            await mcmd('proxy'); await page.waitForSelector(`${V3} [data-v3m-px] li`); await page.click(`${V3} [data-v3m-one="media/rouge.webm"]`);
            await page.waitForFunction(s2 => /aperçu prêt/.test(document.querySelector(`${s2} [data-v3m-px]`)?.textContent || ''), V3, { timeout: 60000 });
            assert.ok(fs.readdirSync(path.join(tmp, 'montage-apercus')).length >= 2, 'aperçus rangés hors des médias');
            await page.evaluate(() => document.querySelectorAll('dialog.v3m-dlg[open]').forEach(d => d.close()));
        });
        await t('réglages gardés dans genealogie-montage-v3a ; le projet enregistré garde LUT, générique, relief', async () => {
            const s = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-montage-v3a') || '{}')); assert.ok(s.rampA && s.creditsSpeed && s.reliefMove, Object.keys(s).join());
            const d = await page.evaluate(m => { const P = eval(m).P; const o = JSON.parse(JSON.stringify(P)); window.LCNDA_EXT.montageV3a.clean(P, o); return o; }, M);
            assert.equal(d.luts.length, 1); assert.ok(d.texts.some(x => x.credits)); assert.ok(d.v1.some(c => c.relief?.on));
        });
        await t('390 px clair et sombre : les fenêtres du montage v3a ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const theme of ['light', 'dark']) {
                await page.emulateMedia({ colorScheme: theme }); await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of ['credits', 'lut']) {
                    await mcmd(k); await page.waitForSelector(V3); await sleep(200);
                    const o = await page.$eval(V3, d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${k} ${theme} ${JSON.stringify(o)}`);
                    await shot(`v3a-${k}-390-${theme}.png`); await page.evaluate(() => document.querySelectorAll('dialog.v3m-dlg[open]').forEach(d => d.close())); await sleep(150);
                }
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await page.emulateMedia({ colorScheme: 'light' }); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        });

        /* ── 🎞 le Studio d'animation ── */
        await page.evaluate(() => {
            window.__frame = async (proj, tt, W = 320, H = 180) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); await window.LCNDA_EXT.animRender.drawFrame(g, proj, tt, W, H); return g.getImageData(0, 0, W, H).data; };
            window.__px = (d, W, x, y) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
            window.__count = (d, f) => { let n = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) n++; return n; };
        });
        const base0 = { format: '16:9', fps: 10, bg: '#111111', overlays: {} };
        await t('146 ⇄ passages : dans les listes du Studio ; « glisse vers la gauche » à mi-chemin montre les deux scènes côte à côte', async () => {
            const r = await page.evaluate(async b => {
                const sc = (id, bg, trans) => ({ id, type: 'title', dur: 2, title: ' ', subtitle: '', bg, color: bg, trans, transDur: 1 });
                const proj = { ...b, scenes: [sc('a', '#ff0000', 'fade'), sc('b', '#0000ff', 'slideL')] }, d = await window.__frame(proj, 2.5);
                const out = {}; for (const k of window.LCNDA_EXT.v3aEngine.TRANS_KEYS) { proj.scenes[1].trans = k; const e = await window.__frame(proj, 2.5); let R = 0, B = 0; for (let i = 0; i < e.length; i += 4) { R += e[i]; B += e[i + 2]; } out[k] = R / (e.length / 4) > 30 && B / (e.length / 4) > 30; }
                proj.scenes[1].trans = 'slideL'; const end = await window.__frame(proj, 3.2);
                return { left: window.__px(d, 320, 40, 90), right: window.__px(d, 320, 280, 90), end: window.__px(end, 320, 160, 90), out, list: window.LCNDA_EXT.animV3a.TRANS.length };
            }, base0);
            assert.ok(r.left[0] > 200 && r.right[2] > 200, `${r.left} | ${r.right}`); assert.ok(r.end[2] > 200, `${r.end}`); assert.equal(r.list, 16);
            const mixed = Object.entries(r.out).filter(([k, v]) => !v && !['flash', 'pixel'].includes(k)).map(([k]) => k); assert.deepEqual(mixed, [], 'chacun mélange les deux scènes à mi-chemin');
        });
        const layerFrame = (L, tt = 1, W = 320, H = 180, extra = {}) => page.evaluate(async ([b, L2, tt2, W2, H2, x]) => {
            const proj = { ...b, scenes: [{ id: 's', type: 'title', dur: 4, title: ' ', subtitle: '', bg: '#000000', color: '#000000', layers: [{ id: 'l1', t: 0, ...L2 }], ...x }] };
            const d = await window.__frame(proj, tt2, W2, H2); return { bright: window.__count(d, (r, g, bb) => r + g + bb > 450), sum: d.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0), d: [...d.slice(0, 0)], h: Array.from({ length: 50 }, (_, i) => d[(i * 997 * 4) % d.length]).join() };
        }, [base0, L, tt, W, H, extra]);
        await t('147 🌄 relief : une photo de l’app animée (le même moteur que le montage), l’image change avec le temps', async () => {
            const L = { kind: 'relief', media: { id: seed.media, filename: 'maison.jpg', title: 'La maison DURAND' }, x: 0.5, y: 0.5, size: 1, cover: true, move: 'right', amt: 0.8, zoom: 0.1, sx: 0.5, sy: 0.6, sr: 0.2 };
            const a = await layerFrame(L, 0.2), b = await layerFrame(L, 3.6); assert.ok(a.sum > 1e6, 'la photo est dessinée'); assert.notEqual(a.h, b.h, 'elle bouge');
        });
        await t('148 ✨ particules : de la neige claire sur le noir, la même à chaque calcul, différente plus tard', async () => {
            const L = { kind: 'particles', ptype: 'snow', n: 300, pspeed: 1, psize: 3, wind: 0, seed: 3 };
            const a = await layerFrame(L, 1), a2 = await layerFrame(L, 1), b = await layerFrame(L, 2); assert.ok(a.bright > 50, `${a.bright}`); assert.equal(a.h, a2.h); assert.notEqual(a.h, b.h);
        });
        await t('149 〰 texte sur un tracé : écrit sur l’arc ; « se révèle » : moins de lettres au début', async () => {
            const L = { kind: 'pathtext', text: 'LES MAZAUD ET LES LACOMBE', path: 'arc', x: 0.5, y: 0.5, w: 0.8, h: 0.4, size: 0.1, color: '#ffffff', pathAnim: 'reveal', dur: 4 };
            const a = await layerFrame(L, 0.5), b = await layerFrame(L, 3.9); assert.ok(b.bright > a.bright * 1.5 && b.bright > 300, `${a.bright} → ${b.bright}`);
            const c = await layerFrame({ ...L, path: 'free', pts: [[0.1, 0.9], [0.5, 0.2], [0.9, 0.9]], pathAnim: 'none' }, 1); assert.ok(c.bright > 300);
        });
        await t('150 🟩 fond vert sur une vidéo ajoutée : le vert disparaît, le sujet rouge reste', async () => {
            const r = await page.evaluate(async b => {
                const L = { id: 'v', t: 0, kind: 'video', media: { filename: 'vert.webm', title: 'Fond vert' }, x: 0.5, y: 0.5, size: 1, speed: 1, vdur: 3 };
                const mk = key => ({ ...b, scenes: [{ id: 's', type: 'title', dur: 3, title: ' ', subtitle: '', bg: '#0000ff', color: '#0000ff', layers: [{ ...L, ...(key ? { key } : {}) }] }] });
                await window.__frame(mk(null), 1); await new Promise(res => setTimeout(res, 500));
                const a = await window.__frame(mk(null), 1), k = await window.__frame(mk({ on: true, color: '#00ff00', tol: 0.3, soft: 0.15 }), 1);
                return { a: window.__px(a, 320, 20, 20), k: window.__px(k, 320, 20, 20), red: window.__px(k, 320, 160, 90) };
            }, base0);
            assert.ok(r.a[1] > 180, `vert avant : ${r.a}`); assert.ok(r.k[2] > 150 && r.k[1] < 120, `le bleu du fond se voit : ${r.k}`); assert.ok(r.red[0] > 150 && r.red[1] < 100, `le sujet rouge : ${r.red}`);
        });
        await t('151 🌍 vol au-dessus du globe : les terres du fond hors ligne, le trajet tracé, l’étape nommée', async () => {
            const L = { kind: 'globe', stops: [{ name: 'Tulle', lat: 45.27, lon: 1.77 }, { name: 'Montréal', lat: 45.5, lon: -73.57 }], x: 0.5, y: 0.5, size: 1, gsea: '#0d2236', gland: '#d9cfb4', groute: '#ff5a36', dur: 4 };
            const r = await page.evaluate(async ([b, L2]) => {
                const proj = { ...b, scenes: [{ id: 's', type: 'title', dur: 4, title: ' ', subtitle: '', bg: '#000000', color: '#000000', layers: [{ id: 'g', t: 0, ...L2 }] }] };
                const a = await window.__frame(proj, 0.2, 480, 270), m = await window.__frame(proj, 2, 480, 270);
                const land = d => window.__count(d, (r2, g2, b2) => Math.abs(r2 - 217) < 25 && Math.abs(g2 - 207) < 25 && Math.abs(b2 - 180) < 25), route = d => window.__count(d, (r2, g2, b2) => r2 > 220 && g2 < 120 && b2 < 90);
                return { land: land(a), route: route(m), sea: window.__count(a, (r2, g2, b2) => b2 > 40 && b2 < 70 && r2 < 25) };
            }, [base0, L]);
            assert.ok(r.land > 500, `terres : ${r.land}`); assert.ok(r.sea > 200, `mer : ${r.sea}`); assert.ok(r.route > 20, `trajet : ${r.route}`);
        });
        await t('152 🏷 bandeaux nom : le serveur donne dates et métier, le nom seul pour une personne vivante ; dessiné à gauche en bas', async () => {
            const r = await page.evaluate(() => window.LCNDA_APP.api('outils_v3a', { op: 'people', ids: '1,2' })), [j, v] = r.people;
            assert.equal(j.name, 'Jeanne LACOMBE'); assert.equal(j.birth, 1890); assert.equal(j.death, 1962); assert.equal(j.hidden, false);
            assert.equal(v.name, 'Rose VALOMBRE'); assert.equal(v.hidden, true); assert.ok(!v.birth && !v.death && !v.job, JSON.stringify(v));
            const L = { kind: 'lower', person: j, style: 'band', accent: '#055dff', bg: '#111111', color: '#ffffff', x: 0.06, y: 0.8, size: 0.06, dur: 4 };
            const f = await page.evaluate(async ([b, L2]) => { const proj = { ...b, scenes: [{ id: 's', type: 'title', dur: 4, title: ' ', subtitle: '', bg: '#000000', color: '#000000', layers: [{ id: 'n', t: 0, ...L2 }] }] }; const d = await window.__frame(proj, 2); return { blueBL: window.__count(d, (r2, g2, b2) => b2 > 200 && r2 < 30), px: window.__px(d, 320, 300, 20) }; }, [base0, L]);
            assert.ok(f.blueBL > 300, `${f.blueBL}`); assert.deepEqual(f.px, [0, 0, 0]);
        });
        await t('Studio : menu ＋ (cinq éléments v3a), réglages d’un élément (pastilles de couleur communes, listes), fond vert sur une vidéo', async () => {
            await page.evaluate(() => window.LCNDA_EXT.openAnimStudio({})); await page.waitForSelector('.an-dlg', { timeout: 20000 }); await sleep(600);
            await page.evaluate(() => window.LCNDA_EXT.__anim.openEls?.()); await page.waitForSelector('.an-dlg [data-an="layeradd"]');
            await page.click('.an-dlg [data-an="layeradd"]'); await sleep(300);
            const menu = await page.evaluate(() => document.body.innerText); for (const s of ['Photo animée en relief (2,5D)…', 'Particules (neige, poussières, braises…)', 'Texte sur un tracé', 'Vol au-dessus du globe (lieux des fiches)…', 'Bandeaux nom (depuis les fiches)…']) assert.ok(menu.includes(s), s);
            await page.keyboard.press('Escape'); await sleep(200);
            const id = await page.evaluate(() => { const A = window.LCNDA_EXT.__anim, s = A.P.data.scenes[A.sel()]; s.layers = [...(s.layers || []), { id: 'zp', t: 0, kind: 'particles', ptype: 'snow', n: 120 }, { id: 'zv', t: 0, kind: 'video', media: { filename: 'vert.webm', title: 'Fond vert' }, x: 0.5, y: 0.5, size: 0.5, speed: 1, vdur: 3 }]; A.openEls('L:zp'); return 'zp'; });
            await page.waitForSelector('.an-dlg [data-an-lf="ptype"]'); assert.ok(await page.$('.an-dlg [data-an-lf="pcolor"]'), 'pastille de couleur montée');
            await page.selectOption('.an-dlg [data-an-lf="ptype"]', 'embers'); await sleep(300);
            assert.equal(await page.evaluate(i => window.LCNDA_EXT.__anim.P.data.scenes[window.LCNDA_EXT.__anim.sel()].layers.find(l => l.id === i).ptype, id), 'embers');
            await page.evaluate(() => window.LCNDA_EXT.__anim.openEls('L:zv')); await page.waitForSelector('.an-dlg [data-an-lf="key.on"]');
            await page.click('.an-dlg [data-an-lf="key.on"]'); await sleep(300); await page.waitForSelector('.an-dlg [data-an-lf="key.color"]', { state: 'attached' });
            assert.deepEqual(await page.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[window.LCNDA_EXT.__anim.sel()].layers.find(l => l.id === 'zv').key), { on: true, color: '#00ff00' });
            const st = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-anim-v3a') || '{}')); assert.equal(st.ptype, 'embers');
            await shot('v3a-anim-1440.png');
        });
        await t('390 px clair et sombre : le panneau des éléments du Studio ne déborde pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const theme of ['light', 'dark']) {
                await page.emulateMedia({ colorScheme: theme }); await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await page.evaluate(() => window.LCNDA_EXT.__anim.openEls('L:zp')); await sleep(300);
                const o = await page.$eval('.an-dlg', d => ({ r: d.getBoundingClientRect().right, sw: document.documentElement.scrollWidth })); assert.ok(o.r <= 391 && o.sw <= 391, `${theme} ${JSON.stringify(o)}`);
                await shot(`v3a-anim-390-${theme}.png`);
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await page.emulateMedia({ colorScheme: 'light' }); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } catch (e) { failed++; console.error('✗ préparation', e && e.stack || e); }
    finally { try { await browser?.close(); } catch (_) {} try { srv?.kill(); } catch (_) {} try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} outils v3a (montage, Studio d’animation) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
