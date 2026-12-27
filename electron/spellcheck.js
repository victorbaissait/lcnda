'use strict';
/**
 * 🔤 Correcteur d'orthographe de l'app de bureau, SANS rien télécharger.
 *
 * Par défaut, Electron (Windows, Linux) va chercher les dictionnaires Hunspell sur les serveurs de Google la première fois
 * qu'une zone de texte est corrigée : interdit ici (rien ne sort de l'ordinateur). Alors :
 *  - les dictionnaires libres (.bdic) sont rangés avec l'app (electron/dictionaries, « npm run fetch:dicts », licences dans
 *    electron/dictionaries/LICENCE.txt) et copiés dans le dossier « Dictionaries » de la session, là où Chromium les cherche :
 *    trouvés sur place, ils ne sont jamais téléchargés ;
 *  - l'adresse de téléchargement de chaque session est une adresse LOCALE (file://…/dictionaries/) : même un dictionnaire
 *    manquant ne part jamais chercher ailleurs ; si cette adresse est refusée et qu'aucun dictionnaire n'est là, le correcteur
 *    de la session est coupé ;
 *  - macOS : le correcteur du système (aucun téléchargement), rien à faire.
 * Langues : celle de l'app (cookie lcnda_lang) et toujours le français. Le réglage « 🔤 Correcteur : actif / coupé » est dans la
 * page (assets/js/app-manques-saisie.js : attribut spellcheck), le menu du clic droit (suggestions, « Ajouter au dictionnaire ») ici.
 */
const { mot } = require('./mots'); // 🗣 dans la langue de l'app
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/** langue de l'app → [code Electron, fichier .bdic] */
const SPELL_LANGS = {
  fr: ['fr', 'fr-FR-3-0.bdic'], en: ['en-US', 'en-US-10-1.bdic'], es: ['es', 'es-ES-3-0.bdic'], de: ['de', 'de-DE-3-0.bdic'],
  it: ['it', 'it-IT-3-0.bdic'], pt: ['pt-PT', 'pt-PT-3-0.bdic'], pl: ['pl', 'pl-PL-3-0.bdic'], nl: ['nl', 'nl-NL-3-0.bdic'],
};

function dictDir(app) {
  return app.isPackaged ? path.join(process.resourcesPath, 'dictionaries') : path.join(__dirname, 'dictionaries');
}

/** Règle une session : adresse locale, dictionnaires copiés, langues. Renvoie les langues prises. */
function setupSession(app, ses, appLang, log = () => {}) {
  if (!ses || process.platform === 'darwin') return [];
  const dir = dictDir(app);
  let urlOk = false;
  try { ses.setSpellCheckerDictionaryDownloadURL(pathToFileURL(dir + path.sep).href); urlOk = true; } catch (err) { log('correcteur : adresse locale refusée (' + err.message + ')'); }
  const lang = String(appLang || '').slice(0, 2).toLowerCase();
  const want = [...new Set([SPELL_LANGS[lang] ? lang : 'fr', 'fr'])];
  const target = path.join(ses.storagePath || (ses.getStoragePath ? ses.getStoragePath() : '') || app.getPath('userData'), 'Dictionaries');
  const langs = [];
  for (const k of want) {
    const [code, file] = SPELL_LANGS[k];
    const src = path.join(dir, file);
    try {
      if (!fs.existsSync(src)) continue;
      fs.mkdirSync(target, { recursive: true });
      const dst = path.join(target, file);
      if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) fs.copyFileSync(src, dst);
      langs.push(code);
    } catch (err) { log('correcteur : ' + file + ' non copié (' + err.message + ')'); }
  }
  try {
    if (langs.length) { ses.setSpellCheckerLanguages(langs); ses.setSpellCheckerEnabled(true); }
    else if (!urlOk) ses.setSpellCheckerEnabled(false); // ni dictionnaire ni adresse locale : coupé plutôt que d'aller chez Google
  } catch (err) { log('correcteur : ' + err.message); try { if (!urlOk) ses.setSpellCheckerEnabled(false); } catch { /* rien */ } }
  return langs;
}

/** Les sessions de l'app : langue de départ, puis suit le cookie lcnda_lang quand on change de langue dans l'app */
function setup(app, sessions, appLang, log) {
  const list = sessions.filter(Boolean);
  list.forEach((ses) => setupSession(app, ses, appLang, log));
  const main = list[0];
  if (main && process.platform !== 'darwin') {
    try {
      main.cookies.on('changed', (_event, cookie, _cause, removed) => {
        if (removed || !cookie || cookie.name !== 'lcnda_lang') return;
        list.forEach((ses) => setupSession(app, ses, cookie.value, log));
      });
    } catch { /* sans écoute : la langue suit au prochain lancement */ }
  }
}

/** Clic droit sur un mot souligné : les suggestions, « Ajouter au dictionnaire ». Rien sinon (les menus de l'app restent les siens). */
function contextMenu(Menu, webContents, params) {
  if (!params || !params.misspelledWord || !params.isEditable) return;
  const items = (params.dictionarySuggestions || []).slice(0, 6).map((s) => ({ label: s, click: () => webContents.replaceMisspelling(s) }));
  if (!items.length) items.push({ label: mot('Aucune suggestion'), enabled: false });
  items.push({ type: 'separator' }, { label: mot('Ajouter « {word} » au dictionnaire', { word: params.misspelledWord }), click: () => webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) });
  items.push({ type: 'separator' }, { role: 'cut', label: mot('Couper') }, { role: 'copy', label: mot('Copier') }, { role: 'paste', label: mot('Coller') });
  try { Menu.buildFromTemplate(items).popup(); } catch { /* fenêtre fermée entre-temps */ }
}

/** Le menu du clic droit, une seule fois par fenêtre */
const bound = new WeakSet();
function bind(Menu, webContents) {
  if (!webContents || bound.has(webContents)) return;
  bound.add(webContents);
  webContents.on('context-menu', (_event, params) => contextMenu(Menu, webContents, params));
}

module.exports = { SPELL_LANGS, dictDir, setupSession, setup, contextMenu, bind };
