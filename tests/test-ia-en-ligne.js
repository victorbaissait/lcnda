#!/usr/bin/env node
/* 🤖 L'IA en ligne avec ta propre clé (lib/ia_en_ligne.php, assets/js/heritage-ia-en-ligne.js). FAUX fournisseurs dans ce programme
 * (un faux Anthropic, un faux compatible OpenAI) : rien ne part sur Internet, aucune vraie clé (une clé FAUSSE rangée dans « 🔑 Mes clés »).
 *  1. éteinte au départ ; Ollama reste le défaut ; allumer demande « J’ai compris » ET une limite ;
 *  2. préparer → aperçu exact, prix estimé ; envoyer → la demande montrée, rien d'autre (en-têtes x-api-key, anthropic-version, UA) ;
 *  3. refus sans case pour forcer : fiche vivante ou confidentielle reliée, nom d'un vivant, adresse, courriel, téléphone, succession ;
 *  4. limite de dépense : coupure ; 5. journal sans contenu ; la clé jamais au navigateur, ni dans le réglage, le journal, la base en clair ;
 *  6. anti-SSRF (iael_check_url) ; 7. kiosque : 403, aucune connexion ; 8. navigateur : panneau à 390 px en sombre, fenêtre avant envoi,
 *     « Annuler » → rien ne part ; refus montré sans case.
 *   node tests/test-ia-en-ligne.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const KEY = 'sk-ant-FAUSSE-cle-essai-0000000000000000'; // une clé inventée : jamais une vraie

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-iael-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    // le faux fournisseur : /v1/messages (Anthropic) et /v1/chat/completions + /v1/models (compatible OpenAI)
    const fake = {hits: []};
    const srv = http.createServer((req, res) => { let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
        fake.hits.push({method: req.method, url: req.url, headers: req.headers, body});
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'POST' && req.url === '/v1/messages') {
            if (req.headers['x-api-key'] !== KEY) { res.statusCode = 401; return void res.end('{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}'); }
            const j = JSON.parse(body || '{}');
            const txt = j.messages?.[0]?.content?.some?.(b => b.type === 'image') ? 'Le 3 mars 1850, baptême de Jean MAZAUD [?]' : '<script>alert(1)</script> Traduction : Jean LACOMBE, fils de Pierre.';
            return void res.end(JSON.stringify({id: 'msg_x', type: 'message', role: 'assistant', model: j.model, content: [{type: 'text', text: txt}], stop_reason: 'end_turn', usage: {input_tokens: 1200, output_tokens: 40}}));
        }
        if (req.method === 'GET' && req.url === '/v1/models') return void res.end(JSON.stringify({data: [{id: 'modele-essai-1'}, {id: 'modele-essai-2'}]}));
        if (req.method === 'POST' && req.url === '/v1/chat/completions') return void res.end(JSON.stringify({choices: [{index: 0, message: {role: 'assistant', content: 'Bonjour.'}, finish_reason: 'stop'}], usage: {prompt_tokens: 10, completion_tokens: 3}}));
        res.statusCode = 404; res.end('{}'); }); });
    const fport = await freePort(); await new Promise(r => srv.listen(fport, '127.0.0.1', r));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4',
        GENEALOGY_TEST: '1', LCNDA_IAEL_TEST_BASE: `http://127.0.0.1:${fport}`, LCNDA_IAEL_TEST_KEY: '', LCNDA_OLLAMA_URL: 'http://127.0.0.1:9'};
    // la base : MAZAUD (décédé), LACOMBE Marguerite (vivante), DURAND (confidentiel par visibilité ou is_private)
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
        require 'lib/bootstrap.php'; $pdo = db();
        $pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Marguerite','LACOMBE','female','living',0),(3,'Pierre','DURAND','male','deceased',0)");
        $hasPriv = (bool) $pdo->query("SELECT count(*) FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
        if ($hasPriv) { $pdo->exec('UPDATE persons SET is_private=1 WHERE id=3'); }
        echo json_encode(['ok' => 1, 'priv' => $hasPriv]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const hasPriv = JSON.parse(seed.stdout).priv;
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env}); try { return JSON.parse(r.stdout); } catch (_) { throw new Error((r.stdout + r.stderr).slice(0, 500)); } };
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const dir = path.join(tmp, 'ia-en-ligne');
    const png = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';
    try {
        const ctx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_CONNECTION|net::/.test(m.text())) errs.push(m.text()); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
        const api = (a, q) => p.evaluate(([x, y]) => window.LCNDA_APP.api(x, y || {}).catch(e => ({error: e.message})), [a, q]);
        const post = (a, b) => p.evaluate(([x, y]) => window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}).then(r => r.result ?? r).catch(e => ({error: e.message})), [a, b]);
        const hitsOf = u => fake.hits.filter(h => h.url === u).length;

        await t('le module est chargé ; éteint au départ ; Ollama reste le défaut ; le réglage ne donne jamais de clé', async () => {
            assert.equal(await p.evaluate(() => !!window.LCNDA_EXT?.iaEnLigne), true, 'index.php charge heritage-ia-en-ligne.js');
            const g = await api('iael_get');
            assert.equal(g.enabled, false); assert.equal(g.guest, false);
            assert.deepEqual(Object.keys(g.providers), ['claude', 'chatgpt', 'mistral', 'compatible']);
            assert.equal(g.providers.claude.has_key, false);
            assert.ok(!fs.existsSync(path.join(dir, 'reglage.json')), 'rien d’écrit par un GET');
            const st = await api('ia_srv_get'); assert.equal(st.kind, 'ollama', 'l’IA de l’ordinateur reste le défaut');
        });
        await t('🔑 la clé est rangée dans « Mes clés » (chiffrée) ; lue par l’IA en ligne, jamais rendue au navigateur', async () => {
            const s = await post('mes_cles_write', {op: 'save', service: 'ia-claude', key: KEY});
            assert.equal(s.ok, true, JSON.stringify(s)); assert.ok(!JSON.stringify(s).includes(KEY));
            const g = await api('iael_get'); assert.equal(g.providers.claude.has_key, true); assert.ok(!JSON.stringify(g).includes(KEY));
            const m = await api('mes_cles'); assert.ok(!JSON.stringify(m).includes(KEY));
            const raw = fs.readFileSync(path.join(tmp, 'genealogy.sqlite')); assert.ok(!raw.includes(Buffer.from(KEY)), 'pas de clé en clair dans la base');
        });
        await t('allumer : refusé sans « J’ai compris », refusé sans limite ; accepté avec les deux', async () => {
            assert.match(String((await post('iael_save', {enabled: true, limit: 5})).error), /J’ai compris/);
            assert.match(String((await post('iael_save', {enabled: true, ack: true, limit: 0})).error), /limite/i);
            const r = await post('iael_save', {enabled: true, ack: true, limit: 1, provider: 'claude', model: 'claude-sonnet-5-6'});
            assert.equal(r.enabled, true, JSON.stringify(r));
            const g = await api('iael_get'); assert.equal(g.ready, true, JSON.stringify(g.ready_reason || g));
        });
        await t('préparer : l’aperçu exact (image, consigne), chez qui, prix estimé ; rien n’est encore parti', async () => {
            const before = fake.hits.length;
            const r = await post('iael_prepare', {task: 'lire', image_b64: png, language: 'fra', person_ids: [1]});
            assert.equal(r.refused, false, JSON.stringify(r).slice(0, 300));
            assert.equal(r.provider, 'claude'); assert.equal(r.host, 'api.anthropic.com');
            assert.match(r.preview.image.data_url, /^data:image\/png;base64,/); assert.ok(r.preview.text.length > 20);
            assert.ok(r.estimate.cost_max > 0 && r.estimate.cost_max < 1, JSON.stringify(r.estimate));
            assert.ok(Array.isArray(r.links) || typeof r.links === 'object');
            assert.equal(fake.hits.length, before, 'préparer n’envoie rien');
            // Annuler : la demande gardée est effacée, l'envoi ensuite est refusé
            await post('iael_cancel', {prep_id: r.prep_id});
            assert.match(String((await post('iael_send', {prep_id: r.prep_id})).error), /introuvable/);
            assert.equal(fake.hits.length, before);
        });
        await t('envoyer : exactement la demande montrée, en-têtes officiels, réponse marquée « à vérifier », journal sans contenu', async () => {
            const r = await post('iael_prepare', {task: 'lire', image_b64: png, language: 'fra', person_ids: [1]});
            const s = await post('iael_send', {prep_id: r.prep_id});
            assert.equal(s.error, undefined, JSON.stringify(s));
            assert.match(s.text, /MAZAUD/); assert.match(s.mark, /IA en ligne, à vérifier/);
            const h = fake.hits.filter(x => x.url === '/v1/messages').at(-1);
            assert.equal(h.headers['x-api-key'], KEY); assert.ok(h.headers['anthropic-version']); assert.match(h.headers['user-agent'], /LCNDA|lcnda/i);
            assert.ok(!/MAZAUD|Jean/.test(h.headers['user-agent']));
            const body = JSON.parse(h.body); assert.equal(body.model, 'claude-sonnet-5-6');
            assert.equal(body.messages[0].content.find(b => b.type === 'image').source.data, png, 'l’image montrée est celle qui part');
            assert.ok(body.messages[0].content.some(b => b.type === 'text' && b.text === r.preview.text), 'le texte montré est celui qui part');
            const j = JSON.parse(fs.readFileSync(path.join(dir, 'journal.json'), 'utf8'));
            assert.equal(j[0].provider, 'claude'); assert.equal(j[0].in, 1200); assert.equal(j[0].out, 40); assert.ok(j[0].cost > 0);
            const jt = JSON.stringify(j); assert.ok(!/MAZAUD|baptême|base64|iVBOR/.test(jt), 'pas de contenu dans le journal'); assert.ok(!jt.includes(KEY));
            assert.ok(!fs.readFileSync(path.join(dir, 'reglage.json'), 'utf8').includes(KEY));
            assert.deepEqual(fs.readdirSync(path.join(dir, 'attente')).filter(f => f.endsWith('.json')), [], 'la demande gardée est effacée après l’envoi');
        });
        await t('la réponse est du texte non fiable (rendue échappée dans la page)', async () => {
            const r = await post('iael_prepare', {task: 'traduire', text: 'Anno Domini 1750 baptizatus est Joannes filius Petri.'});
            const s = await post('iael_send', {prep_id: r.prep_id});
            assert.match(s.text, /<script>/, 'le serveur rend le texte tel quel (JSON)');
            const html = await p.evaluate(x => window.LCNDA_EXT.iaEnLigne.markHtml({provider_label: 'Claude', model: x, cost: 0.001, currency: 'USD'}), s.text);
            assert.ok(!html.includes('<script>') && html.includes('&lt;script&gt;'), html);
        });
        await t('🔒 refus sans case pour forcer : vivante reliée, confidentielle, nom d’un vivant, adresse, courriel, téléphone, succession', async () => {
            const before = fake.hits.length;
            const cases = [
                [{task: 'lire', image_b64: png, person_ids: [2]}, /vivante ou confidentielle/],
                [{task: 'traduire', text: 'Ici repose Marguerite LACOMBE, notre grand-mère.'}, /vivante ou confidentielle|nomme/],
                [{task: 'traduire', text: 'Il demeurait au 12 rue des Lilas à Tulle.'}, /adresse/],
                [{task: 'traduire', text: 'Écrire à jean.mazaud@exemple.fr pour la copie.'}, /courriel/],
                [{task: 'traduire', text: 'Appeler le 05 55 12 34 56 avant midi.'}, /téléphone/],
                [{task: 'resumer', text: 'Acte de notoriété après décès de Jean MAZAUD.', scope: 'succession'}, /succession/],
            ];
            if (hasPriv) cases.push([{task: 'lire', image_b64: png, person_ids: [3]}, /vivante ou confidentielle/]);
            for (const [b, re] of cases) {
                const r = await post('iael_prepare', b);
                assert.equal(r.refused, true, JSON.stringify(b) + ' → ' + JSON.stringify(r).slice(0, 200)); assert.match(r.reason, re); assert.equal(r.prep_id, undefined);
            }
            assert.equal(fake.hits.length, before, 'aucun refus n’envoie quoi que ce soit');
        });
        await t('💶 limite de dépense : un envoi qui la dépasserait est coupé, avant de partir', async () => {
            assert.ok(!(await post('iael_save', {limit: 0.01})).error);
            const before = fake.hits.length;
            const r = await post('iael_prepare', {task: 'traduire', text: 'Anno Domini 1750 baptizatus est Joannes.'});
            assert.equal(r.refused, true); assert.equal(r.limit, true); assert.match(r.reason, /Limite de dépense/);
            assert.equal(fake.hits.length, before);
            await post('iael_save', {limit: 1});
        });
        await t('🛡 anti-SSRF : boucle locale et adresses réservées toujours refusées ; réseau de la maison seulement avec la case ; http public refusé', async () => {
            const r = php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/ia_en_ligne.php';
                $o = []; foreach ([['https://127.0.0.1/v1', true], ['https://169.254.169.254/x', true], ['https://192.168.1.5/v1', false], ['https://192.168.1.5/v1', true], ['http://192.168.1.5:8000/v1', true],
                    ['http://8.8.8.8/v1', false], ['https://user:pw@8.8.8.8/v1', false], ['https://8.8.8.8/v1?x=1', false], ['ftp://8.8.8.8/', false], ['https://localhost/v1', true], ['https://[::1]/v1', true], ['https://8.8.8.8/v1', false]] as [$u, $priv]) {
                    try { iael_check_url($u, $priv); $o[] = 'ok'; } catch (Throwable $e) { $o[] = 'non'; } }
                echo json_encode($o);`);
            assert.deepEqual(r, ['non', 'non', 'non', 'ok', 'ok', 'non', 'non', 'non', 'non', 'non', 'non', 'ok']);
            const s = await post('iael_save', {provider: 'compatible', base_url: 'https://127.0.0.1:8443', private_net: true});
            assert.match(String(s.error || ''), /refusée/);
            const g = await api('iael_get'); assert.equal(g.provider, 'claude', 'rien d’enregistré');
        });
        await t('ni la clé ni le contenu dans les sauvegardes et exports : le dossier ia-en-ligne est hors de la base', async () => {
            const raw = fs.readFileSync(path.join(tmp, 'genealogy.sqlite'));
            assert.ok(!raw.includes(Buffer.from(KEY)) && !raw.includes(Buffer.from('baptizatus')), 'ni clé ni texte envoyé dans la base');
            const g = php(String.raw`require 'lib/paths.php'; echo json_encode(['shared' => SHARED_DATA_DIR, 'media' => defined('MEDIA_DIR') ? MEDIA_DIR : '']);`);
            assert.ok(!path.join(dir).startsWith(g.media || '/nulle-part/'), 'pas dans les médias');
        });

        // 🖥 le navigateur : panneau à 390 px en sombre, fenêtre avant envoi, Annuler → rien ne part
        await t('panneau des réglages : avertissements, limite, tarifs, journal ; pas de débordement à 390 px, en sombre', async () => {
            await p.evaluate(() => { const h = document.createElement('div'); h.id = 'iael-essai'; h.className = 'maintenance-panel iael-panel'; document.body.prepend(h); return window.LCNDA_EXT.iaEnLigne.mountSettings(h); });
            await p.waitForFunction(() => (document.getElementById('iael-essai')?.textContent || '').length > 200, null, {timeout: 10000});
            const info = await p.evaluate(() => { const h = document.getElementById('iael-essai'); return {txt: h.textContent, sw: document.documentElement.scrollWidth, w: window.innerWidth, wide: [...h.querySelectorAll('*')].filter(e => !e.closest('.iael-scroll') && e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.className || e.tagName).slice(0, 5),
                bg: getComputedStyle(document.body).backgroundColor}; });
            assert.match(info.txt, /propriétaire|Propriétaire/); assert.match(info.txt, /Limite de dépense/); assert.match(info.txt, /Journal/);
            assert.ok(info.sw <= info.w + 1, `débordement : ${info.sw} > ${info.w} ${JSON.stringify(info.wide)}`);
            assert.deepEqual(info.wide, []);
            await p.screenshot({path: path.join(tmp, 'iael-390-sombre.png'), fullPage: false});
            await p.evaluate(() => document.getElementById('iael-essai')?.remove());
        });
        await t('fenêtre avant CHAQUE envoi : aperçu, chez qui, combien ; « Annuler » → rien ne part', async () => {
            const before = hitsOf('/v1/messages');
            const run = p.evaluate(() => { window.__iael = 'attente'; window.LCNDA_EXT.iaEnLigne.run({task: 'traduire', text: 'Anno Domini 1751 baptizatus est Petrus.'}).then(r => { window.__iael = r ? 'reçu' : 'rien'; }, e => { window.__iael = 'erreur ' + e.message; }); });
            await run;
            const dlg = await p.waitForSelector('dialog[open]', {timeout: 10000});
            const txt = await dlg.textContent();
            assert.match(txt, /Ce qui part, exactement/); assert.match(txt, /baptizatus est Petrus/); assert.match(txt, /Claude/); assert.match(txt, /Au plus|≈/);
            assert.match(txt, /Ne plus demander pendant cette session/);
            const box = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.getBoundingClientRect().right <= window.innerWidth + 1; });
            assert.equal(box, true, 'la fenêtre tient dans 390 px');
            await p.evaluate(() => { const d = document.querySelector('dialog[open]'); const b = [...d.querySelectorAll('button')].find(x => /Annuler|Fermer/.test(x.textContent)); b.click(); });
            await p.waitForFunction(() => window.__iael !== 'attente', null, {timeout: 10000});
            assert.equal(await p.evaluate(() => window.__iael), 'rien');
            assert.equal(hitsOf('/v1/messages'), before, 'Annuler : rien n’est parti');
        });
        await t('refus montré dans une fenêtre, sans case pour forcer', async () => {
            const before = fake.hits.length;
            await p.evaluate(() => { window.__iael = 'attente'; window.LCNDA_EXT.iaEnLigne.run({task: 'traduire', text: 'Il demeurait au 4 rue des Lilas.'}).then(r => { window.__iael = r ? 'reçu' : 'rien'; }, () => { window.__iael = 'erreur'; }); });
            const dlg = await p.waitForSelector('dialog[open]', {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return {txt: d.textContent, boxes: d.querySelectorAll('input[type=checkbox]').length}; });
            assert.match(r.txt, /Envoi refusé/); assert.match(r.txt, /adresse/); assert.equal(r.boxes, 0, 'aucune case pour forcer');
            await p.keyboard.press('Escape'); await sleep(200);
            assert.equal(fake.hits.length, before);
        });
        await t('kiosque (mode consultation) : 403 partout, le réglage dit « invité », aucune connexion', async () => {
            const k = await post('kiosk_enter', {password: 'essai1234'});
            assert.ok(!k.error, JSON.stringify(k));
            const before = fake.hits.length;
            const g = await api('iael_get'); assert.equal(g.guest, true); assert.equal(g.enabled, false); assert.ok(!g.providers);
            for (const a of ['iael_prepare', 'iael_send', 'iael_save', 'iael_models']) { const r = await post(a, {task: 'traduire', text: 'Anno Domini 1750.'}); assert.ok(r.error, a + ' ' + JSON.stringify(r)); }
            assert.equal(fake.hits.length, before);
            fs.rmSync(path.join(tmp, 'consultation.json'), {force: true}); for (const f of fs.readdirSync(tmp)) if (/^kiosk|consultation/.test(f)) fs.rmSync(path.join(tmp, f), {force: true});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); srv.close();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ IA en ligne : tout passe');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
