/* LCNDA — 👁 Affichage de la barre de menu (maquette validée : docs/design/menu-cache-auto.html).
 *
 * Dans Réglages → Apparence → Menus (onglet « Menu »), un cadre « 👁 Affichage de la barre » : trois choix.
 *  - « Toujours visible » (au départ : rien ne change) ;
 *  - « Se cache toute seule » (comme le dock d'un Mac) : la barre du haut (.topbar : le logo, les onglets, les boutons de droite)
 *    part ; elle revient quand la souris touche une fine zone en haut de l'écran (après « Délai avant de revenir ») et repart
 *    quand la souris la quitte (après « Délai avant de repartir ») ; elle passe alors par-dessus la page (rien ne saute) ;
 *  - « Se cache quand on fait défiler » : elle part quand on descend dans la page et revient dès qu'on remonte un peu ;
 *    là, la page lui rend sa place en douceur.
 *  « ⚙️ Réglages avancés » : les deux délais, la hauteur de la zone (6, 14 ou 30 px), la languette « ▾ menu », Échap ou Alt,
 *  toujours visible sur l'accueil (Tableau de bord), toucher le haut de l'écran sur tablette et téléphone, montrer la zone.
 * Jamais piégé : elle reste là tant qu'on y est au clavier (Tab, son champ de recherche), qu'un menu, une liste déroulante, une
 * bulle ou une fenêtre ouverts depuis elle sont ouverts. Cachée, elle glisse seulement hors de l'écran (jamais display:none) :
 * Tab l'atteint et la fait revenir, les lecteurs d'écran la lisent. « Réduire les animations » : elle apparaît d'un coup.
 * Mode consultation (kiosque), mode simple, écran dans une autre fenêtre, base pas prête : toujours visible.
 * Menu des onglets en bas (Apparence) : elle part vers le bas, la zone est en bas.
 * Gardé dans « genealogie-menu-affichage » (suit la base : SITE_DEFAULT_KEYS, api.php site_defaults_allowed_keys).
 * Essai : tests/test-menu-cache-auto.js
 */
