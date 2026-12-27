/**
 * 🌐 Mon site web : Listes → 🛠️ Outils de modification → « 🌐 Mon site web ».
 * Un éditeur à deux faces qui se suivent :
 *  - ✨ Visuel : l'aperçu du site (iframe sandbox « allow-scripts », origine opaque : tes scripts n'y voient que ton site,
 *    jamais l'app) ; on y clique un élément (« Ceci est : header.site-entete »), on lui donne un nom, une balise, une classe,
 *    un id, des couleurs, des marges ; on y écrit le texte (T Écrire) ; on y glisse des blocs ; ▶ Tester fait tourner tes
 *    scripts et suivre les liens ; aperçu ordinateur / tablette / téléphone ;
 *  - </> Code : HTML de la page, CSS et JS du site, avec coloration, complétion et Emmet (heritage-site-web-code.js) ;
 *    taper dans le code met l'aperçu à jour tout de suite ; un clic dans le code choisit l'élément dans l'aperçu et
 *    inversement (comme l'aperçu en direct de Phoenix Code).
 * Blocs, modèles, pont de l'aperçu : heritage-site-web-blocs.js. Base, nettoyage, blocs de la généalogie, export :
 * lib/website.php (tables websites, website_versions). Styles : assets/css/site-web.css.
 */
