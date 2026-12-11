/* LCNDA — 🔎 Enquête photo : les calculs des « 6 aides de plus » (assets/js/heritage-enquete-photo-plus10.js), sans page et sans Internet.
 * window.LCNDA_EP_CORE10 (aussi require() dans Node : tests/test-enquete-photo-plus10.js).
 *  📷 CAMERA_SIGNS, CAMERAS, cameraGuess (ce qu'on voit → famille d'appareils et fourchette de décennies) ·
 *  🪑 POSE_SIGNS, poseWindow (appui-tête, flou des gens, poses figées → plutôt avant 1900) ·
 *  📍 sightIntersect (deux alignements de repères → la place du photographe et son cercle d'incertitude), misalign ·
 *  🌳 TREES, TREE_REFS, girthFromRatio, treeYears (le tronc a grossi → années d'écart, fourchette prudente) ·
 *  🔤 foldName, wildDist, fuzzyRank (lettres lisibles avec ? → les noms connus de l'app qui collent) ·
 *  🏷 nameWindow, dateYear (les périodes où un nom de lieu a existé → « pas avant / pas après »).
 * Aucun nom, aucune donnée de la famille : seulement des nombres et des faits généraux, chacun avec sa page ↗.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_EP_CORE10 = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const W = p => `https://fr.wikipedia.org/wiki/${p}`, E = p => `https://en.wikipedia.org/wiki/${p}`;
    const num = v => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
    const r1 = x => Math.round(x * 10) / 10;

    /* ═════════ 📷 quel appareil ? ═════════ */
    // ce qu'on voit sur l'image ; from / to : une borne sûre liée à ce signe seul
    const CAMERA_SIGNS = [
        {k: 'vignette', n: 'Coins nettement plus sombres (vignettage)', url: W('Vignettage')},
        {k: 'coins', n: 'Centre net, coins flous ou déformés'},
        {k: 'fixe', n: 'Tout est un peu mou, rien n’est vraiment net (mise au point fixe)', url: W('Mise_au_point')},
        {k: 'bouge', n: 'Flou de bougé : toute l’image floue dans le même sens', url: W('Flou_de_bougé')},
        {k: 'gens', n: 'Les gens qui bougent sont flous, le décor est net (pose longue)', url: W('Temps_de_pose')},
        {k: 'pdc', n: 'Fond très flou derrière un sujet net (peu de profondeur de champ)', url: W('Profondeur_de_champ')},
        {k: 'net', n: 'Détails très fins partout (grand négatif)'},
        {k: 'verre', n: 'Négatif sur plaque de verre', from: 1851, to: 1960, url: W('Plaque_photographique')},
        {k: 'carre', n: 'Image carrée'},
        {k: 'contact69', n: 'Tirage 6 × 9 cm à la taille du négatif (tirage contact)'},
        {k: 'p2436', n: 'Image allongée 2 × 3 agrandie (film 24 × 36)', from: 1925, url: W('Film_135')},
        {k: 'carrepetit', n: 'Petit carré aux coins arrondis, marge blanche (film en cartouche)', from: 1963, url: E('126_film')},
        {k: 'instant', n: 'Cadre blanc plus large en bas (photo instantanée)', from: 1972, url: E('Instant_camera')},
        {k: 'dateimp', n: 'Date imprimée en chiffres orange dans un coin', from: 1975},
        {k: 'yeuxrouges', n: 'Yeux rouges (petit flash tout près de l’objectif)'},
        {k: 'numerique', n: 'Fichier numérique d’origine (pixels, métadonnées EXIF)', from: 1995, url: W('Appareil_photographique_numérique')}];
    // chaque famille : ses années d'usage courant et le poids de chaque signe
    const CAMERAS = [
        {k: 'chambre', n: 'Chambre photographique (studio ou sur pied)', from: 1839, to: 1960, url: W('Chambre_photographique'), w: {net: 3, verre: 3, gens: 2, pdc: 1}},
        {k: 'boite', n: 'Appareil boîte (« box »), simple et bon marché', from: 1888, to: 1960, url: E('Box_camera'), w: {fixe: 3, vignette: 2, coins: 2, contact69: 2, carre: 1, bouge: 1}},
        {k: 'folding', n: 'Appareil pliant à soufflet (folding)', from: 1895, to: 1960, url: E('Folding_camera'), w: {contact69: 2, verre: 1, vignette: 1, coins: 1, pdc: 1}},
        {k: 'tlr', n: 'Reflex à deux objectifs (format carré 6 × 6)', from: 1929, to: 1975, url: W('Reflex_bi-objectif'), w: {carre: 3, pdc: 1, net: 1}},
        {k: 'telemetre', n: 'Petit appareil 24 × 36 à télémètre', from: 1925, to: 1980, url: W('Film_135'), w: {p2436: 3, bouge: 1, pdc: 1}},
        {k: 'reflex', n: 'Reflex 24 × 36 à objectifs interchangeables', from: 1950, to: 2005, url: W('Reflex_mono-objectif'), w: {p2436: 2, pdc: 2, net: 1}},
        {k: 'cartouche', n: 'Appareil à cartouche (film 126 ou 110)', from: 1963, to: 1995, url: E('126_film'), w: {carrepetit: 3, fixe: 2, yeuxrouges: 1, vignette: 1}},
        {k: 'instantane', n: 'Appareil instantané (photo qui sort de l’appareil)', from: 1948, url: W('Photographie_instantanée'), w: {instant: 4, yeuxrouges: 1}},
        {k: 'compact', n: 'Compact 24 × 36 automatique', from: 1975, to: 2005, url: E('Point-and-shoot_camera'), w: {p2436: 2, dateimp: 3, yeuxrouges: 2, fixe: 1}},
        {k: 'jetable', n: 'Appareil jetable', from: 1986, url: E('Disposable_camera'), w: {fixe: 2, yeuxrouges: 1, vignette: 1, p2436: 1}},
        {k: 'numerique', n: 'Appareil numérique', from: 1995, url: W('Appareil_photographique_numérique'), w: {numerique: 4, yeuxrouges: 1}}];
    /** les signes cochés → {list: [{…famille, score, pct}] du plus probable au moins, from, to, decades, conflict} */
    function cameraGuess(keys) {
        const K = (keys || []).filter(k => CAMERA_SIGNS.some(s => s.k === k)); if (!K.length) return null;
        const list = CAMERAS.map(c => ({...c, score: K.reduce((s, k) => s + (c.w[k] || 0), 0)})).filter(c => c.score > 0).sort((a, b) => b.score - a.score || a.from - b.from);
        const hard = CAMERA_SIGNS.filter(s => K.includes(s.k));
        const hf = Math.max(-Infinity, ...hard.map(s => s.from ?? -Infinity)), ht = Math.min(Infinity, ...hard.map(s => s.to ?? Infinity));
        if (!list.length) return {list: [], from: Number.isFinite(hf) ? hf : null, to: Number.isFinite(ht) ? ht : null, decades: [], conflict: false};
        const top = list[0].score; list.forEach(c => { c.pct = Math.round(c.score / top * 100); });
        const keep = list.filter(c => c.score >= top * 0.6);
        let from = Math.min(...keep.map(c => c.from)), to = Math.max(...keep.map(c => c.to ?? 2030));
        if (Number.isFinite(hf)) from = Math.max(from, hf); if (Number.isFinite(ht)) to = Math.min(to, ht);
        const conflict = from > to, end = Math.min(to, 2020), decades = [];
        if (!conflict) for (let d = Math.floor(from / 10) * 10; d <= end; d += 10) decades.push(d);
        return {list, keep: keep.map(c => c.k), from, to: to >= 2030 ? null : to, decades, conflict};
    }

    /* ═════════ 🪑 la pose et l'appui-tête ═════════ */
    // s : la force du signe (3 fort, 2 moyen, 1 faible) ; tous « Supposé » par défaut
    const POSE_SIGNS = [
        {k: 'appui', n: 'Pied d’appui-tête visible (tige ou socle derrière la personne, parfois entre ses pieds)', from: 1840, to: 1900, s: 3, url: W('Appui-tête')},
        {k: 'flous', n: 'Mains, têtes ou enfants flous alors que le décor est net', to: 1900, s: 2, url: W('Temps_de_pose')},
        {k: 'rue', n: 'Rue sans passants, ou des traînées floues à leur place', to: 1880, s: 2, url: W('Daguerréotype')},
        {k: 'appuye', n: 'Gens appuyés à un meuble, une colonne, un dossier de chaise', to: 1900, s: 1, url: W('Portrait_photographique')},
        {k: 'fige', n: 'Poses raides, regards fixes, personne ne sourit', to: 1910, s: 1, url: W('Histoire_de_la_photographie')},
        {k: 'mouvement', n: 'Gens saisis en plein mouvement, nets (marche, saut, jeu)', from: 1880, s: 2, url: W('Plaque_photographique')},
        {k: 'sourire', n: 'Grands sourires, poses naturelles', from: 1920, s: 1, url: W('Portrait_photographique')}];
    /** les signes cochés → {from, to, conflict, strength (somme), level ('fort' | 'moyen' | 'faible')} */
    function poseWindow(keys) {
        const L = POSE_SIGNS.filter(p => (keys || []).includes(p.k)); if (!L.length) return null;
        const from = Math.max(...L.map(p => p.from ?? -Infinity)), to = Math.min(...L.map(p => p.to ?? Infinity)), s = L.reduce((a, p) => a + p.s, 0);
        return {from: Number.isFinite(from) ? from : null, to: Number.isFinite(to) ? to : null, conflict: Number.isFinite(from) && Number.isFinite(to) && from > to, strength: s, level: s >= 3 ? 'fort' : s === 2 ? 'moyen' : 'faible'};
    }

    /* ═════════ 📍 où était le photographe ? ═════════ */
    // deux repères vus l'un derrière l'autre sur la photo : le photographe était sur la droite qui les joint, du côté du plus proche
    const R = 6371000, rad = d => d * Math.PI / 180;
    const proj = (lat0, lon0) => ({to: p => ({x: rad(p.lon - lon0) * Math.cos(rad(lat0)) * R, y: rad(p.lat - lat0) * R}), back: q => ({lat: lat0 + q.y / R * 180 / Math.PI, lon: lon0 + q.x / (R * Math.cos(rad(lat0))) * 180 / Math.PI})});
    const okPt = p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
    /** l'écart sur la photo entre deux repères censés être alignés → un angle d'erreur (°) ; dx en fraction de la largeur, fov l'angle de vue */
    function misalign(dx, fov = 50) { const d = Math.abs(Number(dx) || 0) * (Number(fov) || 50); return r1(Math.max(0.5, d)); }
    /**
     * a1 (proche) et a2 (loin) : le 1er alignement ; b1, b2 : le 2e. → {lat, lon, r (m), angle (°), da, db (m jusqu'aux repères proches),
     * ahead (le point est bien devant les deux repères proches, côté photographe)} ; null si les droites sont presque parallèles (< 5°)
     */
    function sightIntersect(a1, a2, b1, b2, {errA = 1, errB = 1} = {}) {
        if (![a1, a2, b1, b2].every(okPt)) return null;
        const lat0 = (a1.lat + b1.lat) / 2, lon0 = (a1.lon + b1.lon) / 2, P = proj(lat0, lon0);
        const A1 = P.to(a1), A2 = P.to(a2), B1 = P.to(b1), B2 = P.to(b2);
        const da = {x: A1.x - A2.x, y: A1.y - A2.y}, db = {x: B1.x - B2.x, y: B1.y - B2.y}, la = Math.hypot(da.x, da.y), lb = Math.hypot(db.x, db.y);
        if (la < 1 || lb < 1) return null;
        const ua = {x: da.x / la, y: da.y / la}, ub = {x: db.x / lb, y: db.y / lb}, cross = ua.x * ub.y - ua.y * ub.x, sin = Math.abs(cross);
        if (sin < Math.sin(rad(5))) return null;
        const w = {x: B1.x - A1.x, y: B1.y - A1.y}, s = (w.x * ub.y - w.y * ub.x) / cross, u = (w.x * ua.y - w.y * ua.x) / cross;
        const X = {x: A1.x + s * ua.x, y: A1.y + s * ua.y}, ea = Math.abs(s) * Math.tan(rad(errA)), eb = Math.abs(u) * Math.tan(rad(errB));
        const g = P.back(X);
        return {lat: Math.round(g.lat * 1e6) / 1e6, lon: Math.round(g.lon * 1e6) / 1e6, r: Math.max(5, Math.round(Math.hypot(ea, eb) / sin)), angle: Math.round(Math.asin(sin) * 180 / Math.PI), da: Math.round(s), db: Math.round(u), ahead: s >= 0 && u >= 0};
    }

    /* ═════════ 🌳 l'arbre qui a grandi ═════════ */
    // lo, hi : ce que le tour du tronc (mesuré à 1,30 m) prend en un an, en cm, pour un arbre qui pousse à découvert (ordre de grandeur, fourchette large)
    const TREES = [
        {k: 'chene', n: 'Chêne', lo: 1.5, hi: 2.5, url: W('Quercus')}, {k: 'hetre', n: 'Hêtre', lo: 1.5, hi: 2.5, url: W('Fagus')},
        {k: 'tilleul', n: 'Tilleul', lo: 2, hi: 3, url: W('Tilia')}, {k: 'platane', n: 'Platane', lo: 2.5, hi: 4, url: W('Platanus')},
        {k: 'marronnier', n: 'Marronnier', lo: 2, hi: 3, url: W('Aesculus_hippocastanum')}, {k: 'peuplier', n: 'Peuplier', lo: 3, hi: 5, url: W('Populus')},
        {k: 'if', n: 'If', lo: 0.7, hi: 1.5, url: W('Taxus_baccata')}, {k: 'pin', n: 'Pin', lo: 2, hi: 3, url: W('Pinus')},
        {k: 'sequoia', n: 'Séquoia géant', lo: 4, hi: 7, url: W('Sequoiadendron_giganteum')}, {k: 'saule', n: 'Saule', lo: 3, hi: 4.5, url: W('Salix')},
        {k: 'noyer', n: 'Noyer', lo: 2, hi: 3, url: W('Juglans_regia')}, {k: 'frene', n: 'Frêne', lo: 2, hi: 3, url: W('Fraxinus')},
        {k: 'orme', n: 'Orme', lo: 2, hi: 3, url: W('Ulmus')}, {k: 'cedre', n: 'Cèdre', lo: 2, hi: 3.5, url: W('Cedrus')},
        {k: 'autre', n: 'Autre ou je ne sais pas', lo: 1.5, hi: 3, url: E('Tree_girth_measurement')}];
    // ce qu'on connaît sur la photo, à côté du tronc : sa largeur (cm)
    const TREE_REFS = [{k: 'epaules', n: 'Épaules d’un adulte', cm: 45}, {k: 'porte', n: 'Largeur d’une porte', cm: 90}, {k: 'roue', n: 'Roue de vélo', cm: 70}, {k: 'tete', n: 'Tête d’un adulte', cm: 16}];
    /** le tronc fait `ratio` fois la largeur de la référence → son tour (cm), le tronc vu comme un cylindre */
    function girthFromRatio(ratio, refCm) { const x = Number(ratio), c = Number(refCm); return x > 0 && c > 0 ? Math.round(Math.PI * x * c) : null; }
    /** tour d'aujourd'hui, tour sur la photo (cm), l'année de la mesure → {years: [min, max], from, to} ; marge de 15 % de chaque côté */
    function treeYears(species, nowCm, thenCm, year = new Date().getFullYear()) {
        const t = typeof species === 'string' ? TREES.find(x => x.k === species) : species, now = num(nowCm), then = num(thenCm) ?? 0, y = num(year);
        if (!t || now == null || now <= 0 || then < 0 || y == null) return null;
        if (then >= now) return {ok: false, why: 'pasgrandi'};
        const g = now - then, min = Math.max(1, Math.floor(g / (t.hi * 1.15))), max = Math.ceil(g / (t.lo * 0.85));
        return {ok: true, growth: g, years: [min, max], from: y - max, to: y - min};
    }

    /* ═════════ 🔤 lire un nom flou ═════════ */
    /** minuscules, sans accents, « St » → saint ; on garde lettres, chiffres, ? et * (sans espaces ni tirets) */
    function foldName(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
            .replace(/\bste\b\.?/g, 'sainte').replace(/\bst\b\.?/g, 'saint').replace(/[^a-z0-9?*]+/g, '');
    }
    // lettres qu'on confond sur une enseigne usée : la moitié d'une faute
    const LOOK = new Set(['il', 'li', 'ij', 'ji', 'uv', 'vu', 'nu', 'un', 'ce', 'ec', 'oc', 'co', 'hb', 'bh', 'ft', 'tf', 'rn', 'nr', 'oq', 'qo', 'mn', 'nm', 'o0', '0o', 'l1', '1l', 'i1', '1i', 'ao', 'oa', 'ea', 'ae']);
    /** distance entre un motif (? = une lettre, * = des lettres) et un nom : ajout, oubli ou faute = 1 ; lettres qui se ressemblent = ½ */
    function wildDist(pattern, name) {
        const p = foldName(pattern), s = foldName(name).replace(/[?*]/g, ''), n = s.length; let prev = new Array(n + 1).fill(0).map((_, j) => j);
        for (let i = 1; i <= p.length; i++) {
            const c = p[i - 1], cur = new Array(n + 1);
            cur[0] = c === '*' ? prev[0] : prev[0] + 1;
            for (let j = 1; j <= n; j++) {
                if (c === '*') { cur[j] = Math.min(prev[j], cur[j - 1]); continue; }
                const sub = c === '?' || c === s[j - 1] ? 0 : LOOK.has(c + s[j - 1]) ? 0.5 : 1;
                cur[j] = Math.min(prev[j - 1] + sub, prev[j] + 1, cur[j - 1] + 1);
            }
            prev = cur;
        }
        return prev[n];
    }
    const known = p => foldName(p).replace(/[?*]/g, '').length;
    /** pools : [{kind, name, extra, n}] → les noms qui collent, du plus proche au plus loin ; ordre des sortes à égalité : `order` */
    function fuzzyRank(pattern, pools, {limit = 30, order = ['lieu', 'commune', 'rue', 'nom']} = {}) {
        const k = known(pattern); if (k < 2) return [];
        const max = Math.max(1, Math.floor(k / 3)), seen = new Set(), out = [];
        (pools || []).forEach(c => { const key = `${c.kind}|${foldName(c.name)}`; if (!c.name || seen.has(key)) return; seen.add(key);
            const d = wildDist(pattern, c.name); if (d <= max) out.push({...c, dist: d, score: Math.max(0, Math.round((1 - d / k) * 100))}); });
        const rank = x => (order.indexOf(x) < 0 ? 9 : order.indexOf(x));
        return out.sort((a, b) => a.dist - b.dist || rank(a.kind) - rank(b.kind) || (b.n || 0) - (a.n || 0) || String(a.name).localeCompare(String(b.name), 'fr')).slice(0, limit);
    }

    /* ═════════ 🏷 le nom du lieu a changé ═════════ */
    /** « 1943-01-01 » ou 1943 → 1943 ; '' → null */
    function dateYear(d) { const m = String(d ?? '').match(/^(\d{4})/); return m ? Number(m[1]) : null; }
    /** les périodes [{from, to}] où le nom lu a existé → {from (pas avant), to (pas après)} ; une période ouverte laisse la borne ouverte */
    function nameWindow(periods) {
        const L = (periods || []).filter(p => p && (p.from !== undefined || p.to !== undefined)); if (!L.length) return null;
        const from = L.some(p => num(p.from) == null) ? null : Math.min(...L.map(p => num(p.from))), to = L.some(p => num(p.to) == null) ? null : Math.max(...L.map(p => num(p.to)));
        return {from, to};
    }

    return {CAMERA_SIGNS, CAMERAS, cameraGuess, POSE_SIGNS, poseWindow, misalign, sightIntersect, TREES, TREE_REFS, girthFromRatio, treeYears,
        foldName, wildDist, fuzzyRank, known, dateYear, nameWindow};
});
