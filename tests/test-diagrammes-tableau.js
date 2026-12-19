'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Diagrammes « tableau » (assets/js/heritage-diagram-tableau.js, lib/diagram_tableau.php ; maquette docs/design/diagrammes-tableau.html) :
 *    ⬡ le cercle en alvéoles (voronoinest), 🏁 le classement strié (stripedrank), 🎄 forme et chute (shapefall), 🌀 la spirale au jour / à la
 *    semaine / à l'an et en points (heritage-diagram-genea.js → ext.diagramSpiralCycle), 🧩 l'affiche de données (ext.dataPoster, atelier).
 *     node tests/test-diagrammes-tableau.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_TABLEAU=21062)
 *  1. Bac à sable : les sortes, les exemples aux noms inventés, dessinés à 900 et 390 px avec chaque réglage sans NaN ; vide et textes piégés ;
 *     les aires des alvéoles ; les angles de la spirale (jour de l'année, heure) ; 25 lignes au plus ; les cases qui font le total ; 3 000 au plus ;
 *     textes traduits (7 langues) ; index.php, la route, lecture seule, rien en ligne.
 *  2. Navigateur (PHP + Playwright) avec une petite base (dates au jour près, Noëls, photos datées, séances chronométrées, un vivant, une fiche
 *     confidentielle) à 1440 px, 390 px et 390 px sombre : chaque sorte dans l'éditeur ; « Depuis l'app » ; l'API (jamais un vivant ni une fiche
 *     confidentielle ; un GET n'écrit rien) ; l'affiche d'un sujet (4 chiffres clés, 3 cadres liés) ; « Je compose moi-même » en grille de 4 (2
 *     diagrammes enregistrés + chiffres clés + texte) ; les données changent → chiffres, titre et diagrammes suivent, aussi dans l'atelier ;
 *     🎞 « ⛓ Suit les données » ; l'assistant (cases ajoutées, retirées, échangées) ; l'affiche vivante ; mode consultation 🔒 ; 390 px sans
 *     défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js',
    'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js',
    'heritage-diagram-lot17.js', 'heritage-diagram-pousses.js', 'heritage-diagram-plus40b.js', 'heritage-diagram-tableau.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, TB = ext.diagramTableau, AS = ext.diagramAssistant;
