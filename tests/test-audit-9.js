#!/usr/bin/env node
/* 🧮 Audit « les calculs sont-ils justes » : les nombres recalculés à la main, sans navigateur.
 *  1. 👪 Le père et la mère (lib/filiation.php) : un beau-parent n'est jamais Sosa 2, un parent adoptif ne prend qu'une place
 *     restée vide, un parent de sexe inconnu prend la place libre — et tous les écrans qui numérotent (Sosa, pastilles,
 *     cartes perso, « Que manque-t-il ? », tableau de bord) donnent les mêmes numéros.
 *  2. 🔁 La consanguinité (Wright) : enfant de cousins germains 1/16, de doubles cousins germains 1/8, avec l'implexe ;
 *     le serveur (filiation_kinship, 🔗 « Fallait-il une dispense ? ») et le navigateur (app-diagram-plus-core.js) d'accord,
 *     même sur un arbre complet de 13 générations.
 *  3. 🧬 ADN : la table du Shared cM Project v4 (mars 2020) partout la même, et « 📍 Placer un cousin » met l'ancêtre commun
 *     plus haut pour une correspondance plus âgée (oncle) que pour une plus jeune (neveu).
 *  4. 🔗 Les mots des liens : « cousin au 5e degré » en français (compte de l'Église), « degré 4 » dans les autres langues ;
 *     un parent inconnu ne fait pas un demi-frère.
 *  5–10. 💶 représentation (droits de succession), 📅 fin du calendrier républicain, 🕰 âge révolu, 8 mai, d'Aboville, cousinade.
 *  11. 📊 La médiane d'un nombre pair de valeurs est la moyenne des deux du milieu (questions, berceau, registres, trésors).
 *  12. 🧬 « Recherche par lien de parenté » et les cartes : un beau-père n'est pas un ancêtre, son fils n'est pas un frère.
 *  13. 🔢 « SOSA manquants proches » ne montre pas deux fois le même manquant (implexe), comme la liste SOSA.
 *  14. 📢 La sonie (LUFS) : le Studio son et le montage donnent le même nombre, celui de la norme (UIT-R BS.1770).
 *     node tests/test-audit-9.js
 */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.join(__dirname, '..');
const php = findPhp([devBundledPhp()]) || 'php';
let fails = 0, done = 0;
const t = (name, fn) => { try { fn(); done++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

/* ═════════ une petite base avec les cas qui piègent ═════════ */
const P = []; // id, prénom, nom, sexe
const add = (id, first, last, g) => { P.push(`INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(${id},'${first}','${last}','${g}','deceased',${id === 1 ? 1 : 0});`); return id; };
add(1, 'Enfant', 'MAZAUD', 'male');
add(2, 'Pierre', 'MAZAUD', 'male'); add(3, 'Marie', 'LACOMBE', 'female');       // les parents de sang
add(4, 'Louis', 'LACOMBE', 'male');                                             // le beau-père (saisi en premier)
add(5, 'Jean', 'DURAND', 'male'); add(6, 'Anne', 'DURAND', 'female');           // les parents adoptifs
add(7, 'Antoine', 'MAZAUD', 'male'); add(8, 'Jeanne', 'VALOMBRE', 'female');    // les parents du père
add(9, 'Claude', 'LACOMBE', 'unknown'); add(10, 'Rose', 'LACOMBE', 'female');          // le parent de sexe inconnu, et la mère
add(11, 'Adopté', 'DURAND', 'male'); add(12, 'Beau-fils', 'LACOMBE', 'male');
const F = [];
const fam = (id, a, b, kids) => { F.push(`INSERT INTO families(id,partner1_id,partner2_id) VALUES(${id},${a || 'NULL'},${b || 'NULL'});`); kids.forEach(([c, r1, r2], i) => F.push(`INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2,position) VALUES(${id},${c},'${r1}','${r2}',${i + 1});`)); };
fam(1, 4, 3, [[1, 'step', 'biological']]);        // le beau-père d'abord : il ne doit JAMAIS être Sosa 2
fam(2, 2, 3, [[1, 'biological', 'biological']]);
fam(3, 5, 6, [[1, 'adopted', 'adopted'], [11, 'adopted', 'adopted']]); // 11 : adopté seulement → ses parents adoptifs comptent
fam(4, 7, 8, [[2, 'biological', 'biological']]);
fam(5, 9, 10, [[3, 'biological', 'biological']]); // 9 : sexe inconnu → il prend la place du père (Sosa 6)
fam(6, 4, 3, [[12, 'step', 'step']]);             // 12 : deux beaux-parents → aucun ancêtre
// cousins germains mariés : leur enfant F = 1/16
let id = 20; const n = (first, last, g) => add(id++, first, last, g);
const a1 = n('Souche', 'VALOMBRE', 'male'), b1 = n('Souche', 'DURAND', 'female');
const c1 = n('Fils', 'VALOMBRE', 'male'), d1 = n('Fille', 'VALOMBRE', 'female');
const e1 = n('Cousin', 'VALOMBRE', 'male'), f1 = n('Cousine', 'MAZAUD', 'female');
const g1 = n('Époux', 'VALOMBRE', 'male'), h1 = n('Épouse', 'MAZAUD', 'female');
fam(20, a1, b1, [[c1, 'biological', 'biological'], [d1, 'biological', 'biological']]);
fam(21, c1, h1, [[e1, 'biological', 'biological']]);
fam(22, g1, d1, [[f1, 'biological', 'biological']]);
// le couple de cousins germains et leur enfant (100) : Sosa 8 et 14 sont le même homme, 9 et 15 la même femme
add(100, 'Enfant', 'VALOMBRE', 'male'); add(101, 'Bisaïeule', 'DURAND', 'female');
fam(23, e1, f1, [[100, 'biological', 'biological']]);
fam(24, 0, 101, [[b1, 'biological', 'biological']]); // la mère de la souche : Sosa 19, et 31 de l'autre côté
// doubles cousins germains : deux frères épousent deux sœurs → F = 1/8
const a2 = n('Aïeul', 'MAZAUD', 'male'), b2 = n('Aïeule', 'MAZAUD', 'female');
const a3 = n('Aïeul', 'LACOMBE', 'male'), b3 = n('Aïeule', 'LACOMBE', 'female');
const s1 = n('Frère', 'MAZAUD', 'male'), s2 = n('Frère', 'MAZAUD', 'male');
const t1 = n('Sœur', 'LACOMBE', 'female'), t2 = n('Sœur', 'LACOMBE', 'female');
const k1 = n('Double', 'MAZAUD', 'male'), k2 = n('Double', 'MAZAUD', 'female');
fam(30, a2, b2, [[s1, 'biological', 'biological'], [s2, 'biological', 'biological']]);
fam(31, a3, b3, [[t1, 'biological', 'biological'], [t2, 'biological', 'biological']]);
fam(32, s1, t1, [[k1, 'biological', 'biological']]);
fam(33, s2, t2, [[k2, 'biological', 'biological']]);
fam(34, k1, k2, []);                               // le couple de doubles cousins germains

// le fils d'un homme épouse la fille de sa seconde femme : beau-frère et belle-sœur, aucun ancêtre commun par le sang
add(200, 'Veuf', 'DURAND', 'male'); add(201, 'Première', 'MAZAUD', 'female'); add(202, 'Seconde', 'LACOMBE', 'female'); add(203, 'Fils', 'DURAND', 'male'); add(204, 'Belle-fille', 'VALOMBRE', 'female');
fam(40, 200, 201, [[203, 'biological', 'biological']]); fam(41, 200, 202, [[204, 'step', 'biological']]); fam(42, 203, 204, []);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit9-'));
fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
const sqlFile = path.join(dir, 'base.sql');
// deux vies datées (20 et 80 ans) et trois lieux de naissance : Tulle (l'enfant), Brive (son père), Lille (sa mère)
const ev = (pid, tag, year, place) => `INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',${pid},(SELECT id FROM event_types WHERE gedcom_tag='${tag}' LIMIT 1),'${year}',${year},${place || 'NULL'});`;
const EV = ["INSERT INTO places(id,name,latitude,longitude) VALUES(9001,'Tulle',45.267,1.767),(9002,'Brive',45.159,1.533),(9003,'Lille',50.63,3.06);",
    ev(1, 'BIRT', 1850, 9001), ev(2, 'BIRT', 1820, 9002), ev(2, 'DEAT', 1840), ev(3, 'BIRT', 1810, 9003), ev(3, 'DEAT', 1890)];
fs.writeFileSync(sqlFile, 'PRAGMA foreign_keys=OFF;\n' + P.join('\n') + '\n' + F.join('\n') + '\n' + EV.join('\n'));
const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9'};
const run = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, env, encoding: 'utf8', maxBuffer: 1 << 26}); if (r.status !== 0) throw new Error((r.stderr || r.stdout || '').slice(-2000)); return r.stdout; };
run(`require 'lib/bootstrap.php'; init_empty_database(); db()->exec(file_get_contents(${JSON.stringify(sqlFile)})); echo 'ok';`);

