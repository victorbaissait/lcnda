/* LCNDA — ⚙ Barres d'actions à la carte (une seule mécanique pour toutes les barres du haut des pages).
 * Mode d'emploi : docs/REGLES-INTERFACE.md (« Barres d'actions »). Essais : tests/test-barres.js.
 * - Une barre s'inscrit avec data-bar-key="clé stable" (sur la rangée de boutons, ou sur l'en-tête : UI.pageHeader({barKey}));
 *   chaque bouton porte data-bar-item="id" (sinon un id est tiré de son data-…, de son id ou de son nom) et, au besoin,
 *   data-bar-def="button|menu" (sa place de départ). Tout en-tête de page de #workspace rangé par app-pages.js (K5) est inscrit
 *   tout seul (clé « auto:module:… »), ses places de départ = la règle K5 (bouton bleu + 2 boutons, le reste dans ⋯).
 * - Dans le ⋯ : « ⚙ Réorganiser cette barre… » (jamais caché, ni le ⋯) : chaque bouton « Affiché », « Dans ⋯ » ou « Masqué »
 *   (nulle part, on le remet ici), ⠿ glisser ou ↑ / ↓ pour l'ordre, « ↺ Réinitialiser » ; chaque changement : « ↶ Annuler ».
 * - Grand écran : la barre tient sur UNE ligne ; ce qui ne tient pas passe tout seul dans ⋯ (mesuré, ResizeObserver).
 *   Petit écran (≤ 600 px) : la barre peut passer à la ligne.
 * - Gardé sur cet appareil : localStorage « lcnda-barres » = {clé: {order: [ids], st: {id: 'button'|'menu'|'hidden'}}}.
 * - Consultation (kiosque), base en lecture seule, appareil invité : les choix gardés s'appliquent, « ⚙ Réorganiser » n'est pas proposé.
 * - Une barre qui se range elle-même (data-bar-own, ex. la page d'une enquête et ses « Boutons du haut ») : seulement le
 *   débordement dans ⋯ ; « ⚙ Réorganiser » appelle row._barOpen() (sa propre fenêtre).
 */
