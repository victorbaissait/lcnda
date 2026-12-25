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
 * - Gardé dans la base (et « 💾 Réglages enregistrés ») : « genealogie-barres » (avant : « lcnda-barres ») = {clé: {order: [ids], st: {id: 'button'|'menu'|'hidden'}, menu: [ids]}}
 *   (menu : l'ordre propre du ⋯, réglé dans la même fenêtre, section « Dans le menu ⋯ » ; vide = l'ordre de la barre).
 * - Dans ⋯, chaque place est une ligne de menu comme celles du menu de l'app (UI.menuAt) : colonne d'icône, nom, raccourci ;
 *   un interrupteur garde son interrupteur (à droite), un champ son champ ; « ⚙ Réorganiser cette barre… » toujours au bout, jamais grisé.
 * - Une place est à un seul endroit : un module qui ajoute une ligne au ⋯ à l'ouverture (🖼 Cadres de la page…) demande d'abord
 *   UI.bars.holds(⋯, sélecteur) : la barre l'a déjà (dans la barre, dans ⋯ ou masquée) → rien à ajouter.
 * - Consultation (kiosque), base en lecture seule, appareil invité : les choix gardés s'appliquent, « ⚙ Réorganiser » n'est pas proposé.
 * - Une barre qui se range elle-même (data-bar-own, ex. la page d'une enquête et ses « Boutons du haut ») : seulement le
 *   débordement dans ⋯ ; « ⚙ Réorganiser » appelle row._barOpen() (sa propre fenêtre).
 * - Les barres d'outils des pages sans en-tête (TOOLBARS : Graphiques, Statistiques, Monographie, Carte, la barre de la liste des
 *   Diagrammes ; et la barre d'une partie de page qui a 3 boutons ou plus) sont inscrites toutes seules (clé « outils:… ») ; elles gardent
 *   leur mise en page (à la ligne, ou qui défile : rien ne passe tout seul dans ⋯) ; le titre (sur-titre, nom) reste devant, l'espace (.spacer) juste avant ⋯ ; un groupe de boutons (gp-tools, map-tools, cht-ctl)
 *   est défait (chaque bouton à part) ; un champ et ce qui l'accompagne (étiquette + case, interrupteur + année, zoom) bougent ensemble.
 *   Un ⋯ qui contient un champ (liste, case, curseur) s'ouvre tel quel (le vrai champ, sous le ⋯) et non en menu de l'app.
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
    const KEY = 'genealogie-barres'; // (avant : « lcnda-barres », repris une fois par app.js, SETTING_RENAMES)
    const STATES = [['button', 'Affiché'], ['menu', 'Dans ⋯'], ['hidden', 'Masqué']];
    const SMALL = 600; // ≤ 600 px : la barre peut passer à la ligne
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;

    /* ── les choix gardés ── */
    const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    function prefsOf(key) {
        const p = all()[key] || {};
        const st = {}; if (p.st && typeof p.st === 'object') Object.entries(p.st).forEach(([k, v]) => { if (STATES.some(s => s[0] === v)) st[k] = v; });
        const ids = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 200) : []);
        return {order: ids(p.order), st, menu: ids(p.menu)};
    }
    function savePrefs(key, p) {
        const o = all();
        const menu = p && Array.isArray(p.menu) ? p.menu : [];
        if (!p || (!p.order.length && !Object.keys(p.st).length && !menu.length)) delete o[key]; else o[key] = {order: p.order, st: p.st, ...(menu.length ? {menu} : {})};
        try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (_) {}
    }

    /* ── les boutons d'une barre ── */
    const SKIP_DATA = /^data-(ui-|bar-|ia-|k-|tip|help|ph-|enq-hk|sc-|dirty|i18n|lc-)/;
    const textOf = el => (el.dataset.barLabel || [...el.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !n.matches('svg, .ui-badge, [aria-hidden="true"]:empty, select, option, output, textarea, input, .bar-mi-k'))).map(n => n.textContent).join(' ') || '').replace(/\s+/g, ' ').trim();
    const nameOf = el => { const t = textOf(el); const bare = t.replace(EMOJI_RE, '').trim(); return bare.length >= 2 ? t : (el.getAttribute('aria-label') || el.title || t || '•').trim(); };
    function idFor(el) {
        if (el.id) return '#' + el.id;
        const a = [...el.attributes].find(x => x.name.startsWith('data-') && !SKIP_DATA.test(x.name));
        if (a) return a.name.slice(5) + (/^[a-z][\w-]{0,23}$/i.test(a.value) ? '=' + a.value : '');
        return 't:' + fold(nameOf(el).replace(EMOJI_RE, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
    }
    const isBlank = el => !el.textContent.trim() && !el.querySelector('button, input, select, img, svg, canvas') && !el.matches('button, input, select, img, svg') && !el.getAttribute('aria-label') && !el.title; // (une place vide : rien à ranger)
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
    /** l'ordre du ⋯ : celui que l'on a réglé (prefs.menu), sinon celui de la barre ; un nouveau venu reste après son voisin */
    function menuOrder(key, els) {
        const want = prefsOf(key).menu; if (!want.length) return els;
        const byId = new Map(els.map(el => [el.dataset.barItem, el]));
        const out = want.filter(id => byId.has(id)).map(id => byId.get(id));
        els.forEach((el, i) => { if (out.includes(el)) return; const prev = els.slice(0, i).reverse().find(x => out.includes(x)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, el); });
        return out;
    }
    const moreHtml = () => `<summary class="button secondary ui-ph-more-btn" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</summary><div class="ui-ph-menu" role="menu"></div>`;
    const cfgHtml = () => `<button type="button" data-bar-cfg title="${esc(T('Ranger les boutons de cette barre : affichés, dans ⋯ ou masqués, et leur ordre'))}">⚙️ ${esc(T('Réorganiser cette barre…'))}</button>`;
    const sameKids = (box, want) => { const cur = [...box.children]; return cur.length === want.length && want.every((x, i) => cur[i] === x); };
    const toRow = el => { undeco(el); if (!el.classList.contains('button') && el.matches('button, a')) { el.classList.add('button', 'secondary'); el.dataset.barCls = '1'; } };
    const toMenu = el => { if (el.dataset.barCls) { el.classList.remove('button', 'secondary'); delete el.dataset.barCls; } deco(el); };

    /* ── dans ⋯ : une ligne de menu, comme celles du menu de l'app (UI.menuAt) — icône · nom · raccourci ; un interrupteur, à droite ── */
    const DECO = 'data-bar-deco';
    const keyOf = b => { const k = ((b.getAttribute('title') || '').match(/\(([^()]{1,12})\)/) || [])[1] || ''; return /[⌘⇧⌥⌃]|Ctrl|Maj/.test(k) ? k : ''; };
    const firstText = host => [...host.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    function deco(el) {
        el.classList.add('bar-mi');
        const host = el.matches('button, a, label') ? el : el.querySelector(':scope > button:only-child, :scope > a:only-child, :scope > label:first-child');
        el.classList.toggle('bar-mi-wrap', !!host && host !== el && host.matches('button, a'));
        el.classList.toggle('bar-mi-switch', !!el.querySelector(':scope > input[type="checkbox"], :scope > label > input[type="checkbox"]') && !!el.querySelector('input[type="checkbox"] + i'));
        el.classList.toggle('bar-mi-note', !host && !el.querySelector('button, a, input, select, textarea'));
        const box = host || el;
        if (box.querySelector(`:scope > .bar-mi-ico[${DECO}]`)) return; // (déjà fait)
        const ico = document.createElement('span'); ico.className = 'bar-mi-ico ui-actmenu-ico'; ico.setAttribute('aria-hidden', 'true'); ico.setAttribute(DECO, ''); ico.setAttribute('data-i18n-off', '');
        const tn = firstText(box), t0 = tn ? tn.textContent.trim() : '';
        // une icône en tête (🖨 Imprimer), ou un bouton qui n'a qu'un signe (⛶) : dans la colonne d'icône
        const m = tn && (tn.textContent.trimStart().match(EMOJI_RE) || (box.matches('button, a') && [...t0].length <= 2 && !/[\p{L}\p{N}]/u.test(t0) ? [tn.textContent.trimStart(), t0] : null));
        if (m) { ico.textContent = m[1]; tn.textContent = tn.textContent.trimStart().slice(m[0].length); }
        const svg = !m && box.querySelector(':scope > svg');
        if (svg) ico.appendChild(svg.cloneNode(true)); // (un bouton icône : son dessin dans la colonne d'icône, le vrai reste caché)
        if (svg) svg.setAttribute('data-bar-svg', '');
        box.insertBefore(ico, m ? tn : (box.matches('label') && box.querySelector(':scope > input[type="checkbox"] + i') ? firstText(box) || null : box.firstChild));
        // un bouton sans nom écrit (⛶) : son nom (bulle) à côté
        const said = [...box.childNodes].filter(n => !(n.nodeType === 1 && (n.hasAttribute(DECO) || n.matches('svg, select, input, output, textarea, i')))).map(n => n.textContent).join(' ').replace(EMOJI_RE, '').trim();
        if (said.length < 2 && box.matches('button, a')) { const nm = (box.getAttribute('aria-label') || box.title || '').replace(/\s*\([^()]*\)\s*$/, '').trim(); if (nm) { const l = document.createElement('span'); l.className = 'bar-mi-lbl'; l.setAttribute(DECO, ''); l.textContent = nm; ico.after(l); } }
        const k = box.matches('button, a') ? keyOf(box) : '';
        if (k) { const c = document.createElement('kbd'); c.className = 'bar-mi-k ui-actmenu-k'; c.setAttribute(DECO, ''); c.setAttribute('aria-hidden', 'true'); c.dataset.k = k; c.innerHTML = A().keys?.html ? A().keys.html(k) : esc(k); box.appendChild(c); } // (un <kbd> : le menu de l'app y lit le raccourci, app-actions.js)
    }
    function undeco(el) {
        if (!el.classList.contains('bar-mi')) return;
        el.classList.remove('bar-mi', 'bar-mi-wrap', 'bar-mi-switch', 'bar-mi-note');
        el.querySelectorAll(`[${DECO}]`).forEach(d => { if (d.classList.contains('bar-mi-ico') && !d.querySelector('svg') && d.textContent) d.replaceWith(document.createTextNode(d.textContent + ' ')); else d.remove(); });
        el.querySelectorAll('[data-bar-svg]').forEach(s => s.removeAttribute('data-bar-svg'));
        el.normalize();
    }
    /** UI.bars.holds(el, sel) : la barre de « el » (son ⋯, une de ses places) a-t-elle déjà une place qui répond à sel (montrée, dans ⋯ ou masquée) ? */
    const holds = (el, sel) => { const bar = el?.closest?.('[data-bar-key]'); if (!bar) return false; const box = bar.closest('.page-header') || bar; try { return !!box.querySelector(sel); } catch (_) { return false; } };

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
        const over = inMenu.filter(el => el.hasAttribute('data-bar-over')), rest = menuOrder(row.dataset.barKey, inMenu.filter(el => !el.hasAttribute('data-bar-over')));
        over.reverse();
        P.forEach(x => { if (x.st !== 'button') x.el.removeAttribute('data-bar-over'); });
        hiddenEls.forEach(el => el.setAttribute('data-bar-hidden', '')); P.filter(x => x.st !== 'hidden').forEach(x => x.el.removeAttribute('data-bar-hidden'));
        const ro = readOnly();
        let cfg = menu?.querySelector(':scope > [data-bar-cfg]') || null;
        const menuVisible = [...over, ...rest].some(el => !pageHidden(el));
        const needMore = menuVisible || !ro || !!UI.allerVers?.inBar?.(row); // (en consultation, le ⋯ reste pour « 🔗 Aller vers… », app-aller-vers.js)
        if (needMore && !more) { more = document.createElement('details'); more.className = 'ui-ph-more'; more.innerHTML = moreHtml(); menu = more.querySelector('.ui-ph-menu'); }
        if (!ro && menu && !cfg) { const t = document.createElement('div'); t.innerHTML = cfgHtml(); cfg = t.firstElementChild; }
        if (ro && cfg) { cfg.remove(); cfg = null; }
        const lead = [...row.children].filter(el => el.matches('.ui-ph-saved, [data-bar-lead]'));
        const gaps = [...row.children].filter(el => el.matches('[data-bar-gap]')); // (une barre d'outils : l'espace, puis ⋯ tout au bout)
        const others = [...row.children].filter(el => !el.hasAttribute('data-bar-item') && !el.matches('.ui-ph-saved, [data-bar-lead], [data-bar-gap], details.ui-ph-more'));
        inRow.forEach(toRow); [...over, ...rest, ...hiddenEls].forEach(toMenu); if (cfg) deco(cfg);
        const wantRow = [...lead, ...inRow, ...gaps, ...(needMore ? [more] : []), ...others];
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
        if (c.classList.contains('bar-mi')) { c.querySelectorAll(`[${DECO}]`).forEach(d => { if (d.classList.contains('bar-mi-ico') && !d.querySelector('svg')) d.replaceWith(document.createTextNode(d.textContent + ' ')); else d.remove(); }); c.querySelectorAll('[data-bar-svg]').forEach(x => x.removeAttribute('data-bar-svg')); c.classList.remove('bar-mi', 'bar-mi-wrap', 'bar-mi-switch', 'bar-mi-note'); }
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
        if (!row.hasAttribute('data-bar-nofit') && window.innerWidth > SMALL) { // (data-bar-nofit : une barre d'outils garde sa mise en page : à la ligne, ou qui défile)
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
    /* le nom montré dans la fenêtre (jamais la clé gardée, data-bar-item, qui ne change pas) : [icône, nom].
     * data-bar-name (sur la place, ou sur son enfant) : un nom choisi, pour ce qui montre une valeur (« 3 679 évt » → « Nombre d’événements ») ;
     * plusieurs boutons dans une place : leurs noms, séparés par « · » ; sans icône : une colonne vide (pas de « • »). */
    const LEADING = /^((?:(?![\p{L}\p{N}«»"“”'’(\[…]).)+)/u, TRAIL = /\s*[▾▼⌄]\s*$/u;
    const split = nm => { const t = String(nm || '').replace(/\s+/g, ' ').trim().replace(TRAIL, ''), m = t.match(LEADING); return m && t.length > m[0].length ? [m[0].trim(), t.slice(m[0].length).trim()] : [/[\p{L}\p{N}]/u.test(t) ? '' : t, /[\p{L}\p{N}]/u.test(t) ? t : '']; };
    function display(el) {
        const own = el.dataset.barName || el.querySelector(':scope > [data-bar-name]')?.dataset.barName; if (own) return split(T(own));
        if (!el.matches('button, a, label, details')) {
            const many = [...el.querySelectorAll('button, a, label')].filter(b => !b.hidden && !b.parentElement.closest('button, a, label') && !b.closest('.bar-mi-k')).map(b => split(textOf(b))).filter(x => x[1].length >= 2);
            if (many.length > 1) return [many[0][0], [...new Set(many.map(x => x[1]))].join(' · ')];
        }
        const [icon, label] = split(nameOf(el)), tx = el.textContent.trim();
        return [icon || ([...tx].length <= 3 && !/[\p{L}\p{N}]/u.test(tx) ? tx : ''), label || (el.getAttribute('aria-label') || el.title || T('Bouton sans nom')).trim()];
    }
    function rowHtml(x, i) {
        const [icon, label] = display(x.el);
        const seg = `<div class="segmented lc-hh-seg" role="radiogroup" aria-label="${esc(T('Où mettre « {nm} »', {nm: label}))}">${STATES.map(([v, l]) => `<button type="button" role="radio" data-hh-st="${v}" class="${x.st === v ? 'is-active' : ''}" aria-checked="${x.st === v}" tabindex="${x.st === v ? 0 : -1}">${esc(T(l))}</button>`).join('')}</div>`;
        return `<div class="order-row has-visibility lc-hh-row is-${x.st}" data-order-key="${esc(x.id)}" data-lrs-text="${esc(x.el.title || '')}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(icon)}</span><b>${esc(label)}</b>${seg}<span class="page-actions"><button type="button" class="icon-button small" data-hh-move="-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-hh-move="1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}">↓</button></span></div>`;
    }
    /** une ligne de l'ordre du ⋯ : ⠿, n°, icône, nom, ↑ / ↓ (pas d'état : tout y est « Dans ⋯ ») */
    function menuRowHtml(x, i) {
        const [icon, label] = display(x.el);
        return `<div class="order-row lc-hh-row bar-mrow" data-menu-key="${esc(x.id)}" data-lrs-text="${esc(x.el.title || '')}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(icon)}</span><b>${esc(label)}</b><span class="page-actions"><button type="button" class="icon-button small" data-hh-move="-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter « {nm} » dans le menu ⋯', {nm: label}))}">↑</button><button type="button" class="icon-button small" data-hh-move="1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre « {nm} » dans le menu ⋯', {nm: label}))}">↓</button></span></div>`;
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
        const listed = () => { const r = rowOf(key) || row; prepare(r); return plan(r).filter(x => !pageHidden(x.el) && !isBlank(x.el)); };
        const body = `<div class="lc-hh-dlg order-editor bar-cfg"><p class="muted">${esc(T('Pour chaque bouton : « Affiché » (dans la barre), « Dans ⋯ » (dans le menu ⋯) ou « Masqué » (nulle part : on le remet ici). Glisse ⠿, ou ↑ / ↓, pour l’ordre dans la barre ; l’ordre du menu ⋯ se règle plus bas.'))}</p>
            <div class="lc-hh-dlg-foot"><button type="button" class="button small secondary" data-ui-reset data-bar-reset>↺ ${esc(T('Remettre comme au départ'))}</button></div>
            <div class="bar-cfg-main"><div class="order-list block-order-list lc-hh-order" data-bar-list></div></div>
            <section class="bar-cfg-menu" data-bar-msec><div class="bar-cfg-mhead"><h3>${esc(T('Ordre dans le menu ⋯'))}</h3><button type="button" class="button small secondary" data-bar-mreset title="${esc(T('L’ordre du menu ⋯ redevient celui de la barre'))}">↺ ${esc(T('Remettre comme au départ'))}</button></div>
            <p class="muted">${esc(T('Glisse ⠿, ou ↑ / ↓, pour ranger ce qui est « Dans ⋯ ». « ⚙ Réorganiser cette barre… » reste toujours en dernier.'))}</p>
            <div class="order-list block-order-list lc-hh-order bar-cfg-mlist" data-bar-mlist></div></section>
            <p class="muted bar-cfg-note">${esc(T('« ⋯ » et « ⚙ Réorganiser cette barre… » restent toujours là. Sur un écran étroit, ce qui ne tient pas sur la ligne passe tout seul dans ⋯.'))}</p></div>`;
        const opener = EXT().openDialog;
        let dlg;
        if (opener) dlg = opener({eyebrow: T('BARRE D’ACTIONS'), title: T('Réorganiser cette barre'), wide: true, submitLabel: 'Fermer', onSubmit: () => true, body});
        else { dlg = document.createElement('dialog'); dlg.className = 'modal h-modal'; dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('BARRE D’ACTIONS'))}</span><h2>${esc(T('Réorganiser cette barre'))}</h2></div><button class="icon-button" type="submit" aria-label="${esc(T('Fermer'))}">×</button></div>${body}</form>`; document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal(); }
        dlg.classList.add('lc-hh-modal', 'bar-cfg-dlg'); dlg.dataset.barFor = key;
        const list = dlg.querySelector('[data-bar-list]'), mlist = dlg.querySelector('[data-bar-mlist]');
        const draw = () => { list.innerHTML = listed().map(rowHtml).join(''); UI.scan?.(list); };
        // ⋯ : ce qui y est (« Dans ⋯ »), dans son ordre à lui ; redessiné quand ce qui y est change (pas pendant qu'on le range : le focus reste sur ↑ / ↓)
        const inMenu = (natural = false) => { const xs = listed().filter(x => x.st === 'menu'), byEl = new Map(xs.map(x => [x.el, x])); return natural ? xs : menuOrder(key, xs.map(x => x.el)).map(el => byEl.get(el)); };
        const drawMenu = (force = false, natural = false) => { const xs = inMenu(natural), ids = xs.map(x => x.id).join('|');
            if (!force && ids.split('|').sort().join('|') === [...mlist.querySelectorAll('[data-menu-key]')].map(r => r.dataset.menuKey).sort().join('|') && mlist.childElementCount) return;
            mlist.innerHTML = xs.length ? xs.map(menuRowHtml).join('') : `<p class="muted bar-cfg-empty">${esc(T('Rien dans ⋯ pour l’instant : choisis « Dans ⋯ » sur une ligne plus haut.'))}</p>`;
            dlg.querySelector('[data-bar-mreset]').disabled = !prefsOf(key).menu.length && !natural; UI.scan?.(mlist); };
        draw(); bindList(list); drawMenu(true); bindList(mlist);
        mlist.addEventListener('change', () => { if (mlist.dataset.moved !== 'reset') mlist.dataset.moved = '1'; });
        dlg.querySelector('[data-bar-mreset]').addEventListener('click', e => { e.preventDefault(); mlist.dataset.moved = 'reset'; drawMenu(true, true); mlist.dispatchEvent(new Event('change', {bubbles: true})); });
        ['input', 'change'].forEach(ev => dlg.addEventListener(ev, () => { dlg.dataset.dirty = ''; }));
        const read = () => { const rows = [...list.querySelectorAll('.order-row[data-order-key]')], prev = prefsOf(key), ids = rows.map(r => r.dataset.orderKey);
            const st = {...prev.st}; rows.forEach(r => { st[r.dataset.orderKey] = r.querySelector('[data-hh-st].is-active')?.dataset.hhSt || 'button'; });
            const mv = mlist.dataset.moved, menu = mv === 'reset' ? [] : mv ? [...mlist.querySelectorAll('[data-menu-key]')].map(r => r.dataset.menuKey) : prev.menu; mlist.dataset.moved = '';
            return {order: [...ids, ...prev.order.filter(k => !ids.includes(k))], st, menu}; };
        const saveNow = () => { savePrefs(key, read()); refresh(key); drawMenu(); dlg.querySelector('[data-bar-mreset]').disabled = !prefsOf(key).menu.length; };
        UI.autoSaveDialog?.(dlg, {keys: [KEY], label: T('Barre d’actions'), onChange: () => UI.settingsRebase?.(), // (son « ↶ Annuler » suffit : pas de second « Réglage changé » d’une page de Réglages)
            save: saveNow,
            reload: () => { refresh(key); draw(); drawMenu(true); },
            reset: () => { savePrefs(key, null); refresh(key); }});
        if (!UI.autoSaveDialog) [list, mlist].forEach(l => l.addEventListener('change', saveNow));
        return dlg;
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-bar-cfg]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const row = rowFor(b.closest('[data-bar-key]')); b.closest('details')?.removeAttribute('open');
        open(row);
    }, true);

    /* ── les barres d'outils des pages sans en-tête (Graphiques, Statistiques, Monographie, Carte, liste des Diagrammes) ── */
    const TOOLBARS = [
        {sel: '.tool-strip', tool: true, key: () => { const st = A().state || {}, m = st.module || 'page'; return `outils:${m}${m === 'graphiques' ? ':' + (st.graphMode === 'stats' ? 'stats' : st.graphMode || '') : ''}`; }},
        {sel: '.dgo-bar', tool: true, key: () => 'outils:diagrammes'},
        // la barre d'une partie de page (« PIÈCES — Médias évalués » d'une enquête…) : à partir de 3 boutons
        {sel: '.section-title > .page-actions', min: 3, key: row => { const st = A().state || {}, sec = row.parentElement;
            const nm = fold(sec.querySelector('.eyebrow')?.textContent || sec.querySelector('h2, h3, h4')?.textContent || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
            return nm ? `outils:${st.module || 'page'}:${nm}` : ''; }},
    ];
    const LEAD = '.eyebrow, strong, .ld-count, h1, h2, h3';            // devant, jamais rangé : où l'on est, de qui l'on parle, combien
    const GAP = '.spacer, .dgo-sp';                                    // l'espace : juste avant ⋯
    const SPLIT = '.gp-tools, .map-tools, .cht-ctl, [data-bar-split]';  // un groupe de boutons : chacun à part
    const JOIN = 'input, select, textarea, output, .gp-marks-n';       // un champ seul : avec ce qui le précède (son étiquette, son interrupteur)
    const GENERIC = /^(button|small|secondary|icon|icon-button|ui-toggle|muted|ui-select|is-active|has-active)$/;
    let nSeq = 0;
    /** un id stable (pas le texte, qui change avec un nombre ou la langue) : son id, son data-…, celui de son champ, sa classe */
    function toolId(el) {
        if (el.id) return '#' + el.id;
        const own = [...el.attributes].find(x => x.name.startsWith('data-') && !SKIP_DATA.test(x.name)); if (own) return idFor(el);
        const inner = el.querySelector('[id], button, input, select'); if (inner?.id) return '#' + inner.id;
        const ia = inner && [...inner.attributes].find(x => x.name.startsWith('data-') && !SKIP_DATA.test(x.name));
        if (ia) return 'in:' + ia.name.slice(5);
        const cls = [...el.classList].find(c => !GENERIC.test(c) && !c.startsWith('bar-')); if (cls) return '.' + cls;
        return 't:' + fold(nameOf(el).replace(EMOJI_RE, '')).replace(/[0-9]+/g, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
    }
    /** le nom d'une place de la barre (sans le texte de ses listes ni de ses valeurs ; « − Zoom ＋ » → « Zoom ») */
    function toolName(el) {
        const c = el.cloneNode(true); c.querySelectorAll('select, option, output, textarea, input, .sr, [hidden], svg, .bar-mi-k').forEach(x => x.remove());
        const parts = [], walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); while (walk.nextNode()) parts.push(walk.currentNode.textContent); // (« − » « Zoom » « ＋ » : des mots à part)
        let t = parts.join(' ').replace(/\s+/g, ' ').trim();
        const words = t.split(' '), keep = words.filter(w => !/^[−＋+–-]$/.test(w));
        if (keep.length && keep.length < words.length) t = keep.join(' ');
        if (t.replace(EMOJI_RE, '').trim().length >= 2) return t;
        const ctl = el.matches('button, a, input, select') ? el : el.querySelector('button, a, input, select');
        return (el.getAttribute('aria-label') || el.title || ctl?.getAttribute('aria-label') || ctl?.title || t || '').trim();
    }
    /** UI.bars.tool(row, key) : une barre d'outils devient une barre à la carte (idempotent : appelé à chaque changement de la page) */
    function tool(row, key, o = {}) {
        if (!row || !key) return;
        if (row.dataset.barKey !== key) { row.dataset.barKey = key; row._barSig = ''; row._barFit = Infinity; }
        row.setAttribute('data-bar-nofit', ''); // (elle garde sa mise en page : la barre des graphiques passe à la ligne, celle de la carte défile ; rien ne passe tout seul dans ⋯)
        if (o.tool) row.setAttribute('data-bar-tool', '');
        const kids = () => [...row.children];
        // 1. un groupe de boutons : chacun à part (le groupe reste, vide : la page sait qu'elle l'a posé)
        kids().forEach(g => { if (!g.matches(SPLIT) || g.hasAttribute('data-bar-item') || g.hasAttribute('data-bar-split-done')) return;
            const kids = [...g.children]; let at = g; kids.forEach(k => { at.after(k); at = k; }); g.textContent = '';
            // (sa marque — data-gp-tools… — passe à son premier bouton : la page la retrouve, et elle se voit)
            if (kids[0]) [...g.attributes].filter(x => x.name.startsWith('data-') && !x.name.startsWith('data-bar-')).forEach(x => { if (!kids[0].hasAttribute(x.name)) kids[0].setAttribute(x.name, x.value); g.removeAttribute(x.name); }); g.setAttribute('data-bar-split-done', ''); g.setAttribute('data-bar-gap', ''); g.setAttribute('data-bar-fixed', ''); });
        // 2. un champ seul : avec ce qui le précède (une seule place)
        kids().forEach(el => { if (!el.matches(JOIN) || el.hasAttribute('data-bar-item')) return;
            const prev = el.previousElementSibling; if (!prev || prev.matches('[data-bar-fixed], [data-bar-lead], [data-bar-gap], details.ui-ph-more')) return;
            let unit = prev;
            if (!prev.classList.contains('bar-unit')) { unit = document.createElement('span'); unit.className = 'bar-unit';
                ['barItem', 'barN', 'barDef'].forEach(k => { if (prev.dataset[k] != null) { unit.dataset[k] = prev.dataset[k]; delete prev.dataset[k]; } });
                unit.dataset.barLabel = toolName(prev); prev.before(unit); unit.appendChild(prev); if (!unit.dataset.barItem) unit.dataset.barItem = toolId(prev); }
            unit.appendChild(el); });
        // 3. ce qui ne se range pas : devant (le titre), l'espace (avant ⋯)
        kids().forEach(el => { if (el.hasAttribute('data-bar-item') || el.matches('details.ui-ph-more')) return;
            if (el.matches(GAP)) { el.setAttribute('data-bar-gap', ''); el.setAttribute('data-bar-fixed', ''); }
            else if (el.matches(LEAD) && !el.querySelector('button, input, select, a')) { el.setAttribute('data-bar-lead', ''); el.setAttribute('data-bar-fixed', ''); } });
        // 4. l'ordre de la page : chaque nouveau venu à côté de son voisin (posé avant l'espace : avant lui ; ajouté au bout : au bout)
        const list = kids().filter(el => !el.matches('details.ui-ph-more')), more = row.querySelector(':scope > details.ui-ph-more');
        const num = el => Number(el.dataset.barN), has = el => el.dataset.barN != null && Number.isFinite(num(el));
        const all = () => [...list, ...(more ? [...more.querySelectorAll(':scope > .ui-ph-menu > *')] : [])].filter(has);
        if (!all().length) list.forEach((el, i) => { el.dataset.barN = String(i); });
        else list.forEach(el => { if (has(el)) return;
            const max = Math.max(0, ...all().map(num));
            const next = el.nextElementSibling, prev = el.previousElementSibling;
            if (more && (more.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) el.dataset.barN = String(max + 1);
            else if (next && has(next)) el.dataset.barN = String(num(next) - 0.001 + (++nSeq) * 1e-7);
            else if (prev && has(prev)) el.dataset.barN = String(num(prev) + (++nSeq) * 1e-7);
            else el.dataset.barN = String(max + 1); });
        // 5. un id stable et un nom lisible pour chaque place
        const used = new Set(all().map(el => el.dataset.barItem).filter(Boolean));
        list.forEach(el => { if (isFixed(el) || el.hasAttribute('data-bar-item')) return;
            if (!el.dataset.barLabel) { const nm = toolName(el); if (nm) el.dataset.barLabel = nm; }
            const id = toolId(el); let k = id, i = 2; while (used.has(k)) k = `${id}-${i++}`; used.add(k); el.dataset.barItem = k; });
        prepare(row, el => (el.hasAttribute('data-ph-more') ? 'menu' : 'button'));
        arrange(row);
        // (le même ⋯ que celui que posait heritage-cadres-pages.js au bout d'une barre d'outils : son allure, cadres.css ; jamais exporté)
        if (row.matches('.tool-strip')) row.querySelector(':scope > details.ui-ph-more')?.classList.add('cadres-tb-more', 'no-export');
    }
    let scanQ = false;
    const scan = () => { scanQ = false; const ws = document.getElementById('workspace'); if (!ws) return;
        const ctl = el => el.matches('button, a.button, label, select, details, .segmented') && !el.hidden;
        TOOLBARS.forEach(c => ws.querySelectorAll(c.sel).forEach(row => { if (row.closest('dialog, .page-header, .ui-actmenu, .ui-ph-menu, [data-bar-own]')) return;
            if (c.min && !row.dataset.barKey && [...row.children].filter(ctl).length < c.min) return; // (moins de 3 boutons : pas de ⋯)
            try { tool(row, row.getAttribute('data-bar-key-fixed') || c.key(row), c); } catch (e) { console.warn(e); } })); };
    const startScan = () => { const ws = document.getElementById('workspace'); if (!ws) { setTimeout(startScan, 400); return; }
        new MutationObserver(() => { if (scanQ) return; scanQ = true; requestAnimationFrame(scan); }).observe(ws, {childList: true, subtree: true}); scan(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startScan); else startScan();

    /* ── un ⋯ qui contient un champ (liste, case, curseur, texte) : il s'ouvre tel quel, sous le ⋯ (pas en menu de l'app) ── */
    const MENU_OK = 'button, a[href], label.button, label[for], label:has(input[type=file]), [data-bar-cfg]';
    /** UI.bars.rich(details) : vrai si le menu ⋯ d'une barre a quelque chose que le menu de l'app ne sait pas montrer */
    const rich = d => { const menu = d?.querySelector(':scope > .ui-ph-menu'); if (!menu || !d.parentElement?.hasAttribute('data-bar-key')) return false;
        return [...menu.children].some(el => !el.hidden && !el.hasAttribute('data-bar-hidden') && el.style.display !== 'none' && !isBlank(el) && !el.matches(MENU_OK)); };
    const placeMenu = d => { const menu = d.querySelector(':scope > .ui-ph-menu'), sum = d.querySelector(':scope > summary'); if (!menu || !sum) return;
        // (fixe : la barre peut couper ce qui dépasse) ; calé à droite du ⋯, jamais hors de l'écran
        const r = sum.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
        menu.classList.add('bar-menu-open');
        const below = innerHeight - r.bottom - 18, above = r.top - 18, up = below < 280 && above > below; // (peu de place dessous : au-dessus du ⋯)
        const left = Math.round(Math.max(8, Math.min(r.right - w, innerWidth - w - 8)));
        menu.style.cssText = `position:fixed;${up ? `bottom:${Math.round(innerHeight - r.top + 6)}px;top:auto` : `top:${Math.round(r.bottom + 6)}px;bottom:auto`};left:${left}px;right:auto;width:${w}px;max-width:${w}px;max-height:${Math.max(160, Math.round(up ? above : below))}px;overflow:auto;z-index:400`; };
    document.addEventListener('toggle', e => { const d = e.target; if (!(d instanceof Element) || !d.matches('[data-bar-key] > details.ui-ph-more')) return;
        const menu = d.querySelector(':scope > .ui-ph-menu'); if (!menu) return;
        d.parentElement.classList.toggle('bar-menu-up', d.open); // (la barre passe devant le reste de la page tant que son ⋯ est ouvert)
        // (un ⋯ ouvert hors de l'écran — par un raccourci, par le code — : on le ramène d'abord à l'écran, sinon son menu fixe serait placé hors de vue)
        if (d.open) { const sr = d.querySelector(':scope > summary')?.getBoundingClientRect(); if (sr && (sr.bottom < 0 || sr.top > innerHeight)) d.querySelector(':scope > summary').scrollIntoView({block: 'nearest'}); placeMenu(d); }
        else { menu.classList.remove('bar-menu-open'); menu.style.cssText = ''; } }, true);
    window.addEventListener('scroll', e => document.querySelectorAll('[data-bar-key] > details.ui-ph-more[open]').forEach(d => { if (!(e.target instanceof Node && d.contains(e.target))) placeMenu(d); }), true); // (pas quand on fait défiler le menu lui-même)

    /* 📱 sur un téléphone, la page entière défile sous la barre du haut (collée) : « aller à un bloc », Tab, un lien vers une section
     * s'arrêtent juste sous elle, pas derrière (scroll-padding ne se transmet pas aux enfants : aucun style à recalculer) */
    const tb = document.querySelector('.topbar');
    if (tb && typeof ResizeObserver === 'function') {
        let was = '';
        const pad = () => { const h = /sticky|fixed/.test(getComputedStyle(tb).position) ? tb.offsetHeight : 0, v = h && h < innerHeight / 2 ? `${h + 8}px` : ''; if (v !== was) document.documentElement.style.scrollPaddingTop = was = v; };
        new ResizeObserver(pad).observe(tb); window.addEventListener('resize', pad);
    }

    UI.bars = {KEY, STATES, prefsOf, savePrefs, prepare, plan, arrange, fit, open, autoKey, readOnly, schedule, nameOf, display, tool, rich, holds, menuOrder};
})();