const PHP = JSON.parse(run(`require 'lib/bootstrap.php'; require 'tests/api_functions.php';
    foreach (['filiation', 'lot_o', 'research', 'cartes_perso', 'research_gaps', 'tableau_de_bord_plus', 'diagram_genea', 'diagram_vie', 'recherche_outils', 'carte_options_plus'] as $f) { require_once APP_ROOT . "/lib/\$f.php"; }
    $pdo = db(); $out = [];
    $out['filiation'] = filiation_parents($pdo, [1, 11, 12]);
    $out['sosa_parent_ids'] = sosa_parent_ids($pdo, 1);
    $out['sosa'] = sosa_positions($pdo, 1)['positions'];
    $out['mcp_sosa'] = mcp_sosa($pdo);
    $out['gaps'] = gaps_positions($pdo, 1, 3)['positions'] ?? [];
    $out['implexe'] = array_map(static fn(\$g) => [\$g['generation'], \$g['slots'], \$g['people']], implexe_data($pdo, 1, 4)['generations']);
    $out['goals'] = dashplus_goal_values($pdo);
    $out['progress'] = dashboard_sosa_progress($pdo);
    $out['dab_beaupere'] = daboville_positions($pdo, 4)['positions'];
    require_once APP_ROOT . '/lib/cousinade.php'; require_once APP_ROOT . '/lib/question_more.php';
    $g = cous_graph($pdo);
    $out['cous_parents'] = ['1' => array_map('intval', array_keys($g['parents'][1] ?? [])), '12' => array_map('intval', array_keys($g['parents'][12] ?? []))];
    $out['cous_kids_beaupere'] = array_map('intval', array_keys($g['kids'][4] ?? []));
    $out['qm_parents_1'] = array_values(array_unique(qm_parents($pdo, 1)));
    $out['dab_mere'] = daboville_positions($pdo, 3)['positions'];
    $out['f_cousins'] = filiation_kinship($pdo, ${e1}, ${f1});
    $out['f_doubles'] = filiation_kinship($pdo, ${k1}, ${k2});
    $out['f_inconnus'] = filiation_kinship($pdo, 2, 3);
    $out['dispense_cousins'] = lo_dispense_pair($pdo, ${e1}, ${f1});
    $out['dispense_doubles'] = lo_dispense_pair($pdo, ${k1}, ${k2});
    $out['question_deces'] = question_special($pdo, 'âge moyen au décès')['facts'];
    $out['berceau'] = array_column(dvi_cradle($pdo, 1, 3, 'root', 0)['rows'], 'median', 'gen');
    foreach (['ancestors', 'grandparents', 'siblings', 'parents'] as $r) { $k = array_map('intval', array_keys(ro_kin_ids($pdo, 1, $r))); sort($k); $out['lien_' . $r] = $k; }
    $k = array_map('intval', array_keys(ro_kin_ids($pdo, 4, 'descendants'))); $out['lien_descendants_beaupere'] = $k;
    foreach ([['ancestors_of', 1], ['descendants', 4], ['grandchildren', 4], ['children', 4], ['parents', 1], ['grandparents', 1]] as [$r, $qui]) { $k = array_map('intval', search_relatives($pdo, $r, $qui)); sort($k); $out['cherche'][$r] = $k; }
    $out['carte_rel'] = cop_part_kin($pdo, static fn(\$id) => true)['rel'];
    $out['manquants'] = array_column(dashboard_sosa_missing_near($pdo, 100), 'sosa');
    $out['liste_manquants'] = array_column(array_filter(sosa_list_rows($pdo, '%%', 500, 0, 100, 'sosa_asc', true, false), static fn(\$r) => \$r['missing']), 'sosa_number');
    require_once APP_ROOT . '/lib/gedcom.php'; require_once APP_ROOT . '/lib/calendars.php';
    foreach (['45 av. J.-C.', '45 B.C.', '12 MAR 45 BC', '450 BCE', '752 a.C.', '45 a. C.', '450 v. Chr.', '450 p.n.e.', '845', '12 mars 1845', '1712 b. Caen'] as $d) { $out['bc'][$d] = [event_year_from_text($d), (event_date_point($d, 'gregorian') ?? [null])[0]]; }
    $base = $pdo->query('PRAGMA database_list')->fetchAll()[0]['file'];
    $lu = new class('sqlite:' . $base) extends PDO { public int \$n = 0; public function query(string \$q, ?int \$m = null, mixed ...\$a): PDOStatement|false { \$this->n += str_contains(\$q, 'family_children') ? 1 : 0; return \$m === null ? parent::query(\$q) : parent::query(\$q, \$m, ...\$a); } };
    $s100 = sosa_positions($lu, 100); $out['sosa_lectures'] = [$lu->n, count($s100['personSosas']), count($s100['positions'])];
    foreach (['doutes', 'adn_livres', 'controle'] as $f) { require_once APP_ROOT . "/lib/\$f.php"; }
    $k = array_map('intval', doutes_ancestors($pdo, 1)); sort($k); $out['doutes_ancetres'] = $k;
    $k = array_map('intval', array_column(adnl_ancestors($pdo, 1)['people'], 'id')); sort($k); $out['bnf_ancetres'] = $k; $out['bnf_ecartes'] = adnl_ancestors($pdo, 1)['skipped'];
    $k = array_map('intval', controle_scope_ids($pdo, 'desc:4')); sort($k); $out['controle_desc'] = $k;
    foreach ([2, 4, 9, 14, 79, 99] as $n) { $out['romain'][$n] = [gedcom_roman($n), gedcom_roman_value(gedcom_roman($n))]; }
    echo json_encode($out);`));

t('1. 👪 le beau-père n’est jamais le père (Sosa 2), le parent adoptif ne prend qu’une place vide', () => {
    assert.deepEqual(PHP.filiation['1'], [2, 3], 'l’enfant a ses parents de sang, pas le beau-père saisi en premier');
    assert.deepEqual(PHP.filiation['11'], [5, 6], 'un enfant seulement adopté a ses parents adoptifs');
    assert.equal(PHP.filiation['12'], undefined, 'deux beaux-parents : aucun ancêtre');
    assert.deepEqual(PHP.sosa_parent_ids, [2, 3], 'sosa_parent_ids (liste SOSA, pastilles, arbre) : les mêmes');
});

t('1b. 👪 un parent de sexe inconnu prend la place libre, et tous les écrans donnent les mêmes numéros', () => {
    const S = Object.fromEntries(Object.entries(PHP.sosa).map(([k, v]) => [Number(k), Number(v)]));
    assert.deepEqual(S, {1: 1, 2: 2, 3: 3, 4: 7, 5: 8, 6: 9, 7: 10}, 'Sosa 6 : le parent de sexe inconnu, Sosa 7 : la mère');
    const petit = {}; Object.keys(S).map(Number).sort((a, b) => a - b).forEach(s => { if (!(S[s] in petit)) petit[S[s]] = s; });
    const cartes = Object.fromEntries(Object.entries(PHP.mcp_sosa).map(([pid, s]) => [Number(pid), Number(s)]));
    assert.deepEqual(cartes, petit, 'cartes perso : le plus petit numéro de chaque personne, comme la liste SOSA');
    assert.deepEqual(Object.fromEntries(Object.entries(PHP.gaps).map(([s, pid]) => [Number(s), Number(pid)])), S, '« Que manque-t-il ? » : les mêmes places');
    assert.deepEqual(PHP.implexe.slice(0, 3), [[1, 1, 1], [2, 2, 2], [3, 4, 4]], 'implexe : 4 places à la 3e génération malgré le sexe inconnu');
});

t('1d. ⚡ un ancêtre présent à plusieurs places (implexe) n’est lu qu’une fois : 50 000 fiches et 83 000 places en 0,3 s au lieu de 14 s', () => {
    const [lectures, personnes, places] = PHP.sosa_lectures;
    assert.ok(places > personnes, 'des ancêtres à plusieurs places : ' + JSON.stringify(PHP.sosa_lectures));
    assert.equal(lectures, personnes, 'une lecture des parents par personne, pas par place');
});

