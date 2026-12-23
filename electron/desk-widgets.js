'use strict';
/**
 * 🪟 Widgets sur le bureau : ce qui ne dépend pas d'Electron (testable dans Node : tests/test-site-web.js).
 * Les fenêtres sont ouvertes par electron/main.js. Deux familles :
 *  - les 5 sortes à part (KINDS : today, ancestor, photo, countdown, calc) : la page vient de PHP (lib/desk_widgets.php,
 *    GET api.php?action=desk_widget_page&kind=…) ; une fenêtre par sorte ; clé dans config.json = la sorte ;
 *  - n'importe quel widget du tableau de bord qui se lit sans rien modifier, et les widgets à soi (cw_*) : la fenêtre charge
 *    l'application elle-même dans la vue « un seul widget, lecture seule » (index.php?view={"module":"dashboard","desk":{…}},
 *    assets/js/heritage-desk-view.js) ; une fenêtre par widget (clé « dash:<id du widget> »), plusieurs de la même sorte possibles.
 * Toutes : sans cadre, en lecture seule, sans pont vers l'application (pas de preload), isolées (contextIsolation, sandbox).
 */
const KINDS = {
    today: { title: 'Ce jour-là', w: 320, h: 330 },
    ancestor: { title: 'Un ancêtre', w: 320, h: 240 },
    photo: { title: 'Photo du jour', w: 340, h: 300 },
    countdown: { title: 'Compte à rebours', w: 300, h: 210 },
    calc: { title: 'Calculette', w: 320, h: 340 },
};

/** Ce que la page peut demander : seulement ces champs, nettoyés (la page ne choisit jamais d'adresse ni de fichier). */
function cleanOptions(kind, o) {
    o = o && typeof o === 'object' ? o : {};
    const label = typeof o.label === 'string' ? o.label.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 60) : '';
    let date = typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : '';
    if (date) { const [y, m, d] = date.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d)); if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) date = ''; }
    return { onTop: o.onTop === true, label: kind === 'countdown' ? label : '', date: kind === 'countdown' ? date : '' };
}

/** L'adresse (chemin) de la page du widget, sur le serveur de l'application. */
function widgetPath(kind, opts) {
    if (!KINDS[kind]) throw new Error('Widget inconnu.');
    const q = new URLSearchParams({ action: 'desk_widget_page', kind });
    if (opts && opts.label) q.set('label', opts.label);
    if (opts && opts.date) q.set('date', opts.date);
    return '/api.php?' + q.toString();
}

/** Une adresse est-elle la page d'un widget (et rien d'autre) ? */
function isWidgetUrl(url, origin) {
    try {
        const u = new URL(String(url));
        return u.origin === new URL(origin).origin && u.pathname === '/api.php' && u.searchParams.get('action') === 'desk_widget_page' && Object.prototype.hasOwnProperty.call(KINDS, u.searchParams.get('kind') || '');
    } catch { return false; }
}

/** La page « ↗ Aperçu » d'un site web (Mon site web), ou son aperçu en direct : isolée, sans pont vers l'application. */
function isSitePreviewUrl(url, origin) {
    try {
        const u = new URL(String(url));
        return u.origin === new URL(origin).origin && u.pathname === '/api.php' && ['website_preview', 'website_live'].includes(u.searchParams.get('action')); // l'aperçu en direct aussi
    } catch { return false; }
}

