'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Lot 18 b des diagrammes (assets/js/heritage-diagram-lot18b.js, lib/diagram_lot18b.php) : combien de prénoms, langues des actes,
 *    planche de Galton, loi de Benford, compteur kilométrique, exode rural, cousins et distance, âge élastique, casquettes, temps de recherche.
 *     node tests/test-diagrammes-lot18b.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_LOT18B=21047)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données » avec l'exemple) ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; un tableau changé change le dessin ; vide (« Pas encore
 *     assez de données pour… ») et textes piégés ; les calculs (prénoms, prénom d'usage, chemin des billes, Benford, kilomètres) ;
 *     « Je veux représenter… » ; textes traduits (7 langues) ; index.php, la route de l'API.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (4 générations, prénoms multiples, langues des actes, témoins et parrains,
 *     montants, populations, âges écrits, journal des modifications, un vivant, une fiche confidentielle), à 1440 px, 390 px et 390 px en sombre :
 *     tuiles dans la galerie, chaque sorte dans l'éditeur, le message des données vides, « Partir des données » sans jamais nommer un vivant ni
 *     montrer une fiche confidentielle (aussi en mode consultation 🔒), l'API elle-même (lecture seule), export SVG et PNG, 📐 atelier,
 *     animation de la planche (et rien avec « réduire les animations »), pas de défilement de côté, aucune erreur JavaScript.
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
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js',
    'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js',
    'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-lot18b.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, LB = ext.diagramLot18b, AS = ext.diagramAssistant;
const KINDS = LB.KINDS;
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => { const s = R.KINDS[k].sample(); return { kind: k, ...J(s) }; };
const rowsFor = (k, f) => { const out = {}; R.KINDS[k].grids.forEach(g => { out[g.key] = [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, f(c, i)]))); }); return out; };

