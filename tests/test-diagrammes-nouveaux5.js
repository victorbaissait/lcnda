'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Douze diagrammes de plus (assets/js/heritage-diagram-nouveaux5.js, lib/diagram_nouveaux5.php) : arbre papillon, arbre en H,
 *    ancêtres face aux guerres, face à la moyenne, âges arrondis, filiations particulières, histoire d'une maison, voisins,
 *    parcours militaire, écoles et diplômes, départs à l'étranger, tableau périodique.
 *     node tests/test-diagrammes-nouveaux5.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_N5=21015)
 *  1. Bac à sable : chaque sorte (icône, groupe demandé, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données ») ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; vide → un message qui dit quoi ajouter ;
 *     les calculs (âges d'être mobilisé, ★ seulement si un service est noté, Whipple, papillon père à gauche, H noms seuls à 9-10
 *     générations, symboles du tableau périodique, voisins revus, étapes militaires et départs) ; textes traduits ; index.php, api.php.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (ancêtres, recensements dans l'ordre, résidences, soldats,
 *     émigrés, écoles, adoption, jumeaux, âges écrits, un vivant, une fiche confidentielle), à 1440 px, 390 px et 390 px en sombre :
 *     tuiles dans la galerie, chaque sorte dessinée dans l'éditeur, état vide, « Partir des données » sans vivant nommé ni fiche
 *     confidentielle, export SVG et PNG, pas de défilement de côté, aucune erreur JavaScript.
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
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-nouveaux5.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, N5 = ext.diagramNouveaux5;
const KINDS = ['butterfly', 'htree', 'warsage', 'vsaverage', 'heaping', 'filiations', 'househist', 'neighbours', 'milirun', 'schooling', 'emigrun', 'periodic'];
const GROUP = { butterfly: 'Généalogie', htree: 'Généalogie', warsage: 'Frises', vsaverage: 'Vie et mort', heaping: 'Ma recherche', filiations: 'Couples et familles', househist: 'Lieux', neighbours: 'Lieux', milirun: 'Frises', schooling: 'Ma recherche', emigrun: 'Lieux', periodic: 'Généalogie' };
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);

