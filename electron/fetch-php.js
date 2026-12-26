'use strict';
/**
 * Télécharge et installe le PHP embarqué :   npm run fetch:php   (un autre système : node electron/fetch-php.js darwin-x64 ; tous : … all)
 *
 *  - lit l'adresse et l'empreinte sha256 dans php-runtimes.json ;
 *  - garde l'archive dans vendor/php/.cache (pas de nouveau téléchargement si elle est déjà là et intacte) ;
 *  - refuse un fichier dont l'empreinte ne correspond pas ;
 *  - installe dans vendor/php/<système>-<processeur>/ et vérifie les extensions (SQLite, FTS5, gd…).
 *
 * Une version (.github/workflows/build.yml) n'utilise pas les archives toutes prêtes de macOS et de Linux : elles n'ont pas le
 * chiffrement. Elle donne, dans LCNDA_PHP_PRET, le dossier des PHP fabriqués par scripts/php-embarque (php-<version>-<système>.tar.gz
 * et son .sha256) ; s'il en manque un, tout s'arrête.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { checkPhp, phpRuntimeKey, devBundledPhp, phpRuntimeArgs } = require('./php-server');

const ROOT = path.resolve(__dirname, '..');
const VENDOR = path.join(ROOT, 'vendor', 'php');
const CACHE = path.join(VENDOR, '.cache');
const PRET = process.env.LCNDA_PHP_PRET ? path.resolve(process.env.LCNDA_PHP_PRET) : '';

/** Le PHP fabriqué par scripts/php-embarque pour ce système (dossier LCNDA_PHP_PRET), ou null : celui de php-runtimes.json. */
function phpPret(key) {
  if (!PRET || key.startsWith('win32')) return null;
  const re = new RegExp('^php-(\\d+\\.\\d+\\.\\d+)-' + key + '\\.tar\\.gz$');
  const name = (fs.existsSync(PRET) ? fs.readdirSync(PRET) : []).filter((n) => re.test(n)).sort().pop();
  if (!name) throw new Error(`aucun PHP fabriqué pour « ${key} » dans ${PRET}`);
  const attendu = fs.readFileSync(path.join(PRET, name + '.sha256'), 'utf8').trim().split(/\s+/)[0];
  if (!/^[a-f0-9]{64}$/.test(attendu)) throw new Error('empreinte illisible : ' + name + '.sha256');
  return { version: name.match(re)[1], url: 'scripts/php-embarque/recette.json', sha256: attendu, binary: 'php', fichier: path.join(PRET, name) };
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`téléchargement impossible (${res.status}) : ${url}`);
  const tmp = dest + '.part';
  fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  fs.renameSync(tmp, dest);
}

async function main() {
  const all = JSON.parse(fs.readFileSync(path.join(__dirname, 'php-runtimes.json'), 'utf8'));
  const wanted = process.argv[2] || phpRuntimeKey();
  // « all » : tous les systèmes (pour préparer les installateurs des autres plateformes).
  const keys = wanted === 'all' ? Object.keys(all).filter((k) => !k.startsWith('_')) : [wanted];
  for (const key of keys) await install(key, phpPret(key) || all[key]);
}