t('1c. 📊 le tableau de bord compte les générations complètes (badge « 5 générations SOSA »)', () => {
    assert.equal(PHP.goals.generations, 3, '3 générations complètes (1 ; 2-3 ; 4-7)');
    assert.equal(PHP.goals.sosa, 6, '6 ancêtres connus');
    assert.equal(PHP.progress.complete_generations, 3, 'dashboard_sosa_progress envoie complete_generations à l’écran');
});

t('2. 🔁 consanguinité : enfant de cousins germains 1/16, de doubles cousins germains 1/8', () => {
    assert.equal(PHP.f_cousins, 1 / 16);
    assert.equal(PHP.f_doubles, 1 / 8, 'les deux boucles comptent (implexe)');
    assert.equal(PHP.f_inconnus, 0, 'deux personnes sans ancêtre commun : 0');
    assert.equal(PHP.dispense_cousins.kin.f, 0.0625, '🔗 « Fallait-il une dispense ? » : le même F');
    assert.equal(PHP.dispense_doubles.kin.f, 0.125, 'doubles cousins : 1/8, pas 1/16');
    assert.equal(PHP.dispense_cousins.kin.canon, 2); assert.equal(PHP.dispense_cousins.kin.civil, 4);
});

/* ═════════ le navigateur, sans navigateur ═════════ */
const sandbox = (files, extra = {}) => {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: {appendChild() {}}, documentElement: {}, body: {classList: {contains: () => false}}}};
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.localStorage = {getItem: () => null, setItem() {}}; sb.window.localStorage = sb.localStorage;
    sb.window.LCNDA_EXT = {maintenance: {}}; Object.assign(sb.window, extra);
    vm.createContext(sb);
    files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, {filename: f}));
    return sb.window;
};

t('2b. 🔁 le même F sur un arbre complet de 13 générations (les chemins ne sont plus coupés)', () => {
    const DP = require('../assets/js/app-diagram-plus-core.js');
    for (const gens of [8, 13]) {
        const nodes = {}, max = 2 ** gens;
        for (let s = 1; s < max; s++) nodes[s] = {p: 2 * s + 1 < max ? [2 * s, 2 * s + 1] : [], sp: [], s: s === 1 ? '' : s % 2 ? 'f' : 'h'};
        nodes[7].p = nodes[5].p; // les deux grands-mères sont sœurs → F = 1/16
        const G = DP.normGraph(nodes);
        assert.equal(DP.inbreeding(G, 1).F, 0.0625, gens + ' générations, sans limite de chemins');
        assert.equal(DP.inbreeding(G, 1, {maxDepth: 16, maxPaths: 3000}).F, 0.0625, gens + ' générations, comme l’écran (3000 chemins)');
    }
});

t('3. 🧬 la table du Shared cM Project v4 (mars 2020), la même dans l’onglet ADN et dans les diagrammes', () => {
    const attendu = {H1C1R: [224, 62, 469], H2C: [120, 10, 325], '2C2R': [71, 0, 244], '6C': [18, 0, 71], '1C': [866, 396, 1397], FS: [2613, 1613, 3488]};
    const tables = {
        adn: sandbox(['heritage-dna.js']).LCNDA_EXT.dnaInternals.SCP,
        diagrammes: (() => { const src = fs.readFileSync(path.join(root, 'assets/js/heritage-diagram-adn-chiffres.js'), 'utf8'), i = src.indexOf('const SCP_OWN = ['), j = src.indexOf('\n    const SCP =', i);
            assert.ok(i > 0 && j > i, 'la table des diagrammes'); const sb = {}; vm.createContext(sb); return vm.runInContext(src.slice(i, j).replace('const SCP_OWN =', '') + ';', sb); })()};
    for (const [nom, SCP] of Object.entries(tables)) {
        for (const [code, v] of Object.entries(attendu)) {
            const r = SCP.find(x => x[1] === code); assert.ok(r, nom + ' : ' + code);
            assert.deepEqual([r[2], r[3], r[4]], v, `${nom} : ${code} (moyenne, minimum, maximum)`);
        }
    }
});

t('3b. 🧬 « Placer un cousin » : l’ancêtre commun est plus haut pour un grand-oncle que pour un petit-neveu', () => {
    const I = sandbox(['heritage-dna.js']).LCNDA_EXT.dnaInternals;
    const gen = by => { const r = I.placeMatch({shared_cm: 850, data: {birth_year: by}}, {root_by: 1950, ancestors: []}), g = {};
        r.list.forEach(x => { const k = Math.floor(Math.log2(x.s)); g[k] = (g[k] || 0) + x.p; }); return g; };
    const vieux = gen(1890), jeune = gen(2010); // 850 cM : grand-oncle / grand-tante ou petit-neveu / petite-nièce
    assert.ok((vieux[3] || 0) > 0.25, 'né 60 ans avant : les arrière-grands-parents (3e génération) — ' + JSON.stringify(vieux));
    assert.ok((jeune[3] || 0) < 0.05, 'né 60 ans après : les parents, pas les arrière-grands-parents — ' + JSON.stringify(jeune));
    assert.ok((jeune[1] || 0) > (vieux[1] || 0), 'le plus jeune descend d’un couple plus proche');
});

t('4. 🔗 « cousin au 5e degré » en français (compte de l’Église), « degré 4 » dans les autres langues', () => {
    const fr = sandbox(['heritage-diagrams-render.js', 'heritage-diagram-lot17.js']).LCNDA_EXT.diagramLot17;
    assert.equal(fr.kinTerm(5, 5)[0], 'cousin au 5e degré');
    assert.equal(fr.kinTerm(2, 2)[0], 'cousin germain');
    const t2 = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m));
    const en = sandbox(['heritage-diagrams-render.js', 'heritage-diagram-lot17.js'], {LCNDA_I18N: {t: t2, lang: 'en', plural: (n, a, b) => `${n} ${n > 1 ? b : a}`, fmtNumber: n => String(n)}}).LCNDA_EXT.diagramLot17;
    assert.equal(en.kinTerm(5, 5)[0], 'cousin au 4e degré', 'en anglais, « fourth cousin » : un degré de moins');
    assert.equal(en.kinTerm(2, 2)[0], 'cousin germain');
});

t('4b. 🔗 un parent qu’on ne connaît pas ne fait pas un demi-frère', () => {
    const {kin} = require('../assets/js/app-jeu-famille3-moteur.js');
    const seul = kin.links([{a: 1, b: 0, c: [2, 3]}]).par;           // le père connu, la mère nulle part
    assert.equal(kin.of(seul, 2, 3).half, false, 'même père, mère inconnue des deux côtés : frère et sœur');
    const deux = kin.links([{a: 1, b: 9, c: [2]}, {a: 1, b: 8, c: [3]}]).par; // deux mères connues et différentes
    assert.equal(kin.of(deux, 2, 3).half, true, 'deux mères connues et différentes : demi-frère');
    // la même règle dans « Devine le lien de parenté » et « L’affiche de notre lien »
    for (const [f, nom] of [['heritage-tresors-lot25.js', 'X'], ['heritage-tresors-lot29g.js', 'G']]) {
        const lien = vm.runInNewContext('(' + fs.readFileSync(path.join(root, 'assets/js', f), 'utf8').match(new RegExp(`^ {4}${nom}\\.kin = (\\([\\s\\S]*?\\n {4}\\});`, 'm'))[1] + ')');
        const arbre = (m1, m2) => ({byId: new Map([[1, {}], [8, {}], [9, {}], [2, {father: 1, mother: m1}], [3, {father: 1, mother: m2}]])});
        assert.equal(lien(arbre(0, 0), 2, 3).half, false, `${f} : même père, mère inconnue des deux côtés`);
        assert.equal(lien(arbre(9, 9), 2, 3).half, false, `${f} : mêmes père et mère`);
        assert.equal(lien(arbre(9, 8), 2, 3).half, true, `${f} : deux mères différentes`);
    }
});

