/* LCNDA — ⚙ Menus d'actions à la carte : tout menu de l'app (« ⋯ », clic droit : UI.menuAt / UI.contextMenu) se range comme on veut.
 * Mode d'emploi : docs/REGLES-INTERFACE.md (« Menus d'actions ») et docs/UI.md (K14). Essais : tests/test-menus-reorganiser.js.
 * - Chaque menu a un id stable : l'option {id} donnée par l'appelant (« tresors:carte », « listes:ligne »…) ; sinon tiré de l'appelant
 *   (fichier + nom de la fonction, lus dans la pile d'appel), à défaut de son titre (sans ce qui est entre « » ni les nombres), à défaut
 *   de ses deux premières lignes. {reorder: false} : un menu qui n'est pas une liste d'actions (choix d'un émoji…) n'est pas rangé.
 * - Chaque ligne a une clé stable : item.key donnée par l'appelant ; sinon son nom AVANT traduction (le français, retrouvé dans le
 *   dictionnaire de la langue), sans l'icône, sans ce qui est entre « » ni les nombres. Deux lignes du même nom : « -2 », « -3 ».
 * - Au bout du menu, après un trait : « ⚙ Réorganiser ce menu… » (jamais caché ; pas en consultation ni en lecture seule ; pas dans un
 *   menu qui a déjà « ⚙ Réorganiser cette barre… », ni dans un menu d'une seule ligne). Il ouvre la fenêtre : chaque ligne « Affiché » /
 *   « Masqué », ⠿ glisser ou ↑ / ↓ pour l'ordre, « ↺ Revenir au réglage d’origine » ; chaque changement : « ↶ Annuler » (UI.autoSaveDialog).
 * - Les traits : ceux du menu d'origine (les groupes) ; une ligne déplacée dans un autre groupe y reçoit un trait avant et après.
 *   Une ligne rouge (Supprimer, Cacher : danger) peut changer de place et reste rouge (dans le menu et dans la fenêtre).
 * - Gardé dans « genealogie-menus » = {idDuMenu: {order: [clés], hidden: [clés]}} : suit la base (app.js, lib/settings.php)
 *   et « 💾 Réglages enregistrés : toute l’app » (heritage-studio.js : toute clé « genealogie-… »). Une ligne que le menu ajoute plus tard
 *   (jamais rangée) vient à sa place d'origine (après sa voisine d'origine) ; une clé inconnue est ignorée.
 * - La même fenêtre sert aussi à ranger des onglets (UI.menus.open(id, lignes, titre, {more: true, prefs, save, key…})) : un 3e choix
 *   « Dans ⋯ » (more), et les choix gardés ailleurs (ex. « genealogie-enquete-photo-onglets », heritage-enquete-photo-onglets.js).
 */
