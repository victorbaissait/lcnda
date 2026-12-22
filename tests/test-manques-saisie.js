'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Ce qui manquait à la saisie (maquette docs/design/ce-qui-manque.html) :   node tests/test-manques-saisie.js
 *  1. 🗣 Qui savait quoi : l'information primaire / secondaire / indéterminée d'un indice du dossier de preuve (lib/preuve.php) —
 *     gardée, vidée si inventée ou pour une recherche, ↶ (prev), poids dans le schéma de preuve (preuve_item_weight),
 *     un dossier d'avant (sans la colonne) se lit sans rien écrire ;
 *  2. 👶 Enfant sans vie, ondoiement (lib/saisie_manques.php) : les deux types posés une fois par base (à la première écriture,
 *     jamais en lecture), « stillborn » dans l'arbre (pas pour une fiche confidentielle), GEDCOM : DEAT + « 2 TYPE Enfant sans vie »,
 *     CHR + « 2 TYPE Ondoiement », relus à l'import (Stillborn, Stillbirth, _STILLBORN, ondoyé) ;
 *  3. 🔤 Correcteur : la clé genealogie-correcteur des deux côtés (app.js, api.php), electron/spellcheck.js (adresse de
 *     téléchargement locale, dictionnaires copiés, langues, menu du clic droit) sans Electron, main.js qui s'en sert ;
 *  4. ✍️ Phrases du récit et 🌐 langues (lib/biographie_langues.php) : la biographie en 8 langues, une phrase à soi (champs,
 *     crochets, masculin|féminin), un type d'événement à soi entre dans le récit, ↶ (prev), clés refusées, GET sans écriture ;
 * Le navigateur (390 px, sombre, réglage, fenêtre des phrases, dossier de preuve) : vérifié à part avec tests/prendre-depuis-seed.js.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const done = () => { if (failed) { console.error(`${failed} essai(s) en échec`); process.exit(1); } console.log('tout est bon'); };

