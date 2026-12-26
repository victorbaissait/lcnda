/* LCNDA — 🎵 Ma musique : le lecteur (chargé à la demande, groupe « musique » d'app-a-la-demande.js). Maquette : docs/design/lecteur-musique.html.
 *  ▶ Deux éléments <audio> (A et B) branchés dans Web Audio : chacun son gain (fondu enchaîné 0–12 s, volume égal), puis
 *    l'égaliseur (10 filtres BiquadFilter), le volume, l'analyseur (visualisations) et la sortie. Le lecteur reste là d'un écran
 *    à l'autre (l'app ne recharge pas la page) : un mini-lecteur en bas à droite quand on n'est pas sur Ma musique.
 *  🔀 Aléatoire (vrai, sans le même artiste deux fois de suite, ⭐ favoris d'abord, mes ancêtres), 🔁 répéter (tout / un), fondu, « sans blanc »
 *    (le morceau suivant est préparé dans l'autre élément et part dès la fin), ⏲️ minuteur de sommeil (15/30/60 min ou fin du morceau,
 *    arrêt en douceur), 📝 paroles (.lrc à côté du fichier, ou écrites à la main), 🎚️ égaliseur, volume égal (sonie LUFS mesurée une fois
 *    par morceau avec ext.montageLoud, gardée dans la base), touches multimédia (Media Session), raccourcis (Réglages › Raccourcis).
 *  🎧 Un seul son à la fois : si 🎧 Écouter (podcasts) ou une vidéo démarre, la musique se met en pause, et inversement.
 *  🔒 Rien ne part sur Internet : les fichiers viennent de l'app (api.php?action=musique_file). */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const C = () => window.LCNDA_MUSIQUE_CORE;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => ext.musique?.RO?.() ?? document.body.classList.contains('is-kiosk');
    const SKEY = 'genealogie-musique', QKEY = 'lcnda-musique-file';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };

    /* ═════════ les réglages (Réglages › … et 🎨 Habillage) ═════════ */
    const DEF = {skin: 'classic', accent: '', bg: '', layout: ['cover', 'queue', 'lyrics', 'viz'], hidden: [], viz: 'bars', eqOn: false, eqPreset: 'flat', eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        norm: true, normTarget: -16, fade: 0, gapless: true, shuffleMode: 'artist', repeat: 'off', shuffle: false, volume: 0.9, radioVoice: true, radioLiving: false, together: false, view: 'tracks', density: 'normal'};
    function settings() {
        const s = {...DEF, ...(lsGet(SKEY, {}) || {})};
        s.fade = Math.max(0, Math.min(12, Number(s.fade) || 0)); s.volume = Math.max(0, Math.min(1, Number(s.volume))); if (!isFinite(s.volume)) s.volume = 0.9;
        if (!Array.isArray(s.eq) || s.eq.length !== 10) s.eq = DEF.eq.slice(); s.eq = s.eq.map(x => Math.max(-12, Math.min(12, Number(x) || 0)));
        if (!['classic', 'vinyl', 'cassette', 'radio', 'minimal'].includes(s.skin)) s.skin = 'classic';
        if (!['bars', 'wave', 'circle', 'none'].includes(s.viz)) s.viz = 'bars';
        if (!['true', 'artist', 'fav', 'ancestors'].includes(s.shuffleMode)) s.shuffleMode = 'artist';
        if (!['off', 'all', 'one'].includes(s.repeat)) s.repeat = 'off';
        const all = ['cover', 'queue', 'lyrics', 'viz']; s.layout = [...new Set((Array.isArray(s.layout) ? s.layout : []).filter(x => all.includes(x)).concat(all))];
        s.hidden = (Array.isArray(s.hidden) ? s.hidden : []).filter(x => all.includes(x));
        if (!/^#[0-9a-f]{6}$/i.test(s.accent || '')) s.accent = ''; if (!/^#[0-9a-f]{6}$/i.test(s.bg || '')) s.bg = '';
        return s;
    }
    function saveSettings(patch) { const s = {...settings(), ...patch}; lsSet(SKEY, s); applySettings(); emit(); return s; }

    /* ═════════ la file ═════════ */
    const slim = t => (t ? {id: Number(t.id), title: t.title || '', artist: t.artist || '', album: t.album || '', year: Number(t.year) || 0, genre: t.genre || '', duration: Number(t.duration) || 0, cover: t.cover || '', file: t.file || '', fav: t.fav ? 1 : 0, lufs: t.lufs ?? null, peak: Number(t.peak) || 0, family: t.family ? 1 : 0} : null);
    const saved = lsGet(QKEY, {}) || {};
    let queue = Array.isArray(saved.queue) ? saved.queue.map(slim).filter(t => t && t.id) : [];
    let order = Array.isArray(saved.order) && saved.order.length === queue.length ? saved.order.map(Number) : queue.map((_, i) => i); // l'ordre de lecture (aléatoire ou non)
    let at = Math.max(0, Math.min(order.length - 1, Number(saved.at) || 0));
    let startPos = Number(saved.pos) || 0;
    let radio = null; // {sentences: {track_id: phrase}} quand la radio de la famille joue
    const cur = () => (order.length ? queue[order[at]] || null : null);
    function persist() { lsSet(QKEY, {queue: queue.slice(0, 5000), order, at, pos: active ? Math.floor(active.currentTime || 0) : 0, cur: cur()}); }
    function emit() { try { document.dispatchEvent(new CustomEvent('lcnda:musique', {detail: {cur: cur(), playing: playing()}})); } catch (_) {} paintMini(); }

    /* ═════════ le son : deux éléments, Web Audio ═════════ */
    let ctx = null, master = null, analyser = null, eqNodes = [], duck = null;
    const els = [], gains = [];
    let active = null, other = null, fading = false, fadeTimer = 0, preloadedFor = -1, countedFor = -1;
    function mkEl(n) {
        let a = document.getElementById('lc-mm-' + n);
        if (!a) { a = document.createElement('audio'); a.id = 'lc-mm-' + n; a.preload = 'auto'; a.hidden = true; a.dataset.lcMusique = '1'; document.body.appendChild(a); }
        return a;
    }
    function init() {
        if (els.length) return;
        els.push(mkEl('a'), mkEl('b')); active = els[0]; other = els[1];
        els.forEach(a => {
            a.addEventListener('timeupdate', () => onTime(a));
            a.addEventListener('ended', () => onEnded(a));
            a.addEventListener('play', () => { if (a === active) { emit(); session(); now(); } });
            a.addEventListener('pause', () => { if (a === active && !fading) { emit(); session(); persist(); now(); } });
            a.addEventListener('error', () => { if (a !== active || !a.getAttribute('src')) return; A().toast?.(T('Ce morceau ne peut pas être lu (fichier déplacé, effacé, ou format que ce navigateur ne sait pas lire).'), 'error'); setTimeout(() => next(true), 600); });
            a.volume = 1;
        });
    }
    function graph() {
        if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        try {
            ctx = new AC();
            master = ctx.createGain(); duck = ctx.createGain(); analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.8;
            const F = C().EQ_FREQ;
            eqNodes = F.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === F.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; b.gain.value = 0; return b; });
            els.forEach((a, i) => { const src = ctx.createMediaElementSource(a), g = ctx.createGain(); g.gain.value = a === active ? 1 : 0; src.connect(g); g.connect(eqNodes[0]); gains[i] = g; });
            for (let i = 0; i < eqNodes.length - 1; i++) eqNodes[i].connect(eqNodes[i + 1]);
            eqNodes[eqNodes.length - 1].connect(duck); duck.connect(master); master.connect(analyser); analyser.connect(ctx.destination);
            applySettings();
        } catch (e) { console.error(e); ctx = null; }
    }
    const gOf = a => gains[els.indexOf(a)];
    function normOf(t) { const s = settings(); return s.norm && t && t.lufs != null ? C().normGain(Number(t.lufs), Number(t.peak) || 0, Number(s.normTarget) || -16) : 1; }
    function applySettings() {
        const s = settings();
        if (master) master.gain.value = s.volume; else els.forEach(a => { a.volume = s.volume; });
        eqNodes.forEach((b, i) => { b.gain.value = s.eqOn ? s.eq[i] : 0; });
        if (ctx && active && !fading) { const g = gOf(active); if (g) g.gain.value = normOf(cur()); }
        document.documentElement.style.setProperty('--mm-accent', s.accent || ''); if (!s.accent) document.documentElement.style.removeProperty('--mm-accent');
        const encre = s.accent && window.LCNDA_UI?.inkOn?.(s.accent); // une couleur choisie : l'encre qui s'y lit
        if (encre) document.documentElement.style.setProperty('--mm-accent-ink', encre); else document.documentElement.style.removeProperty('--mm-accent-ink');
        if (s.bg) document.documentElement.style.setProperty('--mm-bg', s.bg); else document.documentElement.style.removeProperty('--mm-bg');
    }
    const urlOf = t => `api.php?action=musique_file&id=${Number(t.id)}${window.LCNDA_GENEALOGY && window.LCNDA_GENEALOGY !== 'main' ? `&g=${encodeURIComponent(window.LCNDA_GENEALOGY)}` : ''}`;
    function load(el, t) { if (!t) return; const u = urlOf(t); if (el.getAttribute('src') !== u) { el.setAttribute('src', u); el.load(); } }
    const playing = () => !!(active && !active.paused && active.getAttribute('src'));

    async function start(pos = 0) {
        init(); graph();
        const t = cur(); if (!t) { emit(); return; }
        clearTimeout(fadeTimer); fading = false;
        els.forEach(a => { if (a !== active) { a.pause(); const g = gOf(a); if (g) g.gain.value = 0; } });
        load(active, t);
        const g = gOf(active); if (g) g.gain.value = normOf(t);
        if (pos > 0) { const seek = () => { try { active.currentTime = pos; } catch (_) {} }; if (active.readyState >= 1) seek(); else active.addEventListener('loadedmetadata', seek, {once: true}); }
        preloadedFor = -1; countedFor = -1;
        try { await active.play(); } catch (e) { if (e && e.name !== 'AbortError') { console.warn(e); } }
        persist(); emit(); session(); lyricsFor(t); measure(t); radioSay(t); now();
    }
    function play() { if (!cur()) return; init(); graph(); if (active.getAttribute('src') && active.src.includes(`id=${cur().id}`)) { active.play().catch(() => {}); return; } start(startPos); startPos = 0; }
    function pause() { if (active) active.pause(); persist(); }
    function toggle() { if (playing()) pause(); else play(); }
    function jump(i, pos = 0) { if (!order.length) return; at = (i + order.length) % order.length; start(pos); }
    function next(auto = false) {
        if (!order.length) return;
        const s = settings();
        if (auto && s.repeat === 'one') return jump(at);
        if (at + 1 >= order.length) { if (s.repeat === 'all' || !auto) { if (s.shuffle) reshuffle(false); return jump(0); } pause(); at = 0; persist(); emit(); return; }
        jump(at + 1);
    }
    function prev() { if (active && active.currentTime > 4) { active.currentTime = 0; return; } jump(at - 1); }
    function seek(sec) { if (active && isFinite(sec)) { try { active.currentTime = Math.max(0, Math.min((active.duration || sec), sec)); } catch (_) {} } }
    function skip(d) { if (active) seek((active.currentTime || 0) + d); }
    function volume(v) { saveSettings({volume: Math.max(0, Math.min(1, v))}); }

    /** fondu enchaîné et « sans blanc » : quand il reste `fade` secondes, le suivant démarre dans l'autre élément */
    function onTime(a) {
        if (a !== active) return;
        const t = cur(), s = settings(), d = a.duration, left = d - a.currentTime;
        if (t && countedFor !== at && a.currentTime > Math.min(30, (d || 60) / 2)) { countedFor = at; if (!RO()) A().api?.('musique_write', {}, {method: 'POST', body: {op: 'played', id: t.id}}).catch(() => {}); }
        if (sleep.mode === 'end' && left < 6 && left > 0 && !sleep.fading) softStop(Math.max(1, left - 0.3));
        if (!isFinite(d) || s.repeat === 'one' || sleep.stopAfter) return;
        const ni = at + 1 < order.length ? at + 1 : (s.repeat === 'all' ? 0 : -1); if (ni < 0) return;
        if (preloadedFor !== ni && left < Math.max(15, s.fade + 5)) { preloadedFor = ni; load(other, queue[order[ni]]); }
        if (s.fade > 0 && ctx && !fading && left <= s.fade && left > 0.3) crossfade(ni, left);
        if (sleep.mode === 'end') return;
    }
    function crossfade(ni, left) {
        fading = true;
        const from = active, to = other, gF = gOf(from), gT = gOf(to), nt = queue[order[ni]], now0 = ctx.currentTime, dur = Math.max(0.3, Math.min(left, settings().fade));
        load(to, nt); try { to.currentTime = 0; } catch (_) {}
        gT.gain.cancelScheduledValues(now0); gT.gain.setValueAtTime(0, now0); gT.gain.linearRampToValueAtTime(normOf(nt), now0 + dur);
        gF.gain.cancelScheduledValues(now0); gF.gain.setValueAtTime(gF.gain.value, now0); gF.gain.linearRampToValueAtTime(0, now0 + dur);
        to.play().catch(() => {});
        active = to; other = from; at = ni; preloadedFor = -1; countedFor = -1;
        fadeTimer = setTimeout(() => { from.pause(); fading = false; emit(); }, dur * 1000 + 80);
        persist(); emit(); session(); lyricsFor(nt); measure(nt); radioSay(nt); now();
    }
    function onEnded(a) {
        if (a !== active || fading) return;
        if (sleep.stopAfter) { sleep.stopAfter = false; sleepClear(); pause(); A().toast?.(T('⏲️ Bonne nuit : la musique s’est arrêtée.')); return; }
        const s = settings();
        if (s.repeat === 'one') return jump(at);
        const ni = at + 1 < order.length ? at + 1 : (s.repeat === 'all' ? 0 : -1);
        if (ni < 0) { pause(); emit(); return; }
        if (s.gapless && other.getAttribute('src') === urlOf(queue[order[ni]])) { // déjà prêt dans l'autre élément : il part tout de suite
            const from = active; active = other; other = from; at = ni; preloadedFor = -1; countedFor = -1;
            const g = gOf(active); if (g) g.gain.value = normOf(cur()); const g2 = gOf(other); if (g2) g2.gain.value = 0;
            try { active.currentTime = 0; } catch (_) {}
            active.play().catch(() => {}); persist(); emit(); session(); lyricsFor(cur()); measure(cur()); radioSay(cur()); now();
            return;
        }
        next(true);
    }

    /* ═════════ la file : remplir, lire ensuite, déplacer ═════════ */
    function reshuffle(keepCurrent = true) {
        const s = settings(), c = cur(), idx = queue.map((t, i) => ({...t, _i: i}));
        const linked = new Set((ext.musiqueLib?.()?.links || []).map(l => l.track_id));
        let list = C().shuffle(idx, s.shuffleMode, {linked});
        if (s.shuffleMode === 'ancestors' && !list.length) list = C().shuffle(idx, 'artist');
        order = list.map(t => t._i);
        if (keepCurrent && c) { const ci = queue.indexOf(c), p = order.indexOf(ci); if (p > 0) { order.splice(p, 1); order.unshift(ci); } else if (p < 0) order.unshift(ci); }
        at = 0;
    }
    /** remplacer la file et lire (opts : {start: index dans tracks, shuffle, radio}) */
    function setQueue(tracks, opts = {}) {
        queue = tracks.map(slim).filter(t => t && t.id); radio = opts.radio || null;
        order = queue.map((_, i) => i); at = Math.max(0, Math.min(queue.length - 1, Number(opts.start) || 0));
        const s = settings(); const sh = opts.shuffle ?? s.shuffle;
        if (sh) { const first = queue[at]; reshuffle(false); if (opts.start != null && first) { const fi = queue.indexOf(first), p = order.indexOf(fi); order.splice(p, 1); order.unshift(fi); } at = 0; }
        persist(); emit();
        if (queue.length) start(0);
    }
    function trackById(id) { const lib = ext.musiqueLib?.(); return lib?.tracks?.find(t => t.id === Number(id)) || queue.find(t => t.id === Number(id)) || null; }
    function playIds(ids, opts = {}) { const ts = (ids || []).map(trackById).filter(Boolean); if (!ts.length) { A().toast?.(T('Ce morceau n’est pas dans ta bibliothèque.'), 'error'); return; } setQueue(ts, opts); }
    /** ⤵ lire ensuite (juste après celui en cours) ou ajouter à la fin */
    function enqueue(tracks, where = 'end') {
        const add = tracks.map(slim).filter(Boolean); if (!add.length) return;
        const base = queue.length; queue.push(...add);
        const idx = add.map((_, i) => base + i);
        if (!order.length) { order = idx; at = 0; } else if (where === 'next') order.splice(at + 1, 0, ...idx); else order.push(...idx);
        persist(); emit();
        A().toast?.(where === 'next' ? T('⤵ Lu juste après : {n}', {n: add.length}) : T('＋ Ajouté à la file : {n}', {n: add.length}));
    }
    /** déplacer dans l'ordre de lecture (glisser-déposer de la file) */
    function move(from, to) {
        if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return;
        const c = order[at]; const [x] = order.splice(from, 1); order.splice(to, 0, x); at = order.indexOf(c); persist(); emit();
    }
    function removeAt(i) {
        if (i < 0 || i >= order.length) return null;
        const wasCur = i === at, x = order[i]; order.splice(i, 1); if (i < at) at--; if (at >= order.length) at = Math.max(0, order.length - 1);
        persist(); emit(); if (wasCur && playing()) start(0); return {i, x};
    }
    function clearQueue() { const old = {queue, order, at}; pause(); queue = []; order = []; at = 0; els.forEach(a => { a.removeAttribute('src'); a.load(); }); persist(); emit(); return old; }
    function restoreQueue(o) { queue = o.queue; order = o.order; at = o.at; persist(); emit(); }

    /* ═════════ ⏲️ minuteur de sommeil ═════════ */
    const sleep = {mode: '', until: 0, timer: 0, stopAfter: false, fading: false};
    function sleepSet(mode) {
        sleepClear();
        if (mode === 'end') { sleep.mode = 'end'; sleep.stopAfter = true; }
        else if (Number(mode) > 0) { sleep.mode = 'min'; sleep.until = Date.now() + Number(mode) * 60000; sleep.timer = setTimeout(() => softStop(10), Math.max(0, Number(mode) * 60000 - 10000)); }
        emit();
    }
    function sleepClear() { clearTimeout(sleep.timer); sleep.mode = ''; sleep.until = 0; sleep.stopAfter = false; sleep.fading = false; if (duck && ctx) { duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.value = 1; } emit(); }
    /** baisser doucement en `sec` secondes, puis pause */
    function softStop(sec) {
        sleep.fading = true;
        const done = () => { pause(); sleep.stopAfter = false; sleepClear(); A().toast?.(T('⏲️ Bonne nuit : la musique s’est arrêtée.')); };
        if (ctx && duck) { const t0 = ctx.currentTime; duck.gain.cancelScheduledValues(t0); duck.gain.setValueAtTime(duck.gain.value, t0); duck.gain.linearRampToValueAtTime(0.0001, t0 + sec); setTimeout(done, sec * 1000 + 50); }
        else { const v0 = active?.volume ?? 1, steps = 20; let i = 0; const iv = setInterval(() => { i++; if (active) active.volume = Math.max(0, v0 * (1 - i / steps)); if (i >= steps) { clearInterval(iv); done(); if (active) active.volume = v0; } }, sec * 1000 / steps); }
    }

    /* ═════════ 📝 les paroles ═════════ */
    let lyr = {id: 0, synced: false, lines: [], text: ''};
    async function lyricsFor(t) {
        if (!t) return; if (lyr.id === t.id) return; lyr = {id: t.id, synced: false, lines: [], text: '', loading: true}; emit();
        let d = null; try { d = await A().api('musique', {op: 'lyrics', id: t.id}); } catch (_) {}
        if (lyr.id !== t.id) return;
        if (d?.lrc) { const p = C().parseLRC(d.lrc); lyr = {id: t.id, synced: p.synced, lines: p.lines, text: '', from: 'lrc'}; }
        else if (d?.text) { const p = /\[\d{1,3}:\d{2}/.test(d.text) ? C().parseLRC(d.text) : {synced: false, lines: d.text.split(/\n/).map(x => ({t: -1, text: x}))}; lyr = {id: t.id, synced: p.synced, lines: p.lines, text: d.text, from: 'typed'}; }
        else lyr = {id: t.id, synced: false, lines: [], text: ''};
        emit();
    }
    const lyricsReload = () => { const t = cur(); lyr.id = 0; if (t) lyricsFor(t); };

    /* ═════════ 🎚️ volume égal : la sonie, mesurée une fois par morceau ═════════ */
    const measuring = new Set();
    async function measure(t) {
        if (!t || t.lufs != null || !settings().norm || RO() || measuring.has(t.id) || !ext.montageLoud?.lufs) return;
        measuring.add(t.id);
        try {
            const r = await fetch(urlOf(t), {credentials: 'same-origin'}); if (!r.ok) return;
            const len = Number(r.headers.get('content-length')) || 0; if (len > 80 * 1048576) return;
            const buf = await r.arrayBuffer();
            const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!AC) return;
            const oc = new AC(1, 1, 44100);
            const ab = await new Promise((ok, ko) => { const p = oc.decodeAudioData(buf, ok, ko); if (p && p.then) p.then(ok, ko); });
            const chans = []; for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) chans.push(ab.getChannelData(c));
            const m = ext.montageLoud.lufs(chans, ab.sampleRate); if (!m || !isFinite(m.lufs)) return;
            t.lufs = Math.round(m.lufs * 100) / 100; t.peak = Number(m.peak) || 0;
            const lt = trackById(t.id); if (lt && lt !== t) { lt.lufs = t.lufs; lt.peak = t.peak; }
            await A().api('musique_write', {}, {method: 'POST', body: {op: 'lufs', id: t.id, lufs: t.lufs, peak: t.peak}}).catch(() => {});
            if (cur()?.id === t.id && ctx && !fading) { const g = gOf(active); if (g) g.gain.setTargetAtTime(normOf(t), ctx.currentTime, 0.5); }
        } catch (_) { /* un format que le navigateur ne sait pas décoder : pas de mesure */ } finally { measuring.delete(t.id); }
    }

    /* ═════════ 📻 la radio de la famille : une phrase dite au début du morceau ═════════ */
    let lastSaid = '';
    function radioSay(t) {
        if (!radio || !t) return;
        const sentence = radio.sentences?.[t.id] || ''; radio.now = sentence; emit();
        if (!sentence || !settings().radioVoice || lastSaid === `${t.id}:${at}`) return; lastSaid = `${t.id}:${at}`;
        const S = window.speechSynthesis; if (!S || typeof SpeechSynthesisUtterance === 'undefined') return;
        try {
            const u = new SpeechSynthesisUtterance(sentence); u.lang = document.documentElement.lang || 'fr-FR'; u.rate = 0.95;
            const v = S.getVoices().find(x => x.localService !== false && x.lang && x.lang.slice(0, 2) === u.lang.slice(0, 2)); if (v) u.voice = v;
            if (ctx && duck) { duck.gain.setTargetAtTime(0.25, ctx.currentTime, 0.2); }
            S.cancel(); S.speak(u);
            const back = () => { if (ctx && duck && !sleep.fading) duck.gain.setTargetAtTime(1, ctx.currentTime, 0.4); };
            u.onend = back; u.onerror = back; let n = 0; const iv = setInterval(() => { if (!S.speaking || ++n > 120) { clearInterval(iv); back(); } }, 250);
        } catch (_) {}
    }
    const radioNow = () => radio?.now || '';

    /* ═════════ 🎧 écouter ensemble : ce qui joue, pour les invités du réseau ═════════ */
    let nowT = 0;
    function now() {
        if (RO() || !settings().together) return;
        clearTimeout(nowT); nowT = setTimeout(() => {
            const t = cur(), lib = ext.musiqueLib?.(), pids = (lib?.links || []).filter(l => t && l.track_id === t.id).map(l => l.person_id);
            A().api?.('musique_write', {}, {method: 'POST', body: {op: 'now', on: !!t, playing: playing(), track_id: t?.id || 0, title: t?.title || '', artist: t?.artist || '', album: t?.album || '', year: t?.year || 0, radio: !!radio, sentence: radioNow(), person_ids: pids}}).catch(() => {});
        }, 400);
    }
    function togetherOff() { if (!RO()) A().api?.('musique_write', {}, {method: 'POST', body: {op: 'now', on: false}}).catch(() => {}); }

    /* ═════════ ⌨️ touches multimédia (Media Session) ═════════ */
    function session() {
        const ms = navigator.mediaSession; if (!ms) return;
        const t = cur();
        try {
            if (t && window.MediaMetadata) ms.metadata = new MediaMetadata({title: t.title || t.file || '', artist: t.artist || '', album: t.album || '', artwork: t.cover ? [{src: `media/${t.cover}`, sizes: '512x512'}] : []});
            ms.playbackState = playing() ? 'playing' : 'paused';
            const H = {play: () => play(), pause: () => pause(), nexttrack: () => next(), previoustrack: () => prev(), seekbackward: d => skip(-(d?.seekOffset || 10)), seekforward: d => skip(d?.seekOffset || 10), seekto: d => seek(d.seekTime), stop: () => pause()};
            Object.entries(H).forEach(([k, f]) => { try { ms.setActionHandler(k, f); } catch (_) {} });
        } catch (_) {}
    }

    /* ═════════ un seul son à la fois ═════════ */
    document.addEventListener('play', e => {
        const t = e.target; if (!(t instanceof HTMLMediaElement) || els.includes(t) || t.muted) return;
        if (playing()) pause();
    }, true);

    /* ═════════ ⌨️ les raccourcis : ceux de départ, et ceux donnés dans Réglages › Raccourcis (🎵 Ma musique) ═════════ */
    const CMDS = {
        play: toggle, next: () => next(), prev: () => prev(), fwd: () => skip(10), back: () => skip(-10), louder: () => volume(settings().volume + 0.05), softer: () => volume(settings().volume - 0.05),
        shuffle: () => { const on = !settings().shuffle; saveSettings({shuffle: on}); if (on) reshuffle(true); else { const c = order[at]; order = queue.map((_, i) => i); at = Math.max(0, order.indexOf(c)); } persist(); emit(); },
        repeat: () => { const r = settings().repeat; saveSettings({repeat: r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'}); },
        fav: () => ext.musiqueUI?.toggleFav?.(cur()?.id),
        lyrics: () => ext.musiqueUI?.togglePanel?.('lyrics'),
    };
    const BUILT = {Space: 'play', 'Alt+ArrowRight': 'next', 'Alt+ArrowLeft': 'prev', 'Shift+ArrowRight': 'fwd', 'Shift+ArrowLeft': 'back', 'Alt+ArrowUp': 'louder', 'Alt+ArrowDown': 'softer', S: 'shuffle', R: 'repeat', F: 'fav', L: 'lyrics'};
    function run(name) { const f = CMDS[name]; if (f) { f(); return true; } const b = document.querySelector(`#workspace [data-mm-cmd="${CSS.escape(name)}"]`); if (b) { b.click(); return true; } return false; }
    document.addEventListener('keydown', e => {
        if (A().state?.module !== 'musique' || e.defaultPrevented) return;
        if (document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return;
        const K = A().shortcutKit; const combo = K?.eventCombo ? K.eventCombo(e) : (e.key === ' ' ? 'Space' : ''); if (!combo) return;
        const mine = ext.editorKeysInternals?.prefs?.()?.musique || {};
        const id = Object.keys(mine).find(k => mine[k] === combo);
        const ownTaken = new Set(Object.keys(mine).map(k => k.replace(/^data-mm-cmd=/, '')));
        let name = id ? id.replace(/^data-mm-cmd=/, '') : '';
        if (!name) { const b = BUILT[combo] || BUILT[combo.replace(/^Shift\+(?=[A-Z]$)/, '')]; if (b && !ownTaken.has(b)) name = b; }
        if (!name) return;
        if (e.target.closest?.('button, a') && combo === 'Space') return; // Espace sur un bouton : le bouton
        if (run(name)) e.preventDefault();
    });

    /* ═════════ le mini-lecteur (quand on n'est pas sur Ma musique) ═════════ */
    let mini = null;
    function paintMini() {
        const t = cur(), onScreen = A().state?.module === 'musique';
        if (!t || onScreen || (!playing() && !mini)) { if (mini) mini.hidden = true; return; }
        if (!mini) {
            mini = document.createElement('div'); mini.className = 'mm-mini'; mini.setAttribute('role', 'region'); mini.setAttribute('aria-label', T('Mini-lecteur de musique'));
            document.body.appendChild(mini);
            mini.addEventListener('click', e => { const b = e.target.closest('[data-mmm]'); if (!b) return; const k = b.dataset.mmm; if (k === 'toggle') toggle(); else if (k === 'next') next(); else if (k === 'prev') prev(); else if (k === 'open') ext.musique?.open(''); else if (k === 'close') { pause(); mini.hidden = true; } });
        }
        mini.hidden = false;
        mini.innerHTML = `<button type="button" class="mm-mini-open" data-mmm="open" title="${esc(T('Ouvrir Ma musique'))}">${t.cover ? `<img src="media/${esc(t.cover)}" alt="">` : '<span aria-hidden="true">🎵</span>'}<span class="mm-mini-txt"><b>${esc(t.title || t.file)}</b><small>${esc(t.artist || '')}</small></span></button>
            <button type="button" data-mmm="prev" aria-label="${esc(T('Morceau précédent'))}">⏮</button><button type="button" data-mmm="toggle" aria-label="${esc(playing() ? T('Pause') : T('Lecture'))}">${playing() ? '⏸' : '▶'}</button><button type="button" data-mmm="next" aria-label="${esc(T('Morceau suivant'))}">⏭</button><button type="button" data-mmm="close" aria-label="${esc(T('Arrêter et fermer'))}">✕</button>`;
    }
    document.addEventListener('click', e => { if (e.target.closest?.('.nav-item, [data-module]')) setTimeout(paintMini, 50); }, true);
    window.addEventListener('hashchange', () => setTimeout(paintMini, 50));

    ext.musiquePlayer = {play, pause, toggle, next, prev, seek, skip, volume, jump, setQueue, playIds, enqueue, move, removeAt, clearQueue, restoreQueue, reshuffle,
        current: cur, playing, queue: () => order.map(i => queue[i]), index: () => at, position: () => (active ? active.currentTime || 0 : 0), duration: () => (active && isFinite(active.duration) ? active.duration : (cur()?.duration || 0)),
        analyser: () => analyser, settings, saveSettings, applySettings, sleepSet, sleepClear, sleepState: () => ({...sleep}), lyrics: () => lyr, lyricsReload, radioNow, isRadio: () => !!radio, run, CMDS, BUILT, now, togetherOff, paintMini, els: () => els, emit, urlOf};
    applySettings();
})();
