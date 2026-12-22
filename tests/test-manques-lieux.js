'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Ce qui manquait (lieux et échanges) :   node tests/test-manques-lieux.js
 * Un vrai « php -S » sur une base neuve (dossiers temporaires). Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  1. 🪆 Lieux emboîtés (lib/lieux_emboites.php) : un GET n'écrit rien ; « fait partie de » / « contient » avec dates ;
 *     le chemin jusqu'en haut à une année ; boucle refusée ; ✕ puis ↶ Annuler ; « 🪄 Proposer » (département écrit dans le lieu)
 *     puis ↶ Annuler (le lieu créé repart) ; export GEDCOM : un lieu-dit seul part avec le PLAC de sa commune.
 *  2. 📤 Nimègue v3 (lib/releves_nimegue.php + app-imports-plus-core.js) : fichier → actes → fichier identique ;
 *     relevé importé dans un dépouillement → rendu au format Nimègue → relu = les mêmes actes ; vivants et confidentiels laissés.
 *  3. 🔁 GEDCOM aller-retour (lib/gedcom_brut.php) : balises « _XXX » emboîtées gardées entières et réécrites (5.5.1 et 7,
 *     renvois remis aux nouveaux numéros, fichier 7 valable) ; case décochée = rien ; vivant masqué = rien ; réimport → réexport identique.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const { gedcom7Errors } = require('./gedcom7-valide');
const SH = require('../assets/js/app-tableur-engine.js');
const IM = require('../assets/js/app-imports-plus-core.js');

const appRoot = path.resolve(__dirname, '..');
const FX = path.join(__dirname, 'fixtures', 'imports-3b');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-manques-lieux-'));
const dir = path.join(tmp, 'data');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const DB = path.join(dir, 'genealogy.sqlite');
function php(code, ...args) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code, ...args], { cwd: appRoot, encoding: 'utf8', env: envFor(dir), maxBuffer: 64 * 1048576 });
    if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().slice(0, 800));
    return r.stdout;
}
const sql = q => JSON.parse(php(`$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);echo json_encode($d->query($argv[2])->fetchAll(),JSON_UNESCAPED_UNICODE);`, DB, q));
const one = q => Object.values(sql(q)[0] || {})[0];
const exec = q => php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec($argv[2]);`, DB, q);
{
    const out = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`);
    if (!/ok$/.test(out)) { console.error(out); process.exit(1); }
}
const PRISTINE = path.join(tmp, 'neuve.sqlite');
fs.copyFileSync(DB, PRISTINE);
function useDb(src) { for (const x of ['-wal', '-shm']) fs.rmSync(DB + x, { force: true }); fs.copyFileSync(src, DB); }
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
let passed = 0, failed = 0;
async function step(name, fn) { try { await fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 8).join('\n      ') : e)); } }

const GED = `0 HEAD
1 SOUR ESSAI
1 GEDC
2 VERS 5.5.1
2 FORM LINEAGE-LINKED
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Pierre /VALOMBRE/
1 SEX M
1 BIRT
2 DATE 1801
1 DEAT
2 DATE 1870
1 _FOO valeur
2 _BAR sous-valeur
3 _BAZ tout au fond
1 _AMI @I2@
2 _NOTE voisine
1 FAMS @F1@
0 @I2@ INDI
1 NAME Anne /LACOMBE/
1 SEX F
1 BIRT
2 DATE 1805
1 DEAT
2 DATE 1880
1 FAMS @F1@
0 @I3@ INDI
1 NAME Léa /DURAND/
1 SEX F
1 BIRT
2 DATE 1995
1 _SECRET ne doit pas sortir
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 _FAMX famille
2 _DETAIL détail
0 @S1@ SOUR
1 TITL Registres de Naves
1 _SRCX propre
0 @X1@ _PLAC Naves
1 _GEO 45,1
1 _REF @I1@
1 _VU @I3@
0 TRLR
`;