(() => {
    'use strict';
    const KEY = 'genealogie-menu-affichage';
    const MODES = ['fixe', 'auto', 'scroll'];
    const ZONES = [6, 14, 30];
    const DEF = {mode: 'fixe', din: 200, dout: 800, zone: 14, tab: true, keys: true, home: false, touch: true, show: false};
    const FLAGS = ['tab', 'keys', 'home', 'touch', 'show'];
    const A = () => window.LCNDA_APP || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const root = document.documentElement;

    /* ── le réglage gardé : chaque valeur est vérifiée ── */
    const step = (v, lo, hi, d) => { const n = Math.round(Number(v) / 100) * 100; return Number.isFinite(n) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, n)) : d; };
    function clean(v) {
        const o = {...DEF};
        if (!v || typeof v !== 'object' || Array.isArray(v)) return o;
        if (MODES.includes(v.mode)) o.mode = v.mode;
        o.din = step(v.din, 0, 1000, DEF.din);
        o.dout = step(v.dout, 200, 3000, DEF.dout);
        if (ZONES.includes(Number(v.zone))) o.zone = Number(v.zone);
        FLAGS.forEach(k => { if (typeof v[k] === 'boolean') o[k] = v[k]; });
        return o;
    }
    const raw = () => { try { return localStorage.getItem(KEY); } catch (_) { return null; } };
    function read() { let v = null; try { v = JSON.parse(raw() || 'null'); } catch (_) { v = null; } return clean(v); }
    function putRaw(s) { try { if (s == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, s); } catch (_) {} try { window.LCNDA_UI?.settingsRebase?.(); } catch (_) {} }
    function save(p) {
        const c = clean(p), o = {};
        Object.keys(DEF).forEach(k => { if (c[k] !== DEF[k]) o[k] = c[k]; });
        putRaw(Object.keys(o).length ? JSON.stringify(o) : null);
        P = read(); render(true);
    }
    let P = read();

    /* ── l'état de la barre ── */
    let bar = null, zone = null, tabBtn = null;
    let peek = false, flow = true, overBar = false, inT = 0, outT = 0, hiding = false, lockUntil = 0;
    let lastBarAct = 0, lastOutAct = 0, altAlone = false, lastKey = '';
    const now = () => Date.now();
    const wide = () => matchMedia('(min-width: 851px)').matches;
    const atBottom = () => wide() && root.classList.contains('nav-bottom') && !root.classList.contains('is-screen-embed');
    const module = () => root.getAttribute('data-page-ouverte') || A().state?.module || '';
    function active() {
        if (P.mode === 'fixe' || !bar) return false;
        if (document.body?.classList.contains('is-kiosk')) return false; // 🔒 consultation : la famille voit toujours les onglets
        if (['is-screen-embed', 'ms-open'].some(c => root.classList.contains(c))) return false;
        if (document.querySelector('#app.is-not-ready')) return false;
        if (P.home && module() === 'dashboard') return false;
        return true;
    }
    /** une fenêtre, une bulle ou un menu ouverts (les <dialog>, les bulles de l'app, les menus posés sur la page) */
    const OVERLAY = 'dialog[open], .ui-pop, [popover]:popover-open, body > [role="dialog"], body > [role="menu"], body > [role="listbox"]';
    const overlays = () => { try { return [...document.querySelectorAll(OVERLAY)]; } catch (_) { return [...document.querySelectorAll('dialog[open], .ui-pop')]; } };
    // les messages en bas de l'écran (toast) ne comptent pas
    const overlayOpen = () => overlays().filter(el => !el.matches('.toast-region, [aria-live], .toast')).some(el => !el.hidden && (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null || el.matches('dialog[open]')));
    /** ce qui la garde : le clavier dedans, un menu ou une fenêtre ouverts depuis elle, la souris dessus */
    function pinned() {
        if (!bar) return false;
        if (overBar) return true;
        if (bar.querySelector(':focus-visible, input:focus, select:focus, textarea:focus, [contenteditable]:focus')) return true;
        if (bar.querySelector('[aria-expanded="true"], details[open]')) return true;
        if (lastBarAct && lastBarAct >= lastOutAct && overlayOpen()) return true;
        return false;
    }
    let lastSig = '';
    function render(force) {
        const on = active(), scroll = on && P.mode === 'scroll';
        const hidden = on && !peek && !(scroll && flow);
        const sig = [on, scroll, hidden, scroll && flow, P.tab, P.show, P.zone].join('|');
        if (!force && sig === lastSig) return; lastSig = sig;
        root.classList.toggle('mc-on', on);
        root.classList.toggle('mc-hidden', hidden);
        root.classList.toggle('mc-flow', !!(scroll && flow));
        root.classList.toggle('mc-tabon', on && P.tab);
        root.classList.toggle('mc-showzone', on && P.show);
        if (root.style.getPropertyValue('--mc-zone') !== P.zone + 'px') root.style.setProperty('--mc-zone', P.zone + 'px');
        if (tabBtn) tabBtn.textContent = atBottom() ? T('▴ menu') : T('▾ menu');
        if (bar) { if (hidden) bar.setAttribute('data-mc-hidden', ''); else bar.removeAttribute('data-mc-hidden'); }
        if (!on) { peek = false; flow = true; hiding = false; clearTimeout(inT); clearTimeout(outT); }
        measure();
    }
    function measure() { if (!bar) return; const h = Math.round(bar.getBoundingClientRect().height); if (h > 0 && root.style.getPropertyValue('--mc-bar-h') !== h + 'px') root.style.setProperty('--mc-bar-h', h + 'px'); }
    const isHidden = () => root.classList.contains('mc-hidden');
    /** la faire revenir : tout de suite, ou après « Délai avant de revenir » */
    function show(soon) {
        clearTimeout(outT); clearTimeout(inT); hiding = false;
        if (!active() || !isHidden()) return;
        const go = () => { peek = true; render(); };
        if (soon || !P.din) go(); else inT = setTimeout(go, P.din);
    }
    /** la laisser repartir après « Délai avant de repartir » (ou plus) ; on revérifie tant qu'elle est gardée */
    function hideLater(ms) {
        clearTimeout(inT); clearTimeout(outT); hiding = false;
        if (!peek) return;
        hiding = true; outT = setTimeout(tryHide, ms == null ? P.dout : ms);
    }
    function tryHide() {
        hiding = false; if (!peek) return;
        if (pinned()) { hiding = true; outT = setTimeout(tryHide, 400); return; }
        peek = false; render();
    }

    /* ── la souris, le doigt, le clavier, la page qu'on fait défiler ── */
    function bind() {
        bar = document.querySelector('#app > .topbar, .topbar'); if (!bar) return;
        zone = document.createElement('div'); zone.className = 'mc-zone'; zone.setAttribute('aria-hidden', 'true');
        tabBtn = document.createElement('button'); tabBtn.type = 'button'; tabBtn.className = 'mc-tab'; tabBtn.textContent = T('▾ menu');
        tabBtn.title = T('Montrer la barre de menu'); tabBtn.setAttribute('aria-label', T('Montrer la barre de menu'));
        document.body.append(zone, tabBtn);
        const enter = e => { if (e.pointerType === 'mouse' || !e.pointerType) show(false); };
        zone.addEventListener('pointerenter', enter);
        tabBtn.addEventListener('pointerenter', enter);
        const leave = e => { if (e.pointerType && e.pointerType !== 'mouse') return; if (bar.contains(e.relatedTarget) || e.relatedTarget === zone || e.relatedTarget === tabBtn) return;
            const outTop = atBottom() ? e.clientY >= innerHeight - 1 : e.clientY <= 0; if (!outTop) { clearTimeout(inT); if (peek) hideLater(); } }; // sortie par le bord : on la montre quand même
        zone.addEventListener('pointerleave', leave);
        tabBtn.addEventListener('pointerleave', leave);
        zone.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && P.touch) show(true); });
        tabBtn.addEventListener('click', () => { show(true); if (!overBar) hideLater(Math.max(P.dout, 3000)); });
        bar.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' || !e.pointerType) { overBar = true; clearTimeout(outT); hiding = false; } });
        bar.addEventListener('pointerleave', e => { if (e.pointerType && e.pointerType !== 'mouse') return; overBar = false; if (peek) hideLater(); });
        // la souris est sur la page, sous la barre revenue (sortie de la fenêtre par le haut, menu fermé…) : elle repartira
        document.addEventListener('mousemove', e => { if (!peek || overBar || hiding) return; const r = bar.getBoundingClientRect(); if (e.clientY > r.bottom + 24 || e.clientY < r.top - 24) hideLater(); }, {passive: true});
        // un clic : dans la barre (ce qu'il ouvre la garde), ailleurs (la page reprend la main)
        document.addEventListener('pointerdown', e => {
            const t = e.target;
            if (bar.contains(t) || t === tabBtn || t === zone) { lastBarAct = now(); return; }
            if (!t.closest?.(OVERLAY + ', [popover], [role="menu"], [role="listbox"]')) lastOutAct = now();
            if (e.pointerType !== 'mouse' && active()) {
                const y = e.clientY, edge = Math.max(P.zone, 24);
                if (P.touch && isHidden() && (atBottom() ? y >= innerHeight - edge : y <= edge)) { show(true); return; }
                if (peek) hideLater(); // un doigt ailleurs sur la page : elle repart
            }
        }, true);
        bar.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') lastBarAct = now(); });
        // Tab vers la barre : elle revient tout de suite ; elle repart quand le clavier la quitte
        bar.addEventListener('focusin', () => { if (!active()) return; if (bar.querySelector(':focus-visible, input:focus, select:focus, textarea:focus')) show(true); });
        bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget) && peek && !overBar) hideLater(); });
        // Échap (quand rien d'autre n'est ouvert) ou Alt tout seul
        document.addEventListener('keydown', e => {
            lastKey = e.key; altAlone = e.key === 'Alt' && !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey;
            if (e.key === 'Escape' && P.keys && active() && isHidden() && !overlayOpen() && !e.defaultPrevented) { show(true); if (!overBar) hideLater(Math.max(P.dout, 3000)); }
        }, true);
        document.addEventListener('keyup', e => {
            if (e.key !== 'Alt' || !altAlone || lastKey !== 'Alt') return; altAlone = false;
            if (!P.keys || !active()) return;
            if (isHidden()) { show(true); if (!overBar) hideLater(Math.max(P.dout, 3000)); } else if (peek && !pinned()) { peek = false; render(); }
        }, true);
        // « Se cache quand on fait défiler »
        const lastTop = new WeakMap();
        document.addEventListener('scroll', e => {
            if (P.mode !== 'scroll' || !active()) return;
            const el = e.target === document ? (document.scrollingElement || root) : e.target;
            if (!(el instanceof Element) || bar.contains(el) || el.closest?.('dialog, .ui-pop, [popover]')) return;
            if (el !== document.scrollingElement && el.clientHeight < innerHeight * 0.4) return; // une petite liste qui défile : rien
            const top = el.scrollTop, prev = lastTop.has(el) ? lastTop.get(el) : top; lastTop.set(el, top);
            if (now() < lockUntil) return; // la page vient de changer de hauteur (la barre part ou revient)
            const dy = top - prev;
            if (top <= 4 && !flow) { flow = true; peek = false; lockUntil = now() + 350; render(); return; }
            if (dy > 6 && top > 48 && flow) { if (pinned()) return; flow = false; peek = false; lockUntil = now() + 350; render(); }
            else if (dy < -6 && !flow) { flow = true; peek = false; lockUntil = now() + 350; render(); }
        }, {capture: true, passive: true});
        // la page ouverte (l'accueil), la consultation, le mode simple…
        const mo = new MutationObserver(() => render());
        mo.observe(root, {attributes: true, attributeFilter: ['data-page-ouverte', 'class']});
        if (document.body) mo.observe(document.body, {attributes: true, attributeFilter: ['class']});
        const app = document.getElementById('app'); if (app) mo.observe(app, {attributes: true, attributeFilter: ['class']});
        const nav = bar.querySelector('.main-nav'); if (nav) mo.observe(nav, {subtree: true, attributes: true, attributeFilter: ['class']}); // l'onglet ouvert (« Toujours visible sur l'accueil »)
        addEventListener('hashchange', () => setTimeout(render, 0));
        try { new ResizeObserver(measure).observe(bar); } catch (_) {}
        addEventListener('storage', e => { if (e.key === KEY) { P = read(); render(true); refreshPanel(); } });
        render(true);
    }

    /* ── Réglages → Apparence → Menus : « 👁 Affichage de la barre » ── */
    const LABELS = () => ({
        fixe: [T('Toujours visible'), T('✓ on voit tout de suite les onglets · ✗ prend un peu de place.')],
        auto: [T('Se cache toute seule'), T('✓ toute la place pour la fiche, comme le dock d’un Mac · ✗ il faut aller en haut pour la retrouver.')],
        scroll: [T('Se cache quand on fait défiler'), T('✓ revient dès qu’on remonte un peu · ✗ bouge souvent sur les longues pages.')]});
    const DONE = {fixe: 'La barre de menu reste toujours visible.', auto: 'La barre de menu se cache toute seule.', scroll: 'La barre de menu se cache quand on fait défiler.'};
    const sec = ms => (ms / 1000).toLocaleString(window.LCNDA_I18N?.lang || 'fr', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' s';
    function panelHtml() {
        const L = LABELS(), ck = (k, txt) => `<label><input type="checkbox" data-mc-flag="${k}"${P[k] ? ' checked' : ''}>${esc(T(txt))}</label>`;
        return `<section class="person-block-config mc-set" id="lc-mcache-host"><header><span class="eyebrow">APPARENCE</span><h3 data-help="${esc(T('Comme le dock d’un Mac : la barre du haut peut partir pour laisser toute la place, et revenir quand la souris touche le haut de l’écran.'))}" data-help-faq="cacher la barre de menu">${esc(T('👁 Affichage de la barre'))}</h3>
            <p>${esc(T('La barre de menu du haut (le logo, les onglets, les boutons) : toujours là, ou qui se cache pour laisser toute la place.'))}</p></header>
            <div class="mc-opts" role="radiogroup" aria-label="${esc(T('Affichage de la barre'))}">${MODES.map(m => `<label class="mc-opt"><input type="radio" name="mc_mode" value="${m}"${P.mode === m ? ' checked' : ''}><span><b>${esc(L[m][0])}${m === 'auto' ? ` <span class="mc-new">${esc(T('nouveau'))}</span>` : ''}</b><span class="mc-pro">${esc(L[m][1])}</span></span></label>`).join('')}</div>
            <details class="mc-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
                <label class="mc-f" for="mc-din">${esc(T('Délai avant de revenir'))} <output data-mc-out="din">${esc(sec(P.din))}</output></label><input type="range" id="mc-din" data-mc-range="din" min="0" max="1000" step="100" value="${P.din}">
                <label class="mc-f" for="mc-dout">${esc(T('Délai avant de repartir'))} <output data-mc-out="dout">${esc(sec(P.dout))}</output></label><input type="range" id="mc-dout" data-mc-range="dout" min="200" max="3000" step="100" value="${P.dout}">
                <label class="mc-f" for="mc-zone">${esc(T('Hauteur de la zone qui la fait revenir'))}</label><select id="mc-zone" data-mc-zone>${[[6, 'Fine (6 px)'], [14, 'Normale (14 px)'], [30, 'Large (30 px)']].map(([v, l]) => `<option value="${v}"${P.zone === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
                <div class="mc-chks">${ck('tab', 'Laisser une petite languette « ▾ menu » visible')}${ck('keys', 'Revenir aussi avec la touche Échap ou Alt')}${ck('home', 'Toujours visible sur l’accueil')}${ck('touch', 'Sur tablette et téléphone : toucher le haut de l’écran')}${ck('show', 'Montrer la zone sensible (pour essayer)')}</div>
                <p class="mc-note">${esc(T('Elle revient aussi au clavier (Tab), et reste là tant qu’un menu ou une fenêtre ouverts depuis elle sont ouverts. En mode consultation, elle reste toujours visible.'))}</p>
            </details></section>`;
    }
    function refreshPanel() {
        const box = document.getElementById('lc-mcache-host'); if (!box) return;
        box.querySelectorAll('[name="mc_mode"]').forEach(r => { r.checked = r.value === P.mode; });
        box.querySelectorAll('[data-mc-range]').forEach(r => { const k = r.dataset.mcRange; r.value = P[k]; const o = box.querySelector(`[data-mc-out="${k}"]`); if (o) o.textContent = sec(P[k]); });
        const z = box.querySelector('[data-mc-zone]'); if (z) z.value = String(P.zone);
        box.querySelectorAll('[data-mc-flag]').forEach(c => { c.checked = !!P[c.dataset.mcFlag]; });
    }
    function bindPanel(box) {
        if (!box || box.dataset.mcBound) return; box.dataset.mcBound = '1';
        box.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[name="mc_mode"]')) {
                const before = raw(), mode = MODES.includes(t.value) ? t.value : 'fixe'; if (mode === P.mode) return;
                save({...P, mode}); const after = raw();
                const restore = s => { putRaw(s); P = read(); peek = false; flow = true; render(true); refreshPanel(); };
                (A().undoToast || ((m) => A().toast?.(m)))(T(DONE[mode]), {undo: () => restore(before), redo: () => restore(after)});
                return;
            }
            if (t.matches('[data-mc-range]')) { save({...P, [t.dataset.mcRange]: Number(t.value)}); refreshPanel(); return; }
            if (t.matches('[data-mc-zone]')) { save({...P, zone: Number(t.value)}); return; }
            if (t.matches('[data-mc-flag]')) { save({...P, [t.dataset.mcFlag]: t.checked}); }
        });
        box.addEventListener('input', e => { const t = e.target; if (t.matches('[data-mc-range]')) { const o = box.querySelector(`[data-mc-out="${t.dataset.mcRange}"]`); if (o) o.textContent = sec(Number(t.value)); } });
    }
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => {
        const st = A().state; if (!['design', 'nav_menus'].includes(st?.maintenanceTab)) return;
        let box = document.getElementById('lc-mcache-host');
        if (!box) {
            const page = document.querySelector('#workspace > .page'); if (!page) return;
            const at = page.querySelector(':scope > .design-order-grid-four') || document.getElementById('lc-usage');
            if (at) at.insertAdjacentHTML('afterend', panelHtml()); else page.insertAdjacentHTML('beforeend', panelHtml());
            box = document.getElementById('lc-mcache-host');
        } else refreshPanel();
        bindPanel(box);
    });
    /** pour les autres modules et les essais */
    ext.menuCache = {read, save: p => save(p), key: KEY, show: () => show(true), state: () => ({active: active(), hidden: isHidden(), peek, flow, pinned: pinned()})};

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, {once: true}); else bind();
})();
