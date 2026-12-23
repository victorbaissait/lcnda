/* LCNDA — le petit script du site EXPORTÉ (copié sous js/site-plus-lcnda.js par lib/website_avance_b.php ; jamais chargé par
 * l'app). Réglé par les data- de sa balise : Aa mode lecture (gros texte, sans décor), 🖥️ présentation (plein écran, les pages
 * l'une après l'autre), 📱 hors ligne (service worker, seulement en https:// ou sur localhost). Aucune donnée ne part. */
(function () {
    'use strict';
    var me = document.currentScript; if (!me) return;
    var d = me.dataset;
    function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch (e) { /* navigation privée */ } }
    function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; }
    function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

    /* 📱 hors ligne */
    if (d.sw && 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))) {
        navigator.serviceWorker.register(d.sw).catch(function () { /* le site marche aussi sans */ });
    }

    ready(function () {
        var bar = null;
        function theBar() { if (!bar) { bar = el('div', 'lc-avb-bar'); bar.setAttribute('role', 'toolbar'); document.body.appendChild(bar); } return bar; }

        /* Aa mode lecture */
        if (d.read) {
            var root = document.documentElement, b = el('button', 'lc-avb-btn', d.read);
            b.type = 'button'; b.title = d.readTitle || ''; b.setAttribute('aria-label', d.readTitle || d.read);
            var on = function (v) { root.classList.toggle('lc-lecture', v); b.setAttribute('aria-pressed', v ? 'true' : 'false'); set('lc-lecture', v ? '1' : null); };
            on(get('lc-lecture') === '1');
            b.addEventListener('click', function () { on(!root.classList.contains('lc-lecture')); });
            theBar().appendChild(b);
        }

        /* 🖥️ présentation */
        if (d.present) {
            var pages = d.present.split('|').filter(Boolean), delay = Math.max(4, Math.min(120, Number(d.delay) || 12)) * 1000;
            var here = (location.pathname.split('/').pop() || 'index.html'), at = Math.max(0, pages.indexOf(here));
            var show = null, stage = null, timer = 0, paused = false, viaFetch = true;
            var tick = function () { clearTimeout(timer); if (!paused) timer = setTimeout(function () { go(at + 1); }, delay); };
            var load = function (i) {
                at = (i + pages.length) % pages.length;
                if (!viaFetch) { location.href = pages[at] + '#lc-presentation'; return; }
                fetch(pages[at]).then(function (r) { if (!r.ok) throw new Error(); return r.text(); }).then(function (t) {
                    var doc = new DOMParser().parseFromString(t, 'text/html');
                    doc.querySelectorAll('script, .lc-avb-bar, noscript').forEach(function (x) { x.remove(); });
                    stage.replaceChildren.apply(stage, Array.prototype.map.call(doc.body.childNodes, function (n) { return document.importNode(n, true); }));
                    stage.scrollTop = 0; tick();
                }).catch(function () { viaFetch = false; location.href = pages[at] + '#lc-presentation'; });
            };
            var go = function (i) { load(i); };
            var close = function () { clearTimeout(timer); if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); if (show) show.remove(); show = null; if (location.hash === '#lc-presentation') history.replaceState(null, '', location.pathname); };
            var btn = function (label, fn, cls) { var x = el('button', 'lc-avb-btn' + (cls ? ' ' + cls : ''), label); x.type = 'button'; x.addEventListener('click', fn); return x; };
            var start = function (fromHash) {
                if (show) return;
                show = el('div', 'lc-avb-show'); show.setAttribute('role', 'dialog'); show.setAttribute('aria-label', d.labelPresent || '');
                stage = el('div', 'lc-avb-stage');
                var ctl = el('div', 'lc-avb-ctl');
                var pz = btn('⏸ ' + (d.labelPause || ''), function () { paused = !paused; pz.setAttribute('aria-pressed', paused ? 'true' : 'false'); tick(); });
                ctl.append(btn('‹ ' + (d.labelPrev || ''), function () { go(at - 1); }), pz, btn((d.labelNext || '') + ' ›', function () { go(at + 1); }), btn('✕ ' + (d.labelClose || ''), close));
                show.append(stage, ctl); document.body.appendChild(show);
                if (!fromHash && show.requestFullscreen) show.requestFullscreen().catch(function () {});
                if (fromHash) { viaFetch = false; stage.replaceChildren.apply(stage, Array.prototype.filter.call(document.body.childNodes, function (n) { return n !== show && n !== bar; }).map(function (n) { return n.cloneNode(true); })); tick(); }
                else load(at);
            };
            document.addEventListener('keydown', function (e) {
                if (!show) return;
                if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(at + 1); }
                else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); }
                else if (e.key === 'Escape') close();
            });
            theBar().appendChild(btn(d.labelPresent || '▶', function () { start(false); }));
            if (location.hash === '#lc-presentation') start(true);
        }
    });
})();