(() => {
    'use strict';
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const EXT = () => window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const EMOJI_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[＋✓✎⤓⤒↺↶⧉⋯▾☆★⚙])(?:[️‍⃣]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
    const KEY = 'lcnda-barres';
    const STATES = [['button', 'Affiché'], ['menu', 'Dans ⋯'], ['hidden', 'Masqué']];
    const SMALL = 600; // ≤ 600 px : la barre peut passer à la ligne
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;

    /* ── les choix gardés ── */
    const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    function prefsOf(key) {
        const p = all()[key] || {};
        const st = {}; if (p.st && typeof p.st === 'object') Object.entries(p.st).forEach(([k, v]) => { if (STATES.some(s => s[0] === v)) st[k] = v; });
        return {order: Array.isArray(p.order) ? p.order.filter(x => typeof x === 'string').slice(0, 200) : [], st};
    }
    function savePrefs(key, p) {
        const o = all();
        if (!p || (!p.order.length && !Object.keys(p.st).length)) delete o[key]; else o[key] = {order: p.order, st: p.st};
        try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (_) {}
    }

    /* ── les boutons d'une barre ── */
    const SKIP_DATA = /^data-(ui-|bar-|ia-|k-|tip|help|ph-|enq-hk|sc-|dirty|i18n|lc-)/;
    const textOf = el => (el.dataset.barLabel || [...el.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !n.matches('svg, .ui-badge, [aria-hidden="true"]:empty'))).map(n => n.textContent).join(' ') || '').replace(/\s+/g, ' ').trim();
    const nameOf = el => { const t = textOf(el); const bare = t.replace(EMOJI_RE, '').trim(); return bare.length >= 2 ? t : (el.getAttribute('aria-label') || el.title || t || '•').trim(); };
    function idFor(el) {
        if (el.id) return '#' + el.id;
        const a = [...el.attributes].find(x => x.name.startsWith('data-') && !SKIP_DATA.test(x.name));
        if (a) return a.name.slice(5) + (/^[a-z][\w-]{0,23}$/i.test(a.value) ? '=' + a.value : '');
        return 't:' + fold(nameOf(el).replace(EMOJI_RE, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
    }
    const isFixed = el => el.matches('details.ui-ph-more, .ui-ph-saved, [data-sc-star], .h-sc-star, [data-bar-cfg], [data-bar-fixed], .bar-measure');
    const pageHidden = el => el.hidden || el.style.display === 'none';
    function parts(row) {
        const more = row.querySelector(':scope > details.ui-ph-more'), menu = more?.querySelector(':scope > .ui-ph-menu') || null;
        const pool = [...row.children, ...(menu ? [...menu.children] : [])];
        return {more, menu, items: pool.filter(el => el.hasAttribute('data-bar-item'))};
    }
    /** UI.bars.prepare(row, def) : donne un id (et une place de départ) à chaque bouton pas encore inscrit, dans l'ordre de la page */
    function prepare(row, def = () => 'button') {
        const {menu} = parts(row);
        const pool = [...row.children, ...(menu ? [...menu.children] : [])].filter(el => !isFixed(el) && el.matches('button, a, label, details, select, span, div'));
        const used = new Set(pool.map(el => el.dataset.barItem).filter(Boolean));
        let n = Math.max(-1, ...pool.map(el => Number(el.dataset.barN)).filter(Number.isFinite));
        pool.forEach(el => {
            if (!el.dataset.barItem) { let id = idFor(el), k = id, i = 2; while (used.has(k)) k = `${id}-${i++}`; used.add(k); el.dataset.barItem = k; }
            if (!el.dataset.barN) el.dataset.barN = String(++n);
            if (!el.dataset.barDef) el.dataset.barDef = def(el) === 'menu' ? 'menu' : 'button';
        });
        return row;
    }
    /** l'ordre et la place de chaque bouton : les choix gardés, sinon la page (un bouton nouveau vient après son voisin de la page) */
    function plan(row) {
        const key = row.dataset.barKey, p = prefsOf(key), {items} = parts(row);
        const natural = items.slice().sort((a, b) => Number(a.dataset.barN) - Number(b.dataset.barN));
        const byId = new Map(natural.map(el => [el.dataset.barItem, el]));
        const order = p.order.filter(id => byId.has(id)).map(id => byId.get(id));
        natural.forEach((el, i) => { if (order.includes(el)) return; const prev = natural.slice(0, i).reverse().find(x => order.includes(x)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, el); });
        return order.map(el => ({el, id: el.dataset.barItem, st: p.st[el.dataset.barItem] || el.dataset.barDef || 'button'}));
    }
    const moreHtml = () => `<summary class="button secondary ui-ph-more-btn" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</summary><div class="ui-ph-menu" role="menu"></div>`;
    const cfgHtml = () => `<button type="button" data-bar-cfg title="${esc(T('Ranger les boutons de cette barre : affichés, dans ⋯ ou masqués, et leur ordre'))}">⚙ ${esc(T('Réorganiser cette barre…'))}</button>`;
    const sameKids = (box, want) => { const cur = [...box.children]; return cur.length === want.length && want.every((x, i) => cur[i] === x); };
    const toRow = el => { if (!el.classList.contains('button') && el.matches('button, a')) { el.classList.add('button', 'secondary'); el.dataset.barCls = '1'; } };
    const toMenu = el => { if (el.dataset.barCls) { el.classList.remove('button', 'secondary'); delete el.dataset.barCls; } };

    /** UI.bars.arrange(row) : chaque bouton à sa place (rangée, ⋯ ou masqué) ; ce qui ne tient pas (mesuré par fit) va dans ⋯ */
    function arrange(row) {
        if (!row || !row.dataset.barKey) return;
        if (row.hasAttribute('data-bar-own')) { ownCfg(row); return; }
        prepare(row);
        let {more, menu} = parts(row);
        const P = plan(row), fit = Number.isFinite(row._barFit) ? row._barFit : Infinity;
        let shown = 0;
        const inRow = [], inMenu = [], hiddenEls = [];
        P.forEach(x => {
            if (x.st === 'hidden') { hiddenEls.push(x.el); return; }
            if (x.st === 'button') { if (pageHidden(x.el)) { inRow.push(x.el); return; } if (shown < fit) { shown++; inRow.push(x.el); x.el.removeAttribute('data-bar-over'); return; } x.el.setAttribute('data-bar-over', ''); inMenu.unshift(x.el); return; }
            inMenu.push(x.el);
        });
        // ce qui a débordé vient en tête du menu, dans l'ordre de la barre
        const over = inMenu.filter(el => el.hasAttribute('data-bar-over')), rest = inMenu.filter(el => !el.hasAttribute('data-bar-over'));
        over.reverse();
        P.forEach(x => { if (x.st !== 'button') x.el.removeAttribute('data-bar-over'); });
        hiddenEls.forEach(el => el.setAttribute('data-bar-hidden', '')); P.filter(x => x.st !== 'hidden').forEach(x => x.el.removeAttribute('data-bar-hidden'));
        const ro = readOnly();
        let cfg = menu?.querySelector(':scope > [data-bar-cfg]') || null;
        const menuVisible = [...over, ...rest].some(el => !pageHidden(el));
        const needMore = menuVisible || !ro;
        if (needMore && !more) { more = document.createElement('details'); more.className = 'ui-ph-more'; more.innerHTML = moreHtml(); menu = more.querySelector('.ui-ph-menu'); }
        if (!ro && menu && !cfg) { const t = document.createElement('div'); t.innerHTML = cfgHtml(); cfg = t.firstElementChild; }
        if (ro && cfg) { cfg.remove(); cfg = null; }
        const lead = [...row.children].filter(el => el.matches('.ui-ph-saved'));
        const others = [...row.children].filter(el => !el.hasAttribute('data-bar-item') && !el.matches('.ui-ph-saved, details.ui-ph-more'));
        inRow.forEach(toRow); [...over, ...rest, ...hiddenEls].forEach(toMenu);
        const wantRow = [...lead, ...inRow, ...(needMore ? [more] : []), ...others];
        if (!sameKids(row, wantRow)) wantRow.forEach(el => row.appendChild(el));
        if (menu) { const wantMenu = [...over, ...rest, ...hiddenEls, ...(cfg ? [cfg] : [])]; if (!sameKids(menu, wantMenu)) wantMenu.forEach(el => menu.appendChild(el)); }
        if (!needMore && more) { [...menu.children].forEach(el => { if (el.hasAttribute('data-bar-item')) row.insertBefore(el, more); }); more.remove(); }
        row.classList.add('bar-on');
        watch(row);
        const sig = [row.dataset.barKey, window.innerWidth <= SMALL ? 's' : 'l', P.map(x => `${x.id}:${x.st}:${pageHidden(x.el) ? 0 : 1}`).join(',')].join('|');
        if (row._barSig !== sig) { row._barSig = sig; schedule(row); }
    }
    /** une barre qui se range elle-même : seulement « ⚙ Réorganiser » au bout de son ⋯ */
    function ownCfg(row) {
        const menu = row.querySelector(':scope > details.ui-ph-more > .ui-ph-menu'); watch(row);
        if (!menu) return;
        const cfg = menu.querySelector(':scope > [data-bar-cfg]');
        if (readOnly()) { cfg?.remove(); return; }
        if (!cfg) menu.insertAdjacentHTML('beforeend', cfgHtml()); else if (cfg !== menu.lastElementChild) menu.appendChild(cfg);
        // une action ajoutée plus tard au ⋯ (🖼 Cadres de la page…) : « ⚙ Réorganiser » reste au bout
        if (!menu._barMo) { menu._barMo = new MutationObserver(() => { const c = menu.querySelector(':scope > [data-bar-cfg]'); if (c && c !== menu.lastElementChild) menu.appendChild(c); }); menu._barMo.observe(menu, {childList: true}); }
        if (!row._barSig) { row._barSig = 'own'; schedule(row); }
    }

    /* ── une seule ligne sur grand écran : ce qui ne tient pas passe dans ⋯ ── */
    let meas = null;
    const measurer = () => { if (meas && meas.isConnected) return meas; meas = document.createElement('div'); meas.className = 'ui-ph-actions bar-measure'; meas.setAttribute('aria-hidden', 'true'); document.body.appendChild(meas); return meas; };
    function widthOf(el, row) {
        if (el.parentElement === row && !pageHidden(el) && !el.hasAttribute('data-bar-hidden')) { const w = el.getBoundingClientRect().width; if (w) return w; }
        const box = measurer(), c = el.cloneNode(true);
        ['id', 'hidden', 'data-bar-hidden', 'data-bar-over'].forEach(a => c.removeAttribute(a));
        if (!c.classList.contains('button') && c.matches('button, a')) c.classList.add('button', 'secondary');
        box.appendChild(c); const w = c.getBoundingClientRect().width; c.remove(); return w;
    }
    function availOf(row) {
        const head = row.parentElement; if (!head) return Infinity;
        const cs = getComputedStyle(head), pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        // la barre se met à côté du titre si elle y tient (le titre garde 16rem), sinon dessous, sur toute la largeur : jamais sur 2 lignes
        return head.clientWidth - pad;
    }
    /** UI.bars.fit(row) : combien de boutons « Affiché » tiennent sur la ligne (les autres vont dans ⋯) */
    function fit(row) {
        if (!row.isConnected || !row.dataset.barKey) return;
        if (row.hasAttribute('data-bar-own')) return fitOwn(row);
        let n = Infinity;
        if (window.innerWidth > SMALL) {
            const avail = availOf(row), gap = parseFloat(getComputedStyle(row).columnGap) || 8;
            const P = plan(row).filter(x => x.st === 'button' && !pageHidden(x.el));
            const fixed = [...row.children].filter(el => !el.hasAttribute('data-bar-item') && !el.matches('details.ui-ph-more') && !pageHidden(el));
            const more = row.querySelector(':scope > details.ui-ph-more > summary');
            const moreW = (more ? more.getBoundingClientRect().width : 0) || 40;
            let used = fixed.reduce((s, el) => s + el.getBoundingClientRect().width + gap, 0) + moreW;
            n = 0;
            for (const x of P) { const w = widthOf(x.el, row) + gap; if (used + w > avail + 0.5) break; used += w; n++; }
            if (n === P.length) n = Infinity;
        }
        if (n !== (Number.isFinite(row._barFit) ? row._barFit : Infinity)) { row._barFit = n; arrange(row); }
    }
    /** une barre qui se range elle-même : les derniers boutons montrés passent en tête de son ⋯ tant que la ligne déborde */
    function fitOwn(row) {
        const more = row.querySelector(':scope > details.ui-ph-more'), menu = more?.querySelector(':scope > .ui-ph-menu');
        // d'abord, ce qui avait débordé revient à sa place
        [...(menu?.querySelectorAll(':scope > [data-bar-over]') || [])].forEach(el => {
            el.removeAttribute('data-bar-over'); if (el.dataset.barClass != null) { el.className = el.dataset.barClass; delete el.dataset.barClass; }
            if (el._barHome?.isConnected && el._barHome.parentElement === row) row.insertBefore(el, el._barHome); else if (more) row.insertBefore(el, more);
        });
        if (window.innerWidth <= SMALL || !menu || more.hidden) return;
        const avail = availOf(row);
        const movable = () => [...row.children].filter(el => el.matches('button, a.button') && !isFixed(el) && !pageHidden(el) && !el.matches('[data-bar-keep]'));
        // (pas scrollWidth : une rangée calée à droite déborde à gauche, sans barre de défilement)
        const need = () => { const kids = [...row.children].filter(el => !pageHidden(el) && getComputedStyle(el).display !== 'none'), gap = parseFloat(getComputedStyle(row).columnGap) || 8; return kids.reduce((s, el) => s + el.getBoundingClientRect().width, 0) + gap * Math.max(0, kids.length - 1); };
        let guard = 30;
        while (need() > avail + 1 && guard--) {
            const el = movable().pop(); if (!el) break;
            el._barHome = el.nextElementSibling; el.setAttribute('data-bar-over', '');
            el.dataset.barClass = el.className; el.classList.remove('button', 'secondary', 'small');
            menu.insertBefore(el, menu.firstElementChild);
        }
    }
    const pending = new Set(); let raf = 0;
    function schedule(row) { pending.add(row); if (!raf) raf = requestAnimationFrame(() => { raf = 0; const rows = [...pending]; pending.clear(); rows.forEach(r => { try { fit(r); } catch (e) { console.warn(e); } }); }); }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => entries.forEach(en => { const row = en.target._barRow; if (!row || !row.isConnected) return; const w = Math.round(en.contentRect.width); if (row._barW === w) return; row._barW = w; schedule(row); })) : null;
    function watch(row) { const head = row.parentElement; if (!head || head._barRow === row) return; head._barRow = row; ro?.observe(head); }
    window.addEventListener('resize', () => document.querySelectorAll('[data-bar-key].bar-on, [data-bar-key][data-bar-own]').forEach(schedule));
    document.fonts?.ready?.then(() => document.querySelectorAll('[data-bar-key].bar-on, [data-bar-key][data-bar-own]').forEach(r => { r._barSig = ''; schedule(r); }));

    /** la clé d'un en-tête sans clé donnée : module, onglet (listes, réglages), sorte de page, page d'un élément */
    function autoKey(head) {
        const st = A().state || {}, mod = st.module || 'page';
        const sub = mod === 'listes' ? st.listType : mod === 'maintenance' ? st.maintenanceTab : '';
        const pg = head.closest('.page');
        const pa = pg ? [...pg.attributes].find(a => /^data-[\w-]+-page$/.test(a.name) && a.value) : null;
        const cls = pg ? [...pg.classList].find(c => c !== 'page' && !/^(is-|has-|enq-|lc-)/.test(c)) : '';
        return ['auto', mod, sub, pa ? pa.value : cls, head.hasAttribute('data-ph-detail') ? 'detail' : ''].filter(Boolean).join(':');
    }

    /* ── ⚙ Réorganiser cette barre… ── */
    /** la rangée de boutons d'une clé (pas l'en-tête qui porte la même clé : UI.pageHeader({barKey})) */
    const rowFor = el => (el && el.matches('.page-header') ? el.querySelector(':scope > .ui-ph-actions') || el : el);
    const rowOf = key => { try { const all = [...document.querySelectorAll(`[data-bar-key="${CSS.escape(key)}"]`)].map(rowFor); return all.find(r => r && !r.matches('.page-header')) || null; } catch (_) { return null; } };
    const refresh = key => { const r = rowOf(key); if (r) { r._barSig = ''; r._barFit = Infinity; arrange(r); } };
    function rowHtml(x, i) {
        const nm = nameOf(x.el), m = nm.match(EMOJI_RE), icon = m ? m[1] : '•', label = m ? nm.slice(m[0].length) : nm;
        const seg = `<div class="segmented lc-hh-seg" role="radiogroup" aria-label="${esc(T('Où mettre « {nm} »', {nm: label}))}">${STATES.map(([v, l]) => `<button type="button" role="radio" data-hh-st="${v}" class="${x.st === v ? 'is-active' : ''}" aria-checked="${x.st === v}" tabindex="${x.st === v ? 0 : -1}">${esc(T(l))}</button>`).join('')}</div>`;
        return `<div class="order-row has-visibility lc-hh-row is-${x.st}" data-order-key="${esc(x.id)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(icon)}</span><b>${esc(label)}</b>${seg}<span class="page-actions"><button type="button" class="icon-button small" data-hh-move="-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-hh-move="1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}">↓</button></span></div>`;
    }
    /** la liste sans app-apparence.js : les mêmes gestes (états, ↑ / ↓, ⠿) */
    function bindList(list) {
        if (EXT().headButtonsList?.bind) return EXT().headButtonsList.bind(list);
        if (list.dataset.hhSeg) return; list.dataset.hhSeg = '1';
        const renum = () => [...list.querySelectorAll('.order-row .order-number')].forEach((n, i) => { n.textContent = String(i + 1).padStart(2, '0'); });
        list.addEventListener('click', e => {
            const b = e.target.closest('[data-hh-st]');
            if (b) { const row = b.closest('.order-row'); b.closest('.lc-hh-seg').querySelectorAll('[data-hh-st]').forEach(x => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); STATES.forEach(([v]) => row.classList.toggle('is-' + v, v === b.dataset.hhSt)); row.dispatchEvent(new Event('change', {bubbles: true})); return; }
            const mv = e.target.closest('[data-hh-move]'); if (!mv) return; const row = mv.closest('.order-row');
            if (mv.dataset.hhMove === '-1' && row.previousElementSibling) row.after(row.previousElementSibling); else if (mv.dataset.hhMove === '1' && row.nextElementSibling) row.before(row.nextElementSibling);
            renum(); mv.focus(); list.dispatchEvent(new Event('change', {bubbles: true}));
        });
        A().setupDragOrder?.(list);
        list.addEventListener('dragend', () => setTimeout(() => list.dispatchEvent(new Event('change', {bubbles: true})), 0));
    }
    /** UI.bars.open(row) : la fenêtre « Réorganiser cette barre » ; tout s'applique tout de suite, « ↶ Annuler » pour chaque changement */
    function open(row) {
        row = rowFor(row);
        if (!row || readOnly() || row.matches('.page-header')) return null;
        row.closest('details')?.removeAttribute('open'); row.querySelector('details.ui-ph-more')?.removeAttribute('open');
        if (row.hasAttribute('data-bar-own')) { if (typeof row._barOpen === 'function') return row._barOpen(); return null; }
        const key = row.dataset.barKey; prepare(row);
        const listed = () => { const r = rowOf(key) || row; prepare(r); return plan(r).filter(x => !pageHidden(x.el)); };
        const body = `<div class="lc-hh-dlg order-editor bar-cfg"><p class="muted">${esc(T('Pour chaque bouton : « Affiché » (dans la barre), « Dans ⋯ » (dans le menu ⋯) ou « Masqué » (nulle part : on le remet ici). Glisse ⠿, ou ↑ / ↓, pour l’ordre : il vaut aussi dans le menu ⋯.'))}</p>
            <div class="lc-hh-dlg-foot"><button type="button" class="button small secondary" data-ui-reset data-bar-reset>↺ ${esc(T('Réinitialiser'))}</button></div>
            <div class="order-list block-order-list lc-hh-order" data-bar-list></div>
            <p class="muted bar-cfg-note">${esc(T('« ⋯ » et « ⚙ Réorganiser cette barre… » restent toujours là. Sur un écran étroit, ce qui ne tient pas sur la ligne passe tout seul dans ⋯.'))}</p></div>`;
        const opener = EXT().openDialog;
        let dlg;
        if (opener) dlg = opener({eyebrow: T('BARRE D’ACTIONS'), title: T('Réorganiser cette barre'), wide: true, submitLabel: 'Fermer', onSubmit: () => true, body});
        else { dlg = document.createElement('dialog'); dlg.className = 'modal h-modal'; dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('BARRE D’ACTIONS'))}</span><h2>${esc(T('Réorganiser cette barre'))}</h2></div><button class="icon-button" type="submit" aria-label="${esc(T('Fermer'))}">×</button></div>${body}</form>`; document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal(); }
        dlg.classList.add('lc-hh-modal', 'bar-cfg-dlg'); dlg.dataset.barFor = key;
        const list = dlg.querySelector('[data-bar-list]');
        const draw = () => { list.innerHTML = listed().map(rowHtml).join(''); UI.scan?.(list); };
        draw(); bindList(list);
        ['input', 'change'].forEach(ev => dlg.addEventListener(ev, () => { dlg.dataset.dirty = ''; }));
        const read = () => { const rows = [...list.querySelectorAll('.order-row[data-order-key]')], prev = prefsOf(key), ids = rows.map(r => r.dataset.orderKey);
            const st = {...prev.st}; rows.forEach(r => { st[r.dataset.orderKey] = r.querySelector('[data-hh-st].is-active')?.dataset.hhSt || 'button'; });
            return {order: [...ids, ...prev.order.filter(k => !ids.includes(k))], st}; };
        UI.autoSaveDialog?.(dlg, {keys: [KEY], label: T('Barre d’actions'),
            save: () => { savePrefs(key, read()); refresh(key); },
            reload: () => { refresh(key); draw(); },
            reset: () => { savePrefs(key, null); refresh(key); }});
        if (!UI.autoSaveDialog) list.addEventListener('change', () => { savePrefs(key, read()); refresh(key); });
        return dlg;
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-bar-cfg]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const row = rowFor(b.closest('[data-bar-key]')); b.closest('details')?.removeAttribute('open');
        open(row);
    }, true);

    UI.bars = {KEY, STATES, prefsOf, savePrefs, prepare, plan, arrange, fit, open, autoKey, readOnly, schedule, nameOf};
})();
