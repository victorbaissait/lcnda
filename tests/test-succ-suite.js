'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, la suite (plus9) — maquette docs/design/succession-suite.html, les 22 idées.
 *         node tests/test-succ-suite.js     (port SP9_PORT ou 20899 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp9-*.png)
 *  1. sans serveur : chaque calcul de heritage-successoral-plus9-core.js (📜 🇪🇺 🔎 🗂 📥 🧾 ⏳ 🕰 🙊 🧪 🔔 📈 ⚠️ 🏠 📞 🕯 👪 🗓 🌳) ;
 *  2. le serveur : p9_set (chaque partie, ↶, refus), 🔁 p9_seen et 🧩 p9_branch_src (un GET n'écrit rien), p9_branch_copy et ↶ ; mode consultation ;
 *  3. le navigateur : chaque idée à sa place (🖨 Pour le notaire, 👥 Héritiers, ⚖️ Droit et parts, 🧮 Options, ✉️ Héritiers contactés,
 *     🗂 Suivi, 🕓 Journal, 🧭 Aides, ⋯ des dossiers), ↶ Annuler, 📐 l'atelier ; 1440, 390 et 390 en sombre sans défilement de côté ;
 *     mode consultation : rien de la suite ; aucune erreur, aucune fenêtre du navigateur.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const K = require('../assets/js/heritage-successoral-core.js');
const P4 = require('../assets/js/heritage-successoral-plus4-core.js');
const C = require('../assets/js/heritage-successoral-plus9-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };
const d0 = new Date(); const TODAY = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
const daysAgo = n => new Date(Date.parse(TODAY + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const noId = s => assert.doesNotMatch(s, /Personne #|fiche n°/);

/** Jean MAZAUD (1) † 12 mars 2026 à Naves, Rose LACOMBE (4) son épouse ; Luc (2, né en 1940), Claire DURAND (3), Paul (6) † 2020, père de Léa (5) et de Tom (7, né plus de 300 jours après) */
const P = (id, first, last, g, status, birth = null, death = null, place = '') => ({id, first, last, gender: g, status, birth: birth ? {date: birth, year: Number(birth.slice(0, 4)), place} : null, death: death ? {date: death, year: Number(death.slice(0, 4))} : null});
const GRAPH = {
    persons: {1: P(1, 'Jean', 'MAZAUD', 'male', 'deceased', '1918-01-01', '2026-03-12', 'Naves'), 2: P(2, 'Luc', 'MAZAUD', 'male', 'living', '1940-06-03'), 3: P(3, 'Claire', 'DURAND', 'female', 'living', '1975-02-02'),
        4: P(4, 'Rose', 'LACOMBE', 'female', 'living', '1950-06-01'), 5: P(5, 'Léa', 'MAZAUD', 'female', 'living', '1995-04-04'), 6: P(6, 'Paul', 'MAZAUD', 'male', 'deceased', '1968-01-01', '2020-03-12'), 7: P(7, 'Tom', 'MAZAUD', 'male', 'living', '2021-06-01')},
    parents: [[2, 1], [2, 4], [3, 1], [3, 4], [6, 1], [6, 4], [5, 6], [7, 6]].map(([child, parent]) => ({child, parent, rel: 'biological'})),
    unions: [{id: 1, a: 1, b: 4, married: true}],
};

(async () => {
    /* ═════ 1. sans serveur ═════ */
    const R = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12'});
    const PC = K.pieces(R, GRAPH, {states: {'N:2': 'have', 'N:3': 'have', 'D:1': 'have'}});
    const D0 = {id: 7, number: '2026-031', notary: 'Maître VALOMBRE', deceased: 'Jean MAZAUD', death_iso: '2026-03-12', death_place_text: 'Naves (19)', last_address: '2 place du Marché, 19800 Corrèze', deceased_id: 1, graph: GRAPH, overrides: {},
        courriers: [{id: 11, person_id: 2, kind: 'contrat', date_envoi: daysAgo(10), signe_le: daysAgo(3)}], addresses: {2: {lines: ['3 rue des Lilas', '19000 Tulle'], phone: '05 55 00 00 00'}, 3: {lines: ['3 Rue des Lilas', '19000 TULLE']}},
        pieces: {'N:2': {state: 'have', updated_at: daysAgo(20)}}, deadlines: [{id: 1, due: daysAgo(5), label: 'Relance mairie', done: false}], opened_at: '2026-04-01', fees: [{kind: 'time', minutes: 125}], p2: {issued: {}}, contact: {5: {state: 'introuvable', at: '2026-06-01'}}};
    await t('📜 1. attestation des héritiers pour la banque : les héritiers du calcul, l’adresse connue, le plafond « à vérifier », le lien Légifrance', () => {
        const M = C.bankModel(D0, R, {bank: 'Banque VALOMBRE'});
        assert.ok(M.heirs.some(h => h.name === 'Luc MAZAUD' && /Tulle/.test(h.addr))); assert.ok(M.missing >= 1); assert.match(M.ceiling, /5 000 € \(plafond à vérifier/);
        const txt = C.bankText(M, {date: '22/12/2026'}); assert.match(txt, /L312-1-4/); assert.match(txt, /Banque VALOMBRE/); assert.match(txt, /Jean MAZAUD est décédé/);
        assert.match(C.LINKS.cmf312, /^https:\/\/www\.legifrance\.gouv\.fr\//); assert.equal(C.BANK_PIECES.length, 7); noId(txt);
    });
    await t('🇪🇺 2. certificat successoral européen : les rubriques remplies, les pièces, « étranger » repéré depuis ⚖️ Droit', () => {
        const M = C.cseModel(D0, R, {droit: {residence: 'Espagne'}});
        assert.equal(M.sections.length, C.CSE_SECTIONS.length); assert.equal(M.abroad, true);
        assert.match(M.sections.find(s => s.k === 'heritiers').value, /Luc MAZAUD/); assert.match(M.sections.find(s => s.k === 'loi').value, /Espagne/);
        assert.equal(C.cseModel(D0, R, {droit: {}}).abroad, false); assert.match(C.LINKS.reg650, /eur-lex\.europa\.eu/);
    });
    await t('🔎 3. attestation de recherches infructueuses : les recherches datées, triées, « sans résultat seulement »', () => {
        const rows = [{date: '2026-07-02', where: 'Mairie de Tulle', what: 'Liste électorale', result: 'inconnue', negative: true}, {date: '2026-06-10', where: 'INSEE', what: 'Fichier des décès', result: '', negative: false}];
        const M = C.researchModel(D0, 5, rows, {today: TODAY}); assert.equal(M.name, 'Léa MAZAUD'); assert.equal(M.rows[0].date, '2026-06-10'); assert.equal(M.state, 'introuvable');
        assert.equal(C.researchModel(D0, 5, rows, {negOnly: true}).rows.length, 1); assert.match(M.lead, /2026-031/);
    });
    await t('🗂 4. bordereau numéroté : P1, P2… comme le tableau de dévolution, les renvois par héritier, « à refaire » si une pièce arrive après', () => {
        const B = C.bordereau(D0, PC); assert.ok(B.rows.every(r => r.state === 'have'));
        const idx = PC.list.findIndex(p => p.key === 'N:2'); assert.equal(B.rows.find(r => r.key === 'N:2').ref, `P${idx + 1}`);
        assert.ok(B.refsOf(2).includes(`P${idx + 1}`)); assert.ok(C.bordereau(D0, PC, {only: 'all'}).rows.length > B.rows.length);
        assert.deepEqual(C.bordereauLate({keys: ['N:2']}, B).map(r => r.key).sort(), ['D:1', 'N:3']); assert.deepEqual(C.bordereauLate(null, B), []);
    });
    await t('📥 5. l’acte de notoriété lu : une ligne par héritier (nom + part), civilité retirée, doublons ignorés', () => {
        const L = C.notoLines('Monsieur Luc MAZAUD, son fils, pour un quart\nMadame Claire DURAND née MAZAUD 1/4\nMonsieur Luc MAZAUD 1/4\nLe notaire soussigné');
        assert.deepEqual(L.map(x => [x.name, x.share]), [['Luc MAZAUD', '1/4'], ['Claire DURAND', '1/4']]);
        assert.equal(C.notoText(L), 'Luc MAZAUD 1/4\nClaire DURAND 1/4');
    });
    await t('🧾 6. rapport de fin de mission : question, héritiers, pièces, recherches sans résultat, temps passé', () => {
        const M = C.missionModel(D0, R, PC, {research: {5: [{date: '2026-07-02', where: 'Mairie', what: 'x', result: 'inconnue', negative: true}]}});
        assert.match(M.question, /Jean MAZAUD/); assert.match(M.question, /VALOMBRE/); assert.ok(M.heirs.length >= 3); assert.equal(M.lost, 1);
        assert.equal(M.neg.length, 1); assert.equal(M.time, '2 h 05'); assert.equal(M.pieces.have, 3);
    });
    await t('⏳ 7. rétractation 14 jours : date de fin, « ne pas commencer avant », signé au cabinet = pas de délai', () => {
        const x = C.retract('2026-04-10', 'hors', '2026-04-15'); assert.deepEqual([x.applies, x.end, x.start, x.open, x.left], [true, '2026-04-24', '2026-04-25', true, 9]);
        assert.equal(C.retract('2026-04-10', 'distance', '2026-05-15').open, false); assert.equal(C.retract('2026-04-10', 'cabinet').applies, false);
        assert.match(C.LINKS.conso221, /L221-18/);
    });
    await t('🕰 8. prescription de l’option : 10 ans après le décès (art. 780), « option faite », sommation signalée', () => {
        const L = C.prescription({...D0, p4: {items: {option: [{person_id: 3, choice: 'renonciation'}, {person_id: 2, choice: 'attente', sommation: '2026-08-01'}]}}}, R, {today: TODAY});
        assert.equal(L.find(x => x.id === 4).end, '2036-03-12'); assert.equal(L.find(x => x.id === 3).state, 'done'); assert.equal(L.find(x => x.id === 2).sommation, true);
        assert.equal(C.prescription({...D0, death_iso: ''}, R)[0].state, 'nodate'); assert.equal(C.prescription(D0, R, {today: '2035-09-01'})[0].state, 'soon');
    });
    await t('🙊 9. rien de révélé avant signature : nom du défunt, communes, montants ; le nom de famille commun au destinataire ne compte pas', () => {
        const terms = C.revealTerms(D0, {last: 'MAZAUD'}); assert.ok(terms.some(x => x.v === 'Jean MAZAUD')); assert.equal(terms.some(x => x.v === 'MAZAUD'), false);
        assert.ok(terms.some(x => x.v === 'Naves') && terms.some(x => x.v === 'Corrèze'));
        assert.ok(C.revealTerms(D0, {last: 'DURAND'}).some(x => x.v === 'MAZAUD'));
        const f = C.revealCheck('Une succession à naves (12 500 €) vous concerne.', terms); assert.deepEqual(f.map(x => x.kind).sort(), ['amount', 'place']);
        assert.deepEqual(C.revealCheck('Bonjour, une succession pourrait vous concerner.', terms), []);
        assert.deepEqual([...C.signedIds(D0)], [2]);
    });
    await t('🧪 10. contrôles des dates : plus de 300 jours après le décès du père, né après le défunt, divorcé compté conjoint', () => {
        const A = C.dateChecks(D0, R); assert.ok(A.some(a => a.key === '300:7:6' && a.kind === 'bad' && /300 jours/.test(a.text) && /legifrance/.test(a.link)));
        const G2 = {...GRAPH, persons: {...GRAPH.persons, 8: P(8, 'Zoé', 'MAZAUD', 'female', 'living', '2027-01-20')}, parents: [...GRAPH.parents, {child: 8, parent: 1, rel: 'biological'}]};
        const R2 = K.compute(G2, {deceasedId: 1, deathDate: '2026-03-12'}); assert.ok(C.dateChecks({...D0, graph: G2}, R2).some(a => a.key === 'post:8'));
        const G3 = {...GRAPH, unions: [{id: 1, a: 1, b: 4, married: true, divorced: true, divorce: {date: '2001-01-01'}}]};
        assert.ok(C.dateChecks({...D0, graph: G3}, {rows: [{id: 4, role: 'spouse', share: '1/4'}]}).some(a => a.key === 'div:4'));
    });
    await t('🔔 11. parts changées depuis la remise : la version figée, la liste des différences', () => {
        const st = {at: '2026-03-12', ...C.remiseOf(R, {})};
        assert.equal(C.remiseDiff(st, R).n, 0);
        const R2 = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12', overrides: {3: {status: 'renonce'}}});
        const df = C.remiseDiff(st, R2); assert.ok(df.n >= 2); assert.ok(df.lines.some(l => l.kind === 'out' && /Claire DURAND/.test(l.text))); assert.ok(df.lines.some(l => l.kind === 'changed'));
    });
    await t('📈 12. combien d’héritiers attendre : d’après les fratries connues et les générations manquantes ; « une estimation »', () => {
        const G = {...GRAPH, persons: {...GRAPH.persons, 6: {...GRAPH.persons[6]}}, parents: GRAPH.parents.filter(l => l.parent !== 6)};
        const R2 = K.compute(G, {deceasedId: 1, deathDate: '2026-03-12'});
        const E = C.expectHeirs({graph: G}, R2); assert.ok(E.total.high > 0); assert.ok(E.branches.some(b => b.gaps >= 1));
        assert.ok(C.expectHeirs({graph: G}, R2, {wide: false}).total.high <= E.total.high);
        assert.equal(C.expectHeirs(D0, R).total.high, 0, 'aucune génération manquante');
    });
    await t('⚠️ 16. très âgés d’abord : 85 ans et plus, du plus âgé au plus jeune ; un mort n’y est pas', () => {
        assert.deepEqual(C.oldHeirs(D0, [2, 3, 4, 6], {today: '2026-12-22'}).map(x => [x.id, x.age]), [[2, 86]]);
        assert.equal(C.ageOf({birth: {date: '1940-12-23'}}, '2026-12-22'), 85);
    });
    await t('🏠 17. un seul courrier par foyer : même adresse (casse et espaces), chacun garde son suivi', () => {
        const H = C.households(D0, [2, 3, 4]); assert.equal(H.length, 1); assert.deepEqual(H[0].ids, [2, 3]);
    });
    await t('📞 18. fiche d’appel : ce qu’on dit, ce qu’on ne dit pas avant signature, les questions', () => {
        const S = C.callSheet(D0, 3); assert.equal(S.signed, false); assert.ok(S.never.some(x => /nom du défunt/.test(x))); assert.equal(S.ask.length, 5);
        assert.equal(C.callSheet(D0, 2, {signed: true}).phone, '05 55 00 00 00');
    });
    await t('🕯 19. démarches après un décès : liste ordonnée, chaque ligne → service-public (rien n’est envoyé)', () => {
        assert.ok(C.STEPS.length >= 12); for (const s of C.STEPS) assert.match(C.stepUrl(s[0]), /^https:\/\/www\.service-public\.gouv\.fr\//);
        assert.deepEqual(C.STEP_GROUPS.map(g => g[0]), ['mairie', 'banque', 'caisses', 'impots', 'notaire']);
    });
    await t('👪 20. expliquer à la famille : mots simples, représentation, pas de montant sauf si on le coche', () => {
        const M = C.familyModel(D0, R); assert.equal(M.amounts, false); assert.ok(M.rows.every(r => r.amount === null));
        assert.ok(M.lines.some(l => /représentation/.test(l))); assert.ok(M.lines.some(l => /Rose LACOMBE, son conjoint/.test(l)));
        const W = C.familyModel(D0, R, {amounts: true, total: 100000}); assert.equal(W.rows.find(r => r.id === 2).amount, 25000);
    });
    await t('🗓 21. frise du dossier : décès, mandat, révélations, signatures, pièces, remise ; retards visibles', () => {
        const ev = C.friseEvents({...D0, p9: {remise: {at: daysAgo(1)}}}, {today: TODAY});
        assert.deepEqual([...new Set(ev.map(e => e.kind))].sort(), ['death', 'late', 'mandat', 'piece', 'remise', 'reveal', 'sign'].sort());
        assert.ok(ev.find(e => e.kind === 'late').late); const svg = C.friseSvg(ev, {today: TODAY}); assert.match(svg, /^<svg/); assert.match(svg, /Décès/); assert.match(svg, /aujourd’hui/);
    });
    await t('🌳 22. qui sort, qui entre : renonçant sans enfant → accroissement (art. 805) ; mort avant avec enfants → représentation', () => {
        const compute = Dx => K.compute(Dx.graph, {deceasedId: 1, deathDate: Dx.death_iso, overrides: Dx.overrides});
        const S = P4.simulate(compute, D0, 3, 'renonce'); const O = C.outIn(S, 3, 'renonce');
        assert.equal(O.law.art, 'art. 805'); assert.ok(O.out.some(r => r.id === 3)); assert.ok(O.changed.length >= 1);
        const G = {...GRAPH, persons: {...GRAPH.persons, 9: P(9, 'Ana', 'DURAND', 'female', 'living', '2000-01-01')}, parents: [...GRAPH.parents, {child: 9, parent: 3, rel: 'biological'}]};
        const S2 = P4.simulate(compute, {...D0, graph: G}, 3, 'dead_before'); const O2 = C.outIn(S2, 3, 'dead_before');
        assert.ok(O2.in.some(r => r.id === 9)); assert.equal(O2.law.art, 'art. 751'); assert.match(O2.law.url, /legifrance/);
        const svg = C.outInSvg({...D0, graph: G}, 3, O2); assert.match(svg, /Ana DURAND/); assert.match(svg, /Claire DURAND/);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-suite-'));
    const dir = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased'],[2,'Luc','MAZAUD','male','living'],[3,'Claire','DURAND','female','living'],[4,'Rose','LACOMBE','female','living'],[5,'Léa','MAZAUD','female','living'],[6,'Paul','MAZAUD','male','deceased'],[7,'Tom','MAZAUD','male','living'],[8,'Marc','DURAND','male','deceased']] as $r) { $ins->execute($r); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']); $ev->execute([6, $tag('DEAT'), '12 mars 2020', 2020, '2020-03-12']); $ev->execute([8, $tag('DEAT'), '5 mai 2024', 2024, '2024-05-05']);
$ev->execute([2, $tag('BIRT'), '3 juin 1940', 1940, '1940-06-03']); $ev->execute([7, $tag('BIRT'), '1 juin 2021', 2021, '2021-06-01']); $ev->execute([3, $tag('BIRT'), '2 février 1975', 1975, '1975-02-02']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3),(100,6)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(101,6,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(101,5),(101,7)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(102,8,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(102,3)");
$lc = $pdo->prepare("INSERT INTO living_contacts(person_id,first_name,last_name,address,postal_code,city,country,phone) VALUES(?,?,?,?,?,?,?,?)");
$lc->execute([2,'Luc','MAZAUD','3 rue des Lilas','19000','Tulle','France','05 55 00 00 00']); $lc->execute([3,'Claire','DURAND','3 Rue des Lilas','19000','TULLE','France','']);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP9_PORT) || 20899;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const api = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } }); const txt = await r.text(); try { return JSON.parse(txt.replace(/^﻿/, '')); } catch (_) { return { _raw: txt, _status: r.status }; } };
    const get = async (op, q = {}) => { const r = await api('successoral', { op, ...q }); return r && r.result !== undefined ? r.result : r; };
    const post = async (body, action = 'successoral_write') => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async body => { const r = await post(body); assert.equal(r.status, 200, `${body.op} : ${JSON.stringify(r.body)}`); return r.body.result; };
    const bad = async (body, re) => { const r = await post(body); assert.equal(r.status, 422, `${body.op} devait être refusé : ${JSON.stringify(r.body)}`); if (re) assert.match(r.body.error || '', re); return r.body; };
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: appRoot, encoding: 'utf8', env });
    const dbSum = () => php(`echo md5(json_encode([$pdo->query('SELECT group_concat(id||options_json) FROM succ_cases')->fetchColumn(), $pdo->query('SELECT group_concat(case_id||piece_key||state) FROM succ_pieces')->fetchColumn(), $pdo->query('SELECT count(*) FROM succ_journal')->fetchColumn()]));`).stdout.trim();
    const kioskIn = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_enter')).status, 200);
    const kioskOut = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_exit')).status, 200);
    let A = 0, B = 0;
    try {
        await t('serveur : 🔁 l’ancien dossier DURAND (clos) prouve Claire ; p9_set — chaque partie, ↶, refus', async () => {
            B = (await w({ op: 'save', deceased_id: 8, title: 'Succession DURAND', number: '2024-007', notary_text: 'Étude VALOMBRE' })).id;
            await w({ op: 'snapshot', case_id: B, snapshot: { order: 1, shares: { 3: '1' }, unknown: [] } });
            await w({ op: 'piece', case_id: B, key: 'N:3', state: 'have', what: 'Naissance de Claire DURAND' });
            await w({ op: 'p2_piece_issued', case_id: B, key: 'N:3', issued_on: '2024-06-01', what: 'Naissance de Claire DURAND' });
            const ok = php(`require_once 'lib/successoral.php'; $pdo->prepare("UPDATE succ_cases SET state='clos', opened_at='2024-05-10' WHERE id=?")->execute([${B}]); echo 'ok';`); assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
            A = (await w({ op: 'save', deceased_id: 1, title: 'Succession MAZAUD', number: '2026-031', notary_text: 'Étude VALOMBRE' })).id;
            const ok2 = php(`require_once 'lib/successoral.php'; $pdo->prepare("UPDATE succ_cases SET death_place_text='Naves (19)' WHERE id=?")->execute([${A}]); echo 'ok';`); assert.equal(ok2.stdout.trim(), 'ok', ok2.stderr);
            await w({ op: 'snapshot', case_id: A, snapshot: { order: 1, shares: { 2: '1/4', 3: '1/4', 4: '1/4' }, unknown: [] } });
            let D = await get('get', { id: A }); assert.deepEqual(Object.keys(D.p9).sort(), ['bord', 'dates_ok', 'enq', 'noto', 'remise', 'retract', 'steps']);
            const r = await w({ op: 'p9_set', case_id: A, part: 'steps', value: { declare: TODAY, pirate: TODAY } }); assert.equal(r.prev, null);
            D = await get('get', { id: A }); assert.deepEqual(D.p9.steps, { declare: TODAY });
            await w({ op: 'p9_set', case_id: A, part: 'steps', value: r.prev, undo: 1 }); assert.deepEqual((await get('get', { id: A })).p9.steps, {});
            await w({ op: 'p9_set', case_id: A, part: 'remise', value: { at: '2026-11-03', shares: { 2: '1/4', 3: '1/4' }, names: { 2: 'Luc MAZAUD', 3: 'Claire DURAND' } } });
            D = await get('get', { id: A }); assert.equal(D.p9.remise.shares['2'], '1/4'); assert.match(D.journal.map(j => j.text).join('\n'), /🔔 Version remise au notaire figée le 2026-11-03/);
            await w({ op: 'p9_set', case_id: A, part: 'remise', value: null });
            await w({ op: 'p9_set', case_id: A, part: 'retract', value: { 12: 'cabinet', 13: 'pirate' } }); assert.deepEqual((await get('get', { id: A })).p9.retract, { 12: 'cabinet' });
            await w({ op: 'p9_set', case_id: A, part: 'retract', value: null });
            await bad({ op: 'p9_set', case_id: A, part: 'pirate', value: {} }, /Demande inconnue/);
            await bad({ op: 'p9_set', case_id: A, part: 'noto', value: { lines: [{ name: 'X', share: 'beaucoup' }] } }, /Aucune ligne/);
            await bad({ op: 'p9_set', case_id: A, part: 'remise', value: { at: '2026-13-45', shares: { 2: '1' } } }, /Date incorrecte/);
        });
        await t('serveur : 🔁 p9_seen et 🧩 p9_branch_src ne font que lire (un GET n’écrit rien) ; 🧩 p9_branch_copy recopie la date de délivrance, ↶ remet tout', async () => {
            const before = dbSum();
            const seen = await get('p9_seen', { case_id: A }); assert.deepEqual(seen.items.map(x => [x.name, x.number, x.proved, x.year]), [['Claire DURAND', '2024-007', true, '2024']]);
            const src = await get('p9_branch_src', { case_id: A, keys: 'N:3|N:2|pirate' }); assert.deepEqual(src.items.map(x => [x.case_id, x.keys.map(k => [k.key, k.issued_on])]), [[B, [['N:3', '2024-06-01']]]]);
            assert.equal(dbSum(), before, 'rien d’écrit');
            const cp = await w({ op: 'p9_branch_copy', case_id: A, from: B, keys: ['N:3'] }); assert.equal(cp.copied, 1);
            let D = await get('get', { id: A }); assert.equal(D.pieces['N:3'].state, 'have'); assert.match(D.pieces['N:3'].note, /Reprise du dossier 2024-007/);
            const iss = php(`echo $pdo->query("SELECT issued_on FROM succ_pieces WHERE case_id=${A} AND piece_key='N:3'")->fetchColumn();`).stdout.trim(); assert.equal(iss, '2024-06-01');
            await bad({ op: 'p9_branch_copy', case_id: A, from: B, keys: ['N:3'] }, /déjà en main/);
            await w({ op: 'p9_branch_undo', case_id: A, prev: cp.prev }); D = await get('get', { id: A }); assert.equal(D.pieces['N:3'], undefined, '↶');
            await bad({ op: 'p9_branch_copy', case_id: A, from: A, keys: ['N:3'] }, /autre dossier/);
        });
        await t('serveur : mode consultation — rien de la suite ne se lit ni ne s’écrit', async () => {
            await kioskIn();
            try {
                for (const [op, q] of [['p9_case', { case_id: A }], ['p9_seen', { case_id: A }], ['p9_branch_src', { case_id: A, keys: 'N:3' }]]) { const r = await api('successoral', { op, ...q }); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /MAZAUD|DURAND/); }
                for (const b of [{ op: 'p9_set', case_id: A, part: 'steps', value: { declare: TODAY } }, { op: 'p9_branch_copy', case_id: A, from: B, keys: ['N:3'] }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
            } finally { await kioskOut(); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        for (const [key, what] of [['N:2', 'Naissance de Luc MAZAUD'], ['D:1', 'Décès de Jean MAZAUD']]) await w({ op: 'piece', case_id: A, key, state: 'have', what });
        await w({ op: 'contact_state', case_id: A, person_id: 5, state: 'introuvable' });
        const fl = await w({ op: 'file_letters', case_id: A, kind: 'contrat', objet: 'Premier contact + contrat', date_envoi: daysAgo(10), relance_jours: 0, letters: [{ person_id: 2, letter: 'Bonjour', recipient_address: '3 rue des Lilas\n19000 Tulle', recipient_email: '' }] });
        php(`$pdo->prepare("UPDATE courriers SET signe_le=? WHERE id=?")->execute(['${daysAgo(3)}', ${fl.ids[0]}]);`);
        await w({ op: 'deadline_save', case_id: A, due: daysAgo(4), label: 'Relance mairie de Tulle', kind: 'relance' });
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark, hash = '#successoral') => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = []; const box = { dialogs: 0 };
            pg.on('dialog', d => { box.dialogs++; d.dismiss().catch(() => {}); });
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + hash); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus9?.dialogs && window.LCNDA_SUCC_P9 && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs, box };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(200); return pg.screenshot({ path: path.join(UX, `sp9-${name}.png`) }); };
        const tab = async (pg, k, sel) => { await pg.evaluate(([i, x]) => window.LCNDA_EXT.successoral.openCase(i, x), [A, k]); await pg.waitForSelector(sel, { timeout: 15000, state: 'attached' }); await pg.waitForTimeout(250); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(900); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        const closeDlg = pg => pg.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const dlgText = pg => pg.evaluate(() => document.querySelector('dialog[open]')?.textContent || '');
        try {
            for (const [W, Hh, dark, tg] of [[390, 844, false, '390'], [390, 844, true, '390-sombre'], [1440, 900, false, '1440']]) {
                await t(`navigateur ${tg} : chaque onglet porte ses idées, pas de défilement de côté, aucune erreur`, async () => {
                    const { ctx, pg, errs, box } = await open(W, Hh, dark);
                    for (const [k, sel] of [['notary', '[data-sp9-docs]'], ['heirs', '[data-sp9-heirs]'], ['contacts', '[data-sp9-contacts]'], ['journal', '[data-sp9-frise]'], ['succ6', '[data-sp9-aides]'], ['suivi', '[data-sp9-old]']]) {
                        await tab(pg, k, sel); await pg.evaluate(() => document.querySelectorAll('.sp9-box').forEach(d => { d.open = true; }));
                        noId(await pg.textContent('.succ-page')); await noSide(pg); await shot(pg, `${k}-${tg}`);
                    }
                    assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur : 🖨 📜 🇪🇺 🗂 🧾 🔎 les documents ; 🔔 figer, puis les parts changées', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'notary', '[data-sp9-docs]');
                await pg.click('[data-sp9-doc="bank"]'); await pg.waitForSelector('dialog[open] [data-sp9-bank]');
                let v = await pg.$eval('dialog[open] [data-sp9-bank-text]', e => e.value); assert.match(v, /Luc MAZAUD/); assert.match(v, /3 rue des Lilas/); assert.match(v, /5 000 €/);
                assert.match(await dlgText(pg), /plafond à vérifier/); assert.ok(await pg.$('dialog[open] a[href*="legifrance.gouv.fr"][href*="L312-1-4"]'));
                await pg.fill('dialog[open] [data-sp9-bank-name]', 'Banque VALOMBRE'); assert.match(await pg.$eval('dialog[open] [data-sp9-bank-text]', e => e.value), /Banque VALOMBRE/);
                await pg.click('dialog[open] summary:has-text("Réglages avancés")'); await pg.check('dialog[open] input[name="sp9-bank-addr"][value="blank"]');
                assert.doesNotMatch(await pg.$eval('dialog[open] [data-sp9-bank-text]', e => e.value), /3 rue des Lilas/, 'adresses laissées en blanc');
                await shot(pg, 'banque-1440'); await closeDlg(pg);
                await pg.click('[data-sp9-doc="cse"]'); await pg.waitForSelector('dialog[open] [data-sp9-cse]');
                assert.ok(await pg.$('dialog[open] a[href="https://eur-lex.europa.eu/eli/reg/2012/650/oj"]')); assert.match(await dlgText(pg), /Héritiers et leurs parts/); assert.match(await dlgText(pg), /c’est le notaire qui délivre/); await closeDlg(pg);
                await pg.click('[data-sp9-doc="bord"]'); await pg.waitForSelector('dialog[open] [data-sp9-bord]');
                assert.match(await dlgText(pg), /P\d+/); assert.match(await dlgText(pg), /Renvois/);
                await pg.click('dialog[open] [data-sp9-bord-done]'); await waitToast(pg, /Bordereau noté comme remis/);
                let D = await get('get', { id: A }); assert.equal(D.p9.bord.at, TODAY); assert.equal(D.p9.bord.keys.length, 2);
                await pg.click('[data-sp9-doc="mission"]'); await pg.waitForSelector('dialog[open] [data-sp9-mission]');
                assert.match(await dlgText(pg), /Retrouver les héritiers de Jean MAZAUD/); assert.match(await dlgText(pg), /Le temps passé/); await closeDlg(pg);
                await pg.click('[data-sp9-doc="research"]'); await pg.waitForSelector('dialog[open] [data-sp9-research]');
                assert.match(await dlgText(pg), /Léa MAZAUD/); assert.match(await dlgText(pg), /ne remplace pas une décision de justice/); await closeDlg(pg);
                await pg.click('[data-sp9-docs] [data-sp9-remise]'); await waitToast(pg, /Version remise au notaire figée/);
                D = await get('get', { id: A }); assert.equal(D.p9.remise.at, TODAY);
                await w({ op: 'override', case_id: A, person_id: 3, field: 'status', value: 'renonce' });
                await tab(pg, 'notary', '[data-sp9-remise-band]');
                const band = await pg.textContent('[data-sp9-remise-band]'); assert.match(band, /parts ont changé depuis le/); assert.match(band, /Claire DURAND : retiré/);
                await shot(pg, 'parts-changees-1440');
                await w({ op: 'override', case_id: A, person_id: 3, field: 'status', value: '' });
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : 👥 🧪 dates (levée à la main), 🌳 qui sort qui entre + 📐, 📈, 🔁 déjà rencontré, 🧩 reprendre (↶), 🕵️ enquête (↶)', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'heirs', '[data-sp9-dates]');
                assert.match(await pg.textContent('[data-sp9-dates]'), /Tom MAZAUD est né\(e\) \d+ jours après le décès de son père Paul MAZAUD : plus de 300 jours/);
                assert.ok(await pg.$('[data-sp9-dates] a[href*="legifrance"]'));
                await pg.click('[data-sp9-alert-ok="300:7:6"]'); await waitToast(pg, /Alerte levée/);
                let D = await get('get', { id: A }); assert.equal(D.p9.dates_ok['300:7:6'], TODAY);
                await pg.waitForFunction(() => !document.querySelector('[data-sp9-alert="300:7:6"]'));
                await pg.selectOption('select.succ-ov[data-succ-ov="3"]', 'renonce');
                await pg.waitForSelector('[data-sp9-box="outin"][open] [data-sp9-outin-svg] svg', { timeout: 15000 });
                const oi = await pg.textContent('[data-sp9-box="outin"]'); assert.match(oi, /Quand Claire DURAND renonce/); assert.match(oi, /art\. 805/);
                assert.ok(await pg.$('[data-sp9-box="outin"] a[href*="legifrance"]'));
                await shot(pg, 'qui-sort-1440');
                await pg.click('[data-sp9-layout="outin"]'); await pg.waitForSelector('dialog.ly-editor[open] [data-ly-board] .ly-frame image', { timeout: 20000 });
                assert.match(await pg.$eval('dialog.ly-editor[open] [data-ly-name]', e => e.value), /Qui sort, qui entre/);
                await pg.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
                await w({ op: 'override', case_id: A, person_id: 3, field: 'status', value: '' });
                await tab(pg, 'heirs', '[data-sp9-seenband]');
                assert.match(await pg.textContent('[data-sp9-box="expect"]'), /Combien d’héritiers attendre/);
                const sb = await pg.textContent('[data-sp9-seenband]'); assert.match(sb, /Claire DURAND : déjà prouvé\(e\) dans le dossier Succession DURAND \(2024\)/);
                await pg.click('[data-sp9-seenband] [data-sp9-branch="3"]'); await pg.waitForSelector('dialog[open] [data-sp9-branchdlg]');
                assert.match(await dlgText(pg), /délivrée le/); assert.match(await dlgText(pg), /trop ancienne : à redemander/);
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /pièce\(s\) reprise\(s\) du dossier 2024-007/);
                D = await get('get', { id: A }); assert.equal(D.pieces['N:3'].state, 'have');
                await undo(pg); D = await get('get', { id: A }); assert.equal(D.pieces['N:3'], undefined, '↶');
                await tab(pg, 'heirs', '[data-sp9-enq="5"]');
                await pg.click('[data-sp9-enq="5"]'); await pg.waitForSelector('dialog[open] [data-sp9-enqdlg]');
                assert.match(await dlgText(pg), /ne cherche rien en ligne sur une personne vivante/);
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /Enquête créée et reliée au dossier/);
                D = await get('get', { id: A }); const inv = Number(D.p9.enq['5']); assert.ok(inv > 0);
                const it = php(`echo $pdo->query("SELECT count(*) FROM investigation_items WHERE investigation_id=${inv}")->fetchColumn();`).stdout.trim(); assert.ok(Number(it) >= 5, `pistes : ${it}`);
                await undo(pg); D = await get('get', { id: A }); assert.deepEqual(D.p9.enq, {}, '↶');
                assert.equal(php(`echo (int) $pdo->query("SELECT count(*) FROM investigations WHERE id=${inv}")->fetchColumn();`).stdout.trim(), '0');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : ⚖️ 📥 l’acte lu → lignes validées → la comparaison existante ; 🧮 🕰 prescription ; ✉️ ⏳ rétractation, 🏠 foyer (↶), 📞 fiche d’appel', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'droit', '[data-sp9-noto-open]');
                await pg.click('[data-sp9-noto-open]'); await pg.waitForSelector('dialog[open] [data-sp9-notodlg]');
                await pg.fill('dialog[open] [data-sp9-noto-text]', 'Monsieur Luc MAZAUD, fils, pour un quart\nMadame Claire DURAND 1/4\nMadame Rose LACOMBE, veuve, 1/4');
                await pg.click('dialog[open] [data-sp9-noto-parse]'); await pg.waitForSelector('dialog[open] [data-sp9-nn="2"]');
                await pg.uncheck('dialog[open] [data-sp9-nk="2"]');
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /2 ligne\(s\) de l’acte validée\(s\)/);
                await pg.waitForFunction(() => /Luc MAZAUD 1\/4/.test(document.querySelector('[data-sd-noto]')?.value || ''));
                let D = await get('get', { id: A }); assert.deepEqual(D.p9.noto.lines, [{ name: 'Luc MAZAUD', share: '1/4' }, { name: 'Claire DURAND', share: '1/4' }]);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus4.setTool('option'));
                await tab(pg, 'succ4', '[data-sp9-presc]');
                const pr = await pg.textContent('[data-sp9-box="presc"]'); assert.match(pr, /jusqu’au 12\/03\/2036|jusqu’au .*2036/); assert.ok(await pg.$('[data-sp9-box="presc"] a[href*="legifrance"][href*="780"]'));
                await pg.click('[data-sp9-presc-dl="2"]'); await waitToast(pg, /Échéance ajoutée/);
                D = await get('get', { id: A }); assert.ok(D.deadlines.some(x => x.due === '2036-03-12' && /10 ans/.test(x.label)));
                await undo(pg);
                await tab(pg, 'contacts', '[data-sp9-retract]');
                let rt = await pg.textContent(`[data-sp9-retract="${fl.ids[0]}"]`); assert.match(rt, /rétractation possible jusqu’au/); assert.match(rt, /Ne pas commencer avant le/);
                assert.ok(await pg.$('[data-sp9-box="retract"] a[href*="L221-18"]'));
                await pg.check(`input[name="sp9-rt-${fl.ids[0]}"][value="cabinet"]`); await waitToast(pg, /Lieu de signature noté/);
                await pg.waitForFunction(id => /pas de délai à suivre$/.test(document.querySelector(`[data-sp9-retract="${id}"] .sp3-line`)?.textContent.trim() || ''), fl.ids[0]);
                D = await get('get', { id: A }); assert.equal(D.p9.retract[String(fl.ids[0])], 'cabinet');
                await undo(pg);
                await tab(pg, 'contacts', '[data-sp9-foyer="0"]');
                const n0 = (await get('get', { id: A })).courriers.length;
                await pg.click('[data-sp9-box="foyer"] > summary'); await pg.click('[data-sp9-foyer="0"]'); await pg.waitForSelector('dialog[open] [data-sp9-foyerdlg]');
                assert.match(await dlgText(pg), /Luc MAZAUD et Madame Claire DURAND|Luc MAZAUD/);
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /2 courriers rangés \(une seule lettre envoyée\)/);
                D = await get('get', { id: A }); assert.equal(D.courriers.length, n0 + 2);
                await undo(pg); assert.equal((await get('get', { id: A })).courriers.length, n0, '↶');
                await tab(pg, 'contacts', '[data-sp9-contacts] [data-sp9-call]');
                await pg.click('[data-sp9-contacts] [data-sp9-call]'); await pg.waitForSelector('dialog[open] [data-sp9-calldlg]');
                await pg.selectOption('dialog[open] [data-sp9-call-pid]', '3');
                assert.match(await dlgText(pg), /Ce qu’on ne dit pas avant signature/); assert.match(await dlgText(pg), /Le nom du défunt/);
                await pg.check('dialog[open] [data-sp9-ask="0"]'); await pg.fill('dialog[open] textarea[name="notes"]', 'Rappeler jeudi.');
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /Note de l’appel rangée/);
                D = await get('get', { id: A }); const call = D.p2.calls.find(c => /Rappeler jeudi/.test(c.summary)); assert.ok(call); assert.match(call.summary, /Questions posées/);
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : ✉️ 🙊 la lettre à plusieurs qui nomme le défunt est arrêtée, « Passer outre » en un clic ; 🗂 ⚠️ très âgés d’abord ; 🕓 🗓 frise + 📐 ; 🧭 🕯 démarches, 👪 famille', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'contacts', '[data-succ-serial]');
                const n0 = (await get('get', { id: A })).courriers.length;
                await pg.click('[data-succ-serial]'); await pg.waitForSelector('dialog[open] textarea[name="letter"]');
                await pg.fill('dialog[open] textarea[name="letter"]', 'Bonjour {prénom},\n\nUne succession ouverte à Naves après le décès de Jean MAZAUD vous concerne peut-être.');
                await pg.click('dialog[open] .modal-actions [type=submit]');
                await pg.waitForSelector('dialog[open] [data-sp9-revealbox]');
                const rv = await pg.textContent('dialog[open] [data-sp9-revealbox]'); assert.match(rv, /« Jean MAZAUD »/); assert.match(rv, /« Naves »/); assert.match(rv, /Claire DURAND/); assert.doesNotMatch(rv, /Luc MAZAUD/, 'Luc a signé');
                assert.equal((await get('get', { id: A })).courriers.length, n0, 'rien de rangé');
                await shot(pg, 'rien-revele-1440');
                await pg.click('dialog[open] [data-sp9-reveal-go]'); await waitToast(pg, /Annuler/);
                await pg.waitForFunction(() => !document.querySelector('dialog[open] textarea[name="letter"]'));
                assert.ok((await get('get', { id: A })).courriers.length > n0, 'rangé après « Passer outre »');
                await undo(pg);
                await tab(pg, 'suivi', '[data-sp9-old]');
                assert.match(await pg.textContent('[data-sp9-old]'), /1 héritier\(s\) de plus de 85 ans/);
                const first = await pg.evaluate(() => { const c = document.querySelector('.sp9-oldcard'); const col = c.closest('[data-sd-col]'); return [c.dataset.sdCard, col.querySelector('[data-sd-card]').dataset.sdCard, c.querySelector('.sp9-age').textContent]; });
                assert.equal(first[0], '2'); assert.equal(first[1], '2', 'en tête de sa colonne'); assert.match(first[2], /8\d ans/);
                await tab(pg, 'journal', '[data-sp9-frise-svg] svg');
                const fr = await pg.textContent('[data-sp9-frise-svg]'); assert.match(fr, /Décès/); assert.match(fr, /Signature : Luc MAZAUD/); assert.match(fr, /Relance mairie/);
                assert.match(await pg.textContent('[data-sp9-box="frise"] summary'), /en retard/);
                await pg.click('[data-sp9-layout="frise"]'); await pg.waitForSelector('dialog.ly-editor[open] [data-ly-board] .ly-frame image', { timeout: 20000 });
                assert.match(await pg.$eval('dialog.ly-editor[open] [data-ly-name]', e => e.value), /Frise du dossier/);
                await pg.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
                await tab(pg, 'succ6', '[data-sp9-aides]');
                await pg.evaluate(() => document.querySelectorAll('[data-sp9-aides] details').forEach(d => { d.open = true; }));
                const links = await pg.$$eval('[data-sp9-aides] [data-sp9-steps] a', as => as.map(a => a.href)); assert.ok(links.length >= 12 && links.every(h => h.startsWith('https://www.service-public.gouv.fr/')));
                await pg.check('[data-sp9-aides] [data-sp9-step="declare"]'); await waitToast(pg, /Démarche cochée/);
                let D = await get('get', { id: A }); assert.equal(D.p9.steps.declare, TODAY);
                await undo(pg);
                await tab(pg, 'succ6', '[data-sp9-family]'); await pg.evaluate(() => document.querySelectorAll('[data-sp9-aides] details').forEach(d => { d.open = true; }));
                await pg.click('[data-sp9-family]'); await pg.waitForSelector('dialog[open] [data-sp9-familydlg]');
                let fp = await pg.textContent('dialog[open] [data-sp9-fprev]'); assert.match(fp, /expliquée simplement/); assert.match(fp, /Luc MAZAUD/); assert.doesNotMatch(fp, /€/);
                await pg.check('dialog[open] input[name="sp9-fam-amounts"][value="with"]'); await pg.fill('dialog[open] [data-sp9-fam-tot]', '100000');
                await pg.waitForFunction(() => /€/.test(document.querySelector('dialog[open] [data-sp9-fprev]')?.textContent || ''));
                fp = await pg.textContent('dialog[open] [data-sp9-fprev]'); assert.match(fp, /25[\s  ]?000/);
                await closeDlg(pg);
                const board = await pg.evaluate(() => window.LCNDA_EXT.succPlus2.boardMore().join('')); assert.match(board, /data-sp9-steps-board/);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus9.dialogs.stepsBoardDialog()); await pg.waitForSelector('dialog[open] [data-sp9-stepsboard]');
                await pg.check('dialog[open] [data-sp9-step="obseques"]'); assert.match(await dlgText(pg), /1 sur \d+ faites/); await closeDlg(pg);
                D = await get('get', { id: A }); assert.equal(D.p9.steps.obseques, undefined, 'sans dossier : rien de gardé');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : mode consultation — aucun bloc de la suite, rien de la suite n’est lu', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'notary', '[data-sp9-docs]');
                await pg.evaluate(() => document.body.classList.add('is-kiosk'));
                for (const k of ['notary', 'heirs', 'contacts', 'journal', 'succ6']) {
                    await pg.evaluate(([i, x]) => window.LCNDA_EXT.successoral.openCase(i, x), [A, k]); await pg.waitForTimeout(700);
                    assert.equal(await pg.$('[data-sp9-docs], [data-sp9-heirs], [data-sp9-contacts], [data-sp9-frise], [data-sp9-aides], .sp9-box'), null, k);
                }
                await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.sp9StepsBoard = ''; document.body.appendChild(b); b.click(); b.remove(); }); await pg.waitForTimeout(300);
                assert.equal(await pg.$('dialog[open] [data-sp9-stepsboard]'), null, '🕯 ne s’ouvre pas en consultation');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
