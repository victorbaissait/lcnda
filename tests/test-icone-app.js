'use strict';
/* 🎨 Couleurs de l'icône de l'app (maquette validée docs/design/icone-couleurs.html).
 *     node tests/test-icone-app.js        (ICONE_SHOTS=dossier pour garder des captures)
 * A. code : la clé rangée (défauts du site dans app.js et api.php, inventaire), fichiers chargés avec leur ?v=, ni on…=, ni confirm /
 *    prompt / alert, ni eval, ni input type=color ; l'app installée contient electron/app-icon.js et l'icon.png d'origine ;
 *    le pont (preload) n'envoie que trois couleurs ; le processus principal vérifie l'envoyeur et les couleurs.
 * A. electron/app-icon.js (sans Electron) : les formes sont celles de electron/build/icon.svg ; les couleurs « #rrggbb » seulement
 *    (essais d'injection refusés) ; le PNG se relit (bonnes couleurs aux bons endroits, coins transparents) ; Mac : app.dock.setIcon,
 *    « ↺ » remet l'icon.png d'origine ; Windows / Linux : BrowserWindow.setIcon sur chaque fenêtre, et les nouvelles.
 * A. assets/js/app-icone-app.js (Node) : les 18 idées toutes prêtes de la maquette, mêmes noms ; contraste ; SVG sans injection.
 * B. serveur : un défaut du site « genealogie-icone-app » est nettoyé (#rrggbb seulement) ; un GET n'écrit rien.
 * C. navigateur : Réglages → Thème et couleurs → « Icône de l'app » : aperçu en direct, idées, alerte de contraste (role=status),
 *    « ✓ Utiliser cette icône » → « Icône changée » + « ↶ Annuler », « ↺ Remettre comme au départ », l'icône de l'onglet suit ;
 *    l'app de bureau (pont simulé) reçoit les trois couleurs ; invité (consultation) : pas de cadre, mais l'icône de l'onglet du
 *    propriétaire ; 390 px en sombre sans débordement ; aucune erreur JavaScript, aucun refus de la CSP.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = code => { console.log(`${failed ? '✗' : '✓'} icône de l’app : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(code || (failed ? 1 : 0)); };
const KEY = 'genealogie-icone-app';
const I = require('../electron/app-icon.js');
const R = require('../assets/js/app-icone-app.js');
const INJECT = ['#fff"/><script>alert(1)</script>', 'red', '#fff', '#ffffff ', ' #ffffff', '#fffffg', 'url(#x)', '#ffffff;fill:red', '#ff\u0000fff', '#ＦＦＦＦＦＦ', 123, null, undefined, {}, ['#ffffff'], '#ffffff00', 'javascript:1', '#000000"', '&#35;000000'];

/** PNG → {w, h, px(x, y) → [r, g, b, a]} (8 bits RGBA sans filtre, celui que fait app-icon.js) */
function readPng(buf) {
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'signature PNG');
    let o = 8, w = 0, h = 0; const idat = [];
    while (o < buf.length) {
        const len = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
        assert.equal(buf.readUInt32BE(o + 8 + len), I.crc32(buf.subarray(o + 4, o + 8 + len)), `CRC du bloc ${type}`);
        if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); assert.equal(data[8], 8); assert.equal(data[9], 6); }
        if (type === 'IDAT') idat.push(data);
        o += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    assert.equal(raw.length, (w * 4 + 1) * h);
    return {w, h, px: (x, y) => { const i = y * (w * 4 + 1) + 1 + x * 4; assert.equal(raw[y * (w * 4 + 1)], 0); return [raw[i], raw[i + 1], raw[i + 2], raw[i + 3]]; }};
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