const KINDS = TB.KINDS;
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const attrs = (svg, name) => [...svg.matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map(m => m[1]);
const SPIRAL = { kind: 'spiral', rows: [{ start: '1852-01-01', label: 'Jean MAZAUD', value: '2' }, { start: '1852-12-31', label: 'Anne LACOMBE', value: '9' }, { start: '1852-07-03', label: 'Paul DURAND', value: '4' }, { start: '1851-05-07', label: 'Rose VALOMBRE', value: '1' }], o: { turn: 'year', mode: 'points' } };

async function sandbox() {
    await t('les 3 nouvelles sortes : icône, groupe, aide, tableau, réglages simples puis « ⚙️ Réglages avancés », exemple, « Depuis l’app », ✏ vectoriel ; la mosaïque à un niveau reste « voronoitree »', () => {
        assert.deepEqual(J(KINDS), ['voronoinest', 'stripedrank', 'shapefall']);
        assert.ok(R.KINDS.voronoitree, 'la mosaïque existante n’est pas remplacée');
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function'); assert.equal(typeof K.afterDraw, 'function', k + ' : 📐 atelier');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k);
            assert.ok(K.options.length >= 3, k);
            const adv = K.options.findIndex(o => /Réglages avancés/.test(o.label || '') || o.type === 'adv' || o.k === 'adv');
            assert.ok(adv > 0, k + ' : réglages simples d’abord, puis « ⚙️ Réglages avancés »');
            assert.ok(K.options.filter(o => o.type === 'html').length >= 2, k + ' : une ligne ✓ / ✗ par réglage');
            const cols = K.options.filter(o => /Color$/.test(o.k)); assert.ok(cols.length >= 1 && cols.every(o => o.type === 'color'), k + ' : les couleurs passent par le choix de couleur');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 3 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Depuis l’app » avec l’exemple');
            assert.ok(K.vector, k);
        }
        assert.ok(R.KINDS.spiral.app && R.KINDS.spiral.app.sources.some(s => s[0] === 'photos') && R.KINDS.spiral.app.sources.some(s => s[0] === 'work'), '🌀 spirale : naissances, photos, séances');
        const turn = R.KINDS.spiral.options.find(o => o.k === 'turn'); for (const v of ['year', 'week', 'day']) assert.ok(turn.choices.some(c => c[0] === v), 'tour ' + v);
        assert.ok(R.KINDS.spiral.options.some(o => o.k === 'mode' && o.choices.some(c => c[0] === 'points')));
        assert.ok(R.KINDS.spiral.options.filter(o => /Color$/.test(o.k)).every(o => o.type === 'color'));
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE)', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w) && !/^X[XVI]+E?$/.test(w));
            assert.deepEqual(caps, [], k); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN (et la spirale avec ses nouveaux tours)', () => {
        const all = [...KINDS.map(sampleOf), SPIRAL, { ...J(SPIRAL), o: { turn: 'week', mode: 'points' } }, { ...J(SPIRAL), o: { turn: 'day' } }];
        for (const s of all) for (const W of [900, 390]) {
            const k = s.kind, svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${k} ${W}`);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] > 0 && +vb[1] <= W + 1 && +vb[2] > 0, `${k} ${W}`);
            for (const o of R.KINDS[k].options) {
                if (o.type === 'html') continue;
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${o.k}=${v}`); }
            }
        }
    });
    await t('vide, lignes abîmées, réglages absurdes : un message honnête, jamais d’erreur', () => {
        for (const k of [...KINDS, 'spiral']) for (const W of [390, 900]) {
            const e = R.svg({ kind: k, o: k === 'spiral' ? { turn: 'year' } : {} }, W); assert.doesNotMatch(e, /Dessin impossible|NaN/); assert.match(e, /Ajoute|Pas encore/, k + ' vide');
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '', value: 'x', start: '31/02/1850', year: 'zzz', units: 'a b', group: '' }], o: { turn: 'day', mode: 'points' } },
                { kind: k, ...sampleOf(k === 'spiral' ? 'voronoinest' : k), kind2: 0, o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                assert.doesNotMatch(R.svg({ ...spec, kind: k }, W), /Dessin impossible|NaN/, `${k} ${W}`);
            }
        }
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const k of KINDS) {
            const s = sampleOf(k); s.rows.forEach((r, i) => { for (const c of ['name', 'label', 'group', 'sub', 'cat', 'dates']) if (c in r) r[c] = TRAP + i; });
            s.o = { ...s.o, ...Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices && o.type !== 'html').map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            assert.doesNotMatch(R.svg(s, 700), /<img|<script|onerror="|javascript:/, k);
        }
    });
    await t('⬡ alvéoles : l’aire de chaque alvéole suit sa valeur (à 15 % près), groupes à bords épais, cercle / carré / hexagone', () => {
        for (const shape of ['circle', 'square', 'hexagon']) {
            const s = sampleOf('voronoinest'); s.o.shape = shape; const svg = R.svg(s, 800);
            const leaves = attrs(svg, 'data-vn-leaf'), area = attrs(svg, 'data-area').map(Number), tgt = attrs(svg, 'data-target').map(Number);
            assert.equal(leaves.length, s.rows.length, shape); assert.equal(area.length, tgt.length);
            area.forEach((a, i) => assert.ok(Math.abs(a / tgt[i] - 1) < .15, `${shape} alvéole ${i} : ${a} pour ${tgt[i]}`));
            assert.match(svg, /stroke-width="[3-9](\.\d+)?"/, 'des bords épais entre groupes');
        }
        const n = TB.nestOf({ rows: [{ group: 'A', sub: 'a', name: 'x', value: '3' }, { group: 'A', sub: 'b', name: 'y', value: '1' }, { group: 'B', name: 'z', value: '4' }] });
        assert.ok(n.n === 3 || n.leaves?.length === 3 || JSON.stringify(n).includes('"z"'), 'trois niveaux lus');
    });
    await t('🌀 spirale : un tour par an (jour de l’année, année bissextile), par jour (heure) ; points ★ au-dessus du seuil', () => {
        const svg = R.svg(SPIRAL, 800); assert.match(svg, /data-sp-turn="year"/);
        const doy = attrs(svg, 'data-sp-doy').map(Number), ang = attrs(svg, 'data-sp-ang').map(Number);
        assert.deepEqual(doy.slice(0, 3), [1, 366, 185]); assert.deepEqual(ang.slice(0, 2), [0, 359]); assert.ok(Math.abs(ang[2] - 181) <= 1); assert.ok(Math.abs(ang[3] - 124.3) < .5, String(ang[3]));
        const day = R.svg({ kind: 'spiral', rows: [{ start: '1925-05-07 06:00' }, { start: '1925-05-07 18:30' }], o: { turn: 'day' } }, 800);
        assert.deepEqual(attrs(day, 'data-sp-ang').map(Number), [90, 277.5]);
        const st = J(SPIRAL); st.o.star = '5'; assert.match(R.svg(st, 800), /★/);
        assert.equal(R.svg({ ...J(SPIRAL), o: { turn: 'decade' } }, 800).includes('data-sp-turn="year"'), false, 'l’ancienne spirale reste la même');
    });
    await t('🏁 classement strié : une ligne et une rayure par unité ; 25 lignes au plus, dit ; la moyenne en point rouge', () => {
        const s = sampleOf('stripedrank'), svg = R.svg(s, 900);
        assert.equal(attrs(svg, 'data-sr-row').length, s.rows.length);
        assert.deepEqual(attrs(svg, 'data-sr-stripes').map(Number), s.rows.map(r => r.units.trim().split(/\s+/).length).sort((a, b) => b - a));
        assert.equal(attrs(svg, 'data-sr-mean').length, s.rows.length); assert.ok(/<circle data-sr-mean="[^"]*"[^>]*fill="#e02020"/.test(svg), 'la moyenne en point rouge');
        const many = { kind: 'stripedrank', rows: Array.from({ length: 40 }, (_, i) => ({ name: 'Jean MAZAUD ' + i, value: String(100 - i), units: '1 2 3', right: '20 30' })) };
        const ms = R.svg(many, 900); assert.equal(attrs(ms, 'data-sr-row').length, TB.SR_MAX); assert.equal(TB.SR_MAX, 25); assert.match(ms, /25 premières lignes sur 40/);
    });
    await t('🎄 forme et chute : les cases font le total ; chaque forme ; 3 000 unités au plus, dit', () => {
        for (const shape of ['sapin', 'arbre', 'coeur', 'maison', 'silhouette', 'custom']) {
            const s = sampleOf('shapefall'); s.o.shape = shape; if (shape === 'custom') s.o.path = 'M 0 0 L 10 0 L 5 10 Z'; const svg = R.svg(s, 800);
            const bins = [...svg.matchAll(/data-sf-bin="[^"]*"[^>]*?data-n="(\d+)"/g)].map(m => +m[1]);
            assert.ok(bins.length >= 2, shape); assert.equal(bins.reduce((a, b) => a + b, 0), s.rows.length, shape + ' : le total');
            assert.equal(attrs(svg, 'data-sf-unit').length, s.rows.length, shape);
        }
        const big = { kind: 'shapefall', rows: Array.from({ length: 3200 }, (_, i) => ({ label: 'U' + i, year: String(1700 + i % 200), cat: String(i % 4) })) };
        const bs = R.svg(big, 800), bins = [...bs.matchAll(/data-sf-bin="[^"]*"[^>]*?data-n="(\d+)"/g)].map(m => +m[1]);
        assert.equal(bins.reduce((a, b) => a + b, 0), TB.SF_MAX); assert.match(bs, /3200 unités : les 3000 premières/);
    });
    await t('« Je veux représenter… » propose les nouvelles sortes', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind] of [['le cercle en alvéoles', 'voronoinest'], ['un classement strié', 'stripedrank'], ['forme et chute', 'shapefall']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
    });
    await t('🧩 affiche : sujets, 6 mises en page (une ligne ✓ / ✗ chacune), chiffres clés en recettes', () => {
        const P = ext.dataPoster;
        assert.deepEqual(Object.keys(P.SUBJECTS), ['hivers', 'vies', 'mariages', 'noel', 'mine']);
        assert.deepEqual(Object.keys(P.LAYOUTS), ['big2', 'side2', 'col3', 'grid4', 'big4', 'free']);
        for (const [k, L] of Object.entries(P.LAYOUTS)) { assert.equal(L.pc.length, 2, k); if (L.n) assert.equal(L.boxes.length, L.n, k); }
        for (const [k, S] of Object.entries(P.SUBJECTS)) { assert.equal(S.kpis.length, 4, k); S.kpis.forEach(x => assert.ok(P.KPIS[x], k + ' ' + x)); if (S.dgs) { assert.equal(S.dgs.length, 3); S.dgs.forEach(d => assert.ok(R.KINDS[d.kind].app.sources.some(s => s[0] === d.tree), k + ' ' + d.kind + ':' + d.tree)); } }
        const F = { rows: [['b', 1850, 1, 3], ['b', 1851, 12, 25], ['b', 1852, 7, 1], ['b', 1853, 2, 9], ['m', 1870, 6, 1], ['d', 1900, 12, 24]], lives: [[1850, 80], [1851, 60]], k: { persons: 10, families: 3, places: 2, sources: 1, surnames: 2, first: 1800, last: 1950 } };
        for (const [k, K] of Object.entries(P.KPIS)) assert.doesNotMatch(String(K.f(F)), /NaN|undefined/, k);
        assert.equal(P.KPIS.winterPct.f(F), '75 %'); assert.equal(P.KPIS.xmasB.f(F), '1'); assert.equal(P.KPIS.maxLife.f(F), '80');
        for (const k of Object.keys(P.TITLES)) { assert.doesNotMatch(P.TITLES[k](F), /NaN|undefined|\{/, k); assert.doesNotMatch(P.TITLES[k]({ rows: [], lives: [], k: {} }), /NaN|undefined|\{/, k + ' vide'); }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, réglages, exemples, messages, affiche', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.multiWhy].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => seen.add(c.label)); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); } }
            R.KINDS.spiral.app.sources.forEach(s => seen.add(s[1])); R.svg(SPIRAL, 800);
            const P = ext.dataPoster; Object.values(P.SUBJECTS).forEach(s => { seen.add(s.label); seen.add(s.next); }); Object.values(P.LAYOUTS).forEach(l => { seen.add(l.label); l.pc.forEach(x => seen.add(x)); }); Object.values(P.KPIS).forEach(k => seen.add(k.label));
        } finally { sb.window.LCNDA_I18N = old; }
        for (const m of src('assets/js/heritage-diagram-tableau.js').matchAll(/\bi18n\('([^']+)'/g)) seen.add(m[1]);
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)(?: \(\d\))?$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s) && !s.includes('|'));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); assert.deepEqual(miss, [], l); }
    });
    await t('index.php charge le fichier ; la route ; lecture seule ; rien en ligne ; ni confirm, ni « Personne #id »', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-diagram-tableau\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-tableau.js') > idx.indexOf('heritage-diagram-plus40b.js') && idx.indexOf('heritage-diagram-tableau.js') > idx.indexOf('heritage-diagram-pousses.js'));
        assert.match(src('api.php'), /'diagram_tableau' =>/);
        const php = src('lib/diagram_tableau.php'); assert.match(php, /df_hidden_people/); assert.doesNotMatch(php, /https?:\/\//);
        assert.doesNotMatch(php, /CREATE TABLE|INSERT INTO|UPDATE |DELETE FROM|ALTER TABLE|REPLACE INTO/i, 'lecture seule');
        const js = src('assets/js/heritage-diagram-tableau.js'); assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/);
        assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/); assert.doesNotMatch(js, /Personne #|'#' \+/); assert.match(js, /is-kiosk/); assert.match(js, /openPersonById/);
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-tableau.tsv')));
        const faq = src('assets/js/heritage-more.js'); assert.match(faq, /cercle en alvéoles/); assert.match(faq, /affiche de données/); assert.match(faq, /Suit les données/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-tableau-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // la famille : 3 générations aux dates au jour près (des Noëls), des mariages, des photos datées, des séances chronométrées ;
    // un vivant (Zéphirin) et une fiche confidentielle (Ursule), avec photos, séances et Noëls, qui ne doivent jamais sortir
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; require_once 'lib/photomaps.php'; require_once 'lib/enquete_blocs.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44, 'Cantal', 'Auvergne', 'France'], ['Murat', 45.11, 2.87, 'Cantal', 'Auvergne', 'France'], ['Lyon', 45.76, 4.84, 'Rhône', 'Rhône-Alpes', 'France']] as $x) {
  $pdo->prepare('INSERT INTO places(name,latitude,longitude,county,state,country) VALUES(?,?,?,?,?,?)')->execute($x); $pl[] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$occ = (int) $pdo->query("SELECT id FROM event_types WHERE slug IN ('occupation','profession') LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO sources(title) VALUES('Registre BMS de Murat'),('Acte de Zéphirin'),('Recensement de 1846'),('Acte notarié chez maître Bory')");
$pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id,quality) VALUES(3,'person',2,'2'),(4,'person',4,'1'),(4,'person',5,'1')");
$sl = $pdo->prepare("INSERT INTO source_links(source_record_id,entity_type,entity_id,quality) VALUES(?,'person',?,'2')");
$person = function ($id, $f, $l, $g, $b, $d, $st = 'deceased', $priv = 0) use ($ins, $ev, $t, $pl, $occ, $sl) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $id === 1 ? 1 : 0]);
  $ev->execute(['person', $id, $t('BIRT'), $b, (int) substr($b, 0, 4), $pl[$id % 3]]);
  if ($d) $ev->execute(['person', $id, $t('DEAT'), $d, (int) substr($d, 0, 4), $pl[($id + 1) % 3]]);
  if ($occ) $ev->execute(['person', $id, $occ, null, null, null]);
  $sl->execute([$id === 20 ? 2 : 1, $id]); };
