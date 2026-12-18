'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Lot 18 a des diagrammes (assets/js/heritage-diagram-lot18a.js, lib/diagram_lot18a.php) : calendrier cosmique, courbe des joies et
 *    des peines, âge à la perte des parents, destin selon le rang de naissance, destins d'une génération, noms d'une femme, institutions
 *    d'une vie, échelle des qualités, portrait-robot de la lignée, fil improbable.
 *     node tests/test-diagrammes-lot18a.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_LOT18A=21018)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données » avec l'exemple) ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; un tableau changé change le dessin ; vide (« Pas encore
 *     assez de données pour… ») et textes piégés ; les calculs ; « Je veux représenter… » ; textes traduits (7 langues) ; index.php, api.php.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (4 générations, fratries, remariage, signalements, qualités,
 *     hôpital et caserne, un vivant, une fiche confidentielle), à 1440 px, 390 px et 390 px en sombre : tuiles dans la galerie, chaque
 *     sorte dans l'éditeur (dessin, réglages, « Partir des données », tableau, pas de défilement de côté), « Partir des données » sans
 *     vivant nommé ni fiche confidentielle, l'API elle-même, puis en mode consultation 🔒 ; export SVG et PNG ; 📐 ; aucune erreur JavaScript.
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
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js',
    'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js',
    'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-lot18a.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, L8 = ext.diagramLot18a, AS = ext.diagramAssistant;
const KINDS = L8.KINDS;
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => { const s = R.KINDS[k].sample(); return { kind: k, ...J(s) }; };
const rowsFor = (k, f) => { const out = {}; R.KINDS[k].grids.forEach(g => { out[g.key] = [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, f(c, i)]))); }); return out; };