t('5. 💶 Droits de succession : la représentation suit le lien du représenté (art. 777 et 779 du CGI)', () => {
    const X = require('../assets/js/heritage-successoral-droit-core.js');
    // Deux petits-enfants à la place d'un enfant mort : l'abattement de 100 000 € du représenté se divise (art. 779 I)
    const rows = [{id: 2, role: 'heir', a: 0, b: 1, via: 'chef', share: '1/2', parent: null},
        {id: 3, role: 'souche', a: 0, b: 1, via: 'chef', share: '1/2', parent: null},
        {id: 11, role: 'heir', a: 0, b: 2, via: 'repr', share: '1/4', parent: 3},
        {id: 12, role: 'heir', a: 0, b: 2, via: 'repr', share: '1/4', parent: 3}];
    const parts = X.abatParts(rows);
    assert.equal(parts.get(2), 1, 'l’enfant vivant garde tout son abattement');
    assert.equal(parts.get(11), 0.5, 'deux représentants : la moitié de l’abattement chacun');
    const d = X.droits(100000, X.lienOf(rows[2], rows), {abatPart: parts.get(11)});
    assert.equal(d.abattement, 50000, 'abattement de 50 000 €');
    assert.equal(d.droits, 8194, '8 194 € de droits (et non 0 avec un abattement entier)');
    // Un neveu à la place d'un frère mort, une sœur vit : tarif et abattement des frères et sœurs (art. 777 et 779 IV)
    const frere = {id: 20, role: 'souche', a: 1, b: 1, via: 'chef', deg: 2, share: '1/2', parent: null}, soeur = {id: 19, role: 'heir', a: 1, b: 1, via: 'chef', deg: 2, share: '1/2', parent: null};
    const nev = {id: 21, role: 'heir', a: 1, b: 2, via: 'repr', deg: 3, share: '1/2', parent: 20}, deux = [soeur, frere, nev];
    assert.equal(X.lienOf(nev, deux), 'frere', 'le neveu représentant prend la place du frère');
    const dn = X.droits(100000, X.lienOf(nev, deux), {abatPart: X.abatParts(deux).get(21)});
    assert.equal(dn.abattement, 15932, 'abattement de 15 932 € (frère ou sœur)');
    assert.equal(dn.droits, 35388, '35 388 € (35 % puis 45 %), et non 50 618 € (55 %)');
    // Une seule souche (un frère unique, mort) : pas de représentation en ligne collatérale (Cass. 1re civ. 14 mars 2018, 17-14.583 ; 3 oct. 2019, 18-18.736)
    const seule = [{...frere, share: '1'}, {...nev, share: '1/2'}, {...nev, id: 22, share: '1/2'}], part1 = X.abatParts(seule).get(21);
    assert.equal(X.lienOf(seule[1], seule), 'neveu', 'une seule souche : le neveu vient de son propre chef');
    assert.equal(part1, 1, 'chacun a son abattement de neveu, entier');
    const d1 = X.droits(100000, X.lienOf(seule[1], seule), {abatPart: part1});
    assert.deepEqual([d1.abattement, d1.droits], [7967, 50618], '7 967 € d’abattement, puis 55 %');
    // De son propre chef, le neveu reste au tarif des neveux
    assert.equal(X.lienOf({id: 22, role: 'heir', a: 1, b: 2, via: 'chef', deg: 3}), 'neveu');
    assert.equal(X.droits(100000, 'neveu').droits, 50618, 'neveu de son chef : 55 %');
    // Les lignes du vrai moteur, sur deux étages : Paul (frère mort) laisse Claire et Henri, mort aussi, qui laisse Lucas et Emma
    const S = require('../assets/js/heritage-successoral-core.js'), g = {persons: {}, parents: [], unions: []}, taxe = (R, id, net) => { const r = R.rows.find(x => x.id === id), [n, m] = r.share.split('/').map(Number); return X.droits(net * n / (m || 1), X.lienOf(r, R.rows), {abatPart: X.abatParts(R.rows).get(id)}).droits; };
    const p = (id, first, birth, death) => { g.persons[id] = {id, first, last: 'MAZAUD', gender: 'male', birth: {date: birth, year: Number(birth.slice(0, 4))}, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: 'unknown'}; };
    p(1, 'Louis', '1900', '1980-06-01'); p(10, 'Marcel', '1938', '2026-03-03'); p(21, 'Paul', '1936', '2010-05-05'); p(22, 'Suzanne', '1941'); p(30, 'Claire', '1962'); p(31, 'Henri', '1965', '2018-04-04'); p(40, 'Lucas', '1993'); p(41, 'Emma', '1996');
    [[10, 1], [21, 1], [22, 1], [30, 21], [31, 21], [40, 31], [41, 31]].forEach(([child, parent]) => g.parents.push({child, parent, rel: 'biological'}));
    const R = S.compute(g, {deceasedId: 10}), Q = X.abatParts(R.rows);
    assert.deepEqual([22, 30, 40, 41].map(i => Q.get(i)), [1, 0.5, 0.25, 0.25], 'Suzanne garde tout ; l’abattement de Paul : Claire 1/2, Lucas et Emma 1/4 (en tout, un seul abattement)');
    assert.deepEqual([22, 30, 40, 41].map(i => taxe(R, i, 600000)), [125388, 61472, 29515, 29515], 'les droits sur 600 000 €');
    // la même famille sans Suzanne : Paul est la seule souche, Claire est taxée comme nièce
    const g1 = {...g, parents: g.parents.filter(l => l.child !== 22)}, R1 = S.compute(g1, {deceasedId: 10});
    assert.equal(X.lienOf(R1.rows.find(r => r.id === 30), R1.rows), 'neveu', 'une seule souche : nièce, pas « à la place de Paul »');
    // l'enfant unique, mort avant : ses deux enfants se partagent son abattement de 100 000 € (admis en ligne directe)
    const g2 = {persons: g.persons, unions: [], parents: [[21, 10], [30, 21], [31, 21]].map(([child, parent]) => ({child, parent, rel: 'biological'}))};
    const R2 = S.compute({...g2, persons: {...g.persons, 31: {...g.persons[31], death: null, status: 'living', dead_event: false}}}, {deceasedId: 10});
    assert.deepEqual([30, 31].map(i => taxe(R2, i, 400000)), [28194, 28194], 'ligne directe, une seule souche : 50 000 € d’abattement chacun');
});

