/**
 * ✨ Trésors — lot 24 (1/2). Les aides communes du lot (ext.L24) sont ici, lues par heritage-tresors-lot24b.js ; celles du lot 21
 * (ext.L21) sont reprises telles quelles. Aucun serveur en plus : tout vient de l'arbre léger (tresor_tree) ; rien ne part sur Internet.
 * Ici : 👶 La lettre « tes ancêtres » pour un nouveau-né, ☁️ Le nuage des prénoms, 🔘 Le mini-arbre pour un médaillon ou un porte-clés,
 * 🪗 L'arbre en accordéon à plier, 🧱 L'arbre en briques à construire (plan de montage, couleurs, liste des briques ; aucune marque).
 * Proches, mais différents (pas refaits) : 👶 La lettre au futur bébé (une lettre écrite à la main par la famille) ; 🧊 Le médaillon
 * en 3D (un fichier STL pour une imprimante 3D) ; ✂️ L'arbre en papier découpé.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ; le prénom du bébé n'est jamais gardé, ni
 * écrit sur la lettre sans la case cochée, ni demandé en consultation ; les réglages de chaque trésor sont gardés sous
 * « genealogie-tresors-lot24 » (réglages enregistrés) ; couleurs : UI.colorField ; consultation : lecture seule.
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

    /* ═════════ Les aides communes du lot 24 (ext.L24) ═════════ */
    const STYLE = `.h-l24 .h-l21-form>label,.h-l24-colf{display:grid;gap:5px}
.h-l24-colf{font-size:13px;min-width:0}
.h-l24-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0;margin:0 0 14px}
.h-l24-card h3,.h-l24-card h4{margin:0 0 6px}
.h-l24-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}
.h-l24-row>label{display:grid;gap:5px;min-width:0}
.h-l24-svg{border:2px solid var(--ink,#111);background:#fff;min-width:0;margin:0 0 14px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);touch-action:none}
.h-l24-svg svg,.h-l24-svg img{display:block;width:100%;height:auto;max-height:70vh;object-fit:contain}
.h-l24-table{border-collapse:collapse;width:100%;table-layout:fixed}
.h-l24-table td,.h-l24-table th{border:2px solid var(--ink,#111);padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.h-l24-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.h-l24-chip{font:inherit;font-size:13px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;padding:4px 8px;cursor:pointer;border-radius:0;min-width:0;max-width:100%;overflow-wrap:anywhere;text-align:left}
.h-l24-chip.is-on{background:var(--blue,#2a7de1);color:var(--on-blue,#fff)}
.h-l24-more{margin:14px 0 0;min-width:0}
.h-l24-big{font-size:1.15em;line-height:1.5}`;
    const css = () => { H().injectCss(); if (document.getElementById('h-l24-css')) return; const st = document.createElement('style'); st.id = 'h-l24-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L24 = {css, N, esc, i18n};
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    X.ro = () => H().ro();
    /** les réglages de chaque trésor du lot : un seul réglage gardé (« genealogie-tresors-lot24 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot24';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    X.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l24-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    X.color = (form, name, def = '#1f4e9a') => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement ; jamais les champs data-nosave
     *  (le prénom d'un enfant vivant, une signature : tapés pour l'occasion, gardés nulle part) */
    X.setup = (form, key) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button'].includes(el.type);
        form.querySelectorAll('[data-l24-color]').forEach(sl => { const n = sl.dataset.l24Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l24); form._l24 = setTimeout(save, 400); });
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
    /** les ancêtres disparus d'une personne, elle comprise : [{p, gen, sosa}] */
    X.tree = (T, tr, root, gens) => { const out = [], walk = (p, g, s) => { if (!p || g > gens) return; out.push({p, gen: g, sosa: s}); walk(tr.byId.get(p.father), g + 1, 2 * s); walk(tr.byId.get(p.mother), g + 1, 2 * s + 1); }; walk(root, 0, 1); return out; };
    /** la page « à côté » d'un trésor (sous le corps de la page, gardée quand le trésor se redessine) */
    X.more = (host, key) => { let m = host.parentElement?.querySelector(`:scope > [data-l24-more="${key}"]`); if (!m) { m = document.createElement('div'); m.className = 'h-l24-more h-l24'; m.dataset.l24More = key; host.after(m); } return m; };
    /** améliorer un trésor qui existait déjà : ce qu'on ajoute est posé après son dessin (une seule fois, même si le fichier est relu) */
    X.decorate = (key, fn) => { const f = F.find(x => x.key === key); if (!f || f.__l24) return !!f; const base = f.render; f.__l24 = true;
        f.render = async (host, T) => { await base(host, T); try { css(); await fn(host, T); } catch (err) { console.error(err); } }; return true; };

    /* ═════════ 👶 26. La lettre « tes ancêtres » pour un nouveau-né ═════════ */
    async function renderLetter(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr), list = tr.people.filter(H().safe), kiosk = X.kiosk();
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '👶'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une lettre pour accueillir un nouveau-né : les ancêtres disparus de sa famille, d’où ils venaient et ce qu’ils faisaient. Le prénom du bébé n’est gardé nulle part, et il n’est écrit sur la lettre que si tu coches la case.'))}</p>`,
            controls: `<label>${esc(i18n('Les ancêtres à partir de'))}<select name="who">${H().personOptions(T, list, st.id)}</select></label>
                <label>${esc(i18n('Générations'))}<input type="number" name="gens" min="1" max="6" value="3" style="width:5em"></label>
                ${kiosk ? '' : `<label>${esc(i18n('Le prénom du bébé (gardé nulle part)'))}<input name="baby" maxlength="40" autocomplete="off" data-nosave></label>
                <label class="checkbox-line"><input type="checkbox" name="named" data-nosave> ${esc(i18n('Écrire son prénom sur la lettre (à ne partager qu’en famille)'))}</label>
                <label>${esc(i18n('De la part de'))}<input name="from" maxlength="60" autocomplete="off" data-nosave placeholder="${esc(i18n('Toute la famille'))}"></label>`}
                ${X.colorSlot('ink', i18n('La couleur'), '#b05a7a')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Math.max(1, Math.min(6, Number(form.elements.gens.value) || 3)), ink = X.color(form, 'ink', '#b05a7a');
                const baby = !kiosk && form.elements.named?.checked ? String(form.elements.baby?.value || '').trim() : '', from = kiosk ? '' : String(form.elements.from?.value || '').trim() || i18n('Toute la famille');
                const anc = X.tree(T, tr, root, gens).filter(x => H().safe(x.p)).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa), born = anc.map(x => x.p.by).filter(Boolean);
                const places = new Set(anc.map(x => T.place(tr, x.p.bplace)).filter(Boolean)), oldest = anc.map(x => x.p).filter(p => p.by).sort((a, b) => a.by - b.by)[0];
                const lines = [...H().wrap(i18n('Tu arrives dans une grande famille. Bien avant toi, il y a eu tous ces ancêtres : ils ont vécu, travaillé, aimé, et c’est un peu grâce à eux que tu es là.'), 78), ''];
                anc.forEach(({p}) => { const pl = T.place(tr, p.bplace), bits = [T.name(p) + (T.life(p) ? ` (${T.life(p)})` : '')]; if (p.occ) bits.push(p.occ); if (pl) bits.push(T.g(p, 'né à {place}', 'née à {place}', {place: pl}));
                    H().wrap('• ' + bits.join(', '), 80).forEach((l, i) => lines.push(i ? '   ' + l : l)); });
                lines.push('');
                if (born.length > 1) lines.push(...H().wrap(i18n('Ils sont {n}, nés entre {a} et {b}, dans {m} communes.', {n: String(anc.length), a: String(Math.min(...born)), b: String(Math.max(...born)), m: String(places.size || 1)}), 80));
                if (oldest) lines.push(...H().wrap(T.g(oldest, 'Le plus ancien, {name}, est né en {year} : il y a {n} ans.', 'La plus ancienne, {name}, est née en {year} : il y a {n} ans.', {name: T.name(oldest), year: String(oldest.by), n: String(new Date().getFullYear() - oldest.by)}), 80));
                lines.push('', ...H().wrap(i18n('Bienvenue parmi nous !'), 80));
                const r = H().r, x = H().x, pages = [], per = 40;
                for (let i = 0; i < lines.length; i += per) {
                    let s = `<rect x="10" y="10" width="190" height="277" fill="none" stroke="${ink}" stroke-width="1.6"/><rect x="13" y="13" width="184" height="271" fill="none" stroke="${ink}" stroke-width="0.4"/>`;
                    if (!i) s += `<text x="105" y="34" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(i18n('Tes ancêtres'))}</text><text x="24" y="50" font-size="6" font-style="italic">${x(baby ? i18n('Cher {name},', {name: baby}) : i18n('Cher petit bébé,'))}</text>`;
                    s += H().lines(24, i ? 30 : 62, lines.slice(i, i + per), 4.3, 1.42);
                    if (i + per >= lines.length) s += `<text x="186" y="${r(270)}" text-anchor="end" font-size="5" font-style="italic" fill="${ink}">${x(from)}</text>`;
                    pages.push(H().a4(s));
                }
                return {pages, title: i18n('La lettre « tes ancêtres »'), name: 'lettre-tes-ancetres'};
            }});
        X.setup(c.form, 'tes-ancetres');
    }
    F.push({key: 'tes-ancetres', group: 'memoire', icon: '👶', title: 'La lettre « tes ancêtres » pour un nouveau-né', desc: 'Une lettre pour accueillir un bébé : ses ancêtres disparus, d’où ils venaient, ce qu’ils faisaient. Son prénom n’est écrit que si tu le demandes.', render: renderLetter});
    ext.tresorRelated['tes-ancetres'] = [[i18n('👶 La lettre au futur bébé'), () => ext.tresors.open('lettre-bebe')]];

    /* ═════════ ☁️ 27. Le nuage des prénoms ═════════ */
    /** les prénoms des personnes disparues, comptés : [[prénom, nombre]] (du plus porté au moins porté) */
    X.names = (tr, sex = 'all', era = 'all') => { const c = new Map();
        tr.people.filter(p => H().safe(p) && (sex === 'all' || (sex === 'f' ? p.gender === 'female' : p.gender === 'male')) && (era === 'all' || (p.by && (era === '1700' ? p.by < 1800 : era === '1800' ? p.by >= 1800 && p.by < 1900 : p.by >= 1900))))
            .forEach(p => { const f = X.first(p); if (f) c.set(f, (c.get(f) || 0) + 1); });
        return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); };
    /** les mots placés en spirale sans se chevaucher (mm) : [{w, n, x, y, s}] */
    X.cloud = (words, W, Hh, top = 26) => { const out = [], max = words[0]?.[1] || 1, min = words[words.length - 1]?.[1] || 1, cx = W / 2, cy = (Hh + top) / 2, boxes = [];
        words.forEach(([w, n], k) => { const s = min === max ? 12 : 5 + (n - min) / (max - min) * 22, bw = w.length * s * 0.58 + 2, bh = s * 0.95;
            for (let t = k ? 0 : 0.01, ok = false; t < 220 && !ok; t += 0.11) { const rr = 1.6 * t, x0 = cx + rr * Math.cos(t) * 1.5 - bw / 2, y0 = cy + rr * Math.sin(t) - bh / 2;
                if (x0 < 8 || y0 < top || x0 + bw > W - 8 || y0 + bh > Hh - 14) continue;
                if (boxes.some(b => x0 < b[0] + b[2] && x0 + bw > b[0] && y0 < b[1] + b[3] && y0 + bh > b[1])) continue;
                boxes.push([x0, y0, bw, bh]); out.push({w, n, x: x0 + bw / 2, y: y0 + bh * 0.8, s}); ok = true; } });
        return out; };
    async function renderCloud(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree();
        if (!X.names(tr).length) { host.innerHTML = T.empty(i18n('Pas encore de prénom d’ancêtre disparu.'), {icon: '☁️'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les prénoms des ancêtres disparus : plus un prénom a été porté, plus il est écrit en grand.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Qui'))}</span>${H().seg('sex', [['all', i18n('Tous')], ['f', i18n('Les femmes')], ['m', i18n('Les hommes')]], 'all')}</div>
                <div><span class="pk-lab">${esc(i18n('Nés'))}</span>${H().seg('era', [['all', i18n('Toutes les époques')], ['1700', i18n('Avant 1800')], ['1800', i18n('De 1800 à 1899')], ['1900', i18n('Depuis 1900')]], 'all')}</div>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Les prénoms de la famille'))}"></label>
                <label>${esc(i18n('Nombre de prénoms'))}<input type="number" name="max" min="10" max="120" value="60" style="width:5em"></label>
                ${X.colorSlot('c1', i18n('Couleur 1'), '#1f4e9a')}${X.colorSlot('c2', i18n('Couleur 2'), '#b3261e')}`,
            draw: form => {
                const words = X.names(tr, H().segVal(form, 'sex') || 'all', H().segVal(form, 'era') || 'all').slice(0, Math.max(10, Math.min(120, Number(form.elements.max.value) || 60)));
                if (!words.length) return {empty: T.empty(i18n('Aucun prénom avec ces réglages.'), {icon: '☁️'})};
                const c1 = X.color(form, 'c1', '#1f4e9a'), c2 = X.color(form, 'c2', '#b3261e'), title = form.elements.title.value.trim(), x = H().x, r = H().r;
                const placed = X.cloud(words, 297, 210), total = words.reduce((n, w) => n + w[1], 0);
                const s = `<text x="148.5" y="16" text-anchor="middle" font-size="9" font-weight="700">${x(title)}</text>${placed.map((o, i) => `<text x="${r(o.x)}" y="${r(o.y)}" text-anchor="middle" font-size="${r(o.s)}" font-weight="${o.s > 14 ? 700 : 400}" fill="${i % 2 ? c2 : c1}">${x(o.w)}</text>`).join('')}
                    <text x="148.5" y="203" text-anchor="middle" font-size="3.4" fill="#666">${x(i18n('{n} prénoms, portés par {m} ancêtres disparus', {n: String(words.length), m: String(total)}))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: title || i18n('Le nuage des prénoms'), name: 'nuage-des-prenoms', words};
            },
            after: (r, out) => out.insertAdjacentHTML('beforeend', `<ol class="h-l21-list" data-cloud-top>${r.words.slice(0, 10).map(([w, n]) => `<li><b>${esc(w)}</b> · ${esc(T.pl(n, i18n('fois')))}</li>`).join('')}</ol>`)});
        X.setup(c.form, 'nuage-prenoms');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'prenoms.csv', make: () => X.csv([[i18n('Prénom'), i18n('Nombre')], ...(c.last?.words || [])])}]);
    }
    F.push({key: 'nuage-prenoms', group: 'decouvrir', icon: '☁️', title: 'Le nuage des prénoms', desc: 'Tous les prénoms des ancêtres disparus en un nuage : les plus portés en grand. Par époque, les femmes ou les hommes.', render: renderCloud});
    ext.tresorRelated['nuage-prenoms'] = [[i18n('👶 Des idées de prénoms pour un bébé'), () => ext.tresors.open('prenoms-bebe')]];

    /* ═════════ 🔘 30. Le mini-arbre pour un médaillon ou un porte-clés ═════════ */
    const MINI = {r25: [25, 25, 'round'], r32: [32, 32, 'round'], ov: [30, 40, 'oval'], key: [30, 50, 'key']};
    /** un mini-arbre (3 générations) centré en cx, cy, dans une forme de w × h mm */
    X.mini = (T, tr, root, {w, h, shape, ink, initials, fill, surname}) => (cx, cy) => {
        const r = H().r, x = H().x, d = Math.min(w, h), ty = shape === 'key' ? cy + 3 : cy, gp = [tr.byId.get(tr.byId.get(root.father)?.father), tr.byId.get(tr.byId.get(root.father)?.mother), tr.byId.get(tr.byId.get(root.mother)?.father), tr.byId.get(tr.byId.get(root.mother)?.mother)];
        const lab = p => (H().safe(p) ? (initials ? `${(p.first || '?')[0]}${(p.last || '')[0] || ''}` : X.first(p)) : '·'), fs = initials ? d * 0.095 : d * 0.07;
        const rows = [[[0, root]], [[-0.24, tr.byId.get(root.father)], [0.24, tr.byId.get(root.mother)]], gp.map((p, i) => [[-0.36, -0.12, 0.12, 0.36][i], p])], ys = [ty + d * 0.27, ty + d * 0.02, ty - d * 0.24];
        let s = shape === 'round' ? `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(d / 2)}" fill="${fill}" stroke="#111" stroke-width="0.3"/>` : shape === 'oval' ? `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(w / 2)}" ry="${r(h / 2)}" fill="${fill}" stroke="#111" stroke-width="0.3"/>`
            : `<rect x="${r(cx - w / 2)}" y="${r(cy - h / 2)}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="#111" stroke-width="0.3"/><circle cx="${r(cx)}" cy="${r(cy - h / 2 + 4)}" r="1.8" fill="#fff" stroke="#111" stroke-width="0.3"/>`;
        rows.forEach((row, g) => row.forEach(([dx, p], i) => { const px = cx + dx * d, py = ys[g];
            if (g) { const cxp = cx + rows[g - 1][Math.floor(i / 2)][0] * d; s += `<line x1="${r(cxp)}" y1="${r(ys[g - 1] - fs)}" x2="${r(px)}" y2="${r(py + fs * 0.35)}" stroke="${ink}" stroke-width="0.25"/>`; }
            s += `<text x="${r(px)}" y="${r(py)}" text-anchor="middle" font-size="${r(g === 2 && !initials ? fs * 0.8 : fs)}" font-weight="700" fill="${ink}">${x(lab(p))}</text>`; }));
        if (shape !== 'round' && surname) s += `<text x="${r(cx)}" y="${r(cy + h / 2 - 3)}" text-anchor="middle" font-size="${r(d * 0.08)}" fill="${ink}" letter-spacing="0.3">${x(surname)}</text>`;
        return s; };
    async function renderMini(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🔘'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un tout petit arbre de trois générations, à la taille réelle d’un médaillon ou d’un porte-clés : à imprimer, découper et glisser sous le verre. Seulement des ancêtres disparus (un point pour les autres). Imprime à 100 %.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('shape', [['r25', i18n('Rond, 25 mm')], ['r32', i18n('Rond, 32 mm')], ['ov', i18n('Ovale, 30 × 40 mm')], ['key', i18n('Porte-clés, 30 × 50 mm')]], 'r32')}</div>
                <div><span class="pk-lab">${esc(i18n('Les noms'))}</span>${H().seg('txt', [['first', i18n('Les prénoms')], ['ini', i18n('Les initiales')]], 'first')}</div>
                <label>${esc(i18n('Nombre de copies'))}<input type="number" name="n" min="1" max="30" value="6" style="width:5em"></label>
                ${X.colorSlot('ink', i18n('La couleur des noms'), '#6d4c41')}${X.colorSlot('bg', i18n('Le fond'), '#fff8e7')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, [w, h, shape] = MINI[H().segVal(form, 'shape')] || MINI.r32, n = Math.max(1, Math.min(30, Number(form.elements.n.value) || 6));
                const m = X.mini(T, tr, root, {w, h, shape, ink: X.color(form, 'ink', '#6d4c41'), fill: X.color(form, 'bg', '#fff8e7'), initials: H().segVal(form, 'txt') === 'ini', surname: (root.last || '').toUpperCase()});
                const gap = 8, cols = Math.max(1, Math.floor(180 / (w + gap))), rows = Math.max(1, Math.floor(240 / (h + gap))), per = cols * rows, pages = [];
                for (let i = 0; i < n; i += per) { let s = `<text x="105" y="20" text-anchor="middle" font-size="6" font-weight="700">${H().x(i18n('Le mini-arbre de {name}', {name: T.name(root)}))}</text>`;
                    for (let k = 0; k < Math.min(per, n - i); k++) { const cx = 105 - (cols * (w + gap) - gap) / 2 + (k % cols) * (w + gap) + w / 2, cy = 34 + Math.floor(k / cols) * (h + gap) + h / 2; s += m(cx, cy); }
                    s += `<text x="105" y="288" text-anchor="middle" font-size="3" fill="#777">${H().x(i18n('Taille réelle : imprime à 100 %, sans « ajuster à la page ». Découpe sur le trait.'))}</text>`; pages.push(H().a4(s)); }
                return {pages, title: i18n('Le mini-arbre'), name: 'mini-arbre'};
            }});
        X.setup(c.form, 'mini-arbre');
    }
    F.push({key: 'mini-arbre', group: 'creer', icon: '🔘', title: 'Le mini-arbre pour un médaillon ou un porte-clés', desc: 'Trois générations en tout petit, à la taille réelle d’un médaillon rond, ovale ou d’un porte-clés : à imprimer et glisser sous le verre.', render: renderMini});
    ext.tresorRelated['mini-arbre'] = [[i18n('🧊 Le médaillon ou l’arbre en 3D'), () => ext.tresors.open('medaillon-3d')]];

    /* ═════════ 🪗 34. L'arbre en accordéon à plier ═════════ */
    async function renderAccordion(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🪗'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une bande à plier en accordéon : un volet par génération, ou un ancêtre par volet de père en père. Découpe les bandes, colle-les bout à bout sur la languette, puis plie en zigzag sur les pointillés.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Les volets'))}</span>${H().seg('mode', [['gen', i18n('Une génération par volet')], ['pat', i18n('De père en père')], ['mat', i18n('De mère en mère')]], 'gen')}</div>
                <label>${esc(i18n('Volets'))}<input type="number" name="n" min="3" max="11" value="6" style="width:5em"></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="34" value="${esc(i18n('La famille {name}', {name: (st.last || '').toUpperCase()}))}"></label>
                ${X.colorSlot('ink', i18n('La couleur'), '#1e6b3a')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, mode = H().segVal(form, 'mode') || 'gen', n = Math.max(3, Math.min(11, Number(form.elements.n.value) || 6)), ink = X.color(form, 'ink', '#1e6b3a'), r = H().r, x = H().x;
                const title = form.elements.title.value.trim(), panels = [];
                if (mode === 'gen') { const all = X.tree(T, tr, root, n - 2); for (let g = 0; g <= n - 2; g++) { const l = all.filter(a => a.gen === g && H().safe(a.p)).map(a => a.p); if (l.length) panels.push({gen: g, people: l}); } }
                else { let p = root; for (let i = 0; i < n - 1 && H().safe(p); i++) { panels.push({people: [p]}); p = tr.byId.get(mode === 'mat' ? p.mother : p.father); } }
                const PW = 45, PH = 88, per = 6, all = [{cover: true}, ...panels], strips = [];
                for (let i = 0; i < all.length; i += per) strips.push(all.slice(i, i + per));
                const panel = (o, px, py) => { let s = `<rect x="${r(px)}" y="${r(py)}" width="${PW}" height="${PH}" fill="#fff" stroke="none"/>`;
                    if (o.cover) return s + `<text x="${r(px + PW / 2)}" y="${r(py + 30)}" text-anchor="middle" font-size="22">🌳</text>${H().lines(r(px + PW / 2), r(py + 48), H().wrap(title, 16), 5, 1.2, `text-anchor="middle" font-weight="700" fill="${ink}"`)}`;
                    if (o.people.length === 1) { const p = o.people[0]; s += H().face(T, p, r(px + 9), r(py + 6), 27, 33);
                        return s + H().lines(r(px + PW / 2), r(py + 48), H().wrap(T.name(p), 18).slice(0, 2), 4, 1.2, `text-anchor="middle" font-weight="700" fill="${ink}"`) + `<text x="${r(px + PW / 2)}" y="${r(py + 62)}" text-anchor="middle" font-size="3.4">${x(T.life(p))}</text>${H().lines(r(px + PW / 2), r(py + 70), H().wrap([p.occ, T.place(tr, p.bplace)].filter(Boolean).join(' · '), 24).slice(0, 3), 3, 1.25, 'text-anchor="middle" fill="#555"')}`; }
                    const shown = o.people.slice(0, 11), fs = shown.length > 7 ? 2.8 : 3.3;
                    s += `<text x="${r(px + PW / 2)}" y="${r(py + 10)}" text-anchor="middle" font-size="4.2" font-weight="700" fill="${ink}">${x(o.gen ? i18n('Génération {n}', {n: String(o.gen + 1)}) : i18n('Au départ'))}</text>`;
                    shown.forEach((p, i) => { s += `<text x="${r(px + 3)}" y="${r(py + 19 + i * 6.2)}" font-size="${fs}" font-weight="700">${x(H().wrap(T.name(p), 22)[0])}</text><text x="${r(px + 3)}" y="${r(py + 21.8 + i * 6.2)}" font-size="2.4" fill="#555">${x(T.life(p))}</text>`; });
                    if (o.people.length > shown.length) s += `<text x="${r(px + PW / 2)}" y="${r(py + PH - 3)}" text-anchor="middle" font-size="2.8" fill="#555">${x(i18n('+ {n} autres', {n: String(o.people.length - shown.length)}))}</text>`;
                    return s; };
                const pages = []; for (let i = 0; i < strips.length; i += 2) { let s = '';
                    strips.slice(i, i + 2).forEach((sp, k) => { const si = i + k, ox = 10, oy = 14 + k * 98, w = sp.length * PW;
                        sp.forEach((o, j) => { s += panel(o, ox + j * PW, oy); if (j) s += `<line x1="${ox + j * PW}" y1="${oy}" x2="${ox + j * PW}" y2="${oy + PH}" stroke="#888" stroke-width="0.35" stroke-dasharray="2 1.5"/><text x="${ox + j * PW}" y="${oy - 1.5}" text-anchor="middle" font-size="2.4" fill="#888">${j % 2 ? '▼' : '▲'}</text>`; });
                        s += `<rect x="${ox}" y="${oy}" width="${w}" height="${PH}" fill="none" stroke="${ink}" stroke-width="0.6"/>`;
                        if (si < strips.length - 1) s += `<path d="M${ox + w},${oy} l9,6 v${PH - 12} l-9,6" fill="#f1f1f1" stroke="#888" stroke-width="0.35" stroke-dasharray="1.5 1"/><text x="${ox + w + 4.5}" y="${oy + PH / 2}" text-anchor="middle" font-size="2.6" fill="#666" transform="rotate(-90 ${ox + w + 4.5} ${oy + PH / 2})">${x(i18n('colle ici'))}</text>`;
                        s += `<text x="${ox}" y="${oy + PH + 5}" font-size="3" fill="#777">${x(i18n('Bande {n} sur {m}', {n: String(si + 1), m: String(strips.length)}))} · ${x(i18n('▲ pli montagne, ▼ pli vallée'))}</text>`; });
                    pages.push(H().a4(s, true)); }
                if (!panels.length) return {empty: T.empty(i18n('Rien à mettre sur les volets.'), {icon: '🪗'})};
                return {pages, land: true, title: title || i18n('L’arbre en accordéon'), name: 'arbre-accordeon'};
            }});
        X.setup(c.form, 'arbre-accordeon');
    }
    F.push({key: 'arbre-accordeon', group: 'creer', icon: '🪗', title: 'L’arbre en accordéon à plier', desc: 'Une longue bande pliée en zigzag : un volet par génération ou un ancêtre par volet, avec les portraits et les dates.', render: renderAccordion});
    ext.tresorRelated['arbre-accordeon'] = [[i18n('🔖 Le marque-page de la famille'), () => ext.tresors.open('marque-page')]];

    /* ═════════ 🧱 44. L'arbre en briques à construire ═════════ */
    const BRICKS = [8, 6, 4, 3, 2, 1];
    /** découpe une largeur (en tenons) en briques courantes : [8, 4, 2…] */
    X.split = w => { const out = []; let left = w; while (left > 0) { const b = BRICKS.find(z => z <= left); out.push(b); left -= b; } return out; };
    const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = c => Math.round(c + (255 - c) * k); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); };
    /** le plan : une rangée par génération (32 tenons de large), la plus ancienne en haut ; puis le tronc et le sol.
     *  → {rows: [[{x, w, color, sosa, p}]], parts: Map('couleur|taille' → nombre), people: [{sosa, p}]} */
    X.bricks = (T, tr, root, gens, col) => {
        const W = 32, all = X.tree(T, tr, root, gens - 1), bySosa = new Map(all.map(a => [a.sosa, a.p])), rows = [], parts = new Map(), people = [];
        const add = (x, w, color, sosa, p) => { const out = []; let cx = x; X.split(w).forEach(b => { out.push({x: cx, w: b, color, sosa, p}); cx += b; const k = `${color}|${b}`; parts.set(k, (parts.get(k) || 0) + 1); }); return out; };
        for (let g = gens - 1; g >= 0; g--) { const n = 2 ** g, w = W / n, row = [];
            for (let i = 0; i < n; i++) { const sosa = n + i, p = bySosa.get(sosa), ok = H().safe(p), base = g === 0 ? col.root : i < n / 2 ? col.pat : col.mat, color = ok ? (i % 2 ? shade(base, 0.3) : base) : '#c8c8c8';
                if (ok) people.push({sosa, p}); row.push(...add(i * w, w, color, sosa, ok ? p : null)); }
            rows.push(row); }
        for (let k = 0; k < 3; k++) rows.push(add(12, 8, col.trunk, 0, null));
        rows.push(add(0, W, col.ground, 0, null));
        return {rows, parts, people: people.sort((a, b) => a.sosa - b.sosa), W};
    };
    async function renderBricks(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🧱'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un arbre à construire avec des briques à tenons, de n’importe quelle sorte : une rangée par génération, la plus ancienne en haut, puis le tronc et le sol. Le plan de montage, les couleurs et la liste des briques à réunir. Gris : un ancêtre inconnu ou qui n’est pas montré.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']], '4')}</div>
                ${X.colorSlot('root', i18n('Au départ'), '#f2c14e')}${X.colorSlot('pat', i18n('Côté du père'), '#2a6fdb')}${X.colorSlot('mat', i18n('Côté de la mère'), '#d2483f')}${X.colorSlot('trunk', i18n('Le tronc'), '#7a4b2a')}${X.colorSlot('ground', i18n('Le sol'), '#3f9b4b')}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Math.max(3, Math.min(6, Number(H().segVal(form, 'gens')) || 4)), r = H().r, x = H().x;
                const col = {root: X.color(form, 'root', '#f2c14e'), pat: X.color(form, 'pat', '#2a6fdb'), mat: X.color(form, 'mat', '#d2483f'), trunk: X.color(form, 'trunk', '#7a4b2a'), ground: X.color(form, 'ground', '#3f9b4b')};
                const m = X.bricks(T, tr, root, gens, col), u = Math.min(8, 170 / m.rows.length / 1.2), bh = u * 1.2, ox = (297 - m.W * u) / 2, oy = 22;
                let s = `<text x="148.5" y="13" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('L’arbre en briques de {name}', {name: T.name(root)}))}</text>`;
                m.rows.forEach((row, ri) => { const y = oy + ri * bh; row.forEach(b => { s += `<rect x="${r(ox + b.x * u)}" y="${r(y)}" width="${r(b.w * u)}" height="${r(bh)}" fill="${b.color}" stroke="#111" stroke-width="0.35"/>`;
                    for (let k = 0; k < b.w; k++) s += `<rect x="${r(ox + (b.x + k) * u + u * 0.25)}" y="${r(y - u * 0.18)}" width="${r(u * 0.5)}" height="${r(u * 0.18)}" fill="${b.color}" stroke="#111" stroke-width="0.2"/>`;
                    if (b.w >= 2) s += `<text x="${r(ox + (b.x + b.w / 2) * u)}" y="${r(y + bh * 0.68)}" text-anchor="middle" font-size="${r(Math.min(3, u * 0.5))}" fill="#111">1×${b.w}</text>`; });
                    s += `<text x="${r(ox - 3)}" y="${r(y + bh * 0.7)}" text-anchor="end" font-size="2.8" fill="#555">${ri + 1}</text>`; });
                s += `<text x="148.5" y="${r(oy + m.rows.length * bh + 8)}" text-anchor="middle" font-size="3.2" fill="#555">${x(i18n('Monte rangée par rangée, du sol (en bas) jusqu’en haut. « 1×4 » : une brique de 4 tenons de long.'))}</text>`;
                const list = [...m.parts].map(([k, n]) => { const [color, size] = k.split('|'); return {color, size: Number(size), n}; }).sort((a, b) => a.color.localeCompare(b.color) || b.size - a.size);
                let p2 = `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Les briques à réunir'))}</text>`;
                list.slice(0, 26).forEach((o, i) => { const y = 30 + i * 6.6; p2 += `<rect x="20" y="${r(y - 4.4)}" width="${r(o.size * 4)}" height="5" fill="${o.color}" stroke="#111" stroke-width="0.3"/><text x="56" y="${r(y)}" font-size="4">${x(`1×${o.size}`)}</text><text x="76" y="${r(y)}" font-size="4" font-weight="700">× ${o.n}</text>`; });
                p2 += `<text x="140" y="30" font-size="5" font-weight="700">${x(i18n('Qui est quelle brique'))}</text>`;
                m.people.slice(0, 28).forEach(({sosa, p}, i) => { p2 += `<text x="140" y="${r(38 + i * 5.6)}" font-size="3.4">${x(`${i18n('Rangée {n}', {n: String(gens - Math.floor(Math.log2(sosa)))})} — ${T.name(p)} ${T.life(p) ? `(${T.life(p)})` : ''}`.slice(0, 70))}</text>`; });
                return {pages: [H().a4(s, true), H().a4(p2, true)], land: true, title: i18n('L’arbre en briques'), name: 'arbre-en-briques', list};
            }});
        X.setup(c.form, 'arbre-briques');
        X.acts(host, T, c, [{icon: '📊', label: i18n('La liste des briques (CSV)'), name: 'briques.csv', make: () => X.csv([[i18n('Couleur'), i18n('Taille'), i18n('Nombre')], ...(c.last?.list || []).map(o => [o.color, `1×${o.size}`, o.n])])}]);
    }
    F.push({key: 'arbre-briques', group: 'creer', icon: '🧱', title: 'L’arbre en briques à construire', desc: 'Un arbre à monter avec des briques à tenons : une rangée par génération, le plan de montage, les couleurs et la liste des briques à réunir.', render: renderBricks});
})();
