/* LCNDA — 🖌 Carte à dessiner, vague 2 : OUTILS, DONNÉES et CALENDRIERS (maquette docs/design/cartes-qgis.html, vue F).
 *  Se branche sur le moteur (heritage-carte-libre.js) par son API : registerTool, registerSource, onOpen, addHook (filter, styler,
 *  overlay, prepare, panel, command, layerAction, draw), collect, breaks, familyPoints.
 *
 *  · 🧰 Outils : 📏 zone « à moins de X km » d'un lieu (ou du centre, ou de coordonnées) ; 🧩 réunir des communes en un territoire
 *    (les traits communs disparaissent ; « ＋ les voisines ») ; ✂️ découper un calque par une zone ou par le cadre (dedans / dehors,
 *    réversible) ; ⏳ animation dans le temps (curseur ▶ sous la carte, cumul ou fenêtre de N ans) reliée au 🎞 Studio d'animation
 *    (la sorte « cartelibre » reçoit time.range / time.at, comme les diagrammes datés).
 *  · « ＋ Ajouter des données » (sous la liste des calques), trois origines :
 *      🌳 Ma généalogie (source « clo-genea ») : événements, personnes ou lieux ; patronyme, branche, période, type d'acte, métier ;
 *         vivantes / peut-être vivantes / confidentielles masquées (api cl_hidden, même règle que l'export) ;
 *      🧰 Données de l'app (source « clo-liste ») : toute liste du moteur commun (ext.dataListsEngine) qui a geo(), mêmes filtres
 *         période et « autour de … à N km » ; pas installée → « 📦 Installer » (l'installateur de la liste elle-même) ;
 *      📄 Fichiers, lus sur l'ordinateur (rien ne part) : GeoJSON, Shapefile (.zip, Lambert-93 / WGS84 / Web Mercator), GPX, KML / KMZ,
 *         CSV / TSV / XLSX / ODS (lecteur commun LCNDA_SHEET : bornes de taille, bombe zip, pas d'eval) et tableau collé ; colonnes
 *         latitude / longitude OU commune / code INSEE / adresse → rattachées aux contours des communes (fond de l'app) ; colonne de date
 *         avec son calendrier d'origine (converti en grégorien) ; plusieurs fichiers d'un coup (un calque chacun, ou « Réunir en un
 *         seul calque » si mêmes colonnes) ; avertissement doux si c'est lourd ; données simplifiées pour tenir dans la carte.
 *    Chaque calque de données : symboles, points (proportionnels…), chaleur, hexagones ou zones colorées par valeur (classes calculées
 *    par breaks() ou à intervalles égaux, dégradés, catégories, légende toute seule), taille selon une valeur, étiquettes, filtres.
 *  · 📅 Calendrier (carte : spec.calendar = {cal, double, asWritten} ; calque : style.calendar) : tous les calendriers du convertisseur
 *    de l'app (LCNDA_APP.converterCalendarOptions, calendarYmdToJdn, formatCalendarByType) ; double date ; date telle qu'écrite.
 *    Les dates restent enregistrées en grégorien. Animation : note ↗ sur le passage au grégorien des pays des données.
 *  API : window.LCNDA_EXT.carteLibreOutils = {readFile(nom, octets), parseGeoJSON, parseGPX, parseKML, parseShapefileZip, parseTable,
 *        tableToFC, buildLayers, dissolve, circle, clipFC, fmtDate, yearLabel, calendars, SWITCH, switchOf, lambert93ToWgs84, openAdd}
 *  Textes : assets/i18n/src/carte-libre-outils.tsv. Essai : tests/test-carte-libre-outils.js. Styles : assets/css/carte-libre-outils.css.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const C = () => ext.carteLibre;
    const SH = () => root.LCNDA_SHEET;
    const G = () => ext.diagramCartes;
    const E = () => ext.dataListsEngine;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").trim();
    const toast = (m, k) => A().toast?.(m, k);
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    const extLink = (url, txt = '↗') => (UI().extLink ? UI().extLink(url, txt, {cls: 'cl-link'}) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${txt === '↗' ? '↗' : `↗ ${esc(txt)}`}</a>`);
    let seq = 0;
    const uid = p => `${p}${Date.now().toString(36).slice(-4)}${(++seq).toString(36)}`;
    const LIM = {fileBytes: 60 * 1048576, features: 200000, fields: 40, text: 20000 /* signes par case ; au-delà : coupé, et dit */, textTight: 400 /* si un calque dépasse son poids */, layerBudget: 12 * 1048576, layerHard: 100 * 1048576 /* au-delà seulement, des éléments sont laissés de côté (et dit) */, /* les lignes sont rangées à part (heritage-cartes-separees.js) : plus de limite à 1,5 Mo par carte */ heavyFeatures: 20000, heavyBytes: 15 * 1048576, rows: 100000};
    const PAL = ['#1d6fb8', '#d7301f', '#2a9d8f', '#7b4bb7', '#e8590c', '#d8468b', '#6b6b6b', '#f2a900', '#0f766e', '#8a5a2b'];

    /* ═════════════ 📅 Calendriers : ceux du convertisseur de l'app (app.js), rien de recopié ═════════════ */
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const calendars = () => (Array.isArray(A().converterCalendarOptions) && A().converterCalendarOptions.length ? A().converterCalendarOptions : [['gregorian', 'Grégorien'], ['julian', 'Julien']]);
    const calName = k => T((calendars().find(c => c[0] === k) || [, k])[1]);
    // (sans l'app — essais dans Node — seulement grégorien et julien, les deux formules du jour julien)
    const gToJ = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
    const jToG = j => { const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4), d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return {year: 100 * b + d - 4800 + Math.floor(m / 10), month: m + 3 - 12 * Math.floor(m / 10), day: e - Math.floor((153 * m + 2) / 5) + 1}; };
    const jToJul = j => { const c = j + 32082, d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return {year: d - 4800 + Math.floor(m / 10), month: m + 3 - 12 * Math.floor(m / 10), day: e - Math.floor((153 * m + 2) / 5) + 1}; };
    const julToJ = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083; };
    const jdnOf = (y, m, d) => (A().gregorianToJdn ? A().gregorianToJdn(y, m, d) : gToJ(y, m, d));
    /** une date (an, mois, jour) d'un calendrier → {y, m, d} grégorien ; null si impossible */
    function toGregorian(cal, y, m, d) {
        if (!y) return null; if (!cal || cal === 'gregorian') return {y, m, d};
        let j = null;
        try { j = A().calendarYmdToJdn ? A().calendarYmdToJdn(cal, y, m || 1, d || 1) : cal === 'julian' ? julToJ(y, m || 1, d || 1) : null; } catch (_) { j = null; }
        if (!j) return null; const g = A().jdnToGregorian ? A().jdnToGregorian(j) : jToG(j);
        return {y: g.year, m: m ? g.month : 0, d: d ? g.day : 0};
    }
    const dayTxt = (y, m, d) => `${d === 1 ? T('1er') : d} ${T(MOIS[m - 1])} ${y}`;
    /** le texte d'un jour julien dans un calendrier (formatCalendarByType de l'app ; julien et grégorien en toutes lettres) */
    function calText(j, cal) {
        if (cal === 'gregorian') { const g = A().jdnToGregorian ? A().jdnToGregorian(j) : jToG(j); return dayTxt(g.year, g.month, g.day); }
        if (cal === 'julian') { const g = A().jdnToJulian ? A().jdnToJulian(j) : jToJul(j); return dayTxt(g.year, g.month, g.day); }
        try { const t = A().formatCalendarByType?.(j, cal); return t && !/^(Hors|avant|après)/i.test(t) ? t : ''; } catch (_) { return ''; }
    }
    const yearPart = (t, cal) => { if (!t) return ''; if (cal === 'maya' || cal === 'roman') return t; let m = t.match(/\ban [IVXLCDM]+\b/); if (m) return m[0]; m = t.match(/\d{3,4}\/\d{2}\b/); if (m) return m[0];
        m = t.match(/an \d+ de l’ère .+$/); if (m) return m[0]; m = t.match(/\ban \d+\b/); if (m) return m[0]; const all = t.match(/\d{3,5}/g); return all ? all[all.length - 1] : t; };
    const calShort = cal => calName(cal).replace(/\s*\(.*\)$/, '').toLowerCase();
    /** une date grégorienne {y, m?, d?, text?} → le texte pour l'affichage ; o = {cal, double, asWritten} (réglage de la carte ou du calque) */
    function fmtDate(p, o = {}) {
        if (!p || !p.y) return p?.text || '';
        if (o.asWritten && p.text) return String(p.text);
        const cal = o.cal || 'gregorian';
        if (!p.m || !p.d) { // une année seule : à peu près dans les calendriers qui ne commencent pas au 1er janvier
            if (cal === 'gregorian' || cal === 'julian') return o.double && cal === 'gregorian' ? String(p.y) : String(p.y);
            const t = yearPart(calText(jdnOf(p.y, 7, 1), cal), cal); if (!t) return String(p.y);
            return o.double ? `${p.y} / ≈ ${t} (${calShort(cal)})` : `≈ ${t}`;
        }
        const j = jdnOf(p.y, p.m, p.d), g = dayTxt(p.y, p.m, p.d);
        if (cal === 'gregorian') return o.double && p.y < 1923 ? `${g} / ${calText(j, 'julian')} (${calShort('julian')})` : g;
        const c = calText(j, cal); if (!c) return g;
        return o.double ? `${g} / ${c} (${calShort(cal)})` : c;
    }
    /** l'année du curseur dans le calendrier choisi */
    const yearLabel = (y, o = {}) => { if (!Number.isFinite(y)) return ''; y = Math.round(y); if (!o.cal || o.cal === 'gregorian' || o.cal === 'julian') return String(y); const t = yearPart(calText(jdnOf(y, 7, 1), o.cal), o.cal); return t ? (o.double !== false ? `${y} · ${t} (${calShort(o.cal)})` : t) : String(y); };
    /** le passage au calendrier grégorien selon les pays (premier jour grégorien) — source ↗ ; dates des provinces parfois différentes */
    const SWITCH_URL = 'https://fr.wikipedia.org/wiki/Passage_du_calendrier_julien_au_calendrier_gr%C3%A9gorien';
    const SWITCH = [
        ['Italie', [1582, 10, 15], ['italie', 'italy', 'it', 'ita', 'etats pontificaux']], ['Espagne', [1582, 10, 15], ['espagne', 'spain', 'es', 'esp']], ['Portugal', [1582, 10, 15], ['portugal', 'pt', 'prt']],
        ['Pologne', [1582, 10, 15], ['pologne', 'poland', 'pl', 'pol']], ['France', [1582, 12, 20], ['france', 'fr', 'fra']], ['Belgique', [1583, 1, 1], ['belgique', 'belgium', 'be', 'bel']],
        ['Pays-Bas (Hollande)', [1583, 1, 1], ['pays-bas', 'pays bas', 'netherlands', 'nl', 'nld', 'hollande']], ['Luxembourg', [1583, 1, 1], ['luxembourg', 'lu', 'lux']], ['Autriche', [1584, 1, 17], ['autriche', 'austria', 'at', 'aut']],
        ['Suisse (cantons catholiques)', [1584, 1, 22], ['suisse', 'switzerland', 'ch', 'che']], ['Hongrie', [1587, 11, 1], ['hongrie', 'hungary', 'hu', 'hun']],
        ['Allemagne (États protestants)', [1700, 3, 1], ['allemagne', 'germany', 'de', 'deu']], ['Danemark et Norvège', [1700, 3, 1], ['danemark', 'denmark', 'dk', 'dnk', 'norvege', 'norway', 'no', 'nor']],
        ['Royaume-Uni et colonies', [1752, 9, 14], ['royaume-uni', 'royaume uni', 'angleterre', 'england', 'ecosse', 'scotland', 'pays de galles', 'wales', 'irlande', 'ireland', 'united kingdom', 'uk', 'gb', 'gbr', 'etats-unis', 'etats unis', 'usa', 'us', 'united states', 'canada', 'ca', 'can']],
        ['Suède et Finlande', [1753, 3, 1], ['suede', 'sweden', 'se', 'swe', 'finlande', 'finland', 'fi', 'fin']], ['Japon', [1873, 1, 1], ['japon', 'japan', 'jp', 'jpn']], ['Chine', [1912, 1, 1], ['chine', 'china', 'cn', 'chn']],
        ['Albanie', [1912, 12, 14], ['albanie', 'albania', 'al', 'alb']], ['Bulgarie', [1916, 4, 14], ['bulgarie', 'bulgaria', 'bg', 'bgr']],
        ['Russie', [1918, 2, 14], ['russie', 'russia', 'ru', 'rus', 'ukraine', 'ua', 'ukr', 'bielorussie', 'belarus', 'by', 'blr']], ['Roumanie', [1919, 4, 14], ['roumanie', 'romania', 'ro', 'rou']],
        ['Serbie et Yougoslavie', [1919, 1, 28], ['serbie', 'serbia', 'rs', 'srb', 'yougoslavie', 'croatie', 'slovenie', 'montenegro', 'macedoine']], ['Grèce', [1923, 3, 1], ['grece', 'greece', 'gr', 'grc']], ['Turquie', [1926, 1, 1], ['turquie', 'turkey', 'tr', 'tur']],
    ].map(([label, first, names]) => ({label, first, names}));
    const switchOf = country => { const f = fold(country).replace(/[.]/g, ''); if (!f) return null; return SWITCH.find(s => s.names.includes(f)) || SWITCH.find(s => s.names.some(n => n.length > 3 && f.includes(n))) || null; };
    const before = (a, b) => a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];
    /** une date lue dans un fichier → {y, m, d, text} grégorien ; cal = calendrier d'origine ('pays' : julien avant le passage du pays) */
    function readDate(raw, cal = 'gregorian', country = '') {
        if (raw == null || raw === '') return null;
        const text = String(raw).trim().slice(0, 80); let y = 0, m = 0, d = 0, mm;
        if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0 && raw < 3000) y = raw;
        else if ((mm = text.match(/^(-?\d{1,4})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ].*)?$/))) { y = +mm[1]; m = +mm[2]; d = +(mm[3] || 0); }
        else if ((mm = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})$/))) { d = +mm[1]; m = +mm[2]; y = +mm[3]; }
        else if ((mm = text.match(/^\d{3,4}$/))) y = +text;
        else { const r = SH()?.readActDate?.(text); if (r && !r.error && r.y) { y = r.y; m = r.m || 0; d = r.d || 0; if (r.kind === '' && /\ban\s+[ivx\d]+/i.test(text)) cal = 'gregorian'; } } // « an XII » : déjà converti
        if (!y || m > 13 || d > 31) return null;
        let c = cal;
        if (cal === 'pays') { const sw = switchOf(country || 'France'); c = sw && before([y, m || 1, d || 1], sw.first) ? 'julian' : 'gregorian'; }
        const g = toGregorian(c, y, m, d); if (!g) return null;
        return {y: g.y, m: g.m, d: g.d, text};
    }
    const isoOf = p => (p ? `${String(p.y).padStart(4, '0')}${p.m ? '-' + String(p.m).padStart(2, '0') : ''}${p.m && p.d ? '-' + String(p.d).padStart(2, '0') : ''}` : '');
    const dateOfProps = pp => { if (!pp) return null; const iso = pp._date || ''; const mm = String(iso).match(/^(-?\d{1,4})(?:-(\d{2}))?(?:-(\d{2}))?/); const y = mm ? +mm[1] : num(pp._year ?? pp.year, 0);
        if (!y) return null; return {y, m: mm?.[2] ? +mm[2] : 0, d: mm?.[3] ? +mm[3] : 0, text: pp._dateText || pp.date || ''}; };
    const yearOfProps = pp => { if (!pp) return null; const y = num(pp._year ?? pp.year ?? pp.annee, NaN); return Number.isFinite(y) && y ? y : null; };

    /* ═════════════ 📄 Lecture des fichiers (sur l'ordinateur, rien ne part) ═════════════ */
    const u8of = b => (b instanceof Uint8Array ? b : new Uint8Array(b instanceof ArrayBuffer ? b : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
    const decode = u8 => (SH()?.decodeBytes ? SH().decodeBytes(u8).text : new TextDecoder().decode(u8));
    const baseName = n => String(n || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '') || T('Fichier');
    /** les propriétés : des noms courts, des valeurs simples (texte de 20 000 signes au plus), 40 au plus ; les « _… » sont à nous */
    let cutCols = null, cutTxt = null, colMax = LIM.fields; // les colonnes laissées de côté et les textes coupés pendant une lecture (noteCols)
    const cutText = v => { if (v.length > LIM.text) { if (cutTxt) cutTxt.n++; return v.slice(0, LIM.text); } return v; };
    const cutPhrase = n => T('{n} texte(s) de plus de {m} signes coupé(s)', {n: n.toLocaleString('fr-FR'), m: LIM.text.toLocaleString('fr-FR')});
    /** lire en notant les colonnes en trop (jamais en silence) : → le résultat + lost: [phrases] ; max : colonnes gardées au plus */
    function noteCols(fn, max = LIM.fields) {
        const prev = cutCols, prevT = cutTxt, prevM = colMax, mine = cutCols = new Set(), txt = cutTxt = {n: 0}; colMax = max; let r; try { r = fn(); } finally { cutCols = prev; cutTxt = prevT; colMax = prevM; }
        if (txt.n) r = {...r, lost: [...(r?.lost || []), cutPhrase(txt.n)]};
        return mine.size ? {...r, lost: [...(r?.lost || []), T('Trop de colonnes ({m} au plus) : laissées de côté : {l}', {m: max, l: [...mine].slice(0, 8).join(', ') + (mine.size > 8 ? ` … (${mine.size})` : '')})]} : r;
    }
    function cleanProps(o) {
        const out = {}; let k = 0;
        for (const [key0, v] of Object.entries(o && typeof o === 'object' ? o : {})) {
            if (k >= colMax) { if (!cutCols) break; if (v != null && v !== '' && cutCols.size < 2000) cutCols.add(String(key0).slice(0, 60)); continue; } let key = String(key0).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60); if (!key) continue; if (key.startsWith('_')) key = 'x' + key;
            if (v == null || v === '') continue;
            if (typeof v === 'number') { if (Number.isFinite(v)) out[key] = v; else continue; }
            else if (typeof v === 'boolean') out[key] = v;
            else if (typeof v === 'object') out[key] = cutText(JSON.stringify(v));
            else out[key] = cutText(String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim());
            k++;
        }
        return out;
    }
    const okPt = c => Array.isArray(c) && c.length >= 2 && Number.isFinite(+c[0]) && Number.isFinite(+c[1]);
    const pt2 = c => [+c[0], +c[1]];
    /** une géométrie GeoJSON vérifiée (nombres, anneaux fermés) → [géométries simples] (GeometryCollection dépliée) */
    function cleanGeom(g, depth = 0) {
        if (!g || typeof g !== 'object' || depth > 4) return [];
        const ring = r => { if (!Array.isArray(r)) return null; const o = r.filter(okPt).map(pt2); if (o.length < 3) return null; const a = o[0], b = o[o.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) o.push(a.slice()); return o.length >= 4 ? o : null; };
        const line = l => { if (!Array.isArray(l)) return null; const o = l.filter(okPt).map(pt2); return o.length >= 2 ? o : null; };
        const poly = p => { if (!Array.isArray(p)) return null; const rs = p.map(ring); return rs[0] ? rs.filter(Boolean) : null; };
        switch (g.type) {
        case 'Point': return okPt(g.coordinates) ? [{type: 'Point', coordinates: pt2(g.coordinates)}] : [];
        case 'MultiPoint': return (g.coordinates || []).filter(okPt).map(c => ({type: 'Point', coordinates: pt2(c)}));
        case 'LineString': { const l = line(g.coordinates); return l ? [{type: 'LineString', coordinates: l}] : []; }
        case 'MultiLineString': { const ls = (g.coordinates || []).map(line).filter(Boolean); return ls.length ? [{type: 'MultiLineString', coordinates: ls}] : []; }
        case 'Polygon': { const p = poly(g.coordinates); return p ? [{type: 'Polygon', coordinates: p}] : []; }
        case 'MultiPolygon': { const ps = (g.coordinates || []).map(poly).filter(Boolean); return ps.length ? [{type: 'MultiPolygon', coordinates: ps}] : []; }
        case 'GeometryCollection': return (g.geometries || []).flatMap(x => cleanGeom(x, depth + 1));
        default: return [];
        }
    }
    /** des formes lues par un autre lecteur (GeoPackage, GML, dessin technique, tuiles…) : passées au même tamis que les nôtres → {fc, lost} */
    const cleanFC = (fc, max = 200) => noteCols(() => { if (fc?.features?.length > LIM.features) throw new Error(T('Trop d’éléments dans ce fichier ({n} au plus).', {n: LIM.features.toLocaleString('fr-FR')})); return {fc: FC((fc?.features || []).flatMap(f => { const p = cleanProps(f?.properties); return cleanGeom(f?.geometry).map((g, i) => feat(g, i ? {...p} : p)); }))}; }, max);
    const eachCoord = (g, fn) => { const w = c => { if (typeof c[0] === 'number') fn(c); else c.forEach(w); }; if (g?.coordinates) w(g.coordinates); };
    const mapCoords = (g, fn) => { const w = c => (typeof c[0] === 'number' ? fn(c) : c.map(w)); return {...g, coordinates: w(g.coordinates)}; };
    /** Lambert-93 (EPSG:2154, RGF93 / GRS80, constantes de l'IGN) → longitude, latitude */
    function lambert93ToWgs84(x, y) {
        const n = 0.7256077650532670, Cc = 11754255.426096, xs = 700000, ys = 12655612.049876, e = 0.0818191910428158, lon0 = 3 * Math.PI / 180;
        const dx = x - xs, dy = ys - y, R = Math.sqrt(dx * dx + dy * dy), g = Math.atan(dx / dy), lon = lon0 + g / n, L = -1 / n * Math.log(Math.abs(R / Cc));
        let phi = 2 * Math.atan(Math.exp(L)) - Math.PI / 2;
        for (let i = 0; i < 12; i++) { const es = e * Math.sin(phi); phi = 2 * Math.atan(Math.pow((1 + es) / (1 - es), e / 2) * Math.exp(L)) - Math.PI / 2; }
        return [lon * 180 / Math.PI, phi * 180 / Math.PI];
    }
    const mercToWgs84 = (x, y) => [x / 6378137 * 180 / Math.PI, (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * 180 / Math.PI];
    /** les coordonnées sont-elles en degrés ? sinon : Lambert-93 ou Web Mercator (reconnus), ou une erreur claire */
    function fixCrs(features, hint = '') {
        // 🧭 plus de systèmes (Lambert II étendu, zones I à IV, UTM…), devinés d'après le .prj et les nombres : heritage-carte-libre-qgis2.js
        try { const r = ext.carteLibreQgis2?.crsFix?.(features, hint); if (r) return r; } catch (_) {}
        let bad = 0, n = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const f of features) { eachCoord(f.geometry, c => { n++; if (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) bad++; if (c[0] < minX) minX = c[0]; if (c[0] > maxX) maxX = c[0]; if (c[1] < minY) minY = c[1]; if (c[1] > maxY) maxY = c[1]; }); if (n > 5000) break; }
        const h = String(hint || '');
        let conv = null, crs = 'WGS84';
        if (/lambert[_ -]?93|rgf[_ ]?93|2154/i.test(h) && !/geogcs\[[^\]]*\]\s*$/i.test(h) || (bad && minX > -400000 && maxX < 1600000 && minY > 5900000 && maxY < 7300000)) { conv = lambert93ToWgs84; crs = 'Lambert-93'; }
        else if (/3857|900913|pseudo[_ -]?mercator|mercator_auxiliary/i.test(h) || (bad && Math.abs(minX) <= 20037509 && Math.abs(maxX) <= 20037509 && Math.abs(minY) <= 20048967 && Math.abs(maxY) <= 20048967)) { conv = mercToWgs84; crs = 'Web Mercator'; }
        if (!conv) { if (bad) throw new Error(T('Les coordonnées ne sont pas en degrés (latitude, longitude) et leur projection n’est pas reconnue : enregistre le fichier en WGS84 (EPSG:4326).')); return {features, crs}; }
        if (!bad && crs === 'Lambert-93' && !/lambert|2154|rgf/i.test(h)) return {features, crs: 'WGS84'};
        return {features: features.map(f => ({...f, geometry: mapCoords(f.geometry, c => lambert93OrMerc(conv, c))})), crs};
    }
    const lambert93OrMerc = (conv, c) => { const r = conv(c[0], c[1]); return [Math.round(r[0] * 1e6) / 1e6, Math.round(r[1] * 1e6) / 1e6]; };

    /** GeoJSON (FeatureCollection, Feature, géométrie ou liste d'entités) → FC propre */
    function parseGeoJSON(text) {
        let j; try { j = JSON.parse(String(text).replace(/^﻿/, '')); } catch (e) { throw new Error(T('Ce fichier GeoJSON est abîmé : {e}', {e: String(e.message || e).slice(0, 120)})); }
        const list = Array.isArray(j) ? j : j?.type === 'FeatureCollection' ? j.features : j?.type === 'Feature' ? [j] : j?.type ? [{type: 'Feature', geometry: j, properties: {}}] : null;
        if (!Array.isArray(list)) throw new Error(T('Ce fichier JSON n’est pas du GeoJSON (il faut « type »: « FeatureCollection »).'));
        if (list.length > LIM.features) throw new Error(T('Trop d’éléments dans ce fichier ({n} au plus).', {n: LIM.features.toLocaleString('fr-FR')}));
        const out = []; for (const f of list) { if (!f || typeof f !== 'object') continue; const props = cleanProps(f.properties); cleanGeom(f.geometry || (f.type !== 'Feature' ? f : null)).forEach(g => out.push(feat(g, {...props}))); }
        const crsName = j?.crs?.properties?.name || '';
        const r = fixCrs(out, crsName);
        return {fc: FC(r.features), crs: r.crs, crsKey: r.crsKey || '', crsWhy: r.crsWhy || ''};
    }
    /* XML (GPX, KML) : le lecteur sûr de LCNDA_SHEET (pas de DOCTYPE / ENTITY, taille bornée) */
    const lname = n => String(n || '').slice(String(n || '').indexOf(':') + 1);
    const kids = (el, name) => (el?.c || []).filter(x => typeof x === 'object' && lname(x.n) === name);
    const kid = (el, name) => kids(el, name)[0] || null;
    const xtext = el => (el == null ? '' : typeof el === 'string' ? el : (el.c || []).map(xtext).join(''));
    const findAll = (el, name, out = []) => { (el?.c || []).forEach(x => { if (typeof x === 'object') { if (lname(x.n) === name) out.push(x); findAll(x, name, out); } }); return out; };
    const xml = text => { const P = SH()?.parseXml; if (!P) throw new Error(T('Le lecteur de fichiers de l’app n’est pas chargé.')); return P(String(text).replace(/^﻿/, ''), {maxNodes: 3000000}); };
    const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    function parseGPX(text) {
        const doc = xml(text), out = [];
        const ptOf = el => { const lat = +el.a.lat, lon = +el.a.lon; return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lon, lat] : null; };
        const timeOf = el => xtext(kid(el, 'time')).trim();
        findAll(doc, 'wpt').forEach(w => { const c = ptOf(w); if (!c) return; const t = timeOf(w); out.push(feat({type: 'Point', coordinates: c}, cleanProps({name: xtext(kid(w, 'name')).trim(), description: stripHtml(xtext(kid(w, 'desc'))), altitude: num(xtext(kid(w, 'ele')), undefined), date: t.slice(0, 10)}))); });
        findAll(doc, 'trk').forEach(trk => { const segs = kids(trk, 'trkseg').map(s => kids(s, 'trkpt').map(ptOf).filter(Boolean)).filter(s => s.length >= 2); if (!segs.length) return;
            const first = kids(kids(trk, 'trkseg')[0], 'trkpt')[0], t = first ? timeOf(first) : '';
            out.push(feat(segs.length === 1 ? {type: 'LineString', coordinates: segs[0]} : {type: 'MultiLineString', coordinates: segs}, cleanProps({name: xtext(kid(trk, 'name')).trim() || T('Trace'), date: t.slice(0, 10), points: segs.reduce((s, x) => s + x.length, 0)}))); });
        findAll(doc, 'rte').forEach(r => { const pts = kids(r, 'rtept').map(ptOf).filter(Boolean); if (pts.length >= 2) out.push(feat({type: 'LineString', coordinates: pts}, cleanProps({name: xtext(kid(r, 'name')).trim() || T('Itinéraire')}))); });
        if (!out.length && !/<gpx/i.test(String(text).slice(0, 2000))) throw new Error(T('Ce n’est pas un fichier GPX.'));
        return {fc: FC(out), crs: 'WGS84'};
    }
    function parseKML(text) {
        const doc = xml(text), out = [];
        const coords = el => xtext(el).trim().split(/\s+/).map(s => s.split(',').map(Number)).filter(c => c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])).map(c => [c[0], c[1]]);
        const geoms = el => { const g = [];
            (el.c || []).forEach(x => { if (typeof x !== 'object') return; const n = lname(x.n);
                if (n === 'Point') { const c = coords(kid(x, 'coordinates')); if (c[0]) g.push({type: 'Point', coordinates: c[0]}); }
                else if (n === 'LineString' || n === 'LinearRing') { const c = coords(kid(x, 'coordinates')); if (c.length >= 2) g.push({type: 'LineString', coordinates: c}); }
                else if (n === 'Polygon') { const outer = coords(kid(kid(kid(x, 'outerBoundaryIs'), 'LinearRing'), 'coordinates')); const inner = kids(x, 'innerBoundaryIs').map(b => coords(kid(kid(b, 'LinearRing'), 'coordinates'))).filter(r => r.length >= 4);
                    if (outer.length >= 4) g.push(...cleanGeom({type: 'Polygon', coordinates: [outer, ...inner]})); }
                else if (n === 'MultiGeometry') g.push(...geoms(x));
                else if (n === 'Track') { const c = kids(x, 'coord').map(k => xtext(k).trim().split(/\s+/).map(Number)).filter(c2 => Number.isFinite(c2[0]) && Number.isFinite(c2[1])).map(c2 => [c2[0], c2[1]]); if (c.length >= 2) g.push({type: 'LineString', coordinates: c}); } });
            return g; };
        findAll(doc, 'Placemark').forEach(pm => {
            const props = {name: xtext(kid(pm, 'name')).trim(), description: stripHtml(xtext(kid(pm, 'description')))};
            findAll(pm, 'Data').forEach(d => { if (d.a.name) props[d.a.name] = xtext(kid(d, 'value')).trim(); });
            findAll(pm, 'SimpleData').forEach(d => { if (d.a.name) props[d.a.name] = xtext(d).trim(); });
            const when = xtext(findAll(pm, 'when')[0]).trim() || xtext(findAll(pm, 'begin')[0]).trim(); if (when) props.date = when.slice(0, 10);
            const end = xtext(findAll(pm, 'end')[0]).trim(); if (end) props.fin = end.slice(0, 10);
            const P = cleanProps(props); geoms(pm).forEach(g => out.push(feat(g, {...P})));
        });
        if (!out.length && !/<kml/i.test(String(text).slice(0, 2000))) throw new Error(T('Ce n’est pas un fichier KML.'));
        return {fc: FC(out), crs: 'WGS84'};
    }
    /* Shapefile (.shp + .dbf [+ .prj, .cpg]) dans un .zip */
    const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[i][0] - r[j][0]) * (r[j][1] + r[i][1]); return a / 2; }; // > 0 : sens des aiguilles d'une montre (y vers le nord)
    const inRing = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    /** un point sûrement à l'intérieur d'un anneau (milieu du plus large passage d'une ligne horizontale), jamais sur son bord */
    function insideOf(r) {
        const ys = [...new Set(r.map(c => c[1]))].sort((a, b) => a - b); if (ys.length < 2) return r[0];
        let g = 0; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > ys[g + 1] - ys[g]) g = i - 1;
        const y = (ys[g] + ys[g + 1]) / 2, xs = []; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
        xs.sort((a, b) => a - b); let k = -1, w = 0; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; k = i; }
        return k < 0 ? r[0] : [(xs[k] + xs[k + 1]) / 2, y];
    }
    /** des anneaux en vrac → [[bord, trous…], …], chaque trou chez le plus petit bord qui le contient. Règle ESRI : bord dans le sens des aiguilles, trou dans l'autre.
     *  Si le sens ne tient pas debout (tout à l'envers, tous pareils, un trou hors de tout bord), c'est l'emboîtement qui décide : dehors, trou, île dans le trou, trou dans l'île… */
    function assembleRings(rings) {
        let L = rings.filter(r => r.length >= 3).map(r => { const s = ringArea(r); return {r, s, a: Number(Math.abs(s).toPrecision(9))}; }).filter(o => o.a > 0); if (!L.length) return rings.slice(0, 1).map(r => [r]);
        if (L.length === 1) return [[L[0].r]];
        L.forEach(o => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const c of o.r) { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; } o.b = b; o.p = insideOf(o.r); });
        L.sort((x, y) => y.a - x.a || x.s - y.s); // du plus grand au plus petit ; à égalité, le trou avant l'île qui le remplit
        let x0 = Infinity, x1 = -Infinity; L.forEach(o => { x0 = Math.min(x0, o.b[0]); x1 = Math.max(x1, o.b[2]); });
        const N = 64, col = x => Math.max(0, Math.min(N - 1, Math.floor((x - x0) / ((x1 - x0) || 1) * N))), bins = Array.from({length: N}, () => []), polys = []; // des colonnes, pour les archipels de milliers d'îles
        L.forEach(o => {
            const bin = bins[col(o.p[0])]; let up = null; for (let k = bin.length - 1; k >= 0; k--) { const q = bin[k]; if (o.p[0] >= q.b[0] && o.p[0] <= q.b[2] && o.p[1] >= q.b[1] && o.p[1] <= q.b[3] && inRing(o.p, q.r)) { up = q; break; } }
            o.up = up; for (let k = col(o.b[0]), z = col(o.b[2]); k <= z; k++) bins[k].push(o);
        });
        const holes = L.filter(o => o.s < 0), sens = holes.length > 0 && holes.every(o => o.up && o.up.s > 0);
        L.forEach(o => { o.hole = sens ? o.s < 0 : !!o.up && !o.up.hole; if (o.hole) o.up.poly.push(o.r); else { o.poly = [o.r]; polys.push(o.poly); } });
        return polys;
    }
    const ringsGeom = polys => (polys.length === 1 ? {type: 'Polygon', coordinates: polys[0]} : {type: 'MultiPolygon', coordinates: polys});
    /** 🧩 les Shapefile lus avant la correction (le trou rangé avant le bord) : tous les anneaux sont là, mal rangés → {fc, n: formes à réparer} (fc inchangée si n = 0) */
    function repairRings(fc) {
        let n = 0; const features = (fc?.features || []).map(f => { const g = f?.geometry; if (!/Polygon$/.test(g?.type || '')) return f; const P = polysOf(g), rs = P.flat(); if (rs.length < 2) return f;
            const Q = assembleRings(rs); if (Q.flat().length !== rs.length) return f; const old = new Map(P.map(p => [p[0], new Set(p)]));
            if (Q.length === P.length && Q.every(p => { const o = old.get(p[0]); return o && o.size === p.length && p.every(r => o.has(r)); })) return f;
            n++; return {...f, geometry: ringsGeom(Q)}; });
        return {fc: n ? {...fc, features} : fc, n};
    }
    function readShp(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        if (u8.length < 100 || dv.getInt32(0, false) !== 9994) throw new Error(T('Le fichier .shp est abîmé.'));
        const geoms = []; let p = 100, bad = 0, cut = Math.min(1e12, dv.getInt32(24, false) * 2) > u8.length;
        while (p + 12 <= u8.length) {
            if (geoms.length >= LIM.features) throw new Error(T('Trop d’éléments dans ce fichier ({n} au plus).', {n: LIM.features.toLocaleString('fr-FR')}));
            const len = dv.getInt32(p + 4, false) * 2, st = p + 8; if (len < 4 || st + len > u8.length) { cut = true; break; }
            const type = dv.getInt32(st, true), base = type % 10; let g = null;
            try {
                if (type === 0) g = null;
                else if (base === 1) g = {type: 'Point', coordinates: [dv.getFloat64(st + 4, true), dv.getFloat64(st + 12, true)]};
                else if (base === 8) { const np = dv.getInt32(st + 36, true), pts = []; for (let i = 0; i < np && i < 1e6; i++) pts.push([dv.getFloat64(st + 40 + i * 16, true), dv.getFloat64(st + 48 + i * 16, true)]); g = pts.length === 1 ? {type: 'Point', coordinates: pts[0]} : {type: 'MultiPoint', coordinates: pts}; }
                else if (base === 3 || base === 5) {
                    const nParts = dv.getInt32(st + 36, true), nPts = dv.getInt32(st + 40, true); if (nParts < 0 || nPts < 0 || nParts > 1e5 || nPts > 5e6 || st + 44 + nParts * 4 + nPts * 16 > u8.length) throw new Error('taille');
                    const parts = []; for (let i = 0; i < nParts; i++) parts.push(dv.getInt32(st + 44 + i * 4, true));
                    const p0 = st + 44 + nParts * 4, rings = parts.map((a, i) => { const b = i + 1 < nParts ? parts[i + 1] : nPts, r = []; for (let k = a; k < b; k++) r.push([dv.getFloat64(p0 + k * 16, true), dv.getFloat64(p0 + k * 16 + 8, true)]); return r; });
                    if (base === 3) g = rings.length === 1 ? {type: 'LineString', coordinates: rings[0]} : {type: 'MultiLineString', coordinates: rings};
                    else g = ringsGeom(assembleRings(rings));
                } else bad++;
            } catch (_) { g = null; bad++; }
            geoms.push(g); p = st + len;
        }
        return {geoms, lost: [...(cut ? [T('Le fichier .shp est coupé avant la fin : {n} forme(s) lue(s).', {n: geoms.length})] : []), ...(bad ? [T('{n} forme(s) illisible(s) laissée(s) de côté', {n: bad})] : [])]};
    }
    function readDbf(u8, enc = '') {
        if (!u8 || u8.length < 32) return [];
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), n = dv.getUint32(4, true), hl = dv.getUint16(8, true), rl = dv.getUint16(10, true);
        const fields = []; for (let p = 32; p + 32 <= hl && u8[p] !== 0x0d; p += 32) { let nm = ''; for (let i = 0; i < 11 && u8[p + i]; i++) nm += String.fromCharCode(u8[p + i]); fields.push({name: nm.trim(), type: String.fromCharCode(u8[p + 11]), len: u8[p + 16]}); }
        let dec; try { dec = new TextDecoder(/utf-?8/i.test(enc) ? 'utf-8' : /1252|latin|8859/i.test(enc) ? 'windows-1252' : 'utf-8', {fatal: !enc}); } catch (_) { dec = new TextDecoder(); }
        let fallback = null; const txt = b => { try { return dec.decode(b); } catch (_) { fallback = fallback || (() => { try { return new TextDecoder('windows-1252'); } catch (__) { return new TextDecoder(); } })(); return fallback.decode(b); } };
        const rows = [];
        for (let r = 0; r < n && r < LIM.features; r++) {
            const st = hl + r * rl; if (st + rl > u8.length) break; const o = {}; let p = st + 1;
            for (const f of fields) { const raw = txt(u8.subarray(p, p + f.len)).trim(); p += f.len; if (!raw) continue;
                if (f.type === 'N' || f.type === 'F') { const v = Number(raw.replace(',', '.')); if (Number.isFinite(v)) o[f.name] = v; }
                else if (f.type === 'L') o[f.name] = /^[TtYyOo]/.test(raw);
                else if (f.type === 'D' && /^\d{8}$/.test(raw)) o[f.name] = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
                else o[f.name] = raw; }
            rows.push(o);
        }
        return rows;
    }
    async function parseShapefileZip(bytes) {
        const z = await SH().unzip(bytes, {maxTotal: 200 * 1048576, maxEntry: 150 * 1048576});
        const shps = z.names.filter(n => /\.shp$/i.test(n) && !/(^|\/)__MACOSX\//.test(n));
        if (!shps.length) throw new Error(T('Ce .zip ne contient pas de Shapefile (.shp).'));
        const out = [];
        for (const shp of shps) {
            const stem = shp.replace(/\.shp$/i, ''), find = ext2 => z.names.find(n => n.toLowerCase() === (stem + ext2).toLowerCase());
            const {geoms, lost} = readShp(u8of(await z.read(shp))), dbfN = find('.dbf'), prjN = find('.prj'), cpgN = find('.cpg');
            const enc = cpgN ? (await z.text(cpgN)).trim() : '', rows = dbfN ? readDbf(u8of(await z.read(dbfN)), enc) : [], prj = prjN ? await z.text(prjN) : '';
            const feats = [], nc = noteCols(() => { geoms.forEach((g, i) => { if (!g) return; const pr = cleanProps(rows[i] || {}); cleanGeom(g).forEach((gg, k) => feats.push(feat(gg, k ? {...pr} : pr))); }); return {lost}; });
            const r = fixCrs(feats, prj);
            out.push({name: baseName(shp), format: 'Shapefile', fc: FC(r.features), crs: r.crs, crsKey: r.crsKey || '', crsWhy: r.crsWhy || '', lost: nc.lost});
        }
        return out;
    }

    /* tableaux : CSV / TSV / XLSX / ODS / collé → {head, rows} ; colonnes devinées */
    async function tableRows(name, bytes) {
        const S = SH(); if (!S) throw new Error(T('Le lecteur de fichiers de l’app n’est pas chargé.'));
        const r = await S.readFile(name, bytes);
        const i = Math.max(0, r.wb.sheets.findIndex(s => Object.keys(s.cells || {}).length));
        return S.matrix(r.wb, null, i, null, {display: true}).map(row => row.map(v => (v == null ? '' : String(v))));
    }
    function parseTable(rows) {
        const all = (rows || []).filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
        if (all.length < 2) throw new Error(T('Le tableau est vide (il faut une ligne de titres et au moins une ligne).'));
        const head = all[0].map((c, i) => String(c ?? '').trim().slice(0, 60) || T('Colonne {n}', {n: i + 1}));
        let cut = 0; const cellOf = v => { const x = String(v ?? '').trim(); if (x.length <= LIM.text) return x; cut++; return x.slice(0, LIM.text); };
        const rows2 = all.slice(1, LIM.rows + 1).map(r => head.map((_, i) => cellOf(r[i])));
        return {head, rows: rows2, cut, more: Math.max(0, all.length - 1 - LIM.rows)};
    }
    const COLS = {lat: /^(lat|latitude|lati|y|coord_?y|gps_?lat)$/, lon: /^(lon|lng|long|longitude|x|coord_?x|gps_?lon|gps_?lng)$/, insee: /^(code_?insee|insee|codgeo|cog|code_?commune|code_?com|depcom|com_?code)$/,
        commune: /^(commune|ville|localite|city|town|nom_?commune|libelle_?commune|lieu|place|paroisse|nom_?de_?la_?commune)$/, adresse: /^(adresse|address|adr|rue|voie)$/, dep: /^(dep|dept|departement|code_?dep|code_?departement|dpt)$/,
        date: /^(date|annee|year|an|millesime|date_?acte|jour|when)$/, name: /^(nom|name|titre|title|libelle|label|intitule)$/, country: /^(pays|country|nation)$/};
    const keyN = h => fold(h).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    function guessCols(head) { const o = {}; head.forEach((h, i) => { const k = keyN(h); for (const [c, rx] of Object.entries(COLS)) if (o[c] == null && rx.test(k)) o[c] = i; }); return o; }
    const numOf = v => { const s = String(v ?? '').trim().replace(/\s/g, '').replace(/^(-?\d+),(\d+)$/, '$1.$2'); return s !== '' && Number.isFinite(+s) ? +s : NaN; };
    const addrCommune = a => { const s = String(a || '').trim(); let m = s.match(/\b(\d{5})\s+([^,\d][^,]*?)\s*(?:,|$)/); if (m) { const cp = m[1], dep = /^97/.test(cp) ? cp.slice(0, 3) : cp.slice(0, 2); return `${m[2].trim()} (${dep})`; } const parts = s.split(',').map(x => x.trim()).filter(Boolean); return parts.length > 1 ? parts[parts.length - 1] : s; };
    let communesBase = null, communesP = null;
    const loadCommunes = () => { if (communesBase) return Promise.resolve(communesBase); if (!communesP) communesP = Promise.resolve().then(() => { if (!G()?.load) throw new Error(T('Les fonds de carte ne sont pas chargés.')); return G().load('fr-communes'); }).then(b => { communesBase = b; zoneIdx = null; return b; }).catch(e => { communesP = null; throw e; }); return communesP; };
    let zoneIdx = null;
    const zoneById = code => { if (!communesBase) return null; if (!zoneIdx) { zoneIdx = new Map(); (communesBase.zones || []).forEach(z => zoneIdx.set(String(z.id), z)); } return zoneIdx.get(String(code)) || null; };
    const zoneGeom = z => ({type: 'MultiPolygon', coordinates: z.polys.map(pp => pp.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; }).filter(r => r.length > 3))});
    /** un tableau → FC : points par latitude / longitude, OU rattachés à une commune (point au centre, avec _zone = son code INSEE) ;
     *  cols = {lat, lon, insee, commune, adresse, dep, date, name, country} (numéros de colonnes) ; cal = calendrier de la colonne de date */
    async function tableToFC(t, cols = guessCols(t.head), {cal = 'gregorian', country = ''} = {}) {
        const feats = [], miss = []; let mode = cols.lat != null && cols.lon != null ? 'latlon' : cols.insee != null || cols.commune != null || cols.adresse != null ? 'zone' : '';
        if (!mode) throw new Error(T('Aucune colonne de position : il faut latitude et longitude, ou une commune, un code INSEE ou une adresse.'));
        let base = null; if (mode === 'zone') base = await loadCommunes();
        const nc = noteCols(() => { t.rows.forEach((r, i) => {
            const props = {}; t.head.forEach((h, k) => { if (r[k] !== '' && ![cols.lat, cols.lon].includes(k)) { const v = numOf(r[k]); props[h] = Number.isFinite(v) && !/^0\d/.test(r[k]) && k !== cols.insee && k !== cols.dep ? v : r[k]; } });
            const P = cleanProps(props); if (cols.name != null && r[cols.name]) P.name = r[cols.name]; else if (cols.commune != null && r[cols.commune]) P.name = P.name || r[cols.commune];
            if (cols.date != null) { const d = readDate(r[cols.date], cal, cols.country != null ? r[cols.country] : country); if (d) { P._year = d.y; P._date = isoOf(d); P._dateText = d.text; } }
            if (cols.country != null && r[cols.country]) P._country = r[cols.country];
            if (mode === 'latlon') { const la = numOf(r[cols.lat]), lo = numOf(r[cols.lon]); if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0)) feats.push(feat({type: 'Point', coordinates: [lo, la]}, P)); else miss.push(i + 2); return; }
            let key = ''; if (cols.insee != null && r[cols.insee]) key = String(r[cols.insee]).trim().padStart(5, '0'); else if (cols.commune != null && r[cols.commune]) key = cols.dep != null && r[cols.dep] ? `${r[cols.commune]} (${r[cols.dep]})` : r[cols.commune]; else if (cols.adresse != null) key = addrCommune(r[cols.adresse]);
            let z = null; try { z = key ? G().matchZone(base, key) : null; } catch (_) { z = null; }
            if (!z) { miss.push(i + 2); return; }
            P._zone = String(z.id); P._zname = z.name; if (!P.name) P.name = z.name;
            feats.push(feat({type: 'Point', coordinates: [Math.round(z.label[0] * 1e5) / 1e5, Math.round(z.label[1] * 1e5) / 1e5]}, P));
        }); return {}; });
        return {fc: FC(feats), mode, miss, cols, lost: [...(t.more > 0 ? [T('Tableau trop long : seules les {n} premières lignes sont lues.', {n: t.rows.length.toLocaleString('fr-FR')})] : []), ...(t.cut ? [cutPhrase(t.cut)] : []), ...(nc.lost || [])]};
    }
    /** un fichier (nom, octets) → [{name, format, fc?, table?, crs, warn}] (un .zip peut contenir plusieurs couches) */
    async function readFile(name, bytes) {
        const u8 = u8of(bytes), low = String(name || '').toLowerCase();
        if (u8.length > LIM.fileBytes) throw new Error(T('Fichier trop gros ({n} Mo au plus).', {n: Math.round(LIM.fileBytes / 1048576)}));
        const plus = await ext.carteDonnees?.readFile?.(name, u8); if (plus) return plus; // 📂 GeoPackage, TopoJSON, GML, DXF, FlatGeobuf, GeoTIFF en couleur (heritage-carte-donnees.js)
        const zip = u8[0] === 0x50 && u8[1] === 0x4b, nm = baseName(name);
        if (zip) {
            const z = await SH().unzip(u8, {maxTotal: 200 * 1048576});
            if (z.names.some(n => /\.shp$/i.test(n))) return parseShapefileZip(u8);
            const kml = z.names.find(n => /\.kml$/i.test(n)); if (kml) return [{name: nm, format: 'KMZ', ...await z.text(kml).then(x => noteCols(() => parseKML(x)))}];
            if (z.has('xl/workbook.xml') || z.has('content.xml')) return [{name: nm, format: /\.ods$/.test(low) || z.has('content.xml') ? 'ODS' : 'XLSX', table: parseTable(await tableRows(name, u8))}];
            throw new Error(T('Ce .zip ne contient ni Shapefile, ni KML, ni tableau.'));
        }
        if (/\.(xls|shp|dbf)$/.test(low)) throw new Error(/\.xls$/.test(low) ? T('Les anciens fichiers Excel (.xls) ne sont pas lus : enregistre-le en .xlsx, .ods ou .csv.') : T('Un Shapefile se donne en .zip (avec ses fichiers .shp, .dbf, .prj).'));
        const text = decode(u8), head = text.slice(0, 2000).trimStart();
        if (/\.gpx$/.test(low) || /^(<\?xml[^>]*>\s*)?<gpx/i.test(head)) return [{name: nm, format: 'GPX', ...noteCols(() => parseGPX(text))}];
        if (/\.kml$/.test(low) || /^(<\?xml[^>]*>\s*)?<kml/i.test(head)) return [{name: nm, format: 'KML', ...noteCols(() => parseKML(text))}];
        if (/\.(geo)?json$/.test(low) || /^[[{]/.test(head)) {
            if (/"type"\s*:\s*"(FeatureCollection|Feature|Point|Polygon|MultiPolygon|LineString)/.test(text.slice(0, 5000))) return [{name: nm, format: 'GeoJSON', ...noteCols(() => parseGeoJSON(text))}];
            let arr = null; try { arr = JSON.parse(text); } catch (_) {}
            if (Array.isArray(arr) && arr.length && typeof arr[0] === 'object') { const ks = new Set(); arr.forEach(o => { if (o && typeof o === 'object' && ks.size < 5000) Object.keys(o).forEach(k => ks.add(k)); }); const keys = [...ks].slice(0, 500), cutHead = [...ks].slice(500); return [{name: nm, format: 'JSON', table: parseTable([keys, ...arr.map(o => keys.map(k => (o?.[k] == null ? '' : typeof o[k] === 'object' ? JSON.stringify(o[k]) : String(o[k]))))]), ...(cutHead.length ? {lost: [T('Trop de colonnes ({m} au plus) : laissées de côté : {l}', {m: 500, l: cutHead.slice(0, 8).join(', ')})]} : {})}]; }
            return [{name: nm, format: 'GeoJSON', ...noteCols(() => parseGeoJSON(text))}];
        }
        if (/^\s*</.test(head)) throw new Error(T('Ce fichier ressemble à une page web ou à du XML que l’app ne sait pas lire.'));
        const S = SH(), sep = /\.tsv$/.test(low) ? '\t' : S.sniffSep(text);
        return [{name: nm, format: sep === '\t' ? 'TSV' : 'CSV', table: parseTable(S.parseCSV(text, {sep, maxRows: LIM.rows + 50}))}];
    }
    /** un tableau collé (copié d'un tableur ou d'une page) */
    function pasteTable(text) { const S = SH(); const rows = S?.parseClipboard ? (S.parseClipboard(String(text)).rows || S.parseClipboard(String(text))) : null; return parseTable(Array.isArray(rows) ? rows : S.parseCSV(String(text), {sep: S.sniffSep(String(text))})); }

    /* ── poids : coordonnées arrondies, lignes simplifiées si la carte devient trop lourde (1,5 Mo au plus pour la carte entière) ── */
    const dp = (pts, tol) => { if (pts.length < 3) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
        while (st.length) { const [a, b] = st.pop(); let md = -1, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
            for (let i = a + 1; i < b; i++) { const [x, y] = pts[i]; let t = L2 ? ((x - x1) * dx + (y - y1) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); const ex = x1 + t * dx - x, ey = y1 + t * dy - y, d = ex * ex + ey * ey; if (d > md) { md = d; mi = i; } }
            if (md > tol * tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
        return pts.filter((_, i) => keep[i]); };
    const simplifyG = (g, tol) => { const ring = r => { const s = dp(r, tol); return s.length >= 4 ? s : r.length >= 4 ? [r[0], r[Math.floor(r.length / 3)], r[Math.floor(2 * r.length / 3)], r[0]] : r; };
        if (g.type === 'LineString') return {...g, coordinates: dp(g.coordinates, tol)}; if (g.type === 'MultiLineString') return {...g, coordinates: g.coordinates.map(l => dp(l, tol))};
        if (g.type === 'Polygon') return {...g, coordinates: g.coordinates.map(ring)}; if (g.type === 'MultiPolygon') return {...g, coordinates: g.coordinates.map(p => p.map(ring))}; return g; };
    const r6 = c => [Math.round(c[0] * 1e6) / 1e6, Math.round(c[1] * 1e6) / 1e6];
    function fitBudget(fc, budget = LIM.layerBudget) {
        let feats = fc.features.map(f => ({...f, geometry: mapCoords(f.geometry, r6)})), size = JSON.stringify(feats).length, simplified = 0, dropped = 0, shortened = 0;
        if (size > budget) { // d'abord les très longs textes, avant de toucher aux formes : raccourcis, et dit
            const short = feats.map(f => { let p = null; for (const [k, v] of Object.entries(f.properties || {})) if (typeof v === 'string' && v.length > LIM.textTight) { (p = p || {...f.properties})[k] = v.slice(0, LIM.textTight) + '…'; shortened++; } return p ? {...f, properties: p} : f; });
            if (shortened) { feats = short; size = JSON.stringify(feats).length; }
        }
        for (const tol of [2e-5, 1e-4, 3e-4, 1e-3, 3e-3]) { if (size <= budget) break; feats = feats.map(f => ({...f, geometry: simplifyG(f.geometry, tol)})); size = JSON.stringify(feats).length; simplified = tol; }
        const hard = budget === LIM.layerBudget ? LIM.layerHard : budget; // simplifier dès 12 Mo ; ne rien ôter avant 100 Mo
        if (size > hard) { const keep = Math.max(1, Math.floor(feats.length * hard / size)); dropped = feats.length - keep; feats = feats.slice(0, keep); size = JSON.stringify(feats).length; }
        return {fc: FC(feats), size, simplified, dropped, shortened};
    }
    /** les champs d'un calque : {key, label, type: 'number'|'year'|'date'|'text'} (types devinés sur les 500 premières entités) */
    function fieldsOf(fc) {
        const seen = new Map(); (fc?.features || []).slice(0, 500).forEach(f => Object.entries(f.properties || {}).forEach(([k, v]) => { if (k.startsWith('_') && !['_year', '_date', '_zname'].includes(k)) return; const s = seen.get(k) || {n: 0, num: 0, date: 0}; s.n++; if (typeof v === 'number') s.num++; if (/^-?\d{3,4}(-\d{2}(-\d{2})?)?$/.test(String(v))) s.date++; seen.set(k, s); }));
        return [...seen.entries()].map(([k, s]) => ({key: k, label: k === '_year' ? T('Année') : k === '_date' ? T('Date') : k === '_zname' ? T('Commune') : k, type: k === '_date' || (s.date / s.n > .8 && /date|annee|year|jour/i.test(k)) ? 'date' : k === '_year' || /^(annee|year|an)$/i.test(k) ? 'year' : s.num / s.n >= .8 ? 'number' : 'text'}));
    }
    const geomKind = fc => { const t = new Set((fc?.features || []).slice(0, 2000).map(f => f.geometry?.type || '')); return [...t].some(x => /Polygon/.test(x)) ? 'polygons' : [...t].some(x => /Line/.test(x)) ? 'lines' : 'points'; };
    /** les résultats lus → des calques (un par fichier, ou un seul si « réunir ») */
    function buildLayers(results, {merge = false, startColor = 0} = {}) {
        const ok = results.filter(r => r.fc && r.fc.features.length);
        const groups = merge && ok.length > 1 ? [{name: ok.map(r => r.name).join(' + ').slice(0, 80), format: [...new Set(ok.map(r => r.format))].join(', '), fc: FC(ok.flatMap(r => r.fc.features.map(f => ({...f, properties: {...f.properties, _fichier: r.name}})))), zone: ok.some(r => r.zone), files: ok.map(r => r.name), cal: ok[0].cal}] : ok.map(r => ({...r, files: [r.name]}));
        return groups.map((g, i) => {
            if (g.layer) return {...g.layer, name: String(g.name).slice(0, 80)}; // 🗺️ une image GeoTIFF : un calque image calé (heritage-carte-donnees-ui.js)
            const nk = Object.keys(g.fc.features[0]?.properties || {}).find(k => COLS.name.test(keyN(k)) || /^(nom_?|name_?)/.test(keyN(k))); // « nom », « titre »… → le nom affiché
            if (nk && nk !== 'name') g.fc.features.forEach(f => { if (f.properties.name == null && f.properties[nk] != null) f.properties.name = String(f.properties[nk]); });
            datesOf(g.fc, g.cal || 'gregorian');
            const fit = fitBudget(g.fc), kind = geomKind(fit.fc), color = PAL[(startColor + i) % PAL.length];
            const data = {...fit.fc, attribution: T('Fichier : {f}', {f: g.files.join(', ').slice(0, 120)})};
            const style = kind === 'points' ? {role: 'none', strokeWidth: 0, pointSize: 4, shape: 'rond', color, labels: false} : kind === 'lines' ? {role: 'line', strokeWidth: 1.6, stroke: color, labels: false} : {role: 'land', strokeWidth: .8, fill: color, fillOpacity: .5, labels: false};
            if (g.zone) Object.assign(style, {role: 'land', strokeWidth: .6, fill: color, fillOpacity: .7, asZones: true});
            return {id: uid('d'), type: 'source', name: String(g.name).slice(0, 80), visible: true, locked: false, opacity: 1, blend: 'normal', style, data,
                meta: {origin: 'fichier', files: g.files, format: g.format, count: fit.fc.features.length, kind, zone: !!g.zone, crs: g.crs || '', crsKey: g.crsKey || '', crsWhy: g.crsWhy || '', cal: g.cal || 'gregorian', ...(g.cols ? {cols: g.cols} : {}), simplified: fit.simplified, dropped: fit.dropped, ...(fit.shortened ? {shortened: fit.shortened} : {}), fields: fieldsOf(fit.fc)}};
        });
    }
    /** les entités sans date lue (GeoJSON, GPX, KML, Shapefile) : la première colonne de date reconnue → _year, _date, _dateText (en grégorien) */
    function datesOf(fc, cal = 'gregorian') {
        const keys = Object.keys(fc.features.find(f => f.properties && !f.properties._year)?.properties || {}), dk = keys.find(k => COLS.date.test(keyN(k))) || keys.find(k => /date|annee|year|when|time/.test(keyN(k)));
        if (!dk) return; fc.features.forEach(f => { const p = f.properties; if (p._year || p[dk] == null) return; const d = readDate(p[dk], cal, p._country || p.pays || p.country || ''); if (d) { p._year = d.y; p._date = isoOf(d); p._dateText = d.text; } });
    }
    const sameCols = rs => { const ks = rs.filter(r => r.fc).map(r => JSON.stringify(Object.keys(r.fc.features[0]?.properties || {}).filter(k => !k.startsWith('_')).sort())); return ks.length > 1 && ks.every(k => k === ks[0]); };

    /* ═════════════ Géotraitement ═════════════ */
    const R_EARTH = 6371.0088;
    const kmBetween = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(x))); };
    /** un cercle géodésique de rayon km autour de [lon, lat] (n côtés) */
    function circle(c, km, n = 72) {
        const r = Math.PI / 180, la = c[1] * r, lo = c[0] * r, d = km / R_EARTH, ring = [];
        for (let i = 0; i <= n; i++) { const b = (i % n) / n * 2 * Math.PI, la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b)), lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2)); ring.push([Math.round(lo2 / r * 1e6) / 1e6, Math.round(la2 / r * 1e6) / 1e6]); }
        return {type: 'Polygon', coordinates: [ring]};
    }
    const polysOf = g => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []);
    const inPolys = (pt, polys) => polys.some(p => inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h)));
    const ringCentroid = r => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length - 1; i++) { const p = r[i], q = r[i + 1], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; } return a ? [x / (3 * a), y / (3 * a)] : r[0]; };
    const centroid = g => { if (g.type === 'Point') return g.coordinates; const P = polysOf(g); if (P.length) { let best = P[0], ba = -1; P.forEach(p => { const a = Math.abs(ringArea(p[0])); if (a > ba) { ba = a; best = p; } }); return ringCentroid(best[0]); } let c = null; eachCoord(g, x => { if (!c) c = x; }); return c; };
    /** 🧩 réunir : les polygones → leur contour commun (les traits partagés disparaissent ; données topologiques de l'app : sommets communs exacts) */
    function dissolve(geoms) {
        const key = c => `${Math.round(c[0] * 1e6)},${Math.round(c[1] * 1e6)}`, segs = new Map();
        geoms.flatMap(polysOf).forEach(p => p.forEach(r => { for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], ka = key(a), kb = key(b); if (ka === kb) continue; const k = ka < kb ? ka + '|' + kb : kb + '|' + ka; const s = segs.get(k); if (s) s.n++; else segs.set(k, {a, b, ka, kb, n: 1}); } }));
        const left = [...segs.values()].filter(s => s.n === 1), from = new Map(); left.forEach(s => { if (!from.has(s.ka)) from.set(s.ka, []); from.get(s.ka).push(s); });
        const used = new Set(), rings = [];
        for (const s0 of left) { if (used.has(s0)) continue; const ring = [s0.a]; let s = s0, guard = 0;
            while (s && !used.has(s) && guard++ < 1e6) { used.add(s); ring.push(s.b); if (s.kb === s0.ka) break; const nx = (from.get(s.kb) || []).find(x => !used.has(x)); s = nx; }
            if (ring.length >= 4 && key(ring[0]) === key(ring[ring.length - 1])) rings.push(ring); }
        if (!rings.length) return {type: 'MultiPolygon', coordinates: geoms.flatMap(polysOf)};
        rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
        const polys = []; rings.forEach(r => { const host = polys.find(p => inRing(r[Math.floor(r.length / 2)], p[0]) && !p.slice(1).some(h => inRing(r[0], h))); if (host) host.push(r); else polys.push([r]); });
        return polys.length === 1 ? {type: 'Polygon', coordinates: polys[0]} : {type: 'MultiPolygon', coordinates: polys};
    }
    /** les voisines : les entités qui partagent au moins un sommet avec les choisies */
    function neighbours(features, chosen) {
        const key = c => `${Math.round(c[0] * 1e6)},${Math.round(c[1] * 1e6)}`, pts = new Set(); chosen.forEach(f => eachCoord(f.geometry, c => pts.add(key(c))));
        return features.filter(f => !chosen.includes(f) && (() => { let hit = false; eachCoord(f.geometry, c => { if (!hit && pts.has(key(c))) hit = true; }); return hit; })());
    }
    /* ✂️ découper : au cadre (exact, Sutherland–Hodgman) ou par une zone (points dedans, lignes coupées aux sommets, zones par leur centre) */
    const clipRingRect = (ring, b) => { let pts = ring.slice(0, -1); const edges = [[p => p[0] >= b[0], (p, q) => { const t = (b[0] - p[0]) / (q[0] - p[0]); return [b[0], p[1] + t * (q[1] - p[1])]; }], [p => p[0] <= b[2], (p, q) => { const t = (b[2] - p[0]) / (q[0] - p[0]); return [b[2], p[1] + t * (q[1] - p[1])]; }],
        [p => p[1] >= b[1], (p, q) => { const t = (b[1] - p[1]) / (q[1] - p[1]); return [p[0] + t * (q[0] - p[0]), b[1]]; }], [p => p[1] <= b[3], (p, q) => { const t = (b[3] - p[1]) / (q[1] - p[1]); return [p[0] + t * (q[0] - p[0]), b[3]]; }]];
        for (const [inside, cut] of edges) { if (!pts.length) break; const out = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], pi = inside(p), qi = inside(q); if (pi) out.push(p); if (pi !== qi) out.push(cut(p, q)); } pts = out; }
        return pts.length >= 3 ? [...pts, pts[0]] : null; };
    const inRect = (c, b) => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];
    function clipFC(fc, {zone = null, bbox = null, keep = 'inside'} = {}) {
        const inside = c => (bbox ? inRect(c, bbox) : inPolys(c, zone));
        const want = c => (keep === 'outside' ? !inside(c) : inside(c));
        const out = [];
        for (const f of fc.features || []) {
            const g = f.geometry; if (!g) continue;
            if (g.type === 'Point') { if (want(g.coordinates)) out.push(f); continue; }
            if (g.type === 'MultiPoint') { const cs = g.coordinates.filter(want); if (cs.length) out.push({...f, geometry: {...g, coordinates: cs}}); continue; }
            if (/Line/.test(g.type)) { const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates, parts = [];
                lines.forEach(l => { let cur = []; l.forEach(c => { if (want(c)) cur.push(c); else { if (cur.length >= 2) parts.push(cur); cur = []; } }); if (cur.length >= 2) parts.push(cur); });
                if (parts.length) out.push({...f, geometry: parts.length === 1 ? {type: 'LineString', coordinates: parts[0]} : {type: 'MultiLineString', coordinates: parts}}); continue; }
            if (bbox && keep !== 'outside') { const ps = polysOf(g).map(p => p.map(r => clipRingRect(r, bbox)).filter(Boolean)).filter(p => p.length && p[0]); if (ps.length) out.push({...f, geometry: ps.length === 1 ? {type: 'Polygon', coordinates: ps[0]} : {type: 'MultiPolygon', coordinates: ps}}); continue; }
            const c = centroid(g); if (c && want(c)) out.push(f);
        }
        return {...fc, features: out};
    }

    /* ═════════════ Au dessin : filtres, couleurs par valeur, calendrier, temps ═════════════ */
    const RAMPS = {acc: null, bleus: ['#eff3ff', '#08519c'], verts: ['#edf8e9', '#006d2c'], rouges: ['#fee5d9', '#a50f15'], violets: ['#f2f0f7', '#54278f'], ambre: ['#fff7bc', '#993404'], gris: ['#f0f0f0', '#252525'], div: ['#2166ac', '#f7f7f7', '#b2182b']};
    const RAMP_LABELS = [['acc', 'Couleur principale'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['rouges', 'Rouges'], ['violets', 'Violets'], ['ambre', 'Jaune → brun'], ['gris', 'Gris'], ['div', 'Bleu ↔ rouge (divergent)']];
    const CAT_PAL = ['#1d6fb8', '#e8590c', '#2a9d8f', '#d7301f', '#7b4bb7', '#f2a900', '#d8468b', '#0f766e', '#8a5a2b', '#6b6b6b'];
    const hex2 = c => { const m = String(c || '').match(/^#?([0-9a-f]{6})$/i); const v = m ? parseInt(m[1], 16) : 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
    const mix = (a, b, t) => { const x = hex2(a), y = hex2(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const rampAt = (stops, t) => { if (stops.length === 2) return mix(stops[0], stops[1], t); return t < .5 ? mix(stops[0], stops[1], t * 2) : mix(stops[1], stops[2], (t - .5) * 2); };
    const calOf = (L, spec) => ({cal: L?.style?.calendar || spec?.calendar?.cal || 'gregorian', double: L?.style?.calDouble ?? !!spec?.calendar?.double, asWritten: !!spec?.calendar?.asWritten});
    const calActive = o => o.cal !== 'gregorian' || o.double || o.asWritten;
    const fmtVal = (v, f, o) => { if (v == null || v === '') return ''; if (f?.type === 'date' || f?.type === 'year') { const d = f.key === '_date' || f.key === '_year' ? null : readDate(v); return d ? fmtDate(d, o) : String(v); } if (typeof v === 'number') return v.toLocaleString('fr-FR', {maximumFractionDigits: 2}); return String(v); };
    const metaFields = L => (Array.isArray(L?.meta?.fields) ? L.meta.fields : []);
    const fieldOf = (L, key) => metaFields(L).find(f => f.key === key) || {key, label: key, type: 'text'};
    const valueOf = (f, key, o, L) => { if (key === '_date' || key === '_year') { const d = dateOfProps(f.properties); return d ? fmtDate(key === '_year' ? {y: d.y, text: d.text} : d, o) : ''; } return fmtVal(f.properties?.[key], fieldOf(L, key), o); };
    /** la bulle : le nom, la date (dans le calendrier choisi), quelques champs */
    function tipText(f, L, o) {
        const p = f.properties || {}, out = []; const nm = p.name || p.label || p.person || p.place || ''; if (nm) out.push(String(nm).slice(0, 300));
        const d = dateOfProps(p); if (d) out.push(fmtDate(d, o));
        metaFields(L).filter(x => !['name', '_date', '_year', 'label'].includes(x.key)).slice(0, 6).forEach(x => { const v = valueOf(f, x.key, o, L); if (v) out.push(`${x.label} : ${v.length > 300 ? v.slice(0, 300) + '…' : v}`); });
        if (p._n > 1) out.push(T('{n} lignes', {n: p._n}));
        return out.join(' · ');
    }
    function classesOf(vals, n, method) {
        const plus = ext.carteStyles?.classesOf?.(vals, n, method); if (plus) return plus; // seuils naturels, écart-type : 🎨 heritage-carte-styles.js
        const v = vals.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return [];
        if (method !== 'egal' && v[0] > 0 && C()?.breaks) return C().breaks(v, n);
        const lo = v[0], hi = v[v.length - 1]; if (hi === lo) return [hi]; const out = []; for (let i = 1; i <= n; i++) out.push(Math.round((lo + (hi - lo) * i / n) * 100) / 100); return out;
    }
    function styler(L, feats, ctx) {
        const st = L.style || {}, spec = ctx?.spec || {}, o = calOf(L, spec), mine = !!L.meta || String(L.source || '').startsWith('clo-');
        if (!mine && !st.valueBy && !st.labelField && !st.sizeBy && !calActive(o)) return null;
        const th = spec.theme || {}, res = {legend: []};
        res.title = f => tipText(f, L, o);
        res.tip = g => { const f = g.features || []; return `${tipText(f[0] || {}, L, o)}${f.length > 1 ? ` (+${f.length - 1})` : ''}`; };
        if (st.labelField) res.label = f => valueOf(f, st.labelField, o, L);
        if (st.valueBy) {
            const fd = fieldOf(L, st.valueBy), raw = feats.map(f => (st.valueBy === '_year' ? yearOfProps(f.properties) : f.properties?.[st.valueBy]));
            const numeric = fd.type !== 'text' || raw.filter(v => v != null && v !== '').every(v => Number.isFinite(+v));
            const title = st.legendTitle || (L.name && fold(L.name) !== fold(fd.label) ? `${L.name} — ${fd.label}` : fd.label);
            if (numeric) {
                const vals = raw.map(v => (v == null || v === '' ? NaN : st.valueBy === '_date' ? NaN : +v)), br = String(st.breaks || '').trim() ? String(st.breaks).split(/[;,\s]+/).map(Number).filter(Number.isFinite).sort((a, b) => a - b) : classesOf(vals, clamp(num(st.classes, 5), 2, 9), st.classMethod);
                const stops = RAMPS[st.ramp] || [th.land || '#fffaf1', st.fill || th.acc || '#d7301f'], colors = br.map((_, i) => rampAt(stops, br.length > 1 ? .12 + .88 * i / (br.length - 1) : 1));
                const cls = v => { for (let i = 0; i < br.length; i++) if (v <= br[i]) return i; return br.length - 1; };
                res.fill = f => { const v = st.valueBy === '_year' ? yearOfProps(f.properties) : +f.properties?.[st.valueBy]; return Number.isFinite(v) && br.length ? colors[cls(v)] : null; };
                const lab = (v, i) => { const lo = i ? br[i - 1] : vals.reduce((m, x) => (Number.isFinite(x) && x < m ? x : m), Infinity); const fv = x => (fd.type === 'year' ? yearLabel(x, {...o, double: false}) : x.toLocaleString('fr-FR', {maximumFractionDigits: 2})); return i ? T('{a} à {b}', {a: fv(lo), b: fv(v)}) : T('jusqu’à {b}', {b: fv(v)}); };
                if (br.length) res.legend.push({kind: 'title', label: title}, ...br.map((b, i) => ({kind: 'box', color: colors[i], op: .9, label: lab(b, i)})));
            } else {
                const count = new Map(); raw.forEach(v => { if (v != null && v !== '') count.set(String(v), (count.get(String(v)) || 0) + 1); });
                const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => x[0]), col = new Map(top.map((v, i) => [v, (st.catColors || {})[v] || CAT_PAL[i % CAT_PAL.length]]));
                res.fill = f => { const v = f.properties?.[st.valueBy]; return v == null || v === '' ? null : col.get(String(v)) || '#a8adb5'; };
                res.legend.push({kind: 'title', label: title}, ...top.map(v => ({kind: 'box', color: col.get(v), op: .9, label: String(v).slice(0, 40)})), ...(count.size > top.length ? [{kind: 'box', color: '#a8adb5', op: .9, label: T('Autres')}] : []));
            }
        }
        if (st.sizeBy) { const vals = feats.map(f => +f.properties?.[st.sizeBy]).filter(Number.isFinite), mx = Math.max(1e-9, ...vals.map(Math.abs)), big = clamp(num(st.maxSize, 14), 4, 40), sz = v => 2 + Math.sqrt(Math.abs(v) / mx) * (big - 2);
            res.size = f => { const v = +f.properties?.[st.sizeBy]; return Number.isFinite(v) ? sz(v) : num(st.pointSize, 3); };
            if (vals.length) { const fd = fieldOf(L, st.sizeBy); res.legend.push({kind: 'title', label: fd.label}, ...[mx, mx / 4].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map(v => ({kind: 'shape', shape: st.shape || 'rond', color: st.color || th.acc || '#d7301f', op: .8, r: sz(v), label: v.toLocaleString('fr-FR', {maximumFractionDigits: 1})}))); } }
        if (!res.legend.length && L.name && mine && st.legend !== false && feats.length) { const k = geomKind({features: feats}); res.legend.push(k === 'points' ? {kind: 'shape', shape: st.shape || 'rond', color: st.color || th.acc, r: 4, label: L.name} : k === 'lines' ? {kind: 'line', color: st.stroke || th.ink, sw: num(st.strokeWidth, 1.5), label: L.name} : {kind: 'fill', color: st.fill || th.land, op: num(st.fillOpacity, .55), label: L.name}); }
        return res;
    }
    /* temps : le curseur (pendant la lecture, sans toucher à la Spec) */
    let liveAt = null;
    const timeOf = spec => (spec?.time?.on && !spec.time.unit ? spec.time : null); // time.unit (siècle, mois, jour, heure) : ⏱️ heritage-carte-temps3d-jour.js
    const timeAt = (spec, tool) => { const t = timeOf(spec); if (!t) return null; const v = tool && liveAt != null ? liveAt : num(t.at, num(t.to, NaN)); return Number.isFinite(v) ? v : null; };
    const whereOk = (p, w) => { const v = p?.[w.key], s = fold(v), x = fold(w.value); switch (w.op) { case 'eq': return s === x; case 'neq': return s !== x; case 'gte': return +v >= +w.value; case 'lte': return +v <= +w.value; case 'empty': return v == null || v === ''; case 'notempty': return !(v == null || v === ''); default: return s.includes(x); } };
    function filter(fc, L, ctx) {
        const st = L.style || {}, spec = ctx?.spec || {}; let feats = fc.features, changed = false;
        // zones : les lignes rattachées à une commune → son contour (plusieurs lignes d'une commune : réunies, nombres additionnés)
        if (st.asZones && L.type === 'source' && communesBase) {
            const by = new Map();
            feats.forEach(f => { const z = f.properties?._zone; if (!z) return; const g = by.get(z); if (g) { g.properties._n = (g.properties._n || 1) + 1; Object.entries(f.properties).forEach(([k, v]) => { if (typeof v === 'number' && !k.startsWith('_') && typeof g.properties[k] === 'number') g.properties[k] += v; }); } else by.set(z, {...f, properties: {...f.properties}}); });
            feats = [...by.values()].map(f => { const z = zoneById(f.properties._zone); return z ? {...f, geometry: zoneGeom(z)} : f; }); changed = true;
        }
        const where = (Array.isArray(L.where) ? L.where : L.where && typeof L.where === 'object' ? Object.values(L.where) : []).filter(w => w && w.key && (w.value !== '' && w.value != null || ['empty', 'notempty'].includes(w.op)));
        if (where.length) { feats = feats.filter(f => where.every(w => whereOk(f.properties, w))); changed = true; }
        const at = timeAt(spec, ctx?.tool);
        if (at != null && !(L.style?.noTime)) { const t = spec.time, win = t.mode === 'window' ? Math.max(1, num(t.window, 10)) : Infinity, y0 = num(t.from, -Infinity);
            const nf = feats.filter(f => { const y = yearOfProps(f.properties); return y == null || (y <= at + 1e-9 && y > at - win && y >= y0); }); if (nf.length !== feats.length) { feats = nf; changed = true; } }
        if (L.clip && (L.clip.zone || L.clip.bbox)) {
            let res = null;
            if (L.clip.zone === '_cadre' && Array.isArray(L.clip.bbox)) res = clipFC({features: feats}, {bbox: L.clip.bbox, keep: L.clip.keep});
            else { const Z = ctx?.dataOf?.(L.clip.zone); const zl = (spec.layers || []).find(x => x.id === L.clip.zone); const zf = Z && zl ? filter(Z, {...zl, clip: null}, {...ctx, spec: {...spec, time: null}}) : Z; const polys = (zf?.features || []).flatMap(f => polysOf(f.geometry)); if (polys.length) res = clipFC({features: feats}, {zone: polys, keep: L.clip.keep}); }
            if (res) { feats = res.features; changed = true; }
        }
        return changed ? {...fc, features: feats} : fc;
    }
    /** ce qui se pose par-dessus : l'année lue (dans le calendrier de la carte) et la note du passage au grégorien */
    function overlay(spec, c) {
        const at = timeAt(spec, c.tool); if (at == null) return '';
        const o = calOf(null, spec), th = c.th || {}, lab = yearLabel(at, {...o, double: o.double || o.cal !== 'gregorian'}), size = Math.max(16, Math.min(30, c.W / 30));
        const x = 24, y = c.H - 72, font = c.fontStack ? c.fontStack(th.font) : 'Georgia,serif';
        let out = `<g data-clo-year="${Math.round(at)}"><text x="${x}" y="${y}" font-family="${esc(font)}" font-size="${size}" font-weight="800" fill="${esc(th.ink || '#222')}" fill-opacity=".55" stroke="${esc(th.bg || '#fff')}" stroke-width="${(size * .18).toFixed(1)}" paint-order="stroke">${esc(lab)}</text></g>`;
        const note = switchNote(spec); if (note) out += `<text x="${x}" y="${y + 16}" font-family="system-ui,sans-serif" font-size="9" fill="${esc(th.ink || '#222')}" opacity=".7" data-clo-note="1">${esc(note.text)} (${esc(T('source : Wikipédia'))})</text>`;
        return out;
    }
    const countriesMem = new WeakMap();
    function switchNote(spec) {
        const t = timeOf(spec); if (!t) return null;
        let cs = countriesMem.get(spec); if (!cs) { cs = new Set(); (spec.layers || []).forEach(L => { const fc = L.data || spec.frozen?.data?.[L.id] || spec.__cl?.[L.id]; (fc?.features || []).slice(0, 5000).forEach(f => { const c = f.properties?._country || f.properties?.country; if (c) cs.add(c); }); }); if (!cs.size && (spec.layers || []).some(L => /famille|clo-genea/.test(L.source || ''))) cs.add('France'); countriesMem.set(spec, cs); }
        const from = num(t.from, -Infinity), sw = [...new Set([...cs].map(switchOf).filter(Boolean))].filter(s => s.first[0] > from || !Number.isFinite(from)).sort((a, b) => a.first[0] - b.first[0]);
        if (!sw.length) return null;
        const list = sw.slice(0, 4).map(s => T('{p} : julien jusqu’en {y}', {p: T(s.label), y: s.first[0]})).join(' ; ');
        return {text: T('Dates comparées en grégorien. {l}', {l: list}), list: sw};
    }
    /** avant collect : le fond des communes (calques rattachés aux communes) */
    async function prepare(spec) { if ((spec.layers || []).some(L => L.style?.asZones)) { try { await loadCommunes(); } catch (_) {} } }

    /* ═════════════ Sources : ma généalogie, données de l'app ═════════════ */
    const hiddenMem = new Map(); let hiddenT = 0;
    async function hiddenIds(ids) {
        if (Date.now() - hiddenT > 60000) { hiddenMem.clear(); hiddenT = Date.now(); }
        const need = [...new Set(ids.map(Number).filter(Boolean))].filter(i => !hiddenMem.has(i));
        for (let i = 0; i < need.length; i += 400) { const chunk = need.slice(i, i + 400); const r = await A().api('cl_hidden', {ids: chunk.join(',')}); const h = new Set((r?.hidden || []).map(Number)); chunk.forEach(x => hiddenMem.set(x, h.has(x))); }
        return new Set(ids.map(Number).filter(i => hiddenMem.get(i)));
    }
    const occMem = new Map();
    async function occupationIds(text) {
        const q = fold(text); if (!q) return null; if (occMem.has(q)) return occMem.get(q);
        const names = (A().state?.bootstrap?.occupations || []).map(o => o.name).filter(n => fold(n).includes(q)).slice(0, 12); if (!names.length) names.push(text);
        const ids = new Set();
        for (const nm of names) { let off = 0, total = Infinity, pages = 0; while (off < total && pages++ < 60) { const r = await A().api('list', {type: 'occupations', occ_name: nm, offset: off}); const ps = r?.people || []; total = Number(r?.total) || 0; ps.forEach(p => ids.add(Number(p.id))); if (!ps.length) break; off += ps.length; } }
        occMem.set(q, ids); return ids;
    }
    async function genealogyLoad(ctx) {
        const p = ctx.params || {};
        const base = await C().familyPoints({families: p.families || [], branch: p.branch || 0, cats: p.cats || [], yearFrom: p.yearFrom || '', yearTo: p.yearTo || '', tag: p.tag || '', persons: p.persons || [], locationMode: p.locationMode || 'combined'}, {spec: ctx.spec, layer: ctx.layer});
        let fs = base.features;
        if (p.occupation) { const ids = await occupationIds(p.occupation); if (ids) fs = fs.filter(f => ids.has(Number(f.properties.person_id))); }
        if (p.living !== 'show' || kiosk()) { const hid = await hiddenIds(fs.map(f => f.properties.person_id)); fs = fs.filter(f => !f.properties.private && !hid.has(Number(f.properties.person_id))); }
        const withDate = f => { const pp = f.properties, d = pp.date ? readDate(pp.date) : null; return {...f, properties: {...pp, name: [pp.person, pp.label].filter(Boolean).join(' — ') || pp.place, _year: pp.year || d?.y || undefined, _date: d && d.y === pp.year ? isoOf(d) : pp.year ? String(pp.year) : undefined, _dateText: pp.date || '', _country: pp.country || ''}}; };
        if (p.what === 'persons') {
            const by = new Map(); fs.forEach(f => { const k = f.properties.person_id; if (!k) return; (by.get(k) || by.set(k, []).get(k)).push(f); });
            const at = p.personAt || 'naiss';
            fs = [...by.values()].map(list => { const s = list.slice().sort((a, b) => (a.properties.year || 9999) - (b.properties.year || 9999)); const f = at === 'last' ? s[s.length - 1] : s.find(x => x.properties.cat === at) || s[0]; const w = withDate(f); w.properties.name = f.properties.person || w.properties.name; return w; });
        } else if (p.what === 'places') {
            const by = new Map(); fs.forEach(f => { const c = f.geometry.coordinates, k = f.properties.place_id || `${c[0].toFixed(4)},${c[1].toFixed(4)}`; const g = by.get(k); if (g) { g.properties.n++; g.persons.add(f.properties.person_id); if (f.properties.year && (!g.properties._year || f.properties.year < g.properties._year)) g.properties._year = f.properties.year; } else by.set(k, {...f, persons: new Set([f.properties.person_id]), properties: {name: f.properties.place, place: f.properties.place, n: 1, _year: f.properties.year || undefined, _country: f.properties.country || ''}}); });
            fs = [...by.values()].map(g => { const {persons, ...f} = g; f.properties.personnes = persons.size; f.properties.evenements = f.properties.n; return f; });
        } else fs = fs.map(withDate);
        return FC(fs);
    }
    const listOf = id => (E()?.list?.() || []).find(d => d.id === id);
    const mappable = () => (E()?.list?.() || []).filter(d => d && d.geo && !d.link && (E().shown ? E().shown(d) : true));
    async function listLoad(ctx) {
        const p = ctx.params || {}, En = E(); if (!En) throw new Error(T('Les listes de données ne sont pas chargées.'));
        const d = listOf(p.id); if (!d) throw new Error(T('Liste introuvable : {k}', {k: p.id || '?'}));
        const inst = await En.installState(d); if (!inst.ok) return FC([], {notice: {text: inst.err || T('« {l} » n’est pas installée : « ＋ Ajouter des données » → 📦 Installer.', {l: T(d.label)})}});
        const st = {...En.blank(), q: p.q || ''};
        if (p.yearFrom || p.yearTo) st.period = {from: num(p.yearFrom, -9999), to: num(p.yearTo, 9999), mode: 'overlap'};
        if (p.near?.km && Number.isFinite(+p.near.lat)) st.near = {lat: +p.near.lat, lon: +p.near.lon, km: +p.near.km, title: p.near.title || ''};
        const dv = En.viewDef ? En.viewDef(d, st) : d, max = clamp(num(p.max, 3000), 10, 10000);
        const r = await En.fetchPage(dv, st, 0, max), spread = !!(r.all && r.all.length > max && En.spreadRows), rows = spread ? En.spreadRows(r.all, x => En.geoOf(dv, x), max) : r.all ? r.all.slice(0, max) : r.rows || []; // une grande liste : max points répartis sur la carte, pas les premiers
        const fields = (d.fields || []).filter(f => f.type !== 'url').slice(0, 12), first = fields.find(f => f.type === 'text') || fields[0];
        const fs = []; rows.forEach(row => { const g = En.geoOf(dv, row); if (!g || !Number.isFinite(+g[0]) || !Number.isFinite(+g[1]) || Math.abs(g[0]) > 90 || Math.abs(g[1]) > 180) return; const pp = {}; fields.forEach(f => { const v = row[f.key]; if (v != null && v !== '' && typeof v !== 'object') pp[f.label || f.key] = v; });
            const P = cleanProps(pp); let nm = ''; try { nm = d.cardTitle?.(row) || (first ? row[first.key] : '') || ''; } catch (_) {} P.name = String(nm).slice(0, 120); const per = En.periodOf(dv, row); if (per) { P._year = per[0]; P._date = String(per[0]); }
            fs.push(feat({type: 'Point', coordinates: [+g[1], +g[0]]}, P)); });
        const total = Number(r.total) || rows.length;
        return FC(fs, {attribution: d.source ? T(d.source) : '', ...(total > rows.length || r.more ? {notice: {text: spread ? T('{n} lignes réparties sur la carte, sur {t} (resserre la période ou la distance pour les avoir toutes).', {n: rows.length, t: total}) : T('Les {n} premières lignes sur {t} (resserre la période ou la distance).', {n: rows.length, t: total})}} : {})});
    }

    /* ═════════════ Les fenêtres (au-dessus de l'outil plein écran) ═════════════ */
    function dlg(title, body, {ok = T('Ajouter'), wide = false, onOk = null, cls = ''} = {}) {
        const el = document.createElement('dialog'); el.className = `clo-dlg${wide ? ' is-wide' : ''}${cls ? ' ' + cls : ''}`; el.dataset.ownClose = '1';
        el.innerHTML = `<form method="dialog" class="clo-in"><header class="clo-head"><h3>${esc(title)}</h3><button type="button" class="cl-tb cl-x" data-clo-x aria-label="${esc(T('Fermer'))}">×</button></header><div class="clo-body">${body}</div>
            <footer class="clo-foot"><span class="clo-msg" data-clo-msg aria-live="polite"></span><span class="cl-sp"></span><button type="button" class="cl-tb" data-clo-x>${esc(T('Fermer'))}</button>${onOk ? `<button type="submit" class="cl-tb cl-pri" data-clo-ok>${esc(ok)}</button>` : ''}</footer></form>`;
        const prev = document.activeElement; document.body.appendChild(el); try { el.showModal(); } catch (_) { el.setAttribute('open', ''); }
        const close = () => { try { el.close(); } catch (_) {} el.remove(); // le clavier revient à l'outil (la touche ↶ Annuler)
            const back = prev?.isConnected && prev.closest?.('dialog.cl-tool[open]') ? prev : document.querySelector('dialog.cl-tool[open] [data-cl-cmd="tools"], dialog.cl-tool[open] [data-cl-cmd="close"]'); try { back?.focus({preventScroll: true}); } catch (_) {} };
        el.addEventListener('cancel', e => { if (e.target !== el) return; /* « Annuler » du choix d'un fichier envoie aussi « cancel » : on l'ignore */ e.preventDefault(); close(); });
        el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
        el.querySelectorAll('[data-clo-x]').forEach(b => b.addEventListener('click', close));
        el.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); if (!onOk) return; const b = el.querySelector('[data-clo-ok]'); b.disabled = true; try { const r = await onOk(el); if (r !== false) close(); } catch (err) { msg(el, err.message || String(err), true); } finally { if (el.isConnected) b.disabled = false; } });
        return {el, close};
    }
    const msg = (el, t, bad = false) => { const m = el.querySelector('[data-clo-msg]'); if (m) { m.textContent = t || ''; m.classList.toggle('is-bad', !!bad); } };
    const optH = (v, l, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;
    /** les lieux de la généalogie (pour « autour de », le centre d'une zone) : [{name, lon, lat}] */
    let placesMem = null;
    async function familyPlaces() {
        if (placesMem && Date.now() - placesMem.t < 60000) return placesMem.list;
        let fc = null; try { fc = await C().familyPoints({}, {}); } catch (_) { fc = FC([]); }
        const m = new Map(); fc.features.forEach(f => { const n = f.properties.place; if (n && !m.has(n)) m.set(n, {name: n, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1]}); });
        placesMem = {t: Date.now(), list: [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))}; return placesMem.list;
    }
    /** « Valombre », « 45.83, 1.26 » ou « centre » → {name, lon, lat} */
    async function resolvePlace(txt, spec) {
        const s = String(txt || '').trim(); const bb = spec?.view?.bbox || [0, 0, 0, 0];
        if (!s || /^(centre|center|centro|mitte|srodek|midden)/i.test(fold(s))) return {name: T('le centre de la carte'), lon: (bb[0] + bb[2]) / 2, lat: (bb[1] + bb[3]) / 2};
        const m = s.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)\s*$/); if (m) { const la = +m[1].replace(',', '.'), lo = +m[2].replace(',', '.'); if (Math.abs(la) <= 90 && Math.abs(lo) <= 180) return {name: `${la}, ${lo}`, lon: lo, lat: la}; }
        const list = await familyPlaces(), f = fold(s), hit = list.find(p => fold(p.name) === f) || list.find(p => fold(p.name).startsWith(f)) || list.find(p => fold(p.name).includes(f));
        if (hit) return hit;
        // les entités nommées des calques de la carte
        for (const L of spec?.layers || []) { const fc = L.data || C()?.dataCache && null; const x = (fc?.features || []).find(ft => fold(ft.properties?.name) === f); if (x) { const c = centroid(x.geometry); if (c) return {name: x.properties.name, lon: c[0], lat: c[1]}; } }
        throw new Error(T('Lieu introuvable : « {p} » (un lieu de ta généalogie, « centre », ou « latitude, longitude »).', {p: s}));
    }
    const placePicker = (name, val = '') => `<input type="text" name="${name}" value="${esc(val)}" list="clo-places" autocomplete="off" placeholder="${esc(T('Un lieu, « centre » ou « 45,83, 1,26 »'))}"><datalist id="clo-places"></datalist>`;
    const fillPlaces = el => familyPlaces().then(list => { const d = el.querySelector('#clo-places'); if (d) d.innerHTML = list.slice(0, 2000).map(p => `<option value="${esc(p.name)}">`).join(''); }).catch(() => {});
    const layersWithData = spec => spec.layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type));
    const polyLayers = spec => spec.layers.filter(L => L.type === 'source' && (L.meta?.kind === 'polygons' || L.meta?.zone || L.style?.asZones || /zone|territoire|communes|departements|arr_|demo/.test(String(L.source || L.meta?.origin || ''))));
    const lnm = L => L.name || T(C()?.sources?.[L.source]?.label || L.type);

    /* ── ＋ Ajouter des données ── */
    function openAdd(tool, {files = null, tab = ''} = {}) {
        if (!hasDoc() || !tool) return null; if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return null; }
        const spec0 = tool.spec(), BS = A().state?.bootstrap || {};
        const tags = (BS.mapTags || []).map(t => [t.gedcom_tag, t.label]);
        const read = []; // résultats lus : {name, format, fc|table, cols, cal, warn}
        const tabs = [['genea', '🌳', 'Ma généalogie'], ['liste', '🧰', 'Données de l’app'], ['fichier', '📄', 'Fichiers']];
        const cur = tab || (files ? 'fichier' : 'genea');
        const quick = (C().hooks?.addItem || []).filter(x => x.top); // ✂ Extrait d'une carte, 🏙 Une ville… (heritage-carte-libre-sig-ui.js)
        const body = `${quick.length ? `<p class="clo-quick">${quick.map(x => `<button type="button" class="cl-tb" data-clo-quick="${esc(x.key)}">${esc(x.icon || '')} ${esc(T(x.label))}</button>`).join('')}</p>` : ''}<div class="clo-tabs" role="tablist">${tabs.map(([k, i, l]) => `<button type="button" role="tab" class="cl-tb" data-clo-tab="${k}" aria-selected="${k === cur}">${i} ${esc(T(l))}</button>`).join('')}</div>
            <section data-clo-pane="genea"${cur === 'genea' ? '' : ' hidden'}>
              <div class="clo-grid">
                <label>${esc(T('Quoi'))}<select name="what">${optH('events', T('Les événements (un point par acte)'), 'events')}${optH('persons', T('Les personnes (un point chacune)'), '')}${optH('places', T('Les lieux (un point par lieu, avec le nombre)'), '')}</select></label>
                <label data-clo-when="persons" hidden>${esc(T('Placées à'))}<select name="personAt">${optH('naiss', T('leur naissance'), 'naiss')}${optH('dec', T('leur décès'), '')}${optH('last', T('leur dernier lieu connu'), '')}</select></label>
                <label>${esc(T('Patronyme'))}<input type="text" name="families" placeholder="${esc(T('Tous (ou : MAZAUD, DURAND)'))}"></label>
                <label>${esc(T('Branche'))}<select name="branch" data-clo-branches>${optH(0, T('Toutes'), 0)}</select></label>
                <label>${esc(T('Type d’acte'))}<select name="tag">${optH('', T('Tous'), '')}${tags.map(([v, l]) => optH(v, T(l), '')).join('')}</select></label>
                <label>${esc(T('Métier'))}<input type="text" name="occupation" list="clo-occ" placeholder="${esc(T('Tous (ou : tisserand)'))}"><datalist id="clo-occ">${(BS.occupations || []).slice(0, 400).map(o => `<option value="${esc(o.name)}">`).join('')}</datalist></label>
                <label>${esc(T('Période'))}<span class="clo-two"><input type="number" name="yearFrom" inputmode="numeric" placeholder="${esc(T('de'))}" aria-label="${esc(T('Depuis l’année'))}"><input type="number" name="yearTo" inputmode="numeric" placeholder="${esc(T('à'))}" aria-label="${esc(T('Jusqu’à l’année'))}"></span></label>
                <label>${esc(T('Représentation', {ctx: 'representation'}))}<select name="repr">${optH('points', T('Points proportionnels'), 'points')}${optH('cat', T('Couleurs par sorte d’acte'), '')}${optH('heat', T('Carte de chaleur'), '')}${optH('hex', T('Hexagones'), '')}</select></label>
              </div>
              <label class="cl-chk"><input type="checkbox" name="hideLiving" checked> ${esc(T('Masquer les personnes vivantes, peut-être vivantes ou confidentielles'))}</label>
              <p class="cl-mini">${esc(T('Les points viennent de ta base : rien ne part sur Internet.'))}</p>
            </section>
            <section data-clo-pane="liste"${cur === 'liste' ? '' : ' hidden'}>
              <input type="search" class="clo-search" data-clo-lsearch placeholder="${esc(T('Chercher une liste (châteaux, moulins, batailles…)'))}" aria-label="${esc(T('Chercher une liste'))}">
              <ul class="clo-lists" data-clo-lists></ul>
              <div class="clo-lsel" data-clo-lsel hidden></div>
            </section>
            <section data-clo-pane="fichier"${cur === 'fichier' ? '' : ' hidden'}>
              <div class="clo-drop" data-clo-drop tabindex="0">⤒ <b>${esc(T('Glisse tes fichiers ici'))}</b> ${esc(T('ou'))} <label class="cl-tb clo-pick">${esc(T('Choisir des fichiers…'))}<input type="file" multiple data-clo-files accept=".geojson,.json,.zip,.gpx,.kml,.kmz,.csv,.tsv,.txt,.xlsx,.ods,.gpkg,.topojson,.gml,.xml,.dxf,.fgb,.tif,.tiff"></label>
                <p class="cl-mini">${esc(T('GeoJSON, Shapefile (.zip), GPX, KML / KMZ, CSV / TSV / XLSX / ODS (latitude et longitude, ou commune, code INSEE, adresse). Plusieurs à la fois : un calque par fichier. Les fichiers sont lus sur l’ordinateur : rien n’est envoyé.'))}</p><p class="cl-mini">${esc(T('Aussi : GeoPackage, TopoJSON, GML, DXF, FlatGeobuf et image GeoTIFF en couleur.'))}</p></div>
              <details class="clo-paste"><summary>${esc(T('Coller un tableau'))}</summary><textarea rows="5" data-clo-paste placeholder="${esc(T('commune ; code INSEE ; valeur…'))}" aria-label="${esc(T('Tableau collé'))}"></textarea><button type="button" class="cl-tb" data-clo-readpaste>${esc(T('Lire le tableau collé'))}</button></details>
              <div data-clo-read class="clo-read"></div>
            </section>`;
        let pane = cur, listSel = null;
        const D = dlg(T('＋ Ajouter des données'), body, {wide: true, ok: T('Ajouter à la carte'), onOk: async el => {
            const spec = tool.spec(); let add = [];
            if (pane === 'genea') {
                const f = Object.fromEntries(new FormData(el.querySelector('form')).entries());
                const params = {what: f.what, personAt: f.personAt, families: String(f.families || '').split(',').map(x => x.trim()).filter(Boolean), branch: Number(f.branch) || 0, tag: f.tag || '', occupation: String(f.occupation || '').trim(), yearFrom: f.yearFrom || '', yearTo: f.yearTo || '', living: el.querySelector('[name="hideLiving"]').checked ? 'hide' : 'show'};
                const nm = [T(f.what === 'persons' ? 'Personnes' : f.what === 'places' ? 'Lieux' : 'Événements'), params.families.join(', '), params.occupation, params.yearFrom || params.yearTo ? `${params.yearFrom || '…'}–${params.yearTo || '…'}` : ''].filter(Boolean).join(' · ');
                const type = f.repr === 'heat' ? 'heat' : f.repr === 'hex' ? 'hex' : 'points';
                add.push({id: uid('g'), type, name: nm, source: 'clo-genea', params, visible: true, locked: false, opacity: 1, blend: 'normal', style: type === 'points' ? {mode: f.repr === 'cat' ? 'cat' : 'prop', size: 4} : {}, meta: {origin: 'genea', fields: [{key: 'name', label: T('Nom'), type: 'text'}, {key: '_year', label: T('Année'), type: 'year'}, {key: 'place', label: T('Lieu'), type: 'text'}]}});
            } else if (pane === 'liste') {
                if (!listSel) throw new Error(T('Choisis d’abord une liste.'));
                const d = listOf(listSel), f = Object.fromEntries(new FormData(el.querySelector('form')).entries());
                const params = {id: listSel, q: f.lq || '', yearFrom: f.lyFrom || '', yearTo: f.lyTo || '', max: 3000};
                if (f.lkm && Number(f.lkm) > 0) { const c = await resolvePlace(f.lnear, spec); params.near = {lat: c.lat, lon: c.lon, km: Number(f.lkm), title: c.name}; }
                const type = f.lrepr === 'heat' ? 'heat' : f.lrepr === 'hex' ? 'hex' : f.lrepr === 'points' ? 'points' : 'source';
                add.push({id: uid('l'), type, name: T(d?.label || listSel), source: 'clo-liste', params, visible: true, locked: false, opacity: 1, blend: 'normal', style: type === 'source' ? {role: 'none', strokeWidth: 0, pointSize: 4, shape: 'rond', color: PAL[spec.layers.length % PAL.length]} : type === 'points' ? {mode: 'prop', size: 4} : {},
                    meta: {origin: 'liste', list: listSel, icon: d?.icon || '🧰', source: {label: d?.source || '', url: d?.sourceUrl || ''}, fields: [{key: 'name', label: T('Nom'), type: 'text'}, {key: '_year', label: T('Année'), type: 'year'}, ...(d?.fields || []).filter(x => x.type !== 'url').slice(0, 12).map(x => ({key: x.label || x.key, label: T(x.label || x.key), type: x.type === 'number' ? 'number' : x.type === 'year' ? 'year' : 'text'}))]}});
            } else {
                await finishTables(el);
                const ok = read.filter(r => r.fc && r.fc.features.length); if (!ok.length) throw new Error(T('Aucun fichier lu avec des positions.'));
                read.forEach((r, i) => { const inp = el.querySelector(`[data-clo-rname="${i}"]`); if (inp?.value.trim()) r.name = inp.value.trim(); });
                add = buildLayers(ok, {merge: !!el.querySelector('[data-clo-merge]')?.checked, startColor: spec.layers.length});
                if (add.some(L => L.meta.zone)) await loadCommunes().catch(() => {});
            }
            if (await ext.cartesSepUi?.sendAdd?.(tool, el, add)) return true; // 🗂 « Sur quelle carte ? » : ailleurs que sur la carte ouverte (heritage-cartes-separees-ui.js)
            const n0 = spec.layers.length; spec.layers.push(...add); tool.set(spec); if (add[0]) tool.select(add[add.length - 1].id);
            A().undoToast ? A().undoToast(T('{n} calque(s) ajouté(s)', {n: add.length}), {undo: () => { const s = tool.spec(); s.layers = s.layers.filter(L => !add.some(a => a.id === L.id)); tool.set(s); }}) : toast(T('{n} calque(s) ajouté(s)', {n: add.length}));
            const big = add.filter(L => L.meta?.simplified || L.meta?.dropped); const out = add.reduce((a, L) => a + (L.meta?.dropped || 0), 0); if (big.length) toast(out ? T('Très lourd : {n} éléments laissés de côté, formes simplifiées.', {n: out.toLocaleString('fr-FR')}) : T('Données très lourdes : simplifiées pour tenir dans la carte.'));
            return n0 >= 0;
        }});
        const el = D.el; ext.cartesSepUi?.targetBox?.(tool, el); // 🗂 « Sur quelle carte ? »
        el.addEventListener('click', e => { const q = e.target.closest('[data-clo-quick]'); if (!q) return; const x = quick.find(i => i.key === q.dataset.cloQuick); D.close(); x?.run(tool, null); });
        el.addEventListener('click', e => { const b = e.target.closest('[data-clo-tab]'); if (!b) return; pane = b.dataset.cloTab; el.querySelectorAll('[data-clo-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); el.querySelectorAll('[data-clo-pane]').forEach(s => { s.hidden = s.dataset.cloPane !== pane; }); if (pane === 'liste') drawLists(); });
        el.querySelector('[name="what"]').addEventListener('change', e => { el.querySelector('[data-clo-when="persons"]').hidden = e.target.value !== 'persons'; });
        A().api?.('branches').then(r => { const s = el.querySelector('[data-clo-branches]'); if (s) s.insertAdjacentHTML('beforeend', (r?.branches || []).map(b => optH(b.id, b.name || b.root_name || `#${b.id}`, '')).join('')); }).catch(() => {});
        /* — 🧰 listes — */
        const drawLists = () => {
            const q = fold(el.querySelector('[data-clo-lsearch]').value), all = mappable().filter(d => !q || fold(T(d.label)).includes(q) || fold(d.label).includes(q) || fold(d.source).includes(q));
            const ul = el.querySelector('[data-clo-lists]');
            ul.innerHTML = all.length ? all.slice(0, 300).map(d => `<li><button type="button" class="clo-li${listSel === d.id ? ' is-sel' : ''}" data-clo-list="${esc(d.id)}"><span aria-hidden="true">${esc(d.icon || '🧰')}</span> <b>${esc(T(d.label))}</b><small>${esc([T(d.group || ''), d.source ? T(d.source) : ''].filter(Boolean).join(' · '))}</small></button></li>`).join('') : `<li class="cl-mini">${esc(T('Aucune liste avec des lieux sur la carte.'))}</li>`;
        };
        el.querySelector('[data-clo-lsearch]').addEventListener('input', drawLists);
        el.querySelector('[data-clo-lists]').addEventListener('click', async e => {
            const b = e.target.closest('[data-clo-list]'); if (!b) return; listSel = b.dataset.cloList; drawLists();
            const d = listOf(listSel), box = el.querySelector('[data-clo-lsel]'); box.hidden = false;
            box.innerHTML = `<h4>${esc(d.icon || '🧰')} ${esc(T(d.label))} ${d.sourceUrl ? extLink(d.sourceUrl) : ''}</h4><p class="cl-mini" data-clo-inst>${esc(T('Vérification…'))}</p>
                <div class="clo-grid"><label>${esc(T('Recherche'))}<input type="search" name="lq"></label>
                <label>${esc(T('Période'))}<span class="clo-two"><input type="number" name="lyFrom" placeholder="${esc(T('de'))}" aria-label="${esc(T('Depuis l’année'))}"><input type="number" name="lyTo" placeholder="${esc(T('à'))}" aria-label="${esc(T('Jusqu’à l’année'))}"></span></label>
                <label>${esc(T('Autour de'))}${placePicker('lnear', '')}</label><label>${esc(T('À moins de (km)'))}<input type="number" name="lkm" min="0" step="1" placeholder="${esc(T('partout'))}"></label>
                <label>${esc(T('Représentation', {ctx: 'representation'}))}<select name="lrepr">${optH('source', T('Symboles'), 'source')}${optH('points', T('Points proportionnels'), '')}${optH('heat', T('Carte de chaleur'), '')}${optH('hex', T('Hexagones'), '')}</select></label></div>`;
            fillPlaces(el);
            const s = await E().installState(d).catch(e2 => ({ok: false, err: e2.message})); const p = box.querySelector('[data-clo-inst]'); if (!p || listSel !== d.id) return;
            if (s.ok) p.textContent = T('✓ Installée — {s}', {s: d.source ? T(d.source) : ''});
            else { p.innerHTML = `${esc(s.err || T('Pas encore installée sur cet ordinateur.'))} ${d.install && !kiosk() ? `<button type="button" class="cl-tb" data-clo-install>📦 ${esc(T('Installer'))}</button>` : ''}<span data-clo-insthost></span>`;
                p.querySelector('[data-clo-install]')?.addEventListener('click', () => { try { Promise.resolve(d.install(p.querySelector('[data-clo-insthost]'))).catch(err => msg(el, err.message || String(err), true)); } catch (err) { msg(el, err.message || String(err), true); } }); }
        });
        /* — 📄 fichiers — */
        const drawRead = () => {
            const box = el.querySelector('[data-clo-read]'), cals = calendars();
            const tot = read.reduce((s, r) => s + (r.fc?.features.length || r.table?.rows.length || 0), 0), bytes = read.reduce((s, r) => s + (r.bytes || 0), 0);
            box.innerHTML = read.length ? `<ul class="clo-files">${read.map((r, i) => {
                if (r.error) return `<li class="is-bad"><b>${esc(r.name)}</b> <span class="cl-warn">⚠ ${esc(r.error)}</span></li>`;
                const t = r.table, cols = r.cols || {}, sel = (k, lab) => `<label>${esc(T(lab))}<select data-clo-col="${i}" data-k="${k}">${optH('', '—', cols[k] ?? '')}${t.head.map((h, j) => optH(j, h, cols[k] ?? '')).join('')}</select></label>`;
                return `<li><div class="clo-frow"><input type="text" value="${esc(r.name)}" data-clo-rname="${i}" aria-label="${esc(T('Nom du calque'))}" maxlength="80"><span class="clo-fmt">${esc(r.format)}</span><span>${r.fc ? esc(T('{n} élément(s)', {n: r.fc.features.length.toLocaleString('fr-FR')})) : esc(T('{n} ligne(s)', {n: t.rows.length.toLocaleString('fr-FR')}))}${r.crs && r.crs !== 'WGS84' ? ` · ${esc(T('converti depuis {c}', {c: r.crs}))}` : ''}</span><button type="button" class="cl-ib" data-clo-rm="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer « {n} »', {n: r.name}))}">🗑</button></div>
                    ${t ? `<div class="clo-grid clo-cols">${sel('lat', 'Latitude')}${sel('lon', 'Longitude')}${sel('insee', 'Code INSEE')}${sel('commune', 'Commune')}${sel('dep', 'Département')}${sel('adresse', 'Adresse')}${sel('name', 'Nom')}${sel('date', 'Date')}${sel('country', 'Pays')}
                        <label>${esc(T('Calendrier de la date'))}<select data-clo-cal="${i}">${optH('gregorian', T('Grégorien'), r.cal)}${optH('pays', T('Julien jusqu’au passage du pays au grégorien'), r.cal)}${cals.filter(c => c[0] !== 'gregorian').map(([k, l]) => optH(k, T(l), r.cal)).join('')}</select></label></div>
                        ${r.miss?.length ? `<p class="cl-warn">⚠ ${esc(T('{n} ligne(s) sans position reconnue (lignes {l}…)', {n: r.miss.length, l: r.miss.slice(0, 5).join(', ')}))}</p>` : ''}${r.fc ? `<p class="cl-mini">✓ ${esc(r.mode === 'zone' ? T('{n} ligne(s) rattachée(s) aux contours des communes', {n: r.fc.features.length}) : T('{n} point(s) placé(s)', {n: r.fc.features.length}))}</p>` : ''}` : ''}${r.lost?.length ? `<p class="cl-warn">⚠ ${esc(r.lost.join(' ; '))}</p>` : ''}</li>`; }).join('')}</ul>
                ${read.filter(r => r.fc || r.table).length > 1 ? `<label class="cl-chk"${sameCols(read) ? '' : ' hidden'}><input type="checkbox" data-clo-merge> ${esc(T('Réunir en un seul calque (mêmes colonnes)'))}</label>` : ''}
                ${tot > LIM.heavyFeatures || bytes > LIM.heavyBytes ? `<p class="cl-warn">⚠ ${esc(T('Beaucoup de données ({n} éléments) : la carte peut devenir lente, et les formes seront simplifiées pour tenir dans la carte.', {n: tot.toLocaleString('fr-FR')}))}</p>` : ''}` : '';
        };
        const tableFc = async r => { try { const res = await tableToFC(r.table, r.cols, {cal: r.cal}); r.fc = res.fc; r.mode = res.mode; r.miss = res.miss; r.lost = [...(r.lost0 = r.lost0 || r.lost || []), ...res.lost]; r.zone = res.mode === 'zone'; r.error = ''; } catch (e) { r.fc = null; r.miss = []; msg(el, `${r.name} : ${e.message}`, true); } };
        const finishTables = async () => { for (const r of read) if (r.table && !r.fc) await tableFc(r); };
        const addResults = async (name, list, bytes) => { for (const r of list) { const x = {...r, bytes, cal: 'gregorian'}; if (x.table) { x.cols = guessCols(x.table.head); if (Object.keys(x.cols).some(k => ['lat', 'insee', 'commune', 'adresse'].includes(k))) await tableFc(x); } read.push(x); } };
        const readFiles = async fl => {
            msg(el, T('Lecture…'));
            for (const f of [...fl]) { try { const b = new Uint8Array(await f.arrayBuffer()); await addResults(f.name, await readFile(f.name, b), b.length); } catch (e) { read.push({name: f.name, error: e.message || String(e)}); } }
            msg(el, ''); drawRead();
        };
        el.querySelector('[data-clo-files]').addEventListener('change', e => { readFiles(e.target.files); e.target.value = ''; });
        const drop = el.querySelector('[data-clo-drop]');
        el.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); drop.classList.add('is-over'); } });
        el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) drop.classList.remove('is-over'); });
        el.addEventListener('drop', e => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); drop.classList.remove('is-over'); pane = 'fichier'; el.querySelector('[data-clo-tab="fichier"]').click(); readFiles(e.dataTransfer.files); });
        el.querySelector('[data-clo-readpaste]').addEventListener('click', async () => { const ta = el.querySelector('[data-clo-paste]'); if (!ta.value.trim()) return; try { await addResults(T('Tableau collé'), [{name: T('Tableau collé'), format: T('collé'), table: pasteTable(ta.value)}], ta.value.length); ta.value = ''; } catch (e) { read.push({name: T('Tableau collé'), error: e.message}); } drawRead(); });
        el.querySelector('[data-clo-read]').addEventListener('change', async e => {
            const t = e.target;
            if (t.dataset.cloCol != null) { const r = read[+t.dataset.cloCol]; r.cols = {...r.cols}; if (t.value === '') delete r.cols[t.dataset.k]; else r.cols[t.dataset.k] = Number(t.value); r.fc = null; await tableFc(r); drawRead(); }
            if (t.dataset.cloCal != null) { const r = read[+t.dataset.cloCal]; r.cal = t.value; r.fc = null; await tableFc(r); drawRead(); }
        });
        el.querySelector('[data-clo-read]').addEventListener('click', e => { const b = e.target.closest('[data-clo-rm]'); if (!b) return; read.splice(+b.dataset.cloRm, 1); drawRead(); });
        if (files?.length) readFiles(files);
        if (cur === 'liste') drawLists();
        return D;
    }

    /* ── 🧰 Les outils ── */
    const zoneStyle = color => ({role: 'none', fill: color, fillOpacity: .12, stroke: color, strokeWidth: 1.6, dash: 'tirets', labels: false});
    const newSrcLayer = (name, fc, style, meta) => ({id: uid('z'), type: 'source', name, visible: true, locked: false, opacity: 1, blend: 'normal', style, data: FC(fc.features), meta});
    /** l'aperçu d'une zone : le cadre de la carte (ce qu'on voit), quelques points des calques, et le cercle — dessin simple, sans fond */
    function zonePreviewSvg(spec, c, km, ext) {
        const vb = spec.view?.bbox || [c.lon - 1, c.lat - 1, c.lon + 1, c.lat + 1], ring = circle([c.lon, c.lat], km, 48).coordinates[0], db = ext?.bbox, pts = ext?.pts || [];
        const xs = [vb[0], vb[2], ...(db ? [db[0], db[2]] : []), ...ring.map(q => q[0])], ys = [vb[1], vb[3], ...(db ? [db[1], db[3]] : []), ...ring.map(q => q[1])];
        let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180) || 1;
        const pad = Math.max((x1 - x0) * k, y1 - y0) * .06 || .01; x0 -= pad / k; x1 += pad / k; y0 -= pad; y1 += pad;
        const W = 300, H = Math.round(Math.min(220, Math.max(120, W * (y1 - y0) / ((x1 - x0) * k || 1)))), sx = W / ((x1 - x0) || 1), sy = H / ((y1 - y0) || 1);
        const X = lon => ((lon - x0) * sx).toFixed(1), Y = lat => ((y1 - lat) * sy).toFixed(1);
        const dots = pts.filter(q => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1).slice(0, 600).map(q => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="1.6"/>`).join('');
        return `<svg class="clo-zprev" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(T('Aperçu : le cadre de la carte et la zone'))}">
            <rect x="${X(vb[0])}" y="${Y(vb[3])}" width="${((vb[2] - vb[0]) * sx).toFixed(1)}" height="${((vb[3] - vb[1]) * sy).toFixed(1)}" fill="none" stroke="currentColor" stroke-width="1.5"/>
            <g fill="currentColor" opacity=".55">${dots}</g>
            <polygon points="${ring.map(q => `${X(q[0])},${Y(q[1])}`).join(' ')}" fill="#d7301f" fill-opacity=".15" stroke="#d7301f" stroke-width="1.5" stroke-dasharray="4 3"/></svg>
            <p class="cl-mini">▭ ${esc(T('le cadre de la carte'))} · ● ${esc(T('les données de la carte'))} · <span style="color:#d7301f">◯ ${esc(T('la zone'))}</span></p>`;
    }
    /** les données de la carte (sans les zones déjà tracées) : leurs points et leur étendue [o, s, e, n] */
    async function mapExtent(spec) {
        let data = {}; try { data = spec.frozen?.data || await C().collect(spec) || {}; } catch (_) { data = {}; }
        const pts = [], b = [Infinity, Infinity, -Infinity, -Infinity]; (spec.layers || []).forEach(L => { if (L.visible === false || L.meta?.tool === 'zone') return; const fc = data[L.id] || L.data; (fc?.features || []).forEach(ft => { try { eachCoord(ft.geometry, q => { if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) return; if (pts.length < 20000) pts.push(q); if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; }); } catch (_) {} }); }); // l'étendue : toutes les données ; les points de l'aperçu : 20 000 au plus
        if (!pts.length) return {pts, bbox: null};
        return {pts: pts.filter((_, i) => i % Math.ceil(pts.length / 800) === 0), bbox: b};
    }
    /** la zone touche-t-elle les données de la carte (ou, sans données, son cadre), un peu élargi ? */
    const zoneNearView = (spec, c, km, ext) => { const vb = ext?.bbox || spec.view?.bbox; if (!vb) return true; const w = vb[2] - vb[0], h = vb[3] - vb[1], r = km / 111.2, k = Math.cos(c.lat * Math.PI / 180) || 1;
        return c.lon + r / k >= vb[0] - w * .25 && c.lon - r / k <= vb[2] + w * .25 && c.lat + r >= vb[1] - h * .25 && c.lat - r <= vb[3] + h * .25; };
    function toolZone(spec, {tool}) {
        return new Promise(res => {
            const others = layersWithData(spec).filter(L => L.meta?.tool !== 'zone'), extP = mapExtent(spec);
            const D = dlg(T('📏 Zone « à moins de X km »'), `<div class="clo-grid"><label>${esc(T('Autour de'))}${placePicker('center', T('centre'))}</label><label>${esc(T('Rayon (km)'))}<input type="number" name="km" value="10" min="0.1" step="0.1" required></label></div>
                ${others.length ? `<fieldset class="clo-fs"><legend>${esc(T('Ne garder que ce qui est dans la zone, pour :'))}</legend>${others.map(L => `<label class="cl-chk"><input type="checkbox" name="clip" value="${esc(L.id)}"> ${esc(lnm(L))}</label>`).join('')}</fieldset>` : ''}
                <p class="cl-mini">${esc(T('Par exemple : tous les lieux à moins de 10 km de Tulle. La zone devient un calque (à styler, à masquer) ; ↶ Annuler la retire.'))}</p>
                <p><button type="button" class="cl-tb" data-clo-zprev aria-expanded="false">👁 ${esc(T('Aperçu'))}</button></p><div class="clo-zprev-box" data-clo-zprevbox hidden></div>
                <div class="cl-warn" data-clo-zfar hidden><span data-clo-zfartxt></span> <button type="button" class="cl-tb cl-pri" data-clo-zgo>${esc(T('Dessiner quand même et recentrer'))}</button></div>`, {ok: T('Dessiner la zone'), onOk: async el => {
                const f = new FormData(el.querySelector('form')), c = await resolvePlace(f.get('center'), spec), km = Number(f.get('km')); if (!(km > 0)) throw new Error(T('Le rayon doit être plus grand que 0.'));
                const ext = await extP, key = `${c.lon},${c.lat},${km}`, far = !zoneNearView(spec, c, km, ext), warn = el.querySelector('[data-clo-zfar]');
                if (far && el.dataset.zfar !== key) {
                    el.dataset.zfar = key; warn.hidden = false;
                    warn.querySelector('[data-clo-zfartxt]').textContent = `⚠ ${T('« {p} » est hors de la carte : la zone ne touche aucune donnée de cette carte (elles sont à environ {d} km). Si tu continues, la carte sera recentrée sur la zone, qui sera vide.', {p: c.name, d: Math.round(ext?.bbox ? kmBetween([c.lon, c.lat], [(ext.bbox[0] + ext.bbox[2]) / 2, (ext.bbox[1] + ext.bbox[3]) / 2]) : 0).toLocaleString('fr-FR')})}`;
                    const box = el.querySelector('[data-clo-zprevbox]'); box.innerHTML = zonePreviewSvg(spec, c, km, ext); box.hidden = false; el.querySelector('[data-clo-zprev]').setAttribute('aria-expanded', 'true');
                    return false;
                }
                const s = clone(spec), L = newSrcLayer(T('À moins de {km} km de {p}', {km: km.toLocaleString('fr-FR'), p: c.name}), FC([feat(circle([c.lon, c.lat], km), {name: T('À moins de {km} km de {p}', {km, p: c.name}), km})]), zoneStyle(s.theme?.acc || '#d7301f'), {origin: 'outil', tool: 'zone', center: [c.lon, c.lat], km, kind: 'polygons', fields: []});
                s.layers.push(L); f.getAll('clip').forEach(id => { const x = s.layers.find(y => y.id === id); if (x) x.clip = {zone: L.id, keep: 'inside'}; });
                const r = Math.max(km * 1.25 / 111.2, .01), k = Math.cos(c.lat * Math.PI / 180) || 1; if (!f.getAll('clip').length || far) s.view.bbox = [c.lon - r / k * 1.4, c.lat - r, c.lon + r / k * 1.4, c.lat + r];
                res(s); toast(T('Zone dessinée : ↶ Annuler pour la retirer')); }});
            const resetFar = () => { if (!D.el.dataset.zfar) return; delete D.el.dataset.zfar; D.el.querySelector('[data-clo-zfar]').hidden = true; };
            D.el.querySelector('[data-clo-zgo]').addEventListener('click', () => D.el.querySelector('[data-clo-ok]').click());
            const prevBtn = D.el.querySelector('[data-clo-zprev]'), prevBox = D.el.querySelector('[data-clo-zprevbox]');
            const drawPrev = async () => { const f = new FormData(D.el.querySelector('form')), km = Number(f.get('km')); if (!(km > 0)) { msg(D.el, T('Le rayon doit être plus grand que 0.'), true); return; }
                try { const c = await resolvePlace(f.get('center'), spec), ext = await extP; prevBox.innerHTML = zonePreviewSvg(spec, c, km, ext) + (zoneNearView(spec, c, km, ext) ? '' : `<p class="cl-warn">⚠ ${esc(T('« {p} » est hors de la carte.', {p: c.name}))}</p>`); msg(D.el, ''); } catch (e) { prevBox.innerHTML = ''; msg(D.el, e.message || String(e), true); } };
            prevBtn.addEventListener('click', () => { const open = prevBox.hidden; prevBox.hidden = !open; prevBtn.setAttribute('aria-expanded', String(open)); if (open) drawPrev(); });
            D.el.querySelector('form').addEventListener('input', () => { resetFar(); if (!prevBox.hidden) { clearTimeout(D.el._zt); D.el._zt = setTimeout(drawPrev, 350); } });
            fillPlaces(D.el); D.el.addEventListener('close', () => res(null)); D.el.querySelectorAll('[data-clo-x]').forEach(b => b.addEventListener('click', () => res(null)));
        });
    }
    async function toolReunir(spec, {tool}) {
        const polys = polyLayers(spec).concat(spec.layers.filter(L => L.type === 'source' && !polyLayers(spec).includes(L)));
        if (!polys.length) { toast(T('Ajoute d’abord un calque de communes (＋ Calque → Communes de France, ou un fichier).')); return null; }
        const data = await C().collect(spec);
        return new Promise(res => {
            let src = polys[0].id, chosen = new Set();
            const featsOf = id => (data[id]?.features || []).filter(f => /Polygon/.test(f.geometry?.type || ''));
            const D = dlg(T('🧩 Réunir des communes'), `<div class="clo-grid"><label>${esc(T('Depuis le calque'))}<select name="src">${polys.map(L => optH(L.id, lnm(L), src)).join('')}</select></label><label>${esc(T('Nom du territoire'))}<input type="text" name="nm" value="${esc(T('Mon territoire'))}" maxlength="80"></label></div>
                <div class="clo-grid"><label>${esc(T('Chercher'))}<input type="search" data-clo-q placeholder="${esc(T('nom ou code'))}"></label><label>${esc(T('Ou coller des noms / codes INSEE'))}<input type="text" data-clo-codes placeholder="${esc(T('Valombre, 87085…'))}"></label></div>
                <div class="clo-row"><button type="button" class="cl-tb" data-clo-neigh>＋ ${esc(T('Les voisines'))}</button><button type="button" class="cl-tb" data-clo-none>${esc(T('Tout décocher'))}</button><span class="cl-mini" data-clo-count></span></div>
                <ul class="clo-checks" data-clo-checks></ul><p class="cl-mini">${esc(T('Les traits entre les communes choisies disparaissent : il ne reste que le contour du territoire (une ancienne paroisse, un « pays »).'))}</p>`, {ok: T('Réunir'), onOk: async el => {
                const fs = featsOf(src).filter((f, i) => chosen.has(i)); if (fs.length < 1) throw new Error(T('Coche au moins une commune.'));
                const nm = String(new FormData(el.querySelector('form')).get('nm') || '').trim() || T('Mon territoire');
                const s = clone(spec), col = s.theme?.acc || '#d7301f';
                s.layers.push(newSrcLayer(nm, FC([feat(dissolve(fs.map(f => f.geometry)), {name: nm, communes: fs.length, liste: fs.map(f => f.properties?.name).filter(Boolean).join(', ').slice(0, 380)})]), {role: 'land', fill: col, fillOpacity: .25, stroke: col, strokeWidth: 2.2, labels: true, size: 13}, {origin: 'outil', tool: 'reunir', kind: 'polygons', fields: [{key: 'name', label: T('Nom'), type: 'text'}, {key: 'communes', label: T('Communes'), type: 'number'}]}));
                res(s); toast(T('« {n} » : {k} communes réunies', {n: nm, k: fs.length})); }});
            const el = D.el;
            const draw = () => { const q = fold(el.querySelector('[data-clo-q]').value), fs = featsOf(src); const all = fs.map((f, i) => [f, i]).filter(([f]) => !q || fold(f.properties?.name).includes(q) || fold(f.properties?.code).startsWith(q)).sort((a, b) => (chosen.has(b[1]) - chosen.has(a[1])) || String(a[0].properties?.name).localeCompare(String(b[0].properties?.name), 'fr')), items = all.slice(0, 400);
                el.querySelector('[data-clo-checks]').innerHTML = items.length ? items.map(([f, i]) => `<li><label class="cl-chk"><input type="checkbox" data-i="${i}"${chosen.has(i) ? ' checked' : ''}> ${esc(f.properties?.name || '#' + i)}${f.properties?.code ? ` <small>${esc(f.properties.code)}</small>` : ''}</label></li>`).join('') + (all.length > items.length ? `<li class="cl-mini">${esc(T('Les {n} premiers sur {t} : cherche un nom pour voir les autres.', {n: items.length, t: all.length}))}</li>` : '') : `<li class="cl-mini">${esc(T('Aucune forme dans ce calque (déplace la carte pour charger les communes).'))}</li>`;
                el.querySelector('[data-clo-count]').textContent = T('{n} choisie(s)', {n: chosen.size}); };
            el.querySelector('[name="src"]').addEventListener('change', e => { src = e.target.value; chosen = new Set(); draw(); });
            el.querySelector('[data-clo-q]').addEventListener('input', draw);
            el.querySelector('[data-clo-codes]').addEventListener('change', e => { const ws = e.target.value.split(/[,;\n]+/).map(fold).filter(Boolean); featsOf(src).forEach((f, i) => { if (ws.includes(fold(f.properties?.name)) || ws.includes(fold(f.properties?.code))) chosen.add(i); }); draw(); });
            el.querySelector('[data-clo-checks]').addEventListener('change', e => { const i = Number(e.target.dataset.i); if (e.target.checked) chosen.add(i); else chosen.delete(i); el.querySelector('[data-clo-count]').textContent = T('{n} choisie(s)', {n: chosen.size}); });
            el.querySelector('[data-clo-neigh]').addEventListener('click', () => { const fs = featsOf(src); neighbours(fs, fs.filter((f, i) => chosen.has(i))).forEach(f => chosen.add(fs.indexOf(f))); draw(); });
            el.querySelector('[data-clo-none]').addEventListener('click', () => { chosen = new Set(); draw(); });
            el.addEventListener('close', () => res(null)); el.querySelectorAll('[data-clo-x]').forEach(b => b.addEventListener('click', () => res(null)));
            draw();
        });
    }
    function toolDecouper(spec, {sel}) {
        const targets = layersWithData(spec); if (!targets.length) { toast(T('Aucun calque à découper.')); return null; }
        const zones = spec.layers.filter(L => L.type === 'source');
        return new Promise(res => {
            const D = dlg(T('✂️ Découper'), `<div class="clo-grid"><label>${esc(T('Le calque'))}<select name="lid">${targets.map(L => optH(L.id, lnm(L), targets.some(x => x.id === sel) ? sel : targets[targets.length - 1].id)).join('')}</select></label>
                <label>${esc(T('Par'))}<select name="zone">${optH('_cadre', T('Le cadre de la carte (ce qu’on voit)'), '_cadre')}${zones.map(L => optH(L.id, T('Les formes de « {n} »', {n: lnm(L)}), '')).join('')}</select></label>
                <label>${esc(T('Garder'))}<select name="keep">${optH('inside', T('ce qui est dedans'), 'inside')}${optH('outside', T('ce qui est dehors'), '')}</select></label></div>
                <p class="cl-mini">${esc(T('Les données ne sont pas effacées : la découpe s’enlève dans le panneau du calque (« Filtres »), ou par ↶ Annuler. Au cadre, les zones sont coupées net ; par une forme, une zone est gardée si son centre est dedans.'))}</p>`, {ok: T('Découper'), onOk: el => {
                const f = new FormData(el.querySelector('form')), s = clone(spec), L = s.layers.find(x => x.id === f.get('lid')); if (!L) return false;
                if (f.get('zone') === L.id) throw new Error(T('Un calque ne se découpe pas par lui-même.'));
                L.clip = {zone: f.get('zone'), keep: f.get('keep'), ...(f.get('zone') === '_cadre' ? {bbox: s.view.bbox.slice()} : {})};
                res(s); toast(T('« {n} » découpé : ↶ Annuler pour revenir', {n: lnm(L)})); }});
            D.el.addEventListener('close', () => res(null)); D.el.querySelectorAll('[data-clo-x]').forEach(b => b.addEventListener('click', () => res(null)));
        });
    }
    /** les années des données (pour le curseur) : [de, à] */
    function yearsRange(spec, data) {
        let a = Infinity, b = -Infinity;
        spec.layers.forEach(L => { if (L.visible === false) return; const fc = data?.[L.id] || L.data; (fc?.features || []).forEach(f => { const y = yearOfProps(f.properties); if (y != null) { if (y < a) a = y; if (y > b) b = y; } }); });
        return Number.isFinite(a) && b > a ? [Math.floor(a), Math.ceil(b)] : null;
    }
    async function toolTemps(spec, {tool}) {
        if (spec.time?.on) { const s = clone(spec); s.time = {...s.time, on: false}; liveAt = null; toast(T('Animation dans le temps arrêtée')); return s; }
        const r = yearsRange(spec, await C().collect(spec)); if (!r) { toast(T('Aucune date dans les calques visibles : rien à animer.')); return null; }
        const s = clone(spec); s.time = {on: true, from: r[0], to: r[1], at: r[0], step: r[1] - r[0] > 150 ? 5 : 1, mode: 'cumul', window: 10, ...(spec.time ? {mode: spec.time.mode || 'cumul', window: spec.time.window || 10} : {})};
        liveAt = null; ensureKindTime(); toast(T('⏳ Animation : le curseur est sous la carte (▶ pour lire)')); return s;
    }
    /** relier au 🎞 Studio d'animation : la sorte « cartelibre » sait se dessiner à une année (comme un diagramme daté) */
    function ensureKindTime() {
        const K = ext.diagramRender?.KINDS?.cartelibre; if (!K || K.time) return !!K;
        K.time = {range: s => { const t = s?.time; if (!t?.on || t.unit) return []; const a = num(t.from, NaN), b = num(t.to, NaN); return Number.isFinite(a) && Number.isFinite(b) && b > a ? [a, b] : []; },
            at: (s, y) => ({...s, time: {...(s.time || {}), on: true, at: y}})};
        return true;
    }
    async function toStudio(tool) {
        const spec = tool.spec(); if (!spec.time?.on) { toast(T('Lance d’abord ⏳ Animation dans le temps.')); return; }
        if (typeof ext.openAnimStudio !== 'function') { toast(T('Le Studio d’animation n’est pas chargé.'), 'error'); return; }
        ensureKindTime(); const name = tool.el.querySelector('[data-cl-name]')?.value || spec.title || T('Ma carte');
        try { if (tool.id()) await tool.save(); } catch (_) {}
        await tool.close({silent: false}); liveAt = null;
        ext.openAnimStudio({diagram: {spec: {...spec, kind: 'cartelibre', o: {...(spec.o || {})}}, name}});
    }

    /* ── le curseur du temps, sous la carte ── */
    let playT = 0;
    function timeBar(tool) {
        const spec = tool.spec(), t = timeOf(spec), stick = tool.el.querySelector('.cl-stick'); let bar = tool.el.querySelector('.clo-time');
        if (!t) { if (bar) bar.remove(); clearInterval(playT); playT = 0; liveAt = null; return; }
        const o = calOf(null, spec), at = liveAt ?? num(t.at, t.from), lab = yearLabel(at, {...o, double: o.double || o.cal !== 'gregorian'}), note = switchNote(spec);
        if (bar && bar.dataset.sig === `${t.from}|${t.to}|${t.step}|${t.mode}|${t.window}|${o.cal}|${o.double}`) { const r = bar.querySelector('[data-clo-range]'); if (document.activeElement !== r) r.value = at; bar.querySelector('[data-clo-ylab]').textContent = lab; return; }
        if (!bar) { bar = document.createElement('div'); bar.className = 'clo-time'; bar.dataset.uiOff = '1'; /* l'année est écrite à côté : pas de case chiffrée en plus */ bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', T('Animation dans le temps')); const map = tool.el.querySelector('[data-cl-map]'); if (map) map.insertAdjacentElement('afterend', bar); else (stick || tool.el.querySelector('.cl-canvas')).appendChild(bar); }
        bar.dataset.sig = `${t.from}|${t.to}|${t.step}|${t.mode}|${t.window}|${o.cal}|${o.double}`;
        bar.innerHTML = `<button type="button" class="cl-tb" data-cl-cmd="clo-play" aria-label="${esc(T('Lire / arrêter'))}">${playT ? '⏸' : '▶'}</button>
            <input type="range" min="${t.from}" max="${t.to}" step="${Math.max(1, num(t.step, 1))}" value="${at}" data-clo-range aria-label="${esc(T('Année'))}">
            <b class="clo-ylab" data-clo-ylab>${esc(lab)}</b>
            <select data-clo-tmode aria-label="${esc(T('Ce qu’on voit'))}">${optH('cumul', T('Tout jusqu’à l’année'), t.mode)}${optH('window', T('Les {n} dernières années', {n: num(t.window, 10)}), t.mode)}</select>
            <button type="button" class="cl-tb" data-cl-cmd="clo-studio" title="${esc(T('En faire une vidéo dans le Studio d’animation'))}">🎞 ${esc(T('Studio'))}</button>
            <button type="button" class="cl-ib" data-cl-cmd="clo-timeoff" title="${esc(T('Arrêter l’animation'))}" aria-label="${esc(T('Arrêter l’animation'))}">×</button>
            ${note ? `<p class="cl-mini clo-note">📅 ${esc(note.text)} ${extLink(SWITCH_URL)}</p>` : ''}`;
        const range = bar.querySelector('[data-clo-range]');
        range.addEventListener('input', () => { liveAt = Number(range.value); bar.querySelector('[data-clo-ylab]').textContent = yearLabel(liveAt, {...o, double: o.double || o.cal !== 'gregorian'}); tool.drawMap(); });
        range.addEventListener('change', () => commitAt(tool, Number(range.value)));
        bar.querySelector('[data-clo-tmode]').addEventListener('change', e => { const s = tool.spec(); s.time = {...s.time, mode: e.target.value}; tool.set(s); });
    }
    function commitAt(tool, v) { const s = tool.spec(); if (!s.time) return; s.time = {...s.time, at: v}; liveAt = null; tool.set(s); }
    function play(tool) {
        const bar = tool.el.querySelector('.clo-time'); if (!bar) return;
        if (playT) { clearInterval(playT); playT = 0; commitAt(tool, liveAt ?? Number(bar.querySelector('[data-clo-range]').value)); return; }
        const t = tool.spec().time, st = Math.max(1, num(t.step, 1)); let v = liveAt ?? num(t.at, t.from); if (v >= t.to) v = t.from;
        playT = setInterval(() => { if (!tool.el.isConnected) { clearInterval(playT); playT = 0; return; } v = Math.min(t.to, v + st); liveAt = v; tool.drawMap(); if (v >= t.to) { clearInterval(playT); playT = 0; commitAt(tool, v); } }, 450);
        liveAt = v; tool.drawMap(); bar.querySelector('[data-cl-cmd="clo-play"]').textContent = '⏸';
    }

    /** combien de formes d'un Shapefile importé avant la correction ont leurs trous mal rangés (calculé une fois par jeu de données) */
    const ringsMem = new WeakMap();
    const ringsBad = L => { const d = L?.data; if (!/Shapefile/.test(L?.meta?.format || '') || !Array.isArray(d?.features)) return 0; if (!ringsMem.has(d)) { let n = 0; try { n = repairRings(d).n; } catch (_) {} ringsMem.set(d, n); } return ringsMem.get(d); };
    /* ── le panneau de style : données, représentation, filtres, calendrier ── */
    const REPRS = [['source', '◆', 'Symboles'], ['zones', '▦', 'Zones colorées'], ['points', '●', SENS('Points', 'points')], Object.defineProperty(['heat', '🔥', 'Chaleur'], 2, {get: () => T('Chaleur', {ctx: 'carto'})}), ['hex', '⬡', 'Hexagones']];
    function panel(c) {
        const {L, spec, sel, sec, opt, seg, range, check, esc: e} = c; let h = '';
        const cals = calendars(), calSel = (k, cur, first) => `<select data-cl-k="${k}">${first ? `<option value="">${e(first)}</option>` : ''}${cals.map(([v, l]) => opt(v, l, cur)).join('')}</select>`;
        if (sel === '_deco' || sel === '_fond') {
            const cc = spec.calendar || {};
            h += sec('clo-cal', '📅 Calendrier', `<div class="cl-row"><span class="cl-k">${e(T('Dates en'))}</span>${calSel('calendar.cal', cc.cal || 'gregorian')}</div>
                <div class="cl-row cl-wrap">${check('calendar.double', 'Double date (grégorien et l’autre)', !!cc.double)}${check('calendar.asWritten', 'Date telle qu’écrite dans l’acte', !!cc.asWritten)}</div>
                <p class="cl-mini">${e(T('Pour les étiquettes, les bulles, la légende, le curseur du temps et les exports. Les dates restent enregistrées en grégorien.'))}</p>`);
            if (timeOf(spec)) { const t = spec.time; h += sec('clo-temps', '⏳ Animation dans le temps', `<div class="cl-row"><span class="cl-k">${e(T('De'))}</span><input type="number" class="cl-year" data-cl-k="time.from" data-num="1" value="${e(t.from)}"><span>–</span><input type="number" class="cl-year" data-cl-k="time.to" data-num="1" value="${e(t.to)}" aria-label="${e(T('À'))}"></div>
                ${range('time.step', 'Pas (années)', num(t.step, 1), 1, 50, 1)}${range('time.window', 'Fenêtre (années)', num(t.window, 10), 1, 100, 1)}`); }
            return h;
        }
        if (!L || !['source', 'points', 'heat', 'hex'].includes(L.type)) return '';
        const mine = !!L.meta || String(L.source || '').startsWith('clo-'), S = L.style || {}, fields = metaFields(L);
        if (mine) {
            const M = L.meta || {}, P = L.params || {};
            let b = '';
            if (M.origin === 'fichier') b += `<p class="cl-mini">📄 ${e((M.files || []).join(', '))} · ${e(M.format || '')} · ${e(T('{n} élément(s)', {n: M.count ?? (L.data?.features?.length || 0)}))}${M.crs && M.crs !== 'WGS84' ? ` · ${e(T('converti depuis {c}', {c: M.crs}))}` : ''}</p>${M.simplified || M.dropped ? `<p class="cl-warn">⚠ ${e(M.dropped ? T('Très lourd : {n} éléments laissés de côté, formes simplifiées.', {n: M.dropped}) : T('Formes simplifiées pour tenir dans la carte.'))}</p>` : ''}${M.shortened ? `<p class="cl-warn">⚠ ${e(T('Calque très lourd : {n} texte(s) raccourci(s) à {m} signes.', {n: M.shortened, m: LIM.textTight}))}</p>` : ''}${M.zone ? `<p class="cl-mini">${e(T('Rattaché aux contours des communes (IGN ADMIN EXPRESS, Licence Ouverte).'))}</p>` : ''}`;
            if (L.source === 'clo-genea') b += `<div class="cl-row"><span class="cl-k">${e(T('Quoi'))}</span><select data-cl-k="params.what">${[['events', 'Événements'], ['persons', 'Personnes'], ['places', 'Lieux']].map(([v, l]) => opt(v, l, P.what || 'events')).join('')}</select></div>
                <div class="cl-row"><span class="cl-k">${e(T('Patronyme'))}</span><input type="text" data-cl-k="params.families" data-list="1" value="${e((P.families || []).join(', '))}" placeholder="${e(T('Tous'))}"></div>
                <div class="cl-row"><span class="cl-k">${e(T('Métier'))}</span><input type="text" data-cl-k="params.occupation" value="${e(P.occupation || '')}" placeholder="${e(T('Tous'))}" data-list=""></div>
                <div class="cl-row"><span class="cl-k">${e(T('Période'))}</span><input type="number" class="cl-year" data-cl-k="params.yearFrom" data-num="1" value="${e(P.yearFrom || '')}" placeholder="${e(T('de'))}" aria-label="${e(T('Depuis l’année'))}"><span>–</span><input type="number" class="cl-year" data-cl-k="params.yearTo" data-num="1" value="${e(P.yearTo || '')}" placeholder="${e(T('à'))}" aria-label="${e(T('Jusqu’à l’année'))}"></div>
                <div class="cl-row">${check('params.showLiving', 'Montrer aussi les personnes vivantes (seulement dans l’app)', P.living === 'show')}</div>`;
            if (L.source === 'clo-liste') { const d = listOf(P.id); b += `<p class="cl-mini">${e(d?.icon || '🧰')} ${e(T(d?.label || P.id || ''))} — ${e(d?.source ? T(d.source) : '')} ${d?.sourceUrl ? extLink(d.sourceUrl) : ''}</p>
                <div class="cl-row"><span class="cl-k">${e(T('Période'))}</span><input type="number" class="cl-year" data-cl-k="params.yearFrom" data-num="1" value="${e(P.yearFrom || '')}" placeholder="${e(T('de'))}" aria-label="${e(T('Depuis l’année'))}"><span>–</span><input type="number" class="cl-year" data-cl-k="params.yearTo" data-num="1" value="${e(P.yearTo || '')}" placeholder="${e(T('à'))}" aria-label="${e(T('Jusqu’à l’année'))}"></div>
                ${P.near ? `<div class="cl-row"><span class="cl-k">${e(T('À moins de (km)'))}</span><input type="number" data-cl-k="params.near.km" data-num="1" value="${e(P.near.km)}" min="1"><span class="cl-mini">${e(P.near.title || '')}</span></div>` : ''}
                <div class="cl-row"><span class="cl-k">${e(T('Recherche'))}</span><input type="text" data-cl-k="params.q" value="${e(P.q || '')}"></div>`; }
            h += `${ringsBad(L) ? `<p class="cl-warn">⚠ ${e(T('{n} forme(s) à trous mal rangées à l’import (surfaces et comptages faux).', {n: ringsBad(L)}))} <button type="button" class="cl-link" data-cl-cmd="clo-rings">🧩 ${e(T('Réparer les trous'))}</button></p>` : ''}`; // hors de la section repliée : un calcul faux doit se voir tout de suite
            if (b) h += sec('clo-donnees', 'Données', b);
            // représentation
            const repr = L.type === 'source' ? (S.asZones ? 'zones' : 'source') : L.type;
            const avail = REPRS.filter(([k]) => k !== 'zones' || M.zone);
            const numF = fields.filter(f => f.type !== 'text'), allF = fields;
            let r = `<div class="cl-seg clo-repr">${avail.map(([k, i, l]) => `<button type="button" data-cl-cmd="clo-repr" data-v="${k}" aria-pressed="${repr === k}">${i} ${e(T(l))}</button>`).join('')}</div>`;
            if (L.type === 'source') {
                r += `<div class="cl-row"><span class="cl-k">${e(T('Couleur selon'))}</span><select data-cl-k="style.valueBy"><option value="">${e(T('Une seule couleur'))}</option>${allF.map(f => opt(f.key, f.label, S.valueBy || '')).join('')}</select></div>`;
                if (S.valueBy) { const fd = fieldOf(L, S.valueBy);
                    r += `<div class="cl-row"><span class="cl-k">${e(T('Dégradé'))}</span><select data-cl-k="style.ramp">${RAMP_LABELS.map(([v, l]) => opt(v, l, S.ramp || 'acc')).join('')}</select></div>`;
                    if (fd.type !== 'text') r += `${range('style.classes', 'Classes', num(S.classes, 5), 2, 9, 1)}<div class="cl-row"><span class="cl-k">${e(T('Calcul'))}</span>${seg('style.classMethod', [['quantiles', 'Tranches arrondies'], ['egal', 'Intervalles égaux'], ...(ext.carteStyles ? [['jenks', 'Seuils naturels'], ['ecart', 'Écart-type']] : [])], S.classMethod || 'quantiles')}</div>
                        <div class="cl-row"><span class="cl-k">${e(T('Tranches'))}</span><input type="text" data-cl-k="style.breaks" value="${e(S.breaks || '')}" placeholder="${e(T('calculées toutes seules'))}" aria-label="${e(T('Modifier les tranches'))}"></div>`; }
                if (M.kind === 'points' || L.source === 'clo-liste' || repr === 'source') r += `<div class="cl-row"><span class="cl-k">${e(T('Taille selon'))}</span><select data-cl-k="style.sizeBy"><option value="">${e(T('Toutes pareilles'))}</option>${numF.filter(f => f.type === 'number').map(f => opt(f.key, f.label, S.sizeBy || '')).join('')}</select></div>
                    ${S.sizeBy ? range('style.maxSize', 'Taille la plus grande', num(S.maxSize, 14), 4, 40, 1) : range('style.pointSize', 'Taille', num(S.pointSize, 4), 1, 20, .5)}
                    <div class="cl-row"><span class="cl-k">${e(T('Symbole'))}</span>${seg('style.shape', [['rond', '●'], ['carre', '■'], ['losange', '◆'], ['triangle', '▲'], ['etoile', '★']], S.shape || 'rond')}</div>`;
                r += `<div class="cl-row"><span class="cl-k">${e(T('Étiquettes'))}</span><select data-cl-k="style.labelField"><option value="">${e(T('Le nom'))}</option>${allF.map(f => opt(f.key, f.label, S.labelField || '')).join('')}</select></div><div class="cl-row">${check('style.labels', 'Écrire les étiquettes', !!S.labels)}</div>`;
            }
            r += `<p class="cl-mini">${e(T('La légende se fait toute seule ; les couleurs se changent aussi dans « Couleurs » (Ce calque seulement).'))}</p>`;
            h += sec('clo-repr', 'Représentation des données', r);
            // filtres
            const W = L.where && typeof L.where === 'object' ? (Array.isArray(L.where) ? L.where : Object.values(L.where)) : [];
            const ops = [['contains', 'contient'], ['eq', '='], ['neq', '≠'], ['gte', '≥'], ['lte', '≤'], ['notempty', 'est rempli'], ['empty', 'est vide']];
            let fb = [0, 1].map(i => { const w = W[i] || {}; return `<div class="cl-row clo-where"><select data-cl-k="where.${i}.key" aria-label="${e(T('Champ'))}"><option value="">${e(T('— filtre —'))}</option>${allF.map(f => opt(f.key, f.label, w.key || '')).join('')}</select><select data-cl-k="where.${i}.op" aria-label="${e(T('Comparaison'))}">${ops.map(([v, l]) => opt(v, l, w.op || 'contains')).join('')}</select><input type="text" data-cl-k="where.${i}.value" data-list="" value="${e(w.value ?? '')}" aria-label="${e(T('Valeur'))}"></div>`; }).join('');
            if (L.clip) { const z = L.clip.zone === '_cadre' ? T('le cadre') : lnm(spec.layers.find(x => x.id === L.clip.zone) || {name: '?'}); fb += `<p class="cl-mini">✂️ ${e(T('Découpé par {z} ({k})', {z, k: T(L.clip.keep === 'outside' ? 'dehors' : 'dedans')}))} <button type="button" class="cl-link" data-cl-cmd="clo-unclip">${e(T('Enlever la découpe'))}</button></p>`; }
            if (spec.time?.on) fb += `<div class="cl-row">${check('style.noTime', 'Toujours visible pendant l’animation', !!S.noTime)}</div>`;
            h += sec('clo-filtres', 'Filtres', fb);
        } else if (L.clip) h += sec('clo-filtres', 'Filtres', `<p class="cl-mini">✂️ ${e(T('Découpé'))} <button type="button" class="cl-link" data-cl-cmd="clo-unclip">${e(T('Enlever la découpe'))}</button></p>`);
        h += sec('clo-cal', '📅 Calendrier', `<div class="cl-row"><span class="cl-k">${e(T('Dates en'))}</span>${calSel('style.calendar', S.calendar || '', T('Celui de la carte'))}</div>`);
        return h;
    }
    function setRepr(tool, v) {
        const s = tool.spec(), L = s.layers.find(x => x.id === tool.sel()); if (!L) return;
        if (v === 'zones') { L.type = 'source'; L.style = {...L.style, asZones: true, role: 'land', fillOpacity: num(L.style.fillOpacity, .7)}; }
        else if (v === 'source') { L.type = 'source'; L.style = {...L.style, asZones: false, ...(L.meta?.kind === 'points' || L.source === 'clo-liste' ? {role: 'none'} : {})}; }
        else { L.type = v; if (v === 'points') L.style = {...L.style, mode: L.style.mode && !['_heat', '_hex'].includes(L.style.mode) ? L.style.mode : 'prop', size: num(L.style.size, 4)}; }
        tool.set(s); if (v === 'zones') loadCommunes().then(() => tool.redraw()).catch(e => toast(e.message, 'error'));
    }

    /** la barre du haut sur une ligne (1280 px et plus) : l'étiquette des boutons « icône + texte » devient un <span class="cl-tl"> que le CSS
     *  cache quand la place manque (l'icône reste, le texte passe en bulle et pour les lecteurs d'écran) ; le nom de la carte cède en premier */
    function compactTop(tool) {
        const top = tool.el.querySelector('.cl-top'); if (!top) return;
        top.querySelectorAll('[data-cl-cmd="addtext"], [data-cl-cmd="addnote"], [data-cl-cmd="resetpos"], [data-cl-cmd="planche"], [data-clx="send"]').forEach(b => {
            if (b.querySelector('.cl-tl') || b.children.length) return; const t = b.textContent.trim(), m = t.match(/^(\S+)\s+(.+)$/); if (!m) return;
            b.textContent = ''; const i = document.createElement('span'); i.setAttribute('aria-hidden', 'true'); i.textContent = m[1]; const l = document.createElement('span'); l.className = 'cl-tl'; l.textContent = ' ' + m[2];
            b.append(i, l); if (!b.title) b.title = m[2]; if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', m[2]);
        });
        top.classList.add('clo-top');
    }

    /* ═════════════ Enregistrements auprès du moteur ═════════════ */
    function install() {
        const CL = C(); if (!CL || install.done) return !!install.done; install.done = true;
        CL.registerSource('clo-genea', {label: 'Ma généalogie (personnes, lieux, événements)', group: 'Ma famille', internal: true, bbox: false, kind: 'points', help: 'Filtres : patronyme, branche, période, type d’acte, métier ; vivantes masquées.', load: genealogyLoad});
        CL.registerSource('clo-liste', {label: 'Données de l’app (🧰 Données)', group: 'Données de l’app', bbox: false, kind: 'points', load: listLoad});
        CL.registerTool('clo-zone', {label: 'Zone « à moins de X km »', icon: '📏', hint: 'autour d’un lieu, du centre ou de coordonnées', run: toolZone});
        CL.registerTool('clo-reunir', {label: 'Réunir des communes', icon: '🧩', hint: 'un territoire, une ancienne paroisse', run: toolReunir});
        CL.registerTool('clo-decouper', {label: 'Découper', icon: '✂️', hint: 'par le cadre ou par une zone', run: toolDecouper});
        CL.registerTool('clo-temps', {label: 'Animation dans le temps', icon: '⏳', hint: 'curseur, lecture, Studio d’animation', run: toolTemps});
        CL.registerTool('clo-ajout', {label: 'Ajouter des données…', icon: '➕', hint: 'ma généalogie, les données de l’app, des fichiers', run: (spec, {tool}) => { openAdd(tool); return null; }});
        if (typeof CL.addHook === 'function') {
            CL.addHook('filter', filter); CL.addHook('styler', styler); CL.addHook('overlay', overlay); CL.addHook('prepare', prepare); CL.addHook('panel', panel); CL.addHook('draw', timeBar);
            CL.addHook('layerAction', {key: 'clo-add', icon: '➕', label: 'Ajouter des données'});
            CL.addHook('command', ['clo-add', tool => openAdd(tool)]);
            CL.addHook('command', ['clo-repr', (tool, b) => setRepr(tool, b.dataset.v)]);
            CL.addHook('command', ['clo-rings', tool => { const s = tool.spec(), L = s.layers.find(x => x.id === tool.sel()); if (!L?.data) return; const r = repairRings(L.data); if (!r.n) return; L.data = r.fc; tool.set(s); toast(T('{n} forme(s) réparée(s). Refais les calculs déjà faits avec ce calque.', {n: r.n})); }]);
            CL.addHook('command', ['clo-unclip', tool => { const s = tool.spec(), L = s.layers.find(x => x.id === tool.sel()); if (L) { delete L.clip; tool.set(s); } }]);
            CL.addHook('command', ['clo-play', tool => play(tool)]);
            CL.addHook('command', ['clo-timeoff', tool => { clearInterval(playT); playT = 0; liveAt = null; const s = tool.spec(); s.time = {...(s.time || {}), on: false}; tool.set(s); }]);
            CL.addHook('command', ['clo-studio', tool => toStudio(tool)]);
        }
        // glisser des fichiers sur l'outil : la fenêtre « Ajouter des données » s'ouvre avec eux ; params.showLiving (case) → params.living
        CL.onOpen?.(tool => {
            setTimeout(() => compactTop(tool), 0); // après les boutons ajoutés par les autres modules (📤 Envoyer vers…)
            tool.el.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files') && !tool.ro) { e.preventDefault(); tool.el.classList.add('clo-over'); } });
            tool.el.addEventListener('dragleave', e => { if (!tool.el.contains(e.relatedTarget)) tool.el.classList.remove('clo-over'); });
            tool.el.addEventListener('drop', e => { tool.el.classList.remove('clo-over'); if (!e.dataTransfer?.files?.length || tool.ro) return; e.preventDefault(); e.stopPropagation(); openAdd(tool, {files: [...e.dataTransfer.files]}); });
            tool.el.addEventListener('change', e => { const t = e.target; if (t.dataset?.clK !== 'params.showLiving') return; e.stopImmediatePropagation(); const s = tool.spec(), L = s.layers.find(x => x.id === tool.sel()); if (!L) return; L.params = {...(L.params || {}), living: t.checked ? 'show' : 'hide'}; delete L.params.showLiving; tool.set(s); }, true);
            if (tool.spec().layers.some(L => L.style?.asZones)) loadCommunes().then(() => tool.el.isConnected && tool.redraw()).catch(() => {});
        });
        ensureKindTime();
        return true;
    }
    if (!install() && hasDoc()) document.addEventListener('lcnda:carte-libre-ready', install, {once: true});
    if (hasDoc()) document.addEventListener('DOMContentLoaded', () => { install(); ensureKindTime(); });

    const api = {classesOf, repairRings, assembleRings, mapExtent, readFile, noteCols, cleanFC, parseGeoJSON, parseGPX, parseKML, parseShapefileZip, parseTable, pasteTable, tableToFC, guessCols, buildLayers, fieldsOf, fitBudget, dissolve, neighbours, circle, clipFC, kmBetween,
        fmtDate, yearLabel, readDate, calendars, SWITCH, SWITCH_URL, switchOf, switchNote, lambert93ToWgs84, filter, styler, overlay, openAdd, dlg, msg, optH, resolvePlace, familyPlaces, install, ensureKindTime, yearsRange, loadCommunes, _set: o => { if ('communes' in o) { communesBase = o.communes; zoneIdx = null; } if ('liveAt' in o) liveAt = o.liveAt; }};
    ext.carteLibreOutils = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
