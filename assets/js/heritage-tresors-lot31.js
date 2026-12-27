/**
 * ✨ Trésors — lot 31 « trente-trois de plus » (1/4) : les aides communes du lot (ext.L31) et 🎪 la cousinade.
 * Maquette : docs/design/tresors-plus-33.html (les choix « conseillé » sont ceux faits ici).
 * Ici : 🏅 Les Olympiades de la famille, 🥫 Le chamboule-tout des ancêtres, 📸 Le panneau passe-tête d'autrefois, 🎭 Le spectacle
 * des enfants, 🐺 La veillée des rôles cachés, 🙊 Ni oui ni non sur les ancêtres, 🧠 Le memory des voix (un mode du 🃏 memory des
 * portraits, heritage-tresors-lot23.js), 💿 La pochette de disque de la famille ; et ce que les trésors qui existaient déjà empruntent :
 * 🏆 la remise des prix (onglet des 🏅 trophées rigolos, lot 21 quater) et 🎲 le dé des ancêtres (les dés à raconter, lot 25).
 * Les trois autres quarts : heritage-tresors-lot31b.js (🧸 pour les petits), lot31c.js (✂️ à fabriquer), lot31d.js (💗 les liens).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime (H.safe ; les jeux aussi sans les personnes « respect », H.play) ;
 * ce qu'on tape sur des vivants (prénoms des enfants…) n'est jamais gardé (data-nosave) ; ce qu'on garde (scores du jour, listes)
 * reste sur cet ordinateur (« genealogie-tresors-lot31-ici », jamais dans les réglages enregistrés) et ne se montre pas en consultation ;
 * consultation et invités : lecture seule ; réglages de chaque trésor sous « genealogie-tresors-lot31 » ; couleurs : UI.colorField ;
 * chaque dessin a son « 📐 Améliorer dans l'atelier de mise en page » (T.toLayout : les textes deviennent des blocs modifiables) ;
 * rien ne part sur Internet ; aucune marque, aucun nom de jeu du commerce.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();

    /* ═════════ Les aides communes (ext.L31) ═════════ */
    const STYLE = `.h-l31-sheets{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:0 0 14px}
.h-l31-sheets.is-one{grid-template-columns:minmax(0,1fr)}
.h-l31-sheet{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;border-radius:0}
.h-l31-sheet svg{display:block;width:100%;height:auto}
.h-l31-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 14px}
.h-l31-bar .button{white-space:normal;min-width:0}
.h-l31-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}
.h-l31-tabs button{font:inherit;font-weight:700;padding:6px 12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;cursor:pointer;border-radius:0}
.h-l31-tabs button[aria-selected="true"]{background:var(--blue,#2a7de1);color:var(--on-blue,#fff);box-shadow:var(--shadow-small,3px 3px 0 #111)}
.h-l31-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0;margin:0 0 14px}
.h-l31-card h3,.h-l31-card h4{margin:0 0 6px}
.h-l31-muted{color:var(--muted,#555);font-size:13px}
.h-l31-wrap{max-width:100%;overflow-x:auto;margin:0 0 12px}
.h-l31-table{border-collapse:collapse;min-width:100%}
.h-l31-table th,.h-l31-table td{border:2px solid var(--ink,#111);padding:5px 7px;text-align:center;min-width:0;overflow-wrap:anywhere}
.h-l31-table th:first-child,.h-l31-table td:first-child{text-align:left}
.h-l31-table td button{font:inherit;font-weight:800;font-size:18px;width:100%;min-width:44px;min-height:40px;border:0;background:transparent;color:inherit;cursor:pointer}
.h-l31-table td button:disabled{cursor:default}
.h-l31-table tfoot td{font-weight:800}
.h-l31-list{list-style:none;padding:0;margin:0 0 12px;display:grid;gap:6px}
.h-l31-list>li{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:2px solid var(--ink,#111);padding:6px 8px;background:var(--card-bg,#fff);min-width:0;overflow-wrap:anywhere}
.h-l31-list>li>span{flex:1 1 160px;min-width:0}
.h-l31-list>li.is-on{background:#fff3c4;color:#111}
.h-l31-add{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:0 0 12px}
.h-l31-add input,.h-l31-add select{min-width:0;max-width:100%;flex:1 1 180px}
.h-l31-big{font-size:clamp(26px,8vw,48px);font-weight:800;font-family:Georgia,serif;line-height:1.1;margin:4px 0}
.h-l31-q{font-size:clamp(19px,5vw,26px);font-family:Georgia,serif;margin:8px 0}
.h-l31-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,90px),1fr));gap:8px;margin:0 0 12px}
.h-l31-grid button{aspect-ratio:1/1;border:2px solid var(--ink,#111);background:var(--blue,#2a7de1);color:var(--on-blue,#fff);font:inherit;font-size:13px;cursor:pointer;padding:4px;min-width:0;overflow:hidden;border-radius:0;display:flex;align-items:center;justify-content:center;text-align:center;overflow-wrap:anywhere}
.h-l31-grid button.is-up,.h-l31-grid button.is-ok{background:#fff;color:#111}
.h-l31-grid img{width:100%;height:100%;object-fit:cover;display:block}
.h-l31-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(46%,150px),1fr));gap:8px;margin:0 0 12px}
.h-l31-thumbs figure{margin:0;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);min-width:0}
.h-l31-thumbs img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover}
.h-l31-thumbs figcaption{display:flex;gap:6px;align-items:center;justify-content:space-between;padding:4px 6px;flex-wrap:wrap}
.h-l31-done{text-decoration:line-through;color:var(--muted,#555)}
.h-l31-bar .h-l31-meter{flex:1 1 160px;height:12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);min-width:0}
.h-l31-meter>i{display:block;height:100%;background:var(--blue,#2a7de1)}
:root[data-theme="dark"] .h-l31-list>li.is-on{background:#4a3c00;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l31-list>li.is-on{background:#4a3c00;color:#fff}}`;
    const css = () => { X.css(); H().injectCss(); if (document.getElementById('h-l31-css')) return; const st = document.createElement('style'); st.id = 'h-l31-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Z = ext.L31 = {css, i18n, esc, N};
    Z.kiosk = () => X.kiosk();
    Z.ro = () => X.ro() || X.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot31 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot31', ICI = 'genealogie-tresors-lot31-ici';
    Z.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Z.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    /** ce qu'on garde sur cet ordinateur seulement (scores du jour, listes, raisons…) : jamais lu en consultation */
    Z.ici = (k, def) => { if (Z.kiosk()) return def; try { const o = JSON.parse(localStorage.getItem(ICI) || '{}'); return o && o[k] !== undefined ? o[k] : def; } catch (_) { return def; } };
    Z.setIci = (k, v) => { if (Z.ro()) return; try { const o = JSON.parse(localStorage.getItem(ICI) || '{}') || {}; o[k] = v; localStorage.setItem(ICI, JSON.stringify(o)); } catch (_) {} };
    Z.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l31-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Z.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    Z.setup = (form, key) => {
        const saved = Z.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l31-color]').forEach(sl => { const n = sl.dataset.l31Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { if (Z.ro()) return; const o = {}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Z.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l31); form._l31 = setTimeout(save, 400); });
        return saved;
    };
    /** 📐 un dessin → l'atelier de mise en page (ses textes deviennent des blocs modifiables) ; size : {w, h} en mm */
    Z.layout = async (T, name, svg, size = {}) => { if (!svg) return; const s = await H().inline(svg); return T.toLayout(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), size); };
    Z.LAND = {w: 297, h: 210};
    /** la barre visible sous un dessin : 📐 (le même que celui du ⋯ de l'en-tête, page._trLayout) et des liens */
    Z.bar = (extra = '') => `<div class="h-l31-bar h-tr-noprint">${Z.ro() ? '' : `<button type="button" class="button secondary" data-l31-layout>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>`}${extra}</div>`;
    Z.openBtn = (key, label) => `<button type="button" class="button secondary" data-l31-open="${esc(key)}">${esc(label)}</button>`;
    Z.kitBtn = () => Z.openBtn('kit-cousinade', i18n('🎪 Ouvrir le kit de la cousinade'));
    document.addEventListener('click', e => {
        const l = e.target.closest?.('[data-l31-layout]'); if (l) { const pg = l.closest('.h-tr-page'); if (typeof pg?._trLayout === 'function') Promise.resolve(pg._trLayout()).catch(err => A().toast(err?.message || String(err), 'error')); return; }
        const o = e.target.closest?.('[data-l31-open]'); if (o) ext.tresors?.open(o.dataset.l31Open);
    });
    /** une page de création : le formulaire, les feuilles (draw → {pages, land, title, name, html, after, layoutPage, layoutSvg, layoutSize}),
     *  🖨 (aperçu A4, ⤓ PDF), ⤓ SVG / PNG, 📐 (le dessin choisi, ou la 1re feuille) ; rend {form, out, redraw, last} */
    Z.creation = (host, T, o) => {
        css(); host.classList.add('h-l24');
        host.innerHTML = `${o.intro || ''}<form class="h-l21-panel h-l21-form h-tr-noprint" data-l21-form data-lc-nosubmit>${o.controls || ''}</form><div data-l31-out></div>`;
        const form = host.querySelector('[data-l21-form]'), out = host.querySelector('[data-l31-out]'); let last = null, busy = 0;
        const redraw = async () => { const my = ++busy; let r; try { r = await o.draw(form); } catch (err) { console.error(err); out.innerHTML = T.empty(i18n('Impossible de dessiner : {err}', {err: err.message || err}), {icon: '⛔'}); return; }
            if (my !== busy) return; last = r;
            if (!r || (!r.pages?.length && !r.html)) { out.innerHTML = r?.empty || T.empty(i18n('Rien à dessiner avec ces réglages.'), {icon: '🫙'}); return; }
            out.innerHTML = `${r.top || ''}${r.pages?.length ? `<div class="h-l31-sheets${r.one || r.pages.length === 1 ? ' is-one' : ''}" data-l31-sheets>${r.pages.map((p, i) => `<div class="h-l31-sheet" data-l21-page="${i}">${p}</div>`).join('')}</div>` : ''}${r.html || ''}${r.pages?.length ? Z.bar(o.barExtra || '') : ''}`;
            r.after?.(out, r); };
        form.addEventListener('change', e => { if (!e.target.closest?.('[data-l31-keep]')) redraw(); }); // [data-l31-keep] : une case à remplir avant ＋ (la redessiner l'effacerait)
        form.addEventListener('input', e => { if (e.target.closest?.('[data-l31-keep]')) return; if (e.target.matches('textarea,input[type=text],input[type=search],input:not([type]),input[type=number],input[type=date],input[type=time]')) { clearTimeout(form._t); form._t = setTimeout(redraw, 300); } else if (e.target.matches('input[type=range]')) redraw(); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); redraw(); });
        if (o.key) Z.setup(form, o.key);
        const name = e => `${H().slug(last?.name || last?.title || 'tresor')}${e}`;
        const layout = async () => { const r = last; if (!r?.pages?.length) return; return Z.layout(T, r.title || '', r.layoutSvg || r.pages[r.layoutPage || 0], r.layoutSize || (r.land ? Z.LAND : {})); };
        T.actions(host, {primary: o.primary, more: o.more,
            print: o.print || {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (last?.pages?.length) H().print(last.title || '', last.printPages || last.pages, !!last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (last?.pages?.[0] ? H().inline(last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (last?.pages?.[0] ? T.svgPng(await H().inline(last.pages[0]), 2400) : null)}, ...(o.exports || [])],
            layout, media: o.noMedia || Z.ro() ? null : true});
        setTimeout(redraw, 0);
        return {form, out, redraw, get last() { return last; }};
    };
    /** des onglets dans un trésor (aussi pour ceux qui existaient déjà : le 1er onglet est leur page d'avant) ; tabs : [[clé, libellé, fn(sous-page)]] */
    Z.tabs = async (host, T, key, tabs, def) => {
        css(); const saved = Z.pref(key + '-onglet').tab; let cur = tabs.some(t => t[0] === saved) ? saved : def || tabs[0][0];
        host.innerHTML = `<div class="h-l31-tabs h-tr-noprint" role="tablist" data-l31-tabs="${esc(key)}">${tabs.map(([k, l]) => `<button type="button" role="tab" data-l31-tab="${esc(k)}" aria-selected="${k === cur}">${esc(l)}</button>`).join('')}</div><div data-l31-pane></div>`;
        let pane = host.querySelector('[data-l31-pane]');
        const show = async k => { cur = k; host.querySelectorAll(':scope > .h-l31-tabs [data-l31-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.l31Tab === k)));
            if (!Z.ro()) Z.setPref(key + '-onglet', {tab: k}); const fresh = document.createElement('div'); fresh.dataset.l31Pane = ''; fresh.dataset.l31Sub = k; pane.replaceWith(fresh); pane = fresh;
            const page = host.closest('.h-tr-page'); if (page) page._trLayout = null; await T.actions(host, {});
            try { await tabs.find(t => t[0] === k)[2](fresh); } catch (err) { console.error(err); fresh.innerHTML = T.empty(i18n('Impossible de dessiner : {err}', {err: err.message || err}), {icon: '⛔'}); } };
        host.querySelector(':scope > .h-l31-tabs').addEventListener('click', e => { const b = e.target.closest('[data-l31-tab]'); if (b && b.dataset.l31Tab !== cur) show(b.dataset.l31Tab); });
        await show(cur);
    };
    /** les morts sûrs qu'on peut montrer et faire jouer : une date de décès, ou une naissance de plus de 110 ans */
    Z.dead = p => H().play(p) && (!!p.dy || (!!p.by && p.by < yearNow() - 110));
    Z.deadList = tr => { const seen = new Set(); return tr.people.filter(p => { if (!Z.dead(p)) return false; const k = `${H().fold(p.name || '')}|${p.by || ''}|${p.dy || ''}`; if (seen.has(k)) return false; seen.add(k); return true; }); }; // (une même personne saisie deux fois : une seule carte)
    Z.first = p => String(p?.first || '').trim().split(/\s+/)[0] || '';
    Z.shuffle = (list, R = Math.random) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    Z.clean = (s, n = 60) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
    Z.lines = (s, max = 40, n = 80) => String(s || '').split('\n').map(l => Z.clean(l, n)).filter(Boolean).slice(0, max);
    let uid = 0; Z.uid = p => `l31${p || ''}${++uid}`;
    /** un portrait (ou une silhouette) dans un cadre carré ou rond */
    Z.face = (T, p, x, y, w, h, {round = false, ink = '#8a6b3a'} = {}) => { const r = H().r, u = T.portraitUrl(p), id = Z.uid('f'), clip = round ? `<defs><clipPath id="${id}"><ellipse cx="${r(x + w / 2)}" cy="${r(y + h / 2)}" rx="${r(w / 2)}" ry="${r(h / 2)}"/></clipPath></defs>` : '';
        const frame = round ? `<ellipse cx="${r(x + w / 2)}" cy="${r(y + h / 2)}" rx="${r(w / 2)}" ry="${r(h / 2)}" fill="none" stroke="#111" stroke-width="0.5"/>` : `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="none" stroke="#111" stroke-width="0.5"/>`;
        if (u) return `${clip}<image href="${esc(u)}" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" preserveAspectRatio="xMidYMid slice"${round ? ` clip-path="url(#${id})"` : ''}/>${frame}`;
        const cx = x + w / 2, s = Math.min(w, h);
        return `${clip}<g${round ? ` clip-path="url(#${id})"` : ''}><rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="#f1ece0"/><circle cx="${r(cx)}" cy="${r(y + h * 0.4)}" r="${r(s * 0.2)}" fill="${ink}" opacity="0.55"/><path d="M${r(cx - s * 0.36)},${r(y + h)} Q${r(cx - s * 0.36)},${r(y + h * 0.66)} ${r(cx)},${r(y + h * 0.64)} Q${r(cx + s * 0.36)},${r(y + h * 0.66)} ${r(cx + s * 0.36)},${r(y + h)} Z" fill="${ink}" opacity="0.55"/></g>${frame}`; };
    /** des cartes (fonctions (x, y) → SVG) rangées sur des pages A4 */
    Z.sheet = (cards, cols, rows, w, h, {gap = 4, land = false, top = 0, head = ''} = {}) => { const PW = land ? 297 : 210, PH = land ? 210 : 297, per = cols * rows, pages = [];
        const ox = (PW - cols * w - (cols - 1) * gap) / 2, oy = top || (PH - rows * h - (rows - 1) * gap) / 2;
        for (let i = 0; i < cards.length; i += per) pages.push(H().a4(head + cards.slice(i, i + per).map((c, k) => c(H().r(ox + (k % cols) * (w + gap)), H().r(oy + Math.floor(k / cols) * (h + gap)))).join(''), land));
        return pages; };
    Z.cut = (x, y, w, h) => `<rect x="${H().r(x)}" y="${H().r(y)}" width="${H().r(w)}" height="${H().r(h)}" fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/>`;
    Z.title = (s, y = 18, size = 8, ink = '#111', x = 105) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${ink}">${H().x(s)}</text>`;
    Z.note = (s, y, x = 105, size = 3.4, w = 110) => H().lines(x, y, H().wrap(s, w).slice(0, 6), size, 1.3, `text-anchor="${x === 105 || x === 148.5 ? 'middle' : 'start'}" fill="#444"`);
    /** le grand format en feuilles A4 à assembler (les repères des grands gabarits, ext.L25) : la planche « comment assembler », puis les feuilles */
    Z.big = (inner, W, Hh, title, lines = []) => { const L = ext.L25; if (!L?.tiles) return [H().a4(`<svg x="10" y="10" width="190" height="277" viewBox="0 0 ${W} ${Hh}">${inner}</svg>`)];
        const {pages, cols, rows} = L.tiles(inner, W, Hh, {title}); return [L.planPage(inner, W, Hh, cols, rows, title, lines), ...pages]; };
    /** la taille (mm) qui donne juste cols × rows feuilles A4 (190 × 267 utiles, 10 mm de recouvrement) */
    Z.bigSize = (cols, rows) => ({W: cols * 180 + 10, H: rows * 257 + 10});
    Z.bigSvg = (inner, W, Hh) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${Hh}" width="${W}mm" height="${Hh}mm" font-family="Georgia,'Times New Roman',serif"><rect width="100%" height="100%" fill="#fff"/>${inner}</svg>`;
    /** 🥁 un roulement de tambour (le son est fabriqué ici, rien n'est téléchargé) */
    Z.drum = (secs = 2.2) => { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = Z._ac || (Z._ac = new AC()), n = ac.sampleRate * 0.06, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n / 5));
        const t0 = ac.currentTime + 0.02; let t = 0; while (t < secs) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = 0.15 + 0.5 * (t / secs); s.connect(g).connect(ac.destination); s.start(t0 + t); t += 0.055; }
        const s = ac.createBufferSource(), g = ac.createGain(), b2 = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d2 = b2.getChannelData(0); for (let i = 0; i < d2.length; i++) d2[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate / 4));
        s.buffer = b2; g.gain.value = 0.8; s.connect(g).connect(ac.destination); s.start(t0 + secs); } catch (_) {} };
    /** ⏱ un minuteur à l'écran → {start(secs, onEnd), stop(), left} */
    Z.timer = (el, onTick) => { let id = 0, end = 0; const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; onTick?.(left); if (!left) { clearInterval(id); id = 0; } };
        return {start(secs) { clearInterval(id); end = Date.now() + secs * 1000; tick(); id = setInterval(tick, 250); }, stop() { clearInterval(id); id = 0; }, get on() { return !!id; }}; };
    /** les métiers d'autrefois : un mot-clé du métier noté → la famille de métier (pour les rôles, le passe-tête…) */
    Z.occIs = (p, re) => re.test(H().fold(p?.occ || ''));
    Z.photoFile = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { const f = i.files?.[0]; if (!f) return res(null); const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(f); }; i.click(); });
    /** une photo réduite (data:), pour la garder sur cet ordinateur sans remplir la mémoire du navigateur */
    Z.shrink = (src, max = 480) => new Promise(res => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.82)); }; img.onerror = () => res(''); img.src = src; });
    /** ↶ Annuler : un élément retiré d'une liste gardée ici revient à sa place */
    Z.undo = (msg, restore) => { const a = A(); if (a?.undoToast) a.undoToast(msg, {undo: restore}); else a?.toast?.(msg); };

    /* ═════════ 🏅 1. Les Olympiades de la famille ═════════ */
    const EVENTS = [['🥄', N('Course à la cuillère')], ['🧢', N('Lancer de béret')], ['🧠', N('Quiz des ancêtres')], ['🪢', N('Tir à la corde')], ['🛍', N('Course en sac')]];
    const TEAM_COL = ['#c0392b', '#1f4e9a', '#1d6b35', '#b7791f', '#6a4c93', '#0e7c86'];
    /** les équipes : une par branche (les noms des grands-parents, puis des arrière-grands-parents) */
    Z.branches = (T, tr, n = 4) => { const st = T.start(tr), out = []; if (st) T.ancestors(tr, st.id, 4).forEach(a => { const p = tr.byId.get(a.id), l = String(p?.last || '').toUpperCase().trim(); if (a.gen >= 2 && l && !out.includes(l)) out.push(l); });
        if (out.length < n) Z.deadList(tr).forEach(p => { const l = String(p.last || '').toUpperCase().trim(); if (l && !out.includes(l)) out.push(l); });
        return out.slice(0, n); };
    Z.olymp = T => { const s = Z.ici('olympiades', null), today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        if (s && s.day === today && Array.isArray(s.teams) && Array.isArray(s.events)) return s; // gardés jusqu'au soir
        return {day: today, teams: s?.teams || [], events: s?.events?.length ? s.events : EVENTS.map(([ic, l]) => ({ic, l: i18n(l)})), scores: {}, players: ''}; };
    Z.olympTotals = s => s.teams.map((t, i) => ({t, i, n: s.events.reduce((a, e, k) => a + (Number(s.scores?.[k]?.[i]) || 0), 0), quiz: Number(s.scores?.[s.events.findIndex(e => e.ic === '🧠')]?.[i]) || 0}))
        .sort((a, b) => b.n - a.n || b.quiz - a.quiz || a.i - b.i);
    Z.podiumSvg = (s, ev, ink) => { const x = H().x, tot = Z.olympTotals(s), pos = [[148.5, 1, 70], [88, 2, 50], [209, 3, 36]];
        let g = Z.title(i18n('Le podium des Olympiades'), 24, 10, ink, 148.5) + `<text x="148.5" y="34" text-anchor="middle" font-size="5" fill="#555">${x(ev)}</text>`;
        pos.forEach(([cx, rank, h]) => { const t = tot[rank - 1]; if (!t) return; const y = 180 - h, c = TEAM_COL[t.i % TEAM_COL.length];
            g += `<rect x="${cx - 28}" y="${y}" width="56" height="${h}" fill="${rank === 1 ? '#f2c94c' : rank === 2 ? '#c9ced6' : '#d69a5c'}" stroke="#111" stroke-width="0.8"/><text x="${cx}" y="${y + 22}" text-anchor="middle" font-size="18" font-weight="800">${rank}</text>`;
            g += `<text x="${cx}" y="${y - 12}" text-anchor="middle" font-size="7" font-weight="800" fill="${c}">${x(t.t)}</text><text x="${cx}" y="${y - 4}" text-anchor="middle" font-size="5">${x(i18n('{n} points', {n: String(t.n)}))}</text>`; });
        g += `<line x1="40" y1="180" x2="257" y2="180" stroke="#111" stroke-width="1"/><text x="148.5" y="196" text-anchor="middle" font-size="4" fill="#555">${x(i18n('À afficher pendant la remise des médailles'))}</text>`;
        return H().a4(g, true); };
    Z.medalsSvg = (s, ev, ink) => { const x = H().x, tot = Z.olympTotals(s), list = [];
        tot.forEach((t, k) => list.push({t: t.t, rank: k + 1, sub: ''}));
        s.events.forEach((e, k) => { const best = s.teams.map((t, i) => ({t, n: Number(s.scores?.[k]?.[i]) || 0})).sort((a, b) => b.n - a.n)[0]; if (best && best.n > 0) list.push({t: best.t, rank: 0, sub: i18n('Bravo pour : {ev}', {ev: e.l})}); });
        return Z.sheet(list.map(m => (mx, my) => { const cx = mx + 30, cy = my + 32, col = m.rank === 1 ? '#f2c94c' : m.rank === 2 ? '#c9ced6' : m.rank === 3 ? '#d69a5c' : '#e8f0fb';
            return `<path d="M${cx - 8},${my} L${cx - 3},${cy - 26} M${cx + 8},${my} L${cx + 3},${cy - 26}" stroke="${ink}" stroke-width="2.4"/><circle cx="${cx}" cy="${cy}" r="27" fill="${col}" stroke="#111" stroke-width="0.6"/><circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="#111" stroke-width="0.3" stroke-dasharray="1 1"/><circle cx="${cx}" cy="${cy - 22}" r="1.6" fill="#fff" stroke="#111" stroke-width="0.3"/>
                <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="3.4" font-weight="700">${x(i18n('OLYMPIADES'))}</text><text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="${m.rank ? 9 : 6}" font-weight="800">${x(m.rank ? (m.rank === 1 ? i18n('1er') : m.rank === 2 ? i18n('2e') : i18n('{n}e', {n: String(m.rank)})) : '★')}</text>
                <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="3.4" font-weight="700">${x(String(m.t).slice(0, 16))}</text>${m.sub ? H().lines(cx, cy + 15, H().wrap(m.sub, 22).slice(0, 2), 2.4, 1.2, 'text-anchor="middle"') : `<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="2.6" fill="#555">${x(ev.slice(0, 28))}</text>`}`; }),
        3, 4, 60, 64, {gap: 6, head: Z.title(i18n('Les médailles à découper'), 12, 6) + Z.note(i18n('Couper le rond, percer le petit trou, passer un ruban.'), 18)}); };
    async function renderOlymp(host, T) {
        css(); const tr = await T.tree(), ro = Z.ro(); let s = Z.olymp(T);
        const br = Z.branches(T, tr, 4);
        if (!s.teams.length) s.teams = br.length >= 2 ? br : [i18n('Les Rouges'), i18n('Les Bleus'), i18n('Les Verts'), i18n('Les Jaunes')];
        const save = () => Z.setIci('olympiades', s), ink = '#1f4e9a';
        const ev = () => i18n('Cousinade {y}', {y: String(yearNow())});
        const quiz = () => { const R = T.rng(Number(s.day.replace(/\D/g, '')) || 1), out = []; Z.shuffle(Z.deadList(tr), R).forEach(p => { if (out.length >= 8) return; if (p.by) out.push([i18n('En quelle année est né(e) {name} ?', {name: T.name(p)}), String(p.by)]); else if (p.occ) out.push([i18n('Quel métier faisait {name} ?', {name: T.name(p)}), p.occ]); }); return out; };
        let minus = false;
        await Z.tabs(host, T, 'olympiades', [
            ['scores', i18n('Scores'), pane => {
                const draw = () => { const tot = Z.olympTotals(s), lead = tot[0];
                    pane.innerHTML = `<p class="h-l21-note">${esc(i18n('Des épreuves par équipes : un clic sur une case donne un point (en mode « −1 », il en retire un ; sur un téléphone, un appui long retire un point). Les scores sont gardés sur cet ordinateur jusqu’au soir. Ex æquo : le quiz départage.'))}</p>
                        ${ro ? '' : `<div class="h-l21-panel h-l21-form h-tr-noprint"><div><span class="pk-lab">${esc(i18n('Les équipes'))}</span>${H().seg('teams', [['branche', i18n('Une par branche')], ['hasard', i18n('Au hasard')]], s.mode || 'branche')}</div>
                            ${s.mode === 'hasard' ? `<label style="flex:1 1 100%">${esc(i18n('Les joueurs (un par ligne, jamais gardés)'))}<textarea name="players" rows="3" maxlength="2000" data-nosave data-ol-players></textarea></label><button type="button" class="button secondary" data-ol-deal>${esc(i18n('🎲 Former les équipes'))}</button>` : ''}
                            <div><span class="pk-lab">${esc(i18n('Un clic'))}</span>${H().seg('pm', [['plus', '＋1'], ['minus', '−1']], minus ? 'minus' : 'plus')}</div></div>`}
                        <div data-ol-deal-out></div>
                        <div class="h-l31-wrap"><table class="h-l31-table" data-ol-table><thead><tr><th>${esc(i18n('Épreuve'))}</th>${s.teams.map((t, i) => `<th style="color:${TEAM_COL[i % TEAM_COL.length]}" title="${esc(t)}">${esc(t.length > 9 ? t.slice(0, 4) + '.' : t)}</th>`).join('')}</tr></thead>
                        <tbody>${s.events.map((e, k) => `<tr><td>${esc(`${e.ic} ${e.l}`)}</td>${s.teams.map((t, i) => `<td><button type="button" data-ol-cell="${k}:${i}" ${ro ? 'disabled' : ''} aria-label="${esc(`${e.l} · ${t}`)}">${Number(s.scores?.[k]?.[i]) || 0}</button></td>`).join('')}</tr>`).join('')}</tbody>
                        <tfoot><tr><td>${esc(i18n('Total'))}</td>${s.teams.map((t, i) => `<td data-ol-total="${i}">${tot.find(x => x.i === i).n}</td>`).join('')}</tr></tfoot></table></div>
                        ${lead && lead.n ? `<p data-ol-lead>🏆 ${esc(i18n('En tête : {team} ({n} points)', {team: lead.t, n: String(lead.n)}))}</p>` : ''}
                        ${Z.bar(`${Z.kitBtn()}`)}`; };
                draw();
                const bump = (b, d) => { if (ro) return; const [k, i] = b.dataset.olCell.split(':').map(Number); s.scores[k] = s.scores[k] || {}; s.scores[k][i] = Math.max(0, (Number(s.scores[k][i]) || 0) + d); save(); draw(); };
                pane.addEventListener('click', e => { const c = e.target.closest('[data-ol-cell]'); if (c) { bump(c, minus ? -1 : 1); return; }
                    const sg = e.target.closest('[data-seg] [data-v]'); if (sg) { const name = sg.closest('[data-seg]').dataset.seg; if (name === 'pm') { minus = sg.dataset.v === 'minus'; draw(); }
                        if (name === 'teams') { s.mode = sg.dataset.v; if (s.mode === 'branche' && br.length >= 2) s.teams = br.slice(); save(); draw(); } }
                    if (e.target.closest('[data-ol-deal]')) { const pl = Z.lines(pane.querySelector('[data-ol-players]').value, 80, 40); if (pl.length < 2) { T.toast(i18n('Écris au moins deux joueurs.'), 'error'); return; }
                        s.teams = [i18n('Les Rouges'), i18n('Les Bleus'), i18n('Les Verts'), i18n('Les Jaunes')]; const sh = Z.shuffle(pl); save(); draw();
                        pane.querySelector('[data-ol-deal-out]').innerHTML = `<ul class="h-l31-list" data-ol-teams>${s.teams.map((t, i) => `<li><b style="color:${TEAM_COL[i]}">${esc(t)}</b><span>${esc(sh.filter((_, k) => k % 4 === i).join(', '))}</span></li>`).join('')}</ul>`; } });
                pane._olBump = bump; // ➖ clic droit sur une case : « Enlever un point » dans le menu de l'app (UI.ctxExtras, K14), plus de menu à part
                if (!window.__lcndaOlCtx && window.LCNDA_UI) { window.__lcndaOlCtx = true; (window.LCNDA_UI.ctxExtras = window.LCNDA_UI.ctxExtras || []).push(ev => { const c = ev.target?.closest?.('[data-ol-cell]'); if (!c || c.disabled) return []; let el = c; while (el && !el._olBump) el = el.parentElement; return el ? [{icon: '➖', label: i18n('Enlever un point'), run: () => el._olBump(c, -1)}] : []; }); }
                T.actions(host, {print: [{label: i18n('Le podium (A4 paysage)'), run: () => H().print(i18n('Le podium des Olympiades'), [Z.podiumSvg(s, ev(), ink)], true)}, {label: i18n('Les médailles à découper'), run: () => H().print(i18n('Les médailles'), Z.medalsSvg(s, ev(), ink))}],
                    layout: () => Z.layout(T, i18n('Le podium des Olympiades'), Z.podiumSvg(s, ev(), ink), Z.LAND)});
            }],
            ['epreuves', i18n('Épreuves'), pane => {
                const draw = () => { const q = quiz();
                    pane.innerHTML = `<p class="h-l21-note">${esc(i18n('Un mélange de jeux d’autrefois et d’épreuves tirées de l’arbre. Ajoute les tiennes ; 🗑 retire une épreuve (↶ Annuler la rend).'))}</p>
                        <ul class="h-l31-list" data-ol-events>${s.events.map((e, k) => `<li><span>${esc(`${e.ic} ${e.l}`)}</span>${ro ? '' : `<button type="button" class="button small secondary" data-ol-del="${k}" aria-label="${esc(i18n('Retirer {x}', {x: e.l}))}">🗑</button>`}</li>`).join('')}</ul>
                        ${ro ? '' : `<form class="h-l31-add" data-ol-add data-lc-nosubmit><input name="l" maxlength="40" placeholder="${esc(i18n('ex. Course de brouettes'))}" aria-label="${esc(i18n('Une épreuve'))}"><button type="submit" class="button">${esc(i18n('＋ Une épreuve'))}</button></form>`}
                        ${q.length ? `<div class="h-l31-card" data-ol-quiz><h4>🧠 ${esc(i18n('Le quiz des ancêtres'))}</h4><ol>${q.map(([a, b]) => `<li>${esc(a)} <span class="h-l31-muted">→ ${esc(b)}</span></li>`).join('')}</ol></div>` : ''}`; };
                draw();
                pane.addEventListener('click', e => { const d = e.target.closest('[data-ol-del]'); if (!d || ro) return; const k = Number(d.dataset.olDel), gone = s.events[k], sc = s.scores; s.events.splice(k, 1);
                    const ns = {}; Object.keys(sc).forEach(j => { const jj = Number(j); if (jj < k) ns[jj] = sc[j]; else if (jj > k) ns[jj - 1] = sc[j]; }); s.scores = ns; save(); draw();
                    Z.undo(i18n('« {x} » retirée.', {x: gone.l}), () => { s.events.splice(k, 0, gone); s.scores = sc; save(); draw(); }); });
                pane.addEventListener('submit', e => { const f = e.target.closest('[data-ol-add]'); if (!f) return; const l = Z.clean(f.elements.l.value, 40); if (!l) return; s.events.push({ic: '⭐', l}); save(); draw(); });
                T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const q = quiz(); H().print(i18n('Les épreuves'), ext.L27b.textPages(i18n('Les épreuves des Olympiades'), [...s.events.map(e => ({t: 'h', s: `${e.ic} ${e.l}`})), ...(q.length ? [{t: 'h', s: i18n('Le quiz des ancêtres')}, ...q.map(([a, b], k) => ({t: 'p', s: `${k + 1}. ${a} → ${b}`}))] : [])])); }}});
            }],
            ['podium', i18n('Podium'), pane => { pane.innerHTML = `<div class="h-l31-sheets is-one"><div class="h-l31-sheet" data-ol-podium>${Z.podiumSvg(s, ev(), ink)}</div></div>${Z.bar(Z.kitBtn())}`;
                T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('Le podium des Olympiades'), [Z.podiumSvg(s, ev(), ink)], true)}, layout: () => Z.layout(T, i18n('Le podium des Olympiades'), Z.podiumSvg(s, ev(), ink), Z.LAND)}); }],
            ['medailles', i18n('Médailles'), pane => { const pages = Z.medalsSvg(s, ev(), ink); pane.innerHTML = `<div class="h-l31-sheets">${pages.map(p => `<div class="h-l31-sheet" data-ol-medals>${p}</div>`).join('')}</div>${Z.bar()}`;
                T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('Les médailles'), Z.medalsSvg(s, ev(), ink))}, layout: () => Z.layout(T, i18n('Les médailles'), Z.medalsSvg(s, ev(), ink)[0])}); }]]);
    }
    F.push({key: 'olympiades', group: 'jouer', icon: '🏅', title: 'Les Olympiades de la famille', desc: 'Des épreuves par équipes, les points à l’écran, un podium et des médailles à imprimer avec le nom de l’équipe.', render: renderOlymp});
    ext.tresorRelated.olympiades = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')], [i18n('🏅 Les trophées rigolos de la cousinade'), () => ext.tresors.open('trophees')]];

    /* ═════════ 🏆 2. La remise des prix (un onglet des 🏅 trophées rigolos) ═════════ */
    const PRIZES = [[N('Le plus long voyage pour venir'), N('Venu de très loin, avec des enfants et un gâteau intact…')], [N('Le roi ou la reine de la sieste'), N('Il ou elle a dormi pendant le quiz, et même pendant le dessert…')],
        [N('La plus belle tarte'), N('Une pâte dorée, des fruits bien rangés : le jury a tout goûté, deux fois.')], [N('La palme de l’ancêtre le mieux connu'), N('Il ou elle sait tout sur les arrière-grands-parents, dates comprises.')],
        [N('Le plus beau rire'), N('On l’a entendu depuis le parking.')], [N('Le champion des photos'), N('Pas une seule photo floue, ou presque.')]];
    Z.awards = async (host, T) => {
        css(); host.classList.add('h-l24'); const ro = Z.kiosk(); let drawn = [], cur = -1;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le déroulé de la remise des prix, à lire au micro : l’ordre d’appel, la phrase du présentateur, le tirage au sort et le roulement de tambour joué à l’écran. Les prénoms tapés ici ne sont gardés nulle part (comme les diplômes).'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-aw-form data-lc-nosubmit><label style="flex:1 1 100%">${esc(i18n('Les prix (une ligne : le prix = le prénom ; sans prénom, il est tiré au sort)'))}<textarea name="list" rows="5" maxlength="2000" data-nosave>${esc(PRIZES.map(([p]) => `${i18n(p)} = `).join('\n'))}</textarea></label>
                ${ro ? '' : `<label style="flex:1 1 100%">${esc(i18n('Les participants pour le tirage au sort (un par ligne)'))}<textarea name="who" rows="2" maxlength="1500" data-nosave></textarea></label>`}</form>
            <div class="h-l31-card"><h4>${esc(i18n('Le déroulé (à lire au micro)'))}</h4><ol class="h-l31-list" data-aw-list></ol>
                <div class="h-l31-bar"><button type="button" class="button" data-aw-next>${esc(i18n('🎲 Tirer le prochain prix'))}</button><button type="button" class="button secondary" data-aw-drum>${esc(i18n('🥁 Roulement de tambour'))}</button></div><p class="h-l31-q" data-aw-say aria-live="polite"></p></div>
            <div class="h-l31-sheets is-one" data-aw-sheets></div>${Z.bar()}`;
        const form = host.querySelector('[data-aw-form]'), list = host.querySelector('[data-aw-list]');
        const phrase = t => { const k = PRIZES.findIndex(([p]) => i18n(p) === t); return k >= 0 ? i18n(PRIZES[k][1]) : i18n('Un prix bien mérité, applaudi par toute la famille.'); };
        const rows = () => Z.lines(form.elements.list.value, 30, 80).map(l => { const [t, ...w] = l.split('='); return {t: Z.clean(t, 60), w: Z.clean(w.join('='), 40)}; }).filter(r => r.t);
        const winner = r => { if (r.w) return r.w; const pool = Z.lines(form.elements.who?.value || '', 80, 40); return pool.length ? pool[Math.floor(Math.random() * pool.length)] : i18n('tiré au sort'); };
        const sheets = () => { const rs = rows(); return Z.sheet(rs.map((r, k) => (x, y) => `<rect x="${x}" y="${y}" width="90" height="60" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${x + 5}" y="${y + 9}" font-size="4" font-weight="700" fill="#b3261e">${H().x(i18n('Prix {n}', {n: String(k + 1)}))} — ${H().x(r.t.slice(0, 34))}</text>${H().lines(x + 5, y + 18, H().wrap(`« ${phrase(r.t)} »`, 42).slice(0, 5), 3.6, 1.35, 'font-style="italic"')}<text x="${x + 5}" y="${y + 53}" font-size="3.6">${H().x(i18n('… est attribué à : {w}', {w: r.w || '________'}))}</text>`), 2, 4, 90, 60, {gap: 6, head: Z.title(i18n('Les fiches du présentateur'), 14, 6)}); };
        const draw = () => { const rs = rows(); list.innerHTML = rs.map((r, k) => `<li class="${k === cur ? 'is-on' : ''}" data-aw="${k}">🥁 <span>${esc(r.t)}</span><b>${esc(drawn[k] || r.w || '…')}</b></li>`).join(''); host.querySelector('[data-aw-sheets]').innerHTML = sheets().map(p => `<div class="h-l31-sheet">${p}</div>`).join(''); };
        form.addEventListener('input', () => { clearTimeout(form._t); form._t = setTimeout(() => { drawn = []; cur = -1; draw(); }, 300); });
        host.addEventListener('click', e => {
            if (e.target.closest('[data-aw-drum]')) Z.drum();
            if (e.target.closest('[data-aw-next]')) { const rs = rows(), left = rs.map((_, k) => k).filter(k => !drawn[k]); if (!left.length) { T.toast(i18n('Tous les prix sont remis. Bravo à tous !'), 'success'); return; }
                cur = left[0]; Z.drum(); const r = rs[cur]; drawn[cur] = winner(r); draw();
                host.querySelector('[data-aw-say]').textContent = `« ${i18n('Le prix « {p} » est attribué à…', {p: r.t})} » ${drawn[cur]} !`; }
        });
        draw();
        const title = () => i18n('Les fiches du présentateur');
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('🖨 Imprimer les fiches'), run: () => H().print(title(), sheets())}, layout: () => Z.layout(T, title(), sheets()[0])});
    };

    /* ═════════ 🥫 3. Le chamboule-tout des ancêtres ═════════ */
    const CANS = {c400: {w: 236, h: 72, l: N('Conserve 400 g (Ø 7,5 cm)')}, c800: {w: 314, h: 100, l: N('Conserve 800 g (Ø 10 cm)')}, gob: {w: 220, h: 80, l: N('Gobelet carton')}};
    async function renderChamboule(host, T) {
        css(); const tr = await T.tree(), pool = Z.deadList(tr).sort((a, b) => (a.by || 9999) - (b.by || 9999));
        if (pool.length < 3) { host.innerHTML = T.empty(i18n('Il faut au moins trois ancêtres disparus dans l’arbre.'), {icon: '🥫'}); return; }
        let c = null; c = Z.creation(host, T, {key: 'chamboule-tout', intro: `<p class="h-l21-note">${esc(i18n('Des bandes à enrouler autour des boîtes de conserve : un portrait d’ancêtre (sans photo, la silhouette), son prénom et ses points. Plus l’ancêtre est vieux, plus il rapporte : on apprend qui est le plus ancien.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les boîtes'))}</span>${H().seg('can', Object.entries(CANS).map(([k, c]) => [k, i18n(c.l)]), 'c400')}</div>
                <div><span class="pk-lab">${esc(i18n('Combien'))}</span>${H().seg('n', [['10', i18n('10 boîtes (4-3-2-1)')], ['6', i18n('6 boîtes (3-2-1)')]], '10')}</div>
                <div><span class="pk-lab">${esc(i18n('Les points'))}</span>${H().seg('pts', [['age', i18n('Plus l’ancêtre est vieux, plus il rapporte')], ['egal', i18n('Tous à 10')]], 'age')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#b3261e')}`,
            draw: form => { const c = CANS[H().segVal(form, 'can')] || CANS.c400, n = Number(H().segVal(form, 'n')) || 10, eq = H().segVal(form, 'pts') === 'egal', ink = Z.color(form, 'ink', '#b3261e'), x = H().x;
                const pick = pool.slice(0, n), pts = p => (eq ? 10 : 10 * (n - pick.indexOf(p))), half = c.w > 270, bw = half ? c.w / 2 + 8 : c.w + 8;
                const band = (p, part) => (bx, by) => { let s = `<rect x="${bx}" y="${by}" width="${bw}" height="${c.h}" fill="#fff" stroke="#111" stroke-width="0.4"/><rect x="${bx}" y="${by}" width="${bw}" height="6" fill="${ink}"/><rect x="${bx}" y="${by + c.h - 6}" width="${bw}" height="6" fill="${ink}"/><rect x="${bx + bw - 8}" y="${by}" width="8" height="${c.h}" fill="#eee"/><text x="${bx + bw - 4}" y="${by + c.h / 2}" text-anchor="middle" font-size="2.4" fill="#777" transform="rotate(90 ${bx + bw - 4} ${by + c.h / 2})">${x(i18n('coller'))}</text>`;
                    const fw = c.h - 20; for (let k = 0; k < (half ? 1 : 2); k++) { const ox = bx + 10 + k * (c.w / 2); s += Z.face(T, p, ox, by + 10, fw * 0.8, fw); s += `<text x="${H().r(ox + fw * 0.8 + 6)}" y="${by + c.h / 2 - 2}" font-size="${H().r(c.h / 7)}" font-weight="700">${x(Z.first(p) || T.name(p))}</text><text x="${H().r(ox + fw * 0.8 + 6)}" y="${by + c.h / 2 + 7}" font-size="4">${x(`${String(p.last || '').toUpperCase()} · ${T.life(p)}`)}</text><text x="${H().r(ox + fw * 0.8 + 6)}" y="${by + c.h - 12}" font-size="${H().r(c.h / 5)}" font-weight="800" fill="${ink}">${pts(p)}</text>`; }
                    if (half) s += `<text x="${bx + 4}" y="${by + c.h - 8}" font-size="2.6" fill="#777">${x(i18n('moitié {n} sur 2', {n: String(part)}))}</text>`; return s; };
                const cards = pick.flatMap(p => (half ? [band(p, 1), band(p, 2)] : [band(p, 1)])), per = Math.max(1, Math.floor(190 / (c.h + 6)));
                const pages = Z.sheet(cards, 1, per, bw, c.h, {gap: 6, land: true, head: Z.title(i18n('Le chamboule-tout des ancêtres'), 9, 5, '#111', 148.5)});
                const rowsP = n === 10 ? [4, 3, 2, 1] : [3, 2, 1]; let py = '', i0 = 0;
                rowsP.forEach((m, r) => { const y = 150 - r * 24; for (let k = 0; k < m; k++) { const p = pick[i0 + k]; if (!p) continue; const cx = 105 + (k - (m - 1) / 2) * 30; py += `<rect x="${cx - 13}" y="${y}" width="26" height="22" fill="#f6efe2" stroke="#111" stroke-width="0.5"/><text x="${cx}" y="${y + 9}" text-anchor="middle" font-size="3.6">${x(Z.first(p))}</text><text x="${cx}" y="${y + 17}" text-anchor="middle" font-size="5" font-weight="800" fill="${ink}">${pts(p)}</text>`; } i0 += m; });
                const score = H().a4(`${Z.title(i18n('La pyramide'), 20, 8)}${py}<line x1="30" y1="172" x2="180" y2="172" stroke="#111"/>${Z.title(i18n('La feuille des scores'), 190, 7)}${Z.note(i18n('3 balles par joueur, à 3 mètres : on additionne les points des boîtes tombées.'), 198)}
                    ${Array.from({length: 10}, (_, k) => `<rect x="20" y="${206 + k * 8}" width="110" height="8" fill="none" stroke="#111" stroke-width="0.3"/><rect x="130" y="${206 + k * 8}" width="60" height="8" fill="none" stroke="#111" stroke-width="0.3"/>`).join('')}<text x="22" y="203" font-size="3.4" font-weight="700">${x(i18n('Joueur'))}</text><text x="132" y="203" font-size="3.4" font-weight="700">${x(SENS('Points', 'points'))}</text>`);
                return {pages: [...pages, score], printPages: pages, scorePage: score, land: true, title: i18n('Le chamboule-tout des ancêtres'), name: 'chamboule-tout'}; },
            print: [{label: i18n('🖨 Imprimer les bandes'), attrs: 'data-l21-print', run: () => { const r = c?.last; if (r) H().print(r.title, r.printPages, true); }}, {label: i18n('La pyramide et la feuille des scores'), run: () => { const r = c?.last; if (r) H().print(r.title, [r.scorePage]); }}]});
    }
    F.push({key: 'chamboule-tout', group: 'jouer', icon: '🥫', title: 'Le chamboule-tout des ancêtres', desc: 'Des bandes à enrouler autour des boîtes de conserve : un portrait d’ancêtre, son prénom et des points. La pyramide et la feuille des scores.', render: renderChamboule});
    ext.tresorRelated['chamboule-tout'] = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];
    /* ═════════ 📸 4. Le panneau passe-tête d'autrefois ═════════ */
    const PT = {mariee: {l: N('La mariée de 1900'), f: true, era: '1900', col: '#ffffff'}, facteur: {l: N('Le facteur à vélo'), f: false, era: '1900', col: '#2a4d8f'},
        lavandiere: {l: N('La lavandière'), f: true, era: '1850', col: '#6d8fb3'}, boulanger: {l: N('Le boulanger'), f: false, era: '1900', col: '#f4efe6'}};
    const PT_RE = [[/boulang|patiss|meunier|minotier/, 'boulanger'], [/lavand|blanchiss|laveuse|repasseuse|couturi|lingere/, 'lavandiere'], [/facteur|postier|courrier|messager|cocher/, 'facteur']];
    /** le métier le plus fréquent de l'arbre (ancêtres disparus) → {occ, n, kind} */
    Z.topOcc = tr => { const c = new Map(); Z.deadList(tr).forEach(p => { const o = String(p.occ || '').trim().toLowerCase(); if (o) c.set(o, (c.get(o) || 0) + 1); }); const [occ, n] = [...c].sort((a, b) => b[1] - a[1])[0] || ['', 0];
        const kind = (PT_RE.find(([re]) => re.test(H().fold(occ))) || [])[1] || 'boulanger'; return {occ, n, kind}; };
    /** le personnage (les habits de « Habiller l'ancêtre », ext.L21 clothes), à l'échelle k, la tête remplacée par le trou du visage */
    Z.costume = (kind, ox, oy, k, col, hole) => { const c = PT[kind] || PT.boulanger, cl = H().clothes(c.f, c.era), r = H().r, st = `stroke="#111" stroke-width="${r(0.6 / k * 2)}"`, fill = {Robe: col, Chemise: kind === 'boulanger' ? '#ffffff' : '#f2efe8', Blouse: col, Gilet: col, Tablier: kind === 'mariee' ? '#ffffff' : '#f6f1e2', 'Châle': '#c9a27e', Pantalon: kind === 'facteur' ? '#1f2f55' : '#6b5a48', Sabots: '#6b4a2a', Souliers: '#222'};
        let s = `<g transform="translate(${r(ox)} ${r(oy)}) scale(${r(k)})"><path d="M22 28 L38 28 L40 34 L52 62 L46 64 L40 46 L40 80 L44 146 L34 146 L31 96 L29 96 L26 146 L16 146 L20 80 L20 46 L14 64 L8 62 L20 34 Z" fill="#fbe3cf" ${st}/>`;
        cl.filter(x => !/Coiffe|Chapeau|Casquette|Béret/.test(x.name)).forEach(x => { s += `<path d="${x.d}" fill="${fill[x.name] || col}" ${st}/>`; });
        if (kind === 'mariee') s += `<path d="M14 10 Q30 -6 46 10 L58 110 Q30 120 2 110 Z" fill="#ffffff" fill-opacity="0.55" ${st}/><g ${st}>${[[24, 62], [30, 58], [36, 62], [30, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#f3c6c0"/>`).join('')}</g>`;
        if (kind === 'facteur') s += `<rect x="40" y="56" width="16" height="12" fill="#7a4a24" ${st}/><path d="M16 12 Q30 2 44 12 L54 14 L16 14 Z" fill="${col}" ${st}/><circle cx="6" cy="150" r="16" fill="none" ${st}/><circle cx="58" cy="150" r="16" fill="none" ${st}/>`;
        if (kind === 'lavandiere') s += `<ellipse cx="54" cy="96" rx="14" ry="8" fill="#c9a27e" ${st}/><path d="M42 92 Q54 84 66 92" fill="#ffffff" ${st}/><path d="M14 14 Q30 0 46 14 L46 22 Q30 16 14 22 Z" fill="#ffffff" ${st}/>`;
        if (kind === 'boulanger') s += `<path d="M18 8 Q16 -6 24 -4 Q30 -12 36 -4 Q44 -6 42 8 Z" fill="#ffffff" ${st}/><ellipse cx="50" cy="70" rx="4" ry="22" fill="#d9a35b" ${st} transform="rotate(-20 50 70)"/>`;
        s += `</g>`; const hx = ox + 30 * k, hy = oy + 16 * k;
        return s + `<ellipse cx="${r(hx)}" cy="${r(hy)}" rx="${r(hole[0] + 12)}" ry="${r(hole[1] + 12)}" fill="#fbe3cf" stroke="#111" stroke-width="1.2"/><ellipse cx="${r(hx)}" cy="${r(hy)}" rx="${hole[0]}" ry="${hole[1]}" fill="#ffffff" stroke="#111" stroke-width="1.4" stroke-dasharray="8 5"/><text x="${r(hx)}" y="${r(hy + 6)}" text-anchor="middle" font-size="16" fill="#999" font-family="system-ui,sans-serif">✂ ${H().x(i18n('découper'))}</text>`; };
    async function renderPasseTete(host, T) {
        css(); const tr = await T.tree(), top = Z.topOcc(tr);
        let c = null; c = Z.creation(host, T, {key: 'passe-tete', intro: `<p class="h-l21-note">${esc(i18n('Une silhouette d’époque avec un trou pour le visage, en grand : imprimée en feuilles A4 à assembler sur un carton. Les costumes viennent du même jeu de dessins que « Habiller l’ancêtre ». Le cadre photo géant, lui, encadre tout le monde.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le personnage'))}</span>${H().seg('who', [['metier', top.occ ? i18n('Le métier d’un ancêtre : {occ}', {occ: top.occ}) : i18n('Le métier d’un ancêtre…')], ...Object.entries(PT).map(([k, v]) => [k, i18n(v.l)])], top.occ ? 'metier' : 'mariee')}</div>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['3x4', i18n('3 × 4 feuilles (adulte)')], ['2x3', i18n('2 × 3 feuilles (enfant)')], ['4x5', i18n('4 × 5 feuilles')]], '3x4')}</div>${Z.colorSlot('ink', i18n('La couleur du costume'), '#2a4d8f')}`,
            draw: form => { const who = H().segVal(form, 'who') || 'mariee', kind = who === 'metier' ? top.kind : who, [cols, rows] = (H().segVal(form, 'size') || '3x4').split('x').map(Number), {W, H: Hh} = Z.bigSize(cols, rows);
                const label = who === 'metier' && top.occ ? top.occ.charAt(0).toUpperCase() + top.occ.slice(1) : i18n(PT[kind].l), col = kind === 'mariee' ? '#ffffff' : Z.color(form, 'ink', PT[kind].col);
                const k = Math.min((Hh - 160) / 170, (W - 40) / 66), ox = (W - 60 * k) / 2, oy = 60 + 4 * k, hole = cols <= 2 ? [62, 80] : [76, 98];
                const inner = `<rect width="${W}" height="${Hh * 0.62}" fill="#dbeaf6"/><rect y="${H().r(Hh * 0.62)}" width="${W}" height="${H().r(Hh * 0.38)}" fill="#cfe1b9"/>${Z.costume(kind, ox, oy, k, col, hole)}
                    <rect x="20" y="${Hh - 90}" width="${W - 40}" height="64" fill="#fffaf0" stroke="#111" stroke-width="1.2"/><text x="${W / 2}" y="${Hh - 48}" text-anchor="middle" font-size="34" font-weight="700">${H().x(label)}</text>`;
                const lines = [i18n('Imprimer « taille réelle » (sans ajustement).'), i18n('Couper la marge grise, aligner les croix, scotcher au dos.'), i18n('Coller sur un carton de déménagement, découper le visage.'), i18n('Chaque feuille porte son nom (A1, A2…) : la planche montre où elle va.')];
                const all = Z.big(inner, W, Hh, label, lines), full = Z.bigSvg(inner, W, Hh);
                return {pages: [all[0], full], printPages: all, title: label, name: 'passe-tete', full, layoutSvg: full, layoutSize: {w: W, h: Hh}, html: `<p class="h-l31-muted" data-pt-count>${esc(i18n('{n} feuilles A4 à assembler ({c} × {r}), soit {w} × {h} cm.', {n: String(all.length - 1), c: String(cols), r: String(rows), w: String(Math.round(W / 10)), h: String(Math.round(Hh / 10))}))}</p>`}; },
            print: {attrs: 'data-l21-print', title: i18n('La planche d’assemblage et les feuilles'), run: () => { const r = c?.last; if (r) H().print(r.title, r.printPages); }},
            exports: [{icon: '⬇', label: i18n('Une seule image (PNG) pour un imprimeur'), name: 'passe-tete.png', make: async () => (c?.last?.full ? T.svgPng(c.last.full, 4000) : null)}]});
    }
    F.push({key: 'passe-tete', group: 'creer', icon: '📸', title: 'Le panneau passe-tête d’autrefois', desc: 'Une silhouette d’époque avec un trou pour le visage, en grand, imprimée en plusieurs A4 à assembler sur un carton.', render: renderPasseTete});
    ext.tresorRelated['passe-tete'] = [[i18n('🖼 Le cadre photo géant de la cousinade'), () => ext.tresors.open('cadre-photo')], [i18n('👗 Habiller l’ancêtre'), () => ext.tresors.open('habiller-ancetre')]];

    /* ═════════ 🎭 5. Le spectacle des enfants ═════════ */
    async function renderShow(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk(), songs = await T.api('tresor_memories', {kind: 'song'}).then(r => r.items || []).catch(() => []);
        const anc = Z.deadList(tr).filter(p => p.gender === 'female')[0] || Z.deadList(tr)[0];
        let c = null; c = Z.creation(host, T, {key: 'spectacle-enfants', noMedia: true, intro: `<p class="h-l21-note">${esc(i18n('L’affiche et le programme du spectacle donné par les enfants, à la cousinade ou à Noël (sur la même feuille, recto verso). Les prénoms des enfants sont tapés ici et ne sont gardés nulle part.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Le grand show du grenier'))}"></label><label>${esc(i18n('Quand'))}<input name="when" maxlength="30" value="${esc(i18n('CE SOIR · 17 H'))}"></label>
                <label>${esc(i18n('Le sous-titre'))}<input name="sub" maxlength="90" value="${esc(i18n('Chansons · tours de magie · une petite pièce'))}"></label><label>${esc(i18n('L’entrée'))}<input name="entry" maxlength="40" value="${esc(i18n('Entrée : un applaudissement'))}"></label>
                ${ro ? '' : `<label style="flex:1 1 100%">${esc(i18n('Les numéros (un par ligne : le numéro — les prénoms ; jamais gardés)'))}<textarea name="acts" rows="5" maxlength="2000" data-nosave>${esc([`🎵 ${i18n('Une chanson du carnet de la famille')} — `, `🎩 ${i18n('Le tour de magie des âges')} — `, `🎭 ${anc ? i18n('« {name} au temps d’autrefois » (pièce en 3 scènes)', {name: Z.first(anc)}) : i18n('Une petite pièce en 3 scènes')} — ${i18n('tous')}`, `🙇 ${i18n('Le salut')}`].join('\n'))}</textarea></label>
                <div class="h-l31-bar" style="flex:1 1 100%;margin:0">${songs.length ? `<button type="button" class="button small secondary" data-sh-song>${esc(i18n('＋ Une chanson du carnet'))}</button>` : ''}<button type="button" class="button small secondary" data-sh-add="magie-ages">${esc(i18n('🔮 Le tour de magie des âges'))}</button><button type="button" class="button small secondary" data-sh-add="theatre-papier">${esc(i18n('🎭 Le théâtre de papier'))}</button></div>`}
                <div><span class="pk-lab">${esc(i18n('Le format'))}</span>${H().seg('fmt', [['a4', i18n('Affiche + programme en A4 recto verso')], ['a6', i18n('Programme en petites cartes A6')]], 'a4')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#b3261e')}${Z.colorSlot('bg', i18n('Le fond'), '#fff4d6')}`,
            draw: form => { const v = k => Z.clean(form.elements[k]?.value, 90), ink = Z.color(form, 'ink', '#b3261e'), bg = Z.color(form, 'bg', '#fff4d6'), x = H().x, acts = Z.lines(form.elements.acts?.value || '', 14, 90);
                let a = `<rect x="8" y="8" width="194" height="281" fill="${bg}" stroke="${ink}" stroke-width="2"/><rect x="14" y="14" width="182" height="269" fill="none" stroke="${ink}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
                for (let i = 0; i < 9; i++) a += `<path d="M${14 + i * 22},14 q11,16 22,0" fill="${i % 2 ? ink : '#f2c94c'}" stroke="#111" stroke-width="0.3"/>`;
                a += `<text x="105" y="70" text-anchor="middle" font-size="12" font-weight="800" fill="${ink}">${x(v('when'))}</text>${H().lines(105, 110, H().wrap(v('title'), 16).slice(0, 3), 20, 1.1, `text-anchor="middle" font-weight="800"`)}`;
                a += H().lines(105, 190, H().wrap(v('sub'), 42).slice(0, 3), 6, 1.3, 'text-anchor="middle" font-style="italic"') + `<text x="105" y="250" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(v('entry'))}</text>`;
                const prog = (w, sc) => acts.map((l, i) => H().lines(20 * sc, (50 + i * 22) * sc, H().wrap(`${i + 1}. ${l}`, Math.round(w)).slice(0, 2), 6 * sc, 1.3)).join('');
                const p2 = H().a4(`<rect x="8" y="8" width="194" height="281" fill="#fff" stroke="${ink}" stroke-width="2"/>${Z.title(i18n('Le programme'), 32, 11, ink)}${prog(52, 1)}<text x="105" y="280" text-anchor="middle" font-size="4" fill="#555">${x(v('title'))} · ${x(v('when'))}</text>`);
                const fmt = H().segVal(form, 'fmt') || 'a4', a6 = fmt === 'a6' ? Z.sheet(Array.from({length: 4}, () => (cx, cy) => `<rect x="${cx}" y="${cy}" width="95" height="135" fill="#fff" stroke="${ink}" stroke-width="0.8"/><text x="${cx + 47.5}" y="${cy + 14}" text-anchor="middle" font-size="6" font-weight="700" fill="${ink}">${x(i18n('Le programme'))}</text>${acts.slice(0, 9).map((l, i) => H().lines(cx + 6, cy + 26 + i * 12, H().wrap(`${i + 1}. ${l}`, 36).slice(0, 2), 3.4, 1.25)).join('')}`), 2, 2, 95, 135, {gap: 4}) : [p2];
                return {pages: [H().a4(a), ...a6], title: v('title') || i18n('Le spectacle des enfants'), name: 'spectacle-enfants'}; }});
        host.addEventListener('click', e => { const ta = c.form.elements.acts; if (!ta) return;
            if (e.target.closest('[data-sh-song]')) { const s = songs[Math.floor(Math.random() * songs.length)]; ta.value = `${ta.value.trim()}\n🎵 ${Z.clean(s?.title, 60)} — `.trim(); c.redraw(); }
            const b = e.target.closest('[data-sh-add]'); if (b) { if (e.shiftKey) { ext.tresors.open(b.dataset.shAdd); return; } ta.value = `${ta.value.trim()}\n${b.textContent.trim()} — `.trim(); c.redraw(); } });
    }
    F.push({key: 'spectacle-enfants', group: 'creer', icon: '🎭', title: 'Le spectacle des enfants', desc: 'L’affiche et le programme du spectacle donné par les enfants à la cousinade ou à Noël.', render: renderShow});
    ext.tresorRelated['spectacle-enfants'] = [[i18n('🎶 Les chansons de la famille'), () => ext.tresors.open('chansons')], [i18n('🔮 Le tour de magie des âges'), () => ext.tresors.open('magie-ages')], [i18n('🎭 Le théâtre de papier'), () => ext.tresors.open('theatre-papier')]];

    /* ═════════ 🐺 6. La veillée des rôles cachés ═════════ */
    const ROLES = {loup: {ic: '🐺', l: N('Le loup des bois'), d: N('Chaque nuit, avec les autres loups, il choisit une maison à visiter.'), re: null},
        sage: {ic: '🩺', l: N('La sage-femme'), d: N('Chaque nuit, elle protège un joueur.'), re: /sage.femme|accouch|matrone|infirmi/, f: true},
        garde: {ic: '🔎', l: N('Le garde champêtre'), d: N('Une fois dans la partie, il regarde une carte en secret.'), re: /garde|gendarme|champetre/, f: false},
        crieur: {ic: '📯', l: N('Le crieur public'), d: N('Il parle en premier au conseil du village.'), re: /crieur|tambour|facteur|instituteur/, f: false},
        vil: {ic: '🌾', l: N('Un villageois'), d: N('Il vote au conseil pour trouver le loup.'), re: null}};
    const VIL = [[N('Le meunier'), /meunier|minotier/], [N('La lavandière'), /lavand|blanchiss/], [N('Le forgeron'), /forgeron|marechal/], [N('Le boulanger'), /boulang/], [N('La couturière'), /couturi|tailleu/], [N('Le cultivateur'), /cultiv|laboureur|agricult|fermier/], [N('L’institutrice'), /institut/], [N('Le charpentier'), /charpent|menuisier/]];
    Z.roles = (T, tr, n, seed) => { const R = T.rng(seed), pool = Z.shuffle(Z.deadList(tr), R), used = new Set(), take = (re, f) => { let p = re ? pool.find(q => !used.has(q.id) && Z.occIs(q, re)) : null; if (!p) p = pool.find(q => !used.has(q.id) && (f === undefined || (q.gender === 'female') === f)); if (p) used.add(p.id); return p || null; };
        const wolves = n >= 15 ? 3 : n >= 10 ? 2 : 1, out = []; for (let i = 0; i < wolves; i++) out.push({k: 'loup', ...ROLES.loup, p: null});
        ['sage', 'garde', 'crieur'].forEach(k => out.push({k, ...ROLES[k], p: take(ROLES[k].re, ROLES[k].f)}));
        let v = 0; while (out.length < n) { const [l, re] = VIL[v % VIL.length]; out.push({k: 'vil', ...ROLES.vil, l, p: take(re)}); v++; }
        return out; };
    const NIGHT = [N('La nuit tombe sur le village. Tout le monde ferme les yeux.'), N('Les loups des bois ouvrent les yeux, se reconnaissent et choisissent en silence une maison à visiter. Puis ils referment les yeux.'), N('La sage-femme ouvre les yeux et montre la personne qu’elle protège cette nuit. Elle referme les yeux.'), N('Le garde champêtre, s’il le veut, regarde une carte en secret. Il referme les yeux.'), N('Le jour se lève sur le village. Tout le monde ouvre les yeux : le meneur dit quelle maison a été visitée.'), N('Le conseil du village : le crieur public parle en premier, puis chacun donne son avis et l’on vote.')];
    async function renderRoles(host, T) {
        css(); const tr = await T.tree(); let seed = Date.now() % 100000, step = -1, tim = null;
        if (Z.deadList(tr).length < 3) { host.innerHTML = T.empty(i18n('Il faut au moins trois ancêtres disparus dans l’arbre.'), {icon: '🐺'}); return; }
        let c = null; c = Z.creation(host, T, {key: 'veillee-roles', intro: `<p class="h-l21-note">${esc(i18n('Un jeu de veillée à rôles secrets dans le village d’autrefois : chaque carte est un ancêtre avec son métier et un pouvoir. Les règles sont écrites pour l’app ; un adulte mène la partie, l’écran sert à imprimer (ou, au choix, à mener avec minuteur et voix).'))}</p>`,
            controls: `<label>${esc(i18n('Joueurs'))}<input type="number" name="n" min="8" max="16" value="10"></label><div><span class="pk-lab">${esc(i18n('Le meneur'))}</span>${H().seg('lead', [['adulte', i18n('Un adulte lit les règles')], ['ecran', i18n('L’écran mène la partie')]], 'adulte')}</div>${Z.colorSlot('ink', i18n('Le dos des cartes'), '#2b2f6b')}<button type="button" class="button secondary" data-rl-new>${esc(i18n('🔀 D’autres ancêtres'))}</button>`,
            draw: form => { const n = Math.max(8, Math.min(16, Number(form.elements.n.value) || 10)), ink = Z.color(form, 'ink', '#2b2f6b'), x = H().x, roles = Z.roles(T, tr, n, seed);
                const card = r => (cx, cy) => `<rect x="${cx}" y="${cy}" width="90" height="62" fill="#fffaf0" stroke="#111" stroke-width="0.6"/><text x="${cx + 4}" y="${cy + 9}" font-size="4.6" font-weight="800" fill="${r.k === 'loup' ? '#8a1c1c' : '#111'}">${x(`${r.ic} ${i18n(r.l).toUpperCase()}`)}</text>
                    ${r.p ? `${Z.face(T, r.p, cx + 4, cy + 14, 24, 30)}<text x="${cx + 32}" y="${cy + 20}" font-size="3.8" font-weight="700">${x(T.name(r.p).slice(0, 28))}</text><text x="${cx + 32}" y="${cy + 25}" font-size="2.9" fill="#555">${x([T.life(r.p), r.p.occ].filter(Boolean).join(' · ').slice(0, 40))}</text>` : `<text x="${cx + 45}" y="${cy + 30}" text-anchor="middle" font-size="13">🌲🐺🌲</text>`}
                    ${H().lines(cx + 32, cy + (r.p ? 33 : 50), H().wrap(i18n(r.d), r.p ? 30 : 46).slice(0, 4), 3.2, 1.3)}`;
                const back = () => (cx, cy) => `<rect x="${cx}" y="${cy}" width="90" height="62" fill="${ink}" stroke="#111" stroke-width="0.6"/><text x="${cx + 45}" y="${cy + 30}" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">${x(i18n('La veillée'))}</text><text x="${cx + 45}" y="${cy + 40}" text-anchor="middle" font-size="4" fill="#fff">🌙 ${x(i18n('des rôles cachés'))}</text>`;
                const fronts = Z.sheet(roles.map(card), 2, 4, 90, 62, {gap: 6}), backs = Z.sheet(roles.map(back), 2, 4, 90, 62, {gap: 6});
                const count = Object.keys(ROLES).map(k => [k, roles.filter(r => r.k === k).length]).filter(([, m]) => m);
                const rules = ext.L27b.textPages(i18n('La veillée des rôles cachés'), [{t: 'p', s: i18n('Chacun tire une carte en secret. Les loups des bois gagnent s’ils sont aussi nombreux que les villageois ; le village gagne quand tous les loups sont trouvés.')},
                    {t: 'h', s: i18n('La répartition pour {n} joueurs', {n: String(n)})}, ...count.map(([k, m]) => ({t: 'a', s: `${ROLES[k].ic} ${m} × ${i18n(ROLES[k].l)} — ${i18n(ROLES[k].d)}`})),
                    {t: 'h', s: i18n('Le texte du meneur')}, ...NIGHT.map(s => ({t: 'q', s: `« ${i18n(s)} »`})), {t: 'p', s: i18n('Un joueur désigné par le vote montre sa carte et sort du jeu (il reste à la veillée et regarde). Puis la nuit retombe.')}]);
                const screen = H().segVal(form, 'lead') === 'ecran';
                return {pages: [...fronts, ...backs, ...rules], title: i18n('La veillée des rôles cachés'), name: 'veillee-roles',
                    html: `<div class="h-l31-card" data-rl-count><h4>${esc(i18n('La répartition pour {n} joueurs', {n: String(n)}))}</h4><ul class="h-l31-list">${count.map(([k, m]) => `<li>${esc(`${ROLES[k].ic} ${m} × ${i18n(ROLES[k].l)}`)}</li>`).join('')}</ul></div>
                        ${screen ? `<div class="h-l31-card h-tr-noprint" data-rl-screen><h4>🌙 ${esc(i18n('L’écran mène la partie'))}</h4><p class="h-l31-q" data-rl-say>${esc(i18n('Appuie sur « Étape suivante » pour commencer.'))}</p><p class="h-l31-big" data-rl-clock>1:00</p><div class="h-l31-bar"><button type="button" class="button" data-rl-step>${esc(i18n('▶ Étape suivante'))}</button><button type="button" class="button secondary" data-rl-time>${esc(i18n('⏱ Une minute pour débattre'))}</button></div></div>` : ''}`}; }});
        host.addEventListener('click', e => {
            if (e.target.closest('[data-rl-new]')) { seed++; c.redraw(); }
            if (e.target.closest('[data-rl-step]')) { step = (step + 1) % NIGHT.length; const t = i18n(NIGHT[step]); host.querySelector('[data-rl-say]').textContent = t; T.hush(); T.say(t); }
            if (e.target.closest('[data-rl-time]')) { tim = tim || Z.timer(host.querySelector('[data-rl-clock]'), left => { if (!left) T.say(i18n('Le temps est écoulé : on vote !')); }); tim.start(60); } });
    }
    F.push({key: 'veillee-roles', group: 'jouer', icon: '🐺', title: 'La veillée des rôles cachés', desc: 'Un jeu de veillée à rôles secrets dans le village d’autrefois : chaque carte est un ancêtre avec son métier et un pouvoir.', render: renderRoles});

    /* ═════════ 🙊 7. Ni oui ni non sur les ancêtres ═════════ */
    const GEN_REL = [[N('Ton père'), N('Ta mère')], [N('Ton grand-père'), N('Ta grand-mère')], [N('Ton arrière-grand-père'), N('Ton arrière-grand-mère')]];
    /** les questions-pièges : {q, truth} (un faux métier, un faux lieu, une fausse année), ancêtres disparus seulement */
    Z.niQuestions = (T, tr, seed, n = 40) => { const R = T.rng(seed), st = T.start(tr), gen = new Map(st ? T.ancestors(tr, st.id, 8).map(a => [a.id, a.gen]) : []), dead = Z.deadList(tr);
        const occs = [...new Set(dead.map(p => p.occ).filter(Boolean))].concat(['meunier', 'lavandière', 'forgeron', 'couturière', 'instituteur'].map(o => i18n(o))), places = [...new Set(dead.map(p => T.place(tr, p.bplace)).filter(Boolean))];
        const other = (list, v) => { const o = Z.shuffle(list.filter(x => x && x !== v), R); return o[0] || ''; }, out = [];
        Z.shuffle(dead, R).forEach(p => { const g = gen.get(p.id), f = p.gender === 'female', who = g && g <= 3 ? `${i18n(GEN_REL[g - 1][f ? 1 : 0])} ${Z.first(p)}` : T.name(p), add = (q, truth) => out.push({q, truth, p});
            if (p.occ) { const w = R() < 0.5 ? other(occs, p.occ) : p.occ; add(i18n('{who} était bien {occ} ?', {who, occ: w}), i18n('Vrai métier : {occ}.', {occ: p.occ})); }
            const bp = T.place(tr, p.bplace); if (bp) { const w = R() < 0.5 ? other(places, bp) || bp : bp; add(T.g(p, '{who} est bien né à {place} ?', '{who} est bien née à {place} ?', {who, place: w}), i18n('Né(e) à {place}.', {place: bp})); }
            if (p.by) { const w = R() < 0.5 ? p.by + [-12, -5, 7, 15][Math.floor(R() * 4)] : p.by; add(T.g(p, '{who} est bien né en {y} ?', '{who} est bien née en {y} ?', {who, y: String(w)}), i18n('Né(e) en {y}.', {y: String(p.by)})); }
            const kids = [...new Set(tr.kids.get(p.id) || [])].length; if (kids > 1) add(i18n('{who} a bien eu {n} enfants ?', {who, n: String(R() < 0.5 ? kids + 1 : kids)}), i18n('{n} enfants.', {n: String(kids)})); });
        return Z.shuffle(out, R).slice(0, n); };
    async function renderNiOui(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(); let seed = Date.now() % 100000, qs = Z.niQuestions(T, tr, seed), i = 0, score = 0, tim = null, over = false;
        if (!qs.length) { host.innerHTML = T.empty(i18n('Pas assez de choses dans l’arbre sur les ancêtres disparus (métiers, lieux, années).'), {icon: '🙊'}); return; }
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('On répond aux questions sur la famille sans jamais dire « oui » ni « non ». Le joueur tient 60 secondes : un point par question tenue. Les questions piègent volontairement (un faux métier, un faux lieu) ; la réponse vraie s’affiche en petit pour le meneur.'))}</p>
            <div class="h-l31-card" data-ni-game><div class="h-l31-bar"><span class="h-l31-big" data-ni-clock>1:00</span><b data-ni-score>${esc(i18n('Score : {n}', {n: '0'}))}</b></div><p class="h-l31-q" data-ni-q></p><p class="h-l31-muted" data-ni-truth></p>
                <div class="h-l31-bar"><button type="button" class="button" data-ni-go>${esc(i18n('▶ Partez !'))}</button><button type="button" class="button secondary" data-ni-ok>${esc(i18n('✓ Tenu : question suivante ➜'))}</button><button type="button" class="button secondary" data-ni-lost>${esc(i18n('❌ Perdu ! (il a dit « oui » ou « non »)'))}</button></div></div>${Z.bar()}`;
        const $ = s => host.querySelector(s), show = () => { const q = qs[i % qs.length]; $('[data-ni-q]').textContent = `« ${q.q} »`; $('[data-ni-truth]').textContent = q.truth; $('[data-ni-score]').textContent = i18n('Score : {n}', {n: String(score)}); };
        const end = msg => { over = true; tim?.stop(); $('[data-ni-q]').textContent = msg; $('[data-ni-truth]').textContent = ''; };
        tim = Z.timer($('[data-ni-clock]'), left => { if (!left && !over) end(i18n('Temps écoulé ! Score : {n}', {n: String(score)})); });
        host.addEventListener('click', e => { if (e.target.closest('[data-ni-go]')) { score = 0; over = false; i = Math.floor(Math.random() * qs.length); show(); tim.start(60); }
            if (e.target.closest('[data-ni-ok]') && !over) { score++; i++; show(); }
            if (e.target.closest('[data-ni-lost]') && !over) end(i18n('❌ Perdu ! Score : {n}', {n: String(score)})); });
        show();
        const pages = () => Z.sheet(qs.map((q, k) => (x, y) => `<rect x="${x}" y="${y}" width="90" height="48" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${x + 4}" y="${y + 7}" font-size="3" fill="#b3261e" font-weight="700">🙊 ${H().x(i18n('Ni oui ni non'))} · ${k + 1}</text>${H().lines(x + 4, y + 15, H().wrap(`« ${q.q} »`, 40).slice(0, 4), 3.8, 1.3, 'font-weight="700"')}<text x="${x + 4}" y="${y + 44}" font-size="2.7" fill="#555">${H().x(q.truth.slice(0, 60))}</text>`), 2, 5, 90, 48, {gap: 5});
        const title = () => i18n('Ni oui ni non sur les ancêtres');
        T.actions(host, {primary: {label: i18n('🔀 D’autres questions'), attrs: 'data-ni-new', run: () => { seed++; qs = Z.niQuestions(T, tr, seed); i = 0; show(); }},
            print: {attrs: 'data-l21-print', title: i18n('Les 40 questions en cartes'), run: () => H().print(title(), pages())}, layout: () => Z.layout(T, title(), pages()[0])});
    }
    F.push({key: 'ni-oui-ni-non', group: 'jouer', icon: '🙊', title: 'Ni oui ni non sur les ancêtres', desc: 'On répond aux questions sur la famille sans jamais dire « oui » ni « non ». Les questions viennent de l’arbre : à l’écran avec un minuteur, ou en cartes.', render: renderNiOui});

    /* ═════════ 🧠 9. Le memory des voix (un mode du 🃏 memory des portraits, lot 23) ═════════ */
    /** les voix du 🎧 mur des voix rattachées à une personne : celles des vivants seulement sur cet ordinateur, jamais une fiche confidentielle */
    Z.voices = async (T, tr) => { const B = ext.L21b; if (!B?.voiceSources) return []; const {list} = await B.voiceSources(T).catch(() => ({list: []})), seen = new Set();
        return list.map(v => ({...v, p: tr.byId.get(v.person_id)})).filter(v => v.p && !v.p.priv && (Z.kiosk() ? H().safe(v.p) : true) && !seen.has(v.p.id) && seen.add(v.p.id))
            .map(v => ({p: v.p, title: v.title, src: `media/${encodeURIComponent(v.m.filename)}`, year: String(v.m.date || v.m.created_at || '').match(/\d{4}/)?.[0] || ''})); };
    /** jouer un extrait (6 secondes) */
    Z.playClip = (src, secs = 6) => { try { Z._clip?.pause(); const a = new Audio(src); Z._clip = a; a.play().catch(() => {}); setTimeout(() => { if (Z._clip === a) a.pause(); }, secs * 1000); } catch (_) {} };
    Z.stopClip = () => { try { Z._clip?.pause(); } catch (_) {} };
    F.push({key: 'memory-voix', group: 'jouer', icon: '🧠', title: 'Le memory des voix', desc: 'Retrouver qui parle : une carte voix, une carte portrait. Les sons viennent du 🎧 mur des voix ; c’est un mode du memory des portraits.', render: (host, T) => (ext.L23?.renderMemory ? ext.L23.renderMemory(host, T, {kind: 'voix'}) : (host.innerHTML = T.empty(i18n('Le memory des portraits n’est pas chargé.'), {icon: '🧠'})))});
    ext.tresorRelated['memory-voix'] = [[i18n('🎧 Le mur des voix'), () => ext.tresors.open('mur-des-voix')], [i18n('🃏 Le memory des portraits'), () => ext.tresors.open('memory-portraits')]];

    /* ═════════ 💿 10. La pochette de disque de la famille ═════════ */
    async function renderSleeve(host, T) {
        css(); const tr = await T.tree(), [songs, voices] = await Promise.all([T.api('tresor_memories', {kind: 'song'}).then(r => r.items || []).catch(() => []), Z.voices(T, tr)]);
        const faces = Z.deadList(tr).filter(p => p.portrait), name = Z.branches(T, tr, 1)[0] || 'VALOMBRE'; let photo = '';
        const titles = [...songs.map(s => `${Z.clean(s.title, 50)}${s.data?.year ? ` (${s.data.year})` : ''}`), ...voices.filter(v => H().safe(v.p)).map(v => Z.clean(v.title, 50))].filter(Boolean);
        let c = null; c = Z.creation(host, T, {key: 'pochette-disque', intro: `<p class="h-l21-note">${esc(i18n('Un recto avec une photo de famille, un verso avec la liste des « titres » (les chansons du carnet, les voix du mur), à plier en pochette. Les titres se modifient à la main.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre du disque'))}<input name="title" maxlength="60" value="${esc(i18n('Les {name} chantent la famille', {name}))}"></label><label>${esc(i18n('Le volume'))}<input name="vol" maxlength="20" value="${esc(i18n('vol. 1'))}"></label>
                <label>${esc(i18n('La photo'))}<select name="ph"><option value="">${esc(i18n('Sans photo (un motif)'))}</option>${faces.map(p => `<option value="${p.id}">${esc(T.name(p))}</option>`).join('')}<option value="file">${esc(i18n('— une photo de l’ordinateur (jamais gardée) —'))}</option></select></label>
                <label style="flex:1 1 100%">${esc(i18n('Les titres (un par ligne ; face A puis face B)'))}<textarea name="tracks" rows="6" maxlength="2000" data-nosave>${esc((titles.length ? titles : [i18n('La chanson du lavoir'), i18n('Grand-père raconte la crue'), i18n('La berceuse'), i18n('La valse de la noce'), i18n('Les rires de la cousinade')]).slice(0, 12).join('\n'))}</textarea></label>
                <div><span class="pk-lab">${esc(i18n('Le format'))}</span>${H().seg('fmt', [['12', i18n('Petit disque 12 cm (un A4)')], ['31', i18n('Grand disque 31 cm (en feuilles)')]], '12')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#1f2a44')}${Z.colorSlot('bg', i18n('Le fond'), '#f2c94c')}`,
            draw: async form => { const ink = Z.color(form, 'ink', '#1f2a44'), bg = Z.color(form, 'bg', '#f2c94c'), x = H().x, t = Z.clean(form.elements.title.value, 60), vol = Z.clean(form.elements.vol.value, 20), tr0 = Z.lines(form.elements.tracks.value, 14, 60);
                const pv = form.elements.ph.value; if (pv === 'file') { photo = (await Z.photoFile()) || photo; form.elements.ph.value = photo ? 'file' : ''; }
                const p = tr.byId.get(Number(pv)), img = pv === 'file' ? photo : p ? T.portraitUrl(p) : '';
                const recto = (S, ox, oy) => { const k = S / 120; return `<rect x="${ox}" y="${oy}" width="${S}" height="${S}" fill="${bg}" stroke="#111" stroke-width="${0.6 * k}"/>${img ? `<image href="${esc(img)}" x="${ox + 10 * k}" y="${oy + 10 * k}" width="${100 * k}" height="${78 * k}" preserveAspectRatio="xMidYMid slice"/>` : Array.from({length: 6}, (_, i) => `<circle cx="${ox + 60 * k}" cy="${oy + 50 * k}" r="${(42 - i * 7) * k}" fill="none" stroke="${ink}" stroke-width="${1.2 * k}"/>`).join('')}
                    ${H().lines(ox + 60 * k, oy + 98 * k, H().wrap(t, 30).slice(0, 2), 7 * k, 1.15, `text-anchor="middle" font-weight="800" fill="${ink}"`)}<text x="${ox + 60 * k}" y="${oy + 115 * k}" text-anchor="middle" font-size="${4 * k}" fill="${ink}">${x(vol)}</text>`; };
                const verso = (S, ox, oy) => { const k = S / 120, half = Math.ceil(tr0.length / 2); let s = `<rect x="${ox}" y="${oy}" width="${S}" height="${S}" fill="#fff" stroke="#111" stroke-width="${0.6 * k}"/><text x="${ox + 60 * k}" y="${oy + 12 * k}" text-anchor="middle" font-size="${5.4 * k}" font-weight="800" fill="${ink}">${x(t.slice(0, 40))}</text>`;
                    [[i18n('FACE A'), tr0.slice(0, half), 0], [i18n('FACE B'), tr0.slice(half), half]].forEach(([h, l, o], j) => { const y0 = oy + (24 + j * 46) * k; s += `<text x="${ox + 10 * k}" y="${y0}" font-size="${4 * k}" font-weight="800" fill="${ink}">${x(h)}</text>`; l.forEach((tt, i) => { s += `<text x="${ox + 10 * k}" y="${y0 + (6 + i * 5.6) * k}" font-size="${3.6 * k}">${x(`${o + i + 1}. ${tt}`.slice(0, 52))}</text>`; }); });
                    return s + `<text x="${ox + 60 * k}" y="${oy + 116 * k}" text-anchor="middle" font-size="${2.6 * k}" fill="#555">${x(i18n('Enregistrements de la famille · à écouter ensemble'))}</text>`; };
                if (H().segVal(form, 'fmt') === '31') { const S = 310, W = 320, Hh = 320, ri = recto(S, 5, 5), vi = verso(S, 5, 5), pr = Z.big(ri, W, Hh, i18n('Le recto')), pv2 = Z.big(vi, W, Hh, i18n('Le verso'));
                    return {pages: [pr[0], pv2[0]], printPages: [...pr, ...pv2], title: t, name: 'pochette-disque', layoutSvg: Z.bigSvg(ri, W, Hh), layoutSize: {w: W, h: Hh}, square: Z.bigSvg(ri, W, Hh)}; }
                const page = H().a4(`${recto(120, 45, 20)}${verso(120, 45, 140)}<line x1="45" y1="140" x2="165" y2="140" stroke="#111" stroke-width="0.4" stroke-dasharray="2 1.5"/><path d="M45,20 l-8,6 v108 l8,6 M165,20 l8,6 v228 l-8,6" fill="#eee" stroke="#111" stroke-width="0.3"/>${Z.note(i18n('Couper le trait plein, plier au milieu (pointillés), coller les languettes grises : la pochette du disque de 12 cm.'), 274)}`);
                return {pages: [page], title: t, name: 'pochette-disque', square: Z.bigSvg(recto(120, 0, 0), 120, 120)}; },
            exports: [{icon: '⬇', label: i18n('Image carrée (PNG)'), name: 'pochette.png', make: async () => (c?.last?.square ? T.svgPng(await H().inline(c.last.square), 2000) : null)}],
            print: {attrs: 'data-l21-print', run: () => { const r = c?.last; if (r) H().print(r.title, r.printPages || r.pages); }}});
    }
    F.push({key: 'pochette-disque', group: 'creer', icon: '💿', title: 'La pochette de disque de la famille', desc: 'Un recto avec une photo de famille, un verso avec la liste des « titres » (chansons du carnet, voix du mur), à plier en pochette.', render: renderSleeve});
    ext.tresorRelated['pochette-disque'] = [[i18n('🎶 Les chansons de la famille'), () => ext.tresors.open('chansons')], [i18n('🎧 Le mur des voix'), () => ext.tresors.open('mur-des-voix')]];

    /* ═════════ 🎲 8. Le dé des ancêtres (pour 🎲 les dés à raconter, lot 25) ═════════ */
    /** six ancêtres disparus (avec un portrait d'abord) → {key, label, faces (prénoms), people} */
    Z.ancestorDie = (T, tr, R) => { const l = Z.deadList(tr), withP = Z.shuffle(l.filter(p => p.portrait), R), rest = Z.shuffle(l.filter(p => !p.portrait), R), people = [...withP, ...rest].slice(0, 6);
        return {key: 'anc', label: i18n('L’ancêtre'), faces: people.map(p => Z.first(p) || T.name(p)), people}; };
    /** le patron du dé des ancêtres (portraits), en mm, à partir de (ox, oy) */
    Z.ancestorNet = (T, die, ox, oy, s = 32) => { const x = H().x, r = H().r, sq = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]];
        let o = `<text x="${ox + s * 1.5}" y="${oy - 3}" text-anchor="middle" font-size="4" font-weight="700">${x(die.label)}</text>`;
        [[ox + s, oy, ox + 2 * s, oy], [ox, oy + s, ox, oy + 2 * s], [ox + 3 * s, oy + 2 * s, ox + 3 * s, oy + s], [ox + s, oy + 4 * s, ox + s, oy + 3 * s], [ox + 2 * s, oy + 3 * s, ox + 2 * s, oy + 4 * s]].forEach(([x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = dy / L * 6, ny = -dx / L * 6;
            o += `<path d="M${r(x1)},${r(y1)} L${r(x1 + nx + dx * 0.15)},${r(y1 + ny + dy * 0.15)} L${r(x2 + nx - dx * 0.15)},${r(y2 + ny - dy * 0.15)} L${r(x2)},${r(y2)}" fill="#eee" stroke="#111" stroke-width="0.3" stroke-dasharray="1 1"/>`; });
        sq.forEach(([c, rr], i) => { const p = die.people[i], X0 = ox + c * s, Y0 = oy + rr * s; o += `<rect x="${X0}" y="${Y0}" width="${s}" height="${s}" fill="#fff" stroke="#111" stroke-width="0.4"/>${p ? `${Z.face(T, p, X0 + 6, Y0 + 3, s - 12, s - 12)}<text x="${X0 + s / 2}" y="${Y0 + s - 3}" text-anchor="middle" font-size="3.4" font-weight="700">${x(die.faces[i])}</text>` : ''}`; });
        return o; };
    /** la feuille d'histoire : les quatre dessins tirés en haut, et des lignes pour écrire */
    Z.storySheet = (T, roll) => { const x = H().x, items = [['🧓', roll.p ? Z.first(roll.p) : ''], ['🔨', roll.occ], ['📍', roll.place], ['🕰', roll.obj]];
        let s = Z.title(i18n('Mon histoire'), 18, 8) + items.map(([ic, t], i) => `<rect x="${15 + i * 46}" y="26" width="42" height="42" fill="#fffaf0" stroke="#111" stroke-width="0.5"/>${i === 0 && roll.p ? Z.face(T, roll.p, 15 + i * 46 + 9, 29, 24, 26) : `<text x="${36 + i * 46}" y="52" text-anchor="middle" font-size="14">${ic}</text>`}<text x="${36 + i * 46}" y="64" text-anchor="middle" font-size="3.4" font-weight="700">${x(String(t).slice(0, 22))}</text>`).join('');
        s += `<text x="15" y="82" font-size="5" font-style="italic">${x(i18n('Il était une fois {name}, qui voulait devenir {occ} {place}…', {name: roll.p ? Z.first(roll.p) : '…', occ: roll.occ || '…', place: roll.place || ''}))}</text>`;
        for (let k = 0; k < 20; k++) s += `<line x1="15" y1="${96 + k * 9.5}" x2="195" y2="${96 + k * 9.5}" stroke="#9db7d6" stroke-width="0.3"/>`;
        return H().a4(s); };
})();
