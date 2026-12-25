#!/usr/bin/env node
/* Licences et conditions des services (adsb.lol, Mapillary, Zotero, LibreTranslate, OpenAI, Mistral, GHS-POP).
 * Aucun Internet : un faux service local répond (429 + Retry-After, Backoff, liste de modèles avec « labs-… »).
 *   node tests/test-choix-licences.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const {spawn} = require('child_process');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).split('\n').slice(0, 4).join('\n  ').slice(0, 600)); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-licences-'));
    const hits = []; let zMode = 'long', adsbMode = 'ok';
    const json = (res, body, head = {}, code = 200) => { res.writeHead(code, {'Content-Type': 'application/json', ...head}); res.end(JSON.stringify(body)); };
    const fake = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x'); hits.push({method: req.method, path: u.pathname, start: u.searchParams.get('start'), key: req.headers['x-api-key'] || ''});
        let body = ''; req.on('data', d => { body += d; }); req.on('end', () => {
            if (u.pathname.startsWith('/v2/callsign/')) return adsbMode === '429' ? json(res, {}, {'Retry-After': '3600'}, 429) : json(res, {ac: []});
            if (u.pathname === '/v1/models') return json(res, {data: [{id: 'mistral-small-latest'}, {id: 'labs-essai-2512'}, {id: 'Labs-autre'}]});
            if (u.pathname.endsWith('/items/top')) {
                const start = Number(u.searchParams.get('start'));
                const ref = n => ({id: 'REF' + n, type: 'book', title: 'Histoire de VALOMBRE ' + n});
                if (zMode === '429') return json(res, {}, {'Retry-After': '90'}, 429);
                const head = {'Total-Results': '150'}; if (zMode === 'long' && start === 0) head.Backoff = '120';
                return json(res, {items: [ref(start), ref(start + 1)]}, head);
            }
            if (u.pathname.endsWith('/items')) return zMode === '429' ? json(res, {}, {'Retry-After': '75'}, 429) : json(res, {success: {0: 'ZK0', 1: 'ZK1'}}, {Backoff: '40'});
            res.writeHead(404); res.end();
        });
    });
    await new Promise(r => fake.listen(0, '127.0.0.1', r));
    const FP = fake.address().port;
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', LCNDA_MESCLES_TEST_LOOPBACK: '1',
        LCNDA_VT_ADSB: `http://adsb.test:${FP}/v2/callsign/`, LCNDA_TEST_SVK_ORIGIN: `http://127.0.0.1:${FP}`, LCNDA_IAEL_TEST_BASE: `http://127.0.0.1:${FP}`, LCNDA_IAEL_TEST_KEY: '', GENEALOGY_GATE_SECRET: 'porte-essai-0123456789'};
    delete env.LCNDA_KEYRING_KEY;
    const driver = path.join(tmp, 'driver.php');
    fs.writeFileSync(driver, String.raw`<?php
declare(strict_types=1);
chdir($argv[1]);
require 'lib/paths.php';
if (!is_file(DATA_DIR . '/genealogy.sqlite')) { $p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null; }
require 'lib/bootstrap.php';
foreach (['settings', 'mes_cles', 'vols_trains', 'services_cle', 'atelier', 'atelier_plus', 'ia_en_ligne'] as $f) { require_once "lib/$f.php"; }
date_default_timezone_set('Europe/Paris');
$pdo = db();
$out = [];
$try = static function (callable $f) { try { return ['ok' => $f()]; } catch (Throwable $e) { return ['error' => $e->getMessage()]; } };
foreach (json_decode($argv[2], true) as $name => $code) { $out[$name] = $try(eval('return static function () use ($pdo) { ' . $code . ' };')); }
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
`);
    const php = (job, extra = {}) => new Promise((resolve, reject) => {
        const p = spawn(phpPath, [...phpRuntimeArgs(phpPath), driver, root, JSON.stringify(job)], {cwd: root, env: {...env, ...extra}});
        let o = '', e = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { e += d; });
        p.on('close', code => { try { resolve(JSON.parse(o.slice(o.indexOf('{')))); } catch (_) { reject(new Error(`PHP ${code} : ${o.slice(0, 500)} ${e.slice(0, 500)}`)); } });
    });
    const adsb = () => hits.filter(h => h.path.startsWith('/v2/callsign/'));
    const DAY = Math.floor(Date.parse('2027-06-15T00:00:00Z') / 86400000) * 86400; // début d'une journée de compteur
    const at = s => ({LCNDA_VT_NOW: String(DAY + s)});
    const counter = () => JSON.parse(fs.readFileSync(path.join(tmp, 'vols-trains', 'adsb-quota.json'), 'utf8'));
    const setCounter = o => fs.writeFileSync(path.join(tmp, 'vols-trains', 'adsb-quota.json'), JSON.stringify(o));
    const REFRESH = {r: `return vt_write($pdo, ['op' => 'refresh', 'every' => 120]);`, l: `return vt_list($pdo, []);`};
    try {
        await t('✈️ 429 + Retry-After : plus aucune demande avant le délai, l’écran dit quand ça reprend', async () => {
            await php({s: `return vt_write($pdo, ['op' => 'save', 'kind' => 'vol', 'num' => 'AF 347', 'day' => '2027-06-15']);`, s2: `return vt_write($pdo, ['op' => 'save', 'kind' => 'vol', 'num' => 'AF 990', 'day' => '2027-06-15']);`}, at(36000));
            adsbMode = '429';
            const a = await php(REFRESH, at(36000));
            assert.strictEqual(adsb().length, 1, 'le 2e vol ne part pas après le 429');
            assert.match(a.r.ok.adsb_stop, /reprend à \d\d:\d\d/); assert.strictEqual(a.l.ok.adsb_stop, a.r.ok.adsb_stop, 'dit aussi à l’ouverture');
            await php(REFRESH, at(36000 + 3500));
            assert.strictEqual(adsb().length, 1, 'avant le délai : rien ne part');
            adsbMode = 'ok';
            const c = await php(REFRESH, at(36000 + 3601));
            assert.strictEqual(adsb().length, 3, 'après le délai : reparti'); assert.strictEqual(c.l.ok.adsb_stop, '');
        });
        await t('✈️ sans clé : le compteur du jour arrête avant 500, puis repart le lendemain', async () => {
            const w = DAY / 86400;
            setCounter({window: w, count: 489, until: 0}); hits.length = 0; fs.rmSync(path.join(tmp, 'vols-trains', 'cache'), {recursive: true, force: true});
            const a = await php(REFRESH, at(50000));
            assert.strictEqual(adsb().length, 1, '490e demande permise, pas la suivante'); assert.strictEqual(counter().count, 490);
            assert.match(a.r.ok.adsb_stop, /500 demandes.*reprend/);
            await php(REFRESH, at(86000)); assert.strictEqual(adsb().length, 1);
            await php(REFRESH, at(86400 + 100)); // lendemain (compteur) : le vol d'hier n'est plus suivi, mais la limite est levée
            assert.strictEqual((await php({l: REFRESH.l}, at(86400 + 100))).l.ok.adsb_stop, '');
        });
        await t('✈️ sans clé : espacement automatique (au plus 500 même page ouverte 24 h)', async () => {
            const w = DAY / 86400;
            const gap = async (count, s) => { setCounter({window: w, count, until: 0}); return (await php({g: `return vt_adsb_gap(1);`}, at(s))).g.ok; };
            assert.ok(await gap(0, 0) <= 60, 'journée neuve : ton réglage reste');
            assert.ok(await gap(450, 3600) >= 500, 'presque épuisé : on espace');
            assert.strictEqual(await gap(489, 3600), 900, 'jamais plus de 15 minutes');
            assert.match(read('lib/vols_trains.php'), /max\(\$ttl, vt_adsb_gap\(\$flights\)\)/);
        });
        await t('🔑 adsb.lol : clé envoyée en x-api-key (nom par défaut), et le plafond sans clé ne s’applique plus', async () => {
            setCounter({window: DAY / 86400, count: 490, until: 0}); hits.length = 0;
            const a = await php({k: `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'adsblol', 'key' => 'cle-essai-VALOMBRE-1234']);`, ...REFRESH}, at(60000));
            assert.ok(a.k.ok, JSON.stringify(a.k)); assert.strictEqual(adsb()[0]?.key, 'cle-essai-VALOMBRE-1234'); assert.strictEqual(a.r.ok.adsb_stop, '');
        });

        await t('📚 Zotero : une pause longue arrête la relecture (sans attendre), rien ne repart avant, puis reprend à la suite', async () => {
            const setup = await php({p: `$pdo->exec("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '', updated_at TEXT)");
                $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute([SVK_OPT_KEY, json_encode(['zotero' => ['library' => 'user', 'lib_id' => '123']])]);
                mes_cles_write($pdo, ['op' => 'save', 'service' => 'zotero', 'key' => 'ZoteroCleEssai0123456789']); mes_cles_write($pdo, ['op' => 'save', 'service' => 'zotero_write', 'key' => 'ZoteroCleEcrit0123456789']);
                return atelier_import($pdo, ['text' => json_encode([['id' => 'A', 'type' => 'book', 'title' => 'Essai DURAND']]), 'new_project' => ['title' => 'Essai', 'kind' => 'these']]);`,
                id: `return (int) $pdo->query('SELECT MAX(id) FROM atelier_projects')->fetchColumn();`});
            assert.ok(setup.id.ok > 0, JSON.stringify(setup)); const pid = setup.id.ok;
            const pull = {z: `return svk_zotero_pull($pdo, ['project_id' => ${pid}]);`};
            hits.length = 0; zMode = 'long';
            const t0 = Date.now(), a = await php(pull);
            assert.ok(Date.now() - t0 < 20000, 'pas d’attente de 120 s'); assert.ok(a.z.ok, JSON.stringify(a.z));
            assert.strictEqual(hits.length, 1); assert.strictEqual(a.z.ok.added, 2, 'ce qui était lu est gardé'); assert.match(a.z.ok.pause_text, /relance la relecture dans 1[12]\d secondes/);
            const b = await php(pull); assert.strictEqual(hits.length, 1, 'pendant la pause : rien ne part'); assert.match(b.z.error, /dans \d+ secondes/);
            const file = path.join(tmp, 'zotero-pause.json'), memo = () => JSON.parse(fs.readFileSync(file, 'utf8')), endPause = () => fs.writeFileSync(file, JSON.stringify({...memo(), until: 0}));
            endPause(); zMode = 'ok';
            const c = await php(pull); assert.strictEqual(hits[1].start, '100', 'reprend après les 100 premières'); assert.strictEqual(c.z.ok.added, 2);
            zMode = '429'; hits.length = 0;
            const d = await php(pull); assert.match(d.z.error, /dans 90 secondes/);
            await php(pull); assert.strictEqual(hits.length, 1);
            endPause(); hits.length = 0;
            const push = {w: `return atp_zotero_push($pdo, ['project_id' => ${pid}, 'ids' => $pdo->query('SELECT id FROM atelier_items WHERE project_id=${pid}')->fetchAll(PDO::FETCH_COLUMN)]);`};
            const e = await php(push); assert.match(e.w.error || '', /relance l’envoi dans 75 secondes/, JSON.stringify(e.w));
            await php(push); assert.strictEqual(hits.length, 1, 'pendant la pause : rien n’est renvoyé');
        });

        await t('🤖 Mistral : les modèles « labs » sont écartés (liste, choix, réglage déjà là) ; textes officiels', async () => {
            const a = await php({k: `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'ia-mistral', 'key' => 'MistralCleEssai0123456789012345']);`,
                m: `return iael_models(['provider' => 'mistral']);`,
                s: `return iael_save(['provider' => 'mistral', 'model' => 'labs-essai-2512']);`,
                old: `return iael_ready_reason(['enabled' => true, 'limit' => 5, 'provider' => 'mistral', 'model' => 'labs-essai-2512', 'prices' => [], 'base_url' => '']);`,
                p: `return iael_providers()['mistral'];`});
            assert.deepStrictEqual(a.m.ok?.models, ['mistral-small-latest'], JSON.stringify(a.m));
            assert.match(a.s.error, /labs/); assert.match(a.old.ok, /labs/);
            assert.match(a.p.ok.retention, /30 jours.*zéro conservation.*obligation de la loi/); assert.doesNotMatch(a.p.ok.retention, /non officiels/);
            assert.match(a.p.ok.training, /refuse dans ton compte Mistral/);
            assert.deepStrictEqual(a.p.ok.links[0], ['Confidentialité (officiel)', 'https://legal.mistral.ai/terms/privacy-policy']);
        });

        await t('📝 textes attendus à l’écran et sur les feuilles', () => {
            const has = (f, ...s) => s.forEach(x => assert.ok(read(f).includes(x), `${f} : ${x}`));
            const mk = 'assets/js/heritage-mes-cles.js';
            has(mk, 'sans clé, 500 demandes par jour. Une clé gratuite en donne plus.', 'Nom de l’en-tête : x-api-key.', 'https://www.adsb.lol/mmb', 'une clé payante sur portal.libretranslate.com ; ton serveur : gratuit, sans clé.', 'Il faut avoir 16 ans ou plus.');
            has('lib/services_cle_cles.php', 'Il faut avoir 16 ans ou plus.', 'sauf mention contraire de Mapillary', 'La clé payante du serveur public', 'achète une clé sur portal.libretranslate.com');
            has('assets/js/heritage-services-cle-b.js', '<strong>Mapillary</strong>', "'https://www.mapillary.com/'", 'Photos CC BY-SA (sauf mention contraire de Mapillary)');
            has('assets/js/heritage-ia-en-ligne.js', "id === 'chatgpt' || id === 'mistral'", 'Un mineur ne s’en sert qu’avec l’accord d’un parent.');
            has('assets/js/heritage-diagram-cartes-plus12.js', "i18n('regroupée en cases de {r}°', {r: fmt(D.res)})");
            const vt = read('assets/js/heritage-vols-trains.js'); assert.ok((vt.match(/sourcesOf\(list\)/g) || []).length >= 3, 'source sur la feuille imprimée et la mise en page'); assert.ok(vt.includes('class="vt-stop"'));
            for (const f of [mk, 'lib/vols_trains.php']) assert.doesNotMatch(read(f), /api-auth|n’en demande pas|réessaie dans une minute/);
        });
    } finally { fake.close(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout passe');
    process.exit(fails ? 1 : 0);
})();