async function sandbox() {
    await t(`les ${KINDS.length} nouvelles sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel, une seule donnée (et pourquoi)`, () => {
        assert.deepEqual(J(KINDS), ['l18cosmic', 'l18joys', 'l18orphans', 'l18rank', 'l18cohort', 'l18wnames', 'l18inst', 'l18quals', 'l18portrait', 'l18thread']);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k + ' : icône, nom, aide, groupe');
            assert.ok(['Frises', 'Généalogie', 'Couples et familles'].includes(K.group), k + ' groupe ' + K.group);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function');
            assert.ok(Array.isArray(K.grids) && K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux');
            assert.ok(Array.isArray(K.options) && K.options.length >= 2, k + ' : réglages');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 3 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple');
            assert.ok(K.vector && K.multi === false && K.multiWhy, k + ' : ✏ vectoriel, une seule donnée et pourquoi');
            assert.equal(typeof K.afterDraw, 'function', k + ' : 📐');
        }
        // rien n'existait déjà sous ces noms
        const before = ['lot17', 'lot17b', 'lot17c', 'lot17d', 'plus7', 'plus25', 'nouveaux5', 'vie'].map(f => src(`assets/js/heritage-diagram-${f}.js`)).join('\n');
        for (const k of KINDS) assert.doesNotMatch(before, new RegExp(`\\b${k}\\b`), k);
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE), sans marque', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w));
            assert.deepEqual(caps, [], k + ' : noms de famille en capitales'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni débordement', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${k} ${W}`); assert.match(svg, /<svg/);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] > 0 && +vb[2] > 0 && +vb[2] < 20000, `${k} ${W} : viewBox ${vb && vb[0]}`);
            // aucun texte ancré à gauche ne commence hors du dessin
            const xs = [...svg.matchAll(/<text x="(-?[\d.]+)"/g)].map(m => +m[1]); assert.ok(xs.every(x => x >= -1 && x <= +vb[1] + 1), `${k} ${W} : un texte hors du dessin (${Math.min(...xs)} / ${Math.max(...xs)})`);
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${o.k}=${v}`); }
            }
        }
    });
    await t('un tableau changé change le dessin (chaque sorte, chaque tableau)', () => {
        for (const k of KINDS) for (const g of R.KINDS[k].grids) {
            const s = sampleOf(k), before = R.svg(s, 800), rows = s[g.key]; assert.ok(rows?.length, `${k}/${g.key} : exemple rempli`);
            const numc = g.cols.find(c => c.type === 'number' && rows.some(r => Number.isFinite(Number(r[c.k])) && r[c.k] !== '')), txt = g.cols.find(c => /^(label|who|qual|fate|group|hair|place)$/.test(c.k));
            const s2 = J(s), s3 = J(s); if (txt) s2[g.key][0][txt.k] = txt.k === 'qual' ? 'écuyer' : txt.k === 'hair' ? 'roux' : 'ZORGLUB'; if (numc) s3[g.key][0][numc.k] = Number(rows[0][numc.k] || 1) * 3 + 7;
            assert.ok((txt && R.svg(s2, 800) !== before) || (numc && R.svg(s3, 800) !== before), `${k}/${g.key}`);
        }
    });
    await t('vide : « Pas encore assez de données pour… » et ce qu’il faut remplir ; lignes abîmées, réglages absurdes : jamais d’erreur', () => {
        for (const k of KINDS) {
            const s = R.svg({ kind: k }, 600); assert.match(s, /Pas encore assez de données pour/, k + ' : message vide'); assert.match(s, /ajoute|il faut|pour chaque/i, k + ' : quoi remplir');
            for (const W of [390, 900]) for (const spec of [{ kind: k }, { kind: k, ...rowsFor(k, () => '') }, { kind: k, rows: [null, 'x', 4, [], {}], lives: 'x', o: null },
                { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])) },
                { kind: k, ...sampleOf(k), o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                assert.doesNotMatch(R.svg(spec, W), /Dessin impossible|NaN/, `${k} ${W} ${JSON.stringify(spec).slice(0, 90)}`);
            }
        }
        const many = Array.from({ length: 1500 }, (_, i) => ({ who: 'W' + (i % 9), label: 'L' + i, date: String(1600 + i % 400), born: String(1600 + i % 300), died: String(1650 + i % 300), fatherDied: String(1620 + i % 300), motherDied: String(1630 + i % 300), family: 'F' + (i % 200),
            group: 'G' + (i % 5), fate: 'F' + (i % 9), count: '3', married: 'oui', husband: 'H' + i, from: String(1800 + i % 90), kind: 'ecole', gen: String(1 + i % 9), year: String(1700 + i % 200), qual: 'laboureur', hair: 'châtain', eyes: 'bleus', height: '165', siblings: '6', parents: '2', young: '1' }));
        for (const k of KINDS) { const t0 = Date.now(); assert.doesNotMatch(R.svg({ kind: k, rows: many, lives: many.slice(0, 9) }, 900), /NaN|Dessin impossible/, k); assert.ok(Date.now() - t0 < 6000, k + ' lent'); }
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const k of KINDS) {
            const spec = { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : /^(year|date|born|from|to|died)$/.test(c.k) ? String(1800 + i * 10) : TRAP + i)),
                o: Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            const s = R.svg(spec, 700); assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(javascript|expression\(/, k);
        }
    });
    await t('calculs : échelle cosmique, poids des moments, âge à la perte, rangs, destins, noms d’une femme, qualités, tailles, chance', () => {
        assert.deepEqual(J(L8.cosmicAt(0, '')), { m: 0, day: 1, dm: 0, h: 0, mi: 0 }); const end = L8.cosmicAt(1, ''); assert.equal(end.m, 11); assert.equal(end.day, 31); assert.equal(end.h, 23);
        const half = L8.cosmicAt(.5, ''); assert.equal(half.m, 6, 'le milieu de l’année : juillet'); assert.deepEqual(J(L8.cosmicAt(.5, 'day')), { h: 12, mi: 0 });
        assert.equal(L8.joyWeight('décès de sa mère'), -3); assert.equal(L8.joyWeight('mariage avec Jean'), 3); assert.equal(L8.joyWeight('naissance de Pierre'), 2); assert.equal(L8.joyWeight('rien'), 0);
        assert.equal(L8.lossAge(1800, 1810, 1870), 10); assert.equal(L8.lossAge(1800, 1799.5, ''), 0, 'posthume'); assert.ok(Number.isNaN(L8.lossAge(1800, 1850, 1820)), 'l’enfant meurt avant'); assert.ok(Number.isNaN(L8.lossAge(1800, 1780, 1870)));
        const RR = L8.rankRows({ rows: [{ who: 'A', family: 'F', born: '1800', died: '1870', married: 'oui', kids: '3', bplace: 'Murat', dplace: 'Murat' }, { who: 'B', family: 'F', born: '1802', died: '1805' }, { who: 'C', family: 'F', born: '1804', died: '1880', married: 'non', bplace: 'Murat', dplace: 'Paris' }] });
        assert.deepEqual(RR.map(x => x.rk), ['aine', 'r2', 'benj']); assert.equal(RR[0].out.married, 1); assert.equal(RR[0].out.stayed, 1); assert.equal(RR[1].out.young, 1); assert.equal(RR[1].out.married, 0); assert.equal(RR[2].out.left, 1);
        const S = J(L8.wnamesSegs({ maiden: 'LACOMBE', b: 1800, d: 1870, m: [{ y: 1820, h: 'MAZAUD', hd: 1830 }, { y: 1840, h: 'DURAND', hd: 1880 }] }, false).segs.map(g => [g.a, g.b, g.n]));
        assert.deepEqual(S, [[1800, 1820, 'LACOMBE'], [1820, 1830, 'épouse MAZAUD'], [1830, 1840, 'veuve MAZAUD'], [1840, 1870, 'épouse DURAND']]);
        assert.equal(L8.qualLevel('écuyer'), 6); assert.equal(L8.qualLevel('sieur, propriétaire'), 5); assert.equal(L8.qualLevel('honorable homme'), 4); assert.equal(L8.qualLevel('laboureur'), 3); assert.equal(L8.qualLevel('journalier'), 1); assert.ok(Number.isNaN(L8.qualLevel('zzz')));
        assert.equal(L8.heightCm('1 m 65'), 165); assert.equal(L8.heightCm('1,654 m'), 165.4); assert.equal(L8.heightCm('172 cm'), 172); assert.ok(Number.isNaN(L8.heightCm('grand')));
        assert.deepEqual(J(L8.readSignal('cheveux châtains, yeux gris, taille 1 m 62')), { hair: 'châtains', eyes: 'gris', cm: 162 });
        const T3 = L8.threadCalc({ rows: [{ gen: '3', siblings: '4', parents: '2' }, { gen: '2', siblings: '5', parents: '1' }] }); assert.ok(Math.abs(T3.chance - .1) < 1e-9, 'un sur deux puis un sur cinq'); assert.equal(T3.list[0].gen ?? T3.list[0].g, 3);
        assert.equal(L8.surnameOf('Marie LACOMBE'), 'LACOMBE'); assert.equal(L8.surnameOf('Jean de VALOMBRE'), 'VALOMBRE');
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, sans voler les phrases des autres', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind] of [['un calendrier cosmique', 'l18cosmic'], ['une vie en 24 heures', 'l18cosmic'], ['les joies et les peines', 'l18joys'], ['la perte des parents', 'l18orphans'], ['le droit d’aînesse', 'l18rank'],
            ['les destins d’une génération', 'l18cohort'], ['les noms d’une femme', 'l18wnames'], ['les institutions d’une vie', 'l18inst'], ['l’échelle des qualités', 'l18quals'], ['un portrait-robot', 'l18portrait'], ['la couleur des yeux', 'l18portrait'], ['le fil improbable', 'l18thread']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
        for (const [q, kind] of [['le jour et le mois des naissances', 'daymonth'], ['la famille et le climat', 'twotier'], ['de père en père', 'directline'], ['ma vie en semaines', 'lifeweeks'], ['les cernes d’une vie', 'treerings'], ['des vies alignées par âge', 'agealign'], ['la carrière de mon grand-père', 'career']])
            assert.equal(AS.suggest(q, D).items[0]?.kind, kind, q);
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(v?.ctx ? v.ctx + '|' + s : String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done, K.multiWhy].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
            for (const w of ext.diagramAssistantWords) if (KINDS.includes(w.kind)) seen.add(w.reason);
            ['Cette personne est vivante : ses dates ne sont pas prises. Choisis un ancêtre.', 'Améliorer dans l’atelier de mise en page', 'Le dessin dans une page, avec un titre et une légende à écrire', 'L’atelier de mise en page n’est pas disponible ici.'].forEach(x => seen.add(x));
            // les messages et textes de « Partir des données » (lus dans le fichier : ils ne passent pas tous dans le bac à sable)
            const js = src('assets/js/heritage-diagram-lot18a.js'); for (const m of js.matchAll(/i18n\('((?:[^'\\]|\\.)+)'/g)) seen.add(m[1].replace(/\\'/g, "'"));
            for (const m of js.matchAll(/\[\[?'[a-z0-9]+', '([^']+)'/g)) seen.add(m[1]);
            for (const m of js.matchAll(/empty\(W, fs, ((?:[^;'"]|'(?:[^'\\]|\\.)*')*)\)/g)) for (const q of m[1].matchAll(/'((?:[^'\\]|\\.)+)'/g)) seen.add(q[1]);
            [...L8.HAIR, ...L8.EYES].forEach(x => seen.add(x[0])); [...L8.RUNGS, ...L8.MONTHS, ...L8.FATES].forEach(x => seen.add(x)); [...L8.RANKS, ...L8.OUTS].forEach(x => seen.add(x[1])); L8.INST.forEach(x => seen.add(x[2]));
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Aurillac|Murat|Dienne|Allanche|Saint-Flour|Clermont-Ferrand|Paris|Lyon|°C)$|^(1 m \d\d|\d+ cm)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x] && !d[x.replace(/^\w+\|/, '')]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-lot18a.tsv')));
    });
    await t('index.php charge le fichier ; la route ; la règle des exports (share=1) ; lecture seule ; rien en ligne ; la FAQ', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-lot18a\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-lot18a.js') > idx.indexOf('heritage-diagram-lot17d.js'), 'après le lot 17');
        assert.match(src('lib/diagram_lot17.php'), /diagram_lot18a\.php/);
        const php = src('lib/diagram_lot18a.php'); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne'); assert.doesNotMatch(php, /CREATE TABLE|INSERT |UPDATE |DELETE |ALTER /i, 'lecture seule'); assert.match(php, /dn5_people/, 'sans vivant ni fiche confidentielle');
        const js = src('assets/js/heritage-diagram-lot18a.js'); assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|confirm\(|prompt\(|alert\(/); assert.match(js, /share: '1'/); assert.doesNotMatch(js, /Personne #|fiche n°/);
        assert.match(src('assets/js/heritage-more.js'), /Calendrier cosmique/, 'la FAQ');
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lot18a-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ (1) et ses ancêtres (Sosa 2 à 15), des fratries (frères et sœurs, dont des morts jeunes), le père remarié,
    // un vivant (VIVANTNOM) et une fiche confidentielle (SECRETNOM) qui ont tout : signalement, qualité, hôpital
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Lyon', 45.76, 4.84], ['Paris', 48.85, 2.35], ['Hospice de Saint-Flour', 45.03, 3.09]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$P = ['Aurillac', 'Murat', 'Lyon', 'Paris'];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start,prefix) VALUES(?,?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description) VALUES(?,?,?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0, $pref = '') use ($ins, $ev, $t, $pl, $P) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start, $pref]);
  $ev->execute(['person', $id, $t('BIRT'), "$by", $by, $pl[$P[$id % 2]], null, null]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), "$dy", $dy, $pl[$P[($id % 5 === 0) ? 3 : $id % 2]], null, null]);
  if ($g === 'male') $ev->execute(['person', $id, $t('OCCU'), (string) ($by + 25), $by + 25, null, ['journalier', 'laboureur', 'marchand', 'sieur et propriétaire'][$id % 4], null]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl['Murat']]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 40 + $s % 30, 'deceased', 0, $s === 1 ? 1 : 0, $s === 8 ? 'Sieur' : ''); }
// des frères et sœurs : morts jeunes, mariés, partis
$sib = [[30, 'Joseph', 'MAZAUD', 'male', 1852, 1854, 4], [31, 'Catherine', 'MAZAUD', 'female', 1855, 1920, 4], [32, 'Paul', 'MAZAUD', 'male', 1858, 1930, 4], [33, 'Rose', 'DURAND', 'female', 1823, 1826, 8], [34, 'François', 'MAZAUD', 'male', 1884, 1950, 2]];
$sibkids = []; foreach ($sib as [$id, $f, $l, $g, $by, $dy, $par]) { $person($id, $f, $l, $g, $by, $dy); $sibkids[$par][] = $id; }
$person(20, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living');      // un vivant
$person(21, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); // une fiche confidentielle
$person(22, 'Marguerite', 'DURAND', 'female', 1862, 1940);              // la seconde épouse du père
$person(35, 'Jean', 'LACOMBE', 'male', 1855, 1880);                     // le premier mari de la mère (veuve, remariée)
$fams = []; for ($s = 1; $s <= 7; $s++) { $kids = array_merge([$s], $sibkids[2 * $s] ?? []); $fams[$s] = $fam(2 * $s, 2 * $s + 1, 1860 - 30 * (int) floor(log($s, 2)), $kids); }
$fam(2, 22, 1893, []); $fam(35, 3, 1876, []); $fam(1, 20, 2020, []); $fam(1, 21, 1903, []);
$pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$fam(30, 21, 1880, []), 20]);
// des institutions : une caserne (type sûr), un hospice (le lieu le dit), un hôpital (seule une note en parle : probable) ; et pour le vivant et la fiche confidentielle
$mili = $t('_MILT') ?: $t('EVEN');
$ev->execute(['person', 2, $mili, '1870', 1870, null, 'Incorporé au 139e régiment', null]);
$ev->execute(['person', 2, $t('RESI'), '1915', 1915, $pl['Hospice de Saint-Flour'], 'Pensionnaire', null]);
$ev->execute(['person', 4, $t('EVEN'), '1858', 1858, null, 'Séjour', 'soigné à l’hôpital de Murat pour une fièvre']);
$ev->execute(['person', 20, $t('EVEN'), '2015', 2015, null, 'Séjour', 'opéré à l’hôpital (VIVANTNOM)']);
$ev->execute(['person', 21, $t('EVEN'), '1900', 1900, null, 'Séjour', 'soignée à l’hôpital (SECRETNOM)']);
// des signalements : un bloc « Signalement physique » et un dossier militaire ; une qualité « Titre, qualité, fonction »
$pdo->exec("INSERT INTO custom_block_defs(uid,name,fields_json) VALUES('b-sig','Signalement','[{\"key\":\"sig\",\"type\":\"physical\",\"label\":\"Signalement\"},{\"key\":\"q\",\"type\":\"titleq\",\"label\":\"Qualité\"}]')"); $bid = (int) $pdo->lastInsertId();
$be = $pdo->prepare('INSERT INTO custom_block_entries(block_id,person_id,data_json) VALUES(?,?,?)');
foreach ([[2, 'châtains', 'gris', 166], [4, 'blonds', 'bleus', 171], [20, 'noirs', 'verts', 180], [21, 'roux', 'bleus', 160]] as [$pid, $h, $e, $cm]) $be->execute([$bid, $pid, json_encode(['sig' => ['unit' => 'cm', 'cm' => $cm, 'hair' => $h, 'eyes' => $e], 'q' => ['kind' => 'qualite', 'text' => $pid === 4 ? 'honorable homme' : 'écuyer', 'when' => '1850']])]);
$pdo->prepare('UPDATE persons SET military_data=? WHERE id=?')->execute([json_encode(['cheveux' => 'bruns', 'yeux' => 'marron', 'taille' => '1 m 64', 'corps_armee_active' => '16e d’infanterie', 'classe_mobilisation' => '1879']), 1]);
$pdo->prepare('UPDATE persons SET military_data=? WHERE id=?')->execute([json_encode(['cheveux' => 'gris', 'yeux' => 'noirs', 'taille' => '1 m 90', 'classe_mobilisation' => '2013']), 20]);
$ev->execute(['person', 20, $t('OCCU'), '2018', 2018, null, 'écuyer (VIVANTNOM)', null]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_LOT18A) || 21018, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_LOT18A=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const fillAll = p => p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
        for (const k of kinds) { const K = R.KINDS[k];
            for (const [key] of K.app.sources) { if (key === 'ex') continue;
                try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 600);
                    out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
        return out; }, KINDS);
    const SECRET = /SECRETNOM|Ursule|VIVANTNOM|Zéphirin|\b1995\b|\b2015\b|\b2018\b|1 m 90|2013/;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true, deviceScaleFactor: 1 }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true, deviceScaleFactor: 1 }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', acceptDownloads: true, deviceScaleFactor: 1 }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot18a && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { kind, ...spec } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            await t(`navigateur : les tuiles des ${KINDS.length} sortes dans la galerie, avec leur vignette (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 });
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide();
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « Partir des données », tableau, 📐 ; une case changée se voit (${label})`, async () => {
                await open(k);
                const html = await preview(); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                await noSide('dessin');
                assert.ok(await p.evaluate(() => { const svg = document.querySelector('.h-dg-dlg [data-dg-preview] svg'), box = document.querySelector('.h-dg-dlg [data-dg-preview]'); return !!svg && svg.getBoundingClientRect().width <= box.getBoundingClientRect().width + 2; }), 'le dessin tient dans l’aperçu');
                if (SHOTS && label === '1440 px') { fs.mkdirSync(SHOTS, { recursive: true }); await (await p.$('.h-dg-dlg [data-dg-preview]')).screenshot({ path: path.join(SHOTS, `lot18a-${k}.png`) }); }
                if (SHOTS && label !== '1440 px') { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `lot18a-${k}-${tag}.png`) }); }
                if (!(await p.evaluate(() => document.body.classList.contains('is-kiosk')))) assert.ok(await p.$('.h-dg-dlg [data-p7-layout], .h-dg-dlg [data-l18a-layout]'), '📐 Améliorer dans l’atelier de mise en page');
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 3, 'au moins deux départs et l’exemple'); await noSide('départ');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide('tableau');
                if (label === '390 px') return;
                const cell = await p.evaluate(() => { const ins = [...document.querySelectorAll('.h-dg-dlg [data-grid="0"] input[data-r="0"]')].filter(i => i.type !== 'color' && i.type !== 'hidden');
                    const pick = ins.find(i => /^(label|who|qual|fate|group)$/.test(i.dataset.k) && i.value) || ins.find(i => i.type === 'number' && i.value) || ins.find(i => i.value);
                    return pick ? { k: pick.dataset.k, v: pick.value, type: pick.type } : null; });
                assert.ok(cell, 'une case à changer');
                const sel = `.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="${cell.k}"]`, nv = cell.k === 'qual' ? 'écuyer' : cell.type === 'number' ? String(Number(cell.v) * 3 + 7) : 'ZORGLUB';
                const before = await preview();
                await p.fill(sel, nv); await p.$eval(sel, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                assert.ok(await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 5000 }).then(() => true, () => false), 'le dessin a changé');
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/);
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit ou explique, sans vivant ni fiche confidentielle (${label})`, async () => {
                const res = await fillAll(p);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, SECRET, key + ' : vivant ou fiche confidentielle'); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                for (const key of ['l18cosmic:tree', 'l18cosmic:root', 'l18cosmic:fa', 'l18joys:fa', 'l18joys:root', 'l18orphans:tree', 'l18orphans:all', 'l18rank:all', 'l18rank:tree', 'l18cohort:two', 'l18cohort:three',
                    'l18wnames:line', 'l18wnames:remar', 'l18inst:tree', 'l18inst:all', 'l18quals:tree', 'l18quals:all', 'l18portrait:tree', 'l18portrait:all', 'l18thread:line', 'l18thread:mothers'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                assert.match(res['l18inst:tree'].txt, /caserne/); assert.match(res['l18inst:tree'].txt, /hospice/); assert.match(res['l18inst:tree'].txt, /"sure":"probable"/, 'l’hôpital, seulement dans une note : probable');
                assert.match(res['l18quals:tree'].txt, /honorable homme/); assert.match(res['l18quals:tree'].txt, /Sieur/);
                assert.match(res['l18portrait:tree'].txt, /châtains/); assert.match(res['l18portrait:tree'].txt, /1,64 m/, 'le dossier militaire');
                assert.match(res['l18wnames:remar'].txt, /veuve LACOMBE|LACOMBE/); assert.match(res['l18thread:line'].txt, /"siblings":"4"/, 'la fratrie du grand-père');
                assert.match(res['l18rank:all'].txt, /Joseph MAZAUD/);
                // l'API elle-même : jamais le vivant ni la fiche confidentielle, même sans share=1
                const api = await p.evaluate(async () => { const A = window.LCNDA_APP.api, out = []; for (const what of ['l18ainst', 'l18aquals', 'l18aphys']) { out.push(await A('diagram_lot17', { what, share: '1' })); out.push(await A('diagram_lot17', { what })); }
                    let bad = ''; try { await A('diagram_lot17', { what: 'l18azzz' }); } catch (e) { bad = String(e.message || e); } return { out, bad }; });
                assert.doesNotMatch(JSON.stringify(api.out), /SECRETNOM|VIVANTNOM|Ursule|Zéphirin|1 m 90/); assert.ok(api.bad, 'une donnée inconnue est refusée');
                assert.ok(api.out[0].rows.length >= 3 && api.out[2].rows.length >= 3 && api.out[4].rows.length >= 2, 'des lignes');
            });
            if (full) await t(`navigateur : « Prendre ces données » dans l’éditeur remplit le tableau (portrait-robot, fil improbable) (${label})`, async () => {
                for (const [k, key] of [['l18portrait', 'tree'], ['l18thread', 'line']]) {
                    await open(k); await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                    await p.selectOption('dialog[open] .h-dg-side [data-dg-kapp]', key); const before = await preview();
                    await p.click('dialog[open] .h-dg-side [data-dg-kappgo]');
                    await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 8000 });
                    const h = await preview(); assert.doesNotMatch(h, /NaN|Dessin impossible|VIVANTNOM|SECRETNOM/, k); assert.match(h, /MAZAUD/);
                }
            });
            if (full) await t(`navigateur : export SVG et PNG (cosmique, fil improbable, portrait-robot) (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ['l18cosmic', 'l18thread', 'l18portrait']) {
                    await open(k); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k); await closeAll(p);
                }
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll(p);
            await ctx.close();
        }
        // 🔒 en mode consultation : toujours ni vivant ni fiche confidentielle (et pas de 📐)
        await t('navigateur : mode consultation 🔒 — « Partir des données » sans vivant ni fiche confidentielle, pas de 📐', async () => {
            fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
            const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } }), p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            try {
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot18a, null, { timeout: 30000 });
                assert.ok(await p.evaluate(async () => !!(await window.LCNDA_APP.api('kiosk_state'))?.on), 'consultation active');
                const res = await fillAll(p); let okN = 0;
                for (const [key, r] of Object.entries(res)) { if (r.ok) { okN++; assert.doesNotMatch(r.txt, SECRET, key); } else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg); }
                assert.ok(okN >= 10, 'des départs remplis en consultation : ' + okN);
                const api = await p.evaluate(async () => Promise.all(['l18ainst', 'l18aquals', 'l18aphys'].map(what => window.LCNDA_APP.api('diagram_lot17', { what }))));
                assert.doesNotMatch(JSON.stringify(api), /SECRETNOM|VIVANTNOM|Ursule|Zéphirin/);
                await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'l18thread' })); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 });
                if (await p.evaluate(() => document.body.classList.contains('is-kiosk'))) assert.equal(await p.$('.h-dg-dlg [data-l18a-layout]'), null, 'pas de 📐 en consultation');
                assert.deepEqual(errors, []);
            } finally { await ctx.close(); fs.rmSync(path.join(dir, 'consultation.json'), { force: true }); }
        });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes du lot 18 a : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