$person(1, 'Paul', 'MAZAUD', 'male', '1890-12-25', '1960-03-02');
$person(2, 'Jean', 'MAZAUD', 'male', '1860-01-14', '1941-02-03'); $person(3, 'Anne', 'LACOMBE', 'female', '1863-02-20', '1950-12-24');
$person(4, 'Pierre', 'MAZAUD', 'male', '1830-07-08', '1899-08-01'); $person(5, 'Marie', 'DURAND', 'female', '1832-12-02', '1920-01-06');
$person(6, 'Louis', 'LACOMBE', 'male', '1835-05-17', '1880-10-10'); $person(7, 'Rose', 'VALOMBRE', 'female', '1838-01-30', '1931-11-30');
$person(8, 'Jeanne', 'MAZAUD', 'female', '1862-06-11', '1863-01-04'); $person(9, 'Antoine', 'MAZAUD', 'male', '1865-12-26', '1949-04-19');
$person(20, 'Zéphirin', 'DURAND', 'male', '1995-12-25', null, 'living');
$person(21, 'Ursule', 'VALOMBRE', 'female', '1856-12-24', '1999-12-25', 'deceased', 1);
$fam = function ($a, $b, $d, $kids) use ($pdo, $t) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text) VALUES('family',?,?,?,?)")->execute([$f, $t('MARR'), (int) substr($d, 0, 4), $d]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
$fam(2, 3, '1888-06-15', [1]); $fam(4, 5, '1858-11-20', [2, 8, 9]); $fam(6, 7, '1860-02-10', [3]); $fam(1, 21, '1912-12-24', [20]);
$img = function ($name, $rgb) { $im = imagecreatetruecolor(40, 30); imagefill($im, 0, 0, imagecolorallocate($im, ...$rgb)); imagepng($im, MEDIA_DIR . '/' . $name); imagedestroy($im); };
$med = $pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES(?,'image',?)"); $ml = $pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)");
photomaps_ensure($pdo); $geo = $pdo->prepare('INSERT INTO photo_media_geo(media_id,taken_at) VALUES(?,?)');
foreach ([['Noces', 'noces.png', [190, 150, 90], 1, '1912-12-24 14:30:00'], ['Zéphirin au ski', 'zeph.png', [10, 200, 10], 20, '2001-02-03 03:15:00'], ['Ursule', 'ursule.png', [200, 10, 200], 21, '1930-05-05 04:45:00']] as [$ti, $fn, $rgb, $who, $at]) {
  $img($fn, $rgb); $med->execute([$ti, $fn]); $m = (int) $pdo->lastInsertId(); $ml->execute([$m, $who]); $geo->execute([$m, $at]); }