async function sandbox() {
    await t('les 12 sortes : icône, groupe demandé, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel', () => {
        assert.deepEqual(J(N5.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP[k], k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.ok(K.vector, k);
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.length >= 2 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »'); }
        const before = ['lot17', 'lot17b', 'lot17c', 'lot17d', 'nouveaux', 'nouveaux1', 'nouveaux2', 'nouveaux3', 'nouveaux4', 'manquants'].map(f => src(`assets/js/heritage-diagram-${f}.js`)).join('');
        for (const k of KINDS) assert.doesNotMatch(before, new RegExp(`\\b${k}: \\{icon`), k + ' : nom libre');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE)', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample().rows || R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni « #id »', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = svgOf(s, W); assert.doesNotMatch(svg.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, ''), BAD, `${k} ${W}`);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[2] > 80 && +vb[2] < 20000, `${k} ${W} : ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Murat'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(svgOf(sp, W), /NaN|Dessin impossible|undefined/, `${k} ${W} ${o.k}=${v}`); } }
        }
    });
    await t('vide : un message clair qui dit quoi ajouter (jamais un dessin blanc), et rien ne casse', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            const s = svgOf({ kind: k }, W); assert.match(s, /<text[^>]*>[^<]*(Ajoute|ajoute)[^<]*</, `${k} ${W} : message`);
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', sosa: 'x', year: 'zzz', age: -5 }] }]) assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('🦋 papillon : le père et sa lignée à gauche, la mère à droite', () => {
        const s = svgOf(sampleOf('butterfly'), 1000), x = n => Number(s.match(new RegExp(`data-n5-bf="${n}"><title>[^<]*</title><rect x="([\\d.]+)"`))[1]);
        assert.ok(x(2) < x(1) && x(4) < x(2) && x(5) < x(2), 'père et ses parents à gauche'); assert.ok(x(3) > x(1) && x(6) > x(3) && x(7) > x(3), 'mère à droite');
    });
    await t('⊞ arbre en H : page carrée ; noms et dates à 8 générations, noms seuls à 9-10', () => {
        const rows = ext.diagramLot17.H.sampleAnc(10), at = g => svgOf({ kind: 'htree', rows, o: { gens: g } }, 900);
        const s8 = at(8), vb = s8.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb, 'viewBox');
        assert.equal((s8.match(/data-n5-h="/g) || []).length, 255); assert.match(s8, /data-n5-h="200"><title>[^<]*<\/title><text[^>]*>[^<]+<\/text><text/, 'dates à 8');
        const s10 = at(10); assert.equal((s10.match(/data-n5-h="/g) || []).length, 1023); assert.doesNotMatch(s10, /data-n5-h="200"><title>[^<]*<\/title><text[^>]*>[^<]+<\/text><text/, 'noms seuls à 10');
    });
    await t('⚔ guerres : en âge d’être mobilisé selon l’âge réglé ; ★ seulement avec un service noté ; femmes distinguées', () => {
        const s = svgOf(sampleOf('warsage'), 900); // Antoine MAZAUD 1880 : Première Guerre mondiale (34-38 ans), service 1914-1918
        assert.match(s, /data-n5-war="5-3" data-n5-served="1">/); assert.match(s, /34–38/);
        assert.doesNotMatch(s, /data-n5-war="6-3" data-n5-served/, 'Louise DURAND : pas de service noté'); assert.match(s, /data-n5-war="6-3"/, '… mais du même âge');
        assert.doesNotMatch(s, /data-n5-war="0-3"/, 'Jean MAZAUD (1785–1850) : mort avant');
        const s2 = svgOf({ ...sampleOf('warsage'), o: { ageMin: 18, ageMax: 30 } }, 900); assert.doesNotMatch(s2, /data-n5-war="5-3"/, 'à 30 ans au plus : Antoine en est sorti');
        assert.doesNotMatch(svgOf({ ...sampleOf('warsage'), o: { women: 'hide' } }, 900), /♀ Louise/);
        assert.match(s, /pas une participation/);
    });
    await t('⁰⁵ âges arrondis : part des âges finissant par 0 ou 5 et indice de Whipple', () => {
        assert.equal(N5.whipple([25, 30, 35, 40, 45]), 500); assert.equal(N5.whipple([23, 24, 25, 26, 27, 28, 29, 30, 31, 32]), 100); assert.ok(Number.isNaN(N5.whipple([30])));
        const s = svgOf({ kind: 'heaping', rows: [30, 40, 50, 35, 31].map((a, i) => ({ name: 'Jean MAZAUD', year: String(1850 + i * 10), age: String(a), src: 'Recensement' })) }, 800);
        assert.match(s, /data-share="80" data-whipple="400"/); assert.match(s, /data-n5-flag="0"/, 'Jean MAZAUD signalé');
        assert.match(svgOf({ ...sampleOf('heaping'), o: { by: 'src' } }, 800), /Mariage/);
    });
    await t('🏘 voisins, 🎖 militaire, 🚢 départs, ⚛ tableau périodique, 🤝 filiations : les calculs', () => {
        const nb = svgOf(sampleOf('neighbours'), 800); assert.ok((nb.match(/data-n5-again="1"/g) || []).length >= 4, 'voisins revus');
        assert.equal(N5.milKind('MIIN', ''), 'incorporation'); assert.equal(N5.milKind('', 'Blessé à Verdun'), 'blessure'); assert.equal(N5.milKind('MIAW', ''), 'decoration'); assert.equal(N5.milKind('', 'Démobilisé'), 'liberation'); assert.equal(N5.milKind('', 'Campagne contre l’Allemagne'), 'campagne');
        assert.equal(N5.emiKind('EMIG', ''), 'depart'); assert.equal(N5.emiKind('', 'Retour au pays'), 'retour'); assert.equal(N5.emiKind('NATU', ''), 'naturalisation');
        const txt = 'Embarqué au Havre sur le navire Ville de Paris pour New York'; assert.equal(txt.match(N5.PORT_RX)[1].trim(), 'Havre'); assert.equal(txt.match(N5.SHIP_RX)[1].trim(), 'Ville de Paris');
        assert.equal(N5.symbolOf('Jean MAZAUD'), 'Jm'); assert.equal(N5.symbolOf('Personne vivante'), '?'); assert.equal(N5.branchOf(9), 4); assert.equal(N5.branchOf(13), 6);
        const per = svgOf(sampleOf('periodic'), 900); assert.equal((per.match(/data-n5-el="/g) || []).length, 31); assert.match(per, />Jm</);
        assert.notEqual(svgOf({ ...sampleOf('periodic'), o: { colorBy: 'trade' } }, 900), per, 'couleur par métier');
        const fil = svgOf(sampleOf('filiations'), 800); assert.match(fil, /data-kind="jumeaux"/); assert.match(fil, /Génération 1 \(la personne de départ\)|Génération 2/);
        const emi = svgOf(sampleOf('emigrun'), 800); assert.match(emi, /data-n5-dec="1850" data-n="1"/); assert.match(emi, /navire : Ville de Paris/);
        assert.doesNotMatch(svgOf({ ...sampleOf('emigrun'), o: { decades: false } }, 800), /data-n5-dec/);
        const mil = svgOf(sampleOf('milirun'), 800); assert.equal((mil.match(/data-n5-lane="/g) || []).length, 2); assert.match(mil, /data-n5-ev="blessure"/);
        const avg = svgOf(sampleOf('vsaverage'), 800); assert.match(avg, /data-n5-fr="1"/, 'repère français'); assert.match(avg, /<a href="https:\/\/www\.persee\.fr\/collection\/pop"[^>]*>/, 'source ↗');
        const avgNo = svgOf({ ...sampleOf('vsaverage'), rows: sampleOf('vsaverage').rows.map(r => ({ ...r, frLo: '', frHi: '' })) }, 800); assert.doesNotMatch(avgNo, /data-n5-fr/, 'sans repère : rien d’inventé');
        assert.match(svgOf(sampleOf('househist'), 800), /data-n5-house="0-2"/);
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Murat|Murat, 4 rue du Bourg|Sosa)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-nouveaux5.tsv')));
    });
    await t('index.php charge le fichier après le lot 17 ter ; api.php a la route ; rien en ligne', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-nouveaux5\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-nouveaux5.js') > idx.indexOf('heritage-diagram-lot17d.js'));
        assert.match(src('lib/diagram_lot17.php'), /diagram_nouveaux5\.php/);
        const php = src('lib/diagram_nouveaux5.php'); assert.match(php, /dl17_hidden/); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne');
        const js = src('assets/js/heritage-diagram-nouveaux5.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/, 'pas de requête'); assert.match(js, /share: '1'/); assert.match(js, /is-kiosk/, 'liens cachés en borne');
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-n5-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Le Havre', 49.49, 0.11], ['New York', 40.71, -74.0]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description,address) VALUES(?,?,?,?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0, $bt = null) use ($ins, $ev, $t, $pl) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), $bt ?? "3 mai $by", $by, $pl['Aurillac'], '', '', '']);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), "9 juin $dy", $dy, $pl['Murat'], '', '', '']);
  if ($g === 'male') $ev->execute(['person', $id, $t('OCCU'), (string) ($by + 25), $by + 25, null, ['cultivateur', 'forgeron', 'tisserand', 'meunier'][$id % 4], '', '']); };
$fam = function ($a, $b, $y, $kids, $rel = 'biological') use ($pdo, $t, $pl) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl['Murat']]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, $rel, $rel]); return $f; };
for ($s = 1; $s <= 31; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8, 16], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 50 + $s % 25, 'deceased', 0, $s === 1 ? 1 : 0); }
for ($s = 1; $s <= 15; $s++) $fam(2 * $s, 2 * $s + 1, 1880 - 30 * (int) floor(log($s, 2)) - 2, [$s]);
$person(40, 'Paul', 'MAZAUD', 'male', 1855, 1930, 'deceased', 0, 0, '12 août 1855'); $person(41, 'Pauline', 'MAZAUD', 'female', 1855, 1931, 'deceased', 0, 0, '12 août 1855'); // des jumeaux (enfants de 4 et 5)
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 40 FROM families WHERE partner1_id=4'); $pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 41 FROM families WHERE partner1_id=4');
$person(42, 'Joseph', 'DURAND', 'male', 1890, 1960); $fam(2, 3, 1895, [42], 'adopted'); // un enfant adopté
$person(20 + 30, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living'); $person(52, 'Louise', 'VALOMBRE', 'female', 1885, 1950); $fam(1, 52, 1905, [50]);
$person(51, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1);
// soldats, émigrés, écoles, adoption, âges écrits ; la fiche confidentielle et le vivant ont aussi les leurs (jamais montrés)
foreach ([[2, 'MIIN', 1870, 'Incorporé au 6e régiment de ligne'], [2, 'MISE', 1870, 'Campagne contre l’Allemagne, blessé à Gravelotte'], [2, 'MIAW', 1871, 'Médaille militaire'], [2, 'MIDE', 1875, ''], [1, 'MIIN', 1900, 'Classe 1900'], [51, 'MIIN', 1876, 'SECRETNOM'], [50, 'MIIN', 2015, 'VIVANTNOM']] as [$id, $tag, $y, $d])
  $ev->execute(['person', $id, $t($tag), "$y", $y, null, '', $d, '']);
$ev->execute(['person', 16, $t('EMIG'), '1857', 1857, $pl['Le Havre'], 'Départ', 'Embarqué au Havre sur le navire Ville de Paris pour New York', '']);
$ev->execute(['person', 16, $t('IMMI'), '1857', 1857, $pl['New York'], 'Arrivée', '', '']); $ev->execute(['person', 16, $t('EMIG'), '1870', 1870, $pl['Aurillac'], 'Retour au pays', '', '']);
$ev->execute(['person', 51, $t('EMIG'), '1880', 1880, $pl['Le Havre'], 'SECRETNOM', '', '']);
$ev->execute(['person', 1, $t('GRAD'), '1892', 1892, null, 'Certificat d’études', '', '']); $ev->execute(['person', 2, $t('EDUC'), '1860', 1860, null, 'École communale', '', '']); $ev->execute(['person', 50, $t('GRAD'), '2013', 2013, null, 'VIVANTNOM', '', '']);
$ev->execute(['person', 42, $t('ADOP'), '1896', 1896, null, 'Adoption', '', '']);
foreach ([[4, 1880, 40], [5, 1881, 45], [8, 1850, 30], [9, 1850, 35]] as [$id, $y, $a]) $ev->execute(['person', $id, $t('DEAT'), "$y", $y, null, '', "décédé âgé de $a ans", '']);
foreach ([[2, 1890], [2, 1900], [4, 1870]] as [$id, $y]) $ev->execute(['person', $id, $t('RESI'), "$y", $y, $pl['Murat'], '', '', '4 rue du Bourg']);
// des recensements : la rue du Bourg à Murat, trois ménages dans l'ordre de la liste, trois années ; un recensement récent (vivant)
$cr = $pdo->prepare('INSERT INTO census_records(year,address,place_id) VALUES(?,?,?)'); $cm = $pdo->prepare('INSERT INTO census_members(census_id,person_id,display_name,age_text,household_position,is_primary) VALUES(?,?,?,?,?,?)');
foreach ([1886, 1891, 1896] as $y) {
  $cr->execute([$y, '2 rue du Bourg', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, null, 'Jacques LACOMBE', (string) round(($y - 1840) / 5) * 5, 'chef', 1]);
  $cr->execute([$y, '4 rue du Bourg', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, 2, '', (string) ($y - 1850), 'chef', 1]); $cm->execute([$c, 3, '', (string) (round(($y - 1851) / 5) * 5), 'épouse', 0]); $cm->execute([$c, 1, '', (string) ($y - 1880), 'fils', 0]); $cm->execute([$c, 51, '', '30', 'servante', 0]);
  $cr->execute([$y, '6 rue du Bourg', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, null, 'François VALOMBRE', (string) ($y - 1830), 'chef', 1]); }
$cr->execute([1990, 'rue Neuve', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, null, 'Gaston RECENTNOM', '30', 'chef', 1]); $cm->execute([$c, 50, '', '0', 'fils', 0]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_N5) || 21015, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_N5=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base, { timeout: 60000 });
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramNouveaux5 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            await t(`navigateur : les tuiles des 12 sortes dans la galerie (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, départs, état vide (${label})`, async () => {
                await open(k);
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField), pas le natif');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); await noSide('départ');
                await open(k, { rows: [], wars: [], sources: [] });
                const e = await preview(); assert.match(e, /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); await noSide('vide');
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit, sans vivant nommé ni fiche confidentielle (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of kinds) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 700);
                                out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    assert.ok(r.ok, key + ' : ' + r.msg);
                    assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin|RECENTNOM|Gaston|\b1995\b|\b2013\b|\b2015\b/, key + ' : vivant nommé ou daté');
                    assert.doesNotMatch(r.txt.replace(/="#[0-9a-f]{3,8}"/gi, ''), /fiche n°|"#\d+"|>#\d+</, key + ' : jamais « #id » ni « fiche n° »');
                }
                assert.match(res['milirun:all'].txt, /data-n5-ev="incorporation"/); assert.match(res['milirun:all'].txt, /data-n5-ev="decoration"/); assert.match(res['milirun:all'].txt, /data-n5-ev="liberation"/);
                assert.match(res['emigrun:all'].txt, /"port":"Havre"/); assert.match(res['emigrun:all'].txt, /"ship":"Ville de Paris"/); assert.match(res['emigrun:all'].txt, /"kind":"retour"/);
                assert.match(res['schooling:all'].txt, /Certificat d’études/); assert.match(res['filiations:all'].txt, /"kind":"jumeaux"/); assert.match(res['filiations:all'].txt, /"kind":"adopte"/);
                assert.match(res['heaping:all'].txt, /data-n5-heap="0"/); assert.match(res['househist:tree'].txt, /4 rue du Bourg/); assert.match(res['househist:tree'].txt, /"kind":"resi"/);
                assert.match(res['neighbours:tree'].txt, /Jacques LACOMBE/); assert.match(res['neighbours:tree'].txt, /François VALOMBRE/); assert.match(res['neighbours:tree'].txt, /data-n5-again="1"/);
                assert.match(res['warsage:tree'].txt, /guerre franco-allemande|Première Guerre mondiale/); assert.match(res['warsage:tree'].txt, /data-n5-served="1"/, 'Pierre MAZAUD : service noté en 1870');
                assert.match(res['vsaverage:tree'].txt, /"measure":"death"/); assert.match(res['periodic:tree'].txt, /data-n5-el="31"/); assert.match(res['htree:tree'].txt, /data-n5-h="31"/);
                assert.match(res['butterfly:tree'].txt, /data-n5-bf="3"/);
                const api = await p.evaluate(async () => { const A = window.LCNDA_APP.api, out = [];
                    for (const [what, x] of [['n5events', { theme: 'mili' }], ['n5events', { theme: 'emig' }], ['n5events', { theme: 'educ' }], ['n5census', {}], ['n5ages', {}], ['n5filiation', {}]]) out.push(await A('diagram_lot17', { what, ...x }));
                    let bad = ''; try { await A('diagram_lot17', { what: 'n5events', theme: 'zzz' }); } catch (e) { bad = String(e.message || e); }
                    return { out, bad }; });
                assert.doesNotMatch(JSON.stringify(api.out), /SECRETNOM|VIVANTNOM|RECENTNOM|Ursule|Zéphirin/); assert.ok(api.bad, 'un thème inconnu est refusé');
            });
            if (full) await t(`navigateur : export SVG et PNG des 12 sortes (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of KINDS) {
                    await open(k); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
                }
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Douze diagrammes de plus : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