(async () => {
    // ── 3. sans PHP : le correcteur ──
    await t('🔤 clé genealogie-correcteur dans SITE_DEFAULT_KEYS et site_defaults_allowed_keys', async () => {
        const app = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8');
        const keys = app.slice(app.indexOf('SITE_DEFAULT_KEYS'), app.indexOf('SITE_DEFAULT_KEYS') + 40000);
        assert.match(keys, /'genealogie-correcteur'/);
        const api = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
        const f = api.slice(api.indexOf('function site_defaults_allowed_keys'));
        assert.match(f.slice(0, f.indexOf('\n}')), /'genealogie-correcteur'/);
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
        assert.match(idx, /assets\/js\/app-manques-saisie\.js\?v=\d+/); assert.match(idx, /assets\/css\/manques-saisie\.css\?v=\d+/);
    });
    await t('🔤 electron/spellcheck.js : adresse locale, dictionnaires copiés, langue de l’app + français, jamais Google', async () => {
        const spell = require('../electron/spellcheck.js');
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-spell-'));
        const calls = [];
        const ses = { storagePath: tmp, setSpellCheckerDictionaryDownloadURL: u => calls.push(['url', u]), setSpellCheckerLanguages: l => calls.push(['langs', l]), setSpellCheckerEnabled: v => calls.push(['on', v]), cookies: { on: () => {} } };
        const app = { isPackaged: false, getPath: () => tmp };
        const plat = Object.getOwnPropertyDescriptor(process, 'platform');
        Object.defineProperty(process, 'platform', { value: 'linux' });
        try {
            const dictDir = spell.dictDir(app);
            const have = fs.existsSync(path.join(dictDir, 'fr-FR-3-0.bdic'));
            const langs = spell.setupSession(app, ses, 'de');
            const url = calls.find(c => c[0] === 'url')[1];
            assert.match(url, /^file:\/\//, 'adresse de téléchargement locale'); assert.doesNotMatch(url, /google|gstatic|redirector/);
            assert.ok(url.endsWith('/'), 'l’adresse finit par /');
            if (have) {
                assert.deepEqual(langs, ['de', 'fr']);
                assert.ok(fs.existsSync(path.join(tmp, 'Dictionaries', 'de-DE-3-0.bdic')) && fs.existsSync(path.join(tmp, 'Dictionaries', 'fr-FR-3-0.bdic')), 'copiés dans Dictionaries');
                assert.deepEqual(calls.find(c => c[0] === 'langs')[1], ['de', 'fr']);
                assert.equal(fs.readFileSync(path.join(dictDir, 'LICENCE.txt'), 'utf8').includes('MPL'), true, 'licence à côté');
                // une langue inconnue : le français seul
                calls.length = 0; assert.deepEqual(spell.setupSession(app, ses, 'xx'), ['fr']);
            } else console.log('  (dictionnaires absents : npm run fetch:dicts — copie non vérifiée)');
            // macOS : rien à faire (correcteur du système)
            Object.defineProperty(process, 'platform', { value: 'darwin' });
            calls.length = 0; assert.deepEqual(spell.setupSession(app, ses, 'fr'), []); assert.equal(calls.length, 0);
        } finally { Object.defineProperty(process, 'platform', plat); fs.rmSync(tmp, { recursive: true, force: true }); }
        // le menu du clic droit : seulement sur un mot souligné, suggestions + « Ajouter au dictionnaire »
        let built = null; const Menu = { buildFromTemplate: tpl => { built = tpl; return { popup: () => {} }; } };
        const wc = { replaceMisspelling: w => { wc.rep = w; }, session: { addWordToSpellCheckerDictionary: w => { wc.add = w; } } };
        spell.contextMenu(Menu, wc, { isEditable: true, misspelledWord: '', dictionarySuggestions: [] }); assert.equal(built, null);
        spell.contextMenu(Menu, wc, { isEditable: true, misspelledWord: 'naisance', dictionarySuggestions: ['naissance', 'nuisance'] });
        assert.equal(built[0].label, 'naissance'); built[0].click(); assert.equal(wc.rep, 'naissance');
        const add = built.find(i => /dictionnaire/.test(i.label || '')); add.click(); assert.equal(wc.add, 'naisance');
        const main = fs.readFileSync(path.join(appRoot, 'electron/main.js'), 'utf8');
        assert.match(main, /require\('\.\/spellcheck'\)/); assert.match(main, /spell\.setup\(app,/);
        assert.doesNotMatch(main.slice(main.indexOf('win = new BrowserWindow({'), main.indexOf('win = new BrowserWindow({') + 900), /spellcheck: false/, 'fenêtre principale : correcteur actif');
        const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
        assert.ok(pkg.build.files.includes('electron/spellcheck.js'));
        assert.ok((pkg.build.extraResources || []).some(r => r.from === 'electron/dictionaries' && r.to === 'dictionaries'));
    });

    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : suite sautée'); return done(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-manq-'));
    const dir = path.join(tmp, 'a');
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
    // 1 Jean MAZAUD (racine) ← 2 Pierre MAZAUD + 3 Marie LACOMBE ; 4 Louise MAZAUD, sœur ; 5 Paul DURAND (confidentiel), frère
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($slug) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$slug' AND scope='person' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status,is_private) VALUES(1,'Jean','MAZAUD','male',1,'deceased',0),(2,'Pierre','MAZAUD','male',0,'deceased',0),(3,'Marie','LACOMBE','female',0,'deceased',0),(4,'Louise','MAZAUD','female',0,'unknown',0),(5,'Paul','MAZAUD','male',0,'unknown',1)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1),(1,4),(1,5)");
$pdo->exec("INSERT INTO places(id,name) VALUES(1,'Treignac')");
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$ev->execute(['person',1,$t('birth'),'3 mai 1832',1832,1]);
$ev->execute(['person',1,$t('death'),'2 février 1890',1890,1]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir), maxBuffer: 1 << 26 });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return String(r.stdout).trim(); };
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const get = async (action, q = {}) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).json();
    const getText = async (action, q = {}) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).text();
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); let json = {}; try { json = await r.json(); } catch (_) {} return { status: r.status, json, res: json.result ?? json }; };
    const tables = () => php("echo implode(',', $pdo->query(\"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('bio_phrases')\")->fetchAll(PDO::FETCH_COLUMN));");
    const infoCol = () => php("echo (int) $pdo->query(\"SELECT count(*) FROM pragma_table_info('proof_items') WHERE name='information'\")->fetchColumn();");
    const typeCount = () => php("echo (int) $pdo->query(\"SELECT count(*) FROM event_types WHERE slug IN ('enfant-sans-vie','ondoiement')\")->fetchColumn();");
    try {
        await t('lectures : rien n’est écrit (types, phrases, colonne information)', async () => {
            await get('biography', { id: 1 }); await get('bio_phrases', { lang: 'en' }); await get('preuve', { op: 'list' }); await get('tree', { id: 1 });
            assert.equal(tables(), ''); assert.equal(typeCount(), '0'); assert.equal(infoCol(), '0');
        });

        // ── 1. 🗣 qui savait quoi ──
        let caseId = 0, itemId = 0;
        await t('🗣 information primaire / secondaire gardée, vidée si inventée ou pour une recherche, ↶', async () => {
            let r = await post('preuve_write', { op: 'save_case', subject: 'parent', person_id: 1, related_id: 2, question: 'Jean MAZAUD est-il le fils de Pierre ?' });
            assert.equal(r.status, 200, JSON.stringify(r.json)); caseId = r.res.case.id;
            // un dossier d'avant la colonne : lu sans erreur, information vide
            r = await post('preuve_write', { op: 'save_item', case_id: caseId, kind: 'for', text: 'Acte de naissance de Jean', evidence: 'direct', quality: 'original', information: 'primary' });
            assert.equal(r.status, 200, JSON.stringify(r.json)); itemId = r.res.item.id; assert.equal(r.res.item.information, 'primary'); assert.equal(infoCol(), '1');
            r = await post('preuve_write', { op: 'save_item', id: itemId, case_id: caseId, kind: 'for', text: 'Acte de naissance de Jean', evidence: 'direct', quality: 'original', information: 'secondary' });
            assert.equal(r.res.item.information, 'secondary'); assert.equal(r.res.prev.information, 'primary', '↶ remet primaire');
            r = await post('preuve_write', { op: 'save_item', case_id: caseId, kind: 'for', text: 'x', information: 'inventee' });
            assert.equal(r.res.item.information, '', 'valeur inventée : « pas encore dit » (comme la sorte d’indice)');
            r = await post('preuve_write', { op: 'save_item', case_id: caseId, kind: 'research', text: 'Registres de Treignac', information: 'primary' });
            assert.equal(r.res.item.information, '', 'pas d’information pour une recherche');
            const c = await get('preuve', { op: 'case', id: caseId });
            assert.deepEqual(c.items.map(i => i.information), ['secondary', '', '']);
        });
        await t('🗣 poids dans le schéma de preuve (preuve_item_weight)', async () => {
            const w = o => Number(php(`require_once 'lib/preuve.php'; echo preuve_item_weight(${JSON.stringify(o).replace(/"/g, "'").replace(/\{/g, '[').replace(/\}/g, ']').replace(/':/g, "'=>")});`));
            assert.equal(w({ quality: 'original' }), 3);
            assert.equal(w({ quality: 'original', information: 'secondary' }), 2, 'secondaire : un cran de moins');
            assert.equal(w({ evidence: 'indirect', information: 'primary' }), 3, 'primaire : un cran de plus sans qualité');
            assert.equal(w({ quality: 'authored', information: 'secondary' }), 1, 'jamais sous 1');
            assert.equal(w({ evidence: 'direct' }), 3); assert.equal(w({}), 2);
        });

        // ── 2. 👶 enfant sans vie, ondoiement ──
        await t('👶 types posés une fois à la première écriture (Enfant sans vie → DEAT, Ondoiement → CHR)', async () => {
            assert.equal(typeCount(), '2', 'posés par les écritures ci-dessus');
            const rows = JSON.parse(php("echo json_encode($pdo->query(\"SELECT slug,label,gedcom_tag FROM event_types WHERE slug IN ('enfant-sans-vie','ondoiement') ORDER BY slug\")->fetchAll(PDO::FETCH_ASSOC));"));
            assert.deepEqual(rows, [{ slug: 'enfant-sans-vie', label: 'Enfant sans vie', gedcom_tag: 'DEAT' }, { slug: 'ondoiement', label: 'Ondoiement', gedcom_tag: 'CHR' }]);
            // supprimé par l'utilisateur : pas remis
            php("$pdo->exec(\"UPDATE event_types SET is_active=0 WHERE slug='ondoiement'\");");
            await post('preuve_write', { op: 'save_case', id: caseId, conclusion: 'ok' });
            assert.equal(php("echo (int) $pdo->query(\"SELECT is_active FROM event_types WHERE slug='ondoiement'\")->fetchColumn();"), '0');
            php("$pdo->exec(\"UPDATE event_types SET is_active=1 WHERE slug='ondoiement'\");");
            // le décès par défaut reste le premier DEAT (les recherches par balise ne sont pas détournées)
            assert.equal(php("echo $pdo->query(\"SELECT slug FROM event_types WHERE gedcom_tag='DEAT' AND scope='person' ORDER BY id LIMIT 1\")->fetchColumn();"), 'death');
        });
        await t('👶 l’arbre marque l’enfant sans vie (pas une fiche confidentielle) ; GEDCOM aller-retour', async () => {
            php("$s = (int) $pdo->query(\"SELECT id FROM event_types WHERE slug='enfant-sans-vie'\")->fetchColumn(); $o = (int) $pdo->query(\"SELECT id FROM event_types WHERE slug='ondoiement'\")->fetchColumn();"
                + "$pdo->exec(\"INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',4,$s,'1834',1834),('person',4,$o,'1834',1834),('person',5,$s,'1836',1836)\");");
            const tr = await get('tree', { id: 1, mode: 'descendants', depth: 3 });
            assert.doesNotMatch(JSON.stringify(tr), /"stillborn"/, 'Jean n’a pas d’enfant sans vie');
            const tr2 = await get('tree', { id: 2, mode: 'descendants', depth: 3 });
            const s = JSON.stringify(tr2);
            assert.match(s, /"stillborn":1/, 'Louise marquée');
            assert.equal((s.match(/"stillborn":1/g) || []).length, 1, 'Paul (confidentiel) pas marqué');
            const ged = await getText('export_gedcom');
            assert.match(ged, /1 DEAT[^\n]*\n(?:2 [^\n]*\n)*?2 TYPE Enfant sans vie/, 'DEAT + TYPE Enfant sans vie');
            assert.match(ged, /1 CHR[^\n]*\n(?:2 [^\n]*\n)*?2 TYPE Ondoiement/, 'CHR + TYPE Ondoiement');
            const file = path.join(tmp, 'in.ged');
            fs.writeFileSync(file, ['0 HEAD', '1 CHAR UTF-8', '0 @I1@ INDI', '1 NAME Rose /VALOMBRE/', '1 SEX F', '1 DEAT', '2 TYPE Stillborn', '2 DATE 1801',
                '0 @I2@ INDI', '1 NAME Luc /VALOMBRE/', '1 SEX M', '1 BIRT', '2 DATE 1802', '2 _STILLBORN Y',
                '0 @I3@ INDI', '1 NAME Anne /VALOMBRE/', '1 SEX F', '1 BAPM', '2 TYPE ondoyée à la maison', '2 DATE 1803',
                '0 @I4@ INDI', '1 NAME Marc /VALOMBRE/', '1 SEX M', '1 DEAT', '2 DATE 1850', '0 TRLR', ''].join('\n'));
            const fd = new FormData(); fd.append('file', new Blob([fs.readFileSync(file)]), 'valombre.ged'); fd.append('csrf', csrf);
            const imp = await fetch(base + 'api.php?action=import_package', { method: 'POST', headers: { 'X-CSRF-Token': csrf, Cookie: cookie }, body: fd });
            const ij = await imp.json(); assert.ok(imp.ok && !ij.error, 'import : ' + JSON.stringify(ij).slice(0, 300));
            const got = JSON.parse(php("echo json_encode($pdo->query(\"SELECT p.first_name AS f, t.slug AS s FROM events e JOIN persons p ON p.id=e.person_id JOIN event_types t ON t.id=e.event_type_id WHERE p.last_name='VALOMBRE' ORDER BY p.first_name, t.slug\")->fetchAll(PDO::FETCH_ASSOC));"));
            const by = f => got.filter(g => g.f === f).map(g => g.s);
            assert.ok(by('Rose').includes('enfant-sans-vie'), JSON.stringify(got));
            assert.ok(by('Luc').includes('enfant-sans-vie'), '_STILLBORN : ' + JSON.stringify(got));
            assert.ok(by('Anne').includes('ondoiement'), JSON.stringify(got));
            assert.deepEqual(by('Marc'), ['death'], 'un décès ordinaire reste un décès');
        });

        // ── 4. ✍️ phrases du récit, 🌐 langues ──
        await t('🌐 la biographie dans les 8 langues (sans écrire)', async () => {
            const want = { fr: /naît/, en: /is born/, es: /nace/, de: /geboren/, it: /nasce/, pt: /nasce/, pl: /urodził się/, nl: /geboren/ };
            for (const [l, re] of Object.entries(want)) {
                const b = await get('biography', { id: 1, lang: l });
                assert.equal(b.options.lang, l); assert.match(b.generated, re, `${l} : ${b.generated}`); assert.match(b.generated, /Treignac/);
                assert.match(b.generated, /1832/);
            }
            assert.equal(tables(), '');
        });
        await t('✍️ une phrase à soi : champs, crochets, masculin|féminin, ↶, clés refusées', async () => {
            let r = await post('bio_phrases_save', { lang: 'fr', key: 'birth', template: '{Prénom} vient au monde[ {date}][ {lieu}][, {parents}][, à {âge} ans]. Il est {baptisé|baptisée|baptisé(e)}.' });
            assert.equal(r.status, 200, JSON.stringify(r.json)); assert.equal(r.res.prev, ''); assert.equal(tables(), 'bio_phrases');
            let b = await get('biography', { id: 1, lang: 'fr' });
            assert.match(b.generated, /Jean vient au monde le 3 mai 1832 à Treignac, fils de Pierre MAZAUD et de Marie LACOMBE\. Il est baptisé\./, b.generated);
            r = await post('bio_phrases_save', { lang: 'en', key: 'birth', template: '{First} came into the world[ {date}][ {place}][, aged {age}].' });
            b = await get('biography', { id: 1, lang: 'en' });
            assert.match(b.generated, /Jean came into the world on 3 May 1832 in Treignac\./, b.generated);
            const ph = await get('bio_phrases', { lang: 'fr' });
            assert.equal(ph.keys.find(k => k.key === 'birth').own.startsWith('{Prénom} vient'), true); assert.ok(ph.fields.includes('{prénom}'));
            assert.equal(ph.langs.length, 8);
            r = await post('bio_phrases_save', { lang: 'fr', key: 'birth', template: '' }); assert.match(r.res.prev, /vient au monde/, '↶ garde l’ancienne');
            b = await get('biography', { id: 1, lang: 'fr' }); assert.doesNotMatch(b.generated, /vient au monde/);
            r = await post('bio_phrases_save', { lang: 'fr', key: 'drop table', template: 'x' }); assert.ok(r.json.error, 'clé inventée refusée');
            r = await post('bio_phrases_save', { lang: 'fr', key: 'birth', template: 'x'.repeat(700) }); assert.ok(r.json.error, 'trop longue');
        });
        await t('✍️ un type d’événement à soi avec sa phrase entre dans le récit', async () => {
            const id = Number(php("$pdo->exec(\"INSERT INTO event_types(scope,slug,label,gedcom_tag,is_custom) VALUES('person','conscription','Conscription','EVEN',1)\"); $i = (int) $pdo->lastInsertId(); $pdo->exec(\"INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',1,$i,'1852',1852,1)\"); echo $i;"));
            const ph = await get('bio_phrases', { lang: 'fr' });
            assert.equal(ph.keys.find(k => k.key === 'type:' + id).group, 'mine');
            const r = await post('bio_phrases_save', { lang: 'fr', key: 'type:' + id, template: '{Date}, {prénom} passe devant le conseil de révision[ {lieu}].' });
            assert.equal(r.status, 200, JSON.stringify(r.json));
            const b = await get('biography', { id: 1, lang: 'fr' });
            assert.match(b.generated, /En 1852, Jean passe devant le conseil de révision à Treignac\./, b.generated);
        });
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    done();
})().catch(e => { console.error(e); process.exit(1); });
