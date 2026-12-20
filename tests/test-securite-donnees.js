#!/usr/bin/env node
'use strict';
/**
 * 🔒 Tour de sécurité de l'API et des données (toutes les routes GET, sans navigateur) :   node tests/test-securite-donnees.js
 * Fiches de test inventées : Jean DURAND (décédé, public), Zephyrine MAZAUD (vivante, avec un 📇 répertoire des vivants « TELSECRET »),
 * Onesime LACOMBE (fiche confidentielle, né à Valombre), un événement confidentiel « Rendez-vous ZORGHIDE » à « Cachelieu »,
 * une enquête, et une boucle dans l'arbre (DURAND est à la fois parent et enfant de MAZAUD).
 *  1. toutes les routes GET de api.php (trouvées dans son code, ~850) en mode consultation : jamais l'événement confidentiel
 *     (titre, description, note, numéro), jamais le répertoire des vivants, ni trace d'erreur PHP, aucune erreur
 *     de base ou de PHP (500 « erreur de la base » / « forme attendue »), chacune en moins de 30 s ;
 *  2. les mêmes, par le propriétaire, avec des paramètres piégés (guillemets dans sort / order / dir, limites énormes ou
 *     négatives, profondeurs de 100 000 générations sur un arbre qui boucle) : aucune erreur SQL, aucune réponse lente ;
 *  3. une lecture n'écrit rien : la base, table par table, est la même avant et après un second passage de toutes les routes
 *     (seuls le registre « qui a vu quoi » et le relevé du site familial publié, prévus pour cela, bougent) ;
 *  4. régressions : en consultation, une enquête s'ouvre même s'il existe un événement confidentiel (index posé sur la vue
 *     temporaire → 500) ; l'index des lieux et des métiers de la mise en page ne donne ni le titre ni le lieu d'un événement confidentiel.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-secu-donnees-'));
fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
// rien ne part sur Internet : un proxy qui ne répond pas (les routes qui iraient chercher en ligne échouent tout de suite)
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '2',
    HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9' };
const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env, timeout: 120000 }); if (r.status !== 0) { throw new Error(r.stderr || r.stdout); } return r.stdout; };
const ok = msg => console.log('  ✓ ' + msg);

php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php';
$pdo = db();
$tag = static function (string $t) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(777300,'Tulle','France',45.27,1.77),(777301,'Valombre-sur-Vivant','France',45.5,1.5),(777302,'Valombre-le-Secret','France',45.6,1.6),(777303,'Cachelieu','France',45.7,1.7)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(777000,'Jean','DURAND','male','deceased',0,1),
 (777001,'Zephyrine','MAZAUD','female','living',0,0),(777002,'Onesime','LACOMBE','male','deceased',1,0),(777003,'Marie','PUBLICA','female','deceased',0,0)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(777200,777000,777003),(777201,777001,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(777200,777001,1),(777200,777002,2),(777201,777000,1)"); // la boucle : DURAND → MAZAUD → DURAND
$b = $tag('BIRT'); $d = $tag('DEAT'); $o = $tag('OCCU') ?: $b;
$pdo->exec("INSERT INTO events(id,scope,person_id,event_type_id,date_text,year,place_id,title,description,is_private) VALUES
 (777100,'person',777000,$b,'1850',1850,777300,'','',0),(777101,'person',777000,$d,'1920',1920,777300,'','',0),(777102,'person',777001,$b,'12/03/1990',1990,777301,'','',0),
 (777103,'person',777002,$b,'1880',1880,777302,'','',0),(777104,'person',777002,$d,'1950',1950,777302,'','',0),
 (777105,'person',777000,$o,'1870',1870,777303,'Rendez-vous ZORGHIDE','Secret de famille ZORGHIDE',1),(777106,'person',777003,$b,'1855',1855,777300,'','',0)");
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',777002,'Note LACOMBE','Corps de note LACOMBE'),('event',777105,'Note ZORGHIDE','Note de l''événement ZORGHIDE')");
$pdo->exec("INSERT INTO living_contacts(person_id,phone,email,address) VALUES(777001,'06TELSECRET','mail@TELSECRET.fr','12 rue TELSECRET')");
$pdo->exec("INSERT INTO investigations(id,person_id,title) VALUES(777400,777000,'Enquête sur Jean')");
echo 'ok';`);

const checksum = () => JSON.parse(php(String.raw`
$db = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); $db->exec('PRAGMA busy_timeout=20000');
$out = [];
foreach ($db->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN) as $t) {
    $h = hash_init('md5'); $n = 0;
    foreach ($db->query('SELECT * FROM "' . str_replace('"', '""', $t) . '"', PDO::FETCH_NUM) as $r) { $n++; hash_update($h, json_encode($r, JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR)); }
    $out[$t] = $n . ':' . hash_final($h);
}
echo json_encode($out);`));
/** les tables qui changent le droit de changer pendant une lecture : le registre « qui a vu quoi » (chaque export y est noté, lib/verrou.php),
 *  le relevé de ce que le site familial publie (lib/comptes_famille_en_ligne.php) et le compteur des numéros */
const MAY_CHANGE = new Set(['access_log', 'fc_publish', 'sqlite_sequence']);