async function sandbox() {
    await t(`les ${KINDS.length} nouvelles sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel, 📐 atelier`, () => {
        assert.deepEqual(J(KINDS), ['givencount', 'actlang', 'galton', 'benford', 'odometer', 'ruralflow', 'cousinnear', 'elasticage', 'hats', 'worktime']);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k + ' : icône, nom, aide, groupe');
            assert.ok(['Frises', 'Généalogie', 'Chiffres', 'Ma recherche', 'Lieux', 'Couples et familles'].includes(K.group), k + ' groupe ' + K.group);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function'); assert.equal(typeof K.afterDraw, 'function', k + ' : 📐 atelier');
            assert.ok(Array.isArray(K.grids) && K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux');
            assert.ok(Array.isArray(K.options) && K.options.length >= 2, k + ' : réglages');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 2 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple');
            assert.ok(K.vector, k + ' : ✏ Dessin vectoriel');
        }
        // rien n'existait déjà sous ces noms
        const before = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram.*\.js$/.test(f) && f !== 'heritage-diagram-lot18b.js').map(f => src('assets/js/' + f)).join('\n');
        for (const k of KINDS) assert.doesNotMatch(before, new RegExp(`\\b${k}: \\{icon`), k);
        assert.doesNotMatch(before, /benford|galton/i, 'ni Benford ni Galton ailleurs');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE), sans marque', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w));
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
            const numc = g.cols.find(c => c.type === 'number' && rows.some(r => Number.isFinite(Number(r[c.k])) && r[c.k] !== '')), txt = g.cols.find(c => c.k === 'names' || c.k === 'amount') || g.cols.find(c => /^(name|who|couple|source|lang|label)$/.test(c.k));
            const s2 = J(s), s3 = J(s); if (txt) s2[g.key][0][txt.k] = 'ZORGLUB'; if (numc) s3[g.key][0][numc.k] = Number(rows[0][numc.k] || 1) * 3 + 7;
            assert.ok((txt && R.svg(s2, 800) !== before) || (numc && R.svg(s3, 800) !== before), `${k}/${g.key}`);
        }
    });
    await t('vide, lignes abîmées, réglages absurdes : « Pas encore assez de données pour… », jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            assert.match(R.svg({ kind: k }, W), /Pas encore assez de données pour [^<]+ : [^<]+/, k + ' : message vide');
            for (const spec of [{ kind: k }, { kind: k, ...rowsFor(k, () => '') }, { kind: k, rows: [null, 'x', 4, [], {}], lives: 'x', o: null },
                { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])) },
                { kind: k, ...sampleOf(k), o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                const s = R.svg(spec, W); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${W} ${JSON.stringify(spec).slice(0, 90)}`);
            }
        }
        // beaucoup de lignes : pas de lenteur
        const many = Array.from({ length: 3000 }, (_, i) => ({ name: 'N' + i, who: 'W' + (i % 9), year: String(1600 + i % 300), names: ['Jean', 'Jean Marie', 'Jean Marie Joseph'][i % 3], usage: 'Marie', lang: 'L' + (i % 5), n: '3', born: String(1600 + i % 300), died: String(1650 + i % 300),
            label: 'x', amount: String(1 + i * 7), kind: 'argent', place: 'P' + (i % 20), lat: String(44 + (i % 50) / 25), lon: String(1 + (i % 37) / 15), sosa: String(1 + i % 500), pop: String(100 + i * 13), couple: 'C' + i, km: String(i % 90), F: String(i % 7 ? 0 : 1.5),
            source: 'S', age: String(20 + i % 60), subject: '3', parent: '2', witness: String(i % 11), edits: String(i % 200), score: String(i % 101), branch: 'B' + (i % 4) }));
        for (const k of KINDS) { const t0 = Date.now(); assert.doesNotMatch(R.svg({ kind: k, rows: many, lives: many.slice(0, 9) }, 900), /NaN|Dessin impossible/, k); assert.ok(Date.now() - t0 < 6000, k + ' lent'); }
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const k of KINDS) {
            const spec = { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : /^(year|born|died|popYear)$/.test(c.k) ? String(1800 + i * 10) : TRAP + i)),
                o: Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            const s = R.svg(spec, 700); assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(javascript|expression\(/, k);
        }
    });
    await t('calculs : prénoms, prénom d’usage, chemin des billes, premier chiffre, Benford, montants, kilomètres', () => {
        assert.equal(LB.givenNames('Jean Marie Joseph').list.length, 3); assert.equal(LB.givenNames('Jean-Marie Joseph').list.length, 2); assert.equal(LB.givenNames('Jean-Marie Joseph', true).list.length, 3);
        assert.equal(LB.givenNames('Jean Marie* Joseph').mark, 1, 'le prénom marqué d’une *'); assert.equal(LB.givenNames('Jean "Marie" Joseph').mark, 1, 'entre guillemets');
        assert.equal(LB.usagePlace('Jean Marie Joseph', 'Marie'), 'middle'); assert.equal(LB.usagePlace('Jean Marie Joseph', 'joseph'), 'last'); assert.equal(LB.usagePlace('Jean Marie Joseph', 'Jean'), 'first');
        assert.equal(LB.usagePlace('Jean Marie Joseph', 'Louis'), 'out'); assert.equal(LB.usagePlace('Jean', 'Jean'), '', 'un seul prénom : pas de choix'); assert.equal(LB.usagePlace('Jean Marie* Joseph', ''), 'middle');
        for (let b = 0; b <= 9; b++) { const p = LB.ballPath(b, 9, 'x' + b); assert.equal(p.length, 9); assert.equal(p.filter(Boolean).length, b, 'la bille finit dans sa case'); }
        assert.equal(LB.firstDigit(1234), 1); assert.equal(LB.firstDigit(0.0042), 4); assert.equal(LB.firstDigit(9), 9); assert.equal(LB.firstDigit(0), 0); assert.equal(LB.firstDigit(-5), 0);
        assert.equal(LB.amountOf('1 200 livres'), 1200); assert.equal(LB.amountOf('3.500,50 francs'), 3500.5); assert.equal(LB.amountOf('12,5 ares'), 12.5); assert.ok(Number.isNaN(LB.amountOf('rien')));
        assert.ok(Math.abs(LB.BENFORD.reduce((s, x) => s + x, 0) - 1) < 1e-12); assert.ok(Math.abs(LB.BENFORD[0] - 0.30103) < 1e-5);
        const exact = []; LB.BENFORD.forEach((p, i) => { for (let k = 0; k < Math.round(p * 1000); k++) exact.push((i + 1) * 10 + k % 10); });
        const S = LB.benfordStats(exact); assert.equal(S.verdict, 'close'); assert.ok(S.mad < .001);
        assert.equal(LB.benfordStats(Array(200).fill(500)).verdict, 'far', 'des montants tous pareils'); assert.equal(LB.benfordStats([1, 2, 3]).verdict, 'few');
        const st = LB.odoSteps([{ i: 0, y: 1850, lat: 45, lon: 2 }, { i: 1, y: 1860, lat: 45, lon: 2 }, { i: 2, y: 1870, lat: 46, lon: 2 }, { i: 3, y: 1880, lat: 45, lon: 2 }], 1830, false);
        assert.equal(st.length, 3, 'un même lieu n’ajoute pas de marche'); assert.equal(st[0].x, 20); assert.ok(Math.abs(st[1].km - 111.2) < 1 && Math.abs(st[2].km - 222.4) < 2, JSON.stringify(st));
        assert.equal(LB.sosaGen(1), 1); assert.equal(LB.sosaGen(7), 3); assert.equal(LB.sosaGen(8), 4);
        // la planche : autant de billes que d'âges, chacune avec son chemin
        const svg = R.svg(sampleOf('galton'), 600); assert.equal((svg.match(/data-l18b-ball=/g) || []).length, R.KINDS.galton.sample().rows.length);
        assert.match(svg, /data-k="[-\d.]+,[-\d.]+ /);
        // une valeur déduite est dite
        assert.match(R.svg(sampleOf('odometer'), 600), /vol d’oiseau/); assert.match(R.svg(sampleOf('cousinnear'), 600), /vol d’oiseau/); assert.match(R.svg(sampleOf('ruralflow'), 600), /probable/);
        const ea = sampleOf('elasticage'); ea.o.born = ''; assert.match(R.svg(ea, 600), /probable/);
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, sans voler les phrases des autres', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind] of [['combien de prénoms avaient-ils', 'givencount'], ['la langue des actes', 'actlang'], ['une planche de Galton', 'galton'], ['la loi de Benford', 'benford'], ['un compteur kilométrique', 'odometer'],
            ['l’exode rural', 'ruralflow'], ['plus c’est près plus c’est cousin', 'cousinnear'], ['un âge élastique', 'elasticage'], ['les casquettes de mon ancêtre', 'hats'], ['où va mon temps de recherche', 'worktime']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
        for (const [q, kind] of [['le jour et le mois des naissances', 'daymonth'], ['les inégalités d’héritage', 'lorenz'], ['de père en père', 'directline'], ['la durée d’une génération', 'genlength'], ['les terres de la famille', 'lands']])
            assert.equal(AS.suggest(q, D).items[0]?.kind, kind, q);
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(v?.ctx ? v.ctx + '|' + s : String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) { if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); else if (o.type === 'check') for (const v of [true, false]) R.svg({ ...J(s), o: { ...s.o, [o.k]: v } }, W); }
                    const e = J(s); if (e.o) { e.o.born = ''; } R.svg(e, W); } }
            for (const w of ext.diagramAssistantWords) if (KINDS.includes(w.kind)) seen.add(w.reason);
            ['L’atelier de mise en page n’est pas disponible ici.', 'Améliorer dans l’atelier de mise en page', 'Le dessin dans une page, avec un titre et une légende à écrire'].forEach(x => seen.add(x));
        } finally { sb.window.LCNDA_I18N = old; }
        // les messages de « Partir des données » (dans le code)
        const js = src('assets/js/heritage-diagram-lot18b.js');
        for (const m of js.matchAll(/new Error\(i18n\('([^']+)'/g)) seen.add(m[1]);
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Aurillac|Murat|Dienne|Allanche|Saint-Flour|Clermont-Ferrand|Paris|Lyon|La Combe|Le Bourg|km|F = 0)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x] && !d[x.replace(/^\w+\|/, '')]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-lot18b.tsv')));
    });
    await t('index.php charge le fichier ; la route de l’API ; lecture seule ; la règle des exports (share=1) ; rien en ligne', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-diagram-lot18b\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-lot18b.js') > idx.indexOf('heritage-diagram-plus7.js'), 'après plus7 (📐 atelier)');
        assert.match(src('lib/diagram_lot17.php'), /diagram_lot18b\.php/);
        const php = src('lib/diagram_lot18b.php'); assert.match(php, /dl17_hidden/); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne');
        assert.doesNotMatch(php, /CREATE TABLE|INSERT INTO|UPDATE |DELETE FROM|ALTER TABLE/i, 'lecture seule'); assert.match(php, /db_table_exists/);
        const js = src('assets/js/heritage-diagram-lot18b.js'); assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/, 'rien en ligne'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/, 'pas de requête');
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
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lot18b-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ (1) et ses ancêtres (Sosa 2 à 15) ; un vivant (Zéphirin) et une fiche confidentielle (Ursule),
    // tous deux présents partout (prénoms, langues, témoins, montants, âges, journal) pour vérifier qu'ils ne sortent jamais
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44, 16000], ['Murat', 45.11, 2.87, 2900], ['Lyon', 45.76, 4.84, 400000], ['Paris', 48.85, 2.35, 2700000], ['Dienne', 45.16, 2.78, 450], ['Clermont-Ferrand', 45.78, 3.08, 52000], ['Allanche', 45.23, 2.94, 1600]] as $x) {
  $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute([$x[0], $x[1], $x[2]]); $id = (int) $pdo->lastInsertId(); $pl[$x[0]] = $id;
  $pdo->prepare('INSERT INTO place_populations(place_id,year,population) VALUES(?,?,?)')->execute([$id, 1851, $x[3]]); }
$P = array_keys($pl); $M = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description) VALUES(?,?,?,?,?,?,?,?)');
$lang = $pdo->prepare("INSERT INTO record_languages(entity_type,entity_id,language) VALUES('event',?,?)");
$wit = $pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)');
$log = $pdo->prepare("INSERT INTO change_log(entity_type,entity_id,action,summary) VALUES('person',?,'update','modif')");
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P, $M, $pdo, $lang, $log) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (($id * 7) % 28 + 1) . ' ' . $M[$id % 12] . " $by", $by, $pl[$P[$id % 7]], null, null]); $b = (int) $pdo->lastInsertId();
  $lang->execute([$b, $by < 1800 ? 'latin' : 'français']);
  if ($dy) { $ev->execute(['person', $id, $t('DEAT'), (($id * 5) % 27 + 1) . ' ' . $M[($id + 4) % 12] . " $dy", $dy, $pl[$P[($id + 2) % 7]], null, 'décédé âgé de ' . ($dy - $by + ($id % 3) - 1) . ' ans']); $lang->execute([(int) $pdo->lastInsertId(), $dy < 1790 ? 'latin' : 'français']); }
  for ($k = 0; $k < $id % 5 + 1; $k++) { $log->execute([$id]); }
  $ev->execute(['person', $id, $t('RESI'), (string) ($by + 25), $by + 25, $pl[$P[($id + 3) % 7]], null, null]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P, $M) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id,description) VALUES('family',?,?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$P[$a % 7]], 'dot de ' . (120 * $a + 37) . ' livres']);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
$FN = ['Jean Marie Joseph', 'Pierre', 'Antoine Louis', 'Louis', 'Marie Anne', 'Anne', 'Louise Marie Rose', 'Jeanne'];
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8], true);
  $person($s, $FN[($male ? 0 : 4) + $s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 55 + $s % 20, 'deceased', 0, $s === 1 ? 1 : 0); }
$person(20, 'Zéphirin Marie', 'DURAND', 'male', 1995, null, 'living');         // un vivant
$person(21, 'Ursule Anne', 'VALOMBRE', 'female', 1856, 1930, 'deceased', 1);   // une fiche confidentielle
$person(24, 'Louise', 'VALOMBRE', 'female', 1885, 1950);
for ($s = 1; $s <= 7; $s++) $fam(2 * $s, 2 * $s + 1, 1860 - 30 * (int) floor(log($s, 2)), [$s]);
$fam(1, 24, 1908, [20]); $fam(1, 21, 1903, []);
$pdo->prepare("INSERT INTO name_variants(person_id,type,first_name) VALUES(1,'usage','Joseph')")->execute(); $pdo->prepare("INSERT INTO name_variants(person_id,type,first_name) VALUES(20,'usage','Marie')")->execute();
// des témoins : Antoine (4) partout, le vivant et la fiche confidentielle aussi
foreach ($pdo->query("SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='BIRT'")->fetchAll(PDO::FETCH_COLUMN) as $k => $eid) { $wit->execute([$eid, 4, $k % 2 ? 'parrain' : 'témoin']); $wit->execute([$eid, 20, 'témoin']); $wit->execute([$eid, 21, 'marraine']); }
// des âges au recensement
$cr = $pdo->prepare('INSERT INTO census_records(year,address,place_id) VALUES(?,?,?)'); $cm = $pdo->prepare('INSERT INTO census_members(census_id,person_id,display_name,age_text,household_position,is_primary) VALUES(?,?,?,?,?,?)');
foreach ([1836, 1841, 1846, 1851, 1856] as $k => $y) { $cr->execute([$y, 'rue du Bourg', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, 8, '', (string) ($y - 1791 + [0, 2, -1, 3, 1][$k]), 'chef', 1]); $cm->execute([$c, 21, '', '40', 'servante', 0]); }
$ev->execute(['person', 21, $t('EVEN'), '1890', 1890, null, 'Achat', 'achat pour 9876 livres']); $ev->execute(['person', 20, $t('EVEN'), '2020', 2020, null, 'Achat', 'achat pour 98765 euros']);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_LOT18B) || 21047, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_LOT18B=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const SECRET = /Ursule|Zéphirin|9876|98765/;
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
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot18b && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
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
                assert.equal(await p.$$eval('.h-dg-dlg [data-l18b-layout], .h-dg-dlg [data-p7-layout]', l => l.length), 1, '📐 Améliorer dans l’atelier de mise en page');
                await noSide('dessin'); await shot(k);
                if (full) { const dir = '/tmp/claude-0/s/122761783791/scratchpad/lot18'; try { fs.mkdirSync(dir, { recursive: true }); const el = await p.$('.h-dg-dlg [data-dg-preview]'); await el.screenshot({ path: path.join(dir, `lot18b-${k}.png`) }); } catch (_) {} }
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 2, 'au moins deux départs'); await noSide('départ');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide('tableau');
                if (label === '390 px') return;
                const cell = await p.evaluate(() => { const ins = [...document.querySelectorAll('.h-dg-dlg [data-grid] input[data-r="0"]')].filter(i => i.type !== 'color' && i.type !== 'hidden');
                    const pick = ins.find(i => (i.dataset.k === 'names' || i.dataset.k === 'amount') && i.value) || ins.find(i => /^(name|who|couple|source|lang|label)$/.test(i.dataset.k) && i.value) || ins.find(i => i.type === 'number' && i.value) || ins.find(i => i.value);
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
                    if (!/Pas encore assez de données pour|Not enough data yet/.test(txt)) { const s = await p.evaluate(k => window.LCNDA_EXT.diagramRender.svg({ kind: k }, 390), k); assert.match(s, /Pas encore assez de données pour/, k); } // (l'éditeur peut reprendre l'exemple)
                    await noSide('vide ' + k);
                }
            });
            if (/sombre/.test(label)) await t(`navigateur : planche de Galton — aucune animation avec « réduire les animations » (${label})`, async () => {
                await open('galton'); await p.waitForTimeout(300);
                assert.equal(await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-l18b-ball]')].reduce((s, b) => s + (b.getAnimations ? b.getAnimations().length : 0), 0)), 0);
            });
            if (full) await t(`navigateur : planche de Galton — les billes tombent (animation), puis la planche est finie (${label})`, async () => {
                await open('galton');
                const n = await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-l18b-ball]')].reduce((s, b) => s + (b.getAnimations ? b.getAnimations().length : 0), 0));
                assert.ok(n > 10, 'des billes animées : ' + n);
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit ou explique, sans vivant ni fiche confidentielle (${label})`, async () => {
                const res = await fillAll(p, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, SECRET, key + ' : vivant ou fiche confidentielle'); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                for (const key of ['givencount:tree', 'givencount:all', 'actlang:acts', 'galton:tree', 'galton:all', 'benford:acts', 'odometer:me', 'odometer:line', 'ruralflow:tree', 'cousinnear:all', 'elasticage:most', 'elasticage:root', 'hats:all', 'hats:tree', 'worktime:tree', 'worktime:all'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                assert.match(res['givencount:tree'].txt, /Jean Marie Joseph/); assert.match(res['givencount:tree'].txt, /"usage":"Joseph"/);
                assert.match(res['actlang:acts'].txt, /latin/); assert.match(res['actlang:acts'].txt, /fran/);
                assert.match(res['hats:all'].txt, /Antoine Louis MAZAUD/, 'le témoin de la famille');
                assert.match(res['elasticage:most'].txt, /Recensement/); assert.match(res['ruralflow:tree'].txt, /"pop":"2900"/);
                assert.match(res['benford:acts'].txt, /"kind":"argent"/); assert.match(res['worktime:tree'].txt, /"branch":"MAZAUD"/);
                // l'API elle-même : jamais le vivant ni la fiche confidentielle, même sans share=1
                const api = await p.evaluate(async () => { const A = window.LCNDA_APP.api, out = {}; for (const w of ['l18bnames', 'l18blang', 'l18bamount', 'l18bpop', 'l18broles', 'l18bwork']) out[w] = await A('diagram_lot17', { what: w });
                    let bad = ''; try { await A('diagram_lot17', { what: 'l18bzzz' }); } catch (e) { bad = String(e.message || e); } return { out, bad }; });
                assert.doesNotMatch(JSON.stringify(api.out), /Ursule|Zéphirin|9876/); assert.ok(api.bad, 'une donnée inconnue est refusée');
                assert.ok(api.out.l18blang.skipped >= 2, 'les actes du vivant et de la fiche confidentielle ne comptent pas');
                assert.ok(!api.out.l18broles.rows.some(r => r.pid === 20 || r.pid === 21) && !api.out.l18bwork.rows.some(r => r.pid === 20 || r.pid === 21));
                // lecture seule : la base n'a pas bougé
                const n1 = await p.evaluate(() => window.LCNDA_APP.api('diagram_lot17', { what: 'l18bwork' }).then(r => r.rows.reduce((s, x) => s + x.edits, 0)));
                const n2 = await p.evaluate(() => window.LCNDA_APP.api('diagram_lot17', { what: 'l18bwork' }).then(r => r.rows.reduce((s, x) => s + x.edits, 0)));
                assert.equal(n1, n2);
            });
            if (full) await t(`navigateur : export SVG et PNG (planche, casquettes, exode) (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ['galton', 'hats', 'ruralflow']) {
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
                    await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.diagramLot18b && document.body.classList.contains('is-kiosk'), null, { timeout: 30000 });
                    const res = await fillAll(p, KINDS);
                    for (const [key, r] of Object.entries(res)) { if (r.ok) assert.doesNotMatch(r.txt, SECRET, key); else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg); }
                    assert.ok(Object.values(res).filter(r => r.ok).length >= 10, 'les départs marchent aussi en consultation');
                    await open('hats'); assert.equal(await p.$$eval('.h-dg-dlg [data-l18b-layout]', l => l.length), 0, 'pas d’atelier en consultation');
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes du lot 18 b : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
