'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Lot 18 c des diagrammes (assets/js/heritage-diagram-lot18c.js, lib/diagram_lot18c.php) : bibliothèque des sources, toile de tout,
 *    rue des ancêtres, tournesol, visages de données, banquet des ancêtres, palette des photos, échelle d'accord, arbre radial, matrice de bulles.
 *     node tests/test-diagrammes-lot18c.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_LOT18C=21048)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données » avec l'exemple) ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; un tableau changé change le dessin ; vide (« Pas encore
 *     assez de données pour… ») et textes piégés ; les calculs ; « Je veux représenter… » ; textes traduits (7 langues) ; index.php, la route.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (4 générations, sources avec qualité, photos, enquêtes, objets,
 *     questionnaires, un vivant, une fiche confidentielle), à 1440 px, 390 px et 390 px en sombre : tuiles dans la galerie, chaque sorte dans
 *     l'éditeur, le message des données vides, « Partir des données » sans jamais nommer un vivant ni montrer une fiche confidentielle (aussi
 *     en mode consultation 🔒), l'API elle-même (lecture seule), export SVG et PNG, 📐 atelier, pas de défilement de côté, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const SHOT_DIR = '/tmp/claude-0/s/122761783791/scratchpad/lot18';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js',
    'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js',
    'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-lot18b.js', 'heritage-diagram-lot18c.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, LC = ext.diagramLot18c, AS = ext.diagramAssistant;
const KINDS = LC.KINDS;
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE|BMS)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => { const s = R.KINDS[k].sample(); return { kind: k, ...J(s) }; };
const rowsFor = (k, f) => { const out = {}; R.KINDS[k].grids.forEach(g => { out[g.key] = [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, f(c, i)]))); }); return out; };
const TXT = /^(title|label|name|question|row|id)$/;

