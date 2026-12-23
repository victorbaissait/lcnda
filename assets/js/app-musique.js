/* LCNDA — 🎵 Ma musique : ce qui reste chargé au démarrage (petit). Maquette VALIDÉE : docs/design/lecteur-musique.html.
 *  - l'onglet « 🎵 Ma musique » (caché au départ, proposé dans ＋ Ajouter un onglet), ⌘K, 🧭 Je veux…, le bouton « 🎵 Ouvrir Ma musique »
 *    de Listes › Audios (Médias), les 3 widgets du tableau de bord (mini-lecteur, le morceau de l'ancêtre du jour, la liste en cours),
 *    la section « 🎵 Sa musique » de la fiche d'une personne.
 *  - Le reste (le lecteur Web Audio, la bibliothèque, les listes, les imports, la radio de la famille) : à la première ouverture ou au
 *    premier ▶, LCNDA_LAZY.load('musique') (app-a-la-demande.js). Serveur : lib/musique.php. Essais : tests/test-ma-musique*.js.
 *  🔒 Rien ne part sur Internet. En consultation et pour un invité du réseau : les liens avec une personne vivante ou confidentielle
 *     ne sont jamais montrés (le serveur ne les envoie pas) ; un invité voit seulement « ce qui joue » (🎧 Écouter ensemble). */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {};
    ext.personBlocks = ext.personBlocks || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const GUEST = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-lan-guest');

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function ensure() {
        if (ext.musiqueUI?.render && ext.musiquePlayer) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('musique') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.musiqueUI?.render; });
        return loading;
    }
    /** ouvrir Ma musique : view = 'library' | 'albums' | 'artists' | 'lists' | 'ancestors' | 'family' | 'radio' | 'import' | 'settings' | 'together' ; opts : {list, person, track} */
    function open(view = '', opts = {}) {
        const st = A().state; if (!st) return;
        ext.musiqueGo = {view, ...opts};
        if (st.module === 'musique') render(++st.workspaceToken); else A().setModule?.('musique');
    }
    async function render(token) {
        const w = document.getElementById('workspace'); if (!w) return;
        if (!ext.musiqueUI?.render) w.innerHTML = `<section class="page mm-page">${UI().spinner ? UI().spinner(T('On prépare ta musique…')) : esc(T('On prépare ta musique…'))}</section>`;
        const ok = await ensure();
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (!ok) { w.innerHTML = `<section class="page mm-page">${UI().notice ? UI().notice('error', T('Ma musique n’a pas pu se charger. Recharge la page.')) : esc(T('Ma musique n’a pas pu se charger. Recharge la page.'))}</section>`; return; }
        const go = ext.musiqueGo || {}; ext.musiqueGo = null;
        return ext.musiqueUI.render(token, go);
    }
    /** lire tout de suite (charge le lecteur au besoin) : ids de morceaux */
    async function play(ids, opts = {}) { if (!(await ensure())) return; return ext.musiquePlayer.playIds(ids, opts); }
    ext.musique = {open, ensure, render, play, RO, GUEST};

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    const ENTRIES = [
        ['', '🎵', 'Ma musique', 'musique morceau morceaux chanson chansons album albums artiste lecteur ecouter bibliotheque'],
        ['lists', '📃', 'Mes listes de lecture', 'liste listes lecture playlist playlists'],
        ['import', '⤒', 'Importer des listes d’une autre application', 'importer liste playlist m3u pls xspf csv xml autre application'],
        ['ancestors', '🌳', 'La musique de mes ancêtres', 'ancetre ancetres lien lier musique famille sa musique'],
        ['radio', '📻', 'La radio de la famille', 'radio famille ancetres phrases'],
        ['family', '🎙️', 'Les enregistrements de la famille', 'enregistrement enregistrements famille voix chante joue'],
        ['together', '🎧', 'Écouter ensemble (réseau de la maison)', 'ecouter ensemble invites reseau maison tablette'],
        ['settings', '🎨', 'Habiller le lecteur de musique', 'habillage vinyle cassette radio tsf couleurs disposition visualisation egaliseur raccourcis'],
    ];
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        const hits = ENTRIES.filter(e => !(GUEST() && e[0] && e[0] !== 'together')).filter(e => w.every(x => fold(`${T(e[2])} ${e[2]} ${e[3]}`).includes(x)))
            .map(e => ({label: `${e[1]} ${T(e[2])}`, hint: T('🎵 Ma musique'), go: () => open(e[0])}));
        const lib = ext.musiqueLib?.(); // les morceaux, une fois le lecteur ouvert
        if (lib && Array.isArray(lib.tracks) && !GUEST()) {
            lib.tracks.filter(t => w.every(x => fold(`${t.title} ${t.artist} ${t.album}`).includes(x))).slice(0, 6)
                .forEach(t => hits.push({label: `🎵 ${t.title || t.file}`, hint: [t.artist, t.album].filter(Boolean).join(' · ') || T('🎵 Ma musique'), go: () => play([t.id])}));
            (lib.lists || []).filter(l => w.every(x => fold(l.name).includes(x))).slice(0, 3).forEach(l => hits.push({label: `📃 ${l.name}`, hint: T('🎵 Ma musique · liste'), go: () => open('lists', {list: l.id})}));
        }
        return hits.slice(0, 10);
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('mm_home', 'outils', '🎵', 'Écouter ma musique', 'Un lecteur à part, pour tes propres fichiers : albums, artistes, listes, aléatoire, paroles, égaliseur. Rien en ligne.', ['🎵 Ma musique'], {act: ['voir', 'ouvrir'], obj: ['media'], words: 'musique ecouter lecteur morceau chanson album artiste mp3 flac', phrases: ['ecouter de la musique', 'lire ma musique', 'mes chansons'], go: () => open('')}),
        H('mm_import', 'outils', '⤒', 'Importer mes listes de lecture d’une autre application', 'Fichiers M3U, PLS, XSPF, CSV ou la bibliothèque XML d’un ancien logiciel de musique : les morceaux sont retrouvés chez toi, les autres restent « manquants ».', ['🎵 Ma musique', '⤒ Importer'], {act: ['importer'], obj: ['media'], ro: false, words: 'importer playlist liste m3u pls xspf csv', phrases: ['importer une playlist', 'importer mes listes'], go: () => open('import')}),
        H('mm_link', 'saisir', '🌳', 'Lier une musique à un ancêtre', 'Sa chanson préférée, celle de son mariage, celle qu’il jouait : elle apparaît dans « 🎵 Sa musique » sur sa fiche.', ['🎵 Ma musique', '🌳 Par ancêtre'], {act: ['ajouter', 'lier'], obj: ['personne', 'media'], ro: false, words: 'lier musique ancetre chanson mariage preferee', phrases: ['la chanson de mon grand-pere', 'musique de mon ancetre'], go: () => open('ancestors')}),
        H('mm_radio', 'montrer', '📻', 'Écouter la radio de la famille', 'Les morceaux liés à tes ancêtres, avec une phrase dite entre deux : « Jeanne MAZAUD dansait sur cette valse en 1925 ».', ['🎵 Ma musique', '📻 Radio de la famille'], {act: ['voir', 'ecouter'], obj: ['famille'], words: 'radio famille ancetres', phrases: ['radio de la famille'], go: () => open('radio')}),
    ]);

    /* ═════════ Médias : Listes › Audios → « 🎵 Ouvrir Ma musique » ═════════ */
    let decoT = 0;
    function decorate() {
        const S = A().state; if (S?.module !== 'listes' || S.listType !== 'audios' || GUEST()) return;
        const h = document.querySelector('#workspace .page-header .page-actions, #workspace .page-actions'); if (!h || h.querySelector('[data-mm-audios]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button secondary'; b.dataset.mmAudios = '1'; b.textContent = `🎵 ${T('Ouvrir Ma musique')}`;
        b.title = T('Ta musique à toi, dans un lecteur à part : les sons des médias peuvent y être ajoutés (sans les recopier).');
        b.addEventListener('click', () => open('library')); h.appendChild(b);
    }
    new MutationObserver(() => { clearTimeout(decoT); decoT = setTimeout(decorate, 300); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════ la bibliothèque, lue au besoin (widgets, fiche) ═════════ */
    let libP = null, libAt = 0;
    function lightLib() {
        if (ext.musiqueLib?.()) return Promise.resolve(ext.musiqueLib());
        if (!libP || Date.now() - libAt > 60000) { libAt = Date.now(); libP = A().api('musique', {op: 'library'}).catch(() => null); }
        return libP;
    }

    /* ═════════ 🧩 les widgets du tableau de bord ═════════ */
    const W = [['mm_mini', '🎵 Ma musique : le mini-lecteur', '6', 'Lecture / pause, morceau suivant, ce qui joue. Le lecteur se charge au premier ▶.'],
        ['mm_day', '🌳 Le morceau de l’ancêtre du jour', '6', 'Chaque jour, un morceau lié à un ancêtre, avec la raison du lien. Jamais une personne vivante ou confidentielle en consultation.'],
        ['mm_list', '📃 Ma musique : la liste en cours', '6', 'Les prochains morceaux de la file de lecture.']];
    function regWidgets() {
        const app = A(); if (!Array.isArray(app.defaultDashboardBlocks)) return false;
        W.forEach(([k, l, span, info]) => { if (!app.defaultDashboardBlocks.some(x => x[0] === k)) { app.defaultDashboardBlocks.push([k, l]); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = span; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = T(info); } });
        const B = app.defaultPersonBlocks;
        if (Array.isArray(B) && !B.some(b => b[0] === 'mm_person')) { B.push(['mm_person', '🎵 Sa musique']); if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans.mm_person ||= '12'; }
        return true;
    }
    if (!regWidgets()) document.addEventListener('DOMContentLoaded', regWidgets, {once: true});
    const boxId = p => p + Math.random().toString(36).slice(2, 9);
    const spin = () => (UI().spinner ? UI().spinner(T('Lecture…'), {inline: true}) : '');
    /** le mini-lecteur : lit l'état gardé (même sans lecteur chargé) */
    function miniState() { try { const s = JSON.parse(localStorage.getItem('lcnda-musique-file') || 'null'); return s && typeof s === 'object' ? s : null; } catch (_) { return null; } }
    ext.dashboard.mm_mini = {render: (index, widget, span) => {
        const id = boxId('mmw-');
        setTimeout(() => {
            const box = document.getElementById(id); if (!box) return;
            const draw = () => {
                const P = ext.musiquePlayer, cur = P?.current?.() || miniState()?.cur || null, playing = !!P?.playing?.();
                box.innerHTML = `<div class="mm-wmini"><div class="mm-wnow">${cur ? `<b>${esc(cur.title || '')}</b><small class="muted">${esc(cur.artist || '')}</small>` : `<span class="muted">${esc(T('Rien en cours.'))}</span>`}</div>
                    <div class="mm-wbtns"><button type="button" class="button small secondary" data-mmw="prev" aria-label="${esc(T('Morceau précédent'))}">⏮</button><button type="button" class="button small" data-mmw="toggle" aria-label="${esc(playing ? T('Pause') : T('Lecture'))}">${playing ? '⏸' : '▶'}</button><button type="button" class="button small secondary" data-mmw="next" aria-label="${esc(T('Morceau suivant'))}">⏭</button><button type="button" class="button small secondary" data-mmw="open">🎵 ${esc(T('Ouvrir'))}</button></div></div>`;
            };
            draw(); document.addEventListener('lcnda:musique', () => { if (box.isConnected) draw(); });
            box.addEventListener('click', async e => {
                const b = e.target.closest('[data-mmw]'); if (!b) return;
                if (b.dataset.mmw === 'open') return open('');
                if (!(await ensure())) return; const P = ext.musiquePlayer;
                if (b.dataset.mmw === 'toggle') P.toggle(); else if (b.dataset.mmw === 'next') P.next(); else P.prev();
            });
        }, 0);
        return A().card(index, T('🎵 Ma musique'), '', `<div id="${id}">${spin()}</div>`, span);
    }};
    ext.dashboard.mm_day = {render: (index, widget, span) => {
        const id = boxId('mmd-');
        setTimeout(async () => {
            const box = document.getElementById(id); if (!box) return;
            const lib = await lightLib();
            const tracks = new Map((lib?.tracks || []).map(t => [t.id, t])), persons = lib?.persons || {};
            const pairs = (lib?.links || []).filter(l => tracks.has(l.track_id) && persons[l.person_id] && !persons[l.person_id].living);
            const pick = pairs.length ? pairs[(() => { const d = new Date(), k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; let h = 2166136261; for (const c of k) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h % pairs.length; })()] : null;
            if (!pick) { box.innerHTML = `<p class="muted">${esc(T('Lie un morceau à un ancêtre (🎵 Ma musique › 🌳 Par ancêtre) : il apparaîtra ici, un par jour.'))}</p>`; return; }
            const t = tracks.get(pick.track_id), p = persons[pick.person_id];
            box.innerHTML = `<div class="mm-wday"><p><b>${esc(t.title || t.file)}</b>${t.artist ? ` <span class="muted">· ${esc(t.artist)}</span>` : ''}</p><p>${esc(p.name)}${pick.note ? ` — ${esc(pick.note)}` : ''}</p><div class="mm-wbtns"><button type="button" class="button small" data-mmd-play="${Number(t.id)}">▶ ${esc(T('Écouter'))}</button><button type="button" class="button small secondary" data-mmd-person="${Number(p.id)}">👤 ${esc(T('Sa fiche'))}</button></div></div>`;
            box.addEventListener('click', e => { const b = e.target.closest('[data-mmd-play]'); if (b) play([Number(b.dataset.mmdPlay)]); const q = e.target.closest('[data-mmd-person]'); if (q) A().openPersonById?.(Number(q.dataset.mmdPerson)); });
        }, 0);
        return A().card(index, T('🌳 Le morceau de l’ancêtre du jour'), '', `<div id="${id}">${spin()}</div>`, span);
    }};
    ext.dashboard.mm_list = {render: (index, widget, span) => {
        const id = boxId('mml-');
        setTimeout(() => {
            const box = document.getElementById(id); if (!box) return;
            const draw = () => {
                const P = ext.musiquePlayer, q = P?.queue?.() || miniState()?.queue || [], at = P?.index?.() ?? (miniState()?.at || 0);
                const next = q.slice(at, at + 6);
                box.innerHTML = next.length ? `<ol class="mm-wlist">${next.map((t, i) => `<li${i === 0 ? ' class="is-now"' : ''}>${esc(t.title || t.file || '')}${t.artist ? ` <small class="muted">${esc(t.artist)}</small>` : ''}</li>`).join('')}</ol>` : `<p class="muted">${esc(T('La file de lecture est vide.'))}</p>`;
            };
            draw(); document.addEventListener('lcnda:musique', () => { if (box.isConnected) draw(); });
        }, 0);
        return A().card(index, T('📃 Ma musique : la liste en cours'), '', `<div id="${id}">${spin()}</div>`, span);
    }};

    /* ═════════ 👤 « 🎵 Sa musique » sur la fiche ═════════ */
    ext.personBlocks.mm_person = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || GUEST()) return '';
        if (RO() && (p.living_status === 'living' || Number(p.is_private) === 1)) return '';
        return A().card(index, T('🎵 Sa musique'), '', `<div class="mm-pblock" data-mm-person="${Number(p.id)}"></div>`, 'span-12').replace('<section class="card ', '<section hidden class="card ');
    };
    const REASON = {favorite: '⭐', wedding: '💍', played: '🎻', sung: '🎤', danced: '💃', country: '🗺️', youth: '🌱', other: '📝'};
    (ext.afterPerson = ext.afterPerson || []).push(detail => {
        document.querySelectorAll('#workspace [data-mm-person]').forEach(async h => {
            const pid = Number(h.dataset.mmPerson); let d;
            try { d = await A().api('musique', {op: 'person', id: pid}); } catch (_) { return; }
            const card = h.closest('section.card'); if (!h.isConnected) return;
            if (!d || d.hidden || (!d.tracks?.length && (RO() || !d.lib))) { if (card) card.hidden = true; return; }
            const byT = new Map((d.tracks || []).map(t => [t.id, t]));
            const rows = (d.links || []).filter(l => byT.has(l.track_id));
            h.innerHTML = rows.length ? `<ul class="mm-plist">${rows.map(l => { const t = byT.get(l.track_id); return `<li><button type="button" class="link-button" data-mmp-play="${t.id}">▶ ${esc(t.title || t.file)}</button>${t.artist ? ` <span class="muted">· ${esc(t.artist)}</span>` : ''} <small>${REASON[l.reason] || '📝'} ${esc(T(window.LCNDA_MUSIQUE_REASONS?.[l.reason] || ''))}${l.note ? ` — ${esc(l.note)}` : ''}${l.role === 'perf' ? ` · 🎙️ ${esc(T('enregistrement de la famille'))}` : ''}</small></li>`; }).join('')}</ul>
                <p class="mm-pacts"><button type="button" class="button small" data-mmp-all>▶ ${esc(T('Tout écouter'))}</button> <button type="button" class="button small secondary" data-mmp-open>🎵 ${esc(T('Ouvrir dans Ma musique'))}</button>${RO() ? '' : ` <button type="button" class="button small secondary" data-mmp-link>🌳 ${esc(T('Lier un autre morceau…'))}</button>`}</p>`
                : `<p class="muted">${esc(T('Aucun morceau lié pour l’instant.'))}</p><p><button type="button" class="button small secondary" data-mmp-link>🌳 ${esc(T('Lier un morceau…'))}</button></p>`;
            if (card) card.hidden = false;
            h.addEventListener('click', async e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.mmpPlay) play([Number(b.dataset.mmpPlay)]);
                if (b.hasAttribute('data-mmp-all')) play(rows.map(l => l.track_id));
                if (b.hasAttribute('data-mmp-open')) open('ancestors', {person: pid});
                if (b.hasAttribute('data-mmp-link')) { if (await ensure()) ext.musiqueUI.linkDialog({personId: pid, personName: detail?.person ? `${detail.person.first_name || ''} ${detail.person.last_name || ''}`.trim() : ''}); }
            });
        });
    });
})();