t('5b. 💶 « ⚖️ Droit et parts », l’écran entier : le mort représenté ne reçoit rien, ses enfants ont sa part (art. 751 à 753)', () => {
    const S = require('../assets/js/heritage-successoral-core.js'), X = require('../assets/js/heritage-successoral-droit-core.js');
    /** l'écran sans navigateur : [prénom, colonnes…] de chaque tableau (loi : les parts ; testament : les montants ; droits : l'impôt) */
    const ecran = (gens, liens, saisie, deces) => {
        const persons = Object.fromEntries(gens.map(([id, first, birth, death]) => [id, {id, first, last: 'MAZAUD', gender: 'male', birth: {date: String(birth), year: Number(String(birth).slice(0, 4))}, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: 'unknown'}]));
        const graph = {persons, unions: [], parents: liens.flatMap(([child, ...pp]) => pp.map(parent => ({child, parent, rel: 'biological'})))}, D = {id: 1, deceased_id: 1, death_iso: deces, graph, options: {}, overrides: {}};
        const W = sandbox(['heritage-successoral-droit.js'], {LCNDA_SUCC_CORE: S, LCNDA_SUCC_DROIT: X, LCNDA_EXT: {succPlus4: {droitPrefill: () => ({donations: [], legs: [], ...saisie})}}, LCNDA_APP: {empty: () => ''}, LCNDA_UI: {}});
        const body = {innerHTML: '', querySelector: () => null, querySelectorAll: () => []}, R = S.compute(graph, {deceasedId: 1, deathDate: deces});
        try { W.LCNDA_EXT.succDroit.tabDroit(body, D, R); } catch (e) { if (!body.innerHTML) throw e; }
        const table = k => { const s = body.innerHTML.split(`data-bloc-key="${k}"`)[1].split('</section>')[0], m = s.match(/<tbody>.*?<\/tbody>/s); return Object.fromEntries((m ? m[0].match(/<tr>.*?<\/tr>/gs) || [] : []).map(l => l.match(/<td>.*?<\/td>/gs).map(c => c.replace(/<[^>]+>/g, '').replace(/[\s  ]+/g, ' ').trim())).map(([n, ...c]) => [n.split(' ')[0], c])); };
        return {parts: Object.fromEntries(Object.entries(table('loi')).map(([n, c]) => [n, c[1].split(' ')[0]])), recoit: Object.fromEntries(Object.entries(table('testament')).map(([n, c]) => [n, c[4]])), droits: Object.fromEntries(Object.entries(table('droits')).map(([n, c]) => [n, [c[0], c[2], c[3]]])), html: body.innerHTML};
    };
    // Pierre laisse Jean, et Louise, morte avant lui, qui laisse Paul et Lise ; un autre enfant est mort au berceau. 300 000 € nets.
    const gens = [[1, 'Pierre', 1920, '2020-05-01'], [2, 'Jean', 1950], [3, 'Louise', 1952, '2010-01-01'], [4, 'Paul', 1975], [5, 'Lise', 1978], [6, 'Bébé', '1955-01-01', '1955-01-20']], liens = [[2, 1], [3, 1], [6, 1], [4, 3], [5, 3]];
    const E = ecran(gens, liens, {net: '300000'}, '2020-05-01');
    assert.deepEqual(E.parts, {Jean: '1/2', Paul: '1/4', Lise: '1/4'}, 'les parts : Louise n’a plus de part à elle, le total fait 1');
    assert.deepEqual(E.recoit, {Jean: '150 000 €', Paul: '75 000 €', Lise: '75 000 €'}, 'les montants');
    assert.deepEqual(E.droits, {Jean: ['ligne directe', '100 000 €', '8 194 €'], Paul: ['ligne directe', '50 000 €', '3 194 €'], Lise: ['ligne directe', '50 000 €', '3 194 €']}, 'les droits : l’abattement de Louise se partage entre Paul et Lise');
    // la réserve : deux enfants (Jean, et Louise représentée), pas l'enfant mort au berceau (art. 913) : un legs du tiers n'est pas réduit
    const legs = ecran(gens, liens, {net: '300000', legs: [{to: 2, kind: 'amount', amount: '100000'}]}, '2020-05-01');
    assert.match(legs.html, /\(2\/3\)/, 'réserve de deux enfants : 2/3'); assert.doesNotMatch(legs.html, /Réductions/, 'legs de 100 000 € sur 300 000 € : dans la quotité disponible');
    // Marcel laisse sa sœur Suzanne, et son frère Paul, mort avant, qui laisse Claire
    const M = ecran([[1, 'Marcel', 1920, '2020-05-01'], [9, 'Père', 1890, '1960-01-01'], [2, 'Suzanne', 1922], [3, 'Paul', 1925, '2010-01-01'], [4, 'Claire', 1950]], [[1, 9], [2, 9], [3, 9], [4, 3]], {net: '300000'}, '2020-05-01');
    assert.deepEqual(M.droits, {Suzanne: ['frère ou sœur', '15 932 €', '57 888 €'], Claire: ['frère ou sœur', '15 932 €', '57 888 €']}, 'moitié chacune, au tarif des frères et sœurs');
    // Pierre laisse Louise et Jean, qui meurt APRÈS lui en laissant Paul et Lise : l'impôt de cette succession est celui de Jean, un fils
    const K = ecran([[1, 'Pierre', 1920, '2010-05-01'], [2, 'Jean', 1950, '2012-01-01'], [3, 'Louise', 1952], [4, 'Paul', 1975], [5, 'Lise', 1978]], [[2, 1], [3, 1], [4, 2], [5, 2]], {net: '300000'}, '2010-05-01');
    assert.deepEqual(K.recoit, {Paul: '75 000 €', Lise: '75 000 €', Louise: '150 000 €'}, 'qui reçoit au bout du compte');
    assert.deepEqual(K.droits, {Jean: ['ligne directe', '100 000 €', '8 194 €'], Louise: ['ligne directe', '100 000 €', '8 194 €']}, 'pas 60 % comme des étrangers');
});

t('5c. ⚖️ Une succession en cascade avec un petit-enfant représenté, un don hors part, un héritier venu par deux souches', () => {
    const S = require('../assets/js/heritage-successoral-core.js'), X = require('../assets/js/heritage-successoral-droit-core.js');
    const G = (gens, liens) => ({unions: [], parents: liens.flatMap(([child, ...pp]) => pp.map(parent => ({child, parent, rel: 'biological'}))), persons: Object.fromEntries(gens.map(([id, birth, death]) => [id, {id, first: 'P' + id, last: 'LACOMBE', gender: 'male', birth: {date: String(birth), year: birth}, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: 'unknown'}]))});
    // 2 meurt après 1 et laisse 4 (vivant) et 5 (mort avant 2), représenté par 6
    const g = G([[1, 1900, '2010-05-01'], [2, 1930, '2012-01-01'], [3, 1932], [4, 1960], [5, 1962, '2011-06-01'], [6, 1990]], [[2, 1], [3, 1], [4, 2], [5, 2], [6, 5]]);
    const R = S.compute(g, {deceasedId: 1}), C = X.cascade(X.historical(R, g).shares, g, {deathDate: '2010-05-01', compute: (a, o) => S.compute(a, o)});
    assert.deepEqual([C.total, ...C.shares.map(s => s.id + ' ' + X.str(s.share)).sort()], ['1', '3 1/2', '4 1/4', '6 1/4']);
    // un don hors part de 60 000 € déjà reçu : il reste 300 000 €, la moitié chacun ; trop grand, l'excédent se rend (art. 920)
    const recoit = L => Object.fromEntries(L.rows.map(r => [r.id, r.aRecevoir])), deux = [{id: 2, share: '1/2', role: 'heir'}, {id: 3, share: '1/2', role: 'heir'}];
    assert.deepEqual(recoit(X.liberalites({net: 300000, shares: deux, childrenCount: 2, donations: [{to: 2, amount: 60000, hors: true}]})), {2: 150000, 3: 150000});
    assert.deepEqual(recoit(X.liberalites({net: 100000, shares: [{id: 2, share: '1', role: 'heir'}], childrenCount: 1, donations: [{to: 7, amount: 200000, hors: true}]})), {2: 150000, 7: -50000}, 'réserve de moitié sur 300 000 € : 50 000 € à rendre');
    // 1 a trois enfants : 2 et 3 (morts), 4 ; 5 (enfant de 2) et 6 (enfant de 3) se sont mariés, morts aussi : 7 vient dans les deux souches
    const c = S.compute(G([[1, 1880, '2010-05-01'], [2, 1900, '1980-01-01'], [3, 1902, '1981-01-01'], [4, 1904], [5, 1925, '1990-01-01'], [6, 1926, '1991-01-01'], [7, 1950]], [[2, 1], [3, 1], [4, 1], [5, 2], [6, 3], [7, 5, 6]]), {deceasedId: 1});
    assert.deepEqual(c.rows.filter(r => r.role === 'heir').map(r => [r.id, r.share]), [[7, '2/3'], [4, '1/3']], 'une seule ligne d’héritier, avec ses deux tiers');
    assert.deepEqual(c.rows.filter(r => r.id === 7 && r.role === 'out').map(r => [r.share, r.reason]), [['0', 'loop']], 'dans l’autre souche : « déjà compté »');
});

t('5d. 📜 le mort représenté n’est pas un héritier non plus dans le tableau de dévolution (pour le notaire), le suivi des héritiers, la comparaison avec l’acte', () => {
    const S = require('../assets/js/heritage-successoral-core.js'), X = require('../assets/js/heritage-successoral-droit-core.js');
    const gens = [[1, 'Pierre', 1920, 2020], [2, 'Jean', 1950], [3, 'Louise', 1952, 2010], [4, 'Paul', 1975], [5, 'Lise', 1978]];
    const persons = Object.fromEntries(gens.map(([id, first, b, d]) => [id, {id, first, last: 'MAZAUD', gender: 'male', birth: {date: `${b}-01-01`, year: b}, death: d ? {date: `${d}-05-01`, year: d} : null, status: d ? 'deceased' : 'living', dead_event: !!d, children_status: 'unknown'}]));
    const graph = {persons, unions: [], parents: [[2, 1], [3, 1], [4, 3], [5, 3]].map(([child, parent]) => ({child, parent, rel: 'biological'}))}, D = {id: 1, number: '2020-1', deceased: 'Pierre MAZAUD', deceased_id: 1, death_iso: '2020-05-01', graph, options: {}, overrides: {}};
    const R = S.compute(graph, {deceasedId: 1, deathDate: '2020-05-01'}), texte = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const W = sandbox(['heritage-successoral-audit.js', 'heritage-successoral-droit.js'], {LCNDA_SUCC_CORE: S, LCNDA_SUCC_DROIT: X, LCNDA_EXT: {}, LCNDA_APP: {empty: () => ''}, LCNDA_UI: {}});
    const table = W.LCNDA_EXT.succDevolutionHtml(D, R, {list: [], groups: [], perHeir: {}}).split('succ-devo-t')[1].match(/<tbody>.*?<\/tbody>/s)[0];
    assert.deepEqual([...table.matchAll(/<b>(\S+)[^<]*<\/b>.*?<td>(\d+\/\d+)<\/td>/gs)].map(m => [m[1], m[2]]), [['Jean', '1/2'], ['Paul', '1/4'], ['Lise', '1/4']], 'le tableau à joindre à l’acte de notoriété : pas Louise, morte en 2010, « de son chef » pour 1/2');
    const body = {innerHTML: '', querySelector: () => null, querySelectorAll: () => []};
    try { W.LCNDA_EXT.succDroit.tabSuivi(body, D, R); } catch (e) { if (!body.innerHTML) throw e; }
    assert.match(texte(body.innerHTML), /Jean MAZAUD.*Paul MAZAUD.*Lise MAZAUD/); assert.doesNotMatch(texte(body.innerHTML), /Louise/, 'suivi : une morte n’est pas « à trouver »');
    assert.deepEqual(X.notoriete('Jean MAZAUD 1/2\nPaul MAZAUD 1/4\nLise MAZAUD 1/4', R.rows).rows.map(r => [r.name.split(' ')[0], r.state]), [['Jean', 'same'], ['Paul', 'same'], ['Lise', 'same']], 'un acte juste : rien ne manque');
});

