/**
 * ✨ Trésors — lot 21 (1/3) : 🎨 Créer et 🎲 Jouer. Les aides communes du lot (ext.L21) sont ici, lues par lot21b et lot21c.
 * Ce qui existait est réutilisé, pas refait :
 *  - 🧩 Le puzzle à imprimer : le puzzle existe à l'écran (Jeux, app-puzzle.js) ; ici, une planche A4 à découper (vraies photos ou l'arbre).
 *  - 📚 L'ex-libris : il existe dans « 🔤 Signatures et sceaux » (heritage-vector-seal.js, forme « ex-libris ») : un aperçu et un raccourci.
 *  - 🪿 Le jeu de l'oie à imprimer : le jeu existe à l'écran (Jeux) ; ici, un plateau A4 avec les vrais événements de la famille.
 *  - 👪 Les dominos des générations : la variante « parents et enfants » du jeu de dominos (app-jeu-dominos.js, faces: 'famille').
 * Nouveaux : cartes à collectionner, livre « Il était une fois… », abécédaire, étiquettes, timbre de fantaisie, maquette en papier,
 * frise géante sur plusieurs feuilles, arbre à empreintes, mots croisés et mots mêlés, jeu des symboles (plan projectif), habiller l'ancêtre.
 * Lot 21 quater : les mots fléchés (H.arrowWords, définitions courtes H.shortClues) dans le même générateur ; habiller l'ancêtre : le choix
 * de l'époque des habits, ou toute la garde-robe (une page par époque).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime (p.living, p.priv, p.sh) ; les jeux laissent aussi de côté les
 * personnes « respect » (p.mem). Tout est dessiné dans le navigateur (SVG), rien ne part sur Internet. Consultation : lecture seule.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    let vichyN = 0; // 🏷️ étiquettes « Vichy » : un id de motif par dessin
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;

    /* ═════════ Les aides communes du lot 21 (ext.L21) ═════════ */
    const CSS = `.h-l21-panel{padding:14px 16px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;margin:0 0 14px}
.h-l21-panel h3{margin:0 0 8px}
.h-l21-form{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end}
.h-l21-form>label{display:grid;gap:3px;font-size:13px;min-width:0;max-width:100%}
.h-l21-form input:not([type=checkbox]):not([type=radio]),.h-l21-form select,.h-l21-form textarea{max-width:100%;min-width:0}
.h-l21-seg{display:flex;flex-wrap:wrap;gap:6px}
.h-l21-seg button{font:inherit;padding:5px 11px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;cursor:pointer;border-radius:0}
.h-l21-seg button[aria-pressed="true"]{background:var(--blue,#2a7de1);color:var(--on-blue,#fff);box-shadow:var(--shadow-small,3px 3px 0 #111)}
.h-l21-out{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}
.h-l21-out.is-one{grid-template-columns:minmax(0,1fr)}
.h-l21-sheet{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0}
.h-l21-sheet svg{display:block;width:100%;height:auto}
.h-l21-list{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.h-l21-list>li{border:2px solid var(--ink,#111);padding:8px 10px;background:var(--card-bg,#fff);min-width:0;overflow-wrap:anywhere}
.h-l21-src{white-space:nowrap;font-size:12px}
.h-l21-note{font-size:13px;color:var(--muted,#555);margin:6px 0}
.h-l21-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:10px}
.h-l21-card{border:2px solid var(--ink,#111);padding:10px 12px;background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;overflow-wrap:anywhere}
.h-l21-card h4{margin:0 0 4px}
.h-l21-big{font-size:clamp(22px,5vw,34px);font-weight:800;font-family:Georgia,serif}
.h-l21-warn{border:2px solid var(--ink,#111);background:#fff3c4;color:#111;padding:8px 10px;font-weight:600}
.h-l21-table{border-collapse:collapse;width:100%;table-layout:fixed}.h-l21-table td,.h-l21-table th{border:2px solid var(--ink,#111);padding:4px 6px;overflow-wrap:anywhere;text-align:left}
.h-l21-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
:root[data-theme="dark"] .h-l21-warn{background:#4a3c00;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l21-warn{background:#4a3c00;color:#fff}}`;
    const injectCss = () => { if (document.getElementById('h-l21-css')) return; const st = document.createElement('style'); st.id = 'h-l21-css'; st.textContent = CSS; document.head.appendChild(st); };
    const H = ext.L21 = {esc, i18n, ro, injectCss};
    /** ce qui peut s'imprimer : ni vivant (déclaré ou probable), ni fiche confidentielle */
    H.safe = p => !!p && !p.living && !p.priv && !p.sh;
    /** ce qui peut aller dans un jeu : en plus, ni « respect » (déporté(e), fusillé(e)…) */
    H.play = p => H.safe(p) && !p.mem;
    H.fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    H.up = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
    H.seg = (name, opts, cur) => `<div class="h-l21-seg" role="group" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
    H.src = (url, label) => `<a class="h-l21-src" href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    H.wrap = (t, n) => { const out = []; String(t || '').split('\n').forEach(par => { let cur = ''; par.split(/[ \t]+/).filter(Boolean).forEach(w => { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); out.push(cur); }); return out.filter((x, i, a) => x || i < a.length - 1); };
    H.x = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    H.r = n => Math.round(n * 100) / 100;
    /** le texte en plusieurs lignes dans un SVG */
    H.lines = (x, y, lines, size, lh = 1.25, attrs = '') => `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? H.r(size * lh) : 0}">${H.x(l)}</tspan>`).join('')}</text>`;
    /** une page A4 (en millimètres) */
    H.a4 = (inner, land = false, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${land ? '297 210' : '210 297'}" width="${land ? 297 : 210}mm" height="${land ? 210 : 297}mm" font-family="Georgia,'Times New Roman',serif" ${extra}><rect width="100%" height="100%" fill="#fff"/>${inner}</svg>`;
    /** la personne de départ, ou à défaut le premier ancêtre qu'on peut imprimer */
    H.startSafe = (T, tr) => { const st = T.start(tr); if (H.safe(st)) return st; if (st) { const a = T.ancestors(tr, st.id, 12).map(x => tr.byId.get(x.id)).find(H.safe); if (a) return a; } return tr.people.find(H.safe) || null; };
    /** la lignée : la personne de départ et ses ancêtres (jusqu'à gens générations) qu'on peut imprimer → [{p, gen}] */
    H.lineage = (T, tr, gens = 6, fn = H.safe) => { const st = T.start(tr); if (!st) return []; return [{p: st, gen: 0}, ...T.ancestors(tr, st.id, gens).map(a => ({p: tr.byId.get(a.id), gen: a.gen}))].filter(x => fn(x.p)); };
    /** une option de menu par personne (triées) */
    const OPTS = new WeakMap(), byName = new Intl.Collator('fr'); // (une page qui montre six fois la même liste ne la trie qu'une fois)
    H.personOptions = (T, list, cur) => { let l = OPTS.get(list);
        if (!l) { l = list.map(p => [T.name(p), p]).sort((a, b) => byName.compare(a[0], b[0])).map(([name, p]) => [p.id, `>${esc(name)}${T.life(p) ? ` (${esc(T.life(p))})` : ''}</option>`]); OPTS.set(list, l); }
        return l.map(([id, rest]) => `<option value="${id}" ${Number(cur) === id ? 'selected' : ''}${rest}`).join(''); };
    /** une image de l'app → data: (pour qu'elle reste dans le SVG téléchargé et le PNG) */
    const dataCache = new Map();
    H.dataUrl = url => { if (!url || /^data:/.test(url)) return Promise.resolve(url || ''); if (!dataCache.has(url)) dataCache.set(url, fetch(url, {credentials: 'same-origin'}).then(r => (r.ok ? r.blob() : null)).then(b => (b ? new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(b); }) : '')).catch(() => '')); return dataCache.get(url); };
    /** remplace les images media/… d'un SVG par leurs données (export SVG ou PNG) */
    H.inline = async svg => { const urls = [...new Set([...String(svg).matchAll(/href="(media\/[^"]+)"/g)].map(m => m[1]))]; let out = svg; for (const u of urls) { const d = await H.dataUrl(u.replace(/&amp;/g, '&')); if (d) out = out.split(`href="${u}"`).join(`href="${d}"`); } return out; };
    /** imprimer des pages SVG (A4, portrait ou paysage) dans la fenêtre « Imprimer » de l'app */
    H.print = (title, pages, land = false, opts = {}) => ext.tresorPrint(title, `@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:0}body{background:#fff}.pg{width:${land ? 297 : 210}mm;height:${land ? 210 : 297}mm;overflow:hidden;page-break-after:always;break-after:page;margin:0 auto}.pg:last-child{page-break-after:auto;break-after:auto}.pg svg{display:block;width:100%;height:100%}`, pages.map(p => `<section class="pg">${p}</section>`).join(''), opts);
    H.slug = s => H.fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tresor';
    /**
     * une page de création : un formulaire (controls), l'aperçu des pages (draw → {pages, land, title, name}), et les boutons
     * (🖨 Imprimer, ⤓ SVG, PNG, une copie dans les médias). Rend {form, redraw, last}.
     */
    H.creation = (host, T, {controls, draw, intro = '', primary = null, more = [], one = false, after = null, noMedia = false}) => {
        injectCss();
        host.innerHTML = `${intro}<form class="h-l21-panel h-l21-form h-tr-noprint" data-l21-form data-lc-nosubmit>${controls}</form><div class="h-l21-out${one ? ' is-one' : ''}" data-l21-out></div>`;
        const form = host.querySelector('[data-l21-form]'), out = host.querySelector('[data-l21-out]'); let last = null, busy = 0;
        const redraw = async () => { const my = ++busy; let r; try { r = await draw(form); } catch (err) { console.error(err); out.innerHTML = T.empty(i18n('Impossible de dessiner : {err}', {err: err.message || err}), {icon: '⛔'}); return; } if (my !== busy) return;
            last = r; if (!r || !r.pages?.length) { out.innerHTML = r?.empty || T.empty(i18n('Rien à dessiner avec ces réglages.'), {icon: '🫙'}); return; }
            out.innerHTML = r.pages.map((p, i) => `<div class="h-l21-sheet" data-l21-page="${i}">${p}</div>`).join(''); after?.(r, out); };
        form.addEventListener('change', redraw); form.addEventListener('input', e => { if (e.target.matches('input[type=text],input[type=search],textarea,input:not([type])')) { clearTimeout(form._t); form._t = setTimeout(redraw, 250); } else if (e.target.matches('input[type=range],input[type=number]')) redraw(); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); redraw(); });
        const name = ext2 => `${H.slug(last?.name || last?.title || 'tresor')}${ext2}`;
        T.actions(host, {primary, more,
            print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (last?.pages?.length) H.print(last.title || '', last.printPages || last.pages, !!last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (last?.pages?.[0] ? H.inline(last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (last?.pages?.[0] ? T.svgPng(await H.inline(last.pages[0]), 2400) : null)}],
            media: noMedia || ro() ? null : true});
        setTimeout(redraw, 0); // le premier dessin, une fois la page posée (l'appelant peut encore régler le formulaire)
        return {form, redraw, get last() { return last; }};
    };
    /** la valeur d'un groupe de boutons (data-seg) */
    H.segVal = (form, name) => form.querySelector(`[data-seg="${name}"] [aria-pressed="true"]`)?.dataset.v ?? '';
    /** une petite carte : projection simple (les lieux ont latitude et longitude), sans fond de carte (rien ne part sur Internet) */
    H.mapSvg = (pts, {w = 600, h = 380, lines = false} = {}) => {
        const ok = pts.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)); if (!ok.length) return '';
        let [a, b, c, d] = [Math.min(...ok.map(p => p.lat)), Math.max(...ok.map(p => p.lat)), Math.min(...ok.map(p => p.lng)), Math.max(...ok.map(p => p.lng))];
        const padLa = Math.max(0.4, (b - a) * 0.15), padLo = Math.max(0.6, (d - c) * 0.15); a -= padLa; b += padLa; c -= padLo; d += padLo;
        const k = Math.cos(((a + b) / 2) * Math.PI / 180), sx = (w - 40) / ((d - c) * k), sy = (h - 40) / (b - a), s = Math.min(sx, sy);
        const X = lng => H.r(20 + (lng - c) * k * s + ((w - 40) - (d - c) * k * s) / 2), Y = lat => H.r(20 + (b - lat) * s + ((h - 40) - (b - a) * s) / 2);
        const path = lines && ok.length > 1 ? `<polyline points="${ok.map(p => `${X(p.lng)},${Y(p.lat)}`).join(' ')}" fill="none" stroke="#2a7de1" stroke-width="2.5" stroke-dasharray="6 4"/>` : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="h-l21-map" role="img"><rect width="${w}" height="${h}" fill="#eef4fb" stroke="#111" stroke-width="2"/>${path}${ok.map((p, i) => `<g><circle cx="${X(p.lng)}" cy="${Y(p.lat)}" r="6" fill="${p.color || '#c0392b'}" stroke="#111" stroke-width="1.5"/><text x="${X(p.lng) + 8}" y="${Y(p.lat) - 6}" font-size="13" font-family="system-ui,sans-serif" fill="#111">${H.x(p.label || '')}${lines ? ` (${i + 1})` : ''}</text></g>`).join('')}<text x="${w - 8}" y="${h - 8}" text-anchor="end" font-size="10" font-family="system-ui,sans-serif" fill="#555">${H.x(i18n('Carte simplifiée (latitude et longitude des lieux de l’arbre)'))}</text></svg>`;
    };
    /** un portrait ou les initiales dans un cadre carré */
    H.face = (T, p, x, y, w, h) => { const u = T.portraitUrl(p); const ini = H.x(`${(p.first || '?')[0]}${(p.last || '')[0] || ''}`);
        return u ? `<image href="${esc(u)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="0.6"/>`
            : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f1ece0" stroke="#111" stroke-width="0.6"/><text x="${x + w / 2}" y="${y + h / 2 + h * 0.12}" text-anchor="middle" font-size="${H.r(h * 0.34)}" fill="#000000">${ini}</text>`; };
    /** une liste de mots tirés de l'arbre (prénoms, noms, lieux, métiers), en capitales sans accents */
    H.words = (T, tr, {min = 3, max = 12} = {}) => {
        const out = new Map(), add = (w, kind) => { const u = H.up(w); if (u.length >= min && u.length <= max && !out.has(u)) out.set(u, kind); };
        tr.people.filter(H.play).forEach(p => { add(p.first?.split(/[\s-]/)[0], 'prenom'); add(p.last, 'nom'); });
        tr.people.filter(H.play).forEach(p => { [p.bplace, p.dplace].forEach(id => add(T.place(tr, id), 'lieu')); add(p.occ, 'metier'); });
        return [...out].map(([w, kind]) => ({w, kind}));
    };

    /* ═════════ 🧩 Le puzzle à imprimer ═════════ */
    /** les découpes d'un puzzle (cols × rows) dans un rectangle (x, y, w, h) : chemins SVG, tenons tirés au hasard (graine) */
    function jigsaw(x, y, w, h, cols, rows, seed) {
        const R = (ext.tresors?.T || {}).rng ? ext.tresors.T.rng(seed) : Math.random, cw = w / cols, ch = h / rows, paths = [];
        const edge = (sx, sy, ux, uy, L, d) => { const P = (t, s) => `${H.r(sx + ux * t * L - uy * s * L * d)},${H.r(sy + uy * t * L + ux * s * L * d)}`;
            return `L${P(0.34, 0)} C${P(0.40, 0)} ${P(0.28, 0.24)} ${P(0.5, 0.24)} C${P(0.72, 0.24)} ${P(0.60, 0)} ${P(0.66, 0)} L${P(1, 0)}`; };
        for (let j = 1; j < rows; j++) { let d = `M${x},${H.r(y + j * ch)} `; for (let i = 0; i < cols; i++) d += edge(x + i * cw, y + j * ch, 1, 0, cw, R() < 0.5 ? 1 : -1) + ' '; paths.push(d); }
        for (let i = 1; i < cols; i++) { let d = `M${H.r(x + i * cw)},${y} `; for (let j = 0; j < rows; j++) d += edge(x + i * cw, y + j * ch, 0, 1, ch, R() < 0.5 ? 1 : -1) + ' '; paths.push(d); }
        return paths;
    }
    H.jigsaw = jigsaw;
    /** un petit arbre (la personne et ses ancêtres sur 3 générations) dans un rectangle, pour le puzzle « arbre » */
    function miniTree(T, tr, x, y, w, h) {
        const st = H.startSafe(T, tr); if (!st) return '';
        const rows = [[st]]; for (let g = 1; g <= 3; g++) rows.push(rows[g - 1].flatMap(p => [p ? tr.byId.get(p.father) : null, p ? tr.byId.get(p.mother) : null]).map(p => (H.safe(p) ? p : null)));
        let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fbf6ea"/>`;
        const pos = (g, i) => ({cx: x + (w * (i + 0.5)) / rows[g].length, cy: y + h - (h * (g + 0.5)) / rows.length});
        rows.forEach((r, g) => r.forEach((p, i) => { if (!p || !g) return; const a = pos(g, i), b = pos(g - 1, Math.floor(i / 2)); s += `<line x1="${H.r(a.cx)}" y1="${H.r(a.cy)}" x2="${H.r(b.cx)}" y2="${H.r(b.cy)}" stroke="#7a5a2a" stroke-width="1.4"/>`; }));
        rows.forEach((r, g) => r.forEach((p, i) => { if (!p) return; const {cx, cy} = pos(g, i), bw = Math.min(60, w / r.length - 4), bh = 22;
            s += `<rect x="${H.r(cx - bw / 2)}" y="${H.r(cy - bh / 2)}" width="${H.r(bw)}" height="${bh}" fill="#fff" stroke="#111" stroke-width="0.8"/><text x="${H.r(cx)}" y="${H.r(cy - 1)}" text-anchor="middle" font-size="${bw < 40 ? 3.6 : 5}" font-weight="700">${H.x(p.first || T.name(p))}</text><text x="${H.r(cx)}" y="${H.r(cy + 6)}" text-anchor="middle" font-size="${bw < 40 ? 3 : 4}">${H.x((p.last || '').toUpperCase())}</text><text x="${H.r(cx)}" y="${H.r(cy + 10.5)}" text-anchor="middle" font-size="3.2" fill="#555">${H.x(T.life(p))}</text>`; }));
        return s;
    }
    async function renderPuzzle(host, T) {
        const tr = await T.tree(), withPic = tr.people.filter(p => H.safe(p) && p.portrait);
        H.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Le puzzle existe aussi à l’écran (🎲 Jeux). Ici, une planche A4 à imprimer sur du papier épais, à coller sur du carton, puis à découper le long des traits.'))}</p>`,
            controls: `<label>${esc(i18n('L’image'))}<select name="src"><option value="tree">${esc(i18n('🌳 L’arbre (la personne de départ et ses ancêtres)'))}</option>${withPic.map(p => `<option value="${p.id}">${esc(i18n('📷 Portrait de {name}', {name: T.name(p)}))}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Les pièces'))}</span>${H.seg('n', [['4x3', '12'], ['6x4', '24'], ['8x6', '48'], ['10x7', '70']], '6x4')}</div>
                <label class="checkbox-line"><input type="checkbox" name="back" checked> ${esc(i18n('Une page de dos numérotée (pour retrouver sa place)'))}</label>`,
            draw: form => {
                const [cols, rows] = H.segVal(form, 'n').split('x').map(Number), src = form.elements.src.value, X = 12, Y = 16, W = 273, Hh = 182;
                const p = tr.byId.get(Number(src)), img = p ? `<image href="${esc(T.portraitUrl(p))}" x="${X}" y="${Y}" width="${W}" height="${Hh}" preserveAspectRatio="xMidYMid slice"/>` : miniTree(T, tr, X, Y, W, Hh);
                if (!img) return null;
                const cuts = jigsaw(X, Y, W, Hh, cols, rows, 4242 + cols * 7 + rows);
                const title = p ? i18n('Puzzle : {name}', {name: T.name(p)}) : i18n('Puzzle : notre arbre');
                const front = H.a4(`<text x="12" y="11" font-size="5.5" font-weight="700">${H.x(title)}</text><text x="285" y="11" text-anchor="end" font-size="3.5" fill="#555">${H.x(i18n('{n} pièces · découper le long des traits', {n: String(cols * rows)}))}</text>${img}<g data-cuts fill="none" stroke="#111" stroke-width="0.5">${cuts.map(d => `<path d="${d}"/>`).join('')}<rect x="${X}" y="${Y}" width="${W}" height="${Hh}"/></g>`, true);
                const pages = [front];
                if (form.elements.back.checked) { let b = ''; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const n = j * cols + i + 1, cx = X + W - (i + 0.5) * (W / cols), cy = Y + (j + 0.5) * (Hh / rows); b += `<text x="${H.r(cx)}" y="${H.r(cy + 3)}" text-anchor="middle" font-size="9" fill="#999">${n}</text>`; }
                    pages.push(H.a4(`<text x="12" y="11" font-size="4" fill="#555">${H.x(i18n('Le dos (imprimer au verso, bord court) : le numéro de chaque pièce'))}</text>${b}`, true)); }
                return {pages, land: true, title, name: title};
            }});
    }
    F.push({key: 'puzzle-imprimable', group: 'creer', icon: '🧩', title: 'Le puzzle à imprimer', desc: 'Un vrai portrait de la famille, ou l’arbre, en puzzle de 12 à 70 pièces : une planche A4 à coller sur du carton et à découper.', render: renderPuzzle});
    ext.tresorRelated['puzzle-imprimable'] = [[i18n('🎲 Le puzzle à l’écran (Jeux)'), () => A().setModule('jeu')]];

    /* ═════════ 🎴 Les cartes à collectionner des ancêtres ═════════ */
    function ancestorCard(T, tr, p, gen, n, total, x, y) {
        const W = 63, Hc = 88, kids = new Set(tr.kids.get(p.id) || []).size, age = p.dy && p.by ? p.dy - p.by : null;
        const places = new Set((tr.evBy.get('p' + p.id) || []).filter(e => e.place).map(e => e.place)).size;
        const stars = Math.min(5, 1 + [p.bd, p.dd, p.occ, p.portrait, kids > 3, age > 75].filter(Boolean).length);
        const col = gen === 0 ? '#2a7de1' : (() => { const st = T.start(tr); const fa = new Set(st?.father ? [st.father, ...T.ancestors(tr, st.father, 30).map(a => a.id)] : []); return fa.has(p.id) ? '#1e6b2f' : '#9b1c1c'; })();
        const stat = (i, label, v) => `<text x="${x + 5}" y="${H.r(y + 63 + i * 5)}" font-size="3.3" font-family="system-ui,sans-serif">${H.x(label)}</text><text x="${x + W - 5}" y="${H.r(y + 63 + i * 5)}" font-size="3.3" text-anchor="end" font-weight="700" font-family="system-ui,sans-serif">${H.x(v)}</text>`;
        return `<g data-card="${p.id}"><rect x="${x}" y="${y}" width="${W}" height="${Hc}" fill="#fffdf6" stroke="#111" stroke-width="0.7"/><rect x="${x}" y="${y}" width="${W}" height="9" fill="${col}"/>
            <text x="${x + 3}" y="${y + 6.3}" font-size="4" fill="#fff" font-weight="700" font-family="system-ui,sans-serif">${H.x(gen ? i18n('Génération {n}', {n: String(gen)}) : i18n('Moi'))}</text><text x="${x + W - 3}" y="${y + 6.3}" font-size="4" fill="#fff" text-anchor="end">${'★'.repeat(stars)}</text>
            ${H.face(T, p, x + 5, y + 12, W - 10, 32)}
            <text x="${x + W / 2}" y="${y + 50}" text-anchor="middle" font-size="${T.name(p).length > 22 ? 3.6 : 4.6}" font-weight="700">${H.x(T.name(p))}</text>
            <text x="${x + W / 2}" y="${y + 55}" text-anchor="middle" font-size="3.4" fill="#444">${H.x([T.life(p), T.place(tr, p.bplace)].filter(Boolean).join(' · '))}</text>
            ${stat(0, i18n('Métier'), (p.occ || '—').slice(0, 22))}${stat(1, i18n('Âge atteint'), age != null ? i18n('{n} ans', {n: String(age)}) : '—')}${stat(2, i18n('Enfants'), String(kids))}${stat(3, i18n('Lieux connus'), String(places))}
            <text x="${x + W - 3}" y="${y + Hc - 2.5}" text-anchor="end" font-size="2.8" fill="#777">${n}/${total}</text></g>`;
    }
    async function renderCards(host, T) {
        const tr = await T.tree();
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H.seg('gen', [['3', i18n('3 générations')], ['5', i18n('5 générations')], ['8', i18n('8 générations')], ['99', i18n('Tous les ancêtres')]], '5')}</div>`,
            intro: `<p class="h-l21-note">${esc(i18n('Une carte par ancêtre, au format des cartes à jouer (63 × 88 mm), neuf par page. Les étoiles disent ce qu’on sait déjà de lui ou d’elle ; le bandeau : vert côté père, rouge côté mère.'))}</p>`,
            draw: form => {
                const list = H.lineage(T, tr, Number(H.segVal(form, 'gen')) || 5); if (!list.length) return null;
                const pages = []; for (let i = 0; i < list.length; i += 9) pages.push(H.a4(list.slice(i, i + 9).map((x, k) => ancestorCard(T, tr, x.p, x.gen, i + k + 1, list.length, 9 + (k % 3) * 65, 12 + Math.floor(k / 3) * 91)).join('')));
                return {pages, title: i18n('Les cartes des ancêtres'), name: 'cartes-ancetres'};
            }});
    }
    F.push({key: 'cartes-ancetres', group: 'creer', icon: '🎴', title: 'Les cartes à collectionner des ancêtres', desc: 'Une carte par ancêtre, comme des cartes à échanger : portrait, dates, métier, âge, enfants, et des étoiles. Neuf par page A4.', render: renderCards});

    /* ═════════ 🧸 Le livre « Il était une fois… » ═════════ */
    H.kidStory = (T, tr, p) => {
        const g = (m, f, v) => T.g(p, m, f, v), out = [], first = p.first || T.name(p), at = T.place(tr, p.bplace);
        out.push(p.by ? (at ? g('Il était une fois, {when}, à {place}, un petit garçon qui s’appelait {first}.', 'Il était une fois, {when}, à {place}, une petite fille qui s’appelait {first}.', {when: T.on(p.bd, p.by), place: at, first}) : g('Il était une fois, {when}, un petit garçon qui s’appelait {first}.', 'Il était une fois, {when}, une petite fille qui s’appelait {first}.', {when: T.on(p.bd, p.by), first}))
            : g('Il était une fois un petit garçon qui s’appelait {first}.', 'Il était une fois une petite fille qui s’appelait {first}.', {first}));
        if (p.by) out.push(i18n('En ce temps-là, il n’y avait ni télévision ni téléphone portable : on s’éclairait à la bougie ou à la lampe, et on allait à pied presque partout.'));
        if (p.occ) out.push(g('Quand il fut grand, il devint {occ}.', 'Quand elle fut grande, elle devint {occ}.', {occ: p.occ}));
        (tr.fams.get(p.id) || []).forEach(fa => { const o = tr.byId.get(fa.a === p.id ? fa.b : fa.a); if (H.safe(o)) out.push(g('Un jour, il épousa {name}.', 'Un jour, elle épousa {name}.', {name: o.first || T.name(o)})); });
        const kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean);
        if (kids.length) { const named = kids.filter(H.safe).map(k => k.first).filter(Boolean); out.push(named.length ? i18n('Ils eurent {n} enfant(s) : {list}.', {n: String(kids.length), list: T.and(named)}) : i18n('Ils eurent {n} enfant(s).', {n: String(kids.length)})); }
        const age = p.dy && p.by ? p.dy - p.by : null; if (age != null) out.push(g('Il vécut jusqu’à {n} ans.', 'Elle vécut jusqu’à {n} ans.', {n: String(age)}));
        out.push(g('Et c’est un peu grâce à lui que notre famille est là aujourd’hui. Fin.', 'Et c’est un peu grâce à elle que notre famille est là aujourd’hui. Fin.'));
        return out;
    };
    async function renderKidsBook(host, T) {
        const tr = await T.tree(), list = tr.people.filter(H.safe), st = H.startSafe(T, tr); const def = T.ancestors(tr, T.start(tr)?.id || 0, 3).map(a => tr.byId.get(a.id)).find(H.safe) || st;
        if (!list.length) { injectCss(); host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🧸'}); return; }
        H.creation(host, T, {controls: `<label>${esc(i18n('L’ancêtre du livre'))}<select name="who">${H.personOptions(T, list, def?.id)}</select></label><label class="checkbox-line"><input type="checkbox" name="draw" checked> ${esc(i18n('Un cadre à dessiner sur chaque page'))}</label>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null;
                const s = H.kidStory(T, tr, p), frame = form.elements.draw.checked, title = i18n('Il était une fois {first}…', {first: p.first || T.name(p)});
                const cover = H.a4(`<rect x="15" y="15" width="180" height="267" fill="none" stroke="#111" stroke-width="1.5"/><text x="105" y="60" text-anchor="middle" font-size="16" font-weight="700">${H.x(title)}</text><text x="105" y="74" text-anchor="middle" font-size="6" fill="#555">${H.x(i18n('Une histoire vraie de notre famille'))}</text>${H.face(T, p, 55, 95, 100, 120)}<text x="105" y="240" text-anchor="middle" font-size="6">${H.x(i18n('Livre de : ____________________'))}</text>`);
                const pages = [cover, ...s.map((t, i) => H.a4(`${frame ? `<rect x="20" y="20" width="170" height="170" fill="none" stroke="#111" stroke-width="1" stroke-dasharray="3 2"/><text x="105" y="185" text-anchor="middle" font-size="4" fill="#999">${H.x(i18n('Dessine ici'))}</text>` : ''}${H.lines(22, frame ? 210 : 60, H.wrap(t, 34), 9, 1.35)}<text x="105" y="285" text-anchor="middle" font-size="5" fill="#555">${i + 2}</text>`))];
                return {pages, title, name: title};
            }});
    }
    F.push({key: 'livre-enfants', group: 'creer', icon: '🧸', title: 'Le livre « Il était une fois… »', desc: 'La vraie vie d’un ancêtre racontée aux enfants, une phrase par page, avec un cadre pour dessiner : un petit livre à imprimer.', render: renderKidsBook});

    /* ═════════ 🅰️ L'abécédaire de la famille ═════════ */
    H.abc = (T, tr) => {
        const pool = []; tr.people.filter(H.safe).forEach(p => { if (p.first) pool.push({w: p.first.split(/[\s-]/)[0], what: i18n('prénom de {name}', {name: T.name(p)}), k: 0}); });
        tr.people.filter(H.safe).forEach(p => { if (p.last) pool.push({w: p.last, what: i18n('nom de famille'), k: 1}); if (p.occ) pool.push({w: p.occ, what: i18n('métier de {name}', {name: T.name(p)}), k: 3}); [p.bplace, p.dplace].forEach(id => { const n = T.place(tr, id); if (n) pool.push({w: n, what: i18n('un lieu de la famille'), k: 2}); }); });
        const used = new Set();
        return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L => { const c = pool.filter(x => H.up(x.w)[0] === L).sort((a, b) => a.k - b.k); const pick = c.find(x => !used.has(H.up(x.w))) || c[0] || null; if (pick) used.add(H.up(pick.w)); return {L, pick}; });
    };
    async function renderAbc(host, T) {
        const tr = await T.tree();
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('La mise en page'))}</span>${H.seg('lay', [['grid', i18n('Une affiche (toutes les lettres)')], ['pages', i18n('Une page par lettre, à colorier')]], 'grid')}</div>`,
            draw: form => {
                const abc = H.abc(T, tr), lay = H.segVal(form, 'lay'), title = i18n('L’abécédaire de la famille');
                if (lay === 'pages') return {pages: abc.map(({L, pick}) => H.a4(`<text x="105" y="160" text-anchor="middle" font-size="150" font-weight="900" fill="none" stroke="#111" stroke-width="1.2">${L}</text><text x="105" y="205" text-anchor="middle" font-size="16" font-weight="700">${H.x(pick ? pick.w : i18n('(à compléter)'))}</text><text x="105" y="216" text-anchor="middle" font-size="6" fill="#555">${H.x(pick ? pick.what : '')}</text>`)), title, name: 'abecedaire'};
                let s = `<text x="105" y="16" text-anchor="middle" font-size="9" font-weight="700">${H.x(title)}</text>`;
                abc.forEach(({L, pick}, i) => { const x = 10 + (i % 4) * 48, y = 22 + Math.floor(i / 4) * 39; s += `<rect x="${x}" y="${y}" width="46" height="37" fill="#fffdf6" stroke="#111" stroke-width="0.6"/><text x="${x + 4}" y="${y + 16}" font-size="15" font-weight="900" fill="#2a7de1">${L}</text><text x="${x + 23}" y="${y + 25}" text-anchor="middle" font-size="${pick && pick.w.length > 14 ? 3.4 : 4.4}" font-weight="700">${H.x(pick ? pick.w : '…')}</text><text x="${x + 23}" y="${y + 31}" text-anchor="middle" font-size="2.6" fill="#555">${H.x(pick ? pick.what.slice(0, 40) : i18n('(à compléter)'))}</text>`; });
                return {pages: [H.a4(s)], title, name: 'abecedaire'};
            }});
    }
    F.push({key: 'abecedaire', group: 'creer', icon: '🅰️', title: 'L’abécédaire de la famille', desc: 'De A à Z, les prénoms, noms, lieux et métiers de la famille : une affiche, ou une page par lettre à colorier.', render: renderAbc});

    /* ═════════ 📚 L'ex-libris (raccourci vers « Signatures et sceaux ») ═════════ */
    const surnameOf = (T, tr) => { const st = H.startSafe(T, tr) || T.start(tr); if (st?.last) return st.last.toUpperCase(); const c = new Map(); tr.people.forEach(p => { if (p.last) c.set(p.last, (c.get(p.last) || 0) + 1); }); return ([...c].sort((a, b) => b[1] - a[1])[0]?.[0] || '').toUpperCase(); };
    H.surname = surnameOf;
    function ownExLibris(ini, top, bottom) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130"><rect x="2" y="2" width="96" height="126" fill="#fffdf6" stroke="#111" stroke-width="2"/><rect x="7" y="7" width="86" height="116" fill="none" stroke="#111" stroke-width="0.6"/><text x="50" y="24" text-anchor="middle" font-size="9" letter-spacing="1.5" font-family="Georgia,serif">EX-LIBRIS</text><text x="50" y="78" text-anchor="middle" font-size="34" font-style="italic" font-family="Georgia,serif">${H.x(ini)}</text><text x="50" y="104" text-anchor="middle" font-size="7" font-family="Georgia,serif">${H.x(top)}</text><text x="50" y="115" text-anchor="middle" font-size="6" fill="#555" font-family="Georgia,serif">${H.x(bottom)}</text></svg>`;
    }
    async function renderExLibris(host, T) {
        const tr = await T.tree(), last = surnameOf(T, tr), SI = ext.sealInternals, colors = SI?.COLORS ? Object.entries(SI.COLORS) : [];
        const ini = (last[0] || 'F'), place = T.place(tr, (H.startSafe(T, tr) || {}).bplace);
        const openSeal = () => { if (!ext.openSeals) { T.toast(i18n('« Signatures et sceaux » n’est pas disponible ici.'), 'error'); return; }
            ext.openSeals(null, {mode: 'seal'});
            setTimeout(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(), f = d?.querySelector('form'); if (!f?.elements.shape) return; const e = f.elements, fm = document.querySelector('[data-l21-form]');
                d.querySelector('[data-sl-mode="seal"]')?.click(); e.shape.value = 'exlibris'; if (fm) { e.initials.value = fm.elements.ini.value; e.top.value = fm.elements.top.value; e.bottom.value = fm.elements.bottom.value; if (fm.elements.color && [...e.color.options].some(o => o.value === fm.elements.color.value)) e.color.value = fm.elements.color.value; }
                e.shape.dispatchEvent(new Event('change', {bubbles: true})); }, 120); };
        H.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('L’ex-libris existe dans « 🔤 Signatures et sceaux » (forme « 📚 Ex-libris »), qui l’ouvre dans le Dessin vectoriel pour le retoucher. Ici, l’aperçu et une planche de 12 à coller dans les livres de la famille.'))}</p>`,
            primary: ro() ? null : {label: i18n('🔤 Ouvrir dans Signatures et sceaux'), attrs: 'data-exl-open', run: openSeal},
            controls: `<label>${esc(i18n('Initiales'))}<input name="ini" maxlength="4" value="${esc(ini)}" size="5"></label><label>${esc(i18n('Ligne du haut'))}<input name="top" maxlength="40" value="${esc(i18n('FAMILLE {name}', {name: last || 'MAZAUD'}))}"></label><label>${esc(i18n('Ligne du bas'))}<input name="bottom" maxlength="40" value="${esc(place || '')}"></label>
                ${colors.length ? `<label>${esc(i18n('Couleur'))}<select name="color">${colors.map(([k, v]) => `<option value="${esc(k)}">${esc(i18n(v.label))}</option>`).join('')}</select></label>` : ''}`,
            draw: form => {
                const e = form.elements; let one = '';
                try { if (SI?.buildSeal && ext.vectorInternals?.docSvg) one = ext.vectorInternals.docSvg(SI.buildSeal({initials: e.ini.value || 'F', letters: Object.keys(SI.LETTERS || {})[0], shape: 'exlibris', color: e.color?.value || Object.keys(SI.COLORS || {})[0], top: e.top.value, bottom: e.bottom.value, bigMiddle: true, seed: 3})); } catch (_) { one = ''; }
                if (!/<svg/.test(one)) one = ownExLibris(e.ini.value || 'F', e.top.value, e.bottom.value);
                const inner = one.replace(/^[\s\S]*?<svg/, '<svg'), data = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(inner);
                let s = ''; for (let k = 0; k < 12; k++) s += `<image href="${data}" x="${12 + (k % 3) * 63}" y="${14 + Math.floor(k / 3) * 70}" width="58" height="66" preserveAspectRatio="xMidYMid meet"/>`;
                return {pages: [inner, H.a4(s)], printPages: [H.a4(s)], title: i18n('Ex-libris'), name: 'ex-libris'};
            }});
    }
    F.push({key: 'ex-libris', group: 'creer', icon: '📚', title: 'L’ex-libris de la famille', desc: 'Le petit papier collé dans les livres de la famille : initiales, nom, lieu. Raccourci vers « Signatures et sceaux », et une planche de 12.', render: renderExLibris});

    /* ═════════ 🏷️ Les étiquettes (confiture, vin, bocaux) ═════════ */
    /** 🍾 le petit arbre du millésime : la personne (ou le couple) en bas, 2 générations au-dessus ; les disparus avec leur prénom, les vivants en feuilles sans nom */
    const vintageTree = (tr, roots, x, y, w, h, ink = '#1e6b3a') => {
        const levels = [roots]; for (let g = 1; g <= 2; g++) levels.push(levels[g - 1].flatMap(p => (p ? [tr.byId.get(p.father) || null, tr.byId.get(p.mother) || null] : [null, null])));
        const pos = (g, i) => ({cx: x + w * (i + 0.5) / levels[g].length, cy: y + h * [0.8, 0.48, 0.16][g]}), first = p => String(p?.first || '').split(/[\s-]/)[0];
        let s = `<path d="M${H.r(x + w / 2)},${H.r(y + h)} L${H.r(x + w / 2)},${H.r(y + h * 0.8)}" stroke="#6d4c41" stroke-width="${H.r(Math.max(0.6, w / 40))}"/>`;
        levels.forEach((lv, g) => lv.forEach((p, i) => { if (!p) return; const a = pos(g, i);
            if (g === 0 && lv.length > 1) s += `<line x1="${H.r(a.cx)}" y1="${H.r(a.cy)}" x2="${H.r(x + w / 2)}" y2="${H.r(y + h * 0.8)}" stroke="#6d4c41" stroke-width="0.4"/>`;
            if (g > 0) { const c = pos(g - 1, Math.floor(i / 2)); s += `<line x1="${H.r(a.cx)}" y1="${H.r(a.cy)}" x2="${H.r(c.cx)}" y2="${H.r(c.cy)}" stroke="#6d4c41" stroke-width="0.35"/>`; } }));
        levels.forEach((lv, g) => lv.forEach((p, i) => { if (!p) return; const a = pos(g, i), rw = Math.min(w / lv.length * 0.46, 9), rh = Math.min(h * 0.1, 3.4);
            s += `<ellipse cx="${H.r(a.cx)}" cy="${H.r(a.cy)}" rx="${H.r(rw)}" ry="${H.r(rh)}" fill="${H.safe(p) ? '#e8f3e1' : '#7cb342'}" stroke="${ink}" stroke-width="0.25"/>`;
            if (H.safe(p) && first(p)) s += `<text x="${H.r(a.cx)}" y="${H.r(a.cy + rh * 0.4)}" text-anchor="middle" font-size="${H.r(Math.min(2.6, rw * 0.42))}">${H.x(first(p).slice(0, 12))}</text>`; }));
        return s; };
    /** 🎒 les étiquettes nominatives (cartable, vêtements) : le prénom tapé n'est jamais gardé (un enfant vivant) ; le blason vient du nom tapé, pas de l'arbre */
    const nameLabels = (form, famName) => {
        const e = form.elements, iron = H.segVal(form, 'nsheet') === 'iron', deco = H.segVal(form, 'ndeco') || 'blason', animal = e.nanimal?.value || '🦊';
        const typed = String(e.nname?.value || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30), name = typed || i18n('Prénom NOM');
        const parts = name.split(' '), ini = (parts.length > 1 ? parts[parts.length - 1] : famName || name)[0]?.toUpperCase() || '?';
        const dy = Math.max(-10, Math.min(15, Number(e.nmt?.value) || 0)), dx = Math.max(-10, Math.min(15, Number(e.nml?.value) || 0));
        form.querySelector('[data-ml-iron]').hidden = !iron;
        const [cols, rows, w, h, gx, gy, x0, y0] = iron ? [3, 18, 62, 13, 4, 2.5, 6, 10] : [3, 8, 70, 37, 0, 0, 0, 0.5];
        const pal = ['#c0392b', '#1f4e9a', '#2f6b3a', '#b26a00'], col = pal[(ini.charCodeAt(0) || 0) % pal.length];
        const shield = (x, y, sz) => `<path d="M${H.r(x)} ${H.r(y)} h${H.r(sz)} v${H.r(sz * 0.55)} q0 ${H.r(sz * 0.4)} ${H.r(-sz / 2)} ${H.r(sz * 0.5)} q${H.r(-sz / 2)} ${H.r(-sz * 0.1)} ${H.r(-sz / 2)} ${H.r(-sz * 0.5)} z" fill="${col}" stroke="#111" stroke-width="0.4"/><path d="M${H.r(x)} ${H.r(y + sz * 0.3)} h${H.r(sz)}" stroke="#f3d36b" stroke-width="${H.r(sz * 0.08)}"/><text x="${H.r(x + sz / 2)}" y="${H.r(y + sz * 0.72)}" text-anchor="middle" font-size="${H.r(sz * 0.42)}" font-weight="800" fill="#fff">${H.x(ini)}</text>`;
        let s = '';
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const x = x0 + dx + i * (w + gx), y = y0 + dy + j * (h + gy), sz = h * (iron ? 0.78 : 0.5), has = deco !== 'none', tx = has ? x + sz + (iron ? 3 : 7) : x + 3, tw = x + w - 3 - tx;
            const fs = Math.min(h * (iron ? 0.5 : 0.24), tw / Math.max(4, name.length * 0.56));
            s += `<rect x="${H.r(x)}" y="${H.r(y)}" width="${w}" height="${h}" rx="${iron ? 1 : 3}" fill="#fff" stroke="#bbb" stroke-width="0.25" stroke-dasharray="${iron ? '1 1' : 'none'}"/>`;
            if (deco === 'blason') s += shield(x + (iron ? 1.5 : 4), y + (h - sz * 1.05) / 2, sz);
            else if (deco === 'animal') s += `<text x="${H.r(x + (iron ? 1.5 : 4) + sz / 2)}" y="${H.r(y + h / 2 + sz * 0.33)}" text-anchor="middle" font-size="${H.r(sz * 0.9)}">${animal}</text>`;
            s += `<text x="${H.r(has ? tx + tw / 2 : x + w / 2)}" y="${H.r(y + h / 2 + fs * 0.35)}" text-anchor="middle" font-size="${H.r(fs)}" font-weight="800" fill="#111">${H.x(name)}</text>`;
        }
        if (iron && e.nmirror?.checked) s = `<g transform="translate(210 0) scale(-1 1)">${s}</g>`;
        return {pages: [H.a4(s)], title: i18n('Étiquettes nominatives'), name: 'etiquettes-nominatives'};
    };
    async function renderLabels(host, T) {
        const tr = await T.tree(), last = surnameOf(T, tr), places = [...new Set(tr.people.filter(H.safe).flatMap(p => [T.place(tr, p.bplace), T.place(tr, p.dplace)]).filter(Boolean))].sort();
        const recipes = await T.api('tresor_memories', {kind: 'recipe'}).then(r => r.items || []).catch(() => []);
        const year = new Date().getFullYear(), kioskOn = document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST, show = p => !!p && (kioskOn ? H.safe(p) : !p.priv);
        // 🍾 le millésime : un mariage (l'année des noces) ou une naissance, choisis dans l'arbre ; en consultation, seulement les disparus
        const couples = tr.families.filter(f => f.my && show(tr.byId.get(f.a)) && show(tr.byId.get(f.b))).sort((a, b) => b.my - a.my).slice(0, 400);
        const nm = p => (H.safe(p) ? T.name(p) : i18n('une personne vivante')), coupleName = f => `${nm(tr.byId.get(f.a))} & ${nm(tr.byId.get(f.b))} · ${f.my}`; // un vivant n'est jamais nommé, même dans la liste
        const born = tr.people.filter(p => p.by && H.safe(p)).sort((a, b) => T.name(a).localeCompare(T.name(b), 'fr')).slice(0, 2000);
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Pour'))}</span>${H.seg('kind', [['jam', i18n('🍓 Confiture (couvercle rond)')], ['wine', i18n('🍷 Bouteille')], ['jar', i18n('🫙 Bocal')], ['nom', i18n('🎒 Nominatives')]], 'jam')}</div>
                <label data-ml-nom hidden>${esc(i18n('Prénom NOM (tapé ici, jamais gardé)'))}<input name="nname" maxlength="30" data-nosave autocomplete="off" placeholder="${esc(i18n('ex. Léo DURAND'))}"></label>
                <div data-ml-nom hidden><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H.seg('ndeco', [['blason', i18n('Le blason rigolo de la famille')], ['animal', i18n('Un animal')], ['none', i18n('Aucun')]], 'blason')}</div>
                <label data-ml-nom hidden>${esc(i18n('L’animal'))}<select name="nanimal">${['🦊', '🐻', '🐰', '🐱', '🐶', '🦉', '🐢', '🦋', '🐞', '🐳'].map(a => `<option>${a}</option>`).join('')}</select></label>
                <div data-ml-nom hidden><span class="pk-lab">${esc(i18n('La planche'))}</span>${H.seg('nsheet', [['sticker', i18n('Autocollantes · 24 par A4 (70 × 37 mm)')], ['iron', i18n('Thermocollantes (vêtements) · 54 par A4')]], 'sticker')}</div>
                <label data-ml-nom hidden>${esc(i18n('Décaler en haut (mm)'))}<input name="nmt" type="number" min="-10" max="15" step="0.5" value="0" style="width:80px"></label>
                <label data-ml-nom hidden>${esc(i18n('Décaler à gauche (mm)'))}<input name="nml" type="number" min="-10" max="15" step="0.5" value="0" style="width:80px"></label>
                <label class="checkbox-line" data-ml-nom data-ml-iron hidden><input type="checkbox" name="nmirror" checked> ${esc(i18n('↔ En miroir (papier transfert pour tissu clair)'))}</label>
                <label data-ml-food>${esc(i18n('Ce qu’il y a dedans'))}<input name="what" maxlength="40" placeholder="${esc(i18n('Confiture de mirabelles'))}" value="${esc(i18n('Confiture de mirabelles'))}"></label>
                ${recipes.length ? `<label data-ml-food>${esc(i18n('Ou une recette de la famille'))}<select name="recipe"><option value="">—</option>${recipes.map(r => `<option>${esc(r.title)}</option>`).join('')}</select></label>` : ''}
                <label data-ml-food>${esc(i18n('De la part de'))}<input name="from" maxlength="50" value="${esc(i18n('La cuisine de la famille {name}', {name: last || 'LACOMBE'}))}"></label>
                <label data-ml-food>${esc(i18n('Le lieu'))}<select name="place"><option value="">—</option>${places.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
                <div data-ml-food><span class="pk-lab">${esc(i18n('L’année'))}</span>${H.seg('ymode', [['hand', i18n('Tapée à la main')], ['tree', i18n('🍾 Un millésime de l’arbre')]], 'hand')}</div>
                <label data-ml-hand>${esc(i18n('L’année'))}<input name="year" type="number" min="1900" max="2200" value="${year}" style="width:90px"></label>
                <div data-ml-tree hidden><span class="pk-lab">${esc(i18n('Le millésime de'))}</span>${H.seg('mof', [['mariage', i18n('un mariage')], ['naissance', i18n('une naissance')]], 'mariage')}</div>
                <label data-ml-couple hidden>${esc(i18n('Le couple'))}<select name="couple">${couples.length ? couples.map(f => `<option value="${f.id}">${esc(coupleName(f))}</option>`).join('') : `<option value="">${esc(i18n('(aucun mariage daté dans l’arbre)'))}</option>`}</select></label>
                <label data-ml-born hidden>${esc(i18n('La personne'))}<select name="born">${born.map(p => `<option value="${p.id}">${esc(T.name(p))} · ${p.by}</option>`).join('')}</select></label>
                <label data-ml-names hidden>${esc(i18n('Les prénoms à écrire (tapés ici, jamais gardés)'))}<input name="names" maxlength="40" data-nosave autocomplete="off" placeholder="${esc(i18n('ex. Jeanne & Pierre'))}"></label>
                <label class="checkbox-line" data-ml-treebox hidden><input type="checkbox" name="mtree" checked> ${esc(i18n('🌳 Un petit arbre sur l’étiquette (2 générations au-dessus)'))}</label>
                <p class="h-l21-note" data-ml-note hidden></p>
                <div data-ml-food><span class="pk-lab">${esc(i18n('Le style'))}</span>${H.seg('style', [['old', i18n('À l’ancienne')], ['check', i18n('Vichy')]], 'old')}</div>`,
            draw: form => {
                const nom = H.segVal(form, 'kind') === 'nom'; form.querySelectorAll('[data-ml-food]').forEach(x => { x.hidden = nom; }); form.querySelectorAll('[data-ml-nom]').forEach(x => { x.hidden = !nom; });
                if (nom) { ['hand', 'tree', 'couple', 'born', 'names', 'treebox', 'note'].forEach(k => { form.querySelector(`[data-ml-${k}]`).hidden = true; }); return nameLabels(form, last); } // 🎒 lot 31 : les étiquettes nominatives
                const e = form.elements, kind = H.segVal(form, 'kind'), st = H.segVal(form, 'style'), what = (e.recipe?.value || e.what.value || '').trim(), vin = H.segVal(form, 'ymode') === 'tree', mof = H.segVal(form, 'mof') || 'mariage';
                // 🍾 le millésime : l'année vient de l'arbre ; les noms des vivants ne s'impriment jamais (seulement les prénoms tapés ici)
                const fam = vin && mof === 'mariage' ? tr.families.find(f => f.id === Number(e.couple?.value)) : null, who = vin && mof === 'naissance' ? tr.byId.get(Number(e.born?.value)) : null;
                const roots = fam ? [tr.byId.get(fam.a), tr.byId.get(fam.b)].filter(Boolean) : who ? [who] : [], vy = fam ? fam.my : who ? who.by : null;
                const typed = String(e.names?.value || '').replace(/[<>]/g, '').trim().slice(0, 40), names = typed || (roots.length && roots.every(H.safe) ? roots.map(p => String(p.first || '').split(/[\s-]/)[0]).filter(Boolean).join(' & ') : '');
                const tree = vin && e.mtree?.checked && roots.length && kind !== 'jam', yv = vin ? (vy ? i18n('Millésime {y}', {y: String(vy)}) : '') : e.year.value;
                form.querySelector('[data-ml-hand]').hidden = vin; form.querySelector('[data-ml-tree]').hidden = !vin; form.querySelector('[data-ml-couple]').hidden = !vin || mof !== 'mariage'; form.querySelector('[data-ml-born]').hidden = !vin || mof !== 'naissance';
                form.querySelector('[data-ml-names]').hidden = !vin; form.querySelector('[data-ml-treebox]').hidden = !vin;
                const nt = form.querySelector('[data-ml-note]'); nt.hidden = !vin || !roots.length; nt.textContent = roots.some(p => !H.safe(p)) ? i18n('Vivants : leur nom ne s’imprime pas, seulement les prénoms tapés. Dans le petit arbre, les ancêtres disparus ont leur prénom, les vivants sont des feuilles sans nom.') : i18n('Dans le petit arbre, les ancêtres disparus ont leur prénom, les vivants sont des feuilles sans nom.') + (kind === 'jam' ? ' ' + i18n('(Pas de petit arbre sur les couvercles de confiture : trop petits.)') : '');
                const sub = [e.from.value, e.place.value, vin ? '' : e.year.value].filter(Boolean);
                const deco = (x, y, w, h) => st === 'check' ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${vid})"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fbf3df"/>`;
                // le motif Vichy : posé une seule fois (un id par dessin), toutes les étiquettes le reprennent
                const vid = 'vichy' + (++vichyN); // un id par dessin (l'aperçu et la fenêtre d'impression peuvent être dans la page ensemble)
                let s = st === 'check' ? `<defs><pattern id="${vid}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#fff"/><rect width="3" height="6" fill="#e9a3a3" opacity=".6"/><rect width="6" height="3" fill="#e9a3a3" opacity=".6"/></pattern></defs>` : '', n = 0;
                if (kind === 'jam') { for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const cx = 40 + i * 65, cy = 45 + j * 66; n++;
                    s += `<clipPath id="c${n}"><circle cx="${cx}" cy="${cy}" r="30"/></clipPath><g clip-path="url(#c${n})">${deco(cx - 30, cy - 30, 60, 60)}</g><circle cx="${cx}" cy="${cy}" r="30" fill="none" stroke="#111" stroke-width="0.8"/><circle cx="${cx}" cy="${cy}" r="18" fill="#fff" stroke="#8a2a2a" stroke-width="0.5"/>${H.lines(cx, cy - 3, H.wrap(what, 16).slice(0, 2), 4.2, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="${vin ? 2.8 : 3.4}">${H.x(yv)}</text>${vin && names ? `<text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="2.4" font-style="italic">${H.x(names)}</text>` : ''}<text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="2.6">${H.x((e.from.value || '').slice(0, 34))}</text>`; } }
                else { const [cols, rows, w, h] = kind === 'wine' ? [2, 2, 85, 115] : [2, 5, 88, 50];
                    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = 14 + i * (w + 8), y = 14 + j * (h + 6);
                        s += `${deco(x, y, w, h)}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="0.8"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" fill="${st === 'check' ? '#fff' : 'none'}" stroke="#111" stroke-width="0.3"/>`;
                        if (!vin) { s += `${H.lines(x + w / 2, y + h * 0.38, H.wrap(what, kind === 'wine' ? 18 : 26).slice(0, 3), kind === 'wine' ? 8 : 6, 1.2, 'text-anchor="middle" font-weight="700"')}${H.lines(x + w / 2, y + h * 0.72, sub, kind === 'wine' ? 4.4 : 3.4, 1.3, 'text-anchor="middle" fill="#333"')}`; continue; }
                        if (kind === 'wine') { s += `${H.lines(x + w / 2, y + 15, H.wrap(what, 20).slice(0, 2), 6.4, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${x + w / 2}" y="${y + 33}" text-anchor="middle" font-size="7.4" font-weight="700" fill="#7a1f2b">${H.x(yv)}</text>${names ? `<text x="${x + w / 2}" y="${y + 41}" text-anchor="middle" font-size="4.6" font-style="italic">${H.x(names)}</text>` : ''}`;
                            if (tree) s += vintageTree(tr, roots, x + 6, y + 45, w - 12, 50);
                            s += H.lines(x + w / 2, y + (tree ? 102 : 80), sub, 3.6, 1.3, 'text-anchor="middle" fill="#333"'); }
                        else { const tx = tree ? x + w * 0.3 : x + w / 2; s += `${H.lines(tx, y + 13, H.wrap(what, tree ? 16 : 26).slice(0, 2), 4.8, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${tx}" y="${y + 27}" text-anchor="middle" font-size="5.2" font-weight="700" fill="#7a1f2b">${H.x(yv)}</text>${names ? `<text x="${tx}" y="${y + 33}" text-anchor="middle" font-size="3.4" font-style="italic">${H.x(names)}</text>` : ''}${H.lines(tx, y + 40, sub.slice(0, 2), 2.8, 1.2, 'text-anchor="middle" fill="#333"')}`;
                            if (tree) s += vintageTree(tr, roots, x + w * 0.56, y + 4, w * 0.4, h - 8); } } }
                const label = vin && vy ? i18n('Millésime {y}', {y: String(vy)}) : what;
                return {pages: [H.a4(s)], title: i18n('Étiquettes : {what}', {what: label}), name: `etiquettes-${label}`};
            }});
    }
    F.push({key: 'etiquettes', group: 'creer', icon: '🏷️', title: 'Les étiquettes de la famille', desc: 'Pour les pots de confiture, les bouteilles et les bocaux : le nom de la recette, de qui ça vient, le lieu et l’année — ou le millésime d’un mariage ou d’une naissance, avec un petit arbre. Une planche A4.', render: renderLabels});

    /* ═════════ 🎫 Le timbre-poste de la famille (de fantaisie) ═════════ */
    H.FANTASY = 'TIMBRE DE FANTAISIE · SANS VALEUR POSTALE';
    function stampSvg(T, p, label, value, year, x, y, w = 40, h = 48) {
        let perf = ''; const r = 1.3, step = 4;
        for (let k = x + 2; k <= x + w - 1; k += step) perf += `<circle cx="${H.r(k)}" cy="${y}" r="${r}"/><circle cx="${H.r(k)}" cy="${y + h}" r="${r}"/>`;
        for (let k = y + 2; k <= y + h - 1; k += step) perf += `<circle cx="${x}" cy="${H.r(k)}" r="${r}"/><circle cx="${x + w}" cy="${H.r(k)}" r="${r}"/>`;
        return `<g data-stamp><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#bbb" stroke-width="0.2"/><g fill="#fff" stroke="#bbb" stroke-width="0.2">${perf}</g><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" fill="#e8f0f8" stroke="#1f4f8a" stroke-width="0.5"/>
            ${p ? H.face(T, p, x + 5, y + 5, w - 10, h - 19) : `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 19}" fill="#cfe0f2"/><path d="M${x + 8} ${y + h - 16} l8 -10 6 6 5 -8 8 12z" fill="#1f4f8a"/>`}
            <text x="${x + 5}" y="${y + h - 9}" font-size="3" font-weight="700" fill="#1f4f8a" font-family="system-ui,sans-serif">${H.x(label.slice(0, 24))}</text><text x="${x + w - 5}" y="${y + h - 9}" font-size="3.4" font-weight="900" fill="#9b1c1c" text-anchor="end" font-family="system-ui,sans-serif">${H.x(value)}</text>
            <text x="${x + 5}" y="${y + h - 5.2}" font-size="1.55" fill="#333" font-family="system-ui,sans-serif">${H.x(i18n(H.FANTASY))} · ${H.x(year)}</text></g>`;
    }
    H.stampSvg = stampSvg;
    async function renderStamp(host, T) {
        const tr = await T.tree(), list = tr.people.filter(H.safe), last = surnameOf(T, tr), def = list.find(p => p.portrait) || list[0];
        H.creation(host, T, {intro: `<p class="h-l21-warn">${esc(i18n('Un timbre de fantaisie, pour jouer ou décorer une lettre de famille : il porte toujours « timbre de fantaisie, sans valeur postale » et ne doit pas être collé pour affranchir un courrier.'))}</p>`,
            controls: `<label>${esc(i18n('Le portrait'))}<select name="who"><option value="">${esc(i18n('— un paysage —'))}</option>${H.personOptions(T, list, def?.id)}</select></label>
                <label>${esc(i18n('Le nom'))}<input name="label" maxlength="24" value="${esc(i18n('FAMILLE {name}', {name: last || 'DURAND'}))}"></label>
                <label>${esc(i18n('La valeur (pour rire)'))}<select name="value">${['1 câlin', '2 bisous', '1 sourire', '3 histoires'].map(v => `<option value="${esc(i18n(v))}">${esc(i18n(v))}</option>`).join('')}</select></label>
                <label>${esc(i18n('L’année'))}<input name="year" type="number" value="${new Date().getFullYear()}" style="width:90px"></label>`,
            draw: form => {
                const e = form.elements, p = tr.byId.get(Number(e.who.value)) || null; let s = `<text x="105" y="12" text-anchor="middle" font-size="5" font-weight="700">${H.x(i18n('Planche de timbres de fantaisie'))}</text>`;
                for (let k = 0; k < 20; k++) s += stampSvg(T, p, e.label.value, e.value.value, e.year.value, 16 + (k % 4) * 46, 20 + Math.floor(k / 4) * 54);
                s += `<text x="105" y="292" text-anchor="middle" font-size="3.4" fill="#9b1c1c">${H.x(i18n(H.FANTASY))}</text>`;
                return {pages: [H.a4(s)], title: i18n('Timbres de fantaisie'), name: 'timbres-fantaisie'};
            }});
    }
    F.push({key: 'timbre-famille', group: 'creer', icon: '🎫', title: 'Le timbre de la famille (de fantaisie)', desc: 'Un timbre dentelé avec un portrait ou un paysage et le nom de la famille, pour jouer : il porte toujours « sans valeur postale ».', render: renderStamp});

    /* ═════════ 🏘️ La maquette en papier de la maison de famille ═════════ */
    /** le patron : murs (avec pignons), toit, languettes à coller ; mesures en mm (W façade, D côté, Hm hauteur des murs, R hauteur du toit) */
    H.houseNet = ({W = 80, D = 50, Hm = 45, R = 25, win = 2, color = '#efe6d2', shut = '#2f6b3a', name = ''} = {}) => {
        const cut = 'fill="none" stroke="#111" stroke-width="0.5"', fold = 'stroke="#111" stroke-width="0.35" stroke-dasharray="2 1.5"', tab = (pts) => `<polygon points="${pts}" fill="#ddd" stroke="#111" stroke-width="0.4"/>`;
        const windows = (x, y, w, n, door) => { let s = ''; const ww = 9, wh = 11; for (let i = 0; i < n; i++) { const cx = x + (w * (i + 1)) / (n + 1) - ww / 2; s += `<rect x="${H.r(cx)}" y="${y + 8}" width="${ww}" height="${wh}" fill="#bcd3e6" stroke="#111" stroke-width="0.3"/><line x1="${H.r(cx + ww / 2)}" y1="${y + 8}" x2="${H.r(cx + ww / 2)}" y2="${y + 8 + wh}" stroke="#111" stroke-width="0.3"/><rect x="${H.r(cx - 4)}" y="${y + 8}" width="3.5" height="${wh}" fill="${shut}"/><rect x="${H.r(cx + ww + 0.5)}" y="${y + 8}" width="3.5" height="${wh}" fill="${shut}"/>`; }
            if (door) s += `<rect x="${H.r(x + w / 2 - 5)}" y="${y + Hm - 18}" width="10" height="18" fill="#7a4a24" stroke="#111" stroke-width="0.3"/>`; return s; };
        const wallRow = (x, y, first, second, firstDoor) => { // façade (W) + côté (D, avec pignon) + languette
            const gx = x + W, s = `<polygon points="${x},${y} ${gx},${y} ${gx},${y} ${gx + D / 2},${y - R} ${gx + D},${y} ${gx + D},${y + Hm} ${x},${y + Hm}" fill="${color}" ${cut}/>`;
            return s + windows(x, y, W, first, firstDoor) + windows(gx, y, D, second, false) + `<line x1="${gx}" y1="${y}" x2="${gx}" y2="${y + Hm}" ${fold}/>` + tab(`${gx + D},${y} ${gx + D + 7},${y + 4} ${gx + D + 7},${y + Hm - 4} ${gx + D},${y + Hm}`)
                + tab(`${x},${y + Hm} ${x + 4},${y + Hm + 6} ${gx - 4},${y + Hm + 6} ${gx},${y + Hm}`) + tab(`${gx},${y + Hm} ${gx + 4},${y + Hm + 6} ${gx + D - 4},${y + Hm + 6} ${gx + D},${y + Hm}`);
        };
        const slope = Math.sqrt((D / 2) ** 2 + R ** 2), ov = 4, rw = W + 2 * ov, ry = 30 + 2 * (Hm + R + 14);
        let s = `<text x="105" y="12" text-anchor="middle" font-size="6" font-weight="700">${H.x(name)}</text><text x="105" y="18" text-anchor="middle" font-size="3.2" fill="#555">${H.x(i18n('Couper les traits pleins, plier les pointillés, coller les languettes grises.'))}</text>`;
        s += wallRow(14, 26 + R, win, 1, true) + wallRow(14, 26 + R + Hm + R + 14, win, 1, false);
        s += `<rect x="14" y="${H.r(ry)}" width="${H.r(rw)}" height="${H.r(2 * slope)}" fill="#a5452c" ${cut}/><line x1="14" y1="${H.r(ry + slope)}" x2="${H.r(14 + rw)}" y2="${H.r(ry + slope)}" ${fold}/>`;
        for (let k = 1; k < 8; k++) s += `<line x1="14" y1="${H.r(ry + (2 * slope * k) / 8)}" x2="${H.r(14 + rw)}" y2="${H.r(ry + (2 * slope * k) / 8)}" stroke="#7a2f1d" stroke-width="0.25"/>`;
        s += `<rect x="${H.r(14 + rw + 10)}" y="${H.r(ry)}" width="10" height="16" fill="#a5452c" ${cut}/><text x="${H.r(14 + rw + 15)}" y="${H.r(ry + 22)}" text-anchor="middle" font-size="2.6">${H.x(i18n('cheminée'))}</text>`;
        return H.a4(s);
    };
    async function renderHouse(host, T) {
        const tr = await T.tree(), houses = await T.api('houses').then(r => r.items || []).catch(() => []), last = surnameOf(T, tr);
        H.creation(host, T, {controls: `<label>${esc(i18n('Le nom'))}<input name="name" maxlength="50" value="${esc(houses[0]?.name || i18n('La maison de la famille {name}', {name: last || 'VALOMBRE'}))}"></label>
                <label>${esc(i18n('Façade (mm)'))}<input type="range" name="W" min="50" max="110" value="80"></label><label>${esc(i18n('Côté (mm)'))}<input type="range" name="D" min="30" max="70" value="50"></label>
                <label>${esc(i18n('Hauteur des murs (mm)'))}<input type="range" name="Hm" min="30" max="60" value="42"></label><label>${esc(i18n('Hauteur du toit (mm)'))}<input type="range" name="R" min="10" max="35" value="22"></label>
                <label>${esc(i18n('Fenêtres en façade'))}<select name="win">${[1, 2, 3, 4].map(n => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Les murs'))}</span>${H.seg('color', [['#efe6d2', i18n('Pierre claire')], ['#d9c3a0', i18n('Crépi ocre')], ['#c9c9c4', i18n('Granit')], ['#ffffff', i18n('Blanc, à colorier')]], '#efe6d2')}</div>
                <div><span class="pk-lab">${esc(i18n('Les volets'))}</span>${H.seg('shut', [['#2f6b3a', i18n('Verts')], ['#2a5d9b', i18n('Bleus')], ['#8a2a2a', i18n('Rouges')], ['#ffffff', i18n('Blancs')]], '#2f6b3a')}</div>`,
            draw: form => { const e = form.elements; return {pages: [H.houseNet({W: Number(e.W.value), D: Number(e.D.value), Hm: Number(e.Hm.value), R: Number(e.R.value), win: Number(e.win.value), color: H.segVal(form, 'color'), shut: H.segVal(form, 'shut'), name: e.name.value})], title: e.name.value || i18n('Maquette'), name: 'maquette-maison'}; }});
    }
    F.push({key: 'maquette-maison', group: 'creer', icon: '🏘️', title: 'La maquette en papier de la maison de famille', desc: 'Le patron à imprimer, découper, plier et coller : murs, pignons, fenêtres et volets, toit, cheminée. Aux mesures choisies.', render: renderHouse});
    ext.tresorRelated['maquette-maison'] = [[i18n('🏠 La maison de famille'), () => ext.tresors.open('maison-famille')]];

    /* ═════════ 🗓️ La frise murale géante (sur plusieurs feuilles) ═════════ */
    H.friseModel = (T, tr, ids) => {
        const ps = ids.map(i => tr.byId.get(i)).filter(p => H.safe(p) && p.by); if (!ps.length) return null;
        const y0 = Math.floor(Math.min(...ps.map(p => p.by)) / 10) * 10, y1 = Math.ceil(Math.max(...ps.map(p => p.dy || p.by + 1)) / 10) * 10 + 10;
        return {ps: ps.sort((a, b) => a.by - b.by), y0, y1};
    };
    async function renderFrise(host, T) {
        const tr = await T.tree(), st = T.start(tr);
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Qui'))}</span>${H.seg('who', [['line', i18n('Les ancêtres de la personne de départ')], ['all', i18n('Tout l’arbre')]], 'line')}</div>
                <div><span class="pk-lab">${esc(i18n('Longueur'))}</span>${H.seg('mm', [['2', i18n('2 mm par an')], ['3', i18n('3 mm par an')], ['5', i18n('5 mm par an (très grande)')]], '3')}</div>`,
            intro: `<p class="h-l21-note">${esc(i18n('Chaque feuille A4 (à l’italienne) se colle bord à bord sur la suivante : la bande grise « coller ici » se cache sous la feuille d’après. Les numéros disent l’ordre.'))}</p>`,
            draw: form => {
                const ids = H.segVal(form, 'who') === 'all' || !st ? tr.people.map(p => p.id) : [st.id, ...T.ancestors(tr, st.id, 12).map(a => a.id)];
                const m = H.friseModel(T, tr, ids); if (!m) return null;
                const k = Number(H.segVal(form, 'mm')) || 3, lane = 11, top = 30, total = (m.y1 - m.y0) * k + 20, pageW = 277, glue = 10, n = Math.max(1, Math.ceil(total / (pageW - glue)));
                const X = y => H.r(10 + (y - m.y0) * k);
                let body = '';
                for (let y = m.y0; y <= m.y1; y += 10) body += `<line x1="${X(y)}" y1="${top - 4}" x2="${X(y)}" y2="${top + m.ps.length * lane}" stroke="#ccc" stroke-width="0.3"/><text x="${X(y)}" y="${top - 6}" text-anchor="middle" font-size="4" font-weight="${y % 50 ? 400 : 700}">${y}</text>`;
                const lanes = []; m.ps.forEach(p => { const end = p.dy || p.by + 1; let l = lanes.findIndex(e => e < p.by - 6); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = end + 30;
                    const y = top + l * lane; body += `<rect x="${X(p.by)}" y="${y}" width="${H.r(Math.max(2, (end - p.by) * k))}" height="${lane - 3}" fill="${p.gender === 'female' ? '#f3c6c0' : '#c4dcf5'}" stroke="#111" stroke-width="0.4"/><text x="${H.r(X(p.by) + 1.5)}" y="${y + 5.5}" font-size="3.6" font-weight="700">${H.x(T.name(p))}</text><text x="${H.r(X(p.by) + 1.5)}" y="${y + 7.4}" font-size="2" fill="#333">${H.x([T.life(p), p.occ].filter(Boolean).join(' · '))}</text>`; });
                const H2 = top + lanes.length * lane + 10, pages = [];
                for (let i = 0; i < n; i++) { const x0 = i * (pageW - glue);
                    pages.push(H.a4(`<g transform="translate(${10 - x0},20)">${body}</g><rect x="${297 - 10 - glue}" y="0" width="${glue + 10}" height="210" fill="${i < n - 1 ? '#eee' : 'none'}" opacity=".9"/>${i < n - 1 ? `<text x="${297 - 12}" y="105" font-size="3.4" fill="#777" transform="rotate(90 ${297 - 12} 105)" text-anchor="middle">${H.x(i18n('coller ici la feuille {n}', {n: String(i + 2)}))}</text>` : ''}<text x="10" y="12" font-size="5" font-weight="700">${H.x(i18n('Notre frise'))}</text><text x="${297 - 25}" y="12" text-anchor="end" font-size="5">${i + 1} / ${n}</text>`, true, `data-frise-h="${H2}"`)); }
                return {pages, land: true, title: i18n('La frise de la famille'), name: 'frise-geante'};
            }});
    }
    F.push({key: 'frise-geante', group: 'creer', icon: '🗓️', title: 'La frise murale géante', desc: 'Toutes les vies sur une très longue frise, sur plusieurs feuilles A4 à coller bout à bout : de quoi faire le tour du salon.', render: renderFrise});

    /* ═════════ 👆 L'arbre à empreintes (mariage, baptême) ═════════ */
    H.printTree = (seed, rich) => {
        const R = ext.tresors.T.rng(seed); let s = '';
        const br = (x, y, ang, len, w, depth) => { if (depth <= 0 || len < 6) return; const x2 = x + Math.cos(ang) * len, y2 = y - Math.sin(ang) * len;
            s += `<path d="M${H.r(x)} ${H.r(y)} Q${H.r((x + x2) / 2 + (R() - 0.5) * 8)} ${H.r((y + y2) / 2)} ${H.r(x2)} ${H.r(y2)}" stroke="#5a3a1e" stroke-width="${H.r(w)}" fill="none" stroke-linecap="round"/>`;
            const n = rich ? 3 : 2; for (let i = 0; i < n; i++) br(x2, y2, ang + (i - (n - 1) / 2) * (0.55 + R() * 0.25), len * (0.68 + R() * 0.1), w * 0.66, depth - 1); };
        s += `<path d="M95 250 Q100 200 103 168 L107 168 Q110 200 115 250 Z" fill="#5a3a1e"/>`; br(105, 172, Math.PI / 2, 42, 7, rich ? 6 : 5);
        return s;
    };
    async function renderPrints(host, T) {
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Pour'))}</span>${H.seg('occ', [['mariage', i18n('💍 Un mariage')], ['bapteme', i18n('🕊 Un baptême, une naissance')], ['noces', i18n('🎂 Des noces d’or')]], 'mariage')}</div>
                <label>${esc(i18n('Les noms'))}<input name="names" maxlength="60" value="Jeanne LACOMBE & Paul DURAND"></label><label>${esc(i18n('La date et le lieu'))}<input name="when" maxlength="60" value="${esc(i18n('le 12 juin, à Valombre'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Les branches'))}</span>${H.seg('rich', [['0', i18n('Légères')], ['1', i18n('Touffues')]], '1')}</div><label class="checkbox-line"><input type="checkbox" name="dots"> ${esc(i18n('Des ronds pour guider les empreintes'))}</label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Chaque invité pose son doigt sur un tampon encreur puis sur une branche, et signe à côté : l’arbre se couvre de feuilles. À imprimer en A4 (ou à agrandir en A3).'))}</p>`,
            draw: form => {
                const e = form.elements, occ = H.segVal(form, 'occ'), t = {mariage: i18n('Le mariage de'), bapteme: i18n('Bienvenue à'), noces: i18n('Les noces d’or de')}[occ];
                let s = H.printTree(7 + e.names.value.length, H.segVal(form, 'rich') === '1');
                if (e.dots.checked) { const R = ext.tresors.T.rng(99); for (let k = 0; k < 40; k++) { const a = R() * Math.PI, r = 30 + R() * 65; s += `<circle cx="${H.r(105 + Math.cos(a) * r * 1.1)}" cy="${H.r(150 - Math.sin(a) * r)}" r="4" fill="none" stroke="#aaa" stroke-width="0.3" stroke-dasharray="1 1"/>`; } }
                s += `<text x="105" y="22" text-anchor="middle" font-size="7" fill="#555">${H.x(t)}</text><text x="105" y="34" text-anchor="middle" font-size="11" font-style="italic">${H.x(e.names.value)}</text><text x="105" y="268" text-anchor="middle" font-size="6">${H.x(e.when.value)}</text><text x="105" y="280" text-anchor="middle" font-size="3.6" fill="#777">${H.x(i18n('Laissez votre empreinte et votre nom sur une branche'))}</text>`;
                return {pages: [H.a4(s)], title: i18n('Arbre à empreintes'), name: 'arbre-empreintes'};
            }});
    }
    F.push({key: 'arbre-empreintes', group: 'creer', icon: '👆', title: 'L’arbre à empreintes', desc: 'Pour un mariage, un baptême ou des noces d’or : un arbre sans feuilles où chaque invité pose son empreinte et signe. À imprimer.', render: renderPrints});

    /* ═════════ 🔠 Mots croisés et mots mêlés ═════════ */
    /** mots mêlés : une grille n × n, les mots cachés (graine) → {grid, placed:[{w, r, c, dr, dc}]} */
    H.wordSearch = (words, n, hard, seed) => {
        const R = ext.tresors.T.rng(seed), grid = Array.from({length: n}, () => Array(n).fill('')), placed = [];
        const dirs = hard ? [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] : [[0, 1], [1, 0]];
        for (const w of words.slice().sort((a, b) => b.length - a.length)) { if (w.length > n) continue;
            for (let t = 0; t < 200; t++) { const [dr, dc] = dirs[Math.floor(R() * dirs.length)], r = Math.floor(R() * n), c = Math.floor(R() * n);
                const ok = [...w].every((ch, i) => { const rr = r + dr * i, cc = c + dc * i; return rr >= 0 && cc >= 0 && rr < n && cc < n && (!grid[rr][cc] || grid[rr][cc] === ch); });
                if (ok) { [...w].forEach((ch, i) => { grid[r + dr * i][c + dc * i] = ch; }); placed.push({w, r, c, dr, dc}); break; } } }
        const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; grid.forEach(row => row.forEach((x, i) => { if (!x) row[i] = AZ[Math.floor(R() * 26)]; }));
        return {grid, placed};
    };
    /** mots croisés : chaque mot posé croise un mot déjà posé (sauf le premier) → {cells: Map 'r,c' → lettre, placed: [{w, clue, r, c, dir, n}]} */
    H.crossword = (entries, size = 17) => {
        const cells = new Map(), placed = [], key = (r, c) => `${r},${c}`, at = (r, c) => cells.get(key(r, c));
        const fits = (w, r, c, dir) => { const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0]; if (r < 0 || c < 0 || r + dr * (w.length - 1) >= size || c + dc * (w.length - 1) >= size) return -1;
            if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1; let cross = 0;
            for (let i = 0; i < w.length; i++) { const rr = r + dr * i, cc = c + dc * i, x = at(rr, cc); if (x) { if (x !== w[i]) return -1; cross++; } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1; }
            return cross; };
        const put = (e, r, c, dir) => { const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0]; [...e.w].forEach((ch, i) => cells.set(key(r + dr * i, c + dc * i), ch)); placed.push({...e, r, c, dir}); };
        const list = entries.slice().sort((a, b) => b.w.length - a.w.length);
        if (!list.length) return {cells, placed};
        put(list[0], Math.floor(size / 2), Math.max(0, Math.floor((size - list[0].w.length) / 2)), 'h');
        for (const e of list.slice(1)) { let best = null;
            for (const p of placed) for (let i = 0; i < p.w.length; i++) for (let j = 0; j < e.w.length; j++) { if (p.w[i] !== e.w[j]) continue; const dir = p.dir === 'h' ? 'v' : 'h';
                const r = p.dir === 'h' ? p.r - j : p.r + i, c = p.dir === 'h' ? p.c + i : p.c - j, f = fits(e.w, r, c, dir); if (f > 0 && (!best || f > best.f)) best = {r, c, dir, f}; }
            if (best) put(e, best.r, best.c, best.dir); }
        const starts = [...new Set(placed.map(p => key(p.r, p.c)))].sort((a, b) => { const [ra, ca] = a.split(',').map(Number), [rb, cb] = b.split(',').map(Number); return ra - rb || ca - cb; });
        placed.forEach(p => { p.n = starts.indexOf(key(p.r, p.c)) + 1; });
        return {cells, placed};
    };
    /** les définitions tirées de l'arbre : [{w, clue}] */
    H.clues = (T, tr) => {
        const out = new Map(), add = (w, clue) => { const u = H.up(w); if (u.length >= 3 && u.length <= 12 && !out.has(u)) out.set(u, clue); };
        tr.people.filter(H.play).forEach(p => {
            if (p.occ) add(p.occ, i18n('Le métier de {name}', {name: T.name(p)}));
            const bp = T.place(tr, p.bplace); if (bp) add(bp, i18n('Le lieu de naissance de {name}', {name: T.name(p)}));
            const mo = tr.byId.get(p.mother); if (H.play(mo) && mo.first) add(mo.first.split(/[\s-]/)[0], i18n('Le prénom de la mère de {name}', {name: T.name(p)}));
            const fa = tr.byId.get(p.father); if (H.play(fa) && fa.first) add(fa.first.split(/[\s-]/)[0], i18n('Le prénom du père de {name}', {name: T.name(p)}));
            (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (H.play(o) && o.last) add(o.last, i18n('Le nom de famille de l’époux ou l’épouse de {name}', {name: T.name(p)})); });
        });
        return [...out].map(([w, clue]) => ({w, clue}));
    };
    /** lot 21 quater : des définitions courtes, qui tiennent dans une case de mots fléchés → [{w, clue}] */
    H.shortClues = (T, tr) => {
        const out = new Map(), add = (w, clue) => { const u = H.up(w); if (u.length >= 3 && u.length <= 10 && !out.has(u)) out.set(u, clue); }, fst = p => String(p.first || '').split(/[\s-]/)[0];
        tr.people.filter(H.play).forEach(p => { const f = fst(p); if (!f) return;
            if (p.occ) add(p.occ, i18n('Métier de {first}', {first: f}));
            const bp = T.place(tr, p.bplace); if (bp) add(bp, i18n('Village natal de {first}', {first: f}));
            const mo = tr.byId.get(p.mother); if (H.play(mo) && mo.first) add(fst(mo), i18n('Mère de {first}', {first: f}));
            const fa = tr.byId.get(p.father); if (H.play(fa) && fa.first) add(fst(fa), i18n('Père de {first}', {first: f}));
            (tr.fams.get(p.id) || []).forEach(fm => { const o = tr.byId.get(fm.a === p.id ? fm.b : fm.a); if (H.play(o) && o.last) add(o.last, T.g(p, 'Nom de l’épouse de {first}', 'Nom de l’époux de {first}', {first: f})); }); });
        return [...out].map(([w, clue]) => ({w, clue}));
    };
    /** lot 21 quater : les mots fléchés — la grille des mots croisés, chaque définition dans la case qui précède son mot (flèche → ou ↓) */
    H.arrowWords = (entries, size = 15) => {
        const {cells, placed} = H.crossword(entries, size), clues = new Map(), extra = [];
        placed.forEach(p => { const r = p.dir === 'h' ? p.r : p.r - 1, c = p.dir === 'h' ? p.c - 1 : p.c, k = `${r},${c}`; if (cells.has(k)) { extra.push(p); return; } if (!clues.has(k)) clues.set(k, []); clues.get(k).push(p); });
        const all = [...cells.keys(), ...clues.keys()].map(k => k.split(',').map(Number)), r0 = Math.min(...all.map(x => x[0])), c0 = Math.min(...all.map(x => x[1]));
        return {cells, clues, extra, placed, r0, c0, rows: Math.max(...all.map(x => x[0])) - r0 + 1, cols: Math.max(...all.map(x => x[1])) - c0 + 1};
    };
    H.arrowSvg = (m, sol) => {
        const cell = Math.min(15, 186 / m.cols, 230 / m.rows), ox = (210 - m.cols * cell) / 2, oy = 28, X = c => H.r(ox + (c - m.c0) * cell), Y = r => H.r(oy + (r - m.r0) * cell); let s = '';
        m.cells.forEach((ch, k) => { const [r, c] = k.split(',').map(Number); s += `<rect x="${X(c)}" y="${Y(r)}" width="${H.r(cell)}" height="${H.r(cell)}" fill="#fff" stroke="#111" stroke-width="0.5"/>${sol ? `<text x="${H.r(X(c) + cell / 2)}" y="${H.r(Y(r) + cell * 0.7)}" text-anchor="middle" font-size="${H.r(cell * 0.55)}" font-family="system-ui,sans-serif">${ch}</text>` : ''}`; });
        m.clues.forEach((ps, k) => { const [r, c] = k.split(',').map(Number), fs = H.r(Math.max(1.6, cell * 0.15)); s += `<rect x="${X(c)}" y="${Y(r)}" width="${H.r(cell)}" height="${H.r(cell)}" fill="#e6e1d3" stroke="#111" stroke-width="0.5" data-clue-cell="${ps.length}"/>`;
            ps.sort((a, b) => (a.dir === 'h' ? 0 : 1) - (b.dir === 'h' ? 0 : 1)).forEach((p, i) => { const h = cell / ps.length, y = Y(r) + i * h, lines = H.wrap(p.clue, Math.max(6, Math.floor(cell / (fs * 0.55)))).slice(0, Math.max(1, Math.floor(h / (fs * 1.15)) - (ps.length > 1 ? 0 : 0)));
                if (i) s += `<line x1="${X(c)}" y1="${H.r(y)}" x2="${H.r(X(c) + cell)}" y2="${H.r(y)}" stroke="#111" stroke-width="0.3"/>`;
                s += H.lines(H.r(X(c) + cell / 2), H.r(y + fs * 1.05), lines, fs, 1.1, 'text-anchor="middle" font-family="system-ui,sans-serif"');
                s += p.dir === 'h' ? `<path d="M${H.r(X(c) + cell + 0.3)},${H.r(y + h / 2 - 1.2)} l1.6,1.2 l-1.6,1.2 Z" fill="#111"/>` : `<path d="M${H.r(X(c) + cell / 2 - 1.2)},${H.r(Y(r) + cell + 0.3)} l1.2,1.6 l1.2,-1.6 Z" fill="#111"/>`; }); });
        return {svg: s, bottom: oy + m.rows * cell};
    };
    async function renderWords(host, T, mode0 = 'search') {
        const tr = await T.tree();
        H.creation(host, T, {controls: `<div><span class="pk-lab">${esc(i18n('Le jeu'))}</span>${H.seg('mode', [['search', i18n('🔎 Mots mêlés')], ['cross', i18n('✏️ Mots croisés')], ['arrow', i18n('➡️ Mots fléchés')]], mode0)}</div>
                <div><span class="pk-lab">${esc(i18n('Le niveau'))}</span>${H.seg('lvl', [['easy', i18n('Facile')], ['hard', i18n('Difficile')]], 'easy')}</div>
                <label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => {
                const mode = H.segVal(form, 'mode'), hard = H.segVal(form, 'lvl') === 'hard', seed = Number(form.elements.seed.value) || 1, cell = 11;
                if (mode === 'search') {
                    const pool = H.words(T, tr), R = T.rng(seed * 31), words = pool.map(x => x.w).sort(() => R() - 0.5).slice(0, hard ? 18 : 12); if (words.length < 4) return null;
                    const n = hard ? 15 : 12, {grid, placed} = H.wordSearch(words, n, hard, seed), ox = (210 - n * cell) / 2;
                    const g = (sol) => grid.map((row, r) => row.map((ch, c) => `<rect x="${ox + c * cell}" y="${30 + r * cell}" width="${cell}" height="${cell}" fill="${sol && placed.some(p => [...p.w].some((_, i) => p.r + p.dr * i === r && p.c + p.dc * i === c)) ? '#ffe08a' : '#fff'}" stroke="#111" stroke-width="0.3"/><text x="${ox + c * cell + cell / 2}" y="${30 + r * cell + 7.6}" text-anchor="middle" font-size="6.4" font-family="system-ui,sans-serif">${ch}</text>`).join('')).join('');
                    const list = placed.map(p => p.w).sort(), ly = 34 + n * cell;
                    const wl = list.map((w, i) => `<text x="${20 + (i % 3) * 60}" y="${ly + Math.floor(i / 3) * 7}" font-size="5" font-family="system-ui,sans-serif">☐ ${w}</text>`).join('');
                    return {pages: [H.a4(`<text x="105" y="20" text-anchor="middle" font-size="9" font-weight="700">${H.x(i18n('Les mots mêlés de la famille'))}</text><g data-grid>${g(false)}</g>${wl}`), H.a4(`<text x="105" y="20" text-anchor="middle" font-size="7">${H.x(i18n('Solution'))}</text>${g(true)}`)], title: i18n('Mots mêlés'), name: 'mots-meles', model: {grid, placed}};
                }
                if (mode === 'arrow') { // ➡️ les mots fléchés (lot 21 quater)
                    const R2 = T.rng(seed * 23), m = H.arrowWords(H.shortClues(T, tr).sort(() => R2() - 0.5).slice(0, hard ? 14 : 9), 15); if (m.placed.length < 3) return null;
                    const g0 = H.arrowSvg(m, false), g1 = H.arrowSvg(m, true), more = m.extra.map((p, i) => `${i + 1}. ${p.clue} (${p.w.length})`);
                    return {pages: [H.a4(`<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700">${H.x(i18n('Les mots fléchés de la famille'))}</text><g data-grid data-arrow>${g0.svg}</g>${more.length ? H.lines(15, g0.bottom + 10, more, 3.8, 1.35) : ''}`), H.a4(`<text x="105" y="18" text-anchor="middle" font-size="7">${H.x(i18n('Solution'))}</text>${g1.svg}`)], title: i18n('Mots fléchés'), name: 'mots-fleches', model: {placed: m.placed}};
                }
                const R = T.rng(seed * 17), entries = H.clues(T, tr).sort(() => R() - 0.5).slice(0, hard ? 16 : 10); if (entries.length < 3) return null;
                const size = 17, {cells, placed} = H.crossword(entries, size), ox = (210 - size * cell) / 2, oy = 26;
                const grid = sol => { let s = ''; for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) { const ch = cells.get(`${r},${c}`); if (!ch) continue; const num = placed.find(p => p.r === r && p.c === c);
                    s += `<rect x="${ox + c * cell}" y="${oy + r * cell}" width="${cell}" height="${cell}" fill="#fff" stroke="#111" stroke-width="0.5"/>${num ? `<text x="${ox + c * cell + 0.8}" y="${oy + r * cell + 3}" font-size="2.6">${num.n}</text>` : ''}${sol ? `<text x="${ox + c * cell + cell / 2}" y="${oy + r * cell + 8}" text-anchor="middle" font-size="6.4" font-family="system-ui,sans-serif">${ch}</text>` : ''}`; } return s; };
                const cl = d => placed.filter(p => p.dir === d).sort((a, b) => a.n - b.n).map(p => `${p.n}. ${p.clue} (${p.w.length})`);
                const lines = [`— ${i18n('Horizontalement')} —`, ...cl('h'), `— ${i18n('Verticalement')} —`, ...cl('v')].flatMap(l => H.wrap(l, 95));
                return {pages: [H.a4(`<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700">${H.x(i18n('Les mots croisés de la famille'))}</text><g data-grid>${grid(false)}</g>${H.lines(15, oy + size * cell + 8, lines, 3.8, 1.35)}`), H.a4(`<text x="105" y="18" text-anchor="middle" font-size="7">${H.x(i18n('Solution'))}</text>${grid(true)}`)], title: i18n('Mots croisés'), name: 'mots-croises', model: {placed}};
            }});
    }
    F.push({key: 'mots-croises', group: 'jouer', icon: '🔠', title: 'Mots croisés et mots mêlés de la famille', desc: 'Des grilles faites avec les prénoms, les noms, les villages et les métiers de l’arbre, et des définitions tirées des fiches. Avec la solution.', render: (host, T) => renderWords(host, T)});
    H.renderWords = renderWords; // ➡️ les mots fléchés du lot 21 quater ouvrent cette page, sur la grille « Mots fléchés »

    /* ═════════ 🪿 Le jeu de l'oie à imprimer (avec les vrais événements) ═════════ */
    H.GOOSE = {5: 'oie', 9: 'oie', 14: 'oie', 18: 'oie', 23: 'oie', 27: 'oie', 32: 'oie', 36: 'oie', 41: 'oie', 45: 'oie', 50: 'oie', 54: 'oie', 59: 'oie', 6: 'pont', 19: 'hotel', 31: 'puits', 42: 'laby', 52: 'prison', 58: 'depart'};
    const GOOSE_TXT = {oie: '🪿 Oie : rejoue ce que tu viens de faire', pont: '🌉 Le pont : va à la case 12', hotel: '🏨 L’hôtellerie : passe 2 tours', puits: '🪣 Le puits : attends qu’un autre joueur vienne te délivrer', laby: '🌀 Le labyrinthe : retourne à la case 30', prison: '🔒 La prison : attends qu’un autre joueur vienne te délivrer', depart: '↩ Retour à la case départ'};
    H.gooseEvents = (T, tr) => tr.events.filter(e => e.y && ['BIRT', 'MARR', 'DEAT', 'RESI', 'OCCU'].includes(e.tag) && (e.p ? H.play(tr.byId.get(e.p)) : (() => { const f = tr.families.find(x => x.id === e.f); return f && [f.a, f.b].filter(Boolean).every(id => H.play(tr.byId.get(id))); })()))
        .sort((a, b) => a.y - b.y).map(e => { const p = e.p ? tr.byId.get(e.p) : null, f = !p ? tr.families.find(x => x.id === e.f) : null, who = p ? T.name(p) : f ? [f.a, f.b].map(i => tr.byId.get(i)).filter(Boolean).map(x => x.first).join(' & ') : '';
            const what = {BIRT: i18n('Naissance de {name}', {name: who}), MARR: i18n('Mariage de {name}', {name: who}), DEAT: i18n('Décès de {name}', {name: who}), RESI: i18n('{name} s’installe', {name: who}), OCCU: i18n('{name} : {what}', {name: who, what: e.what || ''})}[e.tag];
            return {y: e.y, text: what, place: T.place(tr, e.place)}; });
    /** les 64 cases (0 à 63) sur une spirale de 11 × 7 → [{n, x, y}] */
    H.spiral = (cols = 11, rows = 7) => { const out = []; let t = 0, b = rows - 1, l = 0, r = cols - 1;
        while (t <= b && l <= r) { for (let c = l; c <= r; c++) out.push([t, c]); t++; for (let rr = t; rr <= b; rr++) out.push([rr, r]); r--; if (t <= b) { for (let c = r; c >= l; c--) out.push([b, c]); b--; } if (l <= r) { for (let rr = b; rr >= t; rr--) out.push([rr, l]); l++; } }
        return out.slice(0, 64).map(([y, x], n) => ({n, x, y})); };
    async function renderGoosePrint(host, T) {
        const tr = await T.tree(), evs = H.gooseEvents(T, tr);
        H.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Le jeu de l’oie se joue aussi à l’écran (🎲 Jeux). Ici, le plateau à imprimer : les cases ordinaires racontent la famille, dans l’ordre des années. Deux dés, des pions (boutons, haricots) et c’est parti.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('Le jeu de l’oie de la famille {name}', {name: surnameOf(T, tr) || 'MAZAUD'}))}"></label>`,
            draw: form => {
                const cw = 25, ch = 25.5, ox = 11, oy = 16, sp = H.spiral(), free = sp.filter(c => c.n > 0 && c.n < 63 && !H.GOOSE[c.n]);
                const step = evs.length > free.length ? evs.length / free.length : 1, evAt = new Map(); free.forEach((c, i) => { const e = evs[Math.floor(i * step)]; if (e && i < evs.length) evAt.set(c.n, e); });
                let s = `<text x="148" y="11" text-anchor="middle" font-size="7" font-weight="700">${H.x(form.elements.title.value)}</text>`;
                sp.forEach(c => { const x = ox + c.x * cw, y = oy + c.y * ch, sp2 = H.GOOSE[c.n], e = evAt.get(c.n), fill = sp2 === 'oie' ? '#fff2b3' : sp2 ? '#f6d2b0' : c.n === 0 || c.n === 63 ? '#c9ecc9' : '#fff';
                    s += `<g data-sq="${c.n}"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${fill}" stroke="#111" stroke-width="0.5"/><text x="${x + 1.5}" y="${y + 5}" font-size="4.5" font-weight="900">${c.n}</text>`;
                    if (c.n === 0) s += H.lines(x + cw / 2, y + 13, [i18n('Départ', {ctx: 'start'})], 4, 1.2, 'text-anchor="middle" font-weight="700"');
                    else if (c.n === 63) s += H.lines(x + cw / 2, y + 13, [i18n('Arrivée !')], 4, 1.2, 'text-anchor="middle" font-weight="700"');
                    else if (sp2) s += H.lines(x + cw / 2, y + 11, H.wrap(i18n(GOOSE_TXT[sp2]).split(':')[0], 12).slice(0, 2), 3.2, 1.2, 'text-anchor="middle" font-weight="700"');
                    else if (e) s += `<text x="${x + cw - 1.5}" y="${y + 5}" text-anchor="end" font-size="3.4" fill="#9b1c1c" font-weight="700">${e.y}</text>${H.lines(x + 1.5, y + 9.5, H.wrap(e.text, 15).slice(0, 3), 2.5, 1.2)}${e.place ? `<text x="${x + 1.5}" y="${y + ch - 1.8}" font-size="2.2" fill="#555">📍 ${H.x(e.place.slice(0, 16))}</text>` : ''}`;
                    s += '</g>'; });
                const rules = [i18n('Chacun lance deux dés et avance d’autant de cases.'), i18n('Sur une case de la famille, on lit l’événement à voix haute (bonus : dire qui c’était).'), ...Object.values(GOOSE_TXT).map(t => i18n(t)), i18n('Il faut tomber pile sur la case 63 : sinon, on recule des points en trop.')];
                const page2 = H.a4(`<text x="105" y="22" text-anchor="middle" font-size="9" font-weight="700">${H.x(i18n('La règle'))}</text>${H.lines(20, 40, rules.flatMap(r => H.wrap('• ' + r, 80)), 5, 1.45)}`);
                return {pages: [H.a4(s, true), page2], printPages: [H.a4(s, true)], land: true, title: form.elements.title.value, name: 'jeu-de-l-oie', evCount: evAt.size};
            }});
    }
    F.push({key: 'oie-imprimable', group: 'jouer', icon: '🪿', title: 'Le jeu de l’oie à imprimer', desc: 'Un vrai plateau de 63 cases à imprimer : oies, pont, puits, prison… et sur les autres cases, les naissances, mariages et métiers de la famille, dans l’ordre.', render: renderGoosePrint});
    ext.tresorRelated['oie-imprimable'] = [[i18n('🎲 Le jeu de l’oie à l’écran (Jeux)'), () => A().setModule('jeu')]];

    /* ═════════ 🟡 Le jeu des symboles (« trouve le commun ») ═════════ */
    /** le plan projectif d'ordre n (n premier) : n² + n + 1 cartes de n + 1 symboles ; deux cartes ont toujours exactement un symbole en commun */
    H.fano = n => { const cards = [];
        for (let m = 0; m < n; m++) for (let b = 0; b < n; b++) { const c = []; for (let x = 0; x < n; x++) c.push(x * n + ((m * x + b) % n)); c.push(n * n + m); cards.push(c); }
        for (let x = 0; x < n; x++) { const c = []; for (let y = 0; y < n; y++) c.push(x * n + y); c.push(n * n + n); cards.push(c); }
        const inf = []; for (let m = 0; m <= n; m++) inf.push(n * n + m); cards.push(inf); return cards; };
    const NEUTRAL = ['🌳', '🏠', '🐄', '🌾', '🍎', '🐓', '🐴', '🚂', '⛵', '🕰️', '🧺', '🌻', '🐝', '🦉', '🐟', '🍞', '🧀', '🍇', '🥕', '🐑', '🐐', '🦆', '🐱', '🐶', '🌙', '☀️', '🔑', '✂️', '🧵', '📯', '🚲', '⚓', '🎈', '🪁', '🍄', '🌰', '🐌', '🦋', '🐞', '🌈', '🔔', '🧭', '📷', '🎻', '🪵', '🧤', '👒', '👢', '🪣', '🕯️', '🫖', '🍐', '🍒', '🥚', '🐇', '🐿️', '🦔'];
    H.symbols = (T, tr, n) => { const need = n * n + n + 1, names = [...new Set(tr.people.filter(H.play).map(p => p.first?.split(/[\s-]/)[0]).filter(Boolean))]; return [...names.slice(0, Math.floor(need / 2)), ...NEUTRAL].slice(0, need); };
    async function renderSymbols(host, T) {
        const tr = await T.tree();
        H.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Deux cartes ont toujours un seul symbole en commun : le premier qui le trouve et le dit gagne la carte. Les symboles mélangent les prénoms de la famille et de petits dessins.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le jeu'))}</span>${H.seg('n', [['3', i18n('13 cartes de 4 (petits)')], ['5', i18n('31 cartes de 6')], ['7', i18n('57 cartes de 8 (le grand jeu)')]], '5')}</div>`,
            draw: form => {
                const n = Number(H.segVal(form, 'n')) || 5, cards = H.fano(n), sym = H.symbols(T, tr, n), R = T.rng(n * 101), pages = [];
                const card = (c, cx, cy) => { const rr = 43; let s = `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#fff" stroke="#111" stroke-width="0.7"/>`;
                    c.forEach((id, k) => { const a = (k / c.length) * Math.PI * 2 + R(), d = k === c.length - 1 ? 0 : rr * 0.6, x = H.r(cx + Math.cos(a) * d), y = H.r(cy + Math.sin(a) * d), t = sym[id], emoji = !/^[\p{L}'’ -]+$/u.test(t), size = emoji ? 10 + R() * 6 : Math.max(4, 9 - t.length * 0.45);
                        s += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${H.r(size)}" font-weight="700" transform="rotate(${Math.round((R() - 0.5) * 70)} ${x} ${y})" data-sym="${id}">${H.x(t)}</text>`; });
                    return `<g data-sc="${c.join(',')}">${s}</g>`; };
                for (let i = 0; i < cards.length; i += 6) pages.push(H.a4(cards.slice(i, i + 6).map((c, k) => card(c, 57 + (k % 2) * 96, 52 + Math.floor(k / 2) * 96)).join('')));
                return {pages, title: i18n('Le jeu des symboles de la famille'), name: 'jeu-symboles', cards};
            }});
    }
    F.push({key: 'jeu-symboles', group: 'jouer', icon: '🟡', title: 'Le jeu des symboles', desc: '« Trouve le commun » : deux cartes ont toujours exactement un symbole en commun. Avec les prénoms de la famille, de 13 à 57 cartes à imprimer.', render: renderSymbols});

    /* ═════════ 👪 Les dominos des générations (variante du jeu de dominos) ═════════ */
    async function renderDominos(host, T) {
        injectCss();
        const LZ = window.LCNDA_LAZY; if (LZ && !LZ.ready('jeux')) await LZ.load('jeux');
        const D = window.LCNDA_JEUX_DOMINOS_FAMILLE; if (!D) { host.innerHTML = T.empty(i18n('Les jeux de la famille ne sont pas disponibles ici.'), {icon: '⛔'}); return; }
        const seed = 'tresor-' + new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), fam = await D.famFaces(seed);
        const play = () => window.LCNDA_PARTS?.openFamilyGame?.('dominos', {faces: 'famille', draw: true, target: 0});
        if (!fam) { host.innerHTML = T.empty(i18n('Il faut au moins 7 familles (des parents et un enfant, sans les vivants ni les fiches confidentielles) pour les dominos « parents et enfants ».'), {icon: '👪'}); return; }
        const tiles = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) tiles.push([a, b]);
        host.innerHTML = `<div class="h-l21-panel"><p>${esc(i18n('Le jeu de dominos des 🎲 Jeux, en variante « parents et enfants » : chaque nombre devient une famille de l’arbre. On pose un parent contre son enfant, ou deux frères et sœurs.'))}</p>
            <ul class="h-l21-list" data-dom-fams>${fam.map((F2, v) => `<li style="border-left:12px solid ${D.COLORS[v]}"><b>${esc(F2.label)} ${esc(F2.last)}</b> — ${esc(F2.members.filter(m => m.role === 'e').map(m => m.name).join(', '))}</li>`).join('')}</ul></div>
            <div class="h-l21-panel"><h3>${esc(i18n('Les 28 dominos'))}</h3><div style="display:flex;flex-wrap:wrap;gap:6px" data-dom-tiles>${tiles.map(t => `<span style="width:90px;display:inline-block">${D.famTile(fam, t)}</span>`).join('')}</div></div>`;
        T.actions(host, {primary: {label: i18n('▶ Jouer aux dominos des générations'), attrs: 'data-dom-play', run: play},
            print: {attrs: 'data-l21-print', title: i18n('Les 28 dominos à découper'), run: () => { let s = ''; tiles.forEach((t, k) => { s += `<image x="${12 + (k % 4) * 48}" y="${14 + Math.floor(k / 4) * 26}" width="44" height="22" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(D.famTile(fam, t).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}"/>`; }); H.print(i18n('Les dominos des générations'), [H.a4(s)]); }}});
    }
    F.push({key: 'dominos-generations', group: 'jouer', icon: '👪', title: 'Les dominos des générations', desc: 'Les dominos en variante « parents et enfants » : chaque nombre est une famille de l’arbre, on pose un parent contre son enfant. À l’écran ou à imprimer.', render: renderDominos});
    ext.tresorRelated['dominos-generations'] = [[i18n('🎲 Tous les jeux de la famille'), () => A().setModule('jeu')]];

    /* ═════════ 👗 Habiller l'ancêtre (poupées de papier) ═════════ */
    H.eraOf = y => (!y ? '1900' : y < 1850 ? '1800' : y < 1890 ? '1850' : y < 1925 ? '1900' : '1930');
    const ERA_LABEL = {1800: 'Avant 1850', 1850: '1850 – 1890', 1900: '1890 – 1925', 1930: '1925 – 1960'};
    /** les vêtements d'une époque (dessinés ici, en traits, à colorier) → [{name, d (chemin), x, y}] ; la poupée mesure 60 × 150 mm */
    H.clothes = (female, era) => {
        const long = era === '1800' || era === '1850' ? 92 : era === '1900' ? 82 : 62;
        if (female) return [
            {name: SENS('Robe', 'dress'), d: `M18 34 L42 34 L46 60 L${52 + (long > 80 ? 8 : 2)} ${34 + long} L${8 - (long > 80 ? 8 : 2)} ${34 + long} L14 60 Z M18 34 L10 58 L16 60 L22 40 M42 34 L50 58 L44 60 L38 40`},
            {name: 'Tablier', d: `M17 58 L43 58 L46 ${34 + long - 6} L14 ${34 + long - 6} Z M17 58 L10 56 M43 58 L50 56`},
            ...(era !== '1930' ? [{name: 'Châle', d: 'M8 34 L52 34 L30 66 Z'}] : [{name: 'Gilet', d: 'M16 34 L44 34 L46 70 L32 70 L30 40 L28 70 L14 70 Z'}]),
            {name: era === '1930' ? 'Chapeau' : 'Coiffe', d: era === '1930' ? 'M14 12 Q30 -2 46 12 L50 14 L10 14 Z' : 'M16 16 Q30 -4 44 16 L46 24 Q30 18 14 24 Z M14 24 L10 34 M46 24 L50 34'},
            {name: era === '1930' ? 'Souliers' : 'Sabots', d: 'M14 146 L26 146 L27 152 L12 152 Z M34 146 L46 146 L48 152 L33 152 Z'}];
        return [
            {name: 'Chemise', d: 'M18 34 L42 34 L48 62 L42 64 L40 46 L40 82 L20 82 L20 46 L18 64 L12 62 Z'},
            {name: era === '1850' || era === '1800' ? 'Blouse' : 'Gilet', d: era === '1850' || era === '1800' ? 'M16 32 L44 32 L54 92 L6 92 Z M16 32 L8 60 L14 62 M44 32 L52 60 L46 62' : 'M18 34 L42 34 L42 80 L32 84 L30 40 L28 84 L18 80 Z'},
            {name: 'Pantalon', d: 'M18 80 L42 80 L44 146 L33 146 L30 96 L27 146 L16 146 Z'},
            {name: era === '1930' ? 'Béret' : era === '1900' ? 'Casquette' : 'Chapeau', d: era === '1930' ? 'M14 14 Q30 0 46 14 Q30 18 14 14 Z' : era === '1900' ? 'M16 16 Q30 2 44 16 L54 18 L16 18 Z' : 'M18 14 Q30 -2 42 14 L52 16 Q30 22 8 16 Z'},
            {name: era === '1930' ? 'Souliers' : 'Sabots', d: 'M14 146 L26 146 L27 152 L12 152 Z M34 146 L46 146 L48 152 L33 152 Z'}];
    };
    H.dollPage = (T, p, coif, color, eraWanted = '') => {
        const fem = p.gender === 'female', era = ERA_LABEL[eraWanted] ? eraWanted : H.eraOf(p.by ? p.by + 20 : null), cl = H.clothes(fem, era), stroke = 'stroke="#111" stroke-width="0.6"';
        const doll = `<g transform="translate(15,40)"><circle cx="30" cy="16" r="10" fill="#fbe3cf" ${stroke}/><path d="M22 28 L38 28 L40 34 L52 62 L46 64 L40 46 L40 80 L44 146 L34 146 L31 96 L29 96 L26 146 L16 146 L20 80 L20 46 L14 64 L8 62 L20 34 Z" fill="#fbe3cf" ${stroke}/><path d="M20 70 L40 70 L41 86 L19 86 Z" fill="#eee" ${stroke}/><rect x="10" y="150" width="40" height="8" fill="#ddd" ${stroke}/><text x="30" y="166" text-anchor="middle" font-size="4">${H.x(p.first || '')}</text></g>`;
        let s = `<text x="105" y="14" text-anchor="middle" font-size="8" font-weight="700">${H.x(i18n('Habille {first} !', {first: p.first || T.name(p)}))}</text><text x="105" y="21" text-anchor="middle" font-size="4" fill="#555">${H.x(i18n('Les habits de l’époque : {era}', {era: i18n(ERA_LABEL[era])}))}${coif ? ' · ' + H.x(coif) : ''}</text>${doll}`;
        cl.forEach((c, i) => { const x = 85 + (i % 2) * 62, y = 30 + Math.floor(i / 2) * 82, top = c.name === 'Pantalon' ? 80 : c.name === 'Sabots' || c.name === 'Souliers' ? 140 : 0;
            s += `<g transform="translate(${x},${y - top + 12})"><path d="${c.d}" fill="${color ? ['#c4dcf5', '#f3c6c0', '#f7e3a6', '#c9ecc9', '#dccbf5'][i % 5] : '#fff'}" ${stroke}/><rect x="4" y="${top + 2}" width="6" height="4" fill="#fff" stroke="#111" stroke-width="0.3" stroke-dasharray="1 0.6"/><rect x="50" y="${top + 2}" width="6" height="4" fill="#fff" stroke="#111" stroke-width="0.3" stroke-dasharray="1 0.6"/></g><text x="${x + 30}" y="${y + 8}" text-anchor="middle" font-size="3.6" font-weight="700">${H.x(i18n(c.name))}</text>`; });
        s += `<text x="105" y="288" text-anchor="middle" font-size="3.2" fill="#555">${H.x(i18n('Découpe la poupée, puis chaque habit avec ses petites languettes en pointillés, à replier derrière.'))}</text>`;
        return {svg: H.a4(s), era};
    };
    async function renderDolls(host, T) {
        const tr = await T.tree(), list = tr.people.filter(H.safe), def = T.ancestors(tr, T.start(tr)?.id || 0, 4).map(a => tr.byId.get(a.id)).find(H.safe) || list[0];
        if (!def) { injectCss(); host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '👗'}); return; }
        let coifInfo = {who: 0, rows: []};
        const c = H.creation(host, T, {controls: `<label>${esc(i18n('L’ancêtre à habiller'))}<select name="who">${H.personOptions(T, list, def.id)}</select></label><label class="checkbox-line"><input type="checkbox" name="color"> ${esc(i18n('En couleurs (sinon, à colorier)'))}</label>
                <div><span class="pk-lab">${esc(i18n('Les habits de quelle époque ?'))}</span>${H.seg('era', [['auto', i18n('Son époque')], ...Object.keys(ERA_LABEL).map(k => [k, i18n(ERA_LABEL[k])]), ['all', i18n('Toute la garde-robe (une page par époque)')]], 'auto')}</div>`,
            draw: async form => { const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null;
                if (coifInfo.who !== p.id) { coifInfo = {who: p.id, rows: []}; if (p.bplace) { const r = await T.api('tr_place', {place_id: p.bplace}).catch(() => null); coifInfo.rows = (r?.coiffes || []).slice(0, 3); } }
                const coif = coifInfo.rows[0]?.items?.[0]?.name || coifInfo.rows[0]?.region || '', era = H.segVal(form, 'era') || 'auto'; // lot 21 quater : le choix de l'époque, ou toute la garde-robe
                const pages = era === 'all' ? Object.keys(ERA_LABEL).map(k => H.dollPage(T, p, coif, form.elements.color.checked, k).svg) : [H.dollPage(T, p, coif, form.elements.color.checked, era === 'auto' ? '' : era).svg];
                return {pages, title: i18n('Habille {first} !', {first: p.first || T.name(p)}), name: `habiller-${p.first || 'ancetre'}`, coif: coifInfo.rows};
            },
            after: (r, out) => { const rows = r.coif || []; out.insertAdjacentHTML('beforeend', `<div class="h-l21-panel" data-coif><h3>${esc(i18n('👒 Les coiffes et costumes de son pays'))}</h3>${rows.length ? `<ul class="h-l21-list">${rows.map(x => `<li><b>${esc(x.region)}</b>${x.items?.length ? ` : ${esc(x.items.map(it => it.name).join(', '))}` : ''} ${H.src(x.category || x.url, i18n('Photos (Wikimedia Commons)'))}</li>`).join('')}</ul>` : `<p class="h-l21-note">${esc(i18n('Pas de coiffe connue pour son lieu de naissance dans les données livrées.'))}</p>`}
                <p class="h-l21-note">${esc(i18n('Les habits sont dessinés ici, simplifiés, d’après les grandes lignes de chaque époque à la campagne ; les vraies coiffes sont à voir sur les photos.'))} ${H.src('https://fr.wikipedia.org/wiki/Coiffe', i18n('La coiffe (Wikipédia)'))} ${H.src('https://fr.wikipedia.org/wiki/Blouse_(v%C3%AAtement)', i18n('La blouse (Wikipédia)'))}</p></div>`); }});
        void c;
    }
    F.push({key: 'habiller-ancetre', group: 'jouer', icon: '👗', title: 'Habiller l’ancêtre', desc: 'Une poupée de papier avec les habits de son époque (robe, tablier, blouse, sabots…) et la coiffe de son pays : à colorier, découper et habiller.', render: renderDolls});
})();
