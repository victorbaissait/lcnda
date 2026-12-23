'use strict';
/**
 * ＋ Plusieurs données dessinées ensemble (« Partir des données » → ＋ Ajouter une donnée), suite de test-diagrammes-source-unique.js :
 *     node tests/test-diagrammes-series-plus.js
 *  1. 🗓 calendrier (cases partagées en bandes), 🌀 spirale (une piste de plus), 📉 naissances, décès et crises (une courbe de plus),
 *     🌸 rose des mois (un pétale de plus) : le bloc commun de leur panneau propre a « ＋ Ajouter une donnée » ; chaque donnée lue
 *     par ses dates (api diagram_app_count&out=dates), dessinée à part, avec sa couleur et sa légende ;
 *  2. ▦ petites cartes (une carte par donnée, échelle commune ou une par carte), ▦ petits graphiques (une barre par donnée),
 *     ⁘ semis de points (une couleur par donnée) ; pas de « Donnée montrée » pour elles, gardée pour les autres cartes ;
 *  3. les anciens diagrammes (une seule série) : le même dessin ; ⚙️ Personnaliser + (couleurs par nom, hachures, ordre de la
 *     légende) s'applique aux séries neuves ;
 *  4. serveur : out=dates (lib/diagram_appcount.php) ; textes neufs traduits (assets/i18n/src/diagrammes-series-plus.tsv).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ── le bac à sable : tous les diagrammes, comme la page ── */
