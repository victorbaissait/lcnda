'use strict';
/**
 * Application de bureau « Carnet numérique des ancêtres ».
 * Electron lance PHP en arrière-plan (php-server.js) et affiche l'application dans une fenêtre.
 *
 *   npm start               données dans le dossier utilisateur du système
 *   npm run start:local     données = dossiers data/ et media/ du projet (pour tester avec tes copies)
 *   GENEALOGY_DATA_DIR=… GENEALOGY_MEDIA_DIR=… npm start     dossiers de ton choix
 */
const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, nativeImage, net, powerMonitor, powerSaveBlocker, session, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { PhpServer, findPhp, checkPhpAsync, devBundledPhp, SECRET_HEADER } = require('./php-server');
const { keyringKey } = require('./trousseau'); // 🔑 la clé des carnets confidentiels et de « Mes clés », gardée par le trousseau du système
const desk = require('./desk-widgets'); // 🪟 widgets sur le bureau
const { MOTS, mot, regle, langueDepart, depart, panne } = require('./mots'); // 🗣 menus et petites fenêtres du système, dans la langue de l'app
const browsers = require('./browsers'); // 🌐 ouvrir l'aperçu d'un site dans un navigateur précis
const spell = require('./spellcheck'); // 🔤 correcteur d'orthographe avec les dictionnaires rangés dans l'app (rien de téléchargé)
const updates = require('./updates'); // 🔄 mises à jour (dernière version publiée sur GitHub)
const { LanGate } = require('./lan-gate'); // 🖧 plusieurs ordinateurs : la porte du wifi (coupée au départ)
const { JeuSalle } = require('./jeu-cousinade-salle'); // 📱 la salle des jeux de la cousinade sur les téléphones (fermée au départ)
const importFolder = require('./import-folder'); // 📁 Documents → importer un dossier (sans suivre de lien, rien hors du dossier)
const ffmpeg = require('./ffmpeg'); // 🔄 Convertir : FFmpeg s'il est déjà installé (jamais livré)
const pdfBalise = require('./pdf-balise'); // ♿📄 PDF accessible (balisé) d'un document imprimé
const pdfaPost = require('./pdfa'); // 🗄 PDF/A pour l'archivage : le PDF balisé repris (XMP, OutputIntent sRGB, /ID), vérifié par l'app
const appIcon = require('./app-icon'); // 🎨 couleurs de l'icône : redessinée pendant que l'app est ouverte (jamais les fichiers de l'app)

const APP_TITLE = 'Carnet numérique des ancêtres';
app.setName(APP_TITLE);
// Dossier des données de l'utilisateur : volontairement SANS accents ni espaces (PHP, SQLite et Windows
// s'entendent mieux ainsi). Mac : ~/Library/Application Support/CarnetNumeriqueAncetres
// 💾 Sur une clé USB, sans installer : un fichier « portable.txt » ou un dossier « LCNDA-donnees » À CÔTÉ du programme → toutes
// les données (base, médias, réglages) vont dans « LCNDA-donnees », à côté du programme. « À côté » : Windows portable → le dossier
// du .exe lancé (PORTABLE_EXECUTABLE_DIR) ; Mac → le dossier qui contient le .app ; Linux AppImage → celui du .AppImage. Sinon rien ne change.
// (Essayé par tests/test-manques-garder.js, qui lit cette fonction ici.)
function portableDataDir(execPath, platform, env, exists) {
  if (!execPath || env.CARNET_USER_DATA_DIR) return '';
  let dir = path.dirname(execPath);
  if (platform === 'win32' && env.PORTABLE_EXECUTABLE_DIR) dir = env.PORTABLE_EXECUTABLE_DIR;
  else if (platform === 'linux' && env.APPIMAGE) dir = path.dirname(env.APPIMAGE);
  else if (platform === 'darwin') { const i = execPath.indexOf('.app' + path.sep + 'Contents' + path.sep); if (i > 0) dir = path.dirname(execPath.slice(0, i + 4)); }
  const data = path.join(dir, 'LCNDA-donnees');
  return exists(path.join(dir, 'portable.txt')) || exists(data) ? data : '';
}
// 💾 Le dossier portable doit pouvoir être ÉCRIT (clé verrouillée, CD, dossier protégé) : sinon, repli clair sur le dossier
// habituel de l'ordinateur, et l'app le dit (portable_status → refused). → {dir, mode: 'normal' | 'portable' | 'readonly', refused}
// (Essayé par tests/test-windows-portable.js, qui lit cette fonction ici.)
function chooseUserData(portableDir, fallback, canWrite) {
  if (!portableDir) return { dir: fallback, mode: 'normal', refused: '' };
  if (canWrite(portableDir)) return { dir: portableDir, mode: 'portable', refused: '' };
  return { dir: fallback, mode: 'readonly', refused: portableDir };
}
function canWriteDir(dir) {
  const probe = path.join(dir, `.lcnda-essai-${process.pid}`);
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(probe, 'ok'); fs.unlinkSync(probe); return true; } catch { try { fs.unlinkSync(probe); } catch { /* rien */ } return false; }
}
const USER_DATA = chooseUserData(portableDataDir(process.execPath, process.platform, process.env, p => { try { return fs.existsSync(p); } catch { return false; } }),
  path.join(app.getPath('appData'), 'CarnetNumeriqueAncetres'), canWriteDir);
const PORTABLE_DIR = USER_DATA.mode === 'portable' ? USER_DATA.dir : '';
if (PORTABLE_DIR) process.env.LCNDA_PORTABLE_DIR = PORTABLE_DIR; // PHP le lit (lib/transmettre.php, portable_status)
if (USER_DATA.refused) process.env.LCNDA_PORTABLE_REFUSED = USER_DATA.refused; // dossier portable en lecture seule : données sur l'ordinateur
if (process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_DIR) process.env.LCNDA_PORTABLE_EXE = '1'; // la version portable (un seul .exe)
app.setPath('userData', process.env.CARNET_USER_DATA_DIR
  // Tests : dossier utilisateur séparé (permet aussi de lancer un test pendant qu'une autre fenêtre est ouverte).
  ? path.resolve(process.env.CARNET_USER_DATA_DIR)
  : PORTABLE_DIR || path.join(app.getPath('appData'), 'CarnetNumeriqueAncetres')); // = USER_DATA.dir (repli si la clé ne s'écrit pas)

// Application empaquetée : le code PHP et PHP lui-même sont dans les « resources » (étape 5).
// En développement : le PHP embarqué de vendor/php/ (npm run fetch:php), sinon celui du système.
const APP_ROOT = app.isPackaged ? path.join(process.resourcesPath, 'php-app') : path.resolve(__dirname, '..');
const BUNDLED_PHP = app.isPackaged
  ? [path.join(process.resourcesPath, 'php', process.platform === 'win32' ? 'php.exe' : 'php')]
  : [devBundledPhp()];

const useProjectData = process.argv.includes('--use-project-data');
const selfTestFile = process.env.CARNET_SELFTEST || ''; // chemin d'une capture d'écran : test automatique puis fermeture
// 🪟 lancé au démarrage de l'ordinateur (« Démarrer avec l'ordinateur ») : les widgets seulement, la grande fenêtre reste cachée
let startHidden = process.argv.includes('--widgets') && !selfTestFile;

let server = null;
let win = null;
let quitting = false;
let closed = false; // tout est rangé (pages fermées, sauvegarde faite, PHP arrêté) : l'application peut partir
let preparing = null; // mise à jour de la base en cours (prepareDatabase) : quitter attend qu'elle soit finie

function paths() {
  const userData = app.getPath('userData');
  return {
    userData,
    dataDir: process.env.GENEALOGY_DATA_DIR || (useProjectData ? path.join(APP_ROOT, 'data') : path.join(userData, 'data')),
    mediaDir: process.env.GENEALOGY_MEDIA_DIR || (useProjectData ? path.join(APP_ROOT, 'media') : path.join(userData, 'media')),
    sessionDir: path.join(userData, 'sessions'),
    logFile: path.join(userData, 'logs', 'php.log'),
    configFile: path.join(userData, 'config.json'),
  };
}

/** Un réglage illisible (coupure de courant pendant l'écriture, fichier rempli de zéros, « null »…) = aucun réglage : jamais d'erreur. */
function readConfig(file) {
  try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
/** Écrit d'abord à côté puis remplace : une coupure pendant l'écriture ne laisse pas un config.json à moitié écrit. */
function writeConfig(file, config) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2));
    try { fs.renameSync(tmp, file); } catch { fs.writeFileSync(file, JSON.stringify(config, null, 2)); fs.rmSync(tmp, { force: true }); } // Windows : fichier tenu par l'antivirus
  } catch { /* disque plein, dossier en lecture seule : le réglage n'est pas gardé, sans plus */ }
}
/** Le port gardé d'un lancement à l'autre : un nombre entre 1024 et 65535, sinon aucun (un autre est choisi). */
function cleanPort(v) { return Number.isInteger(v) && v >= 1024 && v <= 65535 ? v : 0; }

/**
 * Journal du lancement : les mêmes lignes « [app] » que php-server.js, dans logs/php.log (Fichier → Afficher le journal
 * technique). Écrit aussi quand PHP n'a pas encore démarré (PHP introuvable, dossier impossible à créer…).
 */
function appLog(text) {
  const line = String(text);
  if (server && server._log) { server._logLine(line); return; }
  try { const f = paths().logFile; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, `[${new Date().toISOString()}] [app] ${line}\n`); } catch { /* journal impossible à écrire */ }
}

/** Essais seulement (jamais dans l'app installée) : la boîte d'erreur est écrite dans ce fichier au lieu d'être affichée. */
const TEST_FATAL_FILE = !app.isPackaged ? process.env.LCNDA_TEST_FATAL_FILE || '' : '';
let fatalShown = false;
/**
 * Arrêt sur une erreur : une boîte claire (titre, quoi faire, où est le journal), PHP arrêté, l'app quitte. Une seule
 * boîte même si plusieurs PHP échouent ensemble ; aucune si l'utilisateur a déjà fermé la fenêtre pendant le démarrage.
 * @param {{action?: {label: string, run: () => any}}} [opts] un bouton de plus (ex. installer le composant Microsoft)
 */
async function fatal(title, message, opts = {}) {
  if (fatalShown) return;
  fatalShown = true;
  const userQuit = quitting;
  quitting = true;
  const logFile = paths().logFile;
  const { titre, detail } = panne(title, String(message || ''), opts.cle);
  const text = detail + (detail.includes(logFile) ? '' : '\n\n' + depart('Journal technique : ') + logFile);
  appLog(`ERREUR au lancement « ${title} » : ${String(message || '').replace(/\s*\n+\s*/g, ' ')}`);
  console.error(`[lancement] ERREUR « ${title} » : ${message}`);
  try {
    if (TEST_FATAL_FILE) fs.writeFileSync(TEST_FATAL_FILE, JSON.stringify({ title: titre, message: text, action: opts.action ? opts.action.label : '' }));
    else if (!userQuit) {
      if (!app.isReady()) dialog.showErrorBox(titre, text);
      else {
        const buttons = [depart('Quitter'), depart('Afficher le journal'), ...(opts.action ? [depart(opts.action.label)] : [])];
        const { response } = await dialog.showMessageBox({ type: 'error', title: titre, message: titre, detail: text, buttons, defaultId: opts.action ? 2 : 0, cancelId: 0, noLink: true });
        if (response === 1) shell.showItemInFolder(logFile);
        if (response === 2 && opts.action) await opts.action.run();
      }
    }
  } catch { /* boîte impossible : on quitte quand même */ }
  try { if (server) await server.stop(); } catch { /* ignore */ }
  app.exit(1);
}

/**
 * Filet de sécurité : une erreur que rien n'a attrapée pendant le démarrage ne doit jamais laisser l'écran « Démarrage en
 * cours… » pour toujours. Après le démarrage, elle est seulement notée dans le journal.
 */
let booted = false;
function onStrayError(kind, err) {
  const msg = (err && err.stack) || String(err);
  console.error(`[lancement] ${kind} : ${msg}`);
  appLog(`${kind} : ${msg}`);
  if (!booted) fatal('Démarrage impossible', 'Erreur inattendue au démarrage : ' + ((err && err.message) || String(err)) + '\n\nRelance l’application. Si cela recommence, envoie le journal technique (menu Aide → Signaler un problème).');
}
process.on('unhandledRejection', (reason) => onStrayError('promesse rejetée non attrapée', reason));
process.on('uncaughtException', (err) => onStrayError('erreur non attrapée', err));

/** Texte de l'écran « Démarrage en cours… » (electron/loading.html) tant qu'il est affiché. */
function setLoadingStatus(text) {
  if (!win || win.isDestroyed() || !/^file:/.test(win.webContents.getURL() || 'file:')) return;
  win.webContents.executeJavaScript(`(() => { const p = document.querySelector('p'); if (p) p.textContent = ${JSON.stringify(depart(text))}; })()`).catch(() => {});
}

