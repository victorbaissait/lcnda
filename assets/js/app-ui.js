/* LCNDA — 🧩 Les composants communs validés (docs/REGLES-INTERFACE.md, C1 à C8 et E1 à E5 ; mode d'emploi : docs/UI.md).
 * Maquettes : docs/design/champs-communs.html et docs/design/editeurs.html. Styles : assets/css/ui.css.
 * API : window.LCNDA_UI (et window.LCNDA_APP.ui). Les cases de recherche, couleurs et curseurs déjà présents
 * reçoivent l'habillage tout seuls (même élément, mêmes écouteurs) ; data-ui-off sur un élément ou un parent l'exclut.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (text, vars) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(text, vars) : String(text ?? '')); // 🌐 app-i18n.js
    const dire = s => window.LCNDA_I18N?.translateText?.(s) ?? s; // une phrase composée (« Couleur : … »), même dans une zone que la traduction automatique ne touche pas
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const store = {
        get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    };
    const fire = (el, type) => el.dispatchEvent(new Event(type, {bubbles: true}));
    const isOff = el => !!el.closest?.('[data-ui-off]');
    let known = null; // (scan : ce qui se voit est lu d'un coup avant de poser les cases ; sinon la page entière est remise en forme à chaque case)
    const shown = el => known?.get(el) ?? (el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
    const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${(Number(n) || 0).toLocaleString('fr-FR')} ${Math.abs(Number(n) || 0) < 2 ? one : (many || one + 's')}`);
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));

    /* la valeur d'un champ changée par le code (champ.value = …) met aussi l'habillage à jour */
    const VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const rawSet = (inp, v) => VALUE.set.call(inp, v);
    const rawGet = inp => VALUE.get.call(inp);
    function watchValue(inp, cb) {
        if (!inp._uiWatch) {
            inp._uiWatch = [];
            Object.defineProperty(inp, 'value', {configurable: true, get() { return rawGet(this); }, set(v) { rawSet(this, v); this._uiWatch.forEach(f => { try { f(); } catch (_) {} }); }});
            inp.form?.addEventListener('reset', () => setTimeout(() => inp._uiWatch.forEach(f => f())));
        }
        inp._uiWatch.push(cb);
    }

    /* petite fenêtre posée sous un élément (couleurs, aide) : au-dessus de tout, même d'une fenêtre ouverte */
    const CAN_POP = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
    let openPop = null;
    /** où accrocher ce qui passe au-dessus : la page, ou le morceau de page qui est en plein écran (hors de lui, le navigateur ne laisse rien cliquer) */
    UI.porte = function porte() { const f = document.fullscreenElement; return f && f !== document.documentElement && f !== document.body && !/^(VIDEO|CANVAS|IMG|IFRAME|OBJECT|EMBED)$/.test(f.tagName) ? f : document.body; };
    function popup(anchor, el, {onClose, align = 'left'} = {}) {
        closePop();
        el.classList.add('ui-pop');
        const host = anchor.closest('dialog') || UI.porte();
        if (CAN_POP) el.setAttribute('popover', 'manual');
        host.appendChild(el);
        if (CAN_POP) { try { el.showPopover(); } catch (_) {} }
        const place = () => {
            const r = anchor.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
            // un menu plus haut que l'écran ne dépasse jamais : il est limité à la place libre (en dessous, sinon au-dessus) et défile
            el.style.maxHeight = `${Math.max(120, vh - 16)}px`; if (!el.style.overflowY) el.style.overflowY = 'auto'; el.style.overscrollBehavior = 'contain';
            const full = el.scrollHeight, w = el.offsetWidth, below = vh - r.bottom - 14, above = r.top - 14;
            let left = Math.min(Math.max(8, align === 'right' ? r.right - w : r.left), vw - w - 8), top;
            if (full <= below) top = r.bottom + 6;
            else if (full <= above) top = r.top - full - 6;
            else if (below >= above && below >= 160) { el.style.maxHeight = `${below}px`; top = r.bottom + 6; }
            else if (above >= 160) { el.style.maxHeight = `${above}px`; top = r.top - el.offsetHeight - 6; }
            else top = 8; // très petit écran : tout l'écran, et ça défile
            const ht = el.offsetHeight;
            el.style.left = `${Math.max(8, left)}px`; el.style.top = `${Math.max(8, Math.min(top, vh - ht - 8))}px`;
        };
        place();
        // la fenêtre change de taille (contenu ajouté, onglet changé) : elle se replace pour rester dans l'écran
        const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null; ro?.observe(el);
        const outside = e => { if (!el.contains(e.target) && !anchor.contains(e.target)) close(); };
        const key = e => { if (e.key === 'Escape') { if (el.contains(e.target) && e.target.matches?.('.ui-choice-q') && e.target.value) return; /* Échap dans « Chercher un choix » : vide d'abord la case (choiceList), puis ferme */ e.preventDefault(); e.stopPropagation(); close(); anchor.focus?.(); } };
        const close = () => {
            if (openPop?.el !== el) return; openPop = null;
            document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true); removeEventListener('resize', place); ro?.disconnect();
            try { if (CAN_POP) el.hidePopover(); } catch (_) {}
            el.remove(); onClose?.();
        };
        // Échap écouté tout de suite : le menu est déjà affiché (et a le focus) ; attendre un tour laissait passer un Échap rapide
        // jusqu'à la fenêtre <dialog> derrière, qui se fermait (« cancel » natif). Seul le clic dehors attend (le clic qui ouvre ne doit pas fermer).
        document.addEventListener('keydown', key, true);
        setTimeout(() => { if (openPop?.el !== el) return; document.addEventListener('pointerdown', outside, true); addEventListener('resize', place); });
        openPop = {el, close, place};
        return openPop;
    }
    function closePop() { openPop?.close(); }

    /* ⛶ L'écran en cours prend toute la place (Graphiques, Carte). C'est la page entière qui passe en plein écran, sans sa barre du haut ni sa
       colonne, et pas seulement le dessin : sinon les menus, les bulles de la carte et « ↶ Annuler » ne se cliquent plus, et le plein écran se
       ferme dès que le dessin est refait (une génération de plus, un clic sur une case…). On en sort par ⛶, Échap, ou en changeant d'écran. */
    const SEUL = 'is-ecran-seul'; let dejaPlein = false, autrePage = null;
    UI.ecranSeul = function ecranSeul(on = !document.documentElement.classList.contains(SEUL)) {
        const root = document.documentElement; if (on === root.classList.contains(SEUL)) return;
        closePop(); root.classList.toggle(SEUL, on); autrePage?.disconnect(); autrePage = null;
        if (on) {
            dejaPlein = !!document.fullscreenElement; if (!dejaPlein) root.requestFullscreen?.({navigationUI: 'hide'})?.catch?.(() => {}); // refusé par le navigateur : l'écran remplit au moins la fenêtre
            const page = root.dataset.pageOuverte; autrePage = new MutationObserver(() => { if (root.dataset.pageOuverte !== page) ecranSeul(false); }); autrePage.observe(root, {attributes: true, attributeFilter: ['data-page-ouverte']});
        } else if (!dejaPlein && document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
        requestAnimationFrame(() => dispatchEvent(new Event('resize')));
    };
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) UI.ecranSeul(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.fullscreenElement && !document.querySelector('dialog[open]')) UI.ecranSeul(false); });
    // filet : une fenêtre <dialog> qui reçoit « cancel » (Échap) pendant qu'un petit menu est ouvert ne se ferme pas, c'est le menu qui se ferme
    document.addEventListener('cancel', e => {
        if (!openPop || !(e.target instanceof HTMLDialogElement) || !e.target.contains(openPop.el)) return;
        e.preventDefault(); e.stopImmediatePropagation(); const a = openPop.el._uiFor; closePop(); a?.focus?.();
    }, true);

    /* ═════ Le clic perdu ═════
     * On tape dans une case, puis on appuie tout de suite sur un bouton : la case prévient (« change »), l'écran se redessine pendant que le
     * doigt est encore appuyé, le bouton pressé n'existe plus et le navigateur n'envoie AUCUN clic (« il faut cliquer deux fois »).
     * Au relâché, si le même bouton est revenu (même texte, mêmes données), on clique dessus une fois. S'il y en a plusieurs pareils (une
     * ligne par personne…), seulement celui qui est sous le doigt et dans la même ligne. Jamais un bouton rouge ni « Supprimer ». */
    (() => {
        const SEL = 'button, a[href], summary, [role="button"], [role="menuitem"], [role="tab"]', FIELD = 'input, textarea, select';
        const sig = b => [b.tagName, b.textContent.trim(), ...[...b.attributes].filter(a => /^(data-|name$|href$|aria-label$|title$|type$)/.test(a.name)).map(a => `${a.name}=${a.value}`).sort()].join('|');
        const twins = s => [...document.querySelectorAll(SEL)].filter(x => sig(x) === s), row = b => b.parentElement?.textContent.trim() || '';
        let press = null;
        document.addEventListener('mousedown', e => {
            const b = e.button === 0 && document.activeElement?.matches?.(FIELD) ? e.target.closest?.(SEL) : null; press = null;
            if (!b || b.matches('.danger, :disabled') || /^🗑|supprimer/iu.test(b.textContent.trim())) return;
            const s = sig(b); press = {b, s, n: twins(s).length, row: row(b), x: e.clientX, y: e.clientY, changed: false, clicked: false};
        }, true);
        document.addEventListener('change', e => { if (press && e.target.matches?.(FIELD)) press.changed = true; }, true);
        document.addEventListener('click', () => { if (press) press.clicked = true; }, true);
        document.addEventListener('mouseup', e => {
            const q = press; if (!q?.changed || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 8) return;
            setTimeout(() => { // le vrai clic, s'il existe, part juste après le relâché
                if (press === q) press = null; if (q.clicked || q.b.isConnected) return;
                const l = twins(q.s), under = document.elementFromPoint(e.clientX, e.clientY)?.closest(SEL);
                const b = q.n === 1 && l.length === 1 ? l[0] : l.find(x => x === under && row(x) === q.row);
                if (b && !b.disabled && b.getClientRects().length) b.click();
            });
        }, true);
    })();

    /* ═════ C1 Cases de recherche ═════ */
    const SEARCH_SEL = 'input[type=search], input[data-ui-search], .search-row > input';
    const fixPlaceholder = inp => { let p = inp.getAttribute('placeholder'); if (/^\s*[🔍🔎]/u.test(p || '')) { p = p.replace(/^\s*[🔍🔎]\ufe0f?\s*/u, ''); inp.setAttribute('placeholder', p); } if (p && /^\s*(rechercher|filtrer)\b/i.test(p)) inp.setAttribute('placeholder', p.replace(/^\s*(rechercher|filtrer)\b/i, 'Chercher')); };
    function buildSearch(inp, {sizing = true} = {}) {
        inp.dataset.uiDone = '1';
        fixPlaceholder(inp);
        const had = document.activeElement === inp, sel = had ? [inp.selectionStart, inp.selectionEnd] : null;
        const w = h('span', 'ui-search');
        if (sizing) {
            const cs = getComputedStyle(inp), par = inp.parentElement, pcs = par ? getComputedStyle(par) : null;
            const flexPar = pcs && /flex/.test(pcs.display), gridPar = pcs && /grid/.test(pcs.display), colonne = flexPar && /column/.test(pcs.flexDirection); // dans une colonne, « flex » règle la hauteur
            const pw = par ? par.clientWidth - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight) : 0;
            const ws = w.style;
            if (par?.matches('.search-row')) ws.flex = '1 1 auto';
            else if (inp.style.width) { ws.width = inp.style.width; inp.style.removeProperty('width'); }
            else if (flexPar && !colonne && parseFloat(cs.flexGrow) > 0) ws.flex = cs.flex;
            else if (gridPar || inp.offsetWidth >= pw - 4) ws.width = '100%';
            else ws.width = `${inp.offsetWidth}px`;
            if (flexPar && !ws.flex) ws.flex = colonne ? 'none' : `0 1 ${ws.width || 'auto'}`;
            if (cs.maxWidth !== 'none') ws.maxWidth = cs.maxWidth;
            if (parseFloat(cs.minWidth) > 0) ws.minWidth = cs.minWidth;
            ['marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'alignSelf', 'gridColumnStart', 'gridColumnEnd', 'gridRowStart', 'gridRowEnd'].forEach(k => { const v = cs[k]; if (v && v !== 'auto' && v !== '0px' && v !== 'normal') ws[k] = v; });
            const hh = inp.offsetHeight; w.style.setProperty('--ui-h', `${hh && hh < 40 ? Math.max(28, hh) : 44}px`);
            if (inp.offsetWidth < 180) w.classList.add('is-narrow');
            // une loupe déjà dessinée à côté (🔎 dans une étiquette) ou le vieux bouton ⌕ : cachés
            if (par) [...par.children].forEach(s => { if (s !== inp && !s.children.length && /^[🔍🔎⌕]️?$/u.test(s.textContent.trim())) { if (s.matches('button') && s.parentElement.matches('.search-row')) { s.hidden = true; par.classList.add('ui-search-row'); } else if (!s.matches('button')) s.classList.add('ui-hide'); } });
        }
        inp.classList.add('ui-search-input');
        inp.parentNode?.insertBefore(w, inp);
        const ico = h('span', 'ui-search-ico', '🔍'); ico.setAttribute('aria-hidden', 'true');
        const clear = h('button', 'ui-search-clear', '×'); clear.type = 'button'; clear.title = i18n('Vider la case (Échap)'); clear.setAttribute('aria-label', i18n('Vider la case')); clear.tabIndex = -1;
        const kbd = h('kbd', 'ui-search-kbd', '/'); kbd.title = i18n('Touche « / » : aller dans la case de recherche');
        w.append(ico, inp, clear, kbd);
        const sync = () => w.classList.toggle('has-value', !!rawGet(inp));
        const empty = () => { if (!rawGet(inp)) return false; rawSet(inp, ''); sync(); fire(inp, 'input'); fire(inp, 'change'); inp.dispatchEvent(new Event('search', {bubbles: true})); return true; };
        clear.addEventListener('mousedown', e => e.preventDefault());
        clear.addEventListener('click', () => { empty(); inp.focus(); });
        w.addEventListener('mousedown', e => { if (e.target === w || e.target === ico || e.target === kbd) { e.preventDefault(); inp.focus(); } });
        inp.addEventListener('input', sync);
        inp.addEventListener('keydown', e => { if (e.key === 'Escape' && rawGet(inp)) { e.preventDefault(); e.stopPropagation(); empty(); } });
        watchValue(inp, sync); sync();
        if (had) { inp.focus(); try { inp.setSelectionRange(...sel); } catch (_) {} }
        return w;
    }
    /** C1 — searchField({placeholder, value, name, onInput, delay}) → l'élément (.input = la case) */
    UI.searchField = ({placeholder = 'Chercher…', value = '', name = '', onInput = null, delay = 200, label = ''} = {}) => {
        const inp = document.createElement('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.spellcheck = false;
        inp.placeholder = placeholder; if (name) inp.name = name; rawSet(inp, value); inp.setAttribute('aria-label', label || placeholder);
        const holder = h('span'); holder.appendChild(inp); const w = buildSearch(inp, {sizing: false}); w.remove();
        w.input = inp; w.classList.add('is-block');
        if (onInput) { let t = 0; inp.addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => onInput(inp.value, e), delay); }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(t); onInput(inp.value, e); } }); }
        return w;
    };
    // « / » met le curseur dans la première case de recherche visible (de la fenêtre du dessus s'il y en a une)
    const editable = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    function topLayer() { const ds = [...document.querySelectorAll('dialog[open]')]; const modal = ds.filter(d => { try { return d.matches(':modal'); } catch (_) { return true; } }); return modal.at(-1) || ds.at(-1) || document; }
    document.addEventListener('keydown', e => {
        if (e.key !== '/' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || editable(e.target) || editable(document.activeElement)) return;
        const root = topLayer(), list = [...root.querySelectorAll('.ui-search-input, input[type=search], .pk-input, input[data-ui-search]')].filter(x => shown(x) && !x.disabled && !x.closest('[inert]'));
        if (!list.length) return;
        e.preventDefault(); list[0].focus(); list[0].select?.();
    });

    /* ═════ C2 Couleur ═════ */
    const APP_COLORS = [['#111111', 'Noir'], ['#ffffff', 'Blanc'], ['#055dff', 'Bleu'], ['#7a2a2a', SENS('Bordeaux', 'burgundy')], ['#a88a4a', 'Or vieilli'], ['#2f6b3a', 'Vert sapin'], ['#d9488f', 'Rose'],
        ['#3c78d8', 'Bleu clair'], ['#d0182f', 'Rouge'], ['#e9a23b', 'Orange'], ['#e1a500', 'Jaune d’or'], ['#1aa34a', 'Vert'], ['#c9a25a', 'Sépia'], ['#e8dcc4', 'Parchemin'], ['#8a8f99', 'Gris'], ['#5b3a29', 'Brun']];
    UI.APP_COLORS = APP_COLORS;
    const RECENT_C = 'genealogie-recent-colors';
    const hex6 = v => { let s = String(v || '').trim().toLowerCase(); if (!s) return ''; if (!s.startsWith('#')) s = `#${s}`; if (/^#[0-9a-f]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`; return /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(s) ? s : null; };
    const colorName = c => APP_COLORS.find(([x]) => x === String(c).slice(0, 7).toLowerCase())?.[1] || '';
    // 💧 l'historique des couleurs, le même partout (cette fenêtre et le carré 💧 Pipette, app-carre-pipette.js) : 24 au départ
    // (12 / 24 / 48 : genealogie-pipette.n) ; ⭐ Mes couleurs (genealogie-mes-couleurs [{c, name}]) d'abord, jamais chassées
    const PIP_K = 'genealogie-pipette', MINE_C = 'genealogie-mes-couleurs';
    const recentMax = () => { const n = Number(store.get(PIP_K, {})?.n); return [12, 24, 48].includes(n) ? n : 24; };
    const recentColors = () => { const a = store.get(RECENT_C, []); return Array.isArray(a) ? [...new Set(a.map(x => (hex6(x) || '').slice(0, 7)).filter(Boolean))].slice(0, recentMax()) : []; };
    const rememberColor = c => { c = hex6(c); if (!c || colorsLocked()) return; /* consultation, invité : rien d'enregistré */ c = c.slice(0, 7); store.set(RECENT_C, [c, ...recentColors().filter(x => x !== c)].slice(0, recentMax())); colorsChanged(); };
    const myColors = () => { const a = store.get(MINE_C, []), seen = new Set(); return (Array.isArray(a) ? a : []).map(x => ({c: (hex6(typeof x === 'string' ? x : x?.c) || '').slice(0, 7), name: String((x && x.name) || '').replace(/\s+/g, ' ').trim().slice(0, 60)})).filter(x => x.c && !seen.has(x.c) && seen.add(x.c)).slice(0, 200); };
    const setMyColors = l => { store.set(MINE_C, l.map(x => (x.name ? {c: x.c, name: x.name} : {c: x.c}))); colorsChanged(); };
    const colorsChanged = () => { try { document.dispatchEvent(new CustomEvent('lcnda:colors')); } catch (_) {} };
    /** ⭐ d'abord, puis les récentes : [{c, name, fav}] */
    const colorHistory = () => { const mine = myColors(), set = new Set(mine.map(x => x.c)); return [...mine.map(x => ({...x, fav: true})), ...recentColors().filter(c => !set.has(c)).map(c => ({c, name: '', fav: false}))]; };
    const cRgb = c => { const n = parseInt(String(c).slice(1, 7), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
    const colorCodes = c => { c = (hex6(c) || '#000000').slice(0, 7); const [r, g, b] = cRgb(c), R = r / 255, G = g / 255, B = b / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
        let hh = 0; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; if (d) { hh = mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; hh *= 60; }
        return {hex: c.toUpperCase(), rgb: `rgb(${r}, ${g}, ${b})`, hsl: `hsl(${Math.round(hh) % 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`}; };
    const copyFmt = () => { const f = store.get(PIP_K, {})?.fmt; return ['hex', 'rgb', 'hsl'].includes(f) ? f : 'hex'; };
    /** 📋 copie un texte (ou le code d'une couleur dans le format choisi) ; rend true si c'est fait */
    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
        try { const ta = h('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return !!ok; } catch (_) { return false; }
    }
    const copyColor = async (c, fmt = copyFmt()) => { const t = colorCodes(c)[fmt] || colorCodes(c).hex; const ok = await copyText(t); toast(ok ? i18n('✓ Copié : {t}', {t}) : i18n('Copie impossible ici : sélectionne le code et copie-le à la main.'), ok ? 'success' : 'error'); return ok; };
    const colorsLocked = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const RO_C = () => i18n('Mode consultation : on regarde, on ne change rien.');
    function keepColor(c, on = null, name = null) {
        if (colorsLocked()) return toast(RO_C());
        c = (hex6(c) || '').slice(0, 7); if (!c) return; const l = myColors(), i = l.findIndex(x => x.c === c);
        if (on === null) on = i < 0 || name !== null;
        if (!on) { if (i >= 0) { l.splice(i, 1); setMyColors(l); } return; }
        if (i >= 0) { if (name !== null) l[i].name = String(name).replace(/\s+/g, ' ').trim().slice(0, 60); } else l.unshift({c, name: name ? String(name).replace(/\s+/g, ' ').trim().slice(0, 60) : ''});
        setMyColors(l);
    }
    const snapshot = () => { let r = null, m = null; try { r = localStorage.getItem(RECENT_C); m = localStorage.getItem(MINE_C); } catch (_) {} return () => { try { r == null ? localStorage.removeItem(RECENT_C) : localStorage.setItem(RECENT_C, r); m == null ? localStorage.removeItem(MINE_C) : localStorage.setItem(MINE_C, m); } catch (_) {} colorsChanged(); }; };
    const undoT = (m, undo) => (A().undoToast ? A().undoToast(m, {undo, icon: '🎨'}) : toast(m));
    function removeColor(c) {
        if (colorsLocked()) return toast(RO_C());
        c = (hex6(c) || '').slice(0, 7); const back = snapshot();
        store.set(RECENT_C, recentColors().filter(x => x !== c)); setMyColors(myColors().filter(x => x.c !== c));
        undoT(i18n('Couleur {c} retirée', {c: c.toUpperCase()}), back);
    }
    function clearColorHistory() {
        if (colorsLocked()) return toast(RO_C());
        const back = snapshot(), n = recentColors().length; store.set(RECENT_C, []); colorsChanged();
        undoT(n ? i18n('Historique vidé : ⭐ Mes couleurs restent') : i18n('L’historique était déjà vide.'), back);
    }
    /** le champ « ✎ Nommer » posé dans la fenêtre (jamais prompt()) : host = l'élément où l'écrire */
    function nameColorField(host, c, done) {
        host.querySelector(':scope > .ui-cname')?.remove();
        const cur = myColors().find(x => x.c === c)?.name || '';
        const f = h('form', 'ui-cname', `${swatch(c)}<input type="text" maxlength="60" data-ui-cname value="${esc(cur)}" placeholder="${esc(i18n('Nom de la couleur (ex. Bleu des MAZAUD)'))}" aria-label="${esc(i18n('Nom de la couleur'))}"><button type="submit" class="button small">${esc(i18n('OK'))}</button><button type="button" class="button small secondary" data-ui-cname-x>${esc(i18n('Annuler'))}</button>`);
        host.prepend(f);
        const inp = f.querySelector('input'); inp.focus(); inp.select();
        f.addEventListener('submit', e => { e.preventDefault(); keepColor(c, true, inp.value); f.remove(); done?.(); });
        f.querySelector('[data-ui-cname-x]').addEventListener('click', () => { f.remove(); done?.(); });
    }
    /** les actions d'une couleur (clic droit) : 📋 Copier · ⭐ Garder / Ne plus garder · ✎ Nommer · ✕ Retirer */
    function colorMenuItems(c, {host = null, done = null} = {}) {
        c = (hex6(c) || '').slice(0, 7); const fav = myColors().some(x => x.c === c), ro = colorsLocked();
        return [{icon: '📋', label: i18n('Copier le code'), help: colorCodes(c)[copyFmt()], run: () => copyColor(c)},
            ...(ro ? [] : [{icon: '⭐', label: fav ? i18n('Ne plus garder') : i18n('Garder cette couleur'), run: () => keepColor(c, !fav)},
                {icon: '✎', label: i18n('Nommer'), run: () => (host ? nameColorField(host, c, done) : null)},
                {icon: '✕', label: i18n('Retirer'), danger: true, run: () => removeColor(c)}])];
    }
    /** un petit menu posé DANS une fenêtre (la fenêtre des couleurs ne se ferme pas) ; at = {x, y} */
    function inlineMenu(host, items, at) {
        host.querySelector(':scope > .ui-cmenu')?.remove();
        const m = h('div', 'ui-actmenu ui-cmenu'); m.setAttribute('role', 'menu');
        m.innerHTML = items.map((it, i) => `<button type="button" role="menuitem" class="ui-actmenu-i${it.danger ? ' is-danger' : ''}" data-i="${i}"><span class="ui-actmenu-ico" aria-hidden="true">${esc(it.icon)}</span><b>${esc(it.label)}</b>${it.help ? `<small>${esc(it.help)}</small>` : ''}</button>`).join('');
        host.appendChild(m);
        const r = host.getBoundingClientRect();
        m.style.left = `${Math.max(4, Math.min(at.x - r.left + host.scrollLeft, host.clientWidth - m.offsetWidth - 4))}px`;
        m.style.top = `${Math.max(4, Math.min(at.y - r.top + host.scrollTop, host.scrollTop + host.clientHeight - m.offsetHeight - 4))}px`;
        const off = e => { if (!m.contains(e.target)) close(); }, key = e => { if (e.key === 'Escape' && m.isConnected) { e.preventDefault(); e.stopPropagation(); close(); } };
        const close = () => { m.remove(); document.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', key, true); };
        setTimeout(() => document.addEventListener('pointerdown', off, true)); window.addEventListener('keydown', key, true); // Échap ferme ce menu seulement (window passe avant la fenêtre, écoutée sur document)
        m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; close(); items[Number(b.dataset.i)]?.run?.(); });
        m.addEventListener('contextmenu', e => e.preventDefault());
        m.querySelector('button')?.focus({preventScroll: true});
        m.addEventListener('keydown', e => { const bs = [...m.querySelectorAll('button')], k = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(k + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus(); } });
        return {close};
    }
    /** clic droit (ou touche menu) sur les pastilles [data-c] d'un élément : le menu de la couleur, dans host */
    function colorContext(root, host, done) {
        root.addEventListener('contextmenu', e => { const b = e.target.closest('[data-c]'); if (!b || !b.dataset.c || !root.contains(b)) return; e.preventDefault();
            const r = b.getBoundingClientRect(), at = e.clientX || e.clientY ? {x: e.clientX, y: e.clientY} : {x: r.left + r.width / 2, y: r.bottom};
            inlineMenu(host, colorMenuItems(b.dataset.c, {host, done}), at); });
    }
    UI.rememberColor = rememberColor; UI.recentColors = recentColors;
    UI.colors = {history: colorHistory, mine: myColors, setMine: setMyColors, keep: keepColor, remove: removeColor, clear: clearColorHistory, codes: colorCodes, copy: copyColor, copyText, copyFmt, max: recentMax,
        menuItems: colorMenuItems, nameField: nameColorField, inlineMenu, context: colorContext, locked: colorsLocked, hex6, KEYS: {recent: RECENT_C, mine: MINE_C, pip: PIP_K}, changed: colorsChanged};
    const swatch = (c, extra = '') => `<span class="ui-sw${c ? '' : ' is-none'}${extra}"${c ? ` style="--c:${esc(c)}"` : ''}></span>`;
    // m : {get, set(v, final), allowNone, alpha} — commun au champ fabriqué et à l'input couleur amélioré
    function colorButton(w, m) {
        const btn = h('button', 'ui-color-btn'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog');
        const paint = () => {
            const v = m.get(), c = hex6(v) || '', name = c ? colorName(c) : (m.allowNone ? 'Aucune' : '');
            const a = c.length === 9 ? Math.round(parseInt(c.slice(7), 16) / 2.55) : 100;
            btn.innerHTML = `${swatch(c)}${w.classList.contains('is-compact') ? '' : `<span class="ui-color-txt">${name ? `<b>${esc(name)}</b> ` : ''}${c ? `<small>${esc(c.slice(0, 7).toUpperCase())}${a < 100 ? ` · ${a} %` : ''}</small>` : ''}</span>`}<span class="ui-caret" aria-hidden="true">▾</span>`;
            btn.title = dire(['Couleur :', name, c ? c.toUpperCase() : ''].filter(Boolean).join(' ')); btn.setAttribute('aria-label', btn.title);
            btn.disabled = !!m.disabled?.();
        };
        btn.addEventListener('click', () => openColorBox(btn, m, paint));
        w.prepend(btn); paint();
        return paint;
    }
    /* Le sélecteur de couleur (standard de l'app, comme Photoshop) : Nuances (carré clair/foncé × terne/vif + barre des teintes),
       TLS (teinte, lumière, saturation), RVB (rouge, vert, bleu), CMJN (cyan, magenta, jaune, noir : les encres de l'imprimerie) */
    const CB_TAB = 'genealogie-color-tab';
    const cbHex = ({r, g, b}) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const cbRgb = hx => { const n = parseInt(String(hx).slice(1, 7), 16); return {r: n >> 16, g: n >> 8 & 255, b: n & 255}; };
    function cbToHsv({r, g, b}) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return {h, s: mx ? d / mx : 0, v: mx}; }
    const cbFromHsv = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return {r: f(5) * 255, g: f(3) * 255, b: f(1) * 255}; };
    function cbToHsl(c) { const r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; return {h: cbToHsv(c).h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l}; }
    const cbFromHsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return {r: f(0) * 255, g: f(8) * 255, b: f(4) * 255}; };
    const cbToCmyk = ({r, g, b}) => { const k = 1 - Math.max(r, g, b) / 255; return k >= 1 ? {c: 0, m: 0, y: 0, k: 1} : {c: (1 - r / 255 - k) / (1 - k), m: (1 - g / 255 - k) / (1 - k), y: (1 - b / 255 - k) / (1 - k), k}; };
    const cbFromCmyk = (C, M, Y, K) => ({r: 255 * (1 - C) * (1 - K), g: 255 * (1 - M) * (1 - K), b: 255 * (1 - Y) * (1 - K)});
    const CB_SL = {hsl: [['h', 'T', 'Teinte', 360, '°'], ['l', 'L', 'Lumière', 100, ' %'], ['s', 'S', 'Saturation', 100, ' %']], rgb: [['r', 'R', 'Rouge', 255, ''], ['g', 'V', 'Vert', 255, ''], ['b', 'B', 'Bleu', 255, '']],
        cmyk: [['c', 'C', 'Cyan', 100, ' %'], ['m', 'M', 'Magenta', 100, ' %'], ['y', 'J', 'Jaune', 100, ' %'], ['k', 'N', 'Noir', 100, ' %']]};
    UI.colorConvert = {hex: cbHex, rgb: cbRgb, toHsv: cbToHsv, fromHsv: cbFromHsv, toHsl: cbToHsl, fromHsl: cbFromHsl, toCmyk: cbToCmyk, fromCmyk: cbFromCmyk}; // aussi pour les essais
    /** le sélecteur dans un élément : start (#rrggbb), onInput(hex) pendant qu'on cherche ; rend {get, set} */
    function colorPicker(root, start, onInput) {
        let c = cbRgb(hex6(start) || '#000000'), hsv = cbToHsv(c), tab = 'sv';
        try { tab = localStorage.getItem(CB_TAB) || 'sv'; } catch (_) {}
        if (!['sv', 'hsl', 'rgb', 'cmyk'].includes(tab)) tab = 'sv';
        const sl = k => CB_SL[k].map(([key, l, t, max, u]) => `<label class="ui-cb-sl" title="${t}"><span>${l}</span><input type="range" min="0" max="${max}" step="1" data-cb="${key}" data-ui-off="1" aria-label="${t}"><output data-cbo="${key}"></output></label>`).join('');
        root.innerHTML = `<div class="ui-cb-duo"><span data-cb-new>nouvelle</span><span data-cb-old style="--c:${esc(cbHex(c))}">actuelle</span></div>
            <div class="ui-cb-tabs" role="tablist">${[['sv', 'Nuances'], ['hsl', 'TLS'], ['rgb', 'RVB'], ['cmyk', 'CMJN']].map(([k, l]) => `<button type="button" role="tab" data-cb-tab="${k}" title="${({sv: 'Clair / foncé, terne / vif, et la teinte', hsl: 'Teinte, Lumière, Saturation', rgb: 'Rouge, Vert, Bleu (l’écran)', cmyk: 'Cyan, Magenta, Jaune, Noir (l’imprimerie)'})[k]}">${l}</button>`).join('')}</div>
            <div data-cb-pane="sv"><div class="ui-cb-sv" data-cb-sv><i></i></div><input type="range" class="ui-cb-hue" min="0" max="360" step="1" data-cb-hue data-ui-off="1" aria-label="Teinte"></div>
            <div data-cb-pane="hsl">${sl('hsl')}</div><div data-cb-pane="rgb">${sl('rgb')}</div><div data-cb-pane="cmyk">${sl('cmyk')}</div>`;
        const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
        const showTab = t => { tab = t; qa('[data-cb-tab]').forEach(b => { b.classList.toggle('is-on', b.dataset.cbTab === t); b.setAttribute('aria-selected', b.dataset.cbTab === t ? 'true' : 'false'); }); qa('[data-cb-pane]').forEach(p => { p.hidden = p.dataset.cbPane !== t; }); try { localStorage.setItem(CB_TAB, t); } catch (_) {} };
        const draw = (from = '') => {
            const hx = cbHex(c); q('[data-cb-new]').style.setProperty('--c', hx); q('[data-cb-new]').classList.toggle('is-light', c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 150);
            if (from !== 'sv') { const n = cbToHsv(c); if (n.s > 0.001 && n.v > 0.001) hsv = n; else hsv = {...n, h: hsv.h}; }
            const sv = q('[data-cb-sv]'); sv.style.setProperty('--h', hsv.h); sv.firstElementChild.style.left = hsv.s * 100 + '%'; sv.firstElementChild.style.top = (1 - hsv.v) * 100 + '%';
            if (from !== 'hue') q('[data-cb-hue]').value = Math.round(hsv.h);
            const L = cbToHsl(c), K = cbToCmyk(c), vals = {h: [Math.round(hsv.h), Math.round(hsv.h) + '°'], l: [Math.round(L.l * 100)], s: [Math.round(L.s * 100)], r: [Math.round(c.r)], g: [Math.round(c.g)], b: [Math.round(c.b)], c: [Math.round(K.c * 100)], m: [Math.round(K.m * 100)], y: [Math.round(K.y * 100)], k: [Math.round(K.k * 100)]};
            const grad = {h: ['red', '#ff0', 'lime', 'cyan', 'blue', '#f0f', 'red'], l: ['#000', `hsl(${hsv.h},${Math.round(L.s * 100)}%,50%)`, '#fff'], s: [`hsl(${hsv.h},0%,${Math.round(L.l * 100)}%)`, `hsl(${hsv.h},100%,${Math.round(L.l * 100)}%)`],
                r: [cbHex({...c, r: 0}), cbHex({...c, r: 255})], g: [cbHex({...c, g: 0}), cbHex({...c, g: 255})], b: [cbHex({...c, b: 0}), cbHex({...c, b: 255})],
                c: [cbHex(cbFromCmyk(0, K.m, K.y, K.k)), cbHex(cbFromCmyk(1, K.m, K.y, K.k))], m: [cbHex(cbFromCmyk(K.c, 0, K.y, K.k)), cbHex(cbFromCmyk(K.c, 1, K.y, K.k))], y: [cbHex(cbFromCmyk(K.c, K.m, 0, K.k)), cbHex(cbFromCmyk(K.c, K.m, 1, K.k))], k: [cbHex(cbFromCmyk(K.c, K.m, K.y, 0)), '#000']};
            qa('[data-cb]').forEach(i => { const k = i.dataset.cb, [v, t] = vals[k]; if (document.activeElement !== i) i.value = v; i.style.background = `linear-gradient(to right,${grad[k].join(',')})`; root.querySelector(`[data-cbo="${k}"]`).textContent = t ?? (v + ((CB_SL.hsl.concat(CB_SL.cmyk).find(x => x[0] === k) || [])[4] || '')); });
        };
        const changed = from => { draw(from); onInput(cbHex(c)); };
        qa('[data-cb-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.cbTab)));
        const sv = q('[data-cb-sv]'), move = e => { const r = sv.getBoundingClientRect(); hsv = {h: hsv.h, s: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), v: 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))}; c = cbFromHsv(hsv.h, hsv.s, hsv.v); changed('sv'); };
        sv.addEventListener('pointerdown', e => { e.preventDefault(); sv.setPointerCapture(e.pointerId); move(e); sv.onpointermove = move; });
        sv.addEventListener('pointerup', () => { sv.onpointermove = null; }); sv.addEventListener('pointercancel', () => { sv.onpointermove = null; });
        q('[data-cb-hue]').addEventListener('input', e => { hsv = {...hsv, h: Number(e.target.value)}; c = cbFromHsv(hsv.h, hsv.s, hsv.v); changed('hue'); });
        qa('[data-cb]').forEach(i => i.addEventListener('input', () => { const v = k => Number(root.querySelector(`[data-cb="${k}"]`).value), k = i.dataset.cb;
            if ('hls'.includes(k)) { c = cbFromHsl(v('h'), v('s') / 100, v('l') / 100); if (k === 'h') hsv = {...hsv, h: v('h')}; }
            else if ('rgb'.includes(k)) c = {r: v('r'), g: v('g'), b: v('b')}; else c = cbFromCmyk(v('c') / 100, v('m') / 100, v('y') / 100, v('k') / 100);
            changed('sl'); }));
        showTab(tab); draw();
        return {get: () => cbHex(c), set: hx => { const x = hex6(hx); if (x) { c = cbRgb(x); draw(); } }};
    }
    function openColorBox(btn, m, paint) {
        if (openPop && openPop.el._uiFor === btn) { closePop(); return; }
        const cur = hex6(m.get()) || '', base = cur.slice(0, 7);
        const box = h('div', 'ui-colorbox'); box._uiFor = btn; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Choisir une couleur');
        const sw = (c, title) => `<button type="button" class="ui-sw-btn${base === c ? ' is-on' : ''}" data-c="${esc(c)}" title="${esc(title || c.toUpperCase())}" aria-label="${esc(title || c.toUpperCase())}">${swatch(c)}</button>`;
        const histHtml = () => { const all = colorHistory(), mine = all.filter(x => x.fav), rec = all.filter(x => !x.fav);
            return `${mine.length ? `<small>⭐ ${esc(i18n('Mes couleurs'))}</small><div class="ui-sw-row is-mine">${mine.map(x => sw(x.c, x.name ? `${x.name} · ${x.c.toUpperCase()}` : '')).join('')}</div>` : ''}${rec.length ? `<small>Récentes</small><div class="ui-sw-row">${rec.map(x => sw(x.c)).join('')}</div>` : ''}`; };
        box.innerHTML = `<small>Couleurs de l’app</small><div class="ui-sw-row">${APP_COLORS.map(([c, n]) => sw(c, n)).join('')}${m.allowNone ? `<button type="button" class="ui-sw-btn${cur ? '' : ' is-on'}" data-c="" title="Aucune" aria-label="Aucune">${swatch('')}</button>` : ''}</div>
            <div data-ui-hist title="${esc(i18n('Clic droit sur une couleur : copier, garder, nommer, retirer'))}">${histHtml()}</div>
            <small>Choisir une autre couleur</small><div data-ui-picker></div>
            <div class="ui-colorbox-tools">${window.EyeDropper ? '<button type="button" class="button small secondary" data-ui-eye title="Prendre une couleur n’importe où dans la fenêtre">💧 ' + i18n('Pipette') + '</button>' : ''}<span class="ui-num ui-hex"><input type="text" class="ui-num-input" data-ui-hex maxlength="9" spellcheck="false" aria-label="Code de la couleur" value="${esc(base.toUpperCase())}" placeholder="#RRGGBB"></span></div>
            ${m.alpha ? '<div data-ui-alpha></div>' : ''}
            <div class="ui-colorbox-acts"><button type="button" class="button small secondary" data-ui-cancel title="Remettre la couleur d’avant">Annuler</button><button type="button" class="button small" data-ui-ok>OK</button></div>`;
        const pop = popup(btn, box);
        const alphaOf = () => { const c = hex6(m.get()) || ''; return c.length === 9 ? Math.round(parseInt(c.slice(7), 16) / 2.55) : 100; };
        let alphaR = null;
        const withAlpha = c => { if (!c || !m.alpha) return c; const a = alphaR ? Number(alphaR.input.value) : alphaOf(); return a >= 100 ? c.slice(0, 7) : c.slice(0, 7) + Math.round(a * 2.55).toString(16).padStart(2, '0'); };
        const apply = (c, final = true) => { m.set(withAlpha(c), final); if (final && c) rememberColor(c); paint(); box.querySelectorAll('.ui-sw-btn').forEach(b => b.classList.toggle('is-on', b.dataset.c === (c || '').slice(0, 7))); const hx = box.querySelector('[data-ui-hex]'); if (hx && document.activeElement !== hx) hx.value = (c || '').slice(0, 7).toUpperCase(); };
        const picker = colorPicker(box.querySelector('[data-ui-picker]'), base || '#000000', hx => apply(hx, false));
        if (m.alpha) { alphaR = UI.rangeField({label: 'Transparence', min: 0, max: 100, step: 1, value: alphaOf(), unit: '%', default: 100}); box.querySelector('[data-ui-alpha]').appendChild(alphaR); alphaR.input.addEventListener('input', () => { const c = hex6(m.get()); if (c) { m.set(withAlpha(c), false); paint(); } }); alphaR.input.addEventListener('change', () => { const c = hex6(m.get()); if (c) m.set(withAlpha(c), true); }); }
        box.addEventListener('click', async e => {
            const s = e.target.closest('.ui-sw-btn'); if (s) { apply(s.dataset.c); if (s.dataset.c) picker.set(s.dataset.c); if (!m.alpha) { pop.close(); btn.focus(); } return; }
            if (e.target.closest('[data-ui-eye]')) { try { const r = await new window.EyeDropper().open(); if (r?.sRGBHex) { const c = hex6(r.sRGBHex) || r.sRGBHex; apply(c); picker.set(c); } } catch (_) {} return; }
            if (e.target.closest('[data-ui-ok]')) { apply(picker.get()); pop.close(); btn.focus(); return; }
            if (e.target.closest('[data-ui-cancel]')) { m.set(cur, true); paint(); pop.close(); btn.focus(); return; }
        });
        const hx = box.querySelector('[data-ui-hex]');
        hx.addEventListener('input', () => { const c = hex6(hx.value); if (c) { apply(c.slice(0, 7), false); picker.set(c.slice(0, 7)); } });
        hx.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const c = hex6(hx.value); if (c) { apply(c.slice(0, 7)); pop.close(); btn.focus(); } } });
        hx.addEventListener('change', () => { const c = hex6(hx.value); if (c) apply(c.slice(0, 7)); });
        // 💧 ⭐ clic droit sur une couleur de l'historique ; l'historique se redessine quand il change (sans fermer la fenêtre)
        const histEl = box.querySelector('[data-ui-hist]'), redraw = () => { histEl.innerHTML = histHtml(); };
        colorContext(histEl, box); window.LCNDA_PERF.tantQue(box, document, 'lcnda:colors', redraw);
        box.querySelector('.ui-sw-btn.is-on, .ui-sw-btn')?.focus();
    }
    /** C2 — openColorBox(élément, {get, set(v, final)}) : le cadre des couleurs posé sous n'importe quel élément (les deux carrés de la retouche…) */
    /** Un menu d'actions sous un bouton (⋯) : il s'ouvre au clic et reste ouvert tant qu'on n'a rien choisi (on peut y promener la souris) ;
        Échap ou un clic ailleurs le ferme. items : [{icon, label, help, danger, run}] ; title : petit titre en haut */
    UI.menuAt = (anchor, items, {title = '', onClose = null, at = null, id = '', reorder = true} = {}) => {
        /* K14 — le même menu partout : sous un bouton « ⋯ », ou à l'endroit de la souris (clic droit : at = {x, y}, ou anchor = {x, y}).
           items : [{icon, label, help, shortcut, danger, disabled, run}] ; '-' ou null = un trait ; Supprimer (danger) toujours en bas, en rouge. */
        if (anchor && !(anchor instanceof Element)) { at = anchor; anchor = null; }
        if (!at && UI._menuPoint && Date.now() - UI._menuPoint.t < 800) { at = UI._menuPoint; if (UI._menuPoint.extras?.length) items = [...items, '-', ...UI._menuPoint.extras]; } // ⋯ ouvert par un clic droit sur sa ligne (+ 🧺 « Prendre « … » », heritage-connexions.js)
        UI._menuPoint = null;
        // 🧺 partout : à côté de « Mettre dans le panier », « Mettre dans un panier précis… » (choisir le panier, ou en créer un)
        try { const CX = window.LCNDA_EXT?.connexions; if (CX?.askNext && Array.isArray(items)) {
            const isTake = it => it && typeof it === 'object' && typeof it.run === 'function' && !it.disabled && /🧺/.test(`${it.icon || ''}${it.label || ''}`) && /panier/i.test(String(it.label || '')) && /mettre|prendre|ajouter|garder/i.test(String(it.label || '')) && !/précis|vider|ouvrir|retirer|enlever|voir/i.test(String(it.label || ''));
            if (!items.some(it => it && /précis/i.test(String(it.label || '')))) items = items.flatMap(it => isTake(it) ? [it, {icon: '🧺', label: i18n('Mettre dans un panier précis…'), help: i18n('choisir le panier, ou en créer un'), run: (...a) => { CX.askNext(); return it.run(...a); }}] : [it]);
        } } catch (_) {}
        if (anchor && !at && openPop && openPop.el._uiFor === anchor) { closePop(); return null; }
        let ghost = null;
        if (at) { ghost = h('span', 'ui-menu-ghost'); ghost.style.cssText = `position:fixed;left:${Math.round(at.x)}px;top:${Math.round(at.y) - 6}px;width:0;height:0;pointer-events:none`;
            const under = document.elementFromPoint?.(at.x, at.y), host = under?.closest?.('dialog[open]') || anchor?.closest?.('dialog[open]') || [...document.querySelectorAll('dialog[open]')].at(-1) || UI.porte(); host.appendChild(ghost); }
        const list = (items || []).filter(it => it !== undefined && it !== false);
        const plain = [], danger = []; list.forEach(it => (it && it !== '-' && it.danger ? danger : plain).push(it));
        let rows = [...plain, ...(danger.length && plain.some(x => x && x !== '-') ? ['-'] : []), ...danger].filter((it, i, arr) => !((it === '-' || it === null) && (i === 0 || i === arr.length - 1 || arr[i - 1] === '-' || arr[i - 1] === null)));
        // 🔗 « Aller vers… » dans le ⋯ d'une liste (app-aller-vers.js), posée avant le rangement : elle se range et se cache comme les autres
        try { if (UI.allerVers?.rows && reorder !== false) rows = UI.allerVers.rows(rows, {anchor, id}); } catch (err) { console.warn(err); }
        // ⚙ le menu à la carte (app-menus.js) : l'ordre et les lignes masquées gardés pour ce menu, puis « ⚙ Réorganiser ce menu… » au bout
        try { if (UI.menus?.apply) rows = UI.menus.apply(rows, {id, title, reorder}); } catch (err) { console.warn(err); }
        const keysHtml = k => (k ? `<span class="ui-actmenu-k">${A().keys ? A().keys.html(k) : esc(k)}</span>` : '');
        const m = h('div', 'ui-actmenu'); m._uiFor = anchor || ghost; m.setAttribute('role', 'menu'); if (at) m.classList.add('is-at');
        if (rows._menuId) m.dataset.menuId = rows._menuId;
        m.innerHTML = (title ? `<div class="ui-actmenu-t">${esc(title)}</div>` : '') + rows.map((it, i) => (it === '-' || it === null ? '<hr class="ui-actmenu-sep">' : it.cfg ? `<button type="button" role="menuitem" class="ui-actmenu-cfg" data-menu-cfg data-i="${i}" title="${esc(i18n('L’ordre des lignes de ce menu, et celles à montrer ou à masquer'))}"><span class="ui-actmenu-ico" aria-hidden="true">${esc(it.icon || '')}</span><b>${esc(it.label)}</b></button>` : `<button type="button" role="menuitem" class="ui-actmenu-i${it.danger ? ' is-danger' : ''}${it.shortcut ? ' has-k' : ''}" data-i="${i}"${it._menuKey ? ` data-menu-key="${esc(it._menuKey)}"` : ''}${it.disabled ? ' disabled' : ''}><span class="ui-actmenu-ico" aria-hidden="true">${esc(it.icon || '')}</span><b>${esc(it.label)}</b>${keysHtml(it.shortcut)}${it.help ? `<small>${esc(it.help)}</small>` : ''}</button>`)).join('');
        const own = anchor || ghost;
        if (anchor) { anchor.classList.add('is-open'); anchor.setAttribute('aria-expanded', 'true'); }
        const before = document.activeElement; // ♿ ouvert au clavier (touche menu, Maj + F10) : le focus revient là en fermant (Échap)
        const pop = popup(own, m, {align: at ? 'left' : 'right', onClose: () => { if (anchor) { anchor.classList.remove('is-open'); anchor.setAttribute('aria-expanded', 'false'); } ghost?.remove();
            const a = document.activeElement; if (!anchor && before && before !== document.body && before.isConnected && (!a || a === document.body || m.contains(a))) { try { before.focus({preventScroll: true}); } catch (_) {} }
            onClose?.(); }});
        m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; const it = rows[Number(b.dataset.i)]; pop.close(); it?.run?.(); });
        m.addEventListener('contextmenu', e => e.preventDefault());
        m.querySelector('button:not([disabled])')?.focus({preventScroll: true});
        m.addEventListener('keydown', e => { const bs = [...m.querySelectorAll('button:not([disabled])')], k = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(k + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus(); } });
        return pop;
    };
    /* 💾 Réglages enregistrés (le cadre commun, proposition C) : repliable « 💾 Réglages enregistrés (n) » ; ouvert, une ligne par réglage
       « nom · date · Appliquer · ⋯ » (⋯ = remplacer, renommer, dupliquer, exporter, supprimer) ; en bas, « ＋ Enregistrer les réglages actuels »
       (le champ du nom n'apparaît qu'à ce moment) et « ⤒ Importer ». L'outil garde ses données : il donne la liste et les actions.
       UI.presetsFrame({id, title, list: () => [{name, date}], apply(i), save(name), replace(i), rename(i, name), duplicate(i), exportOne(i), remove(i), importOne(), what})
       — chaque action peut être async et rendre false pour dire « rien n'a changé » ; une action absente n'est pas proposée.
       frame.refresh() redessine (après un changement fait ailleurs). */
    const PF_OPEN = 'genealogie-reglages-ouverts';
    UI.presetsFrame = (o = {}) => {
        const box = h('div', 'ui-presets'); box.dataset.uiPresets = o.id || '';
        const openSet = () => { try { return JSON.parse(localStorage.getItem(PF_OPEN) || '{}') || {}; } catch (_) { return {}; } };
        let isOpen = o.open ?? !!openSet()[o.id], mode = '', renaming = -1;
        const list = () => { try { return (o.list?.() || []).filter(x => x && typeof x.name === 'string'); } catch (_) { return []; } };
        const toast = (m, k) => A()?.toast?.(m, k);
        const nameField = (v, ok) => `<input type="text" maxlength="60" class="ui-presets-inp" data-ps-name value="${esc(v)}" placeholder="Nom de ces réglages" aria-label="Nom du réglage"><button type="button" class="button small" data-ps-ok>${ok}</button><button type="button" class="button small secondary" data-ps-cancel>Annuler</button>`;
        const draw = () => { const l = list();
            box.innerHTML = `<button type="button" class="ui-presets-head" data-ps-toggle aria-expanded="${isOpen}"><span>💾 ${esc(o.title || 'Réglages enregistrés')} <span class="ui-presets-n">(${l.length})</span></span><span class="ui-presets-car" aria-hidden="true">${isOpen ? '▾' : '▸ ouvrir'}</span></button>
                ${isOpen ? `${l.length ? `<ul class="ui-presets-list">${l.map((x, i) => `<li data-i="${i}">${renaming === i ? `<span class="ui-presets-edit">${nameField(x.name, 'OK')}</span>` : `<span class="ui-presets-name"><b>${esc(x.name)}</b>${x.date ? ` <small>· ${UI.when?.(x.date) || esc(x.date)}</small>` : ''}</span>${o.apply ? '<button type="button" class="button small" data-ps-apply>Appliquer</button>' : ''}<button type="button" class="button small secondary ui-presets-more" data-ps-more title="Remplacer, renommer, dupliquer, exporter, supprimer" aria-label="Plus d’actions pour « ${esc(x.name)} »" aria-haspopup="menu">⋯</button>`}</li>`).join('')}</ul>` : '<p class="ui-presets-empty">Aucun réglage enregistré pour l’instant.</p>'}
                <div class="ui-presets-foot">${mode === 'new' ? nameField(o.defaultName?.() || '', '💾 Enregistrer') : `${o.save ? `<button type="button" class="link-button" data-ps-new title="Garder ${esc(o.what || 'ces réglages')} sous un nom">＋ Enregistrer les réglages actuels</button>` : ''}<span class="spacer"></span>${o.importOne ? '<button type="button" class="link-button" data-ps-import title="Un fichier lcnda-reglage-….json exporté ici ou sur un autre ordinateur">⤒ Importer</button>' : ''}`}</div>` : ''}`;
            box.classList.toggle('is-open', isOpen);
            const inp = box.querySelector('[data-ps-name]'); if (inp) { inp.focus(); inp.select(); } };
        const run = async (fn, ...a) => { try { const r = await fn(...a); if (r !== false) draw(); return r; } catch (err) { toast(err?.message || String(err), 'error'); return false; } };
        const confirmName = async () => { const inp = box.querySelector('[data-ps-name]'); if (!inp) return; const name = inp.value.trim().slice(0, 60); if (!name) return window.LCNDA_UI.fail(inp, 'Donne un nom à ces réglages.');
            const l = list();
            if (renaming >= 0) { const it = l[renaming]; if (!it) { renaming = -1; return draw(); } if (name !== it.name && l.some(x => x.name === name)) { toast(i18n('Un réglage « {name} » existe déjà.', {name}), 'error'); inp.focus(); return; } const i = renaming; renaming = -1; if (name === it.name) return draw(); await run(o.rename, i, name); return; }
            if (l.some(x => x.name === name) && !await A().confirmBox(i18n('Un réglage « {name} » existe déjà.', {name}), {title: i18n('Le remplacer ?'), okLabel: i18n('Remplacer')})) return;
            mode = ''; if (await run(o.save, name) !== false) toast(i18n('Réglages gardés sous « {name} ».', {name})); };
        const menuFor = (btn, i) => { const it = list()[i]; if (!it) return;
            const items = [
                o.replace && {icon: '↻', label: 'Remplacer par les réglages actuels', help: 'Ce réglage prend ce qui est à l’écran maintenant.', run: async () => { if (!await A().confirmBox('L’ancienne version de ce réglage ne sera plus gardée.', {title: i18n('Remplacer « {name} » par les réglages actuels ?', {name: it.name}), okLabel: i18n('Remplacer')})) return; if (await run(o.replace, i) !== false) toast(i18n('Réglage mis à jour.')); }},
                o.rename && {icon: '✎', label: 'Renommer', help: 'Le nom devient modifiable sur la ligne.', run: () => { renaming = i; mode = ''; draw(); }},
                o.duplicate && {icon: '⧉', label: 'Dupliquer', help: 'Une copie, à modifier sans toucher à l’original.', run: () => run(o.duplicate, i)},
                o.exportOne && {icon: '⤓', label: 'Exporter (fichier .json)', help: 'Pour le garder, ou l’ouvrir sur un autre ordinateur.', run: () => run(o.exportOne, i)},
                o.remove && {icon: '🗑', label: 'Supprimer', help: 'On peut encore l’annuler juste après.', danger: true, run: () => run(o.remove, i)},
            ].filter(Boolean);
            const li = btn.closest('li'); li?.classList.add('is-menu');
            UI.menuAt(btn, items, {title: `« ${it.name} »`, id: 'reglages-enregistres', onClose: () => li?.classList.remove('is-menu')}); };
        box.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return; const i = Number(b.closest('[data-i]')?.dataset.i), it = list()[i];
            if (b.matches('[data-ps-toggle]')) { isOpen = !isOpen; const s = openSet(); if (isOpen) s[o.id] = 1; else delete s[o.id]; try { localStorage.setItem(PF_OPEN, JSON.stringify(s)); } catch (_) {} mode = ''; renaming = -1; draw(); return; }
            if (b.matches('[data-ps-new]')) { mode = 'new'; renaming = -1; draw(); return; }
            if (b.matches('[data-ps-cancel]')) { mode = ''; renaming = -1; draw(); return; }
            if (b.matches('[data-ps-ok]')) return confirmName();
            if (b.matches('[data-ps-import]')) return run(o.importOne);
            if (b.matches('[data-ps-more]')) return menuFor(b, i);
            if (b.matches('[data-ps-apply]') && it) { if (await run(o.apply, i) !== false && !o.quietApply) toast(i18n('Réglages « {name} » appliqués.', {name: it.name})); }
        });
        box.addEventListener('keydown', e => { if (!e.target.matches('[data-ps-name]')) return; if (e.key === 'Enter') { e.preventDefault(); confirmName(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mode = ''; renaming = -1; draw(); } });
        box.refresh = draw; draw(); return box;
    };
    /** un nom libre : « Nom (2) », « Nom (3) »… */
    UI.freeName = (base, taken) => { let n = 2, nm = `${base} (2)`; while (taken.includes(nm)) nm = `${base} (${++n})`; return nm.slice(0, 60); };
    UI.openColorBox = (anchor, {get, set, alpha = false, allowNone = false} = {}) => openColorBox(anchor, {get, set, alpha, allowNone}, () => {});
    /** C2 — colorField({name, value, allowNone, alpha, compact}) → l'élément (.input = l'input caché qui reçoit input/change) */
    UI.colorField = ({name = '', value = '#111111', allowNone = false, alpha = false, compact = false} = {}) => {
        const w = h('span', `ui-color${compact ? ' is-compact' : ''}`);
        const inp = document.createElement('input'); inp.type = 'hidden'; if (name) inp.name = name; rawSet(inp, hex6(value) || (allowNone ? '' : '#111111'));
        w.appendChild(inp); w.input = inp;
        const paint = colorButton(w, {get: () => rawGet(inp), set: (v, final) => { rawSet(inp, v || ''); fire(inp, 'input'); if (final) fire(inp, 'change'); }, allowNone, alpha});
        watchValue(inp, paint);
        Object.defineProperty(w, 'value', {get: () => rawGet(inp), set: v => { inp.value = v; }});
        return w;
    };
    // les input type=color déjà là : la pastille se pose dessus, l'input reste (valeur et événements inchangés)
    const COMPACT_IN = '[class*=toolbar], [class*=-tools], [class*=tbar], [class*=-sw], [class*=swatch], .h-rt-fg, .vx-fs, .h-bd-sws, [class*=colors]';
    /** ce qu'il faut savoir d'une case avant de l'habiller : mesuré d'un coup pour toutes celles qui arrivent ensemble (scan), sinon chaque pastille posée dans un grand tableau refait toute la mise en page */
    let looks = null;
    const lookOf = inp => { const cs = getComputedStyle(inp), p = inp.parentElement; return {op: Number(cs.opacity), w: inp.offsetWidth, h: inp.offsetHeight, pw: p ? p.offsetWidth : NaN, ml: cs.marginLeft, mr: cs.marginRight, g1: cs.gridColumnStart, g2: cs.gridColumnEnd, grid: !!p && /grid/.test(getComputedStyle(p).display)}; };
    function enhanceColor(inp) {
        if (inp.dataset.uiDone) return true;
        if (isOff(inp) || inp.closest('.ui-color, .ui-pop')) { inp.dataset.uiDone = 'off'; return true; }
        if (!shown(inp)) return false;
        const m = looks?.get(inp) || lookOf(inp);
        if (m.op < 0.1) { inp.dataset.uiDone = 'custom'; return true; } // input transparent posé sur un dessin de l'outil (🎨) : déjà habillé
        inp.dataset.uiDone = '1';
        const compact = inp.hasAttribute('data-ui-compact') || m.w < 40 || (m.w < 100 && m.pw < 110) || !!inp.closest(COMPACT_IN) || /autre couleur/i.test(inp.title || '');
        const w = h('span', `ui-color is-native${compact ? ' is-compact' : ''}${!compact && m.w < 140 && m.pw < 160 ? ' is-tight' : ''}`);
        if (m.ml !== '0px') w.style.marginLeft = m.ml; if (m.mr !== '0px') w.style.marginRight = m.mr;
        if (m.g1 !== 'auto') w.style.gridColumn = `${m.g1} / ${m.g2}`;
        if (inp.style.width === '100%' || (m.grid && !compact)) w.classList.add('is-wide');
        if (!compact && m.h >= 30) w.style.setProperty('--ui-ch', `${Math.min(46, m.h)}px`);
        inp.parentNode.insertBefore(w, inp); w.appendChild(inp); inp.classList.add('ui-color-native'); inp.tabIndex = -1;
        inp._uiColorBtn = true; // (le filet ci-dessous laisse cet input à sa pastille)
        const paint = colorButton(w, {get: () => rawGet(inp), set: (v, final) => { rawSet(inp, (v || '#000000').slice(0, 7)); fire(inp, 'input'); if (final) fire(inp, 'change'); },
            disabled: () => inp.disabled});
        // un clic sur l'étiquette ouvre notre fenêtre plutôt que celle du système
        inp.addEventListener('click', e => { e.preventDefault(); w.querySelector('.ui-color-btn')?.click(); });
        inp.addEventListener('input', paint); inp.addEventListener('change', () => { rememberColor(rawGet(inp)); paint(); });
        watchValue(inp, paint);
        new MutationObserver(paint).observe(inp, {attributes: true, attributeFilter: ['disabled']});
        return true;
    }
    /* 🎨 Le filet « partout » : AUCUN input type=color n'ouvre la petite fenêtre du système (dégradé + R/V/B), toujours le sélecteur de l'app.
       Avant, seuls les inputs visibles recevaient la pastille ; restaient natifs : les inputs transparents posés sur une pastille
       arc-en-ciel de l'outil (« Une couleur à moi », « autre couleur »), les inputs cachés ouverts par .click() / .showPicker(),
       les inputs créés à la volée (même hors de la page), ceux sous data-ui-off ou dans un petit menu.
       Ici : un clic (souris, Espace, Entrée, étiquette, .click()) est intercepté avant tout le monde, .showPicker() aussi ;
       le sélecteur s'ouvre contre l'input (ou ce qu'on vient de cliquer s'il est caché). Les essais envoient « input »,
       OK / une pastille envoient « input » puis « change » (qui remontent) : les écouteurs de l'outil marchent comme avant.
       Exception voulue : data-ui-native sur l'input ou un parent laisse la fenêtre du système. */
    const nativeColor = inp => !!inp.closest?.('[data-ui-native]');
    let lastPtr = null;
    addEventListener('pointerdown', e => { const t = e.composedPath?.()[0] || e.target; if (t instanceof Element) lastPtr = {el: t, t: Date.now(), x: e.clientX, y: e.clientY}; }, true);
    let colorGhost = null;
    function colorAnchor(inp) {
        // une fenêtre modale ouverte rend tout le reste inerte (même un petit cadre posé par-dessus) : on s'accroche dedans
        const modal = [...document.querySelectorAll('dialog[open]')].filter(d => { try { return d.matches(':modal'); } catch (_) { return false; } }).at(-1);
        const vis = el => el instanceof Element && el.isConnected && (!modal || modal.contains(el)) && el.getClientRects().length > 0 && (() => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0; })();
        if (vis(inp)) return inp;
        const lab = inp.labels && [...inp.labels].find(vis); if (lab) return lab;
        if (lastPtr && Date.now() - lastPtr.t < 2000 && vis(lastPtr.el)) return lastPtr.el.closest('button, label, [role=button], a') || lastPtr.el;
        const ae = document.activeElement; if (ae && ae !== document.body && vis(ae)) return ae;
        let p = inp.parentElement; while (p && !vis(p)) p = p.parentElement; if (p && p !== document.body && p !== document.documentElement) return p;
        // rien à montrer : un point fantôme au milieu de l'écran (ou là où l'on a cliqué)
        colorGhost?.remove(); colorGhost = h('span', 'ui-menu-ghost');
        const x = lastPtr && Date.now() - lastPtr.t < 2000 ? lastPtr.x : innerWidth / 2 - 165, y = lastPtr && Date.now() - lastPtr.t < 2000 ? lastPtr.y : 80;
        colorGhost.style.cssText = `position:fixed;left:${Math.round(x)}px;top:${Math.round(y)}px;width:1px;height:1px;pointer-events:none`;
        (modal || [...document.querySelectorAll('dialog[open]')].at(-1) || UI.porte()).appendChild(colorGhost);
        return colorGhost;
    }
    function openAppColor(inp) {
        if (inp.disabled || inp.readOnly) return;
        const own = inp._uiColorBtn && inp.closest('.ui-color')?.querySelector('.ui-color-btn');
        if (own && own.getClientRects().length) { own.click(); return; }
        const anchor = colorAnchor(inp), start = rawGet(inp);
        let moved = false;
        openColorBox(anchor, {get: () => rawGet(inp), set: (v, final) => {
            const c = (hex6(v) || start || '#000000').slice(0, 7);
            if (!moved && c === rawGet(inp).toLowerCase()) return; // même couleur (Annuler sans rien essayer, OK sans changer) : rien ne part, comme la fenêtre du système
            moved = true; inp.value = c; fire(inp, 'input'); if (final) fire(inp, 'change');
        }}, () => {});
    }
    UI.openColorFor = openAppColor;
    addEventListener('click', e => {
        const inp = e.composedPath?.()[0] || e.target;
        if (!(inp instanceof HTMLInputElement) || inp.type !== 'color' || nativeColor(inp)) return;
        if (inp._uiColorBtn) return; // la pastille de l'app s'en occupe (son propre écouteur)
        e.preventDefault(); openAppColor(inp);
    }, true);
    const IP = HTMLInputElement.prototype, natShow = IP.showPicker, natClick = IP.click;
    if (natShow) IP.showPicker = function (...a) { if (this.type === 'color' && !nativeColor(this)) { openAppColor(this); return; } return natShow.apply(this, a); };
    // un input créé à la volée et jamais posé dans la page : son clic n'atteint pas l'écouteur ci-dessus
    IP.click = function (...a) { if (this.type === 'color' && !this.isConnected && !nativeColor(this)) { openAppColor(this); return; } return natClick.apply(this, a); };

    /* ═════ C3 Curseurs ═════ */
    const NUM_RE = /^([-−+]?\d+(?:[.,]\d+)?)\s*(%|°|px|mm|cm|pt|ppp|dpi|ms|s|x|×)?$/i;
    const UNIT_WORDS = [[/\bppp\b|\bdpi\b/i, 'ppp'], [/\(\s*%\s*\)|\ben %|opacit|transparen|%/i, '%'], [/°|\bdegr|rotation|angle|inclinaison/i, '°'], [/\bmm\b|millim/i, 'mm'], [/\bpx\b|pixel/i, 'px']];
    const decimalsOf = s => { const t = String(s); return t.includes('.') ? Math.min(3, t.split('.')[1].length) : 0; };
    const numText = (v, d) => (Number.isFinite(v) ? v.toFixed(d).replace(/\.?0+$/, m => (d ? '' : m)).replace('.', ',') : '');
    function guessUnit(r, oldOut) {
        if (r.dataset.unit != null) return r.dataset.unit;
        const m = oldOut && oldOut.textContent.trim().match(NUM_RE); if (m && m[2]) return m[2] === 'dpi' ? 'ppp' : m[2];
        const lab = r.closest('label')?.textContent || (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)?.textContent) || r.getAttribute('aria-label') || r.title || r.previousElementSibling?.textContent || '';
        const hit = UNIT_WORDS.find(([re]) => re.test(lab)); if (hit && !(hit[1] === '%' && Number(r.max || 100) > 100 && !/%/.test(lab))) return hit[1];
        return '';
    }
    function findOldOut(r) {
        const c = []; let n = r.nextElementSibling; for (let i = 0; i < 3 && n; i++, n = n.nextElementSibling) c.push(n);
        const lab = r.closest('label'); if (lab) c.push(...lab.querySelectorAll('output'));
        if (r.parentElement && r.parentElement.children.length <= 2) { const s = r.parentElement.nextElementSibling; if (s) c.push(s); }
        return c.find(el => el !== r && !el.matches('input, select, textarea, button, label, details, div') && !el.querySelector('input, select, button') && (el.matches('output') || NUM_RE.test(el.textContent.trim().replace(/ /g, ' ')))) || null;
    }
    function bindRange(r, box, {factor = 1, unit = '', def} = {}) {
        const field = box.querySelector('input'), d = decimalsOf(Number(r.step) > 0 ? Number(r.step) * factor : 0.01);
        box.querySelector('.ui-num-unit').textContent = unit;
        const show = () => { if (document.activeElement !== field) field.value = numText(Number(rawGet(r)) * factor, d); };
        const commit = (val, final = true) => {
            const v = Number(String(val).replace(',', '.').replace('−', '-').replace(/[^\d.+-]/g, '')) / factor; if (!Number.isFinite(v)) { show(); return; }
            rawSet(r, String(Math.min(Number(r.max || 100), Math.max(Number(r.min || 0), v)))); fire(r, 'input'); if (final) fire(r, 'change');
            field.value = numText(Number(rawGet(r)) * factor, d);
        };
        ['input', 'change'].forEach(t => field.addEventListener(t, e => e.stopPropagation())); // la case ne parle qu'à son curseur
        field.addEventListener('change', () => commit(field.value));
        field.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); commit(field.value); field.select(); }
            else if (e.key === 'Escape') { field.blur(); show(); }
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const st = (Number(r.step) > 0 ? Number(r.step) : 1) * (e.shiftKey ? 10 : 1); commit(Number(rawGet(r)) * factor + (e.key === 'ArrowUp' ? st : -st) * factor); field.select(); }
        });
        field.addEventListener('focus', () => field.select());
        field.addEventListener('blur', show);
        r.addEventListener('input', show); r.addEventListener('change', show);
        const start = def ?? r.dataset.default ?? r.getAttribute('value');
        if (start != null && start !== '') { r.addEventListener('dblclick', () => { rawSet(r, String(start)); fire(r, 'input'); fire(r, 'change'); show(); }); if (!r.title) r.title = 'Double-clic : revenir à la valeur de départ'; }
        watchValue(r, show);
        new MutationObserver(() => { field.disabled = r.disabled; }).observe(r, {attributes: true, attributeFilter: ['disabled']}); field.disabled = r.disabled;
        show();
    }
    const numBox = label => { const b = h('span', 'ui-num', `<input type="text" class="ui-num-input" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="${esc(label || i18n('Valeur'))}"><span class="ui-num-unit"></span>`); return b; };
    function enhanceRange(r) {
        if (r.dataset.uiDone) return true;
        if (isOff(r)) { r.dataset.uiDone = 'off'; return true; }
        if (!shown(r)) return false;
        r.dataset.uiDone = '1';
        const sib = [r.previousElementSibling, r.nextElementSibling, r.nextElementSibling?.nextElementSibling];
        if (sib.some(s => s?.matches?.('input[type=number], .ui-num, .ui-unit, .ui-hm, input[type=text][inputmode=decimal]'))) { r.dataset.uiDone = 'has-number'; return true; } // l'outil a déjà sa case
        const old = findOldOut(r);
        let unit = guessUnit(r, old), factor = unit === '%' && Number(r.max || 100) <= 1 ? 100 : 1;
        const val = Number(rawGet(r));
        if (old && old.textContent.trim()) {
            const m = old.textContent.trim().replace(/ /g, ' ').match(NUM_RE), n = m ? Number(m[1].replace(',', '.').replace('−', '-')) : NaN;
            const tol = x => Math.max(Math.abs(Number(r.step) || 1) * x, Math.abs(val * x) * 0.02) + 1e-9;
            const f = Number.isFinite(n) ? [factor, 1, 100, 10, 0.1, 0.01].find(x => Math.abs(n - val * x) <= tol(x)) : undefined;
            if (f === undefined) { r.dataset.uiDone = 'other-scale'; return true; } // valeur affichée autrement : on n'y touche pas
            factor = f;
            if (m && !m[2] && unit === '%' && factor === 1 && Number(r.max || 100) <= 1) factor = 100; // 0 à 1 affiché brut → en %
        }
        const box = numBox(r.getAttribute('aria-label') || r.title || unit);
        if (old) { old.classList.add('ui-hide'); old.after(box); }
        else if (r.parentElement && !r.parentElement.matches('.ui-range') && /grid/.test(getComputedStyle(r.parentElement).display)) { const pair = h('span', 'ui-range-pair'); r.before(pair); pair.append(r, box); }
        else r.after(box);
        box.classList.add('is-auto');
        // la case s'élargit quand le nombre le plus long a plus de trois signes (une année, un pas de 0,05) : sinon « 1850 » est coupé
        const short = x => String(Math.round(Number(x) * factor * 1000) / 1000), st = Number(r.step) > 0 ? short(r.step) : '1';
        const len = Math.max(short(r.min || 0).length, short(r.max || 100).length) + (st.includes('.') ? st.length - st.indexOf('.') : 0);
        if (len > 3) { box.classList.add('is-long'); box.style.setProperty('--n', String(Math.min(len, 9))); }
        bindRange(r, box, {factor, unit});
        return true;
    }
    /** C3 — rangeField({label, min, max, step, value, unit, name, default}) → l'élément (.input = le curseur) */
    UI.rangeField = ({label = '', min = 0, max = 100, step = 1, value, unit = '', name = '', default: def} = {}) => {
        const w = h('label', 'ui-range');
        w.innerHTML = `${label ? `<span class="ui-range-lab">${esc(label)}</span>` : ''}<input type="range" min="${esc(min)}" max="${esc(max)}" step="${esc(step)}" value="${esc(value ?? def ?? min)}"${name ? ` name="${esc(name)}"` : ''} data-ui-done="1">`;
        const r = w.querySelector('input'), box = numBox(label); w.appendChild(box); w.input = r;
        bindRange(r, box, {factor: 1, unit, def: def ?? value});
        return w;
    };

    /* ═════ C4 Dates (texte libre, comme dans un acte) ═════ */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MONTH_KEYS = [['janv', 1], ['jan', 1], ['fevr', 2], ['fev', 2], ['mars', 3], ['mar', 3], ['avr', 4], ['mai', 5], ['juin', 6], ['juil', 7], ['aout', 8], ['sept', 9], ['sep', 9], ['oct', 10], ['nov', 11], ['dec', 12], ['7bre', 9], ['8bre', 10], ['9bre', 11], ['xbre', 12], ['10bre', 12]];
    const REP = ['vendemiaire', 'brumaire', 'frimaire', 'nivose', 'pluviose', 'ventose', 'germinal', 'floreal', 'prairial', 'messidor', 'thermidor', 'fructidor', 'sansculottide'];
    const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const monthOf = w => { w = fold(w).replace(/\.$/, ''); if (/^\d{1,2}$/.test(w)) return Number(w); const k = MONTH_KEYS.find(([p]) => w.startsWith(p)); return k ? k[1] : 0; };
    const roman = s => { const m = String(s).toUpperCase(); if (/^\d+$/.test(m)) return Number(m); if (!/^[IVX]+$/.test(m)) return 0; const v = {I: 1, V: 5, X: 10}; let t = 0; for (let i = 0; i < m.length; i++) t += v[m[i]] < (v[m[i + 1]] || 0) ? -v[m[i]] : v[m[i]]; return t; };
    const toRoman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'][n] || String(n);
    // jours dans le mois ; avant 1583, calendrier julien : une année sur quatre est bissextile (29 février 1500 existe)
    const dim = (m, y) => m === 2 && y < 1583 ? (y % 4 === 0 ? 29 : 28) : new Date(Date.UTC(y, m, 0)).getUTCDate();
    const MIN_YEAR = 1; // la base range l'année des dates de l'an 1 à 2099 (api.php, event_year_and_converted)
    const NOW_Y = new Date().getFullYear();
    function oneDate(s) {
        s = s.trim().replace(/^le\s+/, '').replace(/^(1er|\d{1,2})(?:e|eme)?\s+jours?\s+complementaires?(?=\s)/, '$1 sansculottide'); let m; // « 2e jour complémentaire an II »
        const day = (d, mo, y) => {
            if (mo < 1 || mo > 12) return {error: `mois impossible : ${mo}`};
            if (d < 1 || d > dim(mo, y)) return {error: `date impossible : ${d} ${MONTHS[mo - 1]}${d <= 31 ? '' : ''}${mo === 2 && d === 29 ? ` ${y} (année non bissextile)` : ''}`};
            const wd = y >= 1583 ? ` (${DAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]})` : '';
            return {label: `${d === 1 ? '1er' : d} ${MONTHS[mo - 1]} ${y}`, extra: wd, y, k: y * 10000 + mo * 100 + d};
        };
        // calendrier républicain : « 12 thermidor an II », « an II »
        if ((m = s.match(/^(?:(\d{1,2}|1er)\s+([a-z]+)\s+)?(?:de\s+l')?an\s+([ivx]+|\d{1,2})$/))) {
            const y = roman(m[3]); if (!y || y > 14) return {error: `an ${m[3].toUpperCase()} : le calendrier républicain va de l’an I à l’an XIV`};
            if (!m[2] && y === 14) return {label: 'an XIV', extra: ' (calendrier républicain : de sept. à déc. 1805)', y: 1805, k: 18050000}; // le dernier : il s’arrête le 31 décembre 1805
            if (!m[2]) return {label: `an ${toRoman(y)}`, extra: ` (calendrier républicain : de sept. ${1791 + y} à sept. ${1792 + y})`, y: 1792 + y, k: (1792 + y) * 10000};
            const mi = REP.findIndex(x => x.startsWith(fold(m[2]).slice(0, 4))), d = m[1] === '1er' ? 1 : Number(m[1]);
            if (mi < 0) return null;
            // jours complémentaires (sans-culottides) : 5, ou 6 les années sextiles (III, VII, XI)
            if (mi === 12 && d === 6 && ![3, 7, 11].includes(y)) return {error: `date impossible : 6e jour complémentaire de l’an ${toRoman(y)} (seules les années III, VII et XI en ont un 6e)`};
            if (d < 1 || d > (mi === 12 ? 6 : 30)) return {error: `date impossible : ${d} ${REP[mi]}`};
            const app = A(); let g = '', at = {y: 1792 + y, k: (1792 + y) * 10000 + mi * 100 + d};
            // l'année et la clé de tri sont grégoriennes : 15 brumaire an II = 5 novembre 1793 (l'an II commence en septembre 1793)
            if (app.republicanToJdn && app.jdnToGregorian) { const gd = app.jdnToGregorian(app.republicanToJdn(y, mi + 1, d)); g = ` (${gd.day === 1 ? '1er' : gd.day} ${MONTHS[gd.month - 1]} ${gd.year})`; at = {y: gd.year, k: gd.year * 10000 + gd.month * 100 + gd.day}; }
            return {label: `${d === 1 ? '1er' : d} ${(app.republicanMonths?.[mi] || REP[mi]).toLowerCase()} an ${toRoman(y)}`, extra: g, ...at};
        }
        if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{3,4})$/))) return day(+m[1], +m[2], +m[3]);
        if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return day(+m[3], +m[2], +m[1]);
        if ((m = s.match(/^(\d{1,2})[\/.-](\d{4})$/))) { const mo = +m[1]; if (mo < 1 || mo > 12) return {error: `mois impossible : ${mo}`}; return {label: `${MONTHS[mo - 1]} ${m[2]}`, y: +m[2], k: +m[2] * 10000 + mo * 100}; }
        if ((m = s.match(/^(1er|\d{1,2})\s+([a-z0-9]+\.?)\s+(\d{3,4})$/))) { const mo = monthOf(m[2]); if (!mo) return null; return day(m[1] === '1er' ? 1 : +m[1], mo, +m[3]); }
        if ((m = s.match(/^([a-z0-9]+\.?)\s+(\d{3,4})$/))) { const mo = monthOf(m[1]); if (!mo || /^\d+$/.test(m[1])) return null; return {label: `${MONTHS[mo - 1]} ${m[2]}`, y: +m[2], k: +m[2] * 10000 + mo * 100}; }
        if ((m = s.match(/^(\d{3,4})$/))) return {label: m[1], extra: ' (l’année seulement)', y: +m[1], k: +m[1] * 10000};
        return null;
    }
    /** C4 — interprète une date écrite librement → {ok:true, label, extra, k, y} | {ok:false, text} | null (vide) ;
     *  k : une clé pour trier (AAAAMMJJ, le premier jour d'une fourchette), y : l'année (frises) — absentes si on ne sait pas */
    UI.readDate = raw => {
        const s = fold(raw).trim().replace(/\s+/g, ' ').replace(/,/g, '');
        if (!s) return null;
        // « 12345678901234567890 » : un nombre de plus de 8 chiffres (ou un texte de plus de 80 lettres) n'est pas une date
        if (s.length > 80 || /\d{9,}/.test(s)) return {ok: false, text: 'ce n’est pas une date : un nombre trop long (exemples : 7 mai 1925, 08/12/1960, vers 1784, entre 1880 et 1885, an II)'};
        if (UI.twoDigitYear(raw)) return {ok: false, text: 'année à deux chiffres : précise le siècle'};
        let low = 0; // une année avant l'an 1000 : comprise, mais la base ne la range pas encore
        const bad = t => ({ok: false, text: t}), good = (label, extra = '', d = null) => ({ok: true, label, extra, ...(d && Number.isFinite(d.k) ? {k: d.k, y: d.y} : {}), ...(low ? {warn: `année ${low} : l’app ne range pas encore les dates d’avant l’an ${MIN_YEAR} (le texte est gardé tel quel, mais il ne sert ni au tri, ni aux âges, ni aux frises)`} : {})});
        const check = d => { if (!d) return null; if (d.error) return d; if (d.y === 0 || d.y !== undefined && d.y !== null && Number(d.y) === 0) return {error: 'date impossible : l’an 0 n’existe pas (on passe de l’an 1 avant J.-C. à l’an 1)'}; if (d.y > NOW_Y) return {error: `date dans le futur : ${d.label}`}; if (d.y && d.y < MIN_YEAR) low = d.y; return d; };
        let m;
        // une heure après un jour précis : « 7 mai 1925 à 14 h 30 », « 12/08/2019 18:42:07 » (cartes de photos, frise)
        if (!/^(?:entre|de|du|vers|environ|avant|apres)\s/.test(s) && (m = s.match(/^(.+?)(?:\s+a|\s*t|\s)\s*(\d{1,2})\s*(?:h|:)\s*(?:(\d{1,2})\s*(?:min|mn|m|:)?\s*(?:(\d{1,2})\s*s?)?)?\s*$/))) {
            const d = check(oneDate(m[1]));
            if (d && !d.error && d.k % 100) {
                const hh = +m[2], mm = +(m[3] || 0), ss = +(m[4] || 0);
                if (hh > 23 || mm > 59 || ss > 59) return bad(`heure impossible : ${m[2]} h ${m[3] || '00'}${m[4] ? ` ${m[4]} s` : ''}`);
                return good(`${d.label} à ${hh} h ${String(mm).padStart(2, '0')}${ss ? ` ${String(ss).padStart(2, '0')} s` : ''}`, d.extra || '', d);
            }
            if (d?.error) return bad(d.error);
        }
        if ((m = s.match(/^(?:entre|de|du)\s+(.+?)\s+(?:et|a|au|-)\s+(.+)$/))) {
            const a = check(oneDate(m[1])), b = check(oneDate(m[2]));
            if (a?.error) return bad(a.error); if (b?.error) return bad(b.error);
            if (a && b) return a.k > b.k ? bad(`la première date est après la seconde (${a.label} / ${b.label})`) : good(`entre ${a.label} et ${b.label}`, '', a);
        }
        if ((m = s.match(/^(vers|environ|env\.?|circa|ca\.?|c\.|~)\s*(.+)$/))) { const d = check(oneDate(m[2])); if (d?.error) return bad(d.error); if (d) return good(`vers ${d.label}`, ` ${i18n(/^(\d{1,2}|1er)\s/.test(d.label) ? '(environ, ± quelques jours)' : /^[a-zéû]+\s\d/.test(d.label) ? '(environ, ± quelques semaines)' : '(environ, ± 1 an)')}`, d); }
        if ((m = s.match(/^(avant|av\.?)\s+(.+)$/))) { const d = check(oneDate(m[2])); if (d?.error) return bad(d.error); if (d) return good(`avant ${d.label}`, '', d); }
        if ((m = s.match(/^(apres|ap\.?|depuis)\s+(.+)$/))) { const d = check(oneDate(m[2])); if (d?.error) return bad(d.error); if (d) return good(`après ${d.label}`, '', d); }
        const d = check(oneDate(s)); if (d?.error) return bad(d.error); if (d) return good(d.label, d.extra || '', d);
        const p = A().parsedGenealogyDate?.(raw); if (p?.year) return bad(`je ne comprends que l’année : ${p.year}`);
        return bad('je ne comprends pas cette date (exemples : 7 mai 1925, 08/12/1960, vers 1784, entre 1880 et 1885, an II)');
    };
    const dateHelpHtml = r => (!r ? '' : r.ok ? `✓ Compris : <b>${esc(r.label)}</b>${esc(r.extra || '')}${r.warn ? `<br>⚠️ ${esc(r.warn.charAt(0).toUpperCase() + r.warn.slice(1))}` : ''}` : `⚠️ ${esc(r.text.charAt(0).toUpperCase() + r.text.slice(1))}`);
    function buildDate(inp, {calendar = true} = {}) {
        inp.dataset.uiDone = '1';
        const w = h('span', 'ui-date'), box = h('span', 'ui-date-box'), help = h('span', 'ui-date-help');
        help.setAttribute('aria-live', 'polite');
        inp.parentNode?.insertBefore(w, inp); box.appendChild(inp); w.append(box, help); inp.classList.add('ui-date-input');
        if (!inp.placeholder) inp.placeholder = '7 mai 1925, vers 1784, entre 1880 et 1885…';
        const upd = () => { const r = UI.readDate(rawGet(inp)); help.innerHTML = dateHelpHtml(r); help.className = `ui-date-help${r ? (r.ok && !r.warn ? ' is-ok' : ' is-warn') : ''}`;
            // une date d'acte en calendrier républicain : « 🪙 Convertir » ouvre le Convertisseur d'autrefois (heritage-lecture-autrefois.js)
            if (r?.ok && /\d.*\ban [IVX]+\b/.test(r.label) && window.LCNDA_EXT?.autrefois) help.insertAdjacentHTML('beforeend', ' <span role="button" tabindex="0" class="ui-date-more" data-autrefois-open="calendrier" title="Le calendrier républicain dans les deux sens, mois par mois">🪙 Convertir</span>'); };
        if (calendar) {
            const b = h('button', 'ui-date-cal', '📅'); b.type = 'button'; b.title = 'Choisir sur un calendrier'; b.setAttribute('aria-label', b.title); b.tabIndex = -1;
            const cal = document.createElement('input'); cal.type = 'date'; cal.className = 'ui-native-date'; cal.tabIndex = -1; cal.setAttribute('aria-hidden', 'true'); cal.dataset.uiOff = '1';
            box.append(b, cal);
            b.addEventListener('click', () => { try { cal.showPicker ? cal.showPicker() : cal.click(); } catch (_) { cal.click(); } });
            cal.addEventListener('change', () => { const [y, mo, d] = (cal.value || '').split('-').map(Number); if (!y) return; rawSet(inp, `${d === 1 ? '1er' : d} ${MONTHS[mo - 1]} ${y}`); upd(); fire(inp, 'input'); fire(inp, 'change'); });
            cal.addEventListener('input', e => e.stopPropagation());
        }
        inp.addEventListener('input', upd); watchValue(inp, upd); upd();
        return w;
    }
    /** C4 — dateField({name, value, placeholder, calendar}) → l'élément (.input = la case texte) */
    UI.dateField = ({name = '', value = '', placeholder = '', calendar = true} = {}) => {
        const inp = document.createElement('input'); inp.type = 'text'; inp.autocomplete = 'off'; if (name) inp.name = name; if (placeholder) inp.placeholder = placeholder; rawSet(inp, value);
        const holder = h('span'); holder.appendChild(inp); const w = buildDate(inp, {calendar}); w.remove(); w.input = inp; return w;
    };

    /* ═════ 📅 Une année à deux chiffres (« 12/05/87 ») : la question sous le champ, jamais devinée ═════
     * Vaut pour tous les champs de date de l'app (ceux de C4, et les cases « date » tapées à la main) : en quittant le champ, et avant
     * d'enregistrer, trois siècles au choix et « C’est bien l’an 87 ». Même lecture que lib/dates_deux_chiffres.php. */
    const Y2_MONTHS = '(?:janv(?:ier)?|fevr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|aout|sept?(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?|january|february|march|april|june|july|august|september|october|november|december)';
    const Y2_RE = [/(?<![\d\/.\-])(\d{1,2}[\/.\-]\d{1,2}[\/.\-] ?['’]?)(\d{2})(?!\d|[\/.\-]\d|[:h]\d)/, new RegExp(`(?<![\\d])((?:1er|\\d{1,2}) +${Y2_MONTHS}\\.? +['’]?)(\\d{2})(?![\\d:h°])`)];
    /** « 12/05/87 » → {at, yy: '87', head} (la place de l'année dans le texte) | null */
    UI.twoDigitYear = raw => {
        const text = String(raw || ''), low = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        if (/\ban\s+[ivx\d]/.test(low)) return null; // calendrier républicain
        for (const re of Y2_RE) {
            const m = re.exec(low); if (!m) continue;
            const [, d, mo] = /^(\d+)(?:er)?\D+?(\d+)?/.exec(m[1]) || [];
            if (Number(d) > 31 || (mo && /^\d+[\/.\-]/.test(m[1]) && Number(mo) > 12) || Number(d) < 1) continue;
            // la place dans le texte d'origine : autant de lettres avant, sans les accents
            let at = 0, seen = 0; while (at < text.length && seen < m.index + m[1].length) { seen += text[at].normalize('NFD').replace(/[̀-ͯ]/g, '').length; at++; }
            return {at, yy: m[2]};
        }
        return null;
    };
    const Y2_FIELD = 'input[data-ui-date],input.ui-date-input,input[name="date_text"],input[name="create_event_date"],input[name="date_alternative"],input[name="date"],input[name="birth_date"],input[name="death_date"],input[name="c_date"],input[name="cx_date"],input[name="ar_date"],input[name="qf_marr_date"],input[name$="_date"],input[data-p="from"],input[data-p="to"]';
    const isDateField = el => el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'search') && !el.readOnly && !el.disabled && el.matches(Y2_FIELD);
    const rawValue = el => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get.call(el);
    /** les années connues autour de la fiche ouverte, pour mettre le siècle le plus vraisemblable en premier (sans le choisir) */
    function y2Window(input) {
        const d = A().state?.currentPerson, form = input.form;
        if (!d?.person || !form) return null;
        const pid = form.elements?.person_id?.value;
        if (form.id !== 'event-form' && Number(pid) !== Number(d.person.id)) return null;
        if (form.id === 'event-form' && pid && Number(pid) !== Number(d.person.id)) return null;
        const n = v => Number(v) || 0, birth = n(d.person.birth_year), death = n(d.person.death_year);
        const parents = (d.parents || []).map(p => n(p.birth_year)).filter(Boolean), kids = (d.children || []).map(p => n(p.birth_year)).filter(Boolean);
        const type = (A().state?.bootstrap?.eventTypes || []).find(t => Number(t.id) === Number(form.elements?.event_type_id?.value)), tag = type?.gedcom_tag || (input.name === 'birth_date' ? 'BIRT' : input.name === 'death_date' ? 'DEAT' : '');
        const born = birth || (parents.length ? Math.max(...parents) + 28 : 0) || (kids.length ? Math.min(...kids) - 28 : 0) || (death ? death - 60 : 0);
        if (!born) return null;
        if (tag === 'BIRT' || tag === 'BAPM' || tag === 'CHR') {
            const lo = Math.max(parents.length ? Math.max(...parents) + 14 : born - 15, 1), hi = Math.min(kids.length ? Math.min(...kids) - 14 : born + 15, parents.length ? Math.min(...parents) + 60 : 9999);
            return [lo, Math.max(lo, hi)];
        }
        if (tag === 'DEAT' || tag === 'BURI') return [Math.max(born, kids.length ? Math.max(...kids) - 1 : 0), born + 105];
        return [born, death || born + 100];
    }
    UI.centuriesFor = (yy, win = null) => {
        const now = new Date().getFullYear(), all = [1600, 1700, 1800, 1900, 2000].map(c => c + Number(yy)).filter(y => y <= now).slice(-3);
        if (!win) return all;
        const far = y => (y < win[0] ? win[0] - y : y > win[1] ? y - win[1] : 0), mid = (win[0] + win[1]) / 2;
        return all.sort((a, b) => far(a) - far(b) || Math.abs(a - mid) - Math.abs(b - mid));
    };
    const y2Box = input => input._y2box?.isConnected ? input._y2box : null;
    function y2Close(input) { y2Box(input)?.remove(); input._y2box = null; }
    /** vrai : la question est (maintenant) posée sous ce champ et attend une réponse */
    function y2Ask(input) {
        const raw = rawValue(input), found = UI.twoDigitYear(raw), cal = input.form?.elements?.date_calendar?.value || 'gregorian';
        if (!found || input._y2ok === raw || !['gregorian', 'julian', ''].includes(cal)) { y2Close(input); return false; }
        const old = y2Box(input);
        if (old && old.dataset.for === raw) return true;
        y2Close(input);
        const box = h('span', 'ui-year2'); box.dataset.for = raw; box.setAttribute('role', 'group');
        const years = UI.centuriesFor(found.yy, y2Window(input)), short = String(Number(found.yy));
        box.innerHTML = `<b>${esc(i18n('Année à deux chiffres : quel siècle ?'))}</b><span class="ui-year2-row">${years.map(y => `<button type="button" class="button small secondary" data-y2="${y}">${y}</button>`).join('')}<button type="button" class="button small secondary" data-y2="keep">${esc(i18n('C’est bien l’an {y}', {y: short}))}</button></span>`;
        box.addEventListener('mousedown', e => e.preventDefault()); // la case garde le curseur
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-y2]'); if (!b) return;
            e.preventDefault(); e.stopPropagation();
            if (b.dataset.y2 === 'keep') input._y2ok = raw;
            else { input.value = raw.slice(0, found.at) + b.dataset.y2 + raw.slice(found.at + found.yy.length); }
            y2Close(input); input.focus({preventScroll: true});
            input.dispatchEvent(new Event('input', {bubbles: true})); input.dispatchEvent(new Event('change', {bubbles: true}));
            if (b.dataset.y2 === 'keep') { const help = input.closest('.ui-date')?.querySelector('.ui-date-help'); if (help) { help.className = 'ui-date-help is-ok'; help.textContent = i18n('✓ Compris : an {y}', {y: short}); } }
        });
        const anchor = input.closest('.ui-date') || input.closest('.date-text-wrap') || input;
        anchor.after(box); input._y2box = box;
        return true;
    }
    /** la fin d'un import : combien de dates ont une année à deux chiffres, et lesquelles (gardées telles quelles) ; two = {count, list} */
    UI.twoDigitNotice = two => {
        const n = Number(two?.count) || 0;
        if (!n) return '';
        const rows = (two.list || []).map(x => `<li><button type="button" class="link-button" data-y2-person="${Number(x.person_id) || 0}">${esc(x.name || i18n('Sans nom'))}</button> · ${esc(i18n(x.label || ''))} · « ${esc(x.date)} »</li>`).join('');
        return `<div class="ui-year2" data-y2-import><b>⚠️ ${esc(plural(n, 'date avec une année à deux chiffres', 'dates avec une année à deux chiffres'))}</b><span>${esc(i18n('Elles sont gardées telles quelles. Tu les retrouves dans « ✅ Contrôle de la base ».'))}</span><details><summary>${esc(i18n('Voir la liste'))}</summary><ul>${rows}</ul>${n > (two.list || []).length ? `<p class="muted">${esc(i18n('Les {n} premières sont montrées.', {n: (two.list || []).length}))}</p>` : ''}</details></div>`;
    };
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-y2-person]'); if (b && Number(b.dataset.y2Person)) A().openPersonById?.(Number(b.dataset.y2Person)); });
    document.addEventListener('focusout', e => { if (isDateField(e.target)) setTimeout(() => { if (e.target.isConnected) y2Ask(e.target); }, 0); });
    document.addEventListener('input', e => { const t = e.target; if (isDateField(t) && y2Box(t) && y2Box(t).dataset.for !== rawValue(t)) y2Close(t); });
    // avant d'enregistrer (bouton, Entrée, ⌘S) : la fenêtre attend la réponse
    window.addEventListener('submit', e => {
        const form = e.target; if (!(form instanceof HTMLFormElement) || e.submitter?.value === 'cancel' || e.submitter?.formMethod === 'dialog') return;
        const pending = [...form.elements].filter(el => isDateField(el) && rawValue(el).trim() && y2Ask(el));
        if (!pending.length) return;
        e.preventDefault(); e.stopImmediatePropagation();
        const box = y2Box(pending[0]); box?.scrollIntoView({block: 'nearest'}); box?.querySelector('button')?.focus();
    }, true);

    /* ═════ C6 Trier et voir la suite ═════ */
    const SORTS = [['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A']];
    /** C6 — sortBar({count, label, many, options, value, onChange, feminine, view}) → l'élément (.setCount(n), .select, .view)
     *  view : {key, value, onChange, what} ajoute « Liste | Fiches » juste avant « Trier » (H10). */
    UI.sortBar = ({count = 0, label = 'élément', many = '', options = null, extra = [], value = 'recent', onChange = null, feminine = false, view = null} = {}) => {
        const opts = (options || [...SORTS.map(([v, l]) => [v, feminine ? l.replace('récents', 'récentes').replace('anciens', 'anciennes') : l]), ...extra]).map(o => (Array.isArray(o) ? o : [o.value, o.label]));
        const w = h('div', 'ui-sortbar', `<span class="ui-sortbar-count"></span><label class="ui-sortbar-sort">Trier : <select>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`);
        w.select = w.querySelector('select');
        w.setCount = n => { w.querySelector('.ui-sortbar-count').textContent = plural(n, label, many); };
        w.setCount(count);
        w.select.addEventListener('change', () => onChange?.(w.select.value));
        if (view) { w.view = view.nodeType ? view : UI.viewToggle(view); UI.putViewToggle(w, w.view); }
        return w;
    };

    /* ═════ Un lien qui sort de l'app : toujours « ↗ Nom du site », l'adresse en bulle ═════
     * UI.extLink(adresse, nomDuSite, {cls, title, attrs}) → <a target="_blank"> ; sans nom : le nom du site tiré de l'adresse (UI.siteName).
     * Une adresse javascript:, data:, vbscript: ou file: devient « # » (rien ne s'ouvre) ; un nom qui commence déjà par ↗ ou par un autre signe (« 🏛 Ouvrir ») le perd : un seul signe, ↗. */
    const SITE_NAMES = {'gallica.bnf.fr': 'Gallica', 'catalogue.bnf.fr': 'BnF', 'data.bnf.fr': 'BnF', 'francearchives.gouv.fr': 'FranceArchives', 'www.francearchives.gouv.fr': 'FranceArchives',
        'www.geneanet.org': 'Geneanet', 'gw.geneanet.org': 'Geneanet', 'www.wikidata.org': 'Wikidata', 'fr.wikipedia.org': 'Wikipédia', 'en.wikipedia.org': 'Wikipedia', 'commons.wikimedia.org': 'Wikimedia Commons',
        'www.openstreetmap.org': 'OpenStreetMap', 'www.memoiredeshommes.defense.gouv.fr': 'Mémoire des hommes', 'www.memoiredeshommes.sga.defense.gouv.fr': 'Mémoire des hommes', 'www.leonore.archives-nationales.culture.gouv.fr': 'Léonore', 'www.familysearch.org': 'FamilySearch',
        'www.retronews.fr': 'RetroNews', 'www.geoportail.gouv.fr': 'Géoportail', 'remonterletemps.ign.fr': 'Remonter le temps', 'www.insee.fr': 'Insee', 'github.com': 'GitHub', 'archive.org': 'Internet Archive', 'web.archive.org': 'Internet Archive',
        'www.cadastre.gouv.fr': 'Cadastre', 'www.legifrance.gouv.fr': 'Légifrance', 'pop.culture.gouv.fr': 'POP (Culture)', 'www.persee.fr': SENS('Persée', 'pers-e'), 'www.europeana.eu': 'Europeana', 'www.findagrave.com': 'Find a Grave', 'www.geonames.org': 'GeoNames'};
    const GENERIC_LINK = /^(ouvrir|source|la source|sources?|lien|le lien|ouvrir le lien|voir|site|le site|ouvrir le site|en ligne)$/i;
    UI.siteName = (url = '') => { let host = ''; try { host = new URL(String(url).trim()).hostname.toLowerCase(); } catch (_) { return ''; } return SITE_NAMES[host] || host.replace(/^www\d?\./, ''); };
    UI.extLink = (url = '', site = '', {cls = '', title = '', attrs = ''} = {}) => {
        const u = String(url || '').trim(), bad = !u || /^(javascript|data|vbscript|file):/i.test(u.replace(/[\u0000-\u0020\u007f]+/g, '')), given = String(site ?? '').trim().replace(/^(?:↗|(?![©®™])\p{Extended_Pictographic}\uFE0F?)\s*/u, '').replace(/\s*↗$/, '') /* une icône devant le nom part ; « © » d'une attribution reste */, name = (GENERIC_LINK.test(given) ? '' : given) || UI.siteName(u) || u; // un seul signe : ↗ ; « Ouvrir », « la source » → le nom du site
        return `<a class="ui-ext-link${cls ? ' ' + cls : ''}" href="${esc(bad ? '#' : u)}" target="_blank" rel="noopener noreferrer" title="${esc(title || u)}"${attrs ? ' ' + attrs : ''}>↗ ${esc(name)}</a>`;
    };

    /* ═════ C5 — un groupe d'onglets segmentés : les deux marques toujours ensemble ═════
     * is-active (le choix s'allume en bleu) et aria-pressed (les lecteurs d'écran) : jamais l'une sans l'autre.
     * UI.segmented({items: [{on, attrs, html, title, disabled}], label, cls, attrs, tag}) → le HTML du groupe ;
     * UI.segPick(bouton) allume ce bouton et éteint ses voisins ; UI.segMark(bouton, on) change un seul bouton. */
    UI.segBtn = ({on = false, attrs = '', html = '', title = '', disabled = false} = {}) => `<button type="button"${on ? ' class="is-active"' : ''}${attrs ? ' ' + attrs : ''} aria-pressed="${on ? 'true' : 'false'}"${title ? ` title="${esc(title)}"` : ''}${disabled ? ' disabled' : ''}>${html}</button>`;
    UI.segmented = ({items = [], label = '', cls = '', attrs = '', tag = 'span'} = {}) => `<${tag} class="segmented${cls ? ' ' + cls : ''}" role="group"${label ? ` aria-label="${esc(label)}"` : ''}${attrs ? ' ' + attrs : ''}>${items.map(UI.segBtn).join('')}</${tag}>`;
    UI.segMark = (b, on) => { if (!b) return; b.classList.toggle('is-active', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    UI.segPick = b => { const g = b?.closest?.('.segmented'); if (!g) return; g.querySelectorAll('button').forEach(x => UI.segMark(x, x === b)); };

    /* ═════ Liste | Fiches : l'affichage d'une liste, retenu pour chaque liste (H10) ═════
     * « Liste » = lignes compactes ou tableau (vignette, nom, ligne grise, date) ; « Fiches » = cartes avec une grande vignette. */
    const VIEW_PREFIX = 'lcnda-view:';
    /** viewOf(key, dflt) → 'list' | 'cards' (ce que cette liste montrait la dernière fois) */
    // more : d'autres affichages permis pour cette liste (ex. ['folders'] : « 📁 Dossiers » de Mes fiches, heritage-fiches.js)
    UI.viewOf = (key, dflt = 'list', more = []) => { try { const v = localStorage.getItem(VIEW_PREFIX + key); return v === 'cards' || v === 'list' || (v && more.includes(v)) ? v : dflt; } catch (_) { return dflt; } };
    UI.setView = (key, v, more = []) => { try { localStorage.setItem(VIEW_PREFIX + key, v === 'cards' || more.includes(v) ? v : 'list'); } catch (_) {} };
    /** viewToggle({key, value, onChange, what}) → le choix segmenté « Liste | Fiches » (.value, .set(v)).
     *  Avec key, le choix est retenu (localStorage « lcnda-view:<key> ») ; sans key, c'est à l'appelant de le retenir. */
    UI.viewToggle = ({key = '', value = null, onChange = null, what = 'éléments', dflt = 'list', extra = []} = {}) => {
        // extra : [[valeur, libellé, bulle]…] — un troisième affichage, retenu comme les deux autres (ex. « 📁 Dossiers » de Mes fiches)
        const more = (Array.isArray(extra) ? extra : []).map(x => String(x[0]));
        const ok = v => v === 'cards' || v === 'list' || more.includes(v);
        let cur = ok(value) ? value : (key ? UI.viewOf(key, dflt, more) : dflt);
        const w = h('span', 'segmented ui-viewtoggle');
        w.setAttribute('role', 'group'); w.setAttribute('aria-label', i18n('Affichage des {what}', {what: i18n(what)}));
        w.innerHTML = `<button type="button" data-view="list" title="En liste : une ligne par élément (vignette, nom, détails, date)">${i18n('Liste')}</button><button type="button" data-view="cards" title="En fiches : une carte par élément, avec une grande vignette">${i18n('Fiches')}</button>${(Array.isArray(extra) ? extra : []).map(([v, l, t]) => `<button type="button" data-view="${esc(v)}"${t ? ` title="${esc(i18n(t))}"` : ''}>${esc(i18n(l))}</button>`).join('')}`;
        const paint = () => w.querySelectorAll('button').forEach(b => UI.segMark(b, b.dataset.view === cur));
        w.set = (v, silent = false) => { const nv = ok(v) ? v : 'list'; if (nv === cur) return; cur = nv; if (key) UI.setView(key, cur, more); paint(); if (!silent) onChange?.(cur); };
        Object.defineProperty(w, 'value', {get: () => cur});
        w.addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) { e.preventDefault(); e.stopPropagation(); w.set(b.dataset.view); } });
        paint();
        return w;
    };
    /** putViewToggle(bar, toggle) : pose « Liste | Fiches » juste avant « Trier » dans une barre C6 */
    UI.putViewToggle = (bar, toggle) => {
        if (!bar || !toggle) return toggle;
        const lab = bar.querySelector('.ui-sortbar-sort');
        bar.classList.add('has-view');
        if (lab) lab.before(toggle); else bar.appendChild(toggle);
        return toggle;
    };
    /* une carte ou une ligne commune : {thumb (html), name (texte), nameHtml, open (attributs du clic, ex. 'data-x="3"'), lines: [texte | {html}], when (date de création / modification, K4) + whenLabel ('Modifié'), date (texte), actions (html), disabled, cls} */
    const itemLine = l => (l && typeof l === 'object' ? l.html : esc(l));
    const itemOpen = (it, cls, inner, tag = 'button') => (it.open ? `<button type="button" class="${cls}" ${it.open}${it.disabled ? ' disabled' : ''} title="Ouvrir « ${esc(it.name || '')} »">${inner}</button>` : `<${tag === 'button' ? 'span' : tag} class="${cls}">${inner}</${tag === 'button' ? 'span' : tag}>`);
    const itemName = (it, cls) => (it.nameHtml ? `<span class="${cls}">${it.nameHtml}</span>` : it.open ? `<button type="button" class="table-link ${cls}" ${it.open}${it.disabled ? ' disabled' : ''}>${esc(it.name || 'Sans titre')}</button>` : `<strong class="${cls}">${esc(it.name || 'Sans titre')}</strong>`);
    /** cardsHtml(items) → les fiches (grande vignette, nom, lignes grises, date, boutons) */
    /* K9 — la vignette unique du mode « Fiches » : image, titre, 2 lignes grises, pastilles (K8), date (K4) ; en bas « Ouvrir » et ⋯.
     * Champs en plus : badges [{text, kind} | html] ; href (un lien : « Ouvrir » l’ouvre dans un nouvel onglet) ; quick (html, un bouton gardé à côté d’« Ouvrir », ex. ▶) ;
     * menu [html] (dans ⋯) — actions (html) va aussi dans ⋯ ; openLabel ; noOpen ; size 's' (petites vignettes) via UI.cardsHtml(items, {size}) */
    const cardBadge = b => (typeof b === 'string' ? b : b && b.text ? (UI.badge ? UI.badge(b.text, b.kind || 'grey', {title: b.title || ''}) : `<span class="ui-badge is-${esc(b.kind || 'grey')}">${esc(b.text)}</span>`) : '');
    const cardMore = html => (html ? `<details class="ui-more ui-card-more"><summary class="icon-button small" title="Plus d’actions" aria-label="Plus d’actions">⋯</summary><div class="ui-ph-menu" role="menu">${html}</div></details>` : '');
    const cardThumb = (it, inner) => (it.href ? `<a class="ui-card-thumb" href="${esc(it.href)}" target="_blank" rel="noopener" title="Ouvrir « ${esc(it.name || '')} »" tabindex="-1">${inner}</a>` : itemOpen(it, 'ui-card-thumb', inner));
    const cardOpen = it => (it.noOpen || it.disabled ? '' : it.href ? `<a class="button small ui-card-open" href="${esc(it.href)}" target="_blank" rel="noopener">${esc(it.openLabel || 'Ouvrir')} ↗</a>` : it.open ? `<button type="button" class="button small ui-card-open" ${it.open}>${esc(it.openLabel || 'Ouvrir')}</button>` : '');
    UI.cardsHtml = (items = [], {size = ''} = {}) => `<div class="ui-cards${size === 's' ? ' is-small' : ''}">${items.map(it => { const lines = (it.lines || []).filter(l => l && (typeof l !== 'object' || l.html)).slice(0, 2), badges = (it.badges || []).map(cardBadge).filter(Boolean), more = [].concat(it.menu || []).filter(Boolean).join('') + (it.actions || ''), open = cardOpen(it);
        return `<article class="ui-card${it.disabled ? ' is-disabled' : ''}${it.cls ? ' ' + it.cls : ''}"${it.attrs ? ' ' + it.attrs : ''}>${cardThumb(it, it.thumb || '<span class="ui-card-ico">•</span>')}<div class="ui-card-body">${it.href && !it.nameHtml && UI.extLink ? UI.extLink(it.href, it.name || 'Sans titre', {cls: 'table-link ui-card-name'}) : itemName(it, 'ui-card-name')}${lines.map(l => `<small class="muted">${itemLine(l)}</small>`).join('')}${badges.length ? `<span class="ui-card-badges">${badges.join('')}</span>` : ''}${it.when ? `<small class="muted ui-card-date">${UI.when?.(it.when, {label: it.whenLabel || ''}) || ''}</small>` : it.date ? `<small class="muted ui-card-date">${esc(it.date)}</small>` : ''}</div>${open || it.quick || more ? `<div class="ui-card-act">${open}${it.quick || ''}<span class="ui-card-sp"></span>${cardMore(more)}</div>` : ''}</article>`; }).join('')}</div>`;
    /** rowsHtml(items) → la liste compacte (petite vignette, nom, ligne grise, date, boutons) */
    UI.rowsHtml = (items = []) => `<div class="ui-rows">${items.map(it => `<div class="ui-row${it.disabled ? ' is-disabled' : ''}${it.cls ? ' ' + it.cls : ''}"${it.attrs ? ' ' + it.attrs : ''}>${itemOpen(it, 'ui-row-thumb', it.thumb || '<span class="ui-card-ico">•</span>')}<div class="ui-row-main">${itemName(it, 'ui-row-name')}${(it.lines || []).filter(l => l && (typeof l !== 'object' || l.html)).length ? `<small class="muted">${(it.lines || []).filter(l => l && (typeof l !== 'object' || l.html)).map(itemLine).join(' · ')}</small>` : ''}</div>${it.when ? `<small class="muted ui-row-date">${UI.when?.(it.when, {label: it.whenLabel || ''}) || ''}</small>` : it.date ? `<small class="muted ui-row-date">${esc(it.date)}</small>` : '<span></span>'}${it.actions ? `<div class="ui-row-act">${it.actions}</div>` : '<span></span>'}</div>`).join('')}</div>`;
    /* ☰ Liste — le tableau compact des pages qui ont aussi des fiches (📷 Enquêtes photo, 📚 Atelier, 📒 Mes fiches…) : une ligne par élément,
     * petite vignette + nom (un clic l'ouvre), des colonnes, ⋯ (les mêmes actions que la fiche). À 700 px et moins : le nom et une ligne grise (it.sub).
     * listTableHtml({cols: [{key, label, cls}], items, groups: [{head (html), items}], cls, label})
     *   item : {thumb, name, nameHtml, open, attrs, cls, menu [html], actions (html), quick (html), sub (texte), cells: {clé: texte | {html, sort} | {text, sort}}}
     * listTableSort(racine, {bar, map: {clé: ['tri A → Z', 'tri Z → A']}, key}) : un clic sur un titre de colonne range ; une colonne de la carte choisit ce tri dans « Trier » (bar) ;
     *   les autres rangent à l'écran, retenu sous « lcnda-sort:<key> » (comme UI.sortOf) tant que « Trier » ne change pas. */
    const ltCell = v => (v == null || v === '' ? {html: '', sort: ''} : typeof v === 'object' ? {html: v.html ?? esc(v.text ?? ''), sort: v.sort ?? v.text ?? ''} : {html: esc(v), sort: v});
    UI.listTableDate = d => ({html: d ? (UI.when?.(d) || esc(d)) : '', sort: String(d || '')});
    UI.listTableHtml = ({cols = [], items = [], groups = null, cls = '', label = ''} = {}) => {
        const row = it => {
            const more = [].concat(it.menu || []).filter(Boolean).join('') + (it.actions || '');
            const tds = cols.map(c => { const v = ltCell((it.cells || {})[c.key]); return `<td class="ui-ltab-c${c.cls ? ' ' + c.cls : ''}" data-ltab-col="${esc(c.key)}" data-sort-value="${esc(String(v.sort).toLowerCase())}">${v.html}</td>`; }).join('');
            return `<tr class="ui-ltab-row${it.disabled ? ' is-disabled' : ''}${it.cls ? ' ' + it.cls : ''}"${it.attrs ? ' ' + it.attrs : ''}><td class="ui-ltab-name" data-ltab-col="name" data-sort-value="${esc(String(it.name || '').toLowerCase())}"><span class="ui-ltab-namebox">${itemOpen({...it}, 'ui-ltab-thumb', it.thumb || '<span class="ui-card-ico">•</span>').replace('<button type="button" class="ui-ltab-thumb"', '<button type="button" tabindex="-1" class="ui-ltab-thumb"')}<span class="ui-ltab-text">${itemName(it, 'ui-ltab-title')}${it.sub ? `<small class="muted ui-ltab-sub">${esc(it.sub)}</small>` : ''}</span></span></td>${tds}<td class="ui-ltab-act">${it.quick || ''}${cardMore(more)}</td></tr>`;
        };
        const head = `<thead><tr><th scope="col"><button type="button" data-sort-column="0" data-sort-key="name">${esc(i18n(label || 'Nom'))}</button></th>${cols.map((c, i) => `<th scope="col" class="${c.cls || ''}">${c.sort === false ? esc(i18n(c.label)) : `<button type="button" data-sort-column="${i + 1}" data-sort-key="${esc(c.key)}">${esc(i18n(c.label))}</button>`}</th>`).join('')}<th scope="col" class="ui-ltab-act"><span class="sr-only">${esc(i18n('Actions'))}</span></th></tr></thead>`;
        const bodies = groups ? groups.map(g => `<tbody>${g.head ? `<tr class="ui-ltab-ghead ui-person-tb-head"><th colspan="${cols.length + 2}">${g.head}</th></tr>` : ''}${g.items.map(row).join('')}</tbody>`).join('') : `<tbody>${items.map(row).join('')}</tbody>`;
        return `<div class="data-table-wrap ui-ltab-wrap${cls ? ' ' + cls : ''}"><table class="data-table ui-ltab">${head}${bodies}</table></div>`;
    };
    UI.listTableSort = (root, {bar = null, map = {}, key = ''} = {}) => {
        const table = root?.matches?.('table') ? root : root?.querySelector?.('table.ui-ltab'); if (!table || table._ltSort) return table; table._ltSort = true;
        const heads = [...table.querySelectorAll('thead [data-sort-column]')];
        const mark = (b, d) => { b.querySelector('.sort-mark')?.remove(); b.dataset.direction = d || ''; b.closest('th')?.setAttribute('aria-sort', d === 'asc' ? 'ascending' : d === 'desc' ? 'descending' : 'none'); if (d) b.insertAdjacentHTML('beforeend', `<span class="sort-mark" aria-hidden="true">${d === 'asc' ? ' ↑' : ' ↓'}</span>`); };
        const sel = bar?.select || null, cur = String(bar?.state?.sort ?? sel?.value ?? '');
        const local = (b, dir, save) => {
            const i = b.closest('th').cellIndex;
            [...table.tBodies].forEach(body => { const rows = [...body.rows].filter(r => !r.classList.contains('ui-ltab-ghead')); const val = tr => tr.cells[i]?.dataset.sortValue ?? tr.cells[i]?.textContent.trim() ?? '';
                rows.sort((x, y) => { const a = val(x), c = val(y), num = a !== '' && c !== '' && !Number.isNaN(Number(a)) && !Number.isNaN(Number(c)); const r = num ? Number(a) - Number(c) : a.localeCompare(c, 'fr', {numeric: true, sensitivity: 'base'}); return dir === 'asc' ? r : -r; }).forEach(tr => body.append(tr)); });
            heads.forEach(x => mark(x, x === b ? dir : ''));
            if (save && key) UI.setSort(key, `${b.dataset.sortKey}:${dir}`);
        };
        heads.forEach(b => { const m = map[b.dataset.sortKey]; mark(b, m && sel ? (cur === String(m[0]) ? 'asc' : cur === String(m[1] ?? '') ? 'desc' : '') : ''); });
        heads.forEach(b => b.addEventListener('click', e => {
            e.preventDefault();
            const m = map[b.dataset.sortKey], dir = b.dataset.direction === 'asc' ? 'desc' : 'asc';
            if (m && sel) { const v = String((dir === 'asc' ? m[0] : m[1]) || m[0] || m[1]); if ([...sel.options].some(o => o.value === v)) { if (key) UI.setSort(key, ''); bar.setSort ? bar.setSort(v) : (sel.value = v, sel.dispatchEvent(new Event('change'))); return; } }
            local(b, dir, true);
        }));
        if (sel && !sel._ltHooked) { sel._ltHooked = true; sel.addEventListener('change', () => { if (key) UI.setSort(key, ''); }); }
        const saved = key ? UI.sortOf(key, '') : '';
        if (saved && !(sel && heads.some(b => b.dataset.direction))) { const [k, d] = saved.split(':'); const b = heads.find(x => x.dataset.sortKey === k); if (b) local(b, d === 'desc' ? 'desc' : 'asc', false); }
        return table;
    };
    /** le tri d'une liste, retenu pour chaque liste (« lcnda-sort:<key> ») */
    UI.sortOf = (key, dflt = 'recent') => { try { return localStorage.getItem('lcnda-sort:' + key) || dflt; } catch (_) { return dflt; } };
    UI.setSort = (key, v) => { try { localStorage.setItem('lcnda-sort:' + key, v); } catch (_) {} };
    /** sortItems(rows, sort, {name, date}) → copie rangée : recent / old (date) ; az / za (nom) */
    UI.sortItems = (rows, sort, {name = r => r.name || r.title || '', date = r => r.updated_at || r.created_at || ''} = {}) => {
        const by = {recent: (a, b) => String(date(b) || '').localeCompare(String(date(a) || '')), old: (a, b) => String(date(a) || '').localeCompare(String(date(b) || '')),
            az: (a, b) => String(name(a) || '').localeCompare(String(name(b) || ''), 'fr', {sensitivity: 'base', numeric: true}), za: (a, b) => String(name(b) || '').localeCompare(String(name(a) || ''), 'fr', {sensitivity: 'base', numeric: true})}[sort];
        return by ? [...rows].sort(by) : [...rows];
    };
    /** itemsHtml(view, items) → l'un ou l'autre */
    UI.itemsHtml = (view, items) => (view === 'cards' ? UI.cardsHtml(items) : UI.rowsHtml(items));
    /** C6 — moreButton({remaining, step, onClick, feminine}) → le bouton « Voir les N suivants ↓ » (.update(remaining)) */
    UI.moreButton = ({remaining = 0, step = 20, onClick = null, feminine = false} = {}) => {
        const b = h('button', 'ui-more'); b.type = 'button';
        b.update = rest => { const n = Math.min(step, Math.max(0, rest)); b.hidden = n <= 0; b.textContent = n === 1 ? i18n(`Voir ${feminine ? 'la suivante' : 'le suivant'} ↓`) : i18n(`Voir les {n} ${feminine ? 'suivantes' : 'suivants'} ↓`, {n}); };
        b.update(remaining);
        b.addEventListener('click', () => onClick?.(b));
        return b;
    };

    /* ═════ Listes de choix (cases à cocher ou ronds) : 🔍 chercher · cochés en haut · nombres à droite ═════
     * choiceList({items, checked, multiple, name, key, search, onChange, onApply, …}) → l'élément .ui-choice (mode d'emploi : docs/UI.md)
     *   items : [[valeur, nombre, libellé]] ou [{value, n, label, icon, sub, text, cls, attrs, disabled}] (nombre null : pas de nombre ; text : des mots en plus pour la recherche)
     *   checked : les valeurs cochées ; multiple : cases (true) ou ronds (false : name pour le formulaire)
     *   key : retient « par nombre / A → Z » pour ce champ (localStorage « genealogie-choix-tri ») ; search : true (sa case), false, ou une case <input type="search"> déjà posée
     *   inputAttrs : des attributs (texte, ou fonction(choix)) sur chaque case ; optClass : une classe en plus sur chaque ligne ; label : le nom de la liste (lecteur d'écran)
     *   onChange(valeurs, {value, checked}) ; onApply(valeurs) : Entrée quand il ne reste qu'un choix (sans onApply : le formulaire autour est envoyé)
     *   filter(choix) : un tri de plus (ex. une liste déroulante à côté) ; tickAll : « Tout cocher » même sans recherche
     * Recherche sans accents ni majuscules, début de mot d'abord, partie trouvée surlignée ; cochés épinglés sous « Cochés (N) » ; « 3 choix sur 214 » ;
     * « Tout cocher les N affichés » / « Tout décocher » ; ↓ entre dans la liste, ↑ ↓ s'y déplacent, Espace coche, Entrée coche le premier trouvé
     * (ou applique s'il est seul), Échap vide la case puis ferme ; une longue liste se montre par morceaux (« + 1 200 autres : tape pour chercher »).
     * L'élément : .values, .search (la case), .refresh(), .setItems(items, cochés), .setChecked(valeurs), .setFilter(fn). Toute case cochée reste dans la page. */
    const CHOICE_SORT = 'genealogie-choix-tri';
    const tr = (s, v) => (window.LCNDA_I18N ? i18n(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? (typeof v[k] === 'number' ? v[k].toLocaleString('fr-FR') : v[k]) : m)));
    const nfmt = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n) : Number(n).toLocaleString('fr-FR'));
    const fold2 = s => fold(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/[’‘ʼ]/g, "'");
    const qFold = s => fold2(s).replace(/\s+/g, ' ').trim();
    /** le texte plié (sans accents, minuscules) + où chaque lettre pliée commence et finit dans le texte d'origine (pour surligner) */
    const foldIdx = s => {
        let f = ''; const st = [], en = []; let i = 0;
        for (const ch of String(s ?? '')) { const x = fold2(ch); if (!x.length && en.length) en[en.length - 1] = i + ch.length; for (let k = 0; k < x.length; k++) { f += x[k]; st.push(i); en.push(i + ch.length); } i += ch.length; }
        return {f, st, en};
    };
    const WORDCH = /[\p{L}\p{N}]/u;
    /** où q est trouvé : début du texte (0), début d'un mot (1), ailleurs (2) */
    const choiceHit = (fi, q) => {
        let p = fi.f.indexOf(q); if (p < 0) return null; const first = p;
        while (p >= 0) { if (!p || !WORDCH.test(fi.f[p - 1])) return {at: p, rank: p ? 1 : 0}; p = fi.f.indexOf(q, p + 1); }
        return {at: first, rank: 2};
    };
    UI.choiceList = ({items = [], checked = [], multiple = true, name = '', key = '', search = true, placeholder = '', label = '', inputAttrs = '', optClass = '', onChange = null, onApply = null, filter = null, page = 150, maxHeight = '', sort = 'n', tickAll = false} = {}) => {
        const root = h('div', 'ui-choice' + (multiple ? '' : ' is-single'));
        const uid = 'uic-' + Math.random().toString(36).slice(2, 9);
        let list = [], on = new Set(), limit = page, extra = filter, matched = [], shown = [], quiet = false;
        const norm = (it, i) => { const o = Array.isArray(it) ? {value: it[0], n: it[1], label: it[2]} : {...it}; o.value = String(o.value ?? ''); o.label = String(o.label ?? o.value); o.i = i; o.fl = foldIdx(o.label); o.fx = fold2(`${o.sub || ''} ${o.text || ''}`); return o; };
        const setItems = (its, ch) => { list = (its || []).map(norm); const known = new Set(list.map(o => o.value)); on = new Set([...(ch || [])].map(String).filter(v => known.has(v))); if (!multiple && on.size > 1) on = new Set([...on].slice(0, 1)); };
        setItems(items, checked);
        let mode = (key && (store.get(CHOICE_SORT, {}) || {})[key]) || sort;
        let q = null;
        if (search && search.nodeType) q = search;
        else if (search) { q = h('input'); q.type = 'search'; q.autocomplete = 'off'; q.spellcheck = false; q.placeholder = placeholder || tr('Chercher un choix…'); }
        root.innerHTML = `<div class="ui-choice-top"></div><div class="ui-choice-bar"><span class="ui-choice-count" id="${uid}-n" aria-live="polite"></span><span class="ui-choice-sort" role="group" aria-label="${esc(tr('Trier :'))}" hidden><span>${esc(tr('Trier :'))}</span><button type="button" data-choice-sort="n">${esc(tr('par nombre'))}</button><button type="button" data-choice-sort="az">${esc(tr('A → Z'))}</button></span></div><div class="ui-choice-tools" hidden><button type="button" class="ui-choice-link" data-choice-all></button><button type="button" class="ui-choice-link" data-choice-none>${esc(tr('Tout décocher'))}</button></div><div class="ui-choice-list" id="${uid}" role="${multiple ? 'group' : 'radiogroup'}" aria-label="${esc(label || tr('Choix'))}" aria-describedby="${uid}-n"></div>`;
        const $ = s => root.querySelector(s), box = $('.ui-choice-list'), cnt = $('.ui-choice-count'), tools = $('.ui-choice-tools'), allBtn = $('[data-choice-all]'), noneBtn = $('[data-choice-none]'), sortEl = $('.ui-choice-sort');
        if (maxHeight) box.style.maxHeight = maxHeight;
        if (q && !search.nodeType) $('.ui-choice-top').appendChild(q); else $('.ui-choice-top').remove();
        if (q) { q.classList.add('ui-choice-q'); if (!q.getAttribute('aria-label')) q.setAttribute('aria-label', q.placeholder || tr('Chercher un choix…')); q.setAttribute('aria-controls', uid); q.setAttribute('aria-describedby', `${uid}-n`); if (!q.title) q.title = tr('Entrée : cocher le premier choix trouvé · ↓ : aller dans la liste · Échap : vider'); }
        const hasN = () => list.some(o => typeof o.n === 'number');
        const byN = (a, b) => (Number(b.n) || 0) - (Number(a.n) || 0) || a.i - b.i;
        const byAz = (a, b) => a.label.localeCompare(b.label, 'fr', {sensitivity: 'base', numeric: true}) || a.i - b.i;
        const mark = (o, at, len) => { const s = o.fl.st[at], e = o.fl.en[at + len - 1]; return s == null || e == null ? esc(o.label) : `${esc(o.label.slice(0, s))}<mark>${esc(o.label.slice(s, e))}</mark>${esc(o.label.slice(e))}`; };
        const row = (o, hl) => {
            const at = typeof inputAttrs === 'function' ? inputAttrs(o) : inputAttrs;
            const n = o.n == null || o.n === '' ? '' : `<small class="ui-choice-n">${esc(typeof o.n === 'number' ? nfmt(o.n) : o.n)}</small>`;
            return `<label class="ui-choice-opt checkbox-line${optClass ? ' ' + optClass : ''}${o.cls ? ' ' + o.cls : ''}"${o.attrs ? ' ' + o.attrs : ''}><input type="${multiple ? 'checkbox' : 'radio'}"${name ? ` name="${esc(name)}"` : ''} value="${esc(o.value)}"${on.has(o.value) ? ' checked' : ''}${o.disabled ? ' disabled' : ''}${at ? ' ' + at : ''}><span class="ui-choice-txt">${o.icon ? `<span class="ui-choice-ico" aria-hidden="true">${esc(o.icon)}</span> ` : ''}<span class="ui-choice-l">${hl || esc(o.label)}</span>${o.sub ? ` <small class="ui-choice-sub">${esc(o.sub)}</small>` : ''}</span>${n}</label>`;
        };
        const query = () => qFold(q?.value || '');
        const inputs = () => [...box.querySelectorAll('input:not([disabled])')];
        const tools2 = () => {
            const left = shown.filter(o => !on.has(o.value) && !o.disabled).length, qq = query();
            allBtn.hidden = !multiple || !left || !(qq || (extra && matched.length !== list.length) || tickAll);
            allBtn.textContent = tr('Tout cocher les {n} affichés', {n: left});
            noneBtn.hidden = !multiple || !on.size;
            tools.hidden = allBtn.hidden && noneBtn.hidden;
            const pin = box.querySelector('[data-choice-pinned]'); if (pin) pin.textContent = tr('Cochés ({n})', {n: on.size});
        };
        function paint() {
            const act = document.activeElement, keep = act && box.contains(act) && act.matches('input') ? act.value : null;
            const qq = query(), sortable = hasN();
            const base = list.filter(o => !extra || extra(o));
            if (sortable) base.sort(mode === 'az' ? byAz : byN);
            const hits = new Map();
            if (qq) {
                matched = [];
                base.forEach(o => { const m = choiceHit(o.fl, qq); if (m) { hits.set(o, m); matched.push(o); } else if (o.fx.includes(qq)) { hits.set(o, {rank: 3}); matched.push(o); } });
                matched = matched.map((o, k) => [o, k]).sort((a, b) => hits.get(a[0]).rank - hits.get(b[0]).rank || a[1] - b[1]).map(x => x[0]);
            } else matched = base;
            const hl = o => { const m = hits.get(o); return m && m.at != null ? mark(o, m.at, qq.length) : ''; };
            const pin = (sortable ? [...list].sort(mode === 'az' ? byAz : byN) : list).filter(o => on.has(o.value));
            shown = matched.filter(o => !on.has(o.value));
            let html = '';
            if (pin.length) html += `<div class="ui-choice-h" data-choice-pinned></div>${pin.map(o => row(o, hl(o))).join('')}${shown.length ? `<div class="ui-choice-h">${esc(tr('Les autres'))}</div>` : ''}`;
            html += shown.slice(0, limit).map(o => row(o, hl(o))).join('');
            const rest = shown.length - limit;
            if (rest > 0) html += `<button type="button" class="ui-choice-more" data-choice-more title="${esc(tr('Montrer les suivants'))}">${esc(tr('+ {n} autres : tape pour chercher', {n: rest}))}</button>`;
            if (qq && !matched.length) html += `<div class="ui-choice-empty" role="status"><span>${esc(tr('Aucun choix ne contient « {q} »', {q: q.value.trim()}))}</span><button type="button" class="ui-choice-link" data-choice-clear>${esc(tr('Vider la recherche'))}</button></div>`;
            box.innerHTML = html;
            const filtered = !!qq || (extra && base.length !== list.length);
            cnt.textContent = filtered ? tr('{n} choix sur {total}', {n: matched.length, total: list.length}) : plural(list.length, 'choix', 'choix');
            sortEl.hidden = !sortable;
            sortEl.querySelectorAll('[data-choice-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.choiceSort === mode)));
            tools2();
            if (keep != null) box.querySelector(`input[value="${CSS.escape(keep)}"]`)?.focus();
        }
        const apply = () => { if (onApply) { onApply(root.values); return; } const f = root.closest('form') || q?.closest('form'); if (f) { if (f.requestSubmit) f.requestSubmit(); else f.submit(); } };
        /** cocher / décocher plusieurs choix d'un coup : un seul « change » pour ceux qui écoutent autour */
        const setMany = (vals, state) => {
            vals.forEach(v => { if (state) on.add(v); else on.delete(v); });
            paint();
            const t = box.querySelector('input') || root;
            quiet = true; try { fire(t, 'change'); } finally { quiet = false; }
            onChange?.(root.values, {value: null, checked: state});
        };
        box.addEventListener('change', e => {
            const i = e.target; if (quiet || !i.matches?.('input')) return;
            if (multiple) { if (i.checked) on.add(i.value); else on.delete(i.value); } else if (i.checked) on = new Set([i.value]);
            tools2(); onChange?.(root.values, {value: i.value, checked: i.checked});
        });
        root.addEventListener('click', e => {
            const t = e.target.closest('button'); if (!t || !root.contains(t)) return;
            if (t.dataset.choiceSort) { mode = t.dataset.choiceSort; if (key) store.set(CHOICE_SORT, {...(store.get(CHOICE_SORT, {}) || {}), [key]: mode}); paint(); t.focus(); }
            else if (t.matches('[data-choice-all]')) { setMany(shown.filter(o => !o.disabled).map(o => o.value), true); q?.focus(); }
            else if (t.matches('[data-choice-none]')) { setMany([...on], false); (q || box.querySelector('input'))?.focus(); }
            else if (t.matches('[data-choice-clear]')) { if (q) { q.value = ''; fire(q, 'input'); q.focus(); } }
            else if (t.matches('[data-choice-more]')) { const k = Math.min(shown.length, limit); limit += Math.max(page, 300); paint(); box.querySelectorAll(on.size ? 'label.ui-choice-opt:not(:has(:checked)) input' : 'input')[k]?.focus(); }
        });
        // descendre au bas de la liste montre la suite toute seule
        box.addEventListener('scroll', () => { if (box.querySelector('[data-choice-more]') && box.scrollTop + box.clientHeight > box.scrollHeight - 48) { limit += Math.max(page, 300); paint(); } }, {passive: true});
        box.addEventListener('keydown', e => {
            const i = e.target; if (!i.matches?.('input')) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault(); const all = inputs(), k = all.indexOf(i), nx = all[k + (e.key === 'ArrowDown' ? 1 : -1)];
                if (nx) nx.focus(); else if (e.key === 'ArrowUp') q?.focus(); else box.querySelector('[data-choice-more]')?.focus();
            } else if (e.key === 'Enter') { e.preventDefault(); apply(); }
        });
        q?.addEventListener('input', () => { limit = page; paint(); });
        q?.addEventListener('keydown', e => {
            if (e.key === 'ArrowDown') { const f = inputs()[0]; if (f) { e.preventDefault(); f.focus(); } }
            else if (e.key === 'Enter') {
                e.preventDefault(); if (e.isComposing) return;
                if (!query()) { apply(); return; }
                if (!matched.length) return;
                const tick = o => { const i = box.querySelector(`input[value="${CSS.escape(o.value)}"]`); if (i && !i.disabled && !i.checked) { i.checked = true; fire(i, 'change'); } };
                if (matched.length === 1) { tick(matched[0]); apply(); return; }
                const o = matched.find(x => !on.has(x.value) && !x.disabled); if (o) tick(o); q.select();
            } else if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = ''; fire(q, 'input'); }
        });
        Object.defineProperty(root, 'values', {get: () => list.filter(o => on.has(o.value)).map(o => o.value)});
        root.search = q;
        root.refresh = () => paint();
        root.setItems = (its, ch) => { setItems(its, ch ?? [...on]); limit = page; paint(); };
        root.setChecked = vals => { const known = new Set(list.map(o => o.value)); on = new Set([...(vals || [])].map(String).filter(v => known.has(v))); paint(); };
        root.setFilter = fn => { extra = fn; limit = page; paint(); };
        paint();
        return root;
    };

    /* ═════ H10 La barre commune des listes : 🔍 Chercher · Filtrer ▾ · Liste | Fiches · Trier : … ▾ ═════
     * Maquette : docs/design/messages-et-listes.html. Sous la barre : les filtres actifs en pastilles bleues « Femmes × » + « Tout effacer ».
     * Tout est retenu pour chaque liste (localStorage « lcnda-listbar:<key> »). Mode d'emploi : docs/UI.md. */
    const LB_PREFIX = 'lcnda-listbar:';
    let lbFocus = null;
    const lbEmpty = v => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
    const optList = f => ((typeof f.options === 'function' ? f.options() : f.options) || []).map(o => (Array.isArray(o) ? {value: String(o[0]), label: o[1], chip: o[2], n: o[3]} : {value: String(o.value), label: o.label, chip: o.chip, n: o.n})); // n : le nombre trouvé, écrit à droite du choix
    const optN = o => (o.n != null && o.n !== '' ? ` <small class="ui-listbar-on">${esc(typeof o.n === 'number' ? o.n.toLocaleString('fr-FR') : o.n)}</small>` : '');
    const LB_CHOICE_MIN = 8; // au-delà de 8 choix, « Filtrer ▾ » montre la liste de choix commune (choiceList)
    const placeTitle = v => (v && typeof v === 'object' ? (v.title || v.name || '') : String(v || '').replace(/^txt:/, ''));
    /** listBar({key, search, filters, view, sort, count, onChange}) → l'élément (.state, .setCount(n), .adoptSort(barreC6), .setFilter(id, v), .clear(), .input) */
    UI.listBar = ({key = '', search = {}, filters = [], view = null, sort = null, count = null, onChange = null, remember = true} = {}) => {
        const saved = key && remember === true ? store.get(LB_PREFIX + key, null) : null; // remember: 'given' = les valeurs données gagnent (la liste range déjà ses réglages), mais la barre les écrit aussi
        const st = {q: '', filters: {}, view: 'list', sort: ''};
        filters.forEach(f => {
            let v = f.value ?? (f.type === 'check' && f.options ? [] : f.type === 'check' ? false : '');
            if (saved?.f && Object.prototype.hasOwnProperty.call(saved.f, f.id)) v = saved.f[f.id];
            if (f.type === 'check' && f.options && !Array.isArray(v)) v = lbEmpty(v) ? [] : [String(v)];
            if ((f.type === 'radio' || f.type === 'select') && f.options && v !== '' && !optList(f).some(o => o.value === String(v))) v = f.dflt ?? '';
            st.filters[f.id] = v;
        });
        if (search) st.q = saved?.q ?? search.value ?? '';
        if (sort && !sort.nodeType) { const opts = sort.options || []; st.sort = String(saved?.sort ?? sort.value ?? ''); if (opts.length && !opts.some(o => String(Array.isArray(o) ? o[0] : o.value) === st.sort)) st.sort = String(sort.value ?? (Array.isArray(opts[0]) ? opts[0][0] : opts[0].value)); }
        const w = h('div', 'ui-listbar');
        w.innerHTML = `<div class="ui-listbar-row"><span class="ui-listbar-search"></span><span class="ui-listbar-filter"></span><span class="ui-listbar-view"></span><span class="ui-listbar-sort"></span></div><div class="ui-listbar-active" hidden></div>`;
        const $ = s => w.querySelector(s);
        const save = () => { if (key && remember) store.set(LB_PREFIX + key, {q: st.q, f: st.filters, sort: st.sort, view: st.view}); };
        const emit = what => { save(); try { onChange?.(w.state, {what}); } catch (e) { console.error(e); } };
        Object.defineProperty(w, 'state', {get: () => ({q: st.q, filters: {...st.filters}, view: st.view, sort: st.sort})});
        /* 🔍 Chercher (C1) */
        if (search) {
            const sf = UI.searchField({placeholder: search.placeholder || 'Chercher…', value: st.q, delay: search.delay ?? 250, label: search.label || '', onInput: v => { if (v === st.q) return; st.q = v; lbFocus = {key, at: Date.now(), caret: sf.input.selectionStart}; paintActive(); emit('q'); }});
            sf.classList.add('ui-listbar-q'); $('.ui-listbar-search').appendChild(sf); w.input = sf.input;
        } else $('.ui-listbar-search').remove();
        /* Filtrer ▾ */
        const isActive = f => { const v = st.filters[f.id]; if (lbEmpty(v)) return false; if ((f.type === 'radio' || f.type === 'select') && String(v) === String(f.dflt ?? '')) return false; return true; };
        const chipsOf = f => {
            const v = st.filters[f.id]; if (!isActive(f)) return [];
            if (f.chip) { const c = f.chip(v); return (Array.isArray(c) ? c : [c]).filter(Boolean).map((t, i) => ({t, rm: () => (f.type === 'check' && f.options ? st.filters[f.id] = (st.filters[f.id] || []).filter((_, j) => j !== i) : st.filters[f.id] = f.type === 'check' && f.options ? [] : f.type === 'check' ? false : (f.dflt ?? ''))})); }
            if (f.type === 'check' && f.options) return (v || []).map(x => { const o = optList(f).find(o2 => o2.value === String(x)); return {t: o?.chip || o?.label || x, rm: () => { st.filters[f.id] = st.filters[f.id].filter(y => String(y) !== String(x)); }}; });
            if (f.type === 'check') return [{t: f.chipLabel || f.label, rm: () => { st.filters[f.id] = false; }}];
            if (f.type === 'radio' || f.type === 'select') { const o = optList(f).find(o2 => o2.value === String(v)); return [{t: o?.chip || `${f.label} : ${o?.label || v}`, rm: () => { st.filters[f.id] = f.dflt ?? ''; }}]; }
            if (f.type === 'place' || f.type === 'person' || f.kind) return [{t: `${f.chipPrefix ?? `${f.label} :`} ${placeTitle(v)}`.trim(), rm: () => { st.filters[f.id] = ''; }}];
            const dt = f.type !== 'date' ? v : /^\d{4}-\d\d-\d\d$/.test(String(v)) ? new Date(`${v}T12:00:00`).toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}) : (UI.readDate?.(String(v))?.label || v);
            return [{t: `${f.chipPrefix ?? `${f.label} :`} ${dt}`.trim(), rm: () => { st.filters[f.id] = ''; }}];
        };
        let fbtn = null;
        if (filters.length) {
            fbtn = h('button', 'ui-listbar-btn ui-listbar-fbtn'); fbtn.type = 'button'; fbtn.setAttribute('aria-haspopup', 'true');
            $('.ui-listbar-filter').appendChild(fbtn);
            fbtn.addEventListener('click', () => (openPop?.anchor === fbtn ? closePop() : openMenu()));
        } else $('.ui-listbar-filter').remove();
        const paintBtn = () => { if (!fbtn) return; const n = filters.filter(isActive).length; fbtn.innerHTML = `Filtrer ▾${n ? ` <b class="ui-listbar-n" aria-label="${plural(n, 'filtre actif', 'filtres actifs')}">${n}</b>` : ''}`; fbtn.classList.toggle('has-active', n > 0); fbtn.setAttribute('aria-expanded', String(openPop?.anchor === fbtn)); };
        const changed = (f, what = 'filter') => { paintActive(); emit(what); };
        function menuRow(f) {
            const v = st.filters[f.id], nm = `lb-${key || 'x'}-${f.id}`.replace(/[^\w-]/g, '_');
            if ((f.type === 'check' && f.options || f.type === 'radio') && f.search !== false && optList(f).length > LB_CHOICE_MIN) return `<div class="ui-listbar-choice" data-lb-choice="${esc(f.id)}"></div>`; // une longue liste : la liste de choix commune (🔍, cochés en haut)
            if (f.type === 'check' && f.options) return optList(f).map(o => `<label class="checkbox-line ui-listbar-opt"><input type="checkbox" data-lb-f="${esc(f.id)}" value="${esc(o.value)}"${(v || []).map(String).includes(o.value) ? ' checked' : ''}> ${esc(o.label)}${optN(o)}</label>`).join('');
            if (f.type === 'check') return `<label class="checkbox-line ui-listbar-opt"><input type="checkbox" data-lb-f="${esc(f.id)}"${v ? ' checked' : ''}${f.disabled?.(st.filters) ? ' disabled' : ''}> ${esc(f.text || f.label)}</label>`;
            if (f.type === 'radio') return optList(f).map(o => `<label class="checkbox-line ui-listbar-opt"><input type="radio" name="${nm}" data-lb-f="${esc(f.id)}" value="${esc(o.value)}"${String(v) === o.value ? ' checked' : ''}> ${esc(o.label)}${optN(o)}</label>`).join('');
            if (f.type === 'select') return `<select class="ui-listbar-sel" data-lb-f="${esc(f.id)}" aria-label="${esc(f.label)}">${optList(f).map(o => `<option value="${esc(o.value)}"${String(v) === o.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
            if (f.type === 'place' || f.type === 'person' || f.kind) {
                const P = window.LCNDA_PICKER, kind = f.kind || f.type;
                if (!P?.pickerField) return `<input data-lb-f="${esc(f.id)}" value="${esc(placeTitle(v))}" placeholder="${esc(f.placeholder || '')}">`;
                const val = v && typeof v === 'object' && v.id ? {id: Number(v.id), title: v.title || '', kind} : v ? (typeof v === 'object' ? `txt:${placeTitle(v)}` : String(v).startsWith('txt:') || /^\d+$/.test(String(v)) ? String(v) : `txt:${v}`) : null;
                return `<div class="ui-listbar-pk" data-lb-pk="${esc(f.id)}">${P.pickerField({name: nm, hiddenName: false, kind, inline: true, allowFree: f.allowFree !== false, allowCreate: false, value: val, ...(f.picker || {})})}</div>`;
            }
            if (f.type === 'date') return `<input class="ui-listbar-in" data-lb-f="${esc(f.id)}" type="${f.native ? 'date' : 'text'}" value="${esc(v || '')}" placeholder="${esc(f.placeholder || '')}"${f.native ? '' : ' data-ui-date="nocal"'}>`;
            return `<input class="ui-listbar-in" data-lb-f="${esc(f.id)}" value="${esc(v || '')}" placeholder="${esc(f.placeholder || '')}">`;
        }
        function openMenu(focusId = '') {
            const box = h('div', 'ui-listbar-menu');
            box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Filtrer');
            const groups = []; filters.forEach(f => { const g = f.group || f.label; let gr = groups.find(x => x.g === g); if (!gr) groups.push(gr = {g, fs: []}); gr.fs.push(f); });
            box.innerHTML = groups.map(gr => `<div class="ui-listbar-group"><b>${esc(gr.g)}</b>${gr.fs.map(f => `<div class="ui-listbar-f" data-lb-row="${esc(f.id)}">${f.group && f.group !== f.label && f.type !== 'check' ? `<small>${esc(f.label)}</small>` : ''}${menuRow(f)}</div>`).join('')}</div>`).join('') + `<div class="ui-listbar-menu-foot"><button type="button" class="ui-listbar-clear" data-lb-clear>Tout effacer</button><button type="button" class="button small" data-lb-done>Fermer</button></div>`;
            const find = id => filters.find(f => f.id === id);
            box.querySelectorAll('[data-lb-choice]').forEach(slot => {
                const f = find(slot.dataset.lbChoice); if (!f) return;
                const multi = f.type === 'check', v = st.filters[f.id];
                slot.appendChild(UI.choiceList({items: optList(f).map(o => ({value: o.value, label: o.label, n: o.n ?? null})), checked: multi ? (v || []).map(String) : [String(v ?? '')], multiple: multi,
                    name: `lb-${key || 'x'}-${f.id}`.replace(/[^\w-]/g, '_'), key: `lb:${key || 'x'}:${f.id}`, label: f.label, inputAttrs: `data-lb-f="${esc(f.id)}"`, optClass: 'ui-listbar-opt', maxHeight: '260px',
                    onApply: () => { closePop(); fbtn.focus(); }}));
            });
            const refreshDisabled = () => filters.forEach(f => { if (!f.disabled) return; const i = box.querySelector(`[data-lb-f="${CSS.escape(f.id)}"]`); if (i) { i.disabled = !!f.disabled(st.filters); if (i.disabled && st.filters[f.id]) { st.filters[f.id] = false; i.checked = false; } } });
            box.addEventListener('change', e => {
                const t = e.target, f = find(t.dataset?.lbF); if (!f) return;
                if (f.type === 'check' && f.options) st.filters[f.id] = [...box.querySelectorAll(`[data-lb-f="${CSS.escape(f.id)}"]:checked`)].map(i => i.value);
                else if (f.type === 'check') st.filters[f.id] = t.checked;
                else st.filters[f.id] = t.value.trim();
                refreshDisabled(); changed(f);
            });
            box.addEventListener('picker-change', e => {
                const host = e.target.closest?.('[data-lb-pk]'); const f = host && find(host.dataset.lbPk); if (!f) return;
                const it = e.detail.item; st.filters[f.id] = it ? (it.free ? `txt:${it.title}` : {id: Number(it.id), title: it.title || it.name || ''}) : '';
                changed(f);
            });
            box.addEventListener('click', e => {
                if (e.target.closest('[data-lb-done]')) { closePop(); fbtn.focus(); return; }
                if (e.target.closest('[data-lb-clear]')) { w.clear(); closePop(); fbtn.focus(); }
            });
            const pop = popup(fbtn, box, {onClose: paintBtn});
            pop.anchor = fbtn; pop.lbKey = key || null; paintBtn();
            setTimeout(() => { const row = focusId ? box.querySelector(`[data-lb-row="${CSS.escape(focusId)}"]`) : null; row?.closest('.ui-listbar-group')?.scrollIntoView?.({block: 'nearest'}); ((row && row.querySelector('input, select')) || box.querySelector('input, select, button'))?.focus(); });
        }
        /** openFilter(id) : ouvre « Filtrer » sur cette rubrique (ex. le ▾ d'un titre de colonne) */
        w.openFilter = (id = '') => { if (!fbtn) return; if (openPop?.anchor === fbtn) closePop(); openMenu(id); };
        /* Liste | Fiches */
        if (view) {
            const vo = view.nodeType ? null : (view === true ? {} : view);
            const vt = view.nodeType ? view : UI.viewToggle({key: vo.key ?? key, value: vo.value ?? (saved?.view || null), dflt: vo.dflt || 'list', what: vo.what || 'éléments', extra: vo.extra || [], onChange: v => { st.view = v; vo.onChange?.(v); emit('view'); }});
            st.view = vt.value; w.view = vt; $('.ui-listbar-view').appendChild(vt);
        } else $('.ui-listbar-view').remove();
        /* Trier : … ▾ */
        const sortSlot = $('.ui-listbar-sort');
        if (sort && !sort.nodeType) {
            const opts = (sort.options || []).map(o => (Array.isArray(o) ? o : [o.value, o.label]));
            sortSlot.innerHTML = `<label class="ui-sortbar-sort">Trier : <select>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === st.sort ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
            w.select = sortSlot.querySelector('select');
            w.select.addEventListener('change', () => { st.sort = w.select.value; sort.onChange?.(st.sort); emit('sort'); });
        }
        /** setSort(valeur, libellé) : choisit ce tri (un clic sur un titre de colonne) ; un tri qui n'est pas dans le menu y est ajouté avec son libellé */
        w.setSort = (v, label = '') => { const sel = w.select; if (!sel) return; v = String(v ?? ''); if (![...sel.options].some(o => o.value === v)) sel.add(new Option(label || v, v)); if (sel.value === v && st.sort === v) return; sel.value = v; sel.dispatchEvent(new Event('change')); };
        /** adoptSort(barreC6) : reprend « Trier » (et « Liste | Fiches ») d'une barre C6 déjà faite (ex. table._sortBar) ; elle se cache */
        w.adoptSort = bar => {
            if (!bar) { if (w._adopted) { sortSlot.replaceChildren(); sortSlot.remove(); w._adopted = false; w.select = null; } return w; }
            if (bar === w) return w;
            const lab = bar.querySelector('.ui-sortbar-sort'), vt = bar.querySelector('.ui-viewtoggle');
            if (lab) {
                sortSlot.replaceChildren(lab); w.select = lab.querySelector('select'); w._adopted = true; if (!sortSlot.parentNode) w.querySelector('.ui-listbar-row').appendChild(sortSlot);
                // le tri de la barre reprise est retenu aussi pour cette liste (et remis au prochain affichage)
                const sel = w.select;
                if (sel) {
                    if (!sel._lbHooked) { sel._lbHooked = true; sel.addEventListener('change', () => { st.sort = sel.value; w._sortKnown = true; save(); }); }
                    const want = w._sortKnown ? st.sort : String(saved?.sort ?? '');
                    w._sortKnown = true;
                    if (want && sel.value !== want && [...sel.options].some(o => o.value === want)) { sel.value = want; sel.dispatchEvent(new Event('change')); } else st.sort = sel.value;
                }
            }
            if (vt && !w.view) { let slot = $('.ui-listbar-view'); if (!slot) { slot = h('span', 'ui-listbar-view'); sortSlot.before(slot); } slot.replaceChildren(vt); w.view = vt; }
            const cnt = bar.querySelector('.ui-sortbar-count')?.textContent; if (cnt && !w._countSet) setCountText(cnt);
            bar.hidden = true; bar.classList.add('ui-listbar-adopted');
            const old = bar.setCount; bar.setCount = n => { old?.(n); setCountText(bar.querySelector('.ui-sortbar-count')?.textContent || ''); };
            return w;
        };
        /* pastilles des filtres actifs + « Tout effacer » */
        const act = $('.ui-listbar-active');
        const countEl = h('span', 'ui-listbar-count');
        const setCountText = t => { countEl.textContent = count === false ? '' : (t || ''); paintActive(); };
        w.setCount = (n, label = count?.label || 'élément', many = count?.many || '') => { w._countSet = true; setCountText(typeof n === 'number' ? plural(n, label, many) : String(n ?? '')); };
        function paintActive() {
            const chips = []; filters.forEach(f => chipsOf(f).forEach(c => chips.push({...c, f})));
            act.replaceChildren();
            if (countEl.textContent) act.appendChild(countEl);
            chips.forEach(c => { const b = h('button', 'ui-listbar-chip'); b.type = 'button'; b.title = 'Retirer ce filtre'; b.innerHTML = `${esc(c.t)} <span aria-hidden="true">×</span>`; b.addEventListener('click', () => { c.rm(); changed(c.f); const next = act.querySelector('.ui-listbar-chip'); (next || fbtn)?.focus(); }); act.appendChild(b); });
            if (chips.length > 1 || (chips.length && st.q)) { const b = h('button', 'ui-listbar-clearall'); b.type = 'button'; b.textContent = 'Tout effacer'; b.addEventListener('click', () => { w.clear(true); fbtn?.focus(); }); act.appendChild(b); }
            act.hidden = !act.childNodes.length;
            paintBtn();
        }
        /** setFilter(id, valeur, silent) ; clear(withSearch) remet tous les filtres (et la recherche si withSearch) */
        w.setFilter = (id, v, silent = false) => { if (!(id in st.filters)) return; st.filters[id] = v; paintActive(); if (silent) save(); else emit('filter'); };
        w.clear = (withSearch = false) => {
            filters.forEach(f => { st.filters[f.id] = f.type === 'check' && f.options ? [] : f.type === 'check' ? false : (f.dflt ?? ''); });
            if (withSearch && w.input && st.q) { st.q = ''; w.input.value = ''; }
            paintActive(); emit('clear');
        };
        /** sortColumns(table, {colonne: ['tri A → Z', 'tri Z → A'], …}) : cliquer le titre d'une colonne choisit ce tri dans « Trier » (↑ ↓ sur le titre) ;
         *  (un seul sens : ['tri'] ou [null, 'tri décroissant']) ; une colonne sans tri dans la carte se range seulement à l'écran, comme avant. Les titres sont des <button data-sort-column="N"> ; data-sort-key="…" (la clé de la carte) reste juste si les colonnes sont rangées autrement (⚙️ Colonnes). */
        w.sortColumns = (table, map = {}) => {
            if (!table) return w;
            const heads = [...table.querySelectorAll('[data-sort-column]')];
            const mark = (b, d) => { b.querySelector('.sort-mark')?.remove(); if (d) b.insertAdjacentHTML('beforeend', `<span class="sort-mark">${d === 'asc' ? ' ↑' : ' ↓'}</span>`); b.dataset.direction = d || ''; };
            const keyOf = b => b.dataset.sortKey ?? b.dataset.sortColumn;
            heads.forEach(b => { const m = map[keyOf(b)]; mark(b, m ? (st.sort === String(m[0]) ? 'asc' : st.sort === String(m[1]) ? 'desc' : '') : ''); });
            heads.forEach(b => b.addEventListener('click', e => {
                e.preventDefault();
                const i = b.closest('th, td')?.cellIndex ?? Number(b.dataset.sortColumn), m = map[keyOf(b)], dir = b.dataset.direction === 'asc' ? 'desc' : 'asc';
                if (m && w.select) { const v = String((dir === 'asc' ? m[0] : m[1]) || m[0] || m[1]), d = v === String(m[0]) ? 'asc' : 'desc'; if ([...w.select.options].some(o => o.value === v)) { w.select.value = v; w.select.dispatchEvent(new Event('change')); heads.forEach(x => mark(x, x === b ? d : '')); return; } }
                const body = table.tBodies[0]; if (!body) return;
                const val = tr => tr.children[i]?.dataset.sortValue ?? tr.children[i]?.textContent.trim() ?? '';
                [...body.rows].sort((x, y) => { const a = val(x), c = val(y), num = a !== '' && c !== '' && !Number.isNaN(Number(a)) && !Number.isNaN(Number(c)); const r = num ? Number(a) - Number(c) : a.localeCompare(c, 'fr', {numeric: true, sensitivity: 'base'}); return dir === 'asc' ? r : -r; }).forEach(tr => body.append(tr));
                heads.forEach(x => mark(x, x === b ? dir : ''));
            }));
            return w;
        };
        if (sort && sort.nodeType) w.adoptSort(sort);
        if (!sortSlot.childNodes.length) sortSlot.remove();
        if (count && typeof count === 'object') w.setCount(count.n ?? count.count ?? 0, count.label, count.many);
        paintActive(); save();
        // une liste qui se redessine en entier : la barre neuve reprend le curseur dans « Chercher » et le menu Filtrer ouvert
        if (key && lbFocus?.key === key && Date.now() - lbFocus.at < 3000 && w.input) { const c = lbFocus.caret; setTimeout(() => { if (!w.isConnected || editable(document.activeElement)) return; w.input.focus(); try { w.input.setSelectionRange(c, c); } catch (_) {} }); }
        if (key && openPop?.lbKey === key && !openPop.anchor?.isConnected && fbtn) { closePop(); setTimeout(() => { if (w.isConnected && !openPop) openMenu(); }); }
        return w;
    };
    /** listBarState(key) → ce que la barre de cette liste retient ({q, f, sort, view}) ou null */
    UI.listBarState = key => store.get(LB_PREFIX + key, null);
    /** listMatch : petits tests pour garder les lignes d'après l'état de la barre (sans accents, sans majuscules)
     *  text(q, …textes) chaque mot tapé est dans les textes · pick(v, ids, noms) un choix du menu de choix ({id, title} ou 'txt:…') ;
     *  year(texte) la première année · period(de, à, …années) une des années entre les deux (textes C4 ou années) ; un filtre vide garde tout */
    const lmFold = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const lmYear = t => { if (typeof t === 'number') return t || null; const m = String(t ?? '').match(/(?<!\d)(\d{3,4})(?!\d)/); return m ? Number(m[1]) : null; };
    UI.listMatch = {
        fold: lmFold, year: lmYear,
        text: (q, ...hay) => { const words = lmFold(q).split(/\s+/).filter(Boolean); if (!words.length) return true; const s = lmFold(hay.flat(Infinity).join(' ')); return words.every(x => s.includes(x)); },
        pick: (v, ids = [], names = []) => {
            if (v == null || v === '') return true;
            const idList = [].concat(ids).map(Number).filter(Boolean);
            if (typeof v === 'object' && Number(v.id) && idList.includes(Number(v.id))) return true;
            const t = lmFold(typeof v === 'object' ? (v.title || v.name || '') : String(v).replace(/^txt:/, '')).split(',')[0].trim();
            if (!t) return typeof v !== 'object' || !Number(v.id);
            return [].concat(names).flat(Infinity).some(n => lmFold(n).includes(t));
        },
        period: (from, to, ...years) => {
            const a = lmYear(from), b = lmYear(to); if (!a && !b) return true;
            const ys = years.flat(Infinity).map(lmYear).filter(Boolean);
            return ys.some(y => (!a || y >= a) && (!b || y <= b));
        },
    };

    /* ═════ C7 Chargement et messages (HTML à insérer) ═════ */
    UI.spinner = (text = 'Chargement…', {inline = false} = {}) => inline ? `<span class="ui-spinner is-inline" role="status"><span class="ui-spin" aria-hidden="true"></span><span>${esc(text)}</span></span>` : `<div class="ui-spinner" role="status"><span class="ui-spin" aria-hidden="true"></span><span>${esc(text)}</span></div>`;   // C7 ; {inline: true} dans une ligne de texte (à côté d’un bouton)
    UI.skeleton = (lines = 3) => `<div class="ui-skeleton" aria-hidden="true">${Array.from({length: Math.max(1, lines)}, (_, i) => `<div class="ui-skel" style="width:${[82, 65, 74, 58, 90, 70][i % 6]}%"></div>`).join('')}</div>`;
    const NOTICE = {info: 'ℹ️', warn: '⚠️', error: '⛔', ok: '✓'};
    UI.notice = (kind = 'info', text = '') => { const k = NOTICE[kind] ? kind : 'info'; return `<div class="ui-notice ui-notice-${k}" role="${k === 'error' ? 'alert' : 'status'}"><span class="ui-notice-ico" aria-hidden="true">${NOTICE[k]}</span><span>${esc(text)}</span></div>`; };

    /* ═════ C8 Aide « ? » ═════ */
    async function openFaq(question) {
        const app = A(); if (!app.state || !app.setModule) return;
        app.state.maintenanceTab = 'faq'; await app.setModule('maintenance');
        for (let i = 0; i < 30; i++) { const q = document.querySelector('[data-faq-q]'); if (q) { q.value = question ?? ''; fire(q, 'input'); q.scrollIntoView({block: 'center'}); return; } await new Promise(r => setTimeout(r, 100)); }
    }
    UI.openFaq = openFaq;
    function showHelp(btn) {
        if (openPop && openPop.el._uiFor === btn) { closePop(); return; }
        const text = btn.dataset.text || '', faq = btn.dataset.faq || '';
        const bub = h('div', 'ui-bubble', `<p>${esc(text)}</p>${faq ? '<a href="#" class="ui-bubble-more" data-ui-faq>En savoir plus (FAQ) →</a>' : ''}`); bub._uiFor = btn; bub.setAttribute('role', 'tooltip');
        const pop = popup(btn, bub);
        try { window.LCNDA_EXT?.helpBubbleMore?.(bub, btn); } catch (_) {} // 🧭 « Ce qu'on fait souvent ici » (app-je-veux.js, réglage éteint au départ)
        bub.querySelector('[data-ui-faq]')?.addEventListener('click', e => {
            e.preventDefault();
            if (btn.closest('dialog')) { // dans une fenêtre : la réponse s'affiche ici, sans perdre le travail en cours
                const hit = window.LCNDA_EXT?.faqSearch?.(faq)?.[0];
                if (hit) { e.target.replaceWith(Object.assign(h('div', 'ui-bubble-faq', `<b>${esc(hit.q)}</b><p>${esc(hit.a)}</p>`))); pop.place(); return; }
            }
            pop.close(); openFaq(faq);
        });
    }
    /** C8 — helpTip(text, faqQuestion) → le petit bouton « ? » */
    UI.helpTip = (text = '', faqQuestion = '') => {
        const b = h('button', 'ui-help', '?'); b.type = 'button'; b.dataset.text = text; if (faqQuestion) b.dataset.faq = faqQuestion;
        b.title = i18n('Aide'); b.setAttribute('aria-label', i18n('Aide : {text}', {text: i18n(text)}));
        b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); showHelp(b); });
        return b;
    };
    function enhanceHelp(el) {
        if (el.dataset.uiHelpDone || isOff(el)) return; el.dataset.uiHelpDone = '1';
        const b = UI.helpTip(el.dataset.help, el.dataset.helpFaq || '');
        if (/^(INPUT|SELECT|TEXTAREA|IMG|BUTTON)$/.test(el.tagName)) el.after(b); else el.appendChild(b);
    }

    /* ═════ E1 Barre du haut des éditeurs ═════ */
    const btnSpec = (v, def) => (v === true ? def : typeof v === 'string' ? {...def, attrs: v} : v ? {...def, ...v} : null);
    /** E1 — editorTopbar({icon, name, nameAttrs, menus, undo, status, buttons:{customize, export, save, full, close}}) → HTML */
    UI.editorTopbar = ({icon = '', name = '', nameAttrs = '', menus = [], undo = true, status = 'saved', extra = '', buttons = {}} = {}) => {
        const b = buttons, B = (s, cls, txt, title) => (s ? `<button type="button" class="${cls}" ${s.attrs || ''} title="${esc(s.title || title)}"${s.shortcut ? ` data-shortcut="${esc(s.shortcut)}"` : ''}>${s.html || esc(s.label || txt)}</button>` : '');
        const cz = btnSpec(b.customize, {attrs: 'data-ui-cmd="customize"'}), ex = btnSpec(b.export, {attrs: 'data-ui-cmd="export"'}), sv = btnSpec(b.save, {attrs: 'data-ui-cmd="save"', shortcut: '⌘S'}), fu = btnSpec(b.full, {attrs: 'data-ui-cmd="full"'}), cl = btnSpec(b.close, {attrs: 'data-ui-cmd="close"'});
        return `<header class="ui-topbar">${icon ? `<span class="ui-topbar-icon" aria-hidden="true">${esc(icon)}</span>` : ''}<input class="ui-topbar-name" value="${esc(name)}" maxlength="200" aria-label="Nom" ${nameAttrs}>
            ${menus.length ? `<nav class="ui-topbar-menus">${menus.map(m => (typeof m === 'string' ? `<button type="button" class="ui-topbar-menu" data-ui-menu="${esc(m)}">${esc(m)}</button>` : m.html || `<button type="button" class="ui-topbar-menu" ${m.attrs || ''}>${esc(m.label)}</button>`)).join('')}</nav>` : ''}
            ${undo ? '<span class="ui-topbar-hist"><button type="button" class="icon-button small" data-ui-cmd="undo" title="Annuler" data-shortcut="⌘Z">↶</button><button type="button" class="icon-button small" data-ui-cmd="redo" title="Rétablir" data-shortcut="⇧⌘Z">↷</button></span>' : ''}
            ${extra}<span class="ui-topbar-spacer"></span><span class="ui-status" data-ui-status>${status ? statusHtml(status) : ''}</span>
            ${B(cz, 'button small secondary', '⚙️ Personnaliser', 'Ranger, montrer ou cacher les boutons')}${B(ex, 'button small secondary', '⤓ Exporter ▾', 'Exporter (PDF, image, impression…)')}${B(sv, 'button small', '💾 Enregistrer', 'Enregistrer')}${B(fu, 'icon-button', '⛶', 'Plein écran')}${B(cl, 'icon-button', '×', 'Fermer')}</header>`;
    };
    const STATUS = {saved: ['is-saved', '✓ Enregistré'], dirty: ['is-dirty', '• modifié'], saving: ['is-saving', 'Enregistrement…'], error: ['is-error', '⚠️ Pas enregistré']};
    const statusHtml = st => { const s = STATUS[st] || [`is-${st}`, st]; return `<span class="ui-status-txt ${s[0]}">${st === 'saving' ? '<span class="ui-spin" aria-hidden="true"></span>' : ''}${esc(s[1])}</span>`; };
    /** E1 — savedStatus(el, 'saved'|'dirty'|'saving'|'error') : « ✓ Enregistré » toujours au même endroit, sans toast */
    // rien n'est réécrit quand l'état est déjà le bon (appelé à chaque touche par les éditeurs : sinon la barre et la page se recalculent)
    UI.savedStatus = (el, st = 'saved') => { const t = el?.matches?.('[data-ui-status]') ? el : el?.querySelector?.('[data-ui-status]') || el; if (t) { if (!t.classList.contains('ui-status')) t.classList.add('ui-status'); const html = statusHtml(st); if (t.innerHTML !== html) t.innerHTML = html; } };
    /** E1 — harmonizeTopbar(bar) : remet dans l'ordre validé ✓ Enregistré · ⚙️ · ⤓ Exporter · 💾 Enregistrer · ⛶ · × (les boutons gardent leurs écouteurs) */
    UI.harmonizeTopbar = bar => {
        if (!bar || isOff(bar)) return [];
        // les boutons rangés dans un menu (Fichier…, ⤓ Exporter ▾) ne comptent pas : seulement ceux posés dans la barre
        const inMenu = e => !!e.parentElement?.closest('nav, [role=menu], [class*=-menu], [class*=menus], details');
        const all = [...bar.querySelectorAll('*')].filter(e => (e.matches('details') ? !e.parentElement?.closest('details') : !inMenu(e)));
        const txt = e => (e.textContent || '').trim(), at = e => [...e.attributes].map(a => `${a.name}=${a.value}`).join(' ');
        const find = test => all.find(e => test(e, txt(e), at(e)));
        const status = find((e, t, a) => !e.matches('button, details, summary, input') && (e.matches('[data-ui-status]') || /status/i.test(a)));
        const custom = find((e, t, a) => e.matches('button') && (/data-tb-config|data-ui-cmd=customize/.test(a) || /^⚙️?\s*Personnaliser/.test(t)));
        const exp = find((e, t, a) => (e.matches('details') && /^\s*(⤓|⬇️?|📤)\s*Export/i.test(e.querySelector('summary')?.textContent || '')) || (e.matches('button') && (/data-ui-cmd=export/.test(a) || /^(⤓|⬇️?|📤)\s*Export/i.test(t))));
        const save = find((e, t, a) => e.matches('button') && (/=save\b|data-ui-cmd=save/.test(a) || /^💾\s*Enregistrer$/.test(t)));
        const full = find((e, t, a) => e.matches('button') && (/data-full-toggle|data-ui-cmd=full/.test(a) || t === '⛶'));
        const close = find((e, t, a) => e.matches('button') && (/=close\b|data-ui-cmd=close|data-close/.test(a) || t === '×' || t === '✕'));
        const order = [status, custom, exp, save, full, close].filter(Boolean);
        if (!order.length) return [];
        let sp = bar.querySelector(':scope > .ui-topbar-spacer, :scope > .spacer, :scope > [class$=-spacer]');
        if (!sp) { sp = h('span', 'ui-topbar-spacer'); bar.appendChild(sp); }
        bar.appendChild(sp);
        order.forEach(e => { bar.appendChild(e); });
        bar.classList.add('ui-topbar-harmonized');
        if (exp) { const ex = exp.matches('details') ? exp.querySelector('summary') : exp; if (ex && !/▾/.test(ex.textContent)) ex.append(' ▾'); }
        return order;
    };

    /* ═════ E2 Sections repliables du panneau de droite ═════ */
    const SEC_KEY = 'genealogie-ui-sections';
    /** E2 — panelSection({title, open, key, body}) → HTML ; l'outil retient les sections ouvertes (par clé) */
    UI.panelSection = ({title = '', open = true, key = '', body = ''} = {}) => {
        const saved = key ? store.get(SEC_KEY, {})?.[key] : undefined, isOpen = saved === undefined ? open : !!saved;
        return `<details class="ui-section"${key ? ` data-ui-section="${esc(key)}"` : ''}${isOpen ? ' open' : ''}><summary>${esc(title)}</summary><div class="ui-section-body">${body}</div></details>`;
    };
    document.addEventListener('toggle', e => { const d = e.target; if (!d?.matches?.('details[data-ui-section]')) return; const all = store.get(SEC_KEY, {}) || {}; all[d.dataset.uiSection] = d.open; store.set(SEC_KEY, all); }, true);
    /* Toute autre section repliable (<details> faits à la main : « ▸ Plus d'options », « Pour aller plus loin », parties des Réglages…)
     * retient aussi, sur cet ordinateur, qu'on l'a ouverte ou fermée (docs/harmonisation.md, Comportements, point 3) : la même
     * mémoire que les panneaux, rangée à part (« genealogie-ui-sections-auto »), la clé tirée de l'endroit (id le plus proche) et du titre.
     * Rien n'est retenu pour : un menu (titre en bouton, « ▾ », « ⋯ », contenu posé par-dessus, barre de menus), une section répétée
     * dans une liste (le même titre plusieurs fois au même endroit), un texte qu'on écrit (contenteditable), et data-ui-noremember
     * (ce qui s'ouvre seulement pour montrer un message, une erreur). Seul un clic (ou Entrée / Espace) sur le titre compte :
     * une section ouverte par le code n'est jamais retenue. UI.sectionMemoryKey(details) → la clé (pour les essais). */
    const AUTO_SEC_KEY = 'genealogie-ui-sections-auto', AUTO_SEC_MAX = 600;
    const MENU_CLS = /(^|[\s_-])(menu|menus|menubar|dd|dropdown|pop|popover|picker|combo)($|[\s_-])/i;
    /** le titre d'une section, sans le bouton « ⋯ » que « Réorganiser » y pose après coup (ui-page-blocs.js) : le nom retenu reste le même avant et après */
    const autoSum = sum => (sum ? [...sum.childNodes].filter(n => !n.classList?.contains('pb-more')).map(n => n.textContent).join('') : '');
    const autoSkip = d => {
        if (!d || d.matches('[data-ui-section], [data-ui-noremember]') || d.closest('[data-ui-noremember], [contenteditable=""], [contenteditable="true"], [data-ui-off]')) return true;
        if (MENU_CLS.test(d.className || '') || d.closest('nav, [role=menu], [role=menubar], [role=toolbar], [class*=menubar]')) return true;
        const sum = d.querySelector(':scope > summary'); if (!sum) return true;
        if (sum.matches('.button, .icon-button, [class*="-tb"], [class*="-nb"], [class*="tog"], [aria-haspopup]')) return true;
        const t = autoSum(sum).trim();
        return !t || /[▾⌄]\s*$/.test(t) || t === '⋯' || t === '…';
    };
    const autoText = v => String(v || '').replace(/\d+/g, '').replace(/[▸▾►▼›»\s]+/g, ' ').trim().toLowerCase().slice(0, 80);
    const autoKey = d => {
        let ctx = '', el = d.parentElement;
        for (; el && el !== document.body; el = el.parentElement) {
            // getAttribute : dans un <form>, el.id peut être un champ nommé « id » (un élément, pas un texte) → plantage
            const id = el.getAttribute('id'); if (id) { ctx = '#' + id.replace(/\d+/g, '#'); break; }
            if (el.matches('dialog')) { ctx = 'dialog.' + (el.classList[0] || ''); break; }
        }
        const txt = autoText(autoSum(d.querySelector(':scope > summary')));
        // les classes posées après coup (« is-… », « has-… », « pb-… » de Réorganiser les blocs) ne font pas partie du nom : sinon la section n'est pas reconnue à la visite suivante
        return txt ? `${ctx}|${autoText(String(d.className || '').split(/\s+/).filter(c => !/^(is|has|pb)-/.test(c)).join(' '))}|${txt}` : '';
    };
    UI.sectionMemoryKey = d => (d && !autoSkip(d) ? (d._uiKey ??= autoKey(d)) : '');
    const autoTwins = (d, k) => { const root = d.parentElement?.closest('[id], dialog') || document; let n = 0; root.querySelectorAll('details').forEach(x => { if (x.isConnected && !autoSkip(x) && (x._uiKey ??= autoKey(x)) === k) n++; }); return n; };
    document.addEventListener('click', e => { const sum = e.target.closest?.('summary'); const d = sum?.parentElement; if (d?.matches('details') && sum === d.querySelector(':scope > summary')) d._uiUser = Date.now(); }, true);
    document.addEventListener('toggle', e => {
        const d = e.target; if (!d?.matches?.('details') || !d._uiUser || Date.now() - d._uiUser > 1500) return; d._uiUser = 0;
        if (autoSkip(d)) return;
        // posé par-dessus le reste (une fenêtre volante) : c'est un menu, pas une section
        const body = [...d.children].find(c => c.tagName !== 'SUMMARY'); if (body && /^(absolute|fixed)$/.test(getComputedStyle(body).position)) return;
        const k = UI.sectionMemoryKey(d); if (!k || autoTwins(d, k) > 1) return;
        const all = store.get(AUTO_SEC_KEY, {}) || {}; delete all[k]; all[k] = d.open;
        const keys = Object.keys(all); keys.slice(0, Math.max(0, keys.length - AUTO_SEC_MAX)).forEach(x => delete all[x]);
        store.set(AUTO_SEC_KEY, all);
    }, true);
    const autoRestore = list => {
        const saved = store.get(AUTO_SEC_KEY, null); if (!saved || typeof saved !== 'object') return;
        const found = [];
        list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches('details')) found.push(n); if (n.firstElementChild) found.push(...n.querySelectorAll('details')); }));
        if (!found.length) return;
        const keyed = found.map(d => [d, UI.sectionMemoryKey(d)]).filter(([, k]) => k && k in saved), count = {};
        keyed.forEach(([, k]) => { count[k] = (count[k] || 0) + 1; });
        keyed.forEach(([d, k]) => { if (count[k] === 1 && d.open !== !!saved[k]) d.open = !!saved[k]; }); // répétée dans la liste : laissée comme dessinée
    };
    new MutationObserver(autoRestore).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════ E3 La fenêtre d'export unique ═════ */
    const FORMATS = {pdf: ['📄 PDF', 'imprimer, envoyer', 'pdf'], png: ['🖼 PNG', 'transparent', 'png'], jpg: ['📷 JPG', 'léger', 'jpg'], svg: ['✒ SVG', 'dessin', 'svg'], print: ['🖨 Imprimer', 'tout de suite', ''], file: ['💾 Fichier', 'de l’outil', 'json']};
    /** E3 — openExportDialog({title, formats:[{id, label, hint, ext, run}], defaultName, preview, info, bleed, quality, saveCopy, copyChecked}) → Promise<{format,…}|null>
     *  saveCopy : montre la case « Ranger aussi une copie dans les médias » ; décochée sauf copyChecked (l'export est lié à une fiche ou un média) */
    /*  content : le contenu exporté ({key, parts, get…}) → les formats d'un document, « ⚙ Choisir ce qu'on prend » et « 📤 Ou l'envoyer dans un outil de l'app »
     *  (app-fiche-exports.js, window.LCNDA_EXPORT_PLUS.augment) */
    UI.openExportDialog = (o = {}) => exportDialog(o?.content && window.LCNDA_EXPORT_PLUS?.augment ? window.LCNDA_EXPORT_PLUS.augment(o) : o);
    const exportDialog = ({title = 'Exporter', formats = [], defaultName = '', preview = null, info = '', bleed = false, quality = true, saveCopy = false, copyChecked = false, value = '', fields = [], checks = [], onPick = null, gate = null} = {}) => new Promise(resolve => {
        const fm = formats.map(f => { const d = FORMATS[f.id] || [f.label || f.id, '', f.ext || '']; return {...f, label: f.label || d[0], hint: f.hint ?? d[1], ext: f.ext ?? d[2]}; });
        if (!fm.length) { resolve(null); return; }
        const safe = n => (A().safeExportFilename ? A().safeExportFilename(n, 'export') : String(n || 'export').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'export');
        let cur = fm.find(f => f.id === value) || fm[0], base = safe(defaultName || title);
        const dlg = h('dialog', 'modal ui-export');
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">EXPORTER</span><h2>⤓ ${esc(title)}</h2></div><button type="button" class="icon-button" data-ui-x aria-label="Fermer">×</button></div>
            <div class="ui-export-body"><div class="ui-export-main"><div class="ui-export-formats" role="radiogroup" aria-label="${i18n('Format')}">${fm.map(f => `<button type="button" role="radio" class="ui-export-fmt" data-fmt="${esc(f.id)}">${esc(f.label)}<small>${esc(f.hint)}</small></button>`).join('')}</div>
            <div data-ui-q></div>
            ${fields.length ? `<div class="ui-export-fields">${fields.map(f => `<label class="ui-export-field" data-ui-field="${esc(f.id)}"><span class="ui-export-lab">${esc(f.label)}</span><select data-ui-fsel="${esc(f.id)}">${(f.options || []).map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(f.value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
            ${bleed ? '<label class="checkbox-line ui-export-check" data-ui-bleedrow><input type="checkbox" data-ui-bleed> <span data-help="La marge de 3 à 5 mm qui sera coupée par l’imprimeur, pour que les images aillent jusqu’au bord." data-help-faq="fond perdu">Fond perdu et traits de coupe (imprimeur)</span></label>' : ''}
            <div data-ui-namerow><span class="ui-export-lab">Nom du fichier</span><span class="ui-export-name"><input type="text" class="ui-export-name-input" data-ui-name spellcheck="false" aria-label="Nom du fichier"><span data-ui-ext></span></span></div>
            ${saveCopy ? `<label class="checkbox-line ui-export-check" data-ui-copyrow><input type="checkbox" data-ui-copy${copyChecked ? ' checked' : ''}> Ranger aussi une copie dans les médias</label>` : ''}
            ${checks.map(c => `<label class="checkbox-line ui-export-check" data-ui-checkrow="${esc(c.id)}"><input type="checkbox" data-ui-check="${esc(c.id)}"${c.checked ? ' checked' : ''}> ${esc(c.label)}</label>`).join('')}
            <div data-ui-err></div></div>
            <div class="ui-export-side">${preview ? `<div class="ui-export-prev" data-ui-prev>${UI.spinner('Aperçu…')}</div>` : ''}${info ? `<small class="ui-export-info">${esc(info)}</small>` : ''}</div></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-ui-x>Annuler</button><button type="submit" class="button" data-ui-go></button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), nameIn = $('[data-ui-name]');
        nameIn.value = base;
        let q = null;
        if (quality) { q = UI.rangeField({label: 'Qualité', min: 72, max: 600, step: 1, value: typeof quality === 'number' ? quality : 300, unit: 'ppp', default: 300}); $('[data-ui-q]').appendChild(q); }
        const pick = id => {
            cur = fm.find(f => f.id === id) || cur;
            dlg.querySelectorAll('.ui-export-fmt').forEach(b => { const on = b.dataset.fmt === cur.id; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
            $('[data-ui-ext]').textContent = cur.ext ? `.${cur.ext}` : '';
            $('[data-ui-namerow]').hidden = !cur.ext;
            if (q) q.hidden = ['svg', 'file'].includes(cur.id) || cur.quality === false;
            const br = $('[data-ui-bleedrow]'); if (br) br.hidden = ['svg', 'file'].includes(cur.id);
            $('[data-ui-go]').textContent = cur.goLabel || (cur.id === 'print' ? i18n('🖨 Imprimer') : i18n('⤓ Exporter en {fmt}', {fmt: i18n(cur.label.replace(/^\S+\s/, ''))}));
            // champs en plus (son : qualité, quoi, canaux…) : montrés seulement pour les formats qui s'en servent
            fields.forEach(f => { const el = dlg.querySelector(`[data-ui-field="${CSS.escape(f.id)}"]`); if (el) el.hidden = !!f.show && !f.show(cur.id); });
            checks.forEach(c => { const el = dlg.querySelector(`[data-ui-checkrow="${CSS.escape(c.id)}"]`); if (el) el.hidden = !!c.show && !c.show(cur.id); });
            const cr = dlg.querySelector('[data-ui-copyrow]'); if (cr) cr.hidden = cur.copy === false;
            onPick?.(cur.id, dlg);
        };
        pick(cur.id);
        dlg.addEventListener('click', e => { const f = e.target.closest('.ui-export-fmt'); if (f) pick(f.dataset.fmt); if (e.target.closest('[data-ui-x]')) dlg.close(); });
        let result = null;
        $('form').addEventListener('submit', async e => {
            e.preventDefault();
            const go = $('[data-ui-go]'), err = $('[data-ui-err]'), label = go.textContent;
            const opts = {format: cur.id, quality: q ? Number(q.input.value) : null, bleed: !!$('[data-ui-bleed]')?.checked, saveCopy: cur.copy !== false && !!$('[data-ui-copy]')?.checked, filename: cur.ext ? `${safe(nameIn.value || base)}.${cur.ext}` : '',
                fields: Object.fromEntries(fields.map(f => [f.id, dlg.querySelector(`[data-ui-fsel="${CSS.escape(f.id)}"]`)?.value ?? ''])), checks: Object.fromEntries(checks.map(c => [c.id, !!dlg.querySelector(`[data-ui-check="${CSS.escape(c.id)}"]`)?.checked])), base: safe(nameIn.value || base)};
            go.disabled = true; go.innerHTML = `<span class="ui-spin" aria-hidden="true"></span>${esc(label)}`; err.innerHTML = '';
            // gate() : une question avant d’enregistrer ou de partager (un nom de vivant dans le titre) ; non : la fenêtre reste
            try { if (gate && !(await gate(opts))) { go.disabled = false; go.textContent = label; return; } await cur.run?.(opts); result = opts; dlg.close(); }
            catch (x) { err.innerHTML = UI.notice('error', `Impossible d’exporter : ${x?.message || x}`); go.disabled = false; go.textContent = label; }
        });
        dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
        dlg.showModal();
        $('.ui-export-fmt.is-active')?.focus();
        if (preview) Promise.resolve().then(preview).then(p => { const box = $('[data-ui-prev]'); if (!box) return; box.innerHTML = ''; if (p instanceof HTMLElement) box.appendChild(p); else if (p) box.innerHTML = `<img alt="Aperçu" src="${esc(p)}">`; else box.textContent = 'aperçu'; }).catch(() => { const box = $('[data-ui-prev]'); if (box) box.textContent = 'Pas d’aperçu'; });
    });

    /** ⤓ Exporter une liste (harmonisation des comportements) : la même fenêtre E3, avec 📄 CSV, 🧮 Ouvrir dans le tableur,
     *  📊 Excel, et « Les lignes : ce qu'on voit / toute la liste » quand all() est donné (comme Mes listes).
     *  UI.exportRows({title, name, rows: () => [[titres…], [ligne…], …], all: () => …, info, quote: 'auto'|'always', extra: [formats E3 en plus (PDF, KML…)]}) ;
     *  rows / all peuvent être async. */
    UI.exportRows = (o = {}) => exportRowsAsync(o); // async : la liste est lue une fois pour ses colonnes (⚙ ce qu'on prend)
    const exportRowsAsync = async ({title = 'Exporter', name = '', rows, all = null, info = '', sep = ';', quote = 'auto', extra = []} = {}) => {
        const X = window.LCNDA_EXT || {}, SH = window.LCNDA_SHEET, XP = window.LCNDA_EXPORT_PLUS;
        // ⚙ les colonnes choisies, dans l'ordre (la fenêtre commune : app-fiche-exports.js) ; sans choix : toutes, comme avant
        let content = null;
        const cols = m => { const sel = content?.current?.(); if (!sel || sel.isDefault) return m; const idx = sel.keys.map(k => Number(k.slice(1))); return m.map(r => idx.map(i => r[i] ?? '')); };
        const matrix = async o => cols(((o?.fields?.what === 'all' && all ? await all() : await rows()) || []).map(r => (Array.isArray(r) ? r : [r]).map(v => v ?? '')));
        if (XP?.augment) {
            let head = []; try { head = ((await rows()) || [])[0] || []; } catch (_) {}
            const table = m => `<h1>${esc(name || title)}</h1><table><thead><tr>${(m[0] || []).map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${m.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
            content = {key: 'liste-' + String(name || title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 60), rows: true, ownFirst: true, parts: (Array.isArray(head) ? head : []).map((h, i) => ({key: 'c' + i, label: String(h ?? '') || i18n('Colonne {n}', {n: String(i + 1)})})),
                scope: id => (['png', 'jpg', 'svg'].includes(id) ? null : {parts: true, order: id !== 'json'}),
                get: async (sel, {fields = {}} = {}) => { const m = await matrix({fields}); return {title: name || title, html: table(m), rows: m}; }};
        }
        const cell = v => (A().csvCell ? A().csvCell(v, {sep, quote}) : `"${String(v ?? '').replace(/"/g, '""')}"`); // quote : 'always' = des guillemets partout
        const save = (blob, filename) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
        const formats = [
            {id: 'csv', label: '📄 CSV', hint: i18n('tableur'), ext: 'csv', quality: false, run: async o => save(new Blob(['﻿' + (await matrix(o)).map(r => r.map(cell).join(sep)).join('\r\n')], {type: 'text/csv;charset=utf-8'}), o.filename)},
            ...(X.openRowsInSheet ? [{id: 'sheet', label: i18n('🧮 Ouvrir dans le tableur'), hint: i18n('mêmes colonnes'), ext: '', quality: false, copy: false, goLabel: i18n('🧮 Ouvrir dans le tableur'), run: async o => X.openRowsInSheet({name: name || title, rows: await matrix(o)})}] : []),
            ...(SH?.toXlsx ? [{id: 'xlsx', label: '📊 Excel', hint: '.xlsx', ext: 'xlsx', quality: false, run: async o => { const wb = SH.newWorkbook(); wb.sheets[0].name = SH.cleanSheetName ? SH.cleanSheetName(name || title, []) : 'Liste'; wb.sheets[0].cells = SH.rowsToCells(await matrix(o)); save(await SH.toXlsx(wb), o.filename); }}] : []),
            ...extra.map(f => ({quality: false, ext: '', copy: false, ...f})),
        ];
        return UI.openExportDialog({title, defaultName: name || title, quality: false, info, formats, ...(content ? {content} : {}),
            fields: all ? [{id: 'what', label: i18n('Les lignes'), options: [['view', i18n('Ce qu’on voit')], ['all', i18n('Toute la liste')]]}] : []});
    };

    /* ═════ E4 Déposer un fichier ═════ */
    const accepts = (f, accept) => {
        if (!accept) return true;
        if (/\.(heic|heif)$/i.test(f.name) && /(^|,)\s*image\/\*/.test(accept)) return true; // 📷 Windows ne donne aucun type à un HEIC : il passe, « 🔄 Convertir » est proposé à l’envoi (app-heic.js)
        return accept.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).some(a => (a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? (f.type || '').startsWith(a.slice(0, -1)) : f.type === a));
    };
    /** E4 — bindFileDrop(el, onFiles, {accept, paste}) : la zone s'allume en bleu au survol d'un fichier ; ⌘V colle un fichier */
    /** 🤏 bindPinch(el, onZoom(facteur, x, y)) : zoom à deux doigts dans un outil (téléphone, tablette). La page, elle, ne
     *  s'agrandit plus (touch-action:none). Pendant le pincement, les mouvements ne vont pas à l'outil (pas de trait parasite). */
    UI.bindPinch = (el, onZoom, {touchAction = 'none'} = {}) => {
        if (!el || el._uiPinch) return el; el._uiPinch = true; if (touchAction) el.style.touchAction = touchAction;
        const pts = new Map(); let last = 0;
        const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
        const mid = () => { const [a, b] = [...pts.values()]; return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}; };
        el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (pts.size === 2) { last = gap(); e.stopImmediatePropagation(); } }, true);
        el.addEventListener('pointermove', e => {
            if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
            if (pts.size < 2) return; e.stopImmediatePropagation(); e.preventDefault();
            const g = gap(); if (last > 0 && g > 0 && Math.abs(g - last) > 1) { const m = mid(); try { onZoom(g / last, m.x, m.y); } catch (err) { console.error(err); } last = g; }
        }, true);
        const up = e => { if (!pts.has(e.pointerId)) return; const pinching = pts.size >= 2; pts.delete(e.pointerId); if (pts.size < 2) last = 0; if (pinching) e.stopImmediatePropagation(); };
        el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
        return el;
    };
    /** pour les outils qui zooment déjà à la molette (ctrl + molette = zoom) : le pincement passe par là */
    UI.pinchAsWheel = (el, k = 0.002) => UI.bindPinch(el, (f, x, y) => { el.dispatchEvent(new WheelEvent('wheel', {deltaY: -Math.log(f) / k, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true})); });
    /* les écoutes « coller » posées sur le document pour une zone de dépôt : retirées dès que la zone a quitté la page
     * (éditeur fermé), sinon elles gardaient en mémoire tout l'éditeur fermé (un de plus à chaque ouverture) */
    const pasteZones = new Set(); let pasteSweepT = 0, pasteObs = null;
    const sweepPaste = () => { pasteSweepT = 0; pasteZones.forEach(z => { if (z.el.isConnected) { z.seen = true; return; } if (z.seen) { document.removeEventListener('paste', z.fn); pasteZones.delete(z); } }); if (!pasteZones.size && pasteObs) { pasteObs.disconnect(); pasteObs = null; } };
    const watchPaste = z => { pasteZones.add(z); z.seen = z.el.isConnected; if (!z.seen) setTimeout(() => { if (z.el.isConnected) z.seen = true; }, 0); if (!pasteObs) { pasteObs = new MutationObserver(() => { if (!pasteSweepT) pasteSweepT = setTimeout(sweepPaste, 300); }); pasteObs.observe(document.documentElement, {childList: true, subtree: true}); } };
    UI.bindFileDrop = (el, onFiles, {accept = '', paste = true, signal = null} = {}) => {
        if (!el || el._uiDrop) return el; el._uiDrop = true;
        const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
        let depth = 0;
        const send = list => { const files = [...(list || [])].filter(f => accepts(f, accept)); if (files.length) onFiles(files); else if (list?.length) toast('Ce type de fichier n’est pas accepté ici.', 'error'); };
        el.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; el.classList.add('is-drag-over'); });
        el.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
        el.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) el.classList.remove('is-drag-over'); });
        el.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); depth = 0; el.classList.remove('is-drag-over'); send(e.dataTransfer.files); });
        if (paste) {
            const onPaste = e => {
                if (!el.isConnected) { document.removeEventListener('paste', onPaste); pasteZones.forEach(z => { if (z.fn === onPaste) pasteZones.delete(z); }); return; }
                if (!shown(el) || editable(e.target) && !el.contains(e.target)) return;
                const top = topLayer(); if (top !== document && !top.contains(el)) return; // seulement la fenêtre du dessus
                const files = [...(e.clipboardData?.files || [])]; if (!files.length) return;
                e.preventDefault(); send(files);
            };
            document.addEventListener('paste', onPaste, signal ? {signal} : undefined);
            watchPaste({el, fn: onPaste});
        }
        return el;
    };
    /** E4 — dropZone({accept, multiple, text, hint, onFiles}) → la zone « 📁 Glisse ici… » (clic = choisir sur l'ordinateur) */
    UI.dropZone = ({accept = '', multiple = true, text = '', hint = 'Il entre dans les médias de l’app et se place dans l’outil.', onFiles = () => {}} = {}) => {
        const z = h('label', 'ui-drop');
        z.innerHTML = `<input type="file" hidden${accept ? ` accept="${esc(accept)}"` : ''}${multiple ? ' multiple' : ''}><span class="ui-drop-txt">${text ? esc(text) : i18n('📁 <b>Glisse ici</b> une photo, un son ou un document, <b>colle-le</b> (⌘V) ou <b>choisis-le</b> sur l’ordinateur')}</span>${hint ? `<small>${esc(hint)}</small>` : ''}`;
        z.tabIndex = 0;
        const inp = z.querySelector('input');
        inp.addEventListener('change', () => { const f = [...inp.files]; if (f.length) onFiles(f); inp.value = ''; });
        z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
        UI.bindFileDrop(z, onFiles, {accept});
        return z;
    };

    /* ═════ E5 Choisir une police ═════ */
    const RECENT_F = 'genealogie-recent-fonts';
    const APP_FONTS = ['Georgia', 'Times New Roman', 'Garamond', 'Palatino Linotype', 'Baskerville', 'Didot', 'Book Antiqua', 'Arial', 'Helvetica', 'Verdana', 'Trebuchet MS', 'Gill Sans', 'Futura', 'Optima', 'Avenir', 'Courier New', 'Brush Script MT', 'Snell Roundhand', 'Apple Chancery', 'Lucida Calligraphy', 'serif', 'sans-serif', 'cursive', 'monospace'];
    const COMMON_FONTS = ['Academy Engraved LET', 'American Typewriter', 'Andale Mono', 'Arial Black', 'Arial Narrow', 'Arial Rounded MT Bold', 'Avenir Next', 'Baskerville Old Face', 'Big Caslon', 'Bodoni 72', 'Bodoni MT', 'Bookman Old Style', 'Bradley Hand', 'Calibri', 'Cambria', 'Candara', 'Century Gothic', 'Chalkboard', 'Chalkduster', 'Charter', 'Cochin', 'Comic Sans MS', 'Consolas', 'Constantia', 'Copperplate', 'Corbel', 'DejaVu Sans', 'DejaVu Serif', 'Didot', 'EB Garamond', 'Franklin Gothic Medium', 'Geneva', 'Gill Sans MT', 'Hoefler Text', 'Impact', 'Iowan Old Style', 'Lato', 'Liberation Sans', 'Liberation Serif', 'Lucida Grande', 'Lucida Handwriting', 'Lucida Sans', 'Marker Felt', 'Menlo', 'Monaco', 'Noteworthy', 'Noto Sans', 'Noto Serif', 'Old English Text MT', 'Open Sans', 'Papyrus', 'Perpetua', 'Roboto', 'Rockwell', 'Savoye LET', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Seravek', 'Skia', 'Tahoma', 'Ubuntu', 'Zapfino'];
    let fontCache = null;
    function fontExists(name) {
        const c = fontExists.c || (fontExists.c = document.createElement('canvas').getContext('2d')), t = 'mmmmmmmmmwwwwwwwlli1ÉgQ';
        return ['monospace', 'serif', 'sans-serif'].some(base => { c.font = `72px ${base}`; const w0 = c.measureText(t).width; c.font = `72px "${name}", ${base}`; return c.measureText(t).width !== w0; });
    }
    // Les polices de l'ordinateur : API queryLocalFonts (Chrome, Edge, l'app Electron) si elle est là et permise ;
    // sinon (ou en plus) les polices courantes réellement installées (test de largeur). Une ligne par famille.
    async function computerFonts(ask = false) {
        if (fontCache?.full) return fontCache; // liste complète déjà lue ; sinon on relit (la permission a pu changer)
        let local = [], state = typeof window.queryLocalFonts === 'function' ? 'prompt' : 'none';
        if (state !== 'none') {
            let ok = ask;
            if (!ok) { try { const st = (await navigator.permissions?.query({name: 'local-fonts'}))?.state; if (st) state = st; ok = st === 'granted'; } catch (_) {} }
            // demandé sur un clic : queryLocalFonts est appelé tout de suite (avant tout « await »), sinon le navigateur refuse
            if (ok) { try { const seen = new Map(); for (const f of await window.queryLocalFonts()) { const fam = cleanFont(String(f?.family || '')); if (fam && !seen.has(fam.toLowerCase())) seen.set(fam.toLowerCase(), fam); } local = [...seen.values()]; state = 'granted'; } catch (e) { state = e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'error'; } }
        }
        const appLow = new Set(APP_FONTS.map(f => f.toLowerCase())), all = new Map();
        for (const f of [...local, ...COMMON_FONTS.filter(f => !local.length && fontExists(f))]) if (!appLow.has(f.toLowerCase()) && !all.has(f.toLowerCase())) all.set(f.toLowerCase(), f);
        fontCache = [...all.values()].sort((a, b) => a.localeCompare(b, 'fr'));
        fontCache.full = local.length > 0; fontCache.state = state;
        return fontCache;
    }
    /** un nom de police sûr partout (attribut, style font-family) : ni guillemets, ni \, ni ; { }, ni retour à la ligne */
    const cleanFont = f => (typeof f === 'string' ? f.replace(/["'<>\\;{}\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) : '');
    UI.rememberFont = f => { f = cleanFont(f); if (!f) return; const r = store.get(RECENT_F, []); store.set(RECENT_F, [f, ...(Array.isArray(r) ? r : []).filter(x => x !== f)].slice(0, 8)); };
    /** E5 — openFontPicker({value, sample, top}) → Promise<nom de la police | null> ; top = polices conseillées, en tête */
    // 🔤 la fenêtre commune de app-fonts.js (LCNDA_FONTS.open : toute la liste en familles, favorites, récentes, mes polices,
    // polices de l'ordinateur, « Autre police… ») ; rend un NOM de police, comme avant. L'ancienne fenêtre ci-dessous : si app-fonts.js manque.
    UI.openFontPicker = (o = {}) => (window.LCNDA_FONTS?.open
        ? window.LCNDA_FONTS.open({value: o.value || '', format: 'name', sample: o.sample || '', title: o.title || 'Choisir une police', top: o.top || []}).then(r => (r && r.name) || null)
        : oldFontPicker(o));
    const oldFontPicker = ({value = '', sample = 'Louise Borie', title = 'Choisir une police', top = []} = {}) => new Promise(resolve => {
        const dlg = h('dialog', 'modal small-modal ui-fontpick');
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">POLICE</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-ui-x aria-label="Fermer">×</button></div>
            <div class="ui-fontpick-body"><div data-ui-fq></div><div class="ui-fontpick-list" role="listbox" tabindex="-1" data-ui-fl>${UI.spinner('Les polices de l’ordinateur…')}</div><div class="ui-fontpick-more" data-ui-fmore></div></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-ui-x>Annuler</button><button type="submit" class="button" data-ui-ok>Choisir</button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), list = $('[data-ui-fl]');
        const sf = UI.searchField({placeholder: 'Chercher une police…', delay: 60, onInput: () => draw()}); $('[data-ui-fq]').appendChild(sf);
        let chosen = value, comp = [], answer = null;
        const row = (f, tag) => `<div class="ui-font${f === chosen ? ' on' : ''}" role="option" data-f="${esc(f)}" aria-selected="${f === chosen}"><span style="font-family:'${esc(cleanFont(f))}', ${/script|hand|chancery|roundhand|zapfino|calligraph|brush/i.test(f) ? 'cursive' : 'serif'}">${esc(f)} — ${esc(sample)}</span><small>${tag}</small></div>`;
        // affichage progressif : 60 lignes, puis la suite en descendant (chaque ligne charge sa police : 500 d'un coup figeraient la fenêtre)
        let rows = [], shown = 0, more0 = null;
        const STEP = 60;
        const io = 'IntersectionObserver' in window ? new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) grow(); }, {root: list, rootMargin: '200px'}) : null;
        function grow() {
            if (!dlg.isConnected) return io?.disconnect();
            more0?.remove(); more0 = null;
            const next = rows.slice(shown, shown + STEP); shown += next.length;
            list.insertAdjacentHTML('beforeend', next.map(([f, tag]) => row(f, tag)).join(''));
            if (shown < rows.length) { more0 = h('div', 'ui-font-more'); more0.textContent = `… encore ${rows.length - shown}`; list.appendChild(more0); if (io) io.observe(more0); else more0.addEventListener('click', grow); }
        }
        function draw() {
            const q = fold(sf.input.value).trim(), m = f => !q || fold(f).includes(q), seen = new Set();
            const r0 = store.get(RECENT_F, []), rec = (Array.isArray(r0) ? r0 : []).map(cleanFont).filter(Boolean).filter(m), app = APP_FONTS.filter(m), pc = comp.filter(m);
            const part = (arr, tag) => arr.filter(f => !seen.has(f.toLowerCase()) && seen.add(f.toLowerCase())).map(f => [f, tag]);
            rows = [...part((Array.isArray(top) ? top : []).map(cleanFont).filter(Boolean).filter(m), 'CONSEILLÉE'), ...part(rec, 'RÉCENTE'), ...part(app, 'DE L’APP'), ...part(pc, 'ORDINATEUR')]; // top : polices conseillées par l'outil, en tête (🧓 mode simple)
            if (q && !rows.some(([f]) => fold(f) === q)) { const typed = cleanFont(sf.input.value); if (typed) rows.push([typed, 'TAPÉE']); }
            if (chosen && !q) { const i = rows.findIndex(([f]) => f === chosen); if (i >= STEP) rows.unshift(rows.splice(i, 1)[0]); } // la police en cours, visible tout de suite
            shown = 0; more0 = null; io?.disconnect(); list.innerHTML = '';
            if (!rows.length) { list.innerHTML = `<div class="ui-font-empty">${i18n('Aucune police pour « {q} ».', {q: esc(sf.input.value)})}</div>`; return; }
            grow();
        }
        const mark = el => { if (!el) return; list.querySelectorAll('.ui-font.on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); }); el.classList.add('on'); el.setAttribute('aria-selected', 'true'); chosen = el.dataset.f; el.scrollIntoView({block: 'nearest'}); };
        list.addEventListener('click', e => { const r = e.target.closest('.ui-font'); if (r) mark(r); });
        list.addEventListener('dblclick', e => { if (e.target.closest('.ui-font')) $('form').requestSubmit(); });
        sf.input.addEventListener('keydown', e => {
            const els = [...list.querySelectorAll('.ui-font')], i = els.findIndex(r => r.classList.contains('on'));
            if (e.key === 'ArrowDown' && i >= els.length - 2 && shown < rows.length) grow();
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const all = [...list.querySelectorAll('.ui-font')]; mark(all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))] || all[0]); }
            else if (e.key === 'Enter') { e.preventDefault(); if (i < 0 && els[0]) mark(els[0]); $('form').requestSubmit(); }
        });
        const more = () => {
            const box = $('[data-ui-fmore]');
            const st = comp.state, n = comp.length;
            box.innerHTML = comp.full ? `<small class="muted">✓ ${esc(plural(n, 'police'))} de l’ordinateur.</small>`
                : st === 'denied' ? UI.notice('warn', 'L’accès à la liste des polices est refusé pour cette page. Pour le permettre : réglages du site dans le navigateur (cadenas à gauche de l’adresse) → « Polices » → Autoriser, puis rouvre cette fenêtre. Tu peux aussi taper le nom exact d’une police.')
                : st === 'none' ? UI.notice('info', 'Ce navigateur ne donne pas la liste des polices : voici les polices courantes trouvées sur l’ordinateur. Pour une autre, tape son nom exact.')
                : `${st === 'error' ? UI.notice('warn', 'La liste des polices n’a pas pu être lue. Réessaie.') : ''}<button type="button" class="button small secondary" data-ui-fall>🔓 Voir toutes les polices de l’ordinateur</button> <small class="muted">Le navigateur te demandera la permission.</small>`;
            box.querySelector('[data-ui-fall]')?.addEventListener('click', async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Lecture des polices…'; comp = await computerFonts(true); draw(); more(); });
        };
        computerFonts().then(c => { comp = c; draw(); more(); list.querySelector('.ui-font.on')?.scrollIntoView({block: 'nearest'}); });
        draw();
        dlg.addEventListener('click', e => { if (e.target.closest('[data-ui-x]')) dlg.close(); });
        $('form').addEventListener('submit', e => { e.preventDefault(); if (chosen) { answer = chosen; UI.rememberFont(chosen); } dlg.close(); });
        dlg.addEventListener('close', () => { dlg.remove(); resolve(answer); });
        dlg.showModal(); sf.input.focus();
    });

    /* ═════ Amélioration automatique (comme app-harmony.js) ═════ */
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(list => list.forEach(en => { if (!en.isIntersecting && !en.boundingClientRect.width) return; const el = en.target; if (enhanceOne(el)) io.unobserve(el); }), {rootMargin: '600px', scrollMargin: '600px'}) : null;
    function enhanceOne(el) {
        if (!el.isConnected) return true;
        if (el.matches('input[type=color]')) return enhanceColor(el);
        if (el.matches('input[type=range]')) return enhanceRange(el);
        if (el.matches(SEARCH_SEL)) {
            if (el.dataset.uiDone) return true;
            if (isOff(el) || el.closest('.pk, .ui-search, .ui-pop') || el.type === 'hidden') { el.dataset.uiDone = 'off'; return true; }
            if (!shown(el)) return false;
            buildSearch(el); return true;
        }
        return true;
    }
    const WANT = `${SEARCH_SEL}, input[type=color], input[type=range]`;
    function scan(root) {
        if (!root.querySelectorAll) return;
        const els = root.matches?.(WANT) ? [root] : [];
        els.push(...root.querySelectorAll(WANT));
        const todo = els.filter(el => !el.dataset.uiDone && !el._uiSeen); known = todo.length > 1 ? new Map(todo.map(el => [el, shown(el)])) : null;
        looks = known && new Map(todo.filter(el => el.type === 'color' && known.get(el)).map(el => [el, lookOf(el)]));
        try { todo.forEach(el => { if (el.dataset.uiDone || el._uiSeen) return; el._uiSeen = true; if (!enhanceOne(el)) { if (io) io.observe(el); else el._uiSeen = false; } }); } finally { known = looks = null; }
        (root.matches?.('[data-help]') ? [root] : []).concat([...root.querySelectorAll('[data-help]')]).forEach(enhanceHelp);
        (root.matches?.('input[data-ui-date]') ? [root] : []).concat([...root.querySelectorAll('input[data-ui-date]')]).forEach(inp => { if (!inp.dataset.uiDone && !isOff(inp)) buildDate(inp, {calendar: inp.dataset.uiDate !== 'nocal'}); });
    }
    UI.scan = (root = document) => scan(root);
    /** la page affichée dans #workspace : sa .page, sinon son premier grand bloc ; jamais un bandeau posé au-dessus (« Les réglages ont été rangés autrement »…) */
    UI.pageTop = w => w?.querySelector(':scope > .page') || [...(w?.children || [])].find(c => /^(SECTION|ARTICLE|DIV)$/.test(c.tagName) && !c.matches('.lnv-annonce, .succ-fbanner')) || null;
    UI.enhance = el => enhanceOne(el);
    let queued = new Set(), timer = 0, since = 0;
    // une page qui bouge sans arrêt (horloge, widgets du tableau de bord) ne doit pas retarder les cases : au plus 300 ms d'attente
    new MutationObserver(list => {
        list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.classList?.contains('ui-pop')) queued.add(n); }));
        if (!queued.size) return;
        const now = Date.now(); if (!timer) since = now;
        clearTimeout(timer);
        timer = setTimeout(() => { timer = 0; const nodes = [...queued]; queued = new Set(); nodes.forEach(n => { if (n.isConnected) scan(n); }); }, now - since > 300 ? 0 : 30);
    }).observe(document.documentElement, {childList: true, subtree: true});
    /* ═════ 🕘 Historique unifié « ↶ » ═════
     * Chaque message « ↶ Annuler » de l'app s'inscrit dans l'historique de la séance (libellé, heure, fait / annulé) :
     *  - A().undoToast(…) est enveloppé ici (même API, même valeur rendue) : ses undo / redo sont gardés ;
     *  - les messages faits à l'intérieur d'app.js (undoDelete, deleteWithUndo, undoLocalChange…) sont repérés à leur arrivée
     *    (.toast.undo) : leur bouton « ↶ Annuler », puis le « ↷ Rétablir » qui suit, servent de poignées.
     * UI.openUndoHistory() ouvre la fenêtre « 🕘 Historique » (raccourci ⌘⌥Z / Ctrl+Alt+Z ; « 🕘 » dans chaque message ↶ ;
     * « historique » dans la recherche rapide ⌘K). Annuler une ligne annule d'abord les plus récentes, dans l'ordre ;
     * Rétablir une ligne rétablit d'abord les plus anciennes encore annulées juste avant elle.
     * UI.undoHistory() → copie de la liste (pour les essais) ; l'événement « lcnda:undo-history » part à chaque changement. */
    const HIST_MAX = 80;
    const hist = [];
    let histSeq = 0, histDlg = null, rearm = null, expectRedo = null;
    const histText = el => (el?.querySelector?.('.ui-toast-text')?.textContent || '').trim();
    const histLabel = t => String(t || '').replace(/^\s*[^\p{L}\p{N}\s«"'(]+\s*/u, '').trim() || String(t || '').trim();
    function histChanged() { if (histDlg?.open) paintHist(); try { document.dispatchEvent(new CustomEvent('lcnda:undo-history', {detail: {count: hist.length}})); } catch (_) {} }
    function histAdd(label, extra = {}) {
        const e = {id: ++histSeq, label: histLabel(label), at: new Date(), state: 'done', undo: null, redo: null, undoBtn: null, redoBtn: null, kind: 'fn', ...extra};
        hist.push(e); while (hist.length > HIST_MAX) hist.shift();
        histChanged(); return e;
    }
    const recent = (r, ms = 5000) => r && Date.now() - r.t < ms;
    function wrapUndoToast() {
        const app = window.LCNDA_APP; if (!app || typeof app.undoToast !== 'function' || app.undoToast._hist) return;
        const orig = app.undoToast;
        const wrapped = function (message, o = {}) {
            if (!o || typeof o.undo !== 'function') return orig.call(this, message, o);
            const e = histAdd(String(message ?? ''), {icon: o.icon || ''});
            e.undo = async () => { const r = await o.undo(); e.state = 'undone'; histChanged(); return r; };
            e.redo = typeof o.redo === 'function' ? async () => { rearm = {e, t: Date.now()}; const r = await o.redo(); e.state = 'done'; histChanged(); return r; } : null;
            const item = orig.call(this, message, {...o, undo: e.undo, redo: e.redo});
            if (item && item.dataset) { item.dataset.histId = String(e.id); decorateToast(item); }
            return item;
        };
        wrapped._hist = true; wrapped._orig = orig;
        app.undoToast = wrapped;
    }
    /* le petit « 🕘 » d'un message ↶ (icône en CSS : le texte du message ne change pas) */
    function decorateToast(item) {
        if (!item || item.querySelector('.ui-toast-hist')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-toast-hist';
        b.title = i18n('🕘 Historique des actions'); b.setAttribute('aria-label', i18n('🕘 Historique des actions'));
        b.addEventListener('click', ev => { ev.stopPropagation(); UI.openUndoHistory(); });
        (item.querySelector('.ui-toast-acts') || item).appendChild(b);
    }
    function watchToast(el) {
        if (!el?.classList?.contains('toast') || el.dataset.histSeen) return;
        el.dataset.histSeen = '1';
        const btn = el.querySelector('.ui-toast-btn'), text = histText(el);
        if (el.classList.contains('undo')) {
            decorateToast(el);
            if (el.dataset.histId) return; // déjà inscrit (A().undoToast)
            if (recent(rearm) && text.includes(rearm.e.label.slice(0, 40))) { // le même message revenu après « ↷ Rétablir »
                const e = rearm.e; rearm = null; el.dataset.histId = String(e.id);
                if (e.kind === 'dom') { e.undoBtn = btn; hookUndoBtn(e, btn); }
                e.state = 'done'; histChanged(); return;
            }
            if (!btn) return;
            const e = histAdd(text, {kind: 'dom'}); el.dataset.histId = String(e.id);
            e.undoBtn = btn; hookUndoBtn(e, btn);
            return;
        }
        // « ↶ Annulé : … » avec « ↷ Rétablir » : la poignée pour rétablir une ligne repérée
        if (btn && recent(expectRedo) && /↷/.test(btn.textContent || '')) {
            const e = expectRedo.e; expectRedo = null; e.redoBtn = btn;
            btn.addEventListener('click', () => { rearm = {e, t: Date.now()}; e.state = 'done'; e.redoBtn = null; histChanged(); }, {capture: true});
        }
    }
    function hookUndoBtn(e, btn) {
        if (!btn || btn._histHooked) return; btn._histHooked = true;
        btn.addEventListener('click', () => { if (btn.disabled) return; expectRedo = {e, t: Date.now()}; e.state = 'undone'; e.undoBtn = null; histChanged(); }, {capture: true});
    }
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList?.contains('toast')) watchToast(n); })))
        .observe(document.documentElement, {childList: true, subtree: true});
    const canUndo = e => e.state === 'done' && (e.kind === 'fn' ? !!e.undo : !!(e.undoBtn && !e.undoBtn.disabled));
    const canRedo = e => e.state === 'undone' && (e.kind === 'fn' ? !!e.redo : !!(e.redoBtn && !e.redoBtn.disabled));
    const closeToastOf = e => document.querySelectorAll(`.toast[data-hist-id="${e.id}"]`).forEach(t => t.close?.());
    async function undoOne(e) {
        if (!canUndo(e)) throw new Error(i18n('« {what} » ne peut plus être annulé d’ici.', {what: e.label}));
        e.busy = true; paintHist();
        try {
            closeToastOf(e);
            if (e.kind === 'fn') await e.undo();
            else { expectRedo = {e, t: Date.now()}; const b = e.undoBtn; e.state = 'undone'; e.undoBtn = null; b.click(); await new Promise(r => setTimeout(r, 350)); }
        } finally { e.busy = false; histChanged(); }
    }
    async function redoOne(e) {
        if (!canRedo(e)) throw new Error(i18n('« {what} » ne peut pas être rétabli d’ici.', {what: e.label}));
        e.busy = true; paintHist();
        try {
            if (e.kind === 'fn') { await e.redo(); setTimeout(() => closeToastOf(e), 0); }
            else { rearm = {e, t: Date.now()}; const b = e.redoBtn; e.redoBtn = null; e.state = 'done'; b.click(); await new Promise(r => setTimeout(r, 350)); }
        } finally { e.busy = false; histChanged(); }
    }
    /** ↶ jusqu'à cette ligne : les plus récentes encore faites d'abord, puis elle */
    async function undoUpTo(id) {
        const i = hist.findIndex(x => x.id === id); if (i < 0) return;
        const todo = hist.slice(i).filter(x => x.state === 'done').reverse();
        let n = 0;
        for (const e of todo) { try { await undoOne(e); n++; } catch (err) { toast(i18n('Impossible d’annuler : {err}', {err: err.message || err}), 'error'); break; } }
        if (n) toast(n > 1 ? i18n('↶ {n} actions annulées', {n}) : i18n('↶ Annulé : « {what} »', {what: hist[i].label}));
    }
    /** ↷ jusqu'à cette ligne : les annulées juste avant elle d'abord (de la plus ancienne à elle) */
    async function redoUpTo(id) {
        const i = hist.findIndex(x => x.id === id); if (i < 0) return;
        let k = i; while (k > 0 && hist[k - 1].state === 'undone') k--;
        const todo = hist.slice(k, i + 1).filter(x => x.state === 'undone');
        let n = 0;
        for (const e of todo) { try { await redoOne(e); n++; } catch (err) { toast(i18n('Impossible de rétablir : {err}', {err: err.message || err}), 'error'); break; } }
        if (n) toast(n > 1 ? i18n('↷ {n} actions rétablies', {n}) : i18n('↷ Rétabli : « {what} »', {what: hist[i].label}));
    }
    const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    function paintHist() {
        const box = histDlg?.querySelector('[data-hist-list]'); if (!box) return;
        if (!hist.length) { box.innerHTML = `<p class="muted ui-hist-empty">${esc(i18n('Rien à annuler pour l’instant : les actions qui proposent « ↶ Annuler » arrivent ici, la plus récente en haut.'))}</p>`; return; }
        box.innerHTML = `<ol class="ui-hist-list">${hist.slice().reverse().map(e => {
            const newer = hist.filter(x => x.id > e.id && x.state === 'done').length;
            const btn = e.busy ? `<span class="ui-hist-busy">${esc(i18n('…'))}</span>`
                : e.state === 'done' ? `<button type="button" class="button small secondary" data-hist-undo="${e.id}"${canUndo(e) ? '' : ' disabled'} title="${esc(newer ? i18n('Annule aussi les {n} actions plus récentes, dans l’ordre', {n: newer}) : i18n('Annuler cette action'))}">${esc(newer ? i18n('↶ Annuler jusqu’ici') : i18n('↶ Annuler'))}</button>`
                : `<button type="button" class="button small secondary" data-hist-redo="${e.id}"${canRedo(e) ? '' : ' disabled'}>${esc(i18n('↷ Rétablir'))}</button>`;
            return `<li class="ui-hist-row${e.state === 'undone' ? ' is-undone' : ''}" data-hist-row="${e.id}"><time class="ui-hist-time" datetime="${esc(e.at.toISOString())}">${esc(hhmm(e.at))}</time>`
                + `<span class="ui-hist-label">${esc(e.label)}</span><span class="ui-hist-state ui-badge is-${e.state === 'done' ? 'green' : 'grey'}">${esc(e.state === 'done' ? i18n('Fait') : i18n('Annulé'))}</span>${btn}</li>`;
        }).join('')}</ol>`;
    }
    UI.undoHistory = () => hist.map(e => ({id: e.id, label: e.label, at: e.at, state: e.state, canUndo: canUndo(e), canRedo: canRedo(e)}));
    UI.undoHistoryUndo = undoUpTo; UI.undoHistoryRedo = redoUpTo;
    /** ↶ d'un seul geste quand d'autres ont suivi : dans l'état d'aujourd'hui (now), remet ce que CE geste a changé (from = juste après lui, to = juste avant ; l'inverse pour ↷) et rien d'autre.
     *  Objets : clé par clé ; listes : chaque élément suivi par son id (ou sa clé, ou son contenu). Un texte encore changé depuis n'est jamais écrasé : une erreur le dit. */
    UI.undoOnly = function only(now, from, to) {
        const J = JSON.stringify, box = x => x !== null && typeof x === 'object', list = Array.isArray;
        if (J(from) === J(to)) return now;
        if (J(now) === J(from) || J(now) === J(to)) return to;
        // une case qui n'existait pas avant ce geste, et où il n'a mis qu'une chose (un élément masqué, un cadre) : seule celle-là repart (ou revient)
        const size = x => (list(x) ? x : Object.keys(x)).length, one = x => box(x) && box(now) && list(x) === list(now) && size(x) === 1 && !['id', 'key', 'type'].some(k => k in x); // (jamais un élément privé de son numéro)
        if (to === undefined && one(from)) { const rest = only(now, from, list(from) ? [] : {}); return size(rest) ? rest : undefined; }
        if (from === undefined && one(to)) return only(now, list(to) ? [] : {}, to);
        if (list(now) && list(from) && list(to)) {
            const ids = a => { const seen = {}; return a.map(x => { const k = String((box(x) ? x.id ?? x.key : null) ?? J(x)), n = seen[k] = (seen[k] || 0) + 1; return n > 1 ? `${k}#${n}` : k; }); };
            const N = ids(now), F = ids(from), T = ids(to), n = now.length;
            // des lignes sans numéro (un tableau), autant qu'avant, dont ce geste a changé le contenu : ligne par ligne
            if (n === from.length && n === to.length && ![now, from, to].some(a => a.some(x => box(x) && (x.id ?? x.key) !== undefined)) && [...F].sort().join('\n') !== [...T].sort().join('\n')
                && N.every((k, i) => k === F[i] || (!F.includes(k) && !T.includes(k)))) return now.map((x, i) => only(x, from[i], to[i]));
            let out = N.filter(k => !F.includes(k) || T.includes(k));
            T.forEach((k, i) => { if (F.includes(k) || out.includes(k)) return; let p = -1; for (let j = i - 1; j >= 0 && p < 0; j--) p = out.indexOf(T[j]); out.splice(p + 1, 0, k); });
            if (T.filter(k => F.includes(k)).join('\n') !== F.filter(k => T.includes(k)).join('\n')) { // ce geste avait changé l'ordre
                const old = out, rest = old.filter(k => !T.includes(k)); out = T.filter(k => old.includes(k));
                rest.forEach(k => { let p = -1; for (let j = old.indexOf(k) - 1; j >= 0 && p < 0; j--) p = out.indexOf(old[j]); out.splice(p + 1, 0, k); });
            }
            return out.map(k => { const n = N.indexOf(k), f = F.indexOf(k), x = T.indexOf(k); return n < 0 ? to[x] : f >= 0 && x >= 0 ? only(now[n], from[f], to[x]) : now[n]; });
        }
        if (box(now) && box(from) && box(to) && !list(now) && !list(from) && !list(to)) {
            const out = {...now};
            for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) { const v = only(now[k], from[k], to[k]); if (v === undefined) delete out[k]; else out[k] = v; }
            return out;
        }
        if (typeof now === 'string' && now.length > 40) throw new Error(i18n('d’autres changements ont suivi : annule d’abord les plus récents (🕘 Historique)'));
        return to;
    };
    /** la même chose pour une case gardée sur cet ordinateur (localStorage : texte, JSON ou non, null si elle n'existe pas) */
    UI.undoOnlyRaw = (now, from, to) => {
        if (from === to) return now;
        if (now === from || now === to) return to;
        const box = x => x !== null && typeof x === 'object', read = t => { try { return t === null || t === undefined ? null : JSON.parse(t); } catch (_) { return null; } };
        const n = read(now); let f = read(from), t = read(to); const none = Array.isArray(f ?? t) ? [] : {};
        if (from == null) f = none; if (to == null) t = none;
        return box(n) && box(f) && box(t) ? JSON.stringify(UI.undoOnly(n, f, t)) : to;
    };
    UI.openUndoHistory = () => {
        if (histDlg?.open) { paintHist(); return histDlg; }
        histDlg?.remove();
        const dlg = histDlg = document.createElement('dialog'); dlg.className = 'modal ui-hist'; dlg.dataset.undoHistory = '';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(i18n('Cette séance'))}</span><h2>🕘 ${esc(i18n('Historique des actions'))}</h2></div><button type="button" class="icon-button" data-hist-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <p class="muted ui-hist-help">${esc(i18n('Les dernières actions qui peuvent s’annuler, dans toute l’app. Annuler une ligne annule d’abord celles qui sont venues après.'))} <kbd>${/Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘⌥Z' : 'Ctrl+Alt+Z'}</kbd></p>
            <div class="ui-hist-body" data-hist-list></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-hist-x>${esc(i18n('Fermer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('click', async ev => {
            if (ev.target === dlg || ev.target.closest('[data-hist-x]')) { dlg.close(); return; }
            const u = ev.target.closest('[data-hist-undo]'), r = ev.target.closest('[data-hist-redo]');
            if (u && !u.disabled) { ev.preventDefault(); await undoUpTo(Number(u.dataset.histUndo)); }
            else if (r && !r.disabled) { ev.preventDefault(); await redoUpTo(Number(r.dataset.histRedo)); }
        });
        dlg.addEventListener('close', () => { dlg.remove(); if (histDlg === dlg) histDlg = null; });
        paintHist();
        try { dlg.showModal(); } catch (_) { dlg.setAttribute('open', ''); }
        return dlg;
    };
    document.addEventListener('keydown', ev => {
        if (!(ev.metaKey || ev.ctrlKey) || !ev.altKey || ev.shiftKey || ev.code !== 'KeyZ') return;
        ev.preventDefault(); if (histDlg?.open) histDlg.close(); else UI.openUndoHistory();
    }, true);
    (() => { // ⌘K : « historique », « annuler »
        const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
        const provider = q => (/^(histo|annul|defai|undo)/.test(fold(q).trim()) ? [{label: i18n('🕘 Historique des actions'), hint: i18n('Les dernières actions à annuler ou rétablir'), go: () => UI.openUndoHistory()}] : []);
        ext.quickSearchProviders = ext.quickSearchProviders || [];
        ext.quickSearchProviders.push(provider);
    })();
    /* 🗂 « Un cadre par personne » (Réglages → 🔎 Recherche ; clé générale genealogie-cadres, oui au départ ; même objet que heritage-research-gaps.js).
     * UI.framesOn() : le réglage ; UI.framesPref(clé) : la case « Ranger par personne » d'un écran (non au départ : Journal, Notes, Enquêtes) ;
     * UI.groupByPerson(liste, it => id) : les groupes dans l'ordre de leur première ligne (O(n)) ; UI.personCardHtml / UI.personTbodyHtml : le cadre. */
    window.LCNDA_CADRES = window.LCNDA_CADRES || {on: () => { try { return localStorage.getItem('genealogie-cadres') !== '0'; } catch (_) { return true; } },
        set: on => { try { localStorage.setItem('genealogie-cadres', on ? '1' : '0'); } catch (_) {} window.dispatchEvent(new CustomEvent('lcnda:cadres-changed', {detail: {on: !!on}})); }};
    UI.framesOn = () => window.LCNDA_CADRES.on();
    UI.framesPref = key => { try { return localStorage.getItem('genealogie-cadres:' + key) === '1'; } catch (_) { return false; } };
    UI.setFramesPref = (key, on) => { try { localStorage.setItem('genealogie-cadres:' + key, on ? '1' : '0'); } catch (_) {} };
    UI.groupByPerson = (list, keyOf) => {
        const m = new Map(), none = [];
        for (const it of list || []) { const k = keyOf(it); if (k == null || k === '' || k === 0 || k === '0') { none.push(it); continue; } let g = m.get(String(k)); if (!g) m.set(String(k), g = {key: String(k), items: []}); g.items.push(it); }
        const out = [...m.values()]; if (none.length) out.push({key: '', items: none}); return out;
    };
    const cardHead = ({id, name = '', sub = '', life = '', count = '', extra = '', actions = ''}) => `<div class="ui-person-card-who">${id ? `<button type="button" class="table-link ui-person-card-name" data-h-person="${Number(id)}" title="${esc(i18n('Ouvrir la fiche de {name}', {name}))}">${esc(name)}</button>` : `<strong class="ui-person-card-name">${esc(name || i18n('Sans personne'))}</strong>`}${sub ? ` <small class="muted ui-person-card-sub">${esc(sub)}</small>` : ''}${life ? ` <small class="muted ui-person-card-life">${esc(life)}</small>` : ''}${extra}</div>${count || actions ? `<span class="ui-person-card-side">${actions}${count ? `<span class="ui-person-card-count">${esc(count)}</span>` : ''}</span>` : ''}`;
    UI.personCardHtml = (o = {}) => `<section class="ui-person-card${o.cls ? ' ' + o.cls : ''}" data-person-card="${esc(o.id || '')}"${o.attrs ? ' ' + o.attrs : ''}><header class="ui-person-card-head">${cardHead(o)}</header><div class="ui-person-card-body">${o.body || ''}</div></section>`;
    UI.personCardsHtml = html => `<div class="ui-person-cards">${html}</div>`;
    /** la case « Ranger par personne » d'un écran où l'ordre des dates compte (non au départ) ; rien si le réglage général est éteint */
    UI.framesOption = (key, onChange) => {
        const l = h('label', 'checkbox-line ui-frames-opt'); if (!UI.framesOn()) { l.hidden = true; return l; }
        l.innerHTML = `<input type="checkbox" data-frames-opt="${esc(key)}"${UI.framesPref(key) ? ' checked' : ''}> <span>🗂 ${esc(i18n('Ranger par personne'))}</span>`;
        l.firstElementChild.addEventListener('change', e => { UI.setFramesPref(key, e.target.checked); onChange?.(e.target.checked); });
        return l;
    };
    UI.personTbodyHtml = (o = {}) => `<tbody class="ui-person-tb" data-person-card="${esc(o.id || '')}"><tr class="ui-person-tb-head"><th colspan="${Number(o.cols) || 1}" scope="rowgroup"><div class="ui-person-card-head">${cardHead(o)}</div></th></tr>${o.rows || ''}</tbody>`;
    wrapUndoToast();
    document.addEventListener('DOMContentLoaded', wrapUndoToast);
    addEventListener('load', wrapUndoToast);
    const attach = () => { const app = window.LCNDA_APP; if (app && app.ui !== UI) app.ui = UI; if (app && !app.viewToggle) app.viewToggle = UI.viewToggle; if (app && !app.listBar) app.listBar = UI.listBar; };
    attach();
    document.addEventListener('DOMContentLoaded', () => { attach(); scan(document); });
    addEventListener('load', attach);
    if (document.readyState !== 'loading') scan(document);
})();

