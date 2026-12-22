'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * GEDCOM complet, avec ses rapports :   node tests/test-gedcom-complet.js
 * Un vrai « php -S » sur une base neuve (dossiers temporaires). Noms inventés (MAZAUD, LACOMBE, DURAND).
 *  1. une base qui a de tout : noms (GIVN, SURN, surnom, variantes, nom d'épouse), sexe, métier, résidence, dates
 *     (intervalle, « vers », républicaine, julienne, hébraïque, en clair, heure), lieux avec coordonnées, autres noms et
 *     description, notes, sources (dépôt, cote CALN), citations (PAGE, QUAY, détail), médias (photo principale,
 *     transcription), témoins, parrain et marraine, relations (avec une fiche, avec un nom seul), fiche et événement
 *     confidentiels, numéro REFN, UID, données propres à LCNDA (taille, yeux, statut…) ;
 *  2. exports 5.5.1 et 7.0 : valables (règles officielles 7.0 ; structure 5.5.1 : niveaux, en-tête, lignes de 255
 *     caractères au plus coupées en CONC, UTF-8), et chaque ajout est bien écrit ;
 *  3. rapport d'export (« Ce qui est perdu », « Ce qui s'est bien passé ») : dans LCNDA → écrit → dans le fichier →
 *     relu par l'import (essai en mémoire, rien écrit) : mêmes nombres, aucune balise non relue ; les pertes attendues
 *     sont listées ; le .txt se télécharge ;
 *  4. aller-retour dans une base vide : mêmes nombres, table par table, et les champs propres à LCNDA reviennent ;
 *  5. vie privée : « pour partager » (anonymes ou retirés), sans les vivants ; le rapport le dit ;
 *  6. rapport d'import : balises et enregistrements non repris, avec leurs numéros de ligne.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const { gedcom7Errors, gedcom551Errors } = require('./gedcom7-valide');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-gedcomplet-'));
