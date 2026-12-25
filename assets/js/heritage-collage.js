/* LCNDA — 🖼 Collage et planche de photos (Listes → 🛠️ Outils de modification → « 🖼 Collage et planche de photos »).
 * Des photos des Médias posées dans une grille ou un modèle tout prêt : « 👪 4 générations » (une lignée, de l'arrière-grand-parent
 * à l'enfant), « ◐ Avant / après », « 👧 La fratrie », « 💑 Un couple » ; cadres (aucun, trait, double, polaroïd), fond, espacement,
 * marges, légendes « nom + dates » tirées des fiches (ou écrites à la main), un titre, la police du sélecteur commun (les polices
 * d'écriture des ancêtres y sont aussi). Chaque case : zoom et cadrage (glisser dans l'aperçu).
 * Exports : PNG, JPG, PDF (la fenêtre d'export commune, copie possible dans les médias), « 📐 Améliorer dans l'atelier de mise en
 * page » (chaque photo un cadre, chaque légende un bloc de texte modifiable), « 📤 Envoyer vers… ».
 * 🔒 Jamais un vivant nommé dans ce qui sort : « Masquer les vivants » (coché au départ) retire le nom et les dates des personnes
 * vivantes, peut-être vivantes ou confidentielles (règles du serveur : collage_family → hidden, comme les cartes).
 * Projets : lib/outils_docs.php (kind « collage ») ; supprimer → « ↶ Annuler ». Les photos restent telles quelles dans les Médias.
 *   ext.openCollage({id?, medias?: [{id, filename, title}], onClose?}) ; ext.collageInternals = {cellsOf, layout, render, captionOf, TEMPLATES}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const F = () => window.LCNDA_FONTS;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const toast = (...a) => A().toast(...a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    const PREF = 'genealogie-collage'; // les derniers réglages (fond, cadre, espacement, police, masquer les vivants)
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(PREF, JSON.stringify({...prefs(), ...p})); } catch (_) {} };

    /* ═════ Les modèles : une grille de cases [colonne, rangée, largeur, hauteur] ═════ */
    const TEMPLATES = [
        {key: 'grid', icon: '▦', label: 'Grille'},
        {key: 'big2', icon: '◧', label: 'Une grande + 2'},
        {key: 'big3', icon: '⬒', label: 'Une grande + 3'},
        {key: 'strip', icon: '▭', label: 'Bande'},
        {key: 'gen4', icon: '👪', label: '4 générations', family: 'line', roles: ['Arrière-grand-parent', 'Grand-parent', 'Parent', 'Enfant']},
        {key: 'ba', icon: '◐', label: 'Avant / après', roles: ['Avant', 'Après']},
        {key: 'siblings', icon: '👧', label: 'La fratrie', family: 'siblings'},
        {key: 'couple', icon: '💑', label: 'Un couple', family: 'couple'},
    ];
    const PAPERS = {square: {label: 'Carré', mm: [210, 210]}, a4p: {label: 'A4 en hauteur', mm: [210, 297]}, a4l: {label: 'A4 en largeur', mm: [297, 210]}, wide: {label: 'Écran 16:9', mm: [297, 167]}};
    const FRAMES = [['none', 'Sans cadre'], ['line', 'Trait'], ['double', 'Double trait'], ['polaroid', 'Polaroïd']];
    /** les cases d'un modèle pour n photos → {cols, rows, cells: [[c, r, w, h]]} */
    function cellsOf(tpl, n, cols = 3, rows = 2) {
        const all = (c, r) => ({cols: c, rows: r, cells: Array.from({length: c * r}, (_, i) => [i % c, Math.floor(i / c), 1, 1])});
        if (tpl === 'big2') return {cols: 2, rows: 2, cells: [[0, 0, 1, 2], [1, 0, 1, 1], [1, 1, 1, 1]]};
        if (tpl === 'big3') return {cols: 3, rows: 3, cells: [[0, 0, 3, 2], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]]};
        if (tpl === 'strip') return all(clamp(n || 4, 2, 8), 1);
        if (tpl === 'gen4') return all(4, 1);
        if (tpl === 'ba' || tpl === 'couple') return all(2, 1);
        if (tpl === 'siblings') { const k = clamp(n || 3, 1, 24), c = k <= 4 ? k : Math.ceil(Math.sqrt(k)); const r = Math.ceil(k / c); return {cols: c, rows: r, cells: Array.from({length: k}, (_, i) => [i % c, Math.floor(i / c), 1, 1])}; }
        return all(clamp(cols, 1, 6), clamp(rows, 1, 6));
    }
    const defaults = () => { const p = prefs(); return {v: 1, tpl: 'grid', cols: 2, rows: 2, paper: p.paper || 'a4l', bg: p.bg || '#f7f3ea', gap: Number.isFinite(p.gap) ? p.gap : 18, margin: Number.isFinite(p.margin) ? p.margin : 36,
        frame: p.frame || 'line', frameColor: p.frameColor || '#1b1a1e', caption: p.caption !== false, capFont: p.capFont || 'georgia', capColor: p.capColor || '#1b1a1e', title: '', titleFont: p.titleFont || p.capFont || 'georgia',
        hide: p.hide !== false, side: 'father', root: null, slots: []}; };

    /** le texte sous une photo : écrit à la main, sinon nom + dates de la fiche, sinon le rôle (Avant, Après) ; rien pour un vivant si hide */
    function captionOf(slot, role, hide) {
        if (!slot) return role ? [T(role)] : [];
        if (hide && slot.hidden) return [];
        if (slot.caption) return String(slot.caption).split('\n').slice(0, 3);
        if (slot.personId && slot.name) return [slot.name, slot.years || ''].filter(Boolean);
        return role ? [T(role)] : [];
    }
    /** les rectangles des cases (pixels), dans le canevas W × H */
    function layout(C, W, H) {
        const s = W / 1000, m = C.margin * s, gap = C.gap * s, th = C.title ? 86 * s : 0;
        const n = C.slots.length, g = cellsOf(C.tpl, n, C.cols, C.rows);
        const ax = m, ay = m + th, aw = W - 2 * m, ah = H - 2 * m - th;
        const cw = (aw - (g.cols - 1) * gap) / g.cols, ch = (ah - (g.rows - 1) * gap) / g.rows;
        return {s, th, rects: g.cells.map(([c, r, w, h]) => ({x: ax + c * (cw + gap), y: ay + r * (ch + gap), w: w * cw + (w - 1) * gap, h: h * ch + (h - 1) * gap}))};
    }
    const imgs = new Map();
    const imgOf = (filename, redraw) => {
        if (!filename) return null;
        let o = imgs.get(filename);
        if (!o) { o = {img: new Image(), ok: false, waits: new Set()}; imgs.set(filename, o); o.img.onload = () => { o.ok = true; o.waits.forEach(f => f()); o.waits.clear(); }; o.img.src = mediaUrl(filename); }
        if (!o.ok && redraw) o.waits.add(redraw);
        return o.ok ? o.img : null;
    };
    const loadAll = C => Promise.all(C.slots.filter(x => x?.filename).map(x => new Promise(res => { if (imgOf(x.filename, res)) res(); setTimeout(res, 8000); })));
    const stackOf = k => F()?.stack?.(k) || 'Georgia,serif';
    function fitText(g, text, maxW, size, font, weight = '') { let sz = size; do { g.font = `${weight}${sz}px ${font}`; if (g.measureText(text).width <= maxW) break; sz -= 1; } while (sz > 8); return sz; }
    /** dessine le collage ; rend les rectangles (pour cliquer dans l'aperçu) */
    /* ═════ 🧩 Le fond du catalogue commun (app-fond-partout.js : même grille que la liseuse, la mise en page…) ═════
     * C.fond = « fond:<clé> » ou « perso:<id> » (C.fondP : la tuile recopiée, pour qu'elle voyage) ; sans C.fond, la couleur seule comme avant. */
    const FPc = () => window.LCNDA_FOND_PARTOUT || null;
    const fonds = new Map();
    /** le fond dessiné à la taille W × H (prêt, ou null : il se prépare et redraw() suivra) */
    function fondOf(C, W, H, redraw) {
        const FP = FPc(); if (!FP?.ok?.(C.fond)) return null;
        const key = `${C.fond}|${C.bg}|${Math.round(W)}x${Math.round(H)}`; let o = fonds.get(key);
        if (!o) {
            if (fonds.size > 12) fonds.clear();
            o = {cv: null, waits: new Set()}; fonds.set(key, o);
            const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(W)); cv.height = Math.max(1, Math.round(H));
            o.p = Promise.resolve(FP.draw(cv.getContext('2d'), cv.width, cv.height, C.fond, {base: /^#[0-9a-f]{6}$/i.test(C.bg) ? C.bg : '#ffffff', perso: C.fondP || null, k: W / 1000}))
                .then(() => { o.cv = cv; }).catch(() => { o.cv = null; }).finally(() => { o.waits.forEach(f => f()); o.waits.clear(); });
        }
        if (!o.cv && redraw) o.waits.add(redraw);
        return o.cv;
    }
    const fondReady = async (C, W, H) => { if (!FPc()?.ok?.(C.fond)) return; fondOf(C, W, H); await fonds.get(`${C.fond}|${C.bg}|${Math.round(W)}x${Math.round(H)}`)?.p; };
    function render(g, W, H, C, {hide = C.hide, sel = -1, editing = false, redraw = null, nobg = false} = {}) {
        const L = layout(C, W, H), s = L.s, tplDef = TEMPLATES.find(t => t.key === C.tpl) || TEMPLATES[0];
        g.save(); g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
        if (C.fond && !nobg) { const fc = fondOf(C, W, H, redraw); if (fc) g.drawImage(fc, 0, 0, W, H); } // 🧩 un fond du catalogue commun, par-dessus la couleur
        if (C.title) { g.fillStyle = C.capColor; g.textAlign = 'center'; g.textBaseline = 'middle'; const sz = fitText(g, C.title, W - 2 * C.margin * s, Math.round(46 * s), stackOf(C.titleFont)); g.font = `${sz}px ${stackOf(C.titleFont)}`; g.fillText(C.title, W / 2, C.margin * s + L.th / 2 - 6 * s); }
        const capFont = stackOf(C.capFont), out = [];
        L.rects.forEach((r, i) => {
            const slot = C.slots[i] || null, lines = C.caption ? captionOf(slot, tplDef.roles?.[i] || '', hide) : [];
            const capH = C.caption ? 58 * s : 0, pol = C.frame === 'polaroid', pad = pol ? Math.max(6 * s, Math.min(r.w, r.h) * 0.045) : 0;
            if (pol) { g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 10 * s; g.shadowOffsetY = 4 * s; g.fillStyle = '#ffffff'; g.fillRect(r.x, r.y, r.w, r.h); g.restore(); }
            const pr = {x: r.x + pad, y: r.y + pad, w: r.w - 2 * pad, h: Math.max(10, r.h - 2 * pad - capH)};
            const im = slot?.filename ? imgOf(slot.filename, redraw) : null;
            g.save(); g.beginPath(); g.rect(pr.x, pr.y, pr.w, pr.h); g.clip();
            if (im) {
                const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(pr.w / iw, pr.h / ih) * clamp(Number(slot.zoom) || 1, 1, 4), dw = iw * k, dh = ih * k;
                g.drawImage(im, pr.x + (pr.w - dw) / 2 + clamp(Number(slot.ox) || 0, -1, 1) * (dw - pr.w) / 2, pr.y + (pr.h - dh) / 2 + clamp(Number(slot.oy) || 0, -1, 1) * (dh - pr.h) / 2, dw, dh);
            } else { g.fillStyle = 'rgba(128,128,128,.18)'; g.fillRect(pr.x, pr.y, pr.w, pr.h); if (editing) { g.fillStyle = '#6b6b6b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(22 * s)}px system-ui,sans-serif`; g.fillText(slot?.filename ? '…' : T('＋ Photo'), pr.x + pr.w / 2, pr.y + pr.h / 2); } }
            g.restore();
            if (C.frame === 'line' || C.frame === 'double') { g.strokeStyle = C.frameColor; g.lineWidth = Math.max(1, 4 * s); g.strokeRect(pr.x, pr.y, pr.w, pr.h); if (C.frame === 'double') { const d = 9 * s; g.lineWidth = Math.max(1, 1.6 * s); g.strokeRect(pr.x - d, pr.y - d, pr.w + 2 * d, pr.h + 2 * d); } }
            if (lines.length) {
                g.fillStyle = C.capColor; g.textAlign = 'center'; g.textBaseline = 'top'; const cx = pr.x + pr.w / 2;
                lines.slice(0, 2).forEach((t, j) => { const sz = fitText(g, t, r.w - 4 * s, Math.round((j ? 17 : 22) * s), capFont, j ? '' : '600 '); g.font = `${j ? '' : '600 '}${sz}px ${capFont}`; g.fillText(t, cx, pr.y + pr.h + (8 + j * 25) * s); });
            }
            if (editing && i === sel) { g.save(); g.setLineDash([8, 6]); g.strokeStyle = '#2f6fed'; g.lineWidth = 3; g.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3); g.restore(); }
            out.push({...r, photo: pr});
        });
        g.restore();
        return out;
    }
    const sizeOf = (C, long = 2400) => { const [w, h] = PAPERS[C.paper]?.mm || PAPERS.a4l.mm; return w >= h ? {W: long, H: Math.round(long * h / w), mm: [w, h]} : {W: Math.round(long * w / h), H: long, mm: [w, h]}; };
    async function canvasOf(C, {long = 2400, hide = C.hide, nobg = false} = {}) {
        await loadAll(C); try { await F()?.ready?.([C.capFont, C.titleFont]); await document.fonts?.load?.(`30px ${stackOf(C.capFont)}`); await document.fonts?.load?.(`30px ${stackOf(C.titleFont)}`); } catch (_) {}
        const {W, H} = sizeOf(C, long), cv = document.createElement('canvas'); cv.width = W; cv.height = H; if (!nobg) await fondReady(C, W, H); render(cv.getContext('2d'), W, H, C, {hide, nobg}); return cv;
    }
    const blobOf = (cv, type = 'image/png', q = 0.92) => new Promise((ok, ko) => cv.toBlob(b => (b ? ok(b) : ko(new Error(T('image impossible')))), type, q));
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };

    /** les fiches d'un modèle (ou une seule) : nom, années, portrait, vivant ou non */
    const family = (id, what, side) => api('collage_family', {id, what, ...(side ? {side} : {})});
    const slotOfPerson = p => ({mediaId: p.photo?.id || 0, filename: p.photo?.filename || '', title: '', personId: p.id, name: p.name, years: p.years, hidden: !!p.hidden, caption: '', zoom: 1, ox: 0, oy: 0});

    /** 📐 Améliorer dans l'atelier de mise en page : chaque photo un cadre, chaque légende et le titre des blocs de texte */
    async function toLayout(C, name) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const {W, H, mm} = sizeOf(C, 1000), k = mm[0] / W, r1 = v => Math.round(v * k * 10) / 10, L = render(document.createElement('canvas').getContext('2d'), W, H, C, {hide: C.hide});
        const d = K.defaults(), th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper}, fondOn = !!FPc()?.ok?.(C.fond), tplDef = TEMPLATES.find(t => t.key === C.tpl) || TEMPLATES[0];
        const font = key => { const n = F()?.nameOf?.(key) || ''; return n ? ` style="font-family:${esc(n.replace(/["';{}<>]/g, ''))}"` : ''; };
        if (fondOn && /^#[0-9a-f]{6}$/i.test(C.bg)) th.paper = C.bg; // 🧩 avec un fond du catalogue : la couleur devient le papier, le motif le « Motif du fond » des pages
        const items = [K.shapeItem('rect', {x: 0, y: 0, w: mm[0], h: mm[1], fill: !fondOn && /^#[0-9a-f]{6}$/i.test(C.bg) ? C.bg : 'none', stroke: {c: 'none', w: 0}, name: T('Fond'), locked: true})];
        if (C.title) items.push(K.textItem({x: r1(C.margin), y: r1(C.margin), w: r1(W - 2 * C.margin), h: Math.max(10, r1(80)), html: `<p data-ps="ps-title"${font(C.titleFont)}>${esc(C.title)}</p>`, name: T('Titre')}));
        L.forEach((r, i) => {
            const slot = C.slots[i];
            if (slot?.filename) items.push(K.shapeItem('frame', {x: r1(r.photo.x), y: r1(r.photo.y), w: r1(r.photo.w), h: r1(r.photo.h), src: mediaUrl(slot.filename), mediaId: slot.mediaId || undefined, srcName: slot.title || slot.name || '', fit: 'fill', fill: 'none', stroke: {c: C.frame === 'none' || C.frame === 'polaroid' ? 'none' : 'sw-black', w: C.frame === 'none' || C.frame === 'polaroid' ? 0 : 0.6}, name: T('Photo')}));
            const lines = C.caption ? captionOf(slot, tplDef.roles?.[i] || '', C.hide) : [];
            if (lines.length) items.push(K.textItem({x: r1(r.x), y: r1(r.photo.y + r.photo.h + 4), w: r1(r.w), h: 12, html: lines.map((t, j) => `<p data-ps="ps-caption"${font(C.capFont)}>${j ? esc(t) : `<b>${esc(t)}</b>`}</p>`).join(''), name: T('Légende')}));
        });
        const doc = {type: 'lcnda-mise-en-page', version: 1, title: name,
            page: {w: mm[0], h: mm[1], facing: false, margin: {t: 10, b: 10, i: 10, o: 10}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1, ...(fondOn ? {fond: C.fond, ...(C.fondP ? {fondP: C.fondP} : {})} : {})},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [{id: 'cs-em', name: 'Accent', color: 'sw-accent', italic: true}],
            layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        await K.openEditor({id: 0, name: String(name).slice(0, 160), doc});
    }

    const ensureCss = () => { if (document.getElementById('h-cl-css')) return; const st = document.createElement('style'); st.id = 'h-cl-css'; st.textContent = `
.h-cl-dlg{width:min(1240px,96vw);max-width:96vw;padding:0}
.h-cl-dlg.is-full{width:100vw;max-width:100vw;height:100vh;max-height:100vh}
.h-cl-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px;border-bottom:2px solid var(--ink,#111)}
.h-cl-top .ui-topbar-name{flex:1 1 160px;min-width:0;font-weight:700}
.h-cl-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-cl-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;padding:12px;min-height:0}
.h-cl-stage{min-width:0;display:flex;align-items:flex-start;justify-content:center;background:var(--paper,#f4f1ea);border:1px solid var(--line,#999);padding:12px}
.h-cl-stage canvas{max-width:100%;height:auto;box-shadow:4px 4px 0 var(--blue,#2f6fed);border:1px solid #000;cursor:pointer;touch-action:none}
.h-cl-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.h-cl-box{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:3px 3px 0 var(--blue,#2f6fed)}
:root[data-theme="dark"] .h-cl-box,:root[data-theme="dark"] .h-cl-tpls button{background:#242424;color:#e8e8e8}:root[data-theme="dark"] .h-cl-stage{background:#1a1a1a}
.h-cl-box h4{margin:0;font-size:14px}
.h-cl-box label{display:flex;flex-direction:column;gap:4px;font-size:13px}
.h-cl-box label.checkbox-line{flex-direction:row;align-items:center;gap:6px}
.h-cl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.h-cl-row>label{flex:1 1 110px;min-width:0}
.h-cl-tpls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
.h-cl-tpls button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border:1px solid var(--line,#999);background:var(--card-bg,#fff);color:inherit;font-size:11px;line-height:1.2;cursor:pointer;min-width:0;overflow-wrap:anywhere}
.h-cl-tpls button span{font-size:20px}
.h-cl-tpls button.is-active{border:2px solid var(--ink,#111);box-shadow:2px 2px 0 var(--blue,#2f6fed);font-weight:700}
.h-cl-box select,.h-cl-box input[type=text],.h-cl-box input[type=number],.h-cl-box textarea{width:100%;min-width:0;box-sizing:border-box}
.h-cl-who{font-size:13px;overflow-wrap:anywhere}
@media (max-width:820px){.h-cl-body{grid-template-columns:minmax(0,1fr)}.h-cl-tpls{grid-template-columns:repeat(4,minmax(0,1fr))}}
`; document.head.appendChild(st); };

    /** la fenêtre du collage */
    async function openCollage(opts = {}) {
        const lu = A().versionLue(); // 🔁 le même collage dans deux fenêtres
        ensureCss();
        let C = defaults(), id = 0, name = T('Collage'), dirty = false, sel = 0, rects = [];
        if (opts.id) { try { const r = (await api('tool_doc', {id: opts.id})).doc; C = {...C, ...(r.data || {})}; id = r.id; name = r.name; lu.rev = r.rev || ''; } catch (e) { return toast(e.message, 'error'); } }
        if (Array.isArray(opts.medias) && opts.medias.length) {
            const list = opts.medias.slice(0, 24); C.tpl = 'grid'; C.cols = Math.min(4, Math.ceil(Math.sqrt(list.length))); C.rows = Math.ceil(list.length / C.cols);
            C.slots = list.map(m => ({mediaId: Number(m.id) || 0, filename: m.filename, title: m.title || '', personId: 0, name: '', years: '', hidden: false, caption: '', zoom: 1, ox: 0, oy: 0}));
        }
        document.querySelector('dialog.h-cl-dlg')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-cl-dlg'; dlg.dataset.noFoot = '1';
        const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
        const fontSel = (nm, v) => (F()?.options ? `<select name="${nm}" data-cl-font>${F().options(v, {format: 'key'})}</select>` : `<select name="${nm}"><option value="georgia">Georgia</option></select>`);
        dlg.innerHTML = `<div class="h-cl-top"><span class="ui-topbar-icon" aria-hidden="true">🖼</span><input class="ui-topbar-name" data-cl-name maxlength="160" aria-label="${esc(T('Nom du collage'))}">
            <div class="h-cl-bar" data-tbg="cl-tools" data-tbg-label="${esc(T('Barre du collage'))}">
                <button type="button" class="button small" data-cl-cmd="save">💾 ${esc(T('Enregistrer'))}</button>
                <button type="button" class="button small secondary" data-cl-cmd="export">⤓ ${esc(T('Exporter'))}</button>
                <button type="button" class="button small secondary" data-cl-cmd="layout" title="${esc(T('Chaque photo devient un cadre et chaque légende un bloc de texte modifiable'))}">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>
                <button type="button" class="button small secondary" data-cl-cmd="send">📤 ${esc(T('Envoyer vers…'))}</button>
                ${ext.tbButton ? ext.tbButton('collage') : ''}</div>
            <span class="spacer"></span>${ext.fullButton ? ext.fullButton('collage') : ''}<button type="button" class="icon-button" data-cl-cmd="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="h-cl-body"><div class="h-cl-stage"><canvas data-cl-canvas aria-label="${esc(T('Aperçu du collage : clique une case pour la choisir, glisse pour cadrer la photo'))}"></canvas></div>
            <form class="h-cl-side" data-cl-form data-lc-nosubmit>
                <div class="h-cl-box"><h4>${esc(T('Modèle'))}</h4><div class="h-cl-tpls" role="radiogroup">${TEMPLATES.map(t => `<button type="button" role="radio" data-cl-tpl="${t.key}"><span aria-hidden="true">${t.icon}</span>${esc(T(t.label))}</button>`).join('')}</div>
                    <div class="h-cl-row" data-cl-gridrow><label>${esc(T('Colonnes'))}<input type="number" name="cols" min="1" max="6"></label><label>${esc(T('Rangées'))}<input type="number" name="rows" min="1" max="6"></label></div>
                    <div data-cl-famrow><button type="button" class="button small secondary" data-cl-cmd="person">👤 ${esc(T('Choisir la personne…'))}</button>
                        <label data-cl-siderow>${esc(T('Côté'))}<select name="side">${opt([['father', 'Côté du père'], ['mother', 'Côté de la mère']], C.side)}</select></label><p class="h-cl-who muted" data-cl-root></p></div></div>
                <div class="h-cl-box"><h4>${esc(T('La case choisie'))}</h4><p class="h-cl-who" data-cl-slotinfo></p>
                    <div class="h-cl-row"><button type="button" class="button small secondary" data-cl-cmd="photo">🖼 ${esc(T('Choisir la photo…'))}</button><button type="button" class="button small secondary" data-cl-cmd="slotperson">👤 ${esc(T('Personne…'))}</button><button type="button" class="button small secondary" data-cl-cmd="add">＋ ${esc(T('Une case'))}</button><button type="button" class="icon-button small" data-cl-cmd="remove" title="${esc(T('Retirer cette case'))}" aria-label="${esc(T('Retirer cette case'))}">🗑</button></div>
                    <label>${esc(T('Légende (vide : nom et dates de la fiche)'))}<textarea name="caption" rows="2" maxlength="200"></textarea></label>
                    <label>${esc(T('Zoom'))}<input type="range" name="zoom" min="1" max="4" step="0.05"></label></div>
                <div class="h-cl-box"><h4>${esc(T('Page et cadres'))}</h4>
                    <div class="h-cl-row"><label>${esc(T('Format'))}<select name="paper">${opt(Object.entries(PAPERS).map(([k, p]) => [k, p.label]), C.paper)}</select></label><label>${esc(T('Cadre'))}<select name="frame">${opt(FRAMES, C.frame)}</select></label></div>
                    <div class="h-cl-row"><label>${esc(T('Espacement'))}<input type="range" name="gap" min="0" max="80" step="1"></label><label>${esc(T('Marges'))}<input type="range" name="margin" min="0" max="120" step="1"></label></div>
                    <div class="h-cl-row"><label>${esc(T('Fond'))}<span data-cl-color="bg"></span></label><label>${esc(T('Couleur du cadre'))}<span data-cl-color="frameColor"></span></label><label>${esc(T('Couleur du texte'))}<span data-cl-color="capColor"></span></label></div>
                    ${FPc() ? '<div class="h-cl-row lcp-row" data-cl-fondrow></div>' : ''}</div>
                <div class="h-cl-box"><h4>${esc(T('Textes'))}</h4>
                    <label>${esc(T('Titre'))}<input type="text" name="title" maxlength="120"></label>
                    <label>${esc(T('Police du titre'))}${fontSel('titleFont', C.titleFont)}</label>
                    <label class="checkbox-line"><input type="checkbox" name="caption_on"> ${esc(T('Légendes sous les photos'))}</label>
                    <label>${esc(T('Police des légendes'))}${fontSel('capFont', C.capFont)}</label>
                    <label class="checkbox-line"><input type="checkbox" name="hide"> 🔒 ${esc(T('Masquer les vivants (noms et dates retirés des exports)'))}</label></div>
            </form></div>`;
        document.body.appendChild(dlg); ext.fullInit?.(dlg, 'collage', false);
        const $ = s => dlg.querySelector(s), form = $('[data-cl-form]'), cv = $('[data-cl-canvas]'), g = cv.getContext('2d');
        $('[data-cl-name]').value = name;
        dlg.querySelectorAll('[data-cl-color]').forEach(span => { const k = span.dataset.clColor, f = UI()?.colorField ? UI().colorField({name: k, value: C[k], compact: true}) : Object.assign(document.createElement('input'), {type: 'color', name: k, value: C[k]}); span.replaceWith(f); });
        dlg.querySelectorAll('select[data-cl-font]').forEach(s => F()?.enhance?.(s));
        const tplDef = () => TEMPLATES.find(t => t.key === C.tpl) || TEMPLATES[0];
        const cellCount = () => cellsOf(C.tpl, C.slots.length, C.cols, C.rows).cells.length;
        const fitSlots = () => { const n = cellCount(); while (C.slots.length < n) C.slots.push(null); if (!['siblings', 'strip'].includes(C.tpl)) C.slots.length = n; };
        let pv = null; // 🧩 le fond survolé dans la grille (aperçu seulement)
        const draw = () => {
            const {W, H} = sizeOf(C, 1000), stage = $('.h-cl-stage'), maxW = Math.max(200, (stage.clientWidth || 600) - 26);
            const k = Math.min(1, maxW / W); cv.width = Math.round(W * k * (window.devicePixelRatio > 1 ? 1.5 : 1)); cv.height = Math.round(cv.width * H / W); cv.style.width = Math.round(W * k) + 'px';
            const sc = cv.width / W; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
            rects = render(g, cv.width, cv.height, pv ? {...C, ...pv} : C, {hide: false, sel, editing: true, redraw: draw}).map(r => ({...r, sc}));
        };
        const syncForm = () => {
            const f = form.elements; f.cols.value = C.cols; f.rows.value = C.rows; f.side.value = C.side; f.paper.value = C.paper; f.frame.value = C.frame; f.gap.value = C.gap; f.margin.value = C.margin;
            f.title.value = C.title; f.caption_on.checked = !!C.caption; f.hide.checked = !!C.hide; f.titleFont.value = C.titleFont; f.capFont.value = C.capFont;
            ['bg', 'frameColor', 'capColor'].forEach(k => { const w = form.querySelector(`input[name="${k}"]`); if (w && w.value !== C[k]) { w.value = C[k]; w.dispatchEvent(new Event('input')); } });
            fondRow();
            dlg.querySelectorAll('[data-cl-tpl]').forEach(b => { const on = b.dataset.clTpl === C.tpl; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
            $('[data-cl-gridrow]').hidden = C.tpl !== 'grid'; $('[data-cl-famrow]').hidden = !tplDef().family; $('[data-cl-siderow]').hidden = C.tpl !== 'gen4';
            $('[data-cl-root]').textContent = C.root?.name ? T('Depuis : {name}', {name: C.root.name}) : T('Choisis une personne : ses photos et ses proches se placent tout seuls.');
            const sl = C.slots[sel]; f.caption.value = sl?.caption || ''; f.zoom.value = sl?.zoom || 1;
            const role = tplDef().roles?.[sel];
            $('[data-cl-slotinfo]').innerHTML = `${esc(T('Case {n}', {n: sel + 1}))}${role ? ` · ${esc(T(role))}` : ''}${sl?.title ? ` · 🖼 ${esc(sl.title)}` : ''}${sl?.personId ? ` · 👤 ${esc(sl.name || '')}${sl.hidden ? ` <span title="${esc(T('Vivante ou confidentielle : son nom ne sort pas si « Masquer les vivants » est coché'))}">🔒</span>` : ''}` : ''}`;
        };
        const changed = () => { dirty = true; draw(); };
        /** 🧩 « Motif du fond » : le bouton commun (vignette + nom) et « Sans motif » */
        function fondRow() {
            const row = $('[data-cl-fondrow]'), FP = FPc(); if (!row || !FP) return;
            row.innerHTML = `<span>${esc(T('Motif du fond'))}</span>${FP.button(C.fond || '', {attr: 'data-cl-fond', perso: C.fondP, empty: T('Aucun motif'), base: /^#[0-9a-f]{6}$/i.test(C.bg) ? C.bg : '#ffffff'})}${C.fond ? `<button type="button" class="link-button" data-cl-fondoff>${esc(T('Sans motif'))}</button>` : ''}`;
        }
        const setFond = (v, p) => { if (v) C.fond = v; else delete C.fond; if (p) C.fondP = p; else delete C.fondP; };
        function openFond(anchor) {
            const FP = FPc(); if (!FP) return;
            FP.open({anchor, title: T('Fond du collage'), value: C.fond || '', base: /^#[0-9a-f]{6}$/i.test(C.bg) ? C.bg : '#ffffff', skip: ['uni'],
                onPreview: v => { pv = v ? {fond: v, fondP: FP.snap(v) || undefined} : null; draw(); },
                onPick: v => { pv = null; setFond(v, FP.snap(v)); fondRow(); changed(); }});
        }
        fitSlots(); syncForm(); dlg.showModal(); requestAnimationFrame(draw);
        ext.tbApply?.(dlg, 'collage');
        const pickPerson = async title => { const P = window.LCNDA_PICKER; const it = P?.openPicker ? await P.openPicker({kind: 'person', title}) : null; return Number(it?.id) || 0; };
        const fillFamily = async pid => {
            const t = tplDef(); if (!t.family || !pid) return;
            const r = await family(pid, t.family, C.tpl === 'gen4' ? C.side : ''); const people = r.people || [];
            if (!people.length) return toast(T('Aucune fiche trouvée.'), 'error');
            C.root = {id: pid, name: people[0].name};
            let list = people.map(slotOfPerson); if (C.tpl === 'gen4') { list = list.reverse(); while (list.length < 4) list.unshift(null); }
            C.slots = list; if (C.tpl === 'couple' && r.marriage_year && !C.title) C.title = T('Mariage en {year}', {year: String(r.marriage_year)});
            if (C.tpl === 'gen4' && people.length < 4) toast(T('{n} générations trouvées : les autres cases attendent une photo.', {n: people.length}));
            sel = 0; fitSlots(); syncForm(); changed();
        };
        const setSlotPerson = async (i, pid) => { const r = await family(pid, 'one'); const p = r.people?.[0]; if (!p) return; const sl = C.slots[i] || {mediaId: 0, filename: '', title: '', caption: '', zoom: 1, ox: 0, oy: 0}; Object.assign(sl, {personId: p.id, name: p.name, years: p.years, hidden: !!p.hidden}); C.slots[i] = sl; };
        const pickPhoto = async i => {
            const P = window.LCNDA_PICKER || A(); const sl0 = C.slots[i];
            const m = await P.openMediaPicker?.({types: ['image'], person: sl0?.personId || null, portraits: true, eyebrow: T('COLLAGE'), title: T('La photo de la case {n}', {n: i + 1}), okLabel: T('Choisir')});
            if (!m) return;
            const sl = sl0 || {personId: 0, name: '', years: '', hidden: false, caption: '', zoom: 1, ox: 0, oy: 0};
            Object.assign(sl, {mediaId: Number(m.id) || 0, filename: m.filename, title: m.title || '', zoom: 1, ox: 0, oy: 0}); C.slots[i] = sl;
            if (!sl.personId) { try { const pid = Array.isArray(m.people_ids) ? Number(m.people_ids[0]) || 0 : (await family(sl.mediaId, 'media')).people?.[0]?.id || 0; if (pid) await setSlotPerson(i, pid); } catch (_) {} }
            syncForm(); changed();
        };
        const snapshot = async () => { try { const c = await canvasOf(C, {long: 260, hide: true}); return c.toDataURL('image/jpeg', 0.7); } catch (_) { return ''; } };
        const save = async () => {
            name = ($('[data-cl-name]').value || '').trim() || T('Collage');
            const thumb = await snapshot(), mark = dirty = dirty && {}; // ce qui change pendant l'envoi remplace cette marque : il reste à enregistrer
            const r = await lu.save({id: () => id, name: () => name, send: (i, n, more) => post('tool_doc_write', {op: 'save', id: i, kind: 'collage', name: n, data: C, thumb, ...more}), adopt: (i, n) => { name = n; $('[data-cl-name]').value = n; }, reopen: () => { dirty = false; const keep = id; dlg.close(); openCollage({...opts, id: keep}); }}); if (!r) { dirty = dirty || mark; return; } id = (r?.result || r).id; if (dirty === mark) dirty = false; toast(T('Collage enregistré.'));
        };
        const close = async () => { if (dirty && !await A().confirmBox(T('Les derniers changements du collage ne sont pas enregistrés.'), {title: T('Fermer sans enregistrer ?'), okLabel: T('Fermer sans enregistrer'), danger: false})) return; dlg.close(); };
        const exportIt = async () => {
            const base = ($('[data-cl-name]').value || T('Collage')).trim();
            return UI().openExportDialog({title: T('Exporter le collage'), defaultName: base, quality: false, saveCopy: true,
                checks: [{id: 'hide', label: T('🔒 Masquer les vivants (noms et dates retirés)'), checked: C.hide}, ...(C.fond && FPc()?.exportCheck ? [FPc().exportCheck()] : [])],
                preview: async () => (await canvasOf(C, {long: 520, hide: true})).toDataURL('image/jpeg', 0.8),
                formats: [
                    {id: 'png', label: '🖼 PNG', hint: T('net, sans perte'), ext: 'png', run: async o => { const b = await blobOf(await canvasOf(C, {hide: o.checks.hide, nobg: !!o.checks.nobg}), 'image/png'); download(b, o.filename); if (o.saveCopy) await ext.rtUploadCopy(b, {title: base}); }},
                    {id: 'jpg', label: '📷 JPG', hint: T('léger'), ext: 'jpg', run: async o => { const b = await blobOf(await canvasOf(C, {hide: o.checks.hide, nobg: !!o.checks.nobg}), 'image/jpeg', 0.9); download(b, o.filename); if (o.saveCopy) await ext.rtUploadCopy(b, {title: base}); }},
                    {id: 'pdf', label: '📄 PDF', hint: T('une page, prête à imprimer'), ext: 'pdf', copy: false, run: async o => { const mk = ext.cartesOutils?.helpers?.jpegPdf; if (!mk) throw new Error(T('L’export PDF n’est pas chargé.')); const {mm} = sizeOf(C); const b = await blobOf(await canvasOf(C, {hide: o.checks.hide, nobg: !!o.checks.nobg, long: 3000}), 'image/jpeg', 0.92); download(await mk(b, mm[0], mm[1], base), o.filename); }},
                ]});
        };
        // ─ les clics ─
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            try {
                if (b.dataset.clTpl) { C.tpl = b.dataset.clTpl; if (C.tpl === 'gen4' || C.tpl === 'ba' || C.tpl === 'couple') C.slots = C.slots.slice(0, cellCount()); fitSlots(); sel = Math.min(sel, cellCount() - 1); syncForm(); changed(); if (tplDef().family && !C.slots.some(Boolean)) { const pid = await pickPerson(T('La personne du collage')); if (pid) await fillFamily(pid); } return; }
                if (b.matches('[data-cl-fond]')) return openFond(b);
                if (b.matches('[data-cl-fondoff]')) { setFond('', null); fondRow(); return changed(); }
                const k = b.dataset.clCmd; if (!k) return;
                if (k === 'close') return close();
                if (k === 'save') return save();
                if (k === 'export') return exportIt();
                if (k === 'layout') return toLayout(C, ($('[data-cl-name]').value || T('Collage')).trim());
                if (k === 'send') { const blob = await blobOf(await canvasOf(C, {hide: C.hide}), 'image/png'); return ext.sendTo?.('image', {blob}, {anchor: b, title: ($('[data-cl-name]').value || T('Collage')).trim(), exclude: ['collage']}); }
                if (k === 'person') { const pid = await pickPerson(T('La personne du collage')); if (pid) await fillFamily(pid); return; }
                if (k === 'photo') return pickPhoto(sel);
                if (k === 'slotperson') { const pid = await pickPerson(T('La personne de cette photo')); if (pid) { await setSlotPerson(sel, pid); syncForm(); changed(); } return; }
                if (k === 'add') { if (C.tpl === 'grid') { C.slots.push(null); if (C.slots.length > C.cols * C.rows) { if (C.cols <= C.rows && C.cols < 6) C.cols++; else C.rows = Math.min(6, C.rows + 1); } } else if (['siblings', 'strip'].includes(C.tpl)) C.slots.push(null); else return toast(T('Ce modèle a un nombre de cases fixe : choisis « Grille » pour en ajouter.')); fitSlots(); sel = Math.min(C.slots.length, cellCount()) - 1; syncForm(); return changed(); }
                if (k === 'remove') { if (C.slots[sel]) C.slots[sel] = null; else if (['siblings', 'strip'].includes(C.tpl) && C.slots.length > 1) C.slots.splice(sel, 1); sel = Math.max(0, Math.min(sel, cellCount() - 1)); fitSlots(); syncForm(); return changed(); }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        // ─ les réglages ─
        form.addEventListener('input', e => {
            const t = e.target; if (!t.name) return;
            if (t.name === 'cols' || t.name === 'rows') { C[t.name] = clamp(Number(t.value) || 1, 1, 6); fitSlots(); }
            else if (['gap', 'margin'].includes(t.name)) C[t.name] = Number(t.value) || 0;
            else if (['paper', 'frame', 'title', 'titleFont', 'capFont', 'side', 'bg', 'frameColor', 'capColor'].includes(t.name)) C[t.name] = t.value;
            else if (t.name === 'caption_on') C.caption = t.checked;
            else if (t.name === 'hide') C.hide = t.checked;
            else if (t.name === 'caption') { const sl = C.slots[sel]; if (sl) sl.caption = t.value; else { C.slots[sel] = {mediaId: 0, filename: '', title: '', personId: 0, name: '', years: '', hidden: false, caption: t.value, zoom: 1, ox: 0, oy: 0}; } }
            else if (t.name === 'zoom') { const sl = C.slots[sel]; if (sl) sl.zoom = Number(t.value) || 1; }
            setPrefs({paper: C.paper, bg: C.bg, gap: C.gap, margin: C.margin, frame: C.frame, frameColor: C.frameColor, caption: C.caption, capFont: C.capFont, capColor: C.capColor, titleFont: C.titleFont, hide: C.hide});
            changed();
            if (['titleFont', 'capFont'].includes(t.name)) document.fonts?.load?.(`30px ${stackOf(t.value)}`).then(draw).catch(() => {});
        });
        form.addEventListener('change', e => { if (e.target.name === 'side' && C.root?.id && C.tpl === 'gen4') fillFamily(C.root.id).catch(err => toast(err.message, 'error')); });
        $('[data-cl-name]').addEventListener('input', () => { dirty = true; });
        // ─ l'aperçu : choisir une case, glisser pour cadrer ─
        let drag = null;
        const hit = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height; return rects.findIndex(q => x >= q.x && y >= q.y && x <= q.x + q.w && y <= q.y + q.h); };
        cv.addEventListener('pointerdown', e => { const i = hit(e); if (i < 0) return; if (i !== sel) { sel = i; syncForm(); draw(); } drag = {x: e.clientX, y: e.clientY, i, moved: false}; cv.setPointerCapture?.(e.pointerId); });
        cv.addEventListener('pointermove', e => { if (!drag) return; const sl = C.slots[drag.i]; if (!sl?.filename) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) < 3 && !drag.moved) return; drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
            const r = rects[drag.i]; sl.ox = clamp((Number(sl.ox) || 0) - dx / Math.max(20, r.photo.w / (cv.width / cv.getBoundingClientRect().width)) * 2, -1, 1); sl.oy = clamp((Number(sl.oy) || 0) - dy / Math.max(20, r.photo.h / (cv.height / cv.getBoundingClientRect().height)) * 2, -1, 1); changed(); });
        cv.addEventListener('pointerup', () => { const d = drag; drag = null; if (d && !d.moved && !C.slots[d.i]?.filename) pickPhoto(d.i); });
        cv.addEventListener('dblclick', e => { const i = hit(e); if (i >= 0) pickPhoto(i); });
        const ro = new ResizeObserver(() => draw()); ro.observe($('.h-cl-stage'));
        dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
        dlg.addEventListener('close', () => { ro.disconnect(); dlg.remove(); opts.onClose?.(); });
        dlg._collage = {get state() { return C; }, set state(v) { C = v; fitSlots(); syncForm(); draw(); }, save, get id() { return id; }, fillFamily, setSlotPerson, canvasOf: o => canvasOf(C, o), toLayout: () => toLayout(C, name), draw};
        return dlg;
    }
    ext.openCollage = openCollage;
    ext.collageInternals = {cellsOf, layout, render, captionOf, canvasOf, TEMPLATES, PAPERS};

    /* ═════ Dans 🛠️ Outils de modification ═════ */
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'collage', icon: '🖼', label: 'Collage et planche de photos', what: 'collage',
        load: async () => ((await api('tool_docs', {kind: 'collage'})).docs || []).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: d.thumb ? `<img src="${esc(d.thumb)}" alt="">` : '<span class="h-et-ico">🖼</span>', info: d.info || ''})),
        open: (id, again) => openCollage({id, onClose: again}),
        create: again => openCollage({onClose: again}),
        rename: (id, name) => post('tool_doc_write', {op: 'rename', id, name}),
        remove: async id => { const r = await post('tool_doc_write', {op: 'delete', id}), tok = (r?.result || r)?.undo; return tok ? {undo: async () => { const x = await post('restore_project', {undo: tok}); return x?.result || x; }} : null; }, undo: true,
        createLabel: '＋ Nouveau collage'});
})();
