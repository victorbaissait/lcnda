/* LCNDA — 🧩 Fond des pages (Réglages → Thème et couleurs ; maquette validée docs/design/fond-des-pages.html).
 *
 * Ce qu'on voit derrière les blocs : 41 fonds rangés en groupes repliables (▸/▾ ; fermés au départ, sauf celui du fond choisi) :
 *   Papiers (uni, grain, vergé, kraft, parchemin, papier japonais, lin, toile, marbré, aquarelle, dégradé, halo),
 *   Lignes et grilles (petits carreaux = le départ, pointillés, carnet à points, cahier ligné, registre, papier à musique,
 *   millimétré, graphe isométrique, plan d'architecte, rayures tennis), Motifs (tomettes, damier, pois, chevrons, arlequin,
 *   écailles, vagues japonaises, étoiles, toile de Jouy, rinceaux façon William Morris, dentelle, carreaux de ciment, parquet),
 *   Images et filigranes (arbre, herbier, cartes anciennes, rose des vents, constellation, ma photo), et « Mes fonds ».
 * Tous très pâles, de la couleur du motif choisie (en sombre : le motif s'éclaircit tout seul) ; la taille du motif, son intensité, sa couleur, et les pages concernées.
 * Gardé dans 'genealogie-design' avec le reste de Thème et couleurs (champs cachés du formulaire #design-form :
 * bgKind, bgSize, bgInt, bgColor, bgWhere, bgBlur ; « grid » = 'off' pour Uni, comme avant) : il voyage avec les
 * réglages enregistrés et le défaut du site. La photo n'y est pas (trop lourde) : 'genealogie-bg-photo', sur cet
 * ordinateur ; sans elle (autre ordinateur, défaut du site), le fond est uni.
 * ✏️ Créer mon fond : « Vierge » ou « À partir de… » un fond ; une tuile SVG répétée (taille, couleurs ou currentColor,
 * opacité plafonnée à 25 %, échelle, rotation, quinconce), dessinée dans un petit éditeur (formes simples, grille, aperçu).
 * Gardés dans 'genealogie-fonds-perso' (JSON [{id, nom, svg, r: {sc, rot, dec, op}}]) : bgKind = 'perso:<id>'.
 * Le SVG est assaini par liste blanche (cleanSvg ; même règle côté serveur : lib/fonds_perso.php), 16 Ko au plus.
 * Pose sur <html> : data-lc-bg + --lc-bg-img / --lc-bg-size (designs.css), data-lc-bgoff (pages décochées) ;
 * app.js pose data-page-ouverte (la page ouverte).
 * Priorités (validées) : Accessibilité → Contraste élevé et « Une chose à la fois » mettent un fond uni ; sur une fiche,
 * le grain du style « Papier ancien » passe devant. Le cadre le dit.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const PHOTO_KEY = 'genealogie-bg-photo';
    const KINDS = [
        ['carreaux', 'Petits carreaux', 'comme aujourd’hui'], ['uni', 'Uni', 'rien derrière, le plus calme'], ['points', 'Pointillés', 'une grille de petits points'],
        ['ligne', 'Cahier ligné', 'lignes et marge rouge'], ['milli', 'Papier millimétré', 'fin, trait plus fort tous les 5'], ['grain', 'Grain de papier', 'va bien avec « Archive papier »'],
        ['toile', 'Toile', 'tissage léger, album de famille'], ['degrade', 'Dégradé', 'du papier vers la couleur'],
        ['registre', 'Registre', 'lignes et double marge, comme l’état civil'], ['verge', 'Papier vergé', 'fines rayures des vieux papiers'], ['arbre', 'Arbre en filigrane', 'de petites branches, très pâles'],
        ['cartes', 'Cartes anciennes', 'courbes de niveau, esprit voyages'], ['tomettes', 'Tomettes', 'hexagones de la maison de famille'], ['halo', 'Halo', 'bords à peine teintés, vieille photo'],
        ['photo', 'Ma photo', 'pâle et floutée derrière'],
        // les fonds en plus (tous très pâles)
        ['kraft', 'Papier kraft', 'brun chaud, fibres fines'], ['parchemin', 'Parchemin', 'nuages doux, bords un peu dorés'], ['japon', 'Papier japonais', 'longues fibres claires'],
        ['lin', 'Lin', 'fils croisés, un peu irréguliers'], ['marbre', 'Papier marbré', 'veines légères'], ['aquarelle', 'Aquarelle', 'quelques taches douces'],
        ['bullet', 'Carnet à points', 'un point tous les 5 mm'], ['musique', 'Papier à musique', 'des portées de cinq lignes'], ['iso', 'Graphe isométrique', 'des triangles, pour dessiner en 3D'],
        ['plan', 'Plan d’architecte', 'quadrillage bleuté, croix aux coins'], ['tennis', 'Rayures tennis', 'fines rayures espacées'],
        ['damier', 'Damier', 'cases à peine teintées'], ['pois', 'Pois', 'petits ronds en quinconce'], ['chevrons', 'Chevrons', 'zigzags, point de Hongrie'],
        ['arlequin', 'Arlequin', 'losanges alternés'], ['ecailles', 'Écailles', 'demi-cercles en rangées'], ['seigaiha', 'Vagues japonaises', 'éventails de vagues (seigaiha)'],
        ['etoiles', 'Étoiles', 'quelques étincelles discrètes'], ['jouy', 'Toile de Jouy', 'brins fleuris, très pâles'], ['morris', 'Rinceaux', 'feuillages, façon William Morris'],
        ['dentelle', 'Dentelle', 'rosaces ajourées'], ['ciment', 'Carreaux de ciment', 'fleurs et cercles des vieilles cuisines'], ['parquet', 'Parquet', 'lames décalées'],
        ['herbier', 'Herbier', 'feuilles séchées en filigrane'], ['boussole', 'Rose des vents', 'une boussole en filigrane'], ['constellation', 'Constellation', 'étoiles reliées par des traits fins']];
    /** les groupes de la grille (▸/▾) : fermés au départ, sauf celui du fond choisi */
    const GROUPS = [
        ['papiers', 'Papiers', ['uni', 'grain', 'verge', 'kraft', 'parchemin', 'japon', 'lin', 'toile', 'marbre', 'aquarelle', 'degrade', 'halo']],
        ['lignes', 'Lignes et grilles', ['carreaux', 'points', 'bullet', 'ligne', 'registre', 'musique', 'milli', 'iso', 'plan', 'tennis']],
        ['motifs', 'Motifs', ['tomettes', 'damier', 'pois', 'chevrons', 'arlequin', 'ecailles', 'seigaiha', 'etoiles', 'jouy', 'morris', 'dentelle', 'ciment', 'parquet']],
        ['images', 'Images et filigranes', ['arbre', 'herbier', 'cartes', 'boussole', 'constellation', 'photo']]];
    // 🌐 les textes avec des {variables} (le reste de l'écran est traduit tout seul)
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const SIZES = {s: 18, m: 28, l: 44};
    const COLORS = [['avant', '#0066cc', 'Bleu pâle (comme avant)'], ['gris', '#3c3c3c', 'Gris neutre'], ['principale', '', 'Couleur principale (suit l’Apparence)'], ['sepia', '#8b5a2b', 'Sépia'], ['theme', '', 'Les traits de mon thème (✎ Mes thèmes)']];
    const AREAS = [['dash', 'Tableau de bord', ['dashboard']], ['fiche', 'Personnes et fiches', ['personnes']], ['graph', 'Graphiques et arbres', ['graphiques']],
        ['listes', 'Listes et recherche', ['listes', 'recherche']], ['enq', 'Enquêtes et tableaux', ['enquetes']], ['reg', 'Réglages', ['maintenance']]];
    const HEX = /^#[0-9a-f]{6}$/i;
    const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');

    /** les réglages, nettoyés (valeurs connues seulement : elles vont dans des styles) */
    function read(d = readDesign()) {
        const kind = d.grid === 'off' ? 'uni' : KINDS.some(k => k[0] === d.bgKind) || (/^perso:[a-z0-9]{4,24}$/.test(d.bgKind || '') && persoGet(d.bgKind)) ? d.bgKind : 'carreaux'; // « grid: off » (Uni, et les anciens réglages) passe devant ; le cadre écrit toujours les deux d'accord
        const int = Math.round(Number(d.bgInt)); const blur = Math.round(Number(d.bgBlur));
        const where = String(d.bgWhere || '').split(/\s+/).filter(w => AREAS.some(a => a[0] === w));
        return {kind, size: SIZES[d.bgSize] ? d.bgSize : 'm', int: int >= 1 && int <= 10 ? int : 4,
            color: COLORS.some(c => c[0] === d.bgColor) || HEX.test(d.bgColor || '') ? d.bgColor : 'avant', off: where, blur: blur >= 0 && blur <= 20 ? blur : 10};
    }
    function readDesign() { try { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch (_) { return {}; } }
    const isDefault = F => F.kind === 'carreaux' && F.size === 'm' && F.int === 4 && F.color === 'avant';
    const photo = () => { try { return localStorage.getItem(PHOTO_KEY) || ''; } catch (_) { return ''; } };

    /** la couleur du motif, en « r,g,b » */
    function rgbOf(F, ctx) {
        if (ctx.dark) return '255,255,255'; // en sombre, le motif s'éclaircit tout seul
        if (HEX.test(F.color)) return hexRgb(F.color);
        if (F.color === 'principale') return hexRgb(HEX.test(ctx.blue || '') ? ctx.blue : '#0066cc');
        if (F.color === 'theme') return hexRgb(HEX.test(ctx.line || '') ? ctx.line : '#111111');
        return hexRgb((COLORS.find(c => c[0] === F.color) || COLORS[0])[1]);
    }
    /** le fond : {img, size} (img = 'none' pour uni) ; small = les vignettes des cartes */
    function bgOf(F, ctx, kind = F.kind, small = false) {
        const c = rgbOf(F, ctx), z = small ? Math.round(SIZES[F.size] * .7) : SIZES[F.size], a = .035 * F.int / 4; // 4 = comme avant (.035)
        const rgba = (k = 1) => `rgba(${c},${Math.min(1, a * k).toFixed(3)})`;
        const ink = rgba; // les tuiles SVG (TILES) : la même encre
        switch (kind) {
            case 'carreaux': return {img: `linear-gradient(${rgba()} 1px, transparent 1px), linear-gradient(90deg, ${rgba()} 1px, transparent 1px)`, size: `${z}px ${z}px`};
            case 'points': return {img: `radial-gradient(${rgba(4)} 1.1px, transparent 1.6px)`, size: `${Math.round(z * .6)}px ${Math.round(z * .6)}px`};
            case 'ligne': { const m = small ? 18 : 46, red = `rgba(220,70,70,${Math.min(1, a * 5).toFixed(3)})`; return {img: `linear-gradient(90deg, transparent ${m}px, ${red} ${m}px, ${red} ${m + 2}px, transparent ${m + 2}px), linear-gradient(transparent ${z - 1}px, ${rgba(2.5)} ${z - 1}px)`, size: `100% 100%, 100% ${z}px`}; }
            case 'milli': { const f = Math.max(4, Math.round(z / 5)); return {img: `linear-gradient(${rgba(2.2)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(2.2)} 1px, transparent 1px), linear-gradient(${rgba(.8)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(.8)} 1px, transparent 1px)`, size: `${f * 5}px ${f * 5}px, ${f * 5}px ${f * 5}px, ${f}px ${f}px, ${f}px ${f}px`}; }
            case 'grain': { const noise = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${ctx.dark ? 1 : .45} 0 0 0 0 ${ctx.dark ? 1 : .35} 0 0 0 0 ${ctx.dark ? 1 : .2} 0 0 0 ${Math.min(1, a * 6).toFixed(2)} 0'/></filter><rect width='160' height='160' filter='url(#n)'/></svg>`;
                return {img: `radial-gradient(${rgba(2.2)} 1px, transparent 1.2px), url("data:image/svg+xml;utf8,${encodeURIComponent(noise)}")`, size: `${Math.max(4, Math.round(z * .22))}px ${Math.max(4, Math.round(z * .22))}px, 160px 160px`}; }
            case 'toile': { const s = Math.max(4, Math.round(z / 5)); return {img: `repeating-linear-gradient(45deg, ${rgba(1.6)} 0 1px, transparent 1px ${s}px), repeating-linear-gradient(-45deg, ${rgba(1.6)} 0 1px, transparent 1px ${s}px)`, size: 'auto'}; }
            case 'degrade': return {img: `linear-gradient(180deg, transparent 0%, ${rgba(4)} 100%)`, size: '100% 100%'};
            case 'registre': { const m = small ? 14 : 38, ink = rgba(4); return {img: `linear-gradient(90deg, transparent ${m}px, ${ink} ${m}px, ${ink} ${m + 1}px, transparent ${m + 1}px, transparent ${m + 4}px, ${ink} ${m + 4}px, ${ink} ${m + 5}px, transparent ${m + 5}px), linear-gradient(transparent ${z - 1}px, ${rgba(2.5)} ${z - 1}px)`, size: `100% 100%, 100% ${z}px`}; }
            case 'verge': { const v = Math.max(3, Math.round(z / 9)); return {img: `linear-gradient(90deg, transparent ${z * 3 - 1}px, ${rgba(2.6)} ${z * 3 - 1}px), repeating-linear-gradient(0deg, ${rgba(1.1)} 0 1px, transparent 1px ${v}px)`, size: `${z * 3}px 100%, auto`}; }
            case 'halo': return {img: `radial-gradient(ellipse at center, transparent 45%, ${rgba(5)} 100%)`, size: '100% 100%'};
            case 'photo': { const url = small ? (photo() || DEMO) : (blurred.url || ''); if (!url) return {img: 'none', size: 'auto'};
                const veil = `color-mix(in srgb, var(--paper, #fff) ${Math.round(96 - F.int * 6)}%, transparent)`; return {img: `linear-gradient(${veil}, ${veil}), url("${url}")`, size: 'cover', photo: true}; }
            // ── les papiers en plus ──
            case 'kraft': { const w = hue(F, ctx, '150,105,55', '255,226,190'), t = `rgba(${w},${Math.min(1, a * 2.6).toFixed(3)})`;
                return {img: `${noiseUrl(180, '.85', 2, w, a * 7)}, ${noiseUrl(240, '.012 .35', 2, w, a * 5, 7)}, linear-gradient(${t}, ${t})`, size: '180px 180px, 240px 240px, auto'}; }
            case 'parchemin': { const w = hue(F, ctx, '170,128,64', '255,236,200'), t = `rgba(${w},${Math.min(1, a * 1.4).toFixed(3)})`;
                return {img: `radial-gradient(ellipse at center, transparent 55%, rgba(${w},${Math.min(1, a * 4).toFixed(3)}) 100%), ${noiseUrl(420, '.009', 3, w, a * 6, 3)}, linear-gradient(${t}, ${t})`, size: '100% 100%, 420px 420px, auto'}; }
            case 'japon': { const T0 = 240, rnd = prng(11), fib = Array.from({length: 14}, () => { const x = rnd() * T0, y = rnd() * T0, l = 30 + rnd() * 70, d = (rnd() - .5) * 18;
                    return `M${r1(x)} ${r1(y)}q${r1(l / 2)} ${r1(d)} ${r1(l)} ${r1(d / 3)}`; }).join('');
                return {img: `${svgUrl(T0, T0, `<path d='${fib}' fill='none' stroke='${ink(3)}' stroke-width='.6' stroke-linecap='round'/>`)}, ${noiseUrl(T0, '.006 .09', 3, c, a * 6, 5)}`, size: `${T0}px ${T0}px, ${T0}px ${T0}px`}; }
            case 'lin': return {img: `repeating-linear-gradient(0deg, ${rgba(1.3)} 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, ${rgba(1.1)} 0 1px, transparent 1px 4px), ${noiseUrl(200, '.008 .45', 2, c, a * 5, 9)}`, size: 'auto, auto, 200px 200px'};
            case 'marbre': { const T0 = 360, k = Math.min(1, a * 9), m = ctx.dark ? [1, 1, 1] : c.split(',').map(v => (v / 255).toFixed(3));
                const f = `<filter id='m' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.006 .012' numOctaves='4' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${m[0]} 0 0 0 0 ${m[1]} 0 0 0 0 ${m[2]} ${(-k * 4).toFixed(3)} 0 0 0 ${k.toFixed(3)}'/></filter>`;
                return {img: svgUrl(T0, T0, `${f}<rect width='${T0}' height='${T0}' filter='url(#m)'/>`), size: `${T0}px ${T0}px`}; }
            case 'aquarelle': { const w = hue(F, ctx, '200,120,130', '255,220,230'), sp = (x, y, r, col, k) => `radial-gradient(circle at ${x}% ${y}%, rgba(${col},${Math.min(1, a * k).toFixed(3)}) 0, rgba(${col},${Math.min(1, a * k * .4).toFixed(3)}) ${r * .6}%, transparent ${r}%)`;
                return {img: [sp(12, 18, 26, c, 3.2), sp(82, 26, 22, w, 2.6), sp(68, 82, 30, c, 2.4), sp(22, 78, 18, w, 2.2), sp(48, 48, 14, c, 1.4)].join(', '), size: '100% 100%'}; }
            // ── lignes et grilles en plus ──
            case 'plan': { const f = Math.max(4, Math.round(z / 2.8)), b = hue(F, ctx, '30,95,200', '170,205,255'), L = k => `rgba(${b},${Math.min(1, a * k).toFixed(3)})`, M = f * 5;
                return {img: `${svgUrl(M, M, `<path d='M${M / 2 - 3} 0.5h6M0.5 ${M / 2 - 3}v6' stroke='${L(4)}' fill='none'/>`)}, linear-gradient(${L(2.4)} 1px, transparent 1px), linear-gradient(90deg, ${L(2.4)} 1px, transparent 1px), linear-gradient(${L(.9)} 1px, transparent 1px), linear-gradient(90deg, ${L(.9)} 1px, transparent 1px), linear-gradient(${L(1.2)}, ${L(1.2)})`,
                    size: `${M}px ${M}px, ${M}px ${M}px, ${M}px ${M}px, ${f}px ${f}px, ${f}px ${f}px, auto`}; }
            case 'tennis': { const s = Math.round(z * 1.1); return {img: `repeating-linear-gradient(90deg, ${rgba(3)} 0 1px, transparent 1px 4px, ${rgba(3)} 4px 5px, transparent 5px ${s}px)`, size: 'auto'}; }
            default: {
                if (String(kind).startsWith('perso:')) { const p = persoGet(kind); return p ? persoBg(p, F, ctx, small) : {img: 'none', size: 'auto'}; }
                const T1 = TILES[kind]; if (!T1) return {img: 'none', size: 'auto'};
                const t = T1(z, ink); return {img: svgUrl(t.w, t.h, t.b), size: `${r1(t.w)}px ${r1(t.h)}px`};
            }
        }
    }
    const r1 = v => +(+v).toFixed(1);
    /** une couleur à part (kraft, parchemin, plan, aquarelle) quand on garde « Bleu pâle (comme avant) » ; sinon la couleur du motif */
    const hue = (F, ctx, light, dark) => (F.color === 'avant' ? (ctx.dark ? dark : light) : rgbOf(F, ctx));
    /** un bruit très pâle (papiers) : une tuile SVG, sans rien charger */
    const noiseUrl = (T0, freq, oct, rgb, al, seed = 1) => { const m = String(rgb).split(',').map(v => (v / 255).toFixed(3));
        return svgUrl(T0, T0, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${m[0]} 0 0 0 0 ${m[1]} 0 0 0 0 ${m[2]} 0 0 0 ${Math.min(1, al).toFixed(3)} 0'/></filter><rect width='${T0}' height='${T0}' filter='url(#n)'/>`); };
    /** un hasard toujours le même (les fibres du papier japonais) */
    const prng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    /** les éventails des vagues japonaises : seule la partie visible de chaque arc (les éventails de devant cachent ceux de derrière) */
    function fans(r, rings, W, H) {
        const out = [], front = (x, y, cx, cy) => [[cx - r, cy + r / 2], [cx + r, cy + r / 2], [cx, cy + r]].some(([qx, qy]) => Math.hypot(x - qx, y - qy) < r - .05);
        for (let j = -1; j <= Math.ceil(H / (r / 2)) + 2; j++) for (let i = -1; i <= Math.ceil(W / (2 * r)) + 1; i++) {
            const cx = 2 * r * i + (j & 1 ? r : 0), cy = j * r / 2;
            if (cy < 0 || cy - r > H || cx + r < 0 || cx - r > W) continue;
            for (const k of rings) { let run = [];
                const flush = () => { if (run.length > 1) out.push('M' + run.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')); run = []; };
                for (let s = 0; s <= 24; s++) { const th = Math.PI + Math.PI * s / 24, x = cx + r * k * Math.cos(th), y = cy + r * k * Math.sin(th); if (front(x, y, cx, cy)) flush(); else run.push([x, y]); }
                flush(); }
        }
        return out.join('');
    }
    /** les fonds dessinés en tuile SVG : (z = taille du motif, ink(k) = l'encre, k fois l'intensité) → {w, h, b}
     *  Chaque élément n'a qu'une encre (« À partir de… » la remplace par currentColor et une opacité). */
    const TILES = {
        // ceux-là ont leur dégradé CSS (bgOf) : la tuile ne sert qu'à « ✏️ Créer mon fond → À partir de… »
        carreaux: z => ({w: z, h: z, b: `<path d='M0 .5H${z}M.5 0V${z}' fill='none' stroke='currentColor' stroke-opacity='.5'/>`}),
        points: (z, ink) => { const s = Math.round(z * .6); return {w: s, h: s, b: `<circle cx='${s / 2}' cy='${s / 2}' r='1.1' fill='${ink(4)}'/>`}; },
        milli: (z, ink) => { const f = Math.max(4, Math.round(z / 5)), M = f * 5, l = []; for (let i = 1; i < 5; i++) l.push(`M0 ${i * f + .5}H${M}M${i * f + .5} 0V${M}`);
            return {w: M, h: M, b: `<path d='${l.join('')}' fill='none' stroke='${ink(.8)}'/><path d='M0 .5H${M}M.5 0V${M}' fill='none' stroke='${ink(2.2)}'/>`}; },
        arbre: (z, ink) => { const t = z * 4;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(4.5)}' stroke-width='1.2' stroke-linecap='round'><path d='M${t * .25} ${t * .62}V${t * .4}M${t * .25} ${t * .5}L${t * .15} ${t * .42}M${t * .25} ${t * .46}L${t * .34} ${t * .36}M${t * .15} ${t * .42}L${t * .1} ${t * .37}M${t * .34} ${t * .36}L${t * .38} ${t * .3}'/><path d='M${t * .75} ${t * .12}V${t * -.1}M${t * .75} ${t * .02}L${t * .66} ${t * -.05}M${t * .75} ${t * -.02}L${t * .84} ${t * -.1}' transform='translate(0 ${t * .5})'/></g><g fill='${ink(4.5)}'><circle cx='${t * .1}' cy='${t * .36}' r='1.6'/><circle cx='${t * .38}' cy='${t * .29}' r='1.6'/><circle cx='${t * .25}' cy='${t * .39}' r='1.6'/><circle cx='${t * .66}' cy='${t * .44}' r='1.6'/><circle cx='${t * .84}' cy='${t * .4}' r='1.6'/></g>`}; },
        cartes: (z, ink) => { const t = z * 6, d = k => `M0 ${r1(t * k)} C${r1(t * .25)} ${r1(t * (k - .08))} ${r1(t * .5)} ${r1(t * (k + .1))} ${r1(t * .75)} ${r1(t * (k - .03))} S${t} ${r1(t * k)} ${t} ${r1(t * k)}`;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(3.5)}' stroke-width='1'>${[.12, .3, .48, .66, .84].map(k => `<path d='${d(k)}'/>`).join('')}<ellipse cx='${r1(t * .7)}' cy='${r1(t * .38)}' rx='${r1(t * .09)}' ry='${r1(t * .05)}'/><ellipse cx='${r1(t * .7)}' cy='${r1(t * .38)}' rx='${r1(t * .04)}' ry='${r1(t * .022)}'/></g>`}; },
        tomettes: (z, ink) => { const r = z * .6, w = r * Math.sqrt(3), h = r * 3, hx = (cx, cy) => `M${[0, 1, 2, 3, 4, 5].map(i => { const an = Math.PI / 3 * i + Math.PI / 6; return `${(cx + r * Math.cos(an)).toFixed(1)} ${(cy + r * Math.sin(an)).toFixed(1)}`; }).join('L')}Z`;
            return {w: r1(w), h: r1(h), b: `<g fill='none' stroke='${ink(3)}' stroke-width='1'><path d='${hx(w / 2, r)}'/><path d='${hx(0, r * 2.5)}'/><path d='${hx(w, r * 2.5)}'/></g>`}; },
        // ── lignes et grilles ──
        bullet: (z, ink) => { const s = Math.round(z * .68), M = s * 5, d = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (i || j) d.push(`<circle cx='${i * s + s / 2}' cy='${j * s + s / 2}' r='.8'/>`);
            return {w: M, h: M, b: `<g fill='${ink(4.2)}'>${d.join('')}</g><circle cx='${s / 2}' cy='${s / 2}' r='1.3' fill='${ink(4.2)}'/>`}; },
        musique: (z, ink) => { const s = Math.max(4, Math.round(z / 5)), W = 40; return {w: W, h: s * 10, b: `<path d='${[0, 1, 2, 3, 4].map(i => `M0 ${s * 2 + i * s + .5}H${W}`).join('')}' fill='none' stroke='${ink(3)}' stroke-width='.8'/>`}; },
        iso: (z, ink) => { const h = z, w = r1(z * Math.sqrt(3)); return {w, h, b: `<path d='M0 0L${w} ${h}M0 ${h}L${w} 0M0 0V${h}M${w} 0V${h}M${r1(w / 2)} 0V${h}' fill='none' stroke='${ink(2)}' stroke-width='.8'/>`}; },
        // ── motifs ──
        damier: (z, ink) => ({w: 2 * z, h: 2 * z, b: `<path d='M0 0h${z}v${z}h-${z}zM${z} ${z}h${z}v${z}h-${z}z' fill='${ink(1.2)}'/>`}),
        pois: (z, ink) => { const r = r1(Math.max(1.4, z * .09)); return {w: z, h: z, b: `<g fill='${ink(2.8)}'>${[[0, 0], [z, 0], [0, z], [z, z], [z / 2, z / 2]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${r}'/>`).join('')}</g>`}; },
        chevrons: (z, ink) => { const h = Math.round(z * .6); return {w: z, h, b: `<path d='M0 ${r1(h * .8)}L${z / 2} ${r1(h * .2)}L${z} ${r1(h * .8)}' fill='none' stroke='${ink(3)}' stroke-width='1'/>`}; },
        arlequin: (z, ink) => { const h = Math.round(z * 1.6); return {w: z, h, b: `<path d='M${z / 2} 0L${z} ${h / 2}L${z / 2} ${h}L0 ${h / 2}Z' fill='${ink(1.3)}'/><path d='M0 0L${z} ${h}M${z} 0L0 ${h}' fill='none' stroke='${ink(1.6)}' stroke-width='.6'/>`}; },
        ecailles: (z, ink) => { const r = z / 2, q = r * .55, A = (cx, cy, rr) => `M${r1(cx - rr)} ${cy}A${r1(rr)} ${r1(rr)} 0 0 0 ${r1(cx + rr)} ${cy}`;
            return {w: z, h: z, b: `<path d='${A(r, 0, r)}${A(0, r, r)}${A(z, r, r)}' fill='none' stroke='${ink(3)}' stroke-width='1'/><path d='${A(r, 0, q)}${A(0, r, q)}${A(z, r, q)}' fill='none' stroke='${ink(1.6)}' stroke-width='.7'/>`}; },
        seigaiha: (z, ink) => { const r = z * .8, W = r1(2 * r), H = r1(r); return {w: W, h: H, b: `<path d='${fans(r, [.95, .72, .49, .26], W, H)}' fill='none' stroke='${ink(3)}' stroke-width='.8' stroke-linecap='round'/>`}; },
        etoiles: (z, ink) => { const t = z * 4, sp = (x, y, s) => { x *= t; y *= t; s *= t; return `M${r1(x)} ${r1(y - s)}Q${r1(x)} ${r1(y)} ${r1(x + s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + s)}Q${r1(x)} ${r1(y)} ${r1(x - s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - s)}Z`; };
            return {w: t, h: t, b: `<path d='${sp(.22, .26, .07)}${sp(.7, .58, .05)}${sp(.83, .14, .035)}${sp(.36, .82, .03)}' fill='${ink(3)}'/><g fill='${ink(3)}'><circle cx='${r1(t * .55)}' cy='${r1(t * .3)}' r='1'/><circle cx='${r1(t * .12)}' cy='${r1(t * .6)}' r='.9'/><circle cx='${r1(t * .9)}' cy='${r1(t * .86)}' r='1.1'/></g>`}; },
        jouy: (z, ink) => { const t = z * 5, s = r1(t / 100 * .5), sprig = `<path d='M50 95C48 75 55 60 50 40C46 28 52 18 58 12M50 62C40 58 34 50 33 42M52 48C60 46 66 40 68 33'/><ellipse cx='38' cy='72' rx='10' ry='4' transform='rotate(-30 38 72)'/><ellipse cx='63' cy='60' rx='11' ry='4' transform='rotate(25 63 60)'/><ellipse cx='42' cy='44' rx='8' ry='3.5' transform='rotate(-40 42 44)'/><circle cx='58' cy='10' r='3'/>${[0, 72, 144, 216, 288].map(a => { const x = 58 + 7 * Math.cos(a * Math.PI / 180), y = 10 + 7 * Math.sin(a * Math.PI / 180); return `<circle cx='${r1(x)}' cy='${r1(y)}' r='4'/>`; }).join('')}<circle cx='33' cy='39' r='2.5'/><circle cx='69' cy='30' r='2.5'/>`;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(3.4)}' stroke-width='${r1(1 / s)}' stroke-linecap='round'><g transform='translate(${r1(t * .05)} ${r1(t * .02)}) scale(${s})'>${sprig}</g><g transform='translate(${r1(t * .98)} ${r1(t * .5)}) scale(-${r1(s * .8)} ${r1(s * .8)})'>${sprig}</g></g>`}; },
        morris: (z, ink) => { const t = z * 4, s = t / 100, leaf = (x, y, a, l) => `<path transform='translate(${x} ${y}) rotate(${a})' d='M0 0Q${l * .5} ${-l * .3} ${l} 0Q${l * .5} ${l * .3} 0 0Z'/>`;
            const bough = `<path d='M0 50C20 20 40 80 60 50S90 20 100 50' fill='none' stroke='${ink(2.6)}' stroke-width='${r1(1.1 / s)}'/><g fill='${ink(1.6)}'>${leaf(12, 36, -70, 16)}${leaf(22, 40, 20, 14)}${leaf(36, 58, 100, 15)}${leaf(46, 62, 10, 13)}${leaf(62, 47, -60, 16)}${leaf(74, 38, 30, 13)}${leaf(88, 36, -100, 14)}${leaf(95, 46, 15, 10)}</g>`;
            const B = [[50, 50], [-50, 50], [50, -50], [-50, -50]].map(([x, y]) => `<g transform='translate(${x} ${y})'>${bough}</g>`).join('');
            return {w: t, h: t, b: `<g transform='scale(${r1(s * 100) / 100})'>${bough}${B}</g>`}; },
        dentelle: (z, ink) => { const w = 2 * z, c = w / 2, k = v => r1(v * w);
            return {w, h: w, b: `<g fill='none' stroke='${ink(3)}' stroke-width='.8'><circle cx='${c}' cy='${c}' r='${k(.36)}'/><circle cx='${c}' cy='${c}' r='${k(.3)}' stroke-dasharray='2 2'/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<circle cx='${r1(c + w * .19 * Math.cos(a * Math.PI / 180))}' cy='${r1(c + w * .19 * Math.sin(a * Math.PI / 180))}' r='${k(.065)}'/>`).join('')}${[[0, 0], [w, 0], [0, w], [w, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.1)}'/>`).join('')}</g><g fill='${ink(3)}'><circle cx='${c}' cy='${c}' r='${k(.04)}'/>${[[c, 0], [0, c], [w, c], [c, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.025)}'/>`).join('')}</g>`}; },
        ciment: (z, ink) => { const w = 3 * z, c = w / 2, k = v => r1(v * w), pet = (dx, dy, a) => `<ellipse cx='${r1(c + dx * w)}' cy='${r1(c + dy * w)}' rx='${k(.15)}' ry='${k(.06)}' transform='rotate(${a} ${r1(c + dx * w)} ${r1(c + dy * w)})'/>`;
            return {w, h: w, b: `<path d='M0 0H${w}V${w}H0Z' fill='none' stroke='${ink(1.6)}' stroke-width='1.2'/><g fill='none' stroke='${ink(2.2)}' stroke-width='1'>${[[0, 0], [w, 0], [0, w], [w, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.25)}'/>`).join('')}<path d='M${c} ${k(.12)}L${k(.88)} ${c}L${c} ${k(.88)}L${k(.12)} ${c}Z'/></g><g fill='${ink(1.4)}'>${pet(.17, 0, 0)}${pet(-.17, 0, 0)}${pet(0, .17, 90)}${pet(0, -.17, 90)}</g><circle cx='${c}' cy='${c}' r='${k(.05)}' fill='${ink(2.4)}'/>`}; },
        parquet: (z, ink) => { const w = 4 * z, p = z / 2;
            return {w, h: z, b: `<path d='M0 .5H${w}M0 ${p}H${w}M.5 0V${p}M${w / 2} ${p}V${z}' fill='none' stroke='${ink(2.6)}'/><path d='M${r1(w * .08)} ${r1(p * .45)}q${r1(w * .15)} ${r1(-p * .2)} ${r1(w * .3)} 0M${r1(w * .55)} ${r1(p * .6)}q${r1(w * .12)} ${r1(p * .15)} ${r1(w * .3)} 0M${r1(w * .2)} ${r1(p * 1.55)}q${r1(w * .14)} ${r1(-p * .2)} ${r1(w * .25)} 0M${r1(w * .62)} ${r1(p * 1.4)}q${r1(w * .1)} ${r1(p * .2)} ${r1(w * .28)} 0' fill='none' stroke='${ink(.9)}' stroke-width='.7'/>`}; },
        // ── images et filigranes ──
        herbier: (z, ink) => { const t = z * 7, L = 'M0 0C20 -14 60 -16 100 0C60 16 20 14 0 0Z', V = 'M-14 0H100M25 0l10 -9M45 0l10 -10M65 0l9 -8M25 0l10 9M45 0l10 10M65 0l9 8', R = 'M0 0C-6 -30 30 -52 50 -34C66 -18 44 12 0 0Z', RV = 'M-12 6L0 0L40 -30M14 -10l4 -14M26 -19l12 -4';
            const g = (x, y, a, s, d, v) => `<g transform='translate(${r1(x * t)} ${r1(y * t)}) rotate(${a}) scale(${r1(s * t / 100 * 100) / 100})'><path d='${d}' fill='${ink(.7)}'/><path d='${d}${v}' fill='none' stroke='${ink(2.6)}' stroke-width='${r1(100 / (s * t))}'/></g>`;
            return {w: t, h: t, b: g(.12, .3, -20, .32, L, V) + g(.62, .72, 150, .28, L, V) + g(.68, .26, 10, .3, R, RV)}; },
        constellation: (z, ink) => { const t = z * 8, S = [[.1, .15, 1.6], [.24, .22, 1.1], [.33, .12, 1.3], [.42, .3, 1.8], [.18, .4, 1], [.62, .55, 1.7], [.72, .48, 1.1], [.84, .6, 1.4], [.78, .74, 1.2], [.6, .7, .9], [.3, .78, 1.3], [.12, .88, .9], [.9, .2, 1], [.52, .9, 1]];
            const P = i => `${r1(S[i][0] * t)} ${r1(S[i][1] * t)}`;
            return {w: t, h: t, b: `<path d='M${P(0)}L${P(1)}L${P(2)}M${P(1)}L${P(3)}L${P(4)}M${P(5)}L${P(6)}L${P(7)}L${P(8)}L${P(9)}L${P(5)}' fill='none' stroke='${ink(1.8)}' stroke-width='.6'/><g fill='${ink(4)}'>${S.map(([x, y, r]) => `<circle cx='${r1(x * t)}' cy='${r1(y * t)}' r='${r}'/>`).join('')}</g>`}; },
        boussole: (z, ink) => { const t = z * 10, c = t / 2, R = t * .3, pt = (a, r) => `${r1(c + r * Math.sin(a * Math.PI / 180))} ${r1(c - r * Math.cos(a * Math.PI / 180))}`;
            const star = Array.from({length: 16}, (_, i) => pt(i * 22.5, i % 4 === 0 ? R * 1.15 : i % 2 === 0 ? R * .7 : R * .14)).join(' ');
            const ticks = Array.from({length: 32}, (_, i) => `M${pt(i * 11.25, R * .9)}L${pt(i * 11.25, i % 2 ? R * .95 : R)}`).join('');
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(2.2)}' stroke-width='.8'><circle cx='${c}' cy='${c}' r='${r1(R)}'/><circle cx='${c}' cy='${c}' r='${r1(R * .86)}'/><path d='${ticks}'/></g><polygon points='${star}' fill='${ink(.9)}'/><polygon points='${star}' fill='none' stroke='${ink(2.6)}' stroke-width='.8'/><circle cx='${c}' cy='${c}' r='2' fill='${ink(3)}'/>`}; },
    };
    /** un petit dessin SVG répété (arbre, cartes, tomettes) */
    const svgUrl = (w, h, inner) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w.toFixed ? +w.toFixed(1) : w}' height='${+Number(h).toFixed(1)}' viewBox='0 0 ${+Number(w).toFixed(1)} ${+Number(h).toFixed(1)}'>${inner}</svg>`)}")`;
    // une maison dessinée : la vignette « Ma photo » tant qu'il n'y a pas de photo
    const DEMO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><rect width="400" height="260" fill="#cfe1f0"/><rect y="170" width="400" height="90" fill="#8fb36b"/><polygon points="120,110 210,50 300,110" fill="#9c4a2f"/><rect x="135" y="110" width="150" height="90" fill="#e9d8b8"/><rect x="160" y="130" width="28" height="28" fill="#5a7d9a"/><rect x="232" y="130" width="28" height="28" fill="#5a7d9a"/><rect x="198" y="155" width="26" height="45" fill="#6b4226"/><circle cx="330" cy="60" r="26" fill="#f5d36b"/><circle cx="60" cy="150" r="38" fill="#4f7d3a"/></svg>');

    /* ═════════ ✏️ Mes fonds : le SVG assaini (liste blanche), la liste gardée, le rendu ═════════ */
    const PERSO_KEY = 'genealogie-fonds-perso', PERSO_MAX = 40, SVG_MAX = 16384, OP_MAX = .25, ROTS = [0, 45, 90, 135, 180, 225, 270, 315];
    const SV_N = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i, SV_01 = /^(0?\.\d+|0|1|1\.0*)$/, SV_ID = /^[A-Za-z][\w-]{0,30}$/;
    const SV_TR = /^(\s*(matrix|translate|scale|rotate|skewX|skewY)\(\s*[-\d.eE]+(\s*[,\s]\s*[-\d.eE]+){0,5}\s*\)\s*)+$/;
    const SV_COL = /^(none|currentColor|#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*){2,3}\))$/i;
    const SV_PAINT = v => SV_COL.test(v) || /^url\(#[A-Za-z][\w-]{0,30}\)$/.test(v);
    const SV_ATTR = {x: SV_N, y: SV_N, width: SV_N, height: SV_N, cx: SV_N, cy: SV_N, r: SV_N, rx: SV_N, ry: SV_N, x1: SV_N, y1: SV_N, x2: SV_N, y2: SV_N, fx: SV_N, fy: SV_N,
        offset: /^(\d+\.?\d*|\.\d+)%?$/, points: /^[-\d.,\seE]+$/, d: /^[MmLlHhVvCcSsQqTtAaZz\d.,\seE-]+$/, transform: SV_TR, gradientTransform: SV_TR,
        fill: SV_PAINT, stroke: SV_PAINT, 'stop-color': SV_COL, 'stroke-width': SV_N, 'stroke-linecap': /^(butt|round|square)$/, 'stroke-linejoin': /^(miter|round|bevel)$/,
        'stroke-dasharray': /^[\d.,\s]+$/, opacity: SV_01, 'fill-opacity': SV_01, 'stroke-opacity': SV_01, 'stop-opacity': SV_01, 'fill-rule': /^(nonzero|evenodd)$/, id: SV_ID,
        gradientUnits: /^(userSpaceOnUse|objectBoundingBox)$/, spreadMethod: /^(pad|reflect|repeat)$/};
    const SV_EL = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop']);
    const SV_GRAD = new Set(['linearGradient', 'radialGradient']);
    /** un SVG → le même, refait à partir d'une liste blanche ; '' si refusé (pas de <svg>, plus de 16 Ko…). Rien n'est recopié tel quel : ni texte,
     *  ni script, ni style, ni événement on*, ni href, ni url() vers l'extérieur, ni foreignObject. */
    function cleanSvg(src) {
        src = String(src ?? ''); if (!src || src.length > SVG_MAX) return '';
        const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>/g;
        const ATT = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
        let out = '', W = 0, H = 0, root = false, done = false, skip = 0; const stack = [];
        for (const m of src.matchAll(TAG)) {
            if (done) break; if (!m[2]) continue;
            const close = m[1] === '/', name = m[2], self = m[4] === '/';
            if (skip) { if (close) skip--; else if (!self) skip++; continue; }
            if (close) { if (stack.length && stack[stack.length - 1] === name) { stack.pop(); if (name === 'svg') { out += '</svg>'; done = true; } else out += `</${name}>`; } continue; }
            const at = {}; for (const a of (m[3] || '').matchAll(ATT)) { const k = a[1], v = String(a[2] ?? a[3] ?? a[4] ?? '').trim(); if (!(k in at)) at[k] = v; }
            if (!root) {
                if (name !== 'svg') return '';
                const vb = String(at.viewBox || '').trim().split(/[\s,]+/).map(Number);
                W = vb.length === 4 && vb.every(Number.isFinite) ? vb[2] : Number(at.width); H = vb.length === 4 && vb.every(Number.isFinite) ? vb[3] : Number(at.height);
                if (!(W >= 4 && W <= 400 && H >= 4 && H <= 400)) return '';
                W = r1(W); H = r1(H); root = true; out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
                if (self) { out += '</svg>'; done = true; } else stack.push('svg'); continue;
            }
            const inGrad = stack.some(x => SV_GRAD.has(x)), top = stack[stack.length - 1];
            if (!SV_EL.has(name) || (name === 'stop') !== SV_GRAD.has(top) || (SV_GRAD.has(name) && inGrad)) { if (!self) skip = 1; continue; }
            let attrs = ''; for (const [k, v] of Object.entries(at)) { const rx = Object.prototype.hasOwnProperty.call(SV_ATTR, k) ? SV_ATTR[k] : null; if (!rx || v.length > 4000) continue; if (rx instanceof RegExp ? rx.test(v) : rx(v)) attrs += ` ${k}="${v}"`; }
            out += `<${name}${attrs}${self ? '/' : ''}>`; if (!self) stack.push(name);
        }
        if (!root) return '';
        while (stack.length) { const x = stack.pop(); out += x === 'svg' ? '</svg>' : `</${x}>`; }
        return out.length > SVG_MAX ? '' : out;
    }
    const svgSize = svg => { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg || ''); return m ? [+m[1], +m[2]] : [0, 0]; };
    const innerOf = svg => String(svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    /** un fond à moi, vérifié ; null si refusé */
    function cleanFond(o) {
        if (!o || typeof o !== 'object') return null;
        const id = String(o.id || ''), svg = cleanSvg(o.svg); if (!/^[a-z0-9]{4,24}$/.test(id) || !svg) return null;
        const nom = String(o.nom ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 60) || T('Mon fond'), r = o.r && typeof o.r === 'object' ? o.r : {};
        const sc = Math.round(Number(r.sc) * 20) / 20, op = Math.round(Number(r.op) * 100) / 100, rot = Math.round(Number(r.rot));
        return {id, nom, svg, r: {sc: sc >= .25 && sc <= 4 ? sc : 1, rot: ROTS.includes(rot) ? rot : 0, dec: !!r.dec, op: op >= .02 && op <= OP_MAX ? op : .12}};
    }
    function cleanList(list) { const out = [], ids = new Set(); for (const o of Array.isArray(list) ? list.slice(0, PERSO_MAX) : []) { const f = cleanFond(o); if (f && !ids.has(f.id)) { ids.add(f.id); out.push(f); } } return out; }
    const persoCache = {raw: undefined, list: []};
    function persoRead() {
        let raw = null; try { raw = localStorage.getItem(PERSO_KEY); } catch (_) {}
        if (raw !== persoCache.raw) { persoCache.raw = raw; try { persoCache.list = cleanList(JSON.parse(raw || '[]')); } catch (_) { persoCache.list = []; } }
        return persoCache.list.map(f => ({...f, r: {...f.r}}));
    }
    function persoGet(k) { const id = String(k || '').replace(/^perso:/, ''); persoRead(); return persoCache.list.find(f => f.id === id) || null; }
    /** consultation et invités du réseau local : on regarde, on n'écrit rien */
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    function persoWrite(list) {
        if (ro()) return false;
        const l = cleanList(list);
        try { if (l.length) localStorage.setItem(PERSO_KEY, JSON.stringify(l)); else localStorage.removeItem(PERSO_KEY); } catch (_) { A().toast?.(T('Réglage impossible à enregistrer dans ce navigateur.'), 'error'); return false; }
        return true;
    }
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    /** le fond d'une tuile à moi : couleur (currentColor = la couleur du motif, claire en sombre), opacité plafonnée, échelle, quinconce, rotation */
    function persoBg(p, F, ctx, small = false) {
        const R = p.r, [W, H] = svgSize(p.svg), c = rgbOf(F, ctx), op = Math.min(OP_MAX, R.op * F.int / 4), k = R.sc * SIZES[F.size] / 28 * (small ? .7 : 1);
        if (!W || !H) return {img: 'none', size: 'auto'};
        const inner = innerOf(p.svg).replace(/"/g, "'");
        let body = inner, H2 = H;
        if (R.dec) { H2 = r1(2 * H); body = `<g>${inner}</g><g transform='translate(${r1(W / 2)} ${H})'>${inner}</g><g transform='translate(${r1(-W / 2)} ${H})'>${inner}</g>`; }
        let rot = R.rot % 360, PW = W, PH = H2;
        if (rot % 180 === 90) [PW, PH] = [H2, W];
        else if (rot % 90) { const a = Math.round(W * 10), b = Math.round(H2 * 10), L = a / gcd(a, b) * b / 10; PW = PH = r1(L * Math.SQRT2); if (PW > 1600) { rot = 0; PW = W; PH = H2; } }
        const g = `<g color='rgb(${c})' opacity='${op.toFixed(3)}'>${body}</g>`;
        const svg = rot ? `<defs><pattern id='lcfT' width='${W}' height='${H2}' patternUnits='userSpaceOnUse' patternTransform='rotate(${rot})'>${g}</pattern></defs><rect width='${PW}' height='${PH}' fill='url(#lcfT)'/>` : g;
        return {img: svgUrl(PW, PH, svg), size: `${r1(PW * k)}px ${r1(PH * k)}px`};
    }
    /** la tuile d'un fond existant, en currentColor (« À partir de… ») : '' si ce fond n'est pas une tuile */
    function tileSvg(kind) {
        if (String(kind).startsWith('perso:')) return persoGet(kind)?.svg || '';
        const T1 = TILES[kind]; if (!T1) return '';
        const t = T1(28, k => { const o = Math.min(1, k / 4).toFixed(2); return `currentColor' fill-opacity='${o}' stroke-opacity='${o}`; });
        return cleanSvg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${t.w} ${t.h}'>${t.b}</svg>`);
    }

    /** la photo floutée, fabriquée une fois (canvas) pour la taille de flou choisie */
    const blurred = {src: '', blur: -1, url: '', busy: null};
    function makeBlurred(src, blur) {
        if (!src) { blurred.src = ''; blurred.url = ''; return Promise.resolve(''); }
        if (blurred.src === src && blurred.blur === blur && (blurred.url || blurred.failed)) return Promise.resolve(blurred.url);
        blurred.failed = false;
        return new Promise(res => { const img = new Image(); img.onload = () => {
            try { const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
                const g = c.getContext('2d'); g.filter = blur ? `blur(${blur}px)` : 'none'; g.drawImage(img, -blur * 2, -blur * 2, c.width + blur * 4, c.height + blur * 4);
                Object.assign(blurred, {src, blur, url: c.toDataURL('image/jpeg', .82)}); } catch (_) { Object.assign(blurred, {src, blur, url: src}); }
            res(blurred.url); }; img.onerror = () => { Object.assign(blurred, {src, blur, url: '', failed: true}); res(''); }; img.src = src; }); // illisible : noté, pour ne pas réessayer sans fin
    }

    /** pose le fond sur <html> ; ctx = {dark, blue, line} (app.js applyDesign) */
    let lastCtx = {dark: false, blue: '#0066cc', line: ''};
    function apply(design = readDesign(), ctx = lastCtx) {
        lastCtx = ctx; const root = document.documentElement, F = read(design);
        root.setAttribute('data-lc-bgoff', F.off.join(' ')); if (!F.off.length) root.removeAttribute('data-lc-bgoff');
        const clear = () => { root.removeAttribute('data-lc-bg'); root.style.removeProperty('--lc-bg-img'); root.style.removeProperty('--lc-bg-size'); };
        if (F.kind === 'uni' || (F.kind === 'carreaux' && isDefault(F) && !ctx.dark)) { clear(); if (F.kind === 'uni') root.setAttribute('data-lc-grid', 'off'); else root.removeAttribute('data-lc-grid'); return F; }
        root.removeAttribute('data-lc-grid');
        if (F.kind === 'photo') {
            const src = photo();
            if (!src) { clear(); root.setAttribute('data-lc-grid', 'off'); return F; } // pas de photo ici (autre ordinateur, défaut du site) : uni
            if (blurred.src === src && blurred.blur === F.blur && blurred.failed) { clear(); root.setAttribute('data-lc-grid', 'off'); return F; } // photo abîmée : fond uni
            if (blurred.src !== src || blurred.blur !== F.blur || !blurred.url) { clear(); makeBlurred(src, F.blur).then(() => apply(readDesign(), lastCtx)); return F; }
        }
        if (F.kind === 'carreaux' && isDefault(F) && ctx.dark) { clear(); return F; } // le départ, en sombre : comme avant
        const b = bgOf(F, ctx);
        root.setAttribute('data-lc-bg', F.kind); root.style.setProperty('--lc-bg-img', b.img); root.style.setProperty('--lc-bg-size', b.size);
        return F;
    }
    /** la page ouverte (pour « Sur quelles pages ») */
    function setModule(mod) { document.documentElement.setAttribute('data-page-ouverte', mod || ''); }

    /* ═════════ Le cadre « 🧩 Fond des pages » (dans le formulaire #design-form) ═════════ */
    const FIELDS = ['bgKind', 'bgSize', 'bgInt', 'bgColor', 'bgWhere', 'bgBlur', 'grid'];
    function valuesOf(F) { return {bgKind: F.kind, bgSize: F.size, bgInt: String(F.int), bgColor: F.color, bgWhere: F.off.join(' '), bgBlur: String(F.blur), grid: F.kind === 'uni' ? 'off' : 'on'}; }
    function panelHtml(design) {
        const F = read(design), V = valuesOf(F);
        return `<section class="maintenance-panel lcf" id="lc-fond" data-lcf><h3>🧩 Fond des pages</h3>
            <p class="muted">Ce qu’on voit derrière les blocs, sur toutes les pages. Le fond reste très pâle pour ne jamais gêner la lecture ; la couleur du papier vient du Preset (ou de ton thème).</p>
            ${FIELDS.map(n => `<input type="hidden" name="${n}" value="${esc(V[n])}" form="design-form" data-lcf-f="${n}">`).join('')}
            <p class="ui-notice ui-notice-info lcf-prio" data-lcf-prio hidden></p>
            <div class="lcf-lab"><span>1</span> Le fond</div><div class="lcf-groups" data-lcf-choices></div>
            <div class="lcf-mine-bar" data-lcf-minebar><button type="button" class="button small" data-lcf-create>✏️ Créer mon fond</button><span class="muted">Vierge, ou à partir d’un fond ci-dessus : une petite tuile qui se répète.</span></div>
            <div class="lcf-grid"><div>
                <div class="lcf-lab"><span>2</span> Réglages en plus</div>
                <div class="lcf-set" data-lcf-set="size"><div class="lcf-k">Taille du motif</div><div class="segmented lcf-seg" data-lcf-seg="size">${[['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}</div><p class="muted">Les carreaux, points ou lignes plus serrés ou plus espacés.</p></div>
                <div class="lcf-set" data-lcf-set="int"><div class="lcf-k"><label for="lcf-int">Intensité</label><output data-lcf-intout></output></div><input type="range" id="lcf-int" min="1" max="10" step="1" data-lcf-int><p class="muted">De « à peine visible » à « bien marqué ». Au départ : comme aujourd’hui.</p></div>
                <div class="lcf-set" data-lcf-set="color"><div class="lcf-k">Couleur du motif</div><div class="lcf-colors">${COLORS.map(([k, hex, t]) => `<button type="button" class="lcf-sw is-${k}" data-lcf-color="${k}" title="${esc(t)}" aria-label="${esc(t)}"${hex ? ` style="background:${hex}"` : ''}></button>`).join('')}<label class="lcf-own"><input type="color" data-lcf-own aria-label="Une couleur à moi"> à moi</label></div>
                    <p class="muted">Bleu pâle = comme avant · gris · la couleur principale de l’Apparence (elle suit si tu la changes) · sépia · la couleur des traits de ton thème (✎ Mes thèmes) · une couleur à toi.</p></div>
                <div class="lcf-set" data-lcf-set="photo" hidden><div class="lcf-k">Ta photo</div><div class="lcf-row"><label class="button small secondary">Choisir une photo…<input type="file" accept="image/*" data-lcf-file hidden></label><button type="button" class="button small secondary" data-lcf-nophoto>Retirer la photo</button><span class="muted" data-lcf-pname></span></div>
                    <div class="lcf-k" style="margin-top:10px"><label for="lcf-blur">Flou</label><output data-lcf-blurout></output></div><input type="range" id="lcf-blur" min="0" max="20" step="1" data-lcf-blur>
                    <p class="muted">Pâlie par l’intensité et floutée, pour rester derrière sans gêner. Elle reste sur cet ordinateur (pas dans le défaut du site : là-bas, fond uni).</p></div>
                <div class="lcf-set"><div class="lcf-k">Sur quelles pages</div><div class="lcf-where">${AREAS.map(([k, l]) => `<label><input type="checkbox" data-lcf-area="${k}"> ${l}</label>`).join('')}</div>
                    <p class="muted">Décoché : fond uni sur ces pages. La carte et les éditeurs plein écran gardent toujours le leur.</p></div>
                <div class="lcf-actions"><button type="button" class="button secondary" data-lcf-reset>↺ Remettre comme au départ</button></div>
            </div><div>
                <div class="lcf-lab"><span>3</span> Aperçu vivant</div>
                <div class="lcf-pvh"><b>👁 Une page de l’app</b><div class="segmented lcf-seg" data-lcf-seg="pvmode"><button type="button" data-v="clair">☀︎ Clair</button><button type="button" data-v="sombre">☾ Sombre</button></div></div>
                <div class="lcf-mini" data-lcf-mini><div class="lcf-top"><span data-p="dash">Tableau de bord</span><span data-p="fiche">Personnes</span><span data-p="reg">Réglages</span></div><div class="lcf-sd"><i class="on"></i><i></i><i></i><i></i></div>
                    <div class="lcf-ws" data-lcf-ws><div class="lcf-content"><h5 data-lcf-title></h5><div class="lcf-c">Identité<u></u><u></u><u></u></div><div class="lcf-c">Événements<u></u><u></u><u></u></div><div class="lcf-c">Famille<u></u><u></u></div><div class="lcf-c">Documents<u></u><u></u></div></div></div></div>
                <div class="lcf-row lcf-pvon"><span class="muted">Voir sur :</span><div class="segmented lcf-seg" data-lcf-seg="pvpage"><button type="button" data-v="fiche">une fiche</button><button type="button" data-v="dash">le tableau de bord</button><button type="button" data-v="reg">les Réglages</button></div></div>
                <p class="muted" data-lcf-pvnote></p>
            </div></div></section>`;
    }
    /** les couleurs du moment (Preset, couleur principale, thème) pour l'aperçu et les vignettes */
    const ctxNow = () => ({...lastCtx});
    const openG = {}; // les groupes ouverts ou fermés à la main (le temps de la visite)
    function bind(box) {
        if (!box || box.dataset.lcfBound) return; box.dataset.lcfBound = '1';
        const $ = s => box.querySelector(s), field = n => box.querySelector(`[data-lcf-f="${n}"]`);
        let pv = {dark: !!lastCtx.dark, page: 'fiche'};
        const cur = () => read(Object.fromEntries(FIELDS.map(n => [n, field(n).value])));
        const draw = () => {
            const F = cur(), ctx = ctxNow();
            const card = (k, t, s) => `<button type="button" class="lcf-ch${F.kind === k ? ' is-on' : ''}" data-lcf-kind="${esc(k)}" aria-pressed="${F.kind === k}" aria-label="${esc(T('Fond : {nm}', {nm: t}))}"><span class="lcf-th"><span class="lcf-bg" data-th="${esc(k)}"></span>${k === 'photo' ? '<span class="lcf-veil"></span>' : ''}<i></i><i></i></span><b>${esc(t)}${k === 'carreaux' ? ' <span class="lcf-pill is-def">Par défaut</span>' : k === 'uni' || k.startsWith('perso:') ? '' : ' <span class="lcf-pill">Nouveau</span>'}</b><small>${esc(s)}</small></button>`;
            const mine = persoRead(), groups = [...GROUPS.map(([g, l, ks]) => [g, l, ks.map(k => KINDS.find(x => x[0] === k))]), ...(mine.length ? [['mes', 'Mes fonds', mine.map(f => ['perso:' + f.id, f.nom, T('mon fond')])]] : [])];
            $('[data-lcf-choices]').innerHTML = groups.map(([g, l, items]) => { const has = items.some(x => x[0] === F.kind), open = g in openG ? openG[g] : has, chosen = has ? items.find(x => x[0] === F.kind)[1] : '';
                return `<div class="lcf-group${open ? ' is-open' : ''}" data-lcf-g="${g}"><button type="button" class="lcf-gh" data-lcf-group="${g}" aria-expanded="${open}"><span class="lcf-arr" aria-hidden="true">${open ? '▾' : '▸'}</span> <b>${esc(l)}</b> <span class="lcf-gn">(${items.length})</span>${chosen ? ` <span class="lcf-gcur">✓ ${esc(chosen)}</span>` : ''}</button>${open ? `<div class="lcf-choices">${items.map(([k, t, s]) => card(k, t, s)).join('')}</div>` : ''}</div>`; }).join('');
            $('[data-lcf-minebar]').hidden = ro();
            box.querySelectorAll('[data-th]').forEach(el => { const b = bgOf(F, {...ctx, dark: false}, el.dataset.th, true); el.style.backgroundImage = b.img; el.style.backgroundSize = b.size; el.style.backgroundPosition = b.photo ? 'center' : '0 0'; if (b.photo) el.style.filter = 'blur(3px)'; });
            box.querySelectorAll('[data-lcf-seg="size"] button').forEach(b => b.classList.toggle('is-active', b.dataset.v === F.size));
            box.querySelectorAll('[data-lcf-seg="pvmode"] button').forEach(b => b.classList.toggle('is-active', (b.dataset.v === 'sombre') === pv.dark));
            box.querySelectorAll('[data-lcf-seg="pvpage"] button').forEach(b => b.classList.toggle('is-active', b.dataset.v === pv.page));
            const ir = $('[data-lcf-int]'); if (Number(ir.value) !== F.int) ir.value = F.int;
            $('[data-lcf-intout]').textContent = F.int <= 2 ? 'à peine visible' : F.int <= 5 ? (F.int === 4 ? 'normale (comme avant)' : 'normale') : F.int <= 8 ? 'marquée' : 'bien marquée';
            const br = $('[data-lcf-blur]'); if (Number(br.value) !== F.blur) br.value = F.blur; $('[data-lcf-blurout]').textContent = F.blur < 4 ? 'léger' : F.blur < 12 ? 'fort' : 'très fort';
            box.querySelectorAll('[data-lcf-color]').forEach(b => b.classList.toggle('is-on', b.dataset.lcfColor === F.color));
            const own = $('[data-lcf-own]'); own.closest('label').classList.toggle('is-on', HEX.test(F.color)); if (HEX.test(F.color)) own.value = F.color;
            const pr = box.querySelector('.lcf-sw.is-principale'); if (pr) pr.style.background = HEX.test(ctx.blue || '') ? ctx.blue : '#0066cc';
            const th = box.querySelector('.lcf-sw.is-theme'); if (th) { th.style.background = HEX.test(ctx.line || '') ? ctx.line : '#111'; th.disabled = !ctx.line; th.title = ctx.line ? COLORS[4][2] : 'Les traits de mon thème : choisis d’abord un thème à toi (✎ Mes thèmes)'; }
            box.querySelectorAll('[data-lcf-area]').forEach(c => { c.checked = !F.off.includes(c.dataset.lcfArea); });
            $('[data-lcf-set="photo"]').hidden = F.kind !== 'photo';
            $('[data-lcf-pname]').textContent = photo() ? '✓ une photo est choisie' : 'Pas encore de photo : fond uni en attendant.';
            $('[data-lcf-nophoto]').hidden = !photo();
            $('[data-lcf-set="size"]').classList.toggle('is-off', ['uni', 'photo', 'degrade', 'halo'].includes(F.kind));
            $('[data-lcf-set="color"]').classList.toggle('is-off', ['uni', 'photo'].includes(F.kind));
            $('[data-lcf-set="int"]').classList.toggle('is-off', F.kind === 'uni');
            // l'aperçu
            const mini = $('[data-lcf-mini]'), ws = $('[data-lcf-ws]'), on = !F.off.includes(pv.page);
            mini.classList.toggle('is-dark', pv.dark);
            const pctx = {...ctx, dark: pv.dark}, b = on ? (F.kind === 'photo' ? bgOf(F, pctx, 'photo', true) : bgOf(F, pctx)) : {img: 'none', size: 'auto'};
            ws.style.backgroundImage = b.img; ws.style.backgroundSize = b.size; ws.style.backgroundPosition = b.photo ? 'center' : '0 0';
            box.querySelectorAll('.lcf-top span').forEach(s => s.classList.toggle('on', s.dataset.p === pv.page));
            $('[data-lcf-title]').textContent = {fiche: 'Louise BORIE', dash: 'Vue d’ensemble', reg: 'Thème et couleurs'}[pv.page];
            $('[data-lcf-pvnote]').textContent = !on ? 'Cette page est décochée dans « Sur quelles pages » : fond uni ici.' : F.kind === 'uni' ? 'Fond uni : rien derrière les blocs.' : F.kind === 'photo' && !photo() ? 'Choisis une photo : en attendant, la maison de l’exemple.' : `${F.kind.startsWith('perso:') ? persoGet(F.kind)?.nom : KINDS.find(k => k[0] === F.kind)[1]} — ${pv.dark ? 'en mode sombre, le motif s’éclaircit tout seul' : 'la couleur du papier vient du Preset'}.`;
            // ce qui passe devant (validé) : on le dit au lieu de laisser croire que le choix ne marche pas
            const root = document.documentElement, prio = [];
            if (root.classList.contains('a11y-contrast')) prio.push('Accessibilité → « Contraste élevé » est activé : il met un fond uni partout, il passe devant ce réglage.');
            if (root.classList.contains('a11y-simple')) prio.push('Accessibilité → « Une chose à la fois » est activé : il met un fond uni partout, il passe devant ce réglage.');
            try { const G = window.LCNDA_DESIGNS?.read?.(); if (G?.a1?.v === 'papier') prio.push('Style des fiches « Papier ancien » : sur une fiche, son grain de papier passe devant ce fond.'); } catch (_) {}
            const pe = $('[data-lcf-prio]'); pe.hidden = !prio.length; pe.innerHTML = prio.map(esc).join('<br>');
        };
        const set = patch => { Object.entries(patch).forEach(([n, v]) => { const f = field(n); if (f) f.value = v; }); if ('bgKind' in patch) field('grid').value = patch.bgKind === 'uni' ? 'off' : 'on'; // le fond choisi décide (« grid » suit)
            const d = {...readDesign(), ...Object.fromEntries(FIELDS.map(n => [n, field(n).value]))}; apply(d, lastCtx); // tout de suite à l'écran ; le formulaire le garde (✓ Enregistré, ↶ Annuler)
            field('bgKind').dispatchEvent(new Event('change', {bubbles: true})); draw(); };
        box.addEventListener('click', e => {
            const gh = e.target.closest('[data-lcf-group]'); if (gh) { const g = gh.dataset.lcfGroup; openG[g] = gh.getAttribute('aria-expanded') !== 'true'; draw(); box.querySelector(`[data-lcf-group="${g}"]`)?.focus({preventScroll: true}); return; }
            if (e.target.closest('[data-lcf-create]')) { if (!ro()) openMaker({from: cur().kind, onUse: id => { const g = 'mes'; openG[g] = true; set({bgKind: 'perso:' + id}); }, onChange: () => { apply(readDesign(), lastCtx); draw(); }}); return; }
            const k = e.target.closest('[data-lcf-kind]'); if (k) { set({bgKind: k.dataset.lcfKind}); if (k.dataset.lcfKind === 'photo' && !photo()) $('[data-lcf-file]').click(); return; }
            const sb = e.target.closest('[data-lcf-seg] button'); if (sb) { const g = sb.parentElement.dataset.lcfSeg;
                if (g === 'size') set({bgSize: sb.dataset.v}); else { if (g === 'pvmode') pv.dark = sb.dataset.v === 'sombre'; if (g === 'pvpage') pv.page = sb.dataset.v; draw(); } return; }
            const c = e.target.closest('[data-lcf-color]'); if (c && !c.disabled) { set({bgColor: c.dataset.lcfColor}); return; }
            if (e.target.closest('[data-lcf-nophoto]')) { try { localStorage.removeItem(PHOTO_KEY); } catch (_) {} Object.assign(blurred, {src: '', url: ''}); set({}); return; }
            if (e.target.closest('[data-lcf-reset]')) set({bgKind: 'carreaux', bgSize: 'm', bgInt: '4', bgColor: 'avant', bgWhere: '', bgBlur: '10'});
        });
        $('[data-lcf-int]').addEventListener('change', e => set({bgInt: e.target.value}));
        $('[data-lcf-int]').addEventListener('input', e => { field('bgInt').value = e.target.value; draw(); });
        $('[data-lcf-blur]').addEventListener('change', e => set({bgBlur: e.target.value}));
        $('[data-lcf-own]').addEventListener('change', e => { if (HEX.test(e.target.value)) set({bgColor: e.target.value.toLowerCase()}); });
        box.addEventListener('change', e => { const a = e.target.closest('[data-lcf-area]'); if (!a) return; e.stopPropagation(); const off = [...box.querySelectorAll('[data-lcf-area]')].filter(x => !x.checked).map(x => x.dataset.lcfArea); set({bgWhere: off.join(' ')}); });
        $('[data-lcf-file]').addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!/^image\//.test(f.type)) { A().toast?.('Ce fichier n’est pas une image.', 'error'); return; }
            const img = new Image(), url = URL.createObjectURL(f);
            img.onload = () => { URL.revokeObjectURL(url); try { const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                localStorage.setItem(PHOTO_KEY, c.toDataURL('image/jpeg', .8)); } catch (_) { A().toast?.('La photo est trop lourde pour être gardée.', 'error'); return; }
                set({bgKind: 'photo'}); };
            img.onerror = () => { URL.revokeObjectURL(url); A().toast?.('Image illisible.', 'error'); }; img.src = url; });
        draw();
        box.lcfDraw = draw;
    }

    window.LCNDA_FOND = {KINDS, GROUPS, AREAS, PHOTO_KEY, PERSO_KEY, OP_MAX, SVG_MAX, read, apply, setModule, panelHtml, bind, bgOf, cleanSvg, cleanFond, persoRead, persoWrite, persoBg, tileSvg, TILES, openMaker: o => openMaker(o)};
    // le cadre, une fois la page de Thème et couleurs dessinée (et à chaque fois qu'elle se redessine)
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => { const box = document.getElementById('lc-fond'); if (!box) return;
        const form = box.closest('#design-form'); if (form) form.after(box); // un cadre à part, sous le formulaire (ses champs restent du formulaire : form="design-form")
        bind(box); });
})();
