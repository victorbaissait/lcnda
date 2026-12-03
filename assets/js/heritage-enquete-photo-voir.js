/* LCNDA — 🔎 Enquête photo : « 👁 Ce que je vois », pour s'y retrouver dans des centaines (ou des milliers) d'images d'une galerie.
 *
 * Trois aides, qui se combinent, avec le compte « il reste N images sur M » :
 *  1. 🎨 Couleurs : des pastilles (jaune, orange, rouge, violet, bleu, vert, marron, doré, noir, gris, blanc) ; celles choisies doivent
 *     toutes se voir sur l'image (assez de place). Les couleurs de chaque image se calculent ici, une fois, sur sa petite vignette
 *     (canevas, teinte / saturation / clarté), par petits paquets (la page reste libre), puis sont gardées (IndexedDB, clé = pack + date
 *     du pack + fichier). Les objets photographiés sur un fond uni (médailles, uniformes, véhicules…) : le fond ne compte pas.
 *     Rendu « Noir et blanc » ou « Comme sur une photo ancienne » choisi dans la galerie : les pastilles deviennent « tons clairs /
 *     moyens / foncés », calculés avec le même mélange que le rendu (galeries.MODES : sur une plaque orthochromatique, un rouge sort
 *     presque noir et un bleu presque blanc).
 *  2. 🔍 Détails : bandes, étoiles, croix, couronne, ancre, feuilles, roues, capote, aigle, épées, lion, fleur de lys, chevrons, boutons,
 *     plumet, ruban — selon la galerie. Cherchés dans le nom, la description et la sorte de chaque image, en plusieurs langues (fr, en,
 *     de, es, it, nl, pl, pt), sans accents. Seulement quand le texte en parle (dit à l'écran). « Combien ? » pour les bandes, étoiles
 *     et chevrons : quand le texte donne le nombre (« two stars », « 3 Streifen », « deux étoiles »).
 *  3. ✂️ Entoure sur ta photo : un rectangle tracé sur la photo de l'enquête (comme ⚖ Comparer : visages identifiés floutés) ; les images
 *     sont rangées par ressemblance (couleurs ou clarté selon le rendu, dessin en gris 8 × 8, sens des traits, forme), avec un
 *     pourcentage — approximatif, dit à l'écran. Le moteur des empreintes (app-image-prints.js) cherche la même photo (doublons,
 *     recadrages) : il ne convient pas pour « ressemble à ce galon » sur de petites vignettes ; d'où ce calcul plus simple.
 * Rien ne part sur Internet. Mode consultation : tout marche (on ne fait que regarder ; rien n'est écrit dans l'enquête).
 *
 * Branché par deux petits points d'entrée :
 *  - la galerie (heritage-enquete-photo-galeries.js) : attach(dg, ctx) → dg._epgVoir(liste) filtre et range, dg._epgBadge(ligne) le %;
 *  - les grilles « 🖼 Mes images téléchargées » des guides (heritage-enquete-photo-donnees.js) : grid(grille, liste, o) → {list, sorted},
 *    afterGrid(grille, montrées).
 * window.LCNDA_EXT.enquetePhotoVoir = {attach, grid, afterGrid, COLORS, DETAILS, detailsOf, detailMask, countsIn, colorOf, features, similarity, _mem}
 * Essai : tests/test-enquete-photo-voir.js.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const G = () => ext.enquetePhotoGalleries || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const toast = (m, k) => A().toast?.(m, k);
    const fold = s => String(s ?? '').toLowerCase().replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe')
        .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`]/g, "'");
    const yieldNow = () => (G()?.yieldNow ? G().yieldNow() : new Promise(r => setTimeout(r, 0)));
    const curApi = () => { try { return ext.enquetePhoto?.current?.api?.() || null; } catch (_) { return null; } };
    const seg = (items, label, attrs = '') => (UI().segmented ? UI().segmented({items, label, attrs}) : `<span class="segmented" role="group" aria-label="${esc(label)}" ${attrs}>${items.map(i => `<button type="button"${i.on ? ' class="is-active"' : ''} ${i.attrs} aria-pressed="${i.on}">${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.closest('.segmented')?.querySelectorAll('button').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }));

    /* ═════ 🎨 les couleurs : une par pixel (teinte, saturation, clarté) ═════ */
    const COLORS = [['jaune', 'Jaune', '#f2c500'], ['orange', 'Orange', '#f08a00'], ['rouge', 'Rouge', '#d0021b'], ['violet', 'Violet', '#7b3fbf'], ['bleu', 'Bleu', '#1f5fd1'],
        ['vert', 'Vert', '#2e9b3a'], ['marron', 'Marron', '#7a4a1e'], ['dore', 'Doré', '#c9a233'], ['noir', 'Noir', '#111111'], ['gris', 'Gris', '#8a8a8a'], ['blanc', 'Blanc', '#ffffff']]
        .map(([k, l, hex], i) => ({k, l, hex, i}));
    const CI = Object.fromEntries(COLORS.map(c => [c.k, c.i]));
    /** le nom de la couleur d'un pixel (index dans COLORS) */
    function colorOf(r, g, b) {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, s = mx ? (mx - mn) / mx : 0;
        if (v < 0.2) return CI.noir;
        if (s < 0.16 || (s < 0.25 && v < 0.35)) return v > 0.86 ? CI.blanc : v < 0.3 ? CI.noir : CI.gris;
        let h = 0; const d = mx - mn || 1;
        if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
        h = (h * 60 + 360) % 360;
        if (h < 14 || h >= 330) return CI.rouge;
        if (h < 38) return v < 0.62 ? CI.marron : CI.orange;
        if (h < 56) return v < 0.5 ? CI.marron : (s < 0.62 || v < 0.86) ? CI.dore : CI.jaune;
        if (h < 70) return v < 0.5 ? CI.vert : CI.jaune;
        if (h < 165) return CI.vert;
        if (h < 258) return CI.bleu;
        return CI.violet;
    }
    const TONES = [['clair', 'Tons clairs'], ['moyen', 'Tons moyens'], ['fonce', 'Tons foncés']].map(([k, l], i) => ({k, l, i}));
    const toneOf = y => (y >= 165 ? 0 : y >= 90 ? 1 : 2);

    /* ═════ l'empreinte d'une image : Uint8Array(155) ═════
     * [0..10] part de chaque couleur (%) · [11..13] tons clair / moyen / foncé en noir et blanc (%) · [14..16] les mêmes sur une plaque
     * orthochromatique · [17..80] dessin 8 × 8 en gris (noir et blanc) · [81..144] le même (ortho) · [145..152] sens des traits (8 cases, %)
     * · [153] densité des traits · [154] forme (largeur / hauteur, en log). Une image illisible : Uint8Array(0). */
    const O = {C: 0, TB: 11, TO: 14, GB: 17, GO: 81, E: 145, ED: 153, AR: 154, N: 155};
    const W_BW = [0.299, 0.587, 0.114], W_OR = [0.02, 0.48, 0.9];
    const weights = () => ({bw: G()?.MODES?.bw || W_BW, ortho: G()?.MODES?.ortho || W_OR});
    const NOBG = new Set(['flags', 'arms', 'stamps', 'signs']); // l'image est la chose elle-même : pas de « fond » à retirer
    let cv1 = null, cv2 = null;
    const ctx2d = (c, w, h) => { c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.clearRect(0, 0, w, h); return g; };
    /** l'empreinte d'une image ou d'un canevas (src), de taille sw × sh ; bg : retirer un fond uni */
    function features(src, sw, sh, {bg = true} = {}) {
        sw = sw || 64; sh = sh || 48;
        const out = new Uint8Array(O.N), {bw, ortho} = weights();
        cv1 = cv1 || document.createElement('canvas'); cv2 = cv2 || document.createElement('canvas');
        // les couleurs et les tons : l'image à 48 px au plus
        const k = Math.min(1, 48 / Math.max(sw, sh)), W = Math.max(1, Math.round(sw * k)), H = Math.max(1, Math.round(sh * k));
        const g1 = ctx2d(cv1, W, H); g1.drawImage(src, 0, 0, W, H);
        const p = g1.getImageData(0, 0, W, H).data;
        let back = null;
        if (bg && W > 4 && H > 4) { // un fond uni : 80 % du bord de la même couleur
            const bord = []; for (let x = 0; x < W; x++) bord.push(x, (H - 1) * W + x); for (let y = 1; y < H - 1; y++) bord.push(y * W, y * W + W - 1);
            let sr = 0, sg = 0, sb = 0, n = 0; for (const i of bord) { if (p[i * 4 + 3] < 128) continue; sr += p[i * 4]; sg += p[i * 4 + 1]; sb += p[i * 4 + 2]; n++; }
            if (n > bord.length * 0.5) { const m = [sr / n, sg / n, sb / n]; let near = 0; for (const i of bord) if (p[i * 4 + 3] >= 128 && Math.hypot(p[i * 4] - m[0], p[i * 4 + 1] - m[1], p[i * 4 + 2] - m[2]) < 34) near++; if (near >= n * 0.8) back = m; }
        }
        const cnt = new Float64Array(11), tb = new Float64Array(3), to = new Float64Array(3);
        let tot = 0;
        const pass = useBack => { for (let i = 0; i < W * H; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2]; if (p[i * 4 + 3] < 128) continue;
            if (useBack && Math.hypot(r - back[0], g - back[1], b - back[2]) < 34) continue;
            cnt[colorOf(r, g, b)]++; tb[toneOf(bw[0] * r + bw[1] * g + bw[2] * b)]++; to[toneOf(ortho[0] * r + ortho[1] * g + ortho[2] * b)]++; tot++; } };
        pass(!!back);
        if (back && tot < W * H * 0.08) { cnt.fill(0); tb.fill(0); to.fill(0); tot = 0; pass(false); } // presque tout est « fond » : tout compte
        if (!tot) return new Uint8Array(0);
        for (let i = 0; i < 11; i++) out[O.C + i] = Math.round(cnt[i] / tot * 100);
        for (let i = 0; i < 3; i++) { out[O.TB + i] = Math.round(tb[i] / tot * 100); out[O.TO + i] = Math.round(to[i] / tot * 100); }
        // le dessin : 32 × 32 (forme ignorée), ramené à 8 × 8 ; les traits (Sobel) sur 32 × 32 ; transparent = blanc
        const g2 = ctx2d(cv2, 32, 32); g2.fillStyle = '#fff'; g2.fillRect(0, 0, 32, 32); g2.drawImage(src, 0, 0, 32, 32);
        const q = g2.getImageData(0, 0, 32, 32).data, yb = new Float32Array(1024), yo = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) { const r = q[i * 4], g = q[i * 4 + 1], b = q[i * 4 + 2]; yb[i] = bw[0] * r + bw[1] * g + bw[2] * b; yo[i] = Math.min(255, ortho[0] * r + ortho[1] * g + ortho[2] * b); }
        for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) { let s1 = 0, s2 = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const i = (by * 4 + y) * 32 + bx * 4 + x; s1 += yb[i]; s2 += yo[i]; } out[O.GB + by * 8 + bx] = Math.round(s1 / 16); out[O.GO + by * 8 + bx] = Math.round(s2 / 16); }
        const eh = new Float64Array(8); let em = 0;
        for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
            const at = (xx, yy) => yb[yy * 32 + xx];
            const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
            const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
            const m = Math.hypot(gx, gy); if (m < 40) continue;
            const a = (Math.atan2(gy, gx) + Math.PI) % Math.PI; eh[Math.min(7, Math.floor(a / Math.PI * 8))] += m; em += m;
        }
        for (let i = 0; i < 8; i++) out[O.E + i] = em ? Math.round(eh[i] / em * 100) : 0;
        out[O.ED] = Math.min(255, Math.round(em / 900 / 4));
        out[O.AR] = Math.max(0, Math.min(255, Math.round(Math.log(sw / sh) * 40 + 128)));
        return out;
    }
    /** la ressemblance (0–1) entre le morceau entouré (a) et une image (b) ; mode : le rendu (couleur, bw, ortho) */
    function similarity(a, b, mode = 'color') {
        if (!a?.length || !b?.length) return 0;
        let col = 0;
        if (mode === 'color') { for (let i = 0; i < 11; i++) col += Math.min(a[O.C + i], b[O.C + i]); col /= 100; }
        else { const ob = mode === 'ortho' ? O.TO : O.TB; for (let i = 0; i < 3; i++) col += Math.min(a[O.TB + i], b[ob + i]); col /= 100; } // le morceau d'une photo noir et blanc : déjà en gris
        const ga = O.GB, gb = mode === 'ortho' ? O.GO : O.GB;
        let ma = 0, mb = 0; for (let i = 0; i < 64; i++) { ma += a[ga + i]; mb += b[gb + i]; } ma /= 64; mb /= 64;
        let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < 64; i++) { const x = a[ga + i] - ma, y = b[gb + i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
        const ncc = saa > 1 && sbb > 1 ? sab / Math.sqrt(saa * sbb) : (saa <= 1 && sbb <= 1 ? 1 : 0), gray = (ncc + 1) / 2;
        let ein = 0; for (let i = 0; i < 8; i++) ein += Math.min(a[O.E + i], b[O.E + i]); ein /= 100;
        const edge = 0.7 * ein + 0.3 * (1 - Math.min(1, Math.abs(a[O.ED] - b[O.ED]) / 40));
        const ar = Math.exp(-Math.abs(a[O.AR] - b[O.AR]) / 40);
        return Math.max(0, Math.min(1, 0.45 * col + 0.3 * gray + 0.15 * edge + 0.1 * ar));
    }

    /* ═════ la mémoire : ici (Map), et sur cet ordinateur (IndexedDB, pour les prochaines fois) ═════ */
    const ALGO = 1, mem = new Map();
    let dbp = null;
    function idb() {
        if (dbp) return dbp;
        dbp = new Promise(res => {
            const t = setTimeout(() => res(null), 2000);
            try { const rq = indexedDB.open('lcnda-voir', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('f'); } catch (_) {} };
                rq.onsuccess = () => { clearTimeout(t); res(rq.result); }; rq.onerror = rq.onblocked = () => { clearTimeout(t); res(null); }; } catch (_) { clearTimeout(t); res(null); }
        });
        return dbp;
    }
    async function idbGet(keys) {
        const d = await idb(); if (!d || !keys.length) return [];
        return new Promise(res => { try { const tx = d.transaction('f', 'readonly'), s = tx.objectStore('f'), out = new Array(keys.length); let n = keys.length;
            keys.forEach((k, i) => { const rq = s.get(k); rq.onsuccess = () => { out[i] = rq.result; if (--n === 0) res(out); }; rq.onerror = () => { if (--n === 0) res(out); }; });
            tx.onabort = tx.onerror = () => res(out); } catch (_) { res([]); } });
    }
    function idbPut(entries) {
        if (!entries.length) return;
        idb().then(d => { if (!d) return; try { const tx = d.transaction('f', 'readwrite'), s = tx.objectStore('f'); entries.forEach(([k, v]) => s.put(v, k)); } catch (_) {} }).catch(() => {});
    }
    const keyOf = (h, r) => `${ALGO}|${h.fam}|${r.pack || 'app'}|${h.built(r)}|${r.file || r.id}`;
    async function featOfRow(h, r) {
        const im = new Image(); im.decoding = 'async'; im.src = r.src;
        try { await im.decode(); } catch (_) { return new Uint8Array(0); }
        try { return features(im, im.naturalWidth || 64, im.naturalHeight || 48, {bg: !NOBG.has(h.fam)}); } catch (_) { return new Uint8Array(0); }
    }
    /** calcule (ou relit) les empreintes qui manquent, par petits paquets ; redessine de temps en temps */
    async function analyse(h) {
        if (h.running) return; h.running = true;
        let last = performance.now();
        try {
            while (h.alive() && h.miss.length) {
                const chunk = h.miss.splice(0, 24).filter(r => !mem.has(keyOf(h, r))); if (!chunk.length) continue;
                const keys = chunk.map(r => keyOf(h, r)), got = await idbGet(keys), put = [];
                for (let i = 0; i < chunk.length; i++) {
                    let f = got[i] instanceof Uint8Array ? got[i] : null;
                    if (!f) { f = await featOfRow(h, chunk[i]); put.push([keys[i], f]); }
                    mem.set(keys[i], f);
                }
                idbPut(put);
                h.done += chunk.length; paintCount(h);
                await yieldNow();
                if (performance.now() - last > 700) { last = performance.now(); h.redraw(); }
            }
        } finally { h.running = false; }
        if (h.alive()) h.redraw();
    }

    /* ═════ 🔍 les détails : des mots en plusieurs langues (sans accents) ═════
     * « mot » : début d'un mot ; « mot$ » : le mot entier ; « *mot » : n'importe où (mots composés allemands : Ritterkreuz) ; « a b » : l'expression */
    const DETAILS = [
        {k: 'bandes', l: 'Bandes, galons', n: true, w: 'bande$ bandes$ bandeau galon gallon gallone galao rayure raye$ rayee rayures stripe striped *streifen streif tresse litze franja franjas listra listras faixa faixas striscia strisce pasek paski pasy$ streep strepen'},
        {k: 'etoiles', l: 'Étoiles', n: true, w: 'etoile star$ stars$ starred *sterne$ stern$ sternen estrella estrela stella$ stelle$ stellata gwiazd ster$ sterren'},
        {k: 'croix', l: 'Croix', w: 'croix cross$ crosses$ crossed$ *kreuz cruz croce$ croci$ krzyz kruis'},
        {k: 'couronne', l: 'Couronne', w: 'couronn crown *krone corona coronas coroa korona koron kroon'},
        {k: 'ancre', l: 'Ancre', w: 'ancre anchor *anker ancla ancora ancore kotwic'},
        {k: 'feuilles', l: 'Feuilles, lauriers', w: 'feuille laurier chene$ olivier leaf leaves laurel oak$ *laub *blatter blatt$ lorbeer hoja hojas laurel olivo alloro foglia foglie quercia folha folhas louro carvalho lisc liscie wawrzyn debu blad$ bladeren laurier eikenblad'},
        {k: 'roues', l: 'Roues', w: 'roue$ roues$ wheel *rad$ rader$ rueda ruedas ruota ruote roda$ rodas$ kolo$ kola$ kolami wiel$ wielen'},
        {k: 'capote', l: 'Capote', w: 'capote cabriolet decapotable convertible landaulet soft_top hood$ *verdeck kabrio capota descapotable decappottabile cappotta kabriolet'},
        {k: 'aigle', l: 'Aigle', w: 'aigle eagle *adler aguila aquila aquile aguia orzel orla$ arend$ adelaar'},
        {k: 'epees', l: 'Épées, sabres', w: 'epee sabre sword *schwert *sabel degen espada sable$ spada spade$ sciabol miecz szabl zwaard sabel'},
        {k: 'lion', l: 'Lion, léopard', w: 'lion leopard lowe$ lowen *lowen leon$ leones leone leoni leao leoes lew$ lwy$ lwa$ lwem leeuw'},
        {k: 'lys', l: 'Fleur de lys', w: 'fleur_de_lys fleur_de_lis fleurs_de_lys fleurs_de_lis fleurdelis lily lilies *lilie lirio giglio gigli lelie lelies lilia lilie'},
        {k: 'chevrons', l: 'Chevrons (grades)', n: true, w: 'chevron *winkel$ szewron gallone'},
        {k: 'boutons', l: 'Boutons (de veste)', w: 'bouton button *knopf *knopfe boton botones bottone bottoni botao botoes guzik knoop knopen'},
        {k: 'plumet', l: 'Plumet, plume', w: 'plumet plume feather *feder federbusch pluma penacho piuma pennacchio pena$ penas$ pluim veer$ pioro'},
        {k: 'ruban', l: 'Ruban de médaille', w: 'ruban ribbon *band$ bandchen cinta nastro fita wstazk lint$ linten'},
    ];
    const FAM_DETAILS = {
        uniforms: ['bandes', 'chevrons', 'etoiles', 'boutons', 'epees', 'aigle', 'couronne', 'croix', 'feuilles', 'ancre', 'plumet'],
        decorations: ['croix', 'etoiles', 'couronne', 'feuilles', 'epees', 'aigle', 'lion', 'ruban', 'bandes', 'ancre'],
        flags: ['bandes', 'etoiles', 'croix', 'couronne', 'aigle', 'lion', 'lys', 'ancre', 'epees', 'feuilles', 'roues'],
        arms: ['lion', 'aigle', 'lys', 'croix', 'couronne', 'etoiles', 'bandes', 'epees', 'ancre', 'feuilles', 'roues'],
        stamps: ['couronne', 'aigle', 'lion', 'etoiles', 'croix', 'ancre', 'feuilles', 'lys', 'bandes'],
        coiffes: ['bandes', 'plumet', 'ruban', 'boutons', 'feuilles'],
        vehicles: ['roues', 'capote', 'bandes', 'etoiles'],
        churches: ['croix', 'couronne', 'etoiles'], buildings: ['croix', 'roues', 'etoiles'], tools: ['roues'], household: ['roues'],
        signs: ['etoiles', 'croix', 'bandes', 'couronne', 'lion'], processes: [],
    };
    const detailsOf = fam => (FAM_DETAILS[fam] || DETAILS.map(d => d.k)).map(k => DETAILS.find(d => d.k === k)).filter(Boolean);
    const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    DETAILS.forEach((d, i) => {
        d.bit = 1 << i;
        const parts = [];
        for (const t of d.w.split(/\s+/)) {
            if (t.includes('_')) parts.push(`(?<![a-z])${reEsc(t.replace(/_/g, ' '))}(?![a-z])`); // une expression : « fleur de lys »
            else if (t.startsWith('*')) parts.push(reEsc(t.slice(1).replace(/\$$/, '')) + (t.endsWith('$') ? '(?![a-z])' : ''));
            else if (t.endsWith('$')) parts.push(`(?<![a-z])${reEsc(t.slice(0, -1))}(?![a-z])`);
            else parts.push(`(?<![a-z])${reEsc(t)}`);
        }
        d.re = new RegExp(parts.join('|'), 'g');
    });
    const NUMW = {un: 1, une: 1, one: 1, single: 1, ein: 1, eine: 1, einem: 1, einer: 1, einen: 1, uno: 1, una: 1, um: 1, uma: 1, jeden: 1, jedna: 1, jedno: 1, een: 1,
        deux: 2, two: 2, double: 2, zwei: 2, doppel: 2, dos: 2, due: 2, dois: 2, duas: 2, dwa: 2, dwie: 2, twee: 2,
        trois: 3, three: 3, triple: 3, drei: 3, tres: 3, tre: 3, trzy: 3, drie: 3, quatre: 4, four: 4, vier: 4, cuatro: 4, quattro: 4, quatro: 4, cztery: 4,
        cinq: 5, five: 5, funf: 5, fuenf: 5, cinco: 5, cinque: 5, piec: 5, vijf: 5, six: 6, sechs: 6, seis: 6, sei: 6, szesc: 6, zes: 6,
        sept: 7, seven: 7, sieben: 7, siete: 7, sette: 7, sete: 7, siedem: 7, zeven: 7, huit: 8, eight: 8, acht: 8, ocho: 8, otto: 8, oito: 8, osiem: 8};
    const STOPN = new Set(['a', 'de', 'des', 'du', 'of', 'von', 'mit', 'with', 'avec', 'con', 'com', 'z', 'ze', 'met', 'en', 'et', 'and', 'und', 'y', 'e', 'i', 'o', 'en', 'the', 'der', 'die', 'das', 'le', 'la', 'les', 'el', 'il']);
    const catLabel = (fam, c) => { const l = G()?.FAMILIES?.[fam]?.cats?.[c]; return l ? `${l} ${T(l)}` : ''; };
    const hayCache = new WeakMap();
    const hayOf = (fam, r) => { let s = hayCache.get(r); if (s == null) { s = fold(`${r.name || ''} . ${r.desc || ''} . ${catLabel(fam, r.cat)} ${r.cat || ''}`).replace(/[_\-–]+/g, ' ').replace(/\s+/g, ' '); hayCache.set(r, s); } return s; };
    const maskCache = new WeakMap();
    /** les détails dont parle le texte d'une image (bits de DETAILS) */
    function detailMask(fam, r) {
        let m = maskCache.get(r); if (m != null) return m;
        m = 0; const s = hayOf(fam, r);
        for (const d of DETAILS) { d.re.lastIndex = 0; if (d.re.test(s)) m |= d.bit; }
        maskCache.set(r, m); return m;
    }
    /** les nombres donnés devant un détail (« two stars » → {2}) */
    function countsIn(text, k) {
        const d = DETAILS.find(x => x.k === k), s = fold(text), out = new Set(); if (!d) return out;
        d.re.lastIndex = 0; let m;
        while ((m = d.re.exec(s))) {
            const before = s.slice(Math.max(0, m.index - 40), m.index).split(/[,;.:()]/).pop(), w = before.split(/[^a-z0-9]+/).filter(Boolean).slice(-2);
            const num = t => (/^\d{1,2}$/.test(t || '') ? Number(t) : NUMW[t] || 0);
            const n1 = num(w[w.length - 1]), n2 = w.length > 1 && !STOPN.has(w[1]) ? num(w[0]) : 0; // « 3 stripes », « two red stars » (pas « un drapeau à bandes »)
            if (n1) out.add(n1); else if (n2 >= 2) out.add(n2);
            if (m[0].length === 0) d.re.lastIndex++;
        }
        return out;
    }
    const countCache = new WeakMap();
    const rowCounts = (fam, r, k) => { let c = countCache.get(r); if (!c) { c = {}; countCache.set(r, c); } if (!c[k]) c[k] = countsIn(`${r.name || ''} . ${r.desc || ''}`, k); return c[k]; };

    /* ═════ le panneau ═════ */
    const COLOR_MIN = 7, TONE_MIN = 12; // une couleur choisie : au moins 7 % de l'image ; un ton : 12 %
    const active = h => h.st.colors.size || h.st.tones.size || h.st.details.size || !!h.st.crop;
    function panelHtml(h) {
        const dets = detailsOf(h.fam);
        return `<details class="ui-section epv" data-epv>
            <summary><span>👁 ${esc(T('Ce que je vois'))}</span> <span class="ui-badge is-blue epv-n" data-epv-n hidden></span></summary>
            <div class="ui-section-body epv-body">
                <p class="ui-hint epv-intro">${esc(T('Choisis ce que tu vois sur ta photo : les images qui ne l’ont pas s’effacent. Tout se calcule sur cet ordinateur.'))}</p>
                ${h.ownMode ? `<div class="epv-row">${seg((G()?.MODE_LABEL || [['color', 'Couleur'], ['bw', 'Noir et blanc'], ['ortho', 'Comme sur une photo ancienne']]).map(([m, l]) => ({on: m === h.mode(), attrs: `data-epv-mode="${m}"`, html: esc(T(l))})), T('Ma photo est'))}</div>` : ''}
                <div class="epv-sec" data-epv-colors></div>
                ${dets.length ? `<div class="epv-sec" data-epv-details><span class="pk-lab">🔍 ${esc(T('Détails'))}</span>
                    <div class="ep-chipset" role="group" aria-label="${esc(T('Détails'))}">${dets.map(d => `<button type="button" class="ep-tag epv-d" data-epv-detail="${d.k}" aria-pressed="false">${esc(T(d.l))} <small class="muted" data-epv-dn></small></button>`).join('')}</div>
                    <div class="epv-counts" data-epv-counts></div>
                    <small class="muted">${esc(T('Seulement quand le nom ou la description de l’image en parle : une image dont le texte n’en dit rien n’est pas trouvée.'))}</small></div>` : ''}
                <div class="epv-sec" data-epv-crop><span class="pk-lab">✂️ ${esc(T('Entoure sur ta photo'))}</span>
                    <div class="epv-crop"><span class="epv-cthumb" data-epv-cthumb hidden></span><button type="button" class="button small secondary" data-epv-draw>✂️ ${esc(T('Entoure un détail sur ta photo'))}</button><button type="button" class="button small secondary" data-epv-forget hidden>✕ ${esc(T('Oublier le morceau'))}</button></div>
                    <small class="muted">${esc(T('Les images qui ressemblent le plus passent devant, avec un pourcentage. C’est approximatif (couleurs, clair et foncé, formes) : vérifie de tes yeux.'))}</small></div>
                <p class="epv-foot"><span class="epv-count" data-epv-count aria-live="polite"></span> <button type="button" class="link-button" data-epv-clear hidden>${esc(T('Tout effacer'))}</button></p>
            </div></details>`;
    }
    function paintColors(h) {
        const box = h.panel.querySelector('[data-epv-colors]'), mode = h.mode(); h.paintedMode = mode;
        if (mode === 'color') {
            box.innerHTML = `<span class="pk-lab">🎨 ${esc(T('Couleurs'))}</span>
                <div class="ep-chipset" role="group" aria-label="${esc(T('Couleurs'))}">${COLORS.map(c => `<button type="button" class="ep-tag epv-c" data-epv-color="${c.k}" aria-pressed="${h.st.colors.has(c.k)}"><i class="epv-sw" style="--c:${c.hex}" aria-hidden="true"></i>${esc(T(c.l))}</button>`).join('')}</div>
                <small class="muted">${esc(T('Les couleurs choisies doivent toutes se voir sur l’image. Ta photo est en noir et blanc ? Choisis « Noir et blanc » ou « Comme sur une photo ancienne » : les couleurs deviennent clair et foncé.'))}</small>`;
        } else {
            box.innerHTML = `<span class="pk-lab">⚫ ${esc(T('Photo noir et blanc : le détail est…'))}</span>
                <div class="ep-chipset" role="group" aria-label="${esc(T('Photo noir et blanc : le détail est…'))}">${TONES.map(t => `<button type="button" class="ep-tag epv-t" data-epv-tone="${t.k}" aria-pressed="${h.st.tones.has(t.k)}"><i class="epv-sw is-${t.k}" aria-hidden="true"></i>${esc(T(t.l))}</button>`).join('')}</div>
                <small class="muted" data-epv-why>${esc(mode === 'ortho' ? T('Photo d’avant 1920-1930 : le rouge y sort très foncé et le bleu très clair. Les images sont jugées comme elles seraient sorties sur ta photo.') : T('Chaque couleur est jugée par sa clarté, comme sur un film noir et blanc.'))}</small>`;
        }
    }
    function paintDetails(h) {
        const box = h.panel.querySelector('[data-epv-details]'); if (!box) return;
        if (h.panel.open && h.base) { // le nombre d'images qui en parlent (dans la liste du moment)
            const n = {}; for (const r of h.base) { const m = detailMask(h.fam, r); if (m) for (const d of DETAILS) if (m & d.bit) n[d.k] = (n[d.k] || 0) + 1; }
            box.querySelectorAll('[data-epv-detail]').forEach(b => { const v = n[b.dataset.epvDetail] || 0; b.querySelector('[data-epv-dn]').textContent = `(${nf(v)})`; b.classList.toggle('is-none', !v && !h.st.details.has(b.dataset.epvDetail)); });
        }
        const counts = DETAILS.filter(d => d.n && h.st.details.has(d.k));
        const cb = box.querySelector('[data-epv-counts]');
        const want = counts.map(d => d.k).join(',');
        if (cb.dataset.k === want) return; cb.dataset.k = want;
        cb.innerHTML = counts.map(d => `<label class="epv-num"><span>${esc(T('Combien ? ({what})', {what: T(d.l)}))}</span> <select data-epv-num="${d.k}"><option value="">${esc(T('Peu importe'))}</option>${[1, 2, 3, 4].map(i => `<option value="${i}"${h.st.counts[d.k] === i ? ' selected' : ''}>${i}</option>`).join('')}<option value="5"${h.st.counts[d.k] === 5 ? ' selected' : ''}>5 +</option></select></label>`).join('')
            + (counts.length ? `<small class="muted">${esc(T('Le nombre aussi doit être écrit dans le texte de l’image (« deux étoiles », « 3 stripes »…).'))}</small>` : '');
    }
    function paintCount(h) {
        const c = h.panel.querySelector('[data-epv-count]'), n = h.panel.querySelector('[data-epv-n]'), clr = h.panel.querySelector('[data-epv-clear]'); if (!c) return;
        const on = active(h), tot = h.total();
        let txt = on ? T('Il reste {n} images sur {total}', {n: nf(h.result), total: nf(tot)}) : T('{n} images', {n: nf(tot)});
        if (h.running && h.miss.length + h.done > 0) txt += ' · ' + T('j’examine les images : {a} sur {b}…', {a: nf(h.done), b: nf(h.done + h.miss.length)});
        c.textContent = txt; clr.hidden = !on;
        n.hidden = !on; n.textContent = on ? T('{n} sur {total}', {n: nf(h.result), total: nf(tot)}) : '';
    }
    /** filtre et range une liste (celle que la galerie ou la grille montrerait) */
    function apply(h, list) {
        h.base = list;
        const mode = h.mode();
        if (h.paintedMode !== mode) { paintColors(h); if (h.ownImgs) h.ownImgs(); }
        let out = list;
        const det = DETAILS.filter(d => h.st.details.has(d.k));
        if (det.length) out = out.filter(r => { const m = detailMask(h.fam, r); return det.every(d => (m & d.bit) && (!h.st.counts[d.k] || [...rowCounts(h.fam, r, d.k)].some(x => (h.st.counts[d.k] === 5 ? x >= 5 : x === h.st.counts[d.k])))); });
        const cols = mode === 'color' ? [...h.st.colors].map(k => CI[k]) : [], tones = mode !== 'color' ? [...h.st.tones].map(k => TONES.find(t => t.k === k).i) : [];
        h.scores = null;
        if (cols.length || tones.length || h.st.crop) {
            const miss = [], kept = [], to = mode === 'ortho' ? O.TO : O.TB;
            for (const r of out) {
                const f = mem.get(keyOf(h, r));
                if (!f) { miss.push(r); continue; }
                if (!f.length) continue; // une image illisible : on ne sait pas
                if (cols.length && !cols.every(i => f[O.C + i] >= COLOR_MIN)) continue;
                if (tones.length && !tones.every(i => f[to + i] >= TONE_MIN)) continue;
                kept.push([h.st.crop ? similarity(h.st.crop.f, f, mode) : cols.reduce((s, i) => s + f[O.C + i], 0), r]);
            }
            if (cols.length || h.st.crop) kept.sort((a, b) => b[0] - a[0]); // les plus ressemblantes (ou les plus colorées) devant
            if (h.st.crop) h.scores = new Map(kept.map(([s, r]) => [r, s]));
            out = kept.map(x => x[1]);
            h.miss = miss; if (!h.running) h.done = 0;
            if (miss.length) analyse(h);
        } else h.miss = [];
        h.result = out.length;
        paintDetails(h); paintCount(h);
        return out;
    }
    const sorted = h => !!(h.st.crop || (h.mode() === 'color' && h.st.colors.size));
    const badge = (h, r) => { const s = h.scores?.get(r); return s == null ? '' : `<small class="ui-badge is-blue epv-sim" data-epv-sim title="${esc(T('Ressemblance approximative avec le morceau entouré'))}">≈ ${Math.round(s * 100)} %</small>`; };

    /* ═════ ✂️ entourer un détail sur la photo de l'enquête ═════ */
    async function photoCanvas(api) {
        const im = api.img, faces = (im.faces || []).map(x => ({...x, t: 'blur'})); // les visages identifiés restent floutés (comme ⚖ Comparer)
        const cv = await api.composite(im, {layers: false, extraBlur: faces});
        const k = Math.min(1, 1200 / Math.max(cv.width, cv.height)); if (k >= 1) return cv;
        const c2 = document.createElement('canvas'); c2.width = Math.round(cv.width * k); c2.height = Math.round(cv.height * k); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); return c2;
    }
    async function drawCrop(h) {
        const api = (h.api() && h.api().img ? h.api() : null) || curApi();
        if (!api?.img || typeof api.composite !== 'function') { toast(T('Ouvre la galerie depuis une enquête photo pour entourer un détail sur sa photo.')); return; }
        let photo; try { photo = await photoCanvas(api); } catch (e) { toast(T('La photo ne peut pas être lue : {e}', {e: e.message || e}), 'error'); return; }
        const last = api.layersOf?.(api.img)?.find(l => l.id === 'crops')?.shapes?.slice(-1)[0];
        let rect = h.st.crop?.rect || (last ? {x: Math.min(last.x, last.x + last.w), y: Math.min(last.y, last.y + last.h), w: Math.abs(last.w), h: Math.abs(last.h)} : null);
        const dg = ext.openDialog?.({eyebrow: '✂️ ' + T('CE QUE JE VOIS'), title: T('Entoure le détail sur ta photo'), submitLabel: T('Chercher les images qui ressemblent'), wide: true,
            body: `<p class="ui-hint">${esc(T('Glisse le doigt ou la souris autour du détail : un galon, une étoile, une roue, un drapeau… Plus le morceau est serré, mieux c’est.'))}</p>
                <div class="epv-stage"><canvas class="epv-cv" data-epv-cv aria-label="${esc(T('Ta photo : trace un rectangle autour du détail'))}"></canvas></div>
                <p class="muted epv-sel" data-epv-sel></p>`,
            onOpen: d => d.classList.add('epv-dlg'),
            onSubmit: () => {
                if (!rect || rect.w < 0.01 || rect.h < 0.01) { toast(T('Trace d’abord un rectangle sur la photo.')); return false; }
                const sx = Math.round(rect.x * photo.width), sy = Math.round(rect.y * photo.height), sw = Math.max(2, Math.round(rect.w * photo.width)), sh = Math.max(2, Math.round(rect.h * photo.height));
                const k = Math.min(1, 160 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
                c.getContext('2d').drawImage(photo, sx, sy, sw, sh, 0, 0, c.width, c.height);
                h.st.crop = {f: features(c, c.width, c.height, {bg: false}), rect, thumb: c.toDataURL('image/png')};
                paintCrop(h); h.redraw(); return true;
            }});
        if (!dg) return;
        const cv = dg.querySelector('[data-epv-cv]'); cv.width = photo.width; cv.height = photo.height;
        const g = cv.getContext('2d'), sel = dg.querySelector('[data-epv-sel]');
        const paint = () => { g.drawImage(photo, 0, 0); if (!rect) { sel.textContent = T('Aucun rectangle pour l’instant.'); return; }
            const x = rect.x * cv.width, y = rect.y * cv.height, w = rect.w * cv.width, hh = rect.h * cv.height, u = Math.max(2, cv.width / 300);
            g.save(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.rect(0, 0, cv.width, cv.height); g.rect(x, y, w, hh); g.fill('evenodd');
            g.lineWidth = u; g.strokeStyle = '#fff'; g.strokeRect(x, y, w, hh); g.setLineDash([u * 3, u * 3]); g.strokeStyle = '#055dff'; g.strokeRect(x, y, w, hh); g.restore();
            sel.textContent = T('Morceau choisi : {w} × {h} pixels', {w: Math.round(rect.w * photo.width), h: Math.round(rect.h * photo.height)}); };
        const at = e => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
        let start = null;
        cv.addEventListener('pointerdown', e => { e.preventDefault(); start = at(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {} rect = {x: start[0], y: start[1], w: 0, h: 0}; paint(); });
        cv.addEventListener('pointermove', e => { if (!start) return; const p = at(e); rect = {x: Math.min(start[0], p[0]), y: Math.min(start[1], p[1]), w: Math.abs(p[0] - start[0]), h: Math.abs(p[1] - start[1])}; paint(); });
        const end = () => { start = null; if (rect && (rect.w < 0.01 || rect.h < 0.01)) rect = null; paint(); };
        cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
        paint();
    }
    function paintCrop(h) {
        const th = h.panel.querySelector('[data-epv-cthumb]'), fg = h.panel.querySelector('[data-epv-forget]'), dr = h.panel.querySelector('[data-epv-draw]');
        th.hidden = fg.hidden = !h.st.crop;
        th.innerHTML = h.st.crop ? `<img src="${esc(h.st.crop.thumb)}" alt="${esc(T('Le morceau entouré'))}">` : '';
        dr.textContent = h.st.crop ? '✂️ ' + T('Entourer autre chose') : '✂️ ' + T('Entoure un détail sur ta photo');
    }

    /* ═════ un panneau pour une galerie ou une grille ═════ */
    function makeHost(o) {
        const h = {fam: o.fam, st: {colors: new Set(), tones: new Set(), details: new Set(), counts: {}, crop: null}, miss: [], done: 0, result: 0, running: false, base: null, scores: null, ...o};
        const wrap = document.createElement('div'); wrap.innerHTML = panelHtml(h); h.panel = wrap.firstElementChild;
        paintColors(h);
        const press = (b, on) => { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); };
        h.panel.addEventListener('toggle', () => { if (h.panel.open) { paintDetails(h); paintCount(h); } });
        h.panel.addEventListener('click', e => {
            const t = e.target;
            const c = t.closest('[data-epv-color]'); if (c) { const k = c.dataset.epvColor, on = !h.st.colors.has(k); on ? h.st.colors.add(k) : h.st.colors.delete(k); press(c, on); h.redraw(); return; }
            const tn = t.closest('[data-epv-tone]'); if (tn) { const k = tn.dataset.epvTone, on = !h.st.tones.has(k); on ? h.st.tones.add(k) : h.st.tones.delete(k); press(tn, on); h.redraw(); return; }
            const d = t.closest('[data-epv-detail]'); if (d) { const k = d.dataset.epvDetail, on = !h.st.details.has(k); if (on) h.st.details.add(k); else { h.st.details.delete(k); delete h.st.counts[k]; } press(d, on); h.redraw(); return; }
            const m = t.closest('[data-epv-mode]'); if (m) { h.ownModeVal = m.dataset.epvMode; segPick(m); h.redraw(); return; }
            if (t.closest('[data-epv-draw]')) { drawCrop(h); return; }
            if (t.closest('[data-epv-forget]')) { h.st.crop = null; paintCrop(h); h.redraw(); return; }
            if (t.closest('[data-epv-clear]')) { h.st.colors.clear(); h.st.tones.clear(); h.st.details.clear(); h.st.counts = {}; h.st.crop = null;
                h.panel.querySelectorAll('[aria-pressed="true"]:not([data-epv-mode])').forEach(b => press(b, false)); paintCrop(h); h.redraw(); }
        });
        h.panel.addEventListener('change', e => { const s = e.target.closest('[data-epv-num]'); if (!s) return; e.stopPropagation(); const v = Number(s.value) || 0; if (v) h.st.counts[s.dataset.epvNum] = v; else delete h.st.counts[s.dataset.epvNum]; h.redraw(); });
        h.panel.addEventListener('input', e => { if (e.target.closest('[data-epv-num]')) e.stopPropagation(); }); // la grille d'un guide redessine à chaque saisie : pas besoin, change suffit
        return h;
    }

    /** la galerie : ctx = {fam, st, data(), api(), redraw()} — le panneau va dans [data-epg-voir] */
    function attach(dg, ctx) {
        if (!dg || dg._epv) return dg?._epv || null;
        const builtOf = r => ctx.data()?.packs?.[r.pack]?.built || '';
        const h = makeHost({fam: ctx.fam, mode: () => ctx.st?.mode || 'color', total: () => ctx.data()?.rows?.length || 0, api: () => ctx.api?.() || null, redraw: () => ctx.redraw(),
            alive: () => dg.isConnected && dg.open !== false, built: builtOf});
        const slot = dg.querySelector('[data-epg-voir]') || (() => { const s = document.createElement('div'); s.dataset.epgVoir = ''; dg.querySelector('[data-epg-pack]')?.before(s); return s; })();
        slot.appendChild(h.panel);
        dg._epv = h; dg._epgVoir = list => apply(h, list); dg._epgBadge = r => badge(h, r);
        return h;
    }
    /** une grille « 🖼 Mes images téléchargées » d'un guide : o = {fam, data, total, api, redraw} → {list, sorted} */
    function grid(g, list, o) {
        let h = g._epv;
        if (!h || !h.panel.isConnected) {
            h = makeHost({fam: o.fam, ownMode: true, ownModeVal: 'color', mode() { return this.ownModeVal || 'color'; }, total() { return this.totalN || 0; }, api() { return this.apiV || null; },
                redraw() { this.redrawFn?.(); }, alive: () => g.isConnected, built(r) { return this.data?.packs?.[r.pack]?.built || ''; }, ownImgs: () => afterGrid(g, g._rows || [])});
            const bar = g.querySelector('.epd-gbar'); if (bar) bar.after(h.panel); else g.prepend(h.panel);
            g._epv = h;
        }
        Object.assign(h, {totalN: o.total ?? list.length, apiV: o.api || null, data: o.data || null, redrawFn: o.redraw});
        return {list: apply(h, list), sorted: sorted(h)};
    }
    /** après le dessin d'une grille : le rendu choisi sur les vignettes, et le % de ressemblance */
    function afterGrid(g, shown) {
        const h = g?._epv; if (!h) return;
        const mode = h.mode(), filter = mode === 'color' ? '' : `url(#epg-${mode})`;
        if (filter) G()?.ensureFilters?.();
        g.querySelectorAll('[data-epd-tn]').forEach(fig => {
            const r = shown[Number(fig.dataset.epdTn)], b = fig.querySelector('.epd-tnb'); if (!b) return;
            const img = b.querySelector('img'); if (img) img.style.filter = filter;
            b.querySelector('[data-epv-sim]')?.remove(); if (r) b.insertAdjacentHTML('beforeend', badge(h, r));
        });
    }

    ext.enquetePhotoVoir = {attach, grid, afterGrid, COLORS, TONES, DETAILS, FAM_DETAILS, detailsOf, detailMask, countsIn, colorOf, features, similarity, _mem: mem};
})();
