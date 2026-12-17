/* LCNDA — 🍅 UN seul Pomodoro (25 min de travail + 5 min de pause, en boucle) pour toute l'app (maquette docs/design/harmonisation-32.html,
 *  carte 13, C4 option A). Le carré « ⏱ Minuteur de recherche » (app-carres-plus.js, aussi dans les 🧰 Petits outils) et le widget
 *  « ⏳ Minuteur » de l'Atelier en mode Pomodoro (heritage-atelier-widgets.js) montrent le MÊME compte à rebours : un seul état,
 *  un seul réglage (durées de travail et de pause).
 *  Rangé dans le réglage « genealogie-pomodoro » (suit la base et un autre ordinateur, comme tous les « genealogie-* ») :
 *    {work, pause, end, left, len, brk, rounds, day: {d: 'AAAA-MM-JJ', ms}} — end : fin de la phase en cours (en marche) ; left : le reste
 *    (en pause) ; len : la durée de la phase en cours, fixée à son début (changer le réglage vaut pour la phase suivante) ; day : le temps de travail du jour, repris par ⏱ Temps de recherche (app-chrono-recherche.js : others()).
 *  Au premier passage : les durées réglées dans le carré (genealogie-carres-donnees → timer) et son temps du jour (timerDay) sont repris.
 *  API : LCNDA_EXT.pomodoro = {cfg(), setCfg({work, pause}), state(), left(), running(), started(), toggle(), reset(), todayMs()} ;
 *  l'événement « lcnda-pomodoro » (sur window) dit qu'il faut redessiner. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (ext.pomodoro) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const KEY = 'genealogie-pomodoro', OLD = 'genealogie-carres-donnees';
    const pad = n => String(n).padStart(2, '0');
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const clamp = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.max(a, Math.min(b, n)) : d; };
    const raw = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (_) { return null; } };
    function read() {
        let v = raw(KEY);
        if (!v) { // reprise, une fois, des réglages et du temps du jour du carré ⏱ (rien n'y est effacé)
            const old = raw(OLD) || {}, tm = old.timer || {}, td = old.timerDay || {};
            const d = new Date(); d.setHours(0, 0, 0, 0);
            v = {work: clamp(tm.work, 5, 120, 25), pause: clamp(tm.pause, 1, 60, 5), end: 0, left: 0, brk: false, rounds: 0,
                day: {d: today(), ms: td.d === d.toDateString() ? Math.max(0, Number(td.ms) || 0) : 0}};
        }
        v.work = clamp(v.work, 1, 600, 25); v.pause = clamp(v.pause, 1, 120, 5);
        v.end = Number(v.end) || 0; v.left = Math.max(0, Number(v.left) || 0); v.len = Math.max(0, Number(v.len) || 0); v.brk = !!v.brk; v.rounds = Math.max(0, Number(v.rounds) || 0);
        if (!v.day || v.day.d !== today()) v.day = {d: today(), ms: 0};
        return v;
    }
    const fire = () => { try { window.dispatchEvent(new CustomEvent('lcnda-pomodoro')); } catch (_) {} };
    const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} fire(); };
    const phaseMs = v => (v.brk ? v.pause : v.work) * 60000;
    const lenOf = v => v.len || phaseMs(v);
    const leftOf = v => (v.end ? Math.max(0, v.end - Date.now()) : v.left);
    /** le travail déjà fait dans la phase en cours (compté dans le temps du jour seulement à la fin, ou à ↺) */
    const workDone = v => (v.brk || (!v.end && !v.left) ? 0 : Math.max(0, lenOf(v) - leftOf(v)));
    const P = {
        cfg: () => { const v = read(); return {work: v.work, pause: v.pause}; },
        setCfg(c) { const v = read(); v.work = clamp(c?.work ?? v.work, 1, 600, 25); v.pause = clamp(c?.pause ?? v.pause, 1, 120, 5); write(v); return {work: v.work, pause: v.pause}; },
        state: () => read(),
        left: () => { const v = read(); return v.end || v.left ? leftOf(v) : phaseMs(v); }, // pas commencé : la durée réglée
        running: () => !!read().end,
        /** en marche ou en pause (pas remis à zéro) */
        started: () => { const v = read(); return !!(v.end || v.left); },
        toggle() { const v = read(); if (v.end) { v.left = leftOf(v); v.end = 0; } else { if (!v.left) v.len = phaseMs(v); v.end = Date.now() + (v.left || v.len); v.left = 0; } write(v); return !!v.end; },
        reset() { const v = read(); v.day.ms += workDone(v); Object.assign(v, {end: 0, left: 0, len: 0, brk: false}); write(v); },
        /** le temps de travail du jour (ms), séance en cours comprise */
        todayMs: () => { const v = read(); return v.day.ms + workDone(v); },
    };
    ext.pomodoro = P;
    // la fin d'une phase : travail → pause → travail…, où que l'on soit dans l'app (une seule fois, même avec deux fenêtres ouvertes)
    setInterval(() => {
        const v = read(); if (!v.end || Date.now() < v.end) return;
        if (!v.brk) { v.day.ms += lenOf(v); v.rounds++; }
        v.brk = !v.brk; v.len = phaseMs(v); v.end = Date.now() + v.len; write(v);
        if (!document.documentElement.classList.contains('lc-cr-dnd')) window.LCNDA_APP?.toast?.(v.brk ? T('⏱ Pause de {n} min !', {n: v.pause}) : T('⏱ On reprend : nouvelle séance de travail.'));
    }, 1000);
    window.addEventListener('storage', e => { if (e.key === KEY) fire(); }); // l'autre fenêtre a démarré, arrêté ou réglé
})();
