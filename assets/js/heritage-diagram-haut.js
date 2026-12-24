/* LCNDA — 🛰 Diagrammes « vus d'en haut » : ce qu'ils ont tous en commun (maquette docs/design/diagrammes-vus-den-haut.html).
 *
 * Ce petit fichier est dans index.php ; la boîte à dessin (app-vue-haut-dessin.js) et les images de la Terre (app-vue-haut-terre.js)
 * arrivent avec les groupes haut-a … haut-f (app-a-la-demande.js), la première fois qu'on montre un de ces diagrammes.
 *
 * Une sorte « vue d'en haut » le dit dans sa déclaration :
 *   haut: {def: {h: 16, s: 'ete', …}, sols: ['prairie', 'neige', …], sans: ['cam', 'eau', …], ratio: 3 / 2, encre: '#ffffff'}
 *   bleed: true      le dessin remplit toute l'image, jusqu'au bord ; le titre, la légende et la source sont posés dessus
 * et reçoit, sans rien écrire de plus, « 🛰 Vue d'en haut » dans ⚙️ Personnaliser : lumière, matière, prise de vue, format, hasard.
 *
 * Ce qui est gardé dans le diagramme : spec.o.vh = {
 *   h  heure du jour (0 à 24) · az sens du soleil (0 = nord, 90 = est ; vide : suit l'heure) · al longueur des ombres (0 à 3) · af force des ombres (0 à 1)
 *   n  nuit (0 à 1 ; vide : suit l'heure) · m brume (0 à 1)
 *   g  grain (0 à 1) · s saison (printemps, ete, automne, hiver) · sol le sol · wc couleur du sol choisie à la main · eau couleur de l'eau · d détails (.25 à 2)
 *   z  zoom (.5 à 6) · i inclinaison (0 à 60) · r rotation (-180 à 180) · cx, cy centre (-1 à 1)
 *   w, H largeur et hauteur en centimètres (avec o.format = 'cm')
 *   seed la version · pins les versions gardées [{s, n}] · v voile sous les textes (0 à 1)}
 * Pour les fichiers -def : V.champs = {choix, plage, oui, coul, mot, nombre, titre, avances} (les réglages simples, puis « ⚙️ Réglages avancés ▸ ») ;
 * pour les dessins : V.vals(spec) → les réglages de la sorte, vérifiés, avec leur valeur de départ (un choix inconnu, une couleur fausse y reviennent).
 * 🎨 À PLAT (haut.plat: true) : un plan posé sur la page, dans l'allure de l'app (app-vue-haut-plan.js : V.plan) ; pas de bleed. Il a ses réglages à lui, dans le même spec.o.vh :
 *   pa papier (blanc, pale, plan, noir, mien + pac) · bo tour (simple, double, aucun) · pf forme du plateau · om force, os sens, oc couleur de l'ombre décalée · lt épaisseur, lc couleur des traits
 *   ms motif du sol, me motif de l'eau (les huit motifs) · vv plantes (vert, bleu, blanc, mien + vvc) · et z, r, cx, cy, seed, pins comme les autres
 *   🖼 Format (spec.o.format : A4 debout, A4 couché, écran, téléphone, mes centimètres w × H…) : l'image entière prend cette forme, le plateau remplit ce que le titre et la légende laissent
 * ext.vuHaut = {read(spec), light(spec), ratio(spec), forme(spec), size(spec, W), ink(spec), veil(spec, W, H, zone), seed(spec), has(spec), SAISONS, SOLS, EAUX}
 * Essai : tests/test-diagrammes-haut.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    if (ext.vuHaut) return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r2 = v => Math.round(v * 100) / 100;
    const HEX = /^#[0-9a-f]{6}$/i;
    const A = () => root.LCNDA_APP;
    const kinds = () => ext.diagramRender?.KINDS || {};
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList?.contains?.('is-kiosk');
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

    const SAISONS = {printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver, sous la neige'};
    /** les sols : [nom, couleur claire, couleur sombre] ; la sorte dit lesquels elle propose (haut.sols) */
    const SOLS = {
        prairie: ['Prairie', '#8fae5d', '#6f9148'], ble: ['Blé', '#e0bd62', '#c39a3f'], mais: ['Maïs', '#8aa345', '#61802f'], pelouse: ['Pelouse', '#7fb356', '#649a41'],
        terre: ['Terre', '#b08a5c', '#8c6a43'], sable: ['Sable', '#ead8ac', '#d3b981'], neige: ['Neige', '#f3f6fb', '#d3deee'], desert: ['Désert', '#dfb983', '#c3945a'],
        pierre: ['Pierre', '#cfc8ba', '#a9a190'], pave: ['Pavés', '#b9b4aa', '#8f897d'], foret: ['Forêt', '#4d6b35', '#34502a'], papier: ['Papier', '#f5efe0', '#e2d7bd'],
        eau: ['Eau', '#3d8fb8', '#155a86'], nuit: ['Nuit', '#141b2c', '#070b16'], bois: ['Bois', '#c99d68', '#9d7343'], gravier: ['Gravier', '#d9cfb8', '#b7aa8c'],
    };
    /** l'eau : [nom, au bord, au large] */
    const EAUX = {atlantique: ['Atlantique', '#3f9ab8', '#0f4c75'], lagon: ['Lagon', '#6fd3cf', '#1b8aa6'], riviere: ['Rivière', '#5fa3b5', '#2f6f86'], etang: ['Étang', '#5c8f7b', '#2b5a53'], nuit: ['Eau de nuit', '#1d3557', '#0a1628'], gris: ['Mer grise', '#8fa3ad', '#4d626e']};
    const FORMATS = [['', 'Comme le dessin'], ['169', 'Écran, 16:9'], ['a4p', 'Affiche, A4 debout'], ['a4', 'Affiche, A4 couché'], ['carre', 'Carré'], ['916', 'Téléphone'], ['banner', 'Bandeau'], ['cm', 'Mes dimensions']];
    const RATIOS = {'169': 16 / 9, a4: 297 / 210, a4p: 210 / 297, carre: 1, banner: 3, '916': 9 / 16};
    /* ce que règle un plan à plat : [clé, nom] ; le premier est celui du départ */
    const SENS = {bd: ['En bas à droite', 1, 1], bg: ['En bas à gauche', -1, 1], hd: ['En haut à droite', 1, -1], hg: ['En haut à gauche', -1, -1], b: ['Dessous', 0, 1], d: ['À droite', 1, 0]};
    const MOTIFS = [['uni', 'Uni'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['points', 'Points'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Vagues']];
    const PLAT = {
        pa: ['Le papier', [['blanc', 'Blanc, comme la page'], ['pale', 'Bleu pâle'], ['plan', 'Bleu, comme un plan d’architecte'], ['noir', 'Noir'], ['mien', 'Ma couleur']]],
        bo: ['Le tour du plateau', [['simple', 'Un trait épais'], ['double', 'Un trait épais et un trait fin'], ['aucun', 'Aucun']]],
        pf: ['La forme du plateau', [['', 'Celle qui va le mieux'], ['carre', 'Carrée'], ['large', 'Large'], ['tres', 'Très large'], ['debout', 'Debout']]],
        os: ['Sens de l’ombre', Object.entries(SENS).map(([k, v]) => [k, v[0]])], ms: ['Motif du sol', MOTIFS], me: ['Motif de l’eau', MOTIFS],
        vv: ['Les plantes', [['vert', 'Vertes'], ['bleu', 'Bleues'], ['blanc', 'Blanches, au trait'], ['mien', 'Ma couleur']]],
    };
    const COULEURS = ['pac', 'oc', 'lc', 'vvc'];
    const BASE = {pa: 'blanc', pac: '', bo: 'simple', pf: '', om: 1, os: 'bd', oc: '', lt: 1, lc: '', ms: 'uni', me: 'ondes', vv: 'vert', vvc: '', h: 15, az: null, al: 1, af: .34, n: null, m: 0, g: .35, s: 'ete', sol: '', wc: '', eau: 'atlantique', d: 1, z: 1, i: 0, r: 0, cx: 0, cy: 0, w: 60, H: 40, v: .55, seed: 1};
    const BORNES = {om: [0, 2], lt: [.5, 2], h: [0, 24], az: [0, 360], al: [0, 3], af: [0, 1], n: [0, 1], m: [0, 1], g: [0, 1], d: [.25, 2], z: [.5, 6], i: [0, 60], r: [-180, 180], cx: [-1, 1], cy: [-1, 1], w: [5, 200], H: [5, 200], v: [0, 1], seed: [1, 1e9]};

    /** ce que dit la sorte (ou son habillage choisi) */
    const def = spec => obj(ext.diagramTard?.lookDef?.(spec)?.haut || kinds()[spec?.kind]?.haut);
    const has = spec => Object.keys(def(spec)).length > 0;
    /** les réglages du diagramme, bornés, avec ceux de départ de sa sorte (un diagramme importé ne peut rien glisser d'autre) */
    function read(spec) {
        const D = def(spec), o = obj(spec?.o?.vh), out = {...BASE, ...obj(D.def)};
        Object.entries(BORNES).forEach(([k, [a, b]]) => { const v = o[k]; if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) return; out[k] = clamp(Number(v), a, b); });
        if (SAISONS[o.s]) out.s = o.s; if (SOLS[o.sol]) out.sol = o.sol; if (EAUX[o.eau]) out.eau = o.eau;
        out.wc = HEX.test(o.wc || '') ? o.wc : ''; out.ec = HEX.test(o.ec || '') ? o.ec : '';
        Object.entries(PLAT).forEach(([k, [, l]]) => { if (l.some(x => x[0] === o[k])) out[k] = o[k]; }); COULEURS.forEach(k => { if (HEX.test(o[k] || '')) out[k] = o[k]; });
        if (!SOLS[out.sol]) out.sol = (D.sols || [])[0] || 'prairie';
        out.seed = Math.round(out.seed) || 1;
        return out;
    }
    const seed = spec => read(spec).seed;

    /**
     * La lumière, calculée une fois pour tout le dessin :
     *  az, alt : d'où vient le soleil et sa hauteur (degrés) · dx, dy : où tombe l'ombre d'un objet haut de 1 · op : la force des ombres
     *  nuit 0…1 · brume 0…1 · chaud 0…1 (matin et soir) · soleil 0…1
     */
    function light(spec) {
        const v = read(spec), h = v.h, day = clamp((h - 5.5) / 15, 0, 1), up = h > 5.5 && h < 20.5, alt = up ? Math.sin(Math.PI * day) * 62 : 0;
        const nuit = v.n === null ? (h <= 4.5 || h >= 21.5 ? 1 : h < 6.5 ? clamp((6.5 - h) / 2, 0, 1) : h > 19.5 ? clamp((h - 19.5) / 2, 0, 1) : 0) : v.n;
        const az = v.az === null ? (up ? 85 + day * 190 : 200) : v.az, a = az * Math.PI / 180;
        const len = clamp(up ? 1 / Math.tan(Math.max(14, alt) * Math.PI / 180) : .9, .32, 2.6) * v.al;
        const bas = up ? clamp(1 - alt / 34, 0, 1) : 0;
        return {az, alt, dx: r2(-Math.sin(a) * len), dy: r2(Math.cos(a) * len), len: r2(len), op: r2(v.af * (1 - nuit * .55)), nuit: r2(nuit), brume: v.m, chaud: r2(bas * (1 - nuit)), soleil: r2(1 - nuit)};
    }

    /** largeur / hauteur de l'image : le format choisi, mes dimensions, sinon la forme de la sorte */
    function ratio(spec) { const D = def(spec); return forme(spec) || (typeof D.ratio === 'function' ? clamp(Number(D.ratio(spec)) || 1.5, .2, 5) : D.ratio || 1.5); }
    /** la forme choisie dans « 🖼 Format » (A4, écran, mes centimètres…), 0 si on n'a rien choisi */
    function forme(spec) { const f = String(spec?.o?.format || ''); if (f !== 'cm') return Object.hasOwn(RATIOS, f) ? RATIOS[f] : 0; const v = read(spec); return clamp(v.w / v.H, .2, 5); }
    /** la place du dessin : {W, H, t, b} ; t et b : ce que prennent le titre (en haut), la légende et la source (en bas) */
    function size(spec, W) { const z = obj(spec?.o?.__zone), H = Math.round(W / ratio(spec)); return {W, H, t: clamp(Number(z.t) || 0, 0, H * .4), b: clamp(Number(z.b) || 0, 0, H * .4)}; }
    /** la couleur des textes posés sur le dessin : claire la nuit et sur un sol sombre, foncée sur la neige ou le papier */
    const lum = c => { const h = String(c).slice(1); return (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000; };
    function ink(spec) {
        const D = def(spec), v = read(spec), L = light(spec); if (typeof D.encre === 'function') { const c = D.encre(spec); if (HEX.test(c || '')) return c; } else if (HEX.test(D.encre || '') && !(v.wc || obj(spec?.o?.vh).sol)) return L.nuit > .5 ? '#ffffff' : D.encre;
        const c = v.wc || (SOLS[v.sol] || SOLS.prairie)[1]; return L.nuit > .5 || lum(c) < 190 ? '#ffffff' : '#1d1d1f';
    }
    /** le voile sous le titre et sous la source : un dégradé, pour que les textes se lisent sur n'importe quel paysage */
    function veil(spec, W, H, z) {
        const v = read(spec).v, c = ink(spec) === '#ffffff' ? '#05080f' : '#ffffff', pc = ext.diagramTard?.pc, id = ext.diagramTard?.idOf?.(spec, 'v') || 'vhv'; if (!(v > 0) || !pc) return '';
        const op = r2(clamp(v, 0, 1) * (c === '#ffffff' ? .92 : .78)), grad = (n, up) => `<linearGradient id="${id}${n}" x1="0" y1="${up ? 0 : 1}" x2="0" y2="${up ? 1 : 0}"><stop offset="0" stop-color="${c}" stop-opacity="${op}"/><stop offset=".55" stop-color="${c}" stop-opacity="${r2(op * .72)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
        let out = '';
        if (z.t > 0) { const h = Math.round(Math.min(H * .5, z.t * 1.5)); out += pc('voile:haut', T('Voile sous le titre'), `<defs>${grad('h', true)}</defs><rect width="${Math.ceil(W)}" height="${h}" fill="url(#${id}h)"/>`); }
        if (z.b > 0) { const h = Math.round(Math.min(H * .5, z.b * 1.55)); out += pc('voile:bas', T('Voile sous la source'), `<defs>${grad('b', false)}</defs><rect y="${Math.round(H - h)}" width="${Math.ceil(W)}" height="${h}" fill="url(#${id}b)"/>`); }
        return out;
    }

    /* ═════════ ⚙️ Personnaliser → 🛰 Vue d'en haut ═════════ */
    const heure = h => { const m = Math.round((h % 1) * 60), t = `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`; return root.LCNDA_I18N?.fmtTime?.(new Date(2000, 0, 1, Math.floor(h) % 24, m)) || t; };
    const VENTS = ['du nord', 'du nord-est', 'de l’est', 'du sud-est', 'du sud', 'du sud-ouest', 'de l’ouest', 'du nord-ouest'];
    const vent = a => T(VENTS[Math.round(a / 45) % 8]);
    const pct = v => `${Math.round(v * 100)} %`;
    /** les curseurs : [clé, nom, min, max, pas, comment l'écrire] */
    const R = {
        h: ['Heure du jour', 0, 24, .5, heure], az: ['Le soleil vient', 0, 360, 15, vent], al: ['Longueur des ombres', 0, 3, .05, pct], af: ['Force des ombres', 0, 1, .01, pct], n: ['Nuit', 0, 1, .01, pct], m: ['Brume', 0, 1, .01, pct],
        g: ['Grain', 0, 1, .01, pct], d: ['Détails', .25, 2, .05, pct],
        z: ['Zoom', .5, 6, .05, pct], i: ['Inclinaison', 0, 60, 1, v => `${Math.round(v)}°`], r: ['Rotation', -180, 180, 1, v => `${Math.round(v)}°`], cx: ['Centre, de gauche à droite', -1, 1, .01, v => (v > 0 ? '+' : '') + Math.round(v * 100)], cy: ['Centre, de haut en bas', -1, 1, .01, v => (v > 0 ? '+' : '') + Math.round(v * 100)],
        v: ['Voile sous les textes', 0, 1, .01, pct], om: ['L’ombre décalée', 0, 2, .1, pct], lt: ['Épaisseur des traits', .5, 2, .1, pct],
    };
    const PARTS_PLAT = [
        ['allure', '🎨 Allure', ['pa', 'bo', 'pf', 'lt', 'lc', 'om', 'os', 'oc']], ['motifs', '🌾 Motifs et plantes', ['ms', 'me', 'vv']],
        ['cam', '📷 Cadrage', ['z', 'r', 'cx', 'cy']], ['format', '🖼 Format', ['format']], ['hasard', '🎲 Hasard', ['seed']],
    ];
    const PARTS = [
        ['lumiere', '☀️ Lumière', ['h', 'az', 'al', 'af', 'n', 'm']], ['matiere', '🌾 Matière', ['g', 's', 'sol', 'eau', 'd']],
        ['cam', '📷 Prise de vue', ['z', 'i', 'r', 'cx', 'cy']], ['format', '🖼 Format', ['format', 'v']], ['hasard', '🎲 Hasard', ['seed']],
    ];
    const ouverts = new Set(['lumiere', 'allure']);
    const auto = {az: 'Suit l’heure', n: 'Suit l’heure'};
    function html(s) {
        const v = read(s), L = light(s), D = def(s), sans = new Set(D.sans || []), ro = kiosk() ? ' disabled' : '', o = obj(s.o?.vh);
        const range = k => { const [name, a, b, st, f] = R[k], now = v[k] === null ? (k === 'az' ? L.az : L.nuit) : v[k], free = k in auto && v[k] === null;
            return `<label class="h-dgp-row"><span>${esc(T(name))}</span><span class="h-vh-r"><input type="range" min="${a}" max="${b}" step="${st}" value="${r2(now)}" data-vh="${k}"${ro}><output>${esc(free ? T(auto[k]) : f(now))}</output>${k in auto && !free && !ro ? `<button type="button" class="link-button" data-vh-auto="${k}" title="${esc(T(auto[k]))}">↺</button>` : ''}</span></label>`; };
        const select = (k, name, list, val) => `<label class="h-dgp-row"><span>${esc(T(name))}</span><select data-vh-s="${k}"${ro}>${list.map(([x, l]) => `<option value="${esc(x)}"${x === val ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
        const color = (k, name, val, own) => `<span class="h-dgp-row"><span>${esc(T(name))}</span><span class="h-vh-c"><input type="color" data-vh-c="${k}" value="${esc(val)}" aria-label="${esc(T(name))}"${ro}>${own && !ro ? `<button type="button" class="link-button" data-vh-cx="${k}" title="${esc(T('Reprendre la couleur de départ'))}" aria-label="${esc(T('Reprendre la couleur de départ'))}">↺</button>` : ''}</span></span>`;
        const one = k => {
            if (sans.has(k)) return '';
            if (R[k]) return range(k);
            if (k === 'os' && !v.om) return '';
            if (k === 'pf' && forme(s)) return ''; // 🖼 Format décide : le plateau remplit l'image choisie
            if (PLAT[k]) return select(k, PLAT[k][0], PLAT[k][1], v[k]) + (v[k] === 'mien' ? (k === 'pa' ? color('pac', 'La couleur du papier', v.pac || '#dce8ff', v.pac) : color('vvc', 'La couleur des plantes', v.vvc || '#198754', v.vvc)) : '');
            if (k === 'lc') return color('lc', 'Couleur des traits', v.lc || '#080808', v.lc);
            if (k === 'oc') return v.om ? color('oc', 'Couleur de l’ombre', v.oc || '#1d4ed8', v.oc) : '';
            if (k === 's') return select('s', 'Saison', Object.entries(SAISONS), v.s);
            if (k === 'sol') { const list = (D.sols || []).filter(x => SOLS[x]); return list.length ? `${list.length > 1 ? select('sol', 'Le sol', list.map(x => [x, SOLS[x][0]]), v.sol) : ''}${color('wc', 'Couleur du sol', v.wc || SOLS[v.sol][1], v.wc)}` : ''; }
            if (k === 'eau') return `${select('eau', 'Eau', Object.entries(EAUX).map(([x, e]) => [x, e[0]]), v.eau)}${color('ec', 'Couleur de l’eau', v.ec || EAUX[v.eau][1], v.ec)}`;
            if (k === 'format') return `${select('format', 'Forme de l’image', FORMATS, String(s.o?.format || ''))}${s.o?.format === 'cm' ? `<span class="h-dgp-row"><span>${esc(T('Largeur × hauteur, en centimètres'))}</span><span class="h-vh-cm"><input type="number" min="5" max="200" step=".5" value="${v.w}" data-vh-n="w" aria-label="${esc(T('Largeur en centimètres'))}"${ro}> × <input type="number" min="5" max="200" step=".5" value="${v.H}" data-vh-n="H" aria-label="${esc(T('Hauteur en centimètres'))}"${ro}></span></span>` : ''}<p class="ui-hint">${esc(T('Pour un imprimeur : le fond en plus tout autour et les traits de coupe sont dans « 🖨 Prêt pour l’imprimeur ».'))}</p>`;
            if (k === 'seed') { const pins = pinsOf(s), kept = pins.some(p => p.s === v.seed);
                return `<p class="ui-hint">${esc(T('Les mêmes données, dessinées autrement : la place des arbres, la forme des côtes, le détail des chemins. Les chiffres ne changent jamais.'))}</p><div class="h-vh-act"><button type="button" class="button small" data-vh-dice${ro}>🎲 ${esc(T('Une autre version'))}</button><button type="button" class="button small secondary" data-vh-pin${ro}${kept ? ' disabled' : ''}>📌 ${esc(T(kept ? 'Version gardée' : 'Garder celle-ci'))}</button></div>${pins.length ? `<div class="h-vh-pins">${pins.map((p, i) => `<span class="h-vh-pin${p.s === v.seed ? ' on' : ''}"><button type="button" class="link-button" data-vh-go="${p.s}"${ro}>${esc(p.n || T('Version {n}', {n: i + 1}))}</button>${ro ? '' : `<button type="button" class="link-button" data-vh-unpin="${p.s}" aria-label="${esc(T('Ne plus garder cette version'))}">✕</button>`}</span>`).join('')}</div>` : ''}`; }
            return '';
        };
        const parts = (D.plat ? PARTS_PLAT : PARTS).map(([k, name, list]) => { if (sans.has(k)) return ''; const body = list.map(one).join(''); return body ? `<details class="h-vh-part" data-vh-part="${k}"${ouverts.has(k) ? ' open' : ''}><summary>${esc(T(name))}</summary>${body}</details>` : ''; }).join('');
        const touched = Object.keys(o).some(k => k !== 'pins');
        return `<div class="h-vh" data-vh-box>${parts}${touched && !ro ? `<p><button type="button" class="link-button" data-vh-reset>${esc(T('↺ Remettre comme au départ'))}</button></p>` : ''}</div>`;
    }
    const pinsOf = s => (Array.isArray(s.o?.vh?.pins) ? s.o.vh.pins : []).filter(p => p && Number.isFinite(Number(p.s))).slice(0, 12).map(p => ({s: Math.round(Number(p.s)), n: String(p.n || '').slice(0, 40)}));
    function bind(el, api, sig) {
        const put = (fn, msg) => {
            if (kiosk()) return; const s = api.spec(); s.o = s.o || {}; const before = JSON.stringify([s.o.vh ?? null, s.o.format ?? null]);
            s.o.vh = {...obj(s.o.vh)}; fn(s.o.vh, s.o); if (!Object.keys(s.o.vh).length) delete s.o.vh; api.changed();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const n = api.spec(), [a, f] = JSON.parse(before); n.o = n.o || {}; if (a) n.o.vh = a; else delete n.o.vh; if (f) n.o.format = f; else delete n.o.format; api.changed(); }});
        };
        el.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('[data-vh-part]')) return; if (d.open) ouverts.add(d.dataset.vhPart); else ouverts.delete(d.dataset.vhPart); }, {...sig, capture: true});
        el.addEventListener('input', e => { const t = e.target, k = t.dataset?.vh; if (!k) return; const out = t.parentElement?.querySelector('output'); if (out) out.textContent = R[k][4](Number(t.value)); }, sig);
        el.addEventListener('change', e => {
            const t = e.target, D = t.dataset || {};
            if (D.vh) return put(o => { o[D.vh] = Number(t.value); });
            if (D.vhC) return HEX.test(t.value || '') ? put(o => { o[D.vhC] = t.value.toLowerCase(); }) : undefined;
            if (D.vhN) return put(o => { o[D.vhN] = clamp(Number(t.value) || 5, 5, 200); });
            if (D.vhS === 'format') return put((o, all) => { if (t.value) all.format = t.value; else delete all.format; });
            if (D.vhS) return put(o => { o[D.vhS] = t.value; if (D.vhS === 'sol') delete o.wc; if (D.vhS === 'eau') delete o.ec; });
        }, sig);
        el.addEventListener('click', e => {
            const b = e.target.closest?.('button'), D = b?.dataset; if (!b || !el.contains(b) || !b.closest('[data-vh-box]')) return;
            if (D.vhAuto) return put(o => { delete o[D.vhAuto]; });
            if (D.vhCx) return put(o => { delete o[D.vhCx]; });
            if (D.vhDice !== undefined) return put(o => { o.seed = 1 + ((Math.max(1, Number(o.seed) || seed(api.spec())) * 48271 + 11) % 999983); }, T('Une autre version du dessin'));
            if (D.vhPin !== undefined) return put(o => { const p = pinsOf(api.spec()), s = seed(api.spec()); o.seed = s; if (!p.some(x => x.s === s)) p.push({s, n: ''}); o.pins = p; }, T('Version gardée'));
            if (D.vhGo) return put(o => { o.seed = Number(D.vhGo); });
            if (D.vhUnpin) return put(o => { o.pins = pinsOf(api.spec()).filter(p => p.s !== Number(D.vhUnpin)); if (!o.pins.length) delete o.pins; }, T('Version retirée de ta liste'));
            if (D.vhReset !== undefined) return put((o, all) => { const p = o.pins; Object.keys(o).forEach(k => delete o[k]); if (p) o.pins = p; delete all.format; }, T('Vue d’en haut remise comme au départ'));
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'vue-haut', title: `🛰 ${T('Vue d’en haut')}`, when: s => has(s) && !def(s).plat,
        hint: T('La lumière, la matière, la prise de vue et le format, comme pour une photo prise d’avion. « 🎲 Une autre version » redessine autrement les mêmes données.'),
        html, bind,
    }, {
        id: 'vue-plan', title: `🛰 ${T('Le plan vu d’en haut')}`, when: s => !!def(s).plat,
        hint: T('Le papier, les traits, l’ombre, les motifs et le cadrage du plan. « 🎲 Une autre version » redessine autrement les mêmes données.'),
        html, bind,
    });
    /** un plan à plat ? (son fond, ses traits et ses gris suivent le thème clair ou sombre : heritage-diagram-theme-survol.js) */
    const plat = spec => !!def(spec).plat;

    /* ═════════ Les réglages propres à une sorte ═════════ */
    const C = (k, label, type, extra = {}) => ({k, label, type, ...extra});
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const champs = {
        choix: (k, label, choices, extra) => C(k, label, 'select', {choices, ...extra}), // le premier choix est celui du départ
        plage: (k, label, min, max, step, d, extra) => C(k, label, 'range', {min, max, step, def: d, ...extra}),
        oui: (k, label, d = false, extra) => C(k, label, 'check', {def: d, ...extra}),
        coul: (k, label, d, extra) => C(k, label, 'color', {def: d, ...extra}),
        mot: (k, label, extra) => C(k, label, 'text', extra), nombre: (k, label, extra) => C(k, label, 'number', extra),
        titre: (k, texte, extra) => C('t_' + k, '', 'html', {src: false, html: () => `<h4>${esc(T(texte))}</h4>`, ...extra}),
        /** les réglages avancés, cachés tant que la case n'est pas cochée */
        avances: list => [ADV, ...list.map(o => ({...o, when: s => !!s?.o?.adv && (!o.when || o.when(s))}))],
    };
    function vals(spec) {
        const o = obj(spec?.o), out = {...o}, lk = ext.diagramTard?.lookDef?.(spec);
        for (const f of [...(kinds()[spec?.kind]?.options || []), ...(lk?.options || [])]) {
            const v = o[f.k];
            if (f.type === 'select') { const l = (f.choices || []).map(x => String(x[0])); out[f.k] = l.includes(String(v ?? '')) && v !== undefined ? String(v ?? '') : String(f.def ?? l[0] ?? ''); }
            else if (f.type === 'range') { const n = Number(v); out[f.k] = v === undefined || v === null || v === '' || !Number.isFinite(n) ? f.def : clamp(n, f.min, f.max); }
            else if (f.type === 'check') out[f.k] = v === undefined || v === null ? !!f.def : !!v;
            else if (f.type === 'color') out[f.k] = HEX.test(v || '') ? v : f.def || '';
            else if (f.type === 'number') { const n = Number(String(v ?? '').replace(',', '.')); out[f.k] = String(v ?? '').trim() === '' || !Number.isFinite(n) ? f.def ?? null : n; }
            else if (f.type === 'text') out[f.k] = String(v ?? f.def ?? '').slice(0, 400);
        }
        return out;
    }
    ext.vuHaut = {plat, SENS, PLAT, champs, vals, read, light, ratio, forme, size, ink, veil, seed, has, lum, SAISONS, SOLS, EAUX, FORMATS, RATIOS, BASE, pinsOf, _html: html};
})();
