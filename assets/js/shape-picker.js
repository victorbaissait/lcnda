/* LCNDA — 📚 Le sélecteur de formes commun : une seule grille pour choisir une forme de la bibliothèque,
 * utilisée par « Nouvelle forme d'avatar » (app-apparence.js), « ✏️ Créer mon trait » (heritage-cadres-traits.js)
 * et « ✏️ Créer mon fond » (app-fond.js).
 * Les formes : celles des tableaux (heritage-board-kit.js), la grande bibliothèque et « tout le reste » (heritage-board-shapelib.js :
 * plus de 10 000 formes, chargées à la demande : l'index léger d'abord, les tracés par morceaux quand on les montre).
 * La grille montre une page (120 formes), puis « Afficher plus » ; la recherche marche en français et en anglais.
 *
 * API : window.LCNDA_EXT.shapePicker
 *   mount(hôte, {current, onPick(forme), accept(forme), pageSize}) → {setCurrent(clé), refresh(), focus(), destroy(), el}
 *   load()                         → charge tout ce qui se cherche (bibliothèque + index) ; une promesse
 *   get(clé | forme)               → la forme avec son tracé (charge son morceau s'il le faut)
 *   pathFor(forme, taille, pas)    → le tracé le plus court pour cette taille : {d, k (échelle à appliquer), box}
 *   placed(forme, {size, cx, cy, rot, fill, sw, prec}) → '<path transform="…" d="…" …/>' en currentColor, centré sur (cx, cy)
 *     (chemins, nombres et transformations simples seulement : passe les assainisseurs des traits et des fonds).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fmtN = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n) : Number(n).toLocaleString('fr-FR'));
    const fold = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const K = () => ext.boardKit;
    const D_OK = /^[MLHVCSQTAZmlhvcsqtazEe0-9.,\s+-]+$/;

    /** toutes les formes qu'on peut choisir (sans « Mes formes » des tableaux ni les formes faites d'une image) */
    function pool() {
        const kit = K();
        let list = Array.isArray(kit?.SHAPES) ? kit.SHAPES : [];
        if (!list.length) { list = []; for (const [c, rows] of Object.entries(ext.boardShapesExtra || {})) for (const [k, n, d, tags] of rows || []) list.push({k, n, c, d, eo: false, tags: tags || '', s: 24}); }
        return list.filter(s => s && !s.mask && s.c !== 'mine' && typeof s.d === 'string' && (s.pending || (s.d && D_OK.test(s.d))));
    }
    const catList = () => (K()?.CATS || []).filter(c => c[0] !== 'mine');
    let loading = null;
    function load() {
        const kit = K(); if (!kit?.loadLibrary) return Promise.resolve();
        if (kit.libraryLoaded && kit.moreLoaded) return Promise.resolve();
        if (!loading) loading = kit.loadLibrary().then(() => (kit.loadMore ? kit.loadMore() : null)).catch(e => { loading = null; throw e; });
        return loading;
    }
    async function get(x) {
        const kit = K(), sh = typeof x === 'string' ? (kit?.SHAPE_MAP?.[x] || pool().find(s => s.k === x)) : x;
        if (sh?.pending && kit?.ensureShapes) await kit.ensureShapes([sh]);
        return sh && !sh.pending && sh.d ? sh : null;
    }
    function search(q, list) {
        const kit = K();
        if (kit?.searchShapes) return kit.searchShapes(q, {list});
        const words = fold(q).split(/\s+/).filter(Boolean);
        return list.filter(s => { const t = fold(`${s.n} ${s.tags || ''} ${String(s.k).replace(/_/g, ' ')}`); return words.every(w => t.includes(w)); });
    }
    const tile = sh => (sh.pending ? '<i class="sp-wait" aria-hidden="true"></i>' : `<svg viewBox="0 0 ${sh.s || 100} ${sh.s || 100}" aria-hidden="true"><path d="${esc(sh.d)}"${sh.eo ? ' fill-rule="evenodd"' : ''}/></svg>`);

    /** la grille : recherche, catégories avec leur nombre, une page de formes et « Afficher plus » */
    function mount(host, o = {}) {
        const PAGE = o.pageSize || 120;
        let q = '', cat = '', max = PAGE, cur = o.current || '', state = 'loading', timer = 0, alive = true, shown = [];
        const accept = sh => sh.pending || !o.accept || o.accept(sh);
        host.innerHTML = `<div class="sp-box">
            <div class="sp-bar"><input type="search" data-sp-q placeholder="${esc(T('Chercher… (cœur, arbre, tree, étoile)'))}" aria-label="${esc(T('Chercher une forme'))}"><span class="sp-total muted" data-sp-total aria-live="polite"></span></div>
            <div class="ui-filters sp-cats" data-sp-cats></div>
            <div class="sp-grid" data-sp-grid role="listbox" aria-label="${esc(T('Formes de la bibliothèque'))}"></div>
            <div class="sp-more" data-sp-more></div></div>`;
        const el = host.firstElementChild, $ = s => el.querySelector(s);
        const input = $('[data-sp-q]'), grid = $('[data-sp-grid]');
        function paint() {
            if (!alive) return;
            const all = pool().filter(accept), cats = catList();
            const found = q.trim() ? search(q, all) : all;
            const counts = {}; found.forEach(s => { counts[s.c] = (counts[s.c] || 0) + 1; });
            if (cat && !counts[cat]) cat = '';
            const names = Object.fromEntries(cats.map(c => [c[0], `${c[2] || ''} ${c[1]}`.trim()]));
            const used = [...cats.map(c => c[0]), ...Object.keys(counts).filter(c => !names[c])].filter(c => counts[c]);
            $('[data-sp-cats]').innerHTML = `<button type="button" data-sp-cat="" class="${cat ? '' : 'is-active'}" aria-pressed="${!cat}">${esc(T('Tout ({n})', {n: fmtN(found.length)}))}</button>` + used.map(c => `<button type="button" data-sp-cat="${esc(c)}" class="${cat === c ? 'is-active' : ''}" aria-pressed="${cat === c}">${esc(names[c] || c)} (${fmtN(counts[c])})</button>`).join('');
            const rows = cat ? found.filter(s => s.c === cat) : found;
            shown = rows.slice(0, max);
            grid.innerHTML = shown.length ? shown.map(s => `<button type="button" class="sp-tile${s.k === cur ? ' is-active' : ''}${s.pending ? ' is-wait' : ''}" role="option" aria-selected="${s.k === cur}" data-sp-k="${esc(s.k)}" title="${esc(s.n)}">${tile(s)}<span data-i18n-off>${esc(s.n)}</span></button>`).join('')
                : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🧱</span><span class="empty-line-text">${state === 'loading' ? esc(T('Chargement de toutes les formes…')) : T('Aucune forme pour « {q} ». Essaie un autre mot (cœur, arbre, étoile, croix…).', {q: esc(q)})}</span></p>`;
            const rest = rows.length - shown.length;
            $('[data-sp-more]').innerHTML = rest > 0 ? `<button type="button" class="button small secondary" data-sp-next>${esc(T('Afficher plus ({n})', {n: fmtN(Math.min(rest, PAGE))}))}</button> <small class="muted">${esc(T('{a} sur {b}', {a: fmtN(shown.length), b: fmtN(rows.length)}))}</small>` : '';
            $('[data-sp-total]').textContent = state === 'loading' ? T('{n} formes (chargement des autres…)', {n: fmtN(all.length)}) : state === 'error' ? T('{n} formes (les autres n’ont pas pu être chargées)', {n: fmtN(all.length)}) : T('{n} formes', {n: fmtN(all.length)});
            // les tracés qui manquent (une page à la fois) : chargés, puis posés dans leur case
            const wait = shown.filter(s => s.pending);
            if (wait.length && K()?.ensureShapes) K().ensureShapes(wait).then(() => { if (!alive) return; for (const s of wait) { if (s.pending) continue; const b = grid.querySelector(`[data-sp-k="${CSS.escape(s.k)}"]`); if (b) { b.classList.remove('is-wait'); b.firstElementChild.outerHTML = tile(s); } } }).catch(() => {});
        }
        input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = input.value; max = PAGE; paint(); }, 120); });
        el.addEventListener('click', async e => {
            const c = e.target.closest('[data-sp-cat]'); if (c) { cat = c.dataset.spCat; max = PAGE; paint(); return; }
            if (e.target.closest('[data-sp-next]')) { max += PAGE; paint(); return; }
            const b = e.target.closest('[data-sp-k]'); if (!b) return;
            const sh = await get(b.dataset.spK); if (!sh || !alive) return;
            if (o.accept && !o.accept(sh)) return;
            cur = sh.k; grid.querySelectorAll('[data-sp-k]').forEach(x => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', String(on)); });
            try { o.onPick?.(sh); } catch (err) { console.error(err); }
        });
        grid.addEventListener('keydown', e => {
            const tiles = [...grid.querySelectorAll('[data-sp-k]')], i = tiles.indexOf(document.activeElement); if (i < 0) return;
            const cols = Math.max(1, Math.round(grid.clientWidth / (tiles[0].offsetWidth || 80)));
            const go = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols}[e.key];
            if (go) { e.preventDefault(); tiles[Math.max(0, Math.min(tiles.length - 1, i + go))].focus(); }
        });
        paint();
        load().then(() => { state = 'ok'; paint(); }).catch(() => { state = 'error'; paint(); });
        return {el, setCurrent: k => { cur = k || ''; paint(); }, refresh: paint, focus: () => input.focus(), destroy: () => { alive = false; clearTimeout(timer); host.innerHTML = ''; }};
    }

    /* ── poser une forme dans un dessin (traits de cadre, fonds) : chemin court, nombres arrondis, currentColor ── */
    const num = (v, dec = 3) => { let s = (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec).replace(/\.?0+$/, ''); if (s === '-0') s = '0'; return s.replace(/^(-?)0\./, '$1.'); };
    /** le tracé ramené à « size » (relatif, arrondi au pas « prec ») ; '' si illisible */
    function compact(d, box, size, prec) {
        const kit = K(); if (!kit?.absPath) return '';
        let segs; try { segs = kit.absPath(d); } catch (_) { return ''; }
        const k = size / box, R = v => Math.round(v * k / prec), dec = prec >= 1 ? 0 : Number.isInteger(Math.round(prec * 1e6) / 1e5) ? 1 : 2;
        let out = '', last = '', cx = 0, cy = 0, sx = 0, sy = 0, prevNum = '';
        // une commande répétée n'est pas réécrite ; deux nombres ne sont séparés que s'il le faut (« 1-2 », « .5.5 »)
        const put = (cmd, vals) => {
            let s = '';
            if (cmd !== last || cmd === 'm') { s = cmd; prevNum = ''; }
            for (const v of vals) { const n = num(v * prec, dec); if (prevNum !== '' && !n.startsWith('-') && !(n.startsWith('.') && prevNum.includes('.'))) s += ' '; s += n; prevNum = n; }
            out += s; last = cmd === 'm' ? 'l' : cmd;
        };
        for (const [c, ...a] of segs) {
            if (c === 'Z') { out += 'z'; last = 'z'; prevNum = ''; cx = sx; cy = sy; continue; }
            const p = []; for (let i = 0; i < a.length; i += 2) p.push([R(a[i]), R(a[i + 1])]);
            if (c === 'M') { put('m', [p[0][0] - cx, p[0][1] - cy]); cx = sx = p[0][0]; cy = sy = p[0][1]; }
            else if (c === 'L') { const [x, y] = p[0]; if (x === cx && y === cy) continue; if (x === cx) put('v', [y - cy]); else if (y === cy) put('h', [x - cx]); else put('l', [x - cx, y - cy]); cx = x; cy = y; }
            else if (c === 'C') { const [x, y] = p[2]; put('c', [p[0][0] - cx, p[0][1] - cy, p[1][0] - cx, p[1][1] - cy, x - cx, y - cy]); cx = x; cy = y; }
        }
        return out;
    }
    /** le tracé le plus court d'une forme pour cette taille : l'original (mis à l'échelle par la transformation) ou une copie arrondie */
    function pathFor(sh, size, prec = 0.1) {
        const box = sh.s || 100, orig = String(sh.d || '');
        const c = compact(orig, box, size, prec);
        const origOk = /^[MmLlHhVvCcSsQqTtAaZz\d.,\s-]+$/.test(orig) && !/e/i.test(orig);
        if (c && (!origOk || c.length < orig.length)) return {d: c, k: 1, box: size};
        return {d: orig, k: size / box, box};
    }
    /** une forme posée : centrée sur (cx, cy), tournée de rot degrés, de taille size ; pleine ou en contour (sw : épaisseur dans le dessin) */
    function placed(sh, {size = 24, cx = 12, cy = 12, rot = 0, fill = true, sw = 1, prec = 0.1, color = 'currentColor'} = {}) {
        const {d, k, box} = pathFor(sh, size, prec);
        if (!d || d.length > 4000) return '';
        const t = rot * Math.PI / 180, cos = Math.cos(t), sin = Math.sin(t), h = box / 2;
        const a = k * cos, b = k * sin, c = -k * sin, dd = k * cos, e = cx - (a * h + c * h), f = cy - (b * h + dd * h);
        const tr = Math.abs(a - 1) < 1e-9 && Math.abs(b) < 1e-9 ? `translate(${num(e, 2)} ${num(f, 2)})` : `matrix(${[a, b, c, dd].map(v => num(v, 4)).join(' ')} ${num(e, 2)} ${num(f, 2)})`;
        const paint = fill ? `fill="${color}"${sh.eo ? ' fill-rule="evenodd"' : ''}` : `fill="none" stroke="${color}" stroke-width="${num(Math.max(0.05, sw / k), 2)}" stroke-linejoin="round"`;
        return `<path transform="${tr}" d="${d}" ${paint}/>`;
    }

    ext.shapePicker = {mount, load, get, pool, pathFor, placed, compact};
})();
