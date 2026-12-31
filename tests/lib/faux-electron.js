'use strict';
/**
 * Un faux module « electron » : fait tourner le VRAI electron/main.js (et le vrai PHP) sous Node, sans fenêtre ni écran. Il suit les
 * règles d'Electron utiles à l'ouverture, aux liens et à la fermeture ; tout le reste ne fait rien.
 *   quitter → « before-quit » (retenu ?) → chaque fenêtre se ferme : une page « modifiée » la retient, sans un mot, sauf si le
 *   programme répond à « will-prevent-unload » → « window-all-closed », ou « will-quit » et fin du programme.
 *   node tests/lib/faux-electron.js <dossier de l'app>          CARNET_USER_DATA_DIR = un dossier temporaire
 * Ordres, une ligne JSON chacun sur l'entrée : {modifiee: true} {reponse: n} {motDeLaFin: true} {quitter: true} {lien: url}
 *   {va: url} {rate: url} (la fenêtre affiche cette adresse, ou n'y arrive pas) {telecharge: nom, etats: […], fin: 'completed'…} ;
 * ce qui se passe, une ligne « @@{…} » chacun sur la sortie. FAUX_SAUVEGARDE_MS : la sauvegarde de fermeture dure au moins cela ;
 * FAUX_PREPARATION_MS : la mise à jour de la base au lancement dure au moins cela (comme si le carnet existait déjà).
 */
const { EventEmitter } = require('node:events');
const http = require('node:http');
const Module = require('node:module');
const path = require('node:path');

const say = (o) => process.stdout.write('@@' + JSON.stringify(o) + '\n');
const event = () => ({ defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
/** un objet dont tout existe et ne fait rien */
const anything = () => { const p = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : p), apply: () => p, construct: () => p }); return p; };
const windows = new Set();
const page = { dirty: false, answer: 0, lastWord: false, headers: null };

class WebContents extends EventEmitter {
    constructor(w) { super(); this.w = w; this.url = ''; this.id = windows.size + 1; this.session = anything(); this.mainFrame = anything(); }
    getURL() { return this.url; }
    isDestroyed() { return this.w.gone; }
    setWindowOpenHandler() {}
    async executeJavaScript() { return null; }
    async loadURL(u) { this.url = u; }
    send(canal, mot) { if (canal === 'lcnda:command') say({ commande: mot }); }
    reload() {}
}
class BrowserWindow extends EventEmitter {
    constructor() { super(); this.gone = false; this.webContents = new WebContents(this); windows.add(this); app.emit('web-contents-created', {}, this.webContents); app.emit('browser-window-created', {}, this); }
    static getAllWindows() { return [...windows]; }
    static getFocusedWindow() { return [...windows][0] || null; }
    static fromWebContents(c) { return c.w; }
    async loadFile(f) { this.webContents.url = 'file://' + f; }
    async loadURL(u) { this.webContents.url = u; say({ page: u }); setTimeout(() => this.webContents.emit('did-finish-load'), 20); }
    isDestroyed() { return this.gone; }
    isVisible() { return !this.gone; }
    isMinimized() { return false; }
    getBounds() { return { x: 0, y: 0, width: 800, height: 600 }; }
    close() {
        setTimeout(() => {
            if (this.gone) return;
            const app1 = /^http/.test(this.webContents.url);
            if (page.dirty && app1) { const e = event(); this.webContents.emit('will-prevent-unload', e); if (!e.defaultPrevented) { app.leaving = false; say({ reste: true }); return; } }
            if (page.lastWord && app1) lastWord(this.webContents.url);
            this.gone = true; windows.delete(this); say({ fermee: true }); this.emit('closed');
            if (!windows.size) { if (app.leaving) app.end(); else app.emit('window-all-closed'); }
        }, 10);
    }
}
for (const k of ['show', 'hide', 'focus', 'restore', 'setIcon', 'setTitle', 'setBounds', 'setOpacity', 'setAlwaysOnTop', 'setMenuBarVisibility', 'setFullScreenable']) BrowserWindow.prototype[k] = () => {};
/** ce que la page envoie en se fermant (un réglage, une note) : la demande part même si la fenêtre n'est plus là */
function lastWord(url) {
    page.headers({ method: 'GET', webContentsId: 1, requestHeaders: {} }, ({ requestHeaders }) => {
        http.get(new URL('/', url), { headers: requestHeaders, agent: false }, (r) => { r.resume(); r.on('end', () => say({ dernier: r.statusCode })); }).on('error', (e) => say({ dernier: e.code }));
    });
}
const app = Object.assign(new EventEmitter(), {
    isPackaged: false, leaving: false, paths: {}, commandLine: anything(), dock: anything(),
    getPath(n) { return this.paths[n] || path.join(process.env.CARNET_USER_DATA_DIR, 'systeme', n); },
    setPath(n, v) { this.paths[n] = v; },
    getVersion: () => '0.0.0', getLocale: () => 'fr', isReady: () => true, whenReady: async () => {}, requestSingleInstanceLock: () => true, getLoginItemSettings: () => ({}),
    quit() {
        if (this.leaving) return;
        const e = event(); this.emit('before-quit', e); if (e.defaultPrevented) return;
        this.leaving = true;
        if (windows.size) for (const w of [...windows]) w.close(); else this.end();
    },
    end() { this.emit('will-quit', event()); say({ parti: true }); process.exit(0); },
    exit(code) { say({ sortie: code }); process.exit(code); },
});
for (const k of ['setName', 'setBadgeCount', 'setLoginItemSettings', 'setAppUserModelId', 'relaunch', 'focus', 'hide', 'show', 'setAboutPanelOptions']) app[k] = () => {};
const session = { defaultSession: Object.assign(new EventEmitter(), { webRequest: { onBeforeSendHeaders(_f, cb) { page.headers = cb; } }, cookies: { get: async () => [] }, clearCache: async () => {}, setPermissionRequestHandler() {},
    setPermissionCheckHandler() {}, setSpellCheckerLanguages() {}, setSpellCheckerDictionaryDownloadURL() {}, availableSpellCheckerLanguages: [] }) };
