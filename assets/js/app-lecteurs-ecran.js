/* LCNDA — ♿ Lecteurs d'écran et clavier (VoiceOver, NVDA, JAWS) : ce qui vaut pour toute l'app, en un seul endroit.
 *  - « Aller au contenu » (index.php, premier élément du clavier) : le focus va dans la zone principale (#workspace) ;
 *  - fenêtres (<dialog>) : un nom lu par le lecteur d'écran (son premier titre) quand elle n'en a pas, et le focus rendu au bouton
 *    qui l'a ouverte quand elle se ferme (sinon le focus tomberait en haut de la page) ;
 *  - messages en bas de l'écran : ⌘ / Ctrl + ⌥ / Alt + M va dans le dernier message (son bouton « ↶ Annuler »…), Échap en ressort ;
 *  - boutons faits d'un seul signe (✎, ⋯, 🗑, ×…) : leur bulle (title) devient leur nom lu, quand ils n'en ont pas d'autre ;
 *  - cartes (Leaflet) et dessins (canvas) sans texte : un nom lu (« Carte : 12 repères »…) ; arbres en liste (Graphiques, fiche) :
 *    « Arbre : 15 personnes sur 4 générations ». Les diagrammes ont déjà leur phrase (heritage-diagram-description.js).
 *  - fenêtres modales : Tab tourne dans la fenêtre ; touche menu ou Maj + F10 : le menu ⋯ de l’élément qui a le focus (app-ui.js).
 *  Rien ne change à l’écran. Styles : assets/css/lecteurs-ecran.css. Essai : tests/test-accessibilite-axe.js.
 *  API : window.LCNDA_EXT.lecteurs = {scan, labelOf}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

    /* ═════ « Aller au contenu » ═════ (pas de changement d'adresse : #workspace n'est pas un écran de l'app) */
    function goToContent(e) {
        const main = document.getElementById('workspace'); if (!main) return;
        e?.preventDefault();
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        const head = main.querySelector('h1, h2'); // le titre de l'écran, s'il y en a un : le lecteur d'écran le lit en premier
        main.focus({preventScroll: true});
        (head || main).scrollIntoView?.({block: 'start'});
    }
    document.addEventListener('click', e => { if (e.target.closest?.('[data-skip-link]')) goToContent(e); });

    /* ═════ Fenêtres ═════ */
    let uid = 0;
    const visible = el => !!(el && el.isConnected && el.getClientRects().length && !el.closest('[hidden], [inert]'));
    function nameDialog(d) {
        if (!d || d.hasAttribute('aria-label') || d.hasAttribute('aria-labelledby')) return;
        // (un titre écrit par la personne, dans une zone qu’on modifie, n’est pas celui de la fenêtre : la marque resterait dans son texte)
        const h = [...d.querySelectorAll('h1, h2, h3, .modal-head strong, legend')].find(x => !x.closest('[contenteditable]')); const txt = clean(h?.textContent);
        if (!h || !txt) return;
        if (!h.id) h.id = `lc-dlg-t${++uid}`;
        d.setAttribute('aria-labelledby', h.id);
    }
    const openers = new WeakMap();
    const remember = d => { const a = document.activeElement; if (a && a !== document.body && !d.contains(a)) openers.set(d, a); };
    for (const fn of ['showModal', 'show']) {
        const orig = HTMLDialogElement.prototype[fn];
        if (typeof orig !== 'function' || orig._lcA11y) continue;
        const wrapped = function (...a) { remember(this); const r = orig.apply(this, a); try { nameDialog(this); } catch (_) {} return r; };
        wrapped._lcA11y = true;
        HTMLDialogElement.prototype[fn] = wrapped;
    }
    // close ne remonte pas : on l'écoute à la capture, sur tout le document
    document.addEventListener('close', e => {
        const d = e.target; if (!(d instanceof HTMLDialogElement)) return;
        const back = openers.get(d); openers.delete(d);
        setTimeout(() => {
            const a = document.activeElement;
            if (a && a !== document.body && a !== document.documentElement && a.isConnected && !d.contains(a)) return; // le focus est déjà ailleurs (choisi par l'app)
            const other = [...document.querySelectorAll('dialog[open]')].at(-1);
            if (back && visible(back) && (!other || other.contains(back))) back.focus({preventScroll: true});
            else if (other) other.querySelector('[autofocus], button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus({preventScroll: true});
        }, 0);
    }, true);

    /* Tab reste dans la fenêtre modale du dessus : du dernier élément on revient au premier (et l'inverse avec Maj + Tab),
       au lieu de partir dans la barre d'adresse du navigateur et de laisser le lecteur d'écran sans repère */
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
    const topModal = () => [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')).at(-1) || null;
    document.addEventListener('keydown', e => {
        if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
        const d = topModal(); if (!d) return;
        const list = [...d.querySelectorAll(FOCUSABLE)].filter(el => visible(el) && el.tabIndex >= 0 && !el.closest('dialog:not([open]), details:not([open]) > :not(summary)') && el.closest('dialog') === d);
        if (!list.length) return;
        const first = list[0], last = list.at(-1), a = document.activeElement;
        const inside = d.contains(a) && a !== d;
        if (e.shiftKey && (!inside || a === first)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (!inside || a === last)) { e.preventDefault(); first.focus(); }
    });

    /* ═════ Fenêtres qui ne sont pas des <dialog> (un <div role="dialog"> : recherche rapide, ❓ Aide, visite guidée, pause d'un jeu,
       filtre de la carte, « Mieux voir » et « Plus de caractères » de la transcription, raccourcis du code, « ＋ Ajouter un critère »…) :
       le focus y entre à l'ouverture (si elle vient d'un geste), Tab tourne dedans, Échap la ferme (son bouton « Fermer »), et le focus
       revient à ce qui l'a ouverte. Les fenêtres qui font déjà tout cela elles-mêmes gardent leur façon (on n'agit que si besoin). */
    const NN = '.quick-search, .ah-panel, .h-crit-sheet, .vg-bubble, .jp-pause, #map-filter-panel, .h-tx-better, .h-tx-cpanel, .swc-keys, .bv4-kanban, :is([role="dialog"], [role="alertdialog"])[aria-modal="true"]:not(dialog)';
    const nn = new Map(); // fenêtre ouverte → {opener, sig}
    let lastOut = null, lastGesture = 0;
    const sigOf = el => { if (!el || el === document.body) return ''; if (el.id) return `#${CSS.escape(el.id)}`; const a = [...el.attributes].find(x => x.name.startsWith('data-') && !/^data-(ia|grip|lc)-/.test(x.name)); return a ? `${el.tagName.toLowerCase()}[${a.name}${a.value ? `="${CSS.escape(a.value)}"` : ''}]` : ''; };
    document.addEventListener('focusin', e => { if (!e.target.closest?.(NN)) lastOut = e.target; }, true);
    document.addEventListener('pointerdown', e => { lastGesture = performance.now(); const f = e.target.closest?.(FOCUSABLE); if (f && !f.closest(NN)) lastOut = f; }, true);
    document.addEventListener('keydown', e => { if (!e.repeat) lastGesture = performance.now(); }, true);
    const firstIn = d => [...d.querySelectorAll(FOCUSABLE)].filter(el => visible(el) && el.tabIndex >= 0 && !el.closest('details:not([open]) > :not(summary)'));
    function nnOpened(d) {
        const opener = lastOut && lastOut.isConnected && !d.contains(lastOut) ? lastOut : null;
        nn.set(d, {opener, sig: sigOf(opener)});
        if (performance.now() - lastGesture > 1500) return; // ouverte toute seule (proposition de visite…) : on ne prend pas le focus
        // ouverte par son bouton (☰ Filtrer, ⌨…), ou une fenêtre modale : oui ; redessinée avec l'écran (déjà ouverte avant) : non
        if (!d.matches('[aria-modal="true"]') && !(opener && opener.matches('[aria-haspopup], [aria-expanded], [data-lc-opens]'))) return;
        setTimeout(() => {
            if (!d.isConnected || d.contains(document.activeElement) || document.querySelector('dialog[open]:modal')) return;
            const f = firstIn(d)[0];
            if (f) f.focus({preventScroll: true}); else { if (!d.hasAttribute('tabindex')) d.setAttribute('tabindex', '-1'); d.focus({preventScroll: true}); }
        }, 40);
    }
    function nnClosed(d, st) {
        nn.delete(d);
        setTimeout(() => {
            const a = document.activeElement;
            if (a && a !== document.body && a !== document.documentElement && a.isConnected && visible(a) && !d.contains(a)) return; // le focus est déjà ailleurs
            if (document.querySelector('dialog[open]') && !document.querySelector('dialog[open]')?.contains(st.opener)) return;
            let back = st.opener && st.opener.isConnected && visible(st.opener) ? st.opener : null;
            if (!back && st.sig) { try { back = [...document.querySelectorAll(st.sig)].find(visible) || null; } catch (_) {} } // le bouton a été redessiné
            back?.focus({preventScroll: true});
        }, 0);
    }
    const nnOpen = d => d.isConnected && visible(d) && getComputedStyle(d).visibility !== 'hidden';
    let nnT = 0;
    const nnSync = () => {
        nnT = 0;
        for (const [d, st] of [...nn]) if (!nnOpen(d)) nnClosed(d, st);
        document.querySelectorAll(NN).forEach(d => { if (!nn.has(d) && nnOpen(d)) nnOpened(d); });
    };
    const nnSoon = () => { if (!nnT) nnT = setTimeout(nnSync, 0); };
    const nnWatch = () => new MutationObserver(muts => {
        for (const m of muts) {
            if (m.type === 'attributes') { if (m.target.matches?.(NN) || nn.size) { nnSoon(); return; } continue; }
            if (nn.size && m.removedNodes.length) { nnSoon(); return; }
            for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches(NN) || n.querySelector(NN))) { nnSoon(); return; }
        }
    }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-hidden']});
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nnWatch); else nnWatch();
    const nnOf = el => { let best = null; for (const d of nn.keys()) if (d.contains(el) && (!best || best.contains(d))) best = d; return best; };
    document.addEventListener('keydown', e => {
        if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || topModal()) return;
        const d = nnOf(document.activeElement); if (!d || !nnOpen(d)) return;
        const list = firstIn(d).filter(el => nnOf(el) === d); if (!list.length) { e.preventDefault(); return; }
        const first = list[0], last = list.at(-1), a = document.activeElement;
        if (e.shiftKey && (a === first || a === d)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (a === last || a === d)) { e.preventDefault(); first.focus(); }
    });
    // Échap : si la fenêtre ne l'a pas déjà pris (la plupart le font), son bouton « Fermer »
    const CLOSERS = '[data-x], [data-close], [data-ah-close], [id$="-close"], [data-tx-carclose], [data-bv4-kbclose], [data-jp-resume], .ah-x';
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || e.defaultPrevented || topModal()) return;
        const d = nnOf(document.activeElement); if (!d) return;
        const b = [...d.querySelectorAll(CLOSERS)].find(x => nnOf(x) === d) || [...d.querySelectorAll('button')].find(x => nnOf(x) === d && (/^(×|✕|Fermer)$/.test(clean(x.getAttribute('aria-label') || x.textContent)) || x.getAttribute('aria-label') === T('Fermer')));
        if (b) { e.preventDefault(); b.click(); nnSoon(); }
    });

    /* ═════ Une phrase lue par le lecteur d'écran, sans rien montrer (« Déplacé : 3 sur 7 »…) ═════ */
    let liveEl = null;
    function announce(msg) {
        if (!liveEl || !liveEl.isConnected) { liveEl = document.createElement('div'); liveEl.className = 'lc-sr'; liveEl.setAttribute('aria-live', 'polite'); liveEl.setAttribute('role', 'status'); document.body.appendChild(liveEl); }
        liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = String(msg || ''); }, 30);
    }

    /* Menu ⋯ au clavier (touche menu, Maj + F10) : dans app-ui.js, avec les menus de l'app */

    /* ═════ Messages en bas de l'écran ═════ */
    let beforeToast = null;
    document.addEventListener('keydown', e => {
        if ((e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey && e.code === 'KeyM') {
            const items = [...document.querySelectorAll('#toast-region .toast:not(.is-leaving)')]; const last = items.at(-1); if (!last) return;
            e.preventDefault(); e.stopPropagation();
            if (!last.contains(document.activeElement)) beforeToast = document.activeElement;
            (last.querySelector('.ui-toast-btn') || last.querySelector('button'))?.focus();
            return;
        }
        if (e.key === 'Escape' && e.target.closest?.('#toast-region .toast')) {
            e.preventDefault(); e.stopPropagation();
            const t = e.target.closest('.toast'), back = beforeToast; beforeToast = null;
            t.close ? t.close() : t.remove();
            if (back?.isConnected) back.focus({preventScroll: true}); else document.getElementById('workspace')?.focus({preventScroll: true});
        }
    }, true);

    /* ═════ Noms lus : boutons d'un seul signe, cartes, dessins, arbres ═════ */
    const LETTER = /[\p{L}\p{N}]/u;
    function nameButton(b) {
        if (b.hasAttribute('aria-label') || b.hasAttribute('aria-labelledby')) return;
        const tip = clean(b.getAttribute('title')); if (!tip) return;
        const txt = [...b.childNodes].map(n => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && n.getAttribute('aria-hidden') !== 'true' && n.tagName !== 'svg' ? (n.getAttribute('alt') ?? n.textContent) : '')).join('');
        if (LETTER.test(txt)) return; // le texte du bouton dit déjà ce qu'il fait
        b.setAttribute('aria-label', tip);
    }
    const headingNear = el => {
        const box = el.closest('dialog, section, article, .maintenance-panel, .card, figure, #workspace');
        const h = box?.querySelector('figcaption, h1, h2, h3, h4, legend'); return clean(h?.textContent).slice(0, 90);
    };
    function nameMap(m) {
        if (m.dataset.lcOwnLabel) return;
        const n = m.querySelectorAll('.leaflet-marker-icon, .leaflet-marker-pane > *, path.leaflet-interactive').length;
        const t = headingNear(m);
        const label = t ? T('Carte « {t} » : {n} repères', {t, n}) : T('Carte : {n} repères', {n});
        if (m.hasAttribute('aria-label') && !m.dataset.lcMapLabel) { m.dataset.lcOwnLabel = '1'; return; } // un nom posé par l'outil : gardé
        if (m.getAttribute('aria-label') !== label) { m.setAttribute('aria-label', label); m.dataset.lcMapLabel = '1'; }
        if (!m.hasAttribute('role')) m.setAttribute('role', 'region');
        if (!m.hasAttribute('aria-roledescription')) m.setAttribute('aria-roledescription', T('carte'));
    }
    function nameCanvas(c) {
        if (c.hasAttribute('aria-label') || c.hasAttribute('aria-labelledby') || c.getAttribute('aria-hidden') === 'true' || c.closest('[aria-hidden="true"], .leaflet-container, .maplibregl-map')) return;
        const r = c.getBoundingClientRect(); if (r.width < 60 || r.height < 40) return;
        const t = headingNear(c) || clean(c.getAttribute('title'));
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', t ? T('Dessin : {t}', {t}) : T('Dessin'));
    }
    function nameTree(ul) {
        if (ul.parentElement?.closest('.lineage-tree')) return; // seulement l'arbre entier
        const people = ul.querySelectorAll('.lineage-person, [data-open-person]').length; if (!people) return;
        let depth = 0; const walk = (u, d) => { depth = Math.max(depth, d); u.querySelectorAll(':scope > li > ul, :scope > li > * > ul').forEach(x => walk(x, d + 1)); }; walk(ul, 1);
        const label = T('Arbre : {n} personnes sur {g} générations', {n: people, g: depth + 1});
        if (ul.getAttribute('aria-label') !== label) ul.setAttribute('aria-label', label);
    }
    function scan(root = document) {
        if (!root?.querySelectorAll) return;
        root.querySelectorAll('button[title]:not([aria-label]):not([aria-labelledby])').forEach(nameButton);
        if (root.matches?.('button[title]')) nameButton(root);
        root.querySelectorAll('.leaflet-container').forEach(nameMap);
        root.closest?.('.leaflet-container') && nameMap(root.closest('.leaflet-container'));
        root.querySelectorAll('canvas').forEach(nameCanvas);
        root.querySelectorAll('ul.lineage-tree').forEach(nameTree);
        root.querySelectorAll('dialog[open]').forEach(nameDialog);
        if (root.matches?.('dialog[open]')) nameDialog(root);
    }
    let queue = new Set(), timer = 0;
    const flush = () => { timer = 0; const l = [...queue]; queue.clear(); l.forEach(n => { if (n.isConnected) scan(n); }); };
    function watch() {
        scan(document);
        new MutationObserver(muts => {
            for (const m of muts) {
                if (m.type === 'attributes') { queue.add(m.target); continue; }
                m.addedNodes.forEach(n => { if (n.nodeType === 1) queue.add(n.closest?.('.leaflet-container') || n); });
            }
            if (queue.size && !timer) timer = setTimeout(flush, 120);
        }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'open']});
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();

    ext.lecteurs = {scan, labelOf: el => el?.getAttribute?.('aria-label') || '', goToContent, announce};
})();
