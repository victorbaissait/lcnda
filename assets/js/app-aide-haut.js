/* LCNDA — ❓ L'aide en haut : un bouton « ? » dans la rangée des boutons carrés en haut à droite (rangé avec les autres dans
 * Réglages → Apparence → « Boutons en haut à droite », montré au départ ; touche « ? » hors d'une case de texte).
 * Il ouvre une seule fenêtre, avec une seule case : « Que veux-tu faire ou savoir ? ». En tapant, une seule liste mêle deux sortes
 * de réponses, bien marquées :
 *   ▶ Faire      : les intentions de « 🧭 Je veux… » (app-je-veux-moteur.js) — un clic, et l'app y emmène (le dernier bouton reste à toi) ;
 *   ? Comprendre : les réponses de la FAQ (heritage-more.js, dans la langue choisie), qui s'ouvrent sur place.
 * Sans rien taper : quelques actions proposées (tes ⭐ et tes récents de « Je veux… » d'abord) et les thèmes de la FAQ.
 * ↑ ↓ pour choisir, Entrée pour faire ou ouvrir la réponse, Échap pour fermer.
 * En mode consultation, ce qui modifie la base n'est pas proposé. Tout se passe sur l'ordinateur, sans Internet.
 * La page Réglages → FAQ / tuto montre aussi « ▶ Faire » au-dessus des réponses quand on y cherche.
 * Les entrées de « Je veux… » (⌘K, Recherche, widget, bouton 🧭) et la page FAQ restent comme avant.
 * En bas : « 📜 Crédits et licences » (app-donnees-plus-outils.js), aussi dans Réglages → ❓ Aide et le menu Aide de l'app de bureau.
 * Textes : assets/i18n/src/aide-haut.tsv. Essais : tests/test-aide-haut.js.
 * API : LCNDA_EXT.aideHaut = {open(q), close(), actionsFor(q)}. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const JV = () => ext.jeVeux;
    const jvOn = () => { try { return !!JV()?.settings().on; } catch (_) { return false; } };
    const lang = () => window.LCNDA_I18N?.lang || 'fr';
    const SUGG = ['print_tree', 'add_person', 'tree', 'backup', 'book', 'tour']; // proposés sans rien taper (après tes ⭐ et tes récents)
    const N_DO = 3, N_FAQ = 5;
    /** une action qu'on peut proposer ici : pas « Lire la FAQ » (on y est), rien qui modifie en mode consultation */
    const actOk = it => !!it && it.id !== 'faq' && !(kiosk() && !it.ro);

    /* ═════ le moteur de « Je veux… », chargé à la première ouverture ═════ */
    async function engine() {
        if (!jvOn()) return null;
        try { const ui = await JV().load(); return ui && ext.jeVeuxEngine ? ui : null; } catch (_) { return null; }
    }
    /** ▶ Faire : les intentions qui répondent à la phrase → {u, list} */
    async function actionsFor(q) {
        const text = String(q || '').trim();
        if (text.length < 3) return {u: null, list: []};
        const ui = await engine(); if (!ui) return {u: null, list: []};
        const E = ext.jeVeuxEngine, reg = ui.reg();
        const pre = E.analyse(text, reg);
        const u = await Promise.race([ui.understand(text).catch(() => pre), new Promise(r => setTimeout(() => r(pre), 700))]);
        const r = E.rank(u, reg);
        if (!r.length || E.confidence(u, r) === 'none') return {u, list: []};
        const best = r[0].s;
        return {u, list: r.filter(x => x.s >= Math.max(3, best * .5)).map(x => x.it).filter(actOk).slice(0, N_DO)};
    }
    function suggestions(ui) {
        if (!ui) return [];
        const reg = ui.reg(), h = JV().hist(), by = id => reg.find(i => i.id === id);
        return [...new Set([...h.fav.map(f => f.id), ...h.recent.map(r => r.id), ...SUGG])].map(by).filter(actOk).slice(0, 4);
    }
    const faqHits = q => { try { return (ext.faqSearch?.(q) || []).slice(0, N_FAQ); } catch (_) { return []; } };
    const faqGroups = () => { try { return ext.faqList?.() || []; } catch (_) { return []; } };

    /* ═════ la fenêtre ═════ */
    const P = {el: null, input: null, list: null, items: [], active: 0, seq: 0, u: null, cat: -1, timer: 0, back: null};
    const doRow = (it, i) => `<li role="option" id="ah-o-${i}" class="ah-opt is-do" data-ah-i="${i}" aria-selected="false"><span class="ah-mark" aria-hidden="true">▶</span><span class="ah-ico" aria-hidden="true">${esc(it.icon)}</span><span class="ah-txt"><b>${esc(it.nameT)}</b><small>${esc(it.pathT.join(' › '))}</small></span></li>`;
    const faqRow = (h, i) => `<li role="option" id="ah-o-${i}" class="ah-opt is-faq" data-ah-i="${i}" aria-selected="false" aria-expanded="false" data-i18n-off${h.fr ? ' lang="fr"' : ''}><span class="ah-mark" aria-hidden="true">?</span><span class="ah-txt"><b>${esc(h.q)}</b>${h.group ? `<small>${esc(h.group)}</small>` : ''}<span class="ah-answer" hidden>${esc(h.a)}</span></span><span class="ah-more" aria-hidden="true">▾</span></li>`;
    const catRow = (g, i) => `<li role="option" id="ah-o-${i}" class="ah-opt is-cat" data-ah-i="${i}" aria-selected="false"><span class="ah-mark" aria-hidden="true">?</span><span class="ah-txt"><b>${esc(g.label)}</b></span><small class="ah-n">${g.rows.length}</small></li>`;
    const sec = (kind, title, note = '') => `<li role="presentation" class="ah-sec is-${kind}"><span class="ah-sec-t">${kind === 'do' ? '▶' : '?'} ${esc(title)}</span>${note ? `<small>${esc(note)}</small>` : ''}</li>`;

    function draw({acts = [], hits = [], cats = null, catOf = null, empty = false, none = false}) {
        const items = [], parts = [];
        if (acts.length) { parts.push(sec('do', T('Faire'), empty ? T('Pour commencer') : T('L’app t’y emmène en un clic'))); acts.forEach(it => { parts.push(doRow(it, items.length)); items.push({kind: 'do', it}); }); }
        if (catOf) {
            parts.push(sec('faq', T('Comprendre'), catOf.label));
            parts.push(`<li role="option" id="ah-o-${items.length}" class="ah-opt is-back" data-ah-i="${items.length}" aria-selected="false"><span class="ah-mark" aria-hidden="true">←</span><span class="ah-txt"><b>${esc(T('Tous les thèmes de la FAQ'))}</b></span></li>`); items.push({kind: 'back'});
            catOf.rows.forEach(r => { parts.push(faqRow({q: r.q, a: r.a, fr: lang() !== 'fr' && !r.ta}, items.length)); items.push({kind: 'faq'}); });
        } else if (cats) {
            parts.push(sec('faq', T('Comprendre'), T('Les thèmes de la FAQ')));
            cats.forEach((g, k) => { parts.push(catRow(g, items.length)); items.push({kind: 'cat', k}); });
        } else if (hits.length) {
            parts.push(sec('faq', T('Comprendre'), T('Les réponses de la FAQ')));
            hits.forEach(h => { parts.push(faqRow(h, items.length)); items.push({kind: 'faq'}); });
        }
        if (none) parts.push(`<li role="presentation" class="ah-none"><span aria-hidden="true">🔍</span> ${esc(T('Rien avec ces mots. Essaie d’autres mots (« photo », « sauvegarde », « arbre »…), ou ouvre toute la FAQ.'))}</li>`);
        P.items = items; P.active = items.length ? 0 : -1;
        P.list.innerHTML = parts.join('');
        P.el.querySelector('[data-ah-live]').textContent = none ? T('Rien trouvé.') : T('{a} à faire, {b} à lire', {a: acts.length, b: items.filter(x => x.kind === 'faq').length});
        mark();
    }
    function mark(scroll = true) {
        const opts = [...P.list.querySelectorAll('[role="option"]')];
        opts.forEach((o, i) => { const on = i === P.active; o.classList.toggle('is-active', on); o.setAttribute('aria-selected', on ? 'true' : 'false'); });
        const cur = opts[P.active];
        if (cur) { P.input.setAttribute('aria-activedescendant', cur.id); if (scroll) cur.scrollIntoView({block: 'nearest'}); } else P.input.removeAttribute('aria-activedescendant');
    }
    async function paint() {
        const q = P.input.value.trim(), id = ++P.seq;
        if (q.length < 2) {
            const ui = await engine(); if (id !== P.seq || !P.el) return;
            const groups = faqGroups();
            if (P.cat >= 0 && groups[P.cat]) return draw({acts: [], catOf: groups[P.cat]});
            return draw({acts: suggestions(ui), cats: groups, empty: true});
        }
        P.cat = -1;
        const hits = faqHits(q);
        const {u, list} = await actionsFor(q);
        if (id !== P.seq || !P.el) return;
        P.u = u;
        draw({acts: list, hits, none: !list.length && !hits.length});
    }
    function choose(i) {
        const x = P.items[i]; if (!x) return;
        P.active = i; mark(false);
        if (x.kind === 'do') { const it = x.it, u = P.input.value.trim() ? P.u : null; close({restore: false}); ext.jeVeuxUI?.go(it, u); return; }
        if (x.kind === 'cat') { P.cat = x.k; paint().then(() => { P.active = 1; mark(); }); return; }
        if (x.kind === 'back') { const k = P.cat; P.cat = -1; paint().then(() => { const j = P.items.findIndex(y => y.kind === 'cat' && y.k === k); if (j >= 0) { P.active = j; mark(); } }); return; }
        if (x.kind === 'faq') {
            const li = P.list.querySelector(`[data-ah-i="${i}"]`), ans = li?.querySelector('.ah-answer'); if (!ans) return;
            const open = ans.hidden; ans.hidden = !open; li.setAttribute('aria-expanded', open ? 'true' : 'false'); li.classList.toggle('is-open', open);
            if (open) li.scrollIntoView({block: 'nearest'});
        }
    }
    function open(q = '') {
        if (P.el) { P.input.focus(); if (q) { P.input.value = q; schedule(0); } return; }
        document.getElementById('quick-search')?.remove();
        P.back = document.activeElement; P.cat = -1; P.u = null;
        const el = document.createElement('div'); el.id = 'aide-haut'; el.className = 'ah-backdrop';
        el.innerHTML = `<div class="ah-panel" role="dialog" aria-modal="true" aria-labelledby="ah-title">
            <div class="ah-head"><h2 id="ah-title"><span aria-hidden="true">❓</span> ${esc(T('Aide'))}</h2><small>${esc(T('FAQ et « Je veux faire »'))}</small><button type="button" class="icon-button ah-x" data-ah-close aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <label class="ah-search"><span aria-hidden="true">🔎</span><input type="search" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="ah-list" placeholder="${esc(T('Que veux-tu faire ou savoir ?'))}" aria-label="${esc(T('Que veux-tu faire ou savoir ?'))}" autocomplete="off" spellcheck="false"></label>
            ${kiosk() ? `<p class="ah-kiosk" role="status">🔒 ${esc(T('Mode consultation : seules les actions qui ne changent rien sont proposées.'))}</p>` : ''}
            <ul class="ah-list" id="ah-list" role="listbox" aria-label="${esc(T('Que veux-tu faire ou savoir ?'))}"></ul>
            <p class="sr-only" aria-live="polite" data-ah-live></p>
            <div class="ah-foot"><button type="button" class="button small secondary" data-ah-faq>📖 ${esc(T('Toute la FAQ'))}</button>${ext.tour ? `<button type="button" class="button small secondary" data-ah-tour>▶ ${esc(T('Visite guidée'))}</button>` : ''}${jvOn() ? `<button type="button" class="button small secondary" data-ah-jv>🧭 ${esc(T('Plus de choix : Je veux…'))}</button>` : ''}${ext.donneesPlusOutils?.credits ? `<button type="button" class="button small secondary" data-ah-credits>📜 ${esc(T('Crédits et licences'))}</button>` : ''}<small class="muted">${esc(T('↑ ↓ pour choisir · Entrée : faire ou lire · Échap pour fermer'))}</small></div>
        </div>`;
        document.body.append(el);
        P.el = el; P.input = el.querySelector('input'); P.list = el.querySelector('.ah-list');
        P.input.value = q;
        document.getElementById('aide-haut-open')?.setAttribute('aria-expanded', 'true');
        P.input.addEventListener('input', () => schedule());
        el.addEventListener('keydown', onKey, true); // avant la case de recherche (qui viderait le texte à Échap)
        el.addEventListener('mousedown', e => { if (e.target === el) e.preventDefault(); });
        el.addEventListener('click', e => {
            if (e.target === el || e.target.closest('[data-ah-close]')) { close(); return; }
            if (e.target.closest('[data-ah-faq]')) { const q2 = P.input.value.trim(); close({restore: false}); window.LCNDA_UI?.openFaq?.(q2); return; }
            if (e.target.closest('[data-ah-tour]')) { close({restore: false}); setTimeout(() => { if (!ext.tour?.start({force: true})) window.LCNDA_APP?.toast?.(ext.tour?.why?.() || T('La visite guidée n’est pas possible ici.')); }, 60); return; } // ▶ la visite guidée (premiers pas), relançable ici
            if (e.target.closest('[data-ah-credits]')) { close({restore: false}); ext.donneesPlusOutils?.credits?.(); return; } // 📜 les sources et licences des données installées
            if (e.target.closest('[data-ah-jv]')) { const q2 = P.input.value.trim(); close({restore: false}); JV()?.open(q2); return; }
            const li = e.target.closest('[role="option"][data-ah-i]');
            if (li) { if (e.target.closest('.ah-answer')) return; choose(Number(li.dataset.ahI)); P.input.focus({preventScroll: true}); }
        });
        P.input.focus();
        paint();
    }
    function schedule(ms = 110) { clearTimeout(P.timer); P.timer = setTimeout(paint, ms); }
    function close({restore = true} = {}) {
        if (!P.el) return;
        clearTimeout(P.timer); P.seq++;
        P.el.remove(); P.el = null; P.items = [];
        document.getElementById('aide-haut-open')?.setAttribute('aria-expanded', 'false');
        if (restore && P.back && P.back.isConnected) { try { P.back.focus(); } catch (_) {} }
        P.back = null;
    }
    function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (P.cat >= 0 && !P.input.value.trim()) { choose(P.items.findIndex(x => x.kind === 'back')); return; } close(); return; }
        const n = P.items.length;
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); P.active = (P.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; mark(); return; }
        if ((e.key === 'Home' || e.key === 'End') && n && e.target !== P.input) { e.preventDefault(); P.active = e.key === 'Home' ? 0 : n - 1; mark(); return; }
        if (e.key === 'Enter' && e.target === P.input) { e.preventDefault(); clearTimeout(P.timer); if (P.active >= 0) choose(P.active); return; }
        if (e.key === 'Tab') { // on reste dans la fenêtre
            const f = [...P.el.querySelectorAll('input, button:not([disabled])')].filter(x => x.offsetParent !== null);
            if (!f.length) return;
            const i = f.indexOf(document.activeElement);
            if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
        }
    }

    /* ═════ le bouton « ? » de la barre du haut (rangé par app-apparence.js, clé « aide ») ═════ */
    function labelButton(b) {
        b.title = T('Aide : la FAQ et « Je veux faire » (touche ?)');
        b.setAttribute('aria-label', T('Aide'));
    }
    function topButton() {
        const meta = document.querySelector('.topbar .topbar-meta'); if (!meta) return false;
        let b = document.getElementById('aide-haut-open');
        if (!b) {
            b = document.createElement('button'); b.type = 'button'; b.id = 'aide-haut-open'; b.className = 'screen-tool ah-topbtn';
            b.innerHTML = '<span aria-hidden="true">?</span>';
            b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
            b.addEventListener('click', () => (P.el ? close() : open('')));
            meta.insertBefore(b, meta.querySelector(':scope > .status-dot'));
        }
        labelButton(b);
        return true;
    }
    if (!topButton()) document.addEventListener('DOMContentLoaded', topButton, {once: true});
    window.addEventListener('lcnda:lang', () => { const b = document.getElementById('aide-haut-open'); if (b) labelButton(b); });

    /* la touche « ? » : hors d'une case de texte, sans fenêtre ouverte (F1 reste la liste des raccourcis) */
    window.addEventListener('keydown', e => {
        if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.repeat || e.isComposing) return;
        const t = e.target;
        if (t && t.nodeType === 1 && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (P.el || document.querySelector('dialog[open], #quick-search') || document.documentElement.classList.contains('ms-open') || document.documentElement.classList.contains('is-embedded')) return;
        e.preventDefault(); open('');
    });

    /* ═════ la page Réglages → FAQ / tuto : « ▶ Faire » au-dessus des réponses quand on cherche ═════ */
    const PG = {timer: 0, u: null, acts: []};
    window.addEventListener('input', e => { // après la recherche de la FAQ (heritage-more.js, sur document)
        const input = e.target.closest?.('[data-faq-q]'); if (!input) return;
        clearTimeout(PG.timer); PG.timer = setTimeout(() => faqPage(input), 140);
    });
    async function faqPage(input) {
        const q = input.value, res = input.closest('.h-faq')?.querySelector('[data-faq-results]'); if (!res) return;
        res.querySelector(':scope > .ah-pdo')?.remove();
        if (res.hidden || q.trim().length < 3) return;
        const {u, list} = await actionsFor(q);
        if (input.value !== q || !res.isConnected || res.hidden || !list.length) return;
        res.querySelector(':scope > .ah-pdo')?.remove();
        PG.u = u; PG.acts = list;
        const box = document.createElement('div'); box.className = 'ah-pdo';
        box.innerHTML = `<p class="ah-pdo-h"><b>▶ ${esc(T('Faire'))}</b> <small>${esc(T('L’app t’y emmène en un clic'))}</small></p>
            <div class="ah-pdo-list">${list.map((it, i) => `<button type="button" class="ah-pdo-go" data-ah-pgo="${i}"><span class="ah-ico" aria-hidden="true">${esc(it.icon)}</span><span class="ah-txt"><b>${esc(it.nameT)}</b><small>${esc(it.pathT.join(' › '))}</small></span><span class="ah-mark" aria-hidden="true">▶</span></button>`).join('')}</div>
            <p class="ah-pdo-h is-faq"><b>? ${esc(T('Comprendre'))}</b></p>`;
        res.prepend(box);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-ah-pgo]'); if (!b) return;
        const it = PG.acts[Number(b.dataset.ahPgo)]; if (!it) return;
        e.preventDefault(); ext.jeVeuxUI?.go(it, PG.u);
    });

    ext.aideHaut = {open, close, actionsFor, isOpen: () => !!P.el};
})();