const idx = src('index.php');
const files = [...idx.matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1]).filter(f => f !== 'app-diagrammes-onglet.js');
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const STORE = new Map();
const el = () => ({style: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, dataset: {}});
const API = {calls: [], reply: null};
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, Response, Blob, DecompressionStream,
    fetch: async url => { const f = path.join(appRoot, String(url).split('?')[0]); if (!fs.existsSync(f)) return {ok: false, status: 404, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0)}; const b = fs.readFileSync(f); return {ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; },
    localStorage: {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)},
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, toast() {}, api: (action, p) => { API.calls.push([action, p]); return Promise.resolve(API.reply ? API.reply(action, p) : {}); }};
sb.window.LCNDA_UI = {spinner: () => ''};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, DS = ext.diagramSource, O = ext.diagramAppOpts;
O.wireMaps();
const J = v => JSON.parse(JSON.stringify(v));
const K = k => R.KINDS[k];
const sample = k => ({kind: k, o: {}, ...J(K(k).sample ? K(k).sample() : {})});
// les identifiants (cq12, clip3…) changent d'un dessin à l'autre
const norm = svg => { let out = String(svg).replace(/dgs\d+/g, '').replace(/data-(geo|lay|fb)-wait="[a-z]+\d+"/g, ''); const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]; ids.forEach((id, n) => { out = out.split(`"${id}"`).join(`"#${n}"`).split(`#${id})`).join(`#${n})`).split(`"#${id}"`).join(`"##${n}"`); }); return out.replace(/data-geo-map="[a-z0-9]+"/g, ''); };
const legendOf = svg => [...svg.matchAll(/(?:rx="2" fill="[^"]+"|<line [^>]*stroke-width="[\d.]+"(?: stroke-dasharray="4 3")?)\/><text[^>]*>([^<]+)</g)].map(m => m[1]); // les cases et les traits de la légende

/** un panneau « Depuis l'app » sans navigateur : le bouton (son écouteur), les menus et cases cochées */
function fakePane(vals) {
    const btn = {disabled: false, h: null, addEventListener(type, f) { this.h = f; }}, msg = {textContent: '', innerHTML: '', isConnected: true, querySelector: () => null};
    return {btn, msg, querySelector(sel) {
        if (/data-(gn|dm)-go/.test(sel)) return btn; if (/data-(gn|dm)-msg/.test(sel)) return msg;
        const m = sel.match(/data-(?:gn|dm)="(\w+)"/); if (m) return {value: vals[m[1]] ?? ''};
        return null; },
    querySelectorAll(sel) { return /data-gn-type/.test(sel) ? (vals.types || []).map(v => ({value: v})) : []; }};
}
/** clique « Prendre » dans le panneau propre d'un type, avec ces données en plus (le bloc commun : moreDates) */
async function take(kind, spec, vals, extra) {
    const pane = fakePane(vals), io = {got: null, spec: () => J(spec), apply: s => { io.got = s; }, set: s => { io.got = s; }};
    const keep = O.moreDates; O.moreDates = async k => { assert.equal(k, kind); return J(extra); };
    try { K(kind).fromApp.bind(pane, io); await pane.btn.h(); } finally { O.moreDates = keep; }
    assert.ok(io.got, kind + ' : appliqué (' + pane.msg.textContent + ')');
    return io.got;
}
const DEATHS = {what: 'deaths', name: 'Décès', color: '#e15759', dates: [['1850-05-07', 3], ['1851-05-08', 2], ['1852-06-00', 1], ['1853-00-00', 4], ['1910-01-02', 1]], noDate: 0};
const MARR = {what: 'marriages', name: 'Mariages', color: '#59a14f', dates: [['1850-05-07', 1], ['1875-11-20', 2]], noDate: 0};

(async () => {
    await t('les fichiers se chargent ; calendrier, spirale, crises, rose des mois : « ＋ Ajouter une donnée » (plus dans la liste des exemptés)', () => {
        assert.deepEqual(loadErr, []);
        for (const k of ['calendar', 'spiral', 'crises', 'monthrose']) {
            assert.equal(DS.multiOf(k).how, 'more', k); assert.ok(!DS.EXEMPT[k], k + ' : plus exempté'); assert.ok(DS.MORE_OWN.includes(k));
            assert.ok(O.CUSTOM[k].more, k + ' : le bloc commun de son panneau a « ＋ Ajouter une donnée »'); assert.ok(O.customFields(k).includes('more'));
            assert.equal(DS.autoCount(k), false, k + ' : pas un deuxième bloc « 🧮 Ou compter dans ma base » dans le même panneau');
        }
        assert.ok(!O.customFields('famois').includes('more'), 'les autres panneaux propres : inchangés');
        assert.deepEqual(J(O.keepQ({more: [{what: 'deaths', label: '', color: ''}]})), {more: [{what: 'deaths', label: '', color: ''}]}, 'la liste est gardée avec le diagramme (spec.dgq)');
        for (const k of ['dotmap', 'hexmap']) assert.equal(DS.multiOf(k).how, 'exempt', k + ' reste exempté');
    });

    await t('out=dates : une lecture par donnée, avec le groupe, les critères et la période du bloc commun', async () => {
        API.calls = []; API.reply = () => ({dates: [['1850-05-07', 2]], no_date: 1});
        const r = await O.dates('deaths', {pop: 'anc', root: 1, from: '1800', to: '1900'});
        assert.deepEqual(J(r.dates), [['1850-05-07', 2]]);
        const [a, p] = API.calls.pop(); assert.equal(a, 'diagram_app_count'); assert.equal(p.out, 'dates'); assert.equal(p.what, 'deaths'); assert.equal(p.dg_pop, 'anc'); assert.equal(String(p.dg_from), '1800');
        assert.deepEqual(J(O.dateParts('1850-05-07')), {y: 1850, m: 5, d: 7}); assert.deepEqual(J(O.dateParts('1853-00-00')), {y: 1853, m: 0, d: 0}); assert.equal(O.dateParts('mai 1850'), null);
        assert.deepEqual(J(await O.moreDates('calendar', null)), [], 'sans bloc ouvert : rien en plus');
        API.reply = null;
        assert.match(src('lib/diagram_appcount.php'), /\['', 'items', 'ids', 'count', 'dates'\]/); assert.match(src('lib/diagram_appcount.php'), /if \(\$c\['out'\] === 'dates'\)/);
    });

    await t('🗓 calendrier : la donnée en plus est une série (cases partagées en bandes, sa couleur, la légende) ; sans donnée en plus, comme avant', async () => {
        API.reply = (a, p) => (a === 'diagram_genea' ? {days: [['1850-05-07', 'birth', 2], ['1851-03-01', 'birth', 1]], total: 4, no_day: 1} : {});
        const s = await take('calendar', sample('calendar'), {types: ['birth'], scope: 'all'}, [DEATHS]);
        assert.equal(s.o.multi, 1); assert.deepEqual(J(s.series.map(x => x.name)), ['Naissances', 'Décès']); assert.equal(s.series[1].color, '#e15759');
        assert.equal(s.rows.filter(r => r.label === 'Décès').length, 3, 'seules les dates complètes (jour et mois)'); assert.ok(s.rows.filter(r => r.label === 'Naissances').length === 2);
        const svg = R.svg(s, 700);
        assert.match(svg, /class="dg-cal-split" data-dg-cal="2,3"/, '7 mai : 2 naissances et 3 décès dans la même case'); assert.match(svg, /data-dg-ser="1"/);
        assert.deepEqual(legendOf(svg).slice(0, 2), ['Naissances', 'Décès']); assert.match(svg, /fill="#e15759"/, 'la couleur choisie (légende)');
        const yr = R.svg({...s, o: {...s.o, layout: 'year', years: '1850'}}, 700); assert.match(yr, /class="dg-cal-split" data-dg-cal="2,3"/, 'aussi « une ligne par année »');
        const one = await take('calendar', s, {types: ['birth'], scope: 'all'}, []);
        assert.equal(one.series, undefined); assert.equal(one.o.multi, undefined, 'la donnée retirée : une seule série'); assert.doesNotMatch(R.svg(one, 700), /dg-cal-split/);
        API.reply = null;
    });

    await t('🌀 spirale : une piste de plus par donnée (pointillés, un point par année, plus gros quand plus nombreux), dans la légende', async () => {
        API.reply = (a, p) => (a === 'diagram_genea' ? {people: [{birth: '1820', death: '1880', name: 'Jean MAZAUD', gender: 'male'}, {birth: '1850', death: '1910', name: 'Marie DURAND', gender: 'female'}]} : {});
        const s = await take('spiral', sample('spiral'), {what: 'lives', types: ['birth'], scope: 'all'}, [DEATHS]);
        assert.equal(s.o.multi, 1); assert.equal(s.series[1].name, 'Décès');
        const pts = s.rows.filter(r => r.kind === 'Décès'); assert.deepEqual(pts.map(r => [r.start, r.value]), [['1850', '3'], ['1851', '2'], ['1852', '1'], ['1853', '4'], ['1910', '1']]);
        const svg = R.svg(s, 700);
        assert.match(svg, /class="dg-spiral-track" data-dg-ser="1"[^>]*stroke="#e15759"/); assert.equal((svg.match(/<g class="dg-spiral-ser" data-dg-ser="1">([\s\S]*?)<\/g>/)[1].match(/<circle /g) || []).length, 5);
        assert.ok(legendOf(svg).includes('Décès')); assert.ok(legendOf(svg).includes('Homme'), 'la légende d’avant reste');
        const old = sample('spiral'); assert.doesNotMatch(R.svg(old, 700), /dg-spiral-(track|ser)/);
        assert.equal(R.svg({...old, series: [{name: 'A'}, {name: 'Histoire'}]}, 700), R.svg(old, 700), 'des séries sans o.multi : rien ne change');
        API.reply = null;
    });

    await t('📉 crises : une courbe de plus par donnée (même regroupement par 5 ans, pointillés, légende, colonne dans Données)', async () => {
        API.reply = (a, p) => (a === 'diagram_more' ? {rows: [{year: '1850', births: 5, deaths: 2}, {year: '1855', births: 4, deaths: 3}, {year: '1910', births: 1, deaths: 1}], step: 5, crises: []} : {});
        const s = await take('crises', sample('crises'), {step: '5'}, [DEATHS, MARR]);
        assert.equal(s.o.multi, 1); assert.deepEqual(J(s.series.map(x => x.name)), ['Décès', 'Mariages']);
        assert.deepEqual(J(s.rows.map(r => [r.year, r.m0, r.m1])), [['1850', 10, 1], ['1855', 0, 0], ['1910', 1, 0]], 'comptées par 5 ans, comme les naissances et décès');
        const svg = R.svg(s, 700);
        assert.match(svg, /stroke="#e15759" stroke-width="2" stroke-dasharray="7 3"[^>]*data-dmo-line="more" data-dg-ser="0"/); assert.match(svg, /data-dmo-line="more" data-dg-ser="1"/);
        assert.deepEqual(legendOf(svg).slice(0, 4), ['Naissances', 'Décès', 'Décès', 'Mariages'], 'les deux courbes d’avant, puis les données en plus');
        const cols = K('crises').grids[0].cols.filter(c => !c.when || c.when(s)).map(c => c.k); assert.deepEqual(J(cols), ['year', 'births', 'deaths', 'm0', 'm1'], 'une colonne chacune dans Données');
        assert.deepEqual(J(K('crises').grids[0].cols.filter(c => !c.when || c.when(sample('crises'))).map(c => c.k)), ['year', 'births', 'deaths'], 'un ancien diagramme : les mêmes colonnes');
        const old = sample('crises'); assert.doesNotMatch(R.svg(old, 700), /data-dmo-line="more"/);
        const one = await take('crises', s, {step: '5'}, []); assert.equal(one.series, undefined); assert.equal(one.o.multi, undefined);
        API.reply = null;
    });

    await t('🌸 rose des mois : un pétale de plus par donnée (mois connus seulement), côte à côte, légende', async () => {
        const months = {birth: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]};
        API.reply = (a, p) => (a === 'diagram_genea' ? {types: ['birth'], months} : {});
        const s = await take('monthrose', sample('monthrose'), {types: ['birth'], scope: 'all'}, [DEATHS]);
        assert.deepEqual(J(s.series.map(x => x.name)), ['Naissances', 'Décès']); assert.equal(s.series[1].color, '#e15759');
        assert.deepEqual(J(s.rows.map(r => r.s1)), [1, 0, 0, 0, 5, 1, 0, 0, 0, 0, 0, 0], 'janvier 1, mai 3 + 2, juin 1 ; l’année seule ne compte pas');
        const svg = R.svg(s, 600); assert.match(svg, /Mai · Décès : 5/); assert.deepEqual(legendOf(svg), ['Naissances', 'Décès']);
        API.reply = null;
    });

    /* ── les cartes ── */
    const places = {1: ['Tulle', '19', 45.2694, 1.768, 'Corrèze'], 2: ['Naves', '19', 45.3118, 1.7521, 'Corrèze'], 3: ['Brive', '19', 45.159, 1.533, 'Corrèze']};
    const ITEMS = {p_men: [[1, 1, 1850], [2, 1, 1851], [3, 2, 1852]], p_women: [[4, 2, 1850], [5, 3, 1860], [6, 3, 1861], [7, 3, 1862]]};
    const people = {1: 'Jean MAZAUD', 2: 'Paul LACOMBE', 3: 'Louis DURAND', 4: 'Marie VALOMBRE', 5: 'Rose MAZAUD', 6: 'Anne DURAND', 7: 'Jeanne LACOMBE'};
    const mapReply = (a, p) => (a === 'diagram_app_count' && p.out === 'items' ? {items: (ITEMS[p.what] || []).map(([pid, pl, y]) => [pid, pl, y, null, 1]), places, people, counted: 3} : {});
    const withMore = (k, key, more = [{what: 'p_women', label: '', color: '#e15759'}]) => { const s = sample(k); s.rows = []; s.o = {...s.o, [key]: 'p_men', map: 'fr'}; s.mq = {more}; return s; };

    await t('▦ petites cartes : une petite carte par donnée (même cadrage), légende ; échelle commune ou une par carte ; sans donnée en plus, comme avant', async () => {
        API.reply = mapReply;
        const r = await K('smallmaps').resolve(withMore('smallmaps', 'what'));
        assert.equal(r.o.__multi, 2); assert.deepEqual(J(r.series.map(x => x.name)), [O.mLabel('p_men'), O.mLabel('p_women')]);
        assert.deepEqual(J(r.rows.map(x => x.ser)), [0, 0, 0, 1, 1, 1, 1]);
        const svg = R.svg(r, 800);
        assert.deepEqual([...svg.matchAll(/data-cq3-key="(ser\d)" [^>]*data-cq3-n="(\d+)"/g)].map(m => [m[1], m[2]]), [['ser0', '3'], ['ser1', '4']], 'une carte par donnée');
        assert.deepEqual(legendOf(svg), [O.mLabel('p_men'), O.mLabel('p_women')]); assert.match(svg, /fill="#e15759" fill-opacity="\.62"/, 'les ronds de la donnée B : sa couleur');
        const each = R.svg({...r, o: {...r.o, mScale: 'each'}}, 800); assert.match(each, /\(max\. \d+\)/, 'une échelle par carte : dite au-dessus de chaque carte');
        const dep = R.svg({...r, o: {...r.o, draw: 'deps', mScale: 'each'}}, 800); assert.match(dep, /Classes propres à chaque carte/);
        const opt = K('smallmaps').options.find(o => o.k === 'mScale'); assert.ok(opt.when(withMore('smallmaps', 'what')) && !opt.when(sample('smallmaps')), '« échelle » : seulement avec des données en plus');
        const r1 = await K('smallmaps').resolve(withMore('smallmaps', 'what', [])); assert.equal(r1.o.__multi, undefined); assert.equal(r1.series, undefined); assert.doesNotMatch(R.svg(r1, 800), /data-cq3-key="ser/);
        API.reply = null;
    });

    await t('▦ petits graphiques : une barre par donnée sur chaque lieu (ses couleurs, la légende)', async () => {
        API.reply = mapReply;
        const r = await K('minichartmap').resolve(withMore('minichartmap', 'mesure'));
        const svg = R.svg({...r, o: {...r.o, minN: 0}}, 800);
        const vals = Object.fromEntries([...svg.matchAll(/data-p7-place="([^"]+)" [^>]*data-p7-vals="([^"]+)"/g)].map(m => [m[1], m[2]]));
        assert.equal(vals.Tulle, '2,0'); assert.equal(vals.Naves, '1,1'); assert.equal(vals.Brive, '0,3');
        assert.match(svg, /class="p7-bar"[^>]*fill="#e15759"/, 'la barre B : sa couleur'); assert.deepEqual(legendOf(svg), [O.mLabel('p_men'), O.mLabel('p_women')]);
        API.reply = null;
    });

    await t('⁘ semis de points : une couleur par donnée (légende) ; « Donnée montrée » gardée pour les autres cartes, pas pour celles-ci', async () => {
        API.reply = mapReply;
        const r = await K('dotdensity').resolve({...withMore('dotdensity', 'mesure'), o: {...withMore('dotdensity', 'mesure').o, unit: 1}});
        const svg = R.svg(r, 800);
        assert.match(svg, /fill="#e15759" fill-opacity="\.9"/); assert.match(svg, /fill="#4e79a7" fill-opacity="\.9"/);
        assert.deepEqual(legendOf(svg).slice(1), [O.mLabel('p_men'), O.mLabel('p_women')]);
        for (const k of ['smallmaps', 'minichartmap', 'dotdensity']) assert.ok(O.MAP_ALL.has(k), k);
        for (const k of ['tilegrid', 'spikemap', 'choropleth', 'dotmap', 'hexmap']) assert.ok(!O.MAP_ALL.has(k), k);
        assert.match(src('assets/js/heritage-diagram-options.js'), /isPicked\(cur\) && !MAP_ALL\.has\(kind\) \? mapMoreNames/, 'pas de « Donnée montrée » quand tout est dessiné');
        const tg = await K('tilegrid').resolve({kind: 'tilegrid', o: {what: 'p_men', mShow: 1}, mq: {more: [{what: 'p_women'}]}, rows: []});
        assert.equal(tg.rows.length, 4, 'la grille : « Donnée montrée » = B, comme avant'); assert.equal(tg.o.__multi, undefined);
        API.reply = null;
    });

    await t('anciens diagrammes : chaque exemple des types touchés se dessine comme avant (une seule série)', () => {
        for (const k of ['calendar', 'spiral', 'crises', 'monthrose', 'smallmaps', 'minichartmap', 'dotdensity']) {
            const s = sample(k), a = R.svg(J(s), 700);
            assert.doesNotMatch(a, /dg-cal-split|dg-spiral-(track|ser)|data-dmo-line="more"|data-cq3-key="ser/, k);
            // des séries sans le drapeau (un type changé en un autre, par exemple) : rien ne bouge
            if (!['monthrose'].includes(k)) assert.equal(norm(R.svg({...J(s), series: [{name: 'A'}, {name: 'B'}]}, 700)), norm(a), k + ' : même dessin');
        }
    });

    await t('⚙️ Personnaliser + : couleurs fixées par nom, hachures, ordre de la légende — aussi pour les séries neuves', async () => {
        const cal = {kind: 'calendar', o: {multi: 1}, series: [{name: 'Naissances'}, {name: 'Décès', color: '#e15759'}], rows: [{date: '7 mai 1850', value: '2', label: 'Naissances'}, {date: '7 mai 1850', value: '3', label: 'Décès'}]};
        STORE.set('genealogie-diagram-couleurs-noms', JSON.stringify({'Décès': '#123456'}));
        try { assert.match(R.svg(J(cal), 700), /fill="#123456"/, 'calendrier : la couleur fixée pour « Décès »');
            API.reply = mapReply; const r = await K('dotdensity').resolve({...withMore('dotdensity', 'mesure', [{what: 'p_women', label: 'Décès'}]), o: {...withMore('dotdensity', 'mesure').o, unit: 1}}); API.reply = null;
            assert.match(R.svg(r, 800), /fill="#123456" fill-opacity="\.9"/, 'semis de points : la couleur fixée pour la donnée « Décès »'); }
        finally { STORE.delete('genealogie-diagram-couleurs-noms'); }
        const h = R.svg({...J(cal), o: {multi: 1, pp: {hatch: true}}}, 700); assert.match(h, /<pattern id="dgpph\d+pt\d"/, 'hachures'); assert.match(h, /fill="url\(#dgpph/);
        assert.deepEqual(legendOf(R.svg({...J(cal), o: {multi: 1, pp: {legO: 'rev'}}}, 700)).slice(-2), ['Décès', 'Naissances'], 'ordre inversé');
        const az = legendOf(R.svg({...J(cal), series: [{name: 'Naissances'}, {name: 'Baptêmes'}], rows: [{date: '7 mai 1850', label: 'Baptêmes'}], o: {multi: 1, pp: {legO: 'az'}}}, 700));
        assert.deepEqual(az.slice(0, 2), ['Baptêmes', 'Naissances'], 'ordre alphabétique de la légende');
    });

    await t('textes neufs : assets/i18n/src/diagrammes-series-plus.tsv (8 langues) et en.json', () => {
        const tsv = src('assets/i18n/src/diagrammes-series-plus.tsv'), lines = tsv.trim().split('\n');
        assert.equal(lines[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        lines.slice(1).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const en = JSON.parse(src('assets/i18n/en.json'));
        for (const s of ['Une bande par donnée, plus foncée quand plus nombreuse', 'Calendrier, une bande par donnée : {list}.', 'Donnée en plus B', 'Plusieurs données : échelle des petites cartes', 'Une par carte (voir chaque forme)',
            'Classes propres à chaque carte (de pâle à foncé)', 'Petites cartes, une par donnée : {list}.', 'max. {n}', 'Chaque donnée ajoutée a sa couleur de points, dans la légende.']) {
            assert.ok(lines.some(l => l.split(' ¦ ')[0] === s), s + ' dans le TSV'); assert.ok(en[s], s + ' dans en.json'); }
    });

    console.log(`\n${passed} ✓, ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