session.fromPartition = () => session.defaultSession;
const box = (w, o) => { say({ boite: (o || w).message, boutons: (o || w).buttons }); return page.answer; };
const electron = {
    app, BrowserWindow, session,
    Menu: { buildFromTemplate: () => ({ popup() {}, items: [] }), setApplicationMenu() {}, getApplicationMenu: () => null },
    Notification: Object.assign(class extends EventEmitter { show() {} }, { isSupported: () => false }),
    dialog: { showErrorBox: (title) => say({ erreur: title }), showMessageBox: async (w, o) => ({ response: box(w, o) }), showMessageBoxSync: box, showOpenDialog: async () => ({ canceled: true, filePaths: [] }), showSaveDialog: async () => ({ canceled: true }) },
    ipcMain: { handle() {}, on() {} }, nativeImage: anything(), net: { fetch: async () => { throw new Error('pas de réseau'); } },
    powerMonitor: new EventEmitter(), powerSaveBlocker: { start: () => 1, stop() {} }, screen: { getAllDisplays: () => [], getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1280, height: 800 } }) },
    shell: { openExternal: async (u) => say({ dehors: u }), openPath: async () => '', showItemInFolder() {} }, safeStorage: { isEncryptionAvailable: () => false },
};
const load = Module._load;
Module._load = function (request, ...rest) { return request === 'electron' ? electron : load.call(this, request, ...rest); };

const root = path.resolve(process.argv[2]);
const slow = Number(process.env.FAUX_SAUVEGARDE_MS) || 0;
if (slow) {
    const { PhpServer } = require(path.join(root, 'electron/php-server.js')), real = PhpServer.prototype.closeBackup;
    PhpServer.prototype.closeBackup = async function () { say({ sauvegarde: 'début' }); await new Promise((r) => setTimeout(r, slow)); const r = await real.call(this); say({ sauvegarde: 'fin' }); return r; };
}
const prep = Number(process.env.FAUX_PREPARATION_MS) || 0;
if (prep) {
    const { PhpServer } = require(path.join(root, 'electron/php-server.js')), real = PhpServer.prototype.prepareDatabase;
    PhpServer.prototype.prepareDatabase = async function (o) { say({ base: 'début' }); await new Promise((r) => setTimeout(r, prep)); const r = await real.call(this, o); say({ base: 'fin' }); return { ...r, noDatabase: false }; };
}
let rest = '';
process.stdin.on('data', (d) => {
    rest += d;
    for (let i; (i = rest.indexOf('\n')) >= 0;) {
        const m = JSON.parse(rest.slice(0, i)); rest = rest.slice(i + 1);
        if ('modifiee' in m) page.dirty = m.modifiee;
        if ('reponse' in m) page.answer = m.reponse;
        if ('motDeLaFin' in m) page.lastWord = m.motDeLaFin;
        if (m.lien) { const e = event(); [...windows][0].webContents.emit('will-navigate', e, m.lien); say({ lien: m.lien, retenu: e.defaultPrevented }); }
        if (m.va || m.rate) {
            const c = [...windows][0].webContents; c.url = m.va || m.rate;
            if (m.va) c.emit('did-navigate', {}, m.va); else c.emit('did-fail-load', {}, -6, 'ERR', m.rate, true);
            c.emit('did-finish-load'); // la page affichée finit aussi de se charger, avant celle qui la remplace
        }
        if (m.telecharge) {
            const it = Object.assign(new EventEmitter(), { state: 'progressing', getFilename: () => m.telecharge, getState() { return this.state; }, setSaveDialogOptions() {}, cancel() { this.state = 'cancelled'; say({ retire: m.telecharge }); this.emit('done', {}, 'cancelled'); } });
            session.defaultSession.emit('will-download', event(), it);
            for (const s of m.etats) { it.state = s; it.emit('updated', {}, s); }
            if (m.fin) { it.state = m.fin; it.emit('done', {}, m.fin); }
        }
        if (m.quitter) app.quit();
    }
});
require(path.join(root, 'electron/main.js'));
