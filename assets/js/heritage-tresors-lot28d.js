/**
 * ✨ Trésors — lot 28 (groupe D : des objets à fabriquer). Ce qui existait est repris, pas refait : le dessin des pages A4
 * (ext.L21 : H.creation, H.a4, H.face, H.print…), les couleurs (UI.colorField), les photos de famille montrables (ext.L21q.pics),
 * les palettes de la retouche (ext.rtGmaps, heritage-studio.js), le climat de l'année (ext.terreQuotidien, HadCET / Berkeley Earth),
 * le prix du pain et le salaire du journalier (LCNDA_AUTREFOIS, le 🪙 Convertisseur d'autrefois), les foires (assets/data/l8c-foires),
 * les dictons des jours (assets/data/l10-jours). Rien ne part sur Internet ; le son est joué par le navigateur (Web Audio).
 * Ici : 🪭 L'éventail de la famille (à plier), 🎼 La bande de boîte à musique (les prénoms en mélodie, à poinçonner, à écouter),
 * 🎞 La photo façon ancienne (sépia, cyanotype, plaque de verre, daguerréotype, autochrome + cadre d'époque, avant / après),
 * 📔 L'almanach de l'année (le temps, les prix, les foires, la lune, les saisons, les travaux et les dictons de chaque mois),
 * 🂠 Le jeu de cartes de la famille (les figures avec les portraits, une couleur par branche), 🔤 La carte « D'où vient ton prénom ? ».
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ; les jeux laissent aussi de côté les
 * personnes « respect » (H.play) ; réglages sous « genealogie-tresors-lot28d » (réglages enregistrés) ; consultation : lecture seule
 * (pas d'image de l'ordinateur à ouvrir, pas de copie dans les médias).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const LNG = () => window.LCNDA_I18N?.lang || 'fr';
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;

    /* ═════════ Les aides du groupe (ext.L28d) ═════════ */
    const STYLE = `.h-l28d-note{font-size:13px;color:var(--muted,#555);margin:6px 0}
.h-l28d-box{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;margin:0 0 14px;grid-column:1/-1}
.h-l28d-box h3{margin:0 0 6px;font-size:16px}
.h-l28d-box ul{margin:0;padding:0 0 0 18px}
.h-l28d-src{font-size:12px;color:var(--muted,#555)}
.h-l28d-src a{white-space:nowrap}
.h-l28d-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px;min-width:0}
.h-l28d-cmp{position:relative;border:2px solid var(--ink,#111);background:#e9e4da;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;max-width:100%;margin:0 0 10px;overflow:hidden;line-height:0}
.h-l28d-cmp canvas{display:block;width:100%;height:auto;max-height:70vh;object-fit:contain}
.h-l28d-cmp canvas+canvas{position:absolute;inset:0;height:100%}
.h-l28d-cmp-line{position:absolute;top:0;bottom:0;width:3px;background:#fff;box-shadow:0 0 0 1px #111;pointer-events:none}
.h-l28d-cmp-lab{position:absolute;top:6px;padding:2px 6px;background:rgba(0,0,0,.6);color:#fff;font:600 12px/1.4 system-ui,sans-serif}
.h-l28d-range{width:100%;max-width:100%}
.h-l28d-notes{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;overflow-wrap:anywhere}
.h-l28d-now{background:#ffd166;color:#111}
.h-l28d-file{max-width:100%}
:root[data-theme="dark"] .h-l28d-now{background:#7a5a00;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l28d-now{background:#7a5a00;color:#fff}}`;
    const css = () => { H().injectCss(); ext.L24?.css?.(); if (document.getElementById('h-l28d-css')) return; const st = document.createElement('style'); st.id = 'h-l28d-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Z = ext.L28d = {css, i18n, esc, N};
    /** les réglages de chaque trésor du groupe : un seul réglage gardé (« genealogie-tresors-lot28d », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot28d';
    Z.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Z.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Z.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l28d-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Z.color = (form, name, def) => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    Z.setup = (form, key) => {
        const saved = Z.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l28d-color]').forEach(sl => { const n = sl.dataset.l28dColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Z.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l28d); form._l28d = setTimeout(save, 400); });
        return saved;
    };
    /** les boutons d'une page de création : 🖨, ⤓ SVG / PNG (+ extra), 📁 une copie dans les médias, et 📐 la page 1 dans l'atelier de mise en page */
    Z.acts = (host, T, c, extra = []) => {
        const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? H().inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await H().inline(c.last.pages[0]), 2400) : null)}, ...extra],
            media: kiosk() ? null : true,
            layout: async () => { const p = c.last?.pages?.[0]; if (!p) return; const land = !!c.last.land; await T.toLayout(c.last.title || i18n('Trésor'), 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await H().inline(p)), {w: land ? 297 : 210, h: land ? 210 : 297}); }});
    };
    /** une page de création (H.creation du lot 21) avec les boutons du groupe (📐 compris) et les réglages gardés */
    Z.creation = (host, T, o, key, extra = []) => { css(); const c = H().creation(host, T, o); Z.acts(host, T, c, extra); if (key) Z.setup(c.form, key); return c; };
    Z.first = p => String(p?.first || '').split(/[\s-]/)[0] || '';
    Z.fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    Z.link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
    const gzMemo = new Map();
    /** un fichier de données de l'app (JSON, gzippé ou non), lu une fois */
    Z.data = file => { if (!gzMemo.has(file)) gzMemo.set(file, fetch(`assets/data/${file}`, {credentials: 'same-origin'}).then(async r => { if (!r.ok) return null; const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); }).catch(() => { gzMemo.delete(file); return null; })); return gzMemo.get(file); };
    /** la personne de départ et ses ancêtres → Map(id → numéro Sosa) */
    Z.sosa = (T, tr, root, gens = 14) => { const m = new Map(), walk = (p, g, s) => { if (!p || g > gens) return; if (!m.has(p.id)) m.set(p.id, s); walk(tr.byId.get(p.father), g + 1, 2 * s); walk(tr.byId.get(p.mother), g + 1, 2 * s + 1); }; walk(root, 0, 1); return m; };
    const rel = (sosa, fem) => (ext.L27b?.rel ? ext.L27b.rel(sosa, fem) : i18n('un ancêtre'));

    /* ═════════ 🪭 14. L'éventail de la famille ═════════ */
    const deg = a => a * Math.PI / 180;
    const pt = (cx, cy, r, a) => [H().r(cx + r * Math.cos(deg(a))), H().r(cy + r * Math.sin(deg(a)))];
    /** un secteur d'anneau (de r1 à r2, de l'angle a1 à a2, en degrés) */
    const sector = (cx, cy, r1, r2, a1, a2) => { const [x1, y1] = pt(cx, cy, r2, a1), [x2, y2] = pt(cx, cy, r2, a2), [x3, y3] = pt(cx, cy, r1, a2), [x4, y4] = pt(cx, cy, r1, a1), big = a2 - a1 > 180 ? 1 : 0;
        return `M${x1},${y1} A${r2},${r2} 0 ${big} 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${big} 0 ${x4},${y4} Z`; };
    /** l'éventail dessiné : la feuille (un demi-cercle), les ancêtres par génération (le côté du père à gauche), les plis en accordéon */
    Z.fanSvg = (T, tr, root, {gens = 4, title = '', ink = '#7a2e3a', paper = '#fbf4e6', edge = 'dentelle', pleats = 16} = {}) => {
        const x = H().x, r = H().r, cx = 148.5, cy = 197, R0 = 36, Rr = 122, Ro = 135, band = (Rr - R0) / gens;
        let s = '', names = 0;
        if (edge === 'dentelle') for (let i = 0; i <= 36; i++) { const [px, py] = pt(cx, cy, Ro, 180 + i * 5); s += `<circle cx="${px}" cy="${py}" r="3.4" fill="${paper}" stroke="#111" stroke-width="0.35"/>`; }
        if (edge === 'bois') for (let i = 0; i <= pleats; i++) { const a = 180 + i * 180 / pleats, [x1, y1] = pt(cx, cy, 6, a), [x2, y2] = pt(cx, cy, R0 + 6, a); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8a5a2b" stroke-width="2.2" stroke-linecap="round"/>`; }
        s += `<path d="${sector(cx, cy, R0, Ro, 180, 360)}" fill="${paper}" stroke="#111" stroke-width="0.6"/>`;
        for (let g = 1; g <= gens; g++) { const n = 2 ** g, span = 180 / n, r1 = R0 + (g - 1) * band, r2 = r1 + band, rm = (r1 + r2) / 2;
            for (let i = 0; i < n; i++) { const a1 = 180 + i * span, a2 = a1 + span, am = (a1 + a2) / 2, sosa = n + i;
                const p = root ? tr.byId.get(Z.anc(tr, root, sosa)) : null, ok = p && H().safe(p);
                s += `<path d="${sector(cx, cy, r1, r2, a1, a2)}" fill="${ink}" fill-opacity="${ok ? (i % 2 ? 0.16 : 0.26) : 0.05}" stroke="${ink}" stroke-width="0.3"/>`;
                if (!ok) continue; names++;
                const nm = g <= 2 ? T.name(p) : `${Z.first(p) || T.name(p)} ${String(p.last || '').toUpperCase()}`.trim(), life = T.life(p), [tx, ty] = pt(cx, cy, rm, am);
                if (g <= 2) { const arc = deg(span) * rm, fs = r(Math.min(4.4, arc / Math.max(8, nm.length) * 1.7)), rot = am + 90;
                    s += `<g transform="translate(${tx} ${ty}) rotate(${r(rot)})"><text text-anchor="middle" font-size="${fs}" font-weight="700" fill="#111" y="${r(-fs * 0.15)}">${x(nm)}</text>${life ? `<text text-anchor="middle" font-size="${r(fs * 0.72)}" fill="#333" y="${r(fs * 0.95)}">${x(life)}</text>` : ''}</g>`; }
                else { const arc = deg(span) * rm, fs = r(Math.max(1.4, Math.min(3.6, arc * 0.42, band / Math.max(6, nm.length) * 1.8))), rot = am < 270 ? am + 180 : am;
                    s += `<g transform="translate(${tx} ${ty}) rotate(${r(rot)})"><text text-anchor="middle" font-size="${fs}" font-weight="700" fill="#111" y="${r(-fs * 0.1)}">${x(nm)}</text>${life && arc > fs * 2.6 ? `<text text-anchor="middle" font-size="${r(fs * 0.8)}" fill="#333" y="${r(fs * 0.95)}">${x(life)}</text>` : ''}</g>`; }
            } }
        // le titre, le long du bord
        const rt = (Rr + Ro) / 2 - 1.4, [sx, sy] = pt(cx, cy, rt, 186), [ex, ey] = pt(cx, cy, rt, 354);
        s += `<path id="l28d-fan-arc" d="M${sx},${sy} A${r(rt)},${r(rt)} 0 0 1 ${ex},${ey}" fill="none"/><text font-size="6.2" font-weight="700" fill="${ink}" letter-spacing="0.8"><textPath href="#l28d-fan-arc" startOffset="50%" text-anchor="middle">${x(title)}</textPath></text>`;
        // les plis : tirets (vers toi) et pointillés (vers l'arrière)
        for (let i = 1; i < pleats; i++) { const a = 180 + i * 180 / pleats, [x1, y1] = pt(cx, cy, R0, a), [x2, y2] = pt(cx, cy, Ro, a); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#555" stroke-width="0.25" stroke-dasharray="${i % 2 ? '3 1.6' : '0.7 1.2'}" opacity="0.8"/>`; }
        s += `<path d="${sector(cx, cy, R0, Ro, 180, 360)}" fill="none" stroke="#111" stroke-width="0.6"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="none" stroke="#111" stroke-width="0.4"/>`;
        s += `<text x="12" y="204" font-size="3" fill="#555">${x(i18n('✂ Découpe le long du trait plein · tirets : pli vers toi · pointillés : pli vers l’arrière'))}</text>`;
        if (root && H().safe(root)) s += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="4" font-weight="700" fill="${ink}">${x(T.name(root))}</text>`;
        return {svg: H().a4(s, true), names};
    };
    /** le numéro Sosa → la personne (en remontant depuis root) */
    Z.anc = (tr, root, sosa) => { const path = sosa.toString(2).slice(1); let p = root; for (const b of path) { p = p ? tr.byId.get(b === '0' ? p.father : p.mother) : null; if (!p) return null; } return p?.id || null; };
    Z.fanHelp = (ink) => { const x = H().x; let s = `<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('Comment monter l’éventail'))}</text>`;
        const steps = [i18n('Imprime la feuille sur du papier épais (160 g), en paysage, à 100 %.'), i18n('Découpe le long du trait plein, en haut et en bas.'), i18n('Plie en accordéon : les tirets vers toi, les pointillés vers l’arrière.'),
            i18n('Colle un bâtonnet (une pique en bois coupée) dans chaque pli, à l’arrière, et les deux panaches en carton sur les bords.'), i18n('Réunis les bâtonnets en bas : un trou, une attache parisienne, et l’éventail s’ouvre.')];
        let y = 42; steps.forEach((t, i) => { const l = H().wrap(`${i + 1}. ${t}`, 78); s += H().lines(22, y, l, 4.4, 1.35); y += l.length * 6 + 4; });
        s += `<text x="105" y="${y + 10}" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('Les deux panaches (à découper dans du carton)'))}</text>`;
        [0, 1].forEach(k => { const yy = y + 20 + k * 26; s += `<path d="M30,${yy} L175,${yy + 3} L175,${yy + 13} L30,${yy + 16} Q22,${yy + 8} 30,${yy} Z" fill="#fff" stroke="#111" stroke-width="0.5" stroke-dasharray="1.6 1"/><circle cx="34" cy="${yy + 8}" r="1.6" fill="none" stroke="#111" stroke-width="0.4"/><text x="100" y="${yy + 9.5}" text-anchor="middle" font-size="3.4" fill="${ink}">${x(i18n('panache'))}</text>`; });
        return H().a4(s); };
    async function renderFan(host, T) {
        css(); const tr = await T.tree(), st = T.start(tr), withParents = tr.people.filter(p => (p.father || p.mother) && (H().safe(p) || p === st));
        if (!st || !withParents.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne dont les parents sont connus.'), {icon: '🪭'}); return; }
        const fam = H().surname(T, tr) || 'MAZAUD', def = withParents.includes(st) ? st : withParents[0];
        const opts = withParents.map(p => `<option value="${p.id}" ${p === def ? 'selected' : ''}>${H().safe(p) ? esc(`${T.name(p)}${T.life(p) ? ` (${T.life(p)})` : ''}`) : esc(i18n('La personne de départ'))}</option>`).join('');
        const c = Z.creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Un vrai éventail à plier : les ancêtres sur la feuille, génération par génération (le côté du père à gauche, celui de la mère à droite), les plis en accordéon déjà tracés, et la page pour le monter.'))}</p>`,
            controls: `<label>${esc(i18n('Les ancêtres de'))}<select name="who">${opts}</select></label>
                <label>${esc(i18n('Générations'))}<input type="number" name="g" min="2" max="5" value="4" style="width:5em"></label>
                <label>${esc(i18n('Sur le bord'))}<input name="title" maxlength="50" value="${esc(i18n('La famille {name}', {name: fam}))}"></label>
                <div><span class="pk-lab">${esc(i18n('Le bord'))}</span>${H().seg('edge', [['dentelle', i18n('Festonné')], ['simple', i18n('Uni')], ['bois', i18n('Avec les brins')]], 'dentelle')}</div>
                <div><span class="pk-lab">${esc(i18n('Les plis'))}</span>${H().seg('pl', [['12', '12'], ['16', '16'], ['20', '20']], '16')}</div>
                ${Z.colorSlot('ink', i18n('La couleur'), '#7a2e3a')}${Z.colorSlot('paper', i18n('Le papier'), '#fbf4e6')}`,
            draw: form => { const root = tr.byId.get(Number(form.elements.who.value)) || def, gens = Math.max(2, Math.min(5, Number(form.elements.g.value) || 4)), ink = Z.color(form, 'ink', '#7a2e3a');
                const f = Z.fanSvg(T, tr, root, {gens, title: form.elements.title.value, ink, paper: Z.color(form, 'paper', '#fbf4e6'), edge: H().segVal(form, 'edge') || 'dentelle', pleats: Number(H().segVal(form, 'pl')) || 16});
                if (!f.names) return {pages: [], empty: T.empty(i18n('Aucun ancêtre à montrer pour cette personne.'), {icon: '🪭'})};
                return {pages: [f.svg], printPages: [f.svg, Z.fanHelp(ink)], land: true, title: i18n('L’éventail de la famille'), name: 'eventail-famille', names: f.names}; }}, 'eventail-famille');
        void c;
    }
    F.push({key: 'eventail-famille', group: 'creer', icon: '🪭', title: 'L’éventail de la famille', desc: 'Un éventail en papier à plier : les ancêtres génération par génération sur la feuille, les plis en accordéon tracés, et la page pour le monter avec des bâtonnets.', render: renderFan});

    /* ═════════ 🎼 15. La bande de boîte à musique ═════════ */
    const BOX = {
        15: {w: 41, notes: [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91, 93, 95, 96], penta: [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96], chord: [72, 76, 79, 84]},
        30: {w: 70, notes: [48, 50, 55, 57, 59, 60, 62, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 86, 88], penta: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], chord: [48, 55, 60, 64, 67]}};
    const SOLF = ['Do', 'Do♯', 'Ré', 'Ré♯', SENS('Mi', 'e'), 'Fa', 'Fa♯', 'Sol', 'Sol♯', SENS('La', 'a'), 'La♯', 'Si'], LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
    Z.noteName = m => `${(['fr', 'es', 'it', 'pt'].includes(LNG()) ? SOLF : LETTERS)[m % 12]}${Math.floor(m / 12) - 1}`;
    /** des prénoms → une mélodie (gamme pentatonique : ça sonne toujours juste) : chaque lettre une note, les voyelles tenues deux temps */
    Z.melody = (names, kind = 15) => { const B = BOX[kind] || BOX[15], ev = []; let t = 0;
        names.forEach(nm => { const L = H().up(nm); if (!L) return; ev.push({t, name: nm, m: null}); [...L].forEach((ch, i) => { const code = ch.charCodeAt(0) - 65, m = B.penta[(code + i) % B.penta.length]; ev.push({t, m, ch}); t += /[AEIOUY]/.test(ch) ? 2 : 1; }); t += 1; });
        if (ev.length) { B.chord.forEach(m => ev.push({t, m, ch: '♪'})); t += 2; }
        return {ev: ev.filter(e => e.m != null), labels: ev.filter(e => e.m == null), beats: t, B}; };
    /** les bandes à poinçonner : A4 portrait, bandes côte à côte, le temps de haut en bas */
    Z.stripPages = (mel, {beat = 6, pitch = 2, width = 0, ink = '#1f4e9a', title = ''} = {}) => {
        const x = H().x, r = H().r, B = mel.B, n = B.notes.length, W = width || B.w, margin = (W - (n - 1) * pitch) / 2, L = 250, y0 = 28, gap = 7;
        const total = mel.beats * beat + 12, segs = Math.max(1, Math.ceil(total / L)), perPage = Math.max(1, Math.floor((190 + gap) / (W + gap))), pages = [];
        for (let pg = 0; pg * perPage < segs; pg++) { let s = `<text x="105" y="12" text-anchor="middle" font-size="5.4" font-weight="700" fill="${ink}">${x(title)}</text><text x="105" y="18" text-anchor="middle" font-size="3" fill="#555">${x(i18n('Bandes {a} à {b} sur {n} · perce chaque rond · la flèche entre la première dans la boîte', {a: String(pg * perPage + 1), b: String(Math.min(segs, (pg + 1) * perPage)), n: String(segs)}))}</text>`;
            const ox = (210 - perPage * W - (perPage - 1) * gap) / 2;
            for (let k = 0; k < perPage; k++) { const seg = pg * perPage + k; if (seg >= segs) break; const sx = ox + k * (W + gap), t0 = seg * L;
                s += `<rect x="${r(sx)}" y="${y0}" width="${W}" height="${L}" fill="#fff" stroke="#111" stroke-width="0.45"/>`;
                for (let j = 0; j < n; j++) { const tx = r(sx + margin + j * pitch); s += `<line x1="${tx}" y1="${y0}" x2="${tx}" y2="${y0 + L}" stroke="#bbb" stroke-width="0.12"/>`; }
                for (let b = Math.ceil(t0 / beat) * beat; b < t0 + L; b += beat) s += `<line x1="${r(sx)}" y1="${r(y0 + b - t0)}" x2="${r(sx + W)}" y2="${r(y0 + b - t0)}" stroke="#ddd" stroke-width="0.1"/>`;
                mel.ev.forEach(e => { const yy = 6 + e.t * beat - t0; if (yy < 0 || yy > L) return; const j = B.notes.indexOf(e.m); if (j < 0) return; s += `<circle cx="${r(sx + margin + j * pitch)}" cy="${r(y0 + yy)}" r="0.9" fill="${ink}"/>`; });
                mel.labels.forEach(e => { const yy = 6 + e.t * beat - t0; if (yy < 0 || yy > L - 4) return; s += `<text transform="translate(${r(sx - 1.4)} ${r(y0 + yy)}) rotate(90)" font-size="2.6" fill="${ink}">${x(e.name.slice(0, 40))}</text>`; });
                s += `<text x="${r(sx + W / 2)}" y="${y0 - 2}" text-anchor="middle" font-size="3.4" font-weight="700">${seg === 0 ? '▼' : x(i18n('↑ colle sous la bande {n}', {n: String(seg)}))}</text><text x="${r(sx + W / 2)}" y="${y0 + L + 4.4}" text-anchor="middle" font-size="2.8" fill="#555">${x(i18n('Bande {n}', {n: String(seg + 1)}))}</text>`;
                s += `<text x="${r(sx + margin)}" y="${y0 + 3}" font-size="1.8" fill="#777">${x(Z.noteName(B.notes[0]))}</text><text x="${r(sx + margin + (n - 1) * pitch)}" y="${y0 + 3}" text-anchor="end" font-size="1.8" fill="#777">${x(Z.noteName(B.notes[n - 1]))}</text>`; }
            pages.push(H().a4(s)); }
        return pages; };
    let audio = null;
    /** jouer la mélodie (un son de boîte à musique : une sinusoïde qui s'éteint doucement) → {stop} */
    Z.play = (mel, bpm = 150, onNote = null) => { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio = audio || new AC(); if (audio.state === 'suspended') audio.resume();
        const t0 = audio.currentTime + 0.1, sec = 60 / bpm, nodes = [], timers = [];
        mel.ev.forEach((e, i) => { const at = t0 + e.t * sec, f = 440 * 2 ** ((e.m - 69) / 12);
            [[1, 0.22], [2, 0.05], [3.01, 0.02]].forEach(([k, g]) => { const o = audio.createOscillator(), v = audio.createGain(); o.type = 'sine'; o.frequency.value = f * k; v.gain.setValueAtTime(0.0001, at); v.gain.exponentialRampToValueAtTime(g, at + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, at + 1.6 / k);
                o.connect(v).connect(audio.destination); o.start(at); o.stop(at + 1.7); nodes.push(o); });
            if (onNote) timers.push(setTimeout(() => onNote(i), Math.max(0, (at - audio.currentTime) * 1000))); });
        const end = setTimeout(() => onNote?.(-1), (mel.beats * sec + 0.4) * 1000); timers.push(end);
        return {stop() { nodes.forEach(o => { try { o.stop(); } catch (_) {} }); timers.forEach(clearTimeout); onNote?.(-1); }}; };
    async function renderMusic(host, T) {
        css(); const tr = await T.tree(), list = H().lineage(T, tr, 6, H().safe).map(x => x.p), names = [...new Set(list.map(Z.first).filter(Boolean))].slice(0, 8);
        if (!names.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec un prénom.'), {icon: '🎼'}); return; }
        let player = null;
        const c = Z.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les prénoms de la famille deviennent une mélodie : chaque lettre donne une note (les voyelles sont tenues plus longtemps). On l’écoute ici, puis on imprime la bande à poinçonner pour une petite boîte à musique à bande de papier (15 ou 30 notes).'))}</p>`,
            controls: `<label style="flex:1 1 100%">${esc(i18n('Les prénoms, dans l’ordre (un par ligne)'))}<textarea name="names" rows="4" data-nosave>${esc(names.join('\n'))}</textarea></label>
                <div><span class="pk-lab">${esc(i18n('La boîte'))}</span>${H().seg('kind', [['15', i18n('15 notes')], ['30', i18n('30 notes')]], '15')}</div>
                <label>${esc(i18n('Un temps (mm)'))}<input type="number" name="beat" min="4" max="12" step="0.5" value="6" style="width:5em"></label>
                <label>${esc(i18n('Écart entre deux notes (mm)'))}<input type="number" name="pitch" min="1.5" max="3" step="0.05" value="2" style="width:5em"></label>
                <label>${esc(i18n('Largeur de la bande (mm, 0 : celle de la boîte)'))}<input type="number" name="width" min="0" max="90" value="0" style="width:5em"></label>
                <label>${esc(i18n('Vitesse'))}<input type="range" name="bpm" min="80" max="240" value="150" data-nosave></label>
                ${Z.colorSlot('ink', i18n('Les trous'), '#1f4e9a')}`,
            draw: form => { const nm = String(form.elements.names.value || '').split(/\n|,/).map(s => s.trim()).filter(Boolean).slice(0, 30), kind = Number(H().segVal(form, 'kind')) || 15, mel = Z.melody(nm, kind);
                if (!mel.ev.length) return {pages: [], empty: T.empty(i18n('Écris au moins un prénom.'), {icon: '🎼'})};
                const pages = Z.stripPages(mel, {beat: Number(form.elements.beat.value) || 6, pitch: Number(form.elements.pitch.value) || 2, width: Number(form.elements.width.value) || 0, ink: Z.color(form, 'ink', '#1f4e9a'), title: i18n('La boîte à musique de la famille')});
                return {pages, mel, title: i18n('La bande de boîte à musique'), name: 'boite-a-musique'}; },
            after: (res, out) => { out.insertAdjacentHTML('afterbegin', `<div class="h-l28d-box h-tr-noprint" data-mb-box><div class="h-l28d-row"><button type="button" class="button" data-mb-play>${esc(i18n('▶ Écouter'))}</button><button type="button" class="button secondary" data-mb-stop>${esc(i18n('■ Arrêter'))}</button>
                <span class="h-l26-muted">${esc(i18n('{n} notes · {b} temps', {n: String(res.mel.ev.length), b: String(res.mel.beats)}))}</span></div><p class="h-l28d-notes" data-mb-notes>${res.mel.ev.map((e, i) => `<span data-mb-n="${i}">${esc(Z.noteName(e.m))}</span>`).join(' ')}</p></div>`); }}, 'boite-musique');
        host.addEventListener('click', e => {
            if (e.target.closest('[data-mb-play]')) { player?.stop(); const mel = c.last?.mel; if (!mel) return; const box = host.querySelector('[data-mb-notes]');
                player = Z.play(mel, Number(c.form.elements.bpm.value) || 150, i => { box?.querySelectorAll('.h-l28d-now').forEach(s => s.classList.remove('h-l28d-now')); if (i >= 0) box?.querySelector(`[data-mb-n="${i}"]`)?.classList.add('h-l28d-now'); });
                if (!player) T.toast(i18n('Ce navigateur ne sait pas jouer de son.'), 'error'); }
            if (e.target.closest('[data-mb-stop]')) { player?.stop(); player = null; } });
        const obs = new MutationObserver(() => { if (!host.isConnected) { player?.stop(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
    }
    F.push({key: 'boite-musique', group: 'creer', icon: '🎼', title: 'La bande de boîte à musique', desc: 'Les prénoms de la famille changés en mélodie : on l’écoute, puis on imprime la bande à poinçonner pour une boîte à musique à bande de papier.', render: renderMusic});
    ext.tresorRelated['boite-musique'] = [[i18n('🎵 La musique de l’arbre'), () => ext.tresors.open('musique')], [i18n('🎶 La chanson des prénoms'), () => ext.tresors.open('chanson-prenoms')]];

    /* ═════════ 🎞 16. La photo façon ancienne ═════════ */
    const hex = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
    /** les procédés : les dégradés de la retouche (ext.rtGmaps) quand ils sont là, sinon les mêmes couleurs */
    const PROC = {sepia: [N('Sépia'), 'sepia', ['#2a1a10', '#9c6b43', '#f4e2c4']], cyan: [N('Cyanotype'), 'cyan', ['#0d2240', '#3f78a8', '#e6f0f7']], verre: [N('Plaque de verre'), '', ['#0b0b0b', '#7f7e78', '#f1efe6']],
        daguerre: [N('Daguerréotype'), '', ['#1b2024', '#8b9497', '#e8ecea']], autochrome: [N('Autochrome'), 'autochrome', ['#1f2a33', '#a8805f', '#efe2c0']]};
    Z.palette = k => { const p = PROC[k] || PROC.sepia, g = p[1] && ext.rtGmaps?.[p[1]]?.[1]; return (Array.isArray(g) && g.length === 3 ? g : p[2]).map(hex); };
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(i18n('Image impossible à lire.'))); im.src = src; });
    /** la photo vieillie (sans cadre) : le dégradé du procédé, la force, le grain, le vignettage, les rayures et la poussière */
    Z.oldify = (img, {proc = 'sepia', amt = 85, grain = true, vignette = true, scratches = true, seed = 7} = {}) => {
        const k = Math.min(1, 1400 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)), w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h), a = d.data, pal = Z.palette(proc), mix = amt / 100, rnd = ext.tresors?.T?.rng ? ext.tresors.T.rng(seed) : Math.random, cx = w / 2, cy = h / 2, rr = Math.hypot(cx, cy);
        const vig = vignette ? (proc === 'daguerre' ? 0.85 : proc === 'verre' ? 0.7 : 0.45) : 0, gr = grain ? (proc === 'autochrome' ? 26 : 14) : 0, con = proc === 'verre' ? 1.25 : proc === 'cyan' ? 1.1 : 1.05;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; let l = (0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]) / 255;
            l = Math.min(1, Math.max(0, (l - 0.5) * con + 0.5)); if (vig) { const dd = Math.hypot(x - cx, y - cy) / rr; l *= 1 - vig * dd ** 2.2; }
            const [c0, c1, c2] = l < 0.5 ? [pal[0], pal[1], l * 2] : [pal[1], pal[2], (l - 0.5) * 2];
            for (let ch = 0; ch < 3; ch++) { let v = c0[ch] + (c1[ch] - c0[ch]) * c2; if (gr) v += (rnd() - 0.5) * gr * (proc === 'autochrome' ? (ch === 1 ? 1.4 : 0.7) : 1); a[i + ch] = a[i + ch] * (1 - mix) + v * mix; } }
        g.putImageData(d, 0, 0);
        if (scratches) { g.save(); g.globalAlpha = proc === 'verre' ? 0.5 : 0.32; g.strokeStyle = proc === 'cyan' ? '#e6f0f7' : '#f6f0e2'; g.lineWidth = Math.max(0.6, w / 900);
            for (let n = 0; n < 7; n++) { const x0 = rnd() * w; g.beginPath(); g.moveTo(x0, rnd() * h * 0.3); g.lineTo(x0 + (rnd() - 0.5) * w * 0.05, h * (0.6 + rnd() * 0.4)); g.stroke(); }
            g.fillStyle = proc === 'verre' ? '#111' : '#2a2118'; for (let n = 0; n < 60; n++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * w / 500 + 0.4, 0, Math.PI * 2); g.fill(); } g.restore(); }
        if (proc === 'verre') { g.save(); g.fillStyle = '#0b0b0b'; const e = Math.max(4, w * 0.02); for (let n = 0; n < 40; n++) { g.fillRect(rnd() * w, 0, rnd() * w * 0.06, rnd() * e); g.fillRect(rnd() * w, h - rnd() * e, rnd() * w * 0.06, e); g.fillRect(0, rnd() * h, rnd() * e, rnd() * h * 0.06); g.fillRect(w - rnd() * e, rnd() * h, e, rnd() * h * 0.06); } g.restore(); }
        return c; };
    /** le cadre d'époque autour d'une photo (carte de visite, carte cabinet, ovale, plaque de verre, aucun) et la légende */
    Z.frame = (src, {frame = 'cdv', caption = '', mount = '#efe5cf', ink = '#6b4a2b'} = {}) => {
        if (frame === 'none') { if (!caption) return src; }
        const w = src.width, h = src.height, u = Math.max(w, h) / 100, side = frame === 'none' ? 0 : frame === 'verre' ? 4 * u : 7 * u, top = side, bottom = frame === 'none' ? (caption ? 7 * u : 0) : frame === 'verre' ? 4 * u + (caption ? 6 * u : 0) : 16 * u;
        const c = document.createElement('canvas'); c.width = Math.round(w + 2 * side); c.height = Math.round(h + top + bottom); const g = c.getContext('2d');
        g.fillStyle = frame === 'verre' ? '#0d0d0d' : frame === 'none' ? '#ffffff' : mount; g.fillRect(0, 0, c.width, c.height);
        if (frame === 'ovale') { g.save(); g.beginPath(); g.ellipse(side + w / 2, top + h / 2, w / 2 * 0.92, h / 2 * 0.95, 0, 0, Math.PI * 2); g.clip(); g.drawImage(src, side, top); g.restore();
            g.strokeStyle = '#b8954a'; g.lineWidth = Math.max(1.5, u * 0.5); g.beginPath(); g.ellipse(side + w / 2, top + h / 2, w / 2 * 0.92 + u * 0.6, h / 2 * 0.95 + u * 0.6, 0, 0, Math.PI * 2); g.stroke(); }
        else { g.drawImage(src, side, top); if (frame === 'cdv' || frame === 'cabinet') { g.strokeStyle = '#b8954a'; g.lineWidth = Math.max(1, u * 0.35); g.strokeRect(side - u, top - u, w + 2 * u, h + 2 * u); if (frame === 'cabinet') { g.strokeStyle = ink; g.lineWidth = Math.max(1, u * 0.2); g.strokeRect(u * 2.2, u * 2.2, c.width - u * 4.4, c.height - u * 4.4); } } }
        if (caption) { g.fillStyle = frame === 'verre' ? '#f1ead8' : ink; if (frame === 'verre') { g.fillStyle = '#f1ead8'; g.fillRect(side, top + h + u * 1.2, w, 5 * u); g.fillStyle = '#222'; }
            g.font = `italic ${Math.round(4 * u)}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(caption, c.width / 2, frame === 'verre' ? top + h + u * 3.7 : top + h + (bottom - u) / 2, c.width - 2 * side); }
        return c; };
    Z.sideBySide = (a, b) => { const gap = Math.round(Math.max(a.width, a.height) * 0.02), c = document.createElement('canvas'); c.width = a.width + b.width + gap; c.height = Math.max(a.height, b.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, 0, 0); g.drawImage(b, a.width + gap, 0); return c; };
    async function renderOldPhoto(host, T) {
        css(); const tr = await T.tree(), ro = kiosk(), pics = ext.L21q?.pics ? await ext.L21q.pics(T, tr) : tr.people.filter(p => H().safe(p) && p.portrait).map(p => ({v: 'p' + p.id, l: i18n('📷 Portrait de {name}', {name: T.name(p)}), src: T.portraitUrl(p)}));
        if (!pics.length && ro) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '🎞'}); return; }
        let local = null, cur = null; const pref = Z.pref('photo-ancienne');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une photo de famille (ou une image de cet ordinateur) refaite comme autrefois : tirage sépia, cyanotype bleu, plaque de verre, daguerréotype argenté ou autochrome, avec un cadre d’époque. Tout se fait ici, sur l’ordinateur ; l’original n’est pas modifié.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-op-form data-lc-nosubmit>
                <label>${esc(i18n('La photo'))}<select name="pic" data-nosave>${pics.map(p => `<option value="${esc(p.v)}">${esc(p.l)}</option>`).join('')}${ro ? '' : `<option value="local">${esc(i18n('📁 Une image de cet ordinateur…'))}</option>`}</select></label>
                ${ro ? '' : `<label data-op-filel hidden>${esc(i18n('L’image (elle reste sur cet ordinateur)'))}<input type="file" accept="image/*" class="h-l28d-file" data-op-file data-nosave></label>`}
                <div><span class="pk-lab">${esc(i18n('Le procédé'))}</span>${H().seg('proc', Object.entries(PROC).map(([k, v]) => [k, i18n(v[0])]), pref.proc || 'sepia')}</div>
                <div><span class="pk-lab">${esc(i18n('Le cadre'))}</span>${H().seg('frame', [['cdv', i18n('Carte de visite')], ['cabinet', i18n('Carte cabinet')], ['ovale', i18n('Ovale')], ['verre', i18n('Plaque de verre')], ['none', i18n('Sans cadre')]], pref.frame || 'cdv')}</div>
                <label>${esc(i18n('Force'))}<input type="range" name="amt" min="20" max="100" value="85"></label>
                <label class="checkbox-line"><input type="checkbox" name="grain" checked> ${esc(i18n('Le grain'))}</label><label class="checkbox-line"><input type="checkbox" name="vig" checked> ${esc(i18n('Les bords assombris'))}</label><label class="checkbox-line"><input type="checkbox" name="scr" checked> ${esc(i18n('Rayures et poussières'))}</label>
                <label>${esc(i18n('La légende'))}<input name="cap" maxlength="60" data-nosave placeholder="${esc(i18n('ex. Treignac, 1905'))}"></label>${Z.colorSlot('mount', i18n('Le carton'), '#efe5cf')}</form>
            <div data-op-out></div>`;
        const form = host.querySelector('[data-op-form]'), out = host.querySelector('[data-op-out]'); Z.setup(form, 'photo-ancienne');
        const opts = () => ({proc: H().segVal(form, 'proc') || 'sepia', amt: Number(form.elements.amt.value) || 85, grain: form.elements.grain.checked, vignette: form.elements.vig.checked, scratches: form.elements.scr.checked});
        const fopts = () => ({frame: H().segVal(form, 'frame') || 'cdv', caption: form.elements.cap.value.trim(), mount: Z.color(form, 'mount', '#efe5cf')});
        const srcOf = () => { const v = form.elements.pic.value; return v === 'local' ? local : pics.find(p => p.v === v)?.src || null; };
        let busy = 0;
        const draw = async () => { const my = ++busy, src = srcOf(); host.querySelector('[data-op-filel]')?.toggleAttribute('hidden', form.elements.pic.value !== 'local');
            if (!src) { cur = null; out.innerHTML = T.empty(form.elements.pic.value === 'local' ? i18n('Choisis une image sur cet ordinateur.') : i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '🎞', hint: i18n('Rattache des photos aux fiches des personnes disparues (Médias) : elles viendront ici.')}); return; }
            let img; try { img = await loadImg(src); } catch (err) { out.innerHTML = T.empty(err.message, {icon: '⛔'}); return; } if (my !== busy) return;
            const o = opts(), f = fopts(), aged = Z.oldify(img, o), plain = document.createElement('canvas'); plain.width = aged.width; plain.height = aged.height; plain.getContext('2d').drawImage(img, 0, 0, aged.width, aged.height);
            const after = Z.frame(aged, f), before = Z.frame(plain, {...f, caption: f.caption}); cur = {after, before, title: f.caption || i18n('Photo façon ancienne')};
            out.innerHTML = `<div class="h-l28d-cmp" data-op-cmp></div><label class="h-tr-noprint">${esc(i18n('Avant / après : glisse pour comparer'))}<input type="range" class="h-l28d-range" min="0" max="100" value="0" data-op-cmp-pos data-nosave></label>
                <p class="h-l28d-src">${esc(i18n('Procédé : {p}. Les couleurs viennent des palettes de la retouche de l’app.', {p: i18n(PROC[o.proc][0])}))}</p>`;
            const box = out.querySelector('[data-op-cmp]'); after.dataset.opAfter = ''; before.dataset.opBefore = ''; box.append(after, before);
            box.insertAdjacentHTML('beforeend', `<span class="h-l28d-cmp-line" data-op-line hidden></span><span class="h-l28d-cmp-lab" style="left:6px" data-op-lb hidden>${esc(i18n('Avant'))}</span><span class="h-l28d-cmp-lab" style="right:6px">${esc(i18n('Après'))}</span>`);
            place(0); };
        const place = v => { const b = out.querySelector('[data-op-before]'); if (!b) return; b.style.clipPath = `inset(0 ${100 - v}% 0 0)`; const ln = out.querySelector('[data-op-line]'); ln.hidden = !v || v >= 100; ln.style.left = `${v}%`; out.querySelector('[data-op-lb]').hidden = !v; };
        out.addEventListener('input', e => { if (e.target.matches('[data-op-cmp-pos]')) place(Number(e.target.value)); });
        form.addEventListener('change', e => { if (e.target.matches('[data-op-file]')) { const fl = e.target.files?.[0]; if (local) URL.revokeObjectURL(local); local = fl ? URL.createObjectURL(fl) : null; } if (!e.target.matches('[data-op-cmp-pos]')) draw(); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
        form.addEventListener('input', e => { if (e.target.matches('input[name=cap], input[type=range]')) { clearTimeout(form._t); form._t = setTimeout(draw, 300); } });
        const png = cv => T.canvasPng(cv), fname = () => `${H().slug(cur?.title || 'photo-ancienne')}.png`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (!cur) return; const d = document.createElement('div'); d.innerHTML = `<img src="${cur.after.toDataURL('image/jpeg', 0.92)}" alt="" style="max-width:100%;max-height:250mm;display:block;margin:0 auto">`; T.printNode(i18n('La photo façon ancienne'), d); }},
            exports: [{icon: '🖼', label: i18n('La photo vieillie (PNG)'), name: fname, make: async () => (cur ? png(cur.after) : null)},
                {icon: '◧', label: i18n('Avant / après côte à côte (PNG)'), name: () => fname().replace(/\.png$/, '-avant-apres.png'), media: false, make: async () => (cur ? png(Z.sideBySide(cur.before, cur.after)) : null)}],
            media: ro ? null : {title: () => cur?.title || i18n('Photo façon ancienne'), make: async () => (cur ? {blob: await png(cur.after), name: fname()} : null)},
            layout: async () => { if (!cur) return; const k = cur.after.height / cur.after.width, w = k > 1.4 ? Math.round(267 / k) : 190; await T.toLayout(i18n('La photo façon ancienne'), await png(cur.after), {w, h: Math.round(w * k)}); }});
        const obs = new MutationObserver(() => { if (!host.isConnected) { if (local) URL.revokeObjectURL(local); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        await draw();
    }
    F.push({key: 'photo-ancienne', group: 'creer', icon: '🎞', title: 'La photo façon ancienne', desc: 'Une photo refaite comme autrefois : sépia, cyanotype, plaque de verre, daguerréotype ou autochrome, avec un cadre d’époque et l’avant / après. Tout reste sur l’ordinateur.', render: renderOldPhoto});
    ext.tresorRelated['photo-ancienne'] = [[i18n('🖍 Le coloriage d’une photo'), () => ext.tresors.open('coloriage-photo')], [i18n('📷 Refaire une vieille photo aujourd’hui'), () => ext.tresors.open('refaire-photo')]];

    /* ═════════ 📔 17. L'almanach de l'année ═════════ */
    const TRAVAUX = [N('Tailler les haies, battre le grain à l’abri, réparer les outils.'), N('Tailler la vigne et les arbres fruitiers, porter le fumier aux champs.'), N('Labourer, semer l’avoine, l’orge et les pois.'),
        N('Planter les pommes de terre, mener les bêtes au pré.'), N('Sarcler, désherber, tondre les moutons.'), N('Faner : couper et rentrer les foins.'), N('Moissonner le blé et le seigle.'), N('Battre le grain sur l’aire, lier les gerbes.'),
        N('Vendanger, cueillir les fruits, semer le seigle.'), N('Semer le blé d’hiver, presser le cidre, ramasser les châtaignes.'), N('Rentrer le bois, mener les porcs à la glandée.'), N('Tuer le cochon, faire les veillées, réparer les paniers.')];
    const SAISONS = {1: N('Jour de l’an'), 3: N('Équinoxe de printemps, vers le 20'), 6: N('Solstice d’été, vers le 21'), 9: N('Équinoxe d’automne, vers le 22'), 12: N('Solstice d’hiver, vers le 21')};
    /** les pleines et nouvelles lunes d'un mois (calendrier grégorien, à un jour près) */
    Z.moons = (y, m) => { const base = 2451550.26, syn = 29.530588853, out = [], from = Date.UTC(y, m - 1, 1), to = Date.UTC(y, m, 1);
        const jdOf = t => t / 86400000 + 2440587.5, k0 = Math.floor((jdOf(from) - base) / syn) - 1;
        for (let k = k0; k <= k0 + 3; k++) [[0, 'new'], [syn / 2, 'full']].forEach(([off, kind]) => { const t = (base + k * syn + off - 2440587.5) * 86400000; if (t >= from && t < to) out.push({d: new Date(t).getUTCDate(), kind}); });
        return out.sort((a, b) => a.d - b.d); };
    const RELIG = /saint|sainte|\bst[ -]|noël|noel|pâques|paques|toussaint|carême|careme|avent|dieu|chandeleur|rameaux|ascension|pentecôte|assomption|messe|église|eglise|curé|cure\b|vierge|notre-dame|rois|cendres|jésus|jesus|ange|paradis|prière|priere|diable|bon dieu|apôtre|fête-dieu|quasimodo|carnaval|mardi gras|mi-carême|martin|jean|pierre|michel|luc|marc|georges|médard|barnabé|catherine|andré|nicolas|vincent|blaise|agathe|antoine|sébastien|joseph|marguerite|madeleine|laurent|barthélemy|matthieu|denis|simon|clément|éloi|thomas|lucie|benoît|urbain|gervais|anne|jacques|roch|gilles|rémi|luce|valentin|hilaire|paul|isidore|philippe|norbert|claude|fiacre|mamert|pancrace|servais/i;
    const TRADE_WORDS = [[/cultiv|laboureu|fermier|paysan|agricult|journalier|métayer|ménager/i, /blé|ble\b|semer|semaille|labour|grain|moisson|champ|foin|seigle|avoine|terre|récolte|recolte/i],
        [/vigneron|tonnel/i, /vigne|vin\b|vins\b|vendange|raisin|cave/i], [/berger|pâtre|bouvier|vacher|éleveu/i, /mouton|brebis|vache|bœuf|boeuf|bête|agneau|herbe|pré\b/i],
        [/meunier/i, /moulin|grain|blé|farine|rivière|eau/i], [/pêcheur|marin|matelot|batelier/i, /mer\b|poisson|vent|eau|bateau|marée/i], [/jardinier|maraîch/i, /jardin|pois|chou|fève|feve|semer|planter|salade|oignon/i],
        [/bûcheron|charbonn|forest|sabotier|menuis|charpent/i, /bois|arbre|forêt|foret|chêne|chene/i], [/apicult/i, /abeille|essaim|miel|ruche/i]];
    /** le dicton d'un mois (pas de saint ni de fête religieuse), celui qui parle le plus du métier de la famille → {text, day, url} */
    Z.dicton = (J, m, occs, seed = 0) => { if (!J?.days) return null; const words = TRADE_WORDS.filter(([re]) => occs.some(o => re.test(o))).map(x => x[1]); const all = [];
        Object.entries(J.days).forEach(([k, v]) => { if (Number(k.slice(0, 2)) !== m) return; (v.d || []).forEach(([t]) => { if (!t || RELIG.test(t) || t.length > 120) return; all.push({text: t, day: v.t, url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(String(v.t).replace(/ /g, '_'))}#Dictons`, score: words.filter(re => re.test(t)).length}); }); });
        if (!all.length) return null; const best = Math.max(...all.map(a => a.score)), top = all.filter(a => a.score === best); return top[(seed * 7 + m) % top.length]; };
    Z.almanac = async (T, tr, y, placeId) => {
        const [J, FO, C] = await Promise.all([Z.data('l10-jours.json.gz?v=2'), Z.data('l8c-foires.json.gz?v=1'), ext.terreQuotidien?.load ? ext.terreQuotidien.load('climat').catch(() => null) : null]);
        const pl = placeId ? tr.places[placeId] : null, occs = tr.people.filter(H().safe).map(p => p.occ || '').filter(Boolean);
        const clim = C && ext.terreQuotidien?.climateYear ? ext.terreQuotidien.climateYear(C, 'FR', y) : null;
        const AF = window.LCNDA_AUTREFOIS, bread = AF?.BREAD && y >= 1600 && y <= 2025 ? (() => { const B = AF.BREAD; let v = B[0][1]; for (let k = 1; k < B.length; k++) { if (y <= B[k][0]) { const [a, va] = B[k - 1], [b, vb] = B[k]; v = va + (vb - va) * (y - a) / (b - a); break; } v = B[k][1]; } return AF.worth?.({ok: true, kind: 'plain', value: v}, y); })() : null;
        const wageSols = A().journalierWageSols && y <= 2001 ? A().journalierWageSols(y) : null, wage = wageSols == null ? null : AF?.worth?.({ok: true, kind: 'plain', value: y < 1960 ? wageSols / 20 : wageSols / 2000}, y);
        let fairs = []; if (FO?.rows && pl && Number.isFinite(pl.lat) && Number.isFinite(pl.lng)) { const R = 6371, rd = Math.PI / 180, km = (a, b, c, d) => 2 * R * Math.asin(Math.min(1, Math.sqrt(Math.sin((c - a) * rd / 2) ** 2 + Math.cos(a * rd) * Math.cos(c * rd) * Math.sin((d - b) * rd / 2) ** 2)));
            const f = FO.fields || []; fairs = FO.rows.map(r => Object.fromEntries(f.map((k, i) => [k, r[i]]))).map(o => ({...o, km: km(pl.lat, pl.lng, o.lat, o.lon)})).filter(o => o.km <= 30 && (!o.y || o.y <= y)).sort((a, b) => a.km - b.km).slice(0, 6); }
        const fam = []; tr.events.filter(e => e.y === y && ['BIRT', 'MARR', 'DEAT'].includes(e.tag)).forEach(e => { const m = e.d ? Number(String(e.d).slice(5, 7)) || 0 : 0;
            if (e.p) { const p = tr.byId.get(e.p); if (!H().safe(p)) return; fam.push({m, d: e.d, text: e.tag === 'BIRT' ? i18n('Naissance de {name}', {name: T.name(p)}) : i18n('Décès de {name}', {name: T.name(p)})}); }
            else if (e.f) { const fa = tr.families.find(x => x.id === e.f), a = tr.byId.get(fa?.a), b = tr.byId.get(fa?.b); if (!a || !b || !H().safe(a) || !H().safe(b)) return; fam.push({m, d: e.d, text: i18n('Mariage de {a} et {b}', {a: T.name(a), b: T.name(b)})}); } });
        const months = TRAVAUX.map((_, i) => ({m: i + 1, label: (mo => mo.charAt(0).toUpperCase() + mo.slice(1))(T.month(i + 1)), moons: Z.moons(y, i + 1), work: i18n(TRAVAUX[i]), season: SAISONS[i + 1] ? i18n(SAISONS[i + 1]) : '', dicton: Z.dicton(J, i + 1, occs, y), fam: fam.filter(x => x.m === i + 1)}));
        return {y, pl, clim, bread, wage, fairs, fam, months, J, FO, C};
    };
    Z.almanacPages = (T, D, {title, ink = '#7a3b12', paper = '#f7f0df', fam = ''}) => {
        const x = H().x, r = H().r, wrap = H().wrap, frame = `<rect width="210" height="297" fill="${paper}"/><rect x="8" y="8" width="194" height="281" fill="none" stroke="${ink}" stroke-width="0.8"/><rect x="10.5" y="10.5" width="189" height="276" fill="none" stroke="${ink}" stroke-width="0.25"/>`;
        let s = `${frame}<text x="105" y="34" text-anchor="middle" font-size="15" font-weight="700" fill="${ink}">${x(title)}</text><text x="105" y="44" text-anchor="middle" font-size="5" font-style="italic" fill="#333">${x([D.pl ? i18n('pour {place}', {place: D.pl.name}) : '', fam].filter(Boolean).join(' · '))}</text><text x="105" y="52" text-anchor="middle" font-size="5" fill="${ink}">❦</text>`;
        let y = 62; const sec = (head, lines, src = '') => { if (y > 268) return; s += `<text x="20" y="${y}" font-size="5.2" font-weight="700" fill="${ink}">${x(head)}</text><line x1="20" y1="${y + 1.6}" x2="190" y2="${y + 1.6}" stroke="${ink}" stroke-width="0.3"/>`; y += 7;
            lines.forEach(t => { const l = wrap(t, 92).slice(0, 4); if (y + l.length * 5 > 282) return; s += H().lines(22, y, l, 3.8, 1.3); y += l.length * 5 + 1; }); if (src) { const l = wrap(src, 120).slice(0, 2); s += H().lines(22, y, l, 2.6, 1.3, 'fill="#666"'); y += l.length * 3.4; } y += 5; };
        sec(i18n('Le temps de l’année'), [D.clim ? (Math.abs(D.clim.d) < 0.3 ? i18n('{y} a été une année proche de la moyenne de son siècle en France.', {y: String(D.y)}) : i18n(D.clim.d < 0 ? N('{y} a été une année plus froide que la moyenne de son siècle en France ({d} °C).') : N('{y} a été une année plus chaude que la moyenne de son siècle en France (+{d} °C).'), {y: String(D.y), d: String(Math.round(D.clim.d * 10) / 10)})) : i18n('Pas de relevé de température connu pour cette année dans les données de l’app.')],
            D.clim ? i18n('Source : {s}', {s: D.clim.key === 'CET' ? 'Met Office HadCET' : 'Berkeley Earth'}) : '');
        sec(i18n('Ce que coûtaient les choses'), [D.bread ? i18n('Le pain : environ {p} le kilo.', {p: D.bread.nativeText}) : i18n('Pas de prix du pain connu pour cette année.'), ...(D.wage ? [i18n('Une journée de journalier : environ {p}.', {p: D.wage.nativeText})] : [])], i18n('Source : 🪙 Convertisseur d’autrefois de l’app (ordres de grandeur ; INSEE après 1901)'));
        sec(i18n('Les foires du pays'), D.fairs.length ? D.fairs.map(f => `${f.n} — ${f.commune || ''}${f.km >= 1 ? ` (${i18n('à {k} km', {k: String(Math.round(f.km))})})` : ''}`) : [D.pl ? i18n('Aucune foire connue à moins de 30 km dans les données de l’app.') : i18n('Choisis un lieu pour voir les foires d’alentour.')], D.fairs.length ? i18n('Source : Wikidata (CC0) et Wikipédia (CC BY-SA 4.0)') : '');
        sec(i18n('Cette année-là dans la famille'), D.fam.length ? D.fam.slice(0, 10).map(f => `${f.d ? T.dateFr(f.d) + ' — ' : ''}${f.text}`) : [i18n('Aucun événement noté cette année-là.')]);
        const p1 = H().a4(s);
        let t = `${frame}<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('Les douze mois de {y}', {y: String(D.y)}))}</text>`;
        D.months.forEach((mo, i) => { const cx = 14 + (i % 3) * 61.5, cy = 28 + Math.floor(i / 3) * 64.5, w = 59.5, h = 62.5;
            t += `<rect x="${r(cx)}" y="${r(cy)}" width="${w}" height="${h}" fill="#fff" fill-opacity="0.55" stroke="${ink}" stroke-width="0.35"/><text x="${r(cx + 3)}" y="${r(cy + 6.5)}" font-size="5" font-weight="700" fill="${ink}">${x(mo.label)}</text>`;
            let mx = cx + w - 3; [...mo.moons].reverse().forEach(o => { t += `<text x="${r(mx)}" y="${r(cy + 6.5)}" text-anchor="end" font-size="3">${o.d}</text><circle cx="${r(mx - 4.6)}" cy="${r(cy + 5.4)}" r="1.4" fill="${o.kind === 'full' ? '#fff' : '#222'}" stroke="#222" stroke-width="0.3"/>`; mx -= 10; });
            let yy = cy + 12; const put = (txt, size, attrs = '', max = 4) => { const l = wrap(txt, Math.floor(w / (size * 0.5))).slice(0, max); if (!txt || yy + l.length * size * 1.25 > cy + h - 1) return; t += H().lines(r(cx + 3), r(yy), l, size, 1.25, attrs); yy += l.length * size * 1.25 + 1.2; };
            if (mo.season) put(`☼ ${mo.season}`, 2.8, `fill="${ink}" font-weight="700"`, 2);
            put(mo.work, 2.8, '', 3);
            if (mo.dicton) put(`« ${mo.dicton.text} »`, 2.8, 'font-style="italic" fill="#333" data-i18n-off', 5); // (un vieux dicton français cité tel quel, avec sa source : pas traduit)
            mo.fam.slice(0, 2).forEach(f => put(`✦ ${f.text}`, 2.6, `fill="${ink}"`, 2)); });
        t += `<circle cx="20" cy="287" r="1.4" fill="#fff" stroke="#222" stroke-width="0.3"/><text x="23" y="288" font-size="2.8">${x(i18n('pleine lune'))}</text><circle cx="45" cy="287" r="1.4" fill="#222"/><text x="48" y="288" font-size="2.8">${x(i18n('nouvelle lune'))}</text><text x="190" y="288" text-anchor="end" font-size="2.4" fill="#666">${x(i18n('Dictons : Wikipédia, pages des jours (CC BY-SA 4.0) · lune calculée, à un jour près'))}</text>`;
        return [p1, H().a4(t)]; };
    async function renderAlmanac(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr), places = new Map();
        tr.people.filter(H().safe).forEach(p => [p.bplace, p.dplace].forEach(id => { const pl = id ? tr.places[id] : null; if (pl) places.set(Number(id), pl); }));
        const plist = [...places].sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'fr')), defPl = st?.bplace && places.has(Number(st.bplace)) ? Number(st.bplace) : plist[0]?.[0] || 0, defY = st?.by || 1900, fam = H().surname(T, tr);
        const c = Z.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('L’almanach d’une année de la famille, comme ceux qu’on accrochait près de la cheminée : le temps qu’il a fait, ce que coûtait le pain, les foires du pays, les lunes et les saisons, les travaux et un dicton de chaque mois, et ce qui est arrivé dans la famille. Chaque chiffre dit d’où il vient.'))}</p>`,
            controls: `<label>${esc(i18n('L’année'))}<input type="number" name="y" min="1600" max="2025" value="${defY}" style="width:6em"></label>
                <label>${esc(i18n('Le lieu'))}<select name="pl"><option value="0">${esc(i18n('Aucun'))}</option>${plist.map(([id, pl]) => `<option value="${id}" ${id === defPl ? 'selected' : ''}>${esc(pl.name)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" data-nosave value=""></label>${Z.colorSlot('ink', i18n('L’encre'), '#7a3b12')}${Z.colorSlot('paper', i18n('Le papier'), '#f7f0df')}`,
            draw: async form => { const y = Math.max(1600, Math.min(2025, Math.round(Number(form.elements.y.value) || defY))), D = await Z.almanac(T, tr, y, Number(form.elements.pl.value) || 0);
                const title = form.elements.title.value.trim() || i18n('Almanach de {y}', {y: String(y)});
                return {D, pages: Z.almanacPages(T, D, {title, ink: Z.color(form, 'ink', '#7a3b12'), paper: Z.color(form, 'paper', '#f7f0df'), fam: fam ? i18n('La famille {name}', {name: fam}) : ''}), title, name: `almanach-${y}`}; },
            after: (res, out) => { const D = res.D, AF = window.LCNDA_AUTREFOIS, srcs = [];
                if (D.clim) srcs.push(`🌡 ${Z.link(D.clim.url, D.clim.key === 'CET' ? 'Met Office HadCET' : 'Berkeley Earth')} <span class="h-l28d-src">(${esc(D.clim.licence || '')})</span>`);
                if (D.bread || D.wage) srcs.push(`🥖 ${esc(i18n('🪙 Convertisseur d’autrefois'))} ${AF?.SOURCE_URL ? Z.link(AF.SOURCE_URL, 'INSEE') : ''}`);
                D.fairs.forEach(f => srcs.push(`🐄 ${esc(f.n)} ${f.frwiki ? Z.link(`https://fr.wikipedia.org/wiki/${encodeURIComponent(String(f.frwiki).replace(/ /g, '_'))}`, 'Wikipédia') : ''} ${Z.link(`https://www.wikidata.org/wiki/${f.q}`, 'Wikidata')}`));
                D.months.filter(m => m.dicton).forEach(m => srcs.push(`🌦 ${esc(m.label)} : <span data-i18n-off>« ${esc(m.dicton.text)} »</span> ${Z.link(m.dicton.url, m.dicton.day)}`));
                out.insertAdjacentHTML('beforeend', `<div class="h-l28d-box" data-al-src><h3>${esc(i18n('Les sources de l’almanach'))}</h3><ul>${srcs.map(sx => `<li>${sx}</li>`).join('')}</ul><p class="h-l28d-src">${esc(i18n('Les travaux des mois sont des repères généraux de la campagne d’autrefois ; la lune est calculée (à un jour près).'))}</p></div>`); }}, 'almanach-annee');
        void c;
    }
    F.push({key: 'almanach-annee', group: 'decouvrir', icon: '📔', title: 'L’almanach de l’année', desc: 'Une année de la famille comme dans les almanachs d’autrefois : le temps, le prix du pain, les foires du pays, les lunes, les saisons, les travaux et un dicton par mois. Tout est sourcé.', render: renderAlmanac});
    ext.tresorRelated['almanach-annee'] = [[i18n('🧺 Le prix des choses'), () => ext.tresors.open('prix-des-choses')], [i18n('🌦️ Le temps qu’il faisait'), () => ext.tresors.open('meteo-jour')], [i18n('📰 La gazette de l’année'), () => ext.tresors.open('gazette')]];

    /* ═════════ 🂠 18. Le jeu de cartes de la famille ═════════ */
    const SUITS = [['♠', '#111'], ['♥', '#b3261e'], ['♣', '#111'], ['♦', '#b3261e']];
    const PIPS = {2: [[.5, .18], [.5, .82]], 3: [[.5, .18], [.5, .5], [.5, .82]], 4: [[.28, .18], [.72, .18], [.28, .82], [.72, .82]], 5: [[.28, .18], [.72, .18], [.5, .5], [.28, .82], [.72, .82]],
        6: [[.28, .18], [.72, .18], [.28, .5], [.72, .5], [.28, .82], [.72, .82]], 7: [[.28, .18], [.72, .18], [.5, .34], [.28, .5], [.72, .5], [.28, .82], [.72, .82]],
        8: [[.28, .18], [.72, .18], [.5, .34], [.28, .5], [.72, .5], [.5, .66], [.28, .82], [.72, .82]], 9: [[.28, .16], [.72, .16], [.28, .39], [.72, .39], [.5, .5], [.28, .61], [.72, .61], [.28, .84], [.72, .84]],
        10: [[.28, .16], [.72, .16], [.5, .28], [.28, .39], [.72, .39], [.28, .61], [.72, .61], [.5, .72], [.28, .84], [.72, .84]]};
    /** les quatre couleurs : une branche par grand-parent (♠ le père du père, ♥ sa mère, ♣ le père de la mère, ♦ sa mère) ; ses figures : l'as (le grand-parent), le roi, la dame, le valet */
    Z.deck = (T, tr, root) => { const used = new Set(), branches = [4, 5, 6, 7].map(s => { const id = Z.anc(tr, root, s), gp = id ? tr.byId.get(id) : null; return {gp: H().play(gp) ? gp : null, people: gp ? X26tree(T, tr, gp, 8).map(a => a.p).filter(H().play) : []}; });
        if (branches.filter(b => b.people.length).length < 2) { const all = tr.people.filter(H().play).sort((a, b) => (a.by || 9999) - (b.by || 9999)); branches.forEach(b => { b.people = []; b.gp = null; }); all.forEach((p, i) => branches[i % 4].people.push(p)); }
        return branches.map((b, k) => { const pool = b.people.filter(p => !used.has(p.id)).sort((a, c) => (a.by || 9999) - (c.by || 9999)), take = fn => { const p = pool.find(q => !used.has(q.id) && fn(q)) || pool.find(q => !used.has(q.id)); if (p) used.add(p.id); return p || null; };
            const ace = b.gp && !used.has(b.gp.id) ? (used.add(b.gp.id), b.gp) : take(() => true), king = take(p => p.gender === 'male'), queen = take(p => p.gender === 'female'), jack = take(p => p.gender === 'male');
            return {sym: SUITS[k][0], col: SUITS[k][1], ace, king, queen, jack, branch: b.gp ? i18n('La branche {name}', {name: String(b.gp.last || T.name(b.gp)).toUpperCase()}) : ''}; }); };
    const X26tree = (T, tr, root, gens) => (ext.L26?.tree ? ext.L26.tree(T, tr, root, gens) : [{p: root, gen: 0, sosa: 1}]);
    Z.cardsPages = (T, suits, {n = 52, faces = true, back = '#1f4e9a', title = ''} = {}) => {
        const x = H().x, r = H().r, W = 63, Hh = 88, ranks = n === 32 ? ['7', '8', '9', '10'] : ['2', '3', '4', '5', '6', '7', '8', '9', '10'], cards = [];
        const corner = (cx, cy, rk, s) => `<text x="${cx + 3.2}" y="${cy + 7}" font-size="6" font-weight="700" fill="${s.col}" text-anchor="middle">${x(rk)}</text><text x="${cx + 3.2}" y="${cy + 12.5}" font-size="5" fill="${s.col}" text-anchor="middle">${s.sym}</text>
            <g transform="rotate(180 ${r(cx + W / 2)} ${r(cy + Hh / 2)})"><text x="${cx + 3.2}" y="${cy + 7}" font-size="6" font-weight="700" fill="${s.col}" text-anchor="middle">${x(rk)}</text><text x="${cx + 3.2}" y="${cy + 12.5}" font-size="5" fill="${s.col}" text-anchor="middle">${s.sym}</text></g>`;
        const base = (cx, cy) => `<rect x="${cx}" y="${cy}" width="${W}" height="${Hh}" rx="3" fill="#fff" stroke="#111" stroke-width="0.4"/>`;
        const half = (cx, cy, p, label, s) => { const nm = p ? T.name(p) : '', face = p && faces ? H().face(T, p, r(cx + 19), cy + 4, 25, 25) : `<text x="${r(cx + W / 2)}" y="${cy + 24}" text-anchor="middle" font-size="18" fill="${s.col}">${s.sym}</text>`;
            return `${face}<text x="${r(cx + W / 2)}" y="${cy + 34}" text-anchor="middle" font-size="3.2" font-weight="700" fill="${s.col}">${x(label)}</text>${H().lines(r(cx + W / 2), cy + 38.6, H().wrap(nm, 26).slice(0, 1), 3, 1.2, 'text-anchor="middle"')}`; };
        suits.forEach(s => {
            cards.push((cx, cy) => `<g data-card="A">${base(cx, cy)}${corner(cx, cy, 'A', s)}<text x="${r(cx + W / 2)}" y="${cy + 42}" text-anchor="middle" font-size="26" fill="${s.col}">${s.sym}</text>${s.ace ? `${faces ? H().face(T, s.ace, r(cx + 24), cy + 50, 15, 15) : ''}${H().lines(r(cx + W / 2), cy + 71, H().wrap(T.name(s.ace), 26).slice(0, 1), 2.8, 1.2, 'text-anchor="middle" font-weight="700"')}` : ''}${s.branch ? `<text x="${r(cx + W / 2)}" y="${cy + 77}" text-anchor="middle" font-size="2.6" fill="#555">${x(s.branch)}</text>` : ''}</g>`);
            [['R', s.king, N('Roi')], ['D', s.queen, N('Dame')], ['V', s.jack, N('Valet')]].forEach(([rk, p, lab]) => cards.push((cx, cy) => `<g data-card="${rk}">${base(cx, cy)}<rect x="${cx + 7}" y="${cy + 3}" width="${W - 14}" height="${Hh - 6}" fill="${s.col}" fill-opacity="0.06" stroke="${s.col}" stroke-width="0.3"/>${corner(cx, cy, i18n(lab).charAt(0).toUpperCase(), s)}${half(cx, cy, p, i18n(lab), s)}<line x1="${cx + 7}" y1="${cy + Hh / 2}" x2="${cx + W - 7}" y2="${cy + Hh / 2}" stroke="${s.col}" stroke-width="0.3"/><g transform="rotate(180 ${r(cx + W / 2)} ${r(cy + Hh / 2)})">${half(cx, cy, p, i18n(lab), s)}</g></g>`));
            ranks.forEach(rk => cards.push((cx, cy) => `<g data-card="${rk}">${base(cx, cy)}${corner(cx, cy, rk, s)}${PIPS[rk].map(([px, py]) => `<text x="${r(cx + 9 + px * 45)}" y="${r(cy + 10 + py * 68 + 3)}" text-anchor="middle" font-size="9" fill="${s.col}"${py > 0.55 ? ` transform="rotate(180 ${r(cx + 9 + px * 45)} ${r(cy + 10 + py * 68)})"` : ''}>${s.sym}</text>`).join('')}</g>`)); });
        const backCard = (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="${W}" height="${Hh}" rx="3" fill="${back}" stroke="#111" stroke-width="0.4"/><rect x="${cx + 4}" y="${cy + 4}" width="${W - 8}" height="${Hh - 8}" rx="2" fill="none" stroke="#fff" stroke-width="0.5"/>
            ${[...Array(9)].map((_, i) => `<line x1="${cx + 4}" y1="${r(cy + 8 + i * 9)}" x2="${cx + W - 4}" y2="${r(cy + 12 + i * 9)}" stroke="#fff" stroke-opacity="0.25" stroke-width="0.4"/>`).join('')}${H().lines(r(cx + W / 2), cy + 44, H().wrap(title, 16).slice(0, 3), 5, 1.2, 'text-anchor="middle" font-weight="700" fill="#fff"')}</g>`;
        const per = 9, pages = [], backs = [], sheet = (list, mirror) => { const out = []; for (let i = 0; i < list.length; i += per) { const chunk = list.slice(i, i + per); out.push(H().a4(chunk.map((c, k) => { const col = k % 3, row = Math.floor(k / 3); return c(r(9 + (mirror ? 2 - col : col) * (W + 3)), r(9 + row * (Hh + 4.5))); }).join(''))); } return out; };
        pages.push(...sheet(cards, false)); backs.push(...sheet(cards.map(() => backCard), true));
        return {pages, backs, count: cards.length}; };
    async function renderCards(host, T) {
        css(); const tr = await T.tree(), root = T.start(tr), pool = tr.people.filter(H().play);
        if (!root || pool.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres disparus dans l’arbre.'), {icon: '🂠'}); return; }
        const suits = Z.deck(T, tr, root), fam = H().surname(T, tr);
        const c = Z.creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un vrai jeu de cartes à imprimer : une couleur par branche (♠ ♥ du côté du père, ♣ ♦ du côté de la mère), et les figures (roi, dame, valet, as) avec les portraits des ancêtres de la branche. Neuf cartes par page, puis les dos (au verso) et les règles.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le jeu'))}</span>${H().seg('n', [['32', i18n('32 cartes')], ['52', i18n('52 cartes')]], '52')}</div>
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Les portraits'))}</label>
                <label>${esc(i18n('Le titre du dos'))}<input name="title" maxlength="30" value="${esc(fam ? i18n('La famille {name}', {name: fam}) : i18n('Notre famille'))}"></label>${Z.colorSlot('back', i18n('Le dos'), '#1f4e9a')}`,
            draw: form => { const d = Z.cardsPages(T, suits, {n: Number(H().segVal(form, 'n')) || 52, faces: form.elements.faces.checked, back: Z.color(form, 'back', '#1f4e9a'), title: form.elements.title.value});
                const x = H().x, rules = H().a4(`<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Les figures et les règles'))}</text>${H().lines(20, 38, [
                    ...suits.map(s => `${s.sym} ${s.branch || i18n('Une couleur de la famille')} — ${[[i18n('As'), s.ace], [i18n('Roi'), s.king], [i18n('Dame'), s.queen], [i18n('Valet'), s.jack]].filter(z => z[1]).map(([l, p]) => `${l} : ${T.name(p)}`).join(' · ')}`),
                    '', i18n('La bataille : on retourne chacun une carte, la plus forte gagne ; à chaque figure gagnante, on dit qui était cet ancêtre.'),
                    i18n('Le jeu des branches : il faut réunir l’as, le roi, la dame et le valet d’une même branche.'),
                    i18n('Imprimer recto verso : les dos sont rangés à l’envers pour tomber pile derrière chaque carte.')].flatMap(l => H().wrap(l, 82).concat([''])), 4.2, 1.35)}`);
                return {pages: [...d.pages, ...d.backs, rules], printPages: [...d.pages.flatMap((p, i) => [p, d.backs[i]]), rules], title: i18n('Le jeu de cartes de la famille'), name: 'jeu-de-cartes-famille', count: d.count}; }}, 'cartes-famille');
        void c;
    }
    F.push({key: 'cartes-famille', group: 'jouer', icon: '🂠', title: 'Le jeu de cartes de la famille', desc: 'Un jeu de 32 ou 52 cartes à imprimer : une couleur par branche, et les rois, dames, valets et as avec les portraits des ancêtres de la branche.', render: renderCards});
    ext.tresorRelated['cartes-famille'] = [[i18n('🂡 Les métiers de la famille en cartes à jouer'), () => ext.tresors.open('metiers-cartes')], [i18n('🃏 Jeu des 7 familles'), () => ext.tresors.open('sept-familles')]];

    /* ═════════ 🔤 21. La carte « D'où vient ton prénom ? » ═════════ */
    /** la racine d'un prénom (Jeanne, Jeannette → jean ; Louise → louis ; Pierrette → pier) */
    Z.stem = s => { let t = Z.fold(s).replace(/[^a-z]/g, ''); for (let k = 0; k < 2 && t.length > 4; k++) t = t.replace(/(ette|otte|ienne|elle|ine|ie|in|on|ot|e)$/, '').replace(/(.)\1$/, '$1'); return t.replace(/(.)\1$/, '$1'); };
    /** qui portait déjà ce prénom : exact, dans un prénom composé, ou un prénom de la même famille */
    Z.carriers = (tr, name, how = 'compose') => { const f = Z.fold(name), st = Z.stem(name); if (!f) return [];
        return tr.people.filter(H().safe).filter(p => { const first = Z.fold(p.first); if (!first) return false; const parts = first.split(/[\s-]+/);
            if (how === 'exact') return first === f; if (how === 'compose') return parts.includes(f); return parts.some(x => x === f || Z.stem(x) === st); }).sort((a, b) => (a.by || 9999) - (b.by || 9999)); };
    async function renderFirstName(host, T) {
        css(); const tr = await T.tree(), safe = tr.people.filter(H().safe), st = T.start(tr);
        if (!safe.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec un prénom.'), {icon: '🔤'}); return; }
        const cnt = new Map(); safe.forEach(p => { const f = Z.first(p); if (f) cnt.set(f, (cnt.get(f) || 0) + 1); });
        const firsts = [...cnt].sort((a, b) => b[1] - a[1]).map(x => x[0]), def = st && H().safe(st) && Z.first(st) ? Z.first(st) : firsts[0] || '';
        const sosa = st ? Z.sosa(T, tr, st) : new Map();
        const c = Z.creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Un prénom, et les ancêtres qui le portaient déjà : le plus ancien, les générations où il revient, les lieux. Une jolie carte à offrir pour une naissance ou un anniversaire.'))}</p>`,
            controls: `<label>${esc(i18n('Le prénom'))}<input name="nm" maxlength="40" list="l28d-firsts" autocomplete="off" value="${esc(def)}" data-nosave></label><datalist id="l28d-firsts">${firsts.map(f => `<option value="${esc(f)}">`).join('')}</datalist>
                <label>${esc(i18n('Pour (facultatif, gardé nulle part)'))}<input name="for" maxlength="40" data-nosave></label>
                <div><span class="pk-lab">${esc(i18n('Compter aussi'))}</span>${H().seg('how', [['exact', i18n('Le prénom seul')], ['compose', i18n('Dans un prénom composé')], ['famille', i18n('Les prénoms de la même famille')]], 'compose')}</div>
                <div><span class="pk-lab">${esc(i18n('Le format'))}</span>${H().seg('fmt', [['a4', i18n('Affiche A4')], ['carte', i18n('Carte postale')]], 'a4')}</div>
                ${Z.colorSlot('ink', i18n('La couleur'), '#2d5d7b')}`,
            draw: form => { const nm = form.elements.nm.value.trim(), how = H().segVal(form, 'how') || 'compose', list = Z.carriers(tr, nm, how), ink = Z.color(form, 'ink', '#2d5d7b'), forWho = form.elements.for.value.trim(), x = H().x, r = H().r;
                if (!nm) return {pages: [], empty: T.empty(i18n('Écris un prénom.'), {icon: '🔤'})};
                const relOf = p => (sosa.has(p.id) && sosa.get(p.id) > 1 ? rel(sosa.get(p.id), p.gender === 'female') : i18n('de la famille'));
                const card = H().fold(H().segVal(form, 'fmt')) === 'carte', W = card ? 148 : 190, Hh = card ? 105 : 277, ox = (210 - W) / 2, oy = card ? 20 : 10, big = card ? 16 : 26;
                let s = `<rect x="${ox}" y="${oy}" width="${W}" height="${Hh}" fill="#fffdf6" stroke="${ink}" stroke-width="0.8"/><rect x="${ox + 3}" y="${oy + 3}" width="${W - 6}" height="${Hh - 6}" fill="none" stroke="${ink}" stroke-width="0.25"/>`;
                s += `<text x="105" y="${oy + (card ? 12 : 22)}" text-anchor="middle" font-size="${card ? 4.4 : 7}" font-style="italic" fill="#444">${x(i18n('D’où vient ton prénom ?'))}</text><text x="105" y="${oy + (card ? 12 : 22) + big + 2}" text-anchor="middle" font-size="${big}" font-weight="700" fill="${ink}">${x(nm)}</text>`;
                let y = oy + (card ? 12 : 22) + big + (card ? 9 : 14);
                if (forWho) { s += `<text x="105" y="${y}" text-anchor="middle" font-size="${card ? 3.6 : 5}" fill="#333">${x(i18n('pour {name}', {name: forWho}))}</text>`; y += card ? 6 : 9; }
                s += `<text x="105" y="${y}" text-anchor="middle" font-size="${card ? 3.6 : 5}" font-weight="700" fill="#222">${x(list.length ? i18n('Porté avant toi par {n} dans la famille', {n: T.pl(list.length, i18n('ancêtre'), i18n('ancêtres'))}) : i18n('Un prénom tout neuf dans la famille !'))}</text>`; y += card ? 7 : 12;
                const max = card ? 5 : 14, shown = list.slice(0, max), step = card ? 9 : 15, lx = ox + (card ? 20 : 30);
                if (shown.length > 1) s += `<line x1="${lx}" y1="${y - 2}" x2="${lx}" y2="${r(y + (shown.length - 1) * step)}" stroke="${ink}" stroke-width="0.6"/>`;
                shown.forEach((p, i) => { const yy = y + i * step; s += `<circle cx="${lx}" cy="${r(yy - 1.2)}" r="${card ? 1.6 : 2.2}" fill="${ink}"/><text x="${lx - 4}" y="${r(yy)}" text-anchor="end" font-size="${card ? 3 : 4}" font-weight="700" fill="${ink}">${x(p.by ? String(p.by) : '?')}</text>`;
                    s += `<text x="${lx + 5}" y="${r(yy)}" font-size="${card ? 3.4 : 4.6}" font-weight="700">${x(T.name(p))}</text><text x="${lx + 5}" y="${r(yy + (card ? 3.6 : 5.4))}" font-size="${card ? 2.6 : 3.6}" fill="#555">${x([relOf(p), T.life(p), p.bplace ? T.place(tr, p.bplace) : ''].filter(Boolean).join(' · '))}</text>`; });
                if (list.length > max) s += `<text x="${lx + 5}" y="${r(y + max * step)}" font-size="${card ? 2.8 : 3.8}" fill="#555">${x(i18n('… et {n} autres', {n: String(list.length - max)}))}</text>`;
                if (list.length) { const oldest = list.find(p => p.by), gens = new Set(list.map(p => sosa.has(p.id) ? Math.floor(Math.log2(sosa.get(p.id))) : null).filter(v => v != null));
                    const foot = [oldest ? i18n('Le plus ancien connu : {name}, né(e) en {y}.', {name: T.name(oldest), y: String(oldest.by)}) : '', gens.size > 1 ? i18n('Il revient sur {n} générations.', {n: String(gens.size)}) : ''].filter(Boolean).join(' ');
                    s += H().lines(105, oy + Hh - (card ? 9 : 16), H().wrap(foot, card ? 70 : 84).slice(0, 2), card ? 2.8 : 4, 1.3, 'text-anchor="middle" font-style="italic" fill="#333"'); }
                const html = `<div class="h-l28d-box" data-pn-list><h3>${esc(list.length ? i18n('{n} ancêtres portaient déjà « {name} »', {n: String(list.length), name: nm}) : i18n('Personne ne portait encore « {name} » dans la famille.', {name: nm}))}</h3>${list.length ? `<ul>${list.map(p => `<li><b>${esc(T.name(p))}</b> <span class="h-l26-muted">${esc([relOf(p), T.life(p), p.bplace ? T.place(tr, p.bplace) : ''].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : ''}</div>`;
                return {pages: [H().a4(s)], title: i18n('D’où vient ton prénom ?'), name: `prenom-${H().slug(nm)}`, list, html}; },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', res.html)}, 'prenom-origine');
        void c;
    }
    F.push({key: 'prenom-origine', group: 'creer', icon: '🔤', title: 'La carte « D’où vient ton prénom ? »', desc: 'Un prénom, et les ancêtres qui le portaient déjà : le plus ancien, les générations, les lieux. Une carte à offrir pour une naissance ou un anniversaire.', render: renderFirstName});
    ext.tresorRelated['prenom-origine'] = [[i18n('🔁 Les prénoms qui sautent une génération'), () => ext.tresors.open('prenoms-sauts')], [i18n('🌍 Ton prénom dans toutes les langues'), () => ext.tresors.open('prenom-langues')]];
})();
