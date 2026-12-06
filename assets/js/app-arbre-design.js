/* 🎨 Design des arbres (Graphiques) : le moteur et l'éditeur « 🎨 Créer mon design d’arbre » (tâche n° 77, WP3).
 *
 * Réglages (localStorage, donc base, sauvegarde et « 💾 Réglages enregistrés ») :
 *   'genealogie-tree-design'  : le design en cours, un objet {v: 1, name, start, layout, link, box, border, rules, fields, ns, bg, title, legend, font, fontSize, theme}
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
    const W = window;
    const ext = W.LCNDA_EXT = W.LCNDA_EXT || {};
    const t = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const N = s => s; // texte traduit plus tard, au moment de l'écrire (t)
    const A = () => W.LCNDA_APP || {};
    const UI = () => W.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = o => JSON.parse(JSON.stringify(o));
    const KEY = 'genealogie-tree-design', KEY_LIST = 'genealogie-tree-designs', VER = 1;
    const OLD_FIELDS = 'genealogie-tree-card-fields', OLD_GENDER = 'genealogie-gender-colors', OLD_DESIGNS = 'genealogie-designs', OLD_PORTRAITS = 'genealogie-portraits';
    const HEX = /^#[0-9a-f]{6}$/i;
    const MARKS = 'genealogie-graph-marks'; // 🧷 Repères (Graphiques) : le seul interrupteur des repères « sans source »
    const marksRaw = () => { try { return localStorage.getItem(MARKS); } catch (_) { return null; } };
    const marksShown = () => { const r = marksRaw(); if (r == null || r === '') return false; try { return JSON.parse(r) === 'nosource'; } catch (_) { return r === 'nosource'; } };
    const readJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
    const toast = (m, k) => A().toast?.(m, k);

    /* ── les données possibles d'une case (ordre de départ, libellé, groupe) ── */
    const FIELD_DEFS = [
        ['first', N('Prénom(s)')], ['last', N('Nom')], ['custom', N('Surnom (champ à moi)')], ['sexSym', N('Sexe (♂ ♀)')], ['photo', N('Photo')], ['sosa', N('Numéro Sosa')],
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

    /* ── le design vierge et les points de départ ── */
    const blank = () => ({
        v: VER, name: '', start: 'blank', theme: '',
        layout: {orient: 'up', gapX: 16, gapY: 46, band: {on: false, style: 'band', label: 'word'}},
        link: {shape: 'elbow', curve: 50, width: 2, dash: 'solid', color: '', bySex: false},
        box: {shape: 'rect', radius: 0, radiusExact: false, radiusAll: 8, radiusEach: false, rTL: 8, rTR: 8, rBR: 8, rBL: 8, width: 150, minH: 0, pad: 7, fill: 'one', male: '#ffffff', female: '#ffffff', other: '#ffffff', text: '#111111', shadow: false, lineGap: 2},
        border: {width: 2, style: 'solid', color: ''},
        rules: {sex: false, male: '#1c7ed6', female: '#d6336c', gen: false, genStep: 0.5, genColor: '', branch: false, pat: '#1971c2', mat: '#c2255c', status: false, deadStyle: 'solid', deadColor: '', checkStyle: 'dotted', checkColor: '', root: false, rootWidth: 4, rootColor: ''},
        fields: withRest(CONTENT.mini()),
        ns: {style: 'dashed', color: '#d6336c', opacity: 45, text: 'sans source', width: 3, legend: true, crit: {person: true, event: true, family: false, media: false, census: false, need: 'any', livingSkip: false}},
        bg: {kind: 'plain', c1: '', c2: '#eef4ff'},
        title: {on: false, text: '', size: 18, color: '', legendColor: ''},
        legend: false,
        font: 'app', fontSize: 12,
    });
    const deep = (a, b) => { const o = clone(a); Object.entries(b).forEach(([k, v]) => { o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? deep(o[k], v) : clone(v); }); return o; };
    const START_DEFS = {
        blank: {label: N('Vierge'), sub: N('tout à faire'), d: {}},
        lcnda: {label: N('Comme l’application'), sub: N('noir, blanc, bleu'), d: {box: {width: 175, minH: 78, pad: 11, fill: 'sex', text: '', shadow: true, lineGap: 7}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())}},
        // les 4 cases de l'ancienne fenêtre « Couleurs des stats et des arbres » (A5) : la couleur de chaque sexe est celle des portraits
        blanches: {label: N('Blanches'), sub: N('comme avant'), d: () => ({box: {width: 175, pad: 9, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 3}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())})},
        genre: {label: N('Couleurs homme / femme'), sub: N('fond pâle, trait de couleur'), d: () => { const c = portraitColors(); return {box: {width: 175, pad: 9, fill: 'sex', male: mix(c.m, '#ffffff', .86), female: mix(c.f, '#ffffff', .86), other: '#f4f4f4', text: '', shadow: true, lineGap: 3}, border: {width: 3}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest(CONTENT.lcnda())}; }},
        photo: {label: N('Avec photo'), sub: N('le portrait au-dessus du nom'), d: () => { const c = portraitColors(); return {box: {width: 160, pad: 9, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 3}, link: {shape: 'curve'}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 4}, fontSize: 13, fields: withRest([mkField('photo', true), mkField('sosa', true, {size: 80, color: '#0066cc', bold: true}), ...CONTENT.lcnda()])}; }},
        mini: {label: N('Mini'), sub: N('le nom seul'), d: () => { const c = portraitColors(); return {box: {width: 120, pad: 6, fill: 'one', male: '#ffffff', text: '', shadow: true, lineGap: 2}, rules: {sex: true, male: c.m, female: c.f}, ns: {style: 'outline', width: 3}, fontSize: 12, fields: withRest(CONTENT.mini())}; }},
        parchemin: {label: N('Parchemin'), sub: N('à encadrer'), d: {font: 'palatino', bg: {kind: 'paper', c1: '#efe2c2', c2: '#e2c595'}, box: {shape: 'round', radius: 10, male: '#f7eedb', female: '#f7eedb', other: '#f7eedb', text: '#4a3420'},
            border: {width: 2, style: 'double', color: '#6b4a2b'}, link: {shape: 'curve', color: '#6b4a2b'}, title: {on: true, size: 22}, layout: {band: {on: true, style: 'label'}}, fields: withRest(CONTENT.classic())}},
        pastel: {label: N('Moderne pastel'), sub: N('doux, arrondi'), d: {font: 'trebuchet', box: {shape: 'pill', radius: 20, fill: 'sex', male: '#d0ebff', female: '#ffdeeb', other: '#f1f3f5', text: '#222222'},
            border: {width: 0, style: 'none', color: '#888888'}, link: {shape: 'curve', color: '#9aa5b1', width: 3}, bg: {kind: 'grad', c1: '#ffffff', c2: '#f1f3f5'}, legend: true, fields: withRest(CONTENT.classic())}},
        fan: {label: N('Éventail'), sub: N('demi-cercle'), d: {layout: {orient: 'fan'}, box: {fill: 'branch'}, title: {on: true, size: 18}, fields: withRest(CONTENT.print())}},
        nb: {label: N('Noir et blanc'), sub: N('à imprimer'), d: {font: 'georgia', box: {text: '#000000'}, border: {color: '#000000'}, link: {color: '#000000'}, bg: {c1: '#ffffff'}, layout: {orient: 'down', band: {on: true, style: 'ruler', label: 'num'}}, fields: withRest(CONTENT.print()), rules: {status: true, root: true}}},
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
    const FONTS = {app: '', arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', palatino: "'Palatino Linotype', Palatino, 'Book Antiqua', serif", times: "'Times New Roman', Times, serif", mono: "'Courier New', Courier, monospace", trebuchet: "'Trebuchet MS', sans-serif"};
    const FONT_LABEL = {app: N('Comme l’app'), arial: 'Arial', georgia: 'Georgia', palatino: 'Palatino', times: 'Times', mono: N('Machine à écrire'), trebuchet: 'Trebuchet'};

    /* ── validation stricte (fichier importé, valeur venue de la base) : chaque valeur est vérifiée, le reste est jeté ── */
    const ENUMS = {
        start: [...Object.keys(START_DEFS), 'custom'], theme: ['', ...Object.keys(THEMES)], font: Object.keys(FONTS),
        'layout.orient': ['up', 'down', 'right', 'fan'], 'layout.band.style': ['band', 'stripes', 'label', 'ruler'], 'layout.band.label': ['num', 'word', 'sosa'],
        'link.shape': ['elbow', 'straight', 'curve', 'bracket', 'none'], 'link.dash': ['solid', 'dashed', 'dotted'],
        'box.shape': ['rect', 'round', 'pill', 'cut', 'oval'], 'box.fill': ['sex', 'gen', 'branch', 'one'],
        'border.style': ['solid', 'dashed', 'dotted', 'double', 'none'], 'rules.deadStyle': ['solid', 'dashed', 'dotted', 'double'], 'rules.checkStyle': ['solid', 'dashed', 'dotted', 'double'],
        'ns.style': ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], 'ns.crit.need': ['any', 'birth', 'both'], 'bg.kind': ['plain', 'grad', 'paper', 'grid'],
    };
    const FENUMS = {abbr: ['sym', 'word', 'none'], date: ['asis', 'full', 'num', 'my', 'year'], cond: ['filled', 'always', 'gen2', 'root']};
    const RANGES = {
        v: [1, 1], 'layout.gapX': [0, 80], 'layout.gapY': [8, 160], 'link.curve': [0, 100], 'link.width': [0, 10], 'box.radius': [0, 40], 'box.width': [60, 320], 'box.minH': [0, 200],
        'box.pad': [0, 30], 'box.radiusAll': [0, 60], 'box.rTL': [0, 60], 'box.rTR': [0, 60], 'box.rBR': [0, 60], 'box.rBL': [0, 60], 'box.lineGap': [0, 16], 'border.width': [0, 10], 'rules.genStep': [0, 2], 'rules.rootWidth': [0, 12], 'ns.opacity': [5, 100], 'ns.width': [1, 10],
        'title.size': [10, 48], fontSize: [8, 24],
    };
    const COLOR_KEYS = new Set(['color', 'male', 'female', 'other', 'text', 'pat', 'mat', 'c1', 'c2', 'genColor', 'deadColor', 'checkColor', 'rootColor', 'legendColor']);
    const COLOR_NONE = new Set(['link.color', 'border.color', 'box.text', 'bg.c1', 'rules.genColor', 'rules.deadColor', 'rules.checkColor', 'rules.rootColor', 'title.color', 'title.legendColor']); // '' = comme l'app (suit le thème clair ou sombre)
    const TEXT_MAX = {name: 60, 'title.text': 120, 'ns.text': 40};
    const cleanText = (v, max) => String(v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
    function cleanNode(tpl, raw, path) {
        const out = {};
        Object.entries(tpl).forEach(([k, def]) => {
            const p = path ? `${path}.${k}` : k, v = raw && typeof raw === 'object' ? raw[k] : undefined;
            if (p === 'fields') { out[k] = cleanFields(v); return; }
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
    const clean = raw => cleanNode(blank(), raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, '');

    /* ── reprise des anciens réglages (une fois : rien n'est effacé) ── */
    const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join(''); };
    function migrated() {
        const d = fromStart('lcnda');
        const g = readJSON(OLD_GENDER);
        if (g && typeof g === 'object') {
            if (HEX.test(g.male?.bg || '')) d.box.male = g.male.bg.toLowerCase();
            if (HEX.test(g.female?.bg || '')) d.box.female = g.female.bg.toLowerCase();
            if (HEX.test(g.unknown?.bg || '')) d.box.other = g.unknown.bg.toLowerCase();
            if (HEX.test(g.male?.text || '') && g.male.text.toLowerCase() !== '#000000') d.box.text = g.male.text.toLowerCase();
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
                case 'parchemin': d.font = 'palatino'; d.box.male = d.box.female = d.box.other = '#f7eedb'; d.box.text = '#4a3420'; d.border = {width: 2, style: 'double', color: '#6b4a2b'}; break;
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
        let raw = null, sig = ''; try { raw = localStorage.getItem(KEY); sig = (raw !== null ? raw : '\u0000' + [OLD_FIELDS, OLD_GENDER, OLD_DESIGNS, OLD_PORTRAITS].map(k => localStorage.getItem(k) || '').join('\u0001')) + '\u0002' + (marksRaw() || ''); } catch (_) {}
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
        if (f === 'asis') return s;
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
                if (f.date === 'asis') { const b = String(p.birth_date || p.birth_year || '').trim(), dd = String(p.death_date || '').trim() || (living ? t('aujourd’hui') : String(p.death_year || '').trim()); return b || dd ? `${b || '?'} — ${dd || '?'}` : ''; }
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
    const fStyle = f => `font-size:${f.size}%;font-weight:${f.bold ? 700 : 400};${f.italic ? 'font-style:italic;' : ''}${f.color ? `color:${f.color};` : ''}`;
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
            const span = `<span class="td-v td-k-${f.k}" style="${fStyle(f)}">${esc(v)}</span>`;
            if (f.inline && lines.length) { const l = lines[lines.length - 1]; l.html += ' ' + span; l.name = l.name || isName; }
            else lines.push({html: span, name: isName});
        });
        if (!anyName && !lines.length) lines.push({html: `<span class="td-v">${esc([firstOf(p), lastOf(p)].filter(Boolean).join(' ') || t('Personne sans nom'))}</span>`, name: true});
        const gap = d.box.lineGap;
        let strongDone = false;
        const out = lines.map((l, i) => {
            const st = `style="${i ? `margin-top:${gap}px;` : ''}"`;
            if (l.name && !strongDone) { strongDone = true; return `<strong class="td-line td-name" ${st}>${l.html}</strong>`; }
            return `<small class="td-line" ${st}>${l.html}</small>`;
        }).join('');
        let extra = '';
        if (c.repeatOf) {
            const r = c.repeatOf, s = typeof r === 'object' ? Number(r.sosa) || 0 : Number(r) || 0, nm = typeof r === 'object' && r.name ? String(r.name) : '';
            const txt = nm ? t('↻ Déjà dans l’arbre : {nm}', {nm}) : s ? t('↻ Déjà dans l’arbre : Sosa {n}', {n: s}) : t('↻ Déjà dans l’arbre');
            extra += `<small class="td-line td-repeat-of" style="margin-top:${gap}px">${esc(txt)}</small>`;
        }
        if (nsOn(d, p, c)) {
            if (d.ns.style === 'dot') extra += `<i class="td-ns-badge" style="background:${d.ns.color}" title="${esc(t('Sans source'))}"></i>`;
            if (d.ns.style === 'text') extra += `<small class="td-line td-ns-label" style="color:${d.ns.color};margin-top:${gap}px">${esc(nsText(d))}</small>`;
        }
        return photo + out + extra;
    }
    const nsText = d => (d.ns.text === 'sans source' ? t('sans source') : d.ns.text) || t('sans source');
    function borderFor(d, p, c) {
        const r = d.rules; let w = d.border.width, style = d.border.style, color = d.border.color || 'var(--ink)';
        if (r.sex) { const s = sexOf(p); if (s !== 'u') color = s === 'm' ? r.male : r.female; }
        if (r.branch && c.branch) color = c.branch === 'pat' ? r.pat : r.mat;
        if (r.gen) { w = Math.max(0.5, w - c.gen * r.genStep); if (r.genColor && c.gen) color = mix(r.genColor, '#ffffff', Math.min(.7, (c.gen - 1) * .2)); }
        if (r.status && style !== 'none') { const chk = p.living_status === 'unknown' || p.to_check, dead = p.living_status === 'deceased'; style = chk ? r.checkStyle : dead ? r.deadStyle : style; if (chk && r.checkColor) color = r.checkColor; else if (dead && !chk && r.deadColor) color = r.deadColor; }
        if (r.root && c.isRoot) { w = r.rootWidth; if (style === 'none') style = 'solid'; if (r.rootColor) color = r.rootColor; }
        return {w: Math.round(w * 10) / 10, style, color};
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
    const radiusCss = b => (b.radiusExact ? (b.radiusEach ? `${b.rTL}px ${b.rTR}px ${b.rBR}px ${b.rBL}px` : `${b.radiusAll}px`) : b.shape === 'round' ? `${Math.max(4, b.radius)}px` : b.shape === 'pill' ? '999px' : b.shape === 'oval' ? '50%' : '0');
    function cardStyleD(d, person, ctx) {
        const p = person && typeof person === 'object' ? person : {}, c = normCtx(p, ctx), b = d.box, bd = borderFor(d, p, c);
        const radius = radiusCss(b);
        let s = `width:${b.width}px;${b.minH ? `min-height:${b.minH}px;` : ''}padding:${b.pad}px;border:${bd.style === 'none' || !bd.w ? '0' : `${bd.w}px ${bd.style} ${bd.color}`};border-radius:${radius};`
            + `background:${fillFor(d, p, c)};${b.text ? `color:${b.text};` : ''}box-shadow:${b.shadow ? 'var(--shadow-small, 4px 4px 0 rgba(5,93,255,.28))' : 'none'};`
            + `font-size:${d.fontSize}px;${FONTS[d.font] ? `font-family:${FONTS[d.font]};` : ''}${b.shape === 'oval' ? 'text-align:center;' : 'text-align:left;'}`;
        if (b.shape === 'cut' && !b.radiusExact) s += 'clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);';
        if (nsOn(d, p, c)) s += nsCss(d);
        return s;
    }
    function cardClassD(d, person, ctx) {
        const p = person && typeof person === 'object' ? person : {}, c = normCtx(p, ctx);
        return ['td-card', `td-sex-${sexOf(p)}`, `td-gen-${Math.min(c.gen, 9)}`, c.branch ? `td-br-${c.branch}` : '', c.isRoot ? 'td-root' : '', `td-shape-${d.box.shape}`,
            nsOn(d, p, c) ? `td-ns td-ns-${d.ns.style}` : '', c.repeatOf ? 'td-repeat' : ''].filter(Boolean).join(' ');
    }
    function nsStyleD(d) { const n = clone(d.ns); return {...n, text: nsText(d), cls: `td-ns td-ns-${n.style}`, css: nsCss(d)}; }
    function linkStyleD(d) {
        const L = d.link;
        const dasharray = L.dash === 'dashed' ? '6 4' : L.dash === 'dotted' ? '2 3' : '';
        const color = L.color || 'var(--ink)';
        return {shape: L.shape, curve: L.curve, width: L.width, dash: L.dash, dasharray, color, bySex: L.bySex, male: d.rules.male, female: d.rules.female,
            colorFor: parent => { if (!L.bySex || !parent) return color; const s = sexOf(parent); return s === 'm' ? d.rules.male : s === 'f' ? d.rules.female : color; },
            path: (x1, y1, x2, y2, horiz = false) => linkPath(L, x1, y1, x2, y2, horiz)};
    }
    function linkPath(L, x1, y1, x2, y2, horiz) {
        const k = L.curve / 100;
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
    function bgCss(d) {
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
        if (d.ns.on && d.ns.legend) {
            const n = d.ns, css = n.style === 'dashed' || n.style === 'outline' ? `border:2px ${n.style === 'dashed' ? 'dashed' : 'solid'} ${n.color}` : n.style === 'fade' ? `background:currentColor;opacity:${n.opacity / 100}` : n.style === 'hatch' ? `background:repeating-linear-gradient(45deg,${n.color} 0 2px,transparent 2px 5px)` : `background:${n.color}`;
            items.push(sw(css, `⚠ ${t('Sans source')}`));
        }
        return items.length ? `<div class="td-legend"${d.title.legendColor ? ` style="color:${d.title.legendColor}"` : ''}>${items.join('')}</div>` : '';
    }
    function titleHtmlD(d, o = {}) {
        if (!d.title.on) return '';
        const name = String(o.name || '').trim(), raw = d.title.text || t('Ascendance de {personne}');
        const txt = raw.replace(/\{personne\}/g, name).replace(/\s+/g, ' ').trim();
        return txt ? `<div class="td-title" style="font-size:${d.title.size}px;${d.title.color ? `color:${d.title.color};` : ''}">${esc(txt)}</div>` : '';
    }
    const TD_CLASSES = ['td-on', 'td-l-elbow', 'td-l-straight', 'td-l-curve', 'td-l-bracket', 'td-l-none', 'td-o-up', 'td-o-down', 'td-o-right', 'td-o-fan', 'td-band'];
    function applyToD(d, el) {
        if (!el || !el.classList) return;
        el.classList.remove(...TD_CLASSES);
        el.classList.add('td-on', `td-l-${d.link.shape}`, `td-o-${d.layout.orient}`); if (d.layout.band.on) el.classList.add('td-band');
        const v = {
            '--td-link-color': d.link.color || 'var(--ink)', '--td-link-w': `${d.link.width}px`, '--td-link-style': d.link.dash,
            '--td-bg': bgCss(d), '--td-font': FONTS[d.font] || 'inherit', '--td-fs': `${d.fontSize}px`, '--td-text': d.box.text || 'inherit',
            '--td-gap-x': `${d.layout.gapX}px`, '--td-gap-y': `${d.layout.gapY}px`, '--td-box-w': `${d.box.width}px`, '--td-radius': `${Math.round(d.link.curve / 100 * 18)}px`,
        };
        Object.entries(v).forEach(([k, x]) => el.style.setProperty(k, x));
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
            const L = linkStyleD(d); let links = '';
            if (d.link.shape !== 'none') for (let s = 2; s < 2 ** G; s++) {
                const c = pos[s >> 1], p = pos[s]; let x1, y1, x2, y2;
                if (!horiz) { x1 = c.x + bw / 2; x2 = p.x + bw / 2; const up = d.layout.orient !== 'down'; y1 = up ? c.y : c.y + bh; y2 = up ? p.y + bh : p.y; }
                else { y1 = c.y + bh / 2; y2 = p.y + bh / 2; x1 = c.x + bw; x2 = p.x; }
                links += `<path d="${L.path(x1, y1, x2, y2, horiz)}" fill="none" stroke="${L.colorFor(DEMO[s])}" stroke-width="${L.width}"${L.dasharray ? ` stroke-dasharray="${L.dasharray}"` : ''}/>`;
            }
            let band = '';
            if (d.layout.band.on) for (let g = 0; g < G; g++) {
                const lab = d.layout.band.label === 'num' ? t('Génération {n}', {n: g + 1}) : d.layout.band.label === 'sosa' ? (g ? t('Sosa {a}–{b}', {a: 2 ** g, b: 2 ** (g + 1) - 1}) : 'Sosa 1') : t(GENWORD[g]);
                const yrs = d.layout.band.style === 'ruler' ? `<br><span class="td-pv-yr">${esc(t('vers {y}', {y: [1932, 1903, 1873][g]}))}</span>` : '';
                if (!horiz) {
                    const row = d.layout.orient === 'down' ? g : G - 1 - g, y = topPad + row * (bh + gy) - gy / 2;
                    const st = d.layout.band.style === 'stripes' ? (g % 2 ? 'background:rgba(5,93,255,.08);' : '') : d.layout.band.style === 'band' ? `background:${g % 2 ? 'rgba(0,0,0,.05)' : 'rgba(0,0,0,.02)'};border-top:1px solid rgba(0,0,0,.08);` : d.layout.band.style === 'ruler' ? 'border-top:1px dashed #888;' : '';
                    band += `<div class="td-pv-band" style="top:${y}px;height:${bh + gy}px;${st}"><span>${esc(lab)}${yrs}</span></div>`;
                } else band += `<div class="td-pv-band td-pv-band-h" style="top:${topPad}px;left:${12 + g * (bw + gy)}px;width:${bw}px">${esc(lab)}</div>`;
            }
            const boxes = Object.entries(pos).map(([s, q]) => { const p = DEMO[s], c = demoCtx(+s); return `<div class="${cardClassD(d, p, c)}" title="${esc(`${firstOf(p)} ${lastOf(p)}`)}" style="position:absolute;left:${q.x}px;top:${q.y}px;min-height:${bh}px;${cardStyleD(d, p, c)}">${cardHtmlD(d, p, c)}</div>`; }).join('');
            inner = `${band}<svg class="td-pv-links" width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${links}</svg>${boxes}`;
        }
        const z = Math.max(0.2, Math.min(zoom, avail / Wd));
        const font = FONTS[d.font] ? `font-family:${FONTS[d.font]};` : '';
        const html = `<div class="td-pv-fit" style="width:${Math.floor(Wd * z)}px;height:${Math.ceil(H * z)}px"><div class="td-pv-canvas" style="width:${Wd}px;height:${H}px;transform:scale(${z});background:${bgCss(d) === 'transparent' ? 'var(--white, #fff)' : bgCss(d)};${d.box.text ? `color:${d.box.text};` : ''}${font}">${title}${inner}${legend ? `<div class="td-pv-legend">${legend}</div>` : ''}</div></div>`;
        return {html, W: Wd, H, bh, zoom: z};
    }

    /* ── designs gardés ('genealogie-tree-designs') ── */
    const readList = () => { const v = readJSON(KEY_LIST); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const writeList = st => { try { localStorage.setItem(KEY_LIST, JSON.stringify(st)); } catch (_) { throw new Error(t('Plus de place pour enregistrer ce design.')); } };
    const rows = () => Object.entries(readList()).filter(([, x]) => x && typeof x === 'object' && typeof x.name === 'string').sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr'));
    const freshId = st => { let n = Date.now(); while (st[String(n)]) n++; return String(n); };
    const fileName = name => `${(String(name || 'design').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'design').slice(0, 60)}.lcnda-arbre.json`;
    function download(design) {
        const d = clean(design), blob = new Blob([JSON.stringify({lcnda: 'design-arbre', version: VER, design: d}, null, 2)], {type: 'application/json'});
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
        return d;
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
    const PANES = {
        layout: [
            {k: 'layout.orient', type: 'select', label: N('Forme'), opts: o2(['up', N('Ascendants, de bas en haut')], ['down', N('Ascendants, de haut en bas')], ['right', N('Ascendants, de gauche à droite')], ['fan', N('Éventail (demi-cercle)')])},
            {k: 'layout.gapX', type: 'range', label: N('Écart entre cases'), min: 0, max: 80, step: 1, unit: 'px'},
            {k: 'layout.gapY', type: 'range', label: N('Écart entre générations'), min: 8, max: 160, step: 2, unit: 'px'},
            {k: 'layout.band.on', type: 'toggle', label: N('Bande des générations')},
            {k: 'layout.band.style', type: 'select', label: N('Dessin de la bande'), opts: o2(['band', N('Bande')], ['stripes', N('Rayures alternées')], ['label', N('Étiquette seule')], ['ruler', N('Règle avec années')]), show: d => d.layout.band.on},
            {k: 'layout.band.label', type: 'select', label: N('Nom de bande'), opts: o2(['num', N('Génération 1, 2, 3…')], ['word', N('Parents, Grands-parents…')], ['sosa', N('Sosa 2–3, 4–7…')]), show: d => d.layout.band.on},
        ],
        links: [
            {k: 'link.shape', type: 'select', label: N('Forme'), opts: o2(['elbow', N('Coudés (équerre)')], ['straight', N('Droits')], ['curve', N('Courbes')], ['bracket', N('Accolade')], ['none', N('Aucun lien')])},
            {k: 'link.curve', type: 'range', label: N('Courbure'), min: 0, max: 100, step: 5, unit: '%', show: d => d.link.shape === 'curve' || d.link.shape === 'bracket'},
            {k: 'link.width', type: 'range', label: N('Épaisseur'), min: 0.5, max: 10, step: 0.5, unit: 'px', show: d => d.link.shape !== 'none'},
            {k: 'link.dash', type: 'select', label: N('Style'), opts: o2(['solid', N('Plein')], ['dashed', N('Tirets')], ['dotted', N('Pointillé')]), show: d => d.link.shape !== 'none'},
            {k: 'link.color', type: 'color', label: N('Couleur'), none: true, show: d => d.link.shape !== 'none' && !d.link.bySex},
            {k: 'link.bySex', type: 'toggle', label: N('Couleur du parent (homme / femme)'), show: d => d.link.shape !== 'none'},
        ],
        boxes: [
            {k: 'box.shape', type: 'select', label: N('Forme'), opts: o2(['rect', N('Rectangle')], ['round', N('Arrondi')], ['pill', N('Pilule')], ['cut', N('Coins coupés')], ['oval', N('Médaillon ovale')])},
            {k: 'box.radius', type: 'range', label: N('Arrondi'), min: 0, max: 40, step: 1, unit: 'px', show: d => d.box.shape === 'round' && !d.box.radiusExact},
            {k: 'box.radiusExact', type: 'toggle', label: N('Régler les coins en pixels')},
            {k: 'box.radiusAll', type: 'range', label: N('Arrondi des coins'), min: 0, max: 60, step: 1, unit: 'px', show: d => d.box.radiusExact && !d.box.radiusEach},
            {k: 'box.radiusEach', type: 'toggle', label: N('Coin par coin'), show: d => d.box.radiusExact},
            {k: 'box.rTL', type: 'range', label: N('Haut gauche'), min: 0, max: 60, step: 1, unit: 'px', show: d => d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rTR', type: 'range', label: N('Haut droit'), min: 0, max: 60, step: 1, unit: 'px', show: d => d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rBR', type: 'range', label: N('Bas droit'), min: 0, max: 60, step: 1, unit: 'px', show: d => d.box.radiusExact && d.box.radiusEach},
            {k: 'box.rBL', type: 'range', label: N('Bas gauche'), min: 0, max: 60, step: 1, unit: 'px', show: d => d.box.radiusExact && d.box.radiusEach},
            {k: 'box.width', type: 'range', label: N('Largeur'), min: 60, max: 320, step: 5, unit: 'px'},
            {k: 'box.pad', type: 'range', label: N('Marge intérieure'), min: 0, max: 30, step: 1, unit: 'px'},
            {k: 'box.fill', type: 'select', label: N('Fond'), opts: o2(['sex', N('Selon le sexe')], ['gen', N('Selon la génération')], ['branch', N('Selon la branche')], ['one', N('Une seule couleur')])},
            {k: 'box.male', type: 'color', label: d => (d.box.fill === 'one' ? N('Couleur du fond') : N('Homme')), show: d => d.box.fill === 'sex' || d.box.fill === 'one'},
            {k: 'box.female', type: 'color', label: N('Femme'), show: d => d.box.fill === 'sex'},
            {k: 'box.other', type: 'color', label: N('Sexe non renseigné'), show: d => d.box.fill === 'sex' || d.box.fill === 'branch'},
            {k: 'box.text', type: 'color', label: N('Texte'), none: true},
            {k: 'box.shadow', type: 'toggle', label: N('Ombre décalée bleue')},
            {type: 'head', label: N('Le trait autour d’une personne')},
            {k: 'border.width', type: 'range', label: N('Épaisseur'), min: 0, max: 10, step: 0.5, unit: 'px'},
            {k: 'border.style', type: 'select', label: N('Style'), opts: [...STYLE_OPTS, ['none', N('Aucun')]]},
            {k: 'border.color', type: 'color', label: N('Couleur'), none: true},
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
            {k: 'rules.deadStyle', type: 'select', label: N('Défunt'), opts: STYLE_OPTS, show: d => d.rules.status},
            {k: 'rules.deadColor', type: 'color', label: N('Couleur : défunt'), none: true, show: d => d.rules.status},
            {k: 'rules.checkStyle', type: 'select', label: N('« À vérifier »'), opts: STYLE_OPTS, show: d => d.rules.status},
            {k: 'rules.checkColor', type: 'color', label: N('Couleur : « à vérifier »'), none: true, show: d => d.rules.status},
            {k: 'rules.root', type: 'toggle', label: N('La personne de départ')},
            {k: 'rules.rootWidth', type: 'range', label: N('Son trait'), min: 0, max: 12, step: 0.5, unit: 'px', show: d => d.rules.root},
            {k: 'rules.rootColor', type: 'color', label: N('Couleur de son trait'), none: true, show: d => d.rules.root},
        ],
        ns: [ // montré ou non : 🧷 Repères (le même réglage, nsShow) ; le reste dit comment c'est dessiné
            {type: 'nsShow'},
            {type: 'nsStyles'},
            {k: 'ns.color', type: 'color', label: N('Couleur'), show: d => d.ns.style !== 'fade'},
            {k: 'ns.opacity', type: 'range', label: N('Opacité de la case'), min: 5, max: 100, step: 5, unit: '%', show: d => d.ns.style === 'fade'},
            {k: 'ns.text', type: 'text', label: N('Texte'), max: 40, show: d => d.ns.style === 'text'},
            {k: 'ns.width', type: 'range', label: N('Épaisseur'), min: 1, max: 10, step: 1, unit: 'px', show: d => d.ns.style === 'dashed' || d.ns.style === 'outline'},
            {type: 'head', label: N('Qu’est-ce qui compte comme « sourcé » ?')},
            {k: 'ns.crit.person', type: 'toggle', label: N('Une source sur la fiche')},
            {k: 'ns.crit.event', type: 'toggle', label: N('Une source sur un de ses événements')},
            {k: 'ns.crit.family', type: 'toggle', label: N('Une source sur son mariage (sa famille)')},
            {k: 'ns.crit.media', type: 'toggle', label: N('Un document (média) relié')},
            {k: 'ns.crit.census', type: 'toggle', label: N('Un recensement')},
            {k: 'ns.crit.need', type: 'select', label: N('Il faut'), opts: o2(['any', N('au moins une source, n’importe où')], ['birth', N('une source sur la naissance')], ['both', N('naissance ET décès sourcés')])},
            {k: 'ns.crit.livingSkip', type: 'toggle', label: N('Ne pas marquer les personnes vivantes')},
            {k: 'ns.legend', type: 'toggle', label: N('Dans la légende « ⚠ Sans source »')},
        ],
        bg: [
            {k: 'bg.kind', type: 'select', label: N('Fond'), opts: o2(['plain', N('Uni')], ['grad', N('Dégradé')], ['paper', N('Papier ancien')], ['grid', N('Quadrillage')])},
            {k: 'bg.c1', type: 'color', label: N('Couleur'), none: true},
            {k: 'bg.c2', type: 'color', label: N('Deuxième couleur'), show: d => d.bg.kind !== 'plain'},
            {k: 'title.on', type: 'toggle', label: N('Titre')},
            {k: 'title.text', type: 'text', label: N('Texte du titre'), max: 120, placeholder: N('Ascendance de {personne}'), show: d => d.title.on},
            {k: 'title.size', type: 'range', label: N('Taille'), min: 10, max: 48, step: 1, unit: 'px', show: d => d.title.on},
            {k: 'title.color', type: 'color', label: N('Couleur du titre'), none: true, show: d => d.title.on},
            {k: 'legend', type: 'toggle', label: N('Légende (couleurs, sans source)')},
            {k: 'title.legendColor', type: 'color', label: N('Couleur du texte de la légende'), none: true, show: d => d.legend || d.ns.legend},
        ],
        font: [
            {k: 'font', type: 'select', label: N('Police'), opts: Object.keys(FONTS).map(k => [k, FONT_LABEL[k]])},
            {k: 'fontSize', type: 'range', label: N('Taille du texte'), min: 8, max: 24, step: 1, unit: 'px'},
            {type: 'themes'},
        ],
    };
    const NS_STYLES = [['dashed', N('Contour pointillé')], ['outline', N('Contour plein')], ['hatch', N('Hachures')], ['dot', N('Pastille')], ['color', N('Couleur de la case')], ['fade', N('Case pâlie (opacité)')], ['text', N('Texte')]];
    const getP = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
    const setP = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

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
                    <div class="td-pv-head"><span class="section-label">${esc(t('Aperçu en direct'))}</span><span class="td-zoom" role="group" aria-label="${esc(t('Zoom de l’aperçu'))}"><button type="button" class="button small secondary" data-td-zoom="0.75">75 %</button><button type="button" class="button small secondary is-active" data-td-zoom="1">100 %</button></span></div>
                    <div class="td-preview" data-td-preview></div>
                    <div class="td-namebar"><label class="td-name">${esc(t('Nom du design'))}<input type="text" maxlength="60" data-td-name></label><span class="td-dirty" data-td-dirty aria-live="polite"></span></div>
                    <div class="td-actions">
                        <button type="button" class="button small" data-td-save>${esc(t('💾 Enregistrer'))}</button>
                        <button type="button" class="button small secondary" data-td-dup>${esc(t('⧉ Dupliquer'))}</button>
                        <button type="button" class="button small secondary" data-td-export>${esc(t('⤓ Envoyer en fichier'))}</button>
                        <button type="button" class="button small secondary" data-td-import>${esc(t('⤒ Ouvrir un fichier'))}</button>
                        <button type="button" class="button small secondary" data-td-reset>${esc(t('↺ Comme au départ'))}</button>
                    </div>
                    <div class="td-presets" data-td-presets></div>
                    <p class="muted td-help">${esc(t('Chaque réglage est gardé tout de suite dans la base (le design en cours). « 💾 Enregistrer » le garde aussi sous son nom, pour le retrouver plus tard.'))}</p>
                </div>
            </div>
            <div class="modal-actions"><button type="button" class="button secondary" data-td-undo disabled title="${esc(t('Revenir en arrière (Ctrl+Z)'))}">${esc(t('↶ Annuler'))}</button><span class="spacer"></span><button type="button" class="button" data-td-x>${esc(t('Fermer'))}</button></div>`;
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
        };
        const schedule = () => { cancelAnimationFrame(pvTimer); pvTimer = requestAnimationFrame(renderPreview); };
        const ro = W.ResizeObserver ? new ResizeObserver(schedule) : null; ro?.observe(q('[data-td-preview]'));

        /* état : enregistré ? annuler */
        const paintDirty = () => {
            const st = readList(), s = savedId && st[savedId];
            const same = s && JSON.stringify(clean(s.design)) === JSON.stringify(clean({...cfg, name: s.name}));
            q('[data-td-dirty]').textContent = same ? t('✓ enregistré sous ce nom') : t('● pas encore enregistré sous un nom');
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
                return `<button type="button" class="td-start${cfg.start === k ? ' is-active' : ''}" data-td-start="${k}" aria-pressed="${cfg.start === k}"><span class="td-sw" aria-hidden="true">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(t(s.label))}</b><small>${esc(t(s.sub))}</small></button>`; }).join('');
        };

        /* contrôles */
        const fieldHtml = (c, i) => {
            if (c.show && !c.show(cfg)) return '';
            const label = esc(t(typeof c.label === 'function' ? c.label(cfg) : c.label || ''));
            if (c.type === 'head') return `<h3 class="td-h">${label}</h3>`;
            if (c.type === 'nsShow') return `<div class="td-row td-row-wide td-ns-show"><label class="ui-toggle"><input type="checkbox" data-td-marks${marksShown() ? ' checked' : ''}><i></i><span>${esc(t('Montrer sur les arbres'))}</span></label><p class="muted td-help">${esc(t('C’est le même réglage que « 🧷 Repères : Sans source » dans la barre des Graphiques. Ici, tu choisis comment les fiches sans source sont dessinées.'))}</p></div>`;
            if (c.type === 'nsStyles') return `<div class="td-row td-row-wide"><span class="td-lab">${esc(t('Dessin'))}</span><div class="td-chips" role="group">${NS_STYLES.map(([k, l]) => `<button type="button" class="td-chip${cfg.ns.style === k ? ' is-active' : ''}" data-td-ns="${k}" aria-pressed="${cfg.ns.style === k}">${esc(t(l))}</button>`).join('')}</div></div>`;
            if (c.type === 'themes') return `<div class="td-row td-row-wide"><span class="td-lab">${esc(t('Thèmes en un clic'))}</span><div class="td-chips" role="group">${Object.entries(THEMES).map(([k, th]) => `<button type="button" class="td-chip${cfg.theme === k ? ' is-active' : ''}" data-td-theme="${k}"><i class="td-chip-sw" style="background:${th.box.male}"></i><i class="td-chip-sw" style="background:${th.border.color || '#080808'}"></i>${esc(t(th.label))}</button>`).join('')}</div></div>`;
            const v = getP(cfg, c.k);
            if (c.type === 'toggle') return `<div class="td-row"><label class="ui-toggle"><input type="checkbox" data-k="${c.k}"${v ? ' checked' : ''}><i></i><span>${label}</span></label></div>`;
            if (c.type === 'select') return `<div class="td-row"><label class="td-lab-col"><span class="td-lab">${label}</span><select data-k="${c.k}">${c.opts.map(([ov, ol]) => `<option value="${esc(ov)}"${ov === v ? ' selected' : ''}>${esc(t(ol))}</option>`).join('')}</select></label></div>`;
            if (c.type === 'text') return `<div class="td-row"><label class="td-lab-col"><span class="td-lab">${label}</span><input type="text" maxlength="${c.max || 60}" data-k="${c.k}" value="${esc(c.k === 'ns.text' ? nsText(cfg) : v)}"${c.placeholder ? ` placeholder="${esc(t(c.placeholder))}"` : ''}></label></div>`;
            return `<div class="td-row"><span class="td-lab">${label}</span><span class="td-mount" data-td-mount="${i}"></span></div>`;
        };
        const mountControls = (list, host) => {
            host.querySelectorAll('[data-td-mount]').forEach(m => {
                const c = list[Number(m.dataset.tdMount)], v = getP(cfg, c.k), U = UI();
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
        const paintPane = () => {
            const pane = q('[data-td-pane]');
            qa('[data-td-tab]').forEach(b => { const on = b.dataset.tdTab === tab; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            if (tab === 'content') { paintContent(pane); return; }
            const list = PANES[tab];
            pane.innerHTML = `<div class="td-grid">${list.map(fieldHtml).join('')}</div>${tab === 'ns' ? `<p class="muted td-help">${esc(t('Ce qui compte comme « sourcé » est vérifié par le serveur quand l’arbre est dessiné. Dans l’aperçu, Rose DURAND et Antoine LACOMBE n’ont pas de source.'))} ${esc(t('Dans l’aperçu, le dessin est montré dans cet onglet même quand les repères sont cachés.'))}</p>` : ''}${tab === 'bg' ? `<p class="muted td-help">${esc(t('Dans le titre, {personne} est remplacé par le nom de la personne de départ.'))}</p>` : ''}`;
            mountControls(list, pane);
        };
        /* Contenu : la liste des données, dans l'ordre */
        const openRows = new Set();
        const SIZE_OPTS = {abbr: o2(['sym', N('Symboles (° † ◆)')], ['word', N('En toutes lettres (Naissance : …)')], ['none', N('La valeur seule')]),
            date: o2(['asis', N('Comme saisie')], ['full', N('12 mars 1901')], ['num', N('12/03/1901')], ['my', N('mars 1901')], ['year', N('1901')]),
            cond: o2(['filled', N('si c’est rempli')], ['always', N('toujours (« — » si vide)')], ['gen2', N('seulement moi et mes parents')], ['root', N('seulement la personne de départ')])};
        const sel = (i, k, v) => `<select data-fi="${i}" data-fs="${k}">${SIZE_OPTS[k].map(([ov, ol]) => `<option value="${ov}"${ov === v ? ' selected' : ''}>${esc(t(ol))}</option>`).join('')}</select>`;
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
                        <label class="td-lab-col"><span class="td-lab">${esc(t('Écriture'))}</span>${sel(i, 'abbr', f.abbr)}</label>
                        ${DATE_KEYS.has(f.k) ? `<label class="td-lab-col"><span class="td-lab">${esc(t('Date'))}</span>${sel(i, 'date', f.date)}</label>` : ''}
                        <label class="td-lab-col"><span class="td-lab">${esc(t('Quand'))}</span>${sel(i, 'cond', f.cond)}</label>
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
            if ((el.dataset.k || el.dataset.fs) && pre) { if (el.dataset.k) setP(cfg, el.dataset.k, valueFrom(el)); commit(el.dataset.fs ? t('Mise en forme') : t('Réglage')); }
        });
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !dlg.contains(b)) return;
            if (b.matches('[data-td-x]')) { dlg.close(); return; }
            if (b.dataset.tdTab) { tab = b.dataset.tdTab; paintPane(); schedule(); return; }
            if (b.dataset.tdZoom) { zoomPick = Number(b.dataset.tdZoom); qa('[data-td-zoom]').forEach(x => x.classList.toggle('is-active', x === b)); schedule(); return; }
            if (b.dataset.tdStart) { const k = b.dataset.tdStart, n = fromStart(k); n.name = cfg.name; replaceCfg(n, t('Départ : {what}', {what: t(START_DEFS[k].label)}), {toastUndo: true}); return; }
            if (b.dataset.tdTheme) { const th = THEMES[b.dataset.tdTheme], n = clone(cfg); Object.assign(n.bg, th.bg); Object.assign(n.box, th.box); if (n.box.fill === 'one') n.box.fill = 'sex'; Object.assign(n.border, th.border); Object.assign(n.link, th.link); n.theme = b.dataset.tdTheme; replaceCfg(n, t('Thème : {what}', {what: t(th.label)}), {toastUndo: true}); return; }
            if (b.dataset.tdNs) { snapshot(); cfg.ns.style = b.dataset.tdNs; commit(t('Dessin « sans source »')); paintPane(); schedule(); return; }
            if (b.dataset.tdContent) { const n = clone(cfg); n.fields = withRest(CONTENT[b.dataset.tdContent]()); replaceCfg(n, t('Données : {what}', {what: t(CONTENT_LABEL[b.dataset.tdContent])}), {toastUndo: true}); return; }
            if (b.dataset.fmv) { const i = Number(b.dataset.i); moveField(i, i + Number(b.dataset.fmv)); return; }
            if (b.dataset.fopen) { const k = b.dataset.fopen; if (openRows.has(k)) openRows.delete(k); else openRows.add(k); paintPane(); return; }
            if (b.matches('[data-td-undo]')) { undo(); return; }
            if (b.matches('[data-td-reset]')) { const n = fromStart(cfg.start === 'custom' ? 'lcnda' : cfg.start); n.name = cfg.name; replaceCfg(n, t('↺ Remis comme au départ'), {toastUndo: true}); return; }
            if (b.matches('[data-td-save]')) { saveNamed(); return; }
            if (b.matches('[data-td-dup]')) { duplicateCurrent(); return; }
            if (b.matches('[data-td-export]')) { download(cfg); toast(t('⤓ Fichier prêt : « {f} »', {f: fileName(cfg.name)})); return; }
            if (b.matches('[data-td-import]')) { await importFile(); }
        });
        let dragI = null;
        dlg.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li) return; dragI = Number(li.dataset.i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', li.dataset.f); } catch (_) {} });
        dlg.addEventListener('dragover', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li || dragI === null) return; e.preventDefault(); qa('[data-td-fields] li').forEach(l => l.classList.toggle('is-over', l === li)); });
        dlg.addEventListener('drop', e => { const li = e.target.closest?.('[data-td-fields] li'); if (!li || dragI === null) return; e.preventDefault(); const from = dragI; dragI = null; moveField(from, Number(li.dataset.i)); });
        dlg.addEventListener('dragend', () => { dragI = null; qa('[data-td-fields] li').forEach(l => l.classList.remove('is-over')); });
        dlg.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=text], textarea')) { e.preventDefault(); undo(); }
        });

        /* designs gardés */
        const after = () => { if (frame?.isConnected) frame.refresh(); paintDirty(); };
        const undoKey = (msg, change) => (A().undoLocalChange ? A().undoLocalChange(msg, [KEY_LIST], change, after) : (change(), toast(msg)));
        function saveNamed() {
            const name = cleanText(q('[data-td-name]').value, 60) || t('Mon arbre de famille'); cfg.name = name;
            const st = readList(), same = savedId && st[savedId] ? savedId : Object.keys(st).find(k => st[k]?.name === name);
            undoKey(t('💾 Design « {nm} » enregistré', {nm: name}), () => { const s = readList(), id = same || freshId(s); s[id] = {name, date: new Date().toISOString().slice(0, 10), design: clean(cfg)}; writeList(s); savedId = id; });
            save();
        }
        function duplicateCurrent() {
            const names = rows().map(([, x]) => x.name), nm = UI().freeName ? UI().freeName(cfg.name || t('Mon design'), names) : `${cfg.name} (2)`;
            undoKey(t('⧉ Copie « {nm} » créée', {nm}), () => { const s = readList(), id = freshId(s); s[id] = {name: nm, date: new Date().toISOString().slice(0, 10), design: clean({...cfg, name: nm})}; writeList(s); savedId = id; });
            snapshot(); cfg.name = nm; commit(t('Dupliquer')); q('[data-td-name]').value = nm; paintDirty();
        }
        /** ⤒ un .lcnda-arbre.json : par la fenêtre d'import de l'app (K13 : déposer, « Voilà ce qui va entrer », importer), validé avant */
        const takeImported = d => {
            const names = rows().map(([, x]) => x.name), nm = names.includes(d.name) && UI().freeName ? UI().freeName(d.name, names) : d.name; d.name = nm;
            undoKey(t('⤒ Design « {nm} » ouvert et gardé', {nm}), () => { const s = readList(), id = freshId(s); s[id] = {name: nm, date: new Date().toISOString().slice(0, 10), design: d}; writeList(s); savedId = id; });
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
                apply: i => { const r = rows()[i]; if (!r) return false; const d = clean(r[1].design); d.name = r[1].name; savedId = r[0]; replaceCfg(d, t('Design « {nm} »', {nm: r[1].name})); },
                save: name => { const st = readList(), same = Object.keys(st).find(k => st[k]?.name === name) || freshId(st); cfg.name = name; st[same] = {name, date: new Date().toISOString().slice(0, 10), design: clean(cfg)}; writeList(st); savedId = same; save(); q('[data-td-name]').value = name; },
                replace: i => { const r = rows()[i]; if (!r) return false; const st = readList(); st[r[0]] = {...st[r[0]], date: new Date().toISOString().slice(0, 10), design: clean({...cfg, name: r[1].name})}; writeList(st); paintDirty(); },
                rename: (i, name) => { const r = rows()[i]; if (!r) return false; undoKey(t('✎ Renommé en « {nm} »', {nm: name}), () => { const st = readList(); if (st[r[0]]) { st[r[0]].name = name; st[r[0]].design = clean({...st[r[0]].design, name}); writeList(st); } }); if (r[0] === savedId) { cfg.name = name; q('[data-td-name]').value = name; save(); } },
                duplicate: i => { const r = rows()[i]; if (!r) return false; const nm = UI().freeName(r[1].name, rows().map(([, x]) => x.name)); undoKey(t('⧉ Copie « {nm} » créée', {nm}), () => { const st = readList(); st[freshId(st)] = {name: nm, date: new Date().toISOString().slice(0, 10), design: clean({...r[1].design, name: nm})}; writeList(st); }); },
                exportOne: i => { const r = rows()[i]; if (r) download({...clean(r[1].design), name: r[1].name}); return false; },
                remove: i => { const r = rows()[i]; if (!r) return false; undoKey(t('🗑 Design « {nm} » supprimé', {nm: r[1].name}), () => { const st = readList(); delete st[r[0]]; writeList(st); if (savedId === r[0]) savedId = ''; }); },
                importOne: () => importFile(),
            });
            q('[data-td-presets]').appendChild(frame);
        }

        const close = () => { if (dlg.open) dlg.close(); };
        dlg.addEventListener('close', () => { ro?.disconnect(); cancelAnimationFrame(pvTimer); dlg.remove(); if (openDlg === dlg) openDlg = null; try { opts.onClose?.(clone(cur())); } catch (err) { console.error(err); } });
        paintAll();
        dlg.showModal();
        schedule();
        return {dialog: dlg, close};
    }

    const api = {
        current: () => clone(cur()),
        cardHtml: (person, ctx) => cardHtmlD(cur(), person, ctx),
        cardClass: (person, ctx) => cardClassD(cur(), person, ctx),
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
