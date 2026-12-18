'use strict';
/**
 * 🛡 Audit « confidentialité, accès et outils transverses » (zone C) — un utilisateur qui fait n'importe quoi, et des requêtes
 * malveillantes, sur ce qui a été ajouté ces derniers jours :
 *   🗑 corbeille commune (lib/corbeille.php), 🔗 liens entre outils (lib/liens_outils.php, lio_hypo_also), ✅ ma liste à faire et ⏱
 *   (lib/taches_carre.php), ▦ carrés du haut (lib/carres_suite.php, app-carres-suite*.js : Sosa, citations, ⏮ où j'en étais…),
 *   🔒 visibilité et 🙈 images masquées (lib/visibilite.php), ✨ Trésors ↔ Listes (lib/tresors_listes.php), 🧺 pastille du panier.
 *     node tests/test-audit-acces.js
 * Vérifie, par l'API directe puis dans le navigateur :
 *  - un GET n'écrit JAMAIS rien (empreinte de toute la base avant / après, aucune table créée), même avec des paramètres absurdes ;
 *  - un POST sans jeton CSRF est refusé (419) ; en consultation (kiosque) et pour un appareil invité du réseau, tout POST est refusé
 *    côté serveur, sans rien écrire ;
 *  - injections : SQL (guillemets, « ' OR 1=1 -- », « ; DROP TABLE », % et _ dans les LIKE, ids négatifs / énormes / en tableau /
 *    en objet, noms de tables venant du client), HTML/JS (<img onerror>, <svg onload>, javascript:), chemins (../, octet nul),
 *    __proto__ / constructor dans le JSON, clés de réglages inventées ou énormes ; refus propres (jamais un 500, jamais SQLSTATE),
 *    la base reste intacte ;
 *  - aucune fuite d'une fiche confidentielle ou d'un vivant (en consultation) : Sosa, citations, lune, prénom du jour, « Voir aussi »
 *    des hypothèses, « C'est peut-être … ? », liens ↗ vers une fiche, corbeille, ⏮ où j'en étais (réglage partagé) ; jamais le nom
 *    du fichier d'une image masquée ;
 *  - clics absurdes : ↶ Remettre en double-clic, ↶ Annuler deux fois, ouvrir / fermer vite, 390 px en thème sombre (rien ne
 *    déborde), aucune erreur JavaScript, aucune boîte du navigateur, aucune requête hors de 127.0.0.1.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const ONLY = process.env.AUDIT_ONLY ? new RegExp(process.env.AUDIT_ONLY) : null; // pour relancer une seule étape (ex. AUDIT_ONLY=Où)
const t = async (name, fn) => { if (ONLY && !ONLY.test(name)) return; try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const GATE = 'porte-essai-audit-acces';

/* une petite image PNG (1×1) pour l'image masquée */
function png() {
    const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 200, 30, 30]))), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
    let chromium = null;
    try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    const phpPath = findPhp([devBundledPhp()]);
    // sans serveur : les fichiers et le code
    await t('les fichiers de la zone sont valides et chargés avec ?v= ; ni confirm(), ni prompt(), ni alert()', async () => {
        const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
        for (const f of ['app-corbeille.js', 'app-liens-outils.js', 'app-carres-suite.js', 'app-carres-suite2.js', 'app-visibilite.js', 'app-pomodoro.js', 'app-partager.js', 'app-ce-jour-la.js', 'app-fond-partout.js']) {
            assert.match(idx, new RegExp(`assets/js/${f.replace(/\./g, '\\.')}\\?v=\\d+`), f);
            const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
            assert.equal(spawnSync(process.execPath, ['--check', path.join(root, 'assets/js', f)]).status, 0, f);
            assert.ok(!/(^|[^.\w])(confirm|prompt|alert)\s*\(/.test(src.replace(/confirmBox|\.confirm\(|\.prompt\(|\.alert\(/g, '')), `${f} : boîte du navigateur`);
        }
        // aucune commande shell dans les fichiers PHP de la zone
        for (const f of ['lib/corbeille.php', 'lib/liens_outils.php', 'lib/taches_carre.php', 'lib/carres_suite.php', 'lib/fonds_partout.php', 'lib/visibilite.php', 'lib/tresors_listes.php']) {
            const src = fs.readFileSync(path.join(root, f), 'utf8');
            assert.ok(!/\b(exec|shell_exec|system|passthru|proc_open|popen)\s*\(/.test(src.replace(/->exec\(|\$pdo->exec|PDO::exec/g, '')), `${f} : commande shell`);
            if (phpPath) assert.equal(spawnSync(phpPath, ['-l', path.join(root, f)]).status, 0, f);
        }
    });
    if (!phpPath || !chromium) { console.log('— serveur / navigateur : PHP ou Playwright absent, partie sautée'); process.exit(failed ? 1 : 0); }

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-acces-'));
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const MASKED_FILE = 'lettre-secrete-durand.png';
    fs.writeFileSync(path.join(tmp, 'media', MASKED_FILE), png());
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_GATE_SECRET: GATE };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: root, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$X = ${JSON.stringify(XSS)};
$q = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?)");
foreach ([['Jean','MAZAUD','male','deceased',0,1],['Marie','LACOMBE','female','living',0,0],['Paul','VALOMBRE','male','deceased',1,0],['Pierre','DURAND','male','deceased',0,0],[$X,'DURAND','male','deceased',0,0]] as $r) { $q->execute($r); }
$pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(3,2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
$b = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,$b,'12 mai 1868',1868),('person',3,$b,'1840-02-03',1840),('person',2,$b,'1990-04-04',1990),('person',4,$b,'3 mars 1850',1850)");
$pdo->exec("INSERT INTO family_memories(kind,title,content) VALUES('story','Le moulin','Nous allions au moulin chaque dimanche avec le grand-père, il chantait fort.'),('story','Secret','Le secret de la famille VALOMBRE ne doit jamais sortir de la maison.'),('story','Vivante','Une phrase de Marie LACOMBE, vivante, qui ne doit pas sortir ici.')");
$s = $pdo->prepare("INSERT INTO family_memories(kind,title,content) VALUES('story',?,?)"); $s->execute([$X, $X.' Il racontait la guerre au coin du feu tous les soirs.']);
$pdo->exec("INSERT INTO family_memory_people(memory_id,person_id) VALUES(1,4),(2,3),(3,2),(4,5)");
require_once 'lib/notes_rapides.php'; qnote_ensure($pdo);
$s = $pdo->prepare("INSERT INTO quick_notes(body,deleted_at) VALUES(?,datetime('now','-2 days'))"); $s->execute([$X.' note jetée']); $s->execute(['Deuxième note jetée %_']);
require_once 'lib/diagrams.php'; diagrams_ensure($pdo); $pdo->exec("INSERT INTO diagrams(name,kind,deleted_at) VALUES('Arbre DURAND','fan',datetime('now','-3 days'))");
$pdo->exec("INSERT INTO investigations(person_id,title,question,status) VALUES(3,'Enquête VALOMBRE secrète','?','open'),(1,'Les parents de Jean MAZAUD','?','open')");
$pdo->exec("INSERT INTO atelier_projects(title,kind,icon) VALUES('Enquête VALOMBRE secrète','enquete','🔎')");
hypothesis_compare_schema($pdo);
$pdo->exec("INSERT INTO hypotheses(person_id,type,title,status) VALUES(3,'other','Qui est le père de Paul VALOMBRE ?','open'),(1,'other','Qui est le père de Jean ?','open')");
require_once 'lib/liens_outils.php'; lio_ensure($pdo); require_once 'lib/visibilite.php';
$pdo->exec("INSERT INTO tool_links(src_kind,src_key,dst_kind,dst_id,extra) VALUES('name','paul valombre','person',3,'{\"choice\":\"person\"}'),('name','pierre durand','person',4,'{\"choice\":\"person\"}')");
$s = $pdo->prepare("INSERT INTO media(filename,title,media_type,transcription,correspondence_type) VALUES(?,?,?,?,?)");
$s->execute(['${MASKED_FILE}','Lettre de DURAND','image','Mon cher fils, la récolte a été bonne cette année et nous pensons à toi chaque jour.','lettre']);
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',4)");
vis_ensure($pdo); $pdo->exec("INSERT INTO element_visibility(entity_type,entity_id,confidential,masked,reason) VALUES('media',1,0,1,'Choquante')"); vis_marker_write($pdo);
$pdo->exec("INSERT INTO standalone_reminders(title,notes,reminder_mode,reminder_due_at,reminder_category) VALUES('Écrire aux archives','','on','','a_faire')");
echo 'ok';`], { cwd: root, encoding: 'utf8', env });
    if (seed.status !== 0 || !/ok$/.test(seed.stdout.trim())) { console.error(seed.stderr || seed.stdout); process.exit(1); }

    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({ hash: '$2y$10$abcdefghijklmnopqrstuuJ5yZp0gk0c8m0v9jB6o3H1a5i2u8qQ6', since: '2026-12-05' })); else fs.rmSync(kioskFile, { force: true }); };
    // l'empreinte de toute la base : chaque table, ses lignes (rien ne doit bouger après un GET ou un refus)
    const print = () => php(String.raw`$h = []; foreach ($pdo->query("SELECT name, type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name")->fetchAll(PDO::FETCH_ASSOC) as $r) { $x = $r['name'] . ':' . $r['type']; if ($r['type'] === 'table' && !in_array($r['name'], ['access_log'], true)) { $rows = $pdo->query('SELECT * FROM "' . $r['name'] . '"')->fetchAll(PDO::FETCH_NUM); $rows = array_map('json_encode', $rows); sort($rows); $x .= ':' . md5(implode("\n", $rows)); } $h[] = $x; } echo md5(implode('|', $h)) . ' ' . count($h);`);
    const tableNames = () => php(`echo implode(',', $pdo->query("SELECT name FROM sqlite_master ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }

    /* les GET de la zone, avec des paramètres normaux */
    const GETS = [
        ['corbeille_list', {}], ['carre_taches', {}], ['temps_enquetes', {}], ['vis_state', {}], ['vis_list', {}], ['vis_export_summary', {}], ['vis_get', { kind: 'person', id: 1 }],
        ['lio_links', { src: 'name', keys: 'paul valombre,pierre durand' }], ['lio_succ', { case_id: 1 }], ['lio_atelier', { project_id: 1 }], ['lio_hypo', { hypothesis_id: 1 }],
        ['lio_hypo_also', { person_id: 3 }], ['lio_from_proof', { case_id: 1 }], ['lio_list_info', { list_id: 1 }], ['lio_name', { q: 'Paul Valombre' }],
        ['tresor_listes', { op: 'notes' }], ['cx_count', {}],
        ...['sauve', 'vivants', 'prenom', 'prenom_jour', 'citations', 'sosa', 'sans_source', 'pistes_tableaux', 'lune'].map(w => ['carres_suite', { w, since: 1, name: 'Jean', n: 2, m: 5, d: 12, src: 'recits,lettres,notes', root: 1 }]),
    ];
    const ID_KEYS = ['id', 'case_id', 'act_id', 'project_id', 'hypothesis_id', 'person_id', 'investigation_id', 'board_id', 'photo_id', 'list_id', 'n', 'root', 'm', 'd', 'since'];
    const NASTY = ["' OR 1=1 --", '1; DROP TABLE persons', '%', '_', '%_%', '-5', '0', '99999999999999999999999', '1e308', 'NaN', '__proto__', 'constructor', '../../../../etc/passwd', 'a\u0000b', XSS, '<svg onload=alert(1)>', 'javascript:alert(1)', '"\'><b>', '😀👨‍👩‍👧', 'x'.repeat(1500)];
    const rawGet = async (action, query) => { const r = await fetch(`${base}api.php?action=${encodeURIComponent(action)}&${query}`); const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {} return { status: r.status, txt, j }; };
    const qs = o => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
    const clean = (what, r) => {
        assert.ok(r.j !== null, `${what} : la réponse n'est pas du JSON (${r.status}) ${r.txt.slice(0, 160)}`);
        assert.ok(r.status < 500, `${what} : erreur ${r.status} ${r.txt.slice(0, 200)}`);
        assert.ok(!/SQLSTATE|Stack trace|\.php on line|Fatal error|Uncaught/i.test(r.txt), `${what} : message interne ${r.txt.slice(0, 200)}`);
    };
    const problems = []; // les réponses brouillonnes (500, pas du JSON) : notées, toutes affichées à la fin d'une étape

    try {
        await t('serveur : les GET de la zone répondent, n’écrivent rien et ne créent aucune table', async () => {
            const before = print(), tables = tableNames();
            for (const [a, q] of GETS) clean(`${a} ${JSON.stringify(q)}`, await rawGet(a, qs(q)));
            assert.equal(tableNames(), tables, 'aucune table créée par un GET');
            assert.equal(print(), before, 'la base n’a pas bougé');
        });

        await t('injections par GET : SQL, HTML, chemins, tableaux, énormes — refus propres, base intacte, jamais un 500', async () => {
            const before = print();
            for (const [a, q] of GETS) {
                for (const v of NASTY) {
                    const o = { ...q }; for (const k of Object.keys(o)) o[k] = v;
                    for (const k of ID_KEYS) if (!(k in o)) o[k] = v;
                    const r = await rawGet(a, qs(o));
                    try { clean(`${a} = ${JSON.stringify(v).slice(0, 40)}`, r); } catch (e) { problems.push(e.message); }
                    assert.ok(!(r.j && JSON.stringify(r.j).includes('onerror="window.__xss') && /error/.test(Object.keys(r.j).join())), `${a} : le texte piégé revient tel quel dans un message d’erreur`);
                }
                // des tableaux et des objets à la place des nombres et des textes
                const keys = [...new Set([...Object.keys(q), ...ID_KEYS, 'w', 'src', 'keys', 'q', 'titles', 'kind', 'op', 'pour'])];
                for (const form of ['[]=1&K[]=2', '[a]=1&K[b][c]=2', '[__proto__][x]=1']) {
                    const extra = keys.map(k => `${k}${form.replace(/K/g, k)}`).join('&');
                    const r = await rawGet(a, (q.w ? `w=${q.w}&` : q.op ? `op=${q.op}&` : '') + extra);
                    try { clean(`${a} tableaux ${form}`, r); } catch (e) { problems.push(e.message); }
                }
            }
            assert.equal(print(), before, 'la base n’a pas bougé');
            assert.deepEqual(problems.splice(0), [], 'réponses brouillonnes');
        });

        await t('aucune fuite (propriétaire) : la fiche confidentielle VALOMBRE n’est nommée nulle part, l’image masquée jamais', async () => {
            for (const [a, q] of GETS) {
                if (a === 'vis_list' || a === 'vis_get') continue; // la page Confidentialité : sa liste est faite pour la montrer à moi
                const r = await rawGet(a, qs(q));
                assert.ok(!/VALOMBRE/i.test(r.txt) || (a === 'carres_suite' && /^(sauve|prenom)$/.test(q.w)), `${a} ${q.w || ''} nomme VALOMBRE : ${r.txt.slice(0, 300)}`);
                assert.ok(!r.txt.includes(MASKED_FILE.replace('.png', '')), `${a} ${q.w || ''} : le nom du fichier masqué`);
            }
            const c = (await rawGet('carres_suite', 'w=citations&src=recits,lettres,notes')).j;
            assert.ok(c.items.some(x => /moulin/.test(x.text)), 'une citation d’un décédé');
            assert.ok(!c.items.some(x => /LACOMBE|VALOMBRE|récolte/.test(x.text)), 'ni vivant, ni confidentiel, ni lettre masquée : ' + JSON.stringify(c.items).slice(0, 300));
            const s = (await rawGet('carres_suite', 'w=sosa&n=2&root=1')).j; assert.ok(s.person.hidden && !s.person.name, 'Sosa 2 = VALOMBRE caché');
            const li = (await rawGet('lio_links', 'src=name&keys=' + encodeURIComponent('paul valombre,pierre durand'))).j;
            assert.ok(!li.links['paul valombre'] && li.links['pierre durand'], 'le lien ↗ vers la fiche confidentielle ne se montre pas : ' + JSON.stringify(li));
            assert.deepEqual((await rawGet('lio_name', 'q=Paul%20Valombre')).j.people, []);
            assert.deepEqual((await rawGet('lio_hypo_also', 'person_id=3')).j.places, []);
            assert.deepEqual((await rawGet('lio_atelier', 'project_id=1')).j, [], 'pas d’enquête de la fiche confidentielle proposée');
            assert.deepEqual((await rawGet('lio_hypo', 'hypothesis_id=1')).j.places, []);
            // le fichier masqué n'est jamais servi sous un autre nom (le carré neutre seulement)
            const ph = await fetch(base + 'media/__masquee__/1.svg'); assert.equal(ph.status, 200); assert.match(ph.headers.get('content-type') || '', /svg/);
        });

        await t('consultation (kiosque) : les GET ne montrent ni vivant ni confidentiel ; les écritures sont refusées par le serveur', async () => {
            kioskOn(true);
            try {
                const before = print();
                for (const [a, q] of GETS) {
                    const r = await rawGet(a, qs(q)); clean(`kiosque ${a}`, r);
                    if (a === 'vis_get') continue;
                    assert.ok(!/VALOMBRE|LACOMBE/i.test(r.txt) || (a === 'carres_suite' && /^(sauve|prenom)$/.test(q.w)), `kiosque ${a} ${q.w || ''} : ${r.txt.slice(0, 300)}`);
                }
                assert.deepEqual((await rawGet('corbeille_list', '')).j.items, []);
                assert.deepEqual((await rawGet('carres_suite', 'w=vivants')).j.ids, []);
                const s = (await rawGet('carres_suite', 'w=sosa&n=3&root=1')).j; assert.ok(!s.person.name, 'Sosa 3 = LACOMBE vivante cachée en consultation');
                assert.equal(print(), before);
            } finally { kioskOn(false); }
        });

        // les POST de la zone, avec des données normales puis piégées
        const POSTS = [
            ['corbeille_restore', { table: 'quick_notes', id: 1 }], ['corbeille_rejeter', { table: 'quick_notes', id: 1, at: '2026-12-10 10:00:00' }],
            ['lio_note_to', { note_id: 1, to: 'journal' }], ['lio_undo', { link_ids: [1, 2] }], ['lio_auto_keep', { piste_id: 1, investigation_id: 2 }], ['lio_budget_add', { item_id: 1, cost: '12 €' }],
            ['lio_atelier_choice', { project_id: 1, investigation_id: 1, choice: 'link' }], ['lio_hypo_proof', { hypothesis_id: 2 }], ['lio_list_copy', { list_id: 1 }], ['lio_name_choice', { name: 'Jean Mazaud', person_id: 1 }],
            ['carre_taches_write', { op: 'migrate', items: [{ t: 'Tâche', due: '2027-01-01' }] }],
            ['vis_set', { kind: 'media', id: 1, masked: 0 }], ['vis_mode', { mode: 'none' }], ['vis_reason_rename', { from: 'Choquante', to: 'Autre' }], ['vis_reveal', { id: 1 }],
            ['tresor_listes_write', { op: 'note_save', row: { title: 'Page', person_id: 3 } }], ['tresor_listes_write', { op: 'row_delete', src: 'notes', id: 1 }], ['tresor_listes_write', { op: 'restore', undo: 'x' }],
            ['save_settings', { set: { 'genealogie-carres-donnees': '{"ou":{}}' } }], ['save_site_defaults', { settings: { 'genealogie-theme': 'dark' } }],
        ];
        const browser = await chromium.launch();
        const errs = [], outside = [];
        const watch = (p, tag) => {
            p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
            p.on('dialog', d => { errs.push(`${tag} : boîte du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
            p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u)) outside.push(`${tag} : ${u}`); });
        };
        try {
            const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
            await ctx.route(u => !String(u).startsWith(base) && !/^(data|blob|about):/.test(String(u)), r => r.abort());
            const p = await ctx.newPage(); watch(p, '1440');
            const tablesBeforeLoad = tableNames().split(',');
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.corbeille && window.LCNDA_EXT?.carres?.suite2 && window.LCNDA_VIS, null, { timeout: 30000 }); await sleep(1200);
            // la page ouverte lit et range ses réglages (POST save_settings…) : on attend qu'elle ait fini avant de comparer la base
            for (let i = 0, last = ''; i < 15; i++) { const now = print(); if (now === last) break; last = now; await sleep(2000); }
            const born = tableNames().split(',').filter(x => !tablesBeforeLoad.includes(x));
            if (born.length) console.log('  (tables créées pendant l’ouverture de la page, hors de cette zone : ' + born.join(', ') + ')');
            const post = (action, body, { csrf = true, headers = {} } = {}) => p.evaluate(async ([a, b, c, h]) => {
                const tok = window.LCNDA_APP.state.csrf;
                const r = await fetch('api.php?action=' + encodeURIComponent(a), { method: 'POST', headers: { 'Content-Type': 'application/json', ...(c ? { 'X-CSRF-Token': tok } : {}), ...h }, body: typeof b === 'string' ? b : JSON.stringify(c ? { ...b, csrf: tok } : b) });
                const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {} return { status: r.status, txt, j };
            }, [action, body, csrf, headers]);

            await t('POST sans jeton CSRF : refusé (419), rien n’est écrit', async () => {
                const before = print();
                for (const [a, b] of POSTS) { const r = await post(a, b, { csrf: false }); assert.equal(r.status, 419, `${a} : ${r.status} ${r.txt.slice(0, 120)}`); }
                // un faux jeton, un jeton dans un tableau
                for (const tok of ['faux', '', '0']) { const r = await p.evaluate(async tk => (await fetch('api.php?action=corbeille_restore', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': tk }, body: JSON.stringify({ table: 'quick_notes', id: 1, csrf: tk }) })).status, tok); assert.equal(r, 419); }
                assert.equal(print(), before);
            });
            await t('consultation : chaque POST est refusé côté serveur (423), même avec le bon jeton ; rien n’est écrit', async () => {
                kioskOn(true);
                try {
                    const before = print();
                    for (const [a, b] of POSTS) {
                        if (a === 'save_settings') { const r = await post(a, b); assert.ok(r.j && r.j.kiosk, 'save_settings : accepté sans rien écrire'); continue; }
                        const r = await post(a, b); assert.ok(r.status === 423 || (r.j && r.j.kiosk), `${a} : ${r.status} ${r.txt.slice(0, 160)}`);
                    }
                    assert.equal(print(), before);
                } finally { kioskOn(false); }
            });
            await t('appareil invité du réseau (vraie signature, puis en-tête falsifié) : POST refusés, ni vivant ni confidentiel', async () => {
                const before = print();
                for (const H of [{ 'X-Carnet-Gate': GATE, 'X-Carnet-Device': '0123456789abcdef', 'X-Carnet-Device-Name': 'Tablette' }, { 'X-Carnet-Device': '0123456789abcdef' }]) {
                    for (const [a, b] of POSTS) {
                        if (a === 'save_settings') continue;
                        const r = await post(a, b, { headers: H }); assert.ok(r.status >= 400 && r.status !== 500, `invité ${a} : ${r.status} ${r.txt.slice(0, 160)}`);
                    }
                    for (const w of ['vivants', 'sosa', 'citations', 'lune', 'prenom_jour']) {
                        const r = await (await fetch(`${base}api.php?action=carres_suite&w=${w}&n=3&root=1&living=1`, { headers: H })).text();
                        assert.ok(!/VALOMBRE|LACOMBE/.test(r), `invité ${w} : ${r.slice(0, 200)}`);
                    }
                    const g = await (await fetch(`${base}api.php?action=corbeille_list`, { headers: H })).json(); assert.deepEqual(g.items || [], []);
                }
                assert.equal(print(), before);
            });

            await t('injections par POST : SQL, noms de tables, types faux, __proto__ — refus propres, rien d’abîmé', async () => {
                const persons = php(`echo $pdo->query('SELECT count(*) FROM persons')->fetchColumn();`);
                const bodies = [
                    ['corbeille_restore', { table: 'persons', id: 1 }], ['corbeille_restore', { table: 'quick_notes; DROP TABLE persons', id: 1 }], ['corbeille_restore', { table: ['quick_notes'], id: [1] }],
                    ['corbeille_restore', { table: 'quick_notes', id: "1 OR 1=1" }], ['corbeille_restore', { table: 'quick_notes', id: -1 }], ['corbeille_restore', { table: 'quick_notes', id: 1e20 }],
                    ['corbeille_restore', { table: 'sqlite_master', id: 1 }], ['corbeille_restore', { table: { a: 1 }, id: { b: 2 } }], ['corbeille_restore', { table: '__proto__', id: 1 }],
                    ['corbeille_rejeter', { table: 'diagrams', id: 1, at: { x: 1 } }], ['corbeille_rejeter', { table: 'diagrams', id: 1, at: "'; DROP TABLE persons; --" }],
                    ['lio_note_to', { note_id: "1' OR '1'='1", to: 'journal' }], ['lio_note_to', { note_id: [1], to: ['journal'] }], ['lio_note_to', { note_id: 999999, to: 'lead' }],
                    ['lio_undo', { link_ids: ['1; DROP TABLE tool_links', { a: 1 }, [2], -3] }], ['lio_undo', { link_id: { __proto__: { x: 1 } } }],
                    ['lio_name_choice', { name: '%_%', person_id: 'x' }], ['lio_name_choice', { name: ['a', 'b'], person_id: [1] }], ['lio_name_choice', { name: XSS, person_id: -4 }],
                    ['lio_atelier_choice', { project_id: { a: 1 }, investigation_id: [1], choice: 'link' }], ['lio_list_copy', { list_id: "0 UNION SELECT 1" }],
                    ['lio_budget_add', { item_id: 1, cost: { a: 1 }, depot: ['x'] }], ['lio_hypo_proof', { hypothesis_id: [2] }], ['lio_auto_keep', { piste_id: "1; DROP" }],
                    ['carre_taches_write', { op: 'migrate', items: 'pas une liste' }], ['carre_taches_write', { op: ['migrate'] }], ['carre_taches_write', { op: 'migrate', items: [null, 5, 'x', { t: { a: 1 } }, { t: ['x'] }] }],
                    ['vis_set', { kind: 'persons', id: 1, confidential: 1 }], ['vis_set', { kind: "media' OR 1=1 --", id: 1 }], ['vis_set', { kind: ['media'], id: [1] }], ['vis_set', { kind: 'media', id: 1, reason: { a: 1 } }],
                    ['vis_set', { kind: 'person', id: 999999, confidential: 1 }], ['vis_set', { kind: '__proto__', id: 1 }], ['vis_mode', { mode: { a: 1 } }], ['vis_reveal', { id: ['1'] }],
                    ['vis_reason_rename', { from: { a: 1 }, to: ['b'] }],
                    ['tresor_listes_write', { op: 'row_delete', src: 'persons', id: 1 }], ['tresor_listes_write', { op: 'row_delete', src: '../notes', id: '1 OR 1=1' }],
                    ['tresor_listes_write', { op: 'restore', undo: { a: 1 } }], ['tresor_listes_write', { op: 'note_save', row: 'x' }], ['tresor_listes_write', { op: 'mem_unadopt', pairs: [[1, 'm1; DROP']] }],
                    ['save_site_defaults', { settings: { 'genealogie-inventee': 'x', ['genealogie-tile-items-' + 'a'.repeat(3000)]: 'x', __proto__: { polluted: 1 }, constructor: 'x' } }],
                    ['save_settings', { set: { 'genealogie-inventee-<script>': 'x', 'lcnda-vis-reveal': '{"mode":"all"}', __proto__: 'x' }, remove: ['lcnda-vis-reveal', { a: 1 }] }],
                ];
                for (const [a, b] of bodies) {
                    const r = await post(a, b);
                    try { clean(`${a} ${JSON.stringify(b).slice(0, 80)}`, r); } catch (e) { problems.push(e.message); }
                }
                // du JSON qui n'en est pas, et un corps énorme
                for (const raw of ['{', 'null', '[]', '"texte"', '{"__proto__":{"isAdmin":true}}']) { const r = await post('corbeille_restore', raw); assert.ok(r.status !== 500 || /JSON/i.test(r.txt), `corps « ${raw} » : ${r.status} ${r.txt.slice(0, 120)}`); }
                assert.equal(php(`echo $pdo->query('SELECT count(*) FROM persons')->fetchColumn();`), persons, 'les fiches sont toutes là');
                assert.ok(tableNames().includes('persons') && tableNames().includes('tool_links'));
                assert.equal(php(`echo json_encode($pdo->query("SELECT value FROM app_settings WHERE key='lcnda-vis-reveal'")->fetchColumn());`), 'false', 'le réglage des images masquées ne s’écrit pas par save_settings');
                const sd = (fs.existsSync(php('echo SITE_DEFAULTS_PATH;')) ? fs.readFileSync(php('echo SITE_DEFAULTS_PATH;'), 'utf8') : ''); assert.ok(!/inventee|tile-items-aaaa|polluted|constructor/.test(sd), 'site_defaults : seules les clés permises : ' + sd.slice(0, 200));
                assert.equal(php(`echo (int) $pdo->query("SELECT count(*) FROM element_visibility WHERE entity_type NOT IN ('media','source','note','place','list','board','investigation')")->fetchColumn();`), '0');
                assert.deepEqual(problems.splice(0), [], 'réponses brouillonnes');
            });

            await t('corbeille : on ne remet que ce qui est dans la liste ; ↶ Annuler avec une date inventée ne fait pas disparaître l’élément', async () => {
                assert.match((await post('corbeille_restore', { table: 'persons', id: 1 })).j.error, /plus dans la corbeille/);
                assert.match((await post('corbeille_restore', { table: 'tool_links', id: 1 })).j.error, /plus dans la corbeille/);
                for (const at of ['1900-01-01 00:00:00', '2999-01-01', 'n’importe quoi']) {
                    await post('corbeille_restore', { table: 'diagrams', id: 1 });
                    await post('corbeille_rejeter', { table: 'diagrams', id: 1, at });
                    const l = (await rawGet('corbeille_list', '')).j.items;
                    assert.ok(l.some(x => x.table === 'diagrams' && x.id === 1 && x.left > 0 && x.left <= 30), `date « ${at} » : ${JSON.stringify(l.find(x => x.table === 'diagrams'))}`);
                }
            });

            await t('clics : 🗑 Corbeille — le texte piégé reste du texte, double-clic sur ↶ Remettre, ↶ Annuler deux fois', async () => {
                await p.evaluate(() => window.LCNDA_EXT.corbeille.open()); await p.waitForSelector('[data-corb-row]', { timeout: 15000 }); await sleep(300);
                assert.equal(await p.evaluate(() => window.__xss || 0), 0, 'le <img onerror> ne s’exécute pas');
                assert.ok(await p.evaluate(() => [...document.querySelectorAll('[data-corb-row] b')].some(b => /note jetée/.test(b.textContent)) && !document.querySelector('[data-corb-page] img')), 'le texte se lit, sans aucune balise devenue vraie');
                const row = '[data-corb-row][data-table="quick_notes"][data-id="2"] [data-corb-restore]';
                await p.dblclick(row).catch(() => {}); await sleep(800);
                assert.equal(php(`echo json_encode($pdo->query("SELECT deleted_at FROM quick_notes WHERE id=2")->fetchColumn());`), 'null', 'remise');
                const undo = () => p.evaluate(() => { const b = [...document.querySelectorAll('.ui-toast')].reverse().find(x => /remis à sa place/.test(x.textContent))?.querySelector('.ui-toast-btn'); if (b) b.click(); return !!b; });
                assert.ok(await undo(), 'un ↶ Annuler'); await undo(); await sleep(900);
                assert.notEqual(php(`echo json_encode($pdo->query("SELECT deleted_at FROM quick_notes WHERE id=2")->fetchColumn());`), 'null', 'rejetée de nouveau');
                assert.equal(await p.$$eval('[data-corb-row][data-table="quick_notes"][data-id="2"]', l => l.length), 1, 'une seule ligne (pas en double)');
                // les filtres, vite
                for (let i = 0; i < 6; i++) { await p.evaluate(() => document.querySelectorAll('[data-corb-kind]')[Math.floor(Math.random() * 3)]?.click()); }
            });

            await t('clics : ⏮ Où j’en étais — une fiche confidentielle ou vivante n’est jamais nommée dans le réglage partagé', async () => {
                await p.evaluate(() => window.LCNDA_APPARENCE?.topbarSetShown?.('act_oujenetais', true)); await sleep(200);
                for (const id of [3, 2]) {
                    await p.evaluate(i => window.LCNDA_APP.openPersonById(i), id); await sleep(2200);
                    await p.evaluate(() => document.body.click()); await sleep(1700);
                }
                const shared = await p.evaluate(() => localStorage.getItem('genealogie-carres-donnees') || '');
                assert.ok(!/VALOMBRE|LACOMBE/.test(shared), 'réglage partagé : ' + shared.slice(0, 200));
                await sleep(1500);
                const saved = php(`echo (string) $pdo->query("SELECT value FROM app_settings WHERE key='genealogie-carres-donnees'")->fetchColumn();`);
                assert.ok(!/VALOMBRE|LACOMBE/.test(saved), 'dans la base : ' + saved.slice(0, 200));
                const C = await p.evaluate(() => { const S = window.LCNDA_EXT.carres; S.byId('oujenetais').go(S.elOf('oujenetais'), S.elOf('oujenetais')); return 1; });
                assert.ok(C); await p.waitForSelector('.lc-cr-pop', { timeout: 5000 });
                assert.match(await p.$eval('.lc-cr-pop', e => e.textContent), /LACOMBE/, 'pour moi, sur cet ordinateur, le nom reste');
                await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
                // une vieille note (d'avant) avec le nom : retirée du réglage partagé au passage suivant
                await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-carres-donnees') || '{}'); d.ou = {...(d.ou || {}), fiche: {id: 3, title: 'Paul VALOMBRE', living: true, at: Date.now()}}; localStorage.setItem('genealogie-carres-donnees', JSON.stringify(d)); });
                await p.evaluate(() => document.body.click()); await sleep(3000);
                const after = await p.evaluate(() => localStorage.getItem('genealogie-carres-donnees') || '');
                assert.ok(!/VALOMBRE/.test(after), 'l’ancien nom est retiré : ' + after.slice(0, 300));
            });

            await t('clics : ▦ carrés ouverts et fermés très vite (Sosa avec n’importe quoi, citation, prénom du jour), Confidentialité', async () => {
                const ids = ['sosa', 'citation', 'prenomjour', 'lune', 'corbeille', 'oujenetais', 'sanssource'];
                await p.evaluate(l => l.forEach(x => window.LCNDA_APPARENCE?.topbarSetShown?.('act_' + x, true)), ids); await sleep(300);
                for (let k = 0; k < 3; k++) for (const id of ids) { await p.evaluate(i => { const C = window.LCNDA_EXT.carres; C.byId(i)?.go(C.elOf(i), C.elOf(i)); C.closePop(false); }, id); }
                await p.evaluate(() => { const C = window.LCNDA_EXT.carres; C.byId('sosa').go(C.elOf('sosa'), C.elOf('sosa')); }); await p.waitForSelector('[data-cs-so-n]', { timeout: 5000 });
                for (const v of ['-1', '0', '2', '99999999999', 'abc', '😀', "' OR 1=1", '3']) { await p.fill('[data-cs-so-n]', v).catch(() => {}); await sleep(250); }
                await sleep(500); assert.ok(!/VALOMBRE/.test(await p.$eval('.lc-cr-pop', e => e.textContent)));
                await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
                await p.evaluate(() => { const C = window.LCNDA_EXT.carres; C.byId('citation').go(C.elOf('citation'), C.elOf('citation')); }); await sleep(1200);
                const cit = await p.$eval('.lc-cr-pop', e => e.textContent); assert.ok(!/VALOMBRE|LACOMBE|récolte/.test(cit), cit.slice(0, 200));
                await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
                await p.evaluate(() => window.LCNDA_EXT.openConfidentialite()); await p.waitForSelector('[data-vis-page]', { timeout: 15000 }); await sleep(400);
                assert.equal(await p.evaluate(() => window.__xss || 0), 0);
                assert.ok(!(await p.content()).includes(MASKED_FILE), 'la page ne reçoit jamais le nom du fichier masqué');
            });

            await t('390 px, thème sombre : corbeille, partager, confidentialité, un carré — rien ne déborde', async () => {
                const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
                await c2.route(u => !String(u).startsWith(base) && !/^(data|blob|about):/.test(String(u)), r => r.abort());
                const m = await c2.newPage(); watch(m, '390');
                await m.goto(base); await m.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.corbeille && window.LCNDA_EXT?.carres?.suite2, null, { timeout: 30000 }); await sleep(1000);
                await m.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const over = async what => { const o = await m.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(o.sw <= o.iw + 1, `${what} : ${o.sw} > ${o.iw}`); };
                await m.evaluate(() => window.LCNDA_EXT.corbeille.open()); await m.waitForSelector('[data-corb-page]', { timeout: 15000 }); await sleep(600); await over('corbeille');
                await m.evaluate(() => window.LCNDA_EXT.openPartager()); await m.waitForSelector('[data-pt-page]', { timeout: 15000 }); await sleep(300); await over('partager');
                await m.evaluate(() => window.LCNDA_EXT.openConfidentialite()); await m.waitForSelector('[data-vis-page]', { timeout: 15000 }); await sleep(400); await over('confidentialité');
                await m.evaluate(() => { window.LCNDA_APPARENCE?.topbarSetShown?.('act_sosa', true); const C = window.LCNDA_EXT.carres; C.byId('sosa').go(C.elOf('sosa'), C.elOf('sosa')); }); await m.waitForSelector('.lc-cr-pop', { timeout: 5000 }); await sleep(300);
                assert.ok(await m.evaluate(() => { const r = document.querySelector('.lc-cr-pop').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }), 'le panneau Sosa tient dans l’écran');
                assert.equal(await m.evaluate(() => window.__xss || 0), 0);
                await c2.close();
            });

            await t('aucune erreur JavaScript, aucune boîte du navigateur, aucune requête hors de 127.0.0.1', async () => {
                assert.deepEqual(errs, []); assert.deepEqual(outside.filter(u => !/\/\/tile\.openstreetmap\.org\//.test(u)), []); // les tuiles de la carte du tableau de bord : hors de cette zone (comme tests/test-carres-plus.js)
            });
            await ctx.close();
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(failed ? `\n${failed} étape(s) en échec` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