async function sandbox() {
    await t(`les ${KINDS.length} nouvelles sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel, 📐 atelier`, () => {
        assert.deepEqual(J(KINDS), ['srcshelf', 'webofall', 'ancstreet', 'sunflower', 'chernoff', 'banquet', 'photopalette', 'likert', 'radialtree', 'bubblematrix']);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k + ' : icône, nom, aide, groupe');
            assert.ok(['Frises', 'Généalogie', 'Chiffres', 'Ma recherche', 'Liens'].includes(K.group), k + ' groupe ' + K.group);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function'); assert.equal(typeof K.afterDraw, 'function', k + ' : 📐 atelier');
            assert.ok(Array.isArray(K.grids) && K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux');
            assert.ok(Array.isArray(K.options) && K.options.length >= 2, k + ' : réglages');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 2 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple');
            assert.ok(K.vector, k + ' : ✏ Dessin vectoriel');
        }
        // rien n'existait déjà sous ces noms
        const before = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram.*\.js$/.test(f) && f !== 'heritage-diagram-lot18c.js').map(f => src('assets/js/' + f)).join('\n');
        for (const k of KINDS) assert.doesNotMatch(before, new RegExp(`\\b${k}: \\{icon`), k);
        assert.doesNotMatch(before, /chernoff|tournesol des ancêtres|likert|arbre radial|matrice de bulles/i, 'aucun de ces dessins ailleurs (le « tournesol » des grappes de nouveaux2 n’est qu’une disposition)');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE), sans marque', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w) && !/^X[XVI]+E?$/.test(w));
            assert.deepEqual(caps, [], k + ' : noms de famille en capitales'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${k} ${W}`); assert.match(svg, /<svg/);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] > 0 && +vb[1] <= W + 1 && +vb[2] > 0 && +vb[2] < 20000, `${k} ${W} : viewBox ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${o.k}=${v}`); }
            }
        }
    });
    await t('un tableau changé change le dessin (chaque sorte, chaque tableau)', () => {
        for (const k of KINDS) for (const g of R.KINDS[k].grids) {
            const s = sampleOf(k), before = R.svg(s, 800), rows = s[g.key]; assert.ok(rows?.length, `${k}/${g.key} : exemple rempli`);
            const numc = g.cols.find(c => c.type === 'number' && rows.some(r => Number.isFinite(Number(r[c.k])) && r[c.k] !== '')), txt = g.cols.find(c => TXT.test(c.k)) || g.cols.find(c => c.type !== 'number' && c.type !== 'color');
            const s2 = J(s), s3 = J(s); if (txt) s2[g.key][0][txt.k] = 'ZORGLUB'; if (numc) s3[g.key][0][numc.k] = Number(rows[0][numc.k] || 1) * 3 + 7;
            assert.ok((txt && R.svg(s2, 800) !== before) || (numc && R.svg(s3, 800) !== before), `${k}/${g.key}`);
        }
    });
    await t('vide, lignes abîmées, réglages absurdes : « Pas encore assez de données pour… », jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            assert.match(R.svg({ kind: k }, W), /Pas encore assez de données pour [^<]+ : [^<]+/, k + ' : message vide');
            for (const spec of [{ kind: k }, { kind: k, ...rowsFor(k, () => '') }, { kind: k, rows: [null, 'x', 4, [], {}], nodes: 'x', links: [null], o: null },
                { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])) },
                { kind: k, ...sampleOf(k), o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                const s = R.svg(spec, W); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${W} ${JSON.stringify(spec).slice(0, 90)}`);
            }
        }
        // beaucoup de lignes : pas de lenteur
        const many = Array.from({ length: 3000 }, (_, i) => ({ title: 'S' + i, kind: ['ec', 'par', 'not'][i % 3], year: String(1600 + i % 300), facts: String(i % 40), id: 'n' + (i % 700), label: 'L' + i, from: 'n' + (i % 700), to: 'n' + ((i * 7 + 3) % 700),
            name: 'N' + i, parent: i ? 'N' + Math.floor((i - 1) / 3) : '', born: String(1600 + i % 300), died: String(1650 + i % 300), kids: String(i % 9), sources: String(i % 13), sosa: String(1 + i), age: String(20 + i % 70), km: String(i % 300), marr: String(18 + i % 20),
            branch: 'B' + (i % 4), color: '#' + (i * 2654435 % 16777215).toString(16).padStart(6, '0'), share: String(1 + i % 30), question: 'Q' + (i % 70), l1: '1', l2: '2', l3: '3', l4: '4', l5: '5', row: 'R' + (i % 60), col: 'C' + (i % 45), value: String(1 + i % 17) }));
        for (const k of KINDS) { const t0 = Date.now(); assert.doesNotMatch(R.svg({ kind: k, rows: many, nodes: many, links: many }, 900), /NaN|Dessin impossible/, k); assert.ok(Date.now() - t0 < 6000, k + ' lent ' + (Date.now() - t0)); }
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const k of KINDS) {
            const spec = { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : /^(year|born|died)$/.test(c.k) ? String(1800 + i * 10) : TRAP + i)),
                o: Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            const s = R.svg(spec, 700); assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(javascript|expression\(/, k);
        }
    });
    await t('calculs : Sosa (branches, ancêtres), toile toujours pareille, sortes de sources, graines du tournesol, fils du banquet, bulles', () => {
        assert.equal(LC.branchOf(1), -1); assert.equal(LC.branchOf(4), 0); assert.equal(LC.branchOf(7), 3); assert.equal(LC.branchOf(9), 0); assert.equal(LC.branchOf(15), 3); assert.equal(LC.branchOf(13), 2);
        assert.ok(LC.isAnc(2, 9)); assert.ok(LC.isAnc(9, 2)); assert.ok(!LC.isAnc(3, 9)); assert.ok(!LC.isAnc(4, 4)); assert.ok(!LC.isAnc(0, 4));
        const a = LC.forceLayout(5, [[0, 1], [1, 2], [2, 3]], 300, 200, 'x'), b = LC.forceLayout(5, [[0, 1], [1, 2], [2, 3]], 300, 200, 'x');
        assert.deepEqual(a, b, 'même disposition pour les mêmes données'); assert.ok(a.every(([x, y]) => x >= 0 && x <= 300 && y >= 0 && y <= 200));
        assert.equal(LC.kindLabel('ec'), 'État civil'); assert.equal(LC.kindLabel('Notaires'), 'Notaires'); assert.equal(LC.kindLabel('cens'), 'Recensements');
        // tournesol : une graine par n° Sosa possible ; les inconnus en pointillés
        const sun = sampleOf('sunflower'); const svg = R.svg(sun, 600); assert.equal((svg.match(/data-l18c-seed=/g) || []).length, 127); assert.match(svg, /stroke-dasharray/);
        // banquet : un fil entre un père et son fils en vie ensemble, pas entre deux inconnus l'un de l'autre
        const ban = { kind: 'banquet', rows: [{ name: 'Jean MAZAUD', born: '1800', died: '1870', sosa: '2' }, { name: 'Paul MAZAUD', born: '1830', died: '1900', sosa: '1' }, { name: 'Anne DURAND', born: '1801', died: '1860', sosa: '7' }] };
        const bs = R.svg(ban, 600); assert.match(bs, /data-l18c-thread="0-1"|data-l18c-thread="1-0"/); assert.doesNotMatch(bs, /data-l18c-thread="(0-2|2-0)"/); assert.match(bs, /probablement/);
        // le banquet n'invite que des disparus : pas de décès, pas de place
        assert.doesNotMatch(R.svg({ kind: 'banquet', rows: [...ban.rows, { name: 'Zoé LACOMBE', born: '1990', died: '' }] }, 600), /Zoé/);
        assert.doesNotMatch(R.svg({ kind: 'ancstreet', rows: [{ name: 'Zoé LACOMBE', born: '1990', died: '' }, { name: 'Jean MAZAUD', born: '1800', died: '1870' }] }, 600), /Zoé/);
        // bulles : la surface suit le nombre
        const bm = R.svg({ kind: 'bubblematrix', rows: [{ row: 'A', col: 'x', value: '4' }, { row: 'B', col: 'x', value: '1' }] }, 600), rs = [...bm.matchAll(/data-l18c-bub="[^"]+" cx="[\d.]+" cy="[\d.]+" r="([\d.]+)"/g)].map(m => +m[1]);
        assert.equal(rs.length, 2); assert.ok(Math.abs(rs[0] / rs[1] - 2) < .05, String(rs));
        // likert : le neutre coupé en deux autour du centre ; sans neutre, rien au milieu
        const lk = R.svg(sampleOf('likert'), 800); assert.equal((lk.match(/data-l18c-lk="\d+-2"/g) || []).length, 5);
        const lk2 = sampleOf('likert'); lk2.o.neutral = 'none'; assert.equal((R.svg(lk2, 800).match(/data-l18c-lk="\d+-2"/g) || []).length, 0);
        // arbre radial : chaque case, aussi avec plusieurs sommets et une boucle
        const rt = R.svg({ kind: 'radialtree', rows: [{ name: 'A', parent: 'B' }, { name: 'B', parent: 'A' }, { name: 'C', parent: '' }, { name: 'D', parent: 'C' }, { name: 'E', parent: '' }] }, 600); assert.doesNotMatch(rt, BAD);
        assert.equal((R.svg(sampleOf('radialtree'), 700).match(/data-l18c-rt=/g) || []).length, R.KINDS.radialtree.sample().rows.length);
        // valeurs déduites dites
        assert.match(R.svg(sampleOf('chernoff'), 600), /vol d’oiseau/); assert.match(R.svg(sampleOf('srcshelf'), 600), /probable/); assert.match(R.svg(sampleOf('photopalette'), 600), /aucun visage/);
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, sans voler les phrases des autres', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind] of [['la bibliothèque des sources', 'srcshelf'], ['la toile de tout', 'webofall'], ['la rue des ancêtres', 'ancstreet'], ['un tournesol des ancêtres', 'sunflower'], ['des visages de Chernoff', 'chernoff'],
            ['le banquet des ancêtres', 'banquet'], ['la couleur des photos', 'photopalette'], ['une échelle d’accord', 'likert'], ['un arbre radial', 'radialtree'], ['une matrice de bulles', 'bubblematrix']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
        for (const [q, kind] of [['le jour et le mois des naissances', 'daymonth'], ['de père en père', 'directline'], ['les casquettes de mon ancêtre', 'hats'], ['une planche de Galton', 'galton']])
            assert.equal(AS.suggest(q, D).items[0]?.kind, kind, q);
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(v?.ctx ? v.ctx + '|' + s : String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) { if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); else if (o.type === 'check') for (const v of [true, false]) R.svg({ ...J(s), o: { ...s.o, [o.k]: v } }, W); } } }
            for (const w of ext.diagramAssistantWords) if (KINDS.includes(w.kind)) seen.add(w.reason);
            ['L’atelier de mise en page n’est pas disponible ici.', 'Améliorer dans l’atelier de mise en page', 'Le dessin dans une page, avec un titre et une légende à écrire'].forEach(x => seen.add(x));
        } finally { sb.window.LCNDA_I18N = old; }
        const js = src('assets/js/heritage-diagram-lot18c.js');
        for (const m of js.matchAll(/(?:new Error\(|\b)i18n\('([^']+)'/g)) seen.add(m[1]);
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)(?: \(\d\))?$|^(Aurillac|Murat|Dienne|Allanche|Paris|Lyon)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x] && !d[x.replace(/^\w+\|/, '')]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-lot18c.tsv')));
    });
    await t('index.php charge le fichier ; la route de l’API ; lecture seule ; la règle des exports (share=1) ; rien en ligne', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-diagram-lot18c\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-lot18c.js') > idx.indexOf('heritage-diagram-plus7.js'), 'après plus7 (📐 atelier)');
        assert.match(src('lib/diagram_lot17.php'), /diagram_lot18c\.php/);
        const php = src('lib/diagram_lot18c.php'); assert.match(php, /df_hidden_people/); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne');
        assert.doesNotMatch(php, /CREATE TABLE|INSERT INTO|UPDATE |DELETE FROM|ALTER TABLE/i, 'lecture seule'); assert.match(php, /db_table_exists/);
        const js = src('assets/js/heritage-diagram-lot18c.js'); assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/, 'rien en ligne'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/, 'pas de requête');
        assert.match(js, /share: '1'/, 'share=1'); assert.match(js, /is-kiosk/); assert.match(js, /prefers-reduced-motion/); assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/); assert.doesNotMatch(js, /Personne #|fiche n°/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lot18c-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ (1) et ses ancêtres (Sosa 2 à 15) ; un vivant (Zéphirin) et une fiche confidentielle (Ursule),
    // tous deux présents partout (sources, photos, enquêtes, objets) pour vérifier qu'ils ne sortent jamais
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44, 'Cantal', 'Auvergne', 'France'], ['Murat', 45.11, 2.87, 'Cantal', 'Auvergne', 'France'], ['Lyon', 45.76, 4.84, 'Rhône', 'Rhône-Alpes', 'France'], ['Paris', 48.85, 2.35, 'Seine', 'Île-de-France', 'France'], ['Dienne', 45.16, 2.78, 'Cantal', 'Auvergne', 'France']] as $x) {
  $pdo->prepare('INSERT INTO places(name,latitude,longitude,county,state,country) VALUES(?,?,?,?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$P = array_keys($pl);
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description) VALUES(?,?,?,?,?,?,?,?)');
$occ = (int) $pdo->query("SELECT id FROM event_types WHERE slug IN ('occupation','profession') LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO sources(title) VALUES('Registre BMS de Dienne'),('Recensement de 1846'),('Acte de Zéphirin le vivant'),('Notes sur Ursule la confidentielle')");
$sl = $pdo->prepare('INSERT INTO source_links(source_record_id,entity_type,entity_id,quality) VALUES(?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P, $sl, $occ, $pdo) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (string) $by, $by, $pl[$P[$id % 5]], null, null]); $b = (int) $pdo->lastInsertId();
  if ($id === 20) { $sl->execute([3, 'event', $b, '3']); } elseif ($id === 21) { $sl->execute([4, 'event', $b, '0']); } else { $sl->execute([1, 'event', $b, (string) ($id % 4)]); if ($id % 2) { $sl->execute([2, 'person', $id, '2']); } }
  if ($dy) { $ev->execute(['person', $id, $t('DEAT'), (string) $dy, $dy, $pl[$P[($id + 2) % 5]], null, null]); }
  if ($occ) { $ev->execute(['person', $id, $occ, (string) ($by + 25), $by + 25, null, $id === 20 ? 'Astronaute' : ['Laboureur', 'Tisserand', 'Meunier'][$id % 3], null]); } };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$P[$a % 5]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
$FN = ['Jean', 'Pierre', 'Antoine', 'Louis', 'Marie', 'Anne', 'Louise', 'Jeanne'];
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8], true);
  $person($s, $FN[($male ? 0 : 4) + $s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 55 + $s % 20, 'deceased', 0, $s === 1 ? 1 : 0); }
