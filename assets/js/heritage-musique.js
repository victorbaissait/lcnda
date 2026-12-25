/* LCNDA — 🎵 Ma musique : l'écran (chargé à la demande, groupe « musique »). Maquette VALIDÉE : docs/design/lecteur-musique.html.
 *  Le lecteur (habillage, commandes, file, paroles, visualisation : panneaux qu'on range en glissant), la bibliothèque (morceaux, albums,
 *  artistes, genres, années, ⭐ favoris, 🕘 écoutés récemment, 🆕 jamais écoutés), 🌳 par ancêtre, 🎙️ enregistrements de la famille,
 *  🎂 musique de l'année, 📻 la radio de la famille, 📃 les listes (dossiers, listes automatiques), 🎧 écouter ensemble.
 *  Les fenêtres (ajouter, importer, exporter, corriger, lier, réglages) : heritage-musique-b.js.
 *  🔒 En consultation / invité : rien ne s'écrit, aucun lien avec une personne vivante ou confidentielle (le serveur ne les envoie pas).
 *  🌐 Aucune connexion : étiquettes et pochettes lues dans les fichiers, sur cet ordinateur. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const C = () => window.LCNDA_MUSIQUE_CORE, P = () => ext.musiquePlayer;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => ext.musique?.RO?.() ?? false, GUEST = () => ext.musique?.GUEST?.() ?? false;
    const toast = (m, k) => A().toast?.(m, k);
    const post = body => A().api('musique_write', {}, {method: 'POST', body});
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const plural = (n, one, many) => (A().plural ? A().plural(n, T(one), T(many)) : `${n} ${n > 1 ? T(many) : T(one)}`);
    window.LCNDA_MUSIQUE_REASONS = Object.fromEntries((C()?.REASONS || []).map(r => [r[0], r[2]]));

    /* ═════════ la bibliothèque (gardée en mémoire) ═════════ */
    let L = null;
    ext.musiqueLib = () => L;
    async function reload() {
        L = await A().api('musique', {op: 'library'});
        L.tracks = L.tracks || []; L.lists = L.lists || []; L.links = L.links || []; L.persons = L.persons || {};
        L.byId = new Map(L.tracks.map(t => [t.id, t]));
        L.linksOf = new Map(); L.links.forEach(l => { if (!L.linksOf.has(l.track_id)) L.linksOf.set(l.track_id, []); L.linksOf.get(l.track_id).push(l); });
        return L;
    }
    const tr = id => L?.byId.get(Number(id)) || null;
    const name = t => t?.title || t?.file || T('Sans titre');
    const pname = id => L?.persons?.[id]?.name || '';
    const life = p => (p ? [p.by, p.dy].some(Boolean) ? ` (${p.by || '?'}–${p.dy || ''})` : '' : '');

    /* ═════════ l'état de l'écran ═════════ */
    const VIEWS = [
        ['tracks', '🎵', 'Morceaux'], ['albums', '💿', 'Albums'], ['artists', '🎤', 'Artistes'], ['genres', '🏷️', 'Genres'], ['years', '📅', 'Années'],
        ['fav', '⭐', 'Favoris'], ['recent', '🕘', 'Écoutés récemment'], ['never', '🆕', 'Jamais écoutés'],
        ['-'], ['ancestors', '🌳', 'Par ancêtre'], ['family', '🎙️', 'Enregistrements de la famille'], ['year', '🎂', 'Musique de l’année'], ['radio', '📻', 'Radio de la famille'],
        ['-'], ['lists', '📃', 'Listes'], ['together', '🎧', 'Écouter ensemble'], ['settings', '🎨', 'Habillage et réglages']];
    const V = {view: 'tracks', q: '', sort: 'artist', filter: null, list: 0, person: 0, sel: new Set(), yearPerson: 0, page: 0};
    let root = null, tick = 0;

    /* ═════════ l'entrée : ext.musiqueUI.render ═════════ */
    async function render(token, go = {}) {
        const w = document.getElementById('workspace'); if (!w) return;
        if (GUEST()) return renderGuest(w);
        try { await reload(); } catch (e) { w.innerHTML = `<section class="page mm-page">${UI().notice ? UI().notice('error', e.message) : esc(e.message)}</section>`; return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (go.view) { V.view = VIEWS.some(v => v[0] === go.view) ? go.view : V.view; V.filter = null; }
        if (go.view === 'import') { V.view = 'lists'; setTimeout(() => ext.musiqueUI.importDialog(), 50); }
        if (go.list) { V.view = 'lists'; V.list = Number(go.list); }
        if (go.person) { V.view = 'ancestors'; V.person = Number(go.person); }
        if (!go.view && !go.list && !go.person) V.view = P().settings().view || V.view;
        w.innerHTML = `<section class="page mm-page" data-mm-root></section>`;
        root = w.querySelector('[data-mm-root]');
        bind(root); draw();
        readTagsLater();
        clearInterval(tick); tick = setInterval(() => { if (!root?.isConnected) { clearInterval(tick); return; } progress(); }, 400);
        P().paintMini();
    }
    function draw() {
        if (!root) return;
        const s = P().settings(), n = L.tracks.length;
        root.className = `page mm-page mm-skin-${s.skin}${s.density === 'compact' ? ' is-compact' : ''}`;
        root.innerHTML = `<header class="mm-head"><div><h2>🎵 ${esc(T('Ma musique'))}</h2><p class="muted">${esc(plural(n, 'morceau', 'morceaux'))} · ${esc(T('rien en ligne : tout reste sur cet ordinateur'))}${RO() ? ` · 🔒 ${esc(T('consultation'))}` : ''}</p></div>
            <div class="mm-acts">${RO() ? '' : `<button type="button" class="button" data-mm-act="add">＋ ${esc(T('Ajouter de la musique'))}</button><button type="button" class="button secondary" data-mm-act="import">⤒ ${esc(T('Importer des listes'))}</button>`}<button type="button" class="button secondary" data-mm-go="settings">🎨 ${esc(T('Habillage'))}</button></div></header>
            <div class="mm-tagjob" data-mm-tagjob hidden></div>
            <div class="mm-grid"><nav class="mm-nav" aria-label="${esc(T('Vues de Ma musique'))}">${VIEWS.map(v => v[0] === '-' ? '<hr>' : `<button type="button" class="mm-navb${V.view === v[0] ? ' is-active' : ''}" data-mm-go="${v[0]}"${V.view === v[0] ? ' aria-current="page"' : ''}><span aria-hidden="true">${v[1]}</span> ${esc(T(v[2]))}</button>`).join('')}</nav>
            <div class="mm-main"><div class="mm-player" data-mm-player>${playerHtml()}</div><div class="mm-content" data-mm-content>${contentHtml()}</div></div></div>`;
        afterDraw();
    }
    const redrawContent = () => { const c = root?.querySelector('[data-mm-content]'); if (c) { c.innerHTML = contentHtml(); afterDraw(); } };
    const redrawPlayer = () => { const c = root?.querySelector('[data-mm-player]'); if (c) { c.innerHTML = playerHtml(); afterDraw(); } };
    function afterDraw() { viz(); const st = root?.querySelector('.mm-settings'); if (st) ext.musiqueUI.bindColors?.(st); A().decorateScreen?.(root); ext.editorKeysInternals?.harvest?.(root, 'musique'); ext.editorKeysDecorate?.(root, 'musique'); }

    /* ═════════ le lecteur ═════════ */
    function skinArt(t, s) {
        const cover = t?.cover ? `<img src="media/${esc(t.cover)}" alt="">` : '<span class="mm-nocover" aria-hidden="true">🎵</span>';
        const on = P().playing() ? ' is-playing' : '';
        if (s.skin === 'vinyl') return `<div class="mm-art mm-vinyl${on}" aria-hidden="true"><div class="mm-disc"><div class="mm-label">${cover}</div></div><div class="mm-arm"></div></div>`;
        if (s.skin === 'cassette') return `<div class="mm-art mm-cassette${on}" aria-hidden="true"><div class="mm-k7"><div class="mm-k7-lab">${esc(name(t))}</div><div class="mm-reels"><span class="mm-reel"></span><span class="mm-reel"></span></div></div></div>`;
        if (s.skin === 'radio') return `<div class="mm-art mm-tsf${on}" aria-hidden="true"><div class="mm-tsf-box"><div class="mm-tsf-grille"></div><div class="mm-tsf-dial"><span class="mm-tsf-needle"></span></div><div class="mm-tsf-knobs"><span></span><span></span></div></div></div>`;
        if (s.skin === 'minimal') return '';
        return `<div class="mm-art mm-cover">${cover}</div>`;
    }
    function linksLine(t) {
        const ls = (L.linksOf.get(t?.id) || []).filter(l => L.persons[l.person_id]); if (!ls.length) return '';
        return `<p class="mm-nowlinks">🌳 ${ls.slice(0, 4).map(l => `<button type="button" class="link-button" data-mm-person="${l.person_id}">${esc(pname(l.person_id))}</button> <small class="muted">${esc(T(window.LCNDA_MUSIQUE_REASONS[l.reason] || ''))}</small>`).join(' · ')}</p>`;
    }
    function playerHtml() {
        const s = P().settings(), t = P().current(), pl = P().playing(), sl = P().sleepState();
        const head = `<div class="mm-now">${skinArt(t, s)}<div class="mm-nowtxt">${t ? `<h3 class="mm-title">${esc(name(t))}</h3><p class="mm-sub">${esc([t.artist, t.album, t.year || ''].filter(Boolean).join(' · '))}</p>${linksLine(t)}` : `<h3 class="mm-title">${esc(T('Rien en cours'))}</h3><p class="mm-sub muted">${esc(T('Choisis un morceau, un album ou une liste.'))}</p>`}
            <p class="mm-radio-say" data-mm-say${P().radioNow() ? '' : ' hidden'}>📻 ${esc(P().radioNow())}</p></div></div>`;
        const ctl = `<div class="mm-ctl"><div class="mm-btns">
            <button type="button" class="mm-b" data-mm-cmd="shuffle" aria-pressed="${s.shuffle}" title="${esc(T('Aléatoire'))}">🔀</button>
            <button type="button" class="mm-b" data-mm-cmd="prev" title="${esc(T('Morceau précédent'))}">⏮</button>
            <button type="button" class="mm-b mm-play" data-mm-cmd="play" title="${esc(pl ? T('Pause') : T('Lecture'))}" aria-label="${esc(pl ? T('Pause') : T('Lecture'))}">${pl ? '⏸' : '▶'}</button>
            <button type="button" class="mm-b" data-mm-cmd="next" title="${esc(T('Morceau suivant'))}">⏭</button>
            <button type="button" class="mm-b" data-mm-cmd="repeat" aria-pressed="${s.repeat !== 'off'}" title="${esc(s.repeat === 'one' ? T('Répéter ce morceau') : s.repeat === 'all' ? T('Répéter tout') : T('Ne pas répéter'))}">${s.repeat === 'one' ? '🔂' : '🔁'}</button>
            ${t && !RO() ? `<button type="button" class="mm-b" data-mm-cmd="fav" aria-pressed="${!!tr(t.id)?.fav}" title="${esc(T('Favori'))}">${tr(t.id)?.fav ? '⭐' : '☆'}</button>` : ''}
            <button type="button" class="mm-b" data-mm-cmd="sleep" aria-pressed="${!!sl.mode}" title="${esc(T('Minuteur de sommeil'))}">⏲️</button>
            <button type="button" class="mm-b" data-mm-cmd="eq" aria-pressed="${s.eqOn}" title="${esc(T('Égaliseur'))}">🎚️</button></div>
            <div class="mm-seek"><span data-mm-tpos>0:00</span><input type="range" min="0" max="1000" value="0" data-mm-seek aria-label="${esc(T('Position dans le morceau'))}"><span data-mm-tdur>${C().fmtTime(t?.duration || 0)}</span></div>
            <label class="mm-vol"><span aria-hidden="true">🔊</span><input type="range" min="0" max="100" value="${Math.round(s.volume * 100)}" data-mm-vol aria-label="${esc(T('Volume'))}"></label>
            ${sl.mode ? `<p class="mm-sleepinfo">⏲️ ${esc(sl.mode === 'end' ? T('Arrêt à la fin du morceau') : T('Arrêt vers {h}', {h: new Date(sl.until).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}))} <button type="button" class="link-button" data-mm-act="sleepoff">${esc(T('Annuler le minuteur'))}</button></p>` : ''}</div>`;
        const panels = s.layout.filter(k => !s.hidden.includes(k)).map(k => panelHtml(k)).join('');
        return head + ctl + `<div class="mm-panels" data-mm-panels>${panels}</div>`;
    }
    const PANEL = {cover: ['🖼️', 'Pochette'], queue: ['📜', 'File de lecture'], lyrics: ['📝', 'Paroles'], viz: ['🌈', 'Visualisation']};
    function panelHtml(k) {
        const h = `<header class="mm-ph" draggable="true" data-mm-drag="${k}" title="${esc(T('Glisser pour ranger les panneaux'))}"><span aria-hidden="true">⠿</span> ${PANEL[k][0]} ${esc(T(PANEL[k][1]))}<span class="spacer"></span><button type="button" class="mm-mini-b" data-mm-pmove="${k}:-1" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="mm-mini-b" data-mm-pmove="${k}:1" aria-label="${esc(T('Descendre'))}">↓</button><button type="button" class="mm-mini-b" data-mm-phide="${k}" aria-label="${esc(T('Cacher ce panneau'))}">✕</button></header>`;
        if (k === 'cover') { const t = P().current(); return `<section class="mm-panel mm-p-cover" data-mm-panel="cover">${h}<div class="mm-pbody">${t?.cover ? `<img class="mm-bigcover" src="media/${esc(t.cover)}" alt="${esc(T('Pochette de {t}', {t: name(t)}))}">` : `<p class="muted">${esc(T('Pas de pochette dans ce fichier.'))}</p>`}</div></section>`; }
        if (k === 'queue') {
            const q = P().queue(), at = P().index();
            return `<section class="mm-panel mm-p-queue" data-mm-panel="queue">${h}<div class="mm-pbody">${q.length ? `<p class="mm-qacts"><small class="muted">${esc(plural(q.length, 'morceau', 'morceaux'))}</small> <button type="button" class="link-button" data-mm-act="qclear">${esc(T('Vider la file'))}</button></p><ol class="mm-queue" data-mm-queue>${q.slice(0, 400).map((t, i) => `<li draggable="true" data-mm-qi="${i}" class="${i === at ? 'is-now' : ''}${i < at ? ' is-past' : ''}"><span class="mm-grip" aria-hidden="true">⠿</span><button type="button" class="link-button" data-mm-qplay="${i}">${esc(name(t))}</button>${t.artist ? `<small class="muted">${esc(t.artist)}</small>` : ''}<span class="spacer"></span><button type="button" class="mm-mini-b" data-mm-qup="${i}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="mm-mini-b" data-mm-qdown="${i}" aria-label="${esc(T('Descendre'))}">↓</button><button type="button" class="mm-mini-b" data-mm-qdel="${i}" aria-label="${esc(T('Retirer de la file'))}">✕</button></li>`).join('')}</ol>` : `<p class="muted">${esc(T('La file de lecture est vide.'))}</p>`}</div></section>`;
        }
        if (k === 'lyrics') {
            const ly = P().lyrics(), t = P().current();
            const body = !t ? `<p class="muted">${esc(T('Rien en cours.'))}</p>` : ly.loading ? (UI().spinner ? UI().spinner(T('Lecture…'), {inline: true}) : '') : ly.lines.length ? `<div class="mm-lyrics${ly.synced ? ' is-synced' : ''}" data-mm-lyrics>${ly.lines.map((l, i) => `<p data-mm-ll="${i}"${ly.synced ? ` data-t="${l.t}"` : ''}>${esc(l.text) || '&nbsp;'}</p>`).join('')}</div><small class="muted">${esc(ly.from === 'lrc' ? T('Paroles synchronisées : fichier .lrc rangé à côté du morceau.') : T('Paroles écrites à la main.'))}</small>`
                : `<p class="muted">${esc(T('Pas de paroles. Un fichier .lrc du même nom, rangé à côté du morceau, est lu tout seul ; sinon, écris-les.'))}</p>`;
            return `<section class="mm-panel mm-p-lyrics" data-mm-panel="lyrics">${h}<div class="mm-pbody">${body}${t && !RO() ? `<p><button type="button" class="button small secondary" data-mm-act="lyrics">📝 ${esc(T('Écrire les paroles…'))}</button></p>` : ''}</div></section>`;
        }
        if (k === 'viz') { const s = P().settings(); return `<section class="mm-panel mm-p-viz" data-mm-panel="viz">${h}<div class="mm-pbody">${s.viz === 'none' ? `<p class="muted">${esc(T('Visualisation éteinte (🎨 Habillage).'))}</p>` : `<canvas class="mm-viz" data-mm-viz width="600" height="140" aria-hidden="true"></canvas>`}</div></section>`; }
        return '';
    }
    /** la position, le temps, la ligne des paroles (toutes les 400 ms) */
    function progress() {
        if (!root) return;
        const pos = P().position(), dur = P().duration();
        const sk = root.querySelector('[data-mm-seek]'); if (sk && !sk.matches(':active')) sk.value = dur ? Math.round(pos / dur * 1000) : 0;
        const tp = root.querySelector('[data-mm-tpos]'); if (tp) tp.textContent = C().fmtTime(pos);
        const td = root.querySelector('[data-mm-tdur]'); if (td && dur) td.textContent = C().fmtTime(dur);
        const ly = P().lyrics(), box = root.querySelector('[data-mm-lyrics]');
        if (box && ly.synced) { const i = C().lineAt(ly.lines, pos); box.querySelectorAll('.is-now').forEach(x => { if (Number(x.dataset.mmLl) !== i) x.classList.remove('is-now'); }); const el = box.querySelector(`[data-mm-ll="${i}"]`); if (el && !el.classList.contains('is-now')) { el.classList.add('is-now'); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.scrollIntoView({block: 'center', behavior: 'smooth'}); else el.scrollIntoView({block: 'nearest'}); } }
    }
    /** 🌈 la visualisation (AnalyserNode) ; mouvement réduit : une image toutes les 0,5 s */
    let raf = 0, lastViz = 0;
    function viz() {
        cancelAnimationFrame(raf);
        const cv = root?.querySelector('[data-mm-viz]'); if (!cv) return;
        const g = cv.getContext('2d'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const loop = ts => {
            if (!cv.isConnected) return;
            raf = requestAnimationFrame(loop);
            if (reduce && ts - lastViz < 500) return; lastViz = ts;
            const an = P().analyser(), W = cv.width = cv.clientWidth || 600, H = cv.height, s = P().settings();
            const css = getComputedStyle(root), col = css.getPropertyValue('--mm-accent').trim() || css.getPropertyValue('--mm-a').trim() || '#055dff';
            g.clearRect(0, 0, W, H); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2;
            if (!an || !P().playing()) { g.fillRect(0, H - 2, W, 2); return; }
            if (s.viz === 'wave') { const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d); g.beginPath(); for (let i = 0; i < d.length; i++) { const x = i / d.length * W, y = d[i] / 255 * H; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); return; }
            const d = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(d);
            if (s.viz === 'circle') { const n = 64, r0 = H * 0.22, cx = W / 2, cy = H / 2; for (let i = 0; i < n; i++) { const v = d[Math.floor(i * d.length / n / 2)] / 255, a = i / n * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * (r0 + v * H * 0.28), cy + Math.sin(a) * (r0 + v * H * 0.28)); g.stroke(); } return; }
            const n = 48, bw = W / n; for (let i = 0; i < n; i++) { const v = d[Math.floor(Math.pow(i / n, 1.6) * d.length * 0.7)] / 255; g.fillRect(i * bw + 1, H - v * H, bw - 2, v * H); }
        };
        raf = requestAnimationFrame(loop);
    }

    /* ═════════ le contenu ═════════ */
    const sorters = {artist: (a, b) => fold(a.artist).localeCompare(fold(b.artist)) || fold(a.album).localeCompare(fold(b.album)) || (a.disc - b.disc) || (a.track - b.track) || fold(a.title).localeCompare(fold(b.title)),
        title: (a, b) => fold(name(a)).localeCompare(fold(name(b))), album: (a, b) => fold(a.album).localeCompare(fold(b.album)) || (a.disc - b.disc) || (a.track - b.track), year: (a, b) => (a.year || 9999) - (b.year || 9999),
        added: (a, b) => String(b.added_at).localeCompare(String(a.added_at)), plays: (a, b) => b.plays - a.plays, recent: (a, b) => String(b.last_played).localeCompare(String(a.last_played))};
    function filtered(list) {
        const q = fold(V.q).trim(); let out = list;
        if (q) { const w = q.split(/\s+/); out = out.filter(t => { const h = fold(`${t.title} ${t.artist} ${t.album} ${t.genre} ${t.year || ''} ${t.file}`); return w.every(x => h.includes(x)); }); }
        return out;
    }
    function viewTracks() {
        const all = L.tracks.filter(t => !t.missing || V.view === 'tracks');
        const f = V.filter;
        switch (V.view) {
            case 'fav': return all.filter(t => t.fav).sort(sorters.artist);
            case 'recent': return all.filter(t => t.last_played).sort(sorters.recent).slice(0, 300);
            case 'never': return all.filter(t => !t.plays).sort(sorters.artist);
            case 'family': return all.filter(t => t.family).sort(sorters.artist);
            default: break;
        }
        let out = all;
        if (f?.album != null) out = out.filter(t => t.album === f.album && (t.album_artist || t.artist) === f.artist).sort((a, b) => (a.disc - b.disc) || (a.track - b.track) || fold(a.title).localeCompare(fold(b.title)));
        else if (f?.artist != null) out = out.filter(t => (t.album_artist || t.artist) === f.artist || t.artist === f.artist).sort(sorters.album);
        else if (f?.genre != null) out = out.filter(t => (t.genre || '') === f.genre).sort(sorters.artist);
        else if (f?.decade != null) out = out.filter(t => Math.floor((t.year || 0) / 10) * 10 === f.decade).sort(sorters.year);
        else out = [...out].sort(sorters[V.sort] || sorters.artist);
        return out;
    }
    function contentHtml() {
        switch (V.view) {
            case 'albums': if (!V.filter) return groupsHtml('album'); break;
            case 'artists': if (!V.filter) return groupsHtml('artist'); break;
            case 'genres': if (!V.filter) return groupsHtml('genre'); break;
            case 'years': if (!V.filter) return groupsHtml('decade'); break;
            case 'ancestors': return ext.musiqueUI.ancestorsHtml(V);
            case 'year': return ext.musiqueUI.yearHtml(V);
            case 'radio': return ext.musiqueUI.radioHtml(V);
            case 'lists': return ext.musiqueUI.listsHtml(V);
            case 'together': return ext.musiqueUI.togetherHtml(V);
            case 'settings': return ext.musiqueUI.settingsHtml(V);
            default: break;
        }
        const list = filtered(viewTracks());
        const title = V.filter ? (V.filter.album != null ? `💿 ${V.filter.album || T('Sans album')}` : V.filter.artist != null ? `🎤 ${V.filter.artist || T('Artiste inconnu')}` : V.filter.genre != null ? `🏷️ ${V.filter.genre || T('Sans genre')}` : `📅 ${V.filter.decade ? T('Les années {y}', {y: V.filter.decade}) : T('Année inconnue')}`) : (VIEWS.find(v => v[0] === V.view) || VIEWS[0]).slice(1).map(x => T(x)).join(' ');
        const intro = {family: T('Les voix et les instruments de la famille : chacun relié à ceux qui jouent ou chantent.'), never: T('Les morceaux jamais écoutés dans l’app.'), recent: T('Les 300 derniers morceaux écoutés.')}[V.view] || '';
        const back = V.filter ? `<button type="button" class="button small secondary" data-mm-act="unfilter">← ${esc(T('Retour'))}</button>` : '';
        const albumMore = V.filter?.album != null && V.filter.album && ext.artistCatalog?.open && !RO() ? `<button type="button" class="button small secondary" data-mm-act="catalog" title="${esc(T('Ouvre le Catalogue d’artistes : rien n’est fusionné, tu choisis quoi y noter.'))}">🎨 ${esc(T('Cataloguer cet album'))}</button>` : '';
        const familyAdd = V.view === 'family' && !RO() ? `<button type="button" class="button small" data-mm-act="addfamily">🎙️ ${esc(T('Ajouter un enregistrement de la famille…'))}</button>` : '';
        return `<section class="mm-sec"><header class="mm-sech">${back}<h3>${esc(title)}</h3><span class="spacer"></span>${albumMore}${familyAdd}</header>${intro ? `<p class="muted">${esc(intro)}</p>` : ''}${tableHtml(list)}</section>`;
    }
    function groupsHtml(kind) {
        const m = new Map();
        L.tracks.filter(t => !t.missing).forEach(t => {
            const k = kind === 'album' ? `${t.album}\u0000${t.album_artist || t.artist}` : kind === 'artist' ? (t.album_artist || t.artist) : kind === 'genre' ? (t.genre || '') : String(t.year ? Math.floor(t.year / 10) * 10 : 0);
            if (!m.has(k)) m.set(k, {k, n: 0, cover: '', year: 0, t}); const g = m.get(k); g.n++; if (!g.cover && t.cover) g.cover = t.cover; if (t.year && (!g.year || t.year < g.year)) g.year = t.year;
        });
        const q = fold(V.q).trim();
        let gs = [...m.values()].filter(g => !q || fold(g.k).includes(q));
        gs.sort(kind === 'decade' ? (a, b) => Number(a.k) - Number(b.k) : (a, b) => fold(a.k).localeCompare(fold(b.k)));
        const label = g => { if (kind === 'album') { const [al, ar] = g.k.split('\u0000'); return [al || T('Sans album'), ar || T('Artiste inconnu')]; } if (kind === 'artist') return [g.k || T('Artiste inconnu'), '']; if (kind === 'genre') return [g.k || T('Sans genre'), '']; return [Number(g.k) ? T('Les années {y}', {y: g.k}) : T('Année inconnue'), '']; };
        const title = {album: '💿 Albums', artist: '🎤 Artistes', genre: '🏷️ Genres', decade: '📅 Années'}[kind];
        return `<section class="mm-sec"><header class="mm-sech"><h3>${esc(T(title))}</h3><span class="spacer"></span><input type="search" class="mm-q" data-mm-q value="${esc(V.q)}" placeholder="${esc(T('Chercher…'))}" aria-label="${esc(T('Chercher'))}"></header>
            ${gs.length ? `<div class="mm-cards${kind === 'album' ? ' is-albums' : ''}">${gs.map(g => { const [a, b] = label(g); return `<button type="button" class="mm-card" data-mm-group="${esc(kind)}" data-k="${esc(g.k)}">${kind === 'album' ? (g.cover ? `<img src="media/${esc(g.cover)}" alt="" loading="lazy">` : '<span class="mm-nocover" aria-hidden="true">💿</span>') : ''}<b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}<small class="muted">${esc(plural(g.n, 'morceau', 'morceaux'))}${kind === 'album' && g.year ? ` · ${g.year}` : ''}</small></button>`; }).join('')}</div>` : emptyLib()}</section>`;
    }
    const emptyLib = () => `<div class="mm-empty"><p>${esc(T('Rien ici pour l’instant.'))}</p>${RO() ? '' : `<p><button type="button" class="button" data-mm-act="add">＋ ${esc(T('Ajouter de la musique'))}</button></p>`}</div>`;
    function tableHtml(list) {
        const sel = V.sel, ro = RO();
        V.cur = list;
        const bar = `<div class="mm-tbar"><input type="search" class="mm-q" data-mm-q value="${esc(V.q)}" placeholder="${esc(T('Chercher un titre, un artiste, un album…'))}" aria-label="${esc(T('Chercher'))}">
            ${V.filter || ['recent'].includes(V.view) ? '' : `<label class="mm-sort"><span>${esc(T('Trier'))}</span><select data-mm-sort>${[['artist', 'par artiste'], ['title', 'par titre'], ['album', 'par album'], ['year', 'par année'], ['added', 'derniers ajoutés'], ['plays', 'les plus écoutés']].map(([k, l]) => `<option value="${k}"${V.sort === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`}
            <button type="button" class="button small" data-mm-act="playall"${list.length ? '' : ' disabled'}>▶ ${esc(T('Tout lire'))}</button><button type="button" class="button small secondary" data-mm-act="shuffleall"${list.length ? '' : ' disabled'}>🔀 ${esc(T('Au hasard'))}</button></div>
            ${sel.size ? `<div class="mm-selbar" role="toolbar"><b>${esc(T('{n} choisis', {n: sel.size}))}</b><button type="button" class="button small" data-mm-bulk="play">▶ ${esc(T('Lire', {ctx: 'play'}))}</button><button type="button" class="button small secondary" data-mm-bulk="next">⤵ ${esc(T('Lire ensuite'))}</button><button type="button" class="button small secondary" data-mm-bulk="queue">＋ ${esc(T('À la file'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-mm-bulk="tolist">📃 ${esc(T('Dans une liste…'))}</button><button type="button" class="button small secondary" data-mm-bulk="edit">✏️ ${esc(T('Corriger…'))}</button>${[...V.sel].some(i => ext.musiqueUI.writable?.(tr(i))) ? `<button type="button" class="button small secondary" data-mm-bulk="write">✍️ ${esc(T('Dans les fichiers…'))}</button>` : ''}<button type="button" class="button small secondary" data-mm-bulk="link">🌳 ${esc(T('Lier à un ancêtre…'))}</button><button type="button" class="button small secondary" data-mm-bulk="remove">🗑 ${esc(T('Retirer'))}</button>`}<button type="button" class="link-button" data-mm-bulk="none">${esc(T('Rien choisir'))}</button></div>` : ''}`;
        if (!list.length) return bar + emptyLib();
        const max = 600, shown = list.slice(0, max + V.page * max);
        const cur = P().current()?.id;
        return bar + `<div class="mm-tablewrap"><table class="mm-table"><thead><tr><th class="mm-ck"><input type="checkbox" data-mm-ckall aria-label="${esc(T('Tout choisir'))}"${sel.size && sel.size >= list.length ? ' checked' : ''}></th><th>${esc(T('Titre'))}</th><th class="mm-hide-s">${esc(T('Artiste'))}</th><th class="mm-hide-m">${esc(T('Album'))}</th><th class="mm-hide-m">${esc(T('Année'))}</th><th class="mm-num">⏱</th><th></th></tr></thead><tbody>
            ${shown.map((t, i) => { const nl = (L.linksOf.get(t.id) || []).length; return `<tr data-mm-row="${t.id}" data-i="${i}" class="${t.id === cur ? 'is-now' : ''}${t.missing ? ' is-missing' : ''}"><td class="mm-ck"><input type="checkbox" data-mm-ck="${t.id}"${sel.has(t.id) ? ' checked' : ''} aria-label="${esc(T('Choisir {t}', {t: name(t)}))}"></td>
                <td><button type="button" class="mm-tplay" data-mm-play="${i}">${t.id === cur && P().playing() ? '🔊' : '▶'} <span>${esc(name(t))}</span></button>${t.fav ? ' <span title="' + esc(T('Favori')) + '">⭐</span>' : ''}${nl ? ` <span class="mm-linkmark" title="${esc(T('Lié à {n}', {n: plural(nl, 'personne', 'personnes')}))}">🌳</span>` : ''}${t.family ? ' 🎙️' : ''}${t.missing ? ` <small class="mm-miss">${esc(T('fichier introuvable'))}</small>` : ''}<small class="mm-show-s muted">${esc(t.artist)}</small></td>
                <td class="mm-hide-s">${t.artist ? `<button type="button" class="link-button" data-mm-artist="${esc(t.album_artist || t.artist)}">${esc(t.artist)}</button>` : ''}</td><td class="mm-hide-m">${t.album ? `<button type="button" class="link-button" data-mm-album="${esc(t.album)}" data-ar="${esc(t.album_artist || t.artist)}">${esc(t.album)}</button>` : ''}</td><td class="mm-hide-m">${t.year || ''}</td><td class="mm-num">${C().fmtTime(t.duration)}</td>
                <td><button type="button" class="mm-mini-b" data-mm-more="${t.id}" aria-label="${esc(T('Plus d’actions pour {t}', {t: name(t)}))}">⋯</button></td></tr>`; }).join('')}</tbody></table></div>
            ${list.length > shown.length ? `<p><button type="button" class="button secondary" data-mm-act="more">${esc(T('Voir les {n} suivants', {n: Math.min(max, list.length - shown.length)}))}</button></p>` : ''}`;
    }

    /* ═════════ un morceau : son menu ⋯ ═════════ */
    function trackMenu(btn, id) {
        const t = tr(id); if (!t) return;
        const ro = RO();
        const items = [
            {icon: '▶', label: T('Lire', {ctx: 'play'}), run: () => P().playIds([id])},
            {icon: '⤵', label: T('Lire ensuite'), run: () => P().enqueue([t], 'next')},
            {icon: '＋', label: T('Ajouter à la file'), run: () => P().enqueue([t], 'end')}];
        if (!ro) items.push('-',
            {icon: '📃', label: T('Ajouter à une liste…'), run: () => ext.musiqueUI.addToList([id])},
            {icon: '✏️', label: T('Corriger les étiquettes…'), run: () => ext.musiqueUI.editDialog([id])},
            ...(ext.musiqueUI.writable?.(t) ? [{icon: '✍️', label: T('Écrire les étiquettes dans le fichier…'), help: T('↶ Annuler possible'), run: () => ext.musiqueUI.writeDialog([id])}] : []),
            {icon: '🌳', label: T('Lier à un ancêtre…'), run: () => ext.musiqueUI.linkDialog({trackIds: [id]})},
            {icon: '🎙️', label: t.family ? T('Ce n’est pas un enregistrement de la famille') : T('C’est un enregistrement de la famille…'), run: () => ext.musiqueUI.familyDialog(id)},
            {icon: t.fav ? '☆' : '⭐', label: t.fav ? T('Retirer des favoris') : T('Favori'), run: () => toggleFav(id)},
            {icon: '📝', label: T('Paroles…'), run: () => ext.musiqueUI.lyricsDialog(id)});
        if (!ro && !(L.linksOf.get(id) || []).length) items.push({icon: '🚫', label: t.nolink ? T('Proposer de nouveau à lier') : T('Sans lien avec la famille'), help: T('Ne plus le proposer à lier'), run: () => setFlag([id], 'nolink', !t.nolink)});
        if (t.album && ext.artistCatalog?.open && !ro) items.push({icon: '🎨', label: T('Cataloguer cet album'), help: T('Catalogue d’artistes'), run: () => catalog(t)});
        if (ext.tresors?.open) items.push({icon: '✨', label: T('Trésors : les chansons de la famille'), run: () => ext.tresors.open('chansons')});
        if (!ro) items.push('-', {icon: '🗑', label: T('Retirer de Ma musique'), danger: true, help: T('le fichier n’est pas effacé'), run: () => removeTracks([id])});
        UI().menuAt?.(btn, items, {title: name(t)});
    }
    function catalog(t) {
        // le Catalogue d'artistes reste à part (rien n'est fusionné) : on l'ouvre sur l'album, à la personne choisie
        const go = async () => { const p = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Le catalogue de quel artiste ?')}); if (p?.id) ext.artistCatalog.open(Number(p.id), {kind: 'release', add: true, title: t.album, year: t.year || ''}); };
        go().catch(e => toast(e.message, 'error'));
    }
    async function toggleFav(id) {
        const t = tr(id); if (!t || RO()) return; const on = !t.fav;
        await setFlag([id], 'fav', on);
        A().undoToast?.(on ? T('⭐ Ajouté aux favoris') : T('Retiré des favoris'), {undo: () => setFlag([id], 'fav', !on), redo: () => setFlag([id], 'fav', on)});
    }
    async function setFlag(ids, flag, on, note) {
        await post({op: 'flag', ids, flag, on, ...(note != null ? {note} : {})});
        ids.forEach(i => { const t = tr(i); if (t) { t[flag] = on ? 1 : 0; if (note != null) t.family_note = note; } const q = P().queue().find(x => x.id === i); if (q && flag === 'fav') q.fav = on ? 1 : 0; });
        draw();
    }
    async function removeTracks(ids) {
        await post({op: 'remove', ids}); await reload(); V.sel.clear(); draw();
        A().undoToast?.(T('{n} retirés de Ma musique (les fichiers restent où ils sont)', {n: ids.length}), {undo: async () => { await post({op: 'restore', ids}); await reload(); draw(); }, redo: async () => { await post({op: 'remove', ids}); await reload(); draw(); }});
    }

    /* ═════════ les gestes ═════════ */
    let dragPanel = '', dragQ = -1;
    function bind(r) {
        r.addEventListener('click', async e => {
            const b = e.target.closest('button, [data-mm-ckall], [data-mm-ck]'); if (!b) return;
            const d = b.dataset;
            try {
                if (d.mmGo) { V.view = d.mmGo; V.filter = null; V.q = ''; V.sel.clear(); V.page = 0; if (!['settings', 'together', 'radio', 'year'].includes(d.mmGo)) P().saveSettings({view: d.mmGo}); return draw(); }
                if (d.mmCmd) { if (d.mmCmd === 'sleep') return sleepMenu(b); if (d.mmCmd === 'eq') return ext.musiqueUI.eqDialog(); return P().run(d.mmCmd); }
                if (d.mmPlay != null) { const list = V.cur || []; return P().setQueue(list, {start: Number(d.mmPlay), shuffle: false}); }
                if (d.mmMore) return trackMenu(b, Number(d.mmMore));
                if (d.mmArtist != null) { V.view = 'artists'; V.filter = {artist: d.mmArtist}; V.q = ''; return draw(); }
                if (d.mmAlbum != null) { V.view = 'albums'; V.filter = {album: d.mmAlbum, artist: d.ar || ''}; V.q = ''; return draw(); }
                if (d.mmGroup) { const k = d.k; V.q = ''; V.filter = d.mmGroup === 'album' ? {album: k.split('\u0000')[0], artist: k.split('\u0000')[1] || ''} : d.mmGroup === 'artist' ? {artist: k} : d.mmGroup === 'genre' ? {genre: k} : {decade: Number(k)}; return draw(); }
                if (d.mmPerson) return A().openPersonById?.(Number(d.mmPerson));
                if (d.mmQplay != null) return P().jump(Number(d.mmQplay));
                if (d.mmQup != null) { P().move(Number(d.mmQup), Number(d.mmQup) - 1); return; }
                if (d.mmQdown != null) { P().move(Number(d.mmQdown), Number(d.mmQdown) + 1); return; }
                if (d.mmQdel != null) { const q = P().queue(), i = Number(d.mmQdel), t = q[i]; P().removeAt(i); A().undoToast?.(T('Retiré de la file : {t}', {t: name(t)}), {undo: () => P().enqueue([t], i <= P().index() ? 'next' : 'end')}); return; }
                if (d.mmPmove) { const [k, dir] = d.mmPmove.split(':'); const s = P().settings(), l = s.layout.slice(), i = l.indexOf(k), j = i + Number(dir); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; P().saveSettings({layout: l}); return redrawPlayer(); }
                if (d.mmPhide) { const s = P().settings(), old = s.hidden.slice(); P().saveSettings({hidden: [...new Set([...old, d.mmPhide])]}); redrawPlayer(); A().undoToast?.(T('Panneau caché (🎨 Habillage › Disposition pour le remettre)'), {undo: () => { P().saveSettings({hidden: old}); redrawPlayer(); }}); return; }
                if (d.mmBulk) return bulk(d.mmBulk, b);
                if (b.matches('[data-mm-ckall]')) { if (b.checked) (V.cur || []).forEach(t => V.sel.add(t.id)); else V.sel.clear(); return redrawContent(); }
                if (b.matches('[data-mm-ck]')) { const id = Number(b.dataset.mmCk); if (b.checked) V.sel.add(id); else V.sel.delete(id); return redrawContent(); }
                const act = d.mmAct; if (!act) return ext.musiqueUI.click?.(e, b, V);
                if (act === 'add') return ext.musiqueUI.addDialog();
                if (act === 'addfamily') return ext.musiqueUI.addDialog({family: true});
                if (act === 'import') return ext.musiqueUI.importDialog();
                if (act === 'unfilter') { V.filter = null; return draw(); }
                if (act === 'playall') return P().setQueue(V.cur || [], {shuffle: false});
                if (act === 'shuffleall') return P().setQueue(V.cur || [], {shuffle: true});
                if (act === 'more') { V.page++; return redrawContent(); }
                if (act === 'qclear') { const old = P().clearQueue(); A().undoToast?.(T('File de lecture vidée'), {undo: () => P().restoreQueue(old)}); return; }
                if (act === 'sleepoff') return P().sleepClear();
                if (act === 'lyrics') return ext.musiqueUI.lyricsDialog(P().current()?.id);
                if (act === 'catalog') { const t = (V.cur || [])[0]; if (t) catalog(t); return; }
                return ext.musiqueUI.click?.(e, b, V);
            } catch (err) { toast(err.message, 'error'); }
        });
        r.addEventListener('input', e => {
            const el = e.target;
            if (el.matches('[data-mm-q]')) { V.q = el.value; V.page = 0; clearTimeout(V.qt); V.qt = setTimeout(() => { const pos = el.selectionStart; redrawContent(); const i = root.querySelector('[data-mm-q]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (_) {} } }, 200); return; }
            if (el.matches('[data-mm-seek]')) { const d = P().duration(); if (d) P().seek(Number(el.value) / 1000 * d); return; }
            if (el.matches('[data-mm-vol]')) { P().volume(Number(el.value) / 100); return; }
            ext.musiqueUI.input?.(e, V);
        });
        r.addEventListener('change', e => { if (e.target.matches('[data-mm-sort]')) { V.sort = e.target.value; return redrawContent(); } ext.musiqueUI.change?.(e, V); });
        // 🧩 glisser les panneaux, glisser dans la file
        r.addEventListener('dragstart', e => {
            const p = e.target.closest?.('[data-mm-drag]'); if (p) { dragPanel = p.dataset.mmDrag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragPanel); } catch (_) {} return; }
            const q = e.target.closest?.('[data-mm-qi]'); if (q) { dragQ = Number(q.dataset.mmQi); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragQ)); } catch (_) {} }
        });
        r.addEventListener('dragover', e => { if (dragPanel && e.target.closest?.('[data-mm-panel]')) e.preventDefault(); if (dragQ >= 0 && e.target.closest?.('[data-mm-qi]')) e.preventDefault(); });
        r.addEventListener('drop', e => {
            const pn = e.target.closest?.('[data-mm-panel]');
            if (dragPanel && pn) { e.preventDefault(); const s = P().settings(), l = s.layout.filter(k => k !== dragPanel), i = l.indexOf(pn.dataset.mmPanel); l.splice(i < 0 ? l.length : i, 0, dragPanel); P().saveSettings({layout: l}); dragPanel = ''; return redrawPlayer(); }
            const q = e.target.closest?.('[data-mm-qi]'); if (dragQ >= 0 && q) { e.preventDefault(); P().move(dragQ, Number(q.dataset.mmQi)); dragQ = -1; }
        });
        r.addEventListener('dragend', () => { dragPanel = ''; dragQ = -1; });
        r.addEventListener('contextmenu', e => { const row = e.target.closest?.('[data-mm-row]'); if (!row) return; e.preventDefault(); UI()._menuPoint = {x: e.clientX, y: e.clientY, t: Date.now()}; trackMenu(row.querySelector('[data-mm-more]'), Number(row.dataset.mmRow)); });
    }
    document.addEventListener('lcnda:musique', () => { if (!root?.isConnected) return; const pl = root.querySelector('[data-mm-player]'); if (pl && !pl.contains(document.activeElement)) redrawPlayer(); else if (pl) { const b = pl.querySelector('[data-mm-cmd="play"]'); if (b) b.textContent = P().playing() ? '⏸' : '▶'; } const now = P().current()?.id; root.querySelectorAll('tr[data-mm-row]').forEach(r => { r.classList.toggle('is-now', Number(r.dataset.mmRow) === now); }); });
    function sleepMenu(btn) {
        const items = [[15, '15 minutes'], [30, '30 minutes'], [60, '1 heure']].map(([m, l]) => ({icon: '⏲️', label: T(l), run: () => { P().sleepSet(m); toast(T('⏲️ Arrêt en douceur dans {l}', {l: T(l)})); }}));
        items.push({icon: '⏹', label: T('À la fin de ce morceau'), run: () => P().sleepSet('end')});
        if (P().sleepState().mode) items.push('-', {icon: '✕', label: T('Annuler le minuteur'), run: () => P().sleepClear()});
        UI().menuAt?.(btn, items, {title: T('Minuteur de sommeil')});
    }
    async function bulk(k, btn) {
        const ids = [...V.sel], ts = ids.map(tr).filter(Boolean);
        if (k === 'none') { V.sel.clear(); return redrawContent(); }
        if (k === 'play') return P().setQueue(ts, {shuffle: false});
        if (k === 'next') return P().enqueue(ts, 'next');
        if (k === 'queue') return P().enqueue(ts, 'end');
        if (k === 'tolist') return ext.musiqueUI.addToList(ids);
        if (k === 'edit') return ext.musiqueUI.editDialog(ids);
        if (k === 'write') return ext.musiqueUI.writeDialog(ids);
        if (k === 'link') return ext.musiqueUI.linkDialog({trackIds: ids});
        if (k === 'remove') return removeTracks(ids);
    }

    /* ═════════ 🏷 lire les étiquettes des nouveaux morceaux (sur cet ordinateur) ═════════ */
    let tagJob = false;
    async function readTagsLater() {
        if (tagJob || RO()) return;
        const todo = L.tracks.filter(t => !t.tags_read && !t.missing); if (!todo.length) return;
        tagJob = true; let done = 0;
        const box = () => root?.querySelector('[data-mm-tagjob]');
        const show = () => { const b = box(); if (b) { b.hidden = false; b.textContent = T('🏷 Lecture des étiquettes et des pochettes, sur cet ordinateur : {d} / {n}', {d: done, n: todo.length}); } };
        try {
            for (let i = 0; i < todo.length; i += 4) {
                const chunk = todo.slice(i, i + 4), items = [];
                for (const t of chunk) { try { items.push(await tagsOf(t)); } catch (_) { items.push({id: t.id, tags: {}}); } done++; show(); }
                await post({op: 'tags', items}).catch(() => {});
            }
        } finally {
            tagJob = false; const b = box(); if (b) b.hidden = true;
            await reload(); if (root?.isConnected) draw();
        }
    }
    async function tagsOf(t) {
        const url = P().urlOf(t);
        const head = await fetch(url, {headers: {Range: 'bytes=0-0'}, credentials: 'same-origin'});
        const size = Number((head.headers.get('content-range') || '').split('/')[1]) || Number(head.headers.get('content-length')) || 0;
        const readRange = async (s, e) => { const r = await fetch(url, {headers: {Range: `bytes=${s}-${Math.max(s, e - 1)}`}, credentials: 'same-origin'}); return new Uint8Array(await r.arrayBuffer()); };
        const tags = await C().readTags(readRange, size);
        const out = {id: t.id, tags: {}};
        ['title', 'artist', 'album', 'albumArtist', 'genre', 'year', 'track', 'disc', 'duration', 'lyrics', 'format'].forEach(k => { if (tags[k]) out.tags[k] = tags[k]; });
        if (tags.picture?.data?.length && tags.picture.data.length < 6 * 1048576) out.cover = `data:${tags.picture.mime};base64,${C().b64(tags.picture.data)}`;
        return out;
    }

    /* ═════════ 🎧 un invité du réseau : ce qui joue ═════════ */
    let guestT = 0;
    function renderGuest(w) {
        w.innerHTML = `<section class="page mm-page mm-guest" data-mm-guest><header class="mm-head"><div><h2>🎧 ${esc(T('Ce qui joue à la maison'))}</h2><p class="muted">${esc(T('Appareil invité : on regarde, on ne change rien. Le son reste sur l’ordinateur principal.'))}</p></div></header><div data-mm-gbox>${UI().spinner ? UI().spinner(T('Lecture…')) : ''}</div></section>`;
        const box = w.querySelector('[data-mm-gbox]');
        const poll = async () => {
            if (!box.isConnected) { clearInterval(guestT); return; }
            let d; try { d = await A().api('musique', {op: 'now'}); } catch (_) { return; }
            box.innerHTML = d.on ? `<div class="mm-sec mm-gnow">${d.cover ? `<img class="mm-bigcover" src="media/${esc(d.cover)}" alt="">` : '<span class="mm-nocover" aria-hidden="true">🎵</span>'}<div><h3>${d.playing ? '🔊' : '⏸'} ${esc(d.title)}</h3><p>${esc([d.artist, d.album, d.year || ''].filter(Boolean).join(' · '))}</p>${d.persons?.length ? `<p>🌳 ${d.persons.map(p => esc(p.name)).join(' · ')}</p>` : ''}${d.sentence ? `<p class="mm-radio-say">📻 ${esc(d.sentence)}</p>` : ''}</div></div>`
                : `<p class="muted">${esc(T('Rien n’est partagé pour l’instant.'))}</p>`;
        };
        clearInterval(guestT); poll(); guestT = setInterval(poll, 5000);
    }

    ext.musiqueUI = Object.assign(ext.musiqueUI || {}, {render, draw, redrawContent, redrawPlayer, reload, tr, name, pname, life, toggleFav, setFlag, removeTracks, trackMenu, V, VIEWS, post, esc, T, plural, fold,
        togglePanel: k => { const s = P().settings(); P().saveSettings({hidden: s.hidden.includes(k) ? s.hidden.filter(x => x !== k) : [...s.hidden, k]}); redrawPlayer(); }, lib: () => L, tableHtml});
})();
