'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, six aides : l'onglet « 🧭 Aides » d'un dossier (🔍 autres héritiers possibles ?, 👵 valeur de l'usufruit,
 * 🌐 courriers en langue étrangère, 📝 procuration et attestation), ⏱ délais moyens, 🎓 dossier d'exemple.
 *         node tests/test-successoral-plus6.js     (port SP6_PORT ou 20886 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp6-*.png)
 *  1. sans serveur : les trous de l'arbre (les cinq sortes), le barème de l'art. 669 du CGI (bornes), usufruit et nue-propriété
 *     en euros (total juste), les lettres en sept langues (champs B6, jamais le nom du défunt), procuration et attestation,
 *     liens officiels ↗ (Légifrance, service-public) ;
 *  2. le serveur : 🎓 l'exemple (une seule fois, arbre fictif, aucune fiche créée, marqué), 🔍 « vérifié » puis ↶, 👵 l'âge
 *     puis ↶, refus, ⏱ délais moyens (étapes, réponses, organismes) sans l'exemple, 📊 📅 sans l'exemple, suppression puis ↶,
 *     mode consultation : rien ne se lit ni ne s'écrit ;
 *  3. le navigateur à 1440, 390 et 390 en sombre : les quatre outils, « vérifié » puis « ↶ Annuler », l'usufruit dans 👥 Héritiers
 *     en euros, une lettre en polonais gardée comme modèle puis ↶, le bandeau « Exemple » et sa suppression puis ↶, ⏱ délais
 *     moyens ; pas de défilement de côté, aucune erreur, aucune fenêtre du navigateur.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/heritage-successoral-plus6-core.js');