t('6. 📅 Le calendrier républicain s’arrête le 31 décembre 1805 (10 nivôse an XIV) partout', () => {
    const S = require('../assets/js/app-tableur-engine.js');
    assert.deepEqual(S.gregorianToRepublican(1805, 12, 31), {an: 14, mo: 4, d: 10}, 'le dernier jour');
    assert.equal(S.gregorianToRepublican(1806, 1, 1), null, 'le 1er janvier 1806 : le grégorien est revenu');
    assert.equal(S.gregorianToRepublican(1806, 9, 22), null, 'pas de « jour complémentaire an XIV » en 1806');
    const O = sandbox(['app-lot-o-core.js']).LCNDA_EXT.lotOCore;
    assert.equal(O.republican(1805, 12, 31).jour, 10, 'lot O : 10 nivôse an XIV');
    assert.equal(O.republican(1806, 1, 1), null, 'lot O : rien après le 31 décembre 1805');
    assert.equal(O.republican(1806, 9, 23), null, 'lot O : rien non plus à l’an XV');
    // le convertisseur, l'agenda et les fiches (app.js)
    const src = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), ligne = n => src.match(new RegExp(`^ {4}function ${n}\\(.*$`, 'm'))[0];
    const J = vm.runInNewContext(`${['gregorianToJdn', 'republicanLeap', 'republicanYearDays', 'republicanToJdn', 'jdnToRepublican'].map(ligne).join('\n')}; ({g: gregorianToJdn, r: jdnToRepublican, inv: republicanToJdn})`);
    assert.deepEqual({...J.r(J.g(1805, 12, 31))}, {year: 14, month: 4, day: 10}, 'app.js : 10 nivôse an XIV');
    assert.equal(J.r(J.g(1806, 1, 1)), null, 'app.js : rien après le 31 décembre 1805');
    assert.deepEqual({...J.r(J.g(1799, 11, 9))}, {year: 8, month: 2, day: 18}, 'app.js : 18 brumaire an VIII');
});

t('7. 🕰 L’horloge d’une vie donne le même âge que la fiche', () => {
    const O = require('../assets/js/app-lot-o-core.js');
    const ans = (a, b) => O.clockOf(a, b, [], 24).years;
    assert.equal(ans('1852-02-10', '1921-02-10'), 69, 'mort le jour de ses 69 ans');
    assert.equal(ans('1852-02-10', '1921-02-09'), 68, 'la veille : 68 ans');
    assert.equal(ans('1700-01-01', '1800-01-01'), 100, 'cent ans');
    assert.equal(ans('1900-03-01', '1901-02-28'), 0, 'pas encore un an');
});

t('8. 📅 Le 8 mai n’était pas férié en 1959 (décret du 11 avril 1959)', () => {
    const O = require('../assets/js/app-lot-o-core.js');
    const off = y => O.chome(y, 5, 8).off && O.chome(y, 5, 8).kind === 'ferie';
    assert.equal(off(1953), true, 'férié par la loi du 20 mars 1953');
    assert.equal(off(1958), true, '1958 : encore férié');
    assert.equal(off(1959), false, 'supprimé par le décret du 11 avril 1959');
    assert.equal(off(1981), false, 'la loi du 2 octobre 1981 ne vaut que pour 1982');
    assert.equal(off(1982), true, 'férié de nouveau');
});

t('9. 🔢 d’Aboville : un beau-fils n’est pas un descendant', () => {
    assert.deepEqual(PHP.dab_beaupere, {1: 4}, 'depuis le beau-père : lui seul, ses beaux-enfants ne descendent pas de lui');
    const mere = Object.entries(PHP.dab_mere).map(([n, id]) => [n, Number(id)]);
    assert.deepEqual(mere.find(x => x[1] === 1), ['1.1', 1], 'depuis la mère : son enfant de sang porte 1.1');
    assert.equal(mere.some(x => x[1] === 12), false, 'son beau-fils (step des deux côtés) n’a pas de numéro');
});

t('10. 🎉 Cousinade : la même famille que « Quel lien ? » (pas les beaux-enfants)', () => {
    const n = l => [...l].sort((x, y) => x - y);
    assert.deepEqual(n(PHP.cous_parents['1']), [2, 3, 5, 6], 'parents de sang et d’adoption, jamais le beau-père (4)');
    assert.deepEqual(n(PHP.cous_parents['1']), n(PHP.qm_parents_1), 'la cousinade et la question « Quel lien ? » d’accord');
    assert.deepEqual(PHP.cous_parents['12'], [], 'deux beaux-parents : aucun ascendant');
    assert.deepEqual(PHP.cous_kids_beaupere, [], 'le beau-père n’a aucun descendant à inviter');
});

t('11. 📊 la médiane d’un nombre pair de valeurs : entre les deux du milieu', () => {
    // deux vies de 20 et 80 ans : 50 (et non 80) ; Brive à 22 km et Lille à 604 km de Tulle : 313 (et non 604)
    assert.match(PHP.question_deces.find(f => f[0] === 'Tous')[1], /médiane 50, sur 2/, JSON.stringify(PHP.question_deces));
    assert.ok(Math.abs(PHP.berceau[2] - 313) < 1.5, 'berceau, génération des parents : ' + PHP.berceau[2]);
    const A = sandbox(['heritage-tresors-lot26c.js'], {LCNDA_EXT: {maintenance: {}}}).LCNDA_EXT;
    const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot26c.js'), 'utf8'), m = src.match(/const med = (arr => \{.*?\});\n/);
    assert.ok(m && A, 'la médiane de « L’ancêtre moyen »'); const med = vm.runInNewContext(m[1]);
    assert.equal(med([20, 80]), 50); assert.equal(med([20, 30, 80]), 30); assert.equal(med([]), null);
});

t('12. 🧬 « Recherche par lien de parenté » et les cartes : le beau-père n’est pas un ancêtre', () => {
    assert.deepEqual(PHP.lien_ancestors, [2, 3, 5, 6, 7, 8, 9, 10], 'les parents de sang et d’adoption, pas le beau-père (4)');
    assert.deepEqual(PHP.lien_grandparents, [7, 8, 9, 10]);
    assert.deepEqual(PHP.lien_siblings, [11], 'l’enfant des mêmes parents adoptifs, pas le fils du beau-père (12)');
    assert.deepEqual(PHP.lien_parents, [2, 3, 4, 5, 6], 'les parents directs : tous, comme sur la fiche');
    assert.deepEqual(PHP.lien_descendants_beaupere, [], 'le beau-père n’a pas de descendant');
    // la même question posée par la page Recherche (search_relatives) : la même réponse
    assert.deepEqual(PHP.cherche.ancestors_of, PHP.lien_ancestors, 'Recherche : les ancêtres, sans le beau-père (4)');
    assert.deepEqual([PHP.cherche.descendants, PHP.cherche.grandchildren], [[], []], 'Recherche : le beau-père n’a ni descendant ni petit-enfant');
    assert.deepEqual([PHP.cherche.parents, PHP.cherche.children], [[2, 3, 4, 5, 6], [1, 12]], 'Recherche : les parents et les enfants directs, tous (même les beaux-fils 1 et 12), comme sur la fiche');
    assert.equal(PHP.carte_rel[4], 5, 'cartes : le beau-père est un allié (conjoint d’un parent)');
    assert.equal(PHP.carte_rel[2], 2, 'cartes : le père est un ancêtre');
});

