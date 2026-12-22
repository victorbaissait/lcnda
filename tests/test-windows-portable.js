'use strict';
/**
 * 💾 Version portable pour Windows (un seul .exe, sans installation, pour une clé USB) :   node tests/test-windows-portable.js
 *  1. electron/main.js : portableDataDir (portable.txt / LCNDA-donnees à côté du .exe, PORTABLE_EXECUTABLE_DIR) et
 *     chooseUserData (dossier portable impossible à écrire → repli clair sur le dossier de l'ordinateur) ;
 *  2. electron/updates.js : la version portable reçoit la version portable (jamais l'installateur), et inversement ;
 *  3. package.json : cible « portable » à côté de « nsis », nom de fichier distinct, même PHP (afterPack) et même vc_redist ;
 *  4. .github/workflows/build.yml : fabrique les deux et vérifie qu'ils sont là (le workflow n'est PAS lancé ici) ;
 *  5. lib/transmettre.php : portable_status dit « portable », « refused » et « exe ».
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = (name, fn) => { try { fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const mainSrc = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
const grab = (name) => (mainSrc.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`)) || [])[0];
const W = path.win32;

t('1a. portableDataDir (Windows) : à côté du .exe lancé, pas du dossier temporaire où il se décompresse', () => {
  const src = grab('portableDataDir'); assert.ok(src, 'portableDataDir introuvable');
  const f = new Function('path', src + '\nreturn portableDataDir;')(W);
  const has = (list) => (p) => list.includes(p);
  const exe = 'C:\\Users\\a\\AppData\\Local\\Temp\\2abc\\LCNDA.exe';
  assert.equal(f(exe, 'win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\LCNDA' }, has(['E:\\LCNDA\\portable.txt'])), 'E:\\LCNDA\\LCNDA-donnees');
  assert.equal(f(exe, 'win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\LCNDA' }, has(['E:\\LCNDA\\LCNDA-donnees'])), 'E:\\LCNDA\\LCNDA-donnees', 'un dossier LCNDA-donnees suffit');
  assert.equal(f(exe, 'win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\LCNDA' }, has(['C:\\Users\\a\\AppData\\Local\\Temp\\2abc\\portable.txt'])), '', 'le dossier temporaire ne compte pas');
  assert.equal(f(exe, 'win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\LCNDA' }, has([])), '', 'sans marque : données sur l’ordinateur');
  assert.equal(f('C:\\Program Files\\LCNDA\\LCNDA.exe', 'win32', {}, has(['C:\\Program Files\\LCNDA\\portable.txt'])), 'C:\\Program Files\\LCNDA\\LCNDA-donnees', 'installé + portable.txt : aussi');
  assert.equal(f(exe, 'win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\LCNDA', CARNET_USER_DATA_DIR: 'C:\\essai' }, has(['E:\\LCNDA\\portable.txt'])), '', 'les essais passent avant');
});

t('1b. chooseUserData : dossier portable écrit si possible, sinon repli sur l’ordinateur (et on le dit)', () => {
  const src = grab('chooseUserData'); assert.ok(src, 'chooseUserData introuvable');
  const f = new Function(src + '\nreturn chooseUserData;')();
  const home = 'C:\\Users\\a\\AppData\\Roaming\\CarnetNumeriqueAncetres';
  assert.deepEqual(f('', home, () => true), { dir: home, mode: 'normal', refused: '' });
  assert.deepEqual(f('E:\\LCNDA-donnees', home, () => true), { dir: 'E:\\LCNDA-donnees', mode: 'portable', refused: '' });
  assert.deepEqual(f('E:\\LCNDA-donnees', home, () => false), { dir: home, mode: 'readonly', refused: 'E:\\LCNDA-donnees' });
  let asked = 0; f('', home, () => { asked++; return true; }); assert.equal(asked, 0, 'pas d’essai d’écriture sans mode portable');
});

t('1c. canWriteDir : un vrai dossier écrit, un dossier en lecture seule refusé, l’essai effacé', () => {
  const src = grab('canWriteDir'); assert.ok(src, 'canWriteDir introuvable');
  const f = new Function('path', 'fs', 'process', src + '\nreturn canWriteDir;')(path, fs, process);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-portable-'));
  try {
    const d = path.join(tmp, 'LCNDA-donnees');
    assert.equal(f(d), true); assert.ok(fs.existsSync(d), 'dossier créé'); assert.deepEqual(fs.readdirSync(d), [], 'aucun fichier d’essai laissé');
    const ro = path.join(tmp, 'ro'); fs.mkdirSync(ro); fs.chmodSync(ro, 0o500);
    const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
    if (!isRoot && process.platform !== 'win32') assert.equal(f(path.join(ro, 'LCNDA-donnees')), false, 'lecture seule refusée');
    fs.chmodSync(ro, 0o700);
    fs.writeFileSync(path.join(tmp, 'fichier'), 'x'); assert.equal(f(path.join(tmp, 'fichier')), false, 'un fichier n’est pas un dossier');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

t('1d. main.js : le choix pilote userData, LCNDA_PORTABLE_DIR / _REFUSED / _EXE pour PHP, mises à jour sur la clé', () => {
  assert.match(mainSrc, /const USER_DATA = chooseUserData\(portableDataDir\(/);
  assert.match(mainSrc, /const PORTABLE_DIR = USER_DATA\.mode === 'portable' \? USER_DATA\.dir : '';/);
  assert.match(mainSrc, /: PORTABLE_DIR \|\| path\.join\(app\.getPath\('appData'\), 'CarnetNumeriqueAncetres'\)\);/);
  assert.match(mainSrc, /process\.env\.LCNDA_PORTABLE_REFUSED = USER_DATA\.refused/);
  assert.match(mainSrc, /process\.env\.LCNDA_PORTABLE_EXE = '1'/);
  assert.match(mainSrc, /dir: updateDir\(\)/);
});

t('2. mises à jour : version portable ↔ fichier portable, installateur ↔ installateur', () => {
  const U = require('../electron/updates.js');
  const assets = ['LCNDA-1.2.0-windows-x64.exe', 'LCNDA-1.2.0-windows-x64-portable.exe', 'LCNDA-1.2.0-mac-arm64.dmg'].map((name) => ({ name }));
  assert.equal(U.currentFormat('win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\' }), 'portable');
  assert.equal(U.currentFormat('win32', {}), 'exe');
  assert.equal(U.pickAsset(assets, { platform: 'win32', arch: 'x64', format: 'exe' }).name, 'LCNDA-1.2.0-windows-x64.exe');
  assert.equal(U.pickAsset(assets, { platform: 'win32', arch: 'x64', format: 'portable' }).name, 'LCNDA-1.2.0-windows-x64-portable.exe');
  assert.equal(U.pickAsset(assets, { platform: 'win32', arch: 'arm64', format: 'portable' }).name, 'LCNDA-1.2.0-windows-x64-portable.exe', 'Windows ARM : le x64');
  assert.equal(U.pickAsset(assets.filter((a) => !/portable/.test(a.name)), { platform: 'win32', arch: 'x64', format: 'portable' }), null, 'jamais l’installateur à la version portable');
});

t('3. package.json : cibles nsis + portable, noms distincts, PHP (afterPack) et vc_redist pour les deux', () => {
  const b = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).build;
  assert.deepEqual(b.win.target, ['nsis', 'portable']);
  assert.equal(b.portable.artifactName, 'LCNDA-${version}-windows-${arch}-portable.${ext}');
  assert.notEqual(b.portable.artifactName, b.win.artifactName, 'deux .exe, deux noms');
  assert.equal(b.afterPack, 'electron/build/hooks.js', 'le PHP embarqué est copié pour chaque paquet, portable compris');
  assert.ok(b.win.extraResources.some((r) => r.to === 'vc_redist.x64.exe'), 'composant Microsoft livré aussi dans la version portable');
  assert.ok(b.files.includes('electron/pdfa.js'));
  const hooks = fs.readFileSync(path.join(root, 'electron/build/hooks.js'), 'utf8');
  assert.match(hooks, /copyPhpRuntime/);
});

t('4. build.yml : Windows fabrique nsis ET portable, vérifie les deux, les envoie (*.exe)', () => {
  const y = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8');
  assert.match(y, /dist: --win nsis portable --x64/);
  assert.match(y, /Version portable présente \(Windows\)/);
  assert.match(y, /p=\(dist\/\*-portable\.exe\)/);
  assert.match(y, /files=\(\*\.dmg \*\.exe \*\.AppImage \*\.deb\)/);
});

t('5. portable_status (PHP) : portable, refused, exe', () => {
  const php = process.env.GENEALOGY_PHP || 'php';
  const run = (env) => {
    const r = spawnSync(php, ['-r', "require 'lib/transmettre.php'; echo json_encode(portable_status());"], { cwd: root, encoding: 'utf8', env: { ...process.env, LCNDA_PORTABLE_DIR: '', LCNDA_PORTABLE_REFUSED: '', LCNDA_PORTABLE_EXE: '', ...env } });
    if (r.error) return null; assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const a = run({ LCNDA_PORTABLE_DIR: '/media/cle/LCNDA-donnees', LCNDA_PORTABLE_EXE: '1' });
  if (!a) { console.log('  — PHP absent : partie sautée'); return; }
  assert.deepEqual(a, { portable: true, folder: 'LCNDA-donnees', refused: '', exe: true });
  assert.deepEqual(run({ LCNDA_PORTABLE_REFUSED: '/media/cle/LCNDA-donnees' }), { portable: false, folder: '', refused: 'LCNDA-donnees', exe: false });
});

t('6. le guide « 💾 Préparer une clé USB » nomme la version portable et dit le repli', () => {
  const s = fs.readFileSync(path.join(root, 'assets/js/heritage-transmettre.js'), 'utf8');
  assert.match(s, /-windows-x64-portable\.exe/); assert.match(s, /st\.refused/); assert.match(s, /st\.exe/);
});

console.log(`${failed ? '✗' : '✓'} version portable Windows : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`);
process.exit(failed ? 1 : 0);