/** La place retenue, ramenée sur un écran qui existe encore ; sinon en haut à droite de l'écran principal. */
function fitBounds(saved, displays, def, index = 0) {
    const areas = (displays || []).map((d) => d.workArea).filter(Boolean);
    const main = areas[0] || { x: 0, y: 0, width: 1280, height: 800 };
    const w = Math.max(200, Math.min(900, Math.round(Number(saved && saved.width) || def.w)));
    const h = Math.max(140, Math.min(900, Math.round(Number(saved && saved.height) || def.h)));
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        const cx = saved.x + w / 2, cy = saved.y + 20;
        const on = areas.find((a) => cx >= a.x && cx <= a.x + a.width && cy >= a.y && cy <= a.y + a.height);
        if (on) return { x: Math.round(Math.min(Math.max(saved.x, on.x), on.x + on.width - w)), y: Math.round(Math.min(Math.max(saved.y, on.y), on.y + on.height - 40)), width: w, height: h };
    }
    return { x: main.x + main.width - w - 24, y: main.y + 24 + index * 40, width: w, height: h };
}

/** Les réglages de la fenêtre d'un widget : sans cadre, isolée (contextIsolation, sandbox), SANS preload ni Node. */
function windowOptions(kind, opts, bounds) {
    return {
        ...bounds, frame: false, resizable: true, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
        alwaysOnTop: !!(opts && opts.onTop), show: false, title: 'LCNDA — ' + (KINDS[kind] ? KINDS[kind].title : String((opts && opts.title) || 'Widget').slice(0, 80)), backgroundColor: '#fffdf8', hasShadow: true,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, webSecurity: true, devTools: true },
    };
}

/* ── Les widgets du tableau de bord sur le bureau (vue « un seul widget, lecture seule » de l'application) ── */
const DASH_ID = /^[A-Za-z0-9_-]{1,80}$/;
const DASH_TYPE = /^[a-z][a-z0-9_]{0,47}$/;
/** Taille (⋯ → Taille) : petite, moyenne, grande */
const DASH_SIZES = { small: { w: 300, h: 240 }, medium: { w: 400, h: 340 }, large: { w: 540, h: 480 } };
/** Actualiser (Réglages avancés) : toutes les 15 min, toutes les heures, chaque jour, seulement sur ↻ */
const REFRESH = { '15m': 15 * 60 * 1000, '1h': 60 * 60 * 1000, '1d': 24 * 60 * 60 * 1000, manual: 0 };
const DASH_KEY = 'dash:';
const dashKey = (id) => DASH_KEY + id;
const isDashKey = (k) => typeof k === 'string' && k.startsWith(DASH_KEY) && DASH_ID.test(k.slice(DASH_KEY.length));
const clip = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : '');

/** Un objet de réglages (config d'un widget, cadre) : copie JSON simple, bornée ; sinon {} */
function cleanObject(v, max) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    try { const j = JSON.stringify(v); if (!j || j.length > max) return {}; const o = JSON.parse(j); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
}

/** Le widget à poser : {id, type, cfg, limit, title} nettoyé ; null si l'id ou la sorte ne conviennent pas. */
function cleanDash(d) {
    if (!d || typeof d !== 'object') return null;
    const id = String(d.id || ''), type = String(d.type || '');
    if (!DASH_ID.test(id) || !DASH_TYPE.test(type) || type === '__group') return null;
    const limit = Math.max(0, Math.min(200, Math.round(Number(d.limit) || 0)));
    return { id, type, cfg: cleanObject(d.cfg, 4000), limit, title: clip(d.title, 80) };
}

/** Ce que la page peut régler sur une fenêtre de widget du tableau de bord. */
function cleanDashOptions(o) {
    o = o && typeof o === 'object' ? o : {};
    return { onTop: o.onTop === true, size: Object.prototype.hasOwnProperty.call(DASH_SIZES, o.size) ? o.size : '' };
}

/** Les réglages communs à tous les widgets du bureau (⚙️ Réglages avancés) */
function cleanPrefs(p) {
    p = p && typeof p === 'object' ? p : {};
    const opacity = Math.max(0, Math.min(40, Math.round(Number(p.opacity) || 0)));
    return { refresh: Object.prototype.hasOwnProperty.call(REFRESH, p.refresh) ? p.refresh : '1h', opacity, cadreMode: p.cadreMode === 'own' ? 'own' : 'same', cadre: p.cadreMode === 'own' ? cleanObject(p.cadre, 2000) : {} };
}

