'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, cinq outils de plus (plus8) — maquette docs/design/successoral-plus-8.html.
 *         node tests/test-successoral-plus-8.js     (port SP8_PORT ou 20888 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp8-*.png)
 *  1. sans serveur : ⏳ âge des copies (3 mois par défaut, durée tapée par pièce, date non notée, « à la remise »), 🪪 contrôle
 *     d'identité (une lettre, jour/mois inversés, prénoms à compléter, choix par écart, « contrôlée » puis nouveau relevé),
 *     🚦 prêt pour le notaire (7 cases, renonçant grisé, option facultative), ⚱️ décès le même jour (colonnes, « trop de cas »),
 *     🕶 copie anonymisée (Héritier A/B, département, années, montants, anti-fuite) ;
 *  2. le serveur : relevés, choix, « contrôlée », prénom ajouté — chacun avec ↶ ; l'ordre des décès (source obligatoire) puis ↶ ;
 *     la ligne au journal de la copie anonymisée (sans contenu) ; « 📮 Redemander » laisse la pièce en main ; refus ; mode consultation ;
 *  3. le navigateur à 1440, 390 et 390 en sombre : 📑 bandeau et colonne « Délivrée · âge », « Ne montrer qu'elles », 🚦 dans
 *     🖨 Pour le notaire (Par héritier | Tout le dossier), 🪪 et ⚱️ dans 👥 Héritiers ; la fenêtre 🪪 (relevé, choix, contrôlée, ↶),
 *     ⚱️ (deux colonnes, source obligatoire, ↶), 🕶 (aperçu, anti-fuite, .html téléchargé sans aucun nom), 📮 Redemander ;
 *     📐 l'atelier de mise en page s'ouvre avec le visuel (🕶 l'arbre en image, 🚦, 🪪) ; la colonne 🚦 du tableau des dossiers ; pas de défilement de côté, aucune erreur, aucune fenêtre du navigateur.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const K = require('../assets/js/heritage-successoral-core.js');
const C2 = require('../assets/js/heritage-successoral-plus2-core.js');
const C = require('../assets/js/heritage-successoral-plus8-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };

const d0 = new Date(); const TODAY = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
const OLD = C.addMonths(TODAY, -5);                        // trop ancienne
const daysAgo = n => new Date(Date.parse(TODAY + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const FRESH = daysAgo(10);
const SOON2 = daysAgo(Math.round((Date.parse(TODAY + 'T12:00:00Z') - Date.parse(C.addMonths(TODAY, -3) + 'T12:00:00Z')) / 864e5) - 10); // expire dans ~10 jours

/** Jean MAZAUD (1) † 12 mars 2026, Rose LACOMBE (4) son épouse ; Luc (2), Claire DURAND (3), Paul (6) † le même jour, père de Léa (5) */
const P = (id, first, last, g, status, birth = null, death = null, place = '') => ({id, first, last, gender: g, status, birth: birth ? {date: birth, year: Number(birth.slice(0, 4)), place} : null, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, dead_event: !!death});
const GRAPH = {
    persons: {1: P(1, 'Jean', 'MAZAUD', 'male', 'deceased', '1940-01-01', '2026-03-12', 'Naves'), 2: P(2, 'Luc', 'MAZAUD', 'male', 'living', '1972-06-03', null, 'Tulle (19)'), 3: P(3, 'Claire', 'DURAND', 'female', 'living', '1975-02-02'),
        4: P(4, 'Rose', 'LACOMBE', 'female', 'living', '1950-06-01'), 5: P(5, 'Léa', 'MAZAUD', 'female', 'living', '1995-04-04'), 6: P(6, 'Paul', 'MAZAUD', 'male', 'deceased', '1968-01-01', '2026-03-12')},
    parents: [[2, 1], [2, 4], [3, 1], [3, 4], [6, 1], [6, 4], [5, 6]].map(([child, parent]) => ({child, parent, rel: 'biological'})),
    unions: [{id: 1, a: 1, b: 4, married: true}],
};
const noId = s => assert.doesNotMatch(s, /Personne #|fiche n°|#\d/);

(async () => {
    /* ═════ 1. sans serveur ═════ */
    const R = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12'});
    const PC = K.pieces(R, GRAPH, {states: {'N:2': 'have', 'N:3': 'have', 'D:1': 'have', 'N:6': 'have'}});
    const D0 = {id: 7, number: '2026-031', notary: 'Maître VALOMBRE', death_iso: '2026-03-12', death_place_text: 'Naves (19)', deceased_id: 1, graph: GRAPH, overrides: {}, courriers: [], addresses: {2: {lines: ['3 rue des Lilas', '19000 Tulle']}},
        deadlines: [{id: 1, due: C.addMonths(TODAY, 1), label: 'Remise au notaire', kind: 'remise', done: false}],
        p2: {issued: {'N:2': {on: OLD, months: null}, 'N:3': {on: FRESH, months: null}, 'N:6': {on: OLD, months: 12}}}};
    await t('⏳ l’âge des copies : 3 mois par défaut, la durée tapée sur une pièce passe avant, date non notée, « bientôt », compté à la remise', () => {
        const A = C.pieceAge(D0, PC, {limit: 3, today: TODAY});
        assert.equal(A.byKey['N:2'].status, 'old'); assert.equal(A.byKey['N:3'].status, 'ok'); assert.equal(A.byKey['D:1'].status, 'nodate');
        assert.equal(A.byKey['N:6'].status, 'ok', '12 mois tapés pour cette pièce'); assert.equal(A.byKey['N:6'].own, true);
        assert.equal(A.byKey['N:2'].age, '5 mois'); assert.ok(A.byKey['N:2'].frac > 1);
        assert.equal(C.pieceAge({...D0, p2: {issued: {'N:3': {on: SOON2}}}}, PC, {limit: 3, today: TODAY}).byKey['N:3'].status, 'soon');
        assert.equal(C.pieceAge(D0, PC, {limit: 0, today: TODAY}).byKey['N:2'].status, 'ok', 'jamais : seulement les durées tapées');
        assert.equal(C.pieceAge(D0, PC, {limit: 3, nodate: 'ignore', today: TODAY}).byKey['D:1'], undefined);
        const rem = C.remiseOf(D0, TODAY); assert.equal(rem, C.addMonths(TODAY, 1));
        const Ar = C.pieceAge({...D0, p2: {issued: {'N:3': {on: daysAgo(80)}}}}, PC, {limit: 3, today: TODAY, at: 'remise', remise: rem});
        assert.equal(Ar.byKey['N:3'].status, 'old', 'à la date de remise, elle aura plus de 3 mois'); assert.equal(Ar.at, 'remise');
        const ck = C.ageChecks(A); assert.deepEqual(ck.map(c => [c.key, c.level]), [['p8_age', 'warn'], ['p8_nodate', 'warn']]); assert.match(ck[0].text, /Copies trop anciennes : 1/);
        assert.equal(C.ageChecks(A, {level: 'miss'})[0].level, 'miss');
        assert.equal(C.ageChecks(C.pieceAge(D0, {list: []}, {today: TODAY}))[0].level, 'ok');
    });
    await t('🪪 contrôle d’identité : une lettre = écart, jour/mois inversés, prénoms à compléter ; choix par écart ; contrôlée ; un nouveau relevé → à revoir', () => {
        const rel = {id: 'aaaaaaaaaaaa', src: 'typed', kind: 'naissance', at: TODAY, last: 'MAZAUD', first: 'Luc Robert', birth: '6 mars 1972', mother: 'Rose LACCOMBE'};
        let I = C.identity(D0, 2, {rel: [rel]});
        assert.deepEqual(I.gaps.map(r => `${r.f}:${r.kind}`), ['birth:swap', 'mother:one']); assert.deepEqual(I.complete, ['Robert']);
        assert.equal(I.state, 'gaps'); assert.equal(I.canDone, false); assert.deepEqual(C.idBadge(I), {text: '🪪 2 écarts', kind: 'yellow'});
        assert.deepEqual(C.identity(D0, 2, {rel: [rel]}, {oneletter: 'near'}).gaps.map(r => r.f), ['birth'], 'une lettre : « ≈ proche »');
        const choices = Object.fromEntries(I.gaps.map(r => [r.f, {v: 'same', sig: r.sig}]));
        I = C.identity(D0, 2, {rel: [rel], choices}); assert.equal(I.open.length, 0); assert.equal(I.state, 'todo'); assert.equal(I.canDone, true);
        const done = {at: TODAY, sig: I.sig};
        I = C.identity(D0, 2, {rel: [rel], choices, done}); assert.equal(I.state, 'ok'); assert.equal(C.idBadge(I).text, '🪪 contrôlée');
        const rel2 = {id: 'bbbbbbbbbbbb', src: 'typed', kind: 'cni', at: TODAY, last: 'MAZAUD', place: 'Brive'};
        assert.equal(C.identity({...D0, graph: {...GRAPH, persons: {...GRAPH.persons, 2: {...GRAPH.persons[2], birth: {...GRAPH.persons[2].birth, place: 'Tulle'}}}}}, 2, {rel: [rel, rel2], choices, done}).state, 'gaps', 'nouvel écart → à revoir');
        assert.equal(C.identity(D0, 2, {rel: [rel, rel2], choices, done}, {fresh: 'keep'}).state, 'ok');
        assert.deepEqual(C.identity(D0, 2, {rel: [rel], keep: {first: ['Robert']}}).complete, [], '« Laisser »');
        assert.equal(C.identity(D0, 2, {rel: [{...rel, src: 'q'}]}, {src: 'typed'}).state, 'none', 'relevé tapé seulement');
        assert.equal(C.identity(D0, 2, {}).state, 'none'); assert.equal(C.idBadge(C.identity(D0, 2, {})).text, '🪪 pas encore');
        assert.equal(C.parseDate('3 juin 1972'), '1972-06-03'); assert.equal(C.parseDate('03/06/1972'), '1972-06-03');
        const pf = C.prefill({names: ['Luc Robert MAZAUD', 'Jean MAZAUD', 'Rose LACOMBE'], dates: ['1972-06-03'], places: ['Tulle']}, C.ficheOf(D0, 2));
        assert.deepEqual([pf.first, pf.last, pf.father, pf.mother, pf.birth, pf.place], ['Luc Robert', 'MAZAUD', 'Jean MAZAUD', 'Rose LACOMBE', '1972-06-03', 'Tulle']);
    });
    await t('🚦 prêt pour le notaire : 7 cases par héritier, le renonçant grisé, l’option facultative, le résumé du tableau des dossiers', () => {
        const D = {...D0, overrides: {3: {status: 'renonce'}}, courriers: [{id: 1, kind: 'contact', person_id: 2, signe_le: '2026-11-03', reponse: 'yes'}]};
        const Rr = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12', overrides: D.overrides});
        const Pr = K.pieces(Rr, GRAPH, {states: {'N:2': 'have', 'N:3': 'have', 'D:1': 'have', 'N:6': 'have'}});
        const A = C.pieceAge(D, Pr, {limit: 3, today: TODAY});
        const Rd = C.ready(D, Rr, Pr, {proof: C2.proofLinks(D, Rr, Pr, {min: 2}), ages: A, idOf: pid => C.identity(D, pid, {})});
        const luc = Rd.rows.find(r => r.id === 2), cl = Rd.rows.find(r => r.id === 3);
        assert.deepEqual(Object.keys(luc.cells), C.CELLS.map(c => c[0])); assert.equal(C.CELLS.length, 7);
        assert.equal(luc.cells.age.lvl, 'miss', 'copie trop ancienne'); assert.equal(luc.cells.contract.lvl, 'ok'); assert.equal(luc.cells.contact.lvl, 'ok'); assert.equal(luc.cells.option.lvl, 'opt'); assert.equal(luc.cells.id.lvl, 'warn');
        assert.equal(luc.light, 'red'); assert.equal(cl.gone, 'ren'); assert.equal(cl.light, 'grey');
        assert.equal(Rd.total, Rd.rows.filter(r => !r.gone).length);
        assert.equal(C.ready(D, Rr, Pr, {gone: 'hidden'}).rows.some(r => r.id === 3), false);
        assert.equal(C.ready(D, Rr, Pr, {option: 'counted'}).rows.find(r => r.id === 2).cells.option.lvl, 'warn');
        assert.deepEqual(C.readySum(Rd), {ok: Rd.ready, total: Rd.total, level: 'red'});
        const ic = C.idCheck(Rr, pid => C.identity(D, pid, {rel: [{id: 'x', last: 'MAZAUD'}]})); assert.equal(ic.key, 'p8_id'); assert.equal(ic.level, 'warn');
        noId(JSON.stringify(Rd.rows.map(r => [r.name, r.label])));
    });
    await t('⚱️ décès le même jour : repéré, deux colonnes (mort avant | mort après), plusieurs → un ordre par colonne (6 au plus) ; parts qui changent', () => {
        const same = C.sameDay(D0, R); assert.deepEqual(same.map(x => [x.id, x.exact]), [[6, true]]);
        assert.deepEqual(C.sameDay({...D0, graph: {...GRAPH, persons: {...GRAPH.persons, 6: {...GRAPH.persons[6], death: {date: '2026-01-02', year: 2026}}}}}, R), []);
        const O = C.orders(1, [6]); assert.deepEqual(O.cols.map(c => c.status[6]), ['dead_before', 'dead_after']);
        assert.equal(C.orders(1, [6, 3]).cols.length, 6); assert.equal(C.orders(1, [6, 3, 2]).tooMany, true);
        const compute = Dx => K.compute(Dx.graph, {deceasedId: 1, deathDate: Dx.death_iso, overrides: Dx.overrides});
        const cols = O.cols.map(c => C.scenario(compute, D0, c.status));
        assert.ok(cols[0].rows.some(r => r.id === 5), 'mort avant : Léa représente son père'); assert.equal(cols[1].rows.some(r => r.id === 5), false);
        assert.ok(C.diffIds(cols).includes(5));
        assert.deepEqual(C.COMO_CHOICES.map(c => c[2]), ['dead_before', 'dead_after', 'dead_before', ''], '« ordre inconnu » calculé comme « mort avant »');
    });
    await t('🕶 copie anonymisée : Héritier A/B, le département, l’année, pas de montant ; l’anti-fuite trouve et remplace ; aucun nom dans la page', () => {
        const M = C.anonModel(D0, R, PC, {today: TODAY, question: 'Paul est mort le même jour ; Léa hérite-t-elle ?'});
        const html = C.anonHtml(M);
        assert.match(html, /Héritier A/); assert.match(html, /Corrèze/); assert.match(M.dec, /né en 1940/); assert.doesNotMatch(html, /2026-03-12|12 mars/);
        assert.equal(C.deptOf('Tulle (19)'), 'Corrèze'); assert.equal(C.deptOf('19000 Tulle'), 'Corrèze'); assert.equal(C.deptOf('Tulle', 'Corrèze'), 'Corrèze');
        assert.equal(C.anonDate('1972-06-03', 'decade'), 'années 1970');
        const terms = C.leakTerms(D0); const kinds = new Set(terms.map(x => x.kind));
        assert.ok(kinds.has('name') && kinds.has('first') && kinds.has('place') && kinds.has('number'));
        assert.equal(C.leakTerms(D0, {rare: false}).some(x => x.kind === 'first'), false);
        const q = 'Paul MAZAUD et Léa, à Naves : 12 500 € de dette, dossier 2026-031.';
        const found = C.findTerms(q, terms); assert.deepEqual(found.map(x => x.v).sort(), ['2026-031', 'Léa', 'MAZAUD', 'Naves', 'Paul'].sort());
        const s = C.amounts(C.scrub(q, found)); assert.equal(s, '(prénom) (nom) et (prénom), à (commune) : (montant) de dette, dossier (numéro).');
        assert.match(C.amounts('12 500 €', 'rounded'), /environ 10/);
        assert.deepEqual(C.findTerms(q, terms, ['Naves']).some(x => x.v === 'Naves'), false, '« Garder quand même »');
        const page = C.anonHtml(C.anonModel(D0, R, PC, {today: TODAY, question: s})).replace(/<style[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
        assert.deepEqual(C.findTerms(page, terms.filter(x => x.kind !== 'place' || x.v !== 'Corrèze')), []);
        noId(page);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-plus8-'));
    const dir = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased'],[2,'Luc','MAZAUD','male','living'],[3,'Claire','DURAND','female','living'],[4,'Rose','LACOMBE','female','living'],[5,'Léa','MAZAUD','female','living'],[6,'Paul','MAZAUD','male','deceased']] as $r) { $ins->execute($r); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']); $ev->execute([6, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']);
$ev->execute([2, $tag('BIRT'), '3 juin 1972', 1972, '1972-06-03']); $ev->execute([4, $tag('BIRT'), '1 juin 1950', 1950, '1950-06-01']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3),(100,6)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(101,6,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(101,5)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP8_PORT) || 20888;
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
    const kioskIn = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_enter')).status, 200);
    const kioskOut = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_exit')).status, 200);
    let A = 0;
    const firstName = pid => php(`echo $pdo->query('SELECT first_name FROM persons WHERE id=${pid}')->fetchColumn();`).stdout.trim();
    try {
        await t('serveur : 🪪 relevé, choix par écart, « contrôlée », prénom ajouté — chacun avec ↶ ; refus', async () => {
            A = (await w({ op: 'save', deceased_id: 1, title: 'Succession MAZAUD', number: '2026-031', notary_text: 'Étude VALOMBRE' })).id;
            let D = await get('get', { id: A }); assert.deepEqual(D.p8, { ids: {}, como: {} });
            const r = await w({ op: 'p8_rel_save', case_id: A, person_id: 2, rel: { kind: 'naissance', label: 'SCEC Tulle', last: 'MAZAUD', first: 'Luc Robert', birth: '6 mars 1972', mother: 'Rose LACCOMBE' } });
            assert.match(r.id, /^[0-9a-f]{12}$/); assert.equal(r.entry.rel.length, 1);
            D = await get('get', { id: A }); let I = C.identity(D, 2, D.p8.ids['2']);
            assert.deepEqual(I.gaps.map(x => x.f), ['birth', 'mother']); assert.deepEqual(I.complete, ['Robert']);
            for (const g of I.gaps) await w({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'choices', field: g.f, value: { v: 'same', note: 'Vu le livret de famille', sig: g.sig } });
            D = await get('get', { id: A }); I = C.identity(D, 2, D.p8.ids['2']); assert.equal(I.state, 'todo'); assert.equal(D.p8.ids['2'].choices.birth.note, 'Vu le livret de famille');
            const dn = await w({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'done', value: { sig: I.sig } }); assert.equal(dn.prev, null);
            D = await get('get', { id: A }); assert.equal(C.identity(D, 2, D.p8.ids['2']).state, 'ok');
            assert.match(D.journal.map(j => j.text).join('\n'), /🪪 Luc MAZAUD : identité contrôlée/);
            await w({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'done', value: dn.prev, undo: 1 });
            D = await get('get', { id: A }); assert.equal(C.identity(D, 2, D.p8.ids['2']).state, 'todo', '↶');
            const af = await w({ op: 'p8_id_addfirst', case_id: A, person_id: 2, add: 'Robert' }); assert.equal(af.first, 'Luc Robert'); assert.equal(firstName(2), 'Luc Robert');
            await w({ op: 'p8_id_addfirst', case_id: A, person_id: 2, undo: 1, first: af.prev }); assert.equal(firstName(2), 'Luc', '↶');
            const kp = await w({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'keep', value: { first: ['Robert'] } });
            D = await get('get', { id: A }); assert.deepEqual(C.identity(D, 2, D.p8.ids['2']).complete, []);
            await w({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'keep', value: kp.prev }); D = await get('get', { id: A }); assert.equal(D.p8.ids['2'].keep, undefined);
            const del = await w({ op: 'p8_rel_del', case_id: A, person_id: 2, id: r.id }); assert.equal(del.entry.rel.length, 0);
            await w({ op: 'p8_rel_restore', case_id: A, person_id: 2, rel: del.prev, index: del.index }); assert.equal((await get('get', { id: A })).p8.ids['2'].rel[0].id, r.id, '↶ le relevé revient');
            await bad({ op: 'p8_rel_save', case_id: A, person_id: 2, rel: { kind: 'naissance' } }, /vide/);
            await bad({ op: 'p8_id_set', case_id: A, person_id: 2, part: 'choices', field: 'pirate', value: null }, /Champ inconnu/);
            await bad({ op: 'p8_id_set', case_id: A, person_id: 0, part: 'done', value: null }, /héritier/);
            await bad({ op: 'p8_id_addfirst', case_id: A, person_id: 2, add: '<b>' }, /Prénom incorrect/);
        });
        await t('serveur : ⚱️ l’ordre des décès — source obligatoire, statut retenu, journal avec la source ; ↶ remet tout', async () => {
            await bad({ op: 'p8_como_set', case_id: A, person_id: 6, choice: 'unknown', source: '' }, /source est obligatoire/);
            await bad({ op: 'p8_como_set', case_id: A, person_id: 6, choice: 'pirate', source: 'x' }, /Choix inconnu/);
            const r = await w({ op: 'p8_como_set', case_id: A, person_id: 6, choice: 'unknown', source: 'Rapport de gendarmerie : sans heure distincte' });
            let D = await get('get', { id: A });
            assert.equal(D.overrides['6'].status, 'dead_before'); assert.equal(D.p8.como['6'].choice, 'unknown');
            assert.match(D.journal.map(j => j.text).join('\n'), /⚱️ Paul MAZAUD, mort le même jour que le défunt : ordre inconnu.*source : Rapport de gendarmerie/);
            await w({ op: 'p8_como_undo', case_id: A, person_id: 6, prev: r.prev });
            D = await get('get', { id: A }); assert.equal(D.overrides?.['6']?.status || '', r.prev.status); assert.deepEqual(D.p8.como, {});
        });
        await t('serveur : 🕶 une ligne au journal et au registre des accès, jamais le contenu ; ⏳ « Redemander » laisse la pièce en main', async () => {
            await w({ op: 'p8_anon_note', case_id: A, format: 'html', terms: 12 });
            const D = await get('get', { id: A }); const j = D.journal.find(x => /Copie anonymisée/.test(x.text));
            assert.match(j.text, /page \.html, 12 noms et lieux/); assert.doesNotMatch(j.text, /MAZAUD|Héritier A/);
            const al = JSON.parse(php(`echo json_encode($pdo->query("SELECT kind, what FROM access_log ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC));`).stdout); assert.deepEqual(al, { kind: 'export', what: 'succ_anon|html' });
            await w({ op: 'piece', case_id: A, key: 'N:2', state: 'have', what: 'Naissance de Luc MAZAUD' });
            await w({ op: 'p2_piece_issued', case_id: A, key: 'N:2', issued_on: OLD, what: 'Naissance de Luc MAZAUD' });
            const g = await w({ op: 'p2_group_letters', case_id: A, renew: 1, groups: [{ service: 'Mairie de Tulle', keys: ['N:2'], letter: 'Merci de m’envoyer une copie récente.' }] });
            const D2 = await get('get', { id: A });
            assert.equal(D2.pieces['N:2'].state, 'have', 'la pièce reste en main'); assert.ok(D2.courriers.some(c => /Demande de copies récentes \(1\)/.test(c.objet)));
            assert.match(D2.journal.map(x => x.text).join('\n'), /⏳ Copies récentes redemandées : 1 lettre/);
            await w({ op: 'p2_group_undo', case_id: A, ids: g.ids }); assert.equal((await get('get', { id: A })).pieces['N:2'].state, 'have', '↶ : toujours en main');
        });
        await t('serveur : mode consultation — rien ne se lit ni ne s’écrit', async () => {
            await kioskIn();
            try {
                for (const [op, q] of [['p8_case', { case_id: A }], ['p8_identity', { case_id: A, person_id: 2 }], ['p8_places', { case_id: A, names: 'Tulle' }]]) { const r = await api('successoral', { op, ...q }); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /MAZAUD|Tulle/); }
                for (const b of [{ op: 'p8_rel_save', case_id: A, person_id: 2, rel: { last: 'X' } }, { op: 'p8_como_set', case_id: A, person_id: 6, choice: 'none' }, { op: 'p8_anon_note', case_id: A }, { op: 'p8_id_addfirst', case_id: A, person_id: 2, add: 'X' }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
            } finally { await kioskOut(); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        // les pièces : une trop ancienne (Luc), une récente (Claire), une sans date (le décès)
        for (const [key, what, on] of [['N:3', 'Naissance de Claire DURAND', FRESH], ['D:1', 'Décès de Jean MAZAUD', '']]) {
            await w({ op: 'piece', case_id: A, key, state: 'have', what });
            if (on) await w({ op: 'p2_piece_issued', case_id: A, key, issued_on: on, what });
        }
        const ok = php(`require_once 'lib/successoral.php'; $pdo->prepare("UPDATE succ_cases SET death_place_text='Naves (19)' WHERE id=?")->execute([${A}]); echo 'ok';`); assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark, hash = '#successoral') => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = []; const box = { dialogs: 0 };
            pg.on('dialog', d => { box.dialogs++; d.dismiss().catch(() => {}); });
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + hash); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus8?.idDialog && window.LCNDA_SUCC_P8 && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs, box };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(200); return pg.screenshot({ path: path.join(UX, `sp8-${name}.png`) }); };
        const tab = async (pg, k, sel) => { await pg.evaluate(([i, x]) => window.LCNDA_EXT.successoral.openCase(i, x), [A, k]); await pg.waitForSelector(sel, { timeout: 15000 }); await pg.waitForTimeout(250); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(900); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        try {
            for (const [W, Hh, dark, tag] of [[1440, 900, false, '1440'], [390, 844, false, '390'], [390, 844, true, '390-sombre']]) {
                await t(`navigateur ${tag} : ⏳ 📑 Pièces, 🚦 Pour le notaire, 🪪 ⚱️ 👥 Héritiers — noms jamais de numéro, pas de défilement de côté, aucune erreur`, async () => {
                    const { ctx, pg, errs, box } = await open(W, Hh, dark);
                    await tab(pg, 'pieces', '[data-sp8-ageband]');
                    let txt = await pg.textContent('[data-sp8-ageband]'); assert.match(txt, /1 copie a plus de 3 mois/); assert.match(txt, /1 n’a pas de date de délivrance/); assert.match(txt, /usage, pas une règle de loi/);
                    assert.equal(await pg.textContent('th[data-sp8-agecol]'), 'Délivrée · âge');
                    assert.match(await pg.textContent('tr[data-succ-piece="N:2"]'), /5 mois · ⛔ trop ancienne/); assert.ok(await pg.$('tr[data-succ-piece="N:2"] .sp8-bar'));
                    assert.match(await pg.textContent('tr[data-succ-piece="D:1"]'), /date non notée/);
                    await noSide(pg); await shot(pg, `pieces-${tag}`);
                    await pg.click('[data-sp8-ageonly]'); await pg.waitForFunction(() => document.querySelector('tr[data-succ-piece="N:3"]')?.hidden === true);
                    assert.equal(await pg.$eval('tr[data-succ-piece="N:2"]', e => e.hidden), false);
                    await pg.click('[data-sp8-ageonly]'); await pg.waitForFunction(() => document.querySelector('tr[data-succ-piece="N:3"]')?.hidden === false);
                    await tab(pg, 'notary', 'details.sp8-ready');
                    await pg.evaluate(() => { document.querySelector('details.sp8-ready').open = true; });
                    txt = await pg.textContent('details.sp8-ready'); assert.match(txt, /🚦 Prêt pour le notaire/); assert.match(txt, /prêts sur/); assert.match(txt, /Luc MAZAUD/); noId(txt);
                    assert.equal(await pg.$eval('[data-sp8-rpane="case"]', e => e.hidden), false, '« Tout le dossier » d’abord : le 📋 d’avant reste visible');
                    await pg.click('[data-sp8-rtab="heirs"]'); assert.equal(await pg.$eval('[data-sp8-rpane="heirs"]', e => e.hidden), false);
                    assert.ok((await pg.$$('[data-sp8-rrow]')).length >= 3); await noSide(pg); await shot(pg, `pret-${tag}`);
                    await pg.click('[data-sp8-rtab="case"]'); assert.equal(await pg.$eval('[data-sp8-rpane="case"]', e => e.hidden), false);
                    assert.match(await pg.textContent('[data-sp8-rpane="case"]'), /Copies trop anciennes : 1/); assert.match(await pg.textContent('[data-sp8-rpane="case"]'), /Identité à contrôler/);
                    await pg.click('[data-sp8-rtab="heirs"]');
                    await tab(pg, 'heirs', '[data-sp8-id="2"]');
                    assert.match(await pg.textContent('[data-sp8-id="2"]'), /🪪/);
                    txt = await pg.textContent('[data-sp8-como-band]'); assert.match(txt, /Paul MAZAUD .* est mort le même jour que le défunt/); noId(txt);
                    await noSide(pg); await shot(pg, `heritiers-${tag}`);
                    assert.equal(box.dialogs, 0, 'aucune fenêtre du navigateur'); assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur 1440 : 🪪 la fenêtre — un relevé, un écart choisi, « contrôlée », puis ↶ ; « Laisser » le prénom', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'heirs', '[data-sp8-id="3"]');
                await pg.click('[data-sp8-id="3"]'); await pg.waitForSelector('dialog[open] [data-sp8-idbody]');
                await pg.click('dialog[open] [data-sp8-relnew]'); await pg.waitForSelector('dialog[open] [data-sp8-relform]');
                await pg.selectOption('dialog[open] [data-sp8-rf="kind"]', 'cni');
                await pg.fill('dialog[open] [data-sp8-rf="last"]', 'DURRAND'); await pg.fill('dialog[open] [data-sp8-rf="first"]', 'Claire Anne');
                await pg.fill('dialog[open] [data-sp8-rf="birth"]', '2 février 1975'); await pg.waitForFunction(() => /Compris/.test(document.querySelector('dialog[open] [data-sp8-parsed]')?.textContent || ''));
                await shot(pg, 'releve-1440');
                await pg.click('dialog[open] [data-sp8-relsave]'); await waitToast(pg, /Relevé noté : Carte d’identité/);
                await pg.waitForSelector('dialog[open] [data-sp8-gap="last"]');
                let txt = await pg.textContent('dialog[open] [data-sp8-idbody]'); assert.match(txt, /une lettre de différence/); assert.match(txt, /Ajouter « Anne » sur la fiche/); noId(txt);
                assert.equal(await pg.$eval('dialog[open] [data-sp8-done]', b => b.disabled), true, 'choisis d’abord');
                await noSide(pg); await shot(pg, 'identite-1440');
                await pg.click('dialog[open] [data-sp8-gap="last"] [data-sp8-choice="same"]'); await waitToast(pg, /Choix noté/);
                await pg.waitForFunction(() => document.querySelector('dialog[open] [data-sp8-done]')?.disabled === false);
                await pg.click('dialog[open] [data-sp8-keep="Anne"]'); await waitToast(pg, /Fiche laissée telle quelle/);
                await pg.click('dialog[open] [data-sp8-done]'); await waitToast(pg, /Claire DURAND : identité contrôlée/);
                let D = await get('get', { id: A }); assert.equal(C.identity(D, 3, D.p8.ids['3']).state, 'ok'); assert.equal(firstName(3), 'Claire', 'rien n’est changé sur la fiche');
                await pg.waitForSelector('dialog[open] [data-sp8-undone]');
                await undo(pg); D = await get('get', { id: A }); assert.equal(D.p8.ids['3'].done, undefined, '↶');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 390 : ⚱️ les deux dévolutions côte à côte, la source obligatoire, « ordre inconnu » retenu, puis ↶', async () => {
                const { ctx, pg, errs, box } = await open(390, 844, false);
                await tab(pg, 'heirs', '[data-sp8-como]');
                await pg.click('[data-sp8-como]'); await pg.waitForSelector('dialog[open] [data-sp8-comobody]');
                const txt = await pg.textContent('dialog[open] [data-sp8-comobody]');
                assert.match(txt, /Si Paul MAZAUD est mort avant/); assert.match(txt, /Si Paul MAZAUD est mort après/); assert.match(txt, /Léa MAZAUD/); assert.match(txt, /à vérifier/); noId(txt);
                assert.ok(await pg.$('dialog[open] [data-sp8-comobody] a[href^="https://www.legifrance.gouv.fr/"]'), '↗ art. 725-1');
                await noSide(pg); await shot(pg, 'como-390');
                await pg.check('dialog[open] input[name="como"][value="unknown"]');
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /source est obligatoire/);
                assert.ok(await pg.$('dialog[open] [data-sp8-comobody]'), 'la fenêtre reste ouverte');
                await pg.fill('dialog[open] textarea[name="source"]', 'Rapport de gendarmerie du 15 mars 2026');
                await pg.click('dialog[open] [type=submit]'); await waitToast(pg, /Paul MAZAUD : « ordre inconnu » retenu/);
                let D = await get('get', { id: A }); assert.equal(D.overrides['6'].status, 'dead_before'); assert.equal(D.p8.como['6'].source, 'Rapport de gendarmerie du 15 mars 2026');
                await undo(pg); D = await get('get', { id: A }); assert.deepEqual(D.p8.como, {}, '↶'); assert.equal(D.overrides?.['6']?.status || '', '');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🕶 copie anonymisée — sous 🙈, aperçu, anti-fuite (remplacé, « Garder quand même »), .html sans aucun nom ; 📮 Redemander', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await tab(pg, 'heirs', '.succ-page details.ui-ph-more'); await pg.click('.succ-page details.ui-ph-more > summary'); await pg.waitForSelector('[data-sp8-anon]', { state: 'attached', timeout: 15000 });
                await pg.waitForSelector('.ui-actmenu.ui-pop:popover-open');
                assert.match((await pg.textContent('.ui-actmenu.ui-pop:popover-open')).replace(/\s+/g, ''), /🙈Écranpartagé🕶Copieanonymisée…/, 'juste sous 🙈 Écran partagé, dans le menu ⋯ montré');
                await pg.click('.ui-actmenu.ui-pop:popover-open >> text=Copie anonymisée…'); await pg.waitForSelector('dialog[open] [data-sp8-apreview]');
                let prev = await pg.textContent('dialog[open] [data-sp8-apreview]'); assert.match(prev, /Héritier A/); assert.match(prev, /Corrèze/); assert.doesNotMatch(prev, /MAZAUD|LACOMBE|DURAND|Naves|2026-031/);
                await pg.fill('dialog[open] [data-sp8-aq]', 'Paul MAZAUD est mort à Naves le même jour ; 12 500 € de dette.');
                await pg.waitForFunction(() => /remplacé par/.test(document.querySelector('dialog[open] [data-sp8-areview]')?.textContent || ''));
                prev = await pg.textContent('dialog[open] [data-sp8-apreview]'); assert.match(prev, /\(prénom\) \(nom\) est mort à \(commune\)/); assert.match(prev, /\(montant\)/); assert.doesNotMatch(prev, /MAZAUD|12 500/);
                assert.equal(await pg.getAttribute('dialog[open] [data-sp8-leak]', 'data-sp8-leak'), 'ok');
                await pg.click('dialog[open] [data-sp8-akeep="Naves"]'); await pg.waitForFunction(() => /Gardé quand même : Naves/.test(document.querySelector('dialog[open] [data-sp8-areview]')?.textContent || ''));
                assert.match(await pg.textContent('dialog[open] [data-sp8-apreview]'), /Naves/);
                await pg.click('dialog[open] [data-sp8-aunkeep]'); await pg.waitForFunction(() => !/Naves/.test(document.querySelector('dialog[open] [data-sp8-apreview]')?.textContent || ''));
                await noSide(pg); await shot(pg, 'anonyme-1440');
                const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('dialog[open] [type=submit]')]);
                assert.equal(dl.suggestedFilename(), 'dossier-x-demande-avis.html');
                const page = fs.readFileSync(await dl.path(), 'utf8'); assert.match(page, /Dossier X/); assert.match(page, /Héritier A/);
                assert.doesNotMatch(page, /MAZAUD|LACOMBE|DURAND|VALOMBRE|Naves|Tulle|2026-031|Luc|Claire|Rose|Léa|Paul|Jean|data:image|<img/); noId(page.replace(/<style[\s\S]*?<\/style>/, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' '));
                await waitToast(pg, /Copie anonymisée enregistrée/);
                const D = await get('get', { id: A }); assert.ok(D.journal.filter(j => /🕶 Copie anonymisée faite \(page \.html/.test(j.text)).length >= 2);
                // ⏳ 📮 Redemander : la fenêtre existante « Une lettre par service », avec « une copie récente »
                await tab(pg, 'pieces', '[data-sp8-renew-all]');
                await pg.click('[data-sp8-renew-all]'); await pg.waitForSelector('dialog[open]');
                await pg.waitForFunction(() => /Les actes à redemander, regroupés/.test(document.querySelector('dialog[open]')?.textContent || ''));
                const dtx = await pg.evaluate(() => [...document.querySelectorAll('dialog[open] textarea')].map(x => x.value).join('\n') + document.querySelector('dialog[open]').textContent);
                assert.match(dtx, /une copie récente/); assert.match(dtx, /Luc MAZAUD/);
                await noSide(pg); await shot(pg, 'redemander-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 📐 « Améliorer dans l’atelier de mise en page » — 🕶 (l’arbre en image et le texte), 🚦 et 🪪 : l’atelier s’ouvre avec le visuel dedans', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                const layoutOpened = async (click, title, img = false) => {
                    await pg.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
                    await click();
                    await pg.waitForSelector(`dialog.ly-editor[open] [data-ly-board]${img ? ' .ly-frame image' : ''}`, { timeout: 20000 }); await pg.waitForTimeout(400);
                    const r = await pg.evaluate(() => { const d = document.querySelector('dialog.ly-editor[open]'); return { name: d.querySelector('[data-ly-name]')?.value || '', board: d.querySelector('[data-ly-board]').textContent.replace(/\s+/g, ' '), img: [...d.querySelectorAll('[data-ly-board] .ly-frame image')].map(i => i.getAttribute('href') || '').find(x => /^data:image\/png/.test(x)) || '' }; });
                    assert.match(r.name, title);
                    if (img) assert.ok(r.img.length > 2000, `l’arbre anonymisé en image dans le cadre (${r.img.length} octets)`);
                    await pg.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
                    return r;
                };
                // 🕶 : l'arbre (image) et le texte, toujours sans nom
                await tab(pg, 'heirs', '.succ-page details.ui-ph-more'); await pg.click('.succ-page details.ui-ph-more > summary'); await pg.waitForSelector('[data-sp8-anon]', { state: 'attached', timeout: 15000 });
                await pg.click('.ui-actmenu.ui-pop:popover-open >> text=Copie anonymisée…'); await pg.waitForSelector('dialog[open] [data-sp8-layout="anon"]');
                let r = await layoutOpened(() => pg.click('dialog[open] [data-sp8-layout="anon"]'), /Dossier X/, true);
                assert.match(r.board, /Héritier A/); assert.doesNotMatch(r.board + r.name, /MAZAUD|LACOMBE|DURAND|Naves|2026-031/);
                await shot(pg, 'atelier-anonyme-1440');
                // 🚦 : le tableau de chaque héritier
                await tab(pg, 'notary', 'details.sp8-ready'); await pg.evaluate(() => { document.querySelector('details.sp8-ready').open = true; });
                await pg.click('[data-sp8-rtab="heirs"]');
                r = await layoutOpened(() => pg.click('[data-sp8-layout="ready"]'), /Prêt pour le notaire — 2026-031/);
                assert.match(r.board, /Luc MAZAUD/); assert.match(r.board, /Lien prouvé/);
                // 🪪 : la comparaison fiche ↔ pièces
                await tab(pg, 'heirs', '[data-sp8-id="3"]');
                await pg.click('[data-sp8-id="3"]'); await pg.waitForSelector('dialog[open] [data-sp8-layout="id"]');
                r = await layoutOpened(() => pg.click('dialog[open] [data-sp8-layout="id"]'), /Contrôle d’identité — Claire DURAND/);
                assert.match(r.board, /DURRAND/); assert.match(r.board, /Fiche : DURAND/);
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🚦 la colonne du tableau des dossiers — le feu du dossier, sans nom', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false); // le résumé 🚦 a été gardé après le calcul, dans les essais d'avant
                await pg.waitForSelector('.succ-board', { timeout: 15000 });
                const head = await pg.$$eval('.succ-board thead th', ths => ths.map(x => x.textContent.trim())); assert.ok(head.includes('🚦'));
                await pg.waitForSelector('.succ-board td.succ-bready .sp8-dot', { timeout: 15000 });
                assert.match(await pg.textContent('.succ-board td.succ-bready'), /\d+ sur \d+/);
                await noSide(pg); await shot(pg, 'tableau-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
