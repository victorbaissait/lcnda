/* LCNDA — 📊 Trois diagrammes de plus (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  🗺 dataplan    — Plan avec données (groupe Images) : un plan (cimetière, maison, ferme, église, cadastre) pris dans les médias,
 *                   ou un plan dessiné ; des repères posés d'un clic (glissés pour les déplacer), chacun lié s'il le faut à une
 *                   fiche, un lieu ou un média ; couleur selon la génération, le siècle du décès, le côté (père / mère) ou le
 *                   statut de recherche ; taille selon un chiffre ; légende et liste sous le plan (« 1 · Jean MAZAUD, 1802–1871 »).
 *                   Les places sont gardées en % de l'image (x depuis la gauche, y depuis le haut) : le dessin suit la taille.
 *  🎯 radialstack — Barres radiales superposées (groupe Chiffres) : un anneau par chiffre (ou par catégorie), sa longueur =
 *                   sa valeur / son propre maximum, ou un même maximum pour tous ; le nom au départ de chaque anneau ;
 *                   un dessin par groupe (côté père, côté mère…).
 *  🌞 sunhier     — Soleil hiérarchique (groupe Parts) : n'importe quelle hiérarchie de la base (lieux, métiers, sources,
 *                   patronymes) ; un clic sur une part zoome, le fil en haut remonte, chaque part dit son nombre.
 *                   (Le 🌞 « Soleil des lignées » de Généalogie dessine un tableau nom → parent, rempli par une descendance ;
 *                   celui-ci lit des niveaux en colonnes et sait zoomer.)
 * L'« Image annotée » (heritage-diagram-manquants.js) gagne au passage la pose au clic, le glisser et l'image dans l'export.
 * Les vivants et les fiches confidentielles ne sont jamais nommés : « Personne vivante », « Fiche confidentielle », sans dates
 * (api diagram_nouveaux3, lib/diagram_nouveaux3.php). Consultation : lecture seule. Essai : tests/test-diagramme-nouveaux3.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => { if (v === null || v === undefined || v === '') return NaN; const n = typeof v === 'number' ? v : Number(String(v).replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
    const n0 = v => (Number.isFinite(num(v)) ? num(v) : 0);
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1}), fmt = n => NF.format(Number(n) || 0);
    const TAU = Math.PI * 2;
    const BASE = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac'];
    const pal = spec => { const own = Array.isArray(spec.o?.colors) ? spec.o.colors.map(c => color(c, '')).filter(Boolean) : []; return own.length ? own : R.PALETTES?.[spec.o?.palette] || R.PALETTES?.vive || BASE; };
    const pick = (spec, i) => { const p = pal(spec); return p[((i % p.length) + p.length) % p.length]; };
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', op = 0, halo = '', extra = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${halo ? ` stroke="${esc(halo)}" stroke-width="${r2(size / 4)}" stroke-linejoin="round" paint-order="stroke"` : ''}${extra}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const contrast = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const mix = (c, d, t) => { const a = rgb(c), b = rgb(d); if (!a || !b) return c; return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const rowsOf = (spec, key = 'rows', max = 3000) => (Array.isArray(spec[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 120) => (v !== null && typeof v === 'object' ? '' : String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n));
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {anchor: 'middle', size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const H_OPT = C('height', 'Hauteur du dessin (0 = automatique)', 'range', {unit: 'px', min: 0, max: 1600, step: 10, def: 0});
    const PALETTE = C('palette', 'Couleurs', 'select', {choices: Object.keys(R.PALETTES || {vive: 1}).map(k => [k, k.charAt(0).toUpperCase() + k.slice(1)])});
    const isKiosk = () => typeof document !== 'undefined' && (document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const clone = o => JSON.parse(JSON.stringify(o ?? {}));
    const yearOf = v => { const m = String(v ?? '').match(/-?\d{3,4}/); const y = m ? Number(m[0]) : NaN; return Number.isFinite(y) && y > 0 && y < 3000 ? y : null; };
    const ROMAN = n => [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]].reduce((s, [r, v]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
    const centuryOf = y => (y ? Math.floor((y - 1) / 100) + 1 : null);

    /* ═════════ 🗺 Plan avec données ═════════ */
    /** une image déjà mise dans le dessin (data:) : seulement une image, rien qui sorte de l'attribut */
    const okData = v => (typeof v === 'string' && v.length < 16e6 && /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');
    const GEN_COLORS = ['#2e7d32', '#1f6fb2', '#e07b00', '#c62828', '#7b4fb0', '#00897b', '#b8860b', '#d81b60', '#5d6d7e', '#6d4c41', '#3949ab', '#7cb342'];
    const BRANCH = {pat: ['Côté père', '#4e79a7'], mat: ['Côté mère', '#e15759'], root: ['Personne de départ', '#59a14f']};
    const STATUS = {done: ['Bien renseignée', '#2e7d32'], half: ['À compléter', '#e08a00'], todo: ['Presque vide', '#c62828'], verify: ['À vérifier', '#7b61ff']};
    const OTHER = '#9aa0a6';
    const STATUS_WORDS = [[/^(done|bien|complet|fini|ok|✓)/i, 'done'], [/^(half|à compl|a compl|moiti|en cours)/i, 'half'], [/^(todo|presque|vide|à faire|a faire|rien)/i, 'todo'], [/^(verify|à vérif|a verif|vérif|verif)/i, 'verify']];
    const statusOf = v => { const t = str(v, 40); if (!t) return ''; const hit = STATUS_WORDS.find(([re]) => re.test(t)); return hit ? hit[1] : ''; };
    const branchOf = v => { const t = str(v, 30).toLowerCase(); return /^(pat|1)$/.test(t) || /p[eè]re|patern|father/.test(t) ? 'pat' : /^(mat|2)$/.test(t) || /m[eè]re|matern|mother/.test(t) ? 'mat' : /^(root|0)$/.test(t) || /d[ée]part|^moi/.test(t) ? 'root' : ''; };
    /** la valeur d'un champ pour un repère : celle de la fiche liée (relue dans la base, elle seule compte), sinon celle écrite dans le tableau */
    const fieldOf = (r, k) => {
        const db = r._name !== undefined && r._life !== undefined && '_gen' in r; // une fiche relue (pas un lieu, pas un média)
        if (k === 'gen') { const g = db ? r._gen : Math.round(num(r.gen)); return Number.isFinite(g) && g >= 1 && g < 60 ? g : null; }
        if (k === 'century') { const y = db ? r._dy : yearOf(r.death); return Number.isFinite(y) ? centuryOf(y) : null; }
        if (k === 'branch') return db ? (BRANCH[r._branch] ? r._branch : '') : branchOf(r.branch);
        if (k === 'status') return db ? (STATUS[r._status] ? r._status : '') : statusOf(r.status);
        if (k === 'group') return str(r.group, 60);
        return '';
    };
    /** la couleur et le nom de légende d'une valeur ; sans valeur : gris « Inconnu » */
    function colorKey(spec, k, v, groups) {
        const o = spec.o || {};
        if (k === 'one') return {key: '', label: '', color: color(o.markColor, '#e15759'), order: 0};
        if (v === null || v === '' || v === undefined) return {key: '?', label: k === 'gen' ? i18n('Hors ascendance ou inconnue') : i18n('Inconnu'), color: OTHER, order: 1e6};
        if (k === 'gen') return {key: 'g' + v, label: v === 1 ? i18n('Génération 1 (personne de départ)') : i18n('Génération {n}', {n: String(v)}), color: GEN_COLORS[(v - 1) % GEN_COLORS.length], order: v};
        if (k === 'century') { const list = [...groups].sort((a, b) => a - b); return {key: 'c' + v, label: i18n('{c}e siècle', {c: ROMAN(v)}), color: pick(spec, list.indexOf(v)), order: v}; }
        if (k === 'branch') { const b = BRANCH[v]; return b ? {key: v, label: i18n(b[0]), color: b[1], order: ['root', 'pat', 'mat'].indexOf(v)} : {key: '?', label: i18n('Inconnu'), color: OTHER, order: 1e6}; }
        if (k === 'status') { const s = STATUS[v]; return s ? {key: v, label: i18n(s[0]), color: s[1], order: ['done', 'half', 'todo', 'verify'].indexOf(v)} : {key: '?', label: i18n('Inconnu'), color: OTHER, order: 1e6}; }
        const list = [...groups]; return {key: 'x' + v, label: v, color: color(o['c_' + v], pick(spec, list.indexOf(v))), order: list.indexOf(v)};
    }
    const COLOR_FIELDS = ['gen', 'century', 'branch', 'status', 'group', 'one'];
    /** les repères prêts à dessiner (largeur de l'image iw, hauteur ih) : place en px, nom, années, couleur, taille ; la légende */
    function planModel(spec, iw, ih, fs = 12) {
        const o = spec.o || {}, k = COLOR_FIELDS.includes(o.colorBy) ? o.colorBy : 'gen';
        const all = (Array.isArray(spec.rows) ? spec.rows : []).map((r, i) => [r, i]).filter(([r]) => r && typeof r === 'object' && !Array.isArray(r)).slice(0, 400);
        const list = all.filter(([r]) => str(r.label) || Number(r.ref) > 0 || r._name);
        const groups = new Set(); list.forEach(([r]) => { const v = fieldOf(r, k); if (v !== null && v !== '') groups.add(v); });
        const base = clamp(n0(o.markSize) || fs * 1.05, 5, 40), sizeBy = o.sizeBy === 'value';
        const vmax = sizeBy ? Math.max(0, ...list.map(([r]) => n0(r.value))) : 0;
        const legend = new Map();
        const markers = list.map(([r, i], j) => {
            const x = clamp(Number.isFinite(num(r.x)) ? num(r.x) : 50, 0, 100), y = clamp(Number.isFinite(num(r.y)) ? num(r.y) : 50, 0, 100);
            const hidden = r._hidden === 'living' || r._hidden === 'private' ? r._hidden : '';
            const name = hidden ? i18n(hidden === 'private' ? 'Fiche confidentielle' : 'Personne vivante') : str(r._name, 120) || str(r.label, 120) || i18n('Repère {n}', {n: String(j + 1)});
            const life = hidden ? '' : r._name !== undefined && r._life !== undefined ? str(r._life, 40) : str(r.life, 40);
            const ck = colorKey(spec, k, fieldOf(r, k), groups);
            if (k !== 'one' && !legend.has(ck.key)) legend.set(ck.key, ck);
            const v = n0(r.value), rad = sizeBy && vmax > 0 ? clamp(base * (.55 + .95 * Math.sqrt(Math.max(0, v) / vmax)), base * .55, base * 1.5) : base;
            return {i, n: j + 1, x, y, px: iw * x / 100, py: ih * y / 100, r: rad, name, life, note: hidden ? '' : str(r.note, 200), color: ck.color, key: ck.key, legend: ck.label, hidden,
                pid: (!r.link || r.link === 'person') && Number(r.ref) > 0 ? Number(r.ref) : 0, link: ['person', 'place', 'media'].includes(r.link) ? r.link : Number(r.ref) > 0 ? 'person' : ''};
        });
        return {markers, legend: [...legend.values()].sort((a, b) => a.order - b.order).map(({label, color: c}) => ({label, color: c})), field: k};
    }
    /** les plans dessinés (inventés, sans nom de lieu réel) quand il n'y a pas d'image */
    const SK = {line: '#8a8170', fill: '#f4efe4', path: '#e6dccb', green: '#dfe9d3', water: '#cfe3f0', roof: '#d9c7b0'};
    function sketch(kind, w, h, fs) {
        const L = (x, y, s, o = {}) => T(x * w, y * h, i18n(s), {size: fs * .75, anchor: 'middle', fill: '#6b6253', ...o});
        const rect = (x, y, rw, rh, f = SK.fill, extra = '') => `<rect x="${r2(x * w)}" y="${r2(y * h)}" width="${r2(rw * w)}" height="${r2(rh * h)}" fill="${f}"${/\sstroke=/.test(extra) ? '' : ` stroke="${SK.line}" stroke-width="1"`}${extra}/>`; // un seul stroke (deux : SVG invalide, l'image ne se lit plus)
        let s = `<rect width="${r2(w)}" height="${r2(h)}" fill="#fbf8f1"/>`;
        if (kind === 'cemetery') {
            s += rect(.04, .06, .92, .88, SK.green) + rect(.46, .06, .08, .88, SK.path, ' stroke="none"') + rect(.04, .46, .92, .08, SK.path, ' stroke="none"') + rect(.42, .02, .16, .06, SK.roof) + L(.5, .97, 'Entrée');
            for (let q = 0; q < 4; q++) { const ox = q % 2 ? .57 : .07, oy = q < 2 ? .1 : .57; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) s += rect(ox + i * .09, oy + j * .085, .06, .055, '#ece6da'); }
            s += rect(.47, .3, .06, .1, SK.roof) + L(.5, .26, 'Chapelle') + L(.5, .5, 'Allée centrale');
        } else if (kind === 'farm') {
            s += rect(.04, .06, .92, .88, '#f2ead9') + rect(.08, .1, .38, .3, SK.roof) + L(.27, .25, 'Maison') + rect(.56, .1, .36, .36, SK.roof) + L(.74, .28, 'Grange') + rect(.08, .5, .3, .4, SK.green) + L(.23, .7, 'Jardin')
                + `<circle cx="${r2(.5 * w)}" cy="${r2(.62 * h)}" r="${r2(Math.min(w, h) * .03)}" fill="${SK.water}" stroke="${SK.line}"/>` + L(.5, .7, 'Puits') + rect(.6, .56, .32, .32, '#efe2c5') + L(.76, .72, 'Étable') + L(.5, .48, 'Cour');
        } else if (kind === 'church') {
            s += rect(.2, .2, .6, .62, SK.fill) + `<path d="M${r2(.2 * w)} ${r2(.2 * h)} Q${r2(.5 * w)} ${r2(.02 * h)} ${r2(.8 * w)} ${r2(.2 * h)}" fill="${SK.roof}" stroke="${SK.line}"/>` + L(.5, .14, 'Chœur') + rect(.05, .38, .15, .22, SK.roof) + L(.125, .49, 'Chapelle') + rect(.8, .38, .15, .22, SK.roof) + L(.875, .49, 'Chapelle')
                + rect(.42, .82, .16, .12, SK.roof) + L(.5, .88, 'Porche') + L(.5, .55, 'Nef');
            for (let j = 0; j < 4; j++) for (const x of [.33, .67]) s += `<circle cx="${r2(x * w)}" cy="${r2((.3 + j * .14) * h)}" r="${r2(Math.min(w, h) * .015)}" fill="${SK.line}"/>`;
        } else {
            s += `<path d="M0 ${r2(.78 * h)} C${r2(.3 * w)} ${r2(.7 * h)} ${r2(.6 * w)} ${r2(.92 * h)} ${r2(w)} ${r2(.82 * h)} L${r2(w)} ${r2(.9 * h)} C${r2(.6 * w)} ${r2(h)} ${r2(.3 * w)} ${r2(.8 * h)} 0 ${r2(.86 * h)}Z" fill="${SK.water}"/>` + L(.15, .87, 'Ruisseau', {fill: '#3c6e8f'})
                + rect(0, .42, 1, .05, SK.path, ' stroke="none"') + rect(.47, 0, .05, .8, SK.path, ' stroke="none"') + L(.25, .445, 'Chemin');
            const parcels = [[.03, .05, .2, .16], [.25, .05, .2, .34], [.03, .23, .2, .16], [.55, .05, .18, .16], [.75, .05, .22, .34], [.55, .23, .18, .16], [.03, .5, .28, .22], [.33, .5, .12, .22], [.55, .5, .2, .24], [.77, .5, .2, .24]];
            parcels.forEach(([x, y, pw, ph], i) => { s += rect(x, y, pw, ph, i % 3 ? SK.green : '#efe2c5') + T((x + pw / 2) * w, (y + ph / 2) * h, String(i + 101), {size: fs * .62, anchor: 'middle', fill: '#8a8170'}); });
            s += rect(.58, .27, .08, .1, SK.roof) + L(.62, .25, 'Église');
        }
        return s;
    }
    const PLAN_RATIO = {cemetery: .72, farm: .66, church: .8, village: .7};
    function dataplan(spec, W, fs) {
        const o = spec.o || {}, img = str(o.img, 300), drawn = PLAN_RATIO[o.plan] ? o.plan : '';
        if (!img && !drawn) return empty(W, fs, 'Choisis l’image du plan (Partir des données → « 🖼 Choisir l’image… ») ou un plan dessiné (Réglages → Fond).');
        const side = o.list === 'side' && W > 640, iw = side ? W * .62 : W, ratio = drawn && !img ? PLAN_RATIO[drawn] : clamp(n0(o.ratio) || .7, .2, 3), ih = iw * ratio;
        const M = planModel(spec, iw, ih, fs);
        let svg = drawn && !img ? sketch(drawn, iw, ih, fs) : `<image href="${esc(okData(spec.__img) || 'media/' + encodeURIComponent(img))}" x="0" y="0" width="${r2(iw)}" height="${r2(ih)}" preserveAspectRatio="xMidYMid ${o.fit === 'cover' ? 'slice' : 'meet'}"/>`;
        svg += `<rect data-dn3-plane="1" x="0" y="0" width="${r2(iw)}" height="${r2(ih)}" fill="none" stroke="#00000022" pointer-events="all"/>`;
        M.markers.forEach(m => {
            const fc = contrast(m.color), t = `${m.n} · ${m.name}${m.life ? ', ' + m.life : ''}${m.legend ? ` (${m.legend})` : ''}${m.note ? ' — ' + m.note : ''}`;
            svg += `<g class="dn3-mk" data-dn3-i="${m.i}"${m.pid ? ` data-pid="${m.pid}"` : ''}>${tip(t)}<circle cx="${r2(m.px)}" cy="${r2(m.py)}" r="${r2(m.r)}" fill="${esc(m.color)}" stroke="#ffffff" stroke-width="2"/>${T(m.px, m.py, String(m.n), {size: clamp(m.r * (m.n > 9 ? .85 : 1.05), 5, 40), anchor: 'middle', weight: 700, fill: fc})}</g>`;
        });
        let y = side ? fs : ih + fs * 1.4;
        if (o.list !== 'none' && M.markers.length) {
            const lx0 = side ? iw + fs : 4, lw = side ? W - iw - fs * 1.5 : W - 8, cols = side ? 1 : W >= 760 ? 2 : 1, cw = lw / cols, rowH = fs * 1.6, perCol = Math.ceil(M.markers.length / cols), dot = fs * .7;
            M.markers.forEach((m, j) => {
                const c = Math.floor(j / perCol), lx = lx0 + c * cw, ly = y + (j % perCol) * rowH, line = `${m.n} · ${m.name}${m.life && o.life !== false ? ', ' + m.life : ''}${m.note && o.notes !== false ? ' — ' + m.note : ''}`;
                svg += `<circle cx="${r2(lx + dot)}" cy="${r2(ly)}" r="${r2(dot)}" fill="${esc(m.color)}"/>` + T(lx + dot * 2.6, ly, cut(line, cw - dot * 3, fs * .85), {size: fs * .85});
            });
            y += perCol * rowH;
        }
        return {h: Math.max(n0(o.height), side ? Math.max(ih + 4, y) : y), svg, legend: M.legend, desc: i18n('Plan avec données : {n} repères.', {n: String(M.markers.length)})};
    }
    const samplePlan = () => ({o: {title: i18n('Le carré des MAZAUD au cimetière'), plan: 'cemetery', colorBy: 'gen'}, rows: [
        [18, 22, 'Jean MAZAUD', '1802–1871', 3, '1871', 'pat', 'done'], [27, 22, 'Marie LACOMBE', '1806–1880', 3, '1880', 'pat', 'half'], [18, 31, 'Pierre MAZAUD', '1830–1899', 2, '1899', 'pat', 'done'],
        [72, 64, 'Antoine DURAND', '1798–1860', 3, '1860', 'mat', 'todo'], [81, 64, 'Rose DURAND', '1801–1866', 3, '1866', 'mat', 'verify'], [72, 73, 'Louise DURAND', '1832–1910', 2, '1910', 'mat', 'half'], [36, 82, 'Paul MAZAUD', '1861–1931', 1, '1931', 'root', 'done']]
        .map(([x, y, label, life, gen, death, branch, status]) => ({x, y, label, life, gen, death, branch, status, link: '', ref: '', group: '', value: '', note: ''}))});

    /* l'image du plan dans le dessin (data:), pour que l'export (PNG, SVG, PDF) la garde : réduite à 1 800 px au plus */
    const IMG = new Map();
    function imgData(file) {
        if (!file || typeof fetch !== 'function' || typeof document === 'undefined') return Promise.resolve('');
        if (IMG.has(file)) return IMG.get(file);
        const p = new Promise(ok => {
            const im = new Image(); im.decoding = 'async';
            im.onload = () => { try { const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight, 1)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
                const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); ok(okData(c.toDataURL('image/jpeg', .88))); } catch (_) { ok(''); } };
            im.onerror = () => ok(''); im.src = 'media/' + encodeURIComponent(file);
        });
        IMG.set(file, p); if (IMG.size > 12) IMG.delete(IMG.keys().next().value);
        return p;
    }
    /* les fiches, lieux et médias liés : relus dans la base (nom masqué pour un vivant ou une fiche confidentielle) */
    const INFO = new Map();
    function infoOf(q) {
        const key = JSON.stringify(q), hit = INFO.get(key);
        if (hit && Date.now() - hit.t < 60000) return hit.p;
        const p = A().api('diagram_nouveaux3', {what: 'info', ...q}).catch(() => null);
        INFO.set(key, {t: Date.now(), p}); if (INFO.size > 30) INFO.delete(INFO.keys().next().value);
        return p;
    }
    async function planResolve(spec) {
        const s = clone(spec), o = s.o || {};
        if (str(o.img, 300) && !okData(s.__img)) s.__img = await imgData(str(o.img, 300));
        if (typeof A()?.api !== 'function') return s;
        const ids = {person: new Set(), place: new Set(), media: new Set()};
        rowsOf(s, 'rows', 400).forEach(r => { const id = Number(r.ref); if (id > 0 && id < 1e9) ids[['place', 'media'].includes(r.link) ? r.link : 'person'].add(Math.round(id)); });
        if (!ids.person.size && !ids.place.size && !ids.media.size) return s;
        const d = await infoOf({pids: [...ids.person].slice(0, 500).join(','), places: [...ids.place].slice(0, 200).join(','), media: [...ids.media].slice(0, 200).join(','), root: Number(o.root) > 0 ? Number(o.root) : ''});
        if (!d) return s;
        (s.rows || []).forEach(r => {
            if (!r || typeof r !== 'object') return; const id = String(Math.round(Number(r.ref)));
            if (!(Number(r.ref) > 0)) return;
            if (r.link === 'place') { if (d.places?.[id]) { r._name = str(d.places[id], 120); r._life = ''; } return; }
            if (r.link === 'media') { if (d.media?.[id]) { r._name = str(d.media[id], 120); r._life = ''; } return; }
            const p = d.people?.[id]; if (!p) return;
            r._name = str(p.name, 120); r._life = str(p.life, 40); r._hidden = p.hidden === 'living' || p.hidden === 'private' ? p.hidden : '';
            r._gen = p.gen !== null && Number.isFinite(Number(p.gen)) ? Number(p.gen) : null; r._branch = String(p.branch || ''); r._dy = Number(p.dy) > 0 ? Number(p.dy) : null; r._status = String(p.status || '');
            if (r._hidden) { r.note = ''; r.life = ''; r.death = ''; }
        });
        return s;
    }

    /* ─── la pose au clic et le glisser, dans l'aperçu (plan avec données et image annotée) ─── */
    let selected = {kind: '', i: -1};
    /* sur un téléphone, l'éditeur garde le panneau en haut (55 % de la hauteur) et un aperçu de quelques lignes qui défile à part :
       le plan n'y tenait pas en entier. Tant qu'un plan à repères est ouvert : l'éditeur défile d'un seul bloc (panneau plus court,
       puis le plan entier), et un repère se glisse au doigt sans faire défiler la page. */
    const placeCss = () => { if (typeof document === 'undefined' || document.getElementById('dn3-place-css')) return; const st = document.createElement('style'); st.id = 'dn3-place-css';
        st.textContent = '@media (max-width:820px){.h-dg-dlg:has([data-dn3-plane]) .h-dg-body{overflow-y:auto;overflow-x:hidden;grid-template-rows:auto auto;align-content:start}'
            + '.h-dg-dlg:has([data-dn3-plane]) .h-dg-side{max-height:45vh}.h-dg-dlg:has([data-dn3-plane]) .h-dg-preview{overflow:visible;min-height:0}}'
            + '.h-dg-preview .dn3-mk{touch-action:none}';
        document.head.appendChild(st); };
    function placer(prev, api) {
        placeCss();
        const sv = prev?.querySelector('svg'), plane = sv?.querySelector('[data-dn3-plane]'); if (!sv || !plane || isKiosk()) return;
        const kind = api.spec()?.kind || '', dlg = prev.closest('.h-dg-dlg');
        if (selected.kind !== kind) selected = {kind, i: -1};
        prev.querySelector('.dn3-hint')?.remove();
        prev.insertAdjacentHTML('afterbegin', `<p class="muted dn3-hint" style="margin:0 0 .3rem;font-size:.85em">${esc(i18n('Clique sur le plan pour poser un repère ; glisse un repère pour le déplacer (un clic le choisit, le clic suivant sur le plan le pose là).'))}</p>`);
        plane.style.cursor = 'crosshair';
        // la place se lit sur le plan tel qu'il est au moment du clic (l'aperçu a pu défiler ou être redessiné entre-temps)
        const pct = e => { const pl = prev.querySelector('[data-dn3-plane]') || plane, b = pl.getBoundingClientRect(); return [r1(clamp((e.clientX - b.left) / (b.width || 1) * 100, 0, 100)), r1(clamp((e.clientY - b.top) / (b.height || 1) * 100, 0, 100))]; };
        const sync = (i, r) => { ['x', 'y'].forEach(k => { const el = dlg?.querySelector(`[data-g="0"][data-r="${i}"][data-k="${k}"]`); if (el) el.value = r[k]; }); };
        const setRow = (i, [x, y]) => { const s = api.spec(), r = s?.rows?.[i]; if (!r || typeof r !== 'object') return; r.x = x; r.y = y; sync(i, r); api.changed(); };
        const vb = () => { const w = Number(sv.getAttribute('viewBox')?.split(/\s+/)[2]) || 1; return w / (sv.getBoundingClientRect().width || w); };
        let drag = null;
        const k0 = vb();
        sv.querySelectorAll('[data-dn3-i]').forEach(g => {
            g.style.cursor = 'grab';
            // au doigt : une prise d'au moins 22 px à l'écran, invisible (l'aperçu seulement, pas l'export)
            const c0 = g.querySelector('circle'); if (c0) { const r = Math.max(Number(c0.getAttribute('r')) || 0, 22 * k0); c0.insertAdjacentHTML('beforebegin', `<circle cx="${c0.getAttribute('cx')}" cy="${c0.getAttribute('cy')}" r="${r2(r)}" fill="#ffffff" fill-opacity="0" data-dn3-grip="1"/>`); }
            if (Number(g.dataset.dn3I) === selected.i) g.querySelector('circle:not([data-dn3-grip])')?.setAttribute('stroke', '#ffcc00');
            g.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = {g, i: Number(g.dataset.dn3I), x0: e.clientX, y0: e.clientY, moved: false}; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
            g.addEventListener('pointermove', e => { if (!drag || drag.g !== g) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; const k = vb(); g.setAttribute('transform', `translate(${r2(dx * k)} ${r2(dy * k)})`); });
            g.addEventListener('pointerup', e => { if (!drag || drag.g !== g) return; const d = drag; drag = null; e.stopPropagation();
                if (d.moved) { selected.i = -1; setRow(d.i, pct(e)); } else { selected.i = selected.i === d.i ? -1 : d.i; sv.querySelectorAll('[data-dn3-i] circle:not([data-dn3-grip])').forEach(c => c.setAttribute('stroke', '#ffffff')); if (selected.i >= 0) g.querySelector('circle:not([data-dn3-grip])')?.setAttribute('stroke', '#ffcc00'); } });
            g.addEventListener('click', e => e.stopPropagation());
        });
        plane.addEventListener('click', e => {
            const at = pct(e);
            if (selected.i >= 0) { const i = selected.i; selected.i = -1; setRow(i, at); return; }
            const s = api.spec(); if (!s) return; s.rows = Array.isArray(s.rows) ? s.rows : [];
            s.rows.push({x: at[0], y: at[1], label: i18n('Repère {n}', {n: String(s.rows.length + 1)})});
            api.changed();
            const tb = dlg?.querySelector('[data-dg-tab="data"].is-active'); if (tb) { const pane = dlg.querySelector('.h-dg-pane'), y = pane?.scrollTop || 0; tb.click(); if (pane) pane.scrollTop = y; }
        });
    }

    /* ─── « Partir des données » du plan : l'image, la personne de départ, une fiche ou un lieu à poser, les ancêtres ─── */
    const pickerHtml = (name, kind, value = null) => { const P = window.LCNDA_PICKER || A(); return P?.pickerField ? `<div class="dn3-pick" data-dn3-pk="${name}">${P.pickerField({name, hiddenName: false, kind, allowCreate: false, ...(value ? {value} : {})})}</div>` : ''; };
    const pickedId = (box, name) => { const el = box.querySelector(`[data-dn3-pk="${name}"] .pk`); let v = null; try { v = el ? (window.LCNDA_PICKER?.pickerValue || A()?.pickerValue)?.(el) : null; } catch (_) {} if (v && typeof v === 'object') v = v.id; return Number(v) > 0 ? Number(v) : 0; };
    const startId = () => Number(A()?.state?.currentPersonId) || Number(A()?.state?.bootstrap?.startPersonId) || 0;
    const planApp = {
        html: spec => isKiosk() ? `<div class="h-dg-app"><p class="muted">${esc(i18n('Consultation : lecture seule.'))}</p></div>` : `<div class="h-dg-app dn3-app"><h4>🗺 ${esc(i18n('Le plan'))}</h4>
            <p class="muted">${esc(spec.o?.img ? i18n('Image : {f}', {f: spec.o.img}) : spec.o?.plan ? i18n('Plan dessiné (Réglages → Fond).') : i18n('Aucune image pour l’instant.'))}</p>
            <button type="button" class="button small" data-dn3-img>🖼 ${esc(i18n('Choisir l’image…'))}</button> <small class="muted">${esc(i18n('Un plan de cimetière, de maison, de ferme, d’église, un cadastre…'))}</small>
            <h4>📍 ${esc(i18n('Les repères'))}</h4><p class="muted">${esc(i18n('Clique sur le plan (dans l’aperçu) pour poser un repère, glisse-le pour le déplacer. Un repère lié à une fiche prend son nom, ses années, sa génération et son côté.'))}</p>
            <span class="pk-lab">${esc(i18n('Personne de départ (génération, côté père ou mère)'))}</span>${pickerHtml('dn3_root', 'person', Number(spec.o?.root) > 0 ? {id: Number(spec.o.root), title: '', kind: 'person'} : null)}
            <span class="pk-lab">${esc(i18n('Une fiche à poser'))}</span>${pickerHtml('dn3_person', 'person')}<button type="button" class="button small secondary" data-dn3-add="person">＋ ${esc(i18n('Poser cette fiche'))}</button>
            <span class="pk-lab">${esc(i18n('Un lieu à poser'))}</span>${pickerHtml('dn3_place', 'place')}<button type="button" class="button small secondary" data-dn3-add="place">＋ ${esc(i18n('Poser ce lieu'))}</button>
            <label>${esc(i18n('Les ancêtres de la personne de départ, sur'))}<select data-dn3="gens">${[2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === 3 ? ' selected' : ''}>${esc(i18n('{n} générations', {n: String(n)}))}</option>`).join('')}</select></label>
            <button type="button" class="button small secondary" data-dn3-anc>＋ ${esc(i18n('Poser les ancêtres (rangés à gauche, à placer)'))}</button>
            <p class="muted" data-dn3-msg aria-live="polite"></p></div>`,
        bind: (pane, io) => {
            const msg = pane.querySelector('[data-dn3-msg]'), say = t => { if (msg) msg.textContent = t; };
            const withRoot = s => { const r = pickedId(pane, 'dn3_root'); s.o = {...(s.o || {}), root: r || s.o?.root || ''}; return s; };
            pane.querySelector('[data-dn3-pk="dn3_root"]')?.addEventListener('picker-change', () => { const s = withRoot(io.spec()); io.set(s); });
            pane.querySelector('[data-dn3-img]')?.addEventListener('click', async () => {
                const P = window.LCNDA_MEDIA_PICKER || window.LCNDA_PICKER; const it = await P?.openMediaPicker?.({types: ['image']}); if (!it?.filename) return;
                const s = withRoot(io.spec()); s.o = {...(s.o || {}), img: it.filename, plan: ''};
                const im = new Image(); im.onload = () => { s.o.ratio = Math.round(im.naturalHeight / Math.max(1, im.naturalWidth) * 1000) / 1000; io.set(s); say('✓ ' + i18n('Image choisie : clique dessus dans l’aperçu pour poser les repères.')); }; im.onerror = () => io.set(s); im.src = `media/${encodeURIComponent(it.filename)}`;
            });
            pane.querySelectorAll('[data-dn3-add]').forEach(b => b.addEventListener('click', () => {
                const link = b.dataset.dn3Add, id = pickedId(pane, link === 'place' ? 'dn3_place' : 'dn3_person');
                if (!id) { say('⚠️ ' + i18n('Choisis d’abord dans la liste.')); return; }
                const s = withRoot(io.spec()); s.rows = Array.isArray(s.rows) ? s.rows : []; s.rows.push({x: 50, y: 50, label: '', link, ref: id});
                if (!str(s.o?.img) && !s.o?.plan) s.o = {...s.o, plan: 'cemetery'};
                io.set(s); say('✓ ' + i18n('Repère posé au milieu du plan : glisse-le à sa place.'));
            }));
            pane.querySelector('[data-dn3-anc]')?.addEventListener('click', async e => {
                const btn = e.currentTarget; btn.disabled = true; say(i18n('Lecture de ta généalogie…'));
                try { const s = withRoot(io.spec()), d = await A().api('diagram_nouveaux3', {what: 'ancestors', root: Number(s.o.root) || startId() || '', gens: pane.querySelector('[data-dn3="gens"]')?.value || 3});
                    const ids = (d?.ids || []).map(Number).filter(x => x > 0).slice(0, 60); if (!ids.length) throw new Error(i18n('Aucun ancêtre trouvé pour cette personne.'));
                    s.rows = Array.isArray(s.rows) ? s.rows : []; const have = new Set(s.rows.filter(r => r && (!r.link || r.link === 'person')).map(r => Number(r.ref)));
                    const add = ids.filter(id => !have.has(id)); add.forEach((id, j) => s.rows.push({x: 3 + Math.floor(j / 16) * 5, y: r1(5 + (j % 16) * 5.8), label: '', link: 'person', ref: id}));
                    if (!s.o.root && d.root) s.o.root = d.root; if (!str(s.o?.img) && !s.o?.plan) s.o.plan = 'cemetery';
                    io.apply(s); A().toast?.(i18n('{n} repère(s) posés à gauche : glisse-les à leur place.', {n: String(add.length)}));
                } catch (err) { say('⚠️ ' + (err.message || err)); } finally { btn.disabled = false; }
            });
        },
    };

    /* ═════════ 🎯 Barres radiales superposées ═════════ */
    /** les anneaux de chaque groupe : longueur = valeur / son maximum (le sien, 100, ou un même maximum pour tous) */
    function ringModel(spec) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 400).map((r, i) => ({group: str(r.group, 60), label: str(r.label, 80), v: Math.max(0, n0(r.value)), max: n0(r.max), color: color(r.color, ''), i})).filter(r => r.label);
        if (!list.length) return [];
        const common = o.scale === 'common', allMax = Math.max(...list.map(r => r.v)), cm = n0(o.commonMax) > 0 ? n0(o.commonMax) : allMax || 1;
        const groups = new Map(); list.forEach(r => { if (!groups.has(r.group)) groups.set(r.group, []); groups.get(r.group).push(r); });
        const labels = [...new Set(list.map(r => r.label))];
        return [...groups.entries()].slice(0, 24).map(([name, rows]) => ({name, rings: rows.slice(0, 20).map(r => {
            const den = common ? cm : r.max > 0 ? r.max : r.v <= 100 && allMax <= 100 ? 100 : allMax || 1;
            return {label: r.label, value: r.v, max: den, ratio: clamp(den > 0 ? r.v / den : 0, 0, 1), color: o.colorBy === 'one' ? color(o.color, '#4e79a7') : r.color || pick(spec, labels.indexOf(r.label))};
        })}));
    }
    const arcPath = (cx, cy, r, a0, a1) => { const p = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)]; if (a1 - a0 >= TAU - 1e-6) { const m = a0 + Math.PI; return arcPath(cx, cy, r, a0, m) + ' ' + arcPath(cx, cy, r, m, a0 + TAU - 1e-4).replace(/^M[^A]+/, ''); }
        const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${r2(x0)} ${r2(y0)}A${r2(r)} ${r2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}`; };
    function radialstack(spec, W, fs) {
        const o = spec.o || {}, G = ringModel(spec);
        if (!G.length) return empty(W, fs, 'Une ligne par anneau : son nom, sa valeur et son maximum (vide = 100). Un groupe (facultatif) fait un dessin par groupe.');
        const n = G.length, cols = clamp(Math.round(n0(o.cols)) || (W >= 760 ? Math.min(3, n) : W >= 520 ? Math.min(2, n) : 1), 1, 6), cw = W / cols;
        const sweep = clamp(n0(o.sweep) || 270, 60, 360) / 360 * TAU, a0 = -Math.PI / 2, holeP = clamp(Number.isFinite(num(o.hole)) ? num(o.hole) : 28, 5, 80) / 100, gapP = clamp(Number.isFinite(num(o.gap)) ? num(o.gap) : 25, 0, 80) / 100;
        const titleH = G.some(g => g.name) ? fs * 1.8 : 0, Hmax = n0(o.height) > 80 ? n0(o.height) : 0;
        let Rm = Math.max(30, cw / 2 - 6); if (Hmax) Rm = Math.min(Rm, (Hmax / Math.ceil(n / cols) - titleH) / 2 - 4); Rm = Math.max(30, Rm);
        const cellH = titleH + Rm * 2 + fs;
        let svg = '';
        G.forEach((g, gi) => {
            const cx = (gi % cols) * cw + cw / 2, top = Math.floor(gi / cols) * cellH, cy = top + titleH + Rm + 2, k = g.rings.length;
            if (g.name) svg += T(cx, top + fs * .8, cut(g.name, cw - 8, fs * 1.05), {size: fs * 1.05, anchor: 'middle', weight: 700});
            const inner = Rm * holeP, band = (Rm - inner) / k, th = Math.max(2, band * (1 - gapP));
            g.rings.forEach((r, j) => {
                const rr = Rm - band * j - band / 2, a1 = a0 + sweep * r.ratio, pctTxt = `${fmt(r.ratio * 100)} %`;
                if (o.track !== false) svg += `<path d="${arcPath(cx, cy, rr, a0, a0 + sweep)}" fill="none" stroke="${esc(r.color)}" stroke-opacity=".16" stroke-width="${r2(th)}"/>`;
                if (r.ratio > 0) svg += `<path class="dn3-ring" data-ratio="${r2(r.ratio)}" d="${arcPath(cx, cy, rr, a0, Math.max(a1, a0 + .004))}" fill="none" stroke="${esc(r.color)}" stroke-width="${r2(th)}" stroke-linecap="${o.round === false ? 'butt' : 'round'}">${tip(`${g.name ? g.name + ' · ' : ''}${r.label} : ${fmt(r.value)} / ${fmt(r.max)} (${pctTxt})`)}</path>`;
                if (o.labels !== false) {
                    const v = o.values === 'none' ? '' : o.values === 'value' ? fmt(r.value) : o.values === 'both' ? `${fmt(r.value)} · ${pctTxt}` : pctTxt;
                    const room = sweep <= TAU * .75 + 1e-6 ? cw / 2 - 2 : Math.sqrt(Math.max(0, (Rm + 2) ** 2 - rr ** 2)), size = clamp(Math.min(th * .8, fs * .85), 6, fs);
                    svg += T(cx - (o.round === false ? 4 : th / 2 + 4), cy - rr, cut(`${r.label}${v ? ' · ' + v : ''}`, Math.max(20, room - 8), size), {size, anchor: 'end', weight: 600, halo: '#ffffff'});
                }
            });
            if (str(o.center)) svg += T(cx, cy, cut(str(o.center, 40), inner * 1.8, fs), {size: Math.min(fs, inner / 2.4), anchor: 'middle', weight: 700});
        });
        const all = G.flatMap(g => g.rings);
        return {h: Math.max(n0(o.height), Math.ceil(n / cols) * cellH), svg, legend: [], desc: i18n('Barres radiales superposées : {n} anneaux, de {a} à {b} %.', {n: String(all.length), a: fmt(Math.min(...all.map(r => r.ratio)) * 100), b: fmt(Math.max(...all.map(r => r.ratio)) * 100)})};
    }
    const sampleRadial = () => ({o: {title: i18n('Où en est ma recherche, branche par branche')}, rows: [
        ['Côté père', 'Ancêtres trouvés', 41, 62], ['Côté père', 'Avec une source', 30, 41], ['Côté père', 'Avec une photo', 6, 41], ['Côté mère', 'Ancêtres trouvés', 27, 62], ['Côté mère', 'Avec une source', 22, 27], ['Côté mère', 'Avec une photo', 9, 27]]
        .map(([group, label, value, max]) => ({group: i18n(group), label: i18n(label), value, max, color: ''}))});
    const radialApp = {
        html: () => isKiosk() ? `<div class="h-dg-app"><p class="muted">${esc(i18n('Consultation : lecture seule.'))}</p></div>` : `<div class="h-dg-app dn3-app"><h4>🎯 ${esc(i18n('Ma recherche, côté père et côté mère'))}</h4><p class="muted">${esc(i18n('Pour chaque côté : la part des ancêtres trouvés, puis, parmi eux, ceux qui ont une source, une photo, une naissance datée.'))}</p>
            <span class="pk-lab">${esc(i18n('Personne de départ'))}</span>${pickerHtml('dn3_root', 'person')}
            <label>${esc(i18n('Générations'))}<select data-dn3="gens">${[3, 4, 5, 6, 7, 8, 10].map(n => `<option value="${n}"${n === 6 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
            <button type="button" class="button small" data-dn3-go>${esc(i18n('Prendre dans ma base'))}</button><p class="muted" data-dn3-msg aria-live="polite"></p></div>`,
        bind: (pane, io) => { const b = pane.querySelector('[data-dn3-go]'), msg = pane.querySelector('[data-dn3-msg]'); b?.addEventListener('click', async () => {
            b.disabled = true; if (msg) msg.textContent = i18n('Lecture de ta généalogie…');
            try { const d = await A().api('diagram_nouveaux3', {what: 'branches', root: pickedId(pane, 'dn3_root') || startId() || '', gens: pane.querySelector('[data-dn3="gens"]')?.value || 6});
                if (!d?.rows?.length) throw new Error(i18n('Aucun ancêtre trouvé pour cette personne.'));
                const s = io.spec(); s.rows = d.rows.map(r => ({group: i18n(r.group), label: i18n(r.label), value: r.value, max: r.max, color: ''})); s.o = {...(s.o || {}), scale: '', title: s.o?.title || i18n('Où en est ma recherche, branche par branche')};
                io.apply(s); A().toast?.(i18n('Chiffres pris dans ta base ({n} générations).', {n: String(d.gens)})); if (msg?.isConnected) msg.textContent = '';
            } catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { b.disabled = false; } });
            // 🧮 le bloc commun « Ce qu'on compte » : un dessin par valeur regroupée, un anneau par série (ou un anneau par valeur, sans série)
            if (b) ext.diagramAppOpts?.countBlock?.(pane, 'radialstack', io, res => { const O = ext.diagramAppOpts, {names, rows} = O.countSeries(res), multi = names.length > 1;
                if (!multi) { const max = Math.max(1, ...rows.map(r => r.values[0] || 0)); return rows.map(r => ({group: '', label: r.label, value: r.values[0] || 0, max, color: ''})); }
                return rows.flatMap(r => { const tot = r.values.reduce((t, v) => t + Math.max(0, v || 0), 0) || 1; return names.map((n, i) => ({group: r.label, label: n, value: r.values[i] || 0, max: tot, color: ''})); }); }); },
    };

    /* ═════════ 🌞 Soleil hiérarchique ═════════ */
    const SEP = ' › ', LV = ['l1', 'l2', 'l3', 'l4', 'l5'];
    /** les lignes « niveau 1 … niveau 5, combien » → un arbre ; taille d'une part = son nombre + ceux de ses parts */
    function sunTree(spec) {
        const root = {name: '', key: '', own: 0, size: 0, kids: new Map(), depth: 0, parent: null};
        rowsOf(spec, 'rows', 6000).forEach(r => {
            const path = []; for (const k of LV) { const v = str(r[k], 80); if (!v) break; path.push(v); }
            if (!path.length) return;
            const v = Number.isFinite(num(r.value)) ? Math.max(0, num(r.value)) : 1;
            let n = root; path.forEach((p, d) => { if (!n.kids.has(p)) n.kids.set(p, {name: p, key: n.key ? n.key + SEP + p : p, own: 0, size: 0, kids: new Map(), depth: d + 1, parent: n}); n = n.kids.get(p); });
            n.own += v;
        });
        const sizeOf = n => { let s = n.own; n.kids.forEach(k => { s += sizeOf(k); }); n.size = s; return s; };
        sizeOf(root);
        return root;
    }
    const findNode = (root, key) => { if (!key) return root; let n = root; for (const p of String(key).split(SEP)) { n = n.kids.get(p.trim()); if (!n) return root; } return n; };
    /** les parts à dessiner depuis la partie montrée (o.zoom) : angles en degrés (0 = en haut), profondeur 1…depth */
    function sunLayout(spec) {
        const o = spec.o || {}, root = sunTree(spec), focus = findNode(root, str(o.zoom, 400)), depth = clamp(Math.round(n0(o.depth)) || 4, 1, 5), arcs = [];
        const sorted = n => { const k = [...n.kids.values()].filter(x => x.size > 0); return o.sort === 'none' ? k : k.sort((a, b) => b.size - a.size); };
        const walk = (n, d, a0, a1, top) => {
            if (d > depth || arcs.length > 4000) return;
            const tot = n.size || 1; let a = a0;
            sorted(n).forEach((k, i) => { const w = (a1 - a0) * k.size / tot; const t = d === 1 ? i : top; arcs.push({node: k, key: k.key, name: k.name, size: k.size, d, a0: a, a1: a + w, top: t}); if (w > .05) walk(k, d + 1, a, a + w, t); a += w; });
        };
        if (focus.size > 0) walk(focus, 1, 0, 360, 0);
        const crumbs = []; for (let n = focus; n; n = n.parent) crumbs.unshift(n);
        return {root, focus, arcs, depth: Math.max(1, ...arcs.map(a => a.d)), crumbs, total: focus.size};
    }
    const wedge = (cx, cy, ri, ro, a0, a1) => { // degrés, 0 = en haut, sens des aiguilles
        const rad = a => (a - 90) * Math.PI / 180, P = (r, a) => `${r2(cx + r * Math.cos(rad(a)))} ${r2(cy + r * Math.sin(rad(a)))}`;
        if (a1 - a0 >= 359.99) return `M${P(ro, 0)}A${r2(ro)} ${r2(ro)} 0 1 1 ${P(ro, 180)}A${r2(ro)} ${r2(ro)} 0 1 1 ${P(ro, 0)}Z` + (ri > 0 ? `M${P(ri, 0)}A${r2(ri)} ${r2(ri)} 0 1 0 ${P(ri, 180)}A${r2(ri)} ${r2(ri)} 0 1 0 ${P(ri, 0)}Z` : '');
        const big = a1 - a0 > 180 ? 1 : 0;
        return `M${P(ro, a0)}A${r2(ro)} ${r2(ro)} 0 ${big} 1 ${P(ro, a1)}L${P(ri, a1)}` + (ri > 0 ? `A${r2(ri)} ${r2(ri)} 0 ${big} 0 ${P(ri, a0)}` : `L${r2(cx)} ${r2(cy)}`) + 'Z';
    };
    function sunhier(spec, W, fs) {
        const o = spec.o || {}, L = sunLayout(spec);
        if (!L.arcs.length) return empty(W, fs, 'Une ligne par part : ses niveaux (pays, région, département, commune…) puis combien (vide = 1).');
        const crumbH = fs * 2, hMax = n0(o.height) > 120 ? n0(o.height) - crumbH : Math.max(720, fs * 50), Rm = Math.max(50, Math.min(W / 2 - 4, hMax / 2 - 2)), cx = W / 2, cy = crumbH + Rm + 2;
        const hole = Rm * clamp(Number.isFinite(num(o.hole)) ? num(o.hole) : 22, 8, 60) / 100, ring = (Rm - hole) / L.depth, tot = L.total || 1;
        // le fil : « Tout › France › Corrèze » ; chaque morceau remonte à ce niveau
        let svg = '', x = 2; const cfs = fs * .9;
        L.crumbs.forEach((n, i) => { const last = i === L.crumbs.length - 1, label = i ? n.name : i18n('Tout'), w = textW(label, cfs) + 4;
            if (x + w > W - 4) return; svg += `<text x="${r2(x)}" y="${r2(fs * .8)}" font-size="${r2(cfs)}" dominant-baseline="middle" font-weight="${last ? 700 : 400}" fill="${last ? 'currentColor' : '#2f6fb3'}"${last ? '' : ` data-dn3-zoom="${esc(n.key)}" role="button" tabindex="0" style="cursor:pointer" text-decoration="underline"`}>${esc(label)}</text>`; x += w;
            if (!last) { svg += T(x, fs * .8, '›', {size: cfs, op: .55}); x += textW('›', cfs) + 6; } });
        // une seule grande part au premier anneau (tout en France) : les couleurs se prennent au deuxième anneau
        const legend = [], seen = new Set(), lv = L.arcs.filter(a => a.d === 1).length < 3 && L.arcs.some(a => a.d === 2) && o.colorBy !== 'depth' ? 2 : 1, idx = new Map();
        L.arcs.forEach(a => { if (a.d === lv) idx.set(a.key, idx.size); });
        const baseOf = a => { let k = a.key; if (a.d > lv) k = a.key.split(SEP).slice(0, lv).join(SEP); return idx.has(k) ? color(o['c_' + k.split(SEP).pop()], pick(spec, idx.get(k))) : '#7d8692'; };
        L.arcs.forEach(a => {
            const base = baseOf(a), fill = o.colorBy === 'depth' ? pick(spec, a.d - 1) : a.d <= lv ? base : mix(base, '#ffffff', Math.min(.62, (a.d - lv) * .17));
            if (a.d === lv && o.colorBy !== 'depth' && !seen.has(a.name) && legend.length < 14) { seen.add(a.name); legend.push({label: a.name, color: base}); }
            const ri = hole + (a.d - 1) * ring, ro = ri + ring, zoomable = a.node.kids.size > 0;
            svg += `<path class="dn3-sec" d="${wedge(cx, cy, ri, ro, a.a0, a.a1)}" fill="${esc(fill)}" stroke="${o.border === false ? 'none' : '#ffffff'}" stroke-width="${a.d > 3 ? .6 : 1}" fill-rule="evenodd" data-a0="${r2(a.a0)}" data-a1="${r2(a.a1)}"${zoomable ? ` data-dn3-zoom="${esc(a.key)}" style="cursor:zoom-in"` : ''}>${tip(`${a.key.split(SEP).join(' › ')} : ${fmt(a.size)} (${fmt(100 * a.size / tot)} %)`)}</path>`;
            if (o.labels === 'none') return;
            const mid = (a.a0 + a.a1) / 2, rm = (ri + ro) / 2, arcLen = (a.a1 - a.a0) * Math.PI / 180 * rm, size = clamp(Math.min(fs * .82, ring * .42), 6, fs);
            // écrit le long de l'anneau (retourné en bas pour rester à l'endroit) ; une part pleine (360°) : à plat
            const full = a.a1 - a.a0 > 359, lab = o.labels === 'name' ? a.name : `${a.name} (${fmt(a.size)})`, room = full ? rm * 1.4 : arcLen * .9;
            if (ring < size * 1.3 || room < size * 2.2) return;
            const rad = (mid - 90) * Math.PI / 180, ty0 = full ? cy - rm : cy + rm * Math.sin(rad), tx = full ? cx : cx + rm * Math.cos(rad), ty = ty0, t = cut(lab, room, size), rot = full ? 0 : mid > 90 && mid < 270 ? mid - 180 : mid;
            if (t) svg += T(tx, ty, t, {size, anchor: 'middle', fill: contrast(fill), weight: a.d === lv ? 600 : 400, extra: ` pointer-events="none"${rot ? ` transform="rotate(${r2(rot)} ${r2(tx)} ${r2(ty)})"` : ''}`});
        });
        const up = L.crumbs.length > 1 ? L.crumbs[L.crumbs.length - 2].key : null, cname = L.crumbs.length > 1 ? L.focus.name : str(o.centerText, 40) || i18n('Tout');
        svg += `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(hole - 1)}" fill="#8881"${up !== null ? ` data-dn3-zoom="${esc(up)}" role="button" tabindex="0" style="cursor:zoom-out"` : ''}>${up !== null ? tip(i18n('Remonter d’un niveau')) : ''}</circle>`;
        const cf = clamp(Math.min(fs * 1.05, hole / 3), 6, fs * 1.4);
        svg += T(cx, cy - cf * .6, cut(cname, hole * 1.8, cf), {size: cf, anchor: 'middle', weight: 700, extra: ' pointer-events="none"'}) + T(cx, cy + cf * .7, fmt(L.total), {size: cf * .9, anchor: 'middle', op: .75, extra: ' pointer-events="none"'});
        return {h: Math.max(n0(o.height), cy + Rm + 4), svg, legend, desc: i18n('Soleil hiérarchique : {n} parts, {t} en tout.', {n: String(L.arcs.length), t: fmt(L.total)})};
    }
    const sampleSun = () => ({o: {title: i18n('Où vivaient mes ancêtres'), levels: 'Pays › Région › Département › Commune'}, rows: [
        ['France', 'Nouvelle-Aquitaine', 'Corrèze', 'Naves', 14], ['France', 'Nouvelle-Aquitaine', 'Corrèze', 'Tulle', 9], ['France', 'Nouvelle-Aquitaine', 'Corrèze', 'Seilhac', 5], ['France', 'Nouvelle-Aquitaine', 'Dordogne', 'Sarlat', 6],
        ['France', 'Auvergne-Rhône-Alpes', 'Cantal', 'Aurillac', 11], ['France', 'Auvergne-Rhône-Alpes', 'Cantal', 'Mauriac', 4], ['France', 'Occitanie', 'Lot', 'Figeac', 5], ['France', 'Île-de-France', 'Paris', 'Paris', 7], ['Argentine', 'Buenos Aires', '', '', 3]]
        .map(([l1, l2, l3, l4, value]) => ({l1, l2, l3, l4, l5: '', value}))});
    function sunAfter(prev, api) {
        const sv = prev?.querySelector('svg'); if (!sv) return;
        const go = el => { const k = el.getAttribute('data-dn3-zoom'); if (k !== null) api.set({zoom: k}); };
        sv.addEventListener('click', e => { const el = e.target.closest?.('[data-dn3-zoom]'); if (el) go(el); });
        sv.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = e.target.closest?.('[data-dn3-zoom]'); if (el) { e.preventDefault(); go(el); } });
    }
    const HIER = [['places', 'Lieux : pays › région › département › commune'], ['trades', 'Métiers : secteur › métier'], ['sources', 'Sources : sorte › dépôt › cote'], ['names', 'Patronymes : initiale › nom › variante']];
    const sunApp = {
        html: () => isKiosk() ? `<div class="h-dg-app"><p class="muted">${esc(i18n('Consultation : lecture seule.'))}</p></div>` : `<div class="h-dg-app dn3-app"><h4>🌞 ${esc(i18n('Une hiérarchie de ma base'))}</h4><p class="muted">${esc(i18n('Chaque niveau devient un anneau. Les personnes vivantes et les fiches confidentielles ne sont pas comptées.'))}</p>
            <label>${esc(i18n('Quoi'))}<select data-dn3="h">${HIER.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label>
            <label>${esc(i18n('Compter'))}<select data-dn3="count"><option value="">${esc(i18n('Les personnes (une fois chacune) ou les sources'))}</option><option value="events">${esc(i18n('Les événements (lieux)'))}</option><option value="links">${esc(i18n('Les citations (sources)'))}</option></select></label>
            <button type="button" class="button small" data-dn3-go>${esc(i18n('Prendre dans ma base'))}</button><p class="muted" data-dn3-msg aria-live="polite"></p></div>`,
        bind: (pane, io) => { const b = pane.querySelector('[data-dn3-go]'), msg = pane.querySelector('[data-dn3-msg]'); b?.addEventListener('click', async () => {
            b.disabled = true; if (msg) msg.textContent = i18n('Lecture de ta généalogie…');
            try { const h = pane.querySelector('[data-dn3="h"]')?.value || 'places', d = await A().api('diagram_nouveaux3', {what: 'tree', h, count: pane.querySelector('[data-dn3="count"]')?.value || ''});
                if (!d?.rows?.length) throw new Error(i18n('Rien à compter dans ta base.'));
                const s = io.spec(), none = i18n('(non précisé)'); s.rows = d.rows.map(r => ({...Object.fromEntries(LV.map(k => [k, r[k] === '(non précisé)' ? none : i18n(String(r[k] ?? ''))])), value: r.value}));
                s.o = {...(s.o || {}), zoom: '', levels: (d.levels || []).map(x => i18n(x)).join(SEP), title: i18n((HIER.find(x => x[0] === h) || HIER[0])[1].split(' : ')[0])};
                io.apply(s); A().toast?.(i18n('{n} lignes prises dans ta base.', {n: String(s.rows.length)})); if (msg?.isConnected) msg.textContent = d.more ? i18n('Les 3 000 plus grandes parts (et {n} autres, trop petites).', {n: String(d.more)}) : '';
            } catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { b.disabled = false; } });
            // 🧮 le bloc commun « Ce qu'on compte » : « regroupé par » = l'anneau du centre, « séries » = l'anneau autour
            if (b) ext.diagramAppOpts?.countBlock?.(pane, 'sunhier', io, res => { const {names, rows} = ext.diagramAppOpts.countSeries(res), multi = names.length > 1;
                return rows.flatMap(r => (multi ? names.map((n, i) => ({l1: r.label, l2: n, l3: '', l4: '', l5: '', value: r.values[i] || 0})) : [{l1: r.label, l2: '', l3: '', l4: '', l5: '', value: r.values[0] || 0}])).filter(r => r.value > 0); }); },
    };

    /* ═════════ Les sortes : tableaux, réglages ═════════ */
    const COLOR_CHOICES = [['gen', 'La génération'], ['century', 'Le siècle du décès'], ['branch', 'Le côté (père ou mère)'], ['status', 'Le statut de recherche'], ['group', 'La colonne « Groupe »'], ['one', 'Une seule couleur']];
    const cb = k => s => (s.o?.colorBy || 'gen') === k;
    const KINDS = {
        dataplan: {icon: '🗺', label: 'Plan avec données (repères liés aux fiches)', group: 'Images', render: dataplan, legend: 'bottom', resolve: planResolve, afterDraw: placer, fromApp: planApp,
            help: 'Un plan (cimetière, maison, ferme, église, cadastre) avec des repères liés à tes fiches, colorés selon la génération, le siècle, le côté ou le statut de recherche.',
            grids: [{key: 'rows', label: 'Les repères', cols: [C('x', 'x (% depuis la gauche)', 'number', {unit: '%'}), C('y', 'y (% depuis le haut)', 'number', {unit: '%'}), C('label', 'Nom'), C('life', 'Années (1802–1871)'),
                C('link', 'Lié à', 'select', {choices: [['', 'Rien (ou une fiche si n°)'], ['person', 'Une fiche'], ['place', 'Un lieu'], ['media', 'Un média']]}), C('ref', 'N° de la fiche, du lieu ou du média', 'number'),
                C('gen', 'Génération', 'number', {when: cb('gen')}), C('death', 'Année du décès', 'text', {when: cb('century')}), C('branch', 'Côté', 'select', {choices: [['', '—'], ['pat', 'Côté père'], ['mat', 'Côté mère'], ['root', 'Personne de départ']], when: cb('branch')}),
                C('status', 'Statut', 'select', {choices: [['', '—'], ['done', 'Bien renseignée'], ['half', 'À compléter'], ['todo', 'Presque vide'], ['verify', 'À vérifier']], when: cb('status')}), C('group', 'Groupe', 'text', {when: cb('group')}),
                C('value', 'Taille (un chiffre)', 'number', {when: s => s.o?.sizeBy === 'value'}), C('note', 'Note')]}],
            options: [C('plan', 'Fond', 'select', {choices: [['', 'L’image choisie'], ['cemetery', 'Plan dessiné : cimetière'], ['farm', 'Plan dessiné : ferme'], ['church', 'Plan dessiné : église'], ['village', 'Plan dessiné : cadastre de village']]}),
                C('colorBy', 'Couleur des repères selon', 'select', {choices: COLOR_CHOICES, def: 'gen'}), C('markColor', 'Couleur (une seule)', 'color', {def: '#e15759', when: s => s.o?.colorBy === 'one'}), PALETTE,
                C('sizeBy', 'Taille des repères', 'select', {choices: [['', 'Tous pareils'], ['value', 'Selon la colonne « Taille »']]}), C('markSize', 'Taille des repères', 'range', {unit: 'px', min: 6, max: 40, def: 13}),
                C('list', 'La liste des repères', 'select', {choices: [['', 'Sous le plan'], ['side', 'À côté du plan'], ['none', 'Pas de liste']]}), C('life', 'Écrire les années', 'check', {def: true}), C('notes', 'Écrire les notes', 'check', {def: true}),
                C('fit', 'Image', 'select', {choices: [['', 'Entière'], ['cover', 'Remplir (bords coupés)']]}), H_OPT],
            sample: samplePlan},
        radialstack: {icon: '🎯', label: 'Barres radiales superposées (un anneau par chiffre)', group: 'Chiffres', render: radialstack, noLegend: true, fromApp: radialApp,
            help: 'Des anneaux l’un dans l’autre : chacun s’allonge selon sa valeur (par branche : ancêtres trouvés, sourcés, avec photo).',
            grids: [{key: 'rows', label: 'Les anneaux', cols: [C('group', 'Groupe (un dessin par groupe, facultatif)'), C('label', 'Anneau'), C('value', 'Valeur', 'number'), C('max', 'Maximum (vide = 100)', 'number'), C('color', 'Couleur', 'color')]}],
            options: [C('scale', 'Longueur des anneaux', 'select', {choices: [['', 'Chacun selon son maximum'], ['common', 'Un même maximum pour tous']]}), C('commonMax', 'Le même maximum (vide = la plus grande valeur)', 'number', {when: s => s.o?.scale === 'common'}),
                C('sweep', 'Tour complet', 'range', {unit: '°', min: 90, max: 360, step: 10, def: 270}), C('hole', 'Trou au centre', 'range', {unit: '%', min: 5, max: 80, def: 28}), C('gap', 'Écart entre anneaux', 'range', {unit: '%', min: 0, max: 80, def: 25}),
                C('values', 'Après le nom', 'select', {choices: [['', 'Le %'], ['value', 'La valeur'], ['both', 'La valeur et le %'], ['none', 'Rien']]}), C('labels', 'Écrire le nom au départ de chaque anneau', 'check', {def: true}),
                C('track', 'Le fond des anneaux', 'check', {def: true}), C('round', 'Bouts arrondis', 'check', {def: true}), C('colorBy', 'Couleur', 'select', {choices: [['', 'Une par anneau'], ['one', 'Une seule']]}), C('color', 'Couleur (une seule)', 'color', {def: '#4e79a7', when: s => s.o?.colorBy === 'one'}),
                C('cols', 'Dessins par rangée (0 = automatique)', 'range', {min: 0, max: 6, def: 0}), C('center', 'Texte du centre'), PALETTE, H_OPT],
            sample: sampleRadial},
        sunhier: {icon: '🌞', label: 'Soleil hiérarchique (lieux, métiers, sources, noms)', group: 'Parts', render: sunhier, legend: 'bottom', afterDraw: sunAfter, fromApp: sunApp,
            help: 'Une hiérarchie en anneaux : pays › région › département › commune, secteur › métier… Un clic sur une part zoome, le fil en haut remonte.',
            grids: [{key: 'rows', label: 'Les parts (un niveau par colonne)', cols: [C('l1', 'Niveau 1'), C('l2', 'Niveau 2'), C('l3', 'Niveau 3'), C('l4', 'Niveau 4'), C('l5', 'Niveau 5'), C('value', 'Combien (vide = 1)', 'number')]}],
            options: [C('zoom', 'Partie montrée (vide = tout ; un clic sur une part la choisit)'), C('depth', 'Anneaux au plus', 'range', {min: 1, max: 5, def: 4}), C('hole', 'Trou au centre', 'range', {unit: '%', min: 8, max: 60, def: 22}),
                C('labels', 'Sur les parts', 'select', {choices: [['', 'Le nom et le nombre'], ['name', 'Le nom'], ['none', 'Rien']]}), C('sort', 'Ordre des parts', 'select', {choices: [['', 'De la plus grande à la plus petite'], ['none', 'Comme dans le tableau']]}),
                C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une par branche (plus clair vers l’extérieur)'], ['depth', 'Une par anneau']]}), C('centerText', 'Texte au centre'), C('levels', 'Nom des niveaux (pour toi)'), C('border', 'Traits blancs entre les parts', 'check', {def: true}), PALETTE, H_OPT],
            sample: sampleSun},
    };
    for (const [k, kind] of Object.entries(KINDS)) if (!R.KINDS[k]) R.KINDS[k] = kind;

    /* ─── 📍 Image annotée : la même pose au clic, le même glisser, et l'image gardée dans l'export ─── */
    const AN = R.KINDS.annotated;
    if (AN && !AN._dn3) {
        AN._dn3 = true; const r0 = AN.render;
        AN.render = (spec, W, fs) => {
            const out = r0(spec, W, fs); if (!out || typeof out.svg !== 'string' || !/<image /.test(out.svg)) return out;
            const idx = (Array.isArray(spec.rows) ? spec.rows : []).map((r, i) => [r, i]).filter(([r]) => r && typeof r === 'object' && !Array.isArray(r)).slice(0, 60).filter(([r]) => str(r.label, 80)).map(([, i]) => i);
            let k = 0, svg = out.svg.replace(/<g><title>/g, m => (k < idx.length ? `<g data-dn3-i="${idx[k++]}"><title>` : m));
            const data = okData(spec.__img); if (data) svg = svg.replace(/<image href="media\/[^"]*"/, `<image href="${data}"`);
            svg = svg.replace(/(<image [^>]*width="([\d.]+)" height="([\d.]+)"[^>]*\/>)/, (m, tag, w, h) => `${tag}<rect data-dn3-plane="1" x="0" y="0" width="${w}" height="${h}" fill="none" pointer-events="all"/>`);
            return {...out, svg};
        };
        if (!AN.resolve) AN.resolve = async spec => { const s = clone(spec); const img = str(s.o?.img, 300); if (img) s.__img = await imgData(img); return s; };
        if (!AN.afterDraw) AN.afterDraw = placer;
    }
    // « Graphique » en tête de « Partir des données » : des points de départ tout prêts (heritage-diagram-graphique.js)
    const PRESETS = {
        dataplan: [['Les ancêtres sur 3 générations (parents, grands-parents)', {'[data-dn3="gens"]': '3'}], ['Les ancêtres sur 4 générations', {'[data-dn3="gens"]': '4'}], ['Les ancêtres sur 5 générations', {'[data-dn3="gens"]': '5'}]],
        radialstack: [['Mes ancêtres sur 4 générations, côté père et côté mère', {'[data-dn3="gens"]': '4'}], ['Sur 6 générations', {'[data-dn3="gens"]': '6'}], ['Sur 8 générations', {'[data-dn3="gens"]': '8'}],
            // 🧮 « Compter dans ma base » (le bloc commun, heritage-diagram-options.js countBlock) : un dessin par valeur, un anneau par série
            ['Naissances par siècle, hommes et femmes', {'@what': 'persons', '@by': 'century', '@series': 'sex'}], ['Métiers, par siècle', {'@what': 'persons', '@by': 'occupation', '@series': 'century', '@limit': '6'}],
            ['Mes ancêtres par génération, côté père et côté mère', {'@what': 'persons', '@pop': 'anc', '@by': 'generation', '@series': 'branch'}], ['Décès par département, par siècle', {'@what': 'deaths', '@by': 'county', '@series': 'century', '@limit': '6'}]],
        sunhier: [['Les lieux : pays › région › département › commune', {'[data-dn3="h"]': 'places', '[data-dn3="count"]': ''}], ['Les lieux, chaque événement compté', {'[data-dn3="h"]': 'places', '[data-dn3="count"]': 'events'}],
            ['Les métiers : secteur › métier', {'[data-dn3="h"]': 'trades', '[data-dn3="count"]': ''}], ['Les sources : sorte › dépôt › cote', {'[data-dn3="h"]': 'sources', '[data-dn3="count"]': ''}], ['Les patronymes : initiale › nom › variante', {'[data-dn3="h"]': 'names', '[data-dn3="count"]': ''}],
            // 🧮 « Compter dans ma base » : « regroupé par » au centre, « séries » autour
            ['Départements › siècles (naissances)', {'@what': 'births', '@by': 'county', '@series': 'century'}], ['Pays › sexe (personnes)', {'@what': 'persons', '@by': 'country', '@series': 'sex'}],
            ['Noms de famille › côté père / côté mère (mes ancêtres)', {'@what': 'persons', '@pop': 'anc', '@by': 'last_name', '@series': 'branch'}]],
    };
    const panels = () => { const P = ext.diagramGraphique?.PANELS; if (!P) return false; Object.entries(PRESETS).forEach(([k, v]) => { if (!P[k]) P[k] = v; }); return true; };
    if (!panels() && typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', panels, {once: true});
    ext.diagramNouveaux3 = {KINDS: Object.keys(KINDS), planModel, ringModel, sunTree, sunLayout, fieldOf, statusOf, branchOf, okData, planResolve};
})();