/**
 * Raccourcis clavier choisis dans l'application (Réglages → Raccourcis) : la page les envoie au démarrage et après
 * chaque changement ; le menu est refait pour les afficher. Un clic sur l'élément du menu (ou sa touche) renvoie la
 * commande « shortcut:<id> » à la fenêtre active, qui applique les mêmes règles que la touche lue dans la page.
 */
let menuPaths = null;
let shortcutItems = {};
const ACCEL_KEYS = { ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Enter: 'Return', Escape: 'Esc', '+': 'Plus' };
function toAccelerator(combo) {
  if (!combo || typeof combo !== 'string' || combo.length > 40) return '';
  const raw = combo === '+' ? ['+'] : combo.endsWith('++') ? [...combo.slice(0, -2).split('+').filter(Boolean), '+'] : combo.split('+');
  const key = raw.pop();
  const mods = raw.map((m) => ({ Mod: 'CmdOrCtrl', Ctrl: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Meta: 'Super' }[m]));
  if (mods.some((m) => !m)) return '';
  const k = ACCEL_KEYS[key] || key;
  if (!/^([A-Z0-9]|F[1-9]|F1[0-9]|F2[0-4]|Left|Right|Up|Down|Return|Esc|Space|Tab|Backspace|Delete|Plus|[,\-=.;/`])$/.test(k)) return '';
  return [...mods, k].join('+');
}
function sendShortcut(id) {
  const target = BrowserWindow.getFocusedWindow() || win;
  if (!target || !server) return;
  target.webContents.send('lcnda:command', 'shortcut:' + id);
}
function buildMenu(p) {
  if (p) { menuPaths = p; regle(readConfig(p.configFile).mots); } else p = menuPaths; // les textes de la langue choisie la dernière fois (electron/mots.js)
  const isMac = process.platform === 'darwin';
  const open = (dir) => () => { fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir); };
  /** Élément de menu d'un raccourci de l'application. */
  const sk = (id, label) => {
    const item = shortcutItems[id] || {};
    const accel = toAccelerator(item.combo);
    const entry = { label: item.label || label, click: () => sendShortcut(id) };
    if (accel && item.register) entry.accelerator = accel;
    // Raccourci affiché sans être « pris » par le menu (lettre seule, ⌘← dans une case de texte…) : Windows et Linux
    else if (accel && !isMac) { entry.accelerator = accel; entry.registerAccelerator = false; }
    return entry;
  };
  const go = Array.from({ length: 9 }, (_, i) => shortcutItems[`go_${i + 1}`]?.label ? sk(`go_${i + 1}`, '') : null).filter(Boolean);
  const template = [
    ...(isMac ? [{
      label: 'LCNDA',
      submenu: [
        { role: 'about', label: mot('À propos de LCNDA') },
        { label: mot('Rechercher une mise à jour…'), click: () => sendToPage('check-updates') }, { type: 'separator' },
        sk('settings', mot('Réglages…')), { type: 'separator' },
        { role: 'hide', label: mot('Masquer LCNDA') }, { role: 'hideOthers', label: mot('Masquer les autres') },
        { role: 'unhide', label: mot('Tout afficher') }, { type: 'separator' },
        { role: 'quit', label: mot('Quitter LCNDA') },
      ],
    }] : []),
    {
      label: mot('Fichier'),
      submenu: [
        sk('new_window', mot('Nouvelle fenêtre')), sk('new_person', mot('Nouvelle personne…')), { type: 'separator' },
        { label: mot('Importer un arbre'), click: () => sendToPage('reglages:import') }, { label: mot('Fusionner un arbre'), click: () => sendToPage('reglages:fusion') },
        { label: mot('Exporter en GEDCOM'), click: () => sendToPage('reglages:export') }, { type: 'separator' },
        sk('quick_search', mot('Recherche rapide…')), sk('find', mot('Chercher dans l’écran…')), sk('calculator', mot('Calculette…')), { type: 'separator' },
        sk('backup_now', mot('Sauvegarder maintenant')), sk('print', mot('Imprimer…')), { type: 'separator' },
        ...(isMac ? [] : [sk('settings', mot('Réglages (Apparence)')), { type: 'separator' }]),
        { label: mot('Ouvrir le dossier des données'), click: open(p.dataDir) },
        { label: mot('Ouvrir le dossier des médias'), click: open(p.mediaDir) },
        { label: mot('Afficher le journal technique (PHP)'), click: () => shell.showItemInFolder(p.logFile) },
        {
          label: mot('Notifications des rappels'), type: 'checkbox', checked: readConfig(p.configFile).reminderNotifications !== false,
          click: (item) => { writeConfig(p.configFile, { ...readConfig(p.configFile), reminderNotifications: item.checked }); checkReminders(); },
        },
        { type: 'separator' },
        isMac ? { role: 'close', label: mot('Fermer la fenêtre') } : { role: 'quit', label: mot('Quitter') },
      ],
    },
    {
      label: mot('Édition'),
      submenu: [
        // Mac : Annuler / Rétablir passent par la page (dans une case de texte : annuler la frappe ; ailleurs : annuler la
        // dernière modification d'une fiche grâce au journal, avec confirmation). Windows / Linux : comportement standard.
        ...(isMac
          ? [{ label: mot('menu|Annuler'), accelerator: 'Cmd+Z', click: () => sendShortcut('edit_undo') }, { label: mot('Rétablir'), accelerator: 'Shift+Cmd+Z', click: () => sendShortcut('edit_redo') }]
          : [{ role: 'undo', label: mot('menu|Annuler') }, { role: 'redo', label: mot('Rétablir') }]),
        { type: 'separator' },
        { role: 'cut', label: mot('Couper') }, { role: 'copy', label: mot('Copier') }, { role: 'paste', label: mot('Coller') },
        { role: 'selectAll', label: mot('Tout sélectionner') },
        ...(isMac ? [] : [{ type: 'separator' }, { label: mot('Annuler la dernière modification d’une fiche…'), click: () => sendShortcut('undo') }]),
      ],
    },
    {
      label: mot('menu|Affichage'),
      submenu: [
        sk('split', mot('Diviser l’écran en deux')), sk('split_orientation', mot('Écran divisé : côte à côte / haut et bas')), sk('switch_half', mot('Passer à l’autre moitié de l’écran')), { type: 'separator' },
        { role: 'reload', label: mot('Recharger') }, { role: 'forceReload', label: mot('Forcer le rechargement') }, { type: 'separator' },
        // ⌘ + / ⌘ − / ⌘ 0 (Ctrl sur PC et Linux) : la frise du montage, l'onde du son ou la photo retouchée si l'une est ouverte, sinon toute la page
        ...[[mot('Taille réelle'), 'CommandOrControl+0', 0, true], [mot('Zoom avant'), 'CommandOrControl+=', 1, true], [mot('Zoom avant'), 'CommandOrControl+Plus', 1, false], [mot('Zoom avant'), 'CommandOrControl+numadd', 1, false],
          [mot('Zoom arrière'), 'CommandOrControl+-', -1, true], [mot('Zoom arrière'), 'CommandOrControl+numsub', -1, false]].map(([label, accelerator, dir, visible]) => ({label, accelerator, visible, acceleratorWorksWhenHidden: true,
          click: async (_item, w) => {
            const wc = (w || win)?.webContents; if (!wc) return;
            let done = false; try { done = await wc.executeJavaScript(`!!(window.LCNDA_EXT && window.LCNDA_EXT.editorZoom && window.LCNDA_EXT.editorZoom(${dir}))`); } catch (_) {}
            if (!done) wc.setZoomLevel(dir === 0 ? 0 : Math.max(-3, Math.min(4, wc.getZoomLevel() + dir * 0.5)));
          }})), { type: 'separator' },
        { role: 'togglefullscreen', label: mot('Plein écran') },
        ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'toggleDevTools', label: 'Outils de développement' }]),
      ],
    },
    {
      label: mot('menu|Aller'),
      submenu: [
        sk('back', mot('Écran précédent')), sk('forward', mot('Écran suivant')), { type: 'separator' },
        ...go, ...(go.length ? [{ type: 'separator' }] : []),
        sk('go_root', mot('De cujus (personne de départ)')),
      ],
    },
    {
      label: mot('Fiche'),
      submenu: [
        sk('edit_person', mot('Modifier la fiche')), sk('bookmark', mot('Ajouter aux signets / retirer')), sk('copy_ref', mot('Copier la référence')), { type: 'separator' },
        sk('add_event', mot('Ajouter un événement…')), sk('add_media', mot('Ajouter un média…')), sk('add_source', mot('Ajouter une source…')), sk('add_reminder', mot('Créer un rappel…')),
      ],
    },
    {
      label: mot('Fenêtre'),
      submenu: [
        { role: 'minimize', label: mot('menu|Réduire') },
        ...(isMac ? [{ role: 'zoom', label: mot('menu|Agrandir') }, { type: 'separator' }, { role: 'front', label: mot('Tout ramener au premier plan') }] : []),
        { role: 'close', label: mot('Fermer la fenêtre') },
      ],
    },
    {
      role: 'help',
      label: mot('Aide'),
      submenu: [
        sk('help', mot('Raccourcis clavier')),
        { label: mot('Personnaliser les raccourcis…'), click: () => sendShortcut('customize_shortcuts') },
        { type: 'separator' },
        { label: mot('📜 Crédits et licences'), click: () => sendToPage('credits') },
        { label: mot('🐞 Signaler un problème…'), click: () => sendToPage('report-problem') },
        ...(isMac ? [] : [{ label: mot('Rechercher une mise à jour…'), click: () => sendToPage('check-updates') }]),
      ],
    },
  ];
  try { Menu.setApplicationMenu(Menu.buildFromTemplate(template)); }
  catch (error) { console.error('Menu :', error.message); shortcutItems = {}; if (template.length) Menu.setApplicationMenu(Menu.buildFromTemplate(template.map((m) => ({ ...m, submenu: (m.submenu || []).map(({ accelerator, registerAccelerator, ...rest }) => rest) })))); }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    show: false, title: APP_TITLE, backgroundColor: '#fbfbfb',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => { if (!startHidden) win.show(); });
  win.on('closed', () => { win = null; });
  // 🔤 clic droit sur un mot souligné : les suggestions du correcteur (electron/spellcheck.js)
  spell.bind(Menu, win.webContents);
  // La page a planté (mémoire, pilote graphique) : noté dans le journal et rechargée une fois, au lieu d'une fenêtre blanche
  let reloads = 0;
  win.webContents.on('render-process-gone', (_event, details) => {
    appLog(`la page s'est arrêtée (${details.reason}, code ${details.exitCode})`);
    if (quitting || !server || details.reason === 'clean-exit' || reloads++ >= 2 || !win || win.isDestroyed()) return;
    win.webContents.reload();
  });
  // 🔎 Un fichier demandé au serveur et qui rate ne laisse jamais une fenêtre blanche, ni un texte d'erreur, à la place de l'application :
  // elle revient, et la page refait l'export avec son diagnostic (assets/js/app-export-diagnostic.js)
  let missed = '';
  const comeBack = (url) => {
    if (quitting || !server || !win || win.isDestroyed() || !sameOrigin(url, server.origin)) return;
    const u = new URL(url);
    if (!/\/api\.php$/.test(u.pathname)) return;
    appLog('la fenêtre montrait une réponse du serveur : retour à l’application');
    missed = u.search || '?';
    win.loadURL(server.origin + '/index.php').catch(() => {});
  };
  win.webContents.on('did-finish-load', () => { // (cette réponse finit aussi de se charger : on attend la vraie page)
    if (!missed || !win || win.isDestroyed() || /\/api\.php\?/.test(win.webContents.getURL())) return;
    const search = missed; missed = ''; sendToPage('export-failed:' + search);
  });
  win.webContents.on('did-navigate', (_event, url) => comeBack(url));
  win.webContents.on('did-fail-load', (_event, code, _text, url, isMainFrame) => { if (isMainFrame && code !== -3) comeBack(url); });
  // Si PHP est prêt avant que cette page ait fini de s'afficher, l'application la remplace aussitôt : ce
  // chargement interrompu (code -3, ERR_ABORTED) est normal, on ne le signale pas comme une erreur.
  win.loadFile(path.join(__dirname, 'loading.html')).then(() => setLoadingStatus('Démarrage en cours…')).catch(() => {});
  return win;
}

/** Commande envoyée à la page (menu de l'application) : la page l'écoute par window.lcnda.onCommand. */
function sendToPage(command) {
  if (!win || !server) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  win.webContents.send('lcnda:command', command);
}

/**
 * Rappels arrivés à échéance : chiffre sur l'icône (Dock sur Mac, lanceur sous Linux) et notification du système,
 * une seule fois par rappel et par échéance (clés gardées dans reminders-notified.json). Vérifié au lancement puis
 * toutes les 15 minutes. Un clic sur la notification ouvre la liste des rappels.
 */
let reminderTimer = null;
async function checkReminders() {
  if (!server || quitting) return;
  const p = paths();
  const enabled = readConfig(p.configFile).reminderNotifications !== false;
  let data = { count: 0, due: [] };
  try {
    const r = await server.request('/api.php?action=due_reminders', { timeout: 30000 });
    if (r.status === 200) data = JSON.parse(r.body.toString());
  } catch { return; }
  try { app.setBadgeCount(enabled ? Number(data.count) || 0 : 0); } catch { /* système sans badge (Windows) */ }
  if (!enabled || !Notification.isSupported()) return;
  const file = path.join(p.userData, 'reminders-notified.json');
  const kept = readConfig(file).keys;
  const notified = new Set(Array.isArray(kept) ? kept.filter((k) => typeof k === 'string') : []);
  const fresh = (data.due || []).filter((d) => !notified.has(d.key));
  if (!fresh.length) return;
  const first = fresh[0];
  const n = new Notification({
    title: fresh.length > 1 ? mot('{n} rappels à faire', { n: fresh.length }) : mot('Rappel'),
    body: fresh.length > 1 ? fresh.slice(0, 3).map((d) => '• ' + d.title).join('\n') + (fresh.length > 3 ? '\n…' : '') : `${first.title}\n${first.date_label} · ${first.origin}`,
  });
  n.on('click', () => sendToPage('open-reminders'));
  n.show();
  fresh.forEach((d) => notified.add(d.key));
  writeConfig(file, { keys: [...notified].slice(-500) });
}
ipcMain.on('lcnda:refresh-reminders', (event) => { if (fromApp(event)) checkReminders(); });

/**
 * 🖧 Plusieurs ordinateurs (electron/lan-gate.js ; maquette docs/design/plusieurs-ordinateurs.html) : la porte du wifi, coupée
 * au départ. Seule la grande fenêtre de cet ordinateur (fromApp) l'ouvre, la ferme, accepte ou refuse un appareil, le
 * retire ; les appareils invités n'ont pas ce pont (ils passent par un navigateur). Coupée à la mise en veille (powerMonitor)
 * et en quittant ; rouverte au réveil si le réglage le dit et que le réseau n'a pas changé.
 */
let gate = null;
let lanBlocker = null;
let lanResume = false;
function lanEmit(type, data = {}) { if (win && !win.isDestroyed()) win.webContents.send('lcnda:reseau', { type, ...data }); }
/** 📜 un geste de la porte au registre « Qui a vu quoi » (second secret : seul ce processus peut l'écrire) */
function lanNote(kind, o = {}) {
  if (!server) return;
  const q = new URLSearchParams({ action: 'lan_note', kind, label: String(o.label || ''), what: String(o.what || ''), device: String(o.device || ''), ...(o.dev ? { dev: String(o.dev) } : {}) });
  server.request('/api.php?' + q.toString(), { timeout: 15000, headers: { 'x-carnet-local': server.localSecret } }).catch(() => {});
}
/** La généalogie ouverte a-t-elle un mot de passe ? (réglage conseillé : obligatoire pour l'ouvrir au réseau) */
async function lanPasswordOk() {
  try { const r = await server.request('/api.php?action=glock_state', { timeout: 15000 }); return !!JSON.parse(r.body.toString()).locked; } catch { return false; }
}
async function lanOpen() {
  if (!gate) return { ok: false, error: 'off' };
  const r = await gate.open({ passwordOk: lanPasswordOk() }); // la vérification fait partie de l'ouverture : « Tout couper » pendant ce temps coupe vraiment
  if (r.ok) lanNote('lan_open', { label: gate.address ? gate.address.ip : '' });
  return r;
}
function lanBlockerUpdate() {
  const want = !!(gate && gate.isOn && gate.settings.preventSleep === 'oui' && gate.connectedCount() > 0);
  if (want && lanBlocker === null) lanBlocker = powerSaveBlocker.start('prevent-app-suspension');
  if (!want && lanBlocker !== null) { try { powerSaveBlocker.stop(lanBlocker); } catch { /* ignore */ } lanBlocker = null; }
}
function setupLan(p) {
  gate = new LanGate({ server, dataDir: p.dataDir, appRoot: APP_ROOT, packaged: app.isPackaged });
  gate.on('request', (r) => {
    lanEmit('request', r);
    if (win && !win.isDestroyed()) {
      try { win.flashFrame(true); } catch { /* ignore */ }
      if (!win.isFocused() && Notification.isSupported()) { const n = new Notification({ title: '🖧 LCNDA', body: `${r.name} · ${r.code.slice(0, 3)} ${r.code.slice(3)}` }); n.on('click', () => showMain()); n.show(); }
    }
  });
  gate.on('change', () => { lanEmit('change'); lanBlockerUpdate(); });
  gate.on('request-gone', (r) => lanEmit('request-gone', r));
  gate.on('paused', (r) => lanEmit('paused', r));
  gate.on('network-changed', (r) => lanEmit('network-changed', r));
  gate.on('device-added', (d) => lanNote('lan_ok', { label: d.name }));
  gate.on('request-refused', (d) => lanNote('lan_refuse', { label: d.name }));
  gate.on('device-removed', (d) => lanNote('lan_remove', { label: d.name, ...(d.kind === 'terrain' ? { dev: d.id, what: 'terrain' } : {}) })); // 📱 ses photos : réglage « Retirer un téléphone »
  gate.on('device-added', (d) => { if (d.kind === 'terrain') lanEmit('change'); });
  gate.on('terrain-deposit', (d) => lanEmit('deposit', { name: d.name })); // 📥 À trier : la pastille se met à jour
  gate.on('device-connect', (d) => lanNote('lan_connect', { device: d.name }));
  gate.on('close', ({ reason }) => { lanNote('lan_close', { what: reason }); lanBlockerUpdate(); });
  // gate.sleep() regarde gate.isOn (et non gate.on, la méthode d'EventEmitter, toujours « vraie ») : avant, chaque mise en veille
  // faisait croire que la porte était ouverte, et le réveil l'OUVRAIT au réseau alors qu'elle était coupée.
  powerMonitor.on('suspend', async () => {
    try { if (gate && (await gate.sleep())) lanResume = true; } catch (err) { appLog('porte du wifi (veille) : ' + err.message); }
  });
  powerMonitor.on('suspend', () => { if (salle && salle.isOn) salle.close('veille').catch(() => {}); }); // 📱 la salle des jeux ne se rouvre pas seule
  powerMonitor.on('resume', async () => {
    try {
      if (!gate) return;
      const again = gate.shouldReopenAfterWake(lanResume);
      lanResume = false;
      if (again) { const r = await lanOpen(); if (!r.ok) lanEmit('reopen-failed', r); }
      else if (gate.state.wasOpen && !gate.isOn) { gate.state.wasOpen = false; gate._saveState(); lanEmit('change'); }
    } catch (err) { appLog('porte du wifi (réveil) : ' + err.message); }
  });
  // au lancement : reste coupé (conseillé), ou se rouvre si le réglage le dit
  if (gate.state.wasOpen && gate.settings.relaunch === 'rouvre') lanOpen().catch((err) => appLog('porte du wifi (ouverture au lancement) : ' + err.message));
  else if (gate.state.wasOpen) { gate.state.wasOpen = false; gate._saveState(); }
}
ipcMain.handle('lcnda:reseau', async (event, cmd, arg) => {
  if (!fromApp(event) || !gate) return { ok: false, error: 'Refusé' };
  const id = String((arg && arg.id) || '');
  switch (String(cmd || '')) {
    case 'status': return gate.status();
    case 'open': return lanOpen();
    case 'close': await gate.close('main'); return { ok: true };
    case 'invite': return gate.newInvite();
    case 'accept': return gate.accept(id, ['lecture', 'terrain', 'sauvegarde'].includes(arg && arg.kind) ? arg.kind : undefined);
    case 'refuse': return gate.refuse(id);
    case 'remove': return gate.remove(id);
    case 'undo-remove': return gate.undoRemove(id);
    case 'remove-phones': return gate.removeKind('terrain'); // ⏻ Retirer tous les téléphones
    case 'settings': return { ok: true, settings: gate.setSettings(arg && typeof arg === 'object' ? arg : {}) };
    default: return { ok: false, error: 'Refusé' };
  }
});

/**
 * 📱 La salle des jeux de la cousinade (electron/jeu-cousinade-salle.js ; écrans : assets/js/app-jeu-cousinade.js) : un petit
 * serveur sur le réseau de la maison, SANS chemin vers PHP ni vers la base ; les téléphones n'y voient que le jeu. Seule la grande
 * fenêtre (fromApp) l'ouvre, lui donne la question et lit les réponses. Fermée à la veille, en quittant, et toute seule (voir le module).
 */
let salle = null;
ipcMain.handle('lcnda:jeu-salle', async (event, cmd, arg) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  if (!salle) salle = new JeuSalle({ appRoot: APP_ROOT, packaged: app.isPackaged });
  const a = arg && typeof arg === 'object' ? arg : {};
  switch (String(cmd || '')) {
    case 'open': return salle.open({ kind: ['dico', 'plateau'].includes(a.kind) ? a.kind : 'quiz', title: String(a.title || '').slice(0, 80) });
    case 'close': return salle.close('main');
    case 'state': return salle.hostState();
    case 'step': return salle.setStep(a.step);
    case 'picture': return salle.setPicture(String(a.who || '').slice(0, 16), String(a.data || '').slice(0, 960000));
    case 'kick': return salle.kick(String(a.id || '').slice(0, 16));
    default: return { ok: false, error: 'Refusé' };
  }
});

