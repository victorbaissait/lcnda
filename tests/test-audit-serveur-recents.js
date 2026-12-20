#!/usr/bin/env node
/* 🛡 Audit du serveur (PHP) des derniers ajouts : carte de voyage, diagramme tableau, scènes animées 12 et 16, cartes animées,
 * liens entre outils 3 et 4, précision des lieux et homonymes, recueil ↔ dépouillement, colis, doutes.
 * Chaque attaque reste ici comme contrôle :
 *  - entrées absurdes (tableaux à la place d'un texte, id négatifs ou énormes, NaN, 1 Mo, emoji, RTL, octet nul) : jamais d'erreur 500 ;
 *  - une lecture (GET) n'écrit rien dans la base (tables, journal, réglages) ;
 *  - écritures sans jeton CSRF refusées, et toutes refusées en mode consultation ;
 *  - jamais un vivant ni une fiche confidentielle (ni ses lieux) dans les diagrammes ; en consultation, ni événement confidentiel ;
 *  - colis : nom d'entrée piégé (../, lien), manifeste qui gonfle le travail (mêmes entrées répétées), JSON cassé ;
 *  - ↶ Annuler avec des identifiants inventés : rien d'autre n'est touché.
 *   node tests/test-audit-serveur-recents.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-srv-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
// 1 Jean (départ) · 2 Catherine SECRETTA (confidentielle) · 3 Louis LACOMBE (vivant) · 4 Pierre DURAND (enfant de 1 et 2) · 5 Marie MAZAUD
foreach ([['Jean','MAZAUD','male','deceased',0], ['Catherine','SECRETTA','female','deceased',1], ['Louis','LACOMBE','male','living',0], ['Pierre','DURAND','male','deceased',0], ['Marie','MAZAUD','female','deceased',0]] as $x) {
    $p->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute($x); }
$p->exec('UPDATE persons SET is_start=1 WHERE id=1');
$p = null; require 'lib/bootstrap.php'; $pdo = db();
foreach ([['Valombre', 49.4, 2.5, '60123'], ['Aurillac', 44.93, 2.44, '15014'], ['Privéville', 45.1111, 3.1111, ''], ['Vivantville', 46.2222, 4.2222, ''], ['Cachéville', 47.3333, 5.3333, ''], ['Saint-Martin', 48.1, 1.1, '']] as [$n, $la, $lo, $c]) {
    $pdo->prepare('INSERT INTO places(name,latitude,longitude,admin4_code,country) VALUES(?,?,?,?,?)')->execute([$n, $la, $lo, $c, 'France']); }
$pdo->exec("INSERT INTO places(name) VALUES('Saint-Martin')"); // 7 : sans position
$tag = static fn(string $g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
$pdo->exec('INSERT INTO families(partner1_id,partner2_id) VALUES(1,2)'); $pdo->exec('INSERT INTO family_children(family_id,child_id) VALUES(1,4)');
$pdo->exec('INSERT INTO families(partner1_id,partner2_id) VALUES(4,3)'); // Pierre et un conjoint vivant
$pdo->exec('INSERT INTO families(partner1_id,partner2_id) VALUES(1,5)');
// ❓ des doutes sur la fiche confidentielle et sur le vivant (titres écrits à la main, avec leur nom)
$pdo->exec("INSERT INTO hypotheses(person_id,title,status) VALUES(2,'Catherine SECRETTA est-elle née à Privéville ?','open')");
$pdo->exec("INSERT INTO hypotheses(person_id,related_person_id,title,status) VALUES(3,4,'Louis LACOMBE, gendre de Pierre ?','open')");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id,is_private) VALUES(?,?,?,?,?,?,?,?)");
foreach ([['person',1,null,'BIRT',1790,1,0], ['person',1,null,'DEAT',1850,2,0], ['person',2,null,'BIRT',1795,3,0], ['person',3,null,'BIRT',1990,4,0],
          ['person',4,null,'BIRT',1820,1,0], ['person',4,null,'RESI',1840,5,1], ['family',null,2,'MARR',1845,4,0], ['person',5,null,'BIRT',1800,6,0], ['family',null,3,'MARR',1830,2,0]] as [$s,$pp,$f,$g,$y,$pl,$pv]) {
    $ev->execute([$s, $pp, $f, $tag($g), (string) $y, $y, $pl, $pv]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const schemaState = () => php(`echo json_encode(['tables' => $pdo->query("SELECT group_concat(name) FROM (SELECT name FROM sqlite_master ORDER BY name)")->fetchColumn(), 'cols' => $pdo->query("SELECT group_concat(name) FROM pragma_table_info('places')")->fetchColumn(), 'changes' => (int) $pdo->query('SELECT count(*) FROM change_log')->fetchColumn(), 'settings' => $pdo->query("SELECT group_concat(key||'='||length(value)) FROM (SELECT key, value FROM app_settings ORDER BY key)")->fetchColumn()]);`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const errLog = [];
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', 'pipe']});
    proc.stderr.on('data', d => { const s = String(d); if (/Fatal|Uncaught|TypeError/.test(s)) errLog.push(s.slice(0, 400)); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const boot = await fetch(base + 'api.php?action=bootstrap');
    const cookie = (boot.headers.get('set-cookie') || '').split(';')[0];
    const csrf = (await boot.json()).csrf;
    const get = async (qs) => { const res = await fetch(base + 'api.php?' + qs, {headers: {cookie}}); const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {} return {status: res.status, j, txt}; };
    const post = async (action, body, o = {}) => { const res = await fetch(base + 'api.php?action=' + action + (o.qs || ''), {method: 'POST', headers: {cookie, 'content-type': o.type || 'application/json', ...(o.noCsrf ? {} : {'x-csrf-token': csrf})}, body: typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)}); const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {} return {status: res.status, j, txt}; };

    // les lectures des derniers ajouts, avec des paramètres normaux
    const READS = [
        'cx_basket', 'cx_basket&log=1&all=1', 'cx_basket&basket_id=7', 'cx_count', // 🧺 une lecture ne crée pas le panier par défaut
        'carte_voyage&what=person&ids=1,4', 'carte_voyage&what=person&ids=2,3', 'carte_voyage&what=places&person=4&gens=4', 'carte_voyage&what=places&person=1',
        'anim_cartes&what=moves&mode=both', 'anim_cartes&what=homes', 'anim_cartes&what=bar&by=occ', 'anim_cartes&what=bar&by=surname', 'anim_cartes&what=bar&by=side&root=4',
        ...['fan', 'lives', 'people', 'names', 'calendar', 'acts', 'act', 'letter', 'places', 'place', 'couple', 'stats', 'life'].map(w => 'as12_data&what=' + w), 'as12_ver',
        'as12_data&what=place&id=5', 'as12_data&what=life&id=2', 'as12_data&what=couple&family=2', 'as12_data&what=names&surname=SECRETTA',
        ...['voyage', 'cortege', 'village', 'naissance', 'timemachine', 'preuve', 'album', 'groupphoto', 'postcard', 'voix', 'adn', 'tree3d', 'credits', 'recherche', 'musee', 'recensement', 'prenoms', 'blason', 'soldat',
            'succession', 'mosaique', 'mariage', 'veillee', 'prenomtransmis', 'valise', 'trouvailles', 'mur', 'fairepart', 'livre'].map(k => 'as16_data&kind=' + k + '&pid=4'),
        ...['albums', 'cases', 'postcards', 'audios', 'groupphotos', 'photos', 'census', 'successions', 'marriages', 'museums', 'soldiers', 'places', 'walls', 'cousinades'].map(w => 'as16_pick&what=' + w),
        ...['spiral', 'sr', 'sf', 'vt', 'dates', 'kpis'].map(w => 'diagram_tableau&what=' + w),
        'lieux_precision&ids=1,2,3', 'lieux_precision&id=1', 'lieux_precision&unplaced=1&q=Saint-Martin', 'lieux_homonymes&name=Saint-Martin&person_id=4', 'lieux_homonymes&name=Saint-Martin&place_id=5', 'lieux_homonymes&name=Saint-Martin&event_id=6',
        'lio2_info&items=' + encodeURIComponent('person:1,person:2,person:3,person:4,place:1,place:4,place:5'),
        'compl&op=doutes', 'compl&op=doutes_person&person=4',
        'colis_state', 'colis_carnet', 'colis_from&colis_id=0123456789abcdef0123456789abcdef', 'colis_find_person&name=Catherine%20SECRETTA',
        'rcdp_digests', 'rcdp_cards', 'rcdp_rcards', 'rcdp_recueil&id=1', 'rcdp_digest&id=1', 'rcdp_village&name=Valombre', 'rcdp_suggest&id=1', 'rcdp_checks&id=1', 'rcdp_streets&name=Valombre', 'rcdp_csv&id=1',
        'rcdp_dpages&id=1', 'rcdp_rpage&page_id=1', 'rcdp_sbs&id=1', 'rcdp_refdiff&recueil_id=1', 'rcdp_insights&recueil_id=1', 'rcdp_review&recueil_id=1', 'rcdp_compare&a=1&b=2', 'rcdp_sheet&id=1', 'rcdp_search&recueil_id=1&q=a',
        'rcdp_colis_people&id=1', 'rcdp_colis_export&id=1', 'rcdp_cite_preview&id=1', 'colis_items&src=album:1', 'colis_reply&colis_id=0123456789abcdef0123456789abcdef', 'colis_inbox',
        'lio2_search&q=a', 'lio2_graves&person=1', 'lio2_tx_cites&id=1', 'etq_types', 'etq_items&type=person', 'etq_get&type=person&id=3', 'corbeille_list', 'museum_houses', 'museum_house_preview&house=1', 'parishes',
        'saint_of_day&month=1&day=1', 'carres_suite', 'carre_taches', 'temps_enquetes', 'museum_houses', 'website_chart_data',
    ];
    // les entrées absurdes : chaque paramètre connu reçoit chacune
    const JUNK = ['-1', '0', '99999999999999999999', 'NaN', '1e308', '%00', encodeURIComponent('é🙂\u202Eabc'), encodeURIComponent("1' OR '1'='1"), encodeURIComponent('../../etc/passwd'), 'x'.repeat(5000)];
    const PARAMS = ['ids', 'id', 'person', 'gens', 'what', 'mode', 'by', 'root', 'surname', 'family', 'media', 'act', 'kind', 'pid', 'pids', 'side', 'name', 'q', 'unplaced', 'event_id', 'person_id', 'place_id', 'family_id', 'year', 'items', 'op', 'colis_id', 'key', 'page', 'recueil_id', 'preset', 'fp', 'sex', 'order', 'dates', 'month', 'day'];
    const badStatus = [];
    const NAMES = [/SECRETTA/, /LACOMBE/]; // la fiche confidentielle, le vivant
    const PLACES = [/Priv(é|\\u00e9)ville/, /Vivantville/, /45\.111/, /46\.222/]; // leurs lieux, leurs positions
    const ECHO = ['as12_data&what=names&surname=SECRETTA', 'as12_data&what=place&id=5']; // le nom demandé est seulement redit (aucune forme trouvée) ; un lieu demandé par son numéro
    const LISTS = ['as12_data&what=places', 'as16_pick&what=places']; // la liste des lieux de la base (comme l'onglet Lieux), sans personne
    const PRIVATE_EVENT = [/Cach(é|\\u00e9)ville/, /47\.333/]; // l'événement confidentiel de Pierre : caché en consultation

    try {
        await t('une lecture (GET) des nouvelles routes n’écrit rien, même avec des paramètres absurdes, et ne plante jamais (pas de 500)', async () => {
            const before = schemaState();
            for (const q of READS) {
                const x = await get('action=' + q);
                if (x.status >= 500 || x.j === null) badStatus.push(`${q} → ${x.status} ${x.txt.slice(0, 160)}`);
            }
            // chaque paramètre connu reçoit une valeur absurde (tournante) puis un tableau ; une fois par route (action + sorte)
            const urls = [], done = new Set();
            for (const q of READS) {
                const [action] = q.split('&');
                const fixed = q.split('&').slice(1).filter(s => /^(what|kind|op)=/.test(s)).join('&');
                if (done.has(action + fixed)) continue; done.add(action + fixed);
                PARAMS.forEach((p, i) => {
                    urls.push(`action=${action}${fixed ? '&' + fixed : ''}&${p}=${JUNK[(i + urls.length) % JUNK.length]}`);
                    urls.push(`action=${action}${fixed ? '&' + fixed : ''}&${p}[]=1&${p}[a][b]=2`);
                });
            }
            for (let i = 0; i < urls.length; i += 4) {
                await Promise.all(urls.slice(i, i + 4).map(async u => { const x = await get(u); if (x.status >= 500 || x.j === null) badStatus.push(`${u.slice(0, 120)} → ${x.status} ${x.txt.slice(0, 160)}`); }));
            }
            assert.deepStrictEqual(badStatus, [], 'erreurs serveur :\n' + badStatus.slice(0, 40).join('\n'));
            assert.deepStrictEqual(schemaState(), before, 'une lecture a écrit dans la base');
        });

        await t('diagrammes et cartes : jamais une personne vivante ni une fiche confidentielle, ni leurs lieux', async () => {
            const leaks = [];
            for (const q of READS.filter(q => /^(carte_voyage|anim_cartes|as12_data|as16_data|as16_pick|diagram_tableau)/.test(q))) {
                const x = await get('action=' + q);
                // « as12 places » : la liste des lieux placés de la base (comme l'onglet Lieux), sans personne
                for (const bad of ECHO.includes(q) ? [] : LISTS.includes(q) ? NAMES : NAMES.concat(PLACES)) if (bad.test(x.txt)) leaks.push(`${q} : ${bad}`);
            }
            assert.deepStrictEqual(leaks, [], leaks.join("\n"));
        });

        // les écritures des derniers ajouts (et des corps piégés)
        const WRITES = {
            lieux_precision_set: {id: 1, level: 'hameau'}, lieux_precision_place: {id: 7, lat: 48.2, lon: 1.2}, lieux_precision_undo: {items: [{id: 1, level: ''}]},
            lio2_doubt_request: {key: 'hypothese:1', title: 'Un doute'}, lio2_redo: {key: 'note:1', title: 'Refaire'}, lio2_undo: {undo_id: 1},
            colis_build: {items: []}, colis_recv_begin: {size: 10}, colis_import: {colis_id: '0123456789abcdef0123456789abcdef'}, colis_undo: {log_id: 1}, colis_remove_all: {colis_id: '0123456789abcdef0123456789abcdef'},
            colis_inbox_set: {dir: '/etc'}, colis_inbox_open: {name: '../../x.lcnda-colis'}, colis_extra_done: {log_id: 1},
            rcdp_meta: {archive_digest_id: 1}, rcdp_hh_fiches: {id: 1}, rcdp_cite: {id: 1}, rcdp_colis_import: {data: {format: 'lcnda-depouillement', digest: {}}}, rcdp_colis_undo: {id: 1},
            rcdp_link: {}, rcdp_undo: {}, rcdp_tx: {}, rcdp_person_link: {}, rcdp_refsync: {},
            etq_set: {type: 'person', id: 1, labels: []}, corbeille_restore: {}, carre_taches_write: {op: 'migrate', items: []},
            compl_write: {op: 'doute_vu', key: 'hypothese:1', fp: 'x', title: 'x'}, museum_house_undo: {undo: 1},
        };
        const POISON = [null, 7, -1, 1e308, 'NaN', [], {}, ['a', ['b']], {a: {b: {c: {}}}}, 'x'.repeat(1 << 20), 'é🙂\u202Eabc\u0000z', "1' OR 1=1 --", '../../etc/passwd', '<img src=x onerror=alert(1)>'];

        await t('écritures des nouvelles routes : sans jeton CSRF → refusées, rien n’est écrit', async () => {
            const before = schemaState();
            for (const [a, body] of Object.entries(WRITES)) { const x = await post(a, body, {noCsrf: true}); assert.equal(x.status, 419, a + ' sans jeton : ' + x.status); }
            assert.deepStrictEqual(schemaState(), before);
        });

        await t('écritures des nouvelles routes : corps absurdes (tableaux, nombres, 1 Mo, octet nul, JSON cassé) → jamais d’erreur 500', async () => {
            const bad = [];
            for (const [a, body] of Object.entries(WRITES)) {
                for (const k of Object.keys(body).concat(['id', 'items', 'key'])) {
                    for (const v of POISON) {
                        const x = await post(a, {...body, [k]: v});
                        if (x.status >= 500 || x.j === null) bad.push(`${a} ${k}=${JSON.stringify(v).slice(0, 30)} → ${x.status} ${x.txt.slice(0, 200)}`);
                    }
                }
                for (const raw of ['{', '[1,2]', '"x"', 'null', '{"a":' + '['.repeat(600) + ']'.repeat(600) + '}']) {
                    const x = await post(a, raw);
                    if (x.status >= 500 || x.j === null) bad.push(`${a} corps ${raw.slice(0, 20)} → ${x.status} ${x.txt.slice(0, 200)}`);
                }
            }
            assert.deepStrictEqual(bad, [], bad.slice(0, 40).join('\n'));
        });

        await t('as12 « deux familles » : le nom de famille d’un vivant ou d’une fiche confidentielle n’est jamais envoyé', async () => {
            const a = (await get('action=as12_data&what=couple&family=1')).j, b = (await get('action=as12_data&what=couple&family=2')).j;
            assert.deepStrictEqual(a.surnames, ['MAZAUD', '']); assert.deepStrictEqual(b.surnames, ['DURAND', '']);
        });

        // 📦 colis piégés : fabriqués ici (ZipArchive), envoyés comme une vraie part (colis_recv_begin / chunk / open)
        const zipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-zip-'));
        const makeZip = (name, code) => { const f = path.join(zipDir, name); const x = spawnSync(phpPath, ['-r', String.raw`
$f = $argv[1]; $id = str_repeat('ab', 16); $big = str_repeat('A', 1048576); $sha = hash('sha256', $big);
$g = ['format' => 'lcnda-colis-global', 'id' => $id, 'files' => ['m1' => ['ext' => 'txt', 'size' => strlen($big), 'sha256' => $sha]], 'persons' => [], 'groups' => [['key' => 'g1', 'kind' => 'text', 'files' => ['m1'], 'data' => ['name' => 'x']]]];
$m = ['format' => 'lcnda-colis', 'version' => 1, 'id' => $id, 'part' => 1, 'parts' => 1, 'parts_digest' => ['x'], 'entries' => [['path' => 'f/m1.txt', 'f' => 'm1', 'k' => 0, 'size' => strlen($big), 'sha256' => $sha]], 'thumbs' => [], 'global_sha' => ''];
$files = ['f/m1.txt' => $big];
` + code + String.raw`
$z = new ZipArchive(); $z->open($f, ZipArchive::CREATE | ZipArchive::OVERWRITE);
$gj = is_string($g) ? $g : json_encode($g); $z->addFromString('colis-global.json', $gj);
if (is_array($m)) { $m['global_sha'] = $m['global_sha'] === '' ? hash('sha256', $gj) : $m['global_sha']; }
$z->addFromString('colis.json', is_string($m) ? $m : json_encode($m));
foreach ($files as $n => $b) { $z->addFromString($n, $b); $z->setCompressionName($n, ZipArchive::CM_STORE); }
$z->close();`, f], {encoding: 'utf8'}); if (x.status !== 0) throw new Error(x.stderr); return f; };
        const sendPart = async file => {
            const buf = fs.readFileSync(file);
            const b = await post('colis_recv_begin', {size: buf.length}); assert.equal(b.status, 200, b.txt);
            const up = b.j.result.up;
            const c = await post('colis_recv_chunk', buf, {qs: `&up=${up}&off=0`, type: 'application/octet-stream'}); assert.equal(c.status, 200, c.txt);
            const t0 = Date.now(); const o = await post('colis_recv_open', {up}); return {...o, ms: Date.now() - t0};
        };
        await t('📦 colis : un manifeste qui répète la même entrée (pour faire hacher des gigaoctets) est refusé tout de suite', async () => {
            const f = makeZip('repete.lcnda-colis', String.raw`$m['entries'] = array_fill(0, 3000, $m['entries'][0]);`);
            const o = await sendPart(f);
            assert.ok(o.ms < 4000, 'trop long : ' + o.ms + ' ms');
            assert.ok(o.status === 422 || o.j?.result?.damaged, o.status + ' ' + o.txt.slice(0, 200));
        });
        await t('📦 colis : entrées qui ne sont pas des objets, nombres à la place des listes, JSON cassé → refus propre (jamais 500)', async () => {
            for (const [n, code] of [['chaine', String.raw`$m['entries'] = ['abc', 7, null];`], ['thumbs', String.raw`$m['thumbs'] = ['abc'];`], ['digest', String.raw`$m['parts_digest'] = [['x']];`],
                ['casse', String.raw`$m = '{"format":"lcnda-colis",';`], ['global-casse', String.raw`$g = '[[[[';`], ['files-chaine', String.raw`$g['files'] = 'm1';`], ['persons', String.raw`$g['persons'] = ['p1' => 'x', 'p2' => ['first' => ['a'], 'birth' => 'x']];`],
                ['groups', String.raw`$g['groups'] = ['x', ['key' => ['a'], 'kind' => ['b'], 'files' => 'm1']];`], ['groupe-extra', String.raw`$g['groups'] = [['key' => 'g1', 'kind' => 'extra', 'files' => 'm1', 'icon' => ['a'], 'title' => ['b']]];`],
                ['groupe-album', String.raw`$g['groups'] = [['key' => 'g1', 'kind' => 'album', 'files' => ['m1', ['m2']], 'data' => ['items' => 'x', 'per_page' => [4]]]];`], ['slip', String.raw`$files['../../evil.txt'] = 'x';`], ['nul', String.raw`$files["f/m1.txt\0.php"] = 'x';`]]) {
                const o = await sendPart(makeZip(n + '.lcnda-colis', code));
                assert.ok(o.status < 500 && o.j, n + ' : ' + o.status + ' ' + o.txt.slice(0, 200));
                if (o.j?.result?.colis_id) {
                    for (const [a, body] of [['colis_recv_preview', {colis_id: o.j.result.colis_id}], ['colis_import', {colis_id: o.j.result.colis_id, keep: ['g1', 'x'], persons: {p2: 'new', p1: 'link:2'}}]]) {
                        const x = await post(a, body); assert.ok(x.status < 500 && x.j, `${n} ${a} : ${x.status} ${x.txt.slice(0, 200)}`);
                    }
                    const v = await get('action=colis_view&colis_id=' + o.j.result.colis_id + '&f=m1'); assert.ok(v.status < 500, n + ' colis_view : ' + v.status);
                }
            }
            assert.ok(!fs.existsSync(path.join(tmp, 'evil.txt')) && !fs.existsSync(path.join(tmp, '..', 'evil.txt')), 'rien hors du dossier');
        });
        await t('📦 colis : dossier qui reçoit tout seul : nom piégé (../, octet nul, caché) → refus propre, rien hors du dossier', async () => {
            const inbox = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-inbox-'));
            fs.copyFileSync(makeZip('ok.lcnda-colis', ''), path.join(inbox, 'ok.lcnda-colis'));
            const set = await post('colis_inbox_set', {dir: inbox, enabled: true}); assert.equal(set.status, 200, set.txt.slice(0, 200));
            for (const name of ['../../evil.lcnda-colis', 'ok.lcnda-colis\u0000.txt', 'x\u0000.lcnda-colis', '.ok.lcnda-colis', '/etc/passwd', ['a'], {a: 1}]) {
                const x = await post('colis_inbox_open', {name}); assert.ok(x.status === 422, JSON.stringify(name) + ' : ' + x.status + ' ' + x.txt.slice(0, 160));
            }
            await post('colis_inbox_set', {dir: '', enabled: false});
        });
        await t('📦 colis : ↶ Annuler et 🧹 avec des numéros inventés ne touchent à rien', async () => {
            const before = php(`echo json_encode([(int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn(), (int) $pdo->query('SELECT count(*) FROM media')->fetchColumn()]);`);
            for (const body of [{log_id: 999999}, {log_id: -1}, {log_id: [1]}, {log_id: '999999 OR 1=1'}]) { const x = await post('colis_undo', body); assert.ok(x.status === 422 || x.status === 200 && !x.j?.result?.undone, JSON.stringify(body) + ' ' + x.status + ' ' + x.txt.slice(0, 160)); }
            for (const cid of ['../../etc', 'ABCDEF', 'f'.repeat(32)]) { const x = await post('colis_remove_all', {colis_id: cid}); assert.ok(x.status === 422, cid + ' ' + x.status + ' ' + x.txt.slice(0, 160)); }
            assert.deepStrictEqual(php(`echo json_encode([(int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn(), (int) $pdo->query('SELECT count(*) FROM media')->fetchColumn()]);`), before);
        });

        // 🔒 mode consultation (comme un invité du réseau) : toutes les écritures refusées ; ni vivant, ni confidentiel, ni événement confidentiel
        php(`file_put_contents(kiosk_path(), json_encode(['hash' => password_hash('abcd1234', PASSWORD_DEFAULT), 'since' => date('c')])); echo 1;`);
        await t('consultation : chaque écriture des nouvelles routes est refusée, rien n’est écrit', async () => {
            const before = schemaState();
            for (const [a, body] of Object.entries(WRITES)) { const x = await post(a, body); assert.ok([403, 423].includes(x.status), a + ' en consultation : ' + x.status + ' ' + x.txt.slice(0, 120)); }
            assert.deepStrictEqual(schemaState(), before);
        });
        await t('consultation : ni vivant, ni fiche confidentielle, ni lieu d’un événement confidentiel (diagrammes, liens, doutes, lieux, colis)', async () => {
            const leaks = [];
            const more = ['carte_voyage&what=person&ids=4', 'as12_data&what=life&id=4', 'as16_data&kind=voyage&pid=4', 'as16_data&kind=valise&pid=4', 'lieux_homonymes&name=Saint-Martin&person_id=4',
                'lieux_homonymes&name=Saint-Martin&person_id=3', 'lieux_homonymes&name=Saint-Martin&event_id=6', 'lio2_info&items=' + encodeURIComponent('person:2,person:3,person:4,place:3,place:4,place:5'),
                'compl&op=doutes', 'compl&op=doutes_person&person=2', 'colis_carnet', 'colis_find_person&name=Louis%20LACOMBE', 'colis_find_person&name=Catherine%20SECRETTA', 'rcdp_village&name=Valombre'];
            for (const q of READS.concat(more)) {
                const x = await get('action=' + q);
                const pats = ECHO.includes(q) ? [] : LISTS.includes(q) || /^lio2_info|^compl|^colis|^rcdp|^lieux_precision/.test(q) ? NAMES : NAMES.concat(PLACES, PRIVATE_EVENT);
                for (const bad of pats) if (bad.test(x.txt)) leaks.push(`${q} : ${bad}`);
            }
            assert.deepStrictEqual(leaks, [], leaks.join("\n"));
        });
        php(`@unlink(kiosk_path()); echo 1;`);
        console.log(errLog.join('\n'));
    } finally {
        proc.kill();
        if (fails) process.exitCode = 1;
        console.log(fails ? `${fails} échec(s)` : 'tout est bon');
    }
})();
