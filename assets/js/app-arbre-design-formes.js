/* 🎨 Design des arbres ++ : les catalogues de formes (bandes, liens, cases, « sans source », fonds), leurs dessins,
 * « Mes … » (mes bandes, mes liens, mes formes, mes repères, mes fonds), la validation stricte, l'import d'un SVG
 * et les panneaux « ✎ Créer le mien » que l'éditeur (app-arbre-design.js) pose chez lui. Tâche n° 77, paquet A.
 * Chargé AVANT app-arbre-design.js ; l'éditeur l'appelle toujours avec ?. (le fichier peut manquer : il garde alors ses dessins d'avant).
 *
 * « Garder ce qu'on avait avant et ajouter le nouveau » : chaque catalogue commence par les choix d'avant, mêmes clés,
 * même dessin (old: true), puis viennent les nouveaux. OLD_KEYS les liste.
 *
 * Réglage (localStorage, donc base, sauvegarde) : 'genealogie-tree-design-mine' = {band: {}, link: {}, box: {}, ns: {}, bg: {}},
 *   chaque partie {"<id>": {name, mk, date}} ; id = /^[a-z0-9]{4,24}$/ ; on y renvoie par 'mine:<id>'.
 *
 * API FINALE : window.LCNDA_EXT.treeDesignShapes
 *  Les libellés (label) des catalogues sont des clés françaises : t(label) les traduit (tile() le fait déjà).
 *  ── Bandes ──
 *   BAND_NAMES  [{k, label, old?, names(gen) → texte}]       old : num, word, sosa ; nouveaux : roman, ordinal, lignee
 *   bandLabel(designOuBande, gen) → texte. Lit layout.band (ou la bande donnée) : names = 'preset:<k>' | '<k>' | 'custom'
 *               (custom[] : mes noms), num = none|roman|arabic|ordinal|alpha, numPos = before|after ; sans names : label (v1).
 *   BAND_DRAW   [{k, label, old?}]  old : band, stripes, label, ruler ; puis 12 nouveaux
 *   bandLook(kind, gen, mk, colors) → {css (la bande), labCss (l'étiquette), html (l'étiquette, échappée)}
 *               kind = clé | 'custom' | 'mine:<id>' ; mk = {fill, alt, border, width, opacity, text, pos, radius, pattern}
 *               colors = {color (la couleur de la bande), label (texte), years (sous-titre « vers 1932 »)}
 *  ── Liens ──
 *   LINK_SHAPES [{k, label, old?}]  old : elbow, straight, curve, bracket, none ; puis 8 nouveaux
 *   LINK_STYLES [{k, label, old?}]  old : solid, dashed, dotted (les « dash » d'avant) ; puis 8 nouveaux
 *   linkGeo(shape, x1, y1, x2, y2, opts) → d. opts {curve (0–100, 50), horiz, radius, bh}. Les formes d'avant : le même tracé qu'avant.
 *   linkMeta(shape, x1, y1, x2, y2, opts) → {d: [d…], j: [x, y]?, under?, rail?, leaf?, taper?}
 *   strokeLayers(style, color, width, mk, bg) → [{stroke, width, dash, opacity, dx, dy, cap, filter, grad, markers}]
 *   markerDefs(mk, uid, color, width) → '<defs>…</defs>' (flèche, point, losange, barre, trait à la main, dégradé)
 *   linksSvg(pairs, opts) → '<svg>…</svg>' ; pairs [[x1, y1, x2, y2]…] (enfant → parent) ; opts {shape, style, color, width,
 *               mk, bg, curve, horiz, radius, bh, w, h, uid, cls, inner (true : sans la balise svg)} ; mk = {dash: [n…], cap, start, end, junction, radius}
 *   linkCss(designOuLien) → '--td-link-color:…;--td-link-w:…;--td-link-style:…;--td-radius:…;' (liens en bordures CSS)
 *  ── Cases ──
 *   BOX_SHAPES  [{k, label, old?}]  old : rect, round, pill, cut, oval ; puis 15 nouvelles
 *   shapeOf(kind, w, h, stroke, mk, opts) → {svg, css, d, center, pad}. stroke = épaisseur du trait ;
 *               mk = {mode: corners|points|path, corners: [{t, s}×4] (hg, hd, bd, bg ; t = droit|rond|coupe|creux|encoche),
 *               points: [[x, y]…] (0–1), path: 'd' (dans 0–100 × 0–100), double, inner} ;
 *               opts {fill, line, dash, radius (forme 'round' d'avant)}. css = la version CSS seule (beaucoup de cases, gp-lite).
 *   cornerPath(x0, y0, x1, y1, corners, r) → d
 *  ── Sans source ──
 *   NS_KINDS    [{k, label, old?}]  old : dashed, outline, hatch, dot, color, fade, text ; puis 10 nouveaux
 *   nsLook(kind, color, opts, mk) → {boxCss, nameCss, svg, html} ; opts {w, h, width, opacity, text, uid} ;
 *               mk = {contour, pattern, badge, pos, text, opacity}
 *  ── Fonds ──
 *   BG_KINDS    [{k, label, old?}]  old : plain, grad, paper, grid ; puis 12 nouveaux
 *   bgAll()     → BG_KINDS + 'fond:<k>' (les fonds de l'app, LCNDA_FOND) + 'perso:<id>' (Mes fonds de l'app)
 *   bgCss(bg)   → chaîne CSS « background ». bg = {kind, c1, c2, layers: [{t: color|grad|pattern, …}], img: {media: {id, file, name}, fit, pos, opacity}}
 *   mediaUrl(media) → 'media/<fichier>' ou ''
 *  ── Mes … ──
 *   mine.list(cat) → [{id, ref: 'mine:<id>', name, mk, date}] ; mine.get(cat, id) ; mine.add(cat, name, mk) → id ('' si refusé) ;
 *   mine.remove(cat, id) → données pour défaire (ou null) ; mine.undo(données) ; mine.rename(cat, id, name) ;
 *   mine.removeUndoable(cat, id, after) / mine.addUndoable(cat, name, mk, after) → avec le toast « ↶ Annuler » de l'app.
 *   cat = band | link | box | ns | bg | linkShape (« Mes formes de liens » : la clé n'est écrite que s'il y en a au moins une)
 *  ── Ma forme de lien (✎ Créer la mienne) ──
 *   linkMeta('custom', …, {shapeMk}) / linkMeta('mine:<id>', …) : shapeMk = {from (droit|courbe|diag : le départ des parents), bar (0–100 :
 *               la barre, 0 = contre les parents, 100 = contre l'enfant), corner (carre|rond|coupe), size (0–30 px), to (droit|courbe|diag :
 *               l'arrivée à l'enfant), dot (none|dot|ring|diamond : le point de rencontre)} ; linksSvg et linkGeo prennent aussi opts.shapeMk
 *  ── Outils ──
 *   clean.color(v, allowNone), clean.id, clean.name, clean.path(d), clean.band(mk), clean.link(mk), clean.box(mk), clean.ns(mk),
 *   clean.bg(mk), clean.media(m), clean.img(i), clean.store(raw), clean.ref(cat, kind) : tout ce qui n'est pas sûr est jeté.
 *   importSvgShape(text) → {path, kept, dropped} ou null (seuls les tracés ; aplatis en M L Z dans 0–100 ; 16 Ko au plus)
 *   tile(cat, k, mk) → la petite vignette HTML d'une tuile ; cat = bandName | band | linkShape | link | box | ns | bg
 *   makers.band | link | box | ns | bg (root, mk, onChange) → {el, get(), set(mk), destroy()} ; onChange(mk nettoyé)
 *   DEFAULTS.band|link|box|ns|bg() → un mk de départ ; OLD_KEYS
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const W = window;
    const ext = W.LCNDA_EXT = W.LCNDA_EXT || {};
    const t = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const N = s => s;
    const A = () => W.LCNDA_APP || {};
    const UI = () => W.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = o => JSON.parse(JSON.stringify(o));
    const HEX = /^#[0-9a-f]{6}$/i;
    const KEY = 'genealogie-tree-design-mine';
    const CATS = ['band', 'link', 'box', 'ns', 'bg'];
    const MCATS = [...CATS, 'linkShape']; // « Mes formes de liens » (✎ Créer la mienne, tâche 77-3) : rangées à part, gardées seulement quand il y en a
    const ID_RE = /^[a-z0-9]{4,24}$/;
    const D_RE = /^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+-]+$/;
    const PATH_MAX = 16384;
    const f1 = n => Math.round(n * 10) / 10;
    const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const rgba = (h, a) => (HEX.test(h || '') ? `rgba(${hexRgb(h).join(',')},${+(+a).toFixed(3)})` : h);
    const mix = (a, b, k) => { if (!HEX.test(a || '') || !HEX.test(b || '')) return a; const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join(''); };
    const col = (v, d) => (HEX.test(v || '') ? String(v).toLowerCase() : d);
    const colv = (v, d) => (/^var\(--[a-z0-9-]+(, ?#[0-9a-f]{3,6})?\)$/i.test(String(v || '')) ? String(v) : col(v, d)); // une couleur, ou une variable du thème (le fond, clair ou sombre)
    const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && v !== '' && v !== null && typeof v !== 'boolean' ? Math.min(hi, Math.max(lo, n)) : d; };
    const pick = (v, list, d) => (list.includes(v) ? v : d);
    const cat = (list, old) => list.map(([k, label]) => (old ? {k, label, old: true} : {k, label}));
    let uidN = 0;
    const uid = p => `${p || 'tds'}${(++uidN).toString(36)}`;

    /* ═════════════ 1. Bandes des générations ═════════════ */
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
    const GENWORD = [N('Moi'), N('Parents'), N('Grands-parents'), N('Arrière-grands-parents'), N('Trisaïeux')];
    const ordinal = g => (g ? t('{n}e', {n: g + 1}) : t('1re'));
    const BAND_NAMES = [
        {k: 'num', label: N('Génération 1, 2, 3…'), old: true, names: g => t('Génération {n}', {n: g + 1})},
        {k: 'word', label: N('Parents, Grands-parents…'), old: true, names: g => (GENWORD[g] ? t(GENWORD[g]) : t('Génération {n}', {n: g + 1}))},
        {k: 'sosa', label: N('Sosa 2–3, 4–7…'), old: true, names: g => (g ? t('Sosa {a}–{b}', {a: 2 ** g, b: 2 ** (g + 1) - 1}) : 'Sosa 1')},
        {k: 'roman', label: N('Génération I, II, III'), names: g => t('Génération {n}', {n: ROMAN[g] || g + 1})},
        {k: 'ordinal', label: N('1re, 2e, 3e génération'), names: g => t('{n} génération', {n: ordinal(g)})},
        {k: 'lignee', label: N('Moi, Père et mère, Aïeux'), names: g => t([N('Moi'), N('Père et mère'), N('Aïeux')][Math.min(g, 2)])},
    ];
    const BAND_NUMS = ['none', 'roman', 'arabic', 'ordinal', 'alpha'];
    const cleanCustomName = v => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    function bandLabel(design, gen) {
        const b = design?.layout?.band || design || {}, g = Math.max(0, Math.min(40, Math.floor(Number(gen) || 0)));
        let names = String(b.names || '').replace(/^preset:/, '');
        if (!names) names = b.label || 'word';
        let txt;
        if (names === 'custom') { const c = Array.isArray(b.custom) ? b.custom : []; txt = g < c.length ? cleanCustomName(c[g]) : t('Génération {n}', {n: g + 1}); }
        else txt = (BAND_NAMES.find(x => x.k === names) || BAND_NAMES[1]).names(g);
        const n = {roman: (ROMAN[g] || g + 1) + '.', arabic: g + 1 + '.', ordinal: ordinal(g), alpha: (g < 26 ? String.fromCharCode(65 + g) : g + 1) + '.'}[pick(b.num, BAND_NUMS, 'none')];
        if (!n) return txt;
        if (!txt) return n.replace(/\.$/, '');
        return b.numPos === 'after' ? `${txt} (${n.replace(/\.$/, '')})` : `${n} ${txt}`;
    }
    const BAND_DRAW = [...cat([['band', N('Bande')], ['stripes', N('Rayures alternées')], ['label', N('Étiquette seule')], ['ruler', N('Règle avec années')]], true),
        ...cat([['pleine', N('Bande pleine')], ['alternee', N('Alternée')], ['degrade', N('Dégradé')], ['filet', N('Filet')], ['ruban', N('Ruban')], ['cartouche', N('Cartouche')],
            ['frise', N(SENS('Frise', 'frieze'))], ['pointilles', N('Pointillés')], ['regle', N('Règle + années')], ['etiquette', N('Étiquette')], ['onglet', N('Onglet vertical')], ['encadre', N('Encadrée')]])];
    const PATTERNS = ['none', 'rayures', 'points', 'quadrillage', 'lignes', 'toile', 'losanges'];
    const PATTERN_CSS = (m, c, s = 12) => ({rayures: `repeating-linear-gradient(45deg,${c} 0 1px,transparent 1px ${Math.round(s / 2)}px)`, points: `radial-gradient(${c} 1.1px,transparent 1.5px) 0 0/${s}px ${s}px`,
        quadrillage: `linear-gradient(${c} 1px,transparent 1px) 0 0/${s}px ${s}px,linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/${s}px ${s}px`, lignes: `repeating-linear-gradient(0deg,${c} 0 1px,transparent 1px ${s}px)`,
        toile: `repeating-linear-gradient(45deg,${c} 0 1px,transparent 1px ${Math.max(2, Math.round(s / 3))}px),repeating-linear-gradient(-45deg,${c} 0 1px,transparent 1px ${Math.max(2, Math.round(s / 3))}px)`,
        losanges: `linear-gradient(135deg,${c} 25%,transparent 25%) 0 0/${s}px ${s}px,linear-gradient(225deg,${c} 25%,transparent 25%) 0 0/${s}px ${s}px`}[m] || '');
    function bandLook(kind, gen, mk, colors = {}) {
        const g = Math.max(0, Math.floor(Number(gen) || 0)), c = col(colors.color, '#0066cc'), sub = colors.years ? `<span class="tds-band-yr">${esc(colors.years)}</span>` : '';
        let o;
        switch (kind) {
            // ── d'avant (le même dessin que l'aperçu d'avant) ──
            case 'band': o = {css: `background:${g % 2 ? 'rgba(0,0,0,.05)' : 'rgba(0,0,0,.02)'};border-top:1px solid rgba(0,0,0,.08);`, labCss: ''}; break;
            case 'stripes': o = {css: g % 2 ? 'background:rgba(5,93,255,.08);' : '', labCss: ''}; break;
            case 'label': o = {css: '', labCss: ''}; break;
            case 'ruler': o = {css: 'border-top:1px dashed #888;', labCss: '', ruler: true}; break;
            // ── nouveaux ──
            case 'pleine': o = {css: `background:${rgba(c, .08)};border-top:1px solid ${rgba(c, .25)};`, labCss: `color:${c};`}; break;
            case 'alternee': o = {css: g % 2 ? `background:${rgba(c, .1)};` : '', labCss: `color:${c};`}; break;
            case 'degrade': o = {css: `background:linear-gradient(90deg,${rgba(c, .2)},transparent 70%);`, labCss: `color:${c};`}; break;
            case 'filet': o = {css: `border-top:1px solid ${c};`, labCss: `color:${c};`}; break;
            case 'ruban': o = {css: '', labCss: `background:${c};color:#fff;padding:3px 14px 3px 6px;clip-path:polygon(0 0,100% 0,88% 50%,100% 100%,0 100%);`}; break;
            case 'cartouche': o = {css: '', labCss: `border:3px double ${c};color:${c};background:#fff;padding:3px 6px;margin-left:4px;`}; break;
            case 'frise': o = {css: `background:repeating-linear-gradient(135deg,${rgba(c, .35)} 0 3px,transparent 3px 7px) top/100% 5px no-repeat,${rgba(c, .04)};`, labCss: `color:${c};`}; break;
            case 'pointilles': o = {css: `border-top:2px dotted ${rgba(c, .7)};`, labCss: `color:${c};`}; break;
            case 'regle': o = {css: `border-top:1px solid ${rgba(c, .5)};background:repeating-linear-gradient(90deg,${rgba(c, .35)} 0 1px,transparent 1px 12px) top/100% 5px no-repeat;`, labCss: `color:${c};`, ruler: true}; break;
            case 'etiquette': o = {css: '', labCss: `color:${c};font-weight:700;`}; break;
            case 'onglet': o = {css: `border-left:22px solid ${rgba(c, .85)};`, labCss: 'color:#fff;writing-mode:vertical-rl;transform:rotate(180deg);margin-left:-24px;font-size:9px;max-height:100%;overflow:hidden;'}; break;
            case 'encadre': o = {css: `border:1.5px solid ${rgba(c, .6)};margin:3px;background:${rgba(c, .03)};`, labCss: `color:${c};`}; break;
            case 'custom': {
                const m = cleanBand(mk), fill = g % 2 ? m.alt : m.fill, pat = m.pattern !== 'none' ? PATTERN_CSS(m.pattern, rgba(m.border, .25)) + ',' : '';
                const jc = {left: 'flex-start', center: 'center', right: 'flex-end', top: 'flex-start', vertical: 'flex-start'}[m.pos];
                o = {css: `background:${pat}${rgba(fill, m.opacity / 100)};${m.width ? `border:${m.width}px solid ${m.border};` : ''}${m.radius ? `border-radius:${m.radius}px;margin:2px;` : ''}justify-content:${jc};${m.pos === 'top' ? 'align-items:flex-start;' : ''}`,
                    labCss: `color:${m.text};${m.pos === 'vertical' ? 'writing-mode:vertical-rl;transform:rotate(180deg);' : ''}${m.pos === 'center' || m.pos === 'right' ? 'max-width:none;' : ''}`};
                break;
            }
            default: {
                const x = String(kind || '').startsWith('mine:') ? mine.get('band', String(kind).slice(5)) : null;
                return x ? bandLook('custom', g, x.mk, colors) : bandLook('band', g, null, colors);
            }
        }
        const lab = colors.label == null ? '' : String(colors.label);
        o.html = `<span class="tds-band-lab" style="${o.labCss}">${esc(lab)}${o.ruler && sub ? `<br>${sub}` : ''}</span>`;
        delete o.ruler;
        return o;
    }

    /* ═════════════ 2. Liens ═════════════ */
    const LINK_SHAPES = [...cat([['elbow', N('Coudés (équerre)')], ['straight', N(SENS('Droits', 'straight'))], ['curve', N('Courbes')], ['bracket', N('Accolade')], ['none', N('Aucun lien')]], true),
        ...cat([['organic', N('Organique')], ['arc', N('Arc')], ['steps', N('Escalier')], ['star', N('En étoile')], ['fork', N('Fourche (Y)')], ['rail', N('Rail')], ['branches', N('Branches d’arbre')], ['chamfer', N('Coins coupés')]])];
    const LINK_STYLES = [...cat([['solid', N('Plein')], ['dashed', N('Tirets')], ['dotted', N('Pointillé')]], true),
        ...cat([['double', N('Double')], ['traitpoint', N('Trait-point')], ['ombre', N('Ombre')], ['degrade', N('Dégradé')], ['epaisfin', N('Épais-fin')], ['longs', N('Tirets longs')], ['main', N('À la main')], ['lueur', N('Lueur')]])];
    const r2 = n => Math.round(n * 100) / 100;
    /** la forme d'un lien : {d: [d…], j (point de rencontre), under, rail, leaf, taper} */
    function linkMeta(shape, x1, y1, x2, y2, o = {}) {
        const horiz = !!o.horiz, k = num(o.curve, 0, 100, 50) / 100, rad = num(o.radius, 0, 40, 0);
        // ── d'avant : exactement le tracé de linkPath (app-arbre-design.js) ──
        if (shape === 'none') return {d: []};
        if (shape === 'straight') return {d: [`M${x1} ${y1} L${x2} ${y2}`]};
        if (shape === 'curve') return {d: [!horiz ? `M${x1} ${y1} C${x1} ${y1 + (y2 - y1) * k} ${x2} ${y2 - (y2 - y1) * k} ${x2} ${y2}` : `M${x1} ${y1} C${x1 + (x2 - x1) * k} ${y1} ${x2 - (x2 - x1) * k} ${y2} ${x2} ${y2}`]};
        if (shape === 'bracket') {
            const r = Math.min(8 * k + 2, Math.abs(x2 - x1) / 2 || 1, Math.abs(y2 - y1) / 2 || 1), sy = y2 > y1 ? 1 : -1, sx = x2 > x1 ? 1 : -1;
            if (!horiz) { const m = (y1 + y2) / 2; return {d: [`M${x1} ${y1} V${m - sy * r} Q${x1} ${m} ${x1 + sx * r} ${m} H${x2 - sx * r} Q${x2} ${m} ${x2} ${m + sy * r} V${y2}`], j: [x1, m]}; }
            const m = (x1 + x2) / 2; return {d: [`M${x1} ${y1} H${m - sx * r} Q${m} ${y1} ${m} ${y1 + sy * r} V${y2 - sy * r} Q${m} ${y2} ${m + sx * r} ${y2} H${x2}`], j: [m, y1]};
        }
        const oldElbow = () => { const m = !horiz ? (y1 + y2) / 2 : (x1 + x2) / 2; return !horiz ? `M${x1} ${y1} V${m} H${x2} V${y2}` : `M${x1} ${y1} H${m} V${y2} H${x2}`; };
        // ── nouveaux : u = l'axe en travers, v = l'axe des générations (h → on retourne) ──
        const [u1, v1, u2, v2] = horiz ? [y1, x1, y2, x2] : [x1, y1, x2, y2];
        const P = (u, v) => (horiz ? `${r2(v)} ${r2(u)}` : `${r2(u)} ${r2(v)}`), J = (u, v) => (horiz ? [r2(v), r2(u)] : [r2(u), r2(v)]);
        const m = (v1 + v2) / 2, su = Math.sign(u2 - u1) || 1, sv = Math.sign(v2 - v1) || -1, dv = v2 - v1;
        const rounded = r => { r = Math.max(0, Math.min(r, Math.abs(u2 - u1) / 2, Math.abs(m - v1))); if (!r) return oldElbow();
            return `M${P(u1, v1)}L${P(u1, m - sv * r)}Q${P(u1, m)} ${P(u1 + su * r, m)}L${P(u2 - su * r, m)}Q${P(u2, m)} ${P(u2, m + sv * r)}L${P(u2, v2)}`; };
        if (shape === 'custom' || MINE_RE.test(shape || '')) {
            const x = shape === 'custom' ? null : mine.get('linkShape', String(shape).slice(5));
            if (shape !== 'custom' && !x) return {d: [rad ? rounded(rad) : oldElbow()], j: J(u1, m)};
            return ownLink(u1, v1, u2, v2, cleanLinkShape(x ? x.mk : o.shapeMk), P, J);
        }
        switch (shape) {
            case 'organic': return {d: [`M${P(u1, v1)}C${P(u1, v1 + dv * .75)} ${P(u2 + (u1 - u2) * .4, v2 - dv * .55)} ${P(u2, v2)}`]};
            case 'arc': { const sw = ((u2 < u1) !== (sv > 0)) !== horiz ? 1 : 0; return {d: [`M${P(u1, v1)}A${r2(horiz ? Math.abs(dv) || 1 : Math.abs(u2 - u1) || 1)} ${r2(horiz ? Math.abs(u2 - u1) || 1 : Math.abs(dv) || 1)} 0 0 ${sw} ${P(u2, v2)}`]}; }
            case 'steps': return {d: [`M${P(u1, v1)}L${P(u1, v1 + dv * .3)}L${P((u1 + u2) / 2, v1 + dv * .3)}L${P((u1 + u2) / 2, v1 + dv * .7)}L${P(u2, v1 + dv * .7)}L${P(u2, v2)}`]};
            case 'star': { const bh = num(o.bh, 0, 400, 0) / 2; return {d: [`M${P(u1, v1 - sv * bh)}L${P(u2, v2 + sv * bh)}`], under: true}; }
            case 'fork': return {d: [`M${P(u1, v1)}L${P(u1, v1 + dv * .35)}L${P(u2, v2)}`], j: J(u1, v1 + dv * .35)};
            case 'rail': return {d: [rounded(rad)], rail: true, j: J(u1, m)};
            case 'branches': { const mu = (u1 + u2) / 2; return {d: [`M${P(u1, v1)}C${P(u1, m)} ${P(u2, m)} ${P(u2, v2)}`], leaf: [...J(mu, m), u2 < u1 ? -35 : 35], taper: true}; }
            case 'chamfer': { const c = Math.min(8, Math.abs(u2 - u1) / 2, Math.abs(dv) / 2); return {d: [`M${P(u1, v1)}L${P(u1, m - sv * c)}L${P(u1 + su * c, m)}L${P(u2 - su * c, m)}L${P(u2, m + sv * c)}L${P(u2, v2)}`], j: J(u1, m)}; }
            default: return {d: [rad ? rounded(rad) : oldElbow()], j: J(u1, m)}; // elbow (d'avant si l'arrondi est 0)
        }
    }
    const MINE_RE = /^mine:[a-z0-9]{4,24}$/;
    /** ✎ Ma forme de lien : enfant (u1, v1) → barre (à bar % des parents vers l'enfant) → parent (u2, v2) ; chaque bout : droit (coin carré,
     *  arrondi ou coupé), en biais ou arrondi ; le point de rencontre est là où la barre touche le bout partagé (comme les coudés) */
    function ownLink(u1, v1, u2, v2, m, P, J) {
        const vb = v2 + (v1 - v2) * m.bar / 100, du = u2 - u1, half = Math.abs(du) / 2, su = Math.sign(du) || 1;
        if (!half) return {d: [`M${P(u1, v1)}L${P(u2, v2)}`], j: J(u1, vb), dot: m.dot};
        let d = `M${P(u1, v1)}`;
        // côté enfant : de (u1, v1) jusqu'à la barre
        const a1 = Math.abs(v1 - vb), s1 = Math.sign(vb - v1) || 1;
        if (m.to === 'droit') {
            const r = m.corner === 'carre' ? 0 : Math.min(m.size, a1, half);
            d += r ? `L${P(u1, vb - s1 * r)}${m.corner === 'rond' ? `Q${P(u1, vb)} ` : 'L'}${P(u1 + su * r, vb)}` : `L${P(u1, vb)}`;
        } else { const k = Math.min(a1, half); d += m.to === 'courbe' ? `Q${P(u1, vb)} ${P(u1 + su * k, vb)}` : `L${P(u1 + su * k, vb)}`; }
        // côté parents : la barre jusqu'à (u2, vb), puis jusqu'au parent
        const a2 = Math.abs(v2 - vb), s2 = Math.sign(v2 - vb) || 1;
        if (m.from === 'droit') {
            const r = m.corner === 'carre' ? 0 : Math.min(m.size, a2, half);
            d += r ? `L${P(u2 - su * r, vb)}${m.corner === 'rond' ? `Q${P(u2, vb)} ` : 'L'}${P(u2, vb + s2 * r)}L${P(u2, v2)}` : `L${P(u2, vb)}L${P(u2, v2)}`;
        } else { const k = Math.min(a2, half); d += `L${P(u2 - su * k, vb)}${m.from === 'courbe' ? `Q${P(u2, vb)} ` : 'L'}${P(u2, v2)}`; }
        return {d: [d], j: J(u1, vb), dot: m.dot};
    }
    const linkGeo = (shape, x1, y1, x2, y2, o) => linkMeta(shape, x1, y1, x2, y2, o).d.join('');
    function strokeLayers(style, color, width, mk, bg) {
        const w = num(width, 0, 20, 2), c = col(color, color && /^var\(--[a-z0-9-]+(, ?#[0-9a-f]{3,6})?\)$/i.test(color) ? color : '#080808'), b = colv(bg, '#ffffff'), R = n => r2(n);
        switch (style) {
            case 'dashed': return [{stroke: c, width: w, dash: '6 4'}];
            case 'dotted': return [{stroke: c, width: w, dash: '2 3'}];
            case 'double': return [{stroke: c, width: R(w * 3)}, {stroke: b, width: R(Math.max(.8, w * .9))}];
            case 'traitpoint': return [{stroke: c, width: w, dash: `${R(w * 5)} ${R(w * 2)} 0.1 ${R(w * 2)}`, cap: 'round'}];
            case 'ombre': return [{stroke: 'rgba(5,93,255,.38)', width: w, dx: 2.5, dy: 2.5}, {stroke: c, width: w}];
            case 'degrade': return [{stroke: c, width: R(w + .5), grad: true}];
            case 'epaisfin': return [{stroke: c, width: R(w * 1.8)}, {stroke: c, width: R(Math.max(.6, w * .45)), dx: R(w * 2.2), dy: R(w * 2.2)}];
            case 'longs': return [{stroke: c, width: w, dash: `${R(w * 7)} ${R(w * 3)}`}];
            case 'main': return [{stroke: c, width: w, filter: 'rough', cap: 'round'}];
            case 'lueur': return [{stroke: c, width: R(w * 4.5), opacity: .18, cap: 'round'}, {stroke: c, width: w}];
            case 'custom': { const m = cleanLink(mk); return [{stroke: c, width: w, dash: m.dash.length ? m.dash.map(n => R(Math.max(.1, n * w))).join(' ') : '', cap: m.cap, markers: m}]; }
            default: {
                const x = String(style || '').startsWith('mine:') ? mine.get('link', String(style).slice(5)) : null;
                return x ? strokeLayers('custom', c, w, x.mk, b) : [{stroke: c, width: w}];
            }
        }
    }
    function markerDefs(mk, id, color, width, color2) {
        const c = col(color, '#080808'), w = num(width, 0, 20, 2), s = r2(Math.max(3, w * 2.2)), u = String(id || 'tds').replace(/[^a-z0-9_-]/gi, '');
        return `<defs><marker id="${u}-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="${s}" markerHeight="${s}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`
            + `<marker id="${u}-dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="${s}" markerHeight="${s}" markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="4.5" fill="${c}"/></marker>`
            + `<marker id="${u}-diamond" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="${r2(s * 1.2)}" markerHeight="${r2(s * 1.2)}" markerUnits="userSpaceOnUse"><path d="M5 0L10 5L5 10L0 5z" fill="${c}"/></marker>`
            + `<marker id="${u}-bar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="${r2(s * 1.3)}" markerHeight="${r2(s * 1.3)}" markerUnits="userSpaceOnUse" orient="auto"><path d="M5 0V10" stroke="${c}" stroke-width="2"/></marker>`
            + `<filter id="${u}-rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter>`
            + `<linearGradient id="${u}-grad" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${col(color2, '#0066cc')}"/></linearGradient></defs>`;
    }
    function linksSvg(pairs, o = {}) {
        const id = String(o.uid || uid('tl')).replace(/[^a-z0-9_-]/gi, ''), w = num(o.width, 0, 20, 2), c = col(o.color, '#080808'), bg = colv(o.bg, '#ffffff');
        const L = strokeLayers(o.style || 'solid', c, w, o.mk, bg), m = L[0].markers || null;
        const r = m ? m.radius : num(o.radius, 0, 40, 0);
        let under = '', over = '', joints = ''; const seen = o.seen && typeof o.seen.has === 'function' && typeof o.seen.add === 'function' ? o.seen : new Set(); // o.seen : partagé entre plusieurs appels (un anneau par couple, une seule fois)
        (Array.isArray(pairs) ? pairs : []).forEach(pr => {
            const [x1, y1, x2, y2] = (pr || []).map(Number); if (![x1, y1, x2, y2].every(Number.isFinite)) return;
            const g = linkMeta(o.shape || 'elbow', x1, y1, x2, y2, {curve: o.curve, horiz: o.horiz, radius: r, bh: o.bh, shapeMk: o.shapeMk});
            g.d.forEach(d => {
                (g.rail ? [-2.2, 2.2] : [0]).forEach(off => L.forEach(l => {
                    const dx = (l.dx || 0) + off, dy = (l.dy || 0) + off, tr = dx || dy ? ` transform="translate(${dx} ${dy})"` : '';
                    const ends = l.markers ? `${l.markers.start !== 'none' ? ` marker-start="url(#${id}-${l.markers.start})"` : ''}${l.markers.end !== 'none' ? ` marker-end="url(#${id}-${l.markers.end})"` : ''}` : '';
                    const p = `<path d="${d}" fill="none" stroke="${l.grad ? `url(#${id}-grad)` : l.stroke}" stroke-width="${g.taper ? r2(l.width * 1.6) : l.width}"${l.dash ? ` stroke-dasharray="${l.dash}"` : ''}${l.cap ? ` stroke-linecap="${l.cap}"` : ''}${l.opacity ? ` opacity="${l.opacity}"` : ''}${l.filter ? ` filter="url(#${id}-${l.filter})"` : ''}${tr}${ends} stroke-linejoin="round"/>`;
                    if (g.under) under += p; else over += p;
                }));
            });
            if (g.leaf) { const [lx, ly, a] = g.leaf; over += `<ellipse cx="${lx}" cy="${r2(ly - 4)}" rx="5" ry="2.4" fill="#5f8a3a" transform="rotate(${a} ${lx} ${r2(ly - 4)})"/><ellipse cx="${r2(lx + 6)}" cy="${r2(ly + 3)}" rx="4" ry="2" fill="#7aa64f" transform="rotate(${-a} ${r2(lx + 6)} ${r2(ly + 3)})"/>`; }
            const jn = m?.junction && m.junction !== 'none' ? m.junction : g.dot || 'none'; // le point du trait, sinon celui de ma forme de lien
            if (g.j && jn !== 'none') {
                // o.joinEnd : la rencontre est au bout (x2, y2) — les calques des vrais arbres vont du <li> au centre du <ul> commun au couple
                const [jx, jy] = o.joinEnd ? (o.horiz ? [g.j[0], y2] : [x2, g.j[1]]) : g.j, key = `${r2(jx)},${r2(jy)}`; if (seen.has(key)) return; seen.add(key);
                joints += jn === 'dot' ? `<circle cx="${jx}" cy="${jy}" r="${r2(w + 1.6)}" fill="${c}"/>` : jn === 'ring' ? `<circle cx="${jx}" cy="${jy}" r="${r2(w + 2.4)}" fill="${bg}" stroke="${c}" stroke-width="${w}"/>`
                    : `<path d="M${jx} ${r2(jy - w - 3)}L${r2(jx + w + 3)} ${jy}L${jx} ${r2(jy + w + 3)}L${r2(jx - w - 3)} ${jy}z" fill="${c}"/>`;
            }
        });
        const inner = markerDefs(m, id, c, w) + under + over + joints;
        if (o.inner) return inner;
        const W0 = num(o.w, 1, 100000, 100), H0 = num(o.h, 1, 100000, 100);
        return `<svg class="${esc(o.cls || 'tds-links')}" width="${W0}" height="${H0}" viewBox="0 0 ${W0} ${H0}" aria-hidden="true">${inner}</svg>`;
    }
    function linkCss(design) {
        const L = design?.link || design || {}, style = String(L.style || L.dash || 'solid');
        let ls = {solid: 'solid', dashed: 'dashed', dotted: 'dotted', double: 'double', traitpoint: 'dashed', longs: 'dashed', main: 'solid'}[style] || 'solid';
        let radius = 0;
        const mk = style === 'custom' ? L.mk : style.startsWith('mine:') ? mine.get('link', style.slice(5))?.mk : null;
        if (mk) { const m = cleanLink(mk); ls = !m.dash.length ? 'solid' : m.dash[0] <= 1 ? 'dotted' : 'dashed'; radius = m.radius; }
        const w = num(L.width, 0, 20, 2), c = HEX.test(L.color || '') ? L.color : 'var(--ink)';
        if (!radius && (L.shape === 'curve' || L.shape === 'bracket')) radius = Math.round(4 + num(L.curve, 0, 100, 50) / 100 * 16);
        return `--td-link-color:${c};--td-link-w:${ls === 'double' ? Math.max(3, w) : w}px;--td-link-style:${ls};--td-radius:${radius}px;`;
    }

    /* ═════════════ 3. Cases ═════════════ */
    const BOX_SHAPES = [...cat([['rect', N('Rectangle')], ['round', N(SENS('Arrondi', 'rounded'))], ['pill', N('Pilule')], ['cut', N('Coins coupés')], ['oval', N('Médaillon ovale')]], true),
        ...cat([['hex', N('Hexagone')], ['octo', N('Octogone')], ['diamond', N('Losange')], ['ecusson', N('Écusson')], ['blason', N('Blason')], ['cartouche', N('Cartouche')], ['etiquette', N('Étiquette')],
            ['parchemin', N('Parchemin')], ['bulle', N('Bulle')], ['medaillon2', N('Médaillon double')], ['photo', N('Cadre photo')], ['onglet', N('Onglet')], ['ticket', N('Ticket')], ['timbre', N('Timbre')], ['chevron', N('Chevron')]])];
    const CORNER_T = ['droit', 'rond', 'coupe', 'creux', 'encoche'];
    const poly = pts => 'M' + pts.map(p => p.map(f1).join(' ')).join('L') + 'Z';
    const rrect = (x0, y0, x1, y1, r) => { r = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2)); return `M${f1(x0 + r)} ${y0}H${f1(x1 - r)}A${f1(r)} ${f1(r)} 0 0 1 ${x1} ${f1(y0 + r)}V${f1(y1 - r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(x1 - r)} ${y1}H${f1(x0 + r)}A${f1(r)} ${f1(r)} 0 0 1 ${x0} ${f1(y1 - r)}V${f1(y0 + r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(x0 + r)} ${y0}Z`; };
    const ellipse = (x0, y0, x1, y1) => { const rx = f1((x1 - x0) / 2), ry = f1((y1 - y0) / 2), cy = f1((y0 + y1) / 2); return `M${x0} ${cy}A${rx} ${ry} 0 1 1 ${x1} ${cy}A${rx} ${ry} 0 1 1 ${x0} ${cy}Z`; };
    /** coin par coin (sens des aiguilles depuis le haut gauche) ; corners = [{t, s}×4] (hg, hd, bd, bg) ou {tl, tr, br, bl} avec r commun */
    function cornerPath(x0, y0, x1, y1, corners, r = 10) {
        const lim = Math.max(0, Math.min((x1 - x0) / 2 - 1, (y1 - y0) / 2 - 1));
        const C4 = Array.isArray(corners) ? corners.slice(0, 4).map(c => ({t: pick(c?.t, CORNER_T, 'droit'), s: num(c?.s, 0, 60, r)}))
            : ['tl', 'tr', 'br', 'bl'].map(k => ({t: pick(corners?.[k], CORNER_T, 'droit'), s: r}));
        while (C4.length < 4) C4.push({t: 'droit', s: r});
        const [tl, tr, br, bl] = C4;
        const C = [{P: [x1, y0], a: [1, 0], b: [0, 1], c: tr}, {P: [x1, y1], a: [0, 1], b: [-1, 0], c: br}, {P: [x0, y1], a: [-1, 0], b: [0, -1], c: bl}, {P: [x0, y0], a: [0, -1], b: [1, 0], c: tl}];
        const pt = (P, v, k) => [f1(P[0] + v[0] * k), f1(P[1] + v[1] * k)], K = c => (c.t === 'droit' ? 0 : Math.min(lim, c.s));
        const st = pt(C[3].P, C[3].b, K(tl)); let d = `M${st[0]} ${st[1]}`;
        for (const c of C) {
            const k = K(c.c), s = pt(c.P, c.a, -k), e = pt(c.P, c.b, k); d += `L${s[0]} ${s[1]}`; if (!k) continue;
            if (c.c.t === 'rond') d += `A${k} ${k} 0 0 1 ${e[0]} ${e[1]}`; else if (c.c.t === 'creux') d += `A${k} ${k} 0 0 0 ${e[0]} ${e[1]}`; else if (c.c.t === 'coupe') d += `L${e[0]} ${e[1]}`;
            else if (c.c.t === 'encoche') { const i = [f1(s[0] + c.b[0] * k), f1(s[1] + c.b[1] * k)]; d += `L${i[0]} ${i[1]}L${e[0]} ${e[1]}`; }
        }
        return d + 'Z';
    }
    function perforate(x0, y0, x1, y1, r = 2.6, step = 9) {
        const E = [[[x0, y0], [1, 0], x1 - x0], [[x1, y0], [0, 1], y1 - y0], [[x1, y1], [-1, 0], x1 - x0], [[x0, y1], [0, -1], y1 - y0]];
        let d = `M${x0} ${y0}`;
        E.forEach(([P, v, L]) => { const n = Math.max(0, Math.floor(L / step)), m = (L - n * step) / 2; for (let i = 0; i < n; i++) { const c = m + step * (i + .5), a = [P[0] + v[0] * (c - r), P[1] + v[1] * (c - r)], b = [P[0] + v[0] * (c + r), P[1] + v[1] * (c + r)]; d += `L${f1(a[0])} ${f1(a[1])}A${r} ${r} 0 0 0 ${f1(b[0])} ${f1(b[1])}`; } d += `L${f1(P[0] + v[0] * L)} ${f1(P[1] + v[1] * L)}`; });
        return d + 'Z';
    }
    const pctPoly = (pts, w, h) => `clip-path:polygon(${pts.map(([x, y]) => `${f1(x / w * 100)}% ${f1(y / h * 100)}%`).join(',')});`;
    /** la forme d'une case : {d, deco, center, pad, polyPts (pour la version CSS), css (la version CSS seule)} */
    function geomOf(kind, w, h, s, mk, o) {
        const x0 = s, y0 = s, x1 = w - s, y1 = h - s, cx = w / 2, cy = h / 2, P = pts => ({d: poly(pts), pts});
        switch (kind) {
            // ── d'avant : les mêmes coins que radiusCss / clip-path d'avant ──
            case 'rect': return {d: poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), css: 'border-radius:0;'};
            case 'round': { const r = Math.max(4, num(o.radius, 0, 60, 10)); return {d: rrect(x0, y0, x1, y1, r), css: `border-radius:${r}px;`}; }
            case 'pill': return {d: rrect(x0, y0, x1, y1, 30), css: 'border-radius:30px;'}; // au-delà de 60 de haut, un arrondi plus grand couperait les textes
            case 'cut': return {d: poly([[x0 + 10, y0], [x1, y0], [x1, y1 - 10], [x1 - 10, y1], [x0, y1], [x0, y0 + 10]]), css: 'border-radius:0;clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);'};
            case 'oval': return {d: ellipse(x0, y0, x1, y1), center: true, css: 'border-radius:50%;text-align:center;'};
            // ── nouvelles ──
            case 'hex': return {...P([[x0 + 14, y0], [x1 - 14, y0], [x1, cy], [x1 - 14, y1], [x0 + 14, y1], [x0, cy]]), center: true, pad: '6px 16px'};
            case 'octo': { const k = 13; return {...P([[x0 + k, y0], [x1 - k, y0], [x1, y0 + k], [x1, y1 - k], [x1 - k, y1], [x0 + k, y1], [x0, y1 - k], [x0, y0 + k]]), center: true}; }
            case 'diamond': { const k = Math.min(cy - y0, 30); // une case basse : un vrai losange ; plus haute : ses côtés s'allongent, sans quoi le nom sortait de la forme
                return {...P([[cx, y0], [x1, y0 + k], [x1, y1 - k], [cx, y1], [x0, y1 - k], [x0, y0 + k]]), center: true, pad: '26px 11px', css: 'clip-path:polygon(50% 0,100% 30px,100% calc(100% - 30px),50% 100%,0 calc(100% - 30px),0 30px);text-align:center;'}; }
            case 'ecusson': return {...P([[x0, y0], [x1, y0], [x1, y1 - 14], [cx, y1], [x0, y1 - 14]]), center: true, pad: '7px 9px 15px', css: 'clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),50% 100%,0 calc(100% - 14px));text-align:center;'};
            case 'blason': return {d: `M${x0} ${y0}H${x1}V${f1(cy)}Q${x1} ${y1} ${f1(cx)} ${y1}Q${x0} ${y1} ${x0} ${f1(cy)}Z`, center: true, pad: '6px 12px 18px', css: 'border-radius:0 0 50% 50% / 0 0 60% 60%;text-align:center;'};
            case 'cartouche': { const cr = {tl: 'creux', tr: 'creux', br: 'creux', bl: 'creux'}; return {d: cornerPath(x0, y0, x1, y1, cr, 9), deco: `<path d="${cornerPath(x0 + 4, y0 + 4, x1 - 4, y1 - 4, cr, 7)}" fill="none" stroke="currentColor" stroke-width=".8" opacity=".6"/>`, center: true, css: 'border-radius:10px;text-align:center;'}; }
            case 'etiquette': return {...P([[x0, y0], [x1 - 14, y0], [x1, cy], [x1 - 14, y1], [x0, y1]]), deco: `<circle cx="${f1(x1 - 13)}" cy="${f1(cy)}" r="2.6" fill="none" stroke="currentColor" stroke-width="1"/>`, pad: '6px 20px 6px 9px'};
            case 'parchemin': return {d: `M${x0} ${y0 + 5}Q${f1(x0 + (x1 - x0) / 4)} ${y0 - 3} ${f1(cx)} ${y0 + 5}T${x1} ${y0 + 5}V${y1 - 5}Q${f1(x1 - (x1 - x0) / 4)} ${y1 + 3} ${f1(cx)} ${y1 - 5}T${x0} ${y1 - 5}Z`, center: true, pad: '12px 10px 13px', css: 'border-radius:4px;text-align:center;'};
            case 'bulle': return {d: `M${x0 + 8} ${y0}H${x1 - 8}Q${x1} ${y0} ${x1} ${y0 + 8}V${y1 - 15}Q${x1} ${y1 - 7} ${x1 - 8} ${y1 - 7}H${x0 + 30}L${x0 + 16} ${y1}L${x0 + 19} ${y1 - 7}H${x0 + 8}Q${x0} ${y1 - 7} ${x0} ${y1 - 15}V${y0 + 8}Q${x0} ${y0} ${x0 + 8} ${y0}Z`, pad: '7px 10px 15px', css: 'border-radius:8px;'};
            case 'medaillon2': return {d: ellipse(x0, y0, x1, y1), deco: `<path d="${ellipse(x0 + 4, y0 + 4, x1 - 4, y1 - 4)}" fill="none" stroke="currentColor" stroke-width="1"/>`, center: true, pad: '25px 27px', css: 'border-radius:50%;text-align:center;'};
            case 'photo': return {d: poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), deco: `<rect x="${x0 + 4}" y="${y0 + 4}" width="${f1(x1 - x0 - 8)}" height="${f1(y1 - y0 - 8)}" fill="none" stroke="currentColor" stroke-width=".8" opacity=".55"/><path d="M${x0 + 4} ${y0 + 12}L${x0 + 12} ${y0 + 4}M${x1 - 12} ${y0 + 4}L${x1 - 4} ${y0 + 12}M${x0 + 4} ${y1 - 12}L${x0 + 12} ${y1 - 4}M${x1 - 12} ${y1 - 4}L${x1 - 4} ${y1 - 12}" stroke="currentColor" stroke-width="2.4" opacity=".7"/>`, css: 'border-radius:0;'};
            case 'onglet': return {...P([[x0, y0 + 8], [x0 + 6, y0 + 8], [x0 + 12, y0], [x0 + 46, y0], [x0 + 52, y0 + 8], [x1, y0 + 8], [x1, y1], [x0, y1]]), pad: '12px 9px 5px'};
            case 'ticket': return {d: `M${x0} ${y0}H${x1}V${f1(cy - 6)}A6 6 0 0 0 ${x1} ${f1(cy + 6)}V${y1}H${x0}V${f1(cy + 6)}A6 6 0 0 0 ${x0} ${f1(cy - 6)}Z`, deco: `<path d="M${x1 - 18} ${y0 + 3}V${y1 - 3}" stroke="currentColor" stroke-dasharray="2 3" opacity=".6"/>`, pad: '6px 22px 6px 12px', css: 'border-radius:0;'};
            case 'timbre': return {d: perforate(x0 + 1, y0 + 1, x1 - 1, y1 - 1), center: true, css: 'border-radius:0;outline:1px dashed currentColor;outline-offset:-4px;text-align:center;'};
            case 'chevron': return {...P([[x0, y0], [x1 - 10, y0], [x1, cy], [x1 - 10, y1], [x0, y1], [x0 + 10, cy]]), center: true, pad: '6px 16px'};
            case 'custom': {
                const m = cleanBox(mk), mode = m.mode;
                let g;
                if (mode === 'path' && m.path) g = {d: m.path, scaled: true};
                else if (mode === 'points' && m.points.length > 2) g = P(m.points.map(([px, py]) => [x0 + (x1 - x0) * px, y0 + (y1 - y0) * py]));
                else g = {d: cornerPath(x0, y0, x1, y1, m.corners)};
                let deco = '';
                const inset = (k, sc) => (mode === 'corners' ? `d="${cornerPath(x0 + k, y0 + k, x1 - k, y1 - k, m.corners.map(c => ({t: c.t, s: Math.max(0, c.s - k)})))}"` : `d="${g.scaled ? m.path : g.d}" transform="translate(${f1(cx)} ${f1(cy)}) scale(${sc}) translate(${f1(-cx)} ${f1(-cy)})${g.scaled ? ` translate(${x0} ${y0}) scale(${r2((x1 - x0) / 100)} ${r2((y1 - y0) / 100)})` : ''}"${g.scaled ? ' vector-effect="non-scaling-stroke"' : ''}`);
                if (m.double) deco += `<path ${inset(3.5, .9)} fill="none" stroke="currentColor" stroke-width="1.2"/>`;
                if (m.inner) deco += `<path ${inset(6, .82)} fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="2 2" opacity=".7"/>`;
                const css = mode === 'corners' ? `border-radius:${m.corners.map(c => (c.t === 'rond' ? c.s : 0) + 'px').join(' ')};`
                    : mode === 'points' && m.points.length > 2 ? `clip-path:polygon(${m.points.map(([a, b]) => `${f1(a * 100)}% ${f1(b * 100)}%`).join(',')});` : 'border-radius:0;';
                return {...g, deco, center: mode !== 'corners', css: css + (mode !== 'corners' ? 'text-align:center;' : '')};
            }
            default: {
                const x = String(kind || '').startsWith('mine:') ? mine.get('box', String(kind).slice(5)) : null;
                return x ? geomOf('custom', w, h, s, x.mk, o) : geomOf('rect', w, h, s, null, o);
            }
        }
    }
    /** les formes dessinées ici, que l'arbre redessine à la vraie hauteur de chaque case (ajusteFormes, app-arbre-design.js) ; pas celles de l'utilisateur, faites pour être tendues */
    const NEUVES = new Set(BOX_SHAPES.filter(x => !x.old && !/custom|mine/.test(x.k)).map(x => x.k));
    function shapeOf(kind, w, h, stroke, mk, opts = {}) {
        const W0 = num(w, 8, 4000, 150), H0 = num(h, 8, 4000, 60), sw = num(stroke, 0, 12, 2), s = Math.max(.5, sw / 2);
        const g = geomOf(kind, W0, H0, s, mk, opts);
        const fill = HEX.test(opts.fill || '') ? opts.fill : 'var(--td-fill, var(--white, #fff))', line = HEX.test(opts.line || '') ? opts.line : 'var(--td-line, var(--ink, #080808))';
        const dash = /^[0-9. ]{1,40}$/.test(opts.dash || '') ? `stroke-dasharray:${opts.dash};` : '';
        const tr = g.scaled ? ` transform="translate(${s} ${s}) scale(${r2((W0 - 2 * s) / 100)} ${r2((H0 - 2 * s) / 100)})" vector-effect="non-scaling-stroke"` : '';
        const svg = `<svg class="td-shape"${NEUVES.has(kind) ? ` data-forme="${kind}" data-trait="${sw}"` : ''} viewBox="0 0 ${W0} ${H0}" preserveAspectRatio="none" aria-hidden="true" focusable="false" style="color:${line}"><path d="${g.d}"${tr} style="fill:${fill};stroke:${line};stroke-width:${sw};${dash}"/>${g.deco || ''}</svg>`;
        const css = g.css != null ? g.css : g.pts ? pctPoly(g.pts, W0, H0) + (g.center ? 'text-align:center;' : '') : '';
        return {svg, css, d: g.d, deco: g.deco || '', center: !!g.center, pad: g.pad || ''};
    }

    /* ═════════════ 4. « Sans source » ═════════════ */
    const NS_KINDS = [...cat([['dashed', N('Contour pointillé')], ['outline', N('Contour plein')], ['hatch', N('Hachures')], ['dot', N('Pastille')], ['color', N('Couleur de la case')], ['fade', N('Case pâlie (opacité)')], ['text', N('Texte')]], true),
        ...cat([['pli', N('Coin plié')], ['tampon', N('Tampon')], ['filigrane', N('Filigrane « ? »')], ['warn', N('Icône ⚠')], ['ondule', N('Bordure ondulée')], ['gris', N('Grisé')], ['flou', N('Flou léger')], ['croix', N('Croix discrète')], ['coin', N('Coin coloré')], ['souligne', N('Nom souligné')]])];
    const NS_POS = {hg: 'top:-7px;left:-7px', hd: 'top:-7px;right:-7px', bg: 'bottom:-7px;left:-7px', bd: 'bottom:-7px;right:-7px'};
    function nsLook(kind, color, opts = {}, mk) {
        const c = col(color, '#d6336c'), w = num(opts.w, 8, 4000, 150), h = num(opts.h, 8, 4000, 60), bw = num(opts.width, 1, 10, 3), id = String(opts.uid || uid('ns')).replace(/[^a-z0-9_-]/gi, '');
        const text = String(opts.text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 40) || t('sans source');
        const o = {boxCss: '', nameCss: '', svg: '', html: ''};
        const svgWrap = inner => `<svg class="tds-ns-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${inner}</svg>`;
        switch (kind) {
            // ── d'avant (nsCss et cardHtml d'avant) ──
            case 'dashed': o.boxCss = `outline:${bw}px dashed ${c};outline-offset:2px;`; break;
            case 'outline': o.boxCss = `outline:${bw}px solid ${c};outline-offset:2px;`; break;
            case 'hatch': o.boxCss = `background-image:repeating-linear-gradient(45deg,${c}40 0 4px,transparent 4px 9px);`; break;
            case 'color': o.boxCss = `background-color:${mix(c, '#ffffff', .82)};color:${mix(c, '#000000', .35)};`; break;
            case 'fade': o.boxCss = `opacity:${num(opts.opacity, 5, 100, 45) / 100};`; break;
            case 'dot': o.html = `<i class="td-ns-badge" style="background:${c}" title="${esc(t('Sans source'))}"></i>`; break;
            case 'text': o.html = `<small class="td-line td-ns-label" style="color:${c}">${esc(text)}</small>`; break;
            // ── nouveaux ──
            case 'pli': o.svg = svgWrap(`<path d="M${w - 16} 0L${w} 16L${w - 16} 16Z" fill="${mix(c, '#ffffff', .6)}" stroke="${c}" stroke-width="1"/><path d="M${w - 16} 0L${w} 0L${w} 16Z" fill="var(--td-bg-under, #fff)" style="fill:var(--td-bg-under, var(--white, #fff))"/>`); break;
            case 'tampon': o.html = `<span class="tds-ns-tampon" style="border-color:${c};color:${c}">${esc(t('SANS SOURCE'))}</span>`; break;
            case 'filigrane': o.html = `<span class="tds-ns-fili" style="color:${c};font-size:${Math.round(h * .9)}px">?</span>`; break;
            case 'warn': o.html = `<span class="tds-ns-badge" style="${NS_POS.hg};border-color:${c};color:${c}" title="${esc(t('Sans source'))}">⚠</span>`; break;
            case 'ondule': o.svg = svgWrap(`<defs><filter id="${id}-r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter></defs><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="${c}" stroke-width="2.5" filter="url(#${id}-r)"/>`); break;
            case 'gris': o.boxCss = 'filter:grayscale(1);opacity:.75;'; break;
            case 'flou': o.boxCss = 'filter:blur(.7px);'; break;
            case 'croix': o.svg = svgWrap(`<path d="M6 6L${w - 6} ${h - 6}M${w - 6} 6L6 ${h - 6}" stroke="${c}" stroke-width="1.4" opacity=".28"/>`); break;
            case 'coin': o.svg = svgWrap(`<path d="M0 0H18L0 18Z" fill="${c}"/>`); break;
            case 'souligne': o.nameCss = `text-decoration:underline wavy ${c};text-underline-offset:3px;`; break;
            case 'custom': {
                const m = cleanNs(mk);
                if (m.contour === 'plein') o.boxCss += `outline:${bw}px solid ${c};outline-offset:2px;`;
                if (m.contour === 'tirets') o.boxCss += `outline:${bw}px dashed ${c};outline-offset:2px;`;
                if (m.contour === 'points') o.boxCss += `outline:${bw}px dotted ${c};outline-offset:2px;`;
                let inner = '';
                if (m.contour === 'ondule') inner += `<defs><filter id="${id}-r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter></defs><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="${c}" stroke-width="2.5" filter="url(#${id}-r)"/>`;
                if (m.pattern !== 'none') {
                    const pat = {hachures: `<rect width="2.4" height="7" fill="${rgba(c, .3)}"/>`, points: `<circle cx="3.5" cy="3.5" r="1.2" fill="${rgba(c, .45)}"/>`, quadrillage: `<path d="M0 0H7M0 0V7" stroke="${rgba(c, .35)}"/>`}[m.pattern];
                    inner += `<defs><pattern id="${id}-p" width="7" height="7" patternUnits="userSpaceOnUse"${m.pattern === 'hachures' ? ' patternTransform="rotate(45)"' : ''}>${pat}</pattern></defs><rect width="${w}" height="${h}" fill="url(#${id}-p)"/>`;
                }
                if (inner) o.svg = svgWrap(inner);
                const badge = {pastille: '', warn: '⚠', q: '?', x: '✗', clip: '📎'}[m.badge];
                if (m.badge === 'pastille') o.html += `<i class="td-ns-badge" style="${NS_POS[m.pos]};background:${c}" title="${esc(t('Sans source'))}"></i>`;
                else if (badge) o.html += `<span class="tds-ns-badge" style="${NS_POS[m.pos]};border-color:${c};color:${c}" title="${esc(t('Sans source'))}">${badge}</span>`;
                if (m.text) o.html += `<small class="tds-ns-under" style="color:${c}">${esc(m.text)}</small>`;
                if (m.opacity < 100) o.boxCss += `opacity:${m.opacity / 100};`;
                break;
            }
            default: {
                const x = String(kind || '').startsWith('mine:') ? mine.get('ns', String(kind).slice(5)) : null;
                return x ? nsLook('custom', c, opts, x.mk) : nsLook('dashed', c, opts);
            }
        }
        return o;
    }

    /* ═════════════ 5. Fonds ═════════════ */
    const svgUri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
    const BG_KINDS = [...cat([['plain', N('Uni')], ['grad', N('Dégradé')], ['paper', N('Papier ancien')], ['grid', N('Quadrillage')]], true),
        ...cat([['radial', N('Dégradé rond')], ['lines', N('Cahier ligné')], ['dots', N('Points')], ['linen', N('Lin')], ['parch', N('Parchemin')], ['wood', N('Bois')], ['canvas', N('Toile')],
            ['map', N('Carte ancienne')], ['tree', N('Arbre en filigrane')], ['vignette', N('Vignettage')], ['checker', N('Damier doux')], ['stars', N('Semis d’étoiles')]])];
    /** les virgules du premier niveau seulement (hors parenthèses) */
    const splitTop = s => { const out = []; let d = 0, cur = ''; for (const ch of String(s)) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
    const FOND = () => W.LCNDA_FOND || null;
    const GRAD = () => W.LCNDA_GRAD || null; // 🌈 le moteur commun des dégradés (app-fond-degrade.js)
    function bgAll() {
        const F = FOND(), list = BG_KINDS.map(x => ({...x}));
        if (F?.KINDS) F.KINDS.filter(k => k[0] !== 'photo' && k[0] !== 'uni').forEach(([k, label]) => list.push({k: 'fond:' + k, label, group: 'fond'}));
        try { (F?.persoRead?.() || []).forEach(p => { if (ID_RE.test(p.id || '')) list.push({k: 'perso:' + p.id, label: String(p.nom || '').slice(0, 60), group: 'perso', raw: true}); }); } catch (_) {}
        return list;
    }
    function fondCss(kind, c1, c2) {
        const F = FOND(); if (!F?.bgOf) return c1;
        let b; try { b = F.bgOf({kind, size: 'm', int: 7, color: HEX.test(c2 || '') ? c2 : 'avant', off: [], blur: 0}, {dark: false}, kind); } catch (_) { b = null; }
        if (!b || !b.img || b.img === 'none') return c1;
        const imgs = splitTop(b.img), sizes = splitTop(b.size || 'auto');
        return imgs.map((im, i) => `${im} 0 0/${sizes[i] || sizes[0] || 'auto'}`).join(',') + `,${c1}`;
    }
    const mediaUrl = m => { const x = cleanMedia(m); return x ? `media/${encodeURIComponent(x.file)}` : ''; };
    function customBg(mk) {
        const m = cleanBgMk(mk), parts = [];
        m.layers.forEach(l => {
            const op = l.op / 100;
            if (l.t === 'color') parts.push(`linear-gradient(${rgba(l.c, op)},${rgba(l.c, op)})`);
            if (l.t === 'grad') parts.push(GRAD() ? GRAD().layerCss(l) : `${l.type === 'radial' ? 'radial-gradient(circle at 50% 45%' : `linear-gradient(${l.angle}deg`},${l.stops.map(([c, p]) => `${rgba(c, op)} ${p}%`).join(',')})`); // 🌈 le moteur commun des dégradés (app-fond-degrade.js) : mêmes chaînes qu'avant, + conique et opacité par couleur ; sans lui (essais isolés) : le dessin d'avant
            if (l.t === 'pattern') parts.push(PATTERN_CSS(l.m, rgba(l.c, op), l.size));
        });
        return parts.join(',') || '#ffffff';
    }
    function imgCss(img) {
        const i = cleanImg(img); if (!i) return '';
        const u = mediaUrl(i.media), pos = {center: 'center', top: 'center top', bottom: 'center bottom'}[i.pos];
        const fit = {cover: `${pos}/cover no-repeat`, contain: `${pos}/contain no-repeat`, stretch: '0 0/100% 100% no-repeat', tile: `${pos}/200px auto repeat`}[i.fit];
        const veil = r2(1 - i.opacity / 100);
        return `${veil > 0 ? `linear-gradient(rgba(255,255,255,${veil}),rgba(255,255,255,${veil})),` : ''}url("${u}") ${fit}`;
    }
    function bgCss(bg) {
        const b = bg || {}, kind = String(b.kind || 'plain'), c2 = col(b.c2, '#eef4ff'), c1 = col(b.c1, 'var(--white, #fff)'), a = k => rgba(c2, k);
        let base;
        switch (kind) {
            // ── d'avant ──
            case 'grad': base = `linear-gradient(180deg,${c1},${c2})`; break;
            case 'paper': base = `radial-gradient(circle at 30% 20%,${c1},${c2})`; break;
            case 'grid': base = `linear-gradient(${c2} 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,${c2} 1px,transparent 1px) 0 0/20px 20px,${c1}`; break;
            case 'plain': base = col(b.c1, 'transparent'); break;
            // ── nouveaux ──
            case 'radial': base = `radial-gradient(circle at 50% 40%,${c1},${c2})`; break;
            case 'lines': base = `linear-gradient(90deg,transparent 40px,rgba(220,70,70,.35) 40px 41px,transparent 41px),repeating-linear-gradient(0deg,${a(.9)} 0 1px,transparent 1px 22px),${c1}`; break;
            case 'dots': base = `radial-gradient(${a(1)} 1.3px,transparent 1.8px) 0 0/14px 14px,${c1}`; break;
            case 'linen': base = `repeating-linear-gradient(0deg,${a(.35)} 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,${a(.3)} 0 1px,transparent 1px 4px),${c1}`; break;
            case 'parch': base = `radial-gradient(ellipse at center,transparent 55%,${a(.55)} 100%),radial-gradient(circle at 70% 30%,${a(.18)},transparent 40%),${c1}`; break;
            case 'wood': base = `repeating-radial-gradient(ellipse at -30% 50%,transparent 0 9px,${a(.35)} 9px 10px),repeating-linear-gradient(90deg,${a(.12)} 0 2px,transparent 2px 40px),${c1}`; break;
            case 'canvas': base = `repeating-linear-gradient(45deg,${a(.35)} 0 1px,transparent 1px 5px),repeating-linear-gradient(-45deg,${a(.35)} 0 1px,transparent 1px 5px),${c1}`; break;
            case 'map': base = `${svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="220"><g fill="none" stroke="${c2}" stroke-width="1.2" opacity=".55"><path d="M0 150C40 120 70 160 110 130S170 70 210 90 270 60 300 80"/><path d="M0 60C30 70 60 40 90 55S150 30 180 20"/><path d="M20 220C60 190 120 200 160 180S240 200 300 170" stroke-dasharray="3 3"/></g><g transform="translate(250 175)" stroke="${c2}" fill="none" opacity=".6"><circle r="16"/><path d="M0 -22L4 0L0 22L-4 0Z" fill="${c2}"/><path d="M-22 0L0 4L22 0L0 -4Z"/></g><g stroke="${c2}" opacity=".2"><path d="M0 0V220M75 0V220M150 0V220M225 0V220M0 55H300M0 110H300M0 165H300"/></g></svg>`)} 0 0/300px 220px,${c1}`; break;
            case 'tree': base = `${svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><g fill="${c2}" opacity=".35"><path d="M190 300C192 250 186 210 170 180L182 176C194 196 198 212 200 228C204 200 214 180 236 168L242 178C220 196 212 236 214 300Z"/><circle cx="200" cy="110" r="70"/><circle cx="140" cy="140" r="48"/><circle cx="262" cy="140" r="50"/><circle cx="160" cy="80" r="40"/><circle cx="244" cy="78" r="42"/></g></svg>`)} center/contain no-repeat,${c1}`; break;
            case 'vignette': base = `radial-gradient(ellipse at center,transparent 50%,${a(.6)}),${c1}`; break;
            case 'checker': base = `conic-gradient(${a(.35)} 25%,transparent 0 50%,${a(.35)} 0 75%,transparent 0) 0 0/28px 28px,${c1}`; break;
            case 'stars': base = `${svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><g fill="${c2}" opacity=".7"><path d="M15 6l2 5 5 .4-4 3.2 1.4 5L15 16.8 10.6 19.6 12 14.6 8 11.4l5-.4z"/><circle cx="45" cy="40" r="1.6"/><circle cx="40" cy="12" r="1"/><circle cx="12" cy="45" r="1.2"/></g></svg>`)} 0 0/60px 60px,${c1}`; break;
            case 'custom': base = customBg({layers: b.layers}); break;
            default:
                if (/^fond:[a-z]{2,20}$/.test(kind)) base = fondCss(kind.slice(5), c1, c2);
                else if (/^perso:[a-z0-9]{4,24}$/.test(kind)) base = fondCss(kind, c1, c2);
                else if (/^mine:[a-z0-9]{4,24}$/.test(kind)) { const x = mine.get('bg', kind.slice(5)); base = x ? customBg(x.mk) : c1; if (x && !b.img && x.mk.img) return [imgCss(x.mk.img), base].filter(Boolean).join(','); }
                else base = col(b.c1, 'transparent');
        }
        const im = imgCss(b.img);
        return im ? `${im},${base}` : base;
    }

    /* ═════════════ 6. Validation stricte ═════════════ */
    const cleanColor = (v, allowNone = false) => (HEX.test(v || '') ? String(v).toLowerCase() : allowNone && (v === '' || v == null) ? '' : '');
    const cleanId = v => (typeof v === 'string' && ID_RE.test(v) ? v : '');
    const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const cleanPath = d => { if (typeof d !== 'string' || !d || d.length > PATH_MAX) return ''; const s = d.replace(/\s+/g, ' ').trim(); return s.length <= PATH_MAX && D_RE.test(s) && /^[Mm]/.test(s) ? s : ''; };
    const DEF = {
        band: () => ({fill: '#eaf2ff', alt: '#ffffff', border: '#0066cc', width: 1, opacity: 90, text: '#0b4f99', pos: 'left', radius: 0, pattern: 'none'}),
        link: () => ({dash: [8, 4, 2, 4], cap: 'round', start: 'none', end: 'none', junction: 'dot', radius: 8}),
        linkShape: () => ({from: 'droit', bar: 50, corner: 'rond', size: 8, to: 'droit', dot: 'dot'}),
        box: () => ({mode: 'corners', corners: [{t: 'rond', s: 10}, {t: 'coupe', s: 10}, {t: 'rond', s: 10}, {t: 'coupe', s: 10}], points: [[.08, 0], [.92, 0], [1, .5], [.92, 1], [.08, 1], [0, .5]], path: '', double: false, inner: false}),
        ns: () => ({contour: 'tirets', pattern: 'none', badge: 'warn', pos: 'hd', text: '', opacity: 100}),
        bg: () => ({layers: [{t: 'color', c: '#f7f1e3', op: 100}, {t: 'pattern', m: 'points', c: '#6b4a2b', op: 25, size: 16}], img: null}),
    };
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    function cleanBand(mk) {
        const m = obj(mk), d = DEF.band();
        return {fill: col(m.fill, d.fill), alt: col(m.alt, d.alt), border: col(m.border, d.border), width: Math.round(num(m.width, 0, 6, d.width)), opacity: Math.round(num(m.opacity, 0, 100, d.opacity)),
            text: col(m.text, d.text), pos: pick(m.pos, ['left', 'top', 'center', 'right', 'vertical'], d.pos), radius: Math.round(num(m.radius, 0, 20, d.radius)), pattern: pick(m.pattern, PATTERNS, d.pattern)};
    }
    const MARKS = ['none', 'arrow', 'dot', 'diamond', 'bar'];
    function cleanLink(mk) {
        const m = obj(mk), d = DEF.link();
        let dash = Array.isArray(m.dash) ? m.dash : typeof m.dash === 'string' ? m.dash.trim().split(/[\s,]+/) : d.dash;
        dash = dash.slice(0, 12).map(Number).filter(n => Number.isFinite(n) && n >= 0 && n <= 50).map(n => r2(n));
        if (dash.length && dash.every(n => n === 0)) dash = [];
        return {dash, cap: pick(m.cap, ['butt', 'round', 'square'], d.cap), start: pick(m.start, MARKS, d.start), end: pick(m.end, MARKS, d.end),
            junction: pick(m.junction, ['none', 'dot', 'ring', 'diamond'], d.junction), radius: Math.round(num(m.radius, 0, 20, d.radius))};
    }
    const SIDES = ['droit', 'courbe', 'diag'];
    function cleanLinkShape(mk) {
        const m = obj(mk), d = DEF.linkShape();
        return {from: pick(m.from, SIDES, d.from), bar: Math.round(num(m.bar, 0, 100, d.bar)), corner: pick(m.corner, ['carre', 'rond', 'coupe'], d.corner), size: Math.round(num(m.size, 0, 30, d.size)),
            to: pick(m.to, SIDES, d.to), dot: pick(m.dot, ['none', 'dot', 'ring', 'diamond'], d.dot)};
    }
    function cleanBox(mk) {
        const m = obj(mk), d = DEF.box();
        const corners = Array.isArray(m.corners) && m.corners.length === 4 ? m.corners.map((c, i) => ({t: pick(obj(c).t, CORNER_T, d.corners[i].t), s: Math.round(num(obj(c).s, 0, 40, 10))})) : d.corners;
        const points = Array.isArray(m.points) ? m.points.slice(0, 64).filter(p => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'number' && Number.isFinite(v))).map(([x, y]) => [r2(Math.min(1, Math.max(0, x))), r2(Math.min(1, Math.max(0, y)))]) : d.points;
        const path = cleanPath(m.path);
        return {mode: pick(m.mode, ['corners', 'points', 'path'], path ? 'path' : points.length > 2 && Array.isArray(m.points) ? 'points' : 'corners'), corners, points, path, double: m.double === true, inner: m.inner === true};
    }
    function cleanNs(mk) {
        const m = obj(mk), d = DEF.ns();
        return {contour: pick(m.contour, ['none', 'plein', 'tirets', 'points', 'ondule'], d.contour), pattern: pick(m.pattern, ['none', 'hachures', 'points', 'quadrillage'], d.pattern),
            badge: pick(m.badge, ['none', 'pastille', 'warn', 'q', 'x', 'clip'], d.badge), pos: pick(m.pos, Object.keys(NS_POS), d.pos),
            text: String(m.text ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30), opacity: Math.round(num(m.opacity, 20, 100, d.opacity))};
    }
    function cleanMedia(x) {
        const m = obj(x), id = Math.floor(Number(m.id)), file = String(m.file || '');
        if (!(id > 0) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/.test(file) || file.includes('..')) return null;
        return {id, file, name: cleanName(m.name).slice(0, 80)};
    }
    function cleanImg(x) {
        const i = obj(x), media = cleanMedia(i.media); if (!media) return null;
        return {media, fit: pick(i.fit, ['cover', 'contain', 'stretch', 'tile'], 'cover'), pos: pick(i.pos, ['center', 'top', 'bottom'], 'center'), opacity: Math.round(num(i.opacity, 5, 100, 35))};
    }
    function cleanLayer(x) {
        const l = obj(x), op = Math.round(num(l.op, 0, 100, 100));
        if (l.t === 'color') return HEX.test(l.c || '') ? {t: 'color', c: l.c.toLowerCase(), op} : null;
        if (l.t === 'pattern') return HEX.test(l.c || '') ? {t: 'pattern', m: pick(l.m, PATTERNS.slice(1), 'points'), c: l.c.toLowerCase(), op, size: Math.round(num(l.size, 6, 40, 14))} : null;
        if (l.t === 'grad') { // 🌈 la règle commune (app-fond-degrade.js) : 8 couleurs au plus, #rrggbb, [hex, pos, opacité ?], droit, rond ou conique ; sans elle (essais isolés) : la règle d'avant
            if (GRAD()) return GRAD().cleanLayer(l);
            const stops = (Array.isArray(l.stops) ? l.stops : []).slice(0, 8).filter(s => Array.isArray(s) && HEX.test(s[0] || '')).map(([c, p]) => [c.toLowerCase(), Math.round(num(p, 0, 100, 0))]);
            return stops.length >= 2 ? {t: 'grad', type: pick(l.type, ['linear', 'radial'], 'linear'), angle: Math.round(num(l.angle, 0, 360, 180)), op, stops} : null;
        }
        return null;
    }
    const cleanBgMk = mk => { const m = obj(mk); return {layers: (Array.isArray(m.layers) ? m.layers : []).slice(0, 8).map(cleanLayer).filter(Boolean), img: cleanImg(m.img)}; };
    const CLEAN_MK = {band: cleanBand, link: cleanLink, linkShape: cleanLinkShape, box: cleanBox, ns: cleanNs, bg: cleanBgMk};
    const CAT_LIST = {band: () => BAND_DRAW, link: () => LINK_STYLES, linkShape: () => LINK_SHAPES, box: () => BOX_SHAPES, ns: () => NS_KINDS, bg: () => BG_KINDS, bandName: () => BAND_NAMES};
    /** une référence de catalogue sûre : clé connue, 'custom', 'mine:<id>' (qui existe), 'fond:<k>' ou 'perso:<id>' (fonds) ; sinon '' */
    function cleanRef(c, kind) {
        const k = String(kind ?? '');
        if ((CAT_LIST[c]?.() || []).some(x => x.k === k)) return k;
        if (k === 'custom' && c !== 'bandName') return k;
        if (MCATS.includes(c) && /^mine:[a-z0-9]{4,24}$/.test(k) && mine.get(c, k.slice(5))) return k;
        if (c === 'bg' && (/^fond:[a-z]{2,20}$/.test(k) || /^perso:[a-z0-9]{4,24}$/.test(k))) return k;
        return '';
    }
    function cleanStore(raw) {
        const out = {band: {}, link: {}, box: {}, ns: {}, bg: {}}, r = obj(raw);
        MCATS.forEach(c => {
            Object.entries(obj(r[c])).slice(0, 60).forEach(([id, it]) => {
                if (!ID_RE.test(id) || id === '__proto__') return; const x = obj(it);
                (out[c] = out[c] || {})[id] = {name: cleanName(x.name) || t('Sans nom'), mk: CLEAN_MK[c](x.mk), date: typeof x.date === 'string' && /^\d{4}-\d\d-\d\d/.test(x.date) ? x.date.slice(0, 10) : ''};
            });
        });
        if (out.linkShape && !Object.keys(out.linkShape).length) delete out.linkShape;
        return out;
    }
    const clean = {color: cleanColor, id: cleanId, name: cleanName, path: cleanPath, band: cleanBand, link: cleanLink, linkShape: cleanLinkShape, box: cleanBox, ns: cleanNs, bg: cleanBgMk, media: cleanMedia, img: cleanImg, layer: cleanLayer, store: cleanStore, ref: cleanRef};

    /* ═════════════ 7. « Mes … » ═════════════ */
    let memo = {raw: undefined, val: null};
    const readStore = () => {
        let raw = null; try { raw = localStorage.getItem(KEY); } catch (_) {}
        if (raw !== memo.raw) { let v = null; try { v = JSON.parse(raw || 'null'); } catch (_) {} memo = {raw, val: cleanStore(v)}; }
        return clone(memo.val);
    };
    const writeStore = st => { try { localStorage.setItem(KEY, JSON.stringify(cleanStore(st))); return true; } catch (_) { A().toast?.(t('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); return false; } };
    const newId = st => { let id; do { id = (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).replace(/[^a-z0-9]/g, '').slice(0, 14); } while (Object.values(st).some(o => o[id])); return id; };
    const CAT_NOUN = {band: N('Mes bandes'), link: N('Mes liens'), box: N('Mes formes'), ns: N('Mes repères'), bg: N('Mes fonds'), linkShape: N('Mes formes de liens')};
    const mine = {
        KEY, CATS: MCATS, LABEL: CAT_NOUN,
        list(c) { if (!MCATS.includes(c)) return []; return Object.entries(readStore()[c] || {}).map(([id, x]) => ({id, ref: 'mine:' + id, ...x})); },
        get(c, id) { if (!MCATS.includes(c) || !ID_RE.test(String(id || ''))) return null; const x = (readStore()[c] || {})[id]; return x ? {id, ref: 'mine:' + id, ...x} : null; },
        add(c, name, mk) {
            if (!MCATS.includes(c)) return '';
            const st = readStore(); st[c] = st[c] || {}; if (Object.keys(st[c]).length >= 60) return '';
            const id = newId(st);
            st[c][id] = {name: cleanName(name) || `${t(CAT_NOUN[c])} ${Object.keys(st[c]).length + 1}`, mk: CLEAN_MK[c](mk), date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};
            return writeStore(st) ? id : '';
        },
        remove(c, id) {
            if (!MCATS.includes(c)) return null;
            const st = readStore(), keys = Object.keys(st[c] || {}), index = keys.indexOf(id); if (index < 0) return null;
            const item = st[c][id]; delete st[c][id]; writeStore(st);
            return {cat: c, id, index, item};
        },
        undo(u) {
            if (!u || !MCATS.includes(u.cat) || !ID_RE.test(u.id || '') || !u.item) return false;
            const st = readStore(), ent = Object.entries(st[u.cat] || {}).filter(([k]) => k !== u.id);
            ent.splice(Math.min(Math.max(0, u.index | 0), ent.length), 0, [u.id, u.item]); st[u.cat] = Object.fromEntries(ent);
            return writeStore(st);
        },
        rename(c, id, name) { const st = readStore(); if (!MCATS.includes(c) || !st[c]?.[id] || !cleanName(name)) return false; st[c][id].name = cleanName(name); return writeStore(st); },
        removeUndoable(c, id, after) {
            const x = mine.get(c, id); if (!x) return false;
            const msg = t('« {nm} » supprimé de « {what} ».', {nm: x.name, what: t(CAT_NOUN[c])});
            if (A().undoLocalChange) A().undoLocalChange(msg, [KEY], () => mine.remove(c, id), () => after?.());
            else { const u = mine.remove(c, id); A().toast?.(msg); void u; }
            after?.(); return true;
        },
        addUndoable(c, name, mk, after) {
            let id = '';
            const run = () => { id = mine.add(c, name, mk); };
            if (A().undoLocalChange) A().undoLocalChange(t('« {nm} » est gardé dans « {what} ».', {nm: cleanName(name) || t(CAT_NOUN[c]), what: t(CAT_NOUN[c])}), [KEY], run, () => after?.());
            else run();
            after?.(); return id;
        },
    };

    /* ═════════════ 8. Import d'un SVG (des tracés seulement) ═════════════ */
    const SVGNS = 'http://www.w3.org/2000/svg';
    /** chaque tracé est mesuré dans un SVG caché puis réécrit en points (M L Z) : aucun attribut du fichier n'est recopié */
    function importSvgShape(text) {
        if (typeof text !== 'string' || !text.trim() || text.length > 2e6 || typeof document === 'undefined') return null;
        let shapes = null, dropped = 0;
        const AP = W.LCNDA_APPARENCE;
        if (AP?.svgToShape) {
            let r = null; try { r = AP.svgToShape(text); } catch (_) { r = null; }
            if (!r || !r.ok || !r.shape?.paths?.length) return null;
            dropped = r.dropped || 0; shapes = r.shape.paths.map(p => ({d: p.d, m: Array.isArray(p.m) && p.m.length === 6 ? p.m.map(Number) : [1, 0, 0, 1, 0, 0]}));
        } else {
            let doc; try { doc = new DOMParser().parseFromString(text.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' '), 'image/svg+xml'); } catch (_) { return null; }
            const root = doc?.documentElement; if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
            shapes = [];
            root.querySelectorAll('*').forEach(el => {
                const n = el.nodeName.toLowerCase();
                if (!['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline'].includes(n)) { if (!['g', 'svg', 'title', 'desc'].includes(n)) dropped++; return; }
                if (el.closest('defs,clipPath,mask,pattern,symbol,marker')) { dropped++; return; }
                const a = {}; ['d', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'points'].forEach(k => { const v = el.getAttribute(k); if (v != null && (k === 'd' ? /^[MLHVCSQTAZmlhvcsqtaz0-9eE.,\s+-]+$/.test(v) : /^[0-9eE.,\s+-]+$/.test(v))) a[k] = v; });
                shapes.push({el: n, a, m: [1, 0, 0, 1, 0, 0]});
            });
        }
        const host = document.createElementNS(SVGNS, 'svg'); host.setAttribute('style', 'position:absolute;left:-99999px;top:0;width:10px;height:10px;visibility:hidden');
        document.body.appendChild(host);
        const rings = [];
        try {
            shapes.slice(0, 60).forEach(s => {
                let c;
                if (s.d != null) { if (!/^[MLHVCSQTAZmlhvcsqtaz0-9eE.,\s+-]+$/.test(s.d) || s.d.length > 2e5) { dropped++; return; } c = document.createElementNS(SVGNS, 'path'); c.setAttribute('d', s.d); }
                else { c = document.createElementNS(SVGNS, s.el); Object.entries(s.a).forEach(([k, v]) => c.setAttribute(k, v)); }
                host.appendChild(c);
                let len = 0; try { len = c.getTotalLength(); } catch (_) { len = 0; }
                if (len > 0 && Number.isFinite(len)) {
                    const Nn = Math.min(200, Math.max(16, Math.round(len / 3))), [a, b, cc, d, e, f] = s.m, pts = [];
                    for (let i = 0; i <= Nn; i++) { const p = c.getPointAtLength(len * i / Nn); pts.push([a * p.x + cc * p.y + e, b * p.x + d * p.y + f]); }
                    if (pts.every(p => p.every(Number.isFinite))) rings.push(pts); else dropped++;
                } else dropped++;
                c.remove();
            });
        } finally { host.remove(); }
        if (!rings.length) return null;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        rings.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
        const sw = x1 - x0, sh = y1 - y0; if (!(sw > 0) || !(sh > 0)) return null;
        // 16 Ko au plus : on prend un point sur deux, sur trois… jusqu'à ce que ça tienne
        for (let step = 1; step < 40; step++) {
            const d = rings.map(r => { const k = r.filter((_, i) => i % step === 0 || i === r.length - 1); return k.length < 3 ? '' : 'M' + k.map(([x, y]) => `${f1((x - x0) / sw * 100)} ${f1((y - y0) / sh * 100)}`).join('L') + 'Z'; }).join('');
            if (d.length <= PATH_MAX) { const path = cleanPath(d); return path ? {path, kept: rings.length, dropped} : null; }
        }
        return null;
    }

    /* ═════════════ 9. Vignettes des tuiles ═════════════ */
    const DEMO_BAND = [N('Moi'), N('Parents'), N('Grands-parents')];
    function tile(c, k, mk) {
        const key = String(k ?? '');
        switch (c) {
            case 'bandName': {
                const lines = [2, 1, 0].map(g => esc(bandLabel({names: key === 'custom' ? 'custom' : 'preset:' + key, custom: Array.isArray(mk) ? mk : [t('Moi'), t('Mes parents'), t('Mes grands-parents')]}, g))).join('<br>');
                return `<span class="tds-pv tds-pv-names">${lines}</span>`;
            }
            case 'band': return `<span class="tds-pv tds-pv-band">${[2, 1, 0].map((g, i) => { const L = bandLook(key, g, mk, {color: '#0066cc', label: t(DEMO_BAND[g])});
                return `<span class="tds-pv-row" style="top:${i * 13}px;${L.css.replace(/border-left:22px/, 'border-left:8px')}">${L.html.replace(/margin-left:-24px/, 'margin-left:-8px')}</span>`; }).join('')}</span>`;
            case 'linkShape': return `<svg class="tds-pv" viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="2" width="20" height="7" class="tds-pv-box"/><rect x="42" y="2" width="20" height="7" class="tds-pv-box"/><rect x="22" y="33" width="20" height="6" class="tds-pv-box"/>${linksSvg([[32, 33, 12, 9], [32, 33, 52, 9]], {shape: key, shapeMk: mk, style: 'solid', width: 1.6, color: '#080808', bh: 8, inner: true, mk: {junction: 'none'}})}</svg>`;
            case 'link': return `<svg class="tds-pv" viewBox="0 0 64 40" aria-hidden="true">${linksSvg([[6, 30, 58, 10]], {shape: 'curve', style: key, width: 2, color: '#080808', mk, inner: true})}</svg>`;
            case 'box': { const sh = shapeOf(key, 60, 36, 1.6, mk, {fill: '#ffffff', line: '#080808', radius: 10}); return `<span class="tds-pv tds-pv-boxw">${sh.svg}</span>`; }
            case 'ns': { const L = nsLook(key, '#d6336c', {w: 56, h: 28, text: t('sans source')}, mk);
                return `<span class="tds-pv tds-pv-nsw"><span class="tds-pv-ns" style="${L.boxCss}"><b style="${L.nameCss}">${esc(t('Rose'))}</b>${L.svg}${L.html.replace(/class="td-line td-ns-label"/, 'class="tds-ns-under"')}</span></span>`; }
            case 'bg': return `<span class="tds-pv tds-pv-bg" style="background:${esc(bgCss(key === 'custom' ? {kind: 'custom', layers: mk?.layers, img: mk?.img, c1: '#ffffff', c2: '#c8b48c'} : {kind: key, c1: '#ffffff', c2: '#c8b48c'}))}"></span>`;
            default: return '<span class="tds-pv"></span>';
        }
    }

    /* ═════════════ 10. Les panneaux « ✎ Créer le mien » ═════════════ */
    const segH = (k, v, opts) => (UI().segmented ? UI().segmented({cls: 'tds-seg', attrs: `data-tds-seg="${esc(k)}"`, items: opts.map(([x, l, title]) => ({on: String(v) === String(x), attrs: `data-v="${esc(String(x))}"`, html: esc(t(l)), title: title ? t(title) : ''}))})
        : `<span class="segmented tds-seg" role="group" data-tds-seg="${esc(k)}">${opts.map(([x, l]) => `<button type="button" data-v="${esc(String(x))}" class="${String(v) === String(x) ? 'is-active' : ''}" aria-pressed="${String(v) === String(x)}">${esc(t(l))}</button>`).join('')}</span>`);
    const row = (label, inner, k = '') => `<div class="tds-row"${k ? ` data-tds-row="${esc(k)}"` : ''}><span class="tds-lab">${esc(t(label))}</span><span class="tds-ctl">${inner}</span></div>`;
    const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
    const setP = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const tgt = ks.reduce((a, k) => a[k], o); if (tgt) tgt[last] = v; };
    /** un panneau générique : html(state) → chaîne ; les champs data-tds-cf (couleur), data-tds-rg (curseur), data-tds-seg, data-tds-txt */
    function mountMaker(kind, root, mk0, onChange, html, extra = {}) {
        if (!root || typeof root.appendChild !== 'function') return null;
        let st = CLEAN_MK[kind](mk0 && typeof mk0 === 'object' ? mk0 : DEF[kind]()), dead = false;
        const el = document.createElement('div'); el.className = `tds-maker tds-maker-${kind}`;
        root.appendChild(el);
        const emit = () => { const c = CLEAN_MK[kind](st); Object.keys(st).forEach(k => { delete st[k]; }); Object.assign(st, c); try { onChange?.(clone(st)); } catch (e) { console.warn(e); } try { extra.emitted?.(st, el); } catch (e) { console.warn(e); } };
        const paint = () => {
            if (dead) return;
            el.innerHTML = html(st);
            el.querySelectorAll('[data-tds-cf]').forEach(ph => {
                const k = ph.dataset.tdsCf, U = UI();
                if (!U.colorField) { ph.textContent = ''; return; }
                const f = U.colorField({value: getP(st, k) || '#000000', allowNone: false, compact: ph.hasAttribute('data-compact')});
                f.dataset.tdsColor = k; ph.replaceWith(f);
                f.input.addEventListener('input', () => { const v = cleanColor(f.input.value); if (!v) return; setP(st, k, v); extra.live?.(st, el); emit(); });
            });
            el.querySelectorAll('[data-tds-rg]').forEach(ph => {
                const k = ph.dataset.tdsRg, [lo, hi, step] = ph.dataset.r.split(',').map(Number), U = UI();
                const f = U.rangeField ? U.rangeField({min: lo, max: hi, step, value: getP(st, k), unit: ph.dataset.unit || '', label: ''}) : Object.assign(document.createElement('input'), {type: 'range', min: lo, max: hi, step, value: getP(st, k)});
                const inp = f.input || f; inp.setAttribute('aria-label', ph.dataset.aria || ''); inp.dataset.tdsKey = k;
                ph.replaceWith(f);
                inp.addEventListener('input', () => { setP(st, k, Number(inp.value)); emit(); });
            });
            extra.after?.(st, el, {emit, paint});
        };
        el.addEventListener('click', e => {
            const b = e.target.closest('[data-tds-seg] button[data-v]');
            if (b && el.contains(b)) {
                const k = b.closest('[data-tds-seg]').dataset.tdsSeg, old = getP(st, k); let v = b.dataset.v;
                if (typeof old === 'boolean') v = v === 'true'; else if (typeof old === 'number') v = Number(v);
                setP(st, k, v); emit(); paint(); return;
            }
            extra.click?.(e, st, {emit, paint, el});
        });
        el.addEventListener('input', e => {
            const i = e.target.closest('[data-tds-txt]'); if (!i) return;
            extra.text?.(i, st); emit();
        });
        paint();
        return {el, get: () => clone(st), set: mk => { st = CLEAN_MK[kind](mk); paint(); }, destroy: () => { dead = true; el.remove(); }};
    }
    const cf = (k, compact) => `<span data-tds-cf="${esc(k)}"${compact ? ' data-compact' : ''}></span>`;
    /** des boutons segmentés avec un petit dessin : opts = [[valeur, libellé, svg]] */
    const segI = (k, v, opts) => {
        const items = opts.map(([x, l, ico]) => ({on: String(v) === String(x), attrs: `data-v="${esc(String(x))}" title="${esc(t(l))}"`, html: `${ico || ''}<span>${esc(t(l))}</span>`}));
        return UI().segmented ? UI().segmented({cls: 'tds-seg tds-seg-ico', attrs: `data-tds-seg="${esc(k)}"`, items})
            : `<span class="segmented tds-seg tds-seg-ico" role="group" data-tds-seg="${esc(k)}">${items.map(x => `<button type="button" ${x.attrs} class="${x.on ? 'is-active' : ''}" aria-pressed="${x.on}">${x.html}</button>`).join('')}</span>`;
    };
    const ICO = inner => `<svg class="tds-ico" viewBox="0 0 28 18" aria-hidden="true" focusable="false">${inner}</svg>`;
    const icoCap = c => ICO(`<path d="M7 9H21" stroke="currentColor" stroke-width="7" stroke-linecap="${c}" opacity=".85"/><path d="M7 3V15M21 3V15" stroke="#0066cc" stroke-width="1" stroke-dasharray="1.5 1.5"/>`);
    const icoMark = (k, child) => { const x = child ? 6 : 22, dir = child ? -1 : 1;
        const mk = {arrow: `<path d="M${x} 9L${x - dir * 7} 4.5V13.5Z" fill="currentColor"/>`, dot: `<circle cx="${x}" cy="9" r="3.6" fill="currentColor"/>`, diamond: `<path d="M${x} 4.5L${x + 4.5} 9L${x} 13.5L${x - 4.5} 9Z" fill="currentColor"/>`, bar: `<path d="M${x} 3.5V14.5" stroke="currentColor" stroke-width="2.4"/>`}[k] || '';
        return ICO(`<path d="M5 9H23" stroke="currentColor" stroke-width="1.8"/>${mk}`); };
    const icoJunc = k => ICO(`<path d="M4 15V9H24V15M14 9V3" fill="none" stroke="currentColor" stroke-width="1.6"/>${{dot: '<circle cx="14" cy="9" r="3.4" fill="currentColor"/>', ring: '<circle cx="14" cy="9" r="3.4" fill="#fff" stroke="currentColor" stroke-width="1.6"/>', diamond: '<path d="M14 5L18 9L14 13L10 9Z" fill="currentColor"/>'}[k] || ''}`);
    const icoCorner = k => ICO(`<path d="${{carre: 'M5 16V4H24', rond: 'M5 16V11Q5 4 12 4H24', coupe: 'M5 16V10L11 4H24'}[k]}" fill="none" stroke="currentColor" stroke-width="2"/>`);
    const icoSide = (k, up) => { const y0 = up ? 2 : 16, y1 = up ? 12 : 6; // up : le parent en haut, la barre en dessous ; sinon : la barre en haut, l'enfant en bas
        return ICO(`<path d="${k === 'droit' ? `M8 ${y0}V${y1}H24` : k === 'diag' ? `M8 ${y0}L16 ${y1}H24` : `M8 ${y0}Q8 ${y1} 16 ${y1}H24`}" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="${up ? 0 : 14}" width="10" height="4" fill="currentColor" opacity=".35"/>`); };
    const MARK_OPTS = [['none', N('Rien')], ['arrow', N('Flèche')], ['dot', N('Rond')], ['diamond', N('Losange')], ['bar', N('Barre')]];
    const JUNC_OPTS = [['none', N('Rien')], ['dot', N('Point')], ['ring', N('Anneau')], ['diamond', N('Losange')]];
    /** les motifs tout faits du trait (en épaisseurs du trait : les mêmes nombres qu'avant, mk.dash) */
    const DASHES = [['', N('Plein')], ['8 4', N('Tirets')], ['14 5', N('Tirets longs')], ['2 3', N('Pointillés')], ['1 6', N('Points espacés')], ['12 3 2 3', N('Trait-point')], ['16 4 4 4 4 4', N('Tiret-point-point')]];
    const dashName = dash => { const ds = (dash || []).join(' '), x = DASHES.find(([v]) => v === ds); return x ? t(x[1]) : t('Motif à moi'); };
    /** le contexte de l'éditeur (épaisseur, forme, couleur du lien) : un objet ou une fonction */
    const linkCtx = ctx => { let c = {}; try { c = (typeof ctx === 'function' ? ctx() : ctx) || {}; } catch (_) { c = {}; } return {width: num(c.width, .5, 10, 2), shape: typeof c.shape === 'string' && c.shape && c.shape !== 'none' ? c.shape : 'elbow', shapeMk: c.shapeMk, style: typeof c.style === 'string' ? c.style : 'solid', mk: c.mk, color: col(c.color, '#080808')}; };
    /** longueur et espace en pixels, lus du motif (les valeurs de départ pour « Plein ») */
    const dashAB = (dash, c) => { const w = c.width, d = dash || []; return d.length ? [Math.max(1, Math.min(40, Math.round(d[0] * w))), Math.max(1, Math.min(40, Math.round((d.length > 1 ? d[1] : d[0]) * w)))] : [Math.round(8 * w), Math.round(4 * w)]; };
    /** « Longueur des traits » : tous les traits grandissent ensemble (le motif garde sa forme) ; « Espace » : tous les espaces */
    function setDash(dash, k, v) {
        v = r2(Math.max(.1, Math.min(50, v)));
        let d = (dash || []).slice(); if (!d.length) d = [8, 4];
        if (d.length % 2) d = d.concat(d);
        if (k === 'dl') { const f = d[0] > 0 ? v / d[0] : 1; d = d.map((n, i) => (i % 2 ? n : r2(Math.min(50, i === 0 ? v : n * f)))); }
        else d = d.map((n, i) => (i % 2 ? v : n));
        return d;
    }
    const PV_BOX = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#080808" stroke-width="1.5"/>`;
    /** le grand aperçu de ✎ Mon trait : un enfant et ses deux parents, avec la forme du lien choisie */
    function bigLink(m, c) {
        const pairs = [[140, 86, 60, 34], [140, 86, 220, 34]];
        return `<svg viewBox="0 0 280 110" aria-hidden="true" focusable="false">${PV_BOX(20, 10, 80, 24)}${PV_BOX(180, 10, 80, 24)}${PV_BOX(100, 86, 80, 20)}`
            + `${linksSvg(pairs, {shape: c.shape, shapeMk: c.shapeMk, style: 'custom', mk: m, width: c.width, color: c.color, bh: 22, uid: uid('tdbig'), inner: true})}</svg>`;
    }
    /** le grand aperçu de ✎ Ma forme de lien : l'arbre de bas en haut, et de gauche à droite */
    function bigShape(m, c) {
        const o = {shape: 'custom', shapeMk: m, style: c.style, mk: c.mk, width: c.width, color: c.color, bh: 22, inner: true};
        return `<figure><svg viewBox="0 0 200 110" aria-hidden="true" focusable="false">${PV_BOX(10, 8, 70, 22)}${PV_BOX(120, 8, 70, 22)}${PV_BOX(65, 82, 70, 22)}${linksSvg([[100, 82, 45, 30], [100, 82, 155, 30]], {...o, uid: uid('tdbs')})}</svg><figcaption>${esc(t('Arbre de bas en haut'))}</figcaption></figure>`
            + `<figure><svg viewBox="0 0 200 110" aria-hidden="true" focusable="false">${PV_BOX(8, 44, 58, 22)}${PV_BOX(134, 8, 58, 22)}${PV_BOX(134, 80, 58, 22)}${linksSvg([[66, 55, 134, 19], [66, 55, 134, 91]], {...o, horiz: true, uid: uid('tdbs')})}</svg><figcaption>${esc(t('De gauche à droite'))}</figcaption></figure>`;
    }
    const rg = (k, lo, hi, step, unit, aria) => `<span data-tds-rg="${esc(k)}" data-r="${lo},${hi},${step}" data-unit="${esc(unit)}" data-aria="${esc(t(aria))}"></span>`;

    const makers = {
        band: (root, mk, onChange) => mountMaker('band', root, mk, onChange, m => `<h4 class="tds-h">${esc(t('✎ Ma bande'))}</h4>`
            + row(N('Fond'), cf('fill')) + row(N('Une bande sur deux'), cf('alt')) + row(N('Bordure'), cf('border'))
            + row(N('Épaisseur'), rg('width', 0, 6, 1, 'px', N('Épaisseur'))) + row(N('Opacité du fond'), rg('opacity', 0, 100, 5, '%', N('Opacité du fond')))
            + row(N('Texte'), cf('text')) + row(N('Place du texte'), segH('pos', m.pos, [['left', N('Gauche')], ['top', N('En haut')], ['center', N('Centre')], ['right', N('Droite')], ['vertical', N('Vertical')]]))
            + row(N('Arrondi des coins'), rg('radius', 0, 20, 1, 'px', N('Arrondi des coins')))
            + row(N('Motif'), segH('pattern', m.pattern, [['none', N('Aucun')], ['rayures', N('Rayures')], ['points', N('Points')], ['quadrillage', N('Quadrillage')], ['lignes', N(SENS('Lignes', 'lines'))]]))),

        link: (root, mk, onChange, ctx) => {
            const C = () => linkCtx(ctx);
            const sync = (st, el) => {
                const big = el.querySelector('[data-tds-big]'); if (big) big.innerHTML = bigLink(st, C());
                const ds = st.dash.join(' ');
                el.querySelectorAll('[data-tds-dash]').forEach(b => { const on = b.dataset.tdsDash === ds; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
                const adv = el.querySelector('[data-tds-txt="dash"]'); if (adv && document.activeElement !== adv) adv.value = ds;
                const name = el.querySelector('[data-tds-dashname]'); if (name) name.textContent = dashName(st.dash);
                const [a, b] = dashAB(st.dash, C());
                [['dl', a], ['dg', b]].forEach(([k, v]) => { const i = el.querySelector(`[data-tds-dk="${k}"]`); if (i && document.activeElement !== i && Number(i.value) !== v) i.value = v; });
            };
            return mountMaker('link', root, mk, onChange, m => {
                const ds = m.dash.join(' ');
                return `<h4 class="tds-h">${esc(t('✎ Mon trait'))}</h4>`
                    + `<div class="tds-big" data-tds-big role="img" aria-label="${esc(t('Aperçu de mon trait'))}">${bigLink(m, C())}</div>`
                    + `<div class="tds-sec"><span class="tds-lab">${esc(t('Motif du trait'))} <small data-tds-dashname>${esc(dashName(m.dash))}</small></span>`
                    + `<div class="tds-dashes" role="group" aria-label="${esc(t('Motif du trait'))}">${DASHES.map(([v, l]) => `<button type="button" class="tds-dashbtn${ds === v ? ' is-active' : ''}" data-tds-dash="${esc(v)}" aria-pressed="${ds === v}" title="${esc(t(l))}"><svg viewBox="0 0 72 12" aria-hidden="true"><path d="M5 6H67" stroke="currentColor" stroke-width="2.4"${v ? ` stroke-dasharray="${v.split(' ').map(n => r2(Number(n) * 2.4)).join(' ')}"` : ''} stroke-linecap="${m.cap}"/></svg><span>${esc(t(l))}</span></button>`).join('')}</div></div>`
                    + row(N('Longueur des traits'), `<span data-tds-dl></span>`, 'dl') + row(N('Espace entre les traits'), `<span data-tds-dg></span>`, 'dg')
                    + `<details class="tds-adv"${DASHES.some(([v]) => v === ds) ? '' : ' open'}><summary>${esc(t('Motif avancé'))}</summary>`
                    + row(N('Motif en nombres'), `<input type="text" class="tds-dash" data-tds-txt="dash" value="${esc(ds)}" maxlength="40" inputmode="decimal" aria-label="${esc(t('Motif en nombres'))}" placeholder="8 4">`)
                    + `<p class="tds-help">${esc(t('Des nombres séparés par des espaces : trait, espace, trait, espace… comptés en épaisseurs du trait (« 8 4 » : un trait de 8 épaisseurs, un espace de 4). Vide : trait plein.'))}</p></details>`
                    + row(N('Bouts du trait'), segI('cap', m.cap, [['butt', N('Nets'), icoCap('butt')], ['round', N('Ronds'), icoCap('round')], ['square', N('Carrés'), icoCap('square')]]))
                    + row(N('Côté enfant'), segI('start', m.start, MARK_OPTS.map(([k, l]) => [k, l, icoMark(k, true)])))
                    + row(N('Côté parents'), segI('end', m.end, MARK_OPTS.map(([k, l]) => [k, l, icoMark(k, false)])))
                    + row(N('Point de rencontre'), segI('junction', m.junction, JUNC_OPTS.map(([k, l]) => [k, l, icoJunc(k)])))
                    + `<p class="tds-help">${esc(t('Le point de rencontre : là où les liens des deux parents se rejoignent.'))}</p>`
                    + row(N('Arrondi des coins'), rg('radius', 0, 20, 1, 'px', N('Arrondi des coins'))) + `<p class="tds-help">${esc(t('Pour les liens coudés : 0 = coins carrés.'))}</p>`;
            }, {
                text: (i, st) => { st.dash = i.value.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter(n => Number.isFinite(n) && n >= 0 && n <= 50).slice(0, 12); },
                click: (e, st, {emit, paint}) => { const b = e.target.closest('[data-tds-dash]'); if (!b) return; st.dash = b.dataset.tdsDash ? b.dataset.tdsDash.split(' ').map(Number) : []; emit(); paint(); },
                emitted: sync,
                after: (st, el, {emit}) => {
                    const [a, b] = dashAB(st.dash, C());
                    [['dl', a, N('Longueur des traits')], ['dg', b, N('Espace entre les traits')]].forEach(([k, v, lab]) => {
                        const ph = el.querySelector(`[data-tds-${k}]`); if (!ph) return;
                        const U = UI(), f = U.rangeField ? U.rangeField({min: 1, max: 40, step: 1, value: v, unit: 'px', label: ''}) : Object.assign(document.createElement('input'), {type: 'range', min: 1, max: 40, step: 1, value: v});
                        const inp = f.input || f; inp.dataset.tdsDk = k; inp.setAttribute('aria-label', t(lab)); ph.replaceWith(f);
                        inp.addEventListener('input', () => { st.dash = setDash(st.dash, k, Number(inp.value) / C().width); emit(); });
                    });
                },
            });
        },

        linkShape: (root, mk, onChange, ctx) => {
            const C = () => linkCtx(ctx);
            const SIDE = up => [['droit', N('Tout droit'), icoSide('droit', up)], ['courbe', N(SENS('Arrondi', 'rounded')), icoSide('courbe', up)], ['diag', N('En biais'), icoSide('diag', up)]];
            return mountMaker('linkShape', root, mk, onChange, m => `<h4 class="tds-h">${esc(t('✎ Ma forme de lien'))}</h4>`
                + `<p class="tds-help">${esc(t('Le lien part des parents, passe par une barre, puis arrive à l’enfant. Règle chaque morceau : l’aperçu change tout de suite.'))}</p>`
                + `<div class="tds-big tds-big2" data-tds-big>${bigShape(m, C())}</div>`
                + row(N('Départ des parents'), segI('from', m.from, SIDE(true)))
                + row(N('Place de la barre'), rg('bar', 0, 100, 5, '%', N('Place de la barre'))) + `<p class="tds-help">${esc(t('0 % : la barre touche les parents · 50 % : au milieu · 100 % : elle touche l’enfant.'))}</p>`
                + row(N('Coins'), segI('corner', m.corner, [['carre', N('Carrés'), icoCorner('carre')], ['rond', N('Arrondis'), icoCorner('rond')], ['coupe', N('Coupés'), icoCorner('coupe')]]))
                + (m.corner !== 'carre' ? row(N('Taille des coins'), rg('size', 0, 30, 1, 'px', N('Taille des coins'))) : '')
                + row(N('Arrivée à l’enfant'), segI('to', m.to, SIDE(false)))
                + row(N('Point de rencontre'), segI('dot', m.dot, JUNC_OPTS.map(([k, l]) => [k, l, icoJunc(k)]))), {
                emitted: (st, el) => { const big = el.querySelector('[data-tds-big]'); if (big) big.innerHTML = bigShape(st, C()); },
            });
        },

        box: (root, mk, onChange) => {
            const C_LAB = [N('Haut gauche'), N('Haut droit'), N('Bas droit'), N('Bas gauche')];
            const C_OPT = [['droit', '┐', N('droit')], ['rond', '╮', N('rond')], ['coupe', '◸', N('coupé')], ['creux', '◝', N('creux')], ['encoche', '▟', N('encoche')]];
            let info = '';
            const polySvg = m => {
                const p = m.points;
                return `<rect x="0" y="0" width="100" height="60" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="2 2"/>${Array.from({length: 9}, (_, i) => `<path d="M${(i + 1) * 10} 0V60" stroke="currentColor" stroke-opacity=".12" stroke-width=".4"/>`).join('')}`
                    + (p.length > 2 ? `<path d="${poly(p.map(([x, y]) => [x * 100, y * 60]))}" fill="rgba(0,102,204,.15)" stroke="#0066cc" stroke-width="1"/>` : '')
                    + p.map(([x, y], i) => `<circle cx="${f1(x * 100)}" cy="${f1(y * 60)}" r="3.2" class="tds-pt" data-pt="${i}"><title>${esc(t('Point {n}', {n: i + 1}))}</title></circle>`).join('');
            };
            let drag = -1, moved = false, ctlRef = null;
            const svgPt = (svg, e) => { const r = svg.getBoundingClientRect(), vb = [-6, -6, 112, 72]; const x = vb[0] + (e.clientX - r.left) / r.width * vb[2], y = vb[1] + (e.clientY - r.top) / r.height * vb[3]; return [r2(Math.max(0, Math.min(1, x / 100))), r2(Math.max(0, Math.min(1, y / 60)))]; };
            const api = mountMaker('box', root, mk, onChange, m => `<h4 class="tds-h">${esc(t('✎ Ma forme'))}</h4>`
                + row(N('Façon'), segH('mode', m.mode, [['corners', N('Coin par coin')], ['points', N('Dessiner avec des points')], ['path', N('Importer un SVG')]]))
                + (m.mode === 'corners' ? m.corners.map((c, i) => `<div class="tds-corner">${row(C_LAB[i], segH(`corners.${i}.t`, c.t, C_OPT))}${c.t !== 'droit' ? row(N('Taille'), rg(`corners.${i}.s`, 0, 40, 1, 'px', N('Taille'))) : ''}</div>`).join('')
                    + `<p class="tds-help">${esc(t('┐ droit · ╮ rond · ◸ coupé · ◝ creux · ▟ encoche'))}</p>` : '')
                + (m.mode === 'points' ? `<p class="tds-help">${esc(t('Clique pour ajouter un point, glisse un point pour le bouger, double-clic pour l’enlever.'))}</p><svg class="tds-polyed" viewBox="-6 -6 112 72" role="img" aria-label="${esc(t('Dessiner avec des points'))}">${polySvg(m)}</svg>
                    <div class="tds-btns"><button type="button" class="button small" data-tds-act="polyreset">${esc(t('↺ Hexagone de départ'))}</button><button type="button" class="button small" data-tds-act="polyclear">${esc(t('🗑 Tout effacer'))}</button></div>` : '')
                + (m.mode === 'path' ? `<p class="tds-help">${esc(t('Un dessin SVG (blason, cadre…) : seuls ses tracés sont gardés, ni texte, ni image, ni script, ni lien (16 Ko au plus).'))}</p>
                    <div class="tds-btns"><button type="button" class="button small" data-tds-act="svgpick">${esc(t('⤒ Choisir un fichier SVG…'))}</button><input type="file" accept=".svg,image/svg+xml" data-tds-file hidden></div>
                    <p class="tds-help" data-tds-svginfo>${esc(info || (m.path ? t('Un dessin est gardé.') : t('Aucun fichier.')))}</p>${m.path ? `<span class="tds-pv tds-pv-boxw tds-pv-big">${shapeOf('custom', 60, 36, 1.6, m, {fill: '#ffffff', line: '#080808'}).svg}</span>` : ''}` : '')
                + row(N('Double bordure'), segH('double', m.double, [[false, N('Non')], [true, N('Oui')]])) + row(N('Bordure intérieure'), segH('inner', m.inner, [[false, N('Non')], [true, N('Oui (pointillée)')]])), {
                click: (e, st, ctl) => {
                    ctlRef = ctl;
                    const a = e.target.closest('[data-tds-act]')?.dataset.tdsAct;
                    if (a === 'polyreset') { st.points = DEF.box().points; ctl.emit(); ctl.paint(); }
                    if (a === 'polyclear') { st.points = []; ctl.emit(); ctl.paint(); }
                    if (a === 'svgpick') ctl.el.querySelector('[data-tds-file]')?.click();
                },
                after: (st, el, ctl) => {
                    ctlRef = ctl;
                    const svg = el.querySelector('.tds-polyed');
                    if (svg) {
                        const redraw = () => { svg.innerHTML = polySvg(st); };
                        svg.addEventListener('pointerdown', e => { const c = e.target.closest('[data-pt]'); if (c) { drag = +c.dataset.pt; moved = false; try { svg.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); } });
                        svg.addEventListener('pointermove', e => { if (drag < 0) return; st.points[drag] = svgPt(svg, e); moved = true; redraw(); });
                        svg.addEventListener('pointerup', e => {
                            if (drag >= 0) { drag = -1; if (moved) ctl.emit(); return; }
                            if (!e.target.closest('[data-pt]') && st.points.length < 64) { st.points.push(svgPt(svg, e)); redraw(); ctl.emit(); }
                        });
                        svg.addEventListener('dblclick', e => { const c = e.target.closest('[data-pt]'); if (c) { st.points.splice(+c.dataset.pt, 1); redraw(); ctl.emit(); } });
                    }
                    const file = el.querySelector('[data-tds-file]');
                    file?.addEventListener('change', async () => {
                        const f = file.files?.[0]; file.value = ''; if (!f) return;
                        if (f.size > 2e6) { info = t('Fichier trop gros.'); ctl.paint(); return; }
                        const r = importSvgShape(await f.text());
                        if (!r) { info = t('Aucune forme utilisable dans ce fichier.'); ctl.paint(); return; }
                        st.path = r.path; st.mode = 'path'; info = t('Gardé : {n} tracé(s), {x} élément(s) jeté(s).', {n: r.kept, x: r.dropped}); ctl.emit(); ctl.paint();
                    });
                },
            });
            if (api) api.importSvg = text => { const r = importSvgShape(text); if (!r) return null; const st = api.get(); st.path = r.path; st.mode = 'path'; info = t('Gardé : {n} tracé(s), {x} élément(s) jeté(s).', {n: r.kept, x: r.dropped}); api.set(st); onChange?.(api.get()); return r; };
            void ctlRef;
            return api;
        },

        ns: (root, mk, onChange) => mountMaker('ns', root, mk, onChange, m => `<h4 class="tds-h">${esc(t('✎ Mon repère « sans source »'))}</h4><p class="tds-help">${esc(t('On peut tout combiner : un contour, un motif, un badge et un petit texte.'))}</p>`
            + row(N('Contour'), segH('contour', m.contour, [['none', N('Aucun')], ['plein', N('Plein')], ['tirets', N('Tirets')], ['points', N('Points')], ['ondule', N('Ondulé')]]))
            + row(N('Motif'), segH('pattern', m.pattern, [['none', N('Aucun')], ['hachures', N('Hachures')], ['points', N('Points')], ['quadrillage', N('Quadrillage')]]))
            + row(N('Badge'), segH('badge', m.badge, [['none', N('Aucun')], ['pastille', '●'], ['warn', '⚠'], ['q', '?'], ['x', '✗'], ['clip', '📎']]))
            + (m.badge !== 'none' ? row(N('Place du badge'), segH('pos', m.pos, [['hg', '↖', N('En haut à gauche')], ['hd', '↗', N('En haut à droite')], ['bg', '↙', N('En bas à gauche')], ['bd', '↘', N('En bas à droite')]])) : '')
            + row(N('Texte sous la case'), `<input type="text" class="tds-text" data-tds-txt="text" maxlength="30" value="${esc(m.text)}" aria-label="${esc(t('Texte sous la case'))}">`)
            + row(N('Opacité de la case'), rg('opacity', 20, 100, 5, '%', N('Opacité de la case'))), {
            text: (i, st) => { st.text = i.value; },
        }),

        bg: (root, mk, onChange) => {
            const LT = {color: N('■ Couleur'), grad: N('◐ Dégradé'), pattern: N('▦ Motif')};
            const layer = (l, i, n) => `<li class="tds-layer"><div class="tds-lh"><b>${esc(t(LT[l.t]))}</b><span class="tds-lbtns"><button type="button" class="button small" data-tds-layer="up:${i}" aria-label="${esc(t('Monter'))}"${i ? '' : ' disabled'}>▲</button><button type="button" class="button small" data-tds-layer="down:${i}" aria-label="${esc(t('Descendre'))}"${i < n - 1 ? '' : ' disabled'}>▼</button><button type="button" class="button small" data-tds-layer="del:${i}" aria-label="${esc(t('Supprimer'))}">🗑</button></span></div>`
                + (l.t === 'color' ? row(N('Couleur'), cf(`layers.${i}.c`)) : '')
                + (l.t === 'grad' ? row(N('Sorte'), segH(`layers.${i}.type`, l.type, [['linear', N('Droit')], ['radial', N('Rond')], ['conic', N('Conique')]])) + (l.type !== 'radial' ? row(N('Angle'), rg(`layers.${i}.angle`, 0, 360, 15, '°', N('Angle'))) : '')
                    + `<div class="tds-stops">${l.stops.map((s, j) => `<span class="tds-stop">${cf(`layers.${i}.stops.${j}.0`, true)}<input type="number" min="0" max="100" step="1" value="${s[1]}" data-unit="%" data-tds-txt="stop:${i}:${j}" aria-label="${esc(t('Position en %'))}"></span>`).join('')}${l.stops.length < 8 ? `<button type="button" class="button small" data-tds-layer="stop:${i}">${esc(t('＋ Couleur'))}</button>` : ''}</div>` : '')
                + (l.t === 'pattern' ? row(N('Motif'), segH(`layers.${i}.m`, l.m, [['points', N('Points')], ['quadrillage', N('Carreaux')], ['lignes', N(SENS('Lignes', 'lines'))], ['rayures', N('Rayures')], ['toile', N('Toile')], ['losanges', N('Losanges')]])) + row(N('Couleur'), cf(`layers.${i}.c`)) + row(N('Taille'), rg(`layers.${i}.size`, 6, 40, 1, 'px', N('Taille'))) : '')
                + row(N('Opacité'), rg(`layers.${i}.op`, 0, 100, 5, '%', N('Opacité'))) + '</li>';
            return mountMaker('bg', root, mk, onChange, m => `<h4 class="tds-h">${esc(t('✎ Mon fond'))} <small>${esc(t('en couches, la première est au-dessus'))}</small></h4>`
                + `<ul class="tds-layers">${m.layers.map((l, i) => layer(l, i, m.layers.length)).join('')}</ul>`
                + (m.layers.length < 8 ? `<div class="tds-btns"><button type="button" class="button small" data-tds-layer="add:color">${esc(t('＋ Couleur'))}</button><button type="button" class="button small" data-tds-layer="add:grad">${esc(t('＋ Dégradé'))}</button><button type="button" class="button small" data-tds-layer="add:pattern">${esc(t('＋ Motif'))}</button></div>` : '')
                + `<h4 class="tds-h">${esc(t('🖼 Mon image'))}</h4><p class="tds-help">${esc(t('Une image de tes médias, posée derrière l’arbre (seul son numéro est gardé dans le design).'))}</p>`
                + `<div class="tds-btns"><button type="button" class="button small" data-tds-act="media">${esc(t('🖼 Choisir dans mes médias'))}</button>${m.img ? `<button type="button" class="button small" data-tds-act="imgdel">${esc(t('✕ Retirer « {nm} »', {nm: m.img.media.name || t('l’image')}))}</button>` : ''}</div>`
                + (m.img ? row(N('Ajuster'), segH('img.fit', m.img.fit, [['cover', N('Couvrir')], ['contain', N('Tout voir')], ['stretch', N('Étirer')], ['tile', N('Mosaïque')]])) + row(N('Place'), segH('img.pos', m.img.pos, [['center', N('Centre')], ['top', N('Haut')], ['bottom', N('Bas')]])) + row(N('Opacité'), rg('img.opacity', 5, 100, 5, '%', N('Opacité de l’image'))) : ''), {
                text: (i, st) => { const [, a, b] = i.dataset.tdsTxt.split(':').map(Number); const s = st.layers[a]?.stops?.[b]; if (s) s[1] = Math.round(num(i.value, 0, 100, s[1])); },
                click: async (e, st, {emit, paint}) => {
                    const ly = e.target.closest('[data-tds-layer]');
                    if (ly) {
                        const [a, x] = ly.dataset.tdsLayer.split(':'), L = st.layers, i = Number(x);
                        if (a === 'add' && L.length < 8) L.unshift(x === 'color' ? {t: 'color', c: '#eaf2ff', op: 100} : x === 'grad' ? {t: 'grad', type: 'linear', angle: 180, op: 100, stops: [['#ffffff', 0], ['#cfe3c0', 100]]} : {t: 'pattern', m: 'quadrillage', c: '#0066cc', op: 20, size: 18});
                        if (a === 'del') {
                            const gone = L.splice(i, 1)[0]; emit(); paint();
                            A().undoToast ? A().undoToast(t('Couche supprimée.'), {undo: () => { st.layers.splice(i, 0, gone); emit(); paint(); }}) : A().toast?.(t('Couche supprimée.'));
                            return;
                        }
                        if (a === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
                        if (a === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
                        if (a === 'stop' && L[i]?.stops?.length < 8) L[i].stops.push(['#0066cc', 50]);
                        emit(); paint(); return;
                    }
                    const act = e.target.closest('[data-tds-act]')?.dataset.tdsAct;
                    if (act === 'imgdel') { st.img = null; emit(); paint(); }
                    if (act === 'media') {
                        const open = W.LCNDA_PICKER?.openMediaPicker || A().openMediaPicker;
                        if (!open) { A().toast?.(t('Le choix des médias n’est pas disponible.'), 'error'); return; }
                        let it = null; try { it = await open({types: ['image'], title: t('Une image pour le fond de l’arbre')}); } catch (_) { it = null; }
                        if (Array.isArray(it)) it = it[0];
                        const media = it ? cleanMedia({id: it.id, file: it.filename || it.thumbnail || '', name: it.title || ''}) : null;
                        if (it && !media) { A().toast?.(t('Cette image ne peut pas servir de fond.'), 'error'); return; }
                        if (media) { st.img = {media, fit: st.img?.fit || 'cover', pos: st.img?.pos || 'center', opacity: st.img?.opacity || 35}; emit(); paint(); }
                    }
                },
            });
        },
    };

    ext.treeDesignShapes = {
        VERSION: 1, KEY,
        BAND_NAMES, BAND_DRAW, bandLabel, bandLook,
        LINK_SHAPES, LINK_STYLES, linkGeo, linkMeta, strokeLayers, markerDefs, linksSvg, linkCss,
        BOX_SHAPES, shapeOf, cornerPath,
        NS_KINDS, nsLook,
        BG_KINDS, bgAll, bgCss, mediaUrl,
        mine, clean, importSvgShape, tile, makers,
        DEFAULTS: DEF, PATTERNS,
        OLD_KEYS: {linkShape: ['elbow', 'straight', 'curve', 'bracket', 'none'], linkStyle: ['solid', 'dashed', 'dotted'], box: ['rect', 'round', 'pill', 'cut', 'oval'],
            ns: ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], bg: ['plain', 'grad', 'paper', 'grid'], bandDraw: ['band', 'stripes', 'label', 'ruler'], bandNames: ['num', 'word', 'sosa']},
    };
})();
