/* LCNDA — 💡 Idées inattendues, suite (lot « a », idées 1 à 10) : ce qui reste chargé au démarrage (petit). Maquette VALIDÉE :
 * docs/design/idees-inattendues-2.html (« Regarder, lire, écouter » et « Écrire et garder »).
 *  - les entrées dans Listes (🎬 Ma vidéothèque, 📖 Ma liseuse, ☎️ Répondeur des souvenirs, 💬 Messages d'un proche, 📨 Boîtes mail .mbox
 *    dans « Médias et documents » ; 🔗 Signets dans « Archives et sources » ; 📚 Wiki et ✍️ Atelier du roman dans « Créer et raconter » ;
 *    ⏰ Réveil et 🖼️ Écran de veille dans « Recherche et organisation »), ⌘K, 🧭 Je veux… ;
 *  - le bloc « 🔗 Signets » de la fiche ; « 📚 » dans « Cité dans » (ouvre la page du wiki) ; les thèmes du 🎧 Mur des voix ;
 *  - 🖼️ l'écran de veille (rien ne bouge depuis N minutes) et ⏰ le réveil / le carillon : ils ne marchent QUE pendant que l'app est ouverte.
 *  Le reste (les écrans) : à la première ouverture, LCNDA_LAZY.load('inattendues2a') (app-a-la-demande.js) :
 *    app-inattendues-2a-core.js (le calcul), heritage-inattendues-2a.js (vidéothèque, liseuse, wiki, roman),
 *    heritage-inattendues-2a-b.js (répondeur, messages, mbox, signets, réveil, écran de veille). Serveur : lib/inattendues_2a.php.
 *  🔒 En consultation et pour un invité du réseau : lecture seule, rien n'est envoyé ; jamais les messages, les mails, les brouillons ;
 *     jamais une personne vivante ou confidentielle. Réglages : localStorage genealogie-inattendues-2a (défaut du site possible).
 *  Essai : tests/test-inattendues-2a.js */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.lists = ext.lists || {}; ext.personBlocks = ext.personBlocks || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const GUEST = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-lan-guest');
    const RO = () => document.body.classList.contains('is-kiosk') || GUEST() || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-inattendues-2a';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const setPrefs = (part, o) => { try { const p = prefs(); p[part] = {...(p[part] || {}), ...o}; localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} };

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function ensure() {
        if (ext.i2a?.ready) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('inattendues2a') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.i2a?.ready; });
        return loading;
    }
    /* les pages, rangées dans Listes : [clé, ordre, nom, groupe, après] */
    const PAGES = [
        ['i2a_videos', '04c1', '🎬 Ma vidéothèque', 'g_docs', 'videos'], ['i2a_livres', '04c2', '📖 Ma liseuse', 'g_docs', 'i2a_videos'],
        ['i2a_repondeur', '04c3', '☎️ Répondeur des souvenirs', 'g_docs', 'i2a_livres'], ['i2a_messages', '04c4', '💬 Messages d’un proche', 'g_docs', 'i2a_repondeur'],
        ['i2a_mbox', '04c5', '📨 Boîtes mail (.mbox)', 'g_docs', 'i2a_messages'], ['i2a_signets', '04c6', '🔗 Signets par ancêtre', 'g_sources', 'external_links'],
        ['i2a_wiki', '04c7', '📚 Wiki de la famille', 'g_create', 'topic_sheets_list'], ['i2a_roman', '04c8', '✍️ Atelier du roman familial', 'g_create', 'i2a_wiki'],
        ['i2a_reveil', '09d1', '⏰ Réveil et horloge de la famille', 'g_research', 'world_clocks'], ['i2a_veille', '09d2', '🖼️ Écran de veille de la famille', 'g_research', 'i2a_reveil']];
    ext.i2aGo = ext.i2aGo || null;
    /** ouvrir une page : key (i2a_…), opts (ex. {page: 12} pour le wiki, {person: 3}) */
    function open(key, opts = {}) {
        const S = A().state; if (!S) return;
        document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('is-full')) d.close(); });
        ext.i2aGo = {key, ...opts}; S.listType = key; A().setModule?.('listes');
    }
    async function render(key, token) {
        const w = document.getElementById('workspace'); if (!w) return;
        const label = (PAGES.find(p => p[0] === key) || [])[2] || '';
        if (!ext.i2a?.ready) w.innerHTML = `<section class="page i2a-page">${UI().spinner ? UI().spinner(T('On prépare la page…')) : esc(T('On prépare la page…'))}</section>`;
        const ok = await ensure();
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (!ok) { w.innerHTML = `<section class="page i2a-page">${UI().notice ? UI().notice('error', T('{x} n’a pas pu se charger. Recharge la page.', {x: T(label)})) : ''}</section>`; return; }
        const go = ext.i2aGo && ext.i2aGo.key === key ? ext.i2aGo : {}; ext.i2aGo = null;
        return ext.i2a.render(key, token, go);
    }
    PAGES.forEach(([k]) => { ext.lists[k] = token => render(k, token ?? A().state?.workspaceToken); });
    /* app-listes.js ne connaît pas ces pages : elles passent par ext.listHandler (enchaîné, comme 🎙 podcasts) */
    (function chain() {
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._i2a) return;
        const prev = ext.listHandler, h = type => (PAGES.some(p => p[0] === type) ? (tok => render(type, tok)) : prev?.(type) || null); h._i2a = true; h._prev = prev; ext.listHandler = h;
    })();
    function addLists() {
        const app = A(); if (!Array.isArray(app.defaultListTypes)) return false;
        PAGES.forEach(([k, ord, label, g, after]) => {
            if (!app.defaultListTypes.some(x => x[0] === k)) app.defaultListTypes.push([k, ord, label]);
            const G = (ext.listGroupDefaults || []).find(x => x[0] === g); if (G && Array.isArray(G[3]) && !G[3].includes(k)) { const i = G[3].indexOf(after); G[3].splice(i >= 0 ? i + 1 : G[3].length, 0, k); }
        });
        return true;
    }
    addLists(); document.addEventListener('DOMContentLoaded', addLists, {once: true});
    ext.i2aOpen = open; ext.i2aEnsure = ensure; ext.i2aPrefs = {get: prefs, set: setPrefs, KEY};

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    const WORDS = {i2a_videos: 'video videos film films videotheque cinema famille super8 camescope chapitre reprise', i2a_livres: 'liseuse livre livres epub pdf lire lecture ebook marque page surligner',
        i2a_repondeur: 'repondeur souvenir souvenirs voix theme hasard ecouter enregistrement', i2a_messages: 'sms message messages conversation telephone disparu bulles',
        i2a_mbox: 'mbox boite mail mails courriel courriels correspondance', i2a_signets: 'signet signets lien liens favori favoris adresse web ancetre',
        i2a_wiki: 'wiki page pages histoire maison village', i2a_roman: 'roman recit ecrire livre atelier personnages chronologie brouillon',
        i2a_reveil: 'reveil alarme horloge carillon anniversaire heure', i2a_veille: 'veille ecran cadre photo diaporama salon'};
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        return PAGES.filter(p => !(GUEST() && ['i2a_messages', 'i2a_mbox', 'i2a_roman'].includes(p[0]))).filter(p => w.every(x => fold(`${T(p[2])} ${p[2]} ${WORDS[p[0]]}`).includes(x)))
            .map(p => ({label: T(p[2]), hint: T('Listes'), go: () => open(p[0])})).slice(0, 6);
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('i2a_videos', 'outils', '🎬', 'Regarder les films de famille', 'Ma vidéothèque : par année, par personne, par lieu ; chapitres ; reprise là où tu t’étais arrêté.', ['Listes', '🎬 Ma vidéothèque'], {act: ['voir', 'regarder'], obj: ['media'], words: WORDS.i2a_videos, phrases: ['regarder un film de famille', 'mes videos de famille'], go: () => open('i2a_videos')}),
        H('i2a_livres', 'outils', '📖', 'Lire un livre numérique (EPUB, PDF)', 'Ma liseuse : marque-pages, surlignage, notes, mode nuit ; un livre peut être lié à un ancêtre ou à un lieu.', ['Listes', '📖 Ma liseuse'], {act: ['voir', 'lire'], obj: ['media'], words: WORDS.i2a_livres, phrases: ['lire un epub', 'lire un livre'], go: () => open('i2a_livres')}),
        H('i2a_messages', 'saisir', '💬', 'Garder les messages d’un proche disparu', 'Importer une sauvegarde de SMS (XML) ou une conversation exportée en texte : bulles, recherche, livre à imprimer. Confidentiel.', ['Listes', '💬 Messages d’un proche'], {act: ['importer', 'garder'], obj: ['media'], ro: false, words: WORDS.i2a_messages, phrases: ['garder ses sms', 'importer des sms'], go: () => open('i2a_messages')}),
        H('i2a_wiki', 'saisir', '📚', 'Écrire une page du wiki de la famille', 'Des pages libres reliées entre elles, avec les liens « @personne » et « pages qui en parlent ».', ['Listes', '📚 Wiki de la famille'], {act: ['ecrire', 'ajouter'], obj: ['famille'], ro: false, words: WORDS.i2a_wiki, phrases: ['ecrire l histoire de la maison'], go: () => open('i2a_wiki')}),
        H('i2a_reveil', 'outils', '⏰', 'Être réveillé par la voix d’un proche', 'Un réveil ou un carillon avec un enregistrement de la famille ; l’anniversaire du jour annoncé. Seulement quand l’app est ouverte.', ['Listes', '⏰ Réveil'], {act: ['regler'], obj: ['famille'], words: WORDS.i2a_reveil, phrases: ['reveil avec la voix de grand pere'], go: () => open('i2a_reveil')}),
    ]);

    /* ═════════ 📚 « Cité dans » → la page du wiki ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-i2a-wiki-open]'); if (b) { e.preventDefault(); open('i2a_wiki', {page: Number(b.dataset.i2aWikiOpen)}); }
    });

    /* ═════════ 🔗 « Signets » sur la fiche ═════════ */
    function regBlocks() {
        const B = A().defaultPersonBlocks; if (!Array.isArray(B)) return false;
        if (!B.some(b => b[0] === 'i2a_signets')) { B.push(['i2a_signets', '🔗 Signets']); if (A().defaultPersonBlockSpans) A().defaultPersonBlockSpans.i2a_signets ||= '6'; }
        return true;
    }
    if (!regBlocks()) document.addEventListener('DOMContentLoaded', regBlocks, {once: true});
    ext.personBlocks.i2a_signets = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal') return '';
        if (RO() && (p.living_status === 'living' || Number(p.is_private) === 1)) return '';
        return A().card(index, T('🔗 Signets'), '', `<div class="i2a-pbm" data-i2a-pbm="${Number(p.id)}"></div>`, 'span-6').replace('<section class="card ', '<section hidden class="card ');
    };
    const host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch (_) { return u; } };
    const bmState = b => (b.ok === 1 ? `<span class="i2a-ok" title="${esc(T('Vérifié le {d}', {d: (b.checked_at || '').slice(0, 10)}))}">✓</span>` : b.ok === 0 ? `<span class="i2a-bad" title="${esc(b.error || T('Ne répond plus'))}">⚠</span>` : b.ok === 2 ? `<span class="muted" title="${esc(T('Le site refuse les vérifications ; la page existe sans doute'))}">?</span>` : '');
    async function drawPersonBm(h) {
        const pid = Number(h.dataset.i2aPbm); let d;
        try { d = await A().api('i2a', {op: 'bookmarks', person: pid}); } catch (_) { return; }
        const card = h.closest('section.card'); if (!h.isConnected && !window.LCNDA_SHEET_LAZY?.holds?.(h)) return; /* ⏱ un bloc en attente (app-fiche-lazy.js) se remplit quand même */
        const list = d?.bookmarks || [];
        if (!list.length && RO()) { if (card) card.hidden = true; return; }
        h.innerHTML = `${list.length ? `<ul class="i2a-bm-list">${list.map(b => `<li data-i2a-bm="${b.id}">${RO() ? `<b>${esc(b.title || host(b.url))}</b>` : `<a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(b.title || host(b.url))}</a>`} ${bmState(b)} <small class="muted">${esc(host(b.url))}</small>${b.note ? `<br><small>${esc(b.note)}</small>` : ''}${b.final_url ? `<br><small class="i2a-bad">${esc(T('A déménagé : {u}', {u: b.final_url}))}</small>` : ''}</li>`).join('')}</ul>`
            : `<p class="muted">${esc(T('Les liens utiles sur cette personne (une page d’archives, un article, un registre en ligne), avec une note.'))}</p>`}
            ${RO() ? '' : `<p class="i2a-acts"><button type="button" class="button small secondary" data-i2a-bm-add>＋ ${esc(T('Ajouter un signet'))}</button>${list.length ? ` <button type="button" class="button small secondary" data-i2a-bm-page>🔗 ${esc(T('Tous les signets'))}</button>` : ''}</p>`}`;
        if (card) card.hidden = false;
        if (h.dataset.bound) return; h.dataset.bound = '1';
        h.addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-bm-page]')) return open('i2a_signets', {person: pid});
            if (e.target.closest('[data-i2a-bm-add]')) { if (await ensure()) ext.i2a.bmDialog({person_id: pid, after: () => drawPersonBm(h)}); }
        });
    }
    (ext.afterPerson = ext.afterPerson || []).push(() => { document.querySelectorAll('#workspace [data-i2a-pbm]').forEach(drawPersonBm); });

    /* ═════════ 🎧 le mur des voix : les thèmes (☎️ Répondeur des souvenirs) ═════════ */
    const THEMES = [['guerre', '⚔️', 'La guerre'], ['ecole', '🏫', 'L’école'], ['recettes', '🍲', 'Les recettes'], ['fetes', '🎉', 'Les fêtes'], ['travail', '⚒️', 'Le travail'],
        ['enfance', '🧸', 'L’enfance'], ['chansons', '🎶', 'Les chansons'], ['amour', '💕', 'L’amour'], ['voyages', '🧳', 'Les voyages'], ['autre', '📝', 'Autre']];
    ext.voixThemes = {
        THEMES,
        label: k => { const t = THEMES.find(x => x[0] === k); return t ? `${t[1]} ${T(t[2])}` : `🏷 ${k}`; },
        async load() { try { return (await A().api('i2a', {op: 'voice_themes'})).themes || {}; } catch (_) { return {}; } },
        /** sur chaque carte du mur : ses thèmes, « 🏷 Thèmes » ; en haut : « 🎲 Un souvenir au hasard », « ☎️ Le répondeur » */
        async decorate(hostEl, list) {
            if (!hostEl || !Array.isArray(list)) return;
            const th = await this.load(); if (!hostEl.isConnected) return;
            hostEl.querySelectorAll('[data-vo]').forEach(card => {
                card.querySelector('.i2a-vo-th')?.remove();
                const k = card.dataset.vo, mine = th[k] || [];
                const div = document.createElement('div'); div.className = 'i2a-vo-th';
                div.innerHTML = `${mine.map(x => `<span class="i2a-chip">${esc(this.label(x))}</span>`).join('')}${RO() ? '' : `<button type="button" class="h-tr-link" data-i2a-vo-th="${esc(k)}">🏷 ${esc(T('Thèmes'))}</button>`}`;
                card.appendChild(div);
            });
            if (list.length && !hostEl.querySelector('.i2a-vo-bar')) {
                const bar = document.createElement('div'); bar.className = 'i2a-vo-bar';
                bar.innerHTML = `<button type="button" class="button small" data-i2a-vo-rand>🎲 ${esc(T('Écouter un souvenir au hasard'))}</button> <button type="button" class="button small secondary" data-i2a-vo-rep>☎️ ${esc(T('Le répondeur des souvenirs'))}</button>`;
                hostEl.prepend(bar);
            }
            if (hostEl.dataset.i2aVo) return; hostEl.dataset.i2aVo = '1';
            hostEl.addEventListener('click', async e => {
                if (e.target.closest('[data-i2a-vo-rep]')) return open('i2a_repondeur');
                if (e.target.closest('[data-i2a-vo-rand]')) { const au = [...hostEl.querySelectorAll('[data-vo] audio')]; if (!au.length) return; au.forEach(a => a.pause()); const a = au[Math.floor(Math.random() * au.length)]; a.closest('[data-vo]')?.scrollIntoView({block: 'center', behavior: 'smooth'}); a.currentTime = 0; a.play().catch(() => {}); return; }
                const b = e.target.closest('[data-i2a-vo-th]'); if (b && (await ensure())) ext.i2a.themeDialog(b.dataset.i2aVoTh, () => this.decorate(hostEl, list));
            });
        },
    };

    /* ═════════ 🖼️ l'écran de veille, ⏰ le réveil et le carillon (seulement pendant que l'app est ouverte) ═════════ */
    let idleT = 0, lastMove = Date.now();
    const veilleOn = () => !!prefs().veille?.on;
    const inWindow = v => { const f = v.from || '', t = v.to || ''; if (!/^\d\d:\d\d$/.test(f) || !/^\d\d:\d\d$/.test(t) || f === t) return true; const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return f < t ? hm >= f && hm < t : hm >= f || hm < t; };
    function armVeille() {
        clearTimeout(idleT); lastMove = Date.now(); if (!veilleOn()) return;
        const v = prefs().veille, min = Math.max(1, Math.min(240, Number(v.min) || 10));
        idleT = setTimeout(async () => {
            if (document.hidden || document.querySelector('dialog[open], #ms-root, .i2a-veille') || document.fullscreenElement || !inWindow(v)) return armVeille();
            if (await ensure()) ext.i2a.veilleStart({auto: true});
        }, min * 60000);
    }
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(t => window.addEventListener(t, () => { if (Date.now() - lastMove > 1500) armVeille(); }, {passive: true, capture: true}));
    document.addEventListener('DOMContentLoaded', armVeille, {once: true});
    ext.i2aArmVeille = armVeille;
    const pad = n => String(n).padStart(2, '0');
    const fired = {};
    setInterval(async () => {
        const r = prefs().reveil; if (!r) return;
        const now = new Date(), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`, stamp = `${now.toDateString()} ${hm}`;
        const due = (r.alarms || []).find(a => a && a.on && a.time === hm && (!a.days || !a.days.length || a.days.includes(now.getDay())) && fired[a.id] !== stamp);
        const chime = r.chime?.on && now.getMinutes() === 0 && fired.chime !== stamp && (!r.chime.from || !r.chime.to || (hm >= r.chime.from && hm <= r.chime.to));
        const bday = r.birthday?.on && hm === (r.birthday.time || '09:00') && fired.bday !== stamp;
        if (!due && !chime && !bday) return;
        if (due) fired[due.id] = stamp; if (chime) fired.chime = stamp; if (bday) fired.bday = stamp;
        if (!(await ensure())) return;
        if (due) ext.i2a.ring(due); else if (chime) ext.i2a.chime(now); else ext.i2a.birthdays({speak: true});
    }, 15000);
})();
