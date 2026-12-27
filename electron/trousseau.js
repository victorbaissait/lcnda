'use strict';
/**
 * 🔑 La clé locale (32 octets) qui chiffre, dans la base, les carnets confidentiels et les clés personnelles (lib/mes_cles.php), gardée par
 * le trousseau du système ; donnée à PHP seulement (LCNDA_KEYRING_KEY), jamais à la page. Trousseau absent ou fermé : '' → PHP garde la
 * sienne dans un fichier du dossier des données (droits 600).
 *
 *  Windows, Linux : safeStorage d'Electron (DPAPI, libsecret), la clé chiffrée est dans <données>/mes-cles.bin.
 *  Mac : le trousseau reconnaît une app à sa signature, et la nôtre (« maison », sans compte Apple payant) change à chaque version : avec
 *        safeStorage, il redemanderait le mot de passe de la session à chaque mise à jour, avant même la première fenêtre (vu sur un vrai
 *        Mac, décembre 2026). La clé y est donc rangée et relue par l'outil d'Apple, /usr/bin/security, qui, lui, ne change pas.
 *
 * Essais : tests/test-trousseau.js, et l'app rouverte avec une autre signature sur de vrais Mac (job « Essai » de build.yml).
 */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { spawnSync } = require('node:child_process');

const BONNE = /^[A-Za-z0-9+/]{43}=$/;
const COMPTE = 'carnet-numerique-des-ancetres', SERVICE = 'LCNDA-carnets-confidentiels';
const ABSENTE = 44; // réponse de « security » : pas dans le trousseau

/** l'outil d'Apple ; une fenêtre du système restée sans réponse ne bloque pas l'ouverture plus de 20 s */
function security(args, entree) {
  const r = spawnSync('/usr/bin/security', args, { input: entree, encoding: 'utf8', timeout: 20000, windowsHide: true });
  return { code: r.error ? -1 : r.status, texte: String(r.stdout || '').trim() };
}

/** lue avec safeStorage ; '' si le trousseau refuse, null s'il n'y en a pas encore */
function lisFichier(safeStorage, f) {
  if (!fs.existsSync(f)) return null;
  const k = safeStorage.decryptString(fs.readFileSync(f)); return BONNE.test(k) ? k : '';
}

function cleMac(f, safeStorage, outil) {
  const lis = () => outil(['find-generic-password', '-a', COMPTE, '-s', SERVICE, '-w']);
  let r = lis(); if (r.code === 0) return BONNE.test(r.texte) ? r.texte : '';
  if (r.code !== ABSENTE) return ''; // trousseau fermé, refus : rien n'est remplacé, on réessaiera au prochain lancement
  // une version d'essai de la 0.12.0 l'avait rangée avec safeStorage : reprise telle quelle, le Mac demande une dernière fois
  const ancienne = safeStorage && fs.existsSync(f) ? (safeStorage.isEncryptionAvailable() ? lisFichier(safeStorage, f) : '') : null;
  if (ancienne === '') return '';
  // par l'entrée de l'outil, pas dans ses arguments : ils se voient dans la liste des programmes
  outil(['-i'], `add-generic-password -a ${COMPTE} -s ${SERVICE} -w ${ancienne || crypto.randomBytes(32).toString('base64')}\n`);
  r = lis(); if (r.code !== 0 || !BONNE.test(r.texte) || (ancienne && r.texte !== ancienne)) return ancienne || '';
  if (ancienne) try { fs.renameSync(f, f + '.reprise'); } catch { /* relue au prochain lancement : la même */ }
  return r.texte;
}

/** @param {{userData: string, safeStorage: object, platform?: string, outil?: Function}} o */
function keyringKey({ userData, safeStorage, platform = process.platform, outil = security }) {
  try {
    const f = path.join(userData, 'mes-cles.bin');
    if (platform === 'darwin') return cleMac(f, safeStorage, outil);
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) return '';
    const k = lisFichier(safeStorage, f); if (k !== null) return k;
    const n = crypto.randomBytes(32).toString('base64');
    fs.writeFileSync(f, safeStorage.encryptString(n), { mode: 0o600 });
    return n;
  } catch { return ''; }
}

module.exports = { keyringKey, security, COMPTE, SERVICE, ABSENTE };
