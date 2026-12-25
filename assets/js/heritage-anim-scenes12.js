/* LCNDA — 🎞 Douze scènes du Studio d'animation (maquette approuvée : docs/design/animations-douze.html) :
 *   🪭 a12fan     — L'éventail qui s'ouvre : de « moi » vers les ancêtres, une génération à la fois ; compteur 2, 4, 8… ; implexe marqué ou fusionné ;
 *   🕯 a12lives   — Les vies côte à côte : la frise avance année par année, chaque vie s'allume à la naissance et s'éteint au décès ; « n vivants » ;
 *   🔢 a12dots    — Les points qui se rangent : un point par personne, rangés tour à tour par siècle, métier, lieu… (regroupements réglables, enchaînés) ;
 *   🌊 a12flow    — Le flux qui coule : des particules dans un sankey (lieu de naissance → métier → lieu de décès ; étapes réglables) ;
 *   🔤 a12name    — Le nom qui change : les lettres glissent d'une orthographe à l'autre, avec l'année et la sorte d'acte ;
 *   📅 a12cal     — L'année des anniversaires : naissances, mariages, décès s'allument jour après jour ;
 *   📜 a12act     — L'acte qui se lit : la caméra suit l'acte ligne par ligne (cadres des zones / HTR, sinon lignes égales réglables), la transcription s'écrit ;
 *   ✉️ a12letter  — La lettre qui s'écrit : la lettre scannée apparaît ligne après ligne, sous la plume ;
 *   🔍 a12zoom    — Du monde au village : un seul zoom (monde → France → département → village → maison → photo), fonds livrés avec l'app ;
 *   🧶 a12couple  — Deux familles se rejoignent : deux arbres se dessinent, puis le fil du mariage les relie ;
 *   🧮 a12count   — Les chiffres qui montent : des compteurs qui défilent jusqu'à leur valeur, une grille d'icônes qui se remplit ;
 *   📰 a12ticker  — Le bandeau d'histoire : une vie avance pendant qu'un bandeau fait défiler les grands événements de l'époque.
 * Contrat (heritage-anim-render.js, ext.animSceneTypes) : prepare() relit les données d'après la RECETTE de la scène (jamais des données figées :
 * à chaque ouverture du Studio et par « ↻ Refaire avec les données », tous les réglages et les points ◆ gardés), draw() pose le fond, over() dessine
 * chaque élément par fx() (✎ police, taille, graisse, italique, couleur, place, alignement, forme, trait, coins, opacité ; ◆ lueur, ombre, mouvement) ;
 * tout dépend seulement de l'instant p : l'aperçu et l'export (MP4, WebM, GIF, Montage vidéo) sont identiques.
 * Données : api.php?action=as12_data / as12_ver (lib/anim_scenes12.php) — jamais un vivant ni une fiche confidentielle. Rien ne part sur Internet.
 * API : LCNDA_EXT.animScenes12 ; essai : tests/test-anim-scenes12.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (k, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const A = () => root.LCNDA_APP;
    const RN = () => ext.animRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const lerp = (a, b, k) => a + (b - a) * k;
    const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
    const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
    const colOr = (v, d) => (isHex(v) ? v : d);
    const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const fmtN = n => { try { return Math.round(Number(n)).toLocaleString(root.document?.documentElement?.lang || 'fr'); } catch (_) { return String(Math.round(n)); } };
    const kiosk = () => !!root.document?.body?.classList?.contains('is-kiosk');
    const PI = Math.PI;

    /* ═════ les trois allures (mode simple : une ligne ✓ · ✗ chacune) ═════ */
    const LOOKS = {
        dark: {label: 'Sombre lumineux', pro: '✓ ça brille, très lisible en vidéo · ✗ moins bien à l’impression', bg: '#10131a', panel: '#1c2230', ink: '#ffffff', mute: '#9aa3b2', accent: '#f0a830', line: '#3a4560', paper: '#e8dcc0', glow: .6,
            pal: ['#f0a830', '#78a6d8', '#6dd07a', '#e86a8a', '#c9a0f0', '#4fd1c5', '#e8e2d6', '#d4a800']},
        light: {label: 'Clair sobre', pro: '✓ se lit sur un écran clair et à l’impression · ✗ la lueur se voit moins', bg: '#f4f4f2', panel: '#ffffff', ink: '#141414', mute: '#555555', accent: '#2f6fed', line: '#c8c8c8', paper: '#ffffff', glow: 0,
            pal: ['#2f6fed', '#c0392b', '#2a8a3a', '#c27c0e', '#7d4b8a', '#0e7c86', '#555555', '#b5523b']},
        old: {label: 'Ancien', pro: '✓ l’allure d’un vieux document · ✗ des couleurs moins vives', bg: '#efe3c6', panel: '#e2d0a4', ink: '#3b2a14', mute: '#6b5532', accent: '#8b3a1a', line: '#b59a6a', paper: '#f3e8cc', glow: 0, serif: true,
            pal: ['#8b3a1a', '#4a6b3a', '#2f4f7a', '#a0782a', '#6b4a7a', '#3a6b6b', '#7a5c3a', '#a04a4a']},
    };
    const lookOf = s => LOOKS[s.look] || LOOKS.dark;
    const C = (s, k) => colOr(s[k], lookOf(s)[k]); // une couleur de la scène (réglée, sinon celle de l'allure)
    function applyLook(s, k) {
        const L = LOOKS[k] || LOOKS.dark; s.look = k;
        ['bg', 'panel', 'ink', 'mute', 'accent', 'line', 'paper'].forEach(x => { s[x] = L[x]; });
        s.glow = L.glow; s.colors = {}; if (L.serif && !s.fontKey) s.fontKey = 'serif'; else if (!L.serif && s.fontKey === 'serif') s.fontKey = '';
        return s;
    }

    /* ═════ ✎ les éléments réglables (scene.els, même contrat que le Studio) ═════ */
    const TXT = ['hide', 'text', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'], LOOKT = ['hide', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'], LABT = ['hide', 'size', 'color', 'font', 'weight', 'op'];
    const MARK = ['hide', 'size', 'color', 'stroke', 'op'], LINE = ['hide', 'size', 'color', 'op'], BOX = ['hide', 'size', 'color', 'stroke', 'op'], BOXM = ['hide', 'size', 'color', 'stroke', 'pos', 'move', 'op'];
    const O = {
        shape: {p: 'shape', label: 'Forme', list: [['', 'Comme au départ'], ['rond', 'Rond'], ['carre', 'Carré'], ['losange', 'Losange'], ['etoile', 'Étoile'], ['icone', 'Icône']]},
        dash: {p: 'dash', label: 'Trait', list: [['', 'Comme au départ'], ['plein', 'Plein'], ['pointille', 'Pointillé'], ['tirets', 'Tirets']]},
        corner: {p: 'corner', label: 'Coins', list: [['', 'Comme au départ'], ['carre', 'Carrés'], ['rond', 'Arrondis']]},
        italic: {p: 'italic', label: 'Italique', list: [['', 'Comme au départ'], ['1', 'Italique'], ['0', 'Droit']]},
        align: {p: 'align', label: 'Alignement', list: [['', 'Comme au départ'], ['left', 'À gauche'], ['center', 'Centré'], ['right', 'À droite']]},
    };
    const E = (key, icon, label, props, opts = [], extra = {}) => ({key, icon, label, props, opts, ...extra});
    const EL = {
        title: E('title', '🔤', 'Le titre', TXT, [O.italic, O.align], {field: 'title', hideField: 'showTitle'}),
        subtitle: E('subtitle', '🔡', 'Le sous-titre', TXT, [O.italic, O.align], {field: 'subtitle'}),
        frame: E('frame', '🖼', 'Le cadre autour de l’image', ['hide', 'size', 'color', 'op'], [O.dash, O.corner], {hideField: 'frame'}),
        count: E('count', '🔢', 'Le compteur', LOOKT, [O.italic, O.align]),
        year: E('year', '📅', 'L’année', LOOKT, [O.italic, O.align]),
        legend: E('legend', '🎨', 'La légende', LOOKT, [O.italic, O.shape]),
        labels: E('labels', '🏷', 'Les étiquettes', LABT, [O.italic]),
        dots: E('dots', '⚫', 'Les points', MARK, [O.shape]),
        lines: E('lines', '〰', 'Les traits', LINE, [O.dash]),
        cells: E('cells', '▦', 'Les cases', BOX, [O.corner, O.dash]),
    };
    const elc = (s, k) => { const e = s?.els?.[k]; return e && typeof e === 'object' ? e : {}; };
    const elSize = c => clamp(Number(c.size) || 1, .2, 6), elOp = c => (c.op === undefined || c.op === null || c.op === '' || !Number.isFinite(Number(c.op)) ? 1 : clamp(Number(c.op), 0, 1));
    const elWeight = (c, w) => ([300, 400, 500, 600, 700, 800, 900].includes(Number(c.weight)) ? Number(c.weight) : w);
    const ital = (c, d = false) => (c.italic === '1' ? true : c.italic === '0' ? false : d);
    const SERIF = 'Georgia, "Times New Roman", serif';
    const fontOf = (s, c, base) => { const F = RN()?.FONT; return (c.font && F?.[c.font]) || (s.fontKey && F?.[s.fontKey]) || base || (lookOf(s).serif ? SERIF : 'Inter, system-ui, sans-serif'); };
    const POS9 = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
    const placeBox = (pos, w, h, W, H, m) => [pos[1] === 'l' ? m : pos[1] === 'c' ? (W - w) / 2 : W - m - w, pos[0] === 't' ? m : pos[0] === 'm' ? (H - h) / 2 : H - m - h];
    /** la place d'un cadre (w × h) posé en (x, y) en haut à gauche : ✎ place (9 cases) et décalage */
    function placed(c, x, y, w, h, W, H) {
        if (POS9.includes(c.pos)) [x, y] = placeBox(c.pos, w, h, W, H, W * .03);
        return [x + clamp(Number(c.dx) || 0, -1, 1) * W, y + clamp(Number(c.dy) || 0, -1, 1) * H];
    }
    const linesOf = t => String(t ?? '').split(/\n|\s*\/\/\s*/).map(x => x.trim()).filter(Boolean);
    /** un texte (une ou plusieurs lignes), sa place de départ (x, y en haut, align) ; ✎ taille, couleur, police, graisse, italique, alignement, place → son cadre */
    function textBox(g, s, key, lines, {x, y, size, weight = 700, color, align = 'left', italic = false, font, W, H, maxW = 0, free = false}) {
        const c = elc(s, key); if (c.hide) return null;
        const sz = Math.max(4, size * elSize(c)), f = fontOf(s, c, font), wt = elWeight(c, weight), it = ital(c, italic) ? 'italic ' : '';
        const L = (Array.isArray(lines) ? lines : [lines]).map(t => String(t ?? '')).filter(t => t !== '');
        if (!L.length) return null;
        g.font = `${it}${wt} ${sz}px ${f}`;
        const ws = L.map(t => Math.min(maxW || Infinity, g.measureText(t).width)), tw = Math.max(...ws), lh = sz * 1.2, bh = lh * L.length;
        const al = ['left', 'center', 'right'].includes(c.align) ? c.align : align;
        if (!free && c.align && !POS9.includes(c.pos)) x = al === 'left' ? W * .03 : al === 'center' ? W / 2 : W * .97; // ✎ alignement : à gauche, au milieu, à droite de l'image
        let bx = al === 'right' ? x - tw : al === 'center' ? x - tw / 2 : x, by = y;
        [bx, by] = placed(c, bx, by, tw, bh, W, H);
        const a0 = g.globalAlpha; g.globalAlpha = a0 * elOp(c); g.fillStyle = colOr(c.color, color); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        L.forEach((t, i) => { const lx = al === 'right' ? bx + tw - ws[i] : al === 'center' ? bx + (tw - ws[i]) / 2 : bx; g.fillText(t, lx, by + sz * .95 + i * lh, maxW || undefined); });
        g.globalAlpha = a0;
        return {x: bx, y: by, w: tw, h: bh};
    }
    /** un petit texte dans le dessin (étiquettes) : sans place à soi, mais police, taille, couleur, graisse, italique de l'élément */
    function label(g, s, c, t, x, y, {size, weight = 500, color, align = 'left', base = 'alphabetic', italic = false, font, max = 0}) {
        g.font = `${ital(c, italic) ? 'italic ' : ''}${elWeight(c, weight)} ${Math.max(4, size * elSize(c))}px ${fontOf(s, c, font)}`;
        g.fillStyle = colOr(c.color, color); g.textAlign = align; g.textBaseline = base; g.fillText(String(t), x, y, max || undefined); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
    /** une marque (point) : rond, carré, losange, étoile, icône */
    function mark(g, shape, x, y, r, fill, stroke = '', icon = '●') {
        g.beginPath();
        if (shape === 'carre') g.rect(x - r, y - r, r * 2, r * 2);
        else if (shape === 'losange') { g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.2, y); g.lineTo(x, y + r * 1.2); g.lineTo(x - r * 1.2, y); g.closePath(); }
        else if (shape === 'etoile') { for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * .5 : r * 1.25; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); }
        else if (shape === 'icone') { g.font = `${Math.max(4, r * 2.2)}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(icon || '●', x, y + r * .1); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; return; }
        else g.arc(x, y, r, 0, PI * 2);
        g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(.5, r * .25); g.stroke(); }
    }
    const dashOf = (c, def, lw) => { const d = c.dash || def || 'plein'; return d === 'pointille' ? [lw * 1.2, lw * 2.2] : d === 'tirets' ? [lw * 5, lw * 3] : []; };
    function rrect(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); if (!r) { g.rect(x, y, w, h); return; } g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    const corner = (c, def, H) => ((c.corner || def || 'carre') === 'rond' ? H * .012 : 0);
    const withAlpha = (g, a, fn) => { const a0 = g.globalAlpha; g.globalAlpha = a0 * a; try { return fn(); } finally { g.globalAlpha = a0; } };
    /** la caméra (points ◆ du Studio) sur une partie du dessin */
    function camOn(g, s, p, W, H) {
        const R = RN(); if (!R?.camAt) return 1;
        const c = R.camAt(s.cam || {mode: 'fit'}, p); if (!c || (!(c.z > 1.0001) && Math.abs(c.x - .5) < 1e-6 && Math.abs(c.y - .5) < 1e-6)) return 1;
        const [rx, ry, w] = R.camRect(c, W, H), z = W / w; g.scale(z, z); g.translate(-rx, -ry); return z;
    }
    function camXY(s, p, W, H, [x, y]) { const R = RN(); if (!R?.camAt) return [x, y]; const c = R.camAt(s.cam || {mode: 'fit'}, p); if (!c) return [x, y]; const [rx, ry, w] = R.camRect(c, W, H), z = W / w; return [(x - rx) * z, (y - ry) * z]; }
    /** un élément du dessin sous la caméra : son cadre ramené à l'image */
    function inCam(gx, s, p, W, H, fn) {
        gx.save(); let b; try { const z = camOn(gx, s, p, W, H); b = fn(z); } finally { gx.restore(); }
        if (b && b.w > 0) { const [x0, y0] = camXY(s, p, W, H, [b.x, b.y]), [x1, y1] = camXY(s, p, W, H, [b.x + b.w, b.y + b.h]); return {x: x0, y: y0, w: x1 - x0, h: y1 - y0}; }
        return b;
    }
    const bboxOf = pts => { if (!pts.length) return null; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; pts.forEach(([x, y, r = 0]) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); }); return {x: x0, y: y0, w: x1 - x0, h: y1 - y0}; };
    const easeP = (s, p) => { const f = RN()?.easing?.[s.ease]; return f ? clamp(f(clamp(p, 0, 1)), 0, 1) : clamp(p, 0, 1); };
    /** les réglages qui bougent : la valeur des points ◆ à l'instant, sinon celle de la scène */
    function pv(s, key, p, local, def) {
        const R = RN(), P = R?.sceneParamsOf?.(s)?.find(x => x.key === key);
        if (P) { const v = R.paramValue(P, s.params?.[key], p, local); if (Number.isFinite(v)) return v; }
        const v0 = num(s[key]); return Number.isFinite(v0) ? v0 : def;
    }
    const capList = (list, cap) => { const n = list.length; if (n <= cap) return list; const out = []; for (let i = 0; i < cap; i++) out.push(list[Math.floor(i * n / cap)]); return out; };
    const glowOn = (g, s, col, r) => { const k = clamp(num(s.glow), 0, 1); if (k > .01) { g.shadowColor = col; g.shadowBlur = r * (1 + k * 3); } };
    const glowOff = g => { g.shadowBlur = 0; g.shadowColor = 'transparent'; };
    /** la palette d'une scène : couleur de la clé k (réglée dans 🎨 Couleurs, sinon celle de la liste, sinon celle de l'allure) */
    function palette(s, keys, given = {}) { const P = lookOf(s).pal; const idx = new Map(keys.map((k, i) => [k, i])); return k => colOr(s.colors?.[k], colOr(given[k], P[(idx.get(k) ?? 0) % P.length])); }

    /* ═════ les recettes (ce que la scène garde : jamais les données elles-mêmes) ═════ */
    const RECIPE = {a12fan: ['root', 'gens'], a12lives: ['pop', 'root', 'surname'], a12dots: ['pop', 'root', 'surname'], a12flow: ['pop', 'root', 'surname'], a12name: ['surname', 'root'], a12cal: ['pop', 'root', 'surname'],
        a12act: ['actId'], a12letter: ['mediaId', 'actId'], a12zoom: ['placeId', 'root'], a12couple: ['family', 'root', 'gens'], a12count: ['pop', 'root', 'surname'], a12ticker: ['person', 'root']};
    const WHAT = {a12fan: 'fan', a12lives: 'lives', a12dots: 'people', a12flow: 'people', a12name: 'names', a12cal: 'calendar', a12act: 'act', a12letter: 'letter', a12zoom: 'place', a12couple: 'couple', a12count: 'stats', a12ticker: 'life'};
    const QKEY = {actId: 'id', mediaId: 'media', placeId: 'id', person: 'id'};
    const recipeOf = s => { const r = {type: s.type, src: s.src || 'family'}; (RECIPE[s.type] || []).forEach(k => { if (s[k] !== undefined && s[k] !== '' && s[k] !== null && s[k] !== 0) r[k] = s[k]; }); return r; };
    const dataCache = new Map(), imgCache = new Map();
    function refresh() { dataCache.clear(); RN()?.clearCache?.(false); }
    function dataOf(s) {
        const r = recipeOf(s), key = JSON.stringify(r);
        if (!dataCache.has(key)) {
            const pr = (async () => {
                if (r.src === 'sample' || !A()?.api) return {...sampleData(s.type), sample: true, at: Date.now()};
                const q = {what: WHAT[s.type]}; Object.entries(r).forEach(([k, v]) => { if (k !== 'type' && k !== 'src') q[QKEY[k] || k] = String(v).slice(0, 80); });
                if (s.type === 'a12act' && !(Number(s.actId) > 0)) return {need: T('Choisis un acte transcrit (avec son image).'), lines: [], at: Date.now()};
                if (s.type === 'a12letter' && !(Number(s.mediaId) > 0) && !(Number(s.actId) > 0)) return {need: T('Choisis l’image de la lettre.'), at: Date.now()};
                if (s.type === 'a12letter' && Number(s.actId) > 0 && Number(s.mediaId) > 0) q.act = String(s.actId);
                const d = await A().api('as12_data', q); if (d?.error) throw new Error(d.error);
                return {...d, at: Date.now()};
            })().catch(e => ({error: e.message || String(e), at: Date.now()}));
            dataCache.set(key, pr); if (dataCache.size > 40) dataCache.delete(dataCache.keys().next().value);
        }
        return dataCache.get(key);
    }
    function loadImg(m) {
        const src = m?.filename ? `media/${encodeURIComponent(m.filename)}` : ''; if (!src || typeof Image === 'undefined') return Promise.resolve(null);
        if (!imgCache.has(src)) { imgCache.set(src, new Promise(res => { const im = new Image(); let done = false; const end = v => { if (!done) { done = true; res(v); } }; im.onload = () => end(im); im.onerror = () => end(null); im.src = src; setTimeout(() => end(null), 15000); })); if (imgCache.size > 20) imgCache.delete(imgCache.keys().next().value); }
        return imgCache.get(src);
    }

    /* ═════ les exemples (familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE) ═════ */
    const SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], FN = {m: ['Jean', 'Pierre', 'Antoine', 'François', 'Léonard', 'Martial'], f: ['Marie', 'Anne', 'Jeanne', 'Catherine', 'Louise', 'Marguerite']};
    const rnd0 = seed => { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
    function sampleData(type) {
        const rnd = rnd0(7 + type.length * 13), pick = L => L[Math.floor(rnd() * L.length)];
        const person = i => { const g = i % 2 ? 'f' : 'm'; return [`${pick(FN[g])} ${SUR[i % 4]}`, g]; };
        if (type === 'a12fan') {
            const cells = [[1, '', '', 0, 1, 'm']]; let k = 1;
            for (let s = 2; s < 128; s++) { if (s > 15 && rnd() < .35) continue; const g = s % 2 ? 'f' : 'm', y = Math.round(1990 - Math.floor(Math.log2(s)) * 28 - rnd() * 8); cells.push([s, `${pick(FN[g])} ${SUR[(s >> 1) % 4]}`, `${y}–${y + 40 + Math.floor(rnd() * 35)}`, s === 41 ? 18 : s === 37 ? 20 : k++, 0, g]); }
            return {cells, gens: 6, known: cells.length - 1, rootShown: false};
        }
        if (type === 'a12lives') return {rows: [...Array(26)].map((_, i) => { const b = Math.round(1700 + rnd() * 180), [n, g] = person(i); return [n, b, b + 20 + Math.round(rnd() * 70), g, SUR[i % 4]]; }).sort((a, b) => a[1] - b[1]), total: 26};
        if (type === 'a12dots' || type === 'a12flow') {
            const sec = ['agri', 'arti', 'comm', 'serv'], rows = [...Array(90)].map((_, i) => [17 + Math.floor(rnd() * 3), sec[Math.floor(rnd() * rnd() * 4)], 1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * rnd() * 4), i % 2 ? 'f' : 'm', SUR[Math.floor(rnd() * 4)]]);
            return {rows, places: {1: ['Tulle', '19', 'Corrèze'], 2: ['Ussel', '19', 'Corrèze'], 3: ['Limoges', '87', 'Haute-Vienne'], 4: ['Paris', '75', 'Paris']}, sectors: [['agri', 'Agriculture et forêt', '#4d8a2f'], ['arti', 'Artisanat', '#c2611a'], ['comm', 'Commerce', '#c99a06'], ['serv', 'Services, domestiques', '#9b5fc0'], ['inconnu', 'Métier inconnu', '#7a726a']], total: 90};
        }
        if (type === 'a12name') return {surname: 'MAZAUD', forms: [['MAZAUD', 1702, 'baptême'], ['MAZEAU', 1760, 'mariage'], ['MAZAUT', 1803, 'recensement'], ['MAZAUD', 1850, 'décès']]};
        if (type === 'a12cal') return {rows: [...Array(70)].map(() => { const d = Math.floor(rnd() * 365), m = Math.min(11, Math.floor(d / 30.5)); return [m + 1, 1 + Math.floor(d % 30.5) % 28, 'bmd'[Math.floor(rnd() * 3)], 1750 + Math.floor(rnd() * 150)]; })};
        if (type === 'a12act') return {title: T('Baptême de Jean MAZAUD'), kind: 'bapteme', date: '1780', media: null, lines: ['L’an mil sept cent quatre vingt', 'le douze mars a été baptisé', 'Jean fils de Pierre MAZAUD', 'laboureur et d’Anne DURAND', 'son épouse, parrain Jean', 'LACOMBE, marraine Marie', 'VALOMBRE, qui ont signé'].map(t => ({t, b: null})), boxed: 0};
        if (type === 'a12letter') return {media: null, lines: 9, text: []};
        if (type === 'a12zoom') return {place: {name: 'Tulle', dep: '19', lat: 45.267, lon: 1.77, county: 'Corrèze', insee: '19272', country: 'France'}, photo: null};
        if (type === 'a12couple') { const tree = (sur, k) => [[1, `${pick(FN.m)} ${sur}`, '1820–1880', 0], [2, `${pick(FN.m)} ${sur}`, '1790–1850', 0], [3, `${pick(FN.f)} ${SUR[(k + 2) % 4]}`, '1795–1860', 0], [4, `${pick(FN.m)} ${sur}`, '1760–1820', 0], [5, `${pick(FN.f)} ${SUR[(k + 3) % 4]}`, '1765–1830', 0], [6, `${pick(FN.m)} ${SUR[(k + 2) % 4]}`, '1762–1825', 0], [7, `${pick(FN.f)} ${SUR[(k + 1) % 4]}`, '1770–1840', 0]];
            const a = tree('MAZAUD', 0), b = tree('LACOMBE', 1); b[0][1] = 'Marie LACOMBE'; return {a, b, gens: 2, year: 1846, place: 'Tulle', kids: 5, surnames: ['MAZAUD', 'LACOMBE']}; }
        if (type === 'a12count') return {stats: {people: 1284, surnames: 212, places: 148, events: 3920, acts: 86, media: 402, oldest: 1612, gens: 11, men: 652, women: 632, couples: 410}};
        if (type === 'a12ticker') return {person: {name: 'Jean MAZAUD', b: 1790, d: 1858}, events: [[1790, 'naissance', 'Tulle'], [1815, 'mariage', ''], [1817, 'naissance d’un enfant', ''], [1832, 'résidence', 'Limoges'], [1858, 'décès', 'Limoges']],
            history: [[1789, 1799, 'régime', 'La Révolution française'], [1804, 1814, 'régime', 'Premier Empire'], [1812, 1812, 'guerre', 'Campagne de Russie'], [1816, 1817, 'hiver', 'Année sans été'], [1830, 1830, 'régime', 'Révolution de Juillet'], [1832, 1832, 'épidémie', 'Choléra de 1832'], [1846, 1847, 'famine', 'Crise des subsistances'], [1848, 1848, 'régime', 'Révolution de 1848'], [1854, 1855, 'épidémie', 'Choléra de 1854']],
            cats: [['guerre', '⚔️', 'Guerres et batailles', '#555555'], ['épidémie', '🦠', 'Épidémies', '#b5523b'], ['famine', '🌾', 'Famines et disettes', '#b8860b'], ['hiver', '❄️', 'Climat, hivers, catastrophes', '#3d7fb8'], ['régime', '🏛️', 'Rois, empires et républiques', '#1f4e8c']]};
        if (type === 'a12count') return {stats: {}};
        return {};
    }

    /* ═════ les parties communes : fond, cadre, titre, message ═════ */
    function drawBg(g, s, st, W, H) { g.fillStyle = C(s, 'bg'); g.fillRect(-W, -H, W * 3, H * 3); }
    function emptyMsg(g, s, st, W, H, font, fallback) {
        const msg = st.err || st.need || fallback; if (!msg) return false;
        g.fillStyle = C(s, 'mute'); g.font = `600 ${Math.round(H * .03)}px ${fontOf(s, {}, font)}`; g.textAlign = 'center'; g.fillText(msg, W / 2, H / 2, W * .9); g.textAlign = 'left'; return true;
    }
    async function overCommon({g, s, st, W, H, font, fx}, {titleY = .035, titleAlign = 'left', titleSize = .045} = {}) {
        if (s.frame === true) await fx('frame', async gx => { const c = elc(s, 'frame'), lw = Math.max(1, H * .006 * elSize(c)), m = lw / 2 + H * .012; withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, C(s, 'ink')); gx.lineWidth = lw; gx.setLineDash(dashOf(c, 'plein', lw)); rrect(gx, m, m, W - 2 * m, H - 2 * m, corner(c, 'carre', H) * 2); gx.stroke(); gx.setLineDash([]); }); return {x: 0, y: 0, w: W, h: H}; });
        let below = H * titleY;
        if (s.title && s.showTitle !== false) { const b = await fx('title', async gx => textBox(gx, s, 'title', linesOf(s.title), {x: titleAlign === 'center' ? W / 2 : W * .03, y: H * titleY, size: H * titleSize, weight: 800, color: C(s, 'ink'), align: titleAlign, italic: !!lookOf(s).serif, font, W, H})); if (b) below = b.y + b.h + H * .01; }
        if (s.subtitle) { const b = await fx('subtitle', async gx => textBox(gx, s, 'subtitle', linesOf(s.subtitle), {x: titleAlign === 'center' ? W / 2 : W * .03, y: below, size: H * .026, weight: 500, color: C(s, 'mute'), align: titleAlign, font, W, H})); if (b) below = b.y + b.h + H * .01; }
        return below;
    }

    /* ═════════════════ 🪭 L'éventail qui s'ouvre ═════════════════ */
    const genOf = sosa => Math.floor(Math.log2(sosa));
    async function prepFan(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.d = d;
        const cells = (d.cells || []).map(([sosa, n, y, k, h, g]) => ({sosa: Number(sosa), n: String(n || ''), y: String(y || ''), k: Number(k), h: !!h, g: g === 'f' ? 'f' : 'm'})).filter(c => c.sosa >= 1);
        const first = new Map(), dup = new Map(); cells.forEach(c => { if (!first.has(c.k)) first.set(c.k, c.sosa); else dup.set(c.sosa, first.get(c.k)); });
        st.cells = cells; st.dup = dup; st.G = clamp(Math.round(num(s.gens) || d.gens || 6), 1, 9);
        st.found = g => cells.filter(c => genOf(c.sosa) === g).length;
        const by = s.colorBy || 'side';
        st.keys = by === 'gen' ? [...Array(st.G)].map((_, i) => 'g' + (i + 1)) : by === 'sex' ? ['m', 'f'] : ['pat', 'mat']; st.keys.push('implex');
        const pal = palette(s, st.keys, {implex: '#e05252'});
        st.colOf = pal; st.keyLabel = k => (k === 'implex' ? T('Implexe : le même ancêtre revient') : k === 'pat' ? T('Côté du père') : k === 'mat' ? T('Côté de la mère') : k === 'm' ? T('Hommes') : k === 'f' ? T('Femmes') : T('Génération {n}', {n: k.slice(1)}));
        st.cellKey = c => { const gn = genOf(c.sosa); if (by === 'gen') return 'g' + gn; if (by === 'sex') return c.g; return (c.sosa >> Math.max(0, gn - 1)) === 2 ? 'pat' : 'mat'; };
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : T('{n} ancêtres retrouvés sur {g} générations.', {n: fmtN(d.known || 0), g: String(st.G)}));
    }
    function fanGeo(s, W, H) {
        const span = clamp(num(s.fanAngle) || 180, 90, 360) * PI / 180, full = span >= 2 * PI - 1e-6;
        const cx = W / 2, cy = full ? H * .54 : H * .9, R = Math.min(full ? H * .42 : H * .78, W * .46) * clamp(num(s.fanSize) || 1, .3, 2);
        return {cx, cy, R, a0: -PI / 2 - span / 2, span};
    }
    async function overFan(ctx) {
        const {g, s, st, p, W, H, font, fx, local} = ctx; const ink = C(s, 'ink'), mute = C(s, 'mute');
        if (!st.cells?.length) { emptyMsg(g, s, st, W, H, font, T('Aucun ancêtre trouvé.')); await overCommon(ctx); return; }
        const G = st.G, ep = easeP(s, p), stepP = clamp(ep / .88, 0, 1) * G; // une génération après l'autre
        const geo = fanGeo(s, W, H), R0 = geo.R * clamp(num(s.coreSize) || .16, .06, .4), ring = (geo.R - R0) / G;
        const showAt = gn => clamp(stepP - (gn - 1), 0, 1);
        const implex = s.implex || 'mark', cc = elc(s, 'cells'), lc = elc(s, 'labels');
        const arcOf = c => { const gn = genOf(c.sosa), n = 2 ** gn, k = c.sosa - n; return {gn, r0: R0 + (gn - 1) * ring, r1: R0 + gn * ring, a: geo.a0 + k / n * geo.span, b: geo.a0 + (k + 1) / n * geo.span}; };
        // les cases (une par ancêtre ; les cases vides : un contour)
        await fx('cells', async gx => inCam(gx, s, p, W, H, () => {
            const lw = Math.max(.5, H / 700) * elSize(cc), str = colOr(cc.stroke, C(s, 'bg'));
            if (s.empty !== false) for (let gn = 1; gn <= G; gn++) { const u = showAt(gn); if (u <= 0) continue; const n = 2 ** gn; for (let k = 0; k < n; k++) { const a = geo.a0 + k / n * geo.span, b = a + geo.span / n, r0 = R0 + (gn - 1) * ring, r1 = r0 + ring * (.4 + .6 * sm(u)); gx.beginPath(); gx.arc(geo.cx, geo.cy, r1, a, b); gx.arc(geo.cx, geo.cy, r0, b, a, true); gx.closePath(); gx.strokeStyle = C(s, 'line'); gx.globalAlpha = .5 * sm(u) * elOp(cc); gx.lineWidth = lw; gx.setLineDash(dashOf(cc, 'pointille', lw)); gx.stroke(); } }
            gx.setLineDash([]); gx.globalAlpha = 1;
            st.cells.forEach(c => {
                if (c.sosa === 1) return; const A0 = arcOf(c); if (A0.gn > G) return; const u = showAt(A0.gn); if (u <= 0) return;
                const isDup = st.dup.has(c.sosa), r1 = A0.r0 + ring * (.4 + .6 * sm(u));
                let col = colOr(cc.color, st.colOf(st.cellKey(c)));
                if (isDup && implex === 'mark') col = st.colOf('implex');
                if (isDup && implex === 'merge') { const f = st.cells.find(x => x.sosa === st.dup.get(c.sosa)); if (f) col = colOr(cc.color, st.colOf(st.cellKey(f))); }
                gx.beginPath(); gx.arc(geo.cx, geo.cy, r1, A0.a, A0.b); gx.arc(geo.cx, geo.cy, A0.r0, A0.b, A0.a, true); gx.closePath();
                gx.globalAlpha = elOp(cc) * sm(u) * (c.h ? .45 : A0.gn % 2 ? .95 : .78); gx.fillStyle = col; if (A0.gn === Math.ceil(stepP) && u < 1) glowOn(gx, s, col, H * .01); gx.fill(); glowOff(gx);
                gx.globalAlpha = sm(u); gx.strokeStyle = str; gx.lineWidth = lw; gx.setLineDash(dashOf(cc, 'plein', lw)); gx.stroke(); gx.setLineDash([]);
            });
            // fusion : un fil d'une case à l'autre quand le même ancêtre revient
            if (implex === 'merge') st.dup.forEach((f0, sosa) => { const a = st.cells.find(x => x.sosa === sosa), b = st.cells.find(x => x.sosa === f0); if (!a || !b) return; const A1 = arcOf(a), B1 = arcOf(b); if (A1.gn > G || B1.gn > G) return; const u = Math.min(showAt(A1.gn), showAt(B1.gn)); if (u <= 0) return;
                const pt = X => { const m = (X.a + X.b) / 2, r = (X.r0 + X.r1) / 2; return [geo.cx + Math.cos(m) * r, geo.cy + Math.sin(m) * r]; }, [x0, y0] = pt(A1), [x1, y1] = pt(B1);
                gx.globalAlpha = sm(u); gx.strokeStyle = st.colOf('implex'); gx.lineWidth = lw * 2.5; gx.beginPath(); gx.moveTo(x0, y0); gx.quadraticCurveTo(geo.cx, geo.cy - geo.R * .2, x1, y1); gx.stroke(); });
            gx.globalAlpha = 1;
            return {x: geo.cx - geo.R, y: geo.cy - geo.R, w: geo.R * 2, h: geo.span >= 2 * PI - 1e-6 ? geo.R * 2 : geo.R * 1.05};
        }));
        // les noms dans les cases
        if (s.names !== false) await fx('labels', async gx => inCam(gx, s, p, W, H, () => {
            st.cells.forEach(c => {
                if (c.sosa === 1 || c.h || !c.n) return; const A0 = arcOf(c); if (A0.gn > G) return; const u = showAt(A0.gn); if (u < .6) return;
                const m = (A0.a + A0.b) / 2, r = (A0.r0 + A0.r1) / 2, arcLen = (A0.b - A0.a) * r, sz = Math.min(ring * .26, arcLen * .3, H * .028); if (sz < H * .006) return;
                gx.save(); gx.translate(geo.cx + Math.cos(m) * r, geo.cy + Math.sin(m) * r);
                const radial = arcLen < ring * 1.1; gx.rotate(radial ? (Math.cos(m) < 0 ? m + PI : m) : m + PI / 2 + (Math.sin(m) > 0 ? PI : 0));
                gx.globalAlpha = elOp(lc) * sm((u - .6) / .4); const max = radial ? ring * .9 : arcLen * .9;
                label(gx, s, lc, A0.gn <= 3 ? c.n : c.n.split(' ').slice(-1)[0], 0, -sz * .15, {size: sz, weight: 600, color: lookOf(s) === LOOKS.light ? '#ffffff' : '#111111', align: 'center', base: 'middle', font, max});
                if (A0.gn <= 3 && c.y) label(gx, s, lc, c.y, 0, sz * 1.05, {size: sz * .75, weight: 400, color: lookOf(s) === LOOKS.light ? '#ffffff' : '#222222', align: 'center', base: 'middle', font, max});
                gx.restore();
            });
            return {x: geo.cx - geo.R, y: geo.cy - geo.R, w: geo.R * 2, h: geo.R};
        }));
        // « Moi » au centre
        await fx('me', async gx => inCam(gx, s, p, W, H, () => {
            const c = elc(s, 'me'), r = R0 * elSize(c), col = colOr(c.color, C(s, 'accent'));
            withAlpha(gx, elOp(c), () => { gx.beginPath(); if (geo.span >= 2 * PI - 1e-6) gx.arc(geo.cx, geo.cy, r, 0, 2 * PI); else { gx.arc(geo.cx, geo.cy, r, geo.a0, geo.a0 + geo.span); gx.lineTo(geo.cx, geo.cy); } gx.closePath(); gx.fillStyle = col; glowOn(gx, s, col, H * .012); gx.fill(); glowOff(gx);
                const me = st.cells.find(x => x.sosa === 1), txt = s.meLabel || (me && !me.h && me.n ? me.n.split(' ')[0] : T('Moi'));
                label(gx, s, {...c, color: ''}, txt, geo.cx, geo.cy - r * (geo.span >= 2 * PI - 1e-6 ? 0 : .35), {size: r * .36, weight: 800, color: '#111111', align: 'center', base: 'middle', font, max: r * 1.8}); });
            return {x: geo.cx - r, y: geo.cy - r, w: 2 * r, h: geo.span >= 2 * PI - 1e-6 ? 2 * r : r};
        }));
        const below = await overCommon(ctx);
        // le compteur : 2, 4, 8… ancêtres possibles, et ceux retrouvés
        const gn = clamp(Math.ceil(stepP - 1e-6), 1, G), possible = 2 ** (gn + 1) - 2; let found = 0; for (let k = 1; k <= gn; k++) found += st.found(k);
        await fx('count', async gx => textBox(gx, s, 'count', [T('{n} ancêtres', {n: fmtN(2 ** gn)}), T('génération {g} · {f} retrouvés sur {p}', {g: String(gn), f: fmtN(found), p: fmtN(possible)})], {x: W * .97, y: below, size: H * .042, weight: 800, color: ink, align: 'right', font, W, H}));
        if (st.dup.size && implex !== 'off' && s.legend !== false) await fx('legend', async gx => { const c = elc(s, 'legend'), sz = H * .024 * elSize(c), t = implex === 'merge' ? T('fil rouge : le même ancêtre deux fois') : T('rouge : le même ancêtre deux fois'); gx.font = `500 ${sz}px ${fontOf(s, c, font)}`; const w = gx.measureText(t).width + sz * 1.4; const [x, y] = placed(c, W * .03, H - sz * 2.4, w, sz * 1.4, W, H);
            withAlpha(gx, elOp(c), () => { mark(gx, c.shape || 'carre', x + sz * .45, y + sz * .65, sz * .38, st.colOf('implex')); label(gx, s, c, t, x + sz * 1.2, y + sz, {size: sz, color: mute, font}); }); return {x, y, w, h: sz * 1.4}; });
    }

    /* ═════════════════ 🕯 Les vies côte à côte ═════════════════ */
    async function prepLives(s, st) {
        const d = await dataOf(s); st.err = d.error || '';
        let rows = (d.rows || []).map(r => ({n: String(r[0] || ''), b: Number(r[1]), d: Number(r[2]), g: r[3], sur: String(r[4] || '')})).filter(r => Number.isFinite(r.b) && Number.isFinite(r.d));
        const by = s.sortBy || 'birth'; rows.sort((a, b) => (by === 'surname' ? a.sur.localeCompare(b.sur) || a.b - b.b : by === 'death' ? a.d - b.d : by === 'long' ? (b.d - b.b) - (a.d - a.b) : a.b - b.b));
        st.all = rows; rows = capList(rows, clamp(Math.round(num(s.cap) || 60), 5, 400)); st.rows = rows;
        st.from = Number.isFinite(num(s.from)) ? num(s.from) : rows.length ? Math.floor(Math.min(...rows.map(r => r.b)) / 10) * 10 : 1700;
        st.to = Number.isFinite(num(s.to)) ? num(s.to) : rows.length ? Math.ceil(Math.max(...rows.map(r => r.d)) / 10) * 10 : 1950; if (st.to <= st.from) st.to = st.from + 10;
        s._from = st.from; s._to = st.to;
        const cb = s.colorBy || 'one'; st.keys = cb === 'surname' ? [...new Set(rows.map(r => r.sur))].slice(0, 16) : cb === 'sex' ? ['m', 'f'] : ['alive']; st.keys.push('dead');
        st.colOf = palette(s, st.keys, {alive: '#f5c860', dead: '#5a5a66', m: '#78a6d8', f: '#e86a8a'}); st.keyLabel = k => (k === 'alive' ? T('Vivant cette année-là') : k === 'dead' ? T('Après le décès') : k === 'm' ? T('Hommes') : k === 'f' ? T('Femmes') : k);
        st.rowKey = r => (cb === 'surname' ? r.sur : cb === 'sex' ? r.g : 'alive');
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : st.all.length > rows.length ? T('{n} vies montrées sur {t}, prises régulièrement.', {n: fmtN(rows.length), t: fmtN(st.all.length)}) : T('{n} vies avec leurs deux dates.', {n: fmtN(rows.length)}));
    }
    async function overLives(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx);
        if (!st.rows?.length) { emptyMsg(g, s, st, W, H, font, T('Aucune vie avec ses deux dates.')); return; }
        const Y = lerp(st.from, st.to, easeP(s, p)), x0 = W * .05, x1 = W * .95, top = Math.max(below, H * .14), bot = H * .9, n = st.rows.length, rh = (bot - top) / n;
        const X = y => x0 + (y - st.from) / (st.to - st.from) * (x1 - x0);
        let alive = 0; st.rows.forEach(r => { if (r.b <= Y && Y < r.d) alive++; });
        const lc = elc(s, 'lines');
        await fx('lines', async gx => inCam(gx, s, p, W, H, () => {
            const bh = Math.max(1, rh * .62 * elSize(lc));
            st.rows.forEach((r, i) => {
                if (Y < r.b) return; const y = top + i * rh + (rh - bh) / 2, on = Y < r.d, xa = X(r.b), xb = X(Math.min(r.d, Y));
                const col = colOr(lc.color, on ? st.colOf(st.rowKey(r)) : st.colOf('dead'));
                gx.globalAlpha = elOp(lc) * (on ? 1 : clamp(num(s.deadOp) || .55, 0, 1)); gx.fillStyle = col;
                if (on) glowOn(gx, s, col, bh); rrect(gx, xa, y, Math.max(1, xb - xa), bh, (lc.dash === 'pointille' ? bh / 2 : 0)); gx.fill(); glowOff(gx);
                if (on && Y - r.b < 1.5) { gx.globalAlpha = (1 - (Y - r.b) / 1.5) * elOp(lc); mark(gx, 'rond', xa, y + bh / 2, bh * 1.2, col); } // l'allumage
            });
            gx.globalAlpha = 1; return {x: x0, y: top, w: x1 - x0, h: bot - top};
        }));
        if (s.names !== false && rh > H * .014) await fx('labels', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'labels'); st.rows.forEach((r, i) => { if (Y < r.b) return; gx.globalAlpha = elOp(c) * (Y < r.d ? 1 : .5); label(gx, s, c, r.n, X(r.b) + rh * .25, top + i * rh + rh * .5, {size: Math.min(rh * .55, H * .024), weight: 600, color: Y < r.d ? ink : mute, base: 'middle', font, max: W * .3}); }); gx.globalAlpha = 1; return {x: x0, y: top, w: x1 - x0, h: bot - top}; }));
        await fx('axis', async gx => { const c = elc(s, 'axis'), sz = H * .022 * elSize(c), step = (st.to - st.from) > 160 ? 50 : (st.to - st.from) > 60 ? 20 : 10; withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, C(s, 'line')); gx.lineWidth = 1; for (let y = Math.ceil(st.from / step) * step; y <= st.to; y += step) { gx.beginPath(); gx.moveTo(X(y), top - H * .005); gx.lineTo(X(y), bot); gx.stroke(); label(gx, s, c, y, X(y), bot + sz * 1.3, {size: sz, color: mute, align: 'center', font}); } }); return {x: x0, y: bot, w: x1 - x0, h: sz * 1.6}; });
        await fx('cursor', async gx => { const c = elc(s, 'cursor'), lw = Math.max(1, H / 450) * elSize(c), x = X(Y); withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, ink); gx.lineWidth = lw; gx.setLineDash(dashOf(c, 'plein', lw)); gx.beginPath(); gx.moveTo(x, top - H * .02); gx.lineTo(x, bot + H * .01); gx.stroke(); gx.setLineDash([]); }); return {x: x - lw * 3, y: top, w: lw * 6, h: bot - top}; });
        await fx('year', async gx => textBox(gx, s, 'year', String(Math.floor(Y)), {x: clamp(X(Y) + H * .01, x0, x1 - H * .1), y: bot - H * .06, size: H * .045, weight: 800, color: ink, font, W, H}));
        await fx('count', async gx => textBox(gx, s, 'count', T('{n} vivants', {n: fmtN(alive)}), {x: W * .97, y: below, size: H * .05, weight: 800, color: st.colOf('alive') && (s.colorBy || 'one') === 'one' ? st.colOf('alive') : ink, align: 'right', font, W, H}));
    }

    /* ═════════════════ 🔢 Les points qui se rangent · 🌊 Le flux qui coule (une ligne par personne) ═════════════════ */
    const FIELDS = {siecle: 'Le siècle de naissance', metier: 'Le métier', naiss: 'Le lieu de naissance', deces: 'Le lieu de décès', sexe: 'Homme ou femme', nom: 'Le nom de famille'};
    const FIELD_SHORT = {siecle: 'par siècle', metier: 'par métier', naiss: 'par lieu de naissance', deces: 'par lieu de décès', sexe: 'hommes et femmes', nom: 'par nom de famille'};
    const STAGE_HEAD = {siecle: 'Siècle', metier: 'Métier', naiss: 'Né à', deces: 'Mort à', sexe: 'Sexe', nom: 'Nom'};
    const roman = n => { const R = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let out = ''; n = Math.max(1, Math.min(39, n)); R.forEach(([v, r]) => { while (n >= v) { out += r; n -= v; } }); return out; };
    function facets(d, s) {
        const P = d.places || {}, lvl = s.placeLevel || 'commune', sect = new Map((d.sectors || []).map(([k, l, c]) => [k, [l, c]]));
        const plc = id => { const x = P[id] ?? P[String(id)]; if (!x || !id) return '?'; return lvl === 'dep' ? (x[2] || x[1] || x[0]) : x[0]; };
        return (d.rows || []).map((r, i) => ({i, siecle: r[0] ? String(r[0]) : '?', metier: r[1] || 'inconnu', naiss: plc(r[2]), deces: plc(r[3]), sexe: r[4] === 'f' ? 'f' : r[4] === 'm' ? 'm' : '?', nom: r[5] || '?', h: hash(i + 1, 5)}));
    }
    const valLabel = (f, v, sect) => (v === '?' || v === '__autre' ? (v === '__autre' ? T('Autre') : T('Inconnu')) : f === 'siecle' ? T('{n}e siècle', {n: roman(Number(v))}) : f === 'metier' ? T(sect.get(v)?.[0] || v) : f === 'sexe' ? (v === 'f' ? T('Femmes') : T('Hommes')) : v);
    /** les groupes d'un champ : les plus nombreux (max), le reste dans « Autre » ; dans l'ordre (siècle : chronologique) */
    function groupsOf(rows, f, max) {
        const cnt = new Map(); rows.forEach(r => cnt.set(r[f], (cnt.get(r[f]) || 0) + 1));
        let keys = [...cnt.keys()].sort((a, b) => (f === 'siecle' ? Number(a) - Number(b) : cnt.get(b) - cnt.get(a)));
        const map = new Map(keys.map(k => [k, k]));
        if (keys.length > max) { const keep = f === 'siecle' ? keys : [...keys].sort((a, b) => cnt.get(b) - cnt.get(a)).slice(0, max - 1); keys.forEach(k => { if (!keep.includes(k)) map.set(k, '__autre'); }); keys = [...keys.filter(k => keep.includes(k)), '__autre']; if (f === 'siecle') keys = keys.filter(k => k !== '__autre'); }
        const n = new Map(keys.map(k => [k, 0])); rows.forEach(r => { const g = map.get(r[f]); n.set(g, (n.get(g) || 0) + 1); });
        return {keys: keys.filter(k => n.get(k)), map, n};
    }
    const phaseList = (s, def) => String(s.phases ?? def).split(/[,;\s]+/).map(x => x.trim()).filter(x => FIELDS[x]);
    async function prepDots(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.sect = new Map((d.sectors || []).map(([k, l, c]) => [k, [l, c]]));
        const all = facets(d, s); st.rows = capList(all, clamp(Math.round(num(s.cap) || 600), 20, 3000));
        st.phases = phaseList(s, 'siecle,metier,naiss'); if (!st.phases.length) st.phases = ['siecle'];
        const max = clamp(Math.round(num(s.maxGroups) || 6), 2, 12);
        st.G = st.phases.map(f => groupsOf(st.rows, f, max));
        const cf = s.colorField || 'metier'; st.cf = FIELDS[cf] ? cf : 'metier'; const cg = groupsOf(st.rows, st.cf, 8);
        st.keys = cg.keys; st.colMap = cg.map; const given = {}; if (st.cf === 'metier') st.sect.forEach(([, c], k) => { given[k] = c; }); given.__autre = '#7a726a';
        st.colOf = palette(s, st.keys, given); st.keyLabel = k => valLabel(st.cf, k, st.sect);
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : all.length > st.rows.length ? T('{n} points dessinés sur {t}, pris régulièrement.', {n: fmtN(st.rows.length), t: fmtN(all.length)}) : T('{n} personnes, un point chacune.', {n: fmtN(all.length)}));
    }
    /** la place de chaque point à la phase k : colonnes par groupe, empilées depuis le bas */
    function dotLayout(st, k, W, H, top, r) {
        const G = st.G[k], f = st.phases[k], cols = G.keys.length, x0 = W * .05, x1 = W * .95, cw = (x1 - x0) / cols, per = Math.max(1, Math.floor(cw * .86 / (r * 2.6))), bot = H * .84;
        const idx = new Map(), out = new Map();
        st.rows.forEach(rw => { const gk = G.map.get(rw[f]), gi = G.keys.indexOf(gk), j = idx.get(gk) || 0; idx.set(gk, j + 1); out.set(rw.i, [x0 + gi * cw + cw * .07 + (j % per) * r * 2.6 + r, bot - Math.floor(j / per) * r * 2.6 - r]); });
        return {pos: out, cols, cw, x0, bot, labels: G.keys.map((gk, gi) => [valLabel(f, gk, st.sect), G.n.get(gk), x0 + gi * cw + cw / 2])};
    }
    async function overDots(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx);
        if (!st.rows?.length) { emptyMsg(g, s, st, W, H, font, T('Aucune personne.')); return; }
        const dc = elc(s, 'dots'), n = st.rows.length, area = W * H * .45, r = clamp(Math.sqrt(area / n) * .3, H * .003, H * .02) * elSize(dc), P = st.phases.length;
        const ep = easeP(s, p) * P, k = Math.min(P - 1, Math.floor(ep)), u = ep - k, mv = clamp(num(s.moveFrac) || .45, .05, 1), e = sm(u / mv);
        const L1 = dotLayout(st, k, W, H, below, r), L0 = k > 0 ? dotLayout(st, k - 1, W, H, below, r) : null;
        const start = rw => (L0 ? L0.pos.get(rw.i) : [W * (.08 + .84 * rw.h), H * (.25 + .55 * hash(rw.i + 3, 9))]);
        await fx('dots', async gx => inCam(gx, s, p, W, H, () => {
            const pts = [];
            st.rows.forEach(rw => { const a = start(rw), b = L1.pos.get(rw.i), w = clamp(e * 1.25 - rw.h * .25, 0, 1), ww = sm(w), x = lerp(a[0], b[0], ww), y = lerp(a[1], b[1], ww) - Math.sin(ww * PI) * H * .04;
                const col = colOr(dc.color, st.colOf(st.colMap.get(rw[st.cf]) || '__autre')); gx.globalAlpha = elOp(dc); mark(gx, dc.shape || 'rond', x, y, r, col, dc.stroke || '', s.icon || '👤'); pts.push([x, y, r]); });
            gx.globalAlpha = 1; return bboxOf(pts);
        }));
        const lab = u > mv * .6 ? 1 : 0;
        await fx('labels', async gx => { const c = elc(s, 'labels'), sz = Math.min(H * .026, L1.cw * .14) ; withAlpha(gx, elOp(c) * (lab ? sm((u - mv * .6) / .3) : 0), () => L1.labels.forEach(([t, nn, x]) => { label(gx, s, c, t, x, L1.bot + sz * 1.5, {size: sz, weight: 600, color: ink, align: 'center', font, max: L1.cw * .95}); if (s.counts !== false) label(gx, s, c, fmtN(nn), x, L1.bot + sz * 2.8, {size: sz * .8, color: mute, align: 'center', font}); })); return {x: L1.x0, y: L1.bot, w: L1.cw * L1.cols, h: H * .08}; });
        await fx('count', async gx => textBox(gx, s, 'count', T(FIELD_SHORT[st.phases[k]]), {x: W * .03, y: below, size: H * .04, weight: 800, color: ink, font, W, H}));
        if (s.legend !== false) await legendBox(ctx, st.keys.slice(0, 8), W * .97, below, 'right');
    }
    /** la légende des couleurs (✎ forme des pastilles, police, taille, place) */
    async function legendBox({s, st, W, H, font, fx}, keys, x, y, align = 'left') {
        await fx('legend', async gx => {
            const c = elc(s, 'legend'), sz = H * .022 * elSize(c); gx.font = `${ital(c) ? 'italic ' : ''}${elWeight(c, 500)} ${sz}px ${fontOf(s, c, font)}`;
            const w = Math.max(...keys.map(k => gx.measureText(String(st.keyLabel(k))).width)) + sz * 1.6, h = keys.length * sz * 1.35;
            let [bx, by] = [align === 'right' ? x - w : x, y]; [bx, by] = placed(c, bx, by, w, h, W, H);
            withAlpha(gx, elOp(c), () => keys.forEach((k, i) => { mark(gx, c.shape || 'rond', bx + sz * .45, by + sz * .6 + i * sz * 1.35, sz * .35, st.colOf(k)); label(gx, s, c, st.keyLabel(k), bx + sz * 1.2, by + sz * .95 + i * sz * 1.35, {size: sz, color: C(s, 'ink'), font}); }));
            return {x: bx, y: by, w, h};
        });
    }
    async function prepFlow(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.sect = new Map((d.sectors || []).map(([k, l, c]) => [k, [l, c]]));
        const all = facets(d, s); st.rows = capList(all, clamp(Math.round(num(s.cap) || 400), 20, 2000)); st.total = all.length;
        st.stages = phaseList({phases: s.stages}, 'naiss,metier,deces'); if (st.stages.length < 2) st.stages = ['naiss', 'metier', 'deces'];
        const max = clamp(Math.round(num(s.maxGroups) || 5), 2, 10); st.G = st.stages.map(f => groupsOf(st.rows, f, max));
        const cf = FIELDS[s.colorField] ? s.colorField : st.stages[1]; st.cf = cf; const cg = groupsOf(st.rows, cf, 8); st.keys = cg.keys; st.colMap = cg.map;
        const given = {__autre: '#7a726a'}; if (cf === 'metier') st.sect.forEach(([, c], k) => { given[k] = c; });
        st.colOf = palette(s, st.keys, given); st.keyLabel = k => valLabel(cf, k, st.sect);
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : T('{n} personnes dans le flux.', {n: fmtN(st.rows.length)}));
    }
    function flowGeo(st, W, H, top, nodeW) {
        const S = st.stages.length, x0 = W * .1, x1 = W * .9, bot = H * .92, gap = H * .02, N = st.rows.length || 1;
        return st.G.map((G, k) => { const x = S > 1 ? lerp(x0, x1, k / (S - 1)) : W / 2, avail = bot - top - gap * (G.keys.length - 1); let y = top; const nodes = new Map();
            G.keys.forEach(gk => { const h = Math.max(2, avail * G.n.get(gk) / N); nodes.set(gk, {x: x - nodeW / 2, y, w: nodeW, h, fill: 0}); y += h + gap; }); return {x, nodes}; });
    }
    async function overFlow(ctx) {
        const {g, s, st, p, W, H, font, fx, local} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx);
        if (!st.rows?.length) { emptyMsg(g, s, st, W, H, font, T('Aucune personne.')); return; }
        const top = Math.max(below + H * .05, H * .16), nc = elc(s, 'cells'), nodeW = W * .014 * elSize(nc), geo = flowGeo(st, W, H, top, nodeW), S = st.stages.length;
        // les rubans : chaque personne suit un chemin ; sa place dans chaque nœud (rangée par groupe suivant)
        const slot = st.rows.map(() => []);
        geo.forEach((col, k) => { const G = st.G[k], f = st.stages[k], nx = st.G[k + 1], nf = st.stages[k + 1]; const by = new Map(); st.rows.forEach((rw, i) => { const gk = G.map.get(rw[f]); if (!by.has(gk)) by.set(gk, []); by.get(gk).push(i); });
            by.forEach((list, gk) => { const nd = col.nodes.get(gk); if (!nd) return; list.sort((a, b) => (nx ? nx.keys.indexOf(nx.map.get(st.rows[a][nf])) - nx.keys.indexOf(nx.map.get(st.rows[b][nf])) : 0) || a - b); list.forEach((i, j) => { slot[i][k] = [nd.x + nd.w / 2, nd.y + (j + .5) / list.length * nd.h]; }); }); });
        const rev = sm(easeP(s, p) / .15), rc = elc(s, 'lines');
        await fx('lines', async gx => inCam(gx, s, p, W, H, () => {
            gx.globalAlpha = .22 * rev * elOp(rc); const lw = Math.max(.5, (H * .7 / st.rows.length) * elSize(rc));
            gx.lineWidth = lw; gx.setLineDash(dashOf(rc, 'plein', lw));
            st.rows.forEach((rw, i) => { gx.strokeStyle = colOr(rc.color, st.colOf(st.colMap.get(rw[st.cf]) || '__autre')); gx.beginPath(); for (let k = 0; k < S - 1; k++) { const a = slot[i][k], b = slot[i][k + 1]; if (!a || !b) continue; const mx = (a[0] + b[0]) / 2; gx.moveTo(a[0] + nodeW / 2, a[1]); gx.bezierCurveTo(mx, a[1], mx, b[1], b[0] - nodeW / 2, b[1]); } gx.stroke(); });
            gx.setLineDash([]); gx.globalAlpha = 1; return {x: W * .1, y: top, w: W * .8, h: H * .92 - top};
        }));
        await fx('cells', async gx => inCam(gx, s, p, W, H, () => { geo.forEach(col => col.nodes.forEach(nd => { gx.globalAlpha = elOp(nc) * rev; gx.fillStyle = colOr(nc.color, ink); rrect(gx, nd.x, nd.y, nd.w, nd.h, corner(nc, 'carre', H)); gx.fill(); if (nc.stroke) { gx.strokeStyle = nc.stroke; gx.lineWidth = 1; gx.setLineDash(dashOf(nc, 'plein', 1)); gx.stroke(); gx.setLineDash([]); } })); gx.globalAlpha = 1; return {x: W * .1 - nodeW, y: top, w: W * .8 + 2 * nodeW, h: H * .92 - top}; }));
        // les particules : chaque personne coule d'une étape à l'autre, en boucle
        const pc = elc(s, 'dots'), speed = clamp(pv(s, 'flowSpeed', p, local, 1), .1, 5), pr = Math.max(1, H * .004) * elSize(pc);
        await fx('dots', async gx => inCam(gx, s, p, W, H, () => { const pts = [];
            st.rows.forEach((rw, i) => { const u = ((local * speed * .12 + hash(i + 1, 2)) % 1) * (S - 1), k = Math.floor(u), v = u - k, a = slot[i][k], b = slot[i][k + 1]; if (!a || !b || rev < .5) return;
                const t2 = sm(v), mx = (a[0] + b[0]) / 2, x = (1 - v) ** 3 * a[0] + 3 * (1 - v) ** 2 * v * mx + 3 * (1 - v) * v * v * mx + v ** 3 * b[0], y = lerp(a[1], b[1], t2);
                const col = colOr(pc.color, st.colOf(st.colMap.get(rw[st.cf]) || '__autre')); gx.globalAlpha = elOp(pc) * .9; glowOn(gx, s, col, pr * 2); mark(gx, pc.shape || 'carre', x, y, pr, col, pc.stroke || '', s.icon || '•'); glowOff(gx); pts.push([x, y, pr]); });
            gx.globalAlpha = 1; return bboxOf(pts) || {x: W * .1, y: top, w: W * .8, h: H * .5}; }));
        await fx('labels', async gx => { const c = elc(s, 'labels'); geo.forEach((col, k) => { const last = k === S - 1, f = st.stages[k]; col.nodes.forEach((nd, gk) => { if (nd.h < H * .012) return; gx.globalAlpha = elOp(c) * rev; label(gx, s, c, `${valLabel(f, gk, st.sect)} · ${fmtN(st.G[k].n.get(gk))}`, last ? nd.x - H * .008 : nd.x + nd.w + H * .008, nd.y + nd.h / 2, {size: Math.min(H * .022, nd.h * .8 + H * .01), color: ink, align: last ? 'right' : 'left', base: 'middle', font, max: W * .26}); }); }); gx.globalAlpha = 1; return {x: W * .1, y: top, w: W * .8, h: H * .92 - top}; });
        await fx('heads', async gx => { const c = elc(s, 'heads'), sz = H * .026; geo.forEach((col, k) => { gx.globalAlpha = elOp(c); label(gx, s, c, T(STAGE_HEAD[st.stages[k]] || ''), col.x, top - sz * .8, {size: sz, weight: 700, color: mute, align: k === 0 ? 'left' : k === S - 1 ? 'right' : 'center', font}); }); gx.globalAlpha = 1; return {x: W * .05, y: top - sz * 1.8, w: W * .9, h: sz * 1.5}; });
    }

    /* ═════════════════ 🔤 Le nom qui change ═════════════════ */
    /** « MAZAUD 1702 baptême ; MAZEAU 1760 mariage » écrites à la main (elles passent avant celles de la base) */
    const manualForms = t => String(t || '').split(/[;\n]/).map(x => { const m = x.trim().match(/^(\S+)\s+(\d{3,4})?\s*(.*)$/); return m ? [m[1].toUpperCase(), m[2] ? Number(m[2]) : null, m[3].trim()] : null; }).filter(Boolean);
    async function prepName(s, st) {
        const d = await dataOf(s); st.err = d.error || '';
        const man = manualForms(s.manual); st.forms = (man.length ? man : (d.forms || [])).map(f => ({t: String(f[0]).slice(0, 24), y: f[1], a: String(f[2] || '')})).slice(0, 24);
        if (s.loop !== false && st.forms.length > 1 && st.forms[0].t !== st.forms[st.forms.length - 1].t) st.loopBack = true;
        st.keys = ['same', 'changed']; st.colOf = palette(s, st.keys, {same: C(s, 'ink'), changed: C(s, 'accent')}); st.keyLabel = k => (k === 'same' ? T('Lettres qui restent') : T('Lettres qui changent'));
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : st.forms.length ? T('{n} orthographes de {s}.', {n: String(st.forms.length), s: d.surname || ''}) : T('Aucune autre orthographe trouvée : écris-les à la main (avancé).'));
    }
    /** la forme montrée à l'instant : l'index, et l'avancée du passage vers la suivante */
    function nameAt(st, s, p) {
        const n = st.forms.length, steps = Math.max(1, n - 1), x = easeP(s, p) * steps, k = Math.min(n - 1, Math.floor(x)), hold = clamp(num(s.hold) || .45, 0, .9), u = clamp((x - k - hold) / (1 - hold), 0, 1);
        return {k, u: k >= n - 1 ? 0 : u};
    }
    async function overName(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        await overCommon(ctx, {titleAlign: 'center'});
        if (!st.forms?.length) { emptyMsg(g, s, st, W, H, font, T('Aucune orthographe.')); return; }
        const {k, u} = nameAt(st, s, p), A0 = st.forms[k].t, B0 = (st.forms[k + 1] || st.forms[k]).t, len = Math.max(A0.length, B0.length);
        const lc = elc(s, 'letters'), cc = elc(s, 'changed'), sz = Math.min(H * .2, W * .8 / Math.max(4, len) / .7) * elSize(lc), f = fontOf(s, lc, lookOf(s).serif || !s.fontKey ? SERIF : font);
        const cx = W / 2, cy = H * .5, step = sz * .72;
        await fx('letters', async gx => {
            gx.font = `${ital(lc) ? 'italic ' : ''}${elWeight(lc, 700)} ${sz}px ${f}`; gx.textAlign = 'center'; gx.textBaseline = 'alphabetic';
            const x0 = cx - (len - 1) * step / 2;
            for (let i = 0; i < len; i++) {
                const a = A0[i] || '', b = B0[i] || '', ch = a !== b, lift = ch ? Math.sin(u * PI) * sz * .35 * elSize(cc) : 0, show = u < .5 ? a : b;
                gx.globalAlpha = elOp(lc) * (ch ? (show ? 1 - Math.sin(u * PI) * .35 : 0) : 1); gx.fillStyle = ch && u > 0 && u < 1 ? colOr(cc.color, st.colOf('changed')) : colOr(lc.color, st.colOf('same'));
                if (ch && u > 0 && u < 1) glowOn(gx, s, gx.fillStyle, sz * .08);
                gx.fillText(show, x0 + i * step, cy - lift); glowOff(gx);
            }
            gx.globalAlpha = 1; gx.textAlign = 'left'; return {x: x0 - step / 2, y: cy - sz, w: len * step, h: sz * 1.2};
        });
        const fm = u < .5 ? st.forms[k] : st.forms[k + 1] || st.forms[k];
        await fx('info', async gx => textBox(gx, s, 'info', [fm.y ? `${fm.y}${fm.a ? ' · ' + T(fm.a) : ''}` : T(fm.a || '')], {x: W / 2, y: cy + sz * .3, size: H * .045, weight: 500, color: mute, align: 'center', font, W, H}));
        // la frise des formes, en bas
        await fx('dots', async gx => { const c = elc(s, 'dots'), n = st.forms.length, x0 = W * .12, x1 = W * .88, y = H * .86, r = H * .012 * elSize(c);
            withAlpha(gx, elOp(c), () => { gx.strokeStyle = C(s, 'line'); gx.lineWidth = Math.max(1, H / 500); gx.beginPath(); gx.moveTo(x0, y); gx.lineTo(x1, y); gx.stroke();
                st.forms.forEach((f2, i) => { const x = n > 1 ? lerp(x0, x1, i / (n - 1)) : W / 2, on = i === k || (i === k + 1 && u >= .5); mark(gx, c.shape || 'rond', x, y, on ? r * 1.5 : r, colOr(c.color, on ? C(s, 'accent') : C(s, 'mute')), c.stroke || ''); if (s.names !== false) label(gx, s, elc(s, 'labels'), f2.t, x, y + r * 4, {size: H * .02, weight: on ? 700 : 400, color: on ? ink : mute, align: 'center', font}); }); });
            return {x: x0 - r, y: y - r * 2, w: x1 - x0 + 2 * r, h: r * 6}; });
    }

    /* ═════════════════ 📅 L'année des anniversaires ═════════════════ */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], MDAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const doy = (m, d) => MDAYS.slice(0, m - 1).reduce((a, b) => a + b, 0) + d - 1;
    const KIND = {b: 'Naissances', m: 'Mariages', d: 'Décès'};
    async function prepCal(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; const kinds = String(s.kinds || 'bmd');
        st.days = new Map(); (d.rows || []).forEach(([m, dd, k]) => { m = Number(m); dd = Number(dd); if (!(m >= 1 && m <= 12 && dd >= 1 && dd <= MDAYS[m - 1]) || !kinds.includes(k)) return; const key = doy(m, dd); const x = st.days.get(key) || {b: 0, m: 0, d: 0, n: 0}; x[k]++; x.n++; st.days.set(key, x); });
        st.keys = ['b', 'm', 'd'].filter(k => kinds.includes(k)); st.colOf = palette(s, ['b', 'm', 'd'], {b: '#6dd07a', m: '#f0a830', d: '#78a6d8'}); st.keyLabel = k => T(KIND[k]);
        st.total = [...st.days.values()].reduce((a, x) => a + x.n, 0);
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : T('{n} dates au jour près, sur {d} jours de l’année.', {n: fmtN(st.total), d: fmtN(st.days.size)}));
    }
    function calCell(s, W, H, top, day) {
        const weeks = s.layout === 'weeks';
        if (weeks) { const cw = W * .86 / 53, x0 = W * .1, ch = Math.min(cw, (H * .8 - top) / 7.5); return [x0 + Math.floor(day / 7) * cw, top + (day % 7) * ch, cw * .84, ch * .84]; }
        let m = 0, d = day; while (m < 11 && d >= MDAYS[m]) { d -= MDAYS[m]; m++; }
        const cw = W * .84 / 31, ch = Math.min((H * .9 - top) / 12, cw * 1.3); return [W * .12 + d * cw, top + m * ch, cw * .82, ch * .78];
    }
    async function overCal(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx);
        const top = Math.max(below + H * .06, H * .17), day = easeP(s, p) * 366, cc = elc(s, 'cells'), rad = corner(cc, 'carre', H);
        const done = {b: 0, m: 0, d: 0};
        await fx('cells', async gx => inCam(gx, s, p, W, H, () => {
            for (let k = 0; k < 366; k++) {
                const [x, y, w, h] = calCell(s, W, H, top, k), info = st.days?.get(k), on = info && k <= day;
                if (on) st.keys.forEach(kk => { done[kk] += info[kk]; });
                const kind = info ? st.keys.reduce((a, kk) => (info[kk] > (info[a] || 0) ? kk : a), st.keys[0]) : '';
                const col = on ? colOr(cc.color, st.colOf(kind)) : colOr(cc.stroke, C(s, 'panel'));
                gx.globalAlpha = elOp(cc) * (on ? clamp(.6 + .15 * info.n, .6, 1) : .55); gx.fillStyle = col;
                const flash = on ? clamp(1 - (day - k) / 6, 0, 1) : 0; if (flash > 0) glowOn(gx, s, col, h * flash);
                if (cc.shape === 'rond') { gx.beginPath(); gx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, 2 * PI); } else rrect(gx, x, y, w, h, rad);
                gx.fill(); glowOff(gx);
            }
            gx.globalAlpha = 1; const [xa, ya] = calCell(s, W, H, top, 0), [xb, yb, wb, hb] = calCell(s, W, H, top, 365); return {x: xa, y: ya, w: (s.layout === 'weeks' ? xb + wb : W * .96) - xa, h: (s.layout === 'weeks' ? ya + 7 * hb * 1.2 : yb + hb) - ya};
        }));
        await fx('cursor', async gx => { const c = elc(s, 'cursor'), [x, y, w, h] = calCell(s, W, H, top, Math.min(365, Math.floor(day))); withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, ink); gx.lineWidth = Math.max(1, H / 400) * elSize(c); gx.strokeRect(x - 1, y - 1, w + 2, h + 2); }); return {x, y, w, h}; });
        await fx('labels', async gx => { const c = elc(s, 'labels'), sz = H * .02; withAlpha(gx, elOp(c), () => { if (s.layout === 'weeks') { MONTHS.forEach((m, i) => { const [x] = calCell(s, W, H, top, doy(i + 1, 1)); label(gx, s, c, T(m).slice(0, 4), x, top - sz * .6, {size: sz, color: mute, font}); }); } else MONTHS.forEach((m, i) => { const [, y, , h] = calCell(s, W, H, top, doy(i + 1, 1)); label(gx, s, c, T(m), W * .105, y + h * .75, {size: Math.min(sz, h * .8), color: mute, align: 'right', font}); }); }); return {x: W * .02, y: top, w: W * .1, h: H * .7}; });
        let m = 0, dd = Math.min(365, Math.floor(day)); while (m < 11 && dd >= MDAYS[m]) { dd -= MDAYS[m]; m++; }
        await fx('year', async gx => textBox(gx, s, 'year', `${dd + 1} ${T(MONTHS[m])}`, {x: W * .97, y: below, size: H * .045, weight: 800, color: ink, align: 'right', font, W, H}));
        await fx('count', async gx => textBox(gx, s, 'count', st.keys.map(k => `${fmtN(done[k])} ${T(KIND[k]).toLowerCase()}`).join(' · '), {x: W * .03, y: H * .93, size: H * .03, weight: 600, color: ink, font, W, H}));
        if (s.legend !== false) await legendBox(ctx, st.keys, W * .97, H * .9 - st.keys.length * H * .03, 'right');
    }

    /* ═════════════════ 📜 L'acte qui se lit · ✉️ La lettre qui s'écrit ═════════════════ */
    /** le cadre de chaque ligne sur l'image (en part de l'image, 0 → 1) : celui des zones, sinon des lignes égales (marges et décalage réglables) */
    function lineBoxes(s, lines, iw, ih) {
        const n = Math.max(1, lines.length), t = clamp(num(s.top) || .08, 0, .8), b = clamp(num(s.bottom) || .08, 0, .8), l = clamp(num(s.left) || .06, 0, .8), r = clamp(num(s.right) || .06, 0, .8), sh = clamp(num(s.shift) || 0, -3, 3);
        const lh = Math.max(.001, (1 - t - b) / n);
        return lines.map((ln, i) => (ln.b && s.evenLines !== true && iw > 0 ? [ln.b[0] / iw, ln.b[1] / ih, ln.b[2] / iw, ln.b[3] / ih] : [l, t + (i + sh) * lh, 1 - l - r, lh]));
    }
    async function prepAct(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.need = d.need || '';
        st.lines = (d.lines || []).map(x => (typeof x === 'string' ? {t: x, b: null} : {t: String(x.t || ''), b: Array.isArray(x.b) ? x.b.map(Number) : null}));
        st.img = d.media ? await loadImg(d.media) : null; st.info = [d.title, d.date].filter(Boolean).join(' · ');
        st.boxes = lineBoxes(s, st.lines, st.img?.naturalWidth || 0, st.img?.naturalHeight || 0);
        st.msg = st.err || st.need || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : d.boxed ? T('{n} lignes ; {b} avec leur cadre sur l’image.', {n: String(st.lines.length), b: String(d.boxed)}) : T('{n} lignes, réparties également sur l’image (ajuste les marges dans les réglages avancés).', {n: String(st.lines.length)}));
    }
    /** la ligne de l'instant et l'avancée de la frappe */
    function actAt(s, st, p) { const n = Math.max(1, st.lines.length), x = clamp(easeP(s, p) / .96, 0, 1) * n, k = Math.min(n - 1, Math.floor(x)), u = x - k; return {k, u: k >= n ? 1 : u}; }
    /** l'image de l'acte : cadre de l'image dans la zone, ou un faux parchemin (exemple, image absente) */
    function drawScan(gx, s, st, rect, view) {
        const iw = st.img?.naturalWidth || 1000, ih = st.img?.naturalHeight || 700;
        // view : la part de l'image à montrer [x, y, w, h] (0 → 1) → l'échelle pour remplir rect
        const k = Math.min(rect.w / (view[2] * iw), rect.h / (view[3] * ih)), ox = rect.x + rect.w / 2 - (view[0] + view[2] / 2) * iw * k, oy = rect.y + rect.h / 2 - (view[1] + view[3] / 2) * ih * k;
        gx.save(); gx.beginPath(); gx.rect(rect.x, rect.y, rect.w, rect.h); gx.clip();
        if (st.img) gx.drawImage(st.img, ox, oy, iw * k, ih * k);
        else { gx.fillStyle = C(s, 'paper'); gx.fillRect(ox, oy, iw * k, ih * k); gx.strokeStyle = '#5b4a33'; gx.lineWidth = Math.max(1, 2 * k); st.boxes.forEach((b, i) => { gx.beginPath(); for (let x = b[0]; x < b[0] + b[2]; x += .006) gx.lineTo(ox + x * iw * k, oy + (b[1] + b[3] * .6) * ih * k + Math.sin(x * 90 + i) * 2 * k); gx.stroke(); }); }
        gx.restore(); return {k, ox, oy, iw, ih};
    }
    async function overAct(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        if (!st.lines?.length) { emptyMsg(g, s, st, W, H, font, T('Cet acte n’a pas de texte.')); await overCommon(ctx); return; }
        const split = clamp(num(s.split) || .62, .3, .85), rect = {x: W * .03, y: H * .1, w: W * .94, h: H * split - H * .1};
        const {k, u} = actAt(s, st, p), zoom = clamp(num(s.zoom) || 1, .3, 4);
        // la caméra suit la ligne : de la ligne d'avant à celle-ci, en douceur
        const vb = i => { const b = st.boxes[clamp(i, 0, st.boxes.length - 1)], ar = rect.w / rect.h, iw = st.img?.naturalWidth || 1000, ih = st.img?.naturalHeight || 700; let w = Math.min(1, b[2] * 1.12 / zoom), h = w * iw / ih / ar; h = Math.max(h, b[3] * 3 / zoom); w = Math.max(w, h * ih / iw * ar); return [b[0] + b[2] / 2 - w / 2, b[1] + b[3] / 2 - h / 2, w, h]; };
        const mv = clamp(num(s.camMove) || .25, .02, 1), e = sm(u / mv), V0 = vb(k - 1), V1 = vb(k), view = s.follow === false ? [0, 0, 1, 1] : k === 0 ? V1 : V0.map((v, i) => lerp(v, V1[i], e));
        let geo = null;
        await fx('scan', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'scan'); withAlpha(gx, elOp(c), () => { geo = drawScan(gx, s, st, rect, view); if (c.stroke) { gx.strokeStyle = c.stroke; gx.lineWidth = 2; gx.strokeRect(rect.x, rect.y, rect.w, rect.h); } }); return rect; }));
        if (geo) await fx('highlight', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'highlight'), b = st.boxes[k], x = geo.ox + b[0] * geo.iw * geo.k, y = geo.oy + b[1] * geo.ih * geo.k, w = b[2] * geo.iw * geo.k, h = b[3] * geo.ih * geo.k, lw = Math.max(1.5, H / 300) * elSize(c);
            gx.save(); gx.beginPath(); gx.rect(rect.x, rect.y, rect.w, rect.h); gx.clip(); withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, '#c0392b'); gx.lineWidth = lw; gx.setLineDash(dashOf(c, 'plein', lw)); rrect(gx, x - lw, y - lw, w + 2 * lw, h + 2 * lw, corner(c, 'carre', H)); gx.stroke(); gx.setLineDash([]); if (c.stroke) { gx.fillStyle = c.stroke; gx.globalAlpha *= .18; gx.fill(); } }); gx.restore(); return {x, y, w, h}; }));
        // la transcription qui s'écrit, sous l'image
        const tc = elc(s, 'transcript'), ty = H * split + H * .03, sz = H * .045 * elSize(tc), hist = clamp(Math.round(num(s.history) ?? 2), 0, 6);
        await fx('panel', async gx => { const c = elc(s, 'panel'); withAlpha(gx, elOp(c) * (c.hide ? 0 : 1), () => { gx.fillStyle = colOr(c.color, C(s, 'panel')); rrect(gx, W * .03, H * split + H * .01, W * .94, H * (1 - split) - H * .03, corner(c, 'carre', H)); gx.fill(); if (c.stroke) { gx.strokeStyle = c.stroke; gx.lineWidth = 2; gx.stroke(); } }); return {x: W * .03, y: H * split, w: W * .94, h: H * (1 - split) - H * .02}; });
        await fx('transcript', async gx => { const cur = st.lines[k].t, nch = Math.floor(clamp(u / clamp(num(s.typeFrac) || .7, .1, 1), 0, 1) * cur.length), f = fontOf(s, tc, lookOf(s).serif ? SERIF : font);
            const prev = st.lines.slice(Math.max(0, k - hist), k).map(x => x.t), lh = sz * 1.25, y0 = H - H * .05 - lh * (prev.length + 1) + sz;
            gx.font = `${ital(tc) ? 'italic ' : ''}${elWeight(tc, 500)} ${sz}px ${f}`; gx.textBaseline = 'alphabetic';
            withAlpha(gx, elOp(tc), () => { prev.forEach((t, i) => { gx.fillStyle = colOr(tc.color, mute); gx.globalAlpha = elOp(tc) * (.45 + .2 * i / Math.max(1, prev.length)); gx.fillText(t, W * .06, Math.max(ty + sz, y0 + i * lh), W * .88); }); gx.globalAlpha = elOp(tc); gx.fillStyle = colOr(tc.color, ink); const tt = cur.slice(0, nch); gx.fillText(tt, W * .06, Math.max(ty + sz, y0 + prev.length * lh), W * .88);
                if (nch < cur.length && Math.floor(p * 400) % 2 === 0) { const w = Math.min(W * .88, gx.measureText(tt).width); gx.fillRect(W * .06 + w + 2, Math.max(ty + sz, y0 + prev.length * lh) - sz * .8, Math.max(1, sz * .07), sz * .9); } });
            return {x: W * .05, y: ty, w: W * .9, h: H - ty - H * .03}; });
        await fx('count', async gx => textBox(gx, s, 'count', T('ligne {k} sur {n}', {k: String(k + 1), n: String(st.lines.length)}), {x: W * .97, y: H * .03, size: H * .028, weight: 600, color: mute, align: 'right', font, W, H}));
        if (s.showInfo !== false && st.info) await fx('subtitle', async gx => textBox(gx, s, 'subtitle', st.info, {x: W * .03, y: H * .035, size: H * .03, weight: 700, color: ink, font, W, H}));
        if (s.frame === true || (s.title && s.showTitle !== false)) await overCommon(ctx);
    }
    async function prepLetter(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.need = d.need || '';
        st.img = d.media ? await loadImg(d.media) : null; st.n = clamp(Math.round(num(s.lines) || d.lines || 12), 1, 80); st.caption = d.media?.title || '';
        st.msg = st.err || st.need || (d.sample ? T('Exemple : une lettre inventée.') : T('{n} lignes révélées une à une (réglable).', {n: String(st.n)}));
    }
    async function overLetter(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink');
        if (st.err || st.need) { emptyMsg(g, s, st, W, H, font, ''); await overCommon(ctx); return; }
        const iw = st.img?.naturalWidth || 800, ih = st.img?.naturalHeight || 1000, pad = H * .06, k = Math.min((W - pad * 2) / iw, (H - pad * 2.4) / ih), w = iw * k, h = ih * k, x = (W - w) / 2, y = (H - h) / 2 + H * .02;
        const t = clamp(num(s.top) || .06, 0, .8), b = clamp(num(s.bottom) || .06, 0, .8), n = st.n, lh = (1 - t - b) / n, prog = clamp(easeP(s, p) / .95, 0, 1) * n, kk = Math.min(n - 1, Math.floor(prog)), u = prog - kk;
        await fx('paper', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'paper'); withAlpha(gx, elOp(c), () => { gx.fillStyle = colOr(c.color, C(s, 'paper')); rrect(gx, x - pad * .3, y - pad * .3, w + pad * .6, h + pad * .6, corner(c, 'carre', H)); gx.fill(); if (c.stroke) { gx.strokeStyle = c.stroke; gx.lineWidth = 2; gx.stroke(); } }); return {x: x - pad * .3, y: y - pad * .3, w: w + pad * .6, h: h + pad * .6}; }));
        let pen = [x, y];
        await fx('scan', async gx => inCam(gx, s, p, W, H, () => {
            const c = elc(s, 'scan');
            gx.save(); gx.beginPath();
            if (t > 0) gx.rect(x, y, w, h * t + 1); // le haut (en-tête) d'un coup
            for (let i = 0; i <= kk; i++) { const fr = i < kk ? 1 : u, ly = y + h * (t + i * lh); gx.moveTo(x, ly); const xr = x + w * fr; for (let yy = 0; yy <= 1.0001; yy += .25) gx.lineTo(xr + Math.sin((i * 7 + yy * 5)) * w * .004 * (fr < 1 ? 1 : 0), ly + h * lh * yy); gx.lineTo(x, ly + h * lh); gx.closePath(); if (i === kk) pen = [xr, ly + h * lh * .65]; }
            if (prog >= n - 1e-6) gx.rect(x, y, w, h);
            gx.clip();
            withAlpha(gx, elOp(c), () => { if (st.img) gx.drawImage(st.img, x, y, w, h); else { gx.strokeStyle = colOr(c.color, '#26324a'); gx.lineWidth = Math.max(1, H / 500); for (let i = 0; i < n; i++) { const ly = y + h * (t + (i + .6) * lh); gx.beginPath(); for (let xx = x + w * .06; xx < x + w * (i === n - 1 ? .5 : .94); xx += 3) gx.lineTo(xx, ly + Math.sin(xx * .7 + i * 2) * h * lh * .12 + Math.sin(xx * .13) * h * lh * .08); gx.stroke(); } } });
            gx.restore(); return {x, y, w, h};
        }));
        if (prog < n - 1e-6) await fx('quill', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'quill'), r = H * .03 * elSize(c), wob = Math.sin(p * 900) * r * .12; withAlpha(gx, elOp(c), () => mark(gx, c.shape || 'icone', pen[0] + r * .4, pen[1] - r * .7 + wob, r, colOr(c.color, ink), c.stroke || '', s.icon || '🪶')); return {x: pen[0] - r, y: pen[1] - r * 2, w: r * 2.4, h: r * 2.4}; }));
        if (st.caption && s.showInfo !== false) await fx('subtitle', async gx => textBox(gx, s, 'subtitle', st.caption, {x: W / 2, y: H - H * .045, size: H * .026, weight: 500, color: C(s, 'mute'), align: 'center', font, W, H}));
        await overCommon(ctx);
    }

    /* ═════════════════ 🔍 Du monde au village ═════════════════ */
    const STAGES = {monde: 'Le monde', france: 'La France', departement: 'Le département', village: 'Le village', maison: 'La maison', photo: 'La photo'};
    const mercN = (lon, lat) => { const s2 = Math.sin(clamp(lat, -85, 85) * PI / 180); return [(lon + 180) / 360, .5 - Math.log((1 + s2) / (1 - s2)) / (4 * PI)]; };
    async function prepZoom(s, st, W, H, onStep) {
        const d = await dataOf(s); st.err = d.error || ''; st.pl = d.place || null; st.photo = d.photo ? await loadImg(d.photo) : null; st.photoTitle = d.photo?.title || '';
        st.stages = String(s.stages || 'monde,france,departement,village,maison,photo').split(/[,;\s]+/).filter(x => STAGES[x]).filter(x => x !== 'photo' || st.photo);
        if (!st.stages.length) st.stages = ['monde', 'village'];
        st.msg = st.err || (d.sample ? T('Exemple : Tulle (Corrèze).') : st.pl ? T('{p} : {n} étapes.', {p: st.pl.name, n: String(st.stages.length)}) : '');
        if (!st.pl) return;
        const o = mercN(st.pl.lon, st.pl.lat), K = 1e6; st.o = o; // les tracés en coordonnées autour du lieu (précis au plus près)
        const GC = ext.diagramCartes, wait = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(() => r(null), ms))]);
        const toPath = (zones, pick) => { if (typeof Path2D === 'undefined') return null; const P2 = new Path2D(); zones.forEach(z => { if (pick && !pick(z)) return; (z.polys || []).forEach(pp => pp.forEach(r => { if (!r || r.length < 6) return; for (let i = 0; i < r.length; i += 2) { const m = mercN(r[i], r[i + 1]), X = (m[0] - o[0]) * K, Y = (m[1] - o[1]) * K; if (i) P2.lineTo(X, Y); else P2.moveTo(X, Y); } P2.closePath(); })); }); return P2; };
        const bbOf = (zones, pick) => { let b = null; zones.forEach(z => { if (pick && !pick(z)) return; const bb = z.bbox; if (!bb) return; const a = mercN(bb[0], bb[3]), c = mercN(bb[2], bb[1]); b = b ? [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])] : [a[0], a[1], c[0], c[1]]; }); return b; };
        st.views = {}; const around = sp => [o[0] - sp, o[1] - sp, o[0] + sp, o[1] + sp];
        st.views.monde = [mercN(-170, 78)[0], mercN(-170, 78)[1], mercN(190, -58)[0], mercN(190, -58)[1]];
        st.views.france = [...mercN(-5.2, 51.2), ...mercN(9.6, 41.3)];
        st.views.departement = around(.004); st.views.village = around(.0004); st.views.maison = around(.00002); st.views.photo = around(.00002);
        if (GC?.load) {
            onStep?.(T('Lecture des fonds de carte…'));
            const world = await wait(GC.load('monde-110m').catch(() => null), 12000); if (world?.zones) st.world = toPath(world.zones);
            const fr = /^(france|fr)?$/i.test(String(st.pl.country || '').trim()) || /^\d[\dAB]$/.test(st.pl.dep || '');
            if (fr && st.stages.includes('departement')) { const deps = await wait(GC.load('fr-departements').catch(() => null), 12000); if (deps?.zones) { const dep = String(st.pl.dep || '').padStart(2, '0'), pick = z => z.id === dep || z.id === String(Number(dep)); st.deps = toPath(deps.zones); st.dep = toPath(deps.zones, pick); st.depName = deps.zones.find(pick)?.name || ''; const b = bbOf(deps.zones, pick); if (b) st.views.departement = b; } }
            if (fr && st.stages.includes('village') && st.pl.insee) { const com = await wait(GC.load('fr-communes').catch(() => null), 20000); if (com?.zones) { const pick = z => z.id === st.pl.insee; st.com = toPath(com.zones, pick); const b = bbOf(com.zones, pick); if (b) { const pad = (b[2] - b[0]) * .25; st.views.village = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; } } }
        }
        st.K = K;
    }
    /** la vue de l'instant : entre deux étapes, le centre glisse et l'échelle change en continu (logarithmique) */
    function zoomAt(s, st, p) {
        const L = st.stages, n = L.length, x = easeP(s, p) * Math.max(1, n - 1), k = Math.min(n - 1, Math.floor(x)), hold = clamp(num(s.hold) || .3, 0, .9), u = k >= n - 1 ? 0 : sm(clamp((x - k - hold / 2) / (1 - hold), 0, 1));
        const A0 = st.views[L[k]], B0 = st.views[L[Math.min(n - 1, k + 1)]];
        const cA = [(A0[0] + A0[2]) / 2, (A0[1] + A0[3]) / 2], cB = [(B0[0] + B0[2]) / 2, (B0[1] + B0[3]) / 2], sA = Math.max(A0[2] - A0[0], A0[3] - A0[1]), sB = Math.max(B0[2] - B0[0], B0[3] - B0[1]);
        const sp = Math.exp(lerp(Math.log(sA), Math.log(sB), u)), w = Math.abs(Math.log(sA) - Math.log(sB)) > 1e-6 ? (Math.log(sA) - Math.log(sp)) / (Math.log(sA) - Math.log(sB)) : u;
        return {k, u, stage: u < .5 ? L[k] : L[k + 1], c: [lerp(cA[0], cB[0], w), lerp(cA[1], cB[1], w)], span: sp, photoK: L[k + 1] === 'photo' ? u : L[k] === 'photo' ? 1 : 0, houseK: clamp(Math.max(L[k] === 'maison' || L[k] === 'photo' ? 1 : 0, L[k + 1] === 'maison' ? u : 0), 0, 1)};
    }
    async function overZoom(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink');
        if (!st.pl) { emptyMsg(g, s, st, W, H, font, T('Aucun lieu placé.')); await overCommon(ctx); return; }
        const Z = zoomAt(s, st, p), scale = Math.min(W, H) * .9 / Z.span, tx = W / 2 - (Z.c[0] - st.o[0]) * st.K * scale / st.K, ty = H / 2 - (Z.c[1] - st.o[1]) * st.K * scale / st.K, k2 = scale / st.K;
        const P = (mx, my) => [tx + (mx - st.o[0]) * scale, ty + (my - st.o[1]) * scale], pin = P(st.o[0], st.o[1]);
        await fx('map', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'map'), land = colOr(c.color, C(s, 'panel')), coast = colOr(c.stroke, C(s, 'line'));
            withAlpha(gx, elOp(c), () => { gx.save(); gx.translate(tx, ty); gx.scale(k2, k2); const lw = Math.max(.6, H / 700) / k2;
                if (st.world) { gx.fillStyle = land; gx.fill(st.world, 'evenodd'); gx.strokeStyle = coast; gx.lineWidth = lw; gx.stroke(st.world); }
                if (st.deps && Z.span < .02) { gx.globalAlpha *= clamp((.02 - Z.span) / .01, 0, 1); gx.strokeStyle = coast; gx.lineWidth = lw * .7; gx.stroke(st.deps); gx.globalAlpha = elOp(c); }
                if (st.dep) { gx.fillStyle = C(s, 'accent'); gx.globalAlpha = elOp(c) * clamp((.03 - Z.span) / .02, 0, .35); gx.fill(st.dep, 'evenodd'); gx.globalAlpha = elOp(c); }
                if (st.com && Z.span < .003) { gx.fillStyle = C(s, 'accent'); gx.globalAlpha = elOp(c) * .45; gx.fill(st.com, 'evenodd'); gx.globalAlpha = elOp(c); gx.strokeStyle = C(s, 'accent'); gx.lineWidth = lw * 2; gx.stroke(st.com); }
                gx.restore(); }); return {x: 0, y: 0, w: W, h: H}; }));
        if (Z.houseK > 0) await fx('house', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'house'), r = H * .12 * elSize(c) * sm(Z.houseK); withAlpha(gx, elOp(c) * sm(Z.houseK) * (1 - Z.photoK), () => { if (c.shape && c.shape !== 'icone') mark(gx, c.shape, pin[0], pin[1], r * .6, colOr(c.color, C(s, 'accent')), c.stroke || ''); else mark(gx, 'icone', pin[0], pin[1], r, colOr(c.color, ink), '', s.icon || '🏠'); }); return {x: pin[0] - r, y: pin[1] - r, w: 2 * r, h: 2 * r}; }));
        else await fx('pin', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'pin'), r = H * .014 * elSize(c), col = colOr(c.color, C(s, 'accent')); withAlpha(gx, elOp(c), () => { glowOn(gx, s, col, r * 2); mark(gx, c.shape || 'rond', pin[0], pin[1], r, col, c.stroke || '#ffffff'); glowOff(gx); gx.strokeStyle = col; gx.lineWidth = Math.max(1, r * .25); gx.beginPath(); gx.arc(pin[0], pin[1], r * (2 + (p * 40 % 1) * 2), 0, 2 * PI); gx.globalAlpha *= 1 - (p * 40 % 1); gx.stroke(); }); return {x: pin[0] - r * 2, y: pin[1] - r * 2, w: r * 4, h: r * 4}; }));
        if (st.photo && Z.photoK > 0) await fx('photo', async gx => { const c = elc(s, 'photo'), iw = st.photo.naturalWidth, ih = st.photo.naturalHeight, kk = Math.min(W * .8 / iw, H * .7 / ih) * (.6 + .4 * sm(Z.photoK)) * elSize(c), w = iw * kk, h = ih * kk; let [x, y] = placed(c, (W - w) / 2, (H - h) / 2, w, h, W, H);
            withAlpha(gx, elOp(c) * sm(Z.photoK), () => { const m = H * .012; gx.fillStyle = colOr(c.color, '#ffffff'); rrect(gx, x - m, y - m, w + 2 * m, h + 2 * m, corner(c, 'carre', H)); gx.fill(); gx.drawImage(st.photo, x, y, w, h); if (c.stroke) { gx.strokeStyle = c.stroke; gx.lineWidth = 2; gx.stroke(); } }); return {x, y, w, h}; });
        const lab = Z.stage === 'departement' ? (st.depName || st.pl.county || T(STAGES.departement)) : Z.stage === 'village' ? st.pl.name : Z.stage === 'photo' ? (st.photoTitle || st.pl.name) : T(STAGES[Z.stage]);
        await fx('label', async gx => textBox(gx, s, 'label', lab, {x: W * .03, y: H * .86, size: H * .06, weight: 800, color: ink, italic: !!lookOf(s).serif, font, W, H}));
        await overCommon(ctx);
    }

    /* ═════════════════ 🧶 Deux familles se rejoignent ═════════════════ */
    async function prepCouple(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.d = d;
        st.G = clamp(Math.round(num(s.gens) || d.gens || 3), 1, 5);
        st.keys = ['a', 'b', 'thread']; st.colOf = palette(s, st.keys, {a: lookOf(s).pal[1], b: lookOf(s).pal[0], thread: '#e05252'}); st.keyLabel = k => (k === 'a' ? T('Première famille') : k === 'b' ? T('Seconde famille') : T('Le fil du mariage'));
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : T('{a} et {b} : {n} ancêtres en tout.', {a: d.surnames?.[0] || '?', b: d.surnames?.[1] || '?', n: fmtN(Math.max(0, (d.a || []).length + (d.b || []).length - 2))}));
    }
    /** les boîtes d'un arbre (ancêtres vers le haut) : centre x de la personne, largeur disponible */
    function treeNodes(list, G, cx, half, top, bot) {
        const out = []; (list || []).forEach(([sosa, n, y, h]) => { const gn = genOf(sosa); if (gn > G) return; const k = sosa - 2 ** gn, per = 2 ** gn, w = half * 2 / per; out.push({sosa, n: String(n || ''), y: String(y || ''), h: !!h, gn, x: cx - half + (k + .5) * w, yy: lerp(bot, top, G ? gn / G : 0), w}); }); return out;
    }
    async function overCouple(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx, {titleAlign: 'center'});
        if (st.err) { emptyMsg(g, s, st, W, H, font, ''); return; }
        const top = Math.max(below + H * .1, H * .2), bot = H * .66, ep = easeP(s, p), grow = clamp(ep / .62, 0, 1) * (st.G + 1), thr = clamp((ep - .62) / .26, 0, 1);
        const A0 = treeNodes(st.d.a, st.G, W * .27, W * .22, top, bot), B0 = treeNodes(st.d.b, st.G, W * .73, W * .22, top, bot), nc = elc(s, 'cells'), ec = elc(s, 'lines'), lc = elc(s, 'labels');
        const vis = nd => clamp(grow - nd.gn, 0, 1);
        await fx('lines', async gx => inCam(gx, s, p, W, H, () => { const lw = Math.max(1, H / 500) * elSize(ec); gx.lineWidth = lw; gx.setLineDash(dashOf(ec, 'plein', lw));
            [[A0, 'a'], [B0, 'b']].forEach(([L, side]) => L.forEach(nd => { if (nd.sosa === 1) return; const ch = L.find(x => x.sosa === nd.sosa >> 1); if (!ch) return; const u = vis(nd); if (u <= 0) return; gx.globalAlpha = elOp(ec); gx.strokeStyle = colOr(ec.color, st.colOf(side)); gx.beginPath(); const mx = lerp(ch.x, nd.x, sm(u)), my = lerp(ch.yy, nd.yy, sm(u)); gx.moveTo(ch.x, ch.yy); gx.lineTo(ch.x, (ch.yy + my) / 2); gx.lineTo(mx, (ch.yy + my) / 2); gx.lineTo(mx, my); gx.stroke(); }));
            gx.setLineDash([]); gx.globalAlpha = 1; return {x: W * .04, y: top, w: W * .92, h: bot - top}; }));
        const boxW = Math.min(W * .2, W * .44 / Math.max(1, 2 ** Math.min(st.G, 3))), boxH = H * .07 * elSize(nc);
        await fx('cells', async gx => inCam(gx, s, p, W, H, () => { [[A0, 'a'], [B0, 'b']].forEach(([L, side]) => L.forEach(nd => { const u = vis(nd); if (u <= 0) return; const w = Math.min(boxW, nd.w * .92), x = nd.x - w / 2, y = nd.yy - boxH / 2; gx.globalAlpha = elOp(nc) * sm(u); gx.fillStyle = colOr(nc.color, nd.h ? C(s, 'line') : st.colOf(side)); rrect(gx, x, y, w, boxH, corner(nc, 'carre', H)); gx.fill(); gx.strokeStyle = colOr(nc.stroke, C(s, 'bg')); gx.lineWidth = Math.max(1, H / 500); gx.setLineDash(dashOf(nc, 'plein', 1)); gx.stroke(); gx.setLineDash([]); })); gx.globalAlpha = 1; return {x: W * .04, y: top - boxH, w: W * .92, h: bot - top + boxH * 2}; }));
        await fx('labels', async gx => inCam(gx, s, p, W, H, () => { const txtCol = lookOf(s) === LOOKS.light ? '#ffffff' : '#111111'; [A0, B0].forEach(L => L.forEach(nd => { const u = vis(nd); if (u < .5) return; const w = Math.min(boxW, nd.w * .92), sz = Math.min(boxH * .34, H * .024); gx.globalAlpha = elOp(lc) * sm((u - .5) * 2);
            label(gx, s, lc, nd.h ? '?' : (w > H * .25 ? nd.n : nd.n.split(' ').slice(-1)[0] || nd.n), nd.x, nd.yy - (nd.y && !nd.h ? sz * .45 : 0), {size: sz, weight: 700, color: txtCol, align: 'center', base: 'middle', font, max: w * .92}); if (nd.y && !nd.h) label(gx, s, lc, nd.y, nd.x, nd.yy + sz * .7, {size: sz * .75, color: txtCol, align: 'center', base: 'middle', font, max: w * .92}); })); gx.globalAlpha = 1; return {x: W * .04, y: top - boxH, w: W * .92, h: bot - top + boxH * 2}; }));
        // le fil du mariage : de l'un à l'autre, en une courbe qui descend puis remonte
        const a1 = A0.find(x => x.sosa === 1), b1 = B0.find(x => x.sosa === 1);
        if (a1 && b1 && thr > 0) {
            const mid = [(a1.x + b1.x) / 2, bot + H * .17], qx = (u, P0, P1, P2) => (1 - u) ** 2 * P0 + 2 * (1 - u) * u * P1 + u * u * P2;
            await fx('thread', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'thread'), lw = Math.max(2, H / 220) * elSize(c), col = colOr(c.color, st.colOf('thread')); withAlpha(gx, elOp(c), () => { gx.strokeStyle = col; gx.lineWidth = lw; gx.lineCap = 'round'; gx.setLineDash(dashOf(c, 'plein', lw)); glowOn(gx, s, col, lw * 2);
                gx.beginPath(); const n = 40; for (let i = 0; i <= n * thr; i++) { const u = i / n, x = qx(u, a1.x, mid[0], b1.x), y = qx(u, a1.yy + boxH / 2, mid[1] + H * .05, b1.yy + boxH / 2); if (i) gx.lineTo(x, y); else gx.moveTo(x, y); } gx.stroke(); glowOff(gx); gx.setLineDash([]); }); return {x: a1.x, y: a1.yy, w: b1.x - a1.x, h: mid[1] - a1.yy + H * .05}; }));
            if (thr >= .98) await fx('knot', async gx => inCam(gx, s, p, W, H, () => { const c = elc(s, 'knot'), r = H * .035 * elSize(c), k = sm(clamp((ep - .86) / .06, 0, 1)); withAlpha(gx, elOp(c) * k, () => mark(gx, c.shape || 'icone', mid[0], mid[1] + H * .025, r * (.6 + .4 * k), colOr(c.color, st.colOf('thread')), c.stroke || '', s.icon || '💍')); return {x: mid[0] - r, y: mid[1] - r, w: 2 * r, h: 2 * r}; }));
            const info = [st.d.year ? T('Mariage en {y}', {y: String(st.d.year)}) : T('Mariage'), st.d.place || '', st.d.kids ? T('{n} enfants', {n: String(st.d.kids)}) : ''].filter(Boolean).join(' · ');
            if (thr >= .98) await fx('info', async gx => withAlpha(gx, sm(clamp((ep - .88) / .06, 0, 1)), () => textBox(gx, s, 'info', info, {x: W / 2, y: mid[1] + H * .08, size: H * .032, weight: 600, color: ink, align: 'center', font, W, H})));
        }
        await fx('surnames', async gx => { const c = elc(s, 'surnames'), sz = H * .05 * elSize(c), sn = st.d.surnames || []; withAlpha(gx, elOp(c) * sm(clamp(grow, 0, 1)), () => { label(gx, s, c, sn[0] || '', W * .27, top - H * .06, {size: sz, weight: 800, color: colOr(c.color, st.colOf('a')), align: 'center', font, max: W * .44}); label(gx, s, c, sn[1] || '', W * .73, top - H * .06, {size: sz, weight: 800, color: colOr(c.color, st.colOf('b')), align: 'center', font, max: W * .44}); }); return {x: W * .05, y: top - H * .06 - sz, w: W * .9, h: sz * 1.2}; });
    }

    /* ═════════════════ 🧮 Les chiffres qui montent ═════════════════ */
    const COUNTERS = {people: ['personnes', '👤'], surnames: ['noms de famille', '🔤'], places: ['lieux', '📍'], events: ['événements', '📅'], acts: ['actes transcrits', '📜'], media: ['images', '🖼'], oldest: ['l’ancêtre le plus ancien', '⏳'], gens: ['générations', '🌳'], couples: ['couples', '💍'], men: ['hommes', '♂'], women: ['femmes', '♀']};
    async function prepCount(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.stats = d.stats || {};
        st.list = String(s.counters || 'people,surnames,places,gens,oldest,acts').split(/[,;\s]+/).filter(k => COUNTERS[k] && Number.isFinite(Number(st.stats[k]))).slice(0, 8);
        st.keys = ['men', 'women']; st.colOf = palette(s, st.keys, {men: lookOf(s).pal[1], women: lookOf(s).pal[0]}); st.keyLabel = k => (k === 'men' ? T('Hommes') : T('Femmes'));
        st.msg = st.err || (d.sample ? T('Exemple : des chiffres inventés.') : T('{n} chiffres.', {n: String(st.list.length)}));
    }
    /** un nombre qui défile (rouleau de chiffres) */
    function rollNumber(gx, str, x, y, sz, col, u, font, align) {
        gx.font = font; const w = gx.measureText(str).width, cw = w / Math.max(1, str.length); let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
        gx.save(); gx.beginPath(); gx.rect(cx - sz * .1, y - sz * 1.02, w + sz * .2, sz * 1.25); gx.clip(); gx.fillStyle = col; gx.textAlign = 'center';
        [...str].forEach((ch, i) => { const d = Number(ch); if (!/\d/.test(ch)) { gx.fillText(ch, cx + cw * (i + .5), y); return; } const turns = (str.length - i) * 1.3, pos = d + 10 * Math.floor(turns) * (1 - u), frac = pos % 1, dig = Math.floor(pos) % 10; gx.fillText(String(dig), cx + cw * (i + .5), y + frac * sz * 1.1); gx.fillText(String((dig + 9) % 10), cx + cw * (i + .5), y + (frac - 1) * sz * 1.1); });
        gx.restore(); gx.textAlign = 'left'; return w;
    }
    async function overCount(ctx) {
        const {g, s, st, p, W, H, font, fx} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        const below = await overCommon(ctx, {titleAlign: 'center'});
        if (!st.list?.length) { emptyMsg(g, s, st, W, H, font, T('Aucun chiffre.')); return; }
        const n = st.list.length, perRow = Math.min(n, W > H ? 3 : 2), rows = Math.ceil(n / perRow), grid = s.grid !== false, areaB = grid ? H * .56 : H * .9, top = Math.max(below + H * .02, H * .13), rh = (areaB - top) / rows, ep = easeP(s, p), stg = clamp(num(s.stagger) ?? .08, 0, .2), rollD = clamp(num(s.roll) || .45, .1, .9);
        const nc = elc(s, 'numbers'), lc = elc(s, 'labels'), sz = Math.min(rh * .5, W / perRow * .22) * elSize(nc);
        await fx('numbers', async gx => { withAlpha(gx, elOp(nc), () => st.list.forEach((k, i) => { const cx = W * ((i % perRow) + .5) / perRow, cy = top + Math.floor(i / perRow) * rh + rh * .55, u = sm(clamp((ep - i * stg) / rollD, 0, 1)), v = Number(st.stats[k]) || 0;
            const str = k === 'oldest' ? String(Math.round(v)) : fmtN(v); rollNumber(gx, u > 0 ? str : str.replace(/\d/g, '0'), cx, cy, sz, colOr(nc.color, i % 2 ? C(s, 'accent') : ink), u, `${ital(nc) ? 'italic ' : ''}${elWeight(nc, 800)} ${sz}px ${fontOf(s, nc, font)}`, 'center'); })); return {x: 0, y: top, w: W, h: areaB - top}; });
        await fx('labels', async gx => { withAlpha(gx, elOp(lc), () => st.list.forEach((k, i) => { const cx = W * ((i % perRow) + .5) / perRow, cy = top + Math.floor(i / perRow) * rh + rh * .55; label(gx, s, lc, `${s.icons !== false ? COUNTERS[k][1] + ' ' : ''}${T(COUNTERS[k][0])}`, cx, cy + sz * .55, {size: Math.max(H * .016, sz * .28), weight: 500, color: mute, align: 'center', base: 'top', font, max: W / perRow * .92}); })); return {x: 0, y: top, w: W, h: areaB - top}; });
        if (!grid) return;
        // la grille d'icônes : une par n personnes, hommes puis femmes, elle se remplit
        const men = Number(st.stats.men) || 0, women = Number(st.stats.women) || 0, tot = men + women || Number(st.stats.people) || 0, per = Math.max(1, Number(s.per) || Math.ceil(tot / 100)), cells = Math.min(400, Math.ceil(tot / per)), mc = Math.round(men / per);
        const dc = elc(s, 'dots'), gTop = areaB + H * .04, gH = H * .94 - gTop - H * .05, cols = Math.max(10, Math.ceil(Math.sqrt(cells * (W * .9) / gH))), cw = W * .9 / cols, r = Math.min(cw, gH / Math.ceil(cells / cols)) * .38 * elSize(dc), fill = sm(clamp((ep - .15) / .7, 0, 1)) * cells;
        await fx('dots', async gx => inCam(gx, s, p, W, H, () => { for (let i = 0; i < cells; i++) { const x = W * .05 + (i % cols + .5) * cw, y = gTop + (Math.floor(i / cols) + .5) * Math.min(cw, gH / Math.ceil(cells / cols)), on = i < fill; gx.globalAlpha = elOp(dc) * (on ? 1 : .18); mark(gx, dc.shape || 'icone', x, y, r, colOr(dc.color, i < mc ? st.colOf('men') : st.colOf('women')), dc.stroke || '', s.icon || '👤'); } gx.globalAlpha = 1; return {x: W * .05, y: gTop, w: W * .9, h: gH}; }));
        await fx('count', async gx => textBox(gx, s, 'count', T('1 icône = {n} personne(s)', {n: fmtN(per)}), {x: W / 2, y: H * .945, size: H * .022, weight: 500, color: mute, align: 'center', font, W, H}));
    }

    /* ═════════════════ 📰 Le bandeau d'histoire ═════════════════ */
    async function prepTicker(s, st) {
        const d = await dataOf(s); st.err = d.error || ''; st.who = d.person || null; st.ev = (d.events || []).map(e => ({y: Number(e[0]), t: String(e[1] || ''), pl: String(e[2] || '')}));
        const meta = new Map((d.cats || []).map(([k, i, l, c]) => [k, {icon: i, label: l, color: c}])), only = String(s.cats || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean);
        st.hist = (d.history || []).map(h => ({y: Number(h[0]), y2: Number(h[1]), cat: String(h[2] || ''), t: String(h[3] || '')})).filter(h => !only.length || only.includes(h.cat));
        st.keys = [...new Set(st.hist.map(h => h.cat))]; const given = {}; meta.forEach((m, k) => { given[k] = m.color; }); st.colOf = palette(s, st.keys, given); st.keyLabel = k => T(meta.get(k)?.label || k); st.icon = k => meta.get(k)?.icon || '•';
        if (st.who) { s._from = st.who.b; s._to = st.who.d; }
        st.msg = st.err || (d.sample ? T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.') : st.who ? T('{n} : {h} grands événements pendant sa vie.', {n: st.who.name, h: String(st.hist.length)}) : '');
    }
    async function overTicker(ctx) {
        const {g, s, st, p, W, H, font, fx, local} = ctx, ink = C(s, 'ink'), mute = C(s, 'mute');
        if (!st.who) { emptyMsg(g, s, st, W, H, font, T('Aucune vie choisie.')); await overCommon(ctx); return; }
        const b = st.who.b, d = Math.max(st.who.d, b + 1), Y = lerp(b, d, easeP(s, p)), age = Math.max(0, Math.floor(Y - b)), x0 = W * .06, x1 = W * .94, by = H * .52, X = y => x0 + (y - b) / (d - b) * (x1 - x0);
        const below = await overCommon(ctx);
        await fx('name', async gx => textBox(gx, s, 'name', s.nameText || st.who.name, {x: W * .06, y: Math.max(below, H * .12), size: H * .07, weight: 800, color: ink, italic: !!lookOf(s).serif, font, W, H}));
        await fx('year', async gx => textBox(gx, s, 'year', String(Math.floor(Y)), {x: W * .94, y: H * .12, size: H * .13, weight: 300, color: C(s, 'accent'), align: 'right', font, W, H}));
        await fx('count', async gx => textBox(gx, s, 'count', age ? T('{n} ans', {n: String(age)}) : T('naissance'), {x: W * .94, y: H * .29, size: H * .04, weight: 600, color: mute, align: 'right', font, W, H}));
        await fx('bar', async gx => { const c = elc(s, 'bar'), h = H * .018 * elSize(c), col = colOr(c.color, C(s, 'accent')); withAlpha(gx, elOp(c), () => { gx.fillStyle = colOr(c.stroke, C(s, 'line')); rrect(gx, x0, by - h / 2, x1 - x0, h, corner(c, 'rond', H)); gx.fill(); gx.fillStyle = col; glowOn(gx, s, col, h); rrect(gx, x0, by - h / 2, Math.max(h, X(Y) - x0), h, corner(c, 'rond', H)); gx.fill(); glowOff(gx); label(gx, s, elc(s, 'labels'), String(b), x0, by + h * 2.4, {size: H * .022, color: mute, font}); label(gx, s, elc(s, 'labels'), String(st.who.d), x1, by + h * 2.4, {size: H * .022, color: mute, align: 'right', font}); }); return {x: x0, y: by - h, w: x1 - x0, h: h * 3}; });
        await fx('labels', async gx => { const c = elc(s, 'labels'), sz = H * .024; let lastX = -1e9, lane = 0; st.ev.forEach(e => { if (e.y > Y || e.y < b) return; const x = X(e.y); lane = x - lastX < W * .16 ? (lane + 1) % 3 : 0; lastX = x; const k = clamp((Y - e.y) / 2, 0, 1); gx.globalAlpha = elOp(c) * sm(k * 2); mark(gx, 'rond', x, by, H * .009, C(s, 'accent')); label(gx, s, c, `${e.y} · ${T(e.t)}${e.pl ? ' · ' + e.pl : ''}`, x, by - H * .04 - lane * sz * 1.3, {size: sz, weight: 600, color: ink, align: x > W * .7 ? 'right' : 'left', font, max: W * .34}); }); gx.globalAlpha = 1; return {x: x0, y: by - H * .14, w: x1 - x0, h: H * .14}; });
        // le bandeau : les événements à la suite ; ce qui commence à l'année montrée passe sous le repère
        const bc = elc(s, 'band'), bh = H * .1 * elSize(bc), bY = H - bh - H * .05, tc = elc(s, 'ticker'), tsz = bh * .42;
        await fx('band', async gx => { withAlpha(gx, elOp(bc), () => { gx.fillStyle = colOr(bc.color, C(s, 'panel')); rrect(gx, 0, bY, W, bh, corner(bc, 'carre', H)); gx.fill(); if (bc.stroke) { gx.fillStyle = bc.stroke; gx.fillRect(0, bY, W, Math.max(2, H * .004)); } }); return {x: 0, y: bY, w: W, h: bh}; });
        if (st.hist.length) await fx('ticker', async gx => {
            gx.font = `${ital(tc) ? 'italic ' : ''}${elWeight(tc, 600)} ${tsz * elSize(tc)}px ${fontOf(s, tc, font)}`;
            let x = 0; const items = st.hist.map(h => { const t = `${s.icons !== false ? st.icon(h.cat) + ' ' : ''}${h.y}${h.y2 > h.y ? '–' + h.y2 : ''} · ${h.t}`, w = gx.measureText(t).width + tsz * 2.5, it = {h, t, x, w}; x += w; return it; });
            const mk = W * clamp(num(s.marker) || .3, .05, .95), drift = (local * clamp(pv(s, 'tickSpeed', p, local, 0), 0, 3) * tsz) % Math.max(1, x);
            let off; { const L = items; if (Y <= L[0].h.y) off = L[0].x; else if (Y >= L[L.length - 1].h.y) off = L[L.length - 1].x + Math.min(L[L.length - 1].w, (Y - L[L.length - 1].h.y) * tsz); else { const j = L.findIndex(it => it.h.y > Y), a = L[j - 1], c2 = L[j]; off = lerp(a.x, c2.x, (Y - a.h.y) / Math.max(1e-6, c2.h.y - a.h.y)); } }
            gx.save(); gx.beginPath(); gx.rect(0, bY, W, bh); gx.clip(); gx.textBaseline = 'middle';
            items.forEach(it => { const xx = mk + it.x - off - drift; if (xx > W || xx + it.w < 0) return; const on = it.h.y <= Y && Y <= Math.max(it.h.y2, it.h.y) + 1; gx.globalAlpha = elOp(tc) * (on ? 1 : .7); gx.fillStyle = on ? colOr(tc.color, st.colOf(it.h.cat)) : colOr(tc.color, ink); gx.fillText(it.t, xx, bY + bh / 2); });
            gx.restore(); gx.globalAlpha = 1; return {x: 0, y: bY, w: W, h: bh};
        });
        await fx('marker', async gx => { const c = elc(s, 'marker'), mk = W * clamp(num(s.marker) || .3, .05, .95), lw = Math.max(1, H / 400) * elSize(c); withAlpha(gx, elOp(c), () => { gx.strokeStyle = colOr(c.color, C(s, 'accent')); gx.lineWidth = lw; gx.setLineDash(dashOf(c, 'plein', lw)); gx.beginPath(); gx.moveTo(mk - tsz * .3, bY + bh * .12); gx.lineTo(mk - tsz * .3, bY + bh * .88); gx.stroke(); gx.setLineDash([]); }); return {x: mk - tsz, y: bY, w: tsz, h: bh}; });
    }

    /* ═════════════════ les réglages (Studio : simple d'abord, puis « ⚙️ Réglages avancés ▸ ») ═════════════════ */
    const POPS = [['all', 'Toute la base'], ['anc', 'Les ancêtres de la personne de départ'], ['desc', 'Ses descendants'], ['pat', 'Son côté père'], ['mat', 'Son côté mère']];
    const EASES = [['linear', 'Régulière'], ['inout', 'Douce au début et à la fin'], ['smooth', 'En douceur'], ['out', 'Rapide puis lente']];
    const FIELD_OPTS = [['', '—'], ...Object.entries(FIELDS)];
    const PRO = {
        'src:family': '✓ suit la base : « ↻ Refaire » la relit · ✗ il faut des fiches datées',
        'src:sample': '✓ pour essayer tout de suite · ✗ une famille inventée',
        'implex:mark': '✓ on voit tout de suite qui revient · ✗ une couleur de plus',
        'implex:merge': '✓ un fil relie les deux places du même ancêtre · ✗ plus chargé',
        'implex:off': '✓ très sobre · ✗ l’implexe ne se voit pas',
        'colorBy:side': '✓ côté père et côté mère d’un coup d’œil · ✗ les générations se lisent moins',
        'colorBy:gen': '✓ chaque génération sa couleur · ✗ on ne voit plus les côtés',
        'colorBy:sex': '✓ hommes et femmes · ✗ dit peu de la lignée',
        'sortBy:birth': '✓ la frise se remplit de haut en bas · ✗ les familles se mélangent',
        'sortBy:surname': '✓ chaque nom en bloc · ✗ l’ordre des naissances se perd',
        'layout:rows': '✓ un mois par ligne, très lisible · ✗ prend de la hauteur',
        'layout:weeks': '✓ toute l’année d’un coup d’œil (semaines) · ✗ les jours sont petits',
        'follow:on': '✓ la caméra suit la ligne lue · ✗ on voit moins l’acte entier',
    };
    const proLine = (k, v) => PRO[`${k}:${v}`] || '';
    /** les réglages propres à chaque scène : [simple, avancé] */
    function fieldsOf(s, st, H5) {
        const {SEL, NUM, TOG, COL, TXT} = H5, row = (l, f, pk = '') => [l, f, pk], t = s.type, out = {simple: [], adv: []};
        const who = [row('Qui', SEL('pop', POPS), 'pop')];
        if (t === 'a12fan') { out.simple.push(row('Générations', SEL('gens', [3, 4, 5, 6, 7, 8, 9].map(n => [n, String(n)]))), row('Le même ancêtre deux fois (implexe)', SEL('implex', [['mark', 'Marqué en rouge'], ['merge', 'Relié par un fil'], ['off', 'Pas montré']]), 'implex'), row('Couleurs', SEL('colorBy', [['side', 'Côté père / côté mère'], ['gen', 'Par génération'], ['sex', 'Homme ou femme']]), 'colorBy'));
            out.adv.push(row('Ouverture de l’éventail (degrés)', SEL('fanAngle', [[180, 'Demi-cercle'], [240, 'Trois quarts'], [360, 'Cercle entier']])), row('Taille de l’éventail', NUM('fanSize', .3, 2, .05)), row('Taille du centre', NUM('coreSize', .06, .4, .01)), row('Texte au centre (vide : « Moi »)', TXT('meLabel')), row('Noms dans les cases', TOG('names', true)), row('Cases vides (ancêtres inconnus)', TOG('empty', true)), row('Légende de l’implexe', TOG('legend', true))); }
        if (t === 'a12lives') { out.simple.push(...who, row('Ordre des vies', SEL('sortBy', [['birth', 'Par naissance'], ['death', 'Par décès'], ['surname', 'Par nom'], ['long', 'Les plus longues d’abord']]), 'sortBy'), row('Couleurs', SEL('colorBy', [['one', 'Une seule'], ['surname', 'Par nom de famille'], ['sex', 'Homme ou femme']])));
            out.adv.push(row('Au plus (vies montrées)', NUM('cap', 5, 400, 5)), row('De l’année (vide : automatique)', NUM('from', 1000, 2100, 1)), row('À l’année (vide : automatique)', NUM('to', 1000, 2100, 1)), row('Après le décès, opacité (0 à 1)', NUM('deadOp', 0, 1, .05)), row('Noms des personnes', TOG('names', true))); }
        if (t === 'a12dots') { out.simple.push(...who, row('1er regroupement', SEL('ph1', FIELD_OPTS)), row('2e regroupement', SEL('ph2', FIELD_OPTS)), row('3e regroupement', SEL('ph3', FIELD_OPTS)), row('4e regroupement', SEL('ph4', FIELD_OPTS)), row('Couleur des points selon', SEL('colorField', Object.entries(FIELDS))));
            out.adv.push(row('Groupes au plus (le reste : « Autre »)', NUM('maxGroups', 2, 12, 1)), row('Lieux', SEL('placeLevel', [['commune', 'La commune'], ['dep', 'Le département']])), row('Part du temps pour se déplacer (0 à 1)', NUM('moveFrac', .05, 1, .05)), row('Au plus (points)', NUM('cap', 20, 3000, 10)), row('Nombres sous les groupes', TOG('counts', true)), row(SENS('Légende', 'legend'), TOG('legend', true)), row('Icône (forme « Icône »)', TXT('icon'))); }
        if (t === 'a12flow') { out.simple.push(...who, row('1re étape', SEL('st1', FIELD_OPTS)), row('2e étape', SEL('st2', FIELD_OPTS)), row('3e étape', SEL('st3', FIELD_OPTS)), row('4e étape', SEL('st4', FIELD_OPTS)), row('Couleur des particules selon', SEL('colorField', [['', 'La 2e étape'], ...Object.entries(FIELDS)])));
            out.adv.push(row('Vitesse des particules', NUM('flowSpeed', .1, 5, .1)), row('Groupes au plus par étape', NUM('maxGroups', 2, 10, 1)), row('Lieux', SEL('placeLevel', [['commune', 'La commune'], ['dep', 'Le département']])), row('Au plus (personnes)', NUM('cap', 20, 2000, 10)), row('Icône (forme « Icône »)', TXT('icon'))); }
        if (t === 'a12name') { out.simple.push(row('Le nom (vide : celui de la personne de départ)', TXT('surname')));
            out.adv.push(row('Orthographes écrites à la main (« MAZAUD 1702 baptême ; MAZEAU 1760 mariage »)', TXT('manual')), row('Temps sur chaque forme (0 à 0,9)', NUM('hold', 0, .9, .05)), row('Revenir à la première forme', TOG('loop', true)), row('Formes en bas', TOG('names', true))); }
        if (t === 'a12cal') { out.simple.push(...who, row('Le calendrier', SEL('layout', [['rows', 'Un mois par ligne'], ['weeks', 'Par semaines']]), 'layout'), row('Ce qui s’allume (b : naissances, m : mariages, d : décès)', SEL('kinds', [['bmd', 'Naissances, mariages, décès'], ['b', 'Naissances'], ['m', 'Mariages'], ['d', 'Décès'], ['bm', 'Naissances et mariages'], ['bd', 'Naissances et décès']])));
            out.adv.push(row(SENS('Légende', 'legend'), TOG('legend', true))); }
        if (t === 'a12act') { out.adv.push(row('La caméra suit la ligne', TOG('follow', true), 'follow'), row('Zoom sur la ligne', NUM('zoom', .3, 4, .1)), row('Part du haut pour l’image (0,3 à 0,85)', NUM('split', .3, .85, .01)), row('Lignes déjà lues gardées', NUM('history', 0, 6, 1)), row('Part du temps pour écrire une ligne (0,1 à 1)', NUM('typeFrac', .1, 1, .05)),
            row('Lignes égales, même avec des cadres', TOG('evenLines', false)), row('Lignes égales : marge du haut (0 à 0,8)', NUM('top', 0, .8, .01)), row('Marge du bas', NUM('bottom', 0, .8, .01)), row('Marge de gauche', NUM('left', 0, .8, .01)), row('Marge de droite', NUM('right', 0, .8, .01)), row('Décaler toutes les lignes (en lignes)', NUM('shift', -3, 3, .05)), row('Titre de l’acte en haut', TOG('showInfo', true))); }
        if (t === 'a12letter') { out.simple.push(row('Nombre de lignes (vide : celui de la transcription)', NUM('lines', 1, 80, 1)));
            out.adv.push(row('Marge du haut (en-tête d’un coup, 0 à 0,8)', NUM('top', 0, .8, .01)), row('Marge du bas', NUM('bottom', 0, .8, .01)), row('Icône de la plume', TXT('icon')), row('Nom de l’image en bas', TOG('showInfo', true))); }
        if (t === 'a12zoom') { out.simple.push(row('Étapes, dans l’ordre (monde, france, departement, village, maison, photo)', TXT('stages')));
            out.adv.push(row('Temps sur chaque étape (0 à 0,9)', NUM('hold', 0, .9, .05)), row('Icône de la maison', TXT('icon'))); }
        if (t === 'a12couple') { out.simple.push(row('Générations de chaque côté', SEL('gens', [1, 2, 3, 4, 5].map(n => [n, String(n)]))));
            out.adv.push(row('N° de la famille (vide : les parents de la personne de départ)', NUM('family', 0, 1e9, 1)), row('Icône du nœud', TXT('icon'))); }
        if (t === 'a12count') { out.simple.push(...who, row('Les chiffres, dans l’ordre (people, surnames, places, events, acts, media, oldest, gens, couples, men, women)', TXT('counters')), row('Grille d’icônes', TOG('grid', true)));
            out.adv.push(row('Une icône pour (personnes, vide : automatique)', NUM('per', 1, 1e6, 1)), row('Décalage entre les compteurs (0 à 0,2)', NUM('stagger', 0, .2, .01)), row('Durée du défilement (0,1 à 0,9)', NUM('roll', .1, .9, .05)), row('Icônes devant les mots', TOG('icons', true)), row('Icône de la grille', TXT('icon'))); }
        if (t === 'a12ticker') { out.simple.push(row('Sortes d’événements (vide : toutes ; ex. guerre, épidémie, hiver, famine)', TXT('cats')));
            out.adv.push(row('Place du repère (0 à 1)', NUM('marker', .05, .95, .01)), row('Le bandeau défile aussi tout seul (0 à 3)', NUM('tickSpeed', 0, 3, .1)), row('Icônes des sortes', TOG('icons', true)), row('Nom montré (vide : celui de la fiche)', TXT('nameText'))); }
        if (['a12lives', 'a12dots', 'a12flow', 'a12cal', 'a12count'].includes(t) && (s.src || 'family') === 'family') out.adv.push(row('Un seul nom de famille (facultatif)', TXT('surname')));
        return out;
    }
    /** les choix « 1er regroupement… » → la liste de la recette (dots : phases, flux : stages) */
    function syncChain(s) {
        if (s.type === 'a12dots') { const L = ['ph1', 'ph2', 'ph3', 'ph4'].map(k => s[k]).filter(x => FIELDS[x]); if (L.length) s.phases = L.join(','); }
        if (s.type === 'a12flow') { const L = ['st1', 'st2', 'st3', 'st4'].map(k => s[k]).filter(x => FIELDS[x]); if (L.length >= 2) s.stages = L.join(','); }
    }
    const NEEDS_PERSON = ['a12fan', 'a12lives', 'a12dots', 'a12flow', 'a12name', 'a12cal', 'a12zoom', 'a12couple', 'a12count', 'a12ticker'];
    const fmtDay = ms => { try { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; } catch (_) { return ''; } };
    function paneHtml(s, st, ctx, ver) {
        const {fieldHtml, ro} = ctx, F = fieldsOf(s, st, ctx.H);
        const rowH = ([label, f, pk]) => fieldHtml([label, f]) + (pk ? `<small class="a12-pro" data-a12-pro="${esc(f.k)}">${esc(T(proLine(pk, pk === 'follow' ? (s.follow === false ? 'off' : 'on') : String(s[f.k] ?? ''))))}</small>` : '');
        const looks = Object.entries(LOOKS).map(([k, L]) => `<button type="button" class="a12-look${(s.look || 'dark') === k ? ' is-on' : ''}" data-a12-look="${k}" aria-pressed="${(s.look || 'dark') === k}" ${ro ? 'disabled' : ''}><b><i style="background:${L.bg};border-color:${L.accent}"></i>${esc(T(L.label))}</b><small>${esc(T(L.pro))}</small></button>`).join('');
        const t = s.type, fam = (s.src || 'family') === 'family';
        let src = rowH(['D’où viennent les données', ctx.H.SEL('src', [['family', 'Ma base'], ['sample', 'L’exemple (famille inventée)']]), 'src']);
        if (fam && NEEDS_PERSON.includes(t)) src += `<div class="a12-row"><span>${esc(t === 'a12ticker' ? (Number(s.person) > 0 ? T('Une personne choisie') : T('La personne de départ de la base')) : Number(s.root) > 0 ? T('Personne de départ choisie') : T('La personne de départ de la base'))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a12-person="${t === 'a12ticker' ? 'person' : 'root'}">${esc(T('Choisir…'))}</button>${Number(s[t === 'a12ticker' ? 'person' : 'root']) > 0 ? `<button type="button" class="link-button" data-a12-noperson="${t === 'a12ticker' ? 'person' : 'root'}">${esc(T('Celle de la base'))}</button>` : ''}`}</div>`;
        if (fam && t === 'a12act') src += `<div class="a12-row"><span>${esc(st?.info || (Number(s.actId) > 0 ? T('Un acte choisi') : T('Aucun acte choisi')))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a12-act>${esc(T('Choisir…'))}</button>`}</div>`;
        if (fam && t === 'a12letter') src += `<div class="a12-row"><span>${esc(st?.caption || (Number(s.mediaId) > 0 ? T('Une image choisie') : T('Aucune image choisie')))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a12-media>${esc(T('Choisir l’image…'))}</button>`}</div>`;
        if (fam && t === 'a12zoom') src += `<div class="a12-row"><span>${esc(st?.pl?.name || T('Le lieu de naissance de la personne de départ'))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a12-place>${esc(T('Choisir le lieu…'))}</button>`}</div>`;
        const simple = src + F.simple.map(rowH).join('') + rowH(['Titre', ctx.H.TXT('title')]);
        const msg = `<p class="a12-msg" data-a12-msg>${esc(st?.msg || '')}</p>`;
        const badge = st?.at ? `<p class="a12-badge" data-a12-badge><span>${esc(T('données du {d}', {d: fmtDay(st.at)}))}</span> ${ver && st.ver && ver !== st.ver ? `<b class="is-old">${esc(T('↻ à refaire'))}</b>` : `<b>${esc(T('⛓ à jour'))}</b>`}</p>` : '';
        const adv = `<h5>⏱ ${esc(T('Durée et vitesse'))}</h5>${rowH(['Durée (secondes)', ctx.H.NUM('dur', .5, 600, .5)])}${rowH(['Vitesse (×)', ctx.H.NUM('speed', .25, 4, .05)])}${rowH(['Façon d’avancer', ctx.H.SEL('ease', EASES)])}
            <h5>🎨 ${esc(T('Couleurs et lettres'))}</h5>${[['Fond', 'bg'], ['Textes', 'ink'], ['Petits textes', 'mute'], ['Couleur vive', 'accent'], ['Traits et cases vides', 'line'], ['Panneaux', 'panel'], ['Papier', 'paper']].map(([l, k]) => rowH([l, ctx.H.COL(k)])).join('')}
            ${rowH(['Lueur (0 à 1)', ctx.H.NUM('glow', 0, 1, .05)])}${rowH(['Police de tous les textes', {k: 'fontKey', type: 'font'}])}${rowH(['Sous-titre', ctx.H.TXT('subtitle')])}${rowH(['Cadre autour de l’image', ctx.H.TOG('frame', false)])}
            <h5>⚙️ ${esc(T('Cette scène'))}</h5>${F.adv.map(rowH).join('')}
            <p class="muted a12-hint">${esc(T('Police, taille, graisse, italique, couleur, place, forme des points, trait, coins de chaque élément : « ✎ Personnaliser chaque élément » en haut. Chaque élément s’anime aussi avec des points ◆ (lueur, ombre, mouvement).'))}</p>`;
        return `<h4>✨ ${esc(T('Allure'))}</h4><div class="a12-looks" role="group" aria-label="${esc(T('Allure'))}">${looks}</div>
            <h4>📍 ${esc(T('Données'))}</h4>${simple}${msg}${badge}<button type="button" class="button small secondary" data-a12-redo title="${esc(T('Relit la base : tes réglages (couleurs, textes, caméra, points ◆) sont gardés.'))}">↻ ${esc(T('Refaire avec les données'))}</button>
            <details class="an-sec a12-adv"${advOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${adv}</details>`;
    }
    let advOpen = false, verNow = '', verAt = 0;
    async function currentVer() { if (!A()?.api) return ''; if (Date.now() - verAt < 4000) return verNow; try { const r = await A().api('as12_ver'); verNow = r?.ver || ''; verAt = Date.now(); } catch (_) {} return verNow; }
    /** le panneau de la scène dans le Studio (host : la place prévue ; ctx : fieldHtml, ro, changed, draw, H) */
    async function pane(host, s, ctx) {
        const paint = (st, ver) => { const y = host.closest('[data-an-pane]')?.scrollTop; host.innerHTML = paneHtml(s, st, ctx, ver); if (y !== undefined && host.closest('[data-an-pane]')) host.closest('[data-an-pane]').scrollTop = y; };
        const R = RN(), stOf = async () => { const [W, H] = R.sizeOf('16:9', 360); try { return await R.prepare(s, W, H); } catch (_) { return null; } };
        const repaint = () => Promise.all([stOf(), currentVer()]).then(([st, v]) => { if (host.isConnected) paint(st, v); });
        paint(null, ''); repaint();
        host._a12s = s; host._a12ctx = ctx; host._a12repaint = repaint;
        if (host._a12) return; host._a12 = true;
        host.addEventListener('toggle', e => { if (e.target.matches?.('.a12-adv')) advOpen = e.target.open; }, true);
        host.addEventListener('change', e => { const f = e.target.closest('[data-an-f]'); if (!f) return; const S = host._a12s; setTimeout(() => { syncChain(S); if (['ph1', 'ph2', 'ph3', 'ph4', 'st1', 'st2', 'st3', 'st4'].includes(f.dataset.anF)) host._a12ctx.changed({pane: false}); const pro = host.querySelector(`[data-a12-pro="${CSS.escape(f.dataset.anF)}"]`); if (pro) pro.textContent = T(proLine(f.dataset.anF, f.type === 'checkbox' ? (f.checked ? 'on' : 'off') : f.value)); host._a12repaint(); }, 0); });
        host.addEventListener('click', async e => {
            const S = host._a12s, cx = host._a12ctx, b = e.target.closest('[data-a12-look], [data-a12-redo], [data-a12-person], [data-a12-noperson], [data-a12-act], [data-a12-media], [data-a12-place]'); if (!b) return;
            if (b.matches('[data-a12-redo]')) { refresh(); verAt = 0; cx.draw(); await host._a12repaint(); A()?.toast?.(T('↻ Refait avec les données d’aujourd’hui : tes réglages sont gardés.')); return; }
            if (cx.ro) return;
            if (b.matches('[data-a12-look]')) { applyLook(S, b.dataset.a12Look); cx.changed({pane: true}); return; }
            if (b.matches('[data-a12-noperson]')) { S[b.dataset.a12Noperson] = 0; cx.changed({pane: true}); return; }
            if (b.matches('[data-a12-person]')) { const P = root.LCNDA_PICKER; const it = P?.openPicker ? await P.openPicker({kind: 'person', title: T('Personne de départ')}) : null; if (Number(it?.id) > 0) { S[b.dataset.a12Person] = Number(it.id); cx.changed({pane: true}); } return; }
            if (b.matches('[data-a12-media]')) { const P = root.LCNDA_MEDIA_PICKER || root.LCNDA_PICKER; const it = P?.openMediaPicker ? await P.openMediaPicker({types: ['image']}) : null; if (Number(it?.id) > 0) { S.mediaId = Number(it.id); S.actId = 0; cx.changed({pane: true}); } return; }
            if (b.matches('[data-a12-act]')) { const pick = await menuPick(b, 'acts', r => (r.acts || []).map(([id, title, kind, date]) => ({icon: '📜', label: [title, date].filter(Boolean).join(' · '), id})), T('Aucun acte transcrit avec son image : transcris-en un dans l’Atelier.')); if (pick) { S.actId = pick; cx.changed({pane: true}); } return; }
            if (b.matches('[data-a12-place]')) { const pick = await menuPick(b, 'places', r => (r.places || []).map(([id, name, county]) => ({icon: '📍', label: [name, county].filter(Boolean).join(' · '), id})), T('Aucun lieu placé sur la carte.')); if (pick) { S.placeId = pick; cx.changed({pane: true}); } }
        });
    }
    async function menuPick(btn, what, mapper, none) {
        let list = []; try { list = mapper(await A().api('as12_data', {what})); } catch (e) { A()?.toast?.(e.message, 'error'); return 0; }
        if (!list.length) { A()?.toast?.(none, 'error'); return 0; }
        return new Promise(res => { const UI = root.LCNDA_UI; if (!UI?.menuAt) return res(0); let done = false; UI.menuAt(btn, list.slice(0, 80).map(x => ({icon: x.icon, label: x.label, run: () => { done = true; res(x.id); }})), {title: T('Choisir'), onClose: () => setTimeout(() => { if (!done) res(0); }, 0)}); });
    }

    /* ═════════════════ les douze sortes (contrat ext.animSceneTypes) ═════════════════ */
    const LOOK0 = () => { const L = LOOKS.dark; return {look: 'dark', bg: L.bg, panel: L.panel, ink: L.ink, mute: L.mute, accent: L.accent, line: L.line, paper: L.paper, glow: L.glow}; };
    const base = (extra) => ({src: 'family', pop: 'all', root: 0, surname: '', ...LOOK0(), fontKey: '', showTitle: true, frame: false, ease: 'linear', speed: 1, cam: {mode: 'fit', keys: []}, colors: {}, ...extra});
    const common = {ownTitle: true, ownYear: true, ownLegend: true, cam: true, colorKeys: true, pane, refresh};
    const draw0 = (g, s, st, p, Y, W, H) => { drawBg(g, s, st, W, H); return []; };
    const ELS_T = [EL.title, EL.subtitle, EL.frame];
    const prepWith = fn => async (s, st, W, H, o) => { if (s.fontKey && root.LCNDA_FONTS?.ready && RN()?.FONT?.[s.fontKey]) { try { await root.LCNDA_FONTS.ready([RN().FONT[s.fontKey]]); } catch (_) {} } await fn(s, st, W, H, o?.onStep); const d = await dataOf(s); st.at = d.at; st.ver = d.ver || ''; };
    const TYPES = {
        a12fan: {...common, icon: '🪭', label: 'L’éventail qui s’ouvre', make: () => base({dur: 14, title: T('De moi à mes ancêtres'), gens: 6, implex: 'mark', colorBy: 'side', fanAngle: 180, names: true, empty: true, legend: true}),
            prepare: prepWith(prepFan), draw: draw0, over: overFan,
            elements: () => [EL.cells, E('labels', '🏷', 'Les noms dans les cases', LABT, [O.italic]), E('me', '⭐', 'Le centre (« Moi »)', ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), EL.count, EL.legend, ...ELS_T]},
        a12lives: {...common, dated: true, icon: '🕯', label: 'Les vies côte à côte', make: () => base({dur: 25, title: T('Les vies côte à côte'), sortBy: 'birth', colorBy: 'one', cap: 60, deadOp: .55, names: true}),
            prepare: prepWith(prepLives), draw: draw0, over: overLives,
            elements: () => [E('lines', '▬', 'Les vies (barres)', LINE, [O.dash]), E('labels', '🏷', 'Les noms', LABT, [O.italic]), E('axis', '📏', 'Les années (axe)', LABT, [O.italic]), E('cursor', '│', 'Le repère de l’année', LINE, [O.dash]), EL.year, E('count', '🔢', 'Le compteur « n vivants »', LOOKT, [O.italic, O.align]), ...ELS_T]},
        a12dots: {...common, icon: '🔢', label: 'Les points qui se rangent', make: () => base({dur: 18, title: T('Qui étaient-ils ?'), phases: 'siecle,metier,naiss', ph1: 'siecle', ph2: 'metier', ph3: 'naiss', ph4: '', colorField: 'metier', maxGroups: 6, placeLevel: 'commune', moveFrac: .45, cap: 600, counts: true, legend: true, icon: '👤'}),
            prepare: prepWith(prepDots), draw: draw0, over: overDots,
            elements: () => [EL.dots, E('labels', '🏷', 'Les noms des groupes', LABT, [O.italic]), E('count', '🔢', 'Le regroupement en cours', LOOKT, [O.italic, O.align]), EL.legend, ...ELS_T],
            animParams: []},
        a12flow: {...common, icon: '🌊', label: 'Le flux qui coule', make: () => base({dur: 20, title: T('D’où, quoi, où'), stages: 'naiss,metier,deces', st1: 'naiss', st2: 'metier', st3: 'deces', st4: '', colorField: '', flowSpeed: 1, maxGroups: 5, placeLevel: 'commune', cap: 400, icon: '•'}),
            prepare: prepWith(prepFlow), draw: draw0, over: overFlow,
            elements: () => [E('dots', '•', 'Les particules', MARK, [O.shape]), E('lines', '〰', 'Les rubans', LINE, [O.dash]), E('cells', '▮', 'Les nœuds', BOX, [O.corner, O.dash]), E('labels', '🏷', 'Les noms des groupes', LABT, [O.italic]), E('heads', '🔠', 'Les titres des étapes', LABT, [O.italic]), ...ELS_T],
            animParams: [{key: 'flowSpeed', label: 'Vitesse des particules', min: .1, max: 5, step: .1, default: 1}]},
        a12name: {...common, icon: '🔤', label: 'Le nom qui change', make: () => base({dur: 14, title: T('Un nom, plusieurs orthographes'), manual: '', hold: .45, loop: true, names: true}),
            prepare: prepWith(prepName), draw: draw0, over: overName,
            elements: () => [E('letters', '🔤', T('Les lettres', {ctx: 'alphabet'}), ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), E('changed', '✨', 'Les lettres qui changent', ['size', 'color'], []), E('info', '📅', 'L’année et l’acte', LOOKT, [O.italic, O.align]), E('dots', '⚫', 'La frise des formes', MARK, [O.shape]), E('labels', '🏷', 'Les formes sous la frise', LABT, [O.italic]), ...ELS_T]},
        a12cal: {...common, icon: '📅', label: 'L’année des anniversaires', make: () => base({dur: 20, title: T('L’année des anniversaires'), layout: 'rows', kinds: 'bmd', legend: true}),
            prepare: prepWith(prepCal), draw: draw0, over: overCal,
            elements: () => [E('cells', '▦', 'Les jours (cases)', BOX, [O.corner, {...O.shape, list: [['', 'Comme au départ'], ['carre', 'Carré'], ['rond', 'Rond']]}]), E('cursor', '▢', 'Le jour en cours', ['hide', 'size', 'color', 'op']), E('labels', '🏷', 'Les mois', LABT, [O.italic]), E('year', '📅', 'La date', LOOKT, [O.italic, O.align]), E('count', '🔢', 'Le compteur', LOOKT, [O.italic, O.align]), EL.legend, ...ELS_T]},
        a12act: {...common, icon: '📜', label: 'L’acte qui se lit', make: () => base({dur: 30, title: '', actId: 0, follow: true, zoom: 1, split: .62, history: 2, typeFrac: .7, top: .08, bottom: .08, left: .06, right: .06, shift: 0, evenLines: false, showInfo: true, camMove: .25}),
            prepare: prepWith(prepAct), draw: draw0, over: overAct,
            elements: () => [E('scan', '📜', 'L’image de l’acte', ['hide', 'stroke', 'op']), E('highlight', '▭', 'Le cadre de la ligne lue', BOX, [O.dash, O.corner]), E('panel', '▬', 'Le panneau de la transcription', BOX, [O.corner]), E('transcript', '⌨', 'La transcription', ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), E('count', '🔢', 'Le compteur de lignes', LOOKT, [O.italic, O.align]), E('subtitle', '🔡', 'Le titre de l’acte', LOOKT, [O.italic, O.align]), EL.title, EL.frame]},
        a12letter: {...common, icon: '✉️', label: 'La lettre qui s’écrit', make: () => base({dur: 20, title: '', mediaId: 0, actId: 0, lines: '', top: .06, bottom: .06, icon: '🪶', showInfo: true, look: 'old', ...(() => { const L = LOOKS.old; return {bg: L.bg, panel: L.panel, ink: L.ink, mute: L.mute, accent: L.accent, line: L.line, paper: L.paper, glow: 0}; })()}),
            prepare: prepWith(prepLetter), draw: draw0, over: overLetter,
            elements: () => [E('paper', '📄', 'Le papier', BOX, [O.corner]), E('scan', '✉️', 'La lettre', ['hide', 'color', 'op']), E('quill', '🪶', 'La plume', MARK, [O.shape]), E('subtitle', '🔡', 'Le nom de l’image', LOOKT, [O.italic, O.align]), EL.title, EL.frame]},
        a12zoom: {...common, icon: '🔍', label: 'Du monde au village', make: () => base({dur: 18, title: '', placeId: 0, stages: 'monde,france,departement,village,maison,photo', hold: .3, icon: '🏠'}),
            prepare: prepWith(prepZoom), draw: draw0, over: overZoom,
            elements: () => [E('map', '🗺', 'La carte (terres, limites)', ['hide', 'color', 'stroke', 'op']), E('pin', '📍', 'Le point du lieu', MARK, [O.shape]), E('house', '🏠', 'La maison', MARK, [O.shape]), E('photo', '🖼', 'La photo', BOXM, [O.corner]), E('label', '🏷', 'Le nom de l’étape', LOOKT, [O.italic, O.align]), ...ELS_T]},
        a12couple: {...common, icon: '🧶', label: 'Deux familles se rejoignent', make: () => base({dur: 16, title: T('Deux familles se rejoignent'), gens: 3, family: 0, icon: '💍'}),
            prepare: prepWith(prepCouple), draw: draw0, over: overCouple,
            elements: () => [E('cells', '▭', 'Les cases des personnes', BOX, [O.corner, O.dash]), E('labels', '🏷', 'Les noms', LABT, [O.italic]), E('lines', '┴', 'Les traits des arbres', LINE, [O.dash]), E('thread', '🧶', 'Le fil du mariage', LINE, [O.dash]), E('knot', '💍', 'Le nœud', MARK, [O.shape]), E('info', '📅', 'Le mariage (date, lieu, enfants)', LOOKT, [O.italic, O.align]), E('surnames', '🔠', 'Les deux noms', ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), ...ELS_T]},
        a12count: {...common, icon: '🧮', label: 'Les chiffres qui montent', make: () => base({dur: 10, title: T('Notre famille en chiffres'), counters: 'people,surnames,places,gens,oldest,acts', grid: true, per: '', stagger: .08, roll: .45, icons: true, icon: '👤'}),
            prepare: prepWith(prepCount), draw: draw0, over: overCount,
            elements: () => [E('numbers', '🔢', 'Les nombres', ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), E('labels', '🏷', 'Les mots sous les nombres', LABT, [O.italic]), E('dots', '👤', 'La grille d’icônes', MARK, [O.shape]), E('count', '💬', 'La note de la grille', LOOKT, [O.italic, O.align]), ...ELS_T]},
        a12ticker: {...common, dated: true, icon: '📰', label: 'Le bandeau d’histoire', make: () => base({dur: 30, title: '', person: 0, cats: '', marker: .3, tickSpeed: 0, icons: true, nameText: ''}),
            prepare: prepWith(prepTicker), draw: draw0, over: overTicker,
            elements: () => [E('name', '👤', 'Le nom de la personne', LOOKT, [O.italic, O.align]), EL.year, E('count', '🎂', 'L’âge', LOOKT, [O.italic, O.align]), E('bar', '▬', 'La barre de vie', BOX, [O.corner]), E('labels', '🏷', 'Les événements de sa vie', LABT, [O.italic]), E('band', '▭', 'Le bandeau', BOX, [O.corner]), E('ticker', '📰', 'Le texte du bandeau', ['hide', 'size', 'color', 'font', 'weight', 'op'], [O.italic]), E('marker', '│', 'Le repère du bandeau', LINE, [O.dash]), ...ELS_T],
            animParams: [{key: 'tickSpeed', label: 'Le bandeau défile tout seul', min: 0, max: 3, step: .1, default: 0}]},
    };
    // les champs de chaque scène (fieldsFor du Studio) : aucun en plus — tout est dans le panneau (pane)
    const REG = ext.animSceneTypes = ext.animSceneTypes || {};
    Object.entries(TYPES).forEach(([k, v]) => { REG[k] = v; });
    const KEYS12 = Object.keys(TYPES);

    ext.animScenes12 = {TYPES, KEYS: KEYS12, LOOKS, EL, O, applyLook, refresh, dataOf, recipeOf, sampleData, syncChain, core: {facets, groupsOf, lineBoxes, nameAt, zoomAt, manualForms, actAt, fanGeo, genOf, mercN, doy}};

    if (typeof document !== 'undefined') {
        const css = `.a12-pro{display:block;font-size:12px;opacity:.8;margin:-2px 0 6px;overflow-wrap:anywhere}.a12-msg{overflow-wrap:anywhere}
.a12-looks{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px}
.a12-look{display:flex;flex-direction:column;gap:2px;text-align:left;font:inherit;border:2px solid var(--ink,#111);border-radius:0;box-shadow:3px 3px 0 var(--blue,#2f6fed);background:var(--card-bg,#fff);color:inherit;padding:6px 8px;cursor:pointer;min-height:44px;min-width:0}
.a12-look.is-on{outline:3px solid var(--blue,#2f6fed);outline-offset:1px}.a12-look b{display:flex;align-items:center;gap:6px}.a12-look i{display:inline-block;width:14px;height:14px;border:2px solid;flex:none}.a12-look small{opacity:.8;overflow-wrap:anywhere}
.a12-msg{font-size:13px;border-left:3px solid var(--blue,#2f6fed);padding-left:8px}
.a12-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;min-width:0}.a12-row>span{flex:1 1 140px;min-width:0;overflow-wrap:anywhere}
.a12-badge{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;margin:4px 0}.a12-badge b{border:2px solid var(--ink,#111);padding:0 6px;border-radius:0;box-shadow:2px 2px 0 var(--blue,#2f6fed)}.a12-badge b.is-old{background:#fff3c4;color:#111}
.a12-adv summary{cursor:pointer;font-weight:700;min-height:32px}.a12-adv h5{margin:10px 0 4px}.a12-hint{font-size:12px}`;
        const put = () => { if (document.getElementById('a12-css') || !document.head) return; const st = document.createElement('style'); st.id = 'a12-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
})();
