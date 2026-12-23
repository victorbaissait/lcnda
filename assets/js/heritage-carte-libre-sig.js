/* LCNDA — 🖌 Carte à dessiner, vague 3 « façon QGIS » : les CALCULS et le RENDU (sans fenêtre). Les fenêtres et les modes à la souris :
 *  heritage-carte-libre-sig-ui.js. Se branche sur le moteur (heritage-carte-libre.js) par addHook seulement : styler (style par règles,
 *  placé en tête), filter (règles « cacher »), hide (visibilité selon le zoom), overlay (grille de coordonnées), panel (sections du
 *  panneau de style : règles, zoom, étiquettes avancées, groupe et modèles de style, grille et projection).
 *
 *  · Questions (sélection, règles, colonnes calculées) : un petit langage lu par un analyseur à la main, JAMAIS par eval ni Function :
 *      métier = 'tisserand' et année < 1800 ; nom contient 'MAZ' ou non (famille est vide) ; annee entre 1800 et 1850 ;
 *      fonctions abs, arrondi, min, max, longueur, majuscules, minuscules, annee, si ; $surface (ha), $longueur (km), $lon, $lat, $n.
 *    Bornes : 500 caractères, 300 morceaux, 40 niveaux ; « __proto__ », « constructor », « prototype » refusés ; un champ est lu
 *    seulement dans les propriétés propres de l'entité (hasOwnProperty).
 *  · Géométrie : longueurs et surfaces sur la sphère (rayon moyen 6 371,0088 km), point dans une zone, comptes par zone et
 *    statistiques, le plus proche (points, traits, zones), enveloppe convexe, centres (moyen, de gravité), Voronoï (demi-plans,
 *    coupé au cadre ou à une zone), calage affine (moindres carrés, écart en mètres).
 *  · Relief : grilles ASCII (.asc) et GeoTIFF simples (non compressés ou Deflate, prédicteurs 1-3, bandes ou tuiles, Int16 / UInt16 /
 *    Int32 / Float32 / Float64) ; Lambert-93, WGS84, Web Mercator ; relief ombré (Horn) et courbes de niveau (carrés marchants).
 *  · Export des données : GeoJSON, KML, GPX, CSV (WKT), GeoPackage (un vrai fichier SQLite écrit ici, sans bibliothèque).
 *  Réglages : genealogie-carte-libre → {modeles: [{key, label, type, style}]} (modèles de style réutilisables).
 *  Dans la Spec : spec.sig = {grid: {on, step, labels}, views: [{id, name, bbox, vis}], curtain: {a, b, x}} ; calque : L.group,
 *    style.rules = [{when, color, size, hide, label}], style.minZoom / maxZoom, haloColor, haloWidth, labelAlways, labelPrio.
 *  API : window.LCNDA_EXT.carteLibreSig = {compile, parse, …géométrie, parseASC, parseGeoTIFF, hillshade, contours, toGeoJSON, toKML,
 *        toGPX, toCSV, toGPKG, zoomOf, graticule, …}
 *  Textes : assets/i18n/src/carte-libre-sig.tsv. Essai : tests/test-carte-libre-sig.js. Styles : assets/css/carte-libre-sig.css.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const C = () => ext.carteLibre;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").trim();
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    const PREF = 'genealogie-carte-libre';
    const readPref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const writePref = p => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) {} };
    const fr = (v, d = 2) => Number(v).toLocaleString('fr-FR', {maximumFractionDigits: d});

    /* ═════════════ ❓ Les questions : un petit langage, lu à la main (pas d'eval) ═════════════ */
    const EX = {chars: 500, tokens: 300, depth: 40};
    const BAD_NAMES = new Set(['__proto__', 'constructor', 'prototype', '__definegetter__', '__definesetter__', '__lookupgetter__', '__lookupsetter__']);
    const WORDS = {et: 'and', and: 'and', ou: 'or', or: 'or', non: 'not', not: 'not', contient: 'contains', contains: 'contains', commence: 'starts', starts: 'starts', par: 'by', with: 'by',
        est: 'is', is: 'is', vide: 'empty', empty: 'empty', null: 'empty', nul: 'empty', rempli: 'filled', pas: 'not', entre: 'between', between: 'between', vrai: 'true', true: 'true', faux: 'false', false: 'false', nest: 'isnot'};
    const FUNCS = {abs: 'abs', arrondi: 'round', round: 'round', min: 'min', max: 'max', longueur: 'len', length: 'len', majuscules: 'upper', upper: 'upper', minuscules: 'lower', lower: 'lower', annee: 'year', year: 'year', si: 'if', if: 'if'};
    const SPECIALS = {surface: 'area', aire: 'area', area: 'area', longueur: 'length', length: 'length', lon: 'lon', lat: 'lat', n: 'n', id: 'id'};
    const exErr = (m, v) => { const e = new Error(T(m, v)); e.expr = true; return e; };
    function tokenize(src) {
        const s = String(src ?? ''); if (s.length > EX.chars) throw exErr('Question trop longue ({n} caractères au plus).', {n: EX.chars});
        const out = []; let i = 0;
        const isL = c => /[\p{L}_]/u.test(c), isW = c => /[\p{L}\p{N}_]/u.test(c);
        while (i < s.length) {
            const c = s[i];
            if (/\s/.test(c)) { i++; continue; }
            if (out.length > EX.tokens) throw exErr('Question trop longue ({n} caractères au plus).', {n: EX.chars});
            if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; const v = Number(s.slice(i, j)); if (!Number.isFinite(v)) throw exErr('Nombre mal écrit : « {t} ».', {t: s.slice(i, j)}); out.push({k: 'num', v}); i = j; continue; }
            if (c === "'" || c === '"' || c === '«') { const end = c === '«' ? '»' : c; let j = i + 1, v = ''; while (j < s.length && s[j] !== end) { v += s[j]; j++; } if (j >= s.length) throw exErr('Guillemet non fermé.'); out.push({k: 'str', v: v.trim()}); i = j + 1; continue; }
            if (c === '[') { const j = s.indexOf(']', i); if (j < 0) throw exErr('Crochet non fermé.'); out.push({k: 'field', v: s.slice(i + 1, j).trim()}); i = j + 1; continue; }
            if (c === '$') { let j = i + 1; while (j < s.length && isW(s[j])) j++; const w = fold(s.slice(i + 1, j)); if (!SPECIALS[w]) throw exErr('« ${t} » inconnu (essaie $surface, $longueur, $lon, $lat, $n).', {t: s.slice(i + 1, j)}); out.push({k: 'special', v: SPECIALS[w]}); i = j; continue; }
            if (isL(c)) {
                let j = i; while (j < s.length && isW(s[j])) j++; let w = s.slice(i, j);
                if (/^n$/i.test(w) && /['’]/.test(s[j] || '') && /^est\b/i.test(s.slice(j + 1))) { w = 'nest'; j += 4; }
                const f = fold(w);
                if (BAD_NAMES.has(f)) throw exErr('Nom interdit : « {t} ».', {t: w});
                if (WORDS[f] && !(f === 'n')) out.push({k: 'word', v: WORDS[f], raw: w}); else out.push({k: 'ident', v: w});
                i = j; continue;
            }
            const two = s.slice(i, i + 2);
            if (['<=', '>=', '!=', '<>', '=='].includes(two)) { out.push({k: 'op', v: two === '<>' ? '!=' : two === '==' ? '=' : two}); i += 2; continue; }
            if ('<>=≤≥≠+-*/%~(),'.includes(c)) { out.push({k: 'op', v: c === '≤' ? '<=' : c === '≥' ? '>=' : c === '≠' ? '!=' : c}); i++; continue; }
            throw exErr('Signe non compris : « {t} ».', {t: c});
        }
        return out;
    }
    /** la question → un arbre (rien n'est exécuté ici) ; erreur claire en français sinon */
    function parse(src) {
        const tk = tokenize(src); let i = 0, depth = 0;
        if (!tk.length) throw exErr('La question est vide.');
        const peek = () => tk[i], next = () => tk[i++];
        const isW = v => tk[i]?.k === 'word' && tk[i].v === v, isO = v => tk[i]?.k === 'op' && tk[i].v === v;
        const deeper = fn => { if (++depth > EX.depth) throw exErr('Question trop imbriquée.'); try { return fn(); } finally { depth--; } };
        const or = () => deeper(() => { let a = and(); while (isW('or')) { next(); a = {t: 'or', a, b: and()}; } return a; });
        const and = () => { let a = not(); while (isW('and')) { next(); a = {t: 'and', a, b: not()}; } return a; };
        const not = () => (isW('not') ? (next(), deeper(() => ({t: 'not', a: not()}))) : cmp());
        const cmp = () => {
            const a = add();
            if (peek()?.k === 'op' && ['=', '!=', '<', '>', '<=', '>=', '~'].includes(peek().v)) { const op = next().v; return {t: 'cmp', op: op === '~' ? 'contains' : op, a, b: add()}; }
            if (isW('contains')) { next(); return {t: 'cmp', op: 'contains', a, b: add()}; }
            if (isW('starts')) { next(); if (isW('by')) next(); return {t: 'cmp', op: 'starts', a, b: add()}; }
            if (isW('between')) { next(); const lo = add(); if (!isW('and')) throw exErr('« entre … et … » : il manque « et ».'); next(); return {t: 'between', a, lo, hi: add()}; }
            if (isW('is') || isW('isnot')) { let neg = next().v === 'isnot'; if (isW('not')) { next(); neg = !neg; } if (isW('filled')) { next(); return {t: 'empty', a, neg: !neg}; } if (isW('empty')) { next(); return {t: 'empty', a, neg}; } throw exErr('Après « est », écris « vide » ou « rempli ».'); }
            if (isW('not') && tk[i + 1]?.k === 'word' && tk[i + 1].v === 'contains') { next(); next(); return {t: 'not', a: {t: 'cmp', op: 'contains', a, b: add()}}; }
            return a;
        };
        const add = () => { let a = mul(); while (isO('+') || isO('-')) { const op = next().v; a = {t: 'ar', op, a, b: mul()}; } return a; };
        const mul = () => { let a = un(); while (isO('*') || isO('/') || isO('%')) { const op = next().v; a = {t: 'ar', op, a, b: un()}; } return a; };
        const un = () => (isO('-') ? (next(), deeper(() => ({t: 'neg', a: un()}))) : prim());
        const prim = () => {
            const k = next(); if (!k) throw exErr('La question s’arrête trop tôt.');
            if (k.k === 'num') return {t: 'lit', v: k.v};
            if (k.k === 'str') return {t: 'lit', v: k.v};
            if (k.k === 'special') return {t: 'sp', v: k.v};
            if (k.k === 'field') { if (BAD_NAMES.has(fold(k.v))) throw exErr('Nom interdit : « {t} ».', {t: k.v}); return {t: 'f', v: k.v}; }
            if (k.k === 'word' && (k.v === 'true' || k.v === 'false')) return {t: 'lit', v: k.v === 'true'};
            if (k.k === 'word' && k.v === 'empty') return {t: 'lit', v: null};
            if (k.k === 'op' && k.v === '(') { const e = or(); if (!isO(')')) throw exErr('Parenthèse non fermée.'); next(); return e; }
            if (k.k === 'ident' || k.k === 'word') {
                if (isO('(')) { const fn = FUNCS[fold(k.raw || k.v)]; if (!fn) throw exErr('Fonction inconnue : « {t} ».', {t: k.raw || k.v}); next(); const args = [];
                    if (!isO(')')) { do { args.push(or()); } while (isO(',') && next()); } if (!isO(')')) throw exErr('Parenthèse non fermée.'); next(); return {t: 'fn', fn, args}; }
                if (k.k === 'word') throw exErr('Mot mal placé : « {t} ».', {t: k.raw || k.v});
                return {t: 'f', v: k.v};
            }
            throw exErr('Signe mal placé : « {t} ».', {t: k.v});
        };
        const ast = or(); if (i < tk.length) throw exErr('Je ne comprends pas la fin : « {t} ».', {t: tk.slice(i).map(x => x.raw || x.v).join(' ').slice(0, 40)});
        return ast;
    }
    const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
    /** un champ : son nom exact, sinon sans accents ni majuscules (espaces = _), « année » → _year / year */
    function fieldOf(p, name, miss = null) {
        if (!p || typeof p !== 'object') return miss; if (own(p, name)) return p[name];
        const want = fold(name).replace(/[\s-]+/g, '_'); for (const k of Object.keys(p)) if (fold(k).replace(/[\s-]+/g, '_') === want) return p[k];
        if (/^(annee|an|year)$/.test(want)) for (const k of ['_year', 'year', 'annee']) if (own(p, k)) return p[k];
        if (/^(nom|name)$/.test(want)) for (const k of ['name', 'nom', 'label', 'person']) if (own(p, k)) return p[k];
        if (/^(famille|patronyme)$/.test(want) && own(p, 'family')) return p.family;
        return miss;
    }
    const toN = v => (typeof v === 'number' ? v : typeof v === 'boolean' ? NaN : v != null && /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(String(v)) ? Number(String(v).replace(',', '.')) : NaN);
    const isEmpty = v => v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
    const truthy = v => !(v == null || v === false || v === '' || v === 0 || (typeof v === 'number' && !Number.isFinite(v)));
    function cmpV(op, a, b) {
        if (op === 'contains' || op === 'starts') { if (isEmpty(a)) return false; const x = fold(a), y = fold(b); return op === 'contains' ? x.includes(y) : x.startsWith(y); }
        if (isEmpty(a) || isEmpty(b)) return op === '=' ? isEmpty(a) && isEmpty(b) : op === '!=' ? !(isEmpty(a) && isEmpty(b)) : false;
        const na = toN(a), nb = toN(b), both = Number.isFinite(na) && Number.isFinite(nb);
        const x = both ? na : fold(a), y = both ? nb : fold(b);
        switch (op) { case '=': return x === y; case '!=': return x !== y; case '<': return x < y; case '>': return x > y; case '<=': return x <= y; case '>=': return x >= y; default: return false; }
    }
    /** à droite d'une comparaison, un mot qui n'est pas un champ est un texte : « métier = tisserand » comme « métier = 'tisserand' » */
    const NOPE = Symbol('absent'), bare = (n, ctx) => (n.t === 'f' && fieldOf(ctx.p, n.v, NOPE) === NOPE ? n.v : evalNode(n, ctx));
    function evalNode(n, ctx) {
        switch (n.t) {
        case 'lit': return n.v;
        case 'f': return fieldOf(ctx.p, n.v);
        case 'sp': return special(n.v, ctx);
        case 'and': return truthy(evalNode(n.a, ctx)) && truthy(evalNode(n.b, ctx));
        case 'or': return truthy(evalNode(n.a, ctx)) || truthy(evalNode(n.b, ctx));
        case 'not': return !truthy(evalNode(n.a, ctx));
        case 'cmp': return cmpV(n.op, evalNode(n.a, ctx), bare(n.b, ctx));
        case 'between': { const v = evalNode(n.a, ctx); return cmpV('>=', v, evalNode(n.lo, ctx)) && cmpV('<=', v, evalNode(n.hi, ctx)); }
        case 'empty': { const e = isEmpty(evalNode(n.a, ctx)); return n.neg ? !e : e; }
        case 'neg': { const v = toN(evalNode(n.a, ctx)); return Number.isFinite(v) ? -v : null; }
        case 'ar': {
            const a = evalNode(n.a, ctx), b = evalNode(n.b, ctx), x = toN(a), y = toN(b);
            if (n.op === '+' && !(Number.isFinite(x) && Number.isFinite(y))) return isEmpty(a) && isEmpty(b) ? null : `${a ?? ''}${b ?? ''}`.slice(0, 2000);
            if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
            const r = n.op === '+' ? x + y : n.op === '-' ? x - y : n.op === '*' ? x * y : n.op === '/' ? (y ? x / y : null) : (y ? x % y : null);
            return r == null || !Number.isFinite(r) ? null : r;
        }
        case 'fn': {
            const v = n.args.map(a => evalNode(a, ctx)), x = toN(v[0]);
            switch (n.fn) {
            case 'abs': return Number.isFinite(x) ? Math.abs(x) : null;
            case 'round': { const d = clamp(num(toN(v[1]), 0), 0, 8), k = 10 ** d; return Number.isFinite(x) ? Math.round(x * k) / k : null; }
            case 'min': case 'max': { const ns = v.map(toN).filter(Number.isFinite); return ns.length ? Math[n.fn](...ns) : null; }
            case 'len': return isEmpty(v[0]) ? 0 : String(v[0]).length;
            case 'upper': return isEmpty(v[0]) ? '' : String(v[0]).toLocaleUpperCase('fr');
            case 'lower': return isEmpty(v[0]) ? '' : String(v[0]).toLocaleLowerCase('fr');
            case 'year': { if (Number.isFinite(x) && Math.abs(x) < 10000) return Math.trunc(x); const m = String(v[0] ?? '').match(/(?:^|\D)(\d{3,4})(?!\d)/); return m ? Number(m[1]) : null; }
            case 'if': return truthy(v[0]) ? v[1] ?? null : v[2] ?? null;
            default: return null;
            }
        }
        default: return null;
        }
    }
    function special(k, ctx) {
        const g = ctx.g;
        if (k === 'n') return Number(ctx.p?.n) || 1; if (k === 'id') return ctx.i ?? null;
        if (!g) return null;
        if (k === 'area') { const a = geomAreaKm2(g); return a ? Math.round(a * 100 * 1e4) / 1e4 : 0; }
        if (k === 'length') return Math.round(geomLengthKm(g) * 1e4) / 1e4;
        const c = centreOf(g); if (!c) return null; return Math.round((k === 'lon' ? c[0] : c[1]) * 1e6) / 1e6;
    }
    const exMem = new Map();
    /** la question compilée : {test(entité, i) → bool, value(entité, i) → valeur, src} (mémoire des 200 dernières) */
    function compile(src) {
        const key = String(src ?? '').trim(); let hit = exMem.get(key); if (hit) return hit;
        const ast = parse(key);
        hit = {src: key, ast, value: (f, i) => evalNode(ast, {p: f?.properties || {}, g: f?.geometry || null, i}), test: (f, i) => truthy(evalNode(ast, {p: f?.properties || {}, g: f?.geometry || null, i}))};
        exMem.set(key, hit); if (exMem.size > 200) exMem.delete(exMem.keys().next().value);
        return hit;
    }
    /** la question est-elle juste ? '' si oui, sinon le message */
    const checkExpr = src => { try { compile(src); return ''; } catch (e) { return e.message || String(e); } };

    /* ═════════════ 📐 Géométrie sur la sphère ═════════════ */
    const R_KM = 6371.0088, RAD = Math.PI / 180;
    const kmBetween = (a, b) => { const x = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2; return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(x))); };
    const lineKm = cs => { let d = 0; for (let i = 1; i < cs.length; i++) d += kmBetween(cs[i - 1], cs[i]); return d; };
    /** la surface d'un anneau (km², signe perdu) sur la sphère */
    function ringKm2(ring) {
        const n = ring.length; if (n < 3) return 0; let t = 0;
        for (let i = 0; i < n; i++) { const p1 = ring[i], p2 = ring[(i + 1) % n], p3 = ring[(i + 2) % n]; t += (p3[0] - p1[0]) * RAD * Math.sin(p2[1] * RAD); }
        return Math.abs(t * R_KM * R_KM / 2);
    }
    const openRing = r => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
    const polysOf = g => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []);
    const linesOf = g => (g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : []);
    const geomAreaKm2 = g => polysOf(g).reduce((s, p) => s + Math.max(0, ringKm2(openRing(p[0])) - p.slice(1).reduce((h, r) => h + ringKm2(openRing(r)), 0)), 0);
    const geomLengthKm = g => linesOf(g).reduce((s, l) => s + lineKm(l), 0) + polysOf(g).reduce((s, p) => s + lineKm(p[0]), 0);
    /** « 850 m », « 12,4 km » ; « 35 ha », « 4,2 km² », « 120 m² » */
    const fmtLenKm = km => (km < 1 ? `${fr(Math.round(km * 1000), 0)} m` : `${fr(km, km < 10 ? 2 : 1)} km`);
    const fmtAreaKm = km2 => (km2 < .0001 ? `${fr(Math.round(km2 * 1e6), 0)} m²` : km2 < 1 ? `${fr(km2 * 100, km2 < .01 ? 2 : 1)} ha` : `${fr(km2, 2)} km² (${fr(Math.round(km2 * 100), 0)} ha)`);
    // 📏 km, miles ou les deux (app-distances.js) ; sans réglage, comme avant
    const fmtLen = km => (root.LCNDA_DIST && Number.isFinite(km) ? root.LCNDA_DIST.wrap(km, fmtLenKm(km), {small: true}) : fmtLenKm(km));
    const fmtArea = km2 => (root.LCNDA_DIST && Number.isFinite(km2) ? root.LCNDA_DIST.area(km2, fmtAreaKm(km2)) : fmtAreaKm(km2));
    const inRing = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const inGeom = (pt, g) => polysOf(g).some(p => inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h)));
    const eachCoord = (g, fn) => { const w = c => { if (typeof c?.[0] === 'number') fn(c); else if (Array.isArray(c)) c.forEach(w); }; if (g?.coordinates) w(g.coordinates); if (g?.type === 'GeometryCollection') (g.geometries || []).forEach(x => eachCoord(x, fn)); };
    const boxOf = g => { const b = [Infinity, Infinity, -Infinity, -Infinity]; eachCoord(g, c => { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; }); return b; };
    const ringCentroid = r => { let a = 0, x = 0, y = 0; const q = openRing(r); for (let i = 0; i < q.length; i++) { const p = q[i], s = q[(i + 1) % q.length], k = p[0] * s[1] - s[0] * p[1]; a += k; x += (p[0] + s[0]) * k; y += (p[1] + s[1]) * k; } return a ? [x / (3 * a), y / (3 * a)] : q[0]; };
    /** le centre d'une forme : le point, le centre de gravité de la plus grande zone, le milieu d'un trait */
    function centreOf(g) {
        if (!g) return null; if (g.type === 'Point') return g.coordinates; if (g.type === 'MultiPoint') return meanOf(g.coordinates);
        const P = polysOf(g); if (P.length) { let best = P[0], ba = -1; P.forEach(p => { const a = ringKm2(openRing(p[0])); if (a > ba) { ba = a; best = p; } }); return ringCentroid(best[0]); }
        const L = linesOf(g); if (L.length) { const l = L.reduce((a, b) => (lineKm(b) > lineKm(a) ? b : a)); return l[Math.floor(l.length / 2)]; }
        return null;
    }
    const meanOf = pts => (pts.length ? [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] : null);
    /** un plan local en km autour de [lon0, lat0] (assez juste à l'échelle d'une région) */
    const local = (lon0, lat0) => { const kx = 111.32 * Math.cos(lat0 * RAD), ky = 110.574; return {f: c => [(c[0] - lon0) * kx, (c[1] - lat0) * ky], inv: q => [q[0] / kx + lon0, q[1] / ky + lat0]}; };
    const ptOf = f => (f?.geometry?.type === 'Point' ? f.geometry.coordinates : f?.geometry?.type === 'MultiPoint' ? f.geometry.coordinates[0] : null);
    const weightOf = f => Math.max(0, Number(f?.properties?.n) || 1);

    /** 🧮 compter les points dans chaque zone ; stats d'un champ numérique ; les valeurs les plus fréquentes d'un champ texte */
    function pointsInZones(zones, points, {field = '', cat = ''} = {}) {
        const pts = (points?.features || []).map(f => ({c: ptOf(f) || (f.geometry ? centreOf(f.geometry) : null), f})).filter(x => x.c && x.c.every(Number.isFinite));
        return (zones?.features || []).map(z => {
            const b = boxOf(z.geometry), inside = pts.filter(x => x.c[0] >= b[0] && x.c[0] <= b[2] && x.c[1] >= b[1] && x.c[1] <= b[3] && inGeom(x.c, z.geometry));
            const r = {n: inside.reduce((s, x) => s + weightOf(x.f), 0), points: inside.length};
            if (field) { const v = inside.map(x => toN(fieldOf(x.f.properties, field))).filter(Number.isFinite); r.count = v.length; r.sum = v.reduce((s, x) => s + x, 0); r.mean = v.length ? r.sum / v.length : null; r.min = v.length ? v.reduce((m, x) => (x < m ? x : m)) : null; r.max = v.length ? v.reduce((m, x) => (x > m ? x : m)) : null; }
            if (cat) { const m = new Map(); inside.forEach(x => { const v = fieldOf(x.f.properties, cat); if (!isEmpty(v)) m.set(String(v), (m.get(String(v)) || 0) + 1); }); r.top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3); }
            const km2 = geomAreaKm2(z.geometry); r.km2 = km2; r.density = km2 ? r.n / km2 : null;
            return r;
        });
    }
    /** distance d'un point (plan local, km) à un segment ; [d, point le plus proche] */
    const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); const q = [a[0] + t * dx, a[1] + t * dy]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), q]; };
    /** 📍 le plus proche : pour chaque entité de « from » (son centre), l'entité de « to » la plus proche → [{i, j, km, at: [lon, lat]}] */
    function nearest(from, to, {max = 5e7} = {}) {
        const A0 = (from?.features || []).map((f, i) => ({i, c: ptOf(f) || (f.geometry ? centreOf(f.geometry) : null)})).filter(x => x.c && x.c.every(Number.isFinite));
        const B = (to?.features || []).map((f, j) => ({j, g: f.geometry, box: f.geometry ? boxOf(f.geometry) : null, self: f})).filter(x => x.g && Number.isFinite(x.box[0]));
        const cost = A0.length * B.reduce((s, x) => { let n = 0; eachCoord(x.g, () => n++); return s + n; }, 0);
        if (cost > max) throw new Error(T('Trop lourd : choisis moins d’éléments (ou découpe d’abord les calques).'));
        const same = from === to;
        return A0.map(a => {
            const L = local(a.c[0], a.c[1]), p = [0, 0]; let best = null;
            for (const b of B) {
                if (same && b.j === a.i) continue;
                let d = Infinity, at = null; const g = b.g;
                if (g.type === 'Point' || g.type === 'MultiPoint') eachCoord(g, c => { const q = L.f(c), dd = Math.hypot(q[0], q[1]); if (dd < d) { d = dd; at = c; } });
                else {
                    if (polysOf(g).length && inGeom(a.c, g)) { d = 0; at = a.c; }
                    else { const rings = [...linesOf(g), ...polysOf(g).flat()]; for (const r of rings) { let prev = L.f(r[0]); if (r.length === 1) { const dd = Math.hypot(prev[0], prev[1]); if (dd < d) { d = dd; at = r[0]; } } for (let k = 1; k < r.length; k++) { const cur = L.f(r[k]), [dd, q] = segDist(p, prev, cur); if (dd < d) { d = dd; at = L.inv(q); } prev = cur; } } }
                }
                if (at && (!best || d < best.d)) best = {d, at, j: b.j};
            }
            return best ? {i: a.i, j: best.j, km: best.at ? kmBetween(a.c, best.at) : best.d, at: best.at, from: a.c} : null;
        }).filter(Boolean);
    }
    /** ⬠ l'enveloppe convexe de points [x, y] (chaîne monotone) : l'anneau fermé, sens inverse des aiguilles */
    function convexHull(pts) {
        const P = [...new Map(pts.filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [p[0] + ',' + p[1], p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        if (P.length < 3) return P.length ? [...P, P[0]] : [];
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
        for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
        const h = lo.slice(0, -1).concat(up.slice(0, -1)); return [...h, h[0]];
    }
    /** les points d'une collection (les centres des traits et des zones), avec leur groupe */
    const pointsOf = (fc, by = '') => (fc?.features || []).map(f => ({c: ptOf(f) || (f.geometry ? centreOf(f.geometry) : null), f, k: by ? String(fieldOf(f.properties, by) ?? '') : ''})).filter(x => x.c && x.c.every(Number.isFinite));
    /** ⬠ enveloppes (une par valeur du champ « by », ou une seule) et ✛ centres : moyen (pondéré par n) et de gravité de l'enveloppe */
    function hullsAndCentres(fc, {by = ''} = {}) {
        const groups = new Map(); pointsOf(fc, by).forEach(x => { if (!groups.has(x.k)) groups.set(x.k, []); groups.get(x.k).push(x); });
        const hulls = [], centres = [];
        groups.forEach((list, k) => {
            const nm = k || T('Tous les points'), ring = convexHull(list.map(x => x.c)), w = list.reduce((s, x) => s + weightOf(x.f), 0) || 1;
            const mean = [list.reduce((s, x) => s + x.c[0] * weightOf(x.f), 0) / w, list.reduce((s, x) => s + x.c[1] * weightOf(x.f), 0) / w];
            if (ring.length >= 4) { const g = {type: 'Polygon', coordinates: [ring]}, km2 = geomAreaKm2(g); hulls.push(feat(g, {name: nm, points: list.length, surface_ha: Math.round(km2 * 100 * 100) / 100})); centres.push(feat({type: 'Point', coordinates: ringCentroid(ring).map(v => Math.round(v * 1e6) / 1e6)}, {name: T('Centre de gravité — {n}', {n: nm}), kind: 'centroide', groupe: nm})); }
            centres.push(feat({type: 'Point', coordinates: mean.map(v => Math.round(v * 1e6) / 1e6)}, {name: T('Centre moyen — {n}', {n: nm}), kind: 'centre_moyen', groupe: nm, points: list.length}));
        });
        return {hulls: FC(hulls), centres: FC(centres)};
    }
    /** un polygone convexe (sens inverse des aiguilles, ouvert) coupé par le demi-plan a·x + b·y ≤ c */
    function clipHalf(poly, a, b, c) {
        const out = [], n = poly.length; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], vp = a * p[0] + b * p[1] - c, vq = a * q[0] + b * q[1] - c;
            if (vp <= 0) out.push(p); if ((vp < 0 && vq > 0) || (vp > 0 && vq < 0)) { const t = vp / (vp - vq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }
        return out;
    }
    /** un polygone quelconque (anneau ouvert) coupé par un polygone CONVEXE ouvert, sens inverse des aiguilles (Sutherland–Hodgman) */
    function clipByConvex(subject, convex) {
        let out = subject.slice(); for (let i = 0; i < convex.length && out.length; i++) { const a = convex[i], b = convex[(i + 1) % convex.length]; // gauche de a→b = dedans
            out = clipHalf(out, b[1] - a[1], -(b[0] - a[0]), (b[1] - a[1]) * a[0] - (b[0] - a[0]) * a[1]); }
        return out;
    }
    /** ✂ un segment coupé au rectangle b (Liang–Barsky) : [p, q] ou null */
    function segInRect(p, q, b) {
        let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
        for (const [pp, qq] of [[-dx, p[0] - b[0]], [dx, b[2] - p[0]], [-dy, p[1] - b[1]], [dy, b[3] - p[1]]]) {
            if (pp === 0) { if (qq < 0) return null; continue; }
            const r = qq / pp; if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
        }
        return [[p[0] + t0 * dx, p[1] + t0 * dy], [p[0] + t1 * dx, p[1] + t1 * dy]];
    }
    const boxHit = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    /** ✂ l'extrait d'une carte : les entités qui touchent le rectangle b [o, s, e, n] ; cut = formes coupées au bord (sinon entières) */
    function clipRect(fc, b, {cut = true} = {}) {
        const rect = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], inB = c => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];
        const round = c => [Math.round(c[0] * 1e6) / 1e6, Math.round(c[1] * 1e6) / 1e6];
        const cutLine = l => { const runs = []; let cur = null;
            for (let i = 1; i < l.length; i++) { const sg = segInRect(l[i - 1], l[i], b); if (!sg) { cur = null; continue; }
                if (cur && cur[cur.length - 1][0] === sg[0][0] && cur[cur.length - 1][1] === sg[0][1]) cur.push(sg[1]); else { cur = [sg[0], sg[1]]; runs.push(cur); }
                if (!inB(l[i])) cur = null; }
            return runs.map(r => r.map(round)); };
        const cutPoly = p => { if (!p?.[0]?.length) return null; const o = clipByConvex(openRing(p[0]), rect); if (o.length < 3) return null; const rings = [o, ...p.slice(1).map(r => clipByConvex(openRing(r), rect)).filter(r => r.length >= 3)]; return rings.map(r => [...r.map(round), round(r[0])]); };
        const out = [];
        for (const f of fc?.features || []) {
            const g = f.geometry; if (!g) continue; const bb = boxOf(g); if (!bb.every(Number.isFinite) || !boxHit(bb, b)) continue;
            let ng = g;
            if (g.type === 'Point') { if (!inB(g.coordinates)) continue; }
            else if (g.type === 'MultiPoint') { const c = g.coordinates.filter(inB); if (!c.length) continue; ng = cut ? {type: 'MultiPoint', coordinates: c} : g; }
            else if (/LineString$/.test(g.type)) { const runs = linesOf(g).flatMap(cutLine).filter(r => r.length > 1); if (!runs.length) continue; if (cut) ng = runs.length === 1 ? {type: 'LineString', coordinates: runs[0]} : {type: 'MultiLineString', coordinates: runs}; }
            else if (/Polygon$/.test(g.type)) { const ps = polysOf(g).map(cutPoly).filter(Boolean); if (!ps.length) continue; if (cut) ng = ps.length === 1 ? {type: 'Polygon', coordinates: ps[0]} : {type: 'MultiPolygon', coordinates: ps}; }
            else continue;
            out.push({type: 'Feature', geometry: ng, properties: {...(f.properties || {})}});
        }
        return FC(out);
    }
    const area2 = r => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
    /** ⬡ les zones d'influence (Voronoï) de points, coupées au cadre bbox [o, s, e, n] et, si donné, aux zones « clip » (polygones) */
    function voronoi(fc, bbox, {clip = null, max = 3000} = {}) {
        const pts0 = pointsOf(fc), seen = new Map();
        pts0.forEach(x => { const k = x.c[0].toFixed(6) + ',' + x.c[1].toFixed(6); const s = seen.get(k); if (s) s.n += weightOf(x.f); else seen.set(k, {c: x.c, f: x.f, n: weightOf(x.f)}); });
        const sites = [...seen.values()]; if (sites.length > max) throw new Error(T('Trop de points pour les zones d’influence ({n} au plus).', {n: max}));
        if (!sites.length) return FC([]);
        const bb = bbox && bbox.every(Number.isFinite) ? bbox : boxOf({type: 'MultiPoint', coordinates: sites.map(s => s.c)});
        const L = local((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2), P = sites.map(s => L.f(s.c));
        const a0 = L.f([bb[0], bb[1]]), a1 = L.f([bb[2], bb[3]]), frame = [[a0[0], a0[1]], [a1[0], a0[1]], [a1[0], a1[1]], [a0[0], a1[1]]];
        const clips = clip ? (clip.features || []).flatMap(f => polysOf(f.geometry).map(p => openRing(p[0]).map(c => L.f(c)))).map(r => (area2(r) < 0 ? r.reverse() : r)) : null;
        const order = P.map((_, i) => i);
        return FC(sites.map((s, i) => {
            const pi = P[i]; let cell = frame.slice();
            const others = order.filter(j => j !== i).sort((a, b) => Math.hypot(P[a][0] - pi[0], P[a][1] - pi[1]) - Math.hypot(P[b][0] - pi[0], P[b][1] - pi[1]));
            for (const j of others) {
                const pj = P[j], d = Math.hypot(pj[0] - pi[0], pj[1] - pi[1]); if (!d) continue;
                const rMax = Math.max(...cell.map(q => Math.hypot(q[0] - pi[0], q[1] - pi[1]))); if (d / 2 > rMax) break;
                const a = pj[0] - pi[0], b = pj[1] - pi[1], c = a * (pi[0] + pj[0]) / 2 + b * (pi[1] + pj[1]) / 2; cell = clipHalf(cell, a, b, c); if (cell.length < 3) break;
            }
            if (cell.length < 3) return null;
            let rings = [cell];
            if (clips) rings = clips.map(z => clipByConvex(z, cell)).filter(r => r.length >= 3 && Math.abs(area2(r)) > 1e-9);
            if (!rings.length) return null;
            const ll = rings.map(r => { const o = r.map(q => L.inv(q).map(v => Math.round(v * 1e6) / 1e6)); return [...o, o[0]]; });
            const g = ll.length === 1 ? {type: 'Polygon', coordinates: [ll[0]]} : {type: 'MultiPolygon', coordinates: ll.map(r => [r])};
            const p = s.f.properties || {};
            return feat(g, {name: p.name || p.place || p.person || T('Point {n}', {n: i + 1}), points: s.n, surface_ha: Math.round(geomAreaKm2(g) * 1e4) / 100, ...(p.person_id ? {person_id: p.person_id} : {})});
        }).filter(Boolean));
    }

    /* ═════════════ 🗺 Caler une vieille carte : transformation affine (pixel de l'image → lon, lat) ═════════════ */
    function solve3(M, v) { // Gauss avec pivot
        const a = M.map((r, i) => [...r, v[i]]);
        for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; if (Math.abs(a[p][c]) < 1e-12) return null; [a[c], a[p]] = [a[p], a[c]];
            for (let r = 0; r < 3; r++) if (r !== c) { const k = a[r][c] / a[c][c]; for (let k2 = c; k2 < 4; k2++) a[r][k2] -= k * a[c][k2]; } }
        return [a[0][3] / a[0][0], a[1][3] / a[1][1], a[2][3] / a[2][2]];
    }
    /** pairs = [{px, py, lon, lat}] (3 au moins, pas tous alignés) → {m: [a, b, c, d, e, f], rms (m), res: [m…]} ; lon = a·px + b·py + c ; lat = d·px + e·py + f */
    function affineFit(pairs) {
        const P = (pairs || []).filter(q => [q.px, q.py, q.lon, q.lat].every(Number.isFinite));
        if (P.length < 3) throw new Error(T('Il faut au moins 3 points (image ↔ carte).'));
        const s = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bx = [0, 0, 0], by = [0, 0, 0];
        // centrés et réduits : des pixels (milliers) et des degrés (dizaines) dans le même calcul restent justes
        const mx = P.reduce((t, q) => t + q.px, 0) / P.length, my = P.reduce((t, q) => t + q.py, 0) / P.length, sc = Math.max(1, ...P.map(q => Math.max(Math.abs(q.px - mx), Math.abs(q.py - my))));
        P.forEach(q => { const r = [(q.px - mx) / sc, (q.py - my) / sc, 1]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) s[i][j] += r[i] * r[j]; bx[i] += r[i] * q.lon; by[i] += r[i] * q.lat; } });
        const u = solve3(s, bx), w = solve3(s, by); if (!u || !w) throw new Error(T('Les points sont alignés : choisis-les écartés, pas sur une même ligne.'));
        const m = [u[0] / sc, u[1] / sc, u[2] - (u[0] * mx + u[1] * my) / sc, w[0] / sc, w[1] / sc, w[2] - (w[0] * mx + w[1] * my) / sc];
        const res = P.map(q => kmBetween(applyAffine(m, q.px, q.py), [q.lon, q.lat]) * 1000);
        return {m, rms: Math.sqrt(res.reduce((t, x) => t + x * x, 0) / res.length), res};
    }
    const applyAffine = (m, x, y) => [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]];
    /** le cadre (lon, lat) d'une image calée */
    const georefBox = gr => { const cs = [[0, 0], [gr.w, 0], [0, gr.h], [gr.w, gr.h]].map(([x, y]) => applyAffine(gr.m, x, y)); return [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))]; };

    /* ═════════════ ⛰ Relief : grilles d'altitude (ASCII .asc, GeoTIFF simple) ═════════════ */
    const GRID_MAX = 16e6; // cases au plus (64 Mo en Float32)
    /** une grille ESRI ASCII → {w, h, x0 (gauche), y1 (haut), cx, cy (taille d'une case), nodata, z: Float32Array (ligne 0 = en haut)} */
    function parseASC(text) {
        const s = String(text ?? ''), head = {}; let pos = 0;
        for (let k = 0; k < 8; k++) { const m = /^[ \t]*([A-Za-z_]+)[ \t]+(-?[\d.eE+-]+)[ \t]*\r?\n/.exec(s.slice(pos, pos + 200)); if (!m) break; head[m[1].toLowerCase()] = Number(m[2]); pos += m[0].length; }
        const w = Math.round(head.ncols), h = Math.round(head.nrows), cell = head.cellsize ?? head.dx, cy = head.cellsize ?? head.dy ?? cell;
        if (!(w > 1 && h > 1 && cell > 0 && cy > 0) || !Number.isFinite(head.xllcorner ?? head.xllcenter) || !Number.isFinite(head.yllcorner ?? head.yllcenter)) throw new Error(T('Ce n’est pas une grille ASCII (.asc) : en-tête ncols, nrows, xllcorner, yllcorner, cellsize attendu.'));
        if (w * h > GRID_MAX) throw new Error(T('Grille trop grande ({n} millions de cases au plus) : découpe-la ou prends une résolution plus grossière.', {n: GRID_MAX / 1e6}));
        const x0 = head.xllcorner ?? head.xllcenter - cell / 2, y0 = head.yllcorner ?? head.yllcenter - cy / 2, nodata = head.nodata_value ?? -9999;
        const z = new Float32Array(w * h); let i = 0, j = pos; const L = s.length;
        while (i < w * h && j < L) { while (j < L && s.charCodeAt(j) <= 32) j++; let k = j; while (k < L && s.charCodeAt(k) > 32) k++; if (k > j) { const v = Number(s.slice(j, k)); z[i++] = Number.isFinite(v) && v !== nodata ? v : NaN; } j = k; }
        if (i < w * h) throw new Error(T('Grille incomplète : {a} valeurs sur {b}.', {a: i, b: w * h}));
        return {w, h, x0, y1: y0 + h * cy, cx: cell, cy, nodata, z, crs: guessCrs(x0, y0)};
    }
    const guessCrs = (x, y) => (Math.abs(x) <= 180 && Math.abs(y) <= 90 ? 'wgs84' : x > -400000 && x < 1400000 && y > 5900000 && y < 7300000 ? 'l93' : 'webmerc');
    /** un GeoTIFF simple (sans bibliothèque) → la même grille ; async (Deflate par DecompressionStream) */
    async function parseGeoTIFF(bytes) {
        try { return await parseTiff(bytes); } catch (e) { if (e instanceof RangeError) throw new Error(T('Fichier TIFF abîmé ou incomplet.')); throw e; } // un fichier coupé : un message, pas « Offset is outside… »
    }
    async function parseTiff(bytes) {
        const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
        const le = u8[0] === 0x49 && u8[1] === 0x49; if (!(le || (u8[0] === 0x4d && u8[1] === 0x4d))) throw new Error(T('Ce n’est pas un fichier TIFF.'));
        const g16 = o => dv.getUint16(o, le), g32 = o => dv.getUint32(o, le), magic = g16(2);
        if (magic === 43) throw new Error(T('GeoTIFF « BigTIFF » non lu : enregistre-le en TIFF classique ou en grille ASCII (.asc).'));
        if (magic !== 42) throw new Error(T('Ce n’est pas un fichier TIFF.'));
        const ifd = g32(4), n = g16(ifd), tags = {}, SZ = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 16: 8};
        for (let k = 0; k < n; k++) {
            const e = ifd + 2 + k * 12, tag = g16(e), type = g16(e + 2), cnt = g32(e + 4), size = (SZ[type] || 1) * cnt, off = size <= 4 ? e + 8 : g32(e + 8);
            if (off + size > u8.length) continue;
            const rd = i => { const o = off + i * (SZ[type] || 1); switch (type) { case 3: return g16(o); case 4: return g32(o); case 8: return dv.getInt16(o, le); case 9: return dv.getInt32(o, le); case 11: return dv.getFloat32(o, le); case 12: return dv.getFloat64(o, le); case 16: return Number(dv.getBigUint64(o, le)); case 2: case 1: case 7: return u8[o]; default: return u8[o]; } };
            if (type === 2) tags[tag] = new TextDecoder().decode(u8.subarray(off, off + cnt)).replace(/\0+$/, ''); else tags[tag] = cnt === 1 ? rd(0) : Array.from({length: Math.min(cnt, 1e6)}, (_, i) => rd(i));
        }
        const arr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
        const w = tags[256], h = tags[257], bps = arr(tags[258])[0] || 8, comp = tags[259] || 1, spp = tags[277] || 1, fmt = arr(tags[339])[0] || 1, pred = tags[317] || 1, planar = tags[284] || 1;
        if (!(w > 1 && h > 1)) throw new Error(T('TIFF sans taille lisible.'));
        if (w * h > GRID_MAX) throw new Error(T('Grille trop grande ({n} millions de cases au plus) : découpe-la ou prends une résolution plus grossière.', {n: GRID_MAX / 1e6}));
        if (![1, 8, 32946].includes(comp)) throw new Error(T('Compression TIFF non lue ({c}) : enregistre-le sans compression ou en Deflate, ou en grille ASCII (.asc).', {c: comp}));
        if (spp !== 1 && planar !== 1) throw new Error(T('TIFF à plusieurs bandes séparées non lu.'));
        const bpsB = bps / 8, readV = (o, d) => (fmt === 3 ? (bps === 64 ? d.getFloat64(o, le) : d.getFloat32(o, le)) : fmt === 2 ? (bps === 16 ? d.getInt16(o, le) : bps === 32 ? d.getInt32(o, le) : d.getInt8(o)) : (bps === 16 ? d.getUint16(o, le) : bps === 32 ? d.getUint32(o, le) : d.getUint8(o)));
        if (![8, 16, 32, 64].includes(bps)) throw new Error(T('Format de nombres TIFF non lu ({b} bits).', {b: bps}));
        const tiled = tags[322] != null, tw = tiled ? tags[322] : w, th = tiled ? tags[323] : (tags[278] || h);
        const offs = arr(tiled ? tags[324] : tags[273]), cnts = arr(tiled ? tags[325] : tags[279]);
        const nodataTag = tags[42113] != null ? Number(String(tags[42113]).trim()) : NaN;
        const z = new Float32Array(w * h).fill(NaN), across = tiled ? Math.ceil(w / tw) : 1;
        const inflate = async b => { if (comp === 1) return b; if (typeof DecompressionStream === 'undefined') throw new Error(T('Ce navigateur ne sait pas lire le Deflate : enregistre le TIFF sans compression.')); const cap = Math.min(512e6, tw * (tiled ? th : Math.min(th, h)) * spp * bpsB + 65536), rd = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), parts = []; let n = 0; // un bloc ne se gonfle pas au-delà de sa taille
            for (;;) { const {done, value} = await rd.read().catch(() => { throw new RangeError('deflate'); }); if (done) break; if ((n += value.length) > cap) { rd.cancel().catch(() => {}); throw new RangeError('deflate'); } parts.push(value); }
            const out = new Uint8Array(n); n = 0; parts.forEach(c => { out.set(c, n); n += c.length; }); return out; };
        for (let b = 0; b < offs.length; b++) {
            let blk = await inflate(u8.subarray(offs[b], offs[b] + (cnts[b] || 0)));
            const bw = tw, rowB = bw * spp * bpsB;
            if (pred === 2 && bps <= 32 && fmt !== 3) { const rows = Math.floor(blk.length / rowB); blk = new Uint8Array(blk); const dd = new DataView(blk.buffer); // différences horizontales
                for (let r = 0; r < rows; r++) for (let x = spp; x < bw * spp; x++) { const o = r * rowB + x * bpsB, p = o - spp * bpsB; if (bps === 8) blk[o] = (blk[o] + blk[p]) & 255; else if (bps === 16) dd.setUint16(o, (dd.getUint16(o, le) + dd.getUint16(p, le)) & 0xffff, le); else dd.setUint32(o, (dd.getUint32(o, le) + dd.getUint32(p, le)) >>> 0, le); } }
            if (pred === 3 && fmt === 3) { const rows = Math.floor(blk.length / rowB), o2 = new Uint8Array(blk.length), src = new Uint8Array(blk); // prédicteur « flottant » : octets rangés par poids, puis différences
                for (let r = 0; r < rows; r++) { const s0 = r * rowB; for (let k = 1; k < rowB; k++) src[s0 + k] = (src[s0 + k] + src[s0 + k - 1]) & 255; const nv = bw * spp; for (let x = 0; x < nv; x++) for (let by = 0; by < bpsB; by++) o2[s0 + x * bpsB + (le ? bpsB - 1 - by : by)] = src[s0 + by * nv + x]; }
                blk = o2; }
            const d = new DataView(blk.buffer, blk.byteOffset, blk.byteLength);
            const ox = tiled ? (b % across) * tw : 0, oy = tiled ? Math.floor(b / across) * th : b * th;
            for (let y = 0; y < th; y++) { const gy = oy + y; if (gy >= h) break; for (let x = 0; x < bw; x++) { const gx = ox + x; if (gx >= w) break; const o = (y * bw + x) * spp * bpsB; if (o + bpsB > blk.length) continue; const v = readV(o, d); z[gy * w + gx] = Number.isFinite(v) && v !== nodataTag && v > -1e30 ? v : NaN; } }
        }
        const sc = arr(tags[33550]), tp = arr(tags[33922]);
        if (sc.length < 2 || tp.length < 6) throw new Error(T('TIFF sans géoréférence (pas un GeoTIFF) : utilise une grille ASCII (.asc) ou un GeoTIFF.'));
        const gk = arr(tags[34735]), key = id => { for (let k = 4; k + 3 < gk.length; k += 4) if (gk[k] === id && gk[k + 1] === 0) return gk[k + 3]; return 0; }, epsg = key(3072) || key(2048);
        const half = key(1025) === 2 ? .5 : 0, x0 = tp[3] - (tp[0] + half) * sc[0], y1 = tp[4] + (tp[1] + half) * sc[1]; // « point » : le repère est au centre de la case (comme readGeoTIFFInfo)
        const crs = epsg === 2154 ? 'l93' : epsg === 4326 || epsg === 4258 || epsg === 4171 ? 'wgs84' : epsg === 3857 || epsg === 900913 ? 'webmerc' : guessCrs(x0, y1);
        return {w, h, x0, y1, cx: sc[0], cy: sc[1], nodata: nodataTag, z, crs, epsg};
    }
    const merc2ll = (x, y) => [x / 6378137 / RAD, (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) / RAD];
    /** (X, Y) de la grille → [lon, lat] selon sa projection (Lambert-93 : la formule de l'app, heritage-carte-libre-outils.js) */
    const toLL = (crs, X, Y) => (crs === 'wgs84' ? [X, Y] : crs === 'webmerc' ? merc2ll(X, Y) : ext.carteLibreOutils?.lambert93ToWgs84 ? ext.carteLibreOutils.lambert93ToWgs84(X, Y) : [NaN, NaN]);
    /** la grille → sa transformation pixel → lon, lat (ajustée sur 25 points : juste pour une dalle de quelques dizaines de km) */
    function gridGeoref(g, crs = g.crs) {
        const pairs = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const px = g.w * i / 4, py = g.h * j / 4, ll = toLL(crs, g.x0 + px * g.cx, g.y1 - py * g.cy); pairs.push({px, py, lon: ll[0], lat: ll[1]}); }
        return {...affineFit(pairs), w: g.w, h: g.h};
    }
    /** une grille réduite (moyenne des cases, trous gardés) à « max » cases de côté au plus */
    function downsample(g, max = 600) {
        const f = Math.max(1, Math.ceil(Math.max(g.w, g.h) / max)); if (f === 1) return g;
        const w = Math.floor(g.w / f), h = Math.floor(g.h / f), z = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const v = g.z[(y * f + j) * g.w + x * f + i]; if (Number.isFinite(v)) { s += v; n++; } } z[y * w + x] = n ? s / n : NaN; }
        return {...g, w, h, cx: g.cx * f, cy: g.cy * f, z};
    }
    const gridRange = g => { let lo = Infinity, hi = -Infinity; for (const v of g.z) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
    /** la taille d'une case en mètres (pour les pentes) */
    const cellMetres = (g, crs = g.crs) => { if (crs === 'wgs84') { const lat = g.y1 - g.h * g.cy / 2; return [g.cx * 111320 * Math.cos(lat * RAD), g.cy * 110574]; } if (crs === 'webmerc') { const lat = merc2ll(0, g.y1 - g.h * g.cy / 2)[1]; return [g.cx * Math.cos(lat * RAD), g.cy * Math.cos(lat * RAD)]; } return [g.cx, g.cy]; };
    /** ⛰ le relief ombré (méthode de Horn) → RGBA (Uint8ClampedArray), gris ; trous transparents */
    function hillshade(g, {azimuth = 315, altitude = 45, zf = 1, crs = g.crs} = {}) {
        const [dx, dy] = cellMetres(g, crs), out = new Uint8ClampedArray(g.w * g.h * 4), zen = (90 - altitude) * RAD, az = ((360 - azimuth + 90) % 360) * RAD;
        const Z = (x, y) => { x = Math.max(0, Math.min(g.w - 1, x)); y = Math.max(0, Math.min(g.h - 1, y)); const v = g.z[y * g.w + x]; return v; };
        for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
            const c = g.z[y * g.w + x], o = (y * g.w + x) * 4; if (!Number.isFinite(c)) { out[o + 3] = 0; continue; }
            const v = (i, j) => { const q = Z(x + i, y + j); return Number.isFinite(q) ? q : c; };
            const a = v(-1, -1), b = v(0, -1), cc = v(1, -1), d = v(-1, 0), f = v(1, 0), gg = v(-1, 1), hh = v(0, 1), ii = v(1, 1);
            const dzdx = ((cc + 2 * f + ii) - (a + 2 * d + gg)) / (8 * dx), dzdy = ((gg + 2 * hh + ii) - (a + 2 * b + cc)) / (8 * dy);
            const slope = Math.atan(zf * Math.hypot(dzdx, dzdy)), aspect = Math.atan2(dzdy, -dzdx);
            const sh = Math.max(0, Math.cos(zen) * Math.cos(slope) + Math.sin(zen) * Math.sin(slope) * Math.cos(az - aspect));
            const gray = Math.round(255 * sh); out[o] = gray; out[o + 1] = gray; out[o + 2] = gray; out[o + 3] = 255;
        }
        return out;
    }
    /** un pas « rond » pour les courbes : ~10 courbes entre le plus bas et le plus haut */
    const niceStep = range => { const raw = Math.max(1e-9, range / 10), p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p; };
    /** 〰 les courbes de niveau (carrés marchants) → [{level, lines: [[[x, y]…]]}] en cases de la grille (x vers la droite, y vers le bas) */
    function contours(g, step, {max = 60, segMax = 400000} = {}) {
        const [lo, hi] = gridRange(g); if (!Number.isFinite(lo) || !(step > 0)) return [];
        const levels = []; for (let v = Math.ceil(lo / step) * step; v <= hi && levels.length < max; v += step) levels.push(Math.round(v * 1e6) / 1e6);
        let nseg = 0;
        return levels.map(lv => {
            const segs = [];
            for (let y = 0; y < g.h - 1; y++) for (let x = 0; x < g.w - 1; x++) {
                const a = g.z[y * g.w + x], b = g.z[y * g.w + x + 1], c = g.z[(y + 1) * g.w + x + 1], d = g.z[(y + 1) * g.w + x];
                if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d))) continue;
                const k = (a >= lv ? 8 : 0) | (b >= lv ? 4 : 0) | (c >= lv ? 2 : 0) | (d >= lv ? 1 : 0); if (k === 0 || k === 15) continue;
                const t = (p, q) => (q === p ? .5 : (lv - p) / (q - p));
                const T0 = [x + t(a, b), y], R0 = [x + 1, y + t(b, c)], B0 = [x + t(d, c), y + 1], L0 = [x, y + t(a, d)];
                const P = {1: [[L0, B0]], 2: [[B0, R0]], 3: [[L0, R0]], 4: [[T0, R0]], 5: [[L0, T0], [B0, R0]], 6: [[T0, B0]], 7: [[L0, T0]], 8: [[L0, T0]], 9: [[T0, B0]], 10: [[T0, R0], [L0, B0]], 11: [[T0, R0]], 12: [[L0, R0]], 13: [[B0, R0]], 14: [[L0, B0]]}[k];
                for (const s of P) { segs.push(s); if (++nseg > segMax) throw new Error(T('Trop de courbes : prends un écart plus grand entre les courbes.')); }
            }
            return {level: lv, lines: joinSegs(segs)};
        }).filter(c => c.lines.length);
    }
    /** des segments bout à bout → des lignes */
    function joinSegs(segs) {
        const key = p => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`, ends = new Map(), used = new Uint8Array(segs.length);
        segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
        const lines = [];
        for (let i = 0; i < segs.length; i++) {
            if (used[i]) continue; used[i] = 1; const line = [segs[i][0], segs[i][1]];
            for (const dir of [1, 0]) { let guard = 0; while (guard++ < 1e6) { const tip = dir ? line[line.length - 1] : line[0], cand = (ends.get(key(tip)) || []).find(j => !used[j]); if (cand == null) break; used[cand] = 1; const s = segs[cand], nxt = key(s[0]) === key(tip) ? s[1] : s[0]; if (dir) line.push(nxt); else line.unshift(nxt); } }
            lines.push(line);
        }
        return lines;
    }

    /* ═════════════ ⌗ Grille de coordonnées, zoom ═════════════ */
    /** le niveau de zoom « web » de la carte (0 = le monde sur 256 px) */
    const zoomOf = spec => { const b = spec?.view?.bbox || [0, 0, 1, 1], W = num(spec?.view?.width, 900), span = Math.max(1e-9, b[2] - b[0]); return Math.round(Math.log2(W * 360 / (256 * span)) * 10) / 10; };
    const STEPS = [1 / 120, 1 / 60, 1 / 30, 1 / 12, 1 / 6, .25, .5, 1, 2, 5, 10, 15, 30];
    /** 45°30′ N, 1°15′ E (O pour l'ouest) */
    function dms(v, lat) {
        const a = Math.abs(v), d = Math.floor(a + 1e-9), mf = (a - d) * 60, m = Math.floor(mf + 1e-6), s = Math.round((mf - m) * 60);
        const h = lat ? (v >= 0 ? T('N') : T('S')) : (v >= 0 ? T('E') : T('O'));
        return `${d}°${m || s ? `${String(m).padStart(2, '0')}′` : ''}${s ? `${String(s).padStart(2, '0')}″` : ''} ${h}`;
    }
    function graticule(spec, c) {
        const G = spec?.sig?.grid; if (!G?.on) return '';
        const pr = c.pr, W = c.W, H = c.H, th = c.th || {}, v = pr.view || spec.view.bbox, span = Math.max(v[2] - v[0], v[3] - v[1]);
        const step = num(G.step, 0) > 0 ? num(G.step, 1) : STEPS.find(s => span / s <= 8) || 30;
        const col = G.color || th.ink || '#222', out = [], labs = [], fs = c.fontStack ? c.fontStack(th.font) : 'Georgia,serif';
        const path = pts => { let d = ''; pts.forEach((q, i) => { if (q.every(Number.isFinite)) d += (d && i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }); return d; };
        const lo0 = Math.floor(v[0] / step) * step, la0 = Math.floor(v[1] / step) * step;
        for (let lo = lo0, k = 0; lo <= v[2] + 1e-9 && k < 80; lo += step, k++) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(pr.p(lo, v[1] + (v[3] - v[1]) * i / 24)); out.push(path(pts));
            const b = pr.p(lo, v[1]); if (G.labels !== false && b[0] > 14 && b[0] < W - 14) labs.push(`<text x="${b[0].toFixed(1)}" y="${(H - 4).toFixed(1)}" text-anchor="middle">${esc(dms(lo, false))}</text>`); }
        for (let la = la0, k = 0; la <= v[3] + 1e-9 && k < 80; la += step, k++) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(pr.p(v[0] + (v[2] - v[0]) * i / 24, la)); out.push(path(pts));
            const b = pr.p(v[0], la); if (G.labels !== false && b[1] > 12 && b[1] < H - 16) labs.push(`<text x="4" y="${(b[1] - 3).toFixed(1)}">${esc(dms(la, true))}</text>`); }
        return `<g data-sig-grid="${step}" pointer-events="none"><path d="${out.join('')}" fill="none" stroke="${esc(col)}" stroke-opacity=".45" stroke-width=".7"${G.dash ? ' stroke-dasharray="3 3"' : ''}/>`
            + `<g font-family="${esc(fs)}" font-size="9" fill="${esc(col)}" stroke="${esc(th.bg || '#fff')}" stroke-width="2.4" paint-order="stroke">${labs.join('')}</g></g>`;
    }

    /* ═════════════ ⤓ Export des données ═════════════ */
    const xml = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const nameOf = p => String(p?.name ?? p?.nom ?? p?.label ?? p?.person ?? p?.place ?? '');
    const cleanKey = k => !String(k).startsWith('_') || ['_year', '_date'].includes(k);
    const propsOut = p => Object.fromEntries(Object.entries(p || {}).filter(([k, v]) => cleanKey(k) && (v == null || typeof v !== 'object')));
    /** layers = [{name, fc}] → un GeoJSON (un calque : sa collection ; plusieurs : une collection, champ « calque ») */
    function toGeoJSON(layers) {
        const many = layers.length > 1;
        return JSON.stringify({type: 'FeatureCollection', ...(many ? {} : {name: layers[0]?.name || ''}), features: layers.flatMap(L => (L.fc?.features || []).filter(f => f.geometry).map(f => ({type: 'Feature', geometry: f.geometry, properties: {...(many ? {calque: L.name} : {}), ...propsOut(f.properties)}})))});
    }
    const kmlCoords = cs => cs.map(c => `${+c[0].toFixed(7)},${+c[1].toFixed(7)}`).join(' ');
    function kmlGeom(g) {
        if (!g) return '';
        switch (g.type) {
        case 'Point': return `<Point><coordinates>${kmlCoords([g.coordinates])}</coordinates></Point>`;
        case 'LineString': return `<LineString><coordinates>${kmlCoords(g.coordinates)}</coordinates></LineString>`;
        case 'Polygon': return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${kmlCoords(g.coordinates[0])}</coordinates></LinearRing></outerBoundaryIs>${g.coordinates.slice(1).map(r => `<innerBoundaryIs><LinearRing><coordinates>${kmlCoords(r)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`;
        case 'MultiPoint': return `<MultiGeometry>${g.coordinates.map(c => kmlGeom({type: 'Point', coordinates: c})).join('')}</MultiGeometry>`;
        case 'MultiLineString': return `<MultiGeometry>${g.coordinates.map(c => kmlGeom({type: 'LineString', coordinates: c})).join('')}</MultiGeometry>`;
        case 'MultiPolygon': return `<MultiGeometry>${g.coordinates.map(c => kmlGeom({type: 'Polygon', coordinates: c})).join('')}</MultiGeometry>`;
        default: return '';
        }
    }
    function toKML(layers, title = '') {
        return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(title)}</name>`
            + layers.map(L => `<Folder><name>${xml(L.name)}</name>${(L.fc?.features || []).filter(f => f.geometry).map(f => { const p = propsOut(f.properties);
                return `<Placemark><name>${xml(nameOf(p))}</name><ExtendedData>${Object.entries(p).map(([k, v]) => `<Data name="${xml(k)}"><value>${xml(v)}</value></Data>`).join('')}</ExtendedData>${kmlGeom(f.geometry)}</Placemark>`; }).join('')}</Folder>`).join('')
            + '</Document></kml>\n';
    }
    function toGPX(layers) {
        const wpt = [], trk = [];
        layers.forEach(L => (L.fc?.features || []).forEach(f => { const g = f.geometry, p = propsOut(f.properties), nm = xml(nameOf(p)), desc = xml(Object.entries(p).filter(([k]) => k !== 'name').map(([k, v]) => `${k} : ${v}`).join(' · ').slice(0, 500));
            if (!g) return; const pts = g.type === 'Point' ? [g.coordinates] : g.type === 'MultiPoint' ? g.coordinates : [];
            pts.forEach(c => wpt.push(`<wpt lat="${+c[1].toFixed(7)}" lon="${+c[0].toFixed(7)}"><name>${nm}</name>${desc ? `<desc>${desc}</desc>` : ''}</wpt>`));
            const segs = [...linesOf(g), ...polysOf(g).map(p => p[0])];
            if (segs.length) trk.push(`<trk><name>${nm}</name>${desc ? `<desc>${desc}</desc>` : ''}${segs.map(s => `<trkseg>${s.map(c => `<trkpt lat="${+c[1].toFixed(7)}" lon="${+c[0].toFixed(7)}"/>`).join('')}</trkseg>`).join('')}</trk>`); }));
        return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LCNDA" xmlns="http://www.topografix.com/GPX/1/1">${wpt.join('')}${trk.join('')}</gpx>\n`;
    }
    const wktC = c => `${+c[0].toFixed(7)} ${+c[1].toFixed(7)}`, wktR = r => `(${r.map(wktC).join(', ')})`;
    function toWKT(g) {
        if (!g) return '';
        switch (g.type) {
        case 'Point': return `POINT (${wktC(g.coordinates)})`; case 'MultiPoint': return `MULTIPOINT (${g.coordinates.map(c => `(${wktC(c)})`).join(', ')})`;
        case 'LineString': return `LINESTRING ${wktR(g.coordinates)}`; case 'MultiLineString': return `MULTILINESTRING (${g.coordinates.map(wktR).join(', ')})`;
        case 'Polygon': return `POLYGON (${g.coordinates.map(wktR).join(', ')})`; case 'MultiPolygon': return `MULTIPOLYGON (${g.coordinates.map(p => `(${p.map(wktR).join(', ')})`).join(', ')})`;
        default: return '';
        }
    }
    /** CSV (point-virgule, pour les tableurs en français) : calque, les champs, longitude, latitude (centre), WKT */
    function toCSV(layers) {
        const keys = [...new Set(layers.flatMap(L => (L.fc?.features || []).flatMap(f => Object.keys(propsOut(f.properties)))))];
        const cell = v => { const s = v == null ? '' : String(v); const s2 = /^[=+\-@\t\r]/.test(s) && !/^[-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?$/.test(s) ? `'${s}` : s; return /[;"\n\r]/.test(s2) ? `"${s2.replace(/"/g, '""')}"` : s2; }; // pas de formule glissée dans le tableur
        const rows = [['calque', ...keys, 'longitude', 'latitude', 'wkt'].map(cell).join(';')];
        layers.forEach(L => (L.fc?.features || []).forEach(f => { const p = propsOut(f.properties), c = f.geometry ? centreOf(f.geometry) : null; rows.push([L.name, ...keys.map(k => p[k]), c ? +c[0].toFixed(7) : '', c ? +c[1].toFixed(7) : '', toWKT(f.geometry)].map(cell).join(';')); }));
        return '﻿' + rows.join('\r\n') + '\r\n';
    }

    /* ── 🗃 GeoPackage : un vrai fichier SQLite écrit ici (pages de 4096 octets, B-arbres de tables, pages de débordement) ── */
    const PAGE = 4096;
    const varint = n => { // entier SQLite (1 à 9 octets, gros-boutiste)
        n = BigInt(n); if (n < 0n) n += 1n << 64n; if (n <= 0x7fn) return [Number(n)];
        if (n > 0x00ffffffffffffffn) { const o = [Number(n & 0xffn)]; n >>= 8n; for (let i = 0; i < 8; i++) { o.unshift(Number(n & 0x7fn) | 0x80); n >>= 7n; } return o; }
        const o = []; while (n > 0n) { o.unshift(Number(n & 0x7fn) | (o.length ? 0x80 : 0)); n >>= 7n; } return o;
    };
    const enc8 = s => new TextEncoder().encode(String(s));
    /** un enregistrement SQLite (en-tête de types + valeurs) */
    function record(vals) {
        const types = [], body = [];
        for (const v of vals) {
            if (v == null) types.push(0);
            else if (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 2 ** 47) { types.push(6); const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(v)); body.push(b); }
            else if (typeof v === 'number') { types.push(7); const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); body.push(b); }
            else if (ArrayBuffer.isView(v)) { types.push(12 + v.length * 2); body.push(v); }
            else { const b = enc8(v); types.push(13 + b.length * 2); body.push(b); }
        }
        const th = types.flatMap(varint); let hl = th.length + 1; if (varint(hl).length > 1) hl = th.length + varint(th.length + 2).length;
        const head = [...varint(hl), ...th], size = head.length + body.reduce((s, b) => s + b.length, 0), out = new Uint8Array(size); out.set(head, 0); let o = head.length; body.forEach(b => { out.set(b, o); o += b.length; });
        return out;
    }
    /** GeoPackage geometry blob : en-tête GP (version 0, SRS 4326, enveloppe xy) + WKB petit-boutiste */
    function gpkgGeom(g) {
        const parts = []; const u32 = v => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; }, f64 = v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v, true); return b; };
        const pt = c => [f64(c[0]), f64(c[1])], ring = r => [u32(r.length), ...r.flatMap(pt)], add = (o, l) => { for (const x of l) o.push(x); }; // un par un : « push(...liste) » échoue au-delà d'environ 60 000 points dans une seule forme (long parcours, contour très fin)
        const wkb = gg => { const T2 = {Point: 1, LineString: 2, Polygon: 3, MultiPoint: 4, MultiLineString: 5, MultiPolygon: 6}[gg.type]; const o = [new Uint8Array([1]), u32(T2)];
            if (gg.type === 'Point') add(o, pt(gg.coordinates)); else if (gg.type === 'LineString') add(o, ring(gg.coordinates)); else if (gg.type === 'Polygon') { o.push(u32(gg.coordinates.length)); add(o, gg.coordinates.flatMap(ring)); }
            else { const sub = {MultiPoint: 'Point', MultiLineString: 'LineString', MultiPolygon: 'Polygon'}[gg.type]; o.push(u32(gg.coordinates.length)); gg.coordinates.forEach(c => add(o, wkb({type: sub, coordinates: c}))); }
            return o; };
        const b = boxOf(g), head = new Uint8Array(8 + 32); head.set([0x47, 0x50, 0, 0b00000011], 0); new DataView(head.buffer).setInt32(4, 4326, true); [b[0], b[2], b[1], b[3]].forEach((v, i) => new DataView(head.buffer).setFloat64(8 + i * 8, v, true));
        parts.push(head); add(parts, wkb(g)); const n = parts.reduce((s, x) => s + x.length, 0), out = new Uint8Array(n); let o = 0; parts.forEach(x => { out.set(x, o); o += x.length; }); return out;
    }
    /** une table → ses pages (B-arbre de table : feuilles, puis pages intérieures) ; alloc() donne les numéros de page */
    function tablePages(rows, alloc, pages) {
        const U = PAGE, X = U - 35, M = Math.floor((U - 12) * 32 / 255) - 23;
        const cellOf = (rowid, rec) => { // une cellule de feuille (avec débordement si trop longue)
            const P = rec.length; let local = P, ovf = null;
            if (P > X) { const K = M + (P - M) % (U - 4); local = K <= X ? K : M; ovf = rec.subarray(local); }
            const head = [...varint(P), ...varint(rowid)], cell = new Uint8Array(head.length + local + (ovf ? 4 : 0)); cell.set(head, 0); cell.set(rec.subarray(0, local), head.length);
            if (ovf) { let first = 0, prev = null; for (let o = 0; o < ovf.length; o += U - 4) { const pg = alloc(), buf = new Uint8Array(U); buf.set(ovf.subarray(o, o + U - 4), 4); pages.set(pg, buf); if (prev) new DataView(prev.buffer).setUint32(0, pg); else first = pg; prev = buf; } new DataView(cell.buffer).setUint32(head.length + local, first); }
            return cell;
        };
        const build = (cells, type, rightChild) => { // une page B-arbre : en-tête, pointeurs, cellules depuis la fin
            const pg = alloc(), buf = new Uint8Array(U), dv = new DataView(buf.buffer), hs = type === 0x05 ? 12 : 8, hoff = pg === 1 ? 100 : 0;
            buf[hoff] = type; dv.setUint16(hoff + 3, cells.length); let top = U; cells.forEach((c, i) => { top -= c.length; buf.set(c, top); dv.setUint16(hoff + hs + i * 2, top); }); dv.setUint16(hoff + 5, top); if (type === 0x05) dv.setUint32(hoff + 8, rightChild);
            pages.set(pg, buf); return pg;
        };
        let level = []; let cur = [], used = 8;
        const flushLeaf = () => { level.push({pg: build(cur.map(c => c.cell), 0x0d), max: cur[cur.length - 1]?.rowid ?? 0}); cur = []; used = 8; };
        rows.forEach(([rowid, rec]) => { const cell = cellOf(rowid, rec); if (cur.length && used + cell.length + 2 > U - 8) flushLeaf(); cur.push({rowid, cell}); used += cell.length + 2; });
        if (cur.length || !level.length) flushLeaf();
        while (level.length > 1) { const up = []; let grp = [], u2 = 12;
            const flush = () => { const right = grp[grp.length - 1]; const cells = grp.slice(0, -1).map(x => { const h = [0, 0, 0, 0, ...varint(x.max)], c = new Uint8Array(h); new DataView(c.buffer).setUint32(0, x.pg); return c; }); up.push({pg: build(cells, 0x05, right.pg), max: right.max}); grp = []; u2 = 12; };
            level.forEach(x => { if (grp.length && u2 + 15 > PAGE - 112) flush(); grp.push(x); u2 += 15; }); if (grp.length) flush(); level = up; }
        return level[0].pg;
    }
    /** layers = [{name, fc}] → un GeoPackage (Uint8Array) : une table par calque (fid, geom, les champs en TEXT / REAL / INTEGER) */
    function toGPKG(layers) {
        const tables = [];
        const tname = (s, used) => { let b = String(s || 'calque').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase().slice(0, 40) || 'calque'; if (/^(gpkg|sqlite|rtree)/.test(b) || /^\d/.test(b)) b = 't_' + b; let n = b, k = 2; while (used.has(n)) n = `${b}_${k++}`; used.add(n); return n; };
        const q = s => `"${String(s).replace(/"/g, '""')}"`, used = new Set(), master = [], now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        const mk = (name, sql, rows) => { tables.push({name, sql, rows}); };
        mk('gpkg_spatial_ref_sys', 'CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL PRIMARY KEY, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT)',
            [[-1, record(['Undefined cartesian SRS', -1, 'NONE', -1, 'undefined', null])], [0, record(['Undefined geographic SRS', 0, 'NONE', 0, 'undefined', null])],
                [4326, record(['WGS 84 geodetic', 4326, 'EPSG', 4326, 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]]', 'longitude/latitude coordinates in decimal degrees on the WGS 84 spheroid'])]].sort((a, b) => a[0] - b[0]));
        const contents = [], geomcols = [], lost = [];
        layers.forEach(L => {
            const feats = (L.fc?.features || []).filter(f => f.geometry); const t = tname(L.name, used);
            const keys = [...new Set(feats.flatMap(f => Object.keys(propsOut(f.properties))))].filter(k => !/^(fid|geom)$/i.test(k)); if (keys.length > 100) lost.push(T('« {n} » : trop de colonnes pour ce format ({m} au plus), laissées de côté : {l}', {n: String(L.name || t), m: 100, l: keys.slice(100, 108).join(', ') + (keys.length > 108 ? ` … (${keys.length - 100})` : '')})); keys.length = Math.min(100, keys.length);
            const typ = k => (feats.every(f => { const v = propsOut(f.properties)[k]; return v == null || (typeof v === 'number' && Number.isInteger(v)); }) ? 'INTEGER' : feats.every(f => { const v = propsOut(f.properties)[k]; return v == null || typeof v === 'number'; }) ? 'REAL' : 'TEXT');
            const types = keys.map(typ), gt = (() => { const s = new Set(feats.map(f => f.geometry.type)); return s.size === 1 ? [...s][0].toUpperCase() : 'GEOMETRY'; })();
            mk(t, `CREATE TABLE ${q(t)} (fid INTEGER PRIMARY KEY NOT NULL, geom ${gt}${keys.map((k, i) => `, ${q(k)} ${types[i]}`).join('')})`,
                feats.map((f, i) => { const p = propsOut(f.properties); return [i + 1, record([null, gpkgGeom(f.geometry), ...keys.map((k, j) => { const v = p[k]; return v == null ? null : types[j] === 'TEXT' ? String(v) : typeof v === 'boolean' ? Number(v) : v; })])]; }));
            const b = feats.length ? boxOf({type: 'GeometryCollection', geometries: feats.map(f => f.geometry)}) : [null, null, null, null];
            contents.push([t, record([t, 'features', t, String(L.name || t).slice(0, 200), now, ...b.map(v => (Number.isFinite(v) ? v : null)), 4326])]);
            geomcols.push(record([t, 'geom', gt, 4326, 0, 0]));
        });
        // (sans PRIMARY KEY ni UNIQUE sur du texte : pas d'index automatique à écrire ; les lecteurs — QGIS, GDAL — n'en ont pas besoin)
        mk('gpkg_contents', 'CREATE TABLE gpkg_contents (table_name TEXT NOT NULL, data_type TEXT NOT NULL, identifier TEXT, description TEXT DEFAULT \'\', last_change DATETIME NOT NULL DEFAULT (strftime(\'%Y-%m-%dT%H:%M:%fZ\',\'now\')), min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER)', contents.map((c, i) => [i + 1, c[1]]));
        mk('gpkg_geometry_columns', 'CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL, z TINYINT NOT NULL, m TINYINT NOT NULL)', geomcols.map((r, i) => [i + 1, r]));
        const db = sqliteDb(tables, {appId: 0x47504b47, userVersion: 10300}); if (lost.length) db.lost = lost; return db; // ce qui n'a pas pu passer (à dire à la personne)
    }
    /** 🗃 un vrai fichier SQLite (sans bibliothèque) : tables = [{name, sql, rows: [[rowid, record(…) | [valeurs]]]} | {name, sql, view: true}]
     *  (rowid croissants ; une vue n'a pas de pages) ; appId / userVersion : l'en-tête (GeoPackage : « GPKG », 10300). Sert aussi aux MBTiles. */
    function sqliteDb(tables, {appId = 0, userVersion = 0} = {}) {
        const pages = new Map(); let next = 1; const alloc = () => next++;
        alloc(); // page 1 : sqlite_master (posée à la fin, elle doit être la n° 1)
        const master = tables.map(t => (t.view ? ['view', t.name, t.name, 0, t.sql] : ['table', t.name, t.name, tablePages((t.rows || []).map(([id, v]) => [id, v instanceof Uint8Array ? v : record(v)]), alloc, pages), t.sql]));
        // page 1 : sqlite_master (doit tenir dans une page : peu de tables)
        const mrows = master.map((m, i) => [i + 1, record(m)]);
        const total = mrows.reduce((s, r) => s + r[1].length + 12, 0); if (total > PAGE - 200) throw new Error(T('Trop de calques pour un GeoPackage (une vingtaine au plus).'));
        const p1 = new Uint8Array(PAGE), d1 = new DataView(p1.buffer); p1[100] = 0x0d; d1.setUint16(103, mrows.length); let top = PAGE;
        mrows.forEach(([rowid, rec], i) => { const c = new Uint8Array([...varint(rec.length), ...varint(rowid), ...rec]); top -= c.length; p1.set(c, top); d1.setUint16(108 + i * 2, top); }); d1.setUint16(105, top);
        p1.set(enc8('SQLite format 3\u0000'), 0); d1.setUint16(16, PAGE); p1[18] = 1; p1[19] = 1; p1[20] = 0; p1[21] = 64; p1[22] = 32; p1[23] = 32;
        d1.setUint32(24, 1); d1.setUint32(28, next - 1); d1.setUint32(40, 1); d1.setUint32(44, 4); d1.setUint32(56, 1); d1.setUint32(60, userVersion); d1.setUint32(68, appId); d1.setUint32(92, 1); d1.setUint32(96, 3045000);
        pages.set(1, p1);
        const out = new Uint8Array((next - 1) * PAGE); for (let k = 1; k < next; k++) out.set(pages.get(k) || new Uint8Array(PAGE), (k - 1) * PAGE);
        return out;
    }

    /* ═════════════ Au dessin : style par règles, visibilité selon le zoom ═════════════ */
    const rulesOf = L => { const r = L?.style?.rules; return (Array.isArray(r) ? r : r && typeof r === 'object' ? Object.values(r) : []).filter(x => x && String(x.when || '').trim()); };
    const safeCompile = src => { try { return compile(src); } catch (_) { return null; } };
    /** 🎨 style par règles (si… alors…) : la première règle vraie donne la couleur, la taille ; « cacher » enlève l'entité (filtre) */
    function rulesStyler(L, feats, ctx) {
        const rules = rulesOf(L).filter(r => !r.hide).map(r => ({...r, c: safeCompile(r.when)})).filter(r => r.c);
        if (!rules.length || L.type !== 'source') return null;
        let base = null; for (const fn of C()?.hooks?.styler || []) { if (fn === rulesStyler) continue; try { base = fn(L, feats, ctx); } catch (_) { base = null; } if (base) break; }
        const pick = f => { for (const r of rules) { try { if (r.c.test(f)) return r; } catch (_) {} } return null; };
        const th = ctx?.spec?.theme || {}, st = L.style || {};
        const res = {...(base || {})};
        res.fill = f => { const r = pick(f); return r?.color || base?.fill?.(f) || null; };
        res.size = f => { const r = pick(f); return num(r?.size, 0) > 0 ? num(r.size, 0) : base?.size?.(f); };
        const kind = feats.some(f => /Polygon/.test(f.geometry?.type || '')) ? 'box' : feats.some(f => /Line/.test(f.geometry?.type || '')) ? 'line' : 'shape';
        const rows = rules.filter(r => r.color).map(r => ({kind, shape: st.shape || 'rond', r: 4, sw: 2, color: r.color, op: .9, label: String(r.label || r.when).slice(0, 50)}));
        res.legend = [...(base?.legend?.length ? base.legend : []), ...(rows.length ? [{kind: 'title', label: L.name || T('Règles')}, ...rows, ...(base?.legend?.length ? [] : [{kind, shape: st.shape || 'rond', r: 4, sw: 2, color: st.fill || st.color || st.stroke || th.acc || '#d7301f', op: .6, label: T('Autres')}])] : [])];
        return res;
    }
    function rulesFilter(fc, L) {
        const hide = rulesOf(L).filter(r => r.hide).map(r => safeCompile(r.when)).filter(Boolean); if (!hide.length) return fc;
        return {...fc, features: fc.features.filter((f, i) => !hide.some(c => { try { return c.test(f, i); } catch (_) { return false; } }))};
    }
    /** 🔍 visibilité selon le zoom : style.minZoom / maxZoom (niveaux « web », 0 à 22) */
    const zoomHidden = (L, spec) => { const z = zoomOf(spec), lo = num(L.style?.minZoom, NaN), hi = num(L.style?.maxZoom, NaN); return (Number.isFinite(lo) && z < lo) || (Number.isFinite(hi) && z > hi); };

    /* ═════════════ Le panneau : règles, zoom, étiquettes, groupe et modèles, grille et projection ═════════════ */
    const models = () => { const m = readPref().modeles; return Array.isArray(m) ? m.filter(x => x && x.key && x.style && typeof x.style === 'object') : []; };
    const STYLE_SKIP = new Set(['text', 'x', 'y', 'tgt', 'href', 'georef', 'bbox', 'calendar']);
    const styleForModel = st => Object.fromEntries(Object.entries(st || {}).filter(([k]) => !STYLE_SKIP.has(k)));
    function saveModel(L, label) { const p = readPref(), key = 'm' + Date.now().toString(36); p.modeles = [...models(), {key, label: String(label || L.name || T('Mon modèle')).slice(0, 60), type: L.type, style: styleForModel(L.style)}].slice(-30); writePref(p); return key; }
    function dropModel(key) { const p = readPref(), old = models(); p.modeles = old.filter(m => m.key !== key); writePref(p); return old; }
    function restoreModels(list) { const p = readPref(); p.modeles = list; writePref(p); }
    const projList = () => { const D = ext.diagramCartes; const base = [['auto', 'Automatique (selon la taille)'], ['equirect', 'Plate (équirectangulaire corrigée)'], ['mercator', 'Mercator (comme les cartes en ligne)']];
        const extra = D?.makeProj ? [['lambert93', 'Lambert-93 (France officielle)'], ['lambert', 'Lambert conique conforme'], ['laea', 'Lambert azimutale équivalente'], ['conic', 'Conique équidistante'], ['tmerc', 'Transverse Mercator (UTM)'], ['cassini', 'Cassini (carte de Cassini, XVIIIe siècle)'], ['bonne', 'Bonne (carte d’État-major, 1820-1866)'], ['albers', 'Albers conique équivalente'], ['stereo', 'Stéréographique'], ['equalearth', 'Equal Earth']] : [];
        return [...base, ...extra]; };
    function panel(c) {
        const {L, spec, sel, sec, esc: e} = c, ro = typeof document !== 'undefined' && (document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
        const dis = ro ? ' disabled' : '';
        let h = '';
        if (sel === '_fond' || sel === '_deco') {
            const G = spec.sig?.grid || {}, pj = spec.view?.projection || 'auto';
            h += sec('sig-grille', '⌗ Grille et projection', `<div class="cl-row"><span class="cl-k">${e(T('Projection'))}</span><select data-sig-k="spec.view.projection"${dis}>${projList().map(([v, l]) => `<option value="${e(v)}"${v === pj ? ' selected' : ''}>${e(T(l))}</option>`).join('')}</select></div>
                <div class="cl-row cl-wrap"><label class="cl-chk"><input type="checkbox" data-sig-k="spec.sig.grid.on"${G.on ? ' checked' : ''}${dis}> ${e(T('Grille de coordonnées (méridiens et parallèles)'))}</label></div>
                ${G.on ? `<div class="cl-row"><span class="cl-k">${e(T('Écart'))}</span><select data-sig-k="spec.sig.grid.step" data-num="1"${dis}>${[[0, 'Automatique'], [1 / 60, '1′'], [1 / 12, '5′'], [1 / 6, '10′'], [.25, '15′'], [.5, '30′'], [1, '1°'], [2, '2°'], [5, '5°'], [10, '10°']].map(([v, l]) => `<option value="${v}"${Math.abs(num(G.step, 0) - v) < 1e-9 ? ' selected' : ''}>${e(T(l))}</option>`).join('')}</select></div>
                <div class="cl-row cl-wrap"><label class="cl-chk"><input type="checkbox" data-sig-k="spec.sig.grid.labels"${G.labels !== false ? ' checked' : ''}${dis}> ${e(T('Écrire les degrés'))}</label><label class="cl-chk"><input type="checkbox" data-sig-k="spec.sig.grid.dash"${G.dash ? ' checked' : ''}${dis}> ${e(T('Pointillés'))}</label></div>` : ''}
                <p class="cl-mini">${e(T('Zoom actuel : {z}', {z: fr(zoomOf(spec), 1)}))}</p>`);
            return h;
        }
        if (!L) return '';
        const S = L.style || {}, z = zoomOf(spec);
        // style par règles
        if (L.type === 'source') {
            const rules = (Array.isArray(S.rules) ? S.rules : S.rules && typeof S.rules === 'object' ? Object.values(S.rules) : []);
            const rows = rules.map((r, i) => { const bad = String(r.when || '').trim() ? checkExpr(r.when) : '';
                return `<div class="sig-rule" data-sig-rule="${i}"><div class="cl-row"><span class="cl-k">${e(T('Si'))}</span><input type="text" data-sig-k="style.rules.${i}.when" value="${e(r.when || '')}" placeholder="${e(T('métier = \'tisserand\' et année < 1800'))}" aria-label="${e(T('Condition'))}"${dis}></div>
                    ${bad ? `<p class="cl-warn">⚠ ${e(bad)}</p>` : ''}
                    <div class="cl-row cl-wrap"><span class="cl-k">${e(T('Alors'))}</span><input type="color" data-sig-k="style.rules.${i}.color" value="${e(/^#[0-9a-f]{6}$/i.test(r.color || '') ? r.color : '#d7301f')}" aria-label="${e(T('Couleur'))}"${dis}>
                    <input type="number" class="cl-year" data-sig-k="style.rules.${i}.size" data-num="1" min="0" max="40" value="${e(r.size ?? '')}" placeholder="${e(T('taille'))}" aria-label="${e(T('Taille'))}"${dis}>
                    <label class="cl-chk"><input type="checkbox" data-sig-k="style.rules.${i}.hide"${r.hide ? ' checked' : ''}${dis}> ${e(T('cacher'))}</label>
                    <button type="button" class="cl-ib" data-sig-cmd="rule-del" data-i="${i}" title="${e(T('Retirer la règle'))}" aria-label="${e(T('Retirer la règle'))}"${dis}>🗑</button></div></div>`; }).join('');
            h += sec('sig-regles', '🎨 Style par règles', `${rows || `<p class="cl-mini">${e(T('Aucune règle : toutes les formes ont le même style.'))}</p>`}
                <div class="cl-row"><button type="button" class="cl-tb" data-sig-cmd="rule-add"${dis}>＋ ${e(T('Ajouter une règle'))}</button></div>
                <p class="cl-mini">${e(T('Si… alors… : la première règle vraie donne la couleur. Exemples : année < 1800 ; famille = \'MAZAUD\' ; nom contient \'moulin\'.'))}</p>`);
            // étiquettes avancées
            h += sec('sig-etiq', '🏷 Étiquettes avancées', `<div class="cl-row"><span class="cl-k">${e(T('Halo'))}</span><input type="color" data-sig-k="style.haloColor" value="${e(/^#[0-9a-f]{6}$/i.test(S.haloColor || '') ? S.haloColor : (spec.theme?.bg || '#ffffff'))}" aria-label="${e(T('Couleur du halo'))}"${dis}>
                <input type="number" class="cl-year" data-sig-k="style.haloWidth" data-num="1" min="0" max="20" step=".5" value="${e(S.haloWidth ?? '')}" placeholder="${e(T('auto'))}" aria-label="${e(T('Épaisseur du halo'))}"${dis}></div>
                <div class="cl-row cl-wrap"><label class="cl-chk"><input type="checkbox" data-sig-k="style.labelAlways"${S.labelAlways ? ' checked' : ''}${dis}> ${e(T('Toujours écrire (même si ça chevauche)'))}</label></div>
                <div class="cl-row"><span class="cl-k">${e(T('Priorité'))}</span><select data-sig-k="style.labelPrio" data-num="1"${dis}>${[[0, 'Normale'], [1, 'Haute'], [2, 'Très haute'], [-1, 'Basse']].map(([v, l]) => `<option value="${v}"${num(S.labelPrio, 0) === v ? ' selected' : ''}>${e(T(l))}</option>`).join('')}</select></div>
                <p class="cl-mini">${e(T('Les noms qui se chevauchent sont cachés (les plus prioritaires d’abord) ; sur une rivière ou une rue, le nom suit la ligne (section « Texte »).'))}</p>`);
        }
        // visibilité selon le zoom
        const hid = zoomHidden(L, spec);
        h += sec('sig-zoom', '🔍 Visibilité selon le zoom', `<div class="cl-row"><span class="cl-k">${e(T('Visible du zoom'))}</span><input type="number" class="cl-year" data-sig-k="style.minZoom" data-num="1" min="0" max="22" step="1" value="${e(S.minZoom ?? '')}" placeholder="0" aria-label="${e(T('Zoom le plus petit'))}"${dis}><span>${e(T('au zoom'))}</span><input type="number" class="cl-year" data-sig-k="style.maxZoom" data-num="1" min="0" max="22" step="1" value="${e(S.maxZoom ?? '')}" placeholder="22" aria-label="${e(T('Zoom le plus grand'))}"${dis}></div>
            <p class="cl-mini">${e(T('Zoom actuel : {z}', {z: fr(z, 1)}))}${hid ? ` · <b>${e(T('caché à ce zoom'))}</b>` : ''} <button type="button" class="cl-link" data-sig-cmd="zoom-here"${dis}>${e(T('Visible seulement à partir d’ici'))}</button></p>`);
        // groupe et modèles
        const groups = [...new Set((spec.layers || []).map(x => x.group).filter(Boolean))], M = models().filter(m => m.type === L.type || (m.type === 'source') === (L.type === 'source'));
        h += sec('sig-groupe', '🗂 Groupe et modèles de style', `<div class="cl-row"><span class="cl-k">${e(T('Groupe'))}</span><input type="text" data-sig-k="group" value="${e(L.group || '')}" list="sig-groups" maxlength="120" placeholder="${e(T('aucun ; ou Fond / Eau'))}" aria-label="${e(T('Groupe du calque'))}"${dis}><datalist id="sig-groups">${groups.map(g => `<option value="${e(g)}">`).join('')}</datalist></div>
            <div class="cl-row"><input type="text" data-sig-model-name maxlength="60" placeholder="${e(T('Nom du modèle'))}" aria-label="${e(T('Nom du modèle'))}"${dis}><button type="button" class="cl-tb" data-sig-cmd="model-save"${dis}>＋ ${e(T('Garder ce style comme modèle'))}</button></div>
            ${M.length ? `<ul class="sig-models">${M.map(m => `<li><span>${e(m.label)}</span><button type="button" class="cl-tb" data-sig-cmd="model-apply" data-key="${e(m.key)}"${dis}>${e(T('Appliquer'))}</button><button type="button" class="cl-ib" data-sig-cmd="model-del" data-key="${e(m.key)}" title="${e(T('Retirer le modèle'))}" aria-label="${e(T('Retirer le modèle'))}"${dis}>🗑</button></li>`).join('')}</ul>` : `<p class="cl-mini">${e(T('Aucun modèle pour l’instant.'))}</p>`}`);
        // vieille carte calée
        if (L.type === 'image') h += sec('sig-calage', '🗺 Vieille carte calée', `${S.georef ? `<p class="cl-mini">${e(T('Calée sur {n} points, écart moyen {m}.', {n: (S.georef.pts || []).length, m: fmtLen((S.georef.rms || 0) / 1000)}))}</p>` : `<p class="cl-mini">${e(T('Pas encore calée : elle couvre tout le cadre.'))}</p>`}
            <div class="cl-row"><button type="button" class="cl-tb" data-sig-cmd="georef"${dis}>🗺 ${e(T(S.georef ? 'Recaler' : 'Caler sur la carte'))}</button></div>`);
        return h;
    }

    /* ═════════════ Enregistrements auprès du moteur ═════════════ */
    function install() {
        const CL = C(); if (!CL?.addHook || install.done) return !!install.done; install.done = true;
        CL.hooks.styler.unshift(rulesStyler); // en tête : les règles passent avant (et appellent les autres pour le reste)
        CL.addHook('filter', rulesFilter); CL.addHook('hide', zoomHidden); CL.addHook('overlay', graticule); CL.addHook('panel', panel);
        return true;
    }
    if (!install() && typeof document !== 'undefined') document.addEventListener('lcnda:carte-libre-ready', install, {once: true});
    if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => install());

    const api = {tokenize, parse, compile, checkExpr, fieldOf, kmBetween, lineKm, ringKm2, geomAreaKm2, geomLengthKm, fmtLen, fmtArea, inGeom, boxOf, centreOf, pointsInZones, nearest, convexHull, hullsAndCentres, voronoi,
        clipHalf, clipByConvex, clipRect, segInRect, affineFit, applyAffine, georefBox, parseASC, parseGeoTIFF, gridGeoref, downsample, gridRange, hillshade, contours, niceStep, toLL, zoomOf, dms, graticule,
        toGeoJSON, toKML, toGPX, toCSV, toWKT, toGPKG, sqliteDb, rulesStyler, rulesFilter, zoomHidden, rulesOf, models, saveModel, dropModel, restoreModels, styleForModel, projList, install, EX, local};
    ext.carteLibreSig = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
