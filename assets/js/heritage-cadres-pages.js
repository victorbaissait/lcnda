/* LCNDA — 🖼 « Cadres… » partout : le trait, la couleur, le style, les coins, l'ombre et l'espace des cadres d'une page (cartes,
 * cadres des personnes, panneaux, blocs) que rien d'autre ne permettait de régler. Le même panneau partout (ext.cadres.editor).
 *  - « 🖼 Cadres… » dans le ⋯ de l'en-tête de la page (data-ph-more : app-pages.js la range toujours dans ⋯) ;
 *  - « 🖼 Cadres de l'onglet » dans la fenêtre « ⚙️ Réglages de l'onglet » (la même chose, au même endroit gardée) ;
 *  - plusieurs sortes de cadres sur la page : un petit menu « Quels cadres ? » d'abord ; « ↺ Remettre comme au départ » ;
 *  - 🖼 « Cadre… » dans TOUS les ⋯ et clics droits ouverts depuis un cadre (carte, panneau, bloc, widget : le plus proche gagne) ;
 *    en haut du panneau, « Où ? » : seulement ici › ce bloc partout › toute la page › tous les cadres de l'app, « ↺ Réinitialiser »
 *    à côté de chaque niveau réglé, et d'où vient le cadre (« Ce cadre suit : la règle du bloc « Événements » ») ;
 *  - gardé dans localStorage « genealogie-cadres-pages » = {page: {sorte: style, 'i:sorte:[p12:]clé': style}, _blocs: {genre: style}}
 *    (aussi dans 💾 toute l'app et le défaut du site) ; page = l'onglet (et la liste, la recherche… ouverte) ;
 *  - posé en direct (ext.cadres.apply) à chaque fois que la page se redessine ;
 *  - mode consultation (body.is-kiosk, LCNDA_GUEST) : le style se voit, rien pour le changer.
 *  - Réglages → « 🖼 Tous les cadres » : les quatre niveaux dans l'ordre, enlever un niveau d'un coup (↶), la règle générale « même ceux-là ».
 * API : LCNDA_EXT.cadresPages = {KINDS, KEY, read(), write(table), current(), paint(), edit(sorte, ancre), editItem(el, ancre, niveau), reset(), open(btn), …}
 * Essais : tests/test-cadres-partout.js, tests/test-cadres-menus.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP || {};
    const C = () => ext.cadres || null;
    const KEY = 'genealogie-cadres-pages';
    const NAMES = 'genealogie-cadres-pages-noms'; // {page: nom lisible, 'page|clé': nom de la carte} pour « 🖼 Tous les cadres »
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');

    /** les sortes de cadres : [clé, libellé, sélecteur] — une page ne propose que celles qu'elle montre */
    const KINDS = [
        ['person', 'Les cadres des personnes', '.ui-person-card, .ui-person-tb, .h-gap-card'],
        ['groups', 'Les groupes (services d’archives, communes…)', '.h-gaps-group'],
        ['cards', 'Les cartes', '.ui-card, .ui-item-card, .dgo-card, .timeline-card, .h-tr-card, .tq-card, .jv-card, .pn-sg'],
        ['panels', 'Les panneaux', '.maintenance-panel, .dr-box, .h-dna-law, .map-legend, .map-caption, .ui-notice, .pn-bd, .pn-strip, .h-tr-cj, .enq-list-intro'],
        ['blocks', 'Les blocs', 'section.card:not(.dashboard-widget), article.card:not(.dashboard-widget)'],
    ];
    /** « Toute la page » pour un cadre qui n'est d'aucune sorte connue, et « 🖼 Cadres de la page… » de l'en-tête : tous les cadres
     *  de la page (repérés à leur dessin et marqués data-cadre-fr, voir markFrames) — t[page].all */
    const ALL = ['all', 'Tous les cadres de la page', '[data-cadre-fr]'];
    /** les écrans qui ont déjà leur propre 🖌 (ou qui sont des réglages) */
    const OWN = '.person-page, .dashboard-page, .investigation-detail, .h-fi, .h-booklet, .h-booklets, .h-rapports';
    const SKIP_MODULES = ['maintenance'];

    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch (_) { return {}; } };
    /** garde la table validée (rien de réglé : la clé est retirée) */
    const write = t => {
        const out = {};
        Object.entries(t || {}).forEach(([pg, m]) => { if (!/^[A-Za-z0-9_:.-]{1,80}$/.test(pg)) return; const c = C()?.cleanMap ? C().cleanMap(m) : {}; if (Object.keys(c).length) out[pg] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        return out;
    };
    const ws = () => document.getElementById('workspace');
    const safe = v => String(v ?? '').replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 40);
    /** la page ouverte : {id, label, root, kinds: [[clé, libellé, sélecteur]…]} ; null = rien à régler ici */
    /** la clé de la page ouverte (l'onglet, et la liste, la recherche… ouverte) — aussi pour les écrans qui ont leur 🖌 (un cadre réglé par son ⋯) */
    function pageId() {
        const st = A().state || {}, mod = st.module || ''; if (!mod) return '';
        const sub = mod === 'listes' ? st.listType : mod === 'recherche' ? st.researchKind : mod === 'enquetes' && ['photo', 'pistes'].includes(st.enquetesTab) && !Number(st.currentInvestigationId) ? st.enquetesTab : ''; // 📷 📌 deux parties d'Enquêtes, chacune ses cadres
        return safe(sub ? `${mod}.${sub}` : mod);
    }
    const pageLabel = () => (ws()?.querySelector('.page-header h2, h2')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50) || T('Cette page');
    function current() {
        const w = ws(), st = A().state || {}; if (!w) return null;
        const mod = st.module || ''; if (!mod || SKIP_MODULES.includes(mod)) return null;
        const root = w.querySelector(':scope > .page, :scope > section, :scope > article, :scope > div') || w;
        if (w.querySelector(OWN)) return null;
        // une page qui n'a pas encore ses cartes (rien de choisi : « Où chercher ? » sans personne…) dit lesquelles elle montrera : data-cadres-kinds="cards,panels"
        const said = new Set(String(root.closest?.('[data-cadres-kinds]')?.dataset.cadresKinds || root.querySelector?.('[data-cadres-kinds]')?.dataset.cadresKinds || '').split(/[\s,]+/).filter(Boolean));
        const kinds = KINDS.filter(([k, , sel]) => said.has(k) || els(root, sel).length);
        return {id: pageId(), label: pageLabel(), root, kinds};
    }
    const els = (root, sel) => (root ? [...root.querySelectorAll(sel)].filter(el => !el.closest('dialog, .cadre-pop, .page-header, [data-cadres-tb], .ui-actmenu')) : []);
    /** la clé d'une carte : son premier attribut data-* qui ressemble à un identifiant (data-dgo-card="12" → « dgo-card.12 ») */
    function itemKey(el) {
        for (const a of el.attributes) {
            if (!a.name.startsWith('data-') || /^data-(cadre|ui|lc|i18n|ph)/.test(a.name) || !a.value || a.value.length > 40) continue;
            return safe(`${a.name.slice(5)}.${a.value}`);
        }
        return '';
    }
    const kindOf = (pg, el) => pg?.kinds.find(([, , sel]) => el.matches(sel)) || null;
    const ikey = (k, key) => `i:${k}:${key}`.slice(0, 80);

    /* Les quatre niveaux d'un cadre, du plus fort au plus faible :
     *  1. « Seulement ici » : ce cadre-là (sur cette fiche, cette enquête…) — t[page]['i:sorte:clé'] ;
     *  2. « Ce bloc partout » : ce genre de bloc ou de carte, partout où il paraît — t['_blocs'][genre] ;
     *  3. « Toute la page » : une sorte de cadres de la page (ou de toutes les fiches de ce genre) — t[page][sorte] ;
     *  4. « Tous les cadres de l'app » : la règle générale (Cadres de l'app, heritage-cadres.js ; « même ceux-là » retire les réglages
     *     changés des trois autres niveaux).
     * Tout est dans « genealogie-cadres-pages » (aussi dans 💾 toute l'app et le défaut du site). Ce qu'un écran pose lui-même
     * (le rangement des fiches des personnes) reste dessous (base) et revient quand nos règles s'en vont. */
    const BL = '_blocs';
    /** la fiche ou l'enregistrement ouvert (« seulement ici » sur cette fiche-là) : 'p12' (personne), 'e3' (enquête), 'f5' (fiche) ; '' sinon */
    const ctxId = () => { const st = A().state || {}, m = st.module; const n = v => Math.max(0, Number(v) || 0);
        if (m === 'personnes' && n(st.currentPersonId)) return `p${n(st.currentPersonId)}`;
        if (m === 'enquetes' && n(st.currentInvestigationId)) return `e${n(st.currentInvestigationId)}`;
        if (m === 'fiches' && n(st.ficheId)) return `f${n(st.ficheId)}`;
        return ''; };
    const baseOf = el => { try { return el.matches('[data-pblock]') ? window.LCNDA_SECTIONS?.cadreBlock?.style?.(el) || null : null; } catch (_) { return null; } };
    let counted = {}; // combien de cadres chaque règle touche (vu au dernier dessin) : {'page|clé': n} → « 🖼 Tous les cadres »
    /** pose les styles gardés sur les cadres de la page (et retire ceux qu'on a posés avant et qui ne sont plus réglés) */
    function paint() {
        const K = C(); if (!K) return;
        const pg = current(), w = ws(); if (!w) return;
        const pid = pg ? pg.id : pageId(), all = read(), cx = ctxId();
        const t = pid ? K.cleanMap(all[pid] || {}) : {}, blocs = K.cleanMap(all[BL] || {});
        const lay = new Map(), get = el => { let o = lay.get(el); if (!o) { o = {}; lay.set(el, o); } return o; };
        const cnt = {}, inc = k => { cnt[k] = (cnt[k] || 0) + 1; };
        // 3. les sortes de cadres de la page (sur un écran qui a son 🖌 : seulement celles qui ont une règle)
        const kinds = pg ? pg.kinds : pid ? KINDS.filter(([k]) => t[k]) : [];
        const root = pg ? pg.root : w;
        kinds.forEach(([k, , sel]) => els(root, sel).forEach(el => {
            const o = get(el); if (o.kind) return; o.kind = k; o.page = t[k]; if (t[k]) inc(`${pid}|${k}`);
            const key = pg ? itemKey(el) : ''; if (key && t[ikey(k, key)]) { o.here = t[ikey(k, key)]; inc(`${pid}|${ikey(k, key)}`); }
        }));
        // 3 bis. tous les cadres de la page (sous les sortes : une sorte réglée passe devant)
        // 4. et dessous, la règle générale (Cadres de l'app : « Tous les cadres », « Cartes et blocs ») sur tous les cadres de la page,
        //    aussi ceux que le CSS des familles ne connaît pas ; un cadre déjà réglé par son écran (son 🖌) garde le sien
        const ap = (() => { try { const a = K.app?.read?.() || {}; const m = [a.all, a.card].filter(x => x && !K.isEmpty(x)); return m.length ? m.reduce((x, y) => K.merge(x, y)) : null; } catch (_) { return null; } })();
        const foreign = el => el.classList.contains('has-cadre') && !el.dataset.cadrePg;
        if (pid && (t.all || ap)) { markFrames(w); els(w, ALL[2]).forEach(el => { if (foreign(el)) return; const o = get(el); if (ap) o.app = ap; if (t.all) { o.all = t.all; inc(`${pid}|all`); } }); }
        // 2. ce bloc partout
        Object.keys(blocs).forEach(ty => locateType(w, ty).forEach(el => { get(el).type = blocs[ty]; inc(`${BL}|${ty}`); }));
        // 1. seulement ici (« i:x:[fiche:]clé » : n'importe quel cadre de la page, retrouvé par sa clé)
        Object.keys(t).forEach(k => { if (!k.startsWith('i:x:')) return; const [c, fk] = splitHere(k.slice(4)); if (c && c !== cx) return;
            locate(w, fk).forEach(el => { get(el).here = t[k]; inc(`${pid}|${k}`); }); });
        lay.forEach((o, el) => {
            let st = null; [o.app, o.all, o.page, o.type, o.here].forEach(x => { if (x && !K.isEmpty(x)) st = st ? K.merge(st, x) : x; });
            if (st) { const b = baseOf(el), eff = b && !K.isEmpty(b) ? K.merge(b, st) : st, sig = JSON.stringify(eff); if (el.dataset.cadrePg !== sig) { K.apply(el, eff); el.dataset.cadrePg = sig; } }
            else if (el.dataset.cadrePg) { K.apply(el, baseOf(el) || {}); delete el.dataset.cadrePg; }
        });
        w.querySelectorAll('[data-cadre-pg]').forEach(el => { if (!lay.has(el)) { K.apply(el, baseOf(el) || {}); delete el.dataset.cadrePg; } });
        if (JSON.stringify(cnt) !== JSON.stringify(counted)) { Object.assign(counted, cnt); saveCounts(cnt, pid); }
        // l'entrée « 🖼 Cadres… » dans le ⋯ de l'en-tête de CHAQUE page (sans sorte connue : « tous les cadres de la page » tout de suite)
        // (dans une barre à la carte, app-barres.js : seulement la ligne, jamais le ⋯ de la barre, qui a d'autres boutons)
        const has = w.querySelector('[data-cadres-page]'), drop = () => { const d = has?.closest('[data-cadres-tb]'); (d && !d.parentElement?.hasAttribute('data-bar-key') ? d : has)?.remove(); };
        const head = [...w.querySelectorAll('.page-header')].find(h => !h.closest('dialog, .cadre-pop, .ui-actmenu'));
        const strip = head ? null : stripOf(w), mark = !strip && pg && pg.kinds.length ? pg.id : `all:${pid}`;
        if (!pid || ro()) { drop(); return; }
        if (has && has.dataset.cadresPage === mark && has.isConnected && (!strip || strip.contains(has))) { if (strip && !strip.hasAttribute('data-bar-key')) placeTb(strip, has.closest('[data-cadres-tb]')); return; }
        drop();
        if (strip) { addTb(strip, mark); return; }
        if (!head) return;
        if ([...head.querySelectorAll('button, a, summary, label')].some(b => isCadreLabel(b.textContent || ''))) return; // (l'écran a déjà son « 🖌 Cadre de tous les… »)
        const acts = head.querySelector('.page-actions') || head;
        const menu = acts.querySelector(':scope > details.ui-ph-more .ui-ph-menu');
        (menu || acts).insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-cadres-page="${esc(mark)}" data-ph-more title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(mark.startsWith('all:') ? T('Cadres de la page…') : T('Cadres…'))}</button>`);
    }
    /* Une page sans en-tête, seulement une barre d'outils (graphiques, carte, statistiques, lieu, source…) : le même ⋯ carré que
     * celui des en-têtes (details.ui-ph-more), tout au bout de la barre (après son menu ⚙ / Outils / ⤓ Exporter de droite), avec
     * « 🖼 Cadres de la page… » (« Toute la page » tout de suite). Au téléphone, la barre défile : le ⋯ reste collé à droite (cadres.css). */
    const STRIP = ':scope > * > .tool-strip';
    const stripOf = w => { const s = w.querySelector(STRIP); return s && !s.closest('dialog, .cadre-pop, .ui-actmenu') && s.getClientRects().length ? s : null; };
    /** tout au bout de la barre (un menu ⚙ / Outils à droite est donc juste avant) ; remis au bout si la page ajoute un bouton après */
    const placeTb = (strip, d) => { if (d && strip.lastElementChild !== d) strip.append(d); };
    function addTb(strip, mark) {
        // (la barre a déjà son « Cadre… » ; le mot seul : « 🖌 Dessiner cette carte » n'est pas un réglage des cadres — la Carte n'avait pas de ⋯)
        if ([...strip.querySelectorAll('button, a, summary, label')].some(b => isFrameWord(b.textContent || ''))) return;
        // une barre à la carte (app-barres.js : Graphiques, Carte…) : la ligne dans la barre ; elle va dans son ⋯ (data-ph-more), avec « ⚙ Réorganiser »
        // (marquée data-cadres-tb comme le ⋯ à nous : l'entrée de la barre est la même, que la barre soit déjà « à la carte » ou pas encore)
        if (strip.hasAttribute('data-bar-key')) { strip.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-cadres-page="${esc(mark)}" data-cadres-tb data-ph-more title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(T('Cadres de la page…'))}</button>`); window.LCNDA_UI?.bars?.tool?.(strip, strip.dataset.barKey); return; }
        const d = document.createElement('details');
        d.className = 'ui-ph-more cadres-tb-more no-export'; d.setAttribute('data-cadres-tb', '');
        d.innerHTML = `<summary class="button secondary ui-ph-more-btn" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</summary><div class="ui-ph-menu" role="menu">`
            + `<button type="button" class="button secondary" data-cadres-page="${esc(mark)}" data-ph-more title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(T('Cadres de la page…'))}</button></div>`;
        placeTb(strip, d);
    }
    /** « fiche:clé » → [fiche, clé] (la fiche : p12, e3, f5) */
    const splitHere = k => { const m = /^([pef]\d+):(.+)$/.exec(k); return m ? [m[1], m[2]] : ['', k]; };
    /** le compte des cadres touchés, gardé avec les noms (seulement pour cette page : les autres gardent le leur) */
    const saveCounts = (cnt, pid) => { const n = names(), c = {...(n['#n'] || {})}; Object.keys(c).forEach(k => { if (k.startsWith(`${pid}|`)) delete c[k]; }); Object.entries(cnt).forEach(([k, v]) => { c[k] = v; });
        n['#n'] = Object.fromEntries(Object.entries(c).slice(-300)); try { localStorage.setItem(NAMES, JSON.stringify(n)); } catch (_) {} };
    let queued = false;
    const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.error(e); } }); };

    function undo(msg, before) {
        const after = read();
        const put = (to, from) => { write(window.LCNDA_UI.undoOnly(read(), from, to)); paint(); }; // les cadres changés depuis restent (app-ui.js)
        if (A().undoToast) A().undoToast(msg, {undo: () => put(before, after), redo: () => put(after, before)});
    }
    const names = () => { try { const n = JSON.parse(localStorage.getItem(NAMES) || '{}'); return n && typeof n === 'object' && !Array.isArray(n) ? n : {}; } catch (_) { return {}; } };
    const nameSet = (k, v) => { const n = names(); if (!v || n[k] === v) return; n[k] = String(v).slice(0, 80); try { localStorage.setItem(NAMES, JSON.stringify(n)); } catch (_) {} };
    const saver = (pg, k, nm) => st => { const K = C(), t = read(); t[pg.id] = t[pg.id] || {}; if (K.isEmpty(st)) delete t[pg.id][k]; else t[pg.id][k] = K.clean(st); write(t); nameSet(pg.id, pg.label); if (nm) nameSet(`${pg.id}|${k}`, nm); paint(); };
    /** le panneau commun pour une sorte de cadres de la page */
    function edit(k, anchor) {
        const pg = current(), K = C(); if (!pg || !K || ro()) return null;
        const kind = pg.kinds.find(x => x[0] === k) || pg.kinds[0]; if (!kind) return null;
        const before = read();
        return K.editor(anchor, (before[pg.id] || {})[kind[0]] || {}, saver(pg, kind[0]), {
            title: T(kind[1]), head: kind[0] === 'person' || kind[0] === 'blocks', preview: () => els(pg.root, kind[2]).filter(el => { const key = itemKey(el); return !(key && read()[pg.id]?.[ikey(kind[0], key)]); }), // (une carte qui a son propre cadre le garde)
            onClose: (st, changed) => { if (changed) undo(T('Cadres de la page changés'), before); }});
    }
    const nameOf = el => ([...el.querySelectorAll('.ui-card-name, .dgo-name, .ui-person-card-name, .h-gap-card-name, h3, h4, h2, h5, legend, .eyebrow, strong, b')].map(h => h.textContent.replace(/\s+/g, ' ').trim()).find(x => /[\p{L}\d]/u.test(x)) || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    /** le genre d'un cadre (« Ce bloc partout ») : « b.<attribut>.<nom> » pour un bloc nommé (data-pblock="journal", data-enq-blk…),
     *  sinon « c.<classe> » pour un genre de carte ou de panneau (h-tr-card : toutes les cartes des trésors) ; '' = pas de genre */
    const BLOCK_ATTR = /(^|-)(pblock|blk|block|bloc|bks|widget|part|sec)$/;
    function typeOf(el) {
        for (const a of el.attributes) { if (!a.name.startsWith('data-') || NOISE.test(a.name)) continue; const n = a.name.slice(5); if (BLOCK_ATTR.test(n) && /^[A-Za-z][A-Za-z_-]{0,30}$/.test(a.value)) return safeK(`b.${n}.${a.value}`); }
        const cls = [...el.classList].find(c => /^[A-Za-z0-9_-]+$/.test(c) && (/[-_](card|panel|box|block|bloc|widget|tile)$/.test(c) || KSEL.split(', ').includes(`.${c}`)));
        return cls ? safeK(`c.${cls}`) : '';
    }
    function locateType(w, ty) {
        const m = /^b\.([a-z0-9_-]+)\.(.+)$/.exec(ty); let sel = '';
        if (m) sel = `[data-${m[1]}="${CSS.escape(m[2])}"]`; else if (/^c\.[A-Za-z0-9_-]+$/.test(ty)) sel = `.${CSS.escape(ty.slice(2))}`;
        if (!sel) return [];
        try { return [...w.querySelectorAll(sel)].filter(el => canFrame(el) && typeOf(el) === ty); } catch (_) { return []; }
    }
    /** ce que règle le 🖼 d'un cadre : {el, id (page), k (« seulement ici »), kind, pk (sorte de la page), ty (genre), cx (fiche ouverte)} */
    function targetOf(el) {
        if (!(el instanceof Element) || !ws()?.contains(el)) return null;
        const pg = current(), cx = ctxId(), id = pg ? pg.id : pageId(); if (!id) return null;
        const kind = pg && kindOf(pg, el), key = kind && !el.matches('[data-pblock]') ? itemKey(el) : '';
        const pk = kind || KINDS.find(([, , sel]) => el.matches(sel)) || ALL; // (aucune sorte connue : « Toute la page » = tous les cadres de la page)
        let k = '';
        if (kind && key) k = ikey(kind[0], key);
        else { const fk = frameKey(el); if (fk) k = ikey('x', cx ? `${cx}:${fk}` : fk); }
        if (!k) return null;
        return {el, id, k, cx, kind: kind && key ? kind[0] : 'x', pk: pk ? pk[0] : '', pkName: pk ? pk[1] : '', pkSel: pk ? pk[2] : '', ty: typeOf(el)};
    }
    const isCardT = t => t.kind === 'cards' || t.kind === 'person' || /(^|\s)([\w-]+-card|ui-card)(\s|$)/.test(typeof t.el.className === 'string' ? t.el.className : '');
    const LV = ['here', 'type', 'page', 'app'];
    const lvlOk = (t, lv) => (lv === 'here' ? !t.noHere : lv === 'app' || (lv === 'type' ? !!t.ty : !!t.pk));
    const slotOf = (t, lv) => (lv === 'here' ? [t.id, t.k] : lv === 'type' ? [BL, t.ty] : [t.id, t.pk]);
    const lvlGet = (t, lv, all = read()) => { if (!lvlOk(t, lv) || lv === 'app') return null; const [a, b] = slotOf(t, lv); const st = all[a]?.[b]; return st && !C().isEmpty(st) ? st : null; };
    const hasT = t => !!lvlGet(t, 'here');
    const typeName = t => (t.ty.startsWith('b.') ? nameOf(t.el) || t.ty.split('.').pop() : '');
    const srcLabel = (t, lv) => (lv === 'here' ? T('son propre réglage (seulement ici)') : lv === 'type' ? (t.ty.startsWith('b.') ? T('la règle du bloc « {nm} »', {nm: typeName(t)}) : T('la règle de ce genre de cartes')) : lv === 'page' ? T('la règle de la page « {nm} »', {nm: pageLabel()}) : T('la règle générale (Cadres de l’app)'));
    /** la règle que suit le cadre, à partir du niveau `from` (0 = ici) */
    const pageAll = (t, all = read()) => (t.pk && t.pk !== 'all' && all[t.id]?.all && !C().isEmpty(all[t.id].all) ? all[t.id].all : null); // (une carte d'une sorte connue suit aussi « tous les cadres de la page »)
    const srcOf = (t, from = 0) => { for (let i = from; i < 3; i++) if (lvlGet(t, LV[i]) || (i === 2 && pageAll(t))) return srcLabel(t, LV[i]); return srcLabel(t, 'app'); };
    const lvlText = (t, lv) => ({
        here: [T('Seulement ici'), t.cx ? T('ce cadre, sur cette fiche seulement') : isCardT(t) ? T('cette carte seulement') : T('ce cadre seulement')],
        type: [T('Ce bloc partout'), t.ty.startsWith('b.') ? T('« {nm} » partout où il paraît', {nm: typeName(t)}) : T('toutes les cartes de ce genre, partout')],
        page: [T('Toute la page'), t.pk === 'all' ? (t.cx ? T('tous les cadres de toutes les fiches de ce genre') : T('tous les cadres de cette page')) : t.cx ? T('« {k} » de toutes les fiches de ce genre', {k: T(t.pkName)}) : T('« {k} » de cette page', {k: T(t.pkName)})],
        app: [T('Tous les cadres de l’app'), T('la règle générale')],
    })[lv];
    let ladderN = 0;
    /** « Où ? » en haut du panneau : les quatre niveaux, ↺ Réinitialiser à côté de ceux qui ont une règle, et d'où vient le cadre */
    const ladderHtml = (t, lv) => { const nm = `cadres-lvl-${++ladderN}`;
        return `<div class="cadres-lvl" data-cadres-lvl-box><b class="cadres-lvl-t">${esc(T('Où ?'))}</b>${LV.filter(x => lvlOk(t, x)).map(x => { const [l, d] = lvlText(t, x);
            return `<div class="cadres-lvl-row${x === lv ? ' is-on' : ''}"><label><input type="radio" name="${nm}" value="${x}" data-cadres-lvl="${x}"${x === lv ? ' checked' : ''}><span><b>${esc(l)}</b><small>${esc(d)}</small></span></label>${x !== 'app' && lvlGet(t, x) ? `<button type="button" class="link-button" data-cadres-lvl-reset="${x}" title="${esc(T('Enlever la règle de ce niveau : le cadre suit {src}', {src: srcOf(t, LV.indexOf(x) + 1)}))}">↺ ${esc(T('Remettre comme au départ'))}</button>` : ''}</div>`; }).join('')}
            <p class="cadres-lvl-src" data-cadres-lvl-src>${esc(T('Ce cadre suit : {src}', {src: srcOf(t)}))}</p></div>`; };
    const lvlMsg = (t, lv) => ({here: T('Cadre de « {nm} » changé', {nm: nameOf(t.el) || T('Ce cadre')}), type: T('Règle du bloc changée'), page: T('Cadres de la page changés')})[lv];
    /** 🖼 le panneau d'un cadre, au niveau choisi (« Seulement ici » au départ) */
    function editT(t, anchor, lv = 'here') {
        const K = C(); if (!t || !K || ro()) return null;
        anchor = anchor instanceof Element && anchor.isConnected ? anchor : t.el;
        if (lv === 'app') { K.close?.(); return K.app?.edit ? K.app.edit('all', anchor) : null; }
        if (!lvlOk(t, lv)) lv = 'here';
        const el = t.el, before = read(), i = LV.indexOf(lv), [sa, sb] = slotOf(t, lv);
        let base = window.LCNDA_SECTIONS && el.matches('[data-pblock]') ? baseOf(el) : null; // dessous : ce que l'écran pose lui-même, puis les niveaux plus faibles
        for (let j = 2; j > i; j--) { [j === 2 ? pageAll(t, before) : null, lvlGet(t, LV[j], before)].forEach(st => { if (st) base = base ? K.merge(base, st) : st; }); }
        const name = nameOf(el), dflt = isCardT(t) ? T('Cette carte') : T('Ce cadre');
        const title = lv === 'here' ? name || dflt : lv === 'type' ? lvlText(t, 'type')[1] : lvlText(t, 'page')[1];
        const head = t.pk === 'person' || t.pk === 'blocks' || !!el.querySelector(':scope > header, :scope > .card-head, :scope > .ui-card-head, :scope > .panel-head');
        const preview = () => (lv === 'page' && t.pk === 'all' ? (markFrames(ws(), true), els(ws(), ALL[2])) : lv === 'here' ? [el] : lv === 'type' ? locateType(ws(), t.ty).filter(x => x === el || !targetOf(x) || !lvlGet(targetOf(x), 'here')) : els(ws(), t.pkSel));
        const pgInfo = lv === 'type' ? {id: BL, label: T('Les blocs')} : {id: t.id, label: pageLabel()};
        const save = saver(pgInfo, sb, lv === 'here' ? name || dflt : lv === 'type' ? (typeName(t) || lvlText(t, 'type')[1]) : '');
        const ed = K.editor(anchor, (before[sa] || {})[sb] || {}, st => { save(st); if (lv === 'here' && t.cx) nameSet(`ctx|${t.cx}`, pageLabel()); }, {
            title, base, head, preview, top: () => ladderHtml(t, lv),
            onLive: pop => {
                const src = pop.querySelector('[data-cadres-lvl-src]'); if (src) src.textContent = T('Ce cadre suit : {src}', {src: srcOf(t)});
                if (pop.__lvl) return; pop.__lvl = true;
                pop.addEventListener('change', e => { const r = e.target.closest?.('[data-cadres-lvl]'); if (r && r.checked && r.value !== lv) setTimeout(() => editT(t, anchor, r.value), 0); });
                pop.addEventListener('click', e => { const b = e.target.closest?.('[data-cadres-lvl-reset]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const x = b.dataset.cadresLvlReset; K.close?.(); resetLvl(t, x); setTimeout(() => editT(t, anchor, lv), 0); });
            },
            onClose: (st, changed) => { if (changed) undo(lvlMsg(t, lv), before); }});
        return ed;
    }
    /** ↺ Réinitialiser un niveau : sa règle s'en va, le cadre suit le niveau du dessus (↶ Annuler) */
    function resetLvl(t, lv) {
        if (!t || ro() || lv === 'app' || !lvlGet(t, lv)) return;
        const before = read(), x = read(), [a, b] = slotOf(t, lv); delete x[a][b]; write(x); paint();
        undo(lv === 'here' ? T('Cadre de la carte remis comme les autres') : T('Règle enlevée : le cadre suit {src}', {src: srcOf(t, LV.indexOf(lv) + 1)}), before);
    }
    const dropT = t => resetLvl(t, 'here');
    const editItem = (el, anchor, lv) => editT(targetOf(el), anchor, lv);
    const dropItem = el => dropT(targetOf(el));
    const hasOwn = el => { const t = targetOf(el); return !!(t && hasT(t)); };
    /** « ↺ Remettre comme au départ » : tous les cadres de la page reviennent comme avant */
    function reset() {
        const pg = current(); if (!pg) return;
        const before = read(); if (!before[pg.id]) return;
        const t = read(); delete t[pg.id]; write(t); paint();
        undo(T('Cadres de la page remis comme au départ'), before);
    }
    function open(btn) {
        const pg = current(), det = btn.closest('details'), anchor = det?.querySelector('summary') || btn;
        if (det) det.open = false;
        if (!pg || !pg.kinds.length || /^all:/.test(btn.dataset.cadresPage || '')) { editPage(anchor?.isConnected ? anchor : null); return; } // (aucune sorte connue, ou le ⋯ d'une barre d'outils : tous les cadres de la page)
        const set = read()[pg.id] || {};
        const items = pg.kinds.map(([k, l]) => ({icon: set[k] ? '🖌' : '▫', label: T(l), help: set[k] ? C().label(set[k]) : '', run: () => edit(k, anchor)}));
        items.unshift({icon: '🖼', label: T('Tous les cadres de la page'), help: set.all ? C().label(set.all) : '', run: () => editPage(anchor)}, '-');
        items.push('-', {icon: '↺', label: T('Comme au départ'), disabled: !Object.keys(set).length, run: reset});
        if (window.LCNDA_UI?.menuAt) window.LCNDA_UI.menuAt(anchor, items, {title: T('Quels cadres ?')});
        else edit(pg.kinds[0][0], anchor);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-cadres-page], [data-cadres-tab]'); if (b) { e.preventDefault(); e.stopPropagation(); if (!ro()) open(b); return; }
        const it = e.target.closest?.('[data-cadres-item]'); if (!it) return;
        e.preventDefault(); e.stopPropagation(); if (ro()) return;
        const tg = it.__cadreT; const det = it.closest('details'); if (det) det.open = false;
        if (it.dataset.cadresItem === 'page') { editPage(det?.querySelector('summary') || it); return; }
        if (!tg) return;
        if (it.dataset.cadresItem === 'drop') dropT(tg); else editT(tg, det?.querySelector('summary') || tg.el);
    }, true);

    /* ── 🖼 « Cadre… » dans TOUS les ⋯ (et les clics droits) qui viennent d'un cadre : carte, panneau, bloc, widget, section ──
     * Le menu de l'app (UI.menuAt, UI.contextMenu) et les ⋯ en <details> : à l'ouverture, on cherche le cadre le plus proche du bouton
     * (le plus proche gagne : une carte dans un panneau → la carte) ; s'il y en a un et que le menu n'a pas déjà son 🖌, on ajoute
     * « 🖼 Cadre… » (et « ↺ Comme les autres » s'il a son propre cadre). Rien dans l'en-tête de la page (il a « 🖼 Cadres… »), ni en consultation.
     * La clé gardée : la page + l'identifiant du cadre (data-id, data-…-id, data-…-key, un autre data-…, id, lien) ; sinon son titre. */
    const KSEL = KINDS.map(x => x[2]).join(', ');
    const STRONG = `${KSEL}, [data-pblock], .card, .panel, .ui-card, .ui-panel, .widget, .dashboard-widget`;
    const EXCL = '.page-header, [data-cadres-tb], .ui-actmenu, dialog, .cadre-pop, .ui-pop, .toast, #toast-region, .k-tip'; // ([data-cadres-tb] : le ⋯ d'une barre d'outils, comme celui de l'en-tête)
    const FLAT = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY|SPAN|IMG|SVG|TD|TH|TR|TBODY|THEAD|TFOOT|P|H1|H2|H3|H4|H5|H6|CANVAS|SMALL|B|STRONG|I|EM|HEADER|FOOTER|NAV|FORM|OPTION)$/;
    const LAYOUT = '.page, .fsec-wrap, .fsec-body, .card-grid, .page-actions, .ui-toolbar, .toolbar';
    /** un élément qui peut porter un cadre (sans regarder son dessin) */
    function canFrame(el) {
        const w = ws(); if (!w || !(el instanceof Element) || el === w || el.parentElement === w || !w.contains(el)) return false;
        if (el.closest(EXCL)) return false;
        if (FLAT.test(el.tagName.toUpperCase()) && !el.matches(KSEL)) return false;
        return !el.matches(LAYOUT);
    }
    const clear = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
    /** un cadre qui se voit : une sorte connue, une carte, un panneau ; ou un trait sur 3 côtés au moins, une ombre, un fond aux coins ronds */
    function isFrame(el) {
        if (el.matches(STRONG) || el.dataset.cadrePg) return true;
        const r = el.getBoundingClientRect(); if (r.width < 80 || r.height < 28) return false;
        const wr = ws().getBoundingClientRect(); if (r.width >= wr.width * 0.97 && r.height >= wr.height * 0.9) return false; // la page entière
        const cs = getComputedStyle(el);
        if (['Top', 'Right', 'Bottom', 'Left'].filter(sd => parseFloat(cs[`border${sd}Width`]) > 0 && cs[`border${sd}Style`] !== 'none' && !clear(cs[`border${sd}Color`])).length >= 3) return true;
        if (cs.boxShadow && cs.boxShadow !== 'none') return true;
        return !clear(cs.backgroundColor) && parseFloat(cs.borderTopLeftRadius) > 0;
    }
    /** le cadre le plus proche d'un bouton ⋯ (ou de l'endroit d'un clic droit : self) ; aussi la carte posée juste à côté du ⋯ */
    function framesOf(op, self = false) {
        const w = ws(), out = []; if (!(op instanceof Element) || !w || !w.contains(op) || op.closest(EXCL)) return out;
        let lvl = 0;
        for (let e = self ? op : op.parentElement; e && e !== w; e = e.parentElement, lvl++) {
            if (e.parentElement === w || e.matches('.page')) break;
            if (canFrame(e) && isFrame(e)) out.push(e);
            else if (lvl < 2 && !out.length) { const sib = [...e.children].filter(c => !c.contains(op) && c.matches(STRONG) && canFrame(c)); if (sib.length === 1) out.push(sib[0]); } // ⋯ posé à côté de sa carte (Trésors)
        }
        return out;
    }
    const frameOf = (op, self = false) => framesOf(op, self)[0] || null;
    const slug = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\d+/g, '').replace(/[^a-z]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    const safeK = v => String(v ?? '').replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 74);
    const NOISE = /^data-(cadre|cadres|ui|lc|i18n|ph|probe|help|tip|title|label|tour|ctx|drag|drop|sort|state|open|hidden|n|i|v|words|count|w|span|width|size|lazy|tab|view|mode|style|look|bloc)(-|$)/; // (data-bloc-key : posé plus tard par ui-page-blocs.js, tiré de la classe ; le titre est plus sûr)
    const HEAD = 'h1, h2, h3, h4, h5, legend, .ui-card-name, .eyebrow, summary, strong, b';
    /** la clé d'un cadre, stable d'un dessin à l'autre : « d.<attribut>.<valeur> », « id.… », « href.… », sinon « h.<classe>.<titre> » */
    function frameKey(el) {
        if (el.classList && el.classList.contains('pb-tile') && el.firstElementChild) { const k = frameKey(el.firstElementChild); if (k) return k; } // (le bloc enveloppe 🧱 sans attribut : la clé de ce qu'il contient)
        const at = [...el.attributes].filter(a => a.name.startsWith('data-') && !NOISE.test(a.name) && a.value && a.value.length <= 40 && !/^(true|false)$/.test(a.value));
        const pick = at.find(a => /^data-(.+-)?id$/.test(a.name)) || at.find(a => /key$/.test(a.name)) || at[0];
        if (pick) return safeK(`d.${pick.name.slice(5)}.${pick.value}`);
        if (el.id && !/\d{5,}/.test(el.id)) return safeK(`id.${el.id}`);
        const href = el.getAttribute('href'); if (href && href.length <= 60 && !/^javascript:/i.test(href)) return safeK(`href.${href}`);
        const txt = [...el.querySelectorAll(HEAD)].map(h => slug(h.textContent)).find(Boolean) || slug(el.getAttribute('aria-label') || ''); if (!txt) { const bk = el.dataset && el.dataset.blocKey; return bk && /^[a-z][a-z0-9_]*$/.test(bk) && !/_\d+$/.test(bk) && bk.length <= 40 ? safeK(`b.${bk}`) : ''; } // (un bloc 🧱 sans titre, ex. un avis : sa clé de bloc, tirée de sa classe) // (le premier titre qui a des lettres)
        const cls = [...el.classList].find(c => /^[A-Za-z0-9_-]+$/.test(c) && !/^(is-|has-|cadre|lc-|span-)/.test(c));
        return safeK(`h.${cls ? `c_${cls}` : `t_${el.tagName.toLowerCase()}`}.${txt}`);
    }
    /** les cadres de la page qui ont cette clé */
    function locate(w, fk) {
        const [p, a] = fk.split('.'); let sel = '';
        if (p === 'd' && /^[a-z0-9_-]+$/.test(a || '')) sel = `[data-${a}]`;
        else if (p === 'b' && /^[a-z][a-z0-9_]*$/.test(a || '')) sel = `[data-bloc-key="${a}"]`;
        else if (p === 'id') sel = '[id]'; else if (p === 'href') sel = '[href]';
        else if (p === 'h' && /^c_[A-Za-z0-9_-]+$/.test(a || '')) sel = `.${CSS.escape(a.slice(2))}`; else if (p === 'h' && /^t_[a-z0-9]+$/.test(a || '')) sel = a.slice(2);
        if (!sel) return [];
        try { return [...w.querySelectorAll(sel)].map(el => { const t = el.parentElement; return t && t.classList.contains('pb-tile') && t.firstElementChild === el && canFrame(t) ? t : el; }).filter((el, i, all) => all.indexOf(el) === i && canFrame(el) && frameKey(el) === fk); } catch (_) { return []; }
    }
    /** marque (data-cadre-fr) tous les cadres de la page qui se voient : pour « tous les cadres de la page » (au plus toutes les 0,7 s) */
    let markAt = 0, markLater = 0;
    function markFrames(w, force = false) {
        if (!w) return; const now = Date.now();
        if (!force && now - markAt < 700) { if (!markLater) markLater = setTimeout(() => { markLater = 0; schedule(); }, 750); return; }
        markAt = now; let n = 0;
        for (const el of w.querySelectorAll(`${STRONG}, div, section, article, aside, fieldset, li, details, figure, table, ul, ol, dl`)) { // (les cartes connues aussi : un trésor est un <button>)
            if (++n > 3000) break;
            if (el.hasAttribute('data-cadre-fr') || el.closest('.page-header') || !canFrame(el)) continue;
            try { if (isFrame(el)) el.setAttribute('data-cadre-fr', ''); } catch (_) {}
        }
    }
    /** la cible de « 🖼 Cadres de la page… » : le premier cadre de la page (pour « Seulement ici » et « Ce bloc partout »), « Toute la page » = tous ses cadres */
    function pageTarget() {
        const w = ws(); if (!w || ro()) return null;
        const id = pageId(); if (!id) return null;
        markFrames(w, true);
        for (const el of els(w, `${STRONG}, ${ALL[2]}`)) { if (!canFrame(el)) continue; const t = targetOf(el); if (t) return {...t, pk: ALL[0], pkName: ALL[1], pkSel: ALL[2]}; }
        const root = w.querySelector(':scope > .page, :scope > section, :scope > article, :scope > div') || w;
        return {el: root, id, k: ikey('x', 'page'), cx: ctxId(), kind: 'x', pk: ALL[0], pkName: ALL[1], pkSel: ALL[2], ty: '', noHere: true}; // (une page sans cadre : la page et l'app)
    }
    const editPage = anchor => editT(pageTarget(), anchor, 'page');
    const MORE_RX = /^(⋯|…|•••|⋮|︙|\.\.\.)$/;
    const isMore = b => b instanceof Element && (MORE_RX.test((b.textContent || '').trim()) || /(^|[\s_-])more(\s|$)|-more\b/.test(typeof b.className === 'string' ? b.className : '') || /plus d.actions/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || ''));
    const isFrameWord = v => /(^|[^a-zà-ÿ])(cadres?|frames?)([^a-zà-ÿ]|$)/i.test(v);
    const isCadreLabel = v => /🖌/.test(v) || /(^|[^a-zà-ÿ])(cadres?|frames?)([^a-zà-ÿ]|$)/i.test(v); // (🖼 seul ne suffit pas : « 🖼 Couverture… », « 🖼 Photo »)
    const hasCadre = items => items.some(it => it && typeof it === 'object' && isCadreLabel(`${it.icon || ''} ${it.label || ''}`));
    const oldCard = from => { if (!(from instanceof Element)) return false; const pg = current(); if (!pg) return false; const sel = pg.kinds.map(x => x[2]).join(', '); const el = sel ? from.closest(sel) : null; return !!(el && itemKey(el)); }; // (comme avant : n'importe quel menu d'une carte connue)
    /** la cible d'un menu ouvert depuis `from` (ctx : un clic droit à cet endroit) ; null = pas de 🖼 */
    // une ligne de liste (rangée d'un tableau, ligne d'une liste) : son ⋯ agit sur la ligne — ni « Cadre… » du panneau qui la contient, ni « Cadres de la page… »
    const ROW = 'tbody > tr, [role="row"], .ui-row, [data-sel-id], li[class*="-row"]';
    function menuTarget(from, ctx) {
        if (ro() || !(from instanceof Element) || from.closest('.page-header')) return null;
        if (!ctx && !isMore(from) && !oldCard(from)) return null;
        const row = from.closest(ROW);
        for (const el of framesOf(from, ctx)) { if (row && el !== row && el.contains(row)) break; const t = targetOf(el); if (t) return t; } // le plus proche qui a une clé (dans la ligne, ou la ligne elle-même)
        return null;
    }
    const cadreItems = (t, anchor) => [{icon: '🖼', label: isCardT(t) ? T('Cadre de cette carte…') : T('Cadre…'), help: isCardT(t) ? '' : T('Le trait, la couleur, les coins et l’ombre de ce cadre'), run: () => editT(t, anchor instanceof Element && anchor.isConnected ? anchor : t.el)},
        ...(hasT(t) ? [{icon: '↺', label: T('Comme les autres'), help: T('Retirer le cadre propre à cette carte'), run: () => dropT(t)}] : [])];
    /** un ⋯ de la page qui n'est dans aucun cadre (l'en-tête de la page, d'un dossier, d'un recueil…) : « 🖼 Cadres de la page… » */
    // (une barre à la carte qui a déjà sa place « 🖼 Cadres de la page… » — dans la barre, dans ⋯ ou masquée — n'en reçoit pas une 2ᵉ : une place est à un seul endroit, app-barres.js)
    const barHas = from => !!window.LCNDA_UI?.bars?.holds?.(from, '[data-cadres-page], [data-cadres-tb]');
    const pageMenuOk = from => !ro() && from instanceof Element && isMore(from) && !!ws()?.contains(from) && !from.closest(`.ui-actmenu, dialog, .cadre-pop, .ui-pop, ${ROW}`) && !barHas(from); // le ⋯ d'une ligne de liste agit sur la ligne, pas sur la page
    const pageItem = anchor => ({icon: '🖼', label: T('Cadres de la page…'), help: T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'), run: () => editPage(anchor)});
    const augment = (items, from, ctx) => { if (!Array.isArray(items) || hasCadre(items)) return items; const t = menuTarget(from, ctx);
        return t ? [...items, '-', ...cadreItems(t, from)] : !ctx && pageMenuOk(from) ? [...items, '-', pageItem(from)] : items; };
    let lastCtx = null; // le dernier clic droit (un menu ouvert à l'endroit de la souris ne dit pas d'où il vient)
    document.addEventListener('contextmenu', e => { lastCtx = {el: e.target, t: Date.now()}; }, true);
    /** le menu de l'app sous un ⋯ (UI.menuAt) et au clic droit (UI.contextMenu) */
    const wrapMenu = () => {
        const UI = window.LCNDA_UI; if (!UI) return;
        if (UI.menuAt && !UI.menuAt.__cadres) {
            const orig = UI.menuAt;
            UI.menuAt = function (anchor, items, opts) { try { const ctx = !(anchor instanceof Element) && lastCtx && Date.now() - lastCtx.t < 1000; const from = anchor instanceof Element ? anchor : ctx ? lastCtx.el : null; if (ctx) lastCtx.t = 0; items = augment(items, from, !!ctx); } catch (e) { console.error(e); } return orig.call(this, anchor, items, opts); };
            UI.menuAt.__cadres = true;
        }
        if (UI.contextMenu && !UI.contextMenu.__cadres) {
            const orig = UI.contextMenu;
            UI.contextMenu = function (e, items, o) { try { items = augment(items, e?.target, true); if (lastCtx) lastCtx.t = 0; } catch (err) { console.error(err); } return orig.call(this, e, items, o); };
            UI.contextMenu.__cadres = true;
        }
    };
    /** les ⋯ en <details> (vignettes, cartes, panneaux) : les deux lignes ajoutées au bas du menu */
    document.addEventListener('toggle', e => {
        const d = e.target; if (!(d instanceof Element) || !d.matches('details') || !d.open) return;
        const sum = d.querySelector(':scope > summary'); if (!sum) return;
        if (!d.matches('details.ui-card-more, details.ui-more') && !isMore(sum)) return;
        const menu = d.querySelector('.ui-ph-menu, [role="menu"]'); if (!menu) return;
        menu.querySelectorAll('[data-cadres-item]').forEach(x => x.remove());
        if ([...menu.querySelectorAll('button, a')].some(b => isCadreLabel(b.textContent || ''))) return;
        const t = menuTarget(sum, false);
        if (!t) { if (pageMenuOk(sum)) menu.insertAdjacentHTML('beforeend', `<button type="button" data-cadres-item="page" title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(T('Cadres de la page…'))}</button>`); return; }
        menu.insertAdjacentHTML('beforeend', `<button type="button" data-cadres-item="edit">🖼 ${esc(isCardT(t) ? T('Cadre de cette carte…') : T('Cadre…'))}</button>${hasT(t) ? `<button type="button" data-cadres-item="drop">↺ ${esc(T('Comme les autres'))}</button>` : ''}`);
        menu.querySelectorAll('[data-cadres-item]').forEach(x => { x.__cadreT = t; });
    }, true);

    /* ── « ⚙️ Réglages de l'onglet » : la ligne « 🖼 Cadres de l'onglet » ── */
    const TAB_RE = /R[ée]glages de l[’']onglet/i;
    function tabRow(dlg) {
        if (!dlg || dlg.querySelector('[data-cadres-tab]') || ro()) return;
        const head = dlg.querySelector('h1, h2, h3, .modal-title, header'); if (!head || !TAB_RE.test(head.textContent || '')) return;
        const pg = current(); if (!pg) return;
        const row = document.createElement('div'); row.className = 'cadres-tab-row';
        row.innerHTML = `<div><b>🖼 ${esc(T('Cadres de l’onglet'))}</b><small class="muted">${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cet onglet (aussi dans le ⋯ de la page).'))}</small></div><button type="button" class="button small secondary" data-cadres-tab="${esc(pg.id)}">🖌 ${esc(T('Régler…'))}</button>`;
        const mb = dlg.querySelector('.modal-body, .h-dialog-body'); // dans le corps : il a déjà l'espace des côtés
        if (mb) { mb.appendChild(row); return; }
        const foot = dlg.querySelector('.modal-actions, .modal-foot, footer, menu');
        const body = foot?.parentElement || dlg.querySelector('form') || dlg;
        row.classList.add('is-loose'); // hors du corps : son propre espace des côtés
        if (foot) body.insertBefore(row, foot); else body.appendChild(row);
    }
    const scanDialogs = () => document.querySelectorAll('dialog[open]').forEach(tabRow);

    const watch = () => {
        const w = ws(); if (!w) { setTimeout(watch, 400); return; }
        new MutationObserver(schedule).observe(w, {childList: true, subtree: true});
        let dq = false; new MutationObserver(() => { if (dq) return; dq = true; requestAnimationFrame(() => { dq = false; scanDialogs(); }); }).observe(document.body, {childList: true, subtree: false, attributes: true, attributeFilter: ['open'], attributeOldValue: false});
        document.addEventListener('lcnda:dialog-open', scanDialogs);
        let appSig = ''; new MutationObserver(() => { let s2 = ''; try { s2 = localStorage.getItem('genealogie-cadres-app') || ''; } catch (_) {} if (s2 !== appSig) { appSig = s2; schedule(); } }).observe(document.documentElement, {attributes: true, attributeFilter: ['style', 'class']}); // (« Cadres de l'app » changé)
        wrapMenu(); schedule();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
    window.addEventListener('load', wrapMenu);
    window.addEventListener('storage', e => { if (e.key === KEY) schedule(); });

    /* ═════════ 🖼 « Tous les cadres » (Réglages → Apparence, sous « Cadres de l'app ») ═════════
     * La règle générale (Cadres de l'app), les règles des pages, puis les exceptions (une carte, un bloc de fiche, d'enquête, une section…) ;
     * pour chaque ligne : l'aperçu, ce qui est réglé, ✎ Modifier (le même panneau), ↺ Enlever (avec ↶ Annuler), ↗ Aller.
     * Gardés ici (localStorage) : Cadres de l'app, genealogie-cadres-pages, et tout autre réglage de l'app qui a un « cadre » / « cadres »
     * (sections des fiches des personnes…) ; gardés avec les fiches et les enquêtes : lus par api.php?action=cadres_overview. */
    const famName = k => T((C()?.app?.FAMS || []).find(x => x[0] === k)?.[1] || k);
    const kindName = k => (k === 'x' ? T('Cadre') : T([...KINDS, ALL].find(x => x[0] === k)?.[1] || k));
    const pageName = id => names()[id] || id.replace(/\./g, ' › ');
    const LS_SKIP = new Set([KEY, NAMES, 'genealogie-cadres-app']);
    const isStyleObj = v => v && typeof v === 'object' && !Array.isArray(v) && C()?.KEYS.some(k => k in v);
    /** les autres réglages gardés ici qui ont un cadre : [{ls, path: [...], style}] */
    function localOthers() {
        const out = [], K = C(); if (!K) return out;
        let keys = []; try { keys = Object.keys(localStorage).filter(k => k.startsWith('genealogie-') && !LS_SKIP.has(k)); } catch (_) { return out; }
        keys.forEach(ls => {
            let v; try { const raw = localStorage.getItem(ls); if (!raw || !raw.includes('cadre')) return; v = JSON.parse(raw); } catch (_) { return; }
            const walk = (o, path, depth) => {
                if (!o || typeof o !== 'object' || depth > 6) return;
                Object.entries(o).forEach(([k, x]) => {
                    if (k === 'cadre' && isStyleObj(x) && !K.isEmpty(x)) out.push({ls, path: [...path, k], style: K.clean(x)});
                    else if (k === 'cadres' && x && typeof x === 'object' && !Array.isArray(x)) Object.entries(x).forEach(([kk, st]) => { if (isStyleObj(st) && !K.isEmpty(st)) out.push({ls, path: [...path, k, kk], style: K.clean(st)}); });
                    else if (typeof x === 'object') walk(x, [...path, k], depth + 1);
                });
            };
            walk(v, [], 0);
        });
        return out;
    }
    const lsLabel = ls => { const m = ls.match(/^genealogie-person-blocks-(\d+)$/); if (m) return ctxName('p' + m[1]); if (ls === 'genealogie-person-blocks' || ls === 'genealogie-person-sections') return T('Fiches des personnes'); return ls.replace(/^genealogie-/, ''); };
    const lsGo = ls => { const m = ls.match(/^genealogie-person-blocks-(\d+)$/); return m ? () => A().openPersonById?.(Number(m[1])) : null; };
    const lsEdit = (ls, path, fn) => { let v; try { v = JSON.parse(localStorage.getItem(ls) || 'null'); } catch (_) { return; } if (!v) return; let o = v; for (let i = 0; i < path.length - 1; i++) { o = o?.[path[i]]; if (!o) return; } fn(o, path[path.length - 1]); try { localStorage.setItem(ls, JSON.stringify(v)); } catch (_) {} };
    const goPage = id => { const [mod, sub] = String(id).split('.'); const st = A().state || {}; if (mod === 'listes' && sub) st.listType = sub; if (mod === 'recherche' && sub) st.researchKind = sub; A().setModule?.(mod); };
    let server = null; // [{kind, id, title, items}] (api cadres_overview)
    async function loadServer() { try { const r = await A().api('cadres_overview'); server = Array.isArray(r?.groups) ? r.groups : []; } catch (_) { server = []; } }
    async function serverPut(g, key, style) {
        const K = C(), api = A().api; if (!api) return;
        const post = (a, b) => api(a, {}, {method: 'POST', body: b});
        if (g.kind === 'fiche') {
            const sh = await api('topic_sheet', {id: g.id}); if (!sh) return;
            if (key === '__all') sh.cadre = style && !K.isEmpty(style) ? K.clean(style) : {};
            else if (sh.blocks?.[Number(key)]) { if (style && !K.isEmpty(style)) sh.blocks[Number(key)].cadre = K.clean(style); else delete sh.blocks[Number(key)].cadre; }
            await post('save_topic_sheet', {...sh, id: g.id});
        } else if (g.kind === 'enquete') {
            const d = await api('enquetes_plus', {op: 'detail', id: g.id}); const perso = d?.extras?.perso && typeof d.extras.perso === 'object' ? d.extras.perso : {};
            perso.cadres = {...(perso.cadres || {})}; if (style && !K.isEmpty(style)) perso.cadres[key] = K.clean(style); else delete perso.cadres[key];
            await post('enquetes_plus', {op: 'perso_save', id: g.id, perso});
        }
    }
    // une personne jamais nommée ici : son nom, demandé au serveur puis gardé (jamais « Fiche de la personne n° N » : docs/REGLES-INTERFACE.md)
    const ctxAsked = new Set();
    const ctxPersonName = c => {
        if (!ctxAsked.has(c) && A()?.ensurePersonName) {
            ctxAsked.add(c);
            A().ensurePersonName(Number(c.slice(1))).then(p => { nameSet(`ctx|${c}`, p ? A().personName(p) : T('(fiche supprimée)')); const box = document.querySelector('[data-cadres-all]'); if (box?.isConnected) drawOverview(box); }).catch(() => {});
        }
        return '…';
    };
    const ctxName = c => names()[`ctx|${c}`] || (c[0] === 'p' ? ctxPersonName(c) : c[0] === 'e' ? ((server || []).find(g => g.kind !== 'fiche' && String(g.id) === c.slice(1))?.title || T('Enquête n° {n}', {n: c.slice(1)})) : ((server || []).find(g => g.kind === 'fiche' && String(g.id) === c.slice(1))?.title || T('Fiche sans titre')));
    const goCtx = (pg, c) => () => { const st = A().state || {}, id = Number(c.slice(1));
        if (c[0] === 'p') { if (A().openPersonById) A().openPersonById(id); else { st.currentPersonId = id; A().setModule?.('personnes'); } }
        else if (c[0] === 'e') { Object.assign(st, {enquetesTab: 'enquetes', currentInvestigationId: id, investigationFolderId: 0}); A().setModule?.('enquetes'); }
        else { st.ficheId = id; A().setModule?.('fiches'); } };
    const typeHuman = ty => (ty.startsWith('b.') ? ty.split('.').slice(2).join('.') : T('Cartes « {c} »', {c: ty.slice(2)}));
    /** toutes les lignes : {lvl: item | bloc | page | app, grp (où), name, style, n (cadres touchés), set(style), go()} — dans l'ordre de priorité */
    function entries() {
        const K = C(), out = []; if (!K) return out;
        const app = K.app.read(), cnt = names()['#n'] || {};
        (K.app.FAMS || []).forEach(([f]) => { if (f !== 'all' && !app[f]) return; out.push({lvl: 'app', grp: T('Cadres de l’app'), name: famName(f), style: app[f] || {}, id: 'app:' + f,
            set: st => { const t = K.app.read(); if (!st || K.isEmpty(st)) delete t[f]; else t[f] = st; K.app.write(t); if (A().applyDesign) A().applyDesign(); else K.app.apply(); }, noSides: true}); });
        const t = read();
        Object.entries(t).forEach(([pg, m]) => Object.entries(m).forEach(([k, st]) => {
            const set = s2 => { const x = read(); x[pg] = x[pg] || {}; if (!s2 || K.isEmpty(s2)) delete x[pg][k]; else x[pg][k] = K.clean(s2); write(x); paint(); };
            const id = `${pg}|${k}`, n = cnt[id];
            if (pg === BL) { out.push({lvl: 'bloc', grp: T('Ce bloc partout'), name: names()[id] || typeHuman(k), style: st, id, set, n}); return; }
            if (k.startsWith('i:')) { const [, kind, ...rest] = k.split(':'), [c, key] = splitHere(rest.join(':'));
                out.push({lvl: 'item', grp: c ? `${pageName(pg)} · ${ctxName(c)}` : pageName(pg), name: names()[id] || `${kindName(kind)} · ${key}`, style: st, id, set, n: 1, go: c ? goCtx(pg, c) : () => goPage(pg)}); }
            else out.push({lvl: 'page', grp: pageName(pg), name: kindName(k), style: st, id, set, n, go: () => goPage(pg)});
        }));
        // gardés ailleurs ici : « tous les blocs » = la page ; une fiche à part (…-12) = seulement ici ; sinon le bloc partout
        localOthers().forEach(o => { const last = o.path[o.path.length - 1], lvl = last === '__all' ? 'page' : /-\d+$/.test(o.ls) ? 'item' : 'bloc';
            out.push({lvl, grp: lsLabel(o.ls), name: last === '__all' ? T('Tous les blocs') : o.path.filter(x => x !== 'cadres' && x !== 'cadre').join(' › ') || T('Cadre'), style: o.style, id: `ls:${o.ls}:${o.path.join('.')}`, go: lsGo(o.ls), n: lvl === 'item' ? 1 : undefined,
                set: s2 => { lsEdit(o.ls, o.path, (obj, k) => { if (!s2 || K.isEmpty(s2)) delete obj[k]; else obj[k] = K.clean(s2); }); A().refreshScreen?.(); }}); });
        // gardés avec les fiches et les enquêtes (api cadres_overview) : « tous les blocs » de cette fiche = sa page ; un bloc = seulement ici
        (server || []).forEach(g => g.items.forEach(it => out.push({lvl: it.key === '__all' ? 'page' : 'item', grp: `${g.kind === 'fiche' ? '📒' : '🕵️'} ${g.title}`, name: it.name, style: it.style, id: `sv:${g.kind}:${g.id}:${it.key}`, n: it.key === '__all' ? undefined : 1,
            go: () => { const st = A().state || {}; if (g.kind === 'fiche') { st.ficheId = g.id; A().setModule?.('fiches'); } else { Object.assign(st, {enquetesTab: 'enquetes', currentInvestigationId: g.id, investigationFolderId: 0}); A().setModule?.('enquetes'); } },
            set: async s2 => { await serverPut(g, it.key, s2); it.style = s2 && !K.isEmpty(s2) ? K.clean(s2) : null; if (!it.style) g.items = g.items.filter(x => x !== it); }})));
        return out;
    }
    const LVLS = [['item', 'Seulement ici', 'Aucun cadre n’a de règle à lui seul.', 'Enlever toutes les règles « seulement ici »'],
        ['bloc', 'Ce bloc partout', 'Aucune règle de bloc.', 'Enlever toutes les règles de blocs'],
        ['page', 'Toute la page', 'Aucune page n’a ses propres cadres : elles suivent la règle générale.', 'Enlever toutes les règles de pages'],
        ['app', 'La règle générale', '', 'Remettre la règle générale par défaut']];
    let ovQ = '';
    function drawOverview(box) {
        const K = C(); if (!K || !box) return;
        const all = entries(), q = ovQ.trim().toLocaleLowerCase('fr'), noEdit = ro();
        const show = all.filter(e => !q || `${e.grp} ${e.name} ${K.label(e.style)}`.toLocaleLowerCase('fr').includes(q));
        const n = lvl => all.filter(e => e.lvl === lvl && !K.isEmpty(e.style)).length;
        const sw = st => { const a = K.attrs(st); return `<span class="cadres-all-sw ${esc(a.cls)}" style="${esc(a.css)}" aria-hidden="true"></span>`; };
        const many = e => (e.n == null ? '' : `<small class="cadres-all-n">${esc(e.n > 1 ? T('{n} cadres', {n: e.n}) : T('{n} cadre', {n: e.n}))}</small>`);
        const row = e => `<div class="cadres-app-row" data-ca-row="${esc(e.id)}"><b>${sw(e.style)}${esc(e.name)}</b><span class="muted">${esc(K.isEmpty(e.style) ? (e.lvl === 'app' ? T('Comme avant') : T('Comme la règle générale')) : K.label(e.style))}${many(e)}</span><span class="cadres-all-acts">${noEdit ? '' : `<button type="button" class="button small secondary" data-ca-edit>✎ ${esc(T('Modifier'))}</button>${K.isEmpty(e.style) ? '' : `<button type="button" class="button small secondary" data-ca-drop title="${esc(T('Remettre comme au départ : les cadres suivent le niveau du dessus'))}" aria-label="${esc(T('Remettre comme au départ : les cadres suivent le niveau du dessus'))}">↺</button>`}`}${e.go ? `<button type="button" class="button small secondary" data-ca-go>↗ ${esc(T('Aller'))}</button>` : ''}</span></div>`;
        const grpBtn = (lvl, g) => (lvl === 'item' && !noEdit && all.some(e => e.lvl === 'item' && e.grp === g) ? ` <button type="button" class="link-button cadres-all-grpdrop" data-ca-dropgrp="${esc(g)}">${esc(T('Enlever les exceptions de cette page'))}</button>` : '');
        const dropAll = (lvl, label) => (noEdit || !n(lvl) ? '' : `<button type="button" class="button small secondary cadres-all-drop" data-ca-droplvl="${lvl}">${esc(T(label))} (${n(lvl)})</button>`);
        const section = ([lvl, title, empty, drop], i) => { const list = show.filter(e => e.lvl === lvl); const grps = [...new Set(list.map(e => e.grp))];
            return `<section class="cadres-all-sec" data-ca-sec="${lvl}"><h5 class="cadres-all-h"><span class="cadres-all-rank">${i + 1}</span>${esc(T(title))}${dropAll(lvl, drop)}</h5>${list.length ? grps.map(g => `${lvl === 'app' ? '' : `<p class="cadres-all-grp">${esc(g)}${grpBtn(lvl, g)}</p>`}<div class="cadres-app-list">${list.filter(e => e.grp === g).map(row).join('')}</div>`).join('') : `<p class="muted cadres-all-empty">${esc(T(empty))}</p>`}</section>`; };
        const had = box.querySelector('[data-ca-q]'), focus = had && document.activeElement === had.querySelector('input');
        box.innerHTML = `<div class="cadres-app-head"><h4>🖼 ${esc(T('Tous les cadres'))}</h4>${noEdit ? '' : `<button type="button" class="button small secondary" data-ca-resetall title="${esc(T('Tout remettre comme au départ'))}" ${all.some(e => !K.isEmpty(e.style)) ? '' : 'disabled'}>${esc(T('↺ Remettre comme au départ'))}</button>`}</div>
            <p class="muted" data-ca-count>${esc(T('Seulement ici : {i} · ce bloc partout : {b} · pages : {p} · règle générale : {a}', {i: n('item'), b: n('bloc'), p: n('page'), a: n('app')}))}</p>
            <p class="muted cadres-all-order">${esc(T('Ordre : seulement ici › ce bloc partout › la page › la règle générale (sauf si elle est réglée « même ceux-là »).'))}</p>
            <div data-ca-q></div>
            ${LVLS.map(section).join('')}`;
        const sf = window.LCNDA_UI?.searchField ? window.LCNDA_UI.searchField({placeholder: T('Filtrer les cadres…'), value: ovQ, onInput: v => { ovQ = v; drawOverview(box); }}) : null;
        if (sf) { box.querySelector('[data-ca-q]').appendChild(sf); if (focus) { sf.input.focus(); try { sf.input.setSelectionRange(ovQ.length, ovQ.length); } catch (_) {} } }
        box.__entries = all;
    }
    /** l'état complet (pour ↶ Annuler) : Cadres de l'app, les pages, les autres réglages gardés ici */
    const snapLocal = () => { const o = {}; try { Object.keys(localStorage).filter(k => k === KEY || k === 'genealogie-cadres-app' || localOthers().some(x => x.ls === k)).forEach(k => { o[k] = localStorage.getItem(k); }); } catch (_) {} return o; };
    const putLocal = (snap, keys) => { (keys || Object.keys(snap)).forEach(k => { try { if (snap[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, snap[k]); } catch (_) {} }); };
    const refreshAll = () => { if (A().applyDesign) A().applyDesign(); else C()?.app.apply(); paint(); document.querySelectorAll('[data-cadres-app]').forEach(b => { const h = b.parentElement, ov = h?.querySelector('[data-cadres-all]'); if (!h || !C()?.app?.mount) return; b.remove(); C().app.mount(h); if (ov) h.querySelector('[data-cadres-app]')?.after(ov); }); document.querySelectorAll('[data-cadres-all]').forEach(drawOverview); };
    async function onOverview(e) {
        const box = e.currentTarget, b = e.target.closest('button'); if (!b || !box.contains(b) || ro()) return;
        const r = b.closest('[data-ca-row]'), ent = r && (box.__entries || []).find(x => x.id === r.dataset.caRow);
        if (b.matches('[data-ca-go]') && ent?.go) { ent.go(); return; }
        if (b.matches('[data-ca-edit]') && ent && ent.lvl === 'app' && C().app?.edit) { C().app.edit(ent.id.slice(4), b, {after: () => refreshAll()}); return; } // la règle générale : le même panneau que « Cadres de l'app » (avec « À qui ? »)
        if (b.matches('[data-ca-droplvl]')) { const lvl = b.dataset.caDroplvl; await dropMany((box.__entries || []).filter(x => x.lvl === lvl && !C().isEmpty(x.style)), ({page: T('Toutes les règles de page enlevées'), item: T('Toutes les exceptions enlevées'), bloc: T('Toutes les règles de blocs enlevées'), app: T('Règle générale remise par défaut')})[lvl]); return; }
        if (b.matches('[data-ca-dropgrp]')) { const g = b.dataset.caDropgrp; await dropMany((box.__entries || []).filter(x => x.lvl === 'item' && x.grp === g && !C().isEmpty(x.style)), T('Exceptions de « {nm} » enlevées', {nm: g})); return; }
        if (b.matches('[data-ca-edit]') && ent) {
            const before = ent.style;
            C().editor(b, ent.style || {}, st => { if (!ent.id.startsWith('sv:')) ent.set(st); }, {title: `${ent.grp} · ${ent.name}`, head: false, sides: !ent.noSides,
                onClose: async (st, changed) => { if (!changed) return; if (ent.id.startsWith('sv:')) await ent.set(st); refreshAll();
                    A().undoToast?.(T('Cadre de « {nm} » changé', {nm: ent.name}), {undo: async () => { await ent.set(before); refreshAll(); }, redo: async () => { await ent.set(st); refreshAll(); }}); }});
            return;
        }
        if (b.matches('[data-ca-drop]') && ent) {
            const before = ent.style; await ent.set(null); refreshAll();
            A().undoToast?.(T('Cadre de « {nm} » enlevé', {nm: ent.name}), {undo: async () => { await ent.set(before); refreshAll(); }, redo: async () => { await ent.set(null); refreshAll(); }});
            return;
        }
        if (b.matches('[data-ca-resetall]')) {
            const snap = snapLocal(), sv = (box.__entries || []).filter(x => x.id.startsWith('sv:') && !C().isEmpty(x.style)).map(x => [x, x.style]);
            for (const ent2 of (box.__entries || []).filter(x => !C().isEmpty(x.style))) await ent2.set(null);
            refreshAll();
            A().undoToast?.(T('Tous les cadres remis comme au départ'), {undo: async () => { putLocal(snap); for (const [x, st] of sv) await x.set(st); await loadServer(); refreshAll(); }});
        }
    }
    /** enlève plusieurs règles d'un coup (page, exceptions, aussi celles gardées avec les fiches et les enquêtes) ; un seul « ↶ Annuler » */
    async function dropMany(list, msg) {
        if (!list.length || ro()) return;
        const snap = snapLocal(), sv = list.filter(x => x.id.startsWith('sv:')).map(x => [x, x.style]);
        for (const x of list) await x.set(null);
        refreshAll();
        A().undoToast?.(msg, {undo: async () => { putLocal(snap); for (const [x, st] of sv) await x.set(st); await loadServer(); refreshAll(); }});
    }
    /* ── « Cadres de l'app » : la règle générale pour « Tous les cadres, même ceux qui ont leur règle » ──
     * Au choix dans le panneau (« À qui ? ») : seulement les cadres sans règle à eux (comme avant), ou tous : les réglages changés sont
     * alors retirés de chaque règle de page et de chaque exception (le reste de leur réglage reste). Un seul « ↶ Annuler » remet tout. */
    const LINKED = {br: ['br', 'rc'], rc: ['br', 'rc'], pd: ['pd', 'pdc'], pdc: ['pd', 'pdc'], mg: ['mg', 'mgc'], mgc: ['mg', 'mgc'], sh: ['sh', 'shadow'], shadow: ['sh', 'shadow'], bw: ['bw', 'sides'], bs: ['bs', 'sides'], bc: ['bc', 'sides']};
    /** les réglages changés entre deux styles (avec ceux qui vont avec : coins ↔ chaque coin, ombre ↔ ombre sur mesure…) */
    function changedProps(a, b) {
        const K = C(), x = K.clean(a || {}), y = K.clean(b || {}), out = new Set();
        new Set([...Object.keys(x), ...Object.keys(y)]).forEach(k => { if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) (LINKED[k] || [k]).forEach(g => out.add(g)); });
        return [...out];
    }
    const strip = (st, props) => { const o = {...(st || {})}; props.forEach(k => delete o[k]); return C().clean(o); };
    /** les règles de page et exceptions qui ont un de ces réglages */
    const touched = props => entries().filter(e => e.lvl !== 'app' && e.set && props.some(k => e.style && k in e.style)); // (ici, blocs et pages)
    /** « 1 règle de page, 2 règles de blocs et 3 exceptions » */
    const partsOf = list => { const c = lvl => list.filter(e => e.lvl === lvl).length, np = c('page'), nb = c('bloc'), ni = c('item');
        const parts = [np && T(np > 1 ? '{n} règles de page' : '{n} règle de page', {n: np}), nb && T(nb > 1 ? '{n} règles de blocs' : '{n} règle de bloc', {n: nb}), ni && T(ni > 1 ? '{n} exceptions' : '{n} exception', {n: ni})].filter(Boolean);
        return parts.length > 1 ? T('{a} et {b}', {a: parts.slice(0, -1).join(', '), b: parts[parts.length - 1]}) : parts[0] || ''; };
    const SCOPE_FAMS = ['all', 'card'];
    if (C()?.app) C().app.editHook = ({fam, before, opts}) => {
        if (!SCOPE_FAMS.includes(fam) || ro()) return opts;
        let scope = 'free'; if (!server) loadServer().then(() => { const pop = document.querySelector('.cadre-pop [data-cadres-scope-n]'); if (pop) count(pop.closest('.cadre-pop')); });
        let now = null; // le style en cours dans le panneau (onLive le donne avant qu'il soit gardé)
        const props = () => changedProps(before[fam], now || C().app.read()[fam]);
        const count = pop => {
            const el = pop.querySelector('[data-cadres-scope-n]'); if (!el) return;
            const list = touched(props());
            el.textContent = scope === 'all' ? (list.length ? T('{list} seront changées', {list: partsOf(list)}) : T('Aucune règle de page ni exception n’a ce réglage.'))
                : T('Les règles de page et les exceptions gardent leur propre réglage.');
        };
        opts.extra = () => `<div class="cadre-grp cadres-scope"><h4>${esc(T('À qui ?'))}</h4>${window.LCNDA_UI.segmented({tag: 'div', cls: 'cadre-seg', attrs: 'data-cadres-scope-seg', items: [['free', 'Seulement les cadres sans règle à eux'], ['all', 'Tous les cadres, même ceux qui ont leur règle']].map(([v, l]) => ({on: scope === v, attrs: `data-cadres-scope="${v}"`, html: esc(T(l))}))})}<p class="muted cadres-scope-n" data-cadres-scope-n aria-live="polite"></p></div>`;
        opts.onLive = (pop, st) => {
            now = st || null; count(pop);
            if (pop.__scope) return; pop.__scope = true;
            pop.addEventListener('click', e => { const b = e.target.closest?.('[data-cadres-scope]'); if (!b) return; scope = b.dataset.cadresScope;
                pop.querySelectorAll('[data-cadres-scope]').forEach(x => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); }); count(pop); });
        };
        Object.defineProperty(opts, 'ownUndo', {configurable: true, get: () => scope === 'all' && touched(props()).length > 0});
        opts.after = async (st, changed) => {
            if (!changed || scope !== 'all') return;
            const ps = props(), list = touched(ps); if (!list.length) return;
            const after = C().app.read(), snap = snapLocal(), sv = list.filter(x => x.id.startsWith('sv:')).map(x => [x, x.style]);
            for (const x of list) await x.set(strip(x.style, ps));
            refreshAll(); C().app.draw?.();
            A().undoToast?.(T('Cadres de l’app changés pour tous les cadres ({list})', {list: partsOf(list)}),
                {undo: async () => { putLocal(snap); C().app.write(before); for (const [x, st0] of sv) await x.set(st0); await loadServer(); refreshAll(); C().app.draw?.(); },
                    redo: async () => { C().app.write(after); for (const x of list) await x.set(strip(x.style, ps)); await loadServer(); refreshAll(); C().app.draw?.(); }});
        };
        return opts;
    };
    function mountOverview() {
        const host = document.getElementById('my-presets'); const app = host?.querySelector('[data-cadres-app]');
        if (!app || host.querySelector('[data-cadres-all]')) return;
        const box = document.createElement('div'); box.className = 'cadres-app cadres-all'; box.dataset.cadresAll = '1';
        app.after(box); box.addEventListener('click', onOverview);
        drawOverview(box);
        loadServer().then(() => { if (box.isConnected) drawOverview(box); });
    }
    if (typeof MutationObserver === 'function') { let mq = false; new MutationObserver(() => { if (mq) return; mq = true; requestAnimationFrame(() => { mq = false; mountOverview(); }); }).observe(document.documentElement, {childList: true, subtree: true}); }

    ext.cadresPages = {KINDS, ALL, KEY, editPage, pageTarget, markFrames, targetOf, locateType, read, write, current, pageId, paint, edit, editItem, dropItem, hasOwn, reset, open, itemKey, frameKey, frameOf, isFrame, locate, menuTarget, entries, drawOverview, loadServer};
})();