const O = require('../assets/js/heritage-successoral-outils-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };

/** un petit arbre : le défunt (1), sa femme (2, remariage après 3), un fils (4) marié sans enfant, un fils mort sans enfant (5), un frère (6) sans décès */
const P = (id, first, last, g, status, birth = null, death = null, cs = 'unknown') => ({id, first, last, gender: g, status, children_status: cs, birth: birth ? {date: birth, year: Number(birth.slice(0, 4))} : null, death: death ? {date: death} : null, dead_event: !!death});
const GRAPH = {
    persons: {1: P(1, 'Jean', 'MAZAUD', 'male', 'deceased', '1940', '2026-03-12'), 2: P(2, 'Rose', 'LACOMBE', 'female', 'living', '1950-06-01'), 3: P(3, 'Anne', 'DURAND', 'female', 'unknown'),
        4: P(4, 'Luc', 'MAZAUD', 'male', 'living', '1970'), 5: P(5, 'Paul', 'MAZAUD', 'male', 'deceased', '1965', '2000-01-01'), 6: P(6, 'Henri', 'MAZAUD', 'male', 'unknown', '1942'),
        7: P(7, 'Claire', 'DURAND', 'female', 'living'), 8: P(8, 'Émile', 'MAZAUD', 'male', 'deceased', '1910', '1970-01-01'), 9: P(9, 'Marthe', 'VALOMBRE', 'female', 'deceased', '1912', '1980-01-01')},
    parents: [[4, 1], [4, 2], [5, 1], [5, 3], [1, 8], [1, 9], [6, 8], [6, 9]].map(([child, parent]) => ({child, parent, rel: 'biological'})),
    unions: [{id: 50, a: 1, b: 3, married: true, divorced: true}, {id: 51, a: 1, b: 2, married: true}, {id: 52, a: 4, b: 7, married: true}, {id: 53, a: 8, b: 9, married: true}],
};

(async () => {
    /* ═════ 1. sans serveur ═════ */
    await t('🔍 les trous de l’arbre : mariage sans enfant, frère sans décès, remariage, enfant mort sans descendance, parents sans fratrie ; « vérifié » lu', () => {
        const D = {deceased_id: 1, graph: GRAPH, p6: {gaps: {'sib:6': '2026-11-01'}}};
        const G = C.gaps(D);
        assert.deepEqual(G.map(g => g.key), ['mar:52', 'sib:6', 'remar:1', 'desc:5', 'pfr:8', 'pfr:9']);
        assert.equal(G.find(g => g.key === 'mar:52').name, 'Luc MAZAUD × Claire DURAND');
        assert.equal(G.find(g => g.key === 'sib:6').checked, '2026-11-01');
        assert.ok(G.every(g => g.text && !/Personne #|fiche n°/.test(g.text + g.name)));
        assert.deepEqual(C.gaps({deceased_id: 0, graph: GRAPH}), []);
        // un enfant noté « sans enfant » (children_status none) n'est plus une piste
        const G2 = C.gaps({deceased_id: 1, graph: {...GRAPH, persons: {...GRAPH.persons, 5: {...GRAPH.persons[5], children_status: 'none'}}}});
        assert.equal(G2.some(g => g.key === 'desc:5'), false);
        assert.equal(C.GAP_KINDS.length, 5);
    });
    await t('👵 barème de l’art. 669 du CGI : bornes (20 → 90 %, 21 → 80 %, 90 → 20 %, 91 → 10 %), âge révolu, usufruit et nue-propriété en euros (total juste)', () => {
        assert.deepEqual([20, 21, 30, 31, 50, 51, 70, 71, 90, 91, 105].map(a => C.usufruct(a).usu), [90, 80, 80, 70, 60, 50, 40, 30, 20, 10, 10]);
        assert.equal(C.usufruct(''), null); assert.equal(C.usufruct(-1), null);
        assert.equal(C.BAREME_ROWS.length, 9); assert.deepEqual(C.BAREME_ROWS[0], {from: 0, to: 20, usu: 90, nue: 10});
        assert.equal(C.ageAt('1950-06-01', '2026-03-12'), 75); assert.equal(C.ageAt('1950-03-12', '2026-03-12'), 76); assert.equal(C.ageAt('1950', '2026-03-12'), 76); assert.equal(C.ageAt('', '2026-03-12'), null);
        const S = C.usuSplit(10001, 75); assert.deepEqual([S.usuCents, S.nueCents, S.usu], [3000, 7001, 30]);
        const R = {rows: [{id: 2, role: 'spouse', name: 'Rose LACOMBE', share: '1/4'}, {id: 4, role: 'heir', name: 'Luc MAZAUD', share: '3/8'}, {id: 5, role: 'heir', name: 'Paul MAZAUD', share: '3/8'}, {id: 9, role: 'out', share: '0'}]};
        const E = C.usuEuros(R, 10000001, 75);
        assert.equal(E.usu.cents, 3000000); assert.equal(E.usu.cents + E.lines.reduce((s, l) => s + l.cents, 0), 10000001, 'la somme tombe juste');
        assert.deepEqual(E.lines.map(l => l.id), [4, 5]);
        const U = C.usufructuary({graph: GRAPH, death_iso: '2026-03-12', p6: {}}, R); assert.deepEqual([U.name, U.age, U.auto, U.exact], ['Rose LACOMBE', 75, true, true]);
        assert.equal(C.usufructuary({graph: GRAPH, death_iso: '2026-03-12', p6: {usu_age: 82}}, R).age, 82, 'l’âge tapé l’emporte');
        assert.match(C.LINKS.cgi669, /^https:\/\/www\.legifrance\.gouv\.fr\/.+669/);
    });
    await t('🌐 sept langues : l’appel selon le sexe, la date dans la langue, le notaire à défaut, les champs B6 ; jamais le nom du défunt', () => {
        assert.deepEqual(C.LANGS.map(l => l[0]), ['en', 'es', 'de', 'it', 'pt', 'nl', 'pl']);
        const D = {graph: GRAPH, number: '2026-014', notary: '', addresses: {4: {lines: ['3 rue des Lilas', '19000 Tulle']}}, fees: []};
        const v = O.letterValues(D, {id: 4, kin: 'Fils'}, {sender: 'Cabinet LACOMBE'});
        const want = {en: /Dear Mr Luc MAZAUD/, es: /Estimado señor Luc MAZAUD:/, de: /Sehr geehrter Herr Luc MAZAUD/, it: /Gentile signor Luc MAZAUD/, pt: /Exmo\. Senhor Luc MAZAUD/, nl: /Geachte heer Luc MAZAUD/, pl: /Szanowny Panie,/};
        for (const [lang] of C.LANGS) {
            const L = C.foreignLetter(lang, v, 'male', '2026-12-11');
            assert.match(L.text, want[lang], lang); assert.match(L.text, /2026-014/); assert.match(L.text, /Cabinet LACOMBE/); assert.match(L.text, /3 rue des Lilas/);
            assert.ok(L.text.includes(C.NOTARY[lang]), `${lang} : le notaire à défaut`); assert.doesNotMatch(L.text, /Jean|\{/, `${lang} : ni défunt ni champ resté`);
            assert.deepEqual(O.unknownFields(C.foreignTemplate(lang)), [], `${lang} : que des champs connus de B6`);
            assert.doesNotMatch(C.foreignTemplate(lang), /\{civilité\}/);
        }
        assert.match(C.foreignLetter('de', v, 'male', '2026-12-11').text, /11\. Dezember 2026/);
        assert.match(C.foreignLetter('en', v, 'female', '2026-12-11').text, /Dear Mrs/);
        assert.match(C.foreignLetter('en', {...v, notaire: 'Maître DURAND'}, '', '2026-12-11').text, /instructed by Maître DURAND/);
    });
    await t('📝 procuration et attestation sur l’honneur : champs remplis, qualité en minuscule, adresse vide en pointillés ; ↗ formulaire officiel de renonciation (pas de copie)', () => {
        const D = {graph: GRAPH, number: '2026-014', notary: 'Maître DURAND', addresses: {}, fees: []};
        const v = O.letterValues(D, {id: 4, kin: 'Fils'}, {sender: 'Cabinet LACOMBE', date: '11 déc. 2026', t: s => s});
        const Pr = C.modelLetter('procuration', v).text, At = C.modelLetter('attestation', v).text;
        assert.match(Pr, /^PROCURATION/); assert.match(Pr, /Monsieur Luc MAZAUD/); assert.match(Pr, /donne pouvoir à Cabinet LACOMBE/); assert.match(Pr, /Bon pour pouvoir/); assert.match(Pr, /demeurant …/);
        assert.match(At, /^ATTESTATION SUR L’HONNEUR/); assert.match(At, /être fils de la personne décédée/); assert.match(At, /Maître DURAND/);
        for (const m of C.MODELS) assert.deepEqual(O.unknownFields(m.body), []);
        assert.match(C.LINKS.renonciation, /^https:\/\/www\.service-public\.gouv\.fr\//);
        assert.equal(C.barPct(5, 10), 50); assert.equal(C.barPct(0, 10), 0); assert.equal(C.barPct(1, 1000), 2);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-plus6-'));
    const dir = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased'],[2,'Luc','MAZAUD','male','living'],[3,'Claire','DURAND','female','living'],[4,'Rose','LACOMBE','female','living']] as $r) { $ins->execute($r); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']); $ev->execute([4, $tag('BIRT'), '1 juin 1950', 1950, '1950-06-01']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP6_PORT) || 20886;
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
    let A = 0, X = 0;
    try {
        await t('serveur : 🎓 le dossier d’exemple — créé une fois, marqué, arbre fictif VALOMBRE, aucune fiche créée, sept pistes, inventaire d’exemple', async () => {
            A = (await w({ op: 'save', deceased_id: 1, title: 'Succession MAZAUD' })).id;
            const nP = () => php(`echo (int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn();`).stdout.trim();
            const before = nP();
            const r = await w({ op: 'p6_example_open' }); X = r.id; assert.equal(r.created, true);
            assert.deepEqual(await w({ op: 'p6_example_open' }), { id: X, created: false }, 'le même, pas un second');
            assert.equal(nP(), before, 'aucune fiche ajoutée à la généalogie');
            const D = await get('get', { id: X });
            assert.equal(D.example, true); assert.equal(D.number, 'EXEMPLE'); assert.match(D.title, /^Exemple — Succession VALOMBRE/); assert.equal(D.deceased, 'Albert VALOMBRE');
            assert.equal(Object.keys(D.graph.persons).length, 13); assert.equal(D.p6.example, true);
            assert.equal(D.p4.items.actif.length, 3); assert.equal(D.p4.items.immo.length, 1);
            assert.deepEqual(C.gaps(D).map(g => g.kind), ['mar', 'mar', 'sib', 'remar', 'desc', 'pfr', 'pfr']);
            const L = (await get('list')).items; assert.equal(L.find(c => c.id === X).example, true); assert.equal(L.find(c => c.id === A).example, false);
            assert.equal((await get('get', { id: A })).example, false);
        });
        await t('serveur : 🔍 une piste « vérifié » (date, journal) puis ↶ ; 👵 l’âge tapé puis ↶ ; refus (piste, date, âge)', async () => {
            const r = await w({ op: 'p6_gap_set', case_id: X, key: 'sib:2000000012', value: '2026-12-01', label: 'Frère · Henri VALOMBRE' });
            assert.equal(r.prev, ''); let D = await get('get', { id: X }); assert.equal(D.p6.gaps['sib:2000000012'], '2026-12-01');
            assert.equal(C.gaps(D).find(g => g.key === 'sib:2000000012').checked, '2026-12-01');
            assert.match(D.journal.map(j => j.text).join('\n'), /Piste vérifiée : Frère · Henri VALOMBRE/);
            await w({ op: 'p6_gap_set', case_id: X, key: 'sib:2000000012', value: r.prev, undo: 1 }); D = await get('get', { id: X }); assert.deepEqual(D.p6.gaps, {}, '↶ comme avant');
            const a = await w({ op: 'p6_meta_save', case_id: A, key: 'usu_age', value: 80 }); assert.equal(a.prev, null);
            assert.equal((await get('get', { id: A })).p6.usu_age, 80);
            await w({ op: 'p6_meta_save', case_id: A, key: 'usu_age', value: a.prev }); assert.equal((await get('get', { id: A })).p6.usu_age, null, '↶ l’âge des fiches');
            await bad({ op: 'p6_gap_set', case_id: X, key: 'x; DROP', value: '' }, /Piste inconnue/);
            await bad({ op: 'p6_gap_set', case_id: X, key: 'sib:1', value: '2026-02-31' }, /Date incorrecte/);
            await bad({ op: 'p6_meta_save', case_id: A, key: 'usu_age', value: 200 }, /Âge incorrect/);
            await bad({ op: 'p6_meta_save', case_id: A, key: 'piratage', value: 1 }, /Réglage inconnu/);
            await bad({ op: 'override', case_id: X, person_id: 2000000012, field: 'status', value: 'alive' }, /Fiche introuvable/);
            await bad({ op: 'file_letter', case_id: X, person_id: 2000000004, kind: 'etranger', letter: 'x' }, /héritier/);
        });
        await t('serveur : ⏱ délais moyens — étapes (journal), réponses des héritiers, organismes ; jamais l’exemple ; 📊 📅 sans l’exemple', async () => {
            const ok = php(`require_once 'lib/successoral.php';
$j = $pdo->prepare("INSERT INTO succ_journal(case_id, at, kind, text) VALUES(?,?,?,?)");
$pdo->prepare("UPDATE succ_cases SET opened_at='2026-01-01' WHERE id IN (${A}, ${X})")->execute();
foreach ([${A}, ${X}] as $c) { $j->execute([$c, '2026-01-11 10:00:00', 'state', 'État : Ouvert → En recherche']); $j->execute([$c, '2026-01-31 10:00:00', 'state', 'État : En recherche → Héritiers trouvés']); }
$k = $pdo->prepare("INSERT INTO courriers(organisme, destinataire, objet, date_envoi, statut, succ_case_id, succ_kind, person_id, reponse, signe_le) VALUES(?,?,?,?,?,?,?,?,?,?)");
$k->execute(['autre', '', 'Contact', '2026-02-01', 'envoye', ${A}, 'contact', 2, 'yes', '2026-02-11']);
$k->execute(['autre', '', 'Contact', '2026-02-01', 'envoye', ${A}, 'contact', 3, '', '']);
$k->execute(['mairie', 'Mairie de Tulle', 'Acte', '2026-02-01', 'reponse_recue', ${A}, 'acte', null, '', '']);
$k->execute(['mairie', 'Mairie de Tulle', 'Acte', '2026-02-01', 'envoye', ${A}, 'acte', null, '', '']);
$k->execute(['mairie', 'Mairie de VALOMBRE-Exemple', 'Acte', '2026-02-01', 'reponse_recue', ${X}, 'acte', null, '', '']);
$k->execute(['autre', '', 'Contact', '2026-02-01', 'envoye', ${X}, 'contact', 4, 'yes', '']);
if ((bool) $pdo->query("SELECT 1 FROM pragma_table_info('courriers') WHERE name='recu_le'")->fetchColumn()) { $pdo->exec("UPDATE courriers SET recu_le='2026-02-15' WHERE succ_kind='acte' AND statut='reponse_recue'"); }
$pdo->prepare("INSERT INTO succ_fees(case_id, kind, day, minutes) VALUES(?, 'time', '2026-02-02', 600)")->execute([${X}]);
echo 'ok';`);
            assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
            const r = await get('p6_delays');
            assert.equal(r.cases, 1, 'l’exemple n’est pas compté');
            assert.deepEqual(r.steps.map(s => [s.from, s.to, s.n, s.avg]), [['ouvert', 'recherche', 1, 10], ['recherche', 'trouves', 1, 20]]);
            assert.deepEqual([r.heirs.contacted, r.heirs.answered, r.heirs.signed, r.heirs.rate, r.heirs.sign_days], [2, 1, 1, 50, 10]);
            const tulle = r.orgs.find(o => o.who === 'Mairie de Tulle'); assert.deepEqual([tulle.n, tulle.answered, tulle.pending], [2, 1, 1]); assert.ok(tulle.avg >= 0);
            assert.equal(JSON.stringify(r).includes('VALOMBRE'), false, 'rien de l’exemple');
            const p2 = await get('p2_delays'); assert.equal(JSON.stringify(p2).includes('VALOMBRE'), false, '⏳ existant : sans l’exemple');
            const dash = await get('p4_dashboard', { year: '2026' }); assert.equal(dash.cases.some(c => c.id === X), false); assert.equal(dash.total.minutes, 0, 'le temps de l’exemple n’est pas compté');
            const rep = await get('p4_report', { year: '2026' }); assert.equal(rep.opened, 1, 'l’exemple n’entre pas dans le rapport annuel'); assert.equal(rep.minutes, 0);
        });
        await t('serveur : 🎓 supprimer l’exemple puis ↶ ; mode consultation — rien ne se lit ni ne s’écrit ; toujours sans migration numérotée', async () => {
            await w({ op: 'delete', id: X }); assert.equal((await get('list')).items.some(c => c.id === X), false);
            assert.equal((await w({ op: 'p6_example_open' })).created, true, 'un nouvel exemple si on le redemande'); const X2 = (await w({ op: 'p6_example_open' })).id;
            await w({ op: 'delete', id: X2 }); await w({ op: 'restore', id: X }); assert.equal((await get('get', { id: X })).example, true, '↶ rétabli');
            const v = php(`echo (int) $pdo->query("SELECT count(*) FROM pragma_table_info('succ_cases') WHERE name='is_example'")->fetchColumn();`).stdout.trim(); assert.equal(v, '1');
            await kioskIn();
            try {
                for (const [op, q] of [['p6_delays', {}], ['p6_case', { case_id: X }], ['get', { id: X }]]) { const r = await api('successoral', { op, ...q }); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /VALOMBRE|Tulle/); }
                for (const b of [{ op: 'p6_gap_set', case_id: X, key: 'sib:1', value: '' }, { op: 'p6_example_open' }, { op: 'p6_meta_save', case_id: A, key: 'usu_age', value: 70 }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
            } finally { await kioskOut(); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        await w({ op: 'snapshot', case_id: A, snapshot: { order: 1, shares: { 2: '3/8', 3: '3/8', 4: '1/4' } } }).catch(() => {});
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark, hash = '#successoral') => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = []; const box = { dialogs: 0 };
            pg.on('dialog', d => { box.dialogs++; d.dismiss().catch(() => {}); });
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + hash); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus6?.render && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs, box };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(250); return pg.screenshot({ path: path.join(UX, `sp6-${name}.png`) }); };
        const onglet = async (pg, k = 'gaps', id = X) => {
            await pg.evaluate(([i, x]) => { window.LCNDA_EXT.succPlus6.setTool(x); window.LCNDA_EXT.successoral.openCase(i, 'succ6'); }, [id, k]);
            await pg.waitForSelector(`.sp6-panel[data-sp6-panel="${k}"]`, { timeout: 15000 }); await pg.waitForTimeout(200);
        };
        const tool = async (pg, k) => { await pg.click(`[data-sp6-tool="${k}"]`); await pg.waitForSelector(`.sp6-panel[data-sp6-panel="${k}"]`); await pg.waitForTimeout(150); return pg.textContent('.sp6-panel'); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(800); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        try {
            for (const [W, Hh, dark, tag] of [[1440, 900, false, '1440'], [390, 844, false, '390'], [390, 844, true, '390-sombre']]) {
                await t(`navigateur ${tag} : 🧭 l’onglet (exemple), les quatre outils, le bandeau « Exemple », ⏱ délais moyens ; pas de défilement de côté, aucune erreur`, async () => {
                    const { ctx, pg, errs, box } = await open(W, Hh, dark);
                    await onglet(pg, 'gaps');
                    assert.match(await pg.textContent('[data-sp6-example]'), /Exemple/);
                    let txt = await pg.textContent('.sp6-panel'); assert.match(txt, /Henri VALOMBRE/); assert.match(txt, /Mariage sans enfant connu/); assert.match(txt, /Paul VALOMBRE/); assert.match(txt, /Pistes à vérifier : 7 sur 7/);
                    assert.doesNotMatch(txt, /Personne #|fiche n°|2000000/); await noSide(pg); await shot(pg, `pistes-${tag}`);
                    txt = await tool(pg, 'usu'); assert.match(txt, /Jeanne LACOMBE/); assert.match(txt, /78 ans/); assert.match(txt, /Usufruit 30 % · nue-propriété 70 %/); assert.match(txt, /Indicatif/);
                    assert.equal(await pg.$$eval('[data-sp6-bareme] tr.is-on', x => x.length), 1);
                    const lf = await pg.$$eval('.sp6-panel a.sp3-out', as => as.map(a => [a.href, a.target, a.rel])); assert.ok(lf.some(h => /^https:\/\/www\.legifrance\.gouv\.fr\//.test(h[0]) && h[1] === '_blank' && /noopener/.test(h[2])), '↗ Légifrance');
                    assert.ok(await pg.$('[data-sp6-usu] tfoot'), 'la valeur de l’actif repris de l’inventaire'); await noSide(pg); await shot(pg, `usufruit-${tag}`);
                    txt = await tool(pg, 'lang'); assert.match(await pg.inputValue('[data-sp6-text]'), /Dear|Estimad|Sehr|Gentile|Exm|Geachte|Szanown/); assert.equal(await pg.$('[data-sp6-file]'), null, 'l’exemple ne range rien au Registre');
                    await pg.selectOption('[data-sp6-lang]', 'pl'); await pg.waitForFunction(() => /Szanown/.test(document.querySelector('[data-sp6-text]')?.value || ''));
                    assert.doesNotMatch(await pg.inputValue('[data-sp6-text]'), /Albert/); await noSide(pg); await shot(pg, `langue-${tag}`);
                    txt = await tool(pg, 'models'); assert.match(await pg.inputValue('[data-sp6-text]'), /^PROCURATION/); assert.ok(await pg.$('.sp6-panel a[href^="https://www.service-public.gouv.fr/"]'), '↗ formulaire officiel');
                    await pg.selectOption('[data-sp6-model]', 'attestation'); await pg.waitForFunction(() => /^ATTESTATION/.test(document.querySelector('[data-sp6-text]')?.value || '')); await noSide(pg); await shot(pg, `modeles-${tag}`);
                    await pg.evaluate(() => window.LCNDA_EXT.succPlus6.delaysDialog()); await pg.waitForSelector('dialog[open] [data-sp6-delays]');
                    const dl = await pg.textContent('dialog[open] [data-sp6-delays]'); assert.match(dl, /Taux de réponse/); assert.match(dl, /50 %/); assert.match(dl, /Mairie de Tulle/); assert.doesNotMatch(dl, /VALOMBRE/);
                    assert.ok(await pg.$('dialog[open] .sp6-bar i')); await noSide(pg); await shot(pg, `delais-${tag}`);
                    assert.equal(box.dialogs, 0, 'aucune fenêtre du navigateur'); assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur 1440 : 🔍 « vérifié » puis « ↶ Annuler » ; une lettre en polonais gardée comme modèle à moi puis ↶ ; 👵 l’usufruit dans 👥 Héritiers en euros', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'gaps');
                await pg.locator('[data-sp6-gap="sib:2000000012"]').check(); await waitToast(pg, /Piste vérifiée/);
                assert.ok((await get('get', { id: X })).p6.gaps['sib:2000000012']); await pg.waitForSelector('[data-sp6-gap-item="sib:2000000012"].is-done');
                await undo(pg); assert.deepEqual((await get('get', { id: X })).p6.gaps, {}, '↶ Annuler');
                await onglet(pg, 'lang'); await pg.selectOption('[data-sp6-lang]', 'pl'); await pg.waitForSelector('[data-sp6-keep="lang"]');
                await pg.click('[data-sp6-keep="lang"]'); await waitToast(pg, /gardé dans/);
                let T = (await get('tpl_list')).items; const mine = T.find(x => /Polski/.test(x.name)); assert.ok(mine, 'le modèle gardé'); assert.match(mine.body, /\{prénom\}|\{nom\}/); assert.match(mine.body, /Szanowni Państwo/);
                await undo(pg); T = (await get('tpl_list')).items; assert.equal(T.some(x => /Polski/.test(x.name)), false, '↶ Annuler : retiré');
                await onglet(pg, 'usu', A); assert.match(await pg.textContent('.sp6-panel'), /Rose LACOMBE — 75 ans/);
                await pg.fill('[data-sp6-value]', '100 000'); await pg.waitForFunction(() => /30\s000,00/.test(document.querySelector('[data-sp6-usu]')?.textContent || ''));
                await pg.click('[data-sp6-euros]'); await pg.waitForSelector('[data-succ-eur-amount]', { timeout: 15000 });
                assert.match(await pg.inputValue('[data-succ-eur-amount]'), /100\s?000/);
                await pg.waitForSelector('[data-sp6-usu-eur]', { timeout: 8000 }); const ue = await pg.textContent('[data-sp6-usu-eur]'); assert.match(ue, /Rose LACOMBE, 75 ans → usufruit 30 %/); assert.match(ue, /30\s000,00/); assert.match(ue, /Nue-propriété/); assert.match(ue, /Indicatif/);
                await shot(pg, 'euros-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🎓 ouvrir l’exemple depuis le menu ⋯, le supprimer depuis le bandeau puis « ↶ Annuler »', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus6.openExample()); await pg.waitForSelector('[data-sp6-example]', { timeout: 15000 });
                await pg.click('[data-sp6-example-del]'); await waitToast(pg, /Dossier d’exemple supprimé/);
                assert.equal((await get('list')).items.some(c => c.id === X), false);
                await undo(pg); assert.equal((await get('list')).items.some(c => c.id === X), true, '↶ Annuler : rétabli');
                await shot(pg, 'exemple-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