$person(20, 'Zéphirin', 'DURAND', 'male', 1995, null, 'living');
$person(21, 'Ursule', 'VALOMBRE', 'female', 1856, 1930, 'deceased', 1);
$person(24, 'Louise', 'VALOMBRE', 'female', 1885, 1950);
for ($s = 1; $s <= 7; $s++) $fam(2 * $s, 2 * $s + 1, 1860 - 30 * (int) floor(log($s, 2)), [$s]);
$fam(1, 24, 1908, [20]); $fam(1, 21, 1903, []);
// des photos (de vraies images) : une de la famille, une du vivant, une de la fiche confidentielle
$img = function ($name, $rgb) { $im = imagecreatetruecolor(40, 30); imagefill($im, 0, 0, imagecolorallocate($im, ...$rgb)); imagefilledrectangle($im, 0, 0, 12, 30, imagecolorallocate($im, 30, 30, 30)); imagepng($im, MEDIA_DIR . '/' . $name); imagedestroy($im); };
$med = $pdo->prepare("INSERT INTO media(title,media_type,filename,date_text) VALUES(?,'image',?,?)"); $ml = $pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)");
foreach ([['Photo de noces', 'noces.png', '1910', [190, 150, 90], 1], ['Photo de Zéphirin', 'zeph.png', '2001', [10, 200, 10], 20], ['Portrait d’Ursule', 'ursule.png', '1925', [200, 10, 200], 21], ['Famille au jardin', 'jardin.png', '1975', [40, 120, 200], 2]] as [$ti, $fn, $d, $rgb, $who]) {
  $img($fn, $rgb); $med->execute([$ti, $fn, $d]); $ml->execute([(int) $pdo->lastInsertId(), $who]); }
