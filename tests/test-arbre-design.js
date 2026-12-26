'use strict';
/**
 * 🎨 Créer mon design d’arbre (assets/js/app-arbre-design.js, assets/css/arbre-design.css) :
 *     node tests/test-arbre-design.js        (TD_SHOTS=dossier pour garder des captures, TD_PORT=port, TD_TMP=dossier)
 * 1. Sans navigateur (bac à sable) : design par défaut « Comme l’application », reprise des anciens réglages (sans les effacer,
 *    sans « # 123 »), validation stricte (couleurs, textes, nombres, champs inconnus), cases échappées, règles du trait,
 *    coins en pixels (tous, coin par coin), « sans source », liens, légende, import piégé refusé, textes traduits.
 * 2. Navigateur (Playwright + PHP ; sinon partie sautée), sur un « php -S » à lui avec une base vide : l'éditeur ouvert dans l'app,
 *    trait changé, ordre du contenu, dessin « sans source », coins en pixels → clé 'genealogie-tree-design' et aperçu ;
 *    toutes les couleurs de tous les onglets passent par le sélecteur de l'app (aucun input type=color) ; enregistrer, supprimer
 *    puis ↶ Annuler ; export puis import d'un .lcnda-arbre.json (et un fichier piégé refusé) ; ↶ global ; 390 px sans débordement,
 *    thème sombre ; console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const FILE = path.join(appRoot, 'assets/js/app-arbre-design.js');
const SHOTS = process.env.TD_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const TRAP = '<img src=x onerror=alert(1)>"\'&';

/* ── 1. Bac à sable ── */
const SHAPES = path.join(appRoot, 'assets/js/app-arbre-design-formes.js'); // la boîte à formes (paquet A), facultative
function sandbox(store = {}, {shapes = false, src = null} = {}) {
    const ls = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {addEventListener() {}, LCNDA_EXT: {}};
    const sb = {window: win, localStorage: ls, document: {documentElement: {lang: 'fr'}}, console, Date, Intl, JSON, Math, setTimeout, clearTimeout};
    win.localStorage = ls;
    vm.createContext(sb);
    if (shapes && fs.existsSync(SHAPES)) vm.runInContext(fs.readFileSync(SHAPES, 'utf8'), sb, {filename: 'app-arbre-design-formes.js'});
    vm.runInContext(src || fs.readFileSync(FILE, 'utf8'), sb, {filename: 'app-arbre-design.js'});
    return {api: win.LCNDA_EXT.treeDesign, store, shapes: win.LCNDA_EXT.treeDesignShapes || null};
}
/* ── v1 : le moteur d'avant (le commit d'avant le schéma v2), pour vérifier qu'un design d'avant est dessiné à l'identique ── */
const V1_COMMIT = '13ff3187800a83fbe403e9d2509a77685b80c0df';
const v1Src = (() => { const r = spawnSync('git', ['show', `${V1_COMMIT}:assets/js/app-arbre-design.js`], {cwd: appRoot, encoding: 'utf8', maxBuffer: 1 << 24}); return r.status === 0 && /VER = 1/.test(r.stdout) ? r.stdout : null; })();
const PEOPLE = [[{first_name: 'Pierre', last_name: 'MAZAUD', gender: 'male', birth_date: '02/07/1901', death_date: '18/01/1975', occupation: 'Menuisier', living_status: 'deceased', kids: 2, src: 1}, {sosa: 2}],
    [{first_name: 'Rose', last_name: 'DURAND', gender: 'female', birth_date: '1874', living_status: 'unknown'}, {sosa: 5, nosource: true}],
    [{first_name: 'Jeanne', last_name: 'MAZAUD', gender: 'female', birth_date: '12/03/1932'}, {sosa: 1}],
    [{first_name: 'Odile', last_name: 'VALOMBRE', gender: 'nonbinary'}, {sosa: 7, nosource: true, repeatOf: {name: 'Odile VALOMBRE'}}]];
const deepMerge = (a, b) => { const o = JSON.parse(JSON.stringify(a)); for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? deepMerge(o[k], v) : v; return o; };
/** tout ce que le moteur rend pour un design (cases, styles, classes, légende, titre, aperçu, liens, applyTo) */
function renderAll(store, opts) {
    const {api} = sandbox(store, opts);
    const VARS = ['--td-link-color', '--td-link-w', '--td-link-style', '--td-bg', '--td-font', '--td-fs', '--td-text', '--td-gap-x', '--td-gap-y', '--td-box-w', '--td-radius'];
    const el = {classList: {s: new Set(), add(...a) { a.forEach(x => this.s.add(x)); }, remove(...a) { a.forEach(x => this.s.delete(x)); }}, style: {v: {}, setProperty(k, x) { this.v[k] = x; }}};
    api.applyTo(el); const L = api.linkStyle(), ns = api.nsStyle(), d = JSON.parse(store['genealogie-tree-design']);
    return {cards: PEOPLE.map(([p, x]) => [api.cardHtml(p, x), api.cardStyle(p, x), api.cardClass(p, x)]), leg: api.legendHtml(), title: api.titleHtml({name: 'Jeanne MAZAUD'}), pv: api.previewHtml(d, 600),
        ns: ['style', 'color', 'opacity', 'text', 'width', 'legend', 'crit', 'on', 'cls', 'css'].map(k => ns[k]), link: ['shape', 'curve', 'width', 'dash', 'dasharray', 'color', 'bySex', 'male', 'female'].map(k => L[k]),
        paths: [L.path(0, 0, 40, 80), L.path(0, 0, 80, 40, true), L.colorFor({gender: 'female'})], apply: [[...el.classList.s].sort().join(' '), VARS.map(k => el.style.v[k])]};
}
const J = v => JSON.parse(JSON.stringify(v));
const P = {id: 123, first_name: 'Pierre', last_name: 'MAZAUD', gender: 'male', birth_date: '02/07/1901', death_date: '18/01/1975', occupation: 'Menuisier', living_status: 'deceased', marr_date: '1925'};

