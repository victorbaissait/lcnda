/* LCNDA — 🔀 Arbre de décision / logigramme, et ses voisins (ajoutés au catalogue de heritage-diagrams-render.js, groupe « Liens ») :
 *  🔀 flowdecision — Arbre de décision / logigramme : des étapes (question ◇, case ▭, début-fin ⬭, note), des flèches (Oui / Non / libre),
 *                    de haut en bas, de gauche à droite ou « mixte » (Oui à droite, Non en bas) ; flèches à angles droits qui contournent
 *                    les cases, petits ponts là où deux flèches se croisent ; cases à glisser à la main, « ↺ Ranger tout seul », zoom,
 *                    « 🧭 Suivre le chemin » (on clique les réponses, le chemin s'allume) ; modèles prêts (Où chercher un acte ?…).
 *  🔑 dichokey     — Clé de détermination : des questions à deux choix qui mènent à une réponse (dessin ou liste « 1a… 1b… »).
 *  🏊 swimlane     — Logigramme à couloirs : chaque étape dans le couloir de qui la fait.
 *  🚇 metro        — Plan de métro : une ligne par famille, ses arrêts (lieux) dans l'ordre ; les lieux partagés sont des correspondances.
 *  🐟 fishbone     — Arête de poisson (Ishikawa) : le problème à la tête, les causes rangées par grande famille.
 *  🔁 cycle        — Cycle : des étapes qui reviennent au début.
 *  🚦 statechart   — Diagramme d'états : les états d'une chose et ce qui la fait passer de l'un à l'autre.
 *  🎲 probtree     — Arbre de possibilités en % : les chances se multiplient le long des branches.
 *  📌 wall         — Mur d'enquête : des cartes épinglées, reliées par des fils rouges.
 *  ⊞ matrix2x2    — Tableau 2 × 2 : chaque élément placé selon deux critères (à glisser).
 *  🌿 splitline    — Frise qui se divise et se rejoint : des branches dans le temps.
 *  ⏱ critpath     — Chemin critique : tâches, durées, « après quoi », le chemin le plus long en rouge.
 * Le moteur commun (flowdecision, dichokey, swimlane, statechart, probtree, critpath) : mise en couches, flèches orthogonales (A* sur une
 * grille de couloirs, coudes pénalisés), ponts aux croisements, places à la main dans spec.o.pos (unités du dessin), glisser dans
 * l'aperçu (kind.afterDraw) ; le mur, le plan de métro et le tableau 2 × 2 se glissent aussi.
 * Chaque sorte : {icon, label, group, help, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample, presets, app}.
 * Rien ne part sur Internet : les images viennent des galeries de l'app (drapeaux livrés, packs installés) ou de l'ordinateur.
 * Calculs purs pour les essais : ext.diagramLogigramme = {KINDS, layered, mixedLayout, router, cpm, probs, metroLayout, isYes, isNo}.
 * Essai : tests/test-diagrammes-logigramme.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const K = R.KINDS;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => { if (v === null || v === undefined || v === '' || typeof v === 'object') return NaN; const n = typeof v === 'number' ? v : Number(String(v).replace(/[\s  %]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
    const n0 = (v, d = 0) => (Number.isFinite(num(v)) ? num(v) : d);
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (n, d = 1) => NF[clamp(d, 0, 2)].format(Number(n) || 0);
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : /[\u{1F000}-\u{1FFFF}☀-➿]/u.test(ch) ? 1.1 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'middle', weight = 400, fill = 'currentColor', op = 0, italic = false, rotate = 0, extra = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${italic ? ' font-style="italic"' : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}${extra}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const rowsOf = (spec, key = 'rows', max = 600) => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 160) => (v !== null && typeof v === 'object' ? '' : String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const contrast = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 140 ? '#1d1d1f' : '#ffffff'; };
    const mix = (c, d, t) => { const a = rgb(c), b = rgb(d); if (!a || !b) return c; return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const pal = spec => { const own = Array.isArray(spec.o?.colors) ? spec.o.colors.map(c => color(c, '')).filter(Boolean) : []; return own.length ? own : R.PALETTES?.[spec.o?.palette] || R.PALETTES?.vive || ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948']; };
    const pick = (spec, i, c) => { const p = pal(spec); return color(c, color(p[((i % p.length) + p.length) % p.length], '#4e79a7')); };
    const hashN = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
    const INK = '#1d1d1f';
    const IMG_OK = /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
    /** une image dans une case : une image déjà dans le dessin (data:), ou un emoji / symbole court ; rien d'autre */
    const imgOf = v => { const s = typeof v === 'string' ? v.trim() : ''; if (!s) return null; if (s.length < 600000 && IMG_OK.test(s)) return {url: s}; if (s.length <= 8 && !/[<>&"'\\/:]/.test(s) && !/^data/i.test(s)) return {emoji: s}; return null; };
    const YES = /^(oui|yes|si|ja|sim|tak|vrai|true|o)\b/, NO = /^(non|no|nein|nee|nao|nie|faux|false|n)\b/;
    const isYes = l => YES.test(fold(l)), isNo = l => NO.test(fold(l));
    const LH = 1.22;
    /** un texte en lignes d'au plus maxW (au plus 7 lignes) ; « \n » écrit = retour à la ligne */
    function wrap(s, maxW, f) {
        const out = [];
        String(s ?? '').split(/\n|\\n/).forEach(par => { let cur = ''; par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && textW(t, f) > maxW) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); });
        const lines = out.slice(0, 7).map(l => cut(l, maxW * 1.15, f)); if (out.length > 7) lines[6] = cut(lines[6] + '…', maxW, f);
        return lines.length ? lines : [''];
    }

    /* ═════════════════════ Le moteur : formes ═════════════════════ */
    const SHAPES = {question: 'diamond', case: 'rect', term: 'pill', note: 'note'};
    const SORT_COLORS = {question: '#ffe08a', case: '#cfe3ff', term: '#bfe8b5', note: '#fff4b8'};
    /** la taille d'une case (largeur, hauteur) selon sa forme et son texte */
    function measure(n, fs, o) {
        const f = fs * .92, maxW = clamp(n0(o.boxW, 170), 70, 420) * fs / 12;
        n.f = f;
        if (n.shape === 'dot' || n.shape === 'final') { n.lines = []; n.w = n.h = fs * 1.7; return n; }
        n.lines = wrap(n.label, n.shape === 'diamond' ? maxW * .78 : maxW, f);
        const tw = Math.max(fs * 2.5, ...n.lines.map(l => textW(l, f))), th = n.lines.filter(Boolean).length * f * LH, imgH = n.img ? fs * 3.4 : 0;
        if (n.shape === 'diamond') { n.w = Math.max(fs * 7, tw * 1.6 + fs * 1.4); n.h = Math.max(fs * 4.4, (th + imgH) * 1.75 + fs * 1.1); }
        else if (n.shape === 'task') { n.w = Math.max(fs * 12, tw + fs * 1.4); n.h = th + fs * 4.4; }
        else { n.w = tw + fs * (n.shape === 'pill' ? 2.6 : 1.6); n.h = th + imgH + fs * 1.15; if (n.img) n.w = Math.max(n.w, fs * 4.6); }
        n.w = r1(n.w); n.h = r1(n.h); return n;
    }
    /** une image (ou un emoji) dans un carré de côté s, centré en (cx, cy) */
    const imgSvg = (im, cx, cy, s) => (!im ? '' : im.url ? `<image href="${im.url}" x="${r2(cx - s / 2)}" y="${r2(cy - s / 2)}" width="${r2(s)}" height="${r2(s)}" preserveAspectRatio="xMidYMid meet"/>` : T(cx, cy + s * .04, im.emoji, {size: s * .8}));
    /** le dessin d'une case (centre x, y) */
    function nodeSvg(n, x, y, fs, sw = 1.6) {
        const L = x - n.w / 2, Tp = y - n.h / 2, fill = n.color, tc = contrast(fill), stroke = color(n.stroke, INK);
        let s = '';
        if (n.shape === 'diamond') s += `<polygon points="${r2(x)},${r2(Tp)} ${r2(x + n.w / 2)},${r2(y)} ${r2(x)},${r2(Tp + n.h)} ${r2(L)},${r2(y)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter"/>`;
        else if (n.shape === 'dot') s += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(n.w / 2)}" fill="${stroke}"/>`;
        else if (n.shape === 'final') s += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(n.w / 2)}" fill="none" stroke="${stroke}" stroke-width="${sw}"/><circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(n.w / 2 - fs * .3)}" fill="${stroke}"/>`;
        else if (n.shape === 'note') { const k = fs * .9; s += `<path d="M${r2(L)} ${r2(Tp)}H${r2(L + n.w - k)}L${r2(L + n.w)} ${r2(Tp + k)}V${r2(Tp + n.h)}H${r2(L)}Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw * .8}" stroke-dasharray="4 3"/><path d="M${r2(L + n.w - k)} ${r2(Tp)}V${r2(Tp + k)}H${r2(L + n.w)}" fill="none" stroke="${stroke}" stroke-width="${sw * .8}"/>`; }
        else s += `<rect x="${r2(L)}" y="${r2(Tp)}" width="${r2(n.w)}" height="${r2(n.h)}"${n.shape === 'pill' ? ` rx="${r2(n.h / 2)}"` : n.shape === 'round' ? ` rx="${r2(fs * .7)}"` : ''} fill="${fill}" stroke="${stroke}" stroke-width="${n.crit ? sw * 1.8 : sw}"/>`;
        if (n.shape === 'task') { // ⏱ début au plus tôt | durée | fin au plus tôt ; début au plus tard | marge | fin au plus tard
            const ch = fs * 1.55, cw = n.w / 3, f2 = fs * .78;
            s += `<path d="M${r2(L)} ${r2(Tp + ch)}H${r2(L + n.w)}M${r2(L)} ${r2(Tp + n.h - ch)}H${r2(L + n.w)}M${r2(L + cw)} ${r2(Tp)}V${r2(Tp + ch)}M${r2(L + 2 * cw)} ${r2(Tp)}V${r2(Tp + ch)}M${r2(L + cw)} ${r2(Tp + n.h - ch)}V${r2(Tp + n.h)}M${r2(L + 2 * cw)} ${r2(Tp + n.h - ch)}V${r2(Tp + n.h)}" stroke="${stroke}" stroke-width="${sw * .7}" fill="none"/>`;
            (n.cells || []).forEach((v, i) => { s += T(L + cw * (i % 3 + .5), i < 3 ? Tp + ch / 2 : Tp + n.h - ch / 2, v, {size: f2, fill: tc, weight: i === 4 ? 700 : 400}); });
            n.lines.forEach((l, i) => { s += T(x, y - (n.lines.length - 1) * n.f * LH / 2 + i * n.f * LH, l, {size: n.f, fill: tc, weight: 700}); });
            return s;
        }
        const imgH = n.img ? fs * 3.4 : 0, lines = n.lines.filter(Boolean), th = lines.length * n.f * LH, top = y - (th + imgH) / 2;
        if (n.img) s += imgSvg(n.img, x, top + imgH / 2 - fs * .1, imgH - fs * .4);
        lines.forEach((l, i) => { s += T(x, top + imgH + n.f * LH * (i + .5), l, {size: n.f, fill: tc, weight: n.shape === 'diamond' || n.bold ? 700 : 400}); });
        return s;
    }

    /* ═════════════════════ Le moteur : mise en place automatique ═════════════════════ */
    /** couches (haut → bas ou gauche → droite) : rangs par plus long chemin (les retours ne comptent pas), ordre par barycentre, places sans chevauchement */
    function layered(nodes, edges, dir = 'tb', gaps = {}) {
        const ids = nodes.map(n => n.id), byId = new Map(nodes.map(n => [n.id, n])), out = new Map(ids.map(i => [i, []])), inn = new Map(ids.map(i => [i, []]));
        edges.forEach(e => { if (e.from !== e.to && byId.has(e.from) && byId.has(e.to)) { out.get(e.from).push(e); inn.get(e.to).push(e); } });
        // les retours en arrière (cycles) : repérés en parcourant depuis les départs
        const state = new Map(), back = new Set(), order = [];
        const dfs = u => { const st = [[u, 0]]; state.set(u, 1); order.push(u);
            while (st.length) { const top = st[st.length - 1], list = out.get(top[0]); if (top[1] >= list.length) { state.set(top[0], 2); st.pop(); continue; }
                const e = list[top[1]++], v = e.to; if (state.get(v) === 1) back.add(e); else if (!state.get(v)) { state.set(v, 1); order.push(v); st.push([v, 0]); } } };
        ids.filter(i => !inn.get(i).length).forEach(i => { if (!state.get(i)) dfs(i); }); ids.forEach(i => { if (!state.get(i)) dfs(i); });
        const fwd = e => !back.has(e) && e.from !== e.to && byId.has(e.from) && byId.has(e.to);
        const rank = new Map(ids.map(i => [i, 0])), indeg = new Map(ids.map(i => [i, inn.get(i).filter(fwd).length])), q = ids.filter(i => !indeg.get(i)), topo = [];
        while (q.length) { const u = q.shift(); topo.push(u); out.get(u).filter(fwd).forEach(e => { rank.set(e.to, Math.max(rank.get(e.to), rank.get(u) + 1)); indeg.set(e.to, indeg.get(e.to) - 1); if (!indeg.get(e.to)) q.push(e.to); }); }
        // un départ secondaire (une note, une entrée) rapproché de ce qu'il touche
        [...topo].reverse().forEach(u => { const o2 = out.get(u).filter(fwd); if (!inn.get(u).filter(fwd).length && o2.length) rank.set(u, Math.max(0, Math.min(...o2.map(e => rank.get(e.to))) - 1)); });
        const nR = Math.max(0, ...rank.values()) + 1, layers = Array.from({length: nR}, () => []);
        order.forEach(i => layers[rank.get(i)].push(i));
        const pos = new Map(); layers.forEach(l => l.forEach((id, k) => pos.set(id, k)));
        const nb = (id, up) => (up ? inn.get(id).map(e => e.from) : out.get(id).map(e => e.to)).filter(o => rank.get(o) === rank.get(id) + (up ? -1 : 1));
        const rel = o => (pos.get(o) + .5) / layers[rank.get(o)].length; // place relative dans sa couche (les couches n'ont pas la même longueur)
        for (let it = 0; it < 8; it++) {
            const down = it % 2 === 0, seq = down ? layers.slice(1) : layers.slice(0, -1).reverse();
            seq.forEach(l => { const key = new Map(l.map(id => { let ns = nb(id, down); if (!ns.length) ns = nb(id, !down); return [id, ns.length ? ns.reduce((a, o) => a + rel(o), 0) / ns.length : rel(id)]; }));
                l.sort((a, b) => key.get(a) - key.get(b) || pos.get(a) - pos.get(b)); l.forEach((id, k) => pos.set(id, k)); });
        }
        const tb = dir !== 'lr', gA = gaps.along ?? 60, gX = gaps.across ?? 30;
        const sAlong = n => (tb ? n.h : n.w), sAcross = n => (tb ? n.w : n.h);
        const along = []; let acc = 0; layers.forEach((l, r) => { const m = Math.max(0, ...l.map(id => sAlong(byId.get(id)))); along[r] = acc + m / 2; acc += m + gA; });
        const across = new Map();
        layers.forEach(l => { let c = 0; l.forEach(id => { const s = sAcross(byId.get(id)); across.set(id, c + s / 2); c += s + gX; }); });
        const settle = (l, want) => { // chaque case au plus près de sa place voulue, sans chevaucher sa voisine
            if (!l.length) return; const xs = l.map(id => want(id));
            for (let i = 1; i < l.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + (sAcross(byId.get(l[i - 1])) + sAcross(byId.get(l[i]))) / 2 + gX);
            const shift = l.reduce((a, id, i) => a + (want(id) - xs[i]), 0) / l.length; l.forEach((id, i) => across.set(id, xs[i] + shift)); };
        for (let it = 0; it < 6; it++) {
            const down = it % 2 === 0, seq = down ? layers.slice(1) : layers.slice(0, -1).reverse();
            seq.forEach(l => settle(l, id => { const ns = [...nb(id, down), ...(it > 1 ? nb(id, !down) : [])]; return ns.length ? ns.reduce((a, o) => a + across.get(o), 0) / ns.length : across.get(id); }));
        }
        const res = new Map(); ids.forEach(id => { const a = along[rank.get(id)], c = across.get(id); res.set(id, tb ? {x: c, y: a} : {x: a, y: c}); });
        return {pos: res, rank, back};
    }
    /** « mixte » : Oui à droite, Non (et le reste) en bas ; une case déjà prise → plus loin */
    function mixedLayout(nodes, edges, gaps = {}) {
        const byId = new Map(nodes.map(n => [n.id, n])), out = new Map(nodes.map(n => [n.id, []])), hasIn = new Set();
        edges.forEach(e => { if (e.from !== e.to && byId.has(e.from) && byId.has(e.to)) { out.get(e.from).push(e); hasIn.add(e.to); } });
        const cell = new Map(), taken = new Set(), key = (c, r) => c + ':' + r;
        const put = (id, c, r, down) => { while (taken.has(key(c, r))) { if (down) r++; else c++; } cell.set(id, [c, r]); taken.add(key(c, r)); };
        const roots = nodes.filter(n => !hasIn.has(n.id)).map(n => n.id); if (!roots.length && nodes.length) roots.push(nodes[0].id);
        let nextCol = 0; const queue = [];
        const start = id => { if (!cell.has(id)) { put(id, nextCol, 0, true); queue.push(id); } while (queue.length) { const u = queue.shift(), [c, r] = cell.get(u); let downs = 0;
            out.get(u).forEach(e => { if (cell.has(e.to)) return; const right = isYes(e.label); if (right) put(e.to, c + 1, r, false); else { put(e.to, c, r + 1 + downs, true); downs++; } queue.push(e.to); }); }
            nextCol = Math.max(...[...cell.values()].map(v => v[0])) + 1; };
        // le départ principal d'abord ; une note ou une entrée de plus se pose à côté de ce qu'elle touche
        const main = roots.filter(id => byId.get(id).shape !== 'note'), side = roots.filter(id => !main.includes(id));
        (main.length ? main : roots.slice(0, 1)).forEach(start);
        for (let pass = 0; pass < 3; pass++) nodes.forEach(n => { if (cell.has(n.id)) return; const e = out.get(n.id).find(x => cell.has(x.to)); if (!e) return; const [c, r] = cell.get(e.to); put(n.id, c - 1, r, true); queue.push(n.id); start(n.id); });
        side.forEach(start); nodes.forEach(n => start(n.id));
        const gA = gaps.along ?? 60, gX = gaps.across ?? 40, cols = new Map(), rws = new Map();
        cell.forEach(([c, r], id) => { const n = byId.get(id); cols.set(c, Math.max(cols.get(c) || 0, n.w)); rws.set(r, Math.max(rws.get(r) || 0, n.h)); });
        const cx = new Map(), ry = new Map(); let a = 0; [...cols.keys()].sort((x, y) => x - y).forEach(c => { cx.set(c, a + cols.get(c) / 2); a += cols.get(c) + gX * 1.6; });
        a = 0; [...rws.keys()].sort((x, y) => x - y).forEach(r => { ry.set(r, a + rws.get(r) / 2); a += rws.get(r) + gA; });
        const pos = new Map(); cell.forEach(([c, r], id) => pos.set(id, {x: cx.get(c), y: ry.get(r)}));
        return {pos};
    }

    /* ═════════════════════ Le moteur : les flèches (A* sur une grille de couloirs) ═════════════════════ */
    const DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]], SIDE_DIR = {r: 0, b: 1, l: 2, t: 3};
    /** un routeur pour ces cases (rectangles {x, y, w, h} centrés) : marge m ; points en plus (ports, sorties) */
    function router(boxes, m, extra = []) {
        const xsS = new Set(), ysS = new Set(), add = (s, v) => s.add(Math.round(v * 2) / 2);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        boxes.forEach(b => { add(xsS, b.x - b.w / 2 - m); add(xsS, b.x + b.w / 2 + m); add(xsS, b.x); add(ysS, b.y - b.h / 2 - m); add(ysS, b.y + b.h / 2 + m); add(ysS, b.y);
            minX = Math.min(minX, b.x - b.w / 2); maxX = Math.max(maxX, b.x + b.w / 2); minY = Math.min(minY, b.y - b.h / 2); maxY = Math.max(maxY, b.y + b.h / 2); });
        extra.forEach(p => { add(xsS, p.x); add(ysS, p.y); minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
        [minX - 2.2 * m, maxX + 2.2 * m].forEach(v => add(xsS, v)); [minY - 2.2 * m, maxY + 2.2 * m].forEach(v => add(ysS, v));
        const mids = s => { const a = [...s].sort((x, y) => x - y), o = [...a]; for (let i = 1; i < a.length && o.length < 700; i++) if (a[i] - a[i - 1] > m * 1.6) o.push(Math.round((a[i] + a[i - 1])) / 2); return [...new Set(o)].sort((x, y) => x - y); };
        const xs = mids(xsS), ys = mids(ysS), nx = xs.length, ny = ys.length, ix = new Map(xs.map((v, i) => [v, i])), iy = new Map(ys.map((v, i) => [v, i]));
        const obs = boxes.map(b => ({L: b.x - b.w / 2 - m * .45, R: b.x + b.w / 2 + m * .45, T: b.y - b.h / 2 - m * .45, B: b.y + b.h / 2 + m * .45}));
        const hB = new Uint8Array(nx * ny), vB = new Uint8Array(nx * ny), after = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const k = (lo + hi) >> 1; if (a[k] > v) hi = k; else lo = k + 1; } return lo; };
        obs.forEach(o => { const i0 = after(xs, o.L), j0 = after(ys, o.T); // les morceaux de couloir que cette case barre
            for (let j = j0; j < ny && ys[j] < o.B; j++) for (let i = Math.max(0, i0 - 1); i < nx - 1 && xs[i] < o.R; i++) hB[j * nx + i] = 1;
            for (let i = i0; i < nx && xs[i] < o.R; i++) for (let j = Math.max(0, j0 - 1); j < ny - 1 && ys[j] < o.B; j++) vB[i * ny + j] = 1; });
        const N = nx * ny * 4, g = new Float64Array(N), prev = new Int32Array(N), seen = new Int32Array(N); let turn = 0, left = 400000; // une seule fois pour toutes les flèches (seen : la case écrite pour cette flèche-ci) ; left : au-delà (des centaines de flèches entre les mêmes cases), des coudes tout simples
        const used = new Map(); // segments déjà pris par une flèche : on évite de les doubler
        const segKey = (i, j, d) => (d === 0 || d === 2 ? 'h' + (j * nx + Math.min(i, i + DIRV[d][0])) : 'v' + (i * ny + Math.min(j, j + DIRV[d][1])));
        /** de (sx, sy) en partant vers sd, jusqu'à (tx, ty) en arrivant dans le sens td : points (ou null) */
        function route(sx, sy, sd, tx, ty, td) {
            const si = ix.get(Math.round(sx * 2) / 2), sj = iy.get(Math.round(sy * 2) / 2), ti = ix.get(Math.round(tx * 2) / 2), tj = iy.get(Math.round(ty * 2) / 2);
            if (si === undefined || sj === undefined || ti === undefined || tj === undefined) return null;
            if (left <= 0) return null; const bend = m * 2.6; turn++;
            const heap = [], push = (f, s) => { heap.push([f, s]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
            const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let s = k; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === k) break; [heap[s], heap[k]] = [heap[k], heap[s]]; k = s; } } return top; };
            const h = (i, j) => Math.abs(xs[i] - xs[ti]) + Math.abs(ys[j] - ys[tj]);
            const s0 = (sj * nx + si) * 4 + sd; g[s0] = 0; prev[s0] = -1; seen[s0] = turn; push(h(si, sj), s0);
            let best = Infinity, bestS = -1, n = 0;
            while (heap.length && n++ < Math.min(left, 250000)) {
                const [f, s] = pop(); if (f >= best) break; const d = s & 3, cell = s >> 2, i = cell % nx, j = (cell - i) / nx, gs = g[s]; if (f - h(i, j) > gs + 1e-6) continue;
                if (i === ti && j === tj) { const tot = gs + (d === td ? 0 : bend); if (tot < best) { best = tot; bestS = s; } continue; }
                for (let nd = 0; nd < 4; nd++) {
                    if (nd === ((d + 2) & 3)) continue;
                    const ni = i + DIRV[nd][0], nj = j + DIRV[nd][1]; if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
                    if (nd === 0 || nd === 2 ? hB[j * nx + Math.min(i, ni)] : vB[i * ny + Math.min(j, nj)]) continue;
                    const len = Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]), u = used.get(segKey(i, j, nd)) || 0;
                    const c = gs + len + (nd !== d ? bend : 0) + (u ? u * (len * .9 + m) : 0), ns = (nj * nx + ni) * 4 + nd;
                    if (seen[ns] !== turn || c < g[ns] - 1e-9) { seen[ns] = turn; g[ns] = c; prev[ns] = s; push(c + h(ni, nj), ns); }
                }
            }
            left -= n; if (bestS < 0) return null;
            const cells = []; for (let s = bestS; s >= 0; s = prev[s]) cells.push(s); cells.reverse();
            for (let k = 1; k < cells.length; k++) { const a = cells[k - 1] >> 2, ai = a % nx, aj = (a - ai) / nx, d = cells[k] & 3; const key = segKey(ai, aj, d); used.set(key, (used.get(key) || 0) + 1); }
            return cells.map(s => { const c = s >> 2, i = c % nx; return {x: xs[i], y: ys[(c - i) / nx]}; });
        }
        return {route, xs, ys};
    }
    /** des points en ligne droite fusionnés */
    const simplify = pts => { const out = []; pts.forEach(p => { if (out.length && Math.abs(out[out.length - 1].x - p.x) < .01 && Math.abs(out[out.length - 1].y - p.y) < .01) return; out.push(p); });
        for (let k = out.length - 2; k > 0; k--) { const a = out[k - 1], b = out[k], c = out[k + 1]; if ((Math.abs(a.x - b.x) < .01 && Math.abs(b.x - c.x) < .01) || (Math.abs(a.y - b.y) < .01 && Math.abs(b.y - c.y) < .01)) out.splice(k, 1); } return out; };
    /** le point d'un côté d'une case (avec un décalage le long du côté) */
    function portOf(n, x, y, side, off = 0) {
        if (n.shape === 'diamond' || n.shape === 'dot' || n.shape === 'final') off = 0;
        if (side === 'r') return {x: x + n.w / 2, y: y + off}; if (side === 'l') return {x: x - n.w / 2, y: y + off};
        if (side === 'b') return {x: x + off, y: y + n.h / 2}; return {x: x + off, y: y - n.h / 2};
    }
    /** les côtés de départ et d'arrivée d'une flèche */
    function sidesOf(e, a, pa, b, pb, dir) {
        const dx = pb.x - pa.x, dy = pb.y - pa.y, hy = (a.h + b.h) / 2, hx = (a.w + b.w) / 2;
        const vert = () => { if (dy > hy * .55) return ['b', 't']; if (dy < -hy * .55) return dx >= -hx * .3 ? ['r', 'r'] : ['l', 'l']; return dx >= 0 ? ['r', 'l'] : ['l', 'r']; };
        const horz = () => { if (dx > hx * .55) return ['r', 'l']; if (dx < -hx * .55) return dy >= -hy * .3 ? ['b', 'b'] : ['t', 't']; return dy >= 0 ? ['b', 't'] : ['t', 'b']; };
        if (dir === 'mixed') {
            if (isYes(e.label) && dx > hx * .4) return ['r', Math.abs(dy) < hy * .5 ? 'l' : dy > 0 ? 't' : 'b'];
            if (isNo(e.label) && dy > hy * .4) return ['b', Math.abs(dx) < hx * .5 ? 't' : dx > 0 ? 'l' : 'r'];
            return Math.abs(dx) / hx > Math.abs(dy) / hy ? horz() : vert();
        }
        if (dir === 'free') return Math.abs(dx) / hx > Math.abs(dy) / hy ? horz() : vert();
        return dir === 'lr' ? horz() : vert();
    }
    /** les flèches d'un dessin : [{pts, e}] (points en unités du dessin) */
    function routeEdges(nodes, pos, edges, dir, fs) {
        const m = fs * 1.15, byId = new Map(nodes.map(n => [n.id, n])), ends = [];
        const list = edges.filter(e => byId.has(e.from) && byId.has(e.to));
        list.forEach(e => { if (e.from === e.to) return; const a = byId.get(e.from), b = byId.get(e.to); e.sides = sidesOf(e, a, pos.get(a.id), b, pos.get(b.id), dir); });
        // une question qui a deux sorties du même côté : la deuxième part par un autre sommet
        nodes.filter(n => n.shape === 'diamond').forEach(n => {
            const outs = list.filter(e => e.from === n.id && e.sides); const p = pos.get(n.id);
            const seen = new Set(); outs.sort((x, y) => (dir === 'lr' ? pos.get(x.to).y - pos.get(y.to).y : pos.get(x.to).x - pos.get(y.to).x));
            outs.forEach(e => { if (!seen.has(e.sides[0])) { seen.add(e.sides[0]); return; } const t = pos.get(e.to); const alt = (dir === 'lr' ? [t.y < p.y ? 't' : 'b', t.y < p.y ? 'b' : 't', 'l'] : [t.x < p.x ? 'l' : 'r', t.x < p.x ? 'r' : 'l', 't']).find(s => !seen.has(s));
                if (alt) { seen.add(alt); e.sides = [alt, e.sides[1]]; } });
            // les arrivées se rejoignent sur un même sommet, mais pas sur celui d'une sortie
            const ins = list.filter(e => e.to === n.id && e.sides), outS = new Set(seen), inS = new Set();
            ins.forEach(e => { if (outS.has(e.sides[1])) { const alt = [...inS, 't', 'l', 'r', 'b'].find(s => !outS.has(s)); if (alt) e.sides = [e.sides[0], alt]; } inS.add(e.sides[1]); });
        });
        // les bouts sur un même côté : étalés, rangés selon l'autre bout (moins de croisements)
        const groups = new Map(); list.forEach(e => { if (!e.sides) return; [[e.from, e.sides[0], e.to, 0], [e.to, e.sides[1], e.from, 1]].forEach(([id, s, other, k]) => { const g = groups.get(id + '|' + s) || []; g.push({e, k, other}); groups.set(id + '|' + s, g); }); });
        groups.forEach((g, key) => { const [id, s] = [key.slice(0, key.lastIndexOf('|')), key.slice(key.lastIndexOf('|') + 1)], n = byId.get(id), horiz = s === 't' || s === 'b';
            g.sort((p, q) => (horiz ? pos.get(p.other).x - pos.get(q.other).x : pos.get(p.other).y - pos.get(q.other).y));
            const len = horiz ? n.w : n.h, step = Math.min(fs * 1.3, len * .7 / Math.max(1, g.length));
            g.forEach((x, i) => { x.e['off' + x.k] = (i - (g.length - 1) / 2) * step; }); });
        const pts0 = []; list.forEach(e => { if (!e.sides) return; const a = byId.get(e.from), b = byId.get(e.to), pa = pos.get(a.id), pb = pos.get(b.id);
            const p = portOf(a, pa.x, pa.y, e.sides[0], e.off0 || 0), q = portOf(b, pb.x, pb.y, e.sides[1], e.off1 || 0), dA = DIRV[SIDE_DIR[e.sides[0]]], dB = DIRV[SIDE_DIR[e.sides[1]]];
            e._p = p; e._q = q; e._ps = {x: p.x + dA[0] * m, y: p.y + dA[1] * m}; e._qs = {x: q.x + dB[0] * m, y: q.y + dB[1] * m}; pts0.push(e._ps, e._qs); });
        const boxes = nodes.map(n => ({x: pos.get(n.id).x, y: pos.get(n.id).y, w: n.w, h: n.h})), RT = router(boxes, m, pts0);
        // les plus courtes d'abord : elles prennent les couloirs directs
        const order = list.filter(e => e.sides).sort((x, y) => (Math.abs(x._p.x - x._q.x) + Math.abs(x._p.y - x._q.y)) - (Math.abs(y._p.x - y._q.x) + Math.abs(y._p.y - y._q.y)));
        order.forEach(e => {
            const sd = SIDE_DIR[e.sides[0]], td = (SIDE_DIR[e.sides[1]] + 2) & 3;
            const mid = RT.route(e._ps.x, e._ps.y, sd, e._qs.x, e._qs.y, td);
            e.pts = simplify(mid ? [e._p, ...mid, e._q] : (() => { const a = e._ps, b = e._qs; return [e._p, a, ...(sd % 2 === 0 ? [{x: (a.x + b.x) / 2, y: a.y}, {x: (a.x + b.x) / 2, y: b.y}] : [{x: a.x, y: (a.y + b.y) / 2}, {x: b.x, y: (a.y + b.y) / 2}]), b, e._q]; })());
        });
        list.filter(e => e.from === e.to).forEach(e => { const n = byId.get(e.from), p = pos.get(n.id), r = m * 1.6, sq = n.shape === 'diamond';
            const a = {x: p.x + n.w / 2, y: sq ? p.y : p.y - n.h / 4}, top = p.y - n.h / 2 - r, tx = sq ? p.x : p.x + n.w / 4;
            e.pts = [a, {x: a.x + r, y: a.y}, {x: a.x + r, y: top}, {x: tx, y: top}, {x: tx, y: p.y - n.h / 2}]; });
        return list.filter(e => e.pts);
    }
    /** une flèche en chemin SVG, avec un petit pont là où elle croise une flèche déjà là (ponts sur les traits horizontaux) */
    function pathWithBridges(pts, others, r) {
        let d = `M${r2(pts[0].x)} ${r2(pts[0].y)}`;
        for (let k = 1; k < pts.length; k++) {
            const a = pts[k - 1], b = pts[k], hz = Math.abs(a.y - b.y) < .01, vt = Math.abs(a.x - b.x) < .01;
            // un morceau droit qui croise un morceau déjà tracé (perpendiculaire) : un petit pont par-dessus
            if (r > 0 && (hz || vt) && Math.hypot(a.x - b.x, a.y - b.y) > r * 3) {
                const u = hz ? 'x' : 'y', w = hz ? 'y' : 'x', sg = b[u] > a[u] ? 1 : -1, cs = [];
                others.forEach(o2 => { if (Math.abs(o2.a[u] - o2.b[u]) > .01) return; const c = o2.a[u], w0 = Math.min(o2.a[w], o2.b[w]), w1 = Math.max(o2.a[w], o2.b[w]);
                    if (a[w] > w0 + .5 && a[w] < w1 - .5 && (c - a[u]) * sg > r * 1.4 && (b[u] - c) * sg > r * 1.4 && !cs.some(v => Math.abs(v - c) < r * 2.2)) cs.push(c); });
                const at = (c, off) => hz ? `${r2(c + off)} ${r2(a.y)}` : `${r2(a.x)} ${r2(c + off)}`;
                cs.sort((p, q) => (p - q) * sg).forEach(c => { d += `L${at(c, -sg * r)}A${r2(r)} ${r2(r)} 0 0 ${(hz ? sg > 0 : sg < 0) ? 1 : 0} ${at(c, sg * r)}`; });
            }
            d += `L${r2(b.x)} ${r2(b.y)}`;
        }
        return d;
    }
    const arrowHead = (a, b, s, c) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
        return `<polygon points="${r2(b.x)},${r2(b.y)} ${r2(b.x - ux * s - uy * s * .5)},${r2(b.y - uy * s + ux * s * .5)} ${r2(b.x - ux * s + uy * s * .5)},${r2(b.y - uy * s - ux * s * .5)}" fill="${c}"/>`; };
    /** le point à la distance d le long d'une ligne brisée (et le sens du morceau) */
    const along = (pts, d) => { for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.y - a.y); if (d <= L || k === pts.length - 1) { const t = L ? clamp(d / L, 0, 1) : 0; return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: Math.abs(b.y - a.y) < .01}; } d -= L; } return {...pts[0], h: true}; };
    const plen = pts => pts.reduce((s, p, k) => s + (k ? Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y) : 0), 0);

    /** le dessin complet d'un graphe : G = {nodes, edges, dir, layout?, back?, front?, warn?} → {h, svg, desc, box} */
    function drawGraph(spec, W, fs, G, kindKey) {
        const o = spec.o || {}, nodes = G.nodes, edges = G.edges;
        if (!nodes.length) return null;
        nodes.forEach(n => measure(n, fs, o));
        const dir = G.dir || 'tb', gap = clamp(n0(o.gap, 100), 30, 300) / 100;
        // une étiquette au milieu d'une flèche (états, chances) : assez de place entre deux couches pour l'écrire
        const midLab = Math.max(0, ...edges.filter(e => e.label && e.labelAt === 'mid').map(e => textW(e.label, fs * .82) + fs * 2.4));
        const gaps = {along: Math.max(fs * 3.4, dir === 'lr' ? midLab : midLab ? fs * 3.8 : 0) * gap, across: fs * (midLab && dir === 'lr' ? 3.4 : 2.2) * gap};
        const auto = G.layout ? G.layout(nodes, edges, gaps) : dir === 'mixed' ? mixedLayout(nodes, edges, gaps) : layered(nodes, edges, dir === 'lr' ? 'lr' : 'tb', gaps);
        const pos = new Map(), own = o.pos && typeof o.pos === 'object' && !Array.isArray(o.pos) ? o.pos : {};
        nodes.forEach(n => { const p = own[n.id], a = auto.pos.get(n.id) || {x: 0, y: 0}; pos.set(n.id, Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) && G.free !== false ? {x: clamp(+p[0], -2e4, 2e4), y: clamp(+p[1], -2e4, 2e4)} : {x: a.x, y: a.y}); });
        if (G.fix) G.fix(pos, nodes);
        const moved = nodes.some(n => Array.isArray(own[n.id]));
        const routes = routeEdges(nodes, pos, edges.map(e => ({...e})), moved ? (dir === 'mixed' ? 'mixed' : 'free') : dir, fs);
        // le cadre de tout le dessin
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        nodes.forEach(n => { const p = pos.get(n.id); x0 = Math.min(x0, p.x - n.w / 2); x1 = Math.max(x1, p.x + n.w / 2); y0 = Math.min(y0, p.y - n.h / 2); y1 = Math.max(y1, p.y + n.h / 2); });
        routes.forEach(e => e.pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }));
        const pad = fs * .8, ext0 = G.extent ? G.extent({x0, y0, x1, y1}, pos) : null; if (ext0) ({x0, y0, x1, y1} = ext0);
        x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
        const bw = x1 - x0, bh = y1 - y0, s = Math.min(1, W / bw), tx = (W - bw * s) / 2 - x0 * s;
        const bridges = o.bridges !== false, r = fs * .42, ew = clamp(n0(o.edgeW, 1.6), .5, 6), lineC = color(o.edgeColor, '#333a45');
        const labBg = o.bg === 'custom' ? color(o.bgColor, '#ffffff') : '#ffffff';
        let svgE = '', svgL = '', done = [];
        const taken = nodes.map(n => { const p = pos.get(n.id); return {L: p.x - n.w / 2, R: p.x + n.w / 2, T: p.y - n.h / 2, B: p.y + n.h / 2}; }), hit = (a, b) => a.L < b.R && a.R > b.L && a.T < b.B && a.B > b.T;
        /** la place d'une étiquette : près du départ (Oui / Non) ou au milieu du plus long morceau ; sinon ailleurs le long de la flèche, là où elle ne cache rien */
        const labelAt = (pl, e, lw, lh) => { const L = plen(pl), cands = [];
            if (e.labelAt !== 'mid') cands.push(Math.min(L / 2, fs * 1.6 + (pl.length > 2 && !along(pl, fs).h ? fs * 1.2 : lw / 2)));
            const segs = []; let acc = 0; for (let k = 1; k < pl.length; k++) { const l = Math.hypot(pl[k].x - pl[k - 1].x, pl[k].y - pl[k - 1].y); segs.push([acc, l]); acc += l; }
            segs.sort((a, b) => b[1] - a[1]).forEach(([a0, l]) => [.5, .3, .7, .15, .85].forEach(t => cands.push(a0 + l * t)));
            for (const d of cands) { const at = along(pl, d), r = {L: at.x - lw / 2 - 1, R: at.x + lw / 2 + 1, T: at.y - lh / 2 - 1, B: at.y + lh / 2 + 1}; if (!taken.some(t => hit(t, r))) { taken.push(r); return at; } }
            const at = along(pl, cands[0] ?? L / 2); taken.push({L: at.x - lw / 2, R: at.x + lw / 2, T: at.y - lh / 2, B: at.y + lh / 2}); return at; };
        routes.forEach((e, i) => {
            const c = color(e.color, e.crit ? '#d62828' : lineC), w = e.crit ? ew * 2 : ew, note = e.dashed;
            const d = pathWithBridges(e.pts, bridges ? done : [], bridges ? r : 0);
            const pl = e.pts, a = pl[pl.length - 2], b = pl[pl.length - 1];
            svgE += `<g data-lg-edge="${i}" data-lg-from="${esc(e.from)}" data-lg-to="${esc(e.to)}" data-lg-label="${esc(e.label || '')}">${tip(`${e.fromLabel || e.from} → ${e.toLabel || e.to}${e.label ? ' : ' + e.label : ''}`)}<path d="${d}" fill="none" stroke="${c}" stroke-width="${r2(w)}" stroke-linejoin="round"${note ? ' stroke-dasharray="5 4"' : ''}/>${note ? '' : arrowHead(a, b, fs * .62 + w, c)}`;
            if (e.label) { const lf = fs * .82, lw = textW(e.label, lf) + fs * .7, at = labelAt(pl, e, lw, lf * 1.5);
                const lc = isYes(e.label) ? '#1b7a2b' : isNo(e.label) ? '#b3261e' : INK;
                svgL += `<g data-lg-elab="${i}" style="cursor:pointer"><rect x="${r2(at.x - lw / 2)}" y="${r2(at.y - lf * .75)}" width="${r2(lw)}" height="${r2(lf * 1.5)}" fill="${labBg}" fill-opacity=".94" stroke="${c}" stroke-width=".8"/>${T(at.x, at.y + lf * .04, e.label, {size: lf, weight: 700, fill: lc})}</g>`; }
            svgE += '</g>';
            for (let k = 1; k < pl.length; k++) done.push({a: pl[k - 1], b: pl[k]});
        });
        let svgN = '';
        nodes.forEach(n => { const p = pos.get(n.id);
            svgN += `<g data-lg-node="${esc(n.id)}" data-lg-drag="${esc(n.id)}" data-lg-x="${r1(p.x)}" data-lg-y="${r1(p.y)}" data-lg-shape="${n.shape}" data-lg-text="${esc(n.label || n.id)}">${tip(n.tip || n.label || n.id)}${nodeSvg(n, p.x, p.y, fs)}</g>`; });
        const back = G.back ? G.back({x0, y0, x1, y1}, pos, fs) : '', front = G.front ? G.front({x0, y0, x1, y1}, pos, fs) : '';
        const svg = `<g data-lg-root="${esc(kindKey)}" data-lg-s="${r2(s)}" transform="translate(${r2(tx)} ${r2(-y0 * s)}) scale(${r2(s)})">${back}${svgE}${svgN}${svgL}${front}</g>`;
        return {h: Math.ceil(bh * s + 2), svg, pos, routes};
    }

    /* ═════════════════════ 🔀 Arbre de décision / logigramme ═════════════════════ */
    const nodeRows = spec => rowsOf(spec, 'nodes').map((r, i) => ({row: r, i, id: str(r.name, 80)})).filter(x => x.id);
    const uniq = list => { const seen = new Set(); return list.filter(x => (seen.has(x.id) ? false : (seen.add(x.id), true))); };
    function edgesOf(spec, ids, key = 'edges') {
        const bad = new Set(); const out = rowsOf(spec, key).map(r => ({from: str(r.from, 80), to: str(r.to, 80), label: str(r.label, 40), color: r.color})).filter(e => { if (!e.from || !e.to) return false; if (!ids.has(e.from)) bad.add(e.from); if (!ids.has(e.to)) bad.add(e.to); return ids.has(e.from) && ids.has(e.to); });
        return {edges: out, bad: [...bad]};
    }
    const badMsg = bad => (bad.length ? ' ' + i18n('Flèche vers une case inconnue : {x}.', {x: bad.slice(0, 4).join(', ')}) : '');
    function flowGraph(spec) {
        const list = uniq(nodeRows(spec)), ids = new Set(list.map(x => x.id)), o = spec.o || {};
        const nodes = list.map(({row, i, id}) => { const sort = SHAPES[row.sort] ? row.sort : 'case'; return {id, label: str(row.text, 400) || id, shape: SHAPES[sort], sort, color: color(row.color, o.oneColor ? color(o.boxColor, '#ffffff') : SORT_COLORS[sort]), img: imgOf(row.img), tip: `${id} — ${str(row.text, 400) || id}`}; });
        const {edges, bad} = edgesOf(spec, ids), shapeOf = new Map(nodes.map(n => [n.id, n.shape]));
        edges.forEach(e => { if (shapeOf.get(e.from) === 'note' || shapeOf.get(e.to) === 'note') e.dashed = true; });
        return {nodes, edges, bad};
    }
    function flowdecision(spec, W, fs) {
        const o = spec.o || {}, {nodes, edges, bad} = flowGraph(spec);
        if (!nodes.length) return empty(W, fs, 'Ajoute des étapes (une question, une case…), puis des flèches de l’une à l’autre.');
        const g = drawGraph(spec, W, fs, {nodes, edges, dir: ['lr', 'mixed'].includes(o.dir) ? o.dir : 'tb'}, 'flowdecision');
        const nq = nodes.filter(n => n.sort === 'question').length;
        return {h: g.h, svg: g.svg, legend: [], desc: i18n('Logigramme : {n} étapes dont {q} questions, {e} flèches.', {n: nodes.length, q: nq, e: edges.length}) + badMsg(bad)};
    }
    const S = (name, sort, text, extra = {}) => ({name, sort, text: i18n(text), ...extra});
    const F = (from, to, label = '') => ({from, to, label: label ? i18n(label) : ''});
    const FLOW_PRESETS = [
        {id: 'acte', icon: '🔀', label: 'Où chercher un acte ?', sample: () => ({o: {title: i18n('Où chercher un acte ?'), dir: 'tb'},
            nodes: [S('D', 'term', 'Je cherche un acte'), S('Q1', 'question', 'L’événement est avant 1792 ?'), S('C1', 'case', 'Registres paroissiaux de la commune'), S('C2', 'case', 'État civil : naissances, mariages, décès'),
                S('Q2', 'question', 'Je connais la commune ?'), S('C3', 'case', 'Trouver la commune : tables décennales, recensements, actes des proches'), S('Q3', 'question', 'Les archives sont en ligne ?'),
                S('F1', 'term', 'Consulter le site des archives départementales'), S('F2', 'term', 'Écrire à la mairie ou aller aux archives'), S('N1', 'note', 'Naissances et mariages : consultables par tous après 75 ans')],
            edges: [F('D', 'Q1'), F('Q1', 'C1', 'Oui'), F('Q1', 'C2', 'Non'), F('C1', 'Q2'), F('C2', 'Q2'), F('Q2', 'Q3', 'Oui'), F('Q2', 'C3', 'Non'), F('C3', 'Q2'), F('Q3', 'F1', 'Oui'), F('Q3', 'F2', 'Non'), F('N1', 'C2')]})},
        {id: 'filiation', icon: '👪', label: 'Quel document pour prouver une filiation ?', sample: () => ({o: {title: i18n('Quel document pour prouver une filiation ?'), dir: 'mixed'},
            nodes: [S('D', 'term', 'Prouver que Jean MAZAUD est le fils de Pierre'), S('Q1', 'question', 'J’ai son acte de naissance ?'), S('Q2', 'question', 'Les parents y sont nommés ?'),
                S('F1', 'term', 'Preuve directe : garder l’acte'), S('C1', 'case', 'Chercher son acte de mariage : les parents y sont nommés'), S('C2', 'case', 'Chercher : mariage, décès, recensements, actes de notaire'),
                S('Q3', 'question', 'Deux documents disent la même chose ?'), S('F2', 'term', 'Preuve indirecte : écrire le raisonnement'), S('F3', 'term', 'Hypothèse : continuer à chercher')],
            edges: [F('D', 'Q1'), F('Q1', 'Q2', 'Oui'), F('Q1', 'C2', 'Non'), F('Q2', 'F1', 'Oui'), F('Q2', 'C1', 'Non'), F('C1', 'Q3'), F('C2', 'Q3'), F('Q3', 'F2', 'Oui'), F('Q3', 'F3', 'Non')]})},
        {id: 'ecriture', icon: '✒️', label: 'Reconnaître une écriture ancienne', sample: () => ({o: {title: i18n('Reconnaître une écriture ancienne'), dir: 'tb'},
            nodes: [S('D', 'term', 'Un acte difficile à lire'), S('Q1', 'question', 'Écrit avant 1650 ?'), S('Q2', 'question', 'Lettres anguleuses et serrées ?'), S('Q3', 'question', 'Écrit avant 1800 ?'),
                S('F1', 'term', 'Écriture secrétaire : prendre un alphabet de référence'), S('F2', 'term', 'Écriture humaniste : proche de la nôtre'), S('F3', 'term', 'Écriture ronde ou bâtarde : attention au s long (ſ)'),
                S('F4', 'term', 'Écriture cursive du XIXe siècle : la plus facile'), S('N1', 'note', 'Comparer avec un mot connu de la même main : le nom de la commune')],
            edges: [F('D', 'Q1'), F('Q1', 'Q2', 'Oui'), F('Q1', 'Q3', 'Non'), F('Q2', 'F1', 'Oui'), F('Q2', 'F2', 'Non'), F('Q3', 'F3', 'Oui'), F('Q3', 'F4', 'Non'), F('N1', 'D')]})},
        {id: 'langue', icon: '🗣', label: 'Langue d’un acte', sample: () => ({o: {title: i18n('Langue d’un acte'), dir: 'lr'},
            nodes: [S('D', 'term', 'Lire les premiers mots de l’acte'), S('Q1', 'question', 'Des mots comme « filius », « uxor », « anno » ?'), S('Q2', 'question', 'Des mots comme « filh », « molher », « lo » ?'),
                S('Q3', 'question', 'Des mots comme « fils », « femme », « le » ?'), S('F1', 'term', 'Latin : un lexique latin des registres'), S('F2', 'term', 'Occitan : un dictionnaire de la langue'),
                S('F3', 'term', 'Français : attention à l’orthographe ancienne'), S('F4', 'term', 'Autre langue (breton, basque, allemand…) : demander de l’aide')],
            edges: [F('D', 'Q1'), F('Q1', 'F1', 'Oui'), F('Q1', 'Q2', 'Non'), F('Q2', 'F2', 'Oui'), F('Q2', 'Q3', 'Non'), F('Q3', 'F3', 'Oui'), F('Q3', 'F4', 'Non')]})},
    ];

    /* ═════════════════════ 🔑 Clé de détermination ═════════════════════ */
    function keyGraph(spec) {
        const qs = rowsOf(spec, 'rows').map(r => ({n: str(r.num, 12), q: str(r.question, 300), a: [[str(r.choice1, 80), str(r.to1, 120)], [str(r.choice2, 80), str(r.to2, 120)]]})).filter(x => x.n && x.q);
        const ids = new Set(qs.map(x => x.n)), nodes = [], edges = [], ans = new Map(), o = spec.o || {}, seen = new Set();
        qs.forEach(x => { if (seen.has(x.n)) return; seen.add(x.n); nodes.push({id: 'q' + x.n, label: `${x.n}. ${x.q}`, shape: 'rect', color: color(o.qColor, '#ffe08a'), bold: true, tip: x.q}); });
        qs.forEach(x => x.a.forEach(([c, to], k) => { if (!to) return; const toQ = ids.has(to.replace(/^[→>\s]+/, '')) ? 'q' + to.replace(/^[→>\s]+/, '') : null;
            if (!toQ && !ans.has(to)) { ans.set(to, 'a' + ans.size); nodes.push({id: 'a' + (ans.size - 1), label: to, shape: 'pill', color: color(o.aColor, '#bfe8b5'), tip: to}); }
            edges.push({from: 'q' + x.n, to: toQ || ans.get(to), label: c || (k ? i18n('Non') : i18n('Oui')), labelAt: 'mid'}); }));
        return {nodes: uniq(nodes), edges, qs};
    }
    function dichokey(spec, W, fs) {
        const o = spec.o || {}, {nodes, edges, qs} = keyGraph(spec);
        if (!qs.length) return empty(W, fs, 'Ajoute des questions : un numéro, la question, deux choix et où va chacun (un numéro ou une réponse).');
        const nA = nodes.filter(n => n.shape === 'pill').length, desc = i18n('Clé de détermination : {q} questions, {a} réponses.', {q: qs.length, a: nA});
        if (o.view === 'list') { // la clé « classique » : 1a … → 2 ; 1b … → réponse
            const f = fs, lh = f * 1.6; let y = f, svg = '';
            qs.forEach(x => { svg += T(0, y, `${x.n}. ${cut(x.q, W - f, f)}`, {size: f, anchor: 'start', weight: 700}); y += lh;
                x.a.forEach(([c, to], k) => { if (!c && !to) return; const lead = `${x.n}${k ? 'b' : 'a'}  ${c || (k ? i18n('Non') : i18n('Oui'))}`, end = to ? (qs.some(q => q.n === to) ? `→ ${to}` : `▸ ${to}`) : '';
                    const lw = textW(lead, f * .92), ew = textW(end, f * .92); svg += T(f * 1.2, y, cut(lead, W - ew - f * 3, f * .92), {size: f * .92, anchor: 'start'});
                    svg += `<line x1="${r2(Math.min(W - ew - f * .6, f * 1.4 + lw + f * .4))}" x2="${r2(W - ew - f * .6)}" y1="${r2(y + f * .25)}" y2="${r2(y + f * .25)}" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="1 4"/>`;
                    svg += T(W - 2, y, end, {size: f * .92, anchor: 'end', weight: qs.some(q => q.n === to) ? 400 : 700, fill: qs.some(q => q.n === to) ? INK : '#1b7a2b'}); y += lh; });
                y += f * .4; });
            return {h: Math.ceil(y), svg, legend: [], desc};
        }
        const g = drawGraph(spec, W, fs, {nodes, edges, dir: o.dir === 'tb' ? 'tb' : 'lr'}, 'dichokey');
        return {h: g.h, svg: g.svg, legend: [], desc};
    }

    /* ═════════════════════ 🏊 Logigramme à couloirs ═════════════════════ */
    function laneGraph(spec) {
        const o = spec.o || {}, lanes = rowsOf(spec, 'lanes').map((r, i) => ({name: str(r.name, 60), color: pick(spec, i, r.color)})).filter(l => l.name);
        const list = uniq(nodeRows(spec)), ids = new Set(list.map(x => x.id));
        list.forEach(({row}) => { const ln = str(row.lane, 60); if (ln && !lanes.some(l => l.name === ln)) lanes.push({name: ln, color: pick(spec, lanes.length)}); });
        if (!lanes.length) lanes.push({name: i18n('Couloir', {ctx: 'lane'}), color: pick(spec, 0)});
        const nodes = list.map(({row, id}) => { const sort = SHAPES[row.sort] ? row.sort : 'case', li = Math.max(0, lanes.findIndex(l => l.name === str(row.lane, 60)));
            return {id, lane: li, label: str(row.text, 300) || id, shape: SHAPES[sort], sort, color: color(row.color, sort === 'case' ? mix(lanes[li].color, '#ffffff', .72) : SORT_COLORS[sort]), img: imgOf(row.img), tip: `${lanes[li].name} — ${str(row.text, 300) || id}`}; });
        const {edges, bad} = edgesOf(spec, ids);
        return {nodes, edges, bad, lanes, vertical: o.lanesDir === 'v'};
    }
    function swimlane(spec, W, fs) {
        const {nodes, edges, bad, lanes, vertical} = laneGraph(spec);
        if (!nodes.length) return empty(W, fs, 'Ajoute des couloirs (qui fait quoi), puis des étapes dans chaque couloir et des flèches.');
        const head = fs * 7.5; let band = [];
        const layout = (ns, es, gaps) => { // le temps le long des couloirs ; une case par colonne et par couloir
            const L = layered(ns, es, vertical ? 'tb' : 'lr', gaps), rank = L.rank, used = new Set(), col = new Map();
            [...ns].sort((a, b) => rank.get(a.id) - rank.get(b.id)).forEach(n => { let c = rank.get(n.id); while (used.has(c + ':' + n.lane)) c++; used.add(c + ':' + n.lane); col.set(n.id, c); });
            const nC = Math.max(0, ...col.values()) + 1, cw = Array(nC).fill(0); ns.forEach(n => { const c = col.get(n.id); cw[c] = Math.max(cw[c], vertical ? n.h : n.w); });
            const cAt = []; let a = head; cw.forEach((w, c) => { cAt[c] = a + w / 2; a += w + gaps.along * .8; });
            const lw = lanes.map((_, i) => Math.max(fs * 5, ...ns.filter(n => n.lane === i).map(n => (vertical ? n.w : n.h))) + fs * 2.6);
            band = []; let b = 0; lw.forEach((w, i) => { band[i] = [b, b + w]; b += w; });
            const pos = new Map(); ns.forEach(n => { const m = (band[n.lane][0] + band[n.lane][1]) / 2; pos.set(n.id, vertical ? {x: m, y: cAt[col.get(n.id)]} : {x: cAt[col.get(n.id)], y: m}); });
            return {pos};
        };
        const back = box => lanes.map((l, i) => { const [a, b] = band[i] || [0, 0], c = l.color;
            if (vertical) return `<g data-lg-lane="${i}"><rect x="${r2(a)}" y="${r2(box.y0)}" width="${r2(b - a)}" height="${r2(box.y1 - box.y0)}" fill="${mix(c, '#ffffff', .9)}" stroke="${INK}" stroke-width="1"/><rect x="${r2(a)}" y="${r2(box.y0)}" width="${r2(b - a)}" height="${r2(fs * 2.2)}" fill="${c}" stroke="${INK}" stroke-width="1"/>${T((a + b) / 2, box.y0 + fs * 1.1, cut(l.name, b - a - fs * .4, fs), {size: fs, weight: 700, fill: contrast(c)})}</g>`;
            return `<g data-lg-lane="${i}"><rect x="${r2(box.x0)}" y="${r2(a)}" width="${r2(box.x1 - box.x0)}" height="${r2(b - a)}" fill="${mix(c, '#ffffff', .9)}" stroke="${INK}" stroke-width="1"/><rect x="${r2(box.x0)}" y="${r2(a)}" width="${r2(fs * 2.2)}" height="${r2(b - a)}" fill="${c}" stroke="${INK}" stroke-width="1"/>${T(box.x0 + fs * 1.1, (a + b) / 2, cut(l.name, b - a - fs * .4, fs), {size: fs, weight: 700, fill: contrast(c), rotate: -90})}</g>`; }).join('');
        // une case glissée garde son couloir : seul le sens du temps est libre
        const fix = (pos, ns) => ns.forEach(n => { const p = pos.get(n.id), m = band[n.lane] ? (band[n.lane][0] + band[n.lane][1]) / 2 : 0; if (vertical) p.x = m; else p.y = m; });
        const extent = box => { const end = band.length ? band[band.length - 1][1] : 0; return vertical ? {x0: Math.min(box.x0, 0), x1: Math.max(box.x1, end), y0: Math.min(box.y0, head - fs * 3.2), y1: box.y1} : {x0: Math.min(box.x0, head - fs * 5.2), x1: box.x1, y0: Math.min(box.y0, 0), y1: Math.max(box.y1, end)}; };
        const g = drawGraph(spec, W, fs, {nodes, edges, dir: vertical ? 'tb' : 'lr', layout, back, fix, extent}, 'swimlane');
        return {h: g.h, svg: g.svg, legend: [], desc: i18n('Logigramme à couloirs : {l} couloirs, {n} étapes, {e} flèches.', {l: lanes.length, n: nodes.length, e: edges.length}) + badMsg(bad)};
    }

    /* ═════════════════════ 🚦 Diagramme d'états ═════════════════════ */
    function statechart(spec, W, fs) {
        const o = spec.o || {}, list = uniq(nodeRows(spec)), ids = new Set(list.map(x => x.id));
        if (!list.length) return empty(W, fs, 'Ajoute des états (début, états, fin), puis les passages de l’un à l’autre.');
        const nodes = list.map(({row, i, id}) => { const sort = ['start', 'end'].includes(row.sort) ? row.sort : 'state';
            return {id, label: sort === 'state' ? str(row.text, 300) || id : '', shape: sort === 'start' ? 'dot' : sort === 'end' ? 'final' : 'round', color: pick(spec, i, row.color), tip: str(row.text, 300) || id}; });
        nodes.forEach(n => { if (n.shape === 'round') n.color = mix(n.color, '#ffffff', o.pale === false ? 0 : .55); });
        const {edges, bad} = edgesOf(spec, ids); edges.forEach(e => { e.labelAt = 'mid'; });
        const g = drawGraph(spec, W, fs, {nodes, edges, dir: o.dir === 'tb' ? 'tb' : 'lr'}, 'statechart');
        return {h: g.h, svg: g.svg, legend: [], desc: i18n('Diagramme d’états : {n} états, {e} passages.', {n: nodes.filter(n => n.shape === 'round').length, e: edges.length}) + badMsg(bad)};
    }

    /* ═════════════════════ 🎲 Arbre de possibilités en % ═════════════════════ */
    /** chances de chaque nœud : {id → {p, cum, kids, sum}} ; les chances se multiplient en descendant */
    function probs(rows, rootName) {
        const list = rows.map(r => ({id: str(r.name, 80), parent: str(r.from, 80), p: num(r.prob)})).filter(x => x.id && x.id !== rootName);
        const by = new Map([[rootName, {id: rootName, parent: '', p: 100, cum: 100, kids: [], sum: 0}]]);
        list.forEach(x => { if (!by.has(x.id)) by.set(x.id, {...x, kids: [], sum: 0}); });
        by.forEach(n => { if (n.id === rootName) return; const par = by.get(n.parent) && n.parent !== n.id ? n.parent : rootName; n.parent = par; by.get(par).kids.push(n.id); });
        const visit = (id, cum, depth) => { const n = by.get(id); n.cum = cum; n.depth = depth; if (depth > 60) return; n.sum = n.kids.reduce((a, k) => a + (Number.isFinite(by.get(k).p) ? by.get(k).p : 0), 0);
            n.kids.forEach(k => { const c = by.get(k); visit(k, cum * (Number.isFinite(c.p) ? c.p : 0) / 100, depth + 1); }); };
        visit(rootName, 100, 0);
        by.forEach(n => { if (n.cum === undefined) n.cum = 0; }); // dans un cercle : non atteint
        return by;
    }
    function probtree(spec, W, fs) {
        const o = spec.o || {}, root = str(o.root, 80) || i18n('Départ', {ctx: 'start'}), rows = rowsOf(spec, 'rows');
        if (!rows.some(r => str(r.name))) return empty(W, fs, 'Ajoute des branches : d’où elle part, son nom et sa chance en %.');
        const P = probs(rows, root), d = clamp(Math.round(n0(o.decimals, 1)), 0, 2), show = o.cum || 'leaves', colorOf = new Map(), nodes = [], edges = [];
        let li = 0; const warn = [];
        P.forEach(n => { if (n.kids.length && Math.abs(n.sum - 100) > .05) warn.push(n.id); });
        P.forEach(n => { const leaf = !n.kids.length && n.id !== root, row = rows.find(r => str(r.name, 80) === n.id);
            const c = n.id === root ? color(o.rootColor, '#ffe08a') : leaf ? pick(spec, li++, row?.color) : color(row?.color, '#e8eef8'); colorOf.set(n.id, c);
            const cumTxt = (show === 'all' && n.id !== root) || (show === 'leaves' && leaf) ? `= ${fmt(n.cum, d)} %` : '';
            const w = warn.includes(n.id) ? ' ⚠' : '';
            nodes.push({id: n.id, label: n.id + w + (cumTxt ? '\n' + cumTxt : ''), shape: leaf ? 'rect' : n.id === root ? 'pill' : 'rect', color: leaf ? mix(c, '#ffffff', .35) : c, bold: leaf, tip: `${n.id} : ${fmt(n.cum, d)} %${w ? ' — ' + i18n('les branches ne font pas 100 % ({s} %)', {s: fmt(n.sum, d)}) : ''}`});
            if (n.id !== root) edges.push({from: n.parent, to: n.id, label: Number.isFinite(n.p) ? `${fmt(n.p, d)} %` : '?', labelAt: 'mid'}); });
        const g = drawGraph(spec, W, fs, {nodes, edges, dir: o.dir === 'tb' ? 'tb' : 'lr'}, 'probtree');
        const leaves = [...P.values()].filter(n => !n.kids.length && n.id !== root), tot = leaves.reduce((a, n) => a + n.cum, 0);
        let svg = g.svg, h = g.h;
        if (warn.length) { svg += T(W / 2, h + fs * .9, i18n('⚠ Les branches de « {x} » ne font pas 100 %.', {x: warn.slice(0, 3).join(', ')}), {size: fs * .85, fill: '#b3261e'}); h += fs * 1.8; }
        return {h: Math.ceil(h), svg, legend: [], desc: i18n('Arbre de possibilités : {n} issues, total {t} %.', {n: leaves.length, t: fmt(tot, d)})};
    }

    /* ═════════════════════ ⏱ Chemin critique ═════════════════════ */
    /** CPM : début / fin au plus tôt, au plus tard, marge ; critique = marge nulle. Un cycle : les tâches en cause sont signalées. */
    function cpm(rows) {
        const list = []; const seen = new Set();
        rows.forEach(r => { const id = str(r.name, 80); if (!id || seen.has(id)) return; seen.add(id); list.push({id, dur: Math.max(0, n0(r.duration)), after: String(r.after ?? '').split(/\s*(?:[,;+]|\bet\b|\band\b)\s*/i).map(s => str(s, 80)).filter(Boolean), color: r.color}); });
        const by = new Map(list.map(t => [t.id, t])), unknown = new Set();
        list.forEach(t => { t.pre = t.after.filter(a => { if (!by.has(a) || a === t.id) { if (a !== t.id) unknown.add(a); return false; } return true; }); t.succ = []; });
        list.forEach(t => t.pre.forEach(p => by.get(p).succ.push(t.id)));
        const indeg = new Map(list.map(t => [t.id, t.pre.length])), q = list.filter(t => !t.pre.length).map(t => t.id), topo = [];
        while (q.length) { const u = q.shift(); topo.push(u); by.get(u).succ.forEach(v => { indeg.set(v, indeg.get(v) - 1); if (!indeg.get(v)) q.push(v); }); }
        const cyc = list.filter(t => !topo.includes(t.id)).map(t => t.id);
        topo.forEach(id => { const t = by.get(id); t.es = Math.max(0, ...t.pre.filter(p => topo.includes(p)).map(p => by.get(p).ef)); t.ef = t.es + t.dur; });
        const total = Math.max(0, ...topo.map(id => by.get(id).ef));
        [...topo].reverse().forEach(id => { const t = by.get(id), s = t.succ.filter(v => topo.includes(v)); t.lf = s.length ? Math.min(...s.map(v => by.get(v).ls)) : total; t.ls = t.lf - t.dur; t.slack = Math.round((t.ls - t.es) * 1000) / 1000; t.crit = Math.abs(t.slack) < 1e-9; });
        cyc.forEach(id => Object.assign(by.get(id), {es: 0, ef: 0, ls: 0, lf: 0, slack: 0, crit: false, cyc: true}));
        return {tasks: list, total, unknown: [...unknown], cyc, critical: topo.filter(id => by.get(id).crit)};
    }
    function critpath(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec, 'rows');
        const P = cpm(rows); if (!P.tasks.length) return empty(W, fs, 'Ajoute des tâches : un nom, une durée et après quelles tâches elle peut commencer.');
        const unit = str(o.unitFree, 20) || i18n(o.unit === 'weeks' ? 'semaines' : o.unit === 'months' ? 'mois' : 'jours'), critC = color(o.critColor, '#d62828');
        const warn = (P.unknown.length ? ' ' + i18n('Tâche inconnue : {x}.', {x: P.unknown.slice(0, 4).join(', ')}) : '') + (P.cyc.length ? ' ' + i18n('Boucle entre : {x}.', {x: P.cyc.slice(0, 4).join(', ')}) : '');
        const desc = i18n('Chemin critique : {n} tâches, durée totale {t} {u} ; critiques : {c}.', {n: P.tasks.length, t: fmt(P.total, 1), u: unit, c: P.critical.join(' → ')}) + warn;
        if (o.view === 'bars') { // les barres (Gantt) : critiques en rouge, la marge en pointillés
            const f = fs, row = f * 2.2, labW = Math.min(W * .34, Math.max(...P.tasks.map(t => textW(t.id, f))) + f), plotW = Math.max(60, W - labW - f), X = v => labW + v / Math.max(1e-9, P.total) * plotW;
            let svg = ''; const tk = R.ticks(0, P.total || 1, 6);
            tk.ticks.forEach(v => { if (v > P.total + 1e-9) return; svg += `<line x1="${r2(X(v))}" x2="${r2(X(v))}" y1="0" y2="${r2(P.tasks.length * row)}" stroke="currentColor" stroke-opacity=".12"/>` + T(X(v), P.tasks.length * row + f * .9, fmt(v, 1), {size: f * .78, op: .8}); });
            P.tasks.forEach((t, i) => { const y = i * row, c = t.crit ? critC : pick(spec, i, t.color);
                svg += `<g data-lg-task="${esc(t.id)}" data-es="${r2(t.es)}" data-ef="${r2(t.ef)}" data-slack="${r2(t.slack)}">${tip(`${t.id} : ${fmt(t.es, 1)} → ${fmt(t.ef, 1)} ${unit}, ${i18n('marge')} ${fmt(t.slack, 1)}`)}` + T(labW - f * .4, y + row / 2, cut(t.id, labW - f * .6, f), {size: f, anchor: 'end', weight: t.crit ? 700 : 400})
                    + `<rect x="${r2(X(t.es))}" y="${r2(y + row * .2)}" width="${r2(Math.max(1, X(t.ef) - X(t.es)))}" height="${r2(row * .6)}" fill="${c}" stroke="${INK}" stroke-width="1"/>`
                    + (t.slack > 0 ? `<rect x="${r2(X(t.ef))}" y="${r2(y + row * .35)}" width="${r2(X(t.lf) - X(t.ef))}" height="${r2(row * .3)}" fill="none" stroke="${c}" stroke-dasharray="3 3"/>` : '') + '</g>'; });
            svg += T(W - 2, P.tasks.length * row + f * 2.1, `${i18n('Durée totale')} : ${fmt(P.total, 1)} ${unit}`, {size: f * .85, anchor: 'end', weight: 700, fill: critC});
            return {h: Math.ceil(P.tasks.length * row + f * 2.8), svg, legend: [{label: i18n('Tâche critique (sans marge)'), color: critC}], desc};
        }
        const nodes = P.tasks.map((t, i) => ({id: t.id, label: t.id, shape: 'task', crit: t.crit, color: t.crit ? mix(critC, '#ffffff', .78) : mix(pick(spec, i, t.color), '#ffffff', .7), stroke: t.crit ? critC : INK,
            cells: [fmt(t.es, 1), `${fmt(t.dur, 1)}`, fmt(t.ef, 1), fmt(t.ls, 1), `${i18n('marge')} ${fmt(t.slack, 1)}`, fmt(t.lf, 1)], tip: `${t.id} : ${fmt(t.dur, 1)} ${unit} — ${i18n('marge')} ${fmt(t.slack, 1)}`}));
        const byId = new Map(P.tasks.map(t => [t.id, t])), edges = [];
        P.tasks.forEach(t => t.pre.forEach(p => edges.push({from: p, to: t.id, crit: byId.get(p).crit && t.crit && Math.abs(byId.get(p).ef - t.es) < 1e-9})));
        const g = drawGraph({...spec, o: {...o, edgeColor: o.edgeColor}}, W, fs, {nodes, edges, dir: o.dir === 'tb' ? 'tb' : 'lr'}, 'critpath');
        const foot = T(W / 2, g.h + fs * .9, `${i18n('Durée totale')} : ${fmt(P.total, 1)} ${unit} · ${i18n('en haut : début au plus tôt, durée, fin au plus tôt ; en bas : au plus tard')}`, {size: fs * .8, fill: INK});
        return {h: Math.ceil(g.h + fs * 1.8), svg: g.svg + foot, legend: [{label: i18n('Tâche critique (sans marge)'), color: critC}], desc};
    }

    /* ═════════════════════ 📌 Mur d'enquête ═════════════════════ */
    const WALL_COLORS = {photo: '#ffffff', note: '#fff1a8', document: '#f4efe3', lieu: '#d8ecff', personne: '#ffd9cf'};
    function wallLayout(cards, fs) { // en grille, en partant du centre (ranger tout seul)
        const n = cards.length, cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.6))), cw = fs * 15, rh = fs * 13, pos = new Map();
        cards.forEach((c, i) => { const r = Math.floor(i / cols), k = i % cols; pos.set(c.id, {x: k * cw + (r % 2 ? cw * .35 : 0), y: r * rh}); });
        return pos;
    }
    function wall(spec, W, fs) {
        const o = spec.o || {}, list = uniq(nodeRows(spec, 'nodes'));
        if (!list.length) return empty(W, fs, 'Ajoute des cartes (photo, note, document, lieu, personne), puis des fils entre elles.');
        const cards = list.map(({row, id}) => { const sort = WALL_COLORS[row.sort] ? row.sort : 'note', im = imgOf(row.img), text = str(row.text, 300) || id;
            const lines = wrap(text, fs * 10.5, fs * .9), w = fs * 12, h = (im ? fs * 6 : 0) + lines.length * fs * .9 * LH + fs * 2.2; return {id, sort, im, lines, text, w, h, color: color(row.color, WALL_COLORS[sort])}; });
        const auto = wallLayout(cards, fs), own = o.pos && typeof o.pos === 'object' ? o.pos : {}, pos = new Map();
        cards.forEach(c => { const p = own[c.id]; pos.set(c.id, Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) ? {x: clamp(+p[0], -2e4, 2e4), y: clamp(+p[1], -2e4, 2e4)} : auto.get(c.id)); });
        const ids = new Set(cards.map(c => c.id)), {edges, bad} = edgesOf(spec, ids);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        cards.forEach(c => { const p = pos.get(c.id); x0 = Math.min(x0, p.x - c.w / 2); x1 = Math.max(x1, p.x + c.w / 2); y0 = Math.min(y0, p.y - c.h / 2); y1 = Math.max(y1, p.y + c.h / 2); });
        const pad = fs * 2; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
        const bw = x1 - x0, bh = y1 - y0, s = Math.min(1, W / bw), cork = color(o.board, '#b98a55'), red = color(o.string, '#d0182b');
        const pinOf = c => { const p = pos.get(c.id); return {x: p.x, y: p.y - c.h / 2 + fs * .7}; };
        let svg = `<rect x="${r2(x0)}" y="${r2(y0)}" width="${r2(bw)}" height="${r2(bh)}" fill="${cork}" stroke="${INK}" stroke-width="2"/>`;
        let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; // le liège : des points semés (toujours les mêmes)
        for (let i = 0; i < Math.min(400, Math.round(bw * bh / (fs * fs * 6))); i++) svg += `<circle cx="${r2(x0 + rnd() * bw)}" cy="${r2(y0 + rnd() * bh)}" r="${r2(fs * (.1 + rnd() * .14))}" fill="#000000" fill-opacity=".12"/>`;
        cards.forEach(c => { const p = pos.get(c.id), rot = ((hashN(c.id) % 9) - 4) * .8, L = p.x - c.w / 2, Tp = p.y - c.h / 2;
            svg += `<g data-lg-node="${esc(c.id)}" data-lg-drag="${esc(c.id)}" data-lg-x="${r1(p.x)}" data-lg-y="${r1(p.y)}" data-lg-text="${esc(c.text)}">${tip(c.text)}<g transform="rotate(${r1(rot)} ${r2(p.x)} ${r2(p.y)})">`
                + `<rect x="${r2(L + fs * .3)}" y="${r2(Tp + fs * .35)}" width="${r2(c.w)}" height="${r2(c.h)}" fill="#000000" fill-opacity=".25"/><rect x="${r2(L)}" y="${r2(Tp)}" width="${r2(c.w)}" height="${r2(c.h)}" fill="${c.color}" stroke="${INK}" stroke-width="1"/>`;
            let y = Tp + fs * 1.5;
            if (c.im) { svg += `<rect x="${r2(L + fs * .6)}" y="${r2(y - fs * .2)}" width="${r2(c.w - fs * 1.2)}" height="${r2(fs * 5.4)}" fill="#e9e4da"/>` + imgSvg(c.im, p.x, y + fs * 2.5, fs * 5); y += fs * 6; }
            c.lines.forEach((l, i) => { svg += T(p.x, y + i * fs * .9 * LH, l, {size: fs * .9, fill: contrast(c.color), weight: i === 0 && !c.im ? 700 : 400}); });
            svg += `</g></g>`; });
        edges.forEach((e, i) => { const a = pinOf(cards.find(c => c.id === e.from)), b = pinOf(cards.find(c => c.id === e.to)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.min(fs * 3, Math.hypot(b.x - a.x, b.y - a.y) * .12), c = color(e.color, red);
            svg += `<g data-lg-edge="${i}" data-lg-from="${esc(e.from)}" data-lg-to="${esc(e.to)}" data-lg-label="${esc(e.label)}">${tip(`${e.from} — ${e.to}${e.label ? ' : ' + e.label : ''}`)}<path d="M${r2(a.x)} ${r2(a.y)}Q${r2(mx)} ${r2(my + fs)} ${r2(b.x)} ${r2(b.y)}" fill="none" stroke="${c}" stroke-width="${r2(fs * .2)}" stroke-linecap="round"/>`;
            if (e.label) { const lw = textW(e.label, fs * .8) + fs * .8, ly = (a.y + b.y) / 2 + (my + fs - (a.y + b.y) / 2) / 2; svg += `<rect x="${r2(mx - lw / 2)}" y="${r2(ly - fs * .65)}" width="${r2(lw)}" height="${r2(fs * 1.3)}" fill="#ffffff" stroke="${INK}" stroke-width=".8" transform="rotate(-3 ${r2(mx)} ${r2(ly)})"/>` + T(mx, ly, e.label, {size: fs * .8, rotate: -3}); }
            svg += '</g>'; });
        cards.forEach(c => { const p = pinOf(c); svg += `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${r2(fs * .45)}" fill="${color(o.pin, '#e53935')}" stroke="${INK}" stroke-width=".8"/><circle cx="${r2(p.x - fs * .13)}" cy="${r2(p.y - fs * .13)}" r="${r2(fs * .13)}" fill="#ffffff" fill-opacity=".7"/>`; });
        return {h: Math.ceil(bh * s + 2), svg: `<g data-lg-root="wall" data-lg-s="${r2(s)}" transform="translate(${r2((W - bw * s) / 2 - x0 * s)} ${r2(-y0 * s)}) scale(${r2(s)})">${svg}</g>`, legend: [],
            desc: i18n('Mur d’enquête : {n} cartes, {e} fils.', {n: cards.length, e: edges.length}) + badMsg(bad)};
    }

    /* ═════════════════════ ⊞ Tableau 2 × 2 ═════════════════════ */
    function matrix2x2(spec, W, fs) {
        const o = spec.o || {}, items = rowsOf(spec, 'rows').map((r, i) => ({i, name: str(r.name, 80), x: clamp(n0(r.x, 50), 0, 100), y: clamp(n0(r.y, 50), 0, 100), c: pick(spec, i, r.color)})).filter(x => x.name);
        const side = Math.max(fs * 10, Math.min(W - fs * 3, clamp(n0(o.height, 0), 0, 1600) || Math.min(W * .9, fs * 46))), L = (W - side) / 2 + fs * 1.4, Tp = fs * .6, S0 = side - fs * 1.4;
        const X = v => L + v / 100 * S0, Y = v => Tp + (1 - v / 100) * S0;
        const qc = [color(o.q1Color, '#d9f2d0'), color(o.q2Color, '#fff1b8'), color(o.q3Color, '#ffe0d6'), color(o.q4Color, '#e6e9ef')];
        const qn = [str(o.q1, 60) || i18n('À faire d’abord'), str(o.q2, 60) || i18n('À prévoir'), str(o.q3, 60) || i18n('Si le temps le permet'), str(o.q4, 60) || i18n('Plus tard')];
        let svg = `<g data-lg-root="matrix2x2" data-lg-s="1" data-lg-mx="${r2(L)}" data-lg-my="${r2(Tp)}" data-lg-ms="${r2(S0)}">`;
        // en haut à droite : fort sur les deux axes
        [[50, 50, 0], [0, 50, 1], [50, 0, 2], [0, 0, 3]].forEach(([qx, qy, k]) => { const x = X(qx), y = Y(qy + 50);
            svg += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(S0 / 2)}" height="${r2(S0 / 2)}" fill="${qc[k]}" stroke="${INK}" stroke-width="1.5"/>` + T(x + S0 / 4, y + fs * 1.1, cut(qn[k], S0 / 2 - fs, fs * .95), {size: fs * .95, weight: 700, op: .75}); });
        svg += `<rect x="${r2(L)}" y="${r2(Tp)}" width="${r2(S0)}" height="${r2(S0)}" fill="none" stroke="${INK}" stroke-width="2"/>`;
        svg += T(L + S0 / 2, Tp + S0 + fs * 1.1, `${str(o.xLabel, 60) || i18n('Facile à faire')} →`, {size: fs, weight: 700}) + T(L - fs * .8, Tp + S0 / 2, `${str(o.yLabel, 60) || i18n('Intéressant')} →`, {size: fs, weight: 700, rotate: -90});
        items.forEach(it => { const x = X(it.x), y = Y(it.y), r = fs * .55, right = it.x < 70;
            svg += `<g data-lg-node="${esc(it.name)}" data-lg-drag="${it.i}" data-lg-x="${r1(x)}" data-lg-y="${r1(y)}" data-lg-text="${esc(it.name)}">${tip(`${it.name} (${fmt(it.x, 0)} ; ${fmt(it.y, 0)})`)}<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${it.c}" stroke="${INK}" stroke-width="1.2"/>`
                + T(right ? x + r + fs * .3 : x - r - fs * .3, y, cut(it.name, S0 * .45, fs * .85), {size: fs * .85, anchor: right ? 'start' : 'end', weight: 600, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"'}) + '</g>'; });
        svg += '</g>';
        const counts = [0, 0, 0, 0]; items.forEach(it => { counts[it.x >= 50 ? (it.y >= 50 ? 0 : 2) : (it.y >= 50 ? 1 : 3)]++; });
        return {h: Math.ceil(Tp + S0 + fs * 2.2), svg, legend: [], desc: i18n('Tableau 2 × 2 : {n} éléments ; « {q} » : {k}.', {n: items.length, q: qn[0], k: counts[0]})};
    }

    /* ═════════════════════ 🚇 Plan de métro ═════════════════════ */
    /** les lignes et leurs arrêts → places : colonnes (ordre des arrêts, plus long chemin), une voie par ligne, correspondances au milieu */
    function metroLayout(lines) {
        const st = new Map(), succ = new Map(), addS = n => { if (!st.has(n)) { st.set(n, {name: n, lines: []}); succ.set(n, new Set()); } };
        lines.forEach((l, li) => { l.stops.forEach((s, k) => { addS(s.name); const x = st.get(s.name); if (!x.lines.includes(li)) x.lines.push(li); if (k) succ.get(l.stops[k - 1].name).add(s.name); }); });
        const names = [...st.keys()], col = new Map(names.map(n => [n, 0])), state = new Map();
        const order = []; const visit = n => { if (state.get(n) === 2) return; if (state.get(n) === 1) return; state.set(n, 1); succ.get(n).forEach(m => { if (state.get(m) !== 1) visit(m); }); state.set(n, 2); order.push(n); };
        names.forEach(visit); order.reverse();
        const rankIdx = new Map(order.map((n, i) => [n, i]));
        order.forEach(n => succ.get(n).forEach(m => { if (rankIdx.get(m) > rankIdx.get(n)) col.set(m, Math.max(col.get(m), col.get(n) + 1)); }));
        const track = li => li;
        names.forEach(n => { const x = st.get(n); x.col = col.get(n); x.track = x.lines.reduce((a, li) => a + track(li), 0) / x.lines.length; });
        // une ligne qui saute des colonnes ne doit pas passer sur un arrêt qui n'est pas le sien : l'arrêt s'écarte
        for (let it = 0; it < 3; it++) lines.forEach((l, li) => l.stops.forEach((s, k) => { if (!k) return; const a = st.get(l.stops[k - 1].name), b = st.get(s.name), c0 = Math.min(col.get(a.name), col.get(b.name)), c1 = Math.max(col.get(a.name), col.get(b.name)); if (c1 - c0 < 2) return;
            st.forEach(x => { const c = col.get(x.name); if (c <= c0 || c >= c1 || x.lines.includes(li)) return; const y = (a.track + b.track) / 2; if (Math.abs(x.track - y) < .6) x.track = y + (x.track >= y ? .6 : -.6); }); }));
        // deux arrêts au même endroit (même colonne, même voie) : le second plus loin
        const taken = new Map(); [...names].sort((a, b) => col.get(a) - col.get(b)).forEach(n => { const x = st.get(n); let k = x.col + ':' + x.track; while (taken.has(k)) { x.col++; k = x.col + ':' + x.track; } taken.set(k, n); });
        return st;
    }
    function metroLines(spec) {
        const lines = rowsOf(spec, 'lines').map((r, i) => ({name: str(r.name, 60), color: pick(spec, i, r.color), stops: []})).filter(l => l.name);
        rowsOf(spec, 'rows', 2000).forEach(r => { const ln = str(r.line, 60), s = str(r.stop, 80); if (!ln || !s) return; let l = lines.find(x => x.name === ln); if (!l) { l = {name: ln, color: pick(spec, lines.length), stops: []}; lines.push(l); }
            if (l.stops[l.stops.length - 1]?.name === s) return; l.stops.push({name: s, date: str(r.date, 30), note: str(r.note, 120)}); });
        return lines.filter(l => l.stops.length);
    }
    /** 🎬 l'horloge du plan : {from, to, keys: [par ligne, un instant par arrêt], word(instant)} si chaque ligne a au moins deux arrêts datés, tous en heures ou tous en années ; sinon null */
    function metroClock(spec) {
        const L = metroLines(spec).filter(l => l.stops.length > 1), all = metroLines(spec); if (!L.length) return null;
        const hour = v => { const m = String(v || '').trim().match(/^(\d{1,2})\s*(?:h|:)\s*(\d{2})?$/i); return m && +m[1] < 48 && +(m[2] || 0) < 60 ? +m[1] * 60 + +(m[2] || 0) : null; }, year = v => { const m = String(v || '').match(/(?<!\d)\d{4}(?!\d)/); return m ? +m[0] : null; };
        for (const [read, word] of [[hour, m => `${Math.floor(m / 60) % 24} h ${String(Math.floor(m % 60)).padStart(2, '0')}`], [year, y => String(Math.floor(y + 1e-6))]]) {
            const raw = all.map(l => l.stops.map(s => read(s.date))); if (!all.every((l, i) => l.stops.length < 2 || raw[i].filter(v => v !== null).length > 1)) continue;
            // un arrêt sans date, ou plus tôt que le précédent : placé entre ses voisins ; avant le premier et après le dernier : leur date
            const keys = raw.map(r => { let last = -Infinity; const k = r.map(v => (v !== null && v >= last ? (last = v) : null)), out = k.slice(); k.forEach((v, i) => { if (v !== null) return; let a = i - 1, b = i + 1; while (a >= 0 && k[a] === null) a--; while (b < k.length && k[b] === null) b++; out[i] = a < 0 ? (k[b] ?? 0) : b >= k.length ? k[a] : k[a] + (k[b] - k[a]) * (i - a) / (b - a); }); return out; });
            const flat = keys.filter((_, i) => all[i].stops.length > 1).flat(), from = Math.min(...flat), to = Math.max(...flat); if (to > from) return {from, to, keys, word, guess: true};
        }
        return null;
    }
    ext.diagramMetroClock = metroClock;
    function metro(spec, W, fs) {
        const o = spec.o || {}, lines = metroLines(spec);
        if (!lines.length) return empty(W, fs, 'Ajoute des lignes (une par famille), puis leurs arrêts dans l’ordre (les lieux).');
        const st = metroLayout(lines), cw = clamp(n0(o.spacing, 100), 40, 300) / 100 * fs * 7.5, tw = fs * 4.2, lw = clamp(n0(o.lineW, 7), 2, 20), own = o.pos && typeof o.pos === 'object' ? o.pos : {};
        const P = new Map(); st.forEach((x, n) => { const p = own[n]; P.set(n, Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) ? {x: +p[0], y: +p[1]} : {x: x.col * cw, y: x.track * tw}); });
        const off = (n, li) => { const ls = st.get(n).lines; const k = ls.indexOf(li); return (k - (ls.length - 1) / 2) * lw * 1.15; };
        // 🎬 les trains roulent (o.avance) : selon les heures ou les années des arrêts si chaque ligne en a, sinon tous à la même allure
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, CK = av === null ? null : metroClock(spec), now = CK ? CK.from + (CK.to - CK.from) * av : null; let locos = ''; const reached = new Set();
        let lsvg = '';
        lines.forEach((l, li) => {
            let d = ''; const ends = [];
            l.stops.forEach((s, k) => { if (k) ends[k - 1] = d.length; const p = P.get(s.name), y = p.y + off(s.name, li);
                if (!k) { d += `M${r2(p.x)} ${r2(y)}`; return; }
                const q = P.get(l.stops[k - 1].name), qy = q.y + off(l.stops[k - 1].name, li), dx = p.x - q.x, dy = y - qy;
                if (Math.abs(dy) < .5 || Math.abs(dx) < .5) { d += `L${r2(p.x)} ${r2(y)}`; return; }
                const diag = Math.min(Math.abs(dy), Math.abs(dx)), sx = Math.sign(dx), sy = Math.sign(dy), flat = (Math.abs(dx) - diag) / 2;
                if (Math.abs(dy) <= Math.abs(dx)) d += `L${r2(q.x + sx * flat)} ${r2(qy)}L${r2(q.x + sx * (flat + diag))} ${r2(y)}L${r2(p.x)} ${r2(y)}`;
                else { const fl = (Math.abs(dy) - diag) / 2; d += `L${r2(q.x)} ${r2(qy + sy * fl)}L${r2(p.x)} ${r2(qy + sy * (fl + diag))}L${r2(p.x)} ${r2(y)}`; } });
            if (av !== null) {
                const Q = AX.pathPts(d), tot = AX.lenOf(Q), cum = l.stops.map((_, k) => (k === l.stops.length - 1 ? tot : AX.lenOf(AX.pathPts(d.slice(0, ends[k]))))); let L = tot * av, on = l.stops.length > 1;
                if (CK) { const ks = CK.keys[li], j = ks.findIndex(v => v > now); L = j < 0 ? tot : j === 0 ? 0 : cum[j - 1] + (cum[j] - cum[j - 1]) * (now - ks[j - 1]) / ((ks[j] - ks[j - 1]) || 1); on = on && now >= ks[0]; if (now < ks[0]) L = -1; }
                l.stops.forEach((s, k) => { if (cum[k] <= L + .5) reached.add(s.name); }); const C = AX.cutPts(Q, L);
                lsvg += `<g data-lg-line="${li}">${tip(l.name)}<path d="${d}" fill="none" stroke="${l.color}" stroke-opacity=".2" stroke-width="${r2(lw)}" stroke-linejoin="round" stroke-linecap="round"/>${L > 0 ? `<polyline points="${C.pts.map(q => `${r2(q[0])},${r2(q[1])}`).join(' ')}" fill="none" stroke="${l.color}" stroke-width="${r2(lw)}" stroke-linejoin="round" stroke-linecap="round"/>` : ''}</g>`;
                if (on) locos += `<g class="dga-loco"><circle cx="${r2(C.at[0])}" cy="${r2(C.at[1])}" r="${r2(fs * .95)}" fill="#ffffff" stroke="${l.color}" stroke-width="2.4"/>${T(C.at[0], C.at[1] + fs * .05, '🚇', {size: fs * 1.1})}</g>`;
                return; }
            lsvg += `<g data-lg-line="${li}">${tip(l.name)}<path d="${d}" fill="none" stroke="${l.color}" stroke-width="${r2(lw)}" stroke-linejoin="round" stroke-linecap="round"/></g>`; });
        let ssvg = '', labs = '', x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, k = 0;
        const fsL = fs * .85, rot = o.labels === 'flat' ? 0 : o.labels === 'tilt' ? -35 : (cw < Math.max(...[...st.keys()].map(n => textW(n, fsL))) + fs ? -35 : 0);
        st.forEach((x, n) => { const p = P.get(n), ls = x.lines, h = (ls.length - 1) * lw * 1.15, r = lw * .85, inter = ls.length > 1;
            const dates = lines.flatMap((l, li) => l.stops.filter(s => s.name === n && s.date).map(s => s.date)), notes = lines.flatMap(l => l.stops.filter(s => s.name === n && s.note).map(s => s.note));
            ssvg += `<g data-lg-node="${esc(n)}" data-lg-drag="${esc(n)}" data-lg-x="${r1(p.x)}" data-lg-y="${r1(p.y)}" data-lg-text="${esc(n)}"${av !== null && !reached.has(n) ? ' opacity=".3"' : ''}>${tip([n, ...dates, ...notes].join(' — '))}`
                + (inter ? `<rect x="${r2(p.x - r * 1.3)}" y="${r2(p.y - h / 2 - r * 1.3)}" width="${r2(r * 2.6)}" height="${r2(h + r * 2.6)}" rx="${r2(r * 1.3)}" fill="#ffffff" stroke="${INK}" stroke-width="${r2(lw * .4)}"/>` : `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${r2(r)}" fill="#ffffff" stroke="${INK}" stroke-width="${r2(lw * .35)}"/>`);
            const up = k++ % 2 === 0 || rot, ly = up ? p.y - h / 2 - r * 1.6 - fs * .5 : p.y + h / 2 + r * 1.6 + fs * .6;
            ssvg += T(p.x, ly, n, {size: fsL, weight: inter ? 800 : 600, anchor: rot ? 'start' : 'middle', rotate: rot, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"'});
            if (dates.length && o.dates !== false) ssvg += T(p.x, up ? p.y + h / 2 + r * 1.6 + fs * .55 : ly + fs * .95, dates.join(' · '), {size: fs * .72, op: .75});
            ssvg += '</g>';
            const lwid = rot ? textW(n, fsL) * .82 : textW(n, fsL) / 2; x0 = Math.min(x0, p.x - (rot ? r * 2 : lwid)); x1 = Math.max(x1, p.x + lwid); y0 = Math.min(y0, p.y - h / 2 - r * 2 - fs * (rot ? textW(n, fsL) * .6 / fs + 1 : 1.2)); y1 = Math.max(y1, p.y + h / 2 + r * 2 + fs * 1.4); });
        // la légende des lignes en bas
        const pad = fs; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
        let lx = x0, ly2 = y1 + fs * .4; const legW = Math.max(x1 - x0, W * .6);
        lines.forEach(l => { const w = textW(l.name, fs * .9) + fs * 3.6; if (lx + w > x0 + legW) { lx = x0; ly2 += fs * 1.6; } labs += `<line x1="${r2(lx)}" x2="${r2(lx + fs * 2.2)}" y1="${r2(ly2)}" y2="${r2(ly2)}" stroke="${l.color}" stroke-width="${r2(lw)}" stroke-linecap="round"/>` + T(lx + fs * 2.8, ly2, l.name, {size: fs * .9, anchor: 'start', weight: 700}); lx += w; });
        y1 = ly2 + fs; x1 = Math.max(x1, x0 + legW);
        const bw = x1 - x0, bh = y1 - y0, s = Math.min(1, W / bw);
        const inter = [...st.values()].filter(x => x.lines.length > 1).length;
        let clock = ''; if (av !== null) { const w = CK ? CK.word(now) : i18n('Trajet à {p} %', {p: String(Math.round(av * 100))}); AX.say(w); clock = AX.cap(W - fs * .3, fs, w, fs * 1.5) + (CK?.guess ? AX.cap(W - fs * .3, bh * s - fs * .4, i18n('Entre deux arrêts datés, la place est calculée.'), fs * .62, {weight: 400, fill: '#5b6270'}) : ''); }
        return {h: Math.ceil(bh * s + 2), svg: `<g data-lg-root="metro" data-lg-s="${r2(s)}" transform="translate(${r2((W - bw * s) / 2 - x0 * s)} ${r2(-y0 * s)}) scale(${r2(s)})">${lsvg}${ssvg}${locos}${labs}</g>${clock}`, legend: [],
            desc: i18n('Plan de métro : {l} lignes, {s} arrêts dont {c} correspondances.', {l: lines.length, s: st.size, c: inter})};
    }

    /* ═════════════════════ 🐟 Arête de poisson (Ishikawa) ═════════════════════ */
    function fishbone(spec, W, fs) {
        const o = spec.o || {}, cats = [];
        rowsOf(spec, 'rows').forEach(r => { const c = str(r.category, 60), cause = str(r.cause, 120); if (!c) return; let k = cats.find(x => x.name === c); if (!k) { k = {name: c, causes: [], color: pick(spec, cats.length, r.color)}; cats.push(k); } else if (r.color) k.color = color(r.color, k.color); if (cause) k.causes.push({t: cause, d: str(r.detail, 120)}); });
        if (!cats.length) return empty(W, fs, 'Ajoute des causes : une grande famille (lieu, date, nom…) et la cause.');
        const effect = str(o.effect, 160) || i18n('Le problème'), headW = Math.min(W * .26, fs * 13), f = fs * .85;
        const top = cats.filter((_, i) => i % 2 === 0), bot = cats.filter((_, i) => i % 2 === 1), nCol = Math.max(top.length, bot.length, 1);
        const maxC = Math.max(1, ...cats.map(c => c.causes.length)), boneH = fs * 2.2 + maxC * f * 2.3, spineY = boneH + fs * 2.2, colW = (W - headW - fs * 2) / nCol, slope = .55;
        let svg = `<line x1="${r2(fs)}" y1="${r2(spineY)}" x2="${r2(W - headW)}" y2="${r2(spineY)}" stroke="${INK}" stroke-width="${r2(fs * .35)}"/><polygon points="${r2(fs * .2)},${r2(spineY - fs * 1.2)} ${r2(fs * 1.6)},${r2(spineY)} ${r2(fs * .2)},${r2(spineY + fs * 1.2)}" fill="${INK}"/>`;
        const hl = wrap(effect, headW - fs * 1.4, fs), hh = Math.max(fs * 4, hl.length * fs * LH + fs * 1.4);
        svg += `<g data-lg-node="effect"><path d="M${r2(W - headW)} ${r2(spineY - hh / 2)}H${r2(W - fs * 1.4)}L${r2(W - 1)} ${r2(spineY)}L${r2(W - fs * 1.4)} ${r2(spineY + hh / 2)}H${r2(W - headW)}Z" fill="${color(o.headColor, '#ffd0c4')}" stroke="${INK}" stroke-width="2"/>`
            + hl.map((l, i) => T(W - headW / 2 - fs * .5, spineY - (hl.length - 1) * fs * LH / 2 + i * fs * LH, l, {size: fs, weight: 700, fill: contrast(color(o.headColor, '#ffd0c4'))})).join('') + '</g>';
        [[top, -1], [bot, 1]].forEach(([list, sg]) => list.forEach((c, k) => {
            const bx = fs * 2.2 + colW * (k + .9), tipY = spineY + sg * boneH, tipX = bx - boneH * slope;
            svg += `<g data-lg-cat="${esc(c.name)}"><line x1="${r2(tipX)}" y1="${r2(tipY)}" x2="${r2(bx)}" y2="${r2(spineY)}" stroke="${c.color}" stroke-width="${r2(fs * .24)}"/>`;
            const lab = cut(c.name, colW * .95, fs); const lw2 = textW(lab, fs) + fs;
            svg += `<rect x="${r2(tipX - lw2 / 2)}" y="${r2(tipY + sg * fs * .2 - fs * .8 + (sg < 0 ? -fs * .4 : fs * .4))}" width="${r2(lw2)}" height="${r2(fs * 1.6)}" fill="${c.color}" stroke="${INK}" stroke-width="1.2"/>` + T(tipX, tipY + sg * fs * .2 + (sg < 0 ? -fs * .4 : fs * .4), lab, {size: fs, weight: 700, fill: contrast(c.color)});
            c.causes.forEach((x, j) => { const t = (j + 1) / (c.causes.length + 1), y = spineY + sg * boneH * (1 - t) * .92, xa = bx - Math.abs(y - spineY) * slope;
                const len = Math.min(colW * .78, Math.max(fs * 3, textW(x.t, f) + fs * .6));
                svg += `<line x1="${r2(xa - len)}" y1="${r2(y)}" x2="${r2(xa)}" y2="${r2(y)}" stroke="${INK}" stroke-opacity=".7" stroke-width="1.1"/>` + T(xa - len, y - f * .62, cut(x.t, len + fs, f), {size: f, anchor: 'start'});
                if (x.d) svg += T(xa - len + fs * .4, y + f * .72, cut('↳ ' + x.d, len + fs, f * .82), {size: f * .82, anchor: 'start', op: .75, italic: true}); });
            svg += '</g>'; }));
        const n = cats.reduce((a, c) => a + c.causes.length, 0);
        return {h: Math.ceil(spineY * 2 + fs), svg, legend: [], desc: i18n('Arête de poisson : « {e} », {c} familles de causes, {n} causes.', {e: effect, c: cats.length, n})};
    }

    /* ═════════════════════ 🔁 Cycle ═════════════════════ */
    function cycle(spec, W, fs) {
        const o = spec.o || {}, st = rowsOf(spec, 'rows', 24).map((r, i) => ({name: str(r.name, 80), detail: str(r.detail, 160), c: pick(spec, i, r.color)})).filter(x => x.name);
        if (st.length < 2) return empty(W, fs, 'Ajoute au moins deux étapes : la dernière revient à la première.');
        const n = st.length, bw = Math.min(fs * 11, W * .3), cx = W / 2, R0 = Math.min(W / 2 - bw / 2 - fs, Math.max(fs * 6, n * bw * .24));
        st.forEach(s => { s.lines = wrap(s.name, bw - fs, fs * .95); s.dl = s.detail && o.details !== false ? wrap(s.detail, bw - fs, fs * .78).slice(0, 3) : []; s.h = s.lines.length * fs * .95 * LH + s.dl.length * fs * .78 * LH + fs * 1.1; });
        const mh = Math.max(...st.map(s => s.h)), cy = R0 + mh / 2 + fs, dirS = o.ccw ? -1 : 1, ring = o.shape === 'ring';
        const ang = i => -Math.PI / 2 + dirS * i * 2 * Math.PI / n, P = i => ({x: cx + R0 * Math.cos(ang(i)), y: cy + R0 * Math.sin(ang(i))});
        let svg = '';
        if (o.center !== '') { const ct = str(o.center, 60); if (ct) svg += T(cx, cy, ct, {size: fs * 1.3, weight: 800, op: .8}); }
        for (let i = 0; i < n; i++) { // la flèche de i à i+1, le long du cercle
            const a0 = ang(i), a1 = ang(i + 1), gapA = (bw * .62) / R0, s0 = a0 + dirS * gapA, s1 = a1 - dirS * gapA, rr = ring ? R0 : R0 * 1.0;
            if (dirS * (s1 - s0) <= 0.02) continue;
            const p0 = {x: cx + rr * Math.cos(s0), y: cy + rr * Math.sin(s0)}, p1 = {x: cx + rr * Math.cos(s1), y: cy + rr * Math.sin(s1)}, large = Math.abs(s1 - s0) > Math.PI ? 1 : 0;
            const tA = {x: -Math.sin(s1) * dirS, y: Math.cos(s1) * dirS}, back = {x: p1.x - tA.x * 2, y: p1.y - tA.y * 2}, c = color(o.arrowColor, '#5b6472');
            svg += `<g data-lg-edge="${i}"><path d="M${r2(p0.x)} ${r2(p0.y)}A${r2(rr)} ${r2(rr)} 0 ${large} ${dirS > 0 ? 1 : 0} ${r2(p1.x)} ${r2(p1.y)}" fill="none" stroke="${c}" stroke-width="${r2(fs * .28)}"/>${arrowHead(back, p1, fs * 1.1, c)}</g>`; }
        st.forEach((s, i) => { const p = P(i), L = p.x - bw / 2, Tp = p.y - s.h / 2;
            svg += `<g data-lg-node="${esc(s.name)}">${tip(s.detail ? `${s.name} — ${s.detail}` : s.name)}<rect x="${r2(L)}" y="${r2(Tp)}" width="${r2(bw)}" height="${r2(s.h)}"${ring ? ` rx="${r2(s.h / 2)}"` : ''} fill="${s.c}" stroke="${INK}" stroke-width="1.6"/>`;
            let y = Tp + fs * .55 + fs * .95 * LH / 2; s.lines.forEach(l => { svg += T(p.x, y, l, {size: fs * .95, weight: 700, fill: contrast(s.c)}); y += fs * .95 * LH; });
            s.dl.forEach(l => { svg += T(p.x, y - fs * .1, l, {size: fs * .78, fill: contrast(s.c), op: .9}); y += fs * .78 * LH; });
            if (o.numbers !== false) svg += `<circle cx="${r2(L)}" cy="${r2(Tp)}" r="${r2(fs * .8)}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>` + T(L, Tp + fs * .04, String(i + 1), {size: fs * .8, weight: 800});
            svg += '</g>'; });
        return {h: Math.ceil(cy + R0 + mh / 2 + fs * 1.4), svg, legend: [], desc: i18n('Cycle de {n} étapes : {x}.', {n, x: st.map(s => s.name).join(' → ')})};
    }

    /* ═════════════════════ 🌿 Frise qui se divise et se rejoint ═════════════════════ */
    const yearOf = v => { const m = String(v ?? '').match(/-?\d{3,4}/); const y = m ? Number(m[0]) : NaN; return Number.isFinite(y) && y > -3000 && y < 3000 ? y : null; };
    function splitLayout(br) { // une voie par branche : sous sa branche mère, sans chevaucher une autre dans le temps
        const lanes = [], by = new Map(br.map(b => [b.name, b]));
        const fits = (l, b) => !lanes[l] || lanes[l].every(o => o.to < b.from - .5 || o.from > b.to + .5);
        const depth = b => { let d = 0, x = b; const seen = new Set(); while (x?.parent && by.get(x.parent) && !seen.has(x.parent) && d < 50) { seen.add(x.parent); x = by.get(x.parent); d++; } return d; };
        [...br].sort((a, b) => depth(a) - depth(b) || a.from - b.from).forEach(b => {
            const pl = b.parent && by.get(b.parent)?.lane !== undefined ? by.get(b.parent).lane : 0, cand = [pl]; for (let k = 1; k < 40; k++) cand.push(pl + k, pl - k);
            const l = b.continues ? pl : cand.find(c => c >= 0 && fits(c, b)) ?? lanes.length; b.lane = fits(l, b) ? l : (cand.find(c => c >= 0 && fits(c, b)) ?? lanes.length); (lanes[b.lane] ||= []).push(b); });
        return lanes.length;
    }
    function splitline(spec, W, fs) {
        const o = spec.o || {}, br = rowsOf(spec, 'rows').map((r, i) => ({name: str(r.name, 80), from: yearOf(r.start), to: yearOf(r.end), parent: str(r.parent, 80), join: str(r.join, 80), c: pick(spec, i, r.color)})).filter(b => b.name && b.from !== null);
        if (!br.length) return empty(W, fs, 'Ajoute des branches : un nom, un début, une fin, et d’où elle sort ou où elle rejoint.');
        const now = new Date().getFullYear(); br.forEach(b => { if (b.to === null || b.to < b.from) b.to = Math.max(b.from, Math.min(now, b.from + 30)); });
        const by = new Map(br.map(b => [b.name, b])); br.forEach(b => { if (b.parent === b.name || !by.has(b.parent)) b.parent = ''; if (b.join === b.name || !by.has(b.join)) b.join = ''; });
        const nL = splitLayout(br), ev = rowsOf(spec, 'events').map(r => ({b: str(r.branch, 80), y: yearOf(r.date), t: str(r.text, 100)})).filter(e => by.has(e.b) && e.y !== null);
        const lo = Math.min(...br.map(b => b.from)), hi = Math.max(...br.map(b => b.to)), labW = 0, L = fs, Rr = W - fs, X = y => L + labW + (y - lo) / Math.max(1, hi - lo) * (Rr - L - labW);
        const lh = clamp(n0(o.laneH, 100), 50, 300) / 100 * fs * 4.6, top = fs * 1.2, Y = l => top + l * lh + lh / 2, bw = clamp(n0(o.bandW, 10), 3, 30);
        let svg = ''; const tk = R.ticks(lo, hi, Math.max(3, Math.floor(W / (fs * 6))));
        tk.ticks.forEach(t => { if (t < lo - 1e-9 || t > hi + 1e-9) return; svg += `<line x1="${r2(X(t))}" x2="${r2(X(t))}" y1="${r2(top)}" y2="${r2(top + nL * lh)}" stroke="currentColor" stroke-opacity=".12"/>` + T(X(t), top + nL * lh + fs * .9, String(Math.round(t)), {size: fs * .78, op: .8}); });
        const curve = (x0, y0, x1, y1) => `M${r2(x0)} ${r2(y0)}C${r2((x0 + x1) / 2)} ${r2(y0)} ${r2((x0 + x1) / 2)} ${r2(y1)} ${r2(x1)} ${r2(y1)}`;
        br.forEach(b => { const y = Y(b.lane), w = Math.max(fs * 1.4, Math.min(fs * 4, (X(b.to) - X(b.from)) * .4));
            if (b.parent) { const p = by.get(b.parent), px = Math.max(X(p.from), X(b.from) - w); svg += `<path data-lg-split="${esc(b.name)}" d="${curve(px, Y(p.lane), X(b.from), y)}" fill="none" stroke="${b.c}" stroke-width="${r2(bw)}" stroke-linecap="round"/>`; }
            if (b.join) { const j = by.get(b.join), jx = Math.min(X(j.to), X(b.to) + w); svg += `<path data-lg-join="${esc(b.name)}" d="${curve(X(b.to), y, jx, Y(j.lane))}" fill="none" stroke="${b.c}" stroke-width="${r2(bw)}" stroke-linecap="round"/>`; } });
        br.forEach(b => { const y = Y(b.lane), x0 = X(b.from), x1 = X(b.to);
            svg += `<g data-lg-node="${esc(b.name)}" data-lg-lane="${b.lane}">${tip(`${b.name} : ${b.from}–${b.to}`)}<line x1="${r2(x0)}" x2="${r2(x1)}" y1="${r2(y)}" y2="${r2(y)}" stroke="${b.c}" stroke-width="${r2(bw)}" stroke-linecap="round"/>`
                + T(Math.min(x0 + fs * .2, Rr - textW(b.name, fs * .9)), y - bw / 2 - fs * .75, cut(b.name, Math.max(fs * 4, Rr - x0), fs * .9), {size: fs * .9, anchor: 'start', weight: 700, fill: mix(b.c, '#000000', .35)}) + '</g>'; });
        const lastEnd = new Map(); // deux moments proches sur une même branche : le second écrit plus bas
        [...ev].map((e, i) => ({...e, i})).sort((a, b) => a.y - b.y).forEach(e => { const b = by.get(e.b), x = X(clamp(e.y, b.from, b.to)), y = Y(b.lane), t = cut(`${e.y} ${e.t}`, fs * 16, fs * .75), w = textW(t, fs * .75);
            const k = (lastEnd.get(b.lane) || []).findIndex(end => end < x - w / 2 - fs * .3), row = k < 0 ? (lastEnd.get(b.lane) || []).length : k, ends = lastEnd.get(b.lane) || []; ends[row] = x + w / 2; lastEnd.set(b.lane, ends);
            svg += `<g data-lg-event="${e.i}">${tip(`${e.y} : ${e.t}`)}<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(bw * .55 + 2)}" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/>`
                + T(x, y + bw / 2 + fs * (.8 + Math.min(row, 2) * .95), t, {size: fs * .75, op: .9, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}) + '</g>'; });
        const splits = br.filter(b => b.parent).length, joins = br.filter(b => b.join).length;
        return {h: Math.ceil(top + nL * lh + fs * 1.8), svg, legend: [], desc: i18n('Frise : {n} branches, {s} séparations, {j} retrouvailles, de {a} à {b}.', {n: br.length, s: splits, j: joins, a: lo, b: hi})};
    }

    /* ═════════════════════ Les exemples (noms inventés) ═════════════════════ */
    const tr = s => i18n(s);
    const sampleKey = () => ({o: {title: tr('Identifier un vieux papier'), dir: 'lr'}, rows: [
        ['1', 'Le texte est imprimé ?', 'Oui', '2', 'Non', '3'], ['2', 'Il donne des nouvelles du jour ?', 'Oui', 'Journal', 'Non', 'Affiche ou faire-part'],
        ['3', 'Des colonnes de noms et d’âges ?', 'Oui', 'Liste de recensement', 'Non', '4'], ['4', 'Sur papier timbré, avec des signatures ?', 'Oui', 'Acte de notaire', 'Non', '5'],
        ['5', 'Un acte après l’autre, dans un registre ?', 'Oui', 'Registre d’état civil', 'Non', 'Lettre de famille']].map(([num, q, c1, t1, c2, t2]) => ({num, question: tr(q), choice1: tr(c1), to1: /^\d+$/.test(t1) ? t1 : tr(t1), choice2: tr(c2), to2: /^\d+$/.test(t2) ? t2 : tr(t2)}))});
    const sampleLanes = () => ({o: {title: tr('Demander un acte aux archives')}, lanes: [{name: tr('Moi'), color: '#4e79a7'}, {name: tr('Mairie'), color: '#f28e2b'}, {name: tr('Archives départementales'), color: '#59a14f'}],
        nodes: [['D', 'Moi', 'term', 'Besoin d’un acte'], ['C1', 'Moi', 'case', 'Écrire la demande : nom, date, commune'], ['C2', 'Mairie', 'case', 'Lire la demande'], ['Q1', 'Mairie', 'question', 'L’acte est à la mairie ?'],
            ['C3', 'Mairie', 'case', 'Envoyer une copie'], ['C4', 'Archives départementales', 'case', 'Chercher dans les registres versés'], ['C5', 'Archives départementales', 'case', 'Envoyer une copie ou le lien en ligne'], ['F', 'Moi', 'term', 'Copie reçue']]
            .map(([name, lane, sort, text]) => ({name, lane: tr(lane), sort, text: tr(text)})),
        edges: [F('D', 'C1'), F('C1', 'C2'), F('C2', 'Q1'), F('Q1', 'C3', 'Oui'), F('Q1', 'C4', 'Non'), F('C4', 'C5'), F('C3', 'F'), F('C5', 'F')]});
    const sampleStates = () => { const n = ['À chercher', 'Trouvé', 'Vérifié', 'À revoir', 'Prouvé'].map(tr);
        return {o: {title: tr('La vie d’une fiche de recherche')}, nodes: [{name: tr('Début'), sort: 'start'}, ...n.map(x => ({name: x, sort: 'state'})), {name: tr('Fin'), sort: 'end'}],
            edges: [[tr('Début'), n[0], ''], [n[0], n[1], 'acte trouvé'], [n[0], n[0], 'rien encore'], [n[1], n[2], 'acte lu'], [n[1], n[3], 'un doute'], [n[2], n[4], 'deux sources'], [n[2], n[3], 'contradiction'], [n[3], n[2], 'nouvelle source'], [n[4], tr('Fin'), '']]
                .map(([from, to, label]) => ({from, to, label: label ? tr(label) : ''}))}; };
    const sampleProb = () => { const a = tr('Né à Saint-Flour'), b = tr('Né à Murat');
        return {o: {title: tr('D’où vient Jean MAZAUD ?'), root: tr('Jean MAZAUD, vers 1795'), cum: 'leaves'}, rows: [['', a, 60], ['', b, 40], [a, tr('Fils de Pierre MAZAUD'), 70], [a, tr('Fils d’Antoine MAZAUD'), 30], [b, tr('Fils de Louis MAZAUD'), 50], [b, tr('Autre famille'), 50]]
            .map(([from, name, prob]) => ({from, name, prob: String(prob)}))}; };
    const sampleCrit = () => { const t = ['Rassembler les papiers', 'Relever l’état civil', 'Archives notariales', 'Scanner les photos', 'Écrire les chapitres', 'Mise en page', 'Relecture par la famille', 'Impression'].map(tr);
        return {o: {title: tr('Le livre de la famille VALOMBRE'), unit: 'days'}, rows: [[t[0], 5, ''], [t[1], 15, t[0]], [t[2], 20, t[0]], [t[3], 6, t[0]], [t[4], 25, `${t[1]}, ${t[2]}`], [t[5], 8, `${t[4]}, ${t[3]}`], [t[6], 10, t[5]], [t[7], 7, t[6]]]
            .map(([name, duration, after]) => ({name, duration: String(duration), after}))}; };
    const sampleWall = () => ({o: {title: tr('Qui est la mère d’Antoine VALOMBRE ?')}, nodes: [
        ['A', 'personne', 'Antoine VALOMBRE, né vers 1872', '👤'], ['B', 'photo', 'Portrait inconnu, vers 1890', '🖼'], ['C', 'document', 'Recensement 1876 : une Marie DURAND dans la maison', '📄'],
        ['D', 'document', 'Mariage 1898 : nom de la mère illisible', '📜'], ['E', 'lieu', 'Ferme de la Combe', '🏠'], ['F', 'note', 'Piste : Marie DURAND, veuve LACOMBE ?', '']]
        .map(([name, sort, text, img]) => ({name, sort, text: tr(text), img})), edges: [F('A', 'C', 'même maison'), F('A', 'D'), F('C', 'F'), F('D', 'F', 'à vérifier'), F('C', 'E'), F('B', 'A', 'lui ?')]});
    const sampleMatrix = () => ({o: {title: tr('Mes pistes de recherche'), xLabel: tr('Facile à faire'), yLabel: tr('Intéressant')}, rows: [['Recensements en ligne', 85, 62], ['Registres de la commune voisine', 70, 82], ['Archives de notaire', 28, 86], ['Écrire à un cousin LACOMBE', 62, 38], ['Registres matricules', 30, 30], ['Journaux anciens', 82, 22]]
        .map(([name, x, y]) => ({name: tr(name), x: String(x), y: String(y)}))});
    const sampleMetro = () => ({o: {title: tr('Les déplacements des familles')}, lines: [{name: 'MAZAUD', color: '#e15759'}, {name: 'LACOMBE', color: '#4e79a7'}, {name: 'DURAND', color: '#59a14f'}, {name: 'VALOMBRE', color: '#b07aa1'}],
        rows: [['MAZAUD', 'Saint-Flour', '1780'], ['MAZAUD', 'Aurillac', '1812'], ['MAZAUD', 'Clermont-Ferrand', '1841'], ['MAZAUD', 'Lyon', '1869'], ['MAZAUD', 'Paris', '1902'],
            ['LACOMBE', 'Tulle', '1790'], ['LACOMBE', 'Brive', '1822'], ['LACOMBE', 'Clermont-Ferrand', '1850'], ['LACOMBE', 'Paris', '1895'],
            ['DURAND', 'Rodez', '1801'], ['DURAND', 'Millau', '1833'], ['DURAND', 'Lyon', '1866'], ['DURAND', 'Paris', '1910'],
            ['VALOMBRE', 'Limoges', '1795'], ['VALOMBRE', 'Brive', '1828'], ['VALOMBRE', 'Bordeaux', '1861']].map(([line, stop, date]) => ({line, stop, date}))});
    const sampleFish = () => ({o: {title: tr('Pourquoi je ne trouve pas l’acte ?'), effect: tr('L’acte de naissance de Jean MAZAUD (vers 1795) reste introuvable')}, rows: [
        ['Lieu', 'Commune mal identifiée', 'deux villages du même nom'], ['Lieu', 'Né dans une commune voisine', ''], ['Date', 'Date approximative', '« vers 1795 » sur le mariage'], ['Date', 'Calendrier républicain', 'an III ou an IV'],
        ['Nom', 'Orthographe variable', 'MAZAUD, MAZAU, MAZEAUD'], ['Nom', 'Prénom d’usage différent', ''], ['Archives', 'Registre incomplet', 'pages manquantes'], ['Archives', 'Pas encore en ligne', ''],
        ['Lecture', 'Écriture difficile', ''], ['Méthode', 'Tables décennales pas vues', ''], ['Méthode', 'Recherche trop rapide', 'une seule année lue']].map(([category, cause, detail]) => ({category: category === 'Lecture' ? i18n(category, {ctx: 'texte'}) : tr(category), cause: tr(cause), detail: /^[A-Z, ]+$/.test(detail) ? detail : detail ? tr(detail) : ''}))});
    const sampleCycle = () => ({o: {title: tr('Le cycle de la recherche'), center: tr('Recherche')}, rows: [['Poser une question', 'qui sont les parents ?'], ['Chercher les sources', 'archives, tables, recensements'], ['Lire et relever', 'noter tout, même le doute'], ['Comparer', 'les sources sont-elles d’accord ?'], ['Conclure', 'ou garder une hypothèse'], ['Nouvelle question', 'et on recommence']]
        .map(([name, detail]) => ({name: tr(name), detail: tr(detail)}))});
    const sampleSplit = () => { const b = ['MAZAUD du Cantal', 'Branche de Lyon', 'Branche de Paris', 'Les cousins réunis'].map(tr);
        return {o: {title: tr('La famille MAZAUD se divise et se retrouve')}, rows: [[b[0], '1750', '1862', '', ''], [b[1], '1826', '1938', b[0], ''], [b[2], '1848', '1938', b[0], b[3]], [b[3], '1938', '1995', b[1], '']]
            .map(([name, start, end, parent, join]) => ({name, start, end, parent, join})),
            events: [[b[0], '1781', 'Mariage MAZAUD et LACOMBE'], [b[1], '1870', 'Atelier de tissage'], [b[2], '1902', 'Mariage avec une DURAND'], [b[3], '1938', 'Mariage des cousins'], [b[3], '1966', 'Maison de famille vendue']]
                .map(([branch, date, text]) => ({branch, date, text: tr(text)}))}; };

    /* ═════════════════════ Les sortes ═════════════════════ */
    const DIR_OPT = (def = 'tb', mixed = false) => C('dir', 'Sens', 'select', {choices: [['tb', 'De haut en bas'], ['lr', 'De gauche à droite'], ...(mixed ? [['mixed', 'Mixte : Oui à droite, Non en bas']] : [])], def});
    const GAP = C('gap', 'Espace entre les cases', 'range', {unit: '%', min: 30, max: 300, step: 10, def: 100});
    const BOXW = C('boxW', 'Largeur des textes', 'range', {unit: 'px', min: 70, max: 420, step: 10, def: 170});
    const BRIDGES = C('bridges', 'Petits ponts aux croisements', 'check', {def: true});
    const EDGEW = C('edgeW', 'Épaisseur des flèches', 'range', {min: .5, max: 6, step: .5, def: 1.6});
    const EDGEC = C('edgeColor', 'Couleur des flèches', 'color', {def: '#333a45'});
    const NODE_SORTS = [['question', '◇ Question'], ['case', '▭ Case'], ['term', '⬭ Début / fin'], ['note', '🗒 Note']];
    const NODES_GRID = (label = 'Les étapes', extra = []) => ({key: 'nodes', label, cols: [C('name', 'Nom (unique)'), ...extra, C('sort', 'Sorte', 'select', {choices: NODE_SORTS}), C('text', 'Texte'), C('img', 'Image'), C('color', 'Couleur', 'color')]});
    const EDGES_GRID = (label = 'Les flèches', lab = 'Étiquette (Oui, Non…)') => ({key: 'edges', label, cols: [C('from', 'De'), C('to', 'Vers'), C('label', lab), C('color', 'Couleur', 'color')]});
    const PRESETS = {
        dichokey: [{id: 'papier', icon: '🔑', label: 'Identifier un vieux papier', sample: sampleKey}],
        swimlane: [{id: 'demande', icon: '🏊', label: 'Demander un acte aux archives', sample: sampleLanes}],
        statechart: [{id: 'fiche', icon: '🚦', label: 'La vie d’une fiche de recherche', sample: sampleStates}],
        probtree: [{id: 'origine', icon: '🎲', label: 'D’où vient Jean MAZAUD ?', sample: sampleProb}],
        critpath: [{id: 'livre', icon: '⏱', label: 'Le livre de la famille VALOMBRE', sample: sampleCrit}],
        wall: [{id: 'mere', icon: '📌', label: 'Qui est la mère d’Antoine VALOMBRE ?', sample: sampleWall}],
        matrix2x2: [{id: 'pistes', icon: '⊞', label: 'Mes pistes de recherche', sample: sampleMatrix}],
        metro: [{id: 'familles', icon: '🚇', label: 'Les déplacements des familles', sample: sampleMetro}],
        fishbone: [{id: 'acte', icon: '🐟', label: 'Pourquoi je ne trouve pas l’acte ?', sample: sampleFish}],
        cycle: [{id: 'recherche', icon: '🔁', label: 'Le cycle de la recherche', sample: sampleCycle}],
        splitline: [{id: 'mazaud', icon: '🌿', label: 'La famille MAZAUD se divise et se retrouve', sample: sampleSplit}],
    };
    const BLANK = {
        flowdecision: () => ({o: {title: '', dir: 'tb'}, nodes: [{name: 'D', sort: 'term', text: tr('Début')}, {name: 'Q1', sort: 'question', text: tr('Une question ?')}], edges: [F('D', 'Q1')]}),
        dichokey: () => ({o: {title: ''}, rows: [{num: '1', question: tr('Une question ?'), choice1: tr('Oui'), to1: '', choice2: tr('Non'), to2: ''}]}),
        swimlane: () => ({o: {title: ''}, lanes: [{name: tr('Moi')}], nodes: [{name: 'D', lane: tr('Moi'), sort: 'term', text: tr('Début')}], edges: []}),
        statechart: () => ({o: {title: ''}, nodes: [{name: tr('Début'), sort: 'start'}, {name: tr('À chercher'), sort: 'state'}], edges: [{from: tr('Début'), to: tr('À chercher'), label: ''}]}),
        probtree: () => ({o: {title: ''}, rows: [{from: '', name: 'A', prob: '50'}, {from: '', name: 'B', prob: '50'}]}),
        critpath: () => ({o: {title: ''}, rows: [{name: 'A', duration: '1', after: ''}]}),
        wall: () => ({o: {title: ''}, nodes: [{name: 'A', sort: 'note', text: tr('Une piste')}], edges: []}),
        matrix2x2: () => ({o: {title: ''}, rows: [{name: 'A', x: '50', y: '50'}]}),
        metro: () => ({o: {title: ''}, lines: [{name: 'A'}], rows: [{line: 'A', stop: SENS('Départ', 'start'), date: ''}]}),
        fishbone: () => ({o: {title: ''}, rows: [{category: tr('Lieu'), cause: '', detail: ''}]}),
        cycle: () => ({o: {title: ''}, rows: [{name: '1'}, {name: '2'}]}),
        splitline: () => ({o: {title: ''}, rows: [{name: 'A', start: '1800', end: '1900'}], events: []}),
    };
    /** les « points de départ » (onglet « Partir des données ») : les modèles prêts, une page blanche ; le plan de métro lit aussi la base */
    const appOf = k => ({title: '📋 Modèles prêts', hint: 'Remplace le tableau par un modèle (tu peux ensuite tout modifier).', done: 'Modèle pris : tout reste modifiable.',
        get sources() { return [...(k === 'flowdecision' ? FLOW_PRESETS : PRESETS[k] || []).map(p => ['tpl:' + p.id, `${p.icon} ${i18n(p.label)}`]), ...(k === 'metro' ? [['tree:moves', i18n('🌳 Mes familles : lieux de naissance successifs')]] : []), ['blank', i18n('▭ Partir de zéro (presque vide)')]]; },
        fill: async (spec, key) => {
            if (key === 'tree:moves') return metroFromTree(spec);
            const P = (k === 'flowdecision' ? FLOW_PRESETS : PRESETS[k] || []).find(p => 'tpl:' + p.id === key), s = P ? P.sample() : BLANK[k]();
            return {kind: k, ...s, o: {...(spec.o?.palette ? {palette: spec.o.palette} : {}), ...s.o}};
        }});
    /** 🌳 le plan de métro de mes familles : les 6 noms les plus portés, leurs lieux de naissance dans l'ordre (personnes nées il y a plus de 100 ans) */
    async function metroFromTree(spec) {
        const M = ext.diagramManquants; if (!M?.loadBase) throw new Error(i18n('La base n’est pas chargée.'));
        const D = await M.loadBase(), lim = new Date().getFullYear() - 100, place = id => (id && D.places?.[id] ? String(D.places[id][0] || '').split(',')[0].trim() : '');
        const ppl = (D.people || []).filter(p => Number.isFinite(p.by) && p.by < lim && place(p.bp) && String(p.l || '').trim());
        const cnt = new Map(); ppl.forEach(p => { const s = String(p.l).trim().toUpperCase(); cnt.set(s, (cnt.get(s) || 0) + 1); });
        const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]); if (!top.length) throw new Error(i18n('Pas assez de personnes avec un lieu de naissance (nées il y a plus de 100 ans).'));
        const rows = []; top.forEach(s => { let last = ''; ppl.filter(p => String(p.l).trim().toUpperCase() === s).sort((a, b) => a.by - b.by).forEach(p => { const pl = place(p.bp); if (pl === last || rows.filter(r => r.line === s).length >= 10) return; last = pl; rows.push({line: s, stop: pl, date: String(p.by)}); }); });
        return {...spec, kind: 'metro', lines: top.map((name, i) => ({name, color: pal(spec)[i % pal(spec).length]})), rows, o: {...(spec.o || {}), title: i18n('Les lieux de naissance de mes familles'), pos: {}}};
    }
    const NEW = {
        flowdecision: {icon: '🔀', label: 'Arbre de décision / logigramme', group: 'Liens', render: flowdecision, noLegend: true, follow: true, vector: true, noCrit: true,
            help: 'Des questions (◇), des cases (▭), un début et une fin (⬭) reliés par des flèches Oui / Non : pour savoir où chercher, quoi faire ensuite. Les flèches contournent les cases ; glisse les cases à la main, ou « ↺ Ranger tout seul ». « 🧭 Suivre le chemin » : on répond, le chemin s’allume.',
            grids: [NODES_GRID(), EDGES_GRID()],
            options: [DIR_OPT('tb', true), BRIDGES, GAP, BOXW, EDGEW, EDGEC, C('oneColor', 'Une seule couleur pour les cases', 'check'), C('boxColor', 'Couleur des cases', 'color', {def: '#ffffff', when: s => !!s.o?.oneColor})],
            sample: FLOW_PRESETS[0].sample, presets: FLOW_PRESETS},
        dichokey: {icon: '🔑', label: 'Clé de détermination (questions à deux choix)', group: 'Liens', render: dichokey, noLegend: true, follow: true, vector: true, noCrit: true,
            help: 'Une suite de questions à deux choix qui mène à une réponse : « Le texte est imprimé ? Oui → 2, Non → 3 ». Chaque choix va vers le numéro d’une autre question, ou écrit directement la réponse. En dessin ou en liste classique (1a, 1b…).',
            grids: [{key: 'rows', label: 'Les questions', cols: [C('num', 'N°'), C('question', 'Question'), C('choice1', 'Choix 1'), C('to1', 'Va à (n° ou réponse)'), C('choice2', 'Choix 2'), C('to2', 'Va à (n° ou réponse)')]}],
            options: [C('view', 'Présentation', 'select', {choices: [['tree', 'Dessin (arbre)'], ['list', 'Liste classique (1a, 1b…)']], def: 'tree'}), DIR_OPT('lr'), BRIDGES, GAP, BOXW, C('qColor', 'Couleur des questions', 'color', {def: '#ffe08a'}), C('aColor', 'Couleur des réponses', 'color', {def: '#bfe8b5'})],
            sample: sampleKey},
        swimlane: {icon: '🏊', label: 'Logigramme à couloirs (qui fait quoi)', group: 'Liens', render: swimlane, noLegend: true, vector: true, noCrit: true,
            help: 'Un logigramme rangé en couloirs : un couloir par personne ou service (moi, la mairie, les archives), chaque étape dans le couloir de qui la fait. On voit tout de suite qui attend qui.',
            grids: [{key: 'lanes', label: 'Les couloirs', cols: [C('name', SENS('Nom', 'surname')), C('color', 'Couleur', 'color')]}, NODES_GRID('Les étapes', [C('lane', SENS('Couloir', 'lane'))]), EDGES_GRID()],
            options: [C('lanesDir', 'Couloirs', 'select', {choices: [['h', 'Couchés (le temps va vers la droite)'], ['v', 'Debout (le temps descend)']], def: 'h'}), BRIDGES, GAP, BOXW, EDGEW, EDGEC],
            sample: sampleLanes},
        metro: {icon: '🚇', label: 'Plan de métro (lignes et arrêts)', group: 'Liens', render: metro, noLegend: true, vector: true, noCrit: true,
            help: 'Comme un plan de métro : une ligne de couleur par famille (ou par personne), ses arrêts dans l’ordre (les lieux où elle a vécu). Un lieu partagé par deux familles devient une correspondance. Glisse les arrêts pour arranger le plan.',
            grids: [{key: 'lines', label: 'Les lignes', cols: [C('name', 'Nom de la ligne'), C('color', 'Couleur', 'color')]}, {key: 'rows', label: 'Les arrêts (dans l’ordre, ligne par ligne)', cols: [C('line', 'Ligne'), C('stop', 'Arrêt (lieu)'), C('date', 'Date'), C('note', 'Note')]}],
            options: [C('lineW', 'Épaisseur des lignes', 'range', {min: 2, max: 20, def: 7}), C('spacing', 'Espace entre les arrêts', 'range', {unit: '%', min: 40, max: 300, step: 10, def: 100}),
                C('labels', 'Noms des arrêts', 'select', {choices: [['', 'Automatique'], ['flat', 'Droits'], ['tilt', 'Penchés']], def: ''}), C('dates', 'Écrire les dates', 'check', {def: true})],
            sample: sampleMetro},
        fishbone: {icon: '🐟', label: 'Arête de poisson (causes d’un problème)', group: 'Liens', render: fishbone, noLegend: true, vector: true, noCrit: true,
            help: 'Le diagramme d’Ishikawa : le problème à la tête du poisson, ses causes rangées en grandes familles sur les arêtes (lieu, date, nom, archives…). Pour faire le tour d’un blocage avant de chercher ailleurs.',
            grids: [{key: 'rows', label: 'Les causes', cols: [C('category', 'Famille de causes'), C('cause', 'Cause'), C('detail', 'Détail'), C('color', 'Couleur', 'color')]}],
            options: [C('effect', 'Le problème (tête du poisson)'), C('headColor', 'Couleur de la tête', 'color', {def: '#ffd0c4'})],
            sample: sampleFish},
        cycle: {icon: '🔁', label: 'Cycle (étapes qui reviennent)', group: 'Liens', render: cycle, noLegend: true, vector: true, noCrit: true,
            help: 'Des étapes en rond : la dernière ramène à la première. Pour une méthode qu’on répète (chercher, lire, comparer, conclure…) ou les saisons d’une vie de ferme.',
            grids: [{key: 'rows', label: 'Les étapes (dans l’ordre)', cols: [C('name', 'Étape'), C('detail', 'Détail'), C('color', 'Couleur', 'color')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['boxes', 'Cases'], ['ring', 'Pastilles arrondies']], def: 'boxes'}), C('ccw', 'Dans l’autre sens', 'check'), C('numbers', 'Numéroter les étapes', 'check', {def: true}),
                C('details', 'Écrire les détails', 'check', {def: true}), C('center', 'Texte au centre'), C('arrowColor', 'Couleur des flèches', 'color', {def: '#5b6472'})],
            sample: sampleCycle},
        statechart: {icon: '🚦', label: 'Diagramme d’états', group: 'Liens', render: statechart, noLegend: true, follow: true, vector: true, noCrit: true,
            help: 'Les états d’une chose (une fiche : à chercher, trouvé, vérifié, prouvé) et ce qui la fait passer de l’un à l’autre (un acte trouvé, un doute). Le point noir : le début ; le rond cerclé : la fin.',
            grids: [{key: 'nodes', label: 'Les états', cols: [C('name', 'Nom (unique)'), C('sort', 'Sorte', 'select', {choices: [['state', '▢ État'], ['start', '● Début'], ['end', '◉ Fin']]}), C('text', 'Texte'), C('color', 'Couleur', 'color')]}, EDGES_GRID('Les passages', 'Ce qui fait passer')],
            options: [DIR_OPT('lr'), BRIDGES, GAP, BOXW, EDGEW, EDGEC, C('pale', 'Couleurs pâles', 'check', {def: true})],
            sample: sampleStates},
        probtree: {icon: '🎲', label: 'Arbre de possibilités en %', group: 'Liens', render: probtree, noLegend: true, follow: true, vector: true, noCrit: true,
            help: 'Chaque branche a sa chance en % ; les chances se multiplient en descendant (60 % puis 70 % → 42 %). Pour peser des hypothèses : d’où vient un ancêtre, qui sont ses parents. Les branches d’un même point devraient faire 100 % : sinon ⚠.',
            grids: [{key: 'rows', label: 'Les branches', cols: [C('from', 'Depuis (vide = le départ)'), C('name', 'Nom (unique)'), C('prob', 'Chance', 'number', {unit: '%'}), C('color', 'Couleur', 'color')]}],
            options: [C('root', 'Nom du départ'), C('cum', 'Écrire le produit des chances', 'select', {choices: [['leaves', 'Au bout des branches'], ['all', 'Partout'], ['none', 'Nulle part']], def: 'leaves'}),
                C('decimals', 'Chiffres après la virgule', 'range', {min: 0, max: 2, def: 1}), DIR_OPT('lr'), GAP, BOXW, C('rootColor', 'Couleur du départ', 'color', {def: '#ffe08a'})],
            sample: sampleProb},
        wall: {icon: '📌', label: 'Mur d’enquête (cartes et fils rouges)', group: 'Liens', render: wall, noLegend: true, vector: true, noCrit: true,
            help: 'Comme au commissariat : des cartes épinglées (photo, note, document, lieu, personne) et des fils rouges entre elles. Pour poser à plat une énigme de famille. Glisse les cartes ; « ↺ Ranger tout seul » les remet en ordre.',
            grids: [{key: 'nodes', label: 'Les cartes', cols: [C('name', 'Nom (unique)'), C('sort', 'Sorte', 'select', {choices: [['photo', '🖼 Photo'], ['note', '🗒 Note'], ['document', '📄 Document'], ['lieu', '🏠 Lieu'], ['personne', '👤 Personne']]}), C('text', 'Texte'), C('img', 'Image'), C('color', 'Couleur', 'color')]},
                {key: 'edges', label: 'Les fils', cols: [C('from', 'De'), C('to', 'Vers'), C('label', 'Étiquette'), C('color', 'Couleur', 'color')]}],
            options: [C('board', 'Couleur du panneau', 'color', {def: '#b98a55'}), C('string', 'Couleur des fils', 'color', {def: '#d0182b'}), C('pin', 'Couleur des punaises', 'color', {def: '#e53935'})],
            sample: sampleWall},
        matrix2x2: {icon: '⊞', label: 'Tableau 2 × 2 (deux critères)', group: 'Liens', render: matrix2x2, noLegend: true, vector: true, noCrit: true,
            help: 'Chaque élément placé selon deux critères (facile à faire, intéressant) : quatre cases, « à faire d’abord » en haut à droite. Glisse les points dans l’aperçu, ou écris leurs notes de 0 à 100.',
            grids: [{key: 'rows', label: 'Les éléments', cols: [C('name', SENS('Nom', 'surname')), C('x', 'Critère →  (0 à 100)', 'number'), C('y', 'Critère ↑  (0 à 100)', 'number'), C('color', 'Couleur', 'color')]}],
            options: [C('xLabel', 'Critère → (en bas)'), C('yLabel', 'Critère ↑ (à gauche)'), C('q1', 'Case en haut à droite'), C('q2', 'Case en haut à gauche'), C('q3', 'Case en bas à droite'), C('q4', 'Case en bas à gauche'),
                C('q1Color', 'Couleur en haut à droite', 'color', {def: '#d9f2d0'}), C('q2Color', 'Couleur en haut à gauche', 'color', {def: '#fff1b8'}), C('q3Color', 'Couleur en bas à droite', 'color', {def: '#ffe0d6'}), C('q4Color', 'Couleur en bas à gauche', 'color', {def: '#e6e9ef'}),
                C('height', 'Taille du carré (0 = automatique)', 'range', {unit: 'px', min: 0, max: 1600, step: 10, def: 0})],
            sample: sampleMatrix},
        splitline: {icon: '🌿', label: 'Frise qui se divise et se rejoint', group: 'Liens', render: splitline, noLegend: true, vector: true, noCrit: true,
            help: 'Une frise dont les branches se séparent (une famille part pour la ville) et se retrouvent (deux cousins se marient). Chaque branche : un début, une fin, d’où elle sort, où elle rejoint ; des moments posés dessus.',
            grids: [{key: 'rows', label: 'Les branches', cols: [C('name', 'Nom (unique)'), C('start', 'Début (année)'), C('end', 'Fin (année)'), C('parent', 'Sort de (branche)'), C('join', 'Rejoint (branche)'), C('color', 'Couleur', 'color')]},
                {key: 'events', label: 'Les moments', cols: [C('branch', 'Branche'), C('date', 'Date'), C('text', 'Ce qui s’est passé')]}],
            options: [C('bandW', 'Épaisseur des branches', 'range', {min: 3, max: 30, def: 10}), C('laneH', 'Espace entre les branches', 'range', {unit: '%', min: 50, max: 300, step: 10, def: 100})],
            sample: sampleSplit},
        critpath: {icon: '⏱', label: 'Chemin critique (tâches et durées)', group: 'Liens', render: critpath, legend: 'bottom', vector: true, noCrit: true,
            help: 'Des tâches, leur durée et après quelles autres elles peuvent commencer : le calcul trouve la durée totale et le chemin critique (en rouge, sans aucune marge). Pour un livre de famille, une cousinade, une visite aux archives.',
            grids: [{key: 'rows', label: 'Les tâches', cols: [C('name', 'Nom (unique)'), C('duration', 'Durée', 'number'), C('after', 'Après (noms, séparés par des virgules)'), C('color', 'Couleur', 'color')]}],
            options: [C('view', 'Présentation', 'select', {choices: [['net', 'Réseau (cases et flèches)'], ['bars', 'Barres dans le temps']], def: 'net'}), C('unit', 'Unité', 'select', {choices: [['days', 'jours'], ['weeks', 'semaines'], ['months', 'mois']], def: 'days'}), C('unitFree', 'Autre unité (écrite)'),
                C('critColor', 'Couleur du chemin critique', 'color', {def: '#d62828'}), DIR_OPT('lr'), BRIDGES, GAP, EDGEW],
            sample: sampleCrit},
    };
    Object.entries(PRESETS).forEach(([k, l]) => { NEW[k].presets = l; });
    Object.keys(NEW).forEach(k => { NEW[k].app = appOf(k); });
    // ce qui se glisse à la main dans l'aperçu (places en unités du dessin) ; le tableau 2 × 2 écrit ses notes ; les couloirs gardent leur couloir
    const DRAG = new Set(['flowdecision', 'dichokey', 'swimlane', 'statechart', 'probtree', 'critpath', 'wall', 'metro', 'matrix2x2']);
    NEW.matrix2x2.lgDrop = (spec, id, x, y, root) => { const L = +root.dataset.lgMx, Tp = +root.dataset.lgMy, S0 = +root.dataset.lgMs, r = spec.rows?.[Number(id)]; if (!r || !S0) return;
        r.x = String(Math.round(clamp((x - L) / S0 * 100, 0, 100))); r.y = String(Math.round(clamp((1 - (y - Tp) / S0) * 100, 0, 100))); };
    NEW.matrix2x2.lgReset = spec => { (spec.rows || []).forEach(r => { if (r && typeof r === 'object') { r.x = '50'; r.y = '50'; } }); };
    NEW.critpath.lgSkip = spec => spec.o?.view === 'bars';
    NEW.dichokey.lgSkip = spec => spec.o?.view === 'list';
    for (const [k, kind] of Object.entries(NEW)) { kind.afterDraw = afterDraw; if (!K[k]) K[k] = kind; }

    /* ═════════════════════ Dans l'aperçu : glisser, ranger, zoom, suivre le chemin ═════════════════════ */
    const isKiosk = () => typeof document !== 'undefined' && (document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST);
    const VIEW = new WeakMap(); // par fenêtre de l'éditeur : {zoom, follow: {path: [ids], edges: [i]} | null}
    const viewOf = key => { let v = VIEW.get(key); if (!v) { v = {zoom: 1, follow: null}; VIEW.set(key, v); } return v; };
    function css() {
        if (typeof document === 'undefined' || document.getElementById('lgq-css')) return;
        const st = document.createElement('style'); st.id = 'lgq-css'; st.textContent = `
.lgq-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px;font-size:13px}
.lgq-bar .lgq-sp{flex:1 1 auto}
.lgq-bar .lgq-zoomv{min-width:3.6em;text-align:center;font-variant-numeric:tabular-nums}
.lgq-hint{margin:0 0 6px;font-size:12px;color:var(--muted,#6d6d6d)}
.lgq-zoom{overflow:auto;max-width:100%}
.lgq-zoom > svg{display:block;height:auto}
.lgq-follow{border:2px solid #080808;background:#fff;color:#080808;box-shadow:var(--shadow-small,4px 4px 0 rgba(5,93,255,.28));padding:8px 10px;margin:0 0 10px;display:grid;gap:6px}
.lgq-follow b{font-size:14px}
.lgq-follow .lgq-ans{display:flex;flex-wrap:wrap;gap:6px}
.lgq-follow .lgq-path{font-size:12px;color:var(--muted,#6d6d6d);overflow-wrap:anywhere}
:root[data-theme="dark"] .lgq-follow{border-color:#e8e8e8;background:#242424;color:#e8e8e8}
:root[data-theme="dark"] .lgq-follow .lgq-path{color:#b5b5b5}
svg.lgq-following [data-lg-node]:not(.lgq-on){opacity:.32}
svg.lgq-following [data-lg-edge]:not(.lgq-on),svg.lgq-following [data-lg-elab]:not(.lgq-on){opacity:.2}
svg [data-lg-edge].lgq-on path{stroke:#ff6a00 !important;stroke-width:4px}
svg [data-lg-edge].lgq-on polygon{fill:#ff6a00 !important}
svg [data-lg-node].lgq-cur > :nth-child(2):not(text){stroke:#ff6a00 !important;stroke-width:4px}
svg [data-lg-drag]{cursor:grab}
svg [data-lg-drag].lgq-dragging{cursor:grabbing;opacity:.85}
.lgq-imgcell{display:flex;gap:4px;align-items:center;min-width:6.5em}
.lgq-imgcell img{width:28px;height:28px;object-fit:contain;border:1px solid var(--line-color,#d6d6d6);background:#fff}
.lgq-imgcell .lgq-emo{font-size:20px;min-width:28px;text-align:center}
.lgq-imgdlg{width:min(760px,96vw)}
.lgq-imgdlg .lgq-imgtools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px}
.lgq-imgdlg .lgq-imgtools input[type=search]{flex:1 1 160px;min-width:0}
.lgq-imggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;max-height:min(56vh,460px);overflow:auto}
.lgq-imggrid button{border:2px solid var(--ink,#080808);background:var(--card-bg,#fff);color:var(--ink,#080808);padding:4px;display:grid;gap:2px;justify-items:center;font-size:11px;cursor:pointer;min-width:0}
.lgq-imggrid button:hover,.lgq-imggrid button:focus-visible{box-shadow:var(--shadow-small,4px 4px 0 rgba(5,93,255,.28))}
.lgq-imggrid img{width:64px;height:48px;object-fit:contain;background:#fff}
.lgq-imggrid span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
`; document.head.appendChild(st);
    }
    const T_ = s => i18n(s);
    function afterDraw(prev, api) {
        if (typeof document === 'undefined' || !prev) return;
        css();
        const spec = api.spec(), kind = K[spec?.kind]; if (!kind) return;
        const sv = prev.querySelector('svg'), root = sv?.querySelector('[data-lg-root]'), dlg = prev.closest('.h-dg-dlg') || prev, V = viewOf(dlg);
        if (!sv) return;
        // le zoom : le dessin dans une boîte qui défile
        let box = prev.querySelector(':scope > .lgq-zoom'); if (!box) { box = document.createElement('div'); box.className = 'lgq-zoom'; sv.before(box); box.appendChild(sv); }
        const applyZoom = () => { sv.style.width = `${Math.round(V.zoom * 100)}%`; sv.style.maxWidth = V.zoom > 1 ? 'none' : '100%'; const z = prev.querySelector('[data-lg-zv]'); if (z) z.textContent = `${Math.round(V.zoom * 100)} %`; };
        const ro = isKiosk(), canDrag = !ro && DRAG.has(spec.kind) && root && !kind.lgSkip?.(spec), canFollow = kind.follow && root && !kind.lgSkip?.(spec);
        prev.querySelectorAll(':scope > .lgq-bar, :scope > .lgq-follow, :scope > .lgq-hint').forEach(x => x.remove());
        const bar = document.createElement('div'); bar.className = 'lgq-bar';
        bar.innerHTML = `${canFollow ? `<button type="button" class="button small${V.follow ? '' : ' secondary'}" data-lg-follow aria-pressed="${V.follow ? 'true' : 'false'}">${esc(T_('🧭 Suivre le chemin'))}</button>` : ''}`
            + `${canDrag ? `<button type="button" class="button small secondary" data-lg-auto title="${esc(T_('Remettre chaque case à sa place automatique'))}">${esc(T_('↺ Ranger tout seul'))}</button>` : ''}`
            + `<span class="lgq-sp"></span><button type="button" class="button small secondary" data-lg-z="-" aria-label="${esc(T_('Zoom arrière'))}">−</button><span class="lgq-zoomv" data-lg-zv></span><button type="button" class="button small secondary" data-lg-z="+" aria-label="${esc(T_('Zoom avant'))}">＋</button><button type="button" class="button small secondary" data-lg-z="1">${esc(T_('Ajusté'))}</button>`;
        box.before(bar);
        if (canDrag && !V.follow) { const h = document.createElement('p'); h.className = 'lgq-hint'; h.textContent = T_(spec.kind === 'matrix2x2' ? 'Glisse un point pour changer ses notes.' : 'Glisse les cases pour les déplacer : les flèches suivent.'); box.before(h); }
        applyZoom();
        bar.addEventListener('click', e => {
            const z = e.target.closest('[data-lg-z]'); if (z) { const v = z.dataset.lgZ; V.zoom = v === '1' ? 1 : clamp(Math.round((V.zoom * (v === '+' ? 1.25 : .8)) * 100) / 100, .4, 4); applyZoom(); return; }
            if (e.target.closest('[data-lg-follow]')) { V.follow = V.follow ? null : {path: [], edges: []}; api.redraw(); return; }
            if (e.target.closest('[data-lg-auto]')) {
                const s = api.spec(), before = JSON.stringify({pos: s.o?.pos, rows: s.rows});
                if (kind.lgReset) kind.lgReset(s); else if (s.o) delete s.o.pos;
                api.changed(); repaintPane(prev, s);
                A()?.undoToast?.(T_('Cases rangées toutes seules.'), {icon: '↺', undo: () => { const b = JSON.parse(before), s2 = api.spec(); s2.o = s2.o || {}; if (b.pos) s2.o.pos = b.pos; else delete s2.o.pos; if (b.rows) s2.rows = b.rows; api.changed(); repaintPane(prev, s2); }});
            }
        });
        if (canFollow && V.follow) follow(prev, sv, V, api);
        if (canDrag && !V.follow) drag(prev, sv, root, kind, api);
    }
    /** l'onglet ouvert de l'éditeur, redessiné (les tableaux suivent les changements faits dans l'aperçu) */
    const repaintPane = prev => { const dlg = prev.closest('.h-dg-dlg'); const b = dlg?.querySelector('[data-dg-tab].is-active'); if (b && (b.dataset.dgTab === 'data' || b.dataset.dgTab === 'opts')) { const pane = dlg.querySelector('.h-dg-pane'), y = pane?.scrollTop || 0; b.click(); if (pane) pane.scrollTop = y; } };
    function drag(prev, sv, root, kind, api) {
        const s0 = Number(root.dataset.lgS) || 1;
        root.querySelectorAll('[data-lg-drag]').forEach(g => {
            g.style.touchAction = 'none';
            let d = null;
            g.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); const m = root.getScreenCTM(); d = {x0: e.clientX, y0: e.clientY, k: m && m.a ? 1 / m.a : 1 / s0, moved: false}; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
            g.addEventListener('pointermove', e => { if (!d) return; const dx = (e.clientX - d.x0) * d.k, dy = (e.clientY - d.y0) * d.k; if (Math.abs(dx) + Math.abs(dy) > 2) { d.moved = true; g.classList.add('lgq-dragging'); } g.setAttribute('transform', `translate(${r2(dx)} ${r2(dy)})`); });
            const end = e => { if (!d) return; const dd = d; d = null; g.classList.remove('lgq-dragging'); if (!dd.moved) { g.removeAttribute('transform'); return; }
                const x = r1(Number(g.dataset.lgX) + (e.clientX - dd.x0) * dd.k), y = r1(Number(g.dataset.lgY) + (e.clientY - dd.y0) * dd.k), s = api.spec(), id = g.dataset.lgDrag;
                if (kind.lgDrop) kind.lgDrop(s, id, x, y, root); else { s.o = s.o || {}; const pos = s.o.pos && typeof s.o.pos === 'object' && !Array.isArray(s.o.pos) ? {...s.o.pos} : {};
                    // la première case glissée : toutes les autres gardent leur place d'avant (le dessin ne saute pas)
                    root.querySelectorAll('[data-lg-drag]').forEach(o => { if (!pos[o.dataset.lgDrag]) pos[o.dataset.lgDrag] = [Number(o.dataset.lgX), Number(o.dataset.lgY)]; });
                    pos[id] = [x, y]; s.o.pos = pos; }
                api.changed(); if (kind.lgDrop) repaintPane(prev, s); };
            g.addEventListener('pointerup', end); g.addEventListener('pointercancel', () => { d = null; g.removeAttribute('transform'); g.classList.remove('lgq-dragging'); });
        });
    }
    /** 🧭 suivre le chemin : on part du début, on clique une réponse, le chemin s'allume */
    function follow(prev, sv, V, api) {
        const nodes = [...sv.querySelectorAll('[data-lg-node]')], edges = [...sv.querySelectorAll('[data-lg-edge]')], F2 = V.follow;
        const inc = new Set(edges.map(e => e.dataset.lgTo)), nodeOf = id => nodes.find(n => n.dataset.lgNode === id);
        if (!F2.path.length) { const st = nodes.find(n => n.dataset.lgShape === 'pill' && !inc.has(n.dataset.lgNode)) || nodes.find(n => n.dataset.lgShape === 'dot') || nodes.find(n => !inc.has(n.dataset.lgNode) && n.dataset.lgShape !== 'note') || nodes[0]; if (st) F2.path = [st.dataset.lgNode]; }
        const cur = F2.path[F2.path.length - 1], outs = edges.filter(e => e.dataset.lgFrom === cur && nodeOf(e.dataset.lgTo)?.dataset.lgShape !== 'note');
        sv.classList.add('lgq-following');
        F2.path.forEach(id => nodeOf(id)?.classList.add('lgq-on')); nodeOf(cur)?.classList.add('lgq-cur');
        F2.edges.forEach(i => { sv.querySelector(`[data-lg-edge="${i}"]`)?.classList.add('lgq-on'); sv.querySelector(`[data-lg-elab="${i}"]`)?.classList.add('lgq-on'); });
        const panel = document.createElement('div'); panel.className = 'lgq-follow'; panel.setAttribute('aria-live', 'polite');
        const txt = n => n?.dataset.lgText || n?.dataset.lgNode || '';
        panel.innerHTML = `<b>${esc(txt(nodeOf(cur)))}</b>${outs.length ? `<div class="lgq-ans">${outs.map(e => `<button type="button" class="button small" data-lg-go="${e.dataset.lgEdge}">${esc(e.dataset.lgLabel || txt(nodeOf(e.dataset.lgTo)))} →</button>`).join('')}</div>` : `<span>${esc(T_('✓ Arrivé au bout du chemin.'))}</span>`}`
            + `<div class="lgq-ans">${F2.path.length > 1 ? `<button type="button" class="button small secondary" data-lg-back>${esc(T_('↶ Retour'))}</button>` : ''}<button type="button" class="button small secondary" data-lg-restart>${esc(T_('⟲ Recommencer'))}</button><button type="button" class="button small secondary" data-lg-quit>${esc(T_('✕ Quitter'))}</button></div>`
            + (F2.path.length > 1 ? `<span class="lgq-path">${esc(F2.path.map(id => txt(nodeOf(id))).join(' → '))}</span>` : '');
        prev.querySelector('.lgq-zoom')?.before(panel);
        const go = i => { const e = edges.find(x => x.dataset.lgEdge === String(i)); if (!e || e.dataset.lgFrom !== cur) return; F2.path.push(e.dataset.lgTo); F2.edges.push(Number(i)); api.redraw(); };
        panel.addEventListener('click', e => { const b = e.target.closest('[data-lg-go]'); if (b) return go(b.dataset.lgGo);
            if (e.target.closest('[data-lg-back]')) { F2.path.pop(); F2.edges.pop(); api.redraw(); } if (e.target.closest('[data-lg-restart]')) { F2.path = []; F2.edges = []; api.redraw(); } if (e.target.closest('[data-lg-quit]')) { V.follow = null; api.redraw(); } });
        sv.addEventListener('click', e => { const l = e.target.closest('[data-lg-elab], [data-lg-edge]'); if (l) go(l.dataset.lgElab ?? l.dataset.lgEdge); });
    }

    /* ═════════════════════ L'onglet Données : la colonne « Image » (galeries, drapeaux, ordinateur) et les noms proposés ═════════════════════ */
    const SHRINK = 160;
    async function toDataUrl(src) {
        let url = String(src || '');
        if (!url.startsWith('data:')) { const r = await fetch(url, {credentials: 'same-origin'}); if (!r.ok) throw new Error(i18n('Image introuvable.')); const b = await r.blob(); url = await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = ko; fr.readAsDataURL(b); }); }
        try { const im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, SHRINK / Math.max(im.naturalWidth || SHRINK, im.naturalHeight || SHRINK)), w = Math.max(1, Math.round((im.naturalWidth || SHRINK) * k)), h = Math.max(1, Math.round((im.naturalHeight || SHRINK) * k));
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h); const out = cv.toDataURL('image/png'); if (IMG_OK.test(out)) return out; } catch (_) {}
        if (IMG_OK.test(url) && url.length < 600000) return url; throw new Error(i18n('Cette image ne peut pas être utilisée.'));
    }
    /** la fenêtre « Choisir une image » : les galeries de l'app (drapeaux livrés, packs installés) ou un fichier de l'ordinateur → data: (ou '' = sans image) */
    function chooseImage() {
        css(); // (la grille d'images a ses propres règles : posées même quand la fenêtre est ouverte sans passer par le panneau des données)
        return new Promise(res => {
            const G = ext.enquetePhotoGalleries, fams = G ? (G.families || G.KEYS || []).filter(k => G.FAMILIES?.[k]) : [];
            const dlg = document.createElement('dialog'); dlg.className = 'modal h-modal lgq-imgdlg';
            dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T_('IMAGE'))}</span><h2>${esc(T_('🖼 Choisir une image'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T_('Fermer'))}">×</button></div>
                <div class="lgq-imgtools">${fams.length ? `<select data-lg-fam aria-label="${esc(T_('Galerie'))}">${fams.map(k => `<option value="${esc(k)}">${esc(G.FAMILIES[k].icon || '')} ${esc(T_(G.FAMILIES[k].title || k))}</option>`).join('')}</select><input type="search" data-lg-q placeholder="${esc(T_('Chercher (France, Bretagne…)'))}" aria-label="${esc(T_('Chercher'))}">` : `<span class="muted">${esc(T_('Les galeries ne sont pas chargées.'))}</span>`}
                <label class="button small secondary">${esc(T_('📁 De mon ordinateur'))}<input type="file" accept="image/*" data-lg-file hidden></label><button type="button" class="button small secondary" data-lg-none>${esc(T_('✕ Sans image'))}</button></div>
                <div class="lgq-imggrid" data-lg-grid aria-live="polite"></div><p class="muted" data-lg-msg></p>`;
            document.body.appendChild(dlg);
            let rows = [], done = false; const grid = dlg.querySelector('[data-lg-grid]'), msg = dlg.querySelector('[data-lg-msg]');
            const finish = v => { if (done) return; done = true; try { dlg.close(); } catch (_) {} dlg.remove(); res(v); };
            const paint = () => { const q = fold(dlg.querySelector('[data-lg-q]')?.value || ''); const list = rows.filter(r => !q || fold(`${r.name} ${r.place || ''}`).includes(q)).slice(0, 160);
                grid.innerHTML = list.map(r => `<button type="button" data-lg-src="${esc(r.src)}" title="${esc(r.name)}"><img src="${esc(r.src)}" alt="" loading="lazy"><span>${esc(r.name)}</span></button>`).join('');
                msg.textContent = list.length ? '' : T_('Rien ici : installe d’autres images dans 🔎 Enquête photo → 🖼 Galeries, ou prends une image de ton ordinateur.'); };
            const load = async () => { const k = dlg.querySelector('[data-lg-fam]')?.value; if (!k) return; grid.innerHTML = ''; msg.textContent = T_('Chargement…');
                try { const d = await G.load(k); rows = (d?.rows || []).filter(r => r && typeof r.src === 'string' && (r.src.startsWith('data:image/') || /^assets\//.test(r.src))); } catch (_) { rows = []; } paint(); };
            dlg.addEventListener('click', async e => { if (e.target.closest('[data-x]')) return finish(null); if (e.target.closest('[data-lg-none]')) return finish('');
                const b = e.target.closest('[data-lg-src]'); if (b) { try { finish(await toDataUrl(b.dataset.lgSrc)); } catch (err) { msg.textContent = '⚠️ ' + (err.message || err); } } });
            dlg.querySelector('[data-lg-fam]')?.addEventListener('change', load); dlg.querySelector('[data-lg-q]')?.addEventListener('input', paint);
            dlg.querySelector('[data-lg-file]').addEventListener('change', async e => { const f = e.target.files?.[0]; if (!f) return; try { const url = await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = ko; fr.readAsDataURL(f); }); finish(await toDataUrl(url)); } catch (err) { msg.textContent = '⚠️ ' + (err.message || err); } });
            dlg.addEventListener('close', () => finish(null));
            dlg.showModal(); load();
        });
    }
    function dataPane(pane, api) {
        css();
        const spec = api.spec(), kind = K[spec?.kind]; if (!kind) return;
        kind.grids.forEach((g, gi) => {
            // une image dans une case : la vignette, « 🖼 » pour choisir, « ✕ » pour enlever (le texte data: reste caché)
            pane.querySelectorAll(`input[data-g="${gi}"][data-k="img"]`).forEach(inp => {
                if (inp.dataset.lgImg) return; inp.dataset.lgImg = '1';
                const cell = document.createElement('span'); cell.className = 'lgq-imgcell';
                const show = () => { const im = imgOf(inp.value); cell.innerHTML = (im?.url ? `<img src="${esc(im.url)}" alt="">` : im?.emoji ? `<span class="lgq-emo">${esc(im.emoji)}</span>` : '')
                    + `<button type="button" class="button small secondary" data-lg-pick title="${esc(T_('Choisir une image (galeries, drapeaux, ordinateur)'))}">🖼</button>${im ? `<button type="button" class="button small secondary" data-lg-noimg title="${esc(T_('Enlever l’image'))}" aria-label="${esc(T_('Enlever l’image'))}">✕</button>` : ''}`; };
                const set = v => { inp.value = v; const row = api.spec()?.[g.key]?.[Number(inp.dataset.r)]; if (row) row.img = v; show(); api.changed(); };
                if (IMG_OK.test(inp.value)) { inp.type = 'hidden'; } else { inp.placeholder = T_('emoji'); inp.size = 4; }
                inp.after(cell); show();
                cell.addEventListener('click', async e => { if (e.target.closest('[data-lg-noimg]')) { const old = inp.value; set(''); inp.type = 'text'; A()?.undoToast?.(T_('Image enlevée.'), {icon: '🖼', undo: () => { set(old); if (IMG_OK.test(old)) inp.type = 'hidden'; }}); return; }
                    if (e.target.closest('[data-lg-pick]')) { const v = await chooseImage(); if (v === null) return; set(v); inp.type = v ? 'hidden' : 'text'; } });
            });
            // « De », « Vers », « Couloir », « Sort de »… : les noms déjà écrits sont proposés
            const names = g.key === 'edges' ? (spec.nodes || []).map(r => str(r?.name, 80)) : [];
            const lanes = (spec.lanes || []).map(r => str(r?.name, 60)), branches = (spec.rows || []).map(r => str(r?.name, 80));
            const attach = (k, list, id) => { const l = [...new Set(list.filter(Boolean))]; if (!l.length) return; let dl = pane.querySelector('#' + id); if (!dl) { dl = document.createElement('datalist'); dl.id = id; pane.appendChild(dl); } dl.innerHTML = l.map(v => `<option value="${esc(v)}"></option>`).join(''); pane.querySelectorAll(`input[data-g="${gi}"][data-k="${k}"]`).forEach(i => i.setAttribute('list', id)); };
            if (g.key === 'edges') { attach('from', names, 'lgq-dl-n'); attach('to', names, 'lgq-dl-n'); }
            if (g.key === 'nodes') attach('lane', lanes, 'lgq-dl-l');
            if (spec.kind === 'splitline' && g.key === 'rows') { attach('parent', branches, 'lgq-dl-b'); attach('join', branches, 'lgq-dl-b'); }
            if (spec.kind === 'splitline' && g.key === 'events') attach('branch', branches, 'lgq-dl-b');
            if (spec.kind === 'probtree') attach('from', branches, 'lgq-dl-b');
            if (spec.kind === 'metro' && g.key === 'rows') attach('line', (spec.lines || []).map(r => str(r?.name, 60)), 'lgq-dl-l');
        });
    }
    Object.values(NEW).forEach(k => { k.dataPane = dataPane; });

    /* ═════════════════════ 💬 « Je veux représenter… » : les mots qui mènent à ces dessins ═════════════════════ */
    ext.diagramAssistantWords = [...(ext.diagramAssistantWords || []),
        {rx: /filiation|prouver/, kind: 'flowdecision', preset: 'filiation', reason: 'Un arbre de décision : quel document prouve la filiation.'},
        {rx: /ecriture ancienne|paleograph|dechiffr/, kind: 'flowdecision', preset: 'ecriture', reason: 'Un arbre de décision : reconnaître l’écriture d’un acte.'},
        {rx: /langue d.?un acte|latin|occitan|patois/, kind: 'flowdecision', preset: 'langue', reason: 'Un arbre de décision : la langue d’un acte.'},
        {rx: /arbre de decision|logigramme|organigramme de decision|ou chercher (un|l) acte|quel(le)? (archive|document)|que faire (si|quand)|marche a suivre|si oui|oui ou non/, kind: 'flowdecision', reason: 'Un arbre de décision : des questions Oui / Non qui mènent à la bonne action.'},
        {rx: /cle de determination|identifier|reconnaitre (un|une|le|la)|deux choix/, kind: 'dichokey', reason: 'Une clé de détermination : des questions à deux choix jusqu’à la réponse.'},
        {rx: /couloir|qui fait quoi|etapes? d.?une demande|demande aux archives|procedure/, kind: 'swimlane', reason: 'Un logigramme à couloirs : chaque étape chez qui la fait.'},
        {rx: /metro|lignes? de (bus|train)|demenagements? (des|de la) famille|trajets? (des|de la) famille/, kind: 'metro', reason: 'Un plan de métro : une ligne par famille, ses lieux dans l’ordre.'},
        {rx: /arete de poisson|ishikawa|causes? (d.?un|du) (probleme|blocage)|pourquoi je ne trouve|introuvable|blocage/, kind: 'fishbone', reason: 'Une arête de poisson : les causes d’un blocage rangées par famille.'},
        {rx: /\bcycle|en boucle|qui revient|recommence/, kind: 'cycle', reason: 'Un cycle : des étapes qui reviennent au début.'},
        {rx: /diagramme d.?etats?|\betats? d.?une|statut|passe de .+ a /, kind: 'statechart', reason: 'Un diagramme d’états : ce qui fait passer d’un état à l’autre.'},
        {rx: /probabilit|chances?|pourcentage.*hypoth|hypothes|possibilit/, kind: 'probtree', reason: 'Un arbre de possibilités : les chances se multiplient le long des branches.'},
        {rx: /mur d.?enquete|fils? rouges?|tableau d.?enquete|enigme|indices/, kind: 'wall', reason: 'Un mur d’enquête : des cartes épinglées reliées par des fils rouges.'},
        {rx: /2 ?x ?2|deux par deux|matrice|priorit|urgent|facile.*interessant|interessant.*facile/, kind: 'matrix2x2', reason: 'Un tableau 2 × 2 : chaque piste selon deux critères.'},
        {rx: /se divise|se rejoin|se separe|se retrouv|branches? (qui|de la famille)|frise.*branche/, kind: 'splitline', reason: 'Une frise qui se divise et se rejoint : les branches dans le temps.'},
        {rx: /chemin critique|planning|taches|durees?|delais?|calendrier de (travail|projet)|projet/, kind: 'critpath', reason: 'Le chemin critique : la durée totale et les tâches qui ne peuvent pas attendre.'},
    ];
    ext.diagramLogigramme = {KINDS: Object.keys(NEW), FLOW_PRESETS, PRESETS, layered, mixedLayout, router, routeEdges, cpm, probs, metroLayout, isYes, isNo, wrap, imgOf, flowGraph, keyGraph, chooseImage, toDataUrl, afterDraw, dataPane};
})();
