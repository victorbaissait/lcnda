/* LCNDA — 🔍 Chercher dans les listes à ranger (« Réorganiser cette barre », « Organiser », « Réordonner »… ; docs/UI.md « Chercher dans une liste à ranger »).
 *  Une seule recherche pour toutes les listes où l'on range, montre ou masque : elle se pose toute seule au-dessus de chaque liste connue (RULES, plus bas)
 *  dès qu'elle a 8 éléments. Une nouvelle liste : une ligne dans RULES, ou UI.reorderSearch(liste, {row, group, head}).
 *  - la case « 🔍 Chercher un élément » (UI.searchField, UI.listMatch : sans accents, plusieurs mots, dans n'importe quel ordre) reste collée en haut ;
 *  - « Tous / Affichés / Dans ⋯ / Masqués » avec leurs nombres, quand la liste a des états ;
 *  - elle ne fait que CACHER des lignes à l'écran (attribut data-lrs-out) : ni l'ordre, ni ce qui est montré ou masqué, ni la page (rien n'est déplacé).
 *    Ce qui est enregistré est donc le même avec ou sans recherche ; ↑ ↓ agissent sur l'ordre complet, le numéro est la vraie place ;
 *  - glisser est en pause pendant une recherche (on ne verrait pas entre quelles lignes on pose) : une phrase le dit ; ↑ ↓ et Alt + ↑ ↓ marchent ;
 *  - une ligne que l'on vient de changer reste là jusqu'à la prochaine recherche ; la liste redessinée garde le texte cherché et le curseur.
 *  Une liste à laisser tranquille : data-lrs-off (sur elle ou autour). Un texte de plus à chercher pour une ligne (si rien ne répond dans les noms) : data-lrs-text.
 *  Essais : tests/test-reorganiser-recherche.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const MIN = 8;

    /* ═════════ la logique seule (essayée dans Node) ═════════ */
    const foldChar = c => c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const memo = new Map(); // (une liste de 450 lignes est relue à chaque lettre tapée : le texte simplifié est gardé)
    const fold = v => { const s = String(v ?? ''); let f = memo.get(s); if (f === undefined) { f = /[^ -~]/.test(s) ? [...s].map(foldChar).join('') : s.toLowerCase(); if (memo.size > 4000) memo.clear(); memo.set(s, f); } return f; };
    const words = q => fold(q).split(/\s+/).filter(Boolean);
    const match = (q, ...hay) => { const s = fold(hay.flat(Infinity).join(' ')); return words(q).every(w => s.includes(w)); };
    /** les morceaux de « text » à surligner pour « q » : [[début, fin]…] dans le texte d'origine (accents compris), fusionnés */
    function spans(text, q) {
        const ws = words(q); if (!ws.length) return [];
        let s = '', at = 0; const map = []; // map[i] = place, dans le texte d'origine, du i-ième signe du texte simplifié
        for (const c of String(text ?? '')) { const f = foldChar(c); for (let i = 0; i < f.length; i++) map.push(at); s += f; at += c.length; }
        map.push(at);
        const out = [];
        ws.forEach(w => { for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + w.length)) out.push([map[i], map[i + w.length]]); });
        out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        return out.reduce((acc, r) => { const l = acc[acc.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else if (r[1] > r[0]) acc.push([...r]); return acc; }, []);
    }
    /** les lignes qui répondent à « q » : d'abord ce qui se lit (nom, groupe) ; si rien n'y répond, aussi les bulles d'aide (« more ») */
    const hits = (rows, q) => { if (!words(q).length) return rows.map(() => true); const h = rows.map(r => match(q, r.text || '')); return h.some(Boolean) ? h : rows.map(r => match(q, r.text || '', r.more || '')); };
    /** rows : [{key, text, more, state, kept}] ; f = {q, st} → [vrai / faux] : la ligne se voit-elle ? (rien d'autre : jamais l'ordre) */
    const filterRows = (rows, {q = '', st = ''} = {}) => { const h = hits(rows, q); return rows.map((r, i) => !!r.kept || (h[i] && (!st || r.state === st))); };
    const logic = {MIN, fold, words, match, spans, hits, filterRows};
    if (typeof module !== 'undefined' && module.exports) module.exports = logic;
    if (typeof document === 'undefined') return;

    const UI = root.LCNDA_UI = root.LCNDA_UI || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ les listes connues ═════════
     * root : la liste (la recherche se pose juste avant) ; row : une ligne ; group / head : un groupe et son titre ; flat : un titre posé entre les lignes.
     * L'ordre compte : une liste déjà prise par une règle (elle-même ou autour) ne l'est pas par les suivantes. */
    const RULES = [
        {id: 'fiche', root: '.fsed-list', row: '.fsed-brow', group: '.fsed-sec', head: '.fsed-secrow'},                       // Éditeurs : blocs d'une fiche, par section
        {id: 'fonds', root: '.tile-cat-list', row: '.order-row', group: '.tile-cat-block', head: '.tile-cat-header'},         // fonds de cartes, par catégorie
        {id: 'colonne', root: '.mt-rbody', row: '.dashboard-reorder-row', group: '.mt-rgroup', head: '.mt-rghead'},           // colonnes de gauche, onglets Données et Diagrammes
        {id: 'reordonner', root: '.dashboard-reorder-list', row: ':scope > li.dashboard-reorder-row:not(.is-group)', flat: ':scope > li.is-group'}, // « Réordonner », recherche, tableau de bord
        {id: 'ordre', root: '.order-list', row: ':scope > .order-row:not(.saved-item)'},                                      // barres, menus ⋯, en-tête, menu du haut, listes, cartes, graphiques, réglages
        {id: 'parties', root: '.h-book-order, .mp-list[data-mp-order]', row: ':scope > li'},                                  // livre de famille, livrets, onglet d'une commune, monographie
        {id: 'types', root: '.h-dk', row: 'li[data-dk-id]', group: '.h-dk-group', head: 'header'},                            // types de diagrammes
        {id: 'palette', root: '.vx-mpe', row: '.h-pet-layout > li', group: '.vx-mpe-g', head: '.vx-mpe-head'},                // éléments de la carte dessinée
        {id: 'outils', root: '.h-tbcfg-body', row: '.h-pet-layout > li:not([data-fam])', group: 'section:has(> .h-pet-layout)', head: 'h4'}, // barres d'outils (ateliers, montage)
        {id: 'disposition', root: '.h-pet-layout', row: ':scope > li:not([data-fam])', flat: ':scope > li[data-fam]'},        // outils de retouche, transcription, mobilier, fiche d'un animal
        {id: 'panneau', root: '.dgs-plist', row: ':scope > li'},                                                              // onglets d'une page, blocs d'une page, ensembles de diagrammes
        {id: 'artiste', root: '.ar-plist:not([data-p-list])', row: ':scope > .ar-fr, :scope > .ar-pr, :scope > li'},                             // profils (artiste, sport…) : parties, colonnes (le panneau des champs, data-p-list, a déjà sa recherche)
        {id: 'diagramme', root: '.h-dgr-list', row: ':scope > li'},                                                           // ce que montre un diagramme
        {id: 'champs', root: '.h-fr-list', row: '.h-fr-types > li.h-fr-row', group: '.h-fr-cat', head: '.h-fr-cathead'},      // types de champs
        {id: 'tableau', root: 'table.vl-table:has(tr[data-dp-row])', row: ':scope > tbody > tr'},                            // récapitulatif des données (la fiche d'un village a sa propre recherche, avec ses thèmes : heritage-more.js)
        {id: 'raccourcis', root: '.h-sc-rows', row: ':scope > li'},                                                           // raccourcis ☆
        {id: 'villes', root: '.lc-cr-edlist', row: ':scope > .lc-cr-edrow'},                                                  // carré 🕰 : mes villes
        {id: 'infos', root: '.lc-inf-items', row: ':scope > .lc-inf-row'},                                                    // barre d'infos
        {id: 'aller', root: '.av-order', row: ':scope > li'},                                                                 // « Aller vers »
        {id: 'simple', root: '.ms-tiles-set', row: ':scope > .ms-tile-row'},                                                  // mode simple : les gros boutons
        {id: 'export', root: '.ui-xp-list', row: ':scope > li'},                                                              // « Exporter » : les parties
        {id: 'reglages', root: '.h-cfg-list', row: ':scope > .h-cfg-row'},                                                    // colonnes d'une liste, Atelier de recherche
        {id: 'especes', root: '[data-pp-species]', row: ':scope > .h-pet-lrow'},                                              // Animaux : espèces
        {id: 'animal', root: '[data-pp-cfg]', row: '.h-pp-frow', group: '.h-pp-sec', head: ':scope > .h-pet-lrow'},           // Animaux : champs du formulaire, par partie
        {id: 'bulle', root: '.h-bl-fls, .td-fields, .enq-pr-list, .rt-cols', row: ':scope > li'},                             // bulle, arbre, rapport d'enquête, colonnes d'un rapport
        {id: 'adn', root: '[data-dna-order], [data-dna-cols]', row: ':scope > .h-dna-orow'},                                  // ADN : parties et colonnes
    ];
    const ALL = RULES.map(r => r.root).join(', ');
    const OFF = '[data-lrs-off]';

    /* ═════════ ce qu'une ligne dit ═════════ */
    const GRIP = '[class*="-grip"]:not(html)', NUM = '.order-number, .av-ord-n, .lc-cr-num'; // la poignée ⠿ (pas <html class="lc-grip-held">) et la place d'une ligne, quelle que soit la liste
    const NOT_TEXT = `button, select, option, kbd, textarea, ${NUM}, ${GRIP}, .segmented, .org-new, .ord-arrow, [data-lrs-skip], script, style`;
    const KEYS = ['orderKey', 'menuKey', 'fsedBlock', 'dgsRow', 'soRow', 'pbRow', 'k', 'okey', 'pfkey', 'fkey', 'f', 'ck', 'dgrId', 'frType', 'dpRow', 'vlRow', 'infKey', 'rk', 'dnoRow', 'dgoRow', 'dkId', 'it', 'sp', 'fieldRow', 'blFld', 'avO', 'xpKey', 'lk', 'pk', 'pfmSec'];
    const textNodes = el => { const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n => (n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : n.matches(NOT_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP));
        while (w.nextNode()) if (/\S/.test(w.currentNode.data)) out.push(w.currentNode); return out; };
    const flatText = t => t.join(' ').replace(/\s+/g, ' ').trim();
    /** ce qui se lit sur une ligne */
    const ownText = el => { if (!el) return ''; const t = textNodes(el).map(n => n.data); el.querySelectorAll('input:not([type]), input[type="text"]').forEach(x => t.push(x.value || x.placeholder)); return flatText(t); };
    /** ce que disent ses bulles d'aide */
    const hintText = el => flatText([el.title, el.dataset.lrsText || '', ...[...el.querySelectorAll(`[title]:not(button, ${GRIP})`)].map(x => x.title)]);
    const keyOf = (row, text) => { for (const k of KEYS) if (row.dataset[k]) return `${k}:${row.dataset[k]}`; return `t:${fold(text)}`; };
    const HID = ['is-hidden', 'is-hidden-row', 'is-off', 'off', 'is-fp-hidden'];
    const EYE = '[data-eye], [data-eye-k], [data-o-eye], [data-so-eye], [data-pb-eye], [data-dgs-eye], [data-fr-eye], [data-dgr-a="eye"], [data-act="eye"], [class*="-eye"]';
    /** l'état d'une ligne : 'shown' | 'menu' | 'hidden' | '' (elle n'en a pas) */
    function stateOf(row) {
        const seg = row.querySelector('[data-hh-st].is-active, [data-mc-st].is-active');
        if (seg) { const v = seg.dataset.hhSt || seg.dataset.mcSt; return v === 'hidden' ? 'hidden' : v === 'menu' || v === 'more' ? 'menu' : 'shown'; }
        const box = [...row.querySelectorAll('input[type="checkbox"]')].find(i => !i.closest('.segmented'));
        if (box) return (box.dataset.cfg === 'hidden' ? !box.checked : box.checked) ? 'shown' : 'hidden'; // (Atelier : la case dit « masquer »)
        if (HID.some(c => row.classList.contains(c))) return 'hidden';
        return row.classList.contains('has-visibility') || row.querySelector(EYE) ? 'shown' : '';
    }

    /* ═════════ une recherche posée sur une liste ═════════ */
    const live = new Set(), byRoot = new WeakMap();
    let gone = []; // les recherches dont la liste vient d'être redessinée : reprises par la nouvelle
    let lastFocus = null; // la dernière case où l'on a mis le curseur (une page redessinée l'enlève sans prévenir)
    document.addEventListener('focusin', e => { lastFocus = e.target; }, true);
    const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
    const paintMarks = () => { if (!HL) return; const rs = [...live].flatMap(c => c.marks); if (rs.length) CSS.highlights.set('lc-reorder', new Highlight(...rs)); else CSS.highlights.delete('lc-reorder'); document.documentElement.toggleAttribute('data-marks', CSS.highlights.size > 0); };
    const out = (el, on) => { if (el.hasAttribute('data-lrs-out') !== on) el.toggleAttribute('data-lrs-out', on); };
    const STUCK = '.modal-head, .ui-l6, .tool-strip'; // ce qui peut rester collé en haut, au-dessus de la case
    const solid = c => !!c && !/^rgba|\/|transparent/.test(c); // une couleur qui ne laisse rien voir derrière
    const scrollerOf = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') return p; } return document.scrollingElement; };
    /** ce qui défile vraiment (sur un téléphone, une page défile en entier ; derrière une fenêtre, la page ne bouge jamais) */
    const moverOf = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if ((/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) || p.tagName === 'DIALOG') return p; return document.scrollingElement; };
    const edges = sc => (sc === document.scrollingElement ? {top: 0, bottom: root.innerHeight} : sc.getBoundingClientRect());

    let pf = 0; const placeSoon = () => { if (live.size && !pf) pf = requestAnimationFrame(() => { pf = 0; live.forEach(c => { if (!c.bar.isConnected) return; c.place(); if (c.spot && c.touched?.isConnected) c.spot.y = c.touched.getBoundingClientRect().top; }); }); };

    class Search {
        constructor(list, o) {
            this.list = list; this.o = o; this.q = ''; this.st = ''; this.kept = new Set(); this.marks = []; this.opened = []; this.touched = null;
            this.build(); this.bind(list);
        }
        build() {
            const bar = this.bar = document.createElement('div');
            bar.className = 'lc-rs-bar no-print no-export'; bar.setAttribute('role', 'search'); bar.setAttribute('data-no-dirty', ''); bar.dataset.lrsBar = this.o.id || '';
            const label = this.o.label || T('Chercher un élément');
            bar.innerHTML = `<div class="lc-rs-line"><span class="lc-rs-field"></span><span class="lc-rs-count" role="status" aria-live="polite"></span></div><div class="lc-rs-states"></div>
                <p class="lc-rs-note muted" hidden>${esc(T('Glisser est en pause pendant la recherche. ↑ ↓ (ou Alt + ↑ ↓ sur ⠿) marchent : ils rangent dans l’ordre complet, le numéro est la vraie place.'))}</p>
                <div class="lc-rs-empty empty-line" hidden><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(T('Rien ne correspond dans cette liste.'))}</span> <button type="button" class="button small secondary" data-lrs-clear>${esc(T('Vider la recherche'))}</button></div>`;
            const sf = UI.searchField({placeholder: label, label: T('Chercher un élément dans cette liste'), delay: 60, onInput: v => this.set({q: v})});
            bar.querySelector('.lc-rs-field').appendChild(sf); this.input = sf.input; this.input.dataset.lrsQ = '';
            this.count = bar.querySelector('.lc-rs-count'); this.states = bar.querySelector('.lc-rs-states'); this.note = bar.querySelector('.lc-rs-note'); this.empty = bar.querySelector('.lc-rs-empty');
            // rien de cette barre ne compte comme un réglage changé (ni « à enregistrer », ni enregistrement tout seul, ni envoi de la fenêtre)
            bar.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.lrsSt !== undefined) this.set({st: b.dataset.lrsSt}); else if (b.hasAttribute('data-lrs-clear')) { this.clear(); this.input.focus(); } });
            ['input', 'change', 'search'].forEach(ev => bar.addEventListener(ev, e => e.stopPropagation()));
            bar.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === this.input) e.preventDefault(); });
        }
        bind(list) {
            this.mo?.disconnect(); this.list = list; byRoot.set(list, this); live.add(this);
            list.before(this.bar);
            const touch = e => { if (!this.active) return; const r = this.rowOf(e.target); if (!r || !e.target.closest('button, input, select, label')) return; const key = keyOf(r, ownText(r)); this.kept.add(key); this.touched = r; this.spot = {key, y: r.getBoundingClientRect().top, at: Date.now()}; if (e.type === 'change') queueMicrotask(() => this.apply()); };
            this.off?.(); const ls = ['click', 'change'].map(ev => [ev, touch]); ls.push(['change', () => queueMicrotask(() => this.apply())]);
            ls.forEach(([ev, fn]) => list.addEventListener(ev, fn, true)); this.off = () => ls.forEach(([ev, fn]) => list.removeEventListener(ev, fn, true));
            this.mo = new MutationObserver(() => { if (this.active || this.lit || this.spot) { this.apply(); this.hold(); return; } if (!this.soon) this.soon = requestAnimationFrame(() => { this.soon = 0; if (live.has(this)) this.apply(); }); }); /* (rien de cherché : une fois par image) */ this.mo.observe(list, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden']});
            const dlg = list.closest('dialog.modal'); if (dlg && !dlg.matches('.ar-dlg') && !list.closest('.ar-right, .ar-left')) dlg.classList.add('lc-rs-win'); // une seule barre de défilement (reorder-search.css)
            this.ro?.disconnect(); if (typeof ResizeObserver === 'function') { this.ro = new ResizeObserver(placeSoon); this.ro.observe(list); } // (une fenêtre ouverte plus tard, une liste qui s'élargit)
            this.place(); this.apply();
        }
        /** collée sous ce qui reste déjà en haut (titre de la fenêtre, « Chercher dans cette page »…), aux mêmes bords que la liste (certaines ont leur marge à elles),
         *  avec la couleur du fond où elle est posée (n'importe quel thème) */
        place() {
            if (!this.bar.getClientRects().length) return; // (dans un onglet caché : placée quand il se montre, sa liste change alors de taille)
            const bar = this.bar, sc = this.scroller = scrollerOf(bar); let top = 0, bg = '';
            (this.list.closest('dialog') || document).querySelectorAll(STUCK).forEach(x => { if (x.contains(bar) || !x.parentElement?.contains(bar) || !(x.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
                const s = getComputedStyle(x); if (s.position === 'sticky' && scrollerOf(x) === sc) top = Math.max(top, (parseFloat(s.top) || 0) + x.offsetHeight); });
            for (let p = bar.parentElement; p && !bg; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (solid(c)) bg = c; }
            const b = bar.getBoundingClientRect(), l = this.list.getBoundingClientRect(), s = getComputedStyle(this.list), px = k => parseFloat(s[k]) || 0, frame = px('borderLeftWidth') > 0; // (une liste encadrée : au bord du cadre)
            let x0 = Math.max(0, Math.round(l.left + (frame ? 0 : px('paddingLeft')) - b.left)), x1 = Math.max(0, Math.round(b.right - l.right + (frame ? 0 : px('paddingRight')))); if (!b.width || !l.width || b.width - x0 - x1 < 200) x0 = x1 = 0;
            const box = getComputedStyle(bar.parentElement), side = k => (parseFloat(box[`border${k}Width`]) > 0 && parseFloat(box[`padding${k}`]) < 8 ? 10 : 0); x0 = Math.max(x0, side('Left')); x1 = Math.max(x1, side('Right')); // (posée dans un cadre sans marge : pas collée au trait)
            [['--lc-rs-top', `${top}px`], ['--lc-rs-bg', bg], ['--lc-rs-l', `${x0}px`], ['--lc-rs-r', `${x1}px`]].forEach(([k, v]) => { if (bar.style.getPropertyValue(k) !== v) bar.style.setProperty(k, v); });
        }
        get active() { return !!(this.q.trim() || this.st); }
        rows() { return [...this.list.querySelectorAll(this.o.row || ':scope > *')].filter(r => !r.hidden); }
        rowOf(el) { return this.rows().find(r => r.contains(el)) || null; }
        /** le titre du groupe d'une ligne : [élément à cacher si rien n'y reste, texte] */
        heads(rows) {
            const by = new Map();
            if (this.o.group) this.list.querySelectorAll(this.o.group).forEach(g => { const h = this.o.head ? g.querySelector(this.o.head) : null; const x = {el: g, head: h, text: ownText(h), rows: []}; rows.forEach(r => { if (g.contains(r)) { x.rows.push(r); by.set(r, x); } }); by.set(g, x); });
            if (this.o.flat) { const all = [...this.list.querySelectorAll(this.o.flat)].map(el => ({el, head: el, text: ownText(el), rows: []}));
                rows.forEach(r => { const x = all.filter(a => a.el.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING).pop(); if (x) { x.rows.push(r); by.set(r, x); } }); all.forEach(x => by.set(x.el, x)); }
            return by;
        }
        /** again : la liste vient d'être redessinée, rien ne bouge à l'écran */
        set({q = this.q, st = this.st} = {}, again = false) {
            if (q === this.q && st === this.st) return;
            const was = this.active; this.q = q; this.st = st; this.kept.clear(); if (!again) this.page = location.hash;
            if (this.input.value !== q) { this.input.value = q; this.input.closest('.ui-search')?.classList.toggle('has-value', !!q); }
            this.apply(); if (again) return;
            const sc = moverOf(this.bar), b = this.bar.getBoundingClientRect(), {top, bottom} = edges(sc);
            if (this.active) { const d = this.list.getBoundingClientRect().top - b.bottom; if (d < -1) sc.scrollTop += d; // les résultats commencent juste sous la case (une longue liste déjà descendue)
                else if (!was && root.innerWidth <= 850 && b.bottom > (root.visualViewport?.height || root.innerHeight) * .6) sc.scrollTop += b.top - top - this.lid(); } // téléphone (le clavier prend la moitié de l'écran) : la case monte, les résultats se voient
            else if (was && this.touched?.isConnected) { const r = this.touched.getBoundingClientRect(); if (r.top < b.bottom || r.bottom > bottom - 90) this.touched.scrollIntoView({block: 'center'}); this.touched = null; } // la dernière ligne changée reste en vue
        }
        /** la ligne que l'on vient de changer reste sous le doigt, même si la liste vient d'être redessinée */
        hold() {
            const s = this.spot; if (!s || Date.now() - s.at > 4000 || this.touched?.isConnected) return;
            const r = this.rows().find(x => keyOf(x, ownText(x)) === s.key); if (!r?.getClientRects().length) return;
            this.touched = r; const d = r.getBoundingClientRect().top - s.y; if (Math.abs(d) > 1) moverOf(this.bar).scrollTop += d;
        }
        /** la hauteur de ce qui reste collé au-dessus de la case (sur un téléphone, une page passe sous l'en-tête de l'app) */
        lid() { const tb = this.list.closest('dialog') ? null : document.querySelector('.topbar'); return Math.max(parseFloat(this.bar.style.getPropertyValue('--lc-rs-top')) || 0, tb && getComputedStyle(tb).position === 'sticky' ? tb.offsetHeight : 0); }
        clear() { this.set({q: '', st: ''}); }
        apply() {
            if (!this.list.isConnected) return;
            const rows = this.rows(), on = this.active, heads = on || this.lit ? this.heads(rows) : new Map(); this.lit = on; // (rien de cherché : les textes ne sont pas lus, on ne fait que compter)
            const data = rows.map(r => { let t; const own = () => (t ??= ownText(r)); return {el: r, get key() { return keyOf(r, own()); }, get text() { return `${own()} ${heads.get(r)?.text || ''}`; }, get more() { return hintText(r); }, state: stateOf(r)}; });
            if (data.some(d => d.state)) data.forEach(d => { d.state = d.state || 'shown'; }); // (une ligne que l'on ne peut pas masquer est affichée : les nombres font toujours le total)
            data.forEach(d => { d.kept = on && this.kept.has(d.key); });
            const vis = on ? filterRows(data, this) : data.map(() => true);
            data.forEach((d, i) => { out(d.el, !vis[i]); this.number(d.el, on ? i + 1 : 0); });
            new Set(heads.values()).forEach(x => out(x.el, on && !x.rows.some(r => !r.hasAttribute('data-lrs-out')) && (!!this.st || !match(this.q, x.text))));
            // un groupe replié s'ouvre le temps de la recherche
            if (on) this.list.querySelectorAll('details:not([open])').forEach(d => { d.open = true; this.opened.push(d); }); else if (this.opened.length) this.opened.splice(0).forEach(d => { d.open = false; });
            this.list.classList.toggle('lc-rs-on', on);
            this.marks = [];
            if (HL && this.q.trim()) { const els = [...data.filter((d, i) => vis[i]).map(d => d.el), ...[...new Set(heads.values())].map(x => x.head).filter(Boolean)];
                els.forEach(el => textNodes(el).forEach(n => spans(n.data, this.q).forEach(([a, b]) => { const r = new Range(); r.setStart(n, a); r.setEnd(n, b); this.marks.push(r); }))); }
            paintMarks();
            const hide = rows.length < (this.o.min || MIN) && !on; if (this.bar.hidden !== hide) { this.bar.hidden = hide; if (!hide) placeSoon(); }
            const n = vis.filter(Boolean).length;
            const txt = on ? T('{n} sur {total}', {n, total: rows.length}) : T('{n} éléments', {n: rows.length}); if (this.count.textContent !== txt) this.count.textContent = txt;
            this.note.hidden = !on || !n || !this.list.querySelector(`${GRIP}, [draggable="true"]`); this.empty.hidden = !on || n > 0;
            this.drawStates(data);
        }
        /** la vraie place, écrite devant une ligne qui n'a pas de numéro (le temps de la recherche) */
        number(row, n) { const want = n && row.tagName !== 'TR' && !row.querySelector(NUM) ? String(n) : ''; if ((row.dataset.lrsPos || '') !== want) { if (want) row.dataset.lrsPos = want; else delete row.dataset.lrsPos; } }
        drawStates(data) {
            const has = data.some(d => d.state), more = data.some(d => d.state === 'menu') || !!this.list.querySelector('[data-hh-st="menu"], [data-mc-st="more"]');
            const sig0 = has ? [['', T('Tous')], ['shown', T('Affichés')], ...(more ? [['menu', T('Dans ⋯')]] : []), ['hidden', T('Masqués')]] : [];
            const h = hits(data, this.q), items = sig0.map(([v, l]) => [v, l, data.filter((d, i) => (!v || d.state === v) && h[i]).length]);
            const sig = JSON.stringify([items, this.st]); if (sig === this.sig) return; this.sig = sig;
            const had = this.states.contains(document.activeElement) ? document.activeElement.dataset.lrsSt : null;
            this.states.hidden = !items.length;
            this.states.innerHTML = items.length ? UI.segmented({label: T('Montrer seulement'), cls: `lc-rs-seg is-${items.length}`, items: items.map(([v, l, n]) => ({on: this.st === v, attrs: `data-lrs-st="${v}"`, html: `${esc(l)} <small>${n}</small>`}))}) : '';
            if (had !== null) this.states.querySelector(`[data-lrs-st="${had}"]`)?.focus();
        }
        stop() { this.mo?.disconnect(); this.ro?.disconnect(); this.off?.(); live.delete(this); this.marks = []; }
    }

    /** UI.reorderSearch(liste, {id, row, group, head, flat, min, label}) : la recherche au-dessus d'une liste à ranger (rend l'objet : .set({q, st}), .clear(), .active) */
    UI.reorderSearch = (list, o = {}) => (list ? byRoot.get(list) || new Search(list, o) : null);
    UI.reorderSearch.RULES = RULES; UI.reorderSearch.logic = logic; UI.reorderSearch.of = list => byRoot.get(list) || null;

    /* ═════════ se pose toute seule ═════════ */
    const scopeOf = el => el.closest('dialog') || document.getElementById('workspace') || document.body;
    function scan() {
        const now = Date.now();
        [...live].forEach(c => { if (c.list.isConnected && c.bar.isConnected) return;
            if (c.list.isConnected) { c.list.before(c.bar); return; } // (la barre seule a été enlevée)
            const left = c.page !== undefined && c.page !== location.hash; // (partie sur une autre page : le mot cherché ne la suit pas)
            c.stop(); if (!left && (c.active || c.input === lastFocus)) gone.push({c, at: now, scope: c.scope, focus: c.input === lastFocus && (document.activeElement === document.body || !document.activeElement || document.activeElement.matches('dialog')), caret: c.input.selectionStart}); c.bar.remove(); });
        gone = gone.filter(g => now - g.at < 4000 && (g.scope.isConnected || g.scope === document.body));
        const seen = new Map();
        const lists = [...document.querySelectorAll(ALL)]; // (une seule lecture de la page pour toutes les règles)
        RULES.forEach(rule => lists.filter(l => l.isConnected && l.matches(rule.root)).forEach(list => {
            if (list.closest(OFF)) return;
            const scope = scopeOf(list), k = rule.id, ord = seen.get(scope)?.[k] || 0; seen.set(scope, {...seen.get(scope), [k]: ord + 1});
            if (byRoot.get(list) && live.has(byRoot.get(list))) { const c = byRoot.get(list); c.ord = ord; return; }
            if ([...live].some(c => c.list !== list && (c.list.contains(list) || list.contains(c.list)))) return; // (déjà prise, par elle-même ou autour)
            const old = gone.find(g => g.c.o.id === k && g.c.ord === ord && g.scope === scope);
            if (!old && list.querySelectorAll(rule.row).length < (rule.min || MIN)) return;
            const c = new Search(list, rule); c.ord = ord; c.scope = scope;
            if (old) { gone.splice(gone.indexOf(old), 1); c.set({q: old.c.q, st: old.c.st}, true); c.page = old.c.page; old.c.kept.forEach(x => c.kept.add(x)); c.apply(); c.spot = old.c.spot; c.hold();
                if (old.focus && !c.bar.hidden) { c.input.focus({preventScroll: true}); try { c.input.setSelectionRange(old.caret, old.caret); } catch (_) {} } }
        }));
        paintMarks();
    }
    let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; try { scan(); } catch (e) { console.error(e); } }); };
    /** une liste à ranger vient-elle d'arriver, de partir ou de grandir ? (tout le reste de la page peut bouger sans rien coûter) */
    const near = n => n.nodeType === 1 && (n.matches(ALL) || !!n.querySelector(ALL));
    const concerns = recs => { if ([...live].some(c => !c.list.isConnected || !c.bar.isConnected)) return true; const seen = new Set();
        return recs.some(r => { if (!r.addedNodes.length) return false; if (!seen.has(r.target)) { seen.add(r.target); if (r.target.nodeType === 1 && r.target.closest(ALL)) return true; } return [...r.addedNodes].some(near); }); };
    new MutationObserver(recs => { if (!q && concerns(recs)) later(); }).observe(document.documentElement, {childList: true, subtree: true}); later();
    UI.reorderSearch.scan = scan;
    root.addEventListener('resize', placeSoon);
    document.addEventListener('scroll', placeSoon, {capture: true, passive: true}); // (« Chercher dans cette page » arrive après nous, ou passe sur deux lignes)
    new MutationObserver(() => { if (live.size) { placeSoon(); setTimeout(placeSoon, 400); } }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'style']}); // un autre thème : le fond suit

    /* ═════════ Échap, glisser, Alt + ↑ ↓ ═════════ */
    const filtered = t => (t instanceof Element ? [...live].find(c => c.active && c.list.contains(t)) || null : null);
    root.addEventListener('keydown', e => {
        const t = e.target instanceof Element ? e.target : null; if (!t) return;
        if (e.key === 'Escape' && !e.defaultPrevented) { // d'abord la recherche, ensuite seulement la fenêtre
            const dlg = t.closest('dialog') || [...document.querySelectorAll('dialog[open]')].at(-1); if (!dlg && !t.closest('.lc-rs-bar')) return;
            if (document.querySelector('.ui-actmenu')) return; // (un menu ouvert se ferme d'abord)
            const c = [...live].find(x => x.active && (x.bar.contains(t) || x.list.contains(t))) || [...live].find(x => x.active && x.list.closest('dialog') === dlg); if (!c) return;
            e.preventDefault(); e.stopImmediatePropagation(); c.clear(); return;
        }
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { // la ligne d'à côté peut être cachée : on la rend au calcul de heritage-dnd.js, le temps de la touche
            const c = filtered(t); if (!c) return; const r = c.rowOf(t); if (r) c.kept.add(keyOf(r, ownText(r))), c.touched = r;
            c.list.classList.add('lc-rs-susp'); const el = c.list; setTimeout(() => { el.classList.remove('lc-rs-susp'); live.forEach(x => x.apply()); }, 0);
        }
    }, true);
    const hold = e => { if (!e.isTrusted || !filtered(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); };
    root.addEventListener('dragstart', hold, true);
    root.addEventListener('pointerdown', e => { if (e.target instanceof Element && e.target.closest(GRIP)) hold(e); }, true); // (certaines listes glissent au pointeur)
})();
