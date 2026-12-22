'use strict';
/**
 * 🧹 Les petites choses notées mais pas encore faites (serveur seulement, sans navigateur) :
 *     node tests/test-correctifs-attente.js
 *  1. 🔒 Vie privée des diagrammes : en consultation (kiosque) et sur un appareil invité du réseau, aucune personne vivante ni
 *     fiche confidentielle n’est nommée par diagram_genea, diagram_more, diagram_famille, diagram_vie, diagram_numbers,
 *     diagram_cartes2, diagram_lot_c (même avec ?vivants=1) ; chez le propriétaire, masquées au départ, la vivante montrée
 *     seulement avec ?vivants=1, la confidentielle jamais.
 *  2. « 1 personne », pas « 1 personnes » : l’accord du français dans t() (navigateur) et i18n_t() (serveur).
 *  3. Allemand : les boutons voisins qui portaient le même mot ont chacun le leur.
 *  4. Une lecture n’écrit rien : GET cousinade (liste) et suivi (vue d’ensemble, plus_*), dessins, maisons, diaporamas, PDF, scanner, cotes, branches isolées, réseau sur une base sans leurs tables →
 *     réponse vide normale, aucune table créée, fichier de la base identique.
 */
process.env.GENEALOGY_SKIP_REFERENCE = '1';
const GATE = 'porte-essai-correctifs-attente';
process.env.GENEALOGY_GATE_SECRET = GATE;
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const php = findPhp([devBundledPhp()]) || 'php';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-correctifs-'));
const procs = [];
process.on('exit', () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM'); } catch (_) { /* déjà arrêté */ } } try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ } });
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE });
const phpIn = (dir, code) => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; ${code}`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
async function server(dir, extraEnv = {}) {
    const port = await freePort();
    const proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: { ...envFor(dir), ...extraEnv }, stdio: 'ignore', detached: true });
    procs.push(proc);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 200; i++) { try { await fetch(base + 'robots.txt'); break; } catch (_) { await sleep(100); } }
    let cookie = ''; const html = await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async (q, headers = {}) => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), { headers: { cookie, ...headers } }); return { status: r.status, body: await r.text() }; };
    const csrfM = html.match(/window\.INSTALL_CSRF = ("[^"]*")/); const csrf = csrfM ? JSON.parse(csrfM[1]) : '';
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.text() }; };
    return { base, get, post, stop: async () => { try { process.kill(-proc.pid, 'SIGTERM'); } catch (_) { /* déjà arrêté */ } procs.splice(procs.indexOf(proc), 1); await sleep(300); } };
}

// la petite famille (fictive) : MAZAUD, LACOMBE, DURAND morts ; Zoé et Ilan VALOMBRE vivants ; « Notaire VALOMBRE » confidentiel
const SEED = String.raw`$pdo = db();
$tag = static function (string $t) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$B = $tag('BIRT'); $D = $tag('DEAT'); $M = $tag('MARR');
$pdo->exec("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES('Tulle','Corrèze','Nouvelle-Aquitaine','France',45.27,1.77),('Brive','Corrèze','Nouvelle-Aquitaine','France',45.16,1.53),('Ussel','Corrèze','Nouvelle-Aquitaine','France',45.55,2.31)");
$P = static function (string $f, string $l, string $g, string $st, int $priv, string $job) use ($pdo): int { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private,occupation) VALUES(?,?,?,?,?,?)')->execute([$f, $l, $g, $st, $priv, $job]); return (int) $pdo->lastInsertId(); };
$E = static function (int $p, int $t, int $y, int $pl) use ($pdo): int { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $t, (string) $y, $y, sprintf('%04d-03-12', $y), $pl]); return (int) $pdo->lastInsertId(); };
$F = static function (int $a, int $b, array $kids, int $y, int $pl) use ($pdo, $M): int { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $M, (string) $y, $y, sprintf('%04d-06-20', $y), $pl]); return $f; };
$pierre = $P('Pierre', 'MAZAUD', 'male', 'deceased', 0, 'laboureur'); $E($pierre, $B, 1850, 1); $E($pierre, $D, 1920, 1);
$louise = $P('Louise', 'LACOMBE', 'female', 'deceased', 0, 'couturière'); $E($louise, $B, 1854, 2); $E($louise, $D, 1925, 2);
$henri = $P('Henri', 'MAZAUD', 'male', 'deceased', 0, 'meunier'); $E($henri, $B, 1880, 1); $E($henri, $D, 1950, 3);
$marie = $P('Marie', 'DURAND', 'female', 'deceased', 0, 'fermière'); $E($marie, $B, 1883, 3); $E($marie, $D, 1960, 3);
$F($pierre, $louise, [$henri], 1878, 1);
$jules = $P('Jules', 'MAZAUD', 'male', 'deceased', 0, 'instituteur'); $E($jules, $B, 1905, 1); $dj = $E($jules, $D, 1980, 2);
$notaire = $P('Notaire', 'VALOMBRE', 'male', 'deceased', 1, 'clerc'); $E($notaire, $B, 1908, 1); $E($notaire, $D, 1990, 2);
$F($henri, $marie, [$jules, $notaire], 1903, 3);
$anne = $P('Anne', 'DURAND', 'female', 'deceased', 0, 'infirmière'); $E($anne, $B, 1910, 2); $E($anne, $D, 1995, 2);
$zoe = $P('Zoé', 'VALOMBRE', 'female', 'living', 0, 'dessinatrice'); $E($zoe, $B, 1950, 2);
$ilan = $P('Ilan', 'VALOMBRE', 'male', 'living', 0, 'pilote'); $E($ilan, $B, 1952, 3);
$F($jules, $anne, [$zoe, $ilan], 1948, 2);
$paul = $P('Paul', 'LACOMBE', 'male', 'deceased', 0, 'menuisier'); $E($paul, $B, 1947, 1); $E($paul, $D, 2001, 1);
$F($paul, $zoe, [], 1972, 1);
$pdo->exec("CREATE TABLE IF NOT EXISTS event_witnesses (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id INTEGER NOT NULL, person_id INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->prepare("INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,'témoin'),(?,?,'témoin')")->execute([$dj, $zoe, $dj, $notaire]);
$pdo->exec('UPDATE persons SET is_start=0'); $pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $zoe);
echo json_encode(compact('pierre', 'louise', 'henri', 'marie', 'jules', 'notaire', 'anne', 'zoe', 'ilan', 'paul'));`;

// (les métiers comptés en bloc, « 1 dessinatrice », ne nomment personne : on cherche les noms)
const PRIVATE = /Notaire/, SECRET = /Zoé|Ilan|VALOMBRE|Notaire/;
const LAN = { 'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette' };

(async () => {
    /* ═════ 1. 🔒 les diagrammes ═════ */
    const dir = path.join(tmp, 'famille'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    phpIn(dir, 'init_empty_database(); echo "ok";');
    const I = JSON.parse(phpIn(dir, SEED));
    const kioskFile = phpIn(dir, 'echo kiosk_path();'), kioskHash = phpIn(dir, `echo password_hash('mot-de-passe-essai', PASSWORD_DEFAULT);`);
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({ hash: kioskHash, since: '2026-12-20' })); else fs.rmSync(kioskFile, { force: true }); };
    const ALL = Object.values(I).join(','), Z = I.zoe, J = I.jules, P0 = I.pierre;
    const REQ = [
        ['diagram_genea', { what: 'fan', root: Z, gens: 5 }], ['diagram_genea', { what: 'fan', root: J, gens: 5 }], ['diagram_genea', { what: 'desc', root: P0, gens: 5 }],
        ['diagram_genea', { what: 'witness', root: J, depth: 2, all: '1' }], ['diagram_genea', { what: 'marriages' }], ['diagram_genea', { what: 'implexe', root: Z }],
        ['diagram_genea', { what: 'lives', scope: 'all', root: P0 }], ['diagram_genea', { what: 'events', types: 'birth,death,marriage', scope: 'all', root: P0 }],
        ['diagram_genea', { what: 'dates', types: 'birth', scope: 'all', root: P0 }],
        ['diagram_more', { what: 'siblings', person: J }], ['diagram_more', { what: 'siblings', person: J, mode: 'children' }], ['diagram_more', { what: 'kinship', ids: ALL }],
        ['diagram_more', { what: 'cousins', ids: ALL, root: Z, gens: 3 }], ['diagram_more', { what: 'accordion', root: J, up: 3 }], ['diagram_more', { what: 'surnames', root: Z, gens: 8 }],
        ['diagram_more', { what: 'crises' }], ['diagram_more', { what: 'alive' }], ['diagram_more', { what: 'chord' }],
        ['diagram_famille', { what: 'overlap', root: J, up: 3, down: 3 }], ['diagram_famille', { what: 'radius' }], ['diagram_famille', { what: 'implexe', root: Z }],
        ['diagram_famille', { what: 'spacing', mode: 'all' }], ['diagram_famille', { what: 'places', ids: ALL, root: Z, gens: 3 }], ['diagram_famille', { what: 'occflow', chain: 'male', gens: 4, root: Z }],
        ...['infant', 'siblings', 'widow', 'duration', 'parentage', 'agegap', 'cradle', 'proof', 'prenup', 'seasons'].map(w => ['diagram_vie', { what: w, root: Z }]),
        ...['birth_years', 'ages_death', 'ages_marriage', 'couples', 'firstnames', 'occupations', 'living', 'counters', 'sosa'].map(w => ['diagram_numbers', { what: w }]),
        ['diagram_cartes2', { what: 'people', ids: ALL }], ['diagram_cartes2', { what: 'points' }], ['diagram_cartes2', { what: 'story', id: Z }], ['diagram_cartes2', { what: 'story', person: Z }],
        ['diagram_cartes2', { what: 'godnames' }],
        ['diagram_lot_c', { what: 'census' }], ['diagram_lot_c', { what: 'proofs' }], ['diagram_lot_c', { what: 'proof', id: Z }], ['diagram_lot_c', { what: 'proof', id: I.notaire }],
        ['diagram_lot_c', { what: 'star', root: Z }],
    ];
    const srv = await server(dir);
    const run = async (extra, headers) => { const out = []; for (const [action, q] of REQ) { const r = await srv.get({ action, ...q, ...extra }, headers); out.push({ key: `${action}:${q.what}${q.root === Z || q.id === Z || q.person === Z ? '(Zoé)' : ''}`, ...r }); } return out; };
    try {
        await t('propriétaire, ?vivants=1 : la famille est bien là (Zoé nommée quelque part, les morts nommés) — le contrôle des essais suivants', async () => {
            const out = await run({ vivants: '1' }, {});
            assert.ok(out.filter(r => r.status === 200).length >= REQ.length - 6, out.filter(r => r.status !== 200).map(r => `${r.key} ${r.status} ${r.body.slice(0, 120)}`).join('\n'));
            assert.ok(out.some(r => /Zoé/.test(r.body)), 'Zoé nommée chez le propriétaire qui l’a choisi');
            assert.ok(out.some(r => /MAZAUD/.test(r.body)), 'les morts nommés');
            const leak = out.filter(r => PRIVATE.test(r.body)).map(r => r.key);
            assert.deepEqual(leak, [], 'la fiche confidentielle jamais nommée');
        });
        await t('propriétaire, au départ (sans ?vivants) : ni vivant ni confidentiel nommé', async () => {
            const out = await run({}, {});
            assert.deepEqual(out.filter(r => SECRET.test(r.body)).map(r => r.key), []);
            assert.ok(out.some(r => /MAZAUD/.test(r.body)));
        });
        for (const [who, headers, wrap] of [
            ['consultation (kiosque)', {}, async fn => { kioskOn(true); try { await fn(); } finally { kioskOn(false); } }],
            ['appareil invité du réseau', LAN, async fn => fn()],
        ]) {
            await t(`${who}, même avec ?vivants=1 : aucune personne vivante ni fiche confidentielle nommée (${REQ.length} demandes)`, async () => wrap(async () => {
                for (const extra of [{}, { vivants: '1' }]) {
                    const out = await run(extra, headers);
                    assert.deepEqual(out.filter(r => SECRET.test(r.body)).map(r => `${r.key}${extra.vivants ? ' ?vivants=1' : ''} : ${(r.body.match(SECRET) || [])[0]}`), []);
                    assert.ok(out.filter(r => r.status === 200).length >= REQ.length - 6, 'les réponses arrivent');
                    assert.ok(out.some(r => /MAZAUD/.test(r.body)), 'les morts restent nommés');
                }
            }));
        }
        await t('les ids sont gardés (un clic ouvre toujours la fiche), le nom remplacé par « Personne vivante »', async () => {
            kioskOn(true);
            try {
                const r = await srv.get({ action: 'diagram_genea', what: 'fan', root: J, gens: 5 });
                assert.equal(r.status, 200, r.body);
                assert.doesNotMatch(r.body, SECRET); assert.doesNotMatch(r.body, /Personne #\d/);
                const d = await srv.get({ action: 'diagram_genea', what: 'desc', root: P0, gens: 5 });
                assert.match(d.body, /Personne vivante/); assert.match(d.body, /Fiche confidentielle/); assert.doesNotMatch(d.body, SECRET);
            } finally { kioskOn(false); }
        });
    } finally { await srv.stop(); }

    /* ═════ 2. « 1 personne » ═════ */
    await t('t() en français : « 1 personne », « 0 personnes », « 2 personnes », mots accordés ; nombre écrit « 1 234 » reste au pluriel', async () => {
        const I18N = require('../assets/js/app-i18n.js');
        const T = I18N.t;
        assert.equal(T('{n} personnes', { n: 1 }), '1 personne');
        assert.equal(T('{n} personnes', { n: 0 }), '0 personnes', 'zéro : comme l’app l’écrit ailleurs (tests/test-chargement-perf.js)');
        assert.equal(T('{n} personnes', { n: 2 }), '2 personnes');
        assert.equal(T('{n} personnes', { n: '1 234' }), '1 234 personnes');
        assert.equal(T('{n} personnes vivantes ou confidentielles', { n: 1 }), '1 personne vivante ou confidentielle');
        assert.equal(T('{n} enfants', { n: 1 }), '1 enfant');
        assert.equal(T('{a} ancêtres sur {b}', { a: 1, b: 4 }), '1 ancêtre sur 4');
        assert.equal(T('{n} lieux et {k} liens', { n: 1, k: 3 }), '1 lieu et 3 liens');
        assert.equal(T('{n} photos n’ont pas encore d’empreinte.', { n: 1 }), '1 photo n’a pas encore d’empreinte.');
        assert.equal(T('{n} mois', { n: 1 }), '1 mois', 'un mot invariable ne bouge pas');
        assert.equal(T('il y a {n} personnes', {}), 'il y a {n} personnes', 'sans valeur : rien ne bouge');
        assert.equal(T('{n} fiches seules, reliées à personne', { n: 1 }), '1 fiche seule, reliée à personne', 'l’accord passe la virgule (adjectif, participe)');
        assert.equal(T('{n} fiches seules, reliées à personne', { n: 2 }), '2 fiches seules, reliées à personne');
        assert.equal(T('{n} fiches trouvées, sont-elles à toi ?', { n: 1 }), '1 fiche trouvée, sont-elles à toi ?', 'après une virgule, jamais un verbe');
        assert.equal(typeof I18N.frAgree, 'function');
    });
    await t('i18n_t() côté serveur : la même règle', async () => {
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/i18n.php'; echo json_encode([i18n_t('{n} personnes', ['n' => 1]), i18n_t('{n} personnes', ['n' => 3]), i18n_t('👤 {n} personnes des photos (nom, dates, lieux).', ['n' => 1]), i18n_t('{n} personnes vivantes sont là', ['n' => '1']), i18n_t('{n} fiches seules, reliées à personne', ['n' => 1])], JSON_UNESCAPED_UNICODE);`], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr);
        assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), ['1 personne', '3 personnes', '👤 1 personne des photos (nom, dates, lieux).', '1 personne vivante est là', '1 fiche seule, reliée à personne']);
    });

    /* ═════ 3. Allemand ═════ */
    await t('allemand : les boutons voisins ont chacun leur mot', async () => {
        const de = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/de.json'), 'utf8'));
        for (const [a, b] of [['histoire|Bataille', 'Guerre'], ['Nombre de pages', 'Numéro de la page'], ['∑ Nombre de pages', 'Numéro de la page'], ['Épreuve', 'Discipline'], ['Purger', 'Supprimer'], ['🧽 Effacer', 'Supprimer']]) {
            assert.ok(de[a] && de[b], `${a} / ${b} traduits`);
            assert.notEqual(de[a].replace(/^\W+/u, ''), de[b].replace(/^\W+/u, ''), `${a} ≠ ${b} : ${de[a]}`);
        }
        assert.equal(de['histoire|Bataille'], 'Schlacht');
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-histoire-autour.js'), 'utf8'), /T\('Bataille', \{ctx: 'histoire'\}\)/);
    });

    /* ═════ 4. une lecture n’écrit rien ═════ */
    await t('GET cousinade (liste, une cousinade) et suivi (vue d’ensemble, plus_*), dessins, maisons, diaporamas, PDF, scanner, cotes, branches isolées, réseau sur une base sans leurs tables : réponse vide, aucune table créée, base identique', async () => {
        const d2 = path.join(tmp, 'lecture'); fs.mkdirSync(path.join(d2, 'media'), { recursive: true });
        phpIn(d2, `init_empty_database(); $p = db(); foreach (['cousinade%', 'cousinades%', 'suivi%', 'animal%', 'standalone_reminders'] as $like) { foreach ($p->query("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE " . $p->quote($like))->fetchAll(PDO::FETCH_COLUMN) as $tb) { $p->exec('DROP TABLE IF EXISTS "' . $tb . '"'); } } $p->exec('PRAGMA wal_checkpoint(TRUNCATE)'); echo 'ok';`);
        const schema = () => JSON.parse(spawnSync(php, ['-r', `$p=new PDO('sqlite:file:'.getenv('DB').'?mode=ro',null,null,[PDO::SQLITE_ATTR_OPEN_FLAGS=>PDO::SQLITE_OPEN_READONLY]); echo json_encode($p->query("SELECT type||' '||name FROM sqlite_master ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN));`], { env: { ...process.env, DB: path.join(d2, 'genealogy.sqlite') }, encoding: 'utf8' }).stdout);
        const stamp = () => { const h = crypto.createHash('sha256'); for (const f of ['genealogy.sqlite', 'genealogy.sqlite-wal']) { const p = path.join(d2, f); h.update(f + ':'); if (fs.existsSync(p)) h.update(fs.readFileSync(p)); } return h.digest('hex'); };
        const s0 = schema(), f0 = stamp();
        const s = await server(d2);
        const out = {};
        try {
            for (const q of [{ action: 'cousinade', op: 'list' }, { action: 'suivi', op: 'overview' }, { action: 'suivi', op: 'imports' }, { action: 'suivi', op: 'plus_expenses' }, { action: 'suivi', op: 'plus_pastures' }]) {
                const r = await s.get(q); out[q.action + ':' + q.op] = r;
                assert.equal(r.status, 200, `${q.action} ${q.op} : ${r.status} ${r.body.slice(0, 200)}`);
            }
            // d’autres lectures qui créaient leur table (dessins, maisons, diaporamas, PDF, scanner, cotes d’archives, branches isolées, réseau)
            for (const q of [{ action: 'vector_docs' }, { action: 'houses' }, { action: 'slideshows' }, { action: 'pdf_projects' }, { action: 'scan_tool_projects', kind: 'scan' }, { action: 'enquetes_plus', op: 'cotes_list' }, { action: 'enquetes_plus', op: 'cote_get', cote: 'AD19 3E 12' }, { action: 'isoles_list' }, { action: 'reseau_list' }, { action: 'reseau_person', id: '1' }, { action: 'reseau_among', ids: '1,2' }]) {
                const r = await s.get(q);
                assert.equal(r.status, 200, `${q.action} ${q.op || ''} : ${r.status} ${r.body.slice(0, 200)}`);
            }
            for (const q of [{ action: 'vector_doc', id: '1' }, { action: 'house', id: '1' }, { action: 'slideshow', id: '1' }, { action: 'pdf_project', id: '1' }, { action: 'scan_tool_project', id: '1' }]) {
                const r = await s.get(q); assert.notEqual(r.status, 200, `${q.action} : rien à lire`);
            }
            const one = await s.get({ action: 'cousinade', op: 'get', id: '1' });
            assert.ok(one.status >= 400 && one.status < 500, 'une cousinade qui n’existe pas : introuvable, pas une erreur 500');
        } finally { await s.stop(); }
        assert.deepEqual(JSON.parse(out['cousinade:list'].body), { items: [] });
        assert.deepEqual(JSON.parse(out['suivi:overview'].body).animals, []); assert.deepEqual(JSON.parse(out['suivi:imports'].body), { items: [] });
        assert.deepEqual(JSON.parse(out['suivi:plus_expenses'].body).expenses, []); assert.deepEqual(JSON.parse(out['suivi:plus_pastures'].body).parcels, []);
        assert.deepEqual(schema().filter(x => !s0.includes(x)), [], 'créé par une lecture');
        assert.equal(stamp(), f0, 'le fichier de la base a été écrit par une lecture');
    });

    /* ═════ 4 bis. toutes les lectures de api.php, sur une base neuve : le fichier ne bouge pas ; puis le premier enregistrement crée bien les tables ═════ */
    await t('toutes les actions GET de api.php (sans op, op=list, op=overview) sur une base neuve : fichier de la base identique octet pour octet ; le premier POST de chaque module corrigé crée ses tables', async () => {
        const d3 = path.join(tmp, 'audit'); fs.mkdirSync(path.join(d3, 'media'), { recursive: true });
        phpIn(d3, `init_empty_database(); $p = db(); $p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jeanne','Essai','female'),('Paul','Essai','male')"); $p->exec('PRAGMA wal_checkpoint(TRUNCATE)'); echo 'ok';`);
        const schema = () => JSON.parse(spawnSync(php, ['-r', `$p=new PDO('sqlite:'.getenv('DB'));$p->exec('PRAGMA query_only=1'); echo json_encode($p->query("SELECT type||' '||name FROM sqlite_master ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN));`], { env: { ...process.env, DB: path.join(d3, 'genealogy.sqlite') }, encoding: 'utf8' }).stdout);
        const stamp = () => { const h = crypto.createHash('sha256'); for (const f of ['genealogy.sqlite', 'genealogy.sqlite-wal']) { const p = path.join(d3, f); h.update(f + ':'); if (fs.existsSync(p)) h.update(fs.readFileSync(p)); } return h.digest('hex'); };
        const src = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
        const actions = [...new Set([...src.matchAll(/^\s+'([a-z0-9_]+)'\s*(?:,\s*'[a-z0-9_]+'\s*)*=>/gm)].map(m => m[1]).concat([...src.matchAll(/\$action === '([a-z0-9_]+)'/g)].map(m => m[1])))];
        assert.ok(actions.length > 800, `${actions.length} actions trouvées dans api.php`);
        // écritures voulues, pas des tables : le journal des accès note chaque export / téléchargement / publication (access_log),
        // et le musée de la famille naît (une ligne) à sa première ouverture. Pour elles : aucune table créée, c'est tout.
        const JOURNAL = /export|vault_download|offsite_copy_now|website_publish|^museum/;
        const OPS = ['', 'list', 'overview'];
        const s0 = schema(), f0 = stamp();
        const s = await server(d3, { PHP_CLI_SERVER_WORKERS: '4', http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9' }); // (hors ligne : rien ne part sur Internet)
        const run = async list => { const q = list.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const [a, op] = q.shift(); await s.get(op ? { action: a, op } : { action: a }); } })); };
        const jobs = a => OPS.map(op => [a, op]);
        let firstWriter = '';
        try {
            const reads = actions.filter(a => !JOURNAL.test(a));
            await run(reads.flatMap(jobs));
            if (stamp() !== f0) { // qui ? on les reprend une par une (sur la base déjà touchée : le premier qui écrit encore, ou rien)
                let f = stamp();
                for (const [a, op] of reads.flatMap(jobs)) { await s.get(op ? { action: a, op } : { action: a }); const g = stamp(); if (g !== f) { firstWriter += ` ${a}${op ? ' op=' + op : ''}`; f = g; } }
            }
            assert.equal(stamp(), f0, `une lecture a écrit dans la base (sans compter le journal des exports) — schéma ajouté : ${JSON.stringify(schema().filter(x => !s0.includes(x)))} ; encore en écrivant :${firstWriter || ' (personne au 2e passage : une écriture unique)'}`);
            assert.deepEqual(schema(), s0, 'aucune table créée par une lecture');
            await run(actions.filter(a => JOURNAL.test(a)).flatMap(jobs));
            assert.deepEqual(schema().filter(x => !s0.includes(x)), [], 'le journal des exports et le musée : aucune table créée');

            // le premier enregistrement de chaque module corrigé crée ses tables (réponse sans erreur 500 ; certaines refusent poliment une demande incomplète, les tables sont là quand même)
            const POSTS = [
                ['save_vector_doc', { name: 'Essai', doc: { objs: [] } }, ['vector_docs']],
                ['save_slideshow', { name: 'Essai', show: { slides: [] } }, ['slideshows']],
                ['save_house', { name: 'Essai', house: { floors: [] } }, ['houses', 'house_models']],
                ['scan_tool_write', { op: 'save', kind: 'scan', name: 'Essai', data: {} }, ['scan_tool_projects']],
                ['save_topic_folders', { folders: [{ id: 'f1', name: 'Dossier' }], of: {} }, ['topic_sheet_folders']],
                ['save_recueil_folder', { name: 'Dossier' }, ['recueil_folders']],
                ['save_dna_kit', { label: 'Kit', test_type: 'autosomal' }, ['dna_kits', 'dna_matches']],
                ['save_periodical', { title: 'Revue' }, ['periodicals', 'periodical_types']],
                ['save_press_ad', { title: 'Annonce' }, ['press_ads']],
                ['ed_save', { name: 'Église', kind: 'eglise' }, ['sites', 'site_events']],
                ['reseau_save', { person_id: 1, other_id: 2, rel_type: 'ami' }, ['person_relations']],
                ['isoles_ignore', { key: 'k', size: 1 }, ['isoles_ignored']],
                ['annonce_write', { op: 'save' }, ['annonces']],
                ['cousinade_v4b_write', { op: 'save' }, ['cousinade_plan']],
                ['tx_v4b_write', { op: 'comment_save', act_id: 1 }, ['act_transcriptions', 'act_tx_comments', 'act_tx_reviews']],
                ['ep_write', { op: 'save' }, ['photo_inquiry_zooms', 'media_same_links']],
                ['atelier_actes_write', { op: 'mark' }, ['atelier_registre_marks']],
            ];
            for (const [action, body, tables] of POSTS) {
                const before = schema();
                for (const tb of tables) { assert.ok(!before.includes('table ' + tb), `${tb} existait avant ${action} (l’essai ne prouverait rien)`); }
                const r = await s.post(action, body);
                assert.ok(r.status < 500, `${action} : ${r.status} ${r.body.slice(0, 200)}`);
                const after = schema();
                for (const tb of tables) { assert.ok(after.includes('table ' + tb), `${action} (${r.status}) n’a pas créé ${tb}`); }
            }
        } finally { await s.stop(); }
    });

    console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