t('12b. 🧬 le même beau-père : « 🤔 Doutes » de mes ancêtres, « Chercher mes ancêtres auteurs », le contrôle des descendants, l’indice de consanguinité', () => {
    assert.deepEqual(PHP.doutes_ancetres, [2, 3, 5, 6, 7, 8, 9, 10], 'les doutes de mes ancêtres : sans le beau-père (4)');
    assert.equal(PHP.bnf_ancetres.length + PHP.bnf_ecartes, 9, 'data.bnf.fr : la personne et ses 8 ancêtres, le nom du beau-père n’est pas envoyé : ' + JSON.stringify([PHP.bnf_ancetres, PHP.bnf_ecartes]));
    assert.deepEqual(PHP.controle_desc, [4], 'contrôle « ses descendants » : pas ses beaux-enfants');
    const r = JSON.parse(run(`require 'lib/bootstrap.php'; require 'tests/api_functions.php'; $_GET['type'] = 'endogamy_index'; graph_stats_data(db());`)), v = l => r.rows.find(x => x.label === l).value;
    assert.equal(v('Couples avec ancêtre commun'), 2, 'cousins germains et doubles cousins ; pas les deux enfants d’un remariage');
});

t('12c. 📅 « Mes ancêtres directs (numérotés Sosa) » : le calendrier des anniversaires et les actes en ligne, sans le beau-père', () => {
    const r = JSON.parse(run(`require 'lib/bootstrap.php'; require 'tests/api_functions.php'; require_once 'lib/echanges.php'; require_once 'lib/archives_dispo.php'; $pdo = db(); $pdo->beginTransaction();
        $ajoute = static function (int $p, int $an) use ($pdo) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,(SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1),?,?,9001)")->execute([$p, "12/03/$an", $an]); };
        $total = static function () use ($pdo) { $c = ad_counts_raw($pdo, true, '2026-12-23'); return $c['todo'] + array_sum($c['others']); };
        $avant = $total(); $ajoute(4, 1815); $beau = $total() - $avant; $ajoute(3, 1811); $mere = $total() - $avant - $beau;
        $ics = json_encode(echanges_ics_events($pdo, ['who' => 'sosa', 'root_id' => 1, 'groups' => 'birth']), JSON_UNESCAPED_UNICODE); $pdo->rollBack();
        echo json_encode(['beau' => $beau, 'mere' => $mere, 'ics_mere' => str_contains($ics, '18110312'), 'ics_beau' => str_contains($ics, '18150312')]);`));
    assert.deepEqual(r, {beau: 0, mere: 1, ics_mere: true, ics_beau: false});
});

t('13. 🔢 « SOSA manquants proches » : la copie d’un manquant (implexe) n’est pas comptée deux fois', () => {
    assert.ok([16, 17, 18].every(n => PHP.manquants.includes(n)), 'les vrais manquants : ' + JSON.stringify(PHP.manquants));
    assert.deepEqual([28, 29, 30].filter(n => PHP.manquants.includes(n)), [], '28, 29 et 30 sont les copies de 16, 17 et 18');
    assert.deepEqual(PHP.manquants, Object.values(PHP.liste_manquants), 'les mêmes numéros que Listes → SOSA → « Afficher les SOSA manquants »');
});

t('15. 🌐 projection à soi (codes EPSG) : les coordonnées des villes au mètre près, même pour les anciens repères nationaux', () => {
    const lib = require('../assets/vendor/proj4/proj4.js'), P = lib.default || lib, T = new Map(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root, 'assets/data/carte-epsg.json.gz')))).rows.map(r => [r[0], r[2]]));
    // valeurs de PROJ 9.8.1 (jeu de données EPSG) : la table n'avait pas le décalage de ces anciens repères, d'où 75 à 200 m d'écart
    for (const [ville, code, lon, lat, X, Y, tol] of [['Bruxelles', 31370, 4.3517, 50.8466, 148799.08, 170688.56, .1], ['Londres', 27700, -.1246, 51.5007, 530269.9, 179640.72, .1], ['Amsterdam', 28992, 4.8936, 52.3728, 121385.63, 487328.25, .1],
        ['Milan', 3003, 9.19, 45.4642, 1514881.49, 5034556.81, .1], ['Bucarest', 3844, 26.1025, 44.4268, 587904.32, 325824.39, .1], ['Paris (ED50)', 23031, 2.3488, 48.8534, 452322.13, 5411571.24, 2],
        ['Paris (Lambert-93)', 2154, 2.3488, 48.8534, 652216.63, 6861681.5, .1], ['Berne', 2056, 7.4474, 46.948, 2600667.48, 1199657.32, .1], ['Clermont-Ferrand (Lambert II étendu)', 27572, 3.087, 45.7772, 658367.06, 2086599.68, .1]]) {
        const [x, y] = P('WGS84', T.get(code)).forward([lon, lat]), d = Math.hypot(x - X, y - Y); assert.ok(d < tol, `${ville}, EPSG:${code} : à ${d.toFixed(1)} m de sa place`);
    }
});

t('16. 🕰 l’heure légale d’autrefois : celle de la base des fuseaux (IANA), pour la météo comme pour la Lune et le Soleil', () => {
    const L = require('../assets/js/app-lune-core.js'), PARIS = [48.8534, 2.3488], MARSEILLE = [43.2965, 5.3698], BRUXELLES = [50.8466, 4.3517], LUX = [49.6117, 6.13];
    // [pays, lieu, jour, minutes à l'est de l'heure universelle, à midi] : base IANA 2026e (Europe/Paris, Europe/Monaco pour la zone libre, Europe/Brussels, Europe/Luxembourg)
    const cas = [['FR', PARIS, '1916-06-14', 0], ['FR', PARIS, '1916-06-15', 60], ['FR', PARIS, '1917-04-01', 60], ['FR', PARIS, '1921-10-20', 60], ['FR', PARIS, '1923-05-01', 0], ['FR', PARIS, '1939-11-10', 60], ['FR', PARIS, '1940-06-10', 60],
        ['FR', PARIS, '1941-01-10', 120], ['FR', PARIS, '1941-12-25', 120], ['FR', PARIS, '1942-12-25', 60], ['FR', PARIS, '1943-10-04', 60], ['FR', PARIS, '1944-10-07', 120], ['FR', PARIS, '1945-09-16', 60],
        ['FR', MARSEILLE, '1941-01-10', 60], ['FR', MARSEILLE, '1941-07-14', 120], ['FR', MARSEILLE, '1942-04-01', 120], ['FR', MARSEILLE, '1942-10-20', 120], ['FR', MARSEILLE, '1942-11-20', 60],
        ['FR', PARIS, '1977-03-30', 60], ['FR', PARIS, '1978-09-28', 120], ['FR', PARIS, '1980-04-02', 60], ['FR', PARIS, '1995-10-01', 60], ['FR', PARIS, '1996-10-01', 120],
        ['BE', BRUXELLES, '1916-05-20', 120], ['BE', BRUXELLES, '1917-04-01', 60], ['BE', BRUXELLES, '1918-10-01', 60], ['BE', BRUXELLES, '1923-05-01', 60], ['BE', BRUXELLES, '1944-09-10', 120],
        ['LU', LUX, '1916-06-01', 120], ['LU', LUX, '1917-04-20', 60], ['LU', LUX, '1917-05-01', 120], ['LU', LUX, '1923-05-01', 60]];
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', 'define("APP_ROOT", $argv[1]); define("DATA_DIR", $argv[2]); define("SHARED_DATA_DIR", $argv[2]); require $argv[1] . "/lib/meteo.php"; echo json_encode(array_map(fn($c) => meteo_offset($c[2], $c[1][0], $c[1][1], $c[0])[0], json_decode($argv[3], true)));', '--', root, dir, JSON.stringify(cas)], {encoding: 'utf8'});
    let got; try { got = JSON.parse(r.stdout); } catch (_) { throw new Error('PHP : ' + r.stdout + r.stderr); }
    cas.forEach(([pays, [lat, lon], jour, juste], i) => {
        assert.equal(got[i], juste, `météo, ${pays} ${lat}, le ${jour}`);
        if (pays === 'FR') { const [y, m, d] = jour.split('-').map(Number); assert.equal(L.legalOffset(L.jd(y, m, d, 12), lat, lon, 'France').h * 60, juste, `Lune, ${lat}, le ${jour}`); }
    });
});

