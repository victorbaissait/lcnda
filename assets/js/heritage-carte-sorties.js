/* LCNDA — 🧭 Carte à dessiner : SORTIES, PROJETS QGIS ET PROJECTIONS (maquette validée : docs/design/cartes-separees-qgis.html, 36 à 40) — le petit chargeur.
 *  Toujours là : les boutons des menus, la barre des coordonnées, et la projection « à soi » (il faut qu'une carte enregistrée se dessine partout).
 *  Le reste arrive à la demande (groupe « carteSorties » de app-a-la-demande.js) :
 *    heritage-carte-sorties-page.js (36 pages, 37 atlas), -pdf.js (38 PDF vectoriel), -qgis.js (39 projets QGIS), -proj.js (40 codes EPSG, repères), heritage-carte-styles-qgis.js (24).
 *  · projection à soi : view.projection = « epsg:27572:+proj=lcc … » (code ou 0, puis la définition PROJ : la carte se suffit à elle-même) ;
 *    calcul : proj4js (MIT, assets/vendor/proj4), chargé seulement pour ces cartes-là ;
 *  · barre des coordonnées : la position de la souris (ou du doigt) en degrés, Lambert, UTM ou dans la projection de la carte ;
 *  · repères communs : genealogie-carte-libre → {reperes: [{name, bbox}]} (100 au plus), les mêmes dans toutes les cartes.
 *  Menu ⤓ Exporter : « Exporter vers QGIS » (un .zip : projet, données, LISEZMOI) et « PDF vectoriel avec calques ». Personnes vivantes ou confidentielles :
 *  jamais dans une sortie (carteLibreExport.prepare, qui demande au serveur).
 *  API : window.LCNDA_EXT.carteSorties = {ready(spec), projOf(texte), projString(code, définition), clip, need(), run(clé, outil), coordText, SYSTEMS, reperes(), setReperes()}
 *  Textes : assets/i18n/src/carte-styles-sorties.tsv. Essai : tests/test-carte-styles-sorties.js. Styles : assets/css/carte-styles-sorties.css.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis, hasDoc = typeof document !== 'undefined' && !!document.addEventListener;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const C = () => ext.carteLibre, A = () => root.LCNDA_APP || {}, Q2 = () => ext.carteLibreQgis2;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RAD = Math.PI / 180;

    /* ═════════ 40 — la projection « à soi » ═════════ */
    const DEF_OK = /^\+proj=[a-z0-9_]+(?:\s+\+[a-zA-Z0-9_]+(?:=[-+\w.,]+)?)*\s*$/; // une définition PROJ : des « +nom=valeur », rien d'autre
    /** « epsg:27572:+proj=… » → {code, def} ; null si ce n'en est pas une */
    function projOf(s) { const m = /^epsg:(\d{1,6}):(\+proj=.{3,500})$/.exec(String(s || '').replace(/\/sud$/, '')); return m && DEF_OK.test(m[2]) ? {code: Number(m[1]), def: m[2].trim()} : null; }
    const projString = (code, def) => `epsg:${Number(code) || 0}:${String(def).trim().replace(/\s+/g, ' ')}`;
    const lib = () => root.proj4 || null, mem = new Map();
    /** {fwd(lon, lat) → [x, y], inv(x, y) → [lon, lat]} en degrés ; null si la bibliothèque n'est pas là ou si la définition n'est pas comprise */
    function conv(def) { if (!lib() || !DEF_OK.test(def || '')) return null; if (!mem.has(def)) { let c = null; try { const P = lib()(def); c = {fwd: (lon, lat) => P.forward([lon, lat]), inv: (x, y) => P.inverse([x, y])}; } catch (_) { c = null; } mem.set(def, c); if (mem.size > 60) mem.delete(mem.keys().next().value); } return mem.get(def); }
    function projHook(type, bb, south) {
        const p = projOf(type); if (!p) return null; const c = conv(p.def), ll = /\+proj=(longlat|latlong)\b/.test(p.def), k = ll ? 111320 : 1, s = south ? -1 : 1; if (!c) return null;
        const mid = c.fwd((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2), ok = q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) < 1e9 && Math.abs(q[1]) < 1e9; if (!ok(mid)) return null;
        const f = (l, ph) => { const lon = l / RAD, lat = Math.max(-89.99, Math.min(89.99, ph / RAD)); let q = null; try { q = c.fwd(lon, lat); } catch (_) {} if (!ok(q)) q = [mid[0] + (lon - (bb[0] + bb[2]) / 2) * (ll ? 1 : 111320), mid[1] + (lat - (bb[1] + bb[3]) / 2) * (ll ? 1 : 111320)]; return [q[0] * k * s, q[1] * k * s]; }; // loin de sa zone, une projection peut rendre n'importe quoi : un point au loin
        return {f, inv: (x, y) => { try { const q = c.inv(x / k / s, y / k / s); return ok(q) ? [q[0] * RAD, q[1] * RAD] : [NaN, NaN]; } catch (_) { return [NaN, NaN]; } }};
    }
    let libP = null;
    const loadLib = () => { if (lib()) return Promise.resolve(true); if (!hasDoc) return Promise.resolve(false); return (libP = libP || new Promise(ok => { const s = document.createElement('script'); s.src = 'assets/vendor/proj4/proj4.js?v=1'; s.onload = () => ok(!!lib()); s.onerror = () => { s.remove(); libP = null; ok(false); }; document.head.append(s); })); };
    /** avant de dessiner une carte : sa projection à soi est prête */
    async function ready(spec) { if (projOf(spec?.view?.projection) && !lib()) return loadLib(); return true; }

    /* ═════════ la barre des coordonnées ═════════ */
    const dms = (v, pos, neg) => { const a = Math.abs(v); let d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 600) / 10; if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; } return `${d}° ${String(m).padStart(2, '0')}′ ${s.toFixed(1).replace('.', ',')}″ ${v >= 0 ? pos : neg}`; };
    const SYSTEMS = [['deg', 'Degrés décimaux'], ['dms', 'Degrés, minutes, secondes'], ['l93', 'Lambert-93'], ['l2e', 'Lambert II étendu'], ['utm', 'UTM (zone d’après le lieu)'], ['carte', 'Projection de la carte']];
    const nfr = v => Math.round(v).toLocaleString('fr-FR');
    function coordText(sys, lon, lat, spec) {
        if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return '—'; lon = ((lon + 540) % 360) - 180;
        if (sys === 'dms') return `${dms(lat, 'N', 'S')}  ${dms(lon, 'E', T('O'))}`;
        if (sys === 'carte') { const p = projOf(spec?.view?.projection), c = p && conv(p.def); if (c) { const q = c.fwd(lon, lat); return q.every(Number.isFinite) ? `X ${nfr(q[0])} · Y ${nfr(q[1])}${p.code ? ` (EPSG:${p.code})` : ''}` : '—'; } sys = /lambert93/.test(spec?.view?.projection || '') ? 'l93' : 'deg'; }
        const key = sys === 'utm' ? `utm${Math.floor((lon + 180) / 6) + 1}` : sys, S = ['l93', 'l2e', 'utm'].includes(sys) ? Q2()?.crsOf?.(key) : null;
        if (S) { if (sys === 'utm' && lat < 0) { const c = S.fromLL(lon, -lat); return `X ${nfr(c[0])} · Y ${nfr(1e7 - c[1])} (UTM ${key.slice(3)} S)`; } const q = S.fromLL(lon, lat); return `X ${nfr(q[0])} · Y ${nfr(q[1])}${sys === 'utm' ? ` (UTM ${key.slice(3)} N)` : ''}`; }
        return `${lat.toFixed(5).replace('.', ',')} ; ${lon.toFixed(5).replace('.', ',')}`;
    }
    const PREF = 'genealogie-carte-libre';
    const pref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = p => { try { localStorage.setItem(PREF, JSON.stringify({...pref(), ...p})); } catch (_) {} };
    const okBox = b => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1];
    const reperes = () => (Array.isArray(pref().reperes) ? pref().reperes : []).filter(r => r && typeof r.name === 'string' && okBox(r.bbox)).slice(0, 100);
    const setReperes = l => setPref({reperes: l.filter(r => r && okBox(r.bbox)).slice(0, 100).map(r => ({name: String(r.name || '').slice(0, 60), bbox: r.bbox.map(v => Math.round(v * 1e6) / 1e6)}))});
    /** ce qu'on tape pour aller à un point : « 45,83 ; 1,26 », « 45.83, 1.26 » → [lon, lat] */
    function parsePoint(t) { const m = /^\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*(?:[;\s]|,\s)\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*$/.exec(String(t || '')); if (!m) return null; const la = Number(m[1].replace(',', '.')), lo = Number(m[2].replace(',', '.')); return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [lo, la] : null; }
    function goBox(tool, b) { const s = tool.spec(); s.view.bbox = b.slice(); tool.set(s); }
    function bar(tool) {
        const map = tool.el.querySelector('[data-cl-map]'); if (!map || tool.el.querySelector('.cso-bar')) return; const cur = SYSTEMS.some(s => s[0] === pref().coord) ? pref().coord : 'deg';
        const d = document.createElement('div'); d.className = 'cso-bar'; d.innerHTML = `<output data-cso-out aria-live="off" title="${esc(T('Position sous la souris ou le doigt'))}">—</output><select data-cso-sys aria-label="${esc(T('Système de coordonnées'))}">${SYSTEMS.map(([k, l]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
            ${tool.ro ? '' : `<form data-cso-go><input type="text" inputmode="text" maxlength="60" placeholder="${esc(T('Aller à : 45,83 ; 1,26'))}" aria-label="${esc(T('Aller à un point : latitude ; longitude'))}"></form><button type="button" class="cl-tb" data-cso-rep aria-haspopup="dialog">🔖 ${esc(T('Repères', {ctx: 'markers'}))}</button>`}`;
        map.after(d); const out = d.querySelector('output'), sel = d.querySelector('select'); let last = null;
        const paint = () => { out.textContent = last ? coordText(sel.value, last[0], last[1], (tool.live?.() || tool.spec())) : '—'; };
        const at = e => { const svg = map.querySelector('svg[data-carte-libre]'), m = svg?.getScreenCTM?.(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), v = (tool.live?.() || tool.spec()).view; const k = `${v.bbox}|${v.width}|${v.height}|${v.projection}|${!!lib()}`; if (at.k !== k) { at.k = k; at.pr = C().project(v.bbox, v.width, v.height, v.projection); } last = at.pr.inv(p.x, p.y); paint(); };
        let raf = 0; map.addEventListener('pointermove', e => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; at(e); }); }); map.addEventListener('pointerdown', at);
        sel.addEventListener('change', () => { setPref({coord: sel.value}); paint(); });
        d.querySelector('[data-cso-go]')?.addEventListener('submit', e => { e.preventDefault(); const i = e.target.querySelector('input'), p = parsePoint(i.value); if (!p) { A().toast?.(T('Écris la latitude puis la longitude, par exemple « 45,83 ; 1,26 ».'), 'error'); return; } const b = tool.spec().view.bbox, w = (b[2] - b[0]) / 2, h = (b[3] - b[1]) / 2; goBox(tool, [p[0] - w, p[1] - h, p[0] + w, p[1] + h]); last = p; paint(); });
        d.querySelector('[data-cso-rep]')?.addEventListener('click', () => run('reperes', tool));
        d.addEventListener('keydown', e => e.stopPropagation());
    }

    /* ═════════ les menus ═════════ */
    async function need() { if (ext.carteSortiesUi) return true; const ok = await root.LCNDA_LAZY?.load('carteSorties'); if (!ok || !ext.carteSortiesUi) { A().toast?.(T('Module pas chargé : réessaie dans un instant.'), 'error'); return false; } return true; }
    async function run(key, tool, spec) { if (['atlas', 'proj', 'ouvrir'].includes(key) && ext.modeSimple?.isOpen?.()) { A().toast?.(T('Cet outil avancé n’est pas dans le mode grand-parent.')); return null; } if (!(await need())) return null; try { return await ext.carteSortiesUi[key]?.(tool, spec || tool?.spec()); } catch (e) { console.error(e); A().toast?.(e.message || String(e), 'error'); return null; } }
    const TOOLS = [['cso-page', '🗞', 'Page de plusieurs cartes…', 'cartes, « où est-on ? », tableau, photo, texte', 'page'], ['cso-atlas', '📚', 'Atlas automatique…', 'une page par lieu, par village, par ferme…', 'atlas'], ['cso-qgs', '📂', 'Ouvrir un projet QGIS (.qgz, .qgs)…', 'ses calques et ses couleurs, avec la liste de ce qui ne passe pas', 'ouvrir'],
        ['cso-proj', '🌐', 'Projection à soi (code EPSG)…', 'un code ou une définition, pour tous les pays', 'proj'], ['cso-reperes', '🔖', 'Repères communs à mes cartes…', 'des endroits à retrouver d’une carte à l’autre', 'reperes'], ['cst-themes', '🎨', 'Thèmes de calques…', 'une vue qui garde aussi les couleurs et l’ordre', 'themes']];
    function install() {
        const CL = C(); if (install.done) return true; if (!CL?.addHook || !CL.hooks?.proj) return false; install.done = true;
        CL.addHook('proj', projHook); CL.addHook('prepare', ready);
        if (!hasDoc) return true;
        TOOLS.forEach(([k, icon, label, hint, fn]) => CL.registerTool(k, {label, icon, hint, run: (spec, {tool} = {}) => { if (tool) { if (fn === 'themes') ext.carteLibreSigUi?.openViews?.(tool); else run(fn, tool); } return null; }}));
        CL.registerExporter('cso-qgis', {label: 'Exporter vers QGIS', icon: '🗺', hint: 'un .zip : projet, données, liste de ce qui n’a pas pu être converti', run: (spec, o = {}) => run('versQgis', o.tool || C().current?.(), spec)});
        CL.registerExporter('cso-pdf', {label: 'PDF vectoriel avec calques…', icon: '📄', hint: 'net à toute taille, textes à chercher, calques à allumer', run: (spec, o = {}) => run('pdf', o.tool || C().current?.(), spec)});
        CL.onOpen(tool => { bar(tool); });
        CL.addHook('draw', tool => { const s = tool?.live?.() || tool?.spec?.(); if (s && projOf(s.view?.projection) && !lib()) loadLib().then(ok => { if (ok) tool.redraw?.(); }); });
        return true;
    }
    ext.carteSorties = {ready, loadLib, projOf, projString, DEF_OK, conv, projHook, need, run, coordText, dms, parsePoint, SYSTEMS, reperes, setReperes, pref, setPref, install};
    if (!install() && hasDoc) document.addEventListener('DOMContentLoaded', install, {once: true});
    if (typeof module !== 'undefined' && module.exports) module.exports = ext.carteSorties;
})();
