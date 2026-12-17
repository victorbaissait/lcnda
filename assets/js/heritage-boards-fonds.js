/* LCNDA — 🧩 Le fond d'un tableau (maquette validée docs/design/tableaux-fonds.html).
 *
 * UN SEUL CATALOGUE avec le fond des pages (app-fond.js, window.LCNDA_FOND) : mêmes noms, mêmes groupes repliables
 * (Papiers, Lignes et grilles, Motifs, Matières et ambiances, Images et filigranes), même grille (pickerHtml / paintThumbs /
 * pickerKeys), « Mes fonds » partagés (clé genealogie-fonds-perso) et « ✏️ Créer mon fond » = le même éditeur (openMaker).
 * Seule l'intensité change : très pâle sur les pages, normale ici (réglable), sur la couleur du support (BOARD_BASE).
 *
 * Ce que garde le tableau (lib/boards_fonds.php) : bg = une ancienne clé (dots, grid, lines, plain, paper, cork, dark, custom :
 * dessinées comme avant, par heritage.css) ou un fond du catalogue, ou « perso:<id> » ; bgFond = {ink, paper, int, size, veil,
 * img: {media_id, fit}, perso} (perso : la tuile recopiée, pour que le tableau garde son fond ailleurs). Pointillés, Petits
 * carreaux, Lignes, Uni, Papier, Liège et Sombre choisis sans réglage reprennent l'ancienne clé : exactement le dessin d'avant.
 * « Ma photo » sur un tableau = une image à moi, rangée dans les médias de l'app avec le tableau (upload.php) : rien ne part ailleurs.
 *
 * Le bouton « Fond » de l'en-tête ouvre la grille : survol (ou flèches) = aperçu sur le tableau, clic / Entrée = on garde,
 * Échap = on revient au fond gardé. Clic droit sur une vignette : « ⭐ Utiliser pour les nouveaux tableaux » (réglages des tableaux,
 * genealogie-board-prefs : bgDefault) ; sur un de « Mes fonds » : Renommer, Modifier, Dupliquer, Supprimer (↶ Annuler).
 * Exports PDF / PNG / JPG / impression : drawCanvas redessine le fond (dégradés CSS et tuiles SVG) ; case « Sans le fond ».
 * Consultation (kiosque, invité du réseau, tableau verrouillé) : on regarde la grille, on ne change rien.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const F = () => window.LCNDA_FOND;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const HEX = /^#[0-9a-f]{6}$/i;
    /** les anciennes clés ↔ les fonds du catalogue (même dessin qu'avant tant qu'on ne règle rien) */
    const LEGACY = {dots: 'points', grid: 'carreaux', lines: 'traits', plain: 'uni', paper: 'papier', cork: 'liege', dark: 'sombre'};
    const TO_LEGACY = Object.fromEntries(Object.entries(LEGACY).map(([a, b]) => [b, a]));
    const PAT_KIND = {'': 'uni', dots: 'points', grid: 'carreaux', lines: 'traits'};
    /** les anciens fonds, tels que heritage.css les dessine (pour l'export et les vignettes) */
    const OLD = {
        dots: ['#ffffff', 'radial-gradient(#c9ced6 1.2px, transparent 1.2px)'], grid: ['#ffffff', 'linear-gradient(#e6e9ee 1px, transparent 1px), linear-gradient(90deg, #e6e9ee 1px, transparent 1px)'],
        lines: ['#ffffff', 'linear-gradient(#dfe7f3 1px, transparent 1px)'], plain: ['#ffffff', ''], paper: ['#fbf6ea', ''],
        cork: ['#c9a46b', 'radial-gradient(rgba(90,60,20,.35) 1px, transparent 1.5px), radial-gradient(rgba(255,240,200,.25) 1px, transparent 1.5px)'], dark: ['#1e2227', 'radial-gradient(#3a414b 1.2px, transparent 1.2px)']};
    const OLD_PAT = {dots: 'radial-gradient(rgba(0,0,0,.22) 1.2px, transparent 1.2px)', grid: 'linear-gradient(rgba(0,0,0,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.09) 1px, transparent 1px)', lines: 'linear-gradient(rgba(0,0,0,.1) 1px, transparent 1px)'};
    const isLegacy = bg => bg in OLD || bg === 'custom';
    const tuned = f => !!(f && (f.ink || f.paper || f.int || f.size || f.veil));
    /** le fond montré dans la grille pour ce tableau */
    const kindOf = st => (st.bg === 'custom' ? PAT_KIND[st.bgPattern || ''] || 'uni' : LEGACY[st.bg] || st.bg || 'points');
    /** la clé gardée pour un fond choisi : l'ancienne quand c'est possible (dessin identique) */
    const storeKey = (kind, fond) => (TO_LEGACY[kind] && !tuned(fond) ? TO_LEGACY[kind] : kind);
    const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const imgName = {}; // media_id → nom du fichier (media_brief)
    const roNow = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };

    /** la couleur du support d'un état (pour la lisibilité, l'export) */
    function baseOf(st) {
        if (st.bg === 'custom') return HEX.test(st.bgColor || '') ? st.bgColor : '#ffffff';
        if (OLD[st.bg]) return OLD[st.bg][0];
        const f = st.fond || {}; if (HEX.test(f.paper || '')) return f.paper;
        return F()?.BOARD_BASE?.[st.bg] || '#ffffff';
    }
    const cache = new Map();
    /** {color, layers: [{img, size}]} : les couches du fond, tailles en unités du tableau (zoom 1) */
    function layersOf(st, thumb = false) {
        const key = JSON.stringify([st.bg, st.bgColor, st.bgPattern, st.fond, thumb, imgName[st.fond?.img?.media_id] || '']);
        if (cache.has(key)) return cache.get(key);
        let out;
        if (st.bg === 'custom') { const p = OLD_PAT[st.bgPattern || '']; out = {color: baseOf(st), layers: p ? p.split(/,\s(?=(?:linear|radial))/).map(img => ({img, size: '24px 24px'})) : []}; }
        else if (OLD[st.bg]) out = {color: OLD[st.bg][0], layers: OLD[st.bg][1] ? OLD[st.bg][1].split(/,\s(?=(?:linear|radial))/).map(img => ({img, size: '24px 24px'})) : []};
        else {
            const L = F(), f = st.fond || {}, kind = st.bg, color = baseOf(st), dark = (L?.BOARD_DARK?.has(kind) && !f.paper) || lum(color) < .25;
            const Fb = {kind, size: ['s', 'm', 'l'].includes(f.size) ? f.size : 'm', int: (Number(f.int) || 6) * 2, color: HEX.test(f.ink || '') ? f.ink : 'avant', off: [], blur: 0};
            let b = {img: 'none', size: 'auto'};
            if (kind === 'photo') { const n = imgName[f.img?.media_id]; b = n ? {img: `url("media/${encodeURIComponent(n)}")`, size: f.img?.fit === 'cover' ? 'cover' : '320px auto'} : {img: 'none', size: 'auto'}; }
            else if (String(kind).startsWith('perso:') && L) { const p = L.persoGet?.(kind) || (f.perso ? L.cleanFond({id: kind.slice(6), ...f.perso}) : null); if (p) b = L.persoBg(p, Fb, {dark}, thumb); }
            else if (L) b = L.bgOf(Fb, {dark, blue: '#0066cc', line: ''}, kind, thumb);
            const imgs = b.img && b.img !== 'none' ? splitTop(b.img) : [], sizes = splitTop(b.size || 'auto');
            const layers = imgs.map((img, i) => ({img, size: sizes[i % sizes.length] || 'auto'}));
            const v = Number(f.veil) || 0; if (v > 0) layers.unshift({img: `linear-gradient(rgba(255,255,255,${(v / 100).toFixed(2)}), rgba(255,255,255,${(v / 100).toFixed(2)}))`, size: '100% 100%'});
            out = {color, layers, photo: kind === 'photo'};
        }
        if (cache.size > 200) cache.clear(); cache.set(key, out); return out;
    }
    /** les morceaux d'une liste CSS séparés par des virgules (pas celles entre parenthèses ou guillemets) */
    function splitTop(s) {
        const out = []; let d = 0, q = '', cur = '';
        for (const ch of String(s)) { if (q) { if (ch === q) q = ''; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; continue; } cur += ch; }
        if (cur.trim()) out.push(cur.trim()); return out;
    }
    const scaleTok = (t, k) => (/px$/.test(t) ? `${+(parseFloat(t) * k).toFixed(2)}px` : t);

    /** à l'écran : le fond posé sur la scène, au zoom et au déplacement du tableau (appelé par applyView) */
    function paint(stage, st, view) {
        if (!stage) return;
        if (isLegacy(st.bg)) { if (stage.dataset.fond) { ['backgroundImage', 'backgroundColor', 'backgroundRepeat'].forEach(p => { stage.style[p] = ''; }); delete stage.dataset.fond; } return; } // heritage.css, comme avant
        const L = layersOf(st), k = view.k || 1;
        stage.dataset.fond = st.bg;
        stage.style.backgroundColor = L.color;
        if (!L.layers.length) { stage.style.backgroundImage = 'none'; return; }
        stage.style.backgroundImage = L.layers.map(l => l.img).join(', ');
        stage.style.backgroundSize = L.layers.map(l => (l.size === 'cover' || l.size === 'auto' ? l.size : l.size.split(/\s+/).map(t => scaleTok(t, k)).join(' '))).join(', ');
        stage.style.backgroundPosition = L.layers.map(l => { if (l.size === 'cover') return 'center'; const t = l.size.split(/\s+/), ty = t[1] ?? t[0]; return `${/px$/.test(t[0]) ? view.x : 0}px ${/px$/.test(ty) ? view.y : 0}px`; }).join(', ');
        stage.style.backgroundRepeat = L.layers.map(l => (l.size === 'cover' || /^100% 100%$/.test(l.size) ? 'no-repeat' : 'repeat')).join(', ');
    }

    /* ═════════ Export : le fond redessiné sur un canevas (dégradés CSS et images, tuile par tuile) ═════════ */
    const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    function parseStops(args, L) {
        const st = [];
        for (const a of args) {
            const m = /^((?:rgba?|hsla?)\([^)]*\)|#[0-9a-f]{3,8}|[a-z]+)\s*(.*)$/i.exec(a.trim()); if (!m) continue;
            const pos = m[2].trim() ? m[2].trim().split(/\s+/) : [], px = v => (/%$/.test(v) ? parseFloat(v) / 100 * L : parseFloat(v));
            if (!pos.length) st.push({c: m[1], p: null}); else pos.forEach(v => st.push({c: m[1], p: px(v)}));
        }
        if (!st.length) return st;
        if (st[0].p == null) st[0].p = 0; if (st[st.length - 1].p == null) st[st.length - 1].p = L;
        for (let i = 1; i < st.length; i++) if (st[i].p != null && st[i].p < st[i - 1].p) st[i].p = st[i - 1].p;
        for (let i = 1; i < st.length; i++) if (st[i].p == null) { let j = i; while (st[j].p == null) j++; const a = st[i - 1].p, b = st[j].p; for (let n = i; n < j; n++) st[n].p = a + (b - a) * (n - i + 1) / (j - i + 1); }
        return st;
    }
    function addStops(g, st, p0, p1) { const span = Math.max(1e-6, p1 - p0); for (const s of st) { try { g.addColorStop(Math.max(0, Math.min(1, (s.p - p0) / span)), s.c === 'transparent' ? 'rgba(0,0,0,0)' : s.c); } catch (_) {} } }
    /** un dégradé CSS dessiné dans la boîte W × H */
    function drawGradient(x, css, W, H) {
        const m = /^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(css.trim()); if (!m) return;
        const args = splitTop(m[3]), rep = !!m[1];
        if (m[2] === 'linear') {
            let ang = 180;
            if (/^-?[\d.]+deg$/.test(args[0])) ang = parseFloat(args.shift());
            else if (/^to\s/.test(args[0])) { let dx = 0, dy = 0; args.shift().slice(3).split(/\s+/).forEach(t => { if (t === 'right') dx = 1; if (t === 'left') dx = -1; if (t === 'top') dy = -1; if (t === 'bottom') dy = 1; }); ang = Math.atan2(dx * H, -dy * W) * 180 / Math.PI; }
            const r = ang * Math.PI / 180, sx = Math.sin(r), sy = -Math.cos(r), L = Math.abs(W * sx) + Math.abs(H * sy) || 1;
            let st = parseStops(args, L); if (!st.length) return;
            let p0 = Math.min(0, st[0].p), p1 = Math.max(L, st[st.length - 1].p);
            if (rep) { const per = st[st.length - 1].p - st[0].p; if (per > .2) { const base = st, out = []; const n0 = Math.floor(-base[0].p / per) - 1, n1 = Math.ceil((L - base[0].p) / per) + 1;
                for (let n = n0; n <= n1 && out.length < 4000; n++) base.forEach(s => out.push({c: s.c, p: s.p + n * per})); st = out; p0 = st[0].p; p1 = st[st.length - 1].p; } }
            const cx = W / 2, cy = H / 2, g = x.createLinearGradient(cx + sx * (p0 - L / 2), cy + sy * (p0 - L / 2), cx + sx * (p1 - L / 2), cy + sy * (p1 - L / 2));
            addStops(g, st, p0, p1); x.fillStyle = g; x.fillRect(0, 0, W, H); return;
        }
        let shape = 'ellipse', cx = W / 2, cy = H / 2;
        if (/^(circle|ellipse|at\s|closest|farthest)/.test(args[0])) { const conf = args.shift(); if (/circle/.test(conf)) shape = 'circle';
            const at = /at\s+(\S+)(?:\s+(\S+))?/.exec(conf); if (at) { const v = (t, D) => (t === 'center' || !t ? D / 2 : t === 'left' || t === 'top' ? 0 : t === 'right' || t === 'bottom' ? D : /%$/.test(t) ? parseFloat(t) / 100 * D : parseFloat(t)); cx = v(at[1], W); cy = v(at[2] || 'center', H); } }
        const dx = Math.max(cx, W - cx), dy = Math.max(cy, H - cy);
        let rx, ry; if (shape === 'circle') rx = ry = Math.hypot(dx, dy) || 1; else { const ratio = (dx || 1) / (dy || 1); rx = Math.hypot(dx, dy * ratio) || 1; ry = rx / ratio; }
        const st = parseStops(args, rx); if (!st.length) return;
        const r1 = Math.max(rx, st[st.length - 1].p, .01);
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, 0, 0, 0, r1); addStops(g, st, 0, r1);
        x.fillStyle = g; x.fillRect(-cx, -cy * rx / ry, W, H * rx / ry); x.restore();
    }
    /** le fond d'un tableau sur un canevas cw × ch ; k = l'échelle du tableau, (ox, oy) = où tombe l'origine du tableau */
    async function drawCanvas(x, cw, ch, st, {k = 1, ox = 0, oy = 0} = {}) {
        const L = layersOf(st);
        x.save(); x.fillStyle = L.color || '#ffffff'; x.fillRect(0, 0, cw, ch);
        for (const l of [...L.layers].reverse()) { // la première couche CSS est dessus : on peint de la dernière à la première
            try {
                const url = /^url\(\s*["']?([^"')]+)["']?\s*\)$/.exec(l.img), im = url ? await loadImg(url[1]) : null; if (url && !im) continue;
                if (l.size === 'cover' && im) { const s = Math.max(cw / im.width, ch / im.height); x.drawImage(im, (cw - im.width * s) / 2, (ch - im.height * s) / 2, im.width * s, im.height * s); continue; }
                const tok = l.size.split(/\s+/), tiled = tok.some(t => /px$/.test(t));
                if (!tiled) { if (im) x.drawImage(im, 0, 0, cw, ch); else { const c = document.createElement('canvas'); c.width = cw; c.height = ch; drawGradient(c.getContext('2d'), l.img, cw, ch); x.drawImage(c, 0, 0); } continue; }
                const dim = (t, i) => (/px$/.test(t) ? parseFloat(t) * k : /%$/.test(t) ? parseFloat(t) / 100 * (i ? ch : cw) : im ? (i ? im.height : im.width) * k : (i ? ch : cw));
                let tw = dim(tok[0], 0), th = tok[1] ? dim(tok[1], 1) : (/px$/.test(tok[0]) ? tw : ch);
                if (tok[1] === 'auto' && im) th = tw * im.height / im.width;
                tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th)); if (tw * th > 16e6) continue;
                const c = document.createElement('canvas'); c.width = tw; c.height = th; const cx2 = c.getContext('2d');
                if (im) cx2.drawImage(im, 0, 0, tw, th); else drawGradient(cx2, l.img, tw, th);
                const pat = x.createPattern(c, 'repeat'); if (!pat) continue;
                pat.setTransform?.(new DOMMatrix().translate(/px$/.test(tok[0]) ? ox : 0, (tok[1] ? /px$/.test(tok[1]) : true) ? oy : 0));
                x.fillStyle = pat; x.fillRect(0, 0, cw, ch);
            } catch (e) { console.warn(e); }
        }
        x.restore();
    }

    /* ═════════ La grille des fonds (le même cadre que « Le fond » des pages) ═════════ */
    let pop = null;
    const P = () => ext.boardKit?.prefs?.() || {};
    const defaultOf = () => { const d = P().bgDefault; return d && typeof d === 'object' && typeof d.bg === 'string' ? d : null; };
    function setDefault(st) {
        const K = ext.boardKit; if (!K?.savePrefs || roNow()) return;
        const before = JSON.parse(JSON.stringify(P())), p = JSON.parse(JSON.stringify(P()));
        if (st) p.bgDefault = {bg: st.bg, bgColor: st.bgColor || '', bgPattern: st.bgPattern || '', fond: st.fond || {}}; else delete p.bgDefault;
        K.savePrefs(p);
        const msg = st ? T('⭐ Les nouveaux tableaux auront ce fond.') : T('Les nouveaux tableaux reprennent le fond à points.');
        if (A().undoToast) A().undoToast(msg, {undo: () => K.savePrefs(before)}); else A().toast?.(msg);
    }
    /** un nouveau tableau : le fond choisi par défaut, si le modèle n'en impose pas un autre */
    function forNew(data) {
        const d = defaultOf(); if (!d || !data || (data.bg && data.bg !== 'dots') || data.bgColor) return data;
        return {...data, bg: d.bg, ...(d.bgColor ? {bgColor: d.bgColor} : {}), ...(d.bgPattern ? {bgPattern: d.bgPattern} : {}), ...(d.fond && Object.keys(d.fond).length ? {bgFond: d.fond} : {})};
    }
    const exportChecks = () => [{id: 'nobg', label: T('Sans le fond (moins d’encre)'), checked: false, show: id => ['pdf', 'png', 'jpg', 'print', 'webp'].includes(id)}];

    /** la vignette d'un fond, telle qu'il sera sur ce tableau */
    function thumbStyle(kind, st) {
        const fond = {...(st.fond || {})}; delete fond.paper; delete fond.veil;
        const s = {bg: storeKey(kind, fond), bgColor: '', bgPattern: '', fond}; const L = layersOf(s, true);
        if (kind === 'photo' && !L.layers.length) { const b = F().bgOf(F().read({}), {dark: false}, 'photo', true); return {...b, color: '#ffffff'}; }
        const small = t => (/px$/.test(t) ? scaleTok(t, isLegacy(s.bg) ? .5 : 1) : t);
        return {img: L.layers.map(l => l.img).join(', ') || 'none', size: L.layers.map(l => l.size.split(/\s+/).map(small).join(' ')).join(', ') || 'auto', color: L.color, photo: L.photo};
    }
    /** C : l'accès au tableau ouvert (heritage-boards.js) : {root, stage, anchor, get(), set(state, save), canEdit(), boardId} */
    function open(C) {
        if (pop) { close(); return; }
        const L = F(); if (!L?.pickerHtml) return;
        let kept = clone(C.get()); const openG = {};
        const el = document.createElement('div');
        el.className = 'h-bd-fondpop lcf-box'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T('Fond du tableau'));
        document.body.appendChild(el); pop = {el, C, restore: () => C.set(kept, false)};
        const can = () => C.canEdit() && !roNow();
        const draw = () => {
            const st = C.get(), kind = kindOf(st), f = st.fond || {}, def = defaultOf(), base = baseOf(st), dark = lum(base) < .25;
            const warn = kind === 'photo' && (f.veil || 0) < 30 ? T('Une image derrière les notes peut gêner la lecture : un voile clair aide.') : dark ? T('Les textes et les fiches en noir se liront mal sur ce fond foncé : un voile clair aide.') : '';
            el.innerHTML = `<div class="h-bd-fondhead"><b>${esc(T('Fond du tableau'))}</b>${def ? `<span class="muted">⭐ ${esc(T('nouveaux tableaux : {nm}', {nm: label(def.bg === 'custom' ? PAT_KIND[def.bgPattern || ''] : LEGACY[def.bg] || def.bg)}))}</span>` : ''}<button type="button" class="icon-button" data-bdf-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <p class="muted h-bd-fondhint">${esc(T('Survole pour voir, clique pour garder, Échap pour revenir. Clic droit : « Utiliser pour les nouveaux tableaux ».'))}</p>
                <div class="lcf-groups" data-lcf-choices>${L.pickerHtml({kind, open: openG, pills: false})}</div>
                <div class="lcf-mine-bar" ${can() ? '' : 'hidden'}><button type="button" class="button small" data-bdf-create>✏️ ${esc(T('Créer mon fond'))}</button><span class="muted">${esc(T('Vierge, ou à partir d’un fond ci-dessus : une petite tuile qui se répète (gardée dans « Mes fonds », pour les pages aussi).'))}</span></div>
                ${can() ? `<div class="h-bd-fondset">
                    <div class="h-bd-fondrow"><span>${esc(T('Couleur du support'))}</span><span data-bdf-paper></span><button type="button" class="link-button" data-bdf-nopaper ${f.paper ? '' : 'hidden'}>${esc(T('celle du fond'))}</button></div>
                    <div class="h-bd-fondrow"><span>${esc(T('Couleur du motif'))}</span><span data-bdf-ink></span><button type="button" class="link-button" data-bdf-noink ${f.ink ? '' : 'hidden'}>${esc(T('comme au départ'))}</button></div>
                    <div class="h-bd-fondrow"><label for="bdf-int">${esc(T('Intensité'))}</label><input type="range" id="bdf-int" min="1" max="10" step="1" value="${Number(f.int) || 6}" data-bdf-int></div>
                    <div class="h-bd-fondrow"><span>${esc(T('Taille du motif'))}</span><div class="segmented lcf-seg">${[['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand']].map(([v, l]) => `<button type="button" data-bdf-size="${v}" class="${(f.size || 'm') === v ? 'is-active' : ''}">${esc(T(l))}</button>`).join('')}</div></div>
                    <div class="h-bd-fondrow"><label for="bdf-veil">${esc(T('Voile clair'))}</label><input type="range" id="bdf-veil" min="0" max="90" step="5" value="${Number(f.veil) || 0}" data-bdf-veil></div>
                    ${kind === 'photo' ? `<div class="h-bd-fondrow"><span>${esc(T('Une image à moi'))}</span><label class="button small secondary">🖼 ${esc(T('Choisir une image…'))}<input type="file" accept="image/*" data-bdf-file hidden></label><select data-bdf-fit aria-label="${esc(T('Comment poser l’image'))}"><option value="tile" ${f.img?.fit !== 'cover' ? 'selected' : ''}>${esc(T('en mosaïque'))}</option><option value="cover" ${f.img?.fit === 'cover' ? 'selected' : ''}>${esc(T('couvre tout'))}</option></select></div><p class="muted">${esc(T('L’image reste dans la base de l’app, avec ce tableau : elle ne part nulle part.'))}</p>` : ''}
                    ${warn ? `<p class="ui-notice ui-notice-warn h-bd-fondwarn" data-bdf-warn>${esc(warn)} <button type="button" class="button small secondary" data-bdf-veilon>☁ ${esc(T('Voile clair'))}</button></p>` : ''}
                    <div class="h-bd-fondrow"><button type="button" class="button small secondary" data-bdf-default>⭐ ${esc(T('Utiliser pour les nouveaux tableaux'))}</button></div>
                </div>` : `<p class="muted" data-bdf-ro>${esc(T('Consultation : on regarde, on ne change rien.'))}</p>`}`;
            L.paintThumbs(el, k => thumbStyle(k, st));
            const UI = window.LCNDA_UI;
            const cf = (slot, val, key) => { const box = el.querySelector(slot); if (!box) return; if (!UI?.colorField) { box.innerHTML = `<input type="color" value="${esc(val || '#ffffff')}" aria-label="${esc(T('Couleur'))}">`; box.firstChild.addEventListener('change', e => tune({[key]: e.target.value})); return; }
                const w = UI.colorField({value: val || (key === 'paper' ? base : '#0066cc'), compact: true}); box.appendChild(w); w.input.addEventListener('change', () => { if (HEX.test(w.value)) tune({[key]: w.value.toLowerCase()}); }); };
            cf('[data-bdf-paper]', f.paper, 'paper'); cf('[data-bdf-ink]', f.ink, 'ink');
            place();
        };
        const label = k => (String(k).startsWith('perso:') ? L.persoGet?.(k)?.nom || T('Mon fond') : T((L.KINDS.find(x => x[0] === k) || [])[1] || ''));
        /** un état pour ce fond-là (sans toucher au reste) */
        const stateFor = (kind, base = C.get()) => {
            const fond = {...(base.fond || {})};
            if (String(kind).startsWith('perso:')) { const p = L.persoGet?.(kind); if (p) fond.perso = {nom: p.nom, svg: p.svg, r: p.r}; } else delete fond.perso; // la tuile recopiée : le tableau garde son fond ailleurs
            return {bg: storeKey(kind, fond), bgColor: base.bgColor, bgPattern: base.bgPattern, fond};
        };
        /** un réglage (support, motif, intensité, taille, voile, image) : on garde tout de suite */
        const tune = patch => { if (!can()) return; const st = C.get(), kind = kindOf(st), fond = {...(st.fond || {}), ...patch};
            Object.keys(fond).forEach(k0 => { if (fond[k0] === '' || fond[k0] == null) delete fond[k0]; });
            if (st.bg === 'custom' && !('paper' in patch) && !fond.paper && HEX.test(st.bgColor || '')) fond.paper = st.bgColor; // « Couleur à choisir » d'avant : sa couleur devient celle du support
            const next = {bg: storeKey(kind, fond), bgColor: st.bgColor, bgPattern: st.bgPattern, fond};
            C.set(next, true); kept = clone(next); draw(); };
        const pick = (kind, save) => {
            if (save && !can()) { A().toast?.(T('Consultation : le fond ne change pas.')); return; }
            const st = stateFor(kind, kept); C.set(st, save);
            if (save) { kept = clone(st); draw(); el.querySelector(`[data-lcf-kind="${CSS.escape(kind)}"]`)?.focus({preventScroll: true});
                if (kind === 'photo' && !st.fond?.img) el.querySelector('[data-bdf-file]')?.click(); }
        };
        function place() {
            const r = C.anchor?.getBoundingClientRect?.(), W = window.innerWidth;
            if (!r || W <= 520) { el.classList.add('is-sheet'); el.style.left = ''; el.style.top = ''; return; }
            el.classList.remove('is-sheet'); const w = el.offsetWidth; el.style.left = `${Math.max(16, Math.min(W - w - 16, r.left))}px`; el.style.top = `${Math.min(r.bottom + 6, window.innerHeight - 120)}px`;
        }
        el.addEventListener('click', e => {
            const gh = e.target.closest('[data-lcf-group]'); if (gh) { const g = gh.dataset.lcfGroup; openG[g] = gh.getAttribute('aria-expanded') !== 'true'; draw(); el.querySelector(`[data-lcf-group="${g}"]`)?.focus({preventScroll: true}); return; }
            const k = e.target.closest('[data-lcf-kind]'); if (k) { pick(k.dataset.lcfKind, true); return; }
            if (e.target.closest('[data-bdf-x]')) { close(); C.anchor?.focus?.(); return; }
            if (e.target.closest('[data-bdf-create]')) { if (!can()) return; L.openMaker({from: kindOf(kept), eyebrow: T('Tableaux'), onUse: id => { openG.mes = true; pick('perso:' + id, true); }, onChange: () => { cache.clear(); draw(); }, onClose: () => setTimeout(() => (el.querySelector('.lcf-ch.is-on') || el.querySelector('.lcf-gh'))?.focus({preventScroll: true}), 0)}); return; }
            if (e.target.closest('[data-bdf-nopaper]')) { tune({paper: ''}); return; }
            if (e.target.closest('[data-bdf-noink]')) { tune({ink: ''}); return; }
            const sz = e.target.closest('[data-bdf-size]'); if (sz) { tune({size: sz.dataset.bdfSize === 'm' ? '' : sz.dataset.bdfSize}); return; }
            if (e.target.closest('[data-bdf-veilon]')) { tune({veil: 50}); return; }
            if (e.target.closest('[data-bdf-default]')) { setDefault(C.get()); draw(); }
        });
        el.addEventListener('change', async e => {
            if (e.target.matches('[data-bdf-int]')) { const v = Number(e.target.value); tune({int: v === 6 ? '' : v}); return; }
            if (e.target.matches('[data-bdf-veil]')) { tune({veil: Number(e.target.value) || ''}); return; }
            if (e.target.matches('[data-bdf-fit]')) { const f = C.get().fond || {}; if (f.img) tune({img: {...f.img, fit: e.target.value}}); return; }
            if (e.target.matches('[data-bdf-file]')) { const file = e.target.files?.[0]; e.target.value = ''; if (!file || !can()) return;
                if (!/^image\//.test(file.type)) { A().toast?.(T('Ce fichier n’est pas une image.'), 'error'); return; }
                const m = await C.upload(file); if (!m) return; imgName[m.id] = m.filename; cache.clear(); tune({img: {media_id: Number(m.id), fit: (C.get().fond?.img?.fit) || 'tile'}, veil: C.get().fond?.veil || 40}); }
        });
        // survol ou flèches : aperçu sur le tableau ; on sort de la grille : le fond gardé revient
        el.addEventListener('pointerover', e => { const k = e.target.closest?.('[data-lcf-kind]'); if (k) pick(k.dataset.lcfKind, false); });
        el.addEventListener('focusin', e => { const k = e.target.closest?.('[data-lcf-kind]'); if (k) pick(k.dataset.lcfKind, false); });
        el.addEventListener('pointerleave', () => C.set(kept, false));
        el.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); C.set(kept, false); close(); C.anchor?.focus?.(); return; }
            L.pickerKeys(e, el);
        });
        el.addEventListener('contextmenu', e => { const k = e.target.closest('[data-lcf-kind]'); if (!k) return; e.preventDefault(); C.set(kept, false); tileMenu(k.dataset.lcfKind, {x: e.clientX, y: e.clientY}); });
        function tileMenu(kind, at) {
            const UI = window.LCNDA_UI; if (!UI?.menuAt) return;
            const def = defaultOf(), isDef = def && kindOf(def) === kind && def.bg === storeKey(kind, def.fond);
            const extras = can() ? [{icon: '⭐', label: T('Utiliser pour les nouveaux tableaux'), run: () => { setDefault(stateFor(kind)); draw(); }}, ...(isDef ? [{icon: '↺', label: T('Les nouveaux tableaux : revenir au fond à points'), run: () => { setDefault(null); draw(); }}] : [])] : [];
            if (String(kind).startsWith('perso:')) L.mineMenu(kind, at, {from: 'board', extras, onChange: () => { cache.clear(); draw(); }});
            else if (extras.length) UI.menuAt(at, extras, {title: label(kind)});
        }
        const outside = e => { if (!pop || el.contains(e.target) || C.anchor?.contains?.(e.target) || e.target.closest?.('dialog, .ui-actmenu, [role="menu"], .ui-colorbox, .ui-pop, .toast, .ui-toast')) return; close(); };
        setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
        // Échap, même si le focus est resté sur le tableau : le fond gardé revient, la grille se ferme (pas pendant une fenêtre ou un menu)
        const onKey = e => { if (e.key !== 'Escape' || !pop || el.contains(e.target) || document.querySelector('dialog[open]') || [...document.querySelectorAll('.ui-actmenu, [role="menu"]')].some(m => m.offsetParent)) return; e.preventDefault(); e.stopPropagation(); C.set(kept, false); close(); };
        window.addEventListener('keydown', onKey, true);
        pop.outside = outside; pop.onKey = onKey;
        draw();
        // l'image du fond : son nom de fichier (un GET, il n'écrit rien)
        const mid = Number(C.get().fond?.img?.media_id); if (mid && !imgName[mid]) loadName(mid).then(() => { if (pop?.el === el) draw(); });
        (el.querySelector('.lcf-ch.is-on') || el.querySelector('.lcf-gh'))?.focus({preventScroll: true});
    }
    async function loadName(mid) { try { const r = await A().api('media_brief', {ids: String(mid)}); const m = (r.media || {})[mid]; if (m?.filename) { imgName[mid] = m.filename; cache.clear(); } } catch (_) {} }
    function close() { if (!pop) return; const p = pop; pop = null; document.removeEventListener('pointerdown', p.outside, true); window.removeEventListener('keydown', p.onKey, true); p.restore(); p.el.remove(); }
    const clone = o => JSON.parse(JSON.stringify(o || {}));
    /** à l'ouverture d'un tableau : le nom du fichier de son image (puis on repeint) */
    async function opened(st, repaint) { const mid = Number(st.fond?.img?.media_id); if (st.bg === 'photo' && mid && !imgName[mid]) { await loadName(mid); repaint(); } }
    /** le libellé d'un fond (pour le bouton de l'en-tête) */
    const labelOf = st => { const k = kindOf(st), L = F(); return String(k).startsWith('perso:') ? (L?.persoGet?.(k)?.nom || st.fond?.perso?.nom || T('Mon fond')) : T((L?.KINDS?.find(x => x[0] === k) || [])[1] || 'Fond'); };
    const swatch = st => { const L = layersOf(st, true); return `background-color:${L.color};background-image:${L.layers.map(l => l.img).join(', ') || 'none'};background-size:${L.layers.map(l => l.size.split(/\s+/).map(t => scaleTok(t, .5)).join(' ')).join(', ') || 'auto'}`; };

    ext.boardFonds = {LEGACY, OLD, kindOf, storeKey, layersOf, baseOf, paint, drawCanvas, drawGradient, splitTop, open, close, isOpen: () => !!pop, forNew, exportChecks, opened, labelOf, swatch, setDefault, defaultOf};
})();
