'use strict';
/**
 * ✍️ 📅 Noms et dates (Réglages → Apparence → « Noms et dates ») : assets/js/app-noms-dates.js, personName / years / dates de la fiche (app.js),
 * full_name() (lib/bootstrap.php), le trésor qui suit (heritage-tresors-t1-reglages.js).
 *   node tests/test-noms-dates.js
 *  1. sans navigateur : chaque ordre, capitales, tous les prénoms / prénom usuel, particule ; chaque format de date (long, 12/03/1890,
 *     année seule, US, GB, DE, NL, ISO, Généalogistes) ; les dates incomplètes restent incomplètes, rien d'inventé, autres calendriers
 *     intacts ; l'âge ; le défaut ne change rien (en français : la date comme tapée) ; full_name() côté serveur ; les clés listées partout ;
 *     partout : nameOr / ndName / ndDate (sans réglage : le texte d'avant), display_date() côté serveur = formatDate(), sélecteur, site web, lignes des listes, masques des invités ;
 *  2. le navigateur (base d'essai tests/prendre-depuis-seed.js) : la fiche et la liste suivent le réglage, le tri ne change pas,
 *     le sélecteur, le livre de famille, le site web, l'export de la fiche et la carte suivent le réglage (et reviennent à l'identique),
 *     le cadre (aperçu en direct, ↶ Annuler), le trésor garde son propre choix, 390 px clair et sombre sans débordement, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${count} réussi(s), ${failed} échoué(s)`); process.exit(failed ? 1 : 0); };
const N = require('../assets/js/app-noms-dates.js');
const D = (s, lang = 'fr') => x => N.formatDate(x, {s: {...N.D_DEF, ...s}, lang});

(async () => {
    /* ═════ 1. sans navigateur ═════ */
    await t('noms : Prénom NOM (défaut, comme avant), NOM Prénom, capitales, prénom usuel, particule et titre', () => {
        const j = {first_name: 'Jeanne Marie', middle_name: 'Louise', last_name: 'Mazaud'};
        assert.equal(N.formatName(j), 'Jeanne Marie Louise Mazaud', 'défaut : comme avant (nom comme écrit)');
        assert.equal(N.formatName(j, {...N.N_DEF, order: 'lf'}), 'Mazaud Jeanne Marie Louise');
        assert.equal(N.formatName(j, {...N.N_DEF, caps: true}), 'Jeanne Marie Louise MAZAUD');
        assert.equal(N.formatName(j, {...N.N_DEF, first: 'usual'}), 'Jeanne Mazaud');
        assert.equal(N.formatName(j, {order: 'lf', caps: true, first: 'usual'}), 'MAZAUD Jeanne');
        assert.equal(N.formatName({first_name: 'Jean-Pierre Auguste', last_name: 'durand'}, {...N.N_DEF, first: 'usual', caps: true}), 'Jean-Pierre DURAND', 'un prénom composé reste entier');
        assert.equal(N.formatName({first_name: 'Marie "Jeanne"', last_name: 'Valombre'}, {...N.N_DEF, first: 'usual'}), 'Jeanne Valombre', 'le prénom usuel marqué');
        assert.equal(N.formatName({first_name: 'Jean', prefix: 'de', last_name: 'Lacombe'}, {order: 'lf', caps: true, first: 'all'}), 'de LACOMBE Jean', 'la particule reste avec le nom, en minuscules');
        assert.equal(N.formatName({first_name: 'Jeanne', prefix: "d'", last_name: 'Arc'}, {...N.N_DEF, caps: true}), "Jeanne d'ARC");
        assert.equal(N.formatName({first_name: 'Jean', prefix: 'Dr', last_name: 'Lacombe'}, {...N.N_DEF, order: 'lf'}), 'Dr Lacombe Jean', 'un titre reste devant');
        // ép.
        const w = {first_name: 'Jeanne', last_name: 'Mazaud', gender: 'female'}, h = [{last_name: 'Lacombe', gender: 'male'}];
        assert.equal(N.spouseNote(w, h), '', 'éteint au départ (comme avant)');
        assert.equal(N.spouseNote(w, h, {...N.N_DEF, ep: true, caps: true}), 'ép. LACOMBE');
        assert.equal(N.spouseNote({...w, gender: 'male'}, h, {...N.N_DEF, ep: true}), '', 'pas pour un homme');
    });
    await t('dates : défaut en français = comme tapée (rien ne change pour les habitués)', () => {
        for (const x of ['12 mars 1890', '1er juillet 1887', '12/03/1890', 'vers 1890', 'avant 1702', '3 JUL 1832', '1890-03-12', 'mars 1890', 'entre 1880 et 1885']) assert.equal(D({})(x), x);
        assert.equal(N.formatDate(null), ''); assert.equal(N.formatDate(''), '');
    });
    await t('dates : chaque format (long, 12/03/1890, année seule, US, GB, DE/PL, NL, ISO, Généalogistes)', () => {
        const x = '12 mars 1890';
        assert.equal(D({style: 'long'})(x), '12 mars 1890'); assert.equal(D({style: 'long'})('1er juillet 1887'), '1er juillet 1887');
        assert.equal(D({style: 'num'})(x), '12/03/1890'); assert.equal(D({style: 'year'})(x), '1890');
        const c = country => D({style: 'num', country})(x);
        assert.equal(c('fr'), '12/03/1890'); assert.equal(c('us'), '03/12/1890'); assert.equal(c('gb'), '12/03/1890'); assert.equal(c('de'), '12.03.1890');
        assert.equal(c('nl'), '12-03-1890'); assert.equal(c('iso'), '1890-03-12'); assert.equal(c('gen'), '12 MAR 1890');
        // toutes les écritures comprises (C4)
        for (const y of ['12/03/1890', '12.03.1890', '1890-03-12', '12 MAR 1890', 'March 12, 1890', '12 Mars 1890']) assert.equal(D({style: 'num', country: 'iso'})(y), '1890-03-12', y);
        // selon la langue de l'app
        assert.equal(D({}, 'de')(x), '12.03.1890'); assert.equal(D({}, 'nl')(x), '12-03-1890'); assert.equal(D({}, 'es')(x), '12/03/1890'); assert.equal(D({}, 'pl')(x), '12.03.1890');
        assert.match(D({}, 'en')(x), /^(03\/12\/1890|12\/03\/1890)$/);
        assert.equal(N.countryOfLang('it'), 'fr'); assert.equal(N.countryOfLang('pt'), 'fr');
        assert.equal(D({style: 'long'}, 'en')('12 mars 1890').replace(/,/g, ''), D({style: 'long', country: 'us'}, 'en')('12 mars 1890').replace(/,/g, ''));
        assert.match(D({style: 'long', country: 'us'}, 'en')(x), /March 12, 1890/);
        assert.match(D({style: 'long', country: 'gb'}, 'en')(x), /12 March 1890/);
        assert.match(D({style: 'long'}, 'de')(x), /12\. März 1890/);
    });
    await t('dates incomplètes ou approximatives : restent incomplètes, les mots autour gardés, rien d’inventé', () => {
        for (const s of [{style: 'num'}, {style: 'long'}, {style: 'num', country: 'us'}, {style: 'num', country: 'iso'}, {style: 'num', country: 'gen'}]) {
            const f = D(s);
            assert.equal(f('vers 1890'), 'vers 1890'); assert.equal(f('avant 1702'), 'avant 1702'); assert.equal(f('1890'), '1890');
            assert.equal(f('entre 1880 et 1885'), 'entre 1880 et 1885'); assert.equal(f('ABT 1890'), 'ABT 1890');
            assert.doesNotMatch(f('mars 1890'), /\b0?1[\/.\- ]0?3|12/, 'pas de jour inventé');
            assert.match(f('vers 12 mars 1890'), /^vers /, 'le « vers » reste');
        }
        assert.equal(D({style: 'num'})('mars 1890'), '03/1890'); assert.equal(D({style: 'num', country: 'iso'})('mars 1890'), '1890-03');
        assert.equal(D({style: 'num', country: 'gen'})('mars 1890'), 'MAR 1890'); assert.equal(D({style: 'long'})('mars 1890'), 'mars 1890');
        assert.equal(D({style: 'year'})('vers 12 mars 1890'), 'vers 1890'); assert.equal(D({style: 'year'})('mars 1890'), '1890');
        assert.equal(D({style: 'num'})('31/02/1890'), '31/02/1890', 'une date impossible reste comme tapée');
        assert.equal(D({style: 'num'})('de 12 mars 1890 à 1895'), 'de 12/03/1890 à 1895');
        for (const r of ['22 ventôse an IX', '12 brumaire an III', 'an II', '@#DJULIAN@ 12 MAR 1690']) assert.equal(D({style: 'num', country: 'us'})(r), r, `autre calendrier intact : ${r}`);
        assert.equal(N.formatDate('12 mars 1690', {calendar: 'julian', s: {...N.D_DEF, style: 'num'}, lang: 'fr'}), '12 mars 1690');
    });
    await t('l’âge : « à 71 ans », « à environ … » si une date est incomplète, rien si on ne sait pas', () => {
        assert.equal(N.ageText('12 mars 1890', '2 novembre 1961'), 'à 71 ans');
        assert.equal(N.ageText('12 mars 1890', '2 mars 1961'), 'à 70 ans', 'avant l’anniversaire');
        assert.equal(N.ageText('1890', '1961'), 'à environ 71 ans');
        assert.equal(N.ageText('12 mars 1890', 'vers 1912'), 'à environ 22 ans');
        assert.equal(N.ageText('', '1961'), ''); assert.equal(N.ageText('1961', '1890'), '');
    });
    await t('le trésor suit le réglage commun (tresorDefaults) ; défaut = les défauts du trésor', () => {
        assert.deepEqual(N.tresorDefaults(), {order: 'fl', last: 'asis', first: 'all', dates: 'long', age: false});
        const src = read('assets/js/heritage-tresors-t1-reglages.js');
        assert.match(src, /\{\.\.\.DEFAULTS, \.\.\.globalDefaults\(\), \.\.\.base, \.\.\.own\}/, 'le choix fait dans le trésor passe par-dessus');
    });
    await t('serveur : full_name() suit « genealogie-noms », full_name_plain() pour trier ; sans réglage comme avant', () => {
        const php = String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php';
$j = ['first_name' => 'Jeanne Marie', 'middle_name' => '', 'last_name' => 'Mazaud', 'prefix' => 'de'];
$o = [full_name($j, ['order' => 'fl', 'caps' => false, 'first' => 'all'])];
name_display_settings(['order' => 'lf', 'caps' => true, 'first' => 'usual']);
$o[] = full_name($j); $o[] = full_name_plain($j);
echo json_encode($o, JSON_UNESCAPED_UNICODE);`;
        const r = spawnSync('php', ['-r', php], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: fs.mkdtempSync('/tmp/lcnda-nd-'), GENEALOGY_SKIP_REFERENCE: '1'}});
        if (r.error) { console.log('  (php absent : sauté)'); return; }
        const out = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepEqual(out, ['Jeanne Marie de Mazaud', 'de MAZAUD Jeanne', 'Jeanne Marie de Mazaud']);
        assert.match(read('lib/family_book.php'), /full_name_plain\(\$a\)/, 'le livre de famille trie sans le réglage');
    });
    await t('les clés : app.js, api.php, Réglages enregistrés, inventaire ; jamais confirm/prompt/alert', () => {
        const app = read('assets/js/app.js'), keys = app.slice(app.indexOf('const SITE_DEFAULT_KEYS'), app.indexOf('];', app.indexOf('const SITE_DEFAULT_KEYS')));
        const api = read('api.php'), al = api.slice(api.indexOf('function site_defaults_allowed_keys'), api.indexOf('];', api.indexOf('function site_defaults_allowed_keys')));
        for (const k of ['genealogie-noms', 'genealogie-dates']) {
            assert.ok(keys.includes(`'${k}'`), `SITE_DEFAULT_KEYS ${k}`); assert.ok(al.includes(`'${k}'`), `site_defaults_allowed_keys ${k}`);
            assert.ok(read('assets/js/heritage-studio.js').includes(`'${k}'`), `Réglages enregistrés ${k}`);
            assert.ok(read('docs/reglages-inventaire.md').includes('`' + k + '`'), `inventaire ${k}`);
        }
        const src = read('assets/js/app-noms-dates.js');
        assert.doesNotMatch(src, /\b(confirm|prompt|alert)\(/);
        assert.doesNotMatch(src, /Personne #/);
        const ix = read('index.php'), at = ix.indexOf('assets/js/app-noms-dates.js?v=');
        assert.ok(at > 0 && at < ix.indexOf('assets/js/app.js?v='), 'chargé avant app.js');
        assert.match(read('index.php'), /assets\/css\/noms-dates\.css\?v=\d+/);
    });

    await t('partout : nameOr / ndName / ndDate rendent le texte d’avant sans réglage ; les masques « Personne vivante » gagnent toujours', () => {
        const ls = {}; const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
        Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; }}});
        try {
            const j = {first_name: 'Jeanne Marie', last_name: 'Mazaud'};
            assert.equal(N.namesDefault(), true); assert.equal(N.datesDefault(), true);
            assert.equal(N.nameOr(j, 'Jeanne Marie MAZAUD (écrit à la main)'), 'Jeanne Marie MAZAUD (écrit à la main)', 'sans réglage : la chaîne d’avant, à l’octet près');
            assert.equal(N.formatDate('2 février 1747'), '2 février 1747');
            ls['genealogie-noms'] = JSON.stringify({order: 'lf', caps: true, first: 'usual'}); ls['genealogie-dates'] = JSON.stringify({style: 'year'});
            assert.equal(N.nameOr(j, 'x'), 'MAZAUD Jeanne');
            assert.equal(N.nameOr({first_name: 'Jean', last_name: 'Lacombe'}, 'x', {caps: true}), 'LACOMBE Jean');
            assert.equal(N.nameOr({first_name: '', last_name: ''}, 'Personne sans nom'), 'Personne sans nom', 'rien de connu : le texte d’avant');
            for (const m of ['Personne vivante', 'Fiche confidentielle']) {
                assert.equal(N.nameOr({first_name: m, last_name: ''}, m), m, `masque intact : ${m}`);
                assert.equal(N.formatName({first_name: m, last_name: ''}), m, `masque intact (formatName) : ${m}`);
            }
            assert.equal(N.formatDate('2 février 1747'), '1747');
            assert.equal(N.formatDate('22 ventôse an IX'), '22 ventôse an IX');
        } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
        // les petits relais posés dans les modules : sans le module Noms et dates (ou dans Node), le texte d'avant
        const helper = /const ndName = \(p, legacy, o\) => \(globalThis\.LCNDA_NOMS_DATES\?\.nameOr \? globalThis\.LCNDA_NOMS_DATES\.nameOr\(p, legacy, o\) : legacy\);/;
        const files = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js') && read('assets/js/' + f).includes('const ndName ='));
        assert.ok(files.length >= 20, `des écrans convertis (${files.length})`);
        for (const f of files) assert.match(read('assets/js/' + f), helper, f);
    });
    await t('serveur : display_date() = formatDate() du navigateur (mêmes réglages, mêmes dates)', () => {
        const samples = ['12 mars 1890', '1er juillet 1887', '2 février 1747', 'vers 12 mars 1890', 'mars 1890', '1890', 'vers 1890', 'avant 1702', 'entre 1880 et 1885',
            '12/03/1890', '1890-03-12', '3 JUL 1832', 'March 12, 1890', '31/02/1890', 'de 12 mars 1890 à 1895', '22 ventôse an IX', 'an II', '@#DJULIAN@ 12 MAR 1690', '', 'ABT 1890'];
        const sets = [{}, {style: 'long'}, {style: 'num'}, {style: 'year'}, {style: 'num', country: 'us'}, {style: 'num', country: 'iso'}, {style: 'num', country: 'gen'}, {style: 'num', country: 'de'}, {style: 'long', country: 'gb'}];
        const langs = ['fr', 'en', 'de'];
        const cases = [];
        for (const s of sets) for (const lang of langs) for (const x of samples) cases.push({s: {...N.D_DEF, ...s}, lang, x, cal: ''});
        cases.push({s: {...N.D_DEF, style: 'num'}, lang: 'fr', x: '12 mars 1690', cal: 'julian'});
        const dir = fs.mkdtempSync('/tmp/lcnda-nd-'), inp = path.join(dir, 'in.json'); fs.writeFileSync(inp, JSON.stringify(cases));
        const php = String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php';
$o = []; foreach (json_decode(file_get_contents($argv[1]), true) as $c) { $o[] = display_date($c['x'], $c['cal'], $c['s'], $c['lang']); }
echo json_encode($o, JSON_UNESCAPED_UNICODE);`;
        const r = spawnSync('php', ['-r', php, inp], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_SKIP_REFERENCE: '1'}});
        if (r.error) { console.log('  (php absent : sauté)'); return; }
        const out = JSON.parse(r.stdout.trim().split('\n').pop());
        const diff = cases.map((c, i) => [c, N.formatDate(c.x, {s: c.s, lang: c.lang, calendar: c.cal}), out[i]]).filter(([, a, b]) => a !== b);
        assert.deepEqual(diff.slice(0, 5), [], `${diff.length} écart(s)`);
        assert.equal(out[cases.findIndex(c => c.x === '2 février 1747' && c.lang === 'fr')], '2 février 1747', 'défaut : comme tapée');
    });
    await t('serveur : sélecteur, site web, lignes des listes suivent le réglage ; sans réglage comme avant ; invités : les masques gagnent', () => {
        const php = String.raw`require 'lib/paths.php';
$p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/picker.php'; require_once 'lib/website.php'; require_once 'lib/visibilite.php';
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(1,'Jeanne Marie','Mazaud','female','deceased',0),(2,'Pierre','Lacombe','male','living',0),(3,'Louise','Durand','female','deceased',1),(4,'Paul \"Popaul\"','Valombre','male','deceased',0)");
$B = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,?,'12 mars 1890',1890),('person',4,?,'vers 1902',1902)")->execute([$B, $B]);
$titles = fn() => array_map(fn($i) => [$i['title'], $i['meta']], picker_search($pdo, ['kind' => 'person', 'ids' => '1,2,3,4'])['groups'][0]['items'] ?? []);
$jm = ['first_name' => 'Jeanne Marie', 'middle_name' => '', 'last_name' => 'Mazaud'];
$rows = fn() => nd_names_rows($pdo, [['n' => 'Paul "Popaul" Valombre', 'id' => 4], ['n' => 'Pierre Lacombe et Paul "Popaul" Valombre', 'a' => 2, 'b' => 4], ['n' => 'Jeanne Marie Mazaud · recensement', 'id' => 1]], ['n' => ['id', 'a', 'b']]);
$out = ['default' => $titles(), 'web_default' => website_name($jm), 'rows_default' => $rows()];
name_display_settings(['order' => 'lf', 'caps' => true, 'first' => 'usual']);
date_display_settings(['style' => 'year', 'country' => '', 'age' => false]);
$out['set'] = $titles(); $out['web_set'] = website_name($jm); $out['rows_set'] = $rows();
$pdo->exec("INSERT OR REPLACE INTO app_settings(key,value) VALUES('lcnda-vis-guests','{\"hide\":true}')");
vis_guests_shadow($pdo);
$out['guest'] = $titles();
$out['guest_rows'] = nd_names_rows($pdo, [['n' => 'Personne vivante', 'id' => 2], ['n' => 'Fiche confidentielle', 'id' => 3]], ['n' => 'id']);
echo json_encode($out, JSON_UNESCAPED_UNICODE);`;
        const r = spawnSync('php', ['-r', php], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: fs.mkdtempSync('/tmp/lcnda-nd-'), GENEALOGY_SKIP_REFERENCE: '1'}});
        if (r.error) { console.log('  (php absent : sauté)'); return; }
        const o = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepEqual(o.default, [['Louise DURAND', ''], ['Pierre LACOMBE', ''], ['Jeanne Marie MAZAUD', '° 12 mars 1890'], ['Paul "Popaul" VALOMBRE', '° vers 1902']], 'sans réglage : comme avant');
        assert.equal(o.web_default, 'Jeanne Marie MAZAUD');
        assert.deepEqual(o.rows_default.map(x => x.n), ['Paul "Popaul" Valombre', 'Pierre Lacombe et Paul "Popaul" Valombre', 'Jeanne Marie Mazaud · recensement'], 'sans réglage : les lignes intactes');
        assert.deepEqual(o.set, [['DURAND Louise', ''], ['LACOMBE Pierre', ''], ['MAZAUD Jeanne', '° 1890'], ['VALOMBRE Popaul', '° vers 1902']]);
        assert.equal(o.web_set, 'MAZAUD Jeanne');
        assert.deepEqual(o.rows_set.map(x => x.n), ['VALOMBRE Popaul', 'LACOMBE Pierre et VALOMBRE Popaul', 'MAZAUD Jeanne · recensement']);
        assert.deepEqual(o.guest.slice(0, 2), [['Fiche confidentielle', ''], ['Personne vivante', '']], 'invités : les masques gagnent');
        assert.deepEqual(o.guest_rows.map(x => x.n), ['Personne vivante', 'Fiche confidentielle']);
    });

    /* ═════ 2. le navigateur ═════ */
    let S;
    try { S = require('./prendre-depuis-seed.js'); } catch (e) { console.log('— navigateur : base d’essai absente, partie sautée'); finish(); return; }
    let B;
    try { B = await S.start(); } catch (e) { console.log('— navigateur : Playwright ou PHP absent, partie sautée', e.message); finish(); return; }
    const p = B.page, sleep = S.sleep;
    const consoleErrs = [];
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|tile\.openstreetmap|net::/i.test(m.text())) consoleErrs.push(m.text()); });
    try {
        const setN = (n, d) => p.evaluate(([a, b]) => { const w = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }; w('genealogie-noms', a); w('genealogie-dates', b); }, [n, d]);
        const openPerson = async () => { await B.go('personnes', {currentPersonId: 3}); await p.waitForSelector('#workspace .person-hero h2', {timeout: 20000}); await sleep(300); };
        const hero = () => p.evaluate(() => ({name: document.querySelector('#workspace .person-hero h2').textContent.trim(), years: document.querySelector('#workspace .person-meta span').textContent.trim(),
            dates: [...document.querySelectorAll('#workspace .event-row .event-date')].map(e => e.firstChild?.textContent?.trim() || '').filter(Boolean), ep: document.querySelector('#workspace .person-hero .nd-ep')?.textContent || ''}));
        const openSettings = async () => { await B.go('maintenance', {maintenanceTab: 'look_theme', regATab: {look_theme: 'Langue, noms, dates, unités'}}); /* l’onglet du cadre (« Langue » et « Noms, dates, unités » réunis : maquette look-navigation-bilan.html) */ await p.waitForSelector('#lc-noms-dates input[name="nd_order"]', {timeout: 20000, state: 'attached'}); await sleep(300); };

        await setN(null, null);
        await openPerson();
        const base = await hero();
        await t('sans réglage : la fiche comme avant (Prénom NOM, dates telles que tapées)', async () => {
            const raw = await p.evaluate(() => window.LCNDA_APP.api('person', {id: 3}));
            assert.equal(base.name, window_plain(raw.person));
            const typed = (raw.events || []).map(e => e.date_text).filter(Boolean);
            assert.ok(typed.length > 0, 'des dates sur la fiche');
            typed.forEach(x => assert.ok(base.dates.includes(x), `« ${x} » affichée telle que tapée`));
            assert.equal(base.ep, '');
        });
        await t('NOM Prénom, 12/03/1890 US, l’âge : la fiche suit ; la date enregistrée ne change pas', async () => {
            await setN({order: 'lf', caps: true}, {style: 'num', country: 'us', age: true});
            await openPerson();
            const h = await hero(), raw = await p.evaluate(() => window.LCNDA_APP.api('person', {id: 3}));
            assert.ok(h.name.startsWith(String(raw.person.last_name).toUpperCase() + ' '), `NOM d’abord : ${h.name}`);
            assert.ok(h.dates.some(x => /^\d\d\/\d\d\/\d{4}$/.test(x)), `dates en 03/12/1890 : ${h.dates.join(' | ')}`);
            const birth = (raw.events || []).find(e => e.gedcom_tag === 'BIRT');
            if (birth) { const m = birth.date_text.match(/^(\d+) (\S+) (\d{4})$/); if (m) assert.ok(h.dates.includes(N.formatDate(birth.date_text, {s: {...N.D_DEF, style: 'num', country: 'us'}, lang: 'fr'}))); }
            assert.equal((await p.evaluate(() => window.LCNDA_APP.api('person', {id: 3}))).events.find(e => e.gedcom_tag === 'BIRT')?.date_text, birth?.date_text, 'rien de réécrit');
        });
        await t('le tri des personnes ne suit pas l’ordre d’écriture (personNamePlain)', async () => {
            const r = await p.evaluate(() => { const A = window.LCNDA_APP, x = {first_name: 'Jeanne', last_name: 'Mazaud'}; return [A.personName(x), A.personNamePlain(x)]; });
            assert.deepEqual(r, ['MAZAUD Jeanne', 'Jeanne Mazaud']);
        });
        await t('partout : sélecteur, livre de famille, site web, export de la fiche, carte suivent NOM Prénom + année seule ; sans réglage comme avant', async () => {
            const grab = () => p.evaluate(async () => {
                const A = window.LCNDA_APP;
                const pk = await A.api('picker_search', {kind: 'person', ids: '1'});
                const it = pk.groups?.[0]?.items?.[0] || {};
                const fb = await (await fetch('api.php?action=export_family_book&format=html')).text();
                const wr = JSON.stringify(await A.api('website_render', {blocks: JSON.stringify([{kind: 'person', person: 1}])}));
                const m = window.LCNDA_FICHE_EXPORTS.buildModel(await A.api('person', {id: 1}), {privacy: 'show'});
                return {title: it.title, meta: it.meta, fb, wr, model: JSON.stringify(m), mname: m.name};
            });
            await setN(null, null); await sleep(1600); // (le réglage part dans la base en ~1 s)
            const d = await grab();
            assert.equal(d.title, 'Pierre LACOMBE'); assert.match(d.meta, /^° 2 février 1747\b/);
            assert.match(d.fb, /<h2[^>]*>Pierre LACOMBE</); assert.match(d.fb, /class="d">2 février 1747</);
            assert.match(d.wr, /Pierre LACOMBE/); assert.match(d.wr, /2 février 1747/);
            assert.match(d.model, /2 février 1747/);
            await setN({order: 'lf', caps: true, first: 'usual'}, {style: 'year'}); await sleep(1600);
            const s = await grab();
            assert.equal(s.title, 'LACOMBE Pierre', 'sélecteur'); assert.match(s.meta, /^° 1747 /, 'sélecteur : année seule');
            assert.match(s.fb, /<h2[^>]*>LACOMBE Pierre</, 'livre de famille : le titre de la fiche'); assert.doesNotMatch(s.fb, /<h2[^>]*>Pierre LACOMBE</);
            assert.doesNotMatch(s.fb, /class="d">2 février 1747</, 'livre de famille : repères en année seule'); assert.match(s.fb, /class="d">1747</); // (la biographie, un récit, garde ses propres phrases)
            assert.match(s.wr, /LACOMBE Pierre/, 'site web'); assert.doesNotMatch(s.wr, /2 février 1747/, 'site web : année seule');
            assert.equal(s.mname, 'LACOMBE Pierre', 'export de la fiche');
            { const m = JSON.parse(s.model); delete m.bio; assert.doesNotMatch(JSON.stringify(m), /2 février 1747/, 'export de la fiche : année seule'); assert.equal(m.events.find(e => e.tag === 'BIRT')?.date, '1747'); }
            // la carte : l'infobulle d'un lieu
            await B.go('carte'); await p.waitForSelector('[data-map-group]', {timeout: 20000, state: 'attached'}); await sleep(400);
            const tip = await p.evaluate(() => { const b = document.querySelector('[data-map-group]'); b.dispatchEvent(new MouseEvent('mouseenter', {bubbles: true})); const tp = document.getElementById('map-tooltip');
                return tp ? {names: [...tp.querySelectorAll('button em')].map(e => e.textContent), dates: [...tp.querySelectorAll('button span')].map(e => e.textContent)} : null; });
            assert.ok(tip && tip.names.length, 'infobulle de la carte');
            assert.ok(tip.names.every(n => /^[A-ZÀ-Ý' -]+ \S+$/.test(n) || /^Personne|^Événement/.test(n)), `carte : NOM Prénom (${tip.names.slice(0, 3).join(' | ')})`);
            assert.ok(tip.dates.every(x => !/\d{1,2} (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) \d{4}/.test(x)), `carte : année seule (${tip.dates.slice(0, 3).join(' | ')})`);
            await p.evaluate(() => document.getElementById('map-tooltip')?.remove());
            await setN(null, null); await sleep(1600);
            const back = await grab(); assert.equal(back.title, 'Pierre LACOMBE', 'remis au défaut'); assert.equal(back.fb, d.fb, 'livre de famille : identique à l’octet près');
        });
        await t('le cadre : options ✓/✗, aperçu en direct, « ↶ Annuler »', async () => {
            await setN(null, null);
            await openSettings();
            const n = await p.$$eval('#lc-noms-dates .nd-o', l => l.length); assert.equal(n, 6, 'Prénom NOM, NOM Prénom + 4 formats de date');
            assert.equal(await p.$$eval('#lc-noms-dates .nd-o .nd-pm', l => l.filter(x => /✓/.test(x.textContent) && /✗/.test(x.textContent)).length), 6);
            const pv0 = await p.textContent('#lc-noms-dates [data-nd-pv="noms"]');
            assert.match(pv0, /Jeanne Marie Louise Mazaud/);
            await p.click('#lc-noms-dates input[name="nd_order"][value="lf"]'); await sleep(150);
            assert.match(await p.textContent('#lc-noms-dates [data-nd-pv="noms"]'), /Mazaud Jeanne Marie Louise/, 'aperçu en direct');
            assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-noms'))), {order: 'lf'});
            await p.waitForSelector('.toast button, [data-undo], .ui-toast button', {timeout: 5000});
            const undo = await p.$$('text=↶ Annuler'); assert.ok(undo.length, 'le bouton ↶ Annuler');
            await undo[undo.length - 1].click(); await sleep(300);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-noms')), null, 'annulé');
            assert.equal(await p.evaluate(() => document.querySelector('#lc-noms-dates input[name="nd_order"]:checked').value), 'fl');
            await p.click('#lc-noms-dates input[name="nd_style"][value="year"]'); await sleep(150);
            assert.match(await p.textContent('#lc-noms-dates [data-nd-pv="dates"]'), /° 1890/);
            assert.match(await p.textContent('#lc-noms-dates [data-nd-pv="dates"]'), /vers 1890 · avant 1702 · 1890 · 22 ventôse an IX/, 'incomplètes et républicaine intactes');
            await p.click('#lc-noms-dates [data-nd-adv="dates"] summary');
            await p.selectOption('#lc-noms-dates [data-nd="country"]', 'gen'); await sleep(150);
            assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-dates'))), {style: 'year', country: 'gen'});
            await p.click('#lc-noms-dates input[name="nd_style"][value="num"]'); await sleep(150);
            assert.match(await p.textContent('#lc-noms-dates [data-nd-pv="dates"]'), /12 MAR 1890/);
            await p.click('#lc-noms-dates [data-nd-reset]'); await sleep(150);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-dates')), null);
        });
        await t('le trésor : suit le réglage commun, garde son propre choix seulement s’il a été changé là-bas', async () => {
            await setN({order: 'lf'}, {style: 'year', age: true});
            const r = await p.evaluate(() => { const E = window.LCNDA_EXT; if (!E.tresorPrefs) return null;
                const before = E.tresorPrefs('essai_nd');
                localStorage.setItem('genealogie-tresors-reglages', JSON.stringify({essai_nd: {order: 'fl', dates: 'short'}})); E.tresorPrefs.write?.(JSON.parse(localStorage.getItem('genealogie-tresors-reglages')));
                const after = E.tresorPrefs('essai_nd'), other = E.tresorPrefs('autre_nd');
                localStorage.removeItem('genealogie-tresors-reglages'); E.tresorPrefs.write?.({});
                return {b: [before.order, before.dates, before.age], a: [after.order, after.dates], o: [other.order, other.dates]}; });
            assert.ok(r, 'LCNDA_EXT.tresorPrefs');
            assert.deepEqual(r.b, ['lf', 'year', true], 'suit le réglage commun');
            assert.deepEqual(r.a, ['fl', 'short'], 'garde son choix');
            assert.deepEqual(r.o, ['lf', 'year'], 'les autres trésors suivent');
            await setN(null, null);
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await openSettings();
                await p.evaluate(th => { document.documentElement.dataset.theme = th; document.getElementById('lc-noms-dates')?.scrollIntoView(); document.querySelectorAll('#lc-noms-dates details').forEach(d => { d.open = true; }); }, theme);
                await sleep(200);
                const over = await p.evaluate(() => { const box = document.getElementById('lc-noms-dates'); if (!box || !box.getClientRects().length) return ['cadre invisible']; const r0 = box.getBoundingClientRect(); return [...box.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > r0.right + 1 || r.left < r0.left - 1); }).map(el => el.className || el.tagName).slice(0, 5); });
                assert.deepEqual(over, [], `${theme || 'clair'} : ${over.join(', ')}`);
                const sw = await p.evaluate(() => { const w = document.getElementById('workspace'); return w.scrollWidth - w.clientWidth; });
                assert.ok(sw <= 1, `pas de défilement de côté (${sw})`);
                if (process.env.ND_SHOTS) await p.screenshot({path: path.join(process.env.ND_SHOTS, `nd-390-${theme || 'light'}.png`), fullPage: false});
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = ''; });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('mode consultation : rien à régler', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await B.go('maintenance', {maintenanceTab: 'look_theme'}); await sleep(1200);
            assert.equal(await p.$('#lc-noms-dates'), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur JS', async () => {
            assert.deepEqual(B.errs, []);
            assert.deepEqual(consoleErrs, []);
        });
    } finally { await B.stop(); }
    finish();
})();

/** le nom comme avant (le même calcul que personNamePlain d'app.js) */
function window_plain(person) {
    const pre = String(person.prefix || '').trim(), last = String(person.last_name || '').trim(), part = pre && N.NAME_PARTICLE.test(pre);
    const lastFull = part && last ? (/['’]$/.test(pre) ? pre + last : `${pre} ${last}`) : last;
    return [part ? '' : pre, person.first_name, person.middle_name, lastFull || (part ? pre : ''), person.suffix].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}