/* ♿ Lecteurs d’écran et clavier (le reste : app-lecteurs-ecran.js) */
(() => {
    'use strict';
    /* ═════ Menu ⋯ au clavier : touche menu ou Maj + F10 ═════
       Les navigateurs envoient d'habitude eux-mêmes « contextmenu » pour ces touches (à l'appui sous macOS/Linux, au relâché sous
       Windows) ; quand rien n'est venu (Mac sans touche menu, certains navigateurs), on l'envoie sur l'élément qui a le focus, au
       même endroit qu'un clic droit sur lui : les menus des lignes (Personnes, Données…) s'ouvrent alors au clavier aussi. */
    let menuKeyAt = 0, nativeMenuAt = 0;
    const isMenuKey = e => e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey);
    document.addEventListener('contextmenu', e => { if (e.isTrusted) nativeMenuAt = performance.now(); }, true);
    document.addEventListener('keydown', e => { if (isMenuKey(e)) menuKeyAt = performance.now(); }, true);
    document.addEventListener('keyup', e => {
        if (!isMenuKey(e) && !(e.key === 'Shift' && menuKeyAt && performance.now() - menuKeyAt < 600)) return;
        if (!menuKeyAt) return;
        const at = menuKeyAt; menuKeyAt = 0;
        setTimeout(() => {
            if (nativeMenuAt >= at) return; // le navigateur l'a déjà envoyé
            const el = document.activeElement; if (!el || el === document.body || el === document.documentElement) return;
            if (el.matches('input, textarea, select, [contenteditable="true"]')) return; // le menu du navigateur (copier, coller…)
            const b = el.getBoundingClientRect();
            el.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: b.left + Math.min(20, b.width / 2), clientY: b.top + Math.min(12, b.height / 2), button: 2}));
        }, 60);
    }, true);
})();
