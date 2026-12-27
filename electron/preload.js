'use strict';
/**
 * Pont minimal entre la page et l'application de bureau (fenêtre isolée, sandbox). La page peut seulement :
 * ouvrir la fenêtre système de choix d'un fichier à importer, puis lancer l'import du fichier choisi ; télécharger les
 * communes d’un pays des battues (code pays seulement) ; poser, retirer ou régler un widget sur le bureau (sorte connue, ou un widget du tableau de bord : son id, sa sorte et ses réglages, rien d’autre) ;
 * lister les navigateurs installés et y ouvrir une page de l’application (aperçu en direct d’un site ; adresse vérifiée) ;
 * regarder s’il existe une nouvelle version, la télécharger (vérifiée par empreinte) et l’ouvrir ; 🖧 ouvrir ou couper la porte du
 * wifi, accepter ou refuser un appareil, le retirer (seulement des identifiants : ni jeton, ni empreinte, ni adresse choisie).
 * 📁 Importer un dossier : elle ne reçoit que des chemins relatifs au dossier choisi et un jeton (electron/import-folder.js).
 * ♿📄 Enregistrer en PDF accessible : elle donne le document imprimé (HTML) et son format ; le chemin vient de la fenêtre système.
 * Elle ne voit jamais de chemin et ne peut pas en désigner un elle-même, sauf 📁 le dossier qu'on vient de choisir dans la
 * fenêtre système pour une recherche sans résultat (Enquêtes) : elle le garde comme texte et demande ensuite à l'ouvrir ;
 * l'ouverture vérifie que c'est bien un dossier existant (jamais un fichier ni un programme).
 */
const { contextBridge, ipcRenderer } = require('electron');
const deskOpts = (o) => (o && typeof o === 'object' ? { onTop: o.onTop === true, label: String(o.label || '').slice(0, 60), date: String(o.date || '').slice(0, 10) } : {});
// 🪟 un widget du tableau de bord : son id, sa sorte, ses réglages (copie JSON simple, bornée), au-dessus et taille seulement
const deskJson = (v, max) => { try { const j = JSON.stringify(v && typeof v === 'object' && !Array.isArray(v) ? v : {}); return j.length <= max ? JSON.parse(j) : {}; } catch (_) { return {}; } };
const deskDash = (d) => (d && typeof d === 'object' ? { id: String(d.id || '').slice(0, 80), type: String(d.type || '').slice(0, 48), cfg: deskJson(d.cfg, 4000), limit: Number(d.limit) || 0, title: String(d.title || '').slice(0, 80) } : {});
const deskDashOpts = (o) => (o && typeof o === 'object' ? { onTop: o.onTop === true, size: ['small', 'medium', 'large'].includes(o.size) ? o.size : '' } : {});
const deskPrefs = (p) => (p && typeof p === 'object' ? { refresh: String(p.refresh || '').slice(0, 8), opacity: Number(p.opacity) || 0, cadreMode: p.cadreMode === 'own' ? 'own' : 'same', cadre: deskJson(p.cadre, 2000) } : {});