async function install(key, rt) {
  if (!rt) throw new Error(`pas de PHP prévu pour « ${key} » dans php-runtimes.json`);

  fs.mkdirSync(CACHE, { recursive: true });
  const archive = rt.fichier || path.join(CACHE, path.basename(new URL(rt.url).pathname));
  if (rt.fichier) {
    console.log(`PHP ${rt.version} fabriqué avec le chiffrement (${key}) : ${path.basename(archive)}`);
  } else if (fs.existsSync(archive) && sha256(archive) === rt.sha256) {
    console.log('Archive déjà présente : ' + path.basename(archive));
  } else {
    console.log('Téléchargement de PHP ' + rt.version + ' (' + key + ')…');
    try {
      await download(rt.url, archive);
    } catch (err) {
      // windows.php.net range les anciennes versions dans « archives/ » dès qu'une nouvelle sort : même fichier, même empreinte (vérifiée plus bas).
      const alt = rt.url.replace('/downloads/releases/', '/downloads/releases/archives/');
      if (alt === rt.url || !/\(404\)/.test(err.message)) throw err;
      console.log('  → déplacé dans les archives de php.net, nouvel essai : ' + alt);
      await download(alt, archive);
    }
  }
  const got = sha256(archive);
  if (got !== rt.sha256) {
    if (!rt.fichier) fs.rmSync(archive, { force: true });
    throw new Error(`empreinte incorrecte : fichier refusé et supprimé.\n  attendue : ${rt.sha256}\n  obtenue  : ${got}`);
  }
  console.log('  ✓ empreinte sha256 vérifiée');

  const dir = path.join(VENDOR, key);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // .tar.gz (Mac, Linux) ou .zip (Windows). Le « tar » de Mac et de Windows 10+ lit aussi les .zip ; pas celui de Linux.
  const isZip = archive.endsWith('.zip');
  // Windows : le tar de Windows (System32), pas celui de Git, qui prend « D:\… » pour un ordinateur distant
  // et ne sait pas ouvrir les .zip.
  const tar = process.platform === 'win32'
    ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
    : 'tar';
  const t = isZip && process.platform === 'linux'
    ? spawnSync('unzip', ['-q', archive, '-d', dir], { stdio: 'inherit' })
    : spawnSync(tar, [isZip ? '-xf' : '-xzf', archive, '-C', dir], { stdio: 'inherit' });
  if (t.status !== 0) throw new Error('décompression impossible');
  const bin = path.join(dir, rt.binary);
  if (!fs.existsSync(bin)) throw new Error('exécutable absent de l’archive : ' + rt.binary);
  fs.chmodSync(bin, 0o755);
  if (process.platform === 'darwin') {
    // Fichier venu d'internet : macOS le met en quarantaine ; on retire la marque pour qu'il se lance.
    spawnSync('xattr', ['-d', 'com.apple.quarantine', bin]);
  }
  // Lu par php-server.js : extensions à charger depuis ext/ (Windows) ; sa présence signale un PHP embarqué.
  const info = { version: rt.version, url: rt.url, sha256: rt.sha256, extensions: rt.extensions || [] };
  fs.writeFileSync(path.join(dir, 'runtime.json'), JSON.stringify(info, null, 2) + '\n');

  if (key === phpRuntimeKey()) {
    const c = checkPhp(bin);
    if (!c.ok) throw new Error('PHP installé mais incomplet : ' + (c.error || c.missing.join(', ')));
    console.log(`  ✓ PHP ${c.version} fonctionne, extensions complètes (SQLite + FTS5, gd, zip…)`);
    // l'app démarre sans elle, mais « Mes clés » et les carnets confidentiels ne s'enregistreraient pas : jamais dans une version
    if (spawnSync(bin, [...phpRuntimeArgs(bin), '-r', "echo extension_loaded('sodium') ? 'oui' : 'non';"], { encoding: 'utf8' }).stdout !== 'oui') {
      const quoi = 'PHP sans le chiffrement (extension sodium) : « Mes clés » et les carnets confidentiels ne marcheront pas';
      if (rt.fichier || key.startsWith('win32')) throw new Error(quoi);
      console.log('  ⚠ ' + quoi + ' (sans effet si ton ordinateur a déjà PHP). Avec le chiffrement : scripts/php-embarque.');
    }
    if (devBundledPhp() !== bin) throw new Error('chemin inattendu : ' + bin);
  } else {
    console.log('  (autre système : vérification des extensions à faire sur ce système)');
  }
  console.log('Installé : ' + path.relative(ROOT, bin));
}

main().catch((e) => { console.error('✗ ' + e.message); process.exitCode = 1; });