(async () => {
    /* ═════ A. le code ═════ */
    await t('A. la clé : défauts du site (app.js et api.php, commentaire avec ’), inventaire des réglages', () => {
        const sd = read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1];
        const al = read('api.php').match(/function site_defaults_allowed_keys\(\): array\s*\{[^\[]*return \[([\s\S]*?)\];/)[1];
        assert.ok(sd.includes(`'${KEY}'`), 'app.js'); assert.ok(al.includes(`'${KEY}'`), 'api.php');
        assert.ok(!new RegExp(`'${KEY}', //[^\\n]*'`).test(al), 'api.php : le commentaire avec ’, jamais une apostrophe droite');
        assert.ok(!new RegExp(`'${KEY}', //[^\\n]*'`).test(sd), 'app.js : le commentaire avec ’');
        assert.ok(read('docs/reglages-inventaire.md').includes(`\`${KEY}\``), 'inventaire');
    });
    await t('A. fichiers chargés avec leur ?v= ; ni on…=, ni confirm / prompt / alert, ni eval, ni style en ligne, ni input type=color', () => {
        const idx = read('index.php');
        for (const f of ['assets/js/app-icone-app.js', 'assets/css/icone-app.css']) assert.match(idx, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(idx.indexOf('assets/js/app-icone-app.js') > idx.indexOf('assets/js/app.js?v='), 'après app.js (réglages de la base déjà repris)');
        for (const f of ['assets/js/app-icone-app.js', 'electron/app-icon.js']) {
            const s = read(f);
            assert.ok(!/\bon(click|change|input|load|error|submit)\s*=/.test(s), `${f} : pas d’attribut on…=`);
            assert.ok(!/[^.\w](confirm|prompt|alert)\(/.test(s), `${f} : ni confirm, ni prompt, ni alert`);
            assert.ok(!/\beval\(|new Function/.test(s), `${f} : ni eval, ni new Function`);
            assert.ok(!/style="/.test(s), `${f} : pas de style en ligne`);
            assert.ok(!/type=["']?color/.test(s), `${f} : le sélecteur de l’app (UI.colorField), jamais input type=color`);
        }
        assert.match(read('assets/js/app-icone-app.js'), /UI\.colorField\(/);
        assert.match(read('assets/js/app-icone-app.js'), /<span class="ia-y">✓ \$\{[^}]+\}<\/span> · <span class="ia-n">✗ \$\{/, 'la ligne ✓ avantage · ✗ inconvénient');
    });
    await t('A. l’app installée contient electron/app-icon.js et l’icon.png d’origine (lu, jamais écrit)', () => {
        const pkg = JSON.parse(read('package.json'));
        assert.ok(pkg.build.files.includes('electron/app-icon.js'));
        assert.ok(pkg.build.files.includes('electron/build/icon.png'));
        const main = read('electron/main.js'), mod = read('electron/app-icon.js');
        assert.ok(!/writeFile[^\n]*icon|icon[^\n]*writeFile|copyFile|\.icns|\.ico\b/.test(main + mod), 'aucun fichier d’icône écrit, aucune icône du paquet modifiée');
    });
    await t('A. pont et processus principal : trois couleurs seulement, envoyeur vérifié', () => {
        const pre = read('electron/preload.js');
        const m = pre.match(/appIcon: \{\s*setColors: \(c\) => ipcRenderer\.invoke\('lcnda:app-icon', ([^\n]+)\),\s*\},/);
        assert.ok(m, 'window.lcnda.appIcon.setColors seulement');
        assert.match(m[1], /\{ bg: String\(c\.bg \|\| ''\)\.slice\(0, 7\), box: String\(c\.box \|\| ''\)\.slice\(0, 7\), line: String\(c\.line \|\| ''\)\.slice\(0, 7\) \}/);
        const main = read('electron/main.js');
        const h = main.slice(main.indexOf("ipcMain.handle('lcnda:app-icon'"), main.indexOf('\n});', main.indexOf("ipcMain.handle('lcnda:app-icon'")));
        assert.match(h, /if \(!fromApp\(event\)\) return \{ ok: false, error: 'Refusé' \};/, 'seulement la grande fenêtre de l’app');
        assert.match(h, /const c = appIcon\.cleanColors\(colors\);\s*if \(!c\) return \{ ok: false/, 'couleurs vérifiées avant tout');
        assert.match(main, /app\.on\('browser-window-created', \(_event, w\) => icons\(\)\.applyTo\(w\)\)/, 'chaque nouvelle fenêtre suit');
        assert.match(main, /applyStoredIcon\(\)/, 'au lancement : la couleur gardée');
    });

    await t('A. le vrai electron/main.js (Electron simulé) : « lcnda:app-icon » refuse une page qui n’est pas la fenêtre de l’app', () => {
        // main.js chargé avec un faux module « electron » : seuls les gestionnaires sont enregistrés (une autre instance « tourne » : pas de lancement)
        const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-icone-main-'));
        const stub = path.join(ud, 'stub.js');
        fs.writeFileSync(stub, `const Module = require('module'), os = require('os'); const handlers = {};
const any = () => new Proxy(function () {}, {get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : any()), apply: () => any()});
const electron = new Proxy({}, {get: (t, k) => k === 'app' ? new Proxy({}, {get: (_, m) => m === 'isPackaged' ? false : m === 'getPath' ? () => os.tmpdir() : m === 'requestSingleInstanceLock' ? () => false : m === 'whenReady' ? () => new Promise(() => {}) : m === 'getVersion' ? () => '0' : () => any()})
  : k === 'ipcMain' ? {handle: (n, f) => { handlers[n] = f; }, on: () => {}} : any()});
const load = Module._load; Module._load = function (r, ...a) { return r === 'electron' ? electron : load.call(this, r, ...a); };
require(${JSON.stringify(path.join(root, 'electron/main.js'))});
(async () => { const h = handlers['lcnda:app-icon']; const out = [];
  for (const [ev, c] of [[{sender: {}, senderFrame: {url: 'http://127.0.0.1:1/'}}, {bg: '#055dff', box: '#ffffff', line: '#ffffff'}], [{sender: {}, senderFrame: {url: 'https://exemple.org/'}}, {bg: 'red', box: '#ffffff', line: '#ffffff'}], [{}, null]]) out.push(await h(ev, c));
  console.log(JSON.stringify({has: typeof h, out})); process.exit(0); })();`);
        const r = spawnSync(process.execPath, [stub], {cwd: root, encoding: 'utf8', env: {...process.env, CARNET_USER_DATA_DIR: ud}, timeout: 30000});
        const line = (r.stdout || '').trim().split('\n').pop();
        assert.ok(line && line.startsWith('{'), (r.stderr || r.stdout || '').slice(-600));
        const res = JSON.parse(line);
        assert.equal(res.has, 'function', 'le gestionnaire existe');
        assert.deepEqual(res.out, [{ok: false, error: 'Refusé'}, {ok: false, error: 'Refusé'}, {ok: false, error: 'Refusé'}]);
        assert.ok(!fs.existsSync(path.join(ud, 'config.json')) || !/appIcon/.test(fs.readFileSync(path.join(ud, 'config.json'), 'utf8')), 'rien de gardé pour une page refusée');
        fs.rmSync(ud, {recursive: true, force: true});
    });
    await t('A. app-icon.js : les formes sont celles de electron/build/icon.svg', () => {
        const svg = read('electron/build/icon.svg');
        const rects = [...svg.matchAll(/<rect ([^>]+?)\/>/g)].map(m => Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]+)"/g)].map(([, k, v]) => [k, v])));
        const r0 = rects[0];
        assert.deepEqual([+r0.x, +r0.y, +r0.width, +r0.height, +r0.rx], [I.SHAPES.round.x, I.SHAPES.round.y, I.SHAPES.round.w, I.SHAPES.round.h, I.SHAPES.round.r]);
        const rest = rects.slice(1).map(r => [+r.x, +r.y, +r.width, +r.height]).sort().map(String);
        assert.deepEqual(rest, [...I.SHAPES.box, ...I.SHAPES.line].map(a => [...a]).sort().map(String));
        // la même chose dans le SVG de la page
        const s = R.svg(R.DEFAULT);
        for (const a of [...I.SHAPES.box, ...I.SHAPES.line]) assert.ok(s.includes(`<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}"/>`), String(a));
    });
    await t('A. couleurs : « #rrggbb » seulement, essais d’injection refusés (processus principal et page)', () => {
        assert.deepEqual(I.cleanColors({bg: '#055DFF', box: '#ffffff', line: '#000000'}), {bg: '#055dff', box: '#ffffff', line: '#000000'});
        for (const bad of INJECT) {
            assert.equal(I.cleanHex(bad), '', JSON.stringify(bad));
            assert.equal(I.cleanColors({bg: bad, box: '#000000', line: '#000000'}), null, JSON.stringify(bad));
            assert.equal(R.clean({bg: '#ffffff', box: bad, line: '#000000'}), null, JSON.stringify(bad));
        }
        assert.equal(I.cleanColors({bg: '#ffffff', box: '#000000'}), null, 'trois couleurs');
        assert.equal(I.cleanColors({bg: '#ffffff', box: '#000000', line: '#000000', path: '/etc/passwd'}), null, 'rien d’autre');
        assert.equal(I.cleanColors(JSON.parse('{"bg":"#ffffff","box":"#000000","line":"#000000","__proto__":{"x":1}}')), null, 'pas de clé de trop (__proto__)');
        assert.equal(I.cleanColors(['#ffffff', '#000000', '#000000']), null);
        assert.equal(I.cleanColors(Object.assign(Object.create({evil: 1}), {bg: '#ffffff', box: '#000000', line: '#000000'})), null, 'un objet simple seulement');
        assert.equal(I.cleanColors('{"bg":"#ffffff"}'), null);
        // le SVG de la page ne prend jamais une couleur non vérifiée
        const s = R.svg({bg: '#fff"/><script>alert(1)</script>', box: '#000000', line: '#000000'});
        assert.ok(!/script|alert/.test(s) && s.includes('fill="#ffffff"'), 'couleur douteuse : l’icône d’origine');
        assert.match(R.faviconHref({bg: '#055dff', box: '#ffffff', line: '#ffffff'}), /^data:image\/svg\+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww\.w3\.org%2F2000%2Fsvg%22/);
        assert.ok(decodeURIComponent(R.faviconHref({bg: '#055dff', box: '#ffffff', line: '#ffffff'})).includes('fill="#055dff"'));
    });
    await t('A. le PNG dessiné : bonnes couleurs aux bons endroits, coins transparents, bords adoucis', () => {
        const c = {bg: '#055dff', box: '#f2c14e', line: '#c8102e'};
        const p = readPng(I.png(c, 512)); assert.equal(p.w, 512); assert.equal(p.h, 512);
        const at = (x, y) => p.px(Math.floor(x / 2), Math.floor(y / 2)); // grille 1024 → 512
        assert.deepEqual(at(5, 5), [0, 0, 0, 0], 'coin hors du carré : transparent');
        assert.deepEqual(at(110, 110)[3], 0, 'coin arrondi : transparent');
        assert.deepEqual(at(512, 200), [...rgb(c.bg), 255], 'fond');
        assert.deepEqual(at(300, 340), [...rgb(c.box), 255], 'parent');
        assert.deepEqual(at(500, 670), [...rgb(c.box), 255], 'enfant');
        assert.deepEqual(at(600, 498), [...rgb(c.line), 255], 'trait');
        assert.deepEqual(at(340, 450), [...rgb(c.line), 255], 'trait (montant)');
        const edge = p.px(50, 150); assert.ok(edge[3] > 0 && edge[3] <= 255);
        const soft = [...Array(60).keys()].map(i => p.px(i + 40, 60)[3]).filter(a => a > 0 && a < 255);
        assert.ok(soft.length > 0, 'coin arrondi adouci (pixels à moitié couverts)');
        assert.throws(() => I.png({bg: 'red', box: '#000000', line: '#000000'}), /couleurs invalides/);
        const t0 = Date.now(); I.png(c, 512); assert.ok(Date.now() - t0 < 1500, 'assez rapide pour ne pas figer l’app');
    });

    /** Electron simulé : ce que reçoivent le Dock et les fenêtres */
    const fakeElectron = (platform) => {
        const calls = [];
        const img = (src) => ({src, isEmpty: () => false});
        const wins = [0, 1].map(i => ({i, setIcon: im => calls.push(['win', i, im.src]), isDestroyed: () => false}));
        return {calls, wins,
            deps: {platform, app: {dock: platform === 'darwin' ? {setIcon: im => calls.push(['dock', typeof im === 'string' ? `path:${im}` : im.src])} : undefined},
                BrowserWindow: {getAllWindows: () => wins}, nativeImage: {createFromBuffer: b => img(`png:${readPng(b).w}`), createFromPath: p => img(`file:${path.basename(p)}`)},
                defaultIconPath: path.join(root, 'electron/build/icon.png'), exists: f => fs.existsSync(f)}};
    };
    await t('A. Mac : app.dock.setIcon avec l’icône redessinée ; « ↺ » remet l’icon.png d’origine ; rien de touché pour rien', () => {
        const E = fakeElectron('darwin'), ap = I.createIconApplier(E.deps);
        assert.deepEqual(ap.apply(I.DEFAULT), {ok: true, reset: true}); assert.deepEqual(E.calls, [], 'icône d’origine déjà là : le Dock n’est pas touché');
        assert.equal(ap.apply({bg: '#111111', box: '#ffffff', line: '#ffffff'}).ok, true);
        assert.deepEqual(E.calls, [['dock', 'png:512']], 'Dock seulement (pas de setIcon de fenêtre sur Mac)');
        assert.deepEqual(ap.current(), {bg: '#111111', box: '#ffffff', line: '#ffffff'});
        ap.applyTo(E.wins[0]); assert.equal(E.calls.length, 1, 'Mac : les fenêtres n’ont pas d’icône à elles');
        assert.deepEqual(ap.apply(I.DEFAULT), {ok: true, reset: true});
        assert.deepEqual(E.calls[1], ['dock', 'file:icon.png'], 'l’icon.png d’origine');
        assert.equal(ap.current(), null);
        assert.deepEqual(ap.apply({bg: 'red', box: '#000000', line: '#000000'}), {ok: false, error: 'Couleurs invalides.'});
        assert.equal(E.calls.length, 2, 'couleurs refusées : rien ne change');
    });
    await t('A. Windows / Linux : BrowserWindow.setIcon sur chaque fenêtre, et sur les nouvelles ; « ↺ » remet l’icône d’origine', () => {
        for (const pf of ['win32', 'linux']) {
            const E = fakeElectron(pf), ap = I.createIconApplier(E.deps);
            const fresh = {setIcon: im => E.calls.push(['new', im.src]), isDestroyed: () => false};
            ap.applyTo(fresh); assert.deepEqual(E.calls, [], `${pf} : rien choisi, la nouvelle fenêtre garde son icône`);
            ap.apply({bg: '#1f5f3a', box: '#f4f1e8', line: '#f2c14e'});
            assert.deepEqual(E.calls, [['win', 0, 'png:256'], ['win', 1, 'png:256']], pf);
            ap.applyTo(fresh); assert.deepEqual(E.calls[2], ['new', 'png:256']);
            ap.apply(I.DEFAULT);
            assert.deepEqual(E.calls.slice(3), [['win', 0, 'file:icon.png'], ['win', 1, 'file:icon.png']]);
            const n = E.calls.length; ap.applyTo(fresh); assert.equal(E.calls.length, n, 'après « ↺ », les nouvelles fenêtres gardent l’icône d’origine');
        }
        // sans icon.png (fichier absent) : les mêmes formes aux couleurs d'origine
        const E = fakeElectron('darwin'); E.deps.exists = () => false;
        const ap = I.createIconApplier(E.deps); ap.apply({bg: '#000000', box: '#ffe14d', line: '#ffffff'}); ap.apply(I.DEFAULT);
        assert.deepEqual(E.calls[1], ['dock', 'png:512']);
    });

    await t('A. les 18 idées toutes prêtes, les mêmes que la maquette (noms et couleurs)', () => {
        const mock = read('docs/design/icone-couleurs.html');
        const P = JSON.parse(mock.match(/const P=(\[\[.*?\]\]);/)[1].replace(/'/g, '"'));
        assert.equal(P.length, 18); assert.deepEqual(R.PRESETS, P);
        assert.deepEqual(R.PRESETS[0], ['Origine', '#ffffff', '#000000', '#000000']);
        for (const p of R.PRESETS) assert.ok(R.clean({bg: p[1], box: p[2], line: p[3]}), p[0]);
        assert.equal(new Set(R.PRESETS.map(p => p[0])).size, 18, 'noms différents');
    });
    await t('A. contraste : en dessous de 3 : 1, l’alerte (rectangles, puis trait) ; les idées toutes prêtes sont lisibles', () => {
        assert.equal(R.contrast(R.DEFAULT).low, ''); assert.equal(R.contrast(R.DEFAULT).min.toFixed(1), '21.0');
        assert.equal(R.contrast({bg: '#ffffff', box: '#eeeeee', line: '#000000'}).low, 'box');
        assert.equal(R.contrast({bg: '#ffffff', box: '#000000', line: '#ffff00'}).low, 'line');
        for (const p of R.PRESETS) assert.equal(R.contrast({bg: p[1], box: p[2], line: p[3]}).low, '', `${p[0]} (${R.contrast({bg: p[1], box: p[2], line: p[3]}).min.toFixed(1)})`);
        assert.ok(R.svg({bg: '#ffffff', box: '#000000', line: '#000000'}, {outline: true}).includes('stroke="#8a8a8a"'), 'fond clair : un fin contour gris dans les boutons');
        assert.ok(!R.svg({bg: '#111111', box: '#ffffff', line: '#ffffff'}, {outline: true}).includes('stroke='), 'fond foncé : pas de contour');
        assert.ok(!R.svg({bg: '#ffffff', box: '#000000', line: '#000000'}).includes('stroke='), 'ailleurs : pas de contour');
    });
    await t('A. FAQ : « J’ai changé les couleurs de l’icône… est-ce un bug ? » (signature, gardé, où le changer)', () => {
        const s = read('assets/js/heritage-more.js');
        const m = s.match(/\['J’ai changé les couleurs de l’icône, mais quand l’app est fermée je vois l’ancienne : est-ce un bug \?', '([^']+)'\]/);
        assert.ok(m, 'la question'); assert.match(m[1], /^Non\./); assert.match(m[1], /signature/); assert.match(m[1], /revient à chaque ouverture/); assert.match(m[1], /Réglages → Thème et couleurs → « Icône de l’app »/);
    });

    /* ═════ B. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : serveur et navigateur sautés'); finish(); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-icone-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute(['Jeanne', 'MAZAUD', 'female', 'deceased']);
$pdo->exec('UPDATE persons SET is_start=1'); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskHash = php(`echo password_hash('bon-mot-de-passe', PASSWORD_DEFAULT);`);
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: kioskHash, since: '2026-12-20'})); else fs.rmSync(kioskFile, {force: true}); };
    const dbSnap = () => php(`echo md5(json_encode([$pdo->query('SELECT * FROM app_settings ORDER BY key')->fetchAll(PDO::FETCH_ASSOC), $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn()]));`);

    await t('B. défaut du site : seulement {bg, box, line} en #rrggbb (en minuscules), le reste est jeté (site_default_value_clean)', () => {
        // la fonction d'api.php, prise telle quelle dans le fichier (api.php traite une requête dès qu'il est chargé)
        const code = String.raw`$src = file_get_contents('api.php'); if (!preg_match('/\nfunction site_default_value_clean\(.*?\n\}\n/s', $src, $m)) { echo 'NOFN'; exit; } eval($m[0]);
            $in = json_decode(file_get_contents('php://stdin'), true); echo json_encode(array_map(fn($v) => site_default_value_clean('genealogie-icone-app', $v), $in));`;
        const vals = ['{"bg":"#055DFF","box":"#ffffff","line":"#000000"}', '{"bg":"#fff\\"/><script>alert(1)</script>","box":"#ffffff","line":"#000000"}', '{"bg":"#ffffff","box":"#000000"}', '{"bg":"#ffffff","box":"#000000","line":"red"}', 'null', '"#ffffff"', '{"bg":"#ffffff\n","box":"#000000","line":"#000000"}', '{"bg":"#ffffff","box":"#000000","line":"#000000","x":"<svg>"}'];
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', input: JSON.stringify(vals)});
        assert.equal(r.status, 0, r.stderr); assert.notEqual(r.stdout, 'NOFN');
        assert.deepEqual(JSON.parse(r.stdout), ['{"bg":"#055dff","box":"#ffffff","line":"#000000"}', null, null, null, null, null, null, '{"bg":"#ffffff","box":"#000000","line":"#000000"}']);
    });

    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.ICONE_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    let browser = null;
    try {
        await t('B. un GET n’écrit rien (page, bootstrap, défauts du site)', async () => {
            const before = dbSnap();
            for (const u of ['', 'api.php?action=bootstrap', 'api.php?action=site_defaults']) { const r = await fetch(base + u); await r.text(); }
            assert.equal(dbSnap(), before);
        });

        /* ═════ C. le navigateur ═════ */
        let chromium = null;
        try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
        if (!chromium) { console.log('— navigateur : Playwright absent, partie sautée'); return; }
        browser = await chromium.launch();
        const shots = process.env.ICONE_SHOTS || '';
        const errs = [];
        const watch = (page, tag) => {
            page.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
            page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile\.openstreetmap|Content Security Policy.*(tile|osm)/i.test(m.text())) errs.push(`${tag} console : ${m.text()}`); if (/Content Security Policy|Refused to/i.test(m.text())) errs.push(`${tag} CSP : ${m.text()}`); });
            page.on('dialog', d => { errs.push(`${tag} : une boîte du navigateur (${d.type()})`); d.dismiss(); });
        };
        const cspWatch = ctx => ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
        const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, name), fullPage: false}); } };
        const ready = page => page.waitForFunction(() => window.LCNDA_APP?.state?.hasRendered && window.LCNDA_EXT?.iconeApp && window.LCNDA_ICONE, null, {timeout: 30000}).then(() => page.waitForTimeout(900));
        const P = '#lc-icone-app';
        const favicon = page => page.evaluate(() => { const l = document.querySelector('link#lc-favicon[rel="icon"]'); return l ? decodeURIComponent(l.getAttribute('href')) : ''; });
        const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);
        const setField = (page, k, v) => page.evaluate(([k, v]) => { const i = document.querySelector(`#lc-icone-app [data-ia-field="${k}"] input[type=hidden]`); i.value = v; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); }, [k, v]);
        const toastUndo = async (page, re) => { const toast = page.locator('.toast', {hasText: re}).last(); await toast.waitFor({timeout: 5000}); await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(800); };

        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, colorScheme: 'light'});
        await cspWatch(ctx);
        // l'app de bureau, simulée : le pont window.lcnda.appIcon (comme electron/preload.js) note ce qu'il reçoit
        await ctx.addInitScript(() => { window.__icon = []; window.lcnda = {appIcon: {setColors: c => { window.__icon.push(JSON.parse(JSON.stringify(c))); return Promise.resolve({ok: true}); }}}; });
        const page = await ctx.newPage(); watch(page, '1440');
        await page.goto(base + '#maintenance/look_theme', {waitUntil: 'load'}); await ready(page); await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Icône de l’app'}).first().click(); // l’onglet du cadre

        await t('C1. au départ : icône de l’onglet d’origine ; l’app de bureau reçoit les couleurs d’origine (trois, rien d’autre)', async () => {
            const f = await favicon(page);
            assert.match(f, /^data:image\/svg\+xml,<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="100 100 824 824">/);
            assert.ok(f.includes('fill="#ffffff"') && f.includes('<g fill="#000000">'));
            const sent = await page.evaluate(() => window.__icon);
            assert.ok(sent.length >= 1); for (const c of sent) assert.deepEqual(Object.keys(c).sort(), ['bg', 'box', 'line']);
            assert.deepEqual(sent[sent.length - 1], {bg: '#ffffff', box: '#000000', line: '#000000'});
        });
        await t('C2. Réglages → Thème et couleurs : « Icône de l’app », aperçu, Dock, barre des tâches, onglet, 3 couleurs, 18 idées, l’explication', async () => {
            await page.waitForSelector(P, {state: 'visible', timeout: 15000});
            await page.$eval(P, el => el.scrollIntoView());
            const info = await page.$eval(P, el => ({
                h: el.querySelector('h3')?.textContent, pm: el.querySelector('.ia-pm')?.textContent,
                big: !!el.querySelector('[data-ia-big] svg[role="img"]'), minis: el.querySelectorAll('[data-ia-mini] svg').length,
                fields: el.querySelectorAll('[data-ia-field] .ui-color').length, native: el.querySelectorAll('input[type=color]').length,
                presets: [...el.querySelectorAll('[data-ia-p]')].map(b => b.textContent.trim()), outline: [...el.querySelectorAll('[data-ia-p]')].filter(b => b.querySelector('svg rect[stroke="#8a8a8a"]')).map(b => b.textContent.trim()),
                text: el.textContent, labelled: [...el.querySelectorAll('[data-ia-field] button')].map(b => b.getAttribute('aria-labelledby')),
            }));
            assert.equal(info.h, 'Icône de l’app');
            assert.ok(await page.locator(`${P} h3`).isVisible(), 'le titre se voit');
            assert.match(info.pm, /^✓ .+ · ✗ .+/);
            assert.ok(info.big); assert.equal(info.minis, 3); assert.equal(info.fields, 3); assert.equal(info.native, 0, 'jamais input type=color');
            assert.deepEqual(info.presets, R.PRESETS.map(p => p[0]));
            assert.deepEqual(info.outline, R.PRESETS.filter(p => R.lum(p[1]) > .8).map(p => p[0]), 'contour gris : les fonds clairs seulement');
            assert.ok(info.outline.includes('Origine') && !info.outline.includes('Nuit'));
            for (const s of ['La nouvelle icône apparaît quand l’app est ouverte.', 'Quand l’app est fermée, le Dock, le Finder et le menu Démarrer montrent l’icône d’origine. C’est normal, le système ne permet pas de la changer à cet endroit. Ton choix est bien gardé : il revient à chaque ouverture.', 'Pourquoi ? L’icône « app fermée » est rangée dans les fichiers de l’app.', 'Dock du Mac (app ouverte)', 'Barre des tâches Windows / Linux', 'Onglet du navigateur', 'Idées toutes prêtes'])
                assert.ok(info.text.includes(s), s);
            assert.deepEqual(info.labelled, ['ia-l-bg ia-b-bg', 'ia-l-box ia-b-box', 'ia-l-line ia-b-line'], 'chaque pastille dit ce qu’elle colore');
            assert.match(await page.textContent(`${P} [data-ia-msg] [role="status"]`), /✓ Bien lisible \(contraste 21\.0 : 1\)/);
            assert.equal(await page.$eval(`${P} [data-ia-use]`, b => b.disabled), true, 'rien de changé : rien à utiliser');
        });
        await t('C3. une idée toute prête : aperçu en direct (grande icône et les trois petites) ; rien n’est encore gardé', async () => {
            await page.click(`${P} [data-ia-p="2"]`); // Bleu
            const pv = await page.$eval(P, el => ({big: el.querySelector('[data-ia-big] svg rect').getAttribute('fill'), minis: [...el.querySelectorAll('[data-ia-mini] svg > rect')].map(r => r.getAttribute('fill')), box: el.querySelector('[data-ia-big] svg g').getAttribute('fill'), pressed: el.querySelector('[data-ia-p="2"]').getAttribute('aria-pressed'), field: el.querySelector('[data-ia-field="bg"] input').value, label: el.querySelector('[data-ia-big] svg').getAttribute('aria-label')}));
            assert.deepEqual(pv, {big: '#055dff', minis: ['#055dff', '#055dff', '#055dff'], box: '#ffffff', pressed: 'true', field: '#055dff', label: 'Icône : fond #055dff, rectangles #ffffff, trait #ffffff'});
            assert.equal(await stored(page), null, 'essayer ne garde rien');
            assert.ok((await favicon(page)).includes('fill="#ffffff"'), 'l’onglet garde l’icône utilisée');
        });
        await t('C4. alerte de contraste (moins de 3 : 1, role=status) : les rectangles, puis le trait', async () => {
            await setField(page, 'box', '#3a6fff'); await page.waitForTimeout(150);
            const w = await page.$eval(`${P} [data-ia-msg]`, el => ({role: el.firstElementChild?.getAttribute('role'), cls: el.firstElementChild?.className, text: el.textContent}));
            assert.equal(w.role, 'status'); assert.equal(w.cls, 'ia-warn');
            assert.match(w.text, /⚠️ Les rectangles se voient mal sur le fond \(contraste 1\.\d : 1\)\. Dans le Dock, l’icône sera difficile à reconnaître\./);
            assert.equal(await page.$eval(`${P} [data-ia-big] svg g`, g => g.getAttribute('fill')), '#3a6fff', 'la pastille change l’aperçu');
            await setField(page, 'box', '#ffffff'); await setField(page, 'line', '#2f6bff'); await page.waitForTimeout(150);
            assert.match(await page.textContent(`${P} [data-ia-msg]`), /⚠️ Le trait se voit mal sur le fond/);
            await setField(page, 'line', '#ffd166'); await page.waitForTimeout(150);
            assert.match(await page.textContent(`${P} [data-ia-msg]`), /✓ Bien lisible/);
            // une valeur douteuse dans la pastille : ignorée
            await setField(page, 'bg', 'red"/><script>alert(1)</script>'); await page.waitForTimeout(150);
            assert.equal(await page.$eval(`${P} [data-ia-big] svg > rect`, r => r.getAttribute('fill')), '#055dff');
            await setField(page, 'bg', '#055dff');
        });
        await t('C5. « ✓ Utiliser cette icône » : gardée, « Icône changée » + « ↶ Annuler », l’onglet et l’app de bureau suivent', async () => {
            const n0 = await page.evaluate(() => window.__icon.length);
            await page.click(`${P} [data-ia-use]`);
            await page.locator('.toast', {hasText: 'Icône changée'}).last().waitFor({timeout: 5000});
            assert.deepEqual(JSON.parse(await stored(page)), {bg: '#055dff', box: '#ffffff', line: '#ffd166'});
            assert.ok((await favicon(page)).includes('fill="#055dff"') && (await favicon(page)).includes('<g fill="#ffd166">'));
            const sent = await page.evaluate(() => window.__icon);
            assert.deepEqual(sent.slice(n0), [{bg: '#055dff', box: '#ffffff', line: '#ffd166'}]);
            assert.equal(await page.$eval(`${P} [data-ia-use]`, b => b.disabled), true);
            await shot(page, 'c5-icone.png');
            await toastUndo(page, /Icône changée/);
            assert.equal(await stored(page), null, '↶ Annuler : l’icône d’avant');
            assert.ok((await favicon(page)).includes('fill="#ffffff"'));
            assert.deepEqual((await page.evaluate(() => window.__icon)).slice(-1)[0], {bg: '#ffffff', box: '#000000', line: '#000000'}, 'l’app de bureau remet l’icône d’origine');
            assert.equal(await page.$eval(`${P} [data-ia-big] svg > rect`, r => r.getAttribute('fill')), '#ffffff', 'le cadre suit');
        });
        await t('C6. « ↺ Remettre comme au départ » (avec « ↶ Annuler ») ; le choix revient après rechargement', async () => {
            await page.click(`${P} [data-ia-p="4"]`); await page.click(`${P} [data-ia-use]`); await page.waitForTimeout(300); // Forêt
            assert.deepEqual(JSON.parse(await stored(page)), {bg: '#1f5f3a', box: '#f4f1e8', line: '#f2c14e'});
            await page.waitForTimeout(1600); // la base reçoit le réglage
            await page.reload({waitUntil: 'load'}); await ready(page); await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Icône de l’app'}).first().click(); // l’onglet du cadre
            assert.ok((await favicon(page)).includes('fill="#1f5f3a"'), 'au rechargement, l’onglet a la couleur gardée');
            assert.deepEqual((await page.evaluate(() => window.__icon)).slice(-1)[0], {bg: '#1f5f3a', box: '#f4f1e8', line: '#f2c14e'}, 'l’app de bureau la reçoit à chaque ouverture');
            await page.waitForSelector(P, {state: 'visible', timeout: 15000});
            assert.equal(await page.$eval(`${P} [data-ia-p="4"]`, b => b.getAttribute('aria-pressed')), 'true');
            await page.click(`${P} [data-ia-reset]`);
            await page.locator('.toast', {hasText: 'Icône remise comme au départ'}).last().waitFor({timeout: 5000});
            assert.equal(await stored(page), null);
            assert.ok((await favicon(page)).includes('fill="#ffffff"'));
            assert.equal(await page.$eval(`${P} [data-ia-reset]`, b => b.disabled), true);
            await toastUndo(page, /Icône remise/);
            assert.deepEqual(JSON.parse(await stored(page)), {bg: '#1f5f3a', box: '#f4f1e8', line: '#f2c14e'}, '↶ Annuler remet la couleur choisie');
            await page.click(`${P} [data-ia-reset]`); await page.waitForTimeout(1600);
        });
        await t('C7. aucun refus de la CSP sur la page (icône de l’onglet en data:)', async () => {
            assert.deepEqual(await page.evaluate(() => window.__csp), []);
        });
        await ctx.close();

        await t('C8. navigateur seul (sans app de bureau) : la phrase « Ici, dans le navigateur… », l’onglet suit', async () => {
            const c = await browser.newContext({viewport: {width: 1280, height: 860}}); await cspWatch(c);
            const p = await c.newPage(); watch(p, 'navigateur');
            try {
                await p.goto(base + '#maintenance/look_theme', {waitUntil: 'load'}); await ready(p); await p.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Icône de l’app'}).first().click(); // l’onglet du cadre
                await p.waitForSelector(P, {state: 'visible', timeout: 15000});
                assert.match(await p.textContent(P), /Ici, dans le navigateur, l’icône change dans l’onglet\./);
                await p.click(`${P} [data-ia-p="15"]`); await p.click(`${P} [data-ia-use]`); await p.waitForTimeout(300); // Contraste
                assert.ok((await favicon(p)).includes('fill="#000000"') && (await favicon(p)).includes('<g fill="#ffe14d">'));
                assert.equal(await p.locator('link[rel="icon"]').count(), 1, 'une seule icône d’onglet');
                assert.deepEqual(await p.evaluate(() => window.__csp), []);
                await p.click(`${P} [data-ia-reset]`); await p.waitForTimeout(1600);
            } finally { await c.close(); }
        });
        await t('C9. invité (consultation) : pas de cadre, mais l’icône de l’onglet du propriétaire', async () => {
            php(`$pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['${KEY}', '{"bg":"#704214","box":"#f5e6c8","line":"#f5e6c8"}']); echo 'ok';`);
            kioskOn(true);
            const g = await browser.newContext({viewport: {width: 1280, height: 860}}); await cspWatch(g);
            const gp = await g.newPage(); watch(gp, 'invité');
            try {
                await gp.goto(base + '#maintenance/look_theme', {waitUntil: 'load'});
                await gp.waitForFunction(() => window.LCNDA_APP?.state?.hasRendered && window.LCNDA_ICONE, null, {timeout: 30000}); await gp.waitForTimeout(1500);
                assert.equal(await gp.evaluate(() => document.body.classList.contains('is-kiosk')), true);
                assert.equal(await gp.locator(P).count(), 0, 'l’invité ne change pas l’icône');
                assert.ok((await favicon(gp)).includes('fill="#704214"'), 'l’onglet de l’invité montre l’icône choisie par le propriétaire');
            } finally { kioskOn(false); await g.close(); php(`$pdo->exec("DELETE FROM app_settings WHERE key='${KEY}'"); echo 'ok';`); }
        });
        await t('C10. 390 px, thème sombre : rien ne déborde, l’alerte se lit', async () => {
            const m = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark', isMobile: true, hasTouch: true});
            const mp = await m.newPage(); watch(mp, '390');
            try {
                await mp.goto(base + '#maintenance/look_theme', {waitUntil: 'load'}); await ready(mp);
                // le thème sombre gardé, puis la page rouverte : sombre dès le départ
                await mp.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); });
                await mp.waitForTimeout(1600); await mp.reload({waitUntil: 'load'}); await ready(mp); await mp.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Icône de l’app'}).first().click(); // l’onglet du cadre
                assert.equal(await mp.evaluate(() => document.documentElement.dataset.theme), 'dark');
                await mp.waitForSelector(P, {state: 'attached', timeout: 15000});
                await mp.$eval(P, el => el.scrollIntoView());
                await setField(mp, 'box', '#eeeeee'); await mp.waitForTimeout(200);
                const dk = await mp.evaluate(() => ({theme: document.documentElement.dataset.theme, body: getComputedStyle(document.body).backgroundColor, card: getComputedStyle(document.querySelector('#lc-icone-app .ia-card')).backgroundColor, ink: getComputedStyle(document.querySelector('#lc-icone-app .ia-card')).color}));
                assert.equal(dk.theme, 'dark', JSON.stringify(dk));
                assert.notEqual(dk.card, 'rgb(255, 255, 255)', `en sombre, le cadre n’est pas blanc (${JSON.stringify(dk)})`);
                const o = await mp.evaluate(() => { const w = document.documentElement.clientWidth; return {doc: document.documentElement.scrollWidth - w, bad: [...document.querySelectorAll('#lc-icone-app *')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).map(el => el.className?.baseVal ?? el.className ?? el.tagName).slice(0, 5)}; });
                assert.ok(o.doc <= 1 && !o.bad.length, JSON.stringify(o));
                const st = await mp.$eval(`${P} .ia-warn`, el => { const cs = getComputedStyle(el); return {color: cs.color, border: cs.borderTopWidth, radius: cs.borderTopLeftRadius}; });
                assert.notEqual(st.color, 'rgb(163, 38, 27)', 'en sombre, le rouge clair de l’alerte');
                assert.equal(st.radius, '0px', 'coins carrés');
                const card = await mp.$eval(`${P} .ia-card`, el => { const cs = getComputedStyle(el); return {bs: cs.boxShadow, radius: cs.borderTopLeftRadius, bw: cs.borderTopWidth}; });
                assert.ok(/\d+px \d+px 0px/.test(card.bs) && card.radius === '0px' && card.bw === '2px', JSON.stringify(card));
                const btn = await mp.$eval(`${P} [data-ia-p="0"]`, b => b.getBoundingClientRect().height);
                assert.ok(btn >= 44, `boutons des idées assez grands au doigt (${btn})`);
                await shot(mp, 'c10-icone-390-sombre.png');
            } finally { await m.close(); }
        });

        await t('C11. aucune erreur JavaScript, aucune boîte du navigateur, aucun refus de la CSP', () => { assert.deepEqual(errs, []); });
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill();
        kioskOn(false);
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    finish();
})().catch(e => { console.error(e); finish(1); });
