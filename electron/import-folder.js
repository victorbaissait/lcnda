'use strict';
/**
 * 📁 Importer un dossier (avec ses sous-dossiers) dans l'application de bureau : le processus principal parcourt le dossier choisi
 * dans la fenêtre système et ne donne à la page que des chemins RELATIFS (« Mariage/photo 1.jpg ») et un jeton ; la page demande
 * ensuite chaque fichier par son numéro. Garde-fous :
 *  - aucun lien symbolique n'est suivi (ni fichier, ni dossier) : il est laissé de côté, avec la raison ;
 *  - chaque fichier lu est revérifié : son vrai chemin (realpath) reste dans le dossier choisi, ce n'est pas un lien, sa taille est bornée ;
 *  - fichiers et dossiers cachés (« .DS_Store », « .git »…) laissés de côté ; 2 000 fichiers et 12 niveaux au plus ; un disque
 *    entier choisi par erreur n'est pas parcouru jusqu'au bout (l'app resterait figée) ;
 *  - seules les extensions des médias de l'app sont proposées (le serveur revérifie le contenu : lib/lots.php).
 * Essai : tests/test-import-dossier.js (sans Electron).
 */
const fs = require('node:fs');
const path = require('node:path');

const EXT = { jpg: 60, jpeg: 60, png: 60, webp: 60, gif: 60, avif: 60, pdf: 120, mp3: 400, wav: 400, ogg: 400, flac: 400, m4a: 400, aiff: 400, mp4: 1024, mov: 1024 };
const MAX_FILES = 2000, MAX_DEPTH = 12, MAX_SKIPPED = 10000;

const extOf = (name) => (path.extname(name).slice(1) || '').toLowerCase();
const inside = (root, p) => p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep);

/** parcourt le dossier : {files: [{rel, size}], skipped: [{rel, why}]} (rel avec des « / ») */
function scanFolder(dir, { maxFiles = MAX_FILES, maxDepth = MAX_DEPTH } = {}) {
  const root = fs.realpathSync(dir);
  if (!fs.statSync(root).isDirectory()) throw new Error('Ce n’est pas un dossier.');
  const files = [], skipped = [];
  const walk = (abs, rel, depth) => {
    let entries = [];
    try { entries = fs.readdirSync(abs, { withFileTypes: true }); } catch { skipped.push({ rel: rel || '.', why: 'dossier illisible' }); return; }
    entries.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
    for (const e of entries) {
      if (skipped.length >= MAX_SKIPPED) return;
      const r = rel ? rel + '/' + e.name : e.name, p = path.join(abs, e.name);
      if (e.name.startsWith('.')) { if (!e.isDirectory()) skipped.push({ rel: r, why: 'fichier caché' }); continue; }
      let st; try { st = fs.lstatSync(p); } catch { skipped.push({ rel: r, why: 'illisible' }); continue; }
      if (st.isSymbolicLink()) { skipped.push({ rel: r, why: 'raccourci (lien) non suivi' }); continue; }
      if (st.isDirectory()) { if (depth >= maxDepth) skipped.push({ rel: r, why: 'dossier trop profond' }); else walk(p, r, depth + 1); continue; }
      if (!st.isFile()) { skipped.push({ rel: r, why: 'pas un fichier ordinaire' }); continue; }
      if (files.length >= maxFiles) { skipped.push({ rel: r, why: `plus de ${maxFiles} fichiers` }); continue; }
      files.push({ rel: r, size: st.size });
    }
  };
  walk(root, '', 0);
  return { root, files, skipped };
}

/** relit UN fichier du dossier choisi (rel : un chemin relatif donné par scanFolder) → Buffer ; refuse tout ce qui sort du dossier */
function readInside(root, rel) {
  const r = String(rel || '');
  if (!r || r.includes('\0') || path.isAbsolute(r) || /^[a-zA-Z]:/.test(r) || r.split(/[\\/]/).some((s) => s === '..' || s === '')) throw new Error('Chemin refusé.');
  const max = EXT[extOf(r)];
  if (!max) throw new Error('Type de fichier refusé.');
  const p = path.resolve(root, ...r.split('/'));
  if (!inside(root, p)) throw new Error('Chemin refusé.');
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('Pas un fichier ordinaire.');
  const real = fs.realpathSync(p);
  if (!inside(root, real)) throw new Error('Chemin refusé.');
  if (st.size > max * 1048576) throw new Error(`Fichier trop gros (plus de ${max} Mo).`);
  return fs.readFileSync(real);
}

/**
 * 📁 « Ouvrir ce dossier » (main.js, lcnda:open-folder) : sur macOS, une application (.app) ou un autre « paquet » est un dossier
 * pour le système de fichiers, mais shell.openPath le LANCE au lieu de le montrer. Ces dossiers-là sont refusés, quelle que
 * soit la façon d'écrire leur chemin (c'est le vrai chemin qui compte).
 */
const MAC_BUNDLES = /\.(app|bundle|plugin|prefpane|kext|framework|appex|xpc|workflow|action|saver|qlgenerator|mdimporter|osax|service|terminal|wdgt|mpkg|pkg|component|systemextension|dext)$/i;
function isPlainFolderName(dir, platform = process.platform) {
  let real = path.resolve(String(dir || '').replace(/[\\/]+$/, '') || path.sep);
  try { real = fs.realpathSync(real); } catch { /* absent : le chemin donné */ }
  return !(platform === 'darwin' && MAC_BUNDLES.test(path.basename(real)));
}

module.exports = { scanFolder, readInside, isPlainFolderName, EXT, MAX_FILES };
