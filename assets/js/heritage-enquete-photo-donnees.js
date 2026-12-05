/* LCNDA — 🔎 Enquête photo : les données téléchargées branchées sur l'enquête (galeries d'images tv-*, guides, listes de 📊 Données).
 *
 *  1. Chaque guide (heritage-enquete-photo-aides.js : GUIDES, + ceux de -plus.js et -suite.js) montre, sous ses faits sûrs, la partie
 *     « 🖼 Mes images téléchargées » : une ligne par pack des galeries qui vont avec (GUIDE_FAMS ; 🚲 Véhicules : tv-vehicles,
 *     tv-vehicles_cars, tv-vehicles_other) — installé : « 🚗 … · 9 062 images » ouvre la galerie, sur ce pack seulement ; pas installé :
 *     « 📦 Installer (N images, ≈ X Mo) » (le bouton des grands packs, app-grands-packs.js : rien ne se télécharge sans ce clic) ;
 *     mode consultation : « pas installé », rien ne s'installe. Le nombre d'images : le sommaire du pack installé (gp_status), sinon
 *     celui connu de l'app (grandsPacks.approxRows), sinon rien.
 *     Les familles sans guide en reçoivent un, fait des choix des questions guidées (heritage-enquete-photo-guides-data.js : coiffes,
 *     églises, bâtiments, outils, maison, timbres) ; 🛡 blasons : deux repères sûrs.
 *  2. Dans la galerie ouverte depuis l'enquête : une image → « ＋ Indice » (galeries.clueOf : « Supposé », pas avant / période, licence,
 *     ↗ la page source), comme « ＋ Indice » des guides.
 *  3. « 🔍 Chercher dans mes données » (openSearch) : une seule case ; cherche dans toutes les galeries installées (lues dans un fil à
 *     part par la galerie ; le tri se fait par paquets, la page reste libre), les guides, et quelques listes de 📊 Données (DATA_LISTS :
 *     repères, tenues, châteaux, gares, patrimoine protégé, monuments aux morts — celles qui sont là et installées). Résultats par
 *     famille, avec vignette et « ＋ Indice » ; les packs pas installés qui iraient avec la recherche : « pas installé : 📦 Installer ».
 *  4. Chaque question guidée (QUESTIONS) : une rangée « 🖼 Mes images » avec les galeries qui vont avec et « 🔍 Chercher dans mes données ».
 * Tout est lu sur cet ordinateur : rien ne part sur Internet. Consultation (kiosque, invité du réseau) : on regarde, rien ne s'écrit ni ne s'installe.
 * window.LCNDA_EXT.enquetePhotoDonnees = {openSearch, search, sectionHtml, GUIDE_FAMS, STEP_FAMS, DATA_LISTS, NEW_GUIDES, install}
 * Essai : tests/test-enquete-photo-donnees.js.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const G = () => ext.enquetePhotoGalleries || null, GP = () => ext.grandsPacks || null, X = () => ext.enquetePhotoAides || null, E = () => ext.dataListsEngine || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const http = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
    const link = (u, n) => (http(u) ? (UI().extLink ? UI().extLink(http(u), n) : `<a href="${esc(http(u))}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`) : '');
    const imgSrc = s => (/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(String(s || '')) || /^assets\/[\w/.-]+$/.test(String(s || '')) ? String(s) : '');
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'");
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const toast = (m, k) => A().toast?.(m, k);
    const yieldNow = () => (G()?.yieldNow ? G().yieldNow() : new Promise(r => setTimeout(r, 0)));
    const curApi = () => { try { return ext.enquetePhoto?.current?.api?.() || null; } catch (_) { return null; } };
    const canWrite = api => !!api && typeof api.editClue === 'function' && !api.ro && !kiosk();

    /* ═════ quelles galeries pour quel guide, pour quelle question ═════ */
    const GUIDE_FAMS = {vehicules: ['vehicles'], immatriculation: ['plates', 'vehicles'], uniformes: ['uniforms', 'decorations'], civils: ['uniforms', 'coiffes'], insignes: ['decorations', 'uniforms'], drapeaux: ['flags'],
        panneaux: ['signs'], plaques: ['signs'], tirages: ['processes'], retouches: ['processes'], grain: ['processes'], cartepostale: ['processes', 'stamps'],
        interieur: ['household'], toits: ['buildings', 'churches'], cultures: ['tools'], metiers: ['tools', 'uniforms'], occasions: ['coiffes', 'uniforms'],
        coiffes: ['coiffes', 'uniforms'], eglises: ['churches', 'buildings'], batiments: ['buildings', 'churches'], outils: ['tools', 'household'], maison: ['household'],
        timbres: ['stamps', 'processes'], armoiries: ['arms', 'flags'], maisons: ['houses']};
    const STEP_FAMS = {support: ['processes'], dos: ['stamps', 'processes'], texte: ['signs'], lieu: ['houses', 'churches', 'buildings', 'arms'], gens: ['uniforms', 'decorations', 'coiffes'],
        objets: ['vehicles', 'plates', 'tools', 'household', 'flags'], date: ['stamps'], conclusion: []};
    /* les guides des familles qui n'en avaient pas : faits des choix des questions guidées (groupes de heritage-enquete-photo-guides-data.js) */
    const NEW_GUIDES = {
        coiffes: {fam: 'coiffes', icon: '👒', title: 'Coiffes et costumes', kind: 'gens', intro: 'Une coiffe dit souvent une région ; elle a été portée longtemps, alors elle date mal.', from: [['gens', 'coiffes'], ['gens', 'hommes']]},
        eglises: {fam: 'churches', icon: '⛪', title: 'Églises, clochers et calvaires', kind: 'lieu', intro: 'La forme du clocher aide à trouver le lieu ; compare avec les images, puis avec les photos de la commune.', from: [['lieu', 'religieux']]},
        batiments: {fam: 'buildings', icon: '🏛', title: 'Bâtiments de nos villages', kind: 'lieu', intro: 'Une mairie-école, une gare, un lavoir : chacun a son époque de construction.', from: [['lieu', 'public'], ['lieu', 'defense'], ['lieu', 'travail']]},
        outils: {fam: 'tools', icon: '🔨', title: 'Outils et machines agricoles', kind: 'objet', intro: 'Une machine reconnue donne un « pas avant » son arrivée dans les campagnes.', from: [['objets', 'outils'], ['objets', 'technique']]},
        maison: {fam: 'household', icon: '🛋', title: 'Objets de la maison', kind: 'objet', intro: 'Une lampe, un poste de radio, une machine à coudre : un « pas avant » leur arrivée dans les maisons.', from: [['objets', 'maison']]},
        // 🏡 maisons et habitations traditionnelles : le groupe « 🏡 Les maisons » de l'étape « lieu » (heritage-enquete-photo-guides-data.js)
        maisons: {fam: 'houses', icon: '🏡', title: 'Maisons et habitations traditionnelles', kind: 'lieu', intro: 'La forme d’une maison, son toit et ses murs disent souvent la région : un mas, une longère, un chalet, une maison à colombages. Ouvre une sorte de maison : « 📍 Où on la trouve » montre ses régions.', from: [['lieu', 'maisons']]},
        timbres: {fam: 'stamps', icon: '📮', title: 'Timbres-poste', kind: 'date', intro: 'Un timbre reconnu donne un « pas avant » sa sortie ; le tampon de la poste donne souvent la date.', from: [['date', 'poste']]},
        armoiries: {fam: 'arms', icon: '🛡', title: 'Blasons', kind: 'lieu', intro: 'Un blason dit un lieu, presque jamais une date.', items: [
            {n: 'Blason d’une commune', t: 'Souvent sculpté sur la mairie ou peint sur un drapeau de fête : cherche la commune dans la galerie des blasons.', url: 'https://fr.wikipedia.org/wiki/Armorial_des_communes_de_France'},
            {n: 'Blason d’une province', t: 'Il dit une région ancienne ; compare les couleurs et les meubles (lion, fleur de lys, hermine).', url: 'https://fr.wikipedia.org/wiki/H%C3%A9raldique'}]}};
    /* les listes de 📊 Données utiles pour une photo (celles qui sont là, allumées et installées) ; kind : la sorte de l'indice */
    const DATA_LISTS = [['epg_reperes', ''], ['epg_tenues', 'gens'], ['chateaux', 'lieu'], ['hist_gares', 'lieu'], ['tk_patrimoine', 'lieu'], ['tl_memoriaux', 'lieu']];
    /* des mots en plus pour proposer un pack pas installé (« voiture » → 🚗) */
    const MORE_WORDS = {'tv-vehicles': 'moto camion autobus autocar tracteur tramway velo bicyclette attelage charrette voiture', 'tv-vehicles_cars': 'voiture auto automobile cabriolet berline torpedo renault peugeot citroen ford',
        'tv-vehicles_other': 'train locomotive avion bateau navire paquebot', 'tv-flags': 'drapeau bannière', 'tv-uniforms': 'uniforme soldat militaire grade casque kepi shako', 'tv-decorations': 'medaille decoration croix ordre ruban',
        'tv-processes': 'tirage procede daguerreotype ferrotype carte', 'tv-coiffes': 'coiffe chapeau costume', 'tv-churches': 'eglise clocher calvaire chapelle', 'tv-buildings': 'mairie lavoir halle kiosque phare moulin gare batiment',
        'tv-tools': 'outil charrue faux batteuse machine', 'tv-household': 'lampe poele telephone radio couture horloge', 'tv-signs': 'plaque enseigne publicite', 'tv-stamps': 'timbre poste semeuse marianne', 'tv-arms': 'blason armoiries ecu',
        'tv-plates': 'plaque immatriculation numero voiture moto camion garage collection', 'tv-houses': 'maison ferme mas bastide borie longere chaumiere chalet colombages isba trullo cortijo horreo rorbu habitation'};

    /* ═════ l'état des packs (local : gp_status ; rien d'Internet) ═════ */
    const statusNow = async () => { try { return (await GP()?.status?.()) || {packs: {}}; } catch (_) { return {packs: {}}; } };
    const famOf = k => G()?.FAMILIES?.[k] || null;
    /** les packs d'une famille : [{id, fam, main, on, n, approxN, size}] */
    function packsState(k, st) {
        const g = G(), fam = famOf(k); if (!g || !fam) return [];
        return g.packsOf(k).map((id, i) => { const p = st?.packs?.[id]; return {id, fam: k, main: i === 0, on: !!p, n: Number(p?.rows || 0), approxN: GP()?.approxRows?.(id) || 0, size: GP()?.approx?.(id) || 0}; });
    }
    const packName = id => (GP()?.nameOf ? GP().nameOf(id) : id);
    function installLabel(p) {
        const s = p.size && GP()?.fmtSize ? GP().fmtSize(p.size) : '';
        if (p.approxN && s) return T('Installer ({n} images, ≈ {s})', {n: nf(p.approxN), s});
        if (s) return T('Installer (≈ {s})', {s});
        return T('Installer');
    }
    /* ═════ les images tout de suite : une grille par pack installé, et la vignette de chaque fait sûr ═════
     * Les images viennent du pack (petites vignettes data:, lues dans le fil à part de la galerie : galeries.load) ; une grille ne se
     * remplit que quand elle paraît à l'écran (IntersectionObserver) ; chercher et « entre … et … » ne trient que ce pack. */
    const GRID_MAX = 30;
    /** pack : l'id du pack, « * » (toute la famille, un seul pack), « shipped » (les drapeaux livrés) */
    const gridHtml = (fam, pack) => `<div class="epd-grid" data-epd-grid="${esc(pack)}" data-epd-fam="${esc(fam)}">
        <div class="epd-gbar"><input type="search" data-epd-gq placeholder="${esc(T('Chercher dans ces images'))}" aria-label="${esc(T('Chercher dans ces images'))}">
            <span class="epd-per">${esc(T('entre'))} <input type="number" inputmode="numeric" min="1000" max="2100" step="1" data-epd-gfrom aria-label="${esc(T('Pas avant (année)'))}" placeholder="1850"> ${esc(T('et'))} <input type="number" inputmode="numeric" min="1000" max="2100" step="1" data-epd-gto aria-label="${esc(T('Pas après (année)'))}" placeholder="1950"></span></div>
        <div class="epd-thumbs" data-epd-thumbs><p class="muted"><small>${esc(T('Chargement…'))}</small></p></div>
        <div class="epd-gfoot" data-epd-gfoot></div></div>`;
    const rowsOfGrid = (data, pack) => (pack === '*' ? data.rows : pack === 'shipped' ? data.rows.filter(r => String(r.id).startsWith('fi-')) : data.rows.filter(r => r.pack === pack));
    /** la période d'un guide (ses faits sûrs) : les images de cette époque passent devant */
    function guidePeriod(key) {
        const its = X()?.GUIDES?.[key]?.items || [], ys = its.flatMap(it => [it.from, it.to]).filter(y => Number.isFinite(y));
        return ys.length ? [Math.min(...ys) - 10, Math.max(...ys) + 10] : null;
    }
    function sortUseful(rows, per) {
        const rank = r => (r.from == null ? 2 : per && r.from >= per[0] && r.from <= per[1] ? 0 : 1);
        return rows.map(r => [rank(r), r.from ?? 9999, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || String(a[2].name).localeCompare(String(b[2].name), 'fr')).map(x => x[2]);
    }
    const whenTxt = r => (r.from != null ? T('pas avant {y}', {y: String(r.from)}) : r.to != null ? T('pas après {y}', {y: String(r.to)}) : '');
    const thumbHtml = (r, w, i) => { const src = imgSrc(r.src); if (!src) return ''; const tip = [r.name, whenTxt(r)].filter(Boolean).join(' · ');
        return `<figure class="epd-tn" data-epd-tn="${i}"><button type="button" class="epd-tnb" data-epd-big="${i}" title="${esc(tip)}" aria-label="${esc(tip)}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async"><span class="epd-tnc"><b>${esc(r.name)}</b>${whenTxt(r) ? `<small>${esc(whenTxt(r))}</small>` : ''}</span></button>${w ? `<button type="button" class="button small epd-tclue" data-epd-tclue="${i}" aria-label="＋ ${esc(T('Indice'))} : ${esc(r.name)}">＋ ${esc(T('Indice'))}</button>` : ''}</figure>`; };
    /** remplit une grille (au premier passage à l'écran, puis à chaque recherche) */
    async function drawGrid(grid, ctx) {
        const fam = grid.dataset.epdFam, pack = grid.dataset.epdGrid, my = (grid._seq = (grid._seq || 0) + 1);
        let data; try { data = await G().load(fam); } catch (e) { grid.querySelector('[data-epd-thumbs]').innerHTML = `<p class="muted">${esc(e.message || e)}</p>`; return; }
        if (my !== grid._seq || !grid.isConnected) return;
        const all = rowsOfGrid(data, pack), words = wordsOf(grid.querySelector('[data-epd-gq]').value).map(stem);
        const a = Number(grid.querySelector('[data-epd-gfrom]').value) || null, b = Number(grid.querySelector('[data-epd-gto]').value) || null;
        const list = [];
        for (let i = 0; i < all.length; i++) {
            if (i && i % 3000 === 0) { await yieldNow(); if (my !== grid._seq) return; }
            const r = all[i]; if (!imgSrc(r.src)) continue;
            if (words.length && !words.every(w => hayOf(fam, r).includes(w))) continue;
            if (a != null && (r.to ?? r.from ?? -1e9) < a) continue; // « entre a et b » : la période de l'image touche celle-là
            if (b != null && (r.from ?? r.to ?? 1e9) > b) continue;
            if ((a != null || b != null) && r.from == null && r.to == null) continue;
            list.push(r);
        }
        const vo = ext.enquetePhotoVoir?.grid?.(grid, list, {fam, data, total: all.length, api: ctx.api, redraw: () => drawGrid(grid, ctx)}); // 👁 Ce que je vois (heritage-enquete-photo-voir.js)
        const kept = vo ? vo.list : list, shown = (vo?.sorted ? kept : sortUseful(kept, ctx.period)).slice(0, GRID_MAX), w = canWrite(ctx.api);
        grid._rows = shown;
        grid.querySelector('[data-epd-thumbs]').innerHTML = shown.length ? shown.map((r, i) => thumbHtml(r, w, i)).join('') : `<p class="muted"><small>${esc(T('Rien ne correspond : change la recherche ou les années.'))}</small></p>`;
        ext.enquetePhotoVoir?.afterGrid?.(grid, shown);
        const famo = famOf(fam), open = `data-epd-open="${esc(fam)}" data-epd-pack="${pack === '*' || pack === 'shipped' ? '' : esc(pack)}" data-epd-q="${esc(grid.querySelector('[data-epd-gq]').value.trim())}"`;
        grid.querySelector('[data-epd-gfoot]').innerHTML = `<small class="muted">${esc(T('{a} sur {n} images', {a: nf(shown.length), n: nf(kept.length)}))}</small> <button type="button" class="link-button" ${open} data-epd-all>${esc(T('Voir les {n} images', {n: nf(kept.length)}))} ${esc(famo?.icon || '')} →</button>`;
    }
    let io = null;
    function activateGrids(box, ctx) {
        const grids = [...box.querySelectorAll('[data-epd-grid]')]; if (!grids.length) return;
        const start = g => { if (g._on) return; g._on = true; drawGrid(g, ctx); };
        if (typeof IntersectionObserver === 'undefined') { grids.forEach(start); return; }
        io = io || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } }), {rootMargin: '200px'});
        grids.forEach(g => { g._ctx = ctx; io.observe(g); });
        if (box._epdInput) return; box._epdInput = true;
        let tm = 0;
        box.addEventListener('input', e => { const g = e.target.closest('[data-epd-grid]'); if (!g) return; clearTimeout(tm); tm = setTimeout(() => { g._on = true; drawGrid(g, ctx); }, 220); });
    }
    /* la vignette d'un fait sûr : même élément Wikidata (it.q), sinon tous ses mots dans le nom (« Ford T » ↔ « Ford Model T ») */
    const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'en', 'a', 'au', 'aux', 'un', 'une', 'type', 'modele', 'model']);
    const toks = s => fold(String(s || '').replace(/\([^)]*\)|«[^»]*»/g, ' ')).split(/[^a-z0-9]+/).filter(x => x && !STOP.has(x));
    const tokCache = new WeakMap();
    const rowToks = r => { let t = tokCache.get(r); if (!t) { t = new Set(toks(r.name)); tokCache.set(r, t); } return t; };
    async function matchItems(key, dg, ctx) {
        const g = X()?.GUIDES?.[key], lis = [...dg.querySelectorAll('.ep-guide > li')]; if (!g || !lis.length) return;
        const st = await statusNow(), fams = (GUIDE_FAMS[key] || []).filter(k => famOf(k) && (famOf(k).shipped || packsState(k, st).some(p => p.on)));
        const want = g.items.map(it => { const t = toks(it.n); return {it, q: /^Q\d+$/.test(String(it.q || '')) ? it.q : '', t, ok: t.some(x => x.length >= 3)}; });
        const found = want.map(() => []);
        for (const k of fams) {
            let data; try { data = await G().load(k); } catch (_) { continue; }
            if (!dg.isConnected) return;
            for (let i = 0; i < data.rows.length; i++) {
                if (i && i % 3000 === 0) await yieldNow();
                const r = data.rows[i]; if (!imgSrc(r.src)) continue;
                want.forEach((w, j) => { if (found[j].length >= 6) return; if ((w.q && r.q === w.q) || (!w.q && w.ok && w.t.every(x => rowToks(r).has(x)))) found[j].push({fam: k, row: r}); });
            }
        }
        if (!dg.isConnected) return;
        found.forEach((list, j) => {
            const li = lis[j]; if (!li || !list.length || li.querySelector('.epd-match')) return;
            const f = list[0], more = list.length - 1, tip = [f.row.name, whenTxt(f.row)].filter(Boolean).join(' · ');
            const el = document.createElement('span'); el.className = 'epd-match';
            el.innerHTML = `<button type="button" class="epd-mb" data-epd-mbig title="${esc(tip)}" aria-label="${esc(tip)}"><img src="${esc(imgSrc(f.row.src))}" alt="" loading="lazy" decoding="async"></button>${more ? `<button type="button" class="ui-badge epd-mmore" data-epd-mall title="${esc(T('Voir les {n} images', {n: list.length}))}">+${more}</button>` : ''}`;
            el._m = list; li.insertBefore(el, li.firstChild);
        });
    }

    /** une ligne : installé → ouvrir la galerie (sur ce pack) ; pas installé → 📦 Installer (le flux des grands packs) ; consultation : « pas installé » */
    function packRow(p, multi) {
        const fam = famOf(p.fam), name = multi ? packName(p.id) : `${fam.icon} ${T(fam.title)}`;
        if (p.on) return `<li class="epd-it is-on" data-epd-src="${esc(p.id)}"><button type="button" class="button small secondary epd-open" data-epd-open="${esc(p.fam)}" ${multi ? `data-epd-pack="${esc(p.id)}"` : ''}>${esc(name)}</button> <small class="muted" data-epd-count>${p.n ? esc(T('{n} images', {n: nf(p.n)})) : esc(T('installé'))}</small>${gridHtml(p.fam, multi ? p.id : '*')}</li>`;
        const ro = kiosk(), offer = ro ? '' : (GP()?.offerHtml?.(p.id, {label: installLabel(p)}) || '');
        return `<li class="epd-it" data-epd-src="${esc(p.id)}"><span class="epd-nm">${esc(name)}</span> <small class="muted">${esc(T('pas installé'))}</small> ${offer}</li>`;
    }
    /** « 🖼 Mes images téléchargées » d'une liste de familles (un guide, une question) */
    async function sectionHtml(fams) {
        const st = await statusNow(), rows = [], later = [];
        for (const k of fams) {
            const fam = famOf(k); if (!fam) continue;
            const ps = packsState(k, st), multi = ps.length > 1;
            if (fam.shipped) rows.push(`<li class="epd-it is-on" data-epd-src="shipped-${esc(k)}"><button type="button" class="button small secondary epd-open" data-epd-open="${esc(k)}" data-epd-pack="">${esc(fam.icon)} ${esc(T(fam.title))}</button> <small class="muted">${esc(T('les pays d’aujourd’hui sont livrés avec l’app'))}</small>${gridHtml(k, 'shipped')}</li>`);
            ps.forEach(p => (p.on || !multi || p.main ? rows : later).push(packRow(p, multi)));
        }
        const more = later.length > 2 ? `<li class="epd-it"><details class="epd-more"><summary>${esc(T('📦 Encore {n} packs à installer', {n: later.length}))}</summary><ul class="epd-list">${later.join('')}</ul></details></li>` : later.join('');
        return `<h3 class="epd-h">🖼 ${esc(T('Mes images téléchargées'))}</h3>
            <ul class="epd-list">${rows.join('')}${more}</ul>
            ${kiosk() ? `<p class="muted epd-ro"><small>${esc(T('Mode consultation : rien ne s’installe.'))}</small></p>` : ''}
            <p class="epd-foot"><button type="button" class="link-button" data-epd-search>🔍 ${esc(T('Chercher dans mes données'))}</button> <small class="muted">${esc(T('Les images restent sur cet ordinateur : rien de ta photo ni de ton enquête ne part sur Internet.'))}</small></p>`;
    }
    async function fillSection(box) {
        const fams = String(box.dataset.epdFams || '').split(',').filter(Boolean), my = (box._epdSeq = (box._epdSeq || 0) + 1);
        const html = await sectionHtml(fams).catch(e => `<p class="muted">${esc(e.message || e)}</p>`);
        if (box._epdSeq === my && box.isConnected) { box.innerHTML = html; if (box._epdCtx) activateGrids(box, box._epdCtx); }
    }
    function bindSection(box, api, close) {
        box.addEventListener('click', e => {
            const grid = e.target.closest('[data-epd-grid]');
            const big = e.target.closest('[data-epd-big]'); if (big && grid) { const r = grid._rows?.[Number(big.dataset.epdBig)]; if (r) G()?.open?.(grid.dataset.epdFam, {api, filter: {pack: r.pack || '', q: r.name, pick: r.id}}); return; } // agrandir : la galerie, sur cette image (le guide reste dessous)
            const tc = e.target.closest('[data-epd-tclue]'); if (tc && grid) { const r = grid._rows?.[Number(tc.dataset.epdTclue)]; if (r && canWrite(api)) { close?.(); api.editClue(G().clueOf(grid.dataset.epdFam, r, api)); } return; }
            const o = e.target.closest('[data-epd-open]');
            if (o) { e.preventDefault(); const pack = o.dataset.epdPack || '', q = o.dataset.epdQ || ''; if (!o.hasAttribute('data-epd-all')) close?.(); G()?.open?.(o.dataset.epdOpen, {api, filter: {...(pack ? {pack} : {}), ...(q ? {q} : {})}}); return; }
            if (e.target.closest('[data-epd-search]')) { e.preventDefault(); close?.(); openSearch(api); }
        });
    }
    /** dans un guide ouvert : la partie « 🖼 Mes images téléchargées » sous les faits sûrs */
    function guideSection(key, dg, api) {
        const fams = (GUIDE_FAMS[key] || []).filter(k => famOf(k)); if (!fams.length || !dg) return;
        const host = dg.querySelector('.ep-guide')?.parentElement || dg.querySelector('form, .h-modal-body') || dg;
        const box = document.createElement('section'); box.className = 'epd'; box.dataset.epdGuide = key; box.dataset.epdFams = fams.join(',');
        box.innerHTML = UI().spinner ? UI().spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`;
        const list = host.querySelector('.ep-guide'); if (list) list.insertAdjacentElement('afterend', box); else host.appendChild(box);
        bindSection(box, api, () => dg.close?.());
        const ctx = {api, period: guidePeriod(key)}; box._epdCtx = ctx;
        fillSection(box);
        // une galerie installée : ses images remplacent la courte liste d'exemples du haut (quelques lignes à côté de centaines d'images n'apprennent rien)
        statusNow().then(st => { if (!dg.isConnected || !fams.some(k => famOf(k).shipped || packsState(k, st).some(p => p.on))) return; const l = dg.querySelector('.ep-guide'); if (l) { l.hidden = true; l.dataset.epdHidden = '1'; } }).catch(() => {});
        // (plus de vignette sur les faits sûrs : dès qu'une galerie est installée, la liste est cachée et ses images sont dessous)
        dg.addEventListener('click', e => { const m = e.target.closest('.epd-match'); if (!m?._m) return; e.stopPropagation(); const f = m._m[0];
            if (e.target.closest('[data-epd-mall]')) G()?.open?.(f.fam, {api, filter: {q: f.row.name}}); else if (e.target.closest('[data-epd-mbig]')) G()?.open?.(f.fam, {api, filter: {pack: f.row.pack || '', q: f.row.name, pick: f.row.id}}); }, true);
    }
    window.addEventListener('lcnda:installs-changed', () => { setTimeout(() => document.querySelectorAll('section.epd[data-epd-fams]').forEach(b => fillSection(b)), 30); });

    /* ═════ les guides : chacun reçoit sa partie ; les familles sans guide en reçoivent un ═════ */
    function newGuides() {
        const D = ext.enquetePhotoGuidesData, U = D?.URL || {}, out = {};
        for (const [key, g] of Object.entries(NEW_GUIDES)) {
            const items = g.items ? g.items.slice() : [];
            for (const [step, gk] of g.from || []) {
                const grp = (D?.DATA?.[step]?.groups || []).find(x => x.k === gk); if (!grp) continue;
                for (const it of grp.items || []) items.push({n: it.n, t: it.t || '', from: it.from || null, to: it.to || null, cert: 'supposed', url: it.w && U.w ? U.w(it.w) : grp.main && U.w ? U.w(grp.main) : ''});
            }
            if (items.length) out[key] = {icon: g.icon, title: g.title, kind: g.kind, intro: g.intro, items};
        }
        return out;
    }
    let installed = false;
    function install() {
        const Xg = X()?.GUIDES, g = G(); if (!Xg || !g) return false;
        // les guides des familles qui n'en avaient pas (une fois)
        if (!installed) { Object.entries(newGuides()).forEach(([k, v]) => { if (!Xg[k]) Xg[k] = v; }); }
        // la galerie montre « 📚 Le guide » pour chaque famille
        for (const [key, ng] of Object.entries(NEW_GUIDES)) { const f = g.FAMILIES[ng.fam]; if (f && !f.guide && Xg[key]) f.guide = key; }
        // chaque guide : sa partie « 🖼 Mes images téléchargées » (après ce qu'il faisait déjà)
        for (const [key, gd] of Object.entries(Xg)) {
            if (!gd || gd._epd || !GUIDE_FAMS[key]) continue;
            const prev = gd.after; gd._epd = true;
            gd.after = (dg, api) => { try { prev?.(dg, api); } finally { guideSection(key, dg, api); } };
        }
        // un guide ouvert de l'extérieur : les guides arrivés depuis (ceux de -plus.js et -suite.js) reçoivent d'abord leur partie
        const Xa = X(); if (Xa && !Xa._epdGuide && typeof Xa.guide === 'function') { const g0 = Xa.guide; Xa._epdGuide = true; Xa.guide = (k, api) => { install(); return g0(k, api); }; }
        // chaque question : « 🖼 Mes images » + 🔎
        const P = ext.enquetePhotoPlus;
        if (P && !P._donnees && typeof P.stepButtons === 'function') { P._donnees = true; const step0 = P.stepButtons; P.stepButtons = (k, mk) => step0(k, mk) + stepRow(k); }
        installed = true;
        return true;
    }
    /** la rangée d'une question guidée (pas de mk : ces boutons ne font que lire, ils restent actifs en consultation) */
    function stepRow(k) {
        if (!(k in STEP_FAMS)) return '';
        const fams = STEP_FAMS[k].filter(f => famOf(f));
        return `<div class="ep-row epd-qrow" data-epd-step="${esc(k)}"><span class="pk-lab">🖼 ${esc(T('Mes images'))}</span>${fams.map(f => `<button type="button" class="button small secondary" data-epd-gal="${esc(f)}">${esc(famOf(f).icon)} ${esc(T(famOf(f).title))}</button>`).join('')}<button type="button" class="button small secondary" data-epd-qsearch>🔍 ${esc(T('Chercher dans mes données'))}</button></div>`;
    }
    document.addEventListener('click', e => {
        const t = e.target; if (!t.closest?.('.ep-dlg [data-epd-step]')) return;
        const gb = t.closest('[data-epd-gal]'); if (gb) { G()?.open?.(gb.dataset.epdGal, {api: curApi()}); return; }
        if (t.closest('[data-epd-qsearch]')) openSearch(curApi());
    });

    /* ═════ 🔍 Chercher dans mes données ═════ */
    const hayCache = new WeakMap();
    const hayOf = (k, r) => { let h = hayCache.get(r); if (h == null) { const fam = famOf(k); h = fold([r.name, r.place, r.desc, r.cont, G()?.period?.(r), fam?.cats?.[r.cat] ? T(fam.cats[r.cat]) : '', r.cc ? G()?.countryName?.(r.cc) : ''].filter(Boolean).join(' ')); hayCache.set(r, h); } return h; };
    const wordsOf = q => fold(q).split(/[\s,;]+/).filter(w => w.length >= 2);
    const stem = w => (w.length > 4 && /s$/.test(w) ? w.slice(0, -1) : w);
    /** les mots d'un pack (pour le proposer quand il n'est pas installé) */
    function packWords(id, k) {
        const fam = famOf(k), g = G(), aliases = Object.entries(g?.ALIASES || {}).filter(([, v]) => v === k).map(([a]) => a);
        const own = (fam?.more || []).find(m => m.id === id);
        return fold([packName(id), own ? T(own.label || own.of || '') : [T(fam?.title || ''), ...Object.values(fam?.cats || {}).map(c => T(c)), ...aliases].join(' '), MORE_WORDS[id] || ''].join(' '));
    }
    const blankSt = q => ({q, crit: [], period: null, near: null, sort: '', dir: 'asc', view: 'table', hide: [], gps: false, chips: [], dview: ''});
    function listTitle(d, r) {
        const f = (d.fields || []).find(x => !x.type || x.type === 'text' || x.type === 'place') || (d.fields || [])[0];
        const v = f ? r[f.key] : ''; return Array.isArray(v) ? v.join(', ') : String(v ?? '');
    }
    const listUrl = (d, r) => { for (const f of d.fields || []) if (f.type === 'url' && http(r[f.key])) return http(r[f.key]); return ''; };
    /** la recherche : {groups: [{key, icon, title, total, hits: [{kind, fam|d|guide, row}]}], sugg: [{id, name, offer, list}]} ; onStep(texte) */
    async function search(q, {onStep = null, isStale = () => false, per = 12} = {}) {
        const words = wordsOf(q).map(stem), out = {groups: [], sugg: [], words}; if (!words.length) return out;
        const g = G(), st = await statusNow(), hit = h => words.every(w => h.includes(w)), anyWord = h => words.some(w => h.includes(w));
        // 🖼 les galeries installées (les drapeaux des pays : toujours là)
        for (const k of g?.KEYS || []) {
            const fam = famOf(k), ps = packsState(k, st), on = ps.filter(p => p.on);
            ps.filter(p => !p.on).forEach(p => { if (anyWord(packWords(p.id, k))) out.sugg.push({id: p.id, fam: k, name: packName(p.id), p}); });
            if (!on.length && !fam.shipped) continue;
            onStep?.(T('Je cherche dans {name}…', {name: `${fam.icon} ${T(fam.title)}`}));
            let data; try { data = await g.load(k); } catch (_) { continue; }
            if (isStale()) return out;
            const hits = []; let total = 0;
            for (let i = 0; i < data.rows.length; i++) {
                if (i && i % 3000 === 0) { await yieldNow(); if (isStale()) return out; }
                const r = data.rows[i]; if (!hit(hayOf(k, r))) continue;
                total++; if (hits.length < per) hits.push({kind: 'gal', fam: k, row: r});
            }
            if (total) out.groups.push({key: k, icon: fam.icon, title: T(fam.title), total, hits});
        }
        // 📚 les guides (faits sûrs)
        const gh = [];
        for (const [key, gd] of Object.entries(X()?.GUIDES || {})) for (const it of gd.items || []) if (hit(fold(`${T(it.n)} ${T(it.t || '')} ${T(gd.title)} ${it.from || ''} ${it.to || ''}`))) gh.push({kind: 'guide', guide: key, row: it});
        if (gh.length) out.groups.push({key: 'guides', icon: '📚', title: T('Les guides'), total: gh.length, hits: gh.slice(0, per)});
        // 📊 les listes de données
        const all = (() => { try { return E().list?.() || []; } catch (_) { return []; } })();
        for (const [id, kind] of DATA_LISTS) {
            const d = all.find(x => x.id === id); if (!d || d.link) continue;
            try { if (d.enabled && !d.enabled()) continue; } catch (_) { continue; }
            const label = T(d.label || id);
            const s = E().installState ? await E().installState(d) : {ok: true};
            if (isStale()) return out;
            if (!s.ok) { if (!s.err && anyWord(fold(`${label} ${(d.keywords || []).join(' ')}`))) out.sugg.push({list: id, name: `${d.icon || ''} ${label}`.trim()}); continue; }
            onStep?.(T('Je cherche dans {name}…', {name: `${d.icon || ''} ${label}`.trim()}));
            try {
                const r = await E().fetchPage(d, blankSt(q), 0, per);
                if (isStale()) return out;
                if (r?.rows?.length) out.groups.push({key: 'list:' + id, icon: d.icon || '📊', title: label, total: Number(r.total) || r.rows.length, list: id, hits: r.rows.map(row => ({kind: 'list', d, dkind: kind, row}))});
            } catch (_) { /* une liste qui ne se lit pas : on passe */ }
        }
        return out;
    }
    const periodTxt = (from, to) => (from != null && to != null && from !== to ? `${from}–${to}` : from != null ? `${from}–…` : to != null ? `…–${to}` : '');
    /** une ligne de résultat : vignette, nom, période, lieu, source ↗ ; ＋ Indice et 🖼 */
    function hitHtml(h, i, w) {
        let th = '', name = '', sub = [], src = '', per = '';
        if (h.kind === 'gal') { const r = h.row; th = imgSrc(r.src); name = r.name; per = G()?.period?.(r) || ''; sub = [r.place, r.lic ? T('licence {l}', {l: r.lic}) : '']; src = http(r.page) || (r.q ? `https://www.wikidata.org/wiki/${r.q}` : ''); }
        else if (h.kind === 'guide') { const it = h.row, gd = X()?.GUIDES?.[h.guide]; name = T(it.n); per = periodTxt(it.from ?? null, it.to ?? null); sub = [gd ? `${gd.icon} ${T(gd.title)}` : '', it.t ? T(it.t) : '']; src = http(it.url); }
        else { const r = h.row, p = E().periodOf?.(h.d, r); th = imgSrc(r._src); name = listTitle(h.d, r); per = p ? periodTxt(p[0], p[1] !== p[0] ? p[1] : null) : ''; src = listUrl(h.d, r); }
        return `<li class="epd-hit" data-epd-hit="${i}">${th ? `<span class="epd-th"><img src="${esc(th)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="epd-th is-none" aria-hidden="true">${h.kind === 'guide' ? '📚' : '·'}</span>`}
            <span class="epd-tx"><b>${esc(name)}</b>${per ? ` <span class="ui-badge is-date">${esc(per)}</span>` : ''}${sub.filter(Boolean).length ? `<small class="muted">${esc(sub.filter(Boolean).join(' · '))}</small>` : ''}${src ? ` ${link(src, T('Source'))}` : ''}</span>
            <span class="epd-acts">${h.kind === 'gal' ? `<button type="button" class="button small secondary" data-epd-see="${i}" title="${esc(T('🔎 Ouvrir dans la galerie'))}" aria-label="${esc(T('🔎 Ouvrir dans la galerie'))}">🖼</button>` : ''}${w ? `<button type="button" class="button small" data-epd-clue="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</span></li>`;
    }
    function clueOfHit(h, api) {
        const img = api?.img?.id ? {[api.img.id]: 'yes'} : {};
        if (h.kind === 'gal') return G().clueOf(h.fam, h.row, api);
        if (h.kind === 'guide') { const it = h.row, gd = X()?.GUIDES?.[h.guide] || {}; const K = {tirages: 'support', cartepostale: 'dos', vehicules: 'objet', drapeaux: 'objet', panneaux: 'texte', plaques: 'lieu'};
            return {kind: gd.kind || K[h.guide] || 'gens', text: T(it.n), certainty: it.cert || 'probable', date_from: it.from || null, date_to: it.to || null, why: [T(it.t || ''), T('Guide : {g}', {g: T(gd.title || '')})].filter(Boolean).join(' · '), url: http(it.url), images: img}; }
        const r = h.row, d = h.d, p = E().periodOf?.(d, r) || null;
        const STEP = {support: 'support', texte: 'texte', lieu: 'lieu', gens: 'gens', objets: 'objet', date: 'date'};
        return {kind: h.dkind || STEP[r._k] || 'autre', text: listTitle(d, r).slice(0, 590), certainty: 'supposed', date_from: p ? p[0] : null, date_to: p && p[1] !== p[0] && d.id === 'epg_reperes' ? p[1] : null,
            why: T('Trouvé dans « {l} »', {l: T(d.label || d.id)}), url: listUrl(d, r), images: img};
    }
    function suggHtml(s) {
        if (s.list) return `<li class="epd-it" data-epd-sugg-list="${esc(s.list)}"><span class="epd-nm">${esc(s.name)}</span> <small class="muted">${esc(T('pas installé'))}</small> <button type="button" class="link-button" data-epd-golist="${esc(s.list)}">📊 ${esc(T('Ouvrir dans Données'))}</button></li>`;
        const offer = kiosk() ? '' : (GP()?.offerHtml?.(s.id, {label: installLabel(s.p)}) || '');
        return `<li class="epd-it" data-epd-sugg="${esc(s.id)}"><span class="epd-nm">${esc(s.name)}</span> <small class="muted">${esc(T('pas installé'))}</small> ${offer}</li>`;
    }
    /** l'écran : une case, les résultats par famille */
    function openSearch(api = curApi(), q0 = '') {
        const w = canWrite(api);
        let seq = 0, res = null, timer = 0;
        const dg = ext.openDialog?.({eyebrow: T('🔎 ENQUÊTE PHOTO'), title: T('🔍 Chercher dans mes données'), submitLabel: T('Fermer'), wide: true, onSubmit: () => true,
            body: `<div class="epd-search" data-epd-root>
                <form class="epd-bar" data-epd-form role="search"><input type="search" data-epd-q value="${esc(q0)}" placeholder="${esc(T('Une voiture, un uniforme, un clocher, une année…'))}" aria-label="${esc(T('Chercher dans mes données'))}"><button type="submit" class="button small" data-epd-go>🔍 ${esc(T('Chercher'))}</button></form>
                <p class="ui-hint">${esc(T('Je cherche dans les galeries installées, les guides et les listes de 📊 Données, sur cet ordinateur. Rien ne part sur Internet.'))}</p>
                ${w ? '' : `<p class="muted"><small>${esc(T('Mode consultation : on regarde, rien ne s’ajoute à l’enquête.'))}</small></p>`}
                <p class="muted epd-status" data-epd-status aria-live="polite"></p>
                <div class="epd-res" data-epd-res></div></div>`,
            onOpen: d => { d.classList.add('epd-dlg'); d.dataset.epdSearch = '1'; }});
        if (!dg) return null;
        const $ = s => dg.querySelector(s), status = t => { const el = $('[data-epd-status]'); if (el) el.textContent = t; };
        const flat = [];
        async function run() {
            const q = $('[data-epd-q]').value.trim(), my = ++seq;
            if (wordsOf(q).length === 0) { $('[data-epd-res]').innerHTML = ''; status(T('Écris au moins deux lettres.')); return; }
            status(T('Je cherche…'));
            res = await search(q, {onStep: t => { if (my === seq) status(t); }, isStale: () => my !== seq || !dg.isConnected});
            if (my !== seq) return;
            flat.length = 0;
            const groups = res.groups.map(gr => { const start = flat.length; gr.hits.forEach(h => flat.push(h));
                const more = gr.total > gr.hits.length ? (gr.list ? `<button type="button" class="link-button" data-epd-golist="${esc(gr.list)}">${esc(T('Voir les {n} dans Données →', {n: nf(gr.total)}))}</button>`
                    : G()?.FAMILIES?.[gr.key] ? `<button type="button" class="link-button" data-epd-gomore="${esc(gr.key)}">${esc(T('Voir les {n} dans la galerie →', {n: nf(gr.total)}))}</button>` : '') : '';
                return `<section class="epd-grp" data-epd-grp="${esc(gr.key)}"><h3>${esc(gr.icon)} ${esc(gr.title)} <small class="muted">(${esc(nf(gr.total))})</small></h3><ul class="epd-hits">${gr.hits.map((h, j) => hitHtml(h, start + j, w)).join('')}</ul>${more}</section>`; });
            const sugg = res.sugg.length ? `<section class="epd-grp is-sugg" data-epd-suggs><h3>📦 ${esc(T('Pas installé, mais pourrait aider'))}</h3><ul class="epd-list">${res.sugg.map(suggHtml).join('')}</ul>${kiosk() ? `<p class="muted"><small>${esc(T('Mode consultation : rien ne s’installe.'))}</small></p>` : ''}</section>` : '';
            const n = res.groups.reduce((s, gr) => s + gr.total, 0);
            $('[data-epd-res]').innerHTML = (groups.join('') || (A().empty ? A().empty(T('Rien trouvé dans tes données.'), {icon: '🔎'}) : `<p class="empty-line">${esc(T('Rien trouvé dans tes données.'))}</p>`)) + sugg;
            status(n ? T('Résultats : {n}', {n: nf(n)}) : '');
        }
        dg.addEventListener('submit', e => { if (e.target.closest('[data-epd-form]')) { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); run(); } }, true);
        dg.addEventListener('input', e => { if (e.target.closest('[data-epd-q]')) { clearTimeout(timer); timer = setTimeout(run, 450); } });
        dg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('[data-epd-q]')) { e.preventDefault(); clearTimeout(timer); run(); } });
        dg.addEventListener('click', e => {
            const t = e.target;
            const c = t.closest('[data-epd-clue]'); if (c) { const h = flat[Number(c.dataset.epdClue)]; if (!h || !canWrite(api)) return; dg.close(); api.editClue(clueOfHit(h, api)); return; }
            const s = t.closest('[data-epd-see]'); if (s) { const h = flat[Number(s.dataset.epdSee)]; if (h?.kind === 'gal') { dg.close(); G().open(h.fam, {api, filter: {q: h.row.name, cat: h.row.cat || ''}}); } return; }
            const m = t.closest('[data-epd-gomore]'); if (m) { dg.close(); G().open(m.dataset.epdGomore, {api, filter: {q: $('[data-epd-q]').value.trim()}}); return; }
            const l = t.closest('[data-epd-golist]'); if (l) { dg.close(); try { E().open?.(l.dataset.epdGolist, {q: $('[data-epd-q]').value.trim()}); } catch (x) { toast(x.message, 'error'); } }
        });
        window.addEventListener('lcnda:installs-changed', function again() { if (!dg.isConnected) { window.removeEventListener('lcnda:installs-changed', again); return; } if (res) setTimeout(run, 60); });
        setTimeout(() => { $('[data-epd-q]')?.focus(); if (q0) run(); }, 30);
        return dg;
    }

    if (!install()) document.addEventListener('DOMContentLoaded', () => { if (!install()) setTimeout(install, 300); }, {once: true});
    setTimeout(install, 0); setTimeout(install, 400); // les guides de -plus.js et -suite.js arrivent un peu après
    ext.enquetePhotoDonnees = {openSearch, search, sectionHtml, guideSection, stepRow, GUIDE_FAMS, STEP_FAMS, DATA_LISTS, NEW_GUIDES, install};
})();
