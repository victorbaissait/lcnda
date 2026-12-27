'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, dix outils de plus : 🧰 Boîte à outils d'un dossier      node tests/test-successoral-plus3.js
 *     (port SP3_PORT ou 20870 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp3-*.png)
 *  1. sans serveur : quotes-parts exactes (1/3, 50 %, 0,25 ; somme = 1 sinon « il manque » / « de trop »), fin de conservation
 *     (29 février), échéance d'une concession, dettes et actif, rentabilité, tournée imprimable (tout échappé), ↑ ↓ ;
 *     les trois réglages nouveaux (la valeur conseillée d'abord) ;
 *  2. le serveur : 🏦 demandes et liste de contrôle · 🌍 pièces (valeurs inconnues écartées) · 🏠 quote-part illisible refusée ·
 *     🏚 étapes datées · 💼 honoraires attendus · 🗄 date de fin, liste à purger, purge puis ↶ (tout revient), purge définitive
 *     après le délai · ⚱️ · 🧾 · 🤝 · 🧭 ordre, plan à la commune (base de l'app seulement), registre « Qui a vu quoi »,
 *     adresses retirées à l'archivage · ↶ d'une modification et d'une suppression · mode consultation : rien ne se lit ni ne s'écrit ;
 *  3. le navigateur (Playwright) à 1440, 390 et 390 en sombre : les dix outils s'ouvrent, ＋ puis « ↶ Annuler », purge puis
 *     « ↶ Annuler », 🙈 écran partagé (noms et montants masqués), mode consultation (rien de montré), pas de défilement de côté,
 *     aucune erreur JavaScript, un nom piégé jamais exécuté.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/heritage-successoral-plus3-core.js');
const C2 = require('../assets/js/heritage-successoral-plus2-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
const XSS = '<img src=x onerror=window.__xss=1>';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };

(async () => {
    /* ═════ 1. sans serveur ═════ */
    await t('🏠 quotes-parts : 1/3, 50 %, 0,25 exactes ; la somme doit faire 1 (sinon « il manque » ou « de trop ») ; valeur d’une part', () => {
        assert.deepEqual(C.shareSum([{frac: '1/2'}, {frac: '1/4'}, {frac: '25 %'}]).ok, true);
        assert.deepEqual(C.shareSum([{frac: '1/3'}, {frac: '1/3'}, {frac: '1/3'}]).ok, true, 'trois tiers font exactement 1 (pas 0,999…)');
        const m = C.shareSum([{frac: '1/3'}, {frac: '1/3'}]); assert.equal(m.ok, false); assert.equal(m.sum, '2/3'); assert.equal(m.missing, '1/3');
        const o = C.shareSum([{frac: '0,5'}, {frac: '2/3'}]); assert.equal(o.over, '1/6');
        assert.deepEqual(C.shareSum([{frac: 'x'}, {frac: '1'}]).bad, [0], 'illisible signalé');
        assert.equal(C.shareSum([]).empty, true);
        assert.equal(C.parseFrac('1/0'), null); assert.equal(C.fracStr(C.parseFrac('6/8')), '3/4'); assert.equal(C.fracStr(C.parseFrac('12,5 %')), '1/8');
        assert.equal(C.partValue(10000, '1/3'), 3333); assert.equal(C.partValue(10000, '2/3'), 6667);
    });
    await t('🗄 fin de conservation = clôture + N ans (29 février → 28) ; ⚱️ échéance d’une concession (perpétuelle : jamais)', () => {
        assert.equal(C.addYears('2024-02-29', 5), '2029-02-28'); assert.equal(C.addYears('2024-02-29', 4), '2028-02-29');
        assert.deepEqual(C.retention('2020-01-10', 5, '2026-12-04').due, true); assert.equal(C.retention('2024-01-10', 5, '2026-12-04').due, false); assert.equal(C.retention('', 5, '2026-12-04').until, '');
        assert.equal(C.concEnd({duree: '30', debut: '1997-05-01'}, '2026-12-04').end, '2027-05-01'); assert.equal(C.concEnd({duree: '30', debut: '1997-05-01'}, '2026-12-04').state, 'soon');
        assert.equal(C.concEnd({duree: '15', debut: '2000-01-01'}, '2026-12-04').state, 'past');
        assert.equal(C.concEnd({duree: 'perpetuelle', debut: '1950-01-01', echeance: '2000-01-01'}, '2026-12-04').state, 'perpetual');
        assert.equal(C.concEnd({duree: 'temporaire', echeance: '2030-06-01'}, '2026-12-04').computed, false, 'tapée : gardée');
    });
    await t('🧾 dettes : restant dû, payé, contesté, actif tapé ou estimé (biens + comptes trouvés), « dettes > actif » ; 💼 rentabilité', () => {
        const d = C.debts([{amount_cents: 100000, status: 'declaree'}, {amount_cents: 20000, status: 'contestee'}, {amount_cents: 5000, status: 'payee'}], null, [{value_cents: 50000}], [{status: 'trouve', amount_cents: 30000}, {status: 'demande', amount_cents: 99999}]);
        assert.deepEqual([d.open, d.paid, d.contested, d.actif, d.balance, d.over], [120000, 5000, 20000, 80000, -40000, true]);
        assert.equal(C.debts([], 500000).actifTyped, true);
        const r = C.rentability([{kind: 'time', minutes: 600}, {kind: 'cost', amount_cents: 20000}, {kind: 'percent'}], {rate: 60, expected: 150000});
        assert.deepEqual([r.hours, r.costs, r.timeValue, r.net, r.perHour, r.margin, r.level], [10, 20000, 60000, 130000, 13000, 70000, 'ok']);
        assert.equal(C.rentability([{kind: 'cost', amount_cents: 300}], {expected: 100}).level, 'loss');
        assert.equal(C.rentability([], {commissions: 5000}).expectedFrom, 'commissions');
        assert.equal(C.rentability([]).level, 'unknown');
    });
    await t('🧭 tournée imprimable : tout échappé, mention « à ne pas diffuser » ; ↑ ↓ comme le serveur', () => {
        const h = C.tourHtml([{who: XSS, address: '3 rue Basse', cp: '19760', city: 'Naves', done: 1}], {title: 'Tournée'});
        assert.ok(!h.includes('<img src=x')); assert.match(h, /&lt;img/); assert.match(h, /19760 Naves/); assert.match(h, /à ne pas diffuser/);
        assert.deepEqual(C.move([1, 2, 3], 3, -1), [1, 3, 2]); assert.deepEqual(C.move([1, 2, 3], 1, -1), [1, 2, 3]);
    });
    await t('réglages : 🗄 conservation (5 ans), 💼 coût d’une heure (60 €), 🧭 plan (à la commune) — la valeur conseillée d’abord, une aide chacun', () => {
        for (const [k, v] of Object.entries({keep_years: 5, rent_rate: 60, tour_map: 'commune'})) assert.equal(C2.DEFAULTS[k], v, k);
        for (const it of C2.SPEC.slice(-3).flatMap(g => g.items)) { assert.ok(it.help.length > 20); assert.equal(String(it.options[0][0]), String(it.def)); }
        assert.equal(C.TOOLS.length, 10, 'dix outils');
        assert.equal(C.LINKS.ciclade, 'https://ciclade.caissedesdepots.fr/'); assert.match(C.LINKS.agira, /^https:\/\/www\.agira\.asso\.fr\//);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-plus3-'));
    const dir = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased'],[2,'Luc','MAZAUD','male','living'],[3,'Claire','DURAND','female','living'],[4,'<img src=x onerror=window.__xss=1>','MAZAUD','female','living'],[5,'Paul','LACOMBE','male','deceased'],[6,'Rose','LACOMBE','female','living'],[7,'Henri','DURAND','male','deceased'],[8,'Marthe','VALOMBRE','female','deceased']] as $r) { $ins->execute($r); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.2667,1.7667),(2,'Brive',45.1589,1.5331),(3,'Naves',45.31,1.77)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,1)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']); $ev->execute([5, $tag('DEAT'), '2 janvier 2018', 2018, '2018-01-02']); $ev->execute([7, $tag('DEAT'), '4 mai 2017', 2017, '2017-05-04']); $ev->execute([8, $tag('DEAT'), '9 juin 2016', 2016, '2016-06-09']);
foreach ([2 => 1970, 3 => 1972, 4 => 1975, 6 => 1950] as $pid => $y) { $ev->execute([$pid, $tag('BIRT'), (string) $y, $y, null]); }
$pdo->exec("INSERT INTO families(id,partner1_id) VALUES(100,1),(101,5)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3),(100,4),(101,6)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP3_PORT) || 20870;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const api = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } }); const txt = await r.text(); try { return JSON.parse(txt.replace(/^﻿/, '')); } catch (_) { return { _raw: txt, _status: r.status }; } };
    const get = async (op, q = {}) => api('successoral', { op, ...q });
    const post = async (body, action = 'successoral_write') => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async body => { const r = await post(body); assert.equal(r.status, 200, `${body.op} : ${JSON.stringify(r.body)}`); return r.body.result; };
    const bad = async (body, re) => { const r = await post(body); assert.equal(r.status, 422, `${body.op} devait être refusé : ${JSON.stringify(r.body)}`); if (re) assert.match(r.body.error || '', re); return r.body; };
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: appRoot, encoding: 'utf8', env });
    const p3 = async id => (await get('get', { id })).p3;
    const item = (tool, data, case_id) => w({ op: 'p3_item_save', case_id, tool, data });
    let A = 0, B = 0;
    try {
        await t('serveur : un dossier, la boîte à outils vide (tables créées sans migration numérotée : toujours 115)', async () => {
            A = (await w({ op: 'save', deceased_id: 1 })).id; B = (await w({ op: 'save', deceased_id: 5 })).id;
            const x = await p3(A); assert.deepEqual(Object.keys(x.items).sort(), ['bien', 'compte', 'conc', 'desac', 'dette', 'etranger', 'visite']); assert.equal(x.keep.closed_on, '');
            const v = php(`echo (int) $pdo->query('PRAGMA user_version')->fetchColumn(), '|', (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE name IN ('succ_p3_items','succ_p3_undo')")->fetchColumn();`).stdout.trim();
            assert.equal(v, '115|2');
        });
        await t('serveur : 🏦 comptes et contrats — une demande, la liste de contrôle datée, ↶ d’une modification et d’une suppression', async () => {
            const r = await item('compte', { kind: 'assurance_vie', org: 'Assurances VALOMBRE', ref: 'AV-778', status: 'demande', asked_on: '2026-11-02', amount_cents: '' }, A);
            await w({ op: 'p3_meta_save', case_id: A, key: 'accounts', value: { ciclade: '2026-11-03', agira: '2026-11-03', inconnu: '2026-11-03' } });
            let x = await p3(A); assert.equal(x.items.compte[0].org, 'Assurances VALOMBRE'); assert.equal(x.items.compte[0].amount_cents, null); assert.deepEqual(x.accounts, { ciclade: '2026-11-03', agira: '2026-11-03' }, 'une case inconnue est écartée');
            const e = await w({ op: 'p3_item_save', case_id: A, tool: 'compte', id: r.id, data: { ...x.items.compte[0], status: 'trouve', amount_cents: 1840000 } });
            assert.equal(e.prev.status, 'demande');
            await w({ op: 'p3_item_undo_edit', case_id: A, tool: 'compte', id: r.id, prev: e.prev }); x = await p3(A); assert.equal(x.items.compte[0].status, 'demande', '↶ remet l’avant');
            await w({ op: 'p3_item_delete', case_id: A, id: r.id }); assert.equal((await p3(A)).items.compte.length, 0);
            await w({ op: 'p3_item_restore', case_id: A, id: r.id }); assert.equal((await p3(A)).items.compte.length, 1, '↶ remet la ligne');
            await bad({ op: 'p3_item_save', case_id: A, tool: 'compte', data: { org: '' } }, /Il manque l’essentiel/);
            await bad({ op: 'p3_item_save', case_id: A, tool: 'nimporte', data: { org: 'x' } }, /Outil inconnu/);
            await bad({ op: 'p3_item_save', case_id: A, tool: 'compte', data: { org: 'x', asked_on: '2026-02-31' } }, /Date incorrecte/);
        });
        await t('serveur : 🌍 héritier à l’étranger — pays, pièces demandées et reçues (valeurs inconnues écartées), état', async () => {
            await item('etranger', { person_id: 3, country: 'Canada', needs: ['apostille', 'traduction', 'piratage'], done: ['apostille'], status: 'en_cours' }, A);
            const x = (await p3(A)).items.etranger[0]; assert.deepEqual(x.needs, ['apostille', 'traduction']); assert.deepEqual(x.done, ['apostille']); assert.equal(x.person_id, 3);
        });
        await t('serveur : 🏠 bien en indivision — quotes-parts gardées telles quelles (la somme est vérifiée à l’écran), quote-part illisible refusée', async () => {
            await item('bien', { label: 'Maison de Naves', kind: 'immeuble', value_cents: 18000000, parts: [{ name: 'Luc MAZAUD', person_id: 2, frac: '1/3' }, { name: 'Claire DURAND', person_id: 3, frac: '1/3' }] }, A);
            const x = (await p3(A)).items.bien[0]; assert.equal(x.parts.length, 2); assert.equal(C.shareSum(x.parts).missing, '1/3', 'il manque un tiers : un avertissement, pas un refus');
            await bad({ op: 'p3_item_save', case_id: A, tool: 'bien', data: { label: 'x', parts: [{ name: 'a', frac: 'un tiers' }] } }, /Quote-part incorrecte/);
        });
        await t('serveur : 🏚 succession vacante — étapes datées, note ; date incorrecte refusée ; 💼 honoraires attendus', async () => {
            await w({ op: 'p3_meta_save', case_id: B, key: 'vac', value: { steps: { constat: '2026-10-01', requete: '2026-10-20', inconnu: '2026-10-21' }, note: 'Tribunal judiciaire de Tulle' } });
            const x = await p3(B); assert.deepEqual(x.vac.steps, { constat: '2026-10-01', requete: '2026-10-20' }); assert.equal(x.vac.note, 'Tribunal judiciaire de Tulle');
            await bad({ op: 'p3_meta_save', case_id: B, key: 'vac', value: { steps: { constat: 'hier' } } }, /Date incorrecte/);
            await bad({ op: 'p3_meta_save', case_id: B, key: 'piratage', value: 1 }, /Réglage inconnu/);
            await w({ op: 'p3_meta_save', case_id: A, key: 'rent', value: { expected_cents: 250000, received_cents: '', note: '' } });
            assert.equal((await p3(A)).rent.expected_cents, 250000);
        });
        await t('serveur : ⚱️ concession, 🧾 dette et actif, 🤝 désaccord — gardés et relus', async () => {
            await item('conc', { cimetiere: 'Cimetière de Naves', emplacement: 'Carré B, n° 12', titulaire: 'Jean MAZAUD', ayants: 'Luc MAZAUD\nClaire DURAND', duree: '30', debut: '1997-05-01' }, A);
            await item('dette', { creancier: 'EHPAD Les Tilleuls', nature: 'Frais d’hébergement', amount_cents: 420000, status: 'declaree' }, A);
            await item('desac', { day: '2026-11-15', subject: 'La vente de la maison de Naves', parties: 'Luc MAZAUD et Claire DURAND', step: 'mediation_proposee', status: 'ouvert' }, A);
            await w({ op: 'p3_meta_save', case_id: A, key: 'actif', value: 9000000 });
            const x = await p3(A); assert.equal(x.items.conc[0].duree, '30'); assert.equal(x.items.dette[0].amount_cents, 420000); assert.equal(x.items.desac[0].step, 'mediation_proposee'); assert.equal(x.actif, 9000000);
            await bad({ op: 'p3_item_save', case_id: A, tool: 'dette', data: { creancier: 'x', amount_cents: 'beaucoup' } }, /Montant incorrect/);
        });
        await t('serveur : 🧭 tournée — ordre ↑ ↓, plan à la commune d’après la base (une commune inconnue reste hors du plan), impression notée sans adresse', async () => {
            const v1 = await item('visite', { who: 'Mairie de Naves', address: 'Place de la mairie', cp: '19460', city: 'Naves' }, A);
            const v2 = await item('visite', { who: 'Rose LACOMBE', address: '3 rue Basse', cp: '19000', city: 'Tulle', when: '2026-12-10' }, A);
            const v3 = await item('visite', { who: 'Archives', city: 'Ville-Inventée' }, A);
            const mv = await w({ op: 'p3_item_move', case_id: A, id: v2.id, dir: -1 }); assert.deepEqual(mv.order, [v2.id, v1.id, v3.id]);
            const m = await get('p3_tour_map', { case_id: A }); assert.deepEqual(m.points.map(p => [p.n, p.city]), [[1, 'Tulle'], [2, 'Naves']]); assert.deepEqual(m.off.map(o => o.n), [3]);
            await w({ op: 'p3_print', what: 'tour', case_id: A });
            const log = JSON.parse(php(`echo json_encode($pdo->query("SELECT what, obj_label FROM access_log WHERE what='succ_tour'")->fetchAll(PDO::FETCH_ASSOC));`).stdout);
            assert.equal(log.length, 1); assert.doesNotMatch(JSON.stringify(log), /rue Basse/, 'jamais une adresse dans le registre');
        });
        await t('serveur : 🗄 conservation — date de fin (clôture + durée), liste à purger, purge puis ↶ (tout revient), purge définitive après le délai', async () => {
            await item('visite', { who: 'Notaire', address: '1 quai', city: 'Tulle' }, B);
            await item('dette', { creancier: 'Banque VALOMBRE', amount_cents: 1000 }, B);
            await bad({ op: 'p3_purge', case_id: B }, /Seul un dossier clos/);
            await w({ op: 'state', id: B, state: 'clos' });
            let k = (await p3(B)).keep; assert.equal(k.closed_on, new Date().toISOString().slice(0, 10).slice(0, 4) + k.closed_on.slice(4), 'clôture lue au journal'); assert.equal(k.due, false); assert.equal(k.years, 5);
            await w({ op: 'p3_meta_save', case_id: B, key: 'keep', value: { years: 2, closed_on: '2019-03-01' } });
            k = (await p3(B)).keep; assert.deepEqual([k.until, k.due, k.years_own], ['2021-03-01', true, true]);
            await bad({ op: 'p3_meta_save', case_id: B, key: 'keep', value: { years: 99 } }, /Durée incorrecte/);
            const list = (await get('p3_purge_list')).items; assert.deepEqual(list.map(x => [x.id, x.due]), [[B, true]]);
            const before = (await p3(B)).items;
            const pg = await w({ op: 'p3_purge', case_id: B }); assert.ok(pg.count >= 2); assert.equal(pg.minutes, 15);
            let x = await p3(B); assert.equal(x.items.visite.length + x.items.dette.length, 0); assert.ok(x.keep.purged_at); assert.equal((await get('p3_purge_list')).items.length, 0, 'plus dans la liste');
            await bad({ op: 'p3_item_save', case_id: B, tool: 'dette', data: { creancier: 'x' } }, /purgé/); // purgé : la boîte ne s’écrit plus, seul ↶ remet les lignes
            await bad({ op: 'p3_meta_save', case_id: B, key: 'actif', value: 5 }, /purgé/);
            await bad({ op: 'p3_purge', case_id: B }, /déjà purgé/);
            const j = (await get('get', { id: B })).journal.map(j => j.text).join('\n'); assert.match(j, /Données de travail purgées/);
            await w({ op: 'p3_purge_undo', case_id: B, token: pg.token });
            x = await p3(B); assert.deepEqual(x.items.visite.map(v => v.who), before.visite.map(v => v.who), '↶ : tout revient'); assert.equal(x.keep.purged_at, ''); assert.equal(x.keep.years, 2);
            await bad({ op: 'p3_purge_undo', case_id: B, token: pg.token }, /Rien à annuler/);
            const pg2 = await w({ op: 'p3_purge', case_id: B });
            php(`$pdo->exec("UPDATE succ_p3_undo SET expires_at='2000-01-01 00:00:00'");`);
            await bad({ op: 'p3_purge_undo', case_id: B, token: pg2.token }, /délai est passé/);
            await get('p3_case', { case_id: B }); // le ménage se fait à la requête suivante (le refus annule sa propre transaction)
            assert.equal(php(`echo (int) $pdo->query('SELECT count(*) FROM succ_p3_undo')->fetchColumn(), '|', (int) $pdo->query('SELECT count(*) FROM succ_p3_items WHERE case_id=${B}')->fetchColumn();`).stdout.trim(), '0|0', 'après le délai : effacé pour de bon');
        });
        await t('serveur : 🗄 archiver un dossier clos retire aussi les adresses tapées dans la tournée', async () => {
            const C3 = (await w({ op: 'save', deceased_id: 7 })).id;
            await item('visite', { who: 'Rose LACOMBE', address: '8 avenue Haute', city: 'Brive' }, C3);
            await w({ op: 'state', id: C3, state: 'clos' }); await w({ op: 'archive', id: C3 });
            const v = (await p3(C3)).items.visite[0]; assert.equal(v.address, ''); assert.equal(v.who, 'Rose LACOMBE');
            await bad({ op: 'p3_item_save', case_id: C3, tool: 'visite', data: { who: 'x' } }, /archivé/);
            await w({ op: 'delete', id: C3 });
        });
        await t('serveur : mode consultation — la boîte à outils ne se lit ni ne s’écrit', async () => {
            const act = async (action, body) => (await post(body, action)).status;
            assert.equal(await act('kiosk_enter', { password: 'secret1' }), 200);
            try {
                for (const [op, q] of [['p3_purge_list', {}], ['p3_tour_map', { case_id: A }], ['p3_case', { case_id: A }], ['get', { id: A }]]) { const r = await get(op, q); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /VALOMBRE|LACOMBE|Naves/); }
                for (const b of [{ op: 'p3_item_save', case_id: A, tool: 'dette', data: { creancier: 'x' } }, { op: 'p3_purge', case_id: B }, { op: 'p3_meta_save', case_id: A, key: 'actif', value: 1 }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
            } finally { assert.equal(await act('kiosk_exit', { password: 'secret1' }), 200); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        await item('etranger', { name: XSS, country: XSS, needs: ['consulat'] }, A);
        await item('visite', { who: XSS, city: 'Brive' }, A);
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark) => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = [];
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + '#successoral'); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus3?.render && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(250); return pg.screenshot({ path: path.join(UX, `sp3-${name}.png`) }); };
        const boite = async (pg, tool = 'compte') => {
            await pg.evaluate(([id, k]) => { window.LCNDA_EXT.succPlus3.setTool(k); window.LCNDA_EXT.successoral.openCase(id, 'boite'); }, [A, tool]);
            await pg.waitForSelector(`.sp3-panel[data-sp3-panel="${tool}"]`, { timeout: 15000 }); await pg.waitForTimeout(200);
        };
        const tool = async (pg, k) => { await pg.click(`[data-sp3-tool="${k}"]`); await pg.waitForSelector(`.sp3-panel[data-sp3-panel="${k}"]`); await pg.waitForTimeout(150); return pg.textContent('.sp3-panel'); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(700); };
        const closeDlg = async pg => { await pg.keyboard.press('Escape'); const box = await pg.waitForSelector('dialog.confirm-box-dialog[open]', { timeout: 1500 }).catch(() => null); if (box) await pg.click('dialog.confirm-box-dialog[open] [type=submit]'); await pg.waitForFunction(() => !document.querySelector('dialog[open]')); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        try {
            for (const [W, Hh, dark, tag] of [[1440, 900, false, '1440'], [390, 844, false, '390'], [390, 844, true, '390-sombre']]) {
                await t(`navigateur ${tag} : 🧰 l’onglet, les dix outils s’ouvrent (contenu de chacun), pas de défilement de côté, aucune erreur, nom piégé jamais exécuté`, async () => {
                    const { ctx, pg, errs } = await open(W, Hh, dark);
                    await boite(pg);
                    assert.ok(await pg.$('.succ-tabbar [data-succ-tab="boite"], [data-succ-tabsel] option[value="boite"], [data-succ-tab="boite"]') || await pg.evaluate(() => window.LCNDA_EXT.succPlus2.tabs([]).some(t => t[0] === 'boite')), 'l’onglet existe');
                    let txt = await pg.textContent('.sp3-panel');
                    assert.match(txt, /Assurances VALOMBRE/); assert.match(txt, /Ciclade/); assert.match(txt, /Agira/);
                    const hrefs = await pg.$$eval('.sp3-panel a.sp3-out', as => as.map(a => [a.href, a.target, a.rel]));
                    assert.deepEqual(hrefs.map(h => h[0]).sort(), ['https://ciclade.caissedesdepots.fr/', 'https://www.agira.asso.fr/']); assert.ok(hrefs.every(h => h[1] === '_blank' && /noopener/.test(h[2])), 'liens ↗ seulement, nouvelle fenêtre');
                    assert.equal(await pg.isChecked('[data-sp3-acc="ciclade"]'), true);
                    await noSide(pg); await shot(pg, `comptes-${tag}`);
                    txt = await tool(pg, 'etranger'); assert.match(txt, /Canada/); assert.match(txt, /Apostille/); assert.match(txt, /1 \/ 2/); assert.ok(await pg.$('[data-sp3-box="etranger"] [data-succ-abroad="3"]'), 'la lettre dans la langue du pays (outil existant)'); await noSide(pg); await shot(pg, `etranger-${tag}`);
                    txt = await tool(pg, 'bien'); assert.match(txt, /Maison de Naves/); assert.match(txt, /il manque 1\/3/); assert.match(txt, /60\s000,00 €/, 'valeur d’une part'); await noSide(pg); await shot(pg, `indivision-${tag}`);
                    txt = await tool(pg, 'vacante'); assert.match(txt, /curateur/i); assert.match(txt, /DNID/); const sp = await pg.$$eval('.sp3-panel a.sp3-out', as => as.map(a => a.href)); assert.ok(sp.length >= 2 && sp.every(h => h.startsWith('https://www.service-public.gouv.fr/')), 'liens officiels'); await noSide(pg); await shot(pg, `vacante-${tag}`);
                    txt = await tool(pg, 'rent'); assert.match(txt, /2\s500,00 €/); assert.match(txt, /Honoraires attendus/); await noSide(pg); await shot(pg, `rentabilite-${tag}`);
                    txt = await tool(pg, 'keep'); assert.match(txt, /Le compte commence à la clôture/); await noSide(pg); await shot(pg, `conservation-${tag}`);
                    txt = await tool(pg, 'conc'); assert.match(txt, /Carré B, n° 12/); assert.match(txt, /(Échéance|Échue depuis) le/); await noSide(pg); await shot(pg, `concessions-${tag}`);
                    txt = await tool(pg, 'dette'); assert.match(txt, /EHPAD Les Tilleuls/); assert.match(txt, /4\s200,00 €/); assert.match(txt, /Actif − dettes/); await noSide(pg); await shot(pg, `dettes-${tag}`);
                    txt = await tool(pg, 'desac'); assert.match(txt, /vente de la maison de Naves/); assert.ok(await pg.$('.sp3-track li.is-on'), 'l’étape de médiation en cours'); await noSide(pg); await shot(pg, `desaccords-${tag}`);
                    txt = await tool(pg, 'visite'); assert.match(txt, /Rose LACOMBE[\s\S]*Mairie de Naves/, 'dans l’ordre choisi'); await pg.waitForSelector('svg.sp3-tourmap'); assert.equal(await pg.$$eval('svg.sp3-tourmap .sp2-map-pt', g => g.length), 3, 'Tulle, Naves, Brive'); await noSide(pg); await shot(pg, `tournee-${tag}`);
                    assert.equal(await pg.evaluate(() => window.__xss), undefined, 'nom piégé jamais exécuté');
                    assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur 1440 : ＋ une dette (fenêtre), puis « ↶ Annuler » ; 🏠 la somme en direct dans la fenêtre ; 🧭 ↑ puis « ↶ Annuler » ; 🖨 tournée', async () => {
                const { ctx, pg, errs } = await open(1440, 900, false);
                await boite(pg, 'dette');
                await pg.click('[data-sp3-add="dette"]'); await pg.waitForSelector('dialog[open] [name=creancier]');
                await pg.fill('dialog[open] [name=creancier]', 'Trésor public'); await pg.fill('dialog[open] [name=amount_cents]', '1 250,50'); await pg.selectOption('dialog[open] [name=status]', 'contestee');
                await pg.click('dialog[open] .modal-actions [type=submit]'); await waitToast(pg, /Ligne ajoutée/);
                await pg.waitForFunction(() => /Trésor public/.test(document.querySelector('.sp3-panel')?.textContent || ''));
                assert.equal((await p3(A)).items.dette.find(d => d.creancier === 'Trésor public').amount_cents, 125050);
                await undo(pg); assert.equal((await p3(A)).items.dette.some(d => d.creancier === 'Trésor public'), false, '↶ Annuler : la dette est retirée');
                await tool(pg, 'bien'); await pg.click('[data-sp3-add="bien"]'); await pg.waitForSelector('dialog[open] [data-sp3-parts]');
                const rows = await pg.$$('dialog[open] .sp3-part'); await rows[0].$('[data-p=name]').then(e => e.fill('Luc MAZAUD')); await rows[0].$('[data-p=frac]').then(e => e.fill('1/2'));
                await rows[1].$('[data-p=name]').then(e => e.fill('Claire DURAND')); await rows[1].$('[data-p=frac]').then(e => e.fill('1/4'));
                assert.match(await pg.textContent('dialog[open] [data-sp3-sum]'), /il manque 1\/4/);
                await pg.click('dialog[open] [data-sp3-part-add]'); await pg.locator('dialog[open] .sp3-part').last().locator('[data-p=frac]').fill('25 %');
                assert.match(await pg.textContent('dialog[open] [data-sp3-sum]'), /Total : 1 ✓/); await shot(pg, 'indivision-fenetre-1440');
                await closeDlg(pg);
                await tool(pg, 'visite'); assert.ok(await pg.waitForSelector('.sp3-panel .dnd-grip', {timeout: 3000}).catch(() => null), /* heritage-dnd.js pose les poignées quand la page s'est calmée, au plus ≈ 680 ms : on les attend au lieu de regarder une seule fois à 150 ms */ '⠿ glisser-déposer posé sur la tournée (souris : les flèches ↑ ↓ cachées, le lâcher les presse)');
                await pg.$eval(`[data-sp3-move^="${(await p3(A)).items.visite[1].id}:-1"]`, b => b.click()); await waitToast(pg, /Ordre de la tournée changé/);
                assert.equal((await p3(A)).items.visite[0].who, 'Mairie de Naves');
                await undo(pg); assert.equal((await p3(A)).items.visite[0].who, 'Rose LACOMBE', '↶ Annuler remet l’ordre');
                await pg.click('[data-sp3-tour-print]'); await pg.waitForTimeout(800); assert.ok(await pg.$('dialog[open], .print-dialog, [data-print-dialog]'), 'la fenêtre d’impression');
                await pg.keyboard.press('Escape');
                assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🗄 dossier clos depuis longtemps → bandeau dans 📁 Dossier, ⋯ « Dossiers à purger », purge puis « ↶ Annuler » (tout revient, jamais de question)', async () => {
                const D = (await w({ op: 'save', deceased_id: 8 })).id;
                await item('visite', { who: 'Rose LACOMBE', city: 'Tulle' }, D);
                await w({ op: 'state', id: D, state: 'clos' }); await w({ op: 'p3_meta_save', case_id: D, key: 'keep', value: { years: 5, closed_on: '2018-06-01' } });
                const { ctx, pg, errs } = await open(1440, 900, false);
                let dialogs = 0; pg.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
                await pg.evaluate(id => window.LCNDA_EXT.successoral.openCase(id, 'dossier'), D); await pg.waitForSelector('[data-sp3-keepband]', { timeout: 15000 }); await shot(pg, 'bandeau-1440');
                await pg.click('[data-sp3-keepband] [data-sp3-goto]'); await pg.waitForSelector('.sp3-panel[data-sp3-panel="keep"]');
                assert.match(await pg.textContent('.sp3-panel'), /Fin de conservation passée/);
                await pg.click('.sp3-panel [data-sp3-purge]'); await waitToast(pg, /Données de travail purgées/);
                assert.ok((await p3(D)).keep.purged_at); await pg.waitForSelector('[data-sp3-purge-undo]'); await shot(pg, 'purge-1440');
                await undo(pg); const k = await p3(D); assert.equal(k.keep.purged_at, ''); assert.equal(k.items.visite.length, 1, '↶ Annuler : tout revient');
                await pg.evaluate(() => window.LCNDA_EXT.successoral.openCase(0)); await pg.waitForTimeout(600);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus3.purgeListDialog()); await pg.waitForSelector('dialog[open] [data-sp3-due]');
                assert.match(await pg.textContent('dialog[open]'), /Succession/); await shot(pg, 'a-purger-1440'); await pg.keyboard.press('Escape');
                assert.equal(dialogs, 0, 'aucune question (confirm) posée'); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🙈 écran partagé — dans la boîte à outils, noms et montants masqués', async () => {
                const { ctx, pg, errs } = await open(1440, 900, false);
                await boite(pg, 'bien');
                await pg.evaluate(() => document.querySelector('[data-sp2-share]').click()); await pg.waitForTimeout(900);
                const txt = await pg.textContent('.sp3-panel'); assert.doesNotMatch(txt, /Luc MAZAUD|Claire DURAND/); assert.doesNotMatch(txt, /180\s000,00/); assert.match(txt, /••• €/);
                await shot(pg, 'ecran-partage-1440');
                await pg.evaluate(() => document.querySelector('[data-sp2-share]').click()); await pg.waitForTimeout(600);
                assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : mode consultation — rien de la boîte à outils n’est montré (et l’écran se dessine vide même si on l’appelle)', async () => {
                assert.equal((await post({ password: 'secret1' }, 'kiosk_enter')).status, 200);
                try {
                    const { ctx, pg, errs } = await open(390, 844, false);
                    await pg.waitForTimeout(1500);
                    const html = await pg.content(); assert.doesNotMatch(html, /Assurances VALOMBRE|EHPAD Les Tilleuls|Rose LACOMBE/);
                    assert.equal(await pg.$('.sp3'), null);
                    const empty = await pg.evaluate(() => { document.body.classList.add('is-kiosk'); const d = document.createElement('div'); window.LCNDA_EXT.succPlus3.render(d, {id: 1, p3: {items: {compte: [{id: 1, org: 'X'}]}}}); return d.innerHTML; });
                    assert.equal(empty, ''); await noSide(pg);
                    assert.deepEqual(errs.filter(e => !/Mode consultation/.test(e)), []); await ctx.close();
                } finally { assert.equal((await post({ password: 'secret1' }, 'kiosk_exit')).status, 200); }
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