(() => {
    'use strict';
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const K = () => ext.siteKit;
    const CODE = () => ext.siteCode;
    const esc = v => (A()?.escapeHtml ? A().escapeHtml(v ?? '') : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const toast = (...a) => A().toast(...a);
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s); // 🌐 docs/I18N.md
    /** un champ de l'aide-mémoire fait de morceaux « a; b*; c » : chaque morceau traduit (les noms de balises restent tels quels) */
    const i18nList = v => String(v ?? '').split(/;\s*/).map(x => { const star = /\*$/.test(x), core = x.replace(/\*$/, '').trim(); return i18n(core) + (star ? '*' : ''); }).join('; ');
    const trVal = v => (i18n(v) === v ? i18nList(v) : i18n(v)); // une valeur entière connue, sinon morceau par morceau
    /** 🎬 🎧 vidéos et sons du site : leurs infos cachées restent si FFmpeg manque (mêmes phrases que lib/website.php SITE_AV_KEPT_NOTE / SITE_AV_FAILED_NOTE) */
    const AV_KEPT_NOTE = 'Vidéos et sons : leurs infos cachées (lieu GPS, appareil) sont restées, car FFmpeg n’est pas installé sur cet ordinateur.';
    const AV_FAILED_NOTE = 'Vidéos et sons : FFmpeg n’a pas réussi à retirer les infos cachées (lieu GPS, appareil) de certains fichiers ; ils sont partis tels quels.';
    /** l'aide « installer FFmpeg » du convertisseur (app-convertir.js ext.convert.help), avec la raison du site ; false si elle n'est pas chargée */
    const ffHelpOk = () => !!ext.convert?.help;
    const ffHelp = () => ext.convert?.help?.({why: i18n('Pour retirer le lieu GPS et l’appareil des vidéos et des sons de ton site, l’appli se sert de FFmpeg, s’il est installé sur cet ordinateur. Rien n’est réencodé : l’image et le son restent les mêmes.')});
    const ffHelpButton = () => `<button type="button" class="link-button" data-sw-ffhelp>${esc(i18n('Comment installer FFmpeg'))}</button>`;
    const plural = (n, w, m) => (A()?.plural ? A().plural(n, w, m) : `${n} ${w}${n > 1 ? 's' : ''}`);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
    const PREF_KEY = 'genealogie-site-web';
    const prefs = () => { try { const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } catch (_) { return {}; } };
    const pref = (k, d) => { const v = prefs()[k]; return v === undefined ? d : v; };
    const setPref = (k, v) => { try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), [k]: v})); } catch (_) {} };
    /* 📐 Les écrans du site (points de rupture) : chacun a un nom, une icône, la largeur de l'aperçu et sa requête @media
       (vide pour le premier, l'écran de base). Gardés dans le site : site.breakpoints. */
    const BP0 = () => [{id: 'desktop', name: 'Ordinateur', icon: '🖥', width: 1280, query: ''}, {id: 'tablet', name: 'Tablette', icon: '💻', width: 820, query: '(max-width: 820px)'}, {id: 'phone', name: 'Téléphone', icon: '📱', width: 390, query: '(max-width: 480px)'}];
    const normMq = x => String(x || '').replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*:\s*/g, ': ').trim().toLowerCase();
    const cleanBp = (b, i) => ({id: String(b?.id || '').replace(/[^\w-]/g, '').slice(0, 24) || `bp${i}`, name: String(b?.name || 'Écran').slice(0, 40), icon: String(b?.icon || '▭').slice(0, 4), width: Math.round(clamp(b?.width || 800, 200, 3840)), query: i ? String(b?.query || '').replace(/[{};<>]/g, '').slice(0, 200).trim() : ''});
    /* une requête @media ↔ des choix simples (la fenêtre « Gérer les écrans ») */
    const MQ_KINDS = [['max', 'Jusqu’à … px de large'], ['min', 'À partir de … px de large'], ['range', 'Entre … et … px'], ['portrait', 'En portrait (plus haut que large)'], ['landscape', 'En paysage (plus large que haut)'], ['dark', 'Mode sombre de l’appareil'], ['light', 'Mode clair de l’appareil'], ['print', 'À l’impression'], ['touch', 'Écran tactile (sans souris)'], ['motion', 'Animations réduites'], ['custom', 'Requête écrite à la main']];
    const MQ_FIXED = {portrait: '(orientation: portrait)', landscape: '(orientation: landscape)', dark: '(prefers-color-scheme: dark)', light: '(prefers-color-scheme: light)', print: 'print', touch: '(hover: none)', motion: '(prefers-reduced-motion: reduce)'};
    const parseMq = q => {
        const n = normMq(q); let m;
        for (const [k, v] of Object.entries(MQ_FIXED)) if (n === v) return {kind: k, a: 0, b: 0, custom: n};
        if ((m = /^\(max-width: (\d+)px\)$/.exec(n))) return {kind: 'max', a: +m[1], b: 0, custom: n};
        if ((m = /^\(min-width: (\d+)px\)$/.exec(n))) return {kind: 'min', a: +m[1], b: 0, custom: n};
        if ((m = /^\(min-width: (\d+)px\) and \(max-width: (\d+)px\)$/.exec(n))) return {kind: 'range', a: +m[1], b: +m[2], custom: n};
        return {kind: 'custom', a: 0, b: 0, custom: String(q || '')};
    };
    const buildMq = ({kind, a, b, custom}) => MQ_FIXED[kind] || (kind === 'max' ? `(max-width: ${a}px)` : kind === 'min' ? `(min-width: ${a}px)` : kind === 'range' ? `(min-width: ${a}px) and (max-width: ${b}px)` : String(custom || '').replace(/[{};<>]/g, '').trim());
    /** la largeur w répond-elle aux conditions de largeur de la requête ? (null : la requête ne parle pas de largeur) */
    const mqWidth = (q, w) => { const n = normMq(q); let ok = null, m; const re = /\((max|min)-width: (\d+(?:\.\d+)?)px\)/g; while ((m = re.exec(n))) ok = (ok ?? true) && (m[1] === 'max' ? w <= +m[2] : w >= +m[2]); return ok; };
    /** une requête que la largeur de l'aperçu ne suffit pas à montrer (sombre, impression, paysage…) : l'aperçu la fait « vraie » */
    const mqSimulated = q => /prefers-color-scheme|print|orientation|hover|pointer|prefers-reduced-motion|prefers-contrast/.test(normMq(q));
    const TAG_CHOICES = ['div', 'header', 'nav', 'main', 'section', 'article', 'aside', 'footer', 'figure', 'p', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'span', 'a'];
    const ROLES = [['header', 'En-tête', 'site-entete'], ['nav', 'Menu', 'site-menu'], ['main', 'Contenu principal', 'contenu'], ['section', 'Section', 'section'], ['footer', 'Pied de page', 'site-pied'], ['div', 'Carte', 'carte']];
    const NAMES = ['En-tête', 'Menu', 'Bandeau', 'Contenu principal', 'Section', 'Texte', 'Carte', 'Galerie', 'Image', 'Colonne', 'Citation', 'Contact', 'Pied de page', 'Vidéo', 'Son', 'Transcription', 'Dessin', 'Document', 'Diaporama'];
    const HELP = {select: 'Clic : choisir un élément (« Ceci est… ») · double-clic sur un texte : l’écrire · glisse un bloc depuis ＋ Blocs', text: 'Clic dans un texte pour l’écrire · Échap : fini · le code suit tout seul', play: '▶ Ton site comme un visiteur : tes scripts tournent, les liens entre pages marchent'};
    const KIND_LABEL = {menu: 'Menu (tenu à jour)', person: 'Fiche', tree: 'Arbre', timeline: 'Frise', map: 'Carte', chart: 'Chiffres', photos: 'Photos d’une personne', place: 'Gens d’un lieu', diagram: 'Diagramme', arbrevif: 'Arbre interactif', frisevive: 'Frise interactive', mur: 'Mur des descendants', chiffresvifs: 'Chiffres de la famille', pdf: 'Document PDF'};
    /* 🎨 Styles → Espacements : [sélecteur, propriété, nom, valeur de départ (px), maximum] */
    const SPACING = [['.section', 'padding-block', 'Espace en haut et en bas des sections', 40, 160], ['.conteneur', 'padding-inline', 'Marge des côtés du contenu', 20, 120], ['.colonnes, .galerie', 'gap', 'Espace entre colonnes et photos', 24, 80], ['p', 'margin-bottom', 'Espace sous les paragraphes', 17, 60], ['h1, h2, h3', 'margin-bottom', 'Espace sous les titres', 12, 60], ['.carte', 'padding', 'Espace intérieur des cartes', 20, 80]];
    const MAX_HTML = 2000000;
    /* 🗂 les fichiers du site en plus de style.css et script.js (site.files) : chemin, sorte, contenu, pages où ils sont liés */
    const FILE_KINDS = {html: {ico: '‹›', label: 'HTML'}, php: {ico: 'php', label: 'PHP'}, css: {ico: '#', label: 'CSS'}, js: {ico: 'JS', label: 'JavaScript'}, json: {ico: '{}', label: 'JSON'}, txt: {ico: '¶', label: 'Texte'}, image: {ico: '🖼', label: 'Image'}, md: {ico: 'M↓', label: 'Markdown'}}; // md : une page écrite en Markdown (p.md)
    const extOf = path => (/\.([a-z0-9]+)$/i.exec(String(path || '')) || [])[1]?.toLowerCase() || '';
    const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'avif'];
    const kindOfExt = e => (IMG_EXT.includes(e) ? 'image' : ({htm: 'html', html: 'html', php: 'php', css: 'css', js: 'js', mjs: 'js', json: 'json'})[e] || 'txt');
    const TEXT_EXT = ['html', 'htm', 'php', 'css', 'js', 'mjs', 'json', 'txt', 'md', 'csv', 'xml'];
    /** les images du site (dossier importé) : src="img/a.png", url(../img/a.png) → leur « data: », pour l'aperçu */
    const inlineImages = (text, files) => { const imgs = new Map(files.filter(f => f.kind === 'image').map(f => [f.path, f.content])); if (!imgs.size || !text) return text;
        return text.replace(/((?:src|href|poster)\s*=\s*["']|url\(\s*["']?)((?:\.\/|\.\.\/)*)([a-z0-9\-_./]+\.(?:png|jpe?g|gif|webp|svg|ico|avif))(?=["')?#\s])/gi, (m, a, up, p) => (imgs.has(p.toLowerCase()) ? a + imgs.get(p.toLowerCase()) : m)); };
    const cleanPath = p => String(p || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\\/g, '/').replace(/[^a-z0-9\-_./]+/g, '-').split('/').filter(x => x && x !== '.' && x !== '..').join('/').replace(/^[.\-]+/, '').slice(0, 120);
    /** « Cours.php » → ['Cours', 'php'] ; sans .html / .php : [nom, ''] */
    const splitExt = n => { const m = /^(.*?)\.(php|html?)\s*$/i.exec(String(n || '').trim()); return m && m[1].trim() ? [m[1].trim(), m[2].toLowerCase() === 'php' ? 'php' : 'html'] : [String(n || '').trim(), '']; };
    const pageFile = p => `${p.slug}.${p.ext === 'php' ? 'php' : 'html'}`;
    const codeLang = kind => (kind === 'css' ? 'css' : kind === 'js' || kind === 'json' ? 'js' : kind === 'md' ? 'md' : 'html');


    const FOND_KEYS = ['fond', 'fondP', 'fondImg', 'fondSize', 'fondRep', 'fondCol']; // 🧩 le motif du fond du site (pickFond)
    const themeCss = t => { const f = x => `'${String(x || 'Georgia').replace(/'/g, '')}', Georgia, serif`; return `:root{--lc-principale:${t.primary};--lc-accent:${t.accent};--lc-fond:${t.bg};--lc-texte:${t.text};--lc-police:${f(t.font)};--lc-police-titres:${f(t.headFont)};--lc-largeur:${t.width}px;--lc-arrondi:${t.radius}px;--lc-taille:${t.size}px}${t.fondImg ? `\nhtml body{${t.fondCol ? `background-color:${t.fondCol};` : ''}background-image:${t.fondImg};background-size:${t.fondSize};background-repeat:${t.fondRep};background-position:0 0}` : ''}`; }; // 🧩 + le motif du fond (catalogue commun : pickFond ; le même CSS que lib/website.php)
    /** 🖌 les cadres des blocs de la généalogie (heritage-cadres.js) : celui de tous (theme.cadre), puis celui de chacun (data-cadre="bw:5;bc:rouge") ;
     *  le même CSS que le site exporté ou publié (lib/website.php : website_cadres_css) */
    const cadreCss = site => {
        const C = window.LCNDA_EXT?.cadres; if (!C) return '';
        const imp = st => C.inline(st).split(';').filter(Boolean).map(d => `${d} !important`).join(';');
        const all = C.clean(site.theme?.cadre), out = [], seen = new Set();
        if (!C.isEmpty(all)) out.push(`[data-lc-block]{${imp(all)}}`);
        site.pages.forEach(p => String(p.html || '').replace(/\sdata-cadre\s*=\s*"([^"]{1,200})"/gi, (m, v) => { const st = C.fromAttr(v), a = C.toAttr(st); if (a && !seen.has(a)) { seen.add(a); out.push(`[data-lc-block][data-cadre="${a}"]{${imp(C.merge(all, st))}}`); } return m; }));
        return out.length ? `/* 🖌 Cadres des blocs (LCNDA) */\n${out.join('\n')}` : '';
    };
    const styleMap = s => { const m = new Map(); String(s || '').split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) { const k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim(); if (k && v) m.set(k, v); } }); return m; };
    const styleStr = m => [...m].map(([k, v]) => `${k}: ${v}`).join('; ');
    const rgbHex = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c || ''); if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return ''; return '#' + [m[1], m[2], m[3]].map(x => Number(x).toString(16).padStart(2, '0')).join(''); };
    const px = v => Math.round(parseFloat(v) || 0);
    const newId = () => 'p' + Math.random().toString(36).slice(2, 9);
    const slugOf = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'page';

    /** un site vide (forme attendue par lib/website.php) */
    function blankSite() {
        const k = K(); const ctx = {title: 'Mon site'};
        return {v: 1, settings: {lang: 'fr', title: 'Mon site', desc: '', tpl: 'blank', credit: true}, theme: {primary: '#7a2a2a', accent: '#c8a45c', bg: '#fbf8f3', text: '#2b2420', font: 'Georgia', headFont: 'Georgia', width: 1100, radius: 8, size: 17}, css: k.BASE_CSS, js: '',
            pages: [{id: newId(), name: 'Accueil', slug: 'index', ext: 'html', title: '', desc: '', html: ['header', 'text', 'footer'].map(b => k.BLOCKS.find(x => x.key === b).html(ctx)).join('\n\n') + '\n'}]};
    }
    function normalizeSite(d) {
        const b = blankSite(); d = d && typeof d === 'object' ? d : {};
        const pages = Array.isArray(d.pages) && d.pages.length ? d.pages.map((p, i) => ({id: String(p.id || newId()), name: String(p.name || (i ? `Page ${i + 1}` : 'Accueil')), slug: i ? String(p.slug || slugOf(p.name)) : 'index', title: String(p.title || ''), desc: String(p.desc || ''), html: String(p.html || ''), ext: p.ext === 'php' ? 'php' : 'html', ...(typeof p.md === 'string' && p.ext !== 'php' ? {md: p.md} : {})})) : b.pages; // md : 📝 une page écrite en Markdown
        const frozen = d.frozen && typeof d.frozen === 'object' && !Array.isArray(d.frozen) ? {...d.frozen} : {};
        const bps = Array.isArray(d.breakpoints) && d.breakpoints.length ? d.breakpoints.slice(0, 12).map(cleanBp) : BP0();
        const seen = new Set(['style.css', 'script.js', ...pages.map(pageFile)]);
        const files = (Array.isArray(d.files) ? d.files : []).map(f => { const path = cleanPath(f?.path); return {id: String(f?.id || '').replace(/[^\w-]/g, '').slice(0, 24) || `f${newId().slice(1)}`, path, kind: kindOfExt(extOf(path)), content: String(f?.content ?? ''), pages: Array.isArray(f?.pages) ? f.pages.map(String).slice(0, 200) : []}; })
            .filter(f => f.path && !seen.has(f.path) && seen.add(f.path)).slice(0, 300);
        return {v: 1, settings: {...b.settings, ...(d.settings || {})}, theme: {...b.theme, ...(d.theme || {})}, css: typeof d.css === 'string' ? d.css : b.css, js: typeof d.js === 'string' ? d.js : '', pages, files, frozen, breakpoints: bps, ...(d.v5a && typeof d.v5a === 'object' && !Array.isArray(d.v5a) ? {v5a: d.v5a} : {}), ...(d.avb && typeof d.avb === 'object' && !Array.isArray(d.avb) ? {avb: d.avb} : {}), ...(d.avA && typeof d.avA === 'object' && !Array.isArray(d.avA) ? {avA: d.avA} : {})}; // v5a : réglages du site familial complet (heritage-site-web-v5a.js)
    }

    /* ═════ 🗺 Les cartes sur leur fond ═════ */
    const mapKey = a => `map:${Number(a.person) || 0}:${a.scope === 'ancestors' ? 'ancestors' : 'person'}:${clamp(Number(a.gens) || 6, 1, 12)}:${/^[a-z0-9_]{1,30}$/.test(a.fond || '') ? a.fond : 'svg'}`;
    const ptsKey = a => `${Number(a.person) || 0}:${a.scope === 'ancestors' ? 'ancestors' : 'person'}:${clamp(Number(a.gens) || 6, 1, 12)}`;
    /** la mention à garder sous la carte (les conditions de chaque fond) */
    const creditOf = bg => {
        const b = String(bg || '');
        if (/^(dark|light|minimal|roads)$/.test(b)) return '© Esri · © les contributeurs d’OpenStreetMap'; if (b === 'voyager') return '© OpenStreetMap France · © les contributeurs d’OpenStreetMap';
        if (b === 'relief') return '© OpenTopoMap (CC-BY-SA) · © les contributeurs d’OpenStreetMap';
        if (b === 'ohm') return '© les contributeurs d’OpenHistoricalMap';
        if (b === 'cyclosm') return '© CyclOSM · © les contributeurs d’OpenStreetMap';
        if (b === 'wikimedia') return '© Wikimedia · © les contributeurs d’OpenStreetMap';
        if (/^(satellite|esri_)/.test(b)) return '© Esri et ses fournisseurs';
        if (/^cassini/.test(b)) return '© BnF · IGN (Géoplateforme) — carte de Cassini';
        if (b === 'etatmajor' || /^ign_(ortho|scan|hr|planv2|parcels)/.test(b)) return '© IGN — Géoplateforme';
        if (/^ign_es/.test(b)) return '© Instituto Geográfico Nacional (Espagne)';
        if (/^(nls_|gsgs|london)/.test(b)) return '© National Library of Scotland';
        if (/^swisstopo/.test(b)) return '© swisstopo';
        if (/^(ferraris|vandermaelen|popp|frickx|buurtwegen)$/.test(b)) return '© Digitaal Vlaanderen (Geopunt)';
        if (b === 'cartoweb') return '© IGN Belgique (Cartoweb)';
        if (/^usgs/.test(b)) return '© USGS';
        if (/^nasa/.test(b)) return '© NASA (GIBS)';
        if (b === 'offline') return 'Fond hors ligne de LCNDA (contours des communes)';
        return '© les contributeurs d’OpenStreetMap';
    };
    /** les fonds qu'un site publié peut aussi montrer en carte interactive (même liste que SITE_MAP_LIVE, lib/website.php) */
    const LIVE_FONDS = ['osm', 'osmfr', 'osmde', 'cyclosm', 'relief', 'light', 'dark', 'minimal', 'roads', 'voyager', 'ohm'];
    const TILE = 256, lon2x = (lng, z) => (lng + 180) / 360 * TILE * 2 ** z, lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * TILE * 2 ** z; };
    const loadTile = (src, cors) => new Promise(res => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; const t = setTimeout(() => { im.src = ''; res(null); }, 9000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.referrerPolicy = 'strict-origin-when-cross-origin'; im.src = src; });
    const offlineTile = (z, x, y) => `api.php?action=offline_tile&z=${z}&x=${x}&y=${y}`;
    /** les lieux posés sur les tuiles du fond choisi → {img (JPEG), credit, w, h, view} ; sans réseau, ou si un fond ne permet pas la copie : le fond hors ligne */
    async function composeMap(pts, bg, W = 760, H = 460) {
        const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
        let z = 13;
        for (; z > 2; z--) { const w = lon2x(Math.max(...lngs), z) - lon2x(Math.min(...lngs), z), h = lat2y(Math.min(...lats), z) - lat2y(Math.max(...lats), z); if (w <= W - 140 && h <= H - 110) break; }
        if (pts.length === 1) z = Math.min(z, 10);
        const cx = (lon2x(Math.min(...lngs), z) + lon2x(Math.max(...lngs), z)) / 2, cy = (lat2y(Math.min(...lats), z) + lat2y(Math.max(...lats), z)) / 2, x0 = cx - W / 2, y0 = cy - H / 2, n = 2 ** z;
        const toLng = x => x / (TILE * n) * 360 - 180, toLat = y => { const m = Math.PI - 2 * Math.PI * y / (TILE * n); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(m) - Math.exp(-m))); };
        const draw = async useOffline => {
            const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
            g.fillStyle = '#e8eef3'; g.fillRect(0, 0, W, H);
            const jobs = [];
            for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + W) / TILE); tx++) for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + H) / TILE); ty++) {
                if (ty < 0 || ty >= n) continue; const xx = ((tx % n) + n) % n;
                const online = !useOffline && A()?.mapTileUrl ? String(A().mapTileUrl(bg, z, xx, ty) || '') : '';
                jobs.push((async () => { let im = /^https:/.test(online) ? await loadTile(online, true) : null; if (!im) im = await loadTile(offlineTile(z, xx, ty), false); if (im) g.drawImage(im, tx * TILE - x0, ty * TILE - y0, TILE, TILE); })());
            }
            await Promise.all(jobs);
            const shown = pts.slice(0, 300);
            shown.forEach(p => { const x = lon2x(p.lng, z) - x0, y = lat2y(p.lat, z) - y0, r = Math.min(14, 4 + 2 * p.n); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = 'rgba(122,42,42,.85)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); });
            g.font = '600 13px system-ui, sans-serif'; g.lineJoin = 'round';
            shown.slice(0, 14).forEach(p => { const x = lon2x(p.lng, z) - x0, y = lat2y(p.lat, z) - y0, r = Math.min(14, 4 + 2 * p.n), t = String(p.name || '').split(',')[0].slice(0, 30); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(t, x + r + 4, y + 4); g.fillStyle = '#222'; g.fillText(t, x + r + 4, y + 4); });
            const credit = useOffline ? creditOf('offline') : creditOf(bg);
            g.font = '11px system-ui, sans-serif'; const cw = g.measureText(credit).width + 12; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W - cw, H - 18, cw, 18); g.fillStyle = '#333'; g.fillText(credit, W - cw + 6, H - 5);
            return {img: cv.toDataURL('image/jpeg', .86), credit, w: W, h: H, view: {lat: Math.round(toLat(cy) * 1e5) / 1e5, lng: Math.round(toLng(cx) * 1e5) / 1e5, z}};
        };
        try { return await draw(bg === 'offline'); } catch (_) { return draw(true); } // un fond dont l'image ne peut pas être copiée (canvas « sali ») : le fond hors ligne
    }

    class Editor {
        constructor(o = {}) {
            this.ctx = o; this.id = Number(o.id || 0); this.name = o.name || 'Mon site'; this.rev = o.rev || '';
            this.site = normalizeSite(o.data); this.pageIdx = 0; this.sel = null; this.mode = 'select'; this.dirty = !!o.dirty;
            this.blockCache = new Map(); this.mapPts = new Map(); this.blocksCss = ''; this.ready = false; this.codeTab = pref('codeTab', 'html');
            this.view = innerWidth < 760 ? 'visual' : pref('view', innerWidth < 900 ? 'visual' : 'split'); this.device = innerWidth < 760 ? 'phone' : pref('device', 'desktop'); this.freeW = 0; this.zoom = 1; this.zoomMode = 'fit'; this.left = pref('left', 'blocks');
        }
        $(s) { return this.dlg?.querySelector(s); }
        $$(s) { return [...(this.dlg?.querySelectorAll(s) || [])]; }
        page() { return this.site.pages[this.pageIdx] || this.site.pages[0]; }
        bps() { return this.site.breakpoints; }
        bp(id = this.device) { return this.bps().find(b => b.id === id) || this.bps()[0]; }
        /** la largeur de l'aperçu : celle de l'écran choisi, ou une largeur libre (poignée au bord de l'aperçu) */
        devW() { return this.freeW || this.bp().width; }
        get mediaBase() { return new URL('media/', location.href).href; }

        open() {
            const U = UI();
            const dlg = this.dlg = document.createElement('dialog');
            dlg.className = 'modal sw-dlg'; dlg.dataset.ownClose = '1'; dlg.setAttribute('data-no-foot', '');
            const top = U.editorTopbar({icon: '🌐', name: this.name, nameAttrs: 'data-sw-name', menus: [{html: '<nav data-sw-menus></nav>'}], undo: true, status: this.id && !this.dirty ? 'saved' : '',
                buttons: {export: {attrs: 'data-sw-cmd="export"', title: 'Le site entier (.zip, à mettre en ligne) ou une page seule (.html)'}, save: {attrs: 'data-sw-cmd="save"'}, full: ext.fullButton ? {attrs: 'data-full-toggle="website"', title: 'Plein écran (⛶)'} : null, close: {attrs: 'data-sw-cmd="close"'}}});
            dlg.innerHTML = `<div class="sw">${top}
                <div class="sw-main">
                    <nav class="sw-rail" data-sw-rail aria-label="Outils">
                        <button type="button" class="ed-tool" data-sw-mode="select" data-shortcut="V" title="Choisir un élément de la page" aria-label="Choisir">↖</button>
                        <button type="button" class="ed-tool" data-sw-mode="text" data-shortcut="T" title="Écrire le texte dans la page" aria-label="Écrire">T</button>
                        <button type="button" class="ed-tool" data-sw-mode="play" data-shortcut="P" title="▶ Tester : comme un visiteur (tes scripts tournent, les liens marchent)" aria-label="Tester">▶</button>
                        <button type="button" class="ed-tool" data-sw-left="blocks" data-shortcut="B" title="＋ Blocs : glisse-les dans la page" aria-label="Blocs">＋</button>
                        <button type="button" class="ed-tool" data-sw-left="pages" title="📄 Les pages du site" aria-label="Pages">📄</button>
                        <button type="button" class="ed-tool" data-sw-left="styles" title="🎨 Couleurs, polices, largeur du site" aria-label="Styles">🎨</button>
                        <button type="button" class="ed-tool" data-sw-view-toggle title="</> Montrer ou cacher le code" aria-label="Code">&lt;/&gt;</button>
                    </nav>
                    <aside class="sw-left" data-sw-leftpane aria-label="Panneau de gauche"></aside>
                    <section class="sw-center">
                        <div class="sw-bar">
                            <label class="sw-pagepick">📄 <select data-sw-page aria-label="Page"></select></label>
                            <div class="segmented sw-views" role="tablist" aria-label="Affichage">${[['visual', '✨ Visuel'], ['split', '◫ Les deux'], ['code', '</> Code']].map(([k, l]) => `<button type="button" data-sw-view="${k}">${esc(l)}</button>`).join('')}</div>
                            <span class="sw-panes"><button type="button" class="button small secondary" data-sw-toggle="left" title="Montrer ou cacher le panneau de gauche (Blocs, Pages, Styles)" aria-label="Panneau de gauche">◧</button><button type="button" class="button small secondary" data-sw-toggle="panel" title="Montrer ou cacher le panneau « Ceci est… »" aria-label="Panneau Ceci est">◨</button></span>
                            <span class="sw-layout" data-sw-layout><button type="button" class="button small secondary" data-sw-swap title="Inverser l’aperçu et le code" aria-label="Inverser l’aperçu et le code">⇄</button><button type="button" class="button small secondary" data-sw-orient title="Côte à côte, ou l’un au-dessus de l’autre" aria-label="Côte à côte ou l’un au-dessus de l’autre">⬓</button></span>
                            <div class="segmented sw-devices" role="tablist" aria-label="Taille de l’écran" data-sw-devices></div>
                            <span class="spacer"></span>
                            <button type="button" class="button small secondary" data-sw-cmd="compat" title="🧭 Navigateurs : ce qui pourrait ne pas marcher sur Safari, Firefox, un vieux téléphone… et imiter un navigateur" aria-label="Navigateurs">🧭</button>
                            ${ext.siteAvance ? `<button type="button" class="button small secondary" data-sw-cmd="avA" title="${esc(i18n('Site avancé : thèmes, clair/sombre, fil d’Ariane, plan du site, modèles de pages, visionneuse, images légères, verrou des pages, sous-sites par branche'))}">${esc(i18n('✨ Avancé'))}</button>` : ''}
                            ${ext.siteV5a ? `<button type="button" class="button small secondary" data-sw-cmd="v5a" title="${esc(i18n('Site familial complet : pages de toutes les personnes, index des noms, recherche, sitemap, verrou, mentions légales, langues, actualités, QR code'))}">${esc(i18n('🌳 Familial'))}</button>` : ''}
                            ${ext.siteAvb ? `<button type="button" class="button small secondary" data-sw-cmd="avb-audit" title="${esc(i18n('♿ Accessibilité : contrastes, textes des images, titres, liens vagues, petits textes — chacun avec « corriger »'))}" aria-label="${esc(i18n('Accessibilité'))}">♿</button><button type="button" class="button small secondary" data-sw-cmd="avb" title="${esc(i18n('Diffusion et qualité : liens, moteurs, langues, hors ligne, visiteurs, auteurs, présentation, livre, nom de domaine'))}">${esc(i18n('🚀 Diffusion'))}</button>` : ''}
                            <button type="button" class="button small secondary" data-sw-cmd="publish" title="Mettre le site en ligne : Netlify, GitHub Pages ou ton hébergement (FTP sécurisé)">📤 Publier</button>
                            <button type="button" class="button small secondary" data-sw-cmd="browser" title="Ouvrir cette page dans un onglet du navigateur, comme un visiteur (isolée de l’app)">↗ Aperçu</button>
                        </div>
                        <div class="sw-work" data-sw-work>
                            <div class="sw-stage" data-sw-stage data-ctx-off><div class="sw-sizer" data-sw-sizer><div class="sw-device" data-sw-devbox><iframe class="sw-frame" data-sw-frame title="Aperçu du site" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe></div><span class="sw-wgrip" data-sw-wgrip title="Glisser pour essayer une autre largeur (double-clic : celle de l’écran)" aria-hidden="true"></span><span class="sw-wtag" data-sw-wtag hidden></span></div></div>
                            <div class="sw-split" data-sw-split role="separator" tabindex="0" aria-label="Partager l’aperçu et le code" title="Glisser pour partager l’aperçu et le code (double-clic : moitié-moitié)"></div>
                            <div class="sw-code" data-sw-code>
                                <div class="sw-ftabbar"><div class="sw-ftabs" data-sw-ftabs role="tablist" aria-label="Fichiers ouverts"></div><button type="button" class="sw-fbtn" data-sw-fnew title="Nouveau fichier : page HTML ou PHP, CSS, JS, morceau PHP (en-tête…)" aria-label="Nouveau fichier">＋</button><button type="button" class="sw-fbtn" data-sw-fall title="Tous les fichiers du site" aria-label="Tous les fichiers">☰</button><button type="button" class="sw-fbtn" data-sw-code2 title="Deux fichiers : côte à côte ou l’un au-dessus de l’autre" aria-label="Deux fichiers">◫</button><button type="button" class="sw-fbtn" data-sw-ftstyle title="Onglets de fichiers, ou les trois boutons HTML / CSS / JS" aria-label="Changer l’affichage des fichiers">⇆</button></div>
                                <div class="sw-codebar"><button type="button" class="button small secondary sw-quickbtn" data-sw-quickbtn hidden title="Voir et modifier le CSS de cette classe ou de cet id (⌘E), comme l’édition rapide de Phoenix Code"></button><span class="sw-mqnav" data-sw-mqnav hidden><button type="button" class="button small secondary" data-sw-mqgo title="Aller à un bloc @media du CSS">@media ▾</button></span><span class="sw-codehelp" data-sw-codehelp></span></div>
                                <div class="sw-codepanes" data-sw-codepanes><div class="sw-codehost" data-sw-codehost></div>
                                    <div class="sw-code2" data-sw-code2box hidden><div class="sw-code2bar"><select data-sw-code2sel aria-label="Fichier du deuxième éditeur"></select><button type="button" class="sw-fbtn" data-sw-code2or title="Côte à côte, ou l’un au-dessus de l’autre" aria-label="Changer le sens">⬓</button><button type="button" class="sw-fbtn" data-sw-code2x title="Fermer le deuxième fichier" aria-label="Fermer le deuxième fichier">×</button></div><div class="sw-codehost" data-sw-code2host></div></div></div>
                                <div class="sw-console" data-sw-console hidden><div class="sw-conhead"><b>🧾 ${esc(i18n('Console', {ctx: 'console'}))}</b><small class="sw-muted" data-sw-concount></small><span class="spacer"></span><button type="button" class="sw-fbtn" data-sw-conclear title="${esc(i18n('Vider la console'))}" aria-label="${esc(i18n('Vider la console'))}">⌫</button><button type="button" class="sw-fbtn" data-sw-conx title="${esc(i18n('Fermer la console'))}" aria-label="${esc(i18n('Fermer la console'))}">×</button></div><ol class="sw-conlist" data-sw-conlist aria-live="polite"></ol></div>
                                <div class="sw-quick" data-sw-quick hidden></div>
                            </div>
                        </div>
                    </section>
                    <aside class="sw-panel" data-sw-panel aria-label="Ceci est…"></aside>
                    <button type="button" class="sw-reopen sw-reopen-r" data-sw-toggle="panel" data-sw-reopen="panel" hidden title="Remontrer le panneau « Ceci est… »">◂ Ceci est…</button>
                    <button type="button" class="sw-reopen sw-reopen-l" data-sw-toggle="left" data-sw-reopen="left" hidden title="Remontrer le panneau Blocs, Pages, Styles">Blocs · Pages · Styles ▸</button>
                </div></div>`;
            document.body.appendChild(dlg);
            ext.fullInit?.(dlg, 'website', true);
            dlg.showModal();
            this.frame = this.$('[data-sw-frame]'); this.stage = this.$('[data-sw-stage]'); this.devbox = this.$('[data-sw-devbox]'); this.sizer = this.$('[data-sw-sizer]');
            U.editorRail?.(this.$('[data-sw-rail]'), {breaks: ['[data-sw-left="blocks"]', '[data-sw-view-toggle]']});
            this.status = U.editorStatus({where: '', help: HELP.select, zoom: {get: () => this.zoom, set: k => { this.zoomMode = 'manual'; this.setZoom(k); }, fit: () => { this.zoomMode = 'fit'; this.fit(); }, min: 0.25, max: 2}, wheel: this.stage});
            this.$('.sw').appendChild(this.status);
            U.saveMenu?.(this.$('.ui-topbar [data-sw-cmd="save"]'), () => [{icon: '⧉', label: 'Enregistrer une copie…', run: () => this.saveAs()}, {icon: '🕘', label: 'Enregistrer comme nouvelle version', run: () => this.saveVersion()}, '-', {icon: '↗', label: 'Ouvrir l’aperçu dans le navigateur', run: () => this.openBrowser()}]);
            U.editorMenus?.(this.$('[data-sw-menus]'), this.menus());
            this.code = CODE().createAuto(this.$('[data-sw-codehost]'), {...this.codeOpts(), lang: codeLang(this.tabInfo(this.tabKey())?.kind || 'html'), value: this.codeValue(), label: 'Code du site', onChange: v => this.codeChanged(v), onCursor: p => this.codeCursor(p)}); // CodeMirror quand le code se montre (heritage-site-web-cm.js), sinon l'éditeur simple
            ext.editorKeysAttach?.(dlg, 'website'); // ⌨️ des raccourcis à soi pour les commandes du site et du code
            this.hist = U.editorHistory({get: () => JSON.stringify({site: {...this.site, frozen: undefined}, page: this.pageIdx}), set: s => { const fz = this.site.frozen; this.site = normalizeSite(s.site); this.site.frozen = fz; this.pageIdx = clamp(s.page, 0, this.site.pages.length - 1); this.sel = null; this.afterRestore(); }, onChange: h => this.histButtons(h)});
            this.onMsg = e => this.message(e); window.addEventListener('message', this.onMsg);
            // l'aperçu s'ajuste quand la place change, une fois par image et seulement si la taille a vraiment changé (pas de va-et-vient avec une barre de défilement)
            this.ro = new ResizeObserver(() => { const w = this.$('[data-sw-work]'); if (w && w.dataset.view === 'split' && w.dataset.orient !== this.orientNow()) return this.applyView(); if (this.zoomMode !== 'fit') return; cancelAnimationFrame(this.fitRaf); this.fitRaf = requestAnimationFrame(() => { const k = `${this.stage.clientWidth}x${this.stage.clientHeight}`; if (k === this.fitKey) return; this.fitKey = k; this.fit(); }); }); this.ro.observe(this.stage);
            if (matchMedia('(max-width: 760px)').matches) this.$('[data-sw-leftpane]').hidden = true; // téléphone : le panneau s'ouvre par la colonne d'outils
            else if (pref('leftHidden', false)) this.$('[data-sw-leftpane]').hidden = true;
            if (pref('panelHidden', false)) this.$('[data-sw-panel]').hidden = true;
            ['left', 'panel'].forEach(w => { const h = this.$(w === 'left' ? '[data-sw-leftpane]' : '[data-sw-panel]').hidden; this.$$(`.sw-panes [data-sw-toggle="${w}"]`).forEach(b => b.classList.toggle('is-active', !h)); const tb = this.$(`[data-sw-reopen="${w}"]`); if (tb) tb.hidden = !h || (w === 'left' && matchMedia('(max-width: 760px)').matches); });
            this.bind();
            this.paintLeft(); this.paintPages(); this.paintPanel(); this.applyView(); this.applyDevice(); this.setMode('select', true);
            this.imitate = ext.siteCompat?.BROWSERS.some(b => b.id === pref('imitate', '')) ? pref('imitate', '') : ''; if (this.imitate) this.setImitate(this.imitate);
            this.reload();
            api('website_render', {blocks: '[]'}).then(r => { if (r?.live && typeof r.live === 'object' && !Array.isArray(r.live)) { this._live = r.live; this.pushHtml(); } if (r?.css && !this.blocksCss) { this.blocksCss = r.css; this.pushCss(); } }).catch(() => {}); // styles des blocs, fonds des cartes interactives
            fetch('assets/js/heritage-site-web-diaporama.js?v=1').then(r => (r.ok ? r.text() : '')).then(t => { if (t) this.diapoJs = t; }).catch(() => {}); // 🎞️ les boutons ‹ › du diaporama, en mode ▶ Tester (pas pendant qu'on modifie : ils seraient enregistrés dans la page)
            fetch(document.querySelector('script[src*="site-carte-vive"]')?.src || 'assets/js/site-carte-vive.js?v=2').then(r => (r.ok ? r.text() : '')).then(t => { if (t && !this.carteJs) { this.carteJs = t; if (this.frame) this.reload(); } }).catch(() => {}); // la carte interactive bouge aussi ici // les styles des blocs (menu…), même sans bloc de la généalogie
            fetch('assets/js/site-course-vive.js?v=2').then(r => (r.ok ? r.text() : '')).then(t => { if (t && !this.courseJs) { this.courseJs = t; if (this.frame && Object.keys(this.site.frozen).some(key => key.startsWith('course:'))) this.reload(); } }).catch(() => {}); // 🎢 une course à manipuler
            this.hist.reset();
            if (this.dirty) U.savedStatus?.(dlg, 'dirty');
            setTimeout(() => this.refreshFrozen().catch(() => {}), 50);
            ext.siteWeb.current = this;
            return this;
        }

        /* ── menus E1 ── */
        menus() {
            const k = K();
            return {
                Fichier: () => [{icon: '＋', label: 'Nouveau site…', run: () => chooseTemplate(this.ctx)}, {icon: '📂', label: 'Ouvrir un dossier…', run: () => importFolder(this.ctx)}, {icon: '⤒', label: 'Importer un site (.zip)…', run: () => importZip(this.ctx)}, {icon: '🗂', label: 'Mes sites…', run: () => this.sitesMenu(this.$('[data-sw-sites]') || this.$('.ui-topbar'))}, {icon: '💾', label: 'Enregistrer', shortcut: '⌘S', run: () => this.save()}, {icon: '⧉', label: 'Enregistrer une copie…', run: () => this.saveAs()},
                    {icon: '🕘', label: 'Enregistrer comme nouvelle version', run: () => this.saveVersion()}, {icon: '🕘', label: 'Versions…', run: () => this.versions()}, '-',
                    {icon: '⤓', label: 'Exporter…', run: () => this.exportDialog()}, ...(ext.siteV5a ? [{icon: '🌳', label: 'Site familial complet…', run: () => ext.siteV5a.open(this)}] : []), ...(ext.siteAvance ? [{icon: '✨', label: 'Site avancé…', run: () => ext.siteAvance.open(this)}] : []), ...(ext.siteAvb ? [{icon: '🚀', label: 'Diffusion et qualité…', run: () => ext.siteAvb.open(this)}, {icon: '📕', label: 'Le site en livre…', run: () => ext.siteAvb.open(this, 'livre')}, {icon: '♿', label: 'Accessibilité…', run: () => ext.siteAvb.audit(this)}] : []), {icon: '📤', label: 'Publier en ligne…', run: () => this.publishDialog()}, {icon: '↗', label: 'Ouvrir l’aperçu dans le navigateur', run: () => this.openBrowser()}, '-', {icon: '×', label: 'Fermer', run: () => this.close()}],
                Édition: () => [{icon: '↶', label: 'Annuler', shortcut: '⌘Z', disabled: !this.hist.canUndo(), run: () => this.undo()}, {icon: '↷', label: 'Rétablir', shortcut: '⇧⌘Z', disabled: !this.hist.canRedo(), run: () => this.redo()}, '-',
                    {icon: '↑', label: 'Monter l’élément', disabled: !this.sel, run: () => this.move(-1)}, {icon: '↓', label: 'Descendre l’élément', disabled: !this.sel, run: () => this.move(1)}, {icon: '⧉', label: 'Dupliquer l’élément', disabled: !this.sel, run: () => this.duplicate()},
                    {icon: '</>', label: 'Voir l’élément dans le code', disabled: !this.sel, run: () => this.revealInCode(true)}, {icon: '🔎', label: 'Chercher dans tout le site…', shortcut: '⇧⌘F', run: () => this.searchAll()}, '-', {icon: '🗑', label: 'Supprimer l’élément', danger: true, disabled: !this.sel, run: () => this.remove()}],
                // les blocs de la page tout de suite ; les autres familles (images, vidéo et son, généalogie) dans un second petit menu : le menu tient dans l'écran
                Insertion: () => { const of = g => k.BLOCKS.filter(b => b.group === g).map(b => ({icon: b.icon, label: b.label, run: () => this.insertBlock(b.key)}));
                    const sub = ([g, gl]) => ({icon: {img: '🖼', media: '🎬', genea: '🌳'}[g] || '＋', label: `${i18n(gl)}…`, run: () => setTimeout(() => UI().menuAt(this.$('[data-ui-menu="Insertion"]') || this.dlg, of(g), {title: i18n(gl)}), 0)});
                    return [...of('page'), '-', ...k.GROUPS.filter(([g]) => g !== 'page').map(sub), '-', {icon: '📄', label: 'Nouvelle page…', run: () => this.addPage()}, {icon: '📝', label: 'Nouvelle page en Markdown…', run: () => this.addPage({md: true})}]; },
                Affichage: () => [...[['visual', '✨ Visuel'], ['split', '◫ Visuel et code'], ['code', '</> Code']].map(([v, l]) => ({label: l, checked: this.view === v, run: () => this.setView(v)})), '-',
                    {icon: '⇄', label: 'Inverser l’aperçu et le code', run: () => this.setLayout({swap: !this.swap})}, {icon: '⬓', label: this.orientNow() === 'row' ? 'L’un au-dessus de l’autre' : 'Côte à côte', run: () => this.setLayout({orient: this.orientNow() === 'row' ? 'col' : 'row'})}, '-',
                    ...this.bps().map(b => ({icon: b.icon, label: `${i18n(b.name)} (${b.width} px)`, checked: this.device === b.id && !this.freeW, run: () => this.setDevice(b.id)})), {icon: '⚙', label: 'Gérer les écrans (@media)…', run: () => this.bpDialog()}, '-',
                    ...(ext.siteCompat ? [{icon: '🧭', label: 'Navigateurs : vérifier le site…', run: () => this.compatDialog()}, ...[{id: '', name: 'Aucun (l’aperçu seul)', icon: '▭'}, ...ext.siteCompat.BROWSERS].map(b => ({icon: b.icon, label: b.id ? i18n('Imiter {name}', {name: b.name}) : b.name, checked: (this.imitate || '') === b.id, run: () => this.setImitate(b.id)})), '-'] : []),
                    {icon: '◧', label: 'Panneau de gauche (Blocs, Pages, Styles)', checked: !this.$('[data-sw-leftpane]')?.hidden, run: () => this.togglePane('left')}, {icon: '◨', label: 'Panneau « Ceci est… »', checked: !this.$('[data-sw-panel]')?.hidden, run: () => this.togglePane('panel')}, '-',
                    {icon: '◫', label: 'Deux fichiers (côte à côte ou l’un au-dessus de l’autre)', checked: !this.$('[data-sw-code2box]')?.hidden, run: () => this.toggleCode2()}, {icon: '🧾', label: 'Console de l’aperçu (▶ Tester)', checked: !this.$('[data-sw-console]')?.hidden, run: () => this.toggleConsole()}, {icon: '⚙️', label: 'Confort de l’éditeur de code…', run: () => { if (this.view === 'visual') this.setView('split'); setTimeout(() => this.code.run('comfort'), 60); }}, {icon: '🎨', label: 'CSS de la classe ou de l’id (édition rapide)', shortcut: '⌘E', run: () => this.openQuick(this.sel ? this.selSels() : this.quickAt)}, '-',
                    {label: 'Fichiers en onglets (comme Phoenix Code)', checked: this.ftStyle === 'tabs', run: () => this.setFtStyle('tabs')}, {label: 'Fichiers en trois boutons (HTML / CSS / JS)', checked: this.ftStyle !== 'tabs', run: () => this.setFtStyle('simple')}, '-',
                    {icon: '⤢', label: 'Ajuster à la fenêtre', shortcut: '⌘0', run: () => { this.zoomMode = 'fit'; this.fit(); }}, {label: '100 % (taille réelle)', shortcut: '⌘1', run: () => { this.zoomMode = 'manual'; this.setZoom(1); }}, '-',
                    {icon: '⟳', label: 'Relire les blocs de la généalogie', run: () => { this.blockCache.clear(); this.reload(); }}],
            };
        }

        bind() {
            const d = this.dlg;
            const conGo = e => { const li = e.target.closest?.('.sw-conlist li[data-file]'); if (!li || (e.type === 'keydown' && e.key !== 'Enter')) return; e.preventDefault(); this.consoleGo(li); };
            d.addEventListener('click', conGo); d.addEventListener('keydown', conGo);
            d.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
            d.addEventListener('click', e => {
                const ft = e.target.closest('[data-sw-ftab]'); if (ft && !e.target.closest('button, input')) return this.openTab(ft.dataset.swFtab);
                const b = e.target.closest('button, [data-sw-open-page]'); if (!b || !d.contains(b)) return;
                const c = b.dataset;
                if (c.uiCmd === 'undo') return this.undo();
                if (c.uiCmd === 'redo') return this.redo();
                if (c.swCmd === 'save') return this.save();
                if (c.swCmd === 'close') return this.close();
                if (c.swCmd === 'export') return this.exportDialog();
                if (c.swCmd === 'browser') return this.openBrowser();
                if (c.swCmd === 'publish') return this.publishDialog();
                if (c.swCmd === 'avA') return ext.siteAvance?.open(this); // ✨ heritage-site-web-avance.js
                if (c.swCmd === 'v5a') return ext.siteV5a?.open(this); // 🌳 heritage-site-web-v5a.js
                if (c.swCmd === 'avb') return ext.siteAvb?.open(this); // 🚀 heritage-site-web-avb.js
                if (c.swCmd === 'avb-audit') return ext.siteAvb?.audit(this); // ♿ heritage-site-web-avb.js
                if (c.swCmd === 'compat') return this.compatDialog();
                if (c.swMode) return this.setMode(c.swMode);
                if (c.swLeft) { const pane = this.$('[data-sw-leftpane]'); if (b.closest('.sw-rail') && this.left === c.swLeft && !pane.hidden) return this.togglePane('left', false); this.left = c.swLeft; setPref('left', this.left); this.paintLeft(); return this.togglePane('left', true); }
                if (b.matches('[data-sw-view-toggle]')) return this.setView(this.view === 'visual' ? 'split' : 'visual');
                if (c.swView) return this.setView(c.swView);
                if (c.swDevice) return this.setDevice(c.swDevice);
                if (b.matches('[data-sw-bpmanage]')) return this.bpDialog();
                if (b.matches('[data-sw-mqgo]')) return this.mqMenu(b);
                if (b.matches('[data-sw-swap]')) return this.setLayout({swap: !this.swap});
                if (b.matches('[data-sw-orient]')) return this.setLayout({orient: this.orientNow() === 'row' ? 'col' : 'row'});
                if (c.swTab) return c.swTab === 'html' ? this.setCodeTab('html') : this.openTab(c.swTab);
                if (c.swFclose) { e.stopPropagation(); return this.closeTab(c.swFclose); }
                if (b.matches('[data-sw-fnew]')) return this.newFileMenu(b);
                if (b.matches('button[data-sw-code2]')) return this.toggleCode2();
                if (b.matches('[data-sw-code2x]')) return this.toggleCode2(false);
                if (b.matches('[data-sw-code2or]')) { setPref('code2Orient', pref('code2Orient', 'row') === 'row' ? 'col' : 'row'); return this.layoutCode2(); }
                if (b.matches('[data-sw-quickbtn]')) return this.openQuick(this.quickAt || []);
                if (b.matches('[data-sw-quickx]')) return this.closeQuick();
                if (c.swQuickgo !== undefined) { const [k, at] = c.swQuickgo.split('|'); this.closeQuick(); this.openTab(k === 'html' ? `p:${this.page().id}` : k); return setTimeout(() => this.code.reveal(Number(at), Number(at)), 40); }
                if (c.swQuicknew !== undefined) { const sel = c.swQuicknew, v = `${this.site.css.replace(/\s*$/, '')}\n\n${sel} {\n  \n}\n`; this.applyChange('css', v, 0); return this.openQuick(this.quickSels || []); }
                if (b.matches('[data-sw-fall]')) return this.allFilesMenu(b);
                if (b.matches('[data-sw-conclear]')) { this.con = []; return this.paintConsole(); }
                if (b.matches('[data-sw-conx]')) return this.toggleConsole(false);
                if (c.swFopen) { this.openTab(c.swFopen); return this.left === 'pages' && this.paintLeft(); }
                if (c.swFrename) return this.renameAsk(c.swFrename);
                if (c.swFtoggle !== undefined) { const cl = this.closedFolders || (this.closedFolders = new Set()); if (cl.has(c.swFtoggle)) cl.delete(c.swFtoggle); else cl.add(c.swFtoggle); return this.paintLeft(); }
                if (c.swFnewin !== undefined) return this.newFileMenu(b, c.swFnewin);
                if (c.swDirnew !== undefined) return this.newFolder(c.swDirnew);
                if (c.swDirmenu !== undefined) return this.folderMenu(b, c.swDirmenu);
                if (c.swFmenu) return this.tabMenu(c.swFmenu, b);
                if (c.swToggle) return this.togglePane(c.swToggle);
                if (b.matches('[data-sw-ftstyle]')) return this.setFtStyle(this.ftStyle === 'tabs' ? 'simple' : 'tabs');
                if (c.swBlock) return this.insertBlock(c.swBlock);
                if (c.swOpenPage) return this.goPage(Number(c.swOpenPage));
                if (c.swPage) return this.pageAction(c.swPage, Number(c.swPi));
                if (c.swState !== undefined) { this.styleState = c.swState; return this.paintPanel(); }
                if (c.swScreen) { this.styleScreen = c.swScreen; if (c.swScreen !== 'all' && this.device !== c.swScreen) this.setDevice(c.swScreen); return this.paintPanel(); }
                if (c.swAct) return this.panelAction(c.swAct, b);
                if (c.swSpscreen) { this.spScreen = c.swSpscreen; return this.paintLeft(); }
                if (c.swSpreset) { const [sel, prop] = c.swSpreset.split('|'), sc = this.spScreen || 'all'; this.setSiteDecl(sel, prop, '', sc === 'all' ? null : this.bp(sc).query, true); return this.paintLeft(); }
                if (c.swRole) return this.setRole(Number(c.swRole));
                if (c.swFont) return this.pickFont(c.swFont);
                if (c.swCadreall !== undefined) return this.cadreAll(b);
                if (c.swFond !== undefined) return this.pickFond(b);
                if (c.swFondoff !== undefined) { this.setFond(''); return this.paintLeft(); }
            });
            d.querySelector('[data-sw-code2sel]').addEventListener('change', e => this.openCode2(e.target.value));
            const strip = d.querySelector('[data-sw-ftabs]');
            strip.addEventListener('dblclick', e => { const t = e.target.closest('[data-sw-ftab]'); if (t) this.renameTab(t.dataset.swFtab); });
            strip.addEventListener('contextmenu', e => { const t = e.target.closest('[data-sw-ftab], [data-sw-tab]'); if (!t) return; e.preventDefault(); const k = t.dataset.swFtab || t.dataset.swTab; this.tabMenu(k === 'html' ? `p:${this.page().id}` : k, {x: e.clientX, y: e.clientY}); });
            strip.addEventListener('auxclick', e => { const t = e.target.closest('[data-sw-ftab]'); if (t && e.button === 1) this.closeTab(t.dataset.swFtab); });
            d.querySelector('[data-sw-name]')?.insertAdjacentHTML('afterend', '<button type="button" class="icon-button small sw-sites-btn" data-sw-sites title="Mes sites : en ouvrir un autre, en créer un, ouvrir un dossier" aria-label="Mes sites">▾</button>');
            d.querySelector('[data-sw-sites]')?.addEventListener('click', e => this.sitesMenu(e.currentTarget));
            d.querySelector('[data-sw-name]').addEventListener('input', e => { this.name = e.target.value.trim() || 'Mon site'; this.changed(); });
            d.querySelector('select[data-sw-page]').addEventListener('change', e => this.goPage(Number(e.target.value)));
            // ⌘S, ⌘Z, V / T / P / B (hors des cases de saisie)
            // ⌘S et ⌘Z même quand le curseur est hors de l'éditeur (après une petite fenêtre) : seulement si l'éditeur est au premier plan
            this.onDocKey = e => {
                if (!(e.metaKey || e.ctrlKey) || d.contains(e.target) || !d.open) return;
                const top = [...document.querySelectorAll('dialog[open]')].pop(); if (top !== d) return;
                const k = e.key.toLowerCase(); if (k === 's') { e.preventDefault(); e.stopPropagation(); this.save(); } else if (k === 'z' && !e.target.closest?.('input, textarea, [contenteditable]')) { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) this.redo(); else this.undo(); }
            };
            document.addEventListener('keydown', this.onDocKey, true);
            d.addEventListener('keydown', e => {
                if (e.altKey && e.target.matches?.('.sw-box-n') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); e.target.value = String((Number(e.target.value) || 0) + (e.key === 'ArrowUp' ? 10 : -10)); e.target.dispatchEvent(new Event('change', {bubbles: true})); return; }
                const mod = e.metaKey || e.ctrlKey, typing = e.target.closest?.('input, textarea, select, [contenteditable]');
                if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); return this.save(); }
                if (mod && e.key.toLowerCase() === 'e') { e.preventDefault(); return this.openQuick(this.sel && !e.target.closest?.('.swc') ? this.selSels() : (this.quickAt || [])); }
                if (mod && e.shiftKey && !e.altKey && (e.key.toLowerCase() === 'f' || e.code === 'KeyF')) { e.preventDefault(); return this.searchAll(); }
                if (e.key === 'Escape' && !this.$('[data-sw-quick]').hidden) { e.preventDefault(); e.stopPropagation(); return this.closeQuick(); }
                if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); return e.shiftKey ? this.redo() : this.undo(); }
                if (e.altKey && !typing && this.sel && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.target.closest?.('.ui-grip, .dnd-grip, [draggable]')) { e.preventDefault(); return this.move(e.key === 'ArrowUp' ? -1 : 1); }
                if (typing || mod || e.altKey) return;
                const k = e.key.toLowerCase();
                if (k === 'v') this.setMode('select'); else if (k === 't') this.setMode('text'); else if (k === 'p') this.setMode('play'); else if (k === 'b') { this.left = 'blocks'; this.paintLeft(); }
                else if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { e.preventDefault(); this.remove(); }
            });
            // panneau de droite et de gauche : les champs
            d.addEventListener('input', e => this.fieldInput(e, false));
            d.addEventListener('change', e => this.fieldInput(e, true));
            // glisser un bloc depuis ＋ Blocs vers l'aperçu (le bloc est retenu ici : le cadre isolé ne reçoit que la position)
            d.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-sw-block]'); if (!b) return; this.dragKey = b.dataset.swBlock; e.dataTransfer.setData('text/plain', `bloc:${this.dragKey}`); e.dataTransfer.effectAllowed = 'copy'; this.stage.classList.add('is-drop'); });
            d.addEventListener('dragend', () => { this.stage.classList.remove('is-drop'); setTimeout(() => { this.dragKey = ''; }, 200); });
            this.bindDrags(); this.bindFileDrag(this.$('[data-sw-leftpane]'));
            // (pas de « load → pas prêt » : l'évènement load arrive APRÈS le message « prêt » du pont et l'effaçait ; seul reload() change la page)
        }

        /* ── l'aperçu ── */
        fillBlocks(html) {
            const k = K(), doc = k.parse(html), missing = [];
            doc.querySelectorAll('[data-lc-block]').forEach(el => {
                const a = k.blockAttrs(el);
                if (a.kind === 'menu') { el.innerHTML = `<ul class="lc-menu-list">${this.site.pages.map(p => `<li><a href="${esc(pageFile(p))}"${p === this.page() ? ' aria-current="page"' : ''}>${esc(p.name)}</a></li>`).join('')}</ul>`; return; }
                if (ext.siteAvance?.fill?.(this, el, a)) return; // ✨ 📄 un PDF : ses pages gardées dans le site
                if (a.kind === 'diagram') { const fz = this.site.frozen[`diagram:${Number(a.diagram) || 0}`]; const cz = this.site.frozen[`course:${Number(a.diagram) || 0}`]; // 🎢 une course se lit et répond au survol (site-course-vive.js)
                    if (typeof fz === 'string' && fz) el.innerHTML = `<figure class="lc-diagramme">${cz?.f ? `<div class="lc-course-vive" data-course="${esc(JSON.stringify(cz))}">${fz}</div>` : fz}</figure>`; else { el.innerHTML = '<p class="lc-note">⏳ Je dessine le diagramme…</p>'; this.freezeDiagram(Number(a.diagram) || 0); } return; }
                if (a.kind === 'map' && a.fond && a.fond !== 'svg') { const mk = mapKey(a), fz = this.site.frozen[mk], pts = this.mapPts.get(ptsKey(a));
                    if (fz?.img && pts) { const live = String(a.vive) === '1' && fz.view ? (this.liveFonds[a.fond] || this.liveFonds.osm) : null;
                        const img = `<img class="lc-map-img" src="${esc(fz.img)}" alt="Carte des lieux">`;
                        el.innerHTML = `<figure class="lc-map">${live ? `<div class="lc-carte-vive" data-carte="${esc(JSON.stringify({tiles: live[0], credit: live[1], max: live[2], view: fz.view, pts: pts.slice(0, 300).map(p => [p.lat, p.lng, String(p.name || '').slice(0, 80), p.n])}))}">${img}</div>` : img}<figcaption><small class="lc-map-credit">${esc(fz.credit || '')}</small>${String(a.vive) === '1' ? '<small class="lc-map-credit">🖐 Dans le site publié, cette carte se déplace et se zoome.</small>' : ''}<ul class="lc-map-list">${pts.map(p => `<li>${esc(p.name)} <small>(${Number(p.n) || 0})</small></li>`).join('')}</ul></figcaption></figure>`; return; }
                    el.innerHTML = '<p class="lc-note">⏳ Je dessine la carte sur son fond…</p>'; this.freezeMap(a); return; }
                const key = k.blockKey(a);
                if (this.blockCache.has(key)) { el.innerHTML = this.blockCache.get(key); return; }
                el.innerHTML = '<p class="lc-note">⏳ Je remplis ce bloc avec ta généalogie…</p>'; missing.push([key, a]);
            });
            if (missing.length) this.fetchBlocks(missing);
            const base = this.mediaBase;
            return inlineImages(doc.body.innerHTML, this.site.files).replace(/(\s(?:src|href|poster)\s*=\s*["'])media\//gi, `$1${base}`).replace(/url\(\s*(["']?)media\//gi, `url($1${base}`);
        }
        /** 🏛️ un diagramme de l'app, dessiné en SVG (Graphiques → Mes diagrammes, avec ses données à jour), gardé dans le site */
        async freezeDiagram(id, force = false) {
            const key = `diagram:${id}`; this.dgPending = this.dgPending || new Set();
            if (!id || this.dgPending.has(key) || (!force && this.site.frozen[key])) return false;
            this.dgPending.add(key);
            let svg = '';
            try { svg = String(await ext.diagramSvg?.(id) || ''); } catch (_) { svg = ''; }
            // 🎢 un diagramme en mouvement : la course à manipuler, relue sans les vivants, à côté de son image fixe
            let course = null; try { const I = ext.diagramsInternals, d = ext.courseMouvement && await I?.get?.(id); if (d && ext.courseMouvement.on(I.specOf(d))) { const sp = await I.resolveLive(I.specOf(d), {share: true}), P = await ext.courseSorties.packOf(sp, {format: ext.courseMouvement.formatOf(sp), limit: 1.5e6}); if (P) { svg = P.still; delete P.still; delete P.css; course = P; } } } catch (e) { console.error(e); }
            this.dgPending.delete(key);
            if (!/^\s*<svg\b/i.test(svg)) svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 60"><text x="10" y="35" font-size="14">Diagramme introuvable (supprimé ?)</text></svg>';
            const ck = `course:${id}`, changed = this.site.frozen[key] !== svg || JSON.stringify(this.site.frozen[ck] || null) !== JSON.stringify(course); this.site.frozen[key] = svg; if (course) this.site.frozen[ck] = course; else delete this.site.frozen[ck];
            if (changed) { this.frozenChanged(); this.pushHtml(); }
            return changed;
        }
        /** 🗺 une carte sur son fond : les lieux (sans personne cachée) viennent du serveur, les tuiles sont assemblées ici en une image */
        async freezeMap(a, force = false) {
            const mk = mapKey(a), pk = ptsKey(a); this.mapPending = this.mapPending || new Set();
            if (this.mapPending.has(mk) || (!force && this.site.frozen[mk] && this.mapPts.has(pk))) return false;
            this.mapPending.add(mk);
            let changed = false;
            try {
                const pts = (await api('website_map_points', {person: a.person, scope: a.scope || 'person', gens: a.gens || 6})).points || [];
                this.mapPts.set(pk, pts);
                if (!pts.length) { if (this.site.frozen[mk]) { delete this.site.frozen[mk]; changed = true; } }
                else if (force || !this.site.frozen[mk]) { const img = await composeMap(pts, a.fond); changed = JSON.stringify(this.site.frozen[mk]?.view) !== JSON.stringify(img.view) || this.site.frozen[mk]?.credit !== img.credit || !this.site.frozen[mk]; this.site.frozen[mk] = img; }
            } catch (e) { this.mapPts.set(pk, []); toast(i18n('Carte : {err}', {err: e.message}), 'error'); }
            this.mapPending.delete(mk);
            if (changed) this.frozenChanged();
            this.pushHtml();
            return changed;
        }
        frozenChanged() { if (this.opening) return; this.dirty = true; UI()?.savedStatus?.(this.dlg, 'dirty'); }
        /** à l'ouverture : les diagrammes et les cartes sont redessinés avec la base d'aujourd'hui */
        async refreshFrozen() {
            const k = K(), dgs = new Set(), maps = new Map();
            this.site.pages.forEach(p => k.parse(p.html).querySelectorAll('[data-lc-block="diagram"], [data-lc-block="map"]').forEach(el => { const a = k.blockAttrs(el); if (a.kind === 'diagram') dgs.add(Number(a.diagram) || 0); else if (a.fond && a.fond !== 'svg') maps.set(mapKey(a), a); }));
            if (!dgs.size && !maps.size) return;
            const before = JSON.stringify(Object.keys(this.site.frozen).sort().map(key => [key, typeof this.site.frozen[key] === 'string' ? this.site.frozen[key] : this.site.frozen[key]?.view]));
            this.opening = true;
            for (const id of dgs) await this.freezeDiagram(id, true);
            for (const a of maps.values()) await this.freezeMap(a, true);
            this.opening = false;
            const after = JSON.stringify(Object.keys(this.site.frozen).sort().map(key => [key, typeof this.site.frozen[key] === 'string' ? this.site.frozen[key] : this.site.frozen[key]?.view]));
            if (before !== after && this.id) { this.dirty = true; UI()?.savedStatus?.(this.dlg, 'dirty'); this.flash('Diagrammes et cartes redessinés avec ta base : 💾 pour les garder'); }
        }
        /** ce qui a été figé et ne sert plus (bloc retiré) part à l'enregistrement */
        pruneFrozen() {
            const k = K(), used = new Set();
            this.site.pages.forEach(p => k.parse(p.html).querySelectorAll('[data-lc-block="diagram"], [data-lc-block="map"]').forEach(el => { const a = k.blockAttrs(el); used.add(a.kind === 'diagram' ? `diagram:${Number(a.diagram) || 0}` : mapKey(a)); if (a.kind === 'diagram') used.add(`course:${Number(a.diagram) || 0}`); }));
            ext.siteAvance?.usedFrozen?.(this).forEach(key => used.add(key)); // ✨ les pages des PDF (pdf:…)
            Object.keys(this.site.frozen).forEach(key => { if (!used.has(key)) delete this.site.frozen[key]; });
        }
        async fetchBlocks(list) {
            const todo = list.filter(([key]) => !this.pending?.has(key)); if (!todo.length) return;
            this.pending = this.pending || new Set(); todo.forEach(([key]) => this.pending.add(key));
            try {
                const r = await api('website_render', {blocks: JSON.stringify(todo.map(([, a]) => a))});
                todo.forEach(([key], i) => this.blockCache.set(key, String(r.html?.[i] ?? '')));
                if (r.css) this.blocksCss = r.css;
            } catch (e) { todo.forEach(([key]) => this.blockCache.set(key, `<p class="lc-note">⚠️ Bloc impossible à remplir : ${esc(e.message)}</p>`)); }
            todo.forEach(([key]) => this.pending.delete(key));
            this.pushHtml(); this.pushCss();
        }
        get liveFonds() { return this._live || {}; }
        /** le CSS de l'aperçu ; l'écran choisi dont la requête ne dépend pas que de la largeur (sombre, impression…) : son @media devient « all » ici */
        cssFor() {
            const base = this.mediaBase; let css = this.site.css; const q = this.freeW ? '' : this.bp().query;
            if (q && mqSimulated(q)) { const want = normMq(q); CODE().cssScan(css).medias.filter(m => m.query === want).sort((x, y) => y.start - x.start).forEach(m => { css = `${css.slice(0, m.start)}@media all /* aperçu : ${want.replace(/\*\//g, '')} */ ${css.slice(m.open)}`; }); }
            css = inlineImages([css, ...this.filesFor('css').map(f => `/* ${f.path} */\n${f.content}`)].join('\n'), this.site.files);
            return css.replace(/url\(\s*(["']?)media\//gi, `url($1${base}`);
        }
        themeFull() { return `${themeCss(this.site.theme)}\n${this.blocksCss}\n${cadreCss(this.site)}${ext.siteAvance ? `\n${ext.siteAvance.previewCss(this.site)}` : ''}`; }
        /** 🖌 le cadre du bloc choisi (data-cadre) ; « Pour tous les blocs » : celui du site (theme.cadre) ; ↶ par l'historique de l'éditeur */
        cadreEdit(anchor) {
            const C = window.LCNDA_EXT?.cadres, s = this.sel; if (!C || !s?.block || this.isPhp()) return;
            const k = K(), read = () => C.fromAttr(k.elByPath(k.parse(this.page().html), s.path)?.getAttribute('data-cadre') || ''), before = read(), name = s.name || i18n(KIND_LABEL[s.block] || s.block);
            const put = st => { const v = C.toAttr(st); this.mutate((doc, el) => { if (!el || !el.hasAttribute('data-lc-block')) return false; if (v) el.setAttribute('data-cadre', v); else el.removeAttribute('data-cadre'); }); this.pushCss(); };
            C.editor(anchor, before, put, {title: name, head: false, base: this.site.theme.cadre || null,
                all: st => { put({}); if (C.isEmpty(st)) delete this.site.theme.cadre; else this.site.theme.cadre = C.clean(st); this.changed(true); this.pushCss(); this.undoable(i18n('Tous les blocs du site ont ce cadre')); },
                onClose: (st, changed) => { if (!changed) return; const pg = this.page().id; A().undoToast?.(i18n('Cadre de « {nm} » changé', {nm: name}), {undo: () => { if (this.page().id !== pg || this.sel?.path !== s.path) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil')); put(before); }}); }});
        }
        /** 🧩 le motif du fond du site : la grille commune des fonds (app-fond-partout.js) ; gardé dans le thème (fond, fondP) avec son CSS tout fait
         *  (fondImg, fondSize, fondRep, fondCol : revérifiés par lib/website.php), pour que le site exporté ou publié ait le même fond */
        fondFields(v) {
            const FP = window.LCNDA_FOND_PARTOUT; if (!v || !FP?.ok(v)) return {};
            const p = FP.snap(v) || (v === this.site.theme.fond ? this.site.theme.fondP : null), c = FP.css(v, {base: this.site.theme.bg, perso: p});
            return c.image === 'none' ? {} : {fond: v, ...(p ? {fondP: p} : {}), fondImg: c.image, fondSize: c.size, fondRep: c.repeat, fondCol: window.LCNDA_FOND?.BOARD_BASE?.[FP.kindOf(v)] || ''};
        }
        setFond(v) { const t = this.site.theme, f = this.fondFields(v); FOND_KEYS.forEach(k => delete t[k]); Object.assign(t, f); this.changed(true); this.pushCss(); }
        pickFond(anchor) {
            const FP = window.LCNDA_FOND_PARTOUT; if (!FP) return; const t = this.site.theme;
            FP.open({anchor, title: i18n('Fond du site'), value: t.fond || '', base: t.bg, skip: ['uni'],
                onPreview: v => { const k0 = Object.fromEntries(FOND_KEYS.filter(k => k in t).map(k => [k, t[k]])); if (v) { FOND_KEYS.forEach(k => delete t[k]); Object.assign(t, this.fondFields(v)); } this.pushCss(); FOND_KEYS.forEach(k => delete t[k]); Object.assign(t, k0); },
                onPick: v => { this.setFond(v); this.paintLeft(); }});
        }
        cadreAll(anchor) {
            const C = window.LCNDA_EXT?.cadres; if (!C) return;
            const before = C.clean(this.site.theme.cadre);
            const put = st => { if (C.isEmpty(st)) delete this.site.theme.cadre; else this.site.theme.cadre = C.clean(st); this.changed(true); this.pushCss(); };
            C.editor(anchor, before, put, {title: i18n('tous les blocs du site'), head: false, onClose: (st, changed) => { if (changed) this.undoPart(i18n('Cadre de tous les blocs changé'), () => C.clean(this.site.theme.cadre), put, before); }});
        }
        srcdoc() {
            const k = K(), origin = location.origin, play = this.mode === 'play';
            const csp = `default-src 'none'; img-src data: blob: https: ${origin}; media-src data: blob: https: ${origin}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'`;
            // 🛡 l'aperçu (srcdoc) hérite de la protection de la fenêtre (lib/csp.php) : ses scripts portent le jeton de la page
            const NS = window.LCNDA_CSP?.nonce ? ` nonce="${window.LCNDA_CSP.nonce}"` : '';
            const safe = s => String(s).replace(/<\/(style|script)/gi, '<\\/$1');
            const users = play ? [['js', this.site.js], ...this.filesFor('js').map(f => [`f:${f.id}`, f.content])].filter(([, x]) => String(x).trim()) : [];
            const out = `<!doctype html><html lang="${esc(this.site.settings.lang || 'fr')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${esc(csp)}">`
                + (this.imitate && ext.siteCompat ? `<script data-lcb${NS}>try{Object.defineProperty(navigator,'userAgent',{get:function(){return ${JSON.stringify(ext.siteCompat.ua(this.imitate)).replace(/</g, '\\u003c')};}});}catch(e){}<\/script>` : '')
                + `<style id="lcb-theme">${safe(this.themeFull())}</style><style id="lcb-user">${safe(this.cssFor())}</style><style id="lcb-bridge">${k.BRIDGE_CSS}</style></head><body>${this.fillBlocks(this.pageSrc())}`
                + `<script data-lcb${NS}>${k.BRIDGE}<\/script>${this.carteJs ? `<script data-lcb${NS}>${safe(this.carteJs)}<\/script>` : ''}${play && this.courseJs ? `<script data-lcb${NS}>${safe(this.courseJs)}<\/script>` : ''}${play && this.diapoJs ? `<script data-lcb${NS}>${safe(this.diapoJs)}<\/script>` : ''}${play && ext.siteAvance ? `<script data-lcb${NS}>${safe(ext.siteAvance.playJs(this.site))}<\/script>` : ''}${play ? `<script data-lcb${NS}>${k.CONSOLE_HOOK || ''}<\/script>` : ''}`;
            // 🧾 la console : où commence chacun de tes scripts dans la page de l'aperçu (une erreur « ligne 40 » → script.js ligne 3)
            let all = out; this.consoleMap = [];
            users.forEach(([key, x]) => { const tag = `<script data-lcb${NS}>`, body = safe(x); this.consoleMap.push({key, start: all.length + tag.length, end: all.length + tag.length + body.length}); all += `${tag}${body}<\/script>`; });
            all += '</body></html>'; this.lastSrc = all;
            return all;
        }
        /** recharge l'aperçu ; pendant un chargement, les demandes se regroupent (une seule recharge, à la fin) ;
         *  toujours un texte nouveau (<!--n-->) : sinon le navigateur ne recharge pas un srcdoc identique et « prêt » n'arrive jamais */
        reload() {
            if (this.loadingAt && Date.now() - this.loadingAt < 4000) { this.reloadPending = true; return; }
            this.reloadPending = false; this.loadingAt = Date.now(); this.ready = false;
            if (this.mode === 'play') { this.con = []; this.paintConsole(); } // ▶ Tester : une page fraîche, une console vide
            this.frame.srcdoc = `${this.srcdoc()}<!--${this.loads = (this.loads || 0) + 1}-->`;
        }
        post(m) { try { this.frame.contentWindow?.postMessage(m, '*'); } catch (_) {} }
        pushHtml() { if (!this.ready || this.mode === 'play') return this.reload(); this.post({type: 'set', html: this.fillBlocks(this.pageSrc()), sel: this.sel?.path || null, mode: this.mode}); }
        pushCss() { if (!this.ready) return; this.post({type: 'css', css: this.cssFor(), theme: this.themeFull()}); }
        message(e) {
            if (!this.frame || e.source !== this.frame.contentWindow) return; // seulement l'aperçu de cet éditeur
            const m = e.data; if (!m || typeof m !== 'object' || m.lcSite !== 1 || typeof m.type !== 'string') return;
            // ▶ Tester : les scripts du site tournent ; ce qu'ils changent dans la page (ou un message qu'ils enverraient) ne la réécrit pas
            if (this.mode === 'play' && (/^(html|move|drop|select|want-text)$/.test(m.type) || (m.type === 'key' && !/^[szy]$/.test(String(m.key))))) return;
            switch (m.type) {
                case 'ready': this.loadingAt = 0; if (this.reloadPending) return this.reload(); this.ready = true; this.post({type: 'mode', mode: this.mode}); this.pushCss(); if (this.sel?.path) this.post({type: 'select', path: this.sel.path, report: true}); return;
                case 'select': return this.selected(m.info, 'frame');
                case 'html': {
                    if (typeof m.html !== 'string' || m.html.length > MAX_HTML) return;
                    if (this.isPhp() || this.isMd()) { this.phpOnlyCode(); return this.pushHtml(); }
                    const base = this.mediaBase, html = m.html.split(base).join('media/').split(base.replace(/&/g, '&amp;')).join('media/'); // l'aperçu montre les images par leur adresse complète : le code garde « media/… » (relatif)
                    this.page().html = html; this.changed(); if (this.codeTab === 'html') this.code.value = html;
                    if (this.code2 && !this.$('[data-sw-code2box]').hidden && this.code2Key === `p:${this.page().id}`) this.code2.value = html;
                    if (Array.isArray(m.sel)) this.post({type: 'info'});
                    return;
                }
                case 'drop': { const key = this.dragKey; this.dragKey = ''; this.stage.classList.remove('is-drop'); if (key) this.insertBlock(key, {path: Array.isArray(m.path) ? m.path.map(Number) : null, where: m.where === 'before' ? 'before' : 'after'}); return; }
                case 'goto': { const i = this.site.pages.findIndex(p => p.slug === String(m.slug || '')); if (i >= 0) this.goPage(i); return; }
                case 'external': return toast(i18n('Ce lien mène hors du site ({url}) : il marchera dans le site exporté.', {url: String(m.href || '').slice(0, 80)}));
                case 'want-text': return this.setMode('text');
                case 'console': if (this.mode !== 'play') return; return this.consoleAdd(m); // 🧾 seulement du texte montré (textContent) : même en ▶ Tester, rien du site ne change
                case 'move': return this.moveTo(m.from, m.to, m.where);
                case 'key': if (m.key === 'moveup' || m.key === 'movedown') return this.move(m.key === 'moveup' ? -1 : 1); if (m.key === 's') return this.save(); if (m.key === 'z') return m.shift ? this.redo() : this.undo(); if (m.key === 'y') return this.redo(); if (m.key === 'delete') return this.remove(); return;
            }
        }
        setMode(mode, quiet = false) {
            const was = this.mode; this.mode = mode;
            this.$$('[data-sw-mode]').forEach(b => b.classList.toggle('is-active', b.dataset.swMode === mode));
            this.status?.setHelp?.(HELP[mode]);
            if (quiet) return;
            if (mode === 'play' && was !== 'play') this.toggleConsole(true); // 🧾 ce que disent tes scripts
            if (mode === 'play' || was === 'play') return this.reload(); // tes scripts : seulement en ▶ Tester, sur une page fraîche
            this.post({type: 'mode', mode});
        }

        /* ── la mise en page de l'éditeur ── */
        setView(v) { this.view = v; setPref('view', v); this.applyView(); }
        get swap() { return !!pref('swap', false); }
        /** côte à côte (row) ou l'un au-dessus de l'autre (col) ; « auto » : l'un au-dessus de l'autre quand la place manque */
        orientNow() { const o = pref('orient', 'auto'); return o === 'row' || o === 'col' ? o : ((this.$('.sw-center')?.clientWidth || innerWidth) < 700 ? 'col' : 'row'); }
        setLayout({swap, orient, split} = {}) { if (swap !== undefined) setPref('swap', !!swap); if (orient) setPref('orient', orient); if (split !== undefined) setPref('split', split); this.applyView(); }
        applyView() {
            const work = this.$('[data-sw-work]'), a = clamp(pref('split', 0.55), 0.15, 0.85);
            work.dataset.view = this.view; work.dataset.orient = this.orientNow(); work.dataset.swap = this.swap ? '1' : '';
            work.style.setProperty('--sw-a', `${a}fr`); work.style.setProperty('--sw-b', `${1 - a}fr`);
            this.$('[data-sw-layout]').hidden = this.view !== 'split';
            const ob = this.$('[data-sw-orient]'); if (ob) { ob.textContent = this.orientNow() === 'row' ? '⬓' : '◫'; ob.title = this.orientNow() === 'row' ? 'Mettre l’un au-dessus de l’autre' : 'Mettre côte à côte'; }
            this.$$('[data-sw-view]').forEach(b => b.classList.toggle('is-active', b.dataset.swView === this.view));
            this.$('[data-sw-view-toggle]')?.classList.toggle('is-active', this.view !== 'visual');
            this.setCodeTab(this.codeTab, true);
            setTimeout(() => { if (this.zoomMode === 'fit') this.fit(); }, 30);
        }
        setDevice(d) { if (!this.bps().some(b => b.id === d)) return; this.device = d; this.freeW = 0; setPref('device', d); this.applyDevice(); }
        paintDevices() {
            const box = this.$('[data-sw-devices]'); if (!box) return; const cur = this.bp();
            box.innerHTML = this.bps().map(b => `<button type="button" data-sw-device="${esc(b.id)}" class="${b.id === cur.id && !this.freeW ? 'is-active' : ''}" title="${esc(b.name)} (${b.width} px)${b.query ? ` · @media ${esc(b.query)}` : ''}" aria-label="${esc(b.name)}">${esc(b.icon)}</button>`).join('')
                + '<button type="button" data-sw-bpmanage title="Gérer les écrans : points de rupture et @media (largeurs, orientation, mode sombre, impression…)" aria-label="Gérer les écrans">⚙</button>';
        }
        applyDevice() {
            if (!this.bps().some(b => b.id === this.device)) this.device = this.bps()[0].id;
            this.paintDevices(); const w = this.devW(), tag = this.$('[data-sw-wtag]'); if (tag && !this.freeW) tag.hidden = true;
            this.devbox.dataset.device = w <= 1100 ? (w <= 600 ? 'phone' : 'tablet') : 'desktop'; this.devbox.style.width = `${w}px`;
            this.zoomMode = 'fit'; this.fitKey = ''; this.fit(); this.whereText(); this.pushCss();
        }
        fit() { const w = this.devW(), avail = Math.max(200, (this.stage?.clientWidth || w) - 32); this.setZoom(Math.min(1, avail / w)); }
        setZoom(k) {
            this.zoom = clamp(k, this.zoomMode === 'fit' ? 0.1 : 0.25, 2); // ajusté : jamais plus large que la place (sinon l'aperçu serait coupé)
            const fit = this.zoomMode === 'fit', w = this.devW(), h = Math.max(fit ? 120 : 300, ((this.stage?.clientHeight || 600) - 32) / this.zoom);
            this.stage?.classList.toggle('is-fit', fit); // ajusté : pas de barre de défilement qui ferait bouger la largeur (et clignoter l'aperçu)
            this.devbox.style.height = `${h}px`; this.devbox.style.transform = `scale(${this.zoom})`;
            this.sizer.style.width = `${w * this.zoom}px`; this.sizer.style.height = `${h * this.zoom}px`;
            this.status?.sync?.();
        }
        whereText() { const s = this.sel, b = this.bp(); this.status?.setWhere?.(`${this.page().name} · ${this.freeW ? `${this.freeW} px` : `${b.name} (${b.width} px)`}${s ? ` · ${this.label(s)}` : ''}`); }
        /** ↔ le trait entre l'aperçu et le code, et ⟷ la poignée de largeur de l'aperçu */
        bindDrags() {
            const work = this.$('[data-sw-work]'), split = this.$('[data-sw-split]'), grip = this.$('[data-sw-wgrip]');
            const drag = (el, move, end) => el.addEventListener('pointerdown', e => {
                if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('is-drag'); work.classList.add('is-dragging');
                const mv = ev => move(ev, e), up = ev => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.classList.remove('is-drag'); work.classList.remove('is-dragging'); end?.(ev); };
                el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
            });
            const ratio = ev => { const r = work.getBoundingClientRect(), col = work.dataset.orient === 'col'; return clamp(col ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width, 0.15, 0.85); };
            const setA = a => { work.style.setProperty('--sw-a', `${a}fr`); work.style.setProperty('--sw-b', `${1 - a}fr`); };
            drag(split, ev => setA(ratio(ev)), ev => { setPref('split', Math.round(ratio(ev) * 100) / 100); this.fitKey = ''; if (this.zoomMode === 'fit') this.fit(); });
            split.addEventListener('dblclick', () => this.setLayout({split: 0.5}));
            split.addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1}[e.key]; if (!d) return; e.preventDefault(); this.setLayout({split: clamp(pref('split', 0.55) + d * 0.05, 0.15, 0.85)}); });
            let w0 = 0;
            drag(grip, (ev, e0) => { if (!w0) { w0 = this.devW(); this.zoomMode = 'manual'; } this.setFreeW(Math.round(w0 + 2 * (ev.clientX - e0.clientX) / this.zoom)); }, () => { w0 = 0; this.zoomMode = 'fit'; this.fitKey = ''; this.fit(); this.pushCss(); });
            grip.addEventListener('dblclick', () => { this.freeW = 0; this.applyDevice(); });
        }
        /** une largeur libre pour l'aperçu (la poignée) : l'étiquette dit quels écrans du site s'appliquent à cette largeur */
        setFreeW(w) {
            this.freeW = Math.round(clamp(w, 200, 3840)); const tag = this.$('[data-sw-wtag]');
            this.devbox.style.width = `${this.freeW}px`; this.devbox.dataset.device = this.freeW <= 1100 ? (this.freeW <= 600 ? 'phone' : 'tablet') : 'desktop';
            const on = this.bps().slice(1).filter(b => mqWidth(b.query, this.freeW)).map(b => b.icon).join(' ');
            tag.hidden = false; tag.textContent = `${this.freeW} px${on ? ` · ${on}` : ''}`;
            this.setZoom(this.zoom); this.paintDevices(); this.whereText();
        }
        /** 🧭 imiter un navigateur : sa barre de fenêtre au-dessus de l'aperçu, et son User-Agent pour tes scripts (▶ Tester) */
        setImitate(id) {
            this.imitate = id || ''; setPref('imitate', this.imitate);
            this.devbox.querySelector('.swc-chrome')?.remove();
            if (this.imitate && ext.siteCompat) this.devbox.insertAdjacentHTML('afterbegin', ext.siteCompat.chrome(this.imitate, {url: `mon-site.fr/${pageFile(this.page())}`, title: this.page().title || this.page().name}));
            this.devbox.classList.toggle('has-chrome', !!this.imitate); this.reload();
            if (this.imitate) { const b = ext.siteCompat.BROWSERS.find(x => x.id === this.imitate), n = this.compatScan().filter(r => r.browsers.some(x => x.id === this.imitate)).length; toast(`${b.icon} ${n ? i18n('Comme dans {name} : {what} à vérifier (🧭 Navigateurs).', {name: b.name, what: plural(n, 'point')}) : i18n('Comme dans {name} : rien à signaler.', {name: b.name})} ${i18n('L’aperçu reste celui de l’app : pour voir le vrai, ↗ Aperçu dans ce navigateur.')}`); }
        }
        compatFiles() {
            return {html: this.site.pages.map(p => ({name: pageFile(p), text: p.html})).concat(this.site.files.filter(f => f.kind === 'html' || f.kind === 'php').map(f => ({name: f.path, text: f.content}))),
                css: [{name: 'style.css', text: this.site.css}, ...this.site.files.filter(f => f.kind === 'css').map(f => ({name: f.path, text: f.content}))],
                js: [{name: 'script.js', text: this.site.js}, ...this.site.files.filter(f => f.kind === 'js').map(f => ({name: f.path, text: f.content}))]};
        }
        compatTargets() { const t = pref('compatTargets', null); return t && typeof t === 'object' ? t : {}; }
        compatScan() { return ext.siteCompat ? ext.siteCompat.scan(this.compatFiles(), {targets: this.compatTargets()}) : []; }
        /** 🧭 Navigateurs : la liste des fonctions qui risquent de ne pas marcher ; un clic va à la ligne */
        compatDialog() {
            const C = ext.siteCompat; if (!C) return toast('La vérification des navigateurs n’est pas chargée.', 'error');
            const targets = () => ({...C.DEFAULT_TARGETS, ...this.compatTargets()});
            const body = () => `<div class="sw-row"><span>Imiter dans l’aperçu :</span>${[{id: '', name: 'Aucun', icon: '▭'}, ...C.BROWSERS].map(b => `<button type="button" class="sw-chip${(this.imitate || '') === b.id ? ' is-active' : ''}" data-cp-imit="${b.id}">${esc(b.icon)} ${esc(i18n(b.name))}</button>`).join('')}</div>
                <details class="sw-cp-targets"><summary>Navigateurs visés (versions les plus anciennes à prendre en charge)</summary><div class="sw-row">${C.BROWSERS.map(b => { const v = targets()[b.id]; return `<label class="sw-cp-t">${esc(b.icon)} ${esc(b.name)}<input type="number" min="0" step="1" value="${v === false || v == null ? '' : v}" data-cp-target="${b.id}" placeholder="—" title="Vide : ne pas vérifier ce navigateur"></label>`; }).join('')}<button type="button" class="button small secondary" data-cp-reset>↺ Les 2 dernières années</button></div></details>
                <div class="sw-row" data-cp-open hidden><span>↗ Ouvrir le site dans :</span></div>
                <div data-cp-list>${C.panelHtml(this.compatScan(), {targets: this.compatTargets()})}</div>
                <p class="sw-hint">Les versions viennent d’une liste intégrée à l’app (comme caniuse.com, sans internet). Pour voir le site en vrai : ↗ Aperçu, puis ouvre l’adresse dans le navigateur voulu.</p>`;
            ext.openDialog({eyebrow: 'MON SITE WEB', title: '🧭 Le site dans les navigateurs', wide: true, submitLabel: 'Fermer', body: body(),
                onOpen: d => {
                    window.lcnda?.listBrowsers?.().then(list => { const box = d.querySelector('[data-cp-open]'), ok = (list || []).filter(b => b.installed); if (!box || !ok.length) return; box.insertAdjacentHTML('beforeend', [{id: 'default', name: 'Navigateur par défaut'}, ...ok].map(b => `<button type="button" class="button small secondary" data-cp-openin="${esc(b.id)}">${esc(b.name)}</button>`).join('')); box.hidden = false; }).catch(() => {});
                    const repaint = () => { d.querySelector('[data-cp-list]').innerHTML = C.panelHtml(this.compatScan(), {targets: this.compatTargets()}); };
                    const go = el => { const [file, line] = [el.dataset.compatGoto.replace(/:\d+$/, ''), Number(/:(\d+)$/.exec(el.dataset.compatGoto)?.[1] || 1)]; d.close(); this.gotoFile(file, line); };
                    d.addEventListener('click', e => {
                        const g = e.target.closest('[data-compat-goto]'); if (g) return go(g);
                        const oi = e.target.closest('[data-cp-openin]'); if (oi) return this.openIn(oi.dataset.cpOpenin);
                        const im = e.target.closest('[data-cp-imit]'); if (im) { this.setImitate(im.dataset.cpImit); d.querySelectorAll('[data-cp-imit]').forEach(x => x.classList.toggle('is-active', x === im)); return; }
                        if (e.target.closest('[data-cp-reset]')) { setPref('compatTargets', null); d.querySelectorAll('[data-cp-target]').forEach(x => { x.value = C.DEFAULT_TARGETS[x.dataset.cpTarget] ?? ''; }); repaint(); }
                    });
                    d.addEventListener('keydown', e => { const g = e.target.closest?.('[data-compat-goto]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(g); } });
                    d.addEventListener('change', e => { const t = e.target.closest('[data-cp-target]'); if (!t) return; const cur = this.compatTargets(); cur[t.dataset.cpTarget] = t.value === '' ? false : Number(t.value); setPref('compatTargets', cur); repaint(); });
                }, onSubmit: () => {}});
        }
        /** ouvre un fichier du site à une ligne (depuis 🧭 Navigateurs) */
        gotoFile(name, line) {
            const p = this.site.pages.find(x => pageFile(x) === name), f = this.site.files.find(x => x.path === name);
            const key = p ? `p:${p.id}` : name === 'style.css' ? 'css' : name === 'script.js' ? 'js' : f ? `f:${f.id}` : ''; if (!key) return;
            if (this.view === 'visual') this.setView('split');
            this.openTab(key);
            setTimeout(() => { const t = this.code.value, lines = t.split('\n'), i = Math.max(0, Math.min(lines.length - 1, line - 1)); const a = lines.slice(0, i).join('\n').length + (i ? 1 : 0); this.code.reveal(a, a + lines[i].length); }, 40);
        }
        /** ◧ ◨ montrer ou cacher un panneau ; le choix est gardé */
        togglePane(which, show) {
            const el = this.$(which === 'left' ? '[data-sw-leftpane]' : '[data-sw-panel]'); if (!el) return;
            el.hidden = show === undefined ? !el.hidden : !show;
            if (!(which === 'left' && matchMedia('(max-width: 760px)').matches)) setPref(which === 'left' ? 'leftHidden' : 'panelHidden', el.hidden);
            this.$$(`.sw-panes [data-sw-toggle="${which}"]`).forEach(b => b.classList.toggle('is-active', !el.hidden));
            const tab = this.$(`[data-sw-reopen="${which}"]`); if (tab) tab.hidden = !el.hidden || (which === 'left' && matchMedia('(max-width: 760px)').matches);
            this.fitKey = ''; if (this.zoomMode === 'fit') setTimeout(() => this.fit(), 30);
        }
        /** ⚙ Gérer les écrans : les points de rupture du site et leurs requêtes @media */
        bpDialog() {
            const scan = () => CODE().cssScan(this.site.css).medias;
            let list = this.bps().map(b => ({...b, was: b.query, mq: parseMq(b.query)}));
            const PRESETS = [
                ['Simple : tablette et téléphone', () => BP0()],
                ['Comme Bootstrap (576, 768, 992, 1200)', () => [{id: 'desktop', name: 'Grand écran', icon: '🖥', width: 1400, query: ''}, {id: 'lg', name: 'Ordinateur', icon: '💻', width: 1100, query: '(max-width: 1199px)'}, {id: 'md', name: 'Tablette paysage', icon: '▭', width: 960, query: '(max-width: 991px)'}, {id: 'sm', name: 'Tablette', icon: '▯', width: 720, query: '(max-width: 767px)'}, {id: 'xs', name: 'Téléphone', icon: '📱', width: 390, query: '(max-width: 575px)'}]],
                ['Comme Tailwind, en montant (640, 768, 1024, 1280)', () => [{id: 'base', name: 'Téléphone', icon: '📱', width: 390, query: ''}, {id: 'sm', name: 'Grand téléphone', icon: '▯', width: 640, query: '(min-width: 640px)'}, {id: 'md', name: 'Tablette', icon: '💻', width: 768, query: '(min-width: 768px)'}, {id: 'lg', name: 'Ordinateur', icon: '🖥', width: 1024, query: '(min-width: 1024px)'}, {id: 'xl', name: 'Grand écran', icon: '🖥', width: 1280, query: '(min-width: 1280px)'}]],
            ];
            const EXTRAS = [['🌙 Mode sombre', {name: 'Mode sombre', icon: '🌙', query: '(prefers-color-scheme: dark)'}], ['🖨 Impression', {name: 'Impression', icon: '🖨', query: 'print', width: 794}], ['📱 Téléphone couché', {name: 'Téléphone couché', icon: '📲', width: 740, query: '(max-width: 900px) and (orientation: landscape)'}], ['👆 Écran tactile', {name: 'Tactile', icon: '👆', query: '(hover: none)'}]];
            const count = q => { const n = normMq(q); return n ? scan().filter(m => m.query === n).length : 0; };
            const row = (b, i) => {
                const fixed = !i, k = b.mq.kind, n = count(b.was), num = (f, v) => `<input type="number" min="100" max="4000" step="1" value="${v || ''}" data-bp-${f}="${i}" aria-label="${i18n('Largeur en px')}" style="width:78px"> px`;
                return `<div class="sw-bp${fixed ? ' is-base' : ''}" data-bp-row="${i}">
                    <div class="sw-bp-head"><input value="${esc(b.icon)}" data-bp-icon="${i}" maxlength="4" aria-label="Icône" class="sw-bp-ico"><input value="${esc(b.name)}" data-bp-name="${i}" maxlength="40" aria-label="Nom de l’écran" class="sw-bp-name">
                    <label class="sw-bp-w" title="La largeur de l’aperçu quand on choisit cet écran">${i18n('aperçu {w}', {w: num('width', b.width)})}</label>
                    <span class="spacer"></span>${fixed ? '' : `<button type="button" class="icon-button small" data-bp-up="${i}" title="Monter" aria-label="Monter"${i < 2 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-bp-down="${i}" title="Descendre" aria-label="Descendre"${i === list.length - 1 ? ' disabled' : ''}>↓</button><button type="button" class="icon-button small" data-bp-del="${i}" title="Retirer cet écran (le CSS reste)" aria-label="Retirer">🗑</button>`}</div>
                    ${fixed ? '<small class="sw-hint">L’écran de base : son CSS s’applique partout, sans @media. Les autres écrans le complètent.</small>' : `<div class="sw-bp-q"><select data-bp-kind="${i}" aria-label="Condition">${MQ_KINDS.map(([v, l]) => `<option value="${v}"${v === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
                        ${k === 'max' || k === 'min' ? num('a', b.mq.a) : k === 'range' ? i18n('{a} et {b}', {a: num('a', b.mq.a), b: num('b', b.mq.b)}) : k === 'custom' ? `<input value="${esc(b.mq.custom)}" data-bp-custom="${i}" placeholder="(min-width: 600px) and (hover: hover)" aria-label="Requête @media" class="sw-bp-custom">` : ''}</div>
                    <small class="sw-hint"><code>@media ${esc(b.query || '…')}</code> · ${n ? i18n('{what} dans le CSS', {what: plural(n, 'bloc')}) : i18n('pas encore de CSS')}${b.was && normMq(b.was) !== normMq(b.query) && n ? ' · ' + i18n('ces blocs suivront la nouvelle requête') : ''}${mqSimulated(b.query) ? ' · ' + i18n('l’aperçu le montre même si ton appareil ne l’est pas') : ''}</small>`}</div>`;
            };
            const orphans = () => { const known = new Set(list.map(b => normMq(b.was)).concat(list.map(b => normMq(b.query)))); return [...new Set(scan().map(m => m.query))].filter(q => q && !known.has(q)); };
            ext.openDialog({eyebrow: 'MON SITE WEB', title: '⚙️ Les écrans du site (@media)', wide: true, submitLabel: 'Appliquer',
                body: `<p class="sw-hint" style="margin-top:0">${i18n('Chaque écran est un bouton au-dessus de l’aperçu, et un choix « Écran » quand tu règles un élément : ses styles vont dans son bloc {code} du CSS du site.', {code: '<code>@media</code>'})}</p>
                    <div class="sw-row"><span>Partir de :</span>${PRESETS.map(([l], j) => `<button type="button" class="button small secondary" data-bp-preset="${j}">${esc(l)}</button>`).join('')}</div>
                    <div data-bp-list class="sw-bps"></div>
                    <div class="sw-row"><button type="button" class="button small" data-bp-add>＋ Un écran</button>${EXTRAS.map(([l], j) => `<button type="button" class="button small secondary" data-bp-extra="${j}">＋ ${esc(i18n(l))}</button>`).join('')}</div><div data-bp-orph></div>`,
                onOpen: d => {
                    const paint = () => {
                        d.querySelector('[data-bp-list]').innerHTML = list.map(row).join('');
                        const o = orphans(); d.querySelector('[data-bp-orph]').innerHTML = o.length ? `<p class="sw-hint">${i18n('Dans le CSS, sans écran :')} ${o.map(q => `<button type="button" class="sw-chip" data-bp-adopt="${esc(q)}" title="En faire un écran">＋ @media ${esc(q)}</button>`).join(' ')}</p>` : '';
                    };
                    const sync = i => { const b = list[i]; if (i) b.query = buildMq(b.mq); };
                    paint();
                    d.addEventListener('input', e => {
                        const t = e.target, c = t.dataset, i = Number(c.bpIcon ?? c.bpName ?? c.bpWidth ?? c.bpA ?? c.bpB ?? c.bpCustom ?? -1); if (!list[i]) return;
                        const b = list[i];
                        if (c.bpIcon !== undefined) b.icon = t.value; else if (c.bpName !== undefined) b.name = t.value; else if (c.bpWidth !== undefined) b.width = Number(t.value) || b.width;
                        else { if (c.bpA !== undefined) b.mq.a = Number(t.value) || 0; if (c.bpB !== undefined) b.mq.b = Number(t.value) || 0; if (c.bpCustom !== undefined) b.mq.custom = t.value; sync(i); const h = t.closest('[data-bp-row]').querySelector('.sw-hint code'); if (h) h.textContent = `@media ${b.query || '…'}`; }
                    });
                    d.addEventListener('change', e => { const i = Number(e.target.dataset.bpKind ?? -1); if (!list[i]) return; const b = list[i], kind = e.target.value; b.mq = {...b.mq, kind, a: b.mq.a || b.width, b: b.mq.b || b.width + 200, custom: b.mq.custom || b.query}; sync(i); paint(); });
                    d.addEventListener('click', e => {
                        const t = e.target.closest('button'); if (!t) return; const c = t.dataset;
                        if (c.bpPreset !== undefined) { const keep = list.filter((b, i) => i && count(b.was)); list = PRESETS[Number(c.bpPreset)][1]().map(b => ({...b, was: '', mq: parseMq(b.query)})); keep.forEach(b => { if (!list.some(x => normMq(x.query) === normMq(b.was))) list.push({...b, query: b.was, mq: parseMq(b.was)}); }); return paint(); }
                        const add = o => { list.push({id: `bp${Date.now().toString(36)}${list.length}`, name: o.name || 'Écran', icon: o.icon || '▭', width: o.width || 600, query: o.query, was: '', mq: parseMq(o.query)}); paint(); };
                        if (c.bpAdd !== undefined) return add({name: 'Nouvel écran', width: 600, query: '(max-width: 600px)'});
                        if (c.bpExtra !== undefined) { const o = EXTRAS[Number(c.bpExtra)][1]; return add({...o, width: o.width || this.bps()[0].width}); }
                        if (c.bpAdopt !== undefined) { const w = /max-width: (\d+)/.exec(c.bpAdopt)?.[1]; return add({name: 'Écran', query: c.bpAdopt, width: Number(w) || 800}); }
                        const i = Number(c.bpUp ?? c.bpDown ?? c.bpDel ?? -1); if (!list[i]) return;
                        if (c.bpDel !== undefined) list.splice(i, 1);
                        else { const j = c.bpUp !== undefined ? i - 1 : i + 1; if (j < 1 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; }
                        paint();
                    });
                },
                onSubmit: () => {
                    const bad = list.find((b, i) => i && !b.query); if (bad) throw new Error(`« ${bad.name} » : il manque sa condition (@media).`);
                    // les blocs @media dont la requête a changé suivent (du dernier au premier : les positions restent bonnes)
                    let css = this.site.css; const ren = new Map(list.filter(b => b.was && normMq(b.was) !== normMq(b.query)).map(b => [normMq(b.was), b.query]));
                    const moved = ren.size ? CODE().cssScan(css).medias.filter(m => ren.has(m.query)) : []; moved.sort((x, y) => y.start - x.start).forEach(m => { css = `${css.slice(0, m.start)}@media ${ren.get(m.query)} ${css.slice(m.open)}`; });
                    const ids = new Set(); const next = list.map((b, i) => { const c = cleanBp(b, i); while (ids.has(c.id)) c.id += 'x'; ids.add(c.id); return c; });
                    this.site.breakpoints = next; if (css !== this.site.css) { this.site.css = css; if (this.codeTab === 'css') this.code.value = css; }
                    if (!next.some(b => b.id === this.device)) this.device = next[0].id;
                    if (this.styleScreen && !next.some(b => b.id === this.styleScreen)) this.styleScreen = 'all';
                    this.freeW = 0; this.applyDevice(); this.paintPanel(); this.changed(); this.hist.commit();
                    toast(moved.length ? i18n(moved.length > 1 ? 'Écrans enregistrés ; {what} du CSS ont suivi.' : 'Écrans enregistrés ; {what} du CSS a suivi.', {what: plural(moved.length, 'bloc @media')}) : 'Écrans enregistrés.', 'success');
                }});
        }
        label(s) { return `${s.tag}${s.id ? '#' + s.id : ''}${s.cls ? '.' + s.cls.split(/\s+/).slice(0, 3).join('.') : ''}`; }

        /* ── le panneau de gauche : blocs, pages, styles ── */
        paintLeft() {
            const pane = this.$('[data-sw-leftpane]'), k = K(), t = this.site.theme, s = this.site.settings;
            this.$$('[data-sw-left]').forEach(b => b.classList.toggle('is-active', b.dataset.swLeft === this.left));
            const tabs = `<div class="segmented sw-lefttabs" role="tablist">${[['blocks', '＋ Blocs'], ['pages', '📄 Pages'], ['styles', '🎨 Styles']].map(([v, l]) => `<button type="button" data-sw-left="${v}" class="${v === this.left ? 'is-active' : ''}">${esc(l)}</button>`).join('')}</div>`;
            if (this.left === 'blocks') {
                pane.innerHTML = `<div class="sw-lefthead">${tabs}<button type="button" class="sw-pane-x" data-sw-toggle="left" title="Cacher ce panneau (la languette sur le bord, ou ◧, le remet)" aria-label="Cacher le panneau de gauche">⇤</button></div>` + `<p class="sw-hint">Glisse un bloc dans l’aperçu, ou clique pour l’ajouter après l’élément choisi.</p>` + k.GROUPS.map(([g, gl]) => `<h4>${esc(gl)}</h4><div class="sw-blocks">${k.BLOCKS.filter(b => b.group === g).map(b => `<button type="button" class="sw-block" draggable="true" data-sw-block="${b.key}" title="${esc(b.hint)}"><span aria-hidden="true">${b.icon}</span>${esc(b.label)}</button>`).join('')}</div>`).join('')
                    + '<p class="sw-hint">Les blocs « Ma généalogie » sont remplis par l’app et figés à l’export : jamais de personne vivante ni de fiche confidentielle.</p>';
            } else if (this.left === 'pages') {
                const p = this.page();
                pane.innerHTML = `<div class="sw-lefthead">${tabs}<button type="button" class="sw-pane-x" data-sw-toggle="left" title="Cacher ce panneau (la languette sur le bord, ou ◧, le remet)" aria-label="Cacher le panneau de gauche">⇤</button></div>` + `<div class="sw-pages">${this.site.pages.map((x, i) => `<div class="sw-pagerow${i === this.pageIdx ? ' is-active' : ''}"><button type="button" class="sw-pagename" data-sw-open-page="${i}"><b>${esc(x.name)}</b><small>${esc(pageFile(x))}</small></button>
                    <span class="sw-pageacts"><button type="button" class="icon-button small" data-sw-page="up" data-sw-pi="${i}" title="Monter" aria-label="Monter" ${i <= 1 ? 'disabled' : ''}>↑</button><button type="button" class="icon-button small" data-sw-page="down" data-sw-pi="${i}" title="Descendre" aria-label="Descendre" ${!i || i === this.site.pages.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="icon-button small" data-sw-page="rename" data-sw-pi="${i}" title="Renommer" aria-label="Renommer">✎</button><button type="button" class="icon-button small" data-sw-page="dup" data-sw-pi="${i}" title="Dupliquer" aria-label="Dupliquer">⧉</button>${i ? `<button type="button" class="icon-button small" data-sw-page="del" data-sw-pi="${i}" title="Supprimer la page" aria-label="Supprimer la page">🗑</button>` : ''}</span></div>`).join('')}</div>
                    <button type="button" class="button small" data-sw-page="add" data-sw-pi="0">＋ Nouvelle page</button>
                    ${this.filesListHtml()}
                    <h4>${i18n('Cette page : « {name} »', {name: esc(p.name)})}</h4><div class="form-grid one-column sw-form">
                    <label>${i18n('Format')}<select data-sw-pext><option value="html"${p.ext !== 'php' ? ' selected' : ''}>HTML (${esc(p.slug)}.html)</option><option value="php"${p.ext === 'php' ? ' selected' : ''}>PHP (${esc(p.slug)}.php)</option></select></label>
                    <label>${i18n('Titre dans l’onglet du navigateur')}<input type="text" data-sw-pf="title" maxlength="160" value="${esc(p.title)}" placeholder="${esc(p.name)}"></label>
                    <label>${i18n('Description (pour les moteurs de recherche)')}<textarea data-sw-pf="desc" rows="2" maxlength="300">${esc(p.desc)}</textarea></label>
                    ${this.pageIdx ? `<label>${i18n('Adresse')}<input type="text" data-sw-pf="slug" maxlength="60" value="${esc(p.slug)}" pattern="[a-z0-9-]+"></label>` : ''}</div>`;
            } else {
                const col = (k2, l) => `<label class="sw-color">${esc(l)}<input type="color" data-sw-th="${k2}" value="${esc(t[k2])}"></label>`;
                const range = (k2, l, a, b, unit, def) => `<label class="sw-range">${esc(l)}<input type="range" min="${a}" max="${b}" step="1" value="${Number(t[k2])}" data-sw-th="${k2}" data-unit="${unit}" data-default="${def}"></label>`;
                pane.innerHTML = `<div class="sw-lefthead">${tabs}<button type="button" class="sw-pane-x" data-sw-toggle="left" title="Cacher ce panneau (la languette sur le bord, ou ◧, le remet)" aria-label="Cacher le panneau de gauche">⇤</button></div>` + `<p class="sw-hint">${i18n('Ces réglages remplissent les variables {code} de ta feuille de styles (onglet CSS).', {code: '<code>--lc-…</code>'})}</p>
                    <h4>Couleurs</h4><div class="sw-colors">${col('primary', 'Principale')}${col('accent', 'Accent')}${col('bg', 'Fond')}${col('text', 'Texte')}</div>${window.LCNDA_FOND_PARTOUT ? `<div class="lcp-row"><span>${i18n('Motif du fond')}</span>${window.LCNDA_FOND_PARTOUT.button(t.fond || '', {attr: 'data-sw-fond', perso: t.fondP, base: t.bg, empty: i18n('Aucun motif')})}${t.fond ? `<button type="button" class="link-button" data-sw-fondoff>${i18n('Sans motif')}</button>` : ''}</div>` : ''}
                    <h4>Polices</h4><div class="sw-fonts"><button type="button" class="button small secondary" data-sw-font="font" style="font-family:'${esc(t.font)}'">Aa · ${esc(t.font)}</button><small>${i18n('texte')}</small><button type="button" class="button small secondary" data-sw-font="headFont" style="font-family:'${esc(t.headFont)}'">Aa · ${esc(t.headFont)}</button><small>${i18n('titres')}</small></div>
                    <h4>Mesures</h4>${range('size', 'Taille du texte', 11, 28, 'px', 17)}${range('width', 'Largeur du contenu', 480, 2000, 'px', 1100)}${range('radius', 'Arrondi des coins', 0, 40, 'px', 8)}
                    ${window.LCNDA_EXT?.cadres ? `<p><button type="button" class="button small secondary" data-sw-cadreall>${esc(i18n('🖌 Cadre de tous les blocs…'))}</button> <small class="sw-hint">${esc(i18n('Les blocs de la généalogie (arbre, fiche, frise, carte…) ; chacun a aussi son 🖌.'))}</small></p>` : ''}
                    ${this.spacingHtml()}
                    <h4>Le site</h4><div class="form-grid one-column sw-form"><label>${i18n('Nom du site')}<input type="text" data-sw-sf="title" maxlength="120" value="${esc(s.title)}"></label>
                    <label>${i18n('Description')}<textarea data-sw-sf="desc" rows="2" maxlength="300">${esc(s.desc)}</textarea></label>
                    <label>${i18n('Langue')}<select data-sw-sf="lang">${[['fr', 'Français'], ['en', 'Anglais'], ['de', 'Allemand'], ['es', 'Espagnol'], ['it', 'Italien'], ['oc', 'Occitan'], ['br', 'Breton']].map(([v, l]) => `<option value="${v}"${s.lang === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
            }
            UI()?.scan?.(pane);
        }
        /** une règle de ta feuille qui dit la même chose qu'un curseur d'Espacements : plus bas (elle gagne) ou plus haut (le curseur gagne) */
        spacingClash(sel, prop, media) {
            const C = CODE(), css = this.site.css, want = sel.split(',').map(x => x.trim()), wm = media ? normMq(media) : null;
            const fam = {'padding-block': ['padding', 'padding-top', 'padding-bottom'], 'padding-inline': ['padding', 'padding-left', 'padding-right'], 'margin-bottom': ['margin', 'margin-block', 'margin-block-end'], gap: ['row-gap', 'column-gap'], padding: ['padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'padding-block', 'padding-inline']}[prop] || [];
            const rules = C.cssScan(css).rules, ours = rules.filter(r => r.sel === want.join(',') && r.media === wm).pop();
            for (const r of rules) {
                if (r === ours || (r.media !== wm && r.media !== null) || !r.sel.split(',').some(x => want.includes(x.trim()))) continue;
                const d = C.cssGetDecls(css, {sel: r.sel, media: r.media}); if (![prop, ...fam].some(k => d.has(k))) continue;
                const after = !ours || r.start > ours.start; if (!ours && r.media === null && wm) continue; // une règle « partout » ne gêne pas un réglage d'écran
                if (!after) continue; // plus haut : le curseur passe devant, c'est voulu
                return {sel: `${r.sel}${r.media ? ` (@media ${r.media})` : ''}`, start: r.start, line: css.slice(0, r.start).split('\n').length, after};
            }
            return null;
        }
        /** 🎨 Styles → Espacements : de vraies règles du CSS du site (par écran), lues et écrites dans style.css */
        spacingHtml() {
            const sc = this.spScreen && this.bps().some(b => b.id === this.spScreen) ? this.spScreen : 'all', media = sc === 'all' ? null : this.bp(sc).query;
            const read = (sel, prop) => { const v = CODE().cssGetDecls(this.site.css, {sel, media}).get(prop); return v === undefined ? null : px(v); };
            const row = ([sel, prop, label, def, max]) => { const v = read(sel, prop), set = v !== null, clash = this.spacingClash(sel, prop, media);
                return `${clash ? `<p class="sw-clash">⚠️ ${i18n('Ta règle {rule} passe devant ce curseur : change-la, ou retire sa ligne.', {rule: `<button type="button" class="sw-linkbtn" data-sw-quickgo="css|${clash.start}">${esc(clash.sel)} (${i18n('ligne {n}', {n: String(clash.line)})})</button>`})}</p>` : ''}<label class="sw-range sw-sp${set ? ' is-set' : ''}"><span>${esc(i18n(label))} <code>${esc(sel)} { ${esc(prop)} }</code>${set ? ` <button type="button" class="sw-sp-reset" data-sw-spreset="${esc(sel)}|${esc(prop)}" title="↺ Remettre comme au départ (retire cette règle)" aria-label="Remettre comme au départ">↺</button>` : ''}</span><input type="range" min="0" max="${max}" step="1" value="${set ? v : def}" data-sw-sp="${esc(sel)}|${esc(prop)}"><output>${set ? v : def} px</output></label>`; };
            return `<h4>Espacements <small class="sw-hint">(margin, padding, gap)</small></h4>
                <div class="segmented sw-seg sw-spscreens" role="tablist" aria-label="Écran">${[['all', '🖥 Partout'], ...this.bps().slice(1).map(b => [b.id, `${b.icon} ${i18n(b.name)}`])].map(([v, l]) => `<button type="button" data-sw-spscreen="${esc(v)}" class="${sc === v ? 'is-active' : ''}">${esc(l)}</button>`).join('')}</div>
                ${SPACING.map(row).join('')}
                <p class="sw-hint">${media ? i18n('Écrit dans {code} : seulement sur cet écran.', {code: `<code>@media ${esc(media)}</code>`}) : i18n('Écrit dans le CSS du site, pour tous les écrans.')} ${i18n('Pour un seul élément : clique-le, section « Marges, espace intérieur et taille ».')}</p>`;
        }
        /** 📄 Pages : la liste des fichiers du site, sous les pages (un clic l'ouvre dans le code ; ✎ renommer, ⋯ le reste) */
        /** 📁 les dossiers du site : ceux des fichiers, ceux créés vides (gardés tant qu'on édite), css/ et js/ (les fichiers principaux) */
        folders() {
            const set = new Set(['css', 'js', ...(this.emptyFolders || [])]);
            this.site.files.forEach(f => { const parts = f.path.split('/'); for (let i = 1; i < parts.length; i++) set.add(parts.slice(0, i).join('/')); });
            [...set].forEach(d => { const parts = d.split('/'); for (let i = 1; i < parts.length; i++) set.add(parts.slice(0, i).join('/')); });
            return [...set].sort();
        }
        /** 📄 Pages : les fichiers du site en arbre de dossiers (comme Phoenix Code) ; glisser un fichier sur un dossier l'y range */
        filesListHtml() {
            const cur = this.tabKey(), closed = this.closedFolders || (this.closedFolders = new Set());
            const items = [{key: 'css', path: 'css/style.css', main: true}, {key: 'js', path: 'js/script.js', main: true}, ...this.site.files.map(f => ({key: `f:${f.id}`, path: f.path}))];
            const fileRow = (it, depth) => { const t = this.tabInfo(it.key), f = t.file, where = it.main ? 'principal · tout le site' : f.kind === 'css' || f.kind === 'js' ? (f.pages.length ? `sur ${plural(f.pages.length, 'page')}` : 'sur toutes les pages') : f.kind === 'php' ? 'à inclure' : FILE_KINDS[f.kind].label;
                return `<div class="sw-pagerow sw-frow${it.key === cur ? ' is-active' : ''}" style="--d:${depth}"${it.main ? '' : ` draggable="true" data-sw-fdrag="${esc(it.key)}"`}><button type="button" class="sw-pagename" data-sw-fopen="${esc(it.key)}" title="${esc(t.title)}${it.main ? '' : ' — glisser sur un dossier pour l’y ranger'}"><b><span class="sw-fico k-${t.kind}" aria-hidden="true">${esc(FILE_KINDS[t.kind].ico)}</span> ${esc(it.path.split('/').pop())}</b><small>${esc(where)}</small></button>
                    <span class="sw-pageacts">${f ? `<button type="button" class="icon-button small" data-sw-frename="${esc(it.key)}" title="Renommer (l’extension change le format)" aria-label="Renommer">✎</button>` : ''}<button type="button" class="icon-button small" data-sw-fmenu="${esc(it.key)}" title="Plus : déplacer, format, pages où il est lié, dupliquer, supprimer" aria-label="${i18n('Plus')}">⋯</button></span></div>`; };
            const folderRow = (d, depth, n) => `<div class="sw-pagerow sw-folder" style="--d:${depth}" data-sw-fdrop="${esc(d)}"><button type="button" class="sw-pagename" data-sw-ftoggle="${esc(d)}" title="Dossier ${esc(d)}/ — déposer un fichier ici pour l’y ranger" aria-expanded="${!closed.has(d)}"><b><span class="sw-ftw" aria-hidden="true">${closed.has(d) ? '▸' : '▾'}</span> 📁 ${esc(d.split('/').pop())}</b><small>${plural(n, 'fichier')}</small></button>
                <span class="sw-pageacts"><button type="button" class="icon-button small" data-sw-fnewin="${esc(d)}" title="Nouveau fichier dans ${esc(d)}/" aria-label="Nouveau fichier ici">＋</button>${['css', 'js'].includes(d) ? '' : `<button type="button" class="icon-button small" data-sw-dirmenu="${esc(d)}" title="Dossier : renommer, nouveau sous-dossier, supprimer" aria-label="${i18n('Plus')}">⋯</button>`}</span></div>`;
            const dirs = this.folders(), out = [];
            const walk = (dir, depth) => {
                dirs.filter(d => d.includes('/') ? d.slice(0, d.lastIndexOf('/')) === dir : dir === '').forEach(d => { const n = items.filter(it => it.path.startsWith(d + '/')).length; out.push(folderRow(d, depth, n)); if (!closed.has(d)) walk(d, depth + 1); });
                items.filter(it => (it.path.includes('/') ? it.path.slice(0, it.path.lastIndexOf('/')) : '') === dir).sort((a, b) => a.path.localeCompare(b.path)).forEach(it => out.push(fileRow(it, depth)));
            };
            walk('', 0);
            return `<h4>Fichiers du site <small class="sw-hint">(${items.length})</small></h4><div class="sw-pages sw-files" data-sw-fdrop="">${out.join('')}</div>
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-fnew>＋ Nouveau fichier</button><button type="button" class="button small secondary" data-sw-dirnew="">＋ Nouveau dossier</button></div>`;
        }
        /** un fichier rangé dans un autre dossier ('' : la racine) ; les liens et les include vers lui suivent */
        moveFile(key, dir) {
            const f = this.fileOf(key); if (!f) return toast('style.css et script.js restent les fichiers principaux : ils ne se déplacent pas.');
            const base = f.path.split('/').pop(), to = dir ? `${dir}/${base}` : base; if (to === f.path) return;
            if (f.kind === 'image' && /^images\//.test(to)) return toast('Le dossier images/ est gardé pour les images de ta généalogie à l’export : prends img/ par exemple.', 'error');
            this.renameFile(key, to); this.paintLeft(); toast(`${base} → ${dir ? `${dir}/` : i18n('la racine du site')}`);
        }
        async newFolder(parent = '') {
            const n = await A().askText({title: '📁 Nouveau dossier', message: parent ? i18n('Dans {dir} :', {dir: `${parent}/`}) : 'Son nom (css, js, img, includes…) :', value: '', okLabel: 'Créer'}); if (!n?.trim()) return;
            const d = cleanPath(`${parent ? parent + '/' : ''}${n.trim()}`).replace(/\.+$/, ''); if (!d) return;
            if (d === 'images' || d.startsWith('images/')) return toast('Le dossier images/ est gardé pour les images de ta généalogie à l’export : prends img/ par exemple.', 'error');
            (this.emptyFolders || (this.emptyFolders = new Set())).add(d); this.closedFolders?.delete(d); this.paintLeft();
            toast(`📁 ${i18n('{dir} : glisses-y des fichiers, ou ＋ pour en créer un dedans (un dossier vide n’est pas gardé à l’enregistrement).', {dir: `${d}/`})}`);
        }
        async folderMenu(anchor, d) {
            UI().menuAt(anchor, [{icon: '＋', label: 'Nouveau fichier ici', run: () => this.newFileMenu(anchor, d)}, {icon: '＋', label: 'Nouveau sous-dossier…', run: () => this.newFolder(d)}, {icon: '✎', label: 'Renommer le dossier…', run: () => this.renameFolder(d)},
                {icon: '🗑', label: 'Supprimer le dossier et ses fichiers', danger: true, run: () => this.deleteFolder(d)}], {title: `📁 ${d}/`});
        }
        async renameFolder(d) {
            const n = await A().askText({title: '✎ Renommer le dossier', message: 'Son nouveau chemin :', value: d, okLabel: 'Renommer'}); if (!n?.trim()) return;
            const to = cleanPath(n.trim()); if (!to || to === d) return;
            if (to === 'images' || to.startsWith('images/')) return toast('Le dossier images/ est gardé pour les images de ta généalogie à l’export : prends img/ par exemple.', 'error');
            this.site.files.filter(f => f.path.startsWith(d + '/')).forEach(f => { const old = f.path; f.path = this.freePath(to + f.path.slice(d.length), f.id); this.relinkPath(old, f.path); });
            if (this.emptyFolders?.has(d)) { this.emptyFolders.delete(d); this.emptyFolders.add(to); }
            this.changed(true); this.paintLeft(); this.paintTabs(); this.pushCss(); this.pushHtml(); toast(`📁 ${d}/ → ${to}/`);
        }
        deleteFolder(d) {
            const gone = this.site.files.filter(f => f.path.startsWith(d + '/'));
            this.site.files = this.site.files.filter(f => !gone.includes(f)); this.emptyFolders?.delete(d);
            gone.forEach(f => { if (this.tabs?.includes(`f:${f.id}`)) this.tabs = this.tabs.filter(k => k !== `f:${f.id}`); });
            if (gone.some(f => this.codeTab === `f:${f.id}`)) this.setCodeTab('html', true);
            this.changed(true); this.paintLeft(); this.paintTabs(); this.pushCss(); this.pushHtml();
            this.undoable(`📁 ${d}/ supprimé (${plural(gone.length, 'fichier')})`);
        }
        /** glisser un fichier sur un dossier de la liste */
        bindFileDrag(pane) {
            let key = '';
            pane.addEventListener('dragstart', e => { const r = e.target.closest?.('[data-sw-fdrag]'); if (!r) return; key = r.dataset.swFdrag; e.dataTransfer.setData('text/plain', key); e.dataTransfer.effectAllowed = 'move'; });
            pane.addEventListener('dragover', e => { const z = key && e.target.closest?.('[data-sw-fdrop]'); if (!z) return; e.preventDefault(); pane.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); z.classList.add('is-drop'); });
            pane.addEventListener('dragleave', e => { e.target.closest?.('[data-sw-fdrop]')?.classList.remove('is-drop'); });
            pane.addEventListener('drop', e => { const z = key && e.target.closest?.('[data-sw-fdrop]'); if (!z) return; e.preventDefault(); const k = key; key = ''; z.classList.remove('is-drop'); this.moveFile(k, z.dataset.swFdrop); });
            pane.addEventListener('dragend', () => { key = ''; pane.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); });
        }
        paintPages() {
            const sel = this.$('select[data-sw-page]'); sel.innerHTML = this.site.pages.map((p, i) => `<option value="${i}"${i === this.pageIdx ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
            if (this.left === 'pages') this.paintLeft();
        }
        goPage(i) { if (i < 0 || i >= this.site.pages.length) return; this.pageIdx = i; this.sel = null; this.paintPages(); this.paintPanel(); if (this.codeTab === 'html') this.setCodeTab('html', true); else this.paintTabs(); this.reload(); this.whereText(); }
        /** une page change d'adresse : les liens des autres pages vers elle suivent (href="ancienne.html" → "nouvelle.html") */
        relink(from, to, fromExt = 'html', toExt = fromExt) {
            if (!from || !to || (from === to && fromExt === toExt)) return;
            const re = new RegExp(`(\\shref\\s*=\\s*["'])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.${fromExt}(?=[#"'?])`, 'gi');
            this.site.pages.forEach(pg => { pg.html = pg.html.replace(re, `$1${to}.${toExt}`); }); this.site.files.forEach(f => { if (f.kind === 'php' || f.kind === 'html') f.content = f.content.replace(re, `$1${to}.${toExt}`); });
            if (from !== to) this.site.files.forEach(f => { if (f.pages?.includes(from)) f.pages = f.pages.map(x => (x === from ? to : x)); }); // un fichier CSS ou JS réservé à cette page le reste
            const av = this.site.avb, tr = av?.tr?.pages; // 🌍 🤝 traductions et auteur sont rangés par l'adresse de la page : ils la suivent (sinon l'enregistrement les perd)
            Object.values(tr || {}).forEach(by => Object.values(by || {}).forEach(x => { if (typeof x?.html === 'string') x.html = x.html.replace(re, `$1${to}.${toExt}`); }));
            if (from !== to) [tr, av?.authors].forEach(m => { if (m?.[from]) { m[to] = m[from]; delete m[from]; } });
            if (this.codeTab === 'html') this.code.value = this.page().html;
        }
        async pageAction(act, i) {
            const pages = this.site.pages, p = pages[i];
            if (act === 'add') return this.addPage();
            if (act === 'rename') { const n = await A().askText({title: '✎ Renommer la page', message: 'Le nom de la page (il apparaît dans le menu) :', value: p.name, okLabel: 'Enregistrer'}); if (!n?.trim()) return; const [nm, ex] = splitExt(n); p.name = nm.slice(0, 80); if (i) { const old = p.slug; p.slug = this.uniqueSlug(slugOf(p.name), i); this.relink(old, p.slug, p.ext); } if (ex && ex !== p.ext) this.setPageFile(p, p.slug, ex); this.changed(true); this.paintPages(); return this.pushHtml(); }
            if (act === 'up' || act === 'down') { const j = act === 'up' ? i - 1 : i + 1; if (j < 1 || j >= pages.length || i < 1) return; [pages[i], pages[j]] = [pages[j], pages[i]]; if (this.pageIdx === i) this.pageIdx = j; else if (this.pageIdx === j) this.pageIdx = i; this.changed(true); this.paintPages(); return this.pushHtml(); }
            if (act === 'dup') { const c = {...p, id: newId(), name: `${p.name} (copie)`}; c.slug = this.uniqueSlug(slugOf(c.name), -1); pages.splice(i + 1, 0, c);
                const av = this.site.avA; if (av?.locked?.includes(p.id)) av.locked = [...av.locked, c.id]; if (av?.parents?.[p.id]) av.parents = {...av.parents, [c.id]: av.parents[p.id]}; // la copie d'une page 🔒 est protégée elle aussi
                this.changed(true); return this.goPage(i + 1); }
            if (act === 'del' && i > 0) {
                const gone = pages.splice(i, 1)[0]; if (this.pageIdx >= pages.length) this.pageIdx = pages.length - 1; else if (this.pageIdx === i) this.pageIdx = Math.max(0, i - 1);
                this.changed(true); this.goPage(this.pageIdx);
                A().undoToast?.(i18n('Page « {name} » supprimée', {name: gone.name}), {undo: () => { // la page revient dans le site d'aujourd'hui (⌘Z l'a peut-être déjà remise)
                    if (this.closed) throw new Error(i18n('Le site est fermé.')); const now = this.site.pages; if (now.some(x => x.id === gone.id)) return {already: true};
                    const k = Math.min(i, now.length); now.splice(k, 0, gone); gone.slug = this.uniqueSlug(gone.slug, k); this.changed(true); this.goPage(k); }});
            }
        }
        uniqueSlug(s, self) { let out = s === 'index' ? 'page' : s, k = 2; while (this.site.pages.some((p, j) => j !== self && p.slug === out)) out = `${s}-${k++}`; return out; }
        async addPage({ext = 'html', quick = false, name: given = '', bare = false, md = false} = {}) {
            const n = given ? String(given) : quick ? `Page ${this.site.pages.length + 1}` : await A().askText({title: md ? i18n('📝 Nouvelle page en Markdown') : '📄 Nouvelle page', message: 'Le nom de la page (il apparaît dans le menu) :', value: '', okLabel: 'Créer la page'}); if (!n?.trim()) return;
            if (md) ext = 'html';
            const [nm, ex] = splitExt(n); if (ex) ext = ex;
            const name = nm.slice(0, 80), k = K(), doc = k.parse(this.page().html);
            const head = doc.body.querySelector(':scope > header')?.outerHTML || k.BLOCKS.find(b => b.key === 'header').html({title: this.site.settings.title});
            const foot = [...doc.body.querySelectorAll(':scope > footer')].pop()?.outerHTML || k.BLOCKS.find(b => b.key === 'footer').html({title: this.site.settings.title});
            const text = k.BLOCKS.find(b => b.key === 'text').html({}).replace('Un titre', () => esc(name));
            const mid = bare ? '' : `${text}\n\n`; // bare : sans le texte d'exemple (une page faite pour ce qu'un autre outil envoie)
            const np = {id: newId(), name, slug: this.uniqueSlug(slugOf(name), -1), title: '', desc: '', html: ext === 'php' ? `<?php include 'includes/entete.php'; ?>\n\n${mid}${foot}\n` : `${head}\n\n${mid}${foot}\n`, ext};
            if (md) { np.html = `${head}\n\n${foot}\n`; this.setMd(np, `# ${name}\n\n${i18n('Ton texte ici, en **Markdown** : un titre commence par #, une liste par -, un lien s’écrit [texte](page.html).')}\n`); }
            if (ext === 'php' && !this.site.files.some(f => f.path === 'includes/entete.php')) this.site.files.push({id: `f${newId().slice(1)}`, path: 'includes/entete.php', kind: 'php', content: `${head}\n`, pages: []});
            this.site.pages.push(np); this.changed(true); this.goPage(this.site.pages.length - 1);
            if (given) return np;
            if (quick) { this.openTab(`p:${np.id}`); setTimeout(() => this.renameTab(`p:${np.id}`), 40); return; }
            if (md) { if (this.view === 'visual') this.setView('split'); this.openTab(`p:${np.id}`); }
            toast(i18n('Page « {name} » créée : elle est dans le menu de toutes les pages.', {name}));
        }
        async pickFont(key) {
            const f = await UI()?.openFontPicker?.({value: this.site.theme[key], sample: this.site.settings.title || 'Mon site'}); if (!f) return;
            this.site.theme[key] = String(f).replace(/[^\p{L}\p{N} \-'.,]/gu, '').slice(0, 80); this.changed(true); this.pushCss(); this.paintLeft();
        }

        /* ── les champs (panneaux de gauche et de droite) ── */
        fieldInput(e, final) {
            const t = e.target; if (!this.dlg.contains(t)) return;
            if (ext.siteAvance?.gridField?.(this, t, final)) return; // ✨ 🧱 la grille
            if (t.dataset.swTh) { const k2 = t.dataset.swTh; this.site.theme[k2] = t.type === 'range' ? Number(t.value) : t.value; this.changed(final); this.pushCss(); return; }
            if (t.dataset.swSp) { const [sel, prop] = t.dataset.swSp.split('|'), sc = this.spScreen || 'all'; this.setSiteDecl(sel, prop, `${t.value}px`, sc === 'all' ? null : this.bp(sc).query, final); const o = t.nextElementSibling; if (o) o.textContent = `${t.value} px`; if (final) this.paintLeft(); return; }
            if (t.matches('[data-sw-pext]') && final) return this.setPageFile(this.page(), this.page().slug, t.value === 'php' ? 'php' : 'html');
            if (t.dataset.swSf) { this.site.settings[t.dataset.swSf] = t.value; this.changed(final); if (t.dataset.swSf === 'lang' && final) this.reload(); return; }
            if (t.dataset.swPf) { const p = this.page(); if (t.dataset.swPf === 'slug') { if (!final) return; const old = p.slug; p.slug = this.uniqueSlug(slugOf(t.value), this.pageIdx); t.value = p.slug; this.relink(old, p.slug, p.ext); this.pushHtml(); } else p[t.dataset.swPf] = t.value; this.changed(final); return; }
            if (t.matches('[data-sw-to]') && this.sel) { this.styleTo = t.value; return this.paintPanel(); }
            if (t.dataset.swSt && this.sel) return this.setStyle(t.dataset.swSt, t, final);
            if (t.dataset.swAt && this.sel && final) return this.setAttr(t.dataset.swAt, t.value);
            if (t.dataset.swAttrv !== undefined && this.sel && final) return this.setAttr(t.dataset.swAttrv, t.value);
            if (t.dataset.swAttrbool !== undefined && this.sel && final) return this.setAttr(t.dataset.swAttrbool, t.checked, true);
            if (t.matches('[data-sw-attrnew]') && this.sel && final && t.value) { const a = t.value; t.value = ''; return this.addAttrAsk(a); }
            if (t.dataset.swBa && this.sel && final) { this.setBlockAttr(t.dataset.swBa, t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value); if (t.dataset.swBa === 'fond' || t.dataset.swBa === 'vive') { this.sel.battrs = {...(this.sel.battrs || {}), [t.dataset.swBa]: t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value}; this.paintPanel(); } return; }
        }

        /* ── la page comme DOM (DOMParser : rien ne s'exécute) ── */
        mutate(fn, {push = true} = {}) {
            if (this.isPhp() || this.isMd()) { this.phpOnlyCode(); return false; }
            const k = K(), p = this.page(), doc = k.parse(p.html), el = this.sel?.path ? k.elByPath(doc, this.sel.path) : null;
            const r = fn(doc, el); if (r === false) return false;
            p.html = doc.body.innerHTML; this.changed(true);
            if (this.codeTab === 'html') this.code.value = p.html;
            if (push) this.pushHtml();
            return r;
        }
        setStyle(prop, input, final) {
            const unit = input.dataset.unit || '', raw = input.type === 'checkbox' ? (input.checked ? input.value : '') : input.value;
            const val = raw === '' || (unit && Number(raw) === 0 && input.dataset.zeroOff) ? '' : `${raw}${unit && /^-?[\d.]+$/.test(raw) ? unit : ''}`;
            return this.applyDecl(prop, val, final);
        }
        /** où va le style : « style="…" » de l'élément, ou une vraie règle de la feuille (classe, survol, taille d'écran) */
        styleTarget() {
            const s = this.sel; if (!s) return null;
            const to = this.styleTo || 'el', state = this.styleState || '', screen = this.styleScreen || 'all';
            const media = screen === 'all' ? null : (this.bps().find(b => b.id === screen)?.query || null);
            if (to.startsWith('class:')) return {sel: `.${to.slice(6)}${state}`, media};
            if (!state && !media) return {inline: true};
            if (!s.id) { const id = `el-${Math.random().toString(36).slice(2, 7)}`; this.setAttr('id', id); }
            return {sel: `#${this.sel.id}${state}`, media};
        }
        /** une règle du CSS du site, hors élément choisi (🎨 Styles → Espacements) */
        setSiteDecl(sel, prop, value, media, final) {
            const css = CODE().cssSetDecl(this.site.css, {sel, media, prop, value}); if (css === this.site.css) return;
            this.quickStale('css');
            this.site.css = css; if (this.codeTab === 'css') this.code.value = css; this.pushCss(); this.changed(final);
        }
        /** une propriété posée (valeur vide : retirée) là où il faut ; le code CSS et l'aperçu suivent */
        applyDecl(prop, val, final = true) {
            const t = this.styleTarget(); if (!t) return;
            if (!t.inline) {
                const css = CODE().cssSetDecl(this.site.css, {sel: t.sel, media: t.media, prop, value: val});
                if (css === this.site.css) return;
                this.quickStale('css');
                this.site.css = css; if (this.codeTab === 'css') this.code.value = css;
                this.pushCss(); this.changed(final);
                if (final) setTimeout(() => this.post({type: 'info'}), 60);
                return;
            }
            let style = '';
            this.mutate((doc, el) => { if (!el) return false; const m = styleMap(el.getAttribute('style')); if (val) m.set(prop, val); else m.delete(prop); style = styleStr(m); if (style) el.setAttribute('style', style); else el.removeAttribute('style'); }, {push: false});
            this.sel.style = style;
            this.post({type: 'attr', path: this.sel.path, name: 'style', value: style || null});
            if (final) { this.hist.commit(); this.post({type: 'info'}); }
        }
        setAttr(name, value, bool = false) {
            name = String(name || '').trim().toLowerCase();
            if (!/^[a-z][a-z0-9_.:-]{0,60}$/.test(name) || /^on/.test(name) || name === 'style' || (/^data-lc/.test(name) && name !== 'data-lc-name')) { if (/^on/.test(name)) toast('Les attributs on… (onclick…) ne sont pas permis ici : écris le script dans le JS du site (addEventListener).', 'error'); return; }
            value = bool ? (value ? name : '') : String(value || '').trim();
            const bare = value.replace(/^[\u0000-\u0020]+/, '').replace(/[\t\n\r]+/g, ''); // « java\tscript: » : le navigateur retire tabulations et retours des adresses (comme lui : pas les espaces du milieu)
            if (/^(javascript|vbscript):/i.test(bare)) return toast('Cette adresse n’est pas permise (javascript:…).', 'error');
            if (bool) { this.mutate((doc, el) => { if (!el) return false; if (value) el.setAttribute(name, ''); else el.removeAttribute(name); }); this.post({type: 'info'}); return this.hist.commit(); }
            if (!['id', 'class', 'data-lc-name', 'alt', 'href', 'src', 'title'].includes(name)) { // un autre attribut : écrit tel quel (vide : retiré)
                if (/^(action|formaction|poster|cite|data|ping|background|srcset|imagesrcset)$/.test(name) && /(^|[\s,])data:(?!image\/(png|jpe?g|gif|webp);)/i.test(bare)) return toast('Cette adresse n’est pas permise (data:…).', 'error');
                this.mutate((doc, el) => { if (!el) return false; if (value) el.setAttribute(name, value); else el.removeAttribute(name); });
                this.post({type: 'info'}); this.hist.commit(); return setTimeout(() => this.revealInCode(false), 30);
            }
            if (name === 'id') value = value.replace(/[^\w-]/g, '-').replace(/^-+/, '');
            if (name === 'class') value = value.split(/\s+/).map(c => c.replace(/[^\w-]/g, '')).filter(Boolean).join(' ');
            if ((name === 'href' || name === 'src') && /^(javascript|vbscript|data):/i.test(bare) && !/^data:image\/(png|jpe?g|gif|webp);/i.test(bare)) return toast('Cette adresse n’est pas permise (javascript:, data:…).', 'error');
            this.mutate((doc, el) => { if (!el) return false; if (value) el.setAttribute(name, value); else el.removeAttribute(name); });
            this.sel = {...this.sel, [{class: 'cls', 'data-lc-name': 'name'}[name] || name]: value}; this.paintPanel(); this.whereText();
            this.hist.commit(); setTimeout(() => this.revealInCode(false), 30);
        }
        setBlockAttr(name, value) {
            if (!/^[a-z][a-z0-9-]*$/.test(name)) return;
            this.mutate((doc, el) => { if (!el || !el.hasAttribute('data-lc-block')) return false; el.setAttribute(`data-${name}`, String(value).slice(0, 80)); });
            this.hist.commit(); this.post({type: 'info'});
        }
        setTag(tag) {
            if (!K().parse('').createElement(tag) || !/^[a-z][a-z0-9]*$/.test(tag)) return;
            const path = this.sel.path;
            this.mutate((doc, el) => { if (!el || el.tagName.toLowerCase() === tag) return false; const n = doc.createElement(tag); [...el.attributes].forEach(a => n.setAttribute(a.name, a.value)); n.append(...el.childNodes); el.replaceWith(n); });
            this.sel = {...this.sel, tag, path}; this.hist.commit(); this.paintPanel(); this.whereText();
        }
        setRole(i) {
            const [tag, name, cls] = ROLES[i] || []; if (!tag) return;
            const path = this.sel.path;
            this.mutate((doc, el) => {
                if (!el) return false;
                let n = el;
                if (el.tagName.toLowerCase() !== tag) { n = doc.createElement(tag); [...el.attributes].forEach(a => n.setAttribute(a.name, a.value)); n.append(...el.childNodes); el.replaceWith(n); }
                n.setAttribute('data-lc-name', name);
                if (!(n.getAttribute('class') || '').trim()) n.setAttribute('class', cls);
            });
            this.sel = {...this.sel, tag, name, path}; this.post({type: 'select', path, report: true}); this.hist.commit();
            toast(i18n('C’est ton {what} : {tag}, nommé « {name} ».', {what: i18n(name).toLowerCase(), tag: `<${tag}>${this.sel.cls ? '' : ` class="${cls}"`}`, name}));
        }
        move(dir) {
            if (!this.sel) return; let np = null;
            this.mutate((doc, el) => { if (!el) return false; const sib = dir < 0 ? el.previousElementSibling : el.nextElementSibling; if (!sib) return false; if (dir < 0) sib.before(el); else sib.after(el); np = K().pathOf(el); });
            if (np) { this.sel.path = np; this.post({type: 'select', path: np}); this.hist.commit(); }
        }
        /** déplacer à la souris dans l'aperçu : avant, après ou dans un autre élément (le code et ↶ ↷ suivent) */
        moveTo(from, to, where) {
            const ok = p => Array.isArray(p) && p.length && p.length <= 60 && p.every(n => Number.isInteger(n) && n >= 0);
            if (!ok(from) || !ok(to) || !['before', 'after', 'inside'].includes(where)) return;
            let np = null;
            this.mutate(doc => {
                const k = K(), el = k.elByPath(doc, from), ref = k.elByPath(doc, to);
                if (!el || !ref || el === ref || el.contains(ref)) return false;
                if (where === 'inside') ref.append(doc.createTextNode('\n'), el); else if (where === 'before') ref.before(el); else ref.after(el);
                np = k.pathOf(el);
            });
            if (!np) return;
            this.sel = {...(this.sel || {}), path: np}; this.post({type: 'select', path: np, report: true}); this.hist.commit();
            this.flash(where === 'inside' ? 'Déplacé dedans' : 'Déplacé');
        }
        duplicate() {
            if (!this.sel) return; let np = null;
            this.mutate((doc, el) => { if (!el) return false; const c = el.cloneNode(true); if (c.id) c.id = `${c.id}-2`; el.after(doc.createTextNode('\n'), c); np = K().pathOf(c); });
            if (np) { this.sel.path = np; this.post({type: 'select', path: np, report: true}); this.hist.commit(); }
        }
        remove() {
            if (!this.sel) return; const what = this.sel.name || this.label(this.sel);
            this.mutate((doc, el) => { if (!el) return false; el.remove(); });
            this.sel = null; this.paintPanel(); this.whereText(); this.hist.commit();
            this.undoable(`« ${what} » retiré de la page`);
        }
        async insertBlock(key, at = null) {
            const k = K(), b = k.BLOCKS.find(x => x.key === key); if (!b) return;
            let o = {};
            if (b.ask) { try { o = await b.ask(); } catch (e) { return toast(e.message, 'error'); } if (!o) return; }
            if (matchMedia('(max-width: 760px)').matches) this.$('[data-sw-leftpane]').hidden = true;
            const html = b.html({title: this.site.settings.title}, o);
            const r = k.insertHtml(this.page().html, html, at || {path: this.sel?.path || null, where: 'after'});
            this.page().html = r.html; this.changed(true);
            if (this.codeTab === 'html') this.code.value = this.page().html;
            this.sel = r.path ? {path: r.path, tag: '', cls: '', id: '', name: b.label} : null;
            this.pushHtml(); this.hist.commit();
            if (r.path) setTimeout(() => this.post({type: 'select', path: r.path, report: true}), 120);
        }

        /* ── le panneau de droite : « Ceci est… » ── */
        selected(info, from) {
            if (!info || typeof info !== 'object' || !Array.isArray(info.path)) return;
            const s = v => String(v ?? '').slice(0, 400);
            const samePath = this.sel && JSON.stringify(this.sel.path) === JSON.stringify(info.path);
            this.sel = {path: info.path.map(Number).filter(n => Number.isInteger(n) && n >= 0).slice(0, 60), tag: s(info.tag).toLowerCase().replace(/[^a-z0-9-]/g, ''), id: s(info.id), cls: s(info.cls), name: s(info.name), block: s(info.block), text: s(info.text), src: s(info.src), href: s(info.href), alt: s(info.alt), style: s(info.style), attrs: (Array.isArray(info.attrs) ? info.attrs : []).filter(a => Array.isArray(a) && /^[a-z][a-z0-9_.:-]{0,60}$/i.test(String(a[0]))).slice(0, 40).map(a => [String(a[0]).toLowerCase(), s(a[1])]), cs: info.cs && typeof info.cs === 'object' ? Object.fromEntries(Object.entries(info.cs).map(([k2, v]) => [k2, s(v)])) : {}};
            if (this.sel.block) { const doc = K().parse(this.page().html), el = K().elByPath(doc, this.sel.path); this.sel.battrs = el ? K().blockAttrs(el) : {}; }
            const classes = this.sel.cls.split(/\s+/).filter(c => /^[A-Za-z_-][\w-]*$/.test(c));
            if (!samePath || !(this.styleTo === 'el' || classes.includes(String(this.styleTo).slice(6)))) this.styleTo = classes.length ? `class:${classes[0]}` : 'el'; // par défaut : sa classe
            this.paintPanel(); this.whereText();
            if (from === 'frame') this.revealInCode(false);
        }
        /** 📖 les éléments HTML (d'après la norme HTML du WHATWG, CC BY 4.0, traduit) : chercher, lire, mettre dans le code */
        async addAttrAsk(a) {
            const X = ext.siteHtmlAttrs, i = a === '*' ? null : X?.get(a, this.sel.tag);
            if (a === '*') { const n = await A().askText({title: '🏷 Ajouter un attribut', message: 'Son nom (data-annee, aria-label…) :', value: 'data-', okLabel: 'Suivant'}); if (!n?.trim()) return; a = n.trim().toLowerCase(); }
            if ((i?.[2] || '') === 'présent ou absent') return this.setAttr(a, true, true);
            const v = await A().askText({title: `🏷 ${a}`, message: i ? i18n('{what}. Valeur : {value}.', {what: i18n(i[1]), value: trVal(i[2])}) : i18n('Sa valeur :'), value: '', okLabel: 'Ajouter'}); if (v === null) return;
            this.setAttr(a, v || (i ? '' : ''));
            if (!v) toast('Attribut vide : rien n’est ajouté.');
        }
        /** 🏷 tous les attributs de l'élément choisi : les modifier, les retirer, en ajouter un (avec ce que la norme permet pour cette balise) */
        attrsSectionHtml(s, U) {
            const X = ext.siteHtmlAttrs, have = Array.isArray(s.attrs) ? s.attrs : [], names = new Set(have.map(a => a[0]));
            const info = a => X?.get(a, s.tag), isBool = a => (info(a)?.[2] || '') === 'présent ou absent';
            const row = ([a, v]) => { const i = info(a); return `<div class="sw-attr"><label title="${esc(i ? i18n('{what} · valeur : {value}', {what: i18n(i[1]), value: trVal(i[2])}) : i18n('Attribut sans description dans la norme (data-…, aria-…, ou propre à ton site)'))}"><code>${esc(a)}</code>${isBool(a) ? `<input type="checkbox" checked data-sw-attrbool="${esc(a)}">` : `<input type="text" value="${esc(v)}" data-sw-attrv="${esc(a)}" spellcheck="false">`}</label><button type="button" class="icon-button small" data-sw-act="attr-del" data-v="${esc(a)}" title="Retirer l’attribut" aria-label="${esc(i18n('Retirer {name}', {name: a}))}">✕</button>${i ? `<small class="sw-hint">${esc(i18n(i[1]))}</small>` : ''}</div>`; };
            const offer = X ? X.forTag(s.tag).filter(x => !names.has(x[0]) && !['class', 'id', 'style'].includes(x[0])) : [];
            const own = offer.filter(x => !x[3]), glob = offer.filter(x => x[3]);
            const opts = l => l.map(x => `<option value="${esc(x[0])}">${esc(x[0])} — ${esc(i18n(x[1]))}</option>`).join('');
            return U.panelSection({title: `🏷 ${i18n('Attributs HTML')}${have.length ? ` (${have.length})` : ''}`, key: 'sw-attrs', open: false, body: `${have.length ? have.map(row).join('') : '<p class="sw-hint">Pas d’autre attribut que la classe et l’id.</p>'}
                <div class="sw-attr-add"><select data-sw-attrnew aria-label="Attribut à ajouter"><option value="">${i18n('＋ Ajouter un attribut…')}</option>${own.length ? `<optgroup label="${esc(i18n('Propres à {tag}', {tag: `<${s.tag}>`}))}">${opts(own)}</optgroup>` : ''}<optgroup label="${esc(i18n('Pour tous les éléments'))}">${opts(glob)}</optgroup><option value="*">${i18n('Autre (data-…, aria-…)…')}</option></select></div>
                <p class="sw-hint">D’après la norme HTML du WHATWG (CC BY 4.0), traduit. Les on… (onclick) vont dans le JS du site.</p>`});
        }
        /** l'aide-mémoire : HTML (norme du WHATWG), CSS (normes du W3C), JS ; par défaut celui du fichier ouvert dans le code */
        refKind() { if (this.refKindSet) return this.refKindSet; const f = this.fileOf(this.codeTab), k = f ? f.kind : this.codeTab; return k === 'css' ? 'css' : k === 'js' ? 'js' : 'html'; }
        htmlRefHtml() {
            const R = ext.siteHtmlRef, C = ext.siteCssJsRef; if (!R) return '';
            const k = C ? this.refKind() : 'html', n = {html: R.ELEMENTS.length, attr: ext.siteHtmlAttrs?.ATTRS.length || 0, css: C?.CSS.length || 0, js: C?.JS.length || 0};
            const ph = {html: 'Chercher : titre, lien, tableau, h2…', attr: 'Chercher : alt, lien, nouvel onglet, obligatoire…', css: 'Chercher : couleur, marge, flex, grid…', js: 'Chercher : clic, cacher, charger, liste…'}[k];
            const src = k === 'html' || k === 'attr' ? i18n('Source : {link}, © {by}, licence {lic} ; {changes}.', {link: `${window.LCNDA_UI.extLink(R.SOURCE.url, R.SOURCE.title)}`, by: esc(R.SOURCE.by), lic: `${window.LCNDA_UI.extLink(R.SOURCE.licenseUrl, R.SOURCE.license)}`, changes: esc(i18n(R.SOURCE.changes))})
                : k === 'css' ? `${i18n('Syntaxe, valeur de départ, héritage : {link} (relevées dans w3c/webref), © World Wide Web Consortium, {lic} ; seuls quelques champs sont repris, « héritée » et certains « s’applique à » sont traduits. Descriptions en français : écrites pour LCNDA.', {link: `${window.LCNDA_UI.extLink('https://www.w3.org/Style/CSS/', i18n('normes CSS du W3C'))}`, lic: '<a href="https://www.w3.org/copyright/software-license-2023/" target="_blank" rel="noopener noreferrer" title="https://www.w3.org/copyright/software-license-2023/">↗ W3C Software and Document License</a>'})} <details class="sw-ref-notice"><summary>${i18n('Notice de la licence W3C')}</summary><small>${esc(C.W3C_NOTICE)}</small></details>`
                : 'Descriptions et exemples : écrits pour LCNDA. Chaque entrée renvoie à sa norme (WHATWG, W3C, ECMAScript) pour aller plus loin.';
            return `<section class="sw-ref" data-sw-ref><h4>📖 Aide-mémoire</h4>
                ${C ? `<div class="segmented sw-seg sw-ref-kinds" role="tablist">${[['html', 'HTML'], ['attr', 'Attributs'], ['css', 'CSS'], ['js', 'JS']].filter(([v]) => v !== 'attr' || ext.siteHtmlAttrs).map(([v, l]) => `<button type="button" data-sw-refkind="${v}" class="${k === v ? 'is-active' : ''}">${l} <small>${n[v]}</small></button>`).join('')}</div>` : ''}
                <input type="search" class="sw-ref-q" data-sw-refq placeholder="${esc(ph)}" aria-label="Chercher dans l’aide-mémoire" value="${esc(this.refQ || '')}">
                <div class="sw-ref-list" data-sw-reflist>${this.htmlRefList()}</div>
                <div class="sw-ref-src">${src}</div></section>`;
        }
        htmlRefList() {
            const k = ext.siteCssJsRef ? this.refKind() : 'html';
            if (k === 'css') return this.cssRefList();
            if (k === 'attr') return this.attrRefList();
            if (k === 'js') return this.jsRefList();
            const R = ext.siteHtmlRef, fold = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = fold(this.refQ).replace(/^<|>$/g, '').trim();
            const list = R.ELEMENTS.filter(e => !q || e[0] === q || fold(`${e[0]} ${e[1]} ${i18n(e[1])} ${e[5].join(' ')}`).includes(q)).sort((a, b) => (b[0] === q) - (a[0] === q));
            if (!list.length) return '<p class="sw-hint">Aucun élément ne correspond.</p>';
            return list.slice(0, 120).map(e => `<details class="sw-ref-el"${e[0] === q ? ' open' : ''}><summary><code>&lt;${esc(e[0])}&gt;</code> ${esc(i18n(e[1], e[0] === 'sub' ? {ctx: 'typo'} : undefined))}</summary>${this.htmlRefDetails(e)}</details>`).join('');
        }
        attrRefList() {
            const X = ext.siteHtmlAttrs, fold = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = fold(this.refQ).replace(/[="'\s]+$/, '').trim();
            const els = e => (e === 'HTML elements' ? i18n('tous les éléments') : e.replace(/form-associated custom elements/g, i18n('éléments personnalisés de formulaire')));
            const list = X.ATTRS.filter(([a, rows]) => !q || a === q || fold(`${a} ${rows.map(r => r[1] + ' ' + i18n(r[1]) + ' ' + r[0]).join(' ')}`).includes(q)).sort((x, y) => (y[0] === q) - (x[0] === q));
            if (!list.length) return '<p class="sw-hint">Aucun attribut ne correspond.</p>';
            return list.map(([a, rows]) => `<details class="sw-ref-el"${a === q ? ' open' : ''}><summary><code>${esc(a)}</code> ${esc(i18n(rows[0][1]))}</summary>${rows.map(r => `<dl class="sw-ref-dl"><dt>${i18n('Sur', {ctx: 'swref'})}</dt><dd>${esc(els(r[0]))}</dd><dt>${i18n('Rôle')}</dt><dd>${esc(i18n(r[1]))}</dd><dt>${i18n('Valeur')}</dt><dd>${esc(trVal(r[2]))}</dd></dl>`).join('')}
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-refins="${esc(a)}" data-sw-refk="attr" title="L’écrire dans le HTML, là où est le curseur (dans une balise)">&lt;/&gt; Écrire dans le code</button><button type="button" class="button small secondary" data-sw-refcopy="${esc(a)}" data-sw-refk="attr">⧉ Copier</button></div></details>`).join('');
        }
        cssRefList() {
            const C = ext.siteCssJsRef, fold = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = fold(this.refQ).replace(/[:;\s]+$/, '').trim();
            const list = C.CSS.filter(p => (q ? p[0] === q || fold(`${p[0]} ${p[1]} ${p[1] ? i18n(p[1]) : ''}`).includes(q) : !!p[1])).sort((a, b) => (b[0] === q) - (a[0] === q));
            if (!list.length) return '<p class="sw-hint">Aucune propriété ne correspond.</p>';
            return (q ? '' : `<p class="sw-hint">${i18n('Les plus utiles ; cherche pour voir les {n}.', {n: C.CSS.length})}</p>`) + list.slice(0, 150).map(p => `<details class="sw-ref-el"${p[0] === q ? ' open' : ''}><summary><code>${esc(p[0])}</code> ${esc(p[1] ? i18n(p[1]) : '')}</summary>
                <dl class="sw-ref-dl"><dt>Syntaxe</dt><dd><code>${esc(p[2])}</code></dd><dt>Au départ</dt><dd><code>${esc(p[3])}</code></dd><dt>Héritée</dt><dd>${esc(i18n(p[4]))}</dd><dt>S’applique à</dt><dd>${esc(trVal(p[5]))}</dd><dt>Norme</dt><dd>${window.LCNDA_UI.extLink(p[7], p[6])}</dd></dl>
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-refins="${esc(p[0])}" data-sw-refk="css" title="L’écrire dans le CSS, là où est le curseur">&lt;/&gt; Écrire dans le CSS</button><button type="button" class="button small secondary" data-sw-refcopy="${esc(p[0])}" data-sw-refk="css">⧉ Copier</button></div></details>`).join('');
        }
        jsRefList() {
            const C = ext.siteCssJsRef, fold = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = fold(this.refQ).trim();
            const list = C.JS.filter(j => !q || fold(`${j[0]} ${j[1]} ${i18n(j[1])} ${j[2]}`).includes(q));
            if (!list.length) return '<p class="sw-hint">Rien ne correspond.</p>';
            return list.map((j, i) => `<details class="sw-ref-el"><summary><code>${esc(j[0])}</code> ${esc(i18n(j[1]))}</summary><pre class="sw-ref-ex"><code>${esc(j[2])}</code></pre>
                <dl class="sw-ref-dl"><dt>Norme</dt><dd>${window.LCNDA_UI.extLink(j[4], j[3])}</dd></dl>
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-refins="${C.JS.indexOf(j)}" data-sw-refk="js" title="Écrire l’exemple dans le JS du site, là où est le curseur">&lt;/&gt; Écrire dans le JS</button><button type="button" class="button small secondary" data-sw-refcopy="${C.JS.indexOf(j)}" data-sw-refk="js">⧉ Copier l’exemple</button></div></details>`).join('');
        }
        htmlRefDetails(e) {
            return `<dl class="sw-ref-dl"><dt>Catégories</dt><dd>${esc(i18nList(e[2]))}</dd><dt>Peut se mettre dans</dt><dd>${esc(i18nList(e[3]))}</dd><dt>Peut contenir</dt><dd>${esc(i18nList(e[4]))}</dd><dt>Attributs</dt><dd>${e[5].length ? e[5].map(a => `<code>${esc(a)}</code>`).join(' ') + ' + ' : ''}attributs globaux (id, class, style, title, lang…)</dd></dl>
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-refins="${esc(e[0])}" title="L’écrire dans le HTML de la page, là où est le curseur">&lt;/&gt; Écrire dans le code</button><button type="button" class="button small secondary" data-sw-refcopy="${esc(e[0])}">⧉ Copier</button></div>
                <small class="sw-hint">* : avec des conditions, voir la norme.</small>`;
        }
        /** la ligne sous « Ceci est… » : ce qu'est cet élément, et un clic pour le détail */
        htmlRefLine(tag) {
            const e = ext.siteHtmlRef?.get(tag); if (!e) return '';
            return `<details class="sw-ref-el sw-ref-this"><summary>📖 &lt;${esc(e[0])}&gt; : ${esc(i18n(e[1], e[0] === 'sub' ? {ctx: 'typo'} : undefined))}</summary>${this.htmlRefDetails(e).replace(/<div class="sw-row">[\s\S]*?<\/div>/, '')}<small class="sw-hint">D’après la norme HTML du WHATWG (CC BY 4.0), traduit.</small></details>`;
        }
        bindHtmlRef(pane) {
            const q = pane.querySelector('[data-sw-refq]'); if (!q) return;
            q.addEventListener('input', () => { this.refQ = q.value; pane.querySelector('[data-sw-reflist]').innerHTML = this.htmlRefList(); });
            pane.querySelector('[data-sw-ref]').addEventListener('click', async e => {
                const kb = e.target.closest('[data-sw-refkind]'); if (kb) { this.refKindSet = kb.dataset.swRefkind; this.refQ = ''; return this.paintPanel(); }
                const ins = e.target.closest('[data-sw-refins]'), cp = e.target.closest('[data-sw-refcopy]'); if (!ins && !cp) return;
                const b = ins || cp, kind = b.dataset.swRefk || 'html', key = b.dataset.swRefins ?? b.dataset.swRefcopy, VOID = CODE().VOID;
                // ce qu'on écrit, et où se met le curseur ensuite
                const boolAttr = kind === 'attr' && ext.siteHtmlAttrs.ATTRS.find(x => x[0] === key)?.[1].every(r => r[2] === 'présent ou absent');
                const [snip, back] = kind === 'attr' ? (boolAttr ? [` ${key}`, 0] : [` ${key}=""`, 1]) : kind === 'css' ? [`${key}: ;`, 1] : kind === 'js' ? [`${ext.siteCssJsRef.JS[Number(key)][2]}\n`, 0] : (VOID.has(key) ? [`<${key}>`, 0] : [`<${key}></${key}>`, key.length + 3]);
                if (cp) { const t = kind === 'js' ? snip.trim() : snip; try { await navigator.clipboard.writeText(t); toast(i18n('{x} copié.', {x: t.length > 40 ? t.slice(0, 40) + '…' : t})); } catch (_) { toast(t); } return; }
                if (this.view === 'visual') this.setView('split');
                const f = this.fileOf(this.codeTab), cur = f ? f.kind : this.codeTab, tab = kind === 'html' || kind === 'attr' ? 'html' : (cur === kind ? this.codeTab : kind);
                if (this.codeTab !== tab) this.setCodeTab(tab, true);
                const ta = this.$('[data-sw-codehost] textarea'), v = this.code.value, at = ta && document.activeElement === ta ? ta.selectionStart : (this.caretAt?.[tab] ?? v.length);
                const nv = v.slice(0, at) + snip + v.slice(at); this.code.value = nv; this.codeChanged(nv);
                const c = at + snip.length - back; this.code.reveal(c, c); this.caretAt = {...(this.caretAt || {}), [tab]: c};
            });
        }
        paintPanel() {
            const pane = this.$('[data-sw-panel]'), U = UI(), s = this.sel;
            if (!s) {
                pane.innerHTML = `<div class="sw-this is-none"><button type="button" class="sw-pane-x sw-pane-x-r" data-sw-toggle="panel" title="Cacher ce panneau (la languette sur le bord, ou ◨, le remet)" aria-label="Cacher le panneau Ceci est">⇥</button><b>Ceci est…</b></div>${A().empty('Clique sur un élément de l’aperçu (ou dans le code) : il dira ce qu’il est, par exemple « header.site-entete ». Tu pourras lui donner un nom, une classe, un id, des couleurs.', {icon: '↖'})}
                    <div class="sw-tips"><h4>${i18n('Astuces')}</h4><ul><li>${i18n('{b} : clique dans un texte pour le changer, le code suit tout seul.', {b: `<b>${i18n('T Écrire')}</b>`})}</li><li>${i18n('Dans le code, {key} déplie une abréviation : {ex}.', {key: '<kbd>Tab</kbd>', ex: '<code>ul&gt;li*3</code>, <code>div.carte&gt;h2+p</code>, <code>m10</code>'})}</li><li>${i18n('{b} fait tourner tes scripts (JS) dans l’aperçu isolé.', {b: `<b>${i18n('▶ Tester')}</b>`})}</li></ul></div>${this.htmlRefHtml()}`;
                this.bindHtmlRef(pane);
                return;
            }
            const st = styleMap(s.style), cs = s.cs || {};
            const range = (prop, label, min, max, cur, def = 0) => `<label class="sw-range">${esc(label)}<input type="range" min="${min}" max="${max}" step="1" value="${clamp(cur, min, max)}" data-sw-st="${prop}" data-unit="px" data-default="${def}"></label>`;
            const color = (prop, label, cur) => `<label class="sw-color">${esc(label)}<input type="color" data-sw-st="${prop}" value="${esc(rgbHex(st.get(prop) || '') || rgbHex(cur) || '#ffffff')}"></label>`;
            const blockOpts = () => {
                if (!s.block) return '';
                const a = s.battrs || {}, opts = [];
                if (s.block === 'menu') opts.push('<p class="sw-hint">Le menu se fait tout seul avec les pages du site (📄 Pages).</p>');
                if (window.LCNDA_EXT?.cadres && !this.isPhp()) opts.push(`<p><button type="button" class="button small secondary cadre-btn-wide" data-sw-act="cadre">${esc(i18n('🖌 Cadre…'))}</button> <small class="sw-hint">${esc(i18n('Trait, couleur, coins de ce bloc (aussi sur le site publié).'))}</small></p>`);
                if (['person', 'tree', 'timeline', 'map', 'photos'].includes(s.block)) opts.push(`<label>Personne<span class="sw-pick" data-i18n-off>${esc(a.person ? (s.name || '').replace(/^(Arbre|Fiche|Frise|Carte|Photos) de /, '') || `n° ${a.person}` : '—')} <button type="button" class="button small secondary" data-sw-act="block-person">Changer…</button></span></label>`);
                if (s.block === 'tree') opts.push(`<label>Générations<select data-sw-ba="gens">${[2, 3, 4, 5].map(n => `<option${Number(a.gens) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`);
                if (s.block === 'map') {
                    const fond = a.fond || 'svg', sel = A().mapBackgroundSelectHtml ? A().mapBackgroundSelectHtml(fond === 'svg' ? '' : fond) : '';
                    opts.push(`<label>Fond de carte<select data-sw-ba="fond"><option value="svg"${fond === 'svg' ? ' selected' : ''}>Sans fond (dessin simple)</option>${sel}</select></label>`);
                    if (fond !== 'svg') opts.push(`<label class="ui-toggle"><input type="checkbox" data-sw-ba="vive" value="1"${String(a.vive) === '1' ? ' checked' : ''}><i></i>Carte interactive dans le site (on la déplace et on zoome)</label>${String(a.vive) === '1' && !LIVE_FONDS.includes(fond) ? '<p class="sw-hint">Ce fond ne se montre qu’en image : la carte interactive du site prendra le fond OpenStreetMap (avec sa mention).</p>' : ''}<p class="sw-hint">${i18n('La carte est faite en image avec ce fond (et sa mention : {credit}), redessinée à chaque ouverture.', {credit: esc(creditOf(fond))})}</p>`);
                }
                if (s.block === 'diagram') opts.push(`<div class="sw-row"><button type="button" class="button small secondary" data-sw-act="dg-pick">Changer…</button><button type="button" class="button small secondary" data-sw-act="dg-edit">✎ Modifier le diagramme</button><button type="button" class="button small secondary" data-sw-act="dg-new">＋ Nouveau diagramme</button></div><p class="sw-hint">Dessiné par Graphiques → Mes diagrammes, avec les données d’aujourd’hui, puis figé dans le site (les noms des personnes vivantes y sont retirés à l’export).</p>`);
                if (s.block === 'map') opts.push(`<label>Lieux de<select data-sw-ba="scope"><option value="person"${a.scope !== 'ancestors' ? ' selected' : ''}>la personne seule</option><option value="ancestors"${a.scope === 'ancestors' ? ' selected' : ''}>la personne et ses ancêtres</option></select></label>`);
                if (s.block === 'chart') opts.push(`<label>Chiffres<select data-sw-ba="chart"><option value="naissances"${a.chart !== 'prenoms' ? ' selected' : ''}>Naissances par décennie</option><option value="prenoms"${a.chart === 'prenoms' ? ' selected' : ''}>Prénoms les plus portés</option></select></label>`);
                if (s.block === 'photos') opts.push(`<label>Au plus<select data-sw-ba="max">${[6, 12, 24, 48].map(n => `<option${Number(a.max) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`);
                if (s.block === 'place') opts.push(`<label>Lieu<span class="sw-pick" data-i18n-off>${esc(a.place ? (s.name || '').replace(/^Gens de /, '') || `n° ${a.place}` : '—')} <button type="button" class="button small secondary" data-sw-act="block-place">Changer…</button></span></label>`);
                return U.panelSection({title: i18n('🌳 Bloc de la généalogie : {what}', {what: i18n(KIND_LABEL[s.block] || s.block)}), key: 'sw-block', open: true, body: `<div class="form-grid one-column sw-form">${opts.join('')}</div><p class="sw-hint">Rempli avec ta base, figé à l’export, sans personne vivante ni fiche confidentielle.</p>`});
            };
            const av = s.tag === 'video' ? ['video', i18n('Vidéo'), i18n('🎬 Changer la vidéo…')] : s.tag === 'audio' ? ['audio', i18n('Son'), i18n('🎧 Changer le son…')] : null;
            const content = this.cdgPanel(s) + (ext.siteAvance?.panelHtml?.(this, s) || '') + (av ? U.panelSection({title: av[1], key: 'sw-av', open: true, body: `<div class="form-grid one-column sw-form"><button type="button" class="button small secondary" data-sw-act="av-change" data-v="${av[0]}">${esc(av[2])}</button><p class="sw-hint">${esc(i18n('Le fichier part avec le site (dossier medias/) à l’export et à la publication.'))}</p></div>`})
                : s.tag === 'img' ? U.panelSection({title: 'Image', key: 'sw-img', open: true, body: `<div class="form-grid one-column sw-form"><button type="button" class="button small secondary" data-sw-act="image">🖼 Changer l’image…</button><label>${i18n('Texte de remplacement (pour qui ne voit pas l’image)')}<input type="text" data-sw-at="alt" value="${esc(s.alt)}" maxlength="200"></label></div>`})
                : s.tag === 'a' ? U.panelSection({title: 'Lien', key: 'sw-link', open: true, body: `<div class="form-grid one-column sw-form"><label>${i18n('Adresse')}<input type="text" data-sw-at="href" value="${esc(s.href)}" placeholder="page.html, https://…, mailto:…" maxlength="300"></label><div class="sw-chips">${this.site.pages.map(p => `<button type="button" class="sw-chip" data-sw-act="link" data-v="${esc(pageFile(p))}">📄 ${esc(p.name)}</button>`).join('')}</div></div>`}) : '');
            pane.innerHTML = `<div class="sw-this"><button type="button" class="sw-pane-x sw-pane-x-r" data-sw-toggle="panel" title="Cacher ce panneau (la languette sur le bord, ou ◨, le remet)" aria-label="Cacher le panneau Ceci est">⇥</button><small>${i18n('Ceci est')}</small><b data-i18n-off>${esc(s.name || (s.block ? i18n(KIND_LABEL[s.block]) : '') || s.tag)}</b><code>${esc(this.label(s))}</code>${s.text ? `<span class="sw-this-txt" data-i18n-off>« ${esc(s.text.slice(0, 70))}${s.text.length > 70 ? '…' : ''} »</span>` : ''}${this.htmlRefLine(s.tag)}</div>
                <div class="sw-acts"><button type="button" class="icon-button small" data-sw-act="up" title="Monter" aria-label="Monter">↑</button><button type="button" class="icon-button small" data-sw-act="down" title="Descendre" aria-label="Descendre">↓</button><button type="button" class="icon-button small" data-sw-act="dup" title="Dupliquer" aria-label="Dupliquer">⧉</button><button type="button" class="icon-button small" data-sw-act="code" title="Voir dans le code" aria-label="Voir dans le code">&lt;/&gt;</button><button type="button" class="icon-button small" data-sw-act="quickcss" title="🎨 Son CSS : les règles de ses classes et de son id, modifiables (⌘E)" aria-label="Son CSS">🎨</button><button type="button" class="icon-button small" data-sw-act="parent" title="Choisir l’élément qui le contient" aria-label="Choisir le parent">⤴</button><span class="spacer"></span><button type="button" class="icon-button small danger" data-sw-act="del" title="Supprimer l’élément" aria-label="Supprimer l’élément">🗑</button></div>
                ${U.panelSection({title: 'Ceci est… (nom, balise, classe, id)', key: 'sw-what', open: true, body: `<p class="sw-hint">Dis ce que c’est : « c’est mon en-tête, mon menu… »</p><div class="sw-chips">${ROLES.map(([tag, name], i) => `<button type="button" class="sw-chip${s.tag === tag && s.name === name ? ' is-active' : ''}" data-sw-role="${i}" title="${esc(i18n('{tag}, nommé « {name} »', {tag: `<${tag}>`, name}))}">${esc(i18n(name))}</button>`).join('')}</div>
                    <div class="form-grid one-column sw-form"><label>${i18n('Nom (pour toi)')}<input type="text" list="sw-names" data-sw-at="data-lc-name" value="${esc(s.name)}" maxlength="60" placeholder="En-tête, carte de la famille…"></label><datalist id="sw-names">${NAMES.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
                    <label>${i18n('Balise')}<select data-sw-tag>${[...new Set([s.tag, ...TAG_CHOICES])].filter(Boolean).map(t => `<option value="${esc(t)}"${t === s.tag ? ' selected' : ''}>&lt;${esc(t)}&gt;</option>`).join('')}</select></label>
                    <label>${i18n('Classe(s)')}<input type="text" data-sw-at="class" value="${esc(s.cls)}" maxlength="200" placeholder="carte-famille" spellcheck="false"></label>
                    <label>id<input type="text" data-sw-at="id" value="${esc(s.id)}" maxlength="60" placeholder="haut-de-page" spellcheck="false"></label></div>`})}
                ${blockOpts()}${content}${this.attrsSectionHtml(s, U)}
                ${this.targetHtml()}
                ${U.panelSection({title: 'Marges, espace intérieur et taille', key: 'sw-pos', open: false, body: this.boxHtml(cs) + range('padding', 'Espace intérieur, les 4 côtés d’un coup', 0, 120, px(cs.pt)) + range('max-width', 'Largeur au plus (0 = toute)', 0, 1600, px(st.get('max-width') || 0)) + range('border-radius', 'Arrondi', 0, 60, px(cs.radius))})}
                ${U.panelSection({title: 'Couleur', key: 'sw-color', open: false, body: `<div class="sw-colors">${color('color', 'Texte', cs.color)}${color('background-color', 'Fond', cs.bg)}</div><button type="button" class="button small secondary" data-sw-act="nobg">Sans fond</button>`})}
                ${U.panelSection({title: 'Texte', key: 'sw-text', open: false, body: `<div class="sw-fonts"><button type="button" class="button small secondary" data-sw-act="font">Aa · ${esc((st.get('font-family') || cs.font || '').split(',')[0].replace(/["']/g, '') || i18n('Police'))}</button></div>${range('font-size', 'Taille', 10, 96, px(cs.size), 17)}
                    <div class="segmented sw-align">${[['left', '⟸ Gauche'], ['center', '≡ Centré'], ['right', 'Droite ⟹']].map(([v, l]) => `<button type="button" data-sw-act="align" data-v="${v}" class="${(st.get('text-align') || cs.align) === v ? 'is-active' : ''}">${l}</button>`).join('')}</div>
                    <label class="ui-toggle"><input type="checkbox" data-sw-st="font-weight" value="bold"${/^(bold|700|800|900)$/.test(st.get('font-weight') || '') ? ' checked' : ''}><i></i>${i18n('Gras')}</label>`})}`;
            pane.querySelector('[data-sw-tag]')?.addEventListener('change', e => this.setTag(e.target.value));
            pane.querySelectorAll('input[type=range][data-sw-st="max-width"]').forEach(r => { r.dataset.zeroOff = '1'; });
            U.scan?.(pane);
        }
        /** le schéma margin / padding (comme les outils du navigateur) : 4 côtés chacun */
        boxHtml(cs) {
            const side = (prop, v, l) => `<input type="number" class="sw-box-n" min="${prop.startsWith('margin') ? -200 : 0}" max="400" step="1" value="${px(v)}" data-sw-st="${prop}" data-unit="px" title="${esc(i18n(l))} (px)" aria-label="${esc(i18n('{x} en px', {x: i18n(l)}))}">`;
            return `<div class="sw-box" aria-label="Marges et espace intérieur"><span class="sw-box-l">margin · ${i18n('marge')}</span>
                <div class="sw-box-t">${side('margin-top', cs.mt, 'Marge en haut')}</div><div class="sw-box-r">${side('margin-right', cs.mr, 'Marge à droite')}</div><div class="sw-box-b">${side('margin-bottom', cs.mb, 'Marge en bas')}</div><div class="sw-box-lf">${side('margin-left', cs.ml, 'Marge à gauche')}</div>
                <div class="sw-box-in"><span class="sw-box-l">padding · ${i18n('espace intérieur')}</span><div class="sw-box-t">${side('padding-top', cs.pt, 'Espace intérieur en haut')}</div><div class="sw-box-r">${side('padding-right', cs.pr, 'Espace intérieur à droite')}</div><div class="sw-box-b">${side('padding-bottom', cs.pb, 'Espace intérieur en bas')}</div><div class="sw-box-lf">${side('padding-left', cs.pl, 'Espace intérieur à gauche')}</div><div class="sw-box-c">${i18n('élément')}</div></div></div>
                <div class="sw-row"><button type="button" class="button small secondary" data-sw-act="center" title="margin-left et margin-right : auto">↔ Centrer (marges auto)</button><button type="button" class="button small secondary" data-sw-act="nospace" title="Retirer margin et padding posés ici">↺ Marges de départ</button></div>
                <p class="sw-hint">Alt + flèches dans une case : ±10 px. Les valeurs vont là où dit « Appliquer à » (élément, classe, écran).</p>`;
        }
        /** « Appliquer à » : cet élément ou tous ceux de sa classe ; normal ou survol ; tous les écrans, tablette ou téléphone */
        targetHtml() {
            const s = this.sel, classes = s.cls.split(/\s+/).filter(c => /^[A-Za-z_-][\w-]*$/.test(c)), to = this.styleTo || 'el', st = this.styleState || '', sc = this.styleScreen || 'all';
            const t = to.startsWith('class:') ? `.${to.slice(6)}${st}` : (st || sc !== 'all' ? `#${s.id || '…'}${st}` : i18n('style="…" de l’élément'));
            const q = sc === 'all' ? '' : this.bps().find(b => b.id === sc)?.query || '', media = q ? ' ' + i18n('dans @media {q}', {q}) : '';
            return `<div class="sw-target"><label>${i18n('Appliquer à')}<select data-sw-to>${classes.map(c => `<option value="class:${esc(c)}"${to === `class:${c}` ? ' selected' : ''}>${i18n('Tous les éléments {cls}', {cls: '.' + esc(c)})}</option>`).join('')}<option value="el"${to === 'el' ? ' selected' : ''}>Cet élément seulement</option></select></label>
                <div class="segmented sw-seg" role="tablist" aria-label="État">${[['', 'Normal'], [':hover', 'Au survol']].map(([v, l]) => `<button type="button" data-sw-state="${v}" class="${st === v ? 'is-active' : ''}">${l}</button>`).join('')}</div>
                <div class="segmented sw-seg" role="tablist" aria-label="Écran">${[['all', '🖥 Partout', 'Tous les écrans'], ...this.bps().slice(1).map(b => [b.id, `${b.icon} ${i18n(b.name)}`, `@media ${b.query || '…'}`])].map(([v, l, ti]) => `<button type="button" data-sw-screen="${esc(v)}" class="${sc === v ? 'is-active' : ''}" title="${esc(ti)}">${esc(l)}</button>`).join('')}</div>
                <small class="sw-hint">${i18n('Écrit dans : {where}', {where: `<code>${esc(t)}</code>${esc(media)}${t.startsWith('style') ? '' : ' — ' + i18n('CSS du site')}`})}</small></div>`;
        }
        /** 📈 le bloc « Diagramme en code » choisi : sa partie du panneau « Ceci est » */
        cdgPanel(s) {
            if (!/(^|\s)lc-code-diagramme(\s|$)/.test(s.cls || '') || !ext.siteDiagram) return '';
            return UI().panelSection({title: i18n('📈 Diagramme en code'), key: 'sw-cdg', open: true, body: `<div class="form-grid one-column sw-form"><button type="button" class="button small secondary" data-sw-act="cdg-edit">${esc(i18n('✎ Modifier le diagramme'))}</button><button type="button" class="button small secondary" data-sw-act="cdg-layout">${esc(ext.siteDiagram.layoutLabel())}</button><p class="sw-hint">${esc(i18n('Écrit en texte, figé en image dans la page : le visiteur n’a rien à charger.'))}</p></div>`});
        }
        async cdgAction(act) {
            const D = ext.siteDiagram, s = this.sel; if (!D || !s?.path) return;
            const el = K().elByPath(K().parse(this.page().html), s.path); if (!el?.matches?.('.lc-code-diagramme')) return;
            const cur = D.read(el);
            if (act === 'cdg-layout') { const svg = el.querySelector('svg'); if (!svg) return; return D.toLayout(cur.caption || i18n('Diagramme en code'), new XMLSerializer().serializeToString(svg), cur.caption); }
            if (this.isPhp() || this.isMd()) return this.phpOnlyCode();
            const path = s.path, r = await D.open(cur); if (!r) return;
            // le bloc retrouvé par son chemin d'avant la fenêtre (pendant qu'elle était ouverte, l'aperçu a pu choisir le dessin à l'intérieur)
            const ok = this.mutate(doc => { const at = K().elByPath(doc, path)?.closest?.('.lc-code-diagramme'); if (!at) return false; at.insertAdjacentHTML('afterend', D.figureHtml(r)); at.remove(); return true; });
            if (ok === false) return;
            this.hist.commit(); this.post({type: 'select', path, report: true});
        }
        async panelAction(act, b) {
            const s = this.sel; if (!s) return;
            if (act === 'cdg-edit' || act === 'cdg-layout') return this.cdgAction(act);
            if (act.startsWith('avA-')) return ext.siteAvance?.panelAction?.(this, act, b); // ✨ grille, blocs avancés
            if (act === 'up') return this.move(-1); if (act === 'down') return this.move(1); if (act === 'dup') return this.duplicate(); if (act === 'del') return this.remove();
            if (act === 'code') return this.revealInCode(true);
            if (act === 'cadre') return this.cadreEdit(b);
            if (act === 'quickcss') return this.openQuick(this.selSels());
            if (act === 'parent') { if (s.path.length > 1) this.post({type: 'select', path: s.path.slice(0, -1), report: true}); return; }
            if (act === 'center') { this.applyDecl('margin-left', 'auto', false); this.applyDecl('margin-right', 'auto'); return this.hist.commit(); }
            if (act === 'nospace') { ['margin', 'padding'].forEach(k2 => ['', '-top', '-right', '-bottom', '-left'].forEach(sd => this.applyDecl(k2 + sd, '', false))); this.hist.commit(); return setTimeout(() => this.post({type: 'info'}), 80); }
            if (act === 'attr-del') { const a = b.dataset.v; this.mutate((doc, el) => { if (!el) return false; el.removeAttribute(a); }); this.post({type: 'info'}); return this.hist.commit(); }
            if (act === 'nobg') { this.applyDecl('background-color', '', false); this.applyDecl('background', ''); return this.hist.commit(); }
            if (act === 'align') { this.applyDecl('text-align', b.dataset.v); return this.paintPanel(); }
            if (act === 'link') return this.setAttr('href', b.dataset.v);
            if (act === 'font') { const f = await UI()?.openFontPicker?.({value: (s.cs?.font || '').split(',')[0].replace(/["']/g, ''), sample: s.text?.slice(0, 30) || 'Mon site'}); if (!f) return; this.applyDecl('font-family', `'${String(f).replace(/[^\p{L}\p{N} \-.]/gu, '')}', sans-serif`); return this.post({type: 'info'}); }
            if (act === 'av-change') { const m = await K().pickMedia(b.dataset.v === 'audio' ? 'audio' : 'video', b.dataset.v === 'audio' ? i18n('Un autre son') : i18n('Une autre vidéo')); if (!m) return; const src = K().mediaSrc(m);
                this.mutate((doc, el) => { if (!el) return false; el.setAttribute('src', src); el.querySelectorAll('a[href], source[src]').forEach(x => x.setAttribute(x.tagName === 'A' ? 'href' : 'src', src)); if (m.title) el.setAttribute('title', m.title); const cap = el.parentElement?.querySelector(':scope > figcaption'); if (cap && m.title) cap.textContent = m.title; });
                this.post({type: 'info'}); return this.hist.commit(); }
            if (act === 'image') { const l = await K().pickImages(false, 'Une autre image'); if (!l?.[0]) return; this.setAttr('src', K().mediaSrc(l[0])); if (!s.alt) this.setAttr('alt', l[0].title || ''); return; }
            if (act === 'block-person') { const p = await K().pickPerson('Quelle personne ?'); if (!p) return; this.setBlockAttr('person', String(p.id)); const w = {tree: 'Arbre', person: 'Fiche', timeline: 'Frise', map: 'Carte', photos: 'Photos'}[s.block]; if (w && p.name) this.setAttr('data-lc-name', `${w} ${deNom(p.name)}`); return; }
            if (act === 'dg-pick' || act === 'dg-new') {
                let d = null;
                if (act === 'dg-pick') { const it = await (window.LCNDA_PICKER || A()).openPicker?.({kind: 'diagram', title: 'Quel diagramme ?'}); d = it ? {id: Number(it.id), name: String(it.title || 'Diagramme')} : null; }
                else if (ext.openDiagramEditor) d = await new Promise(res => { let id = 0; ext.openDiagramEditor(null, {onSave: x => { id = Number(x) || id; }, onClose: () => res(id ? {id, name: 'Mon diagramme'} : null)}); });
                if (!d) return; this.setBlockAttr('diagram', String(d.id)); this.setAttr('data-lc-name', `Diagramme ${d.name}`); return;
            }
            if (act === 'dg-edit') { const id = Number(s.battrs?.diagram) || 0; if (!id || !ext.openDiagramEditor) return; ext.openDiagramEditor(id, {onSave: () => { delete this.site.frozen[`diagram:${id}`]; delete this.site.frozen[`course:${id}`]; this.freezeDiagram(id, true); }}); return; }
            if (act === 'block-place') { const p = await K().pickPlace('Quel lieu ?'); if (!p) return; this.setBlockAttr('place', String(p.id)); if (p.name) this.setAttr('data-lc-name', `Gens ${deNom(p.name)}`); }
        }
        setAttrStyle(style) {
            this.mutate((doc, el) => { if (!el) return false; if (style) el.setAttribute('style', style); else el.removeAttribute('style'); }, {push: false});
            this.sel.style = style; this.post({type: 'attr', path: this.sel.path, name: 'style', value: style || null}); this.hist.commit();
        }

        /* ── le code ── */
        codeValue() { const f = this.fileOf(this.codeTab); return f ? f.content : this.codeTab === 'css' ? this.site.css : this.codeTab === 'js' ? this.site.js : this.isMd() ? this.page().md : this.page().html; }
        fileOf(key) { return String(key || '').startsWith('f:') ? this.site.files.find(f => f.id === key.slice(2)) || null : null; }
        /* ── 🗂 les fichiers : en onglets (comme Phoenix Code) ou en trois boutons HTML / CSS / JS (au choix : ⇆, ou menu Affichage) ── */
        get ftStyle() { return pref('ftStyle', 'tabs') === 'simple' ? 'simple' : 'tabs'; }
        setFtStyle(v) { setPref('ftStyle', v); this.paintTabs(); }
        tabKey() { return this.codeTab === 'html' ? `p:${this.page().id}` : this.codeTab; }
        tabInfo(key) {
            if (key === 'css') return {name: 'style.css', kind: 'css', title: 'style.css · la feuille de styles de tout le site'};
            if (key === 'js') return {name: 'script.js', kind: 'js', title: 'script.js · le script de tout le site'};
            if (String(key).startsWith('p:')) { const p = this.site.pages.find(x => x.id === key.slice(2)); return p ? (this.isMd(p) ? {name: `${p.slug}.md`, kind: 'md', title: `${p.slug}.md → ${pageFile(p)} · page « ${p.name} » (Markdown)`, page: p} : {name: pageFile(p), kind: p.ext === 'php' ? 'php' : 'html', title: `${pageFile(p)} · page « ${p.name} »`, page: p}) : null; }
            const f = this.fileOf(key); return f ? {name: f.path.split('/').pop(), kind: f.kind, title: `${f.path}${(f.kind === 'css' || f.kind === 'js') ? ` · ${f.pages.length ? `sur ${plural(f.pages.length, 'page')}` : 'sur toutes les pages'}` : ''}`, file: f} : null;
        }
        paintTabs() {
            const box = this.$('[data-sw-ftabs]'); if (!box) return;
            if (!this.tabs) this.tabs = [`p:${this.page().id}`, 'css', 'js'];
            const cur = this.tabKey(); this.tabs = this.tabs.filter(k => this.tabInfo(k)); if (!this.tabs.includes(cur)) this.tabs.splice(this.tabs.indexOf(this.lastTab) + 1, 0, cur); this.lastTab = cur;
            const ico = t => `<span class="sw-fico k-${t.kind}" aria-hidden="true">${esc(FILE_KINDS[t.kind].ico)}</span>`;
            const st = this.$('[data-sw-ftstyle]'); if (st) st.title = this.ftStyle === 'tabs' ? 'Passer aux trois boutons HTML / CSS / JS' : 'Passer aux onglets de fichiers (comme Phoenix Code)';
            box.classList.toggle('is-simple', this.ftStyle !== 'tabs');
            if (this.ftStyle !== 'tabs') { // les trois boutons d'avant ; un fichier en plus ouvert : un quatrième bouton, le sien
                const f = this.fileOf(cur), pt = this.tabInfo(`p:${this.page().id}`);
                box.innerHTML = `<div class="segmented sw-codetabs">${[['html', this.isPhp() ? 'PHP de la page' : 'HTML de la page', pt.title], ['css', 'CSS du site', 'style.css'], ['js', 'JS du site', 'script.js']].map(([k, l, ti]) => `<button type="button" data-sw-tab="${k}" class="${this.codeTab === k ? 'is-active' : ''}" title="${esc(ti)}">${esc(l)}</button>`).join('')}${f ? `<button type="button" data-sw-tab="${esc(cur)}" class="is-active" title="${esc(f.path)}">${ico(this.tabInfo(cur))} ${esc(this.tabInfo(cur).name)}</button>` : ''}</div>`;
                return;
            }
            box.innerHTML = this.tabs.map(k => { const t = this.tabInfo(k), on = k === cur;
                return `<div class="sw-ftab${on ? ' is-active' : ''}" data-sw-ftab="${esc(k)}" data-sw-tab="${esc(k === `p:${this.page().id}` ? 'html' : k)}" role="tab" aria-selected="${on}" title="${esc(t.title)} — double-clic : renommer · clic droit : plus">${ico(t)}<span class="sw-fname">${esc(t.name)}</span>${this.tabs.length > 1 ? `<button type="button" class="sw-fx" data-sw-fclose="${esc(k)}" title="Fermer l’onglet (le fichier reste dans le site)" aria-label="Fermer ${esc(t.name)}">×</button>` : ''}</div>`; }).join('');
            box.querySelector('.is-active')?.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
        }
        openTab(key) {
            if (!this.tabInfo(key)) return;
            if (this.fileOf(key)?.kind === 'image') return this.imageDialog(this.fileOf(key));
            if (!this.tabs.includes(key)) { const i = this.tabs.indexOf(this.tabKey()); this.tabs.splice(i + 1, 0, key); }
            if (this.view === 'visual') this.setView('split');
            if (key.startsWith('p:')) { const i = this.site.pages.findIndex(p => p.id === key.slice(2)); if (i !== this.pageIdx) this.goPage(i); return this.setCodeTab('html'); }
            this.setCodeTab(key);
        }
        closeTab(key) {
            if (this.tabs.length < 2) return; const i = this.tabs.indexOf(key); if (i < 0) return;
            const wasCur = key === this.tabKey(); this.tabs.splice(i, 1);
            if (wasCur) return this.openTab(this.tabs[Math.max(0, i - 1)]);
            this.paintTabs();
        }
        /** 🗂 Mes sites : passer à un autre site (on demande avant de perdre des changements), en créer un, ouvrir un dossier */
        async sitesMenu(anchor) {
            let list = []; try { list = (await api('websites')).items || []; } catch (e) { return toast(e.message, 'error'); }
            const swap = async run => { if (this.dirty) { const ok = await A().confirmBox('Enregistrer ce site avant d’en ouvrir un autre ?', {title: 'Changer de site', okLabel: '💾 Enregistrer et changer', cancelLabel: 'Annuler'}); if (!ok) return; await this.save(); if (this.dirty) return; } this.dirty = false; await this.close(); if (this.closed) run(); };
            UI().menuAt(anchor, [...list.slice(0, 30).map(x => ({icon: '🌐', label: x.name || 'Mon site', help: [x.info?.pages ? plural(x.info.pages, 'page') : '', x.updated_at ? (window.LCNDA_UI?.whenText?.(x.updated_at, {label: 'Modifié'}) || i18n('modifié le {date}', {date: window.LCNDA_I18N.jourIci(x.updated_at).split('-').reverse().join('/')})) : ''].filter(Boolean).join(' · '), checked: Number(x.id) === this.id, disabled: Number(x.id) === this.id, run: () => swap(() => openSite({...this.ctx, id: x.id}))})),
                ...(list.length ? ['-'] : []), {icon: '＋', label: 'Nouveau site…', run: () => swap(() => chooseTemplate(this.ctx))}, {icon: '📂', label: 'Ouvrir un dossier…', help: 'un site déjà fait : pages, CSS, JS, PHP, images', run: () => swap(() => importFolder(this.ctx))}, {icon: '⤒', label: 'Importer un site (.zip)…', help: 'le même, rangé dans un fichier .zip', run: () => swap(() => importZip(this.ctx))}], {title: `Mes sites (${list.length})`});
        }
        /** 🖼 une image du site : on la voit, son chemin à copier, la remplacer */
        imageDialog(f) {
            const kb = Math.round(f.content.length * 0.75 / 1024);
            ext.openDialog({eyebrow: 'MON SITE WEB', title: `🖼 ${f.path}`, submitLabel: 'Fermer',
                body: `<div class="sw-imgview"><img src="${esc(f.content)}" alt=""></div><p class="sw-hint">${i18n('{kb} Ko · dans une page : {html} · dans le CSS : {css}', {kb, html: `<code>&lt;img src="${esc(f.path)}" alt=""&gt;</code>`, css: `<code>url(../${esc(f.path)}) ${i18n('depuis css/')}</code>`})}</p>
                    <div class="sw-row"><button type="button" class="button small secondary" data-img-copy>⧉ Copier le chemin</button><button type="button" class="button small secondary" data-img-swap>↻ Remplacer l’image…</button></div>`,
                onOpen: d => d.addEventListener('click', async e => {
                    if (e.target.closest('[data-img-copy]')) { try { await navigator.clipboard.writeText(f.path); toast('Chemin copié.'); } catch (_) { toast(f.path); } }
                    if (e.target.closest('[data-img-swap]')) { const [file] = await pickFiles('image/*'); if (!file) return; const url = await readData(file).catch(err => { toast(err.message, 'error'); return ''; }); if (!url) return; f.content = url; this.changed(true); this.pushCss(); this.pushHtml(); d.querySelector('.sw-imgview img').src = url; }
                }), onSubmit: () => {}});
        }
        /** ＋ : un nouveau fichier ; il s'ouvre, son nom prêt à être changé */
        newFileMenu(btn, dir = null) {
            const mk = (path, content) => { if (dir !== null) path = `${dir ? dir + '/' : ''}${path.split('/').pop()}`; path = this.freePath(path); this.emptyFolders?.delete(dir); const f = {id: `f${newId().slice(1)}`, path, kind: kindOfExt(extOf(path)), content, pages: []}; this.site.files.push(f); this.changed(true); this.openTab(`f:${f.id}`); this.paintLeft(); setTimeout(() => this.renameTab(`f:${f.id}`), 30); };
            UI().menuAt(btn, [
                {icon: '‹›', label: 'Page HTML', help: 'une page de plus, dans le menu', run: () => this.addPage({ext: 'html', quick: true})},
                {icon: 'php', label: 'Page PHP', help: 'une page .php : elle inclut un en-tête commun', run: () => this.addPage({ext: 'php', quick: true})},
                '-',
                {icon: '#', label: 'Feuille de styles (.css)', help: 'liée après style.css', run: () => mk('css/nouveau.css', '/* styles en plus */\n')},
                {icon: 'JS', label: 'Script (.js)', help: 'lié après script.js', run: () => mk('js/nouveau.js', '// script en plus\n')},
                {icon: 'php', label: 'Morceau PHP à inclure (en-tête, pied…)', help: 'pour l’appeler dans une page PHP : include', run: () => mk('includes/entete.php', this.headerSnippet())},
                {icon: '{}', label: 'Données (.json)', run: () => mk('data/donnees.json', '{\n  \n}\n')},
                {icon: '¶', label: 'Texte (.txt, robots.txt…)', run: () => mk('notes.txt', '')},
                {icon: '🖼', label: 'Image (png, jpg, svg…)', help: 'gardée dans le site, à mettre dans une page : <img src="img/…">', run: async () => { const list = await pickFiles('image/*', true); for (const file of list) { const url = await readData(file).catch(err => { toast(err.message, 'error'); return ''; }); if (!url) continue; const path = this.freePath(`${dir !== null ? (dir ? dir + '/' : '') : 'img/'}${(cleanPath(file.name) || 'image.png').split('/').pop()}`); this.site.files.push({id: `f${newId().slice(1)}`, path, kind: 'image', content: url, pages: []}); } if (list.length) { this.changed(true); this.paintLeft(); this.paintTabs(); toast(`${plural(list.length, 'image')} dans le site (dossier img/).`, 'success'); } }},
                {icon: 'M↓', label: 'Page en Markdown', help: 'écrite simplement (# titre, **gras**, - liste) ; elle devient une page HTML', run: () => this.addPage({md: true})},
                '-', {icon: '📂', label: 'Ouvrir un dossier (un site déjà fait)…', run: () => importFolder()}, {icon: '⤒', label: 'Importer un site (.zip)…', run: () => importZip()},
            ], {title: 'Nouveau fichier'});
        }
        headerSnippet() { const h = K().parse(this.page().html).body.querySelector(':scope > header'); return `${h ? h.outerHTML : '<header class="site-entete">\n  <div class="conteneur"><a class="site-nom" href="index.php">Mon site</a></div>\n</header>'}\n`; }
        freePath(path, selfId = '') {
            path = cleanPath(path) || 'fichier.txt'; const taken = q => q === 'style.css' || q === 'script.js' || this.site.pages.some(p => pageFile(p) === q) || this.site.files.some(f => f.id !== selfId && f.path === q);
            if (!taken(path)) return path; const e = extOf(path), base = e ? path.slice(0, -e.length - 1) : path; let k = 2; while (taken(`${base}-${k}${e ? '.' + e : ''}`)) k++; return `${base}-${k}${e ? '.' + e : ''}`;
        }
        allFilesMenu(btn) {
            const keys = [...this.site.pages.map(p => `p:${p.id}`), 'css', 'js', ...this.site.files.slice().sort((a, b) => a.path.localeCompare(b.path)).map(f => `f:${f.id}`)];
            UI().menuAt(btn, [...keys.map(k => { const t = this.tabInfo(k); return {icon: FILE_KINDS[t.kind].ico, label: t.file ? t.file.path : t.name, help: t.page ? i18n('page « {name} »', {name: t.page.name}) : '', run: () => this.openTab(k)}; }), '-', {icon: '＋', label: 'Nouveau fichier…', run: () => this.newFileMenu(btn)}], {title: i18n('Fichiers du site ({n})', {n: keys.length})});
        }
        /** double-clic sur un onglet : son nom devient un champ ; l'extension change le format (cours.html → cours.php) */
        renameTab(key) {
            const t = this.tabInfo(key); if (!t) return;
            if (key === 'css' || key === 'js') return toast(i18n('{name} garde son nom : c’est le fichier principal du site.', {name: t.name}));
            if (this.ftStyle !== 'tabs') return this.renameAsk(key);
            const el = this.$(`[data-sw-ftab="${CSS.escape(key)}"] .sw-fname`); if (!el) return this.renameAsk(key);
            const inp = document.createElement('input'); inp.className = 'sw-fren'; inp.value = t.file ? t.file.path : t.name; inp.spellcheck = false; inp.setAttribute('aria-label', 'Nom du fichier');
            el.replaceWith(inp); inp.focus(); const dot = inp.value.lastIndexOf('.'), sl = inp.value.lastIndexOf('/') + 1; inp.setSelectionRange(sl, dot > sl ? dot : inp.value.length);
            let done = false; const end = ok => { if (done) return; done = true; if (ok) this.renameFile(key, inp.value); else this.paintTabs(); };
            inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } });
            inp.addEventListener('blur', () => end(true));
        }
        async renameAsk(key) { const t = this.tabInfo(key); const v = await A().askText({title: '✎ Renommer le fichier', message: 'Son nom, avec son extension (.html, .php, .css…) :', value: t.file ? t.file.path : t.name, okLabel: 'Renommer'}); if (v?.trim()) this.renameFile(key, v); }
        renameFile(key, raw) {
            const t = this.tabInfo(key); if (!t) return;
            if (t.page) {
                const p = t.page, i = this.site.pages.indexOf(p), name = cleanPath(raw).split('/').pop(), e = extOf(name) || p.ext, base = name.replace(/\.[a-z0-9]+$/, '');
                if (!['html', 'htm', 'php'].includes(e)) { toast('Une page finit par .html ou .php. Pour un autre fichier : ＋ Nouveau fichier.', 'error'); return this.paintTabs(); }
                if (!i && slugOf(base) !== 'index') toast('La page d’accueil s’appelle toujours index : seul son format change.');
                if (i && /^Page \d+$/.test(p.name) && base) { const nm = base.replace(/[-_]+/g, ' ').trim(); p.name = nm.charAt(0).toUpperCase() + nm.slice(1); this.pushHtml(); } // une page toute neuve prend le nom de son fichier
                return this.setPageFile(p, i ? this.uniqueSlug(slugOf(base), i) : 'index', e === 'php' ? 'php' : 'html');
            }
            const f = t.file, path = this.freePath(raw, f.id); if (path === f.path) return this.paintTabs();
            const old = f.path; f.path = path; f.kind = kindOfExt(extOf(path)); this.relinkPath(old, path);
            this.changed(true); this.setCodeTab(this.codeTab, true); this.paintLeft(); this.pushCss(); this.pushHtml();
        }
        /** une page change de nom de fichier ou de format (HTML ↔ PHP) : les liens des autres pages suivent */
        setPageFile(p, slug, ext) {
            const before = pageFile(p), oldSlug = p.slug, oldExt = p.ext; if (slug === oldSlug && ext === oldExt) return this.paintTabs();
            if (oldExt === 'php' && ext === 'html' && /<\?(php|=)/i.test(p.html)) toast('Attention : cette page contient du PHP (<?php … ?>). En .html, il ne sera pas exécuté.', 'error');
            p.slug = slug; p.ext = ext; this.relink(oldSlug, slug, oldExt, ext);
            this.changed(true); this.paintPages(); if (p === this.page()) this.setCodeTab('html', true); else this.paintTabs(); this.reload();
            toast(`${before} → ${pageFile(p)}${ext === 'php' && oldExt !== 'php' ? ' · ' + i18n('tu peux y écrire du PHP, par exemple {code}', {code: "<?php include 'includes/entete.php'; ?>"}) : ''}`, 'success');
        }
        relinkPath(from, to) {
            if (!from || from === to) return; const q = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`((?:href|src)\\s*=\\s*["']|(?:include|require)(?:_once)?\\s*\\(?\\s*["'])${q}(?=["'?#])`, 'gi');
            this.site.pages.forEach(pg => { pg.html = pg.html.replace(re, `$1${to}`); }); this.site.files.forEach(f => { if (f.kind === 'php' || f.kind === 'html') f.content = f.content.replace(re, `$1${to}`); });
            if (this.code) this.code.value = this.codeValue();
        }
        tabMenu(key, at) {
            const t = this.tabInfo(key); if (!t) return; const items = [];
            if (key !== 'css' && key !== 'js') items.push({icon: '✎', label: 'Renommer', help: 'double-clic sur l’onglet', run: () => { this.openTab(key); setTimeout(() => this.renameTab(key), 30); }});
            if (t.page) items.push(t.page.ext === 'php' ? {icon: '‹›', label: 'Passer en HTML (.html)', run: () => this.setPageFile(t.page, t.page.slug, 'html')} : {icon: 'php', label: 'Passer en PHP (.php)', help: 'pour inclure un en-tête commun…', run: () => this.setPageFile(t.page, t.page.slug, 'php')});
            if (t.file) {
                items.push({icon: '📁', label: 'Déplacer vers…', help: i18n('aujourd’hui : {where}', {where: t.file.path.includes('/') ? t.file.path.slice(0, t.file.path.lastIndexOf('/')) + '/' : i18n('la racine')}), run: () => UI().menuAt(at, [{icon: '⌂', label: 'La racine du site', run: () => this.moveFile(key, '')}, ...this.folders().map(d => ({icon: '📁', label: `${d}/`, disabled: t.file.path.startsWith(d + '/') && !t.file.path.slice(d.length + 1).includes('/'), run: () => this.moveFile(key, d)})), '-', {icon: '＋', label: 'Nouveau dossier…', run: async () => { await this.newFolder(); const d = [...(this.emptyFolders || [])].pop(); if (d) this.moveFile(key, d); }}], {title: i18n('Déplacer {name}', {name: t.name})})}, '-');
                Object.keys(FILE_KINDS).filter(k2 => k2 !== t.file.kind && k2 !== 'md').forEach(k2 => items.push({icon: FILE_KINDS[k2].ico, label: `Changer en .${k2}`, run: () => this.renameFile(key, t.file.path.replace(/(\.[a-z0-9]+)?$/, `.${k2}`))}));
                if (t.file.kind === 'css' || t.file.kind === 'js') items.push('-', {icon: '📄', label: 'Pages où il est lié…', help: t.file.pages.length ? plural(t.file.pages.length, 'page') : 'toutes les pages', run: () => this.filePagesDialog(t.file)});
                items.push({icon: '⧉', label: 'Dupliquer', run: () => { const c = {...t.file, id: `f${newId().slice(1)}`, path: this.freePath(t.file.path), pages: [...t.file.pages]}; this.site.files.push(c); this.changed(true); this.openTab(`f:${c.id}`); this.paintLeft(); }});
            }
            if (t.page) items.push({icon: '⧉', label: 'Dupliquer la page', run: () => this.pageAction('dup', this.site.pages.indexOf(t.page))});
            items.push('-', {icon: '×', label: 'Fermer l’onglet', disabled: this.tabs.length < 2 || this.ftStyle !== 'tabs', run: () => this.closeTab(key)});
            if (t.file) items.push({icon: '🗑', label: 'Supprimer le fichier', danger: true, run: () => { if (this.tabs.includes(key)) this.closeTab(key); if (this.codeTab === key) this.setCodeTab('html', true); this.site.files = this.site.files.filter(f => f !== t.file); this.changed(true); this.paintTabs(); this.paintLeft(); this.pushCss(); this.undoable(i18n('{x} supprimé', {x: t.file.path})); }});
            if (t.page && this.site.pages.indexOf(t.page) > 0) items.push({icon: '🗑', label: 'Supprimer la page', danger: true, run: () => this.pageAction('del', this.site.pages.indexOf(t.page))});
            UI().menuAt(at, items, {title: t.file ? t.file.path : t.name});
        }
        filePagesDialog(f) {
            ext.openDialog({eyebrow: 'MON SITE WEB', title: `📄 ${f.path} : sur quelles pages ?`, submitLabel: 'Enregistrer',
                body: `<p class="sw-hint">Rien de coché : sur toutes les pages. Il est lié après ${f.kind === 'css' ? 'style.css' : 'script.js'}.</p><div class="sw-checks">${this.site.pages.map(p => `<label class="ui-toggle"><input type="checkbox" value="${esc(p.slug)}"${f.pages.includes(p.slug) ? ' checked' : ''}><i></i>${esc(p.name)} <small>${esc(pageFile(p))}</small></label>`).join('')}</div>`,
                onSubmit: form => { f.pages = [...form.querySelectorAll('input:checked')].map(x => x.value); this.changed(true); this.paintTabs(); this.pushCss(); if (this.mode === 'play') this.reload(); }});
        }
        /** les fichiers css / js liés à cette page (après style.css / script.js) */
        filesFor(kind, p = this.page()) { return this.site.files.filter(f => f.kind === kind && (!f.pages.length || f.pages.includes(p.slug))); }
        /** une page PHP dans l'aperçu : les include de fichiers du site sont remplacés par leur contenu, le reste du PHP est retiré
         *  (le vrai PHP tourne dans le site exporté, chez l'hébergeur) */
        pageSrc(p = this.page()) {
            if (p.ext !== 'php') return p.html;
            if (p === this.page()) { this.phpFetch(); const o = this.phpOut; if (o && o.slug === p.slug && typeof o.html === 'string') return o.html; }
            const inc = (text, depth) => text.replace(/<\?php\s+(?:include|require)(?:_once)?\s*\(?\s*["']([^"']+)["']\s*\)?\s*;?\s*\?>/gi, (m, path) => { const f = this.site.files.find(x => x.path === cleanPath(path)); return f && depth < 6 ? inc(f.content, depth + 1) : `<!-- ${esc(path)} : fichier introuvable -->`; });
            return inc(p.html, 0).replace(/<\?(?:php|=)[\s\S]*?(?:\?>|$)/gi, '');
        }
        /** 🐘 le vrai PHP de la page, exécuté à part sur l'ordinateur (lib/website_php.php) ; une demande à la fois, après une pause */
        phpKey() { const p = this.page(); return `${p.slug}|${this.site.pages.length}|${JSON.stringify([this.site.pages.map(x => [x.slug, x.ext, x.html]), this.site.files, this.site.css.length, this.site.theme])}`; }
        phpFetch() {
            if (!this.isPhp() || this.phpOff) return; const key = this.phpKey(); if (key === this.phpWant) return; this.phpWant = key;
            clearTimeout(this.phpT); this.phpT = setTimeout(async () => {
                const slug = this.page().slug;
                try {
                    const r = await post('website_php_run', {site: JSON.stringify(this.site), page: slug});
                    if (this.phpWant !== key) return;
                    const body = new DOMParser().parseFromString(String(r.html || ''), 'text/html').body;
                    this.phpOut = {slug, html: body ? body.innerHTML : '', errors: Array.isArray(r.errors) ? r.errors : []};
                    this.phpNote(this.phpOut.errors.length ? `⚠️ PHP : ${this.phpOut.errors.slice(0, 2).join(' · ')}` : `🐘 ${i18n('PHP exécuté ({ms} ms)', {ms: Math.round(Number(r.ms) || 0)})}`);
                    this.reload();
                } catch (e) { this.phpOff = /ordinateur|localhost/i.test(e.message); this.phpOut = null; this.phpNote(`🐘 ${e.message}${this.phpOff ? ' ' + i18n('L’aperçu remplace seulement les include.') : ''}`); }
            }, 450);
        }
        phpNote(t) { this.phpMsg = t; const h = this.$('[data-sw-codehelp]'); if (h && this.codeTab === 'html' && this.isPhp()) h.textContent = t; }
        /** 🧭 ↗ ouvrir le site dans un navigateur précis (application de bureau) : un aperçu en direct, qui suit les changements */
        async openIn(id) {
            try {
                const r = await post('website_live_put', {site: JSON.stringify(this.site), page: this.page().slug, token: this.liveToken || ''});
                this.liveToken = r.token;
                const ok = await window.lcnda?.openInBrowser?.(id, r.url); if (ok === false) throw new Error('Ce navigateur n’a pas pu s’ouvrir.');
                toast('Ouvert dans le navigateur : la page suit tes changements toute seule.', 'success');
            } catch (e) { toast(e.message, 'error'); }
        }
        livePush() { if (!this.liveToken) return; clearTimeout(this.liveT); this.liveT = setTimeout(() => post('website_live_put', {site: JSON.stringify(this.site), page: this.page().slug, token: this.liveToken}).catch(() => {}), 800); }
        isPhp() { return this.page().ext === 'php'; }
        phpOnlyCode() { if (Date.now() - (this.phpToast || 0) > 6000) { this.phpToast = Date.now(); toast(this.isMd() ? i18n('Page Markdown : elle s’écrit dans le code (</>), l’aperçu montre la page. Les styles (CSS) se règlent toujours ici.') : 'Page PHP : elle se change dans le code (</>), l’aperçu montre le résultat. Les styles (CSS) se règlent toujours ici.'); } }
        /** 📝 la page ouverte est écrite en Markdown (p.md) : son HTML est fabriqué à chaque changement */
        isMd(p = this.page()) { return typeof p?.md === 'string'; }
        mdRender(p, md) {
            const inner = CODE().mdToHtml(md), re = /(<main class="section lc-md"[^>]*><div class="conteneur">)[\s\S]*?(<\/div><\/main>)/;
            return re.test(p.html) ? p.html.replace(re, (m, a, b) => `${a}\n${inner}\n${b}`) : `${p.html.replace(/\s*$/, '')}\n\n<main class="section lc-md" data-lc-name="${esc(i18n('Texte en Markdown'))}"><div class="conteneur">\n${inner}\n</div></main>\n`;
        }
        setMd(p, v) { p.md = v; p.html = this.mdRender(p, v); }
        setCodeTab(tab, quiet = false) {
            if (!['html', 'css', 'js'].includes(tab) && !this.fileOf(tab)) tab = 'html';
            this.codeTab = tab; if (!tab.startsWith('f:')) setPref('codeTab', tab);
            this.paintTabs();
            if (!this.sel && !this.refKindSet && this.$('[data-sw-ref]') && this.$('[data-sw-refkind].is-active')?.dataset.swRefkind !== this.refKind()) this.paintPanel(); // l'aide-mémoire suit le fichier ouvert
            if (!this.code) return;
            const f = this.fileOf(tab), kind = f ? f.kind : tab === 'html' ? (this.isPhp() ? 'php' : this.isMd() ? 'md' : 'html') : tab;
            this.code.setLang(codeLang(kind)); this.code.value = this.codeValue();
            if (f) { this.$('[data-sw-codehelp]').textContent = {css: `${f.path} · ${f.pages.length ? i18n('lié après style.css sur {what}', {what: plural(f.pages.length, 'page')}) : i18n('lié après style.css')} · ${i18n('clic droit sur l’onglet : ses pages')}`, js: `${f.path} · ${i18n('lié après script.js, tourne en ▶ Tester')}`, php: `${f.path} · ${i18n('à inclure dans une page PHP : {code}', {code: `<?php include '${f.path}'; ?>`})}`, html: f.path, json: `${f.path} · ${i18n('données')}`, txt: f.path}[f.kind]; this.$('[data-sw-mqnav]').hidden = f.kind !== 'css'; if (!quiet) this.code.focus(); return; }
            const help = {html: `${this.isPhp() ? `${this.phpMsg ? `${this.phpMsg} · ` : ''}${i18n('PHP de « {name} » · {code} pour un en-tête commun', {name: this.page().name, code: "<?php include 'includes/entete.php'; ?>"})} · ` : ''}${i18n('HTML de « {name} » · Tab : Emmet (ul>li*3) · les blocs data-lc-block sont remplis tout seuls', {name: this.page().name})}`, css: i18n('CSS de tout le site · Tab : m10 → margin: 10px; · les couleurs de 🎨 : var(--lc-principale)…'), js: i18n('JS de tout le site · il tourne seulement en ▶ Tester, dans l’aperçu isolé, et dans le site exporté')};
            this.$('[data-sw-codehelp]').textContent = tab === 'html' && this.isMd() ? i18n('Markdown de « {name} » · # titre, **gras**, *italique*, - liste, [lien](page.html) · la page se fabrique toute seule', {name: this.page().name}) : help[tab]; this.$('[data-sw-mqnav]').hidden = tab !== 'css';
            if (!quiet) this.code.focus();
        }
        /** CSS : les blocs @media du site, pour y aller ; un écran sans bloc : on le crée à la fin */
        mqMenu(btn) {
            const css = this.site.css, medias = CODE().cssScan(css).medias, bps = this.bps().slice(1);
            const go = (a, b) => { this.code.reveal(a, b); };
            const items = medias.map(m => { const b = bps.find(x => normMq(x.query) === m.query); const n = CODE().cssScan(css).rules.filter(r => r.start > m.open && r.close < m.close).length;
                return {icon: b ? b.icon : '@', label: `${b ? i18n(b.name) + ' · ' : ''}@media ${m.query}`, help: plural(n, 'règle'), run: () => go(m.start, m.open)}; });
            const missing = bps.filter(b => !medias.some(m => m.query === normMq(b.query)));
            UI().menuAt(btn, [...(items.length ? items : [{label: 'Pas encore de bloc @media', disabled: true}]), '-',
                ...missing.map(b => ({icon: '＋', label: `Ajouter @media pour ${b.icon} ${b.name}`, run: () => { const v = `${this.site.css.replace(/\s*$/, '')}\n\n@media ${b.query} {\n  \n}\n`; this.site.css = v; this.code.value = v; this.pushCss(); this.changed(true); const at = v.lastIndexOf('{\n  \n}') + 4; this.code.reveal(at, at); }})),
                {icon: '⚙', label: 'Gérer les écrans…', run: () => this.bpDialog()}], {title: 'Blocs @media du CSS'});
        }
        /** 'html' (la page ouverte) → 'p:<id>' ; les autres clés telles quelles */
        normKey(k) { return k === 'html' ? `p:${this.page().id}` : k; }
        valueOf(k) { k = this.normKey(k); if (k.startsWith('p:')) { const pg = this.site.pages.find(x => x.id === k.slice(2)); return pg ? (this.isMd(pg) ? pg.md : pg.html) : ''; } const f = this.fileOf(k); return f ? f.content : k === 'css' ? this.site.css : k === 'js' ? this.site.js : ''; }
        /** une modification venue d'un éditeur (1 : le premier, 2 : le deuxième, 0 : l'édition rapide) ; l'aperçu suit, les autres éditeurs aussi */
        applyChange(k, v, from = 1) {
            k = this.normKey(k);
            if (from !== 0) this.quickStale(k);
            if (k.startsWith('p:') && k !== `p:${this.page().id}`) { const pg = this.site.pages.find(x => x.id === k.slice(2)); if (!pg || v.length > MAX_HTML) return; if (this.isMd(pg)) this.setMd(pg, v); else pg.html = v; this.changed(); }
            else { const was = this.codeTab; this.codeTab = k.startsWith('p:') ? 'html' : k; try { this.codeChangedOne(v); } finally { this.codeTab = was; } }
            if (from !== 1 && this.normKey(this.codeTab) === k && this.code.value !== v) this.code.value = v;
            if (from !== 2 && this.code2 && !this.$('[data-sw-code2box]').hidden && this.normKey(this.code2Key) === k && this.code2.value !== v) this.code2.value = v;
        }
        codeChanged(v) { this.applyChange(this.codeTab, v, 1); }
        /** ◫ un deuxième fichier à côté (ou en dessous) */
        toggleCode2(show) {
            const box = this.$('[data-sw-code2box]'); show = show === undefined ? box.hidden : show;
            if (!show) { box.hidden = true; this.layoutCode2(); return; }
            if (this.view === 'visual') this.setView('split');
            this.openCode2(this.code2Key && this.valueOfOk(this.code2Key) ? this.code2Key : (this.normKey(this.codeTab).startsWith('p:') ? 'css' : `p:${this.page().id}`));
        }
        valueOfOk(k) { k = this.normKey(k); return k === 'css' || k === 'js' || (k.startsWith('p:') ? this.site.pages.some(x => x.id === k.slice(2)) : !!this.fileOf(k)); }
        openCode2(k) {
            const box = this.$('[data-sw-code2box]'); k = this.normKey(k); if (!this.valueOfOk(k)) return;
            this.code2Key = k; box.hidden = false;
            const t = this.tabInfo(k), lang = codeLang(t.kind);
            if (!this.code2) this.code2 = CODE().createAuto(this.$('[data-sw-code2host]'), {...this.codeOpts(), lang, value: this.valueOf(k), label: 'Deuxième fichier', onChange: v => this.applyChange(this.code2Key, v, 2)});
            else { this.code2.setLang(lang); this.code2.value = this.valueOf(k); }
            const keys = [...this.site.pages.map(p => `p:${p.id}`), 'css', 'js', ...this.site.files.filter(f => f.kind !== 'image').sort((a, b) => a.path.localeCompare(b.path)).map(f => `f:${f.id}`)];
            this.$('[data-sw-code2sel]').innerHTML = keys.map(x => { const i = this.tabInfo(x); return `<option value="${esc(x)}"${x === k ? ' selected' : ''}>${esc(i.file ? i.file.path : x === 'css' ? 'css/style.css' : x === 'js' ? 'js/script.js' : i.name)}</option>`; }).join('');
            this.layoutCode2();
        }
        layoutCode2() { const panes = this.$('[data-sw-codepanes]'), two = !this.$('[data-sw-code2box]').hidden; panes.classList.toggle('is-two', two); panes.classList.toggle('is-col', two && pref('code2Orient', 'row') === 'col'); this.$('button[data-sw-code2]')?.classList.toggle('is-active', two); }
        /** 🎨 édition rapide (comme Phoenix Code) : les règles CSS d'une classe ou d'un id, modifiables sur place */
        selSels() { const s = this.sel; if (!s) return []; return [...(s.id ? [`#${s.id}`] : []), ...s.cls.split(/\s+/).filter(c => /^[A-Za-z_-][\w-]*$/.test(c)).map(c => `.${c}`)]; }
        quickHere(pos) {
            if (this.normKey(this.codeTab) !== `p:${this.page().id}` && !this.fileOf(this.codeTab)?.kind?.match(/^(html|php)$/)) return [];
            const t = this.code.value, a = t.lastIndexOf('<', pos), b = t.indexOf('>', pos); if (a < 0 || (b >= 0 && t.lastIndexOf('>', pos - 1) > a)) return [];
            const tag = t.slice(a, b < 0 ? t.length : b + 1), off = pos - a, out = [];
            for (const m of tag.matchAll(/\s(class|id)\s*=\s*(["'])([^"']*)\2/gi)) { const vs = m.index + m[0].indexOf(m[2]) + 1, ve = vs + m[3].length; if (off < vs || off > ve) continue;
                if (m[1].toLowerCase() === 'id') out.push(`#${m[3].trim()}`); else { let w = 0; for (const c of m[3].split(/(\s+)/)) { if (!/\s/.test(c) && off >= vs + w && off <= vs + w + c.length) out.push(`.${c}`); w += c.length; } } }
            return out.filter(x => x.length > 1);
        }
        cssSources() { return [{key: 'css', name: 'css/style.css', text: this.site.css}, ...this.site.files.filter(f => f.kind === 'css').map(f => ({key: `f:${f.id}`, name: f.path, text: f.content}))]; }
        openQuick(sels) {
            sels = (sels || []).filter(Boolean); if (!sels.length) return toast('Mets le curseur sur une classe ou un id dans le HTML (class="…", id="…"), ou choisis un élément dans l’aperçu.');
            if (this.view === 'visual') this.setView('split');
            this.quickSels = sels; const box = this.$('[data-sw-quick]'); this.quickEds = [];
            const re = sels.map(x => new RegExp(`(^|[^\\w-])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`));
            const found = []; this.cssSources().forEach(src => CODE().cssScan(src.text).rules.forEach(r => { if (re.some(x => x.test(r.sel))) found.push({...src, start: r.start, end: r.close + 1, media: r.media, line: src.text.slice(0, r.start).split('\n').length}); }));
            box.innerHTML = `<div class="sw-quickhead"><b>${i18n('🎨 CSS de {what}', {what: sels.map(x => `<code>${esc(x)}</code>`).join(' ')})}</b><small class="sw-hint">${found.length ? plural(found.length, 'règle') : i18n('aucune règle')} · ${i18n('modifie ici, le fichier suit')}</small><span class="spacer"></span>${sels.map(x => `<button type="button" class="button small secondary" data-sw-quicknew="${esc(x)}">${i18n('＋ Règle {sel}', {sel: esc(x)})}</button>`).join('')}<button type="button" class="sw-fbtn" data-sw-quickx title="Fermer (Échap)" aria-label="Fermer">×</button></div>
                <div class="sw-quicklist">${found.map((f, i) => `<div class="sw-quickrule"><div class="sw-quickwhere">${esc(f.name)} · ${i18n('ligne {n}', {n: String(f.line)})}${f.media ? ` · <code>@media ${esc(f.media)}</code>` : ''}<button type="button" class="sw-linkbtn" data-sw-quickgo="${esc(f.key)}|${f.start}">↗ Ouvrir là</button></div><div class="sw-quickhost" data-sw-quickhost="${i}"></div></div>`).join('') || '<p class="sw-hint" style="padding:8px 10px">Pas encore de règle pour ça : « ＋ Règle » en crée une à la fin de style.css.</p>'}</div>`;
            box.hidden = false;
            found.forEach((f, i) => {
                const host = box.querySelector(`[data-sw-quickhost="${i}"]`), text = f.text.slice(f.start, f.end);
                host.style.height = `${Math.min(240, (text.split('\n').length + 1) * 20 + 24)}px`;
                const ed = {f, code: null}; this.quickEds.push(ed);
                ed.code = CODE().createAuto(host, {...this.codeOpts(), lang: 'css', value: text, label: i18n('Règle {n}', {n: String(i + 1)}), onChange: v => {
                    const src = this.valueOf(f.key), delta = v.length - (f.end - f.start), next = src.slice(0, f.start) + v + src.slice(f.end);
                    this.quickEds.forEach(o => { if (o !== ed && o.f.key === f.key && o.f.start > f.start) { o.f.start += delta; o.f.end += delta; } });
                    f.end += delta; this.applyChange(f.key, next, 0);
                }});
            });
        }
        /** le CSS a changé hors de l'édition rapide : elle se relit (une fois la frappe finie) */
        quickStale(k) {
            if (!this.quickEds?.length || this.$('[data-sw-quick]').hidden) return;
            if (k && !this.quickEds.some(e => e.f.key === k)) return;
            this.quickEds.forEach(e => e.code.el.classList.add('is-stale'));
            clearTimeout(this.quickT); this.quickT = setTimeout(() => { if (!this.$('[data-sw-quick]').hidden) this.openQuick(this.quickSels); }, 500);
        }
        closeQuick() { const box = this.$('[data-sw-quick]'); box.hidden = true; box.innerHTML = ''; this.quickEds = []; }
        codeChangedOne(v) {
            const f = this.fileOf(this.codeTab);
            if (f) { if (v.length > 1000000) return; f.content = v; clearTimeout(this.codeT); this.codeT = setTimeout(() => { if (f.kind === 'css') this.pushCss(); else if (f.kind === 'js') { if (this.mode === 'play') this.reload(); } else if (this.isPhp()) this.pushHtml(); }, f.kind === 'js' ? 900 : 200); return this.changed(); }
            if (this.codeTab === 'html') { if (v.length > MAX_HTML) return; if (this.isMd()) this.setMd(this.page(), v); else this.page().html = v; clearTimeout(this.codeT); this.codeT = setTimeout(() => { this.checkSel(); this.pushHtml(); }, 220); }
            else if (this.codeTab === 'css') { this.site.css = v; clearTimeout(this.codeT); this.codeT = setTimeout(() => { this.pushCss(); if (this.sel) setTimeout(() => this.post({type: 'info'}), 80); }, 120); } // le panneau relit les valeurs
            else { this.site.js = v; if (this.mode === 'play') { clearTimeout(this.codeT); this.codeT = setTimeout(() => this.reload(), 900); } }
            this.changed();
        }
        /** après un changement du code, l'élément choisi est-il toujours au même endroit ? sinon on ne choisit plus rien */
        checkSel() {
            if (!this.sel?.path) return;
            const el = K().elByPath(K().parse(this.page().html), this.sel.path);
            if (!el || el.tagName.toLowerCase() !== this.sel.tag || (el.getAttribute('class') || '').trim() !== (this.sel.cls || '').trim()) { this.sel = null; this.paintPanel(); this.whereText(); this.code.mark(null); }
        }
        /** un clic dans le HTML : l'élément qui est là devient l'élément choisi de l'aperçu */
        codeCursor(pos) {
            this.caretAt = {...(this.caretAt || {}), [this.codeTab]: pos}; // pour l'aide-mémoire : écrire là où était le curseur
            this.quickAt = this.quickHere(pos); const qb = this.$('[data-sw-quickbtn]'); if (qb) { qb.hidden = !this.quickAt.length; qb.textContent = `🎨 CSS de ${this.quickAt.join(' ')}`; }
            if (this.codeTab !== 'html' || this.isMd()) return;
            const text = this.code.value; let at = pos;
            const before = text.slice(0, pos), lt = before.lastIndexOf('<'), gt = before.lastIndexOf('>');
            if (lt > gt) { if (text[lt + 1] === '/' || text[lt + 1] === '!') at = lt; else { const e = text.indexOf('>', pos); at = e < 0 ? lt : e + 1; } }
            const doc = K().parse(text.slice(0, at) + '<!--lcb-caret-->' + text.slice(at));
            const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT); let c = null; while (w.nextNode()) { if (w.currentNode.data === 'lcb-caret') { c = w.currentNode; break; } }
            let el = c?.parentElement; if (!el || el.tagName === 'BODY') return;
            el = el.closest('[data-lc-block]') || el;
            this.post({type: 'select', path: K().pathOf(el), report: true});
        }
        /** l'élément choisi, dans le code : sa balise d'ouverture est surlignée */
        revealInCode(force) {
            if (!this.sel?.path) return;
            if (force && this.view === 'visual') this.setView('split');
            if (this.view === 'visual') return;
            if (this.codeTab !== 'html') { if (!force) return; this.setCodeTab('html', true); }
            if (this.isMd()) return;
            const k = K(), doc = k.parse(this.page().html), el = k.elByPath(doc, this.sel.path); if (!el) return;
            const tag = el.tagName.toLowerCase(), nth = [...doc.body.querySelectorAll(tag)].indexOf(el), text = this.code.value;
            const re = new RegExp(`<${tag}(?=[\\s>/])`, 'gi'); let m, k2 = 0, start = -1;
            while ((m = re.exec(text))) { if (k2++ === nth) { start = m.index; break; } }
            if (start < 0) return;
            const end = text.indexOf('>', start);
            const close = this.closeOf(text, start, tag);
            this.code.mark(start, close);
            if (force) this.code.reveal(start, end < 0 ? start : end + 1);
        }

        /** la fin de l'élément qui commence à « start » dans le texte (sa balise fermante), pour surligner tout le bloc */
        closeOf(text, start, tag) {
            if (/^(img|br|hr|input|source|meta|link|wbr)$/.test(tag)) return text.indexOf('>', start);
            const re = new RegExp(`<(/?)${tag}(?=[\\s>/])`, 'gi'); re.lastIndex = start; let depth = 0, m;
            while ((m = re.exec(text))) { depth += m[1] ? -1 : 1; if (depth === 0) return m.index; }
            return text.indexOf('>', start);
        }

        /* ── historique, état ── */
        changed(commit = false) {
            this.livePush();
            this.dirty = true; UI()?.savedStatus?.(this.dlg, 'dirty');
            clearTimeout(this.histT); if (commit) this.hist?.commit(); else this.histT = setTimeout(() => this.hist?.commit(), 600);
        }
        histButtons(h) { const u = this.$('.ui-topbar [data-ui-cmd="undo"]'), r = this.$('.ui-topbar [data-ui-cmd="redo"]'); if (u) u.disabled = !h.canUndo(); if (r) r.disabled = !h.canRedo(); }
        undo() { clearTimeout(this.histT); this.hist.commit(); if (this.hist.undo()) this.flash('↶ Annulé'); }
        redo() { if (this.hist.redo()) this.flash('↷ Rétabli'); }
        flash(t) { this.status?.flash?.(t); }
        /** « ↶ Annuler » dans un message : le même pas que ↶ du haut, tant que rien d'autre n'a changé depuis (then : après ↶ ou ↷) */
        undoable(text, then = null) {
            this.hist.commit(); const now = () => JSON.stringify({...this.site, frozen: undefined}), after = now(), pi = this.pageIdx; let before = '';
            const at = s => { if (this.closed) throw new Error(i18n('Le site est fermé.')); if (now() !== s) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil')); };
            A().undoToast?.(text, {undo: () => { at(after); this.pageIdx = pi; this.undo(); before = now(); then?.(); }, redo: () => { at(before); this.redo(); then?.(); }});
        }
        /** le même message pour un morceau du site (réglages, cadre) qui a pu changer en plusieurs pas : get() le lit, put(valeur) le remet ; refusé si ce morceau a changé depuis */
        undoPart(text, get, put, before) {
            const J = v => JSON.stringify(v ?? null), was = J(before), is = J(get());
            const go = (from, to) => () => { if (this.closed) throw new Error(i18n('Le site est fermé.')); const n = J(get()); if (n === to) return {already: true}; if (n !== from) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil')); put(JSON.parse(to) ?? undefined); };
            A().undoToast?.(text, {undo: go(is, was), redo: go(was, is)});
        }
        afterRestore() { this.dirty = true; UI()?.savedStatus?.(this.dlg, 'dirty'); this.paintPages(); this.paintLeft(); this.paintPanel(); this.code.value = this.codeValue(); this.reload(); this.whereText(); }

        /* ── enregistrer, versions, exporter ── */
        /** deux ⌘S rapides : le second attend le premier et réutilise l'id créé (jamais deux sites) */
        save(o = {}) {
            if (o.asNew) return this._saveNow(o);
            if (this._saving) return this._saving;
            const p = this._saveNow(o), done = () => { if (this._saving === p) this._saving = null; };
            this._saving = p; p.then(done, done); return p;
        }
        /** 🔁 le site a été enregistré dans une autre fenêtre : les trois mêmes choix que pour les autres projets (app.js conflictBox) */
        async otherWindow(at, {name, quiet}) {
            const pick = await A().conflictBox({at});
            if (!pick) { this.askLater = true; return 0; }
            if (pick === 'overwrite') return this._saveNow({name, quiet, force: true});
            const copy = pick === 'copy' ? i18n('{name} (copie)', {name}) : i18n('{name} (ma version)', {name});
            try {
                const r = await post('save_website', {id: 0, name: copy, data: this.site, rev: ''}), res = r.result || r;
                if (pick === 'copy') { this.id = Number(res.id); this.name = copy; this.rev = res.rev || ''; this.dirty = false; toast(i18n('Tu travailles maintenant sur la copie « {name} ».', {name: copy})); }
                else { const cur = await api('website', {id: this.id}); this.site = normalizeSite(cur.data); this.name = cur.name; this.rev = cur.rev; this.afterRestore(); this.dirty = false; toast(i18n('Voici l’autre version. La tienne est gardée sous « {name} ».', {name: copy})); }
                const n = this.dlg.querySelector('[data-sw-name]'); if (n) n.value = this.name;
                UI()?.savedStatus?.(this.dlg, 'saved'); this.ctx.onSaved?.(this.id);
                return this.id;
            } catch (e) { toast(i18n('Impossible d’enregistrer : {err}', {err: e.message}), 'error'); return 0; }
        }
        async _saveNow({asNew = false, name = this.name, quiet = false, force = false} = {}) {
            if (quiet && this.askLater) return 0; // question « autre fenêtre » fermée sans choisir : elle ne revient pas toute seule
            clearTimeout(this.histT); this.pruneFrozen();
            UI()?.savedStatus?.(this.dlg, 'saving'); const was = this.dirty; if (!asNew) this.dirty = false; // un changement fait pendant l'envoi la remet à vrai : il reste à l'écran, et à enregistrer
            try {
                const r = await post('save_website', {id: asNew ? 0 : this.id, name, data: this.site, rev: asNew ? '' : this.rev, force}), res = r.result || r, id = Number(res.id || 0);
                this.askLater = false; if (res.kept) toast(i18n('L’autre version est gardée sous « {name} ».', {name: res.kept}));
                if (!asNew) {
                    const first = !this.id; this.id = id; this.rev = res.rev || ''; UI()?.savedStatus?.(this.dlg, this.dirty ? 'dirty' : 'saved');
                    if (!this.dirty && res.data && JSON.stringify(res.data.pages.map(p => p.html)) !== JSON.stringify(this.site.pages.map(p => p.html))) { this.site = normalizeSite({...this.site, ...res.data}); this.afterRestore(); this.dirty = false; UI()?.savedStatus?.(this.dlg, 'saved'); }
                    if (res.removed) toast(i18n('{what} du HTML (scripts, cadres, attributs on…, liens javascript:) : mets ton JavaScript dans l’onglet JS.', {what: plural(res.removed, 'chose retirée', 'choses retirées')}), 'warning');
                    else if (first && !quiet) toast('Rangé dans Listes → 🛠️ Outils de modification → 🌐 Mon site web.');
                } else { UI()?.savedStatus?.(this.dlg, this.dirty ? 'dirty' : 'saved'); toast(i18n('Copie « {name} » enregistrée.', {name})); }
                this.ctx.onSaved?.(this.id);
                return id;
            } catch (e) {
                if (!asNew) this.dirty = this.dirty || was; UI()?.savedStatus?.(this.dlg, 'error');
                if (!asNew && e.stale) return this.otherWindow(e.at, {name, quiet});
                toast(i18n('Impossible d’enregistrer : {err}', {err: e.message}), 'error', {retry: () => this.save({asNew, name})}); return 0;
            }
        }
        async ensureSaved() { if (this.id && !this.dirty && !this._saving) return true; return !!await this.save({quiet: true}); }
        saveAs() { A().askText({title: '⧉ Enregistrer une copie', message: 'Le nom de la copie :', value: i18n('{name} (copie)', {name: this.name}), okLabel: 'Enregistrer'}).then(n => { n = String(n || '').trim(); if (n) this.save({asNew: true, name: n.slice(0, 200)}); }); }
        async saveVersion() {
            if (!await this.ensureSaved()) return;
            const label = await A().askText({title: '🕘 Nouvelle version', message: 'Un nom pour cette version (facultatif) :', value: i18n('Version du {date}', {date: new Date().toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR')}), okLabel: 'Enregistrer'}); if (label === null) return;
            try { await post('save_website_version', {site_id: this.id, label: String(label || '').trim().slice(0, 120), data: this.site}); toast('Version enregistrée (Fichier → 🕘 Versions…).', 'success'); } catch (e) { toast(e.message, 'error'); }
        }
        /** L3 — la fenêtre commune « 🕘 Versions » (app-versions.js) : aperçu de l'accueil (page isolée, sans script), comparaison des textes */
        /* ═════ </> l'éditeur de code : ce qu'il sait du site ═════ */
        codeOpts() {
            return {readOnly: document.body.classList.contains('is-kiosk'), symbols: () => this.siteSyms(), vars: () => this.themeVars(),
                pickImage: async () => { const k = K(), l = await k.pickImages(false, i18n('🖼 Insérer une image')); const m = l?.[0]; return m ? {src: k.mediaSrc(m), alt: String(m.title || '').slice(0, 120)} : null; }};
        }
        /** les classes, id, variables CSS et fonctions JS du site (complétion) ; relus au plus toutes les 2 secondes */
        siteSyms() {
            if (this.symsAt && Date.now() - this.symsAt < 2000) return this.syms; this.symsAt = Date.now();
            const files = kind => this.site.files.filter(f => f.kind === kind).map(f => f.content);
            return (this.syms = CODE().siteSymbols({html: [...this.site.pages.map(p => p.html), ...files('html'), ...files('php')], css: [this.site.css, ...files('css')], js: [this.site.js, ...files('js')]}));
        }
        themeVars() { const t = this.site.theme; return {'--lc-principale': t.primary, '--lc-accent': t.accent, '--lc-fond': t.bg, '--lc-texte': t.text}; }
        /** tous les fichiers texte du site : [{key, name, text}] (une page Markdown : son Markdown) */
        textFiles() {
            return [...this.site.pages.map(p => ({key: `p:${p.id}`, name: this.tabInfo(`p:${p.id}`).name, text: this.isMd(p) ? p.md : p.html})), {key: 'css', name: 'css/style.css', text: this.site.css}, {key: 'js', name: 'js/script.js', text: this.site.js},
                ...this.site.files.filter(f => f.kind !== 'image').map(f => ({key: `f:${f.id}`, name: f.path, text: f.content}))];
        }
        /** change le texte d'un fichier (clé de textFiles) ; l'aperçu et les éditeurs suivent */
        setText(key, text) {
            if (key === 'css') this.site.css = text; else if (key === 'js') this.site.js = text;
            else if (key.startsWith('p:')) { const p = this.site.pages.find(x => x.id === key.slice(2)); if (!p) return; if (this.isMd(p)) this.setMd(p, text); else p.html = text; }
            else { const f = this.fileOf(key); if (!f) return; f.content = text; }
        }
        refreshAll() { this.code.value = this.codeValue(); if (this.code2 && this.code2Key) this.code2.value = this.valueOf(this.code2Key); this.quickStale?.(''); this.changed(true); this.pushCss(); this.pushHtml(); if (this.mode === 'play') this.reload(); }
        /** 🔎 chercher (et remplacer) dans tous les fichiers du site ; ↶ remet tout */
        searchAll(initial) {
            const C = CODE(), m = this.code?.view ? this.code.view.state.selection.main : null;
            const q0 = initial ?? (m && !m.empty ? this.code.view.state.sliceDoc(m.from, m.to) : '');
            const opts = {cs: false, word: false, regex: false};
            ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('🔍 Chercher dans tout le site'), wide: true, submitLabel: i18n('Fermer'),
                body: `<div class="form-grid one-column"><label>${esc(i18n('Chercher'))}<input type="search" data-sall-q spellcheck="false" autocomplete="off" value="${esc(String(q0).includes('\n') ? '' : String(q0).slice(0, 200))}"></label>${this.code?.el.classList.contains('is-readonly') ? '' : `<label>${esc(i18n('Remplacer par'))}<input type="text" data-sall-r spellcheck="false" autocomplete="off"></label>`}</div>
                    <div class="sw-sall-opts">${[['cs', 'Majuscules et minuscules'], ['word', 'Mot entier'], ['regex', 'Expression régulière']].map(([k, l]) => `<label class="ui-toggle"><input type="checkbox" data-sall-o="${k}"><i></i>${esc(i18n(l))}</label>`).join('')}<span class="spacer"></span>${this.code?.el.classList.contains('is-readonly') ? '' : `<button type="button" class="button small" data-sall-all>${esc(i18n('⇄ Tout remplacer'))}</button>`}</div>
                    <p class="sw-hint" data-sall-sum aria-live="polite"></p><div class="sw-sall-res" data-sall-res></div>`,
                onOpen: d => {
                    const qi = d.querySelector('[data-sall-q]'), ri = d.querySelector('[data-sall-r]'), res = d.querySelector('[data-sall-res]'), sum = d.querySelector('[data-sall-sum]');
                    let t = 0;
                    const run = () => {
                        const q = qi.value; if (!q) { res.innerHTML = ''; sum.textContent = ''; return; }
                        const r = C.searchAcross(this.textFiles(), q, opts); qi.classList.toggle('is-bad', r === null);
                        if (!r) { sum.textContent = i18n('Expression fausse'); res.innerHTML = ''; return; }
                        sum.textContent = r.total ? i18n('{n} dans {f}', {n: plural(r.total, 'trouvaille'), f: plural(r.files.length, 'fichier')}) : i18n('Aucun');
                        res.innerHTML = r.files.map(f => `<div class="sw-sall-file">${esc(f.name)} <small class="muted">(${f.n})</small></div>${f.hits.map(h => { const a = Math.max(0, h.col - 1), b = a + (h.to - h.from); return `<button type="button" class="sw-sall-hit" data-sall-go="${esc(f.key)}" data-at="${h.from}" data-to="${h.to}"><i>${h.line}</i><span>${esc(h.text.slice(Math.max(0, a - 60), a))}<mark>${esc(h.text.slice(a, b))}</mark>${esc(h.text.slice(b, b + 120))}</span></button>`; }).join('')}`).join('');
                    };
                    qi.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 150); });
                    d.addEventListener('change', e => { const o = e.target.closest('[data-sall-o]'); if (o) { opts[o.dataset.sallO] = o.checked; run(); } });
                    d.addEventListener('click', e => {
                        const g = e.target.closest('[data-sall-go]');
                        if (g) { const key = g.dataset.sallGo, at = Number(g.dataset.at), to = Number(g.dataset.to); d.close(); if (this.view === 'visual') this.setView('split'); this.openTab(key === `p:${this.page().id}` ? key : key); setTimeout(() => this.code.reveal(at, to), 60); return; }
                        if (e.target.closest('[data-sall-all]')) {
                            const q = qi.value; if (!q) return; const list = C.replaceAcross(this.textFiles(), q, opts, ri?.value ?? ''); if (!list) return; if (!list.length) { sum.textContent = i18n('Aucun'); return; }
                            this.hist.commit(); list.forEach(x => this.setText(x.key, x.text)); this.refreshAll(); this.hist.commit();
                            const n = list.reduce((a, x) => a + x.n, 0);
                            this.undoable(i18n('{n} remplacés dans {f}', {n: String(n), f: plural(list.length, 'fichier')}));
                            run();
                        }
                    });
                    setTimeout(() => { qi.focus(); qi.select(); if (qi.value) run(); }, 30);
                }, onSubmit: () => {}});
        }
        /* ═════ 🧾 la console de l'aperçu (▶ Tester) : console.log, erreurs ; un clic → la ligne dans le code ═════ */
        consoleAdd(m) {
            const level = ['log', 'info', 'warn', 'error', 'debug'].includes(m.level) ? m.level : ''; if (!level || typeof m.text !== 'string') return;
            this.con = this.con || []; if (this.con.length >= 300) return;
            const line = Number.isInteger(m.line) && m.line > 0 && m.line < 1e7 ? m.line : 0, col = Number.isInteger(m.col) && m.col >= 0 && m.col < 1e7 ? m.col : 0;
            this.con.push({level, text: m.kind === 'rejection' ? i18n('Promesse rejetée : {why}', {why: m.text.slice(0, 1900)}) : m.text.slice(0, 2000), at: line ? this.consoleWhere(line, col) : null});
            if (this.$('[data-sw-console]')?.hidden && (level === 'error' || this.mode === 'play')) this.toggleConsole(true); else this.paintConsole();
        }
        /** une ligne de la page de l'aperçu → {key, name, line} dans un de tes scripts (ou null) */
        consoleWhere(line, col) {
            const src = this.lastSrc, map = this.consoleMap; if (!src || !map?.length) return null;
            let off = 0; for (let l = 1; l < line; l++) { off = src.indexOf('\n', off); if (off < 0) return null; off++; }
            off += Math.max(0, col - 1);
            const s = map.find(x => off >= x.start && off <= x.end); if (!s) return null;
            const inner = src.slice(s.start, off); return {key: s.key, name: s.key === 'js' ? 'script.js' : (this.fileOf(s.key)?.path || ''), line: (inner.match(/\n/g) || []).length + 1};
        }
        paintConsole() {
            const box = this.$('[data-sw-console]'); if (!box) return; const list = box.querySelector('[data-sw-conlist]'), con = this.con || [];
            const icon = {error: '✗', warn: '⚠', info: 'ℹ', log: '›', debug: '·'};
            list.replaceChildren(...con.map(e => { const li = document.createElement('li'); li.className = e.level === 'error' ? 'is-error' : e.level === 'warn' ? 'is-warn' : '';
                if (e.at) { li.dataset.file = e.at.key; li.dataset.line = String(e.at.line); li.tabIndex = 0; li.title = i18n('Cliquer pour y aller dans le code'); }
                li.textContent = `${icon[e.level]} ${e.at ? `${i18n('{f} ligne {n}', {f: e.at.name, n: String(e.at.line)})} : ` : ''}${e.text}`; return li; }));
            box.querySelector('[data-sw-concount]').textContent = con.length ? `(${con.length})` : '';
            list.scrollTop = list.scrollHeight;
        }
        toggleConsole(show, reveal = show === undefined) { const box = this.$('[data-sw-console]'); if (!box) return; box.hidden = show === undefined ? !box.hidden : !show; if (!box.hidden) { if (reveal && this.view === 'visual') this.setView('split'); this.paintConsole(); } } // reveal : depuis le menu, le code se montre ; tout seul (▶ Tester), il ne change pas l'affichage
        consoleGo(li) {
            const key = li.dataset.file, line = Number(li.dataset.line) || 1; if (!this.tabInfo(key)) return;
            if (this.view === 'visual') this.setView('split'); this.openTab(key);
            setTimeout(() => { const v = this.code.value; let at = 0; for (let k = 1; k < line && at >= 0; k++) { const i = v.indexOf('\n', at); at = i < 0 ? -1 : i + 1; } if (at < 0) return; const end = v.indexOf('\n', at); this.code.reveal(at, end < 0 ? v.length : end); }, 60);
        }
        async versions() {
            if (!this.id) return toast('Enregistre d’abord le site (💾) : ses versions seront gardées avec lui.');
            const U = UI(); if (!U?.openVersions) return toast('La fenêtre des versions n’est pas chargée.', 'error');
            const full = new Map(), get = async id => { if (!full.has(id)) full.set(id, await api('website_version', {id})); return full.get(id); };
            const look = d => { const site = normalizeSite(d), p0 = site.pages[0] || {html: ''};
                const text = site.pages.map(p => { const doc = new DOMParser().parseFromString(String(p.html || ''), 'text/html'); doc.querySelectorAll('script, style, template').forEach(x => x.remove()); doc.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, tr, div, section, article, header, footer, br').forEach(x => x.append('\n')); return `${p.name}\n${(doc.body?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()}`; }).join('\n\n');
                const files = {}; site.pages.forEach(p => { files[typeof p.md === 'string' ? `${p.slug}.md` : pageFile(p)] = typeof p.md === 'string' ? p.md : p.html; }); files['css/style.css'] = site.css; files['js/script.js'] = site.js; site.files.filter(f => f.kind !== 'image').forEach(f => { files[f.path] = f.content; });
                return {html: `<!doctype html><meta charset="utf-8"><base href="${esc(location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''))}"><style>${String(site.css || '').replace(/<\/style/gi, '')}</style>${p0.html || ''}`, text, pages: site.pages.length, files}; };
            /** ⇄ deux versions cochées : le code de chaque fichier, ligne par ligne (ajouté en vert, retiré en rouge) */
            const compare = async (va, vb, pa, pb) => {
                const C = CODE(), fa = pa?.files || {}, fb = pb?.files || {}; let html = '', n = 0;
                for (const name of [...new Set([...Object.keys(fa), ...Object.keys(fb)])]) {
                    const d = C.lineDiff(fa[name] ?? '', fb[name] ?? ''); if (d.same) continue; n++;
                    html += `<details class="sw-vdiff"${n <= 3 ? ' open' : ''}><summary>${esc(name)} · <span class="sw-add">+${d.added}</span> <span class="sw-del">−${d.removed}</span>${!(name in fa) ? ` · ${esc(i18n('nouveau'))}` : !(name in fb) ? ` · ${esc(i18n('retiré'))}` : ''}</summary><div class="sw-vdl-box">${C.diffHtml(d)}</div></details>`;
                }
                return `<p class="muted ui-vers-sum">${n ? esc(i18n('{n} changés, ligne par ligne :', {n: plural(n, 'fichier')})) : esc(i18n('Les deux versions ont le même code.'))}</p>${html}`;
            };
            const pagesOf = d => plural((normalizeSite(d).pages || []).length, 'page');
            return U.openVersions({title: this.name || 'Mon site', tool: 'Mon site web', kind: 'site',
                list: async () => ((await api('website_versions', {site_id: this.id})).items || []).map(v => ({...v, auto: !!v.auto, infoAsync: async () => pagesOf((await get(v.id)).data)})),
                now: () => ({info: pagesOf(this.site), hint: i18n('le site à l’écran')}),
                preview: async v => look(v ? (await get(v.id)).data : this.site), compare,
                keepNow: label => post('save_website_version', {site_id: this.id, label, data: this.site, auto: 1}),
                restore: async v => { const x = await get(v.id); this.hist.commit(); this.site = normalizeSite(x.data); this.pageIdx = 0; this.sel = null; this.afterRestore(); this.hist.commit(); return {undo: () => this.undo(), redo: () => this.redo()}; },
                rename: (v, label) => post('rename_website_version', {id: v.id, label}),
                copy: async v => { const x = await get(v.id); const r = await post('save_website', {name: `${this.name} — ${v.label}`.slice(0, 200), data: x.data}); void r; toast(i18n('Copie enregistrée : « {name} » (Mes sites…).', {name: `${this.name} — ${v.label}`}), 'success'); },
                exportOne: async v => { const x = await get(v.id); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({format: 'lcnda-site', version: 1, name: `${this.name} — ${v.label}`, data: x.data})], {type: 'application/json'})); a.download = `${(A().safeExportFilename ? A().safeExportFilename(`${this.name} — ${v.label}`, 'site') : 'site')}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
                remove: async v => { const r = await post('delete_website_version', {id: v.id}); full.delete(v.id); return {undo: () => post('restore_website_version', {version: (r.result || r).version})}; },
                saveNow: () => this.saveVersion()});
        }
        async openBrowser() {
            if (!await this.ensureSaved()) return;
            const url = new URL('api.php', location.href); url.searchParams.set('action', 'website_preview'); url.searchParams.set('id', String(this.id)); url.searchParams.set('page', this.page().slug);
            window.open(url.href, '_blank', 'noopener'); // une page isolée (CSP sandbox) : elle ne voit ni l'app ni ta base
        }
        async download(format, filename = '') {
            const url = new URL('api.php', location.href); url.searchParams.set('action', 'website_export'); url.searchParams.set('id', String(this.id)); url.searchParams.set('format', format); if (format === 'html') url.searchParams.set('page', this.page().slug);
            const r = await fetch(url, {credentials: 'same-origin'});
            const type = r.headers.get('content-type') || '';
            if (!r.ok || !(format === 'zip' ? /zip/ : /html/).test(type)) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'Le site n’a pas pu être fabriqué.'); }
            const name = filename || (/filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '') || [])[1] || (format === 'zip' ? 'site.zip' : 'page.html');
            const blob = await r.blob(), a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
            setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
            const kept = Number(r.headers.get('x-lcnda-av-kept')) || 0; // 🎬 🎧 vidéos ou sons partis avec leurs infos cachées (FFmpeg absent ou en échec)
            if (kept) toast(`⚠️ ${i18n(r.headers.get('x-lcnda-av-ffmpeg') === '1' ? AV_FAILED_NOTE : AV_KEPT_NOTE)}`, 'warning', {...(ffHelpOk() ? {action: {label: i18n('Comment installer FFmpeg'), run: () => ffHelp()}} : {})});
            toast(format === 'zip' ? i18n('Site prêt : {name}. Décompresse-le et ouvre index.html (ou pose le dossier dans MAMP, WAMP, chez ton hébergeur) : le mode d’emploi est dans LISEZ-MOI.html.', {name}) : i18n('Page prête : {name} (tout est dedans, à ouvrir d’un double-clic).', {name}), 'success');
        }
        async exportDialog() {
            if (!await this.ensureSaved()) return;
            let s = {}; try { s = (await api('website_export_check', {id: this.id})).summary || {}; } catch (e) { return toast(e.message, 'error'); }
            const bits = [plural(s.pages || 0, 'page'), i18n('{what} (sans GPS ni appareil)', {what: plural(s.images || 0, 'image réduite', 'images réduites')})];
            if (s.refused) bits.push(`⚠️ ${s.refused_titles?.length ? i18n('{what} (une personne vivante ou confidentielle dessus : {list})', {what: plural(s.refused, 'image pas mise', 'images pas mises'), list: s.refused_titles.join(', ')}) : i18n('{what} (une personne vivante ou confidentielle dessus)', {what: plural(s.refused, 'image pas mise', 'images pas mises')})}`);
            if (s.names) bits.push(`⚠️ ${i18n('{what} par « [nom retiré] »', {what: plural(s.names, 'nom de personne vivante remplacé', 'noms de personnes vivantes remplacés')})}`);
            if (s.broken) bits.push(`⚠️ ${i18n('{what} vers une page qui n’existe plus', {what: plural(s.broken, 'lien')})}`);
            if (s.missing) bits.push(i18n('{what} dans tes médias', {what: plural(s.missing, 'image introuvable', 'images introuvables')}));
            if (s.av) bits.push(i18n('{what} (dossier medias/)', {what: plural(s.av, 'vidéo ou son', 'vidéos ou sons')}));
            if (s.av_big) bits.push(`⚠️ ${i18n('{what} : trop lourd pour un site (90 Mo au plus par fichier, 300 Mo en tout)', {what: plural(s.av_big, 'vidéo ou son pas mis', 'vidéos ou sons pas mis')})}`);
            if (s.av && !s.av_kept) bits.push(i18n('vidéos et sons sans GPS ni appareil (FFmpeg)'));
            if (s.av_note) bits.push(`⚠️ ${i18n(s.av_note)}`); // 🎬 🎧 FFmpeg absent : leurs infos cachées restent (lib/website.php website_av_clean)
            const shown = UI().openExportDialog({visNote: true /* 🔒 « N éléments confidentiels ne partiront pas » (app-visibilite.js) */, title: 'Exporter le site', defaultName: `${this.name}-${new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}`, quality: false, info: bits.join(' · ') + '. ' + i18n('Le site a sa politique de sécurité (CSP) : ses scripts viennent seulement de ses fichiers.'),
                formats: [{id: 'zip', label: '📦 Tout le site en .zip', hint: 'à ouvrir partout : double-clic, MAMP, WAMP, hébergeur', ext: 'zip', run: o => this.download('zip', o?.filename), goLabel: '⤓ Exporter tout le site (.zip)'},
                    {id: 'html', label: '🌐 Cette page seule', hint: 'un seul fichier .html', ext: 'html', run: o => this.download('html', o?.filename), goLabel: '⤓ Exporter la page (.html)'}]});
            if (s.av_note) { const infos = document.querySelectorAll('.ui-export-info'), box = infos[infos.length - 1]; if (box && ffHelpOk()) { box.insertAdjacentHTML('beforeend', ` ${ffHelpButton()}`); box.querySelector('[data-sw-ffhelp]')?.addEventListener('click', e => { e.preventDefault(); ffHelp(); }); } }
            await shown;
        }
        /** 📤 Publier en ligne : Netlify, GitHub Pages ou FTP sécurisé ; tout passe par le serveur, les jetons ne reviennent jamais ici */
        async publishDialog() {
            if (!await this.ensureSaved()) return;
            let st; try { st = await api('website_publish_state', {id: this.id}); } catch (e) { return toast(e.message, 'error'); }
            const U = UI(), last = ['netlify', 'github', 'ftps', 'webdav', 'sftp'].includes(pref('publish', '')) ? pref('publish', '') : (st.site.last || 'netlify');
            const kept = has => (has ? 'Jeton gardé sur cet ordinateur (laisse vide pour le garder)' : 'Colle ton jeton ici');
            const tabs = [['netlify', 'Netlify'], ['github', 'GitHub Pages'], ...(st.ftps.available ? [['ftps', 'FTP sécurisé']] : []), ...(ext.siteAvb?.pubTabs?.(st) || [])]; // 🗄️ WebDAV, SFTP : heritage-site-web-avb.js
            const where = st.site.netlify_url || st.site.github_url ? `<p class="sw-hint">${i18n('Déjà en ligne :')} ${[st.site.netlify_url, st.site.github_url].filter(Boolean).map(u => `${window.LCNDA_UI.extLink(u, u)}`).join(' · ')}</p>` : '';
            const body = `${U.notice('info', 'Ton site est envoyé tel qu’à l’export (.zip) : sans personne vivante ni fiche confidentielle. Le jeton ou le mot de passe reste sur cet ordinateur : il n’est jamais montré, ni mis dans une sauvegarde ou dans le site.')}${where}
                <div class="segmented sw-pubtabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" data-pub-tab="${k}">${esc(l)}</button>`).join('')}</div>
                <div class="form-grid one-column" data-pub-pane="netlify"><p class="sw-hint">Netlify héberge ton site gratuitement, à une adresse en …netlify.app. 1. Crée un compte sur netlify.com. 2. Dans « User settings → Applications → Personal access tokens », crée un jeton (« New access token »). 3. Colle-le ici.</p>
                    <label>${i18n('Jeton Netlify')}<input type="password" name="token_netlify" autocomplete="off" spellcheck="false" placeholder="${esc(kept(st.netlify.has_token))}"></label>${st.netlify.has_token ? '<button type="button" class="button small secondary" data-pub-forget="netlify">× Oublier le jeton Netlify</button>' : ''}</div>
                <div class="form-grid one-column" data-pub-pane="github"><p class="sw-hint">GitHub Pages met ton site à l’adresse « ton-compte.github.io/nom-du-depot ». Crée un jeton dans GitHub → Settings → Developer settings → « Fine-grained tokens », avec les droits « Contents » et « Pages » en lecture et écriture (et « Administration » si le dépôt n’existe pas encore).</p>
                    <label>${i18n('Jeton GitHub')}<input type="password" name="token_github" autocomplete="off" spellcheck="false" placeholder="${esc(kept(st.github.has_token))}"></label>
                    <label>${i18n('Dépôt')}<input type="text" name="repo" maxlength="140" spellcheck="false" value="${esc(st.site.github_repo || slugOf(this.name))}" placeholder="mon-site (ou compte/mon-site)"></label>${st.github.has_token ? '<button type="button" class="button small secondary" data-pub-forget="github">× Oublier le jeton GitHub</button>' : ''}</div>
                ${st.ftps.available ? `<div class="form-grid one-column" data-pub-pane="ftps"><p class="sw-hint">Ton hébergeur (OVH, o2switch, Infomaniak…) te donne un serveur FTP. La connexion est toujours chiffrée (FTPS) et son certificat vérifié : un serveur sans chiffrement est refusé.</p>
                    <label>${i18n('Serveur')}<input type="text" name="host" maxlength="253" spellcheck="false" value="${esc(st.ftps.host)}" placeholder="ftp.mon-hebergeur.fr"></label>
                    <label>${i18n('Port')}<input type="number" name="port" min="1" max="65535" value="${Number(st.ftps.port) || 21}"></label>
                    <label>${i18n('Identifiant')}<input type="text" name="user" maxlength="120" spellcheck="false" autocomplete="off" value="${esc(st.ftps.user)}"></label>
                    <label>${i18n('Mot de passe')}<input type="password" name="pass" autocomplete="off" placeholder="${st.ftps.has_password ? 'Gardé sur cet ordinateur (laisse vide pour le garder)' : ''}"></label>
                    <label>${i18n('Dossier du site sur le serveur')}<input type="text" name="dir" maxlength="200" spellcheck="false" value="${esc(st.ftps.dir || '/www/')}"></label>${st.ftps.has ? '<button type="button" class="button small secondary" data-pub-forget="ftps">× Oublier cet accès FTP</button>' : ''}</div>` : '<p class="sw-hint">FTP sécurisé : pas disponible avec le PHP de cet ordinateur.</p>'}
                ${ext.siteAvb?.pubPanes?.(st, this) || ''}
                <div data-pub-out></div>`;
            let tab = last;
            ext.openDialog({eyebrow: 'MON SITE WEB', title: '📤 Publier en ligne', wide: true, submitLabel: '📤 Publier le site', body,
                onOpen: d => {
                    const show = t => { tab = t; d.querySelectorAll('[data-pub-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.pubTab === t)); d.querySelectorAll('[data-pub-pane]').forEach(p => { p.hidden = p.dataset.pubPane !== t; }); };
                    show(tabs.some(([k]) => k === tab) ? tab : 'netlify');
                    ext.siteAvb?.pubOpen?.(d, st, this); // 🔁 journal, ↶ publication d'avant, 🌐 nom de domaine
                    d.addEventListener('click', async e => {
                        const t = e.target.closest('[data-pub-tab]'); if (t) { e.preventDefault(); show(t.dataset.pubTab); setPref('publish', t.dataset.pubTab); return; }
                        if (e.target.closest('[data-sw-ffhelp]')) { e.preventDefault(); ffHelp(); return; } // 🎬 🎧 installer FFmpeg (vidéos et sons avec leurs infos cachées)
                        const f = e.target.closest('[data-pub-forget]'); if (!f) return; e.preventDefault();
                        try { await post('website_publish_settings', {provider: f.dataset.pubForget, forget: true}); f.remove(); toast('Oublié : il faudra le coller de nouveau pour publier.', 'success'); } catch (err) { toast(err.message, 'error'); }
                    });
                },
                onSubmit: async form => {
                    const v = n => form.elements[n]?.value?.trim() || '';
                    const out = form.querySelector('[data-pub-out]'); out.innerHTML = '';
                    const body2 = {id: this.id, provider: tab};
                    if (tab === 'netlify') { if (v('token_netlify')) body2.token = v('token_netlify'); else if (!st.netlify.has_token) return U.fail(form.elements.token_netlify, '⛔ Colle ton jeton Netlify.'); }
                    if (tab === 'github') { if (v('token_github')) body2.token = v('token_github'); else if (!st.github.has_token) return U.fail(form.elements.token_github, '⛔ Colle ton jeton GitHub.'); if (!/^([A-Za-z0-9-]{1,39}\/)?[A-Za-z0-9_.-]{1,100}$/.test(v('repo'))) return U.fail(form.elements.repo, '⛔ Le dépôt s’écrit « nom » ou « compte/nom », sans espace.'); body2.repo = v('repo'); }
                    if (tab === 'ftps') {
                        if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v('host'))) return U.fail(form.elements.host, '⛔ Donne le nom du serveur (exemple : ftp.mon-hebergeur.fr).');
                        if (!v('user')) return U.fail(form.elements.user, '⛔ Donne l’identifiant FTP.');
                        if (!v('pass') && !st.ftps.has_password) return U.fail(form.elements.pass, '⛔ Donne le mot de passe FTP.');
                        Object.assign(body2, {host: v('host'), port: Number(v('port')) || 21, user: v('user'), pass: v('pass'), dir: v('dir') || '/'});
                    }
                    if (ext.siteAvb?.pubBody && ext.siteAvb.pubBody(tab, form, st, body2) === false) return false; // 🗄️ WebDAV, SFTP
                    setPref('publish', tab);
                    out.innerHTML = U.spinner ? U.spinner('J’envoie le site…') : '…';
                    try {
                        const r = await post('website_publish', body2), res = r.result || r;
                        ['token_netlify', 'token_github', 'pass', 'dav_pass', 'sftp_key'].forEach(n => { if (form.elements[n]) form.elements[n].value = ''; });
                        const avWarn = res.av_note ? U.notice('warn', i18n(res.av_note)) + (!res.av_ffmpeg && ffHelpOk() ? `<p>${ffHelpButton()}</p>` : '') : ''; // 🎬 🎧 vidéos et sons partis avec leurs infos cachées
                        out.innerHTML = avWarn + U.notice('ok', res.url ? i18n('Ton site est en ligne ({n} fichiers). Il peut falloir une minute avant qu’il s’affiche.', {n: res.files}) : i18n('Ton site est envoyé ({n} fichiers).', {n: res.files})) + (res.url ? `<p><a class="button small" href="${esc(res.url)}" target="_blank" rel="noopener noreferrer">${i18n('↗ Ouvrir {url}', {url: esc(res.url)})}</a></p>` : '');
                        const cancel = form.querySelector('.modal-actions [data-h-close]'); if (cancel) cancel.textContent = i18n('Fermer');
                        ext.siteAvb?.pubDone?.(form, res, this); // 🔁 envoyés, inchangés, effacés ; le journal
                        toast('📤 Site publié.', 'success');
                    } catch (e) {
                        out.innerHTML = U.notice('error', e.message);
                        if (/jeton/i.test(e.message)) U.fail(form.elements[tab === 'github' ? 'token_github' : 'token_netlify'] || form.elements.pass, `⛔ ${e.message}`);
                    }
                    return false;
                }});
        }
        async close() {
            if (this._saving) await this._saving;
            if (this.dirty && !await A().confirmBox('Les changements faits depuis le dernier enregistrement seront perdus.', {title: 'Fermer sans enregistrer ?', okLabel: 'Fermer sans enregistrer', danger: true})) return;
            window.removeEventListener('message', this.onMsg); document.removeEventListener('keydown', this.onDocKey, true); this.ro?.disconnect();
            this.dlg.close(); this.dlg.remove(); this.closed = true;
            if (ext.siteWeb.current === this) ext.siteWeb.current = null;
            this.ctx.onClose?.();
        }
    }

    /* ═════ Ouvrir, créer, modèles ═════ */
    async function openSite(ctx = {}) {
        if (!K() || !CODE()) return toast('Mon site web n’est pas chargé : recharge la page.', 'error');
        let id = 0, name = ctx.name || 'Mon site', data = ctx.data || null, rev = '';
        if (ctx.id) { try { const r = await api('website', {id: ctx.id}); id = r.id; name = r.name; data = r.data; rev = r.rev; } catch (e) { return toast(e.message, 'error'); } }
        return new Editor({...ctx, id, name, data, rev, dirty: !!ctx.data && !ctx.id}).open();
    }
    /** choisir un ou des fichiers (ou un dossier entier) */
    const pickFiles = (accept = '', multiple = false, folder = false) => new Promise(res => {
        const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = multiple || folder; if (folder) { i.webkitdirectory = true; i.setAttribute('webkitdirectory', ''); }
        i.addEventListener('change', () => res([...(i.files || [])])); i.addEventListener('cancel', () => res([])); i.click();
    });
    const readData = file => new Promise((res, no) => { if (file.size > 750000) return no(new Error(`« ${file.name} » est trop lourde (750 Ko au plus pour une image du site ; les photos de ta généalogie passent par ＋ Blocs → Image).`)); const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => no(new Error(i18n('« {name} » illisible.', {name: file.name}))); r.readAsDataURL(file); });
    const readText = file => new Promise((res, no) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => no(new Error(i18n('« {name} » illisible.', {name: file.name}))); r.readAsText(file); });
    /** 📂 Ouvrir un dossier : un site déjà fait (pages .html / .php, CSS, JS, morceaux PHP, images) devient un site de l'app.
     *  Les pages à la racine deviennent des pages ; le reste devient des fichiers du site, à leur chemin. Rien n'est envoyé ailleurs. */
    async function importFolder(ctx = {}, given = null) {
        const all = given || await pickFiles('', true, true); if (!all.length) return;
        const rel = f => String(f.webkitRelativePath || f.relPath || f.name).replace(/\\/g, '/');
        const first = rel(all[0]).split('/')[0], strip = all.every(f => rel(f).split('/').length > 1 && rel(f).split('/')[0] === first);
        const folderName = strip ? first : 'Mon site';
        const skipped = [], pages = [], files = [], seen = new Set(); let css = null, js = null, total = 0;
        const INC = /^(includes?|inc|partials?|templates?|parts?|components?)\//;
        const list = all.map(f => ({f, path: (strip ? rel(f).split('/').slice(1).join('/') : rel(f))})).filter(x => x.path && !x.path.split('/').some(s => s.startsWith('.') || s === 'node_modules' || s === 'vendor' || s === '__MACOSX'));
        const mainCss = list.find(x => /^(css\/)?(style|styles|main)\.css$/i.test(x.path)) || (list.filter(x => /\.css$/i.test(x.path)).length === 1 ? list.find(x => /\.css$/i.test(x.path)) : null);
        const mainJs = list.find(x => /^(js\/)?(script|scripts|main|app)\.js$/i.test(x.path)) || (list.filter(x => /\.js$/i.test(x.path)).length === 1 ? list.find(x => /\.js$/i.test(x.path)) : null);
        const refs = new Map(); // fichier css/js → pages qui le lient
        for (const {f, path} of list) {
            const e = extOf(path); let p = cleanPath(path); if (p.startsWith('images/')) p = 'img/' + p.slice(7); // « images/ » : réservé aux images de ta généalogie à l'export
            if (!TEXT_EXT.includes(e) && !IMG_EXT.includes(e)) { skipped.push(`${path} (format)`); continue; }
            if (f.size > 1000000) { skipped.push(`${path} (plus de 1 Mo)`); continue; }
            if (IMG_EXT.includes(e)) { try { const url = await readData(f); total += url.length; if (total > 8000000) { skipped.push(`${path} (8 Mo en tout au plus)`); continue; } files.push({path: p, kind: 'image', content: url, pages: []}); } catch (err) { skipped.push(`${path} (${err.message.replace(/^« [^»]+ » /, '')})`); } continue; }
            const text = await readText(f).catch(() => null); if (text === null) { skipped.push(`${path} (illisible)`); continue; }
            if (mainCss && path === mainCss.path) { css = text; continue; }
            if (mainJs && path === mainJs.path) { js = text; continue; }
            if ((e === 'html' || e === 'htm' || e === 'php') && !p.includes('/') && !INC.test(p)) {
                const base = p.replace(/\.[a-z]+$/, ''), isPhp = e === 'php';
                let body = text, title = '', desc = '';
                const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text); if (t) title = t[1].replace(/<[^>]*>/g, '').trim();
                const dm = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(text); if (dm) desc = dm[1];
                const head = (/<head[^>]*>([\s\S]*?)<\/head>/i.exec(text) || [])[1] || '';
                for (const m of (head + text).matchAll(/<(?:link[^>]+href|script[^>]+src)=["']([^"'#?]+)/gi)) { const r = cleanPath(m[1].replace(/^\.\//, '')); if (!refs.has(r)) refs.set(r, new Set()); refs.get(r).add(base === 'index' ? 'index' : slugOf(base)); }
                const b = /<body[^>]*>([\s\S]*)<\/body>/i.exec(text); if (b) body = b[1];
                else if (/<html[\s>]/i.test(text)) body = text.replace(/[\s\S]*?<\/head>/i, '').replace(/<\/?html[^>]*>/gi, '');
                if (isPhp && b) { const pre = text.slice(0, text.search(/<!doctype|<html/i)); if (/<\?php/i.test(pre)) body = pre.trim() + '\n' + body; } // le PHP d'avant le <!doctype> (sessions, include…) reste
                body = body.replace(/<script[^>]+src=["']([^"']+)["'][^>]*><\/script>\s*/gi, (m, src) => (list.some(x => cleanPath(x.path) === cleanPath(src.replace(/^\.\//, ''))) ? '' : m)); // les scripts du site sont liés tout seuls
                pages.push({name: title || base.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()), base, slug: base === 'index' ? 'index' : slugOf(base), ext: isPhp ? 'php' : 'html', title, desc, html: body.trim() + '\n', home: base === 'index'});
                continue;
            }
            if (seen.has(p)) continue; seen.add(p);
            files.push({path: p, kind: kindOfExt(e), content: text, pages: []});
        }
        if (!pages.length) return toast('Aucune page (.html ou .php) à la racine de ce dossier : est-ce bien le dossier du site ?', 'error');
        pages.sort((a, b) => (b.home ? 1 : 0) - (a.home ? 1 : 0)); // index d'abord : la page d'accueil
        // une page dont le nom de fichier change (Mon_Page.html → mon-page.html) : les liens vers elle suivent
        pages.filter(x => x.slug !== x.base).forEach(x => { const re = new RegExp(`(href\\s*=\\s*["'](?:\\./)?)${x.base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(html?|php)(?=[#"'?])`, 'gi');
            pages.forEach(y => { y.html = y.html.replace(re, `$1${x.slug}.${x.ext}`); }); files.forEach(f => { if (f.kind === 'html' || f.kind === 'php') f.content = f.content.replace(re, `$1${x.slug}.${x.ext}`); }); });
        const slugs = pages.map(x => x.slug);
        files.forEach(f => { if (f.kind !== 'css' && f.kind !== 'js') return; const on = [...(refs.get(f.path) || [])].filter(s => slugs.includes(s)); f.pages = on.length && on.length < pages.length ? on : []; });
        // les images rangées de « images/ » vers « img/ » : les adresses suivent (pages, feuilles, morceaux)
        const moved = p => files.some(f => f.kind === 'image' && f.path === p);
        const fixImg = t => (typeof t === 'string' ? t.replace(/(^|[\s"'(=/])images\/([a-z0-9\-_./]+)/gi, (m, a, r) => (moved('img/' + r.toLowerCase()) ? `${a}img/${r.toLowerCase()}` : m)) : t);
        pages.forEach(x => { x.html = fixImg(x.html); }); files.forEach(f => { if (f.kind !== 'image') f.content = fixImg(f.content); }); css = fixImg(css);
        const b = blankSite();
        const data = {...b, settings: {...b.settings, title: pages[0].title || folderName, tpl: 'import'}, css: css ?? '', js: js ?? '', pages: pages.map(({home, base, ...x}) => ({...x, id: newId()})), files: files.map(f => ({...f, id: `f${newId().slice(1)}`}))};
        const ed = await openSite({...ctx, data, name: folderName});
        toast(`📂 ${skipped.length ? i18n('« {name} » : {pages}, {files} ; laissé de côté : {list}. Enregistre (💾) pour le garder.', {name: folderName, pages: plural(pages.length, 'page'), files: plural(files.length + (css !== null) + (js !== null), 'fichier'), list: skipped.slice(0, 4).join(', ') + (skipped.length > 4 ? '…' : '')}) : i18n('« {name} » : {pages}, {files}. Enregistre (💾) pour le garder.', {name: folderName, pages: plural(pages.length, 'page'), files: plural(files.length + (css !== null) + (js !== null), 'fichier')})}`, skipped.length ? 'info' : 'success');
        return ed;
    }
    /** ⤒ Importer un site (.zip) : le zip est ouvert ici (LCNDA_SHEET.unzip : tailles bornées, bombe zip refusée, « ../ » et
     *  chemins absolus jamais lus), puis comme 📂 Ouvrir un dossier ; à l'enregistrement, lib/website.php revérifie chaque chemin. */
    async function importZip(ctx = {}, given = null) {
        const S = window.LCNDA_SHEET; if (!S?.unzip) return toast(i18n('L’ouverture des fichiers .zip n’est pas chargée : recharge la page.'), 'error');
        const [file] = given ? [given] : await pickFiles('.zip,application/zip'); if (!file) return null;
        if (file.size > 40 * 1048576) { toast(i18n('« {name} » est trop gros (40 Mo au plus).', {name: file.name}), 'error'); return null; }
        let z; try { z = await S.unzip(await file.arrayBuffer(), {maxTotal: 80 * 1048576, maxEntry: 8 * 1048576, maxEntries: 3000, maxFile: 40 * 1048576}); } catch (e) { toast(`${file.name} : ${e.message}`, 'error'); return null; }
        const files = [];
        for (const name of z.names) {
            if (name.endsWith('/') || files.length >= 2000) continue;
            let bytes; try { bytes = await z.read(name); } catch (e) { toast(`${name} : ${e.message}`, 'error'); return null; }
            if (!bytes) continue; const f = new File([bytes], name.split('/').pop() || 'fichier'); Object.defineProperty(f, 'relPath', {value: name}); files.push(f);
        }
        if (z.refused.length) toast(i18n('Pas lus (chemin qui sort du dossier : « ../ » ou absolu) : {list}', {list: z.refused.slice(0, 4).join(', ') + (z.refused.length > 4 ? '…' : '')}), 'error');
        if (!files.length) { toast(i18n('Ce .zip est vide.'), 'error'); return null; }
        return importFolder({...ctx, name: ctx.name}, files);
    }
    async function chooseTemplate(ctx = {}) {
        const k = K();
        ext.openDialog({eyebrow: 'MON SITE WEB', title: '＋ Nouveau site : par où commencer ?', wide: true, submitLabel: 'Fermer',
            body: `<p class="muted">Choisis un modèle : tu pourras tout changer ensuite, en glissant des blocs ou dans le code.</p><div class="sw-tpls">${k.TEMPLATES.map(t => `<button type="button" class="sw-tpl" data-tpl="${t.key}"><span class="sw-tpl-ico" aria-hidden="true">${t.icon}</span><b>${esc(t.name)}</b><small>${esc(t.hint)}</small></button>`).join('')}</div>`,
            onOpen: d => d.addEventListener('click', async e => {
                const b = e.target.closest('[data-tpl]'); if (!b) return; d.close();
                try { const t = k.TEMPLATES.find(x => x.key === b.dataset.tpl); const data = await t.make(); if (!data) return; return openSite({...ctx, data, name: data.settings?.title || t.name}); } catch (err) { toast(err.message, 'error'); }
            }), onSubmit: () => {}});
    }
    /* ═════ 📤 Recevoir ce qu'un autre outil envoie (heritage-envoyer.js → « 🌐 Sur une page de mon site… ») ═════ */
    const RECEIVE_BLOCK = {image: 'image', video: 'video', audio: 'audio', text: 'document', svg: 'drawing', diagram: 'diagram'}; // diagram : 🖌 une Carte à dessiner qui reste liée (heritage-carte-libre-export.js)
    const RECEIVE_WHAT = {image: 'L’image', video: 'La vidéo', audio: 'Le son', text: 'Le texte', svg: 'Le dessin', diagram: 'La carte'};
    /** un petit menu qui rend la valeur choisie (rien si on le ferme) */
    const menuPick = (anchor, title, items) => new Promise(res => { const U = UI(); if (!U?.menuAt) { res(items.find(x => x !== '-')?.value); return; } U.menuAt(anchor || document.body, items.map(it => (it === '-' ? it : {...it, run: () => res(it.value)})), {title}); });
    /**
     * ext.siteReceive({type: 'image'|'video'|'audio'|'text'|'svg'|'diagram', media, html, svg, diagram: {id, name}, name}, {anchor}) : demande quel site (ou un
     * nouveau) puis quelle page (ou une nouvelle), pose le bon bloc à la fin de la page (avant le pied de page), enregistre, ouvre
     * le site sur cette page ; « ↶ Annuler » remet la page (et retire la page ou le site créés pour l'occasion).
     */
    async function siteReceive(payload = {}, {anchor = null} = {}) {
        const k = K(); if (!k || !CODE()) { toast(i18n('Mon site web n’est pas chargé : recharge la page.'), 'error'); return null; }
        const type = String(payload?.type || ''), key = RECEIVE_BLOCK[type];
        if (!key) { toast(i18n('Mon site web ne sait pas recevoir ça.'), 'error'); return null; }
        const name = String(payload.name || '').trim().slice(0, 120);
        // ce que le bloc reçoit (vérifié et nettoyé avant toute question)
        let o;
        if (type === 'image' || type === 'video' || type === 'audio') {
            const m = payload.media; if (!m?.filename) { toast(i18n('Rien à envoyer.'), 'error'); return null; }
            o = {m: {id: Number(m.id) || 0, filename: String(m.filename), title: String(m.title || name || '')}};
            if (type === 'audio' && payload.html) o.trHtml = k.cleanDocHtml(payload.html);
        } else if (type === 'text') {
            const html = k.cleanDocHtml(payload.html); if (!html) { toast(i18n('Ce texte est vide.'), 'error'); return null; }
            o = {html, name};
        } else if (type === 'diagram') { // un diagramme enregistré (une Carte à dessiner) : redessiné à chaque ouverture du site, figé à l'export
            const id = Number(payload.diagram?.id) || 0; if (!id) { toast(i18n('Rien à envoyer.'), 'error'); return null; }
            o = {d: {id, name: String(payload.diagram?.name || name || i18n('Carte')).slice(0, 120)}};
        } else {
            const svg = k.cleanSvg(payload.svg, {name}); if (!svg) { toast(i18n('Ce n’est pas un dessin SVG lisible.'), 'error'); return null; }
            o = {svg, name};
        }
        // 1. quel site ?
        let sites = []; try { sites = (await api('websites')).items || []; } catch (e) { toast(e.message, 'error'); return null; }
        const cur = ext.siteWeb.current && !ext.siteWeb.current.closed ? ext.siteWeb.current : null, last = Number(pref('receiveSite', 0)) || 0;
        const rank = x => (cur && Number(x.id) === cur.id ? 0 : Number(x.id) === last ? 1 : 2);
        const list = sites.slice().sort((a, b) => rank(a) - rank(b)).slice(0, 30);
        const siteItems = list.map(x => ({icon: '🌐', label: x.name || i18n('Mon site'), help: [x.info?.pages ? plural(x.info.pages, 'page') : '', cur && Number(x.id) === cur.id ? i18n('ouvert') : Number(x.id) === last ? i18n('la dernière fois') : ''].filter(Boolean).join(' · '), value: Number(x.id)}));
        if (cur && !cur.id) siteItems.unshift({icon: '🌐', label: cur.name, help: i18n('ouvert, pas encore enregistré'), value: 'current'});
        const sid = await menuPick(anchor, i18n('{what} : sur quel site ?', {what: i18n(RECEIVE_WHAT[type])}), [...siteItems, ...(siteItems.length ? ['-'] : []), {icon: '＋', label: i18n('Un nouveau site'), value: 'new'}]);
        if (sid == null) return null;
        // 2. le site ouvert dans l'éditeur (on ferme celui qui était ouvert, s'il en faut un autre)
        let ed = null, newSite = false;
        if (sid === 'current' || (cur && sid === cur.id)) ed = cur;
        else {
            if (cur) { await cur.close(); if (!cur.closed) return null; }
            if (sid === 'new') { newSite = true; ed = await openSite({data: blankSite(), name: name || i18n('Mon site')}); }
            else ed = await openSite({id: sid});
        }
        if (!ed || ed.closed) return null;
        if (typeof sid === 'number') setPref('receiveSite', sid);
        // 3. quelle page ?
        const pages = ed.site.pages;
        const pi = await menuPick(ed.$('select[data-sw-page]') || ed.$('.sw-bar'), i18n('Sur quelle page ?'), [...pages.map((p, i) => ({icon: '📄', label: p.name, checked: i === ed.pageIdx, value: i})), '-', {icon: '＋', label: i18n('Une nouvelle page…'), value: 'new'}]);
        if (pi == null) return null;
        const before = JSON.parse(JSON.stringify(ed.site.pages)), beforeIdx = ed.pageIdx;
        if (pi === 'new') {
            const n = await A().askText({title: i18n('📄 Nouvelle page'), message: i18n('Le nom de la page (il apparaît dans le menu) :'), value: name || '', okLabel: i18n('Créer la page')}); if (!n?.trim()) return null;
            if (!await ed.addPage({name: n.trim(), bare: true})) return null;
        } else if (pi !== ed.pageIdx) ed.goPage(pi);
        // 4. le bloc, à la fin de la page
        const b = k.BLOCKS.find(x => x.key === key), r = k.insertHtml(ed.page().html, b.html({title: ed.site.settings.title}, o), {});
        ed.page().html = r.html; ed.changed(true);
        if (ed.codeTab === 'html') ed.code.value = ed.page().html;
        ed.sel = r.path ? {path: r.path, tag: '', cls: '', id: '', name: b.label} : null;
        ed.pushHtml(); ed.hist.commit();
        if (r.path) setTimeout(() => ed.post({type: 'select', path: r.path, report: true}), 160);
        const id = await ed.save({quiet: true}), pageName = ed.page().name, pageIdx = ed.pageIdx, rev0 = ed.rev, all = () => JSON.stringify({...ed.site, frozen: undefined}), after = all();
        if (!id) return null;
        A().undoToast?.(i18n('{what} est sur la page « {page} » de « {site} »', {what: i18n(RECEIVE_WHAT[type]), page: pageName, site: ed.name}), {undo: async () => {
            const cur2 = ed.closed ? await api('website', {id}) : null; // le site a changé depuis (ou un nouveau site a grandi) : on ne le remet pas comme avant, on ne le retire pas
            if (cur2 ? cur2.rev !== rev0 : all() !== after) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil'));
            try {
                if (newSite) { if (!ed.closed) { ed.dirty = false; await ed.close(); } await post('delete_website', {id}); return toast(i18n('Site retiré.')); }
                if (!ed.closed) { ed.site.pages = JSON.parse(JSON.stringify(before)); ed.pageIdx = clamp(beforeIdx, 0, ed.site.pages.length - 1); ed.sel = null; ed.afterRestore(); ed.hist.commit(); await ed.save({quiet: true}); return; }
                const data = {...cur2.data, pages: before};
                await post('save_website', {id, name: cur2.name, data, rev: cur2.rev});
            } catch (e) { toast(e.message, 'error'); }
        }});
        return {id, page: pageIdx, editor: ed};
    }
    ext.siteReceive = siteReceive;

    ext.siteWeb = {Editor, open: openSite, chooseTemplate, importFolder, importZip, normalizeSite, blankSite, themeCss, current: null};
    ext.openWebsite = openSite;

    /* ═════ Dans 🛠️ Outils de modification ═════ */
    const mini = d => { const c = (d.info?.colors || []).map(x => (/^#[0-9a-f]{6}$/i.test(x) ? x : '#888888')); return `<span class="sw-mini" style="--a:${c[0] || '#7a2a2a'};--b:${c[1] || '#fbf8f3'};--c:${c[2] || '#c8a45c'}"><i></i><b>${esc(d.info?.head || d.name)}</b><i></i><i></i></span>`; };
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'website', icon: '🌐', label: 'Mon site web', what: 'site',
        load: async () => ((await api('websites')).items || []).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: mini(d), info: [plural(d.info?.pages || 1, 'page'), d.info?.blocks ? plural(d.info.blocks, 'bloc') + ' de la base' : '', d.info?.js ? 'JS' : ''].filter(Boolean).join(' · ')})),
        open: (id, again) => openSite({id, onSaved: again, onClose: again}),
        create: again => chooseTemplate({onSaved: again, onClose: again}),
        rename: (id, name) => post('rename_website', {id, name}),
        remove: async id => { const r = await post('delete_website', {id}), site = (r?.result || r)?.site; if (!site) return null; const o = {undo: async () => { const x = (await post('restore_website', {site}))?.result; o.restoredId = Number(x?.id) || 0; return x; }}; return o; }, undo: true, // ↶ Annuler : le site revient avec ses versions
        get createLabel() { return i18n('＋ Nouveau site', {ctx: 'web'}); }});
})();
