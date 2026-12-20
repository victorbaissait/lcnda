/**
 * ✨ Trésors — lot 26 (1/3). Les aides communes du lot (ext.L26) sont ici, lues par heritage-tresors-lot26b.js et -lot26c.js ; celles
 * des lots 21 (ext.L21) et 24 (ext.L24 : les styles h-l24) sont reprises telles quelles. Tout vient de l'arbre léger (tresor_tree) ;
 * rien ne part sur Internet.
 * Ici : 🎭 Le théâtre de papier (le décor du village et les personnages à découper), ⚗️ Le tableau périodique de la famille,
 * ✨ La constellation familiale, 🏴‍☠️ La carte au trésor du village, 👣 La frise à marcher (1 pas = 10 ans), ✒️ Le cahier d'écriture
 * (ronde ou anglaise), 💬 Les cartes de conversation pour le repas entre générations.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ; les jeux sans les personnes « respect »
 * (H.play) ; les réglages de chaque trésor sont gardés sous « genealogie-tresors-lot26 » (réglages enregistrés) ; couleurs :
 * UI.colorField ; consultation : lecture seule (rien n'est envoyé).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes du lot 26 (ext.L26) ═════════ */
    const STYLE = `.h-l26-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:12px;margin:0 0 14px}
.h-l26-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l26-card h4{margin:0 0 6px}
.h-l26-card p{margin:4px 0}
.h-l26-muted{color:var(--muted,#555);font-size:13px}
.h-l26-chain{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}
.h-l26-chain>li{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:8px 12px;min-width:0;overflow-wrap:anywhere}
.h-l26-big{font-size:clamp(26px,7vw,44px);font-weight:800;font-family:Georgia,serif;line-height:1.1}
.h-l26-row{display:flex;flex-wrap:wrap;gap:8px;align-items:end;min-width:0;margin:0 0 12px}
.h-l26-row>label{display:grid;gap:5px;min-width:0;max-width:100%}
.h-l26-row select,.h-l26-row input:not([type=checkbox]),.h-l26-row textarea{max-width:100%;min-width:0}
.h-l26-ta{width:100%;min-height:9em;font:inherit;font-size:16px;line-height:1.6;box-sizing:border-box}
.h-l26-svg{border:2px solid var(--ink,#111);background:#fff;min-width:0;margin:0 0 14px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l26-svg svg{display:block;width:100%;height:auto;max-height:75vh}
.h-l26-bad{background:#ffd7d2;color:#111;text-decoration:line-through;padding:0 2px}
.h-l26-fix{background:#d6f5d6;color:#111;padding:0 2px}
.h-l26-room{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:18px;padding:16px;border:2px solid var(--ink,#111);background:linear-gradient(#efe6d6 0 70%,#a77b50 70% 100%);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);margin:0 0 14px}
.h-l26-frame{background:#fff;border:6px solid #6b4a2b;box-shadow:3px 3px 0 #111;min-width:0}
.h-l26-frame img{display:block;width:100%;height:150px;object-fit:cover;background:#f4efe3}
.h-l26-frame .h-l26-ico{display:grid;place-items:center;height:150px;font-size:46px;background:#f4efe3}
.h-l26-cartel{background:#fffdf6;color:#111;border:1px solid #111;margin:8px;padding:6px 8px;font-size:12px;font-family:Georgia,serif;overflow-wrap:anywhere}
.h-l26-cartel b{display:block;font-size:13px}
:root[data-theme="dark"] .h-l26-bad{background:#7a2a22;color:#fff}:root[data-theme="dark"] .h-l26-fix{background:#1e5b2a;color:#fff}`;
    const css = () => { H().injectCss(); ext.L24?.css?.(); if (document.getElementById('h-l26-css')) return; const st = document.createElement('style'); st.id = 'h-l26-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L26 = {css, N, esc, i18n};
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    X.ro = () => H().ro();
    /** les réglages de chaque trésor du lot : un seul réglage gardé (« genealogie-tresors-lot26 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot26';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    X.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l26-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    X.color = (form, name, def = '#1f4e9a') => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement (jamais les champs data-nosave) */
    X.setup = (form, key) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button'].includes(el.type);
        form.querySelectorAll('[data-l26-color]').forEach(sl => { const n = sl.dataset.l26Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l26); form._l26 = setTimeout(save, 400); });
        return saved;
    };
    X.first = p => String(p?.first || '').split(/[\s-]/)[0] || '';
    X.csv = rows => new Blob(['﻿' + rows.map(r => r.map(c => `"${String(window.LCNDA_APP?.csvSafe ? window.LCNDA_APP.csvSafe(c ?? '') : (/^[=+\-@\t\r]/.test(String(c ?? '')) ? "'" + (c ?? '') : (c ?? ''))).replace(/"/g, '""')}"`).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
    /** les boutons d'une page de création (comme H.creation), avec des exports en plus */
    X.acts = (host, T, c, extra = []) => {
        const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? H().inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await H().inline(c.last.pages[0]), 2400) : null)}, ...extra],
            media: X.ro() ? null : true});
    };
    /** les ancêtres d'une personne, elle comprise : [{p, gen, sosa}] (une personne vue deux fois : au plus petit numéro) */
    X.tree = (T, tr, root, gens) => { const out = [], seen = new Set(), walk = (p, g, s) => { if (!p || g > gens) return; if (!seen.has(p.id)) { seen.add(p.id); out.push({p, gen: g, sosa: s}); } walk(tr.byId.get(p.father), g + 1, 2 * s); walk(tr.byId.get(p.mother), g + 1, 2 * s + 1); }; walk(root, 0, 1); return out; };
    /** la page « à côté » d'un trésor (sous le corps de la page, gardée quand le trésor se redessine) */
    X.more = (host, key) => { let m = host.parentElement?.querySelector(`:scope > [data-l26-more="${key}"]`); if (!m) { m = document.createElement('div'); m.className = 'h-l24-more h-l24 h-l26'; m.dataset.l26More = key; host.after(m); } return m; };
    /** améliorer un trésor qui existait déjà : ce qu'on ajoute est posé après son dessin (une seule fois, même si le fichier est relu) */
    X.decorate = (key, fn) => { const f = F.find(x => x.key === key); if (!f || f.__l26) return !!f; const base = f.render; f.__l26 = true;
        f.render = async (host, T) => { await base(host, T); try { css(); await fn(host, T); } catch (err) { console.error(err); } }; return true; };
    /** les lieux avec latitude et longitude */
    X.ll = (tr, id) => { const p = id ? tr.places[id] : null; return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? {id: Number(id), lat: p.lat, lng: p.lng, name: p.name} : null; };
    /** la distance à vol d'oiseau (km) */
    X.km = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r, s = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(s))); };
    /** la direction de a vers b (degrés, 0 = nord, 90 = est) */
    X.bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r); return (Math.atan2(y, x) / r + 360) % 360; };
    X.DIRS = [N('au nord'), N('au nord-est'), N('à l’est'), N('au sud-est'), N('au sud'), N('au sud-ouest'), N('à l’ouest'), N('au nord-ouest')];
    X.dir = deg => i18n(X.DIRS[Math.round(deg / 45) % 8]);
    /** une projection simple des lieux dans un cadre (mm) : → {x(lng), y(lat)} */
    X.proj = (pts, x0, y0, w, h) => {
        let [a, b, c, d] = [Math.min(...pts.map(p => p.lat)), Math.max(...pts.map(p => p.lat)), Math.min(...pts.map(p => p.lng)), Math.max(...pts.map(p => p.lng))];
        const pa = Math.max(0.05, (b - a) * 0.12), po = Math.max(0.07, (d - c) * 0.12); a -= pa; b += pa; c -= po; d += po;
        const k = Math.cos(((a + b) / 2) * Math.PI / 180), s = Math.min(w / ((d - c) * k), h / (b - a)), ox = x0 + (w - (d - c) * k * s) / 2, oy = y0 + (h - (b - a) * s) / 2;
        return {x: lng => ox + (lng - c) * k * s, y: lat => oy + (b - lat) * s};
    };
    /** les lieux de la famille (personnes qu'on peut montrer) : [{...ll, who: [p], first: année}] */
    X.places = (T, tr, fn = H().safe) => { const m = new Map();
        const add = (id, p, y) => { const ll = X.ll(tr, id); if (!ll) return; if (!m.has(ll.id)) m.set(ll.id, {...ll, who: [], first: y || 9999}); const o = m.get(ll.id); if (p && !o.who.includes(p)) o.who.push(p); if (y && y < o.first) o.first = y; };
        tr.people.filter(fn).forEach(p => { add(p.bplace, p, p.by); add(p.dplace, p, p.dy); });
        tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (f.mplace && [a, b].filter(Boolean).every(fn) && (a || b)) add(f.mplace, null, f.my); });
        return [...m.values()]; };
    X.surname = (T, tr) => (H().surname?.(T, tr) || (H().startSafe(T, tr)?.last || '')).toUpperCase();
    X.ini = p => `${(p.first || '?')[0].toUpperCase()}${(p.last || '')[0] ? (p.last || '')[0].toLowerCase() : ''}`;

    /* ═════════ 🎭 26. Le théâtre de papier ═════════ */
    const ERA_COL = y => (!y ? ['#6d6875', '#b5838d'] : y < 1800 ? ['#7f5539', '#a68a64'] : y < 1870 ? ['#344e41', '#588157'] : y < 1920 ? ['#1d3557', '#457b9d'] : ['#5f0f40', '#9a031e']);
    /** un personnage à découper (mm) : la tête, le corps, le socle à plier */
    X.figure = (T, tr, p, x, y, ink) => { const r = H().r, xx = H().x, [c1, c2] = ERA_COL(p.by), fem = p.gender === 'female', cx = x + 20;
        let s = `<rect x="${x}" y="${y}" width="40" height="88" fill="none" stroke="#999" stroke-width="0.25" stroke-dasharray="1.5 1"/>`;
        s += `<circle cx="${cx}" cy="${y + 13}" r="6.5" fill="#f1d3b3" stroke="#111" stroke-width="0.4"/>`;
        s += fem ? `<path d="M${cx - 8},${y + 7} q8,-7 16,0 l-1,3 q-7,-4 -14,0z" fill="${c2}" stroke="#111" stroke-width="0.3"/><path d="M${cx - 6},${y + 21} L${cx + 6},${y + 21} L${cx + 13},${y + 58} L${cx - 13},${y + 58}z" fill="${c1}" stroke="#111" stroke-width="0.4"/><rect x="${cx - 9}" y="${y + 40}" width="18" height="3" fill="${c2}"/>`
            : `<rect x="${cx - 8}" y="${y + 4}" width="16" height="3.5" fill="#222"/><rect x="${cx - 5.5}" y="${y - 0.5}" width="11" height="5" fill="#222"/><path d="M${cx - 7},${y + 21} L${cx + 7},${y + 21} L${cx + 9},${y + 46} L${cx - 9},${y + 46}z" fill="${c1}" stroke="#111" stroke-width="0.4"/><rect x="${cx - 7}" y="${y + 46}" width="5.5" height="12" fill="${c2}" stroke="#111" stroke-width="0.3"/><rect x="${cx + 1.5}" y="${y + 46}" width="5.5" height="12" fill="${c2}" stroke="#111" stroke-width="0.3"/>`;
        s += `<line x1="${cx - 6}" y1="${y + 24}" x2="${cx - 11}" y2="${y + 40}" stroke="${c1}" stroke-width="2.6" stroke-linecap="round"/><line x1="${cx + 6}" y1="${y + 24}" x2="${cx + 11}" y2="${y + 40}" stroke="${c1}" stroke-width="2.6" stroke-linecap="round"/>`;
        s += `<text x="${cx}" y="${y + 64}" text-anchor="middle" font-size="3.6" font-weight="700" fill="${ink}">${xx(H().wrap(T.name(p), 20)[0])}</text><text x="${cx}" y="${y + 68.5}" text-anchor="middle" font-size="2.8">${xx(T.life(p))}</text>`;
        if (p.occ) s += `<text x="${cx}" y="${y + 72.5}" text-anchor="middle" font-size="2.5" fill="#555">${xx(H().wrap(p.occ, 26)[0])}</text>`;
        s += `<line x1="${x}" y1="${y + 76}" x2="${x + 40}" y2="${y + 76}" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/><rect x="${x}" y="${y + 76}" width="40" height="12" fill="#f4efe3"/><text x="${cx}" y="${r(y + 83.5)}" text-anchor="middle" font-size="2.6" fill="#777">${xx(i18n('plie ici : le socle'))}</text>`;
        return s; };
    /** le décor : les collines, les maisons du village, le lavoir, le puits, les arbres (paysage, mm) */
    X.village = (name, sky, ink, seed) => { const rnd = T0rng(seed), r = H().r; let s = `<rect x="10" y="14" width="277" height="150" fill="${sky}"/><circle cx="245" cy="40" r="11" fill="#ffd166"/>`;
        s += `<path d="M10,110 Q70,78 140,100 T287,92 L287,164 L10,164z" fill="#8ab17d"/><path d="M10,128 Q90,108 170,124 T287,118 L287,164 L10,164z" fill="#6a994e"/><path d="M118,164 Q140,140 150,124 L156,124 Q150,142 166,164z" fill="#d4b483"/>`;
        for (let i = 0; i < 9; i++) { const hx = 22 + i * 30 + rnd() * 6, hy = 104 + (i % 3) * 7 + rnd() * 4, w = 18 + rnd() * 8, hh = 13 + rnd() * 6, roof = ['#b23a48', '#8c5a3c', '#5c677d'][i % 3];
            if (hx > 112 && hx < 168) continue;
            s += `<rect x="${r(hx)}" y="${r(hy)}" width="${r(w)}" height="${r(hh)}" fill="#f2e8cf" stroke="#111" stroke-width="0.4"/><path d="M${r(hx - 2)},${r(hy)} L${r(hx + w / 2)},${r(hy - 9)} L${r(hx + w + 2)},${r(hy)}z" fill="${roof}" stroke="#111" stroke-width="0.4"/><rect x="${r(hx + w / 2 - 2)}" y="${r(hy + hh - 7)}" width="4" height="7" fill="#7f5539"/><rect x="${r(hx + 2.5)}" y="${r(hy + 3)}" width="4" height="4" fill="#a9d6e5" stroke="#111" stroke-width="0.2"/>`; }
        s += `<rect x="128" y="142" width="22" height="7" fill="#9bb7c9" stroke="#111" stroke-width="0.4"/><path d="M124,142 L154,142 L150,134 L128,134z" fill="#8c5a3c" stroke="#111" stroke-width="0.4"/><text x="139" y="156" text-anchor="middle" font-size="3.2" fill="${ink}">${H().x(i18n('le lavoir'))}</text>`;
        s += `<rect x="60" y="140" width="10" height="9" fill="#bfb8a8" stroke="#111" stroke-width="0.4"/><path d="M58,134 L72,134" stroke="#111" stroke-width="0.8"/><line x1="59" y1="134" x2="59" y2="141" stroke="#111" stroke-width="0.6"/><line x1="71" y1="134" x2="71" y2="141" stroke="#111" stroke-width="0.6"/><text x="65" y="156" text-anchor="middle" font-size="3.2" fill="${ink}">${H().x(i18n('le puits'))}</text>`;
        [[30, 136], [92, 138], [205, 140], [262, 134]].forEach(([tx, ty]) => { s += `<rect x="${tx - 1.2}" y="${ty}" width="2.4" height="10" fill="#7f5539"/><circle cx="${tx}" cy="${ty - 4}" r="7" fill="#386641" stroke="#111" stroke-width="0.3"/>`; });
        s += `<rect x="10" y="14" width="277" height="150" fill="none" stroke="#111" stroke-width="0.8"/><rect x="98" y="20" width="100" height="12" fill="#fffdf6" stroke="#111" stroke-width="0.4"/><text x="148" y="28.5" text-anchor="middle" font-size="6" font-weight="700" fill="${ink}">${H().x(name)}</text>`;
        s += `<line x1="10" y1="164" x2="287" y2="164" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/><rect x="10" y="164" width="277" height="22" fill="#f4efe3" stroke="#bbb" stroke-width="0.3"/><text x="148" y="177" text-anchor="middle" font-size="3.4" fill="#777">${H().x(i18n('plie ici : la languette pour faire tenir le décor debout'))}</text>`;
        return s; };
    const T0rng = seed => { let s = (Number(seed) || 7) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; };
    async function renderTheatre(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🎭'}); return; }
        const places = X.places(T, tr).concat(tr.people.filter(H().safe).map(p => p.bplace).filter(id => id && !X.ll(tr, id)).map(id => ({id: Number(id), name: T.place(tr, id)}))), uniq = [...new Map(places.map(p => [p.id, p])).values()];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un petit théâtre à imprimer : le décor du village, la scène avec son rideau, et les ancêtres en personnages à découper. Colle les feuilles sur du carton, plie les socles, et raconte leur histoire.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <label>${esc(i18n('Le village'))}<select name="place"><option value="">${esc(i18n('Son village de naissance'))}</option>${uniq.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Personnages'))}<input type="number" name="n" min="2" max="24" value="8" style="width:5em"></label>
                ${X.colorSlot('curtain', i18n('Le rideau'), '#9b2226')}${X.colorSlot('sky', i18n('Le ciel'), '#cdeaf7')}${X.colorSlot('ink', i18n('Les noms'), '#3d2c1e')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, n = Math.max(2, Math.min(24, Number(form.elements.n.value) || 8)), ink = X.color(form, 'ink', '#3d2c1e'), cur = X.color(form, 'curtain', '#9b2226');
                const pl = T.place(tr, Number(form.elements.place.value) || root.bplace) || i18n('Le village'), cast = X.tree(T, tr, root, 8).filter(a => H().safe(a.p)).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).slice(0, n).map(a => a.p);
                const pages = [H().a4(X.village(pl, X.color(form, 'sky', '#cdeaf7'), ink, root.id), true)], x = H().x;
                let sc = `<rect x="30" y="20" width="237" height="170" fill="#3d2c1e"/><rect x="50" y="40" width="197" height="128" fill="#fff" stroke="#111" stroke-width="0.5" stroke-dasharray="2 1.2"/><text x="148.5" y="106" text-anchor="middle" font-size="4" fill="#999">${x(i18n('à découper : ici se glisse le décor'))}</text>`;
                sc += `<path d="M50,40 Q72,90 58,168 L50,168z" fill="${cur}" stroke="#111" stroke-width="0.4"/><path d="M247,40 Q225,90 239,168 L247,168z" fill="${cur}" stroke="#111" stroke-width="0.4"/><path d="M50,40 L247,40 L247,52 Q148.5,64 50,52z" fill="${cur}" stroke="#111" stroke-width="0.4"/>`;
                sc += `<rect x="90" y="24" width="117" height="11" fill="#e9c46a" stroke="#111" stroke-width="0.4"/><text x="148.5" y="32" text-anchor="middle" font-size="5.5" font-weight="700">${x(i18n('Le théâtre de la famille {name}', {name: (root.last || '').toUpperCase()}))}</text>`;
                pages.push(H().a4(sc, true));
                for (let i = 0; i < cast.length; i += 12) { let s = `<text x="148.5" y="12" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('Les personnages à découper'))}</text>`;
                    cast.slice(i, i + 12).forEach((p, k) => { s += X.figure(T, tr, p, 14 + (k % 6) * 46, 18 + Math.floor(k / 6) * 94, ink); }); pages.push(H().a4(s, true)); }
                return {pages, land: true, title: i18n('Le théâtre de papier'), name: 'theatre-de-papier', cast};
            }});
        X.setup(c.form, 'theatre-papier'); X.acts(host, T, c);
    }
    F.push({key: 'theatre-papier', group: 'creer', icon: '🎭', title: 'Le théâtre de papier', desc: 'Le décor du village, la scène avec son rideau et les ancêtres en personnages à découper : de quoi jouer leur histoire sur la table.', render: renderTheatre});
    ext.tresorRelated['theatre-papier'] = [[i18n('🎭 La saynète d’après un vrai acte'), () => ext.tresors.open('saynete')]];

    /* ═════════ ⚗️ 27. Le tableau périodique de la famille ═════════ */
    /** les cases comme le vrai tableau : 2 cases en haut, puis 8, 8, et des lignes de 18 → [[ligne, colonne]] */
    X.cells = n => { const out = [], rows = [[1, 18], [1, 2, 13, 14, 15, 16, 17, 18], [1, 2, 13, 14, 15, 16, 17, 18]]; let row = 0;
        while (out.length < n) { const cols = rows[row] || Array.from({length: 18}, (_, i) => i + 1); cols.forEach(c => { if (out.length < n) out.push([row, c]); }); row++; } return out; };
    const GEN_COL = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#b388eb', '#83c5be', '#e5989b', '#c9ada7'];
    async function renderPeriodic(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '⚗️'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un ancêtre par case, comme le tableau des éléments : le symbole, ce sont ses initiales ; le numéro, son numéro Sosa ; en haut à droite, l’âge qu’il a atteint ; la couleur, sa génération.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']], '6')}</div>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Le tableau périodique de la famille'))}"></label>`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Number(H().segVal(form, 'gens')) || 6, r = H().r, x = H().x;
                const list = X.tree(T, tr, root, gens - 1).filter(a => H().safe(a.p)).sort((a, b) => a.sosa - b.sosa).slice(0, 90), cells = X.cells(list.length), W = 15, Hh = 17.5, ox = (297 - 18 * W) / 2, oy = 26;
                let s = `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="800">${x(form.elements.title.value.trim())}</text>`;
                list.forEach(({p, gen, sosa}, i) => { const [row, col] = cells[i], cx = ox + (col - 1) * W, cy = oy + row * Hh, age = p.by && p.dy ? p.dy - p.by : null;
                    s += `<rect x="${r(cx)}" y="${r(cy)}" width="${W - 0.6}" height="${Hh - 0.6}" fill="${GEN_COL[gen % GEN_COL.length]}" stroke="#111" stroke-width="0.35"/><text x="${r(cx + 1)}" y="${r(cy + 3.2)}" font-size="2.6" font-weight="700">${sosa}</text>`;
                    if (age != null) s += `<text x="${r(cx + W - 1.6)}" y="${r(cy + 3.2)}" text-anchor="end" font-size="2.4">${age}</text>`;
                    s += `<text x="${r(cx + W / 2 - 0.3)}" y="${r(cy + 10)}" text-anchor="middle" font-size="6.2" font-weight="800">${x(X.ini(p))}</text><text x="${r(cx + W / 2 - 0.3)}" y="${r(cy + 13.4)}" text-anchor="middle" font-size="1.9">${x(H().wrap(T.name(p), 14)[0])}</text><text x="${r(cx + W / 2 - 0.3)}" y="${r(cy + 15.9)}" text-anchor="middle" font-size="1.8" fill="#333">${x(T.life(p))}</text>`; });
                const ly = 196; for (let g = 0; g < gens; g++) s += `<rect x="${20 + g * 36}" y="${ly - 3.5}" width="5" height="4" fill="${GEN_COL[g % GEN_COL.length]}" stroke="#111" stroke-width="0.3"/><text x="${27 + g * 36}" y="${ly}" font-size="3">${x(g ? i18n('Génération {n}', {n: String(g + 1)}) : i18n('Au départ'))}</text>`;
                s += `<text x="277" y="${ly + 7}" text-anchor="end" font-size="2.8" fill="#555">${x(i18n('En haut à gauche : le numéro Sosa · en haut à droite : l’âge atteint · au milieu : les initiales'))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: form.elements.title.value.trim() || i18n('Le tableau périodique de la famille'), name: 'tableau-periodique', list};
            }});
        X.setup(c.form, 'tableau-periodique');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'tableau-periodique.csv', make: () => X.csv([[i18n('Numéro Sosa'), i18n('Symbole'), i18n('Nom'), i18n('Dates')], ...(c.last?.list || []).map(a => [a.sosa, X.ini(a.p), T.name(a.p), T.life(a.p)])])}]);
    }
    F.push({key: 'tableau-periodique', group: 'creer', icon: '⚗️', title: 'Le tableau périodique de la famille', desc: 'Les ancêtres rangés comme les éléments de la chimie : les initiales pour symbole, le numéro Sosa, l’âge atteint, une couleur par génération.', render: renderPeriodic});

    /* ═════════ ✨ 28. La constellation familiale ═════════ */
    async function renderSky(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '✨'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Chaque ancêtre est une étoile, reliée à ses parents par un trait : plus la vie a été longue, plus l’étoile brille. Au centre, la personne de départ ; vers le bord, les générations les plus anciennes.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['4', '4'], ['5', '5'], ['6', '6'], ['8', '8']], '6')}</div>
                <div><span class="pk-lab">${esc(i18n('Les noms'))}</span>${H().seg('lab', [['first', i18n('Les prénoms')], ['ini', i18n('Les initiales')], ['none', i18n('Aucun')]], 'first')}</div>
                ${X.colorSlot('star', i18n('Les étoiles'), '#ffe8a3')}${X.colorSlot('night', i18n('La nuit'), '#0b1d3a')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Number(H().segVal(form, 'gens')) || 6, lab = H().segVal(form, 'lab') || 'first', star = X.color(form, 'star', '#ffe8a3'), night = X.color(form, 'night', '#0b1d3a');
                const r = H().r, x = H().x, rnd = T0rng(root.id * 31 + gens), cx = 148.5, cy = 112, all = X.tree(T, tr, root, gens - 1), pos = new Map();
                all.forEach(({p, gen, sosa}) => { const lo = 2 ** gen, a = gen ? Math.PI * (0.08 + 0.84 * ((sosa - lo + 0.5) / lo)) + (rnd() - 0.5) * 0.12 / gen : Math.PI / 2, rad = gen * (88 / Math.max(1, gens - 1)) + (gen ? (rnd() - 0.5) * 4 : 0);
                    pos.set(sosa, {p, x: cx - Math.cos(a) * rad * 1.45, y: cy + 8 - Math.sin(a) * rad, gen}); });
                let s = `<rect width="297" height="210" fill="${night}"/>`;
                for (let i = 0; i < 220; i++) s += `<circle cx="${r(rnd() * 297)}" cy="${r(rnd() * 210)}" r="${r(0.15 + rnd() * 0.35)}" fill="#fff" opacity="${r(0.3 + rnd() * 0.5)}"/>`;
                pos.forEach((o, sosa) => { const kid = pos.get(Math.floor(sosa / 2)); if (sosa > 1 && kid && H().safe(o.p) && H().safe(kid.p)) s += `<line x1="${r(kid.x)}" y1="${r(kid.y)}" x2="${r(o.x)}" y2="${r(o.y)}" stroke="${star}" stroke-width="0.25" opacity="0.6"/>`; });
                let n = 0; pos.forEach(o => { if (!H().safe(o.p)) return; n++; const life = o.p.by && o.p.dy ? o.p.dy - o.p.by : 40, rad = 0.6 + Math.min(90, life) / 90 * 1.9;
                    s += `<circle cx="${r(o.x)}" cy="${r(o.y)}" r="${r(rad * 2.2)}" fill="${star}" opacity="0.18"/><circle cx="${r(o.x)}" cy="${r(o.y)}" r="${r(rad)}" fill="${star}"/>`;
                    if (lab !== 'none') s += `<text x="${r(o.x)}" y="${r(o.y + rad + 3.2)}" text-anchor="middle" font-size="${o.gen > 4 ? 2 : 2.8}" fill="#dfe7ff" font-family="system-ui,sans-serif">${x(lab === 'ini' ? X.ini(o.p) : X.first(o.p))}</text>`; });
                s += `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="${star}">${x(i18n('La constellation {name}', {name: (root.last || '').toUpperCase()}))}</text><text x="148.5" y="203" text-anchor="middle" font-size="3.2" fill="#c8d3f0">${x(i18n('{n} étoiles, une par ancêtre disparu', {n: String(n)}))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: i18n('La constellation familiale'), name: 'constellation-familiale'};
            }});
        X.setup(c.form, 'constellation'); X.acts(host, T, c);
    }
    F.push({key: 'constellation', group: 'decouvrir', icon: '✨', title: 'La constellation familiale', desc: 'Un ciel de nuit où chaque ancêtre est une étoile reliée à ses parents : les longues vies brillent plus fort. À imprimer ou en image.', render: renderSky});
    ext.tresorRelated.constellation = [[i18n('🌌 Le ciel de naissance'), () => ext.tresors.open('ciel')]];

    /* ═════════ 🏴‍☠️ 29. La carte au trésor du village ═════════ */
    async function renderTreasureMap(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), all = X.places(T, tr);
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun lieu de la famille n’a encore de latitude et de longitude.'), {icon: '🏴‍☠️', hint: i18n('Ouvre un lieu dans Listes › Lieux et place-le sur la carte.')}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une vieille carte sur parchemin : les lieux de la famille, reliés dans l’ordre où elle y est arrivée, et une croix sur le plus ancien. À imprimer, froisser et cacher pour une chasse au trésor.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('La carte au trésor des {name}', {name: X.surname(T, tr) || 'MAZAUD'}))}"></label>
                <label>${esc(i18n('Nombre de lieux'))}<input type="number" name="n" min="2" max="30" value="12" style="width:5em"></label>
                <label class="checkbox-line"><input type="checkbox" name="path" checked> ${esc(i18n('Le chemin en pointillés'))}</label>
                ${X.colorSlot('ink', i18n('L’encre'), '#5a3a1a')}${X.colorSlot('mark', i18n('La croix'), '#b3261e')}`,
            draw: form => {
                const n = Math.max(2, Math.min(30, Number(form.elements.n.value) || 12)), ink = X.color(form, 'ink', '#5a3a1a'), mark = X.color(form, 'mark', '#b3261e'), r = H().r, x = H().x;
                const pts = all.slice().sort((a, b) => b.who.length - a.who.length).slice(0, n).sort((a, b) => a.first - b.first), P = X.proj(pts, 40, 36, 217, 140), oldest = pts[0];
                let s = `<defs><radialGradient id="l26pg" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#f3e2b8"/><stop offset="100%" stop-color="#c99b5a"/></radialGradient></defs><path d="M14,18 q40,-8 80,0 t90,-2 t100,4 l-2,40 q6,50 -2,90 t4,44 q-50,8 -100,0 t-90,2 t-80,-3 q-6,-45 2,-90 t-4,-85z" fill="url(#l26pg)" stroke="${ink}" stroke-width="0.6"/>`;
                s += `<text x="148.5" y="29" text-anchor="middle" font-size="9" font-style="italic" font-weight="700" fill="${ink}">${x(form.elements.title.value.trim())}</text>`;
                if (form.elements.path.checked) s += `<polyline points="${pts.map(p => `${r(P.x(p.lng))},${r(P.y(p.lat))}`).join(' ')}" fill="none" stroke="${ink}" stroke-width="0.6" stroke-dasharray="2 1.6"/>`;
                pts.forEach((p, i) => { const px = P.x(p.lng), py = P.y(p.lat);
                    s += `<path d="M${r(px - 3)},${r(py)} l3,-3.5 l3,3.5 v3 h-6z" fill="#e9d8a6" stroke="${ink}" stroke-width="0.35"/><path d="M${r(px + 1.5)},${r(py - 1)} l2,-2.2 l2,2.2 v2.4 h-4z" fill="#e9d8a6" stroke="${ink}" stroke-width="0.3"/>`;
                    s += `<text x="${r(px)}" y="${r(py + 7)}" text-anchor="middle" font-size="3.6" font-style="italic" fill="${ink}">${x(p.name)}</text><text x="${r(px)}" y="${r(py + 10.5)}" text-anchor="middle" font-size="2.4" fill="${ink}">${x(p.first < 9999 ? `${i + 1}. ${p.first}` : `${i + 1}.`)}</text>`; });
                if (oldest) { const ox = P.x(oldest.lng), oy = P.y(oldest.lat); s += `<path d="M${r(ox - 4)},${r(oy - 9)} l8,8 M${r(ox + 4)},${r(oy - 9)} l-8,8" stroke="${mark}" stroke-width="1.4" stroke-linecap="round"/>`; }
                s += `<g transform="translate(262 168)"><circle r="13" fill="none" stroke="${ink}" stroke-width="0.4"/><path d="M0,-12 L2.5,0 L0,12 L-2.5,0z" fill="${ink}"/><path d="M-12,0 L0,2.5 L12,0 L0,-2.5z" fill="${ink}" opacity="0.6"/><text y="-14.5" text-anchor="middle" font-size="4" font-weight="700" fill="${ink}">N</text></g>`;
                s += `<path d="M36,182 q10,-6 20,0 t20,0" fill="none" stroke="${ink}" stroke-width="0.4"/><text x="30" y="194" font-size="3.2" fill="${ink}">${x(oldest ? i18n('✕ marque {place}, le plus ancien lieu de la famille ({year}).', {place: oldest.name, year: oldest.first < 9999 ? String(oldest.first) : '?'}) : '')}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: form.elements.title.value.trim() || i18n('La carte au trésor'), name: 'carte-au-tresor', pts};
            },
            after: (res, out) => out.insertAdjacentHTML('beforeend', `<ol class="h-l21-list" data-tm-list>${res.pts.map(p => `<li><b>${esc(p.name)}</b>${p.first < 9999 ? ` · ${p.first}` : ''}${p.who.length ? ` — ${esc(p.who.slice(0, 4).map(q => T.name(q)).join(', '))}${p.who.length > 4 ? '…' : ''}` : ''}</li>`).join('')}</ol>`)});
        X.setup(c.form, 'carte-tresor'); X.acts(host, T, c);
    }
    F.push({key: 'carte-tresor', group: 'lieux', icon: '🏴‍☠️', title: 'La carte au trésor du village', desc: 'Une carte ancienne sur parchemin avec les lieux de la famille, le chemin parcouru, une rose des vents et une croix sur le lieu le plus ancien.', render: renderTreasureMap});
    ext.tresorRelated['carte-tresor'] = [[i18n('🗝️ La chasse au trésor'), () => ext.tresors.open('chasse')]];

    /* ═════════ 👣 49. La frise à marcher ═════════ */
    async function renderWalkLine(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), safe = tr.people.filter(H().safe), years = safe.flatMap(p => [p.by, p.dy]).filter(Boolean);
        if (!years.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec une date.'), {icon: '👣'}); return; }
        const y0 = Math.floor(Math.min(...years) / 10) * 10, now = new Date().getFullYear();
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une frise à poser au sol : une feuille par décennie, un pas entre deux feuilles. On marche dans le temps, de l’ancêtre le plus ancien jusqu’à aujourd’hui, en lisant qui est né, s’est marié ou est mort à chaque pas.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Un pas ='))}</span>${H().seg('step', [['10', i18n('10 ans')], ['25', i18n('25 ans')]], '10')}</div>
                <label>${esc(i18n('À partir de l’an'))}<input type="number" name="from" min="1000" max="${now}" value="${y0}" style="width:6em"></label>
                ${X.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => {
                const step = Number(H().segVal(form, 'step')) || 10, from = Math.floor(Math.max(1000, Math.min(now, Number(form.elements.from.value) || y0)) / step) * step, ink = X.color(form, 'ink', '#1f4e9a'), x = H().x, pages = [];
                const facts = []; safe.forEach(p => { if (p.by) facts.push([p.by, T.g(p, '{name} est né', '{name} est née', {name: T.name(p)})]); if (p.dy) facts.push([p.dy, T.g(p, '{name} est mort', '{name} est morte', {name: T.name(p)})]); });
                tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (f.my && a && b && H().safe(a) && H().safe(b)) facts.push([f.my, i18n('{a} et {b} se marient', {a: T.name(a), b: T.name(b)})]); });
                const total = Math.floor((now - from) / step) + 1;
                for (let y = from, k = 1; y <= now && pages.length < 120; y += step, k++) {
                    const here = facts.filter(f => f[0] >= y && f[0] < y + step).sort((a, b) => a[0] - b[0]);
                    let s = `<rect x="10" y="10" width="277" height="190" fill="none" stroke="${ink}" stroke-width="1.2"/><text x="148.5" y="78" text-anchor="middle" font-size="58" font-weight="800" fill="${ink}">${y}</text>`;
                    s += `<text x="20" y="24" font-size="6" fill="${ink}">${x(i18n('Pas {n} sur {m}', {n: String(k), m: String(total)}))}</text><text x="277" y="24" text-anchor="end" font-size="6" fill="${ink}">${x(i18n('de {a} à {b}', {a: String(y), b: String(y + step - 1)}))} →</text>`;
                    s += here.length ? H().lines(30, 98, here.slice(0, 14).map(f => `${f[0]} — ${f[1]}`), 5.4, 1.35) + (here.length > 14 ? `<text x="30" y="190" font-size="4.5" fill="#555">${x(i18n('+ {n} autres', {n: String(here.length - 14)}))}</text>` : '')
                        : `<text x="148.5" y="110" text-anchor="middle" font-size="6" fill="#777">${x(i18n('Rien de noté dans l’arbre pendant ces années-là.'))}</text>`;
                    s += `<path d="M250,186 h22 l-5,-5 M272,186 l-5,5" stroke="${ink}" stroke-width="1.2" fill="none"/>`;
                    pages.push(H().a4(s, true));
                }
                return {pages, land: true, title: i18n('La frise à marcher'), name: 'frise-a-marcher', total};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-walk-sum style="grid-column:1/-1">${esc(i18n('{n} feuilles à poser au sol, un pas entre chacune.', {n: String(res.pages.length)}))}</p>`)});
        X.setup(c.form, 'frise-marcher'); X.acts(host, T, c);
    }
    F.push({key: 'frise-marcher', group: 'creer', icon: '👣', title: 'La frise à marcher', desc: 'Une frise à poser au sol, une feuille par décennie : un pas = 10 ans. On remonte le temps en marchant, de l’ancêtre le plus ancien à aujourd’hui.', render: renderWalkLine});
    ext.tresorRelated['frise-marcher'] = [[i18n('🗓️ La frise murale géante'), () => ext.tresors.open('frise-geante')]];

    /* ═════════ ✒️ 39. Le cahier d'écriture ═════════ */
    async function renderCopybook(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), names = [...new Set(tr.people.filter(H().safe).map(X.first).filter(Boolean))];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une page de cahier à grands carreaux, comme à l’école d’autrefois : le modèle écrit à la plume, puis en gris à repasser, puis des lignes pour le recopier. Avec les prénoms des ancêtres, ou des mots à toi (gardés nulle part).'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’écriture'))}</span>${H().seg('style', [['ronde', i18n('Ronde (droite)')], ['anglaise', i18n('Anglaise (penchée)')]], 'anglaise')}</div>
                <div><span class="pk-lab">${esc(i18n('Les modèles'))}</span>${H().seg('src', [['anc', i18n('Les prénoms des ancêtres')], ['own', i18n('Mes mots')]], 'anc')}</div>
                ${X.kiosk() ? '' : `<label>${esc(i18n('Mes mots (un par ligne, gardés nulle part)'))}<textarea name="own" rows="3" maxlength="400" data-nosave></textarea></label>`}
                <label>${esc(i18n('Modèles par page'))}<input type="number" name="per" min="2" max="8" value="5" style="width:5em"></label>
                ${X.colorSlot('ink', i18n('L’encre'), '#1d3a8a')}`,
            draw: form => {
                const own = H().segVal(form, 'src') === 'own' && !X.kiosk() ? String(form.elements.own?.value || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40) : [], words = own.length ? own : names.slice(0, 40);
                if (!words.length) return {empty: T.empty(i18n('Pas encore de prénom d’ancêtre disparu.'), {icon: '✒️'})};
                const per = Math.max(2, Math.min(8, Number(form.elements.per.value) || 5)), slant = H().segVal(form, 'style') !== 'ronde', ink = X.color(form, 'ink', '#1d3a8a'), r = H().r, x = H().x, pages = [];
                const font = `font-family="'Segoe Script','Lucida Handwriting','Apple Chancery','URW Chancery L',cursive" font-style="${slant ? 'italic' : 'normal'}"`, BL = 8, block = Math.floor(250 / per / BL) * BL;
                for (let i = 0; i < words.length; i += per) { let s = '';
                    for (let y = 30; y <= 282; y += 2) s += `<line x1="10" y1="${y}" x2="200" y2="${y}" stroke="${(y - 30) % BL ? '#c9d7ee' : '#7f9fd6'}" stroke-width="${(y - 30) % BL ? 0.12 : 0.28}"/>`;
                    s += `<line x1="38" y1="16" x2="38" y2="290" stroke="#e0607e" stroke-width="0.4"/>`;
                    if (slant) for (let k = 0; k < 40; k++) s += `<line x1="${r(44 + k * 8)}" y1="282" x2="${r(44 + k * 8 + 252 * Math.tan(Math.PI / 12))}" y2="30" stroke="#e6ecf7" stroke-width="0.12"/>`;
                    s += `<text x="105" y="22" text-anchor="middle" font-size="6" font-weight="700">${x(i18n('Le cahier d’écriture'))}</text><rect x="0" y="0" width="38" height="297" fill="none"/>`;
                    words.slice(i, i + per).forEach((w, k) => { const yb = 30 + k * block + 2 * BL - 2;
                        s += `<text x="42" y="${yb}" font-size="11" fill="${ink}" ${font}>${x(w)}</text><text x="${r(48 + w.length * 6.5)}" y="${yb}" font-size="11" fill="none" stroke="#b9b9b9" stroke-width="0.3" stroke-dasharray="0.8 0.6" ${font}>${x(w)}</text>`;
                        s += `<text x="14" y="${yb}" font-size="3" fill="#999">${x(i18n('modèle'))}</text>`; });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Le cahier d’écriture'), name: 'cahier-ecriture'};
            }});
        X.setup(c.form, 'cahier-ecriture'); X.acts(host, T, c);
    }
    F.push({key: 'cahier-ecriture', group: 'creer', icon: '✒️', title: 'Le cahier d’écriture', desc: 'Une page à grands carreaux comme à l’école d’autrefois : les prénoms des ancêtres en écriture ronde ou anglaise, à repasser puis à recopier.', render: renderCopybook});
    ext.tresorRelated['cahier-ecriture'] = [[i18n('✒️ La galerie des écritures à la main'), () => ext.tresors.open('galerie-ecritures')]];

    /* ═════════ 💬 34. Les cartes de conversation ═════════ */
    const TALK = {
        autrefois: [N('Quel était ton jeu préféré quand tu avais mon âge ?'), N('Comment allais-tu à l’école, et combien de temps fallait-il ?'), N('Quel plat te rappelle ta grand-mère ?'), N('Qu’est-ce qu’on faisait le soir, sans télévision ?'), N('Quel métier rêvais-tu de faire ?'),
            N('Quelle chanson chantait-on à la maison ?'), N('Te souviens-tu de ton premier voyage ?'), N('Qu’est-ce qui coûtait très cher quand tu étais jeune ?'), N('Comment as-tu rencontré la personne que tu as aimée ?'), N('Quelle bêtise as-tu faite enfant ?')],
        toi: [N('Qu’est-ce que tu aimerais que tes petits-enfants sachent de toi ?'), N('Quel objet de la maison voudrais-tu garder toute ta vie ?'), N('Quel est ton plus beau souvenir de vacances ?'), N('Si tu pouvais inventer une fête de famille, ce serait laquelle ?'),
            N('Qu’as-tu appris de plus important de tes parents ?'), N('Quel conseil donnerais-tu à quelqu’un de dix ans ?')],
        etsi: [N('Et si on vivait en 1900 : qu’est-ce qui te manquerait le plus ?'), N('Et si tu pouvais dîner avec un ancêtre, lequel choisirais-tu ?'), N('Et si la famille avait un blason, qu’y aurait-il dessus ?'), N('Et si tu devais quitter ton village pour toujours, qu’emporterais-tu ?')]};
    const TALK_COL = {autrefois: '#e9c46a', toi: '#8ecae6', etsi: '#cdb4db', arbre: '#95d5b2'};
    const TALK_LAB = {autrefois: N('Autrefois'), toi: N('Et toi ?'), etsi: N('Et si…'), arbre: N('Dans l’arbre')};
    /** les questions tirées de l'arbre (personnes qu'on peut montrer, sans les « respect ») */
    X.talkTree = (T, tr) => { const out = [];
        tr.people.filter(H().play).forEach(p => {
            if (p.occ && p.bplace) out.push(T.g(p, '{name} était {occ} à {place}. Qui sait ce que faisait ce métier ?', '{name} était {occ} à {place}. Qui sait ce que faisait ce métier ?', {name: T.name(p), occ: p.occ, place: T.place(tr, p.bplace)}));
            else if (p.by && p.bplace) out.push(T.g(p, '{name} est né en {year} à {place}. Quelqu’un y est-il déjà allé ?', '{name} est née en {year} à {place}. Quelqu’un y est-il déjà allé ?', {name: T.name(p), year: String(p.by), place: T.place(tr, p.bplace)}));
            if (p.by && p.dy && p.dy - p.by >= 85) out.push(T.g(p, '{name} a vécu {n} ans. Que crois-tu qu’il a vu changer ?', '{name} a vécu {n} ans. Que crois-tu qu’elle a vu changer ?', {name: T.name(p), n: String(p.dy - p.by)}));
        }); return out; };
    async function renderTalk(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), fromTree = X.talkTree(T, tr);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Des cartes à poser sur la table du repas : les petits posent les questions aux grands, et l’inverse. Des questions d’autrefois, d’autres tirées de l’arbre, et des « Et si… ». Tire une carte, ou imprime-les toutes.'))}</p><div class="h-l26-row h-tr-noprint"><button type="button" class="button" data-talk-draw>${esc(i18n('🎲 Tirer une carte'))}</button></div><div data-talk-card></div>`,
            controls: `<label class="checkbox-line"><input type="checkbox" name="autrefois" checked> ${esc(i18n('Autrefois'))}</label><label class="checkbox-line"><input type="checkbox" name="arbre" checked> ${esc(i18n('Dans l’arbre'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="toi" checked> ${esc(i18n('Et toi ?'))}</label><label class="checkbox-line"><input type="checkbox" name="etsi" checked> ${esc(i18n('Et si…'))}</label>
                <label>${esc(i18n('Nombre de cartes'))}<input type="number" name="n" min="6" max="60" value="24" style="width:5em"></label>`,
            draw: form => {
                const deck = []; ['autrefois', 'arbre', 'toi', 'etsi'].forEach(k => { if (!form.elements[k].checked) return; (k === 'arbre' ? fromTree : TALK[k].map(q => i18n(q))).forEach(q => deck.push([k, q])); });
                if (!deck.length) return {empty: T.empty(i18n('Choisis au moins une sorte de cartes.'), {icon: '💬'})};
                const rnd = T0rng(deck.length * 7 + 3), mixed = deck.map(d => [rnd(), d]).sort((a, b) => a[0] - b[0]).map(d => d[1]).slice(0, Math.max(6, Math.min(60, Number(form.elements.n.value) || 24))), x = H().x, pages = [];
                for (let i = 0; i < mixed.length; i += 12) { let s = '';
                    mixed.slice(i, i + 12).forEach(([k, q], j) => { const cx = 12 + (j % 3) * 63, cy = 12 + Math.floor(j / 3) * 69;
                        s += `<rect x="${cx}" y="${cy}" width="60" height="66" fill="#fff" stroke="#111" stroke-width="0.4" stroke-dasharray="1.6 1"/><rect x="${cx}" y="${cy}" width="60" height="9" fill="${TALK_COL[k]}"/><text x="${cx + 30}" y="${cy + 6.3}" text-anchor="middle" font-size="3.6" font-weight="700">${x(i18n(TALK_LAB[k]))}</text>`;
                        s += H().lines(cx + 30, cy + 20, H().wrap(q, 28).slice(0, 9), 4, 1.3, 'text-anchor="middle"') + `<text x="${cx + 30}" y="${cy + 62}" text-anchor="middle" font-size="5">💬</text>`; });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Les cartes de conversation'), name: 'cartes-de-conversation', deck: mixed};
            }});
        host.querySelector('[data-talk-draw]').addEventListener('click', () => { const d = c.last?.deck; if (!d?.length) return; const [k, q] = d[Math.floor(Math.random() * d.length)];
            host.querySelector('[data-talk-card]').innerHTML = `<div class="h-l26-card" style="border-top:10px solid ${TALK_COL[k]};margin:0 0 14px"><h4>${esc(i18n(TALK_LAB[k]))}</h4><p class="h-l24-big">${esc(q)}</p></div>`; });
        X.setup(c.form, 'cartes-conversation'); X.acts(host, T, c);
    }
    F.push({key: 'cartes-conversation', group: 'jouer', icon: '💬', title: 'Les cartes de conversation', desc: 'Des cartes pour le repas entre générations : des questions d’autrefois, d’autres tirées de l’arbre, et des « Et si… ». À tirer au sort ou à imprimer.', render: renderTalk});
    ext.tresorRelated['cartes-conversation'] = [[i18n('🎙️ L’entretien guidé'), () => ext.tresors.open('entretien')]];
})();
