/**
 * ✨ Trésors — l'accueil à sa façon (T2) : 📌 épingler, 📑 en onglet du menu, tri et affichage, 🏷 mes étiquettes, 🎁 le trésor du jour.
 *  - 📌 Épingler : les trésors épinglés en haut de l'accueil (grandes tuiles), depuis le ⋯ / clic droit d'une carte ou le ⋯ de la page.
 *  - 📑 En onglet : un raccourci dans le menu du haut (un « onglet à soi » de sorte raccourci, genealogie-custom-tabs,
 *    cible « tresor:<clé> » ouverte par openCustomScreen d'app.js) ; le retirer de la même façon, ↶ Annuler.
 *  - Trier : par dossier (comme avant), de A à Z, les plus ouverts, ouverts récemment, les nouveaux d'abord ;
 *    Affichage : grandes cartes (comme avant), petites cartes, liste compacte, icônes seules ; descriptions oui / non.
 *  - Le badge automatique « NOUVEAU » est retiré (« ça sert à rien ») : restent le tri « Les nouveaux d'abord » et « Tout marquer comme vu »
 *    (seen). À la place, 🏷 « Mes étiquettes » (heritage-tresors-etiquettes.js) : un mot ou une phrase posé à la main sur les cartes.
 *    Un ancien réglage badge:'off' est simplement oublié.
 *  - 🎁 Le trésor du jour : au hasard (le même toute la journée), parmi les favoris, les épinglés, dans un dossier, toujours le même, ou aucun.
 *  - Rien n'est changé dans la page d'accueil elle-même (heritage-tresors.js) : elle est complétée juste après avoir été dessinée.
 *  - Réglages : localStorage « genealogie-tresors-accueil » = {sort, view, desc, daily: {mode, folder, key}, pins, seen, uses,
 *    labels: {defs: [{id, text, color, size, pos, font, fg, caps, trait, bw, rad, sh}], on: {clé du trésor: id de l'étiquette}}}.
 *  - En consultation : épinglés et trésor du jour se voient, rien pour les changer.
 * Essai : tests/test-tresors-t2.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-tresors-accueil';
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const fOf = k => (ext.tresorFeatures || []).find(f => f.key === k);
    const okKey = k => typeof k === 'string' && /^[\w-]{1,60}$/.test(k);
    const SORTS = [['', 'Par dossier'], ['az', 'De A à Z'], ['used', 'Les plus ouverts'], ['recent', 'Ouverts récemment'], ['new', 'Les nouveaux d’abord']];
    const VIEWS = [['', 'Grandes cartes'], ['small', 'Petites cartes'], ['list', 'Liste compacte'], ['icons', 'Icônes seules']];
    const DAILY = [['random', '🎲 Au hasard parmi tous'], ['favs', '⭐ Parmi mes favoris'], ['pins', '📌 Parmi mes épinglés'], ['folder', '📂 Dans un dossier…'], ['fixed', '📍 Toujours le même…'], ['off', '🚫 Pas de trésor du jour']];

    /* ═════════ Les réglages ═════════ */
    function clean(o) {
        const p = isObj(o) ? o : {}, out = {};
        if (SORTS.some(s => s[0] && s[0] === p.sort)) out.sort = p.sort;
        if (VIEWS.some(s => s[0] && s[0] === p.view)) out.view = p.view;
        if (p.desc === 'off') out.desc = 'off';
        const lb = cleanLabels(p.labels); if (lb) out.labels = lb; // (badge:'off' d'avant : oublié, le badge n'existe plus)
        if (isObj(p.daily)) { const d = {}; if (DAILY.some(x => x[0] === p.daily.mode)) d.mode = p.daily.mode; if (typeof p.daily.folder === 'string') d.folder = p.daily.folder.slice(0, 80); if (okKey(p.daily.key)) d.key = p.daily.key; if (Object.keys(d).length) out.daily = d; }
        if (Array.isArray(p.pins)) out.pins = [...new Set(p.pins.filter(okKey))].slice(0, 40);
        if (Array.isArray(p.seen)) out.seen = [...new Set(p.seen.filter(okKey))].slice(0, 5000);
        if (isObj(p.uses)) { out.uses = {}; Object.entries(p.uses).slice(0, 2000).forEach(([k, v]) => { if (okKey(k) && Array.isArray(v)) out.uses[k] = [Math.max(0, Math.round(Number(v[0]) || 0)), Math.max(0, Math.round(Number(v[1]) || 0))]; }); }
        return out;
    }
    /* 🏷 mes étiquettes (dessinées et réglées par heritage-tresors-etiquettes.js) : validées ici pour que rien ne se perde en route */
    const L_SIZES = ['s', 'm', 'l'], L_POS = ['tl', 'tr', 'bl', 'br', 'band', 'diag'], L_FONTS = ['', 'serif', 'mono', 'hand', 'poster'], L_FG = ['auto', 'white', 'black'],
        L_TRAITS = ['solid', 'dashed', 'dotted', 'double', 'none'], L_BW = [1, 2, 3], L_RAD = [0, 6, 20], L_SH = ['none', 'blue'];
    const pick = (v, l, d) => (l.includes(v) ? v : d);
    function cleanLabel(d) {
        if (!isObj(d) || typeof d.id !== 'string' || !/^l[a-z0-9]{2,20}$/.test(d.id)) return null;
        const text = String(d.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); if (!text) return null;
        return {id: d.id, text, color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color.toLowerCase() : '#c2255c', size: pick(d.size, L_SIZES, 'm'), pos: pick(d.pos, L_POS, 'tl'), font: pick(d.font, L_FONTS, ''),
            fg: pick(d.fg, L_FG, 'auto'), caps: d.caps === true, trait: L_TRAITS.includes(d.trait) || /^(?:perso:)?[a-z0-9]{1,24}$/.test(String(d.trait || '')) ? d.trait : 'solid',
            bw: pick(Number(d.bw), L_BW, 2), rad: pick(Number(d.rad), L_RAD, 0), sh: pick(d.sh, L_SH, 'blue')};
    }
    function cleanLabels(v) {
        if (!isObj(v)) return null;
        const seen = new Set(), defs = (Array.isArray(v.defs) ? v.defs : []).map(cleanLabel).filter(d => d && !seen.has(d.id) && seen.add(d.id)).slice(0, 60);
        if (!defs.length) return null;
        const on = {}; if (isObj(v.on)) Object.entries(v.on).slice(0, 5000).forEach(([k, id]) => { if (okKey(k) && seen.has(id)) on[k] = id; });
        return {defs, on};
    }
    const prefs = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { return {}; } };
    const save = p => { try { const c = clean(p); if (Object.keys(c).length) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch (_) {} };
    const patch = fn => { const p = prefs(); fn(p); save(p); };
    const redraw = () => ext.tresors?.refreshMine?.();
    const favs = () => { try { const v = JSON.parse(localStorage.getItem('genealogie-tresors-favs') || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const recents = () => { try { const v = JSON.parse(localStorage.getItem('genealogie-tresors-recent') || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    /** la première visite : tout ce qui existe déjà est « vu » (sinon tous les trésors seraient nouveaux) */
    function ensureSeen() { const p = prefs(); if (p.seen || !(ext.tresorFeatures || []).length) return p; p.seen = ext.tresorFeatures.map(f => f.key).filter(okKey); save(p); return p; }
    const isNew = (p, k) => !!p.seen && !p.seen.includes(k);
    const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h; };
    const dayStr = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

    /* ═════════ 📌 Épingler, 📑 en onglet ═════════ */
    const isPinned = k => (prefs().pins || []).includes(k);
    function togglePin(k) {
        if (ro() || !okKey(k)) return;
        const before = localStorage.getItem(KEY), on = isPinned(k), f = fOf(k), name = f ? i18n(f.title) : k;
        patch(p => { p.pins = on ? (p.pins || []).filter(x => x !== k) : [...(p.pins || []), k]; });
        redraw(); paintPageButtons(k);
        A().undoToast?.(on ? i18n('« {title} » n’est plus épinglé.', {title: name}) : i18n('📌 « {title} » épinglé en haut des trésors.', {title: name}), {undo: () => { try { if (before == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} redraw(); paintPageButtons(k); }});
    }
    const tabId = k => ('ct_tr' + hash(k).toString(36) + k.length.toString(36)).slice(0, 27);
    const hasTab = k => !!(A().customTabs?.() || []).find(t => t.id === tabId(k) && !t.hidden);
    function toggleTab(k) {
        const app = A(), f = fOf(k); if (ro() || !f || !app.customTabs || !app.saveCustomTabs) return;
        const TK = 'genealogie-custom-tabs', before = localStorage.getItem(TK), id = tabId(k), on = hasTab(k), name = `${f.icon} ${i18n(f.title)}`;
        let list = app.customTabs().map(t => ({...t}));
        if (on) list = list.filter(t => t.id !== id);
        else { list = list.filter(t => t.id !== id); list.push({id, icon: f.icon || '✨', name: i18n(f.title).slice(0, 40), kind: 'screen', target: `tresor:${k}`, intro: i18n('Un trésor en onglet (✨ Trésors → 📑 Mettre en onglet).'), hidden: false}); }
        app.saveCustomTabs(list); paintPageButtons(k);
        app.undoToast?.(on ? i18n('Onglet « {name} » retiré du menu.', {name}) : i18n('📑 « {name} » est un onglet du menu.', {name}), {undo: () => { try { if (before == null) localStorage.removeItem(TK); else localStorage.setItem(TK, before); } catch (_) {} app.applyMenuOrder?.(); paintPageButtons(k); }});
    }
    const pinLabel = k => (isPinned(k) ? i18n('📌 Ne plus épingler') : i18n('📌 Épingler en haut des trésors'));
    const tabLabel = k => (hasTab(k) ? i18n('📑 Retirer l’onglet du menu') : i18n('📑 Mettre en onglet du menu'));
    function paintPageButtons(k) {
        document.querySelectorAll(`[data-t2-pin="${CSS.escape(k)}"]`).forEach(b => { b.textContent = pinLabel(k); });
        document.querySelectorAll(`[data-t2-tab="${CSS.escape(k)}"]`).forEach(b => { b.textContent = tabLabel(k); });
    }
    // le ⋯ et le clic droit d'une carte (heritage-tresors.js : ext.tresorCardMenuItems)
    (ext.tresorCardMenuItems = ext.tresorCardMenuItems || []).push((k, f, o) => (o?.ro || ro() ? [] : [
        {key: 'pin', icon: '📌', label: isPinned(k) ? i18n('Ne plus épingler') : i18n('Épingler en haut'), run: () => togglePin(k)},
        ...(A().saveCustomTabs ? [{key: 'tab', icon: '📑', label: hasTab(k) ? i18n('Retirer l’onglet du menu') : i18n('Mettre en onglet du menu'), help: i18n('Un raccourci dans le menu du haut'), run: () => toggleTab(k)}] : []),
        ...(!ext.tresorPanel && ext.tresorT2 ? [{key: 'portraits', icon: '🖼', label: i18n('Portraits et impression…'), run: async () => { await ext.tresors?.open?.(k); ext.tresorT2.openDialog(k); }}] : [])]));
    // le ⋯ de la page d'un trésor (heritage-tresors.js : ext.tresorPageMore)
    (ext.tresorPageMore = ext.tresorPageMore || []).push(k => (ro() ? [] : [
        `<button type="button" class="button secondary" data-ph-more data-t2-pin="${esc(k)}">${esc(pinLabel(k))}</button>`,
        ...(A().saveCustomTabs ? [`<button type="button" class="button secondary" data-ph-more data-t2-tab="${esc(k)}">${esc(tabLabel(k))}</button>`] : []),
        ...(!ext.tresorPanel && ext.tresorT2 ? [`<button type="button" class="button secondary" data-ph-more data-t2-dlg="${esc(k)}">${esc(i18n('🖼 Portraits et impression…'))}</button>`] : [])]));

    /* ═════════ L'accueil complété ═════════ */
    const titleOf = c => c.querySelector('.h-tr-card b')?.textContent.trim() || c.dataset.trCell;
    const folderName = sec => String(sec.querySelector('h2')?.childNodes[0]?.textContent || '').trim();
    const tile = (f, cls, extra = '') => `<button type="button" class="${cls}" data-tr-open="${esc(f.key)}"><span class="h-tr-ic" aria-hidden="true">${esc(f.icon)}</span><span class="t2-tile-t"><b>${esc(i18n(f.title))}</b>${extra}</span></button>`;
    let dailyShift = 0, dailyDay = dayStr();
    /** le trésor du jour parmi ceux qui se voient (pool : clés, folders : [[nom, clés]]) → clé ou '' */
    function dailyKey(p, pool, folders) {
        const d = p.daily || {}, mode = d.mode || 'random'; if (mode === 'off' || !pool.length) return '';
        if (dailyDay !== dayStr()) { dailyDay = dayStr(); dailyShift = 0; }
        if (mode === 'fixed') return pool.includes(d.key) ? d.key : '';
        let l = pool;
        if (mode === 'favs') l = pool.filter(k => favs().includes(k));
        if (mode === 'pins') l = pool.filter(k => (p.pins || []).includes(k));
        if (mode === 'folder') l = (folders.find(x => x[0] === d.folder)?.[1] || []).filter(k => pool.includes(k));
        if (!l.length) l = pool;
        return l[(hash(dayStr()) + dailyShift) % l.length]; // 🎲 un autre = le suivant (l'ancien « hash(jour:n) + n » pouvait retomber sur le même certains jours)
    }
    function enhance(root) {
        if (!root || root.__t2) return; root.__t2 = true;
        const p = ensureSeen(), R = ro();
        const cells = [...root.querySelectorAll('[data-tr-cell]')], pool = [...new Set(cells.map(c => c.dataset.trCell))];
        const folders = [...root.querySelectorAll('.h-tr-sec')].map(s => [folderName(s), [...s.querySelectorAll('[data-tr-cell]')].map(c => c.dataset.trCell)]).filter(x => x[0]);
        root.__t2folders = folders;
        // 🏷 mes étiquettes sur les cartes (le badge automatique « nouveau » n'existe plus)
        try { ext.tresorEtiquettes?.paint(root, p); } catch (err) { console.error(err); }
        // la barre : trier, affichage, ⋯, livret
        if (!R) root.querySelector('.h-tr-find')?.insertAdjacentHTML('afterend', `<div class="t2-hubbar" data-t2-bar>
            <label class="t2-hb"><span>${esc(i18n('Trier'))}</span><select data-t2-sort aria-label="${esc(i18n('Trier les trésors'))}">${SORTS.map(([v, l]) => `<option value="${v}"${(p.sort || '') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="t2-hb"><span>${esc(i18n('Affichage'))}</span><select data-t2-view aria-label="${esc(i18n('Affichage des trésors'))}">${VIEWS.map(([v, l]) => `<option value="${v}"${(p.view || '') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <button type="button" class="button small secondary" data-t2-hubmore aria-haspopup="menu" title="${esc(i18n('Descriptions, mes étiquettes, trésor du jour, portraits et impression pour tous'))}" aria-label="${esc(i18n('Plus'))}">⋯</button>
            ${ext.tresorLivret ? `<button type="button" class="button small secondary" data-t2-livret title="${esc(i18n('Plusieurs trésors dans un seul livret, avec un sommaire'))}">${esc(i18n('📚 Faire un livret…'))}</button>` : ''}</div>`);
        // 📌 épinglés et 🎁 trésor du jour, au-dessus des favoris
        const pins = (p.pins || []).filter(k => pool.includes(k)).map(fOf).filter(Boolean), dk = dailyKey(p, pool, folders), df = dk ? fOf(dk) : null;
        const top = document.createElement('div'); top.className = 't2-top'; top.dataset.t2Top = '';
        top.innerHTML = (df ? `<div class="t2-daily" data-t2-daily="${esc(dk)}"><span class="t2-daily-lab">${esc(i18n('🎁 Le trésor du jour'))}</span>${tile(df, 't2-daily-card', `<small>${esc(i18n(df.desc))}</small>`)}<div class="t2-daily-acts">${(p.daily?.mode || 'random') === 'fixed' ? '' : `<button type="button" class="button small secondary" data-t2-daily-next title="${esc(i18n('Un autre trésor pour aujourd’hui'))}">${esc(i18n('🎲 Un autre'))}</button>`}${R ? '' : `<button type="button" class="button small secondary" data-t2-daily-set aria-haspopup="menu">${esc(i18n('⚙ Choisir'))}</button>`}</div></div>` : '')
            + (pins.length ? `<div class="t2-pins"><span class="h-tr-quick-lab">${esc(i18n('📌 Épinglés'))}</span><div class="t2-pin-grid">${pins.map(f => `<div class="t2-pin">${tile(f, 't2-pin-card')}${R ? '' : `<button type="button" class="t2-unpin" data-t2-unpin="${esc(f.key)}" title="${esc(i18n('Ne plus épingler'))}" aria-label="${esc(i18n('Ne plus épingler'))}">×</button>`}</div>`).join('')}</div></div>` : '');
        if (top.innerHTML) (root.querySelector('[data-tr-quick]') || root.querySelector('.h-tr-sec'))?.before(top);
        // trier : une seule liste (« 🪄 Mes trésors » garde sa carte « ＋ Créer »)
        if (p.sort) {
            const uses = p.uses || {}, rec = recents(), idx = k => (ext.tresorFeatures || []).findIndex(f => f.key === k), seen = new Set();
            const cmpAz = (a, b) => titleOf(a).localeCompare(titleOf(b), window.LCNDA_I18N?.locale?.() || 'fr', {sensitivity: 'base'});
            const list = cells.filter(c => (seen.has(c.dataset.trCell) ? false : seen.add(c.dataset.trCell)));
            const by = {az: cmpAz,
                used: (a, b) => (uses[b.dataset.trCell]?.[0] || 0) - (uses[a.dataset.trCell]?.[0] || 0) || cmpAz(a, b),
                recent: (a, b) => { const ra = rec.indexOf(a.dataset.trCell), rb = rec.indexOf(b.dataset.trCell); return ((ra < 0 ? 1e6 : ra) - (rb < 0 ? 1e6 : rb)) || (uses[b.dataset.trCell]?.[1] || 0) - (uses[a.dataset.trCell]?.[1] || 0) || cmpAz(a, b); },
                new: (a, b) => (isNew(p, b.dataset.trCell) - isNew(p, a.dataset.trCell)) || idx(b.dataset.trCell) - idx(a.dataset.trCell)}[p.sort];
            list.sort(by);
            const sec = document.createElement('div'); sec.className = 'h-tr-sec t2-sorted';
            sec.innerHTML = `<h2 class="h-tr-group">${esc(i18n('Tous les trésors'))} <small class="muted">· ${esc(i18n(SORTS.find(s => s[0] === p.sort)[1]))}</small></h2><div class="h-tr-grid"></div>`;
            const grid = sec.querySelector('.h-tr-grid'); list.forEach(c => grid.appendChild(c));
            cells.filter(c => !list.includes(c)).forEach(c => c.remove());
            [...root.querySelectorAll(':scope > .h-tr-sec:not(.is-mes)')].forEach(x => x.remove());
            [...root.querySelectorAll(':scope > h2.h-tr-group')].forEach(h => { const n = h.nextElementSibling; if (n && !n.matches('.h-tr-sec, [data-tr-none], [data-t2-top]')) n.remove(); h.remove(); });
            (root.querySelector(':scope > [data-tr-none]') ? root.querySelector(':scope > [data-tr-none]').before(sec) : root.appendChild(sec));
        }
        root.classList.toggle('t2-view-small', p.view === 'small'); root.classList.toggle('t2-view-list', p.view === 'list'); root.classList.toggle('t2-view-icons', p.view === 'icons');
        root.classList.toggle('t2-nodesc', p.desc === 'off');
        // une recherche en cours : refaite sur les cartes rangées autrement, le haut caché
        const q = root.querySelector('[data-tr-search]'); if (q?.value) { top.hidden = true; q.dispatchEvent(new Event('input', {bubbles: true})); }
    }
    document.addEventListener('input', e => { const i = e.target.closest?.('[data-tr-search]'); if (!i) return; const top = i.closest('[data-tr-hub]')?.querySelector('[data-t2-top]'); if (top) top.hidden = !!i.value.trim(); });

    /** une page de trésor ouverte : comptée (les plus ouverts), et plus « nouvelle » */
    function opened(k) {
        if (!okKey(k)) return;
        patch(p => { const u = p.uses || {}; const c = u[k] || [0, 0]; u[k] = [c[0] + 1, Date.now()]; p.uses = u; if (p.seen && !p.seen.includes(k)) p.seen.push(k); });
    }

    /* ═════════ Les menus ═════════ */
    function dailyMenu(anchor) {
        const UI = window.LCNDA_UI; if (!UI?.menuAt) return;
        const cur = prefs().daily?.mode || 'random';
        UI.menuAt(anchor, DAILY.map(([v, l]) => ({icon: v === cur ? '✓' : '', label: i18n(l), run: () => chooseDaily(v)})), {title: i18n('🎁 Le trésor du jour'), id: 'tresors:jour'});
    }
    async function chooseDaily(mode) {
        const root = document.querySelector('#workspace [data-tr-hub]');
        if (mode === 'folder' || mode === 'fixed') {
            const folders = root?.__t2folders || [], cur = prefs().daily || {};
            const opts = mode === 'folder' ? folders.map(([n]) => `<option value="${esc(n)}"${cur.folder === n ? ' selected' : ''}>${esc(n)}</option>`).join('')
                : [...(ext.tresorFeatures || [])].sort((a, b) => i18n(a.title).localeCompare(i18n(b.title), 'fr')).map(f => `<option value="${esc(f.key)}"${cur.key === f.key ? ' selected' : ''}>${esc(`${f.icon} ${i18n(f.title)}`)}</option>`).join('');
            if (!opts) { A().toast?.(i18n('Aucun dossier pour l’instant.'), 'error'); return; }
            ext.openDialog?.({eyebrow: i18n('TRÉSORS'), title: i18n('🎁 Le trésor du jour'), submitLabel: i18n('Choisir'),
                body: `<div class="form-grid"><label class="span-2">${esc(mode === 'folder' ? i18n('Le dossier') : i18n('Le trésor'))}<select name="t2_daily">${opts}</select></label></div>`,
                onSubmit: form => { const v = form.elements.t2_daily.value; patch(p => { p.daily = {...(p.daily || {}), mode, ...(mode === 'folder' ? {folder: v} : {key: v})}; }); redraw(); }});
            return;
        }
        patch(p => { p.daily = {...(p.daily || {}), mode}; }); redraw();
    }
    function hubMenu(anchor) {
        const UI = window.LCNDA_UI; if (!UI?.menuAt) return;
        const p = prefs(), anyNew = (ext.tresorFeatures || []).some(f => isNew(p, f.key));
        UI.menuAt(anchor, [
            {icon: p.desc === 'off' ? '☐' : '☑', label: i18n('Les descriptions sous le titre'), run: () => { patch(q => { if (q.desc === 'off') delete q.desc; else q.desc = 'off'; }); redraw(); }},
            ...(ext.tresorEtiquettes ? [{icon: '🏷', label: i18n('Mes étiquettes…'), help: i18n('Un mot ou une phrase sur les cartes, à ta façon'), run: () => ext.tresorEtiquettes.open()}] : []),
            ...(anyNew ? [{icon: '👁', label: i18n('Tout marquer comme vu'), run: () => { const before = localStorage.getItem(KEY); patch(q => { q.seen = (ext.tresorFeatures || []).map(f => f.key); }); redraw(); A().undoToast?.(i18n('Plus aucun trésor marqué « nouveau ».'), {undo: () => { try { if (before == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} redraw(); }}); }}] : []),
            '-',
            {icon: '🎁', label: i18n('Le trésor du jour…'), run: () => dailyMenu(anchor)},
            ...(ext.tresorT2 ? [{icon: '🖼', label: i18n('Portraits, styles et impression pour tous…'), help: i18n('Les réglages communs à tous les trésors'), run: () => ext.tresorT2.openDialog(ext.tresorT2.ALL)}] : []),
            ...(Object.keys(p).some(k => ['sort', 'view', 'desc', 'daily'].includes(k)) ? ['-', {icon: '↺', label: i18n('L’accueil comme au départ'), run: () => { const before = localStorage.getItem(KEY); patch(q => { ['sort', 'view', 'desc', 'daily'].forEach(k => delete q[k]); }); redraw(); A().undoToast?.(i18n('L’accueil des trésors est revenu comme au départ.'), {undo: () => { try { if (before == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} redraw(); }}); }}] : []),
        ], {title: i18n('✨ L’accueil des trésors'), id: 'tresors:accueil'});
    }

    /* ═════════ Les clics ═════════ */
    document.addEventListener('change', e => {
        const s = e.target.closest?.('[data-t2-sort], [data-t2-view]'); if (!s || !s.closest('[data-tr-hub]')) return;
        const k = s.matches('[data-t2-sort]') ? 'sort' : 'view';
        patch(p => { if (s.value) p[k] = s.value; else delete p[k]; }); redraw();
        document.querySelector(`#workspace [data-tr-hub] [data-t2-${k}]`)?.focus();
    });
    document.addEventListener('click', e => {
        const q = s => e.target.closest?.(s);
        let b;
        if ((b = q('[data-t2-unpin]'))) { e.preventDefault(); togglePin(b.dataset.t2Unpin); return; }
        if ((b = q('[data-t2-pin]'))) { e.preventDefault(); togglePin(b.dataset.t2Pin); return; }
        if ((b = q('[data-t2-tab]'))) { e.preventDefault(); toggleTab(b.dataset.t2Tab); return; }
        if ((b = q('[data-t2-dlg]'))) { e.preventDefault(); ext.tresorT2?.openDialog(b.dataset.t2Dlg); return; }
        if ((b = q('[data-t2-daily-next]'))) { e.preventDefault(); dailyShift++; redraw(); return; }
        if ((b = q('[data-t2-daily-set]'))) { e.preventDefault(); dailyMenu(b); return; }
        if ((b = q('[data-t2-hubmore]'))) { e.preventDefault(); hubMenu(b); return; }
        if ((b = q('[data-t2-livret]'))) { e.preventDefault(); ext.tresorLivret?.open(); return; }
    });

    /* ═════════ Branché sur l'onglet ═════════ */
    let lastPage = null;
    function scan(ws) {
        const hubEl = ws.querySelector(':scope > [data-tr-hub]'); if (hubEl) enhance(hubEl);
        const pg = ws.querySelector(':scope > section[data-tr-page]'); if (pg && pg !== lastPage) { lastPage = pg; opened(pg.dataset.trPage); }
    }
    function init() {
        const ws = document.getElementById('workspace'); if (!ws || ws.__t2acc) return; ws.__t2acc = true;
        new MutationObserver(() => scan(ws)).observe(ws, {childList: true}); scan(ws);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true}); else init();
    window.addEventListener('load', init, {once: true});

    ext.tresorAccueil = {KEY, prefs, save, clean, cleanLabels, togglePin, toggleTab, tabId, isPinned, hasTab, SORTS, VIEWS, DAILY};
})();