(async () => {
    await t('défaut « Comme l’application » : nom en gras, années, cases de 175 px, ombre, aucun numéro de fiche', () => {
        const {api} = sandbox();
        const d = api.current(); assert.equal(d.start, 'lcnda'); assert.equal(d.v, 2);
        assert.deepEqual(d.fields.filter(f => f.on).map(f => f.k), ['first', 'last', 'years']);
        const html = api.cardHtml(P, {sosa: 2});
        assert.match(html, /<strong class="td-line td-name"[^>]*>.*Pierre.*MAZAUD/); assert.match(html, /02\/07\/1901 — 18\/01\/1975/);
        assert.doesNotMatch(html, /123/);
        const st = api.cardStyle(P, {sosa: 2}); assert.match(st, /width:175px/); assert.match(st, /border:2px solid var\(--td-trait, var\(--ink\)\)/); assert.match(st, /background:var\(--td-blanc, #ffffff\)/, 'suit le thème sombre'); assert.match(st, /box-shadow:var\(--shadow-small/);
        assert.equal(d.fields.length, api.FIELD_KEYS.length); assert.ok(api.FIELD_KEYS.length >= 17);
        assert.equal(api.starts().join(','), 'blank,lcnda,blanches,genre,photo,mini,parchemin,pastel,fan,nb');
    });
    await t('les 4 cases de l’ancienne fenêtre des couleurs (A5) sont des départs : Blanches, Couleurs homme / femme, Avec photo, Mini', () => {
        const {api} = sandbox({'genealogie-portraits': JSON.stringify({m: '#112288', f: '#aa2266'})});
        const on = d => d.fields.filter(f => f.on).map(f => f.k).join();
        const b = api.fromStart('blanches'); assert.equal(b.start, 'blanches'); assert.equal(b.box.fill, 'one'); assert.equal(b.box.male, '#ffffff'); assert.equal(b.box.width, 175); assert.equal(on(b), 'first,last,years');
        const g = api.fromStart('genre'); assert.equal(g.box.fill, 'sex'); assert.equal(g.rules.sex, true); assert.equal(g.rules.male, '#112288'); assert.equal(g.rules.female, '#aa2266');
        assert.notEqual(g.box.male, '#ffffff'); assert.notEqual(g.box.female, g.box.male, 'fond pâle de la couleur de chaque sexe');
        const ph = api.fromStart('photo'); assert.equal(ph.fields[0].k, 'photo'); assert.ok(ph.fields[0].on); assert.equal(on(ph), 'photo,sosa,first,last,years'); assert.equal(ph.link.shape, 'curve'); assert.equal(ph.box.width, 160);
        const m = api.fromStart('mini'); assert.equal(on(m), 'first,last'); assert.equal(m.box.width, 120); assert.equal(m.rules.sex, true);
        for (const k of ['blanches', 'genre', 'photo', 'mini']) assert.deepEqual(api.clean(api.fromStart(k)), api.clean(JSON.parse(JSON.stringify(api.fromStart(k)))), k + ' : valide');
    });
    await t('« sans source » : un seul interrupteur, 🧷 Repères (genealogie-graph-marks) ; rien par défaut, même avec un design d’avant (ns.on)', () => {
        const store = {}, {api} = sandbox(store);
        const shown = () => ({ns: api.current().ns.on, cls: api.cardClass(P, {sosa: 2, nosource: true}).includes('td-ns'), st: /outline/.test(api.cardStyle(P, {sosa: 2, nosource: true})), leg: /Sans source/.test(api.legendHtml())});
        assert.deepEqual(shown(), {ns: false, cls: false, st: false, leg: false}, 'profil neuf : rien');
        // un design gardé avant ce correctif, avec ns.on: true et la légende : toujours rien
        const old = api.current(); old.ns.on = true; old.ns.legend = true; store['genealogie-tree-design'] = JSON.stringify(old);
        assert.deepEqual(shown(), {ns: false, cls: false, st: false, leg: false}, 'design d’avant : rien');
        assert.equal('on' in api.clean(old).ns, false, 'le design ne garde pas « montré ou non »');
        store['genealogie-graph-marks'] = '"nosource"';
        assert.deepEqual(shown(), {ns: true, cls: true, st: true, leg: true}, 'Repères = Sans source : cases et légende');
        store['genealogie-graph-marks'] = '"label:3"';
        assert.deepEqual(shown(), {ns: false, cls: false, st: false, leg: false}, 'Repères = une étiquette : pas de « sans source »');
        store['genealogie-graph-marks'] = '""';
        assert.deepEqual(shown(), {ns: false, cls: false, st: false, leg: false}, 'Repères = Aucun : rien');
        api.setMarks(true); assert.equal(store['genealogie-graph-marks'], '"nosource"'); assert.equal(api.marksShown(), true);
        api.setMarks(false); assert.equal(store['genealogie-graph-marks'], '""'); assert.equal(api.marksShown(), false);
        // l'aperçu montre le dessin seulement si on le lui demande (onglet « Sans source ») ou si les repères sont montrés
        assert.doesNotMatch(api.previewHtml(old, 600), /td-ns/);
    });
    await t('« Couleurs par sexe » changées dans la fenêtre des couleurs : le design d’arbre les suit', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current(); store['genealogie-tree-design'] = JSON.stringify(d);
        assert.equal(api.followGender({male: '#aabbcc', female: '#ddeeff'}), true);
        assert.equal(api.current().box.male, '#aabbcc'); assert.equal(api.current().box.female, '#ddeeff');
        assert.equal(JSON.parse(store['genealogie-tree-design']).box.female, '#ddeeff', 'gardé');
        assert.equal(api.followGender({male: 'red;x'}), false, 'couleur refusée');
    });
    await t('reprise des anciens réglages, une fois, sans les effacer (et sans « # 123 »)', () => {
        const store = {'genealogie-tree-card-fields': JSON.stringify({occupation: true, marr: true, id: true}), 'genealogie-gender-colors': JSON.stringify({male: {bg: '#ddeeff', text: '#000000'}, female: {bg: '#ffe0ee', text: '#000000'}}), 'genealogie-designs': JSON.stringify({ver: 2, a5: {v: 'medaillon', tw: 190, sosa: true}})};
        const {api} = sandbox(store);
        const d = api.current(), on = d.fields.filter(f => f.on).map(f => f.k);
        assert.ok(on.includes('job') && on.includes('marr') && on.includes('sosa'), on.join());
        assert.equal(d.box.male, '#ddeeff'); assert.equal(d.box.female, '#ffe0ee'); assert.equal(d.box.width, 190); assert.equal(d.box.shape, 'oval');
        const html = api.cardHtml(P, {sosa: 2}); assert.match(html, /Menuisier/); assert.match(html, /∞ 1925/); assert.match(html, /n° 2/); assert.doesNotMatch(html, /# ?123/);
        assert.ok(store['genealogie-tree-card-fields'] && store['genealogie-designs'] && store['genealogie-gender-colors'], 'anciens réglages gardés');
        assert.equal(store['genealogie-tree-design'], undefined, 'rien d’écrit avant une vraie modification');
    });
    await t('validation stricte : couleurs, textes, nombres, champs inconnus ou en double', () => {
        const {api} = sandbox();
        const d = api.clean({name: TRAP, link: {color: 'red;background:url(x)', width: '1e9', shape: 'zz'}, box: {male: 'javascript:1', width: -5, radiusAll: 500, rTL: 'x'}, border: {color: ''}, ns: {text: '<b>x</b>', style: '__proto__'},
            fields: [{k: 'id', on: true}, {k: 'last', on: true, color: 'url(x)', size: 9999}, {k: 'last', on: false}, {k: '__proto__'}], font: 'Comic', title: {text: 'a\u0000<script>'}, extra: {x: 1}});
        assert.doesNotMatch(d.name, /[<>]/); assert.equal(d.link.color, ''); assert.equal(d.link.width, 10); assert.equal(d.link.shape, 'elbow');
        assert.equal(d.box.male, '#ffffff'); assert.equal(d.box.width, 60); assert.equal(d.box.radiusAll, 60); assert.equal(d.box.rTL, 8);
        assert.equal(d.ns.text, 'bx/b'); assert.equal(d.ns.style, 'dashed'); assert.deepEqual(J(d.font.name), {f: '', w: 0, size: 0, ls: 0, case: 'none'}, 'police inconnue : celle de l’app'); assert.equal(d.title.text, 'ascript'); assert.equal(d.extra, undefined);
        assert.equal(d.fields[0].k, 'last'); assert.equal(d.fields[0].color, ''); assert.equal(d.fields[0].size, 200); assert.ok(!d.fields.some(f => f.k === 'id'));
        assert.equal(new Set(d.fields.map(f => f.k)).size, d.fields.length);
    });
    await t('cases : textes piégés échappés, ordre et mise en forme, formats de date, conditions', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current(); d.fields = [{k: 'last', on: true, bold: true}, {k: 'first', on: true, inline: true, italic: true}, {k: 'birth', on: true, date: 'full', abbr: 'word'}, {k: 'job', on: true, cond: 'root'}, {k: 'sosa', on: true, abbr: 'word', cond: 'gen2'}];
        store['genealogie-tree-design'] = JSON.stringify(d);
        const evil = {...P, first_name: TRAP, last_name: TRAP, labels: [TRAP]};
        const h = api.cardHtml(evil, {sosa: 5}); assert.doesNotMatch(h, /<img/); assert.match(h, /&lt;img/);
        const h2 = api.cardHtml(P, {sosa: 2, isRoot: false});
        assert.ok(h2.indexOf('MAZAUD') < h2.indexOf('Pierre'), 'ordre'); assert.match(h2, /font-weight:700;">MAZAUD/); assert.match(h2, /font-style:italic;">Pierre/);
        assert.match(h2, /Naissance : 2 juillet 1901/); assert.doesNotMatch(h2, /Menuisier/); assert.match(h2, /Sosa 2/);
        assert.match(api.cardHtml(P, {sosa: 1}), /Menuisier/); assert.doesNotMatch(api.cardHtml(P, {sosa: 4}), /Sosa 4/);
        assert.match(api.cardHtml({first_name: 'Rose', kids: 3, src: 0, age: 77, labels: [{name: 'Corrèze'}], partners: [{first_name: 'Paul', last_name: 'DURAND'}]}, {}), /Rose/);
    });
    await t('trait : règles (sexe, génération, branche, statut, personne de départ) avec leurs couleurs ; coins en pixels', () => {
        const store = {}, {api} = sandbox(store);
        const d = api.current(); Object.assign(d.rules, {sex: true, male: '#112233', gen: true, genStep: 0.5, genColor: '#445566', status: true, deadStyle: 'dashed', deadColor: '#778899', root: true, rootWidth: 6, rootColor: '#aa0000'});
        Object.assign(d.box, {radiusExact: true, radiusAll: 14}); d.border.width = 3;
        store['genealogie-tree-design'] = JSON.stringify(d);
        const s4 = api.cardStyle(P, {sosa: 4}); assert.match(s4, /border:2px dashed #778899/); assert.match(s4, /border-radius:14px/);
        const s1 = api.cardStyle(P, {sosa: 1}); assert.match(s1, /border:6px dashed #aa0000/);
        d.rules.status = false; d.box.radiusEach = true; Object.assign(d.box, {rTL: 1, rTR: 2, rBR: 3, rBL: 4}); store['genealogie-tree-design'] = JSON.stringify(d);
        const s2 = api.cardStyle(P, {sosa: 4}); assert.match(s2, /border-radius:1px 2px 3px 4px/); assert.match(s2, /border:2px solid #/); assert.doesNotMatch(s2, /#112233/, 'génération plus pâle');
        assert.match(api.cardClass(P, {sosa: 5}), /td-br-pat/); assert.match(api.cardClass(P, {sosa: 6}), /td-br-mat/);
    });
    await t('« sans source » : 7 dessins, pastille et texte, vivants épargnés, légende ; liens', () => {
        const store = {'genealogie-graph-marks': '"nosource"'}, {api} = sandbox(store);
        const d = api.current();
        for (const [st, re] of [['dashed', /outline:\d+px dashed/], ['outline', /outline:\d+px solid/], ['hatch', /repeating-linear-gradient/], ['color', /background-color:#/], ['fade', /opacity:0\./]]) {
            d.ns.style = st; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardStyle(P, {sosa: 2, nosource: true}), re, st); assert.match(api.cardClass(P, {sosa: 2, nosource: true}), new RegExp(`td-ns-${st}`));
            assert.doesNotMatch(api.cardStyle(P, {sosa: 2}), /outline|repeating|opacity/);
        }
        d.ns.style = 'dot'; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardHtml(P, {nosource: true}), /td-ns-badge/);
        d.ns.style = 'text'; d.ns.text = 'à sourcer'; store['genealogie-tree-design'] = JSON.stringify(d); assert.match(api.cardHtml(P, {nosource: true}), /à sourcer/);
        d.ns.crit.livingSkip = true; store['genealogie-tree-design'] = JSON.stringify(d); assert.doesNotMatch(api.cardHtml({...P, living_status: 'living'}, {nosource: true}), /à sourcer/);
        assert.equal(api.nsStyle().style, 'text'); assert.match(api.legendHtml(), /Sans source/);
        d.link = {...d.link, shape: 'curve', dash: 'dashed', color: '#123456', bySex: true}; store['genealogie-tree-design'] = JSON.stringify(d);
        const L = api.linkStyle(); assert.equal(L.dasharray, '6 4'); assert.match(L.path(0, 0, 10, 50), /^M0 0 C/); assert.equal(L.colorFor({gender: 'female'}), d.rules.female);
        store['genealogie-graph-marks'] = '""'; assert.equal(api.cardClass(P, {nosource: true}).includes('td-ns'), false, 'Repères = Aucun');
        assert.doesNotMatch(api.legendHtml(), /Sans source/, 'pas de légende « Sans source » quand ce n’est pas montré');
    });
    await t('import : fichier valide accepté, piégé ou étranger refusé', () => {
        const {api} = sandbox();
        const d = api.parseImport(JSON.stringify({lcnda: 'design-arbre', version: 1, design: {name: TRAP, border: {color: '#ff0000'}}}));
        assert.equal(d.border.color, '#ff0000'); assert.doesNotMatch(d.name, /[<>]/);
        assert.throws(() => api.parseImport('{"x":1}')); assert.throws(() => api.parseImport('pas du json')); assert.throws(() => api.parseImport(JSON.stringify({lcnda: 'design-arbre', version: 9, design: {}})));
        const html = api.previewHtml(d, 600); assert.match(html, /MAZAUD/); assert.doesNotMatch(html, /<img src=x/);
    });
    await t('v1 → v2 : un design d’avant est relu (police, bande), gardé en v2, et accepté à l’import', () => {
        const store = {'genealogie-tree-design': JSON.stringify({v: 1, name: 'Arbre MAZAUD', font: 'mono', fontSize: 14, layout: {orient: 'down', band: {on: true, style: 'ruler', label: 'num'}}, link: {shape: 'curve', dash: 'dotted'}, ns: {style: 'hatch'}, bg: {kind: 'paper', c1: '#efe2c2', c2: '#e2c595'}, box: {shape: 'oval'}})};
        const {api} = sandbox(store), d = api.current();
        assert.equal(d.v, 2); assert.deepEqual(d.font.name, {f: 'courier', w: 0, size: 0, ls: 0, case: 'none'}); assert.equal(d.font.title.f, 'courier', 'une police par texte, toutes celle d’avant');
        assert.equal(d.layout.band.kind, 'ruler'); assert.equal(d.layout.band.names, 'num'); assert.equal(d.layout.band.num, 'none'); assert.equal(d.layout.band.style, undefined);
        assert.equal(d.link.dash, 'dotted'); assert.equal(d.link.style, ''); assert.equal(d.ns.style, 'hatch'); assert.equal(d.ns.kind, ''); assert.equal(d.bg.kind, 'paper'); assert.equal(d.box.shape, 'oval'); assert.equal(d.bg.img, null);
        assert.match(api.cardStyle(P, {sosa: 2}), /font-family:'Courier New', Courier, monospace;/);
        const imp = api.parseImport(JSON.stringify({lcnda: 'design-arbre', version: 1, design: {v: 1, font: 'palatino', layout: {band: {on: true, label: 'sosa'}}}}));
        assert.equal(imp.v, 2); assert.equal(imp.font.dates.f, 'palatino'); assert.equal(imp.layout.band.names, 'sosa');
        for (const font of ['app', 'arial', 'georgia', 'palatino', 'times', 'mono', 'trebuchet']) assert.equal(api.clean({font}).font.name.f, {app: '', mono: 'courier'}[font] ?? font, font);
    });
    await t('« garder ce qu’on avait avant » : chaque clé v1 reste acceptée, et un design v1 est dessiné exactement comme avant (avec ou sans la boîte à formes)', () => {
        const V1 = {'link.shape': ['elbow', 'straight', 'curve', 'bracket', 'none'], 'link.dash': ['solid', 'dashed', 'dotted'], 'box.shape': ['rect', 'round', 'pill', 'cut', 'oval'],
            'ns.style': ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], 'bg.kind': ['plain', 'grad', 'paper', 'grid'], 'layout.band.style': ['band', 'stripes', 'label', 'ruler'], 'layout.band.label': ['num', 'word', 'sosa'], 'layout.orient': ['up', 'down', 'right', 'fan']};
        const V2 = {'layout.band.style': 'layout.band.kind', 'layout.band.label': 'layout.band.names'};
        const get = (o, k) => k.split('.').reduce((a, x) => a?.[x], o), set = (o, k, v) => { const ks = k.split('.'), l = ks.pop(); ks.reduce((a, x) => (a[x] = a[x] || {}), o)[l] = v; };
        for (const shapes of [false, true]) {
            const {api} = sandbox({}, {shapes});
            for (const [k, vals] of Object.entries(V1)) for (const v of vals) { const raw = {}; set(raw, k, v); assert.equal(get(api.clean(raw), V2[k] || k), v, `${k} = ${v}${shapes ? ' (boîte à formes)' : ''}`); }
            assert.equal(api.starts().join(','), 'blank,lcnda,blanches,genre,photo,mini,parchemin,pastel,fan,nb');
        }
        if (!v1Src) { console.log('  (git ou le commit v1 manque : comparaison avec le moteur d’avant sautée)'); return; }
        const old = sandbox({}, {src: v1Src}).api, base = old.fromStart('lcnda'), cases = old.starts().map(k => old.fromStart(k));
        for (const s of ['rect', 'round', 'pill', 'cut', 'oval']) cases.push(deepMerge(base, {box: {shape: s, radius: 12}}));
        for (const s of ['elbow', 'straight', 'curve', 'bracket', 'none']) for (const dash of ['solid', 'dashed', 'dotted']) cases.push(deepMerge(base, {link: {shape: s, dash, curve: 70, color: '#334455'}}));
        for (const s of ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text']) cases.push(deepMerge(base, {ns: {style: s, legend: true}, legend: true}));
        for (const s of ['plain', 'grad', 'paper', 'grid']) cases.push(deepMerge(base, {bg: {kind: s, c1: '#fafafa', c2: '#abcdef'}}));
        for (const s of ['band', 'stripes', 'label', 'ruler']) for (const l of ['num', 'word', 'sosa']) cases.push(deepMerge(base, {layout: {band: {on: true, style: s, label: l}}}));
        for (const o of ['up', 'down', 'right', 'fan']) cases.push(deepMerge(base, {layout: {orient: o, band: {on: true}}, title: {on: true, text: 'Arbre de {personne}'}}));
        for (const f of ['app', 'arial', 'georgia', 'palatino', 'times', 'mono', 'trebuchet']) cases.push(deepMerge(base, {font: f, fontSize: 14}));
        cases.push(deepMerge(base, {box: {radiusExact: true, radiusEach: true, rTL: 3, rTR: 9, rBR: 0, rBL: 20}, rules: {sex: true, gen: true, genColor: '#445566', branch: true, status: true, root: true}}), deepMerge(base, {theme: 'nuit', box: {fill: 'gen'}}));
        // le même dessin en thème clair : les variables du thème valent leur valeur de départ, l'encre des cases de couleur n'existe que pour le thème sombre et les couleurs choisies
        const clair = x => JSON.parse(JSON.stringify(x).replace(/var\(--td-(?:blanc|gris|bleu), (#[0-9a-f]{6})\)/g, '$1').replace(/var\(--td-trait, var\(--ink\)\)/g, 'var(--ink)').replace(/--td-encre(?:-gris|-bleu)?:#[0-9a-f]{6};/g, ''));
        // pilule et ovale : la marge et l'arrondi ont changé exprès (le début des lignes sortait de la case, tests/test-cartes-arbre-lisibles.js) ; tout le reste est comparé
        const sansMarge = x => JSON.parse(JSON.stringify(x).replace(/padding:[\d.]+px(?: [\d.]+px)?;/g, 'padding:·;').replace(/border-radius:(?:999|30)px/g, 'border-radius:·'));
        let n = 0;
        for (const d of cases) for (const marks of ['""', '"nosource"']) {
            const st = () => ({'genealogie-tree-design': JSON.stringify(d), 'genealogie-graph-marks': marks});
            const want = renderAll(st(), {src: v1Src});
            const v = /^(pill|oval)$/.test(d.box?.shape || '') && !d.box.radiusExact ? sansMarge : x => x;
            for (const shapes of [false, true]) { assert.deepEqual(v(clair(renderAll(st(), {shapes}))), v(clair(want)), `${JSON.stringify(d).slice(0, 120)}… ${marks}${shapes ? ' (boîte à formes)' : ''}`); n++; }
        }
        assert.ok(n >= 260, `${n} rendus comparés`);
    });
    await t('bandes : ✎ Mes propres noms et numérotation (I, II… ; 1re, 2e…)', () => {
        const {api} = sandbox({});
        const d = api.current(); d.layout.band = {...d.layout.band, on: true, names: 'custom', custom: ['Moi-même', 'Mes parents à moi', 'Aïeux', '', ''], num: 'roman', numPos: 'before'};
        let html = api.previewHtml(d, 900); assert.match(html, /I\. Moi-même/); assert.match(html, /II\. Mes parents à moi/); assert.match(html, /III\. Aïeux/);
        d.layout.band.num = 'ordinal'; d.layout.band.numPos = 'after'; html = api.previewHtml(d, 900); assert.match(html, /Moi-même \(1re\)/); assert.match(html, /Aïeux \(3e\)/);
        d.layout.band.custom[0] = TRAP; html = api.previewHtml(d, 900); assert.doesNotMatch(html, /<img src=x/);
        assert.deepEqual(J(api.clean({layout: {band: {custom: ['a<b>', 7, 'x'.repeat(80)]}}}).layout.band.custom), ['ab', '', 'x'.repeat(40), '', '']);
    });
    await t('boîte à formes : une forme, un lien, un repère et un fond nouveaux passent dans les vraies cases (SVG, CSS, applyTo)', () => {
        if (!fs.existsSync(SHAPES)) { console.log('  (app-arbre-design-formes.js absent : sauté)'); return; }
        const store = {'genealogie-graph-marks': '"nosource"'}, {api, shapes} = sandbox(store, {shapes: true});
        const pick = (l, old) => (l || []).map(x => (Array.isArray(x) ? x[0] : x.k)).find(k => !old.includes(k));
        const box = pick(shapes.BOX_SHAPES, ['rect', 'round', 'pill', 'cut', 'oval']), ns = pick(shapes.NS_KINDS, ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text']), ls = pick(shapes.LINK_STYLES, ['solid', 'dashed', 'dotted']), bg = pick(shapes.BG_KINDS, ['plain', 'grad', 'paper', 'grid']);
        const d = api.current(); d.box.shape = box; d.ns.kind = ns; d.link.style = ls; d.bg.kind = bg; d.font.name.f = 'georgia'; d.font.name.case = 'upper'; d.font.dates.f = 'courier';
        d.fields = [{k: 'first', on: true}, {k: 'years', on: true}]; store['genealogie-tree-design'] = JSON.stringify(d);
        const c = api.current(); assert.equal(c.box.shape, box); assert.equal(c.ns.kind, ns); assert.equal(c.link.style, ls); assert.equal(c.bg.kind, bg);
        const h = api.cardHtml(P, {sosa: 2, nosource: true}), st = api.cardStyle(P, {sosa: 2, nosource: true});
        assert.match(h, /^<svg class="td-shape/); assert.match(st, /background:transparent/); assert.match(st, /--td-fill:(#|var\(--td-blanc, #ffffff\))/); assert.match(st, /font-family:Georgia, serif/);
        assert.match(h, /text-transform:uppercase/); assert.match(h, /td-k-years" style="[^"]*Courier New/);
        assert.match(api.cardClass(P, {sosa: 2, nosource: true}), new RegExp(`td-ns-k-${ns}`));
        const el = {classList: {s: new Set(), add(...a) { a.forEach(x => this.s.add(x)); }, remove(...a) { a.forEach(x => this.s.delete(x)); }}, style: {v: {}, setProperty(k, x) { this.v[k] = x; }}};
        api.applyTo(el); assert.ok(el.style.v['--td-bg'] && el.style.v['--td-bg'] !== 'transparent'); assert.match(el.style.v['--td-link-style'], /solid|dashed|dotted|double/);
        assert.notDeepEqual(api.clean({...d, box: {shape: 'zz'}}).box.shape, 'zz');
        // plus de 1 500 cases dans le même dessin : la forme en CSS seulement
        for (let i = 0; i < 1600; i++) api.cardHtml(P, {sosa: 2});
        assert.doesNotMatch(api.cardHtml(P, {sosa: 2}), /td-shape/); assert.doesNotMatch(api.cardStyle(P, {sosa: 2}), /background:transparent/);
    });
    await t('textes traduits : chaque t(…) et N(…) existe dans en.json', () => {
        const src = fs.readFileSync(FILE, 'utf8'), en = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/en.json'), 'utf8'));
        const keys = new Set([...src.matchAll(/\b(?:t|N)\('((?:\\.|[^'\\])*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
        for (const m of src.matchAll(/word\(a, '[^']*', '([^']+)'/g)) keys.add(m[1]);
        const miss = [...keys].filter(k => !(k in en)); assert.deepEqual(miss, []);
        assert.ok(keys.size > 200);
    });

    /* ── 2. Navigateur ── */
    let chromium = null;
    for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    if (!chromium || !php) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    const tmpRoot = process.env.TD_TMP || os.tmpdir(); fs.mkdirSync(tmpRoot, {recursive: true});
    const tmp = fs.mkdtempSync(path.join(tmpRoot, 'lcnda-td-'));
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const init = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(tmp)});
    if (init.status !== 0) { console.error(init.stderr || init.stdout); process.exit(1); }
    const port = Number(process.env.TD_PORT) || await freePort();
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(tmp), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesign && window.LCNDA_UI?.colorField && window.LCNDA_UI?.presetsFrame, null, {timeout: 30000}); await p.waitForTimeout(300); };
    const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tree-design') || 'null'));
    const open = async (p, tab = 'layout') => { await p.evaluate(tab => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({tab, name: 'Jeanne MAZAUD'}); }, tab); await p.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); };
    const tab = async (p, k) => { await p.click(`.td-editor [data-td-tab="${k}"]`); await p.waitForTimeout(60); };
    const setRange = (p, k, v) => p.evaluate(([k, v]) => { const r = document.querySelector(`.td-editor input[data-k="${k}"]`); r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, [k, v]).then(() => p.waitForTimeout(80));
    const toggle = async (p, k, on = true) => { const c = await p.$eval(`.td-editor input[data-k="${k}"]`, i => i.checked); if (c !== on) await p.click(`.td-editor label.ui-toggle:has(input[data-k="${k}"])`); await p.waitForTimeout(40); };
    const firstCardStyle = async p => { await p.waitForTimeout(80); return p.$eval('.td-editor .td-preview .td-card', c => c.getAttribute('style')); };
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const importVia = async (p, file, ok = true) => {
        await p.click('.td-editor [data-td-import]'); await p.waitForSelector('dialog.k-import[open]');
        await p.setInputFiles('dialog.k-import input[type=file]', file); await p.waitForSelector('dialog.k-import [data-k-go]:not([hidden])');
        if (ok) { await p.click('dialog.k-import [data-k-go]'); } else { assert.ok(await p.$eval('dialog.k-import [data-k-go]', b => b.disabled), 'import refusé'); await p.click('dialog.k-import .modal-actions [data-k-x]'); }
        await p.waitForSelector('dialog.k-import', {state: 'detached'}); await p.waitForTimeout(150);
    };
    try {
        const ctx = await browser.newContext({viewport: {width: 1360, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await open(p, 'boxes');
        await t('l’éditeur s’ouvre dans l’app : 7 onglets, 10 départs (dont les 4 cases d’avant), aperçu de l’arbre fictif, « 💾 Réglages enregistrés »', async () => {
            assert.equal(await p.$$eval('.td-editor [data-td-tab]', b => b.length), 7);
            assert.equal(await p.$$eval('.td-editor [data-td-start]', b => b.length), 10);
            assert.deepEqual(await p.$$eval('.td-editor [data-td-start]', b => b.slice(2, 6).map(x => x.querySelector('b').textContent)), ['Blanches', 'Couleurs homme / femme', 'Avec photo', 'Mini']);
            assert.equal(await p.$$eval('.td-editor [data-td-start="genre"] .td-sw i', b => b.length), 4, 'petit aperçu des couleurs');
            assert.equal(await p.$$eval('.td-editor .td-preview .td-card', b => b.length), 7);
            assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /Jeanne.*MAZAUD/);
            assert.match(await p.$eval('.td-editor .ui-presets-head', e => e.textContent), /💾 Réglages enregistrés/);
            assert.doesNotMatch(await p.$eval('.td-editor', e => e.textContent), /#\s?\d+|Personne #/);
        });
        await t('trait des cases : épaisseur, style, coins en pixels (tous puis coin par coin) → clé enregistrée et aperçu', async () => {
            await setRange(p, 'border.width', 5);
            await p.click('.td-editor [data-seg="border.style"][data-v="dashed"]'); await p.waitForTimeout(60);
            let s = await stored(p); assert.equal(s.border.width, 5); assert.equal(s.border.style, 'dashed');
            assert.match(await firstCardStyle(p), /border:5px dashed/);
            await toggle(p, 'box.radiusExact'); await setRange(p, 'box.radiusAll', 22);
            s = await stored(p); assert.equal(s.box.radiusExact, true); assert.equal(s.box.radiusAll, 22);
            assert.equal(await p.$eval('.td-editor .td-preview .td-card', c => getComputedStyle(c).borderTopLeftRadius), '22px');
            await toggle(p, 'box.radiusEach'); for (const [k, v] of [['box.rTL', 0], ['box.rTR', 30], ['box.rBR', 5], ['box.rBL', 60]]) await setRange(p, k, v);
            assert.equal(await p.$eval('.td-editor .td-preview .td-card', c => { const cs = getComputedStyle(c); return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].join(' '); }), '0px 30px 5px 60px');
            s = await stored(p); assert.deepEqual([s.box.rTL, s.box.rTR, s.box.rBR, s.box.rBL], [0, 30, 5, 60]);
            assert.equal(await p.$$eval('.td-editor [data-k="box.rTL"]', x => x.length), 1);
            assert.ok(await p.$('.td-editor .ui-range:has(input[data-k="box.rTL"]) .ui-num-input'), 'nombre en px à côté du curseur');
        });
        await t('ordre du contenu (↓ puis ⚙ gras) → clé et aperçu', async () => {
            await tab(p, 'content');
            // ↑ ↓ (cachés à la souris quand on peut glisser ⠿, comme partout dans l'app) : le clic du clavier ou du doigt
            await p.$eval('.td-editor [data-td-fields] li[data-f="first"] [data-fmv="1"]', b => b.click()); await p.waitForTimeout(80);
            let s = await stored(p); assert.equal(s.fields[0].k, 'last'); assert.equal(s.fields[1].k, 'first');
            const txt = await p.$eval('.td-editor .td-preview .td-card .td-line', e => e.textContent); assert.match(txt, /^MAZAUD/);
            await p.click('.td-editor [data-fopen="years"]');
            await p.click('.td-editor [data-fseg="date"][data-v="year"]'); await p.waitForTimeout(100);
            s = await stored(p); assert.equal(s.fields.find(f => f.k === 'years').date, 'year');
            assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /1932–2019/);
            await p.click('.td-editor [data-td-fields] li[data-f="job"] input[data-fon]'); await p.waitForTimeout(80);
            // glisser ⠿ : « Métier » tout en haut
            await p.click('.td-editor [data-fopen="years"]'); await p.waitForTimeout(60);
            await p.evaluate(() => { const L = f => document.querySelector(`.td-editor [data-td-fields] li[data-f="${f}"]`), dt = new DataTransfer(), ev = (el, type) => el.dispatchEvent(new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: dt}));
                ev(L('job'), 'dragstart'); ev(L('last'), 'dragover'); ev(L('last'), 'drop'); ev(L('job') || L('last'), 'dragend'); });
            await p.waitForTimeout(120); s = await stored(p); assert.equal(s.fields[0].k, 'job', s.fields.slice(0, 4).map(f => f.k).join());
            assert.match(await p.$eval('.td-editor .td-preview .td-card .td-line', e => e.textContent), /Institutrice/);
            s = await stored(p); assert.ok(s.fields.find(f => f.k === 'job').on); assert.match(await p.$eval('.td-editor .td-preview', e => e.textContent), /Institutrice/);
        });
        await t('onglets : une grille régulière (4 puis 3 cases égales, chaque rangée pleine), sans bord irrégulier', async () => {
            const g = await p.$eval('.td-editor .td-tabs', el => { const box = el.getBoundingClientRect(), bs = [...el.children].map(b => b.getBoundingClientRect());
                const rows = []; bs.forEach(r => { const row = rows.find(x => Math.abs(x.top - r.top) < 2); if (row) row.items.push(r); else rows.push({top: r.top, items: [r]}); });
                return {n: rows.map(r => r.items.length), w: rows.map(r => r.items.map(x => Math.round(x.width))), fill: rows.map(r => [Math.round(r.items[0].left - box.left), Math.round(box.right - r.items[r.items.length - 1].right)]), radius: getComputedStyle(el.children[0]).borderTopLeftRadius,
                    active: getComputedStyle(el.querySelector('.is-active')).backgroundColor, idle: getComputedStyle(el.querySelector(':not(.is-active)')).backgroundColor, border: getComputedStyle(el).borderTopStyle}; });
            assert.deepEqual(g.n, [4, 3], 'rangées');
            g.w.forEach(r => assert.ok(Math.max(...r) - Math.min(...r) <= 1, 'largeurs égales ' + r.join()));
            g.fill.forEach(([l, r]) => assert.ok(l <= 3 && r <= 3, 'rangée pleine ' + [l, r].join()));
            assert.equal(g.radius, '0px'); assert.equal(g.border, 'solid'); assert.notEqual(g.active, g.idle, 'onglet actif en bleu');
            assert.match(g.active, /rgb\(5, 93, 255\)|rgb\(61, 1/);
        });
        await t('« Sans source » : l’interrupteur est 🧷 Repères (la même clé), l’aperçu montre le dessin dans l’onglet', async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-graph-marks')); await open(p, 'layout');
            assert.equal(await p.$$eval('.td-editor .td-preview .td-ns', b => b.length), 0, 'repères cachés : rien dans l’aperçu');
            await tab(p, 'ns');
            assert.equal(await p.$eval('.td-editor [data-td-marks]', i => i.checked), false, 'éteint par défaut');
            assert.match(await p.$eval('.td-editor .td-ns-show', e => e.textContent), /🧷 Repères : Sans source/);
            assert.equal(await p.$$eval('.td-editor .td-preview .td-ns', b => b.length), 2, 'dans l’onglet, l’aperçu montre le dessin');
            await p.click('.td-editor label.ui-toggle:has([data-td-marks])'); await p.waitForTimeout(80);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-graph-marks')), '"nosource"');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.treeDesign.current().ns.on), true);
            assert.equal((await stored(p))?.ns?.on, undefined, 'pas gardé dans le design');
            await tab(p, 'layout'); assert.equal(await p.$$eval('.td-editor .td-preview .td-ns', b => b.length), 2, 'montré : aussi hors de l’onglet');
            await tab(p, 'ns'); await p.click('.td-editor label.ui-toggle:has([data-td-marks])'); await p.waitForTimeout(80);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-graph-marks')), '""');
            assert.equal(await p.$eval('.td-editor [data-td-marks]', i => i.checked), false);
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /cachés/.test(x.textContent))?.querySelector('button')?.click()); await p.waitForTimeout(200);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-graph-marks')), '"nosource"', '↶ Annuler');
            assert.equal(await p.$eval('.td-editor [data-td-marks]', i => i.checked), true, 'l’interrupteur suit');
            await p.evaluate(() => localStorage.removeItem('genealogie-graph-marks'));
        });
        await t('dessin « sans source » : hachures puis pastille → clé et aperçu (Rose DURAND, Antoine LACOMBE)', async () => {
            await tab(p, 'ns');
            await p.click('.td-editor [data-td-ns="hatch"]'); await p.waitForTimeout(100);
            assert.equal((await stored(p)).ns.style, 'hatch');
            assert.deepEqual(await p.$$eval('.td-editor .td-preview .td-ns-hatch', b => b.map(x => x.title)), ['Rose DURAND', 'Antoine LACOMBE']);
            assert.match(await p.$eval('.td-editor .td-preview .td-ns-hatch', c => c.getAttribute('style')), /repeating-linear-gradient/);
            await p.click('.td-editor [data-td-ns="dot"]'); await p.waitForTimeout(100);
            assert.equal(await p.$$eval('.td-editor .td-preview .td-ns-badge', b => b.length), 2);
        });
        await t('↶ global : revient en arrière (pastille → hachures)', async () => {
            await p.click('.td-editor [data-td-undo]');
            assert.equal((await stored(p)).ns.style, 'hatch');
            await p.click('.td-editor [data-td-ns="dot"]');
        });
        await t('toutes les couleurs, dans tous les onglets, passent par le sélecteur de l’app (jamais input type=color)', async () => {
            // tout ce qui a une couleur est allumé, pour que chaque champ soit visible
            await p.evaluate(() => { const d = window.LCNDA_EXT.treeDesign.current(); Object.assign(d.rules, {sex: true, gen: true, branch: true, status: true, root: true}); d.box.fill = 'sex'; d.title.on = true; d.legend = true; d.bg.kind = 'grad'; d.link.bySex = false; d.ns.style = 'dashed'; d.layout.band.on = true; localStorage.setItem('genealogie-tree-design', JSON.stringify(d)); });
            await open(p, 'layout');
            const want = {layout: ['layout.band.color'], links: ['link.color'], boxes: ['box.male', 'box.female', 'box.other', 'box.text', 'border.color', 'rules.male', 'rules.female', 'rules.genColor', 'rules.pat', 'rules.mat', 'rules.deadColor', 'rules.checkColor', 'rules.rootColor'],
                ns: ['ns.color'], bg: ['bg.c1', 'bg.c2', 'title.color', 'title.legendColor']};
            let total = 0;
            for (const k of ['layout', 'links', 'boxes', 'content', 'ns', 'bg', 'font']) {
                await tab(p, k);
                if (k === 'content') { for (const f of ['first', 'last', 'years']) await p.click(`.td-editor [data-fopen="${f}"]`); }
                const info = await p.evaluate(() => ({native: document.querySelectorAll('.td-editor input[type=color]').length, keys: [...document.querySelectorAll('.td-editor .ui-color[data-td-color]')].map(w => w.dataset.tdColor),
                    bare: [...document.querySelectorAll('.td-editor [data-k], .td-editor [data-fs="color"]')].filter(i => /color|male|female|other|text|pat|mat|c1|c2/i.test(i.dataset.k || i.dataset.fs) && i.type !== 'checkbox' && i.tagName === 'INPUT' && i.type !== 'range' && !i.closest('.ui-color') && !['ns.text', 'title.text'].includes(i.dataset.k)).length}));
                assert.equal(info.native, 0, `${k} : input type=color`); assert.equal(info.bare, 0, `${k} : couleur sans sélecteur`);
                for (const w of want[k] || []) assert.ok(info.keys.includes(w), `${k} : ${w} (${info.keys.join(', ')})`);
                if (k === 'content') assert.equal(info.keys.filter(x => x.startsWith('fields.')).length, 3);
                const n = await p.$$eval('.td-editor .ui-color[data-td-color] .ui-color-btn', b => b.length);
                for (let i = 0; i < n; i++) {
                    await p.$$eval('.td-editor .ui-color[data-td-color] .ui-color-btn', (b, i) => b[i].click(), i);
                    await p.waitForSelector('.ui-colorbox', {state: 'visible', timeout: 3000});
                    await p.keyboard.press('Escape'); await p.waitForTimeout(40);
                    if (!await p.$('.td-editor[open]')) await open(p, k);
                    total++;
                }
            }
            assert.ok(total >= 21, `${total} couleurs`);
            // une couleur choisie dans le sélecteur de l'app arrive dans la clé et l'aperçu
            await tab(p, 'boxes');
            await p.click('.td-editor .ui-color[data-td-color="border.color"] .ui-color-btn');
            await p.click('.ui-colorbox .ui-sw-btn[data-c]:not([data-c=""])');
            await p.waitForTimeout(80);
            const c = (await stored(p)).border.color; assert.match(c, /^#[0-9a-f]{6}$/);
            if (await p.$('.ui-colorbox')) await p.keyboard.press('Escape');
        });
        await t('enregistrer sous un nom, supprimer puis ↶ Annuler ; renommer', async () => {
            if (!await p.$('.td-editor[open]')) await open(p, 'layout');
            await p.fill('.td-editor [data-td-name]', 'Arbre du salon MAZAUD');
            await p.click('.td-editor [data-td-save]');
            const list = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs') || '{}')).map(x => x.name));
            assert.deepEqual(await list(), ['Arbre du salon MAZAUD']);
            assert.match(await p.$eval('.td-editor [data-td-dirty]', e => e.textContent), /enregistré sous ce nom/);
            await p.click('.td-editor [data-td-dup]'); assert.equal((await list()).length, 2);
            const head = await p.$('.td-editor .ui-presets-head'); if (await head.getAttribute('aria-expanded') !== 'true') await head.click();
            assert.equal(await p.$$eval('.td-editor .ui-presets-list li', l => l.length), 2);
            await p.click('.td-editor .ui-presets-list li:first-child [data-ps-more]');
            await p.click('.ui-pop button:has-text("Supprimer"), [role=menu] button:has-text("Supprimer")');
            assert.equal((await list()).length, 1);
            await p.click('.toast button:has-text("Annuler"), .toast-layer button:has-text("Annuler"), button:has-text("↶ Annuler") >> nth=-1');
            await p.waitForTimeout(150);
            assert.equal((await list()).length, 2, 'remis par ↶ Annuler');
        });
        await t('export puis import d’un .lcnda-arbre.json ; fichier piégé refusé', async () => {
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.td-editor [data-td-export]')]);
            assert.match(dl.suggestedFilename(), /\.lcnda-arbre\.json$/);
            const file = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(file);
            const j = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(j.lcnda, 'design-arbre'); assert.equal(j.design.ns.style, (await stored(p)).ns.style);
            j.design.name = 'Pour la cousinade VALOMBRE'; j.design.border.color = '#00aa00'; j.design.rules = {}; fs.writeFileSync(file, JSON.stringify(j));
            await importVia(p, file);
            const s = await stored(p); assert.equal(s.name, 'Pour la cousinade VALOMBRE'); assert.equal(s.border.color, '#00aa00');
            assert.match(await firstCardStyle(p), /#00aa00/);
            assert.equal(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs'))).some(x => x.name === 'Pour la cousinade VALOMBRE')), true, 'gardé dans Mes designs');
            const bad = path.join(tmp, 'piege.lcnda-arbre.json'); fs.writeFileSync(bad, JSON.stringify({lcnda: 'design-arbre', version: 1, design: {name: TRAP, border: {color: 'red;x:url(y)'}, title: {on: true, text: TRAP}}}));
            await importVia(p, bad);
            const s2 = await stored(p); assert.doesNotMatch(JSON.stringify(s2), /<img|url\(y\)/); assert.equal(await p.$$eval('.td-editor img[src="x"], img[src="x"]', x => x.length), 0);
            const other = path.join(tmp, 'autre.json'); fs.writeFileSync(other, '{"lcnda":"autre"}');
            await importVia(p, other, false);
            assert.equal((await stored(p)).name, s2.name, 'fichier étranger : rien ne change');
        });
        await t('« ↺ Comme au départ », départs et thèmes, onChange et applyTo', async () => {
            const n = await p.evaluate(() => { window.__tdN = 0; window.LCNDA_EXT.treeDesign.onChange(() => { window.__tdN++; }); return 0; });
            await p.click('.td-editor [data-td-start="genre"]'); let s = await stored(p); assert.equal(s.start, 'genre'); assert.equal(s.box.fill, 'sex'); assert.equal(s.rules.sex, true);
            await p.click('.td-editor [data-td-start="parchemin"]'); s = await stored(p); assert.equal(s.start, 'parchemin'); assert.equal(s.border.style, 'double');
            await tab(p, 'font'); await p.click('.td-editor [data-td-theme="nuit"]'); s = await stored(p); assert.equal(s.theme, 'nuit');
            await p.click('.td-editor [data-td-reset]'); s = await stored(p); assert.equal(s.theme, ''); assert.equal(s.start, 'parchemin');
            assert.ok(await p.evaluate(() => window.__tdN) >= 3 + n);
            const cls = await p.evaluate(() => { const el = document.createElement('div'); window.LCNDA_EXT.treeDesign.applyTo(el); return el.className + '|' + el.style.getPropertyValue('--td-link-w'); });
            assert.match(cls, /td-on td-l-curve/); assert.match(cls, /\|2px/);
            await shot(p, 'td-1360');
        });
        await t('chaque onglet : des tuiles avec aperçu, les choix d’avant d’abord (mêmes clés), jamais de liste <select>', async () => {
            await p.evaluate(() => { const d = window.LCNDA_EXT.treeDesign.current(); d.layout.band.on = true; d.link.shape = 'elbow'; localStorage.setItem('genealogie-tree-design', JSON.stringify(d)); });
            await open(p, 'layout');
            const OLDK = {names: ['num', 'word', 'sosa'], band: ['band', 'stripes', 'label', 'ruler'], linkShape: ['elbow', 'straight', 'curve', 'bracket', 'none'], linkStyle: ['solid', 'dashed', 'dotted'],
                box: ['rect', 'round', 'pill', 'cut', 'oval'], ns: ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text'], bg: ['plain', 'grad', 'paper', 'grid']};
            const where = {names: 'layout', band: 'layout', linkShape: 'links', linkStyle: 'links', box: 'boxes', ns: 'ns', bg: 'bg'};
            for (const k of ['layout', 'links', 'boxes', 'content', 'ns', 'bg', 'font']) {
                await tab(p, k);
                if (k === 'content') { for (const f of ['first', 'last', 'years']) await p.click(`.td-editor [data-fopen="${f}"]`); }
                assert.equal(await p.$$eval('.td-editor [data-td-pane] select', s => s.length), 0, `${k} : pas de <select>`);
                for (const [cat, w] of Object.entries(where)) {
                    if (w !== k) continue;
                    const tiles = await p.$$eval(`.td-editor [data-tile="${cat}"]`, b => b.map(x => [x.dataset.tv, !!x.querySelector('.td-tile-pv')?.innerHTML.trim()]));
                    assert.deepEqual(tiles.slice(0, OLDK[cat].length).map(x => x[0]), OLDK[cat], `${cat} : les choix d’avant d’abord`);
                    assert.ok(tiles.length > OLDK[cat].length + 1, `${cat} : des choix nouveaux après (${tiles.length})`);
                    assert.ok(tiles.every(x => x[1]), `${cat} : chaque tuile a son aperçu`);
                }
            }
            await tab(p, 'boxes'); await p.click('.td-editor [data-tile="box"][data-tv="hex"]'); await p.waitForTimeout(100);
            assert.equal((await stored(p)).box.shape, 'hex');
            assert.ok(await p.$('.td-editor .td-preview .td-card > svg.td-shape'), 'aperçu : la case est dessinée en forme');
            await p.click('.td-editor [data-tile="box"][data-tv="rect"]'); await p.waitForTimeout(80);
            assert.equal(await p.$$eval('.td-editor .td-preview .td-card > svg.td-shape', s => s.length), 0, 'rectangle d’avant : comme avant');
        });
        await t('bandes : ✎ Mes propres noms et numérotation, vus dans l’aperçu', async () => {
            await tab(p, 'layout');
            await p.click('.td-editor [data-tile="names"][data-tv="custom"]'); await p.waitForTimeout(80);
            await p.fill('.td-editor input[data-k="layout.band.custom.0"]', 'Les enfants MAZAUD');
            await p.fill('.td-editor input[data-k="layout.band.custom.1"]', 'Les parents LACOMBE'); await p.keyboard.press('Tab'); await p.waitForTimeout(200);
            let s = await stored(p); assert.equal(s.layout.band.names, 'custom'); assert.deepEqual(s.layout.band.custom.slice(0, 2), ['Les enfants MAZAUD', 'Les parents LACOMBE']);
            let txt = await p.$eval('.td-editor .td-preview', e => e.textContent); assert.match(txt, /Les enfants MAZAUD/); assert.match(txt, /Les parents LACOMBE/);
            await p.click('.td-editor [data-seg="layout.band.num"][data-v="roman"]'); await p.waitForTimeout(100);
            txt = await p.$eval('.td-editor .td-preview', e => e.textContent); assert.match(txt, /I\. Les enfants MAZAUD/); assert.match(txt, /II\. Les parents LACOMBE/);
            await p.click('.td-editor [data-tile="band"][data-tv="ruler"]'); await p.waitForTimeout(80);
            assert.equal((await stored(p)).layout.band.kind, 'ruler');
        });
        await t('police : un bouton par texte ouvre le choix des polices de l’app ; une police pour les dates seulement, puis « ⧉ partout »', async () => {
            await tab(p, 'font');
            assert.deepEqual(await p.$$eval('.td-editor [data-td-font]', b => b.map(x => x.dataset.tdFont)), ['name', 'dates', 'title', 'band']);
            const before = (await stored(p)).font.name.f;
            await p.click('.td-editor [data-td-font="dates"]'); await p.waitForSelector('.lcf-dlg[open] .lcf-row[data-lcf-id="georgia"]');
            await p.dblclick('.lcf-dlg[open] .lcf-row[data-lcf-id="georgia"]'); await p.waitForSelector('.lcf-dlg[open]', {state: 'detached', timeout: 5000}).catch(() => {}); await p.waitForTimeout(150);
            let s = await stored(p); assert.equal(s.font.dates.f, 'georgia'); assert.equal(s.font.name.f, before, 'le nom garde sa police');
            assert.ok(await p.$$eval('.td-editor .td-preview .td-card [style*="Georgia"]', x => x.length) > 0, 'aperçu : les dates en Georgia');
            await p.click('.td-editor [data-seg="font.dates.w"][data-v="700"]'); await p.waitForTimeout(80);
            assert.equal((await stored(p)).font.dates.w, 700);
            await p.click('.td-editor [data-td-role][data-v="dates"]').catch(() => {}); await p.waitForTimeout(60);
            await p.click('.td-editor [data-td-fontall]'); await p.waitForTimeout(100);
            s = await stored(p); assert.deepEqual(['name', 'dates', 'title', 'band'].map(r => s.font[r].f), ['georgia', 'georgia', 'georgia', 'georgia']);
        });
        await t('« Mes formes » : ✎ Créer le mien, 💾 Garder, 🗑 puis ↶ Annuler', async () => {
            await tab(p, 'boxes');
            await p.click('.td-editor [data-tile="box"][data-tv="custom"]'); await p.waitForSelector('.td-editor .td-maker[data-td-maker="box"] *');
            await p.fill('.td-editor [data-td-keepname="box"]', 'Cadre MAZAUD');
            await p.click('.td-editor [data-td-keep="box"]'); await p.waitForTimeout(200);
            const mine = () => p.evaluate(() => (window.LCNDA_EXT.treeDesignShapes.mine.list('box') || []).map(x => x.name));
            assert.deepEqual(await mine(), ['Cadre MAZAUD']);
            const ref = (await stored(p)).box.shape; assert.match(ref, /^mine:[a-z0-9]{4,24}$/);
            assert.ok(await p.$(`.td-editor [data-tile="box"][data-tv="${ref}"]`), 'la tuile est dans « Mes formes »');
            await p.click(`.td-editor .td-tile-wrap:has([data-tv="${ref}"]) .td-tile-x`); await p.waitForTimeout(200);
            assert.deepEqual(await mine(), []); assert.equal((await stored(p)).box.shape, 'rect');
            assert.equal(await p.$(`.td-editor [data-tile="box"][data-tv="${ref}"]`), null);
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].reverse().find(x => /supprimé/.test(x.textContent))?.querySelector('button')?.click()); await p.waitForTimeout(300);
            assert.deepEqual(await mine(), ['Cadre MAZAUD'], '↶ Annuler : revenue'); assert.equal((await stored(p)).box.shape, ref);
            assert.ok(await p.$(`.td-editor [data-tile="box"][data-tv="${ref}"]`), 'la tuile revient');
        });
        await t('vrai arbre de Graphiques : une forme nouvelle et la police du nom passent dans les cases', async () => {
            const r = spawnSync(php, ['-r', `require "lib/paths.php"; $p = new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"); $i = $p->prepare("INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)");
                foreach ([["Jeanne","MAZAUD","female"],["Pierre","MAZAUD","male"],["Rose","DURAND","female"]] as $x) $i->execute($x);
                $p->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(2,3)"); $p->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(1,1,0)"); echo "ok";`], {cwd: appRoot, encoding: 'utf8', env: envFor(tmp)});
            assert.match(r.stdout, /ok$/, r.stderr);
            const g = await ctx.newPage(); watch(g); await ready(g);
            await g.evaluate(() => { const d = window.LCNDA_EXT.treeDesign.current(); d.box.shape = 'hex'; d.font.name.f = 'georgia'; d.font.dates.f = ''; d.bg.kind = 'grid'; localStorage.setItem('genealogie-tree-design', JSON.stringify(d)); });
            await g.reload(); await g.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph && window.LCNDA_EXT?.treeDesign, null, {timeout: 30000});
            await g.evaluate(async () => { const A = window.LCNDA_APP; Object.assign(A.state, {graphTab: 'types', currentPersonId: 1, graphMode: 'ancestors', graphDepth: 3}); if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques'); });
            await g.waitForSelector('#workspace .tree-card[data-tree-person="2"]', {timeout: 15000});
            const c = await g.evaluate(() => { const card = document.querySelector('#workspace .tree-card[data-tree-person="1"]'); return {svg: !!card?.querySelector(':scope > svg.td-shape'), cls: card?.className || '', style: card?.getAttribute('style') || '', font: card ? getComputedStyle(card.querySelector('b, strong, span') || card).fontFamily : '', n: document.querySelectorAll('#workspace .tree-card > svg.td-shape').length}; });
            assert.ok(c.svg, 'la case est dessinée en hexagone'); assert.ok(c.n >= 3, `${c.n} cases en forme`);
            assert.match(c.cls, /td-shape-hex/); assert.match(c.style, /--td-fill/); assert.match(c.font, /Georgia/, 'le nom en Georgia');
            assert.doesNotMatch(await g.$eval('#workspace', e => e.textContent), /Personne #/);
            await g.close();
        });
        await t('390 px, thème sombre : rien ne dépasse, dans chaque onglet', async () => {
            const m = await ctx.newPage(); watch(m); await m.setViewportSize({width: 390, height: 844}); await ready(m);
            await m.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await open(m, 'layout');
            for (const k of ['layout', 'links', 'boxes', 'content', 'ns', 'bg', 'font']) {
                await tab(m, k);
                if (k === 'content') await m.click('.td-editor [data-fopen="last"]');
                if (k === 'boxes') { await m.click('.td-editor [data-tile="box"][data-tv="rect"]'); await m.waitForTimeout(60); await toggle(m, 'box.radiusExact'); await toggle(m, 'box.radiusEach'); }
                const check = async what => { const over = await m.evaluate(() => { const vw = document.documentElement.clientWidth, bad = [];
                    document.querySelectorAll('.td-editor *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1) && !e.closest('.td-pv-canvas')) bad.push(`${e.tagName}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`); });
                    return {bad: bad.slice(0, 5), sw: document.documentElement.scrollWidth, vw}; });
                assert.deepEqual(over.bad, [], what); assert.ok(over.sw <= over.vw + 1, `${what} : défilement horizontal`); };
                await check(k);
                const make = {layout: 'band', links: 'linkStyle', boxes: 'box', ns: 'ns', bg: 'bg'}[k];
                if (make && await m.$(`.td-editor [data-tile="${make}"][data-tv="custom"]`)) {
                    await m.click(`.td-editor [data-tile="${make}"][data-tv="custom"]`); await m.waitForSelector(`.td-editor .td-maker[data-td-maker="${make}"] *`); await m.waitForTimeout(80);
                    await check(`${k} : ✎ Créer le mien`);
                }
            }
            const rows = await m.$eval('.td-editor .td-tabs', el => { const box = el.getBoundingClientRect(); return [...el.children].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.top), r.left >= box.left - 1 && r.right <= box.right + 1, b.scrollWidth <= b.clientWidth + 1]; }); });
            assert.equal(new Set(rows.map(r => r[0])).size, 2, '390 px : toujours 2 rangées'); assert.ok(rows.every(r => r[1] && r[2]), '390 px : chaque onglet tient dans sa case');
            const fit = await m.$eval('.td-editor .td-preview', e => e.scrollWidth <= e.clientWidth + 1); assert.ok(fit, 'aperçu à la largeur');
            await shot(m, 'td-390-sombre'); await m.close();
        });
        await t('console propre', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    process.exit(failed ? 1 : 0);
})();