const dir = path.join(tmp, 'data');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
let passed = 0, failed = 0;
async function step(name, fn) { if (process.env.GEDCOMPLET_ONLY && !new RegExp(process.env.GEDCOMPLET_ONLY).test(name)) return; try { await fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, process.env.GEDCOMPLET_KEEP ? 60 : 6).join('\n      ') : e)); } }
function php(code, ...args) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', '-r', code, ...args], { cwd: appRoot, encoding: 'utf8', env: envFor(dir), maxBuffer: 64 * 1048576 });
    if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().slice(0, 800));
    return r.stdout;
}
const DB = path.join(dir, 'genealogy.sqlite');
const sql = q => JSON.parse(php(`$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);echo json_encode($d->query($argv[2])->fetchAll(),JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);`, DB, q));
const one = q => sql(q)[0] || {};
const exec = q => php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec($argv[2]);`, DB, q);
const count = (t, where = '') => Number(one(`SELECT count(*) AS n FROM ${t} ${where}`).n);
{
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; db(); require 'lib/relations_reseau.php'; rs_schema(db()); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
}
const PRISTINE = path.join(tmp, 'neuve.sqlite');
fs.copyFileSync(DB, PRISTINE);
const KEEP = path.join(tmp, 'remplie.sqlite');
function useDb(src) { for (const x of ['-wal', '-shm']) fs.rmSync(DB + x, { force: true }); fs.copyFileSync(src, DB); }
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

// ── la base d'essai (personnes inventées) ; les lignes marquées « inconnue » ne sont pas lues par l'import ──
const LONG = Array.from({ length: 40 }, (_, i) => `Phrase ${i + 1} du récit de Jean Baptiste,`).join(' ');
const FIXTURE = `0 HEAD
1 SOUR ESSAI
1 GEDC
2 VERS 5.5.1
2 FORM LINEAGE-LINKED
1 CHAR UTF-8
1 PLAC
2 FORM Town, Area code, County, Region, Country, Subdivision
0 @I1@ INDI
1 NAME Jean Baptiste /MAZAUD/
2 GIVN Jean Baptiste
2 SURN MAZAUD
2 NICK Baptiste
1 NAME Jean /MAZAUT/
2 TYPE aka
1 SEX M
1 REFN 42
1 BIRT
2 DATE @#DFRENCH R@ 15 BRUM 2
2 PLAC Tulle, , Corrèze, Nouvelle-Aquitaine, France,
3 MAP
4 LATI N45.2667
4 LONG E1.7667
2 AGE 0y
2 SOUR @S1@
3 PAGE folio 3
3 QUAY 3
1 BAPM
2 DATE @#DFRENCH R@ 16 BRUM 2
2 PLAC Tulle, , Corrèze, Nouvelle-Aquitaine, France,
2 ASSO @I3@
3 RELA Parrain
2 ASSO @I4@
3 RELA Marraine
1 OCCU Sabotier
2 DATE FROM 1820 TO 1840
1 RESI
2 DATE 1836
2 ADDR 3 rue Basse
3 CITY Tulle
1 EVEN
2 TYPE Conscription
2 DATE ABT 1813
1 DEAT
2 DATE ABT 1860
1 NOTE ${LONG}
1 SOUR @S1@
2 PAGE p. 12
2 QUAY 2
1 OBJE @M1@
1 _FOO valeur inconnue
1 FAMS @F1@
0 @I2@ INDI
1 NAME Marie /LACOMBE/
1 NAME Marie /MAZAUD/
2 TYPE married
1 SEX F
1 BIRT
2 DATE BET 1795 AND 1800
1 DEAT
2 DATE 3 MAR 1870
2 PLAC Brive-la-Gaillarde, , Corrèze, Nouvelle-Aquitaine, France,
1 FAMS @F1@
0 @I3@ INDI
1 NAME Pierre /DURAND/
1 SEX M
1 BIRT
2 DATE @#DJULIAN@ 11 FEB 1700/01
1 DEAT
2 DATE 1780
0 @I4@ INDI
1 NAME Anne /DURAND/
1 SEX F
1 BIRT
2 DATE 1765
1 DEAT
2 DATE 1835
1 ASSO @I3@
2 RELA Ami
0 @I5@ INDI
1 NAME Louise /MAZAUD/
1 SEX F
1 RESN confidential
1 BIRT
2 DATE (vers la Saint-Jean 1825)
1 FAMC @F1@
0 @I6@ INDI
1 NAME Paul /MAZAUD/
1 SEX M
1 BIRT
2 DATE 4 JUL 1990
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I5@
1 CHIL @I6@
1 MARR
2 DATE 12 FEB 1820
2 PLAC Brive-la-Gaillarde, , Corrèze, Nouvelle-Aquitaine, France,
2 ASSO @I3@
3 RELA Témoin
2 NOTE Mariage à la mairie
1 MARC
2 DATE 10 FEB 1820
2 AGNC Maître DURAND, notaire
0 @S1@ SOUR
1 TITL Registres paroissiaux de Tulle
1 AUTH Curé de Tulle
1 REPO @R1@
2 CALN 3E 245
0 @R1@ REPO
1 NAME Archives départementales de la Corrèze
0 @M1@ OBJE
1 FILE portrait-jb.jpg
2 FORM jpg
2 TITL Portrait de Jean Baptiste
0 @X1@ _PLAC Tulle
1 _GEO inconnue
0 TRLR
`;

(async () => {
    console.log(`Test GEDCOM complet et rapports (${phpPath})`);
    const port = Number(process.env.GEDCOMPLET_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: ['ignore', 'ignore', 'pipe'] });
    let serverErr = ''; proc.stderr.on('data', d => { serverErr += d; if (serverErr.length > 200000) serverErr = serverErr.slice(-100000); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const json = async r => { const t = await r.text(); try { return JSON.parse(t); } catch (_) { return { error: 'RÉPONSE NON JSON : ' + t.slice(0, 400) }; } };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await json(r) }; };
    const get = q => fetch(`${base}api.php?${q}`, { headers: { Cookie: cookie } });
    const upload = async (action, buf, name) => { const fd = new FormData(); fd.append('file', new Blob([buf]), name); fd.append('csrf', csrf); const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }); return { status: r.status, body: await json(r) }; };
    const importOk = async (content, name = 'arbre.ged') => {
        const p = await upload('import_preview', Buffer.from(content), name);
        assert.equal(p.status, 200, 'aperçu : ' + p.body.error);
        const r = await post('import_pending', { token: p.body.token });
        assert.equal(r.status, 200, 'import : ' + r.body.error);
        return r.body.stats;
    };
    const exportGed = async (version, extra = '') => { const r = await get(`action=export_gedcom&gedcom_version=${version}${extra}`); assert.equal(r.status, 200); return r.text(); };
    const report = async (version, extra = '') => { const r = await get(`action=gedcom_rapport_export&gedcom_version=${version}${extra}`); const b = await json(r); assert.equal(r.status, 200, JSON.stringify(b).slice(0, 400)); return b; };
    const noPhpError = () => { const bad = serverErr.split('\n').filter(l => /PHP (Fatal|Warning|Deprecated|Notice)|Uncaught/.test(l) && !/sitemap|favicon/.test(l)); assert.deepEqual(bad.slice(0, 5), [], 'erreurs PHP dans le journal du serveur'); };
    const lines551 = txt => txt.split('\n').filter(l => [...l].length > 255);
    const exported = {};
    let importStats = null;

    try {
        // ═══ 1. la base d'essai ═══
        await step('base d’essai : import du fichier, puis les données propres à LCNDA ajoutées à la main', async () => {
            fs.writeFileSync(path.join(dir, 'media', 'portrait-jb.jpg'), JPG);
            importStats = await importOk(FIXTURE, 'essai.ged');
            assert.deepEqual([importStats.persons, importStats.families, importStats.media, importStats.witnesses], [6, 1, 1, 3]);
            const id = (fn) => one(`SELECT id FROM persons WHERE first_name='${fn}'`).id;
            const jb = id('Jean Baptiste'), marie = id('Marie'), pierre = id('Pierre');
            const ev = (pid, tag) => one(`SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=${pid} AND t.gedcom_tag='${tag}'`).id;
            const tulle = one("SELECT id FROM places WHERE name='Tulle'").id;
            exec(`UPDATE persons SET uid='lcnda-0001-jb', height_text='1,62 m', eye_color='bleus', living_status='deceased', mort_pour_la_france=0, verify_status='checked', updated_at='2026-03-12 10:22:01', familysearch_id='LZ2B-7KQ' WHERE id=${jb}`);
            exec(`UPDATE events SET event_time='08:30', date_alternative='5 novembre 1793', fact_confidence='certain', former_place_name='Tulle (ancienne paroisse Saint-Martin)' WHERE id=${ev(jb, 'BIRT')}`);
            exec(`UPDATE events SET is_private=1 WHERE id=${ev(marie, 'DEAT')}`);
            exec(`UPDATE events SET date_calendar='hebrew', date_text='5 Tishri 5541' WHERE id=${ev(pierre, 'DEAT')}`);
            exec(`UPDATE media SET transcription='Ceci est la transcription de l’acte', document_reference='3E 245 f°3' WHERE title='Portrait de Jean Baptiste'`);
            exec(`UPDATE persons SET portrait_media_id=(SELECT id FROM media WHERE title='Portrait de Jean Baptiste') WHERE id=${jb}`);
            exec(`UPDATE places SET geoname_id=3016620, alternate_names='Tutela', description='Chef-lieu de la Corrèze' WHERE id=${tulle}`);
            exec(`UPDATE sources SET archive_series='Série E', uid='src-0001'`);
            exec(`UPDATE source_links SET citation_json='{"acte":"naissance","numero":"12"}' WHERE page='folio 3'`);
            exec(`UPDATE name_variants SET from_year=1820 WHERE type='historical'`);
            exec(`UPDATE event_witnesses SET signed=1 WHERE note='Témoin'`);
            exec(`INSERT INTO person_relations(person_id,other_id,other_name,rel_type,rel_label) VALUES(${jb},NULL,'Jacques LACOMBE','voisin','')`);
            exec(`INSERT INTO notes(entity_type,entity_id,title,body) VALUES('place',${tulle},'Note de lieu','Église romane')`);
            exec(`INSERT INTO notes(entity_type,entity_id,title,body) VALUES('event',${ev(jb, 'OCCU')},'Atelier','Rue des Sabotiers')`);
            exec(`INSERT INTO media(title,media_type,filename) VALUES('Carte postale perdue','image','perdue.jpg')`);
            exec(`INSERT INTO census_records(year,date_text) VALUES(1836,'1836')`);
            exec(`INSERT INTO labels(name,color) VALUES('Sabotiers','#cc0000')`);
            exec(`INSERT INTO label_links(label_id,entity_type,entity_id) VALUES((SELECT id FROM labels WHERE name='Sabotiers'),'person',${jb})`);
            assert.equal(count('persons', 'WHERE is_private=1'), 1, 'Louise : RESN confidential → confidentielle');
            assert.equal(one(`SELECT reference_number r FROM persons WHERE id=${jb}`).r, '42', 'REFN repris');
            assert.equal(one("SELECT archive_cote c FROM sources").c, '3E 245', 'CALN repris (cote)');
            assert.equal(count('person_relations', 'WHERE other_id IS NOT NULL'), 1, 'ASSO de fiche → relation');
            fs.copyFileSync(DB, KEEP);
        });

        // ═══ 2. exports ═══
        for (const v of ['5.5.1', '7']) {
            await step(`export GEDCOM ${v} : valable, complet (témoins, RESN, UID, CHAN, CALN, _LCNDA, lieux, heure, transcription)`, async () => {
                const txt = await exportGed(v);
                exported[v] = txt;
                if (process.env.GEDCOMPLET_KEEP) fs.writeFileSync(path.join(tmp, `export-${v}.ged`), txt);
                const errs = v === '7' ? gedcom7Errors(txt) : gedcom551Errors(txt);
                assert.deepEqual(errs.slice(0, 15), [], `export ${v} : ${errs.length} erreur(s)`);
                assert.ok(Buffer.from(txt, 'utf8').toString('utf8') === txt && !txt.includes('�'), 'UTF-8');
                const lv = txt.trim().split('\n').map(l => +l.split(' ')[0]);
                lv.forEach((l, i) => { if (i) assert.ok(l <= lv[i - 1] + 1, `niveau qui saute ligne ${i + 1}`); });
                const has = s => assert.ok(txt.includes(s + '\n'), `absent de l’export ${v} : « ${s} »`);
                // dates : républicaine, julienne (double année), intervalle, en clair
                has(v === '7' ? '2 DATE FRENCH_R 15 BRUM 2' : '2 DATE @#DFRENCH R@ 15 BRUM 2');
                has(v === '7' ? '2 DATE JULIAN 11 FEB 1700' : '2 DATE @#DJULIAN@ 11 FEB 1700/01');
                has('2 DATE BET 1795 AND 1800'); has('2 DATE FROM 1820 TO 1840'); has('2 DATE ABT 1860');
                has(v === '7' ? '3 PHRASE vers la Saint-Jean 1825' : '2 DATE (vers la Saint-Jean 1825)');
                if (v === '7') has('3 TIME 08:30');
                // noms, lieux, coordonnées, témoins, parrain et marraine
                has('2 NICK Baptiste'); has('2 GIVN Jean Baptiste'); has('2 SURN MAZAUD'); has(v === '7' ? '2 TYPE MARRIED' : '2 TYPE married');
                has('4 LATI N45.2667'); has('4 LONG E1.7667'); has('3 _ALTN Tutela'); has('3 NOTE Chef-lieu de la Corrèze');
                assert.match(txt, v === '7' ? /^2 ASSO @I\d+@\n3 ROLE GODP\n4 PHRASE Parrain$/m : /^2 ASSO @I\d+@\n3 RELA Parrain$/m, 'parrain sous le baptême');
                assert.match(txt, v === '7' ? /^2 ASSO @I\d+@\n3 ROLE WITN\n4 PHRASE Témoin\n3 _SIGN Y$/m : /^2 ASSO @I\d+@\n3 RELA Témoin\n3 _SIGN Y$/m, 'témoin du mariage (signé)');
                // vie privée de la fiche et de l'événement, identifiants, dates de modification
                has(v === '7' ? '1 RESN CONFIDENTIAL' : '1 RESN confidential');
                assert.ok(!txt.includes('3 MAR 1870'), 'un événement confidentiel ne sort jamais (règle de tous les exports)');
                has('1 REFN 42'); has(v === '7' ? '1 UID lcnda-0001-jb' : '1 _UID lcnda-0001-jb');
                has(v === '7' ? '1 EXID LZ2B-7KQ' : '1 _FSFTID LZ2B-7KQ');
                assert.match(txt, /^1 CHAN\n2 DATE 12 MAR 2026\n3 TIME 10:22:01$/m, 'CHAN');
                // sources, dépôt, cote, citation, médias
                has('3 PAGE folio 3'); has('3 QUAY 3'); has('2 CALN 3E 245'); has('1 NAME Archives départementales de la Corrèze');
                has('2 _PRIM Y'); has('2 _TYPE transcription'); has(v === '7' ? '3 MEDI PHOTO' : '3 TYPE photo');
                // données propres à LCNDA
                assert.match(txt, /^1 _LCNDA \{.*"height_text":"1,62 m".*\}$/m, '_LCNDA de la fiche');
                assert.match(txt, /^2 _LCNDA \{.*"date_alternative":"5 novembre 1793".*\}$/m, '_LCNDA de l’événement');
                assert.match(txt, /^3 _LCNDA \{"geoname_id":3016620\}$/m, '_LCNDA du lieu');
                assert.match(txt, /^1 _LCNDA \{"archive_series":"Série E"\}$/m, '_LCNDA de la source');
                assert.match(txt, /_LCNDA \{"citation_json":/, '_LCNDA de la citation');
                has('3 _CAL hebrew');
                if (v === '7') { for (const t of ['_LCNDA', '_SIGN', '_PRIM', '_ALTN']) assert.match(txt, new RegExp(`^2 TAG ${t} https://`, 'm'), `SCHMA : ${t} déclaré`); }
                if (v === '7') assert.match(txt, /^1 ASSO @VOID@\n2 PHRASE Jacques LACOMBE$/m, 'relation avec un nom sans fiche');
                else assert.match(txt, /^1 NOTE Réseau — .*Jacques LACOMBE/m, '5.5.1 : relation avec un nom seul → note');
                // 5.5.1 : lignes de 255 caractères au plus (CONC) ; 7 : jamais de CONC
                if (v === '5.5.1') { assert.deepEqual(lines551(txt), [], 'lignes trop longues'); assert.match(txt, /^2 CONC /m, 'la longue note est coupée en CONC'); }
                else assert.doesNotMatch(txt, /^\d+ CONC /m);
                // 🔁 ce que l'import ne lit pas (« 1 _FOO », l'enregistrement « 0 @X1@ _PLAC » et son « 1 _GEO ») est gardé entier et rendu tel quel
                assert.match(txt, /^1 _FOO valeur inconnue$/m, 'structure d’un autre logiciel rendue telle quelle');
                assert.match(txt, /^0 @X\d+@ _PLAC Tulle\n1 _GEO inconnue$/m, 'enregistrement inconnu rendu tel quel');
                const off = await exportGed(v, '&vendor_raw=0');
                assert.doesNotMatch(off, /_FOO|_GEO/, 'case « Rendre les données propres aux autres logiciels » décochée : rien n’est réécrit');
            });
        }

        // ═══ 3. rapport d'export ═══
        for (const v of ['5.5.1', '7']) {
            await step(`rapport d’export ${v} : LCNDA → écrit → fichier → relu, tout pareil ; pertes listées ; .txt`, async () => {
                const before = count('persons');
                const r = await report(v);
                assert.equal(count('persons'), before, 'l’essai de relecture n’écrit rien dans la base');
                const bad = r.rows.filter(x => !x.ok).map(x => `${x.kind}: écrit ${x.written} / fichier ${x.file} / relu ${x.reread}`);
                assert.deepEqual(bad, [], 'écarts');
                const byKind = Object.fromEntries(r.rows.map(x => [x.kind, x]));
                assert.deepEqual([byKind.persons.base, byKind.persons.written, byKind.families.written, byKind.associations.written, byKind.media.written], [6, 6, 1, v === '7' ? 5 : 4, 1]);
                assert.deepEqual(r.unread, [], 'balises écrites par LCNDA et non relues : ' + JSON.stringify(r.unread));
                assert.deepEqual(r.structure, []);
                assert.equal(r.problems, 0);
                assert.deepEqual([byKind.events.base, byKind.events.written], [16, 15], 'l’événement confidentiel : compté dans LCNDA, pas écrit');
                const codes = Object.fromEntries(r.lost.map(l => [l.code, l]));
                for (const c of ['events_private', 'notes_other', 'media_unlinked', 'module:census_records', 'date_text', 'calendar_ext', 'lcnda_ext', 'media_files_outside']) assert.ok(codes[c], `perte attendue : ${c} (${Object.keys(codes).join(', ')})`);
                assert.equal(codes.notes_other.count, 1); assert.match(codes.notes_other.examples[0], /place/);
                assert.equal(codes.media_unlinked.examples[0], 'Carte postale perdue');
                if (v === '5.5.1') { assert.ok(codes.relation_note551, 'relation au nom seul → note en 5.5.1'); assert.ok(!codes.date_phrase7); }
                else { assert.ok(!codes.relation_note551); assert.ok(codes.date_phrase7, 'double année → PHRASE en 7'); }
                assert.ok(r.info_tags.some(g => /CHAN/.test(g.path)), 'CHAN : information technique, non reprise');
                assert.match(r.text, /Ce qui s’est bien passé/); assert.match(r.text, /Ce qui est perdu/); assert.match(r.text, /Carte postale perdue/);
                const t = await get(`action=gedcom_rapport_export&gedcom_version=${v}&format=txt`);
                assert.equal(t.status, 200); assert.match(t.headers.get('content-disposition') || '', /rapport-export-gedcom-.*\.txt/);
                assert.match(await t.text(), /\[ok\] Personnes : dans LCNDA 6/);
            });
        }

        // ═══ 4. aller-retour ═══
        const snapshot = () => ({
            persons: count('persons'), families: count('families'), children: count('family_children'), events: count('events'),
            notes: count('notes', "WHERE entity_type IN ('person','family','event')"), descriptions: count('events', "WHERE description<>''"),
            sources: count('sources'), citations: count('source_links'), media: count('media', 'WHERE id IN (SELECT media_id FROM media_links)'),
            variants: count('name_variants'), witnesses: count('event_witnesses'), relations: count('person_relations', 'WHERE other_id IS NOT NULL'),
            labels: count('label_links'), private_persons: count('persons', 'WHERE is_private=1'), private_events: count('events', 'WHERE is_private=1'),
        });
        useDb(KEEP);
        const orig = snapshot();
        for (const v of ['5.5.1', '7']) {
            await step(`aller-retour ${v} dans une base vide : mêmes nombres et mêmes champs propres à LCNDA`, async () => {
                useDb(PRISTINE);
                const st = await importOk(exported[v], `retour-${v}.ged`);
                const again = snapshot();
                const want = { ...orig };
                if (v === '5.5.1') { want.notes += 1; } // la relation au nom seul revient en note de la fiche
                want.events -= 1; want.private_events = 0; // l'événement confidentiel n'est jamais exporté
                assert.deepEqual(again, want, v);
                const r = st.report;
                assert.deepEqual(r.rows.filter(x => !x.ok).map(x => x.kind), [], 'rapport d’import : écarts');
                assert.deepEqual(r.ignored.filter(g => g.category !== 'info' && g.category !== 'kept'), [], 'rien de non repris');
                const jb = one("SELECT * FROM persons WHERE first_name='Jean Baptiste'");
                assert.deepEqual([jb.height_text, jb.eye_color, jb.living_status, jb.verify_status, jb.reference_number, jb.unique_id, jb.familysearch_id],
                    ['1,62 m', 'bleus', 'deceased', 'checked', '42', 'lcnda-0001-jb', 'LZ2B-7KQ']);
                assert.ok(jb.portrait_media_id, 'photo principale');
                const birth = one(`SELECT e.*, pl.geoname_id, pl.alternate_names, pl.description pd FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id WHERE e.person_id=${jb.id} AND t.gedcom_tag='BIRT'`);
                assert.deepEqual([birth.date_text, birth.date_calendar, birth.event_time, birth.date_alternative, birth.fact_confidence, birth.former_place_name],
                    ['15 brumaire an II', 'republican', '08:30', '5 novembre 1793', 'certain', 'Tulle (ancienne paroisse Saint-Martin)']);
                assert.deepEqual([birth.geoname_id, birth.alternate_names, birth.pd], [3016620, 'Tutela', 'Chef-lieu de la Corrèze']);
                assert.deepEqual(sql("SELECT note, COALESCE(signed,0) AS signed FROM event_witnesses ORDER BY note"), [{ note: 'Marraine', signed: 0 }, { note: 'Parrain', signed: 0 }, { note: 'Témoin', signed: 1 }]);
                assert.equal(one("SELECT date_calendar c FROM events WHERE date_text='5 Tishri 5541'").c, 'hebrew');
                assert.equal(one("SELECT date_text d FROM events e JOIN persons p ON p.id=e.person_id WHERE p.first_name='Pierre' AND e.date_text LIKE '%1700%'").d, '11 février 1700/01');
                const m = one('SELECT * FROM media');
                assert.deepEqual([m.transcription, m.document_reference], ['Ceci est la transcription de l’acte', '3E 245 f°3']);
                const s = one('SELECT * FROM sources');
                assert.deepEqual([s.agency, s.archive_cote, s.archive_series], ['Archives départementales de la Corrèze', '3E 245', 'Série E']);
                assert.equal(one("SELECT citation_json j FROM source_links WHERE page='folio 3'").j, '{"acte":"naissance","numero":"12"}');
                assert.equal(one("SELECT from_year y FROM name_variants WHERE type='historical'").y, 1820);
                assert.equal(one("SELECT body FROM notes WHERE entity_type='person' AND body LIKE 'Phrase 1 %'").body, LONG, 'la longue note revient entière');
                if (v === '7') assert.equal(count('person_relations', "WHERE other_id IS NULL AND other_name='Jacques LACOMBE'"), 1, 'relation au nom seul (@VOID@)');
            });
        }

        // ═══ 5. vie privée ═══
        await step('vie privée : « pour partager » (anonymes ou retirés), sans les vivants ; le rapport le dit et tout se relit', async () => {
            useDb(KEEP);
            for (const v of ['5.5.1', '7']) {
                const shared = await exportGed(v, '&share=1');
                for (const secret of ['Louise', 'Paul', '1990', 'vers la Saint-Jean']) assert.ok(!shared.includes(secret), `${v} : sorti dans l’export à partager : « ${secret} »`);
                assert.doesNotMatch(shared, /RESN/, 'rien de confidentiel n’est écrit, même marqué');
                assert.ok(!/3 MAR 1870/.test(shared), 'l’événement confidentiel n’est pas écrit');
                const r = await report(v, '&share=1');
                const codes = Object.fromEntries(r.lost.map(l => [l.code, l.count]));
                assert.deepEqual([codes.masked_living, codes.masked_private, codes.events_private], [1, 1, 1], JSON.stringify(codes));
                assert.equal(r.persons_masked, 2);
                assert.deepEqual(r.rows.filter(x => !x.ok).map(x => x.kind), []);
                const drop = await report(v, '&share=1&living=drop');
                assert.equal(drop.lost.find(l => l.code === 'dropped_hidden').count, 2);
                assert.equal(drop.rows.find(x => x.kind === 'persons').written, 4);
                const noLiving = await report(v, '&include_living=0');
                assert.equal(noLiving.lost.find(l => l.code === 'excluded_living').count, 1, 'Paul (né en 1990) laissé de côté');
                const opts = await report(v, '&include_notes=0&include_sources=0&include_media=0');
                for (const c of ['notes_off', 'sources_off', 'media_off']) assert.ok(opts.lost.some(l => l.code === c && l.kind === 'choice'), c);
                assert.deepEqual(opts.rows.filter(x => !x.ok).map(x => x.kind), []);
            }
            const gn = await report('5.5.1', '&target=geneanet&share=1');
            assert.ok(gn.lost.some(l => l.code === 'ext_dropped'), 'Geneanet : balises « _ » retirées, et dit');
            assert.ok(!gn.lost.some(l => l.code === 'lcnda_ext'), 'Geneanet : aucun bloc _LCNDA annoncé comme écrit');
            assert.deepEqual(gn.rows.filter(x => !x.ok).map(x => x.kind), [], 'Geneanet : mêmes nombres écrits, dans le fichier, relus');
        });

        // ═══ 6. rapport d'import ═══
        await step('rapport d’import : balises et enregistrements non repris, avec leurs numéros de ligne ; nombres comparés', async () => {
            const r = importStats.report;
            const lineOf = s => FIXTURE.split('\n').indexOf(s) + 1;
            const g = p => r.ignored.find(x => x.path === p);
            assert.ok(g('INDI › BIRT › AGE'), JSON.stringify(r.ignored.map(x => x.path)));
            assert.deepEqual(g('INDI › BIRT › AGE').lines, [lineOf('2 AGE 0y')]);
            assert.deepEqual([g('INDI › _FOO').lines, g('INDI › _FOO').example], [[lineOf('1 _FOO valeur inconnue')], 'valeur inconnue']);
            assert.deepEqual(g('INDI › RESI › ADDR › CITY').lines, [lineOf('3 CITY Tulle')]);
            assert.deepEqual([g('_PLAC').category, g('_PLAC').lines], ['kept', [lineOf('0 @X1@ _PLAC Tulle')]], 'enregistrement inconnu : gardé tel quel (🔁), plus perdu');
            assert.equal(g('INDI › _FOO').category, 'kept');
            assert.equal(r.ignored.filter(x => x.path.startsWith('_PLAC ›')).length, 0, 'le contenu d’un enregistrement inconnu n’est pas listé à part');
            assert.ok(g('SUBM') === undefined, 'pas de SUBM dans ce fichier');
            assert.deepEqual(r.rows.filter(x => !x.ok).map(x => x.kind), [], 'nombres du fichier = nombres repris');
            assert.equal(r.rows.find(x => x.kind === 'associations').file, 4);
        });

        // ═══ 7. dans le navigateur : « 🔎 Vérifier avant d'exporter » et le rapport après « Importer un arbre » ═══
        let pw = null;
        for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
        if (!pw) console.log('  – navigateur : sauté (Playwright absent)');
        else {
            const browser = await pw.chromium.launch();
            try {
                for (const [w, h, dark] of [[1440, 900, false], [390, 844, true]]) {
                    await step(`navigateur ${w} px${dark ? ', sombre' : ''} : rapport avant l’export, rapport après l’import, .txt`, async () => {
                        useDb(KEEP);
                        const errors = [];
                        const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
                        const page = await ctx.newPage();
                        page.on('pageerror', e => errors.push('pageerror: ' + e.message));
                        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
                        await page.goto(base + '#maintenance/export');
                        await page.waitForSelector('#gedcom-export-form', { timeout: 30000 });
                        await page.selectOption('#gedcom-export-form [name=gedcom_version]', '7');
                        await page.click('#gedcom-export-form button:has-text("Vérifier avant d’exporter")');
                        await page.waitForSelector('.gr-report table.gr-table', { timeout: 60000 });
                        const rep = await page.textContent('.gr-report');
                        assert.match(rep, /Tout s’est bien passé/); assert.match(rep, /Ce qui est perdu ou laissé de côté \(GEDCOM 7\.0\)/); assert.match(rep, /Carte postale perdue/);
                        const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.gr-report [data-gr-txt]')]);
                        assert.match(dl.suggestedFilename(), /^rapport-export-gedcom-\d+\.txt$/);
                        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                        assert.ok(overflow <= 1, `défilement horizontal : ${overflow} px`);
                        if (process.env.SHOTS_DIR) await page.screenshot({ path: path.join(process.env.SHOTS_DIR, `gedcom-rapport-export-${w}.png`), fullPage: true });
                        // import d'un arbre : le rapport s'affiche sous le résumé, ouvert (il y a des balises non reprises)
                        await page.goto(base + '#maintenance/import');
                        await page.waitForSelector('[data-import-tree]', { timeout: 30000 });
                        await page.click('[data-import-tree]');
                        await page.waitForSelector('.k-import input[type=file]', { state: 'attached' });
                        const f = path.join(tmp, 'essai-navigateur.ged'); fs.writeFileSync(f, FIXTURE);
                        await page.setInputFiles('.k-import input[type=file]', f);
                        await page.waitForSelector('.k-import [data-k-go]:not([disabled])', { timeout: 20000 });
                        await page.click('.k-import [data-k-go]');
                        await page.waitForSelector('#import-tree-result [data-import-report] details[open]', { timeout: 30000 });
                        const imp = await page.textContent('#import-tree-result [data-import-report]');
                        assert.match(imp, /Ce qui n’a pas été repris/); assert.match(imp, new RegExp('INDI › BIRT › AGE.*ligne ' + (FIXTURE.split('\n').indexOf('2 AGE 0y') + 1)));
                        assert.match(imp, /_PLAC/);
                        const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                        assert.ok(overflow2 <= 1, `défilement horizontal (import) : ${overflow2} px`);
                        if (process.env.SHOTS_DIR) await page.screenshot({ path: path.join(process.env.SHOTS_DIR, `gedcom-rapport-import-${w}.png`), fullPage: true });
                        assert.deepEqual(errors, []);
                        await ctx.close();
                    });
                }
            } finally { await browser.close(); }
        }

        await step('journal du serveur : aucune erreur PHP', async () => noPhpError());
    } finally {
        proc.kill();
        if (process.env.GEDCOMPLET_KEEP) console.log('  (dossier gardé : ' + tmp + ')'); else fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} échec(s), ${passed} réussite(s).` : `\n${passed} vérifications réussies.`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