/** L'adresse (chemin) de la vue « un seul widget » : l'application, avec ?view={"module":"dashboard","desk":{…}} */
function dashPath(d, prefs, opts) {
    const w = cleanDash(d); if (!w) throw new Error('Widget inconnu.');
    const p = cleanPrefs(prefs), o = cleanDashOptions(opts);
    const desk = { id: w.id, t: w.type, l: w.limit, c: w.cfg, n: w.title, top: o.onTop, sz: o.size || 'medium' };
    if (p.cadreMode === 'own') desk.cadre = p.cadre;
    return '/index.php?view=' + encodeURIComponent(JSON.stringify({ module: 'dashboard', desk }));
}

/** La vue « un seul widget » d'une adresse ({id, t, …}) ; null si ce n'en est pas une (ou si quelque chose dépasse). */
function readDashUrl(url, origin) {
    try {
        const u = new URL(String(url));
        if (u.origin !== new URL(origin).origin || u.pathname !== '/index.php' || u.hash) return null;
        const keys = [...u.searchParams.keys()];
        if (keys.length !== 1 || keys[0] !== 'view' || String(url).length > 12000) return null;
        const v = JSON.parse(u.searchParams.get('view') || 'null');
        if (!v || typeof v !== 'object' || v.module !== 'dashboard' || !v.desk || typeof v.desk !== 'object' || Object.keys(v).length !== 2) return null;
        const d = v.desk;
        if (!DASH_ID.test(String(d.id || '')) || !DASH_TYPE.test(String(d.t || ''))) return null;
        return d;
    } catch { return null; }
}
/** Une adresse est-elle la vue « un seul widget » (et, si id est donné, celle de CE widget) ? */
function isDashUrl(url, origin, id) { const d = readDashUrl(url, origin); return !!d && (id === undefined || d.id === id); }

/** La place d'une fenêtre de widget du tableau de bord : celle retenue, sinon la taille choisie (moyenne au départ). */
function dashDefault(size) { return DASH_SIZES[size] || DASH_SIZES.medium; }

/** « ↗ Ouvrir dans l'app » : seulement une adresse de l'application et un petit chemin (#personnes/12, #dashboard…) */
function openInAppHash(url, origin) {
    try {
        const u = new URL(String(url));
        if (u.origin !== new URL(origin).origin || !['/', '/index.php'].includes(u.pathname)) return '';
        return /^#[A-Za-z0-9_\-/]{0,100}$/.test(u.hash) ? u.hash : '#dashboard';
    } catch { return ''; }
}

/** Le fichier de démarrage automatique de Linux (~/.config/autostart/…desktop). */
function linuxAutostartEntry({ exec, args = [], name = 'LCNDA' }) {
    // norme Desktop Entry : « % » s'écrit « %% », et tout nom qui n'est pas tout simple va entre guillemets (« LCNDA(1).AppImage »)
    const q = (s) => { const v = String(s).replace(/%/g, '%%'); return /^[\w@%+=:,./-]+$/.test(v) ? v : '"' + v.replace(/(["\\$`])/g, '\\$1') + '"'; };
    return ['[Desktop Entry]', 'Type=Application', `Name=${name} — widgets`, `Exec=${[exec, ...args].map(q).join(' ')}`, 'X-GNOME-Autostart-enabled=true', 'NoDisplay=false', 'Comment=Les widgets de LCNDA sur le bureau', ''].join('\n');
}

module.exports = { KINDS, cleanOptions, widgetPath, isWidgetUrl, isSitePreviewUrl, fitBounds, windowOptions, linuxAutostartEntry,
    DASH_SIZES, REFRESH, dashKey, isDashKey, cleanDash, cleanDashOptions, cleanPrefs, dashPath, readDashUrl, isDashUrl, dashDefault, openInAppHash };
