/* LCNDA — ⊞ Comparer : la planche de comparaison des cartes (maquette validée : docs/design/cartes-comparer.html).
 *  Une seule fenêtre commune, ouverte depuis toutes les cartes de l'app : 2, 3, 4 ou 6 cartes vivantes dans une même planche,
 *  chacune avec SA période, SON fond, SA branche ou CE QU'ELLE MONTRE (un seul menu en haut de chaque case ; le reste est commun).
 *  · 🔗 Bouger ensemble (d'office) : on glisse ou on zoome une case, les autres suivent ; ⚙️ Réglages avancés : déplacement et zoom /
 *    seulement le déplacement / rien de lié ; ✚ le curseur se voit dans toutes les cases (une petite croix au même endroit) ;
 *  · Disposition : grille automatique (2 colonnes sur téléphone), une grande carte et des petites, rideau entre deux cartes — le
 *    rideau EST le « ⇆ Comparer deux époques » d'avant (ext.mapCompare, heritage-cartes-plus.js), repris tel quel ;
 *  · même légende et même échelle (taille des ronds) pour toutes les cases ; titres des cases modifiables ; ＋ － ⤢ ;
 *  · ⤓ Exporter ▾ (la fenêtre commune UI.openExportDialog : PNG, JPG, PDF par l'impression) et 📐 Améliorer dans l'atelier de mise en
 *    page (ext.v2bToLayout.image, comme les autres cartes) ;
 *  · réglages : gardés avec la carte dans « Mes cartes » (def.planche, lib/cartes_perso.php) quand la planche en vient, sinon dans ce
 *    navigateur, par sorte de carte (localStorage « lcnda-map-planche:<sorte> », comme « lcnda-map-compare ») ;
 *  · consultation et invités du réseau : même planche, en lecture seule (rien n'est enregistré, pas d'atelier) ; les données sont celles
 *    que l'écran a déjà lues (mêmes filtres du serveur : ni vivants ni fiches confidentielles quand le propriétaire les cache) ; les fonds
 *    proposés aux invités : celui de l'écran et le fond hors ligne seulement (aucune connexion de plus).
 * Le composant est générique : l'écran qui l'ouvre donne la liste des variantes et une fonction qui rend le contenu d'une case.
 *   ext.mapPlanche.open({kind, title, variants: [{id, label, group}] | async () => [...], render: async id => contenu, defaults: [ids],
 *     view: {lat, lon, z}, legend: html | (contenus) => html, note, unit, saved, onSave(réglages), preset: {n, cells}})
 *   contenu « geo » (sur les tuiles) : {bg, points: [{lat, lon, color, label}], lines: [{coords: [[lat, lon]…], color, dashed, width}],
 *     svg?: (proj(lon, lat) → [x, y], w, h, z, i) => '<g>…</g>', count, countText, error}
 *   contenu « svg » (une carte déjà dessinée : diagrammes, carte à dessiner, battue) : {type: 'svg', w, h, html, count, countText}
 * Branchements : la Carte (crochet ext.mapSetup, et 🧮 petites cartes par période), Mes cartes, la fiche d'une personne (génération par
 *   génération), les petites cartes qui bougent (heritage-mini-carte.js : fiche d'un lieu, météo, vols et trains…), le suivi des animaux
 *   (mapView), les cartes des Graphiques (heritage-diagrams.js), la Carte à dessiner, la Battue (heritage-battue-carte.js), le ⋯ des
 *   widgets carte du tableau de bord (ext.widgetMenuExtra).
 * Essai : tests/test-cartes-comparer.js. Styles : assets/css/cartes-comparer.css. Textes : assets/i18n/src/cartes-comparer.tsv.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['mapSetup', 'widgetMenuExtra']) ext[key] = ext[key] || [];
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, S = () => A().state || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* navigateur sans stockage */ } };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const isF = Number.isFinite;
    const r1 = v => Math.round(v * 10) / 10;
    const toast = (m, k) => A().toast?.(m, k);
    const pl = (n, w) => (A().plural ? A().plural(n, w) : `${n} ${w}`);
    const ro = () => document.body.classList.contains('is-kiosk') || !!S().kiosk?.on || !!window.LCNDA_GUEST;
    const KEY = kind => 'lcnda-map-planche:' + String(kind || 'carte').replace(/[^\w:-]/g, '').slice(0, 40);
    const RIDEAU_KEY = 'lcnda-map-planche-rideau';
    const NB = [2, 3, 4, 6], LINKS = ['all', 'pan', 'none'], LAYOUTS = ['grid', 'big', 'rideau'];
    const DOT = '#055dff';
    const VID = /^[\w:.=|%~-]{1,80}$/;

    /** les réglages d'une planche, propres (le serveur fait de même pour Mes cartes : mcp_clean_planche) */
    function clean(p) {
        p = p && typeof p === 'object' ? p : {};
        const cells = (Array.isArray(p.cells) ? p.cells : []).slice(0, 6).map(c => ({v: typeof c?.v === 'string' && VID.test(c.v) ? c.v : '', title: String(c?.title ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 80)}));
        return {n: NB.includes(Number(p.n)) ? Number(p.n) : 2, link: LINKS.includes(p.link) ? p.link : 'all', layout: LAYOUTS.includes(p.layout) ? p.layout : 'grid', big: clamp(Math.round(Number(p.big) || 0), 0, 5), cells};
    }

    /* ═════════ la projection des tuiles (la même que la Carte) ═════════ */
    const X = (lon, z) => A().lngToX(lon, z), Y = (lat, z) => A().latToY(lat, z);
    const LON = (x, z) => A().xToLng(x, z), LAT = (y, z) => clamp(A().yToLat(y, z), -85, 85);
    function tilesHtml(bg, left, top, z, w, h) {
        if (ext.mapCompare?.tilesHtml) return ext.mapCompare.tilesHtml(bg, left, top, z, w, h);
        if (bg === 'grid' || !A().mapTileUrl) return '';
        const world = 2 ** z; let out = '';
        for (let x = Math.floor(left / 256); x <= Math.floor((left + w) / 256); x++) for (let y = Math.floor(top / 256); y <= Math.floor((top + h) / 256); y++) {
            if (y < 0 || y >= world) continue;
            out += `<img class="map-tile" draggable="false" referrerpolicy="no-referrer" alt="" src="${esc(A().mapTileUrl(bg, z, ((x % world) + world) % world, y))}" style="left:${Math.round(x * 256 - left)}px;top:${Math.round(y * 256 - top)}px">`;
        }
        return out;
    }

    /* ═════════ les fonds proposés ═════════ */
    function bgOptions(cur) {
        const sel = document.createElement('select'); sel.innerHTML = A().mapBackgroundSelectHtml?.(cur) || '';
        const all = [...sel.options].map(o => [o.value, o.textContent.trim()]).filter(([v]) => /^[a-z0-9_-]{1,40}$/i.test(v));
        const name = v => all.find(x => x[0] === v)?.[1] || (v === 'offline' ? T('Hors ligne') : v);
        // 👀 invités et consultation : aucune connexion de plus — le fond de l'écran et le fond hors ligne seulement
        const keep = ro() ? [cur, 'offline'].filter((v, i, a) => v && a.indexOf(v) === i) : [cur, ...all.map(x => x[0]).filter(v => v !== cur)];
        return keep.filter(Boolean).map(v => [v, name(v)]);
    }
    const designBg = () => { const sel = document.getElementById('map-background'); if (sel?.value) return sel.value; try { return A().readDesignSettings?.().mapBackground || 'osmfr'; } catch (_) { return 'osmfr'; } };

    /* ═════════ les mots ═════════ */
    const GROUPS = () => ({all: T('Toute la carte'), periode: T('🕰 La période'), fond: T('🗺 Le fond'), branche: T('👪 La branche ou la personne'), montre: T('📊 Ce qu’on montre'),
        reglage: T('🧭 La projection ou le réglage'), carte: T('🗂 Les cartes du classeur'), calque: T('🖌 Les calques'), date: T('📅 La date')});
    const LAY = () => [['grid', T('Grille automatique'), T('s’adapte à l’écran (2 colonnes sur téléphone)'), T('les cases ne sont pas toutes de même forme sur un écran étroit')],
        ['big', T('Une grande carte et des petites'), T('la carte principale reste lisible'), T('les petites montrent moins de détails')],
        ['rideau', T('Rideau entre deux cartes'), T('la différence se voit au même endroit'), T('deux cartes seulement')]];
    const LNK = () => [['all', T('Déplacement et zoom'), T('on regarde le même endroit partout'), T('impossible de cadrer une case à part')],
        ['pan', T('Seulement le déplacement (chaque case garde son zoom)'), T('une vue large et une vue serrée'), T('moins facile à comparer')],
        ['none', T('Rien de lié'), T('chaque case libre'), T('ce n’est plus vraiment une comparaison')]];
    const ROMAN = n => { let s = '', v = n; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([k, r]) => { while (v >= k) { s += r; v -= k; } }); return s; };
    const centuryLabel = c => T('{n}ᵉ siècle', {n: ROMAN(c)});

    /* ═════════ la fenêtre ═════════ */
    let current = null;
    async function open(src) {
        if (!src || !A().lngToX) return null;
        current?.close();
        let variants;
        try { variants = (typeof src.variants === 'function' ? await src.variants() : src.variants) || []; } catch (e) { toast(e.message || String(e), 'error'); return null; }
        variants = variants.filter(v => v && VID.test(v.id));
        if (!variants.length) { toast(T('Rien à comparer sur cette carte.'), 'error'); return null; }
        const byId = new Map(variants.map(v => [v.id, v]));
        const P = clean(src.preset ? {...clean(src.saved || lsGet(KEY(src.kind), null)), ...src.preset} : (src.saved || lsGet(KEY(src.kind), null)));
        const order = [...(src.defaults || []).filter(id => byId.has(id)), ...variants.map(v => v.id)];
        for (let i = 0; i < 6; i++) {
            if (P.cells[i] && byId.has(P.cells[i].v)) continue;
            const used = P.cells.slice(0, i).map(c => c?.v);
            P.cells[i] = {v: order.find(id => !used.includes(id)) || variants[0].id, title: ''};
        }
        const R = ro(), G = GROUPS();
        const dlg = document.createElement('dialog'); dlg.className = 'modal mpl-dlg'; dlg.dataset.noFoot = '1'; dlg.setAttribute('aria-labelledby', 'mpl-title');
        const radio = (name, [k, l, ok, ko], cur) => `<label><input type="radio" name="${name}" value="${k}"${k === cur ? ' checked' : ''}><span><b>${esc(l)}</b><span class="mpl-pc">✓ ${esc(ok)} · ✗ ${esc(ko)}</span></span></label>`;
        dlg.innerHTML = `<header class="mpl-head"><div class="mpl-head-t"><span class="eyebrow">${esc(T('⊞ COMPARER'))}</span><h2 id="mpl-title">${esc(src.title || T('Cartes à comparer'))}</h2></div>
            <button type="button" class="icon-button mpl-x" data-mpl-close aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></header>
            <div class="mpl-body">
            <div class="mpl-bar" role="toolbar" aria-label="${esc(T('La planche'))}">
                <label class="mpl-f">${esc(T('Cases'))} <select data-mpl-n aria-label="${esc(T('Nombre de cases'))}">${NB.map(k => `<option value="${k}">${k}</option>`).join('')}</select></label>
                <label class="mpl-chk"><input type="checkbox" data-mpl-link> ${esc(T('🔗 Bouger ensemble'))}</label>
                <span class="mpl-sp"></span>
                <span class="mpl-zoom"><button type="button" class="button small secondary" data-mpl-zoom="1" aria-label="${esc(T('Zoomer'))}" title="${esc(T('Zoomer (touche +)'))}">＋</button><button type="button" class="button small secondary" data-mpl-zoom="-1" aria-label="${esc(T('Dézoomer'))}" title="${esc(T('Dézoomer (touche −)'))}">－</button><button type="button" class="button small secondary" data-mpl-fit aria-label="${esc(T('Tout voir'))}" title="${esc(T('Recadrer sur tous les points'))}">⤢</button></span>
                ${R || !ext.v2bToLayout?.image ? '' : `<button type="button" class="button small secondary" data-mpl-layout>${esc(T('📐 Améliorer dans l’atelier de mise en page'))}</button>`}
                <button type="button" class="button small secondary" data-mpl-export aria-haspopup="dialog">${esc(T('⤓ Exporter ▾'))}</button>
            </div>
            <div class="mpl-sets">
                <details class="mpl-det" data-mpl-laydet><summary>${esc(T('🧩 Disposition'))} : <b data-mpl-layname></b></summary><fieldset class="mpl-radios"><legend class="mpl-lg">${esc(T('Disposition'))}</legend>${LAY().map(x => radio('mpl-lay', x, P.layout)).join('')}</fieldset></details>
                <details class="mpl-det"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><fieldset class="mpl-radios"><legend class="mpl-lg">${esc(T('Bouger ensemble'))}</legend>${LNK().map(x => radio('mpl-lnk', x, P.link)).join('')}</fieldset>
                    <p class="mpl-hint muted">${esc(T('✚ Le curseur se voit dans toutes les cases : une petite croix au même endroit.'))}</p></details>
            </div>
            ${src.bar || ''}${src.note ? `<p class="mpl-note">${esc(src.note)}</p>` : ''}
            <div class="mpl-board" data-mpl-board></div>
            <div class="mpl-legend" data-mpl-legend></div>
            ${R ? `<p class="mpl-ro muted">${esc(T('Mode consultation : tu regardes, rien n’est enregistré.'))}</p>` : ''}</div>`;
        document.body.appendChild(dlg);
        const board = dlg.querySelector('[data-mpl-board]'), legendEl = dlg.querySelector('[data-mpl-legend]');
        const cache = new Map(), cont = [], views = [], last = [];
        let type = 'geo', sel = 0, drag = null, cross = null, raf = 0, saveT = 0, cmp = null, fitted = false, closed = false, ridPos = 50;

        /* — réglages gardés — */
        function save() {
            if (R) return;
            clearTimeout(saveT);
            saveT = setTimeout(() => { const v = clean(P); if (src.onSave) { try { src.onSave(v); } catch (e) { console.error(e); } } else lsSet(KEY(src.kind), v); }, 250);
        }
        const nCells = () => (P.layout === 'rideau' ? 2 : P.n);
        const variantOf = i => byId.get(P.cells[i].v) || variants[0];
        const titleOf = i => P.cells[i].title || variantOf(i).label;

        /* — le contenu d'une case — */
        function load(id) {
            if (!cache.has(id)) cache.set(id, Promise.resolve().then(() => src.render(id, {ro: R})).then(c => c || {points: []}).catch(e => ({error: e?.message || String(e), points: []})));
            return cache.get(id);
        }
        const optionsHtml = cur => {
            const groups = [...new Set(variants.map(v => v.group || 'all'))];
            return groups.map(g => `<optgroup label="${esc(G[g] || g)}">${variants.filter(v => (v.group || 'all') === g).map(v => `<option value="${esc(v.id)}"${v.id === cur ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</optgroup>`).join('');
        };
        const mapInner = i => `<div class="mpl-tiles"></div><svg class="mpl-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg><svg class="mpl-xs" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path class="mpl-cross" d=""></path></svg><span class="mpl-wait">${esc(T('Chargement…'))}</span><span class="mpl-err" hidden></span>`
            .replace('mpl-svg"', `mpl-svg" data-mpl-svg="${i}"`);

        /* — la planche — */
        function paint() {
            const n = nCells(), narrow = (board.clientWidth || dlg.clientWidth || innerWidth) < 640;
            board.className = `mpl-board is-${P.layout}`;
            board.dataset.n = String(n);
            const cols = src.stack && narrow ? 1 : P.layout === 'big' ? (narrow ? 2 : 3) : narrow ? 2 : n <= 2 ? 2 : n === 3 ? 3 : n === 4 ? 2 : 3;
            board.style.setProperty('--mpl-cols', String(cols));
            if (P.layout === 'rideau') {
                board.innerHTML = `<div class="mpl-cell is-rid is-sel" data-mpl-cell="0"><div class="mpl-hd mpl-rid-hd"><label class="mpl-rid-l">◀ <select data-mpl-v data-mpl-i="0" aria-label="${esc(T('Ce que montre la case {n}', {n: 1}))}">${optionsHtml(P.cells[0].v)}</select></label><label class="mpl-rid-l"><select data-mpl-v data-mpl-i="1" aria-label="${esc(T('Ce que montre la case {n}', {n: 2}))}">${optionsHtml(P.cells[1].v)}</select> ▶</label></div>
                    <div class="mpl-map" tabindex="0" role="region" aria-label="${esc(T('Rideau entre deux cartes : glisse le trait'))}">${mapInner(0)}</div>
                    <div class="mpl-ft"><span class="mpl-n" data-mpl-count="0"></span><span class="mpl-n" data-mpl-count="1"></span></div></div>`;
            } else {
                const big = P.layout === 'big' ? Math.min(P.big, n - 1) : -1;
                board.innerHTML = Array.from({length: n}, (_, i) => `<div class="mpl-cell${i === sel ? ' is-sel' : ''}${i === big ? ' is-big' : ''}" data-mpl-cell="${i}">
                    <div class="mpl-hd"><select data-mpl-v data-mpl-i="${i}" aria-label="${esc(T('Ce que montre la case {n}', {n: i + 1}))}">${optionsHtml(P.cells[i].v)}</select><button type="button" class="mpl-more" data-mpl-more="${i}" aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}">⋯</button></div>
                    <div class="mpl-map" tabindex="0" role="region" aria-label="${esc(T('Case {n} : glisser pour déplacer, molette ou ＋ － pour zoomer', {n: i + 1}))}">${mapInner(i)}</div>
                    <div class="mpl-ft"><input class="mpl-title" data-mpl-title="${i}" value="${esc(P.cells[i].title)}" placeholder="${esc(variantOf(i).label)}" maxlength="80" aria-label="${esc(T('Titre de la case {n}', {n: i + 1}))}"${R ? ' readonly' : ''}><span class="mpl-n" data-mpl-count="${i}"></span></div></div>`).join('');
            }
            dlg.querySelector('[data-mpl-n]').value = String(P.n);
            dlg.querySelector('[data-mpl-n]').disabled = P.layout === 'rideau';
            dlg.querySelector('[data-mpl-link]').checked = P.link !== 'none';
            dlg.querySelectorAll('input[name="mpl-lnk"]').forEach(x => { x.checked = x.value === P.link; });
            dlg.querySelectorAll('input[name="mpl-lay"]').forEach(x => { x.checked = x.value === P.layout; });
            dlg.querySelector('[data-mpl-layname]').textContent = (LAY().find(x => x[0] === P.layout) || LAY()[0])[1];
            if (cmp) { cmp = null; }
            UI().pinchAsWheel && board.querySelectorAll('.mpl-map').forEach(m => { try { UI().pinchAsWheel(m); } catch (_) {} });
            loadAll();
        }
        async function loadAll() {
            const n = nCells(), my = ++loadAll.seq;
            await Promise.all(Array.from({length: n}, async (_, i) => { cont[i] = await load(P.cells[i].v); }));
            if (my !== loadAll.seq || closed) return;
            type = cont[0]?.type === 'svg' ? 'svg' : 'geo';
            if (P.layout === 'rideau' && type === 'geo' && !ext.mapCompare?.mount) { P.layout = 'grid'; paint(); return; }
            for (let i = 0; i < 6; i++) if (!views[i]) views[i] = type === 'svg' ? {x: 0, y: 0, k: 1} : null;
            if (!fitted) { fitted = true; fit(src.view); }
            for (let i = 0; i < n; i++) { const c = board.querySelector(`[data-mpl-cell="${P.layout === 'rideau' ? 0 : i}"]`); c?.querySelector('.mpl-wait')?.setAttribute('hidden', ''); }
            if (P.layout === 'rideau' && cont[1]?.bg) lsSet(RIDEAU_KEY, {...(ext.mapCompare?.prefs?.(RIDEAU_KEY) || {}), on: true, bg: cont[1].bg});
            drawAll(); legend();
        }
        loadAll.seq = 0;

        /* — le cadrage — */
        function fit(view) {
            const n = nCells();
            if (type === 'svg') { for (let i = 0; i < 6; i++) views[i] = {x: 0, y: 0, k: 1}; return; }
            if (view && isF(Number(view.lat)) && isF(Number(view.lon)) && isF(Number(view.z))) { for (let i = 0; i < 6; i++) views[i] = {lat: Number(view.lat), lon: Number(view.lon), z: clamp(Math.round(view.z), 2, 19)}; return; }
            const ll = [];
            for (let i = 0; i < n; i++) { const c = cont[i]; if (!c) continue; (c.points || []).forEach(p => ll.push([p.lat, p.lon])); (c.lines || []).forEach(l => (l.coords || []).forEach(q => ll.push(q))); (c.fit || []).forEach(q => ll.push(q)); }
            const ok = ll.filter(([a, b]) => isF(a) && isF(b) && Math.abs(a) <= 85);
            const maps = [...board.querySelectorAll('.mpl-map')], w = Math.max(160, Math.min(...maps.map(m => m.clientWidth || 300))), h = Math.max(120, Math.min(...maps.map(m => m.clientHeight || 220)));
            let lat = 46.6, lon = 2.4, z = 5;
            if (ok.length) {
                const la = ok.map(q => q[0]), lo = ok.map(q => q[1]), s = Math.min(...la), nn = Math.max(...la), wst = Math.min(...lo), e = Math.max(...lo);
                lat = (s + nn) / 2; lon = (wst + e) / 2; z = 2;
                for (let k = ok.length === 1 ? 12 : 15; k >= 2; k--) { if (Math.abs(X(e, k) - X(wst, k)) <= w - 30 && Math.abs(Y(s, k) - Y(nn, k)) <= h - 30) { z = k; break; } }
            }
            for (let i = 0; i < 6; i++) views[i] = {lat, lon, z};
        }

        /* — le dessin d'une case — */
        let scaleMax = 1;
        function groupsOf(c) {
            if (c._g) return c._g;
            const m = new Map();
            (c.points || []).forEach(p => {
                if (!isF(p.lat) || !isF(p.lon)) return;
                const k = `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`; let g = m.get(k);
                if (!g) m.set(k, g = {lat: p.lat, lon: p.lon, n: 0, color: p.color || DOT, labels: []});
                g.n += p.n || 1; if (p.label && g.labels.length < 8 && !g.labels.includes(p.label)) g.labels.push(p.label); if ((p.color || DOT) !== g.color) g.mixed = true;
            });
            return (c._g = [...m.values()]);
        }
        function geoSvg(c, P2, w, h) {
            let out = '';
            (c.lines || []).forEach(l => { const pts = (l.coords || []).filter(q => isF(q[0]) && isF(q[1])).map(([la, lo]) => P2(lo, la)); if (pts.length < 2) return;
                out += `<polyline points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="${esc(l.color || '#0b3d91')}" stroke-width="${Number(l.width) > 0 ? Number(l.width) : 2.5}" stroke-linejoin="round" stroke-linecap="round" opacity="${isF(l.opacity) ? l.opacity : .85}"${l.dashed ? ' stroke-dasharray="7 5"' : ''}></polyline>`; });
            groupsOf(c).sort((a, b) => b.n - a.n).forEach(g => {
                const [x, y] = P2(g.lon, g.lat); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
                const r = scaleMax > 1 ? 4 + 10 * Math.sqrt(g.n / scaleMax) : 6;
                out += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${esc(g.mixed ? '#5b6270' : g.color)}" fill-opacity=".85" stroke="#ffffff" stroke-width="1.6"><title>${esc([g.n > 1 ? pl(g.n, src.unit || 'point') : '', ...g.labels].filter(Boolean).join('\n'))}</title></circle>`;
            });
            return out;
        }
        function drawGeo(i, map) {
            const c = cont[i], v = views[i]; if (!c || !v || !map) return;
            const w = map.clientWidth, h = map.clientHeight; if (!w || !h) return;
            const z = v.z, left = X(v.lon, z) - w / 2, top = Y(v.lat, z) - h / 2;
            const P2 = (lon, lat) => [X(lon, z) - left, Y(lat, z) - top];
            last[i] = {left, top, z, w, h};
            if (P.layout === 'rideau') {
                const B = cont[1], vb = {left, top, z, width: w, height: h};
                map.querySelector('.mpl-tiles').innerHTML = tilesHtml(c.bg || designBg(), left, top, z, w, h);
                const sa = map.querySelector('.mpl-svg'); sa.setAttribute('viewBox', `0 0 ${w} ${h}`); sa.innerHTML = c.svg ? c.svg(P2, w, h, z, 0) : geoSvg(c, P2, w, h);
                if (!cmp) { cmp = ext.mapCompare.mount(map, {key: RIDEAU_KEY, baseBg: () => cont[0]?.bg || designBg(), after: sa, redraw: () => drawAll()}); }
                cmp?.draw(vb);
                const p = ext.mapCompare.prefs(RIDEAU_KEY), lay = cmp?.layer; sa.style.visibility = p.mode === 'side' ? 'hidden' : '';
                if (lay && B) {
                    const put = (host, cc, l0, idx) => { if (!host) return; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'mpl-svg mpl-svg-b'); s.setAttribute('viewBox', `0 0 ${host.clientWidth || w} ${h}`);
                        const Q = (lon, lat) => [X(lon, z) - l0, Y(lat, z) - top]; s.innerHTML = cc.svg ? cc.svg(Q, host.clientWidth || w, h, z, idx) : geoSvg(cc, Q, host.clientWidth || w, h); host.appendChild(s); };
                    if (p.mode === 'side') { const l2 = left + w / 4; put(lay.querySelector('.cp-cmp-half.is-a'), c, l2, 0); put(lay.querySelector('.cp-cmp-half.is-b'), B, l2, 1); }
                    else put(lay.querySelector('.cp-cmp-b'), B, left, 1);
                }
            } else {
                map.querySelector('.mpl-tiles').innerHTML = tilesHtml(c.bg || designBg(), left, top, z, w, h);
                const s = map.querySelector('.mpl-svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`);
                s.innerHTML = c.svg ? c.svg(P2, w, h, z, i) : geoSvg(c, P2, w, h);
            }
            map.querySelector('.mpl-xs')?.setAttribute('viewBox', `0 0 ${w} ${h}`);
        }
        function drawSvg(i, map) {
            const c = cont[i], v = views[i]; if (!c || !v || !map) return;
            const W = Number(c.w) || 800, H = Number(c.h) || 600;
            map.style.aspectRatio = `${W} / ${H}`;
            const s = map.querySelector('.mpl-svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'xMidYMid meet');
            const tr = `translate(${r1(W / 2 + v.x)} ${r1(H / 2 + v.y)}) scale(${Math.round(v.k * 1000) / 1000}) translate(${-W / 2} ${-H / 2})`;
            if (P.layout === 'rideau') {
                const B = cont[1], vb = views[1] || v;
                s.innerHTML = `<g class="mpl-v" transform="${tr}">${c.html || ''}</g>`;
                let b = map.querySelector('.mpl-rid-b');
                if (!b) { map.insertAdjacentHTML('beforeend', `<div class="mpl-rid-b"><svg class="mpl-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg></div><input type="range" class="mpl-rid-r" min="2" max="98" value="${ridPos}" aria-label="${esc(T('Trait de comparaison : glisse-le, ou flèches gauche et droite'))}">`); b = map.querySelector('.mpl-rid-b'); }
                const sb = b.querySelector('svg'); sb.setAttribute('viewBox', `0 0 ${W} ${H}`); sb.setAttribute('preserveAspectRatio', 'xMidYMid meet');
                sb.innerHTML = `<g class="mpl-v" transform="translate(${r1(W / 2 + vb.x)} ${r1(H / 2 + vb.y)}) scale(${Math.round(vb.k * 1000) / 1000}) translate(${-W / 2} ${-H / 2})">${B?.html || ''}</g>`;
                b.style.clipPath = `inset(0 0 0 ${ridPos}%)`;
            } else s.innerHTML = `<g class="mpl-v" transform="${tr}">${c.html || ''}</g>`;
            const xs = map.querySelector('.mpl-xs'); xs.setAttribute('viewBox', `0 0 ${W} ${H}`); xs.setAttribute('preserveAspectRatio', 'xMidYMid meet');
            last[i] = {W, H};
        }
        function drawAll() {
            if (closed) return;
            const n = nCells();
            if (type === 'geo') { scaleMax = 1; for (let i = 0; i < n; i++) if (cont[i] && !cont[i].svg) groupsOf(cont[i]).forEach(g => { if (g.n > scaleMax) scaleMax = g.n; }); }
            for (let i = 0; i < n; i++) {
                const cell = board.querySelector(`[data-mpl-cell="${P.layout === 'rideau' ? 0 : i}"]`), map = cell?.querySelector('.mpl-map'), c = cont[i];
                if (P.layout === 'rideau' && i === 1) { counts(1); continue; }
                if (!map || !c) continue;
                const err = cell.querySelector('.mpl-err'); if (err) { err.hidden = !c.error; err.textContent = c.error || ''; }
                if (type === 'svg') drawSvg(i, map); else drawGeo(i, map);
                counts(i);
            }
            drawCross();
        }
        function counts(i) {
            const el = board.querySelector(`[data-mpl-count="${i}"]`), c = cont[i]; if (!el || !c) return;
            const n = isF(c.count) ? c.count : groupsOf(c).reduce((a, g) => a + g.n, 0);
            el.textContent = c.countText || (c.error ? '' : pl(n, src.unit || 'point'));
            if (P.layout === 'rideau') el.textContent = `${i ? '' : '◀ '}${titleOf(i)} · ${el.textContent}${i ? ' ▶' : ''}`;
        }
        const schedule = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; drawAll(); }); };

        /* — la légende commune — */
        function legend() {
            const parts = [];
            const extra = typeof src.legend === 'function' ? src.legend(cont.slice(0, nCells())) : src.legend;
            if (extra) parts.push(extra);
            if (type === 'geo' && scaleMax > 1) parts.push(`<span class="mpl-lsz"><i style="width:9px;height:9px"></i>1 <i style="width:22px;height:22px"></i>${esc(pl(scaleMax, src.unit || 'point'))} <small>${esc(T('même échelle dans toutes les cases'))}</small></span>`);
            if (type === 'geo') parts.push(`<small class="mpl-attr">${esc(T('© contributeurs OpenStreetMap'))}</small>`);
            legendEl.innerHTML = parts.join('');
            legendEl.hidden = !parts.length;
        }

        /* — se déplacer, zoomer — */
        function propagate(i) {
            if (P.layout === 'rideau') { views[1] = {...views[0]}; return; }
            if (P.link === 'none') return;
            const v = views[i];
            for (let j = 0; j < 6; j++) {
                if (j === i || !views[j]) continue;
                if (P.link === 'all') views[j] = {...v};
                else if (type === 'svg') { views[j].x = v.x; views[j].y = v.y; } else { views[j].lat = v.lat; views[j].lon = v.lon; }
            }
        }
        function sizeOf(i) { const m = board.querySelector(`[data-mpl-cell="${P.layout === 'rideau' ? 0 : i}"] .mpl-map`); return m ? [m.clientWidth, m.clientHeight, m.getBoundingClientRect()] : [300, 220, null]; }
        function pan(i, dx, dy) {
            const v = views[i]; if (!v) return;
            if (type === 'svg') { const [, , r] = sizeOf(i), s = r && last[i] ? Math.min(r.width / last[i].W, r.height / last[i].H) || 1 : 1; v.x += dx / s; v.y += dy / s; }
            else { v.lon = LON(X(v.lon, v.z) - dx, v.z); v.lat = LAT(Y(v.lat, v.z) - dy, v.z); }
            propagate(i); schedule();
        }
        function zoomAt(i, d, ax, ay) {
            const v = views[i]; if (!v) return;
            const [w, h, r] = sizeOf(i);
            if (ax == null) { ax = w / 2; ay = h / 2; }
            if (type === 'svg') {
                const L = last[i] || {W: 800, H: 600}, s = r ? Math.min(r.width / L.W, r.height / L.H) || 1 : 1, ox = r ? (r.width - L.W * s) / 2 : 0, oy = r ? (r.height - L.H * s) / 2 : 0;
                const px = (ax - ox) / s, py = (ay - oy) / s, k2 = clamp(v.k * (d > 0 ? 1.25 : 1 / 1.25), .5, 12);
                const cx = (px - L.W / 2 - v.x) / v.k + L.W / 2, cy = (py - L.H / 2 - v.y) / v.k + L.H / 2;
                v.x = px - L.W / 2 - k2 * (cx - L.W / 2); v.y = py - L.H / 2 - k2 * (cy - L.H / 2); v.k = k2;
            } else {
                const nz = clamp(v.z + d, 2, 19); if (nz === v.z) return;
                const left = X(v.lon, v.z) - w / 2, top = Y(v.lat, v.z) - h / 2, plon = LON(left + ax, v.z), plat = LAT(top + ay, v.z);
                v.lon = LON(X(plon, nz) - ax + w / 2, nz); v.lat = LAT(Y(plat, nz) - ay + h / 2, nz); v.z = nz;
            }
            propagate(i); schedule();
        }

        /* — ✚ le curseur dans toutes les cases — */
        function setCross(i, e) {
            const m = board.querySelector(`[data-mpl-cell="${P.layout === 'rideau' ? 0 : i}"] .mpl-map`); if (!m || !last[i]) return;
            const r = m.getBoundingClientRect(), ax = e.clientX - r.left, ay = e.clientY - r.top, v = views[i];
            if (type === 'svg') { const L = last[i], s = Math.min(r.width / L.W, r.height / L.H) || 1, px = (ax - (r.width - L.W * s) / 2) / s, py = (ay - (r.height - L.H * s) / 2) / s; cross = {x: (px - L.W / 2 - v.x) / v.k + L.W / 2, y: (py - L.H / 2 - v.y) / v.k + L.H / 2}; }
            else cross = {lon: LON(last[i].left + ax, last[i].z), lat: LAT(last[i].top + ay, last[i].z)};
            drawCross();
        }
        function drawCross() {
            const n = P.layout === 'rideau' ? 1 : nCells();
            for (let i = 0; i < n; i++) {
                const path = board.querySelector(`[data-mpl-cell="${i}"] .mpl-cross`); if (!path) continue;
                if (!cross || !last[i] || !views[i]) { path.setAttribute('d', ''); continue; }
                let x, y, k = 8;
                if (type === 'svg') { const v = views[i], L = last[i]; x = L.W / 2 + v.x + v.k * (cross.x - L.W / 2); y = L.H / 2 + v.y + v.k * (cross.y - L.H / 2); k = Math.max(L.W, L.H) / 60; }
                else { x = X(cross.lon, last[i].z) - last[i].left; y = Y(cross.lat, last[i].z) - last[i].top; }
                path.setAttribute('d', `M${r1(x - k)} ${r1(y)}H${r1(x + k)}M${r1(x)} ${r1(y - k)}V${r1(y + k)}`);
            }
        }
        const cellIdx = el => Number(el.closest('[data-mpl-cell]')?.dataset.mplCell ?? -1);
        function select(i) {
            if (P.layout === 'rideau' || i < 0 || i === sel) return;
            sel = i; board.querySelectorAll('.mpl-cell').forEach(c => c.classList.toggle('is-sel', Number(c.dataset.mplCell) === i));
        }
        board.addEventListener('pointerdown', e => {
            const cell = e.target.closest('[data-mpl-cell]'); if (cell) select(cellIdx(cell)); // la case choisie : ＋ － agissent sur elle
            const map = e.target.closest('.mpl-map'); if (!map || e.target.closest('.cp-cmp-bar, .cp-cmp-handle, .mpl-rid-r, button, select, input')) return;
            const i = cellIdx(map);
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            drag = {i, x: e.clientX, y: e.clientY}; try { map.setPointerCapture(e.pointerId); } catch (_) {}
            map.classList.add('is-drag');
        });
        board.addEventListener('pointermove', e => {
            const map = e.target.closest('.mpl-map');
            if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (dx || dy) pan(drag.i, dx, dy); }
            if (map && !e.target.closest('.cp-cmp-bar')) setCross(cellIdx(map), e);
        });
        const up = () => { if (!drag) return; drag = null; board.querySelectorAll('.mpl-map.is-drag').forEach(m => m.classList.remove('is-drag')); };
        board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
        board.addEventListener('pointerleave', () => { cross = null; drawCross(); });
        board.addEventListener('focusin', e => { const cell = e.target.closest('[data-mpl-cell]'); if (cell) select(cellIdx(cell)); });
        let lastWheel = 0;
        board.addEventListener('wheel', e => {
            const map = e.target.closest('.mpl-map'); if (!map || e.target.closest('.cp-cmp-bar')) return;
            e.preventDefault(); const now = Date.now(); if (type === 'geo' && now - lastWheel < 110) return; lastWheel = now;
            const r = map.getBoundingClientRect(); zoomAt(cellIdx(map), e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top);
        }, {passive: false});
        board.addEventListener('dblclick', e => { const map = e.target.closest('.mpl-map'); if (!map || e.target.closest('.cp-cmp-bar, .cp-cmp-handle')) return; const r = map.getBoundingClientRect(); zoomAt(cellIdx(map), e.shiftKey ? -1 : 1, e.clientX - r.left, e.clientY - r.top); });
        board.addEventListener('keydown', e => {
            const map = e.target.closest('.mpl-map'); if (!map || e.target !== map) return;
            const i = cellIdx(map), st = 60;
            const k = {ArrowLeft: [st, 0], ArrowRight: [-st, 0], ArrowUp: [0, st], ArrowDown: [0, -st]}[e.key];
            if (k) { e.preventDefault(); pan(i, k[0], k[1]); } else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(i, 1); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(i, -1); }
        });
        board.addEventListener('input', e => {
            if (e.target.matches('.mpl-rid-r')) { ridPos = clamp(Number(e.target.value) || 50, 2, 98); const b = board.querySelector('.mpl-rid-b'); if (b) b.style.clipPath = `inset(0 0 0 ${ridPos}%)`; return; }
            const t = e.target.closest('[data-mpl-title]'); if (!t || R) return;
            P.cells[Number(t.dataset.mplTitle)].title = t.value.slice(0, 80); save();
        });
        board.addEventListener('change', e => {
            if (e.target.matches('[data-cp-cmp-bg]') && !byId.has(`f:${e.target.value}`)) { setTimeout(drawAll, 0); return; }
            if (e.target.matches('[data-cp-cmp-bg]')) { P.cells[1] = {v: `f:${e.target.value}`, title: ''}; save(); const s1 = board.querySelector('[data-mpl-i="1"]'); if (s1) s1.value = P.cells[1].v; load(P.cells[1].v).then(c => { if (!closed) { cont[1] = c; drawAll(); } }); return; } // le fond choisi dans la barre du rideau = la case de droite
            const s = e.target.closest('[data-mpl-v]'); if (!s) return;
            const i = Number(s.dataset.mplI); P.cells[i] = {v: s.value, title: ''}; save();
            if (P.layout === 'rideau') { cmp = null; paint(); return; }
            const cell = s.closest('.mpl-cell'), t = cell.querySelector('[data-mpl-title]'); if (t) { t.value = ''; t.placeholder = variantOf(i).label; }
            cell.querySelector('.mpl-wait')?.removeAttribute('hidden');
            load(s.value).then(c => { if (closed || P.cells[i].v !== s.value) return; cont[i] = c; cell.querySelector('.mpl-wait')?.setAttribute('hidden', ''); drawAll(); legend(); });
        });
        board.addEventListener('click', e => {
            if (e.target.closest('[data-cp-cmp-off]')) { P.layout = 'grid'; cmp = null; save(); setTimeout(paint, 0); return; } // le × du rideau : retour à la grille
            if (e.target.closest('[data-cp-cmp-mode]')) { setTimeout(drawAll, 0); return; } // trait, côte à côte, transparence : les points de la case de droite suivent
            const mb = e.target.closest('[data-mpl-more]'); if (!mb) return;
            const i = Number(mb.dataset.mplMore); select(i);
            const items = [
                ...(R ? [] : [{icon: '✎', label: T('Renommer la case'), run: () => { const t = board.querySelector(`[data-mpl-title="${i}"]`); t?.focus(); t?.select(); }}]),
                ...(P.layout === 'big' && i !== P.big ? [{icon: '★', label: T('Mettre en grand'), run: () => { P.big = i; save(); paint(); }}] : []),
                {icon: '⤢', label: T('Tout voir'), run: () => { fit(); drawAll(); }},
                ...(!R && P.cells[i].title ? [{icon: '↺', label: T('Remettre le titre d’origine'), run: () => { P.cells[i].title = ''; save(); const t = board.querySelector(`[data-mpl-title="${i}"]`); if (t) t.value = ''; }}] : []),
            ];
            UI().menuAt?.(mb, items, {title: titleOf(i)});
        });

        /* — la barre — */
        dlg.addEventListener('change', e => {
            if (e.target.matches('[data-mpl-n]')) { P.n = NB.includes(Number(e.target.value)) ? Number(e.target.value) : 2; if (sel >= P.n) sel = 0; save(); paint(); }
            else if (e.target.matches('[data-mpl-link]')) { P.link = e.target.checked ? 'all' : 'none'; if (P.link === 'all') { propagate(sel); schedule(); } save(); dlg.querySelectorAll('input[name="mpl-lnk"]').forEach(x => { x.checked = x.value === P.link; }); }
            else if (e.target.matches('input[name="mpl-lnk"]')) { P.link = e.target.value; if (P.link !== 'none') { propagate(sel); schedule(); } dlg.querySelector('[data-mpl-link]').checked = P.link !== 'none'; save(); }
            else if (e.target.matches('input[name="mpl-lay"]')) { P.layout = e.target.value; cmp = null; save(); paint(); }
        });
        dlg.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !dlg.contains(b)) return;
            if (b.matches('[data-mpl-close]')) dlg.close();
            else if (b.matches('[data-mpl-zoom]')) zoomAt(P.layout === 'rideau' ? 0 : sel, Number(b.dataset.mplZoom));
            else if (b.matches('[data-mpl-fit]')) { fit(); drawAll(); }
            else if (b.matches('[data-mpl-export]')) openExport();
            else if (b.matches('[data-mpl-layout]')) toLayout();
        });
        src.bind?.(dlg, {board, reload: () => { cache.clear(); return loadAll(); }}); // 🗂 cartes d’un classeur : choisir une personne la montre partout (heritage-cartes-separees-ui.js)
        const ro2 = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { const narrow = board.clientWidth < 640; if (narrow !== ro2.narrow) { ro2.narrow = narrow; if (ro2.seen) { paint(); return; } } ro2.seen = true; schedule(); }) : null;
        ro2?.observe(board);

        /* — ⤓ Exporter · 📐 l'atelier — */
        const loadImg = src0 => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); setTimeout(() => res(null), 8000); im.src = src0; });
        async function svgImg(svg, w, h) {
            const cl = svg.cloneNode(true); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', w); cl.setAttribute('height', h);
            const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(cl)], {type: 'image/svg+xml'}));
            const im = await loadImg(url); URL.revokeObjectURL(url); return im;
        }
        async function boardCanvas(scale = 1.5) {
            const br = board.getBoundingClientRect(), head = 34, lines = legendEl.hidden ? [] : [legendEl.textContent.replace(/\s+/g, ' ').trim()].filter(Boolean);
            const W = Math.max(200, Math.round(br.width)), H = Math.round(br.height) + head + lines.length * 18 + 10;
            const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale);
            const ctx = c.getContext('2d'); ctx.scale(scale, scale); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#111111'; ctx.font = '800 18px system-ui,sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText(src.title || T('Cartes à comparer'), 4, head / 2);
            for (const cell of board.querySelectorAll('.mpl-cell')) {
                const map = cell.querySelector('.mpl-map'); if (!map) continue;
                const r = map.getBoundingClientRect(), ox = r.left - br.left, oy = r.top - br.top + head;
                ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, r.width, r.height); ctx.clip(); ctx.fillStyle = '#dde3e6'; ctx.fillRect(ox, oy, r.width, r.height);
                for (const el of map.querySelectorAll('img, svg')) {
                    if (el.matches('.mpl-xs') || el.closest('.cp-cmp-bar') || (el.tagName.toLowerCase() === 'svg' && el.parentElement?.closest('svg')) || getComputedStyle(el).visibility === 'hidden') continue;
                    const er = el.getBoundingClientRect(); if (!er.width || !er.height) continue;
                    const cb = el.closest('.cp-cmp-b, .cp-cmp-half, .mpl-rid-b');
                    ctx.save();
                    if (cb) { const cr = cb.getBoundingClientRect(); let x0 = cr.left; const m = /inset\(0(?:px)? 0(?:px)? 0(?:px)? ([\d.]+)(px|%)\)/.exec(cb.style.clipPath || ''); if (m) x0 += m[2] === '%' ? cr.width * Number(m[1]) / 100 : Number(m[1]);
                        ctx.beginPath(); ctx.rect(x0 - br.left, cr.top - br.top + head, Math.max(0, cr.right - x0), cr.height); ctx.clip(); ctx.globalAlpha = Number(getComputedStyle(cb).opacity) || 1; }
                    const im = el.tagName.toLowerCase() === 'img' ? await loadImg(el.currentSrc || el.src) : await svgImg(el, er.width, er.height);
                    if (im) { try { ctx.drawImage(im, er.left - br.left, er.top - br.top + head, er.width, er.height); } catch (_) {} }
                    ctx.restore();
                }
                ctx.restore();
                ctx.strokeStyle = '#111111'; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, r.width, r.height);
                const t = cell.matches('.is-rid') ? `◀ ${titleOf(0)} · ${titleOf(1)} ▶` : titleOf(Number(cell.dataset.mplCell));
                const cnt = cell.matches('.is-rid') ? '' : cell.querySelector('[data-mpl-count]')?.textContent || '';
                ctx.font = '800 12px system-ui,sans-serif'; const label = [t, cnt].filter(Boolean).join(' · '), tw = Math.min(r.width - 8, ctx.measureText(label).width + 12);
                ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(ox + 4, oy + 4, tw, 20); ctx.strokeStyle = '#111111'; ctx.lineWidth = 1.2; ctx.strokeRect(ox + 4, oy + 4, tw, 20);
                ctx.fillStyle = '#111111'; ctx.textBaseline = 'middle'; ctx.fillText(label, ox + 10, oy + 14, tw - 10);
            }
            ctx.fillStyle = '#333333'; ctx.font = '12px system-ui,sans-serif'; lines.forEach((l, k) => ctx.fillText(l.slice(0, 200), 4, br.height + head + 14 + k * 18));
            return c;
        }
        const fileName = () => (src.title || T('Cartes à comparer')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'planche';
        async function download(fmt, o = {}) {
            const c = await boardCanvas(Math.max(1, Math.min(4, (Number(o.quality) || 150) / 96))), mime = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
            const blob = await new Promise(res => { try { c.toBlob(res, mime, .92); } catch (_) { res(null); } });
            if (!blob) throw new Error(T('Image impossible avec ce fond de carte : choisis PDF.'));
            const a = document.createElement('a'); a.download = o.filename || `${fileName()}.${fmt === 'jpeg' ? 'jpg' : 'png'}`; a.href = URL.createObjectURL(blob); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        }
        async function printIt(asPdf = false) {
            let body; try { body = `<img src="${(await boardCanvas(2)).toDataURL('image/png')}" alt="" style="width:100%;height:auto;display:block">`; } catch (_) { body = board.outerHTML; }
            const doc = `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(src.title || T('Cartes à comparer'))}</title><style>@page{size:A4 landscape;margin:10mm}body{margin:0;font:12px system-ui,sans-serif;color:#111;background:#fff}</style></head><body>${body}</body></html>`;
            if (UI().printDocument) UI().printDocument(doc, {orientation: 'landscape'});
            if (asPdf) toast(T('Dans la fenêtre d’impression, choisis « Enregistrer en PDF ».'));
        }
        function openExport() {
            const U = UI(), name = src.title || T('Cartes à comparer');
            if (!U.openExportDialog) return printIt(true);
            U.openExportDialog({title: name, defaultName: fileName(), quality: 150,
                formats: [{id: 'png', run: o => download('png', o)}, {id: 'jpg', run: o => download('jpeg', o)}, {id: 'pdf', hint: T('par l’impression : « Enregistrer en PDF »'), quality: false, ext: '', run: async () => printIt(true)}, {id: 'print', quality: false, run: async () => printIt()}]});
        }
        async function toLayout() {
            if (R || !ext.v2bToLayout?.image) return;
            try { const c = await boardCanvas(1.5); await ext.v2bToLayout.image({src: c.toDataURL('image/jpeg', .9), title: src.title || T('Cartes à comparer'), caption: legendEl.textContent.replace(/\s+/g, ' ').trim().slice(0, 300), w: c.width, h: c.height}); dlg.close(); }
            catch (e) { toast(e.message || String(e), 'error'); }
        }

        /* — fermer — */
        const close = () => { if (!closed && dlg.open) dlg.close(); };
        dlg.addEventListener('close', () => { closed = true; ro2?.disconnect(); cancelAnimationFrame(raf); if (current?.dlg === dlg) current = null; dlg.remove(); src.onClose?.(); });
        dlg.showModal();
        paint();
        const api = {dlg, close, state: () => clean(P), views: () => views.map(v => (v ? {...v} : v)), redraw: drawAll, cross: () => cross, type: () => type, canvas: boardCanvas};
        current = api;
        return api;
    }

    /* ═════════ des points → variantes (période, branche, ce qu'on montre, fond) ═════════ */
    const TAGS = [['birth', ['BIRT', 'CHR', 'BAPM'], 'Naissances'], ['marr', ['MARR', 'ENGA', 'MARB', 'MARC', 'MARL', 'MARS'], 'Mariages'], ['death', ['DEAT', 'BURI', 'CREM'], 'Décès'], ['occu', ['OCCU'], 'Métiers'], ['cens', ['CENS'], 'Recensements'], ['resi', ['RESI'], 'Résidences']];
    const SEASONS = [['spring', [3, 4, 5], 'Printemps'], ['summer', [6, 7, 8], 'Été'], ['autumn', [9, 10, 11], 'Automne'], ['winter', [12, 1, 2], 'Hiver']];
    const monthOf = p => (isF(p.t) ? new Date(p.t * 1000).getMonth() + 1 : null);
    const yearOf = p => (isF(p.year) ? p.year : isF(p.t) ? new Date(p.t * 1000).getFullYear() : null);
    const scopeMem = new Map();
    async function scope(f) {
        const key = JSON.stringify({persons: [], rel: 'self', gens: 6, sosa: false, sosaGens: 0, side: '', branch: 0, labels: [], ...f});
        if (!scopeMem.has(key)) scopeMem.set(key, A().api('cartes_perso', {op: 'map_scope', f: key}).then(r => { r = r?.result ?? r; return r?.all ? null : new Set((r?.ids || []).map(Number)); }).catch(() => new Set()));
        return scopeMem.get(key);
    }
    /** les personnes de la génération g (et pas des précédentes) : sosa (depuis la personne de départ) ou autour d'une personne */
    async function genSet(g, person) {
        const cum = async k => (person ? scope({persons: [person], rel: k ? 'asc' : 'self', gens: Math.max(1, k)}) : scope({sosa: true, sosaGens: k}));
        const a = await cum(g); if (!a) return null;
        if (person ? g === 0 : g <= 1) return a;
        const b = await cum(g - 1) || new Set();
        return new Set([...a].filter(x => !b.has(x)));
    }
    function pointsSource(pts, o = {}) {
        pts = (pts || []).filter(p => p && isF(p.lat) && isF(p.lon) && Math.abs(p.lat) <= 85);
        const bg = o.bg || designBg(), V = [], add = (id, label, group) => { if (VID.test(id)) V.push({id, label, group}); };
        add('all', o.allLabel || T('Tout ce que montre la carte'), 'all');
        if (!o.onlyFond) {
            const ys = pts.map(yearOf).filter(isF);
            const cent = new Map(); ys.forEach(y => { const c = Math.floor((y - 1) / 100) + 1; cent.set(c, (cent.get(c) || 0) + 1); });
            [...cent.keys()].sort((a, b) => a - b).forEach(c => add(`p:c${c}`, centuryLabel(c), 'periode'));
            if (o.generations === 'sosa') for (let g = 1; g <= 8; g++) add(`p:s${g}`, g === 1 ? T('Génération 1 (la personne de départ)') : T('Génération {n}', {n: g}), 'periode');
            if (o.generations === 'person') [[0, T('La personne')], [1, T('Ses parents')], [2, T('Ses grands-parents')], [3, T('Ses arrière-grands-parents')], [4, T('Génération {n}', {n: 5})]].forEach(([g, l]) => add(`p:a${g}`, l, 'periode'));
            if (ys.length) {
                const s = [...ys].sort((a, b) => a - b), lo = s[Math.floor(s.length * .02)], hi = s[Math.ceil(s.length * .98) - 1];
                if (hi - lo <= 220) { const dec = new Map(); ys.forEach(y => { const d = Math.floor(y / 10) * 10; dec.set(d, (dec.get(d) || 0) + 1); }); [...dec.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x[0]).sort((a, b) => a - b).forEach(d => add(`p:d${d}`, T('Années {a}', {a: d}), 'periode')); }
                const yrs = [...new Set(ys)].sort((a, b) => a - b); if (pts.some(p => isF(p.t)) && yrs.length >= 2 && yrs.length <= 12) yrs.forEach(y => add(`p:y${y}`, String(y), 'periode'));
            }
            if (pts.some(p => isF(p.t))) SEASONS.forEach(([k, ms, l]) => { if (pts.some(p => ms.includes(monthOf(p)))) add(`p:${k}`, T(l), 'periode'); });
            Object.entries(o.groups || {}).forEach(([k, l]) => { if (pts.some(p => String(p.grp) === k) || (o.lines || []).some(x => String(x.grp) === k)) add(`g:${encodeURIComponent(k).slice(0, 60)}`, l, 'montre'); });
            TAGS.forEach(([k, tags, l]) => { if (pts.some(p => tags.includes(p.tag))) add(`m:${k}`, T(l), 'montre'); });
            const names = new Map(); pts.forEach(p => { const nm = String(p.name || '').trim().toUpperCase(); if (nm && !/^(PERSONNE VIVANTE|FICHE CONFIDENTIELLE)$/.test(nm)) names.set(nm, (names.get(nm) || 0) + 1); });
            [...names.entries()].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).forEach(([nm]) => add(`n:${encodeURIComponent(nm).slice(0, 70)}`, T('Le nom {name}', {name: nm}), 'montre'));
            if (o.branches) { add('b:father', T('Côté du père'), 'branche'); add('b:mother', T('Côté de la mère'), 'branche'); add('b:sosa', T('Mes ancêtres (Sosa)'), 'branche'); (o.branchList || []).forEach(b => add(`b:br${Number(b.id)}`, b.name, 'branche')); }
        }
        bgOptions(bg).forEach(([v, l]) => add(`f:${v}`, l, 'fond'));
        const filter = async id => {
            if (id === 'all' || id.startsWith('f:')) return pts;
            let m;
            if ((m = /^p:c(\d+)$/.exec(id))) { const c = Number(m[1]); return pts.filter(p => { const y = yearOf(p); return isF(y) && Math.floor((y - 1) / 100) + 1 === c; }); }
            if ((m = /^p:d(\d+)$/.exec(id))) { const d = Number(m[1]); return pts.filter(p => { const y = yearOf(p); return isF(y) && y >= d && y < d + 10; }); }
            if ((m = /^p:y(\d+)$/.exec(id))) { const d = Number(m[1]); return pts.filter(p => yearOf(p) === d); }
            if ((m = /^p:(spring|summer|autumn|winter)$/.exec(id))) { const ms = SEASONS.find(s => s[0] === m[1])[1]; return pts.filter(p => ms.includes(monthOf(p))); }
            if ((m = /^p:s(\d+)$/.exec(id))) { const set = await genSet(Number(m[1])); return set ? pts.filter(p => set.has(Number(p.pid))) : pts; }
            if ((m = /^p:a(\d+)$/.exec(id))) { const set = await genSet(Number(m[1]), Number(o.person)); return set ? pts.filter(p => set.has(Number(p.pid))) : pts; }
            if ((m = /^g:(.+)$/.exec(id))) { const k = decodeURIComponent(m[1]); return pts.filter(p => String(p.grp) === k); }
            if ((m = /^m:(\w+)$/.exec(id))) { const tags = TAGS.find(t => t[0] === m[1])?.[1] || []; return pts.filter(p => tags.includes(p.tag)); }
            if ((m = /^n:(.+)$/.exec(id))) { const nm = decodeURIComponent(m[1]); return pts.filter(p => String(p.name || '').trim().toUpperCase() === nm); }
            if ((m = /^b:(father|mother|sosa)$/.exec(id))) { const set = await scope(m[1] === 'sosa' ? {sosa: true} : {side: m[1]}); return set ? pts.filter(p => set.has(Number(p.pid))) : pts; }
            if ((m = /^b:br(\d+)$/.exec(id))) { const set = await scope({branch: Number(m[1])}); return set ? pts.filter(p => set.has(Number(p.pid))) : pts; }
            return pts;
        };
        const render = async id => {
            const list = await filter(id), g = /^g:(.+)$/.exec(id)?.[1], gk = g ? decodeURIComponent(g) : null;
            let lines = (o.lines || []).filter(l => gk == null || l.grp == null || String(l.grp) === gk);
            if (o.seriesLines) { // une ligne par série, reliant les points gardés dans l'ordre du temps (suivi des animaux)
                const by = new Map(); list.forEach(p => { if (!o.seriesLines[p.grp]) return; if (!by.has(p.grp)) by.set(p.grp, []); by.get(p.grp).push(p); });
                lines = [...lines, ...[...by.entries()].map(([k, a]) => ({coords: a.slice().sort((x, y) => (x.t ?? 0) - (y.t ?? 0)).map(p => [p.lat, p.lon]), color: o.seriesLines[k], dashed: false}))];
            }
            return {bg: id.startsWith('f:') ? id.slice(2) : bg, points: list.map(p => ({lat: p.lat, lon: p.lon, color: p.color, label: p.label, n: p.n})), lines};
        };
        return {kind: o.kind || 'carte', title: o.title, variants: V, render, defaults: o.defaults || defaultsOf(V, o.prefer), view: o.view, legend: o.legend, note: o.note, unit: o.unit || 'point', saved: o.saved, onSave: o.onSave, preset: o.preset};
    }
    /** les cases d'office : la première sorte de variantes qui en a au moins deux (périodes, puis ce qu'on montre, puis les fonds) */
    function defaultsOf(V, prefer = ['periode', 'montre', 'branche', 'fond']) {
        for (const g of prefer) { const ids = V.filter(v => v.group === g && !/^p:(s|a)\d/.test(v.id)).map(v => v.id); if (ids.length >= 2) return ids; }
        return V.map(v => v.id);
    }

    /* ═════════ 🗺 la Carte ═════════ */
    const KC = () => window.LCNDA_CARTE_COULEURS;
    function carteName(p) { return [p.first_name, p.last_name].filter(Boolean).join(' '); }
    async function fromCarte(extra = {}) {
        const st = S();
        if (st.mapMode === 'mine' && ext.mesCartes?.state?.map) return fromMesCartes(extra);
        const prec = st.mapLocationMode === 'precise' || st.mapLocationMode === 'combined';
        const pts = (st.mapMode === 'life' ? st.mapRoutePoints : st.mapPoints || []).map(p => {
            const usePrec = prec && p.precise_lat != null && p.precise_lon != null;
            const col = KC()?.color && KC().kindOf ? (() => { try { return KC().color(KC().kindOf(p)); } catch (_) { return DOT; } })() : DOT;
            return {lat: Number(usePrec ? p.precise_lat : p.latitude), lon: Number(usePrec ? p.precise_lon : p.longitude), year: Number(p.year) || null, tag: p.gedcom_tag || '', name: p.last_name || '', pid: Number(p.person_id) || 0, color: col,
                label: [p.type_label, p.date_text || p.year, p.route_person_name || carteName(p)].filter(Boolean).join(' · ')};
        });
        let branchList = [];
        if (!ro()) { try { const b = await A().api('branches'); branchList = (b.branches || []).slice(0, 12).map(x => ({id: Number(x.id), name: x.name || x.root_name || T('Branche')})); } catch (_) {} }
        const kinds = KC()?.color ? [...new Set(pts.map(p => p.color))] : [];
        const legend = KC()?.kindOf && kinds.length > 1 ? (() => { const seen = new Map(); (st.mapPoints || []).forEach(p => { try { const k = KC().kindOf(p); if (!seen.has(k)) seen.set(k, [KC().color(k), p.type_label || k]); } catch (_) {} }); return [...seen.values()].slice(0, 10).map(([c, l]) => `<span><i style="background:${esc(c)}"></i>${esc(l)}</span>`).join(''); })() : '';
        return open(pointsSource(pts, {kind: 'carte', title: T('Carte'), bg: designBg(), view: st.mapCenter ? {lat: st.mapCenter.lat, lon: st.mapCenter.lon, z: st.mapZoom} : null, branches: true, branchList, generations: 'sosa', unit: 'événement', legend,
            preset: extra.preset, prefer: extra.prefer}));
    }

    /* ═════════ 🗺 Mes cartes : chaque couche, chaque siècle, chaque fond ; la planche gardée avec la carte ═════════ */
    function fromMesCartes(extra = {}) {
        const MC = ext.mesCartes, M = MC?.state, C = window.LCNDA_CARTES_PERSO; if (!M?.map || !C) return null;
        const def = JSON.parse(JSON.stringify(M.map.def)), data = M.data || {layers: []}, bg = def.bg || designBg(), V = [];
        const layers = def.layers.filter(l => l.visible !== false);
        V.push({id: 'all', label: T('Toutes les couches'), group: 'all'});
        layers.forEach(l => V.push({id: `l:${l.id}`, label: l.name, group: 'calque'}));
        const span = C.yearsSpan(def, data);
        if (span) { for (let c = Math.floor((span[0] - 1) / 100) + 1; c <= Math.floor((span[1] - 1) / 100) + 1 && V.length < 30; c++) V.push({id: `p:c${c}`, label: centuryLabel(c), group: 'periode'}); }
        bgOptions(bg).forEach(([v, l]) => V.push({id: `f:${v}`, label: l, group: 'fond'}));
        const render = async id => {
            let d = def, t = null, b = bg, m;
            if ((m = /^l:(.+)$/.exec(id))) d = {...def, layers: def.layers.map(l => ({...l, visible: l.id === m[1]}))};
            else if ((m = /^p:c(\d+)$/.exec(id))) { d = {...def, time: {...def.time, mode: 'window', win: 100}}; t = Number(m[1]) * 100; }
            else if (id.startsWith('f:')) b = id.slice(2);
            const cnt = C.countAt(d, data, t), n = d.layers.filter(l => l.visible !== false).reduce((a, l) => a + (cnt[l.id] || 0), 0);
            const bb = C.bounds(def, data);
            return {bg: b, count: n, fit: bb ? [[bb[1], bb[0]], [bb[3], bb[2]]] : [],
                svg: (proj, w, h, z, i) => MC.layersSvg(proj, d, data, {t, w, h, uid: `mpl${i}`}).svg};
        };
        const legend = () => C.legend(def, data).map(r => `<span><i style="background:${esc(r.color)}"></i>${esc(r.name)}</span>`).join('');
        const view = def.view ? {lat: def.view.lat, lon: def.view.lon, z: def.view.zoom} : (S().mapCenter ? {lat: S().mapCenter.lat, lon: S().mapCenter.lon, z: S().mapZoom} : null);
        return open({kind: 'mescartes', title: M.map.name || T('Ma carte'), variants: V, render, defaults: defaultsOf(V, ['calque', 'periode', 'fond']), view, legend, unit: 'élément', preset: extra.preset,
            saved: def.planche || null, onSave: ro() ? null : p => MC.savePlanche?.(p)});
    }

    /* ═════════ 👤 la fiche d'une personne : sa vie, génération par génération ═════════ */
    /** tous les lieux de la base (la même lecture que la Carte : le serveur retire vivants et fiches confidentielles pour les invités) */
    async function basePoints() {
        const data = await A().api('map', {tag: 'all', limit: 20000});
        return (data.points || []).map(p => ({lat: Number(p.latitude), lon: Number(p.longitude), year: Number(p.year) || null, tag: p.gedcom_tag || '', name: p.last_name || '', pid: Number(p.person_id) || 0, place: Number(p.place_id) || 0,
            color: DOT, label: [p.type_label, p.date_text || p.year, carteName(p)].filter(Boolean).join(' · ')}));
    }
    async function fromPerson(id) {
        id = Number(id) || Number(S().currentPersonId) || 0; if (!id) return null;
        let all; try { all = await basePoints(); } catch (e) { toast(e.message || String(e), 'error'); return null; }
        const asc = await scope({persons: [id], rel: 'asc', gens: 4});
        const pts = all.filter(p => !asc || asc.has(p.pid));
        return open(pointsSource(pts, {kind: 'personne', title: T('Sa vie, génération par génération'), generations: 'person', person: id, unit: 'événement', prefer: ['periode'], defaults: ['p:a0', 'p:a1', 'p:a2', 'p:a3']}));
    }

    /* ═════════ 📍 la fiche d'un lieu : le même endroit sur les fonds anciens (et ses périodes) ═════════ */
    async function fromPlace(id, name = '') {
        id = Number(id) || 0; if (!id) return null;
        let all; try { all = await basePoints(); } catch (e) { toast(e.message || String(e), 'error'); return null; }
        const pts = all.filter(p => p.place === id);
        if (!pts.length) { toast(T('Ce lieu n’est pas encore placé sur la carte.'), 'error'); return null; }
        const src = pointsSource(pts, {kind: 'lieu', title: name || T('Carte'), unit: 'événement', view: {lat: pts[0].lat, lon: pts[0].lon, z: 14}});
        const fonds = src.variants.filter(v => v.group === 'fond').map(v => v.id);
        src.defaults = [...['f:cassini', 'f:etatmajor'].filter(v => fonds.includes(v)), ...fonds]; // d'office : les fonds anciens à côté du plan d'aujourd'hui
        src.defaults.unshift(`f:${designBg()}`);
        return open(src);
    }

    /* ═════════ 🗺 les petites cartes qui bougent (fiche d'un lieu, météo, vols et trains…) ═════════ */
    function fromMiniMap(ctl, extra = {}) {
        if (!ctl) return null;
        const cfg = ctl.cfg || {}, groups = {};
        const pts = (cfg.points || []).map(p => { if (p.grp != null) groups[String(p.grp)] = p.grpLabel || groups[String(p.grp)] || String(p.grp); return {lat: Number(p.lat), lon: Number(p.lon), year: Number(p.year) || null, t: isF(p.t) ? p.t : null, grp: p.grp, color: p.color || DOT, label: p.label || ''}; });
        const lines = (cfg.paths || []).map(p => { if (p.grp != null) groups[String(p.grp)] = p.grpLabel || groups[String(p.grp)] || String(p.grp); return {coords: p.coords, color: p.color, dashed: !!p.dashed, width: p.width, grp: p.grp}; });
        const bg = ctl.nb ? 'offline' : (cfg.bg && cfg.bg !== 'bw' ? cfg.bg : designBg());
        const onlyFond = !!cfg.compareFondOnly;
        return open(pointsSource(pts, {kind: 'mini:' + String(cfg.compareKind || extra.kind || 'carte').slice(0, 30), title: cfg.compareTitle || extra.title || T('Carte'), bg, lines, groups, onlyFond,
 note: cfg.compareNote || '', prefer: ['montre', 'periode', 'fond']}));
    }

    /* ═════════ 🐾 suivi des animaux (mapView) : chaque animal ou promenade, chaque saison, chaque année ═════════ */
    function fromSeries({series = [], polygons = [], bg = '', title = '', kind = 'suivi'} = {}) {
        const groups = {}, seriesLines = {};
        const pts = [];
        series.forEach((s, si) => { groups[String(si)] = s.name || T('Série {n}', {n: si + 1}); if (s.line) seriesLines[si] = s.color || DOT; (s.points || []).forEach(p => pts.push({lat: Number(p.lat), lon: Number(p.lon), t: isF(p.t) ? p.t : null, grp: si, color: p.color || s.color || DOT, label: p.title || s.name || ''})); });
        const lines = polygons.filter(pg => (pg.coords || []).length > 1).map(pg => ({coords: [...pg.coords, pg.coords[0]], color: pg.color || '#1a8a3a', dashed: pg.dashed !== false, width: 2}));
        return open(pointsSource(pts, {kind, title: title || T('Suivi des animaux'), bg: bg || designBg(), lines, groups: series.length > 1 ? groups : {}, seriesLines, unit: 'observation', prefer: ['montre', 'periode', 'fond']}));
    }

    /* ═════════ 📊 les cartes des Graphiques (et 🌊 fleuves, 🌍 zones, 🧭 projections) : un réglage qui change d'une case à l'autre ═════════ */
    const DG_KEYS = ['proj', 'projSouth', 'map', 'level', 'frame', 'scale', 'pays', 'detail', 'country', 'base'];
    function uniqIds(svg, pfx) {
        const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); if (!ids.length) return svg;
        const set = new Set(ids);
        return svg.replace(/\sid="([^"]+)"/g, (m, id) => ` id="${pfx}${id}"`).replace(/url\(#([^)]+)\)/g, (m, id) => (set.has(id) ? `url(#${pfx}${id})` : m)).replace(/href="#([^"]+)"/g, (m, id) => (set.has(id) ? `href="#${pfx}${id}"` : m));
    }
    function svgCell(svg, pfx) {
        const m = /^[\s\S]*?<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/.exec(String(svg || '')); if (!m) return {type: 'svg', w: 800, h: 600, html: ''};
        const vb = /viewBox="\s*([-\d.]+)[ ,]+([-\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*"/.exec(m[1]), w = vb ? Number(vb[3]) : Number(/\swidth="([\d.]+)/.exec(m[1])?.[1]) || 800, h = vb ? Number(vb[4]) : Number(/\sheight="([\d.]+)/.exec(m[1])?.[1]) || 600;
        const inner = `<svg x="0" y="0" width="${w}" height="${h}"${vb ? ` viewBox="${vb[1]} ${vb[2]} ${vb[3]} ${vb[4]}"` : ''}${/\sfont-family="[^"]*"/.exec(m[1])?.[0] || ''}${/\sclass="[^"]*"/.exec(m[1])?.[0] || ''}>${m[2]}</svg>`;
        return {type: 'svg', w, h, html: uniqIds(inner, pfx)};
    }
    function fromDiagram(spec, name = '') {
        const DR = ext.diagramRender, D = ext.diagramsInternals; if (!DR?.KINDS || !D?.drawSpec || !spec?.kind) return null;
        const K = DR.KINDS[spec.kind] || {}, o = spec.o || {}, V = [{id: 'all', label: T('Le diagramme tel quel'), group: 'all'}];
        const opts = (K.options || []).filter(x => x && x.type === 'select' && DG_KEYS.includes(x.k) && Array.isArray(x.choices) && x.choices.length >= 2 && (!x.when || (() => { try { return x.when(spec); } catch (_) { return false; } })()));
        const seen = new Set();
        opts.forEach(x => x.choices.forEach(([v, l]) => { if (['custom', 'zone'].includes(v)) return; const id = `o:${x.k}=${encodeURIComponent(v)}`; if (seen.has(id) || !VID.test(id)) return; seen.add(id); V.push({id, label: `${T(x.label)} : ${T(l)}`, group: 'reglage'}); }));
        const cur = opts.find(x => x.k === 'proj') || opts[0];
        const render = async (id, ctx) => {
            const s = JSON.parse(JSON.stringify(spec)); s.o = {...(s.o || {})}; let m;
            if ((m = /^o:(\w+)=(.*)$/.exec(id))) s.o[m[1]] = decodeURIComponent(m[2]);
            const r = await D.resolveLive(s, ctx?.ro ? {share: true} : {});
            return svgCell(D.drawSpec(r), `mpl${Math.random().toString(36).slice(2, 7)}-`);
        };
        const defs = cur ? [`o:${cur.k}=${encodeURIComponent(o[cur.k] ?? '')}`, ...V.filter(v => v.id.startsWith(`o:${cur.k}=`)).map(v => v.id)] : ['all'];
        return open({kind: 'diagram:' + String(spec.kind).slice(0, 30), title: name || K.label || T('Carte'), variants: V, render, defaults: [...new Set(defs)], unit: 'élément',
            note: V.length > 1 ? '' : T('Cette carte n’a pas de réglage à faire varier : les cases montrent la même carte, à déplacer et zoomer ensemble.')});
    }

    /* ═════════ 🖌 la Carte à dessiner : deux calques, ou deux styles ═════════ */
    function fromCarteLibre(spec, name = '') {
        const CL = ext.carteLibre; if (!CL?.render || !spec) return null;
        const V = [{id: 'all', label: T('Tous les calques'), group: 'all'}];
        (spec.layers || []).filter(l => l && l.visible !== false && /^[\w-]{1,40}$/.test(String(l.id))).forEach(l => V.push({id: `c:${l.id}`, label: l.name || l.type || String(l.id), group: 'calque'}));
        Object.entries(CL.PRESETS || {}).forEach(([k, p]) => { if (/^[\w-]{1,40}$/.test(k)) V.push({id: `r:${k}`, label: T(p.label || k), group: 'reglage'}); });
        const render = async id => {
            const s = JSON.parse(JSON.stringify(spec)); let m;
            if ((m = /^c:(.+)$/.exec(id))) s.layers = s.layers.map(l => ({...l, visible: l.visible !== false && (String(l.id) === m[1] || l.type === 'text' || l.type === 'annotation')})); // les textes et les notes restent : ils disent ce qu'on regarde
            else if ((m = /^r:(.+)$/.exec(id)) && CL.PRESETS?.[m[1]]) { const {label, ...th} = CL.PRESETS[m[1]]; void label; s.theme = {...(s.theme || {}), ...th}; s.preset = m[1]; }
            const r = await CL.render(s, {width: Number(s.view?.width) || 900, height: Number(s.view?.height) || 640});
            return svgCell(r.svg, `mpl${Math.random().toString(36).slice(2, 7)}-`);
        };
        return open({kind: 'cartelibre', title: name || spec.title || T('Carte à dessiner'), variants: V, render, defaults: defaultsOf(V, ['calque', 'reglage']), unit: 'élément'});
    }

    /* ═════════ les boutons « ⊞ Comparer » ═════════ */
    const BTN = () => esc(T('⊞ Comparer'));
    const TIP = () => esc(T('Plusieurs cartes côte à côte, qui bougent ensemble : une période, un fond, une branche ou ce qu’on montre par case'));
    // 🗺 la Carte : dans la barre d'outils (à côté de ⤓ Exporter)
    ext.mapSetup.push(() => {
        const tools = document.querySelector('.map-layout .map-tools'); if (!tools || tools.querySelector('[data-mpl-carte]') || S().mapMode === 'photos' || S().mapMode === 'cemetery') return;
        if (S().mapMode === 'mine' && !ext.mesCartes?.state?.map) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.mplCarte = ''; b.title = T('Plusieurs cartes côte à côte, qui bougent ensemble : une période, un fond, une branche ou ce qu’on montre par case'); b.textContent = T('⊞ Comparer');
        tools.insertBefore(b, tools.querySelector('#map-export') || tools.firstChild); // (à côté de ⤓ Exporter ; la barre de la Carte range ensuite chaque bouton à part : app-barres.js)
    });
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-mpl-carte], [data-mpl-person], [data-mpl-mini], [data-cpl-mini-planche], [data-mpl-place]'); if (!t) return;
        e.preventDefault(); e.stopPropagation();
        if (t.matches('[data-mpl-carte]')) fromCarte();
        else if (t.matches('[data-cpl-mini-planche]')) fromCarte({preset: {n: Number(t.dataset.cplMiniPlanche) >= 6 ? 6 : 4, cells: [], layout: 'grid'}, prefer: ['periode']});
        else if (t.matches('[data-mpl-person]')) fromPerson(t.dataset.mplPerson);
        else if (t.matches('[data-mpl-place]')) fromPlace(t.dataset.mplPlace, t.dataset.mplName || '');
        else if (t.matches('[data-mpl-mini]')) fromMiniMap(ext.miniMapOf?.(t));
    }, true);
    // 🧩 le ⋯ d'un widget carte du tableau de bord : pas de planche dans le widget, il l'ouvre en grand
    const MAP_WIDGETS = /map|carte/i;
    ext.widgetMenuExtra.push((w, cardEl) => {
        if (!w || !MAP_WIDGETS.test(String(w.type || ''))) return [];
        return [{icon: '⊞', label: T('Comparer'), run: () => fromWidget(w, cardEl)}];
    });

    async function fromWidget(w, cardEl) {
        const mcp = w.type === 'custommap_widget' ? (w.config?.mapId || cardEl?.querySelector('[data-mcp-wopen]')?.dataset.mcpWopen) : null;
        if (mcp && ext.mesCartes?.open) { // la carte s'ouvre dans la Carte, puis la planche par-dessus
            await ext.mesCartes.open(mcp);
            for (let k = 0; k < 40 && String(ext.mesCartes.state?.map?.id) !== String(mcp); k++) await new Promise(r => setTimeout(r, 150));
            return fromMesCartes();
        }
        const mm = cardEl?.querySelector('[data-mm]'); if (mm && ext.miniMapOf?.(mm)) return fromMiniMap(ext.miniMapOf(mm), {kind: 'widget', title: T('Carte')});
        let pts; try { pts = await basePoints(); } catch (e) { toast(e.message || String(e), 'error'); return null; }
        return open(pointsSource(pts, {kind: 'widget', title: T('Carte'), branches: !ro(), generations: 'sosa', unit: 'événement'}));
    }

    ext.mapPlanche = {fromWidget, fromPlace, open, clean, pointsSource, fromCarte, fromMesCartes, fromPerson, fromMiniMap, fromSeries, fromDiagram, fromCarteLibre, svgCell, uniqIds, bgOptions, current: () => current, KEY, BTN, TIP};
})();
