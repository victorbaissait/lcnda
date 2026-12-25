/**
 * 🏛️ Visite du musée de famille en 3D — même style épuré que la pièce d'archives (murs blancs, traits noirs).
 * Script autonome : utilisé dans l'application (Pièce d'archives → porte « Musée ») et recopié tel quel dans le
 * site web exporté (un seul fichier index.html, qui s'ouvre d'un double-clic, sans LCNDA ni internet).
 *
 *   window.LCNDA_MUSEUM_VIEWER.mount(THREE, conteneur, données, options) → {destroy, goRoom, startTour, stopTour}
 *
 * données = {title, subtitle, intro, author, settings, rooms: [{name, intro, audio, settings, items: [...]}], guestbook}
 * item    = {id, kind: photo|document|artwork|object|text|decor|seat, wall: back|left|right|front|center, title, cartel,
 *            description, image (adresse), audio (adresse), in_tour, settings: {scale, model, px, pz}}
 * options = {onExit, onSign(nom, message) → Promise<livre d'or>, voice (lecture à voix haute), startRoom, canEdit, onEdit}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const SIZES = {small: [10, 8], medium: [14, 10], large: [18, 12]};
    // Taille d'une salle : petite, moyenne, grande, ou sur mesure (largeur × profondeur en mètres)
    const clampM = (v, def) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.max(2, Math.min(40, n)) : def; }; // 🏠 2 m au moins : une pièce d'une maison
    function roomSize(st = {}) {
        if (st.size === 'custom') return [clampM(st.width, 14), clampM(st.depth, 10)];
        return SIZES[st.size] || SIZES.medium;
    }
    const HEIGHT = 4.4, EYE = 1.62;
    // 🌐 dans l'app : app-i18n.js ; dans le site exporté (sans l'app) : le français tel quel
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const NP = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${n > 1 ? many : one}`);
    const LANG = () => (window.LCNDA_I18N?.locale?.() || document.documentElement.lang || 'fr-FR');
    const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
    const store = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, String(v)); } catch (_) {} }};
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); // 🔎 accents et majuscules ignorés
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const fmtDay = iso => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return ''; const [y, m, d] = iso.split('-').map(Number); try { return new Date(y, m - 1, d).toLocaleDateString(LANG(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    /** 🪜 l'étage d'une salle : -1 = cave, 0 = rez-de-chaussée, jusqu'au 5e étage (7 niveaux au plus) */
    const levelOf = r => Math.max(-1, Math.min(5, Math.trunc(Number(r?.settings?.level)) || 0));
    /** 🗓 une exposition temporaire : « soon » avant, « open » pendant, « ended » après (horloge du visiteur) ; null sans exposition */
    function expoState(room, today = todayIso()) {
        const e = room?.settings?.expo; if (!e || (!e.from && !e.to)) return null;
        if (e.to && today > e.to) return 'ended';
        if (e.from && today < e.from) return 'soon';
        return 'open';
    }
    /** une salle d'exposition finie et « rangée dans la Réserve » ne se visite plus */
    const roomOpen = (room, today) => !(expoState(room, today) === 'ended' && (room.settings.expo.after || 'reserve') === 'reserve');
    /** couleurs d'un décor tirées de la couleur des murs : plus foncée, plus claire, et une pointe d'accent */
    function shade(hex, f) { const n = parseInt(String(hex || '#ffffff').slice(1), 16) || 0xffffff; const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)); return '#' + c.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); }
    const MODELS = {bench: 'Banc', chair: 'Chaise', sofa: 'Canapé', plant: 'Plante', column: 'Colonne', pedestal: SENS('Socle', 'pedestal'), rope: 'Cordon', rug: 'Tapis', lamp: 'Lampadaire', vase: 'Vase', piano: 'Piano', table: 'Table', screen: 'Paravent'};
    const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[c]));
    const isWallKind = k => !['decor', 'seat', 'stairs'].includes(k);
    const tourKinds = k => !['decor', 'seat', 'stairs'].includes(k);
    const SPOTTABLE = new Set(['photo', 'document', 'artwork', 'object', 'video', 'tree', 'map', 'diagram']);
    /** 💡 un spot sur cette œuvre : choisi dans l'aménagement, sinon sur les éléments de la visite guidée */
    const isSpot = it => (it?.settings?.spot !== undefined ? !!it.settings.spot : SPOTTABLE.has(it?.kind) && !!Number(it?.in_tour ?? 1));
    const KIND_ICON = {photo: '🖼️', document: '📜', artwork: '🎨', object: '🏺', text: '🔤', decor: '🪴', seat: '🪑', video: '🎬', tree: '🌳', map: '🗺', diagram: '📈', stairs: '🪜'};

    const isNum = v => v !== null && v !== undefined && v !== '' && !isNaN(Number(v));
    /** Position le long d'un mur (« along ») ↔ coordonnée du plan (x pour le fond et l'entrée, z pour les côtés). */
    const alongOf = (wall, world) => (wall === 'front' || wall === 'right') ? -world : world;
    /** Les limites où l'on peut accrocher sur un mur (l'entrée garde la place des portes). */
    const wallLimit = (wall, W, D, half = 0) => wall === 'front' ? Math.max(0, W / 2 - 2.05 - half) : Math.max(0, (wall === 'back' ? W : D) / 2 - 0.35 - half);
    /** Demi-largeur approximative d'un élément accroché (cadre ou texte), pour qu'il ne déborde ni sur une porte ni dans un coin. */
    const halfWidth = it => it.kind === 'text' ? Math.min(1.3, 1.3 * (Number(it.settings?.scale) || 1)) : it.kind === 'tree' ? Math.min(4.3, 2.2 * (Number(it.settings?.scale) || 1)) : Math.min(1.25, 0.5 * 1.35 * (Number(it.settings?.scale) || 1) + 0.15);
    /**
     * 🗺️ Plan du musée (settings.plan) : chaque salle a sa place vue de dessus (settings.mx, mz : coin du fond à gauche,
     * en mètres ; le haut du plan est le mur du fond). Deux salles qui se touchent par un mur, sur au moins 1,6 m,
     * sont reliées par une porte au milieu de la partie commune (sauf si on l'a fermée : settings.closed « id-id »).
     * Sans plan : null, et les salles s'enchaînent comme avant (portes sur le mur d'entrée).
     * Rend, pour chaque salle, ses portes : [{wall, along, to (n° de salle), key}].
     */
    const roomKey = (r, i) => String(r?.id ?? r?.key ?? 'i' + i); // site exporté : « iN », fixé à l'export (une salle fermée ne décale rien)
    function museumRects(rooms) {
        let right = 0;
        const rects = rooms.map((r, i) => { const [W, D] = roomSize(r.settings); const st = r.settings || {}; return {i, W, D, x: isNum(st.mx) ? Number(st.mx) : null, z: isNum(st.mz) ? Number(st.mz) : null}; });
        rects.forEach(r => { if (r.x !== null && r.z !== null) right = Math.max(right, r.x + r.W); });
        // les salles pas encore placées : à la suite, à droite (alignées sur le mur d'entrée)
        const maxD = Math.max(10, ...rects.map(r => r.D));
        rects.forEach(r => { if (r.x === null || r.z === null) { r.x = right; r.z = maxD - r.D; right += r.W; } });
        return rects;
    }
    function museumDoors(rooms, settings = {}) {
        if (!settings?.plan) return null;
        const rects = museumRects(rooms), closed = new Set(Array.isArray(settings.closed) ? settings.closed : []), out = rooms.map(() => []);
        const near = (a, b) => Math.abs(a - b) < 0.05;
        for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) {
            if (levelOf(rooms[a]) !== levelOf(rooms[b])) continue; // 🪜 deux étages : reliés par l'escalier, pas par une porte
            const A = rects[a], B = rects[b], k1 = roomKey(rooms[a], a), k2 = roomKey(rooms[b], b), key = [k1, k2].sort().join('-');
            if (closed.has(key)) continue;
            const add = (P, wP, Q, wQ, mid) => { // mid : coordonnée du plan (x ou z) du milieu de la porte
                const cP = wP === 'back' || wP === 'front' ? mid - (P.x + P.W / 2) : mid - (P.z + P.D / 2), cQ = wQ === 'back' || wQ === 'front' ? mid - (Q.x + Q.W / 2) : mid - (Q.z + Q.D / 2);
                out[P.i].push({wall: wP, along: alongOf(wP, cP), to: Q.i, key}); out[Q.i].push({wall: wQ, along: alongOf(wQ, cQ), to: P.i, key});
            };
            const zLo = Math.max(A.z, B.z), zHi = Math.min(A.z + A.D, B.z + B.D), xLo = Math.max(A.x, B.x), xHi = Math.min(A.x + A.W, B.x + B.W);
            if (zHi - zLo >= 1.6) { if (near(A.x + A.W, B.x)) add(A, 'right', B, 'left', (zLo + zHi) / 2); else if (near(B.x + B.W, A.x)) add(B, 'right', A, 'left', (zLo + zHi) / 2); }
            if (xHi - xLo >= 1.6) { if (near(A.z + A.D, B.z)) add(A, 'front', B, 'back', (xLo + xHi) / 2); else if (near(B.z + B.D, A.z)) add(B, 'front', A, 'back', (xLo + xHi) / 2); }
        }
        return out;
    }
    /** Répartit n éléments le long d'un mur, en laissant la place des portes (± 1 m autour de chacune) */
    function freeSlots(len, doorAlongs, n) {
        let free = [[-len / 2, len / 2]];
        doorAlongs.forEach(d => { free = free.flatMap(([a, b]) => { const lo = d - 1, hi = d + 1; if (hi <= a || lo >= b) return [[a, b]]; return [[a, Math.max(a, lo)], [Math.min(b, hi), b]].filter(([x, y]) => y - x > 0.05); }); });
        const total = free.reduce((s, [a, b]) => s + b - a, 0) || len, slot = total / Math.max(1, n);
        return Array.from({length: n}, (_, k) => { let t = slot * (k + 0.5); for (const [a, b] of free) { if (t <= b - a) return {along: a + t, slot}; t -= b - a; } return {along: 0, slot}; });
    }
    /** Un élément placé à la main qui tomberait devant une porte est poussé juste à côté (du côté le plus proche qui a la place). */
    function clearDoors(along, half, limit, doorAlongs) {
        const gap = 0.7 + half, hits = a => doorAlongs.some(d => Math.abs(a - d) < gap - 0.001);
        if (!hits(along)) return along;
        const tries = doorAlongs.flatMap(d => [d - gap, d + gap]).filter(a => Math.abs(a) <= limit + 0.001 && !hits(a)).sort((a, b) => Math.abs(a - along) - Math.abs(b - along));
        return tries.length ? tries[0] : along;
    }
    /**
     * Où va chaque élément d'une salle : sur un mur (position, hauteur) ou au milieu (x, z, orientation).
     * Placé à la main sur le plan (settings.along / y, ou px / pz / rot), sinon réparti tout seul.
     * Servi aussi au plan de l'aménagement, pour qu'il montre exactement la même chose que la visite.
     */
    function layoutRoom(room, doors = null) {
        const [W, D] = roomSize(room.settings);
        const spots = new Map();
        const byWall = {back: [], left: [], right: [], front: []}; const center = [];
        (room.items || []).forEach(it => { if (!isWallKind(it.kind) || it.wall === 'center') center.push(it); else (byWall[it.wall] || byWall.back).push(it); });
        Object.entries(byWall).forEach(([wall, list]) => {
            const auto = list.filter(it => !isNum(it.settings?.along));
            const full = wall === 'back' || wall === 'front' ? W : D;
            const len = full - (wall === 'front' && !doors ? 5.4 : 1.4), slot = auto.length ? len / auto.length : len;
            const slots = doors ? freeSlots(len, doors.filter(d => d.wall === wall).map(d => d.along), auto.length) : null; // avec le plan du musée : pas devant une porte
            list.forEach(it => {
                let along, sl;
                if (isNum(it.settings?.along)) { along = clearDoors(alongOf(wall, Math.max(-1, Math.min(1, Number(it.settings.along))) * wallLimit(wall, W, D, halfWidth(it))), halfWidth(it), wallLimit(wall, W, D, halfWidth(it)), doors ? doors.filter(d => d.wall === wall).map(d => d.along) : []); sl = Math.min(len, 2.6); }
                else if (slots) { ({along, slot: sl} = slots[auto.indexOf(it)]); }
                else { along = -len / 2 + slot * (auto.indexOf(it) + 0.5); sl = slot; }
                spots.set(it, {wall, along, slot: sl, y: isNum(it.settings?.y) ? Math.max(0.6, Math.min(3.4, Number(it.settings.y))) : null});
            });
        });
        const auto = center.filter(it => !(isNum(it.settings?.px) && isNum(it.settings?.pz)));
        const n = auto.length, usableW = W - 4, usableD = D - 5.2;
        const cols = Math.max(1, Math.min(n || 1, Math.round(Math.sqrt(n * usableW / usableD)) || 1)), rows = Math.ceil((n || 1) / cols);
        center.forEach(it => {
            let x, z;
            if (isNum(it.settings?.px) && isNum(it.settings?.pz)) { x = Number(it.settings.px) * (W / 2 - 1); z = Number(it.settings.pz) * (D / 2 - 1); }
            else { const k = auto.indexOf(it), c = k % cols, r = Math.floor(k / cols); x = -usableW / 2 + usableW * (c + 0.5) / cols; z = -usableD / 2 + 0.2 + usableD * (r + 0.5) / rows; }
            spots.set(it, {center: true, x, z, rot: isNum(it.settings?.rot) ? Number(it.settings.rot) * Math.PI / 180 : 0});
        });
        return {W, D, spots};
    }

    function wrapLines(ctx, text, maxWidth) {
        const out = [];
        String(text || '').split('\n').forEach(par => {
            let line = '';
            par.split(/\s+/).filter(Boolean).forEach(word => {
                const next = line ? line + ' ' + word : word;
                if (ctx.measureText(next).width > maxWidth && line) { out.push(line); line = word; } else line = next;
            });
            out.push(line);
        });
        return out;
    }

    /* ═════════ Les dessins communs (visite, aménagement, impression, 📐 atelier de mise en page) ═════════ */
    const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
    function fitText(ctx, text, maxW, size, weight = 600, family = 'Georgia, serif', min = 10) {
        let f = size; ctx.font = `${weight} ${f}px ${family}`;
        while (f > min && ctx.measureText(text).width > maxW) { f -= 1; ctx.font = `${weight} ${f}px ${family}`; }
        return f;
    }
    /**
     * 🌳 L'arbre peint : médaillons ronds, traits noirs ; ancêtres (racine en bas) ou descendants (racine en haut).
     * nodes = [{k, p, gen, pid, name, years, hidden}] → {canvas, hits: [{x0, y0, x1, y1 (0 à 1, depuis le haut), node}]}
     */
    function drawTree(nodes, o = {}) {
        const W = o.w || 2000, H = o.h || 1100, c = canvasOf(W, H), g = c.getContext('2d'), hits = [];
        const accent = o.accent || '#111111', fam = o.font ? `"${String(o.font).replace(/"/g, '')}", Georgia, serif` : 'Georgia, serif', desc = o.dir === 'desc';
        g.fillStyle = o.bg || '#ffffff'; g.fillRect(0, 0, W, H);
        const top = o.title ? 120 : 40;
        if (o.title) { g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, o.title, W - 120, 64, 800, fam); g.fillText(o.title, W / 2, 62); }
        const list = (nodes || []).filter(Boolean), maxGen = Math.max(0, ...list.map(n => n.gen)), rows = maxGen + 1;
        const rowH = (H - top - 40) / rows, pos = new Map();
        if (!list.length) { g.fillStyle = '#777'; g.textAlign = 'center'; g.font = `500 40px ${fam}`; g.fillText(o.empty || '', W / 2, H / 2); return {canvas: c, hits}; }
        if (!desc) list.forEach(n => { const slots = 2 ** n.gen, idx = n.k - slots; pos.set(n.k, {x: (idx + 0.5) * W / slots, y: H - 40 - rowH * (n.gen + 0.5)}); });
        else { // les descendants : chaque branche prend la place de ses feuilles
            const kids = new Map(); list.forEach(n => { if (n.p) { if (!kids.has(n.p)) kids.set(n.p, []); kids.get(n.p).push(n); } });
            const leaves = n => (kids.get(n.k) || []).reduce((a, k) => a + leaves(k), 0) || 1, total = leaves(list[0]);
            const place = (n, x0) => { const span = leaves(n) * W / total; pos.set(n.k, {x: x0 + span / 2, y: top + rowH * (n.gen + 0.5)}); let x = x0; (kids.get(n.k) || []).forEach(k => { place(k, x); x += leaves(k) * W / total; }); };
            place(list[0], 0);
        }
        g.strokeStyle = '#111'; g.lineWidth = 4;
        list.forEach(n => { const a = pos.get(n.k), b = pos.get(n.p); if (!a || !b) return; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x, (a.y + b.y) / 2); g.lineTo(b.x, (a.y + b.y) / 2); g.lineTo(b.x, b.y); g.stroke(); });
        list.forEach(n => {
            const q = pos.get(n.k); if (!q) return;
            const slots = desc ? list.filter(x => x.gen === n.gen).length : 2 ** n.gen, r = Math.max(26, Math.min(rowH * 0.42, W / slots * 0.46));
            g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = n.gen === 0 ? 8 : 5; g.strokeStyle = n.hidden ? '#999' : accent;
            if (n.hidden) g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
            g.fillStyle = n.hidden ? '#888' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
            const label = n.hidden ? (o.livingLabel || 'personne vivante') : (n.name || '?'), words = label.split(/\s+/), maxW = r * 1.7;
            const f = Math.max(10, Math.min(r * 0.42, 34)); g.font = `700 ${f}px ${fam}`;
            const lines = []; let line = ''; words.forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }); lines.push(line);
            const shown = lines.slice(0, 3), lh = f * 1.1, y0 = q.y - (shown.length - 1) * lh / 2 - (n.years && !n.hidden ? lh * 0.4 : 0);
            shown.forEach((l, i) => { fitText(g, l, maxW, f, 700, fam, 8); g.fillText(l, q.x, y0 + i * lh); });
            if (n.years && !n.hidden) { g.font = `500 ${Math.max(9, f * 0.72)}px ${fam}`; g.fillStyle = '#444'; g.fillText(n.years, q.x, y0 + shown.length * lh); }
            hits.push({x0: (q.x - r) / W, y0: (q.y - r) / H, x1: (q.x + r) / W, y1: (q.y + r) / H, node: n});
        });
        return {canvas: c, hits};
    }
    /** 📅 La frise du couloir du temps : une décennie = même largeur ; chaque date est une étiquette (clic = aller à l'œuvre) */
    function drawFrieze(entries, o = {}) {
        const list = (entries || []).filter(e => Number.isFinite(Number(e.year))).sort((a, b) => a.year - b.year);
        const W = o.w || Math.max(1800, Math.min(8000, (o.len || 20) * 240)), H = o.h || 560, c = canvasOf(W, H), g = c.getContext('2d'), hits = [];
        const accent = o.accent || '#055dff', fam = o.font ? `"${String(o.font).replace(/"/g, '')}", Georgia, serif` : 'Georgia, serif';
        g.fillStyle = o.bg || '#ffffff'; g.fillRect(0, 0, W, H);
        if (!list.length) { g.fillStyle = '#666'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 40px ${fam}`; g.fillText(o.empty || '', W / 2, H / 2); return {canvas: c, hits}; }
        const d0 = Math.floor(list[0].year / 10) * 10, d1 = Math.floor(list[list.length - 1].year / 10) * 10 + 10, m = 70, X = y => m + (y - d0) / Math.max(10, d1 - d0) * (W - 2 * m), axis = H / 2;
        g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(m - 20, axis); g.lineTo(W - m + 20, axis); g.stroke();
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let y = d0; y <= d1; y += 10) { const x = X(y); g.lineWidth = 4; g.beginPath(); g.moveTo(x, axis - 16); g.lineTo(x, axis + 16); g.stroke(); g.fillStyle = '#111'; g.font = `700 26px ${fam}`; g.fillText(String(y), x, axis + (y % 20 ? -36 : 38)); }
        const lanes = {up: [-1e9, -1e9, -1e9], down: [-1e9, -1e9, -1e9]};
        list.forEach((e, i) => {
            const side = i % 2 ? 'down' : 'up', x = X(e.year), text = `${e.year} · ${String(e.label || '').slice(0, 46)}`;
            g.font = `600 24px ${fam}`; const tw = Math.min(380, g.measureText(text).width + 24), bh = 44;
            let lane = lanes[side].findIndex(end => end < x - tw / 2 - 6); if (lane < 0) lane = lanes[side].indexOf(Math.min(...lanes[side]));
            lanes[side][lane] = x + tw / 2;
            const by = side === 'up' ? axis - 70 - lane * 56 - bh : axis + 70 + lane * 56, bx = Math.max(4, Math.min(W - tw - 4, x - tw / 2));
            g.strokeStyle = accent; g.lineWidth = 3; g.beginPath(); g.moveTo(x, axis); g.lineTo(x, side === 'up' ? by + bh : by); g.stroke();
            g.fillStyle = '#ffffff'; g.fillRect(bx, by, tw, bh); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(bx, by, tw, bh);
            g.fillStyle = '#111'; fitText(g, text, tw - 16, 24, 600, fam, 12); g.fillText(text, bx + tw / 2, by + bh / 2);
            g.fillStyle = accent; g.beginPath(); g.arc(x, axis, 9, 0, Math.PI * 2); g.fill();
            hits.push({x0: bx / W, y0: by / H, x1: (bx + tw) / W, y1: (by + bh) / H, entry: e});
        });
        return {canvas: c, hits};
    }
    /** 🗓 L'affiche d'une exposition temporaire (à l'entrée du musée, à imprimer, ou pour l'atelier) */
    function drawPoster(o = {}) {
        const W = 1000, H = 1414, c = canvasOf(W, H), g = c.getContext('2d'), accent = o.accent || '#055dff', fam = o.font ? `"${String(o.font).replace(/"/g, '')}", Georgia, serif` : 'Georgia, serif';
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#111'; g.lineWidth = 14; g.strokeRect(30, 30, W - 60, H - 60);
        g.fillStyle = accent; g.fillRect(30, 30, W - 60, 150);
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, o.kicker || 'EXPOSITION TEMPORAIRE', W - 160, 52, 800, fam); g.fillText(o.kicker || 'EXPOSITION TEMPORAIRE', W / 2, 105);
        g.fillStyle = '#111'; const words = String(o.title || '').split(/\s+/); let line = '', y = 360; const lines = [];
        g.font = `800 96px ${fam}`; words.forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 180 && line) { lines.push(line); line = w; } else line = t; }); lines.push(line);
        lines.slice(0, 4).forEach(l => { fitText(g, l, W - 180, 96, 800, fam); g.fillText(l, W / 2, y); y += 112; });
        g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(W / 2 - 160, y + 10); g.lineTo(W / 2 + 160, y + 10); g.stroke();
        if (o.sub) { fitText(g, o.sub, W - 180, 44, 500, fam); g.fillText(o.sub, W / 2, y + 90); }
        if (o.dates) { g.fillStyle = accent; fitText(g, o.dates, W - 180, 46, 700, fam); g.fillText(o.dates, W / 2, H - 260); }
        if (o.room) { g.fillStyle = '#111'; fitText(g, o.room, W - 180, 40, 600, fam); g.fillText(o.room, W / 2, H - 180); }
        return c;
    }
    /** 🏛 Le papier peint d'un décor d'époque (un carreau de 1 m qui se répète), couleurs tirées de celle des murs */
    function wallpaperTile(decor, wall = '#ffffff', size = 256) {
        const c = canvasOf(size, size), g = c.getContext('2d'), s = size, base = shade(wall, 0.25), dark = shade(wall, -0.35), mid = shade(wall, -0.15);
        g.fillStyle = base; g.fillRect(0, 0, s, s); g.strokeStyle = '#111'; g.fillStyle = mid; g.lineWidth = 2;
        if (decor === '1900') { // fleurs en semis et rayures fines
            g.strokeStyle = mid; for (let x = 0; x < s; x += s / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke(); }
            [[s / 4, s / 4], [3 * s / 4, 3 * s / 4]].forEach(([x, y]) => { g.fillStyle = dark; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; g.beginPath(); g.ellipse(x + Math.cos(a) * 12, y + Math.sin(a) * 12, 10, 6, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); });
        } else if (decor === 'artdeco') { // éventails et lignes dorées
            const gold = '#b8963e'; g.lineWidth = 3;
            [[0, s / 2], [s / 2, s], [s, s / 2], [s / 2, 0]].forEach(([x, y]) => { for (let r = 20; r <= s / 2; r += 22) { g.strokeStyle = r % 44 ? gold : dark; g.beginPath(); g.arc(x, y, r, Math.PI, 2 * Math.PI); g.stroke(); } });
        } else if (decor === '50s') { // pois et boomerangs
            g.fillStyle = dark; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc((k * 97) % s, (k * 61 + 30) % s, 8, 0, Math.PI * 2); g.fill(); }
            g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 180); g.quadraticCurveTo(90, 120, 150, 170); g.quadraticCurveTo(95, 150, 40, 180); g.stroke();
        } else if (decor === '70s') { // grands ronds et bandes
            ['#d97a1e', dark, mid].forEach((col, k) => { g.strokeStyle = col; g.lineWidth = 16; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 12 - k * 26, 0, Math.PI * 2); g.stroke(); });
        }
        return c;
    }
    /** 🗺️ le plan des salles (vu de dessus) en SVG : un étage, ses portes, le jardin, l'entrée */
    function planSvg(rooms, settings = {}, level = 0) {
        const rects = museumRects(rooms), idx = rooms.map((r, i) => i).filter(i => levelOf(rooms[i]) === level);
        if (!idx.length) return '';
        const x0 = Math.min(...idx.map(i => rects[i].x)) - 1, z0 = Math.min(...idx.map(i => rects[i].z)) - 1, x1 = Math.max(...idx.map(i => rects[i].x + rects[i].W)) + 1, z1 = Math.max(...idx.map(i => rects[i].z + rects[i].D)) + 2;
        let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" font-family="Georgia, serif">`;
        idx.forEach(i => { const r = rects[i], g = !!rooms[i].settings?.garden; h += `<rect x="${r.x}" y="${r.z}" width="${r.W}" height="${r.D}" fill="${g ? '#e3f1d6' : '#ffffff'}" stroke="#111" stroke-width="0.18"/><text x="${r.x + r.W / 2}" y="${r.z + r.D / 2}" font-size="${Math.max(0.7, Math.min(1.3, r.W / 9))}" text-anchor="middle" dominant-baseline="middle">${g ? '🌿 ' : ''}${i + 1} · ${esc(String(rooms[i].name || '').slice(0, 22))}</text>${rooms[i].items?.some(it => it.kind === 'stairs') ? `<text x="${r.x + r.W - 1}" y="${r.z + 1.3}" font-size="1.1" text-anchor="middle">🪜</text>` : ''}`; });
        if (level === 0 && idx.includes(0)) { const r = rects[0]; h += `<text x="${r.x + r.W / 2}" y="${r.z + r.D + 1.2}" font-size="0.9" text-anchor="middle">▲ ${esc(T('Entrée'))}</text>`; }
        return h + '</svg>';
    }
    const levelName = l => (l < 0 ? T('Cave') : l === 0 ? T('Rez-de-chaussée') : l === 1 ? T('1er étage') : l === 2 ? T('2e étage') : T('{level}e étage', {level: String(l)}));
    /** 🎟 la feuille A4 : deux billets à découper (sans numéro) et le plan des salles, avec les étages et le jardin */
    function ticketHtml(data, rooms) {
        const levels = [...new Set(rooms.map(levelOf))].sort((a, b) => a - b), name = esc(data.title || T('Musée de famille'));
        const ticket = `<div class="tk"><div class="tk-h">${name}</div><p>${esc(T('Visite du'))} ____ / ____ / ______</p><p>${esc(T('Visiteur :'))} ______________________</p><p>${esc(T('Ma salle préférée :'))} ${rooms.slice(0, 8).map((r, i) => `☐ ${r.settings?.garden ? esc(T('Jardin')) : i + 1}`).join(' ')}</p><div class="tk-f"><b>${esc(T('ENTRÉE'))}</b> ${esc(T('gratuite'))}</div></div>`;
        return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${name} — ${esc(T('Billet et plan'))}</title><style>@page{size:A4;margin:12mm}body{font-family:Georgia,serif;color:#111;margin:0}
            .tks{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.tk{border:1.2mm solid #111;padding:5mm;border-style:solid;position:relative}.tk-h{font-weight:800;font-size:14pt;letter-spacing:.06em;text-transform:uppercase;border-bottom:.6mm solid #111;padding-bottom:2mm;margin-bottom:3mm}
            .tk p{margin:2.5mm 0;font-size:11pt}.tk-f{margin-top:4mm;font-size:12pt}.cut{border-top:.4mm dashed #111;margin:7mm 0 5mm;text-align:center;font-size:9pt}h2{font-size:14pt;margin:3mm 0}.pl svg{width:100%;max-height:${levels.length > 1 ? 85 : 165}mm}</style></head><body>
            <div class="tks">${ticket}${ticket}</div><div class="cut">✂</div><h2>${esc(T('Plan du musée'))}</h2>${levels.map(l => `<div class="pl">${levels.length > 1 ? `<h3>${esc(levelName(l))}</h3>` : ''}${planSvg(rooms, data.settings, l)}</div>`).join('')}</body></html>`;
    }
    /** 💌 les cartes postales : quatre par feuille A4 (format A6), recto image avec liseré blanc de 4 mm, verso le cartel et des lignes d'adresse */
    function postcardsHtml(cards, title = '') {
        const pages = []; for (let i = 0; i < cards.length; i += 4) pages.push(cards.slice(i, i + 4));
        const recto = c => `<div class="pc pc-r">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<div class="pc-t">${esc(c.title || '')}</div>`}</div>`;
        const verso = c => `<div class="pc pc-v"><div class="pc-l"><b>${esc(c.title || '')}</b><p>${esc(c.cartel || '').replace(/\n/g, '<br>')}</p><small>${esc(c.room || '')}</small><small class="pc-m">${esc(T('Souvenir du musée'))} ${esc(title)}</small></div><div class="pc-a"><span class="pc-st"></span><i></i><i></i><i></i><i></i></div></div>`;
        // verso : les colonnes inversées pour tomber au dos de la bonne image (impression recto-verso, bord long)
        return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(T('Cartes postales'))}</title><style>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Georgia,serif;color:#111}
            .pg{width:297mm;height:210mm;display:grid;grid-template-columns:148.5mm 148.5mm;grid-template-rows:105mm 105mm;page-break-after:always;overflow:hidden}.pc{box-sizing:border-box;width:148.5mm;height:105mm;outline:.2mm dashed #bbb}
            .pc-r{padding:4mm;background:#fff}.pc-r img{width:100%;height:100%;object-fit:cover;display:block}.pc-t{height:100%;display:flex;align-items:center;justify-content:center;font-size:18pt;border:.5mm solid #111;text-align:center;padding:6mm}
            .pc-v{display:grid;grid-template-columns:1fr 1fr;gap:6mm;padding:9mm}.pc-l{border-right:.4mm solid #111;padding-right:5mm;font-size:10pt;display:flex;flex-direction:column;gap:2mm}.pc-l p{margin:0;font-style:italic}.pc-m{margin-top:auto;color:#555}
            .pc-a{display:flex;flex-direction:column;justify-content:flex-end;gap:10mm;position:relative}.pc-a i{display:block;border-bottom:.3mm solid #111}.pc-st{position:absolute;right:0;top:0;width:20mm;height:24mm;border:.4mm dashed #111}</style></head><body>
            ${pages.map(p => `<div class="pg">${[0, 1, 2, 3].map(i => p[i] ? recto(p[i]) : '<div class="pc"></div>').join('')}</div><div class="pg">${[1, 0, 3, 2].map(i => p[i] ? verso(p[i]) : '<div class="pc"></div>').join('')}</div>`).join('')}</body></html>`;
    }
    /** 🧒 le diplôme de grand explorateur (A4 paysage), avec le prénom de l'enfant */
    function drawDiploma(o = {}) {
        const W = 1754, H = 1240, c = canvasOf(W, H), g = c.getContext('2d'), accent = o.accent || '#055dff', fam = o.font ? `"${String(o.font).replace(/"/g, '')}", Georgia, serif` : 'Georgia, serif';
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#111'; g.lineWidth = 16; g.strokeRect(40, 40, W - 80, H - 80); g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(80, 80, W - 160, H - 160);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111';
        const line = (t, y, size, w = 700) => { fitText(g, t, W - 300, size, w, fam); g.fillText(t, W / 2, y); };
        line(T('DIPLÔME'), 250, 130, 800); line(T('de grand explorateur du musée'), 380, 58, 500);
        g.fillStyle = accent; line(o.name || '', 560, 120, 800); g.fillStyle = '#111';
        line(T('qui a retrouvé les {n} objets de la famille', {n: o.n || 5}), 720, 52, 500); if (o.family) line(o.family, 800, 52, 700); line(o.date || '', 920, 42, 500);
        g.beginPath(); g.arc(W - 330, H - 300, 110, 0, Math.PI * 2); g.fillStyle = accent; g.fill(); g.fillStyle = '#fff'; g.font = `800 96px ${fam}`; g.fillText('★', W - 330, H - 296);
        return c;
    }
    /** 📸 la photo souvenir dans un cadre (blanc, polaroïd, doré), avec le nom du musée, de la salle et la date */
    function drawSouvenir(img, frame = 'white', text = '') {
        const iw = img.width, ih = img.height, pad = Math.round(iw * 0.04), bottom = frame === 'polaroid' ? Math.round(iw * 0.16) : Math.round(iw * 0.08);
        const c = canvasOf(iw + pad * 2, ih + pad + bottom), g = c.getContext('2d');
        if (frame === 'gold') { const gr = g.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, '#c9a13b'); gr.addColorStop(0.5, '#f1d77a'); gr.addColorStop(1, '#a8812a'); g.fillStyle = gr; } else g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height); g.drawImage(img, pad, pad, iw, ih); g.strokeStyle = '#111'; g.lineWidth = Math.max(2, iw / 400); g.strokeRect(pad, pad, iw, ih); g.strokeRect(1, 1, c.width - 2, c.height - 2);
        if (text) { g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, text, c.width - pad * 2, Math.round(bottom * 0.36), 600, 'Georgia, serif'); g.fillText(text, c.width / 2, ih + pad + bottom / 2); }
        return c;
    }

    function mount(THREE, container, data, opts = {}) {
        const today = todayIso();
        const rooms = (data.rooms || []).filter(Boolean).filter(r => roomOpen(r, today)); // 🗓 une exposition finie (rangée dans la Réserve) se ferme toute seule
        rooms.forEach(r => (r.items || []).forEach(it => { it.pid = it.pid ?? it.person_id ?? null; it.person = it.person ?? it.person_name ?? ''; it._room = r; }));
        const allItems = () => rooms.flatMap(r => r.items || []);
        const hunt = (data.settings?.hunt?.items || []).map(h => ({...h, it: allItems().find(x => Number(x.id) === Number(h.id))})).filter(h => h.it);
        const hasMusic = !!(data.music || rooms.some(r => r.music));
        let voiceRate = 1; // vitesse de la voix de synthèse, gardée d'une visite à l'autre
        try { voiceRate = [0.75, 1, 1.25, 1.5, 1.75, 2].includes(Number(localStorage.getItem('lcnda-museum-voice-rate'))) ? Number(localStorage.getItem('lcnda-museum-voice-rate')) : 1; } catch (_) {}
        container.classList.add('lcnda-museum');
        container.innerHTML = `<div class="lm-canvas"></div>
            <header class="lm-top"><div class="lm-title"><strong>${esc(data.title || 'Musée de famille')}</strong><span data-lm-room></span></div>
                <div class="lm-actions"><select data-lm-rooms aria-label="Aller dans une salle">${rooms.map((r, i) => `<option value="${i}">${i + 1}. ${esc(r.name || SENS('Salle', 'room'))}</option>`).join('')}</select>
                <button type="button" data-lm-tour>▶ Visite guidée</button>${data.settings?.guestbook === false ? '' : '<button type="button" data-lm-book>📖 Livre d’or</button>'}<button type="button" data-lm-catalog>🗂 Catalogue</button>
                <button type="button" data-lm-voice title="Lire à voix haute les cartels sans enregistrement">${opts.voice === false ? '🔇' : '🔊'}</button><select data-lm-rate title="Vitesse de la voix de synthèse (pas des enregistrements)" aria-label="Vitesse de la voix">${[0.75, 1, 1.25, 1.5, 1.75, 2].map(r => `<option value="${r}" ${r === voiceRate ? 'selected' : ''}>×${String(r).replace('.', ',')}</option>`).join('')}</select>${opts.canEdit ? '<button type="button" data-lm-edit>✎ Aménager</button>' : ''}${opts.onExit ? '<button type="button" data-lm-exit title="Retour" aria-label="Retour">×</button>' : ''}</div>
                <div class="lm-tools" data-lm-tools>${[['search', '🔎', T('Chercher')], ['easy', '🔠', T('Lecture facile')], ['life', '👣', T('Suivre une vie')], ...(hasMusic ? [['music', '🎵', T('Musique')]] : []), ['photo', '📸', T('Photo souvenir')], ...(hunt.length >= 3 ? [['hunt', '🧒', T('Jouer')]] : []), ['ticket', '🎟', T('Billet et plan')], ['cards', '💌', T('Cartes postales')]]
                    .map(([k, ic, l]) => `<button type="button" data-lm-tool="${k}" title="${esc(l)}" aria-label="${esc(l)}"><span aria-hidden="true">${ic}</span><span class="lm-tl">${esc(l)}</span></button>`).join('')}
                    <label class="lm-light" title="${esc(T('Lumière'))}"><span aria-hidden="true">💡</span><select data-lm-light aria-label="${esc(T('Lumière'))}">${[['day', '☀️ ' + T('Jour')], ['evening', '🌇 ' + T('Soir')], ['night', '🌙 ' + T('Nuit')]].map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label></div></header>
            <div class="lm-status" data-lm-status hidden></div>
            <div class="lm-hunt" data-lm-huntbar hidden></div>
            <div class="lm-caption" data-lm-caption hidden></div>
            <div class="lm-tourbar" data-lm-tourbar hidden><button type="button" data-lm-t="prev" title="Précédent">⏮</button><button type="button" data-lm-t="pause" title="Pause">⏸</button><button type="button" data-lm-t="next" title="Suivant">⏭</button><button type="button" data-lm-t="stop" title="Arrêter la visite">⏹</button><span data-lm-tourpos></span></div>
            <footer class="lm-help">Flèches ou Z Q S D : se déplacer · glisser : regarder · clic sur une œuvre : la voir de près · clic au sol : y aller</footer>
            <div class="lm-overlay" data-lm-overlay hidden></div>`;
        const $ = s => container.querySelector(s);
        const mountEl = $('.lm-canvas');
        const renderer = new THREE.WebGLRenderer({antialias: true});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.tabIndex = 0;
        mountEl.appendChild(renderer.domElement);
        const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 120);
        const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
        const loader = new THREE.TextureLoader();
        let scene = null, target = null, targets = [], roomIndex = -1, W = 14, D = 10, dirty = true, disposed = false;
        let yaw = 0, pitch = 0;
        const pos = new THREE.Vector3(0, EYE, 3);
        let anim = null; // déplacement doux de la caméra
        let voice = opts.voice !== false;

        const ink = () => new THREE.LineBasicMaterial({color: 0x111111});
        function outline(mesh) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), ink()); e.position.copy(mesh.position); e.rotation.copy(mesh.rotation); e.scale.copy(mesh.scale); (mesh.parent || target || scene).add(e); return e; }
        const put = obj => { (target || scene).add(obj); return obj; }; // dans le groupe en cours (élément tourné au milieu de la salle) ou dans la salle
        function box(w, h, d, x, y, z, color = 0xffffff, parent = null) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({color}));
            m.position.set(x, y, z); (parent || target || scene).add(m);
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), ink()); e.position.copy(m.position); (parent || target || scene).add(e);
            return m;
        }
        function cyl(rt, rb, h, x, y, z, color = 0xffffff, seg = 18, parent = null) {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), new THREE.MeshBasicMaterial({color}));
            m.position.set(x, y, z); (parent || target || scene).add(m);
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), ink()); e.position.copy(m.position); (parent || target || scene).add(e);
            return m;
        }
        function textTexture(lines, {width = 900, pad = 40, bg = '#ffffff', fg = '#111111', border = 0, sizes = [56, 30]} = {}) {
            const c = document.createElement('canvas'), ctx = c.getContext('2d');
            const font = (i) => `${i === 0 ? 800 : 500} ${sizes[Math.min(i, sizes.length - 1)]}px Georgia, 'Times New Roman', serif`;
            const rows = [];
            lines.forEach((t, i) => { ctx.font = font(i); wrapLines(ctx, t, width - pad * 2).forEach(l => rows.push([l, i])); });
            const lh = i => sizes[Math.min(i, sizes.length - 1)] * 1.32;
            const height = Math.max(80, Math.ceil(rows.reduce((h, [, i]) => h + lh(i), 0) + pad * 2));
            c.width = width; c.height = height;
            if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height); }
            if (border) { ctx.lineWidth = border; ctx.strokeStyle = fg; ctx.strokeRect(border / 2, border / 2, width - border, height - border); }
            ctx.fillStyle = fg; ctx.textBaseline = 'top';
            let y = pad; rows.forEach(([l, i]) => { ctx.font = font(i); ctx.fillText(l, pad, y); y += lh(i); });
            const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
            return {tex, aspect: width / height};
        }
        function plane(tex, w, h, transparent = false) {
            return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, transparent, side: THREE.DoubleSide}));
        }
        /** Place un objet contre un mur, à la distance « along » du centre du mur, à la hauteur y. */
        function onWall(obj, wall, along, y, off = 0.02) {
            if (wall === 'back') { obj.position.set(along, y, -D / 2 + off); obj.rotation.y = 0; }
            if (wall === 'front') { obj.position.set(-along, y, D / 2 - off); obj.rotation.y = Math.PI; }
            if (wall === 'left') { obj.position.set(-W / 2 + off, y, along); obj.rotation.y = Math.PI / 2; }
            if (wall === 'right') { obj.position.set(W / 2 - off, y, -along); obj.rotation.y = -Math.PI / 2; }
            return obj;
        }
        const wallNormal = wall => ({back: [0, 1], front: [0, -1], left: [1, 0], right: [-1, 0]}[wall]);
        const wallLength = wall => (wall === 'back' || wall === 'front') ? W : D;

        function disposeScene() {
            if (!scene) return;
            scene.traverse(o => { o.geometry?.dispose?.(); const mats = Array.isArray(o.material) ? o.material : [o.material]; mats.forEach(m => { m?.map?.dispose?.(); m?.dispose?.(); }); });
            scene = null;
        }

        function buildRoom(i) {
            disposeScene(); stopAudio();
            const room = rooms[i]; roomIndex = i;
            const st = room.settings || {};
            [W, D] = roomSize(st);
            scene = new THREE.Scene();
            const garden = !!st.garden, decor = !garden && st.decor && st.decor !== 'none' ? st.decor : '';
            const cave = !garden && levelOf(room) < 0; // 🕯 la cave : murs de pierre, lumière plus basse
            const wallHex = garden ? '#cfe3b5' : cave ? shade(st.wall || data.settings?.wall || '#d8cfbd', -0.22) : (st.wall || data.settings?.wall || '#ffffff');
            const wallColor = new THREE.Color(wallHex);
            scene.background = new THREE.Color(garden ? 0xdcefff : cave ? 0x8f8678 : 0xffffff); scene.userData.bg = scene.background.clone(); // 🌿 le jardin : ciel clair, sans plafond
            targets = []; spinners = []; videoScreens = [];
            const paper = decor ? wallpaperTile(decor, wallHex) : null; // 🏛 décor d'époque : papier peint dessiné, couleurs tirées des murs
            const wallMat = len => { if (!paper) return new THREE.MeshBasicMaterial({color: wallColor, side: THREE.DoubleSide}); const t = new THREE.CanvasTexture(paper); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(len, HEIGHT); return new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide}); };
            const addWall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat(w)); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); outline(m); return m; };
            addWall(W, HEIGHT, 0, HEIGHT / 2, -D / 2, 0); addWall(W, HEIGHT, 0, HEIGHT / 2, D / 2, Math.PI);
            addWall(D, HEIGHT, -W / 2, HEIGHT / 2, 0, Math.PI / 2); addWall(D, HEIGHT, W / 2, HEIGHT / 2, 0, -Math.PI / 2);
            const floorColor = garden || st.floor === 'grass' ? 0xcfe8b8 : st.floor === 'wood' ? (cave ? 0xb9ad98 : 0xefe6d8) : st.floor === 'dark' ? 0x2b2b2b : st.floor === 'stone' || cave ? (cave ? 0xa9a091 : 0xe8e8e3) : 0xfafafa;
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({color: floorColor, side: THREE.DoubleSide}));
            floor.rotation.x = -Math.PI / 2; floor.userData.floor = true; scene.add(floor); targets.push(floor);
            if (!garden) { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({color: cave ? 0x8a806f : 0xf3f3f3, side: THREE.DoubleSide})); ceil.rotation.x = Math.PI / 2; ceil.position.y = HEIGHT; scene.add(ceil); }
            const grid = new THREE.GridHelper(Math.max(W, D), Math.round(Math.max(W, D) / (st.floor === 'wood' ? 0.5 : 1)), garden ? 0xb9d6a0 : st.floor === 'dark' ? 0x444444 : 0xd8d8d8, garden ? 0xc4dfae : st.floor === 'dark' ? 0x3a3a3a : 0xececec);
            grid.position.y = 0.006; grid.scale.set(W / Math.max(W, D), 1, D / Math.max(W, D)); scene.add(grid);
            if (garden) gardenPaths();
            if (decor) periodDecor(decor, wallHex);
            // Plinthes et cimaise : le trait noir qui fait le style de la pièce d'archives
            [['back', W], ['front', W], ['left', D], ['right', D]].forEach(([wall, len]) => {
                const pl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.05), new THREE.MeshBasicMaterial({color: 0xffffff})); onWall(pl, wall, 0, 0.06, 0.03); scene.add(pl); outline(pl);
                const line = new THREE.Mesh(new THREE.BoxGeometry(len, 0.015, 0.01), new THREE.MeshBasicMaterial({color: 0x111111})); onWall(line, wall, 0, 3.05, 0.01); scene.add(line);
            });
            // Nom de la salle en grandes lettres sur le mur du fond
            const title = textTexture([room.name || `Salle ${i + 1}`], {width: 1400, bg: null, sizes: [78], pad: 20});
            const tw = Math.min(W * 0.55, 7.5), tp = plane(title.tex, tw, tw / title.aspect, true); onWall(tp, 'back', 0, 3.65); scene.add(tp);
            // Portes : avec le plan du musée, vers chaque salle voisine ; sinon salle précédente (ou sortie) à gauche et salle
            // suivante à droite, sur le mur d'entrée
            const door = (side, label, action, wall = 'front', along = null) => {
                const g = new THREE.Group(); const x = side === 'left' ? (W / 2 - 1.3) : -(W / 2 - 1.3); // vu de l'intérieur, face au mur d'entrée
                const leaf = plane(textTexture([label, side === 'left' ? '←' : side === 'right' ? '→' : '🚪'], {width: 520, sizes: [44, 70], border: 10}).tex, 1.25, 2.25);
                leaf.userData.action = action; targets.push(leaf); g.add(leaf); leaf.position.y = 1.13;
                const fr = (w, h, px, py) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshBasicMaterial({color: 0xffffff})); b.position.set(px, py, 0); g.add(b); const e = new THREE.LineSegments(new THREE.EdgesGeometry(b.geometry), ink()); e.position.copy(b.position); g.add(e); };
                fr(0.1, 2.4, -0.68, 1.2); fr(0.1, 2.4, 0.68, 1.2); fr(1.46, 0.1, 0, 2.4);
                onWall(g, wall, along ?? -x, 0, 0.05); scene.add(g);
            };
            const planDoors = museumDoors(rooms, data.settings)?.[i] || null;
            if (planDoors) {
                planDoors.forEach(d => door('plan', `${T('Salle {n}', {n: d.to + 1})} : ${rooms[d.to].name || ''}`, {type: 'room', index: d.to}, d.wall, d.along));
                if (i === 0 && opts.onExit) { const busy = planDoors.some(d => d.wall === 'front' && Math.abs(d.along + (W / 2 - 1.3)) < 1.8); door(busy ? 'right' : 'left', 'Sortie', {type: 'exit'}); }
            } else {
                if (i > 0) door('left', `Salle ${i} : ${rooms[i - 1].name || ''}`, {type: 'room', index: i - 1});
                else if (opts.onExit) door('left', 'Sortie', {type: 'exit'});
                if (i < rooms.length - 1) door('right', `Salle ${i + 2} : ${rooms[i + 1].name || ''}`, {type: 'room', index: i + 1});
            }
            // Œuvres aux murs
            const lay = layoutRoom(room, planDoors);
            (room.items || []).forEach(it => { const sp = lay.spots.get(it); if (!sp) return; if (sp.center) placeCenter(it, sp); else placeWallItem(it, sp); });
            if (i === 0 && data.settings?.guestbook !== false) lectern(-W / 2 + 1.6, D / 2 - 2.2);
            if (garden) gardenTree(room);
            if (st.corridor) corridorFrieze();
            if (i === 0) expoPosters();
            $('[data-lm-room]').textContent = `${T('Salle {n}', {n: i + 1})} / ${rooms.length}${levelOf(room) ? ' · ' + levelName(levelOf(room)) : ''} · ${room.name || ''}`;
            $('[data-lm-rooms]').value = String(i);
            applyLight(); lifeMarks(); huntGlow();
            dirty = true;
        }

        function cartelMesh(it, w = 0.5) {
            if (easy) w *= 1.6; // 🔠 lecture facile : cartels agrandis dans la salle
            const lines = [it.title || T('Sans titre'), ...(String(it.cartel || '').split('\n').filter(Boolean))];
            const t = textTexture(lines, {width: 640, sizes: [40, 27], pad: 28, border: 4});
            const m = plane(t.tex, w, w / t.aspect); m.userData.item = it; targets.push(m); return m;
        }
        function loadImage(it, cb) {
            if (!it.image) { Promise.resolve().then(() => { if (!disposed) cb(null); }); return; } // toujours après le retour de framed() (le rappel peut toucher au groupe)
            loader.load(it.image, tex => { if (disposed || !scene) { tex.dispose(); return; } tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; cb(tex); relight(); dirty = true; }, undefined, () => { cb(null); relight(); });
        }
        function framed(it, maxW, maxH, onReady) {
            const g = new THREE.Group();
            loadImage(it, tex => {
                const asp = tex ? (tex.image.width / tex.image.height || 1) : 0.75;
                let w = maxW, h = w / asp; if (h > maxH) { h = maxH; w = h * asp; }
                const frameW = (it.kind === 'artwork' ? 0.09 : 0.045);
                const pic = tex ? plane(tex, w, h) : plane(textTexture([it.title || 'Image'], {width: 600, sizes: [44]}).tex, w, h);
                pic.position.z = 0.03; pic.userData.item = it; targets.push(pic); g.add(pic);
                if (it.kind === 'map') pic.userData.points = it.settings?.points || []; // 🗺 un point = un lieu (clic : son nom et le nombre de personnes)
                if (it.kind !== 'text') {
                    // passe-partout blanc et cadre noir fin (cadre plus large pour une œuvre)
                    const mat = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.03), new THREE.MeshBasicMaterial({color: 0xffffff})); mat.position.z = 0.01; g.add(mat);
                    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16 + frameW * 2, h + 0.16 + frameW * 2, 0.025), new THREE.MeshBasicMaterial({color: it.kind === 'artwork' ? 0x1b1b1b : 0x111111})); fr.position.z = 0.0; g.add(fr);
                    const e = new THREE.LineSegments(new THREE.EdgesGeometry(mat.geometry), ink()); e.position.copy(mat.position); g.add(e);
                }
                onReady?.(w, h);
            });
            return g;
        }
        function placeWallItem(it, sp) {
            const {wall, along, slot, y} = sp;
            if (it.kind === 'tree') return treeWall(it, sp);
            if (it.kind === 'video') return videoWall(it, sp);
            const scale = Math.max(0.4, Math.min(2.6, Number(it.settings?.scale) || 1));
            if (it.kind === 'text') {
                const t = textTexture([it.title || '', it.description || it.cartel || ''].filter(Boolean), {width: 1100, bg: null, sizes: [64, 34]});
                const w = Math.min(slot * 0.88, 2.6 * scale), h = w / t.aspect, m = plane(t.tex, w, h, true);
                const yy = y ?? Math.min(2.9, 1.75 + h / 4);
                m.userData.item = it; targets.push(m); onWall(m, wall, along, yy); scene.add(m);
                const g = new THREE.Group(); onWall(g, wall, along, yy, 0.03); const b = audioBadge(it); b.position.set(w / 2 + 0.12, -h / 2 + 0.1, 0.01); g.add(b); scene.add(g);
                it._spot = {wall, along, y: yy}; return;
            }
            const yy = y ?? 1.6;
            const g = framed(it, Math.min(slot * 0.7, 1.35 * scale), 1.3 * scale, (w, h) => {
                const c = cartelMesh(it);
                if (slot / 2 > w / 2 + 0.85) c.position.set(w / 2 + 0.45, Math.max(-h / 2, 1.25 - yy), 0.02); // à côté du cadre, à hauteur d'yeux d'enfant
                else c.position.set(Math.min(0, -w / 2 + 0.25), -h / 2 - 0.3, 0.02); // sinon dessous
                g.add(c);
                const b = audioBadge(it); b.position.set(c.position.x + 0.34, c.position.y, 0.02); g.add(b);
            });
            g.userData.spot = isSpot(it); g.userData.item = it;
            onWall(g, wall, along, yy, 0.03); scene.add(g);
            it._spot = {wall, along, y: yy};
        }
        /** Le petit casque d'audioguide à côté d'un cartel : un clic lance le commentaire de cette œuvre. */
        let badgeTex = null;
        function audioBadge(it) {
            if (!badgeTex) {
                const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
                x.fillStyle = '#111'; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill();
                x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.arc(64, 70, 32, Math.PI, 0); x.stroke();
                x.fillStyle = '#fff'; x.fillRect(26, 66, 16, 30); x.fillRect(86, 66, 16, 30);
                badgeTex = new THREE.CanvasTexture(c); badgeTex.colorSpace = THREE.SRGBColorSpace;
            }
            const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({map: badgeTex, transparent: true}));
            m.userData.audio = it; targets.push(m); return m;
        }
        function placeCenter(it, {x, z, rot}) {
            const m = it.settings?.model;
            it._spot = {center: true, x, z, rot};
            // Chaque élément est construit autour de (0, 0) dans un groupe placé et tourné comme sur le plan
            const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot || 0; g.userData.spot = isSpot(it); g.userData.item = it; scene.add(g); target = g;
            try {
                if (it.kind === 'stairs') stairs(it);
                else if (it.kind === 'decor' && m === 'hommage') hommage(it);
                else if (it.kind === 'decor' || it.kind === 'seat') model(m || (it.kind === 'seat' ? 'bench' : 'plant'), 0, 0, it);
                else if (it.kind === 'object' || m === 'vitrine') vitrine(it, 0, 0);
                else easel(it, 0, 0);
            } finally { target = null; }
        }
        function vitrine(it, x, z) {
            box(0.8, 1.0, 0.8, x, 0.5, z);
            const glass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, 0.8), new THREE.MeshBasicMaterial({color: 0xe8f2f7, transparent: true, opacity: 0.18, depthWrite: false}));
            glass.position.set(x, 1.43, z); put(glass); const e = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), ink()); e.position.copy(glass.position); put(e);
            const g = framed({...it, kind: 'object'}, 0.62, 0.7); g.position.set(x, 1.42, z); put(g);
            const c = cartelMesh(it, 0.46); c.position.set(x, 0.62, z + 0.402); put(c);
            const b = audioBadge(it); b.position.set(x + 0.33, 0.62, z + 0.404); put(b);
            glass.userData.item = it; targets.push(glass);
        }
        function easel(it, x, z) {
            [-0.45, 0.45].forEach(dx => { const l = box(0.05, 1.9, 0.05, x + dx, 0.95, z); l.rotation.z = dx > 0 ? -0.06 : 0.06; });
            box(0.05, 1.7, 0.05, x, 0.85, z - 0.35).rotation.x = -0.25;
            box(1.0, 0.05, 0.12, x, 0.75, z + 0.05);
            const g = framed(it, 0.95, 1.1, (w, h) => { g.position.y = 0.8 + h / 2 + 0.08; const c = cartelMesh(it, 0.42); c.position.set(0, -h / 2 - 0.42, 0.02); g.add(c); const b = audioBadge(it); b.position.set(0.32, -h / 2 - 0.42, 0.02); g.add(b); });
            g.position.set(x, 1.4, z + 0.09); g.rotation.x = -0.06; put(g);
        }
        function lectern(x, z) {
            box(0.5, 1.05, 0.4, x, 0.52, z); const top = box(0.7, 0.05, 0.5, x, 1.1, z); top.rotation.x = -0.35;
            const t = textTexture(['Livre d’or', 'Signez ici'], {width: 520, sizes: [52, 30], border: 8});
            const p = plane(t.tex, 0.6, 0.6 / t.aspect); p.position.set(x, 1.15, z + 0.02); p.rotation.x = -1.22;
            p.userData.action = {type: 'book'}; targets.push(p); put(p);
            const t2 = textTexture(['Livre d’or'], {width: 400, sizes: [48], bg: null}); const p2 = plane(t2.tex, 0.55, 0.55 / t2.aspect, true); p2.position.set(x, 1.6, z); put(p2); p2.userData.action = {type: 'book'}; targets.push(p2);
        }
        function model(kind, x, z, it) {
            const w = 0xffffff;
            const touch = m => { if (it && m) { m.userData.item = it; } };
            if (kind === 'bench') { box(1.8, 0.08, 0.45, x, 0.46, z); [-0.8, 0.8].forEach(dx => box(0.08, 0.42, 0.4, x + dx, 0.21, z)); }
            else if (kind === 'chair') { box(0.48, 0.06, 0.48, x, 0.47, z); [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([a, b]) => box(0.05, 0.45, 0.05, x + a, 0.22, z + b)); box(0.48, 0.55, 0.05, x, 0.78, z - 0.22); }
            else if (kind === 'sofa') { box(2.0, 0.42, 0.85, x, 0.21, z); box(2.0, 0.55, 0.2, x, 0.6, z - 0.33); box(0.2, 0.3, 0.85, x - 0.9, 0.55, z); box(0.2, 0.3, 0.85, x + 0.9, 0.55, z); }
            else if (kind === 'plant') { cyl(0.26, 0.2, 0.5, x, 0.25, z); [0, 1.2, 2.4, 3.6, 4.8].forEach((a, k) => { const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9 + (k % 2) * 0.3, 6), new THREE.MeshBasicMaterial({color: w})); leaf.position.set(x + Math.cos(a) * 0.12, 0.95, z + Math.sin(a) * 0.12); leaf.rotation.set(Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35); put(leaf); outline(leaf); }); }
            else if (kind === 'column') { cyl(0.28, 0.28, HEIGHT - 0.3, x, (HEIGHT - 0.3) / 2 + 0.15, z, w, 16); box(0.75, 0.15, 0.75, x, 0.075, z); box(0.75, 0.15, 0.75, x, HEIGHT - 0.075, z); }
            else if (kind === 'pedestal') { box(0.6, 1.0, 0.6, x, 0.5, z); }
            else if (kind === 'rope') { [-1, 1].forEach(dx => { cyl(0.04, 0.04, 0.95, x + dx, 0.48, z); cyl(0.14, 0.16, 0.05, x + dx, 0.03, z); }); const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x - 1, 0.9, z), new THREE.Vector3(x, 0.62, z), new THREE.Vector3(x + 1, 0.9, z)); put(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.02, 6), new THREE.MeshBasicMaterial({color: 0x8b1a1a}))); }
            else if (kind === 'rug') { const r = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({color: 0xf1ece4})); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.01, z); put(r); outline(r); const r2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({color: 0xf1ece4})); r2.rotation.x = -Math.PI / 2; r2.position.set(x, 0.012, z); put(r2); outline(r2); }
            else if (kind === 'lamp') { cyl(0.18, 0.2, 0.04, x, 0.02, z); cyl(0.025, 0.025, 1.6, x, 0.82, z); cyl(0.18, 0.3, 0.35, x, 1.75, z); }
            else if (kind === 'vase') { const pts = [[0.1, 0], [0.2, 0.15], [0.22, 0.35], [0.12, 0.6], [0.09, 0.7], [0.14, 0.8]].map(([a, b]) => new THREE.Vector2(a, b)); box(0.5, 0.9, 0.5, x, 0.45, z); const v = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshBasicMaterial({color: w, side: THREE.DoubleSide})); v.position.set(x, 0.9, z); put(v); outline(v); }
            else if (kind === 'piano') { box(1.5, 1.2, 0.6, x, 0.6, z); box(1.5, 0.05, 0.3, x, 0.75, z + 0.42); box(0.7, 0.45, 0.35, x, 0.23, z + 0.95); }
            else if (kind === 'table') { box(1.6, 0.06, 0.9, x, 0.75, z); [[-0.7, -0.38], [0.7, -0.38], [-0.7, 0.38], [0.7, 0.38]].forEach(([a, b]) => box(0.06, 0.72, 0.06, x + a, 0.36, z + b)); }
            else if (kind === 'screen') { [-0.9, -0.3, 0.3, 0.9].forEach((dx, k) => { const p = box(0.6, 1.8, 0.03, x + dx, 0.9, z + (k % 2 ? 0.12 : 0)); p.rotation.y = k % 2 ? 0.35 : -0.35; }); }
            if (it?.title && (it.cartel || it.description) && kind !== 'hommage') { const c = cartelMesh(it, 0.38); c.position.set(x, 0.3, z + 0.7); c.rotation.x = -0.9; put(c); touch(c); const b = audioBadge(it); b.position.set(x + 0.3, 0.3, z + 0.7); b.rotation.x = -0.9; put(b); }
        }

        /* ── 🌳 arbre au mur, 🎬 écran, 🪜 escalier, 🕯 hommage, 🌿 jardin, 📅 frise, 🗓 affiches, 🏛 décor ── */
        function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
        function treeWall(it, {wall, along, slot, y}) {
            const scale = Math.max(0.4, Math.min(2.6, Number(it.settings?.scale) || 1));
            const nodes = it.tree || [], root = nodes.find(n => n.k === 1);
            const title = it.title || (root?.name ? T(it.settings?.dir === 'desc' ? 'Les descendants de {name}' : 'Les ancêtres de {name}', {name: root.name}) : '');
            const {canvas, hits} = drawTree(nodes, {dir: it.settings?.dir, title, accent: it.settings?.accent, font: it.settings?.font, livingLabel: T('personne vivante'), empty: T('Choisis une personne de départ.')});
            const w = Math.min(slot * 0.95, 8.6 * scale), h = w * canvas.height / canvas.width;
            const m = plane(canvasTex(canvas), w, h); m.position.z = 0.02; m.userData.item = it; m.userData.hits = hits.map(q => ({...q, node: q.node})); targets.push(m);
            const g = new THREE.Group(); g.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w + 0.08, h + 0.08)), ink()); e.position.z = 0.015; g.add(e);
            const yy = y ?? Math.min(HEIGHT - h / 2 - 0.25, Math.max(1.75, h / 2 + 0.35));
            g.userData.spot = isSpot(it); g.userData.item = it; onWall(g, wall, along, yy, 0.03); scene.add(g);
            it._spot = {wall, along, y: yy};
        }
        function videoWall(it, {wall, along, slot, y}) {
            const scale = Math.max(0.4, Math.min(2.6, Number(it.settings?.scale) || 1)), w = Math.min(slot * 0.75, 1.7 * scale), h = w * 9 / 16, yy = y ?? 1.7;
            const g = new THREE.Group();
            const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.06), new THREE.MeshBasicMaterial({color: 0x111111})); g.add(fr);
            const dur = Number(it.settings?.t1) > Number(it.settings?.t0 || 0) ? Number(it.settings.t1) - Number(it.settings?.t0 || 0) : 0;
            const label = [`🎬 ${it.title || T('Vidéo')}`, (dur ? clock(dur) + ' · ' : '') + T('clic pour lancer')];
            const posterTex = textTexture(label, {width: 900, bg: '#111111', fg: '#ffffff', sizes: [52, 34]}).tex;
            const scr = plane(posterTex, w, h); scr.position.z = 0.035; scr.userData.video = it; targets.push(scr); g.add(scr);
            const entry = {it, mesh: scr, poster: posterTex}; videoScreens.push(entry);
            if (it.image) loader.load(it.image, tex => { if (disposed || !scene || vplay?.scr === entry) { tex.dispose(); return; } tex.colorSpace = THREE.SRGBColorSpace; entry.poster = tex; scr.material.map = tex; scr.material.needsUpdate = true; relight(); dirty = true; }, undefined, () => {});
            const c = cartelMesh(it); c.position.set(Math.min(0, -w / 2 + 0.25), -h / 2 - 0.32, 0.04); g.add(c);
            g.userData.spot = isSpot(it); g.userData.item = it; onWall(g, wall, along, yy, 0.04); scene.add(g);
            it._spot = {wall, along, y: yy};
        }
        /** 🪜 la salle reliée par l'escalier : celle de l'étage voisin qui la recouvre le plus (en haut d'abord) */
        function stairsTarget(i) {
            const rects = museumRects(rooms), me = rects[i], L = levelOf(rooms[i]); let best = -1, score = 0;
            rooms.forEach((r, j) => { if (j === i || Math.abs(levelOf(r) - L) !== 1) return; const R = rects[j];
                const ov = Math.max(0, Math.min(me.x + me.W, R.x + R.W) - Math.max(me.x, R.x)) * Math.max(0, Math.min(me.z + me.D, R.z + R.D) - Math.max(me.z, R.z));
                const sc = ov * (levelOf(r) > L ? 1.01 : 1) + (levelOf(r) > L ? 0.001 : 0); if (sc > score) { score = sc; best = j; } });
            return best;
        }
        function stairs(it) {
            const to = stairsTarget(roomIndex), up = to >= 0 && levelOf(rooms[to]) > levelOf(rooms[roomIndex]);
            for (let k = 0; k < 8; k++) box(1.2, 0.18 * (k + 1), 0.32, 0, 0.09 * (k + 1), 1.1 - k * 0.32);
            [-0.62, 0.62].forEach(dx => { const r = box(0.05, 0.05, 2.7, dx, 1.25, 0); r.rotation.x = -0.52; });
            const label = to < 0 ? [T('🪜 Escalier'), T('Aucun étage relié')] : [`🪜 ${up ? T('Monter au {level}', {level: levelName(levelOf(rooms[to]))}) : levelOf(rooms[to]) < 0 ? T('Descendre à la cave') : T('Descendre au {level}', {level: levelName(levelOf(rooms[to]))})}`, `${T('Salle {n}', {n: to + 1})} · ${rooms[to].name || ''}`];
            const t = textTexture(label, {width: 760, sizes: [44, 32], border: 8}), sign = plane(t.tex, 1.3, 1.3 / t.aspect); sign.position.set(0, 2.0, 1.3); put(sign);
            sign.userData.action = {type: 'stairs', to}; targets.push(sign);
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 2.6), new THREE.MeshBasicMaterial({visible: false})); step.position.set(0, 0.75, 0); step.userData.action = {type: 'stairs', to}; put(step); targets.push(step);
            it._stairs = to;
        }
        function hommage(it) {
            box(1.1, 0.05, 0.6, 0, 0.86, 0); [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]].forEach(([a, b]) => box(0.05, 0.84, 0.05, a, 0.42, b));
            const at = {}; // l'image peut être déjà prête (cache) : rappel avant même le retour de framed()
            const g = framed({...it, kind: 'photo'}, 0.42, 0.52, (w, h) => { at.y = 0.92 + h / 2 + 0.1; if (at.g) at.g.position.y = at.y; }); at.g = g; g.position.set(-0.12, at.y ?? 1.3, -0.12); g.rotation.x = -0.08; put(g);
            cyl(0.045, 0.05, 0.26, 0.34, 1.02, 0.1); // 🕯 la bougie (sans symbole religieux)
            const flame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 12), new THREE.MeshBasicMaterial({color: 0xffc64a})); flame.position.set(0.34, 1.2, 0.1); flame.userData.noTint = true; flame.userData.flame = true; put(flame); spinners.push(flame);
            const halo = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshBasicMaterial({color: 0xfff0b8, transparent: true, opacity: 0.45, depthWrite: false})); halo.position.set(0.34, 1.2, 0.09); halo.userData.noTint = true; put(halo);
            cyl(0.05, 0.04, 0.16, -0.4, 0.96, 0.15); [[-0.4, 1.1, 0.15], [-0.44, 1.07, 0.13], [-0.36, 1.08, 0.17]].forEach(([a, b, cz]) => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff})); f.position.set(a, b, cz); put(f); outline(f); });
            const hm = it.hommage || {name: it.title, years: it.cartel};
            const t = textTexture([hm.name || '', hm.years || ''].filter(Boolean), {width: 640, sizes: [44, 32], border: 4}); const p = plane(t.tex, 0.6, 0.6 / t.aspect); p.position.set(0, 0.62, 0.305); put(p);
            p.userData.item = it; targets.push(p);
            const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.7), new THREE.MeshBasicMaterial({visible: false})); hit.position.set(0, 0.85, 0); hit.userData.item = it; put(hit); targets.push(hit);
        }
        function gardenPaths() {
            const mat = () => new THREE.MeshBasicMaterial({color: 0xf0e7d2, side: THREE.DoubleSide});
            [[W - 0.4, 1.6, 0], [1.6, D - 0.4, 0]].forEach(([w, d]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat()); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; scene.add(m); outline(m); });
            const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.6, 40), mat()); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; scene.add(ring); outline(ring);
            [[-W / 4, D / 2 - 2.4, 0], [W / 4, D / 2 - 2.4, 0]].forEach(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI; scene.add(g); target = g; try { model('bench', 0, 0, null); } finally { target = null; } });
        }
        /** 🌿 le grand arbre du jardin : médaillons des ancêtres, face à l'entrée ; clic : le nom */
        function gardenTree(room) {
            cyl(0.32, 0.5, 3.0, 0, 1.5, 0, 0xe2d2bc, 14);
            const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 1), new THREE.MeshBasicMaterial({color: 0xd3eabf})); crown.position.set(0, 3.9, 0); crown.scale.set(1.35, 0.9, 0.6); scene.add(crown); outline(crown);
            if (room.settings?.tree_plain) return; // un arbre décoratif, sans noms
            const nodes = room.tree || [];
            const medal = (n, x, y, r) => {
                const c = canvasOf(256, 256), g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill(); g.lineWidth = 10; g.strokeStyle = n.hidden ? '#999' : '#111'; if (n.hidden) g.setLineDash([14, 10]); g.stroke(); g.setLineDash([]);
                g.fillStyle = n.hidden ? '#888' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
                const words = (n.hidden ? T('personne vivante') : n.name || '?').split(/\s+/).slice(0, 3); words.forEach((w, k) => { fitText(g, w, 200, 46, 700); g.fillText(w, 128, 128 + (k - (words.length - 1) / 2) * 48 - (n.years && !n.hidden ? 16 : 0)); });
                if (n.years && !n.hidden) { g.font = '500 30px Georgia, serif'; g.fillStyle = '#444'; g.fillText(n.years, 128, 128 + words.length * 26 + 14); }
                const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({map: canvasTex(c), transparent: true})); m.position.set(x, y, 1.62 - (Math.abs(x) / 6)); m.userData.node = n; targets.push(m); scene.add(m);
            };
            nodes.forEach(n => {
                if (n.gen === 0) { medal(n, 0, 1.9, 0.38); return; }
                const slots = 2 ** n.gen, idx = n.k - slots, span = [0, 3.0, 4.6, 5.6][n.gen] || 5.6, r = [0.4, 0.36, 0.3, 0.26][n.gen] || 0.24;
                medal(n, -span / 2 + span * (idx + 0.5) / slots, 2.75 + n.gen * 0.72, r);
            });
        }
        /** 📅 le couloir du temps : la frise sur le mur de gauche, faite des dates des éléments du musée */
        function corridorFrieze() {
            const entries = allItems().filter(it => Number.isFinite(Number(it.year)) && it.year && tourKinds(it.kind)).map(it => ({year: Number(it.year), label: it.title || it.source_title || '', it}));
            const len = D - 1.4, {canvas, hits} = drawFrieze(entries, {len, empty: T('Aucun élément daté pour l’instant.')});
            const h = Math.min(2.2, len * canvas.height / canvas.width), m = plane(canvasTex(canvas), len, h); m.userData.hits = hits; targets.push(m);
            onWall(m, 'left', 0, 1.65, 0.025); scene.add(m); outline(m);
        }
        /** 🗓 les affiches des expositions (en cours ou à venir), à l'entrée du musée */
        function expoPosters() {
            rooms.map((r, j) => [r, j]).filter(([r]) => ['open', 'soon'].includes(expoState(r, today))).slice(0, 3).forEach(([r, j], k) => {
                const e = r.settings.expo, dates = e.from && e.to ? T('du {from} au {to}', {from: fmtDay(e.from), to: fmtDay(e.to)}) : e.to ? T('jusqu’au {to}', {to: fmtDay(e.to)}) : T('à partir du {from}', {from: fmtDay(e.from)});
                const c = drawPoster({kicker: T('EXPOSITION TEMPORAIRE'), title: e.title || r.name, dates, room: `${T('Salle {n}', {n: j + 1})} · ${r.name || ''}`});
                const g = new THREE.Group(); g.position.set(W / 2 - 2.2 - k * 1.5, 0, D / 2 - 2.9); scene.add(g); target = g;
                try { box(0.05, 1.0, 0.05, -0.4, 0.5, -0.02); box(0.05, 1.0, 0.05, 0.4, 0.5, -0.02); const p = plane(canvasTex(c), 1.0, 1.414); p.position.set(0, 1.72, 0.01); p.userData.action = {type: 'room', index: j}; targets.push(p); put(p); box(1.06, 1.47, 0.03, 0, 1.72, -0.01); }
                finally { target = null; }
            });
        }
        /** 🏛 moulures, cimaise dorée (art déco) et le lustre, qui s'allume la nuit */
        function periodDecor(decor) {
            [['back', W], ['front', W], ['left', D], ['right', D]].forEach(([wall, len]) => {
                if (decor === '1900' || decor === 'artdeco') { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), new THREE.MeshBasicMaterial({color: 0xffffff})); onWall(r, wall, 0, 0.95, 0.04); scene.add(r); outline(r); const cr = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.12), new THREE.MeshBasicMaterial({color: 0xffffff})); onWall(cr, wall, 0, HEIGHT - 0.1, 0.06); scene.add(cr); outline(cr); }
                if (decor === 'artdeco') { const gl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.02), new THREE.MeshBasicMaterial({color: 0xb8963e})); onWall(gl, wall, 0, 2.9, 0.02); scene.add(gl); }
            });
            const lus = new THREE.Group(); lus.position.set(0, HEIGHT, 0); scene.add(lus); target = lus; bulbs = [];
            try {
                cyl(0.015, 0.015, 0.8, 0, -0.4, 0);
                if (decor === '1900' || decor === 'artdeco') { cyl(0.45, 0.45, 0.04, 0, -0.85, 0, 0xffffff, 24); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff})); b.position.set(Math.cos(a) * 0.45, -0.78, Math.sin(a) * 0.45); put(b); outline(b); b.userData.noTint = true; bulbs.push(b); } }
                else { const sh = new THREE.Mesh(decor === '70s' ? new THREE.SphereGeometry(0.32, 18, 12) : new THREE.ConeGeometry(0.4, 0.4, 20, 1, true), new THREE.MeshBasicMaterial({color: decor === '70s' ? 0xf3b562 : 0xffffff, side: THREE.DoubleSide})); sh.position.set(0, -0.95, 0); put(sh); outline(sh); const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff})); b.position.set(0, -1.05, 0); b.userData.noTint = true; put(b); bulbs.push(b); }
            } finally { target = null; }
            scene.userData.lustre = true;
        }

        /* ── 💡 Lumière : jour, soir, nuit (une teinte et des cônes de lumière dessinés, les traits noirs restent) ── */
        const TINTS = {day: [1, 1, 1], evening: [1, 0.84, 0.68], night: [0.2, 0.22, 0.3]};
        let light = ['day', 'evening', 'night'].includes(store.get('lcnda-museum-light', 'day')) ? store.get('lcnda-museum-light', 'day') : 'day';
        let cones = null, bulbs = [], relightT = 0, spinners = [], videoScreens = [];
        const relight = () => { clearTimeout(relightT); relightT = setTimeout(applyLight, 30); };
        function applyLight() {
            if (!scene) return;
            const lit = light === 'night' ? [1, 0.97, 0.86] : light === 'evening' ? [1, 0.93, 0.82] : [1, 1, 1];
            const room = light === 'night' && scene.userData.lustre ? [0.45, 0.42, 0.36] : TINTS[light]; // le lustre allumé éclaire un peu la salle
            const walk = (o, spot) => {
                const sp = spot || !!o.userData.spot;
                if (o.material && !o.userData.noTint) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                    if (!m?.color || m.isLineBasicMaterial || m.userData.cone) return;
                    if (!m.userData.c0) m.userData.c0 = m.color.clone();
                    const t = sp ? lit : room; m.color.setRGB(m.userData.c0.r * t[0], m.userData.c0.g * t[1], m.userData.c0.b * t[2]);
                });
                o.children.forEach(c => walk(c, sp));
            };
            walk(scene, false);
            const bg = scene.userData.bg || new THREE.Color(0xffffff); scene.background = new THREE.Color(bg.r * room[0], bg.g * room[1], bg.b * room[2]);
            if (cones) { scene.remove(cones); cones.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); cones = null; }
            bulbs.forEach(b => b.material.color.set(light === 'night' ? 0xffe28a : light === 'evening' ? 0xfff1c8 : 0xffffff));
            let n = 0;
            if (light !== 'day') {
                cones = new THREE.Group(); scene.add(cones);
                (rooms[roomIndex]?.items || []).filter(it => isSpot(it) && it._spot).forEach(it => {
                    const s2 = it._spot; let x, z, y;
                    if (s2.center) { x = s2.x; z = s2.z; y = 0.9; }
                    else { const [nx, nz] = wallNormal(s2.wall), wx = s2.wall === 'back' ? s2.along : s2.wall === 'front' ? -s2.along : s2.wall === 'left' ? -W / 2 : W / 2, wz = s2.wall === 'back' ? -D / 2 : s2.wall === 'front' ? D / 2 : s2.wall === 'left' ? s2.along : -s2.along; x = wx + nx * 0.55; z = wz + nz * 0.55; y = Math.max(0.6, (s2.y || 1.6) - 0.9); }
                    const hgt = HEIGHT - y, cone = new THREE.Mesh(new THREE.ConeGeometry(0.85, hgt, 24, 1, true), new THREE.MeshBasicMaterial({color: 0xfff0b0, transparent: true, opacity: light === 'night' ? 0.2 : 0.1, depthWrite: false, side: THREE.DoubleSide}));
                    cone.material.userData.cone = true; cone.userData.noTint = true; cone.position.set(x, y + hgt / 2, z); cones.add(cone);
                    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.16, 12), new THREE.MeshBasicMaterial({color: 0x222222})); lamp.position.set(x, HEIGHT - 0.08, z); lamp.userData.noTint = true; cones.add(lamp);
                    n++;
                });
            }
            const sel = $('[data-lm-light]'); if (sel) { sel.value = light; sel.title = `${T('Lumière')} : ${sel.selectedOptions[0]?.textContent || ''}${light === 'day' ? '' : ' · ' + NP(n, 'spot', 'spots')}`; }
            lightSpots = n; dirty = true;
        }
        let lightSpots = 0;

        /* ── Caméra et déplacements ── */
        const updateCamera = () => { const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); camera.position.copy(pos); camera.lookAt(pos.clone().add(dir)); dirty = true; };
        const clampPos = () => { pos.x = Math.max(-W / 2 + 0.6, Math.min(W / 2 - 0.6, pos.x)); pos.z = Math.max(-D / 2 + 0.6, Math.min(D / 2 - 0.6, pos.z)); };
        function glideTo(x, z, toYaw = yaw, toPitch = 0, ms = 1100, toY = null) {
            if (easy) ms *= 1.4; // 🔠 lecture facile : un déplacement plus lent
            const from = {x: pos.x, z: pos.z, yaw, pitch, y: pos.y}, start = performance.now();
            let dy = toYaw - yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
            return new Promise(resolve => { anim?.resolve?.(); anim = {from, x, z, yaw: from.yaw + dy, pitch: toPitch, start, ms, resolve, y: toY}; });
        }
        function spotView(it) {
            const s = it._spot; if (!s) return null;
            if (s.center) { const r = s.rot || 0; return {x: Math.max(-W / 2 + 0.7, Math.min(W / 2 - 0.7, s.x + Math.sin(r) * 2.3)), z: Math.max(-D / 2 + 0.7, Math.min(D / 2 - 0.7, s.z + Math.cos(r) * 2.3)), yaw: 0, pitch: -0.06}; }
            const [nx, nz] = wallNormal(s.wall), dist = 2.4;
            let wx, wz;
            if (s.wall === 'back') { wx = s.along; wz = -D / 2; } if (s.wall === 'front') { wx = -s.along; wz = D / 2; }
            if (s.wall === 'left') { wx = -W / 2; wz = s.along; } if (s.wall === 'right') { wx = W / 2; wz = -s.along; }
            const x = wx + nx * dist, z = wz + nz * dist;
            return {x, z, yaw: Math.atan2(-nx, nz) + Math.PI * (s.wall === 'back' || s.wall === 'front' ? 0 : 0), pitch: 0};
        }
        // yaw : 0 = regarde vers le fond (−z) ; on calcule l'angle pour regarder le mur depuis le point devant
        const yawTowards = (fx, fz, tx, tz) => Math.atan2(tx - fx, -(tz - fz));

        const move = key => {
            if (anim) return;
            const fwd = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)), step = easy ? 0.22 : 0.35;
            if (key === 'ArrowUp' || key === 'z' || key === 'w') pos.addScaledVector(fwd, step);
            if (key === 'ArrowDown' || key === 's') pos.addScaledVector(fwd, -step);
            if (key === 'ArrowLeft' || key === 'q' || key === 'a') yaw -= 0.13;
            if (key === 'ArrowRight' || key === 'd') yaw += 0.13;
            clampPos(); updateCamera();
        };
        const onKey = e => {
            if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
            if (!$('[data-lm-overlay]').hidden) { if (e.key === 'Escape') { closeOverlay(); e.preventDefault(); e.stopPropagation(); } return; }
            if (e.key === 'Escape' && anim) { const a = anim; anim = null; a.resolve(); status(''); e.preventDefault(); e.stopPropagation(); return; } // 🚶 on s'arrête en route
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'z', 'q', 's', 'd', 'w', 'a'].includes(e.key)) { e.preventDefault(); move(e.key); }
        };
        container.addEventListener('keydown', onKey);

        let dragging = false, moved = false, lx = 0, ly = 0;
        const cv = renderer.domElement;
        cv.addEventListener('pointerdown', e => { dragging = true; moved = false; lx = e.clientX; ly = e.clientY; cv.setPointerCapture?.(e.pointerId); });
        cv.addEventListener('pointermove', e => {
            if (!dragging) { hover(e); return; }
            const dx = e.clientX - lx, dy = e.clientY - ly; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
            if (!moved) return;
            yaw += dx * 0.005; pitch = Math.max(-0.6, Math.min(0.6, pitch - dy * 0.004)); lx = e.clientX; ly = e.clientY; updateCamera();
        });
        cv.addEventListener('pointerup', e => { if (!dragging) return; dragging = false; if (!moved) pick(e); });
        cv.addEventListener('wheel', e => { e.preventDefault(); move(e.deltaY < 0 ? 'ArrowUp' : 'ArrowDown'); }, {passive: false});
        function hit(e) {
            const r = cv.getBoundingClientRect();
            pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            return raycaster.intersectObjects(targets, false)[0];
        }
        function hover(e) { const h = hit(e); cv.style.cursor = h && !h.object.userData.floor ? 'pointer' : h ? 'crosshair' : 'default'; }
        function pick(e) {
            const h = hit(e); if (!h) return;
            const u = h.object.userData;
            if (u.hits && h.uv) { const x = h.uv.x, y = 1 - h.uv.y, q = u.hits.find(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1); if (q?.node) return nodeInfo(q.node); if (q?.entry) { caption(`<span class="lm-kicker">📅 ${esc(q.entry.year)}</span><strong>${esc(q.entry.label)}</strong>`, 5000); return goToItem(q.entry.it, 'auto'); } }
            if (u.node) return nodeInfo(u.node);
            if (u.points && h.uv && u.points.length) { const x = h.uv.x, y = 1 - h.uv.y, q = u.points.map(p => [p, Math.hypot(p.x - x, p.y - y)]).sort((a, b) => a[1] - b[1])[0]; if (q && q[1] < 0.06) { caption(`<span class="lm-kicker">🗺</span><strong>${esc(q[0].label)}</strong>`, 6000); return; } }
            if (u.video) { if (huntCheck(u.video)) return; return vplay?.it === u.video ? stopVideo() : playVideo(u.video); }
            if (u.action?.type === 'stairs') { if (u.action.to >= 0) climb(u.action.to); return; }
            if (u.item && huntCheck(u.item)) return;
            if (u.floor) { const p = h.point; glideTo(Math.max(-W / 2 + 0.6, Math.min(W / 2 - 0.6, p.x)), Math.max(-D / 2 + 0.6, Math.min(D / 2 - 0.6, p.z)), yaw, pitch, 900); return; }
            if (u.action?.type === 'room') { stopTour(); enterRoom(u.action.index); return; }
            if (u.action?.type === 'exit') { opts.onExit?.(); return; }
            if (u.action?.type === 'book') { openBook(); return; }
            if (u.audio) { playItem(u.audio); return; }
            if (u.item) openItem(u.item);
        }

        function enterRoom(i, viaTour = false) {
            if (i < 0 || i >= rooms.length) return;
            stopVideo(); buildRoom(i);
            pos.set(0, EYE, D / 2 - 1.2); yaw = 0; pitch = 0; clampPos(); updateCamera();
            if (!viaTour && rooms[i].intro) caption(`<strong>${esc(rooms[i].name || '')}</strong><p>${esc(rooms[i].intro)}</p>`, 7000);
            updateMusic();
            opts.onRoom?.(i);
        }
        /** 🪜 monter (ou descendre) : un mouvement doux de 1,5 s, puis l'étage voisin (direct si « réduire les animations ») */
        async function climb(to) {
            stopTour(); const up = levelOf(rooms[to]) > levelOf(rooms[roomIndex]);
            if (!reduceMotion()) await glideTo(pos.x, Math.max(-D / 2 + 0.7, pos.z - 1.2), yaw, up ? 0.3 : -0.3, 1500 / (easy ? 1.4 : 1), EYE + (up ? 1.5 : -0.9));
            enterRoom(to);
            const st = (rooms[to].items || []).find(x => x.kind === 'stairs' && x._spot);
            if (st) { pos.set(st._spot.x, EYE, Math.min(D / 2 - 0.7, st._spot.z + 2.2)); clampPos(); updateCamera(); }
            caption(`<strong>🪜 ${esc(levelName(levelOf(rooms[to])))}</strong><p>${esc(T('Salle {n}', {n: to + 1}))} · ${esc(rooms[to].name || '')}</p>`, 4000);
        }
        /** 🌳 clic sur un nom de l'arbre (mur ou jardin) : son nom, ses dates et ses éléments du musée */
        function nodeInfo(n) {
            if (n.hidden) { caption(`<strong>${esc(T('personne vivante'))}</strong>`, 3000); return; }
            const mine = n.pid ? allItems().filter(it => Number(it.pid) === Number(n.pid) && tourKinds(it.kind)) : [];
            caption(`<span class="lm-kicker">🌳</span><strong>${esc(n.name || '')}${n.years ? ` (${esc(n.years)})` : ''}</strong>${mine.length ? `<div class="lm-links">${mine.slice(0, 8).map(it => `<button type="button" data-lm-goto="${esc(it.id)}">${KIND_ICON[it.kind] || ''} ${esc(it.title || it.source_title || T('Sans titre'))}</button>`).join('')}</div>` : `<p>${esc(T('Aucun élément du musée pour cette personne.'))}</p>`}`, 12000);
        }
        $('[data-lm-caption]').addEventListener('click', e => { const b = e.target.closest('[data-lm-goto]'); if (!b) return; const it = allItems().find(x => String(x.id) === b.dataset.lmGoto); if (it) goToItem(it, 'auto'); });
        /** 🔎 aller à une œuvre : « walk » (on marche), « jump » (on y est tout de suite) ; « auto » : marcher dans la même salle, sinon y être */
        async function goToItem(it, how = 'auto') {
            const ri = rooms.indexOf(it._room); if (ri < 0) return;
            closeOverlay(); stopTour();
            const walk = how === 'walk' || (how === 'auto' && ri === roomIndex);
            if (ri !== roomIndex) enterRoom(ri, true);
            const v = spotView(it); if (!v) return;
            const yw = it._spot.center ? yawTowards(v.x, v.z, it._spot.x, it._spot.z) : yawTowards(v.x, v.z, v.x - wallNormal(it._spot.wall)[0], v.z - wallNormal(it._spot.wall)[1]);
            if (!walk || reduceMotion()) { anim = null; pos.set(v.x, EYE, v.z); yaw = yw; pitch = v.pitch || 0; clampPos(); updateCamera(); status(''); return; }
            status(`🚶 ${esc(T('En route vers « {title} »…', {title: it.title || it.source_title || ''}))} <small>${esc(T('Échap pour s’arrêter'))}</small>`);
            await glideTo(v.x, v.z, yw, v.pitch || 0, Math.min(4500, 600 + Math.hypot(v.x - pos.x, v.z - pos.z) * 380));
            status('');
        }
        function status(html, ms = 0) { const el = $('[data-lm-status]'); if (!el) return; clearTimeout(status.t); el.hidden = !html; el.innerHTML = html || ''; if (html && ms) status.t = setTimeout(() => { el.hidden = true; }, ms); }

        /* ── Fiches, livre d'or, catalogue ── */
        let captionTimer = 0;
        function caption(html, ms = 0) {
            const el = $('[data-lm-caption]'); clearTimeout(captionTimer);
            if (!html) { el.hidden = true; return; }
            el.innerHTML = html; el.hidden = false;
            if (ms) captionTimer = setTimeout(() => { el.hidden = true; }, ms);
        }
        function closeOverlay() { const o = $('[data-lm-overlay]'); o.querySelectorAll('audio').forEach(a => a.pause()); o.hidden = true; o.innerHTML = ''; cv.focus(); }
        $('[data-lm-overlay]').addEventListener('click', e => { if (e.target === e.currentTarget) closeOverlay(); }); // clic à côté de la fiche : on la ferme
        function openItem(it) {
            if (it.kind === 'decor' && it.settings?.model === 'hommage') return openHommage(it);
            if (easy) return easyCard(it);
            const o = $('[data-lm-overlay]');
            o.innerHTML = `<div class="lm-sheet"><button type="button" class="lm-close" data-lm-close aria-label="Fermer">×</button>${it.image ? `<div class="lm-sheet-img"><img src="${esc(it.image)}" alt="" data-lm-zoomimg><div class="lm-zoombtns"><button type="button" data-lm-zoom="full">⛶ ${esc(T('Plein écran'))}</button><button type="button" data-lm-zoom="in" aria-label="${esc(T('Agrandir'))}">🔍＋</button><button type="button" data-lm-zoom="out" aria-label="${esc(T('Réduire'))}">🔍−</button></div></div>` : ''}<div class="lm-sheet-text"><h3>${esc(it.title || T('Sans titre'))}</h3>${it.cartel ? `<p class="lm-cartel">${esc(it.cartel).replace(/\n/g, '<br>')}</p>` : ''}${it.description ? `<p>${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}${it.audio ? `<audio controls src="${esc(it.audio)}"></audio>` : ''}</div></div>`;
            o.hidden = false;
            o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            o.querySelectorAll('[data-lm-zoom]').forEach(b => b.addEventListener('click', () => openZoom(it, b.dataset.lmZoom === 'in' ? 2 : b.dataset.lmZoom === 'out' ? 0.5 : 1)));
            o.querySelector('[data-lm-zoomimg]')?.addEventListener('dblclick', () => openZoom(it, 1));
        }
        /** 🔍 la loupe : plein écran, zoom (molette, pincement, ＋ / −) jusqu'à la taille réelle de l'image, vignette de situation, double-clic = image entière */
        function openZoom(it, startZoom = 1) {
            const z = document.createElement('div'); z.className = 'lm-zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', T('Plein écran'));
            z.innerHTML = `<div class="lm-zoom-stage" data-zs><img src="${esc(it.image)}" alt="${esc(it.title || '')}" draggable="false"></div><div class="lm-zoom-mini" data-zm><img src="${esc(it.image)}" alt=""><span data-zr></span></div>
                <div class="lm-zoom-bar"><button type="button" data-zb="out" aria-label="${esc(T('Réduire'))}">−</button><span data-zl>×1</span><button type="button" data-zb="in" aria-label="${esc(T('Agrandir'))}">＋</button><button type="button" data-zb="fit">⤢ ${esc(T('Image entière'))}</button><button type="button" data-zb="close">× ${esc(T('Fermer'))}</button></div>`;
            container.appendChild(z);
            const stage = z.querySelector('[data-zs]'), img = stage.querySelector('img'), rect = z.querySelector('[data-zr]');
            let k = 1, fit = 1, max = 1, tx = 0, ty = 0;
            const clampT = () => { const sw = stage.clientWidth, sh = stage.clientHeight, w = img.naturalWidth * fit * k, h = img.naturalHeight * fit * k; tx = w <= sw ? (sw - w) / 2 : Math.max(sw - w, Math.min(0, tx)); ty = h <= sh ? (sh - h) / 2 : Math.max(sh - h, Math.min(0, ty)); };
            const paint = () => { clampT(); img.style.width = `${img.naturalWidth * fit}px`; img.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
                z.querySelector('[data-zl]').textContent = '×' + String(Math.round(k * 10) / 10).replace('.', ',');
                const sw = stage.clientWidth, sh = stage.clientHeight, w = img.naturalWidth * fit * k, h = img.naturalHeight * fit * k;
                rect.style.left = `${Math.max(0, -tx / w) * 100}%`; rect.style.top = `${Math.max(0, -ty / h) * 100}%`; rect.style.width = `${Math.min(1, sw / w) * 100}%`; rect.style.height = `${Math.min(1, sh / h) * 100}%`;
                z.querySelector('[data-zm]').hidden = k <= 1.001; };
            const zoomAt = (nk, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) => { nk = Math.max(1, Math.min(max, nk)); tx = cx - (cx - tx) * nk / k; ty = cy - (cy - ty) * nk / k; k = nk; paint(); };
            const ready = () => { fit = Math.min(stage.clientWidth / (img.naturalWidth || 1), stage.clientHeight / (img.naturalHeight || 1)); max = Math.max(1, 1 / Math.min(1, fit)); k = 1; tx = ty = 0; paint(); if (startZoom > 1) zoomAt(startZoom); };
            if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready);
            const close = () => { z.remove(); window.removeEventListener('keydown', key, true); };
            const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === '+' || e.key === '=') zoomAt(k * 1.4); else if (e.key === '-') zoomAt(k / 1.4); };
            window.addEventListener('keydown', key, true);
            z.querySelectorAll('[data-zb]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.zb; if (a === 'close') close(); else if (a === 'fit') { k = 1; paint(); } else zoomAt(a === 'in' ? k * 1.5 : k / 1.5); }));
            stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(k * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
            stage.addEventListener('dblclick', () => { k = 1; paint(); });
            const pts = new Map(); let pinch = 0;
            stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
            stage.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const [ox, oy] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
                if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = stage.getBoundingClientRect(); if (pinch) zoomAt(k * d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; }
                else { tx += e.clientX - ox; ty += e.clientY - oy; paint(); } });
            const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; }; stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
            z.querySelector('[data-zb="close"]').focus();
        }
        function bookHtml(list) {
            return (list || []).length ? (list || []).map(g => `<article><p>${esc(g.message).replace(/\n/g, '<br>')}</p><small>— ${esc(g.name || 'Anonyme')}${g.date ? ', ' + esc(g.date) : ''}</small></article>`).join('') : '<p class="lm-muted">Personne n’a encore signé. Soyez le premier !</p>';
        }
        function openBook() {
            const o = $('[data-lm-overlay]');
            o.innerHTML = `<div class="lm-sheet lm-book"><button type="button" class="lm-close" data-lm-close aria-label="Fermer">×</button><div class="lm-sheet-text"><h3>📖 Livre d’or</h3><div class="lm-book-list">${bookHtml(data.guestbook)}</div>
                <form data-lm-sign><label>Votre nom<input name="name" maxlength="80" required></label><label>Votre message<textarea name="message" rows="3" maxlength="2000" required></textarea></label><button type="submit">Signer le livre d’or</button></form></div></div>`;
            o.hidden = false;
            o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            o.querySelector('[data-lm-sign]').addEventListener('submit', async e => {
                e.preventDefault(); const f = e.target, name = f.name.value.trim(), message = f.message.value.trim();
                if (!name || !message) return;
                try { data.guestbook = opts.onSign ? await opts.onSign(name, message) : [...(data.guestbook || []), {name, message, date: new Date().toLocaleDateString('fr-FR')}]; o.querySelector('.lm-book-list').innerHTML = bookHtml(data.guestbook); f.reset(); f.querySelector('[data-lm-err]')?.remove(); }
                catch (err) { // message sous le formulaire (la visionneuse exportée n'a pas les messages de l'app)
                    let m = f.querySelector('[data-lm-err]'); if (!m) { m = document.createElement('p'); m.className = 'lm-muted'; m.dataset.lmErr = ''; m.setAttribute('role', 'alert'); f.append(m); }
                    m.textContent = '⚠️ ' + (err.message || 'Impossible de signer.'); }
            });
        }
        function catalogHtml() {
            return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(data.title || 'Musée')} — catalogue</title><style>
                body{font-family:Georgia,serif;color:#111;margin:2cm;} h1{font-size:30pt;margin:0} h2{font-size:20pt;border-bottom:2px solid #111;padding-bottom:4px;margin-top:1.4cm;page-break-before:always} h2:first-of-type{page-break-before:auto}
                .it{display:grid;grid-template-columns:7cm 1fr;gap:.8cm;margin:.7cm 0;page-break-inside:avoid} .it img{max-width:7cm;max-height:9cm;border:1px solid #111} h3{margin:0 0 4px;font-size:14pt} .c{color:#444;font-style:italic} .intro{font-size:12pt;max-width:16cm}
                </style></head><body><h1>${esc(data.title || 'Musée de famille')}</h1>${data.subtitle ? `<p class="c">${esc(data.subtitle)}</p>` : ''}${data.intro ? `<p class="intro">${esc(data.intro).replace(/\n/g, '<br>')}</p>` : ''}${data.author ? `<p>Conçu par ${esc(data.author)}</p>` : ''}
                ${rooms.map((r, i) => `<h2>Salle ${i + 1} — ${esc(r.name || '')}</h2>${r.intro ? `<p class="intro">${esc(r.intro).replace(/\n/g, '<br>')}</p>` : ''}${(r.items || []).filter(it => tourKinds(it.kind) && (it.title || it.image)).map((it, k) => `<div class="it"><div>${it.image ? `<img src="${esc(it.image)}" alt="">` : ''}</div><div><h3>${i + 1}.${k + 1} · ${esc(it.title || 'Sans titre')}</h3>${it.cartel ? `<p class="c">${esc(it.cartel).replace(/\n/g, '<br>')}</p>` : ''}${it.description ? `<p>${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}</div></div>`).join('')}`).join('')}
                </body></html>`;
        }
        function printCatalog() {
            if (window.LCNDA_UI?.openPrintDialog) return window.LCNDA_UI.openPrintDialog({title: 'Catalogue du musée', html: catalogHtml()}); // K13 : la fenêtre « Imprimer » commune
            const frame = document.createElement('iframe'); frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
            document.body.appendChild(frame);
            frame.srcdoc = catalogHtml();
            frame.onload = () => { const imgs = [...frame.contentDocument.images]; Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))).then(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 60000); }); }; // secours (sans la fenêtre commune)
        }

        /* ── Visite guidée : on va d'œuvre en œuvre, avec l'enregistrement ou la voix de synthèse ── */
        let tour = null, audio = null, playing = null; // visite guidée, son en cours, œuvre écoutée au casque
        function stopAudio() { if (audio) { const a = audio; audio = null; a.pause(); a.onended?.(); } playing = null; try { window.speechSynthesis?.cancel(); } catch (_) {} } // l'attente en cours se termine aussi
        function tourStops() {
            const stops = [];
            rooms.forEach((r, i) => { stops.push({room: i}); (r.items || []).forEach(it => { if (tourKinds(it.kind) && Number(it.in_tour ?? 1)) stops.push({room: i, item: it}); }); });
            return stops;
        }
        function speak(text) {
            return new Promise(resolve => {
                if (!voice || !window.speechSynthesis || !text) { setTimeout(resolve, Math.max(4500, String(text || '').split(/\s+/).length * 330)); return; }
                const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 0.98 * voiceRate;
                const fr = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang)); if (fr) u.voice = fr;
                u.onend = u.onerror = () => resolve(); speechSynthesis.speak(u);
            });
        }
        function play(url) {
            return new Promise(resolve => { audio = new Audio(url); audio.onended = audio.onerror = () => resolve(); audio.play().catch(() => resolve()); });
        }
        async function runStop(k) {
            const t = tour; if (!t) return;
            const run = t.run = (t.run || 0) + 1; t.done = false;
            clearTimeout(t.timer); t.index = k; stopAudio();
            const stop = t.stops[k]; if (!stop) { stopTour(); caption('<strong>Fin de la visite</strong><p>Merci de votre visite !' + (data.settings?.guestbook === false ? '' : ' Laissez un mot dans le livre d’or.') + '</p>', 8000); return; }
            $('[data-lm-tourpos]').textContent = `${k + 1} / ${t.stops.length}`;
            if (stop.room !== roomIndex) enterRoom(stop.room, true);
            const room = rooms[stop.room]; let text = '', url = '';
            if (!stop.item) {
                await glideTo(0, D / 2 - 1.4, 0, 0.05, 900);
                if (t !== tour || t.run !== run || t.paused) return; // mis en pause pendant le déplacement : la reprise rejoue cet arrêt
                caption(`<span class="lm-kicker">Salle ${stop.room + 1}</span><strong>${esc(room.name || '')}</strong>${room.intro ? `<p>${esc(room.intro)}</p>` : ''}`);
                text = [`Salle ${stop.room + 1}. ${room.name || ''}.`, room.intro || ''].join(' '); url = room.audio || '';
            } else {
                const it = stop.item, v = spotView(it);
                if (v) { const yw = it._spot.center ? yawTowards(v.x, v.z, it._spot.x, it._spot.z) : yawTowards(v.x, v.z, v.x - wallNormal(it._spot.wall)[0], v.z - wallNormal(it._spot.wall)[1]); await glideTo(v.x, v.z, yw, v.pitch); }
                if (t !== tour || t.run !== run || t.paused) return;
                caption(`<strong>${esc(it.title || '')}</strong>${it.cartel ? `<p class="lm-cartel">${esc(it.cartel).replace(/\n/g, '<br>')}</p>` : ''}${it.description ? `<p>${esc(it.description)}</p>` : ''}`);
                text = [it.title, it.cartel, it.description].filter(Boolean).join('. '); url = it.audio || '';
            }
            if (t !== tour || t.run !== run) return;
            duck(true);
            if (stop.item?.kind === 'video' && stop.item.video) { if (text) await speak(text); if (t === tour && t.run === run) await playVideo(stop.item); } // 🎬 la visite s'arrête le temps du film
            else await (url ? play(url) : speak(text));
            duck(false);
            if (t !== tour || t.run !== run) return;
            t.done = true;
            if (t.paused) return;
            t.timer = setTimeout(() => { if (tour === t && !t.paused && t.run === run) runStop(k + 1); }, 1400);
        }
        /** Audioguide d'une seule œuvre (le casque à côté du cartel) : un 2e clic l'arrête. */
        async function playItem(it) {
            if (playing === it) { stopAudio(); caption(''); return; }
            stopTour(); stopAudio(); playing = it;
            caption(`<span class="lm-kicker">🎧 Audioguide</span><strong>${esc(it.title || '')}</strong>${it.cartel ? `<p class="lm-cartel">${esc(it.cartel).replace(/\n/g, '<br>')}</p>` : ''}${it.description ? `<p>${esc(it.description)}</p>` : ''}`);
            duck(true); await (it.audio ? play(it.audio) : speak([it.title, it.cartel, it.description].filter(Boolean).join('. '))); duck(false);
            if (playing === it) { playing = null; setTimeout(() => { if (!playing && !tour) caption(''); }, 1500); }
        }
        function startTour(from = 0) {
            playing = null;
            stopTour(); const stops = tourStops(); if (!stops.length) return;
            tour = {stops, index: 0, paused: false};
            $('[data-lm-tourbar]').hidden = false; $('[data-lm-tour]').textContent = '■ Arrêter la visite';
            runStop(from);
        }
        function stopTour() {
            if (!tour) return; clearTimeout(tour.timer); tour = null; stopAudio(); stopVideo(); caption('');
            $('[data-lm-tourbar]').hidden = true; $('[data-lm-tour]').textContent = '▶ Visite guidée';
        }
        $('[data-lm-tour]').addEventListener('click', () => tour ? stopTour() : startTour(0));
        container.querySelectorAll('[data-lm-t]').forEach(b => b.addEventListener('click', () => {
            if (!tour) return; const a = b.dataset.lmT;
            if (a === 'stop') return stopTour();
            if (a === 'pause') {
                tour.paused = !tour.paused; b.textContent = tour.paused ? '▶' : '⏸';
                if (tour.paused) { clearTimeout(tour.timer); audio?.pause(); try { speechSynthesis.pause(); } catch (_) {} return; }
                if (audio && !audio.ended && !tour.done) { audio.play().catch(() => {}); return; }
                if (!tour.done) { try { if (speechSynthesis.paused && speechSynthesis.speaking) { speechSynthesis.resume(); return; } } catch (_) {} }
                runStop(tour.done ? tour.index + 1 : tour.index); return;
            }
            clearTimeout(tour.timer); tour.paused = false; container.querySelector('[data-lm-t="pause"]').textContent = '⏸';
            runStop(Math.max(0, tour.index + (a === 'next' ? 1 : -1)));
        }));
        $('[data-lm-rooms]').addEventListener('change', e => { stopTour(); enterRoom(Number(e.target.value)); cv.focus(); });
        $('[data-lm-book]')?.addEventListener('click', openBook);
        $('[data-lm-catalog]').addEventListener('click', printCatalog);
        $('[data-lm-rate]').addEventListener('change', e => { // vaut à partir du cartel suivant
            voiceRate = Number(e.target.value) || 1; try { localStorage.setItem('lcnda-museum-voice-rate', String(voiceRate)); } catch (_) {}
            cv.focus();
        });
        $('[data-lm-voice]').addEventListener('click', e => { voice = !voice; e.target.textContent = voice ? '🔊' : '🔇'; if (!voice) try { speechSynthesis.cancel(); } catch (_) {} });
        $('[data-lm-exit]')?.addEventListener('click', () => opts.onExit?.());
        $('[data-lm-edit]')?.addEventListener('click', () => opts.onEdit?.(roomIndex));

        /* ── 🎬 les films de famille : lecture sur l'écran au mur, le son baisse quand on s'éloigne ── */
        const clock = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
        let vplay = null;
        const tmpV = new THREE.Vector3();
        function playVideo(it) {
            stopVideo(); stopAudio();
            const scr = videoScreens.find(v => v.it === it), el = document.createElement('video'), t0 = Number(it.settings?.t0) || 0, t1 = Number(it.settings?.t1) || 0;
            el.src = it.video || ''; el.playsInline = true; el.preload = 'auto';
            const asTexture = !!scr && location.protocol !== 'file:'; // site ouvert d'un double-clic : une vidéo locale ne peut pas devenir une texture → petit écran par-dessus
            return new Promise(resolve => {
                const me = {it, el, scr, resolve: () => {}};
                const done = () => { if (vplay === me) stopVideo(); resolve(); };
                me.resolve = resolve;
                el.addEventListener('loadedmetadata', () => { if (t0 && t0 < (el.duration || 1e9)) el.currentTime = t0; });
                el.addEventListener('timeupdate', () => { if (t1 && el.currentTime >= t1) done(); });
                el.addEventListener('ended', done); el.addEventListener('error', done);
                if (asTexture) { me.tex = new THREE.VideoTexture(el); me.tex.colorSpace = THREE.SRGBColorSpace; scr.mesh.material.map = me.tex; scr.mesh.material.color.setRGB(1, 1, 1); scr.mesh.material.needsUpdate = true; }
                else { me.box = document.createElement('div'); me.box.className = 'lm-vidbox'; me.box.innerHTML = `<button type="button" class="lm-close" aria-label="${esc(T('Fermer'))}">×</button>`; el.controls = true; me.box.prepend(el); me.box.querySelector('button').addEventListener('click', done); container.appendChild(me.box); }
                vplay = me; duck(true);
                caption(`<span class="lm-kicker">🎬</span><strong>${esc(it.title || '')}</strong>${t1 > t0 ? `<p>${esc(clock(t1 - t0))}</p>` : ''}`, 5000);
                el.play().catch(() => { if (!me.box) { el.muted = true; el.play().catch(() => done()); } });
            });
        }
        function stopVideo() {
            if (!vplay) return; const v = vplay; vplay = null;
            try { v.el.pause(); v.el.removeAttribute('src'); v.el.load(); } catch (_) {}
            if (v.tex && v.scr) { v.scr.mesh.material.map = v.scr.poster; v.scr.mesh.material.needsUpdate = true; v.tex.dispose(); relight(); }
            v.box?.remove(); duck(false); v.resolve?.(); dirty = true;
        }

        /* ── 🎵 la musique d'ambiance : celle de la salle, sinon celle du musée ; fondu, et elle baisse pendant un commentaire ── */
        let musicOn = store.get('lcnda-museum-music', '1') !== '0', music = null, ducked = false;
        const musicFor = i => { const r = rooms[i]; const st = r?.music ? r.settings || {} : data.settings || {}; const src = r?.music || data.music || ''; return src ? {src, vol: st.music_vol ?? 0.35, loop: st.music_loop !== false, duck: st.music_duck !== false} : null; };
        const targetVol = m => (m ? Math.max(0, Math.min(1, Number(m.vol) || 0)) * (ducked && m.duck ? 0.25 : 1) : 0);
        function fade(el, to, ms = 700, then = null) { const from = el.volume, t0 = performance.now(); clearInterval(el._fade); el._fade = setInterval(() => { const t = Math.min(1, (performance.now() - t0) / ms); el.volume = Math.max(0, Math.min(1, from + (to - from) * t)); if (t >= 1) { clearInterval(el._fade); then?.(); } }, 40); }
        function updateMusic() {
            if (!hasMusic) return;
            const m = musicOn ? musicFor(roomIndex) : null;
            if (music && (!m || music.src !== m.src)) { const old = music.el; music = null; fade(old, 0, 600, () => { old.pause(); old.removeAttribute('src'); }); }
            if (m && !music) { const el = new Audio(m.src); el.loop = m.loop; el.volume = 0; music = {...m, el}; el.play().then(() => fade(el, targetVol(m))).catch(() => { music.blocked = true; }); }
            else if (m && music) { music.vol = m.vol; music.duck = m.duck; fade(music.el, targetVol(music), 400); }
            const b = $('[data-lm-tool="music"]'); if (b) { b.classList.toggle('is-off', !musicOn); b.setAttribute('aria-pressed', String(musicOn)); }
        }
        function duck(on) { ducked = on; if (music && !music.blocked) fade(music.el, targetVol(music), 400); }
        // le navigateur demande souvent un premier clic avant de jouer un son
        const unblock = () => { if (music?.blocked) { music.blocked = false; music.el.play().then(() => fade(music.el, targetVol(music))).catch(() => { if (music) music.blocked = true; }); } };
        container.addEventListener('pointerdown', unblock);

        /* ── 🔠 lecture facile : très grand cartel, contraste fort, lu à voix haute, déplacement plus lent ── */
        let easy = store.get('lcnda-museum-easy', '0') === '1', easyBig = Math.max(1, Math.min(2, Number(store.get('lcnda-museum-easy-size', '1.3')) || 1.3)), easyDark = store.get('lcnda-museum-easy-dark', '0') === '1';
        function setEasy(on) { easy = on; store.set('lcnda-museum-easy', on ? '1' : '0'); container.classList.toggle('lm-easy-on', on); const b = $('[data-lm-tool="easy"]'); if (b) b.setAttribute('aria-pressed', String(on));
            if (roomIndex >= 0 && scene) { const keep = {x: pos.x, z: pos.z, yaw, pitch}; buildRoom(roomIndex); pos.x = keep.x; pos.z = keep.z; yaw = keep.yaw; pitch = keep.pitch; updateCamera(); }
            status(on ? `🔠 ${esc(T('Lecture facile'))} : ${esc(T('clic sur une œuvre pour lire son cartel en grand'))}` : '', 4000); }
        function easyCard(it) {
            const o = $('[data-lm-overlay]'), list = (rooms[roomIndex]?.items || []).filter(x => tourKinds(x.kind)), k = list.indexOf(it);
            o.innerHTML = `<div class="lm-easy${easyDark ? ' is-dark' : ''}" style="--lm-easy:${easyBig}"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><span class="lm-kicker">${esc(T('CARTEL'))}</span><h3>${esc(it.title || T('Sans titre'))}</h3>${it.cartel ? `<p>${esc(it.cartel).replace(/\n/g, '<br>')}</p>` : ''}${it.description ? `<p>${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}
                <div class="lm-easy-bar"><button type="button" data-le="read">🔊 ${esc(T('Lire le cartel'))}</button>${list.length > 1 ? `<button type="button" data-le="next">⏭ ${esc(T('Suivant'))}</button>` : ''}<button type="button" data-le="minus" aria-label="${esc(T('Plus petit'))}">A−</button><button type="button" data-le="plus" aria-label="${esc(T('Plus grand'))}">A＋</button><button type="button" data-le="contrast">◐ ${esc(T('Contraste'))}</button>${it.image ? `<button type="button" data-le="zoom">⛶ ${esc(T('Plein écran'))}</button>` : ''}</div></div>`;
            o.hidden = false;
            o.querySelector('[data-lm-close]').addEventListener('click', () => { try { speechSynthesis.cancel(); } catch (_) {} closeOverlay(); });
            o.querySelectorAll('[data-le]').forEach(b => b.addEventListener('click', async () => {
                const a = b.dataset.le;
                if (a === 'read') { b.textContent = '🔊 ' + T('lecture en cours…'); duck(true); await (it.audio ? play(it.audio) : speak([it.title, it.cartel, it.description].filter(Boolean).join('. '), true)); duck(false); if (b.isConnected) b.textContent = '🔊 ' + T('Lire le cartel'); }
                if (a === 'next') { const nx = list[(k + 1) % list.length]; await goToItem(nx, 'walk'); easyCard(nx); }
                if (a === 'minus' || a === 'plus') { easyBig = Math.max(1, Math.min(2, easyBig + (a === 'plus' ? 0.15 : -0.15))); store.set('lcnda-museum-easy-size', easyBig); o.querySelector('.lm-easy').style.setProperty('--lm-easy', easyBig); }
                if (a === 'contrast') { easyDark = !easyDark; store.set('lcnda-museum-easy-dark', easyDark ? '1' : '0'); o.querySelector('.lm-easy').classList.toggle('is-dark', easyDark); }
                if (a === 'zoom') openZoom(it, 1);
            }));
        }

        /* ── 🕯 le coin hommage : le portrait, les dates, la bougie, les souvenirs écrits par la famille (lecture seule ici) ── */
        function openHommage(it) {
            const o = $('[data-lm-overlay]'), hm = it.hommage || {name: it.title, years: it.cartel}, mem = it.settings?.memories || [];
            o.innerHTML = `<div class="lm-sheet lm-hommage"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button>${it.image ? `<img src="${esc(it.image)}" alt="">` : ''}<div class="lm-sheet-text"><span class="lm-kicker">🕯 ${esc(T('Hommage'))}</span><h3>${esc(hm.name || '')}</h3>${hm.years ? `<p class="lm-cartel">${esc(hm.years)}</p>` : ''}${it.description ? `<p>${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}
                <div class="lm-book-list">${mem.length ? mem.map(m => `<article><p>« ${esc(m.text)} »</p>${m.by ? `<small>— ${esc(m.by)}</small>` : ''}</article>`).join('') : `<p class="lm-muted">${esc(T('Aucun souvenir écrit pour l’instant.'))}</p>`}</div></div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
        }

        /* ── 🔎 chercher dans le musée (titres, cartels, descriptions, noms), puis y aller ── */
        function openSearch() {
            const o = $('[data-lm-overlay]');
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>🔍 ${esc(T('Chercher dans le musée'))}</h3><input type="search" data-lm-q placeholder="${esc(T('Titre, cartel, nom d’une personne…'))}" aria-label="${esc(T('Chercher'))}"><p class="lm-muted" data-lm-n></p><ul class="lm-results" data-lm-res></ul></div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            const q = o.querySelector('[data-lm-q]'), res = o.querySelector('[data-lm-res]'), wall = {back: T('mur du fond'), left: T('mur de gauche'), right: T('mur de droite'), front: T('mur d’entrée'), center: T('au milieu')};
            const run = () => {
                const t = fold(q.value.trim()); if (!t) { res.innerHTML = ''; o.querySelector('[data-lm-n]').textContent = ''; return; }
                const hits = allItems().filter(it => it.kind !== 'seat' && fold([it.title, it.cartel, it.description, it.person, it.source_title, it.hommage?.name].join(' ')).includes(t)).slice(0, 40);
                o.querySelector('[data-lm-n]').textContent = hits.length ? NP(hits.length, 'résultat', 'résultats') : T('Aucun résultat.');
                res.innerHTML = hits.map(it => { const ri = rooms.indexOf(it._room), same = ri === roomIndex, snip = fold(it.cartel || it.description || '').includes(t) && !fold(it.title).includes(t) ? String(it.cartel || it.description).slice(0, 80) : '';
                    const go = `<button type="button" data-lm-go="walk" data-id="${esc(it.id)}">🚶 ${esc(T('Y aller'))}</button>`, jump = `<button type="button" data-lm-go="jump" data-id="${esc(it.id)}">⚡ ${esc(T('Y être tout de suite'))}</button>`;
                    return `<li><b>${KIND_ICON[it.kind] || ''} ${esc(it.title || it.source_title || it.hommage?.name || T('Sans titre'))}</b><small>${esc(T('Salle {n}', {n: ri + 1}))} · ${esc(it._room.name || '')} · ${esc(wall[it.wall] || '')}${snip ? ` · « …${esc(snip)}… »` : ''}</small><span>${same ? go + jump : jump + go}</span></li>`; }).join('');
            };
            q.addEventListener('input', run);
            res.addEventListener('click', e => { const b = e.target.closest('[data-lm-go]'); if (!b) return; const it = allItems().find(x => String(x.id) === b.dataset.id); if (it) goToItem(it, b.dataset.lmGo); });
            setTimeout(() => q.focus(), 30);
        }

        /* ── 👣 le parcours d'une vie : des pas bleus au sol relient ses œuvres, par date, de salle en salle ── */
        let life = null, lifeGroup = null;
        function lifePeople() {
            const by = new Map();
            allItems().forEach(it => { if (!it.pid || !it.person || !tourKinds(it.kind)) return; if (!by.has(it.pid)) by.set(it.pid, {pid: it.pid, name: it.person, items: []}); by.get(it.pid).items.push(it); });
            return [...by.values()].filter(p => p.items.length >= 2).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
        }
        function openLife() {
            const o = $('[data-lm-overlay]'), people = lifePeople();
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>👣 ${esc(T('Suivre une vie'))}</h3>${people.length ? `<p class="lm-muted">${esc(T('Les personnes qui ont au moins deux éléments dans le musée.'))}</p><ul class="lm-results">${people.map(p => `<li><b>${esc(p.name)}</b><small>${esc(NP(p.items.length, 'élément', 'éléments'))}, ${esc(NP(new Set(p.items.map(i => i._room)).size, 'salle', 'salles'))}</small><span><button type="button" data-lm-life="${esc(p.pid)}">👣 ${esc(T('Commencer'))}</button></span></li>`).join('')}</ul>` : `<p class="lm-muted">${esc(T('Aucune personne n’a encore deux éléments dans le musée.'))}</p>`}</div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            o.querySelectorAll('[data-lm-life]').forEach(b => b.addEventListener('click', () => { const p = people.find(x => String(x.pid) === b.dataset.lmLife); if (p) startLife(p); }));
        }
        function startLife(p) {
            const order = it => [Number.isFinite(Number(it.year)) && it.year ? Number(it.year) : 1e9, rooms.indexOf(it._room), (it._room.items || []).indexOf(it)];
            const steps = p.items.slice().sort((a, b) => { const x = order(a), y = order(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; }); // par date, sinon dans l'ordre des salles
            life = {p, steps, k: 0}; closeOverlay(); lifeStep(0);
        }
        function lifeStep(k) {
            if (!life) return; life.k = Math.max(0, Math.min(life.steps.length - 1, k));
            const k0 = life.k, show = () => { if (life && life.k === k0) status(`👣 ${esc(T('La vie de {name}', {name: life.p.name}))} · ${esc(T('étape {k} sur {n}', {k: life.k + 1, n: life.steps.length}))} ${life.k < life.steps.length - 1 ? `<button type="button" data-lm-ls="next">⏭ ${esc(T('étape suivante'))}</button>` : ''}<button type="button" data-lm-ls="stop" aria-label="${esc(T('Arrêter'))}">×</button>`); };
            show(); goToItem(life.steps[life.k], 'auto').then(() => { lifeMarks(); show(); }); // le message revient une fois arrivé
        }
        $('[data-lm-status]').addEventListener('click', e => { const b = e.target.closest('[data-lm-ls]'); if (!b) return; if (b.dataset.lmLs === 'next') lifeStep(life.k + 1); else { life = null; lifeMarks(); status(''); } });
        /** le chemin vers la salle suivante du parcours : la première porte (ou l'escalier) du plus court chemin */
        function hopTo(from, to) {
            const doors = museumDoors(rooms, data.settings), nb = i => { const out = doors ? doors[i].map(d => d.to) : [i - 1, i + 1].filter(j => j >= 0 && j < rooms.length); rooms.forEach((r, j) => { if ((r.items || []).some(x => x.kind === 'stairs') && Math.abs(levelOf(r) - levelOf(rooms[i])) === 1 && (rooms[i].items || []).some(x => x.kind === 'stairs')) out.push(j); }); return out; };
            const prev = new Map([[from, -1]]), qu = [from];
            while (qu.length) { const i = qu.shift(); if (i === to) break; nb(i).forEach(j => { if (!prev.has(j)) { prev.set(j, i); qu.push(j); } }); }
            if (!prev.has(to)) return -1; let j = to; while (prev.get(j) !== from && prev.get(j) !== -1) j = prev.get(j); return j;
        }
        function lifeMarks() {
            if (lifeGroup) { scene?.remove(lifeGroup); lifeGroup.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); lifeGroup = null; }
            if (!life || !scene) return;
            const here = life.steps.filter(it => it._room === rooms[roomIndex]), pts = here.map(it => spotView(it)).filter(Boolean).map(v => [v.x, v.z]);
            const after = life.steps.slice(life.steps.lastIndexOf(here[here.length - 1]) + 1).find(it => it._room !== rooms[roomIndex]);
            if (after) { // jusqu'à la porte (ou l'escalier) qui mène vers la suite
                const hop = hopTo(roomIndex, rooms.indexOf(after._room)), doors = museumDoors(rooms, data.settings)?.[roomIndex] || null;
                let door = null;
                if (doors) { const d = doors.find(x => x.to === hop); if (d) { const [nx, nz] = wallNormal(d.wall), wx = d.wall === 'back' ? d.along : d.wall === 'front' ? -d.along : d.wall === 'left' ? -W / 2 : W / 2, wz = d.wall === 'back' ? -D / 2 : d.wall === 'front' ? D / 2 : d.wall === 'left' ? d.along : -d.along; door = [wx + nx * 0.8, wz + nz * 0.8]; } }
                else if (hop >= 0) door = [hop < roomIndex ? W / 2 - 1.3 : -(W / 2 - 1.3), D / 2 - 0.8];
                const st = (rooms[roomIndex].items || []).find(x => x.kind === 'stairs' && x._spot); if (!door && st) door = [st._spot.x, st._spot.z + 1.6];
                if (door) pts.push(door);
            }
            if (!here.length && pts.length) pts.unshift([0, D / 2 - 1.2]);
            if (pts.length < 2) return;
            lifeGroup = new THREE.Group(); scene.add(lifeGroup);
            const mat = new THREE.MeshBasicMaterial({color: 0x2a6bff, transparent: true, opacity: 0.85, depthWrite: false}); let side = 1;
            for (let k = 0; k < pts.length - 1; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.55), ang = Math.atan2(x1 - x0, z1 - z0);
                for (let j = 1; j < n; j++) { const t = j / n, fx = x0 + (x1 - x0) * t + Math.cos(ang) * 0.12 * side, fz = z0 + (z1 - z0) * t - Math.sin(ang) * 0.12 * side; side = -side;
                    const f = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), mat); f.scale.set(0.7, 1.4, 1); f.rotation.set(-Math.PI / 2, 0, ang + Math.PI); f.position.set(fx, 0.015, fz); f.userData.noTint = true; lifeGroup.add(f); } }
            dirty = true;
        }

        /* ── 🧒 la chasse aux objets : les silhouettes en bas, un indice à la fois ; l'objet brille après 2 minutes ── */
        let huntState = null, glowGroup = null;
        function startHunt() {
            huntState = {found: new Set(), since: performance.now()}; closeOverlay(); paintHunt(); huntGlow();
            caption(`<strong>🧒 ${esc(T('Chasse aux objets'))}</strong><p>${esc(T('Trouve les objets grâce aux indices, puis clique dessus.'))}</p>`, 6000);
        }
        const huntCur = () => hunt.find(h => !huntState?.found.has(h.id));
        function paintHunt() {
            const bar = $('[data-lm-huntbar]'); if (!huntState) { bar.hidden = true; bar.innerHTML = ''; return; }
            const cur = huntCur();
            bar.hidden = false;
            bar.innerHTML = `<div class="lm-hunt-h"><b>🧒 ${esc(T('Chasse aux objets'))}</b> <span>${huntState.found.size} / ${hunt.length}</span><button type="button" data-lm-hunt="stop" aria-label="${esc(T('Arrêter'))}">×</button></div>${cur ? `<p>💡 ${esc(cur.hint || T('Trouve : {title}', {title: cur.it.title || ''}))}</p>` : ''}<div class="lm-hunt-s">${hunt.map(h => `<span class="${huntState.found.has(h.id) ? 'is-ok' : h === cur ? 'is-cur' : ''}" title="${huntState.found.has(h.id) ? esc(h.it.title || '') : ''}">${huntState.found.has(h.id) ? '✓' : ''}${KIND_ICON[h.it.kind] || '❔'}</span>`).join('')}</div>`;
        }
        $('[data-lm-huntbar]').addEventListener('click', e => { if (e.target.closest('[data-lm-hunt="stop"]')) { huntState = null; paintHunt(); huntGlow(); } });
        function huntCheck(it) {
            if (!huntState) return false;
            const h = hunt.find(x => Number(x.id) === Number(it.id)); if (!h || huntState.found.has(h.id)) return false;
            huntState.found.add(h.id); huntState.since = performance.now(); paintHunt(); huntGlow();
            if (huntState.found.size === hunt.length) { setTimeout(openDiploma, 600); caption(`<strong>🎉 ${esc(T('Bravo, tout est trouvé !'))}</strong>`, 5000); }
            else caption(`<strong>✓ ${esc(T('Bravo !'))}</strong><p>${esc(it.title || '')}</p>`, 3500);
            return true;
        }
        function huntGlow() {
            if (glowGroup) { glowGroup.parent?.remove(glowGroup); glowGroup.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); spinners = spinners.filter(x => x !== glowGroup); glowGroup = null; dirty = true; }
            if (!huntState || !scene) return;
            const cur = huntCur(); if (!cur || cur.it._room !== rooms[roomIndex] || performance.now() - huntState.since < 120000 || !cur.it._spot) return; // l'aide : après 2 minutes
            const s2 = cur.it._spot; glowGroup = new THREE.Group(); glowGroup.userData.noTint = true; glowGroup.userData.glow = true;
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 40), new THREE.MeshBasicMaterial({color: 0xffd400})); ring.userData.noTint = true; glowGroup.add(ring);
            if (s2.center) { ring.rotation.x = -Math.PI / 2; glowGroup.position.set(s2.x, 0.05, s2.z); scene.add(glowGroup); }
            else { onWall(glowGroup, s2.wall, s2.along, s2.y || 1.6, 0.08); scene.add(glowGroup); }
            spinners.push(glowGroup); dirty = true;
        }
        function openDiploma() {
            const o = $('[data-lm-overlay]'), date = new Date().toLocaleDateString(LANG(), {day: 'numeric', month: 'long', year: 'numeric'});
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>🎓 ${esc(T('Le diplôme'))}</h3><label class="lm-field">${esc(T('Prénom de l’enfant'))}<input data-lm-kid maxlength="40"></label><img data-lm-dip alt="" class="lm-preview"><div class="lm-row"><button type="button" data-lm-dp="print">🖨 ${esc(T('Imprimer'))}</button><button type="button" data-lm-dp="png">⤓ ${esc(T('Télécharger'))}</button>${opts.toLayout ? `<button type="button" data-lm-dp="layout">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</div></div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            let c = null; const paint = () => { c = drawDiploma({name: o.querySelector('[data-lm-kid]').value.trim(), n: hunt.length, family: data.title || '', date}); o.querySelector('[data-lm-dip]').src = c.toDataURL('image/png'); };
            o.querySelector('[data-lm-kid]').addEventListener('input', paint); paint();
            o.querySelectorAll('[data-lm-dp]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.lmDp, src = c.toDataURL('image/png');
                if (a === 'print') printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(T('Le diplôme'))}</title><style>@page{size:A4 landscape;margin:0}body{margin:0}img{width:100%;height:auto;display:block}</style></head><body><img src="${src}" alt=""></body></html>`, T('Le diplôme'), 'landscape');
                if (a === 'png') saveUrl(src, 'diplome.png');
                if (a === 'layout') opts.toLayout({src, title: T('DIPLÔME'), caption: T('de grand explorateur du musée'), w: c.width, h: c.height}); }));
        }

        /* ── 📸 la photo souvenir : la vue actuelle dans un cadre, avec le musée, la salle et la date ── */
        function openSouvenir() {
            renderer.render(scene, camera); const shot = canvasOf(renderer.domElement.width, renderer.domElement.height); shot.getContext('2d').drawImage(renderer.domElement, 0, 0); // capturée tout de suite après le dessin
            const date = new Date().toLocaleDateString(LANG(), {day: 'numeric', month: 'long', year: 'numeric'}), text = `${data.title || T('Musée de famille')} · ${T('Salle {n}', {n: roomIndex + 1})} · ${date}`;
            const o = $('[data-lm-overlay]'); let frameK = 'white', c = null;
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>📸 ${esc(T('Photo souvenir'))}</h3><img data-lm-shot alt="" class="lm-preview"><div class="lm-row" role="group">${[['white', T('Blanc')], ['polaroid', T('Polaroïd')], ['gold', T('Doré')]].map(([k, l]) => `<button type="button" data-lm-fr="${k}" aria-pressed="${k === frameK}">${esc(l)}</button>`).join('')}</div><div class="lm-row"><button type="button" data-lm-sv="png">⤓ ${esc(T('Télécharger'))}</button><button type="button" data-lm-sv="print">🖨 ${esc(T('Imprimer'))}</button>${opts.toLayout ? `<button type="button" data-lm-sv="layout">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</div></div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            const paint = () => { c = drawSouvenir(shot, frameK, text); o.querySelector('[data-lm-shot]').src = c.toDataURL('image/png'); o.querySelectorAll('[data-lm-fr]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lmFr === frameK))); };
            o.querySelectorAll('[data-lm-fr]').forEach(b => b.addEventListener('click', () => { frameK = b.dataset.lmFr; paint(); })); paint();
            o.querySelectorAll('[data-lm-sv]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.lmSv, src = c.toDataURL('image/png');
                if (a === 'png') saveUrl(src, 'photo-souvenir.png');
                if (a === 'print') printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(T('Photo souvenir'))}</title><style>@page{margin:12mm}body{margin:0}img{max-width:100%;max-height:270mm;display:block;margin:auto}</style></head><body><img src="${src}" alt=""></body></html>`, T('Photo souvenir'));
                if (a === 'layout') opts.toLayout({src, title: data.title || T('Musée de famille'), caption: text, w: c.width, h: c.height}); }));
        }
        function saveUrl(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
        /** imprimer une page : la fenêtre « Imprimer » de l'app, sinon (site exporté) le navigateur */
        function printHtml(html, title, orientation = 'portrait') {
            if (window.LCNDA_UI?.openPrintDialog) return window.LCNDA_UI.openPrintDialog({title, html, orientation, photos: false});
            const frame = document.createElement('iframe'); frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
            document.body.appendChild(frame); frame.srcdoc = html;
            frame.onload = () => { const imgs = [...frame.contentDocument.images]; Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))).then(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 60000); }); }; // secours (site exporté, sans la fenêtre commune)
        }

        /* ── 🎟 le billet d'entrée et le plan à imprimer ; 💌 les cartes postales des œuvres ── */
        async function ticketImage() { // pour l'atelier : la feuille dessinée (billets en texte, plan en image)
            const c = canvasOf(1240, 1754), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#111'; g.fillStyle = '#111'; g.lineWidth = 8;
            [[60, 60], [650, 60]].forEach(([x, y]) => { g.strokeRect(x, y, 530, 420); g.textBaseline = 'top'; fitText(g, String(data.title || '').toUpperCase(), 480, 34, 800); g.fillText(String(data.title || '').toUpperCase(), x + 24, y + 24);
                g.font = '500 26px Georgia, serif'; [T('Visite du') + ' ___ / ___ / _____', T('Visiteur :') + ' ______________', T('Ma salle préférée :'), rooms.slice(0, 6).map((r, i) => '☐ ' + (r.settings?.garden ? T('Jardin') : i + 1)).join('  '), T('ENTRÉE') + ' ' + T('gratuite')].forEach((l, k) => g.fillText(l, x + 24, y + 110 + k * 56)); });
            const svg = planSvg(rooms, data.settings, 0);
            if (svg) await new Promise(res => { const im = new Image(); im.onload = () => { const k = Math.min(1120 / im.width, 1100 / im.height); g.drawImage(im, 60, 560, im.width * k, im.height * k); res(); }; im.onerror = res; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="1120" height="1100" ')); });
            return c;
        }
        function openTicket() {
            const o = $('[data-lm-overlay]');
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>🎟 ${esc(T('Billet et plan'))}</h3><p class="lm-muted">${esc(T('Une feuille A4 : deux billets à découper et le plan des salles.'))}</p><div class="lm-plan">${planSvg(rooms, data.settings, levelOf(rooms[roomIndex] || {}))}</div><div class="lm-row"><button type="button" data-lm-tk="print">🖨 ${esc(T('Imprimer'))}</button>${opts.toLayout ? `<button type="button" data-lm-tk="layout">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</div></div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            o.querySelector('[data-lm-tk="print"]').addEventListener('click', () => printHtml(ticketHtml(data, rooms), T('Billet et plan')));
            o.querySelector('[data-lm-tk="layout"]')?.addEventListener('click', async () => { const c = await ticketImage(); opts.toLayout({src: c.toDataURL('image/png'), title: data.title || T('Musée de famille'), caption: T('Billet d’entrée et plan du musée'), w: c.width, h: c.height}); });
        }
        const cardOf = it => ({image: it.image, title: it.title || it.source_title || '', cartel: it.cartel || '', room: `${T('Salle {n}', {n: rooms.indexOf(it._room) + 1})} · ${it._room?.name || ''}`});
        function openCards() {
            const o = $('[data-lm-overlay]'), list = allItems().filter(it => it.image && tourKinds(it.kind));
            o.innerHTML = `<div class="lm-sheet lm-search"><button type="button" class="lm-close" data-lm-close aria-label="${esc(T('Fermer'))}">×</button><div class="lm-sheet-text"><h3>💌 ${esc(T('Cartes postales'))}</h3><p class="lm-muted">${esc(T('Coche les œuvres : une feuille A4 = 4 cartes, avec le cartel et des lignes pour l’adresse au dos.'))}</p>${list.length ? `<ul class="lm-results lm-cards">${list.map((it, k) => `<li><label><input type="checkbox" data-lm-card="${k}" ${k < 4 ? 'checked' : ''}> <img src="${esc(it.image)}" alt=""> ${esc(it.title || it.source_title || T('Sans titre'))}</label>${opts.toLayout ? `<button type="button" data-lm-cardlay="${k}" title="${esc(T('Améliorer dans l’atelier de mise en page'))}" aria-label="${esc(T('Améliorer dans l’atelier de mise en page'))}">📐</button>` : ''}</li>`).join('')}</ul><div class="lm-row"><button type="button" data-lm-cards>🖨 ${esc(T('Imprimer les cartes'))}</button></div>` : `<p class="lm-muted">${esc(T('Aucune image dans le musée.'))}</p>`}</div></div>`;
            o.hidden = false; o.querySelector('[data-lm-close]').addEventListener('click', closeOverlay);
            o.querySelector('[data-lm-cards]')?.addEventListener('click', () => { const pick = [...o.querySelectorAll('[data-lm-card]:checked')].map(c => list[Number(c.dataset.lmCard)]); if (!pick.length) return; printHtml(postcardsHtml(pick.map(cardOf), data.title || ''), T('Cartes postales'), 'landscape'); });
            o.querySelectorAll('[data-lm-cardlay]').forEach(b => b.addEventListener('click', () => { const it = list[Number(b.dataset.lmCardlay)], im = o.querySelector(`[data-lm-card="${b.dataset.lmCardlay}"] + img`); opts.toLayout({src: it.image, title: it.title || '', caption: [it.cartel, cardOf(it).room].filter(Boolean).join(' · '), w: im?.naturalWidth || 1500, h: im?.naturalHeight || 1000}); }));
        }

        $('[data-lm-tools]').addEventListener('click', e => {
            const b = e.target.closest('[data-lm-tool]'); if (!b) return;
            const k = b.dataset.lmTool;
            if (k === 'search') openSearch();
            if (k === 'easy') setEasy(!easy);
            if (k === 'life') openLife();
            if (k === 'music') { musicOn = !musicOn; store.set('lcnda-museum-music', musicOn ? '1' : '0'); updateMusic(); const m = musicFor(roomIndex); status(`🎵 ${musicOn ? '♪ ♫ ' + Math.round((m?.vol ?? 0.35) * 100) + ' %' : esc(T('Musique coupée'))}`, 2500); }
            if (k === 'photo') openSouvenir();
            if (k === 'hunt') { if (huntState) { huntState = null; paintHunt(); huntGlow(); } else startHunt(); }
            if (k === 'ticket') openTicket();
            if (k === 'cards') openCards();
        });
        $('[data-lm-light]').addEventListener('change', e => { light = e.target.value; store.set('lcnda-museum-light', light); applyLight(); status(`💡 ${esc(T('Lumière'))} : ${esc(e.target.selectedOptions[0]?.textContent || '')}${light === 'day' ? '' : ' · ' + esc(NP(lightSpots, 'spot', 'spots'))}`, 3000); cv.focus(); });
        if (easy) { container.classList.add('lm-easy-on'); $('[data-lm-tool="easy"]')?.setAttribute('aria-pressed', 'true'); }

        /* ── Rendu ── */
        const resize = () => { const r = mountEl.getBoundingClientRect(); camera.aspect = Math.max(1, r.width) / Math.max(1, r.height); camera.updateProjectionMatrix(); renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false); dirty = true; };
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null; ro?.observe(mountEl); window.addEventListener('resize', resize);
        function frame(now) {
            if (disposed) return;
            if (anim) {
                const t = Math.min(1, (now - anim.start) / anim.ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                pos.x = anim.from.x + (anim.x - anim.from.x) * e; pos.z = anim.from.z + (anim.z - anim.from.z) * e;
                yaw = anim.from.yaw + (anim.yaw - anim.from.yaw) * e; pitch = anim.from.pitch + (anim.pitch - anim.from.pitch) * e;
                if (anim.y != null) pos.y = anim.from.y + (anim.y - anim.from.y) * e;
                updateCamera(); if (t >= 1) { const r = anim.resolve; anim = null; r(); }
            }
            if (vplay?.tex) { dirty = true; if (vplay.scr?.mesh) { vplay.scr.mesh.getWorldPosition(tmpV); vplay.el.volume = Math.max(0.08, Math.min(1, 1.6 - tmpV.distanceTo(pos) / 6)); } } // 🎬 le son baisse quand on s'éloigne
            if (spinners.length && !reduceMotion() && now - (frame.last || 0) > 60) { // 🕯 la flamme bouge doucement, l'objet de la chasse brille
                frame.last = now; spinners.forEach(o => { if (o.userData.flame) { o.scale.set(1 + Math.sin(now / 130) * 0.12, 1 + Math.sin(now / 170) * 0.22, 1); } else if (o.userData.glow) { const k = 1 + Math.sin(now / 250) * 0.12; o.scale.set(k, k, k); } }); dirty = true;
            }
            if (huntState && !glowGroup && now - (frame.hunt || 0) > 2000) { frame.hunt = now; huntGlow(); }
            if (dirty && scene) { renderer.render(scene, camera); dirty = false; }
            requestAnimationFrame(frame);
        }
        if (!rooms.length) {
            container.querySelector('.lm-canvas').innerHTML = '<div class="lm-empty">Ce musée n’a pas encore de salle.</div>';
            return {destroy() { disposed = true; ro?.disconnect(); window.removeEventListener('resize', resize); container.removeEventListener('keydown', onKey); renderer.dispose(); renderer.forceContextLoss?.(); container.innerHTML = ''; }, goRoom() {}, startTour() {}, stopTour() {}};
        }
        resize(); enterRoom(Math.max(0, Math.min(rooms.length - 1, Number(opts.startRoom) || 0))); requestAnimationFrame(frame);
        setTimeout(() => cv.focus(), 50);
        /** comme un clic sur l'élément (après y être allé) : pour le catalogue, le clavier et les essais */
        async function clickItem(id) {
            const it = allItems().find(x => String(x.id) === String(id)); if (!it) return '';
            await goToItem(it, 'jump');
            if (huntCheck(it)) return 'hunt';
            if (it.kind === 'video') { playVideo(it); return 'video'; }
            if (it.kind === 'stairs') { if (it._stairs >= 0) await climb(it._stairs); return 'stairs'; }
            openItem(it); return 'open';
        }
        const handle = {
            destroy() { disposed = true; stopTour(); stopAudio(); stopVideo(); if (music) { music.el.pause(); music.el.removeAttribute('src'); music = null; } ro?.disconnect(); window.removeEventListener('resize', resize); container.removeEventListener('keydown', onKey); disposeScene(); renderer.dispose(); renderer.forceContextLoss?.(); container.innerHTML = ''; },
            goRoom: i => enterRoom(i), startTour, stopTour, clickItem, room: () => roomIndex,
        };
        container.lcndaMuseum = handle; // la visite ouverte dans ce conteneur
        return handle;
    }
    window.LCNDA_MUSEUM_VIEWER = {mount, MODELS, layoutRoom, SIZES, roomSize, alongOf, wallLimit, halfWidth, museumDoors, museumRects, roomKey,
        levelOf, levelName, expoState, roomOpen, fmtDay, draw: {tree: drawTree, frieze: drawFrieze, poster: drawPoster, wallpaper: wallpaperTile, plan: planSvg, ticket: ticketHtml, postcards: postcardsHtml, diploma: drawDiploma, souvenir: drawSouvenir}};
})();
