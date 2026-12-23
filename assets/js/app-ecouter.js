/* LCNDA — 🎧 Le carré « Écouter » : un seul lecteur pour toute l'app (maquette VALIDÉE : docs/design/carre-ecouter-podcasts.html, partie 1).
 *  Un seul <audio> (#lc-ec-audio), posé une fois dans la page : l'app ne recharge pas la page en changeant d'écran (setModule,
 *  history.pushState), donc le son continue. Carré du groupe « Outils », caché au départ (Réglages → Apparence → « Boutons en haut à droite »).
 *  ⏮ ↺ 15 s ▶/⏸ 30 s ↻ ⏭ ; vitesse 0,5× à 3× (gardée par podcast) ; 🌙 « Arrêt dans… » ; reprise où on s'était arrêté (par épisode,
 *  rangée dans la base : podcast_positions) ; touches média de l'ordinateur (Media Session) ; « À écouter ensuite » (la file, sur cet
 *  ordinateur : lcnda-ecouter-file) ; un fichier son glissé sur le carré ; « 🎧＋ » à côté des autres lecteurs de sons de l'app
 *  (médias, témoignages) et de 🔊 L'ambiance d'époque.
 *  Transcription : 📝 du flux (podcast:transcript) ou l'outil local qui existe (app-outils-b-transcrire.js, whisper : rien n'est envoyé).
 *  Invité, mode consultation : on écoute ce qui est déjà sur l'ordinateur ; jamais d'épisode en ligne (aucune connexion de leur fait).
 *  Réglages : genealogie-ecouter {skipB, skipF, resume, keys, duck, …} (suivent les défauts du site). Bibliothèque : app-podcasts.js.
 *  Essai : tests/test-ecouter-podcasts.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const A = () => window.LCNDA_APP || {};
    const {T, esc, toast, undoToast, pop, reg, elOf, setTip, readOnly} = C;
    const PREF = 'genealogie-ecouter', QKEY = 'lcnda-ecouter-file', POSKEY = 'lcnda-ecouter-pos', SPDKEY = 'lcnda-ecouter-vitesse';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const DEF = {skipB: 15, skipF: 30, resume: true, keys: true, duck: true};
    const prefs = () => { const v = lsGet(PREF, {}); return {...DEF, ...(v && typeof v === 'object' ? v : {})}; };
    const setPref = patch => lsSet(PREF, {...lsGet(PREF, {}), ...patch});
    const post = (body) => A().api('podcasts_write', {}, {method: 'POST', body});
    const mmss = s => { s = Math.max(0, Math.floor(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
    const SPEEDS = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
    const fmtSpeed = v => `${String(v).replace('.', ',')}×`;
    /** une adresse de son acceptée : un fichier de l'app (media/…), un fichier glissé (blob:), ou http(s) (sauf invité / consultation) */
    const srcOk = s => /^media\//.test(s || '') || /^blob:/.test(s || '') || (!readOnly() && /^https?:\/\//i.test(s || ''));

    /* ═════════ le lecteur unique ═════════ */
    let audio = document.getElementById('lc-ec-audio');
    if (!audio) { audio = document.createElement('audio'); audio.id = 'lc-ec-audio'; audio.preload = 'metadata'; audio.hidden = true; document.body ? document.body.appendChild(audio) : document.addEventListener('DOMContentLoaded', () => document.body.appendChild(audio), {once: true}); }
    const Q = (() => { const v = lsGet(QKEY, {}); return {cur: v?.cur && v.cur.k !== 'url' ? v.cur : null, list: Array.isArray(v?.list) ? v.list.filter(x => x && x.k !== 'url').slice(0, 200) : [], hist: Array.isArray(v?.hist) ? v.hist.slice(-20) : []}; })();
    const saveQ = () => lsSet(QKEY, {cur: Q.cur && Q.cur.k !== 'url' ? Q.cur : null, list: Q.list.filter(x => x.k !== 'url'), hist: Q.hist.filter(x => x.k !== 'url').slice(-20)});
    let amb = null, sleepAt = 0, sleepEnd = false, loadedKey = '', panel = null;
    const keyOf = it => (it ? `${it.k}:${it.id || it.scene || it.src}` : '');
    const posItem = it => (it?.k === 'ep' && it.id ? `e:${it.id}` : it?.k === 'media' && it.id ? `m:${it.id}` : '');
    const localPos = it => Number(lsGet(POSKEY, {})[keyOf(it)]) || 0;
    function rememberPos(force = false) {
        const it = Q.cur; if (!it || it.k === 'amb' || !audio.src) return;
        const p = audio.currentTime || 0, d = Number.isFinite(audio.duration) ? audio.duration : 0;
        const m = lsGet(POSKEY, {}); m[keyOf(it)] = d && p >= d - 20 ? 0 : Math.round(p); const ks = Object.keys(m); if (ks.length > 400) delete m[ks[0]]; lsSet(POSKEY, m);
        const pi = posItem(it); if (!pi || readOnly()) return;
        const now = Date.now(); if (!force && now - (rememberPos.at || 0) < 15000) return; rememberPos.at = now;
        post({op: 'pos', item: pi, position: p, duration: d}).catch(() => {});
    }
    function speedFor(it) {
        const m = lsGet(SPDKEY, {}); if (it?.pid && m['p' + it.pid]) return Number(m['p' + it.pid]);
        if (it?.speed) return Number(it.speed); return Number(m.last) || 1;
    }
    function setSpeed(v) {
        v = Math.max(0.5, Math.min(3, Number(v) || 1)); audio.playbackRate = v; audio.defaultPlaybackRate = v;
        const it = Q.cur, m = lsGet(SPDKEY, {}); if (it?.pid) m['p' + it.pid] = v; else m.last = v; lsSet(SPDKEY, m);
        if (it?.pid && !readOnly()) post({op: 'podcast', id: it.pid, patch: {speed: v}}).catch(() => {});
    }
    function stopAmb() { try { amb?.stop(); } catch (_) {} amb = null; }
    function load(it, autoplay = true) {
        stopAmb();
        if (Q.cur && Q.cur !== it) { rememberPos(true); Q.hist.push(Q.cur); Q.hist = Q.hist.slice(-20); }
        Q.cur = it; saveQ();
        if (it.k === 'amb') {
            audio.pause(); audio.removeAttribute('src'); loadedKey = keyOf(it);
            const AM = ext.tresorAmbiance; if (!AM?.SCENES?.[it.scene]) { toast(T('L’ambiance n’est pas là.'), 'error'); return paint(); }
            if (autoplay) { try { amb = AM.playScene({...AM.SCENES[it.scene][1]}); } catch (_) { toast(T('Ce navigateur ne sait pas jouer de sons.'), 'error'); } }
            return paint();
        }
        if (!srcOk(it.src)) { toast(readOnly() ? T('Pas téléchargé : en consultation, on n’écoute que ce qui est déjà sur l’ordinateur.') : T('Ce son ne se lit pas (fichier introuvable ?).'), 'error'); return paint(); }
        loadedKey = keyOf(it);
        audio.src = it.src;
        const start = prefs().resume ? (Number(it.position) || localPos(it)) : 0;
        const once = () => { audio.removeEventListener('loadedmetadata', once); if (start > 3 && (!Number.isFinite(audio.duration) || start < audio.duration - 10)) audio.currentTime = start; audio.playbackRate = speedFor(it); };
        audio.addEventListener('loadedmetadata', once);
        audio.playbackRate = speedFor(it);
        if (autoplay) audio.play().catch(e => { if (e?.name !== 'AbortError') toast(T('Ce son ne se lit pas (fichier introuvable ?).'), 'error'); });
        session(); paint();
    }
    const playing = () => (Q.cur?.k === 'amb' ? !!amb : !audio.paused && !!audio.src);
    function toggle() {
        const it = Q.cur; if (!it) { const n = Q.list.shift(); saveQ(); if (n) load(n); return; }
        if (it.k === 'amb') { if (amb) stopAmb(); else load(it); return paint(); }
        if (loadedKey !== keyOf(it) || !audio.src) return load(it);
        if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    }
    function skip(sec) { if (!audio.src || Q.cur?.k === 'amb') return; audio.currentTime = Math.max(0, Math.min((audio.duration || 1e9) - 0.5, audio.currentTime + sec)); paint(); }
    function next() { const n = Q.list.shift(); saveQ(); if (n) load(n); else { audio.pause(); stopAmb(); paint(); toast(T('La file « À écouter ensuite » est vide.')); } }
    function prev() {
        if (audio.src && audio.currentTime > 5) { audio.currentTime = 0; return; }
        const p = Q.hist.pop(); if (!p) { if (audio.src) audio.currentTime = 0; return; }
        if (Q.cur) Q.list.unshift(Q.cur); Q.cur = null; saveQ(); load(p);
    }
    /** ajouter à la file (next : juste après celui qui joue) ; play : tout de suite */
    function add(it, {play = false, next: nx = false, quiet = false} = {}) {
        if (!it) return;
        if (it.k !== 'amb' && !srcOk(it.src)) { toast(readOnly() ? T('Pas téléchargé : en consultation, on n’écoute que ce qui est déjà sur l’ordinateur.') : T('Ce son ne se lit pas (fichier introuvable ?).'), 'error'); return; }
        Q.list = Q.list.filter(x => keyOf(x) !== keyOf(it));
        if (play || (!Q.cur && !nx && !Q.list.length && !quiet)) { saveQ(); load(it); return; }
        if (nx) Q.list.unshift(it); else Q.list.push(it); saveQ(); paint();
        if (!quiet) toast(T('« {t} » ajouté à « À écouter ensuite ».', {t: it.title || ''}));
    }
    audio.addEventListener('play', () => { paint(); session(); });
    audio.addEventListener('pause', () => { rememberPos(true); paint(); });
    audio.addEventListener('timeupdate', () => { rememberPos(); paintTime(); if (sleepAt && Date.now() >= sleepAt && !sleepEnd) { sleepAt = 0; audio.pause(); paint(); toast(T('🌙 Arrêt : bonne nuit.')); } });
    audio.addEventListener('ended', () => {
        const it = Q.cur; rememberPos(true);
        if (it?.k === 'ep' && !readOnly()) post({op: 'episode', id: it.id, patch: {played: 1}}).then(() => ext.podcasts?.changed?.()).catch(() => {});
        if (sleepEnd) { sleepEnd = false; sleepAt = 0; paint(); toast(T('🌙 Arrêt : bonne nuit.')); return; }
        if (Q.list.length) next(); else paint();
    });
    audio.addEventListener('error', () => { if (audio.src) { toast(T('Ce son ne se lit pas (fichier introuvable ?).'), 'error'); paint(); } });
    // un autre son de l'app démarre : on se met en pause (jamais deux sons à la fois)
    document.addEventListener('play', e => { const t = e.target; if (t !== audio && t instanceof HTMLMediaElement && !t.muted && !audio.paused) audio.pause(); }, true);
    // 🔉 baisser le son pendant la lecture à voix haute de l'app
    setInterval(() => { if (!prefs().duck || !window.speechSynthesis) { if (audio.volume !== 1) audio.volume = 1; return; } const v = speechSynthesis.speaking ? 0.2 : 1; if (audio.volume !== v) audio.volume = v; }, 500);
    window.addEventListener('pagehide', () => rememberPos(true));

    /* ═════════ touches média de l'ordinateur (Media Session) ═════════ */
    function session() {
        const ms = navigator.mediaSession; if (!ms) return; const it = Q.cur;
        try {
            ms.metadata = it ? new MediaMetadata({title: it.title || '', artist: it.sub || '', album: 'LCNDA', artwork: it.cover ? [{src: new URL('media/' + it.cover, location.href).href, sizes: '512x512'}] : []}) : null;
            const P = prefs(), h = {play: () => toggle(), pause: () => audio.pause(), seekbackward: () => skip(-P.skipB), seekforward: () => skip(P.skipF), previoustrack: () => prev(), nexttrack: () => next(),
                seekto: d => { if (d && Number.isFinite(d.seekTime)) audio.currentTime = d.seekTime; }};
            Object.entries(h).forEach(([k, f]) => { try { ms.setActionHandler(k, P.keys ? f : null); } catch (_) {} });
        } catch (_) {}
    }

    /* ═════════ le carré et son panneau ═════════ */
    let sq = null;
    function paintSq() {
        const el = elOf('ecouter') || sq; if (!el) return; const on = playing();
        el.classList.toggle('is-on', on); el.classList.toggle('lc-cr-mobile', on || el.dataset.ecMobile === '1');
        setTip(el, Q.cur ? T('Écouter : {t}', {t: Q.cur.title || ''}) + (on ? '' : ` (${T('en pause')})`) : T('Écouter : un lecteur qui continue pendant que tu changes d’écran'));
    }
    function paintTime() {
        const el = panel?.el; if (!el?.isConnected) return;
        const s = el.querySelector('[data-ec-seek]'), d = Number.isFinite(audio.duration) ? audio.duration : (Q.cur?.dur || 0);
        if (s && document.activeElement !== s) { s.max = String(Math.max(1, Math.floor(d))); s.value = String(Math.floor(audio.currentTime || 0)); }
        const c = el.querySelector('[data-ec-cur]'); if (c) c.textContent = mmss(audio.currentTime);
        const t = el.querySelector('[data-ec-dur]'); if (t) t.textContent = d ? `−${mmss(d - (audio.currentTime || 0))}` : '';
        const z = el.querySelector('[data-ec-sleepleft]'); if (z) z.textContent = sleepEnd ? T('à la fin de l’épisode') : sleepAt ? T('dans {n} min', {n: Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000))}) : '';
    }
    function paint() { paintSq(); if (panel?.el?.isConnected) { panel.set(bodyHtml()); paintTime(); } }
    const coverHtml = it => it?.cover ? `<img src="media/${esc(it.cover.split('/').map(encodeURIComponent).join('/'))}" alt="">` : `<span aria-hidden="true">${it?.k === 'amb' ? '🔊' : it?.k === 'media' || it?.k === 'url' ? '🎙' : '📻'}</span>`;
    const pc = (a, b) => `<small class="ec-pc">✓ ${esc(T(a))} · ✗ ${esc(T(b))}</small>`;
    function bodyHtml() {
        const it = Q.cur, P = prefs(), on = playing(), sp = audio.playbackRate || 1, ro = readOnly();
        const now = it ? `<div class="ec-now"><div class="ec-cover">${coverHtml(it)}</div><div class="ec-what"><b>${esc(it.title || '')}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div></div>
            ${it.k === 'amb' ? `<p class="lc-cr-note">${esc(T('Sons fabriqués par l’ordinateur, en boucle.'))}</p>` : `<input type="range" class="ec-seek" data-ec-seek min="0" max="1" value="0" step="1" aria-label="${esc(T('Position dans le son'))}"><div class="ec-times"><span data-ec-cur>0:00</span><span data-ec-dur></span></div>`}`
            : `<p class="lc-cr-empty">${esc(T('Rien en cours. Choisis un épisode dans 🎧 Mes podcasts, un son de tes médias, ou glisse un fichier son sur le carré.'))}</p>`;
        const ctl = `<div class="ec-ctl" role="group" aria-label="${esc(T('Lecture'))}">
            <button type="button" class="button secondary" data-ec="prev" aria-label="${esc(T('Précédent'))}" title="${esc(T('Précédent'))}">⏮</button>
            <button type="button" class="button secondary" data-ec="back" title="${esc(T('Reculer de {n} s', {n: P.skipB}))}">↺ ${P.skipB} s</button>
            <button type="button" class="button ec-play" data-ec="toggle" aria-label="${esc(on ? T('Pause') : T('Écouter'))}">${on ? `⏸ ${esc(T('Pause'))}` : `▶ ${esc(T('Écouter'))}`}</button>
            <button type="button" class="button secondary" data-ec="fwd" title="${esc(T('Avancer de {n} s', {n: P.skipF}))}">${P.skipF} s ↻</button>
            <button type="button" class="button secondary" data-ec="next" aria-label="${esc(T('Suivant'))}" title="${esc(T('Suivant'))}">⏭</button></div>`;
        const SL = [[0, T('Pas d’arrêt')], [5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], ['end', T('À la fin de l’épisode')]];
        const sleepCur = sleepEnd ? 'end' : sleepAt ? String(sleepSel || 0) : '0';
        const tools = `<div class="lc-cr-row ec-tools"><label>${esc(T('Vitesse'))} <select data-ec-speed aria-label="${esc(T('Vitesse'))}">${SPEEDS.map(v => `<option value="${v}"${Math.abs(v - sp) < 0.01 ? ' selected' : ''}>${fmtSpeed(v)}</option>`).join('')}${SPEEDS.some(v => Math.abs(v - sp) < 0.01) ? '' : `<option value="${sp}" selected>${fmtSpeed(sp)}</option>`}</select></label>
            <label>🌙 ${esc(T('Arrêt dans…'))} <select data-ec-sleep>${SL.map(([v, l]) => `<option value="${v}"${String(v) === sleepCur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label> <small class="ec-muted" data-ec-sleepleft></small>
            ${it?.k === 'ep' && it.chapters ? `<button type="button" class="button small secondary" data-ec="chapters">📑 ${esc(T('Chapitres'))}</button>` : ''}
            ${it && it.k !== 'amb' ? `<button type="button" class="button small secondary" data-ec="transcript">📝 ${esc(it.k === 'ep' && it.transcript ? T('Transcription') : T('Transcrire'))}</button>` : ''}</div><div class="ec-extra" data-ec-extra hidden></div>`;
        const ql = Q.list.length ? `<ol class="ec-q">${Q.list.map((x, i) => `<li><span class="ec-qi" aria-hidden="true">${x.k === 'amb' ? '🔊' : x.k === 'ep' ? '📻' : '🎙'}</span><span class="ec-qt"><b>${esc(x.title || '')}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>
            <span class="ec-qa"><button type="button" class="icon-button small" data-ec-qplay="${i}" aria-label="${esc(T('Écouter maintenant'))}" title="${esc(T('Écouter maintenant'))}">▶</button>${i ? `<button type="button" class="icon-button small" data-ec-qup="${i}" aria-label="${esc(T('Monter'))}" title="${esc(T('Monter'))}">↑</button>` : ''}<button type="button" class="icon-button small" data-ec-qdel="${i}" aria-label="${esc(T('Retirer de la file'))}" title="${esc(T('Retirer de la file'))}">✕</button></span></li>`).join('')}</ol>`
            : `<p class="lc-cr-empty">${esc(T('La file est vide : « ＋ À écouter ensuite » sur un épisode, ou 🎧＋ à côté d’un son de l’app.'))}</p>`;
        const links = `<div class="lc-cr-row ec-links"><button type="button" class="button small secondary" data-ec="lib">🎧 ${esc(T('Mes podcasts'))}</button><button type="button" class="button small secondary" data-ec="sons">🎵 ${esc(T('Mes sons'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-ec="import">⤒ ${esc(T('Importer un podcast…'))}</button>`}</div>`;
        const adv = `<details class="ec-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} <span aria-hidden="true">▸</span></summary>
            <div class="lc-cr-row"><label>${esc(T('Reculer de'))} <select data-ec-pref="skipB">${[10, 15, 30].map(v => `<option value="${v}"${P.skipB === v ? ' selected' : ''}>${v} s</option>`).join('')}</select></label><label>${esc(T('Avancer de'))} <select data-ec-pref="skipF">${[10, 15, 30].map(v => `<option value="${v}"${P.skipF === v ? ' selected' : ''}>${v} s</option>`).join('')}</select></label></div>
            ${pc('un saut court : on réécoute un mot', 'plus de clics pour passer une publicité')}
            <label class="checkbox-line"><input type="checkbox" data-ec-pref="resume"${P.resume ? ' checked' : ''}> ${esc(T('Reprendre où on s’était arrêté (par épisode)'))}</label>${pc('on ne cherche jamais sa place', 'pour réécouter le début, ⏮')}
            <label class="checkbox-line"><input type="checkbox" data-ec-pref="keys"${P.keys ? ' checked' : ''}> ${esc(T('Touches du clavier et touches média de l’ordinateur (lecture, pause)'))}</label>${pc('lecture / pause sans ouvrir l’app', 'les touches média ne pilotent plus un autre lecteur')}
            <label class="checkbox-line"><input type="checkbox" data-ec-pref="duck"${P.duck ? ' checked' : ''}> ${esc(T('Baisser le son pendant la lecture à voix haute de l’app'))}</label>${pc('on entend la voix de l’app', 'le podcast devient très bas un moment')}
            <p class="lc-cr-note">${esc(T('Vitesse : gardée pour chaque podcast. Chapitres et transcription quand le podcast les donne ; sinon « 📝 Transcrire » avec l’outil local (rien n’est envoyé).'))}</p></details>`;
        return `<div class="ec-panel">${now}${ctl}${tools}<h4 class="ec-h">${esc(T('À écouter ensuite'))}</h4>${ql}${links}<p class="lc-cr-note">${esc(T('Il lit : les épisodes de tes podcasts, les sons de tes médias, l’ambiance d’époque, un fichier son glissé sur le carré. Le son continue quand tu changes d’écran.'))}</p>${adv}</div>`;
    }
    let sleepSel = 0;
    async function showExtra(el, what) {
        const box = el.querySelector('[data-ec-extra]'), it = Q.cur; if (!box || !it) return;
        if (!box.hidden && box.dataset.what === what) { box.hidden = true; return; }
        box.hidden = false; box.dataset.what = what; box.innerHTML = `<p class="lc-cr-note">${esc(T('Chargement…'))}</p>`;
        if (what === 'transcript' && !(it.k === 'ep' && it.transcript)) return transcribeLocal(box, it);
        try {
            let e = (await A().api('podcasts', {op: 'episode', id: it.id})).episode;
            const chOf = x => (Array.isArray(x?.chapters) ? x.chapters : Array.isArray(x?.chapters?.chapters) ? x.chapters.chapters : []);
            if (((what === 'chapters' && !chOf(e).length) || (what === 'transcript' && !e.transcript)) && !readOnly()) e = (await post({op: 'extras', id: it.id})).episode;
            if (what === 'chapters') box.innerHTML = chOf(e).length ? `<ol class="ec-chap">${chOf(e).map(c => `<li><button type="button" class="link-button" data-ec-at="${Number(c.startTime) || 0}">${esc(mmss(c.startTime))}</button> ${esc(c.title || '')}</li>`).join('')}</ol>` : `<p class="lc-cr-empty">${esc(T('Pas de chapitres pour cet épisode.'))}</p>`;
            else box.innerHTML = e.transcript ? `<div class="ec-tr" tabindex="0">${esc(e.transcript)}</div>` : `<p class="lc-cr-empty">${esc(T('Pas de transcription dans le flux.'))}</p>`;
        } catch (err) { box.innerHTML = `<p class="lc-cr-empty">${esc(err.message)}</p>`; }
        panel?.place?.();
    }
    async function transcribeLocal(box, it) {
        const open = ext.outilsB?.openTranscrire; if (!open) { box.innerHTML = `<p class="lc-cr-empty">${esc(T('Pas disponible ici.'))}</p>`; return; }
        const src = it.k === 'url' || /^media\//.test(it.src || '') ? it.src : '';
        if (!src) { box.innerHTML = `<p class="lc-cr-empty">${esc(T('Pour le transcrire sur cet ordinateur, télécharge d’abord l’épisode (⤓ dans 🎧 Mes podcasts).'))}</p>`; return; }
        try { const r = await fetch(src, {credentials: 'same-origin'}); if (!r.ok) throw new Error(); const blob = await r.blob(); box.hidden = true; C.closePop(false); open({blob, name: (it.title || 'episode') + '.mp3', media: it.k === 'media' && it.id ? {id: it.id, filename: it.filename, title: it.title} : null}); }
        catch (_) { box.innerHTML = `<p class="lc-cr-empty">${esc(T('Ce son ne se lit pas (fichier introuvable ?).'))}</p>`; }
    }
    function openPanel(anchor) {
        panel = pop(anchor, {title: `🎧 ${esc(T('Écouter'))}`, wide: true, cls: 'ec-pop', body: bodyHtml(), onClose: () => { panel = null; }, onOpen: el => {
            el.addEventListener('click', e => {
                const b = e.target.closest('[data-ec],[data-ec-qplay],[data-ec-qup],[data-ec-qdel],[data-ec-at]'); if (!b) return;
                const P = prefs(), a = b.dataset.ec;
                if (b.dataset.ecAt != null) { audio.currentTime = Number(b.dataset.ecAt) || 0; if (audio.paused) audio.play().catch(() => {}); return; }
                if (b.dataset.ecQplay != null) { const i = Number(b.dataset.ecQplay), [x] = Q.list.splice(i, 1); saveQ(); if (x) load(x); return; }
                if (b.dataset.ecQup != null) { const i = Number(b.dataset.ecQup); if (i > 0) { [Q.list[i - 1], Q.list[i]] = [Q.list[i], Q.list[i - 1]]; saveQ(); paint(); } return; }
                if (b.dataset.ecQdel != null) { const i = Number(b.dataset.ecQdel), [x] = Q.list.splice(i, 1); saveQ(); paint(); if (x) undoToast(T('« {t} » retiré de la file.', {t: x.title || ''}), () => { Q.list.splice(Math.min(i, Q.list.length), 0, x); saveQ(); paint(); }, '🎧'); return; }
                if (a === 'toggle') toggle(); else if (a === 'back') skip(-P.skipB); else if (a === 'fwd') skip(P.skipF); else if (a === 'next') next(); else if (a === 'prev') prev();
                else if (a === 'chapters' || a === 'transcript') showExtra(el, a);
                else if (a === 'lib') { C.closePop(false); ext.podcasts?.openLibrary?.(); }
                else if (a === 'import') { C.closePop(false); ext.podcasts?.importDialog?.({}); }
                else if (a === 'sons') pickSounds();
            });
            el.addEventListener('input', e => { if (e.target.matches('[data-ec-seek]')) { audio.currentTime = Number(e.target.value) || 0; paintTime(); } });
            el.addEventListener('change', e => {
                const t = e.target;
                if (t.matches('[data-ec-speed]')) setSpeed(t.value);
                else if (t.matches('[data-ec-sleep]')) { const v = t.value; sleepEnd = v === 'end'; sleepSel = Number(v) || 0; sleepAt = sleepSel ? Date.now() + sleepSel * 60000 : 0; paintTime(); if (v !== '0') toast(sleepEnd ? T('🌙 Arrêt à la fin de l’épisode.') : T('🌙 Arrêt dans {n} min.', {n: sleepSel})); }
                else if (t.matches('[data-ec-pref]')) { const k = t.dataset.ecPref; setPref({[k]: t.type === 'checkbox' ? t.checked : Number(t.value)}); session(); paint(); }
            });
            el.addEventListener('keydown', e => {
                if (!prefs().keys || e.target.matches('input:not([type=range]):not([type=checkbox]), select, textarea')) return;
                if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); toggle(); }
                else if (e.key === 'ArrowLeft' && !e.target.matches('[type=range]')) { e.preventDefault(); skip(-prefs().skipB); }
                else if (e.key === 'ArrowRight' && !e.target.matches('[type=range]')) { e.preventDefault(); skip(prefs().skipF); }
            });
            paintTime();
        }});
    }
    async function pickSounds() {
        const PK = window.LCNDA_PICKER; if (!PK?.openMediaPicker) return toast(T('Pas disponible ici.'), 'error');
        const l = await PK.openMediaPicker({types: ['audio'], multiple: true}); if (!l || !l.length) return;
        l.forEach((m, i) => add({k: 'media', id: Number(m.id) || 0, filename: m.filename, title: m.title || m.filename, src: `media/${String(m.filename).split('/').map(encodeURIComponent).join('/')}`}, {play: i === 0 && !playing(), quiet: true}));
        toast(T('{n} son(s) dans la file.', {n: l.length})); paint();
    }
    function dropFiles(files) {
        const l = [...(files || [])].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|ogg|opus|wav|flac|aac)$/i.test(f.name)).slice(0, 50);
        if (!l.length) return toast(T('Il faut un fichier son.'), 'error');
        l.forEach((f, i) => add({k: 'url', src: URL.createObjectURL(f), title: f.name.replace(/\.[^.]+$/, ''), sub: T('fichier de l’ordinateur')}, {play: i === 0 && !playing(), quiet: true}));
        toast(T('{n} son(s) dans la file.', {n: l.length})); paint();
    }
    reg({id: 'ecouter', icon: '🎧', label: 'Écouter', tip: 'Écouter : un lecteur qui continue pendant que tu changes d’écran (podcasts, sons des médias, ambiance d’époque)', group: 'Outils', pop: true,
        mount: el => { sq = el; paintSq();
            el.addEventListener('dragover', e => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); el.classList.add('is-over'); });
            el.addEventListener('dragleave', () => el.classList.remove('is-over'));
            el.addEventListener('drop', e => { el.classList.remove('is-over'); if (!e.dataTransfer?.files?.length) return; e.preventDefault(); dropFiles(e.dataTransfer.files); }); },
        go: a => openPanel(a)});

    /* ═════════ 🎧＋ « Ajouter à la file » à côté des autres sons de l'app ═════════ */
    const shown = () => !!elOf('ecouter') && !elOf('ecouter').hasAttribute('data-tb-off');
    function decorate() {
        if (!shown()) return;
        document.querySelectorAll('audio[controls]:not([data-ec-done])').forEach(au => {
            au.dataset.ecDone = '1'; if (au.closest('.ec-pop, dialog.ob-dlg')) return;
            const src = au.getAttribute('src') || ''; if (!/^media\//.test(src)) return;
            const card = au.closest('[data-media-card-id], [data-media-id]'), title = (card?.querySelector('strong, b, h3, h4')?.textContent || decodeURIComponent(src.split('/').pop() || '')).trim().slice(0, 200);
            const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-button small ec-addq'; b.textContent = '🎧＋';
            b.title = T('Ajouter à « À écouter ensuite » (le carré 🎧 Écouter)'); b.setAttribute('aria-label', b.title);
            b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); add({k: 'media', id: Number(card?.dataset.mediaCardId || card?.dataset.mediaId) || 0, filename: decodeURIComponent(src.slice(6)), title, src}); });
            au.insertAdjacentElement('afterend', b);
        });
        document.querySelectorAll('.h-trw-amb:not([data-ec-done])').forEach(box => {
            box.dataset.ecDone = '1'; const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary ec-addq'; b.textContent = '🎧＋';
            b.title = T('Ajouter à « À écouter ensuite » (le carré 🎧 Écouter)'); b.setAttribute('aria-label', b.title);
            b.addEventListener('click', () => { const AM = ext.tresorAmbiance, k = box.querySelector('[data-trw-scene]')?.value || 'veillee'; if (!AM?.SCENES?.[k]) return; add({k: 'amb', scene: k, title: `🔊 ${T('L’ambiance d’époque')} : ${T(AM.SCENES[k][0])}`}); });
            box.appendChild(b);
        });
    }
    let decoT = 0; new MutationObserver(() => { clearTimeout(decoT); decoT = setTimeout(decorate, 300); }).observe(document.documentElement, {childList: true, subtree: true});

    if (Q.cur && Q.cur.k !== 'amb' && srcOk(Q.cur.src)) { loadedKey = ''; setTimeout(paintSq, 0); }
    ext.ecouter = {add, play: it => add(it, {play: true}), toggle, next, prev, skip, current: () => Q.cur, queue: () => Q.list.slice(), playing, audio: () => audio, open: () => { const el = elOf('ecouter'); if (el && el.getClientRects().length) openPanel(el); else openPanel(document.querySelector('.topbar .topbar-meta') || document.body); }, dropFiles, paint};
})();
