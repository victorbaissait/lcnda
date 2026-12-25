/* LCNDA — 🖌 Carte à dessiner, fonctions 9 à 19 (maquette validée : docs/design/cartes-separees-qgis.html) : la PORTE D'ENTRÉE, légère, chargée avec la carte.
 *  Elle pose les entrées dans 🧰 Outils et ⤓ Exporter ; le reste arrive au premier usage (app-a-la-demande.js, groupe « carteDonnees ») :
 *   · données : heritage-carte-donnees-core.js (calculs), heritage-carte-donnees-ui.js (📂 formats, 🌐 flux, 🧮 calculatrice, 🔎 question SQL, 📝 formulaires, 🧬 relations) ;
 *   · dessin  : heritage-carte-dessin.js (✏️ modifier, 🧲 accrochage, 📐 précision, 🩺 vérifier), heritage-carte-dessin-calage.js (🗺️ calage précis, GeoTIFF) ;
 *   · moteurs : app-carte-{geometrie,expressions,formats,raster}-core.js.
 *  Tout ce qui change la carte passe par la poignée de l'outil : « ↶ Annuler » défait chaque étape ; en consultation, rien ne change et rien ne part.
 *
 *  API : window.LCNDA_EXT.carteDonnees = {
 *    ready() → Promise (les fichiers sont là) ; run(clé, tool) ouvre un outil ; TOOLS
 *    readFile(nom, octets) → Promise<[{name, format, fc, crs, lost}] | [{name, format, layer}] | null>   appelé par « ＋ Ajouter des données » (null : pas pour nous)
 *    afterDraw(tool, idCalque)   une forme vient d'être dessinée : son formulaire s'ouvre si le calque en a un
 *    data : L'ADAPTATEUR DES DONNÉES, le seul endroit qui sait où elles sont (L.data en mémoire ; rangées à part par heritage-cartes-separees.js) :
 *      live(tool) : la Spec montrée, à LIRE seulement ; draft(tool) : un brouillon à changer puis à donner à commit (les lignes y sont partagées, jamais recopiées :
 *      toujours put, jamais un changement sur place) ; frame(tool, bbox) cadre la carte ; layers(tool) ; get(tool, id) → Promise<FC> ;
 *      own(tool, id) → Promise<{spec, L, fc, copied, from}> (une copie à soi si le calque venait de l'arbre ou d'une liste, sans personne vivante ; from : les rangs d'avant) ;
 *      put(spec, L, features) (chaque f.rid reste unique) ; commit(tool, spec, message) (une étape ↶ + le message avec son bouton) ;
 *      clean({id: FC}) → Promise (sans personne vivante ni confidentielle) ; locked(f) : ligne venue de l'arbre (f.ref), en lecture seule
 *  }
 *  Dans la Spec : spec.relations ; calque : L.form, L.meta.sql = {q, auto, inputs, at}, L.meta.flux = {kind, url, …}. Styles : assets/css/carte-donnees-dessin.css.
 *  Textes : assets/i18n/src/carte-donnees-dessin.tsv. Essai : tests/test-carte-donnees-dessin.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, SU = () => ext.carteLibreSigUi;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST);
    const ro = tool => !!tool?.ro || kiosk();
    const toast = (m, k) => A().toast?.(m, k);
    const simple = () => !!ext.modeSimple?.isOpen?.();
    const FC = f => ({type: 'FeatureCollection', features: f || []});

    async function ready() {
        const L = root.LCNDA_LAZY; if (ext.carteDonneesUi && ext.carteDessin && ext.carteCalage) return true;
        if (!L || !(await L.load('carteDonnees'))) throw new Error(T('Un fichier de l’app n’a pas pu se charger : réessaie.'));
        return true;
    }

    /* ═════════ l'adaptateur des données ═════════ */
    const live = tool => tool.live?.() || tool.spec();
    const cp = v => { const t = JSON.stringify(v); return t === undefined ? undefined : JSON.parse(t); };
    const copyBut = (o, keep) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.hasOwn(keep, k) ? keep[k](v) : cp(v)]).filter(([, v]) => v !== undefined));
    const data = {
        live,
        locked: f => !!f?.ref,
        layers: tool => live(tool).layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type)),
        async get(tool, lid) { const L = live(tool).layers.find(x => x.id === lid); if (!L) return FC([]); const fc = await SU().fcOf(tool, lid); return SU().calcFilter(fc, L, {dataOf: x => tool.dataOf(x), spec: live(tool)}); },
        async clean(map) { const f = ext.carteLibreExport?.cleanData; const r = f ? (await f(map, {hideLiving: true})).data : map, out = {}; for (const [k, fc] of Object.entries(r)) out[k] = {...fc, features: (fc?.features || []).filter(x => !x.properties?.private && !x.properties?.living && !x.properties?.vivant)}; return out; },
        draft: tool => copyBut(live(tool), {layers: l => l.map(L => copyBut(L, {data: x => x})), frozen: z => (z ? copyBut(z, {data: x => (x ? {...x} : x)}) : z)}),
        /** cadrer la carte sur [ouest, sud, est, nord] : une seule étape ↶ pour une suite de cadrages ; en consultation, seulement à l'écran */
        frame(tool, bbox) { if (tool.ro) { live(tool).view.bbox = bbox; tool.drawMap?.(); return; } tool.mutate(s => { s.view.bbox = bbox; }, 'cd-vue', {panel: false, layers: false}); },
        async own(tool, lid) {
            const gone = () => new Error(T('Ce calque n’existe plus.')), L0 = live(tool).layers.find(x => x.id === lid); if (!L0) throw gone();
            const copied = !!L0.source || (!L0.data?.features && !L0.store); let fc = null, from = null; // L.store sans L.data : ses lignes, rangées à part, ne sont pas encore lues
            if (copied) { const src = await SU().fcOf(tool, lid); fc = (await data.clean({[lid]: {...src, features: src.features.map((f, i) => ({...f, rang: i}))}}))[lid]; from = fc.features.map(f => f.rang); }
            else if (!L0.data?.features) fc = await SU().fcOf(tool, lid);
            const spec = data.draft(tool), L = spec.layers.find(x => x.id === lid); if (!L) throw gone();
            if (copied) { const was = L.source; L.source = null; L.params = {}; L.meta = {...(L.meta || {}), copiedFrom: was || ''}; data.put(spec, L, fc.features.map(({rid, ref, rang, ...f}) => f), fc); }
            else if (!L.data?.features) { if (!fc.features.length) throw new Error(T('Les lignes de ce calque ne sont pas encore lues : attends un instant, puis réessaie.')); L.data = fc; }
            return {spec, L, fc: spec.frozen?.data?.[lid] || L.data, copied, from};
        },
        put(spec, L, features, base = null) {
            const seen = new Set(), F = features.map(f => { if (f.rid == null) return f; if (!seen.has(f.rid)) { seen.add(f.rid); return f; } const {rid, ref, ...x} = f; return x; }); // une forme coupée en deux : la première garde son numéro
            const fc = {...(base || L.data || {}), type: 'FeatureCollection', features: F}; L.data = fc; if (spec.frozen?.data?.[L.id]) spec.frozen.data[L.id] = fc; if (L.meta?.count != null) L.meta.count = F.length; return fc; },
        commit(tool, spec, message) {
            const had = new Set(live(tool).layers.map(L => L.id)); // un calque neuf reçoit les réglages de départ du moteur ; les autres les ont déjà
            spec.layers = spec.layers.map(L => { if (had.has(L.id)) return L; const {data: d, ...x} = L, n = C().normalize({layers: [x]}).layers[0]; if (!n) return L; if (d) n.data = d; return n; });
            tool.mutate(x => { Object.keys(x).forEach(k => delete x[k]); Object.assign(x, spec); }); if (message) tool.undoable(message); },
    };

    const TOOLS = [
        ['cd-flux', '🌐', 'Ajouter un flux WFS, WMTS ou des tuiles vectorielles…', 'les données d’un service officiel, à ton clic', t => ext.carteDonneesUi.openFlux(t), 'net'],
        ['cd-calc', '🧮', 'Calculatrice de colonnes…', 'écrire un calcul dans une vraie colonne, avec un aperçu', t => ext.carteDonneesUi.openCalc(t), 'edit'],
        ['cd-sql', '🔎', 'Couche calculée par une question (SQL)…', 'lecture seule : elle ne peut rien abîmer', t => ext.carteDonneesUi.openSql(t), 'edit'],
        ['cd-form', '📝', 'Formulaire de saisie d’un calque…', 'listes de choix, champs obligatoires, contrôles', t => ext.carteDonneesUi.openForm(t), 'edit'],
        ['cd-rel', '🧬', 'Relations une à plusieurs…', 'une maison et tous ses habitants', t => ext.carteDonneesUi.openRel(t), ''],
        ['cd-edit', '✎', 'Modifier une forme, dessin de précision…', 'points, couper, trou, île, bords partagés, accrochage, angles et longueurs', t => ext.carteDessin.openEdit(t), 'edit'],
        ['cd-check', '🩺', 'Vérifier et réparer les formes…', 'trous, recouvrements, croisements, doublons', t => ext.carteDessin.openCheck(t), 'edit'],
        ['cd-georef', '🗺️', 'Calage précis d’une carte ancienne…', 'l’erreur de chaque repère, Helmert, projective, GeoTIFF', t => ext.carteCalage.openGeoref(t), 'edit'],
    ];
    const NO = 'Mode consultation : rien ne peut être modifié.';
    async function run(key, tool) {
        const x = TOOLS.find(t => t[0] === key); if (!x || !tool) return null;
        if (simple()) { toast(T('Cet outil avancé n’est pas dans le mode grand-parent.')); return null; }
        if (x[5] && ro(tool)) { toast(T(NO)); return null; }
        await ready(); return x[4](tool);
    }
    /** les formats lus en plus (le nom ou les premiers octets) ; null : le lecteur habituel s'en charge */
    async function readFile(name, u8) {
        const low = String(name || '').toLowerCase(), head = new TextDecoder().decode(u8.subarray(0, 4000));
        const bin = head.startsWith('SQLite format 3') || (u8[0] === 0x66 && u8[1] === 0x67 && u8[2] === 0x62) || (u8[0] === 0x49 && u8[1] === 0x49 && (u8[2] === 42 || u8[2] === 43)) || (u8[0] === 0x4d && u8[1] === 0x4d && (u8[3] === 42 || u8[3] === 43));
        if (!bin && !/\.(gpkg|topojson|gml|dxf|fgb|tiff?|geotiff)$/.test(low) && !/"type"\s*:\s*"Topology"/.test(head) && !/<(\w+:)?FeatureCollection[\s>]/.test(head) && !/^\s*0\s*\r?\n\s*SECTION/.test(head)) return null;
        await ready(); return ext.carteDonneesUi.readFile(name, u8);
    }
    async function afterDraw(tool, lid) { if (ro(tool) || !live(tool).layers.find(L => L.id === lid)?.form?.fields?.length) return; await ready(); const n = tool.dataOf(lid)?.features.length || 0; if (n) ext.carteDonneesUi.editRow(tool, lid, n - 1, {fresh: true}); }

    /** 🔎 les couches calculées se remettent à jour quand un calque qu'elles lisent a changé (jamais en consultation) */
    const timers = new WeakMap();
    function watchSql(tool) {
        if (ro(tool) || !live(tool).layers.some(L => L.meta?.sql?.auto)) return; clearTimeout(timers.get(tool.el));
        timers.set(tool.el, setTimeout(() => { if (tool.el.isConnected) ready().then(() => ext.carteDonneesUi.refreshSql(tool)).catch(() => {}); }, 900));
    }
    /** le panneau du calque : ce qu'il a de particulier, et le bouton pour y aller */
    function panel(c) {
        const L = c.L; if (!L || !['source', 'points'].includes(L.type)) return ''; const b = [], dis = kiosk() ? ' disabled' : '', btn = (k, t) => `<button type="button" class="cl-tb" data-cl-cmd="${k}"${dis}>${esc(T(t))}</button>`;
        if (L.meta?.sql) b.push(`<p class="cl-mini">${esc(T('Couche calculée : {q}', {q: String(L.meta.sql.q).slice(0, 160)}))}</p>${L.meta.sql.error ? `<p class="cl-warn">⚠ ${esc(T('Dernière mise à jour impossible : {e}', {e: L.meta.sql.error}))}</p>` : ''}${btn('cd-sql', '🔎 Changer la question')}`);
        if (L.meta?.flux) b.push(`<p class="cl-mini">${esc(T('Flux : {u} · lu le {d}', {u: L.meta.flux.title || L.meta.flux.url, d: String(L.meta.flux.at || '').slice(0, 10).split('-').reverse().join('/')}))}</p>${btn('cd-flux', '🌐 Mettre à jour le flux')}`);
        if (L.form?.fields?.length) b.push(btn('cd-form', '📝 Son formulaire'));
        if ((c.spec.relations || []).some(r => r.parent === L.id || r.child === L.id)) b.push(`<button type="button" class="cl-tb" data-cl-cmd="cd-rel">${esc(T('🧬 Ses relations'))}</button>`);
        return b.length ? c.sec('cd-plus', '🧾 Ses données', b.map(x => `<div class="cl-row cl-wrap">${x}</div>`).join('')) : '';
    }
    let done = false;
    function install() {
        const CL = C(); if (!CL?.addHook || done) return done; done = true;
        if (!hasDoc()) return true;
        TOOLS.forEach(([k, icon, label, hint]) => { const go = tool => run(k, tool).catch(e => toast(e.message || String(e), 'error')); CL.registerTool(k, {label, icon, hint, run: (spec, {tool} = {}) => { if (tool) go(tool); return null; }}); CL.addHook('command', [k, tool => go(tool)]); });
        const exp = (k, label, icon, hint, fn) => CL.registerExporter(k, {label, icon, hint, run: async (spec, o = {}) => { if (!o.tool) { toast(T('Ouvre la carte pour l’exporter.')); return null; } if (kiosk()) { toast(T('Mode consultation : rien ne part de l’app.')); return null; } try { await ready(); await fn(o.tool); } catch (e) { toast(e.message || String(e), 'error'); } return null; }});
        exp('cd-formats', 'Shapefile, TopoJSON, GML, DXF…', '📂', 'pour un autre logiciel de cartes', t => ext.carteDonneesUi.exportFormats(t));
        exp('cd-geotiff', 'Image de la carte en GeoTIFF…', '🗺️', 'une image qui sait où elle est', t => ext.carteCalage.exportMap(t));
        CL.addHook('panel', panel); CL.addHook('draw', watchSql);
        return true;
    }
    const api = {ready, run, readFile, afterDraw, data, TOOLS, install, ro, simple};
    ext.carteDonnees = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (!install() && typeof document !== 'undefined') { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
})();
