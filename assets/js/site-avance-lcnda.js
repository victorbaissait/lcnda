/* LCNDA — ✨ le petit script du site publié (« Mon site web », version avancée ; copié dans le site : js/avance-lcnda.js).
 * Le nôtre, sans bibliothèque, sans réseau : marche ouvert d'un double-clic (file://), hors ligne, au doigt et au clavier.
 * Onglets, compte à rebours, avant/après, chiffres animés (sauf « réduire les animations »), bandeau d'alerte, haut de page,
 * bouton clair/sombre, visionneuse plein écran, arbre interactif (glisser, zoomer, déplier), frise interactive, actes
 * (image et transcription surlignées ensemble), PDF en pages. Les textes viennent de <html data-lc-av='{…}'> (langue du site).
 * Le contenu n'est jamais réécrit en HTML : seulement textContent et createElement. Licence : AGPL-3.0-or-later (comme LCNDA). */
(function () {
    'use strict';
    var D = document, H = D.documentElement;
    H.classList.add('lc-js');
    var T = {}; try { T = JSON.parse(H.getAttribute('data-lc-av') || '{}') || {}; } catch (e) { T = {}; }
    var t = function (k, d) { return T[k] || d || k; };
    var calm = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
    var all = function (sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); };
    var el = function (tag, cls, txt) { var x = D.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; };
    var once = function (x, k) { if (x.getAttribute('data-lc-ok-' + k)) return false; x.setAttribute('data-lc-ok-' + k, '1'); return true; };
    var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; };

    /* 🌗 clair / sombre */
    function mode() {
        var b = D.querySelector('.lc-av-mode'); if (!b || !once(b, 'mode')) return;
        var dark = function () { var m = H.getAttribute('data-lc-mode'); return m ? m === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); };
        var paint = function () { var d = dark(); b.setAttribute('aria-pressed', d ? 'true' : 'false'); b.firstChild.nodeValue = d ? '☀️' : '🌙'; var l = d ? b.getAttribute('data-clair') : b.getAttribute('data-sombre'); b.setAttribute('aria-label', l); b.title = l; };
        var saved = store('lcnda-site-mode'); if (saved === 'dark' || saved === 'light') H.setAttribute('data-lc-mode', saved);
        b.addEventListener('click', function () { var m = dark() ? 'light' : 'dark'; H.setAttribute('data-lc-mode', m); store('lcnda-site-mode', m); paint(); });
        paint();
    }
    /* 🗂 onglets */
    function tabs(root) {
        all('.lc-onglets', root).forEach(function (box) {
            if (!once(box, 'tabs')) return;
            var panes = all(':scope > .lc-onglet', box); if (!panes.length) return;
            var bar = el('div', 'lc-onglets-barre'); bar.setAttribute('role', 'tablist');
            var btns = panes.map(function (p, i) {
                var h = p.querySelector('.lc-onglet-titre'), b = el('button', '', h ? h.textContent : String(i + 1)), id = 'lc-ong-' + Math.random().toString(36).slice(2, 8);
                b.type = 'button'; b.setAttribute('role', 'tab'); b.id = id + 't'; p.id = p.id || id; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); b.setAttribute('aria-controls', p.id);
                b.addEventListener('click', function () { show(i, true); }); bar.appendChild(b); return b;
            });
            function show(i, focus) { btns.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; panes[k].hidden = k !== i; }); if (focus) btns[i].focus(); }
            bar.addEventListener('keydown', function (e) { var i = btns.indexOf(D.activeElement); if (i < 0) return; var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : -2; if (n === -2) return; e.preventDefault(); show((n + btns.length) % btns.length, true); });
            box.insertBefore(bar, box.firstChild); show(0, false);
        });
    }
    /* ⏳ compte à rebours */
    function countdown(root) {
        all('.lc-rebours[data-date]', root).forEach(function (box) {
            if (!once(box, 'reb')) return;
            var end = new Date(box.getAttribute('data-date')).getTime(); if (!isFinite(end)) return;
            var parts = [['days', 86400], ['hours', 3600], ['min', 60], ['sec', 1]].map(function (u) { var s = el('span'), b = el('b', '', '0'), sm = el('small', '', t(u[0])); s.appendChild(b); s.appendChild(sm); return [s, b, u[1]]; });
            var keep = box.querySelector('.lc-rebours-date');
            while (box.firstChild) box.removeChild(box.firstChild);
            parts.forEach(function (p) { box.appendChild(p[0]); }); if (keep) box.appendChild(keep);
            var tick = function () {
                var left = Math.max(0, Math.floor((end - Date.now()) / 1000));
                if (!left) { while (box.firstChild) box.removeChild(box.firstChild); box.appendChild(el('b', '', box.getAttribute('data-fini') || t('done'))); clearInterval(iv); return; }
                parts.forEach(function (p) { var v = Math.floor(left / p[2]); left -= v * p[2]; p[1].textContent = String(v); });
            };
            var iv = setInterval(tick, 1000); tick();
        });
    }
    /* ↔ avant / après */
    function beforeAfter(root) {
        all('.lc-avap', root).forEach(function (box) {
            if (!once(box, 'avap')) return;
            var r = box.querySelector('input[type=range]'); if (!r) return;
            var set = function () { box.style.setProperty('--pos', (Number(r.value) || 50) + '%'); };
            r.addEventListener('input', set); set();
        });
    }
    /* 🔢 chiffres animés (jamais si l'appareil demande moins d'animations) */
    function counters(root) {
        var list = all('[data-lc-compte]', root).filter(function (x) { return once(x, 'cpt'); });
        if (!list.length || calm() || !('IntersectionObserver' in window)) return;
        var run = function (x) { var n = Number(x.getAttribute('data-lc-compte')) || 0, t0 = 0; var step = function (ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1200); x.textContent = String(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
        var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); run(e.target); } }); }, {threshold: 0.4});
        list.forEach(function (x) { x.textContent = '0'; io.observe(x); });
    }
    /* 📣 bandeau d'alerte, ⬆ haut de page */
    function alerts(root) {
        all('.lc-alerte', root).forEach(function (a) {
            if (!once(a, 'al')) return;
            var k = 'lcnda-alerte-' + (a.getAttribute('data-id') || a.textContent.slice(0, 40));
            try { if (sessionStorage.getItem(k)) { a.hidden = true; return; } } catch (e) { /* rien */ }
            var x = a.querySelector('.lc-alerte-x'); if (!x) return;
            x.setAttribute('aria-label', t('close')); x.addEventListener('click', function () { a.hidden = true; try { sessionStorage.setItem(k, '1'); } catch (e) { /* rien */ } });
        });
        all('.lc-haut', root).forEach(function (a) {
            if (!once(a, 'haut')) return;
            var f = function () { a.classList.toggle('is-vu', (window.scrollY || 0) > 500); };
            addEventListener('scroll', f, {passive: true}); f();
            a.addEventListener('click', function (e) { e.preventDefault(); scrollTo({top: 0, behavior: calm() ? 'auto' : 'smooth'}); var h = D.querySelector('h1, header a, a'); if (h && h.focus) h.focus({preventScroll: true}); });
        });
    }
    /* 🖐 glisser + zoomer (souris, doigt, deux doigts) : arbre */
    function panZoom(view, plan, onZoom) {
        var s = 1, x = 0, y = 0, pts = {}, last = null, dist = 0;
        var apply = function () { plan.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; if (onZoom) onZoom(s); };
        var zoom = function (k, cx, cy) { var r = view.getBoundingClientRect(); cx = cx == null ? r.width / 2 : cx; cy = cy == null ? r.height / 2 : cy; var n = Math.max(0.3, Math.min(3, s * k)); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; apply(); };
        view.addEventListener('pointerdown', function (e) { if (e.target.closest('a, button')) return; pts[e.pointerId] = [e.clientX, e.clientY]; try { view.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } view.classList.add('is-prise'); });
        view.addEventListener('pointermove', function (e) {
            if (!pts[e.pointerId]) return; var p = pts[e.pointerId], ids = Object.keys(pts);
            if (ids.length === 2) { pts[e.pointerId] = [e.clientX, e.clientY]; var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dist) { var r = view.getBoundingClientRect(); zoom(d / dist, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); } dist = d; return; }
            x += e.clientX - p[0]; y += e.clientY - p[1]; pts[e.pointerId] = [e.clientX, e.clientY]; apply();
        });
        var up = function (e) { delete pts[e.pointerId]; dist = 0; if (!Object.keys(pts).length) view.classList.remove('is-prise'); };
        view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
        view.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); var r = view.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, {passive: false});
        view.addEventListener('keydown', function (e) {
            var m = {ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40]}[e.key];
            if (m && e.target === view) { e.preventDefault(); x += m[0]; y += m[1]; apply(); } else if ((e.key === '+' || e.key === '=') && e.target === view) zoom(1.2); else if (e.key === '-' && e.target === view) zoom(1 / 1.2);
        });
        return {zoom: zoom, reset: function () { s = 1; x = 0; y = 0; apply(); }};
    }
    var buttons = function (box, pz) {
        var bar = el('div', 'lc-av-boutons');
        [['＋', 'zin', function () { pz.zoom(1.25); }], ['−', 'zout', function () { pz.zoom(0.8); }], ['⟲', 'reset', function () { pz.reset(); }]].forEach(function (b) { var x = el('button', '', b[0]); x.type = 'button'; x.setAttribute('aria-label', t(b[1])); x.title = t(b[1]); x.addEventListener('click', b[2]); bar.appendChild(x); });
        box.appendChild(bar);
    };
    /* 🌳 arbre interactif */
    function trees(root) {
        all('.lc-av-arbre', root).forEach(function (a) {
            if (!once(a, 'arbre')) return;
            var view = a.querySelector('.lc-av-arbre-vue'), plan = a.querySelector('.lc-av-arbre-plan'); if (!view || !plan) return;
            buttons(view, panZoom(view, plan));
            a.addEventListener('click', function (e) { var b = e.target.closest('.lc-av-dep'); if (!b) return; var li = b.closest('li'), shut = li.classList.toggle('is-ferme'); b.setAttribute('aria-expanded', shut ? 'false' : 'true'); b.textContent = shut ? '+' : '−'; });
        });
    }
    /* 📅 frise interactive : glisser pour défiler, ＋ − pour zoomer (l'année du milieu reste au milieu) */
    function friezes(root) {
        all('.lc-av-frise', root).forEach(function (f) {
            if (!once(f, 'frise')) return;
            var piste = f.querySelector('.lc-av-frise-piste'); if (!piste) return;
            var px = 6, set = function (n) { var mid = (piste.scrollLeft + piste.clientWidth / 2) / px; px = Math.max(1.5, Math.min(40, n)); f.style.setProperty('--lc-px', px + 'px'); piste.scrollLeft = mid * px - piste.clientWidth / 2; };
            var bar = el('div', 'lc-av-boutons'); bar.style.position = 'static'; bar.style.margin = '6px';
            [['＋', 'zin', 1.4], ['−', 'zout', 1 / 1.4]].forEach(function (b) { var x = el('button', '', b[0]); x.type = 'button'; x.setAttribute('aria-label', t(b[1])); x.title = t(b[1]); x.addEventListener('click', function () { set(px * b[2]); }); bar.appendChild(x); });
            f.insertBefore(bar, piste);
            var drag = null;
            piste.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') return; drag = [e.clientX, piste.scrollLeft]; });
            addEventListener('pointermove', function (e) { if (drag) piste.scrollLeft = drag[1] - (e.clientX - drag[0]); });
            addEventListener('pointerup', function () { drag = null; });
            piste.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); set(px * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); }, {passive: false});
            piste.addEventListener('keydown', function (e) { if (e.key === '+' || e.key === '=') set(px * 1.3); else if (e.key === '-') set(px / 1.3); });
        });
    }
    /* 📜 acte : la ligne et sa bande de l'image, surlignées ensemble */
    function actes(root) {
        all('.lc-acte', root).forEach(function (a) {
            if (!once(a, 'acte')) return;
            var fig = a.querySelector('.lc-acte-image'), lines = all('[data-lc-zone]', a); if (!fig || !lines.length) return;
            var hl = el('div', 'lc-acte-surligne'); fig.appendChild(hl);
            var zone = function (p) { var z = String(p.getAttribute('data-lc-zone') || '').split(',').map(Number); return z.length === 2 && isFinite(z[0]) && isFinite(z[1]) ? z : null; };
            var on = function (p) { lines.forEach(function (x) { x.classList.toggle('is-vu', x === p); }); var z = p && zone(p); if (!z) { hl.style.display = 'none'; return; } hl.style.display = 'block'; hl.style.top = z[0] + '%'; hl.style.height = z[1] + '%'; };
            lines.forEach(function (p) { p.tabIndex = 0; p.addEventListener('mouseenter', function () { on(p); }); p.addEventListener('focus', function () { on(p); }); p.addEventListener('mouseleave', function () { on(null); }); p.addEventListener('blur', function () { on(null); }); });
            fig.addEventListener('mousemove', function (e) { var r = fig.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * 100, hit = null; lines.forEach(function (p) { var z = zone(p); if (z && y >= z[0] && y < z[0] + z[1]) hit = p; }); on(hit); });
            fig.addEventListener('mouseleave', function () { on(null); });
        });
    }
    /* 📄 PDF en pages : une page à la fois, ‹ › et zoom */
    function pdfs(root) {
        all('.lc-av-pdf', root).forEach(function (f) {
            if (!once(f, 'pdf')) return;
            var box = f.querySelector('.lc-av-pdf-pages'), imgs = box ? all('img', box) : []; if (imgs.length < 1) return;
            var i = 0, bar = el('div', 'lc-av-pdf-barre'), n = el('span');
            var go = function (k) { i = (k + imgs.length) % imgs.length; imgs.forEach(function (x, j) { x.classList.toggle('is-vue', j === i); }); n.textContent = t('page') + ' ' + (i + 1) + ' / ' + imgs.length; };
            [['‹', 'prev', function () { go(i - 1); }], ['›', 'next', function () { go(i + 1); }], ['🔍', 'zin', function () { box.classList.toggle('is-zoom'); }]].forEach(function (b) { var x = el('button', '', b[0]); x.type = 'button'; x.setAttribute('aria-label', t(b[1])); x.title = t(b[1]); x.addEventListener('click', b[2]); bar.appendChild(x); });
            bar.appendChild(n); f.insertBefore(bar, box); go(0);
            f.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); }); f.tabIndex = 0;
        });
    }
    /* 🔍 visionneuse plein écran : clavier (← → Échap, Début, Fin), doigt (glisser), double-clic pour zoomer */
    var LB_SEL = '.galerie img, .lc-galerie img, figure.image img, .lc-diapo img, .lc-av-carte img, .lc-acte-image img, .lc-av-mur img, .lc-av-pdf-pages img, img[data-lc-lb]';
    function lightbox() {
        if (!H.hasAttribute('data-lc-lb') || H.getAttribute('data-lc-ok-lb')) return; H.setAttribute('data-lc-ok-lb', '1');
        var box = null, list = [], i = 0, back = null, img, leg, num, sx = null;
        var group = function (x) { var g = x.closest('.galerie, .lc-galerie, .lc-diaporama, .lc-cartes, .lc-av-mur, .lc-av-pdf-pages, .lc-grille, main, body'); return all(LB_SEL, g).filter(function (y) { return y.offsetParent !== null || y.closest('.lc-av-pdf-pages'); }); };
        var caption = function (x) {
            var f = x.closest('figure'), c = f && f.querySelector('figcaption'), main = (c && c.textContent.trim()) || x.getAttribute('alt') || '';
            var more = [x.getAttribute('data-lc-date'), x.getAttribute('data-lc-lieu'), x.getAttribute('data-lc-qui')].filter(Boolean).join(' · ');
            while (leg.firstChild) leg.removeChild(leg.firstChild); leg.appendChild(D.createTextNode(main)); if (more) leg.appendChild(el('small', '', more));
        };
        var show = function (k) { i = (k + list.length) % list.length; var x = list[i]; box.classList.remove('is-zoom'); img.src = x.getAttribute('data-lc-grand') || x.currentSrc || x.src; img.alt = x.getAttribute('alt') || ''; caption(x); num.textContent = list.length > 1 ? (i + 1) + ' / ' + list.length : ''; };
        var close = function () { if (!box) return; box.remove(); box = null; D.body.style.overflow = ''; if (back && back.focus) back.focus(); };
        var build = function () {
            box = el('div', 'lc-lb'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.tabIndex = -1;
            var w = el('div', 'lc-lb-img'); img = el('img'); w.appendChild(img); leg = el('div', 'lc-lb-leg'); num = el('span', 'lc-lb-n');
            var b = function (cls, txt, k, fn) { var x = el('button', cls, txt); x.type = 'button'; x.setAttribute('aria-label', t(k)); x.title = t(k); x.addEventListener('click', fn); return x; };
            box.appendChild(w); box.appendChild(leg); box.appendChild(num);
            box.appendChild(b('lc-lb-p', '‹', 'prev', function () { show(i - 1); })); box.appendChild(b('lc-lb-s', '›', 'next', function () { show(i + 1); })); box.appendChild(b('lc-lb-x', '✕', 'close', close));
            img.addEventListener('dblclick', function () { box.classList.toggle('is-zoom'); });
            box.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'Home') show(0); else if (e.key === 'End') show(list.length - 1);
                else if (e.key === 'Tab') { var f = all('button', box), a = f.indexOf(D.activeElement); e.preventDefault(); f[(a + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
            });
            box.addEventListener('pointerdown', function (e) { if (!e.target.closest('button')) sx = [e.clientX, e.clientY]; });
            box.addEventListener('pointerup', function (e) { if (!sx) return; var dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && !box.classList.contains('is-zoom')) show(i + (dx < 0 ? 1 : -1)); else if (dy > 90) close(); });
            D.body.appendChild(box); D.body.style.overflow = 'hidden';
            if (list.length < 2) { box.querySelector('.lc-lb-p').hidden = true; box.querySelector('.lc-lb-s').hidden = true; }
        };
        var open = function (x) { back = x; list = group(x); if (!list.length) list = [x]; build(); show(Math.max(0, list.indexOf(x))); box.querySelector('.lc-lb-x').focus(); };
        D.addEventListener('click', function (e) { var x = e.target.closest && e.target.closest(LB_SEL); if (!x || x.closest('a') || box || x.closest('.lc-avap')) return; e.preventDefault(); open(x); });
        D.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(LB_SEL)) { e.preventDefault(); open(e.target); } });
        all(LB_SEL).forEach(function (x) { if (!x.closest('a') && !x.closest('.lc-avap')) { x.tabIndex = 0; x.setAttribute('role', 'button'); } });
    }
    function init(root) { tabs(root); countdown(root); beforeAfter(root); counters(root); alerts(root); trees(root); friezes(root); actes(root); pdfs(root); }
    function start() { mode(); init(D); lightbox(); }
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
    D.addEventListener('lc5-open', function () { init(D); all(LB_SEL).forEach(function (x) { if (!x.closest('a')) x.tabIndex = 0; }); }); // 🔒 une page ouverte avec le mot de passe
    window.LCNDA_SITE_AVANCE = {init: init};
})();
