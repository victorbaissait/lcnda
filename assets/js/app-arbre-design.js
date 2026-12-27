/* 🎨 Design des arbres (Graphiques) : le moteur et l'éditeur « 🎨 Créer mon design d’arbre » (tâche n° 77, WP3).
 *
 * Réglages (localStorage, donc base, sauvegarde et « 💾 Réglages enregistrés ») :
 *   'genealogie-tree-design'  : le design en cours, un objet {v: 2, name, start, layout, link, box, border, rules, fields, ns, bg, title, legend, font, fontSize, theme}
 *       v2 (les choix d'avant restent, les nouveaux s'ajoutent ; un design v1 est relu et dessiné exactement comme avant) :
 *         layout.band {on, kind (band|stripes|label|ruler, dessins de la boîte à formes, 'custom', 'mine:<id>'), names (num|word|sosa,
 *                      'preset:<k>', 'custom'), custom[5 textes], num (none|roman|arabic|ordinal|alpha), numPos (before|after), color, mk}
 *         link {shape (les 5 d'avant + ceux de la boîte à formes, 'custom' = ✎ ma forme de lien (shapeMk), 'mine:<id>' = Mes formes de liens),
 *               dash (solid|dashed|dotted, comme avant), style ('' = dash ; sinon un trait de la boîte à formes, 'custom', 'mine:<id>'), mk, shapeMk, …}
 *         box {shape (les 5 d'avant + ceux de la boîte à formes, 'custom', 'mine:<id>'), mk, …}
 *         ns {style (les 7 d'avant, relu aussi par app-graphiques.js), kind ('' = style ; sinon un dessin de la boîte, 'custom', 'mine:<id>'), mk, …}
 *         bg {kind (plain|grad|paper|grid, ceux de la boîte, 'fond:<k>' de LCNDA_FOND, 'perso:<id>', 'custom', 'mine:<id>'), c1, c2, layers, img {media, id, fit, pos, opacity}}
 *         border {width, style (solid|dashed|dotted|double|none), color, trait ('' = le style ; sinon un trait dessiné des 🖌 Cadres
 *                 (LCNDA_EXT.cadres.DRAWN) ou 'perso:<id>' = un de « Mes traits » ; inconnu ou supprimé : le style simple)}
 *         font {name, dates, title, band} : chacun {f (clé de LCNDA_FONTS, '' = comme avant), w (0 = comme avant), size (0 = comme avant), ls (centièmes d'em), case}
 *       Les dessins nouveaux viennent de window.LCNDA_EXT.treeDesignShapes (app-arbre-design-formes.js, appelé avec ?.) ; sans lui,
 *       seuls les choix d'avant sont proposés et dessinés.
 *   'genealogie-tree-design-mine' : « Mes bandes / liens / formes / repères / fonds » (tenu par la boîte à formes : mine.*)
 *   'genealogie-tree-designs' : les designs gardés, {"<id>": {name, date, design}}
 *   'genealogie-graph-marks'  : 🧷 Repères de Graphiques ; « "nosource" » = les fiches sans source sont montrées. C'est le SEUL interrupteur :
 *                               le bloc ns du design dit seulement COMMENT elles sont dessinées (dessin, couleur, critères, légende).
 *                               current().ns.on est relu de cette clé (jamais gardé dans le design ni dans un fichier). Par défaut : rien de montré.
 * Tant que 'genealogie-tree-design' n'existe pas, le design est « Comme l’application » relu depuis les anciens réglages
 * ('genealogie-tree-card-fields', 'genealogie-gender-colors', 'genealogie-designs'.a5) ; ils ne sont jamais effacés.
 * La première modification faite dans l'éditeur écrit 'genealogie-tree-design' : la reprise ne se fait donc qu'une fois.
 *
 * API stable : window.LCNDA_EXT.treeDesign (à appeler avec ?. : le fichier peut manquer)
 *   current()                    → copie du design en cours (objet ci-dessus, toujours complet et validé)
 *   cardHtml(person, ctx)        → l'intérieur d'une case : les lignes dans l'ordre et la mise en forme choisis
 *        person : une fiche de l'API (first_name, last_name, gender, birth_date, birth_year, death_…, bapt_…, buri_…, marr_…,
 *                 occupation, living_status, portrait, partners) + en option kids, src, age, labels, custom, branch,
 *                 nosource, repeat_of, birth_place, death_place. Aucun identifiant n'est jamais écrit.
 *        ctx    : {sosa, gen (0 = la personne de départ), branch ('pat'|'mat'), isRoot, nosource, repeatOf (Sosa ou {sosa, name})}
 *   cardClass(person, ctx)       → classes à ajouter à la case (td-card td-sex-m td-gen-2 td-br-pat td-ns td-ns-dashed…)
 *   cardStyle(person, ctx)       → style en ligne de la case : trait, fond, coins, largeur, marge, police, « sans source »
 *   nsStyle()                    → {on (= 🧷 Repères « Sans source »), style, color, opacity, text, width, legend, crit, cls, css} : l'aspect d'une case « sans source »
 *   linkStyle()                  → {shape, curve, width, dash, dasharray, color, bySex, male, female, colorFor(parent), path(x1, y1, x2, y2, horizontal)}
 *   applyTo(rootEl)              → pose la classe td-on et les variables --td-* sur le conteneur d'un arbre (liens CSS, fond, police)
 *   legendHtml()                 → la légende (couleurs, branches, sans source, personne de départ) ou ''
 *   titleHtml({name})            → le titre de l'arbre ou '' ({personne} remplacé par le nom donné)
 *   openEditor(opts)             → ouvre l'éditeur ; opts {tab, name, onClose} ; rend {dialog, close}
 *   onChange(fn)                 → fn(design) à chaque changement enregistré ; rend la fonction qui désabonne
 *   marksShown() / setMarks(on)  → les repères « sans source » montrés ? (la clé 'genealogie-graph-marks', la même que 🧷 Repères)
 *   followGender({male, female, unknown}) → le fond des cases suit les « Couleurs par sexe » changées dans la fenêtre des couleurs
 *   aussi : clean(raw) (validation stricte), starts(), FIELD_KEYS, previewHtml(design, width) (pour les essais)
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndDate = (t, cal) => (globalThis.LCNDA_NOMS_DATES?.formatDate && t ? globalThis.LCNDA_NOMS_DATES.formatDate(t, {calendar: cal || ''}) : (t ?? '')); // 📅 Noms et dates : sans réglage (en français), la date comme tapée
    const W = window;
    const ext = W.LCNDA_EXT = W.LCNDA_EXT || {};
    const t = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const N = s => s; // texte traduit plus tard, au moment de l'écrire (t)
    const A = () => W.LCNDA_APP || {};
    const UI = () => W.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const escA = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])); // dans un style="…" : les ' des piles de polices restent
    const clone = o => JSON.parse(JSON.stringify(o));
    const KEY = 'genealogie-tree-design', KEY_LIST = 'genealogie-tree-designs', KEY_MINE = 'genealogie-tree-design-mine', VER = 2;
    /** la boîte à formes (paquet A) : toujours appelée avec ?. ; sans elle, les choix d'avant seulement */
    const SH = () => W.LCNDA_EXT?.treeDesignShapes || null;
    const shTry = (fn, d = null) => { try { const v = fn(); return v === undefined || v === null ? d : v; } catch (e) { console.error(e); return d; } };
    /** [{k, label}] ou [[k, label]] → [{k, label}] */
    const listOf = l => (Array.isArray(l) ? l : []).map(x => (Array.isArray(x) ? {k: String(x[0] ?? ''), label: String(x[1] ?? x[0] ?? '')} : x && typeof x === 'object' ? {k: String(x.k ?? x.key ?? ''), label: String(x.label ?? x.k ?? ''), names: x.names} : null)).filter(x => x && /^[\w:-]{1,40}$/.test(x.k));
    /* les choix d'avant (toujours proposés, en premier, avec le même dessin) */
    const OLD = {
        linkShape: ['elbow', 'straight', 'curve', 'bracket', 'none'], linkStyle: ['solid', 'dashed', 'dotted'], box: ['rect', 'round', 'pill', 'cut', 'oval'],
        ns: ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], bg: ['plain', 'grad', 'paper', 'grid'], band: ['band', 'stripes', 'label', 'ruler'], names: ['num', 'word', 'sosa'],
    };
    const SH_LIST = {linkShape: 'LINK_SHAPES', linkStyle: 'LINK_STYLES', box: 'BOX_SHAPES', ns: 'NS_KINDS', bg: 'BG_KINDS', band: 'BAND_DRAW'};
    const MINE_CAT = {band: 'band', linkStyle: 'link', linkShape: 'linkShape', box: 'box', ns: 'ns', bg: 'bg'}; // la catégorie de « Mes … »
    const MK_PATH = {band: 'layout.band.mk', linkStyle: 'link.mk', linkShape: 'link.shapeMk', box: 'box.mk', ns: 'ns.mk'}; // où vont les réglages de « ✎ Créer »
    const MINE_RE = /^mine:([a-z0-9]{4,24})$/;
    /** les nouveaux choix d'une catégorie (sans ceux d'avant) */
    const newOf = cat => {
        if (cat === 'names') return listOf(SH()?.BAND_NAMES).filter(x => !OLD.names.includes(x.k)).map(x => ({...x, k: 'preset:' + x.k, pk: x.k}));
        return listOf(SH()?.[SH_LIST[cat]]).filter(x => !OLD[cat].includes(x.k) && x.k !== 'custom' && !x.k.startsWith('mine:'));
    };
    const fondKinds = () => (Array.isArray(W.LCNDA_FOND?.KINDS) ? W.LCNDA_FOND.KINDS : []).map(x => (Array.isArray(x) ? x[0] : x?.k ?? x?.id ?? x)).filter(k => typeof k === 'string' && /^[a-z0-9_-]{1,40}$/i.test(k));
    /** une valeur de choix acceptée ? (celles d'avant, celles de la boîte à formes, « Mes … », 'custom', fonds de l'app) */
    function kindOk(cat, v) {
        if (typeof v !== 'string' || !v) return false;
        if (OLD[cat].includes(v)) return true;
        if (cat === 'names' && v === 'custom') return true; // ✎ Mes propres noms : dessinés ici, même sans la boîte à formes
        if (!SH()) return false;
        if (cat === 'names') return newOf('names').some(x => x.k === v);
        if (MINE_CAT[cat] && (v === 'custom' || MINE_RE.test(v))) return true;
        if (cat === 'bg' && (/^fond:[a-z0-9_-]{1,40}$/i.test(v) || /^perso:[a-z0-9_-]{1,40}$/i.test(v))) return true;
        return newOf(cat).some(x => x.k === v);
    }
    /** un choix nouveau à dessiner par la boîte à formes (sinon : le dessin d'avant) */
    const isNew = (cat, v) => !!v && !OLD[cat].includes(v) && kindOk(cat, v);
    const OLD_FIELDS = 'genealogie-tree-card-fields', OLD_GENDER = 'genealogie-gender-colors', OLD_DESIGNS = 'genealogie-designs', OLD_PORTRAITS = 'genealogie-portraits';
    const HEX = /^#[0-9a-f]{6}$/i;
    const MARKS = 'genealogie-graph-marks'; // 🧷 Repères (Graphiques) : le seul interrupteur des repères « sans source »
    const marksRaw = () => { try { return localStorage.getItem(MARKS); } catch (_) { return null; } };
    const marksShown = () => { const r = marksRaw(); if (r == null || r === '') return false; try { return JSON.parse(r) === 'nosource'; } catch (_) { return r === 'nosource'; } };
    const readJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
    const toast = (m, k) => A().toast?.(m, k);

    /* ── les données possibles d'une case (ordre de départ, libellé, groupe) ── */
    const FIELD_DEFS = [
        ['first', N('Prénom(s)')], ['last', N(SENS('Nom', 'surname'))], ['custom', N('Surnom (champ à moi)')], ['sexSym', N('Sexe (♂ ♀)')], ['photo', N('Photo')], ['sosa', N('Numéro Sosa')],
        ['years', N('Années (1901–1975)')], ['birth', N('Naissance')], ['bplace', N('Lieu de naissance')], ['bapt', N('Baptême')], ['death', N('Décès')], ['dplace', N('Lieu de décès')],
        ['buri', N('Sépulture')], ['age', N('Âge au décès')], ['marr', N('Mariage')], ['partners', N('Conjoints')], ['job', N('Métier')], ['kids', N('Nombre d’enfants')],
        ['status', N('Statut (vivant, défunt, à vérifier)')], ['tags', N('Étiquettes')], ['src', N('Nombre de sources')],
    ];
    const FIELD_KEYS = FIELD_DEFS.map(d => d[0]);
    const FIELD_LABEL = Object.fromEntries(FIELD_DEFS);
    const DATE_KEYS = new Set(['years', 'birth', 'death', 'bapt', 'buri', 'marr']);
    const mkField = (k, on, o = {}) => ({k, on, size: 100, bold: false, italic: false, color: '', inline: false, abbr: 'sym', date: 'asis', cond: 'filled', ...o});
    const withRest = list => { const have = new Set(list.map(f => f.k)); return [...list, ...FIELD_KEYS.filter(k => !have.has(k)).map(k => mkField(k, false))]; };
    const CONTENT = {
        mini: () => [mkField('first', true, {bold: true}), mkField('last', true, {bold: true, inline: true})],
        classic: () => [mkField('first', true, {bold: true}), mkField('last', true, {bold: true, inline: true}), mkField('years', true, {size: 85, color: '#555555', date: 'year'}), mkField('job', true, {italic: true, size: 85})],
        full: () => [mkField('photo', true), mkField('sosa', true, {size: 80, color: '#0066cc', bold: true}), mkField('first', true), mkField('last', true, {bold: true, inline: true}), mkField('custom', true, {italic: true, size: 85}),
            mkField('birth', true, {size: 85, date: 'full'}), mkField('bplace', true, {size: 85, inline: true, abbr: 'word'}), mkField('death', true, {size: 85, date: 'full'}), mkField('dplace', true, {size: 85, inline: true, abbr: 'word'}),
            mkField('age', true, {size: 80}), mkField('job', true, {italic: true, size: 85}), mkField('kids', true, {size: 80}), mkField('src', true, {size: 80, cond: 'always'})],
        print: () => [mkField('last', true, {bold: true, size: 110}), mkField('first', true), mkField('birth', true, {size: 85, date: 'year'}), mkField('death', true, {size: 85, date: 'year', inline: true})],
        lcnda: () => [mkField('first', true, {bold: true}), mkField('last', true, {bold: true, inline: true}), mkField('years', true, {size: 77, color: '#555555'})],
    };
    const CONTENT_LABEL = {mini: N('Mini (nom)'), classic: N('Classique'), full: N('Complet'), print: N('Pour imprimer')};

    /* ── les polices : une par texte (noms, dates, titre, bandes) ── */
    // les 7 polices d'avant, avec leur pile d'avant (un design d'avant est dessiné à l'identique) ; les autres : LCNDA_FONTS.stack(clé)
    const FONTS = {arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', palatino: "'Palatino Linotype', Palatino, 'Book Antiqua', serif", times: "'Times New Roman', Times, serif", courier: "'Courier New', Courier, monospace", trebuchet: "'Trebuchet MS', sans-serif"};
    const FONT_V1 = {app: '', arial: 'arial', georgia: 'georgia', palatino: 'palatino', times: 'times', mono: 'courier', trebuchet: 'trebuchet'}; // v1 → clé de LCNDA_FONTS
    const FONT_ROLES = [['name', N('Noms')], ['dates', N('Dates')], ['title', N('Titre')], ['band', N('Bandes')]];
    const CASES = [['none', N('Comme écrit')], ['upper', N('MAJUSCULES')], ['lower', N('minuscules')], ['caps', N('Petites capitales')], ['capitalize', N('Initiales')]];
    const WEIGHTS = [0, 300, 400, 600, 700, 900];
    const fontRole = (f = '') => ({f, w: 0, size: 0, ls: 0, case: 'none'});
    const fontAll = f => ({name: fontRole(f), dates: fontRole(f), title: fontRole(f), band: fontRole(f)});
    const fontStack = k => (k ? FONTS[k] || shTry(() => W.LCNDA_FONTS?.stack?.(k), '') || '' : '');
    const fontName = k => (k ? shTry(() => W.LCNDA_FONTS?.nameOf?.(k), '') || {arial: 'Arial', georgia: 'Georgia', palatino: 'Palatino', times: 'Times', courier: t('Machine à écrire'), trebuchet: 'Trebuchet'}[k] || (k.startsWith('local:') ? k.slice(6) : k) : t('Comme l’app'));
    const CASE_CSS = {upper: 'text-transform:uppercase;', lower: 'text-transform:lowercase;', capitalize: 'text-transform:capitalize;', caps: 'font-variant:small-caps;'};
    /** le style d'un texte (vide si tout est « comme avant ») ; withFont : la police aussi */
    const roleCss = (r, withFont = true) => (r ? `${withFont && r.f && fontStack(r.f) ? `font-family:${fontStack(r.f)};` : ''}${r.w ? `font-weight:${r.w};` : ''}${r.size ? `font-size:${r.size}px;` : ''}${r.ls ? `letter-spacing:${r.ls / 100}em;` : ''}${CASE_CSS[r.case] || ''}` : '');
    const cleanFontKey = v => (typeof v === 'string' && (/^[a-z0-9][a-z0-9_-]{0,40}$/.test(v) || /^local:[^<>"'`;{}\\\u0000-\u001f]{1,60}$/.test(v)) ? v : '');
    function cleanFont(raw) {
        if (typeof raw === 'string') return fontAll(FONT_V1[raw] ?? ''); // v1 : une seule police pour tout (une police inconnue : celle de l'app)
        const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = {};
        FONT_ROLES.forEach(([k]) => {
            const r = o[k] && typeof o[k] === 'object' ? o[k] : {}, n = (v, lo, hi) => { const x = Number(v); return v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : 0; };
            out[k] = {f: cleanFontKey(r.f), w: WEIGHTS.includes(Number(r.w)) ? Number(r.w) : 0, size: n(r.size, 0, 48), ls: n(r.ls, -10, 40), case: CASE_CSS[r.case] ? r.case : 'none'};
        });
        return out;
    }

    /* ── le design vierge et les points de départ ── */
    const blank = () => ({
        v: VER, name: '', start: 'blank', theme: '',
        layout: {orient: 'up', gapX: 16, gapY: 46, band: {on: false, kind: 'band', names: 'word', custom: ['', '', '', '', ''], num: 'none', numPos: 'before', color: '', mk: {}}},
        link: {shape: 'elbow', curve: 50, width: 2, dash: 'solid', style: '', color: '', bySex: false, mk: {}, shapeMk: {}},
        box: {shape: 'rect', mk: {}, radius: 0, radiusExact: false, radiusAll: 8, radiusEach: false, rTL: 8, rTR: 8, rBR: 8, rBL: 8, width: 150, minH: 0, pad: 7, fill: 'one', male: '#ffffff', female: '#ffffff', other: '#ffffff', text: '#111111', shadow: false, lineGap: 2},
        border: {width: 2, style: 'solid', color: '', trait: ''},
        rules: {sex: false, male: '#1c7ed6', female: '#d6336c', gen: false, genStep: 0.5, genColor: '', branch: false, pat: '#1971c2', mat: '#c2255c', status: false, deadStyle: 'solid', deadColor: '', checkStyle: 'dotted', checkColor: '', root: false, rootWidth: 4, rootColor: ''},
        fields: withRest(CONTENT.mini()),
        ns: {style: 'dashed', kind: '', mk: {}, color: '#d6336c', opacity: 45, text: 'sans source', width: 3, legend: true, crit: {person: true, event: true, family: false, media: false, census: false, need: 'any', livingSkip: false}},
        bg: {kind: 'plain', c1: '', c2: '#eef4ff', layers: [], img: null},
        title: {on: false, text: '', size: 18, color: '', legendColor: ''},
        legend: false,
        font: fontAll(''), fontSize: 12,
    });
    const deep = (a, b) => { const o = clone(a); Object.entries(b).forEach(([k, v]) => { o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? deep(o[k], v) : clone(v); }); return o; };
    const START_DEFS = {
        blank: {label: N('Vierge'), ctx: 'vide', sub: N('tout à faire'), d: {}},
        lcnda: {label: N('Comme l’application'), sub: N('noir, blanc, bleu'), d: {box: {width: 175, minH: 78, pad: 11, fill: 'sex', text: '', shadow: true, lineGap: 7}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())}},
        // les 4 cases de l'ancienne fenêtre « Couleurs des stats et des arbres » (A5) : la couleur de chaque sexe est celle des portraits
        blanches: {label: N('Blanches'), sub: N('comme avant'), d: () => ({box: {width: 175, pad: 9, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 3}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())})},
        genre: {label: N('Couleurs homme / femme'), sub: N('fond pâle, trait de couleur'), d: () => { const c = portraitColors(); return {box: {width: 175, pad: 9, fill: 'sex', male: mix(c.m, '#ffffff', .86), female: mix(c.f, '#ffffff', .86), other: '#f4f4f4', text: '', shadow: true, lineGap: 3}, border: {width: 3}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())}; }},
        photo: {label: N('Avec photo'), sub: N('le portrait au-dessus du nom'), d: () => { const c = portraitColors(); return {box: {width: 160, pad: 9, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 3}, link: {shape: 'curve'}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest([mkField('photo', true), mkField('sosa', true, {size: 80, color: '#0066cc', bold: true}), ...CONTENT.lcnda()])}; }},
        mini: {label: N('Mini'), sub: N('le nom seul'), d: () => { const c = portraitColors(); return {box: {width: 120, pad: 6, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 2}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 3}, fontSize: 12, fields: withRest(CONTENT.mini())}; }},
        parchemin: {label: N('Parchemin'), sub: N('à encadrer'), d: {font: fontAll('palatino'), bg: {kind: 'paper', c1: '#efe2c2', c2: '#e2c595'}, box: {shape: 'round', radius: 10, male: '#f7eedb', female: '#f7eedb', other: '#f7eedb', text: '#4a3420'},
            border: {width: 2, style: 'double', color: '#6b4a2b'}, link: {shape: 'curve', color: '#6b4a2b'}, title: {on: true, size: 22}, layout: {band: {on: true, kind: 'label'}}, fields: withRest(CONTENT.classic())}},
        pastel: {label: N('Moderne pastel'), sub: N('doux, arrondi'), d: {font: fontAll('trebuchet'), box: {shape: 'pill', radius: 20, fill: 'sex', male: '#d0ebff', female: '#ffdeeb', other: '#f1f3f5', text: '#222222'},
            border: {width: 0, style: 'none', color: '#888888'}, link: {shape: 'curve', color: '#9aa5b1', width: 3}, bg: {kind: 'grad', c1: '#ffffff', c2: '#f1f3f5'}, legend: true, fields: withRest(CONTENT.classic())}},
        fan: {label: N('Éventail'), sub: N('demi-cercle'), d: {layout: {orient: 'fan'}, box: {fill: 'branch'}, title: {on: true, size: 18}, fields: withRest(CONTENT.print())}},
        nb: {label: N('Noir et blanc'), sub: N('à imprimer'), d: {font: fontAll('georgia'), box: {text: '#000000'}, border: {color: '#000000'}, link: {color: '#000000'}, bg: {c1: '#ffffff'}, layout: {orient: 'down', band: {on: true, kind: 'ruler', names: 'num'}}, fields: withRest(CONTENT.print()), rules: {status: true, root: true}}},
    };
    /** la couleur des hommes et des femmes : celle des portraits (Couleurs des statistiques → Couleurs par sexe), comme l'ancien A5 */
    const portraitColors = () => { const po = readJSON(OLD_PORTRAITS) || {}; return {m: HEX.test(po.m || '') ? po.m.toLowerCase() : '#3c78d8', f: HEX.test(po.f || '') ? po.f.toLowerCase() : '#d9488f'}; };
    const fromStart = k => { const s = START_DEFS[k] || START_DEFS.lcnda; const d = deep(blank(), typeof s.d === 'function' ? s.d() : s.d); d.start = START_DEFS[k] ? k : 'lcnda'; return d; };
    const THEMES = {
        app: {label: N('Comme l’app'), bg: {kind: 'plain', c1: '', c2: '#eef4ff'}, box: {male: '#eaf2ff', female: '#fdeef4', other: '#f4f4f4', text: '#111111'}, border: {color: ''}, link: {color: ''}},
        sepia: {label: N('Sépia'), bg: {kind: 'paper', c1: '#f4ead8', c2: '#d9c29b'}, box: {male: '#f6efe2', female: '#f6efe2', other: '#f6efe2', text: '#3b2a1a'}, border: {color: '#5b3f26'}, link: {color: '#5b3f26'}},
        nuit: {label: N('Nuit'), bg: {kind: 'grad', c1: '#0f1f3a', c2: '#16294a'}, box: {male: '#284a7e', female: '#4a3a78', other: '#3a4252', text: '#eef3ff'}, border: {color: '#f2c94c'}, link: {color: '#9fb3d1'}},
        botanique: {label: N('Botanique'), bg: {kind: 'plain', c1: '#f7f5ec', c2: '#cfe3c0'}, box: {male: '#e3efd8', female: '#f1e6b8', other: '#ececec', text: '#2f3b26'}, border: {color: '#5c4127'}, link: {color: '#5f8a3a'}},
        deco: {label: N('Art déco'), bg: {kind: 'plain', c1: '#14161b', c2: '#2a2d35'}, box: {male: '#2a2d35', female: '#3a3226', other: '#2f2f2f', text: '#e9d9a6'}, border: {color: '#c9a24a'}, link: {color: '#c9a24a'}},
    };

    /* ── validation stricte (fichier importé, valeur venue de la base) : chaque valeur est vérifiée, le reste est jeté ── */
    const ENUMS = {
        start: [...Object.keys(START_DEFS), 'custom'], theme: ['', ...Object.keys(THEMES)],
        'layout.orient': ['up', 'down', 'right', 'fan'], 'layout.band.num': ['none', 'roman', 'arabic', 'ordinal', 'alpha'], 'layout.band.numPos': ['before', 'after'],
        'link.dash': ['solid', 'dashed', 'dotted'], 'box.fill': ['sex', 'gen', 'branch', 'one'],
        'border.style': ['solid', 'dashed', 'dotted', 'double', 'none'], 'rules.deadStyle': ['solid', 'dashed', 'dotted', 'double'], 'rules.checkStyle': ['solid', 'dashed', 'dotted', 'double'],
        'ns.style': ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], 'ns.crit.need': ['any', 'birth', 'both'],
    };
    // les choix qui s'étendent avec la boîte à formes : [catégorie, '' permis (= le choix d'avant)]
    const KINDS = {'layout.band.kind': ['band'], 'layout.band.names': ['names'], 'link.shape': ['linkShape'], 'link.style': ['linkStyle', true], 'box.shape': ['box'], 'ns.kind': ['ns', true], 'bg.kind': ['bg']};
    const MK = {'layout.band.mk': 'band', 'link.mk': 'link', 'link.shapeMk': 'linkShape', 'box.mk': 'box', 'ns.mk': 'ns'}; // les réglages « ✎ Créer le mien »
    const FENUMS = {abbr: ['sym', 'word', 'none'], date: ['asis', 'full', 'num', 'my', 'year'], cond: ['filled', 'always', 'gen2', 'root']};
    const RANGES = {
        v: [VER, VER], 'layout.gapX': [0, 80], 'layout.gapY': [8, 160], 'link.curve': [0, 100], 'link.width': [0, 10], 'box.radius': [0, 40], 'box.width': [60, 320], 'box.minH': [0, 200],
        'box.pad': [0, 30], 'box.radiusAll': [0, 60], 'box.rTL': [0, 60], 'box.rTR': [0, 60], 'box.rBR': [0, 60], 'box.rBL': [0, 60], 'box.lineGap': [0, 16], 'border.width': [0, 10], 'rules.genStep': [0, 2], 'rules.rootWidth': [0, 12], 'ns.opacity': [5, 100], 'ns.width': [1, 10],
        'title.size': [10, 48], fontSize: [8, 24],
    };
    const COLOR_KEYS = new Set(['color', 'male', 'female', 'other', 'text', 'pat', 'mat', 'c1', 'c2', 'genColor', 'deadColor', 'checkColor', 'rootColor', 'legendColor']);
    const COLOR_NONE = new Set(['link.color', 'border.color', 'box.text', 'bg.c1', 'rules.genColor', 'rules.deadColor', 'rules.checkColor', 'rules.rootColor', 'title.color', 'title.legendColor', 'layout.band.color']); // '' = comme l'app (suit le thème clair ou sombre)
    const TRAIT_RE = /^(?:perso:)?[a-z0-9]{1,24}$/;
    const TEXT_MAX = {name: 60, 'title.text': 120, 'ns.text': 40};
    const cleanText = (v, max) => String(v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
    /** sans la boîte à formes, ses réglages « à moi » sont gardés tels quels mais réduits au sûr (nombres, oui/non, couleurs, mots courts ; 16 Ko) */
    function safeJson(v, depth = 0) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
        if (typeof v === 'boolean') return v;
        if (typeof v === 'string') return /^[\w #.,:%()+-]{0,80}$/u.test(v) && !/url|expression|javascript/i.test(v) ? v : (/^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+-]{1,16000}$/.test(v) ? v : '');
        if (depth > 4) return null;
        if (Array.isArray(v)) return v.slice(0, 64).map(x => safeJson(x, depth + 1));
        if (v && typeof v === 'object') { const o = {}; Object.keys(v).slice(0, 40).forEach(k => { if (/^[A-Za-z][\w-]{0,24}$/.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') o[k] = safeJson(v[k], depth + 1); }); return o; }
        return null;
    }
    function cleanMk(cat, v) {
        const f = SH()?.clean?.[cat];
        if (typeof f === 'function') { const o = shTry(() => f(v), null); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
        const o = v && typeof v === 'object' && !Array.isArray(v) ? safeJson(v) : {};
        return JSON.stringify(o).length <= 16384 ? o : {};
    }
    /** 🖼 Mon image : une référence à un média de l'app (son nom de fichier), jamais l'image elle-même */
    function cleanImg(v) {
        if (SH()?.clean?.img) { const r = shTry(() => SH().clean.img(v), null); return r && typeof r === 'object' && r.media?.file ? r : null; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
        const m = v.media && typeof v.media === 'object' ? v.media : {}, id = Math.floor(Number(m.id)), file = typeof m.file === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/.test(m.file) && !m.file.includes('..') ? m.file : '';
        if (!(id > 0) || !file) return null;
        const op = Number(v.opacity);
        return {media: {id, file, name: cleanText(m.name || '', 80)}, fit: ['cover', 'contain', 'stretch', 'tile'].includes(v.fit) ? v.fit : 'cover', pos: ['center', 'top', 'bottom'].includes(v.pos) ? v.pos : 'center', opacity: Number.isFinite(op) && v.opacity !== null && v.opacity !== '' ? Math.min(100, Math.max(5, Math.round(op))) : 35};
    }
    function cleanNode(tpl, raw, path) {
        const out = {};
        Object.entries(tpl).forEach(([k, def]) => {
            const p = path ? `${path}.${k}` : k, v = raw && typeof raw === 'object' ? raw[k] : undefined;
            if (p === 'fields') { out[k] = cleanFields(v); return; }
            if (p === 'font') { out[k] = cleanFont(v); return; }
            if (MK[p]) { out[k] = cleanMk(MK[p], v); return; }
            if (p === 'layout.band.custom') { const a = Array.isArray(v) ? v : []; out[k] = Array.from({length: 5}, (_, i) => (typeof a[i] === 'string' ? cleanText(a[i], 40) : '')); return; }
            if (p === 'bg.layers') { const o = cleanMk('bg', {layers: v, img: null}); out[k] = Array.isArray(o.layers) ? o.layers.slice(0, 12) : []; return; }
            if (p === 'bg.img') { out[k] = cleanImg(v); return; }
            if (p === 'border.trait') { out[k] = typeof v === 'string' && TRAIT_RE.test(v) ? v : ''; return; } // (un trait des 🖌 Cadres)
            if (KINDS[p]) { const [cat, empty] = KINDS[p]; out[k] = empty && v === '' ? '' : kindOk(cat, v) ? v : def; return; }
            if (def && typeof def === 'object') { out[k] = cleanNode(def, v && typeof v === 'object' && !Array.isArray(v) ? v : {}, p); return; }
            if (typeof def === 'boolean') { out[k] = typeof v === 'boolean' ? v : def; return; }
            if (typeof def === 'number') { const n = Number(v), r = RANGES[p]; out[k] = v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(n) ? (r ? Math.min(r[1], Math.max(r[0], n)) : n) : def; return; }
            if (ENUMS[p]) { out[k] = ENUMS[p].includes(v) ? v : def; return; }
            if (TEXT_MAX[p]) { out[k] = typeof v === 'string' ? cleanText(v, TEXT_MAX[p]) : def; return; }
            if (COLOR_KEYS.has(k)) { out[k] = typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : (v === '' && COLOR_NONE.has(p) ? '' : def); return; }
            out[k] = def;
        });
        return out;
    }
    /** v1 → v2 : la bande (style → kind, label → names) ; la police (une clé → une par texte) se fait dans cleanFont */
    function upgrade(raw) {
        const r = {...raw}, b = raw.layout?.band;
        if (b && typeof b === 'object' && !Array.isArray(b)) {
            const nb = {...b}; if (nb.kind === undefined && b.style !== undefined) nb.kind = b.style; if (nb.names === undefined && b.label !== undefined) nb.names = b.label;
            r.layout = {...raw.layout, band: nb};
        }
        return r;
    }
    function cleanFields(v) {
        if (!Array.isArray(v)) return withRest(CONTENT.lcnda());
        const seen = new Set(), list = [];
        v.slice(0, 60).forEach(f => {
            if (!f || typeof f !== 'object' || !FIELD_KEYS.includes(f.k) || seen.has(f.k)) return; seen.add(f.k);
            const d = mkField(f.k, false);
            list.push({k: f.k, on: f.on === true, size: Number.isFinite(Number(f.size)) && f.size !== null && f.size !== '' ? Math.min(200, Math.max(50, Number(f.size))) : d.size,
                bold: f.bold === true, italic: f.italic === true, color: typeof f.color === 'string' && HEX.test(f.color) ? f.color.toLowerCase() : '', inline: f.inline === true,
                abbr: FENUMS.abbr.includes(f.abbr) ? f.abbr : d.abbr, date: FENUMS.date.includes(f.date) ? f.date : d.date, cond: FENUMS.cond.includes(f.cond) ? f.cond : d.cond});
        });
        return withRest(list);
    }
    const clean = raw => cleanNode(blank(), raw && typeof raw === 'object' && !Array.isArray(raw) ? upgrade(raw) : {}, '');

    /* ── reprise des anciens réglages (une fois : rien n'est effacé) ── */
    const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join(''); };
    function migrated() {
        const d = fromStart('lcnda');
        const g = readJSON(OLD_GENDER);
        if (g && typeof g === 'object') {
            if (HEX.test(g.male?.bg || '')) d.box.male = g.male.bg.toLowerCase();
            if (HEX.test(g.female?.bg || '')) d.box.female = g.female.bg.toLowerCase();
            if (HEX.test(g.unknown?.bg || '')) d.box.other = g.unknown.bg.toLowerCase();
            // une seule couleur de texte pour tous : elle devient celle du dessin ; plusieurs : chaque case garde la sienne (texteGenre)
            const textes = [g.male?.text, g.female?.text, g.unknown?.text].map(x => String(x || '').toLowerCase());
            if (HEX.test(textes[0]) && textes[0] !== '#000000' && textes.every(x => x === textes[0])) d.box.text = textes[0];
        }
        const on = (k, o = {}) => { const i = d.fields.findIndex(f => f.k === k); if (i < 0) return; const f = {...d.fields.splice(i, 1)[0], on: true, ...o}; const last = d.fields.reduce((n, x, j) => (x.on ? j : n), -1); d.fields.splice(last + 1, 0, f); };
        const off = k => { const f = d.fields.find(x => x.k === k); if (f) f.on = false; };
        const tf = readJSON(OLD_FIELDS);
        if (tf && typeof tf === 'object') { // l'ancien « id » (# 123) n'est pas repris : on ne montre jamais de numéro de fiche
            const small = {size: 77, color: '#555555'};
            if (tf.occupation === true) on('job', small); if (tf.marr === true) on('marr', small); if (tf.buri === true) on('buri', small);
            if (tf.bapt === true) on('bapt', small); if (tf.living_status === true) on('status', small); if (tf.partners === true) on('partners', small);
        }
        const a5 = readJSON(OLD_DESIGNS)?.a5;
        if (a5 && typeof a5 === 'object') {
            const tw = Number(a5.tw); if (Number.isFinite(tw) && tw >= 60 && tw <= 320) d.box.width = tw;
            if (a5.links === 'arrondis') d.link.shape = 'curve';
            if (a5.dates === false) off('years');
            if (a5.sosa === true) { on('sosa', {size: 80, color: '#0066cc', bold: true}); const i = d.fields.findIndex(f => f.k === 'sosa'); d.fields.unshift(d.fields.splice(i, 1)[0]); }
            const po = readJSON(OLD_PORTRAITS) || {}, m = HEX.test(po.m || '') ? po.m : '#1c7ed6', f = HEX.test(po.f || '') ? po.f : '#d6336c';
            switch (a5.v) {
                case 'genre': d.box.fill = 'sex'; d.box.male = mix(m, '#ffffff', .86); d.box.female = mix(f, '#ffffff', .86); break;
                case 'photo': on('photo'); { const i = d.fields.findIndex(x => x.k === 'photo'); d.fields.unshift(d.fields.splice(i, 1)[0]); } break;
                case 'mini': d.fields.forEach(x => { if (!['first', 'last'].includes(x.k)) x.on = false; }); break;
                case 'parchemin': d.font = fontAll('palatino'); d.box.male = d.box.female = d.box.other = '#f7eedb'; d.box.text = '#4a3420'; d.border = {width: 2, style: 'double', color: '#6b4a2b'}; break;
                case 'medaillon': d.box.shape = 'oval'; break;
                case 'pastel': d.box.fill = 'gen'; d.box.shape = 'round'; d.box.radius = 8; break;
                case 'trait': d.box.shadow = false; d.border.width = 1; d.box.fill = 'one'; d.box.male = '#ffffff'; break;
                case 'polaroid': case 'postale': case 'timbre': d.box.shape = 'round'; d.box.radius = 4; break;
                default: break;
            }
        }
        return d;
    }

    /* ── lecture (avec un petit cache : cardHtml est appelé pour des milliers de cases) ── */
    let cache = null, cacheRaw = null;
    function cur() {
        let raw = null, sig = ''; try { raw = localStorage.getItem(KEY); sig = (raw !== null ? raw : '\u0000' + [OLD_FIELDS, OLD_GENDER, OLD_DESIGNS, OLD_PORTRAITS].map(k => localStorage.getItem(k) || '').join('\u0001')) + '\u0002' + (marksRaw() || '') + (SH() ? '\u0003' + (localStorage.getItem(KEY_MINE) || '').length : ''); } catch (_) {}
        if (cache && sig === cacheRaw) return cache;
        cacheRaw = sig;
        let parsed = null; if (raw) { try { parsed = JSON.parse(raw); } catch (_) {} }
        cache = parsed && typeof parsed === 'object' ? clean(parsed) : migrated();
        cache.ns.on = marksShown(); // montré ou non : 🧷 Repères, jamais le design
        return cache;
    }
    const listeners = new Set();
    const notify = () => { const d = clone(cur()); listeners.forEach(fn => { try { fn(clone(d)); } catch (e) { console.error(e); } }); };
    function persist(d) {
        const v = clean(d);
        try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { toast(t('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); }
        cache = null; notify();
    }
    W.addEventListener('storage', e => { if (e.key === KEY || e.key === MARKS) { cache = null; notify(); } });
    /** 🧷 Repères = « Sans source » (on) ou « Aucun » (off) : la même clé que la barre des Graphiques */
    function writeMarks(on) { try { localStorage.setItem(MARKS, JSON.stringify(on ? 'nosource' : '')); } catch (_) {} }
    function setMarks(on) { on = !!on; if (on === marksShown()) return; writeMarks(on); cache = null; notify(); }
    /** « Couleurs par sexe » changées dans la fenêtre des couleurs : le fond des cases du design les suit (le design pas encore écrit les relit déjà) */
    function followGender(g) {
        if (!g || typeof g !== 'object') return false;
        let raw = null; try { raw = localStorage.getItem(KEY); } catch (_) {}
        if (raw === null) { cache = null; notify(); return false; }
        const d = clone(cur()); let ch = false;
        [['male', 'male'], ['female', 'female'], ['unknown', 'other']].forEach(([k, b]) => {
            const v = typeof g[k] === 'string' ? g[k] : g[k]?.bg;
            if (b === 'male' && d.box.fill === 'one') return; // une seule couleur pour toutes les cases : ce n'est pas celle des hommes
            if (typeof v === 'string' && HEX.test(v) && d.box[b] !== v.toLowerCase()) { d.box[b] = v.toLowerCase(); ch = true; }
        });
        if (ch) persist(d);
        return ch;
    }

    /* ── calculs d'une case ── */
    const PART = /^(?:de|d['’]|du|des|de la|de l['’]|le|la|les|l['’]|van|van der|van den|van de|von|von der|zu|di|da|del|della|dos|das|do|ter|ten|af|av|y)$/i;
    const firstOf = p => { const pre = String(p.prefix || '').trim(); return [pre && !PART.test(pre) ? pre : '', p.first_name, p.middle_name].map(x => String(x || '').trim()).filter(Boolean).join(' '); };
    const lastOf = p => {
        const pre = String(p.prefix || '').trim(), last = String(p.last_name || '').trim(), part = pre && PART.test(pre);
        const s = part ? (last ? (/['’]$/.test(pre) ? pre + last : `${pre} ${last}`) : pre) : last;
        return [s || (!p.first_name && !p.last_name && typeof p.name === 'string' ? p.name : ''), p.suffix].map(x => String(x || '').trim()).filter(Boolean).join(' ');
    };
    const sexOf = p => (p.gender === 'male' || p.gender === 'M' ? 'm' : p.gender === 'female' || p.gender === 'F' ? 'f' : 'u');
    const lang = () => { try { return (W.LCNDA_I18N?.lang?.() || document.documentElement.lang || 'fr').slice(0, 5); } catch (_) { return 'fr'; } };
    const MONTH_KEYS = [['janv', 1], ['jan', 1], ['fevr', 2], ['fev', 2], ['feb', 2], ['mars', 3], ['mar', 3], ['avr', 4], ['apr', 4], ['mai', 5], ['may', 5], ['juin', 6], ['jun', 6], ['juil', 7], ['jul', 7], ['aout', 8], ['aug', 8], ['sept', 9], ['sep', 9], ['oct', 10], ['nov', 11], ['dec', 12]];
    function parseDate(s) {
        s = String(s || '').trim(); let m;
        if ((m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{3,4})$/))) return {d: +m[1], m: +m[2], y: +m[3]};
        if ((m = s.match(/^(\d{3,4})-(\d{2})-(\d{2})$/))) return {d: +m[3], m: +m[2], y: +m[1]};
        if ((m = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().match(/^(1er|\d{1,2})\s+([a-z]+)\.?\s+(\d{3,4})$/))) { const k = MONTH_KEYS.find(([p]) => m[2].startsWith(p)); if (k) return {d: m[1] === '1er' ? 1 : +m[1], m: k[1], y: +m[3]}; }
        if ((m = s.match(/^(\d{3,4})$/))) return {y: +m[1]};
        return null;
    }
    const yearOf = (text, year) => { const y = Number(year); if (y) return String(y); const m = String(text || '').match(/(\d{3,4})(?!.*\d{3,4})/); return m ? m[1] : ''; };
    function fmtDate(text, year, f) {
        const s = String(text || '').trim() || (year ? String(year) : '');
        if (!s) return '';
        if (f === 'asis') return ndDate(s); // « comme tapée » : suit Réglages → « Noms et dates » (sans réglage : comme tapée)
        const p = parseDate(s);
        if (f === 'year' || !p) return f === 'year' ? (yearOf(s, year) || s) : s;
        if (!p.m) return String(p.y);
        const pad = n => String(n).padStart(2, '0');
        if (f === 'num') return `${pad(p.d)}/${pad(p.m)}/${p.y}`;
        try {
            const dt = new Date(Date.UTC(2000, p.m - 1, p.d || 1)); dt.setUTCFullYear(p.y);
            return dt.toLocaleDateString(lang(), f === 'my' ? {month: 'long', year: 'numeric', timeZone: 'UTC'} : {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
        } catch (_) { return s; }
    }
    const listNames = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => (typeof x === 'string' ? x : x && typeof x === 'object' ? (x.name || x.label || x.title || [firstOf(x), lastOf(x)].filter(Boolean).join(' ')) : '')).map(x => String(x || '').trim()).filter(Boolean);
    function normCtx(p, ctx) {
        const c = ctx && typeof ctx === 'object' ? ctx : {};
        const sosa = Number(c.sosa) > 0 ? Math.floor(Number(c.sosa)) : 0;
        const gen = Number.isFinite(Number(c.gen)) && c.gen !== null && c.gen !== '' ? Number(c.gen) : sosa ? Math.floor(Math.log2(sosa)) : 0;
        let branch = c.branch || p.branch || '';
        if (!branch && sosa > 1) branch = (sosa >> (Math.floor(Math.log2(sosa)) - 1)) === 2 ? 'pat' : 'mat';
        if (branch === 'paternal' || branch === 'paternelle' || branch === 'p') branch = 'pat'; if (branch === 'maternal' || branch === 'maternelle' || branch === 'm') branch = 'mat';
        if (branch !== 'pat' && branch !== 'mat') branch = '';
        const isRoot = c.isRoot != null ? !!c.isRoot : sosa === 1;
        const repeatOf = c.repeatOf ?? p.repeat_of ?? null;
        return {sosa, gen: Math.max(0, gen), branch, isRoot, nosourceRaw: !!(c.nosource ?? p.nosource), repeatOf};
    }
    const nsOn = (d, p, c) => d.ns.on && c.nosourceRaw && !(d.ns.crit.livingSkip && p.living_status === 'living');
    const word = (abbr, sym, wordTpl, v) => (abbr === 'sym' ? (sym ? `${sym} ${v}` : v) : abbr === 'word' ? t(wordTpl, {d: v}) : v);
    function valueOf(f, p, c) {
        const a = f.abbr;
        switch (f.k) {
            case 'first': return firstOf(p);
            case 'last': return lastOf(p);
            case 'custom': return typeof p.custom === 'string' ? p.custom : '';
            case 'sexSym': { const s = sexOf(p); if (a === 'word') return s === 'm' ? t('Homme') : s === 'f' ? t('Femme') : ''; return s === 'm' ? '♂' : s === 'f' ? '♀' : p.gender === 'nonbinary' ? '⚥' : ''; }
            case 'sosa': return c.sosa ? (a === 'word' ? t('Sosa {n}', {n: c.sosa}) : a === 'sym' ? `n° ${c.sosa}` : String(c.sosa)) : '';
            case 'years': {
                const living = p.living_status === 'living';
                if (f.date === 'asis') { const b = String(ndDate(p.birth_date) || p.birth_year || '').trim(), dd = String(ndDate(p.death_date) || '').trim() || (living ? t('aujourd’hui') : String(p.death_year || '').trim()); return b || dd ? `${b || '?'} — ${dd || '?'}` : ''; }
                const b = fmtDate(p.birth_date, p.birth_year, f.date), dd = fmtDate(p.death_date, p.death_year, f.date);
                return b || dd ? `${b || '?'}–${dd || (living ? '' : '?')}` : '';
            }
            case 'birth': { const v = fmtDate(p.birth_date, p.birth_year, f.date); return v ? word(a, '°', 'Naissance : {d}', v) : ''; }
            case 'death': { const v = fmtDate(p.death_date, p.death_year, f.date); return v ? word(a, '†', 'Décès : {d}', v) : ''; }
            case 'bapt': { const v = fmtDate(p.bapt_date, p.bapt_year, f.date); return v ? word(a, '✝', 'Baptême : {d}', v) : ''; }
            case 'buri': { const v = fmtDate(p.buri_date, p.buri_year, f.date); return v ? word(a, '✚', 'Sépulture : {d}', v) : ''; }
            case 'marr': { const v = fmtDate(p.marr_date, p.marr_year, f.date); return v ? word(a, '∞', 'Mariage : {d}', v) : ''; }
            case 'bplace': { const v = String(p.birth_place || p.birth_place_name || '').trim(); return v ? (a === 'word' ? t('à {lieu}', {lieu: v}) : v) : ''; }
            case 'dplace': { const v = String(p.death_place || p.death_place_name || '').trim(); return v ? (a === 'word' ? t('à {lieu}', {lieu: v}) : v) : ''; }
            case 'age': {
                let n = Number(p.age); if (!(n >= 0) || p.age === null || p.age === '' || p.age === undefined) { const b = +yearOf(p.birth_date, p.birth_year), dd = +yearOf(p.death_date, p.death_year); n = b && dd && dd >= b ? dd - b : NaN; }
                if (!Number.isFinite(n)) return '';
                n = Math.round(n); return a === 'none' ? String(n) : a === 'sym' ? t('{n} a', {n}) : n === 1 ? t('1 an') : t('{n} ans', {n});
            }
            case 'job': { const v = String(p.occupation || '').trim(); return v ? (a === 'sym' ? `◆ ${v}` : v) : ''; }
            case 'kids': { if (p.kids === undefined || p.kids === null || p.kids === '') return ''; const n = Math.max(0, Math.round(Number(p.kids) || 0)); if (!n) return ''; return a === 'none' ? String(n) : a === 'sym' ? `${n} 👶` : n === 1 ? t('1 enfant') : t('{n} enfants', {n}); }
            case 'status': { const s = {living: N('Vivant·e'), deceased: N('Défunt·e'), unknown: N('À vérifier')}[p.living_status]; return s ? (a === 'sym' ? `◷ ${t(s)}` : t(s)) : ''; }
            case 'tags': { const v = listNames(p.labels).join(', '); return v ? (a === 'sym' ? `🏷 ${v}` : v) : ''; }
            case 'src': { if (p.src === undefined || p.src === null || p.src === '') return ''; const n = Math.max(0, Math.round(Number(p.src) || 0)); if (!n && f.cond !== 'always') return ''; return a === 'none' ? String(n) : a === 'sym' ? `${n} 📎` : n === 1 ? t('1 source') : t('{n} sources', {n}); }
            case 'partners': { const v = listNames(p.partners).join(', '); return v ? (a === 'word' ? t('Conjoint : {d}', {d: v}) : a === 'sym' ? `∞ ${v}` : v) : ''; }
            default: return '';
        }
    }
    const condOk = (f, c) => !(f.cond === 'gen2' && c.gen > 1) && !(f.cond === 'root' && !c.isRoot);
    /* Une case blanche au texte « comme l'app » suit le thème : son blanc, son gris des dates, son bleu et son trait sont des variables que
       le thème sombre remplace (assets/css/arbre-design.css). Une couleur choisie, elle, reste telle quelle dans les deux thèmes. */
    const BLANC = /^#(?:fff|ffffff)$/i, suitTheme = (b, fill) => !b.text && BLANC.test(fill);
    const fondCss = (b, fill) => (suitTheme(b, fill) ? 'var(--td-blanc, #ffffff)' : fill), traitCss = c => (c === 'var(--ink)' ? 'var(--td-trait, var(--ink))' : c);
    const ligneCss = c => (/^#(?:555|555555)$/i.test(c) ? 'var(--td-gris, #555555)' : /^#(?:06c|0066cc)$/i.test(c) ? 'var(--td-bleu, #0066cc)' : c);
    const lumi = h => { const [r, v, b] = [1, 3, 5].map(i => { const n = parseInt(h.slice(i, i + 2), 16) / 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
    const seLit = (c, fond) => { const [h, b] = [lumi(c), lumi(fond)].sort((x, y) => y - x); return (h + .05) / (b + .05) >= 4.5; };
    /** la couleur du texte choisie dans « Couleurs des genres » pour cette personne ('' = aucune) ; relue seulement quand elle change */
    let genreBrut, genreLu = null;
    const texteGenre = p => { let brut = null; try { brut = localStorage.getItem(OLD_GENDER); } catch (_) { /* rien */ } if (brut !== genreBrut) { genreBrut = brut; genreLu = readJSON(OLD_GENDER); } const s = sexOf(p), c = (s === 'm' ? genreLu?.male : s === 'f' ? genreLu?.female : genreLu?.unknown)?.text || ''; return HEX.test(c) ? c.toLowerCase() : ''; };
    /** une case qui garde sa couleur : l'encre, le gris et le bleu qui s'y lisent, dans les deux thèmes */
    const encreCss = (b, fill, p) => {
        if (suitTheme(b, fill) || !HEX.test(fill)) return '';
        const g = texteGenre(p), encre = HEX.test(b.text || '') ? b.text : g && seLit(g, fill) ? g : lumi(fill) > .18 ? '#000000' : '#ffffff', teinte = (...L) => L.find(c => seLit(c, fill)) || encre;
        return `--td-encre:${encre};--td-encre-gris:${teinte('#555555', '#dddddd')};--td-encre-bleu:${teinte('#0066cc', '#9cc9ff')};`;
    };
    const fStyle = f => `font-size:${f.size}%;font-weight:${f.bold ? 700 : 400};${f.italic ? 'font-style:italic;' : ''}${f.color ? `color:${ligneCss(f.color)};` : ''}`;
    /* ── la boîte à formes : un choix nouveau et ses réglages (« ✎ Créer le mien » ou « Mes … ») ── */
    const slug = k => String(k || '').replace(/[^a-z0-9_-]/gi, '-');
    const mineMk = (cat, ref) => { const m = MINE_RE.exec(ref || ''); if (!m) return null; const x = shTry(() => SH()?.mine?.get?.(cat, m[1]), null); return x && typeof x === 'object' ? (x.mk && typeof x.mk === 'object' ? x.mk : x) : null; };
    const mkFor = (cat, kind, own) => (kind === 'custom' ? own || {} : MINE_RE.test(kind || '') ? mineMk(cat, kind) || {} : {});
    const memo = new WeakMap(); // les dessins de la boîte à formes, une fois par design (cardHtml est appelé pour des milliers de cases)
    const memoOf = (d, k, fn) => { let m = memo.get(d); if (!m) memo.set(d, m = new Map()); if (!m.has(k)) m.set(k, fn()); return m.get(k); };
    /** plus de ~1 500 cases dans le même dessin : les formes en CSS seulement (pas de SVG derrière chaque case) */
    let bulkN = 0;
    const tick = () => { if (!bulkN++) setTimeout(() => { bulkN = 0; }, 0); };
    const BULK = 1500;
    const isBulk = () => bulkN > BULK;
    /** la forme nouvelle d'une case : {svg, css} (null : une forme d'avant, dessinée en CSS comme avant) */
    function boxShape(d, sw) {
        const k = d.box.shape; if (!isNew('box', k) || !SH()?.shapeOf) return null;
        return memoOf(d, 'shape:' + sw, () => { const r = shTry(() => SH().shapeOf(k, d.box.width, Math.max(d.box.minH, 64), sw, mkFor('box', k, d.box.mk), {radius: d.box.radius}), null); return r && typeof r === 'object' ? r : null; });
    }
    function shapeSvg(sh, d) {
        const s = String(sh?.svg || '').trim(); if (!s) return '';
        if (/^<svg\b/i.test(s)) { const head = s.match(/^<svg\b[^>]*>/i)[0]; return (/\sclass="[^"]*\btd-shape\b/i.test(head) ? head : /\sclass="/i.test(head) ? head.replace(/\sclass="/i, ' class="td-shape ') : head.replace(/^<svg/i, '<svg class="td-shape"')) + s.slice(head.length); }
        return `<svg class="td-shape" data-td-shape="1" viewBox="0 0 ${d.box.width} ${Math.max(d.box.minH, 64)}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${s}</svg>`;
    }
    /** le dessin « sans source » nouveau : {boxCss, nameCss, svg, html} (null : un des 7 d'avant) */
    function nsNew(d) {
        const k = d.ns.kind; if (!k || !isNew('ns', k) || !SH()?.nsLook) return null;
        return memoOf(d, 'ns', () => { const r = shTry(() => SH().nsLook(k, d.ns.color, {width: d.ns.width, opacity: d.ns.opacity, text: nsText(d)}, mkFor('ns', k, d.ns.mk)), null); return r && typeof r === 'object' ? r : null; });
    }
    function photoHtml(p) {
        const ini = (firstOf(p)[0] || '') + (lastOf(p)[0] || '');
        return p.portrait ? `<span class="td-ph"><img src="media/${encodeURIComponent(String(p.portrait))}" alt=""></span>` : `<span class="td-ph td-ph-ini" aria-hidden="true">${esc(ini.toUpperCase() || '?')}</span>`;
    }
    function cardHtmlD(d, person, ctx) {
        const p = person && typeof person === 'object' ? person : {}, c = normCtx(p, ctx);
        const lines = []; let photo = '', anyName = false;
        d.fields.forEach(f => {
            if (!f.on || !condOk(f, c)) return;
            if (f.k === 'photo') { photo = photoHtml(p); return; }
            let v = valueOf(f, p, c);
            if (!v) { if (f.cond !== 'always') return; v = '—'; }
            const isName = f.k === 'first' || f.k === 'last'; if (isName) anyName = true;
            const span = `<span class="td-v td-k-${f.k}" style="${escA(fStyle(f) + (isName ? roleCss(d.font.name, false) : DATE_KEYS.has(f.k) ? roleCss(d.font.dates, d.font.dates.f !== d.font.name.f) : ''))}">${esc(v)}</span>`;
            if (f.inline && lines.length) { const l = lines[lines.length - 1]; l.html += ' ' + span; l.name = l.name || isName; }
            else lines.push({html: span, name: isName});
        });
        if (!anyName && !lines.length) lines.push({html: `<span class="td-v">${esc([firstOf(p), lastOf(p)].filter(Boolean).join(' ') || t('Personne sans nom'))}</span>`, name: true});
        const gap = d.box.lineGap;
        let strongDone = false;
        const out = lines.map((l, i) => {
            const st = `style="${i ? `margin-top:${gap}px;` : ''}"`;
            if (l.name && !strongDone) { strongDone = true; const nc = nsOn(d, p, c) ? String(nsNew(d)?.nameCss || '') : ''; return `<strong class="td-line td-name" ${nc ? `style="${i ? `margin-top:${gap}px;` : ''}${escA(nc)}"` : st}>${l.html}</strong>`; }
            return `<small class="td-line" ${st}>${l.html}</small>`;
        }).join('');
        let extra = '';
        if (c.repeatOf) {
            const r = c.repeatOf, s = typeof r === 'object' ? Number(r.sosa) || 0 : Number(r) || 0, nm = typeof r === 'object' && r.name ? String(r.name) : '';
            const txt = nm ? t('↻ Déjà dans l’arbre : {nm}', {nm}) : s ? t('↻ Déjà dans l’arbre : Sosa {n}', {n: s}) : t('↻ Déjà dans l’arbre');
            extra += `<small class="td-line td-repeat-of" style="margin-top:${gap}px">${esc(txt)}</small>`;
        }
        let under = '';
        if (nsOn(d, p, c)) {
            const nn = nsNew(d);
            if (nn) { extra += String(nn.html || ''); under += String(nn.svg || ''); }
            else {
                if (d.ns.style === 'dot') extra += `<i class="td-ns-badge" style="background:${d.ns.color}" title="${esc(t('Sans source'))}"></i>`;
                if (d.ns.style === 'text') extra += `<small class="td-line td-ns-label" style="color:${d.ns.color};margin-top:${gap}px">${esc(nsText(d))}</small>`;
            }
        }
        if (isNew('box', d.box.shape) && !isBulk()) { const sh = boxShape(d, borderFor(d, p, c).w); if (sh) under = shapeSvg(sh, d) + under; }
        return under + photo + out + extra;
    }
    const nsText = d => (d.ns.text === 'sans source' ? t('sans source') : d.ns.text) || t('sans source');
    function borderFor(d, p, c) {
        const r = d.rules; let w = d.border.width, style = d.border.style, color = d.border.color || 'var(--ink)';
        if (r.sex) { const s = sexOf(p); if (s !== 'u') color = s === 'm' ? r.male : r.female; }
        if (r.branch && c.branch) color = c.branch === 'pat' ? r.pat : r.mat;
        if (r.gen) { w = Math.max(0.5, w - c.gen * r.genStep); if (r.genColor && c.gen) color = mix(r.genColor, '#ffffff', Math.min(.7, (c.gen - 1) * .2)); }
        if (r.status && style !== 'none') { const chk = p.living_status === 'unknown' || p.to_check, dead = p.living_status === 'deceased'; style = chk ? r.checkStyle : dead ? r.deadStyle : style; if (chk && r.checkColor) color = r.checkColor; else if (dead && !chk && r.deadColor) color = r.deadColor; }
        if (r.root && c.isRoot) { w = r.rootWidth; if (style === 'none') style = 'solid'; if (r.rootColor) color = r.rootColor; }
        return {w: Math.round(w * 10) / 10, style, color, trait: d.border.trait || ''};
    }
    /** 🖌 un trait dessiné des Cadres autour de la case : la valeur de border-image ('' : inconnu, supprimé ou Cadres absent → le style simple) */
    const CAD = () => W.LCNDA_EXT?.cadres || null;
    const traitMemo = new Map();
    function traitImg(bd) {
        if (!bd.trait || !bd.w || bd.style === 'none' || !CAD()?.drawnCss) return '';
        const col = /^#[0-9a-f]{3,8}$/i.test(bd.color) ? bd.color : shTry(() => CAD().liveColor?.('encre'), '#080808') || '#080808'; // var(--ink) : la couleur du thème, en vrai
        const make = () => String(shTry(() => CAD().drawnCss(bd.trait, col), '') || '').replace(/["<>]/g, '');
        if (/^perso:/.test(bd.trait)) return make(); // (Mes traits : relus à chaque fois, ils peuvent changer)
        const k = `${bd.trait}|${col}`;
        if (!traitMemo.has(k)) { if (traitMemo.size > 200) traitMemo.clear(); traitMemo.set(k, make()); }
        return traitMemo.get(k);
    }
    /** le nom d'un trait des Cadres et sa famille (Lignes, Motifs, Ornements, Mes traits), ou null s'il n'existe pas (plus) */
    function traitInfo(key) {
        const C = CAD(); if (!key || !C) return null;
        if (/^perso:/.test(key)) { const x = shTry(() => C.traits?.get?.(key), null); return x ? {name: String(x.nom || '') || t('Mon trait'), group: t('Mes traits'), raw: true} : null; }
        const x = (C.DRAWN || []).find(y => y.k === key); if (!x) return null;
        const g = (C.DRAWN_GROUPS || []).find(y => y.k === x.group);
        return {name: t(x.label), group: g ? t(g.label) : ''};
    }
    const GEN_FILL = ['#ffffff', '#eef4ff', '#e3fafc', '#fff9db', '#f3f0ff', '#ebfbee', '#fff0f6', '#f8f9fa'];
    function fillFor(d, p, c) {
        const b = d.box;
        if (b.fill === 'sex') { const s = sexOf(p); return s === 'm' ? b.male : s === 'f' ? b.female : b.other; }
        if (b.fill === 'gen') return GEN_FILL[c.gen % GEN_FILL.length];
        if (b.fill === 'branch') return !c.branch ? b.other : c.branch === 'pat' ? '#e7f0ff' : '#ffeef3';
        return b.male;
    }
    function nsCss(d) {
        const n = d.ns;
        switch (n.style) {
            case 'dashed': return `outline:${n.width}px dashed ${n.color};outline-offset:2px;`;
            case 'outline': return `outline:${n.width}px solid ${n.color};outline-offset:2px;`;
            case 'hatch': return `background-image:repeating-linear-gradient(45deg,${n.color}40 0 4px,transparent 4px 9px);`;
            case 'color': return `background-color:${mix(n.color, '#ffffff', .82)};color:${mix(n.color, '#000000', .35)};`;
            case 'fade': return `opacity:${n.opacity / 100};`;
            default: return '';
        }
    }
    /** coins : la forme choisie, ou « Régler en pixels » (tous pareils, ou coin par coin : haut-gauche, haut-droit, bas-droit, bas-gauche) */
    const radiusCss = b => (b.radiusExact ? (b.radiusEach ? `${b.rTL}px ${b.rTR}px ${b.rBR}px ${b.rBL}px` : `${b.radiusAll}px`) : b.shape === 'round' ? `${Math.max(4, b.radius)}px` : b.shape === 'pill' ? '30px' : b.shape === 'oval' ? '50%' : '0');
    /** la marge intérieure : plus large quand la forme arrondit les coins (sans quoi le début des lignes sortait de la case) */
    const margeCss = b => (b.radiusExact ? `${b.pad}px` : b.shape === 'pill' ? `${b.pad}px ${b.pad + 8}px` : b.shape === 'oval' ? `${b.pad + 12}px ${b.pad + 17}px` : `${b.pad}px`);
    /** 📐 une forme nouvelle est dessinée pour une case de 64 de haut, puis tendue : une fois la page posée, chacune est redessinée à la vraie
     *  hauteur de sa case (une pointe ou une vague garde sa taille, le texte reste dedans). Tout est mesuré d'abord, puis écrit. */
    function ajusteFormes(racine) {
        const S = SH(); if (!S?.shapeOf || !racine) return;
        const L = [...racine.querySelectorAll('.td-card > svg.td-shape[data-forme]')].map(svg => [svg, svg.parentElement.offsetWidth, svg.parentElement.offsetHeight]), vus = new Map();
        for (const [svg, w, h] of L) {
            if (!w || !h || svg.getAttribute('viewBox') === `0 0 ${w} ${h}`) continue;
            const k = svg.dataset.forme, cle = `${k} ${w} ${h} ${svg.dataset.trait}`; let g = vus.get(cle);
            if (!g) { g = shTry(() => S.shapeOf(k, w, h, Number(svg.dataset.trait), null, {}), null); if (!g?.d) continue; vus.set(cle, g); }
            svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.firstElementChild?.setAttribute('d', g.d);
            while (svg.childElementCount > 1) svg.lastElementChild.remove(); if (g.deco) svg.insertAdjacentHTML('beforeend', g.deco);
        }
    }
    function cardStyleD(d, person, ctx) {
        const p = person && typeof person === 'object' ? person : {}, c = normCtx(p, ctx), b = d.box, bd = borderFor(d, p, c);
        const sh = isNew('box', b.shape) ? boxShape(d, bd.w) : null, svgMode = sh && sh.svg && !isBulk();
        const radius = sh ? '0' : radiusCss(b), fill = fillFor(d, p, c);
        let s;
        if (svgMode) { // la forme est le SVG derrière le contenu (cardHtml) : la case elle-même n'a ni fond ni trait
            s = `width:${b.width}px;${b.minH ? `min-height:${b.minH}px;` : ''}padding:${b.pad}px;border:0;border-radius:0;background:transparent;${b.text ? `color:${b.text};` : ''}box-shadow:none;`
                + `--td-fill:${fondCss(b, fill)};--td-line:${bd.style === 'none' || !bd.w ? 'transparent' : traitCss(bd.color)};isolation:isolate;${b.shadow ? 'filter:drop-shadow(4px 4px 0 rgba(5,93,255,.28));' : ''}${/^[\d.]+px( [\d.]+px){0,3}$/.test(sh.pad || '') ? `padding:${sh.pad};` : ''}`;
        } else {
            const bi = traitImg(bd); // 🖌 un trait des Cadres : posé en border-image (coins carrés), sinon le style simple comme avant
            s = `width:${b.width}px;${b.minH ? `min-height:${b.minH}px;` : ''}padding:${margeCss(b)};border:${bd.style === 'none' || !bd.w ? '0' : `${bd.w}px ${bi ? 'solid' : bd.style} ${traitCss(bd.color)}`};${bi ? `border-image:${bi};` : ''}border-radius:${radius};`
                + `background:${fondCss(b, fill)};${b.text ? `color:${b.text};` : ''}box-shadow:${b.shadow ? 'var(--shadow-small, 4px 4px 0 rgba(5,93,255,.28))' : 'none'};`;
        }
        const ff = fontStack(d.font.name.f);
        s += `${encreCss(b, fill, person)}font-size:${d.fontSize}px;${ff ? `font-family:${ff};` : ''}${b.shape === 'oval' || sh?.center ? 'text-align:center;' : 'text-align:left;'}`;
        if (b.shape === 'cut' && !b.radiusExact) s += 'clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);';
        if (sh && !svgMode && sh.css) s += String(sh.css).replace(/[<>]/g, '');
        if (nsOn(d, p, c)) { const nn = nsNew(d); s += nn ? String(nn.boxCss || '').replace(/[<>]/g, '') : nsCss(d); }
        return s;
    }
    function cardClassD(d, person, ctx) {
        const p = person && typeof person === 'object' ? person : {}, c = normCtx(p, ctx), nn = nsOn(d, p, c) ? nsNew(d) : null;
        return ['td-card', `td-sex-${sexOf(p)}`, `td-gen-${Math.min(c.gen, 9)}`, c.branch ? `td-br-${c.branch}` : '', c.isRoot ? 'td-root' : '', `td-shape-${slug(d.box.shape)}`,
            nsOn(d, p, c) ? (nn ? `td-ns td-ns-k td-ns-k-${slug(d.ns.kind)}` : `td-ns td-ns-${d.ns.style}`) : '', c.repeatOf ? 'td-repeat' : ''].filter(Boolean).join(' ');
    }
    function nsStyleD(d) { const n = clone(d.ns), nn = nsNew(d); return {...n, text: nsText(d), cls: nn ? `td-ns td-ns-k td-ns-k-${slug(n.kind)}` : `td-ns td-ns-${n.style}`, css: nn ? String(nn.boxCss || '') : nsCss(d), look: nn}; }
    /** le trait nouveau (une liste de couches {stroke, width, dash, opacity…}) ou null (Plein, Tirets, Pointillé : comme avant) */
    function linkLayers(d, color) {
        const L = d.link; if (!L.style || !isNew('linkStyle', L.style) || !SH()?.strokeLayers) return null;
        const r = shTry(() => SH().strokeLayers(L.style, color, L.width, mkFor('link', L.style, L.mk)), null);
        return Array.isArray(r) && r.length ? r.filter(x => x && typeof x === 'object') : null;
    }
    const dashOf = x => (Array.isArray(x) ? x.filter(n => Number.isFinite(Number(n))).join(' ') : typeof x === 'string' && /^[\d.\s,]+$/.test(x) ? x.replace(/,/g, ' ').trim() : '');
    function linkStyleD(d) {
        const L = d.link;
        const color = L.color || 'var(--ink)', layers = linkLayers(d, color);
        const dasharray = layers ? dashOf(layers[0].dash) : L.dash === 'dashed' ? '6 4' : L.dash === 'dotted' ? '2 3' : '';
        const dash = layers ? (!dasharray ? 'solid' : Number(dasharray.split(' ')[0]) <= 2 ? 'dotted' : 'dashed') : L.dash;
        return {shape: L.shape, curve: L.curve, width: L.width, dash, dasharray, color, bySex: L.bySex, male: d.rules.male, female: d.rules.female, style: L.style || L.dash, layers, mk: mkFor('link', L.style, L.mk), shapeMk: mkFor('linkShape', L.shape, L.shapeMk),
            colorFor: parent => { if (!L.bySex || !parent) return color; const s = sexOf(parent); return s === 'm' ? d.rules.male : s === 'f' ? d.rules.female : color; },
            path: (x1, y1, x2, y2, horiz = false) => linkPath(L, x1, y1, x2, y2, horiz)};
    }
    function linkPath(L, x1, y1, x2, y2, horiz) {
        const k = L.curve / 100;
        if (isNew('linkShape', L.shape) && SH()?.linkGeo) { const g = shTry(() => SH().linkGeo(L.shape, x1, y1, x2, y2, {horiz, horizontal: horiz, curve: L.curve, radius: Number(L.mk?.radius) || 0, shapeMk: mkFor('linkShape', L.shape, L.shapeMk)}), ''); if (typeof g === 'string' && /^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+-]*$/.test(g)) return g; }
        if (L.shape === 'none') return '';
        if (L.shape === 'straight') return `M${x1} ${y1} L${x2} ${y2}`;
        if (L.shape === 'curve') return !horiz ? `M${x1} ${y1} C${x1} ${y1 + (y2 - y1) * k} ${x2} ${y2 - (y2 - y1) * k} ${x2} ${y2}` : `M${x1} ${y1} C${x1 + (x2 - x1) * k} ${y1} ${x2 - (x2 - x1) * k} ${y2} ${x2} ${y2}`;
        if (L.shape === 'bracket') {
            const r = Math.min(8 * k + 2, Math.abs(x2 - x1) / 2 || 1, Math.abs(y2 - y1) / 2 || 1), sy = y2 > y1 ? 1 : -1, sx = x2 > x1 ? 1 : -1;
            if (!horiz) { const m = (y1 + y2) / 2; return `M${x1} ${y1} V${m - sy * r} Q${x1} ${m} ${x1 + sx * r} ${m} H${x2 - sx * r} Q${x2} ${m} ${x2} ${m + sy * r} V${y2}`; }
            const m = (x1 + x2) / 2; return `M${x1} ${y1} H${m - sx * r} Q${m} ${y1} ${m} ${y1 + sy * r} V${y2 - sy * r} Q${m} ${y2} ${m + sx * r} ${y2} H${x2}`;
        }
        const m = !horiz ? (y1 + y2) / 2 : (x1 + x2) / 2;
        return !horiz ? `M${x1} ${y1} V${m} H${x2} V${y2}` : `M${x1} ${y1} H${m} V${y2} H${x2}`;
    }
    /** 🖼 Mon image : une couche au-dessus du fond (pâlie selon son opacité) */
    function imgLayer(img) {
        if (!img?.media?.file) return '';
        const a = Math.round((1 - img.opacity / 100) * 100) / 100, size = {cover: 'cover', contain: 'contain', stretch: '100% 100%', tile: 'auto'}[img.fit] || 'cover';
        return `linear-gradient(rgba(255,255,255,${a}),rgba(255,255,255,${a})),url('media/${encodeURIComponent(img.media.file)}') ${img.pos === 'top' ? 'center top' : img.pos === 'bottom' ? 'center bottom' : 'center'}/${size} ${img.fit === 'tile' ? 'repeat' : 'no-repeat'}`;
    }
    function bgCss(d) {
        let base = bgOld(d);
        if (isNew('bg', d.bg.kind) && SH()?.bgCss) { const r = shTry(() => SH().bgCss({...clone(d.bg), mk: mkFor('bg', d.bg.kind, {layers: d.bg.layers, img: d.bg.img})}), ''); if (typeof r === 'string' && r.trim() && !/[<>{};]/.test(r.replace(/data:image\/svg\+xml;utf8,/g, ''))) base = r.trim(); } // les tuiles du catalogue (app-fond.js) : « ;utf8, » permis, leur dessin est encodé
        const im = d.bg.img && !/url\(/.test(base) ? imgLayer(d.bg.img) : '';
        return im ? `${im},${base === 'transparent' ? 'var(--white, #fff)' : base}` : base;
    }
    function bgOld(d) {
        const b = d.bg, c1 = b.c1 || 'var(--white, #fff)';
        if (b.kind === 'grad') return `linear-gradient(180deg,${c1},${b.c2})`;
        if (b.kind === 'paper') return `radial-gradient(circle at 30% 20%,${c1},${b.c2})`;
        if (b.kind === 'grid') return `linear-gradient(${b.c2} 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,${b.c2} 1px,transparent 1px) 0 0/20px 20px,${c1}`;
        return b.c1 || 'transparent';
    }
    function legendHtmlD(d) {
        const items = [], sw = (css, label) => `<span class="td-leg-it"><i style="${css}"></i>${esc(label)}</span>`;
        if (d.legend) {
            if (d.box.fill === 'sex') items.push(sw(`background:${d.box.male}`, t('Homme')), sw(`background:${d.box.female}`, t('Femme')));
            if (d.box.fill === 'branch') items.push(sw('background:#e7f0ff', t('Branche paternelle')), sw('background:#ffeef3', t('Branche maternelle')));
            if (d.rules.sex) items.push(sw(`border:3px solid ${d.rules.male}`, t('Trait : homme')), sw(`border:3px solid ${d.rules.female}`, t('Trait : femme')));
            if (d.rules.branch) items.push(sw(`border:3px solid ${d.rules.pat}`, t('Trait : branche paternelle')), sw(`border:3px solid ${d.rules.mat}`, t('Trait : branche maternelle')));
            if (d.rules.root) items.push(sw(`border:${Math.min(5, d.rules.rootWidth)}px solid ${d.border.color || 'currentColor'}`, t('Personne de départ')));
        }
        if (d.ns.on && d.ns.legend && nsNew(d)) items.push(sw(`${String(nsNew(d).boxCss || '').replace(/[<>"]/g, '')};width:14px;height:10px;display:inline-block;border:2px dashed ${d.ns.color}`, `⚠ ${t('Sans source')}`));
        else if (d.ns.on && d.ns.legend) {
            const n = d.ns, css = n.style === 'dashed' || n.style === 'outline' ? `border:2px ${n.style === 'dashed' ? 'dashed' : 'solid'} ${n.color}` : n.style === 'fade' ? `background:currentColor;opacity:${n.opacity / 100}` : n.style === 'hatch' ? `background:repeating-linear-gradient(45deg,${n.color} 0 2px,transparent 2px 5px)` : `background:${n.color}`;
            items.push(sw(css, `⚠ ${t('Sans source')}`));
        }
        return items.length ? `<div class="td-legend"${d.title.legendColor ? ` style="color:${d.title.legendColor}"` : ''}>${items.join('')}</div>` : '';
    }
    function titleHtmlD(d, o = {}) {
        if (!d.title.on) return '';
        const name = String(o.name || '').trim(), I = globalThis.LCNDA_I18N, said = d.title.text || t('Ascendance de {personne}'), raw = I?.frElide && I.lang === 'fr' ? I.frElide(said, {personne: name}) : said; // « d’Anne »
        const txt = raw.replace(/\{personne\}/g, () => name).replace(/\s+/g, ' ').trim();
        return txt ? `<div class="td-title" style="font-size:${d.title.size}px;${d.title.color ? `color:${d.title.color};` : ''}${escA(roleCss(d.font.title, d.font.title.f !== d.font.name.f))}">${esc(txt)}</div>` : '';
    }
    const TD_CLASSES = ['td-on', 'td-l-elbow', 'td-l-straight', 'td-l-curve', 'td-l-bracket', 'td-l-none', 'td-o-up', 'td-o-down', 'td-o-right', 'td-o-fan', 'td-band'];
    function applyToD(d, el) {
        if (!el || !el.classList) return;
        el.classList.remove(...TD_CLASSES); Array.from(el.classList).forEach(c => { if (/^td-l-x-/.test(c)) el.classList.remove(c); });
        const newShape = isNew('linkShape', d.link.shape), L = linkStyleD(d);
        el.classList.add('td-on', newShape ? 'td-l-elbow' : `td-l-${d.link.shape}`, `td-o-${d.layout.orient}`); if (newShape) el.classList.add('td-l-x', `td-l-x-${slug(d.link.shape)}`); if (d.layout.band.on) el.classList.add('td-band');
        const ff = fontStack(d.font.name.f), mr = Number(L.mk?.radius);
        const v = {
            '--td-link-color': d.link.color || 'var(--ink)', '--td-link-w': `${d.link.width}px`, '--td-link-style': L.dash,
            '--td-bg': bgCss(d), '--td-font': ff || 'inherit', '--td-fs': `${d.fontSize}px`, '--td-text': d.box.text || 'inherit',
            '--td-gap-x': `${d.layout.gapX}px`, '--td-gap-y': `${d.layout.gapY}px`, '--td-box-w': `${d.box.width}px`, '--td-radius': `${L.layers && Number.isFinite(mr) && mr ? mr : Math.round(d.link.curve / 100 * 18)}px`,
        };
        Object.entries(v).forEach(([k, x]) => el.style.setProperty(k, x));
        // 🧩 un fond du catalogue commun (app-fond-partout.js) : marqué, pour la case « Sans le fond » des exports des 📊 Graphiques
        if (el.dataset) { if (/^(fond|perso):/.test(String(d.bg?.kind || ''))) el.dataset.tdFond = String(d.bg.kind); else delete el.dataset.tdFond; }
        // les polices des autres textes (titre, bandes), et le trait nouveau en CSS (la boîte à formes : des variables --td-…)
        const extra = {'--td-font-title': fontStack(d.font.title.f) || 'inherit', '--td-font-band': fontStack(d.font.band.f) || 'inherit'};
        if (L.layers && SH()?.linkCss) String(shTry(() => SH().linkCss(d), '') || '').split(';').forEach(x => { const m = x.match(/^\s*(--td-[\w-]+)\s*:\s*([^<>{}]+?)\s*$/); if (m) extra[m[1]] = m[2]; });
        Object.entries(extra).forEach(([k, x]) => el.style.setProperty(k, x));
    }

    /* ── les bandes : nom écrit (choix d'avant, préréglages de la boîte, ✎ Mes propres noms, numérotation) et dessin nouveau ── */
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    function bandLabel(d, g) {
        const b = d.layout.band;
        const oldName = k => (k === 'num' ? t('Génération {n}', {n: g + 1}) : k === 'sosa' ? (g ? t('Sosa {a}–{b}', {a: 2 ** g, b: 2 ** (g + 1) - 1}) : 'Sosa 1') : t(GENWORD[Math.min(g, GENWORD.length - 1)]));
        let base;
        if (b.names === 'custom') base = b.custom[g] ?? '' ; else if (String(b.names).startsWith('preset:')) { const pr = newOf('names').find(x => x.k === b.names); base = pr && typeof pr.names === 'function' ? String(shTry(() => pr.names(g), '') || '') : ''; if (!base) base = oldName('word'); } else base = oldName(b.names);
        if (b.names === 'custom' && !base && g >= 5) base = t('Génération {n}', {n: g + 1});
        if (b.num === 'none') return base;
        const n = {roman: `${ROMAN[g] || g + 1}.`, arabic: `${g + 1}.`, ordinal: g ? t('{n}e', {n: g + 1}) : t('1re'), alpha: `${'ABCDEFGHIJKL'[g] || g + 1}.`}[b.num] || '';
        return b.numPos === 'before' ? `${n} ${base}`.trim() : base ? `${base} (${n.replace(/\.$/, '')})` : n.replace(/\.$/, '');
    }
    function bandLookNew(d, g) {
        const b = d.layout.band; if (!SH()?.bandLook) return null;
        const r = shTry(() => SH().bandLook(b.kind, g, mkFor('band', b.kind, b.mk), {color: b.color || '#0066cc', label: bandLabel(d, g), years: [1932, 1903, 1873, 1845][g] ? t('vers {y}', {y: String([1932, 1903, 1873, 1845][g])}) : ''}), null);
        return r && typeof r === 'object' ? {css: String(r.css || '').replace(/[<>"]/g, ''), html: String(r.html || '')} : null;
    }
    /** un lien en plusieurs couches (trait double, ombré, ruban…) de la boîte à formes */
    function linkLayerPaths(dd, L, col, d) {
        return L.layers.map(ly => { const da = dashOf(ly.dash), st = HEX.test(String(ly.stroke || '')) ? ly.stroke : col, w = Number(ly.width) > 0 ? Math.min(40, Number(ly.width)) : L.width, op = Number(ly.opacity);
            return `<path d="${dd}" fill="none" stroke="${esc(st)}" stroke-width="${w}"${da ? ` stroke-dasharray="${da}"` : ''}${Number.isFinite(op) && op < 1 ? ` stroke-opacity="${op}"` : ''}${['round', 'square', 'butt'].includes(ly.cap || L.mk?.cap) ? ` stroke-linecap="${ly.cap || L.mk.cap}"` : ''}/>`; }).join('');
    }

    /* ── l'arbre fictif de l'aperçu (familles MAZAUD, LACOMBE, DURAND, VALOMBRE) ── */
    const DEMO = {
        1: {first_name: 'Jeanne', last_name: 'MAZAUD', gender: 'female', birth_date: '12/03/1932', birth_place: 'Tulle', death_date: '04/11/2019', death_place: 'Brive', occupation: 'Institutrice', kids: 3, src: 4, living_status: 'deceased', custom: '« la Jeannette »', labels: ['Branche Corrèze'], marr_date: '1955', partners: ['Paul DURAND']},
        2: {first_name: 'Pierre', last_name: 'MAZAUD', gender: 'male', birth_date: '02/07/1901', birth_place: 'Tulle', death_date: '18/01/1975', death_place: 'Tulle', occupation: 'Menuisier', kids: 4, src: 2, living_status: 'deceased'},
        3: {first_name: 'Marie', last_name: 'LACOMBE', gender: 'female', birth_date: '21/09/1905', birth_place: 'Égletons', death_date: '03/05/1988', death_place: 'Tulle', occupation: 'Couturière', kids: 4, src: 3, living_status: 'deceased'},
        4: {first_name: 'Louis', last_name: 'MAZAUD', gender: 'male', birth_date: '14/02/1870', birth_place: 'Naves', death_date: '30/08/1940', death_place: 'Naves', occupation: 'Cultivateur', kids: 6, src: 1, living_status: 'deceased'},
        5: {first_name: 'Rose', last_name: 'DURAND', gender: 'female', birth_date: '1874', birth_place: 'Naves', death_date: '1951', occupation: 'Ménagère', kids: 6, src: 0, living_status: 'unknown', nosource: true},
        6: {first_name: 'Antoine', last_name: 'LACOMBE', gender: 'male', birth_date: '05/12/1872', birth_place: 'Égletons', death_date: '1930', death_place: 'Égletons', occupation: 'Forgeron', kids: 2, src: 0, living_status: 'deceased', nosource: true},
        7: {first_name: 'Odile', last_name: 'VALOMBRE', gender: 'female', birth_date: '28/04/1878', birth_place: 'Meymac', death_date: '17/02/1960', death_place: 'Égletons', kids: 2, src: 2, living_status: 'deceased'},
    };
    const GENWORD = [N('Moi'), N('Parents'), N('Grands-parents')];
    const demoCtx = s => ({sosa: s, gen: Math.floor(Math.log2(s)), isRoot: s === 1, nosource: !!DEMO[s].nosource});
    function previewHtml(d, avail = 600, zoom = 1, measuredH = 0, pvName = '', showNs = marksShown()) {
        d = clean(d); d.ns.on = !!showNs; // l'aperçu montre le dessin « sans source » si les repères sont montrés (ou dans l'onglet « Sans source »)
        const G = 3, bw = d.box.width, gx = d.layout.gapX, gy = d.layout.gapY;
        const lines = d.fields.filter(f => f.on && f.k !== 'photo').length, ph = d.fields.some(f => f.on && f.k === 'photo') ? 30 : 0;
        const bh = Math.max(measuredH, d.box.minH, Math.round(ph + lines * d.fontSize * 1.3 + 2 * d.box.pad + 4), 34);
        const title = titleHtmlD(d, {name: pvName || 'Jeanne MAZAUD'}), legend = legendHtmlD(d);
        const topPad = title ? d.title.size + 22 : 12, botPad = legend ? 34 : 12, leftPad = d.layout.band.on && d.layout.orient !== 'right' ? 96 : 12;
        let Wd, H, inner = '';
        if (d.layout.orient === 'fan') {
            const R0 = 62, ring = 74 + gy / 3, R = R0 + (G - 1) * ring; Wd = 2 * R + 40; const cx = Wd / 2, cy = topPad + R + 4; H = cy + 14 + botPad;
            const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
            let svg = '';
            for (let s = 1; s < 2 ** G; s++) {
                const p = DEMO[s], c = normCtx(p, demoCtx(s)), g = c.gen, i = s - 2 ** g, b = borderFor(d, p, c), ns = nsOn(d, p, c);
                const stroke = ns && (d.ns.style === 'dashed' || d.ns.style === 'outline') ? d.ns.color : b.color, sw = ns && (d.ns.style === 'dashed' || d.ns.style === 'outline') ? d.ns.width : b.style === 'none' ? 0 : b.w;
                const dash = ns && d.ns.style === 'dashed' ? '6 3' : b.style === 'dashed' ? '6 3' : b.style === 'dotted' ? '2 3' : '';
                const fill = ns && d.ns.style === 'color' ? mix(d.ns.color, '#ffffff', .82) : fillFor(d, p, c), op = ns && d.ns.style === 'fade' ? d.ns.opacity / 100 : 1;
                const txt = d.box.text || 'currentColor', fs = d.fontSize, a = dash ? ` stroke-dasharray="${dash}"` : '';
                const nm = esc(firstOf(p)), ln = esc(lastOf(p)), yr = esc(`${yearOf(p.birth_date) || '?'}–${yearOf(p.death_date) || ''}`);
                if (!g) { svg += `<path d="M${cx - R0} ${cy} A${R0} ${R0} 0 0 1 ${cx + R0} ${cy} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${a} opacity="${op}"/><text x="${cx}" y="${cy - 30}" text-anchor="middle" font-size="${fs + 1}" font-weight="700" fill="${txt}">${nm}</text><text x="${cx}" y="${cy - 14}" text-anchor="middle" font-size="${fs}" fill="${txt}">${ln}</text>`; continue; }
                const a0 = Math.PI + i * Math.PI / 2 ** g, a1 = a0 + Math.PI / 2 ** g, r1 = R0 + (g - 1) * ring + 4, r2 = r1 + ring - 6;
                const [x1, y1] = pt(r1, a0), [x2, y2] = pt(r2, a0), [x3, y3] = pt(r2, a1), [x4, y4] = pt(r1, a1);
                svg += `<path d="M${x1} ${y1} L${x2} ${y2} A${r2} ${r2} 0 0 1 ${x3} ${y3} L${x4} ${y4} A${r1} ${r1} 0 0 0 ${x1} ${y1} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${a} opacity="${op}"/>`;
                const am = (a0 + a1) / 2, [tx, ty] = pt((r1 + r2) / 2, am); let rot = am * 180 / Math.PI + 90; if (g === 2) rot -= 90;
                svg += `<g transform="translate(${tx} ${ty}) rotate(${rot})" fill="${txt}"><text text-anchor="middle" font-size="${fs}" font-weight="700" y="-4">${nm}</text><text text-anchor="middle" font-size="${fs - 1}" y="9">${ln}</text><text text-anchor="middle" font-size="${fs - 2}" y="21">${yr}</text></g>`;
                if (ns && d.ns.style === 'dot') { const [bx, by] = pt(r2 - 10, a1 - 0.08); svg += `<circle cx="${bx}" cy="${by}" r="5" fill="${d.ns.color}" stroke="#000"/>`; }
                if (ns && d.ns.style === 'text') { const [bx, by] = pt(r1 + 9, am); svg += `<text x="${bx}" y="${by}" text-anchor="middle" font-size="9" font-weight="700" fill="${d.ns.color}">${esc(nsText(d))}</text>`; }
            }
            inner = `<svg class="td-pv-links" width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${svg}</svg>`;
        } else {
            const horiz = d.layout.orient === 'right', slots = 2 ** (G - 1), pos = {};
            if (!horiz) {
                Wd = leftPad + slots * (bw + gx) + 12; H = topPad + G * bh + (G - 1) * gy + botPad;
                for (let s = 1; s < 2 ** G; s++) { const g = Math.floor(Math.log2(s)), i = s - 2 ** g, span = slots / 2 ** g; const row = d.layout.orient === 'down' ? g : G - 1 - g; pos[s] = {x: leftPad + (i * span + span / 2) * (bw + gx) - bw / 2, y: topPad + row * (bh + gy)}; }
            } else {
                const rowH = bh + gx; Wd = 12 + G * bw + (G - 1) * gy + 12; H = topPad + 16 + slots * rowH + botPad;
                for (let s = 1; s < 2 ** G; s++) { const g = Math.floor(Math.log2(s)), i = s - 2 ** g, span = slots / 2 ** g; pos[s] = {x: 12 + g * (bw + gy), y: topPad + 16 + (i * span + span / 2) * rowH - bh / 2}; }
            }
            const L = linkStyleD(d), seenJ = new Set(), dblBg = HEX.test(d.bg.c1 || '') ? d.bg.c1 : 'var(--white, #fff)'; let links = '';
            if (d.link.shape !== 'none') for (let s = 2; s < 2 ** G; s++) {
                const c = pos[s >> 1], p = pos[s]; let x1, y1, x2, y2;
                if (!horiz) { x1 = c.x + bw / 2; x2 = p.x + bw / 2; const up = d.layout.orient !== 'down'; y1 = up ? c.y : c.y + bh; y2 = up ? p.y + bh : p.y; }
                else { y1 = c.y + bh / 2; y2 = p.y + bh / 2; x1 = c.x + bw; x2 = p.x; }
                if ((L.layers || isNew('linkShape', d.link.shape)) && SH()?.linksSvg) { const col = L.colorFor(DEMO[s]); links += String(shTry(() => SH().linksSvg([[x1, y1, x2, y2]], {shape: d.link.shape, shapeMk: L.shapeMk, style: d.link.style || d.link.dash, color: HEX.test(col) ? col : '#080808', width: d.link.width, mk: L.mk, curve: d.link.curve, horiz, bh, uid: `tdpv${s}`, inner: true, seen: seenJ, bg: dblBg}), '') || ''); }
                else if (L.layers) { const dd = L.path(x1, y1, x2, y2, horiz), col = L.colorFor(DEMO[s]); links += linkLayerPaths(dd, L, col, d); }
                else links += `<path d="${L.path(x1, y1, x2, y2, horiz)}" fill="none" stroke="${L.colorFor(DEMO[s])}" stroke-width="${L.width}"${L.dasharray ? ` stroke-dasharray="${L.dasharray}"` : ''}/>`;
            }
            let band = '';
            if (d.layout.band.on) for (let g = 0; g < G; g++) {
                const lab = bandLabel(d, g), bk = d.layout.band.kind, look = isNew('band', bk) ? bandLookNew(d, g) : null, lc = roleCss(d.font.band, d.font.band.f !== d.font.name.f), ls = lc ? ` style="${escA(lc)}"` : '';
                const yrs = bk === 'ruler' ? `<br><span class="td-pv-yr">${esc(t('vers {y}', {y: String([1932, 1903, 1873][g])}))}</span>` : '';
                if (look) {
                    const y = !horiz ? topPad + (d.layout.orient === 'down' ? g : G - 1 - g) * (bh + gy) - gy / 2 : topPad;
                    const labH = look.html ? `<span class="td-pv-bl"${ls}>${look.html}</span>` : `<span${ls}>${esc(lab)}</span>`;
                    band += !horiz ? `<div class="td-pv-band td-pv-band-x" style="top:${y}px;height:${bh + gy}px;${look.css}">${labH}</div>`
                        : `<div class="td-pv-band td-pv-band-h td-pv-band-x" style="top:${topPad}px;left:${12 + g * (bw + gy)}px;width:${bw}px;${look.css}">${labH}</div>`;
                    continue;
                }
                if (!horiz) {
                    const row = d.layout.orient === 'down' ? g : G - 1 - g, y = topPad + row * (bh + gy) - gy / 2;
                    const st = bk === 'stripes' ? (g % 2 ? 'background:rgba(5,93,255,.08);' : '') : bk === 'band' ? `background:${g % 2 ? 'rgba(0,0,0,.05)' : 'rgba(0,0,0,.02)'};border-top:1px solid rgba(0,0,0,.08);` : bk === 'ruler' ? 'border-top:1px dashed #888;' : '';
                    band += `<div class="td-pv-band" style="top:${y}px;height:${bh + gy}px;${st}"><span${ls}>${esc(lab)}${yrs}</span></div>`;
                } else band += `<div class="td-pv-band td-pv-band-h" style="top:${topPad}px;left:${12 + g * (bw + gy)}px;width:${bw}px${lc ? ';' + escA(lc) : ''}">${esc(lab)}</div>`;
            }
            const boxes = Object.entries(pos).map(([s, q]) => { const p = DEMO[s], c = demoCtx(+s); return `<div class="${cardClassD(d, p, c)}" title="${esc(`${firstOf(p)} ${lastOf(p)}`)}" style="position:absolute;left:${q.x}px;top:${q.y}px;min-height:${bh}px;${cardStyleD(d, p, c)}">${cardHtmlD(d, p, c)}</div>`; }).join('');
            inner = `${band}<svg class="td-pv-links" width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${links}</svg>${boxes}`;
        }
        const z = Math.max(0.2, Math.min(zoom, avail / Wd));
        const font = fontStack(d.font.name.f) ? `font-family:${escA(fontStack(d.font.name.f))};` : '', bgc = bgCss(d);
        const html = `<div class="td-pv-fit" style="width:${Math.floor(Wd * z)}px;height:${Math.ceil(H * z)}px"><div class="td-pv-canvas" style="width:${Wd}px;height:${H}px;transform:scale(${z});background:${bgc === 'transparent' ? 'var(--white, #fff)' : escA(bgc)};${d.box.text ? `color:${d.box.text};` : ''}${font}">${title}${inner}${legend ? `<div class="td-pv-legend">${legend}</div>` : ''}</div></div>`;
        return {html, W: Wd, H, bh, zoom: z};
    }

    /* ── designs gardés ('genealogie-tree-designs') ── */
    const readList = () => { const v = readJSON(KEY_LIST); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const writeList = st => { try { localStorage.setItem(KEY_LIST, JSON.stringify(st)); } catch (_) { throw new Error(t('Plus de place pour enregistrer ce design.')); } };
    const rows = () => Object.entries(readList()).filter(([, x]) => x && typeof x === 'object' && typeof x.name === 'string').sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr'));
    const freshId = st => { let n = Date.now(); while (st[String(n)]) n++; return String(n); };
    const fileName = name => `${(String(name || 'design').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'design').slice(0, 60)}.lcnda-arbre.json`;
    function download(design) {
        const d = clean(design), tr = /^perso:/.test(d.border.trait) ? shTry(() => CAD()?.traits?.get?.(d.border.trait), null) : null; // ✏️ un de « Mes traits » part avec le design
        const blob = new Blob([JSON.stringify({lcnda: 'design-arbre', version: VER, design: d, ...(tr ? {traits: [tr]} : {})}, null, 2)], {type: 'application/json'});
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(d.name || t('Mon design')); document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    }
    /** un fichier .lcnda-arbre.json → le design validé, ou une erreur lisible */
    function parseImport(text) {
        if (typeof text !== 'string' || text.length > 300000) throw new Error(t('Ce fichier est trop gros pour un design d’arbre.'));
        let j; try { j = JSON.parse(text); } catch (_) { throw new Error(t('Ce fichier n’est pas un design d’arbre LCNDA.')); }
        if (!j || typeof j !== 'object' || j.lcnda !== 'design-arbre' || !j.design || typeof j.design !== 'object' || Array.isArray(j.design)) throw new Error(t('Ce fichier n’est pas un design d’arbre LCNDA.'));
        if (Number(j.version) > VER || Number(j.design.v) > VER) throw new Error(t('Ce design vient d’une version plus récente de l’application.'));
        const d = clean(j.design); if (!d.name) d.name = t('Design importé');
        if (Array.isArray(j.traits) && j.traits.length) Object.defineProperty(d, 'traits', {value: j.traits.slice(0, 4), enumerable: false}); // (ajoutés à « Mes traits » à l'import)
        return d;
    }
    /** ✏️ le trait à moi venu avec un design (fichier) : ajouté à « Mes traits » s'il n'y est pas (validé par les 🖌 Cadres) */
    function addTraits(list) {
        const T = CAD()?.traits; if (!Array.isArray(list) || !list.length || !T?.read || !T?.write || !T?.cleanList) return;
        const have = T.read(), ids = new Set(have.map(x => x.id)), add = shTry(() => T.cleanList(list), []).filter(x => !ids.has(x.id));
        if (add.length) shTry(() => T.write([...have, ...add]));
    }
    const pickFile = () => new Promise(res => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; document.body.appendChild(inp);
        inp.dataset.kDirect = ''; inp.addEventListener('cancel', () => { inp.remove(); res(null); }, {once: true});
        inp.addEventListener('change', async () => { const f = inp.files?.[0]; inp.remove(); if (!f) return res(null); try { res(await f.text()); } catch (_) { res(null); } }, {once: true});
        inp.click();
    });

    /* ── l'éditeur ── */
    const TABS = [['layout', N('Disposition')], ['links', N('Liens')], ['boxes', N('Cases')], ['content', N('Contenu')], ['ns', N('Sans source')], ['bg', N('Fond et titre')], ['font', N('Police et thème')]];
    const o2 = (...a) => a.map(([v, l]) => [v, l]);
    const STYLE_OPTS = o2(['solid', N('Plein')], ['dashed', N('Tirets')], ['dotted', N('Pointillé')], ['double', N('Double')]);
    const NS_STYLES = [['dashed', N('Contour pointillé')], ['outline', N('Contour plein')], ['hatch', N('Hachures')], ['dot', N('Pastille')], ['color', N('Couleur de la case')], ['fade', N('Case pâlie (opacité)')], ['text', N('Texte')]];
    /** les listes de tuiles : d'abord les choix d'avant (mêmes clés, même dessin), puis ceux de la boîte à formes, puis « Mes … » et « ✎ Créer » */
    const TILES = {
        names: {path: 'layout.band.names', old: o2(['num', N('Génération 1, 2, 3…')], ['word', N('Parents, Grands-parents…')], ['sosa', N('Sosa 2–3, 4–7…')]), make: N('✎ Mes propres noms')},
        band: {path: 'layout.band.kind', old: o2(['band', N('Bande')], ['stripes', N('Rayures alternées')], ['label', N('Étiquette seule')], ['ruler', N('Règle avec années')]), make: N('✎ Créer la mienne')},
        linkShape: {path: 'link.shape', old: o2(['elbow', N('Coudés (équerre)')], ['straight', N(SENS('Droits', 'straight'))], ['curve', N('Courbes')], ['bracket', N('Accolade')], ['none', N('Aucun lien')]), make: N('✎ Créer la mienne')},
        linkStyle: {path: 'link.style', old: o2(['solid', N('Plein')], ['dashed', N('Tirets')], ['dotted', N('Pointillé')]), cur: d => d.link.style || d.link.dash, make: N('✎ Créer le mien')},
        box: {path: 'box.shape', old: o2(['rect', N('Rectangle')], ['round', N(SENS('Arrondi', 'rounded'))], ['pill', N('Pilule')], ['cut', N('Coins coupés')], ['oval', N('Médaillon ovale')]), make: N('✎ Créer la mienne')},
        ns: {path: 'ns.kind', old: NS_STYLES, cur: d => d.ns.kind || d.ns.style, make: N('✎ Créer le mien')},
        bg: {path: 'bg.kind', old: o2(['plain', N('Uni')], ['grad', N('Dégradé')], ['paper', N('Papier ancien')], ['grid', N('Quadrillage')]), make: N('✎ Créer le mien')},
    };
    const MINE_LABEL = {band: N('Mes bandes'), link: N('Mes liens'), linkShape: N('Mes formes de liens'), box: N('Mes formes'), ns: N('Mes repères'), bg: N('Mes fonds')};
    const SH_TILE = {names: 'bandName', band: 'band', linkShape: 'linkShape', linkStyle: 'link', box: 'box', ns: 'ns', bg: 'bg'}; // la catégorie de tile() dans la boîte
    const PANES = {
        layout: [
            {k: 'layout.orient', type: 'seg', label: N('Forme'), opts: o2(['up', N('Ascendants, de bas en haut')], ['down', N('Ascendants, de haut en bas')], ['right', N('Ascendants, de gauche à droite')], ['fan', N('Éventail (demi-cercle)')])},
            {k: 'layout.gapX', type: 'range', label: N('Écart entre cases'), min: 0, max: 80, step: 1, unit: 'px'},
            {k: 'layout.gapY', type: 'range', label: N('Écart entre générations'), min: 8, max: 160, step: 2, unit: 'px'},
            {k: 'layout.band.on', type: 'toggle', label: N('Bande des générations')},
            {type: 'head', label: N('Nom de bande'), show: d => d.layout.band.on},
            {type: 'tiles', cat: 'names', show: d => d.layout.band.on},
            {type: 'bandNames', show: d => d.layout.band.on && d.layout.band.names === 'custom'},
            {k: 'layout.band.num', type: 'seg', label: N('Numérotation'), opts: o2(['none', N('Aucune')], ['roman', 'I, II…'], ['arabic', '1, 2…'], ['ordinal', N('1re, 2e…')], ['alpha', 'A, B…']), show: d => d.layout.band.on},
            {k: 'layout.band.numPos', type: 'seg', label: N('Place du numéro'), opts: o2(['before', N('Avant le nom')], ['after', N('Après, entre parenthèses')]), show: d => d.layout.band.on && d.layout.band.num !== 'none'},
            {type: 'head', label: N('Dessin de la bande'), show: d => d.layout.band.on},
            {k: 'layout.band.color', type: 'color', label: N('Couleur de la bande'), none: true, show: d => d.layout.band.on && !!SH()},
            {type: 'tiles', cat: 'band', show: d => d.layout.band.on},
        ],
        links: [
            {type: 'head', label: N('Forme')},
            {type: 'tiles', cat: 'linkShape'},
            {k: 'link.curve', type: 'range', label: N('Courbure'), min: 0, max: 100, step: 5, unit: '%', show: d => d.link.shape === 'curve' || d.link.shape === 'bracket' || (isNew('linkShape', d.link.shape) && d.link.shape !== 'custom' && !MINE_RE.test(d.link.shape))},
            {type: 'head', label: N('Style du trait'), show: d => d.link.shape !== 'none'},
            {type: 'tiles', cat: 'linkStyle', show: d => d.link.shape !== 'none'},
            {k: 'link.width', type: 'range', label: N('Épaisseur'), min: 0.5, max: 10, step: 0.5, unit: 'px', show: d => d.link.shape !== 'none'},
            {k: 'link.color', type: 'color', label: N('Couleur'), none: true, show: d => d.link.shape !== 'none' && !d.link.bySex},
            {k: 'link.bySex', type: 'toggle', label: N('Couleur du parent (homme / femme)'), show: d => d.link.shape !== 'none'},
        ],
        boxes: [
            {type: 'head', label: N('Forme')},
            {type: 'tiles', cat: 'box'},
            {k: 'box.radius', type: 'range', label: N(SENS('Arrondi', 'rounded')), min: 0, max: 40, step: 1, unit: 'px', show: d => d.box.shape === 'round' && !d.box.radiusExact},
            {k: 'box.radiusExact', type: 'toggle', label: N('Régler les coins en pixels'), show: d => OLD.box.includes(d.box.shape)},
            {k: 'box.radiusAll', type: 'range', label: N('Arrondi des coins'), min: 0, max: 60, step: 1, unit: 'px', show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact && !d.box.radiusEach},
            {k: 'box.radiusEach', type: 'toggle', label: N('Coin par coin'), show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact},
            {k: 'box.rTL', type: 'range', label: N('Haut gauche'), min: 0, max: 60, step: 1, unit: 'px', show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rTR', type: 'range', label: N('Haut droit'), min: 0, max: 60, step: 1, unit: 'px', show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rBR', type: 'range', label: N('Bas droit'), min: 0, max: 60, step: 1, unit: 'px', show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rBL', type: 'range', label: N('Bas gauche'), min: 0, max: 60, step: 1, unit: 'px', show: d => OLD.box.includes(d.box.shape) && d.box.radiusExact && d.box.radiusEach},
            {k: 'box.width', type: 'range', label: N('Largeur'), min: 60, max: 320, step: 5, unit: 'px'},
            {k: 'box.pad', type: 'range', label: N('Marge intérieure'), min: 0, max: 30, step: 1, unit: 'px'},
            {k: 'box.fill', type: 'seg', label: N('Fond'), opts: o2(['sex', N('Selon le sexe')], ['gen', N('Selon la génération')], ['branch', N('Selon la branche')], ['one', N('Une seule couleur')])},
            {k: 'box.male', type: 'color', label: d => (d.box.fill === 'one' ? N('Couleur du fond') : N('Homme')), show: d => d.box.fill === 'sex' || d.box.fill === 'one'},
            {k: 'box.female', type: 'color', label: N('Femme'), show: d => d.box.fill === 'sex'},
            {k: 'box.other', type: 'color', label: N('Sexe non renseigné'), show: d => d.box.fill === 'sex' || d.box.fill === 'branch'},
            {k: 'box.text', type: 'color', label: N('Texte'), none: true},
            {k: 'box.shadow', type: 'toggle', label: N('Ombre décalée bleue')},
            {type: 'head', label: N('Le trait autour d’une personne')},
            {k: 'border.width', type: 'range', label: N('Épaisseur'), min: 0, max: 10, step: 0.5, unit: 'px'},
            {k: 'border.style', type: 'borderStyle', label: N('Style'), opts: [...STYLE_OPTS, ['none', N('Aucun')]]},
            {k: 'border.color', type: 'color', label: N('Couleur'), none: true},
            {type: 'traitHint', show: d => !!d.border.trait},
            {type: 'head', label: N('Règles (la dernière qui s’applique gagne)')},
            {k: 'rules.sex', type: 'toggle', label: N('Par sexe')},
            {k: 'rules.male', type: 'color', label: N('Homme'), show: d => d.rules.sex},
            {k: 'rules.female', type: 'color', label: N('Femme'), show: d => d.rules.sex},
            {k: 'rules.gen', type: 'toggle', label: N('Par génération : plus fin en s’éloignant')},
            {k: 'rules.genStep', type: 'range', label: N('En moins par génération'), min: 0.1, max: 2, step: 0.1, unit: 'px', show: d => d.rules.gen},
            {k: 'rules.genColor', type: 'color', label: N('Couleur, plus pâle en s’éloignant'), none: true, show: d => d.rules.gen},
            {k: 'rules.branch', type: 'toggle', label: N('Par branche')},
            {k: 'rules.pat', type: 'color', label: N('Branche paternelle'), show: d => d.rules.branch},
            {k: 'rules.mat', type: 'color', label: N('Branche maternelle'), show: d => d.rules.branch},
            {k: 'rules.status', type: 'toggle', label: N('Par statut')},
            {k: 'rules.deadStyle', type: 'seg', label: N('Défunt'), opts: STYLE_OPTS, show: d => d.rules.status},
            {k: 'rules.deadColor', type: 'color', label: N('Couleur : défunt'), none: true, show: d => d.rules.status},
            {k: 'rules.checkStyle', type: 'seg', label: N('« À vérifier »'), opts: STYLE_OPTS, show: d => d.rules.status},
            {k: 'rules.checkColor', type: 'color', label: N('Couleur : « à vérifier »'), none: true, show: d => d.rules.status},
            {k: 'rules.root', type: 'toggle', label: N('La personne de départ')},
            {k: 'rules.rootWidth', type: 'range', label: N('Son trait'), min: 0, max: 12, step: 0.5, unit: 'px', show: d => d.rules.root},
            {k: 'rules.rootColor', type: 'color', label: N('Couleur de son trait'), none: true, show: d => d.rules.root},
        ],
        ns: [ // montré ou non : 🧷 Repères (le même réglage, nsShow) ; le reste dit comment c'est dessiné
            {type: 'nsShow'},
            {type: 'head', label: N('Dessin')},
            {type: 'tiles', cat: 'ns'},
            {k: 'ns.color', type: 'color', label: N('Couleur'), show: d => d.ns.style !== 'fade' || !!d.ns.kind},
            {k: 'ns.opacity', type: 'range', label: N('Opacité de la case'), min: 5, max: 100, step: 5, unit: '%', show: d => (d.ns.kind || d.ns.style) === 'fade'},
            {k: 'ns.text', type: 'text', label: N('Texte'), max: 40, show: d => (d.ns.kind || d.ns.style) === 'text'},
            {k: 'ns.width', type: 'range', label: N('Épaisseur'), min: 1, max: 10, step: 1, unit: 'px', show: d => ['dashed', 'outline'].includes(d.ns.kind || d.ns.style)},
            {type: 'head', label: N('Qu’est-ce qui compte comme « sourcé » ?')},
            {k: 'ns.crit.person', type: 'toggle', label: N('Une source sur la fiche')},
            {k: 'ns.crit.event', type: 'toggle', label: N('Une source sur un de ses événements')},
            {k: 'ns.crit.family', type: 'toggle', label: N('Une source sur son mariage (sa famille)')},
            {k: 'ns.crit.media', type: 'toggle', label: N('Un document (média) relié')},
            {k: 'ns.crit.census', type: 'toggle', label: N('Un recensement')},
            {k: 'ns.crit.need', type: 'seg', label: N('Il faut'), opts: o2(['any', N('au moins une source, n’importe où')], ['birth', N('une source sur la naissance')], ['both', N('naissance ET décès sourcés')])},
            {k: 'ns.crit.livingSkip', type: 'toggle', label: N('Ne pas marquer les personnes vivantes')},
            {k: 'ns.legend', type: 'toggle', label: N('Dans la légende « ⚠ Sans source »')},
        ],
        bg: [
            {type: 'head', label: N('Fond')},
            {k: 'bg.c1', type: 'color', label: N('Couleur'), none: true},
            {k: 'bg.c2', type: 'color', label: N('Deuxième couleur'), show: d => d.bg.kind !== 'plain'},
            {type: 'tiles', cat: 'bg'},
            {type: 'img'},
            {type: 'head', label: N('Titre')},
            {k: 'title.on', type: 'toggle', label: N('Titre')},
            {k: 'title.text', type: 'text', label: N('Texte du titre'), max: 120, placeholder: N('Ascendance de {personne}'), show: d => d.title.on},
            {k: 'title.size', type: 'range', label: N('Taille'), min: 10, max: 48, step: 1, unit: 'px', show: d => d.title.on},
            {k: 'title.color', type: 'color', label: N('Couleur du titre'), none: true, show: d => d.title.on},
            {k: 'legend', type: 'toggle', label: N('Légende (couleurs, sans source)')},
            {k: 'title.legendColor', type: 'color', label: N('Couleur du texte de la légende'), none: true, show: d => d.legend || d.ns.legend},
        ],
        font: [
            {type: 'fonts'},
            {k: 'fontSize', type: 'range', label: N('Taille du texte'), min: 8, max: 24, step: 1, unit: 'px'},
            {type: 'themes'},
        ],
    };
    const getP = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
    const setP = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

    /* ── les petites vignettes des tuiles (choix d'avant : dessinées ici, comme dans l'arbre) ── */
    const PV_OUT = 'fill="#fff" stroke="#080808" stroke-width="1"';
    function pvLinkShape(shape, dash = 'solid', layers = null) {
        const L = {shape, curve: 60, mk: {}}, da = dash === 'dashed' ? '5 3' : dash === 'dotted' ? '1.5 2' : '';
        const ps = shape === 'none' ? [] : [linkPath(L, 32, 31, 12, 10, false), linkPath(L, 32, 31, 52, 10, false)];
        return `<svg viewBox="0 0 64 40" width="64" height="40"><rect x="2" y="3" width="20" height="7" ${PV_OUT}/><rect x="42" y="3" width="20" height="7" ${PV_OUT}/><rect x="22" y="31" width="20" height="7" ${PV_OUT}/>${ps.map(d => `<path d="${d}" fill="none" stroke="#080808" stroke-width="1.6"${da ? ` stroke-dasharray="${da}"` : ''}/>`).join('')}</svg>`;
    }
    const pvLinkStyle = dash => `<svg viewBox="0 0 64 40" width="64" height="40"><path d="M6 30 C26 30 38 10 58 10" fill="none" stroke="#080808" stroke-width="2"${dash === 'dashed' ? ' stroke-dasharray="6 4"' : dash === 'dotted' ? ' stroke-dasharray="2 3"' : ''}/></svg>`;
    function pvOld(cat, k, d) {
        switch (cat) {
            case 'linkShape': return pvLinkShape(k);
            case 'linkStyle': return pvLinkStyle(k);
            case 'box': { const b = {...d.box, shape: k, radiusExact: false, radius: 10}; return `<span class="td-pvbox" style="border-radius:${radiusCss(b)};${k === 'cut' ? 'clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);' : ''}"></span>`; }
            case 'ns': { const x = clone(d); x.ns.style = k; x.ns.width = Math.min(3, x.ns.width); const inner = k === 'dot' ? `<i class="td-pvns-dot" style="background:${x.ns.color}"></i>` : k === 'text' ? `<small style="color:${x.ns.color}">${esc(nsText(x))}</small>` : ''; return `<span class="td-pvbox td-pvns" style="${nsCss(x).replace('outline-offset:2px', 'outline-offset:1px')}">${inner}</span>`; }
            case 'bg': { const x = clone(d); x.bg.kind = k; x.bg.img = null; const c = bgOld(x); return `<span class="td-pvbg" style="background:${c === 'transparent' ? '#fff' : c}"></span>`; }
            case 'band': return `<span class="td-pvbands">${[0, 1, 2].map(g => `<i style="${k === 'stripes' ? (g % 2 ? 'background:rgba(5,93,255,.14);' : '') : k === 'band' ? `background:${g % 2 ? 'rgba(0,0,0,.08)' : 'rgba(0,0,0,.03)'};border-top:1px solid rgba(0,0,0,.12);` : k === 'ruler' ? 'border-top:1px dashed #888;' : ''}"><b>${['GP', 'P', t('Moi')][g]}</b></i>`).join('')}</span>`;
            case 'names': { const x = clone(d); x.layout.band.names = k; return `<span class="td-pvnames">${[2, 1, 0].map(g => esc(bandLabel(x, g))).join('<br>')}</span>`; }
            default: return '';
        }
    }
    /** la vignette d'un choix nouveau, de « Mes … » ou de ✎ : la boîte à formes (ou rien) */
    function pvNew(cat, k, d, mk) {
        const key = cat === 'names' ? String(k).replace(/^preset:/, '') : k, m = cat === 'names' ? (k === 'custom' ? d.layout.band.custom : undefined) : mk || mkFor(MINE_CAT[cat], k, null) || {};
        const h = shTry(() => SH()?.tile?.(SH_TILE[cat], key, m), '');
        if (typeof h === 'string' && h.trim()) return h;
        if (cat === 'linkShape') return pvLinkShape(k);
        if (cat === 'names') return pvOld('names', k, d);
        return '<span class="td-pvbox td-pv-q">?</span>';
    }

    let openDlg = null;
    function openEditor(opts = {}) {
        if (openDlg?.isConnected) { openDlg.close?.(); openDlg.remove(); }
        let cfg = clone(cur()); if (!cfg.name) cfg.name = t('Mon arbre de famille');
        let tab = TABS.some(([k]) => k === opts.tab) ? opts.tab : 'layout', zoomPick = 1, pre = null, savedId = '';
        const undoStack = [];
        const personName = String(opts.name || '').trim();
        const dlg = document.createElement('dialog'); dlg.className = 'modal td-editor'; openDlg = dlg;
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(t('GRAPHIQUES · ARBRES'))}</span><h2>${esc(t('🎨 Créer mon design d’arbre'))}</h2></div><button type="button" class="icon-button" data-td-x aria-label="${esc(t('Fermer'))}">×</button></div>
            <div class="td-body">
                <div class="td-side">
                    <span class="section-label">${esc(t('Partir de…'))}</span><div class="td-starts" data-td-starts></div>
                    <div class="ui-tabs td-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-td-tab="${k}">${esc(t(l))}</button>`).join('')}</div>
                    <div class="td-pane" data-td-pane role="tabpanel"></div>
                </div>
                <div class="td-main">
                    <div class="td-pv-sticky"><div class="td-pv-head"><span class="section-label">${esc(t('Aperçu en direct'))}</span><span class="td-zoom" role="group" aria-label="${esc(t('Zoom de l’aperçu'))}"><button type="button" class="button small secondary" data-td-zoom="0.75">75 %</button><button type="button" class="button small secondary is-active" data-td-zoom="1">100 %</button></span></div>
                    <div class="td-preview" data-td-preview></div></div>
                    <div class="td-namebar"><label class="td-name">${esc(t('Nom du design'))}<input type="text" maxlength="60" data-td-name></label><span class="td-dirty" data-td-dirty aria-live="polite"></span></div>
                    <div class="td-actions">
                        <button type="button" class="button small" data-td-save>${esc(t('💾 Enregistrer sous ce nom'))}</button>
                        <button type="button" class="button small secondary" data-td-dup>${esc(t('⧉ Dupliquer'))}</button>
                        <button type="button" class="button small secondary" data-td-export>${esc(t('⤓ Envoyer en fichier'))}</button>
                        <button type="button" class="button small secondary" data-td-import>${esc(t('⤒ Ouvrir un fichier'))}</button>
                        <button type="button" class="button small secondary" data-td-reset>${esc(t('↺ Remettre comme au départ'))}</button>
                    </div>
                    <section class="td-designs" data-td-designs aria-label="${esc(t('Mes designs'))}"></section>
                    <div class="td-presets" data-td-presets></div>
                    <p class="muted td-help">${esc(t('Chaque réglage est gardé tout de suite dans la base (le design en cours). « 💾 Enregistrer mon design » le garde aussi sous un nom, dans « 📂 Mes designs », pour le retrouver plus tard.'))}</p>
                </div>
            </div>
            <div class="modal-actions td-foot">
                <div class="td-savebar" data-td-savebar hidden><label class="td-savebar-l"><span>${esc(t('Nom de ce design'))}</span><input type="text" maxlength="60" data-td-savename placeholder="${esc(t('Par exemple : Arbre du salon'))}"></label><span class="td-savebar-b"><button type="button" class="button" data-td-saveok>${esc(t('✓ Enregistrer'))}</button><button type="button" class="button secondary" data-td-savecancel>${esc(t('Annuler'))}</button></span><small class="td-savebar-h" data-td-savehint></small></div>
                <button type="button" class="button secondary" data-td-undo disabled title="${esc(t('Revenir en arrière (Ctrl+Z)'))}">${esc(t('↶ Annuler'))}</button>
                <button type="button" class="button secondary td-mylist" data-td-mylist title="${esc(t('Les designs que tu as enregistrés'))}">${esc(t('📂 Mes designs'))} <span data-td-mycount></span></button>
                <span class="td-foot-state" data-td-footstate aria-live="polite"></span><span class="spacer"></span>
                <button type="button" class="button td-savemain" data-td-savemain>${esc(t('💾 Enregistrer mon design'))}</button>
                <button type="button" class="button secondary" data-td-x>${esc(t('Fermer'))}</button></div>`;
        document.body.appendChild(dlg);
        const q = s => dlg.querySelector(s), qa = s => [...dlg.querySelectorAll(s)];

        /* aperçu */
        let pvTimer = 0;
        const renderPreview = () => {
            const host = q('[data-td-preview]'); if (!host) return;
            const avail = Math.max(200, host.clientWidth - 4);
            const ns = marksShown() || tab === 'ns';
            let r = previewHtml(cfg, avail, zoomPick, 0, personName, ns); host.innerHTML = r.html;
            if (cfg.layout.orient !== 'fan') { const mh = Math.max(0, ...[...host.querySelectorAll('.td-card')].map(b => b.offsetHeight)); if (mh > r.bh + 1) { r = previewHtml(cfg, avail, zoomPick, mh, personName, ns); host.innerHTML = r.html; } }
            ajusteFormes(host);
        };
        const schedule = () => { cancelAnimationFrame(pvTimer); pvTimer = requestAnimationFrame(renderPreview); };
        const ro = W.ResizeObserver ? new ResizeObserver(schedule) : null; ro?.observe(q('[data-td-preview]'));
        // l'aperçu reste en vue sous le haut de la fenêtre (collant) : sa place, la hauteur de ce haut ; ce qu'on fait venir en vue
        // (Tab, un bouton de la liste) s'arrête sous l'aperçu et au-dessus du bas collant (scroll-padding)
        const headH = () => { const h = q('.modal-head')?.offsetHeight || 0, st = q('.td-pv-sticky'), f = q('.td-foot');
            dlg.style.setProperty('--td-head-h', `${h}px`); dlg.style.setProperty('--td-stick-h', `${h + (st ? st.offsetHeight : 0)}px`); dlg.style.setProperty('--td-foot-h', `${f ? f.offsetHeight : 0}px`); };
        headH(); if (W.ResizeObserver) { const rh = new ResizeObserver(headH); ['.modal-head', '.td-pv-sticky', '.td-foot'].forEach(s => q(s) && rh.observe(q(s))); }

        /* état : enregistré ? annuler */
        const paintDirty = () => {
            const st = readList(), s = savedId && st[savedId];
            const same = s && JSON.stringify(clean(s.design)) === JSON.stringify(clean({...cfg, name: s.name}));
            q('[data-td-dirty]').textContent = same ? t('✓ enregistré sous ce nom') : t('● pas encore enregistré sous un nom');
            const fs = q('[data-td-footstate]');
            if (fs) { fs.textContent = same ? t('✓ Enregistré : « {nm} »', {nm: s.name}) : s ? t('● Changé depuis « {nm} »', {nm: s.name}) : t('● Pas encore enregistré'); fs.classList.toggle('is-ok', !!same); }
            const n = rows().length, mc = q('[data-td-mycount]'); if (mc) mc.textContent = `(${n})`;
            q('[data-td-undo]').disabled = !undoStack.length;
        };
        const save = () => { persist(cfg); paintDirty(); };
        const snapshot = () => { if (!pre) pre = clone(cfg); };
        const commit = label => { if (pre) { undoStack.push({cfg: pre, label}); if (undoStack.length > 80) undoStack.shift(); pre = null; } save(); };
        const replaceCfg = (next, label, {toastUndo = false} = {}) => {
            const before = clone(cfg); cfg = clean(next); undoStack.push({cfg: before, label}); if (undoStack.length > 80) undoStack.shift(); pre = null; save(); paintAll();
            if (toastUndo) A().undoToast ? A().undoToast(label, {undo: () => { const i = undoStack.findIndex(u => u.cfg === before); if (i >= 0) undoStack.splice(i); cfg = clone(before); save(); paintAll(); }}) : toast(label);
        };
        const undo = () => { const u = undoStack.pop(); if (!u) return; cfg = clone(u.cfg); pre = null; save(); paintAll(); toast(t('↶ Annulé : « {what} »', {what: u.label})); };

        /* points de départ */
        const paintStarts = () => {
            q('[data-td-starts]').innerHTML = Object.entries(START_DEFS).map(([k, s]) => { const d = fromStart(k); const sw = d.rules.sex ? [d.box.male, d.box.female, d.rules.male, d.rules.female] : [d.bg.c1 || '#ffffff', d.box.male, d.box.female, d.border.color || '#080808']; // petit aperçu des couleurs (trait homme / femme compris)
                return `<button type="button" class="td-start${cfg.start === k ? ' is-active' : ''}" data-td-start="${k}" aria-pressed="${cfg.start === k}"><span class="td-sw" aria-hidden="true">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(t(s.label, {ctx: s.ctx}))}</b><small>${esc(t(s.sub))}</small></button>`; }).join('');
        };

        /* contrôles : jamais de menu déroulant du navigateur — des tuiles, des boutons segmentés, des curseurs et le sélecteur de couleur de l'app */
        let fontRole = 'name';
        const segHtml = (attrs, opts, cur, label = '') => {
            const items = opts.map(([v, l]) => ({on: String(v) === String(cur), attrs: `${attrs} data-v="${esc(String(v))}"`, html: esc(t(l))}));
            return UI().segmented ? UI().segmented({items, label, cls: 'td-seg'}) : `<span class="segmented td-seg" role="group"${label ? ` aria-label="${esc(label)}"` : ''}>${items.map(x => `<button type="button"${x.on ? ' class="is-active"' : ''} ${x.attrs} aria-pressed="${x.on}">${x.html}</button>`).join('')}</span>`;
        };
        const curKind = cat => (TILES[cat].cur ? TILES[cat].cur(cfg) : getP(cfg, TILES[cat].path));
        const mkOf = cat => (cat === 'bg' ? {layers: clone(cfg.bg.layers), img: cfg.bg.img ? clone(cfg.bg.img) : null} : clone(getP(cfg, MK_PATH[cat]) || {}));
        const tile = (cat, k, label, pv, on, extra = '') => `<span class="td-tile-wrap"><button type="button" class="td-tile${on ? ' is-active' : ''}${k === 'custom' ? ' td-tile-new' : ''}" data-tile="${cat}" data-tv="${esc(k)}"${cat === 'ns' ? ` data-td-ns="${esc(k)}"` : ''} aria-pressed="${on}" title="${esc(label)}"><span class="td-tile-pv" aria-hidden="true">${pv}</span><span class="td-tile-l">${esc(label)}</span></button>${extra}</span>`;
        function tilesHtml(cat) {
            const T = TILES[cat], cur = curKind(cat), mc = MINE_CAT[cat], A2 = SH();
            let h = `<div class="td-tiles" role="group" data-td-tiles="${cat}">${T.old.map(([k, l]) => tile(cat, k, t(l), pvOld(cat, k, cfg), cur === k)).join('')}`;
            h += newOf(cat).map(x => tile(cat, x.k, t(x.label), pvNew(cat, x.k, cfg), cur === x.k)).join('');
            const canMake = cat === 'names' || !!(mc && A2?.makers?.[mc]);
            if (canMake && T.make) h += tile(cat, 'custom', t(T.make), '<span class="td-pv-plus">✎</span>', cur === 'custom');
            h += '</div>';
            if (cat === 'bg' && A2 && W.LCNDA_FOND_PARTOUT) { // 🧩 les fonds de l'application : la grille commune (groupes, Mes fonds, ✏️ Créer mon fond ; app-fond-partout.js)
                const on = /^(fond|perso):/.test(String(cur));
                h += `<div class="td-row lcp-row td-fondcat"><span class="td-lab">${esc(t('Les fonds de l’application ({n})', {n: fondKinds().filter(k => k !== 'photo' && k !== 'uni').length}))}</span>${W.LCNDA_FOND_PARTOUT.button(on ? cur : '', {attr: 'data-td-fondcat', empty: t('Choisir le fond…')})}</div>`;
            } else if (cat === 'bg') {
                const fk = fondKinds();
                if (A2 && fk.length) h += `<details class="td-more"${String(cur).startsWith('fond:') ? ' open' : ''}><summary>${esc(t('Les fonds de l’application ({n})', {n: fk.length}))}</summary><div class="td-tiles">${fk.map(k => tile('bg', `fond:${k}`, k, pvNew('bg', `fond:${k}`, cfg), cur === `fond:${k}`)).join('')}</div></details>`;
            }
            const mine = mc && A2?.mine?.list ? (shTry(() => A2.mine.list(mc), []) || []) : [];
            if (Array.isArray(mine) && mine.length) {
                h += `<div class="td-group-t">${esc(t(MINE_LABEL[mc]))}</div><div class="td-tiles" data-td-mine="${mc}">${mine.filter(x => x && /^[a-z0-9]{4,24}$/.test(String(x.id))).map(x => {
                    const ref = `mine:${x.id}`, nm = String(x.name || '').slice(0, 40) || t(MINE_LABEL[mc]);
                    return tile(cat, ref, nm, pvNew(cat, ref, cfg, x.mk), cur === ref, `<button type="button" class="td-tile-x" data-td-del="${mc}:${esc(x.id)}" title="${esc(t('Supprimer « {nm} »', {nm}))}" aria-label="${esc(t('Supprimer « {nm} »', {nm}))}">🗑</button>`);
                }).join('')}</div>`;
            }
            if (cur === 'custom' && mc && A2?.makers?.[mc]) {
                h += `<div class="td-maker" data-td-maker="${cat}"></div><div class="td-keep"><input type="text" maxlength="40" data-td-keepname="${cat}" placeholder="${esc(t('Nom (facultatif)'))}" aria-label="${esc(t('Nom', {ctx: 'surname'}))}"><button type="button" class="button small" data-td-keep="${cat}">${esc(t('💾 Garder dans « {what} »', {what: t(MINE_LABEL[mc])}))}</button></div>`;
            }
            return `<div class="td-row td-row-wide">${h}</div>`;
        }
        const fieldHtml = (c, i) => {
            if (c.show && !c.show(cfg)) return '';
            const label = esc(t(typeof c.label === 'function' ? c.label(cfg) : c.label || ''));
            if (c.type === 'head') return `<h3 class="td-h">${label}</h3>`;
            if (c.type === 'tiles') return tilesHtml(c.cat);
            if (c.type === 'nsShow') return `<div class="td-row td-row-wide td-ns-show"><label class="ui-toggle"><input type="checkbox" data-td-marks${marksShown() ? ' checked' : ''}><i></i><span>${esc(t('Montrer sur les arbres'))}</span></label><p class="muted td-help">${esc(t('C’est le même réglage que « 🧷 Repères : Sans source » dans la barre des Graphiques. Ici, tu choisis comment les fiches sans source sont dessinées.'))}</p></div>`;
            if (c.type === 'themes') return `<div class="td-row td-row-wide"><span class="td-lab">${esc(t('Thèmes en un clic'))}</span><div class="td-chips" role="group">${Object.entries(THEMES).map(([k, th]) => `<button type="button" class="td-chip${cfg.theme === k ? ' is-active' : ''}" data-td-theme="${k}"><i class="td-chip-sw" style="background:${th.box.male}"></i><i class="td-chip-sw" style="background:${th.border.color || '#080808'}"></i>${esc(t(th.label))}</button>`).join('')}</div></div>`;
            if (c.type === 'bandNames') return `<div class="td-row td-row-wide td-maker td-names"><b>${esc(t('✎ Mes propres noms'))}</b><p class="muted td-help">${esc(t('Écris ce que tu veux pour chaque génération. Laisse vide pour ne rien écrire.'))}</p>${[t('Personne de départ'), ...[2, 3, 4, 5].map(n => t('Génération {n}', {n}))].map((l, j) => `<label class="td-name-row"><span>${esc(l)}</span><input type="text" maxlength="40" data-k="layout.band.custom.${j}" value="${esc(cfg.layout.band.custom[j] || '')}"></label>`).join('')}<p class="muted td-help">${esc(t('Au-delà, « Génération 6, 7… » (ou la numérotation choisie).'))}</p></div>`;
            if (c.type === 'img') {
                const im = cfg.bg.img, canPick = !!W.LCNDA_PICKER?.openMediaPicker;
                return `<div class="td-row td-row-wide td-img"><span class="td-lab">${esc(t('🖼 Mon image'))}</span><span class="td-img-acts">${canPick ? `<button type="button" class="button small secondary" data-td-img>${esc(im ? t('🖼 Changer d’image') : t('🖼 Choisir dans mes médias'))}</button>` : ''}${im ? `<button type="button" class="button small secondary" data-td-imgdel>${esc(t('✕ Retirer l’image'))}</button>` : ''}</span>
                    ${im ? `<div class="td-row"><span class="td-lab">${esc(t('Ajuster'))}</span>${segHtml('data-seg="bg.img.fit"', o2(['cover', N('Couvrir')], ['contain', N('Tout voir')], ['stretch', N('Étirer')], ['tile', N('Mosaïque')]), im.fit)}</div>
                    <div class="td-row"><span class="td-lab">${esc(t('Place'))}</span>${segHtml('data-seg="bg.img.pos"', o2(['center', N('Centre')], ['top', N('Haut')], ['bottom', N('Bas')]), im.pos)}</div>
                    <div class="td-row"><span class="td-lab">${esc(t('Opacité de l’image'))}</span><span class="td-mount" data-td-mount="img"></span></div>` : `<p class="muted td-help">${esc(t('Une image de tes médias, derrière l’arbre (pâlie pour garder les noms lisibles).'))}</p>`}</div>`;
            }
            if (c.type === 'fonts') {
                const r = cfg.font[fontRole], roleLab = t(FONT_ROLES.find(x => x[0] === fontRole)[1]);
                return `<div class="td-row td-row-wide td-fonts"><span class="td-lab">${esc(t('Une police pour chaque texte'))}</span>${FONT_ROLES.map(([k, l]) => { const f = cfg.font[k].f, st = fontStack(f); return `<div class="td-font-row${k === fontRole ? ' is-active' : ''}"><span class="td-font-lab">${esc(t(l))}</span><button type="button" class="button small secondary td-font-btn" data-td-font="${k}"${st ? ` style="font-family:${esc(st)}"` : ''} title="${esc(t('Choisir la police : {what}', {what: t(l)}))}">Aa ${esc(fontName(f))}</button></div>`; }).join('')}
                    <button type="button" class="button small secondary" data-td-fontall>${esc(t('⧉ Cette police partout'))}</button></div>
                    <h3 class="td-h">${esc(t('Mise en forme : {what}', {what: roleLab}))}</h3>
                    <div class="td-row td-row-wide"><span class="td-lab">${esc(t('Pour quel texte ?'))}</span>${segHtml('data-td-role', FONT_ROLES, fontRole)}</div>
                    <div class="td-row td-row-wide"><span class="td-lab">${esc(t('Graisse'))}</span>${segHtml(`data-seg="font.${fontRole}.w"`, [[0, N('Comme avant')], [300, N('Fine')], [400, N('Normale')], [600, N('Demi-gras')], [700, N('Gras')], [900, N('Noire')]], r.w)}</div>
                    <div class="td-row"><span class="td-lab">${esc(t('Taille (0 = comme avant)'))}</span><span class="td-mount" data-td-mount="fsize"></span></div>
                    <div class="td-row"><span class="td-lab">${esc(t('Espacement des lettres'))}</span><span class="td-mount" data-td-mount="fls"></span></div>
                    <div class="td-row td-row-wide"><span class="td-lab">${esc(t('Casse'))}</span>${segHtml(`data-seg="font.${fontRole}.case"`, CASES, r.case)}</div>`;
            }
            if (c.type === 'traitHint') return `<p class="muted td-help">${esc(t('Les traits dessinés prennent la couleur choisie ici. Les règles « Par statut » gardent leurs styles simples ; un trait dessiné va sur toutes les cases, avec les couleurs des règles.'))}</p>`;
            const v = getP(cfg, c.k);
            if (c.type === 'toggle') return `<div class="td-row"><label class="ui-toggle"><input type="checkbox" data-k="${c.k}"${v ? ' checked' : ''}><i></i><span>${label}</span></label></div>`;
            if (c.type === 'seg') return `<div class="td-row td-row-wide"><span class="td-lab">${label}</span>${segHtml(`data-seg="${c.k}"`, c.opts, v, t(c.label))}</div>`;
            if (c.type === 'borderStyle') { // Plein, Tirets… comme avant, et « 🖌 Plus de traits… » : le choix « Style du trait » des 🖌 Cadres (heritage-cadres.js)
                const tr = cfg.border.trait, info = traitInfo(tr), canMore = !!CAD()?.pickTrait;
                const items = c.opts.map(([x, l]) => ({on: !(tr && info) && String(x) === String(v), attrs: `data-seg="${c.k}" data-v="${esc(String(x))}"`, html: esc(t(l))}));
                if (canMore) items.push({on: !!(tr && info), attrs: 'data-td-trait="more"', html: esc(t('🖌 Plus de traits…'))});
                const seg = UI().segmented ? UI().segmented({items, label: t(c.label), cls: 'td-seg'}) : `<span class="segmented td-seg" role="group">${items.map(x => `<button type="button"${x.on ? ' class="is-active"' : ''} ${x.attrs} aria-pressed="${x.on}">${x.html}</button>`).join('')}</span>`;
                const bi = tr && info ? traitImg({trait: tr, w: 6, style: 'solid', color: cfg.border.color || ''}) : '';
                const chip = !tr ? '' : info ? `<button type="button" class="td-trait-chip" data-td-trait="chip" title="${esc(t('Changer de trait'))}"><i class="td-trait-sw" style="border-image:${bi}" aria-hidden="true"></i><b>${esc(info.name)}</b>${info.group ? `<small>· ${esc(info.group)}</small>` : ''}</button>`
                    : `<p class="muted td-help">${esc(t('Ce trait n’existe plus : un trait simple le remplace.'))}</p>`;
                return `<div class="td-row td-row-wide td-trait-row"><span class="td-lab">${label}</span>${seg}${chip}</div>`;
            }
            if (c.type === 'text') return `<div class="td-row"><label class="td-lab-col"><span class="td-lab">${label}</span><input type="text" maxlength="${c.max || 60}" data-k="${c.k}" value="${esc(c.k === 'ns.text' ? nsText(cfg) : v)}"${c.placeholder ? ` placeholder="${esc(t(c.placeholder))}"` : ''}></label></div>`;
            return `<div class="td-row"><span class="td-lab">${label}</span><span class="td-mount" data-td-mount="${i}"></span></div>`;
        };
        const EXTRA_RANGES = {img: () => ({k: 'bg.img.opacity', type: 'range', label: N('Opacité de l’image'), min: 5, max: 100, step: 5, unit: '%'}),
            fsize: () => ({k: `font.${fontRole}.size`, type: 'range', label: N('Taille (0 = comme avant)'), min: 0, max: 40, step: 1, unit: 'px'}),
            fls: () => ({k: `font.${fontRole}.ls`, type: 'range', label: N('Espacement des lettres'), min: -10, max: 40, step: 1, unit: '%'})};
        const mountControls = (list, host) => {
            host.querySelectorAll('[data-td-mount]').forEach(m => {
                const c = EXTRA_RANGES[m.dataset.tdMount] ? EXTRA_RANGES[m.dataset.tdMount]() : list[Number(m.dataset.tdMount)], v = getP(cfg, c.k), U = UI();
                let el;
                if (c.type === 'range') {
                    if (U.rangeField) { el = U.rangeField({min: c.min, max: c.max, step: c.step, value: v, unit: c.unit, label: ''}); el.input.dataset.k = c.k; el.input.setAttribute('aria-label', t(c.label)); }
                    else { el = document.createElement('input'); el.type = 'range'; Object.assign(el, {min: c.min, max: c.max, step: c.step, value: v}); el.dataset.k = c.k; }
                } else if (c.type === 'color') {
                    if (U.colorField) { el = U.colorField({value: v || '', allowNone: !!c.none}); el.input.dataset.k = c.k; el.dataset.tdColor = c.k; el.setAttribute('aria-label', t(typeof c.label === 'function' ? c.label(cfg) : c.label)); }
                    else { el = document.createElement('input'); el.type = 'text'; el.value = v || ''; el.dataset.k = c.k; el.placeholder = '#rrggbb'; } // jamais le sélecteur du navigateur (C2)
                }
                if (el) m.replaceWith(el);
            });
        };
        /** ✎ Créer le mien : l'atelier de la boîte à formes, monté sous les tuiles */
        const mountMakers = host => host.querySelectorAll('[data-td-maker]').forEach(m => {
            const cat = m.dataset.tdMaker, mc = MINE_CAT[cat], fn = SH()?.makers?.[mc]; if (typeof fn !== 'function') return;
            // le lien tel qu'il est dans le design (épaisseur, couleur, forme, trait) : les grands aperçus de ✎ Mon trait et ✎ Ma forme de lien
            const linkCtx = () => { const L = cfg.link, c = L.color && HEX.test(L.color) ? L.color : '#080808'; return {width: L.width, color: c, shape: L.shape, shapeMk: mkFor('linkShape', L.shape, L.shapeMk), style: L.style || L.dash, mk: mkFor('link', L.style, L.mk)}; };
            shTry(() => fn(m, mkOf(cat), mk => {
                if (!mk || typeof mk !== 'object') return;
                snapshot();
                if (cat === 'bg') { cfg.bg.layers = Array.isArray(mk.layers) ? mk.layers : []; if ('img' in mk) cfg.bg.img = mk.img; } else setP(cfg, MK_PATH[cat], mk);
                commit(t('✎ Mon dessin')); schedule();
            }, linkCtx));
        });
        const paintPane = () => {
            const pane = q('[data-td-pane]');
            qa('[data-td-tab]').forEach(b => { const on = b.dataset.tdTab === tab; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            if (tab === 'content') { paintContent(pane); return; }
            const list = PANES[tab];
            pane.innerHTML = `<div class="td-grid">${list.map(fieldHtml).join('')}</div>${tab === 'ns' ? `<p class="muted td-help">${esc(t('Ce qui compte comme « sourcé » est vérifié par le serveur quand l’arbre est dessiné. Dans l’aperçu, Rose DURAND et Antoine LACOMBE n’ont pas de source.'))} ${esc(t('Dans l’aperçu, le dessin est montré dans cet onglet même quand les repères sont cachés.'))}</p>` : ''}${tab === 'bg' ? `<p class="muted td-help">${esc(t('Dans le titre, {personne} est remplacé par le nom de la personne de départ.'))}</p>` : ''}`;
            mountControls(list, pane); mountMakers(pane);
        };
        /* Contenu : la liste des données, dans l'ordre */
        const openRows = new Set();
        const SIZE_OPTS = {abbr: o2(['sym', N('Symboles (° † ◆)')], ['word', N('En toutes lettres (Naissance : …)')], ['none', N('La valeur seule')]),
            date: o2(['asis', N('Comme saisie')], ['full', N('12 mars 1901')], ['num', N('12/03/1901')], ['my', N('mars 1901')], ['year', N('1901')]),
            cond: o2(['filled', N('si c’est rempli')], ['always', N('toujours (« — » si vide)')], ['gen2', N('seulement moi et mes parents')], ['root', N('seulement la personne de départ')])};
        const sel = (i, k, v) => segHtml(`data-fi="${i}" data-fseg="${k}"`, SIZE_OPTS[k], v);
        function paintContent(pane) {
            pane.innerHTML = `<div class="td-row td-row-wide"><span class="td-lab">${esc(t('Partir de'))}</span><div class="td-chips">${Object.entries(CONTENT_LABEL).map(([k, l]) => `<button type="button" class="td-chip" data-td-content="${k}">${esc(t(l))}</button>`).join('')}</div></div>
                <p class="muted td-help">${esc(t('⚙ ouvre la mise en forme d’une ligne. Glisse ⠿ ou utilise ↑ ↓ pour ranger. Les lignes décochées restent en bas, prêtes à être remises.'))}</p>
                <ul class="td-fields" data-td-fields>${cfg.fields.map((f, i) => `<li draggable="true" data-i="${i}" data-f="${f.k}" class="${openRows.has(f.k) ? 'is-open' : ''}${f.on ? '' : ' is-off'}">
                    <div class="td-frow"><span class="td-grip" aria-hidden="true">⠿</span><input type="checkbox" data-fon="${i}"${f.on ? ' checked' : ''} aria-label="${esc(t('Montrer : {what}', {what: t(FIELD_LABEL[f.k])}))}">
                        <span class="td-fname">${esc(t(FIELD_LABEL[f.k]))}${f.inline ? ` <span class="td-tag">${esc(t('même ligne'))}</span>` : ''}</span>
                        <button type="button" class="icon-button" data-fmv="-1" data-i="${i}" aria-label="${esc(t('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="icon-button" data-fmv="1" data-i="${i}" aria-label="${esc(t('Descendre'))}"${i < cfg.fields.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="icon-button" data-fopen="${f.k}" aria-label="${esc(t('Mise en forme'))}" aria-expanded="${openRows.has(f.k)}">⚙</button></div>
                    ${openRows.has(f.k) ? `<div class="td-fopts">
                        <div class="td-row"><span class="td-lab">${esc(t('Taille'))}</span><span data-fmount="size" data-i="${i}"></span></div>
                        <label class="ui-toggle"><input type="checkbox" data-fi="${i}" data-fs="bold"${f.bold ? ' checked' : ''}><i></i><span><b>${esc(t('Gras'))}</b></span></label>
                        <label class="ui-toggle"><input type="checkbox" data-fi="${i}" data-fs="italic"${f.italic ? ' checked' : ''}><i></i><span><i>${esc(t('Italique'))}</i></span></label>
                        <label class="ui-toggle"><input type="checkbox" data-fi="${i}" data-fs="inline"${f.inline ? ' checked' : ''}><i></i><span>${esc(t('Sur la même ligne que la précédente'))}</span></label>
                        <div class="td-row"><span class="td-lab">${esc(t('Couleur'))}</span><span data-fmount="color" data-i="${i}"></span></div>
                        <div class="td-lab-col"><span class="td-lab">${esc(t('Écriture'))}</span>${sel(i, 'abbr', f.abbr)}</div>
                        ${DATE_KEYS.has(f.k) ? `<div class="td-lab-col"><span class="td-lab">${esc(t('Date'))}</span>${sel(i, 'date', f.date)}</div>` : ''}
                        <div class="td-lab-col"><span class="td-lab">${esc(t('Quand'))}</span>${sel(i, 'cond', f.cond)}</div>
                    </div>` : ''}</li>`).join('')}</ul>
                <div class="td-row"><span class="td-lab">${esc(t('Espace entre les lignes'))}</span><span class="td-mount" data-td-mount="0"></span></div>`;
            mountControls([{k: 'box.lineGap', type: 'range', label: N('Espace entre les lignes'), min: 0, max: 16, step: 1, unit: 'px'}], pane);
            pane.querySelectorAll('[data-fmount]').forEach(m => {
                const i = Number(m.dataset.i), f = cfg.fields[i], U = UI(); let el;
                if (m.dataset.fmount === 'size') { if (U.rangeField) { el = U.rangeField({min: 50, max: 200, step: 5, value: f.size, unit: '%', label: ''}); el.input.dataset.fi = i; el.input.dataset.fs = 'size'; el.input.setAttribute('aria-label', t('Taille')); } else { el = document.createElement('input'); el.type = 'range'; Object.assign(el, {min: 50, max: 200, step: 5, value: f.size}); el.dataset.fi = i; el.dataset.fs = 'size'; } }
                else if (U.colorField) { el = U.colorField({value: f.color || '', allowNone: true}); el.input.dataset.fi = i; el.input.dataset.fs = 'color'; el.dataset.tdColor = `fields.${f.k}`; }
                else { el = document.createElement('input'); el.type = 'text'; el.value = f.color || ''; el.dataset.fi = i; el.dataset.fs = 'color'; el.placeholder = '#rrggbb'; }
                m.replaceWith(el);
            });
        }
        const moveField = (from, to) => {
            if (to < 0 || to >= cfg.fields.length || from === to) return;
            snapshot(); const [f] = cfg.fields.splice(from, 1); cfg.fields.splice(to, 0, f); commit(t('Ordre des données')); paintPane(); schedule();
            dlg.querySelector(`[data-td-fields] li[data-f="${f.k}"] [data-fmv="${to > from ? 1 : -1}"]`)?.focus({preventScroll: true});
        };
        const paintAll = () => { paintStarts(); paintPane(); q('[data-td-name]').value = cfg.name; schedule(); paintDirty(); };

        /* événements */
        /** 🧷 Repères « sans source » : la même clé que la barre des Graphiques, avec « ↶ Annuler » */
        const marksAfter = () => { cache = null; notify(); if (dlg.isConnected) { paintPane(); schedule(); } };
        const toggleMarks = on => {
            const msg = on ? t('🧷 Repères « sans source » montrés sur les arbres') : t('🧷 Repères « sans source » cachés');
            if (A().undoLocalChange) { A().undoLocalChange(msg, [MARKS], () => writeMarks(on), marksAfter); marksAfter(); } else { writeMarks(on); marksAfter(); toast(msg); }
        };
        const valueFrom = el => (el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? Number(el.value) : el.value);
        dlg.addEventListener('input', e => {
            const el = e.target;
            if (el.matches('[data-td-name]')) { cfg.name = cleanText(el.value, 60); paintDirty(); return; }
            if (el.matches('[data-td-marks]')) { toggleMarks(el.checked); return; }
            if (el.dataset.k) { snapshot(); setP(cfg, el.dataset.k, valueFrom(el)); if (el.type === 'checkbox' || el.tagName === 'SELECT') { commit(t('Réglage')); paintPane(); } schedule(); return; }
            if (el.dataset.fon !== undefined) { snapshot(); const f = cfg.fields[Number(el.dataset.fon)]; f.on = el.checked; if (!f.on) { cfg.fields.push(cfg.fields.splice(Number(el.dataset.fon), 1)[0]); } commit(t('Donnée montrée')); paintPane(); schedule(); return; }
            if (el.dataset.fs) { snapshot(); const f = cfg.fields[Number(el.dataset.fi)]; if (f) f[el.dataset.fs] = el.dataset.fs === 'size' ? Number(el.value) : valueFrom(el); if (el.type === 'checkbox' || el.tagName === 'SELECT') { commit(t('Mise en forme')); paintPane(); } schedule(); }
        });
        dlg.addEventListener('change', e => {
            const el = e.target;
            if (el.matches('[data-td-name]')) { cfg.name = cleanText(el.value, 60) || t('Mon arbre de famille'); el.value = cfg.name; save(); return; }
            if ((el.dataset.k || el.dataset.fs) && pre) { if (el.dataset.k) setP(cfg, el.dataset.k, valueFrom(el)); commit(el.dataset.fs ? t('Mise en forme') : t('Réglage')); if (el.dataset.k?.startsWith('layout.band.custom.')) schedule(); }
        });
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !dlg.contains(b)) return;
            if (b.matches('[data-td-x]')) { dlg.close(); return; }
            if (b.dataset.tdTab) { tab = b.dataset.tdTab; paintPane(); schedule(); return; }
            if (b.dataset.tdZoom) { zoomPick = Number(b.dataset.tdZoom); qa('[data-td-zoom]').forEach(x => x.classList.toggle('is-active', x === b)); schedule(); return; }
            if (b.dataset.tdStart) { const k = b.dataset.tdStart, n = fromStart(k); n.name = cfg.name; replaceCfg(n, t('Départ : {what}', {what: t(START_DEFS[k].label, {ctx: START_DEFS[k].ctx})}), {toastUndo: true}); return; }
            if (b.dataset.tdTheme) { const th = THEMES[b.dataset.tdTheme], n = clone(cfg); Object.assign(n.bg, th.bg); Object.assign(n.box, th.box); if (n.box.fill === 'one') n.box.fill = 'sex'; Object.assign(n.border, th.border); Object.assign(n.link, th.link); n.theme = b.dataset.tdTheme; replaceCfg(n, t('Thème : {what}', {what: t(th.label)}), {toastUndo: true}); return; }
            if (b.matches('[data-td-fondcat]')) { openFondCat(b); return; }
            if (b.dataset.tile) { pickTile(b.dataset.tile, b.dataset.tv); return; }
            if (b.dataset.seg) { const k = b.dataset.seg, old = getP(cfg, k), raw = b.dataset.v; snapshot(); setP(cfg, k, typeof old === 'number' ? Number(raw) : typeof old === 'boolean' ? raw === 'true' : raw); if (k === 'border.style') cfg.border.trait = ''; commit(t('Réglage')); paintPane(); schedule(); return; }
            if (b.dataset.tdTrait !== undefined) { pickTrait(b); return; }
            if (b.dataset.fseg) { const f = cfg.fields[Number(b.dataset.fi)]; if (!f) return; snapshot(); f[b.dataset.fseg] = b.dataset.v; commit(t('Mise en forme')); paintPane(); schedule(); return; }
            if (b.dataset.tdRole !== undefined) { fontRole = FONT_ROLES.some(x => x[0] === b.dataset.v) ? b.dataset.v : 'name'; paintPane(); return; }
            if (b.dataset.tdFont) { await pickFont(b.dataset.tdFont); return; }
            if (b.matches('[data-td-fontall]')) { const f = cfg.font[fontRole].f; snapshot(); FONT_ROLES.forEach(([k]) => { cfg.font[k].f = f; }); commit(t('⧉ Cette police partout')); paintPane(); schedule(); toast(t('⧉ « {f} » pour tous les textes', {f: fontName(f)})); return; }
            if (b.matches('[data-td-img]')) { await pickImage(); return; }
            if (b.matches('[data-td-imgdel]')) { snapshot(); cfg.bg.img = null; commit(t('✕ Retirer l’image')); paintPane(); schedule(); return; }
            if (b.dataset.tdKeep) { keepMine(b.dataset.tdKeep); return; }
            if (b.dataset.tdDel) { const [mc, id] = b.dataset.tdDel.split(':'); delMine(mc, id); return; }
            if (b.dataset.tdContent) { const n = clone(cfg); n.fields = withRest(CONTENT[b.dataset.tdContent]()); replaceCfg(n, t('Données : {what}', {what: t(CONTENT_LABEL[b.dataset.tdContent])}), {toastUndo: true}); return; }
            if (b.dataset.fmv) { const i = Number(b.dataset.i); moveField(i, i + Number(b.dataset.fmv)); return; }
            if (b.dataset.fopen) { const k = b.dataset.fopen; if (openRows.has(k)) openRows.delete(k); else openRows.add(k); paintPane(); return; }
            if (b.matches('[data-td-undo]')) { undo(); return; }
            if (b.matches('[data-td-reset]')) { const n = fromStart(cfg.start === 'custom' ? 'lcnda' : cfg.start); n.name = cfg.name; replaceCfg(n, t('↺ Remis comme au départ'), {toastUndo: true}); return; }
            if (b.matches('[data-td-save]')) { saveNamed(); return; }
            if (b.matches('[data-td-savemain]')) { openSaveBar(); return; }
            if (b.matches('[data-td-saveok]')) { confirmSaveBar(); return; }
            if (b.matches('[data-td-savecancel]')) { closeSaveBar(); q('[data-td-savemain]')?.focus(); return; }
            if (b.matches('[data-td-mylist]')) { showDesigns(); return; }
            if (b.dataset.md) { designAction(b.dataset.md, b.closest('[data-md-id]')?.dataset.mdId || ''); return; }
            if (b.matches('[data-td-dup]')) { duplicateCurrent(); return; }
            if (b.matches('[data-td-export]')) { download(cfg); toast(t('⤓ Fichier prêt : « {f} »', {f: fileName(cfg.name)})); return; }
            if (b.matches('[data-td-import]')) { await importFile(); }
        });
        /** une tuile : les choix d'avant gardent leurs clés d'avant (link.dash, ns.style) ; les nouveaux vont dans link.style, ns.kind… */
        /** 🧩 la grille commune des fonds (app-fond-partout.js) : survol = aperçu sur l'arbre, clic = on garde (comme une tuile) */
        function openFondCat(anchor) {
            const FP = W.LCNDA_FOND_PARTOUT; if (!FP) return;
            const kept = cfg.bg.kind, cur0 = /^(fond|perso):/.test(String(kept)) ? kept : '';
            FP.open({anchor, title: t('Fond de l’arbre'), value: cur0, skip: ['uni'],
                onPreview: v => { if (!dlg.isConnected) return; cancelAnimationFrame(pvTimer); const k0 = cfg.bg.kind; if (v && kindOk('bg', v)) cfg.bg.kind = v; try { renderPreview(); } finally { cfg.bg.kind = k0; } },
                onPick: v => { if (kindOk('bg', v)) pickTile('bg', v); }});
        }
        function pickTile(cat, k) {
            if (k !== 'custom' && !kindOk(cat, k)) return;
            snapshot();
            if (cat === 'linkStyle') { if (OLD.linkStyle.includes(k)) { cfg.link.dash = k; cfg.link.style = ''; } else cfg.link.style = k; }
            else if (cat === 'ns') { if (OLD.ns.includes(k)) { cfg.ns.style = k; cfg.ns.kind = ''; } else cfg.ns.kind = k; }
            else setP(cfg, TILES[cat].path, k);
            commit(cat === 'ns' ? t('Dessin « sans source »') : t('Réglage')); paintPane(); schedule();
        }
        /** 🖌 Plus de traits… : le choix « Style du trait » des Cadres (traits dessinés, Mes traits, ✏️ Créer mon trait), avec « ↶ Annuler » */
        function pickTrait(anchor) {
            const C = CAD(); if (!C?.pickTrait) return;
            const col = cfg.border.color && HEX.test(cfg.border.color) ? cfg.border.color : '';
            C.pickTrait(anchor, {value: cfg.border.trait, color: col, title: t('Le trait autour d’une personne'), onPick: v => {
                if (!dlg.isConnected || !TRAIT_RE.test(v)) return;
                const n = clone(cfg); n.border.trait = v; if (n.border.style === 'none') n.border.style = 'solid'; if (!n.border.width) n.border.width = 2;
                replaceCfg(n, t('Trait : {what}', {what: traitInfo(v)?.name || v}), {toastUndo: true});
            }});
        }
        /** 🔤 la fenêtre commune des polices (LCNDA_FONTS.open), pour un texte */
        async function pickFont(role) {
            fontRole = role; const F = W.LCNDA_FONTS, lab = t(FONT_ROLES.find(x => x[0] === role)?.[1] || '');
            if (!F?.open) { paintPane(); return; }
            const r = await F.open({value: cfg.font[role].f, format: 'key', sample: role === 'dates' ? '12 mars 1901 – 1975' : role === 'title' ? t('Ascendance de {personne}').replace('{personne}', () => personName || 'Jeanne MAZAUD') : 'Jeanne MAZAUD', title: t('Police : {what}', {what: lab})});
            if (!r || !dlg.isConnected) { paintPane(); return; }
            const k = cleanFontKey(typeof r === 'string' ? r : r.key ?? r.value ?? '');
            snapshot(); cfg.font[role].f = k; commit(t('Police : {what}', {what: lab})); paintPane(); schedule();
        }
        /** 🖼 Mon image : un média de l'app (sa référence, jamais l'image) */
        async function pickImage() {
            const P = W.LCNDA_PICKER; if (!P?.openMediaPicker) return;
            const m = await P.openMediaPicker({types: ['image'], title: t('🖼 Mon image derrière l’arbre')});
            const it = Array.isArray(m) ? m[0] : m; if (!it || !dlg.isConnected) return;
            const img = cleanImg({media: {id: it.id, file: String(it.filename || it.file || ''), name: String(it.title || it.name || it.filename || '')}, fit: cfg.bg.img?.fit, pos: cfg.bg.img?.pos, opacity: cfg.bg.img?.opacity ?? 35});
            if (!img) { toast(t('Cette image ne peut pas servir de fond.'), 'error'); return; }
            snapshot(); cfg.bg.img = img; commit(t('🖼 Mon image')); paintPane(); schedule();
        }
        /** « 💾 Garder dans Mes … » et 🗑 : la boîte à formes garde, l'app donne « ↶ Annuler » (la liste et le design reviennent ensemble) */
        const mineAfter = () => { cache = null; cfg = clone(cur()); if (!cfg.name) cfg.name = t('Mon arbre de famille'); pre = null; if (dlg.isConnected) paintAll(); };
        const withUndo = (msg, change) => { if (A().undoLocalChange) { A().undoLocalChange(msg, [KEY_MINE, KEY], change, mineAfter); mineAfter(); } else { change(); mineAfter(); toast(msg); } };
        function keepMine(cat) {
            const mc = MINE_CAT[cat], M = SH()?.mine; if (!mc || !M?.add) return;
            const inp = q(`[data-td-keepname="${cat}"]`), n = (M.list ? (shTry(() => M.list(mc), []) || []).length : 0) + 1;
            const name = cleanText(inp?.value || '', 40) || `${t(MINE_LABEL[mc])} ${n}`;
            const mk = mkOf(cat), path = cat === 'linkStyle' ? 'link.style' : cat === 'ns' ? 'ns.kind' : TILES[cat].path;
            withUndo(t('« {nm} » est gardé dans « {what} »', {nm: name, what: t(MINE_LABEL[mc])}), () => {
                const id = shTry(() => M.add(mc, name, mk), null);
                if (typeof id === 'string' && /^[a-z0-9]{4,24}$/.test(id)) { setP(cfg, path, `mine:${id}`); persist(cfg); }
            });
        }
        function delMine(mc, id) {
            const M = SH()?.mine; if (!M?.remove || !/^[a-z0-9]{4,24}$/.test(id)) return;
            const x = shTry(() => M.get?.(mc, id), null), nm = String(x?.name || '') || t(MINE_LABEL[mc]), ref = `mine:${id}`;
            withUndo(t('« {nm} » supprimé', {nm}), () => {
                shTry(() => M.remove(mc, id));
                const fix = (path, dflt) => { if (getP(cfg, path) === ref) setP(cfg, path, dflt); };
                ({band: () => fix('layout.band.kind', 'band'), link: () => fix('link.style', ''), linkShape: () => fix('link.shape', 'elbow'), box: () => fix('box.shape', 'rect'), ns: () => fix('ns.kind', ''), bg: () => fix('bg.kind', 'plain')})[mc]?.();
                persist(cfg);
            });
        }
        let dragI = null;
        dlg.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li) return; dragI = Number(li.dataset.i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', li.dataset.f); } catch (_) {} });
        dlg.addEventListener('dragover', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li || dragI === null) return; e.preventDefault(); qa('[data-td-fields] li').forEach(l => l.classList.toggle('is-over', l === li)); });
        dlg.addEventListener('drop', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li || dragI === null) return; e.preventDefault(); const from = dragI; dragI = null; moveField(from, Number(li.dataset.i)); });
        dlg.addEventListener('dragend', () => { dragI = null; qa('[data-td-fields] li').forEach(l => l.classList.remove('is-over')); });
        dlg.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=text], textarea')) { e.preventDefault(); undo(); }
            if (e.target.matches('[data-td-savename]')) { if (e.key === 'Enter') { e.preventDefault(); confirmSaveBar(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSaveBar(); q('[data-td-savemain]')?.focus(); } }
            if (e.target.matches('[data-md-newname]')) { if (e.key === 'Enter') { e.preventDefault(); designAction('renameok', e.target.closest('[data-md-id]')?.dataset.mdId || ''); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); renamingId = ''; paintDesigns(); } }
        });

        /* designs gardés : « 💾 Enregistrer mon design » (en bas, toujours visible), « 📂 Mes designs » et « 💾 Réglages enregistrés » */
        const after = () => { if (frame?.isConnected) frame.refresh(); paintDesigns(); paintDirty(); };
        const undoKey = (msg, change) => { const r = A().undoLocalChange ? A().undoLocalChange(msg, [KEY_LIST], change, after) : (change(), toast(msg)); after(); return r; };
        const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        function saveNamed() {
            const name = cleanText(q('[data-td-name]').value, 60) || t('Mon arbre de famille'); cfg.name = name;
            const st = readList(), same = savedId && st[savedId] ? savedId : Object.keys(st).find(k => st[k]?.name === name);
            undoKey(t('💾 Design « {nm} » enregistré', {nm: name}), () => { const s = readList(), id = same || freshId(s); s[id] = {name, date: today(), design: clean(cfg)}; writeList(s); savedId = id; });
            save();
        }
        /** le nom est demandé sur place, en bas (jamais de fenêtre du navigateur) */
        const openSaveBar = () => {
            const bar = q('[data-td-savebar]'), inp = q('[data-td-savename]'), st = readList();
            bar.hidden = false; q('[data-td-savemain]').hidden = true;
            inp.value = savedId && st[savedId] ? st[savedId].name : cfg.name || t('Mon arbre de famille');
            q('[data-td-savehint]').textContent = savedId && st[savedId] ? t('Garde le même nom pour mettre à jour « {nm} », ou écris un autre nom pour en faire un nouveau.', {nm: st[savedId].name}) : t('Il sera dans « 📂 Mes designs » et dans « 💾 Réglages enregistrés ».');
            inp.focus(); inp.select();
        };
        const closeSaveBar = () => { q('[data-td-savebar]').hidden = true; q('[data-td-savemain]').hidden = false; };
        let flashId = '';
        function confirmSaveBar() {
            const inp = q('[data-td-savename]'), name = cleanText(inp.value, 60);
            if (!name) { if (UI().fail) UI().fail(inp, t('Donne un nom à ce design.')); else toast(t('Donne un nom à ce design.'), 'error'); inp.focus(); return; }
            const st = readList(), same = Object.keys(st).find(k => st[k]?.name === name) || '';
            cfg.name = name; q('[data-td-name]').value = name;
            flashId = '';
            undoKey(same ? t('💾 Design « {nm} » mis à jour', {nm: name}) : t('💾 Design « {nm} » enregistré', {nm: name}), () => {
                const s = readList(), id = same && s[same] ? same : freshId(s); s[id] = {name, date: today(), design: clean(cfg)}; writeList(s); savedId = id; flashId = id;
            });
            closeSaveBar(); save(); designsOpen = true; paintDesigns(); paintDirty();
            q('[data-td-designs]')?.scrollIntoView({block: 'nearest'});
        }
        /* 📂 Mes designs : une ligne par design, ses boutons en clair */
        let designsOpen = true, renamingId = '';
        const swatchesOf = d => [d.bg.c1 || '#ffffff', d.box.male, d.box.fill === 'sex' ? d.box.female : d.box.male, d.border.color || '#080808'];
        function paintDesigns() {
            const host = q('[data-td-designs]'); if (!host) return;
            const list = rows();
            host.innerHTML = `<button type="button" class="td-designs-head" data-md="toggle" aria-expanded="${designsOpen}"><span>${esc(t('📂 Mes designs'))} <span class="td-designs-n">(${list.length})</span></span><span aria-hidden="true">${designsOpen ? '▾' : '▸'}</span></button>`
                + (!designsOpen ? '' : list.length ? `<ul class="td-designs-list">${list.map(([id, x]) => {
                    const d = clean(x.design), cur = id === savedId, nm = String(x.name);
                    return `<li data-md-id="${esc(id)}" class="${cur ? 'is-current' : ''}${id === flashId ? ' is-flash' : ''}"><span class="td-sw" aria-hidden="true">${swatchesOf(d).map(c => `<i style="background:${esc(c)}"></i>`).join('')}</span>`
                        + (renamingId === id ? `<span class="td-md-edit"><input type="text" maxlength="60" data-md-newname value="${esc(nm)}" aria-label="${esc(t('Nouveau nom'))}"><button type="button" class="button small" data-md="renameok">${esc(t('✓ OK'))}</button><button type="button" class="button small secondary" data-md="renamecancel">${esc(t('Annuler'))}</button></span>`
                            : `<span class="td-md-name"><b>${esc(nm)}</b><small>${x.date ? String(UI().when?.(x.date) || esc(x.date)) : ''}${cur ? ` · ${esc(t('✓ celui à l’écran'))}` : ''}</small></span>`
                            + `<span class="td-md-acts"><button type="button" class="button small" data-md="apply" title="${esc(t('Mettre ce design à l’écran (et sur les arbres)'))}">${esc(t('Appliquer'))}</button><button type="button" class="button small secondary" data-md="rename">${esc(t('✎ Renommer'))}</button><button type="button" class="button small secondary" data-md="replace" title="${esc(t('Ce design prend ce qui est à l’écran maintenant'))}">${esc(t('↻ Remplacer par le design actuel'))}</button><button type="button" class="button small secondary" data-md="dup">${esc(t('⧉ Dupliquer'))}</button><button type="button" class="button small secondary td-md-del" data-md="del" aria-label="${esc(t('Supprimer « {nm} »', {nm}))}">${esc(t('🗑 Supprimer'))}</button></span>`)
                        + '</li>';
                }).join('')}</ul>` : `<p class="muted td-help">${esc(t('Aucun design enregistré pour l’instant. « 💾 Enregistrer mon design », en bas, le garde ici sous un nom.'))}</p>`);
            const ni = host.querySelector('[data-md-newname]'); if (ni) { ni.focus(); ni.select(); }
            if (flashId) setTimeout(() => { flashId = ''; host.querySelector('.is-flash')?.classList.remove('is-flash'); }, 1600);
        }
        const showDesigns = () => { designsOpen = true; paintDesigns(); const h = q('[data-td-designs]'); h?.scrollIntoView({block: 'start', behavior: 'smooth'}); h?.querySelector('.td-designs-head')?.focus({preventScroll: true}); };
        function designAction(act, id) {
            if (act === 'toggle') { designsOpen = !designsOpen; renamingId = ''; paintDesigns(); return; }
            const st = readList(), x = st[id]; if (!x) return;
            const nm = String(x.name);
            if (act === 'apply') { const d = clean(x.design); d.name = nm; savedId = id; replaceCfg(d, t('Design « {nm} » appliqué', {nm}), {toastUndo: true}); paintDesigns(); return; }
            if (act === 'rename') { renamingId = id; paintDesigns(); return; }
            if (act === 'renamecancel') { renamingId = ''; paintDesigns(); return; }
            if (act === 'renameok') {
                const inp = q(`[data-md-id="${id}"] [data-md-newname]`), name = cleanText(inp?.value || '', 60);
                if (!name) { inp && UI().fail ? UI().fail(inp, t('Donne un nom à ce design.')) : toast(t('Donne un nom à ce design.'), 'error'); return; }
                if (name !== nm && rows().some(([k, r]) => k !== id && r.name === name)) { toast(t('Un design « {nm} » existe déjà.', {nm: name}), 'error'); inp?.focus(); return; }
                renamingId = '';
                if (name === nm) { paintDesigns(); return; }
                undoKey(t('✎ Renommé en « {nm} »', {nm: name}), () => { const s = readList(); if (s[id]) { s[id].name = name; s[id].design = clean({...s[id].design, name}); writeList(s); } });
                if (id === savedId) { cfg.name = name; q('[data-td-name]').value = name; save(); }
                return;
            }
            if (act === 'replace') { undoKey(t('↻ « {nm} » remplacé par le design actuel', {nm}), () => { const s = readList(); if (s[id]) { s[id] = {...s[id], date: today(), design: clean({...cfg, name: nm})}; writeList(s); } savedId = id; }); if (cfg.name !== nm) { cfg.name = nm; q('[data-td-name]').value = nm; save(); } return; }
            if (act === 'dup') { const copy = UI().freeName ? UI().freeName(nm, rows().map(([, r]) => r.name)) : `${nm} (2)`; undoKey(t('⧉ Copie « {nm} » créée', {nm: copy}), () => { const s = readList(), k = freshId(s); s[k] = {name: copy, date: today(), design: clean({...x.design, name: copy})}; writeList(s); flashId = k; }); return; }
            if (act === 'del') { undoKey(t('🗑 Design « {nm} » supprimé', {nm}), () => { const s = readList(); delete s[id]; writeList(s); if (savedId === id) savedId = ''; }); }
        }
        function duplicateCurrent() {
            const names = rows().map(([, x]) => x.name), nm = UI().freeName ? UI().freeName(cfg.name || t('Mon design'), names) : `${cfg.name} (2)`;
            undoKey(t('⧉ Copie « {nm} » créée', {nm}), () => { const s = readList(), id = freshId(s); s[id] = {name: nm, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), design: clean({...cfg, name: nm})}; writeList(s); savedId = id; });
            snapshot(); cfg.name = nm; commit(t('Dupliquer')); q('[data-td-name]').value = nm; paintDirty();
        }
        /** ⤒ un .lcnda-arbre.json : par la fenêtre d'import de l'app (K13 : déposer, « Voilà ce qui va entrer », importer), validé avant */
        const takeImported = d => {
            const names = rows().map(([, x]) => x.name), nm = names.includes(d.name) && UI().freeName ? UI().freeName(d.name, names) : d.name; d.name = nm;
            undoKey(t('⤒ Design « {nm} » ouvert et gardé', {nm}), () => { const s = readList(), id = freshId(s); s[id] = {name: nm, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), design: d}; writeList(s); savedId = id; });
            addTraits(d.traits);
            replaceCfg(d, t('Ouvrir un fichier'));
        };
        async function importFile() {
            if (UI().openImportDialog) {
                const r = await UI().openImportDialog({title: t('Ouvrir un design d’arbre'), accept: '.json,application/json', noun: 'design',
                    analyze: async files => { let d; try { d = parseImport(await files[0].text()); } catch (err) { return {ok: false, count: 0, summaryHtml: esc(err.message)}; } return {count: 1, noun: 'design', data: d, summaryHtml: `<b>${esc(t('Design « {nm} »', {nm: d.name}))}</b>`}; },
                    run: an => { takeImported(an.data); return {message: ''}; }});
                return !!r;
            }
            const text = await pickFile(); if (text == null) return false;
            let d; try { d = parseImport(text); } catch (err) { toast(err.message, 'error'); return false; }
            takeImported(d); return true;
        }
        let frame = null;
        if (UI().presetsFrame) {
            frame = UI().presetsFrame({id: 'arbre-design', title: t('Réglages enregistrés'), what: t('ce design d’arbre'), quietApply: false,
                list: () => rows().map(([, x]) => ({name: x.name, date: typeof x.date === 'string' ? x.date : ''})),
                defaultName: () => cfg.name,
                apply: i => { const r = rows()[i]; if (!r) return false; const d = clean(r[1].design); d.name = r[1].name; savedId = r[0]; replaceCfg(d, t('Design « {nm} »', {nm: r[1].name})); paintDesigns(); },
                save: name => { const st = readList(), same = Object.keys(st).find(k => st[k]?.name === name) || freshId(st); cfg.name = name; st[same] = {name, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), design: clean(cfg)}; writeList(st); savedId = same; save(); q('[data-td-name]').value = name; paintDesigns(); paintDirty(); },
                replace: i => { const r = rows()[i]; if (!r) return false; const st = readList(); st[r[0]] = {...st[r[0]], date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), design: clean({...cfg, name: r[1].name})}; writeList(st); paintDesigns(); paintDirty(); },
                rename: (i, name) => { const r = rows()[i]; if (!r) return false; undoKey(t('✎ Renommé en « {nm} »', {nm: name}), () => { const st = readList(); if (st[r[0]]) { st[r[0]].name = name; st[r[0]].design = clean({...st[r[0]].design, name}); writeList(st); } }); if (r[0] === savedId) { cfg.name = name; q('[data-td-name]').value = name; save(); } },
                duplicate: i => { const r = rows()[i]; if (!r) return false; const nm = UI().freeName(r[1].name, rows().map(([, x]) => x.name)); undoKey(t('⧉ Copie « {nm} » créée', {nm}), () => { const st = readList(); st[freshId(st)] = {name: nm, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), design: clean({...r[1].design, name: nm})}; writeList(st); }); },
                exportOne: i => { const r = rows()[i]; if (r) download({...clean(r[1].design), name: r[1].name}); return false; },
                remove: i => { const r = rows()[i]; if (!r) return false; undoKey(t('🗑 Design « {nm} » supprimé', {nm: r[1].name}), () => { const st = readList(); delete st[r[0]]; writeList(st); if (savedId === r[0]) savedId = ''; }); },
                importOne: () => importFile(),
            });
            q('[data-td-presets]').appendChild(frame);
        }

        // le design à l'écran est-il un des designs gardés ? (après un rechargement de la page aussi)
        { const now = JSON.stringify(clean(cfg)), hit = rows().find(([, x]) => JSON.stringify(clean({...x.design, name: x.name})) === now); if (hit) savedId = hit[0]; }
        designsOpen = rows().length > 0;
        const close = () => { if (dlg.open) dlg.close(); };
        dlg.addEventListener('close', () => { ro?.disconnect(); cancelAnimationFrame(pvTimer); dlg.remove(); if (openDlg === dlg) openDlg = null; try { opts.onClose?.(clone(cur())); } catch (err) { console.error(err); } });
        paintAll(); paintDesigns();
        dlg.showModal();
        schedule();
        return {dialog: dlg, close};
    }

    const api = {
        current: () => clone(cur()),
        cardHtml: (person, ctx) => { tick(); return cardHtmlD(cur(), person, ctx); },
        cardClass: (person, ctx) => cardClassD(cur(), person, ctx), ajusteFormes,
        cardStyle: (person, ctx) => cardStyleD(cur(), person, ctx),
        nsStyle: () => nsStyleD(cur()),
        linkStyle: () => linkStyleD(cur()),
        applyTo: el => applyToD(cur(), el),
        legendHtml: () => legendHtmlD(cur()),
        titleHtml: (o = {}) => titleHtmlD(cur(), o),
        openEditor,
        onChange: fn => { if (typeof fn !== 'function') return () => {}; listeners.add(fn); return () => listeners.delete(fn); },
        marksShown, setMarks, followGender, fromStart: k => clone(fromStart(k)),
        clean, starts: () => Object.keys(START_DEFS), FIELD_KEYS: [...FIELD_KEYS], previewHtml: (d, w = 600) => previewHtml(d || cur(), w).html, parseImport,
        KEY, KEY_LIST, MARKS,
    };
    ext.treeDesign = api;
})();