(() => {
    'use strict';
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const EXT = () => window.LCNDA_EXT || {};
    const I = () => window.LCNDA_I18N;
    const T = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const EMOJI_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[＋✓✎⤓⤒↺↶↷⧉⋯▾☆★⚙↗←→↑↓×✕⇄⌫⊞⊟⇈⇊⟳—])(?:[\uFE0F\u200D\u20E3]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
    const KEY = 'genealogie-menus';
    const CFG_KEY = '__menu-cfg';
    const STATES = [['shown', 'Affiché'], ['hidden', 'Masqué']];
    const STATES_MORE = [['shown', 'Affiché'], ['more', 'Dans ⋯'], ['hidden', 'Masqué']]; // (onglets : « Dans ⋯ » s'ouvre depuis le menu ⋯ au bout des onglets)
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;

    /* ── les choix gardés ── */
    const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const ids = a => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && x && x.length <= 80))].slice(0, 200) : []);
    function prefsOf(id) { const p = all()[id] || {}; return {order: ids(p.order), hidden: ids(p.hidden)}; }
    function savePrefs(id, p) {
        const o = all();
        if (!p || (!ids(p.order).length && !ids(p.hidden).length)) delete o[id]; else o[id] = {order: ids(p.order), hidden: ids(p.hidden)};
        try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (_) {}
    }

    /* ── les clés ── */
    const slug = s => fold(s).replace(/«[^»]*»|“[^”]*”|"[^"]*"/g, ' ').replace(/[0-9]+/g, ' ').replace(/[^a-z]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    let rev = null, revLang = '';
    /** le texte français d'un nom traduit (le dictionnaire de la langue, lu à l'envers) ; en français : tel quel */
    function source(label) {
        const i = I(), lang = i?.getLang?.() || 'fr'; if (!i || lang === 'fr' || typeof i._dict !== 'function') return label;
        if (!rev || revLang !== lang) { rev = new Map(); revLang = lang; try { Object.entries(i._dict() || {}).forEach(([k, v]) => { if (typeof v === 'string' && !rev.has(v)) rev.set(v, k.replace(/^[^|]{1,30}\|/, '')); }); } catch (_) {} }
        return rev.get(label) || rev.get(String(label).replace(EMOJI_RE, '')) || label;
    }
    const itemKey = it => (typeof it.key === 'string' && it.key ? it.key.slice(0, 60) : 'l:' + (slug(String(source(String(it.label || ''))).replace(EMOJI_RE, '')) || slug(it.icon || '') || 'ligne'));
    const FRAMEWORK = /\/(app-ui|app-menus|app-actions|heritage-cadres-pages)\.js/;
    /** l'appelant (fichier:fonction) : la première ligne de la pile qui n'est pas celle du menu lui-même */
    function caller() {
        const lim = Error.stackTraceLimit; let stack = '';
        try { Error.stackTraceLimit = 40; stack = String(new Error().stack || ''); } catch (_) {} finally { Error.stackTraceLimit = lim; }
        const lines = stack.split('\n').slice(1);
        for (const ln of lines) {
            const m = ln.match(/at (?:async )?(?:(.+?) \()?(?:[^()\s]*\/)?([\w.-]+)\.js(?:\?[^:)]*)?:\d+:\d+\)?\s*$/); if (!m) continue;
            if (FRAMEWORK.test(ln.replace(/\?[^:)]*/, ''))) continue;
            const fn = String(m[1] || '').replace(/^(?:new |Object\.|HTML\w*Element\.|HTMLDocument\.|Window\.|Document\.|EventTarget\.|Array\.|Promise\.)/, '').replace(/^.*\./, '');
            return {file: m[2], fn: /^(<anonymous>|anonymous|Array|forEach|map|run|apply|call|)$/.test(fn) || /[^\w$]/.test(fn) ? '' : fn};
        }
        return null;
    }
    /** l'id d'un menu : {id} donné, sinon l'appelant, son titre (sans « … » ni nombres), ou ses deux premières lignes */
    function menuId(o, entries) {
        if (o.id) return String(o.id).slice(0, 80);
        const c = caller(), file = c?.file || 'app';
        if (c?.fn) return `f:${file}:${c.fn}`.slice(0, 80);
        const t = slug(String(o.title || '').replace(EMOJI_RE, ''));
        if (t.length >= 3 && !/«|“/.test(String(o.title || ''))) return `t:${file}:${t}`.slice(0, 80);
        return `k:${file}:${entries.slice(0, 2).map(e => e.key.replace(/^l:/, '')).join('+')}`.slice(0, 80);
    }

    /* ── le menu rangé ── */
    const isSep = it => it === '-' || it === null;
    const isBarCfg = it => it && (it.el?.matches?.('[data-bar-cfg]') || it.key === 'head-buttons' || /Réorganiser cette barre|Rearrange this bar/.test(String(it.label || '')));
    /** l'ordre : celui que l'on a réglé ; une ligne jamais rangée vient après sa voisine d'origine (ou en tête) */
    function ordered(entries, order) {
        const byKey = new Map(entries.map(e => [e.key, e]));
        const out = order.filter(k => byKey.has(k)).map(k => byKey.get(k));
        entries.forEach((e, i) => { if (out.includes(e)) return; const prev = entries.slice(0, i).reverse().find(x => out.includes(x)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, e); });
        return out;
    }
    /** UI.menus.apply(rows, opts) : appelé par UI.menuAt avec les lignes dans leur ordre d'origine (traits compris) → les lignes à montrer */
    function apply(rows, o = {}) {
        if (o.reorder === false || !Array.isArray(rows)) return rows;
        if (rows.some(isBarCfg)) return rows; // (le ⋯ d'une barre : « ⚙ Réorganiser cette barre… » y est déjà)
        let g = 0; const entries = [], used = new Set();
        rows.forEach(it => { if (isSep(it)) { g++; return; } if (!it || typeof it !== 'object') return;
            const k0 = itemKey(it); let k = k0, n = 2; while (used.has(k)) k = `${k0}-${n++}`; used.add(k);
            entries.push({it, key: k, g, label: String(it.label || ''), icon: String(it.icon || ''), danger: !!it.danger}); });
        if (entries.length < 2) return rows;
        const id = menuId(o, entries), p = prefsOf(id), hid = new Set(p.hidden);
        const list = ordered(entries, p.order).filter(e => !hid.has(e.key));
        const out = []; let prev = null;
        list.forEach(e => { if (prev && prev.g !== e.g) out.push('-'); out.push({...e.it, _menuKey: e.key}); prev = e; });
        if (!readOnly()) {
            const snap = entries.map(({key, g: gg, label, icon, danger}) => ({key, g: gg, label, icon, danger}));
            if (out.length) out.push('-');
            out.push({icon: '⚙', label: T('Réorganiser ce menu…'), help: '', cfg: true, _menuKey: CFG_KEY, run: () => open(id, snap, o.title || '')});
        }
        out._menuId = id;
        return out;
    }

    /* ── ⚙ Réorganiser ce menu… ── */
    function rowHtml(e, i, st, gstart, states = STATES) {
        const seg = `<div class="segmented lc-hh-seg menu-cfg-seg" role="radiogroup" aria-label="${esc(T('Montrer « {nm} » dans le menu', {nm: e.label}))}">${states.map(([v, l]) => `<button type="button" role="radio" data-mc-st="${v}" class="${st === v ? 'is-active' : ''}" aria-checked="${st === v}" tabindex="${st === v ? 0 : -1}">${esc(T(l))}</button>`).join('')}</div>`;
        return `<div class="order-row has-visibility lc-hh-row menu-cfg-row is-${st}${e.danger ? ' is-danger' : ''}${gstart ? ' is-gstart' : ''}" data-menu-key="${esc(e.key)}" data-g="${e.g}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(e.icon || '•')}</span><b>${esc(e.label)}</b>${seg}<span class="page-actions"><button type="button" class="icon-button small" data-mc-move="-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter « {nm} » dans le menu', {nm: e.label}))}">↑</button><button type="button" class="icon-button small" data-mc-move="1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre « {nm} » dans le menu', {nm: e.label}))}">↓</button></span></div>`;
    }
    const regroup = list => { let prev = null; [...list.querySelectorAll('.menu-cfg-row')].forEach((r, i) => { const n = r.querySelector('.order-number'); if (n) n.textContent = String(i + 1).padStart(2, '0'); r.classList.toggle('is-gstart', !!prev && prev.dataset.g !== r.dataset.g); prev = r; }); };
    function bindList(list) {
        list.addEventListener('click', ev => {
            const b = ev.target.closest('[data-mc-st]');
            if (b) { const row = b.closest('.order-row'); b.closest('.menu-cfg-seg').querySelectorAll('[data-mc-st]').forEach(x => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; row.classList.toggle('is-' + x.dataset.mcSt, on); }); list.dispatchEvent(new Event('change', {bubbles: true})); return; }
            const mv = ev.target.closest('[data-mc-move]'); if (!mv) return; const row = mv.closest('.order-row');
            if (mv.dataset.mcMove === '-1' && row.previousElementSibling) row.after(row.previousElementSibling); else if (mv.dataset.mcMove === '1' && row.nextElementSibling) row.before(row.nextElementSibling); else return;
            regroup(list); mv.focus(); list.dispatchEvent(new Event('change', {bubbles: true}));
        });
        list.addEventListener('keydown', ev => { // Alt + ↑ / ↓ sur une ligne : la déplacer
            if (!ev.altKey || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return; const row = ev.target.closest?.('.order-row'); if (!row) return;
            ev.preventDefault(); row.querySelector(`[data-mc-move="${ev.key === 'ArrowUp' ? -1 : 1}"]`)?.click();
        });
        A().setupDragOrder?.(list);
        list.addEventListener('dragend', () => setTimeout(() => { regroup(list); list.dispatchEvent(new Event('change', {bubbles: true})); }, 0));
    }
    /** UI.menus.open(id, lignes, titre, o) : la fenêtre « Réorganiser ce menu » ; tout s'applique tout de suite, « ↶ Annuler » pour chaque changement.
     *  o (pour ranger autre chose qu'un menu, ex. des onglets) : {more: true (3e choix « Dans ⋯ »), prefs: () => {order, hidden, more}, save: p => …,
     *  key: la clé localStorage gardée (pour ↶), eyebrow, head, intro, note, reset (nom du bouton ↺), onChange: () => … (après chaque changement et ↶)} */
    function open(id, entries, title = '', o = {}) {
        if (readOnly() || !id || !Array.isArray(entries)) return null;
        const getP = () => { const p = o.prefs ? o.prefs() : prefsOf(id); return {order: ids(p?.order), hidden: ids(p?.hidden), more: ids(p?.more)}; };
        const setP = p => (o.save ? o.save(p) : savePrefs(id, p));
        const states = o.more ? STATES_MORE : STATES, empty = p => !p.order.length && !p.hidden.length && !p.more.length;
        const body = `<div class="lc-hh-dlg order-editor menu-cfg${o.more ? ' menu-cfg-more' : ''}"><p class="muted">${esc(o.intro || T('Pour chaque ligne : « Affiché » ou « Masqué ». Glisse ⠿, ou ↑ / ↓, pour l’ordre. « ⚙ Réorganiser ce menu… » reste toujours en dernier.'))}</p>
            <div class="lc-hh-dlg-foot"><button type="button" class="button small secondary" data-ui-reset data-menu-reset title="${esc(T('L’ordre et les lignes du menu tels qu’au départ'))}">↺ ${esc(o.reset || T('Revenir au réglage d’origine'))}</button></div>
            <div class="order-list block-order-list lc-hh-order menu-cfg-list" data-menu-list></div>
            <p class="muted menu-cfg-note">${esc(o.note ?? T('Une ligne en rouge (Supprimer, Cacher…) reste en rouge où qu’elle soit. Un trait sépare les groupes du menu.'))}</p></div>`;
        const opener = EXT().openDialog, head = o.head || (title ? T('Réorganiser ce menu') + ' — ' + title : T('Réorganiser ce menu')), eyebrow = o.eyebrow || T('MENU D’ACTIONS');
        let dlg;
        if (opener) dlg = opener({eyebrow, title: head, wide: true, submitLabel: 'Fermer', onSubmit: () => true, body});
        else { dlg = document.createElement('dialog'); dlg.className = 'modal h-modal'; dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(head)}</h2></div><button class="icon-button" type="submit" aria-label="${esc(T('Fermer'))}">×</button></div>${body}</form>`; document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal(); }
        dlg.classList.add('lc-hh-modal', 'menu-cfg-dlg'); dlg.dataset.menuFor = id;
        const list = dlg.querySelector('[data-menu-list]');
        const draw = () => { const p = getP(), hid = new Set(p.hidden), more = new Set(p.more); let prev = null;
            list.innerHTML = ordered(entries, p.order).map((e, i) => { const h = rowHtml(e, i, hid.has(e.key) ? 'hidden' : more.has(e.key) && o.more ? 'more' : 'shown', !!prev && prev.g !== e.g, states); prev = e; return h; }).join('');
            dlg.querySelector('[data-menu-reset]').disabled = empty(p); UI.scan?.(list); };
        draw(); bindList(list);
        ['input', 'change'].forEach(ev => dlg.addEventListener(ev, () => { dlg.dataset.dirty = ''; })); // tout s'applique tout de suite : rien à perdre en fermant
        const read = () => { const rows = [...list.querySelectorAll('.menu-cfg-row')], prev = getP(), keys = rows.map(r => r.dataset.menuKey), here = new Set(entries.map(e => e.key));
            const natural = entries.map(e => e.key), same = keys.length === natural.length && keys.every((k, i) => k === natural[i]);
            const others = prev.order.filter(k => !here.has(k)); // (une ligne absente aujourd'hui garde sa place)
            return {order: same && !others.length ? [] : [...keys, ...others], hidden: [...rows.filter(r => r.classList.contains('is-hidden')).map(r => r.dataset.menuKey), ...prev.hidden.filter(k => !here.has(k))],
                ...(o.more ? {more: [...rows.filter(r => r.classList.contains('is-more')).map(r => r.dataset.menuKey), ...prev.more.filter(k => !here.has(k))]} : {})}; };
        const saveNow = () => { setP(read()); dlg.querySelector('[data-menu-reset]').disabled = empty(getP()); };
        const changed = () => { UI.settingsRebase?.(); o.onChange?.(); };
        if (UI.autoSaveDialog) UI.autoSaveDialog(dlg, {keys: [o.key || KEY], label: o.label || T('Menu d’actions'), onChange: changed, save: saveNow, reload: draw, reset: () => setP(null)});
        else { list.addEventListener('change', () => { saveNow(); changed(); }); dlg.querySelector('[data-menu-reset]').addEventListener('click', () => { setP(null); draw(); changed(); }); }
        return dlg;
    }

    UI.menus = {KEY, CFG_KEY, prefsOf, savePrefs, apply, open, itemKey, menuId, readOnly, ordered};
})();
