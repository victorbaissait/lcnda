/* LCNDA — 🖌 Carte à dessiner (« carte libre », façon logiciel de cartographie) : le MOTEUR et l'OUTIL.
 *  Maquette validée : docs/design/cartes-qgis.html (vue D : calques à gauche, carte au milieu, style à droite ; vues A–C pour le rendu).
 *
 *  API : window.LCNDA_EXT.carteLibre = {
 *    open(spec?, opts?) → la poignée de l'outil plein écran ({el, spec(), set(spec), close(), save()}) ;
 *        opts = {id?, name?, from?: {kind: 'map'|'minimap'|'diagram'|'diagram-tab'|'tool'|…}, onClose?, onSaved?(id), onCreated?(id)}
 *    render(spec, {width, height, dpr}) → Promise<{svg, width, height}> : rendu pur (aperçu, export, Animer, HTML…) ;
 *    renderSync(spec, {width, height, data?, tool?}) → svg : sans attendre (données déjà en mémoire, figées ou synchrones) ;
 *    registerSource(key, def)   def = {label, group, attribution, licence, url, needsNet, bbox?: true (dépend du cadre),
 *                                      async load(ctx) → GeoJSON FeatureCollection, loadSync?(ctx)} ; ctx = {bbox, params, layer, spec}
 *    registerTool(key, def)     def = {label, icon, run(spec, params) → spec' (ou Promise)} : géotraitement (zone, réunir, découper…)
 *    registerExporter(key, def) def = {label, icon, run(spec, opts)} ; opts = {name, tool?}
 *    registerPlacer(fn)         async fn(features, {params, spec, layer}) → features : placer un événement à l'adresse (agent DONNÉES)
 *    sources, tools, exporters  : les registres (objets clé → def), lisibles ;
 *    collect(spec) → Promise<{[idCalque]: FeatureCollection}> : les données de chaque calque (pour figer : spec.frozen = {at, data}) ;
 *    exportAs(fmt 'svg'|'png'|'pdf', spec, {name, dpr, download}) → Promise<Blob> ;
 *    newSpec({bbox, title, points?, place?}) → une Spec prête ; sample() → la Spec d'exemple (ville fictive) ;
 *    fromMap(), fromMiniMap(ctl), fromDiagram(spec, name) : la Spec pré-remplie depuis la Carte, une petite carte, une carte des diagrammes ;
 *    PRESETS, presets() (avec mes styles), breaks(valeurs, n), project(bbox, W, H, type), scaleBar(mpp, W), current() }
 *
 *  Spec = {v: 1, kind: 'carte-libre', title, subtitle, view: {bbox: [ouest, sud, est, nord] | place, projection: 'auto'|'mercator', width, height},
 *          theme: {bg, fond, fondImage, land, ink, water, park, acc, labelColor, font, weight, italic, caps, ls, halo},
 *          layers: [{id, type: 'source'|'points'|'heat'|'hex'|'text'|'annotation'|'image', name, source?, params?, where?, style: {…},
 *                    visible, locked, opacity, blend, data?}]   (du FOND vers le DESSUS : l'ordre du dessin ; la liste les montre à l'envers),
 *          deco: {visible, locked, opacity, legend: {show, x, y, title}, scale: {show, x, y}, north: {show, x, y}, title: {show, x, y}},
 *          preset, linked: true|false, frozen?: {at, data: {[idCalque]: FeatureCollection}} }
 *   · positions (textes, légende…) en pixels du cadre view.width × view.height ; la cible d'une annotation en degrés (elle suit la carte) ;
 *   · une couleur vide (null) dans le style d'un calque = la couleur du style tout fait (theme) : changer de style recolore tout ;
 *   · 🗂 L.store = {set, map} : les lignes du calque sont rangées à part (lib/cartes_separees.php) ; l'API des lignes, du classeur et des
 *     réglages communs est en tête de heritage-cartes-separees.js (LCNDA_EXT.cartesSep) ; en mémoire, L.data reste comme avant ;
 *   · « frozen » existe → ses données servent telles quelles (rien n'est relu dans la base).
 *  Stockée comme un diagramme (lib/diagrams.php, sorte « cartelibre ») : onglet 📈 Diagrammes, Graphiques → Mes diagrammes, Listes →
 *  🛠️ Outils de modification → 🖌 Cartes à dessiner. Réglages : genealogie-carte-libre {styles: [mes styles], open: {sections ouvertes}}.
 *  Textes : assets/i18n/src/carte-libre.tsv. Essai : tests/test-carte-libre.js. Styles : assets/css/carte-libre.css.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
    const f1 = v => Math.round(v * 10) / 10, f2 = v => Math.round(v * 100) / 100;
    const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const KIND = 'cartelibre', PREF = 'genealogie-carte-libre';
    const readPref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const writePref = p => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) {} };
    let uidSeq = 0;
    const uid = p => `${p}${Date.now().toString(36).slice(-4)}${(++uidSeq).toString(36)}`;

    /* ═════════ Polices : la liste commune de l'app (assets/js/app-fonts.js) ═════════ */
    const FONT_FALLBACK = {georgia: 'Georgia,"Times New Roman",serif', times: '"Times New Roman",Times,serif', garamond: 'Garamond,"EB Garamond",Georgia,serif', palatino: '"Palatino Linotype",Palatino,"Book Antiqua",serif', helvetica: 'Helvetica,Arial,sans-serif', trebuchet: '"Trebuchet MS",Arial,sans-serif', verdana: 'Verdana,Geneva,Arial,sans-serif', courier: '"Courier New",Courier,monospace', system: 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif'};
    const fontStack = k => { const F = root.LCNDA_FONTS; const s = F?.stack?.(k) || FONT_FALLBACK[k] || (k && /[,"]/.test(k) ? String(k).replace(/[<>;{}]/g, '') : ''); return s || FONT_FALLBACK.georgia; };

    /* ═════════ Styles tout faits (D2) ═════════ */
    const PRESETS = {
        creme: {label: 'Papier crème et rouge', bg: '#f6efe1', fond: 'papier', land: '#fffaf1', ink: '#262626', water: '#f3a5c6', labelColor: '#d8468b', park: '#dbe4c6', acc: '#d7301f', font: 'georgia', weight: 400, italic: true, halo: 'halo'},
        encre: {label: 'Encre noire', bg: '#ffffff', fond: 'uni', land: '#ffffff', ink: '#000000', water: '#c9ced6', labelColor: '#000000', park: '#e7e7e7', acc: '#000000', font: 'times', weight: 400, italic: true, halo: 'halo'},
        nuit: {label: 'Nuit', bg: '#0f1626', fond: 'uni', land: '#17213a', ink: '#c9d4e8', water: '#2b5b8f', labelColor: '#8fc3ff', park: '#1f3a30', acc: '#ffc94a', font: 'helvetica', weight: 400, italic: false, halo: 'halo'},
        pastel: {label: 'Pastel', bg: '#fbf6f0', fond: 'quadrille', land: '#fffdf9', ink: '#7d8398', water: '#a9d6e5', labelColor: '#4b93ad', park: '#cfe8c4', acc: '#e0789f', font: 'trebuchet', weight: 400, italic: true, halo: 'halo'},
        ancienne: {label: 'Carte ancienne', bg: '#eadcb8', fond: 'papier', land: '#f3e7c9', ink: '#4a3520', water: '#9fb7b0', labelColor: '#5b4026', park: '#c9c79a', acc: '#8b2e16', font: 'garamond', weight: 400, italic: true, halo: 'halo'},
        marine: {label: 'Bleu marine', bg: '#ffffff', fond: 'uni', land: '#f2f5fa', ink: '#14274e', water: '#9cc3e6', labelColor: '#1d4f91', park: '#d6e4d0', acc: '#14274e', font: 'palatino', weight: 400, italic: false, halo: 'halo'},
        craie: {label: 'Craie sur ardoise', bg: '#24352d', fond: 'uni', land: '#2d4238', ink: '#eef2e8', water: '#5f8a8b', labelColor: '#cfe3d4', park: '#3d5a46', acc: '#f6d365', font: 'trebuchet', weight: 400, italic: false, halo: 'aucun'},
        journal: {label: 'Journal (noir et rouge)', bg: '#fdfcf8', fond: 'uni', land: '#fdfcf8', ink: '#1b1b1b', water: '#d9dde2', labelColor: '#1b1b1b', park: '#eceae2', acc: '#c8102e', font: 'helvetica', weight: 700, italic: false, halo: 'halo'},
        aquarelle: {label: 'Aquarelle', bg: '#fbfaf6', fond: 'papier', land: '#fffefa', ink: '#55606e', water: '#8ec5e8', labelColor: '#3a7fb0', park: '#b9dca8', acc: '#e07a3f', font: 'georgia', weight: 400, italic: true, halo: 'halo'},
        automne: {label: 'Automne', bg: '#f7efe3', fond: 'quadrille', land: '#fbf6ee', ink: '#4e3b2a', water: '#b9cfd6', labelColor: '#8a5a2b', park: '#e3cf9e', acc: '#b4521c', font: 'palatino', weight: 400, italic: true, halo: 'halo'},
    };
    const THEME_KEYS = ['bg', 'fond', 'land', 'ink', 'water', 'labelColor', 'park', 'acc', 'font', 'weight', 'italic', 'halo'];
    const myStyles = () => { const s = readPref().styles; return Array.isArray(s) ? s.filter(x => x && typeof x === 'object' && x.key && x.theme) : []; };
    /** tous les styles : les tout faits, puis les miens (« Garder comme mon style ») */
    const presets = () => ({...PRESETS, ...Object.fromEntries(myStyles().map(m => [m.key, {...m.theme, label: m.label, mine: true}]))});
    const themeOf = key => { const p = presets()[key] || PRESETS.creme; const o = {}; THEME_KEYS.forEach(k => { o[k] = p[k]; }); return {...o, caps: false, ls: 0}; };

    /* ═════════ Couleurs et sortes d'événements ═════════ */
    const SWATCHES = ['#d7301f', '#e8590c', '#f2a900', '#2a9d8f', '#1d6fb8', '#7b4bb7', '#d8468b', '#f3a5c6', '#262626', '#6b6b6b', '#c9ced6', '#ffffff', '#f6efe1', '#dbe4c6', '#a9d6e5', '#0f1626'];
    const CATS = {naiss: ['Naissance', 'rond', '#2a9d8f'], mar: ['Mariage', 'losange', '#7b4bb7'], dom: ['Domicile (recensement)', 'carre', null], dec: ['Décès', 'triangle', 'ink'], autre: ['Autre événement', 'etoile', '#8a8f99']};
    const CAT_OF = {BIRT: 'naiss', CHR: 'naiss', BAPM: 'naiss', MARR: 'mar', MARB: 'mar', MARC: 'mar', ENGA: 'mar', DEAT: 'dec', BURI: 'dec', CREM: 'dec', RESI: 'dom', CENS: 'dom'};
    const catOfTag = t => CAT_OF[String(t || '').toUpperCase()] || 'autre';
    const SHAPES = [['rond', '●'], ['carre', '■'], ['losange', '◆'], ['triangle', '▲'], ['etoile', '★']];
    const MODES = [['points', 'Un point par événement'], ['prop', 'Points proportionnels'], ['cat', 'Couleurs par catégorie'], ['tranches', 'Tranches (calculées toutes seules)']];
    const BLENDS = [['normal', 'Normale'], ['multiply', 'Produit (assombrit)'], ['screen', 'Superposition claire'], ['overlay', 'Incrustation'], ['darken', 'Plus foncé'], ['color-burn', 'Densité couleur']];
    const TYPE_ICON = {source: '🗺', points: '📍', heat: '🔥', hex: '⬡', text: 'T', annotation: '↷', image: '🖼'};

    /* ═════════ Les registres ═════════ */
    const sources = {}, tools = {}, exporters = {}, placers = [];
    const dataCache = new Map(); // clé → {fc} | {promise} | {error}
    function registerSource(key, def) {
        key = String(key || '').trim(); if (!key || !def || (typeof def.load !== 'function' && typeof def.loadSync !== 'function')) throw new Error('registerSource : clé et load() obligatoires');
        sources[key] = {label: key, group: 'Autres', attribution: '', licence: '', url: '', needsNet: false, ...def, key};
        for (const k of [...dataCache.keys()]) if (k.startsWith(key + '|')) dataCache.delete(k);
        return sources[key];
    }
    function registerTool(key, def) { if (!key || typeof def?.run !== 'function') throw new Error('registerTool : clé et run() obligatoires'); tools[key] = {label: key, icon: '🧰', ...def, key}; return tools[key]; }
    function registerExporter(key, def) { if (!key || typeof def?.run !== 'function') throw new Error('registerExporter : clé et run() obligatoires'); exporters[key] = {label: key, icon: '⤓', ...def, key}; return exporters[key]; }
    /** crochet : fn(poignée, opts) à chaque ouverture de l'outil (heritage-carte-libre-export.js y pose « 📤 Envoyer vers… » et « 🔗 Liée / 📌 Figée ») */
    const openHooks = [];
    function onOpen(fn) { if (typeof fn === 'function' && !openHooks.includes(fn)) openHooks.push(fn); return () => { const i = openHooks.indexOf(fn); if (i >= 0) openHooks.splice(i, 1); }; }
    /** crochets de la vague 2 « outils et données » (heritage-carte-libre-outils.js), tous facultatifs — addHook(sorte, x) :
     *  filter fn(fc, L, ctx) → fc : filtrer / transformer les données d'un calque au moment du dessin (ctx = {spec, tool, dataOf(idCalque)}) ;
     *  styler fn(L, features, ctx) → null | {fill(f), size(f), shape(f), label(f), title(f), tip(groupe), legend: [lignes]} : couleurs par valeur,
     *    étiquettes, bulles ; overlay fn(spec, ctx) → svg posé par-dessus (l'année lue…) ; prepare async fn(spec) avant collect (fonds à charger) ;
     *  panel fn(ctx) → html : des sections en plus du panneau de style (leurs champs data-cl-k passent par apply : style.*, params.*, calendar.*, time.*) ;
     *  command [clé, fn(poignée, bouton, {sel})] : un data-cl-cmd en plus ; layerAction {key, icon, label} : un bouton sous la liste des calques ;
     *  draw fn(poignée) : après chaque dessin de la carte dans l'outil ;
     *  hide fn(L, spec, proj) → true : ne pas dessiner ce calque maintenant (visibilité selon le zoom, heritage-carte-libre-sig.js) ;
     *  layer fn(svg, L, features, ctx) → svg : le dessin d'un calque (sans ses noms) repris ou complété : effets, formes inversées, densité,
     *    petites barres ; ctx = {spec, th, pr, W, H, u, defs, legend, tool, centroidOf, shapeAt} (heritage-carte-styles.js) ;
     *  label fn(candidat, entité, L, ctx) : un nom avant sa pose ; pin = [x, y] (placé à la main), under(x, y, ancre) → svg (masque, ligne de
     *    rappel), key (déplaçable à la souris), avoid (nom courbe qui évite les autres) ;
     *  proj fn(type, cadre, sudEnHaut) → {f(λ, φ) → [x, y], inv(x, y) → [λ, φ]} (radians) | null : une projection en plus (heritage-carte-sorties-proj.js) ;
     *  un styler peut aussi donner, par entité : stroke(f), width(f), opacity(f), rotate(f), text(f) → style du nom, marker(f) → couleur de flèche, defs. */
    const hooks = {filter: [], styler: [], overlay: [], prepare: [], panel: [], command: {}, layerAction: [], draw: [], hide: [], addItem: [], layer: [], label: [], proj: []};
    function addHook(kind, x) {
        if (kind === 'command') { if (Array.isArray(x) && x[0] && typeof x[1] === 'function') hooks.command[x[0]] = x[1]; return; }
        if (kind === 'layerAction') { if (x?.key && !hooks.layerAction.some(a => a.key === x.key)) hooks.layerAction.push(x); return; }
        if (kind === 'addItem') { if (x?.key && typeof x.run === 'function' && !hooks.addItem.some(a => a.key === x.key)) hooks.addItem.push(x); return; } // en tête du menu « ＋ Calque ▾ » : {key, icon, label, help, run(poignée, ancre)}
        if (hooks[kind] && typeof x === 'function' && !hooks[kind].includes(x)) hooks[kind].push(x);
    }
    const runFilters = (fc, L, ctx) => { let out = fc; for (const fn of hooks.filter) { try { const r = fn(out, L, ctx); if (r && Array.isArray(r.features)) out = r; } catch (e) { console.error(e); } } return out; };
    const stylerOf = (L, feats, ctx) => { for (const fn of hooks.styler) { try { const r = fn(L, feats, ctx); if (r) return r; } catch (e) { console.error(e); } } return null; };
    function registerPlacer(fn) { if (typeof fn === 'function' && !placers.includes(fn)) placers.push(fn); return () => { const i = placers.indexOf(fn); if (i >= 0) placers.splice(i, 1); }; }

    /* ═════════ Géométrie ═════════ */
    const FC = features => ({type: 'FeatureCollection', features: features || []});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    /** la projection : équirectangulaire corrigée (cos de la latitude, juste à l'échelle d'une ville ou d'une région) ou Mercator ; cadre « contenu » */
    function project(bbox, W, H, type = 'auto', pad = 0) {
        let [w, s, e, n] = (Array.isArray(bbox) && bbox.length === 4 ? bbox : [-5, 41, 10, 51.5]).map(Number);
        if (!(e > w)) e = w + .01; if (!(n > s)) n = s + .01;
        if (type && !['auto', 'mercator', 'equirect'].includes(type) && ext.diagramCartes?.makeProj) { try { const o = projectOther([w, s, e, n], W, H, type, pad); if (o) return o; } catch (_) {} }
        const lat0 = (s + n) / 2, lon0 = (w + e) / 2, c0 = Math.cos(lat0 * Math.PI / 180), merc = type === 'mercator' || (type === 'auto' && n - s > 12);
        const my = lat => 180 / Math.PI * Math.log(Math.tan(Math.PI / 4 + clamp(lat, -85, 85) * Math.PI / 360));
        const iy = y => 360 / Math.PI * Math.atan(Math.exp(y * Math.PI / 180)) - 90;
        const X = lon => (merc ? lon : (lon - lon0) * c0), Y = lat => (merc ? my(lat) : lat);
        const x0 = X(w), x1 = X(e), y0 = Y(s), y1 = Y(n);
        const k = Math.min((W - 2 * pad) / Math.max(1e-9, x1 - x0), (H - 2 * pad) / Math.max(1e-9, y1 - y0));
        const ox = W / 2 - k * (x0 + x1) / 2, oy = H / 2 + k * (y0 + y1) / 2;
        const p = (lon, lat) => [ox + k * X(lon), oy - k * Y(lat)];
        const inv = (x, y) => { const xx = (x - ox) / k, yy = (oy - y) / k; return [merc ? xx : xx / c0 + lon0, merc ? iy(yy) : yy]; };
        const mpp = (merc ? 111320 * Math.cos(lat0 * Math.PI / 180) : 111320) / k; // mètres par pixel au centre
        const view = [...inv(0, H), ...inv(W, 0)]; // ce qu'on voit vraiment (plus large que bbox d'un côté)
        return {p, inv, k, mpp, W, H, view, merc, type: merc ? 'mercator' : 'equirect'};
    }
    /** ⌗ une autre projection de l'app (Lambert-93, Lambert conique, Cassini, Bonne…), celles des cartes des diagrammes (makeProj) */
    function projectOther(bb, W, H, type, pad) {
        // « ortho@3,46 » : le globe centré sur 3° E, 46° N (🌍 Choix de la projection, heritage-carte-libre-qgis3.js) ; « …/sud » : ⬇ Sud en haut
        const south = /\/sud$/.test(String(type)), t0 = String(type).replace(/\/sud$/, '');
        const m = /^([a-z0-9]+)@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/i.exec(t0), kind0 = m ? m[1] : t0, kind = kind0 === 'auto' || !kind0 ? 'equirect' : kind0;
        let P = null; for (const fn of hooks.proj) { P = fn(t0, bb, south); if (P) break; }
        P = P || ext.diagramCartes.makeProj(m ? {kind, lon: +m[2], lat: +m[3], south} : {kind, south}, bb); const R = Math.PI / 180; if (!P?.f || !P?.inv) return null;
        const lam0 = (m ? +m[2] : (bb[0] + bb[2]) / 2) * R, phi0 = (m ? +m[3] : Math.max(-89, Math.min(89, (bb[1] + bb[3]) / 2))) * R;
        const ok2 = q => Number.isFinite(q[0]) && Number.isFinite(q[1]);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const grow = q => { if (!ok2(q)) return; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); };
        if (P.outline && bb[2] - bb[0] >= 359) P.outline().forEach(grow); // tout le globe : le disque entier
        else for (let i = 0; i <= 16; i++) for (const [lo, la] of [[bb[0] + (bb[2] - bb[0]) * i / 16, bb[1]], [bb[0] + (bb[2] - bb[0]) * i / 16, bb[3]], [bb[0], bb[1] + (bb[3] - bb[1]) * i / 16], [bb[2], bb[1] + (bb[3] - bb[1]) * i / 16]]) grow(P.f(lo * R, la * R));
        if (!(x1 > x0) || !(y1 > y0)) return null;
        const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)), ox = W / 2 - k * (x0 + x1) / 2, oy = H / 2 + k * (y0 + y1) / 2;
        // un globe : ce qui est derrière l'horizon est posé sur le bord du disque (jamais de NaN dans le dessin)
        const onLimb = (l, f) => { const dl = l - lam0, th = Math.atan2(Math.sin(dl) * Math.cos(f), Math.cos(phi0) * Math.sin(f) - Math.sin(phi0) * Math.cos(f) * Math.cos(dl)), d = 89.9 * R;
            const fd = Math.asin(Math.sin(phi0) * Math.cos(d) + Math.cos(phi0) * Math.sin(d) * Math.cos(th)); return P.f(lam0 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(phi0), Math.cos(d) - Math.sin(phi0) * Math.sin(fd)), fd); };
        const p = (lon, lat) => { let q = P.f(lon * R, lat * R); if (P.globe && !ok2(q)) q = onLimb(lon * R, lat * R); return [ox + k * q[0], oy - k * q[1]]; };
        const inv0 = (x, y) => { const q = P.inv((x - ox) / k, (oy - y) / k); return [q[0] / R, q[1] / R]; };
        // hors de la carte (un coin autour d'un globe ou d'un planisphère) : le point du bord le plus proche, vers le centre
        const inv = (x, y) => { const q = inv0(x, y); if (ok2(q)) return q; let lo = 0, hi = 1, best = inv0(W / 2, H / 2);
            for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2, q2 = inv0(W / 2 + (x - W / 2) * t, H / 2 + (y - H / 2) * t); if (ok2(q2)) { lo = t; best = q2; } else hi = t; } return best; };
        const c = inv(W / 2, H / 2), c2 = inv(W / 2 + 10, H / 2), r = Math.PI / 180, hv = Math.sin((c2[1] - c[1]) * r / 2) ** 2 + Math.cos(c[1] * r) * Math.cos(c2[1] * r) * Math.sin((c2[0] - c[0]) * r / 2) ** 2;
        const mpp = 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(hv))) / 10 || 1;
        const cs = [inv(0, 0), inv(W, 0), inv(0, H), inv(W, H), inv(W / 2, 0), inv(W / 2, H), inv(0, H / 2), inv(W, H / 2)].filter(ok2);
        let view = cs.length ? [Math.min(...cs.map(q => q[0])), Math.min(...cs.map(q => q[1])), Math.max(...cs.map(q => q[0])), Math.max(...cs.map(q => q[1]))] : bb.slice();
        if (!(view[2] - view[0] > 1e-9 && view[3] - view[1] > 1e-9) || (P.outline && bb[2] - bb[0] >= 359)) view = bb.slice(); // tout le globe : tout peut se voir
        // ✨ une projection de d3 (interrompue, en solide) : les contours et les traits coupés aux interruptions (jamais un trait à travers le vide)
        const toFlat = c => { const a = new Float64Array(c.length * 2); c.forEach((q, i) => { a[2 * i] = +q[0]; a[2 * i + 1] = +q[1]; }); return a; };
        const piece = (a, close) => { let d = ''; for (let i = 0; i + 1 < a.length; i += 2) d += (i ? 'L' : 'M') + f1(ox + k * a[i]) + ' ' + f1(oy - k * a[i + 1]); return d && close ? d + 'Z' : d; };
        const cutD = P.d3 && P.cut ? {ring: c => P.cut(toFlat(c)).map(a => piece(a, true)).join(''), line: c => (P.cutLine ? P.cutLine(toFlat(c)).map(a => piece(a, false)).join('') : '')} : null;
        return {p, inv, k, mpp, W, H, view, merc: false, type, south, cutD};
    }
    const NICE = [1, 2, 5];
    /** l'échelle graphique : une longueur ronde (1, 2, 5 × 10ⁿ m) d'environ un cinquième de la largeur */
    function scaleBar(mpp, W) {
        const target = W / 5 * mpp; let best = 1;
        for (let e = 0; e < 8; e++) for (const m of NICE) { const v = m * 10 ** e; if (v <= target) best = v; }
        const px = best / mpp, label = best >= 1000 ? `${f2(best / 1000).toLocaleString('fr-FR')} km` : `${best} m`;
        return {m: best, px, label, half: best / 2 >= 1000 ? `${f2(best / 2000).toLocaleString('fr-FR')} km` : `${best / 2} m`};
    }
    const ringD = (ring, pr) => { if (pr.cutD) return pr.cutD.ring(ring).replace(/Z$/, ''); let d = ''; for (let i = 0; i < ring.length; i++) { const q = pr.p(ring[i][0], ring[i][1]); d += (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1]); } return d; };
    const lineD = (coords, pr) => (pr.cutD ? pr.cutD.line(coords) : ringD(coords, pr));
    const geomBox = g => { let b = [Infinity, Infinity, -Infinity, -Infinity]; const walk = c => { if (typeof c[0] === 'number') { if (c[0] < b[0]) b[0] = c[0]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[1] > b[3]) b[3] = c[1]; } else c.forEach(walk); }; if (g?.coordinates) walk(g.coordinates); return b; };
    const boxHit = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    const inRing = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const inPoly = (pt, poly) => inRing(pt, poly[0]) && !poly.slice(1).some(h => inRing(pt, h));
    const inGeom = (pt, g) => (g?.type === 'Polygon' ? inPoly(pt, g.coordinates) : g?.type === 'MultiPolygon' ? g.coordinates.some(p => inPoly(pt, p)) : false);
    const ringCentroid = r => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; } if (!a) return r[0]; return [x / (3 * a), y / (3 * a)]; };
    const centroidOf = g => { if (g.type === 'Point') return g.coordinates; if (g.type === 'Polygon') return ringCentroid(g.coordinates[0]); if (g.type === 'MultiPolygon') { let best = null, ba = -1; g.coordinates.forEach(p => { const b = geomBox({coordinates: p}); const a = (b[2] - b[0]) * (b[3] - b[1]); if (a > ba) { ba = a; best = p; } }); return ringCentroid(best[0]); } if (g.type === 'LineString') return g.coordinates[Math.floor(g.coordinates.length / 2)]; if (g.type === 'MultiLineString') return g.coordinates[0][Math.floor(g.coordinates[0].length / 2)]; return null; };
    function shapeAt(x, y, r, sh, attr) {
        switch (sh) {
        case 'carre': return `<rect x="${f1(x - r * .88)}" y="${f1(y - r * .88)}" width="${f1(r * 1.76)}" height="${f1(r * 1.76)}" ${attr}/>`;
        case 'losange': return `<path d="M${f1(x)} ${f1(y - r * 1.2)}L${f1(x + r * 1.2)} ${f1(y)}L${f1(x)} ${f1(y + r * 1.2)}L${f1(x - r * 1.2)} ${f1(y)}Z" ${attr}/>`;
        case 'triangle': return `<path d="M${f1(x)} ${f1(y - r * 1.25)}L${f1(x + r * 1.15)} ${f1(y + r * .85)}L${f1(x - r * 1.15)} ${f1(y + r * .85)}Z" ${attr}/>`;
        case 'etoile': { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .55 : r * 1.35; d += (i ? 'L' : 'M') + f1(x + rr * Math.cos(a)) + ' ' + f1(y + rr * Math.sin(a)); } return `<path d="${d}Z" ${attr}/>`; }
        case 'fleche': return `<path d="M${f1(x)} ${f1(y - r * 1.6)}L${f1(x + r * .95)} ${f1(y - r * .1)}L${f1(x + r * .35)} ${f1(y - r * .1)}L${f1(x + r * .35)} ${f1(y + r * 1.5)}L${f1(x - r * .35)} ${f1(y + r * 1.5)}L${f1(x - r * .35)} ${f1(y - r * .1)}L${f1(x - r * .95)} ${f1(y - r * .1)}Z" ${attr}/>`;
        default: return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(.3, r))}" ${attr}/>`;
        }
    }
    /** des tranches « rondes » calculées toutes seules (A1) : les bornes hautes de n classes, d'après les valeurs (quantiles arrondis) */
    function breaks(values, n = 5) {
        const v = values.map(Number).filter(x => Number.isFinite(x) && x > 0).sort((a, b) => a - b); if (!v.length) return [1];
        const uniq = [...new Set(v)]; if (uniq.length <= n) return uniq;
        const nice = x => { if (x <= 10) return Math.round(x); const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return Math.round((m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p); };
        const out = []; for (let i = 1; i < n; i++) { const q = v[Math.min(v.length - 1, Math.floor(i * v.length / n))]; const b = nice(q); if (!out.length || b > out[out.length - 1]) out.push(b); }
        const max = v[v.length - 1]; if (!out.length || out[out.length - 1] < max) out.push(max);
        return out;
    }
    /** les tranches tapées à la main (« 1, 3, 6, 12 ») ou calculées */
    const breaksOf = (style, values, n = 5) => { const typed = String(style?.breaks ?? '').split(/[;,\s]+/).map(Number).filter(x => Number.isFinite(x) && x > 0); return typed.length ? [...new Set(typed)].sort((a, b) => a - b) : breaks(values, n); };
    const classOf = (v, br) => { for (let i = 0; i < br.length; i++) if (v <= br[i]) return i; return br.length - 1; };
    const rangeLabels = br => br.map((b, i) => { const lo = i ? br[i - 1] + 1 : 1; return i === br.length - 1 && br.length > 1 ? T('{n} et plus', {n: lo}) : lo === b ? String(b) : T('{a} à {b}', {a: lo, b}); });

    /* ═════════ Données ═════════ */
    const srcOf = L => (L.type === 'text' || L.type === 'annotation' || L.type === 'image' || ((L.data || L.store) && !L.source) ? null : L.source ||(L.type === 'source' ? 'demo' : 'famille'));
    const baseKey = (key, L) => `${key}|${JSON.stringify(L.params || {})}`;
    /** une source dépend du cadre sauf si elle dit bbox: false (les miennes, toutes en mémoire) */
    /** un calque peut garder son propre cadre (params.bbox : 🏙 une ville) : il ne redemande rien quand on bouge la carte */
    const pinBox = L => { const b = L?.params?.bbox; return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3] ? b.slice() : null; };
    const cacheKey = (key, L, spec) => { const def = sources[key]; const bb = def?.bbox === false || pinBox(L) ? '' : (spec.view?.bbox || []).map(x => x.toFixed(4)).join(','); return `${baseKey(key, L)}|${bb}`; };
    const lastGood = new Map(), staleIds = new Set(); // clé sans cadre → les dernières données (montrées pendant qu'on recharge après un déplacement)
    /** ctx = {bbox, view, width, params, options (= params), insee, layer, spec} */
    const ctxOf = (L, spec) => ({bbox: pinBox(L) || spec.view?.bbox?.slice(), view: clone(spec.view), width: spec.view?.width, params: clone(L.params || {}), options: clone(L.params || {}), insee: L.params?.insee || '', layer: clone(L), spec});
    /** les données d'un calque, sans attendre : figées, posées dans le calque, déjà en mémoire, ou synchrones ; sinon null (et lancées) */
    const SEP = () => ext.cartesSep;
    const farStore = (L, spec) => (SEP() ? (spec.frozen?.store?.[L.id] || (!L.source && L.store) || null) : null);
    function dataSync(L, spec, extra) {
        if (extra && extra[L.id]) return extra[L.id];
        if (spec.frozen?.data?.[L.id]) return spec.frozen.data[L.id];
        if (L.data?.features) return L.data;
        const far = farStore(L, spec); if (far) return SEP().storeSync(far); // 🗂 lignes rangées à part (heritage-cartes-separees.js), pas encore lues : demandées
        const key = srcOf(L); if (!key) return null;
        const def = sources[key]; if (!def) return null;
        const ck = cacheKey(key, L, spec), hit = dataCache.get(ck), due = !!hit?.retry && Date.now() > hit.retry;
        if (hit?.fc && !due) return hit.fc;
        if (def.loadSync) { try { const fc = def.loadSync(ctxOf(L, spec)); if (fc) { dataCache.set(ck, {fc}); return fc; } } catch (e) { console.error(e); } }
        if (!hit || due) { if (due) dataCache.delete(ck); loadLayer(L, spec).catch(() => {}); if (due && hit.fc) { staleIds.add(L.id); return hit.fc; } }
        const old = lastGood.get(baseKey(key, L)); if (old) staleIds.add(L.id);
        return old || null;
    }
    async function loadLayer(L, spec) {
        if (spec.frozen?.data?.[L.id]) return spec.frozen.data[L.id];
        if (L.data?.features) return L.data;
        const far = farStore(L, spec); if (far) return SEP().storeLoad(far);
        const key = srcOf(L); if (!key) return null;
        const def = sources[key]; if (!def) throw new Error(T('Source inconnue : {k}', {k: key}));
        const ck = cacheKey(key, L, spec), hit = dataCache.get(ck);
        if (hit?.fc) return hit.fc; if (hit?.promise) return hit.promise;
        const ctx = ctxOf(L, spec);
        const promise = (async () => { let fc = def.loadSync ? def.loadSync(ctx) : await def.load(ctx); fc = fc && Array.isArray(fc.features) ? fc : FC([]);
                // une source qui n'a pas pu répondre (site très demandé, pas de connexion) : on garde ce qu'on montrait, et on redemandera plus tard
                const old = lastGood.get(baseKey(key, L));
                const retry = Date.now() + 60000;
                if (!fc.features.length && fc.notice && old?.features?.length) { const keep = {...old, notice: fc.notice}; dataCache.set(ck, {fc: keep, retry}); return keep; }
                if (!fc.features.length && fc.notice) { dataCache.set(ck, {fc, retry}); return fc; }
                dataCache.set(ck, {fc}); lastGood.set(baseKey(key, L), fc); if (dataCache.size > 80) dataCache.delete(dataCache.keys().next().value); return fc; })()
            .catch(e => { dataCache.set(ck, {error: e.message || String(e), fc: FC([])}); throw e; });
        dataCache.set(ck, {promise});
        return promise;
    }
    /** les données de chaque calque (pour figer, pour l'export) */
    async function collect(spec) {
        spec = normalize(spec); const out = {};
        for (const fn of hooks.prepare) { try { await fn(spec); } catch (e) { console.error(e); } }
        await Promise.all(spec.layers.map(async L => { if (!srcOf(L) && !L.data && !L.store) return; try { const fc = await loadLayer(L, spec); if (fc) out[L.id] = fc; } catch (_) { out[L.id] = FC([]); } }));
        return out;
    }
    /** ce qui n'a pas marché (erreur) ou ce que la source fait savoir (fc.notice : hors ligne, consultation, cadre trop grand…) */
    const dataError = (L, spec) => { const key = srcOf(L); if (!key || spec.frozen?.data?.[L.id] || L.data) return ''; const h = dataCache.get(cacheKey(key, L, spec)); return h?.error || h?.fc?.notice?.text || ''; };
    const isPointSource = d => !!d && (d.kind === 'points' || d.points || ['famille', 'inline', 'demo-lieux'].includes(d.key));
    /** l'étendue propre d'un calque [o, s, e, n] (ses données, ou fc.bbox quand la source le donne) ; null s'il n'en a pas :
     *  texte, image, ou source qui dépend du cadre (communes et départements coupés au cadre, OpenStreetMap, vieille carte en fond) */
    const extMem = new WeakMap();
    function layerExtent(L, fc, v = null) {
        if (!fc || !L || ['text', 'annotation'].includes(L.type)) return null;
        if (L.type === 'image') { const g = L.style?.georef; if (g?.m && g.w && g.h) { const cs = [[0, 0], [g.w, 0], [0, g.h], [g.w, g.h]].map(([x, y]) => [g.m[0] * x + g.m[1] * y + g.m[2], g.m[3] * x + g.m[4] * y + g.m[5]]); return [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))]; } return Array.isArray(L.style?.bbox) && L.style.bbox.length === 4 ? L.style.bbox.slice() : null; }
        if (Array.isArray(fc.bbox) && fc.bbox.length === 4 && fc.bbox.every(Number.isFinite) && fc.bbox[2] > fc.bbox[0]) return fc.bbox.slice();
        let b = extMem.get(fc); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity];
        for (const f of fc.features || []) { const g = geomBox(f.geometry); if (g[0] < b[0]) b[0] = g[0]; if (g[1] < b[1]) b[1] = g[1]; if (g[2] > b[2]) b[2] = g[2]; if (g[3] > b[3]) b[3] = g[3]; } extMem.set(fc, b); }
        if (!(b.every(Number.isFinite) && Math.abs(b[0]) <= 540 && Math.abs(b[1]) <= 90)) return null;
        // une source coupée au cadre (communes, départements, OpenStreetMap…) : son étendue compte seulement si ses données tiennent
        // dans le cadre demandé sans toucher le bord (toute la France vue de loin) ; sinon elle n'a pas d'étendue propre
        const key = srcOf(L); if (key && sources[key]?.bbox === true) { if (!Array.isArray(v)) return null; const w = v[2] - v[0], h = v[3] - v[1], big = [v[0] - w * .5, v[1] - h * .5, v[2] + w * .5, v[3] + h * .5], e = Math.max(w, h) * .02;
            if (!(b[0] > big[0] + e && b[1] > big[1] + e && b[2] < big[2] - e && b[3] < big[3] - e)) return null; }
        return b.slice();
    }
    /** un cadre autour d'une étendue, avec une marge (un point seul : ~1 km autour) */
    const fitBox = (b, m = .08) => { const w = Math.max(.012, b[2] - b[0]), h = Math.max(.009, b[3] - b[1]), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return [cx - w * (.5 + m), cy - h * (.5 + m), cx + w * (.5 + m), cy + h * (.5 + m)]; };
    const unionBox = list => list.reduce((a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice()), null);

    /* ── la source interne « lieux de ma famille » : les événements géolocalisés de la base ── */
    let rawFam = null;
    async function famRaw(mode) {
        const key = mode || 'combined';
        if (rawFam && rawFam.key === key && Date.now() - rawFam.t < 60000) return rawFam.p;
        const api = (...a) => A().api(...a);
        const p = Promise.all([api('map', {tag: 'all', limit: 20000, location_mode: key}), api('map', {tag: 'CENS', limit: 20000}).catch(() => ({points: []}))])
            .then(([a, b]) => [...(a.points || []), ...(b.points || [])]);
        rawFam = {key, t: Date.now(), p}; p.catch(() => { rawFam = null; });
        return p;
    }
    const scopeMem = new Map();
    async function branchScope(id) {
        id = Number(id) || 0; if (!id) return null; const hit = scopeMem.get(id); if (hit && Date.now() - hit.t < 60000) return hit.set;
        const r = await A().api('cartes_perso', {op: 'map_scope', f: JSON.stringify({persons: [], rel: 'self', gens: 6, sosa: false, sosaGens: 0, side: '', branch: id, labels: []})});
        const set = r.all ? null : new Set((r.ids || []).map(Number)); scopeMem.set(id, {t: Date.now(), set}); return set;
    }
    const foldName = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    /** les points de la famille → GeoJSON ; filtres : familles (noms), branche, sortes d'événements, période, personnes */
    async function familyPoints(params = {}, ctx = {}) {
        const rows = await famRaw(params.locationMode);
        const fams = (Array.isArray(params.families) ? params.families : String(params.families || '').split(',')).map(foldName).filter(Boolean);
        const cats = Array.isArray(params.cats) && params.cats.length ? new Set(params.cats) : null;
        const pers = Array.isArray(params.persons) && params.persons.length ? new Set(params.persons.map(Number)) : null;
        const y0 = num(params.yearFrom, 0), y1 = num(params.yearTo, 0), tag = String(params.tag || '');
        const scope = params.branch ? await branchScope(params.branch) : null, ro = kiosk();
        let out = rows.map(r => {
            const pre = params.locationMode !== 'city' && r.precise_lat != null && r.precise_lon != null;
            const lat = Number(pre ? r.precise_lat : r.latitude), lon = Number(pre ? r.precise_lon : r.longitude); if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const tg = String(r.gedcom_tag || ''), cat = catOfTag(tg), year = Number(r.year) || null;
            return feat({type: 'Point', coordinates: [lon, lat]}, {id: Number(r.id) || 0, tag: tg, cat, label: r.type_label || '', year, date: r.date_text || '', person_id: Number(r.person_id) || 0,
                person: ndName(r, [r.first_name, r.last_name].filter(Boolean).join(' ')), family: String(r.last_name || '').split(' / ')[0], place: r.name || '', place_id: Number(r.place_id) || 0, address: r.address || '',
                precise: pre, private: !!Number(r.is_private), approx: false, country: r.country || ''});
        }).filter(f => f && !(ro && f.properties.private));
        out = out.filter(f => { const p = f.properties;
            if (fams.length && !fams.some(n => foldName(p.family).includes(n))) return false;
            if (cats && !cats.has(p.cat)) return false; if (pers && !pers.has(p.person_id)) return false; if (tag && tag !== 'all' && p.tag !== tag) return false;
            if (y0 && (!p.year || p.year < y0)) return false; if (y1 && (!p.year || p.year > y1)) return false;
            if (scope && !scope.has(p.person_id)) return false; return true; });
        for (const fn of placers) { try { const r = await fn(out, {params, spec: ctx.spec, layer: ctx.layer}); if (Array.isArray(r)) out = r; } catch (e) { console.error(e); } }
        return FC(out);
    }
    registerSource('famille', {label: 'Lieux de ma famille', group: 'Ma famille', attribution: '', licence: '', internal: true, bbox: false, kind: 'points',
        help: 'Naissances, mariages, décès, domiciles et recensements de la base qui ont un lieu sur la carte.', load: ctx => familyPoints(ctx.params, ctx)});
    /** des points donnés tels quels (une carte des diagrammes, une petite carte) */
    registerSource('inline', {label: 'Points donnés', group: 'Ma famille', internal: true, bbox: false, kind: 'points', loadSync: ctx => FC((ctx.params?.points || []).map(p => feat({type: 'Point', coordinates: [Number(p.lon), Number(p.lat)]}, {label: p.label || '', cat: p.cat || 'autre', n: Number(p.n) || 1, year: p.year || null, person: p.person || ''})).filter(f => f.geometry.coordinates.every(Number.isFinite)))});

    /* ── la petite source de démonstration : « Valmont-sur-Ruisse », une ville qui n'existe pas (formes simples) ── */
    const DEMO_C = [1.6, 45.2]; // un endroit quelconque : la ville est inventée
    const dll = (dx, dy) => [DEMO_C[0] + dx / 78.6, DEMO_C[1] + dy / 111.2]; // dx, dy en km → degrés (1° de longitude ≈ 78,6 km à 45°)
    const demoFC = () => {
        const ring = (cx, cy, rx, ry, n = 28, wob = .08, seed = 1) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = 1 + wob * Math.sin(a * 3 + seed) + wob * .6 * Math.sin(a * 5 + seed * 2); o.push(dll(cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w)); } o.push(o[0]); return o; };
        const F = [];
        F.push(feat({type: 'Polygon', coordinates: [ring(0, 0, 3.2, 2.1, 36, .06, 1)]}, {kind: 'contour', name: 'Valmont-sur-Ruisse'}));
        const Q = [['Haute-Ville', -1.2, .9], ['Les Tanneurs', -1.4, -.6], ['La Gare', 1.1, .7], ['Le Moulin', 1.3, -.8], ['Centre', 0, 0]];
        Q.forEach(([name, x, y], i) => F.push(feat({type: 'Polygon', coordinates: [ring(x, y, i === 4 ? .7 : 1.05, i === 4 ? .5 : .75, 18, .1, i + 2)]}, {kind: 'quartier', name})));
        const river = []; for (let x = -4.5; x <= 4.5; x += .25) river.push(dll(x, -.15 - x * .18 + .25 * Math.sin(x * 1.3)));
        F.push(feat({type: 'LineString', coordinates: river}, {kind: 'riviere', name: 'la Ruisse'}));
        F.push(feat({type: 'Polygon', coordinates: [ring(2.1, -1.2, .5, .32, 16, .05, 7)]}, {kind: 'eau', name: 'Étang du Moulin'}));
        F.push(feat({type: 'Polygon', coordinates: [ring(.9, .25, .45, .3, 16, .07, 4)]}, {kind: 'parc', name: 'Parc du Moulin'}));
        F.push(feat({type: 'Polygon', coordinates: [ring(-2.3, -1.3, .9, .5, 18, .1, 9)]}, {kind: 'parc', name: 'Bois des Chênes'}));
        const street = (pts, name, rank) => F.push(feat({type: 'LineString', coordinates: pts.map(([x, y]) => dll(x, y))}, {kind: 'rue', name, rank}));
        street([[-3, .2], [-1.5, .25], [0, .3], [1.5, .35], [3, .4]], 'Boulevard des Promenades', 3);
        street([[0, -2], [0, -1], [.05, 0], [.1, 1], [.1, 2]], 'Avenue de la Gare', 3);
        street([[-2.4, -.55], [-1.6, -.5], [-.9, -.45], [-.2, -.42]], 'rue des Tanneurs', 2);
        street([[1.6, -.2], [1.62, .5], [1.6, 1.2]], 'rue Haute', 2);
        for (let i = -2; i <= 2; i++) street([[-2.6, i * .55 + .1], [2.6, i * .55 + .25]], '', 1);
        for (let i = -3; i <= 3; i++) street([[i * .75, -1.7], [i * .75 + .1, 1.7]], '', 1);
        return FC(F);
    };
    // les événements fictifs des familles MAZAUD, LACOMBE, DURAND, VALOMBRE (km depuis le centre, sorte, famille, combien, année)
    const DEMO_EV = [[-1.6, -.5, 'dom', 'MAZAUD', 3, 1896], [-1.1, -.45, 'dom', 'MAZAUD', 2, 1911], [-.5, -.42, 'dom', 'MAZAUD', 1, 1921], [-1.35, -.48, 'naiss', 'MAZAUD', 4, 1875],
        [1.6, .9, 'dom', 'LACOMBE', 3, 1901], [1.62, .3, 'dom', 'LACOMBE', 2, 1921], [1.58, .6, 'naiss', 'LACOMBE', 2, 1903], [.05, .3, 'mar', 'DURAND', 2, 1920],
        [-2, .8, 'naiss', 'DURAND', 3, 1888], [-1.7, 1.1, 'dom', 'DURAND', 2, 1906], [2.2, .4, 'dec', 'VALOMBRE', 2, 1918], [2.4, .1, 'dom', 'VALOMBRE', 4, 1886], [.7, -1, 'dec', 'MAZAUD', 1, 1932], [-.8, .9, 'mar', 'VALOMBRE', 1, 1899]];
    const demoPoints = () => { const F = []; DEMO_EV.forEach(([x, y, cat, family, n, year], i) => { for (let k = 0; k < n; k++) F.push(feat({type: 'Point', coordinates: dll(x, y)}, {id: i * 10 + k + 1, cat, family, year: year + k * 3, label: T(CATS[cat][0]), person: `${['Jean', 'Marie', 'Louis', 'Rose'][k % 4]} ${family}`, place: 'Valmont-sur-Ruisse', approx: false})); }); return FC(F); };
    const DEMO_BBOX = (() => { const a = dll(-3.6, -2.4), b = dll(3.6, 2.4); return [a[0], a[1], b[0], b[1]]; })();
    registerSource('demo', {label: 'Ville d’exemple (fictive)', group: 'Exemples', attribution: 'Ville inventée pour l’exemple', licence: '', demo: true, bbox: false,
        loadSync: ctx => { const fc = demoFC(), kinds = ctx.params?.kinds; return kinds?.length ? FC(fc.features.filter(f => kinds.includes(f.properties.kind))) : fc; }, load: async ctx => sources.demo.loadSync(ctx)});
    registerSource('demo-lieux', {label: 'Événements d’exemple (familles fictives)', group: 'Exemples', demo: true, bbox: false, kind: 'points', loadSync: () => demoPoints(), load: async () => demoPoints()});

    /* ── les fonds livrés avec l'app (communes et départements de France, IGN / INSEE, Licence Ouverte) ── */
    const IGN = {attribution: 'IGN ADMIN EXPRESS / INSEE', licence: 'Licence Ouverte Etalab 2.0', url: 'https://geoservices.ign.fr/adminexpress'};
    const NE = {attribution: 'Natural Earth', licence: 'Domaine public', url: 'https://www.naturalearthdata.com/'};
    const zonesToFC = (base, bbox) => {
        const bb = bbox || [-180, -90, 180, 90], out = [];
        (base?.zones || []).forEach(z => { if (!boxHit(z.bbox, bb)) return;
            const polys = z.polys.map(pp => pp.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; }).filter(r => r.length > 3));
            if (polys.length) out.push(feat({type: 'MultiPolygon', coordinates: polys}, {kind: 'commune', name: z.name, code: z.id})); });
        return FC(out);
    };
    [['communes-fr', 'fr-communes', 'Communes de France', IGN], ['departements-fr', 'fr-departements', 'Départements de France', IGN], ['pays-monde', 'monde-50m', 'Pays du monde', NE]].forEach(([key, file, label, SRC]) => registerSource(key, {label, group: 'Fonds de l’app', ...SRC, bbox: true,
        load: async ctx => { const G = ext.diagramCartes; if (!G?.load) throw new Error(T('Les fonds de carte ne sont pas chargés.')); const b = ctx.bbox; const big = b ? [b[0] - (b[2] - b[0]) * .5, b[1] - (b[3] - b[1]) * .5, b[2] + (b[2] - b[0]) * .5, b[3] + (b[3] - b[1]) * .5] : null; return zonesToFC(await G.load(file), big); }}));

    /* ═════════ La Spec ═════════ */
    const DEF_W = 900, DEF_H = 620;
    const newLayer = (type, o = {}) => ({id: uid(type[0]), type, name: '', visible: true, locked: false, opacity: 1, blend: 'normal', style: {}, ...o});
    function normalize(spec) {
        const s = spec && typeof spec === 'object' ? clone(spec) : {};
        s.v = 1; s.kind = 'carte-libre'; s.title = String(s.title ?? s.o?.title ?? ''); s.subtitle = String(s.subtitle ?? '');
        s.view = {projection: 'auto', width: DEF_W, height: DEF_H, ...(s.view || {})};
        s.view.width = clamp(s.view.width, 200, 4000); s.view.height = clamp(s.view.height, 150, 4000);
        if (!Array.isArray(s.view.bbox) || s.view.bbox.length !== 4 || !s.view.bbox.every(Number.isFinite)) s.view.bbox = DEMO_BBOX.slice();
        s.preset = presets()[s.preset] ? s.preset : 'creme';
        s.theme = {...themeOf(s.preset), ...(s.theme || {})};
        s.layers = (Array.isArray(s.layers) ? s.layers : []).filter(L => L && TYPE_ICON[L.type]).map(L => ({...newLayer(L.type), ...L, style: {...(L.style || {})}}));
        const d = s.deco || {};
        s.deco = {visible: d.visible !== false, locked: !!d.locked, opacity: d.opacity ?? 1, legend: {show: true, title: 'Légende', ...(d.legend || {})}, scale: {show: true, ...(d.scale || {})}, north: {show: true, ...(d.north || {})}, title: {show: true, ...(d.title || {})}, attribution: d.attribution !== false};
        s.linked = s.linked !== false;
        return s;
    }
    /** la Spec d'exemple : la ville fictive, ses quartiers, sa rivière, les points des quatre familles */
    function sample() {
        return normalize({title: 'Valmont-sur-Ruisse', subtitle: T('Les quatre familles dans la ville, 1871–1932'), preset: 'creme', view: {bbox: DEMO_BBOX.slice(), width: DEF_W, height: DEF_H}, layers: [
            newLayer('source', {name: T('Contour de la ville'), source: 'demo', params: {kinds: ['contour']}, style: {role: 'land', dash: 'tirets', strokeWidth: 1.4}}),
            newLayer('source', {name: T('Quartiers'), source: 'demo', params: {kinds: ['quartier']}, style: {role: 'none', strokeWidth: .7, labels: true, fillBy: '', size: 10}}),
            newLayer('source', {name: T('Parcs et bois'), source: 'demo', params: {kinds: ['parc']}, style: {role: 'park', strokeWidth: 0}}),
            newLayer('source', {name: T('Rues'), source: 'demo', params: {kinds: ['rue']}, style: {role: 'line', strokeWidth: 1}}),
            newLayer('source', {name: T('Eau'), source: 'demo', params: {kinds: ['riviere', 'eau']}, style: {role: 'water', strokeWidth: 7, labels: true, follow: true, size: 16}}),
            newLayer('points', {name: T('Points de la famille'), source: 'demo-lieux', style: {mode: 'cat', size: 4.5}}),
            newLayer('annotation', {name: T('Annotation'), style: {text: T('Les MAZAUD vivent rue des Tanneurs'), x: 120, y: 520, tgt: dll(-1.3, -.47), bend: 30, size: 12}}),
        ]});
    }
    /** une carte vierge (un nouveau diagramme « Carte à dessiner ») : la France, aucun calque ; l'exemple reste à un clic */
    const BLANK_BBOX = [-5.2, 41.3, 9.6, 51.2];
    function blank() { return normalize({title: '', subtitle: '', preset: 'creme', view: {bbox: BLANK_BBOX.slice(), width: DEF_W, height: DEF_H}, layers: []}); }
    /** une Spec neuve pour un cadre (la Carte, une petite carte, une carte des diagrammes) : un fond de l'app, les points */
    function newSpec({bbox, title = '', points = null, params = null, place = null, preset = 'creme', base = null} = {}) {
        const bb = Array.isArray(bbox) && bbox.length === 4 && bbox.every(Number.isFinite) ? bbox : DEMO_BBOX.slice();
        const span = Math.max(bb[2] - bb[0], bb[3] - bb[1]), fr = bb[0] > -6 && bb[2] < 10 && bb[1] > 41 && bb[3] < 52;
        const baseKey = base || (sources['fond-ville'] ? 'fond-ville' : fr ? (span < 1.5 ? 'communes-fr' : 'departements-fr') : null);
        const layers = [];
        if (baseKey && sources[baseKey]) layers.push(newLayer('source', {name: T(sources[baseKey].label), source: baseKey, style: {role: 'land', strokeWidth: .8, labels: span < .6, size: 10}}));
        if (points) layers.push(newLayer('points', {name: T('Points', {ctx: 'points'}), source: 'inline', params: {points}, style: {mode: 'prop', size: 4}}));
        else layers.push(newLayer('points', {name: T('Lieux de ma famille'), source: 'famille', params: params || {}, style: {mode: 'cat', size: 4.5}}));
        return normalize({title, preset, view: {bbox: bb, place}, layers});
    }

    /* ═════════ Le rendu (SVG pur) ═════════ */
    const DASH = (d, w) => (d === 'tirets' ? ` stroke-dasharray="${f1(w * 4 + 2)} ${f1(w * 2.5 + 1.5)}"` : d === 'points' ? ` stroke-dasharray="0.1 ${f1(w * 2.4 + 1.6)}" stroke-linecap="round"` : '');
    const roleColor = (th, role) => ({land: th.land, water: th.water, park: th.park, line: th.ink, none: 'none'})[role] ?? th.land;
    /** les attributs d'un texte (police, taille, graisse, italique, espacement, couleur, halo ou contour) */
    function txtAttr(th, st, {size, fill, weight, italic, ls} = {}) {
        const sz = size ?? num(st.size, 14), font = fontStack(st.font || th.font), w = weight ?? (st.weight ?? th.weight ?? 400), it = italic ?? (st.italic ?? th.italic);
        const halo = st.halo ?? th.halo ?? 'halo', col = fill ?? (st.color || th.ink);
        let h = ''; if (halo === 'halo') h = ` stroke="${esc(st.haloColor || th.bg)}" stroke-width="${f1(st.haloWidth != null && st.haloWidth !== '' ? clamp(st.haloWidth, 0, 20) : sz * .25)}" paint-order="stroke" stroke-linejoin="round"`; else if (halo === 'contour') h = ` stroke="#000" stroke-width="${f1(sz * .08)}" paint-order="stroke"`;
        return `font-family="${esc(font)}" font-size="${f1(sz)}" font-weight="${num(w, 400)}"${it ? ' font-style="italic"' : ''} letter-spacing="${f2(ls ?? num(st.ls ?? th.ls, 0))}" fill="${esc(col)}"${h}`;
    }
    const up = (st, th, t) => ((st.caps ?? th.caps) ? String(t).toLocaleUpperCase('fr') : String(t));
    const textW = (t, size) => String(t).length * size * .56;
    /** groupe les points par endroit (lieu arrondi) : [{x, y, n, features}] */
    const byPlace = (fc, pr) => { const m = new Map(); (fc?.features || []).forEach(f => { if (f.geometry?.type !== 'Point') return; const [lon, lat] = f.geometry.coordinates; const k = `${f2(lon * 1000)},${f2(lat * 1000)}`; let g = m.get(k); if (!g) { const q = pr.p(lon, lat); g = {x: q[0], y: q[1], n: 0, features: [], lon, lat}; m.set(k, g); } g.n += Number(f.properties?.n) || 1; g.features.push(f); }); return [...m.values()]; };
    const tipOf = g => { const f = g.features; const fams = [...new Set(f.map(x => x.properties?.family).filter(Boolean))].slice(0, 3).join(', '); const pl = f[0]?.properties?.place || f[0]?.properties?.label || ''; return `${pl}${pl ? ' : ' : ''}${T('{n} événement(s)', {n: g.n})}${fams ? ` · ${fams}` : ''}${f.some(x => x.properties?.approx) ? ' ≈' : ''}`; };
    const catColor = (th, st, c) => { const own = st.catColors?.[c]; if (own) return own; const d = CATS[c]?.[2]; return d === 'ink' ? th.ink : d || st.color || th.acc; };

    /* ═════════ Les noms qui ne se chevauchent pas ═════════
       Chaque nom (contour ou point) est mesuré ; les plus importants d'abord (population, sinon surface ; les points avant les contours) ;
       on essaie sa place, puis d'autres autour ; sinon il est caché. Le titre, la légende, l'échelle, le nord et les sources sont réservés.
       Style « Noms qui se chevauchent : montrer tous » (theme.overlap = 'montrer') : chacun à sa place, sans rien cacher. */
    let measCtx = null;
    const labelFont = (th, st) => ({family: fontStack(st.font || th.font), weight: num(st.weight ?? th.weight, 400), italic: !!(st.italic ?? th.italic), ls: num(st.ls ?? th.ls, 0)});
    function measureLabel(t, size, f) {
        try { if (!measCtx && root.document?.createElement) measCtx = root.document.createElement('canvas').getContext('2d'); } catch (_) { measCtx = null; }
        let w = 0; if (measCtx) { measCtx.font = `${f.italic ? 'italic ' : ''}${f.weight} ${size}px ${f.family}`; w = measCtx.measureText(String(t)).width; }
        return Math.max(w, String(t).length * size * .5) * 1.06 + String(t).length * f.ls; // un peu de marge : la police peut ne pas être encore chargée
    }
    const labelSlot = (q, c) => { q.push(c); return `\u0000L${q.length - 1}\u0000`; };
    const fillLabels = (body, q, out) => body.replace(/\u0000L(\d+)\u0000/g, (m, k) => out[Number(k)] || '');
    /** les zones réservées, lues dans les décorations déjà dessinées : [x0, y0, x1, y1] */
    function decoBoxes(deco, spec, th, W, H) {
        const boxes = [], n = v => Number(v) || 0;
        for (const m of deco.matchAll(/<g data-cl-drag="(legend|scale|north)"[^>]*?transform="translate\(([-\d.]+) ([-\d.]+)\)"[^>]*><rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
            const x = n(m[2]) + n(m[4]), y = n(m[3]) + n(m[5]); boxes.push([x, y, x + n(m[6]), y + n(m[7])]); }
        const t = deco.match(/<g data-cl-drag="title" transform="translate\(([-\d.]+) ([-\d.]+)\)"/);
        if (t) { const D = spec.deco, sz = num(D.title.size, 26), x = n(t[1]), y = n(t[2]), f = {...labelFont(th, {}), weight: Math.max(700, num(th.weight, 400)), italic: false, ls: .4};
            const w = Math.max(spec.title ? measureLabel(up({}, th, spec.title), sz, f) : 0, spec.subtitle ? measureLabel(spec.subtitle, 12.5, {...f, weight: 400, ls: 0}) : 0);
            boxes.push([x - 2, y - (spec.title ? sz : 12.5), x + w + 2, y + (spec.subtitle ? (spec.title ? 24 : 4) : sz * .3)]); }
        const a = deco.match(/<text[^>]*data-cl-attrib="1">([^<]*)<\/text>/); if (a) { const w = String(a[1]).length * 8.5 * .55; boxes.push([W - 8 - w, H - 17, W - 6, H - 5]); }
        return boxes;
    }
    /** ce que les noms ne doivent pas recouvrir, lu dans le dessin d'un calque : les points d'événements (calques de points), les symboles
        des points d'une source (ronds, carrés), les textes libres et les annotations ; [x0, y0, x1, y1, cx, cy] (cx, cy : le centre du symbole) */
    function labelObstacles(L, inner, th) {
        const out = [], n = v => Number(v) || 0, A = (el, k) => { const m = el.match(new RegExp(`\\s${k}="([^"]*)"`)); return m ? m[1] : ''; };
        const shapes = all => { for (const m of inner.matchAll(/<(circle|rect|path)\b[^>]*\/>/g)) { const el = m[0];
            if (/fill="(none|transparent|url\()/.test(el) || / data-cl-tgt=/.test(el)) continue;
            if (m[1] === 'circle') { const x = n(A(el, 'cx')), y = n(A(el, 'cy')), r = n(A(el, 'r')); out.push([x - r, y - r, x + r, y + r, x, y]); }
            else if (m[1] === 'rect') { const x = n(A(el, 'x')), y = n(A(el, 'y')), w = n(A(el, 'width')), h = n(A(el, 'height')); out.push([x, y, x + w, y + h, x + w / 2, y + h / 2]); }
            else if (all) { const v = String(A(el, 'd')).match(/-?[\d.]+/g)?.map(Number) || []; if (v.length < 4 || v.length > 60) continue; const xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2 === 1);
                const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; out.push([...b, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); } } };
        if (L.type === 'points') shapes(true);
        else if (L.type === 'source') { if (inner.includes('<g><title>') || /<g>(?:<title>[^<]*<\/title>)?<(circle|rect)/.test(inner)) { const keep = inner; inner = (keep.match(/<g>(?:<title>[^<]*<\/title>)?<(?:circle|rect|path)\b[^>]*\/><\/g>/g) || []).join(''); shapes(true); inner = keep; } }
        else if (L.type === 'text' || L.type === 'annotation') {
            for (const m of inner.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([\s\S]*?)<\/text>/g)) {
                const x = n(m[1]), y = n(m[2]), sz = n(A(m[3], 'font-size')) || 12, an = A(m[3], 'text-anchor') || 'start';
                const lines = (m[4].match(/<tspan[^>]*>([^<]*)<\/tspan>/g) || [m[4]]).map(t => t.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, 'x'));
                const w = Math.max(...lines.map(l => measureLabel(l, sz, {family: fontStack(th.font), weight: 700, italic: true, ls: 0}))), x0 = an === 'middle' ? x - w / 2 : an === 'end' ? x - w : x;
                out.push([x0 - 2, y - sz - 2, x0 + w + 2, y + (lines.length - 1) * sz * 1.2 + sz * .3 + 2, NaN, NaN]); } }
        return out;
    }
    function placeLabels(q, reserved, {W, H, mode, obstacles = []}) {
        const out = new Array(q.length).fill('');
        const txt = (c, x, y, anchor) => `${c.under ? c.under(x, y, anchor) : ''}<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" ${c.attrs} data-cl-label="1"${c.key ? ` data-cl-lab="${esc(c.key)}"` : ''}>${esc(c.text)}</text>`;
        const first = c => (c.pin ? [c.pin[0], c.pin[1], 'middle'] : c.kind === 'poly' ? [c.x, c.y + c.size * .35, 'middle'] : [c.x + 5, c.y - 4, 'start']);
        if (mode === 'montrer') { q.forEach((c, k) => { c.w = c.under ? measureLabel(c.text, c.size, c.font) : 0; out[k] = c.kind === 'curve' ? c.svg(50) : txt(c, ...first(c)); }); return out; }
        const taken = reserved.map(b => b.slice()), hit = (b, o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1];
        const boxOf = (c, x, y, anchor) => { const w = c.w, p = c.size * .18 + 1, x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x; return [x0 - p, y - c.size * .82 - p, x0 + w + p, y + c.size * .24 + p]; };
        // un nom courbe : les petites boîtes le long de la ligne, autour de off % de sa longueur ; null s'il ne tient pas
        const curveBoxes = (c, off) => { const cum = [0]; for (let i = 1; i < c.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]));
            const len = cum[cum.length - 1], a = len * off / 100 - c.w / 2, b = a + c.w; if (a < 0 || b > len) return null; const o = [], R = c.size * .55; let i = 1;
            for (let d = a; d <= b; d += c.size * .8) { while (i < cum.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), x = c.pts[i - 1][0] + (c.pts[i][0] - c.pts[i - 1][0]) * t, y = c.pts[i - 1][1] + (c.pts[i][1] - c.pts[i - 1][1]) * t; o.push([x - R, y - R, x + R, y + R]); }
            return o; };
        q.map((c, k) => k).sort((a, b) => (q[b].pin ? 1 : 0) - (q[a].pin ? 1 : 0) || q[b].prio - q[a].prio || a - b).forEach(k => {
            const c = q[k]; c.w = measureLabel(c.text, c.size, c.font); const h = c.size * 1.15;
            if (c.kind === 'curve') { for (const off of [50, 35, 65, 22, 78]) { const bs = curveBoxes(c, off); if (!bs || bs.some(b => b[2] < 0 || b[3] < 0 || b[0] > W || b[1] > H || taken.some(o => hit(b, o)))) continue; taken.push(...bs); out[k] = c.svg(off); return; } return; }
            if (c.always || c.pin) { const [x, y, an] = first(c); taken.push(boxOf(c, x, y, an)); out[k] = txt(c, x, y, an); return; } // « toujours écrire » (étiquettes avancées)
            const tries = c.kind === 'poly'
                ? [[0, 0], [0, -h], [0, h], [-c.w * .3, 0], [c.w * .3, 0], [0, -2 * h], [0, 2 * h], [-c.w * .3, -h], [c.w * .3, h], [c.w * .3, -h], [-c.w * .3, h]].map(([dx, dy]) => [c.x + dx, c.y + c.size * .35 + dy, 'middle'])
                    .filter(([x, y]) => !c.pb || (x >= c.pb[0] && x <= c.pb[2] && y - c.size * .35 >= c.pb[1] && y - c.size * .35 <= c.pb[3]))
                : [[c.x + 5, c.y - 4, 'start'], [c.x + 5, c.y + c.size + 2, 'start'], [c.x - 5, c.y - 4, 'end'], [c.x - 5, c.y + c.size + 2, 'end'], [c.x, c.y - 8, 'middle'], [c.x, c.y + c.size + 6, 'middle']];
            for (const [x, y, an] of tries) { const b = boxOf(c, x, y, an); if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H || taken.some(o => hit(b, o)) || obstacles.some(o => hit(b, o) && !(c.kind === 'point' && Math.abs(o[4] - c.x) < .6 && Math.abs(o[5] - c.y) < .6))) continue; taken.push(b); out[k] = txt(c, x, y, an); return; }
        });
        return out;
    }
    function renderSync(spec0, opts = {}) {
        const spec = normalize(spec0), th = spec.theme, W = spec.view.width, H = spec.view.height, u = 'cl' + (++uidSeq).toString(36), tool = !!opts.tool, extra = opts.data || spec0?.__cl || null;
        const pr = project(spec.view.bbox, W, H, spec.view.projection);
        const defs = [], legend = [], attrib = new Set(), pending = [], labQ = [], labObs = []; // labQ : les noms des contours et des points, placés à la fin (placeLabels) ; labObs : ce qu'ils ne doivent pas recouvrir
        defs.push(`<pattern id="${u}-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="${esc(th.ink)}" stroke-opacity=".16" stroke-width=".7"/></pattern>`,
            `<filter id="${u}-paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .42  0 0 0 0 .34  0 0 0 0 .2  .32 0 0 0 -.06"/></filter>`,
            `<filter id="${u}-soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="1.5" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".4"/></filter>`,
            `<pattern id="${u}-dp" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".75" fill="${esc(th.ink)}"/></pattern>`,
            `<style>.${u}-shc *{fill:url(#${u}-dp)!important;stroke:none!important}.${u}-shs *{fill:${esc(th.ink)}!important;stroke:none!important;fill-opacity:.85!important}</style>`);
        const marker = col => { const id = `${u}-ar${defs.length}`; defs.push(`<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="${esc(col)}"/></marker>`); return id; };
        const shadowWrap = (st, svg) => (!svg ? svg : st.shadow === 'douce' ? `<g filter="url(#${u}-soft)">${svg}</g>` : st.shadow === 'decalee' ? `<g class="${u}-shs" transform="translate(3 3)">${svg}</g>${svg}` : st.shadow === 'points' ? `<g class="${u}-shc" transform="translate(4 4)">${svg}</g>${svg}` : svg);
        const vis = spec.layers.filter(L => L.visible !== false);
        const lctx = {spec, th, pr, W, H, u, defs, legend, tool, centroidOf, shapeAt}; // pour les crochets layer / label
        const layerFx = (svg, L, feats) => hooks.layer.reduce((o, fn) => { try { const r = fn(o, L, feats, lctx); return typeof r === 'string' ? r : o; } catch (e) { console.error(e); return o; } }, svg);
        const lab = (c, f, L) => { hooks.label.forEach(fn => { try { fn(c, f, L, lctx); } catch (e) { console.error(e); } }); return c; };
        const fctx = {spec, tool, dataOf: id => { const X = spec.layers.find(x => x.id === id); return X ? dataSync(X, spec, extra) : null; }}; // pour les crochets filter / styler
        // comptes des points dans les zones (zones colorées par tranches)
        const countsFor = (fc, fromId) => { const P = vis.find(x => x.id === fromId) || spec.layers.find(x => x.id === fromId); const pts0 = P ? dataSync(P, spec, extra) : null, pts = pts0 ? runFilters(pts0, P, fctx) : null; if (!pts) return null; return fc.features.map(f => { let n = 0; const b = geomBox(f.geometry); pts.features.forEach(p => { const c = p.geometry?.coordinates; if (c && c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3] && inGeom(c, f.geometry)) n += Number(p.properties?.n) || 1; }); return n; }); };
        const view = [Math.min(pr.view[0], pr.view[2]), Math.min(pr.view[1], pr.view[3]), Math.max(pr.view[0], pr.view[2]), Math.max(pr.view[1], pr.view[3])];
        const draw = L => {
            const st = L.style || {};
            if (L.type === 'text') {
                const t = String(st.text ?? T('Texte libre')), sz = num(st.size, 18), x = num(st.x, W / 2), y = num(st.y, H / 2), curve = num(st.curve, 0), anchor = ['start', 'end'].includes(st.anchor) ? st.anchor : 'middle';
                const a = txtAttr(th, st, {size: sz}), rot = num(st.rotate, 0);
                const lines = String(up(st, th, t)).split('\n');
                if (curve) { const w = Math.max(40, textW(t, sz) * 1.15), id = `${u}-tp${esc(L.id)}`; defs.push(`<path id="${id}" d="M${f1(x - w / 2)} ${f1(y)}Q${f1(x)} ${f1(y - curve / 100 * w * .7)} ${f1(x + w / 2)} ${f1(y)}"/>`);
                    return `<g data-cl-drag="${esc(L.id)}" data-cl-text="${esc(L.id)}"${rot ? ` transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})"` : ''}><text ${a} text-anchor="middle"><textPath href="#${id}" startOffset="50%">${esc(lines.join(' '))}</textPath></text>${tool ? `<rect x="${f1(x - w / 2)}" y="${f1(y - sz - Math.abs(curve) / 100 * w * .35)}" width="${f1(w)}" height="${f1(sz * 1.4 + Math.abs(curve) / 100 * w * .35)}" fill="transparent"/>` : ''}</g>`; }
                return `<g data-cl-drag="${esc(L.id)}" data-cl-text="${esc(L.id)}"${rot ? ` transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})"` : ''}><text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" ${a}>${lines.map((l, i) => `<tspan x="${f1(x)}"${i ? ` dy="${f1(sz * 1.2)}"` : ''}>${esc(l)}</tspan>`).join('')}</text></g>`;
            }
            if (L.type === 'annotation') {
                const t = String(st.text ?? T('Annotation')), sz = num(st.size, 12), x = num(st.x, W * .15), y = num(st.y, H * .8), col = st.color || th.ink;
                const tg = Array.isArray(st.tgt) && st.tgt.every(Number.isFinite) ? pr.p(st.tgt[0], st.tgt[1]) : [x + 120, y - 80];
                const lines = String(up(st, th, t)).split('\n'), w = Math.max(...lines.map(l => textW(l, sz))), ax = x + Math.min(w, 60) * .5, ay = y + (lines.length - 1) * sz * 1.2 + sz * .5;
                const mx = (ax + tg[0]) / 2, my = (ay + tg[1]) / 2, dx = tg[0] - ax, dy = tg[1] - ay, bend = num(st.bend, 30) / 100;
                const cx = mx - dy * bend, cy = my + dx * bend;
                const mk = marker(st.arrowColor || col);
                return `<g data-cl-ann="${esc(L.id)}"><path d="M${f1(ax)} ${f1(ay + 4)}Q${f1(cx)} ${f1(cy)} ${f1(tg[0])} ${f1(tg[1])}" fill="none" stroke="${esc(st.arrowColor || col)}" stroke-width="${f1(num(st.strokeWidth, 1))}"${DASH(st.dash, num(st.strokeWidth, 1))} marker-end="url(#${mk})"/>
                    <g data-cl-drag="${esc(L.id)}" data-cl-text="${esc(L.id)}"><text x="${f1(x)}" y="${f1(y)}" ${txtAttr(th, {italic: true, ...st}, {size: sz, fill: col})}>${lines.map((l, i) => `<tspan x="${f1(x)}"${i ? ` dy="${f1(sz * 1.2)}"` : ''}>${esc(l)}</tspan>`).join('')}</text></g>
                    ${tool ? `<circle data-cl-tgt="${esc(L.id)}" cx="${f1(tg[0])}" cy="${f1(tg[1])}" r="7" fill="${esc(th.bg)}" fill-opacity=".01" stroke="#055dff" stroke-width="1.5" stroke-dasharray="2 2"/>` : ''}</g>`;
            }
            if (L.type === 'image') {
                if (!st.href) return tool ? `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="system-ui" font-size="14" fill="${esc(th.ink)}" opacity=".6">${esc(T('Calque image : choisis une image dans le panneau de droite'))}</text>` : '';
                const gr = st.georef; if (gr && Array.isArray(gr.m) && gr.m.length === 6 && gr.m.every(Number.isFinite) && num(gr.w, 0) > 0 && num(gr.h, 0) > 0) { // 🗺 vieille carte calée (pixel de l'image → lon, lat)
                    const m = gr.m, ll = (px, py) => pr.p(m[0] * px + m[1] * py + m[2], m[3] * px + m[4] * py + m[5]), s0 = ll(0, 0), s1 = ll(gr.w, 0), s2 = ll(0, gr.h);
                    return `<image href="${esc(st.href)}" x="0" y="0" width="${f1(gr.w)}" height="${f1(gr.h)}" preserveAspectRatio="none" transform="matrix(${[(s1[0] - s0[0]) / gr.w, (s1[1] - s0[1]) / gr.w, (s2[0] - s0[0]) / gr.h, (s2[1] - s0[1]) / gr.h, s0[0], s0[1]].map(v => Math.round(v * 1e5) / 1e5).join(' ')})"/>`; }
                let x = 0, y = 0, w = W, h = H; if (Array.isArray(st.bbox) && st.bbox.length === 4) { const a = pr.p(st.bbox[0], st.bbox[3]), b = pr.p(st.bbox[2], st.bbox[1]); x = a[0]; y = a[1]; w = b[0] - a[0]; h = b[1] - a[1]; }
                return `<image href="${esc(st.href)}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" preserveAspectRatio="${st.fit === 'cover' ? 'xMidYMid slice' : 'none'}"/>`;
            }
            const def = sources[srcOf(L)]; if (def?.attribution) attrib.add(def.attribution + (def.licence ? ` (${def.licence})` : ''));
            staleIds.delete(L.id); let fc = dataSync(L, spec, extra); if (fc && staleIds.has(L.id)) pending.push(L.id);
            if (!fc) { const err = dataError(L, spec); pending.push(L.id); return tool ? `<text x="12" y="${H - 30 - pending.length * 14}" font-family="system-ui" font-size="11" fill="${esc(th.ink)}" opacity=".7" data-cl-wait="${esc(L.id)}">${esc(err ? T('« {n} » : {e}', {n: L.name || def?.label || '', e: err}) : T('« {n} » : chargement…', {n: L.name || def?.label || ''}))}</text>` : ''; }
            fc = runFilters(fc, L, fctx);
            if (fc.attribution && !def?.attribution) attrib.add(fc.attribution + (fc.licence ? ` (${fc.licence})` : ''));
            if (fc.image?.tiles?.length) return fc.image.tiles.map(t => { const a = pr.p(t.bbox[0], t.bbox[3]), b = pr.p(t.bbox[2], t.bbox[1]); return `<image href="${esc(t.href)}" x="${f1(a[0])}" y="${f1(a[1])}" width="${f1(b[0] - a[0] + .6)}" height="${f1(b[1] - a[1] + .6)}" preserveAspectRatio="none"/>`; }).join('') + (L.type === 'source' ? drawSource(L, fc) : '');
            if (L.type === 'source') return shadowWrap(st, drawSource(L, fc));
            if (L.type === 'points') return shadowWrap(st, layerFx(drawPoints(L, fc), L, fc.features));
            if (L.type === 'heat') return drawHeat(L, fc);
            if (L.type === 'hex') return shadowWrap(st, drawHex(L, fc));
            return '';
        };
        function drawSource(L, fc) {
            const st = L.style, role = st.role || 'land', sw = num(st.strokeWidth, 1), stroke = st.stroke || (role === 'water' ? th.water : th.ink), fillC = st.fill || roleColor(th, role), fo = num(st.fillOpacity, role === 'land' ? .55 : .85);
            let out = '', labels = '';
            const feats = fc.features.filter(f => f.geometry && boxHit(geomBox(f.geometry), view)), sty = stylerOf(L, feats, fctx); if (sty?.defs) defs.push(sty.defs);
            const mks = new Map(), mkOf = c => { if (!mks.has(c)) mks.set(c, marker(c)); return mks.get(c); }; // flèches au bout des traits
            let counts = null, br = null; const OP = [.16, .36, .62, .85, .98];
            if (st.fillBy) { counts = countsFor({features: feats}, st.fillBy); if (counts) { br = breaksOf(st, counts); legend.push({kind: 'classes', title: L.name, br, color: st.fill || th.acc, land: th.land}); } }
            feats.forEach((f, i) => {
                const g = f.geometry, nm0 = f.properties?.name || '', nm = sty?.label ? String(sty.label(f) ?? '') : nm0, tip = sty?.title ? String(sty.title(f) ?? '') : nm0, rank = num(f.properties?.rank, 2);
                const fsk = sty?.stroke?.(f), fsw = num(sty?.width?.(f), NaN), fop = num(sty?.opacity?.(f), NaN), lst = sty?.text ? {...st, ...(sty.text(f) || {})} : st; // style piloté par les données
                if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
                    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, d = polys.map(p => p.map(r => ringD(r, pr) + 'Z').join('')).join('');
                    let fill = fillC, op = fo; if (counts) { const n = counts[i]; if (n > 0) { fill = st.fill || th.acc; op = OP[Math.min(OP.length - 1, Math.round(classOf(n, br) * (OP.length - 1) / Math.max(1, br.length - 1)))]; } else { fill = role === 'none' ? 'none' : fillC; op = fo; } }
                    if (sty?.fill) { const c = sty.fill(f); if (c) { fill = c; op = num(st.fillOpacity, .85); } }
                    if (Number.isFinite(fop)) op = fop; const psw = Number.isFinite(fsw) ? fsw : sw;
                    out += `<path d="${d}" fill="${esc(fill)}" fill-opacity="${f2(op)}" fill-rule="evenodd" stroke="${psw > 0 ? esc(fsk || stroke) : 'none'}" stroke-width="${f1(psw)}" stroke-linejoin="round"${DASH(st.dash, psw)}>${tip || counts ? `<title>${esc(tip)}${counts ? ` : ${esc(T('{n} événement(s)', {n: counts[i]}))}` : ''}</title>` : ''}</path>`;
                    if (st.labels && nm) { const c = centroidOf(g), q = pr.p(c[0], c[1]); if (q[0] > 0 && q[0] < W && q[1] > 0 && q[1] < H) { const gb = geomBox(g), a = pr.p(gb[0], gb[3]), b = pr.p(gb[2], gb[1]), sz = num(lst.size, 10);
                        labels += labelSlot(labQ, lab({kind: 'poly', x: q[0], y: q[1], size: sz, text: up(lst, th, nm), attrs: txtAttr(th, lst, {size: sz}), font: labelFont(th, lst), pb: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], prio: (num(f.properties?.population, 0) || Math.abs((b[0] - a[0]) * (b[1] - a[1]))) + num(st.labelPrio, 0) * 1e14, always: !!st.labelAlways}, f, L)); } }
                } else if (g.type === 'LineString' || g.type === 'MultiLineString') {
                    const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates, w = Number.isFinite(fsw) ? fsw : sw * (role === 'line' ? [0, .6, 1.15, 3.2][clamp(rank, 1, 3)] : 1);
                    const sk = fsk || sty?.fill?.(f) || stroke, mk = sty?.marker?.(f);
                    lines.forEach((ln, j) => { out += `<path d="${lineD(ln, pr)}" fill="none" stroke="${esc(sk)}" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round"${DASH(st.dash, w)}${Number.isFinite(fop) ? ` stroke-opacity="${f2(fop)}"` : ''}${mk ? ` marker-end="url(#${mkOf(mk === true ? sk : mk)})"` : ''}>${tip ? `<title>${esc(tip)}</title>` : ''}</path>`;
                        if (st.labels && nm && j === 0 && ln.length > 1) {
                            let pts = ln.map(c => pr.p(c[0], c[1])); if (pts[pts.length - 1][0] < pts[0][0]) pts = pts.reverse();
                            const sz = num(lst.size, role === 'water' ? 15 : 9);
                            if (st.follow !== false) { const id = `${u}-ln${esc(L.id)}-${i}`; defs.push(`<path id="${id}" d="M${pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L')}"/>`);
                                const cs = off => `<text ${txtAttr(th, lst, {size: sz, fill: lst.color || (role === 'water' ? th.labelColor : th.ink)})} dy="${role === 'water' ? f1(sz * .35) : f1(-w / 2 - 2)}"><textPath href="#${id}" startOffset="${off}%" text-anchor="middle">${esc(up(lst, th, nm))}</textPath></text>`;
                                const cv = lab({kind: 'curve', pts, size: sz, text: up(lst, th, nm), font: labelFont(th, lst), prio: 1e11 / Math.max(1, 4 - rank) + num(st.labelPrio, 0) * 1e14, svg: cs}, f, L); labels += cv.avoid ? labelSlot(labQ, cv) : cs(50); }
                            else { const m = pts[Math.floor(pts.length / 2)]; labels += `<text x="${f1(m[0])}" y="${f1(m[1] - w)}" text-anchor="middle" ${txtAttr(th, lst, {size: sz, fill: lst.color || (role === 'water' ? th.labelColor : th.ink)})}>${esc(up(lst, th, nm))}</text>`; } } });
                } else if (g.type === 'Point') { const q = pr.p(...g.coordinates), pc = sty?.fill?.(f) || (sty ? st.color : '') || stroke, rot = num(sty?.rotate?.(f), 0); out += `<g${rot ? ` transform="rotate(${f1(rot)} ${f1(q[0])} ${f1(q[1])})"` : ''}${Number.isFinite(fop) ? ` opacity="${f2(fop)}"` : ''}>${tip ? `<title>${esc(tip)}</title>` : ''}${shapeAt(q[0], q[1], num(sty?.size?.(f), num(st.pointSize, 2.5)), sty?.shape?.(f) || st.shape || 'rond', `fill="${esc(pc)}"${sty ? ` stroke="${esc(fsk || th.bg)}" stroke-width="${Number.isFinite(fsw) ? f1(fsw) : '.8'}"` : ''}`)}</g>`; if (st.labels && nm) labels += labelSlot(labQ, lab({kind: 'point', x: q[0], y: q[1], size: num(lst.size, 10), text: up(lst, th, nm), attrs: txtAttr(th, lst, {size: num(lst.size, 10)}), font: labelFont(th, lst), prio: 1e12 / Math.max(1, rank) + num(st.labelPrio, 0) * 1e14, always: !!st.labelAlways}, f, L)); }
            });
            if (sty?.legend?.length && st.legend !== false) legend.push(...sty.legend);
            else if (st.legend !== false && !counts && L.name && feats.length && role !== 'none') legend.push({kind: feats[0].geometry.type.includes('Line') ? 'line' : 'fill', label: L.name, color: feats[0].geometry.type.includes('Line') ? stroke : fillC, stroke, sw});
            return layerFx(out, L, feats) + labels;
        }
        function drawPoints(L, fc) {
            const st = L.style, mode = st.mode || 'cat', ps = num(st.size, 4.5), col = st.color || th.acc, sh = st.shape || 'rond', groups = byPlace(fc, pr).filter(g => g.x > -50 && g.x < W + 50 && g.y > -50 && g.y < H + 50);
            let out = '';
            const sty = stylerOf(L, fc.features, fctx), ttl = g => `<title>${esc(sty?.tip ? sty.tip(g) : tipOf(g))}</title>`;
            if (mode === 'points') { groups.forEach(g => { let k = 0; g.features.forEach(f => { const n = Number(f.properties?.n) || 1; for (let j = 0; j < n; j++, k++) { const a = k * 2.399, d = k ? ps * .9 * Math.sqrt(k) : 0; out += `<g>${ttl(g)}${shapeAt(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, ps * .6, sh, `fill="${esc(col)}" stroke="${esc(th.bg)}" stroke-width=".6"`)}</g>`; } }); });
                legend.push({kind: 'shape', shape: sh, color: col, r: ps * .6, label: T('1 point = 1 événement')}); }
            else if (mode === 'prop') { groups.sort((a, b) => b.n - a.n).forEach(g => { out += `<g>${ttl(g)}${shapeAt(g.x, g.y, ps * .5 + Math.sqrt(g.n) * 3, sh, `fill="${esc(col)}" fill-opacity=".72" stroke="${esc(th.bg)}" stroke-width="1"`)}</g>`; });
                const mx = Math.max(1, ...groups.map(g => g.n)), ref = [1, mx > 4 ? Math.round(mx / 2) : 0, mx > 1 ? mx : 0].filter((v, i, a) => v && a.indexOf(v) === i);
                ref.forEach(n => legend.push({kind: 'shape', shape: sh, color: col, op: .72, r: ps * .5 + Math.sqrt(n) * 3, label: T('{n} événement(s)', {n})})); }
            else if (mode === 'tranches') { const br = breaksOf(st, groups.map(g => g.n), num(st.classes, 3)); const ops = br.map((_, i) => f2(.3 + .7 * (i + 1) / br.length));
                groups.forEach(g => { const c = classOf(g.n, br); out += `<g>${ttl(g)}${shapeAt(g.x, g.y, ps * (.8 + .25 * c), sh, `fill="${esc(col)}" fill-opacity="${ops[c]}" stroke="${esc(th.ink)}" stroke-width=".6"`)}</g>`; });
                rangeLabels(br).forEach((lab, i) => legend.push({kind: 'shape', shape: sh, color: col, op: ops[i], r: ps * (.8 + .25 * i), label: lab})); }
            else { const seen = new Set(); groups.forEach(g => { const byCat = {}; g.features.forEach(f => { const c = f.properties?.cat || catOfTag(f.properties?.tag); byCat[c] = (byCat[c] || 0) + (Number(f.properties?.n) || 1); });
                    Object.keys(byCat).forEach((c, j) => { seen.add(c); const a = j * 2.1, d = j ? ps * 1.6 : 0; out += `<g>${ttl(g)}${shapeAt(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, ps, CATS[c]?.[1] || sh, `fill="${esc(catColor(th, st, c))}" stroke="${esc(th.bg)}" stroke-width="1.2"`)}</g>`; }); });
                Object.keys(CATS).filter(c => seen.has(c)).forEach(c => legend.push({kind: 'shape', shape: CATS[c][1], color: catColor(th, st, c), r: 4, label: T(CATS[c][0])})); }
            if (fc.features.some(f => f.properties?.approx)) legend.push({kind: 'text', label: T('≈ adresse approchée (milieu de la rue)')});
            return out;
        }
        function drawHeat(L, fc) {
            const st = L.style, col = st.color || th.acc, R0 = num(st.radius, 26), id = `${u}-hg${esc(L.id)}`;
            defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${esc(col)}" stop-opacity="${f2(clamp(num(st.intensity, 62), 5, 100) / 100)}"/><stop offset="1" stop-color="${esc(col)}" stop-opacity="0"/></radialGradient>`);
            legend.push({kind: 'heat', color: col, label: T('Beaucoup → très peu d’événements')});
            return byPlace(fc, pr).map(g => `<circle cx="${f1(g.x)}" cy="${f1(g.y)}" r="${f1(R0 + Math.sqrt(g.n) * R0 * .35)}" fill="url(#${id})"><title>${esc(tipOf(g))}</title></circle>`).join('');
        }
        function drawHex(L, fc) {
            const st = L.style, col = st.color || th.acc, R0 = clamp(num(st.hexSize, 16), 4, 80), hx = new Map();
            (fc.features || []).forEach(f => { if (f.geometry?.type !== 'Point') return; const [px, py] = pr.p(...f.geometry.coordinates); const q = (Math.sqrt(3) / 3 * px - py / 3) / R0, r = (2 / 3 * py) / R0; let x = q, z = r, y = -x - z, rx = Math.round(x), ry = Math.round(y), rz = Math.round(z); const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z); if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry; const k = rx + ',' + rz; hx.set(k, (hx.get(k) || 0) + (Number(f.properties?.n) || 1)); });
            const mx = Math.max(1, ...hx.values()); let out = '';
            hx.forEach((v, k) => { const [q, r] = k.split(',').map(Number), cx = R0 * Math.sqrt(3) * (q + r / 2), cy = R0 * 1.5 * r; let d = ''; for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); d += (i ? 'L' : 'M') + f1(cx + R0 * Math.cos(a)) + ' ' + f1(cy + R0 * Math.sin(a)); } out += `<path d="${d}Z" fill="${esc(col)}" fill-opacity="${f2(.2 + .75 * v / mx)}" stroke="${esc(th.bg)}" stroke-width="1"><title>${esc(T('{n} événement(s)', {n: v}))}</title></path>`; });
            legend.push({kind: 'hex', color: col, label: T('Événements par hexagone (jusqu’à {n})', {n: mx})});
            return out;
        }
        // le fond
        let body = `<rect width="${W}" height="${H}" fill="${esc(th.bg)}"/>`;
        if (th.fond === 'papier') body += `<rect width="${W}" height="${H}" filter="url(#${u}-paper)"/>`;
        if (th.fond === 'quadrille') body += `<rect width="${W}" height="${H}" fill="url(#${u}-grid)"/>`;
        if (th.fond === 'image' && th.fondImage) body += `<image href="${esc(th.fondImage)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" opacity="${f2(num(th.fondOpacity, 60) / 100)}"/>`;
        body = `<g data-cl-fond="1">${body}</g><g data-cl-pan="1">`;
        spec.layers.forEach(L => { // du fond vers le dessus
            if (L.visible === false) return;
            if (hooks.hide.some(fn => { try { return fn(L, spec, pr) === true; } catch (e) { console.error(e); return false; } })) return;
            let inner = ''; try { inner = draw(L); } catch (e) { console.error(e); inner = ''; }
            try { labObs.push(...labelObstacles(L, inner, th)); } catch (_) {} // points d'événements, symboles, textes et annotations
            const bl = L.blend && L.blend !== 'normal' ? ` style="mix-blend-mode:${esc(L.blend)}"` : '';
            const op = clamp(num(L.opacity, 1), 0, 1);
            body += `<g data-cl-layer="${esc(L.id)}" data-cl-type="${L.type}"${op < 1 ? ` opacity="${f2(op)}"` : ''}${bl}>${inner}</g>`;
        });
        body += '</g>';
        // titre, légende, échelle, nord
        const D = spec.deco; let deco = '';
        if (D.visible) {
            const font = fontStack(th.font), fs = `font-family="${esc(font)}"`;
            if (D.title.show && (spec.title || spec.subtitle)) { const x = num(D.title.x, 22), y = num(D.title.y, 40);
                deco += `<g data-cl-drag="title" transform="translate(${f1(x)} ${f1(y)})">${spec.title ? `<text ${txtAttr(th, {}, {size: num(D.title.size, 26), weight: Math.max(700, num(th.weight, 400)), italic: false, ls: .4})}>${esc(up({}, th, spec.title))}</text>` : ''}${spec.subtitle ? `<text y="${spec.title ? 20 : 0}" ${txtAttr(th, {}, {size: 12.5, weight: 400, italic: false, ls: 0})}>${esc(spec.subtitle)}</text>` : ''}</g>`; }
            if (D.legend.show && legend.length) {
                const seen = new Set(), rows = legend.flatMap(it => (it.kind === 'classes' ? [{kind: 'title', label: it.title}, ...rangeLabels(it.br).map((lab, i) => ({kind: 'box', color: it.color, op: [.16, .36, .62, .85, .98][Math.min(4, Math.round(i * 4 / Math.max(1, it.br.length - 1)))], label: lab}))] : [it]))
                    .filter(r => { const k = r.kind + r.label + r.color + r.shape + (r.r || ''); if (seen.has(k)) return false; seen.add(k); return true; });
                if (rows.length > 18) { const more = rows.length - 17; rows.length = 17; rows.push({kind: 'title', label: T('… et {n} autres', {n: more})}); } // jamais coupée en silence
                const lw = Math.max(textW(D.legend.title || '', 12) + 10, ...rows.map(r => textW(r.label || '', 11) + 30)) + 8, lh = 20 + rows.reduce((s, r) => s + Math.max(17, (r.r || 0) * 2 + 5), 0);
                const x = num(D.legend.x, W - lw - 18), y = num(D.legend.y, H - lh - 30), f = `${fs} font-size="11" fill="${esc(th.ink)}"`;
                let yy = 22, items = '';
                rows.forEach(r => { const h = Math.max(17, (r.r || 0) * 2 + 5), cy = yy + h / 2 - 4;
                    const sym = r.kind === 'shape' ? shapeAt(9, cy, r.r || 4, r.shape, `fill="${esc(r.color)}"${r.op ? ` fill-opacity="${r.op}"` : ''} stroke="${esc(th.bg)}" stroke-width=".8"`)
                        : r.kind === 'box' || r.kind === 'fill' ? `<rect x="0" y="${f1(cy - 6)}" width="18" height="12" fill="${esc(r.color)}" fill-opacity="${r.op ?? .85}" stroke="${esc(th.ink)}" stroke-width=".6"/>`
                        : r.kind === 'line' ? `<line x1="0" y1="${f1(cy)}" x2="18" y2="${f1(cy)}" stroke="${esc(r.color)}" stroke-width="${f1(clamp(r.sw * 1.2, 1, 6))}" stroke-linecap="round"/>`
                        : r.kind === 'svg' ? `<g transform="translate(0 ${f1(yy - 4)})">${r.svg}</g>`
                        : r.kind === 'heat' ? `<rect x="0" y="${f1(cy - 5)}" width="18" height="10" fill="${esc(r.color)}" fill-opacity=".55"/>`
                        : r.kind === 'hex' ? `<path d="M9 ${f1(cy - 7)}L15 ${f1(cy - 3.5)}L15 ${f1(cy + 3.5)}L9 ${f1(cy + 7)}L3 ${f1(cy + 3.5)}L3 ${f1(cy - 3.5)}Z" fill="${esc(r.color)}" fill-opacity=".6"/>` : '';
                    items += r.kind === 'title' ? `<text x="0" y="${f1(cy + 4)}" ${f} font-weight="700">${esc(r.label)}</text>` : `${sym}<text x="${r.kind === 'text' ? 0 : 26}" y="${f1(cy + 4)}" ${f}>${esc(r.label)}</text>`; yy += h; });
                deco += `<g data-cl-drag="legend" transform="translate(${f1(x)} ${f1(y)})"><rect x="-8" y="0" width="${f1(lw)}" height="${f1(lh)}" fill="${esc(th.bg)}" fill-opacity=".92" stroke="${esc(th.ink)}" stroke-width="1"/><text x="0" y="15" ${fs} font-size="12" font-weight="700" fill="${esc(th.ink)}">${esc(D.legend.title === 'Légende' ? T('Légende') : D.legend.title || '')}</text>${items}</g>`;
            }
            if (D.scale.show) { const sb = scaleBar(pr.mpp, W), x = num(D.scale.x, 24), y = num(D.scale.y, H - 34), hw = sb.px / 2;
                deco += `<g data-cl-drag="scale" data-cl-scale="${sb.m}" transform="translate(${f1(x)} ${f1(y)})"><rect x="-6" y="-6" width="${f1(sb.px + 12 + textW(sb.label, 10) / 2)}" height="30" fill="transparent"/><rect width="${f1(hw)}" height="5" fill="${esc(th.ink)}"/><rect x="${f1(hw)}" width="${f1(hw)}" height="5" fill="${esc(th.bg)}" stroke="${esc(th.ink)}" stroke-width=".8"/><text y="18" ${fs} font-size="10" fill="${esc(th.ink)}">0</text><text x="${f1(sb.px)}" y="18" text-anchor="middle" ${fs} font-size="10" fill="${esc(th.ink)}">${esc(sb.label)}</text></g>`; }
            if (D.north.show) { const x = num(D.north.x, W - 40), y = num(D.north.y, 48);
                // le nord vrai à l'endroit de la flèche (Lambert, globe : il penche ; Mercator et carte plate : tout droit, comme avant)
                const nl = pr.inv(x, y), n0 = nl.every(Number.isFinite) ? pr.p(nl[0], nl[1]) : null, n1 = n0 ? pr.p(nl[0], Math.min(89.9, nl[1] + .05)) : null, nr = n0 && n1.every(Number.isFinite) ? Math.atan2(n1[0] - n0[0], n0[1] - n1[1]) * 180 / Math.PI : 0;
                deco += `<g data-cl-drag="north" transform="translate(${f1(x)} ${f1(y)})${Math.abs(nr) > .5 && Math.abs(nr) < 179 ? ` rotate(${f1(nr)})` : ''}"><rect x="-12" y="-20" width="24" height="46" fill="transparent"/><path d="M0 -16L7 8L0 3L-7 8Z" fill="${esc(th.ink)}"/><text y="22" text-anchor="middle" ${fs} font-size="11" font-weight="700" fill="${esc(th.ink)}">N</text></g>`; }
            deco = `<g data-cl-deco="1"${D.opacity < 1 ? ` opacity="${f2(D.opacity)}"` : ''}>${deco}</g>`;
        }
        hooks.overlay.forEach(fn => { try { deco += fn(spec, {W, H, pr, th, tool, esc, fontStack}) || ''; } catch (e) { console.error(e); } });
        if (D.attribution && attrib.size) deco += `<text x="${W - 8}" y="${H - 8}" text-anchor="end" font-family="system-ui,sans-serif" font-size="8.5" fill="${esc(th.ink)}" opacity=".75" data-cl-attrib="1">${esc([...attrib].join(' · '))}</text>`;
        if (labQ.length) body = fillLabels(body, labQ, placeLabels(labQ, decoBoxes(deco, spec, th, W, H), {W, H, mode: th.overlap, obstacles: labObs}));
        const w = opts.width ? Math.round(num(opts.width, W)) : W, h = opts.height ? Math.round(num(opts.height, H)) : opts.width ? Math.round(w * H / W) : H;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${w}" height="${h}" data-carte-libre="1"${pending.length ? ` data-cl-pending="${esc(pending.join(' '))}"` : ''} role="img" aria-label="${esc(spec.title || T('Carte à dessiner'))}"><defs>${defs.join('')}</defs>${body}${deco}</svg>`;
        return svg.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); // un caractère invisible collé d'un PDF : le fichier ne s'ouvrirait plus
    }
    renderSync.lastProj = null;
    /** le rendu pur, données chargées (aperçu, export, Animer, HTML…) */
    async function render(spec, opts = {}) {
        const s = normalize(spec); if (SEP()?.loose(s)) await SEP().hydrate(s); if (/^epsg:/.test(s.view.projection)) await ext.carteSorties?.ready?.(s); // une projection à soi : sa bibliothèque d'abord
        const data = spec?.__cl || (s.frozen?.data ? null : await collect(s));
        const svg = renderSync(s, {...opts, data});
        return {svg, width: opts.width || s.view.width, height: opts.height || (opts.width ? Math.round(opts.width * s.view.height / s.view.width) : s.view.height)};
    }

    /* ═════════ Exporter : SVG, PNG, PDF (le fabricant de PDF de l'app : heritage-vector.js) ═════════ */
    const blobToDataUrl = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
    async function inlineImages(svg) {
        const urls = [...new Set([...svg.matchAll(/<image href="([^"]+)"/g)].map(m => m[1]).filter(u => !/^data:/.test(u)))];
        for (const u of urls) { try { const r = await fetch(u.replace(/&amp;/g, '&'), {credentials: 'same-origin'}); if (!r.ok) continue; const d = await blobToDataUrl(await r.blob()); svg = svg.split(`href="${u}"`).join(`href="${d}"`); } catch (_) {} }
        return svg;
    }
    async function finalSvg(spec, opts = {}) {
        let {svg} = await render(spec, opts);
        if (root.LCNDA_FONTS?.embedSvg) svg = await root.LCNDA_FONTS.embedSvg(svg);
        return inlineImages(svg);
    }
    function svgCanvas(svg, W, H, scale, bg) {
        return new Promise((ok, ko) => { const img = new Image(), url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
            img.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.min(8000, Math.round(W * scale))); c.height = Math.max(1, Math.min(8000, Math.round(H * scale))); const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c); };
            img.onerror = () => { URL.revokeObjectURL(url); ko(new Error(T('Image impossible à fabriquer.'))); }; img.src = url; });
    }
    const fileBase = spec => (A().safeExportFilename ? A().safeExportFilename(spec.title || 'carte', 'carte') : String(spec.title || 'carte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'carte');
    function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    async function exportAs(fmt, spec0, o = {}) {
        const spec = normalize(spec0), W = spec.view.width, H = spec.view.height, name = o.filename || fileBase(spec);
        const svg = await finalSvg(spec0, {});
        let blob, ext2 = fmt;
        if (fmt === 'svg') blob = new Blob([svg], {type: 'image/svg+xml'});
        else if (fmt === 'png') { const c = await svgCanvas(svg, W, H, clamp(o.dpr || 2, .5, 6), ''); blob = await new Promise(r => c.toBlob(r, 'image/png')); }
        else if (fmt === 'pdf') {
            const mk = ext.vectorInternals?.makePdf; if (!mk) throw new Error(T('Le fabricant de PDF n’est pas chargé.'));
            const c = await svgCanvas(svg, W, H, clamp(o.dpr || 3, 1, 6), spec.theme.bg || '#ffffff'); const jb = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
            blob = mk([{jpeg: new Uint8Array(await jb.arrayBuffer()), w: c.width, h: c.height, pw: W * .75, ph: H * .75}], spec.title || T('Carte'), {title: spec.title || T('Carte')});
        } else throw new Error(T('Format inconnu : {f}', {f: fmt}));
        if (!blob) throw new Error(T('Image trop grande.'));
        if (o.download !== false && hasDoc()) download(blob, `${name}.${ext2}`);
        return blob;
    }
    registerExporter('png', {label: 'Image PNG', icon: '🖼', hint: 'pour un écran, un message', run: (spec, o) => exportAs('png', spec, o)});
    registerExporter('svg', {label: 'Dessin SVG', icon: '✒️', hint: 'net à toutes les tailles', run: (spec, o) => exportAs('svg', spec, o)});
    registerExporter('pdf', {label: 'PDF', icon: '📄', hint: 'à imprimer', run: (spec, o) => exportAs('pdf', spec, o)});

    /* ═════════ Pré-remplir depuis une carte de l'app (« 🖌 Dessiner cette carte ») ═════════ */
    const st0 = () => A().state || {};
    /** la Carte (onglet 🗺) : le même cadre, les mêmes points (mêmes filtres que la carte : sorte, période, nom, lignée…) */
    function fromMap() {
        const S = st0(), stage = hasDoc() ? document.querySelector('#map-stage') : null, z = Number(S.mapZoom) || 6, c = S.mapCenter || {lat: 46.7, lon: 2.3};
        const w = stage?.clientWidth || 900, h = stage?.clientHeight || 600, sc = 256 * 2 ** z;
        const nX = lon => (lon + 180) / 360, nY = lat => { const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
        const lonOf = x => x * 360 - 180, latOf = y => 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));
        const cx = nX(c.lon), cy = nY(c.lat), bbox = [lonOf(cx - w / 2 / sc), latOf(cy + h / 2 / sc), lonOf(cx + w / 2 / sc), latOf(cy - h / 2 / sc)];
        const pts = (S.mapPoints || []).filter(p => Number.isFinite(Number(p.precise_lat ?? p.latitude)));
        // filtres que la source ne sait pas refaire (sexe, âge, lignée, critères…) : on garde les mêmes personnes
        const filtered = !!(S.mapGender || S.mapAgeFrom || S.mapAgeTo || S.mapLineageNote || document.querySelector('.map-filter-btn.has-active'));
        const params = {tag: S.mapTag && S.mapTag !== 'all' ? S.mapTag : '', yearFrom: S.mapYearFrom || '', yearTo: S.mapYearTo || '', families: S.mapSurname ? [S.mapSurname] : [], locationMode: ['city', 'precise', 'combined'].includes(S.mapLocationMode) ? S.mapLocationMode : 'combined'};
        if (filtered && pts.length) { params.persons = [...new Set(pts.map(p => Number(p.person_id)).filter(Boolean))]; params.families = []; }
        const spec = newSpec({bbox, title: T('Carte de la famille')});
        const P = spec.layers.find(L => L.type === 'points'); if (P) P.params = params;
        spec.view.width = clamp(Math.round(w), 400, 1600); spec.view.height = clamp(Math.round(h), 300, 1200);
        return spec;
    }
    /** une petite carte (heritage-mini-carte.js : carte d'une fiche, des listes de données…) */
    function fromMiniMap(ctl) {
        const b = ctl?.bounds?.(); const bbox = b ? [b.west, b.south, b.east, b.north] : null;
        const points = (ctl?.points || []).map(p => ({lat: p.lat, lon: p.lon, label: p.label || p.title || '', n: Number(p.n) || 1}));
        const spec = newSpec({bbox, title: '', points});
        if (ctl?.w && ctl?.h) { spec.view.width = clamp(Math.round(ctl.w * 1.5), 400, 1600); spec.view.height = clamp(Math.round(ctl.h * 1.5), 300, 1200); }
        return spec;
    }
    /** une carte des diagrammes (Graphiques → Cartes) : son cadrage et ses lieux */
    function fromDiagram(dspec, name = '') {
        const R = ext.diagramRender, G = ext.diagramCartes; let bbox = null; const pts = [];
        try { const out = R?.KINDS?.[dspec.kind]?.render?.(dspec, 900, 12); const v = out?.geo?.view || out?.geo?.F?.view; if (Array.isArray(v) && v.length === 4) bbox = v.map(Number); } catch (_) {}
        (dspec.rows || []).forEach(r => { const lab = r.label ?? r.name ?? r.from ?? ''; let p = null;
            if (Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon))) p = [Number(r.lon), Number(r.lat), lab]; else if (G?.placeOf) { try { p = G.placeOf(dspec, lab, []); } catch (_) {} }
            if (p) pts.push({lon: p[0], lat: p[1], label: p[2] || lab, n: Math.max(1, Number(r.s0 ?? r.value ?? 1) || 1), year: r.date || null}); });
        if (!bbox && pts.length) { const xs = pts.map(p => p.lon), ys = pts.map(p => p.lat), mx = Math.max(.05, (Math.max(...xs) - Math.min(...xs)) * .15), my = Math.max(.05, (Math.max(...ys) - Math.min(...ys)) * .15); bbox = [Math.min(...xs) - mx, Math.min(...ys) - my, Math.max(...xs) + mx, Math.max(...ys) + my]; }
        return newSpec({bbox, title: name || dspec.o?.title || '', points: pts.length ? pts : null});
    }

    /* ═════════ Stockage : comme un diagramme (lib/diagrams.php, sorte « cartelibre ») ═════════ */
    const post = (action, body) => A().api(action, {}, {method: 'POST', body});
    const storable = spec => { const s = normalize(spec); delete s.__cl; s.layers.forEach(L => { if ((L.source || Number(L.store?.set)) && L.data) delete L.data; }); return {...s, o: {}}; };
    async function saveSpec(id, name, spec) {
        // 🗂 des lignes présentes : rangées à part (jamais 1,5 Mo de limite, seulement ce qui a changé)
        if (SEP()?.save && spec?.layers?.some(L => L.data?.features && !L.source && (!id || L.store))) return SEP().save(id || 0, String(name || spec.title || T('Ma carte')).slice(0, 200), normalize(spec));
        const r = await post('save_diagram', {id: id || 0, name: String(name || spec.title || T('Ma carte')).slice(0, 200), kind: KIND, spec: storable(spec)});
        try { await ext.diagramsInternals?.list?.(true); } catch (_) {}
        return Number(r?.result?.id ?? r?.id) || id || 0;
    }
    async function loadDiagram(id) { const r = await A().api('diagrams'); const d = (r.diagrams || []).find(x => Number(x.id) === Number(id)); return d ? {id: d.id, name: d.name, spec: normalize(d.spec)} : null; }

    /* ═════════ L'outil plein écran (vue D) ═════════ */
    let current = null;
    const SECS = [['presets', 'Styles tout faits'], ['donnees', 'Données'], ['texte', 'Texte'], ['fond', 'Fond de la carte'], ['couleurs', 'Couleurs'], ['traits', 'Traits'], ['repr', 'Manière de représenter'], ['effets', 'Ombre et effets'], ['sources', 'Sources']];
    const prefOpen = () => ({presets: true, texte: true, couleurs: true, repr: true, donnees: true, ...(readPref().open || {})});
    let branchesMem = null;
    const loadBranches = async () => { if (branchesMem) return branchesMem; try { const r = await A().api('branches'); branchesMem = (r.branches || []).map(b => [Number(b.id), b.name || b.root_name || `#${b.id}`]); } catch (_) { branchesMem = []; } return branchesMem; };

    function open(spec0, opts = {}) {
        if (!hasDoc()) return null;
        if (current) current.close({silent: true});
        const ro = kiosk();
        let spec = normalize(spec0 || sample()), sel = (spec.layers.find(L => L.type === 'points') || spec.layers[spec.layers.length - 1] || {}).id || '_fond';
        let id = Number(opts.id) || 0, name = opts.name || spec.title || T('Ma carte'), dirty = !id, saving = null, autoT = 0, ctab = 'acc';
        const hist = [], fut = []; let lastKey = '', lastT = 0;
        const el = document.createElement('dialog'); el.className = 'cl-tool'; el.dataset.ownClose = '1'; // une vraie fenêtre (au-dessus d'une autre fenêtre : l'éditeur des diagrammes)
        el.setAttribute('aria-label', T('Carte à dessiner')); el.tabIndex = -1;
        const exps = () => Object.values(exporters);
        el.innerHTML = `<header class="cl-top">
            <span class="cl-ico" aria-hidden="true">🖌</span><input class="cl-name" data-cl-name maxlength="200" value="${esc(name)}" aria-label="${esc(T('Nom de la carte'))}"${ro ? ' readonly' : ''}>
            <span class="cl-grp"><button type="button" class="cl-tb" data-cl-cmd="undo" title="${esc(T('Annuler'))} (⌘Z)" aria-label="${esc(T('Annuler'))}">↶</button><button type="button" class="cl-tb" data-cl-cmd="redo" title="${esc(T('Rétablir'))} (⇧⌘Z)" aria-label="${esc(T('Rétablir'))}">↷</button></span>
            <span class="cl-grp cl-adds"><span class="cl-lab">${esc(T('Ajouter :'))}</span><button type="button" class="cl-tb" data-cl-cmd="addtext">T ${esc(T('Texte libre'))}</button><button type="button" class="cl-tb" data-cl-cmd="addnote">↷ ${esc(T('Annotation avec flèche'))}</button><button type="button" class="cl-tb" data-cl-cmd="addlayer" aria-haspopup="menu">＋ ${esc(T('Calque'))} ▾</button></span>
            <button type="button" class="cl-tb" data-cl-cmd="resetpos" title="${esc(T('Remettre la légende, l’échelle, le nord et le titre à leur place'))}">⌖ ${esc(T('Remettre'))}</button>
            ${Object.keys(tools).length ? `<button type="button" class="cl-tb" data-cl-cmd="tools" aria-haspopup="menu">🧰 ${esc(T('Outils'))} ▾</button>` : ''}
            <span class="cl-sp"></span><span class="ui-status cl-status" data-ui-status aria-live="polite"></span>
            <button type="button" class="cl-tb" data-cl-cmd="tovector" title="${esc(T('Ouvrir cette carte dans le Dessin vectoriel, pour la retoucher à la main (calques modifiables)'))}" aria-label="${esc(T('Dessin vectoriel'))}">✏</button>
            ${ext.mapPlanche ? `<button type="button" class="cl-tb" data-cl-cmd="planche" title="${esc(T('Plusieurs cartes côte à côte, qui bougent ensemble : une période, un fond, une branche ou ce qu’on montre par case'))}">${esc(T('⊞ Comparer'))}</button>` : ''}
            <button type="button" class="cl-tb" data-cl-cmd="export" aria-haspopup="menu">⤓ ${esc(T('Exporter'))} ▾</button>
            ${ro ? '' : `<button type="button" class="cl-tb cl-pri" data-cl-cmd="save" data-shortcut="⌘S">💾 ${esc(T('Enregistrer'))}</button>`}
            <button type="button" class="cl-tb cl-x" data-cl-cmd="close" title="${esc(T('Fermer'))}" aria-label="${esc(T('Fermer'))}">×</button></header>
            <div class="cl-body">
              <aside class="cl-layers cl-panel" aria-label="${esc(T('Calques'))}"><h4>${esc(T('Calques'))} <span class="cl-mini">${esc(T('(du dessus au fond)'))}</span></h4><ul class="cl-lay" data-cl-lay></ul>${hooks.layerAction.length && !ro ? `<div class="cl-layacts">${hooks.layerAction.map(a => `<button type="button" class="cl-tb" data-cl-cmd="${esc(a.key)}">${esc(a.icon || '')} ${esc(T(a.label))}</button>`).join('')}</div>` : ''}
                <p class="cl-mini">${esc(T('Glisse ⋮⋮ (ou ▲▼ sur téléphone) pour changer l’ordre. Un calque 🔒 ne bouge plus à la souris.'))}</p></aside>
              <main class="cl-canvas"><div class="cl-stick"><div class="cl-map" data-cl-map tabindex="0" aria-label="${esc(T('La carte : glisser pour se déplacer, molette pour zoomer'))}"></div>
                <div class="cl-zoom" role="toolbar" aria-label="${esc(T('Zoom'))}"><button type="button" class="cl-tb" data-cl-cmd="zin" aria-label="${esc(T('Zoomer'))}">＋</button><button type="button" class="cl-tb" data-cl-cmd="zout" aria-label="${esc(T('Dézoomer'))}">−</button><button type="button" class="cl-tb" data-cl-cmd="fit" title="${esc(T('Recadrer sur les points'))}">⤢ ${esc(T('Tout voir'))}</button><button type="button" class="cl-tb cl-lockbtn" data-cl-cmd="lockview" aria-pressed="false" title="${esc(T('La molette et le glisser ne bougent plus la carte (la page défile) ; ＋, − et Tout voir marchent toujours'))}">🔒 ${esc(T('Bloquer la vue'))}</button></div>
                <p class="cl-mini cl-tip">${esc(T('Astuce : attrape la légende, l’échelle, la flèche du nord ou une annotation et déplace-les. Double-clic sur un texte pour l’écrire.'))}</p></div></main>
              <aside class="cl-style cl-panel" data-cl-style aria-label="${esc(T('Style'))}"></aside>
            </div>`;
        document.body.appendChild(el); document.documentElement.classList.add('cl-open');
        try { el.showModal(); } catch (_) { el.setAttribute('open', ''); }
        el.addEventListener('cancel', e => { if (e.target !== el) return; e.preventDefault(); if (!el.querySelector('.cl-edit')) leave(); });
        const $ = s => el.querySelector(s), mapBox = $('[data-cl-map]');
        const layerOf = lid => spec.layers.find(L => L.id === lid);
        const status = st => UI().savedStatus ? UI().savedStatus($('[data-ui-status]'), st) : ($('[data-ui-status]').textContent = st === 'saved' ? T('✓ Enregistré') : '');
        /* ── ↶ ↷ ── */
        // une étape = la Spec sans ses lignes + un renvoi au texte de chaque jeu de lignes (partagé tant qu'il n'a pas changé : 120 étapes d'une grosse carte tiennent en mémoire)
        const rowText = new WeakMap(), HIST_MAX = 400e6; const textOf = fc => { let t = rowText.get(fc); if (!t) { t = JSON.stringify(fc); const prev = hist[hist.length - 1]?.d, dup = prev && Object.values(prev).find(x => x === t); t = dup || t; rowText.set(fc, t); } return t; };
        function snap() { const d = {}; const s = {...spec, layers: spec.layers.map(L => { if (!L.data?.features) return L; d[L.id] = textOf(L.data); const {data, ...rest} = L; void data; return rest; })}; if (spec.frozen?.data && Object.keys(spec.frozen.data).length) { d['*frozen'] = textOf(spec.frozen.data); s.frozen = {...spec.frozen, data: {}}; } return {s: JSON.stringify(s), d}; }
        function unsnap(h) { const s = JSON.parse(h.s); s.layers.forEach(L => { if (h.d[L.id]) L.data = JSON.parse(h.d[L.id]); }); if (h.d['*frozen']) s.frozen.data = JSON.parse(h.d['*frozen']); return s; }
        function trimHist() { if (hist.length > 120) hist.shift(); if (hist.length < 2) return; const seen = new Set(); let n = 0; for (let i = hist.length - 1; i >= 0; i--) { n += hist[i].s.length; Object.values(hist[i].d).forEach(t => { if (!seen.has(t)) { seen.add(t); n += t.length; } }); if (n > HIST_MAX && i > 0) { hist.splice(0, i); return; } } }
        /** step: false = un calcul fait tout seul après un changement (couche SQL) : il appartient à l'étape ↶ d'avant, il n'en crée pas */
        function mutate(fn, key = '', {redraw = true, panel = true, layers = true, step = true} = {}) {
            if (ro) return;
            const now = Date.now(); if (step) { if (!(key && key === lastKey && now - lastT < 900)) { hist.push(snap()); trimHist(); fut.length = 0; } lastKey = key; lastT = now; }
            const before = new Set(spec.layers.map(L => L.id)), bb0 = JSON.stringify(spec.view.bbox);
            const had = new Map(spec.layers.filter(L => L.store && L.data).map(L => [`${L.id}|${L.store.set}`, L.data]));
            fn(spec); if (had.size) spec.layers.forEach(L => { if (L.store && !L.data && !L.source) { const d = had.get(`${L.id}|${L.store.set}`); if (d) L.data = d; } }); // une copie prise avant la lecture des lignes ne les fait pas disparaître
            dirty = true; touch();
            if (layers) drawLayers(); if (redraw) drawMap(); if (panel) drawPanel(); undoBtns();
            // un calque de données ajouté : la carte se cadre sur lui (carte vide, ou calque hors du cadre, ou bien plus petit que lui)
            const fresh = spec.layers.filter(L => !before.has(L.id) && L.visible !== false);
            if (fresh.length && JSON.stringify(spec.view.bbox) === bb0) autoFit(fresh.map(L => L.id), spec.layers.some(L => before.has(L.id) && L.visible !== false && layerExtent(L, dataSync(L, spec), spec.view.bbox)));
        }
        function autoFit(ids, hadExtent) {
            const bb0 = JSON.stringify(spec.view.bbox);
            Promise.allSettled(ids.map(lid => { const L = layerOf(lid); return L ? Promise.resolve(srcOf(L) && !L.data ? loadLayer(L, spec) : dataSync(L, spec)) : null; })).then(rs => {
                if (!el.isConnected || JSON.stringify(spec.view.bbox) !== bb0) return; // on a bougé la carte entre-temps : on n'y touche plus
                const ext2 = unionBox(rs.map((r, i) => (r.status === 'fulfilled' ? layerExtent(layerOf(ids[i]), r.value, JSON.parse(bb0)) : null)).filter(Boolean)); if (!ext2) return;
                const v = spec.view.bbox, vw = v[2] - v[0], vh = v[3] - v[1], ew = ext2[2] - ext2[0], eh = ext2[3] - ext2[1];
                const outside = !boxHit(ext2, v), small = ew < vw * .25 && eh < vh * .25;
                const based = autoBase(ids, ext2); // des points seuls sur le papier : un fond géographique dessous (même étape ↶)
                if (hadExtent && !outside && !small && !based) return;
                spec.view.bbox = fitBox(ext2); dirty = true; touch(); drawMap(); drawLayers(); // sans nouvelle étape : ↶ remet le cadre d'avant avec le calque
                if (panel0()) drawPanel();
            });
        }
        /** 🗺 des points (points, chaleur, hexagones) posés sur une carte sans fond géographique : un fond de contexte dessous,
         *  choisi par l'étendue des points (quelques km en France → communes ; la France → départements ; ailleurs, le monde → pays) ;
         *  posé sans nouvelle étape : ↶ enlève les points et ce fond ensemble */
        const isPtLayer = L => ['points', 'heat', 'hex'].includes(L?.type) || (L?.type === 'source' && isPointSource(sources[srcOf(L)]));
        const isBase = L => L && L.visible !== false && !isPtLayer(L) && (L.type === 'image' || (L.type === 'source' && (srcOf(L) ? !!sources[srcOf(L)] : (L.data?.features || []).some(f => !/Point$/.test(f.geometry?.type || '')))));
        function baseFor(ext) {
            const FR = [-5.6, 41.2, 9.9, 51.3], inFr = ext[0] >= FR[0] && ext[1] >= FR[1] && ext[2] <= FR[2] && ext[3] <= FR[3], span = Math.max(ext[2] - ext[0], ext[3] - ext[1]);
            if (inFr && span < .8 && sources['communes-fr']) return ['communes-fr', T('Fond : communes')];
            if (inFr && sources['departements-fr']) return ['departements-fr', T('Fond : départements')];
            return sources['pays-monde'] ? ['pays-monde', T('Fond : pays')] : sources['departements-fr'] ? ['departements-fr', T('Fond : départements')] : null;
        }
        function autoBase(ids, ext) {
            if (ro || !ids.some(lid => isPtLayer(layerOf(lid))) || ids.some(lid => !isPtLayer(layerOf(lid))) || spec.layers.some(L => !ids.includes(L.id) && isBase(L))) return false;
            const b = baseFor(ext); if (!b) return false;
            spec.layers.unshift(newLayer('source', {name: b[1], source: b[0], params: {}, locked: true, opacity: .9, meta: {autoBase: true}, style: {role: 'land', strokeWidth: .6, labels: false, legend: false}}));
            return true;
        }
        function addBase(key, label) { const L = newLayer('source', {name: label, source: key, params: {}, locked: true, meta: {autoBase: true}, style: {role: 'land', strokeWidth: .6, labels: false, legend: false}}); mutate(s => { s.layers.unshift(L); }, '', {panel: false}); drawAll(); }
        function baseMenu(anchor) {
            const items = [['departements-fr', '🗺', T('Départements de France')], ['communes-fr', '🏘', T('Communes de France')], ['pays-monde', '🌍', T('Pays du monde')], ['arr_plm', '🏙', T('Arrondissements de Paris, Lyon et Marseille')]]
                .filter(([k]) => sources[k]).map(([k, i, l]) => ({icon: i, label: l, help: T(sources[k].attribution || ''), run: () => addBase(k, l)}));
            if (sources.vieux_plan) items.push({icon: '🖼', label: T('Vieille carte en fond'), run: () => oldMapMenu(anchor)});
            items.push('-', {icon: '＋', label: T('Tous les calques…'), run: () => addMenu(anchor)});
            if (UI().menuAt) UI().menuAt(anchor, items); else items[0]?.run();
        }
        const panel0 = () => sel === '_fond' || sel === '_deco';
        /** « ↶ Annuler » dans un message : le même pas que ↶ de la barre, tant que rien d'autre n'a changé depuis */
        const undoable = (text, before = null) => { const at = hist[hist.length - 1]; if (!A().undoToast) return A().toast?.(text);
            return A().undoToast(text, {undo: () => { if (hist[hist.length - 1] !== at) throw new Error(T('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil')); before?.(); travel(-1); }}); };
        const travel = d => { const from = d < 0 ? hist : fut, to = d < 0 ? fut : hist; if (!from.length) { A().toast?.(d < 0 ? T('Rien à annuler.') : T('Rien à rétablir.')); return; } to.push(snap()); spec = normalize(unsnap(from.pop())); lastKey = ''; if (!layerOf(sel) && !sel.startsWith('_')) sel = '_fond'; dirty = true; touch(); drawAll(); };
        const undoBtns = () => { $('[data-cl-cmd="undo"]').disabled = !hist.length; $('[data-cl-cmd="redo"]').disabled = !fut.length; };
        /* ── enregistrer : le premier enregistrement crée la carte ; ensuite enregistrée toute seule ── */
        const touch = () => { if (ro) return; status(''); if (id) { clearTimeout(autoT); autoT = setTimeout(() => save().catch(() => {}), 900); } };
        async function save() {
            if (ro) return id; clearTimeout(autoT);
            if (saving) await saving.catch(() => {});
            saving = (async () => { status('saving'); const was = id; const nm = $('[data-cl-name]').value.trim() || spec.title || T('Ma carte'); id = SEP()?.saveTool ? (await SEP().saveTool(api, nm)).id : await saveSpec(id, nm, spec); if (SEP()?.saveTool) { try { await ext.diagramsInternals?.list?.(true); } catch (_) {} } name = nm; dirty = false; status('saved'); if (!was && id) opts.onCreated?.(id); opts.onSaved?.(id); return id; })();
            try { return await saving; } catch (e) { status(''); dirty = true; if (!e.asked) A().toast?.(e.message || String(e), 'error'); throw e; } finally { saving = null; }
        }
        /* ── la carte ── */
        let drawT = 0;
        /** again : combien de fois de suite on a redessiné pour un calque qui n'arrive pas (source disparue, lignes introuvables, serveur arrêté) : on le redemande de moins en moins souvent, au lieu de tout refaire sans fin */
        function drawMap(again = 0) {
            const svg = renderSync(spec, {tool: true}); mapBox.innerHTML = svg; mapBox.style.background = spec.theme.bg;
            const pend = mapBox.querySelector('svg')?.getAttribute('data-cl-pending');
            if (pend) { clearTimeout(drawT); Promise.allSettled(pend.split(' ').map(lid => layerOf(lid) && loadLayer(layerOf(lid), spec))).then(() => { drawT = setTimeout(() => { if (el.isConnected) { drawMap(again + 1); drawLayers(); } }, Math.min(5000, 30 * 2 ** again)); }); }
            mapBox.querySelectorAll('[data-cl-layer]').forEach(g => g.classList.toggle('is-sel', g.dataset.clLayer === sel));
            lockUi();
            if (!spec.layers.length && !ro) { const d = document.createElement('div'); d.className = 'cl-empty'; d.setAttribute('data-cl-empty', '');
                d.innerHTML = `<p><b>${esc(T('Une carte vierge'))}</b><br>${esc(T('Commence par ce que tu veux montrer :'))}</p><p class="cl-empty-acts">${hooks.command['clo-add'] ? `<button type="button" class="cl-tb cl-pri" data-cl-cmd="clo-add">＋ ${esc(T('Ajouter des données'))}</button>` : ''}<button type="button" class="cl-tb" data-cl-cmd="addlayer" data-cl-base="1" aria-haspopup="menu">＋ ${esc(T('Un fond de carte'))} ▾</button><button type="button" class="cl-tb" data-cl-cmd="tovector">✏ ${esc(T('Dessiner à la main (Dessin vectoriel)'))}</button><button type="button" class="cl-tb" data-cl-cmd="example">🏘 ${esc(T('Partir de l’exemple (ville inventée)'))}</button></p>`;
                d.addEventListener('pointerdown', e => e.stopPropagation()); d.addEventListener('wheel', e => e.stopPropagation()); mapBox.appendChild(d); }
            hooks.draw.forEach(fn => { try { fn(api); } catch (e) { console.error(e); } });
        }
        /** 🔒 vue bloquée (spec.view.lock) : la molette fait défiler la page, le glisser ne déplace plus la carte */
        const locked = () => !!spec.view.lock;
        function lockUi() {
            const on = locked(), b = el.querySelector('[data-cl-cmd="lockview"]'); mapBox.classList.toggle('is-locked', on);
            if (b) { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); b.textContent = '🔒 ' + T(on ? 'Vue bloquée' : 'Bloquer la vue'); }
            let bd = mapBox.querySelector('.cl-lockbadge'); if (on && !bd) { bd = document.createElement('span'); bd.className = 'cl-lockbadge'; bd.setAttribute('role', 'status'); bd.textContent = '🔒 ' + T('Vue bloquée'); mapBox.appendChild(bd); } else if (!on && bd) bd.remove();
        }
        /* ── les calques (du dessus au fond) ── */
        const lname = L => L.name || (L.type === 'text' ? String(L.style?.text || T('Texte libre')).slice(0, 28) : L.type === 'annotation' ? String(L.style?.text || T('Annotation')).slice(0, 28) : T(sources[srcOf(L)]?.label || L.type));
        function drawLayers() {
            const ul = $('[data-cl-lay]'), D = spec.deco;
            const row = (lid, icon, nm, {eye, lock, op, ud = true, del = true, drag = true} = {}) => `<li data-cl-li="${esc(lid)}" class="${sel === lid ? 'is-sel' : ''}"${drag && !ro ? ' draggable="true"' : ''}>
                <span class="cl-grip" aria-hidden="true">${drag ? '⋮⋮' : ''}</span>
                <button type="button" class="cl-ib${eye ? '' : ' is-off'}" data-cl-eye aria-pressed="${!!eye}" title="${esc(T('Afficher / cacher'))}" aria-label="${esc(T('Afficher / cacher « {n} »', {n: nm}))}">👁</button>
                <button type="button" class="cl-ib${lock ? '' : ' is-off'}" data-cl-lock aria-pressed="${!!lock}" title="${esc(T('Verrouiller'))}" aria-label="${esc(T('Verrouiller « {n} »', {n: nm}))}">${lock ? '🔒' : '🔓'}</button>
                <button type="button" class="cl-nm" data-cl-pick title="${esc(nm)}"><span aria-hidden="true">${icon}</span> ${esc(nm)}</button>
                <span class="cl-ud">${ud ? `<button type="button" data-cl-up title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}">▲</button><button type="button" data-cl-dn title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}">▼</button>` : ''}</span>
                <div class="cl-op"><label><span class="cl-sr">${esc(T('Transparence'))}</span><input type="range" min="0" max="100" value="${Math.round(op * 100)}" data-cl-op aria-label="${esc(T('Opacité de « {n} »', {n: nm}))}"></label><span>${Math.round(op * 100)} %</span>${del && !ro ? `<button type="button" class="cl-ib" data-cl-del title="${esc(T('Supprimer le calque'))}" aria-label="${esc(T('Supprimer le calque'))}">🗑</button>` : ''}</div></li>`;
            const err = L => { const e = dataError(L, spec); return e ? ' ⚠' : ''; };
            ul.innerHTML = row('_deco', '🧭', T('Titre, légende, échelle, nord'), {eye: D.visible, lock: D.locked, op: D.opacity, ud: false, del: false, drag: false})
                + [...spec.layers].reverse().map(L => row(L.id, TYPE_ICON[L.type], lname(L) + err(L), {eye: L.visible !== false, lock: !!L.locked, op: num(L.opacity, 1)})).join('')
                + row('_fond', '▦', T('Fond'), {eye: true, lock: true, op: 1, ud: false, del: false, drag: false});
            const fondLi = ul.querySelector('[data-cl-li="_fond"]'); fondLi.querySelector('[data-cl-eye]').disabled = true; fondLi.querySelector('[data-cl-lock]').disabled = true; fondLi.querySelector('.cl-op').hidden = true;
            if (ro) ul.querySelectorAll('button:not([data-cl-pick]), input').forEach(b => { b.disabled = true; });
        }
        /* ── le panneau de style, en sections repliables (D1) ── */
        const selL = () => layerOf(sel);
        const opt = (v, l, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(T(l))}</option>`;
        const seg = (k, list, cur, extra = '') => `<span class="cl-seg" data-cl-k="${k}"${extra}>${list.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${esc(T(l))}</button>`).join('')}</span>`;
        const range = (k, lab, cur, min, max, step = 1, unit = '') => `<div class="cl-row"><span class="cl-k">${esc(T(lab))}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${esc(cur)}" data-cl-k="${k}" data-num="1" aria-label="${esc(T(lab))}"><output>${esc(f1(+cur))}${unit}</output></div>`;
        const check = (k, lab, cur) => `<label class="cl-chk"><input type="checkbox" data-cl-k="${k}"${cur ? ' checked' : ''}> ${esc(T(lab))}</label>`;
        const colorIn = (k, cur, lab) => `<div class="cl-row"><span class="cl-k">${esc(T(lab))}</span><input type="color" data-cl-k="${k}" value="${esc(/^#[0-9a-f]{6}$/i.test(cur || '') ? cur : '#000000')}" aria-label="${esc(T(lab))}"></div>`;
        const sec = (key, title, body) => (body ? `<details class="cl-sec" data-cl-sec="${key}"${prefOpen()[key] ? ' open' : ''}><summary>${esc(T(title))}</summary>${body}</details>` : '');
        function panelHtml() {
            const L = selL(), th = spec.theme, P = presets();
            const kind = sel === '_fond' ? 'fond' : sel === '_deco' ? 'deco' : L?.type;
            const nm = sel === '_fond' ? T('Fond') : sel === '_deco' ? T('Titre, légende, échelle, nord') : lname(L || {});
            const S = L?.style || {}, pre = L ? 'style.' : 'theme.';
            let h = `<h4>${esc(T('Style de :'))} <span data-cl-selname>${esc(nm)}</span></h4>`;
            if (L) h += `<div class="cl-row"><span class="cl-k">${esc(T('Nom'))}</span><input type="text" data-cl-k="name" value="${esc(L.name || '')}" placeholder="${esc(lname({...L, name: ''}))}" maxlength="80"></div>`;
            // styles tout faits
            h += sec('presets', 'Styles tout faits', `<div class="cl-presets">${Object.entries(P).map(([k, p]) => `<button type="button" data-cl-preset="${esc(k)}" aria-pressed="${spec.preset === k}" style="background:${esc(p.bg)};color:${esc(p.ink)};font-family:${esc(fontStack(p.font))}"><span class="cl-pv" style="background:linear-gradient(90deg,${esc(p.acc)} 0 40%,${esc(p.water)} 40% 70%,${esc(p.park)} 70%)"></span>${esc(T(p.label))}${p.mine ? ' ★' : ''}</button>`).join('')}</div>
                <p class="cl-mini">${esc(T('On part d’un style, puis on change ce qu’on veut.'))} ${spec.modified ? `<span class="cl-mod">${esc(T('« {p} » modifié', {p: T(P[spec.preset]?.label || '')}))}</span>` : ''}</p>
                <div class="cl-row"><button type="button" class="cl-tb" data-cl-cmd="savestyle">＋ ${esc(T('Garder comme mon style'))}</button>${P[spec.preset]?.mine ? `<button type="button" class="cl-tb" data-cl-cmd="delstyle">🗑 ${esc(T('Retirer ce style'))}</button>` : ''}</div>`);
            // données (sources, filtres de la famille)
            if (L && (L.type === 'points' || L.type === 'heat' || L.type === 'hex' || L.type === 'source') && !(L.data && !L.source)) { // (données posées dans le calque : leur section vient des crochets « panel »)
                const src = srcOf(L), defs = Object.values(sources).filter(d => d.key === src || ((L.type === 'source' ? !isPointSource(d) : isPointSource(d)) && (d.key !== 'inline' || src === 'inline')));
                const groups = [...new Set(defs.map(d => d.group))];
                let b = `<div class="cl-row"><span class="cl-k">${esc(T('Source'))}</span><select data-cl-k="source">${groups.map(g => `<optgroup label="${esc(T(g))}">${defs.filter(d => d.group === g).map(d => opt(d.key, d.label, src)).join('')}</optgroup>`).join('')}</select></div>`;
                if (src === 'famille') {
                    const p = L.params || {}, cats = Array.isArray(p.cats) ? p.cats : [];
                    b += `<div class="cl-row"><span class="cl-k">${esc(T('Familles'))}</span><input type="text" data-cl-k="params.families" data-list="1" value="${esc((p.families || []).join(', '))}" placeholder="${esc(T('Toutes (ou : MAZAUD, DURAND)'))}"></div>
                        <div class="cl-row"><span class="cl-k">${esc(T('Branche'))}</span><select data-cl-k="params.branch" data-num="1" data-cl-branches>${opt(0, 'Toutes', p.branch || 0)}${(branchesMem || []).map(([v, l]) => `<option value="${v}"${Number(p.branch) === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
                        <div class="cl-row cl-wrap"><span class="cl-k">${esc(T('Sortes'))}</span>${Object.entries(CATS).map(([c, [l]]) => `<label class="cl-chk"><input type="checkbox" data-cl-cat="${c}"${!cats.length || cats.includes(c) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>
                        <div class="cl-row"><span class="cl-k">${esc(T('Période'))}</span><input type="number" inputmode="numeric" data-cl-k="params.yearFrom" data-num="1" value="${esc(p.yearFrom || '')}" placeholder="${esc(T('de'))}" class="cl-year" aria-label="${esc(T('Depuis l’année'))}"><span>–</span><input type="number" inputmode="numeric" data-cl-k="params.yearTo" data-num="1" value="${esc(p.yearTo || '')}" placeholder="${esc(T('à'))}" class="cl-year" aria-label="${esc(T('Jusqu’à l’année'))}"></div>
                        ${p.persons?.length ? `<p class="cl-mini">${esc(T('Seulement les {n} personnes de la carte d’où elle vient.', {n: p.persons.length}))} <button type="button" class="cl-link" data-cl-cmd="nopersons">${esc(T('Tout le monde'))}</button></p>` : ''}
                        <div class="cl-row">${check('params.atAddress', 'Placer à l’adresse quand elle est connue', !!p.atAddress)}</div>
                        ${p.atAddress ? `<div class="cl-row"><span class="cl-k">${esc(T('Rue seule'))}</span><select data-cl-k="params.unknown">${[['mid', 'Point au milieu de la rue, avec « ≈ »'], ['street', 'Point sur la commune'], ['none', 'Point sur la commune, sans rien dire']].map(([v, l]) => opt(v, l, p.unknown || 'mid')).join('')}</select></div>` : ''}
                        <p class="cl-mini">${esc(T('Le point se pose sur le lieu de l’événement (ou son adresse quand elle est connue).'))}</p>`;
                    if (!branchesMem) loadBranches().then(() => { if (el.isConnected && sel === L.id) drawPanel(); });
                }
                if (L.type === 'source' && sources[src]?.key === 'demo') b += `<div class="cl-row cl-wrap"><span class="cl-k">${esc(T('Formes'))}</span>${[['contour', 'Contour'], ['quartier', 'Quartiers'], ['rue', 'Rues'], ['riviere', 'Rivière'], ['eau', 'Étang'], ['parc', 'Parcs']].map(([k, l]) => `<label class="cl-chk"><input type="checkbox" data-cl-kind="${k}"${!(L.params?.kinds || []).length || L.params.kinds.includes(k) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>`;
                Object.entries(sources[src]?.options || {}).forEach(([k, o]) => { if (!Array.isArray(o?.choices)) return; const cur = L.params?.[k] ?? o.def;
                    b += `<div class="cl-row"><span class="cl-k">${esc(T(o.label || k))}</span><select data-cl-k="params.${esc(k)}">${o.choices.map(([v, l]) => opt(v, l, cur)).join('')}</select></div>`; });
                if (sources[src]?.needsNet) b += `<p class="cl-mini">🌐 ${esc(T('Cette source demande Internet ; ce qui a été chargé est gardé sur l’ordinateur.'))}</p>`;
                const e = dataError(L, spec); if (e) b += `<p class="cl-warn">⚠ ${esc(e)}</p>`;
                h += sec('donnees', 'Données', b);
            }
            // texte
            const tsrc = L && ['text', 'annotation', 'source'].includes(L.type) ? 'style.' : 'theme.', TS = tsrc === 'style.' ? S : th;
            let tb = '';
            if (L?.type === 'text' || L?.type === 'annotation') tb += `<div class="cl-row"><textarea data-cl-k="style.text" rows="2" aria-label="${esc(T('Le texte'))}">${esc(S.text ?? '')}</textarea></div>`;
            if (L?.type === 'source') tb += `<div class="cl-row">${check('style.labels', 'Écrire les noms', S.labels)}</div>`;
            if (sel === '_deco') tb += `<div class="cl-row"><span class="cl-k">${esc(T('Titre'))}</span><input type="text" data-cl-k="title" value="${esc(spec.title)}" maxlength="120"></div><div class="cl-row"><span class="cl-k">${esc(T('Sous-titre'))}</span><input type="text" data-cl-k="subtitle" value="${esc(spec.subtitle)}" maxlength="160"></div><div class="cl-row"><span class="cl-k">${esc(T('Légende'))}</span><input type="text" data-cl-k="deco.legend.title" value="${esc(spec.deco.legend.title === 'Légende' ? T('Légende') : spec.deco.legend.title)}" maxlength="60"></div>
                <div class="cl-row cl-wrap">${check('deco.title.show', 'Titre', spec.deco.title.show)}${check('deco.legend.show', 'Légende', spec.deco.legend.show)}${check('deco.scale.show', 'Échelle', spec.deco.scale.show)}${check('deco.north.show', 'Nord', spec.deco.north.show)}${check('deco.attribution', 'Sources', spec.deco.attribution)}</div>`;
            const FONTS = root.LCNDA_FONTS;
            tb += `<div class="cl-row"><span class="cl-k">${esc(T('Police'))}</span><select data-cl-k="${tsrc}font">${FONTS?.options ? FONTS.options(TS.font || '', {first: tsrc === 'style.' ? T('Celle de la carte') : null}) : Object.keys(FONT_FALLBACK).map(k => opt(k, k, TS.font)).join('')}</select></div>`;
            if (tsrc === 'style.') tb += range('style.size', 'Taille', num(S.size, L.type === 'text' ? 18 : L.type === 'annotation' ? 12 : 10), 6, 72, 1, ' px');
            tb += `<div class="cl-row"><span class="cl-k">${esc(T('Graisse'))}</span>${seg(`${tsrc}weight`, [['300', 'Fin'], ['400', 'Normal'], ['700', 'Gras'], ['900', 'Très gras']], TS.weight ?? th.weight, ' data-num="1"')}</div>
                <div class="cl-row"><span class="cl-k">${esc(T('Forme'))}</span>${check(`${tsrc}italic`, 'Italique', TS.italic ?? th.italic)}${check(`${tsrc}caps`, 'MAJUSCULES', TS.caps ?? th.caps)}</div>
                ${range(`${tsrc}ls`, 'Espacement', num(TS.ls, 0), 0, 10, .5)}
                ${tsrc === 'style.' ? colorIn('style.color', S.color || (L.type === 'source' && S.role === 'water' ? th.labelColor : th.ink), 'Couleur') : colorIn('theme.labelColor', th.labelColor, 'Noms de l’eau')}
                <div class="cl-row"><span class="cl-k">${esc(T('Contour'))}</span>${seg(`${tsrc}halo`, [['aucun', 'Aucun'], ['halo', 'Halo du fond'], ['contour', 'Contour noir']], TS.halo ?? th.halo)}</div>`;
            if (tsrc !== 'style.') tb += `<div class="cl-row"><span class="cl-k">${esc(T('Noms qui se chevauchent'))}</span>${seg('theme.overlap', [['cacher', 'Cacher'], ['montrer', 'Montrer tous']], th.overlap === 'montrer' ? 'montrer' : 'cacher')}</div>`;
            if (L?.type === 'source') tb += `<div class="cl-row"><span class="cl-k">${esc(T('Suit la courbe'))}</span>${check('style.follow', 'le nom suit la ligne (rivière, rue)', S.follow !== false)}</div>`;
            if (L?.type === 'text') tb += range('style.curve', SENS('Courbe', 'curve'), num(S.curve, 0), -100, 100, 5) + range('style.rotate', 'Rotation', num(S.rotate, 0), -90, 90, 1, '°');
            h += sec('texte', 'Texte', tb);
            // fond
            if (sel === '_fond' || !L || ['source', 'image'].includes(L?.type)) h += sec('fond', 'Fond de la carte', `<div class="cl-row">${seg('theme.fond', [['uni', 'Uni'], ['papier', 'Papier'], ['quadrille', 'Quadrillé'], ['image', 'Image…']], th.fond)}</div>${colorIn('theme.bg', th.bg, 'Couleur')}
                ${sel === '_fond' ? `<p class="cl-mini" data-cl-fondnote>${esc(T('Le « Fond », c’est seulement le papier (couleur, texture) : les contours des pays, départements ou communes sont des calques à part.'))}</p>${ro ? '' : `<div class="cl-row"><button type="button" class="cl-tb" data-cl-cmd="addbase" aria-haspopup="menu">＋ ${esc(T('Un fond de carte'))} ▾</button></div>`}` : ''}
                ${sources.vieux_plan ? `<div class="cl-row"><button type="button" class="cl-tb" data-cl-cmd="oldmap" aria-haspopup="menu">🗺 ${esc(T('Vieille carte en fond'))} ▾</button></div>` : ''}
                ${th.fond === 'image' ? `<div class="cl-row"><button type="button" class="cl-tb" data-cl-cmd="fondimg">🖼 ${esc(T(th.fondImage ? 'Changer l’image' : 'Choisir une image'))}</button></div>${range('theme.fondOpacity', 'Opacité', num(th.fondOpacity, 60), 5, 100, 5, ' %')}` : ''}`);
            // couleurs
            const targets = [['acc', 'Principale (points, chaleur)'], ['labelColor', 'Noms de l’eau'], ['ink', 'Traits et textes'], ['water', 'Eau'], ['park', 'Parcs et bois'], ['land', 'Intérieur des zones'], ['bg', 'Fond'], ...(L && !['text', 'image'].includes(L.type) ? [['layer', 'Ce calque seulement']] : [])];
            if (!targets.some(t => t[0] === ctab)) ctab = 'acc';
            const curC = ctab === 'layer' ? (S.color || S.fill || th.acc) : th[ctab];
            h += sec('couleurs', 'Couleurs', `<div class="cl-row"><span class="cl-k">${esc(T('À changer'))}</span><select data-cl-ctab>${targets.map(([v, l]) => opt(v, l, ctab)).join('')}</select></div>
                <div class="cl-sw">${SWATCHES.map(c => `<button type="button" data-cl-sw="${c}" style="background:${c}" title="${c}" aria-label="${c}"${String(curC).toLowerCase() === c ? ' aria-pressed="true"' : ''}></button>`).join('')}</div>
                <div class="cl-row"><span class="cl-k">${esc(T('Autre'))}</span><input type="color" data-cl-ccustom value="${esc(/^#[0-9a-f]{6}$/i.test(curC || '') ? curC : '#000000')}" aria-label="${esc(T('Autre couleur'))}"></div>`);
            // traits
            if (L && ['source', 'annotation'].includes(L.type)) h += sec('traits', L.type === 'source' ? 'Traits (rues, contours)' : 'Traits', `${range('style.strokeWidth', 'Épaisseur', num(S.strokeWidth, 1), 0, 12, .1)}<div class="cl-row"><span class="cl-k">${esc(T('Style'))}</span>${seg('style.dash', [['plein', '━ Plein'], ['tirets', '╌ Tirets'], ['points', '┈ Pointillés']], S.dash || 'plein')}</div>
                ${L.type === 'source' ? `<div class="cl-row"><span class="cl-k">${esc(T('Remplir'))}</span><select data-cl-k="style.role">${[['land', 'Intérieur des zones'], ['water', 'Eau'], ['park', 'Parcs et bois'], ['line', 'Traits seulement (rues)'], ['none', 'Rien (contours seuls)']].map(([v, l]) => opt(v, l, S.role || 'land')).join('')}</select></div>` : ''}
                ${L.type === 'annotation' ? range('style.bend', 'Courbure de la flèche', num(S.bend, 30), -80, 80, 5) : ''}`);
            // manière de représenter
            if (L?.type === 'points') { const mode = S.mode || 'cat';
                h += sec('repr', 'Manière de représenter', `<div class="cl-row"><select data-cl-k="style.mode" class="cl-full" aria-label="${esc(T('Manière de représenter'))}">${MODES.map(([v, l]) => opt(v, l, mode)).join('')}<option value="_heat">${esc(T('Carte de chaleur'))}</option><option value="_hex">${esc(T('Hexagones de densité'))}</option></select></div>
                    ${mode !== 'cat' ? `<div class="cl-row"><span class="cl-k">${esc(T('Forme'))}</span>${seg('style.shape', SHAPES.map(([v, l]) => [v, l]), S.shape || 'rond')}</div>` : ''}
                    ${range('style.size', 'Taille', num(S.size, 4.5), 1.5, 14, .5)}
                    ${mode === 'tranches' ? `<div class="cl-row"><span class="cl-k">${esc(T('Tranches'))}</span><input type="text" data-cl-k="style.breaks" value="${esc(S.breaks || '')}" placeholder="${esc(T('auto ({b})', {b: breaksOf({}, byPlace(dataSync(L, spec) || FC([]), project(spec.view.bbox, spec.view.width, spec.view.height, spec.view.projection)).map(g => g.n), num(S.classes, 3)).join(', ')}))}" aria-label="${esc(T('Modifier les tranches'))}"></div><p class="cl-mini">${esc(T('✎ Les tranches sont calculées toutes seules ; tape tes propres bornes (« 1, 3, 6 ») pour les changer, vide pour revenir au calcul.'))}</p>` : ''}
                    ${mode === 'cat' ? `<div class="cl-sw cl-cats">${Object.entries(CATS).map(([c, [l]]) => `<label class="cl-catc"><input type="color" data-cl-k="style.catColors.${c}" value="${esc(catColor(th, S, c))}" aria-label="${esc(T(l))}"> ${esc(T(l))}</label>`).join('')}</div>` : ''}`); }
            if (L?.type === 'heat') h += sec('repr', 'Manière de représenter', `${range('style.radius', 'Rayon', num(S.radius, 26), 6, 90, 1, ' px')}${range('style.intensity', 'Intensité', num(S.intensity, 62), 5, 100, 1, ' %')}`);
            if (L?.type === 'hex') h += sec('repr', 'Manière de représenter', range('style.hexSize', 'Taille des hexagones', num(S.hexSize, 16), 4, 60, 1, ' px'));
            if (L?.type === 'source') { const pts = spec.layers.filter(x => ['points', 'heat', 'hex'].includes(x.type));
                h += sec('repr', 'Manière de représenter', `<div class="cl-row"><span class="cl-k">${esc(T('Couleur des zones'))}</span><select data-cl-k="style.fillBy"><option value="">${esc(T('Une seule couleur'))}</option>${pts.map(p => `<option value="${esc(p.id)}"${S.fillBy === p.id ? ' selected' : ''}>${esc(T('Selon le nombre d’événements de « {n} »', {n: lname(p)}))}</option>`).join('')}</select></div>
                    ${S.fillBy ? `<div class="cl-row"><span class="cl-k">${esc(T('Tranches'))}</span><input type="text" data-cl-k="style.breaks" value="${esc(S.breaks || '')}" placeholder="${esc(T('calculées toutes seules'))}" aria-label="${esc(T('Modifier les tranches'))}"></div>` : ''}`); }
            if (L?.type === 'image') h += sec('repr', 'Image', `<div class="cl-row"><button type="button" class="cl-tb" data-cl-cmd="layerimg">🖼 ${esc(T(S.href ? 'Changer l’image' : 'Choisir une image'))}</button></div><div class="cl-row">${check('style.cover', 'Garder les proportions (recadrée)', S.fit === 'cover')}</div><p class="cl-mini">${esc(T('Une vieille carte scannée en fond : baisse sa transparence pour voir les calques au-dessus.'))}</p>`);
            // sections en plus (crochets « panel » : représentation des données, filtres, calendrier, temps…)
            hooks.panel.forEach(fn => { try { h += fn({L, spec, sel, kind, sec, opt, seg, range, check, colorIn, esc, T, lname, dataOf: lid => { const X = layerOf(lid); return X ? dataSync(X, spec) : null; }}) || ''; } catch (e) { console.error(e); } });
            // ombre et effets
            if (L) h += sec('effets', 'Ombre et effets', `${['points', 'hex', 'source'].includes(L.type) ? `<div class="cl-row"><span class="cl-k">${esc(T('Ombre'))}</span>${seg('style.shadow', [['aucune', 'Aucune'], ['douce', 'Douce'], ['decalee', 'Décalée'], ['points', 'En points décalés']], S.shadow || 'aucune')}</div>` : ''}
                ${range('opacity', 'Opacité', Math.round(num(L.opacity, 1) * 100), 0, 100, 1, ' %')}
                <div class="cl-row"><span class="cl-k">${esc(T('Fusion'))}</span><select data-cl-k="blend">${BLENDS.map(([v, l]) => opt(v, l, L.blend || 'normal')).join('')}</select></div>`);
            // sources citées
            const cites = [...new Set(spec.layers.filter(x => x.visible !== false).map(srcOf).filter(Boolean))].map(k => sources[k]).filter(d => d && (d.attribution || d.url));
            h += sec('sources', 'Sources', cites.length ? `<ul class="cl-cites">${cites.map(d => `<li>${esc(T(d.label))} — ${esc(d.attribution || '')}${d.licence ? ` · ${esc(d.licence)}` : ''}${d.url ? ` ${UI().extLink ? UI().extLink(d.url, '↗', {cls: 'cl-link'}) : `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">↗</a>`}` : ''}</li>`).join('')}</ul>` : `<p class="cl-mini">${esc(T('Rien à citer : les données viennent de ta base.'))}</p>`);
            return h;
        }
        function drawPanel() { const box = $('[data-cl-style]'), y = box.scrollTop; box.innerHTML = panelHtml(); box.scrollTop = y; if (ro) box.querySelectorAll('input, select, textarea, button:not(summary)').forEach(x => { if (!x.closest('.cl-cites')) x.disabled = true; }); }
        function drawAll() { drawLayers(); drawMap(); drawPanel(); undoBtns(); }
        /* ── écrire dans la Spec ── */
        const setPath = (obj, path, v) => { const ks = path.split('.'); let o = obj; ks.slice(0, -1).forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); o[ks[ks.length - 1]] = v; };
        function apply(path, v) {
            const L = selL();
            mutate(s => {
                if (path.startsWith('theme.')) { setPath(s, path, v); s.modified = true; return; }
                if (path === 'title' || path === 'subtitle' || path.startsWith('deco.') || path.startsWith('calendar.') || path.startsWith('time.')) { setPath(s, path, v); return; }
                const l = s.layers.find(x => x.id === L?.id); if (!l) return;
                if (path === 'opacity') { l.opacity = clamp(v / 100, 0, 1); return; }
                if (path === 'style.mode' && (v === '_heat' || v === '_hex')) { l.type = v === '_heat' ? 'heat' : 'hex'; return; }
                if (path === 'style.cover') { l.style.fit = v ? 'cover' : ''; return; }
                if (path === 'source') { l.source = v; l.params = v === 'demo' ? {} : v === 'famille' ? {} : l.params; if (!l.name || Object.values(sources).some(d => T(d.label) === l.name)) l.name = ''; return; }
                setPath(l, path, v);
            }, path + (L?.id || ''), {layers: path === 'name' || path === 'source' || path === 'opacity', panel: !/^(style\.(text|size|ls|curve|rotate|strokeWidth|bend|radius|intensity|hexSize|breaks)|name|title|subtitle|deco\.legend\.title|opacity|theme\.ls|theme\.fondOpacity|params\.(families|yearFrom|yearTo))$/.test(path) || path === 'style.mode'});
            if (path.startsWith('params.') || path === 'source') { const l = selL(); if (l) loadLayer(l, spec).catch(() => {}).finally(() => { if (el.isConnected) { drawMap(); drawLayers(); } }); }
        }
        const readVal = t => { if (t.type === 'checkbox') return t.checked; if (t.dataset.list) return String(t.value).split(',').map(x => x.trim()).filter(Boolean); if (t.dataset.num || t.type === 'range' || t.type === 'number') return t.value === '' ? '' : Number(t.value); return t.value; };
        el.addEventListener('input', e => {
            const t = e.target;
            if (t.matches('[data-cl-name]')) { name = t.value; dirty = true; touch(); return; }
            if (t.matches('[data-cl-op]')) { const lid = t.closest('[data-cl-li]').dataset.clLi, v = Number(t.value) / 100; t.closest('.cl-op').querySelector('span').textContent = `${t.value} %`;
                mutate(s => { if (lid === '_deco') s.deco.opacity = v; else { const l = s.layers.find(x => x.id === lid); if (l) l.opacity = v; } }, 'op' + lid, {layers: false, panel: false}); return; }
            if (t.matches('[data-cl-ccustom]')) return pickColor(t.value, 'custom');
            const k = t.dataset.clK; if (!k || t.type === 'checkbox' || t.tagName === 'SELECT') return;
            if (t.type === 'range') { const o = t.parentElement.querySelector('output'); if (o) o.textContent = f1(+t.value) + (o.textContent.match(/[^\d.,-]+$/)?.[0] || ''); }
            if (t.type === 'number' || t.dataset.list) return; // tapé : appliqué à la sortie du champ
            apply(k, readVal(t));
        });
        el.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-cl-name]')) { if (!spec.title) mutate(s => { s.title = t.value; }, 'title'); return; }
            if (t.matches('[data-cl-ctab]')) { ctab = t.value; drawPanel(); return; }
            if (t.matches('[data-cl-cat]')) { const cats = [...el.querySelectorAll('[data-cl-cat]')].filter(x => x.checked).map(x => x.dataset.clCat); apply('params.cats', cats.length === Object.keys(CATS).length ? [] : cats); return; }
            if (t.matches('[data-cl-kind]')) { const ks = [...el.querySelectorAll('[data-cl-kind]')].filter(x => x.checked).map(x => x.dataset.clKind); apply('params.kinds', ks); return; }
            if (t.matches('[data-cl-ccustom]')) return;
            const k = t.dataset.clK; if (!k) return;
            if (t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'number' || t.dataset.list || t.type === 'color') apply(k, readVal(t));
            else if (t.type === 'range' || t.type === 'text' || t.tagName === 'TEXTAREA') { lastKey = ''; drawPanel(); }
        });
        function pickColor(c) {
            mutate(s => { if (ctab === 'layer') { const l = s.layers.find(x => x.id === sel); if (!l) return; if (l.type === 'source') { if ((l.style.role || 'land') === 'line') l.style.stroke = c; else l.style.fill = c; } else l.style.color = c; } else { s.theme[ctab] = c; s.modified = true; } }, 'color' + ctab + sel, {panel: false});
            el.querySelectorAll('[data-cl-sw]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.clSw === c)));
        }
        /* ── les clics ── */
        const addLayer = (L, opts2 = {}) => { mutate(s => { s.layers.push(L); }, '', {panel: false}); sel = L.id; drawAll(); if (srcOf(L)) loadLayer(L, spec).catch(() => {}).finally(() => { if (el.isConnected) { drawMap(); drawLayers(); } }); if (opts2.msg) A().toast?.(opts2.msg); };
        const W0 = () => spec.view.width, H0 = () => spec.view.height;
        function addMenu(anchor) {
            const famP = spec.layers.find(L => L.type === 'points');
            const items = [
                ...hooks.addItem.flatMap((x, i, a) => [{icon: x.icon || '＋', label: T(x.label), help: x.help ? T(x.help) : '', run: () => x.run(api, anchor)}, ...(i === a.length - 1 ? ['-'] : [])]),
                {icon: '📍', label: T('Points de la famille'), run: () => addLayer(newLayer('points', {source: 'famille', params: {}, style: {mode: 'cat', size: 4.5}}))},
                {icon: '🔥', label: T('Carte de chaleur'), run: () => addLayer(newLayer('heat', {source: famP?.source || 'famille', params: clone(famP?.params || {}), style: {}}))},
                {icon: '⬡', label: T('Hexagones de densité'), run: () => addLayer(newLayer('hex', {source: famP?.source || 'famille', params: clone(famP?.params || {}), style: {}}))},
                '-',
                ...Object.values(sources).filter(d => !isPointSource(d)).map(d => ({icon: d.kind === 'image' ? '🖼' : '🗺', label: T(d.label), help: [T(d.group || ''), d.needsNet ? T('demande Internet') : ''].filter(Boolean).join(' · '), run: () => addLayer(newLayer('source', {source: d.key, params: {}, style: d.kind === 'lines' ? {role: 'line', strokeWidth: 1.2, labels: true} : {role: 'land', strokeWidth: 1}, ...(d.kind === 'image' ? {opacity: .8} : {})}))})),
                ...Object.values(sources).filter(d => isPointSource(d) && !['famille', 'inline', 'demo-lieux'].includes(d.key)).map(d => ({icon: '📍', label: T(d.label), help: T(d.group || ''), run: () => addLayer(newLayer('points', {source: d.key, params: {}, style: {mode: 'cat', size: 4.5}}))})),
                '-',
                {icon: 'T', label: T('Texte libre'), run: () => cmd('addtext')},
                {icon: '↷', label: T('Annotation avec flèche'), run: () => cmd('addnote')},
                {icon: '🖼', label: T('Image (vieille carte scannée…)'), run: () => addLayer(newLayer('image', {style: {}, opacity: .7}))},
            ];
            if (UI().menuAt) UI().menuAt(anchor, items); else items.find(x => x && x.run)?.run();
        }
        /** une vieille carte de l'app en fond (état-major, Cassini, IGN 1950, OpenHistoricalMap…) : un calque qui suit le cadre, tout en dessous */
        function oldMapMenu(anchor) {
            const def = sources.vieux_plan; if (!def) return;
            const ch = def.choices || {}, list = Object.keys(ch).length ? Object.entries(ch).map(([k, m]) => [k, m.label]) : (def.options?.bg?.choices || []);
            const items = list.map(([k, l]) => ({icon: '🗺', label: T(l), help: ch[k]?.attribution || '', run: () => {
                const L = newLayer('source', {name: T(l), source: 'vieux_plan', params: {bg: k}, opacity: .75, locked: true, style: {role: 'none', strokeWidth: 0, legend: false}});
                mutate(s2 => { s2.layers.unshift(L); }, '', {panel: false}); sel = L.id; drawAll();
                loadLayer(L, spec).catch(() => {}).finally(() => { if (el.isConnected) { drawMap(); drawLayers(); drawPanel(); } });
                A().toast?.(T('Vieille carte posée en fond : baisse son opacité pour mieux voir le reste')); }}));
            if (UI().menuAt) UI().menuAt(anchor, items); else items[0]?.run();
        }
        async function chooseImage() {
            const P = root.LCNDA_PICKER; if (!P?.openMediaPicker) { A().toast?.(T('La fenêtre des images n’est pas encore prête.'), 'error'); return null; }
            const r = await P.openMediaPicker({types: ['image'], allowImport: true, title: T('Choisir une image')}); return r ? `media/${r.filename}` : null;
        }
        function cmd(c, btn) {
            if (hooks.command[c]) return hooks.command[c](api, btn, {sel});
            if (c === 'undo') return travel(-1);
            if (c === 'redo') return travel(1);
            if (c === 'close') return leave();
            if (c === 'save') return save().then(() => A().toast?.(T('✓ Carte enregistrée'))).catch(() => {});
            if (c === 'export') { const items = exps().map(x => ({icon: x.icon, label: T(x.label), help: x.hint ? T(x.hint) : '', run: async () => { try { status('saving'); await x.run(clone(spec), {name, tool: api}); status(dirty ? '' : 'saved'); } catch (e) { status(''); A().toast?.(e.message || String(e), 'error'); } }})); if (UI().menuAt) UI().menuAt(btn, items); else items[0]?.run(); return; }
            if (c === 'tools') { const items = Object.values(tools).map(x => ({icon: x.icon, label: T(x.label), help: x.hint ? T(x.hint) : '', run: async () => { try { const r = await x.run(clone(spec), {tool: api, sel}); if (r && typeof r === 'object' && Array.isArray(r.layers)) mutate(s => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, normalize(r)); }); } catch (e) { A().toast?.(e.message || String(e), 'error'); } }})); if (UI().menuAt) UI().menuAt(btn, items); return; }
            if (ro) return;
            if (c === 'addtext') { const L = newLayer('text', {style: {text: T('Texte libre'), x: W0() / 2, y: H0() / 3, size: 20}}); addLayer(L, {msg: T('Texte ajouté : double-clic pour l’écrire, glisse pour le placer')}); return; }
            if (c === 'addnote') { const c0 = project(spec.view.bbox, W0(), H0(), spec.view.projection).inv(W0() * .55, H0() * .5); addLayer(newLayer('annotation', {style: {text: T('Ici, la mairie'), x: W0() * .62, y: H0() * .18, tgt: c0, bend: 30, size: 12}}), {msg: T('Annotation avec flèche courbée ajoutée : glisse le texte, ou le rond bleu de la flèche')}); return; }
            if (c === 'addlayer') return btn?.dataset.clBase ? baseMenu(btn) : addMenu(btn); // la carte vierge : « ＋ Un fond de carte ▾ » propose d'abord les fonds
            if (c === 'addbase') return baseMenu(btn);
            if (c === 'oldmap') return oldMapMenu(btn);
            if (c === 'example') { const x = sample(); sel = (x.layers.find(L => L.type === 'points') || {}).id || sel; return mutate(s => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, clone(x)); }); }
            if (c === 'planche') { ext.mapPlanche?.fromCarteLibre(clone(spec), name); return; } // ⊞ Comparer : deux calques, deux styles (heritage-cartes-comparer.js)
            if (c === 'tovector') { if (!ext.carteLibreVector?.send) { A().toast?.(T('Le Dessin vectoriel n’est pas chargé.'), 'error'); return; }
                return Promise.resolve(id ? save() : null).catch(() => {}).then(() => ext.carteLibreVector.send(clone(spec), {id: id || 0, name: name || spec.title || T('Carte')})).then(() => A().toast?.(T('Ouverte dans le Dessin vectoriel : double-clic sur la carte pour revenir ici ; ce que tu changes ici s’y met à jour.'))).catch(e => A().toast?.(e.message || String(e), 'error')); }
            if (c === 'resetpos') return mutate(s => { ['legend', 'scale', 'north', 'title'].forEach(k => { delete s.deco[k].x; delete s.deco[k].y; }); });
            if (c === 'zin' || c === 'zout') return zoomAt(W0() / 2, H0() / 2, c === 'zin' ? .7 : 1 / .7);
            if (c === 'fit') return fitPoints();
            if (c === 'lockview') { if (ro) { spec.view.lock = !spec.view.lock; return lockUi(); } return mutate(s => { s.view.lock = !s.view.lock; }, '', {panel: false, layers: false}); }
            if (c === 'nopersons') return apply('params.persons', []);
            if (c === 'savestyle') { const P = presets(), base = T(P[spec.preset]?.label || 'Mon style'); const nm = UI().freeName ? UI().freeName(T('Mon style'), Object.values(P).map(p => T(p.label))) : `${T('Mon style')} ${myStyles().length + 1}`;
                const p = readPref(), key = uid('m'); p.styles = [...myStyles(), {key, label: nm, theme: Object.fromEntries(THEME_KEYS.map(k => [k, spec.theme[k]]))}].slice(-20); writePref(p);
                mutate(s => { s.preset = key; s.modified = false; }); undoable(T('« {n} » rejoint les styles tout faits (d’après « {b} »)', {n: nm, b: base}), () => { const q = readPref(); q.styles = myStyles().filter(x => x.key !== key); writePref(q); }); return; }
            if (c === 'delstyle') { const key = spec.preset, old = myStyles(); const q = readPref(); q.styles = old.filter(x => x.key !== key); writePref(q); mutate(s => { s.preset = 'creme'; s.modified = true; }); undoable(T('Style retiré'), () => { const r = readPref(); r.styles = old; writePref(r); }); return; }
            if (c === 'fondimg') { chooseImage().then(u => { if (u) mutate(s => { s.theme.fondImage = u; s.theme.fond = 'image'; }); }); return; }
            if (c === 'layerimg') { chooseImage().then(u => { if (u) mutate(s => { const l = s.layers.find(x => x.id === sel); if (l) l.style.href = u; }); }); return; }
        }
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
            if (b.dataset.clCmd) return cmd(b.dataset.clCmd, b);
            if (b.dataset.clPreset) { if (ro) return; const k = b.dataset.clPreset; mutate(s => { s.preset = k; s.modified = false; s.theme = {...themeOf(k), fondImage: s.theme.fondImage, fondOpacity: s.theme.fondOpacity}; }); A().toast?.(T('Style « {p} »', {p: T(presets()[k]?.label || '')})); return; }
            if (b.dataset.clSw) { if (ro) return; pickColor(b.dataset.clSw); const ci = el.querySelector('[data-cl-ccustom]'); if (ci) ci.value = b.dataset.clSw; return; }
            const seg2 = b.closest('.cl-seg'); if (seg2 && b.dataset.v != null) { if (ro) return; apply(seg2.dataset.clK, seg2.dataset.num ? Number(b.dataset.v) : b.dataset.v); return; }
            const li = b.closest('[data-cl-li]'); if (!li) return; const lid = li.dataset.clLi;
            if (b.hasAttribute('data-cl-pick')) { sel = lid; drawLayers(); drawPanel(); mapBox.querySelectorAll('[data-cl-layer]').forEach(g => g.classList.toggle('is-sel', g.dataset.clLayer === sel)); return; }
            if (b.hasAttribute('data-cl-eye')) return mutate(s => { if (lid === '_deco') s.deco.visible = !s.deco.visible; else { const l = s.layers.find(x => x.id === lid); if (l) l.visible = l.visible === false; } }, '', {panel: false});
            if (b.hasAttribute('data-cl-lock')) return mutate(s => { if (lid === '_deco') s.deco.locked = !s.deco.locked; else { const l = s.layers.find(x => x.id === lid); if (l) l.locked = !l.locked; } }, '', {panel: false, redraw: false});
            if (b.hasAttribute('data-cl-up') || b.hasAttribute('data-cl-dn')) { const i = spec.layers.findIndex(x => x.id === lid), j = b.hasAttribute('data-cl-up') ? i + 1 : i - 1; if (i < 0 || j < 0 || j >= spec.layers.length) return; mutate(s => { const L = s.layers; [L[i], L[j]] = [L[j], L[i]]; }, '', {panel: false}); el.querySelector(`[data-cl-li="${CSS.escape(lid)}"] [${b.hasAttribute('data-cl-up') ? 'data-cl-up' : 'data-cl-dn'}]`)?.focus(); return; }
            if (b.hasAttribute('data-cl-del')) { const i = spec.layers.findIndex(x => x.id === lid), L = layerOf(lid); if (i < 0) return; mutate(s => { s.layers.splice(i, 1); }); if (sel === lid) { sel = '_fond'; drawAll(); }
                undoable(T('Calque « {n} » supprimé', {n: lname(L)})); }
        });
        el.addEventListener('toggle', e => { const d = e.target.closest?.('[data-cl-sec]'); if (!d) return; const p = readPref(); p.open = {...prefOpen(), [d.dataset.clSec]: d.open}; writePref(p); }, true);
        const onKey = e => {
            const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
            if (mod && k === 'z' && !typing) { e.preventDefault(); travel(e.shiftKey ? 1 : -1); return; }
            if (mod && k === 'y' && !typing) { e.preventDefault(); travel(1); return; }
            if (mod && k === 's') { e.preventDefault(); cmd('save'); return; }
            if (k === 'escape' && !e.target.closest('.cl-edit') && !e.defaultPrevented) { e.preventDefault(); leave(); }
        };
        // le bouton cliqué a disparu avec son calque : la touche arrive au document, pas à la fenêtre (⌘Z et ⌘S ne faisaient plus rien)
        const lostKey = e => { if (e.target === document.body && e.key !== 'Escape' && [...document.querySelectorAll('dialog[open]')].at(-1) === el) onKey(e); };
        el.addEventListener('keydown', onKey); document.addEventListener('keydown', lostKey);
        /* ── glisser les calques (ordre) ── */
        let dragId = null; const lay = $('[data-cl-lay]');
        lay.addEventListener('dragstart', e => { const li = e.target.closest('[data-cl-li]'); if (!li || li.dataset.clLi.startsWith('_')) return; dragId = li.dataset.clLi; li.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (_) {} });
        lay.addEventListener('dragover', e => { if (dragId) e.preventDefault(); });
        lay.addEventListener('drop', e => { e.preventDefault(); const li = e.target.closest('[data-cl-li]'); if (!li || !dragId) return; const to = li.dataset.clLi; const a = spec.layers.findIndex(x => x.id === dragId); let b = to === '_deco' ? spec.layers.length - 1 : to === '_fond' ? 0 : spec.layers.findIndex(x => x.id === to); if (a < 0 || b < 0 || a === b) { dragId = null; return; } const mv = dragId; mutate(s => { const [m] = s.layers.splice(a, 1); s.layers.splice(b, 0, m); }, '', {panel: false}); dragId = null; sel = mv; drawLayers(); });
        lay.addEventListener('dragend', () => { dragId = null; lay.querySelectorAll('.is-drag').forEach(x => x.classList.remove('is-drag')); });
        /* ── sur la carte : déplacer les éléments, se déplacer, zoomer, écrire ── */
        const svgPt = (ev, svg) => { const m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
        const ownerOf = g => { if (g.dataset.clDrag && ['legend', 'scale', 'north', 'title'].includes(g.dataset.clDrag)) return '_deco'; return g.dataset.clDrag || g.dataset.clTgt; };
        const isLocked = lid => (lid === '_deco' ? spec.deco.locked : !!layerOf(lid)?.locked);
        let drag = null;
        mapBox.addEventListener('pointerdown', e => {
            if (e.button !== 0) return; const svg = mapBox.querySelector('svg'); if (!svg) return;
            const g = e.target.closest('[data-cl-drag], [data-cl-tgt]'), pt = svgPt(e, svg);
            if (g && !ro) {
                const lid = ownerOf(g);
                if (lid !== '_deco' && layerOf(lid)) { sel = lid; drawLayers(); drawPanel(); }
                if (isLocked(lid)) { A().toast?.(T('Calque « {n} » verrouillé 🔒', {n: lid === '_deco' ? T('Titre, légende, échelle, nord') : lname(layerOf(lid))})); }
                else { drag = {kind: g.dataset.clTgt ? 'tgt' : 'el', g, key: g.dataset.clDrag || g.dataset.clTgt, x0: pt[0], y0: pt[1], tr: g.getAttribute('transform') || '', svg, moved: false}; g.setPointerCapture?.(e.pointerId); e.preventDefault(); return; }
            }
            // se déplacer
            const lid = e.target.closest('[data-cl-layer]')?.dataset.clLayer; if (lid && layerOf(lid) && sel !== lid) { sel = lid; drawLayers(); drawPanel(); }
            if (locked()) return; // 🔒 vue bloquée : pas de déplacement
            drag = {kind: 'pan', x0: pt[0], y0: pt[1], svg, moved: false, mapG: svg.querySelector('[data-cl-pan]')}; mapBox.setPointerCapture?.(e.pointerId);
        });
        mapBox.addEventListener('pointermove', e => {
            if (!drag) return; const pt = svgPt(e, drag.svg), dx = pt[0] - drag.x0, dy = pt[1] - drag.y0; if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true; drag.dx = dx; drag.dy = dy;
            if (drag.kind === 'pan') { drag.mapG?.setAttribute('transform', `translate(${f1(dx)} ${f1(dy)})`); return; }
            if (drag.kind === 'tgt') { drag.g.setAttribute('cx', f1(+drag.g.getAttribute('cx') + (dx - (drag.ldx || 0)))); drag.g.setAttribute('cy', f1(+drag.g.getAttribute('cy') + (dy - (drag.ldy || 0)))); drag.ldx = dx; drag.ldy = dy; return; }
            drag.g.setAttribute('transform', `translate(${f1(dx)} ${f1(dy)}) ${drag.tr}`);
        });
        const endDrag = () => {
            const d = drag; drag = null; if (!d || !d.moved) return;
            if (d.kind === 'pan') { const pr = project(spec.view.bbox, W0(), H0(), spec.view.projection), a = pr.inv(-d.dx, H0() - d.dy), b = pr.inv(W0() - d.dx, -d.dy); mutate(s => { s.view.bbox = [a[0], a[1], b[0], b[1]]; }, '', {panel: false, layers: false}); return; }
            const L = layerOf(d.key);
            if (d.kind === 'tgt') { const pr = project(spec.view.bbox, W0(), H0(), spec.view.projection); const cx = +d.g.getAttribute('cx'), cy = +d.g.getAttribute('cy'); mutate(s => { const l = s.layers.find(x => x.id === d.key); if (l) l.style.tgt = pr.inv(cx, cy); }, '', {panel: false, layers: false}); return; }
            if (['legend', 'scale', 'north', 'title'].includes(d.key)) { const m = d.tr.match(/translate\(([-\d.]+)[ ,]([-\d.]+)\)/); const x = (m ? +m[1] : 0) + d.dx, y = (m ? +m[2] : 0) + d.dy; mutate(s => { s.deco[d.key].x = f1(x); s.deco[d.key].y = f1(y); }, '', {panel: false, layers: false}); return; }
            if (L) mutate(s => { const l = s.layers.find(x => x.id === d.key); l.style.x = f1(num(l.style.x, l.type === 'text' ? W0() / 2 : W0() * .15) + d.dx); l.style.y = f1(num(l.style.y, l.type === 'text' ? H0() / 2 : H0() * .8) + d.dy); }, '', {panel: false, layers: false});
        };
        mapBox.addEventListener('pointerup', endDrag); mapBox.addEventListener('pointercancel', () => { if (drag?.kind === 'pan') drag.mapG?.removeAttribute('transform'); drag = null; });
        function zoomAt(x, y, f) { const pr = project(spec.view.bbox, W0(), H0(), spec.view.projection), a = pr.inv(x - x * f, H0() - (H0() - y) * f), b = pr.inv(x + (W0() - x) * f, y - y * f); mutate(s => { s.view.bbox = [a[0], a[1], b[0], b[1]]; }, 'zoom', {panel: false, layers: false}); }
        let wheelT = 0;
        mapBox.addEventListener('wheel', e => { if (locked()) return; /* 🔒 la page défile */ e.preventDefault(); const now = Date.now(); if (now - wheelT < 90) return; wheelT = now; const svg = mapBox.querySelector('svg'); if (!svg) return; const [x, y] = svgPt(e, svg); zoomAt(x, y, e.deltaY < 0 ? .8 : 1.25); }, {passive: false});
        mapBox.addEventListener('keydown', e => { if (locked() && /^Arrow/.test(e.key)) return; const st = 60, map = {ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st]}; if (map[e.key]) { e.preventDefault(); const [dx, dy] = map[e.key]; const pr = project(spec.view.bbox, W0(), H0(), spec.view.projection), a = pr.inv(dx, H0() + dy), b = pr.inv(W0() + dx, dy); mutate(s => { s.view.bbox = [a[0], a[1], b[0], b[1]]; }, 'pan', {panel: false, layers: false}); } else if (e.key === '+' || e.key === '=') { e.preventDefault(); cmd('zin'); } else if (e.key === '-') { e.preventDefault(); cmd('zout'); } });
        /** ⤢ Tout voir : l'étendue de tous les calques visibles qui en ont une (points, zones, fichiers, dessins, vieille carte calée…) */
        function fitPoints() {
            const b = unionBox(spec.layers.filter(L => L.visible !== false).map(L => layerExtent(L, dataSync(L, spec), spec.view.bbox)).filter(Boolean));
            if (!b) { A().toast?.(T('Aucun point à cadrer.')); return; }
            mutate(s => { s.view.bbox = fitBox(b, .1); }, '', {panel: false, layers: false});
        }
        // double-clic : écrire le texte là où il est
        mapBox.addEventListener('dblclick', e => {
            const g = e.target.closest('[data-cl-text]'); if (!g || ro) return; const L = layerOf(g.dataset.clText); if (!L) return; e.preventDefault();
            if (L.locked) { A().toast?.(T('Calque « {n} » verrouillé 🔒', {n: lname(L)})); return; }
            const r = g.getBoundingClientRect(), box = mapBox.getBoundingClientRect(), ta = document.createElement('textarea');
            ta.className = 'cl-edit'; ta.value = L.style.text ?? ''; ta.setAttribute('aria-label', T('Le texte'));
            ta.style.left = `${Math.max(0, r.left - box.left)}px`; ta.style.top = `${Math.max(0, r.top - box.top)}px`; ta.style.minWidth = `${Math.max(120, r.width + 20)}px`;
            mapBox.appendChild(ta); ta.focus(); ta.select();
            let over = false; const done = ok => { if (over || !ta.isConnected) return; over = true; const v = ta.value; ta.remove(); if (ok && v !== (L.style.text ?? '')) { lastKey = ''; mutate(s => { const l = s.layers.find(x => x.id === L.id); if (l) l.style.text = v; }); } };
            ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); done(true); } if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done(false); } });
            ta.addEventListener('blur', () => done(true));
        });
        /* ── fermer ── */
        /** une carte jamais enregistrée où l'on a fait autre chose que se déplacer (↶ jusqu'au début : plus rien à perdre) */
        const worked = () => { if (!hist.length || hist.length > 100) return !!hist.length; const bare = h => JSON.stringify({...JSON.parse(h.s), view: 0}), a = hist[0], b = snap(); return bare(a) !== bare(b) || Object.keys({...a.d, ...b.d}).some(k => a.d[k] !== b.d[k]); };
        /** × et Échap : la même question que les autres ateliers avant de tout perdre (ouverte depuis le Dessin vectoriel, la carte y retourne en fermant : rien à demander) */
        async function leave() { if (el.isConnected && dirty && !ro && !id && opts.from?.kind !== 'vector' && worked() && !await A().confirmBox('Les dernières modifications seront perdues.', {title: 'Fermer sans enregistrer ?', okLabel: 'Fermer sans enregistrer', danger: true})) return; close(); }
        async function close({silent = false} = {}) {
            if (!el.isConnected) return;
            if (!silent && dirty && !ro && id) { try { await save(); } catch (e) { if (e.asked || !await A().confirmBox('Les dernières modifications seront perdues.', {title: 'Fermer sans enregistrer ?', okLabel: 'Fermer sans enregistrer', danger: true})) return; } if (!el.isConnected) return; } // « autre fenêtre » sans réponse, ou serveur arrêté : la carte reste ouverte, rien n’est perdu
            document.removeEventListener('keydown', lostKey); try { el.close(); } catch (_) {} el.remove(); if (!document.querySelector('.cl-tool')) document.documentElement.classList.remove('cl-open');
            if (current === api) current = null;
            if (!silent) opts.onClose?.(id);
            if (!silent && dirty && !ro && !id) A().toast?.(T('Carte fermée sans l’enregistrer.'));
        }
        const fillFrom = m => { const D = new Map((m.layers || []).filter(L => L.data).map(L => [L.id, L])); spec.layers.forEach(L => { const x = D.get(L.id); if (L.store && !L.data && x) L.data = x.data; }); if (spec.frozen?.store) spec.frozen.data = {...(m.frozen?.data || {}), ...(spec.frozen.data || {})};
            [...hist, ...fut].forEach(h => { const s = JSON.parse(h.s); s.layers.forEach(L => { const x = D.get(L.id); if (L.store && !h.d[L.id] && x) h.d[L.id] = textOf(x.data); }); }); drawAll(); };
        const api = {el, opts, live: () => spec, mutate, undoable, name: () => name, dirty: () => dirty, pristine: () => !hist.length && !!id && !dirty, filled: () => drawAll(), fill: fillFrom,
            /** remplace la carte montrée sans étape ↶ (relue du serveur, ou réunie avec une autre fenêtre) */
            reset: s => { spec = normalize(s); hist.length = 0; fut.length = 0; dirty = false; if (!layerOf(sel) && !sel.startsWith('_')) sel = '_fond'; drawAll(); status('saved'); }, merge: s => { spec = normalize(s); if (!layerOf(sel) && !sel.startsWith('_')) sel = '_fond'; },
            spec: () => clone(spec), set: s => { mutate(x => { Object.keys(x).forEach(k => delete x[k]); Object.assign(x, normalize(s)); }); }, close, save, id: () => id, select: lid => { sel = lid; drawAll(); }, redraw: () => drawAll(), drawMap: () => drawMap(), sel: () => sel, ro,
            dataOf: lid => { const L = layerOf(lid); return L ? dataSync(L, spec) : null; }, extentOf: lid => { const L = layerOf(lid); return L ? layerExtent(L, dataSync(L, spec), spec.view.bbox) : null; }, load: lid => { const L = layerOf(lid); return L ? loadLayer(L, spec) : Promise.resolve(null); }};
        current = api;
        drawAll(); status(id && !dirty ? 'saved' : '');
        SEP()?.attach?.(api);
        openHooks.forEach(fn => { try { fn(api, opts); } catch (e) { console.error(e); } });
        Promise.allSettled(spec.layers.map(L => (srcOf(L) ? loadLayer(L, spec) : null))).then(() => { if (el.isConnected) { drawMap(); drawLayers(); if (sel && !sel.startsWith('_')) drawPanel(); } });
        setTimeout(() => el.focus({preventScroll: true}), 0);
        return api;
    }

    /* ═════════ D4 : dans les Diagrammes (un nouveau type), un outil à part, et « 🖌 Dessiner cette carte » ═════════ */
    /** ouvrir depuis l'éditeur des diagrammes (heritage-diagrams.js : kind.openTool) — onglet 📈 Diagrammes ou Graphiques */
    function openTool({id = 0, name = '', spec = null, host = null, onBack = null, onClose = null, onCreated = null, onSave = null} = {}) {
        const h = open(spec && Array.isArray(spec.layers) ? spec : blank(), {id, name, from: {kind: host ? 'diagram-tab' : 'diagram'}, onCreated, onSaved: sid => { onSave?.(sid); ext.diagrammesOnglet?.refresh?.(); },
            onClose: () => { if (host) onBack?.(); else onClose?.(); }});
        if (host && h) { host.innerHTML = `<div class="cl-host"><p>🖌 ${esc(T('La carte est ouverte en plein écran.'))}</p><button type="button" class="button" data-cl-reopen>↗ ${esc(T('Rouvrir la carte'))}</button></div>`;
            host.querySelector('[data-cl-reopen]').addEventListener('click', () => openTool({id: h.id(), name, spec: h.spec(), host, onBack, onClose, onCreated, onSave})); }
        return h ? {id: h.id(), flush: () => (h.el.isConnected && h.id() ? h.save().catch(() => {}) : null), tool: h} : null;
    }
    function registerKind() {
        const R = ext.diagramRender; if (!R?.KINDS || R.KINDS[KIND]) return !!R?.KINDS;
        R.KINDS[KIND] = {icon: '🖌', label: 'Carte à dessiner (calques et styles)', group: 'Cartes à dessiner', noLegend: true, noSheet: true, grids: [], options: [],
            help: 'Comme un logiciel de dessin : calques, styles tout faits, textes et annotations, sur les lieux de ta famille.',
            sample: () => ({...blank(), kind: KIND, o: {}}),
            render: (s, W) => { const ss = normalize(s); const w = Math.max(200, Math.round(W)), h = Math.round(w * ss.view.height / ss.view.width); return {svg: renderSync(s, {width: w, height: h, data: s.__cl}), h}; },
            /** ro.share : ce qui sort de l'app (image, PDF, film, panier…), figé, sans les personnes vivantes ni confidentielles ; si la vérification échoue, une carte sans calque */
            resolve: async (s0, ro = {}) => {
                try {
                    let s = s0; if (SEP()?.loose(s)) { s = clone(s); await SEP().hydrate(s); }
                    if (ro.share) return {...s, ...(await ext.carteLibreExport.prepare(s)).spec, kind: s.kind, __cl: null};
                    return {...s, __cl: normalize(s).frozen?.data ? null : await collect(s)};
                } catch (e) { if (!ro.share) throw e; console.error(e); const {frozen, __cl, ...rest} = s0; void frozen; void __cl; return {...rest, layers: []}; }
            },
            /** 🔒 la Spec telle qu'elle part dans un fichier : les données rangées dedans, sans ces personnes (un calque lié ne garde que le nom de sa source) */
            sansVivants: async s0 => {
                const s = clone(s0), clean = async d => (await ext.carteLibreExport.cleanData(d)).data, own = (s.layers || []).filter(L => L?.data?.features); delete s.__cl;
                if (s.frozen?.data) s.frozen.data = await clean(s.frozen.data);
                if (own.length) { const d = await clean(Object.fromEntries(own.map(L => [L.id, L.data]))); own.forEach(L => { L.data = d[L.id]; }); }
                return s;
            },
            openTool, describe: s => T('Carte à dessiner : {n} calques.', {n: (s.layers || []).length})};
        return true;
    }
    // Listes → 🛠️ Outils de modification → 🖌 Cartes à dessiner
    ext.editToolsExtra = ext.editToolsExtra || [];
    if (!ext.editToolsExtra.some(t => t.key === 'cartelibre')) ext.editToolsExtra.push({key: 'cartelibre', icon: '🖌', label: 'Cartes à dessiner', what: 'carte',
        load: async () => ((await A().api('diagrams')).diagrams || []).filter(d => d.kind === KIND).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: '<span class="h-et-ico">🖌</span>', info: T('{n} calques', {n: (d.spec?.layers || []).length})})),
        open: async (id, again) => { const d = await loadDiagram(id); if (!d) { A().toast?.(T('Carte introuvable.'), 'error'); return; } open(d.spec, {id: d.id, name: d.name, from: {kind: 'tool'}, onClose: again, onSaved: () => {}}); },
        create: again => open(blank(), {from: {kind: 'tool'}, onClose: again, onCreated: () => again?.()}),
        rename: async (id, nm) => { const d = await loadDiagram(id); if (d) await saveSpec(id, nm, d.spec); },
        remove: async id => { await post('trash_diagrams', {ids: [id]}); return {undo: async () => post('restore_diagrams', {ids: [id]})}; }, undo: true, createLabel: '＋ Nouvelle carte'});

    /** « 🖌 Dessiner cette carte » : depuis la Carte, une petite carte, une carte des diagrammes */
    const drawFrom = (spec, from) => open(spec, {from});
    if (hasDoc()) {
        document.addEventListener('click', e => {
            const b = e.target.closest?.('[data-cl-draw]'); if (!b) return; e.preventDefault(); e.stopPropagation();
            const k = b.dataset.clDraw;
            if (k === 'map') return drawFrom(fromMap(), {kind: 'map'});
            if (k === 'minimap') { const ctl = ext.miniMapOf?.(b); return drawFrom(fromMiniMap(ctl), {kind: 'minimap'}); }
        }, true);
    }

    const carteLibre = {open, render, renderSync, registerSource, registerTool, registerExporter, registerPlacer, onOpen, addHook, hooks, sources, tools, exporters, collect, exportAs, newSpec, sample, normalize,
        fromMap, fromMiniMap, fromDiagram, drawFrom, layerExtent, fitBox, PRESETS, presets, breaks, project, scaleBar, familyPoints, current: () => current, KIND, CATS, openTool, registerKind, dataCache};
    ext.carteLibre = carteLibre;
    // les sources arrivées avant le moteur (heritage-carte-libre-sources.js : LCNDA_EXT.carteLibrePending = [[clé, def]…])
    const flushPending = () => { const P = ext.carteLibrePending; if (!Array.isArray(P)) return; while (P.length) { const [k, d] = P.shift() || []; if (k && d && !sources[k]) { try { registerSource(k, d); } catch (e) { console.error(e); } } } };
    flushPending();
    try { const ev = new (root.CustomEvent || Event)('lcnda:carte-libre-ready'); if (hasDoc()) document.dispatchEvent(ev); } catch (_) {}
    registerKind();
    if (hasDoc()) document.addEventListener('DOMContentLoaded', () => registerKind());
    if (typeof module !== 'undefined' && module.exports) module.exports = carteLibre;
})();