(async () => {
    console.log(`Test ce qui manquait : lieux emboîtés, Nimègue v3, GEDCOM aller-retour (${phpPath})`);
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: ['ignore', 'ignore', 'pipe'] });
    let serverErr = ''; proc.stderr.on('data', d => { serverErr += d; if (serverErr.length > 200000) serverErr = serverErr.slice(-100000); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const json = async r => { const t = await r.text(); try { return JSON.parse(t); } catch (_) { return { error: 'RÉPONSE NON JSON : ' + t.slice(0, 400) }; } };
    const postRaw = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await json(r) }; };
    const post = async (action, body) => { const r = await postRaw(action, body); assert.equal(r.status, 200, `${action} : ${JSON.stringify(r.body).slice(0, 300)}`); return r.body.result ?? r.body; };
    const getRaw = async q => { const r = await fetch(`${base}api.php?${q}`, { headers: { Cookie: cookie } }); return { status: r.status, body: await json(r) }; };
    const get = async q => { const r = await getRaw(q); assert.equal(r.status, 200, `${q} : ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
    const upload = async (action, buf, name) => { const fd = new FormData(); fd.append('file', new Blob([buf]), name); fd.append('csrf', csrf); const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }); return { status: r.status, body: await json(r) }; };
    const importGed = async (content, name = 'essai.ged') => {
        const p = await upload('import_preview', Buffer.from(content), name);
        assert.equal(p.status, 200, 'aperçu : ' + p.body.error);
        const r = await postRaw('import_pending', { token: p.body.token });
        assert.equal(r.status, 200, 'import : ' + r.body.error);
        return r.body.stats;
    };
    const exportGed = async (version, extra = '') => { const r = await fetch(`${base}api.php?action=export_gedcom&gedcom_version=${version}${extra}`, { headers: { Cookie: cookie } }); assert.equal(r.status, 200); return (await r.text()).replace(/\r\n/g, '\n'); };
    const noPhpError = () => { const bad = serverErr.split('\n').filter(l => /PHP (Fatal|Warning|Deprecated|Notice)|Uncaught/.test(l)); assert.deepEqual(bad.slice(0, 5), [], 'erreurs PHP dans le journal du serveur'); };

    try {
        // ═══ 1. 🪆 Lieux emboîtés ═══
        exec(`INSERT INTO places(id,name,county,state,country) VALUES(1,'Naves','Corrèze','Nouvelle-Aquitaine','France'),(2,'La Borie','','',''),(3,'Tulle','Corrèze','Nouvelle-Aquitaine','France')`);
        exec(`INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jean','MAZAUD','male','deceased')`);
        exec(`INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',1,(SELECT id FROM event_types WHERE gedcom_tag='BIRT' ORDER BY id LIMIT 1),'1850',1850,2)`);
        const hasTable = () => one("SELECT count(*) FROM sqlite_master WHERE name='place_hierarchy'");

        await step('🪆 un GET n’écrit rien : la fiche d’un lieu se lit sans créer la table', async () => {
            const r = await get('action=lemb_place&place_id=2');
            assert.equal(r.place.name, 'La Borie'); assert.deepEqual([r.parents, r.children, r.chain], [[], [], []]);
            const s = await get('action=lemb_suggest&place_id=1');
            assert.ok(s.rows.some(x => x.origin === 'dept' && x.name === 'Corrèze' && x.dir === 'up' && x.kind === 'departement'), JSON.stringify(s.rows).slice(0, 300));
            assert.equal(hasTable(), 0, 'aucune table créée par un GET');
            assert.equal(one("SELECT count(*) FROM places WHERE name='Corrèze'"), 0, 'aucun lieu créé par « 🪄 Proposer »');
        });

        let linkId = 0;
        await step('🪆 « fait partie de » et « contient » avec dates, chemin à une année, boucle refusée', async () => {
            const a = await post('lemb_add', { place_id: 2, parent_id: 1, kind: 'commune', from: '', to: '' });
            linkId = a.id; assert.ok(linkId > 0); assert.equal(hasTable(), 1);
            const dup = await postRaw('lemb_add', { place_id: 2, parent_id: 1, kind: 'commune' }); assert.equal(dup.status, 422, 'le même rattachement deux fois');
            const loop = await postRaw('lemb_add', { place_id: 1, parent_id: 2, kind: 'lieu_dit' }); assert.equal(loop.status, 422, 'Naves dans La Borie : boucle');
            const self = await postRaw('lemb_add', { place_id: 1, parent_id: 1 }); assert.equal(self.status, 422);
            const bad = await postRaw('lemb_add', { place_id: 3, parent_id: 1, from: '1900', to: '1800' }); assert.equal(bad.status, 422, 'fin avant début');
            // Tulle « contient » Naves… seulement de 1790 à 1800 (exemple inventé), et un nouveau lieu créé par son nom
            const down = await post('lemb_add', { place_id: 3, dir: 'down', parent_id: 1, kind: 'canton', from: '1790', to: '1800' });
            assert.ok(down.id > 0);
            const dep = await post('lemb_add', { place_id: 1, parent: { name: 'Corrèze VALOMBRE' }, kind: 'departement' });
            assert.equal(dep.places.length, 1, 'le lieu manquant est créé');
            const at1795 = await get('action=lemb_place&place_id=2&year=1795');
            assert.deepEqual(at1795.chain.map(c => c.name), ['Naves', 'Tulle'], 'en 1795 : le canton (le plus petit niveau d’abord)');
            const now = await get('action=lemb_place&place_id=2');
            assert.deepEqual(now.chain.map(c => c.name), ['Naves', 'Corrèze VALOMBRE'], 'aujourd’hui : le département');
            const tulle = await get('action=lemb_place&place_id=3&year=1850');
            assert.equal(tulle.children.length, 1); assert.equal(tulle.children[0].place.name, 'Naves'); assert.equal(tulle.children[0].now, false, 'en 1850, Naves n’est plus dans le canton');
            // on remet le département comme avant (↶ Annuler de l’ajout)
            await post('lemb_undo_many', { ids: [dep.id], places: dep.places });
            assert.equal(one("SELECT count(*) FROM places WHERE name='Corrèze VALOMBRE'"), 0, 'le lieu créé pour l’occasion repart');
        });

        await step('🪆 ✕ retirer puis ↶ Annuler ; 🪄 Proposer puis ↶ Annuler', async () => {
            const d = await post('lemb_delete', { id: linkId });
            assert.equal(Number(d.row.parent_id), 1);
            assert.equal(one('SELECT count(*) FROM place_hierarchy WHERE place_id=2'), 0);
            await post('lemb_restore', { row: d.row });
            assert.equal(one("SELECT count(*) FROM place_hierarchy WHERE place_id=2 AND parent_id=1 AND kind='commune'"), 1);
            const s = await get('action=lemb_suggest&place_id=1');
            const pick = s.rows.filter(x => x.origin === 'dept') // comme l’écran (heritage-lieux-emboites.js)
                .map(r => ({ dir: r.dir, parent_id: r.other_id || 0, parent: { name: r.name, county: r.county, country: r.country }, kind: r.kind, from: r.from, to: r.to, origin: r.origin }));
            const m = await post('lemb_add_many', { place_id: 1, rows: pick });
            assert.equal(m.ids.length, 1); assert.equal(m.places.length, 1);
            assert.equal(one("SELECT count(*) FROM places WHERE name='Corrèze'"), 1);
            const again = await get('action=lemb_suggest&place_id=1');
            assert.ok(!again.rows.some(x => x.origin === 'dept'), 'déjà rattaché : plus proposé');
            await post('lemb_undo_many', { ids: m.ids, places: m.places });
            assert.equal(one("SELECT count(*) FROM places WHERE name='Corrèze'"), 0);
            const guest = await postRaw('lemb_add_many', { place_id: 1, rows: [] }); assert.equal(guest.status, 422, 'rien de coché');
        });

        await step('🪆 export GEDCOM : un lieu-dit seul part avec le PLAC de sa commune (à la date de l’événement)', async () => {
            for (const v of ['5.5.1', '7']) {
                const txt = await exportGed(v);
                assert.match(txt, /\n2 PLAC Naves, *, *Corrèze, *Nouvelle-Aquitaine, *France, *La Borie\n/, v + ' :\n' + (txt.match(/\n2 PLAC .*/g) || []).join('\n'));
                if (v === '7') assert.deepEqual(gedcom7Errors(txt), []);
            }
            exec("UPDATE place_hierarchy SET date_to='1800' WHERE place_id=2 AND parent_id=1");
            const old = await exportGed('5.5.1');
            assert.doesNotMatch(old, /PLAC Naves.*La Borie/, 'rattachement fini en 1800 : naissance de 1850 inchangée');
            assert.match(old, /\n2 PLAC La Borie/);
            exec("UPDATE place_hierarchy SET date_to='' WHERE place_id=2 AND parent_id=1");
            noPhpError();
        });

        // ═══ 2. 📤 Nimègue v3 ═══
        await step('📤 Nimègue v3 : fichier → actes → fichier → actes identiques (Windows-1252, CRLF, point-virgule)', async () => {
            for (const n of ['nimegue-naves-baptemes-v3.csv', 'nimegue-naves-mariages-titres.csv']) {
                const t = await IM.readTable(SH, n, fs.readFileSync(path.join(FX, n)));
                const p = IM.prepareReleves(t.rows); const { acts } = IM.rowsToActs(p, p.mapping);
                const text = IM.actsToNimegue(acts);
                assert.match(text, /^NIMEGUEV3;/); assert.ok(text.endsWith('\r\n')); assert.ok(!/[^\r]\n/.test(text), 'fins de ligne CRLF');
                const enc = IM.encodeCp1252(text); assert.equal(enc.replaced, 0);
                const t2 = await IM.readTable(SH, 'retour.txt', Buffer.from(enc.bytes));
                assert.equal(t2.encoding, 'windows-1252');
                const p2 = IM.prepareReleves(t2.rows); assert.equal(p2.mode, 'positional'); if (p.type) assert.equal(p2.type, p.type);
                const back = IM.rowsToActs(p2, p2.mapping).acts;
                assert.deepEqual(back, acts, n + ' : relu = les mêmes actes');
                assert.equal(IM.encodeCp1252('Œuvre € — ✓').replaced, 1, 'une lettre sans équivalent devient « ? »');
            }
        });

        await step('📤 un relevé importé dans un dépouillement revient en Nimègue v3 tel quel ; vivants et confidentiels laissés', async () => {
            const n = 'nimegue-naves-baptemes-v3.csv';
            const t = await IM.readTable(SH, n, fs.readFileSync(path.join(FX, n)));
            const p = IM.prepareReleves(t.rows); const { acts } = IM.rowsToActs(p, p.mapping);
            const links = {};
            acts.forEach((a, ai) => a.people.forEach((x, pi) => { if (ai === 0 || ai === 1) links[`${ai}:${pi}`] = { mode: 'create' }; }));
            const r = await post('releves_import', { acts, links, label: n, format: 'Nimègue' });
            const did = r.digests[0];
            const back = await get('action=releves_nimegue&id=' + did);
            assert.equal(back.acts.length, acts.length);
            assert.equal(IM.actsToNimegue(back.acts), IM.actsToNimegue(acts), 'le fichier rendu au cercle = le fichier reçu');
            assert.deepEqual(back.skipped, { living: 0, private: 0, acts: 0 });
            // l’enfant du 1er acte devient confidentiel, le père du 2e acte vivant
            const kid = one(`SELECT person_id FROM archive_digest_people WHERE archive_digest_id=${did} AND person_id IS NOT NULL ORDER BY id LIMIT 1`);
            exec(`UPDATE persons SET is_private=1 WHERE id=${kid}`);
            const firstOf2 = acts[1].people.find(x => x.role === 'pere');
            exec(`UPDATE persons SET living_status='living' WHERE id IN (SELECT person_id FROM archive_digest_people WHERE archive_digest_id=${did} AND first_name='${firstOf2.first.replace(/'/g, "''")}' AND household_position LIKE 'P%re%')`);
            const hid = await get('action=releves_nimegue&id=' + did);
            assert.equal(hid.acts.length, acts.length - 1, 'l’acte dont la personne principale est confidentielle reste de côté');
            assert.equal(hid.skipped.acts, 1); assert.ok(hid.skipped.private >= 1); assert.ok(hid.skipped.living >= 1);
            const text = IM.actsToNimegue(hid.acts);
            assert.ok(!hid.acts.some(a => a.no === acts[0].no && a.date === acts[0].date), 'l’acte de l’enfant confidentiel n’est pas dans le fichier');
            const act2 = hid.acts.find(a => a.no === acts[1].no && a.date === acts[1].date);
            assert.ok(act2, 'l’acte du père vivant reste'); assert.ok(!act2.people.some(x => x.role === 'pere'), 'mais sans le père vivant');
            assert.ok(text.length > 0);
            const bad = await getRaw('action=releves_nimegue&id=999999'); assert.notEqual(bad.status, 200);
            noPhpError();
        });

        // ═══ 3. 🔁 GEDCOM aller-retour ═══
        useDb(PRISTINE);
        let first551 = '';
        const ids = () => Object.fromEntries(sql("SELECT first_name, id FROM persons").map(r => [r.first_name, r.id]));
        await step('🔁 import : balises « _XXX » emboîtées gardées entières (et rien de plus profond)', async () => {
            await importGed(GED);
            assert.ok(one("SELECT count(*) FROM gedcom_raw_extras") >= 6, 'gardées dans gedcom_raw_extras');
            assert.equal(one("SELECT count(*) FROM gedcom_raw_extras WHERE tag='_FOO' AND person_id IS NOT NULL"), 1);
            assert.equal(one("SELECT count(*) FROM gedcom_raw_extras WHERE tag='_FAMX' AND family_id IS NOT NULL"), 1);
            assert.equal(one("SELECT count(*) FROM gedcom_raw_extras WHERE tag='_SRCX' AND source_id IS NOT NULL"), 1);
        });

        await step('🔁 export 5.5.1 et 7 : réécrites telles quelles, renvois remis aux nouveaux numéros, fichier 7 valable', async () => {
            const id = ids();
            for (const v of ['5.5.1', '7']) {
                const txt = await exportGed(v);
                if (v === '5.5.1') first551 = txt;
                assert.ok(txt.includes('1 _FOO valeur\n2 _BAR sous-valeur\n3 _BAZ tout au fond\n'), v + ' : _FOO entier');
                assert.ok(txt.includes(`1 _AMI @I${id.Anne}@\n2 _NOTE voisine\n`), v + ' : renvoi vers Anne au nouveau numéro');
                assert.ok(txt.includes('1 _FAMX famille\n2 _DETAIL détail\n'), v + ' : famille');
                assert.ok(txt.includes('1 _SRCX propre\n'), v + ' : source');
                assert.match(txt, new RegExp(`\\n0 @X\\d+@ _PLAC Naves\\n1 _GEO 45,1\\n1 _REF @I${id.Pierre}@\\n`), v + ' : enregistrement inconnu');
                assert.ok(txt.includes('1 _SECRET ne doit pas sortir'), v + ' : export complet (comme avant : les vivants y sont)');
                assert.ok(txt.indexOf('_FOO') < txt.indexOf('0 @I' + id.Anne + '@') || id.Pierre > id.Anne, 'sous la bonne fiche');
                if (v === '7') {
                    assert.deepEqual(gedcom7Errors(txt), []);
                    assert.match(txt, /\n2 TAG _FOO /, 'balise déclarée dans SCHMA');
                }
                const off = await exportGed(v, '&vendor_raw=0');
                for (const tag of ['_FOO', '_FAMX', '_SRCX', '_PLAC', '_SECRET']) assert.ok(!off.includes(' ' + tag), `${v} : case décochée, pas de ${tag}`);
            }
        });

        await step('🔁 vie privée : rien pour une personne vivante masquée ou retirée ; un renvoi vers elle disparaît', async () => {
            for (const v of ['5.5.1', '7']) {
                const shared = await exportGed(v, '&share=1');
                assert.ok(!shared.includes('_SECRET') && !shared.includes('ne doit pas sortir'), v + ' : vivante masquée\n' + shared.split('\n').filter(l => /SECRET|sortir|_VU|Léa/.test(l)).join('\n'));
                assert.ok(shared.includes('1 _FOO valeur'), v + ' : les autres restent');
                if (v === '5.5.1') assert.ok(!shared.includes('_VU'), 'renvoi vers une fiche masquée : ligne retirée');
                else assert.ok(shared.includes('1 _VU @VOID@'), 'GEDCOM 7 : @VOID@');
                const noLiving = await exportGed(v, '&include_living=0');
                assert.ok(!noLiving.includes('_SECRET'), v + ' : sans les vivants');
            }
        });

        await step('🔁 aller-retour : réimport dans une base vide puis réexport = mêmes données propres aux autres logiciels', async () => {
            const pick = t => t.split('\n').filter(l => /^\d+ (@[^@]+@ )?_(FOO|BAR|BAZ|AMI|NOTE|FAMX|DETAIL|SRCX|PLAC|GEO|REF|VU|SECRET)\b/.test(l)).map(l => l.replace(/@[A-Z]+\d+@/g, '@@')).sort();
            useDb(PRISTINE);
            await importGed(first551, 'retour.ged');
            const again = await exportGed('5.5.1');
            assert.deepEqual(pick(again), pick(first551));
            assert.equal(one("SELECT count(*) FROM gedcom_raw_extras WHERE tag='_LCNDA'"), 0, 'les balises de LCNDA ne sont pas gardées en double');
            noPhpError();
        });
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(`\n${passed} ✓ · ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
