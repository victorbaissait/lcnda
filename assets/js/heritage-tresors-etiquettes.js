/**
 * ✨ Trésors — 🏷 « Mes étiquettes » (maquette validée : docs/design/tresors-etiquettes.html).
 *  Le badge automatique « NOUVEAU » est parti ; à la place, chacun pose SA propre étiquette sur les cartes qu'il veut :
 *  un mot ou une phrase (40 lettres au plus), sa couleur (pastilles + « Autre couleur… » : UI.colorField), sa taille, sa place
 *  (en haut à gauche / à droite, en bas à gauche / à droite, bandeau, en coin en biais) et, dans « ⚙️ Réglages avancés ▸ »,
 *  la police (celles de l'ordinateur : rien n'est téléchargé), la couleur du texte, les majuscules, le trait (plein, tirets, points,
 *  double, aucun, ou « 🖌 Plus de traits… » : le choix des 🖌 Cadres, ext.cadres.pickTrait), son épaisseur, les coins et l'ombre.
 *  - Où : ✨ Trésors → ⋯ → « 🏷 Mes étiquettes… » (aperçu en direct, puis « Mes étiquettes » : nombre de cartes, ✎ ⧉ 🗑) ;
 *    et le ⋯ / clic droit d'une carte → « 🏷 Étiquette ▸ » (les étiquettes, « ＋ Nouvelle… », « Retirer »).
 *  - Mettre sur : les cartes choisies, tout un dossier, ou tous les trésors (aussi les « 🪄 Mes trésors », clés mt-<id>,
 *    qui gardent leur « À MOI »). Une carte porte une étiquette à la fois.
 *  - Gardé dans localStorage « genealogie-tresors-accueil » (champ labels, validé par heritage-tresors-t2-accueil.js : cleanLabels).
 *  - Chaque geste qui change ou efface se rattrape avec « ↶ Annuler » (undoToast) ; jamais confirm(), prompt() ni alert().
 *  - En consultation (kiosque, invité du réseau, base en lecture seule) : les étiquettes se voient, rien ne se change.
 *  - Le texte est toujours posé en textContent (aucun HTML ne passe).
 *  - Pas de « 📐 Améliorer dans l'atelier de mise en page » : les autres panneaux de l'accueil des Trésors ne l'ont pas
 *    (c'est un réglage de l'écran, pas une page à imprimer).
 * API : LCNDA_EXT.tresorEtiquettes = {open, paint, labels, assign, unassign, remove, node, POS, SIZES, FONTS}
 * Essai : tests/test-tresors-etiquettes.js
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const ACC = () => ext.tresorAccueil;
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const fOf = k => (ext.tresorFeatures || []).find(f => f.key === k);
    const okKey = k => typeof k === 'string' && /^[\w-]{1,60}$/.test(k);
    const TRAIT_RE = /^(?:perso:)?[a-z0-9]{1,24}$/;
    const MAX_DEFS = 60, MAX_TEXT = 40;

    /* ═════════ Les choix (avec, quand ça compte, « ✓ avantage · ✗ inconvénient ») ═════════ */
    const COLORS = [['#c2255c', 'Framboise'], ['#e03131', 'Rouge'], ['#f08c00', 'Orange'], ['#2f9e44', 'Vert'], ['#1971c2', 'Bleu'], ['#7048e8', 'Violet'], ['#080808', 'Noir'], ['#f8f9fa', 'Blanc']];
    const SIZES = [['s', 'Petite', '✓ discrète · ✗ moins lisible de loin'], ['m', SENS('Moyenne', 'medium'), ''], ['l', 'Grande', '✓ se lit de loin · ✗ un texte long est coupé (…)']];
    const POS = [['tl', '↖ En haut à gauche', '✓ se lit en premier · ✗ dépasse un peu au-dessus de la carte'], ['diag', '◢ En coin, en biais', '✓ se voit de loin · ✗ texte court seulement'],
        ['tr', '↗ En haut à droite', '✓ discrète · ✗ dépasse un peu au-dessus de la carte'], ['bl', '↙ En bas à gauche', '✓ ne cache pas le titre · ✗ se remarque moins'],
        ['band', '▬ Bandeau', '✓ toute la largeur · ✗ cache le bas de la description'], ['br', '↘ En bas à droite', '✓ ne cache pas le titre · ✗ se remarque moins']];
    const FONTS = [['', 'Celle de l’app', '', ''], ['serif', 'Classique (avec empattements)', 'Georgia,"Times New Roman",serif', ''], ['mono', 'Machine à écrire', '"Courier New",Courier,monospace', '✓ air ancien · ✗ plus large'],
        ['hand', 'Écriture à la main', '"Brush Script MT","Segoe Script","Comic Sans MS",cursive', '✓ chaleureuse · ✗ moins lisible en petit'], ['poster', 'Affiche (grasse)', 'Impact,"Arial Black",sans-serif', '✓ très visible · ✗ prend plus de place']];
    const FGS = [['auto', 'Automatique (lisible)', '✓ toujours lisible, quelle que soit la couleur'], ['white', 'Blanc', '✗ illisible sur une couleur claire'], ['black', 'Noir', '✗ illisible sur une couleur foncée']];
    const TRAITS = [['solid', '━ Plein'], ['dashed', '┅ Tirets'], ['dotted', '⋯ Points'], ['double', '═ Double'], ['none', 'Aucun']];
    const BWS = [[1, 'Fine'], [2, 'Normale'], [3, 'Épaisse']];
    const RADS = [[0, 'Carrés'], [6, 'Arrondis'], [20, 'Pilule']];
    const SHADOWS = [['none', 'Aucune', ''], ['blue', 'Décalée bleue (comme l’app)', '✓ comme le reste de l’app · ✗ un peu chargé sur les petites cartes']];
    const CAPS_PC = '✓ se remarque · ✗ prend plus de place';
    const DRAWN_PC = '✓ décoratif · ✗ plus épais (4 px au moins)';
    const blankDef = () => ({id: '', text: '', color: '#c2255c', size: 'm', pos: 'tl', font: '', fg: 'auto', caps: false, trait: 'solid', bw: 2, rad: 0, sh: 'blue'});

    /* ═════════ Les données ═════════ */
    const labels = () => { const l = ACC()?.prefs?.().labels; return l ? {defs: l.defs.map(d => ({...d})), on: {...l.on}} : {defs: [], on: {}}; };
    const raw = () => { try { return localStorage.getItem(ACC().KEY); } catch (_) { return null; } };
    const putRaw = v => { try { if (v == null) localStorage.removeItem(ACC().KEY); else localStorage.setItem(ACC().KEY, v); } catch (_) {} };
    const refresh = () => { ext.tresors?.refreshMine?.(); if (dlg?.isConnected) dlg._paintList?.(); };
    /** change les étiquettes (fn reçoit {defs, on}) ; msg : le message avec « ↶ Annuler » */
    function write(fn, msg) {
        if (ro() || !ACC()) return false;
        const before = raw(), p = ACC().prefs(), lb = p.labels ? {defs: p.labels.defs.map(d => ({...d})), on: {...p.labels.on}} : {defs: [], on: {}};
        fn(lb); p.labels = lb; ACC().save(p); refresh();
        if (msg) A().undoToast?.(msg, {undo: () => { putRaw(before); refresh(); }});
        return true;
    }
    const newId = () => 'l' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
    const cleanText = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
    const countOf = (lb, id) => Object.values(lb.on).filter(x => x === id).length;
    const nTr = n => (A().plural ? A().plural(n, 'trésor') : `${n} ${i18n(n > 1 ? 'trésors' : 'trésor')}`);
    const titleOf = k => { const f = fOf(k); return f ? i18n(f.title) : k; };

    /* ═════════ Le dessin d'une étiquette (DOM + textContent : rien d'écrit en HTML) ═════════ */
    const lum = h => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
    const fgOf = d => (d.fg === 'white' ? '#ffffff' : d.fg === 'black' ? '#080808' : lum(d.color) > 150 ? '#080808' : '#ffffff');
    const isDrawn = t => !!t && !TRAITS.some(x => x[0] === t) && TRAIT_RE.test(t);
    function traitName(t) {
        const C = ext.cadres; if (!isDrawn(t) || !C) return '';
        if (/^perso:/.test(t)) { try { const x = C.traits?.get?.(t); return x ? String(x.nom || '') || i18n('Mon trait') : ''; } catch (_) { return ''; } }
        const x = (C.DRAWN || []).find(y => y.k === t); return x ? i18n(x.label) : '';
    }
    /** l'élément d'une étiquette ; chip : sans place sur une carte (la liste « Mes étiquettes », le menu) */
    function node(d, {chip = false} = {}) {
        const s = document.createElement('span');
        s.className = chip ? `t2et t2et-chip t2et-${d.size}` : `t2et t2et-${d.pos} t2et-${d.size}`;
        s.dataset.t2et = d.id || '';
        s.textContent = d.text || '…'; s.title = d.text || '';
        const st = s.style;
        st.setProperty('--t2et-bg', d.color); st.setProperty('--t2et-fg', fgOf(d));
        const font = FONTS.find(x => x[0] === d.font)?.[2]; if (font) st.fontFamily = font;
        if (d.caps) st.textTransform = 'uppercase';
        if (d.trait === 'none') st.border = '0';
        else if (isDrawn(d.trait)) {
            let bi = ''; try { bi = String(ext.cadres?.drawnCss?.(d.trait, '#080808') || ''); } catch (_) {}
            st.border = `${bi ? Math.max(4, d.bw * 2) : d.bw}px solid #080808`; if (bi) st.borderImage = bi;
        } else st.border = `${d.trait === 'double' ? Math.max(3, d.bw) : d.bw}px ${d.trait} #080808`;
        st.borderRadius = `${d.rad}px`;
        st.boxShadow = d.sh === 'blue' ? '2px 2px 0 var(--blue, #0066cc)' : 'none';
        if (!chip && d.pos === 'diag') { const w = document.createElement('span'); w.className = 't2et-clip'; w.appendChild(s); return w; }
        return s;
    }
    /** pose les étiquettes sur les cartes de l'accueil (appelé par heritage-tresors-t2-accueil.js, enhance) */
    function paint(root, p = ACC()?.prefs?.()) {
        if (!root) return;
        root.querySelectorAll('[data-tr-cell] > .t2et, [data-tr-cell] > .t2et-clip').forEach(x => x.remove());
        root.querySelectorAll('[data-tr-cell].has-t2et').forEach(c => { c.className = c.className.replace(/\s*has-t2et(-\w+)?/g, ''); });
        const lb = p?.labels; if (!lb) return;
        const byId = new Map(lb.defs.map(d => [d.id, d]));
        root.querySelectorAll('[data-tr-cell]').forEach(c => { const d = byId.get(lb.on[c.dataset.trCell]); if (!d) return; c.appendChild(node(d)); c.classList.add('has-t2et', `has-t2et-${d.pos}`); });
    }

    /* ═════════ Poser, retirer, effacer ═════════ */
    function assign(keys, id) {
        const lb = labels(), d = lb.defs.find(x => x.id === id), ks = keys.filter(okKey); if (!d || !ks.length) return false;
        return write(l => { ks.forEach(k => { l.on[k] = id; }); }, ks.length === 1 ? i18n('🏷 « {label} » posée sur « {title} ».', {label: d.text, title: titleOf(ks[0])}) : i18n('🏷 « {label} » posée sur {n}.', {label: d.text, n: nTr(ks.length)}));
    }
    function unassign(k) {
        const lb = labels(), d = lb.defs.find(x => x.id === lb.on[k]); if (!d) return false;
        return write(l => { delete l.on[k]; }, i18n('Étiquette « {label} » retirée de « {title} ».', {label: d.text, title: titleOf(k)}));
    }
    function remove(id) {
        const lb = labels(), d = lb.defs.find(x => x.id === id); if (!d) return false;
        const n = countOf(lb, id);
        return write(l => { l.defs = l.defs.filter(x => x.id !== id); Object.keys(l.on).forEach(k => { if (l.on[k] === id) delete l.on[k]; }); },
            n ? i18n('Étiquette « {label} » supprimée (et retirée de {n}).', {label: d.text, n: nTr(n)}) : i18n('Étiquette « {label} » supprimée.', {label: d.text}));
    }
    function duplicate(id) {
        const lb = labels(), d = lb.defs.find(x => x.id === id); if (!d) return false;
        if (lb.defs.length >= MAX_DEFS) { A().toast?.(i18n('{n} étiquettes au plus.', {n: String(MAX_DEFS)}), 'error'); return false; }
        const c = {...d, id: newId(), text: cleanText(i18n('{label} (copie)', {label: d.text}))};
        return write(l => { l.defs.splice(l.defs.findIndex(x => x.id === id) + 1, 0, c); }, i18n('Étiquette « {label} » dupliquée.', {label: d.text}));
    }

    /* ═════════ Le ⋯ / clic droit d'une carte : « 🏷 Étiquette ▸ » ═════════ */
    (ext.tresorCardMenuItems = ext.tresorCardMenuItems || []).push((k, f, o) => {
        if (o?.ro || ro() || !ACC() || !okKey(k)) return [];
        const lb = labels(), cur = lb.defs.find(x => x.id === lb.on[k]);
        return [{key: 'etiquette', icon: '🏷', label: i18n('Étiquette ▸'), help: cur ? i18n('En ce moment : « {label} »', {label: cur.text}) : i18n('Un mot ou une phrase sur la carte'), run: () => cardMenu(k)}];
    });
    function cardMenu(k) {
        const U = UI(); if (!U.menuAt || ro()) return;
        const anchor = document.querySelector(`#workspace [data-tr-hub] [data-tr-more="${CSS.escape(k)}"]`) || document.querySelector(`#workspace [data-tr-hub] [data-tr-cell="${CSS.escape(k)}"]`);
        const lb = labels(), curId = lb.on[k];
        const items = [...lb.defs.map(d => ({icon: d.id === curId ? '✓' : '🏷', label: d.text, run: () => { if (d.id !== curId) assign([k], d.id); }})),
            ...(lb.defs.length ? ['-'] : []), {icon: '＋', label: i18n('Nouvelle…'), help: i18n('Une étiquette à toi, pour cette carte'), run: () => open({keys: [k]})},
            ...(curId ? [{icon: '✕', label: i18n('Retirer'), danger: true, run: () => unassign(k)}] : [])];
        U.menuAt(anchor || {x: Math.round(innerWidth / 2), y: Math.round(innerHeight / 3)}, items, {title: `🏷 ${titleOf(k)}`, id: 'tresors:etiquette', reorder: false});
    }

    /* ═════════ Le panneau « 🏷 Mes étiquettes » ═════════ */
    let dlg = null;
    /** les dossiers de l'accueil ([nom, clés]) : ceux de la page dessinée (heritage-tresors-t2-accueil.js, __t2folders) */
    const folderList = () => (document.querySelector('#workspace [data-tr-hub]')?.__t2folders || []).filter(x => x[0] && x[1].length);
    const seg = (name, items, val) => `<div class="t2-seg t2et-seg" role="group" data-t2et-seg="${name}">${items.map(([v, l]) => `<button type="button" data-v="${esc(String(v))}" aria-pressed="${String(v) === String(val)}">${esc(i18n(l))}</button>`).join('')}</div>`;
    const selHtml = (name, items, val, label) => `<label class="t2et-f"><span>${esc(i18n(label))}</span><select data-t2et-sel="${name}">${items.map(([v, l]) => `<option value="${esc(String(v))}"${String(v) === String(val) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`;
    const pc = name => `<p class="t2et-pc" data-t2et-pc="${name}"></p>`;
    const pcHtml = s => { if (!s) return ''; const [y, n] = String(i18n(s)).split(' · '); return `${y ? `<span class="is-y">${esc(y)}</span>` : ''}${n ? ` · <span class="is-n">${esc(n)}</span>` : ''}`; };

    function open(o = {}) {
        if (ro() || !ACC()) return null;
        if (dlg?.open) dlg.close();
        const L0 = labels();
        let editing = o.edit && L0.defs.some(d => d.id === o.edit) ? o.edit : '';
        let cur = editing ? {...L0.defs.find(d => d.id === editing)} : blankDef();
        let target = editing ? 'keep' : 'sel', folder = '';
        const chosen = new Set((o.keys || []).filter(okKey));
        const feats = [...(ext.tresorFeatures || [])].filter(f => okKey(f.key)).sort((a, b) => i18n(a.title).localeCompare(i18n(b.title), 'fr'));
        const d0 = document.createElement('dialog'); dlg = d0; d0.className = 'modal t2et-dlg'; d0.setAttribute('aria-label', i18n('🏷 Mes étiquettes'));
        const prevKey = () => [...chosen][0] || feats[0]?.key || '';
        d0.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(i18n('TRÉSORS'))}</span><h2>${esc(i18n('🏷 Mes étiquettes'))}</h2><small>${esc(i18n('Un mot ou une phrase sur les cartes, à ta façon.'))}</small></div><button type="button" class="icon-button" data-t2et-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="t2et-body">
              <div class="t2et-prevbox" aria-label="${esc(i18n('Aperçu'))}"><span class="t2et-prevlab">${esc(i18n('Aperçu en direct'))}</span><div class="t2et-prevgrid"><div class="h-tr-cell t2et-prevcell" data-t2et-prev></div></div></div>
              <div class="t2et-form">
                <h3 data-t2et-formt></h3>
                <label class="t2et-f"><span>${esc(i18n('Le mot ou la phrase'))} <small>${esc(i18n('({n} lettres au plus)', {n: String(MAX_TEXT)}))}</small></span><input type="text" data-t2et-text maxlength="${MAX_TEXT}" placeholder="${esc(i18n('ex. À montrer à Mamie'))}" autocomplete="off"></label>
                <div class="t2et-f"><span>${esc(i18n('Couleur'))}</span><div class="t2et-sw" data-t2et-sw>${COLORS.map(([c, n]) => `<button type="button" data-t2et-col="${c}" style="background:${c}" aria-label="${esc(i18n(n))}" title="${esc(i18n(n))}" aria-pressed="false"></button>`).join('')}<span class="t2et-other" data-t2et-other title="${esc(i18n('Autre couleur…'))}"></span></div></div>
                <div class="t2et-f"><span>${esc(i18n('Taille'))}</span>${seg('size', SIZES, cur.size)}${pc('size')}</div>
                <div class="t2et-f"><span>${esc(i18n('Où sur la carte'))}</span>${seg('pos', POS, cur.pos).replace('t2-seg t2et-seg', 't2-seg t2et-seg t2et-pos')}${pc('pos')}</div>
                <details class="t2et-adv" data-t2et-adv><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><div class="t2et-advbody">
                  ${selHtml('font', FONTS, cur.font, 'Police')}${pc('font')}
                  <div class="t2et-two">${selHtml('fg', FGS, cur.fg, 'Couleur du texte')}<label class="t2et-f t2et-ck"><input type="checkbox" data-t2et-caps> <span>${esc(i18n('TOUT EN MAJUSCULES'))}</span></label></div>${pc('fg')}${pc('caps')}
                  <div class="t2et-f"><span>${esc(i18n('Le trait autour'))}</span><div class="t2et-traitrow">${seg('trait', TRAITS, cur.trait)}${ext.cadres?.pickTrait ? `<button type="button" class="button small secondary" data-t2et-more>${esc(i18n('🖌 Plus de traits…'))}</button>` : ''}<span class="t2et-traitname" data-t2et-traitname></span></div>${pc('trait')}</div>
                  <div class="t2et-two">${selHtml('bw', BWS, cur.bw, 'Épaisseur du trait')}${selHtml('rad', RADS, cur.rad, 'Coins')}</div>
                  ${selHtml('sh', SHADOWS, cur.sh, 'Ombre')}${pc('sh')}
                </div></details>
                <div class="t2et-f"><span>${esc(i18n('Mettre sur'))}</span><div data-t2et-onseg></div></div>
                <div class="t2et-target" data-t2et-target></div>
                <p class="t2et-status" data-t2et-status aria-live="polite"></p>
                <div class="t2et-acts"><button type="button" class="button" data-t2et-save></button><button type="button" class="button secondary" data-t2et-new hidden>${esc(i18n('＋ Nouvelle étiquette'))}</button></div>
              </div>
              <section class="t2et-mine"><h3>${esc(i18n('Mes étiquettes'))}</h3><ul class="t2et-list" data-t2et-list></ul>
                <p class="t2et-note">${esc(i18n('Supprimer une étiquette se rattrape avec « ↶ Annuler ». En consultation, les étiquettes se voient, rien ne se change.'))}</p></section>
            </div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-t2et-x>${esc(i18n('Fermer'))}</button></div></form>`;
        document.body.appendChild(d0);
        const $ = s => d0.querySelector(s), status = $('[data-t2et-status]');
        // « Autre couleur… » : le sélecteur de couleur de l'app (UI.colorField), jamais l'input du système
        let cf = null;
        if (UI().colorField) { cf = UI().colorField({value: cur.color, allowNone: false, compact: true}); cf.setAttribute('aria-label', i18n('Autre couleur…')); $('[data-t2et-other]').appendChild(cf);
            const fromCf = () => { const v = String(cf.input.value || ''); if (/^#[0-9a-f]{6}$/i.test(v) && v.toLowerCase() !== cur.color) { cur.color = v.toLowerCase(); upd(); } };
            cf.input.addEventListener('input', fromCf); cf.input.addEventListener('change', fromCf); }
        const setTarget = () => {
            const opts = [['sel', 'Les cartes choisies'], ['folder', 'Tout un dossier…'], ['all', 'Tous les trésors'], ['keep', editing ? 'Sans changer les cartes' : 'Nulle part pour l’instant']];
            $('[data-t2et-onseg]').innerHTML = seg('on', opts, target);
            const box = $('[data-t2et-target]'), fl = folderList();
            if (target === 'sel') box.innerHTML = `<div class="t2et-pickh"><input type="search" data-t2et-q placeholder="${esc(i18n('Chercher un trésor…'))}" aria-label="${esc(i18n('Chercher un trésor'))}" autocomplete="off"><span class="t2et-n" data-t2et-n></span></div>
                <ul class="t2et-cards" data-t2et-cards>${feats.map(f => `<li data-w="${esc(fold(`${i18n(f.title)} ${f.title}`))}"><label><input type="checkbox" data-t2et-k="${esc(f.key)}"${chosen.has(f.key) ? ' checked' : ''}> <span aria-hidden="true">${esc(f.icon)}</span> ${esc(i18n(f.title))}${f.mine ? ` <small class="t2et-mine-tag">${esc(i18n('À MOI'))}</small>` : ''}</label></li>`).join('')}</ul>`;
            else if (target === 'folder') { if (!fl.some(x => x[0] === folder)) folder = fl[0]?.[0] || '';
                box.innerHTML = fl.length ? `<label class="t2et-f"><span>${esc(i18n('Le dossier'))}</span><select data-t2et-folder>${fl.map(([n, ks]) => `<option value="${esc(n)}"${n === folder ? ' selected' : ''}>${esc(n)} (${esc(nTr(ks.length))})</option>`).join('')}</select></label>`
                    : `<p class="t2et-note">${esc(i18n('Aucun dossier pour l’instant : ⚙️ Réglages des Trésors pour en créer.'))}</p>`; }
            else if (target === 'all') box.innerHTML = `<p class="t2et-note">${esc(i18n('Toutes les cartes ({n}) : celles qui avaient une autre étiquette prennent celle-ci.', {n: String(feats.length)}))}</p>`;
            else box.innerHTML = '';
            paintN();
        };
        const paintN = () => { const n = $('[data-t2et-n]'); if (n) n.textContent = chosen.size ? i18n('{n} choisi(s)', {n: String(chosen.size)}) : ''; };
        /** tout ce qui suit le réglage en cours : l'aperçu, les boutons enfoncés, les « ✓ · ✗ », le bouton Enregistrer */
        function upd() {
            const f = fOf(prevKey()), cell = $('[data-t2et-prev]');
            cell.innerHTML = `<div class="h-tr-card t2et-prevcard"><span class="h-tr-ic" aria-hidden="true">${esc(f?.icon || '✨')}</span><b>${esc(f ? i18n(f.title) : i18n('Un trésor'))}</b><small>${esc(f ? i18n(f.desc) : '')}</small></div><span class="h-tr-more t2et-fake" aria-hidden="true">⋯</span><span class="h-tr-fav t2et-fake" aria-hidden="true">☆</span>`;
            cell.appendChild(node({...cur, text: cleanText($('[data-t2et-text]').value) || i18n('ex. À montrer à Mamie')}));
            d0.querySelectorAll('[data-t2et-seg]').forEach(g => { const k = g.dataset.t2etSeg, v = k === 'on' ? target : cur[k]; g.querySelectorAll('button[data-v]').forEach(b => b.setAttribute('aria-pressed', String(String(v) === b.dataset.v))); });
            d0.querySelectorAll('[data-t2et-col]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t2etCol === cur.color)));
            const more = $('[data-t2et-more]'); if (more) more.setAttribute('aria-pressed', String(isDrawn(cur.trait)));
            $('[data-t2et-traitname]').textContent = isDrawn(cur.trait) ? (traitName(cur.trait) || i18n('Trait dessiné')) : '';
            const set = (k, s) => { const e = $(`[data-t2et-pc="${k}"]`); if (e) { e.innerHTML = pcHtml(s); e.hidden = !s; } };
            set('size', SIZES.find(x => x[0] === cur.size)?.[2]); set('pos', POS.find(x => x[0] === cur.pos)?.[2]); set('font', FONTS.find(x => x[0] === cur.font)?.[3]);
            set('fg', FGS.find(x => x[0] === cur.fg)?.[2]); set('caps', cur.caps ? CAPS_PC : ''); set('trait', isDrawn(cur.trait) ? DRAWN_PC : ''); set('sh', SHADOWS.find(x => x[0] === cur.sh)?.[2]);
            const t = cleanText($('[data-t2et-text]').value);
            $('[data-t2et-save]').textContent = editing ? i18n('✓ Enregistrer les changements de « {label} »', {label: t || '…'}) : i18n('✓ Enregistrer « {label} »', {label: t || '…'});
            $('[data-t2et-formt]').textContent = editing ? i18n('✎ Modifier une étiquette') : i18n('🏷 Créer une étiquette');
            $('[data-t2et-new]').hidden = !editing;
            if (cf && cf.input.value !== cur.color && /^#[0-9a-f]{6}$/i.test(cur.color)) cf.value = cur.color;
        }
        function load(def) {
            cur = def ? {...def} : blankDef(); editing = def ? def.id : ''; target = editing ? 'keep' : 'sel';
            $('[data-t2et-text]').value = cur.text;
            ['font', 'fg', 'bw', 'rad', 'sh'].forEach(k => { const s = $(`[data-t2et-sel="${k}"]`); if (s) s.value = String(cur[k]); });
            $('[data-t2et-caps]').checked = !!cur.caps;
            status.textContent = ''; status.classList.remove('is-err');
            setTarget(); upd();
        }
        d0._paintList = () => {
            const lb = labels(), ul = $('[data-t2et-list]'); ul.replaceChildren();
            if (!lb.defs.length) { const li = document.createElement('li'); li.className = 't2et-empty'; li.textContent = i18n('Aucune étiquette pour l’instant.'); ul.appendChild(li); return; }
            lb.defs.forEach(d => {
                const li = document.createElement('li'); li.dataset.t2etRow = d.id; if (d.id === editing) li.classList.add('is-edit');
                const chip = document.createElement('span'); chip.className = 't2et-chiphost'; chip.appendChild(node(d, {chip: true}));
                const n = document.createElement('span'); n.className = 't2et-cnt'; n.textContent = nTr(countOf(lb, d.id));
                li.append(chip, n);
                li.insertAdjacentHTML('beforeend', `<span class="t2et-rowacts"><button type="button" class="t2l-mini" data-t2et-edit title="${esc(i18n('Modifier'))}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="t2l-mini" data-t2et-dup title="${esc(i18n('Dupliquer'))}" aria-label="${esc(i18n('Dupliquer'))}">⧉</button><button type="button" class="t2l-mini" data-t2et-del title="${esc(i18n('Supprimer'))}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span>`);
                ul.appendChild(li);
            });
        };
        function save() {
            const inp = $('[data-t2et-text]'), text = cleanText(inp.value);
            const err = (m, el) => { status.textContent = m; status.classList.add('is-err'); if (el && UI().fail) UI().fail(el, m); else el?.focus?.(); return false; };
            status.classList.remove('is-err'); status.textContent = '';
            if (!text) return err(i18n('Écris un mot ou une phrase.'), inp);
            const lb = labels();
            if (!editing && lb.defs.length >= MAX_DEFS) return err(i18n('{n} étiquettes au plus.', {n: String(MAX_DEFS)}));
            const fl = folderList();
            const keys = target === 'sel' ? [...chosen] : target === 'folder' ? (fl.find(x => x[0] === folder)?.[1] || []) : target === 'all' ? feats.map(f => f.key) : [];
            if (target === 'sel' && !keys.length) return err(i18n('Coche au moins une carte (ou choisis « Nulle part pour l’instant »).'), $('[data-t2et-q]'));
            if (target === 'folder' && !keys.length) return err(i18n('Choisis un dossier.'));
            const id = editing || newId(), def = {...cur, id, text};
            const msg = editing ? (keys.length ? i18n('🏷 « {label} » changée, et posée sur {n}.', {label: text, n: nTr(keys.length)}) : i18n('🏷 Étiquette « {label} » changée.', {label: text}))
                : keys.length ? i18n('🏷 « {label} » posée sur {n}.', {label: text, n: nTr(keys.length)}) : i18n('🏷 Étiquette « {label} » créée.', {label: text});
            write(l => { const i = l.defs.findIndex(x => x.id === id); if (i >= 0) l.defs[i] = def; else l.defs.push(def); keys.forEach(k => { if (okKey(k)) l.on[k] = id; }); }, msg);
            chosen.clear(); load(null); d0._paintList();
            return true;
        }
        d0.addEventListener('input', e => {
            const t = e.target;
            if (t.matches('[data-t2et-text]')) { upd(); return; }
            if (t.matches('[data-t2et-q]')) { const w = fold(t.value).split(/\s+/).filter(Boolean); d0.querySelectorAll('[data-t2et-cards] li').forEach(li => { li.hidden = !w.every(x => li.dataset.w.includes(x)); }); }
        });
        d0.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-t2et-sel]')) { const k = t.dataset.t2etSel; cur[k] = ['bw', 'rad'].includes(k) ? Number(t.value) : t.value; upd(); return; }
            if (t.matches('[data-t2et-caps]')) { cur.caps = t.checked; upd(); return; }
            if (t.matches('[data-t2et-k]')) { if (t.checked) chosen.add(t.dataset.t2etK); else chosen.delete(t.dataset.t2etK); paintN(); upd(); return; }
            if (t.matches('[data-t2et-folder]')) { folder = t.value; }
        });
        d0.addEventListener('click', e => {
            const q = s => e.target.closest(s); let b;
            if (q('[data-t2et-x]')) { d0.close(); return; }
            if ((b = q('[data-t2et-col]'))) { cur.color = b.dataset.t2etCol; upd(); return; }
            if ((b = q('[data-t2et-seg] button[data-v]'))) { const k = b.closest('[data-t2et-seg]').dataset.t2etSeg, v = b.dataset.v;
                if (k === 'on') { target = v; setTarget(); upd(); return; }
                cur[k] = v; upd(); return; }
            if ((b = q('[data-t2et-more]'))) { ext.cadres?.pickTrait?.(b, {value: isDrawn(cur.trait) ? cur.trait : '', color: '#080808', title: i18n('Le trait autour de l’étiquette'), onPick: v => { if (!d0.isConnected || !TRAIT_RE.test(String(v || ''))) return; cur.trait = v; upd(); }}); return; }
            if (q('[data-t2et-save]')) { save(); return; }
            if (q('[data-t2et-new]')) { chosen.clear(); load(null); d0._paintList(); $('[data-t2et-text]').focus(); return; }
            const row = q('[data-t2et-row]'), id = row?.dataset.t2etRow;
            if (id && q('[data-t2et-edit]')) { const d = labels().defs.find(x => x.id === id); if (d) { load(d); d0._paintList(); $('[data-t2et-text]').focus(); } return; }
            if (id && q('[data-t2et-dup]')) { duplicate(id); return; }
            if (id && q('[data-t2et-del]')) { if (editing === id) load(null); remove(id); return; }
        });
        d0.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-t2et-text]')) { e.preventDefault(); save(); } });
        d0.addEventListener('close', () => { setTimeout(() => d0.remove(), 0); if (dlg === d0) dlg = null; });
        load(editing ? L0.defs.find(d => d.id === editing) : null);
        if (!editing && chosen.size) { target = 'sel'; setTarget(); upd(); }
        d0._paintList();
        d0.showModal(); $('[data-t2et-text]').focus();
        return d0;
    }

    ext.tresorEtiquettes = {open, paint, labels, assign, unassign, remove, duplicate, node, POS, SIZES, FONTS, COLORS};
    // l'accueil déjà dessiné avant l'arrivée de ce fichier : les étiquettes posées tout de suite
    const first = () => { const h = document.querySelector('#workspace > [data-tr-hub]'); if (h && h.__t2) paint(h); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', first, {once: true}); else first();
})();
