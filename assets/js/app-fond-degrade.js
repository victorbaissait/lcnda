/* LCNDA — 🌈 Dégradé à plusieurs couleurs : UN SEUL moteur (maquette validée docs/design/fond-degrade.html).
 *
 * Ce qui existait déjà, repris ici au lieu d'être refait :
 *   - le dégradé à plusieurs couleurs du design des arbres (app-arbre-design-formes.js, couche {t:'grad', type, angle, op, stops:[[hex,pos]]},
 *     jusqu'à 8 couleurs, droit ou rond) : sa règle de nettoyage et son dessin CSS sont sortis ici (cleanStops, cleanLayer, layerCss) ;
 *     le design des arbres s'en sert maintenant (mêmes chaînes CSS qu'avant pour un dégradé d'avant) ;
 *   - le fond « Dégradé » d'une seule couleur (app-fond.js, 'degrade') : gardé tel quel.
 * Nouveau, compatible avec l'ancien enregistrement : le conique, l'opacité de chaque couleur ([hex, pos, op] ; op absent = 100 %),
 *   le centre, répéter en bandes, la douceur, le grain, le mélange avec le motif, où le poser, une version sombre.
 *
 * Un fond à moi (app-fond.js, 'genealogie-fonds-perso') peut porter g = {type, angle, cx, cy, stops, force, rep, blend, soft, grain, where, dark, dstops} :
 *   le dégradé posé DERRIÈRE la tuile. Tout est revérifié (cleanFondGrad ; même règle côté serveur : lib/fonds_perso.php) :
 *   couleurs #rrggbb seulement, nombres bornés, 8 couleurs au plus, aucune chaîne CSS libre.
 * « Force du dégradé » : 5 à 60 % (plafonnée : le texte reste lisible, les cartes gardent leur propre fond).
 *
 * API : window.LCNDA_GRAD = {TYPES, MAX, FORCE_MAX, PRESETS, cleanStops, cleanLayer, layerCss, cleanFondGrad, layers, mount}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const W = window;
    const T = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const HEX = /^#[0-9a-f]{6}$/i;
    const MAX = 8, FORCE_MIN = 5, FORCE_MAX = 60, FORCE_DEF = 35;
    const TYPES = ['linear', 'radial', 'conic'];
    const BLENDS = ['normal', 'multiply', 'overlay', 'soft-light'];
    const WHERE = ['fixe', 'defile', 'cartes'];
    const DARKS = ['auto', 'autre', 'meme'];
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    /** un nombre borné ; '' , null, un booléen ou un texte : la valeur par défaut */
    const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && v !== '' && v !== null && typeof v !== 'boolean' ? Math.min(hi, Math.max(lo, n)) : d; };
    const pick = (v, list, d) => (list.includes(v) ? v : d);
    const r1 = v => Math.round(v * 10) / 10;
    const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const toHex = c => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
    const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${+(+a).toFixed(3)})`;
    const mix = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
    /** en sombre, « Assombrir automatiquement » : la couleur fondue dans un gris nuit (le texte clair reste lisible) */
    const darken = c => mix(c, '#15171c', .62);

    /* ═════════ Le moteur (commun au fond des pages et au design des arbres) ═════════ */
    /** les couleurs : [[#hex, position 0-100, opacité 0-100 (gardée seulement si < 100)]], 8 au plus ; le reste est jeté */
    function cleanStops(list) {
        return (Array.isArray(list) ? list : []).slice(0, MAX).filter(s => Array.isArray(s) && typeof s[0] === 'string' && HEX.test(s[0]))
            .map(s => { const c = s[0].toLowerCase(), p = Math.round(num(s[1], 0, 100, 0)), o = Math.round(num(s[2], 0, 100, 100)); return o < 100 ? [c, p, o] : [c, p]; });
    }
    /** une couche « dégradé » du design des arbres (même forme qu'avant ; 'conic' en plus) ; null si moins de 2 couleurs */
    function cleanLayer(x) {
        const l = obj(x), stops = cleanStops(l.stops);
        return stops.length >= 2 ? {t: 'grad', type: pick(l.type, TYPES, 'linear'), angle: Math.round(num(l.angle, 0, 360, 180)), op: Math.round(num(l.op, 0, 100, 100)), stops} : null;
    }
    const smooth = t => t * t * (3 - 2 * t);
    /** la liste CSS des couleurs (triées) ; alpha : la force ; map : une couleur → une autre (sombre) ; soft : 0-100, des passages adoucis ; scale : bandes */
    function stopsCss(stops, {alpha = 1, map = null, soft = 0, scale = 1} = {}) {
        const s = stops.map(([c, p, o = 100]) => [map ? map(c) : c, p, o]).sort((a, b) => a[1] - b[1]);
        const one = (c, o, p) => `${rgba(c, alpha * o / 100)} ${r1(p * scale)}%`;
        const out = [];
        s.forEach((x, i) => {
            out.push(one(x[0], x[2], x[1]));
            const y = s[i + 1]; if (!soft || !y || y[1] - x[1] < 4) return;
            for (const t of [.25, .5, .75]) { const e = t + (smooth(t) - t) * soft / 100; out.push(one(mix(x[0], y[0], e), x[2] + (y[2] - x[2]) * e, x[1] + (y[1] - x[1]) * t)); }
        });
        return out.join(',');
    }
    /** le dégradé en CSS ; l = {type, angle, stops, op?} ; o = {alpha, map, soft, rep, cx, cy} */
    function layerCss(l, o = {}) {
        const stops = cleanStops(l?.stops); if (stops.length < 2) return '';
        const type = pick(l.type, TYPES, 'linear'), angle = Math.round(num(l.angle, 0, 360, 180)), rep = o.rep ? 'repeating-' : '';
        const alpha = (o.alpha ?? 1) * Math.round(num(l.op, 0, 100, 100)) / 100;
        const st = stopsCss(stops, {alpha, map: o.map, soft: o.soft || 0, scale: o.rep ? .25 : 1});
        const at = (dx, dy) => `${Math.round(num(o.cx, 0, 100, dx))}% ${Math.round(num(o.cy, 0, 100, dy))}%`;
        if (type === 'radial') return `${rep}radial-gradient(circle at ${at(50, 45)},${st})`;
        if (type === 'conic') return `${rep}conic-gradient(from ${angle}deg at ${at(50, 50)},${st})`;
        return `${rep}linear-gradient(${angle}deg,${st})`;
    }

    /* ═════════ Le dégradé d'un fond à moi ═════════ */
    /** g vérifié ; null si aucun (type absent ou « Aucun », moins de 2 couleurs) */
    function cleanFondGrad(x) {
        const g = obj(x), type = pick(g.type, TYPES, ''); if (!type) return null;
        const stops = cleanStops(g.stops); if (stops.length < 2) return null;
        const dstops = cleanStops(g.dstops), dark = pick(g.dark, DARKS, 'auto');
        return {type, angle: Math.round(num(g.angle, 0, 360, 135)), cx: Math.round(num(g.cx, 0, 100, 50)), cy: Math.round(num(g.cy, 0, 100, 50)), stops,
            force: Math.round(num(g.force, FORCE_MIN, FORCE_MAX, FORCE_DEF)), rep: g.rep === true, blend: pick(g.blend, BLENDS, 'normal'),
            soft: Math.round(num(g.soft, 0, 100, 40)), grain: Math.round(num(g.grain, 0, 30, 0)), where: pick(g.where, WHERE, 'fixe'),
            dark: dark === 'autre' && dstops.length < 2 ? 'auto' : dark, ...(dark === 'autre' && dstops.length >= 2 ? {dstops} : {})};
    }
    const noise = a => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .4 0 0 0 ${(+a).toFixed(2)} 0'/></filter><rect width='160' height='160' filter='url(#n)'/></svg>`)}")`;
    /** ce qu'on pose : {img (le dégradé), card (plus doux, dans chaque carte), grain ('' ou une image), blend, where, att} ; null si pas de dégradé */
    function layers(x, {dark = false} = {}) {
        const g = cleanFondGrad(x); if (!g) return null;
        let stops = g.stops, map = null, alpha = g.force / 100;
        if (dark && g.dark === 'autre' && g.dstops) stops = g.dstops;
        else if (dark && g.dark === 'auto') { map = darken; alpha *= .85; }
        const L = {type: g.type, angle: g.angle, stops}, o = {map, soft: g.soft, rep: g.rep, cx: g.cx, cy: g.cy};
        return {img: layerCss(L, {...o, alpha}), card: layerCss(L, {...o, alpha: alpha * .5}), grain: g.grain ? noise(g.grain / 100 * (dark ? .6 : 1)) : '',
            blend: g.blend, where: g.where, att: g.where === 'defile' ? 'local' : 'scroll', g};
    }

    /* ═════════ Les modèles tout prêts (doux et lisibles à la force de départ ; noms génériques) ═════════ */
    const P = (n, ...s) => [n, s.map(([c, p]) => [c, p])];
    const PRESETS = [
        ['doux', 'Doux', [P('Aube', ['#ffd6a5', 0], ['#fdffb6', 45], ['#a0c4ff', 100]), P('Lavande', ['#e0c3fc', 0], ['#8ec5fc', 100]), P(SENS('Pêche', 'peach'), ['#ffecd2', 0], ['#fcb69f', 100]), P('Dragée', ['#fbc2eb', 0], ['#a6c1ee', 100])]],
        ['saisons', 'Saisons', [P('Printemps', ['#e2f7c9', 0], ['#fbe3f0', 100]), P('Été', ['#fff1a8', 0], ['#ffd29d', 100]), P('Automne', ['#f6d5a8', 0], ['#e8a87c', 55], ['#d8b4a0', 100]), P('Hiver', ['#e0f2ff', 0], ['#f4f7fb', 50], ['#dfe7f2', 100])]],
        ['papiers', 'Papiers anciens', [P('Parchemin', ['#f5ecd7', 0], ['#e3cfa3', 100]), P('Sépia', ['#f3e7d3', 0], ['#d9c3a5', 100]), P('Vieux registre', ['#efe6d2', 0], ['#d8cbb0', 60], ['#c9b99a', 100]), P('Ivoire', ['#fffaf0', 0], ['#f1e6cc', 100])]],
        ['ciel', 'Ciel', [P('Océan', ['#a1c4fd', 0], ['#c2e9fb', 50], ['#e0f7ff', 100]), P('Crépuscule', ['#cfd9ff', 0], ['#e7c6ff', 50], ['#ffd6e0', 100]), P('Ciel d’été', ['#cfe9ff', 0], ['#ffffff', 100]), P('Nuit douce', ['#c3cfe2', 0], ['#a9b8d8', 100])]],
        ['nature', SENS('Nature', 'nature'), [P('Forêt', ['#d4fc79', 0], ['#96e6a1', 100]), P('Prairie', ['#e8f5c8', 0], ['#c8e6c9', 100]), P('Lagon', ['#c9f2ef', 0], ['#a8dfe6', 100]), P('Dune', ['#fdf2d8', 0], ['#ecd9b5', 100])]],
        ['vif', 'Vif', [P('Coucher de soleil', ['#fa709a', 0], ['#fee140', 100]), P('Agrume', ['#f6d365', 0], ['#fda085', 100]), P('Corail', ['#ff9a8b', 0], ['#ffc3a0', 100]),
            P('Arc-en-ciel', ['#ff9a9e', 0], ['#fad0c4', 20], ['#fbc2eb', 40], ['#a6c1ee', 60], ['#c2e9fb', 80], ['#d4fc79', 100])]]];

    /* ═════════ L'éditeur « 🌈 Dégradé derrière le motif » (dans ✏️ Nouveau fond, app-fond.js) ═════════
     * mount(host, g, {onChange(g|null), preview() → l'élément de l'aperçu (« Choisir sur l'aperçu… »)}) → {value(), destroy()} */
    const PRO = {none: '✓ juste le motif · ✗ pas de couleur de fond.', linear: '✓ simple, de haut en bas ou en biais · ✗ un seul sens.',
        radial: '✓ un halo doux autour du centre · ✗ les coins plus marqués.', conic: '✓ original, tourne autour d’un point · ✗ vite chargé : garder la force basse.'};
    const CENTERS = [['milieu', 'Milieu', 50, 50], ['haut', 'En haut', 50, 0], ['hg', 'En haut à gauche', 0, 0], ['bas', 'En bas', 50, 100]];
    const full = s => s.map(([c, p, o = 100]) => [c, p, o]);
    function mount(host, g0, opts = {}) {
        const A = () => W.LCNDA_APP || {};
        const g = cleanFondGrad(g0);
        const st = opts.state || {type: g?.type || 'none', angle: g?.angle ?? 135, cx: g?.cx ?? 50, cy: g?.cy ?? 50, stops: full(g?.stops || PRESETS[0][2][0][1]), force: g?.force ?? FORCE_DEF,
            rep: !!g?.rep, blend: g?.blend || 'normal', soft: g?.soft ?? 40, grain: g?.grain ?? 0, where: g?.where || 'fixe', dark: g?.dark || 'auto', dstops: g?.dstops ? full(g.dstops) : null,
            sel: 0, edit: 'clair', adv: !!opts.adv, msg: '', picking: false};
        const cur = () => (st.edit === 'sombre' && st.dark === 'autre' && st.dstops ? st.dstops : st.stops);
        const value = () => (st.type === 'none' ? null : cleanFondGrad({...st, stops: st.stops, dstops: st.dstops}));
        const emit = () => { try { opts.onChange?.(value()); } catch (e) { console.error(e); } };
        const barCss = () => `linear-gradient(90deg,${stopsCss(cur())})`;
        const ctOf = () => CENTERS.find(c => c[2] === st.cx && c[3] === st.cy)?.[0] || 'ici';
        const at = p => { // la couleur du dégradé à une position (pour ajouter une couleur au bon ton)
            const s = [...cur()].sort((a, b) => a[1] - b[1]); if (p <= s[0][1]) return s[0][0]; const L = s[s.length - 1]; if (p >= L[1]) return L[0];
            const i = s.findIndex(x => x[1] >= p), a = s[i - 1], b = s[i]; return mix(a[0], b[0], b[1] === a[1] ? 0 : (p - a[1]) / (b[1] - a[1])); };
        function html() {
            const s = cur(), x = s[st.sel] || s[0], none = st.type === 'none', sel = (attr, list, v, lab) => `<select ${attr} aria-label="${esc(T(lab))}">${list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
            return `<h3 class="lgd-h" id="lgd-h">🌈 ${esc(T('Dégradé derrière le motif'))}</h3>
                <div class="lgd-seg" role="group" aria-label="${esc(T('Sorte de dégradé'))}">${[['none', 'Aucun'], ['linear', 'Linéaire'], ['radial', 'Radial'], ['conic', 'Conique']].map(([k, l]) => `<button type="button" data-gd-type="${k}" aria-pressed="${st.type === k}" class="${st.type === k ? 'is-on' : ''}">${esc(T(l))}</button>`).join('')}</div>
                <p class="lgd-pro" data-gd-pro>${esc(T(PRO[st.type]))}</p>
                <div class="lgd-body"${none ? ' hidden' : ''}>
                    ${st.dark === 'autre' ? `<div class="lgd-seg is-2" role="group" aria-label="${esc(T('Couleurs pour'))}"><button type="button" data-gd-edit="clair" aria-pressed="${st.edit === 'clair'}" class="${st.edit === 'clair' ? 'is-on' : ''}">☀︎ ${esc(T('Clair'))}</button><button type="button" data-gd-edit="sombre" aria-pressed="${st.edit === 'sombre'}" class="${st.edit === 'sombre' ? 'is-on' : ''}">☾ ${esc(T('Sombre'))}</button></div>` : ''}
                    <div class="lgd-barwrap"><div class="lgd-bar" data-gd-bar title="${esc(T('Clique pour ajouter une couleur'))}"><i data-gd-bari style="background:${barCss()}"></i></div>
                        <div class="lgd-stops" data-gd-stops>${s.map((y, i) => `<span class="lgd-stop${i === st.sel ? ' is-sel' : ''}" data-gd-stop="${i}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${y[1]}" aria-label="${esc(T('Couleur {n} : {p} %', {n: i + 1, p: y[1]}))}" style="left:${y[1]}%"><b style="background:${y[0]}"></b></span>`).join('')}</div></div>
                    <p class="lgd-pro">${esc(T('Glisse les petits carrés pour déplacer une couleur (← → au clavier) · clique sur la barre pour en ajouter une (jusqu’à 8).'))}</p>
                    <div class="lgd-stopedit">
                        <div class="lgd-f"><span>${esc(T('Couleur'))}</span><span data-gd-colorhost></span></div>
                        <label class="lgd-f"><span>${esc(T('Position %'))}</span><input type="number" min="0" max="100" step="1" value="${x[1]}" data-gd-pos></label>
                        <label class="lgd-f"><span>${esc(T('Opacité %'))}</span><input type="number" min="0" max="100" step="1" value="${x[2]}" data-gd-op></label>
                        <button type="button" class="button small secondary" data-gd-add${s.length >= MAX ? ' disabled' : ''}>＋ ${esc(T('Ajouter une couleur'))}</button>
                        <button type="button" class="button small secondary lgd-del" data-gd-del title="${esc(T('Enlever cette couleur'))}" aria-label="${esc(T('Enlever cette couleur'))}"><span aria-hidden="true">🗑</span></button>
                    </div>
                    <p class="lgd-msg" role="status" data-gd-msg>${esc(st.msg)}</p>
                    <div class="lgd-row">
                        <label class="lgd-f"${st.type === 'radial' ? ' hidden' : ''}><span>${esc(T('Angle'))} <output data-gd-angleout>${st.angle}°</output></span><input type="range" min="0" max="360" step="5" value="${st.angle}" data-gd-angle></label>
                        <label class="lgd-f"${st.type === 'linear' ? ' hidden' : ''}><span>${esc(T('Centre'))}</span>${sel('data-gd-center', [...CENTERS.map(c => [c[0], c[1]]), ...(ctOf() === 'ici' ? [['ici', T('Ici ({x} %, {y} %)', {x: st.cx, y: st.cy})]] : []), ['pick', 'Choisir sur l’aperçu…']], st.picking ? 'pick' : ctOf(), 'Centre')}</label>
                    </div>
                    <div class="lgd-btns"><button type="button" class="button small secondary" data-gd-rev>⇄ ${esc(T('Inverser'))}</button><button type="button" class="button small secondary" data-gd-even>⇹ ${esc(T('Espacer régulièrement'))}</button></div>
                    <div class="lgd-k">${esc(T('Modèles tout prêts'))}</div>
                    <div class="lgd-presets">${PRESETS.map(([gk, gl, list]) => `<div class="lgd-pg"><span class="lgd-pgl">${esc(T(gl))}</span><div class="lgd-pl">${list.map(([n, ss], i) => `<button type="button" data-gd-preset="${gk}:${i}" aria-label="${esc(T('Modèle : {nm}', {nm: T(n)}))}" title="${esc(T(n))}"><i style="background:linear-gradient(90deg,${stopsCss(ss)})"></i><span>${esc(T(n))}</span></button>`).join('')}</div></div>`).join('')}</div>
                    <details class="lgd-adv" data-gd-adv${st.adv ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} <span aria-hidden="true">▸</span></summary>
                        <div class="lgd-row">
                            <label class="lgd-f"><span>${esc(T('Répéter'))}</span>${sel('data-gd-rep', [['0', 'Non'], ['1', 'Oui, en bandes']], st.rep ? '1' : '0', 'Répéter')}</label>
                            <label class="lgd-f"><span>${esc(T('Mélange avec le motif'))}</span>${sel('data-gd-blend', [['normal', 'Normal'], ['multiply', 'Produit'], ['overlay', 'Superposition'], ['soft-light', 'Lumière douce']], st.blend, 'Mélange avec le motif')}</label>
                        </div>
                        <div class="lgd-row">
                            <label class="lgd-f"><span>${esc(T('Douceur (lisser les passages)'))} <output data-gd-softout>${st.soft} %</output></span><input type="range" min="0" max="100" step="5" value="${st.soft}" data-gd-soft></label>
                            <label class="lgd-f"><span>${esc(T('Grain léger'))} <output data-gd-grainout>${st.grain} %</output></span><input type="range" min="0" max="30" step="1" value="${st.grain}" data-gd-grain></label>
                        </div>
                        <div class="lgd-row">
                            <label class="lgd-f"><span>${esc(T('Où le poser'))}</span>${sel('data-gd-where', [['fixe', 'Sur toute la page (fixe)'], ['defile', 'Défile avec la page'], ['cartes', 'Dans chaque carte']], st.where, 'Où le poser')}</label>
                            <label class="lgd-f"><span>${esc(T('En sombre'))}</span>${sel('data-gd-dark', [['auto', 'Assombrir automatiquement'], ['autre', 'Un autre dégradé pour le sombre…'], ['meme', 'Le même']], st.dark, 'En sombre')}</label>
                        </div>
                        <p class="lgd-pro">${esc(T('✓ « Assombrir automatiquement » garde le texte lisible · ✗ les couleurs vives deviennent plus ternes.'))}</p>
                        <p class="lgd-pro">${esc(T('✓ « Dans chaque carte » : un voile encore plus léger dans les blocs · ✗ le fond de la page reste le motif seul.'))}</p>
                    </details>
                    <label class="lgd-f lgd-force"><span>${esc(T('Force du dégradé'))} <output data-gd-forceout>${st.force} %</output></span><input type="range" min="${FORCE_MIN}" max="${FORCE_MAX}" step="1" value="${st.force}" data-gd-force></label>
                    <p class="lgd-pro">${esc(T('Plafonnée à {n} % : les cartes gardent leur fond, le texte reste toujours lisible.', {n: FORCE_MAX}))}</p>
                </div>`;
        }
        /** la pastille de couleur (règle de l'app : les couleurs passent par UI.colorField) */
        function colorField() {
            const box = host.querySelector('[data-gd-colorhost]'); if (!box) return;
            const s = cur(), x = s[st.sel] || s[0], U = W.LCNDA_UI;
            if (U?.colorField) { const f = U.colorField({value: x[0], allowNone: false}); f.input.setAttribute('data-gd-color', ''); f.setAttribute('aria-label', T('Couleur')); box.appendChild(f); }
            else box.innerHTML = `<input type="color" value="${esc(x[0])}" data-gd-color aria-label="${esc(T('Couleur'))}">`;
        }
        const focusKey = el => { if (!el || !host.contains(el)) return ''; const a = [...el.attributes].find(x => x.name.startsWith('data-gd-')); return a ? `[${a.name}${a.value ? `="${a.value}"` : ''}]` : ''; };
        function paint() {
            const k = focusKey(document.activeElement);
            host.innerHTML = html(); colorField();
            if (k) { try { host.querySelector(k)?.focus({preventScroll: true}); } catch (_) {} }
        }
        /** pendant un glissé ou une glissière : sans tout redessiner */
        function light() {
            const s = cur(), bar = host.querySelector('[data-gd-bari]'); if (bar) bar.style.background = barCss();
            host.querySelectorAll('[data-gd-stop]').forEach(el => { const i = +el.dataset.gdStop, y = s[i]; if (!y) return; el.style.left = y[1] + '%'; el.setAttribute('aria-valuenow', y[1]); el.setAttribute('aria-label', T('Couleur {n} : {p} %', {n: i + 1, p: y[1]})); });
            const x = s[st.sel], p = host.querySelector('[data-gd-pos]'); if (x && p && document.activeElement !== p) p.value = x[1];
            const out = (n, v) => { const o = host.querySelector(`[data-gd-${n}out]`); if (o) o.textContent = v; };
            out('angle', st.angle + '°'); out('force', st.force + ' %'); out('soft', st.soft + ' %'); out('grain', st.grain + ' %');
        }
        const say = m => { st.msg = m; const el = host.querySelector('[data-gd-msg]'); if (el) el.textContent = m; };
        const clampP = v => Math.round(Math.max(0, Math.min(100, v)));
        const posAt = clientX => { const r = host.querySelector('[data-gd-bar]').getBoundingClientRect(); return clampP((clientX - r.left) / Math.max(1, r.width) * 100); };
        function del(i) {
            const s = cur(); if (s.length <= 2) { say(T('Il faut au moins 2 couleurs.')); return; }
            const gone = s.splice(i, 1)[0]; st.sel = Math.max(0, Math.min(s.length - 1, i - 1)); st.msg = ''; paint(); emit();
            const undo = () => { const t = cur(); if (t.length < MAX) { t.splice(i, 0, gone); st.sel = i; paint(); emit(); } };
            if (A().undoToast) A().undoToast(T('Couleur enlevée du dégradé.'), {undo}); else A().toast?.(T('Couleur enlevée du dégradé.'));
        }
        let drag = null;
        const onDown = e => {
            const s = e.target.closest('[data-gd-stop]');
            if (s) { if (e.button > 0) return; e.preventDefault(); st.sel = +s.dataset.gdStop; drag = {id: e.pointerId, moved: false}; try { s.setPointerCapture(e.pointerId); } catch (_) {}
                host.querySelectorAll('[data-gd-stop]').forEach(el => el.classList.toggle('is-sel', +el.dataset.gdStop === st.sel)); s.focus({preventScroll: true}); }
        };
        const onMove = e => { if (!drag || e.pointerId !== drag.id) return; const y = cur()[st.sel]; if (!y) return; y[1] = posAt(e.clientX); drag.moved = true; light(); emit(); };
        const onUp = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; paint(); emit(); };
        const onClick = e => {
            const b = e.target.closest('button, [data-gd-bar]'); if (!b || !host.contains(b)) return; const d = b.dataset;
            if (d.gdType) { st.type = d.gdType; st.msg = ''; paint(); emit(); return; }
            if (d.gdEdit) { st.edit = d.gdEdit; st.sel = 0; paint(); return; }
            if ('gdBar' in d) { const s = cur(); if (s.length >= MAX) { say(T('{n} couleurs au plus.', {n: MAX})); return; }
                const p = posAt(e.clientX); s.push([at(p), p, 100]); st.sel = s.length - 1; st.msg = ''; paint(); emit(); return; }
            if ('gdDel' in d) { del(st.sel); return; }
            if ('gdAdd' in d) { const s = cur(); if (s.length >= MAX) { say(T('{n} couleurs au plus.', {n: MAX})); return; }
                const o = [...s].sort((a, b) => a[1] - b[1]); let p = 50, gap = -1; o.forEach((x, i) => { const y = o[i + 1]; if (y && y[1] - x[1] > gap) { gap = y[1] - x[1]; p = Math.round((x[1] + y[1]) / 2); } });
                s.push([at(p), p, 100]); st.sel = s.length - 1; st.msg = ''; paint(); emit(); return; }
            if ('gdRev' in d) { const s = cur(); s.forEach(x => { x[1] = 100 - x[1]; }); s.reverse(); st.sel = s.length - 1 - st.sel; paint(); emit(); return; }
            if ('gdEven' in d) { const s = cur(); s.sort((a, b) => a[1] - b[1]); s.forEach((x, i) => { x[1] = Math.round(i * 100 / (s.length - 1)); }); st.sel = 0; paint(); emit(); return; }
            if (d.gdPreset) { const [gk, i] = d.gdPreset.split(':'), p = PRESETS.find(x => x[0] === gk)?.[2]?.[+i]; if (!p) return;
                const s = full(p[1]); if (st.edit === 'sombre' && st.dark === 'autre') st.dstops = s.map(([c, q, o]) => [darken(c), q, o]); else st.stops = s;
                if (st.type === 'none') st.type = 'linear'; st.sel = 0; st.msg = T('Modèle « {nm} » appliqué.', {nm: T(p[0])}); paint(); emit(); }
        };
        const onKey = e => {
            const s = e.target.closest('[data-gd-stop]'); if (!s) return; const i = +s.dataset.gdStop, y = cur()[i]; if (!y) return;
            const step = e.shiftKey ? 10 : 1, k = e.key;
            const to = k === 'ArrowRight' || k === 'ArrowUp' ? y[1] + step : k === 'ArrowLeft' || k === 'ArrowDown' ? y[1] - step : k === 'Home' ? 0 : k === 'End' ? 100 : null;
            if (to !== null) { e.preventDefault(); y[1] = clampP(to); st.sel = i; paint(); emit(); return; }
            if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); st.sel = i; del(i); }
        };
        const onInput = e => {
            const x = e.target, d = x.dataset || {}, s = cur(), y = s[st.sel];
            if ('gdColor' in d) { if (y && HEX.test(x.value)) { y[0] = x.value.toLowerCase(); light(); const sw = host.querySelector(`[data-gd-stop="${st.sel}"] b`); if (sw) sw.style.background = y[0]; emit(); } return; }
            if ('gdPos' in d) { if (y && x.value !== '') { y[1] = clampP(Number(x.value) || 0); light(); emit(); } return; }
            if ('gdOp' in d) { if (y && x.value !== '') { y[2] = clampP(Number(x.value) || 0); light(); emit(); } return; }
            if ('gdAngle' in d) { st.angle = Math.round(num(x.value, 0, 360, 135)); light(); emit(); return; }
            if ('gdForce' in d) { st.force = Math.round(num(x.value, FORCE_MIN, FORCE_MAX, FORCE_DEF)); light(); emit(); return; }
            if ('gdSoft' in d) { st.soft = Math.round(num(x.value, 0, 100, 40)); light(); emit(); return; }
            if ('gdGrain' in d) { st.grain = Math.round(num(x.value, 0, 30, 0)); light(); emit(); }
        };
        const onChange = e => {
            const x = e.target, d = x.dataset || {};
            if ('gdPos' in d || 'gdOp' in d) { x.value = clampP(Number(x.value) || 0); paint(); return; }
            if ('gdRep' in d) { st.rep = x.value === '1'; emit(); return; }
            if ('gdBlend' in d) { st.blend = pick(x.value, BLENDS, 'normal'); emit(); return; }
            if ('gdWhere' in d) { st.where = pick(x.value, WHERE, 'fixe'); emit(); return; }
            if ('gdDark' in d) { st.dark = pick(x.value, DARKS, 'auto'); if (st.dark === 'autre' && !st.dstops) st.dstops = st.stops.map(([c, p, o]) => [darken(c), p, o]); if (st.dark !== 'autre') st.edit = 'clair'; st.sel = 0; paint(); emit(); return; }
            if ('gdCenter' in d) {
                const c = CENTERS.find(z => z[0] === x.value);
                if (c) { st.cx = c[2]; st.cy = c[3]; st.picking = false; paint(); emit(); return; }
                if (x.value === 'pick') { const pv = opts.preview?.(); if (!pv) return; st.picking = true; pv.classList.add('is-picking'); say(T('Clique sur l’aperçu pour poser le centre.'));
                    pv.addEventListener('click', ev => { const r = pv.getBoundingClientRect(); st.cx = clampP((ev.clientX - r.left) / Math.max(1, r.width) * 100); st.cy = clampP((ev.clientY - r.top) / Math.max(1, r.height) * 100);
                        st.picking = false; pv.classList.remove('is-picking'); st.msg = ''; paint(); emit(); }, {once: true}); }
            }
        };
        const onToggle = e => { if (e.target.matches?.('[data-gd-adv]')) st.adv = e.target.open; };
        host.classList.add('lgd'); host.setAttribute('aria-labelledby', 'lgd-h');
        host.addEventListener('pointerdown', onDown); host.addEventListener('pointermove', onMove); host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onUp);
        host.addEventListener('click', onClick); host.addEventListener('keydown', onKey); host.addEventListener('input', onInput); host.addEventListener('change', onChange); host.addEventListener('toggle', onToggle, true);
        paint();
        return {value, state: st, repaint: paint};
    }

    W.LCNDA_GRAD = {TYPES, MAX, FORCE_MIN, FORCE_MAX, FORCE_DEF, PRESETS, cleanStops, cleanLayer, layerCss, stopsCss, cleanFondGrad, layers, mount, darken};
})();
