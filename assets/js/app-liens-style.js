/* LCNDA — 🔗 Style des liens : le réglage (Réglages → Apparence, cadre « 🔗 Style des liens »), maquette validée (maquette-liens.html).
 * Deux onglets : « 🔗 Liens dans l'app » (lieu, personne, fiche…) et « Liens externes ↗ » (ils sortent de l'app).
 * Tout prêts, ⭐ Mes styles (gardés avec un nom, renommés, supprimés avec ↶ Annuler), couleurs (UI.colorField), trait dessous (tout prêts + ✏️ Créer le mien),
 * cadre (tout prêts + ✏️ Créer le mien), icône (la grille d'icônes commune : UI.iconPicker, ou un texte libre), ↺ sur chaque réglage, « ↺ Tout remettre par défaut ».
 * Aperçu en direct, thème clair et thème sombre côte à côte (les mêmes règles que l'app : .lks-demo-int / .lks-demo-ext).
 * Le moteur (feuille posée sur :root dès le <head>, sélecteurs, nettoyage) : assets/js/app-liens-style-core.js (window.LCNDA_LIENS).
 * Mode consultation et invités : rien à régler (le style se voit, le cadre n'est pas montré).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const L = () => window.LCNDA_LIENS;
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const t = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s)); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const undoToast = (m, undo) => (A().undoToast ? A().undoToast(m, {undo}) : toast(m));
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const PANEL = 'lc-liens-panel';
    const newId = () => 'm_' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
    let T = 'int';
    let st = null;
    const S = () => (st = st || L().read());
    const side = () => (S()[T] ? S()[T] : L().emptySide());
    const snapshot = () => JSON.stringify(S());

    /* ═════ Le cadre (dessiné une fois ; refresh() ne change que ce qui bouge, les créateurs gardent leurs valeurs) ═════ */
    const sample = (cls = '') => `<span>${esc(t('Né à'))} <button type="button" tabindex="-1" class="link-button fl-place-link lks-demo-int">Valombre-les-Bois, Eure-et-Loir, Centre-Val de Loire, France</button>, ${esc(t('fils de'))} <button type="button" tabindex="-1" class="table-link lks-demo-int">Jean MAZAUD</button>.</span><br>
        <span>${esc(t('En ligne :'))} <a class="ui-ext-link lks-demo-ext" href="https://archives.example/correze" tabindex="-1" data-lks-demo>↗ ${esc(t('Archives de la Corrèze'))}</a> · <a class="ui-ext-link lks-demo-ext lks-vis" href="https://archives.example/1782" tabindex="-1" data-lks-demo>↗ ${esc(t('Registre 1782 (déjà vu)'))}</a></span>${cls}`;
    const rs = (k, what) => `<button type="button" class="icon-button small lks-rs" data-lks-reset="${k}" title="${esc(t('↺ Remettre comme l’app : {what}', {what: t(what)}))}" aria-label="${esc(t('↺ Remettre comme l’app : {what}', {what: t(what)}))}">↺</button>`;
    const color = (k, label) => `<div class="lks-field" data-lks-field="${k}"><span class="lks-lab">${esc(t(label))} ${rs(k, label)}</span><span data-lks-color="${k}"></span><small class="lks-app" data-lks-app="${k}">${esc(t('comme l’app'))}</small></div>`;
    const range = (id, label, min, max, val) => `<label class="lks-lab-col">${esc(t(label))} <input type="range" data-lks-b="${id}" min="${min}" max="${max}" value="${val}"></label>`;
    const sel = (id, label, opts) => `<label class="lks-lab-col">${esc(t(label))}<select data-lks-b="${id}">${opts.map(([v, l]) => `<option value="${v}">${esc(t(l))}</option>`).join('')}</select></label>`;
    const chk = (id, label) => `<label class="lks-chk"><input type="checkbox" data-lks-b="${id}">${esc(t(label))}</label>`;
    const bcolor = (id, label, v) => `<div class="lks-lab-col"><span>${esc(t(label))}</span><span data-lks-bcolor="${id}" data-v="${v}"></span></div>`;
    function panelHtml() {
        if (ro() || !L()) return '';
        return `<section class="person-block-config lks" id="${PANEL}" data-lks-off><header><span class="eyebrow">APPARENCE</span><h3 data-help="${esc(t('Le dessin des liens partout dans l’app : la couleur, le trait dessous, un cadre, une icône. Deux réglages séparés : les liens dans l’app (un lieu, une personne, une fiche) et les liens qui sortent de l’app (↗). Les boutons, onglets et menus ne changent pas.'))}" data-help-faq="style des liens">🔗 ${esc(t('Style des liens'))}</h3>
            <p>${esc(t('Deux réglages séparés, appliqués partout dans l’app (fiches, listes, cartes, aide…) en thème clair et sombre. Les boutons, onglets et menus ne changent pas. Sans réglage, les liens restent comme aujourd’hui.'))}</p></header>
            ${ext.lookNav?.underlineHtml && (window.LCNDA_APP?.reglagesA?.() ?? true) ? ext.lookNav.underlineHtml() : ''}
            <div class="lks-card lks-sticky"><b>${esc(t('Aperçu en direct'))}</b>
                <div class="lks-preview"><div class="lks-pv lks-pv-l" data-i18n-off><small>${esc(t('Thème clair'))}</small>${sample()}</div><div class="lks-pv lks-pv-d" data-i18n-off><small>${esc(t('Thème sombre'))}</small>${sample()}</div></div></div>
            <div class="segmented lks-tabs" role="tablist" aria-label="${esc(t('Quels liens'))}"><button type="button" role="tab" data-lks-tab="int">🔗 ${esc(t('Liens dans l’app'))}</button><button type="button" role="tab" data-lks-tab="ext">${esc(t('Liens externes'))} ↗</button></div>
            <p class="lks-note" data-lks-tabnote></p>
            <div class="lks-card"><h4>⭐ ${esc(t('Tout prêts et mes styles'))} <span class="lks-sp"></span><button type="button" class="button small secondary" data-lks-stopen>💾 ${esc(t('Enregistrer ce style…'))}</button></h4>
                <div class="lks-presets" data-lks-prelist></div>
                <div class="lks-saverow" data-lks-saverow hidden><label class="lks-lab-col">${esc(t('Nom du style'))}<input type="text" maxlength="40" data-lks-stname></label><button type="button" class="button small" data-lks-stsave>💾 ${esc(t('Enregistrer ce style'))}</button></div>
                <div class="lks-mine" data-lks-mine="st"></div>
                <p class="lks-note">${esc(t('Un tout prêt règle d’un coup les couleurs, le trait, le cadre et l’icône. Tu peux ensuite tout changer.'))}</p></div>
            <div class="lks-card"><h4>🎨 ${esc(t('Couleurs et texte'))}</h4><div class="lks-grid">
                ${color('c', 'Couleur')}${color('h', 'Couleur au survol')}<span data-lks-only="ext">${color('v', 'Couleur déjà visité')}</span>
                <div class="lks-field"><span class="lks-lab">${esc(t('Texte'))} ${rs('text', 'Texte')}</span><div class="lks-row">${['b:Gras', 'i:Italique', 'caps:Petites capitales'].map(x => { const [k, l] = x.split(':'); return `<label class="lks-chk"><input type="checkbox" data-lks-txt="${k}">${esc(t(l))}</label>`; }).join('')}</div><small class="lks-app" data-lks-app="text">${esc(t('comme l’app'))}</small></div>
            </div></div>
            <div class="lks-card"><h4>〰 ${esc(t('Trait dessous'))} ${rs('ul', 'Trait dessous')}<span class="lks-sp"></span><button type="button" class="button small secondary" data-lks-open="ul">✏️ ${esc(t('Créer le mien'))}</button></h4>
                <div class="lks-choices" data-lks-choices="ul"></div><div class="lks-mine" data-lks-mine="ul"></div>
                <div class="lks-builder" data-lks-builder="ul" hidden><b>✏️ ${esc(t('Mon trait'))}</b><div class="lks-grid">
                    ${sel('u_style', 'Forme', [['solid', 'Plein'], ['dashed', 'Tirets'], ['dotted', 'Points'], ['double', 'Double'], ['wavy', 'Ondulé'], ['custom', 'Tirets sur mesure'], ['sketch', 'Main levée']])}
                    ${sel('u_pos', 'Position', [['under', 'Dessous'], ['over', 'Dessus'], ['both', 'Dessus et dessous'], ['strike', 'Au milieu (barré)']])}
                    ${range('u_w', 'Épaisseur', 1, 12, 2)}${range('u_off', 'Écart avec le texte', -6, 10, 3)}
                    ${bcolor('u_c1', 'Couleur 1', '#2f5bea')}${bcolor('u_c2', 'Couleur 2 (dégradé)', '#e8467c')}${chk('u_grad', 'Dégradé de 2 couleurs')}
                    ${range('u_dash', 'Longueur d’un tiret', 2, 20, 6)}${range('u_gap', 'Espace entre tirets', 1, 16, 4)}
                    ${sel('u_when', 'Quand', [['always', 'Toujours'], ['hover', 'Seulement au survol'], ['nohover', 'Disparaît au survol']])}
                    ${sel('u_anim', 'Animation', [['none', 'Aucune'], ['draw', 'Se dessine au survol'], ['grow', 'Grossit au survol']])}
                </div><div class="lks-bp">${esc(t('Exemple :'))} <a class="lks-bprev" id="lks-ulprev" tabindex="0">Valombre-les-Bois</a></div>
                <div class="lks-row lks-keep"><label class="lks-lab-col">${esc(t('Nom de mon trait'))}<input type="text" maxlength="40" data-lks-name="ul"></label><button type="button" class="button small" data-lks-keep="ul">💾 ${esc(t('Enregistrer ce trait'))}</button></div></div></div>
            <div class="lks-card"><h4>🔲 ${esc(t('Cadre'))} ${rs('bx', 'Cadre')}<span class="lks-sp"></span><button type="button" class="button small secondary" data-lks-open="bx">✏️ ${esc(t('Créer le mien'))}</button></h4>
                <div class="lks-choices" data-lks-choices="bx"></div><div class="lks-mine" data-lks-mine="bx"></div>
                <div class="lks-builder" data-lks-builder="bx" hidden><b>✏️ ${esc(t('Mon cadre'))}</b><div class="lks-grid">
                    ${sel('b_style', 'Bordure', [['solid', 'Pleine'], ['none', 'Aucune'], ['dashed', 'Tirets'], ['dotted', 'Points'], ['double', 'Double']])}
                    ${range('b_w', 'Épaisseur', 1, 6, 2)}${bcolor('b_c', 'Couleur de bordure', '#111111')}
                    ${sel('b_sides', 'Côtés', [['all', 'Les 4'], ['left', 'Gauche'], ['bottom', 'Dessous'], ['tb', 'Dessus et dessous']])}
                    ${bcolor('b_bg', 'Fond', '#e3eaff')}${chk('b_nobg', 'Sans fond')}
                    ${range('b_sx', 'Ombre décalée X', 0, 8, 3)}${range('b_sy', 'Ombre décalée Y', 0, 8, 3)}${bcolor('b_sc', 'Couleur de l’ombre', '#9db4ff')}
                    ${range('b_r', 'Coins', 0, 20, 0)}${range('b_p', 'Marge intérieure', 0, 12, 5)}
                    ${sel('b_hov', 'Au survol', [['none', 'Rien'], ['inv', 'Couleurs inversées'], ['lift', 'Se soulève'], ['fill', 'Se remplit']])}
                </div><div class="lks-bp">${esc(t('Exemple :'))} <a class="lks-bprev" id="lks-bxprev" tabindex="0">Jean MAZAUD</a></div>
                <div class="lks-row lks-keep"><label class="lks-lab-col">${esc(t('Nom de mon cadre'))}<input type="text" maxlength="40" data-lks-name="bx"></label><button type="button" class="button small" data-lks-keep="bx">💾 ${esc(t('Enregistrer ce cadre'))}</button></div></div></div>
            <div class="lks-card"><h4>🔣 ${esc(t('Icône'))} ${rs('ico', 'Icône')}</h4><div class="lks-grid">
                <label class="lks-lab-col">${esc(t('Icône choisie'))}<span class="lks-row lks-icorow"><input type="text" maxlength="6" data-lks-i="ico" placeholder="${esc(t('Tape ou colle une icône ou un texte'))}"><button type="button" class="button small secondary" data-lks-pick>🔣 ${esc(t('Choisir…'))}</button></span></label>
                <label class="lks-lab-col">${esc(t('Place'))}<select data-lks-i="ip"><option value="none">${esc(t('Aucune icône'))}</option><option value="after">${esc(t('Après'))}</option><option value="before">${esc(t('Avant'))}</option><option value="both">${esc(t('Avant et après'))}</option></select></label>
                <label class="lks-lab-col">${esc(t('Taille'))} <input type="range" min="60" max="160" data-lks-i="isz"></label>
                <label class="lks-lab-col">${esc(t('Écart'))} <input type="range" min="0" max="10" data-lks-i="igap"></label>
                <label class="lks-chk"><input type="checkbox" data-lks-i="ihov">${esc(t('Seulement au survol'))}</label>
            </div><div class="lks-emo-host" data-lks-emo-host></div>
            <p class="lks-note">${esc(t('Les liens dans l’app et les liens externes ont chacun leur icône. Les liens externes de l’app commencent déjà par ↗.'))}</p></div>
            <div class="lks-row lks-foot"><button type="button" class="button small secondary" data-lks-resetall title="${esc(t('Tous les liens, d’un coup'))}">${esc(t('↺ Remettre comme au départ'))}</button><span class="lks-note">${esc(t('Chaque réglage a aussi son ↺. Tout est gardé dans « 💾 Réglages enregistrés ».'))}</span></div>
            <style data-lks-swcss></style><style data-lks-bcss></style>
        </section>`;
    }

    /* ═════ Les petits dessins des choix (traits et cadres), et les exemples des créateurs ═════ */
    const swCtx = (P, cls) => ({sel: cls, hov: `${cls}:is(:hover, :focus-visible)`, base: cls, P, c: P.fg('#2f5bea', 'swc'), hexC: '#2f5bea', dark: [':root[data-theme="dark"]'], light: []});
    function swatchCss() {
        const E = L(), P = E.Pal('lks-sw-'), s = S();
        let r = '';
        Object.keys({...E.UL, ...s.mine.ul}).forEach(k => { r += E.ulCss(k, swCtx(P, `#${PANEL} .lks-sw-u-${k}`), s.mine.ul); });
        Object.keys({...E.BX, ...s.mine.bx}).forEach(k => { r += E.bxCss(k, swCtx(P, `#${PANEL} .lks-sw-b-${k}`), s.mine.bx); });
        return P.css(':root', ':root[data-theme="dark"]') + `#${PANEL} .lks-sw{color:var(--lks-sw-swc)}` + r;
    }
    const box = () => document.getElementById(PANEL);
    const q = (s, root = box()) => root?.querySelector(s);
    const bval = id => { const el = q(`[data-lks-b="${id}"]`); if (!el) return ''; return el.type === 'checkbox' ? el.checked : el.value; };
    const bcol = id => q(`[data-lks-bcolor="${id}"]`)?.dataset.v || '';
    const ub = () => ({style: bval('u_style'), pos: bval('u_pos'), w: bval('u_w'), off: bval('u_off'), c1: bcol('u_c1'), c2: bcol('u_c2'), grad: bval('u_grad'), dash: bval('u_dash'), gap: bval('u_gap'), when: bval('u_when'), anim: bval('u_anim')});
    const bb = () => ({style: bval('b_style'), w: bval('b_w'), c: bcol('b_c'), sides: bval('b_sides'), bg: bcol('b_bg'), nobg: bval('b_nobg'), sx: bval('b_sx'), sy: bval('b_sy'), sc: bcol('b_sc'), r: bval('b_r'), p: bval('b_p'), hov: bval('b_hov')});
    function builderCss() {
        const E = L(), P = E.Pal('lks-b-'), ctx = id => ({sel: `#${id}`, hov: `#${id}:is(:hover, :focus-visible)`, base: `#${id}`, P, c: 'currentColor', hexC: null, dark: [':root[data-theme="dark"]'], light: []});
        const r = E.custUl(ub(), ctx('lks-ulprev')) + E.custBx(bb(), ctx('lks-bxprev'));
        return P.css(':root', ':root[data-theme="dark"]') + r + `#lks-ulprev{color:${E.cleanUl(ub()).c1}}#lks-bxprev{color:#1a3bb0}:root[data-theme="dark"] #lks-bxprev{color:#8fb0ff}`;
    }
    const paintBuilders = () => { const s = q('[data-lks-bcss]'); if (s) s.textContent = builderCss(); };

    /* ═════ Ce qui bouge ═════ */
    function chip(cat, k, n, on) {
        return `<span class="lks-chip${on ? ' is-on' : ''}" data-lks-chip="${cat}:${k}"><button type="button" class="lks-chip-n" data-lks-use="${cat}:${k}">${cat === 'st' ? '⭐ ' : '✏️ '}${esc(n)}</button><button type="button" class="lks-chip-b" data-lks-ren="${cat}:${k}" title="${esc(t('Renommer'))}" aria-label="${esc(t('Renommer « {name} »', {name: n}))}">✎</button><button type="button" class="lks-chip-b" data-lks-del="${cat}:${k}" title="${esc(t('Supprimer'))}" aria-label="${esc(t('Supprimer « {name} »', {name: n}))}">🗑</button></span>`;
    }
    function refresh() {
        const b = box(); if (!b) return;
        const E = L(), s = S(), cur = side();
        b.querySelectorAll('[data-lks-tab]').forEach(x => { const on = x.dataset.lksTab === T; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', String(on)); x.removeAttribute('aria-pressed'); });
        q('[data-lks-tabnote]').textContent = T === 'int' ? t('Les liens qui restent dans l’app : un lieu (« Valombre-les-Bois… » sur une fiche), le nom d’une personne, une fiche, une source.') : t('Les liens qui ouvrent un site internet (↗), dans un nouvel onglet.');
        b.querySelectorAll('[data-lks-only]').forEach(x => { x.hidden = x.dataset.lksOnly !== T; });
        // tout prêts
        const preOn = k => { const p = E.base(k); return ['c', 'h', 'ul', 'bx', 'ico', 'ip'].every(f => (p[f] ?? null) === (cur[f] ?? null)); };
        q('[data-lks-prelist]').innerHTML = `<button type="button" class="lks-pre${E.isEmpty(s[T]) ? ' is-on' : ''}" data-lks-pre="">${esc(t('Comme aujourd’hui'))}</button>` + Object.entries(E.PRE).map(([k, p]) => `<button type="button" class="lks-pre${!E.isEmpty(s[T]) && preOn(k) ? ' is-on' : ''}" data-lks-pre="${k}">${esc(t(p.n))}</button>`).join('');
        // traits et cadres
        const choices = (cat, all, mine) => `<button type="button" class="lks-ch${cur[cat] == null ? ' is-on' : ''}" data-lks-set="${cat}:"><span class="lks-s"><span class="lks-sw">${esc(t('Archives'))}</span></span><span class="lks-n">${esc(t('Comme l’app'))}</span></button>`
            + Object.entries({...all, ...mine}).map(([k, u]) => `<button type="button" class="lks-ch${cur[cat] === k ? ' is-on' : ''}" data-lks-set="${cat}:${k}" aria-pressed="${cur[cat] === k}"><span class="lks-s"><span class="lks-sw lks-sw-${cat === 'ul' ? 'u' : 'b'}-${k}">${esc(t('Archives'))}</span></span><span class="lks-n">${esc(mine[k] ? u.n : t(u.n))}${mine[k] ? ' · ✏️' : ''}</span></button>`).join('')
            + `<button type="button" class="lks-ch is-new" data-lks-open="${cat}">＋ ${esc(t('Créer le mien'))}</button>`;
        q('[data-lks-choices="ul"]').innerHTML = choices('ul', E.UL, s.mine.ul);
        q('[data-lks-choices="bx"]').innerHTML = choices('bx', E.BX, s.mine.bx);
        ['ul', 'bx', 'st'].forEach(cat => { const host = q(`[data-lks-mine="${cat}"]`); const list = Object.entries(s.mine[cat]); host.innerHTML = list.length ? `<span class="lks-mine-t">${esc(t(cat === 'ul' ? 'Mes traits :' : cat === 'bx' ? 'Mes cadres :' : 'Mes styles :'))}</span>` + list.map(([k, v]) => chip(cat, k, v.n, cat !== 'st' && cur[cat] === k)).join('') : ''; });
        q('[data-lks-swcss]').textContent = swatchCss();
        // couleurs, texte, icône
        ['c', 'h', 'v'].forEach(k => { const f = q(`[data-lks-color="${k}"]`)?.firstElementChild; if (f && f.input && (f.input.value || '') !== (cur[k] || '')) f.value = cur[k] || ''; q(`[data-lks-app="${k}"]`).hidden = cur[k] != null; });
        b.querySelectorAll('[data-lks-txt]').forEach(x => { x.checked = !!cur[x.dataset.lksTxt]; });
        q('[data-lks-app="text"]').hidden = ['b', 'i', 'caps'].some(k => cur[k] != null);
        q('[data-lks-i="ico"]').value = cur.ico || '';
        q('[data-lks-i="ip"]').value = cur.ip || 'none';
        q('[data-lks-i="isz"]').value = cur.isz ?? 90;
        q('[data-lks-i="igap"]').value = cur.igap ?? 3;
        q('[data-lks-i="ihov"]').checked = !!cur.ihov;
        if (!UI().iconPicker) paintEmo(q('[data-lks-emo-q]')?.value || '');
    }
    /** garde le réglage et repose la feuille */
    function save(msg = '', before = null) {
        const s = S();
        ['int', 'ext'].forEach(k => { if (s[k] && L().isEmpty(s[k])) s[k] = null; });
        L().write(s); st = L().read(); refresh();
        if (msg && before) undoToast(msg, () => { L().write(JSON.parse(before)); st = L().read(); refresh(); });
        else if (msg) toast(msg);
    }
    const setSide = patch => { const s = S(); s[T] = {...side(), ...patch}; };

    /* ═════ Sans la grille commune : la grille de la maquette (recherche + icônes) ═════ */
    function paintEmo(qs = '') {
        const host = q('[data-lks-emo-host]'); if (!host) return;
        const E = L();
        if (!host.firstElementChild) host.innerHTML = `<input type="search" data-lks-emo-q placeholder="${esc(t('🔍 Chercher une icône (flèche, lieu, maison, livre, carte…)'))}"><div class="lks-emo" data-lks-emo></div>`;
        const qq = String(qs).toLowerCase();
        q('[data-lks-emo]').innerHTML = E.EMO.filter(e => !qq || (E.NAMES[e] || '').includes(qq) || e === qq).map(e => `<button type="button" title="${esc(E.NAMES[e] || '')}" data-lks-e="${e}">${e}</button>`).join('');
    }
    function pickIcon(anchor) {
        const E = L(), cur = side();
        const done = v => { const s = String(v ?? ''); setSide(s ? {ico: s, ip: !cur.ip || cur.ip === 'none' ? 'after' : cur.ip} : {ico: null, ip: null}); save(); };
        if (UI().iconPicker) {
            UI().iconPicker({anchor, emoji: true, allowNone: true, value: cur.ico || '', title: t('Icône des liens'), recentKey: 'liens',
                items: E.EMO.map(e => ({v: e, g: e, l: E.NAMES[e] || '', k: E.NAMES[e] || ''})), onPick: v => done(v)});
        } else paintEmo('');
    }

    /* ═════ Les gestes ═════ */
    function bind(b) {
        if (!b || b.dataset.lksBound) return; b.dataset.lksBound = '1';
        // les couleurs : UI.colorField (la pastille commune), « aucune » = comme l'app
        b.querySelectorAll('[data-lks-color]').forEach(h => { const k = h.dataset.lksColor; const f = UI().colorField ? UI().colorField({value: side()[k] || '', allowNone: true}) : Object.assign(document.createElement('input'), {type: 'color'}); if (!f.input) f.input = f; f.input.dataset.lksC = k; h.appendChild(f); });
        b.querySelectorAll('[data-lks-bcolor]').forEach(h => { const id = h.dataset.lksBcolor; const f = UI().colorField ? UI().colorField({value: h.dataset.v}) : Object.assign(document.createElement('input'), {type: 'color', value: h.dataset.v}); if (!f.input) f.input = f; f.input.dataset.lksBc = id; h.appendChild(f); });
        b.addEventListener('input', e => {
            const el = e.target;
            if (el.dataset.lksC) { setSide({[el.dataset.lksC]: el.value || null}); save(); return; }
            if (el.dataset.lksBc) { el.closest('[data-lks-bcolor]').dataset.v = el.value || ''; paintBuilders(); return; }
            if (el.dataset.lksB) { paintBuilders(); return; }
            if (el.dataset.lksI === 'ico') { const v = el.value; setSide(v ? {ico: v, ip: !side().ip || side().ip === 'none' ? 'after' : side().ip} : {ico: null}); save(); return; }
            if (el.dataset.lksI === 'isz' || el.dataset.lksI === 'igap') { setSide({[el.dataset.lksI]: Number(el.value)}); save(); return; }
            if (el.matches('[data-lks-emo-q]')) paintEmo(el.value);
        });
        b.addEventListener('change', e => {
            const el = e.target;
            if (el.dataset.lksTxt) { setSide({[el.dataset.lksTxt]: el.checked ? 1 : 0}); save(); return; }
            if (el.dataset.lksI === 'ip') { setSide({ip: el.value === 'none' ? null : el.value}); save(); return; }
            if (el.dataset.lksI === 'ihov') { setSide({ihov: el.checked ? 1 : 0}); save(); return; }
            if (el.dataset.lksB) paintBuilders();
        });
        b.addEventListener('keydown', e => {
            const el = e.target;
            if (el.matches('[data-lks-renin]')) { if (e.key === 'Enter') { e.preventDefault(); renameDone(el.dataset.lksRenin, el.value); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); refresh(); } }
            if (el.matches('[data-lks-stname]') && e.key === 'Enter') { e.preventDefault(); q('[data-lks-stsave]').click(); }
        });
        b.addEventListener('click', e => {
            if (e.target.closest('[data-lks-demo], .lks-bprev')) { e.preventDefault(); return; }
            const x = e.target.closest('button'); if (!x || !b.contains(x)) return;
            const d = x.dataset, E = L(), s = S();
            if (d.lksTab) { T = d.lksTab === 'ext' ? 'ext' : 'int'; refresh(); return; }
            if ('lksPre' in d) {
                const before = snapshot();
                if (!d.lksPre) { s[T] = null; save(t('Liens remis comme aujourd’hui'), before); return; }
                s[T] = {...E.base(d.lksPre), v: side().v}; save(t('Tout prêt « {name} » choisi', {name: t(E.PRE[d.lksPre].n)}), before); return;
            }
            if (d.lksSet) { const [cat, k] = d.lksSet.split(':'); setSide({[cat]: k || null}); save(); return; }
            if (d.lksOpen) { const bl = q(`[data-lks-builder="${d.lksOpen}"]`); bl.hidden = !bl.hidden; if (!bl.hidden) { paintBuilders(); bl.scrollIntoView?.({block: 'nearest'}); } return; }
            if (d.lksKeep) {
                const cat = d.lksKeep, inp = q(`[data-lks-name="${cat}"]`), count = Object.keys(s.mine[cat]).length + 1;
                const n = (inp.value || '').trim() || (cat === 'ul' ? t('Mon trait {n}', {n: count}) : t('Mon cadre {n}', {n: count}));
                const id = newId(); s.mine[cat][id] = {n, cust: cat === 'ul' ? ub() : bb()}; setSide({[cat]: id}); inp.value = '';
                save(cat === 'ul' ? t('Trait « {name} » gardé et choisi', {name: n}) : t('Cadre « {name} » gardé et choisi', {name: n})); return;
            }
            if ('lksStopen' in d) { const r = q('[data-lks-saverow]'); r.hidden = !r.hidden; if (!r.hidden) { const i = q('[data-lks-stname]'); i.value = t('Mon style {n}', {n: Object.keys(s.mine.st).length + 1}); i.focus(); i.select(); } return; }
            if ('lksStsave' in d) {
                const n = (q('[data-lks-stname]').value || '').trim() || t('Mon style {n}', {n: Object.keys(s.mine.st).length + 1});
                s.mine.st[newId()] = {n, t: T, s: {...side()}}; q('[data-lks-saverow]').hidden = true; save(t('« {name} » ajouté à Mes styles', {name: n})); return;
            }
            if (d.lksUse) { const [cat, k] = d.lksUse.split(':'); const before = snapshot(); if (cat === 'st') { const m = s.mine.st[k]; if (m) { s[T] = {...m.s}; save(t('Style « {name} » choisi', {name: m.n}), before); } } else { setSide({[cat]: k}); save(); } return; }
            if (d.lksRen) { const [cat, k] = d.lksRen.split(':'); const c = q(`[data-lks-chip="${cat}:${k}"]`), m = s.mine[cat][k]; if (!c || !m) return;
                c.innerHTML = `<input type="text" maxlength="40" data-lks-renin="${cat}:${k}" value="${esc(m.n)}" aria-label="${esc(t('Nouveau nom'))}"><button type="button" class="lks-chip-b" data-lks-renok="${cat}:${k}" title="${esc(t('Garder ce nom'))}">✓</button>`;
                const i = c.querySelector('input'); i.focus(); i.select(); return; }
            if (d.lksRenok) { renameDone(d.lksRenok, q(`[data-lks-renin="${d.lksRenok}"]`)?.value); return; }
            if (d.lksDel) {
                const [cat, k] = d.lksDel.split(':'), m = s.mine[cat][k]; if (!m) return;
                const before = snapshot(); delete s.mine[cat][k];
                if (cat !== 'st') ['int', 'ext'].forEach(sd => { if (s[sd] && s[sd][cat] === k) s[sd][cat] = null; });
                save(t('« {name} » supprimé', {name: m.n}), before); return;
            }
            if (d.lksReset) {
                const k = d.lksReset, before = snapshot();
                const patch = k === 'text' ? {b: null, i: null, caps: null} : k === 'ico' ? {ico: null, ip: null, isz: null, igap: null, ihov: null} : {[k]: null};
                setSide(patch); save(t('Remis comme l’app'), before); return;
            }
            if ('lksResetall' in d) { const before = snapshot(); s.int = null; s.ext = null; save(t('Style des liens remis par défaut'), before); return; }
            if ('lksPick' in d) { pickIcon(x); return; }
            if (d.lksE) { setSide({ico: d.lksE, ip: !side().ip || side().ip === 'none' ? 'after' : side().ip}); save(); }
        });
    }
    function renameDone(ref, v) {
        const [cat, k] = String(ref || '').split(':'), s = S(), m = s.mine[cat]?.[k]; if (!m) return;
        const n = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!n || n === m.n) { refresh(); return; }
        const before = snapshot(); m.n = n; save(t('Renommé en « {name} »', {name: n}), before);
    }
    function mount() {
        const b = box(); if (!b) return;
        if (ro()) { b.remove(); return; }
        st = L().read();
        bind(b); refresh(); paintBuilders();
        UI().scan?.(b);
    }

    /* ═════ Branchements ═════ */
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => { mount(); L()?.apply(); });
    ext.liensStyle = {refresh: () => { st = null; refresh(); }, panelHtml, mount};
    // le défaut du site (posé au démarrage, après ce fichier), « 💾 Réglages enregistrés » : la feuille suit le réglage
    const again = () => { try { L()?.apply(); } catch (_) {} };
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    let tries = 0;
    const iv = setInterval(() => { again(); if (++tries > 40 || A().state?.bootstrap) { clearInterval(iv); setTimeout(again, 300); } }, 250);
})();