contextBridge.exposeInMainWorld('lcnda', {
  /** @returns {Promise<{canceled: true} | {token: string, name: string}>} */
  chooseImportFile: () => ipcRenderer.invoke('lcnda:choose-import-file'),
  /** @returns {Promise<{status: number, data: object}>} */
  importChosenFile: (token, password) => ipcRenderer.invoke('lcnda:import-chosen-file', String(token || ''), typeof password === 'string' ? password : ''),
  /** Télécharge les communes d'un pays des battues (adresse et empreinte : catalogue de l'application). */
  downloadReference: (country) => ipcRenderer.invoke('lcnda:download-reference', String(country || '')),
  /** Commandes du menu de l'application (« quick-search », « open-reminders ») ; la page ne reçoit que leur nom. */
  /** Recalcule le chiffre des rappels sur l'icône (après une modification). */
  refreshReminders: () => ipcRenderer.send('lcnda:refresh-reminders'),
  /** Raccourcis clavier choisis dans l'application, pour les afficher dans le menu ({id: {combo, label, register}}). */
  setShortcuts: (items) => ipcRenderer.send('lcnda:set-shortcuts', items && typeof items === 'object' ? JSON.parse(JSON.stringify(items)) : {}),
  /** 🗣 Textes des menus et des petites fenêtres du système : la liste en français, puis leur traduction ({texte: traduction} ; {} = français). */
  words: () => ipcRenderer.invoke('lcnda:words'),
  setWords: (words, lang) => ipcRenderer.send('lcnda:set-words', words && typeof words === 'object' ? JSON.parse(JSON.stringify(words)) : {}, String(lang || '')),
  onCommand: (callback) => ipcRenderer.on('lcnda:command', (_event, command) => callback(String(command || ''))),
  /** 🪟 Widgets sur le bureau : seulement une sorte connue et trois réglages (au-dessus, texte et date du compte à rebours). */
  desktopWidgets: {
    list: () => ipcRenderer.invoke('lcnda:desk-widgets', 'list', '', {}),
    open: (kind, opts) => ipcRenderer.invoke('lcnda:desk-widgets', 'open', String(kind || ''), deskOpts(opts)),
    set: (kind, opts) => ipcRenderer.invoke('lcnda:desk-widgets', 'set', String(kind || ''), deskOpts(opts)),
    close: (kind) => ipcRenderer.invoke('lcnda:desk-widgets', 'close', String(kind || ''), {}),
    autostart: (on) => ipcRenderer.invoke('lcnda:desk-widgets', 'autostart', '', { on: on === true }),
    /** n'importe quel widget du tableau de bord qui se lit sans rien modifier (vue « un seul widget, lecture seule ») */
    openDash: (dash, opts) => ipcRenderer.invoke('lcnda:desk-widgets', 'dash-open', '', { ...deskDashOpts(opts), dash: deskDash(dash) }),
    reopenDash: (id) => ipcRenderer.invoke('lcnda:desk-widgets', 'dash-reopen', String(id || '').slice(0, 80), {}),
    setDash: (id, opts) => ipcRenderer.invoke('lcnda:desk-widgets', 'dash-set', String(id || '').slice(0, 80), deskDashOpts(opts)),
    closeDash: (id) => ipcRenderer.invoke('lcnda:desk-widgets', 'dash-close', String(id || '').slice(0, 80), {}),
    forgetDash: (id) => ipcRenderer.invoke('lcnda:desk-widgets', 'dash-forget', String(id || '').slice(0, 80), {}),
    /** ⚙️ Réglages avancés : actualiser (15m, 1h, 1d, manual), transparence (0 à 40 %), cadre (le même / un autre) */
    setPrefs: (p) => ipcRenderer.invoke('lcnda:desk-widgets', 'prefs', '', deskPrefs(p)),
  },
  /** 📁 Choisir un dossier de l'ordinateur (fenêtre système) : {canceled: true} | {dir, name}. Rien n'est copié. */
  chooseFolder: () => ipcRenderer.invoke('lcnda:choose-folder'),
  /** 📁 Documents → « Importer un dossier » : la fenêtre système, puis chaque fichier par son numéro (chemins relatifs seulement,
   *  aucun lien suivi, rien lu hors du dossier choisi). choose() → {canceled} | {ok, token, name, files: [{rel, size}], skipped: [{rel, why}]} ;
   *  read(token, i) → {ok, data: Uint8Array} ; forget(token). */
  importFolder: {
    choose: () => ipcRenderer.invoke('lcnda:import-folder', 'choose', '', 0),
    read: (token, index) => ipcRenderer.invoke('lcnda:import-folder', 'read', String(token || ''), Number(index) || 0),
    forget: (token) => ipcRenderer.invoke('lcnda:import-folder', 'forget', String(token || ''), 0),
  },
  /** 📁 Ouvrir ce dossier dans l'explorateur de fichiers (seulement un dossier existant) : {ok, error?} */
  openFolder: (dir) => ipcRenderer.invoke('lcnda:open-folder', String(dir || '').slice(0, 1000)),
  /** ♿📄 Enregistrer en PDF accessible (balisé : titres, descriptions des images, langue, sommaire) : le document à imprimer (HTML)
   *  et son format seulement ; le chemin est choisi dans la fenêtre système. → {ok, name, size} | {canceled} | {ok: false, error} */
  savePdf: (html, o) => ipcRenderer.invoke('lcnda:save-pdf', typeof html === 'string' ? html : '', o && typeof o === 'object' ? { title: String(o.title || '').slice(0, 150), paper: String(o.paper || '').slice(0, 10), orientation: o.orientation === 'landscape' ? 'landscape' : 'portrait', size: Array.isArray(o.size) ? o.size.slice(0, 2).map(Number) : null, pdfa: o.pdfa === true } : {}),
  /** 🌐 Navigateurs installés : [{id: 'safari'|'chrome'|'firefox'|'edge'|'brave'|'opera'|'chromium', name, installed}] */
  listBrowsers: () => ipcRenderer.invoke('lcnda:browsers'),
  /** Ouvre une page de l'application (http://127.0.0.1:port/… : l'aperçu en direct) dans ce navigateur ('default' : celui du système).
   *  @returns {Promise<{ok: boolean, error?: string}>} */
  openInBrowser: (id, url) => ipcRenderer.invoke('lcnda:open-in-browser', String(id || ''), String(url || '')),
  /** 🔄 Mises à jour : regarder la dernière version (GitHub), télécharger l'installateur de cet ordinateur (vérifié par
   *  empreinte) puis l'ouvrir ; la page ne donne ni adresse ni chemin. */
  updates: {
    info: () => ipcRenderer.invoke('lcnda:updates', 'info', {}),
    check: (force) => ipcRenderer.invoke('lcnda:updates', 'check', { force: force === true }),
    setPrefs: (p) => ipcRenderer.invoke('lcnda:updates', 'prefs', p && typeof p === 'object' ? { ...(typeof p.auto === 'boolean' ? { auto: p.auto } : {}), ...(typeof p.skip === 'string' ? { skip: p.skip.slice(0, 40) } : {}), ...(typeof p.later === 'boolean' ? { later: p.later } : {}) } : {}),
    download: () => ipcRenderer.invoke('lcnda:updates', 'download', {}),
    cancel: () => ipcRenderer.invoke('lcnda:updates', 'cancel', {}),
    open: () => ipcRenderer.invoke('lcnda:updates', 'open', {}),
    show: () => ipcRenderer.invoke('lcnda:updates', 'show', {}),
    page: () => ipcRenderer.invoke('lcnda:updates', 'page', {}),
    onProgress: (callback) => ipcRenderer.on('lcnda:update-progress', (_event, p) => callback({ received: Number(p && p.received) || 0, total: Number(p && p.total) || 0 })),
  },
  /** 🔄 Convertir (electron/ffmpeg.js) : FFmpeg déjà installé sur l'ordinateur (jamais livré). detect(again) → {found, version, h264} ;
   *  toMp4(octets, {ext, height, quality, akbps, start, end, fps}) → {ok, data} | {ok: false, error}. Ni chemin ni option libre. */
  ffmpeg: {
    detect: (again) => ipcRenderer.invoke('lcnda:ffmpeg', again === true ? 'again' : 'detect', null, {}),
    toMp4: (data, o) => ipcRenderer.invoke('lcnda:ffmpeg', 'mp4', data instanceof Uint8Array ? data : new Uint8Array(data || []), o && typeof o === 'object' ? { ext: String(o.ext || '').slice(0, 8), height: Number(o.height) || 0, quality: Number(o.quality) || 5, akbps: Number(o.akbps) || 0, start: Number(o.start) || 0, end: Number(o.end) || 0, fps: Number(o.fps) || 0 } : {}),
  },
  /** 🎨 Couleurs de l'icône (electron/app-icon.js) : trois couleurs « #rrggbb », rien d'autre ; les couleurs de départ remettent l'icône
   *  d'origine. setColors({bg, box, line}) → {ok, reset?} | {ok: false, error}. */
  appIcon: {
    setColors: (c) => ipcRenderer.invoke('lcnda:app-icon', c && typeof c === 'object' ? { bg: String(c.bg || '').slice(0, 7), box: String(c.box || '').slice(0, 7), line: String(c.line || '').slice(0, 7) } : {}),
  },
  /** 🖧 Plusieurs ordinateurs (electron/lan-gate.js) : la porte du wifi de cet ordinateur. */
  reseau: {
    status: () => ipcRenderer.invoke('lcnda:reseau', 'status', {}),
    open: () => ipcRenderer.invoke('lcnda:reseau', 'open', {}),
    close: () => ipcRenderer.invoke('lcnda:reseau', 'close', {}),
    newInvite: () => ipcRenderer.invoke('lcnda:reseau', 'invite', {}),
    accept: (id, kind) => ipcRenderer.invoke('lcnda:reseau', 'accept', { id: String(id || '').slice(0, 64), kind: ['terrain', 'sauvegarde'].includes(kind) ? kind : 'lecture' }),
    refuse: (id) => ipcRenderer.invoke('lcnda:reseau', 'refuse', { id: String(id || '').slice(0, 64) }),
    remove: (id) => ipcRenderer.invoke('lcnda:reseau', 'remove', { id: String(id || '').slice(0, 64) }),
    undoRemove: (id) => ipcRenderer.invoke('lcnda:reseau', 'undo-remove', { id: String(id || '').slice(0, 64) }),
    removePhones: () => ipcRenderer.invoke('lcnda:reseau', 'remove-phones', {}),
    setSettings: (s) => ipcRenderer.invoke('lcnda:reseau', 'settings', s && typeof s === 'object' ? Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof k === 'string' && typeof v === 'string').map(([k, v]) => [k.slice(0, 20), v.slice(0, 20)])) : {}),
    onEvent: (callback) => ipcRenderer.on('lcnda:reseau', (_event, e) => callback(e && typeof e === 'object' ? JSON.parse(JSON.stringify(e)) : {})),
  },
  /** 📱 La salle des jeux de la cousinade (electron/jeu-cousinade-salle.js) : l'ouvrir, la fermer, lire les joueurs et leurs réponses,
   *  donner l'étape à montrer aux téléphones (une copie JSON simple, bornée) et l'image du plateau (jeux traditionnels), retirer un joueur. Rien d'autre (aucun accès à la base). */
  jeuSalle: {
    open: (o) => ipcRenderer.invoke('lcnda:jeu-salle', 'open', { kind: o && ['dico', 'plateau'].includes(o.kind) ? o.kind : 'quiz', title: String((o && o.title) || '').slice(0, 80) }),
    close: () => ipcRenderer.invoke('lcnda:jeu-salle', 'close', {}),
    state: () => ipcRenderer.invoke('lcnda:jeu-salle', 'state', {}),
    step: (s) => ipcRenderer.invoke('lcnda:jeu-salle', 'step', { step: deskJson(s, s && s.kind === 'plateau' ? 120000 : 20000) }),
    picture: (who, data) => ipcRenderer.invoke('lcnda:jeu-salle', 'picture', { who: String(who || '').slice(0, 16), data: String(data || '').length <= 960000 ? String(data || '') : '' }),
    kick: (id) => ipcRenderer.invoke('lcnda:jeu-salle', 'kick', { id: String(id || '').slice(0, 16) }),
  },
});