/**
 * 🪟 Widgets sur le bureau (Tableau de bord → 🪟) : petites fenêtres sans cadre, en lecture seule, qui montrent une page
 * de PHP (lib/desk_widgets.php). Pas de preload, pas de Node, isolées (sandbox) ; la page ne peut que se fermer.
 * Place, « toujours au-dessus » et « ouvert » sont retenus dans config.json (deskWidgets) ; rouverts au lancement suivant.
 */
const deskWins = new Map();
function deskConfig() { return readConfig(paths().configFile).deskWidgets || {}; }
function saveDesk(kind, patch) {
  const p = paths(); const c = readConfig(p.configFile); const all = { ...(c.deskWidgets || {}) };
  all[kind] = { ...(all[kind] || {}), ...patch };
  writeConfig(p.configFile, { ...c, deskWidgets: all });
}
function showMain() {
  if (!server) return;
  if (!win || win.isDestroyed()) { createWindow(); win.loadURL(server.origin + '/').catch(() => {}); }
  startHidden = false;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
function openDeskWidget(kind, opts = {}) {
  if (!server || !desk.KINDS[kind]) return false;
  const saved = deskConfig()[kind] || {};
  const o = desk.cleanOptions(kind, { ...saved, ...opts });
  const old = deskWins.get(kind);
  if (old && !old.isDestroyed()) { old.removeAllListeners('closed'); old.destroy(); }
  const { screen } = require('electron');
  const bounds = desk.fitBounds(saved.bounds, screen.getAllDisplays(), desk.KINDS[kind], Object.keys(desk.KINDS).indexOf(kind));
  const w = new BrowserWindow(desk.windowOptions(kind, o, bounds));
  deskWins.set(kind, w);
  let t = null;
  const keep = () => { clearTimeout(t); t = setTimeout(() => { if (!w.isDestroyed()) saveDesk(kind, { bounds: w.getBounds() }); }, 400); };
  w.on('move', keep); w.on('resize', keep);
  w.on('closed', () => { if (deskWins.get(kind) === w) deskWins.delete(kind); if (!quitting) saveDesk(kind, { open: false }); });
  w.webContents.on('will-navigate', (event, url) => { if (!desk.isWidgetUrl(url, server.origin)) event.preventDefault(); }); // rien d'autre que sa page
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('context-menu', () => {
    Menu.buildFromTemplate([
      { label: mot('Toujours au-dessus'), type: 'checkbox', checked: w.isAlwaysOnTop(), click: (item) => { w.setAlwaysOnTop(item.checked); saveDesk(kind, { onTop: item.checked }); } },
      { label: mot('Remettre à jour'), click: () => w.webContents.reload() },
      { type: 'separator' },
      { label: mot('Ouvrir LCNDA'), click: () => showMain() },
      { label: mot('Retirer ce widget du bureau'), click: () => w.close() },
      { type: 'separator' },
      { label: mot('Quitter LCNDA'), click: () => app.quit() },
    ]).popup({ window: w });
  });
  const every = applyDeskLook(w, kind); // ⚙️ transparence, et « Actualiser toutes les… » (pas la calculette)
  if (every) { const timer = setInterval(() => { if (!w.isDestroyed()) w.webContents.reload(); }, every); w.on('closed', () => clearInterval(timer)); }
  w.once('ready-to-show', () => w.showInactive());
  w.loadURL(server.origin + desk.widgetPath(kind, o)).catch(() => {});
  saveDesk(kind, { ...o, open: true });
  return true;
}
/**
 * 🪟 Les widgets du tableau de bord sur le bureau (⋯ → 🪟 Mettre sur le bureau) : la fenêtre charge l'application elle-même
 * dans la vue « un seul widget, lecture seule » (index.php?view={"module":"dashboard","desk":{…}}, heritage-desk-view.js).
 * Toujours sans preload ni Node, isolée (sandbox) ; la navigation reste sur SA page ; toute demande qui écrit (POST, PUT…)
 * venant de cette fenêtre est refusée ici même (deskReadOnly, voir onBeforeSendHeaders) ; les liens passent par
 * « ↗ Ouvrir dans l'app » (la grande fenêtre). Clé dans config.json : « dash:<id du widget> » (plusieurs de la même sorte).
 */
const deskReadOnly = new Set(); // webContents.id des fenêtres « un seul widget »
function deskPrefs() { return desk.cleanPrefs(readConfig(paths().configFile).deskPrefs); }
function deskDashList() {
  const cfg = deskConfig();
  return Object.entries(cfg).filter(([k, c]) => desk.isDashKey(k) && c && desk.cleanDash(c.dash)).map(([k, c]) => {
    const d = desk.cleanDash(c.dash);
    return { id: d.id, type: d.type, title: d.title, open: deskWins.has(k), onTop: !!c.onTop, size: desk.cleanDashOptions(c).size || 'medium' };
  });
}
/** Ouvre (ou rouvre) le chemin « ↗ Ouvrir dans l'app » dans la grande fenêtre */
function openInMainApp(hash) {
  if (!server) return;
  if (!win || win.isDestroyed()) { createWindow(); win.loadURL(server.origin + '/index.php' + hash).catch(() => {}); startHidden = false; win.show(); return; }
  showMain();
  win.webContents.send('lcnda:command', 'desk-open:' + hash);
}
function applyDeskLook(w, kind) {
  const p = deskPrefs();
  try { w.setOpacity(1 - p.opacity / 100); } catch { /* pas sur tous les systèmes */ }
  return kind === 'calc' ? 0 : (desk.REFRESH[p.refresh] || 0); // la calculette n'est jamais rechargée (on y tape)
}
function openDeskDash(spec, opts = {}) {
  const d = desk.cleanDash(spec);
  if (!server || !d) return false;
  const key = desk.dashKey(d.id);
  const saved = deskConfig()[key] || {};
  const o = { ...desk.cleanDashOptions({ ...saved, ...opts }), title: d.title };
  const old = deskWins.get(key);
  if (old && !old.isDestroyed()) { old.deskReplaced = true; old.destroy(); } // refaite à la même place (réglages changés)
  const { screen } = require('electron');
  const def = desk.dashDefault(o.size);
  const bounds = desk.fitBounds(opts.size ? { ...(saved.bounds || {}), width: def.w, height: def.h } : saved.bounds, screen.getAllDisplays(), def, deskWins.size);
  const w = new BrowserWindow(desk.windowOptions(d.type, o, bounds));
  const wcId = w.webContents.id;
  deskWins.set(key, w); deskReadOnly.add(wcId);
  const url = () => server.origin + desk.dashPath(d, deskPrefs(), { onTop: w.isAlwaysOnTop(), size: (deskConfig()[key] || {}).size || o.size });
  let t = null, timer = null;
  const keep = () => { clearTimeout(t); t = setTimeout(() => { if (!w.isDestroyed()) saveDesk(key, { bounds: w.getBounds() }); }, 400); };
  const refresh = () => { if (!w.isDestroyed()) w.loadURL(url()).catch(() => {}); };
  const every = applyDeskLook(w, '');
  if (every) timer = setInterval(refresh, every);
  w.on('move', keep); w.on('resize', keep);
  w.on('closed', () => { clearInterval(timer); deskReadOnly.delete(wcId); if (w.deskReplaced) return; if (deskWins.get(key) === w) deskWins.delete(key); if (!quitting) saveDesk(key, { open: false }); });
  w.webContents.on('will-navigate', (event, to) => { if (!desk.isDashUrl(to, server.origin, d.id)) event.preventDefault(); }); // rien d'autre que sa page
  w.webContents.on('will-redirect', (event, to) => { if (!desk.isDashUrl(to, server.origin, d.id)) event.preventDefault(); });
  w.webContents.on('will-frame-navigate', (event) => { if (event.isMainFrame && !desk.isDashUrl(event.url, server.origin, d.id)) event.preventDefault(); });
  const setSize = (size) => { const s = desk.DASH_SIZES[size]; if (!s) return; w.setSize(s.w, s.h); saveDesk(key, { size, bounds: w.getBounds() }); };
  const menu = () => {
    const size = (deskConfig()[key] || {}).size || o.size || 'medium';
    Menu.buildFromTemplate([
      { label: mot('↻ Actualiser'), click: refresh },
      { label: mot('📌 Toujours au-dessus'), type: 'checkbox', checked: w.isAlwaysOnTop(), click: (item) => { w.setAlwaysOnTop(item.checked); saveDesk(key, { onTop: item.checked }); } },
      { label: mot('Taille'), submenu: [['small', mot('Petite')], ['medium', mot('medium|Moyenne')], ['large', mot('Grande')]].map(([k, label]) => ({ label, type: 'radio', checked: size === k, click: () => setSize(k) })) },
      { label: mot('↗ Ouvrir dans l’app'), click: () => openInMainApp('#dashboard') },
      { type: 'separator' },
      { label: mot('✕ Retirer du bureau'), click: () => w.close() },
      { type: 'separator' },
      { label: mot('Quitter LCNDA'), click: () => app.quit() },
    ]).popup({ window: w });
  };
  // la page n'a pas de pont : ses seules demandes passent par window.open, refusé ici (le ⋯ de la page, « ↗ Ouvrir dans l'app »)
  w.webContents.setWindowOpenHandler(({ url: to, frameName }) => {
    if (frameName === 'lcnda-desk-menu') menu();
    else if (frameName === 'lcnda-desk-open') { const h = desk.openInAppHash(to, server.origin); if (h) openInMainApp(h); }
    return { action: 'deny' };
  });
  w.webContents.on('context-menu', menu);
  w.once('ready-to-show', () => w.showInactive());
  w.loadURL(url()).catch(() => {});
  saveDesk(key, { dash: d, onTop: o.onTop, ...(o.size ? { size: o.size } : {}), open: true });
  return true;
}
const AUTOSTART_ARGS = ['--widgets'];
/** Windows et Mac : ce qui se lance avec l'ordinateur. Version portable : son .exe, pas la copie déballée dans un dossier temporaire et effacée en la fermant */
const autostartItem = () => ({ ...(process.env.PORTABLE_EXECUTABLE_FILE ? { path: process.env.PORTABLE_EXECUTABLE_FILE } : {}), args: AUTOSTART_ARGS });
function autostartFile() { return path.join(app.getPath('home'), '.config', 'autostart', 'lcnda-widgets.desktop'); }
function getAutostart() {
  try {
    if (process.platform === 'linux') return fs.existsSync(autostartFile());
    return !!app.getLoginItemSettings(autostartItem()).openAtLogin;
  } catch { return false; }
}
function setAutostart(on) {
  try {
    if (process.platform === 'linux') {
      const f = autostartFile();
      if (!on) { fs.rmSync(f, { force: true }); return true; }
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const args = app.isPackaged ? AUTOSTART_ARGS : [path.resolve(__dirname, '..'), ...AUTOSTART_ARGS];
      fs.writeFileSync(f, desk.linuxAutostartEntry({ exec: process.env.APPIMAGE || process.execPath, args, name: APP_TITLE }));
      return true;
    }
    app.setLoginItemSettings({ openAtLogin: !!on, ...autostartItem() }); // Mac : les arguments sont ignorés (wasOpenedAtLogin, voir boot)
    return true;
  } catch { return false; }
}
/** 🌐 Mon site web : les navigateurs installés ; ouvrir une page DE L'APPLICATION (aperçu en direct) dans l'un d'eux. */
/** 📁 Enquêtes, recherche sans résultat : un dossier de l'ordinateur relié (le chemin seulement, rien n'est copié). */
ipcMain.handle('lcnda:choose-folder', async (event) => {
  if (!fromApp(event)) return { canceled: true };
  const result = await dialog.showOpenDialog(win, { title: mot('Choisir un dossier'), buttonLabel: mot('Choisir'), properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  return { dir: result.filePaths[0], name: path.basename(result.filePaths[0]) };
});
/** 📁 Documents → « Importer un dossier » : la fenêtre système, puis les fichiers un par un (chemins relatifs et jeton seulement ;
 *  aucun lien symbolique suivi, rien lu hors du dossier choisi : electron/import-folder.js). */
const importFolders = new Map();
ipcMain.handle('lcnda:import-folder', async (event, cmd, token, index) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  cmd = String(cmd || '');
  if (cmd === 'choose') {
    const result = await dialog.showOpenDialog(win, { title: mot('Importer un dossier (avec ses sous-dossiers)'), buttonLabel: mot('Importer ce dossier'), properties: ['openDirectory'] });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    try {
      const scan = importFolder.scanFolder(result.filePaths[0]);
      const t = crypto.randomBytes(16).toString('hex');
      importFolders.clear(); // un seul dossier à la fois
      importFolders.set(t, { root: scan.root, files: scan.files.map((f) => f.rel) });
      return { ok: true, token: t, name: path.basename(scan.root), files: scan.files, skipped: scan.skipped };
    } catch (err) { return { ok: false, error: 'Dossier illisible : ' + err.message }; }
  }
  const job = importFolders.get(String(token || ''));
  if (!job) return { ok: false, error: 'Choisis d’abord le dossier.' };
  if (cmd === 'forget') { importFolders.delete(String(token)); return { ok: true }; }
  if (cmd === 'read') {
    const rel = job.files[Number(index)];
    if (typeof rel !== 'string') return { ok: false, error: 'Fichier inconnu.' };
    try { return { ok: true, data: new Uint8Array(importFolder.readInside(job.root, rel)) }; } catch (err) { return { ok: false, error: err.message }; }
  }
  return { ok: false, error: 'Commande inconnue.' };
});
ipcMain.handle('lcnda:open-folder', async (event, dir) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  const d = String(dir || '');
  if (!d || !path.isAbsolute(d)) return { ok: false, error: 'Ce dossier n’existe plus.' };
  let st = null; try { st = fs.statSync(d); } catch { /* absent */ }
  if (!st) return { ok: false, error: 'Ce dossier n’existe plus.' };
  if (!st.isDirectory()) return { ok: false, error: 'Ce n’est pas un dossier.' }; // jamais un fichier ni un programme
  if (!importFolder.isPlainFolderName(d)) return { ok: false, error: 'Ce n’est pas un dossier.' }; // macOS : une application .app est un dossier que openPath lancerait
  const err = await shell.openPath(d);
  return err ? { ok: false, error: err } : { ok: true };
});
// 🎨 Couleurs de l'icône (app-icone-app.js, Réglages → 🎨 Apparence → « Icône de l'app ») : seulement {bg, box, line} en « #rrggbb ».
// Redessinée ici (electron/app-icon.js) : Dock du Mac (app.dock.setIcon), ou chaque fenêtre (BrowserWindow.setIcon) sous Windows et
// Linux ; gardée dans config.json (« appIcon ») pour revenir dès l'ouverture suivante. Les couleurs de départ = l'icône d'origine.
let iconApplier = null;
function icons() {
  if (!iconApplier) iconApplier = appIcon.createIconApplier({ app, BrowserWindow, nativeImage, platform: process.platform,
    defaultIconPath: path.join(__dirname, 'build', 'icon.png'), exists: (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } }, log: appLog });
  return iconApplier;
}
function applyStoredIcon() {
  const c = appIcon.cleanColors(readConfig(paths().configFile).appIcon);
  if (c && !appIcon.isDefault(c)) icons().apply(c);
}
ipcMain.handle('lcnda:app-icon', (event, colors) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  const c = appIcon.cleanColors(colors);
  if (!c) return { ok: false, error: 'Couleurs invalides.' };
  const r = icons().apply(c);
  if (r.ok) {
    const file = paths().configFile, cfg = readConfig(file), had = appIcon.cleanColors(cfg.appIcon);
    if (appIcon.isDefault(c)) { if ('appIcon' in cfg) { delete cfg.appIcon; writeConfig(file, cfg); } }
    else if (!had || ['bg', 'box', 'line'].some((k) => had[k] !== c[k])) writeConfig(file, { ...cfg, appIcon: c });
  }
  return r;
});
// 🔄 Convertir, compresser (app-convertir.js) : FFmpeg déjà installé ? une vidéo en MP4 (arguments fixés dans electron/ffmpeg.js)
ipcMain.handle('lcnda:ffmpeg', async (event, cmd, data, opts) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  if (cmd === 'detect' || cmd === 'again') { const f = await ffmpeg.detect({ again: cmd === 'again' }); return { found: !!f.found, version: f.version || '', h264: !!f.h264 }; } // jamais le chemin
  if (cmd === 'mp4') return ffmpeg.toMp4(data instanceof Uint8Array ? data : new Uint8Array(0), opts && typeof opts === 'object' ? opts : {});
  return { ok: false, error: 'Commande inconnue' };
});
// ♿📄 « Enregistrer en PDF accessible » (fenêtre « Imprimer », app-actions.js) : un PDF BALISÉ par Chromium (electron/pdf-balise.js).
// La page donne le document et le format ; le chemin vient seulement de la fenêtre système « Enregistrer », revérifié (absolu, .pdf).
ipcMain.handle('lcnda:save-pdf', async (event, html, opts) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  const req = pdfBalise.cleanRequest(html, opts);
  if (req.error) return { ok: false, error: req.error };
  const result = await dialog.showSaveDialog(win, { title: req.pdfa ? mot('Enregistrer en PDF/A (archivage)') : mot('Enregistrer en PDF accessible'), buttonLabel: mot('Enregistrer'),
    defaultPath: path.join(app.getPath('documents'), pdfBalise.safeFileName(req.title)), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (result.canceled || !result.filePath) return { canceled: true };
  const file = pdfBalise.pdfTarget(result.filePath);
  if (!file) return { ok: false, error: 'Ce chemin ne convient pas pour un PDF.' };
  try {
    let pdf = await pdfBalise.renderTaggedPdf(req, { BrowserWindow, tmpDir: app.getPath('temp'), baseUrl: server.origin + '/' });
    let verdict = null;
    if (req.pdfa) { // 🗄 repris pour PDF/A-2b (electron/pdfa.js), puis vérifié par l'app (pas par un validateur officiel)
      const PDFLib = require(path.join(APP_ROOT, 'assets', 'vendor', 'pdf-lib', 'pdf-lib.min.js'));
      const { icc } = require(path.join(APP_ROOT, 'assets', 'js', 'heritage-layout-pdfa.js'));
      const lang = (/<html\b[^>]*\slang\s*=\s*["']?([a-zA-Z-]{2,12})/i.exec(req.html) || [])[1] || 'fr';
      pdf = Buffer.from(await pdfaPost.toPdfA(pdf, { PDFLib, icc: icc(), meta: { title: req.title, lang } }));
      verdict = await pdfaPost.check(pdf, { PDFLib });
    }
    fs.writeFileSync(file, pdf);
    return { ok: true, name: path.basename(file), size: pdf.length, ...(verdict ? { pdfa: { ok: verdict.ok, issues: verdict.issues.slice(0, 8).map((i) => i.msg) } } : {}) };
  } catch (err) { appLog((req.pdfa ? 'PDF/A : ' : 'PDF accessible : ') + err.message); return { ok: false, error: 'Le PDF n’a pas pu être fait : ' + err.message }; }
});
ipcMain.handle('lcnda:browsers', (event) => (fromApp(event) ? browsers.listBrowsers() : []));
ipcMain.handle('lcnda:open-in-browser', (event, id, url) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  return browsers.openInBrowser(String(id || ''), String(url || ''), server.origin, (u) => shell.openExternal(u));
});
ipcMain.handle('lcnda:desk-widgets', (event, cmd, kind, opts) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  cmd = String(cmd || ''); kind = String(kind || '');
  if (cmd === 'list') {
    const cfg = deskConfig();
    return { ok: true, platform: process.platform, autostart: getAutostart(), prefs: deskPrefs(), dash: deskDashList(),
      widgets: Object.fromEntries(Object.keys(desk.KINDS).map((k) => [k, { open: deskWins.has(k), onTop: !!(cfg[k] && cfg[k].onTop), label: (cfg[k] && cfg[k].label) || '', date: (cfg[k] && cfg[k].date) || '' }])) };
  }
  if (cmd === 'prefs') {
    const p = desk.cleanPrefs({ ...deskPrefs(), ...(opts && typeof opts === 'object' ? opts : {}) });
    writeConfig(paths().configFile, { ...readConfig(paths().configFile), deskPrefs: p });
    for (const [k, w] of deskWins) { if (w.isDestroyed()) continue; try { w.setOpacity(1 - p.opacity / 100); } catch { /* ignore */ } if (desk.isDashKey(k)) { const c = deskConfig()[k]; if (c && c.dash) openDeskDash(c.dash, {}); } } // le cadre et l'actualisation : la fenêtre est refaite à la même place
    return { ok: true, prefs: p };
  }
  // 🪟 un widget du tableau de bord : kind = son id (dash-open : opts.dash = le widget)
  if (cmd === 'dash-open') { const o = opts && typeof opts === 'object' ? opts : {}; return { ok: openDeskDash(o.dash, desk.cleanDashOptions(o)) }; }
  if (cmd.startsWith('dash-')) {
    const k = desk.dashKey(kind); const c = deskConfig()[k];
    if (!desk.isDashKey(k) || !c) return { ok: false, error: 'Widget inconnu.' };
    if (cmd === 'dash-reopen') return { ok: openDeskDash(c.dash, {}) };
    if (cmd === 'dash-set') { const o = desk.cleanDashOptions({ ...c, ...(opts && typeof opts === 'object' ? opts : {}) }); saveDesk(k, o); const w = deskWins.get(k); if (w && !w.isDestroyed()) { w.setAlwaysOnTop(o.onTop); if (o.size) { const s2 = desk.DASH_SIZES[o.size]; w.setSize(s2.w, s2.h); } } return { ok: true }; }
    if (cmd === 'dash-close') { const w = deskWins.get(k); if (w && !w.isDestroyed()) w.close(); saveDesk(k, { open: false }); return { ok: true }; }
    if (cmd === 'dash-forget') { const w = deskWins.get(k); if (w && !w.isDestroyed()) { w.deskReplaced = true; w.destroy(); } deskWins.delete(k); const p = paths(); const cf = readConfig(p.configFile); const all = { ...(cf.deskWidgets || {}) }; const was = all[k]; delete all[k]; writeConfig(p.configFile, { ...cf, deskWidgets: all }); return { ok: true, was: was ? { dash: was.dash, onTop: !!was.onTop, size: was.size || '' } : null }; }
    return { ok: false, error: 'Commande inconnue.' };
  }
  if (cmd === 'autostart') { const on = !!(opts && opts.on === true); const ok = setAutostart(on); if (ok) writeConfig(paths().configFile, { ...readConfig(paths().configFile), deskAutostart: on }); return ok ? { ok: true } : { ok: false, error: 'Le démarrage avec l’ordinateur n’a pas pu être réglé.' }; }
  if (!Object.prototype.hasOwnProperty.call(desk.KINDS, kind)) return { ok: false, error: 'Widget inconnu.' };
  if (cmd === 'open') return { ok: openDeskWidget(kind, opts && typeof opts === 'object' ? opts : {}) };
  if (cmd === 'set') { saveDesk(kind, desk.cleanOptions(kind, { ...(deskConfig()[kind] || {}), ...(opts && typeof opts === 'object' ? opts : {}) })); return { ok: true }; }
  if (cmd === 'close') { const w = deskWins.get(kind); if (w && !w.isDestroyed()) w.close(); saveDesk(kind, { open: false }); return { ok: true }; }
  return { ok: false, error: 'Commande inconnue.' };
});

/**
 * Import d'un fichier choisi dans la fenêtre système (écran de démarrage). Un paquet MacFamilyTree (.mftpkg) est
 * un dossier : la page web ne peut pas l'envoyer (« Failed to fetch »). Le processus principal garde le chemin
 * choisi et ne donne à la page qu'un jeton à usage unique ; PHP lit ensuite le fichier sur place.
 */
const chosenFiles = new Map();
function fromApp(event) {
  return Boolean(server && win && event.sender === win.webContents && sameOrigin(event.senderFrame?.url || '', server.origin));
}
/** Raccourcis envoyés par une fenêtre de l'application (principale ou détachée) : seulement des noms et des touches. */
ipcMain.on('lcnda:set-shortcuts', (event, items) => {
  const fromWindow = server && BrowserWindow.getAllWindows().some((w) => w.webContents === event.sender) && sameOrigin(event.senderFrame?.url || '', server.origin);
  if (!fromWindow || !items || typeof items !== 'object') return;
  const clean = {};
  for (const [id, item] of Object.entries(items).slice(0, 100)) {
    if (!/^[a-z0-9_]{1,40}$/.test(id) || !item || typeof item !== 'object') continue;
    clean[id] = { combo: typeof item.combo === 'string' ? item.combo.slice(0, 40) : '', label: typeof item.label === 'string' ? item.label.slice(0, 60) : '', register: item.register === true };
  }
  shortcutItems = clean;
  buildMenu();
});
/** 🗣 Les textes des menus et des petites fenêtres du système, traduits par la page (assets/js/app-mots-systeme.js) et gardés pour le prochain lancement. */
ipcMain.handle('lcnda:words', (event) => (fromApp(event) ? MOTS : []));
ipcMain.on('lcnda:set-words', (event, recus, langue) => {
  if (!fromApp(event) || !menuPaths) return;
  const mots = regle(recus);
  const config = readConfig(menuPaths.configFile);
  const code = /^[a-z]{2}$/.test(String(langue || '')) ? langue : config.langue; // pour l'écran de démarrage du prochain lancement
  if (code !== config.langue || JSON.stringify(config.mots || {}) !== JSON.stringify(mots)) writeConfig(menuPaths.configFile, { ...config, mots, langue: code });
  buildMenu();
});
ipcMain.handle('lcnda:choose-import-file', async (event) => {
  if (!fromApp(event)) return { canceled: true };
  const result = await dialog.showOpenDialog(win, {
    title: mot('Importer une généalogie'),
    buttonLabel: mot('Importer'),
    // Sur Mac, un fichier Hérédis (.hmw) est un dossier : on autorise aussi le choix d'un dossier.
    properties: process.platform === 'darwin' ? ['openFile', 'openDirectory'] : ['openFile'],
    filters: [
      { name: 'Généalogies (GEDCOM, Gramps, Hérédis, MacFamilyTree, sauvegarde LCNDA)', extensions: ['ged', 'gedcom', 'gramps', 'gpkg', 'hmw', 'heredis', 'mftpkg', 'zip', 'gdz', 'db', 'sqlite'] },
      { name: mot('Tous les fichiers'), extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const token = crypto.randomBytes(16).toString('hex');
  chosenFiles.clear();
  chosenFiles.set(token, result.filePaths[0]);
  return { token, name: path.basename(result.filePaths[0]) };
});
ipcMain.handle('lcnda:import-chosen-file', async (event, token, password) => {
  if (!fromApp(event)) return { status: 403, data: { error: 'Refusé' } };
  const filePath = chosenFiles.get(token);
  if (!filePath) return { status: 400, data: { error: 'Choisis d’abord un fichier.' } };
  try {
    const result = await server.importLocalFile(filePath, typeof password === 'string' ? password : '');
    // Sauvegarde protégée : on garde le fichier choisi le temps que la page demande le mot de passe
    if (!(result.status === 401 && result.data?.password_required)) chosenFiles.delete(token);
    return result;
  } catch (err) {
    chosenFiles.delete(token);
    return { status: 500, data: { error: 'Import impossible : ' + err.message } };
  }
});

/**
 * Pays des battues téléchargés à la demande : la page donne seulement un code pays ; l'adresse et l'empreinte sha256 viennent
 * du catalogue livré avec l'application ; le fichier n'est rangé (DATA_DIR/reference) que si l'empreinte est la bonne.
 */
const downloads = new Map();
ipcMain.handle('lcnda:download-reference', async (event, country) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  const cc = String(country || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return { ok: false, error: 'Pays inconnu.' };
  if (downloads.has(cc)) return downloads.get(cc);
  const job = (async () => {
    let catalogue;
    try { catalogue = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'data', 'reference', 'catalogue.json'), 'utf8')); }
    catch { return { ok: false, error: 'Catalogue des pays absent.' }; }
    const entry = catalogue.countries?.[cc];
    if (!entry || !/^geo-[a-z]{2}\.sqlite\.gz$/.test(entry.file || '') || !/^[0-9a-f]{64}$/.test(entry.sha256 || '')) return { ok: false, error: 'Pays inconnu du catalogue.' };
    const dir = path.join(paths().dataDir, 'reference');
    const target = path.join(dir, entry.file);
    if (fs.existsSync(target) || fs.existsSync(path.join(APP_ROOT, 'data', 'reference', entry.file))) return { ok: true, already: true };
    const base = process.env.LCNDA_REFERENCE_BASE_URL || catalogue.base_url || '';
    const partial = `${target}.${crypto.randomBytes(4).toString('hex')}.part`;
    try {
      fs.mkdirSync(dir, { recursive: true });
      const response = await fetch(base.replace(/\/+$/, '') + '/' + entry.file, { redirect: 'follow' });
      if (!response.ok) throw new Error(`le serveur répond ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (crypto.createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error('fichier abîmé (empreinte différente), rien n’a été installé');
      fs.writeFileSync(partial, bytes);
      fs.renameSync(partial, target);
      return { ok: true, size: bytes.length };
    } catch (err) {
      try { fs.unlinkSync(partial); } catch { /* rien à effacer */ }
      return { ok: false, error: 'Téléchargement impossible : ' + err.message + '. Vérifie la connexion à internet.' };
    } finally {
      downloads.delete(cc);
    }
  })();
  downloads.set(cc, job);
  return job;
});

/**
 * 🔄 Mises à jour (Réglages → « 🔄 Mises à jour », menu Aide) : la page demande seulement « regarde », « télécharge »,
 * « ouvre » ; l'adresse (GitHub, dépôt de l'app), le fichier choisi et le dossier (Téléchargements) sont décidés ici.
 * Rien n'est envoyé à GitHub à part la requête elle-même ; l'installateur n'est jamais lancé tout seul.
 */
const UPDATE_TEST = !app.isPackaged && process.env.LCNDA_UPDATE_API ? process.env.LCNDA_UPDATE_API : ''; // essais seulement
const updateUrls = () => (UPDATE_TEST ? { apiUrl: UPDATE_TEST, downloadPrefix: new URL('/download/', UPDATE_TEST).href, pagePrefix: new URL('/page/', UPDATE_TEST).href } : {});
const updateFetch = (url, opts) => (typeof net.fetch === 'function' ? net.fetch(url, opts) : fetch(url, opts));
// 💾 version portable sur une clé : la nouvelle version est posée À CÔTÉ du .exe (sur la clé), sinon dans Téléchargements
const updateDir = () => (PORTABLE_DIR && process.env.PORTABLE_EXECUTABLE_DIR && canWriteDir(process.env.PORTABLE_EXECUTABLE_DIR) ? process.env.PORTABLE_EXECUTABLE_DIR : app.getPath('downloads'));
const updateSys = () => ({ platform: process.platform, arch: app.runningUnderARM64Translation ? 'arm64' : process.arch, format: updates.currentFormat() });
const updatePrefs = () => updates.cleanPrefs(readConfig(paths().configFile).updates);
function saveUpdatePrefs(p) { const f = paths().configFile; const cfg = readConfig(f); cfg.updates = updates.cleanPrefs(p); writeConfig(f, cfg); }
const updateState = { job: null, ctrl: null, file: '' };
ipcMain.handle('lcnda:updates', async (event, cmd, arg) => {
  if (!fromApp(event)) return { ok: false, error: 'Refusé' };
  const a = arg && typeof arg === 'object' ? arg : {};
  const prefs = updatePrefs();
  const pub = (p) => ({ auto: p.auto, skip: p.skip, laterUntil: p.laterUntil, lastCheck: p.lastCheck });
  if (cmd === 'info') {
    return { ok: true, version: app.getVersion(), ...updateSys(), prefs: pub(prefs), downloading: !!updateState.job, file: updateState.file ? path.basename(updateState.file) : '' };
  }
  if (cmd === 'check') {
    const r = await updates.check({ fetchImpl: updateFetch, current: app.getVersion(), prefs, force: a.force === true, sys: updateSys(), ...updateUrls() });
    saveUpdatePrefs(r.prefs);
    return { ...r.info, fromCache: r.fromCache, notify: updates.shouldNotify(r.info, r.prefs), prefs: pub(r.prefs) };
  }
  if (cmd === 'prefs') {
    const next = { ...prefs };
    if (typeof a.auto === 'boolean') next.auto = a.auto;
    if (typeof a.skip === 'string') next.skip = updates.parseVersion(a.skip) ? a.skip.replace(/^v/, '') : '';
    if (a.later === true) next.laterUntil = Date.now() + updates.DAY;
    if (a.later === false) next.laterUntil = 0;
    saveUpdatePrefs(next);
    return { ok: true, prefs: pub(updates.cleanPrefs(next)) };
  }
  if (cmd === 'download') {
    if (updateState.job) return updateState.job;
    const sender = event.sender;
    updateState.ctrl = new AbortController();
    updateState.job = (async () => {
      const r = await updates.download({ fetchImpl: updateFetch, release: prefs.release, sys: updateSys(), dir: updateDir(), signal: updateState.ctrl.signal,
        downloadPrefix: updateUrls().downloadPrefix,
        onProgress: (received, total) => { try { if (!sender.isDestroyed()) sender.send('lcnda:update-progress', { received, total }); } catch { /* fenêtre fermée */ } } });
      if (r.ok) {
        updateState.file = r.file;
        if (/\.AppImage$/.test(r.file)) { try { fs.chmodSync(r.file, 0o755); } catch { /* rien */ } }
        return { ok: true, name: r.name, size: r.size, sha256: r.sha256 };
      }
      return r;
    })().catch((err) => ({ ok: false, error: 'Téléchargement impossible : ' + err.message })).finally(() => { updateState.job = null; updateState.ctrl = null; });
    return updateState.job;
  }
  if (cmd === 'cancel') { try { updateState.ctrl?.abort(); } catch { /* rien */ } return { ok: true }; }
  if (cmd === 'open' || cmd === 'show') {
    const f = updateState.file;
    if (!f || !fs.existsSync(f)) return { ok: false, error: 'Le fichier téléchargé n’est plus là.' };
    if (cmd === 'show' || /\.AppImage$/.test(f)) { shell.showItemInFolder(f); return { ok: true, shown: true }; }
    const err = await shell.openPath(f);
    return err ? { ok: false, error: err } : { ok: true };
  }
  if (cmd === 'page') {
    const page = prefs.release?.page;
    const prefix = updateUrls().pagePrefix || updates.PAGE_PREFIX;
    if (!updates.okPage(page, prefix)) return { ok: false, error: 'Recherche d’abord la mise à jour.' };
    await shell.openExternal(page);
    return { ok: true };
  }
  return { ok: false, error: 'Commande inconnue' };
});

/** Même origine que le serveur de l'application (pas « http://127.0.0.1:port@autre-site/ », qui commence pareil). */
function sameOrigin(url, origin) {
  try { return new URL(String(url)).origin === new URL(origin).origin; } catch { return false; }
}
const LOADING_URL = require('url').pathToFileURL(path.join(__dirname, 'loading.html')).href;

/**
 * Fenêtre « à côté » pour consulter un site (Geneanet, Filae… depuis une fiche en ligne) : une page web ordinaire,
 * isolée (pas de pont vers l'application, session à part), où l'on peut naviguer. Une seule, réutilisée.
 */
const sideWindows = new WeakSet();
const SIDE_FRAME = 'lcnda-side';
let sideWindow = null;

/** Ouvre (ou réutilise) la fenêtre « à côté ». Créée par l'application : sans lien vers elle (pas d'opener), session à part. */
function openSideWindow(url) {
  if (sideWindow && !sideWindow.isDestroyed()) { sideWindow.webContents.loadURL(url); sideWindow.show(); sideWindow.focus(); return; }
  sideWindow = new BrowserWindow({ width: 1100, height: 900, autoHideMenuBar: true, title: mot('Recherche'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:lcnda-web' } });
  sideWindows.add(sideWindow.webContents);
  sideWindow.on('closed', () => { sideWindow = null; });
  sideWindow.loadURL(url);
}

/** La fenêtre ne peut afficher que l'application ; tout lien externe s'ouvre dans le navigateur. */
function lockNavigation(webContents, origin) {
  const external = (url) => { if (/^https?:/i.test(url) || /^mailto:/i.test(url)) shell.openExternal(url); }; // ✉️ mailto : tous les courriels de l'app (services d'archives, courriers, cousinade…), avec ou sans objet
  const sideSafe = (url) => /^https?:/i.test(url) && !sameOrigin(url, origin);
  webContents.setWindowOpenHandler(({ url, frameName }) => {
    // dans la fenêtre « à côté » : un lien « nouvel onglet » s'ouvre dans cette même fenêtre (jamais l'app, jamais d'onglets en rafale)
    if (sideWindows.has(webContents)) { if (sideSafe(url)) webContents.loadURL(url); return { action: 'deny' }; }
    if (frameName === SIDE_FRAME && sideSafe(url)) { openSideWindow(url); return { action: 'deny' }; }
    // Deuxième écran détaché (« Fenêtre ↗ » du panneau À côté) : vraie fenêtre de l'application, même pont et même sécurité
    // 🌐 « ↗ Aperçu » de Mon site web : une page isolée (CSP sandbox, origine opaque), SANS le pont de l'application
    if (desk.isSitePreviewUrl(url, origin)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1280, height: 860, autoHideMenuBar: true, title: 'Aperçu du site — Échap pour fermer', fullscreenable: false,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, preload: undefined } } };
    }
    if (desk.isWidgetUrl(url, origin) || desk.isDashUrl(url, origin)) return { action: 'deny' }; // un widget s'ouvre seulement par le menu de l'application
    if (sameOrigin(url, origin)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1280, height: 860, minWidth: 700, minHeight: 500, backgroundColor: '#fbfbfb',
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, preload: path.join(__dirname, 'preload.js') } } };
    }
    // Fenêtre vide que la page remplit elle-même pour une impression (graphique, feuille de mission aux archives,
    // bordereau de copies) : autorisée, isolée et sans accès au pont de l'application. Avant : bloquée (null).
    if (url === 'about:blank' || url === '') {
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: undefined } } };
    }
    external(url);
    return { action: 'deny' };
  });
  // fenêtre « à côté » : redirections et cadres aussi, pour qu'elle ne charge jamais l'application ni autre chose que le web
  const sideGuard = (event, url) => { if (sideWindows.has(webContents) && !sideSafe(url)) event.preventDefault(); };
  webContents.on('will-redirect', sideGuard);
  webContents.on('will-frame-navigate', (event) => { if (sideWindows.has(webContents) && !sideSafe(event.url)) event.preventDefault(); });
  watchSitePreview(webContents, origin);
  // Une saisie pas encore enregistrée retient la page (assets/js/app.js, « beforeunload ») : un navigateur demande alors s'il faut
  // partir ; Electron ne dit rien et ne fait rien. La question est posée ici (fermer, quitter, recharger).
  webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(BrowserWindow.fromWebContents(webContents), { type: 'question', title: APP_TITLE, message: mot('Partir sans enregistrer ?'),
      detail: mot('Ce que tu as tapé dans cette page n’est pas encore enregistré.'), buttons: [mot('Rester'), mot('Partir sans enregistrer')], defaultId: 0, cancelId: 0, noLink: true });
    if (choice === 1) event.preventDefault(); // partir quand même
  });
  webContents.on('will-navigate', (event, url) => {
    if (sideWindows.has(webContents)) { if (!sideSafe(url)) event.preventDefault(); return; } // le site consulté navigue librement, sans jamais charger l'application
    if (sameOrigin(url, origin) || url.split('#')[0] === LOADING_URL) return;
    event.preventDefault();
    external(url);
  });
}

/** 🌐 la fenêtre « ↗ Aperçu » de Mon site web : rattachée à la fenêtre de l'app, jamais en plein écran, et Échap / ⌘W / Ctrl+W la ferme */
function watchSitePreview(webContents, origin) {
  webContents.on('did-create-window', (child, { url }) => {
    if (!desk.isSitePreviewUrl(url, origin)) return;
    try { child.setFullScreenable(false); } catch (_) { /* pas sur tous les systèmes */ }
    // l'aperçu reste sur le site prévisualisé : jamais une autre page de l'application (même origine, mais sans le pont ni le bac à sable du site)
    const keep = (event, to) => { if (!desk.isSitePreviewUrl(to, origin)) event.preventDefault(); };
    child.webContents.on('will-navigate', keep);
    child.webContents.on('will-redirect', keep);
    child.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const k = String(input.key || '').toLowerCase();
      if (k === 'escape' || ((input.control || input.meta) && k === 'w')) { event.preventDefault(); child.close(); }
    });
  });
}

/** Le composant Microsoft livré avec l'application (installateur Windows) : resources/vc_redist.x64.exe */
function vcRedistFile() {
  const f = app.isPackaged ? path.join(process.resourcesPath, 'vc_redist.x64.exe') : '';
  return f && fs.existsSync(f) ? f : '';
}

async function boot() {
  const p = paths();
  const t0 = Date.now();
  const lap = {}; // chronomètre du lancement, écrit dans le journal
  langueDepart(readConfig(p.configFile).langue || app.getLocale()); // l'écran de démarrage et la boîte d'erreur, avant que la page n'existe
  buildMenu(p);
  // 🔤 avant la première fenêtre : l'adresse des dictionnaires est locale (jamais les serveurs de Google) ; la langue suit plus bas
  try { spell.setupSession(app, session.defaultSession, '', appLog); } catch (err) { appLog('correcteur : ' + err.message); }
  createWindow();
  // 🎨 les couleurs choisies pour l'icône : tout de suite (Dock, fenêtre), avant même que la page soit là ; chaque nouvelle fenêtre suit
  app.on('browser-window-created', (_event, w) => icons().applyTo(w));
  try { applyStoredIcon(); } catch (err) { appLog(`icône de l'app : ${err.message}`); }
  appLog(`lancement de LCNDA ${app.getVersion()} (${process.platform}-${process.arch}${app.runningUnderARM64Translation ? ', Rosetta' : ''}, Electron ${process.versions.electron}${app.isPackaged ? '' : ', développement'}) ; données : ${p.dataDir}`);

  const phpPath = findPhp(BUNDLED_PHP);
  if (!phpPath) {
    return fatal('PHP est introuvable',
      (app.isPackaged
        ? 'Un fichier de l’application manque (PHP, livré avec elle) : il a peut-être été mis en quarantaine par l’antivirus.\n\n'
          + 'Rends-le depuis la quarantaine de l’antivirus, ou réinstalle l’application, puis relance.\n\nFichier attendu : ' + BUNDLED_PHP[0]
        : 'L’application a besoin de PHP.\n\nEn développement : npm run fetch:php\nOu indique son chemin avec la variable GENEALOGY_PHP.'));
  }
  // Premier lancement : l'antivirus (Windows Defender…) ou macOS examine le PHP livré, parfois une minute : on le dit.
  const slowCheck = setTimeout(() => setLoadingStatus('Premier lancement : l’ordinateur vérifie les fichiers de l’application (antivirus, macOS). Cela peut prendre une minute…'), 6000);
  const testTimeouts = !app.isPackaged && process.env.LCNDA_TEST_PHP_TIMEOUTS ? process.env.LCNDA_TEST_PHP_TIMEOUTS.split(',').map(Number).filter((n) => n > 0) : null;
  let check;
  try { check = await checkPhpAsync(phpPath, testTimeouts ? { timeouts: testTimeouts } : {}); } finally { clearTimeout(slowCheck); }
  lap.php = Date.now() - t0;
  if (!check.ok && check.slow) {
    // PHP n'a pas répondu à temps : ce n'est pas un PHP « qui ne convient pas » (antivirus ou macOS qui l'examine)
    return fatal('Démarrage trop lent', check.error);
  }
  if (!check.ok) {
    const vc = check.vcRuntime && vcRedistFile();
    return fatal('PHP incomplet',
      check.error ? check.error
        : `Le PHP trouvé (${phpPath}) ne convient pas : extensions manquantes : ${check.missing.join(', ')}.`
          + (app.isPackaged ? '\n\nRéinstalle l’application.' : '\n\nEn développement : npm run fetch:php'),
      vc ? { cle: 'composant Microsoft', action: { label: 'Installer le composant Microsoft', run: () => shell.openPath(vc) } } : {});
  }
  if (check.forgets) appLog(`SQLite ${check.sqlite} (${phpPath}) oublie des lignes dans certaines recherches`);
  setLoadingStatus('Démarrage en cours…');

  const config = readConfig(p.configFile);
  const testReady = !app.isPackaged ? Number(process.env.LCNDA_TEST_READY_MS) || 0 : 0;
  server = new PhpServer({
    phpPath, appRoot: APP_ROOT, dataDir: p.dataDir, mediaDir: p.mediaDir, sessionDir: p.sessionDir,
    keyringKey: keyringKey({ userData: p.userData, safeStorage: require('electron').safeStorage }), // 🔑 Mes clés : la clé locale qui chiffre les clés personnelles, gardée par le trousseau du système (lib/mes_cles.php)
    logFile: p.logFile, preferredPort: cleanPort(config.port), packaged: app.isPackaged,
    pidFile: path.join(p.userData, 'php-en-cours.json'), // PHP restés d'un lancement interrompu (plantage, coupure) : arrêtés au suivant
    cacheAssets: app.isPackaged || process.env.CARNET_CACHE_ASSETS === '1', // fichiers versionnés (?v=) gardés par la fenêtre
    ...(testReady ? { readyTimeoutMs: testReady } : {}),
    workers: Number(process.env.CARNET_PHP_WORKERS) || 0,
    // Plusieurs PHP derrière un relais (php -S ne traite qu'une requête à la fois) : l'interface reste réactive
    // pendant une sauvegarde ou un export, et une page s'ouvre plus vite (mesuré : 994 → 659 ms).
    // CARNET_PHP_POOL=1 pour revenir à un seul PHP.
    pool: Number(process.env.CARNET_PHP_POOL) || 4,
  });
  server.on('error', (err) => fatal('PHP ne démarre pas', explainSpawnError(err, phpPath)));
  server.on('fatal', (err) => fatal('Le serveur de l’application s’est arrêté', err.message + '\n\nRelance l’application.'));

  try {
    await server.start();
  } catch (err) {
    if (err.code === 'LCNDA_DIR') return fatal('Dossier des données inutilisable', err.message);
    if (err.code === 'ETIMEDOUT') return fatal('Démarrage trop lent', err.message);
    return fatal('Démarrage impossible', err.message);
  }
  lap.server = Date.now() - t0;
  // Le même port d'un lancement à l'autre = la même « origine » web : le navigateur intégré conserve ainsi
  // les préférences d'affichage que l'interface range dans son localStorage.
  if (config.port !== server.port) writeConfig(p.configFile, { ...config, port: server.port });
  if (!selfTestFile) {
    // 🖧 la porte du wifi : rien n'écoute sur le réseau tant qu'on ne l'ouvre pas. Une panne ici (fichier illisible…) ne doit
    // pas empêcher d'ouvrir la généalogie : la porte reste simplement indisponible.
    try { setupLan(p); } catch (err) { gate = null; appLog('porte du wifi indisponible : ' + err.message); }
  }

  // Chaque requête de la fenêtre porte le secret ; router.php refuse tout le reste.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [server.origin + '/*'] }, (details, callback) => {
    // 🪟 un widget du tableau de bord posé sur le bureau est en lecture seule : rien qui écrit ne part de sa fenêtre
    if (deskReadOnly.has(details.webContentsId) && !['GET', 'HEAD'].includes(String(details.method || '').toUpperCase())) return callback({ cancel: true });
    details.requestHeaders[SECRET_HEADER] = server.secret;
    callback({ requestHeaders: details.requestHeaders });
  });
  // Nouvelle version de l'app : les fichiers gardés par la fenêtre (cache) sont oubliés, au cas où un fichier aurait changé
  // sans changer de numéro (?v=). Une fois par version, pendant que PHP prépare la base.
  // En développement (git pull + npm start), la version ne bouge pas : on suit index.php, qui change à chaque nouveau ?v=.
  let devStamp = '';
  if (!app.isPackaged) { try { const st = fs.statSync(path.join(APP_ROOT, 'index.php')); devStamp = `-${st.size}-${Math.floor(st.mtimeMs)}`; } catch { devStamp = '-?'; } }
  const cacheKey = app.getVersion() + (app.isPackaged ? '' : '-dev' + devStamp);
  const cacheCleared = config.cacheVersion === cacheKey ? Promise.resolve()
    : session.defaultSession.clearCache().catch(() => {}).then(() => writeConfig(p.configFile, { ...readConfig(p.configFile), cacheVersion: cacheKey }));
  // Permissions : l'application n'obtient que ce dont elle se sert (micro et caméra pour enregistrer et dicter,
  // notifications, presse-papiers pour coller une image, plein écran, souris capturée pendant la visite de la maison,
  // liste des polices de l'ordinateur pour la fenêtre « Toutes les polices » : 'local-fonts', API queryLocalFonts),
  // et seulement pour ses propres pages. Les sites ouverts dans la fenêtre « à côté » n'obtiennent rien.
  const APP_PERMISSIONS = new Set(['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock', 'local-fonts']);
  const appAsks = (wc, permission, url) => APP_PERMISSIONS.has(permission) && sameOrigin(url || wc?.getURL?.() || '', server.origin);
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(appAsks(wc, permission, details?.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => appAsks(wc, permission, requestingOrigin));
  const webSession = session.fromPartition('persist:lcnda-web');
  webSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  webSession.setPermissionCheckHandler(() => false);
  session.defaultSession.on('will-download', (event, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
    // 🔎 l'enregistrement s'arrête en route (clé retirée, disque plein) : la page le dit, sinon le fichier incomplet a l'air bon.
    // Chromium réessaie d'abord tout seul : on attend qu'il ait renoncé, puis ce qui a été écrit est retiré.
    const name = item.getFilename(); let told = false;
    const cut = () => {
      try { if (told || item.getState() !== 'interrupted') return; } catch { return; } // fini entre-temps
      told = true; appLog('enregistrement coupé en route'); sendToPage('download-cut:' + name);
      try { item.cancel(); } catch { /* déjà parti */ }
    };
    item.on('updated', (_event, state) => { if (state === 'interrupted') setTimeout(cut, 3000); });
    item.once('done', (_event, state) => { if (state === 'interrupted') cut(); });
  });
  app.on('web-contents-created', (_event, contents) => {
    lockNavigation(contents, server.origin);
    spell.bind(Menu, contents); // 🔤 un menu seulement sur un mot souligné (une fois par fenêtre)
  });
  if (win) lockNavigation(win.webContents, server.origin);

  // Mise à jour éventuelle de la structure de la base, avant d'afficher l'interface.
  const slow = setTimeout(() => setLoadingStatus('Préparation de la base de données… Après une mise à jour de l’application, une copie de sécurité est faite d’abord : cela peut prendre une minute. Ne ferme pas l’application.'), 1500);
  const verySlow = setTimeout(() => setLoadingStatus('La base de données met du temps à s’ouvrir : une mise à jour est en cours, ou elle est occupée par un autre programme (synchronisation OneDrive, Dropbox, iCloud…). Ne ferme pas l’application.'), 25000);
  let prepared;
  try {
    // la langue choisie dans l'app (cookie lcnda_lang, assets/js/app-i18n.js) : le message « base occupée » arrive traduit
    let lang = '';
    try { lang = ((await session.defaultSession.cookies.get({ name: 'lcnda_lang' }))[0] || {}).value || ''; } catch { /* pas de cookie : français */ }
    // 🔤 correcteur : dictionnaires rangés dans l'app, adresse de téléchargement locale (jamais les serveurs de Google), langue de l'app
    try { spell.setup(app, [session.defaultSession, session.fromPartition('persist:lcnda-web')], lang, appLog); } catch (err) { appLog('correcteur : ' + err.message); }
    preparing = server.prepareDatabase({ lang });
    prepared = await preparing;
  } catch (err) {
    prepared = { ok: false, error: err.message };
  } finally {
    clearTimeout(slow); clearTimeout(verySlow);
    preparing = null;
  }
  if (!prepared.ok && prepared.busy) {
    // base tenue par un autre programme (lib/bootstrap.php, db()) : message traduit par PHP, en 5 s environ
    return fatal('La base de données n’a pas pu être ouverte', prepared.error + (prepared.detail ? `\n\n(${prepared.detail})` : ''),
      { action: { label: 'Ouvrir le dossier des données', run: () => shell.openPath(p.dataDir) } });
  }
  // ⛔ base abîmée mais une bonne copie existe : la fenêtre s'ouvre et la propose (assets/js/heritage-sauvegarde.js) ; sinon le message
  const rescue = !prepared.ok && await server.rescueAvailable();
  if (rescue) appLog('base abîmée : la dernière bonne copie est proposée dans la fenêtre');
  if (!prepared.ok && !rescue) {
    return fatal('La base de données n’a pas pu être ouverte', explainDbError(prepared.error, prepared.detail)
      + '\n\nSi une mise à jour de la base a échoué, une copie de sécurité faite juste avant est dans le dossier backups des données.',
      { action: { label: 'Ouvrir le dossier des données', run: () => shell.openPath(p.dataDir) } });
  }
  lap.base = Date.now() - t0;
  await cacheCleared;

  if (win && !win.isDestroyed()) {
    const url = server.origin + (selfTestFile && process.env.CARNET_SELFTEST_PATH ? process.env.CARNET_SELFTEST_PATH : '/');
    for (let attempt = 1; ; attempt++) {
      try { await win.loadURL(url); break; } catch (err) {
        if (!win || win.isDestroyed() || quitting) return;
        // ERR_ABORTED (-3) : la page a elle-même changé d'adresse pendant son chargement ; elle est bien là
        if (err.code === 'ERR_ABORTED' || err.errno === -3) break;
        appLog(`la page ne s'est pas chargée (${err.code || err.message}), essai ${attempt}`);
        if (attempt >= 2) return fatal('L’interface ne s’affiche pas', 'La page de l’application ne s’est pas chargée (' + (err.code || err.message) + ').\n\nRelance l’application.');
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    lap.page = Date.now() - t0;
    if (selfTestFile) await selfTest(selfTestFile);
  }
  booted = true;
  appLog(`lancement : PHP vérifié en ${lap.php} ms, ${server.poolSize} PHP prêts à ${lap.server} ms, base prête à ${lap.base} ms, page chargée à ${lap.page ?? '—'} ms`
    + ` (${Math.round(process.uptime() * 1000)} ms depuis l'ouverture du programme)${prepared.noDatabase ? ' ; pas encore de généalogie' : ''}`);
  if (quitting) return; // fermée pendant la préparation de la base : plus aucune fenêtre ne s'ouvre pendant que l'app se range
  // 🔎 lancée avec le PHP de l'ordinateur (npm start) et un SQLite qui oublie des lignes : on le dit, sans rien bloquer
  if (check.forgets && !selfTestFile) {
    dialog.showMessageBox({ type: 'warning', title: APP_TITLE, buttons: ['J’ai compris'], noLink: true,
      message: 'Des recherches peuvent oublier des personnes',
      detail: `Le PHP de cet ordinateur (${phpPath}) contient SQLite ${check.sqlite}, une version qui a un défaut connu : des recherches et des listes peuvent oublier des fiches qui existent pourtant.\n\n`
        + 'Mets PHP et SQLite à jour (il faut SQLite 3.53.1 ou plus récent), ou prends l’application installable : elle a son propre PHP, vérifié.' }).catch(() => {});
  }
  // 🪟 les widgets laissés sur le bureau la dernière fois ; Mac : ouvert au démarrage de la session = les widgets seulement
  if (!selfTestFile && !prepared.noDatabase) {
    try { if (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin && readConfig(p.configFile).deskAutostart) startHidden = true; } catch { /* ignore */ }
    let opened = 0;
    for (const [kind, c] of Object.entries(deskConfig())) { try { if (c && c.open && (desk.KINDS[kind] ? openDeskWidget(kind, c) : desk.isDashKey(kind) && openDeskDash(c.dash, {}))) opened++; } catch (err) { appLog(`widget ${kind} : ${err.message}`); } }
    if (startHidden && !opened) showMain(); // rien à montrer : la grande fenêtre
  } else if (startHidden) showMain();
  if (!selfTestFile && !prepared.noDatabase) {
    setTimeout(() => checkReminders().catch((err) => appLog('rappels : ' + err.message)), 8000);
    reminderTimer = setInterval(() => checkReminders().catch((err) => appLog('rappels : ' + err.message)), 15 * 60 * 1000);
  }
  if (!selfTestFile) {
    // 🌍 villes du monde : décompressées et indexées une fois (~20 s), dans un PHP à part et en priorité basse, l'interface
    // déjà affichée (avant : pendant « Démarrage en cours… »)
    setTimeout(() => { if (server && !quitting) server.prepareWorldInBackground(); }, 3000);
    ensureWorldPlaces(p, phpPath);
  }
}

/** Les erreurs de SQLite les plus courantes à l'ouverture, dites simplement (le message d'origine reste à la suite). */
function explainDbError(message, detail = '') {
  const m = String(detail || message || '');
  const tip = /database is locked|database table is locked|SQLITE_BUSY/i.test(m)
    ? 'La base est occupée par un autre programme : une autre copie de l’application, ou un outil de synchronisation (OneDrive, Dropbox, iCloud…) qui la recopie. Ferme-le, attends un peu, puis relance.'
    : /readonly|read-only|lecture seule/i.test(m)
      ? 'Le fichier de la base est en lecture seule : vérifie les droits du dossier des données (ou qu’il n’est pas sur un disque protégé en écriture).'
      : /disk I\/O error|unable to open database|SQLITE_CANTOPEN|SQLITE_IOERR/i.test(m)
        ? 'Le fichier de la base ne peut pas être lu ou écrit : disque plein ou débranché, droits du dossier, ou dossier synchronisé (OneDrive…) qui le bloque.'
        : /malformed|not a database|SQLITE_CORRUPT|SQLITE_NOTADB/i.test(m)
          ? 'Le fichier de la base est abîmé. Tes copies de sauvegarde sont dans le dossier backups des données : mets de côté le fichier abîmé (renomme-le), relance l’application, puis importe une copie depuis l’écran d’accueil.'
          : /disk is full|SQLITE_FULL|No space left/i.test(m) ? 'Le disque est plein : libère de la place, puis relance l’application.' : '';
  return tip ? `${tip}\n\n(${m})` : String(message || '') + (detail && detail !== message ? `\n\n(${detail})` : '');
}

/** Message compréhensible quand le programme PHP ne peut même pas être lancé (antivirus, droits, fichier disparu). */
function explainSpawnError(err, phpPath) {
  const code = err && err.code;
  if (code === 'ENOENT') return `Le programme PHP de l’application a disparu (${phpPath}) : l’antivirus l’a peut-être mis en quarantaine.\n\nRends-le depuis la quarantaine de l’antivirus, ou réinstalle l’application.`;
  if (code === 'EACCES' || code === 'EPERM') return `L’ordinateur refuse de lancer le programme PHP de l’application (${phpPath}) : droits d’exécution, antivirus, ou dossier qui interdit les programmes.\n\nRéinstalle l’application dans le dossier proposé, ou autorise-la dans l’antivirus.`;
  return 'PHP ne démarre pas : ' + ((err && err.message) || err);
}

/**
 * Toutes les localités du monde (~5 millions, GeoNames) : data/reference/geo-world.sqlite.gz est livré dans l'application
 * construite, mais il n'est pas dans le dépôt Git (trop gros). En développement (git pull + npm start), il est donc
 * téléchargé et fabriqué tout seul, une fois, en arrière-plan (electron/fetch-geo.js --auto). En attendant, la recherche
 * de lieux utilise le répertoire de secours tiré des fichiers des pays (lib/reference.php). Un échec (pas d'Internet)
 * est retenté au lancement suivant, au plus une fois par jour.
 */
let worldFetch = null;
function ensureWorldPlaces(p, phpPath) {
  if (app.isPackaged || process.env.LCNDA_NO_WORLD_FETCH) return;
  const out = path.join(APP_ROOT, 'data', 'reference', 'geo-world.sqlite.gz');
  if (fs.existsSync(out)) return;
  const marker = path.join(p.dataDir, 'cache', 'geo-world-essai.json');
  try { if (Date.now() - JSON.parse(fs.readFileSync(marker, 'utf8')).at < 86400e3) return; } catch (_) {}
  try { fs.mkdirSync(path.dirname(marker), { recursive: true }); fs.writeFileSync(marker, JSON.stringify({ at: Date.now() })); } catch (_) {}
  const toast = (text) => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`window.LCNDA_APP?.toast(${JSON.stringify(text)})`).catch(() => {}); };
  const log = fs.openSync(path.join(path.dirname(p.logFile), 'geo-world.log'), 'a');
  const { spawn } = require('node:child_process');
  setTimeout(() => toast('Préparation de toutes les villes du monde (une seule fois, quelques minutes en arrière-plan)…'), 4000);
  worldFetch = spawn(process.execPath, [path.join(__dirname, 'fetch-geo.js'), '--auto'], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', LCNDA_GEO_OUT: out, LCNDA_PHP: phpPath },
    stdio: ['ignore', log, log],
  });
  worldFetch.marker = marker;
  worldFetch.on('exit', (code) => {
    worldFetch = null;
    try { fs.closeSync(log); } catch (_) {}
    if (code === 0 && fs.existsSync(out)) { try { fs.rmSync(marker, { force: true }); } catch (_) {} toast('Toutes les villes du monde sont prêtes : la recherche de lieux les propose maintenant.'); }
  });
}

/** Test automatique (CARNET_SELFTEST=chemin.png) : charge l'app, vérifie, prend une capture, quitte. */
async function selfTest(outFile) {
  await new Promise((r) => setTimeout(r, 2500));
  const report = await win.webContents.executeJavaScript(`({
    title: document.title,
    ready: window.GENEALOGY_READY,
    headings: [...document.querySelectorAll('h1,h2')].slice(0, 4).map(e => e.textContent.trim()),
    api: null
  })`);
  report.api = await win.webContents.executeJavaScript(
    "fetch('api.php?action=bootstrap').then(r => r.status).catch(e => String(e))");
  // Une image du dossier des médias se charge-t-elle dans la fenêtre (routeur + secret) ?
  const firstMedia = fs.existsSync(paths().mediaDir) ? fs.readdirSync(paths().mediaDir).find((f) => !f.startsWith('.')) : null;
  if (firstMedia) {
    report.imageLoad = await win.webContents.executeJavaScript(
      `new Promise((res) => { const i = new Image(); i.onload = () => res('ok ' + i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => res('ERREUR'); i.src = 'media/${firstMedia}'; })`);
  }
  // Menu avec les raccourcis envoyés par la page (Réglages → Raccourcis)
  report.menu = (Menu.getApplicationMenu()?.items || []).map((m) => ({ label: m.label, items: (m.submenu?.items || []).filter((i) => i.type !== 'separator').map((i) => i.label + (i.accelerator ? ' [' + i.accelerator + (i.registerAccelerator === false ? ' affiché' : '') + ']' : '')) }));
  const image = await win.webContents.capturePage();
  fs.writeFileSync(outFile, image.toPNG());
  fs.writeFileSync(outFile + '.json', JSON.stringify(report, null, 2));
  quitting = true;
  await server.stop();
  app.exit(0);
}

/**
 * Ferme les fenêtres (la grande après celles qu'elle a ouvertes, puis les widgets du bureau). false : une page est restée, la
 * personne ne veut pas perdre sa saisie (will-prevent-unload).
 */
async function closePages() {
  const desks = [...deskWins.values()], pages = BrowserWindow.getAllWindows().filter((w) => w !== win && !desks.includes(w));
  for (const w of [...pages, win, ...desks]) {
    if (!w || w.isDestroyed()) continue;
    const gone = await new Promise((resolve) => {
      w.once('closed', () => resolve(true));
      w.webContents.on('will-prevent-unload', (event) => { if (!event.defaultPrevented) resolve(false); }); // après la question de lockNavigation
      setTimeout(() => resolve(true), 10000); // page bloquée : on ferme quand même
      w.close();
    });
    if (!gone) return false;
  }
  return true;
}

if (!app.requestSingleInstanceLock()) {
  app.quit(); // une seule fenêtre à la fois : deux instances se disputeraient la même base
} else {
  app.on('second-instance', () => { if (quitting) return; if (win && !win.isDestroyed()) { startHidden = false; if (win.isMinimized()) win.restore(); win.show(); win.focus(); } else showMain(); });
  app.on('activate', () => { if (server && !quitting && (!win || win.isDestroyed() || !win.isVisible())) showMain(); }); // Mac : clic sur l'icône du Dock
  app.whenReady().then(boot).catch((err) => onStrayError('erreur au démarrage', err));
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => ffmpeg.stop()); // 🔄 une conversion en cours s'arrête, sa copie temporaire est effacée
  app.on('will-quit', () => { if (worldFetch) { try { worldFetch.kill(); fs.rmSync(worldFetch.marker, { force: true }); } catch (_) {} } }); // repris au prochain lancement
  app.on('before-quit', (event) => {
    if (closed || fatalShown || !server) { quitting = true; return; } // fermé pendant le démarrage : pas de boîte d'erreur ensuite
    event.preventDefault();
    if (quitting) return; // « Quitter » une 2e fois : la fermeture est en cours (base, sauvegarde), PHP ne s'arrête pas au milieu
    quitting = true;
    // les pages d'abord, PHP encore en marche : ce qu'elles enregistrent en se fermant passe, et une saisie peut retenir la fermeture
    closePages().then((gone) => {
      if (!gone) { quitting = false; return; }
      appLog('fermeture de l’application');
      // fenêtre fermée pendant la mise à jour de la base : on la laisse finir (arrêter PHP au milieu la laisserait à moitié faite)
      const prep = preparing ? (appLog('fermeture : on attend la fin de la mise à jour de la base'), preparing.catch(() => {})) : Promise.resolve();
      clearInterval(reminderTimer);
      try { app.setBadgeCount(0); } catch { /* ignore */ }
      // 🖧 la porte du wifi se ferme d'abord (plus personne ne voit rien), puis 🗓 sauvegarde « à la fermeture » si elle est réglée
      if (salle && salle.isOn) salle.close('quit').catch(() => {}); // 📱 la salle des jeux : fermée tout de suite
      prep.then(() => (gate ? gate.close('quit', { keepWasOpen: true }) : Promise.resolve())).catch(() => {})
        .finally(() => server.closeBackup().finally(() => server.stop().finally(() => { closed = true; app.quit(); })));
    });
  });
}
