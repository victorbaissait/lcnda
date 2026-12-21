/* LCNDA — 🕘 Les infos de la barre du haut (maquette approuvée : docs/design/barre-infos-heure.html).
 *
 * Le petit bloc « 3 861 personnes · 4 animaux » de la barre du haut devient réglable, dans Réglages → Navigation →
 * « Boutons du haut » (juste sous « Ordre et visibilité des boutons », app-apparence.js, qui existait déjà) :
 *   - ce qu'il montre (chacun montré ou caché, rangé avec ⠿, ↑ ↓ ou Alt + ↑ / ↓) : 👤 nombre de personnes, 🐾 nombre d'animaux
 *     (seulement s'il y en a), 🕘 l'heure, 📅 la date, 🌳 le nom de la généalogie, 🎂 les anniversaires du jour (seulement s'il y en a ;
 *     jamais en mode consultation ni pour un appareil invité du réseau ; les événements confidentiels sont déjà cachés par le serveur) ;
 *   - la disposition : « Nombres, puis heure » (conseillé), « Tout sur une ligne », « Une chose par ligne » (comme avant) ;
 *   - l'heure en 24 h ou 12 h, la date courte, longue, en chiffres ou « comme mon réglage des dates » (app-noms-dates.js), dans la
 *     langue de l'app (Intl) ;
 *   - la place : tout à droite (comme avant), avant les boutons, juste après le titre, ou à sa place dans la liste des boutons
 *     (la ligne « 🕘 Infos (heure, nombre de personnes) » de « Ordre et visibilité des boutons ») ;
 *   - ⚙️ Réglages avancés : secondes, pastille verte, cadre, taille, couleur du texte (UI.colorField), plein écran (garder le bloc,
 *     seulement l'heure, cacher) et son coin, ce que fait un clic sur l'heure (rien, 🕰 Heures du monde, Mon agenda).
 * Au départ (rien d'enregistré) : exactement comme avant — la pastille et #database-status (app.js setCountStatus) restent seuls,
 * le bloc à soi (#lc-infos, posé dans index.php) reste caché. Dès qu'un réglage change, #lc-infos les remplace.
 * Plein écran : quand un écran de l'app couvre la barre (document.fullscreenElement, ou les « ⛶ Plein écran » faits par l'app :
 * .is-full, .atd-sz-full, dialog.is-max), le bloc flotte dans le coin choisi, discret, lisible sur fond clair ou sombre.
 * Quand toute la fenêtre est en plein écran (F11, Électron, ⛶ de la barre), la barre reste là : rien à faire flotter.
 * L'heure vient de l'ordinateur : rien ne part sur Internet. Mise à jour à chaque minute pile (chaque seconde avec « secondes »),
 * en pause quand la fenêtre est cachée. Pas de zone « aria-live » (un lecteur d'écran n'est pas dérangé à chaque minute).
 * Réglage : localStorage['genealogie-topbar-infos'] (suit la base, les défauts du site et les 💾 Réglages enregistrés ;
 * revérifié côté serveur par topbar_infos_clean_value, lib/settings.php). Essai : tests/test-barre-infos.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const AP = () => window.LCNDA_APPARENCE || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const locale = () => { try { return window.LCNDA_I18N?.intlLocale?.(window.LCNDA_I18N.lang) || window.LCNDA_I18N?.locale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const KEY = 'genealogie-topbar-infos';
    const lsGet = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } };

    /** [clé, icône, nom, ✓, ✗] */
    const ITEMS = [
        ['pers', '👤', 'Nombre de personnes', 'toujours à jour', 'une ligne de plus'],
        ['anim', '🐾', 'Nombre d’animaux', 'seulement s’il y en a', ''],
        ['heure', '🕘', 'L’heure', 'on ne perd pas la notion du temps', 'prend un peu de place'],
        ['date', '📅', 'La date', 'utile en plein écran', 'redit ce que l’ordinateur affiche'],
        ['gen', '🌳', 'Le nom de la généalogie', 'on sait laquelle est ouverte', 'utile seulement avec plusieurs'],
        ['jour', '🎂', 'Les anniversaires du jour', 'un petit rappel', 'seulement s’il y en a'],
    ];
    const KEYS = ITEMS.map(i => i[0]);
    const TIME_KEYS = ['heure', 'date'];
    const ENUM = {lay: ['each', 'two', 'one'], h: ['24', '12'], dfmt: ['short', 'long', 'num', 'nd'], size: ['', 'small', 'big'], place: ['end', 'start', 'title', 'list'],
        fs: ['keep', 'time', 'hide'], corner: ['tr', 'tl', 'br', 'bl'], click: ['none', 'clocks', 'agenda']};
    const DEF = Object.freeze({on: ['pers', 'anim'], order: [...KEYS], lay: 'each', h: '24', dfmt: 'short', sec: false, dot: true, box: false, size: '', color: '', place: 'end', fs: 'keep', corner: 'tr', click: 'none'});

    /** un réglage abîmé ou inconnu = le défaut (même règle que topbar_infos_clean_value côté serveur) */
    function clean(v) {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        const order = Array.isArray(o.order) ? o.order.filter((k, i, l) => KEYS.includes(k) && l.indexOf(k) === i) : [];
        KEYS.forEach(k => { if (!order.includes(k)) order.push(k); });
        const out = {on: Array.isArray(o.on) ? KEYS.filter(k => o.on.includes(k)) : [...DEF.on], order};
        Object.entries(ENUM).forEach(([k, list]) => { const v = String(o[k] ?? ''); out[k] = list.includes(v) ? v : DEF[k]; });
        ['sec', 'box'].forEach(k => { out[k] = o[k] === true; });
        out.dot = o.dot !== false;
        out.color = typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color.toLowerCase() : '';
        return {on: out.on, order: out.order, lay: out.lay, h: out.h, dfmt: out.dfmt, sec: out.sec, dot: out.dot, box: out.box, size: out.size, color: out.color,
            place: out.place, fs: out.fs, corner: out.corner, click: out.click};
    }
    const DEFAULT_JSON = JSON.stringify(clean(null));
    const cfg = () => clean(lsGet());
    const isDefault = c => JSON.stringify(clean(c)) === DEFAULT_JSON;
    /** enregistrer (le défaut : la clé est retirée, comme si rien n'avait été touché) */
    function save(c) {
        const v = clean(c);
        try { if (JSON.stringify(v) === DEFAULT_JSON) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(v)); }
        catch (_) { toast(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); }
        apply();
    }
    const readOnlyViewer = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST);
    let lsAdvOpen = false; // « ⚙️ Réglages avancés » reste ouvert quand la page est redessinée
    const hasAgenda = () => !!document.querySelector('.main-nav .nav-item[data-module="agenda"]');

    /* ═════════ Ce que dit chaque chose ═════════ */
    const bold = s => esc(s).replace(/^([\d][\d\s.,\u00a0\u202f]*)/, '<b>$1</b>');
    function counts() {
        const st = A().state?.bootstrap?.stats;
        if (!st) { const box = document.getElementById('database-status'); const lines = box ? [...box.querySelectorAll('.db-count-line')].map(x => x.textContent.trim()).filter(Boolean) : []; return {pers: lines.join(' · ') || (box?.textContent || '').trim(), anim: ''}; }
        const n = Number(st.personnes) || 0, a = Number(st.animaux) || 0, fr = !window.LCNDA_I18N || window.LCNDA_I18N.lang === 'fr';
        const plural = (x, one, many) => (A().plural ? A().plural(x, one, many) : `${x} ${x > 1 ? many || one + 's' : one}`);
        const ppl = fr ? `${n.toLocaleString('fr-FR')} personne${n > 1 ? 's' : ''}` : plural(n, 'personne');
        const ani = fr ? `${a.toLocaleString('fr-FR')} anima${a > 1 ? 'ux' : 'l'}` : plural(a, 'animal', 'animaux');
        const breeding = (() => { try { return A().baseMode?.() === 'breeding'; } catch (_) { return false; } })();
        return {pers: n || !a || !breeding ? ppl : '', anim: a ? ani : ''};
    }
    const p2 = n => String(n).padStart(2, '0');
    const isoDay = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    function timeText(c, d) {
        const o = {hour: c.h === '12' ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: c.h === '12' ? 'h12' : 'h23'};
        if (c.sec) o.second = '2-digit';
        try { return new Intl.DateTimeFormat(locale(), o).format(d); } catch (_) { return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }
    }
    function dateText(c, d) {
        const L = locale(), f = o => { try { return new Intl.DateTimeFormat(L, o).format(d); } catch (_) { return isoDay(d); } };
        if (c.dfmt === 'long') return f({weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
        if (c.dfmt === 'num') return f({day: '2-digit', month: '2-digit', year: 'numeric'});
        if (c.dfmt === 'nd') { // 📅 comme Réglages → Apparence → « Noms et dates » (en français sans réglage : en chiffres)
            const ND = window.LCNDA_NOMS_DATES; let r = null;
            try { r = ND?.resolve?.(); } catch (_) { r = null; }
            if (r && r.style !== 'year') { try { const s = ND.fmtParts({y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate()}, r); if (s) return s; } catch (_) {} }
            return f({day: '2-digit', month: '2-digit', year: 'numeric'});
        }
        return f({weekday: 'short', day: 'numeric', month: 'short'});
    }
    /* 🌳 le nom de la généalogie ouverte (Mes généalogies, heritage-genealogies.js) ; sinon le nom du logo */
    let genName = '', genAsked = false;
    function genText() {
        if (!genAsked && A().api) { genAsked = true; A().api('genealogies').then(d => { const cur = (d?.genealogies || []).find(g => g.active); if (cur?.name) { genName = String(cur.name); render(); } }).catch(() => {}); }
        return genName || brandText();
    }
    function brandText() {
        return [document.getElementById('brand-firstname')?.textContent, document.getElementById('brand-lastname')?.textContent].map(s => String(s || '').trim()).filter(Boolean).join(' ');
    }
    /* 🎂 les naissances de ce jour (genea_calendar, gardé pour la journée par le serveur) — jamais en consultation ni pour un invité */
    let bday = {day: '', list: [], busy: false};
    function birthdays(d) {
        if (readOnlyViewer()) return [];
        const day = isoDay(d);
        if (bday.day !== day && !bday.busy && A().api) {
            bday.busy = true;
            A().api('genea_calendar', {anniv_days: 1}).then(r => {
                const m = d.getMonth() + 1, dd = d.getDate(), y = d.getFullYear();
                const list = (r?.events || []).filter(e => e && e.tag === 'BIRT' && !e.approx && Number(e.m) === m && Number(e.d) === dd && Array.isArray(e.who) && e.who[0]?.name)
                    .map(e => ({name: String(e.who[0].name), age: Number(e.y) ? y - Number(e.y) : null}));
                bday = {day, list, busy: false}; render();
            }).catch(() => { bday = {day, list: [], busy: false}; });
        }
        return bday.day === day ? bday.list : [];
    }
    function birthdayText(d) {
        const list = birthdays(d); if (!list.length) return null;
        const f = list[0], age = f.age != null && f.age >= 0 && f.age <= 120 ? T('{n} ans', {n: f.age}) : '';
        const first = `🎂 ${f.name}${age ? `, ${age}` : ''}`;
        return {text: list.length > 1 ? `${first} +${list.length - 1}` : first, title: list.map(x => x.name).join(', ')};
    }

    /** le contenu du bloc : {html, cls} ; only: 'time' (plein écran : seulement l'heure) */
    function blockParts(c, {only = '', now = new Date(), preview = false} = {}) {
        const cnt = counts(), dt = `${isoDay(now)}T${p2(now.getHours())}:${p2(now.getMinutes())}${c.sec ? ':' + p2(now.getSeconds()) : ''}`;
        const clickable = !preview && c.click !== 'none' && (c.click !== 'agenda' || hasAgenda());
        const val = {
            pers: () => cnt.pers ? bold(cnt.pers) : '',
            anim: () => cnt.anim ? bold(cnt.anim) : '',
            heure: () => { const t = `<time datetime="${dt}"><b>${esc(timeText(c, now))}</b></time>`; return clickable ? `<button type="button" class="lc-inf-tbtn" data-lc-inf-click title="${esc(c.click === 'agenda' ? T('Ouvrir Mon agenda') : T('Ouvrir 🕰 Heures du monde'))}">${t}</button>` : t; },
            date: () => `<time datetime="${isoDay(now)}">${esc(dateText(c, now))}</time>`,
            gen: () => { const g = genText(); return g ? `🌳 ${esc(g)}` : ''; },
            jour: () => { if (preview) return esc(`🎂 Marie DURAND, ${T('{n} ans', {n: 93})}`); const b = birthdayText(now); return b ? `<span title="${esc(b.title)}">${esc(b.text)}</span>` : ''; },
        };
        const keys = only === 'time' ? ['heure'] : c.order.filter(k => c.on.includes(k));
        const parts = keys.map(k => [k, val[k]()]).filter(([, h]) => h);
        const item = ([k, h]) => `<span class="lc-inf-i" data-inf-item="${k}">${h}</span>`;
        let groups;
        if (only || c.lay === 'one') groups = [parts];
        else if (c.lay === 'two') groups = [parts.filter(([k]) => !TIME_KEYS.includes(k)), parts.filter(([k]) => TIME_KEYS.includes(k))].filter(g => g.length);
        else groups = parts.map(p => [p]);
        const lines = groups.map((g, i) => `<span class="lc-inf-l${i && c.lay === 'two' ? ' is-time' : ''}">${g.map(item).join('')}</span>`).join('');
        const dot = c.dot && !only ? '<span class="lc-inf-dot" aria-hidden="true"></span>' : '';
        const cls = [`lay-${only ? 'one' : c.lay}`, c.size ? `is-${c.size}` : '', c.box ? 'is-boxed' : ''].filter(Boolean).join(' ');
        return {html: parts.length || dot ? `${dot}<span class="lc-inf-lines">${lines}</span>` : '', cls, empty: !parts.length};
    }

    /* ═════════ Le bloc dans la barre ═════════ */
    const meta = () => document.querySelector('.topbar-meta');
    function ensureEl() {
        let el = document.getElementById('lc-infos');
        if (!el) { const m = meta(); if (!m) return null; el = document.createElement('span'); el.id = 'lc-infos'; el.hidden = true; m.insertBefore(el, m.querySelector(':scope > .status-dot')); }
        if (!el.dataset.lcInf) { el.dataset.lcInf = '1'; el.classList.add('lc-infos'); el.setAttribute('role', 'group'); }
        return el;
    }
    const shownInList = () => { try { return AP().topbarShown ? AP().topbarShown('infos') !== false : true; } catch (_) { return true; } };
    /** la place pour app-apparence.js (applyTopbar) : 'end' tant que rien n'est réglé */
    function placeNow() { const c = cfg(); return isDefault(c) ? 'end' : c.place; }
    function paint(el, c, opts = {}) {
        const {html, cls} = blockParts(c, opts);
        const want = `lc-infos ${cls}${opts.float ? ` lc-inf-float c-${c.corner}` : ''}${el.closest?.('.main-nav') ? ' is-title' : ''}`;
        if (el.className !== want) el.className = want;
        if (el.innerHTML !== html) {
            const hadFocus = el.contains(document.activeElement);
            el.innerHTML = html;
            if (hadFocus) el.querySelector('[data-lc-inf-click]')?.focus();
        }
        if (c.color && !opts.float) el.style.setProperty('--lc-inf-ink', c.color); else el.style.removeProperty('--lc-inf-ink');
        el.setAttribute('aria-label', T('Infos de la barre du haut'));
    }
    let placing = false;
    /** juste après le titre : au début de la barre des onglets ; sinon dans la rangée des boutons (app-apparence.js la range) */
    function placeEl(el, c, act) {
        const m = meta(), nav = document.querySelector('.topbar .main-nav'); if (!m) return;
        placing = true;
        try {
            if (act && c.place === 'title' && nav) {
                if (nav.firstElementChild !== el) nav.insertBefore(el, nav.firstElementChild);
                el.toggleAttribute('data-tb-off', !shownInList());
            } else if (el.parentElement !== m) {
                m.insertBefore(el, m.querySelector(':scope > .status-dot'));
            }
        } finally { placing = false; }
    }
    function render() {
        const el = ensureEl(); if (!el) return;
        const c = cfg(), act = !isDefault(c), m = meta();
        m?.classList.toggle('lc-inf-custom', act);
        m?.classList.toggle('lc-inf-hidden', !shownInList());
        el.hidden = !act;
        if (act) paint(el, c);
        placeEl(el, c, act);
        floatCheck();
        refreshPreview();
    }
    function apply() { render(); AP().applyTopbar?.(); refreshPreview(); schedule(); }

    /* l'heure : à chaque minute pile (chaque seconde avec « secondes »), rien quand la fenêtre est cachée */
    let timer = 0;
    function schedule() {
        clearTimeout(timer); timer = 0;
        const c = cfg(); if (isDefault(c) || document.hidden) return;
        const step = c.sec && c.on.includes('heure') ? 1000 : 60000, now = Date.now();
        timer = setTimeout(() => { timer = 0; render(); schedule(); }, step - (now % step) + 15);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); timer = 0; } else apply(); });

    /* ═════════ Plein écran : le bloc dans un coin ═════════ */
    function fsHost() {
        const fe = document.fullscreenElement || document.webkitFullscreenElement;
        if (fe) return fe === document.documentElement || fe === document.body || /^(canvas|img|video|iframe|svg|input|textarea|select)$/i.test(fe.tagName) ? null : fe;
        const vw = innerWidth, vh = innerHeight;
        for (const el of document.querySelectorAll('.is-full, .atd-sz-full, dialog.is-max[open]')) {
            if (el.matches('dialog:not([open])') || el.closest('[hidden]')) continue;
            const r = el.getBoundingClientRect();
            if (r.width >= vw * .9 && r.height >= vh * .85 && r.top <= vh * .1) return el;
        }
        return null;
    }
    function floatCheck() {
        const c = cfg(), host = !isDefault(c) && c.fs !== 'hide' && shownInList() ? fsHost() : null;
        let f = document.getElementById('lc-infos-float');
        if (!host) { f?.remove(); return; }
        if (!f) { f = document.createElement('div'); f.id = 'lc-infos-float'; f.setAttribute('role', 'group'); }
        if (f.parentElement !== host) host.appendChild(f);
        paint(f, c, {float: true, only: c.fs === 'time' ? 'time' : ''});
        if (!f.innerHTML) f.remove();
    }
    let fsT = 0;
    const fsSoon = () => { if (!document.getElementById('lc-infos-float') && isDefault(cfg())) return; clearTimeout(fsT); fsT = setTimeout(floatCheck, 120); }; // rien à faire tant que rien n'est réglé
    document.addEventListener('fullscreenchange', () => { floatCheck(); setTimeout(floatCheck, 300); });
    window.addEventListener('resize', fsSoon);
    document.addEventListener('click', fsSoon);
    document.addEventListener('keyup', e => { if (e.key === 'Escape' || e.key === 'F11' || e.key === 'f' || e.key === 'F') fsSoon(); });

    /* au clic sur l'heure */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-lc-inf-click]'); if (!b || b.closest('[data-inf-preview]')) return;
        const c = cfg(), st = A().state;
        if (c.click === 'clocks' && st) { if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {}); st.listType = 'world_clocks'; A().setModule?.('listes'); }
        else if (c.click === 'agenda' && hasAgenda()) { if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {}); A().setModule?.('agenda'); }
    });

    /* ═════════ Réglages : le cadre sous « Ordre et visibilité des boutons » ═════════ */
    const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const proCon = (ok, ko) => `<span class="lc-inf-pc"><b class="is-ok">✓</b> ${esc(T(ok))}${ko ? ` · <b class="is-ko">✗</b> ${esc(T(ko))}` : ''}</span>`;
    function itemRows(c) {
        return c.order.map((k, i) => {
            const it = ITEMS.find(x => x[0] === k), nm = `${it[1]} ${T(it[2])}`;
            return `<div class="order-row lc-inf-row" data-inf-key="${k}"><span class="order-grip" draggable="true" tabindex="0" role="button" aria-label="${esc(T('Déplacer « {nm} » (Alt + ↑ / ↓)', {nm}))}">⠿</span>
                <input type="checkbox" id="lc-inf-c-${k}" data-inf-on ${c.on.includes(k) ? 'checked' : ''}><label for="lc-inf-c-${k}"><b class="lc-inf-nm">${esc(nm)}</b>${proCon(it[3], it[4])}</label>
                <span class="lc-inf-arr"><button type="button" class="icon-button small" data-inf-move="-1" aria-label="${esc(T('Monter « {nm} »', {nm}))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-inf-move="1" aria-label="${esc(T('Descendre « {nm} »', {nm}))}" ${i < c.order.length - 1 ? '' : 'disabled'}>↓</button></span></div>`;
        }).join('');
    }
    const LAYS = [['two', 'Nombres, puis heure', 'lisible d’un coup d’œil', 'deux lignes de haut', true], ['one', 'Tout sur une ligne', 'très fin', 'long, peut manquer de place'], ['each', 'Une chose par ligne', 'chaque chose bien séparée', 'haut et chargé']];
    function panelHtml() {
        const c = cfg(), agenda = hasAgenda();
        const chk = (k, label, ok, ko) => `<div class="lc-inf-opt"><input type="checkbox" id="lc-inf-${k}" data-inf="${k}" ${c[k] ? 'checked' : ''}><label for="lc-inf-${k}"><b class="lc-inf-nm">${esc(T(label))}</b>${proCon(ok, ko)}</label></div>`;
        return `<section class="person-block-config lc-inf-panel" id="lc-topbar-infos"><header><span class="eyebrow">APPARENCE</span><h3 data-help="${esc(T('Le petit bloc de la barre du haut : nombre de personnes et d’animaux, et si tu veux l’heure, la date, le nom de la généalogie, les anniversaires du jour. Au départ, comme avant : seulement les nombres.'))}" data-help-faq="heure dans la barre du haut">${esc(T('Infos de la barre du haut : heure, date, nombres'))}</h3>
            <p>${esc(T('Le petit bloc « 3 861 personnes · 4 animaux » : choisis ce qu’il montre, comment, et où il se place. Il peut rester visible en plein écran, pour ne pas perdre la notion du temps. C’est gardé tout de suite.'))}</p></header>
            <div class="lc-inf-pv" data-inf-preview aria-hidden="true"></div>
            <p class="muted lc-inf-note">${esc(T('Aperçu vivant : il change quand tu touches aux réglages ci-dessous.'))}</p>
            <div class="lc-inf-grid">
            <section class="maintenance-panel lc-inf-card"><div class="item-title-row"><h3>${esc(T('Ce qui s’affiche'))}</h3></div>
                <p class="muted">${esc(T('Coche, puis range avec ⠿ ou ↑ ↓ (ou Alt + ↑ / ↓).'))}</p>
                <div class="lc-inf-items" id="lc-inf-items">${itemRows(c)}</div>
                <fieldset class="lc-inf-lay"><legend>${esc(T('Disposition'))}</legend>
                ${LAYS.map(([v, nm, ok, ko, tag]) => `<label class="lc-inf-lay-o"><input type="radio" name="lc-inf-lay" value="${v}" data-inf="lay" ${c.lay === v ? 'checked' : ''}><span><b>${esc(T(nm))}</b>${tag ? ` <span class="lc-inf-tag">${esc(T('conseillé'))}</span>` : ''}${proCon(ok, ko)}</span></label>`).join('')}
                </fieldset>
                <label class="lc-inf-field">${esc(T('Place dans la barre'))}<select data-inf="place">${opt('end', c.place, T('Tout à droite (comme avant)'))}${opt('start', c.place, T('Avant les boutons'))}${opt('title', c.place, T('Juste après le titre'))}${opt('list', c.place, T('À sa place dans la liste des boutons'))}</select></label>
                <p class="muted lc-inf-note">${esc(T('La place se règle aussi dans la liste des boutons juste au-dessus : le bloc y est la ligne « 🕘 Infos (heure, nombre de personnes) », qu’on monte ou descend comme les autres.'))}</p>
            </section>
            <section class="maintenance-panel lc-inf-card"><div class="item-title-row"><h3>${esc(T('Comment'))}</h3></div>
                <div class="lc-inf-field"><span>${esc(T('Heure'))}</span><div class="lc-inf-seg" role="group" aria-label="${esc(T('Format de l’heure'))}"><button type="button" data-inf-h="24" aria-pressed="${c.h === '24'}">${esc(T('24 h'))}</button><button type="button" data-inf-h="12" aria-pressed="${c.h === '12'}">${esc(T('12 h'))}</button></div></div>
                <label class="lc-inf-field">${esc(T('Date'))}<select data-inf="dfmt">${opt('short', c.dfmt, T('Courte'))}${opt('long', c.dfmt, T('Longue'))}${opt('num', c.dfmt, T('En chiffres'))}${opt('nd', c.dfmt, T('Comme mon réglage des dates'))}</select></label>
                <details class="lc-inf-adv"${lsAdvOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))}</summary>
                <div class="lc-inf-advg">
                    ${chk('sec', 'Les secondes', 'précis', 'ça bouge sans arrêt')}
                    ${chk('dot', 'La pastille verte (base ouverte)', 'rassurante', 'un point de plus')}
                    ${chk('box', 'Dans un cadre', 'se repère d’un coup d’œil', 'plus voyant')}
                    <label class="lc-inf-field">${esc(T('Taille'))}<select data-inf="size">${opt('small', c.size, T('Petite'))}${opt('', c.size, T('Normale'))}${opt('big', c.size, T('Grande'))}</select></label>
                    <div class="lc-inf-field"><span>${esc(T('Couleur du texte (vide : comme le thème)'))}</span><span data-inf-color-host></span></div>
                    <label class="lc-inf-field">${esc(T('En plein écran'))}<select data-inf="fs">${opt('keep', c.fs, T('Garder le bloc (dans un coin)'))}${opt('time', c.fs, T('Garder seulement l’heure'))}${opt('hide', c.fs, T('Cacher'))}</select></label>
                    <label class="lc-inf-field">${esc(T('Coin en plein écran'))}<select data-inf="corner">${opt('tr', c.corner, T('En haut à droite'))}${opt('tl', c.corner, T('En haut à gauche'))}${opt('br', c.corner, T('En bas à droite'))}${opt('bl', c.corner, T('En bas à gauche'))}</select></label>
                    <label class="lc-inf-field">${esc(T('Au clic sur l’heure'))}<select data-inf="click">${opt('none', c.click, T('Rien'))}${opt('clocks', c.click, T('Ouvrir 🕰 Heures du monde'))}${agenda || c.click === 'agenda' ? opt('agenda', c.click, T('Ouvrir Mon agenda')) : ''}</select></label>
                </div>
                <p class="muted lc-inf-note">${esc(T('L’heure vient de l’ordinateur, rien ne part sur Internet. En mode consultation, la famille voit le bloc tel que tu l’as réglé (sans les anniversaires).'))}</p>
                </details>
            </section></div>
            <h3 class="lc-inf-fsh">${esc(T('En plein écran'))}</h3>
            <div class="lc-inf-fs" data-inf-fs-preview aria-hidden="true"><span class="lc-inf-fs-tree">🌳 ${esc(T('L’arbre en plein écran'))}</span></div>
            <div class="page-actions action-zone"><button class="button small secondary" type="button" data-inf-reset title="${esc(T('Comme avant : seulement les nombres, tout à droite'))}">↺ ${esc(T('Remettre comme au départ'))}</button></div>
        </section>`;
    }
    /** l'aperçu : une petite barre (logo, bloc, boutons — ceux de la vraie barre, dans son ordre) et l'écran en plein écran */
    function refreshPreview() {
        const box = document.getElementById('lc-topbar-infos'); if (!box) return;
        const pv = box.querySelector('[data-inf-preview]'), fsv = box.querySelector('[data-inf-fs-preview]'), c = cfg(), act = !isDefault(c), m = meta();
        const shown = shownInList();
        const block = cc => { const {html, cls} = blockParts(cc, {preview: true}); return html ? `<span class="lc-infos ${cls}">${html}</span>` : ''; };
        const inf = shown ? block(c) : '';
        const icon = b => { const s = b.querySelector('svg'); return s ? s.outerHTML : `<span>${esc((b.textContent || '').trim().slice(0, 2))}</span>`; };
        const kids = m ? [...m.children].filter(e => (e.tagName === 'BUTTON' && !e.hidden && !e.hasAttribute('data-tb-off') && !e.hasAttribute('data-tb-ovf')) || e.id === 'lc-infos') : [];
        let btns = kids.filter(e => e.tagName === 'BUTTON').slice(0, 9);
        let at = btns.length; // tout à droite
        if (act && c.place === 'start') at = 0;
        else if (act && c.place === 'list') { const i = kids.findIndex(e => e.id === 'lc-infos'); at = i < 0 ? btns.length : Math.min(btns.length, kids.slice(0, i).filter(e => e.tagName === 'BUTTON').length); }
        const bh = btns.map(b => `<span class="lc-tb-btn">${icon(b)}</span>`);
        if (!(act && c.place === 'title')) bh.splice(at, 0, inf);
        if (pv) pv.innerHTML = `<div class="lc-tb-prev lc-inf-pvbar"><span class="lc-inf-pv-brand">${esc(brandText() || 'MA FAMILLE')}</span>${act && c.place === 'title' ? inf : ''}<span class="lc-inf-pv-nav"></span>${bh.join('')}</div>`;
        if (fsv) {
            fsv.querySelector('.lc-infos')?.remove();
            if (act && c.fs !== 'hide' && shown) { const {html, cls} = blockParts(c, {preview: true, only: c.fs === 'time' ? 'time' : ''}); if (html) fsv.insertAdjacentHTML('beforeend', `<span class="lc-infos lc-inf-float is-pv ${cls} c-${c.corner}">${html}</span>`); }
            fsv.dataset.state = !act ? 'default' : c.fs;
        }
    }
    function readPanel(box) {
        const c = cfg(), q = s => box.querySelector(s);
        c.order = [...box.querySelectorAll('#lc-inf-items .lc-inf-row')].map(r => r.dataset.infKey);
        c.on = c.order.filter(k => box.querySelector(`.lc-inf-row[data-inf-key="${k}"] [data-inf-on]`)?.checked);
        c.lay = q('[data-inf="lay"]:checked')?.value || c.lay;
        ['place', 'dfmt', 'size', 'fs', 'corner', 'click'].forEach(k => { const s = q(`select[data-inf="${k}"]`); if (s) c[k] = s.value; });
        ['sec', 'dot', 'box'].forEach(k => { const x = q(`input[data-inf="${k}"]`); if (x) c[k] = x.checked; });
        const h = q('[data-inf-h][aria-pressed="true"]'); if (h) c.h = h.dataset.infH;
        const col = q('[data-inf-color-host] input'); if (col) c.color = /^#[0-9a-f]{6}$/i.test(col.value || '') ? col.value : '';
        return c;
    }
    function refreshArrows(list) {
        const rows = [...list.querySelectorAll('.lc-inf-row')];
        rows.forEach((r, i) => { const [up, dn] = r.querySelectorAll('[data-inf-move]'); if (up) up.disabled = !i; if (dn) dn.disabled = i === rows.length - 1; });
    }
    function bindPanel(box) {
        if (!box || box.dataset.infBound) return; box.dataset.infBound = '1';
        const list = box.querySelector('#lc-inf-items');
        const commit = () => { refreshArrows(list); save(readPanel(box)); };
        // la couleur du texte : le sélecteur de couleur de l'app
        const host = box.querySelector('[data-inf-color-host]');
        if (host && UI().colorField) { const f = UI().colorField({value: cfg().color || '', allowNone: true, compact: true}); host.appendChild(f); const inp = f.input || f.querySelector('input'); if (inp) { inp.setAttribute('aria-label', T('Couleur du texte')); ['input', 'change'].forEach(ev => inp.addEventListener(ev, commit)); } }
        else if (host) { host.innerHTML = `<input type="color" value="${esc(cfg().color || '#555555')}" aria-label="${esc(T('Couleur du texte'))}">`; host.querySelector('input').addEventListener('change', commit); }
        box.addEventListener('change', e => { if (e.target.closest('[data-inf-color-host]')) return; if (e.target.matches('[data-inf], [data-inf-on]')) commit(); });
        box.querySelector('.lc-inf-adv')?.addEventListener('toggle', e => { lsAdvOpen = e.target.open; });
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
            if (b.matches('[data-inf-h]')) { b.parentElement.querySelectorAll('[data-inf-h]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); commit(); return; }
            if (b.matches('[data-inf-move]')) { const row = b.closest('.lc-inf-row'), up = b.dataset.infMove === '-1';
                if (up && row.previousElementSibling) row.after(row.previousElementSibling); else if (!up && row.nextElementSibling) row.before(row.nextElementSibling); else return;
                commit(); (b.disabled ? row.querySelector(`[data-inf-move="${up ? 1 : -1}"]`) : b)?.focus(); return; }
            if (b.matches('[data-inf-reset]')) {
                const before = localStorage.getItem(KEY); if (before == null) return toast(T('Déjà comme au départ.'));
                try { localStorage.removeItem(KEY); } catch (_) {}
                redrawPanel(); apply(); UI().settingsRebase?.();
                A().undoToast?.(T('Infos de la barre du haut remises comme au départ'), {undo: () => { try { localStorage.setItem(KEY, before); } catch (_) {} redrawPanel(); apply(); UI().settingsRebase?.(); }});
            }
        });
        list?.addEventListener('keydown', e => {
            if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
            const row = e.target.closest?.('.lc-inf-row'); if (!row) return; e.preventDefault();
            const up = e.key === 'ArrowUp';
            if (up && row.previousElementSibling) row.after(row.previousElementSibling); else if (!up && row.nextElementSibling) row.before(row.nextElementSibling); else return;
            commit(); e.target.focus();
        });
        if (list && A().setupDragOrder) { A().setupDragOrder(list); list.addEventListener('dragend', () => setTimeout(commit, 0)); list.addEventListener('drop', e => e.preventDefault()); }
        refreshPreview();
    }
    function redrawPanel() {
        const old = document.getElementById('lc-topbar-infos'); if (!old) return;
        old.outerHTML = panelHtml();
        const fresh = document.getElementById('lc-topbar-infos'); bindPanel(fresh); UI().scan?.(fresh);
    }

    /* la ligne « 🕘 Infos » de « Ordre et visibilité des boutons » a été déplacée : le bloc prend cette place */
    function movedInList() { const c = cfg(); if (c.place === 'list' && !isDefault(c)) return; c.place = 'list'; save(c); const s = document.querySelector('#lc-topbar-infos select[data-inf="place"]'); if (s) s.value = 'list'; }

    /* ═════════ Branchements ═════════ */
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => {
        const box = document.getElementById('lc-topbar-infos'), tb = document.getElementById('lc-topbar-buttons');
        if (box && tb && tb.nextElementSibling !== box && tb.parentElement === box.parentElement) tb.after(box); // juste sous « Boutons en haut à droite »
        if (box) { bindPanel(box); refreshPreview(); } // (la barre elle-même est déjà rangée par app-apparence.js : applyTopbar)
    });
    function start() {
        ensureEl();
        const st = document.getElementById('database-status');
        if (st) new MutationObserver(() => { if (!isDefault(cfg())) render(); }).observe(st, {childList: true, characterData: true, subtree: true});
        // « Juste après le titre » : la barre des onglets peut être redessinée (ordre du menu) ; le bloc y reprend sa place
        const nav = document.querySelector('.topbar .main-nav');
        if (nav) new MutationObserver(() => { if (placing) return; const el = document.getElementById('lc-infos'), c = cfg(); if (el && !isDefault(c) && c.place === 'title' && nav.firstElementChild !== el) placeEl(el, c, true); }).observe(nav, {childList: true});
        // montré / caché depuis la liste des boutons (genealogie-topbar-buttons)
        const m = meta();
        if (m) new MutationObserver(() => { const hid = !shownInList(); if (m.classList.contains('lc-inf-hidden') !== hid) { m.classList.toggle('lc-inf-hidden', hid); floatCheck(); refreshPreview(); } }).observe(m, {attributes: true, subtree: true, attributeFilter: ['data-tb-off']});
        window.addEventListener('lcnda:lang', () => render());
        window.addEventListener('storage', e => { if (e.key === KEY || e.key === 'genealogie-topbar-buttons') apply(); }); // une autre fenêtre de l'app
        apply();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    ext.barreInfos = {KEY, ITEMS, clean, cfg, save, isDefault, place: placeNow, render: apply, movedInList, previewText: () => { const c = cfg(); if (isDefault(c)) return ''; const d = document.createElement('div'); d.innerHTML = blockParts(c, {preview: true}).html; return [...d.querySelectorAll('.lc-inf-l')].map(l => l.textContent).join(' · '); },
        timeText, dateText, fsHost, floatCheck, panelHtml};
})();
