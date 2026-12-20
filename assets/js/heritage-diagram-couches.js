/* LCNDA — 🗂 « Carte en couches » : superposer plusieurs cartes de Graphiques → Cartes sur un même fond (Graphiques → Cartes).
 *  · spec.layers = [{id, name, spec (un diagramme carte complet : choropleth, bubblemap, flowmap, dotmap…), opacity 0–100,
 *    visible, blend}] (du bas vers le haut, 12 au plus) ; réglages communs dans spec.o : cadrage (o.frame : '' = tout ce que
 *    montrent les couches, 'first' = celui de la couche du bas, 'custom' = o.view), projection (o.proj…, ⚙️ Personnaliser →
 *    🧭 Projection), fond (mer, pays voisins, ⚙️ Personnaliser → 🗺 Fond de carte), hauteur ;
 *  · le dessin : un cadre et une projection calculés une fois, puis chaque couche dessinée DANS ce cadre (o.__frame, lu par
 *    viewOf / projOf / fitProj / drawBase de heritage-diagram-cartes.js : même vue, même projection, même taille, sans son propre
 *    fond) ; le fond (mer, terres, pays voisins) une seule fois, tout en bas ; chaque couche dans son groupe, avec son opacité et
 *    son mélange, dans l'ordre ; une légende par couche sous la carte (titrée du nom de la couche) ;
 *  · les cartes abstraites (carte en grille, carte déformée, anamorphose déformée, 3D, petites cartes, avant / après) ne se
 *    calent pas sur une vraie carte : refusées comme couche, avec un message ;
 *  · l'éditeur (onglet Données) : « 🗂 Couches » — ＋ Ajouter (une carte de la galerie ou une de mes cartes), renommer, 👁,
 *    opacité, glisser pour ranger (et ↑ ↓), dupliquer, supprimer (↶ Annuler), « ✎ Modifier cette couche » (l'éditeur habituel sur
 *    la couche, puis retour) ; mode consultation : lecture seule ;
 *  · « Partir des données » : des assemblages tout prêts (« Graphique » : zones colorées + ronds, chaleur + points, flux sur la
 *    carte des frontières, zones + flux), avec les chiffres de l'arbre si on veut ;
 *  · ⚙️ Personnaliser → ▦ Motifs au lieu des couleurs (cartes à zones colorées : impression en noir et blanc) ;
 *  · export PNG / SVG / PDF comme les autres cartes (noté dans « Qui a vu quoi ») ; scène du 🎞 Studio d'animation (réglage qui
 *    bouge : l'apparition des couches l'une après l'autre).
 * Test : tests/test-diagramme-couches.js. Textes : assets/i18n/src/diagramme-couches.tsv.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const DR = ext.diagramRender, G = ext.diagramCartes; if (!DR?.KINDS || !G) return;
    const A = () => root.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = DR.num, color = DR.color, textW = DR.textW;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor'} = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${fill}">${esc(s)}</text>`;
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const MAX = 12, KIND = 'layers';
    const BLENDS = [['', 'Normal'], ['multiply', 'Produit (les couleurs se foncent)'], ['screen', 'Superposition claire (les couleurs s’éclaircissent)'], ['darken', 'Garder le plus foncé'], ['lighten', 'Garder le plus clair']];
    const BLEND_KEYS = new Set(BLENDS.map(b => b[0]).filter(Boolean));

    /* ═════════ Ce qui peut être une couche ═════════ */
    // les cartes abstraites : leurs formes ne sont pas à leur vraie place, elles ne se calent pas sur une carte commune
    const REFUSE = {
        tilegrid: 'une carte en grille (des carrés à la place des zones) ne se cale pas sur une vraie carte',
        cartogram: 'une carte déformée (les zones changent de taille) ne se cale pas sur une vraie carte',
        map3d: 'une carte en 3D ne se superpose pas à une carte à plat',
        smallmaps: 'des petites cartes côte à côte ne se superposent pas : prends une seule période',
        beforeafter: 'deux cartes côte à côte ne se superposent pas : fais une couche par période',
        layers: 'une carte en couches ne se met pas dans une autre',
    };
    /** '' : la carte peut être une couche ; sinon la raison, en mots simples */
    function refusal(spec) {
        const k = String(spec?.kind || ''), K = DR.KINDS[k];
        if (!K) return i18n('cette sorte de carte n’existe pas ici');
        if (K.group !== 'Cartes') return i18n('ce n’est pas une carte');
        if (REFUSE[k]) return i18n(REFUSE[k]);
        const o = spec.o || {};
        if (k === 'anamorph' && !(o.morph !== '' && o.morph != null && Number(o.morph) === 0)) return i18n('une anamorphose déforme les zones : mets « Déformation » à 0 % pour la superposer');
        if (k === 'travelmap' && !(o.pull !== '' && o.pull != null && Number(o.pull) === 0)) return i18n('une anamorphose par le temps de trajet déplace les lieux : mets « Déplacement des lieux » à 0 %');
        return '';
    }
    const okKind = k => !refusal({kind: k, o: k === 'anamorph' ? {morph: 0} : k === 'travelmap' ? {pull: 0} : {}});

    /* ═════════ Les couches du diagramme ═════════ */
    let idSeq = 0;
    const newId = () => 'c' + Date.now().toString(36).slice(-5) + (++idSeq).toString(36);
    const labelOf = spec => DR.KINDS[spec?.kind]?.label || i18n('Couche');
    const iconOf = spec => DR.KINDS[spec?.kind]?.icon || '🗺️';
    /** une couche lue dans spec.layers (bornée : un diagramme importé ne glisse rien d'autre) */
    function normLayer(L, i) {
        const op = num(L.opacity);
        return {id: /^[a-z0-9_-]{1,24}$/i.test(String(L.id || '')) ? String(L.id) : 'c' + i, name: String(L.name ?? '').trim().slice(0, 60) || i18n(labelOf(L.spec)),
            spec: L.spec, opacity: L.opacity === '' || L.opacity == null ? 100 : clamp(op, 0, 100), visible: L.visible !== false, blend: BLEND_KEYS.has(L.blend) ? L.blend : ''};
    }
    const layersOf = spec => (Array.isArray(spec?.layers) ? spec.layers : []).filter(L => L && typeof L === 'object' && L.spec && typeof L.spec === 'object' && typeof L.spec.kind === 'string').slice(0, MAX).map(normLayer);

    const parseView = v => { const a = String(v || '').split(/[\s,;]+/).filter(Boolean).map(Number); return a.length === 4 && a.every(Number.isFinite) && a[2] > a[0] && a[3] > a[1] ? [clamp(a[0], -180, 180), clamp(a[1], -85, 85), clamp(a[2], -180, 180), clamp(a[3], -85, 85)] : null; };
    const okView = v => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite) && v[2] > v[0] && v[3] > v[1];

    /* ── l'attente : une couche dont le fond arrive encore → le dessin entier se refait quand tout est là ── */
    const WAIT = {};
    const waits = new Map(); let waitSeq = 0, waitT = 0;
    function waitBox(spec, W, tries = 0) {
        const tok = 'lw' + (++waitSeq); waits.set(tok, {spec: {...spec}, width: W + 32, tries});
        if (waits.size > 120) [...waits.keys()].slice(0, waits.size - 120).forEach(k => waits.delete(k));
        schedule(tries);
        const h = Math.round(W * .62);
        return {h, svg: `<g data-lay-wait="${tok}"><rect width="${r1(W)}" height="${h}" rx="10" fill="#eef2f6"/>${T(W / 2, h / 2, i18n('🗺️ Chargement des couches…'), {anchor: 'middle', size: Math.max(11, W / 40), fill: '#667'})}</g>`};
    }
    function schedule(tries) {
        if (typeof document === 'undefined') return;
        clearTimeout(waitT);
        waitT = setTimeout(async () => {
            try { await Promise.race([G.pending ? G.pending() : null, new Promise(r => setTimeout(r, 8000))]); } catch (_) { /* un fond qui ne vient pas : son message s'affiche */ }
            document.querySelectorAll('[data-lay-wait]').forEach(el => {
                const tok = el.getAttribute('data-lay-wait'), w = waits.get(tok), svg = el.closest('svg'); if (!w || !svg?.parentNode) return;
                waits.delete(tok); renderTries = w.tries + 1;
                try { svg.outerHTML = DR.svg(w.spec, w.width); } catch (_) { /* rien */ } finally { renderTries = 0; }
            });
        }, Math.min(3000, 60 + tries * 150));
    }
    let renderTries = 0;

    /** le cadrage « naturel » d'une couche (celui qu'elle prendrait seule) : mémoire des derniers */
    const viewMem = new Map();
    function naturalView(L, fs) {
        let key = ''; try { key = JSON.stringify(L.spec); } catch (_) { key = ''; }
        if (key && viewMem.has(key)) return viewMem.get(key);
        const K = DR.KINDS[L.spec.kind]; let out = null;
        try { out = K.render({...L.spec, o: {...(L.spec.o || {})}}, 480, fs); } catch (e) { console.error(e); return null; }
        if (!out || /data-geo-wait=/.test(out.svg || '')) return WAIT;
        const v = out.geo?.pr?.view && okView(out.geo.pr.view) ? out.geo.pr.view.slice() : (() => { try { return G.viewOf(L.spec.o || {}); } catch (_) { return null; } })();
        if (key && okView(v)) { viewMem.set(key, v); if (viewMem.size > 40) viewMem.delete(viewMem.keys().next().value); }
        return okView(v) ? v : null;
    }

    /** une petite légende (les éléments rendus par une sorte : {label, color, type?, width?}) */
    function legendItems(items, y0, maxW, fs) {
        let x = 0, y = y0, out = '';
        const lh = fs * 1.5;
        items.slice(0, 30).forEach(it => {
            const lab = String(it.label ?? '').slice(0, 90), iw = fs * 1.3 + 6 + textW(lab, fs * .85) + fs;
            if (x > 0 && x + iw > maxW) { x = 0; y += lh; }
            const mid = y + lh / 2, c = color(it.color, '#888');
            if (it.type === 'line' || it.type === 'dash') out += `<line x1="${r1(x)}" y1="${r1(mid)}" x2="${r1(x + fs * 1.3)}" y2="${r1(mid)}" stroke="${c}" stroke-width="${r2(clamp(num(it.width) || 2, .5, 8))}"${it.type === 'dash' ? ' stroke-dasharray="4 3"' : ''}/>`;
            else out += `<rect x="${r1(x)}" y="${r1(mid - fs / 2)}" width="${r1(fs * 1.3)}" height="${r1(fs)}" rx="2" fill="${c}"/>`;
            out += T(x + fs * 1.3 + 6, mid, lab, {size: fs * .85});
            x += iw;
        });
        return {svg: out, h: items.length ? y - y0 + lh : 0};
    }

    /* ═════════ 🗂 Le dessin ═════════ */
    /** le cadre commun, calculé une fois : {view, pr, F} (F = o.__frame donné à chaque couche : vue, projection, largeur, hauteur) */
    function frameOf(spec, W, fs, usable = null) {
        const o = spec.o || {}; usable = usable || layersOf(spec).filter(L => L.visible && !refusal(L.spec));
        // 1. le cadrage commun : le mien, celui de la couche du bas, ou tout ce que montrent les couches
        let view = o.frame === 'custom' ? parseView(o.view) : null;
        if (!view) {
            let v0 = null;
            for (const L of (o.frame === 'first' ? usable.slice(0, 1) : usable)) {
                const v = naturalView(L, fs); if (v === WAIT) return WAIT; if (!v) continue;
                v0 = v0 ? [Math.min(v0[0], v[0]), Math.min(v0[1], v[1]), Math.max(v0[2], v[2]), Math.max(v0[3], v[3])] : v.slice();
            }
            view = v0 || G.MAPS.fr.view.slice();
        }
        // 2. la projection et la taille, une seule fois
        let ps = G.projOf(o, view); if (typeof ps === 'string') ps = {kind: ps};
        const fin = v => (Number.isFinite(v) ? v : null);
        const proj = {kind: ps.kind, lon: fin(ps.lon), lat: fin(ps.lat), rot: fin(ps.rot), explicit: !!ps.explicit, south: !!ps.south, ...(ps.x ? {x: ps.x} : {})}; // ⬇ Sud en haut : toutes les couches tournées ensemble
        const pr = G.fitProj(proj, view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)); pr.allOutre = true;
        return {view, pr, F: {view: view.slice(), proj, w: W, h: pr.h}};
    }
    let seq = 0;
    function couches(spec, W, fs) {
        const o = spec.o || {}, all = layersOf(spec), warn = [], usable = [];
        all.forEach(L => { if (!L.visible) return; const why = refusal(L.spec); if (why) { warn.push(i18n('« {name} » n’est pas dessinée : {why}.', {name: L.name, why})); return; } usable.push(L); });
        const empty = msg => { const h = Math.round(clamp(W * .45, 160, 520)); return {h: h + warn.length * fs * 1.5, svg: `<rect width="${r1(W)}" height="${h}" rx="10" fill="#f3f5f8" stroke="#cfd4db"/>${T(W / 2, h / 2, msg, {anchor: 'middle', size: fs, fill: '#555'})}${warn.map((t, i) => T(0, h + fs * (1 + i * 1.5), '⚠ ' + t, {size: fs * .8, fill: '#a5552a'})).join('')}`}; };
        if (!usable.length) return empty(all.length ? i18n('Toutes les couches sont cachées : montre-en une (👁).') : i18n('Ajoute une couche (onglet Données → ＋ Ajouter une couche).'));
        const FR = frameOf(spec, W, fs, usable); if (FR === WAIT) return waitBox(spec, W, renderTries);
        const {view, pr, F} = FR, h = pr.h;
        // 3. le fond, une fois, tout en bas : celui de la couche du bas (pays, niveau), réglé ici (mer, voisins, fond de carte)
        const o1 = usable[0].spec.o || {}, oB = {...o, map: o1.map, country: o1.country, level: o1.level, frame: 'custom', view: view.join(', '), __frame: F};
        try { const lv = G.levelOf(oB)[0], M = G.MAPS[G.mapOf(oB)]; if (lv === 'com' || lv === 'par') oB.level = (G.mapOf(oB) === 'pays' ? G.paysLevels(G.paysOf(oB)) : M.levels)[0][0]; } catch (_) { /* le niveau par défaut */ }
        const baseId = G.baseIdOf(oB, view), ctxId = G.ctxIdOf(oB, baseId, view);
        const wait = G.needBases(spec, W, [baseId, ctxId]); if (wait) return wait;
        const base = G.loaded(baseId), ctx = ctxId ? G.loaded(ctxId) : null, uid = 'lay' + (++seq);
        const land = color(o.zoneColor, G.LAND), B = G.drawBase({...spec, o: {...oB, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, W, h, () => ({fill: land, title: ''}), uid);
        // 4. chaque couche dans le même cadre, sans son fond
        const fade = o.fade === '' || o.fade == null ? NaN : Number(o.fade), n = usable.length;
        const probe = [[(view[0] + view[2]) / 2, (view[1] + view[3]) / 2], [view[0] + (view[2] - view[0]) * .2, view[1] + (view[3] - view[1]) * .7]];
        const parts = [], legs = [], attrs = new Set(G.attrOf(base, ctx).replace(/^Fond : /, '').split(' ; '));
        let waiting = false;
        usable.forEach((L, i) => {
            const K = DR.KINDS[L.spec.kind], so = {...(L.spec.o || {})};
            const sub = {...L.spec, o: {...so, __frame: {...F, bare: true}, frame: 'custom', view: view.join(', '), fit: false, insets: false, idf: 'none', legend: so.legend === 'right' ? 'bottom' : so.legend}};
            let out = null; try { out = K.render(sub, W, fs); } catch (e) { console.error(e); warn.push(i18n('« {name} » n’a pas pu être dessinée.', {name: L.name})); return; }
            if (!out || typeof out.svg !== 'string') return;
            if (/data-geo-wait=/.test(out.svg)) { waiting = true; return; }
            // calée sur le cadre commun ? (un lieu connu au même endroit, au demi-pixel près)
            const lp = out.geo?.pr;
            if (lp?.p && probe.some(([lo, la]) => { const a = lp.p(lo, la), b = pr.p(lo, la); return Number.isFinite(b[0]) && Number.isFinite(b[1]) && !(Math.abs(a[0] - b[0]) < .5 && Math.abs(a[1] - b[1]) < .5); })) { warn.push(i18n('« {name} » ne se cale pas sur la carte commune : elle n’est pas dessinée.', {name: L.name})); return; }
            let s = out.svg.replace(/\sdata-geo-map="/g, ' data-lay-map="').replace(/<rect data-geo-hit="1"[^>]*\/>/g, '')
                .replace(/<text\b[^>]*>Fond : ([^<]*)<\/text>/g, (m, t) => { t.split(' ; ').forEach(x => attrs.add(x)); return ''; });
            const pat = !!so.patterns && /data-pat-for=/.test(s);
            let op = L.opacity / 100; if (Number.isFinite(fade)) op *= clamp(fade * n - i, 0, 1);
            const id = `${uid}l${i}`;
            parts.push(`<g data-layer="${esc(L.id)}" data-layer-kind="${esc(L.spec.kind)}" data-layer-name="${esc(L.name)}"${op < 1 ? ` opacity="${r2(op)}"` : ''}${L.blend ? ` style="mix-blend-mode:${L.blend}"` : ''} clip-path="url(#${uid}m)"><g id="${id}">${s}</g></g>`);
            legs.push({L, id, below: Math.max(0, (Number(out.h) || h) - h), items: Array.isArray(out.legend) ? out.legend : [], src: pat ? s : ''});
        });
        if (waiting) return waitBox(spec, W, renderTries);
        // 5. une légende par couche, sous la carte (son nom en titre)
        let defs = '', leg = '', y = h;
        if (o.legend !== 'none' && legs.length) {
            y += fs * .7;
            legs.forEach(g => {
                let blk = T(0, fs * .75, `${iconOf(g.L.spec)} ${g.L.name}`, {size: fs * .95, weight: 700}), by = fs * 1.5;
                if (g.below > 2) { defs += `<clipPath id="${g.id}c"><rect width="${r1(W)}" height="${r1(g.below)}"/></clipPath>`; blk += `<g transform="translate(0 ${r1(by)})"><g clip-path="url(#${g.id}c)"><use href="#${g.id}" transform="translate(0 ${r1(-h)})"/></g></g>`; by += g.below; }
                if (g.items.length) { const L2 = legendItems(g.items, by, W, fs); blk += g.src && G.patternize ? G.patternize(L2.svg, g.src) : L2.svg; by += L2.h; }
                if (g.below <= 2 && !g.items.length) { blk += T(0, by + fs * .4, i18n('(pas de légende pour cette couche)'), {size: fs * .78, fill: '#666'}); by += fs; }
                leg += `<g data-layer-legend="${esc(g.L.id)}" transform="translate(0 ${r1(y)})">${blk}</g>`; y += by + fs * .6;
            });
        }
        warn.forEach(t => { leg += T(0, y + fs * .8, '⚠ ' + t, {size: fs * .78, fill: '#a5552a'}); y += fs * 1.4; });
        const attr = 'Fond : ' + [...attrs].filter(Boolean).join(' ; ');
        const svg = `<g data-geo-map="${uid}" data-layers="${parts.length}"><rect data-geo-hit="1" width="${r1(W)}" height="${r1(h)}" fill="none" pointer-events="none"/><defs><clipPath id="${uid}m"><rect width="${r1(W)}" height="${r1(h)}"/></clipPath>${defs}</defs>`
            + `${B.svg}${parts.join('')}<text x="${r1(W - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(attr)}</text><rect width="${r1(W)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6" pointer-events="none"/></g>${leg}`;
        return {h: Math.ceil(y + fs * .3), svg, geo: {uid, pr, w: W, h}, desc: i18n('Carte en couches : {list}.', {list: legs.map(g => g.L.name).join(', ')})};
    }

    /* ═════════ Avant le dessin : chaque couche préparée (fonds chargés, chiffres de l'arbre relus) ═════════ */
    async function resolve(spec) {
        const s = clone(spec || {}) || {}; s.layers = Array.isArray(s.layers) ? s.layers.slice(0, MAX) : [];
        await Promise.all(s.layers.map(async L => {
            if (!L?.spec?.kind || refusal(L.spec)) return;
            const K = DR.KINDS[L.spec.kind]; if (!K?.resolve) return;
            try { const r = await Promise.race([K.resolve(L.spec), new Promise(res => setTimeout(() => res(null), 20000))]); if (r && typeof r === 'object') L.spec = {...r, kind: L.spec.kind}; } catch (_) { /* la couche telle quelle */ }
        }));
        const first = s.layers.find(L => L?.spec && L.visible !== false && !refusal(L.spec)), ids = new Set(['monde-110m', 'monde-50m']);
        if (first) { try { const o1 = first.spec.o || {}; const L0 = (G.mapOf(o1) === 'pays' ? G.paysLevels(G.paysOf(o1)) : G.MAPS[G.mapOf(o1)].levels); const lv = G.levelOf(o1); ids.add((lv[0] === 'com' || lv[0] === 'par' ? L0[0] : lv)[1].replace(/^monde$/, 'monde-110m')); } catch (_) { /* le monde suffit */ } }
        await Promise.all([...ids].map(id => G.load(id).catch(() => {})));
        return s;
    }

    /* ═════════ Les assemblages tout prêts ═════════ */
    const sub = (kind, extra = {}) => { const K = DR.KINDS[kind]; if (!K) return null; const s = {kind, ...clone(K.sample ? K.sample() : {})}; s.o = {...(s.o || {}), ...extra}; return s; };
    const PRESET_DEF = {
        zones_ronds: ['Zones colorées + ronds', [['choropleth', 'Naissances par département', 100, {key: 'geo:births:0::', label: 'Naissances (ou baptêmes)'}], ['bubblemap', 'Naissances par lieu (ronds)', 85, {key: 'geo:deaths:0::', label: 'Décès (ou sépultures)', name: 'Décès par lieu (ronds)'}]]],
        chaleur_points: ['Chaleur + points', [['contourmap', 'Où les événements se serrent', 75], ['dotmap', 'Un point par événement', 100]]],
        flux_frontieres: ['Flux sur la carte des frontières', [['bordermap', 'Frontières de l’époque', 100], ['flowmap', 'Départs et arrivées', 90, {key: 'geo:birth_death:0::', label: 'Lieu de naissance → lieu de décès'}]]],
        zones_flux: ['Zones colorées + flux', [['choropleth', 'Naissances par département', 100, {key: 'geo:births:0::', label: 'Naissances (ou baptêmes)'}], ['flowmap', 'Départs et arrivées', 90, {key: 'geo:birth_death:0::', label: 'Lieu de naissance → lieu de décès'}]]],
    };
    // par-dessus une autre couche : moins de noms (ceux de la couche du dessous suffisent)
    const QUIET = {choropleth: {labels: 'none'}, flowmap: {placeLabels: 'none'}, bubblemap: {placeLabels: 'none'}, dotmap: {}, contourmap: {}, bordermap: {}};
    /** un assemblage → les couches (exemples ; tree : les chiffres de l'arbre pour les cartes qui savent les relire) */
    function presetLayers(key, tree = false) {
        const P = PRESET_DEF[key] || PRESET_DEF.zones_ronds;
        return P[1].map(([kind, name, opacity, live], i) => { const s = sub(kind, i ? QUIET[kind] || {} : {}); if (!s) return null; const t = tree && live; if (t) { s.live = {key: live.key, label: i18n(live.label)}; s.rows = []; }
            return {id: `${key.slice(0, 6)}${i}`, name: i18n(t && live.name ? live.name : name), opacity, visible: true, spec: s}; }).filter(Boolean);
    }
    const SAMPLE = () => ({o: {title: i18n('Ma famille sur une carte en couches'), subtitle: i18n('zones, ronds et flux sur le même fond')},
        layers: [...presetLayers('zones_ronds'), ...presetLayers('zones_flux').slice(1)].map((L, i) => ({...L, id: ['zones', 'ronds', 'flux'][i] || L.id, spec: i === 2 ? {...L.spec, o: {...L.spec.o, placeLabels: 'none'}} : L.spec}))});

    /* ═════════ L'onglet Données : 🗂 Couches ═════════ */
    let CSS_DONE = false;
    function css() {
        if (CSS_DONE || typeof document === 'undefined') return; CSS_DONE = true;
        const st = document.createElement('style'); st.id = 'lay-css';
        st.textContent = `.h-lay{display:grid;gap:10px;min-width:0}.h-lay h4{margin:0}.h-lay-list{list-style:none;margin:0;padding:0;display:grid;gap:8px;min-width:0}
.h-lay-row{display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:6px 8px;align-items:center;padding:8px;border:1px solid #d6d9de;border-radius:10px;background:#fafbfc;min-width:0}
.h-lay-row.is-off{opacity:.6}.h-lay-row.is-drag{outline:2px dashed #055dff;outline-offset:2px}.h-lay-row.is-over{box-shadow:0 -3px 0 #055dff}
.h-lay-grip{cursor:grab;touch-action:none;min-width:30px}.h-lay-name{min-width:0;width:100%;font-weight:600}
.h-lay-kind{grid-column:1/-1;font-size:12px;color:var(--muted,#5f6670);overflow-wrap:anywhere}
.h-lay-op{grid-column:1/-1;display:flex;align-items:center;gap:8px;min-width:0;font-size:13px}.h-lay-op input{flex:1 1 auto;min-width:0}.h-lay-op output{flex:0 0 auto;font-variant-numeric:tabular-nums;min-width:3.2em;text-align:right}
.h-lay-blend{grid-column:1/-1;display:flex;align-items:center;gap:8px;min-width:0;font-size:13px}.h-lay-blend select{min-width:0;flex:1 1 auto;max-width:100%}
.h-lay-act{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;min-width:0}.h-lay-act .button,.h-lay-act .icon-button{margin:0}
.h-lay-bad{grid-column:1/-1;margin:0;font-size:12px;color:#a5552a}.h-lay-add{display:flex;flex-wrap:wrap;gap:6px;min-width:0}.h-lay-add .button{margin:0}
.h-lay-pick{display:grid;gap:6px;min-width:0}.h-lay-pick select{min-width:0;max-width:100%}.h-lay-pick div{display:flex;flex-wrap:wrap;gap:6px}
:root[data-theme="dark"] .h-lay-row{background:#232323;border-color:#4c4c4c}:root[data-theme="dark"] .h-lay-kind{color:#c2c6cc}:root[data-theme="dark"] .h-lay-bad{color:#f0a070}`;
        document.head.appendChild(st);
    }
    const mapDiagrams = async () => { const I = ext.diagramsInternals; if (!I?.list) return []; const l = await I.list().catch(() => []); return (l || []).filter(d => DR.KINDS[d.kind]?.group === 'Cartes' && !refusal({kind: d.kind, o: d.spec?.o || {}})); };
    function rowHtml(L, i, n, ro) {
        const why = refusal(L.spec), dis = ro ? ' disabled' : '';
        return `<li class="h-lay-row${L.visible ? '' : ' is-off'}" data-lay-id="${esc(L.id)}" data-lay-i="${i}"${ro ? '' : ' draggable="true"'}>
            <button type="button" class="icon-button small h-lay-grip" data-lay-grip title="${esc(i18n('Glisser pour ranger (ou flèches ↑ ↓)'))}" aria-label="${esc(i18n('Ranger la couche {name} (flèches haut et bas)', {name: L.name}))}"${dis}>⠿</button>
            <button type="button" class="icon-button small" data-lay-eye aria-pressed="${L.visible}" title="${esc(L.visible ? i18n('Cacher cette couche') : i18n('Montrer cette couche'))}" aria-label="${esc(L.visible ? i18n('Cacher cette couche') : i18n('Montrer cette couche'))}"${dis}>${L.visible ? '👁' : '🙈'}</button>
            <input type="text" class="h-lay-name" data-lay-name maxlength="60" value="${esc(L.name)}" aria-label="${esc(i18n('Nom de la couche'))}"${ro ? ' readonly' : ''}>
            <span class="h-lay-kind">${esc(iconOf(L.spec))} ${esc(i18n(labelOf(L.spec)))} · ${esc(i == n - 1 ? i18n('dessinée par-dessus les autres') : i === 0 ? i18n('dessinée tout en bas') : i18n('couche {k} sur {n}', {k: i + 1, n}))}</span>
            ${why ? `<p class="h-lay-bad">⚠ ${esc(why)}</p>` : ''}
            <label class="h-lay-op"><span>${esc(i18n('Opacité'))}</span><input type="range" min="0" max="100" step="5" data-lay-op value="${Math.round(L.opacity)}"${dis}><output>${Math.round(L.opacity)} %</output></label>
            <label class="h-lay-blend"><span>${esc(i18n('Mélange'))}</span><select data-lay-blend${dis}>${BLENDS.map(([k, l]) => `<option value="${k}"${L.blend === k ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            ${ro ? '' : `<span class="h-lay-act"><button type="button" class="icon-button small" data-lay-up title="${esc(i18n('Monter (dessinée plus haut)'))}" aria-label="${esc(i18n('Monter'))}"${i === n - 1 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-lay-down title="${esc(i18n('Descendre (dessinée plus bas)'))}" aria-label="${esc(i18n('Descendre'))}"${i === 0 ? ' disabled' : ''}>↓</button>
                <button type="button" class="button small secondary" data-lay-edit>✎ ${esc(i18n('Modifier cette couche'))}</button><button type="button" class="button small secondary" data-lay-dup title="${esc(i18n('Une copie juste au-dessus'))}"${n >= MAX ? ' disabled' : ''}>⧉ ${esc(i18n('Dupliquer'))}</button><button type="button" class="button small secondary" data-lay-del>🗑 ${esc(i18n('Supprimer'))}</button></span>`}
        </li>`;
    }
    function paneHtml(spec) {
        const L = layersOf(spec), ro = kiosk(), n = L.length;
        // la couche du haut en premier (comme dans un logiciel de dessin)
        const list = L.map((x, i) => [x, i]).reverse().map(([x, i]) => rowHtml(x, i, n, ro)).join('');
        return `<div class="h-lay" data-lay>
            <h4>🗂 ${esc(i18n('Couches'))} <small class="muted">(${n}/${MAX})</small></h4>
            <p class="ui-hint">${esc(i18n('Chaque couche est une carte entière. La couche du haut de la liste est dessinée par-dessus. Toutes partagent le même cadrage, la même projection et le même fond (onglets Réglages et ⚙️ Personnaliser).'))}</p>
            ${n ? `<ol class="h-lay-list" data-lay-list>${list}</ol>` : `${window.LCNDA_APP.empty(i18n('Aucune couche pour l’instant.'))}`}
            ${ro ? '' : `<div class="h-lay-add"><button type="button" class="button small" data-lay-add="gallery"${n >= MAX ? ' disabled' : ''}>＋ ${esc(i18n('Ajouter une couche'))}</button><button type="button" class="button small secondary" data-lay-add="saved"${n >= MAX ? ' disabled' : ''}>＋ ${esc(i18n('Une de mes cartes'))}</button></div><div data-lay-pick></div>`}
            ${n >= MAX ? `<p class="ui-hint">${esc(i18n('12 couches au plus : une carte se lit mal au-delà.'))}</p>` : ''}
        </div>`;
    }
    function dataPane(pane, api) {
        css();
        const host = document.createElement('div'); host.className = 'h-lay-host'; pane.prepend(host);
        const spec = () => api.spec();
        const list = () => { const s = spec(); if (!Array.isArray(s.layers)) s.layers = []; return s.layers; };
        const paint = (focusSel = '') => { const y = pane.scrollTop; host.innerHTML = paneHtml(spec()); pane.scrollTop = y; if (focusSel) host.querySelector(focusSel)?.focus(); };
        const changed = (focusSel = '') => { api.changed(); paint(focusSel); };
        const idxOf = el => { const li = el.closest('[data-lay-id]'); if (!li) return -1; const id = li.dataset.layId; return layersOf(spec()).findIndex(L => L.id === id); };
        const raw = i => { const l = list(); const L = l[i]; if (L && !L.id) L.id = layersOf(spec())[i]?.id || newId(); return L; };
        const move = (i, j) => { const l = list(); if (j < 0 || j >= l.length || i === j) return; const [x] = l.splice(i, 1); l.splice(j, 0, x); };
        const add = (s, name) => {
            const why = refusal(s); if (why) { A()?.toast?.(i18n('Cette carte ne peut pas être une couche : {why}.', {why}), 'error'); return false; }
            if (list().length >= MAX) { A()?.toast?.(i18n('12 couches au plus.'), 'error'); return false; }
            list().push({id: newId(), name: String(name || i18n(labelOf(s))).slice(0, 60), opacity: 100, visible: true, spec: s}); changed(); return true;
        };
        paint();
        host.addEventListener('click', async e => {
            if (kiosk()) return;
            const b = e.target.closest('button'); if (!b || !host.contains(b)) return;
            if (b.matches('[data-lay-add="gallery"]')) {
                const I = ext.diagramsInternals; if (!I?.chooseType) return;
                const t = await I.chooseType({title: i18n('Ajouter une couche : choisis une carte')}); if (!t) return;
                if (!okKind(t.kind)) { A()?.toast?.(i18n('Cette carte ne peut pas être une couche : {why}.', {why: refusal({kind: t.kind})}), 'error'); return; }
                const s = I.presetSpec(t); if (s.kind === 'anamorph') s.o = {...(s.o || {}), morph: 0}; if (s.kind === 'travelmap') s.o = {...(s.o || {}), pull: 0};
                add(s, i18n(labelOf(s))); return;
            }
            if (b.matches('[data-lay-add="saved"]')) {
                const box = host.querySelector('[data-lay-pick]'); if (!box) return;
                box.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Chargement de tes cartes…')) : `${window.LCNDA_UI.spinner(i18n('Chargement de tes cartes…'))}`;
                const ds = await mapDiagrams();
                box.innerHTML = ds.length ? `<div class="h-lay-pick"><label>${esc(i18n('Une de mes cartes (une copie devient la couche)'))}<select data-lay-saved>${ds.map(d => `<option value="${d.id}">${esc(DR.KINDS[d.kind]?.icon || '')} ${esc(d.name)}</option>`).join('')}</select></label><div><button type="button" class="button small" data-lay-take>${esc(i18n('Ajouter cette carte'))}</button><button type="button" class="button small secondary" data-lay-pickx>${esc(i18n('Annuler'))}</button></div></div>`
                    : `<p class="muted">${esc(i18n('Tu n’as pas encore de carte enregistrée qui puisse être une couche.'))}</p>`;
                box.querySelector('select')?.focus(); return;
            }
            if (b.matches('[data-lay-pickx]')) { host.querySelector('[data-lay-pick]').innerHTML = ''; return; }
            if (b.matches('[data-lay-take]')) {
                const I = ext.diagramsInternals, id = Number(host.querySelector('[data-lay-saved]')?.value), d = I?.byId?.(id); if (!d) return;
                add(I.specOf(d), d.name); return;
            }
            const i = idxOf(b); if (i < 0) return;
            if (b.matches('[data-lay-eye]')) { const L = raw(i); L.visible = L.visible === false; changed(`[data-lay-id="${CSS.escape(L.id)}"] [data-lay-eye]`); return; }
            if (b.matches('[data-lay-up]')) { const id = raw(i).id; move(i, i + 1); changed(`[data-lay-id="${CSS.escape(id)}"] [data-lay-up]:not([disabled]), [data-lay-id="${CSS.escape(id)}"] [data-lay-grip]`); return; }
            if (b.matches('[data-lay-down]')) { const id = raw(i).id; move(i, i - 1); changed(`[data-lay-id="${CSS.escape(id)}"] [data-lay-down]:not([disabled]), [data-lay-id="${CSS.escape(id)}"] [data-lay-grip]`); return; }
            if (b.matches('[data-lay-dup]')) { if (list().length >= MAX) return; const L = clone(raw(i)); L.id = newId(); L.name = i18n('{name} (copie)', {name: layersOf(spec())[i].name}).slice(0, 60); list().splice(i + 1, 0, L); changed(); return; }
            if (b.matches('[data-lay-del]')) {
                const l = list(), L = l[i], name = layersOf(spec())[i].name; l.splice(i, 1); changed();
                const undo = () => { const l2 = list(); l2.splice(Math.min(i, l2.length), 0, L); changed(); };
                if (A()?.undoToast) A().undoToast(i18n('Couche « {name} » supprimée', {name}), {undo}); else A()?.toast?.(i18n('Couche « {name} » supprimée', {name}));
                return;
            }
            if (b.matches('[data-lay-edit]')) {
                const I = ext.diagramsInternals, L = raw(i), nm = layersOf(spec())[i].name; if (!I?.openEditor) return;
                await I.openEditor(null, {spec: clone(L.spec), name: nm, local: (s, name) => {
                    const why = refusal(s); if (why) { A()?.toast?.(i18n('Cette carte ne peut pas être une couche : {why}.', {why}), 'error'); return; }
                    const l = list(), j = l.indexOf(L); if (j < 0) return;
                    L.spec = s; if (name && String(name).trim()) L.name = String(name).trim().slice(0, 60); changed();
                }});
            }
        });
        host.addEventListener('input', e => {
            const t = e.target, i = idxOf(t); if (i < 0 || kiosk()) return;
            if (t.matches('[data-lay-op]')) { const out = t.parentElement.querySelector('output'); if (out) out.textContent = `${t.value} %`; raw(i).opacity = clamp(Number(t.value), 0, 100); api.changed(); }
        });
        host.addEventListener('change', e => {
            const t = e.target, i = idxOf(t); if (i < 0 || kiosk()) return;
            if (t.matches('[data-lay-name]')) { raw(i).name = String(t.value || '').trim().slice(0, 60); api.changed(); }
            if (t.matches('[data-lay-blend]')) { raw(i).blend = BLEND_KEYS.has(t.value) ? t.value : ''; api.changed(); }
        });
        // ↑ ↓ sur la poignée : monter, descendre
        host.addEventListener('keydown', e => {
            const t = e.target; if (!t.matches?.('[data-lay-grip]') || kiosk() || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
            e.preventDefault(); const i = idxOf(t); if (i < 0) return; const id = raw(i).id;
            move(i, e.key === 'ArrowUp' ? i + 1 : i - 1); changed(`[data-lay-id="${CSS.escape(id)}"] [data-lay-grip]`);
            A()?.announce?.(i18n('Couche déplacée'));
        });
        // glisser-déposer (la liste est montrée du haut vers le bas : une couche lâchée au-dessus d'une autre passe par-dessus)
        let dragId = '';
        host.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-lay-id]'); if (!li || kiosk()) return; dragId = li.dataset.layId; li.classList.add('is-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch (_) { /* rien */ } });
        host.addEventListener('dragover', e => { const li = e.target.closest?.('[data-lay-id]'); if (!dragId || !li) return; e.preventDefault(); host.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); if (li.dataset.layId !== dragId) li.classList.add('is-over'); });
        host.addEventListener('dragend', () => { dragId = ''; host.querySelectorAll('.is-drag, .is-over').forEach(x => x.classList.remove('is-drag', 'is-over')); });
        host.addEventListener('drop', e => {
            const li = e.target.closest?.('[data-lay-id]'); if (!dragId || !li) return; e.preventDefault();
            const L = layersOf(spec()), from = L.findIndex(x => x.id === dragId), to = L.findIndex(x => x.id === li.dataset.layId); dragId = '';
            if (from < 0 || to < 0 || from === to) { paint(); return; }
            move(from, to); changed();
        });
    }

    /* ═════════ « Partir des données » : un assemblage tout prêt ═════════ */
    const fromApp = {
        html: () => `<div class="h-dg-app h-lay-app"><h4>🗂 ${esc(i18n('Un assemblage tout prêt'))}</h4><p class="muted">${esc(i18n('Des couches déjà choisies, qui vont bien ensemble. Tu peux ensuite en ajouter, en cacher, les ranger, ou modifier chacune.'))}</p>
            <label>${esc(i18n('Assemblage'))}<select data-lay-preset>${Object.entries(PRESET_DEF).map(([k, [l]]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="ui-toggle"><input type="checkbox" data-lay-tree checked><i></i>${esc(i18n('Avec les chiffres de mon arbre (tenus à jour) quand la carte sait les prendre'))}</label>
            <button type="button" class="button small" data-lay-go${kiosk() ? ' disabled' : ''}>${esc(i18n('Prendre cet assemblage'))}</button><p class="ui-hint" data-lay-msg aria-live="polite"></p></div>`,
        bind: (pane, io) => {
            pane.querySelector('[data-lay-go]')?.addEventListener('click', () => {
                if (kiosk()) return;
                const key = pane.querySelector('[data-lay-preset]')?.value || 'zones_ronds', tree = !!pane.querySelector('[data-lay-tree]')?.checked;
                const s = io.spec(); s.layers = presetLayers(key, tree); s.o = {...(s.o || {}), title: i18n(PRESET_DEF[key]?.[0] || '')};
                // « Seulement les personnes… » : les couches qui relisent l'arbre gardent les critères (live.dg, relus par chaque carte) ;
                // la phrase au-dessus du dessin dit alors « Seulement : … » (pane._critUsed, heritage-diagrams.js : critAfter)
                const dg = (() => { try { const p = JSON.parse(ext.criteriaPanelKey?.() || '{}') || {}; return Object.fromEntries(Object.entries(p).filter(([k, v]) => /^dg_[a-z]+$/.test(k) && typeof v === 'string' && v)); } catch (_) { return {}; } })();
                if (tree && dg.dg_rules) { const live = s.layers.filter(L => L.spec?.live?.key); live.forEach(L => { L.spec.live.dg = dg; }); if (live.length) pane._critUsed = true; }
                io.apply(s); A()?.toast?.(i18n('Assemblage pris : {n} couches.', {n: s.layers.length}));
            });
        },
    };
    const PRESETS = Object.fromEntries([[KIND, Object.keys(PRESET_DEF).map(k => [i18n(PRESET_DEF[k][0]), {'[data-lay-preset]': k}])]]);
    function presets() { const Gq = ext.diagramGraphique; if (Gq?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!Gq.PANELS[k]) Gq.PANELS[k] = v; }); }

    /* ═════════ L'enregistrement ═════════ */
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const OPTIONS = [
        C('frame', 'Cadrage commun', 'select', {choices: [['', 'Tout ce que montrent les couches'], ['first', 'Celui de la couche du bas'], ['custom', '✋ Mon cadrage (souris ou cadre tracé)']]}),
        C('view', 'Mon cadrage : ouest, sud, est, nord (degrés)', 'text', {when: s => s.o?.frame === 'custom'}),
        C('proj', 'Projection', 'select', {choices: [['', 'Automatique'], ...G.PROJS.map(p => [p[0], p[1]])], groups: G.projChoices}),
        ...(G.projHintHtml ? [C('projHint', '', 'html', {html: s => G.projHintHtml(s.o?.proj)})] : []), // ✓ · ✗ de la projection choisie
        C('projSouth', 'Orientation', 'select', {choices: [['', '⬆ Nord en haut'], ['1', '⬇ Sud en haut']]}), // ⬇ toutes les couches tournées de 180°
        C('context', 'Pays voisins en gris', 'check', {def: true}),
        C('sea', 'Mer en couleur', 'check', {def: true}), C('seaColor', 'Couleur de la mer', 'color', {def: G.SEA, when: s => s.o?.sea !== false}),
        C('zoneColor', 'Couleur des terres (fond commun)', 'color', {def: G.LAND}), C('borderColor', 'Couleur des limites (fond commun)', 'color', {def: '#cfcabe'}),
        C('height', 'Hauteur de la carte (px, vide = selon le cadrage)', 'number', {min: 120, max: 3000}),
    ];
    DR.KINDS[KIND] = DR.KINDS[KIND] || {
        icon: '🗂', label: 'Carte en couches (superposer plusieurs cartes)', group: 'Cartes', render: G.remember(couches), noLegend: true, noSheet: true,
        help: 'Plusieurs cartes l’une sur l’autre, sur le même fond : zones colorées, ronds, flux, points…',
        grids: [], options: OPTIONS, sample: SAMPLE, resolve, afterDraw: G.afterDraw, dataPane, fromApp, logExport: true,
        animParams: [{key: 'fade', label: 'Apparition des couches (l’une après l’autre)', min: 0, max: 1, step: .02, default: 1, get: s => { const v = s?.o?.fade; return v === '' || v == null || !Number.isFinite(Number(v)) ? 1 : clamp(Number(v), 0, 1); }, apply: (s, v) => ({...s, o: {...(s.o || {}), fade: clamp(Number(v), 0, 1)}})}],
        describe: spec => i18n('Carte en couches : {n} couches.', {n: layersOf(spec).length}),
    };

    /* ═════════ ⚙️ Personnaliser → ▦ Motifs au lieu des couleurs (cartes à zones colorées) ═════════ */
    // les cartes dont les zones prennent une couleur selon leur chiffre (heritage-diagram-cartes.js drawBase : une zone avec une bulle)
    const ZONE_KINDS = new Set(['choropleth', 'ratemap', 'bivarmap', 'hotspotmap', 'ternarymap', 'surnamemap', 'olsonmap', 'anamorph', 'dotdensity', 'flagmap']);
    const isZone = s => ZONE_KINDS.has(s?.kind) && DR.KINDS[s.kind]?.group === 'Cartes';
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'motifs', title: `▦ ${esc(i18n('Motifs au lieu des couleurs'))}`, when: isZone,
        hint: esc(i18n('Pour imprimer en noir et blanc : chaque classe de zones reçoit un motif (points, hachures, quadrillage), plus serré quand le chiffre est plus grand. La légende montre les mêmes motifs.')),
        html: s => `<div data-pat><label class="ui-toggle"><input type="checkbox" data-pat-on${s.o?.patterns ? ' checked' : ''}${kiosk() ? ' disabled' : ''}><i></i>${esc(i18n('Des motifs noir et blanc à la place des couleurs'))}</label>${s.kind === 'choropleth' ? `<p class="ui-hint">${esc(i18n('Avec des motifs, la carte colorée range ses zones en classes (comme « Par classes »).'))}</p>` : ''}</div>`,
        bind: (el, api, sig) => {
            el.addEventListener('change', e => {
                const t = e.target; if (!t.matches?.('[data-pat-on]') || kiosk()) return;
                const s = api.spec(); s.o = s.o || {}; const before = s.o.patterns;
                if (t.checked) s.o.patterns = true; else delete s.o.patterns; api.changed();
                A()?.undoToast?.(t.checked ? i18n('Motifs à la place des couleurs') : i18n('Couleurs remises'), {undo: () => { const o = api.spec().o = api.spec().o || {}; if (before) o.patterns = before; else delete o.patterns; api.changed(); }});
            }, sig);
        },
    });
    // la légende ajoutée par l'assemblage (éléments de légende des sortes) : les mêmes motifs que les zones
    const installFinish = () => { const R0 = ext.diagramRender; if (!R0 || R0.__layFinish) return; R0.__layFinish = true; const before = typeof R0.finish === 'function' ? R0.finish : null;
        R0.finish = (svg, spec) => { const out = before ? before(svg, spec) : svg; try { return spec?.o?.patterns && G.patternize && /data-pat-for=/.test(out) ? G.patternize(out, out) : out; } catch (_) { return out; } }; };
    installFinish(); presets();
    if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => { installFinish(); presets(); });
    ext.diagramCouches = {refusal, okKind, layersOf, presetLayers, PRESET_DEF, REFUSE, ZONE_KINDS, render: couches, frameOf, resolve, MAX};
})();
