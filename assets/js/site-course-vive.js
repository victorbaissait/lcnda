/* Course animée à manipuler (LCNDA, 🎢 Mouvement) : lecture, pause, curseur, chiffres au survol. Un petit lecteur sans bibliothèque,
 * copié dans le site publié (🌐 Mon site web) et dans la page web d'un seul fichier (⤓ Exporter → 🖱 Page à manipuler).
 * Chaque <div class="lc-course-vive" data-course='{…}'> garde son image fixe tant que le script n'a pas tourné.
 * Les données (heritage-diagram-course-sorties.js : pack) : w, h ; dur, hold (secondes) ; t : les dessins types, avec un trou par nombre (U+E000),
 * par texte (U+E001), par identifiant (U+E002) et par image (U+E003) ; s : les textes ; f : [dessin type, année, nombres, textes] à intervalles réguliers.
 * Entre deux images du même type, les nombres glissent. Les textes sont toujours échappés ; une image n'est acceptée qu'en data:image. */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    var STR = '\uE001', ID = '\uE002', IMG = '\uE003', seq = 0, PIC = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
    function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
    /** le dessin à la seconde sec */
    function svgAt(c, sec, uid) {
        var n = c.f.length - 1, p = Math.max(0, Math.min(1, sec / c.dur)) * n, k = Math.min(n, Math.floor(p)), a = c.f[k], b = c.f[Math.min(n, k + 1)], q = p - k, same = a[0] === b[0] && a[2].length === b[2].length, i = 0, j = 0;
        return c.t[a[0]].replace(/[\uE000-\uE003]/g, function (ch) {
            if (ch === ID) return uid;
            if (ch === STR) return esc(c.s[a[3][j++]]);
            if (ch === IMG) { var im = c.s[a[3][j++]]; return PIC.test(im) ? im : ''; }
            var u = a[2][i], v = same ? b[2][i] : u; i++;
            if (u === v || (u * v === 0 && Math.abs(u - v) === 1)) return u; // 0 ou 1 : un drapeau d'arc, jamais entre les deux
            return Math.round((u + (v - u) * q) * 100) / 100;
        });
    }
    function yearAt(c, sec) { var n = c.f.length - 1, p = Math.max(0, Math.min(1, sec / c.dur)) * n, k = Math.min(n, Math.floor(p)), a = c.f[k][1], b = c.f[Math.min(n, k + 1)][1]; return Math.floor(a + (b - a) * (p - k) + 1e-6); }
    function ok(c) { return !!(c && c.f && c.f.length > 1 && c.t && c.s && c.dur > 0) && !c.t.some(function (x) { return /<\s*(script|foreignObject|iframe|object|embed|style|a)\b|\son\w+\s*=|javascript:|url\(\s*['"]?(?!#)/i.test(x); }); }
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
    function start(box) {
        if (box.getAttribute('data-lcc-on')) return; var c; try { c = JSON.parse(box.getAttribute('data-course') || '{}'); } catch (e) { return; } if (!ok(c)) return;
        box.setAttribute('data-lcc-on', '1'); box.removeAttribute('data-course');
        var L = c.l || {}, uid = 'lcc' + (++seq) + '-', sec = c.dur, raf = 0, last = 0, timer = 0, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), px = null;
        var view = el('div', 'lcc-view'), bar = el('div', 'lcc-bar'), play = el('button', 'lcc-play', '▶'), range = el('input', 'lcc-range'), out = el('output', 'lcc-year'), tip = el('div', 'lcc-tip');
        play.type = 'button'; range.type = 'range'; range.min = 0; range.max = c.dur; range.step = 'any'; range.setAttribute('aria-label', L.year || 'Année'); tip.hidden = true; tip.setAttribute('role', 'tooltip');
        bar.appendChild(play); bar.appendChild(range); bar.appendChild(out); box.textContent = ''; box.appendChild(view); box.appendChild(bar); box.appendChild(tip);
        function label() { var on = !!(raf || timer); play.textContent = on ? '⏸' : '▶'; play.setAttribute('aria-label', on ? (L.pause || 'Mettre en pause') : (L.play || SENS('Lire', 'play'))); play.title = play.getAttribute('aria-label'); }
        function show(s) { sec = Math.max(0, Math.min(c.dur, s)); view.innerHTML = svgAt(c, sec, uid); var y = yearAt(c, sec); range.value = sec; range.setAttribute('aria-valuetext', String(y)); out.textContent = y;
            marks().forEach(function (m) { if (!raf && !timer) m.setAttribute('tabindex', '0'); });
            if (px) { var e = document.elementFromPoint(px[0], px[1]); hover(e && view.contains(e) ? e : null); } }
        function marks() { var l = [], t = view.querySelectorAll('title'), i, p; for (i = 0; i < t.length; i++) { p = t[i].parentNode; if (p && p.nodeName.toLowerCase() !== 'svg') { p.__tip = t[i].textContent; p.setAttribute('role', 'img'); p.setAttribute('aria-label', p.__tip); l.push(p); } } for (i = t.length - 1; i >= 0; i--) t[i].parentNode.removeChild(t[i]); return l; }
        function tipOf(e) { while (e && e !== view) { if (e.__tip) return e; e = e.parentNode; } return null; }
        function place(x, y) { tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight, t = y - h - 12; tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 12)) + 'px'; tip.style.top = (t < 6 ? y + 18 : t) + 'px'; }
        function hover(e) { var m = tipOf(e); if (!m || !px) { tip.hidden = true; return; } tip.textContent = m.__tip; place(px[0], px[1]); }
        function stop() { cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; label(); show(sec); }
        function go(now) { var d = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; raf = requestAnimationFrame(go); show(sec + d); if (sec >= c.dur) stop(); }
        function step() { var y = yearAt(c, sec), s = sec, k = c.dur / (c.f.length - 1); while (s < c.dur && yearAt(c, s) === y) s += k; timer = setTimeout(step, 1200); show(s); if (sec >= c.dur) stop(); }
        function run() { if (raf || timer) return stop(); if (sec >= c.dur - .01) sec = 0; last = 0; if (calm) timer = setTimeout(step, 300); else raf = requestAnimationFrame(go); show(sec); label(); }
        play.addEventListener('click', run);
        range.addEventListener('input', function () { var s = Number(range.value); if (raf || timer) { sec = s; stop(); } else show(s); });
        view.addEventListener('pointermove', function (e) { px = [e.clientX, e.clientY]; hover(e.target); });
        view.addEventListener('pointerdown', function (e) { px = [e.clientX, e.clientY]; hover(e.target); });
        view.addEventListener('pointerleave', function () { px = null; tip.hidden = true; });
        view.addEventListener('focusin', function (e) { var m = tipOf(e.target); if (!m) return; var r = m.getBoundingClientRect(); tip.textContent = m.__tip; place(r.left + r.width / 2, r.top); });
        view.addEventListener('focusout', function () { tip.hidden = true; });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tip.hidden = true; });
        label(); show(c.dur);
    }
    function all() { var l = document.querySelectorAll('.lc-course-vive'), i; for (i = 0; i < l.length; i++) start(l[i]); }
    if (typeof module === 'object' && module.exports) { module.exports = {svgAt: svgAt, yearAt: yearAt, ok: ok}; return; }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
    // dans l'éditeur du site, un bloc peut arriver après le chargement
    if (window.MutationObserver) new MutationObserver(all).observe(document.documentElement, {childList: true, subtree: true});
})();
