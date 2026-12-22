'use strict';
/**
 * 🔤 Range dans l'app les dictionnaires du correcteur d'orthographe :   npm run fetch:dicts
 *
 * À lancer une fois sur la machine qui fabrique l'app (jamais chez l'utilisateur : l'app ne télécharge rien). Source : le fichier
 * officiel « hunspell_dictionaries.zip » publié avec chaque version d'Electron (dictionnaires Hunspell libres déjà convertis au
 * format .bdic de Chromium). Seules les 8 langues de l'app sont gardées (~15 Mo) dans electron/dictionaries/, avec le texte des
 * licences livré dans l'archive (LICENSE-hunspell.txt). Les empreintes SHA-256 attendues sont dans electron/dictionaries/SHA256SUMS :
 * un fichier qui ne correspond pas est refusé.
 *
 * Usage : node electron/fetch-dicts.js [--version 44.5.1] [--force]
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'dictionaries');
const FILES = ['fr-FR-3-0.bdic', 'en-US-10-1.bdic', 'es-ES-3-0.bdic', 'de-DE-3-0.bdic', 'it-IT-3-0.bdic', 'pt-PT-3-0.bdic', 'pl-PL-3-0.bdic', 'nl-NL-3-0.bdic'];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : ''; };

function electronVersion() {
  if (arg('--version')) return arg('--version').replace(/^v/, '');
  try { return require(path.join(ROOT, 'node_modules', 'electron', 'package.json')).version; } catch { /* pas installé */ }
  const dev = require(path.join(ROOT, 'package.json')).devDependencies?.electron || '';
  return dev.replace(/^[^\d]*/, '');
}

/** Lit une archive zip en mémoire (répertoire central) : {nom: Buffer} pour les noms demandés */
function unzip(buf, wanted) {
  const out = {};
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('archive zip illisible');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('répertoire de l’archive abîmé');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (!wanted.includes(name)) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    out[name] = method === 0 ? Buffer.from(data) : method === 8 ? zlib.inflateRawSync(data) : null;
    if (!out[name]) throw new Error('compression inconnue pour ' + name);
  }
  return out;
}

function sums() {
  const f = path.join(OUT, 'SHA256SUMS');
  if (!fs.existsSync(f)) return {};
  return Object.fromEntries(fs.readFileSync(f, 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((x) => x.length === 2).map(([h, n]) => [n, h]));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const expect = sums();
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  const missing = FILES.filter((f) => process.argv.includes('--force') || !fs.existsSync(path.join(OUT, f)) || (expect[f] && sha(fs.readFileSync(path.join(OUT, f))) !== expect[f]));
  if (!missing.length) { console.log('Dictionnaires déjà là : ' + OUT); return; }
  const ver = electronVersion();
  if (!/^\d+\.\d+\.\d+/.test(ver)) throw new Error('version d’Electron introuvable : passe --version 44.5.1');
  const url = `https://github.com/electron/electron/releases/download/v${ver}/hunspell_dictionaries.zip`;
  console.log('Téléchargement de ' + url + ' (~35 Mo)…');
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`téléchargement impossible (${res.status}) : ${url}`);
  const files = unzip(Buffer.from(await res.arrayBuffer()), [...FILES, 'LICENSE']);
  for (const f of FILES) {
    if (!files[f]) throw new Error(f + ' absent de l’archive');
    if (expect[f] && sha(files[f]) !== expect[f]) throw new Error(f + ' : empreinte inattendue (archive changée ?) — rien n’est écrit');
    fs.writeFileSync(path.join(OUT, f), files[f]);
  }
  if (files.LICENSE) fs.writeFileSync(path.join(OUT, 'LICENSE-hunspell.txt'), files.LICENSE);
  if (!Object.keys(expect).length) fs.writeFileSync(path.join(OUT, 'SHA256SUMS'), FILES.map((f) => sha(files[f]) + '  ' + f).join('\n') + '\n');
  console.log('Dictionnaires rangés : ' + OUT);
}

main().catch((err) => { console.error('fetch-dicts : ' + err.message); process.exit(1); });
