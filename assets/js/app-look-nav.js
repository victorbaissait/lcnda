/* ✨ Réglages › Look et Navigation (maquette approuvée : docs/design/look-navigation-bilan.html)
 *
 * Ce fichier pose, dans la présentation « A » des Réglages, les morceaux que la maquette ajoute :
 *   #lnv-theme-extra  🖍 Texte sélectionné et barres de défilement (Thème et couleurs › Thème)
 *   #lnv-font         🔤 La police et la taille : une seule police (celle de l’app et celle d’Accessibilité réunies)
 *   #lnv-print-lang   Langue des impressions et des exports (Thème et couleurs › Langue, noms, dates, unités)
 *   #lnv-switch-more  Interrupteurs : taille, couleur, « Oui / Non » (Formes et tailles › Interrupteurs)
 *   #lnv-icons-more   Dessin au trait : épaisseur et un style par endroit (Formes et tailles › Icônes)
 *   #lnv-density-more Une densité par page (Formes et tailles › Densité)
 *   #lnv-menu-place   Où est le menu : cases avec ✓ · ✗ (Menus et colonne › Menu ; écrit les mêmes champs qu’avant)
 *   #lnv-navsets      🧭 Mes réglages de navigation (Réglages enregistrés)
 *   focusHtml()       Le contour du clavier : couleur et épaisseur (Accessibilité › Clavier et souris)
 *   underlineHtml()   « Liens toujours soulignés » en tête de « Style des liens » (le même réglage qu’Accessibilité)
 *   pages look_bilan (« ✓ Les 25 changements ») et look_ou (« 🧾 Où est passé… »)
 *
 * Réglages : localStorage['genealogie-look-plus'] = {sel, sb, focusC, focusW, swSize, swColor, swText, icw, icBar, icSide, icFiche,
 *   dens: {lists, fiches, dash, graphs, regl}, printLang} ; localStorage['genealogie-nav-sets'] = [{id, name, at, data: {clé: valeur}}].
 * Les deux sont dans SITE_DEFAULT_KEYS (app.js) et site_defaults_allowed_keys() (api.php). Mode consultation, invités, base en lecture
 * seule : tout est montré, rien ne se change (comme les autres écrans des Réglages).
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const regA = () => { try { return A().reglagesA ? !!A().reglagesA() : localStorage.getItem('genealogie-reglages-presentation') !== 'old'; } catch (_) { return true; } };
    const nf = n => window.LCNDA_I18N?.fmtNumber?.(Number(n)) ?? String(n).replace('.', ','); // « 1,5 », « 1.5 » : selon la langue
    const KEY = 'genealogie-look-plus', NAV_KEY = 'genealogie-nav-sets';
    const dis = () => (ro() ? ' disabled' : '');
    const tag = (k, txt) => `<span class="lnv-tag is-${k}">${esc(T(txt))}</span>`;
    const why = txt => `<p class="lnv-why">${esc(T(txt))}</p>`;
    const pm = (y, n) => `<span class="lc-tf-pm">${y ? `<span class="is-y">${esc(T(y))}</span>` : ''}${y && n ? ' · ' : ''}${n ? `<span class="is-n">${esc(T(n))}</span>` : ''}</span>`;
    /** des cases rondes empilées, chacune avec « ✓ avantage · ✗ inconvénient » */
    const radios = (name, cur, opts, label) => `<div class="lnv-radios" role="radiogroup" aria-label="${esc(T(label))}">${opts.map(([v, t, y, n]) => `<label class="lc-tf-o"><input type="radio" name="${name}" value="${esc(v)}" ${String(cur) === String(v) ? 'checked' : ''}${dis()}><span><b>${esc(T(t))}</b>${pm(y, n)}</span></label>`).join('')}</div>`;
    const select = (attr, cur, opts, label) => `<label class="lnv-field">${esc(T(label))}<select ${attr}${dis()}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>`;

    /* ═════ Le réglage ═════ */
    const DENS_GROUPS = [['lists', 'Listes et recherche'], ['fiches', 'Fiches'], ['dash', 'Tableau de bord'], ['graphs', 'Graphiques et arbres'], ['regl', 'Réglages']];
    const ONE = (v, list) => (list.includes(v) ? v : '');
    function clean(x) {
        const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}, out = {};
        const s = (k, list) => { const v = ONE(o[k], list); if (v) out[k] = v; };
        s('sel', ['jaune', 'vert', 'rose']); s('sb', ['fines', 'epaisses']); s('focusC', ['rouge', 'noir', 'vert']);
        const fw = Math.round(Number(o.focusW)); if (fw >= 2 && fw <= 6 && fw !== 3) out.focusW = fw;
        s('swSize', ['petite', 'grande']); s('swColor', ['vert', 'noir']); if (o.swText === true) out.swText = true;
        const icw = Math.round(Number(o.icw) * 2) / 2; if (icw >= 1 && icw <= 3.5 && 'icw' in o && o.icw !== null && o.icw !== '') out.icw = icw;
        s('icBar', ['emoji', 'trait']); s('icSide', ['emoji', 'trait']); s('icFiche', ['emoji', 'trait']);
        const d = {}; DENS_GROUPS.forEach(([g]) => { const v = ONE(o.dens?.[g], ['avant', 'aeree', 'compacte']); if (v) d[g] = v; }); if (Object.keys(d).length) out.dens = d;
        const codes = window.LCNDA_I18N?.CODES || [];
        if (typeof o.printLang === 'string' && (codes.includes(o.printLang) || /^[a-z]{2}$/.test(o.printLang))) out.printLang = o.printLang;
        return out;
    }
    function read() { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { return {}; } }
    /** change un morceau, avec « ↶ Annuler » */
    function save(patch, msg) {
        if (ro()) return;
        const next = clean({...read(), ...patch});
        const write = () => { try { if (Object.keys(next).length) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); } catch (_) { A().toast?.(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); } };
        const after = () => { apply(); redrawPanels(); };
        if (A().undoLocalChange) A().undoLocalChange(msg || T('Réglage changé.'), [KEY], () => { write(); apply(); }, after); else { write(); apply(); }
        window.LCNDA_UI?.settingsRebase?.();
    }

    /* ═════ Appliquer : des attributs sur <html>, des variables ═════ */
    const SEL_C = {jaune: '#ffe066', vert: '#bdf2c9', rose: '#ffc9de'};
    const FOCUS_C = {rouge: '#d00000', noir: '#111111', vert: '#0a7a3d'};
    const SW_C = {vert: '#1a7f37', noir: '#111111'};
    let lastIcSig = null, lastDens = null;
    function apply() {
        const v = read(), r = document.documentElement, set = (a, x) => { if (x) r.setAttribute(a, x); else r.removeAttribute(a); };
        const prop = (n, x) => { if (x == null) r.style.removeProperty(n); else r.style.setProperty(n, x); };
        set('data-lnv-sel', v.sel); prop('--lnv-sel', v.sel ? SEL_C[v.sel] : null);
        set('data-lnv-sb', v.sb);
        const focus = v.focusC || v.focusW; set('data-lnv-focus', focus ? '1' : ''); prop('--lnv-fc', focus ? FOCUS_C[v.focusC] || '#055dff' : null); prop('--lnv-fw', focus ? `${v.focusW || 3}px` : null);
        set('data-lnv-sw-size', v.swSize); set('data-lnv-sw-color', v.swColor); prop('--lnv-swc', v.swColor ? SW_C[v.swColor] : null);
        set('data-lnv-sw-text', v.swText ? '1' : ''); prop('--lnv-sw-yes', v.swText ? JSON.stringify(T('Oui')) : null); prop('--lnv-sw-no', v.swText ? JSON.stringify(T('Non')) : null);
        set('data-lnv-icw', v.icw ? '1' : ''); prop('--lnv-icw', v.icw ? String(v.icw) : null);
        set('data-lnv-ic-bar', v.icBar); set('data-lnv-ic-side', v.icSide); set('data-lnv-ic-fiche', v.icFiche);
        const sig = icPlaces(), dens = JSON.stringify(v.dens || {}) + '|' + pageGroup();
        if (sig !== lastIcSig || dens !== lastDens) { const first = lastIcSig === null; lastIcSig = sig; lastDens = dens; if (!first || sig || v.dens) try { window.LCNDA_DESIGNS?.apply?.(); } catch (_) {} }
    }
    /** ✏️ un style par endroit : '' si aucun endroit n’a le sien (app-designs.js pose alors les icônes comme avant) */
    function icPlaces() { const v = read(); return [v.icBar, v.icSide, v.icFiche].some(Boolean) ? `${v.icBar || '-'}${v.icSide || '-'}${v.icFiche || '-'}` : ''; }
    /** ↕ la page ouverte → son groupe de densité */
    function pageGroup() {
        try {
            const m = document.documentElement.getAttribute('data-page-ouverte') || A().state?.module || '';
            if (document.querySelector('#workspace .person-page')) return 'fiches';
            if (m === 'dashboard') return 'dash';
            if (m === 'maintenance') return 'regl';
            if (['graphiques', 'diagrammes', 'chronologie', 'carte'].includes(m)) return 'graphs';
            if (['personnes', 'animaux', 'listes', 'recherche', 'documents', 'catalogue', 'paniers', 'depouillements', 'fiches', 'comparaison', 'villages', 'enquetes', 'suivi'].includes(m)) return 'lists';
        } catch (_) {}
        return '';
    }
    /** {v, sp, rowh} de la page ouverte (lu par app-designs.js), ou null : la densité choisie au-dessus */
    function pageDensity() {
        const d = read().dens; if (!d) return null;
        const v = d[pageGroup()]; if (!v) return null;
        const def = window.LCNDA_DESIGNS?.DEFS?.a2?.variants?.find(x => x.k === v)?.d || {avant: {sp: 100, rowh: 38}, aeree: {sp: 130, rowh: 46}, compacte: {sp: 70, rowh: 28}}[v];
        return def ? {v, sp: def.sp, rowh: def.rowh} : null;
    }
    // la page change : la densité de la nouvelle page (seulement si une densité par page est choisie)
    let pgTimer = 0;
    const onPage = () => { clearTimeout(pgTimer); pgTimer = setTimeout(() => { if (read().dens) apply(); }, 30); };
    try { new MutationObserver(onPage).observe(document.documentElement, {attributes: true, attributeFilter: ['data-page-ouverte']}); } catch (_) {}
    const watchWs = () => { const ws = document.getElementById('workspace'); if (ws) try { new MutationObserver(onPage).observe(ws, {childList: true}); } catch (_) {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchWs, {once: true}); else watchWs();

    /* 🖨 la langue des impressions : le temps d’imprimer, l’écran passe dans la langue choisie, puis revient */
    let printBefore = null;
    window.addEventListener('beforeprint', () => {
        const L = window.LCNDA_I18N, want = read().printLang; if (!L || !want || want === L.lang) return;
        printBefore = L.lang; try { L.setLang(want, {persist: false, silent: true}); } catch (_) { printBefore = null; }
    });
    window.addEventListener('afterprint', () => { const L = window.LCNDA_I18N; if (!L || !printBefore) return; const b = printBefore; printBefore = null; try { L.setLang(b, {persist: false, silent: true}); } catch (_) {} });

    /* ═════ Les panneaux ═════ */
    const card = (id, eyebrow, title, body, extraCls = '') => `<section class="person-block-config lnv-card ${extraCls}" id="${id}"><header><span class="eyebrow">${esc(T(eyebrow))}</span><h3>${title}</h3></header><div class="maintenance-panel">${body}</div></section>`;

    function themeExtraHtml() {
        const v = read();
        return card('lnv-theme-extra', 'THÈME', `🖍 ${esc(T('Texte sélectionné et barres de défilement'))} ${tag('new', 'Nouveau')}`,
            `${why('Deux petites choses qu’on voit partout et qu’on ne pouvait pas régler.')}
            ${select('data-lnv="sel"', v.sel || '', [['', 'Bleu (comme l’ordinateur)'], ['jaune', 'Jaune surligneur'], ['vert', 'Vert doux'], ['rose', 'Rose']], 'Couleur du texte sélectionné')}
            <p class="lnv-sample">${esc(T('Sélectionne ces mots avec la souris pour voir : Jeanne MAZAUD, née le 12 mars 1890 à Pernay.'))}</p>
            <h4>${esc(T('Barres de défilement'))}</h4>
            ${radios('lnv_sb', v.sb || '', [['', 'Comme l’ordinateur (comme aujourd’hui)', '✓ rien ne change', '✗ parfois très fines sur Mac'], ['fines', 'Fines, à la couleur principale', '✓ discrètes et assorties', '✗ un peu plus dures à attraper'], ['epaisses', 'Épaisses, toujours visibles', '✓ faciles à attraper', '✗ prennent un peu de place']], 'Barres de défilement')}`);
    }
    /** 🔤 une seule police : Accessibilité (P.font) pour les polices faciles à lire, Apparence (fontFamily) pour les autres */
    function fontNow() {
        const P = ext.access?.get?.() || {font: 'app'}, ff = A().readDesignSettings?.()?.fontFamily || document.querySelector('#design-form [name="fontFamily"]')?.value || 'system'; // d’abord le réglage gardé : la page est dessinée avant que le formulaire soit posé
        if (P.font === 'legible' || P.font === 'dys') return {k: P.font, name: ''};
        if (P.font && P.font !== 'app') return {k: 'other', name: P.font === 'comic' ? 'Comic Sans' : (window.LCNDA_FONTS?.nameOf?.(P.font) || P.font)};
        if (ff && ff !== 'system') return {k: 'other', name: window.LCNDA_FONTS?.nameOf?.(ff) || (ff.startsWith('local:') ? ff.slice(6) : ff)};
        return {k: 'app', name: ''};
    }
    function fontHtml() {
        const f = fontNow();
        return card('lnv-font', 'TEXTE', `🔤 ${esc(T('La police et la taille'))} ${tag('fus', 'Fusionné')}`,
            `${why('Avant, la police se choisissait à deux endroits : ici (« Police de caractères ») et dans Accessibilité (« Police »). Maintenant, un seul choix, ici, avec les polices faciles à lire en tête. Accessibilité montre un raccourci vers ce choix.')}
            ${radios('lnv_font', f.k, [['app', 'Celle de l’app — Aa Police système (auto)', '✓ comme d’habitude', ''], ['legible', 'Très lisible — Atkinson Hyperlegible', '✓ lettres qu’on ne confond pas : I l 1, O 0 · toujours disponible', ''],
                ['dys', 'OpenDyslexic', '✓ lettres alourdies en bas, pour la dyslexie', '✗ plus large'], ['other', 'Une autre police… (Georgia, Garamond, Palatino… et celles de l’ordinateur)', '✓ tout le choix', '']], 'La police')}
            <p class="lnv-font-now" data-lnv-font-now>${f.k === 'other' ? esc(T('Police choisie : {name}', {name: f.name})) : ''} <button type="button" class="button small secondary" data-lnv-font-pick${dis()}>${esc(T('Aa… Toutes les polices'))}</button></p>
            <p class="muted lnv-small">${esc(T('« Comic Sans » reste proposé dans « Une autre police… » (avec l’avertissement s’il manque sur l’ordinateur).'))}</p>`);
    }
    async function setFont(k) {
        if (ro()) return;
        const acc = ext.access; if (!acc) return;
        const ff = document.querySelector('#design-form [name="fontFamily"]');
        const setFF = val => { if (!ff) return; if (![...ff.options].some(o => o.value === val)) { const o = document.createElement('option'); o.value = val; o.textContent = window.LCNDA_FONTS?.nameOf?.(val) || val; ff.appendChild(o); } ff.value = val; ff.dispatchEvent(new Event('change', {bubbles: true}));
            try { window.LCNDA_UI?.autoSavePage?.()?.save?.(); } catch (_) {} }; // gardé tout de suite (pas 0,25 s après) : le cadre, redessiné juste après, dit la police qu’on vient de choisir, pas celle d’avant
        const a11y = (font, msg) => { const ch = () => acc.set('font', font); if (A().undoLocalChange) A().undoLocalChange(msg, [acc.KEY || 'genealogie-accessibilite'], ch, () => { acc.reload?.(); redrawPanels(); }); else ch(); };
        if (k === 'legible' || k === 'dys') { a11y(k, T('Police : {name}.', {name: k === 'dys' ? 'OpenDyslexic' : 'Atkinson Hyperlegible'})); redrawPanels(); return; }
        if (k === 'app') { if ((acc.get().font || 'app') !== 'app') a11y('app', T('Police : celle de l’app.')); if (ff && ff.value !== 'system') setFF('system'); redrawPanels(); return; }
        const F = window.LCNDA_FONTS; if (!F?.open) { redrawPanels(); return; }
        const r = await F.open({value: ff?.value || '', format: 'key', title: T('Une autre police…')}).catch(() => null);
        if (!r || !(r.key || r.value)) { redrawPanels(); return; }
        const key = r.key || r.value;
        if (key === 'comicsans') { a11y('comic', T('Police : {name}.', {name: 'Comic Sans'})); redrawPanels(); return; }
        if ((acc.get().font || 'app') !== 'app') a11y('app', T('Police : {name}.', {name: r.name || key}));
        setFF(key); redrawPanels();
    }
    function printLangHtml() {
        const v = read(), L = window.LCNDA_I18N, langs = L?.LANGS || [];
        return `<div class="lnv-inline" id="lnv-print-lang"><label class="lnv-field">${esc(T('Langue des impressions et des exports'))} ${tag('new', 'Nouveau')}<select data-lnv="printLang" data-i18n-off${dis()}><option value="">${esc(T('Comme l’app'))}</option>${langs.map(l => `<option value="${l.code}" ${v.printLang === l.code ? 'selected' : ''}>${l.flag} ${esc(l.name)} (${l.code.toUpperCase()})</option>`).join('')}</select></label>
            <p class="muted lnv-small">${esc(T('✓ imprimer pour un cousin qui lit une autre langue, sans changer l’app · ✗ seuls les textes de l’app changent, pas ce que tu as écrit'))}</p></div>`;
    }
    function switchMoreHtml() {
        const v = read();
        return `<div class="lnv-more lnv-card" id="lnv-switch-more"><h4>${esc(T('Plus de choix'))} ${tag('new', 'Nouveau')}</h4><div class="lnv-row">
            ${select('data-lnv="swSize"', v.swSize || '', [['petite', 'Petite'], ['', 'Normale'], ['grande', 'Grande']], 'Taille')}
            ${select('data-lnv="swColor"', v.swColor || '', [['', 'La couleur principale'], ['vert', 'Vert « allumé »'], ['noir', 'Noir']], 'Couleur quand c’est allumé')}
            ${select('data-lnv="swText"', v.swText ? '1' : '', [['', 'Non'], ['1', 'Oui']], 'Écrire « Oui / Non » dedans')}</div>
            <p class="lnv-row"><label class="ui-toggle"><input type="checkbox" checked data-lnv-demo><i></i>${esc(T('Exemple : afficher les zones sur la photo'))}</label></p></div>`;
    }
    function iconsMoreHtml() {
        const v = read(), w = v.icw || 2;
        const pl = [['', 'Comme partout'], ['emoji', 'Émojis'], ['trait', 'Trait']];
        return card('lnv-icons-more', 'ICÔNES', `${esc(T('Dessin au trait : plus de choix'))} ${tag('new', 'Nouveau')}`,
            `<div class="lnv-row"><span class="lnv-ico-demo" aria-hidden="true"><svg viewBox="0 0 24 24" data-lnv-icodemo style="stroke-width:${w}"><path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/></svg></span>
                <label class="lnv-field">${esc(T('Épaisseur du trait'))} <output data-lnv-icw-out>${esc(nf(w))}</output><input type="range" min="1" max="3.5" step=".5" value="${w}" data-lnv-range="icw"${dis()}></label>
                ${v.icw ? `<button type="button" class="button small secondary" data-lnv-reset="icw"${dis()}>${esc(T('↺ Remettre comme au départ'))}</button>` : ''}</div>
            <h4>${esc(T('Un style par endroit'))}</h4><p class="muted lnv-small">${esc(T('✓ des émojis dans la colonne et des traits dans les barres d’outils, par exemple · ✗ un endroit de plus à régler (au départ, tout suit le choix du dessus)'))}</p>
            <div class="lnv-row">${select('data-lnv="icBar"', v.icBar || '', pl, 'Barres d’outils')}${select('data-lnv="icSide"', v.icSide || '', pl, 'Colonne de gauche')}${select('data-lnv="icFiche"', v.icFiche || '', pl, 'Fiche')}</div>`);
    }
    function densityMoreHtml() {
        const v = read(), d = v.dens || {};
        return card('lnv-density-more', 'DENSITÉ', `${esc(T('Une densité par page'))} ${tag('new', 'Nouveau')}`,
            `<p class="lc-tf-pm"><span class="is-y">${esc(T('✓ des listes serrées et des fiches aérées'))}</span> · <span class="is-n">${esc(T('✗ chaque page à régler (au départ, toutes suivent le choix du dessus)'))}</span></p>
            <div class="lnv-list">${DENS_GROUPS.map(([g, l]) => `<div class="lnv-li"><span>${esc(T(l))}</span><select data-lnv-dens="${g}" aria-label="${esc(T('Densité : {page}', {page: T(l)}))}"${dis()}>${[['', 'Comme partout'], ['avant', 'Normale'], ['aeree', 'Aérée'], ['compacte', 'Compacte']].map(([k, t]) => `<option value="${k}" ${(d[g] || '') === k ? 'selected' : ''}>${esc(T(t))}</option>`).join('')}</select></div>`).join('')}</div>`);
    }
    function menuPlaceHtml() {
        const dz = A().readDesignSettings?.() || {}, nav = dz.navPosition || document.querySelector('#design-form [name="navPosition"]')?.value || 'top', brand = dz.brandDisplay || document.querySelector('#design-form [name="brandDisplay"]')?.value || 'show';
        let first = 'MA', last = 'FAMILLE'; try { const d = A().readDesignSettings?.() || {}; first = d.ownerFirst || first; last = d.ownerLast || last; } catch (_) {}
        return card('lnv-menu-place', 'MENU', `${esc(T('Où est le menu'))} ${tag('ren', 'Plus clair')}`,
            `${why('Les deux vieilles listes déroulantes en haut de l’onglet deviennent des cases avec avantage et inconvénient, comme partout.')}
            <h4>${esc(T('Menu des onglets'))}</h4>${radios('lnv_navPosition', nav === 'bottom' ? 'bottom' : 'top', [['top', 'En haut (de départ)', '✓ comme la plupart des apps', ''], ['bottom', 'En bas de l’écran', '✓ plus près du pouce sur tablette', '✗ inhabituel sur ordinateur']], 'Menu des onglets')}
            <h4>${esc(T('Logo « {a} {b} · GÉNÉALOGIE »', {a: first, b: last}))}</h4>${radios('lnv_brandDisplay', brand === 'hide' ? 'hide' : 'show', [['show', 'Afficher (de départ)', '✓ on reconnaît l’app', ''], ['hide', 'Masquer', '✓ des onglets plus larges', '']], 'Logo')}`);
    }

    /* ═════ 🧭 Mes réglages de navigation ═════ */
    const NAV_KEYS = ['genealogie-menu-order', 'genealogie-menu-hidden', 'genealogie-menu-names', 'genealogie-menu-icons', 'genealogie-menu-added', 'genealogie-menu-plus', 'genealogie-menu-own-last',
        'genealogie-menu-affichage', 'genealogie-left-column', 'genealogie-topbar-buttons', 'genealogie-topbar-infos', 'genealogie-start-screen', 'genealogie-usage'];
    const NAV_DESIGN = ['navPosition', 'brandDisplay', 'sidebarPosition'];
    // les réglages à part de certains boutons du haut (pour « ↶ Annuler »)
    const NAV_OWN = ['genealogie-calculette', 'genealogie-verrou-bouton', 'genealogie-je-veux', 'genealogie-mode-simple', 'lcnda-mode-simple-local'];
    function navSets() { try { const a = JSON.parse(localStorage.getItem(NAV_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && typeof x.name === 'string' && x.data && typeof x.data === 'object').slice(0, 40) : []; } catch (_) { return []; } }
    const writeSets = list => { try { if (list.length) localStorage.setItem(NAV_KEY, JSON.stringify(list)); else localStorage.removeItem(NAV_KEY); } catch (_) { A().toast?.(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); } };
    function navSnapshot() {
        const data = {}; NAV_KEYS.forEach(k => { const v = localStorage.getItem(k); data[k] = v; });
        let d = {}; try { d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; } catch (_) {}
        data.design = Object.fromEntries(NAV_DESIGN.map(k => [k, d[k] ?? null]));
        // les boutons du haut montrés : lus dans la vraie liste (🧮 🧓 🔐 🧭 ont leur réglage à eux ; un bouton ajouté plus tard est pris aussi)
        const ap = window.LCNDA_APPARENCE;
        if (ap?.topbarCfg) data.shown = Object.fromEntries(ap.topbarCfg().order.map(k => [k, !!ap.topbarShown(k)]));
        return data;
    }
    function navApplyNow() {
        try { A().syncDesignForm?.(NAV_DESIGN); } catch (_) {} // les champs de l'apparence encore à l'écran suivent : sinon la page, gardée toute seule 0,35 s après le clic, remettait l'ancienne place du menu
        try { A().applyDesign?.(); } catch (_) {}
        try { A().applyMenuOrder?.(); } catch (_) {}
        try { window.LCNDA_COLUMN?.apply?.(); } catch (_) {}
        try { window.LCNDA_APPARENCE?.applyTopbar?.(); } catch (_) {}
        try { A().renderSidebar?.(); } catch (_) {}
        redrawPanels();
    }
    function navUse(set) {
        if (ro() || !set) return;
        const keys = [...NAV_KEYS, 'genealogie-design', ...NAV_OWN];
        const ch = () => {
            NAV_KEYS.forEach(k => { const v = set.data[k]; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch (_) {} });
            let d = {}; try { d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; } catch (_) {}
            NAV_DESIGN.forEach(k => { const v = set.data.design?.[k]; if (v == null) delete d[k]; else d[k] = v; });
            try { localStorage.setItem('genealogie-design', JSON.stringify(d)); } catch (_) {}
            const ap = window.LCNDA_APPARENCE; // une navigation gardée avant ne connaît pas « shown » : ces boutons-là restent comme ils sont
            if (ap?.topbarShown) Object.entries(set.data.shown || {}).forEach(([k, on]) => { if (ap.topbarShown(k) !== !!on) ap.topbarSetShown(k, !!on); });
            navApplyNow();
        };
        if (A().undoLocalChange) A().undoLocalChange(T('🧭 Navigation « {name} » utilisée.', {name: set.name}), keys, ch, () => navApplyNow()); else ch();
    }
    function navsetsHtml() {
        const sets = navSets(), off = ro();
        return card('lnv-navsets', 'NAVIGATION', `🧭 ${esc(T('Mes réglages de navigation'))} ${tag('new', 'Nouveau')}`,
            `${why('Comme « Mes thèmes » pour les couleurs : garde l’ordre du menu, la colonne, les boutons du haut et l’écran d’ouverture sous un nom, et passe de l’un à l’autre (par exemple « Recherche » et « Présentation à la famille »).')}
            <div class="lnv-list" data-lnv-sets>${sets.length ? sets.map(s => `<div class="lnv-li" data-lnv-set="${esc(s.id)}"><span><b>${esc(s.name)}</b><small class="muted"> · ${esc(s.at ? new Date(s.at).toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR') : '')}</small></span>
                <button type="button" class="button small" data-lnv-set-use${off ? ' disabled' : ''}>${esc(T('Utiliser'))}</button><button type="button" class="icon-button" data-lnv-set-more aria-label="${esc(T('Plus d’actions pour « {name} »', {name: s.name}))}" title="${esc(T('Plus d’actions'))}">⋯</button></div>`).join('')
                : `${window.LCNDA_APP.empty(T('Aucune navigation gardée pour l’instant.'))}`}</div>
            <div class="lnv-saverow" data-lnv-saverow hidden><label class="lnv-field">${esc(T('Nom de cette navigation'))}<input type="text" maxlength="60" data-lnv-set-name></label><button type="button" class="button small" data-lnv-set-save>${esc(T('💾 Garder'))}</button><button type="button" class="button small secondary" data-lnv-set-cancel>${esc(T('Annuler'))}</button></div>
            <div class="page-actions action-zone"><button type="button" class="button small" data-lnv-set-new${off ? ' disabled' : ''}>${esc(T('＋ Garder la navigation actuelle…'))}</button></div>`);
    }
    function navMenu(anchor, id, at) {
        const sets = navSets(), s = sets.find(x => x.id === id); if (!s || !UI().menuAt) return;
        const off = ro();
        UI().menuAt(at || anchor, [
            {icon: '▶', label: T('Utiliser'), disabled: off, run: () => navUse(s)},
            {icon: '↻', label: T('Remplacer par la navigation actuelle'), disabled: off, run: () => { const before = localStorage.getItem(NAV_KEY); s.data = navSnapshot(); s.at = Date.now(); const after = JSON.stringify(sets); writeSets(sets); A().undoToast?.(T('« {name} » remplacée par la navigation actuelle.', {name: s.name}), {undo: () => { if (before == null) localStorage.removeItem(NAV_KEY); else localStorage.setItem(NAV_KEY, before); redrawPanels(); }, redo: () => { localStorage.setItem(NAV_KEY, after); redrawPanels(); }}); redrawPanels(); }},
            {icon: '✎', label: T('Renommer'), disabled: off, run: () => renameInline(id)},
            {icon: '🗑', label: T('Supprimer'), danger: true, disabled: off, run: () => { const before = localStorage.getItem(NAV_KEY); writeSets(sets.filter(x => x.id !== id)); const after = localStorage.getItem(NAV_KEY); redrawPanels(); A().undoToast?.(T('« {name} » supprimée.', {name: s.name}), {undo: () => { if (before == null) localStorage.removeItem(NAV_KEY); else localStorage.setItem(NAV_KEY, before); redrawPanels(); }, redo: () => { if (after == null) localStorage.removeItem(NAV_KEY); else localStorage.setItem(NAV_KEY, after); redrawPanels(); }}); }},
        ], {title: s.name, id: 'lnv-navset'});
    }
    function renameInline(id) {
        const row = document.querySelector(`#lnv-navsets [data-lnv-set="${CSS.escape(id)}"]`); if (!row) return;
        const s = navSets().find(x => x.id === id); if (!s) return;
        row.innerHTML = `<label class="lnv-field">${esc(T('Nouveau nom'))}<input type="text" maxlength="60" value="${esc(s.name)}" data-lnv-rename></label><button type="button" class="button small" data-lnv-rename-ok>${esc(T('Renommer'))}</button><button type="button" class="button small secondary" data-lnv-rename-no>${esc(T('Annuler'))}</button>`;
        row.querySelector('input')?.focus();
    }

    /* ═════ Le contour du clavier (Accessibilité) et « Liens toujours soulignés » (Style des liens) ═════ */
    function focusHtml() {
        const v = read();
        return `<div class="lnv-more" id="lnv-focus"><h4>${esc(T('Le contour du clavier'))} ${tag('new', 'Nouveau')}</h4><div class="lnv-row">
            ${select('data-lnv="focusC"', v.focusC || '', [['', 'Bleu et jaune (comme aujourd’hui)'], ['rouge', 'Rouge'], ['noir', 'Noir'], ['vert', 'Vert']], 'Couleur')}
            <label class="lnv-field">${esc(T('Épaisseur'))} <output data-lnv-fw-out>${esc(T('{n} px', {n: v.focusW || 3}))}</output><input type="range" min="2" max="6" step="1" value="${v.focusW || 3}" data-lnv-range="focusW"${dis()}></label>
            <button type="button" class="button small secondary lnv-focus-demo" tabindex="0">${esc(T('Bouton choisi au clavier'))}</button></div></div>`;
    }
    function underlineHtml() {
        const on = !!ext.access?.get?.()?.underline;
        return `<div class="lnv-underline" data-lnv-underline-box><label class="ui-toggle"><input type="checkbox" data-lnv-underline ${on ? 'checked' : ''}${dis()}><i></i><b>${esc(T('Liens toujours soulignés'))}</b></label> ${tag('fus', 'Fusionné')}
            <p class="muted lnv-small">${esc(T('Pour reconnaître un lien sans compter sur sa couleur (aussi visible dans Accessibilité). Allumé, il garde le trait choisi dessous (ou « Classique » si « Aucun » était choisi).'))}</p></div>`;
    }

    /* ═════ Les panneaux posés dans la page du design (présentation A seulement) ═════ */
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => (regA() ? themeExtraHtml() + fontHtml() + printLangHtml() + switchMoreHtml() + iconsMoreHtml() + densityMoreHtml() + menuPlaceHtml() + navsetsHtml() : ''));
    // « Liens toujours soulignés » est posé en tête de « 🔗 Style des liens » par app-liens-style.js (underlineHtml)
    // l’ordre de la maquette : « Où est le menu » avant l’ordre du menu, « Le clic sur un bouton d’outil » avant les boutons du haut,
    // « Mes réglages de navigation » après les réglages enregistrés (la page est faite d’abord, ces cartes s’y rangent ensuite)
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => {
        if (!regA()) return;
        const page = document.querySelector('#workspace > .page'); if (!page) return;
        const top = el => { while (el && el.parentElement !== page) el = el.parentElement; return el; };
        const before = (id, target) => { const me = document.getElementById(id), t = top(target); if (me && t && me !== t && t.parentElement === page) page.insertBefore(me, t); };
        const menuOrder = [...page.querySelectorAll('h3, h4, legend')].find(h => /^Ordre et noms du menu principal/.test(h.textContent.trim()));
        before('lnv-menu-place', menuOrder);
        before('lnv-tb-click', document.getElementById('lc-topbar-buttons'));
    });
    function redrawPanels() {
        const map = {'lnv-theme-extra': themeExtraHtml, 'lnv-font': fontHtml, 'lnv-print-lang': printLangHtml, 'lnv-switch-more': switchMoreHtml, 'lnv-icons-more': iconsMoreHtml, 'lnv-density-more': densityMoreHtml, 'lnv-menu-place': menuPlaceHtml, 'lnv-navsets': navsetsHtml, 'lnv-focus': focusHtml};
        Object.entries(map).forEach(([id, fn]) => { const el = document.getElementById(id); if (!el) return; const tmp = document.createElement('div'); tmp.innerHTML = fn(); const n = tmp.firstElementChild; if (!n) return; n.className = el.className; n.hidden = el.hidden; el.replaceWith(n); });
        const u = document.querySelector('[data-lnv-underline]'); if (u) u.checked = !!ext.access?.get?.()?.underline;
    }

    /* ═════ Les gestes ═════ */
    const MSG = {sel: 'Couleur du texte sélectionné changée.', printLang: 'Langue des impressions et des exports changée.', swSize: 'Taille des interrupteurs changée.', swColor: 'Couleur des interrupteurs changée.',
        swText: '« Oui / Non » dans les interrupteurs changé.', icBar: 'Icônes des barres d’outils changées.', icSide: 'Icônes de la colonne de gauche changées.', icFiche: 'Icônes de la fiche changées.', focusC: 'Couleur du contour du clavier changée.'};
    document.addEventListener('change', e => {
        const t = e.target; if (!t?.closest) return;
        if (t.matches('[data-lnv]')) { if (ro()) return; const k = t.dataset.lnv; save({[k]: k === 'swText' ? t.value === '1' : t.value}, T(MSG[k] || 'Réglage changé.')); return; }
        if (t.matches('[data-lnv-dens]')) { if (ro()) return; const d = {...(read().dens || {}), [t.dataset.lnvDens]: t.value}; save({dens: d}, T('Densité de « {page} » changée.', {page: T(DENS_GROUPS.find(([g]) => g === t.dataset.lnvDens)?.[1] || '')})); return; }
        if (t.matches('[data-lnv-range]')) { if (ro()) return; const k = t.dataset.lnvRange; save({[k]: Number(t.value)}, T(k === 'icw' ? 'Épaisseur du trait des icônes changée.' : 'Épaisseur du contour du clavier changée.')); return; }
        if (t.name === 'lnv_sb') { save({sb: t.value}, T('Barres de défilement changées.')); return; }
        if (t.name === 'lnv_font') { setFont(t.value); return; }
        if (t.name === 'lnv_navPosition' || t.name === 'lnv_brandDisplay') {
            if (ro()) return; const sel = document.querySelector(`#design-form [name="${t.name.slice(4)}"]`); if (!sel) return;
            sel.value = t.value; sel.dispatchEvent(new Event('change', {bubbles: true})); sel.dispatchEvent(new Event('input', {bubbles: true})); return;
        }
        if (t.matches('[data-lnv-underline]')) {
            if (ro()) { t.checked = !t.checked; return; }
            const acc = ext.access; if (!acc) return; const on = t.checked;
            const ch = () => acc.set('underline', on);
            if (A().undoLocalChange) A().undoLocalChange(T(on ? 'Liens toujours soulignés.' : 'Liens soulignés seulement selon leur style.'), [acc.KEY || 'genealogie-accessibilite'], ch, () => { acc.reload?.(); redrawPanels(); }); else ch();
        }
    });
    document.addEventListener('input', e => {
        const t = e.target; if (!t?.matches?.('[data-lnv-range]')) return;
        if (t.dataset.lnvRange === 'icw') { document.querySelector('[data-lnv-icodemo]')?.style.setProperty('stroke-width', t.value); const o = document.querySelector('[data-lnv-icw-out]'); if (o) o.textContent = nf(t.value); }
        if (t.dataset.lnvRange === 'focusW') { const o = document.querySelector('[data-lnv-fw-out]'); if (o) o.textContent = T('{n} px', {n: t.value}); }
    });
    document.addEventListener('click', e => {
        const t = e.target; if (!t?.closest) return;
        if (t.closest('[data-lnv-font-pick]')) { setFont('other'); return; }
        const rs = t.closest('[data-lnv-reset]'); if (rs) { save({[rs.dataset.lnvReset]: null}, T('Remis comme au départ.')); return; }
        // 🧭 Mes réglages de navigation
        const box = t.closest('#lnv-navsets'); if (!box) return;
        const row = t.closest('[data-lnv-set]'), id = row?.dataset.lnvSet;
        if (t.closest('[data-lnv-set-new]')) { if (ro()) return; const r = box.querySelector('[data-lnv-saverow]'); r.hidden = false; const i = r.querySelector('input'); i.value = T('Ma navigation {n}', {n: navSets().length + 1}); i.focus(); i.select(); return; }
        if (t.closest('[data-lnv-set-cancel]')) { box.querySelector('[data-lnv-saverow]').hidden = true; return; }
        if (t.closest('[data-lnv-set-save]')) {
            if (ro()) return; const name = box.querySelector('[data-lnv-set-name]').value.trim().slice(0, 60); if (!name) { box.querySelector('[data-lnv-set-name]').focus(); return; }
            const before = localStorage.getItem(NAV_KEY), list = navSets(); list.push({id: 'n' + Date.now().toString(36), name, at: Date.now(), data: navSnapshot()}); writeSets(list); const after = localStorage.getItem(NAV_KEY);
            redrawPanels(); A().undoToast?.(T('🧭 Navigation « {name} » gardée.', {name}), {undo: () => { if (before == null) localStorage.removeItem(NAV_KEY); else localStorage.setItem(NAV_KEY, before); redrawPanels(); }, redo: () => { localStorage.setItem(NAV_KEY, after); redrawPanels(); }}); return;
        }
        if (t.closest('[data-lnv-set-use]') && id) { navUse(navSets().find(x => x.id === id)); return; }
        if (t.closest('[data-lnv-set-more]') && id) { navMenu(t.closest('[data-lnv-set-more]'), id); return; }
        if (t.closest('[data-lnv-rename-no]')) { redrawPanels(); return; }
        if (t.closest('[data-lnv-rename-ok]') && id) {
            if (ro()) return; const name = row.querySelector('[data-lnv-rename]').value.trim().slice(0, 60); if (!name) return;
            const before = localStorage.getItem(NAV_KEY), list = navSets(), s = list.find(x => x.id === id); if (!s) return; const old = s.name; s.name = name; writeSets(list); const after = localStorage.getItem(NAV_KEY); redrawPanels();
            A().undoToast?.(T('« {a} » renommée « {b} ».', {a: old, b: name}), {undo: () => { localStorage.setItem(NAV_KEY, before); redrawPanels(); }, redo: () => { localStorage.setItem(NAV_KEY, after); redrawPanels(); }});
        }
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        if (e.target?.matches?.('[data-lnv-set-name]')) { e.preventDefault(); e.target.closest('#lnv-navsets')?.querySelector('[data-lnv-set-save]')?.click(); }
        if (e.target?.matches?.('[data-lnv-rename]')) { e.preventDefault(); e.target.closest('[data-lnv-set]')?.querySelector('[data-lnv-rename-ok]')?.click(); }
    });
    // clic droit sur une navigation gardée : le même menu que ⋯
    document.addEventListener('contextmenu', e => {
        const row = e.target?.closest?.('#lnv-navsets [data-lnv-set]'); if (!row || e.target.closest('input')) return;
        e.preventDefault(); navMenu(row.querySelector('[data-lnv-set-more]'), row.dataset.lnvSet, {x: e.clientX, y: e.clientY});
    });

    /* ═════ Aller à une page (et un onglet) des Réglages ═════ */
    async function goTo(page, sub = '') {
        const st = A().state; if (!st) return;
        st.maintenanceTab = page;
        if (sub && page === 'accessibilite') { try { sessionStorage.setItem('lcnda-a11y-tab', sub); } catch (_) {} }
        else if (sub) st.regATab = {...(st.regATab || {}), [page]: sub};
        A().persistUiState?.();
        await A().setModule?.('maintenance');
        A().renderSidebar?.();
        try { document.getElementById('workspace')?.scrollTo?.(0, 0); window.scrollTo(0, 0); } catch (_) {}
    }

    /* ═════ ✓ Les 25 changements, 🧾 Où est passé… ═════ */
    // [sorte, ce qui change, page, onglet]
    const BILAN = [
        ['fus', 'Un seul écran d’ouverture (deux réglages qui se contredisaient)', 'nav_menus', 'Ouverture'],
        ['fus', 'Une seule police (Texte et liens + Accessibilité)', 'look_theme', 'Texte et liens'],
        ['fus', 'Liens soulignés et style des liens ne se marchent plus dessus', 'look_theme', 'Texte et liens'],
        ['fus', 'Une seule durée des messages', 'look_msgs', ''],
        ['ren', '« Ce que j’ai changé » avec de vrais noms et ↗ Y aller', 'mes_changements', ''],
        ['new', '« Ce que j’ai changé » : ce que l’app retient toute seule est rangé à part', 'mes_changements', ''],
        ['ren', '« Défaut du site » → « Proposer aux autres appareils » / « Prendre les réglages proposés »', 'look_theme', 'Thème'],
        ['ren', '« Mode simple » → « 🧓 Mode grand-parent »', 'accessibilite', 'simple'],
        ['ren', 'Un seul nom pour remettre à zéro : « ↺ Remettre comme au départ »', 'look_theme', 'Cadres'],
        ['ren', 'Boutons du haut : un choix pour tous + exceptions', 'nav_menus', 'Boutons du haut'],
        ['ren', 'Menu des onglets et Logo : cases avec ✓ · ✗', 'nav_menus', 'Menu'],
        ['mov', 'Nouvelle page « Formes et tailles » : Boutons, Interrupteurs, Listes, Icônes, Densité', 'look_formes', 'Boutons'],
        ['mov', 'Calendrier par défaut avec les dates ; Langue fusionnée avec noms, dates, unités', 'look_theme', 'Langue, noms, dates, unités'],
        ['mov', '« Le reste » vidé : nom affiché → barre du haut, lecteur → Visionneuse', 'nav_menus', 'Boutons du haut'],
        ['mov', 'Lignes cachées → Listes', 'look_formes', 'Listes'],
        ['mov', 'Usage de l’app → son onglet « Écrans montrés »', 'nav_menus', 'Écrans montrés'],
        ['new', 'Thème à heures fixes', 'look_theme', 'Thème'],
        ['new', 'Couleur du texte sélectionné et barres de défilement', 'look_theme', 'Thème'],
        ['new', 'Couleur et épaisseur du contour du clavier', 'accessibilite', 'app'],
        ['new', 'Messages : taille du texte, empilement, petit son, « jusqu’à ce que je le ferme »', 'look_msgs', ''],
        ['new', 'Interrupteurs : taille, couleur, Oui / Non', 'look_formes', 'Interrupteurs'],
        ['new', 'Icônes au trait : épaisseur et style par endroit', 'look_formes', 'Icônes'],
        ['new', 'Langue des impressions et des exports', 'look_theme', 'Langue, noms, dates, unités'],
        ['new', 'Densité par page', 'look_formes', 'Densité'],
        ['new', 'Mes réglages de navigation', 'look_layouts', '']];
    const KIND = {fus: 'Fusionné', ren: 'Plus clair', mov: 'Déplacé', new: 'Nouveau'};
    // [réglage, avant, après, page, onglet]
    const MOVES = [
        ['Premier écran à l’ouverture', 'Menus › Menu', 'Menus et colonne › Ouverture (fusionné avec « Écran d’ouverture »)', 'nav_menus', 'Ouverture'],
        ['🧭 Revoir le premier lancement · 🧪 Base d’exemple', 'Menus › Menu', 'Menus et colonne › Ouverture', 'nav_menus', 'Ouverture'],
        ['🧭 Usage de l’app', 'Menus › Menu', 'Menus et colonne › Écrans montrés', 'nav_menus', 'Écrans montrés'],
        ['⚖️ Dossiers de succession : où les ranger, leurs réglages', 'Apparence, sous 🧭 Usage de l’app', 'Menus et colonne › Écrans montrés, sous 🧭 Usage de l’app', 'nav_menus', 'Écrans montrés'],
        ['Police (Celle de l’app, Très lisible, OpenDyslexic, Comic Sans, Une autre)', 'Accessibilité › Texte', 'Thème et couleurs › Texte et liens (raccourci dans Accessibilité)', 'look_theme', 'Texte et liens'],
        ['Liens toujours soulignés', 'Accessibilité › Texte', 'Texte et liens › Style des liens (montré aussi dans Accessibilité)', 'look_theme', 'Texte et liens'],
        ['Durée des messages (Accessibilité)', 'Accessibilité › Mouvement', 'Notifications (une seule durée, montrée aussi dans Mouvement)', 'look_msgs', ''],
        ['Forme des boutons', 'Notifications et boutons', 'Formes et tailles › Boutons', 'look_formes', 'Boutons'],
        ['Interrupteurs ou cases', 'Notifications et boutons', 'Formes et tailles › Interrupteurs', 'look_formes', 'Interrupteurs'],
        ['Forme des listes', 'Menus › Listes', 'Formes et tailles › Listes', 'look_formes', 'Listes'],
        ['Lignes cachées dans les listes à ranger', 'Menus › Colonne', 'Formes et tailles › Listes', 'look_formes', 'Listes'],
        ['Icônes', 'Menus › Icônes', 'Formes et tailles › Icônes', 'look_formes', 'Icônes'],
        ['Densité', 'Menus › Densité', 'Formes et tailles › Densité', 'look_formes', 'Densité'],
        ['Calendrier par défaut', 'Thème et couleurs › Langue', 'Thème et couleurs › Langue, noms, dates, unités', 'look_theme', 'Langue, noms, dates, unités'],
        ['Langue de l’app', 'Thème et couleurs › Langue', 'Thème et couleurs › Langue, noms, dates, unités', 'look_theme', 'Langue, noms, dates, unités'],
        ['Prénom affiché · Nom affiché', 'Thème et couleurs › Le reste', 'Menus et colonne › Boutons du haut › Infos de la barre du haut', 'nav_menus', 'Boutons du haut'],
        ['Lecteur audio / vidéo : avancer et reculer de', 'Thème et couleurs › Le reste', 'Écrans › Visionneuse et lecteur', 'viewer_prefs', ''],
        ['« Le clic ouvre… » (22 listes)', 'Menus › Boutons du haut', 'Menus et colonne › Boutons du haut (un choix + ⚙️ Exceptions)', 'nav_menus', 'Boutons du haut'],
        ['🧓 Mode simple', 'Accessibilité', 'Accessibilité, sous le nom « 🧓 Mode grand-parent »', 'accessibilite', 'simple'],
        ['Notifications et boutons (nom de page)', 'Look 03', 'Notifications (Look 04)', 'look_msgs', ''],
        ['Menus, colonne et listes (nom de page)', 'Navigation 07', 'Menus et colonne (Navigation 08)', 'nav_menus', '']];
    const pageHead = (title, lead) => `<header class="page-header"><div><span class="eyebrow">${esc(T('RÉGLAGES · POUR VÉRIFIER'))}</span><h2>${esc(T(title))}</h2><p>${esc(T(lead))}</p></div></header>`;
    const goBtn = (page, sub, label = '↗ Y aller') => `<button type="button" class="button small secondary" data-lnv-go="${esc(page)}" data-lnv-sub="${esc(sub)}">${esc(T(label))}</button>`;
    function bilanHtml() {
        return `<section class="page lnv-page" data-lnv-page="bilan">${pageHead('✓ Les 25 changements', 'Tout ce que la nouvelle présentation de Look et Navigation a changé, avec un lien pour aller voir.')}${presentationHtml()}
            <section class="maintenance-panel lnv-bilan"><h3>${esc(T('Les 25 changements'))}</h3><ol class="lnv-bilan-list">${BILAN.map(([k, t, p, s]) => `<li data-lnv-change="${k}">${tag(k, KIND[k])} <span>${esc(T(t))}</span> ${goBtn(p, s, '↗ Voir')}</li>`).join('')}</ol>
            <p class="muted">${esc(T('Rien n’a été retiré : chaque réglage d’avant est encore là. Pour savoir où il est maintenant, ouvre « 🧾 Où est passé… ».'))} ${goBtn('look_ou', '', '🧾 Où est passé…')}</p></section></section>`;
    }
    function ouHtml(q = '') {
        const fold = x => String(x || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), ws = fold(q).split(/\s+/).filter(Boolean);
        const rows = MOVES.filter(m => !ws.length || ws.every(w => fold(T(m[0]) + ' ' + T(m[1]) + ' ' + T(m[2])).includes(w)));
        return `<section class="page lnv-page" data-lnv-page="ou">${pageHead('🧾 Où est passé…', 'Chaque réglage qui a bougé : sa place avant, sa place maintenant, et un bouton pour y aller.')}
            <section class="maintenance-panel lnv-ou"><h3>${esc(T('Chaque réglage qui bouge : avant → après'))}</h3><p class="muted">${esc(T('Tout le reste ne bouge pas (pastille « Inchangé »). Les valeurs déjà choisies sont gardées : rien n’est à refaire.'))}</p>
            <label class="lnv-field lnv-ou-q">${esc(T('Chercher un réglage…'))}<input type="search" data-lnv-ou-q value="${esc(q)}" placeholder="${esc(T('ex. police, ouverture, lecteur'))}"></label>
            <div class="lnv-scroll"><table class="lnv-table"><thead><tr><th>${esc(T('Réglage'))}</th><th>${esc(T('Avant'))}</th><th>${esc(T('Après'))}</th><th><span class="sr-only">${esc(T('Y aller'))}</span></th></tr></thead>
            <tbody>${rows.map(([n, a, b, p, s]) => `<tr data-lnv-move><td data-label="${esc(T('Réglage'))}"><b>${esc(T(n))}</b></td><td data-label="${esc(T('Avant'))}">${esc(T(a))}</td><td data-label="${esc(T('Après'))}">${esc(T(b))}</td><td>${goBtn(p, s)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">${esc(T('Aucun réglage ne correspond.'))}</td></tr>`}</tbody></table></div>
            <p class="muted">${esc(T('Pas trouvé ? « Chercher un réglage… » en haut de la colonne des Réglages connaît aussi les anciens noms.'))}</p></section></section>`;
    }
    ext.maintenance = ext.maintenance || {};
    ext.maintenance.look_bilan = async token => { const S = A().state; if (token !== S?.workspaceToken) return; document.getElementById('workspace').innerHTML = bilanHtml(); };
    ext.maintenance.look_ou = async token => { const S = A().state; if (token !== S?.workspaceToken) return; document.getElementById('workspace').innerHTML = ouHtml(); };
    document.addEventListener('click', e => { const g = e.target?.closest?.('[data-lnv-go]'); if (!g) return; e.preventDefault(); goTo(g.dataset.lnvGo, g.dataset.lnvSub || ''); });
    document.addEventListener('input', e => {
        const q = e.target?.closest?.('[data-lnv-ou-q]'); if (!q) return;
        const page = q.closest('.lnv-page'), tmp = document.createElement('div'); tmp.innerHTML = ouHtml(q.value);
        page.querySelector('tbody').replaceWith(tmp.querySelector('tbody'));
    });

    /* ═════ 🗂 Présentation des réglages : la nouvelle (recommandée) ou comme avant ═════
     * « qu’on propose de garder l’écran actuel ou le nouveau pour ne pas perturber les gens » : une carte en tête de « ✓ Les 25 changements »
     * (et, comme avant, en tête d’Apparence), qui agit tout de suite avec « ↶ Annuler » ; et, la première fois qu’on ouvre les Réglages
     * après la mise à jour, un petit bandeau (jamais en mode consultation ni pour un invité du réseau local).
     * localStorage['genealogie-reglages-presentation'] = 'a' | 'old' (app.js reglagesA / setReglagesA ; dans SITE_DEFAULT_KEYS) ;
     * localStorage['lcnda-reglages-annonce'] = '1' : le bandeau a été montré une fois (propre à cet appareil). */
    const PRES_KEY = 'genealogie-reglages-presentation', SEEN_KEY = 'lcnda-reglages-annonce';
    const guest = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open'); } catch (_) { return true; } };
    function presentationHtml() {
        // (un <div>, pas un cadre <section> de réglages : il dit comment les cadres sont rangés, il n’en est pas un)
        return `<div class="maintenance-panel lnv-card lnv-pres" id="lnv-pres" role="group" aria-labelledby="lnv-pres-h"><h3 id="lnv-pres-h">🗂 ${esc(T('Présentation des réglages'))}</h3>
            <p class="muted">${esc(T('Les mêmes réglages, rangés de deux façons. Les valeurs choisies sont gardées ; tu peux changer quand tu veux.'))}</p>
            ${radios('lnv_pres', regA() ? 'a' : 'old', [['a', 'Nouvelle (recommandée)', '✓ un onglet par sujet, « 🧾 Où est passé… » pour s’y retrouver, les nouveautés de Look et Navigation', '✗ les réglages ne sont plus là où tu avais l’habitude'],
                ['old', 'Comme avant', '✓ chaque réglage à sa place habituelle, rien à réapprendre', '✗ une longue page Apparence ; certaines nouveautés (thème à heures fixes, « Formes et tailles »…) n’y sont pas']], 'Présentation des réglages')}</div>`;
    }
    /** change de présentation tout de suite, avec « ↶ Annuler » ; on arrive là où est la carte (✓ Les 25 changements, ou Apparence comme avant) */
    function setPresentation(on) {
        if (ro() || regA() === on) return;
        const pages = A().REGLAGES_A_PAGES || [];
        const land = () => { const S = A().state; if (!S) return; if (regA()) { if (S.maintenanceTab === 'design' || !pages.includes(S.maintenanceTab)) S.maintenanceTab = 'look_bilan'; } else if (pages.includes(S.maintenanceTab)) S.maintenanceTab = 'design'; };
        const redraw = async () => { land(); A().persistUiState?.(); A().renderSidebar?.(); await A().setModule?.('maintenance'); try { document.getElementById('workspace')?.scrollTo?.(0, 0); window.scrollTo(0, 0); } catch (_) {} };
        const change = () => { try { localStorage.setItem(PRES_KEY, on ? 'a' : 'old'); } catch (_) {} };
        const msg = T(on ? 'Réglages : nouvelle présentation.' : 'Réglages : présentation comme avant.');
        if (A().undoLocalChange) A().undoLocalChange(msg, [PRES_KEY], change, redraw); else change();
        window.LCNDA_UI?.settingsRebase?.();
        return redraw();
    }
    document.addEventListener('change', e => { const r = e.target?.closest?.('[name="lnv_pres"]'); if (!r || !r.checked) return; setPresentation(r.value === 'a'); });
    // comme avant : la carte en tête d’Apparence, pour revenir à la nouvelle
    ext.afterDesign.push(() => {
        if (regA() || A().state?.maintenanceTab !== 'design' || document.getElementById('lnv-pres')) return;
        const page = document.querySelector('#workspace > .page'), h = page?.querySelector(':scope > .page-header'); if (!h) return;
        h.insertAdjacentHTML('afterend', presentationHtml());
    });
    /* le bandeau : une fois, la première fois qu’on ouvre les Réglages ; reste pendant cette visite des Réglages, jusqu’à un choix ou × */
    let annonceOn = false;
    const annonceWanted = () => { if (guest() || ro()) return false; try { return !localStorage.getItem(SEEN_KEY) && !localStorage.getItem(PRES_KEY); } catch (_) { return false; } };
    function annonceHtml() {
        return `<div class="lnv-annonce" id="lnv-annonce" role="region" aria-label="${esc(T('Les réglages ont été rangés autrement.'))}"><p>🗂 <b>${esc(T('Les réglages ont été rangés autrement.'))}</b> <span class="muted">${esc(T('Rien n’a été retiré, les valeurs choisies sont gardées.'))}</span></p>
            <div class="lnv-annonce-acts"><button type="button" class="button small" data-lnv-annonce="keep">${esc(T('Garder le nouveau'))}</button><button type="button" class="button small secondary" data-lnv-annonce="old">${esc(T('Revenir à l’ancien'))}</button><button type="button" class="button small secondary" data-lnv-annonce="ou">${esc(T('Où est passé… ?'))}</button></div>
            <button type="button" class="lnv-annonce-x" data-lnv-annonce="x" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>`;
    }
    function annonceSync() {
        const ws = document.getElementById('workspace'); if (!ws) return;
        const here = A().state?.module === 'maintenance';
        if (!here) { if (annonceOn) annonceOn = false; return; }
        if (!annonceOn && annonceWanted()) { annonceOn = true; try { localStorage.setItem(SEEN_KEY, '1'); } catch (_) {} }
        if (annonceOn && regA() && !guest() && !ws.querySelector(':scope > #lnv-annonce')) ws.insertAdjacentHTML('afterbegin', annonceHtml());
    }
    const annonceClose = () => { annonceOn = false; document.getElementById('lnv-annonce')?.remove(); };
    document.addEventListener('click', e => {
        const b = e.target?.closest?.('[data-lnv-annonce]'); if (!b) return;
        const k = b.dataset.lnvAnnonce;
        if (k === 'ou') { goTo('look_ou'); return; }
        annonceClose();
        if (k === 'keep') { try { localStorage.setItem(PRES_KEY, 'a'); } catch (_) {} A().toast?.(T('La nouvelle présentation est gardée. « ✓ Les 25 changements » permet d’en changer.')); }
        else if (k === 'old') setPresentation(false);
    });
    const annonceWatch = () => { const ws = document.getElementById('workspace'); if (!ws || ws.__lnvAnnonce) return; ws.__lnvAnnonce = new MutationObserver(annonceSync); ws.__lnvAnnonce.observe(ws, {childList: true}); annonceSync(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', annonceWatch); else annonceWatch();

    ext.lookNav = {KEY, NAV_KEY, read, clean, apply, icPlaces, pageDensity, pageGroup, focusHtml, underlineHtml, goTo, MOVES, BILAN, navSets, navSnapshot, redrawPanels, presentationHtml, setPresentation};
    apply();
})();