// toutes les actions écrites dans api.php ; celles qui n'existent pas répondent « Action inconnue » (404) et sont écartées
const src = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
const candidates = [...new Set([...src.matchAll(/'([a-z][a-z0-9_]{2,60})'/g)].map(m => m[1]))].filter(a => !['kiosk_exit', 'website_live_rev'].includes(a));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const SECRET = [/ZORGHIDE/i, /\b777105\b/, /TELSECRET/]; // l'événement confidentiel (titre, description, note, numéro), le répertoire des vivants (le lieu seul reste un lieu de la base)
const LEAKS = t => [...SECRET.filter(re => re.test(t)).map(String), ...(/Stack trace|#0 \/|\.php:\d+|on line \d+/.test(t) ? ['trace PHP'] : [])];
const BROKEN = /erreur de la base|forme attendue/; // readable_error_message : une PDOException ou une erreur interne de PHP

(async () => {
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const boot = await fetch(base + 'api.php?action=bootstrap');
        const cookie = (boot.headers.get('set-cookie') || '').split(';')[0];
        const csrf = (await boot.json()).csrf;
        assert.ok(cookie && csrf, 'session et jeton');
        const get = async qs => {
            const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 60000); const t0 = Date.now();
            try { const r = await fetch(base + 'api.php?action=' + qs, { headers: { cookie }, signal: ac.signal }); const t = Buffer.from(await r.arrayBuffer()).toString('latin1'); return { status: r.status, t, ms: Date.now() - t0 }; }
            catch (e) { return { status: 0, t: String(e), ms: Date.now() - t0 }; } finally { clearTimeout(tm); }
        };
        const utf = s => Buffer.from(s, 'latin1').toString('utf8');
        const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, j: await r.json().catch(() => null) }; };

        /* 4b. la mise en page (propriétaire) : son index des lieux et des métiers sans l'événement confidentiel */
        const idx = JSON.parse(utf((await get('layout_index_terms')).t));
        assert.ok(idx.places.includes('Tulle') && !idx.places.includes('Cachelieu'), 'index des lieux : ' + idx.places.join(', '));
        assert.ok(!idx.jobs.some(j => /ZORGHIDE/i.test(j)), 'index des métiers : ' + idx.jobs.join(', '));
        ok('mise en page : l’index des lieux et des métiers ne donne ni le titre ni le lieu d’un événement confidentiel');

        const live = [];
        for (const a of candidates) { const g = await get(a); if (!(g.status === 404 && /Action inconnue/.test(g.t))) { live.push(a); } }
        assert.ok(live.length > 500, `routes GET trouvées : ${live.length}`);

        /* 2 + 3. propriétaire : paramètres piégés, arbre qui boucle ; puis la base ne bouge pas pendant un second passage */
        const TRAP = '&id=777000&person_id=777000&root=777000&root_id=777000&pid=777000&q=%27%22%25_DUR&sort=name%27--&order=desc%27%20OR%201=1&dir=x%27&field=x%27'
            + '&limit=100000000&offset=-5&per_page=100000000&gens=100000&generations=100000&depth=100000&asc=100000&desc=100000&max=100000000';
        const problems = [];
        const pass = async (variants, kiosk) => {
            for (const a of live) {
                for (const v of variants) {
                    const g = await get(a + v);
                    if (g.status === 0 || g.ms > 30000) { problems.push(`${a}${v.slice(0, 40)} : ${g.status ? g.ms + ' ms' : 'pas de réponse'}`); continue; }
                    if (g.status >= 500 && BROKEN.test(utf(g.t))) { problems.push(`${a} (${kiosk ? 'consultation' : 'propriétaire'}) : ${g.status} ${utf(g.t).slice(0, 120)}`); }
                    const leaks = LEAKS(g.t);
                    if (kiosk && leaks.length) { problems.push(`${a}${v.slice(0, 30)} (consultation) montre : ${leaks.join(', ')}`); }
                }
            }
        };
        await pass(['', TRAP], false);
        const before = checksum();
        await pass([''], false);
        const after = checksum();
        const changed = Object.keys({ ...before, ...after }).filter(t => before[t] !== after[t] && !MAY_CHANGE.has(t));
        assert.deepEqual(changed, [], 'une lecture a écrit dans la base : ' + changed.join(', '));
        assert.deepEqual(problems, []);
        ok(`${live.length} routes GET (propriétaire) : guillemets, limites énormes ou négatives, 100 000 générations sur un arbre qui boucle → aucune erreur SQL ni réponse lente ; un second passage n’écrit rien dans la base`);

        /* 1 + 4a. mode consultation : ni l'événement confidentiel, ni le répertoire des vivants, ni chemins, ni traces */
        assert.ok(!(await post('kiosk_enter', { password: 'secret-1234' })).j?.error);
        assert.equal((await get('kiosk_state')).t.includes('"on":true'), true);
        const inv = await get('investigation&id=777400');
        assert.equal(inv.status, 200, 'consultation : l’enquête s’ouvre (' + utf(inv.t).slice(0, 160) + ')');
        assert.equal(JSON.parse(utf(inv.t)).investigation.id, 777400);
        await pass(['', '&id=777000&person_id=777000&root=777000&pid=777000&q=ZORGH&query=ZORGH&term=TELSEC&place=Cachel&year=1870',
            '&id=777001&person_id=777001&q=MAZAUD&term=06TEL', '&id=777002&person_id=777002&q=Cach&place_id=777302'], true);
        assert.deepEqual(problems, []);
        ok(`${live.length} routes GET en consultation : jamais l’événement confidentiel (titre, description, note, numéro), ni le répertoire des vivants, ni une trace PHP ; une enquête s’ouvre`);
        console.log('test-securite-donnees : tout est bon');
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
})().catch(e => { console.error(e); process.exit(1); });