t('17. 📅 « 45 B.C. », « 450 v. Chr. » : pas l’an 45 après ; l’an républicain en vrais chiffres romains', () => {
    for (const [d, [annee, point]] of Object.entries(PHP.bc)) { const juste = {845: 845, '12 mars 1845': 1845, '1712 b. Caen': 1712}[d] ?? null; assert.equal(annee, juste, `« ${d} » : année ${annee}`); assert.equal(point, juste, `« ${d} » : point ${point}`); }
    assert.deepEqual(PHP.romain, {2: ['II', 2], 4: ['IV', 4], 9: ['IX', 9], 14: ['XIV', 14], 79: ['LXXIX', 79], 99: ['XCIX', 99]}); // (an LXXIX : la Commune de Paris, 1871)
});

t('18. 🇫🇷 une date républicaine garde sa vraie année : champs de date (tri, frises, âges), tableur, feuille reliée', () => {
    const ui = fs.readFileSync(path.join(root, 'assets/js/app-ui.js'), 'utf8'), src = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), ligne = n => src.match(new RegExp(`^ {4}function ${n}\\(.*$`, 'm'))[0];
    const lire = vm.runInNewContext(`(() => { const UI = {}; ${['gregorianToJdn', 'jdnToGregorian', 'republicanLeap', 'republicanYearDays', 'republicanToJdn'].map(ligne).join('\n')}; const A = () => ({republicanToJdn, jdnToGregorian});
        ${ui.match(/^ {4}const fold = .*$/m)[0]}\n${ui.slice(ui.indexOf('    /* ═════ C4 Dates'), ui.indexOf('    const dateHelpHtml = r =>'))}\n${ui.slice(ui.indexOf('    const Y2_MONTHS ='), ui.indexOf('\n    };', ui.indexOf('    UI.twoDigitYear = raw =>')) + 7)}\nreturn UI.readDate; })()`);
    const v = x => { const r = lire(x); return r.ok ? [r.y, r.k] : r.text; };
    assert.deepEqual(v('15 brumaire an II'), [1793, 17931105], '15 brumaire an II = 5 novembre 1793 (pas 1794)');
    assert.deepEqual(v('9 thermidor an II'), [1794, 17940727], '9 thermidor an II = 27 juillet 1794');
    assert.deepEqual(v('10 nivôse an XIV'), [1805, 18051231], 'le dernier jour du calendrier');
    assert.deepEqual(v('2e jour complémentaire an II'), [1794, 17940918], 'les jours complémentaires se lisent aussi');
    assert.match(lire('6e jour complémentaire an II').text, /impossible/, 'l’an II n’en a que cinq');
    assert.equal(lire('entre 15 brumaire an II et 1er décembre 1793').ok, true, 'dans le bon ordre : acceptée');
    const T = require('../assets/js/app-tableur-engine.js').readActDate('3e jour complémentaire an VII');
    assert.deepEqual([T?.y, T?.m, T?.d], [1799, 9, 19], 'tableur et calculette : 3e jour complémentaire an VII = 19 septembre 1799');
    // une feuille reliée : deux lignes justes, l'une avec un décès, l'autre avec une naissance en calendrier républicain
    const A = JSON.parse(run(`require 'lib/bootstrap.php'; require 'tests/api_functions.php'; require_once 'lib/sheet_link.php';
        $vide = array_fill_keys(['first_name', 'last_name', 'age', 'occupation', 'event_type', 'event_date', 'birth', 'death', 'person_id', 'position', 'household', 'house', 'street'], '');
        $rows = []; foreach ([['Jean', 'MAZAUD', '7 mai 1790', '12 frimaire an XII'], ['Louise', 'LACOMBE', '12 thermidor an II', '3 mars 1850'], ['Paul', 'DURAND', '1870', '1812']] as $i => [$p, $n, $b, $d]) { $rows[] = ['i' => $i, 'row' => $i, 'key' => "k$i", 'f' => ['first_name' => $p, 'last_name' => $n, 'birth' => $b, 'death' => $d] + $vide]; }
        echo json_encode(array_map(fn($a) => [$a['problem'], $a['by']], sheet_push_analyze(db(), 'persons', $rows, [], [])), JSON_UNESCAPED_UNICODE);`));
    assert.deepEqual(A, [['', 1790], ['', 1794], ['Décès avant la naissance', 1870]], 'mort le 12 frimaire an XII (1803), pas en l’an 12 ; née en 1794');
});

/** Un OfflineAudioContext juste assez grand pour les filtres : les formules de la norme Web Audio (le Q d'un passe-haut est en décibels) */
function fauxSon() {
    class AudioBuffer { constructor({length, numberOfChannels, sampleRate}) { Object.assign(this, {length, numberOfChannels, sampleRate, duration: length / sampleRate, d: Array.from({length: numberOfChannels}, () => new Float32Array(length))}); } getChannelData(c) { return this.d[c]; } copyToChannel(x, c) { this.d[c].set(x); } }
    const coef = (n, sr) => {
        const w = 2 * Math.PI * n.frequency.value / sr, c = Math.cos(w), s = Math.sin(w); let b, a;
        if (n.type === 'highpass') { const al = s / (2 * 10 ** (n.Q.value / 20)); b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
        else if (n.type === 'highshelf') { const A = 10 ** (n.gain.value / 40), r = s * Math.SQRT2 * Math.sqrt(A); b = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)]; a = [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]; }
        else throw new Error('filtre non prévu : ' + n.type);
        return [...b, a[1], a[2]].map(v => v / a[0]);
    };
    class OfflineAudioContext {
        constructor(ch, len, sr) { this.ch = ch; this.len = len; this.sampleRate = sr; this.destination = {}; this.chain = []; }
        node(o) { o.connect = to => { to.from = o; return to; }; return o; }
        createBufferSource() { return this.src = this.node({buffer: null, start() {}}); }
        createBiquadFilter() { return this.node({type: 'lowpass', frequency: {value: 350}, gain: {value: 0}, Q: {value: 1}}); }
        async startRendering() {
            const out = new AudioBuffer({length: this.len, numberOfChannels: this.ch, sampleRate: this.sampleRate}), list = []; for (let n = this.destination.from; n && n !== this.src; n = n.from) list.unshift(n);
            for (let c = 0; c < this.ch; c++) { let x = Float64Array.from(this.src.buffer.getChannelData(c)); for (const n of list) { const [b0, b1, b2, a1, a2] = coef(n, this.sampleRate), y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) y[i] = b0 * x[i] + b1 * (x[i - 1] || 0) + b2 * (x[i - 2] || 0) - a1 * (y[i - 1] || 0) - a2 * (y[i - 2] || 0); x = y; } out.d[c].set(x); }
            return out;
        }
    }
    return {AudioBuffer, OfflineAudioContext};
}
(async () => {
    try {
        const K = fauxSon(), E = sandbox(['heritage-audio-engine.js'], K).LCNDA_EXT.audioEngine, M = require('../assets/js/heritage-montage-plus.js'), sr = 48000, n = sr * 4;
        // des sons de sonie connue (libebur128 par FFmpeg, et pyloudnorm) : basse de 50 Hz, 100 Hz, la 440, 1 kHz, à 0,2 d'amplitude
        for (const [hz, juste] of [[50, -21.64], [100, -18.85], [440, -17.72], [1000, -17.02]]) {
            const x = Float32Array.from({length: n}, (_, i) => 0.2 * Math.sin(2 * Math.PI * hz * i / sr)), b = new K.AudioBuffer({length: n, numberOfChannels: 1, sampleRate: sr}); b.copyToChannel(x, 0);
            const studio = await E.lufs(b), montage = M.lufs([x], sr).lufs;
            assert.ok(Math.abs(studio - juste) < 0.1, `${hz} Hz, Studio son : ${studio.toFixed(2)} au lieu de ${juste}`);
            assert.ok(Math.abs(montage - juste) < 0.1, `${hz} Hz, montage : ${montage.toFixed(2)} au lieu de ${juste}`);
        }
        done++; console.log('✓ 14. 📢 la sonie (LUFS) : la norme BS.1770, le même nombre dans le Studio son et dans le montage');
    } catch (e) { fails++; console.log('✗ 14. 📢 la sonie (LUFS)\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); }
    fs.rmSync(dir, {recursive: true, force: true});
    console.log(`\n${done} essai(s) passé(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
