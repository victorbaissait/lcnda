/* LCNDA — 🕰 ⌚ Les carrés de la barre du haut (maquette approuvée : docs/design/topbar-heures-monde.html, sections 1 à 10).
 *  Ce fichier : le socle, commun à tous les carrés.
 *   - le registre : ext.carres.reg({id, icon, label, tip, group, go(anchor, el), mount?, badge?, mobile?, ro?}) → une ligne de
 *     Réglages → Apparence → « Boutons en haut à droite » (clé act_<id>, cachée au départ ; app-apparence.js les range et les cache) ;
 *   - le petit panneau sous un carré (ext.carres.pop) : Échap ou un clic à côté le ferme et rend le focus au carré ;
 *   - le carré « ⋯ » : quand la place manque, les derniers carrés (dans l'ordre choisi) y passent, avant « ? » ; sur un petit écran,
 *     les carrés cachés par la barre repliée y sont aussi ; une seule ligne, toujours ; sa pastille = la somme des pastilles cachées ;
 *   - la liste des réglages par groupes : « 🔍 Chercher un bouton », un groupe à la fois, « Tout cocher / tout décocher » ;
 *   - 🕰 Heures du monde (tes villes, dans ton ordre, avec son panneau) et ⌚ Heure et date (le rectangle, tout se règle).
 *  Les autres carrés : app-carres-plus.js ; les carrés faits maison : app-carres-perso.js ; l'allure : assets/css/carres.css.
 *  Réglages (localStorage, suivent les défauts du site) : genealogie-carres-villes [{tz, name, country}],
 *   genealogie-carres-horloge {sq, h12, sec, rect: {…}}, genealogie-carres-perso, genealogie-carres-donnees.
 *  L'heure vient de l'ordinateur et des fuseaux du navigateur (Intl) : rien n'est envoyé sur Internet.
 *  Essai : tests/test-carres-barre.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => (A().toast ? A().toast(m, k, o) : console.info(m));
    const undoToast = (m, undo, icon) => (A().undoToast ? A().undoToast(m, {undo, icon}) : toast(m));
    const fold = t => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const ls = {
        get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } },
        set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { toast(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); return false; } },
    };
    const KEYS = {villes: 'genealogie-carres-villes', horloge: 'genealogie-carres-horloge', perso: 'genealogie-carres-perso', donnees: 'genealogie-carres-donnees'};
    const readOnly = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const RO_MSG = () => T('Mode consultation : on regarde, on ne change rien.');
    const locale = () => { try { return globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const pad = n => String(n).padStart(2, '0');
    const meta = () => document.querySelector('.topbar .topbar-meta');
    const data = () => { const v = ls.get(KEYS.donnees, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const setData = (k, v) => { const d = data(); d[k] = v; ls.set(KEYS.donnees, d); };

    /* ═════════ le registre ═════════ */
    const GROUPS = ['Heure', 'Affichage', 'Fiches', 'Outils', 'Échéances et alertes', 'Fiche ouverte', 'Découvrir', 'Mon travail', 'Aller vite', 'Petits outils', 'Mon rythme', 'Mes carrés'];
    const REG = [];
    const extra = []; // des fournisseurs de carrés (les carrés faits maison) : () => [{…}]
    const reg = o => { if (!REG.some(x => x.id === o.id)) REG.push(o); };
    const all = () => [...REG, ...extra.flatMap(f => { try { return f() || []; } catch (_) { return []; } })];
    const byId = id => all().find(o => o.id === id);
    const elOf = id => document.getElementById('tb-go-act_' + id);
    const shownOf = id => { const el = elOf(id); return !!el && !el.hasAttribute('data-tb-off'); };
    const tipOf = o => T(typeof o.tip === 'function' ? o.tip() : (o.tip || o.label));
    function toTool(o) {
        return {key: 'act_' + o.id, icon: o.icon, label: o.label, group: o.group, note: o.note || (typeof o.tip === 'string' ? o.tip : ''), ownTitle: true,
            go: el => run(o, el), mount: el => mountSq(o, el)};
    }
    function mountSq(o, el) {
        el.className = 'screen-tool lc-tb-go lc-cr-sq';
        el.dataset.cr = o.id;
        if (o.mobile) el.classList.add('lc-cr-mobile');
        if (o.pop) el.setAttribute('aria-haspopup', 'dialog');
        el.innerHTML = `<span aria-hidden="true">${esc(o.icon)}</span>`;
        const tip = tipOf(o); el.title = tip; el.setAttribute('aria-label', tip);
        try { o.mount?.(el); } catch (e) { console.warn(e); }
    }
    /** le titre d'un carré (bulle et lecteur d'écran) */
    function setTip(el, s) { if (!el) return; if (el.title !== s) { el.title = s; el.setAttribute('aria-label', s); } }
    /** une pastille (nombre) sur un carré ; 0 ou rien : pas de pastille */
    function setBadge(el, n, kind = '') {
        if (!el) return; let b = el.querySelector(':scope > .lc-cr-badge');
        const v = Number(n) || 0;
        if (!v && kind !== 'dot') { b?.remove(); return; }
        if (!b) { b = document.createElement('span'); b.className = 'lc-cr-badge'; b.setAttribute('aria-hidden', 'true'); el.appendChild(b); }
        b.classList.toggle('is-dot', kind === 'dot'); b.classList.toggle('is-blue', kind === 'blue');
        b.textContent = kind === 'dot' ? '' : (v > 99 ? '99+' : String(v));
        scheduleLayout();
    }
    /** le clic sur un carré : le panneau s'ouvre sous lui (ou sous « ⋯ » s'il y est rangé) */
    async function run(o, el) {
        if (o.ro && readOnly()) return toast(RO_MSG());
        const anchor = el && el.getClientRects().length && getComputedStyle(el).display !== 'none' ? el : (moreBtn && !moreBtn.hidden ? moreBtn : el);
        try { await o.go(anchor, el); } catch (e) { toast(e?.message || String(e), 'error'); }
    }
    async function refreshBadges(force = false) {
        for (const o of all()) { if (!o.badge || !shownOf(o.id)) continue; try { const r = await o.badge(force); const el = elOf(o.id); if (r && typeof r === 'object') setBadge(el, r.n, r.kind); else setBadge(el, r); } catch (_) {} }
    }

    /* ═════════ le petit panneau ═════════ */
    let openPop = null;
    function closePop(focus = true) {
        if (!openPop) return; const p = openPop; openPop = null;
        p.el.remove(); p.anchor?.setAttribute?.('aria-expanded', 'false');
        document.removeEventListener('mousedown', p.out, true); document.removeEventListener('keydown', p.key, true); window.removeEventListener('resize', p.place);
        try { p.onClose?.(); } catch (_) {}
        if (focus && p.anchor?.isConnected) p.anchor.focus?.();
    }
    /** pop(anchor, {title, sub, body, foot, wide, cls, onOpen(el), onClose}) → {el, body, close, set(html)} */
    function pop(anchor, {title = '', sub = '', body = '', foot = '', wide = false, cls = '', onOpen = null, onClose = null, id = ''} = {}) {
        closePop(false);
        const el = document.createElement('div');
        el.className = `lc-cr-pop${wide ? ' is-wide' : ''}${cls ? ' ' + cls : ''}`; el.setAttribute('role', 'dialog'); if (id) el.id = id;
        const hid = 'lc-cr-h-' + Math.random().toString(36).slice(2, 8); el.setAttribute('aria-labelledby', hid);
        el.innerHTML = `<div class="lc-cr-pop-head"><h3 id="${hid}">${title}${sub ? `<small>${sub}</small>` : ''}</h3><button type="button" class="lc-cr-x" data-cr-close aria-label="${esc(T('Fermer (Échap)'))}" title="${esc(T('Fermer (Échap)'))}">×</button></div><div class="lc-cr-pop-body"></div>${foot ? `<div class="lc-cr-pop-foot">${foot}</div>` : ''}`;
        const bodyEl = el.querySelector('.lc-cr-pop-body');
        if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
        document.body.appendChild(el);
        const place = () => {
            const r = anchor?.getBoundingClientRect?.() || {bottom: 60, right: innerWidth - 16};
            const w = Math.min(el.offsetWidth, innerWidth - 16);
            if (innerWidth <= 600) { el.style.left = '8px'; el.style.right = '8px'; el.style.width = 'auto'; }
            else { const left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)); el.style.left = left + 'px'; el.style.right = 'auto'; }
            el.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - 80)) + 'px';
            el.style.maxHeight = `calc(100vh - ${Math.round(Math.max(8, r.bottom + 6)) + 12}px)`;
        };
        place();
        const p = {el, anchor, onClose, place,
            out: e => { if (!el.contains(e.target) && !(anchor && anchor.contains?.(e.target)) && !e.target.closest?.('.toast, dialog, .ui-actmenu, .ui-icon-picker, .ui-colorbox, .ui-iconpick, [class*="ui-color"], [class*="iconpick"]')) closePop(false); },
            key: e => { if (e.key === 'Escape' && el.isConnected && !e.target.closest?.('dialog')) { e.preventDefault(); e.stopPropagation(); closePop(true); } }};
        openPop = p;
        anchor?.setAttribute?.('aria-expanded', 'true');
        setTimeout(() => { if (openPop === p) document.addEventListener('mousedown', p.out, true); }, 0);
        document.addEventListener('keydown', p.key, true); window.addEventListener('resize', place);
        el.addEventListener('click', e => { if (e.target.closest('[data-cr-close]')) closePop(true); });
        try { onOpen?.(el); } catch (e) { console.warn(e); }
        place();
        setTimeout(() => { if (openPop === p && !el.contains(document.activeElement)) (el.querySelector('[autofocus], .lc-cr-pop-body input, .lc-cr-pop-body button, .lc-cr-pop-body select') || el.querySelector('[data-cr-close]'))?.focus({preventScroll: true}); }, 20);
        return {el, body: bodyEl, close: () => { if (openPop === p) closePop(true); }, set: html => { bodyEl.innerHTML = html; place(); }, place};
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page (un dessin SVG + un titre, et des lignes) ═════════ */
    const b64 = s => btoa(unescape(encodeURIComponent(s)));
    async function toLayout(title, svg, lines = []) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (K.THEMES || [])[0], doc = K.themeDoc(th, ''); doc.title = title;
            const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) || [0, 100, 40], ratio = Number(m[2]) / Number(m[1]) || .4;
            const w = 150, h = Math.min(200, w * ratio), x = 30, items = [
                K.textItem({x, y: 25, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')}),
                K.shapeItem('frame', {x, y: 45, w, h, src: 'data:image/svg+xml;base64,' + b64(svg), srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Dessin')})];
            if (lines.length) items.push(K.textItem({x, y: 50 + h, w, h: 8 + lines.length * 6, html: lines.map(l => `<p data-ps="ps-body">${esc(l)}</p>`).join(''), name: T('Légende')}));
            doc.pages = [{id: K.nid ? K.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}];
            await K.openEditor({id: 0, name: title, doc});
        } catch (e) { toast(e?.message || String(e), 'error'); }
    }
    const layoutBtn = attr => `<button type="button" class="button small secondary" ${attr}>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`;

    /* ═════════ « ⋯ » : une seule ligne, toujours ═════════ */
    let moreBtn = null, laying = false, layT = 0, obs = null;
    const KEEP = new Set(['aide-haut-open', 'mode-simple-open', 'lc-cr-more']);
    function ensureMore(m) {
        if (!moreBtn) {
            moreBtn = document.createElement('button'); moreBtn.type = 'button'; moreBtn.id = 'lc-cr-more'; moreBtn.className = 'screen-tool lc-cr-more'; moreBtn.hidden = true;
            moreBtn.setAttribute('aria-haspopup', 'menu'); moreBtn.innerHTML = '<span aria-hidden="true">⋯</span>';
            moreBtn.addEventListener('click', () => openMore());
        }
        const before = m.querySelector(':scope > #aide-haut-open:not([data-tb-off])') || m.querySelector(':scope > .status-dot');
        if (moreBtn.parentElement !== m || moreBtn.nextElementSibling !== before) m.insertBefore(moreBtn, before || null);
    }
    const cands = m => [...m.children].filter(e => e.tagName === 'BUTTON' && !KEEP.has(e.id) && !e.hidden && !e.hasAttribute('data-tb-off') && !e.classList.contains('is-float'));
    let overflowed = [];
    function layoutBar() {
        const m = meta(); if (!m || laying) return;
        laying = true;
        try {
            ensureMore(m);
            m.querySelectorAll(':scope > [data-tb-ovf]').forEach(e => e.removeAttribute('data-tb-ovf'));
            moreBtn.hidden = true;
            if (getComputedStyle(m).display === 'none') { overflowed = []; return; }
            const list = cands(m), cssHidden = list.filter(e => getComputedStyle(e).display === 'none');
            moreBtn.hidden = !cssHidden.length;
            const bar = m.closest('.topbar'), brand = bar?.querySelector('.brand'), W = bar?.clientWidth || innerWidth;
            const minNav = innerWidth > 1180 ? 360 : innerWidth > 850 ? 220 : 0;
            let budget = W - (brand?.getBoundingClientRect().width || 0) - minNav - 12;
            // petit écran (≤ 850 px, aide-haut.css) : la rangée est posée PAR-DESSUS la bande du nom, calée à droite ; la place, c'est
            // ce qui reste à droite du nom (sinon, la bande prenant toute la largeur, la place serait négative et tout, même 🧺, partirait dans ⋯)
            const pos = getComputedStyle(m).position;
            if (brand && (pos === 'absolute' || pos === 'fixed')) {
                const ends = [...brand.children].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => r.right);
                budget = m.getBoundingClientRect().right - (ends.length ? Math.max(...ends) : brand.getBoundingClientRect().left) - 4; // (4 px d'air avec le nom)
            }
            const vis = list.filter(e => !cssHidden.includes(e));
            const width = () => m.getBoundingClientRect().width;
            const out = [];
            while (vis.length && width() > budget) { const last = vis.pop(); last.setAttribute('data-tb-ovf', ''); out.unshift(last); moreBtn.hidden = false; }
            overflowed = list.filter(e => cssHidden.includes(e) || out.includes(e));
            const sum = overflowed.reduce((s, e) => s + (Number((e.querySelector('.lc-cr-badge, b')?.textContent || '').replace(/\D/g, '')) || 0), 0);
            let b = moreBtn.querySelector('.lc-cr-badge');
            if (sum) { if (!b) { b = document.createElement('span'); b.className = 'lc-cr-badge'; b.setAttribute('aria-hidden', 'true'); moreBtn.appendChild(b); } b.textContent = sum > 99 ? '99+' : String(sum); } else b?.remove();
            const lab = T('Plus de boutons : {n}', {n: overflowed.length});
            setTip(moreBtn, sum ? `${lab} · ${T('{n} à voir', {n: sum})}` : lab);
        } finally { laying = false; obs?.takeRecords(); }
    }
    function scheduleLayout() { clearTimeout(layT); layT = setTimeout(layoutBar, 30); }
    const nameOf = el => { const o = el.dataset.cr && byId(el.dataset.cr); return o ? T(o.label) : (el.getAttribute('aria-label') || el.title || '').split(/ [—:(]/)[0]; };
    const iconOf = el => { if (el.dataset.cr) return esc(byId(el.dataset.cr)?.icon || '•'); const s = el.querySelector('svg'); if (s) return s.outerHTML; const sp = el.querySelector('span[aria-hidden="true"]'); return esc((sp || el).textContent.trim().slice(0, 4) || '•'); };
    const groupOfEl = el => { const o = el.dataset.cr && byId(el.dataset.cr); return o ? o.group : 'Déjà là'; };
    function openMore() {
        layoutBar();
        const items = overflowed.slice();
        const many = items.length > 12;
        const row = (el, i) => { const b = el.querySelector('.lc-cr-badge, b'); return `<li role="none"><button type="button" role="menuitem" data-cr-i="${i}" data-cr-g="${esc(groupOfEl(el))}" data-cr-n="${esc(fold(nameOf(el)))}"><span class="lc-cr-mi" aria-hidden="true">${iconOf(el)}</span><span>${esc(nameOf(el))}</span>${b && b.textContent.trim() ? `<span class="lc-cr-badge is-inline">${esc(b.textContent.trim())}</span>` : ''}</button></li>`; };
        let html = '';
        if (many) {
            const groups = [...new Set(items.map(groupOfEl))];
            html = `<input type="search" class="lc-cr-search" data-cr-more-q placeholder="${esc(T('🔍 Chercher un bouton'))}" aria-label="${esc(T('Chercher un bouton'))}">` +
                groups.map(g => `<p class="lc-cr-grp" data-cr-gh="${esc(g)}">${esc(T(g))}</p><ul class="lc-cr-menu" role="menu">${items.map((el, i) => groupOfEl(el) === g ? row(el, i) : '').join('')}</ul>`).join('');
        } else html = `<ul class="lc-cr-menu" role="menu">${items.map(row).join('')}</ul>`;
        html += `<div class="lc-cr-menu-foot"><button type="button" class="link-button" data-cr-arrange>⚙️ ${esc(T('Ranger les boutons…'))}</button></div>`;
        const p = pop(moreBtn, {title: `⋯ ${esc(T('Plus de boutons'))}`, body: html, cls: 'lc-cr-morepop', onOpen: el => {
            const btns = () => [...el.querySelectorAll('[role=menuitem]')].filter(b => !b.closest('li').hidden);
            el.addEventListener('click', e => {
                const b = e.target.closest('[data-cr-i]'); if (b) { const t = items[Number(b.dataset.crI)]; p.close(); if (t) { if (t.dataset.cr) { const o = byId(t.dataset.cr); if (o) run(o, t); } else t.click(); } return; }
                if (e.target.closest('[data-cr-arrange]')) { p.close(); openArrange(); }
            });
            el.addEventListener('keydown', e => {
                const l = btns(), i = l.indexOf(document.activeElement);
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l[j]?.focus(); }
                if (e.key === 'Home' || e.key === 'End') { if (e.target.matches('input')) return; e.preventDefault(); (e.key === 'Home' ? l[0] : l[l.length - 1])?.focus(); }
                if (e.key === 'Enter' && e.target.matches('[data-cr-more-q]')) { e.preventDefault(); l[0]?.click(); }
            });
            el.querySelector('[data-cr-more-q]')?.addEventListener('input', e => { const q = fold(e.target.value.trim());
                el.querySelectorAll('li').forEach(li => { li.hidden = !!q && !li.firstElementChild.dataset.crN.includes(q); });
                el.querySelectorAll('[data-cr-gh]').forEach(h => { h.hidden = ![...h.nextElementSibling.children].some(li => !li.hidden); }); });
            setTimeout(() => (el.querySelector('[data-cr-more-q]') || btns()[0])?.focus(), 30);
        }});
    }
    function openArrange() { A().openReglage?.('nav_menus', 'lc-topbar-buttons'); }
    function watchBar() {
        const m = meta(); if (!m) return;
        obs = new MutationObserver(() => { if (!laying) scheduleLayout(); });
        obs.observe(m, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-tb-off', 'class']});
        let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layoutBar, 80); });
        layoutBar();
    }

    /* ═════════ Réglages : la liste par groupes ═════════ */
    function enhancePanel() {
        const box = document.getElementById('lc-topbar-buttons'); if (!box || box.dataset.crDone) return;
        const list = box.querySelector('#lc-tb-order'); if (!list) return;
        box.dataset.crDone = '1';
        const toolsByKey = new Map(all().map(o => ['act_' + o.id, o]));
        const groupOf = row => { const o = toolsByKey.get(row.dataset.orderKey); if (o) return o.group; const k = row.dataset.orderKey; return /^et_/.test(k) ? 'Outils' : /^enq_/.test(k) ? 'Enquêtes' : /^act_/.test(k) ? 'Action' : 'Déjà là'; };
        list.querySelectorAll('.order-row').forEach(r => { r.dataset.crGroup = groupOf(r); if (toolsByKey.has(r.dataset.orderKey)) r.classList.add('lc-cr-row'); });
        const groups = [...new Set([...list.querySelectorAll('.order-row')].map(r => r.dataset.crGroup))];
        const bar = document.createElement('div'); bar.className = 'lc-cr-tools';
        bar.innerHTML = `<input type="search" data-cr-q placeholder="${esc(T('🔍 Chercher un bouton'))}" aria-label="${esc(T('Chercher un bouton'))}">
            <select data-cr-g aria-label="${esc(T('Groupe'))}"><option value="">${esc(T('Tous les groupes'))}</option>${groups.map(g => `<option value="${esc(g)}">${esc(T(g))}</option>`).join('')}</select>
            <button type="button" class="button small secondary" data-cr-all="1">☑ ${esc(T('Tout cocher'))}</button><button type="button" class="button small secondary" data-cr-all="0">☐ ${esc(T('Tout décocher'))}</button>`;
        list.before(bar);
        const filt = () => { const q = fold(bar.querySelector('[data-cr-q]').value.trim()), g = bar.querySelector('[data-cr-g]').value;
            list.querySelectorAll('.order-row').forEach(r => { r.hidden = !!(g && r.dataset.crGroup !== g) || !!(q && !fold(r.textContent).includes(q)); }); };
        bar.addEventListener('input', filt); bar.addEventListener('change', filt);
        bar.addEventListener('click', e => { const b = e.target.closest('[data-cr-all]'); if (!b) return;
            const on = b.dataset.crAll === '1', boxes = [...list.querySelectorAll('.order-row:not([hidden]) [data-tb-show]')].filter(c => c.checked !== on);
            if (!boxes.length) return; boxes.forEach(c => { c.checked = on; }); boxes[0].dispatchEvent(new Event('change', {bubbles: true})); });
        // ⚙ les réglages du rectangle et du carré 🕰, sur leur ligne
        [['act_heure', () => openRectSettings()], ['act_horloge', a => openClock(a, true)]].forEach(([k, fn]) => {
            const acts = list.querySelector(`.order-row[data-order-key="${k}"] .page-actions`); if (!acts || acts.querySelector('[data-cr-cfg]')) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-button small'; b.dataset.crCfg = k; b.textContent = '⚙';
            b.title = k === 'act_heure' ? T('Réglages du rectangle') : T('Choisir les villes'); b.setAttribute('aria-label', b.title);
            b.addEventListener('click', () => fn(b)); acts.prepend(b);
        });
        ext.carres.afterPanel.forEach(f => { try { f(box, list); } catch (e) { console.warn(e); } });
    }

    /* ═════════ 🕰 Heures du monde : les villes ═════════ */
    // un petit nom français pour les fuseaux les plus courants (le reste : le nom du fuseau, ou les 200+ villes de 🕰 Heures du monde)
    const LOCAL = [['Paris', 'Europe/Paris', 'France'], ['Lyon', 'Europe/Paris', 'France'], ['Bruxelles', 'Europe/Brussels', 'Belgique'], ['Genève', 'Europe/Zurich', 'Suisse'],
        ['Luxembourg', 'Europe/Luxembourg', 'Luxembourg'], ['Londres', 'Europe/London', 'Royaume-Uni'], ['Madrid', 'Europe/Madrid', 'Espagne'], ['Lisbonne', 'Europe/Lisbon', 'Portugal'],
        ['Rome', 'Europe/Rome', 'Italie'], ['Berlin', 'Europe/Berlin', 'Allemagne'], ['Varsovie', 'Europe/Warsaw', 'Pologne'], ['Athènes', 'Europe/Athens', 'Grèce'],
        ['Montréal', 'America/Toronto', 'Canada'], [SENS('Québec', 'quebec-city'), 'America/Toronto', 'Canada'], ['New York', 'America/New_York', 'États-Unis'], ['La Nouvelle-Orléans', 'America/Chicago', 'États-Unis'],
        ['Los Angeles', 'America/Los_Angeles', 'États-Unis'], ['Buenos Aires', 'America/Argentina/Buenos_Aires', 'Argentine'], ['São Paulo', 'America/Sao_Paulo', 'Brésil'],
        ['Fort-de-France', 'America/Martinique', 'Martinique'], ['Pointe-à-Pitre', 'America/Guadeloupe', 'Guadeloupe'], ['Cayenne', 'America/Cayenne', 'Guyane'],
        ['Saint-Pierre', 'America/Miquelon', 'Saint-Pierre-et-Miquelon'], ['Alger', 'Africa/Algiers', 'Algérie'], ['Tunis', 'Africa/Tunis', 'Tunisie'], ['Casablanca', 'Africa/Casablanca', 'Maroc'],
        ['Dakar', 'Africa/Dakar', 'Sénégal'], ['Saint-Louis du Sénégal', 'Africa/Dakar', 'Sénégal'], ['Abidjan', 'Africa/Abidjan', 'Côte d’Ivoire'], ['Saint-Denis', 'Indian/Reunion', 'La Réunion'],
        ['Mamoudzou', 'Indian/Mayotte', 'Mayotte'], ['Nouméa', 'Pacific/Noumea', 'Nouvelle-Calédonie'], ['Papeete', 'Pacific/Tahiti', 'Polynésie française'], ['Saïgon (Hô Chi Minh-Ville)', 'Asia/Ho_Chi_Minh', 'Viêt Nam'],
        ['Pondichéry', 'Asia/Kolkata', 'Inde'], ['Tokyo', 'Asia/Tokyo', 'Japon'], ['Pékin', 'Asia/Shanghai', 'Chine'], ['Sydney', 'Australia/Sydney', 'Australie'], ['Beyrouth', 'Asia/Beirut', 'Liban']];
    const tzOk = tz => { try { new Intl.DateTimeFormat('en-US', {timeZone: tz}); return true; } catch (_) { return false; } };
    let CAT = null;
    function catalogue() {
        if (CAT) return CAT;
        const out = [], seen = new Set(), add = c => { const k = c.name + '|' + c.tz; if (seen.has(k) || !tzOk(c.tz)) return; seen.add(k); out.push(c); };
        (ext.horloges?.CITIES || []).forEach(([name, tz, country, lat, lon]) => add({name, tz, country, lat, lon})); // les 200+ villes de 🕰 Heures du monde (existait déjà)
        LOCAL.forEach(([name, tz, country]) => add({name, tz, country}));
        let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch (_) {}
        zones.forEach(tz => add({name: tz.split('/').pop().replace(/_/g, ' '), tz, country: '', zone: true}));
        return (CAT = out);
    }
    const HERE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (_) { return 'Europe/Paris'; } })();
    function cities() {
        const v = ls.get(KEYS.villes, null);
        if (Array.isArray(v)) return v.filter(c => c && typeof c.tz === 'string' && tzOk(c.tz)).map(c => ({tz: c.tz, name: String(c.name || c.tz).slice(0, 60), country: String(c.country || '').slice(0, 60)})).slice(0, 60);
        // au départ : celles de 🕰 Heures du monde (choix A), sinon la ville d'ici
        const mine = ext.horloges?.mine?.() || [];
        if (mine.length) return mine.slice(0, 60).map(c => ({tz: c.tz, name: c.name, country: catalogue().find(x => x.name === c.name)?.country || ''}));
        const h = catalogue().find(c => c.tz === HERE && !c.zone); return [{tz: HERE, name: h?.name || HERE.split('/').pop().replace(/_/g, ' '), country: h?.country || ''}];
    }
    const saveCities = list => { ls.set(KEYS.villes, list.slice(0, 60)); repaintClocks(); };
    const partsAt = (tz, t) => { if (ext.horloges?.partsAt) return ext.horloges.partsAt(tz, t); const o = {}; new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short'}).formatToParts(new Date(t)).forEach(p => { o[p.type] = p.value; }); return {y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday)}; };
    const offsetOf = (tz, t) => { const p = partsAt(tz, t); return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000) / 60000); };
    const offTxt = m => { if (!m) return T('même heure'); const a = Math.abs(m), h = Math.floor(a / 60), r = a % 60; return `${m > 0 ? '+' : '−'}${h} h${r ? ' ' + pad(r) : ''}`; };
    const clockCfg = () => { const v = ls.get(KEYS.horloge, {}); return {sq: 'icon', h12: false, sec: false, ...(v && typeof v === 'object' ? v : {}), rect: {...RECT_DEF, ...(v?.rect && typeof v.rect === 'object' ? v.rect : {})}}; };
    const saveClockCfg = c => { ls.set(KEYS.horloge, c); repaintClocks(); };
    const fmtTime = (p, h12, sec) => h12 ? `${(p.h % 12) || 12}:${pad(p.mi)}${sec ? ':' + pad(p.s) : ''} ${p.h < 12 ? 'AM' : 'PM'}` : `${pad(p.h)}:${pad(p.mi)}${sec ? ':' + pad(p.s) : ''}`;
    const geo = c => catalogue().find(x => x.tz === c.tz && fold(x.name) === fold(c.name)) || null;
    const dayUp = (c, p, t) => { const g = geo(c); const s = g && ext.horloges?.sunUp ? ext.horloges.sunUp(g.lat, g.lon, t) : null; return s == null ? (p.h >= 7 && p.h < 19) : s; };
    function citiesHtml(list, t = Date.now()) {
        const cfg = clockCfg(), hp = partsAt(HERE, t), ho = offsetOf(HERE, t), L = locale();
        if (!list.length) return `<p class="lc-cr-empty">${esc(T('Aucune ville : « ✎ Choisir les villes » pour en ajouter.'))}</p>`;
        return `<ul class="lc-cr-cities" aria-live="off">${list.map(c => {
            const p = partsAt(c.tz, t), o = offsetOf(c.tz, t) - ho, up = dayUp(c, p, t), same = p.d === hp.d && p.mo === hp.mo, here = c.tz === HERE;
            const rel = same ? '' : ((p.y * 400 + p.mo * 32 + p.d) > (hp.y * 400 + hp.mo * 32 + hp.d) ? T('demain') : T('hier'));
            const dd = same ? '' : `${rel} ${new Intl.DateTimeFormat(L, {weekday: 'short', day: 'numeric', timeZone: c.tz}).format(t)}`;
            const say = `${c.name}, ${fmtTime(p, cfg.h12, false)}, ${o ? T('{d} par rapport à ici', {d: offTxt(o)}) : T('même heure qu’ici')}, ${up ? T('il fait jour') : T('il fait nuit')}${same ? '' : ', ' + dd}`;
            return `<li class="lc-cr-city${here ? ' is-here' : ''}" data-tz="${esc(c.tz)}"><span class="lc-sr">${esc(say)}</span><span class="lc-cr-sun" aria-hidden="true" title="${esc(up ? T('Il fait jour') : T('Il fait nuit'))}">${up ? '☀️' : '🌙'}</span>
                <span class="lc-cr-nm" aria-hidden="true">${esc(c.name)}${here ? `<em>${esc(T('ici'))}</em>` : ''}</span><span class="lc-cr-tm" aria-hidden="true">${esc(fmtTime(p, cfg.h12, cfg.sec))}</span>
                <span class="lc-cr-sm" aria-hidden="true">${esc([c.country, offTxt(o)].filter(Boolean).join(' · '))}${dd ? ` · <span class="lc-cr-dd">${esc(dd)}</span>` : ''}</span></li>`; }).join('')}</ul>`;
    }
    const hereName = () => { const c = cities().find(x => x.tz === HERE) || catalogue().find(x => x.tz === HERE && !x.zone); return c?.name || HERE.split('/').pop().replace(/_/g, ' '); };
    let clockPop = null, clockTick = 0;
    function openClock(anchor, edit = false) {
        const ro = readOnly();
        const foot = `<button type="button" class="button small" data-cr-edit ${ro ? `disabled title="${esc(T('Pas en consultation'))}"` : ''}>✎ ${esc(T('Choisir les villes'))}</button><button type="button" class="link-button" data-cr-world>${esc(T('Ouvrir 🕰 Heures du monde ↗'))}</button>`;
        const p = pop(anchor, {title: `🕰 ${esc(T('Heures du monde'))}`, sub: esc(T('Ici : {c}', {c: hereName()})), body: '', foot, id: 'lc-cr-clock', cls: 'lc-cr-clockpop',
            onClose: () => { clearInterval(clockTick); clockPop = null; }, onOpen: el => {
                el.addEventListener('click', e => {
                    if (e.target.closest('[data-cr-edit]')) return editMode();
                    if (e.target.closest('[data-cr-world]')) { p.close(); const st = A().state; if (st) { st.listType = 'world_clocks'; A().setModule?.('listes'); } }
                });
            }});
        clockPop = p;
        const view = () => { p.set(citiesHtml(cities()) + (ro ? `<p class="lc-cr-ro">🔒 ${esc(T('Consultation : on regarde les heures, on ne change pas les villes.'))}</p>` : '')); const f = p.el.querySelector('.lc-cr-pop-foot'); if (f) f.hidden = false; };
        function editMode() {
            if (ro) return toast(RO_MSG());
            clearInterval(clockTick);
            const f = p.el.querySelector('.lc-cr-pop-foot'); if (f) f.hidden = true;
            const draw = (focusSel) => {
                const list = cities(), cfg = clockCfg();
                p.set(`<div class="lc-cr-edhead"><b>✎ ${esc(T('Mes villes en haut'))}</b><small>${esc(T('Dans l’ordre du panneau'))}</small><button type="button" class="button small" data-cr-done>✓ ${esc(T('Fini'))}</button></div>
                    <div class="lc-cr-edlist" role="list" aria-label="${esc(T('Mes villes, dans l’ordre'))}">${list.map((c, i) => `<div class="lc-cr-edrow" role="listitem" tabindex="0" draggable="true" data-i="${i}"><span class="lc-cr-grip" aria-hidden="true">⠿</span><span class="lc-cr-num">${pad(i + 1)}</span><b>${esc(c.name)}${c.country ? ` <small>· ${esc(c.country)}</small>` : ''}</b>
                        <span class="lc-cr-mini"><button type="button" data-cr-mv="-1" aria-label="${esc(T('Monter {c}', {c: c.name}))}" ${i ? '' : 'disabled'}>↑</button><button type="button" data-cr-mv="1" aria-label="${esc(T('Descendre {c}', {c: c.name}))}" ${i < list.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-cr-rm aria-label="${esc(T('Retirer {c}', {c: c.name}))}" title="${esc(T('Retirer {c}', {c: c.name}))}">×</button></span></div>`).join('')}</div>
                    <div class="lc-cr-add"><label for="lc-cr-q">${esc(T('Ajouter une ville'))}</label><input id="lc-cr-q" type="search" role="combobox" aria-expanded="false" aria-controls="lc-cr-res" autocomplete="off" placeholder="${esc(T('Une ville, un pays ou un fuseau (« Asia/ »)'))}">
                        <ul class="lc-cr-res" id="lc-cr-res" role="listbox" aria-label="${esc(T('Villes trouvées'))}" hidden></ul><small class="lc-cr-hint">${esc(T('↑ ↓ pour choisir, Entrée pour ajouter. 60 villes au plus.'))}</small></div>
                    <div class="lc-cr-opts"><label>${esc(T('Le carré montre'))} <select data-cr-opt="sq"><option value="icon">${esc(T('icône seule'))}</option><option value="time" ${cfg.sq === 'time' ? 'selected' : ''}>${esc(T('icône + heure de la 1ʳᵉ ville'))}</option></select></label>
                        <label>${esc(T('Heures'))} <select data-cr-opt="h12"><option value="0">24 h</option><option value="1" ${cfg.h12 ? 'selected' : ''}>12 h</option></select></label>
                        <label>${esc(T('Secondes'))} <select data-cr-opt="sec"><option value="0">${esc(T('non'))}</option><option value="1" ${cfg.sec ? 'selected' : ''}>${esc(T('oui'))}</option></select></label>
                        <button type="button" class="button small secondary" data-cr-take>⇣ ${esc(T('Reprendre celles de 🕰 Heures du monde'))}</button></div>`);
                if (focusSel) p.el.querySelector(focusSel)?.focus();
            };
            draw('#lc-cr-q');
            const move = (i, d) => { const l = cities(), j = i + d; if (j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]); saveCities(l); draw(`.lc-cr-edrow[data-i="${j}"]`); };
            let found = [], sel = 0;
            const showRes = q => {
                const ul = p.el.querySelector('#lc-cr-res'), inp = p.el.querySelector('#lc-cr-q'), have = cities();
                const f = fold(q.trim()); if (!f) { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); found = []; return; }
                const t = Date.now(), ho = offsetOf(HERE, t);
                found = catalogue().filter(c => fold(c.name).includes(f) || fold(c.country).includes(f) || fold(c.tz).includes(f)).sort((a, b) => (fold(a.name).startsWith(f) ? 0 : 1) - (fold(b.name).startsWith(f) ? 0 : 1) || (a.zone ? 1 : 0) - (b.zone ? 1 : 0)).slice(0, 30);
                sel = 0;
                ul.innerHTML = found.length ? found.map((c, i) => { const dup = have.some(h => h.tz === c.tz && fold(h.name) === fold(c.name)); return `<li role="option" id="lc-cr-r${i}" data-r="${i}" aria-selected="${i === sel}" class="${c.zone ? 'is-tz' : ''}${dup ? ' is-dup' : ''}">${esc(c.zone ? T('Fuseau : {tz}', {tz: c.tz}) : c.name + (c.country ? ` (${c.country})` : ''))} <small>${esc(offTxt(offsetOf(c.tz, t) - ho))}${dup ? ' · ' + esc(T('déjà là')) : ''}</small></li>`; }).join('') : `<li class="is-none">${esc(T('Aucune ville trouvée'))}</li>`;
                ul.hidden = false; inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-activedescendant', found.length ? 'lc-cr-r0' : '');
            };
            const pick = i => { const c = found[i]; if (!c) return; const l = cities();
                if (l.some(h => h.tz === c.tz && fold(h.name) === fold(c.name))) return toast(T('« {c} » est déjà là.', {c: c.name}));
                if (l.length >= 60) return toast(T('60 villes au plus.'), 'error');
                l.push({tz: c.tz, name: c.name, country: c.country || ''}); saveCities(l); draw('#lc-cr-q'); toast(T('« {c} » ajoutée.', {c: c.name})); };
            p.el.oninput = e => { if (e.target.id === 'lc-cr-q') showRes(e.target.value); };
            p.el.onchange = e => { const o = e.target.closest('[data-cr-opt]'); if (!o) return; const c = clockCfg(); c[o.dataset.crOpt] = o.dataset.crOpt === 'sq' ? o.value : o.value === '1'; saveClockCfg(c); };
            p.el.onkeydown = e => {
                if (e.target.id === 'lc-cr-q') {
                    const lis = [...p.el.querySelectorAll('#lc-cr-res [data-r]')];
                    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && lis.length) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length; lis.forEach((li, i) => li.setAttribute('aria-selected', String(i === sel))); e.target.setAttribute('aria-activedescendant', 'lc-cr-r' + sel); lis[sel].scrollIntoView({block: 'nearest'}); }
                    if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
                    return;
                }
                const row = e.target.closest('.lc-cr-edrow'); if (row && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(Number(row.dataset.i), e.key === 'ArrowUp' ? -1 : 1); }
            };
            p.el.onclick = e => {
                const r = e.target.closest('[data-r]'); if (r) return pick(Number(r.dataset.r));
                if (e.target.closest('[data-cr-done]')) { view(); clockTick = setInterval(() => { if (!p.el.querySelector('.lc-cr-edlist')) view(); }, 15000); p.el.querySelector('[data-cr-edit]')?.focus(); return; }
                const mv = e.target.closest('[data-cr-mv]'); if (mv) return move(Number(mv.closest('.lc-cr-edrow').dataset.i), Number(mv.dataset.crMv));
                const rm = e.target.closest('[data-cr-rm]'); if (rm) { const l = cities(), i = Number(rm.closest('.lc-cr-edrow').dataset.i), gone = l.splice(i, 1)[0], before = cities(); saveCities(l); draw('#lc-cr-q');
                    undoToast(T('« {c} » retirée', {c: gone.name}), () => { saveCities(before); if (p.el.isConnected && p.el.querySelector('.lc-cr-edlist')) draw(); }, '🕰'); return; }
                if (e.target.closest('[data-cr-take]')) { const before = cities(), mine = ext.horloges?.mine?.() || []; if (!mine.length) return toast(T('Aucune ville dans 🕰 Heures du monde.'));
                    saveCities(mine.slice(0, 60).map(c => ({tz: c.tz, name: c.name, country: catalogue().find(x => x.name === c.name)?.country || ''}))); draw();
                    undoToast(T('Villes reprises de 🕰 Heures du monde'), () => { saveCities(before); if (p.el.querySelector('.lc-cr-edlist')) draw(); }, '🕰'); }
            };
            // ⠿ glisser une ville
            let dragI = -1;
            p.el.ondragstart = e => { const row = e.target.closest?.('.lc-cr-edrow'); if (!row) return; dragI = Number(row.dataset.i); row.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)); } catch (_) {} };
            p.el.ondragover = e => { const row = e.target.closest?.('.lc-cr-edrow'); if (!row || dragI < 0) return; e.preventDefault(); p.el.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); row.classList.add('is-drop'); };
            p.el.ondrop = e => { const row = e.target.closest?.('.lc-cr-edrow'); if (!row || dragI < 0) return; e.preventDefault(); const j = Number(row.dataset.i), i = dragI; dragI = -1; if (i !== j) move(i, j - i); else draw(); };
            p.el.ondragend = () => { dragI = -1; p.el.querySelectorAll('.is-drag, .is-drop').forEach(x => x.classList.remove('is-drag', 'is-drop')); };
        }
        if (edit && !ro) editMode(); else { view(); clockTick = setInterval(() => { if (p.el.isConnected && !p.el.querySelector('.lc-cr-edlist')) p.set(citiesHtml(cities()) + (ro ? `<p class="lc-cr-ro">🔒 ${esc(T('Consultation : on regarde les heures, on ne change pas les villes.'))}</p>` : '')); }, 15000); }
        return p;
    }

    /* ═════════ ⌚ le rectangle heure et date ═════════ */
    const RECT_DEF = {time: true, sec: false, date: true, wd: true, week: false, city: false, h12: false, df: 'mid', lang: 'app', order: 'td', cal: '', zone: 'here',
        kind: 'digital', shape: 'round', font: 'system', size: 13, bold: true, ital: false, caps: false, auto: true, fg: '#111111', bg: '#ffffff', acc: '#c0392b', bd: '1', shadow: false, click: 'pop', small: 'time'};
    const RECT_PRESETS = [['Sobre', {}], ['Gare', {kind: 'both', auto: false, fg: '#000000', bg: '#f4f4f4', acc: '#d0021b', bd: '2', date: false, wd: false, sec: true, size: 14}],
        ['Nuit', {kind: 'both', shape: 'rounded', auto: false, fg: '#f3ead2', bg: '#12151d', acc: '#c8a24a', font: 'mono'}],
        ['Ancienne', {kind: 'both', auto: false, fg: '#3b2a14', bg: '#efe3c2', acc: '#8a2b0f', font: 'serif', bold: false, ital: true, df: 'long', cal: 'julian'}],
        ['Agenda', {df: 'long', week: true, wd: true, order: 'stack', size: 14}], ['Voyage', {zone: 'side', date: false, wd: false}]];
    const FONTS = {system: 'system-ui,sans-serif', serif: 'Georgia,"Times New Roman",serif', mono: 'ui-monospace,Menlo,Consolas,monospace', rounded: '"Arial Rounded MT Bold",Nunito,system-ui,sans-serif'};
    const LANGS = {app: null, fr: 'fr-FR', en: 'en-GB', de: 'de-DE', es: 'es-ES', it: 'it-IT'};
    const isoWeek = t => { const d0 = new Date(t), d = new Date(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate())), n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n); const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return Math.ceil(((d - y) / 864e5 + 1) / 7); };
    /** le calendrier julien (calcul de jours juliens : le même que le convertisseur de calendriers de l'app) */
    function julian(t, L) {
        const d = new Date(t), Ap = A(); let y, m, dd;
        if (Ap.gregorianToJdn && Ap.jdnToJulian) { try { const r = Ap.jdnToJulian(Ap.gregorianToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate())); if (r && r.year) { y = r.year; m = r.month; dd = r.day; } } catch (_) {} }
        if (!y) { const a = Math.floor((14 - (d.getMonth() + 1)) / 12), yy = d.getFullYear() + 4800 - a, mm = d.getMonth() + 1 + 12 * a - 3;
            const jdn = d.getDate() + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
            const c = jdn + 32082, dj = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * dj / 4), mj = Math.floor((5 * e + 2) / 153);
            dd = e - Math.floor((153 * mj + 2) / 5) + 1; m = mj + 3 - 12 * Math.floor(mj / 10); y = dj - 4800 + Math.floor(mj / 10); }
        return `${new Intl.DateTimeFormat(L, {day: 'numeric', month: 'short', timeZone: 'UTC'}).format(Date.UTC(2001, m - 1, dd))} ${y} (${T('julien')})`;
    }
    function calTxt(cal, t, L) {
        try {
            if (cal === 'julian') return julian(t, L);
            if (cal === 'hebrew') return new Intl.DateTimeFormat(L + '-u-ca-hebrew', {day: 'numeric', month: 'long', year: 'numeric'}).format(t);
            // sans la mention de l'ère, qui change de forme et de place selon la langue (« AH », « EH », « Ε.Ε. »)
            if (cal === 'islamic') return `${new Intl.DateTimeFormat(L + '-u-ca-islamic-umalqura', {day: 'numeric', month: 'long', year: 'numeric'}).formatToParts(t).filter(p => p.type !== 'era').map(p => p.value).join('').trim()} (${T('hég.')})`;
        } catch (_) {}
        return '';
    }
    const miniDial = (p, cfg, sz) => {
        const H = ext.horloges; const acc = cfg.auto ? 'currentColor' : cfg.acc;
        if (H?.clockSvg) return H.clockSvg(p, {face: 'none', ring: 'currentColor', hands: 'currentColor', second: acc, text: 'currentColor', shape: cfg.shape, numbers: 'none', seconds: !!cfg.sec}).replace('<svg ', `<svg width="${sz}" height="${sz}" aria-hidden="true" `).replace(/ role="img" aria-label="[^"]*"/, '');
        const ah = ((p.h % 12) + p.mi / 60) * 30, am = p.mi * 6;
        return `<svg viewBox="0 0 100 100" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="7"/><line x1="50" y1="54" x2="50" y2="26" stroke="currentColor" stroke-width="8" transform="rotate(${ah} 50 50)"/><line x1="50" y1="56" x2="50" y2="14" stroke="${acc}" stroke-width="5" transform="rotate(${am} 50 50)"/></svg>`;
    };
    let rollI = 0;
    function rectCities(cfg) {
        const list = cities(), here = list.find(c => c.tz === HERE) || {tz: HERE, name: hereName(), country: ''};
        if (cfg.zone === 'first') return [list[0] || here];
        if (cfg.zone === 'side') return (list.length ? list : [here]).slice(0, 3);
        if (cfg.zone === 'roll') { const l = list.length ? list : [here]; return [l[rollI % l.length]]; }
        return [here];
    }
    /** le contenu du rectangle (HTML) et sa phrase longue */
    function rectInner(cfgIn, t = Date.now(), small = false) {
        const cfg = {...RECT_DEF, ...cfgIn}, L = LANGS[cfg.lang] || locale(), list = rectCities(cfg);
        const one = c => {
            const p = partsAt(c.tz, t), dt = new Date(t);
            const tm = (cfg.time || small) ? fmtTime(p, cfg.h12, cfg.sec && !small) : '';
            if (small) return `<span class="lc-cr-t">${esc(tm)}</span>`;
            let ds = '';
            if (cfg.date) {
                if (cfg.df === 'iso') ds = `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
                else { const o = {timeZone: c.tz}; if (cfg.df === 'short') { o.day = '2-digit'; o.month = '2-digit'; } else if (cfg.df === 'num') { o.day = '2-digit'; o.month = '2-digit'; o.year = 'numeric'; } else { o.day = 'numeric'; o.month = cfg.df === 'long' ? 'long' : 'short'; if (cfg.df === 'long') o.year = 'numeric'; } ds = new Intl.DateTimeFormat(L, o).format(dt); }
                if (cfg.wd) ds = `${new Intl.DateTimeFormat(L, {weekday: cfg.df === 'long' ? 'long' : 'short', timeZone: c.tz}).format(dt)} ${ds}`;
            } else if (cfg.wd) ds = new Intl.DateTimeFormat(L, {weekday: 'long', timeZone: c.tz}).format(dt);
            const dial = cfg.kind !== 'digital' ? miniDial(p, cfg, cfg.order === 'stack' ? 26 : 18) : '';
            const nm = cfg.city || cfg.zone === 'side' || cfg.zone === 'roll' ? `<span class="lc-cr-mut">${esc(c.name)}</span>` : '';
            const tmS = cfg.kind !== 'analog' && tm ? `<span class="lc-cr-t">${esc(tm)}</span>` : '';
            const ex = []; if (cfg.week) ex.push(T('S{n}', {n: isoWeek(t)})); if (cfg.cal) ex.push(calTxt(cfg.cal, t, L));
            if (cfg.order === 'stack') return `${dial}${nm}<span class="lc-cr-stack">${tmS}<span>${esc([ds, ...ex].filter(Boolean).join(' · '))}</span></span>`;
            const seq = (cfg.order === 'dt' ? [ds ? `<span>${esc(ds)}</span>` : '', tmS] : [tmS, ds ? `<span>${esc(ds)}</span>` : '']).filter(Boolean).join('<span class="lc-cr-sep">·</span>');
            return [dial, nm, seq, ex.length ? '<span class="lc-cr-sep">·</span>' + ex.map(x => `<span class="lc-cr-mut">${esc(x)}</span>`).join('<span class="lc-cr-sep">·</span>') : ''].filter(Boolean).join(' ');
        };
        const html = list.map(one).join('<span class="lc-cr-sep is-bar">│</span>');
        const c0 = list[0];
        const long = `${new Intl.DateTimeFormat(L, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: c0.tz}).format(t)} (${c0.name}) · ${T('semaine {n}', {n: isoWeek(t)})}${cfg.cal ? ' · ' + calTxt(cfg.cal, t, L) : ''}`;
        return {html, long};
    }
    const rectStyle = cfgIn => { const c = {...RECT_DEF, ...cfgIn};
        return `font-family:${FONTS[c.font] || FONTS.system};font-size:${Math.max(10, Math.min(18, Number(c.size) || 13))}px;font-weight:${c.bold ? 800 : 500};${c.ital ? 'font-style:italic;' : ''}${c.caps ? 'font-variant:small-caps;' : ''}${c.auto ? '' : `color:${c.fg};background:${c.bg};`}border-width:${c.bd}px;${c.bd === '0' ? 'border-color:transparent;' : ''}${c.shadow ? 'box-shadow:3px 3px 0 var(--lc-cr-shadow);' : ''}`; };
    function paintRect(el) {
        const cfg = clockCfg().rect, small = innerWidth <= 1180 && cfg.small === 'time';
        el.classList.toggle('lc-cr-mobile', cfg.small !== 'hide'); el.classList.toggle('is-stack', cfg.order === 'stack' && !small);
        const {html, long} = rectInner(cfg, Date.now(), small);
        if (el.dataset.crHtml !== html) { el.innerHTML = html; el.dataset.crHtml = html; scheduleLayout(); }
        const st = rectStyle(cfg); if (el.getAttribute('style') !== st) el.setAttribute('style', st);
        el.setAttribute('aria-haspopup', cfg.click === 'pop' ? 'dialog' : 'false');
        setTip(el, long + (cfg.click === 'none' ? '' : ' — ' + (cfg.click === 'pop' ? T('clic : le panneau 🕰') : T('clic : 🕰 Heures du monde'))));
    }
    function paintClockSq(el) {
        const cfg = clockCfg(), list = cities(), c = list[0];
        if (cfg.sq === 'time' && c) { const s = fmtTime(partsAt(c.tz, Date.now()), cfg.h12, false), h = `<span aria-hidden="true">🕰</span><span class="lc-cr-tiny">${esc(s)}</span>`; if (el.dataset.crHtml !== h) { el.innerHTML = h; el.dataset.crHtml = h; el.classList.add('is-wide'); scheduleLayout(); } setTip(el, `${T('Heures du monde')} — ${c.name} ${s}`); }
        else { const h = '<span aria-hidden="true">🕰</span>'; if (el.dataset.crHtml !== h) { el.innerHTML = h; el.dataset.crHtml = h; el.classList.remove('is-wide'); scheduleLayout(); } setTip(el, T('Heures du monde : tes villes')); }
    }
    function repaintClocks() { const r = elOf('heure'); if (r) paintRect(r); const s = elOf('horloge'); if (s) paintClockSq(s); }
    let lastSec = -1;
    setInterval(() => { const now = new Date(), s = now.getSeconds(), cfg = clockCfg(); if (s % 4 === 0 && cfg.rect.zone === 'roll') rollI++;
        if (cfg.rect.sec || cfg.sec || s === 0 || lastSec < 0 || s % 15 === 0) { if (shownOf('heure') || shownOf('horloge')) repaintClocks(); } lastSec = s; }, 1000);

    /** ⚙ les réglages du rectangle, avec l'aperçu en direct (chaque changement s'applique aussi à la vraie barre) */
    function openRectSettings() {
        if (!ext.openDialog) return toast(T('La fenêtre n’est pas encore prête : réessaie dans un instant.'), 'error');
        const start = clockCfg().rect;
        const c = start, chk = (n, l) => `<label><input type="checkbox" name="${n}" ${c[n] ? 'checked' : ''}> ${esc(T(l))}</label>`;
        const sel = (n, l, opts) => `<label>${esc(T(l))} <select name="${n}">${opts.map(([v, t, dis]) => `<option value="${v}" ${String(c[n]) === String(v) ? 'selected' : ''} ${dis ? 'disabled' : ''}>${esc(T(t))}</option>`).join('')}</select></label>`;
        const rad = (n, opts) => opts.map(([v, t, reco]) => `<label><input type="radio" name="${n}" value="${v}" ${c[n] === v ? 'checked' : ''}> ${esc(T(t))}${reco ? ` <span class="lc-cr-reco">${esc(T('conseillé'))}</span>` : ''}</label>`).join('');
        const body = `<div class="lc-cr-set"><div class="lc-cr-form" data-cr-rf>
            <fieldset><legend>${esc(T('Modèles tout prêts'))}</legend><div class="lc-cr-presets">${RECT_PRESETS.map(([n], i) => `<button type="button" class="button small secondary" data-cr-pre="${i}">${esc(T(n))}</button>`).join('')}</div></fieldset>
            <fieldset><legend>${esc(T('Ce qu’on montre'))}</legend>${chk('time', 'Heure')}${chk('sec', 'Secondes')}${chk('date', 'Date')}${chk('wd', 'Jour de la semaine')}${chk('week', 'N° de semaine')}${chk('city', 'Nom de la ville')}</fieldset>
            <fieldset><legend>${esc(T('Format'))}</legend>${sel('h12', 'Heures', [['false', '24 h (14:41)'], ['true', '12 h (2:41 PM)']])}${sel('df', 'Date', [['short', 'courte (15/12)'], ['mid', 'moyenne (15 déc.)'], ['long', 'longue (15 décembre 2026)'], ['num', 'numérique (15/12/2026)'], ['iso', 'ISO (2026-12-15)']])}
                ${sel('lang', 'Langue', [['app', 'celle de l’app'], ['fr', 'français'], ['en', 'anglais'], ['de', 'allemand'], ['es', 'espagnol'], ['it', 'italien']])}${sel('order', 'Ordre', [['td', 'heure puis date'], ['dt', 'date puis heure'], ['stack', 'l’une sur l’autre']])}</fieldset>
            <fieldset><legend>${esc(T('Calendrier en plus'))}</legend>${sel('cal', 'Aussi', [['', 'rien (grégorien seul)'], ['julian', 'julien'], ['hebrew', 'hébraïque'], ['islamic', 'hégirien'], ['rep', 'républicain (seulement de l’an II à l’an XIV)', true]])}</fieldset>
            <fieldset><legend>${esc(T('Quelle heure'))}</legend>${sel('zone', 'Ville', [['here', 'ici (l’ordinateur)'], ['first', 'la 1ʳᵉ ville du panneau 🕰'], ['side', 'plusieurs, côte à côte'], ['roll', 'plusieurs, qui défilent (toutes les 4 s)']])}</fieldset>
            <fieldset><legend>${esc(T('Allure'))}</legend>${sel('kind', 'Montrer', [['digital', 'chiffres'], ['both', 'mini-cadran + chiffres'], ['analog', 'mini-cadran seul']])}${sel('shape', 'Cadran', [['round', 'rond'], ['square', 'carré'], ['rounded', 'arrondi'], ['hexagon', 'hexagone']])}
                ${sel('font', 'Police', [['system', 'système'], ['serif', 'à empattements'], ['mono', 'machine à écrire'], ['rounded', 'arrondie']])}<label>${esc(T('Taille'))} <input type="number" name="size" min="10" max="18" value="${esc(c.size)}" data-unit="px"></label>${chk('bold', 'Gras')}${chk('ital', 'Italique')}${chk('caps', 'Petites capitales')}</fieldset>
            <fieldset><legend>${esc(T('Couleurs et cadre'))}</legend>${chk('auto', 'Comme la barre (suit Clair / Sombre)')}<span class="lc-cr-col" data-cr-col="fg">${esc(T('Texte'))} </span><span class="lc-cr-col" data-cr-col="bg">${esc(T('Fond'))} </span><span class="lc-cr-col" data-cr-col="acc">${esc(T('Aiguilles / accent'))} </span>
                ${sel('bd', 'Bordure', [['1', 'fine'], ['2', 'épaisse'], ['0', 'aucune']])}${chk('shadow', 'Ombre bleue')}</fieldset>
            <fieldset><legend>${esc(T('Un clic sur le rectangle'))}</legend>${rad('click', [['pop', 'ouvre le panneau 🕰', true], ['list', 'ouvre 🕰 Heures du monde'], ['none', 'rien']])}</fieldset>
            <fieldset><legend>${esc(T('Sur petit écran (moins de 1180 px)'))}</legend>${rad('small', [['time', 'l’heure seule', true], ['hide', 'caché'], ['same', 'pareil']])}</fieldset>
        </div><div class="lc-cr-prevbox"><span class="lc-cr-lab">${esc(T('Aperçu en direct'))}</span><div class="lc-cr-prevbar"><span class="screen-tool" aria-hidden="true">📝</span><span data-cr-prev></span><span class="screen-tool" aria-hidden="true">?</span></div>
            <div class="lc-cr-tip" data-cr-tip></div><div class="lc-cr-row"><button type="button" class="button small secondary" data-cr-reset>↺ ${esc(T('Remettre comme au départ'))}</button><button type="button" class="button small secondary" data-cr-export>⤓ ${esc(T('Exporter ce style'))}</button>${layoutBtn('data-cr-rlayout')}</div>
            <p class="lc-cr-note">${esc(T('Chaque changement s’applique tout de suite à la vraie barre aussi.'))}</p></div></div>`;
        ext.openDialog({eyebrow: T('BOUTONS EN HAUT À DROITE'), title: `⌚ ${T('Heure et date : le rectangle')}`, wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body, onOpen: dg => {
            dg.classList.add('lc-cr-dlg');
            const f = dg.querySelector('[data-cr-rf]');
            const fields = {};
            dg.querySelectorAll('[data-cr-col]').forEach(h => { const k = h.dataset.crCol;
                if (UI().colorField) { const cf = UI().colorField({value: c[k], compact: true}); cf.input.dataset.crColor = k; cf.setAttribute?.('aria-label', h.textContent.trim()); h.appendChild(cf); fields[k] = cf.input; }
                else { const i = document.createElement('input'); i.type = 'color'; i.value = c[k]; i.dataset.crColor = k; h.appendChild(i); fields[k] = i; } });
            const read = () => { const o = {...clockCfg().rect};
                [...f.querySelectorAll('[name]')].forEach(e => { if (!e.name) return; if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else if (e.name === 'h12') o.h12 = e.value === 'true'; else if (e.type === 'number') o[e.name] = Math.max(10, Math.min(18, Number(e.value) || 13)); else o[e.name] = e.value; });
                Object.entries(fields).forEach(([k, i]) => { if (/^#[0-9a-f]{6}$/i.test(i.value)) o[k] = i.value; }); return o; };
            const write = o => { [...f.querySelectorAll('[name]')].forEach(e => { if (!e.name || !(e.name in o)) return; if (e.type === 'checkbox') e.checked = !!o[e.name]; else if (e.type === 'radio') e.checked = e.value === o[e.name]; else e.value = String(o[e.name]); });
                Object.entries(fields).forEach(([k, i]) => { i.value = o[k]; }); };
            const prev = () => { const o = read(), {html, long} = rectInner(o); dg.querySelector('[data-cr-prev]').innerHTML = `<span class="lc-cr-rect" style="${esc(rectStyle(o))}">${html}</span>`; dg.querySelector('[data-cr-tip]').innerHTML = `<b>${esc(T('Bulle au survol'))}</b>${esc(long)}`; };
            const apply = () => { const cc = clockCfg(); cc.rect = read(); saveClockCfg(cc); prev(); };
            f.addEventListener('input', apply); f.addEventListener('change', apply); dg.addEventListener('input', e => { if (e.target.dataset?.crColor) apply(); }); dg.addEventListener('change', e => { if (e.target.dataset?.crColor) apply(); });
            dg.addEventListener('click', e => {
                const pre = e.target.closest('[data-cr-pre]'); if (pre) { write({...RECT_DEF, ...RECT_PRESETS[Number(pre.dataset.crPre)][1]}); apply(); return; }
                if (e.target.closest('[data-cr-reset]')) { const before = clockCfg().rect; write({...RECT_DEF}); apply(); undoToast(T('Le rectangle est revenu au modèle « Sobre ».'), () => { const cc = clockCfg(); cc.rect = before; saveClockCfg(cc); if (dg.open) { write({...RECT_DEF, ...before}); prev(); } }, '⌚'); return; }
                if (e.target.closest('[data-cr-export]')) { const blob = new Blob([JSON.stringify({type: 'lcnda-rectangle-heure', version: 1, style: read()}, null, 2)], {type: 'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rectangle-heure.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast(T('Style exporté.')); return; }
                if (e.target.closest('[data-cr-rlayout]')) { const o = read(); toLayout(T('Heure et date'), rectSvg(o), [rectInner(o).long]); }
            });
            prev();
        }});
    }
    /** le rectangle en SVG (pour l'atelier de mise en page) */
    function rectSvg(cfgIn) {
        const c = {...RECT_DEF, ...cfgIn}, dark = document.documentElement.dataset.theme === 'dark';
        const fg = c.auto ? (dark ? '#eceef2' : '#111111') : c.fg, bg = c.auto ? (dark ? '#1e1e1e' : '#ffffff') : c.bg;
        const box = document.createElement('div'); box.innerHTML = rectInner(c).html; const txt = box.textContent.replace(/\s+/g, ' ').trim();
        const w = Math.max(80, Math.round(txt.length * (Number(c.size) || 13) * .62 + 24)), h = 40, dial = c.kind !== 'digital';
        const p = partsAt(rectCities(c)[0].tz, Date.now()), ah = ((p.h % 12) + p.mi / 60) * 30, am = p.mi * 6;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w + (dial ? 40 : 0)} ${h}"><rect x="1" y="1" width="${w + (dial ? 40 : 0) - 2}" height="${h - 2}" fill="${bg}" stroke="${Number(c.bd) ? fg : 'none'}" stroke-width="${Number(c.bd) || 0}"/>${dial ? `<g transform="translate(6 6) scale(.28)"><circle cx="50" cy="50" r="45" fill="none" stroke="${fg}" stroke-width="7"/><line x1="50" y1="54" x2="50" y2="26" stroke="${fg}" stroke-width="8" transform="rotate(${ah} 50 50)"/><line x1="50" y1="56" x2="50" y2="14" stroke="${c.auto ? '#055dff' : c.acc}" stroke-width="5" transform="rotate(${am} 50 50)"/></g>` : ''}<text x="${(dial ? 40 : 0) + 12}" y="26" font-family="${esc(FONTS[c.font] || FONTS.system)}" font-size="${Number(c.size) || 13}" font-weight="${c.bold ? 800 : 500}" ${c.ital ? 'font-style="italic"' : ''} fill="${fg}">${esc(txt)}</text></svg>`;
    }

    /* ═════════ les deux carrés de l'heure ═════════ */
    reg({id: 'horloge', icon: '🕰', label: 'Heures du monde', tip: 'Heures du monde : tes villes, dans ton ordre (caché au départ)', group: 'Heure', mobile: true, pop: true,
        mount: el => paintClockSq(el), go: a => openClock(a)});
    reg({id: 'heure', icon: '⌚', label: 'Heure et date', tip: 'Heure et date : un rectangle, réglable avec ⚙ (caché au départ)', group: 'Heure', pop: true,
        mount: el => { el.classList.add('lc-cr-rect'); paintRect(el); },
        go: a => { const c = clockCfg().rect.click; if (c === 'pop') return openClock(a); if (c === 'list') { const st = A().state; if (st) { st.listType = 'world_clocks'; A().setModule?.('listes'); } } }});

    /* ═════════ branchements ═════════ */
    ext.carres = {reg, extra, all, byId, elOf, shownOf, setBadge, setTip, pop, closePop, toLayout, layoutBtn, refreshBadges, layoutBar, scheduleLayout, readOnly, RO_MSG, KEYS, ls, data, setData, T, esc, fold, toast, undoToast, locale,
        GROUPS, afterPanel: [], enhancePanel, tools: () => all().map(toTool),
        clock: {cities, saveCities, catalogue, openClock, clockCfg, saveClockCfg, rectInner, rectSvg, openRectSettings, RECT_DEF, RECT_PRESETS, HERE, offsetOf, partsAt, citiesHtml}};
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => setTimeout(enhancePanel, 0));
    document.addEventListener('click', e => { if (e.target.closest?.('[data-tb-reset]')) setTimeout(enhancePanel, 60); });
    document.addEventListener('lcnda:lang', () => { repaintClocks(); scheduleLayout(); });
    const start = () => { watchBar(); setTimeout(() => { refreshBadges(); layoutBar(); }, 1500); setInterval(() => refreshBadges(), 10 * 60 * 1000); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
    window.addEventListener('load', () => setTimeout(() => { window.LCNDA_APPARENCE?.applyTopbar?.(); layoutBar(); }, 50), {once: true});
})();