$pdo->prepare("UPDATE persons SET portrait_media_id=(SELECT id FROM media WHERE filename='ursule.png') WHERE id=21")->execute();
$pdo->prepare("INSERT INTO investigations(person_id,title) VALUES(2,'Où est né Jean ?'),(20,'Enquête sur Zéphirin')")->execute();
enqb_time_ensure($pdo); $tl = $pdo->prepare('INSERT INTO investigation_time_log(investigation_id,started,seconds) VALUES(?,?,?)');
$tl->execute([1, '2024-03-02 21:10:00', 1800]); $tl->execute([2, '2024-03-03 05:20:00', 600]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_TABLEAU) || 21062, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_TABLEAU=…)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const SECRET = /Ursule|Zéphirin|Astronaute|#0ac80a|#c80ac8|1995|1999-12-25|03:15|04:45|05:20/i;
    const dbHash = () => ['genealogy.sqlite', 'genealogy.sqlite-wal'].map(f => { try { return crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex'); } catch (_) { return '-'; } }).join(':');
    const ALL_WHAT = [['spiral', { src: 'births' }], ['spiral', { src: 'marriages' }], ['spiral', { src: 'events' }], ['spiral', { src: 'photos' }], ['spiral', { src: 'work' }],
        ['sr', { preset: 'longest' }], ['sr', { preset: 'prolific' }], ['sr', { preset: 'documented' }], ['sr', { preset: 'longest', photos: '0' }],
        ['sf', { src: 'ancestors' }], ['sf', { src: 'marriages' }], ['sf', { src: 'births' }], ['sf', { src: 'noel' }],
        ['vt', { src: 'names' }], ['vt', { src: 'trades' }], ['vt', { src: 'places' }], ['vt', { src: 'sources' }], ['dates', {}], ['kpis', {}]];
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery, .ly-editor, .ly-overlay').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        const apiAll = p => p.evaluate(async list => { const A = window.LCNDA_APP.api, out = {}; for (const [w, q] of list) out[w + ':' + JSON.stringify(q)] = await A('diagram_tableau', { what: w, ...q }).catch(e => ({ err: String(e.message || e) })); return out; }, ALL_WHAT);
        const fillAll = p => p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
            for (const k of kinds) for (const [key] of R.KINDS[k].app.sources) { if (key === 'ex') continue;
                try { const s = await R.KINDS[k].app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 600); out[k + ':' + key] = { ok: true, n: (s.rows || []).length, txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg), live: s.live }; }
                catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } }
            return out; }, [...KINDS, 'spiral']);
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true }],
            ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' }]]) {
            const ctx = await browser.newContext({ deviceScaleFactor: 1, acceptDownloads: true, ...opts }), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.dataPoster && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.layoutKit, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { kind, ...spec } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            for (const k of [...KINDS, 'spiral']) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « Depuis l’app », 📐 atelier (${label})`, async () => {
                await open(k, k === 'spiral' ? J(SPIRAL) : null);
                assert.doesNotMatch(await p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML), /Dessin impossible|NaN/);
                assert.ok(await p.$$eval('.h-dg-dlg [data-dtab-layout], .h-dg-dlg [data-p7-layout], .h-dg-dlg [data-l18c-layout], .h-dg-dlg [data-l18b-layout]', l => l.length) >= 1, '📐 Améliorer dans l’atelier');
                await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                if (k !== 'spiral') assert.ok(await p.$$eval('.h-dg-dlg .dtab-pc', l => l.length) >= 1, 'les lignes ✓ / ✗');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                if (k === 'spiral') { // la spirale garde son onglet « Depuis l'app » (heritage-diagram-genea.js), avec les trois nouveaux départs
                    await p.waitForSelector('dialog[open] .h-dg-side [data-gn="what"]');
                    const vals = await p.$$eval('dialog[open] .h-dg-side [data-gn="what"] option', l => l.map(o => o.value)); for (const v of ['doy', 'photohour', 'workhour']) assert.ok(vals.includes(v), v);
                } else { await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 3); }
                await noSide('départ');
            });
            if (full) await t(`navigateur : « Depuis l’app » — chaque départ remplit, sans vivant ni fiche confidentielle (${label})`, async () => {
                const res = await fillAll(p);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key); assert.ok(!r.nan, key); assert.doesNotMatch(r.txt, SECRET, key); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                for (const key of ['voronoinest:names', 'voronoinest:places', 'voronoinest:sources', 'stripedrank:longest', 'stripedrank:prolific', 'stripedrank:documented', 'shapefall:ancestors', 'shapefall:marriages', 'shapefall:births', 'shapefall:noel', 'spiral:births', 'spiral:events', 'spiral:photos', 'spiral:work'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                assert.equal(res['spiral:photos'].n, 1, 'une photo de la famille (pas celles du vivant ni de la fiche confidentielle)'); assert.match(res['spiral:photos'].txt, /14:30/);
                assert.equal(res['spiral:work'].n, 1, 'une séance (pas celle de l’enquête du vivant)');
                assert.match(res['stripedrank:longest'].txt, /Rose VALOMBRE/); assert.match(res['shapefall:noel'].txt, /Paul MAZAUD/);
            });
            if (full) await t(`navigateur : l’API — jamais un vivant ni une fiche confidentielle ; donnée inconnue refusée ; un GET n’écrit rien (${label})`, async () => {
                await p.waitForTimeout(800); const h0 = dbHash();
                const api = await apiAll(p); const h1 = dbHash();
                for (const [k, v] of Object.entries(api)) { assert.ok(!v.err, k + ' ' + v.err); assert.doesNotMatch(JSON.stringify(v), SECRET, k); }
                assert.equal(h0, h1, 'la base n’a pas changé');
                const bad = await p.evaluate(() => window.LCNDA_APP.api('diagram_tableau', { what: 'zzz' }).then(() => '', e => String(e.message || e))); assert.ok(bad);
                const again = await p.evaluate(() => window.LCNDA_APP.api('diagram_tableau', { what: 'kpis' })); assert.deepEqual(again, api['kpis:{}']);
                assert.equal(api['kpis:{}'].persons, 9, '9 personnes montrables');
            });
            let saved = [];
            if (full) await t(`navigateur : 🧩 un sujet tout prêt — phrase-titre, 4 chiffres clés, 3 cadres LIÉS (enregistrés, live.tree), « Et ensuite ? », source (${label})`, async () => {
                const r = await p.evaluate(async () => { const P = window.LCNDA_EXT.dataPoster, I = window.LCNDA_EXT.diagramsInternals;
                    const plan = await P.planFromSubject('hivers', { look: 'dark' }); const out = await P.buildDoc(plan); const items = out.doc.pages[0].items;
                    const ids = plan.slots.filter(s => s.type === 'saved').map(s => s.id), specs = []; for (const id of ids) { const d = await I.get(id); specs.push(I.specOf(d)); }
                    return { linked: out.linked, frozen: out.frozen, ids, specs, kpi: items.filter(i => i.dyn?.part === 'kpi').map(i => i.html), title: items.find(i => i.dyn?.part === 'title')?.html, source: items.find(i => i.dyn?.part === 'source')?.html,
                        frames: items.filter(i => i.type === 'frame').map(i => ({ id: i.diagramId, name: i.name })), next: items.some(i => /Et ensuite/.test(i.html || '')), html: JSON.stringify(items), paper: out.doc.page?.paper, theme: JSON.stringify(out.doc.theme || out.doc.styles || '') }; });
                assert.equal(r.linked, 3); assert.equal(r.frozen, 0); assert.equal(r.ids.length, 3); saved = r.ids;
                assert.equal(r.kpi.length, 4); r.kpi.forEach(h => assert.doesNotMatch(h, /NaN|undefined|—/));
                assert.match(r.title, /naissances tombent en hiver/); assert.match(r.source, /sans les vivants ni les fiches confidentielles/); assert.ok(r.next);
                assert.deepEqual(r.frames.map(f => f.id), r.ids); r.frames.forEach(f => assert.match(f.name, /suit les données/));
                r.specs.forEach(s => assert.ok(s.live?.tree, 'diagramme tenu à jour : ' + s.kind));
                assert.doesNotMatch(r.html, SECRET); assert.match(r.theme + r.html, /#14171c|#f2f2f2|#ffcc33/, 'thème sombre');
            });
            if (full) await t(`navigateur : ✎ « Je compose moi-même » — 4 en grille : 2 diagrammes enregistrés + chiffres clés + texte, cadres liés, chiffres dynamiques ; chaque mise en page (${label})`, async () => {
                const r = await p.evaluate(async ids => { const P = window.LCNDA_EXT.dataPoster, out = {};
                    const plan = { subject: 'mine', look: 'light', layout: 'grid4', title: { auto: true }, kpis: [{ kpi: 'persons' }, { kpi: 'families' }], slots: [{ type: 'saved', id: ids[0] }, { type: 'saved', id: ids[1] }, { type: 'kpi', kpis: ['places', 'span', 'sources', 'surnames'] }, { type: 'text', text: 'Mon mot à moi' }], source: true };
                    const d = await P.buildDoc(plan); const items = d.doc.pages[0].items;
                    out.grid = { linked: d.linked, frames: items.filter(i => i.type === 'frame' && i.diagramId).length, dyn: items.filter(i => i.dyn?.type === 'poster').map(i => i.dyn.kpi || i.dyn.part), text: items.some(i => /Mon mot à moi/.test(i.html || '')),
                        boxes: items.filter(i => i.type === 'frame').map(i => [Math.round(i.x), Math.round(i.y)]), inPage: items.every(i => i.x >= 0 && i.y >= 0 && i.x + i.w <= d.doc.page.w + .1 && i.y + i.h <= d.doc.page.h + .1) };
                    out.layouts = {};
                    for (const L of Object.keys(P.LAYOUTS)) { const n = P.LAYOUTS[L].n || 3; const sl = Array.from({ length: n }, (_, i) => (i < 2 ? { type: 'saved', id: ids[i] } : { type: 'text', text: 'x' }));
                        const dd = await P.buildDoc({ subject: 'mine', look: 'dark', layout: L, title: { text: 'Mon titre' }, kpis: [], slots: sl }); const it = dd.doc.pages[0].items;
                        out.layouts[L] = { linked: dd.linked, n: it.length, inPage: it.every(i => i.x >= 0 && i.y >= 0 && i.x + i.w <= dd.doc.page.w + .1 && i.y + i.h <= dd.doc.page.h + .1), title: it.some(i => /Mon titre/.test(i.html || '') && !i.dyn) }; }
                    const fz = await P.buildDoc({ subject: 'mine', look: 'light', layout: 'side2', kpis: [], slots: [{ type: 'saved', id: ids[0] }, { type: 'frozen', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' }] });
                    out.frozen = { n: fz.frozen, label: fz.doc.pages[0].items.some(i => /Copie figée/.test(i.name || '') || /Copie figée/.test(i.html || '')) };
                    return out; }, saved);
                assert.equal(r.grid.linked, 2); assert.equal(r.grid.frames, 2); assert.ok(r.grid.text);
                assert.deepEqual(r.grid.dyn.filter(x => x !== 'title' && x !== 'source').sort(), ['families', 'persons', 'places', 'sources', 'span', 'surnames'].sort());
                assert.ok(r.grid.dyn.includes('title') && r.grid.dyn.includes('source')); assert.ok(r.grid.inPage);
                assert.equal(new Set(r.grid.boxes.map(b => b.join(','))).size, 2, 'deux cases différentes');
                for (const [L, x] of Object.entries(r.layouts)) { assert.equal(x.linked, 2, L); assert.ok(x.inPage, L + ' dans la page'); assert.ok(x.title, L + ' : le titre écrit'); }
                assert.equal(r.frozen.n, 1); assert.ok(r.frozen.label, 'une copie figée est dite');
            });
            if (full) await t(`navigateur : les données changent → chiffres, phrase-titre et diagrammes liés suivent ; dans l’atelier aussi (${label})`, async () => {
                const before = await p.evaluate(async id => { const P = window.LCNDA_EXT.dataPoster; return { kpi: await P.dynHtml({ type: 'poster', part: 'kpi', kpi: 'persons', look: 'dark' }), svg: await window.LCNDA_EXT.diagramSvg(id) }; }, saved[0]);
                assert.match(before.kpi, />9</); assert.doesNotMatch(before.svg, /Fortuné/);
                const add = spawnSync(php, [...phpArgs, '-r', String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
                    $pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(30,'Fortuné','LACOMBE','male','deceased')");
                    $b = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn(); $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',30,?,'1801-01-15',1801)")->execute([$b]); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
                assert.match(add.stdout, /ok/, add.stderr);
                // les chiffres « tenus à jour » sont relus une fois par minute dans une même page (heritage-diagrams.js) : on rouvre l'app
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.dataPoster && window.LCNDA_EXT?.layoutKit, null, { timeout: 30000 });
                const after = await p.evaluate(async id => { const P = window.LCNDA_EXT.dataPoster; await P.facts(true); return { kpi: await P.dynHtml({ type: 'poster', part: 'kpi', kpi: 'persons', look: 'dark' }), svg: await window.LCNDA_EXT.diagramSvg(id) }; }, saved[0]);
                assert.match(after.kpi, />10</, 'le chiffre clé suit'); assert.match(after.svg, /Fortuné/, 'le diagramme lié (spirale des naissances) suit');
                // dans l'atelier : à l'ouverture, les objets dynamiques sont relus (le document avait encore « 9 »)
                await p.evaluate(async ids => { const P = window.LCNDA_EXT.dataPoster, K = window.LCNDA_EXT.layoutKit;
                    const d = await P.buildDoc({ subject: 'mine', look: 'dark', layout: 'side2', title: { auto: true }, kpis: [{ kpi: 'persons' }], slots: [{ type: 'saved', id: ids[0] }, { type: 'text', text: 'Note' }] });
                    d.doc.pages[0].items.forEach(i => { if (i.dyn?.kpi === 'persons') i.html = i.html.replace(/>\d+</, '>9<'); if (i.diagramId) i.src = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg"/>'); });
                    window.__dtpDoc = d.doc; K.openEditor({ id: 0, name: 'Affiche de données', doc: d.doc }); }, saved);
                const ok = await p.waitForFunction(() => { const t = document.body.innerText; return />?10\b/.test(t) && /personnes \(sans les vivants\)|people|personnes/.test(t); }, null, { timeout: 15000 }).then(() => true, () => false);
                assert.ok(ok, 'l’atelier relit les chiffres à l’ouverture');
                const frameOk = await p.waitForFunction(() => [...document.querySelectorAll('img, image')].some(i => { const s = i.getAttribute('src') || i.getAttribute('href') || ''; if (!s.startsWith('data:image/svg+xml;base64,')) return false; try { return /Fortun/.test(decodeURIComponent(escape(atob(s.slice(26))))); } catch (_) { return false; } }), null, { timeout: 15000 }).then(() => true, () => false);
                assert.ok(frameOk, 'le cadre lié est redessiné avec les nouvelles données');
                await shot('atelier'); await closeAll(p);
            });
            if (full) await t(`navigateur : 🎞 « ⛓ Suit les données » — la scène relit le diagramme enregistré ; pas si on l’a coupé (${label})`, async () => {
                const r = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, A = window.LCNDA_APP.api, d = await I.get(id), old = I.specOf(d);
                    const on = { type: 'diagram', dgId: id, follow: true, spec: JSON.parse(JSON.stringify(old)) }, off = { type: 'diagram', dgId: id, follow: false, spec: JSON.parse(JSON.stringify(old)) };
                    const { kind, ...rest } = old; rest.o = { ...(rest.o || {}), title: 'Titre changé ailleurs' };
                    await A('save_diagram', {}, { method: 'POST', body: { id, name: d.name, kind, spec: rest } });
                    const n = await window.LCNDA_EXT.animFollow([on, off]); return { n, on: on.spec.o?.title, off: off.spec.o?.title, oldT: old.o?.title }; }, saved[0]);
                assert.equal(r.n, 1); assert.equal(r.on, 'Titre changé ailleurs'); assert.equal(r.off, r.oldT);
                assert.match(src('assets/js/heritage-anim-studio.js'), /⛓ Suit les données/);
            });
            if (full) await t(`navigateur : les trois suites d’un cadre (✒️ vectoriel lié, 🖼 retouche dite figée, 🎞 animer) (${label})`, async () => {
                const h = await p.evaluate(() => window.LCNDA_EXT.dataPoster.actionsHtml());
                assert.match(h, /data-dtp-act="vector"/); assert.match(h, /data-dtp-act="image"/); assert.match(h, /data-dtp-act="anim"/); assert.match(h, /copie figée/);
            });
            await t(`navigateur : l’assistant « De quoi as-tu besoin ? » — (a) / (b), mises en page, cases ajoutées, retirées, échangées (${label})`, async () => {
                await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.dataPoster.wizard());
                await p.waitForSelector('dialog.dtp-wiz [data-go="subject"]'); await noSide('besoin'); await shot('besoin');
                await p.click('dialog.dtp-wiz [data-go="subject"]'); await p.waitForSelector('dialog.dtp-wiz input[name="dtp-subj"]');
                assert.equal(await p.$$eval('dialog.dtp-wiz input[name="dtp-subj"]', l => l.length), 5); await noSide('sujet');
                await p.click('dialog.dtp-wiz [data-go="need"]'); await p.click('dialog.dtp-wiz [data-go="compose"]'); await p.waitForSelector('dialog.dtp-wiz [data-w="layout"]');
                assert.equal(await p.$$eval('dialog.dtp-wiz [data-w="layout"] option', l => l.length), 6);
                assert.equal(await p.$$eval('dialog.dtp-wiz .dtp-slotlist li', l => l.length), 4); assert.ok(await p.$$eval('dialog.dtp-wiz .dtab-pc', l => l.length) >= 2);
                await p.fill('dialog.dtp-wiz [data-text="3"]', 'Ma note'); await p.$eval('dialog.dtp-wiz [data-text="3"]', e => e.dispatchEvent(new Event('change', { bubbles: true })));
                await p.$eval('dialog.dtp-wiz [data-up="3"]', b => b.click()); // à la souris, les flèches cèdent la place à la poignée ⠿ (heritage-dnd.js), qui presse ces mêmes boutons
                assert.equal(await p.$eval('dialog.dtp-wiz [data-text="2"]', e => e.value), 'Ma note', 'case échangée');
                await p.click('dialog.dtp-wiz [data-add]'); assert.equal(await p.$$eval('dialog.dtp-wiz .dtp-slotlist li', l => l.length), 5);
                assert.equal(await p.$eval('dialog.dtp-wiz [data-w="layout"]', e => e.value), 'free', 'plus de cases que la grille : mise en page libre');
                await p.$eval('dialog.dtp-wiz [data-del="4"]', b => b.click()); assert.equal(await p.$$eval('dialog.dtp-wiz .dtp-slotlist li', l => l.length), 4);
                await p.selectOption('dialog.dtp-wiz [data-w="layout"]', 'col3'); assert.equal(await p.$$eval('dialog.dtp-wiz .dtp-slotlist li', l => l.length), 3);
                await p.selectOption('dialog.dtp-wiz [data-w="nk"]', '2'); assert.equal(await p.$$eval('dialog.dtp-wiz [data-kpi]', l => l.length), 2);
                assert.doesNotMatch(await p.$eval('dialog.dtp-wiz', e => e.textContent), /#\d|NaN|undefined/);
                await noSide('composer'); await shot('composer');
                await closeAll(p);
            });
            if (saved.length) await t(`navigateur : 👁 l’affiche vivante — diagrammes dessinés, liés entre eux, sans débordement (${label})`, async () => {
                await closeAll(p);
                await p.evaluate(ids => window.LCNDA_EXT.dataPoster.livePreview({ subject: 'hivers', look: 'dark', layout: 'big2', title: { auto: true }, kpis: [0, 1, 2, 3].map(i => ({ subject: 'hivers', i })), slots: ids.map(id => ({ type: 'saved', id })), next: 'Et ensuite ?', link: true }), saved);
                await p.waitForFunction(() => document.querySelectorAll('dialog.dtp-live [data-dtp-box] svg').length === 3, null, { timeout: 20000 });
                assert.equal(await p.$$eval('dialog.dtp-live .dtp-kpi', l => l.length), 4);
                assert.doesNotMatch(await p.$eval('dialog.dtp-live', e => e.innerHTML), /NaN|Dessin impossible|Ursule|Zéphirin/);
                await noSide('affiche vivante'); await shot('vivante'); await closeAll(p);
            });
            if (full) await t(`navigateur : l’atelier — « 🧩 Affiche de données » dans la bibliothèque (${label})`, async () => {
                assert.match(src('assets/js/heritage-layout.js'), /data-new="dataposter"/);
                assert.match(src('assets/js/heritage-layout.js'), /dataPoster\?\.actionsHtml/);
            });
            if (full) await t(`navigateur : mode consultation 🔒 — l’API ne montre ni vivant ni fiche confidentielle ; rien ne se crée (${label})`, async () => {
                const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
                assert.equal(kin, true, String(kin));
                try {
                    await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.dataPoster && document.body.classList.contains('is-kiosk'), null, { timeout: 30000 });
                    const api = await apiAll(p); for (const [k, v] of Object.entries(api)) assert.doesNotMatch(JSON.stringify(v), SECRET, k);
                    const res = await fillAll(p); for (const [key, r] of Object.entries(res)) if (r.ok) assert.doesNotMatch(r.txt, SECRET, key);
                    assert.equal(await p.evaluate(() => window.LCNDA_EXT.dataPoster.wizard()), null, 'pas d’affiche en consultation');
                    assert.equal(await p.evaluate(() => window.LCNDA_EXT.dataPoster.actionsHtml()), '');
                    await open('stripedrank'); assert.equal(await p.$$eval('.h-dg-dlg [data-dtab-layout]', l => l.length), 0, 'pas d’atelier en consultation');
                } finally { await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null)); }
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll(p);
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes « tableau » et affiche de données : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
