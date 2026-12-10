/* LCNDA — ⚙︎ « Disposition des blocs » : ranger les blocs d'une page (ou d'un sous-onglet), comme la fiche d'un village
 * (heritage-more.js : ordre, montré, largeur) et la fiche d'une personne (⋯ d'un bloc, ⠿ sur la page).
 *
 *   const ctl = LCNDA_EXT.pageBlocs.mount(racine, {
 *       store: 'genealogie-succ-blocs',   // la clé localStorage (un JSON indexé par page : {page: {order, hidden, width}})
 *       page: 'dossier',                  // la page (ou le sous-onglet) dans ce JSON : [a-z][a-z0-9_.]
 *       eyebrow: '⚖️ Dossier de succession · 📁 Dossier',   // le petit titre de la fenêtre
 *       scope: 'Pour tous les dossiers.',  // à qui vaut la disposition (en tête de la fenêtre)
 *       unwrap: '.succ-grid2, .sd',       // des conteneurs défaits : leurs enfants sont des blocs (display: contents)
 *       half: '.succ-grid2',              // les blocs venus de ces conteneurs : ½ au départ
 *       skip: '.x',                       // ce qui n'est pas un bloc
 *       keys: [['[data-x]', 'cle']], labels: {cle: 'Libellé'}, widths: {cle: '6'},
 *   }) → {apply(), open(ancre), arrange(oui), blocks()}
 *
 * Les blocs : les enfants de la racine (et de ce qu'on défait). Chacun reçoit une clé stable (data-bloc-key : celle posée par la page,
 * sinon tirée de ses attributs data-…, de sa classe, jamais de son texte traduit) — aussi la clé de son 🖼 cadre (heritage-cadres-pages.js).
 * Un bouton (une tuile) est mis dans une petite boîte (.pb-tile) pour porter son ⋯.
 * Rien n'est déplacé dans la page : la racine devient une grille de 12 colonnes (.pb-flow), chaque bloc y prend sa place (order)
 * et sa largeur (--pb-span : ¼ ⅓ ½ ⅔ ¾ ou pleine) ; un bloc masqué est caché (il reste dans l'organiseur pour revenir).
 * Sur la page : un petit ⋯ sur chaque bloc (↑ ↓, Largeur, Masquer, 🖼 Cadre…, ✥ Ranger sur la page, ⚙︎ Disposition des blocs…),
 * et « ✥ Ranger sur la page » (⠿ à glisser, ↑ ↓, la largeur, Montrer, sur le bloc lui-même).
 * La fenêtre : ⠿ glisser, ↑ ↓, largeur, « Montrer », 🖼, « ↺ Remettre comme au départ » et ↶ Annuler, jamais de question.
 * Mode consultation (body.is-kiosk, LCNDA_GUEST, mode simple, base en lecture seule) : la disposition se voit, rien ne se change.
 * Essais : tests/test-succ-blocs.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const ro = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open') || document.documentElement.classList.contains('base-readonly');
    /** [valeur, signe, nom] — comme ailleurs (fiche, village, sections) */
    const WIDTHS = [['3', '¼', '1/4'], ['4', '⅓', '1/3'], ['6', '½', '1/2'], ['8', '⅔', '2/3'], ['9', '¾', '3/4'], ['12', '1', 'pleine largeur']];
    const okW = w => WIDTHS.some(x => x[0] === String(w));
    const wName = w => { const x = WIDTHS.find(y => y[0] === String(w)); return x ? (x[0] === '12' ? T('pleine largeur') : x[2]) : ''; };
    const okKey = k => typeof k === 'string' && /^[a-z][a-z0-9_]{0,39}$/.test(k);
    const okPage = p => typeof p === 'string' && /^[a-z][a-z0-9_.]{0,59}$/.test(p);
    const okStore = s => typeof s === 'string' && /^genealogie-[a-z]+(-[a-z]+)*$/.test(s);
    const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
    const keys = a => (Array.isArray(a) ? [...new Set(a.filter(okKey))].slice(0, 200) : []);

    /* ═════════ Le réglage : {page: {order: [clé], hidden: [clé], width: {clé: '6'}}} — tout ce qui est lu est vérifié ═════════ */
    function cleanLay(o) {
        const x = isObj(o) ? o : {}, width = {};
        if (isObj(x.width)) Object.entries(x.width).slice(0, 200).forEach(([k, w]) => { if (okKey(k) && okW(w)) width[k] = String(w); });
        return {order: keys(x.order), hidden: keys(x.hidden), width};
    }
    const emptyLay = l => !l.order.length && !l.hidden.length && !Object.keys(l.width).length;
    function readAll(store) {
        if (!okStore(store)) return {};
        let o = null; try { o = JSON.parse(localStorage.getItem(store) || '{}'); } catch (_) { o = null; }
        const out = {}; if (isObj(o)) Object.entries(o).forEach(([p, l]) => { if (okPage(p)) { const c = cleanLay(l); if (!emptyLay(c)) out[p] = c; } });
        return out;
    }
    const getLay = (store, page) => cleanLay(readAll(store)[page]);
    function setLay(store, page, lay) {
        if (!okStore(store) || !okPage(page)) return;
        const all = readAll(store), c = cleanLay(lay);
        if (emptyLay(c)) delete all[page]; else all[page] = c;
        try { if (Object.keys(all).length) localStorage.setItem(store, JSON.stringify(all)); else localStorage.removeItem(store); } catch (_) {}
        try { window.dispatchEvent(new CustomEvent('lcnda:page-blocs', {detail: {store, page}})); } catch (_) {}
    }

    /* ═════════ Les blocs d'une racine ═════════ */
    const SKIPTAG = /^(SCRIPT|STYLE|TEMPLATE|DIALOG|LINK|META|BR|HR)$/;
    const TILE = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|IMG)$/;
    const OWN = '.pb-more, .pb-bar, .pb-note';
    const NOISE = /^data-(bloc-key|ia-|i18n|lc-|cadre|ui-|ph-|tip|help|tour|ord-|dnd-|state|open|hidden|pb-|probe|title|label|count|n$|i$|v$)/;
    const GENERIC = new Set(['succ-box', 'sd-sec', 'card', 'panel', 'maintenance-panel', 'ui-notice', 'muted', 'ui-hint', 'empty-line', 'empty-card', 'button', 'small', 'secondary', 'item-title-row', 'card-grid', 'page', 'pb-tile', 'pb-b', 'ui-card', 'h-panel', 'notice', 'hint']);
    const slug = s => { let v = String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36); if (v && !/^[a-z]/.test(v)) v = 'b_' + v; return v.slice(0, 36); };
    const safeMatch = (el, sel) => { try { return !!sel && el.matches(sel); } catch (_) { return false; } };
    const inner = el => (el.classList.contains('pb-tile') ? el.firstElementChild || el : el);
    /** la clé d'un bloc : posée par la page, donnée par l'appelant, sinon tirée de ses attributs data-…, puis de sa classe (jamais de son texte) */
    function deriveKey(el, cfg) {
        const x = inner(el);
        for (const [sel, k] of cfg.keys || []) if (okKey(k) && (safeMatch(x, sel) || safeMatch(el, sel))) return k;
        for (const a of x.attributes || []) {
            if (!a.name.startsWith('data-') || NOISE.test(a.name)) continue;
            const v = /^[a-z_-]{1,24}$/i.test(a.value) ? '_' + a.value : '';
            const k = slug(a.name.slice(5) + v); if (k) return k;
        }
        const c = [...x.classList].find(n => !GENERIC.has(n) && !/^(is|has|pb|cadre|lc)-/.test(n) && /^[a-z][a-z0-9_-]{1,40}$/i.test(n));
        if (c) return slug(c);
        const g = [...x.classList].find(n => /^[a-z][a-z0-9_-]{1,40}$/i.test(n) && !/^(is|has|pb|cadre|lc)-/.test(n));
        return slug(`${x.tagName.toLowerCase()}_${g || 'bloc'}`) || 'bloc';
    }
    const LETTERS = 'bcdefghijklmnopqrstuvwxyz';
    function uniq(k, used) { if (!used.has(k)) return k; for (const l of LETTERS) { const v = `${k.slice(0, 37)}_${l}`; if (!used.has(v)) return v; } let n = 0, v; do v = `${k.slice(0, 30)}_x${LETTERS[n % 25]}${LETTERS[Math.floor(n / 25) % 25]}`; while (used.has(v) && ++n < 600); return v; }
    /** les blocs, dans l'ordre de la page : [{el, key, from}] (from : le conteneur défait d'où il vient) */
    function scan(root) {
        const cfg = root.__pb, out = [], used = new Set(), fixed = [];
        const visit = (parent, depth, from) => {
            for (const c0 of [...parent.children]) {
                let c = c0;
                if (SKIPTAG.test(c.tagName) || c.matches(OWN) || (cfg.skip && safeMatch(c, cfg.skip))) continue;
                if (depth < 3 && (c.classList.contains('pb-unwrap') || (cfg.unwrap && safeMatch(c, cfg.unwrap)))) { c.classList.add('pb-unwrap'); visit(c, depth + 1, c); continue; }
                if (cfg.isBlock && !c.classList.contains('pb-b') && !cfg.isBlock(c)) { fixed.push({el: c, after: out.length}); continue; } // pas un bloc (en-tête, onglets, une ligne d'aide) : reste à sa place, toute la largeur
                if (TILE.test(c.tagName)) { if (c.hidden) continue; const w = document.createElement('div'); w.className = 'pb-tile'; c.replaceWith(w); w.appendChild(c); c = w; }
                if (!c.classList.contains('is-pb-off') && (c.hidden || (cfg.lazy && !c.getClientRects().length))) continue; // caché par la page elle-même : pas un bloc (pour l'instant)
                let key = okKey(c.dataset.blocKey) && !used.has(c.dataset.blocKey) ? c.dataset.blocKey : uniq(deriveKey(c, cfg), used);
                used.add(key);
                if (c.dataset.blocKey !== key) c.dataset.blocKey = key;
                out.push({el: c, key, from});
            }
        };
        visit(root, 0, null);
        out.fixed = fixed;
        return out;
    }
    const HEAD = ':scope > h2, :scope > h3, :scope > h4, :scope > summary, :scope > legend, :scope > header h3, :scope > div > h3, :scope > div > h2, .succ-recap-l, h3, h2, h4, summary, legend';
    function labelOf(b, cfg) {
        if (cfg.labels && cfg.labels[b.key]) return T(cfg.labels[b.key]);
        const x = inner(b.el); let h = null; try { h = x.querySelector('.ui-card-name') || x.querySelector(HEAD); } catch (_) { h = null; }
        let s = h ? h.textContent.replace(/⋯/g, '') : ''; // (le nom d'une fiche ; un <summary> « ⋯ » n'est pas un titre)
        if (!s.trim()) { const c = x.cloneNode(true); c.querySelectorAll?.(`${OWN}, script, style, svg, table, select, textarea`).forEach(n => n.remove()); s = c.getAttribute?.('aria-label') || c.textContent || ''; }
        s = s.replace(/⋯/g, '').replace(/\s+/g, ' ').trim();
        return s.length > 64 ? s.slice(0, 62).trim() + '…' : s || b.key;
    }
    /** l'ordre complet : celui gardé (les blocs absents d'ici y restent), un bloc nouveau se met après son voisin d'avant dans la page */
    function mergeFull(nat, saved) {
        const out = saved.filter((k, i) => saved.indexOf(k) === i);
        nat.forEach((k, i) => { if (out.includes(k)) return; let j = i - 1; while (j >= 0 && !out.includes(nat[j])) j--; out.splice(j < 0 ? 0 : out.indexOf(nat[j]) + 1, 0, k); });
        return out;
    }
    const defWidth = (b, cfg) => (cfg.widths && okW(cfg.widths[b.key]) ? String(cfg.widths[b.key]) : b.el.classList.contains('pb-tile') ? '3' : b.from && cfg.half && safeMatch(b.from, cfg.half) ? '6' : cfg.natW?.[b.key] || '12');
    /** la largeur d'un bloc dans la page telle qu'elle est dessinée (avant notre grille) : la plus proche de ¼ ⅓ ½ ⅔ ¾ 1 */
    function measure(root, blocks) {
        const W = root.clientWidth || root.getBoundingClientRect().width; if (!W) return;
        const nat = root.__pb.natW = root.__pb.natW || {}, solo = root.__pb.natSolo = root.__pb.natSolo || {};
        // un bloc seul sur sa ligne dans une page « l'un sous l'autre » : toute la ligne (12) — sa propre largeur (max-width, marges) s'y retrouve
        // telle quelle ; arrondi à ¾ il rétrécissait (ex. un panneau de 750 px sur 1005 : ¾ = 665 px). Une grille ou un flex : la part mesurée.
        const own = /^(inline-)?(grid|flex)$/.test(root.__pbNatDisp || ''), rc = new Map(blocks.filter(b => !b.el.hidden).map(b => [b.key, b.el.getBoundingClientRect()]));
        const alone = (k, a) => ![...rc].some(([k2, o]) => k2 !== k && o.height > 0 && o.top < a.bottom - 1 && o.bottom > a.top + 1);
        blocks.forEach(b => { if (nat[b.key] || b.el.hidden) return; const a = rc.get(b.key), r = a.width / W; if (!r) return; if (!own && alone(b.key, a)) { nat[b.key] = '12'; solo[b.key] = 1; return; } let best = '12', d = 9; WIDTHS.forEach(([v]) => { const e = Math.abs(Number(v) / 12 - r); if (e < d - 0.001) { d = e; best = v; } }); nat[b.key] = best; });
    }
    /** l'état d'une racine : {blocks, order (présents), full, lay, widthOf(k), isOff(k)} */
    function stateOf(root) {
        const cfg = root.__pb, blocks = root.__pbBlocks || scan(root), nat = blocks.map(b => b.key), lay = getLay(cfg.store, cfg.page);
        const full = mergeFull(nat, lay.order), order = full.filter(k => nat.includes(k));
        const by = new Map(blocks.map(b => [b.key, b]));
        return {blocks, by, order, full, lay, widthOf: k => lay.width[k] || (by.has(k) ? defWidth(by.get(k), cfg) : '12'), isOff: k => lay.hidden.includes(k), label: k => (by.has(k) ? labelOf(by.get(k), cfg) : k)};
    }
    /** garde un changement : fn(lay, order) change lay et/ou order (les présents, dans l'ordre) */
    function change(root, fn) {
        const cfg = root.__pb, s = stateOf(root), before = JSON.parse(JSON.stringify(s.lay)), order = s.order.slice(), lay = JSON.parse(JSON.stringify(s.lay));
        fn(lay, order);
        let i = 0; lay.order = s.full.map(k => (s.order.includes(k) ? order[i++] : k)).filter(Boolean);
        if (lay.order.join() === mergeFull(s.blocks.map(b => b.key), []).join() && !getLay(cfg.store, cfg.page).order.length) lay.order = []; // rien de changé dans l'ordre : rien de gardé
        Object.keys(lay.width).forEach(k => { if (s.by.has(k) && lay.width[k] === defWidth(s.by.get(k), cfg) && !(cfg.natSolo?.[k] && lay.width[k] === '12' && !cfg.widths?.[k])) delete lay.width[k]; });
        setLay(cfg.store, cfg.page, lay);
        apply(root);
        return before;
    }
    const restore = (root, before) => { setLay(root.__pb.store, root.__pb.page, before); if (root.isConnected) apply(root); ROOTS.forEach(r => { if (r !== root && r.isConnected && r.__pb.store === root.__pb.store && r.__pb.page === root.__pb.page) apply(r); }); };

    /* ═════════ Poser la disposition ═════════ */
    const ROOTS = new Set();
    function moreBtn(b, cfg) {
        const host = b.el.tagName === 'DETAILS' ? b.el.querySelector(':scope > summary') || b.el : b.el;
        let btn = host.querySelector(':scope > .pb-more');
        if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pb-more'; btn.textContent = '⋯'; host.appendChild(btn); }
        let clip = false; try { const cs = getComputedStyle(b.el); clip = cs.overflowX !== 'visible' || cs.overflowY !== 'visible'; } catch (_) {}
        btn.classList.toggle('is-in', clip); // un bloc qui coupe ce qui dépasse (un tableau qui défile) : le ⋯ va dedans, dans le coin
        if (host === b.el) { requestAnimationFrame(() => roomFor(b.el, btn)); setTimeout(() => roomFor(b.el, btn), 900); setTimeout(() => roomFor(b.el, btn), 2500); } // le contenu arrive parfois après (une liste chargée)
        const lab = T('Plus d’actions sur le bloc « {name} »', {name: labelOf(b, cfg)});
        if (btn.getAttribute('aria-label') !== lab) { btn.setAttribute('aria-label', lab); btn.title = T('Ce bloc : sa place, sa largeur, le montrer, son cadre'); btn.setAttribute('aria-haspopup', 'menu'); }
        return btn;
    }
    /** le ⋯ ne se pose pas sur un bouton du bloc (« Dans le traitement de texte »…) : la rangée du haut qu'il couvrirait lui laisse sa place */
    function roomFor(el, btn, pass = 0) {
        if (!btn.isConnected || !el.isConnected) return; const r = btn.getBoundingClientRect(); if (!r.width) return;
        const hit = [...el.querySelectorAll('button, a, select, input, .ui-chip, [role="button"]')].find(x => { if (x === btn || btn.contains(x) || x.closest('.pb-bar')) return false; const q = x.getBoundingClientRect(); return q.width && q.left < r.right + 4 && q.right > r.left - 4 && q.top < r.bottom + 4 && q.bottom > r.top - 4; });
        let hit2 = hit;
        if (!hit2) { // 🧩 un titre ou un texte sous le ⋯ (ex. « À FAIRE DANS 1 J » d'une petite tuile) : le texte lui-même, mot à mot
            const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, k = 0; const rg = document.createRange();
            while ((n = tw.nextNode()) && k++ < 300) {
                if (!n.nodeValue.trim() || btn.contains(n) || n.parentElement?.closest('.pb-bar, .pb-more')) continue;
                rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (!q.width) continue; if (q.top > r.bottom + 4) break;
                if (q.left < r.right + 4 && q.right > r.left - 4 && q.top < r.bottom + 4 && q.bottom > r.top - 4) { hit2 = n.parentElement; break; }
            }
        }
        if (!hit2) return; const hitEl = hit2; let row = hitEl; while (row.parentElement && row.parentElement !== el) row = row.parentElement;
        if (pass >= 2) { el.classList.add('pb-room-top'); return; } // toujours dessus (un tableau, une ligne pleine) : une petite marge en haut du bloc, le ⋯ y tient seul
        if ((row !== hitEl || !hit) && row.parentElement === el && !row.classList.contains('pb-room')) row.classList.add('pb-room');
        else pass = 1; // le bouton touché est posé seul dans le bloc (ex. le × d'une astuce) : au tour suivant, une petite bande en haut
        requestAnimationFrame(() => roomFor(el, btn, pass + 1));
    }
    function barHtml(k, s, i, n) {
        const lab = s.label(k), w = s.widthOf(k), off = s.isOff(k);
        return `<span class="pb-grip" draggable="true" data-pb-grip="${esc(k)}" tabindex="0" role="button" title="${esc(T('Glisser pour déplacer (ou Alt + ↑ ↓)'))}" aria-label="${esc(T('Déplacer « {name} » : glisse, ou Alt + ↑ / ↓', {name: lab}))}">⠿</span>`
            + `<button type="button" class="pb-bb" data-pb-bmove="-1"${i ? '' : ' disabled'} aria-label="${esc(T('Monter « {name} »', {name: lab}))}">↑</button><button type="button" class="pb-bb" data-pb-bmove="1"${i < n - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre « {name} »', {name: lab}))}">↓</button>`
            + `<select class="pb-bsel" data-pb-bwidth aria-label="${esc(T('Largeur de « {name} »', {name: lab}))}">${WIDTHS.map(([v, sg]) => `<option value="${v}"${v === w ? ' selected' : ''}>${esc(v === '12' ? T('pleine') : sg)}</option>`).join('')}</select>`
            + `<label class="pb-bshow"><input type="checkbox" data-pb-bshow${off ? '' : ' checked'}> ${esc(T('Montrer'))}</label>`;
    }
    function apply(root) {
        if (!root || !root.__pb) return;
        const cfg = root.__pb, lock = ro() || (cfg.ro && cfg.ro());
        root.__pbBusy = true;
        try {
            root.__pbBlocks = scan(root);
            const s = stateOf(root), arr = !!root.__pbArr && !lock;
            // cfg.lazy : la page reste telle qu'elle est dessinée tant que rien n'est rangé (seulement le ⋯ et masquer) ; la grille vient au premier ordre ou à la première largeur
            const flow = !cfg.lazy || arr || s.lay.order.length > 0 || Object.keys(s.lay.width).length > 0;
            // la disposition propre de la racine (lue une fois, avant nos classes) : une grille de fiches (.ui-cards, auto-fill) ou un flex
            // garde la sienne tant qu'aucune largeur n'est choisie — ↑ ↓ et ⠿ ne changent que l'ordre, chaque bloc garde exactement sa taille
            if (cfg.lazy && root.__pbNatDisp == null) { let d = ''; try { if (!root.classList.contains('pb-flow') && !root.classList.contains('pb-order')) d = getComputedStyle(root).display; } catch (_) {} root.__pbNatDisp = d; }
            if (cfg.lazy && root.__pbNatGap == null) { let g = ''; try { if (/^(inline-)?(grid|flex)$/.test(root.__pbNatDisp)) { const v = parseFloat(getComputedStyle(root).columnGap); if (v > 0 && v < 80) g = v + 'px'; } } catch (_) {} root.__pbNatGap = g; }
            const own = flow && !!cfg.lazy && /^(inline-)?(grid|flex)$/.test(root.__pbNatDisp) && !Object.keys(s.lay.width).length;
            // les largeurs « comme dessinées » : mesurées tant que la page est dessinée par elle-même (sans notre grille de 12)
            if (cfg.lazy && !root.classList.contains('pb-flow')) measure(root, s.blocks);
            root.classList.toggle('pb-flow', flow && !own);
            // la grille de 12 d'une grille de fiches garde son écart (¼ = la largeur d'une fiche, au pixel près)
            if (cfg.lazy && root.__pbNatGap) { const g = flow && !own ? root.__pbNatGap : ''; if (root.style.columnGap !== g) root.style.columnGap = g; }
            root.classList.toggle('pb-order', own);
            const fixed = s.blocks.fixed || [];
            fixed.forEach(f => { const nb = s.blocks[f.after], o = !flow ? '' : f.after === 0 ? String(-1000 + fixed.indexOf(f)) : !nb ? String(100000 + fixed.indexOf(f)) : String((s.order.indexOf(nb.key) + 1) * 2 - 1); f.el.classList.toggle('pb-fixed', flow); if (f.el.style.order !== o) f.el.style.order = o; });
            root.classList.toggle('is-pb-arranging', arr);
            // ✥ en rangeant, nos ↑ ↓ ne sont pas une liste pour le ⠿ commun (heritage-dnd.js) : il ne touche pas aux blocs
            if (arr) { root.setAttribute('data-ord-off', ''); root.setAttribute('data-dnd-off', ''); } else if (root.hasAttribute('data-ord-off') && !cfg.ordOff) { root.removeAttribute('data-ord-off'); root.removeAttribute('data-dnd-off'); }
            root.classList.toggle('is-pb-ro', !!lock);
            s.blocks.forEach(b => {
                const el = b.el, i = s.order.indexOf(b.key), w = s.widthOf(b.key), off = s.isOff(b.key);
                el.classList.add('pb-b');
                if (!flow) { if (el.style.order) el.style.order = ''; if (el.style.getPropertyValue('--pb-span')) el.style.removeProperty('--pb-span'); }
                else { if (el.style.order !== String((i + 1) * 2)) el.style.order = String((i + 1) * 2); if (el.style.getPropertyValue('--pb-span') !== w) el.style.setProperty('--pb-span', w); }
                el.classList.toggle('is-pb-narrow', Number(w) <= 4);
                // seul sur sa ligne et rien de choisi : il garde sa propre largeur (max-width) dans la ligne entière (page-blocs.css)
                el.classList.toggle('is-pb-natw', !!(cfg.natSolo?.[b.key] && !s.lay.width[b.key]));
                if (off && !arr) { if (!el.hidden) el.hidden = true; el.classList.add('is-pb-off'); el.classList.remove('is-pb-ghost'); }
                else { if (el.classList.contains('is-pb-off') && el.hidden) el.hidden = false; el.classList.toggle('is-pb-off', off); el.classList.toggle('is-pb-ghost', off && arr); }
                if (lock) { el.querySelectorAll(':scope > .pb-more, :scope > summary > .pb-more, :scope > .pb-bar').forEach(x => x.remove()); return; }
                moreBtn(b, cfg);
                let bar = el.querySelector(':scope > .pb-bar');
                if (arr) { if (!bar) { bar = document.createElement('div'); bar.className = 'pb-bar'; bar.setAttribute('role', 'group'); el.insertBefore(bar, el.firstChild); } const h = barHtml(b.key, s, i, s.order.length); if (bar.__h !== h) { bar.innerHTML = h; bar.__h = h; bar.setAttribute('aria-label', T('Ranger « {name} »', {name: s.label(b.key)})); } }
                else bar?.remove();
            });
            let note = root.querySelector(':scope > .pb-note');
            if (root.__pbArr && !lock) {
                if (!note) { note = document.createElement('div'); note.className = 'pb-note'; root.insertBefore(note, root.firstChild); }
                const h = `<span>✥ ${esc(T('Ranger les blocs : glisse ⠿ (ou ↑ ↓), choisis la largeur, décoche « Montrer » pour masquer un bloc.'))}</span><button type="button" class="button small secondary" data-pb-org>⚙︎ ${esc(T('Disposition des blocs…'))}</button><button type="button" class="button small" data-pb-done>✓ ${esc(T('Terminé'))}</button>`;
                if (note.__h !== h) { note.innerHTML = h; note.__h = h; }
            } else note?.remove();
        } finally { root.__pbObs?.takeRecords(); root.__pbBusy = false; }
        try { ext.cadresPages?.paint?.(); } catch (_) {}
    }
    function schedule(root) { if (root.__pbQ) return; root.__pbQ = requestAnimationFrame(() => { root.__pbQ = 0; if (!root.isConnected) { root.__pbObs?.disconnect(); ROOTS.delete(root); return; } apply(root); }); }
    function mount(root, cfg = {}) {
        if (!(root instanceof Element) || !okStore(cfg.store) || !okPage(cfg.page)) return null;
        const same = root.__pb && root.__pb.store === cfg.store && root.__pb.page === cfg.page;
        root.__pb = {...cfg}; root.dataset.pbRoot = cfg.page; root.dataset.pbStore = cfg.store;
        if (!same) root.__pbArr = false;
        ROOTS.add(root);
        apply(root);
        if (!root.__pbObs && typeof MutationObserver !== 'undefined') {
            const mo = new MutationObserver(recs => {
                if (root.__pbBusy) return;
                if (!root.isConnected) { mo.disconnect(); ROOTS.delete(root); return; }
                if (recs.some(r => r.target === root || r.target.classList?.contains('pb-unwrap') || r.target.classList?.contains('pb-b') || r.target.tagName === 'SUMMARY' || [...r.removedNodes].some(n => n.nodeType === 1 && n.matches?.('.pb-more, .pb-b')))) schedule(root);
            });
            mo.observe(root, {childList: true, subtree: true});
            root.__pbObs = mo;
        }
        return ctl(root);
    }
    const ctl = root => ({apply: () => apply(root), open: a => open(root, a), arrange: on => arrange(root, on), blocks: () => stateOf(root).order.map(k => ({key: k, label: stateOf(root).label(k)}))});
    const rootOf = el => el?.closest?.('[data-pb-root]') || null;
    const rootHere = () => { const all = [...document.querySelectorAll('#workspace [data-pb-root]')].filter(r => r.__pb && r.getClientRects().length); return all[all.length - 1] || [...ROOTS].find(r => r.isConnected) || null; };

    /* ═════════ Les gestes ═════════ */
    const undoMsg = (msg, root, before) => { const undo = () => restore(root, before); if (A().undoToast) A().undoToast(msg, {icon: '↶', undo}); else toast(msg); };
    function move(root, k, dir, {undo = true} = {}) {
        let moved = false;
        const before = change(root, (lay, order) => { const i = order.indexOf(k), j = i + dir; if (i < 0 || j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; moved = true; });
        if (moved && undo) undoMsg(T('« {name} » déplacé', {name: stateOf(root).label(k)}), root, before);
        return moved ? before : null;
    }
    function moveTo(root, k, to, after) {
        return change(root, (lay, order) => { const i = order.indexOf(k); if (i < 0 || k === to) return; order.splice(i, 1); const j = order.indexOf(to); order.splice(j < 0 ? order.length : j + (after ? 1 : 0), 0, k); });
    }
    const setWidth = (root, k, w) => change(root, lay => { if (okW(w)) lay.width[k] = String(w); });
    const setShown = (root, k, on) => change(root, lay => { lay.hidden = lay.hidden.filter(x => x !== k); if (!on) lay.hidden.push(k); });
    function resetAll(root) { const cfg = root.__pb, before = getLay(cfg.store, cfg.page); setLay(cfg.store, cfg.page, {}); apply(root); return before; }
    function arrange(root, on) {
        if (ro() || !root?.__pb) return;
        root.__pbArr = on === undefined ? !root.__pbArr : !!on;
        apply(root);
        if (root.__pbArr) { root.querySelector('.pb-grip')?.focus({preventScroll: true}); root.querySelector('.pb-note')?.scrollIntoView?.({block: 'nearest'}); }
    }

    /** sur un écran étroit (page-blocs.css, max-width 760px) chaque bloc prend toute la ligne : la largeur choisie revient sur un grand écran */
    const NARROW = 'Sur un écran étroit (téléphone), chaque bloc prend toute la largeur.';
    const narrow = () => { try { return matchMedia('(max-width: 760px)').matches; } catch (_) { return false; } };
    /** le ⋯ d'un bloc */
    function blockMenu(btn) {
        const el = btn.closest('.pb-b'), root = rootOf(el); if (!el || !root || ro()) return;
        const k = el.dataset.blocKey, s = stateOf(root), i = s.order.indexOf(k), lab = s.label(k), w = s.widthOf(k), CP = ext.cadresPages;
        const items = [
            {icon: '↑', label: T('Monter'), disabled: i <= 0, run: () => move(root, k, -1)},
            {icon: '↓', label: T('Descendre'), disabled: i >= s.order.length - 1, run: () => move(root, k, 1)},
            {icon: '↔', label: T('Largeur : {w} ▸', {w: wName(w)}), ...(narrow() ? {help: T(NARROW)} : {}), run: () => UI().menuAt(btn, WIDTHS.map(([v, sg]) => ({icon: v === w ? '✓' : sg, label: wName(v), run: () => { const b = setWidth(root, k, v); undoMsg(T('Largeur de « {name} » : {w}', {name: lab, w: wName(v)}), root, b); }})), {title: T('Largeur')})},
            {icon: '🙈', label: T('Masquer le bloc'), help: T('il reste dans « Disposition des blocs… » pour revenir'), run: () => { const b = setShown(root, k, false); undoMsg(T('« {name} » masqué', {name: lab}), root, b); }},
            '-',
            ...(CP?.editItem ? [{icon: '🖼', label: T('Cadre…'), help: T('Le trait, la couleur, les coins et l’ombre de ce bloc'), run: () => CP.editItem(el, btn.isConnected ? btn : el)},
                ...(CP.hasOwn?.(el) ? [{icon: '↺', label: T('Comme les autres'), help: T('Retirer le cadre propre à ce bloc'), run: () => CP.dropItem(el)}] : [])] : []),
            '-',
            {icon: '✥', label: root.__pbArr ? T('Fini de ranger sur la page') : T('Ranger sur la page'), help: T('⠿ et la largeur sur chaque bloc'), run: () => arrange(root)},
            {icon: '⚙︎', label: T('Disposition des blocs…'), run: () => open(root, btn)},
        ];
        UI().menuAt?.(btn, items, {title: lab});
    }

    /* ═════════ La fenêtre « ⚙︎ Disposition des blocs » ═════════ */
    function open(root, anchor) {
        root = root || rootHere();
        if (ro() || !root?.__pb || typeof ext.openDialog !== 'function') return null;
        const cfg = root.__pb, undo = [];
        const push = before => { undo.push(JSON.stringify(before)); if (undo.length > 60) undo.shift(); };
        const body = () => {
            const s = stateOf(root), n = s.order.length, shown = s.order.filter(k => !s.isOff(k)).length;
            const rows = s.order.map((k, i) => { const lab = s.label(k), off = s.isOff(k), w = s.widthOf(k);
                return `<li class="dgs-prow so-row pb-row${off ? ' is-off' : ''}" data-pb-row="${esc(k)}" draggable="true"><span class="dgs-grip pb-dgrip" data-pb-dgrip="${esc(k)}" tabindex="0" role="button" aria-label="${esc(T('Déplacer « {name} » : glisse, ou Alt + ↑ / ↓', {name: lab}))}">⠿</span><span class="dgs-pname">${esc(lab)}</span>
                <span class="dgs-pacts"><button type="button" class="icon-button small" data-pb-up="${esc(k)}" aria-label="${esc(T('Monter « {name} »', {name: lab}))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="icon-button small" data-pb-down="${esc(k)}" aria-label="${esc(T('Descendre « {name} »', {name: lab}))}"${i < n - 1 ? '' : ' disabled'}>↓</button>
                <span class="pb-widths" role="group" aria-label="${esc(T('Largeur de « {name} »', {name: lab}))}">${WIDTHS.map(([v, sg]) => `<button type="button" data-pb-w="${v}" data-pb-wk="${esc(k)}" aria-pressed="${v === w}" title="${esc(wName(v))}">${esc(sg)}</button>`).join('')}</span>
                <label class="ui-toggle dgs-show"><input type="checkbox" data-pb-show="${esc(k)}"${off ? '' : ' checked'} aria-label="${esc(T('Montrer le bloc « {name} »', {name: lab}))}"><i></i>${esc(T('Montrer'))}</label>
                ${ext.cadresPages?.editItem ? `<button type="button" class="icon-button small" data-pb-cadre="${esc(k)}" title="${esc(T('🖼 Cadre…'))}" aria-label="${esc(T('Cadre de « {name} »', {name: lab}))}">🖼</button>` : ''}</span></li>`; }).join('');
            return `<p class="ui-hint">${cfg.scope ? `<b>${esc(T(cfg.scope))}</b> ` : ''}${esc(T('Glisse une ligne (⠿) ou utilise ↑ ↓ pour ranger les blocs ; la largeur (¼, ⅓, ½, ⅔, ¾ ou 1 = pleine) en met plusieurs sur une ligne ; « Montrer » décoché : le bloc disparaît (il reste ici pour revenir) ; 🖼 : son cadre.'))} ${esc(T(NARROW))}</p>
                <div class="dgs-panel so-panel pb-panel" data-ord-off data-dnd-off>${n ? `<ol class="dgs-plist" data-pb-list>${rows}</ol>` : `${window.LCNDA_APP.empty(T('Aucun bloc sur cette page.'))}`}
                <div class="dgs-pfoot"><button type="button" class="button small secondary" data-pb-reset>${esc(T('↺ Remettre comme au départ'))}</button><button type="button" class="button small secondary" data-pb-undo${undo.length ? '' : ' disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-pb-arr>${esc(root.__pbArr ? T('✓ Fini de ranger sur la page') : T('✥ Ranger sur la page'))}</button><span class="muted pb-count">${esc(T('{n} blocs montrés sur {t}', {n: shown, t: n}))}</span></div></div>`;
        };
        const dlg = ext.openDialog({eyebrow: cfg.eyebrow || '', title: T('⚙︎ Disposition des blocs'), submitLabel: T('Fermer'), onSubmit: () => true, body: `<div class="so-dialog pb-dialog" data-pb-body>${body()}</div>`});
        if (!dlg) return null;
        dlg.classList.add('so-modal', 'pb-modal');
        const box = dlg.querySelector('[data-pb-body]');
        const paint = focus => { if (!box.isConnected) return; box.innerHTML = body(); if (focus) { const f = box.querySelector(focus); if (f && !f.disabled) f.focus({preventScroll: true}); else box.querySelector('[data-pb-reset]')?.focus({preventScroll: true}); } };
        const sel = (a, v) => `[${a}="${CSS.escape(v)}"]`;
        box.addEventListener('click', e => {
            const b = e.target.closest?.('button'); if (!b || b.disabled || !box.contains(b)) return;
            const d = b.dataset;
            if (d.pbUp || d.pbDown) { const k = d.pbUp || d.pbDown, bf = move(root, k, d.pbUp ? -1 : 1, {undo: false}); if (bf) push(bf); return paint(sel(d.pbUp ? 'data-pb-up' : 'data-pb-down', k)); }
            if (d.pbW) { push(setWidth(root, d.pbWk, d.pbW)); return paint(`[data-pb-wk="${CSS.escape(d.pbWk)}"][data-pb-w="${d.pbW}"]`); }
            if (d.pbCadre) { const el = stateOf(root).by.get(d.pbCadre)?.el; if (el) { if (el.hidden) toast(T('Ce bloc est masqué : montre-le pour voir son cadre.')); ext.cadresPages.editItem(el, b); } return; }
            if (b.hasAttribute('data-pb-reset')) { push(resetAll(root)); return paint('[data-pb-undo]'); } // ↶ Annuler juste à côté : pas de question, pas de message par-dessus
            if (b.hasAttribute('data-pb-undo')) { const s0 = undo.pop(); if (s0) restore(root, JSON.parse(s0)); return paint(undo.length ? '[data-pb-undo]' : '[data-pb-reset]'); }
            if (b.hasAttribute('data-pb-arr')) { arrange(root); dlg.close?.(); }
        });
        box.addEventListener('change', e => { const c = e.target.closest?.('[data-pb-show]'); if (!c) return; push(setShown(root, c.dataset.pbShow, c.checked)); paint(sel('data-pb-show', c.dataset.pbShow)); });
        box.addEventListener('keydown', e => {
            const g = e.target.closest?.('[data-pb-dgrip], [data-pb-row]'); if (!g || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
            if (!e.target.dataset.pbDgrip && !e.altKey) return;
            e.preventDefault(); const k = g.closest('[data-pb-row]').dataset.pbRow, bf = move(root, k, e.key === 'ArrowUp' ? -1 : 1, {undo: false}); if (bf) push(bf); paint(sel('data-pb-dgrip', k));
        });
        let dragK = '';
        const tgt = e => { const r = e.target.closest?.('[data-pb-row]'); return r && dragK && r.dataset.pbRow !== dragK ? r : null; };
        box.addEventListener('dragstart', e => { const r = e.target.closest?.('[data-pb-row]'); if (!r) return; dragK = r.dataset.pbRow; r.classList.add('is-dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragK); } catch (_) {} });
        box.addEventListener('dragend', () => { dragK = ''; box.querySelectorAll('.is-dragging, .is-drop').forEach(x => x.classList.remove('is-dragging', 'is-drop')); });
        box.addEventListener('dragover', e => { const t = tgt(e); box.querySelectorAll('.is-drop').forEach(x => x !== t && x.classList.remove('is-drop')); if (!t) return; e.preventDefault(); t.classList.add('is-drop'); });
        box.addEventListener('drop', e => { const t = tgt(e); if (!t) return; e.preventDefault(); const s = stateOf(root), from = s.order.indexOf(dragK), to = s.order.indexOf(t.dataset.pbRow); push(moveTo(root, dragK, t.dataset.pbRow, from < to)); dragK = ''; paint(); });
        return dlg;
    }

    /* ═════════ Sur la page : ⋯ d'un bloc, ✥ ranger (⠿ glisser, ↑ ↓, largeur, montrer) ═════════ */
    document.addEventListener('click', e => {
        const t = e.target;
        const m = t.closest?.('.pb-more'); if (m) { e.preventDefault(); e.stopPropagation(); blockMenu(m); return; }
        const o = t.closest?.('[data-pb-open], [data-pb-org]'); if (o) { e.preventDefault(); open(rootOf(o) || rootHere(), o); return; }
        const dn = t.closest?.('[data-pb-done]'); if (dn) { e.preventDefault(); arrange(rootOf(dn), false); return; }
        const bm = t.closest?.('[data-pb-bmove]'); if (bm) { e.preventDefault(); e.stopPropagation(); const el = bm.closest('.pb-b'), r = rootOf(el); if (r) { move(r, el.dataset.blocKey, Number(bm.dataset.pbBmove)); r.querySelector(`[data-bloc-key="${CSS.escape(el.dataset.blocKey)}"] [data-pb-bmove="${bm.dataset.pbBmove}"]`)?.focus({preventScroll: true}); } return; }
        if (t.closest?.('.pb-bar')) e.stopPropagation(); // (un clic sur la barre ne fait rien d'autre : un <summary>, une tuile)
    }, true);
    document.addEventListener('change', e => {
        const t = e.target; if (!t.closest?.('.pb-bar')) return;
        const el = t.closest('.pb-b'), r = rootOf(el); if (!r) return; const k = el.dataset.blocKey, lab = stateOf(r).label(k);
        if (t.matches('[data-pb-bwidth]')) { const b = setWidth(r, k, t.value); undoMsg(T('Largeur de « {name} » : {w}', {name: lab, w: wName(t.value)}), r, b); }
        if (t.matches('[data-pb-bshow]')) { const b = setShown(r, k, t.checked); undoMsg(t.checked ? T('« {name} » montré', {name: lab}) : T('« {name} » masqué', {name: lab}), r, b); }
        r.querySelector(`[data-bloc-key="${CSS.escape(k)}"] ${t.matches('[data-pb-bwidth]') ? '[data-pb-bwidth]' : '[data-pb-bshow]'}`)?.focus({preventScroll: true});
    }, true);
    document.addEventListener('keydown', e => {
        const g = e.target.closest?.('.pb-grip'); if (!g || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault(); const el = g.closest('.pb-b'), r = rootOf(el); if (!r) return; const k = el.dataset.blocKey;
        move(r, k, e.key === 'ArrowUp' ? -1 : 1); r.querySelector(`[data-bloc-key="${CSS.escape(k)}"] .pb-grip`)?.focus({preventScroll: true});
    });
    let dragEl = null;
    document.addEventListener('dragstart', e => { const g = e.target.closest?.('.pb-grip'); if (!g) return; dragEl = g.closest('.pb-b'); dragEl?.classList.add('is-pb-dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragEl?.dataset.blocKey || ''); e.dataTransfer.setDragImage?.(dragEl, 20, 20); } catch (_) {} });
    const dropOf = e => { if (!dragEl) return null; const b = e.target.closest?.('.pb-b'); return b && b !== dragEl && rootOf(b) === rootOf(dragEl) ? b : null; };
    const clearDrop = () => document.querySelectorAll('.is-pb-drop-before, .is-pb-drop-after').forEach(x => x.classList.remove('is-pb-drop-before', 'is-pb-drop-after'));
    document.addEventListener('dragover', e => { const b = dropOf(e); if (!dragEl) return; clearDrop(); if (!b) return; e.preventDefault(); const r = b.getBoundingClientRect(), after = r.width < (rootOf(b)?.clientWidth || 9e9) * 0.7 ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2; b.classList.add(after ? 'is-pb-drop-after' : 'is-pb-drop-before'); });
    document.addEventListener('drop', e => { const b = dropOf(e); if (!b) return; e.preventDefault(); const after = b.classList.contains('is-pb-drop-after'), r = rootOf(b), k = dragEl.dataset.blocKey; clearDrop(); dragEl.classList.remove('is-pb-dragging'); dragEl = null; const bf = moveTo(r, k, b.dataset.blocKey, after); undoMsg(T('« {name} » déplacé', {name: stateOf(r).label(k)}), r, bf); });
    document.addEventListener('dragend', () => { dragEl?.classList.remove('is-pb-dragging'); dragEl = null; clearDrop(); });
    window.addEventListener('storage', e => { if (e.key && e.key.startsWith('genealogie-')) ROOTS.forEach(r => { if (r.isConnected && r.__pb.store === e.key) apply(r); }); });
    // le mode consultation qui s'allume ou s'éteint : les ⋯ suivent
    try { new MutationObserver(() => ROOTS.forEach(r => { if (r.isConnected) schedule(r); })).observe(document.body || document.documentElement, {attributes: true, attributeFilter: ['class']}); } catch (_) {}

    /* ═════════ Partout ailleurs : chaque page (et chaque sous-onglet) qui n'a pas déjà son rangement ═════════
     * Réglage commun : localStorage « genealogie-page-blocs » = {page: {order, hidden, width}} (page = l'onglet, sa liste ou sa
     * recherche ouverte, et le sous-onglet ouvert : « donnees.stats », « maintenance.apparence »…).
     * Les blocs : les cadres de la page (sections, panneaux, cartes, encadrés) ; le reste (en-tête, onglets, lignes d'aide, barres)
     * reste à sa place. Tant que rien n'est rangé, la page reste dessinée comme avant : seulement le ⋯ de chaque bloc
     * (et « Masquer ») ; la grille ne vient qu'au premier ordre ou à la première largeur choisis.
     * Pas ici : ce qui a déjà son rangement (fiche d'une personne, tableau de bord, fiche d'un village, 📒 Fiches, une enquête,
     * livrets, tableaux), l'arbre et la carte (une seule grande surface), un dossier de succession (le sien, plus haut). */
    const AUTO_STORE = 'genealogie-page-blocs';
    const AUTO_SKIP = '.dashboard-page, .person-page, .h-village, .h-fi, .graph-layout, .map-layout, [data-succ-case], .investigation-detail, .h-booklet, .h-booklets, .h-rapports, .h-board, .h-boards';
    const AUTO_SKIP_MODULES = ['graphiques', 'carte', 'personnes', 'dashboard'];
    const FIXED = 'header, nav, h1, h2, h3, h4, h5, p, small, hr, label, button, a, input, select, textarea, ul, ol, table, img, svg, canvas, [role="tablist"], .page-header, .ui-tabs, .segmented, .tool-strip, .ui-listbar, .ui-toolbar, .toolbar, .so-banner, .ui-hint, .muted, .page-actions, .ui-ph, .eyebrow, .dialog-actions';
    const FRAMEISH = 'section, article, details, fieldset, aside, .card, .ui-card, .maintenance-panel, .panel, .ui-notice, [class*="-box"], [class*="-panel"], [class*="-card"], [class*="-section"], [class*="-block"], [class*="-bloc"], [class*="-group"]';
    /** une fiche d'une liste (data-…-id="12" : un enregistrement) n'est pas un bloc de la page */
    // une fiche d'une liste (un recueil, une enquête…) : un numéro, ou déjà son propre menu ⋯ — elle n'a pas besoin du ⋯ des blocs en plus
    const OWN_MORE = /^[⋯…]$|^\.\.\.$/;
    const ROWISH = 'tr, li, [role="row"], [class*="-row"], [class*="-item"], [class*="-line"]';
    const hasOwnMore = el => [...el.querySelectorAll('button')].some(b => { if (b.classList.contains('pb-more') || b.closest('.pb-bar') || !OWN_MORE.test((b.textContent || '').trim())) return false; const r = b.closest(ROWISH); return !r || !el.contains(r) || r === el; }); // le ⋯ d'une ligne d'un tableau ne compte pas
    const isRecord = el => [...el.attributes].some(a => /^data-(.+-)?id$/.test(a.name) && /^\d+$/.test(a.value)) ;
    const isAutoBlock = el => !safeMatch(el, FIXED) && safeMatch(el, FRAMEISH) && !isRecord(el);
    const visKids = el => [...el.children].filter(c => !SKIPTAG.test(c.tagName) && !c.matches(OWN) && (!c.hidden || c.classList.contains('is-pb-off')));
    /** le conteneur des blocs : la page, ou ce qu'elle contient seul (un corps d'onglet, une grille), jusqu'à trouver deux blocs */
    function autoRoot(page) {
        let root = page;
        for (let d = 0; d < 6 && root; d++) {
            const kids = visKids(root), n = kids.filter(isAutoBlock).length;
            if (n < 2 && kids.filter(isRecord).length >= 2) return null; // une grille de fiches (recueils, enquêtes…) : une liste ; on n'entre jamais dans une fiche pour en faire des blocs
            if (n >= 2) { // plus de 40, des fiches, ou six cadres tout pareils (mêmes classes, mêmes attributs) : une liste, pas des blocs
                const sig = {}; kids.filter(isAutoBlock).forEach(c => { const k = `${c.tagName}|${c.className}|${[...c.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name).join(',')}`; sig[k] = (sig[k] || 0) + 1; });
                return n <= 40 && !kids.some(isRecord) && Math.max(...Object.values(sig)) < 6 ? root : null;
            }
            // sinon : on descend dans ce qui contient le plus de cadres (le corps de l'onglet, une grille)
            let best = null, bn = 1;
            kids.filter(c => !safeMatch(c, FIXED) && !isRecord(c)).forEach(c => { let k = 0; try { k = c.querySelectorAll(FRAMEISH).length; } catch (_) {} if (k > bn) { bn = k; best = c; } });
            root = best;
        }
        return null;
    }
    const pageSlug = v => String(v || '').toLowerCase().replace(/[^a-z0-9_.]+/g, '_').replace(/^[^a-z]+/, '').replace(/_+$/g, '').slice(0, 60);
    /** la page : l'onglet de l'app (et sa liste, sa recherche… : cadres-pages) puis le sous-onglet ouvert, lu sur son bouton (jamais sur son texte traduit) */
    function autoPageId(page, root = null) {
        const st = A().state || {};
        let id = ext.cadresPages?.pageId?.() || st.module || '';
        if (page.matches?.('[data-dr]') || page.querySelector(':scope > [data-dr]')) id = 'donnees'; // (📊 le récap des données : le même écran, la même disposition, qu'on l'ouvre par Listes ou par l'onglet)
        if (st.module === 'maintenance' && typeof st.maintenanceTab === 'string') id += '.' + st.maintenanceTab;
        if (st.module === 'enquetes' && typeof st.enquetesTab === 'string' && !Number(st.currentInvestigationId) && !id.endsWith('.' + st.enquetesTab)) id += '.' + st.enquetesTab;
        const inBlock = t => { if (!root || !root.contains(t)) return false; let x = t; while (x.parentElement && x.parentElement !== root) x = x.parentElement; return x !== t && isAutoBlock(x); }; // les onglets d'un bloc ne sont pas ceux de la page
        const tabs = [...page.querySelectorAll('[role="tab"][aria-selected="true"], .ui-tabs .is-active, .segmented .is-active, nav .is-active, [role="tablist"] [aria-pressed="true"]')].filter(t => !t.closest('.pb-b, dialog, .ui-actmenu, .pb-bar') && !inBlock(t));
        const t = tabs[0];
        if (t) {
            const a = [...t.attributes].find(x => x.name.startsWith('data-') && !NOISE.test(x.name) && /^[a-z][a-z0-9_-]{0,24}$/i.test(x.value));
            const v = a ? a.value : t.getAttribute('href')?.replace(/^#/, '').split(/[/?]/).pop() || `t${[...t.parentElement.children].indexOf(t) + 1}`;
            if (v && !id.endsWith('.' + v)) id += '.' + v;
        }
        return pageSlug(id);
    }
    function headerEntry(page) {
        const has = page.querySelector('[data-pb-open][data-pb-auto]');
        if (ro()) { has?.remove(); return; }
        if (has || page.querySelector('[data-pb-open]')) return;
        const acts = page.querySelector('.page-header .page-actions') || page.querySelector('.page-header'); if (!acts) return;
        const menu = acts.querySelector(':scope > details.ui-ph-more .ui-ph-menu');
        (menu || acts).insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-pb-open="auto" data-pb-auto data-ph-more title="${esc(T('Ranger les blocs de cette page : ordre, largeur, montrer, cadre'))}">⚙︎ ${esc(T('Disposition des blocs…'))}</button>`);
    }
    function autoScan() {
        autoQ = 0;
        const w = document.getElementById('workspace'); if (!w) return;
        const page = w.querySelector(':scope > .page, :scope > section, :scope > article, :scope > div'); if (!page) return;
        if (AUTO_SKIP_MODULES.includes(A().state?.module) || safeMatch(page, AUTO_SKIP) || page.querySelector(AUTO_SKIP) || page.querySelector('[data-pb-root]:not([data-pb-auto])')) return;
        const root = autoRoot(page); if (!root || root.closest('dialog')) return;
        const id = autoPageId(page, root); if (!okPage(id)) return;
        if (!(root.__pb && root.__pb.page === id && root.__pb.store === AUTO_STORE)) {
            page.querySelectorAll('[data-pb-auto][data-pb-root]').forEach(r => { if (r !== root) { r.__pbObs?.disconnect(); r.__pbObs = null; ROOTS.delete(r); } });
            root.dataset.pbAuto = '1';
            const name = (page.querySelector('.page-header h2, h2, h1')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
            mount(root, {store: AUTO_STORE, page: id, lazy: true, isBlock: isAutoBlock, auto: true, eyebrow: name, scope: 'Pour cette page, chaque fois qu’elle s’ouvre.'});
        }
        headerEntry(page);
    }
    let autoQ = 0;
    const autoLater = () => { if (!autoQ) autoQ = setTimeout(autoScan, 350); };
    const autoWatch = () => { const w = document.getElementById('workspace'); if (!w) { setTimeout(autoWatch, 500); return; } new MutationObserver(autoLater).observe(w, {childList: true, subtree: true}); autoLater(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoWatch); else autoWatch();

    ext.pageBlocs = {WIDTHS, AUTO_STORE, autoScan, autoRoot, autoPageId, mount, apply, open, arrange, rootHere, readAll, getLay, setLay, cleanLay, scan, stateOf, readOnly: ro, move, setWidth, setShown, resetAll, restore, roots: () => [...ROOTS].filter(r => r.isConnected)};
})();
