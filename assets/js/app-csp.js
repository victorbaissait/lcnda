/* 🛡 Protection contre le code venu d'ailleurs (lib/csp.php) : la fenêtre principale n'exécute que les fichiers de l'app et les
 * <script> qui portent le jeton de la page (nonce) ; aucun « onclick=… », « onerror=… » écrit dans du HTML.
 *
 *  window.LCNDA_CSP = {
 *    nonce,            le jeton de cette page ('' si la page n'en a pas) ;
 *    withNonce(html),  une page faite par l'app (cadre srcdoc, fenêtre about:blank : elles héritent de la règle) avec le jeton sur ses
 *                      <script> — seulement pour du HTML écrit par l'app, jamais pour du HTML venu d'un fichier ou d'internet ;
 *    violations        ce que la règle a refusé depuis l'ouverture (les 50 premiers : {directive, blocked, source, line}) }.
 *
 *  Les petits gestes qui s'écrivaient dans le HTML passent par des attributs data-, lus ici une fois pour toute la page :
 *    <form data-lc-nosubmit>            l'envoi du formulaire ne recharge pas la page (avant : « onsubmit="return false" ») ;
 *    <img data-lc-imgfail="…">          image qui ne se charge pas, une ou plusieurs actions séparées par des espaces :
 *        remove · parent-remove · hide (visibility) · class:NOM · fig-remove · fig-hide · fig-class:NOM · fig-text (texte de
 *        data-lc-imgfail-text) · a-remove · dash (« — » à la place) · span:CLASSE (un <span class> avec data-lc-imgfail-text) ;
 *    <button data-lc-click="…">         reload · ext:NOM (window.LCNDA_EXT.NOM()) · copy-prev (copie le texte de l'élément
 *        d'avant, puis affiche data-done).
 *  Chargé en tout premier (index.php, sans defer). */
(function () {
    'use strict';
    if (window.LCNDA_CSP) return;
    var me = document.currentScript;
    var nonce = (me && me.nonce) || '';
    var violations = [];
    function withNonce(html) {
        html = String(html == null ? '' : html);
        if (!nonce) return html;
        return html.replace(/<script\b(?![^>]*\snonce=)/gi, '<script nonce="' + nonce + '"');
    }
    window.LCNDA_CSP = {nonce: nonce, withNonce: withNonce, violations: violations};

    document.addEventListener('securitypolicyviolation', function (e) {
        var v = {directive: e.effectiveDirective || e.violatedDirective || '', blocked: String(e.blockedURI || '').slice(0, 200), source: String(e.sourceFile || '').slice(0, 200), line: e.lineNumber || 0, sample: String(e.sample || '').slice(0, 80)};
        if (violations.length < 50) violations.push(v);
        try { if (window.LCNDA_JOURNAL && window.LCNDA_JOURNAL.add) window.LCNDA_JOURNAL.add('csp', 'CSP ' + v.directive + ' ' + v.blocked, v.source + (v.line ? ':' + v.line : '')); } catch (_) {}
    });

    /* ── formulaires qui ne s'envoient pas ── */
    document.addEventListener('submit', function (e) {
        var f = e.target;
        if (f && f.hasAttribute && f.hasAttribute('data-lc-nosubmit')) e.preventDefault();
    }, true);

    /* ── image qui ne se charge pas (l'événement « error » ne remonte pas : écouté à la descente) ── */
    var failText = function (img) { return img.getAttribute('data-lc-imgfail-text') || ''; };
    var ACTIONS = {
        'remove': function (img) { img.remove(); },
        'parent-remove': function (img) { if (img.parentNode && img.parentNode.nodeType === 1) img.parentNode.remove(); },
        'hide': function (img) { img.style.visibility = 'hidden'; },
        'class': function (img, a) { if (a) img.classList.add(a); },
        'fig-remove': function (img) { var f = img.closest('figure'); if (f) f.remove(); },
        'fig-hide': function (img) { var f = img.closest('figure'); if (f) f.hidden = true; },
        'fig-class': function (img, a) { var f = img.closest('figure'); if (f && a) f.classList.add(a); },
        'fig-text': function (img) { var f = img.closest('figure'); if (f) f.textContent = failText(img); },
        'a-remove': function (img) { var l = img.closest('a'); if (l) l.remove(); },
        'dash': function (img) { img.replaceWith(document.createTextNode('—')); },
        'span': function (img, a) { var s = document.createElement('span'); if (a) s.className = a; s.textContent = failText(img) || '—'; img.replaceWith(s); }
    };
    document.addEventListener('error', function (e) {
        var img = e.target;
        if (!img || img.nodeType !== 1 || !img.hasAttribute('data-lc-imgfail')) return;
        var list = String(img.getAttribute('data-lc-imgfail') || '').split(/\s+/);
        img.removeAttribute('data-lc-imgfail'); // une seule fois
        list.forEach(function (x) {
            if (!x) return;
            var i = x.indexOf(':'), name = i < 0 ? x : x.slice(0, i), arg = i < 0 ? '' : x.slice(i + 1);
            try { if (ACTIONS[name]) ACTIONS[name](img, arg); } catch (_) {}
        });
    }, true);

    /* ── petits boutons ── */
    document.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('[data-lc-click]') : null;
        if (!b) return;
        var a = b.getAttribute('data-lc-click') || '';
        if (a === 'reload') { location.reload(); return; }
        if (a.indexOf('ext:') === 0) { var ext = window.LCNDA_EXT, fn = ext && ext[a.slice(4)]; if (typeof fn === 'function') fn.call(ext); return; }
        if (a === 'copy-prev') {
            var t = b.previousElementSibling ? b.previousElementSibling.textContent : '';
            var done = function () { if (b.dataset.done) b.textContent = b.dataset.done; };
            var fallback = function () { var ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (_) {} ta.remove(); done(); };
            try { navigator.clipboard.writeText(t).then(done, fallback); } catch (_) { fallback(); }
        }
    });
})();