$pdo->prepare("INSERT INTO investigations(person_id,title) VALUES(2,'Où est né Pierre ?'),(20,'Enquête sur Zéphirin')")->execute();
$pdo->prepare("INSERT INTO family_objects(title,holder_person_id) VALUES('Horloge comtoise',1),('Montre de Zéphirin',20),('Bague d’Ursule',21)")->execute();
$qs = json_encode([['k' => 'q1', 'text' => 'La famille compte-t-elle pour toi ?'], ['k' => 'q2', 'text' => 'Garder la maison de Dienne ?']]);
$qi = $pdo->prepare("INSERT INTO family_questionnaires(uid,title,questions_json,answers_json,status) VALUES(?,?,?,?,'answered')");
$qi->execute(['u1', 'Pour les cousins', $qs, json_encode(['q1' => ['answer' => 'Tout à fait'], 'q2' => ['answer' => 'Plutôt pas']])]);
$qi->execute(['u2', 'Pour les cousins 2', $qs, json_encode(['q1' => ['answer' => 'Plutôt oui'], 'q2' => ['answer' => 'Il faudrait en parler longuement avec toute la famille réunie un jour']])]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_LOT18C) || 21048, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_LOT18C=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const SECRET = /Ursule|Zéphirin|Astronaute|#0ac80a|#c80ac8/i;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        const fillAll = (p, kinds) => p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
            for (const k of kinds) { const K = R.KINDS[k];
                for (const [key] of K.app.sources) { if (key === 'ex') continue;
                    try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 600);
                        out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                    catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
            return out; }, kinds);
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, acceptDownloads: true }],
            ['390 px sombre', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot18c && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { kind, ...spec } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            await t(`navigateur : les tuiles des ${KINDS.length} sortes dans la galerie (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 });
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « Partir des données », tableau, 📐 atelier ; une case changée se voit (${label})`, async () => {
                await open(k);
                const html = await preview(); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                assert.equal(await p.$$eval('.h-dg-dlg [data-l18c-layout], .h-dg-dlg [data-l18b-layout], .h-dg-dlg [data-p7-layout]', l => l.length), 1, '📐 Améliorer dans l’atelier de mise en page');
                await noSide('dessin'); await shot(k);
                if (full) { try { fs.mkdirSync(SHOT_DIR, { recursive: true }); const el = await p.$('.h-dg-dlg [data-dg-preview]'); await el.screenshot({ path: path.join(SHOT_DIR, `lot18c-${k}.png`) }); } catch (_) {} }
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 2, 'au moins deux départs'); await noSide('départ');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide('tableau');
                if (label === '390 px') return;
                const cell = await p.evaluate(() => { const ins = [...document.querySelectorAll('.h-dg-dlg [data-grid] input[data-r="0"]')].filter(i => i.type !== 'color' && i.type !== 'hidden');
                    const pick = ins.find(i => /^(title|label|name|question|row|id)$/.test(i.dataset.k) && i.value) || ins.find(i => i.type === 'number' && i.value) || ins.find(i => i.value);
                    return pick ? { k: pick.dataset.k, v: pick.value, type: pick.type, g: pick.closest('[data-grid]').dataset.grid } : null; });
                assert.ok(cell, 'une case à changer');
                const sel = `.h-dg-dlg [data-grid="${cell.g}"] input[data-r="0"][data-k="${cell.k}"]`, nv = cell.type === 'number' ? String(Number(cell.v) * 3 + 7) : 'ZORGLUB';
                const before = await preview();
                await p.fill(sel, nv); await p.$eval(sel, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                assert.ok(await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 5000 }).then(() => true, () => false), 'le dessin a changé');
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/);
            });
            await t(`navigateur : données vides — « Pas encore assez de données pour… » dans l’éditeur (${label})`, async () => {
                for (const k of KINDS) {
                    const spec = Object.fromEntries(R.KINDS[k].grids.map(g => [g.key, []]));
                    await open(k, { ...spec, o: {} });
                    const txt = await p.$eval('.h-dg-dlg [data-dg-preview]', e => e.textContent);
                    if (!/Pas encore assez de données pour|Not enough data yet/.test(txt)) { const s = await p.evaluate(k => window.LCNDA_EXT.diagramRender.svg({ kind: k }, 390), k); assert.match(s, /Pas encore assez de données pour/, k); }
                    await noSide('vide ' + k);
                }
            });
            if (/sombre/.test(label)) await t(`navigateur : tournesol — aucune animation avec « réduire les animations » (${label})`, async () => {
                await open('sunflower'); await p.waitForTimeout(300);
                assert.equal(await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-l18c-seed]')].reduce((s, b) => s + (b.getAnimations ? b.getAnimations().length : 0), 0)), 0);
            });
            if (full) await t(`navigateur : tournesol — les graines apparaissent (animation) (${label})`, async () => {
                await open('sunflower');
                const n = await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-l18c-seed]')].reduce((s, b) => s + (b.getAnimations ? b.getAnimations().length : 0), 0));
                assert.ok(n > 10, 'des graines animées : ' + n);
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit ou explique, sans vivant ni fiche confidentielle (${label})`, async () => {
                const res = await fillAll(p, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, SECRET, key + ' : vivant ou fiche confidentielle'); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                for (const key of ['srcshelf:all', 'srcshelf:cited', 'webofall:all', 'webofall:root', 'ancstreet:tree', 'ancstreet:line', 'sunflower:tree', 'chernoff:tree', 'banquet:tree', 'photopalette:all', 'likert:quest', 'likert:quality', 'radialtree:anc', 'radialtree:places', 'bubblematrix:occ', 'bubblematrix:place', 'bubblematrix:first', 'bubblematrix:name'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                assert.match(res['srcshelf:all'].txt, /Registre BMS de Dienne/); assert.match(res['webofall:all'].txt, /Horloge comtoise/); assert.match(res['webofall:all'].txt, /Où est né Pierre/); assert.match(res['webofall:all'].txt, /Photo de noces/);
                assert.match(res['ancstreet:tree'].txt, /"sources":"[1-9]/); assert.match(res['photopalette:all'].txt, /"year":"1910"/); assert.match(res['photopalette:all'].txt, /"year":"1975"/);
                assert.match(res['likert:quest'].txt, /La famille compte-t-elle/); assert.match(res['likert:quest'].txt, /"l5":"1"/); assert.match(res['likert:quest'].txt, /"l4":"1"/);
                assert.match(res['radialtree:places'].txt, /Auvergne/); assert.match(res['bubblematrix:occ'].txt, /Laboureur/);
                // l'API elle-même : jamais le vivant ni la fiche confidentielle, même sans share=1
                const api = await p.evaluate(async () => { const A = window.LCNDA_APP.api, out = {}; for (const w of ['l18csrc', 'l18cweb', 'l18cpsrc', 'l18cphoto', 'l18cquest', 'l18cquality', 'l18cplaces']) out[w] = await A('diagram_lot17', { what: w });
                    let bad = ''; try { await A('diagram_lot17', { what: 'l18czzz' }); } catch (e) { bad = String(e.message || e); } return { out, bad }; });
                assert.doesNotMatch(JSON.stringify(api.out), SECRET); assert.ok(api.bad, 'une donnée inconnue est refusée');
                assert.ok(api.out.l18cphoto.skipped >= 2, 'les photos du vivant et de la fiche confidentielle ne comptent pas');
                assert.ok(!api.out.l18cpsrc.rows.some(r => r[0] === 20 || r[0] === 21) && !api.out.l18cweb.nodes.some(n => n.id === 'p20' || n.id === 'p21'));
                // lecture seule : les mêmes réponses deux fois
                const again = await p.evaluate(() => window.LCNDA_APP.api('diagram_lot17', { what: 'l18cweb' }));
                assert.deepEqual(again, api.out.l18cweb);
            });
            if (full) await t(`navigateur : export SVG et PNG (rue, tournesol, matrice) (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ['ancstreet', 'sunflower', 'bubblematrix']) {
                    await open(k);
                    const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k);
                    const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
                }
            });
            if (full) await t(`navigateur : mode consultation 🔒 — « Partir des données » ne montre ni vivant ni fiche confidentielle (${label})`, async () => {
                const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
                assert.equal(kin, true, String(kin));
                try {
                    await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.diagramLot18c && document.body.classList.contains('is-kiosk'), null, { timeout: 30000 });
                    const res = await fillAll(p, KINDS);
                    for (const [key, r] of Object.entries(res)) { if (r.ok) assert.doesNotMatch(r.txt, SECRET, key); else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg); }
                    assert.ok(Object.values(res).filter(r => r.ok).length >= 12, 'les départs marchent aussi en consultation');
                    assert.equal(res['likert:quest']?.ok, false, 'les réponses des proches ne sont pas montrées en consultation');
                    await open('srcshelf'); assert.equal(await p.$$eval('.h-dg-dlg [data-l18c-layout]', l => l.length), 0, 'pas d’atelier en consultation');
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes du lot 18 c : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
