#!/usr/bin/env node
/* 🕵️ 🧩 Audit « zone D » : enquêtes (362 modèles, gestionnaire, 🧭 retrouver ses origines, 🔐 confidentielle / protégée),
 *  tableaux (suite A et B : recherche, rejeu, présentateur, verser dans l'enquête, modèles, fonds) et les 7 diagrammes.
 *  Un « utilisateur qui fait n'importe quoi » et des injections malveillantes :
 *   - écritures par GET (refusées), POST sans jeton (refusé), mode consultation (rien ne s'écrit) ;
 *   - imports piégés (énorme, __proto__, constructor, script, mauvais types), ids absurdes (tableau, négatif, « 1 OR 1=1 ») ;
 *   - injection SQL (guillemets, ' OR 1=1 --, ; DROP TABLE, % et _), regex catastrophique dans les recherches ;
 *   - 🔐 l'enquête confidentielle jamais visible en consultation (liste, recherche, panier, tableaux, lien vers une autre enquête, pistes),
 *     ni le contenu d'un dossier protégé sans son mot de passe ;
 *   - XSS (<img onerror>, <svg onload>, javascript:, guillemets) dans les noms de modèles, titres et contenus de tableaux, SVG exporté ;
 *   - navigateur : aucune erreur JS, aucune requête hors 127.0.0.1, double-clics, ↶ deux fois, ouvrir / fermer vite, 390 px, thème sombre.
 *  node tests/test-audit-enquetes-tableaux.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { if (process.env.AUD_ONLY && !new RegExp(process.env.AUD_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const XSS = '<img src=x onerror="window.__xss=1">"\'><svg onload="window.__xss=2"></svg>';
const SECRET = 'SECRET-DE-LA-MERE';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audd-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; $pdo = db();
$per = function ($f, $l, $g, $ls = 'deceased') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $g, $ls]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'louise' => $per('Louise', 'VALOMBRE', 'female'), 'eva' => $per('Eva', 'DURAND', 'female', 'living')];
$pdo->prepare("INSERT INTO investigations(person_id,title,question,known_facts,status) VALUES(?,?,?,?,'open')")->execute([$ids['pierre'], 'Le mariage de Pierre MAZAUD', 'Où Pierre s’est-il marié ?', '']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,question,known_facts,status) VALUES(?,?,?,?,'open')")->execute([$ids['louise'], 'Origines VALOMBRE ' . 'SECRET-DE-LA-MERE', 'CNAOP SECRET-DE-LA-MERE', 'SECRET-DE-LA-MERE']); $ids['conf'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,?,?,'open')")->execute([$ids['marie'], 'Dossier protégé LACOMBE', 'VERROU-QUESTION']); $ids['lock'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['conf'], 'lead', 'Lettre au CNAOP SECRET-DE-LA-MERE', 'to_explore']);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['lock'], 'lead', 'Piste VERROU-PISTE', 'to_explore']);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Tulle', 'to_explore']);
enqm_ensure($pdo);
$pdo->prepare('INSERT INTO investigation_conf(investigation_id, conf, tpl) VALUES(?,1,?)')->execute([$ids['conf'], 'origines']);
$pdo->prepare('INSERT INTO investigation_conf(investigation_id, conf, lock_hash) VALUES(?,1,?)')->execute([$ids['lock'], glock_hash('valombre-2026')]);
$enqueteBoard = function ($inv, $title, $text) use ($pdo) { $r = save_board($pdo, ['title' => $title, 'owner_type' => 'investigation', 'owner_id' => $inv, 'data' => ['items' => [['id' => 'n1', 'type' => 'note', 'x' => 0, 'y' => 0, 'w' => 200, 'h' => 120, 'text' => $text]]]]); return (int) ($r['id'] ?? $r['board']['id'] ?? 0); };
$ids['bconf'] = $enqueteBoard($ids['conf'], 'Tableau SECRET-DE-LA-MERE', 'note SECRET-DE-LA-MERE');
$ids['block'] = $enqueteBoard($ids['lock'], 'Tableau du dossier protégé', 'note VERROU-NOTE');
$ids['binv'] = $enqueteBoard($ids['inv'], 'Tableau du mariage', 'Une note ordinaire');
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const count = sql => Number(php(`echo (int) $pdo->query(${JSON.stringify(sql)})->fetchColumn();`));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    // une lecture « d'un inconnu » (sans séance : pas de mot de passe de dossier donné) ; renvoie le texte brut
    const raw = async (action, q = {}) => { const r = await fetch(base + 'api.php?' + new URLSearchParams({action, ...q})); return {status: r.status, text: await r.text()}; };
    // une réponse « propre » : pas de plantage PHP (une erreur claire en JSON, même avec le code 500 de l'app pour « introuvable »)
    const clean = r => { if (r.status < 500) return true; try { const j = JSON.parse(r.text); return typeof j.error === 'string' && !/Fatal|TypeError|Stack trace|\.php|SQLSTATE/i.test(j.error); } catch (_) { return false; } };
    const browser = await chromium.launch();
    const errs = [], outside = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // (le fond de carte, voulu, comme dans test-boards-plus-b.js)
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 60000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message, status: e.status})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message, status: e.status}; } }, [a, b]);
        // un POST brut (avec le jeton), pour lire le code HTTP : jamais 500 pour une bêtise
        const rawPost = (a, b, withCsrf = true) => p.evaluate(async ([x, y, w]) => { const r = await fetch('api.php?action=' + x, {method: 'POST', headers: {'Content-Type': 'application/json', ...(w ? {'X-CSRF-Token': window.LCNDA_APP.state.csrf} : {})}, body: typeof y === 'string' ? y : JSON.stringify(w ? {...y, csrf: window.LCNDA_APP.state.csrf} : y)}); return {status: r.status, text: await r.text()}; }, [a, b, withCsrf]);
        const M = (op, b = {}) => post('enquete_modeles', {op, ...b});

        /* ═════════ 1. écrire par GET, sans jeton ═════════ */
        await t('écritures par GET refusées ; POST sans jeton refusé ; rien n’est créé', async () => {
            const before = [count('SELECT count(*) FROM boards'), count("SELECT count(*) FROM enquete_modeles"), count('SELECT count(*) FROM investigation_items'), count('SELECT count(*) FROM board_snapshots')];
            for (const [a, q] of [['enquete_modeles', {op: 'save_mine', 'tpl[name]': 'GET'}], ['enquete_modeles', {op: 'import', file: '{}'}], ['enquete_modeles', {op: 'conf_set', investigation_id: ID.conf, conf: 0}],
                ['bpb_tpl_save', {name: 'GET'}], ['bpb_verser', {board_id: ID.binv, investigation_id: ID.inv}], ['boards_plus_a', {op: 'snapshot', board_id: ID.binv}], ['save_board', {title: 'GET'}], ['bpb_tpl_edit', {op: 'cancel', board_id: ID.binv}]]) {
                const r = await raw(a, q); assert.ok(r.status !== 200 || /error/.test(r.text), `${a} ${q.op || ''} par GET : ${r.status} ${r.text.slice(0, 120)}`);
            }
            for (const [a, b] of [['enquete_modeles', {op: 'save_mine', tpl: {name: 'Sans jeton'}}], ['save_board', {title: 'Sans jeton'}], ['bpb_tpl_save', {name: 'Sans jeton'}]]) {
                const r = await rawPost(a, b, false); assert.ok(r.status >= 400 && r.status < 500, `${a} sans jeton : ${r.status}`);
            }
            assert.deepStrictEqual([count('SELECT count(*) FROM boards'), count("SELECT count(*) FROM enquete_modeles"), count('SELECT count(*) FROM investigation_items'), count('SELECT count(*) FROM board_snapshots')], before);
        });

        /* ═════════ 2. imports et types faux ═════════ */
        await t('import de modèle piégé : énorme, script, mauvais format, __proto__ / constructor — refus clair ou nettoyé, jamais une erreur 500', async () => {
            const imp = file => rawPost('enquete_modeles', {op: 'import', file});
            const big = JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: 'Gros', question: 'x'.repeat(300000)}});
            for (const [what, f] of [['énorme', big], ['vide', ''], ['pas du JSON', '{{{'], ['autre format', JSON.stringify({format: 'autre', modele: {name: 'x'}})], ['script', JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: '<script>alert(1)</script>'}})],
                ['onerror', JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: 'a', use: '<img src=x onerror=alert(1)>'}})], ['javascript:', JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: 'a', items: [['link', 'x', 'to_explore', 'javascript:alert(1)']]}})],
                ['modele = texte', JSON.stringify({format: 'lcnda-modele-enquete', modele: 'x'})], ['nom = tableau', JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: ['a']}})], ['objet au lieu de texte', {format: 'lcnda-modele-enquete', modele: 5}]]) {
                const r = await imp(f); assert.ok(r.status < 500, `${what} : ${r.status} ${r.text.slice(0, 200)}`); assert.match(r.text, /"error"/, `${what} refusé : ${r.text.slice(0, 200)}`);
            }
            const tricky = JSON.stringify({format: 'lcnda-modele-enquete', modele: {name: 'Piégé MAZAUD', __proto__x: 1, constructor: {prototype: {pollue: 1}}, items: 'pas une liste', perso: {custom: [{kind: 'list', id: '__proto__', title: '__proto__', items: [{t: 'constructor'}]}], layout: {order: ['__proto__', 'constructor'], widths: {__proto__: '12'}}}, conf: 'oui', fam: '../../x', base: 'a b'}}).replace('"__proto__x"', '"__proto__"');
            const r = await imp(tricky); assert.ok(r.status < 500, r.text.slice(0, 200));
            const j = JSON.parse(r.text); assert.ok(j.id || j.result?.id, 'importé (nettoyé) : ' + r.text.slice(0, 200));
            const m = (await api('enquete_modeles', {op: 'list'})).mine.find(x => x.name === 'Piégé MAZAUD'); assert.ok(m);
            assert.deepStrictEqual(m.items, []); assert.strictEqual(m.fam, ''); assert.strictEqual(m.base, '');
            assert.strictEqual(await p.evaluate(() => ({}).pollue), undefined, 'aucune pollution de Object.prototype');
        });
        await t('types faux et ids absurdes (tableau, négatif, « 1 OR 1=1 », 1e99) : refus clair, jamais 500', async () => {
            const bad = [['save_board', {title: 'x', data: {items: 'pas une liste'}}], ['save_board', {title: 'x', data: 5}], ['save_board', {id: [1], title: 'x'}], ['save_board', {title: 'x', owner_type: 'investigation', owner_id: '1 OR 1=1'}],
                ['save_board', {title: 'x', data: {items: [{type: 'note', id: '__proto__', text: 'x', cmt: 'x', pins: 5, points: 'x', cells: 'x'}], layers: 'x', steps: 'x', view: 'x', links: 'x'}}],
                ['bpb_tpl_save', {name: 'x', data: {items: 'x'}}], ['bpb_tpl_save', {name: ['x'], data: 5}], ['bpb_tpl_save', {id: -5, name: 'x'}], ['bpb_tpl_migrate', {list: 'x'}], ['bpb_tpl_migrate', {list: [{id: 'a', items: 'x'}]}],
                ['bpb_verser', {board_id: ID.binv, investigation_id: ID.inv, rows: 'x'}], ['bpb_verser', {board_id: [ID.binv], investigation_id: {a: 1}, rows: [{key: ['x'], title: {a: 1}}]}], ['bpb_verser_undo', {board_id: ID.binv, ids: '1 OR 1=1'}],
                ['bpb_present_save', {board_id: ID.binv, steps: 'x'}], ['bpb_present_save', {board_id: ID.binv, steps: {a: 'x', b: {notes: ['x'], min: 'abc'}}, plan: 'beaucoup'}], ['bpb_snap', {board_id: ID.binv, cards: 'x'}], ['bpb_snap_set', {board_id: ID.binv, item: [1], mode: 'update'}],
                ['bpb_tpl_edit', {op: 'start', tkey: ['x'], board_id: 'abc'}], ['bpb_common_refuse', {board_id: 'x', key: ['y']}], ['boards_plus_a', {op: 'snapshot', board_id: 1e99, items: 'x'}],
                ['enquete_modeles', {op: 'save_mine', tpl: 'x'}], ['enquete_modeles', {op: 'save_mine', id: '../x', tpl: {name: 'a'}}], ['enquete_modeles', {op: 'save_mine', tpl: {name: 'Types faux', items: {a: 1}, perso: 'x', icon: ['x']}}], ['enquete_modeles', {op: 'order', ids: 'x'}],
                ['enquete_modeles', {op: 'conf_set', investigation_id: [ID.conf], conf: 0}], ['enquete_modeles', {op: 'lock_set', investigation_id: -1, password: ['a']}], ['enquete_modeles', {op: 'unlock', investigation_id: ID.lock, password: {a: 1}}], ['enquete_modeles', {op: 'migrate', models: 'x'}], ['enquete_modeles', {op: '__proto__'}]];
            for (const [a, b] of bad) { const r = await rawPost(a, b); assert.ok(r.status < 500, `${a} ${JSON.stringify(b).slice(0, 90)} → ${r.status} ${r.text.slice(0, 200)}`); }
            // l'enquête confidentielle l'est restée, le verrou aussi
            assert.strictEqual(count(`SELECT conf FROM investigation_conf WHERE investigation_id=${ID.conf}`), 1);
            assert.ok(php(`echo (string) $pdo->query('SELECT lock_hash FROM investigation_conf WHERE investigation_id=${ID.lock}')->fetchColumn();`).length > 10);
        });
        await t('un modèle de tableau « en cours » : un numéro de tableau absent ou nul ne supprime ni ne touche aucun autre tableau', async () => {
            const n0 = count('SELECT count(*) FROM boards');
            let r = await post('bpb_tpl_edit', {op: 'start', tkey: 'clues', board_id: 0}); assert.ok(r.error, 'numéro nul refusé : ' + JSON.stringify(r));
            r = await post('bpb_tpl_edit', {op: 'start', tkey: 'clues', board_id: 999999}); assert.ok(r.error, 'tableau inconnu refusé : ' + JSON.stringify(r));
            r = await post('bpb_tpl_edit', {op: 'cancel', board_id: 0}); assert.ok(r.error, 'annuler sans tableau : refusé');
            r = await post('bpb_tpl_edit', {op: 'save', board_id: 0, data: {items: []}}); assert.ok(r.error);
            assert.strictEqual(count('SELECT count(*) FROM boards'), n0, 'aucun tableau supprimé');
        });

        /* ═════════ 3. injection SQL, regex catastrophique ═════════ */
        await t('injection SQL et jokers dans les recherches : rien ne casse, rien ne sort en trop, la base reste entière', async () => {
            const nPers = count('SELECT count(*) FROM persons'), nB = count('SELECT count(*) FROM boards');
            for (const s of ["' OR 1=1 --", "'; DROP TABLE boards; --", '" OR ""="', '%', '_', '%%%', '\\', "MAZAUD') UNION SELECT 1,2,3--", 'a'.repeat(5000)]) {
                for (const [a, q] of [['boards', {q: s}], ['boards_plus_a', {op: 'search', q: s}], ['investigations', {q: s, status: 'all'}], ['enquetes_plus', {op: 'pistes', q: s}], ['tout_chercher', {q: s}]]) {
                    const r = await raw(a, q); assert.ok(clean(r), `${a} « ${s.slice(0, 30)} » : ${r.status} ${r.text.slice(0, 160)}`);
                }
                const b = JSON.parse((await raw('boards', {q: s})).text).boards || [];
                if (/OR|UNION|%|_/.test(s) && s !== '_') assert.ok(b.length === 0 || s === '%' || s === '%%%', `« ${s} » ne trouve rien de plus : ${b.length}`);
            }
            for (const [a, q] of [['board', {id: "1 OR 1=1"}], ['board', {id: '-1'}], ['board', {'id[]': '1'}], ['enquetes_plus', {op: 'kinv', iid: "1' OR '1'='1"}], ['bpb_leads', {board_id: '1;DROP', investigation_id: 'x'}], ['boards_plus_a', {op: 'history', id: '1e99'}], ['enquetes_plus', {op: 'pistes', sort: 'id; DROP TABLE x', kind: "' OR 1=1"}]]) {
                const r = await raw(a, q); assert.ok(clean(r), `${a} ${JSON.stringify(q)} : ${r.status} ${r.text.slice(0, 160)}`);
            }
            assert.strictEqual(count('SELECT count(*) FROM persons'), nPers); assert.strictEqual(count('SELECT count(*) FROM boards'), nB);
        });
        await t('regex catastrophique (ReDoS) dans les recherches des tableaux et des modèles : réponse rapide', async () => {
            const evil = '(a+)+$' + 'a'.repeat(40) + '!';
            const t0 = Date.now(); await raw('boards_plus_a', {op: 'search', q: evil}); await raw('boards', {q: evil}); await raw('enquetes_plus', {op: 'pistes', q: evil});
            assert.ok(Date.now() - t0 < 5000, 'serveur : ' + (Date.now() - t0) + ' ms');
            await p.evaluate(() => window.LCNDA_EXT.enqModeles?.loadData?.());
            const t1 = Date.now(); const n = await p.evaluate(s => { const E = window.LCNDA_EXT.enqModeles; return E?.search ? (E.search(s) || []).length : 0; }, evil);
            assert.ok(Date.now() - t1 < 2000, 'navigateur : ' + (Date.now() - t1) + ' ms (' + n + ')');
        });

        /* ═════════ 4. 🔐 confidentielle / protégée ═════════ */
        const leakOf = async () => {
            const out = [];
            const check = async (what, a, q) => { const r = await raw(a, q); if (r.text.includes(SECRET)) out.push(what); };
            await check('liste des enquêtes', 'investigations', {status: 'all'});
            await check('recherche', 'tout_chercher', {q: 'CNAOP'});
            await check('recherche (titre)', 'tout_chercher', {q: 'VALOMBRE'});
            await check('panier : enquêtes de la personne', 'cx_person_investigations', {person_id: ID.louise});
            await check('panier : toutes les enquêtes', 'cx_person_investigations', {});
            await check('lien vers une autre enquête', 'enquetes_plus', {op: 'kinv', iid: ID.conf});
            await check('pistes', 'enquetes_plus', {op: 'pistes'});
            await check('liste des tableaux', 'boards', {});
            await check('tableau ouvert', 'board', {id: ID.bconf});
            await check('tableaux liés', 'boards_linked', {kind: 'investigation', id: ID.conf});
            await check('chercher dans les tableaux', 'boards_plus_a', {op: 'search', q: 'SECRET'});
            await check('rejeu du tableau', 'boards_plus_a', {op: 'history', id: ID.bconf});
            await check('détail', 'investigation', {id: ID.conf});
            await check('fiche de la personne', 'person', {id: ID.louise});
            return out;
        };
        await t('🔐 en consultation : l’enquête confidentielle (🧭 origines) n’apparaît nulle part, et rien ne s’écrit', async () => {
            php(`kiosk_enter(['password' => 'kiosque-1234']);`);
            try {
                { const l = await leakOf(); assert.deepStrictEqual(l, [], 'fuites en consultation : ' + l.join(' | ')); }
                for (const [a, b] of [['save_board', {title: 'K'}], ['enquete_modeles', {op: 'save_mine', tpl: {name: 'K'}}], ['enquete_modeles', {op: 'conf_set', investigation_id: ID.conf, conf: 0}], ['bpb_tpl_save', {name: 'K'}], ['bpb_verser', {board_id: ID.bconf, investigation_id: ID.conf, rows: [{key: 'n1', title: 'K'}]}]]) {
                    const r = await rawPost(a, b); assert.ok(r.status >= 400 && r.status < 500, `${a} en consultation : ${r.status}`);
                }
            } finally { php(`@unlink(kiosk_path());`); }
            assert.strictEqual(count(`SELECT conf FROM investigation_conf WHERE investigation_id=${ID.conf}`), 1);
        });
        await t('🔐 dossier protégé par un mot de passe : sans le mot de passe, ni son tableau, ni ses pistes, ni sa question ne sortent', async () => {
            const out = [];
            const check = async (what, a, q) => { const r = await raw(a, q); if (/VERROU-/.test(r.text)) out.push(what); };
            await check('détail', 'investigation', {id: ID.lock});
            await check('lien vers une autre enquête', 'enquetes_plus', {op: 'kinv', iid: ID.lock});
            await check('pistes', 'enquetes_plus', {op: 'pistes'});
            await check('tableau ouvert', 'board', {id: ID.block});
            await check('chercher dans les tableaux', 'boards_plus_a', {op: 'search', q: 'VERROU'});
            await check('rejeu du tableau', 'boards_plus_a', {op: 'history', id: ID.block});
            await check('panier : ses pistes', 'cx_person_investigations', {person_id: ID.marie});
            assert.deepStrictEqual(out, [], 'fuites sans mot de passe : ' + out.join(' | '));
            // avec le mot de passe (cette séance) : tout revient
            const u = await M('unlock', {investigation_id: ID.lock, password: 'valombre-2026'}); assert.ok(u.ok, JSON.stringify(u));
            const b = await api('board', {id: ID.block}); assert.ok(!b.error && JSON.stringify(b).includes('VERROU-NOTE'), 'après le mot de passe, le tableau s’ouvre');
            const k = await api('enquetes_plus', {op: 'kinv', iid: ID.lock}); assert.strictEqual(k.hidden, 0);
        });

        /* ═════════ 5. navigateur : XSS, n'importe quoi ═════════ */
        await p.waitForFunction(() => window.LCNDA_EXT?.enqModeles && window.LCNDA_EXT?.openBoardById, null, {timeout: 30000}).catch(() => {});
        await t('XSS : nom de modèle, titres et contenus de tableau, SVG exporté — rien ne s’exécute, rien d’actif dans le SVG', async () => {
            const sm = await M('save_mine', {tpl: {name: 'Modèle ' + XSS, icon: '<b>', use: XSS, question: XSS, title: XSS, items: [['link', XSS, 'to_explore', 'javascript:alert(1)'], ['lead', '"><img src=x onerror=window.__xss=3>', 'to_explore', '']]}});
            assert.ok(sm.id, JSON.stringify(sm));
            const items = [{id: 'a1', type: 'note', x: 0, y: 0, w: 220, h: 140, text: XSS}, {id: 'a2', type: 'text', x: 260, y: 0, w: 220, h: 60, text: '</script><script>window.__xss=4</script>'},
                {id: 'a3', type: 'frame', x: -50, y: 200, w: 500, h: 300, title: XSS, side: 'pour" onmouseover="window.__xss=5'}, {id: 'a4', type: 'checklist', x: 0, y: 520, w: 260, h: 140, title: XSS, checks: [{t: XSS, done: false}]},
                {id: 'a5', type: 'table', x: 300, y: 520, w: 300, h: 140, cells: [['=HYPERLINK("http://x")', '+1', '-1', '@SUM(A1)'], [XSS, '']]}, {id: 'a6', type: 'link', x: 0, y: 700, w: 200, h: 60, title: XSS, url: 'javascript:alert(1)'},
                {id: 'a7', type: 'line', points: [[0, 0], [200, 200]], text: XSS, from: 'a1', to: 'a2'}, {id: 'a8', type: 'person', x: 650, y: 0, w: 200, h: 80, person_id: ID.eva}, {id: 'a9', type: 'tag', x: 650, y: 120, w: 120, h: 30, text: XSS, fill: 'red;background:url(javascript:alert(1))'},
                {id: 'a10', type: 'note', x: 99999, y: -99999, w: 100, h: 100, text: '🧬🧭👪 '.repeat(500) + 'x'.repeat(19000)}];
            const sb = await post('save_board', {title: 'Tableau ' + XSS, icon: '<i>', owner_type: 'investigation', owner_id: ID.inv, data: {items, layers: [{id: 'l1', name: XSS}], bg: 'javascript:alert(1)', bgColor: 'red;x', bgFond: {k: '<svg onload=alert(1)>'}}});
            const bid = sb.id || sb.board?.id; assert.ok(bid, JSON.stringify(sb).slice(0, 200));
            await p.evaluate(x => window.LCNDA_EXT.openBoardById(x), bid);
            await p.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, {timeout: 20000}); await sleep(1500);
            const svg = await p.evaluate(async () => window.LCNDA_EXT.boardsPlusA.boardSvg(window.LCNDA_EXT.boardsInternals.current, {photos: false}));
            { const bad = svg.match(/<script|\son[a-z]+\s*=\s*["']|javascript:|<img|<foreignObject/i); assert.ok(!bad, 'SVG sans rien d’actif : ' + (bad ? svg.slice(Math.max(0, bad.index - 200), bad.index + 100) : '')); }
            assert.match(svg, /&lt;img src=x/, 'le texte reste lisible (échappé)');
            // rejeu, présentateur, sortir vite
            await p.evaluate(async () => { const c = window.LCNDA_EXT.boardsInternals.current; const A = window.LCNDA_EXT.boardsPlusA; await A.startReplay(c); A.stopReplay?.(c); A.stopReplay?.(c); });
            await p.evaluate(() => { const c = window.LCNDA_EXT.boardsInternals.current, B = window.LCNDA_EXT.boardsPlusB; try { B.presentStart(c); } catch (_) {} B.presentEnd(); B.presentEnd(); });
            await sleep(500);
            assert.ok(!(await p.evaluate(() => document.querySelector('img[src="x"], svg[onload]'))), 'aucune balise injectée dans la page');
            assert.strictEqual(await p.evaluate(() => window.__xss), undefined, 'aucun script injecté exécuté');
            // ↶ deux fois, double-clic, Échap répété
            await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            // le gestionnaire et le choix d'un modèle, ouverts / fermés vite
            for (let i = 0; i < 3; i++) { await p.evaluate(() => { window.LCNDA_EXT.enqModeles.openManager(); }); await sleep(150); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); }
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore?.(true)); await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager());
            await p.waitForFunction(() => /Modèle &lt;img/.test(document.querySelector('dialog[open]')?.innerHTML || ''), null, {timeout: 10000}).catch(() => {});
            const mgr = await p.evaluate(() => document.querySelector('dialog[open]')?.innerHTML || '');
            assert.match(mgr, /Modèle &lt;img/, 'le nom du modèle est affiché comme du texte : ' + mgr.slice(0, 100));
            const q = await p.$('dialog[open] input[type="search"], dialog[open] [data-enqm-q]'); if (q) { await q.fill('(a+)+$[' + XSS); await sleep(400); await q.fill(''); }
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            assert.strictEqual(await p.evaluate(() => window.__xss), undefined, 'aucun script injecté exécuté (gestionnaire)');
        });
        await t('n’importe quoi dans l’enquête : ouvrir une enquête inconnue, confidentielle, protégée ; verser deux fois ; ↶ deux fois', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = 987654; A.setModule('enquetes'); }); await sleep(1500);
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.currentInvestigationId = i; A.setModule('enquetes'); }, ID.conf); await sleep(1500);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentInvestigationId = 0; A.setModule('enquetes'); }); await sleep(1000);
            const rows = [{key: 'a1', title: 'Hypothèse ' + XSS, hyp: 'todo'}, {key: 'a4:0', kind: 'todo', title: 'À faire'}];
            const r1 = await post('bpb_verser', {board_id: ID.binv, investigation_id: ID.inv, rows}); const r2 = await post('bpb_verser', {board_id: ID.binv, investigation_id: ID.inv, rows});
            assert.strictEqual(r1.ids.length, 2); assert.strictEqual(r2.ids.length, 0, 'rien n’est versé deux fois');
            const w = await post('bpb_verser', {board_id: ID.binv, investigation_id: ID.conf, rows}); assert.ok(w.error, 'pas dans une autre enquête');
            const u1 = await post('bpb_verser_undo', {board_id: ID.binv, ids: r1.ids}); const u2 = await post('bpb_verser_undo', {board_id: ID.binv, ids: r1.ids});
            assert.strictEqual(u1.removed, 2); assert.strictEqual(u2.removed, 0);
            const other = await post('bpb_verser_undo', {board_id: ID.bconf, ids: [1, 2, 3]}); assert.strictEqual(other.removed, 0, 'un autre tableau ne retire rien');
            assert.strictEqual(count(`SELECT count(*) FROM investigation_items WHERE investigation_id=${ID.inv}`), 1);
        });
        await t('les 7 diagrammes : base presque vide, dates absurdes (an 0, 9999, « vers 1784 ») — aucune erreur', async () => {
            php(String.raw`$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Zéro','MAZAUD','male','deceased'),('Futur','LACOMBE','female','deceased')");
                $t = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
                foreach ([['0', 0], ['9999', 9999], ['vers 1784', 1784], ['31/02/1850', 1850]] as $i => [$d, $y]) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([1 + $i % 4, $t, $d, $y]); }`);
            const kinds = await p.evaluate(() => window.LCNDA_EXT.diagramPlus7?.KINDS || []);
            assert.ok(kinds.length >= 6, 'les 6 + l’éventail X : ' + kinds.join(','));
            for (const k of [...kinds, 'fanx']) {
                await p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { try { d.close?.(); } catch (_) {} d.remove(); }));
                await p.evaluate(kind => window.LCNDA_EXT.openDiagramEditor(null, kind === 'fanx' ? {spec: {kind: 'fan', preset: 'xchr', o: {}}} : {kind}), k);
                await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', {timeout: 20000});
                const html = await p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
                assert.doesNotMatch(html, /NaN|undefined|Infinity/, k + ' : pas de NaN / undefined');
            }
            await p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { try { d.close?.(); } catch (_) {} d.remove(); }));
        });
        await t('390 px et thème sombre : le gestionnaire des modèles et un tableau ne débordent pas', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.emulateMedia({colorScheme: 'dark'}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await sleep(1200);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'gestionnaire : pas de débord');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(x => window.LCNDA_EXT.openBoardById(x), ID.binv); await sleep(2000);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'tableau : pas de débord');
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('rien de cassé ensuite : aucune erreur JS, aucun appel hors 127.0.0.1, l’app répond', async () => {
            const r = await api('investigations', {status: 'all'}); assert.ok(Array.isArray(r.investigations));
            const b = await api('boards', {}); assert.ok(Array.isArray(b.boards));
            assert.deepStrictEqual(errs, [], 'erreurs JS');
            assert.deepStrictEqual(outside, [], 'requêtes hors de l’ordinateur');
        });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
