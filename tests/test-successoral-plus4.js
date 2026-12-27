'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, quatorze ajouts : l'onglet « 🧮 Succession » d'un dossier, 📋 modèles, 📊 rentabilité, 📅 rapport annuel,
 * bloc partagé « ⚖️ Dossier de succession » (enquêtes et fiches).        node tests/test-successoral-plus4.js
 *     (port SP4_PORT ou 20880 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp4-*.png)
 *  1. sans serveur : inventaire (actif, passif, net), partage en euros avec rapport des donations, assurances-vie à part,
 *     délais d'option (4 mois, puis 2 mois après sommation), « et si… » (le moteur passé en argument, le dossier intact),
 *     brouillon 2705 (rubriques), pièces rangées mairie / archives, rapport CSV et page imprimable (tout échappé) ;
 *  2. le serveur : chaque outil (enregistrer, ↶ d'une modification, supprimer, ↶), refus (outil inconnu, nom manquant, montant
 *     négatif, date incorrecte), 📋 modèle puis ↶, 🔔 rappel puis ↶, 🗺 communes d'après la base, 📊 et 📅 avec temps et facture,
 *     le bloc partagé (héritiers, état, actif net) ; mode consultation : rien ne se lit ni ne s'écrit, le bloc ne montre ni
 *     héritier, ni montant, ni titre ; toujours 115 (pas de migration numérotée) ;
 *  3. le navigateur à 1440, 390 et 390 en sombre : les dix outils s'ouvrent ; « et si… » ne change rien avant « Appliquer »,
 *     puis « ↶ Annuler » ; l'actif net nourrit les parts en euros ; ＋ une ligne puis ↶ ; un modèle à l'ouverture d'un dossier
 *     puis ↶ ; 📊 et 📅 (CSV) ; la frise du journal ; le bloc dans une fiche, puis en consultation (masqué) ; pas de défilement
 *     de côté, aucune erreur, aucune fenêtre du navigateur, un nom piégé jamais exécuté.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/heritage-successoral-plus4-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
const XSS = '<img src=x onerror=window.__xss=1>';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };

(async () => {
    /* ═════ 1. sans serveur ═════ */
    await t('🧾 inventaire : actif (biens, comptes, immeubles, boîte à outils), passif (dettes, frais funéraires), actif net', () => {
        const inv = C.inventory({actif: [{id: 1, kind: 'compte', label: 'Livret', amount_cents: 9000000}, {id: 2, kind: 'dette', label: 'EHPAD', amount_cents: 300000}, {id: 3, kind: 'funeraire', label: 'Obsèques', amount_cents: 200000}, {id: 4, kind: 'bien', label: 'Sans valeur', amount_cents: null}],
            immo: [{id: 5, label: 'Maison', value_cents: 15000000}]}, {compte: [{status: 'trouve', kind: 'livret', org: 'Banque', amount_cents: 100}, {status: 'trouve', kind: 'assurance_vie', org: 'AV', amount_cents: 999}], dette: [{status: 'payee', amount_cents: 7}]});
        assert.deepEqual([inv.actif, inv.passif, inv.net, inv.lines.length], [24000100, 500000, 23500100, 5]);
        assert.equal(C.inventory({}, {}).any, false);
    });
    await t('🎁 partage en euros : masse = actif net + donations rapportables ; part − ce qui a déjà été reçu ; total juste au centime', () => {
        const rows = [{id: 2, role: 'heir', share: '1/3', name: 'Luc MAZAUD'}, {id: 3, role: 'heir', share: '1/3', name: 'Claire DURAND'}, {id: 4, role: 'heir', share: '1/3', name: 'Rose MAZAUD'}, {id: 9, role: 'other', share: '0'}];
        const P = C.partage(rows, 23500000, [{person_id: 2, rapportable: 'oui', value_then: 2000000, value_now: 3000000}, {person_id: 3, rapportable: 'non', value_now: 500}]);
        assert.equal(P.masse, 26500000); assert.equal(P.rapport, 3000000);
        assert.equal(P.lines.reduce((s, l) => s + l.theo, 0), 26500000, 'la somme tombe juste');
        assert.equal(P.lines.find(l => l.id === 2).recoit, P.lines.find(l => l.id === 2).theo - 3000000);
        assert.equal(P.lines.reduce((s, l) => s + l.recoit, 0), 23500000, 'on partage l’actif net');
        assert.deepEqual(C.droitDonations([{person_id: 3, rapportable: 'non', value_now: 50000}]), [{to: 3, amount: '500', hors: true}]);
    });
    await t('🛡 assurances-vie à part : capital, primes avant et après 70 ans, part de chaque bénéficiaire ; liens ↗ Légifrance (990 I, 757 B)', () => {
        const a = C.assurances([{assureur: 'Assurances VALOMBRE', capital: 1000000, primes_avant: 400000, primes_apres: 200000, benef: [{name: 'Luc MAZAUD', person_id: 2, frac: '1/2'}, {name: 'Claire DURAND', person_id: 3, frac: '1/2'}]}]);
        assert.deepEqual([a.capital, a.avant, a.apres, a.benef.length, a.rows[0].parts[0].cents, a.rows[0].sum.ok], [1000000, 400000, 200000, 2, 500000, true]);
        assert.match(C.LINKS.cgi990I, /^https:\/\/www\.legifrance\.gouv\.fr\//); assert.match(C.LINKS.cgi757B, /^https:\/\/www\.legifrance\.gouv\.fr\//);
        assert.equal(C.LINKS.f2705, 'https://www.impots.gouv.fr/formulaire/2705/declaration-de-succession');
    });
    await t('✍️ délais d’option : 4 mois après le décès, puis 2 mois après une sommation ; option prise : fini', () => {
        assert.deepEqual(C.optionDeadline({}, '2026-01-15', '2026-03-15'), {state: 'wait', from: '2026-05-15', days: 61});
        assert.equal(C.optionDeadline({sommation: '2026-06-01'}, '2026-01-15', '2026-07-01').end, '2026-08-01');
        assert.equal(C.optionDeadline({choice: 'renonciation'}, '2026-01-15', '2026-07-01').state, 'done');
        assert.equal(C.optionDeadline({}, '', '2026-07-01').state, 'unknown');
        assert.equal(C.addMonths('2026-10-31', 4), '2027-02-28');
        assert.deepEqual(C.protectSteps('curatelle').map(x => x[0]).includes('assistance'), true);
    });
    await t('🔮 et si… : le moteur est appelé avec une copie, le dossier n’est jamais modifié', () => {
        const D = {overrides: {5: {status: 'alive'}}};
        const fn = d => ({rows: [2, 3].filter(id => d.overrides?.[id]?.status !== 'renonce').map((id, _, a) => ({id, role: 'heir', name: 'H' + id, share: a.length === 2 ? '1/2' : '1'}))});
        const S = C.simulate(fn, D, 2, 'renonce');
        assert.deepEqual(D.overrides, {5: {status: 'alive'}}, 'rien de changé');
        assert.equal(S.changed, true); assert.deepEqual(S.rows.map(r => [r.id, r.before, r.after, r.change]), [[2, '1/2', '0', 'out'], [3, '1/2', '1', 'changed']]);
    });
    await t('📄 brouillon 2705 : les rubriques, les montants ; 🗺 pièces : mairie (récentes), archives (anciennes), lieu à préciser', () => {
        const F = C.form2705({deceased: 'Jean MAZAUD', p4: {items: {actif: [{kind: 'dette', label: 'EHPAD', amount_cents: 300}], immo: [{label: 'Maison', commune: 'Naves', section: 'AB', numero: '12', value_cents: 1000}], av: [], don: []}}}, {rows: []});
        assert.deepEqual(F.rows.map(r => r.title).slice(0, 2), ['Le défunt', 'Les héritiers, légataires et donataires']);
        assert.match(C.form2705Text(F), /cadastre AB 12/); assert.equal(F.inv.net, 700);
        const G = C.piecesByPlace([{service: 'Mairie de Tulle', place: 'Tulle', keys: ['N:2'], items: [{what: 'x'}]}, {service: 'Mairie de Naves', place: 'Naves', keys: ['N:9'], items: []}, {service: '?', place: '', keys: ['D:1'], items: []}],
            {'N:2': {year: 1970}, 'N:9': {date_text: '3 mai 1890'}}, 2026);
        assert.deepEqual(G.map(g => [g.city, g.where]), [['Tulle', 'mairie'], ['Naves', 'archives'], ['', 'unknown']]);
    });
    await t('📅 rapport annuel : CSV (BOM, « ; »), page imprimable échappée, barres SVG', () => {
        const r = {year: '2026', opened: 3, closed: 1, active: 4, heirs: 7, ht: 150000, ttc: 180000, minutes: 150, avg_days: 30, months: [{month: '2026-11', opened: 1, closed: 0, minutes: 150, ht: 150000}]};
        const csv = C.reportCsv(r); assert.ok(csv.startsWith('﻿')); assert.match(csv, /Facturé HT \(€\);1500\.00/); assert.match(csv, /2026-11;1;0;2\.5;1500\.00/);
        const h = C.reportHtml({...r, months: [{month: XSS, opened: 0, closed: 0, minutes: 0, ht: 0}]}); assert.ok(!h.includes('<img src=x')); assert.match(h, /Aucun nom d’héritier/);
        assert.match(C.barsSvg([{k: '2026-11', v: 3}]), /<rect /); assert.equal(C.TOOLS.length, 10); assert.equal(C.TEMPLATES.length, 3);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-plus4-'));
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
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12', 1]); $ev->execute([5, $tag('DEAT'), '2 janvier 2018', 2018, '2018-01-02', 1]); $ev->execute([7, $tag('DEAT'), '4 mai 2017', 2017, '2017-05-04', 2]); $ev->execute([8, $tag('DEAT'), '9 juin 2016', 2016, '2016-06-09', 1]);
foreach ([2 => [1970, 1], 3 => [1972, 3], 4 => [1975, 1], 6 => [1950, 2], 1 => [1940, 3]] as $pid => [$y, $pl]) { $ev->execute([$pid, $tag('BIRT'), (string) $y, $y, null, $pl]); }
$pdo->exec("INSERT INTO families(id,partner1_id) VALUES(100,1),(101,5)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3),(100,4),(101,6)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP4_PORT) || 20880;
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
    const p4 = async id => (await get('get', { id })).p4;
    const item = (tool, data, case_id) => w({ op: 'p4_item_save', case_id, tool, data });
    const ks0 = () => api('enquetes_plus', { op: 'kssucclist' }).then(r => r.result ?? r);
    const ks = cid => api('enquetes_plus', { op: 'kssucc', cid }).then(r => r.result ?? r);
    const kioskIn = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_enter')).status, 200);
    const kioskOut = async () => assert.equal((await post({ password: 'secret1' }, 'kiosk_exit')).status, 200);
    let A = 0, B = 0;
    try {
        await t('serveur : un dossier, l’onglet vide (table créée sans migration numérotée : toujours 115)', async () => {
            A = (await w({ op: 'save', deceased_id: 1, title: 'Succession MAZAUD' })).id; B = (await w({ op: 'save', deceased_id: 5 })).id;
            const x = await p4(A); assert.deepEqual(Object.keys(x.items).sort(), ['actif', 'av', 'don', 'immo', 'option', 'protect']); assert.equal(x.tpl, '');
            const v = php(`echo (int) $pdo->query('PRAGMA user_version')->fetchColumn(), '|', (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE name='succ_p4_items'")->fetchColumn();`).stdout.trim();
            assert.equal(v, '115|1');
        });
        await t('serveur : 🧾 inventaire, 🏡 immeuble (section en capitales), 🎁 donation, 🛡 assurance-vie — gardés et relus ; ↶ d’une modification, suppression puis ↶', async () => {
            const l = await item('actif', { kind: 'compte', label: 'Livret A', org: 'Banque LACOMBE', amount_cents: 9000000 }, A);
            await item('actif', { kind: 'dette', label: 'EHPAD Les Tilleuls', amount_cents: 300000 }, A);
            await item('actif', { kind: 'funeraire', label: 'Pompes funèbres', amount_cents: 200000 }, A);
            await item('immo', { label: 'Maison de Naves', nature: 'maison', commune: 'Naves', cp: '19460', section: 'ab', numero: '0123', value_cents: 15000000, to: [{ name: 'Luc MAZAUD', person_id: 2, frac: '1/2' }, { name: 'Claire DURAND', person_id: 3, frac: '1/2' }] }, A);
            await item('don', { day: '2015-06-01', person_id: 2, kind: 'donation_notariee', value_then: 2000000, value_now: 3000000, rapportable: 'oui' }, A);
            await item('av', { assureur: 'Assurances VALOMBRE', contrat: 'AV-778', capital: 1000000, primes_avant: 400000, primes_apres: 200000, benef: [{ name: 'Claire DURAND', person_id: 3, frac: '1' }], status: 'declare' }, A);
            let x = await p4(A);
            assert.equal(x.items.actif.length, 3); assert.equal(x.items.immo[0].section, 'AB'); assert.equal(x.items.don[0].value_now, 3000000); assert.equal(x.items.av[0].benef[0].frac, '1');
            assert.equal(C.inventory(x.items, {}).net, 23500000, 'l’actif net');
            const e = await w({ op: 'p4_item_save', case_id: A, tool: 'actif', id: l.id, data: { ...x.items.actif.find(y => y.id === l.id), amount_cents: 1 } }); assert.equal(e.prev.amount_cents, 9000000);
            await w({ op: 'p4_item_undo_edit', case_id: A, tool: 'actif', id: l.id, prev: e.prev }); x = await p4(A); assert.equal(x.items.actif.find(y => y.id === l.id).amount_cents, 9000000, '↶ remet l’avant');
            await w({ op: 'p4_item_delete', case_id: A, id: l.id }); assert.equal((await p4(A)).items.actif.length, 2);
            await w({ op: 'p4_item_restore', case_id: A, id: l.id }); assert.equal((await p4(A)).items.actif.length, 3, '↶ remet la ligne');
            await bad({ op: 'p4_item_save', case_id: A, tool: 'nimporte', data: { label: 'x' } }, /Outil inconnu/);
            await bad({ op: 'p4_item_save', case_id: A, tool: 'av', data: { assureur: '' } }, /Il manque l’essentiel/);
            await bad({ op: 'p4_item_save', case_id: A, tool: 'don', data: { value_now: 5 } }, /donataire/);
            await bad({ op: 'p4_item_save', case_id: A, tool: 'actif', data: { label: 'x', amount_cents: -5 } }, /négatif/);
            await bad({ op: 'p4_item_save', case_id: A, tool: 'don', data: { donee: 'x', day: '2026-02-31' } }, /Date incorrecte/);
        });
        await t('serveur : ✍️ options et 🧒 héritier protégé (étapes cochées, valeurs inconnues écartées)', async () => {
            await item('option', { person_id: 4, choice: 'renonciation', day: '2026-06-01' }, A);
            await item('option', { person_id: 3, choice: 'attente', sommation: '2026-11-02' }, A);
            await item('protect', { person_id: 3, mesure: 'curatelle', rep: 'Rose LACOMBE', done: ['jugement', 'piratage'] }, A);
            const x = await p4(A); assert.deepEqual(x.items.protect[0].done, ['jugement']); assert.equal(x.items.option.length, 2);
            await bad({ op: 'p4_item_save', case_id: A, tool: 'option', data: { choice: 'pure_simple' } }, /héritier/);
        });
        await t('serveur : 📋 modèle « héritiers à l’étranger » : 7 étapes datées depuis l’ouverture, puis ↶ (étapes retirées, modèle oublié) ; « succession vacante » coche l’outil', async () => {
            const r = await w({ op: 'p4_tpl_apply', case_id: B, tpl: 'etranger' });
            assert.equal(r.ids.length, 7); let d = await get('get', { id: B });
            assert.equal(d.p4.tpl, 'etranger'); assert.equal(d.deadlines.filter(x => /^📋/.test(x.label)).length, 7);
            assert.match(d.journal.map(j => j.text).join('\n'), /Modèle de dossier appliqué : héritiers à l’étranger/);
            await w({ op: 'p4_tpl_undo', case_id: B, ids: r.ids, prev_options: r.prev_options });
            d = await get('get', { id: B }); assert.equal(d.p4.tpl, ''); assert.equal(d.deadlines.filter(x => /^📋/.test(x.label)).length, 0);
            const v = await w({ op: 'p4_tpl_apply', case_id: B, tpl: 'vacante' }); assert.equal((await get('get', { id: B })).p3.vac.on, 1);
            await w({ op: 'p4_tpl_undo', case_id: B, ids: v.ids, prev_options: v.prev_options }); assert.equal((await get('get', { id: B })).p3.vac.on, 0);
            await bad({ op: 'p4_tpl_apply', case_id: B, tpl: 'piratage' }, /Modèle inconnu/);
        });
        await t('serveur : 📅 un échange, 🔔 un rappel de l’app (n° du dossier, jamais un nom), ↶', async () => {
            await w({ op: 'p2_call_save', case_id: A, at: '2026-11-20 10:00', person_id: 3, summary: 'Premier appel', minutes: 30, next: 'Envoyer le contrat' });
            const r = await w({ op: 'p4_remind', case_id: A, due: '2026-12-20', what: 'Envoyer le contrat' });
            assert.match(r.title, /^Succession .+ : Envoyer le contrat$/); assert.doesNotMatch(r.title, /DURAND/);
            const n = () => php(`echo (int) $pdo->query("SELECT count(*) FROM standalone_reminders WHERE title LIKE 'Succession %'")->fetchColumn();`).stdout.trim();
            assert.equal(n(), '1'); await w({ op: 'p4_remind_undo', case_id: A, id: r.id }); assert.equal(n(), '0');
            await bad({ op: 'p4_remind', case_id: A, due: 'demain' }, /Date incorrecte/);
        });
        await t('serveur : 🗺 les communes placées d’après la base de l’app (une commune inconnue reste hors du plan)', async () => {
            const m = await get('p4_places', { case_id: A, cities: 'Tulle|Naves|Ville-Inventée' });
            assert.deepEqual(m.points.map(p => p.city), ['Tulle', 'Naves']); assert.deepEqual(m.off, ['Ville-Inventée']);
        });
        await t('serveur : 📊 rentabilité (temps, frais, facturé par dossier et par mois) et 📅 rapport annuel', async () => {
            const num = (await get('get', { id: A })).number;
            await w({ op: 'fee_save', case_id: A, kind: 'time', day: '2026-11-20', minutes: 90 });
            await w({ op: 'fee_save', case_id: A, kind: 'cost', day: '2026-11-21', amount_cents: 2500 });
            const ok = php(`require_once 'lib/successoral.php'; $b = succ_inv_pdo($pdo); succ_inv_schema($b); $b->prepare("INSERT INTO succ_invoices(kind, number, status, day, case_number, total_ht, total_ttc) VALUES('facture','F-2026-0001','emise','2026-11-25',?,150000,180000)")->execute([${JSON.stringify(num)}]); echo 'ok';`);
            assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
            const d = await get('p4_dashboard', { year: '2026' });
            const c = d.cases.find(x => x.id === A); assert.deepEqual([c.minutes, c.costs, c.ht, c.ttc], [90, 2500, 150000, 180000]);
            assert.deepEqual(d.months.find(m => m.month === '2026-11'), { month: '2026-11', minutes: 90, ht: 150000, ttc: 180000 }); assert.ok(d.years.includes(String(new Date().getFullYear())));
            const r = await get('p4_report', { year: String(new Date().getFullYear()) });
            assert.ok(r.opened >= 2); assert.equal(r.months.length, 12); assert.ok('avg_days' in r);
            assert.doesNotMatch(JSON.stringify(r), /DURAND|LACOMBE|Luc MAZAUD/, 'aucun nom d’héritier');
        });
        await t('serveur : ⚖️ le bloc partagé — défunt, héritiers et leur état (renonce, à contacter), avancement, prochaine échéance, actif net', async () => {
            await w({ op: 'snapshot', case_id: A, snapshot: { order: 1, shares: { 2: '1/3', 3: '1/3', 4: '1/3' } } });
            await w({ op: 'p4_tpl_apply', case_id: A, tpl: 'simple' });
            const r = await ks(A);
            assert.equal(r.deceased.n, 'Jean MAZAUD'); assert.equal(r.heirs_n, 3); assert.equal(r.title, 'Succession MAZAUD');
            assert.deepEqual(r.heirs.map(h => [h.id, h.status]), [[2, 'a_contacter'], [3, 'a_contacter'], [4, 'renonce']]);
            assert.equal(r.net, 23500000); assert.ok(r.next.label && r.next.due, 'la prochaine échéance'); assert.ok(r.progress > 0);
            const l = await ks0(); assert.ok(l.items.some(x => x.id === A));
            const cfg = JSON.parse(php(`require_once "lib/enquetes_plus.php"; $m = ['media' => [], 'place' => []]; echo json_encode([enqp_custom_one(null, ['id' => 'c_sd', 'kind' => 'succdos', 'cid' => ${A}, 'cn' => 'Jean MAZAUD 2026'], false, $m, 'fiche'), enqp_custom_one(null, ['id' => 'c_sd', 'kind' => 'succdos', 'cid' => 1], false, $m, 'enquete')['kind'] ?? null]);`).stdout);
            assert.equal(cfg[0].cid, A); assert.equal(cfg[1], 'succdos', 'aussi dans les enquêtes');
            const kc = JSON.parse(php(`require_once "lib/enquetes_plus.php"; echo json_encode(sd_kiosk(['kind' => 'succdos', 'cid' => 3, 'cn' => '2026-001 Jean MAZAUD']));`).stdout); assert.equal(kc.cn, '2026-001JeanMAZAUD'.replace(/[^0-9A-Za-z/._-]/g, ''));
        });
        await t('serveur : mode consultation — l’onglet ne se lit ni ne s’écrit ; le bloc ne montre ni héritier, ni montant, ni titre', async () => {
            await kioskIn();
            try {
                for (const [op, q] of [['p4_case', { case_id: A }], ['p4_dashboard', {}], ['p4_report', {}], ['p4_places', { case_id: A, cities: 'Tulle' }], ['get', { id: A }]]) {
                    const r = await get(op, q); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /VALOMBRE|LACOMBE|23500000|150000/);
                }
                for (const b of [{ op: 'p4_item_save', case_id: A, tool: 'actif', data: { label: 'x' } }, { op: 'p4_tpl_apply', case_id: A, tpl: 'simple' }, { op: 'p4_remind', case_id: A, due: '2026-12-20' }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
                const r = await ks(A); const s = JSON.stringify(r);
                assert.equal(r.kiosk, 1); assert.equal(r.heirs, undefined); assert.equal(r.net, undefined); assert.equal(r.title, undefined); assert.equal(r.next.label, '');
                assert.doesNotMatch(s, /Luc|Claire|DURAND|23500000|Succession MAZAUD|onerror/); assert.equal(r.heirs_n, 3);
                assert.deepEqual((await ks0()).items, []);
            } finally { await kioskOut(); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        await item('actif', { kind: 'bien', label: XSS, amount_cents: 0 }, A);
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark, hash = '#successoral') => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = []; const box = { dialogs: 0 };
            pg.on('dialog', d => { box.dialogs++; d.dismiss().catch(() => {}); });
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + hash); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus4?.render && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs, box };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(250); return pg.screenshot({ path: path.join(UX, `sp4-${name}.png`) }); };
        const onglet = async (pg, k = 'inv', id = A) => {
            await pg.evaluate(([i, x]) => { window.LCNDA_EXT.succPlus4.setTool(x); window.LCNDA_EXT.successoral.openCase(i, 'succ4'); }, [id, k]);
            await pg.waitForSelector(`.sp4-panel[data-sp4-panel="${k}"]`, { timeout: 15000 }); await pg.waitForTimeout(200);
        };
        const tool = async (pg, k) => { await pg.click(`[data-sp4-tool="${k}"]`); await pg.waitForSelector(`.sp4-panel[data-sp4-panel="${k}"]`); await pg.waitForTimeout(150); return pg.textContent('.sp4-panel'); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(800); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        const closeDlg = async pg => { await pg.keyboard.press('Escape'); const b = await pg.waitForSelector('dialog.confirm-box-dialog[open]', { timeout: 1500 }).catch(() => null); if (b) await pg.click('dialog.confirm-box-dialog[open] [type=submit]'); await pg.waitForFunction(() => !document.querySelector('dialog[open]')); };
        try {
            for (const [W, Hh, dark, tag] of [[1440, 900, false, '1440'], [390, 844, false, '390'], [390, 844, true, '390-sombre']]) {
                await t(`navigateur ${tag} : 🧮 l’onglet, les dix outils s’ouvrent (contenu de chacun), pas de défilement de côté, aucune erreur, nom piégé jamais exécuté`, async () => {
                    const { ctx, pg, errs, box } = await open(W, Hh, dark);
                    await onglet(pg, 'inv');
                    let txt = await pg.textContent('.sp4-panel');
                    assert.match(txt, /Livret A/); assert.match(txt, /EHPAD Les Tilleuls/); assert.match(txt, /235\s000,0\d\s€/, 'l’actif net'); assert.ok(await pg.$('table[data-sp4-partage]'), 'la part de chacun en euros');
                    assert.ok(await pg.$('[data-sp4-tpl-pick]'), '📋 modèle'); await noSide(pg); await shot(pg, `inventaire-${tag}`);
                    txt = await tool(pg, 'immo'); assert.match(txt, /Maison de Naves/); assert.match(txt, /AB/); await noSide(pg); await shot(pg, `immeubles-${tag}`);
                    txt = await tool(pg, 'av'); assert.match(txt, /Assurances VALOMBRE/); assert.match(txt, /990 I/); assert.match(txt, /757 B/);
                    const lf = await pg.$$eval('.sp4-panel a.sp3-out', as => as.map(a => [a.href, a.target, a.rel])); assert.ok(lf.length >= 2 && lf.every(h => /^https:\/\/www\.legifrance\.gouv\.fr\//.test(h[0]) && h[1] === '_blank' && /noopener/.test(h[2])), 'liens ↗ Légifrance');
                    await noSide(pg); await shot(pg, `assurances-${tag}`);
                    txt = await tool(pg, 'don'); assert.match(txt, /Luc MAZAUD/); assert.match(txt, /Rapportable/); await noSide(pg);
                    txt = await tool(pg, 'option'); assert.match(txt, /Renonciation/); assert.match(txt, /771/); assert.ok(await pg.$('.sp4-panel a[href*="legifrance"]')); await noSide(pg); await shot(pg, `options-${tag}`);
                    txt = await tool(pg, 'protect'); assert.match(txt, /Curatelle/); assert.match(txt, /Rose LACOMBE/); assert.equal(await pg.$$eval('[data-sp4-step]', x => x.length) >= 4, true); await noSide(pg); await shot(pg, `protege-${tag}`);
                    txt = await tool(pg, 'simu'); assert.ok(await pg.$('[data-sp4-sim-pid]')); await noSide(pg); await shot(pg, `etsi-${tag}`);
                    txt = await tool(pg, 'f2705'); assert.match(txt, /Brouillon, à vérifier sur le formulaire officiel/); assert.match(txt, /Récapitulatif/);
                    assert.ok(await pg.$('.sp4-panel a[href="https://www.impots.gouv.fr/formulaire/2705/declaration-de-succession"]'), '↗ impots.gouv.fr'); await noSide(pg); await shot(pg, `2705-${tag}`);
                    txt = await tool(pg, 'rdv'); assert.match(txt, /Premier appel/); assert.match(txt, /Envoyer le contrat/); assert.ok(await pg.$('[data-sp4-remind]')); await noSide(pg); await shot(pg, `rendezvous-${tag}`);
                    txt = await tool(pg, 'pieces'); assert.ok(/Aucune pièce/.test(txt) || await pg.$('[data-sp2-group]'), 'les pièces, ou rien à demander');
                    if (await pg.$('[data-sp4-map]')) await pg.waitForSelector('[data-sp4-map] svg, [data-sp4-map] .ui-empty, [data-sp4-map] p', { timeout: 8000 });
                    await noSide(pg); await shot(pg, `pieces-${tag}`);
                    assert.equal(await pg.evaluate(() => window.__xss), undefined, 'nom piégé jamais exécuté');
                    assert.equal(box.dialogs, 0, 'aucune fenêtre du navigateur'); assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur 1440 : 🔮 « et si… » — rien n’est gardé avant « Appliquer » ; Appliquer puis « ↶ Annuler »', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'simu');
                await pg.selectOption('[data-sp4-sim-pid]', '2'); await pg.waitForSelector('table[data-sp4-sim]');
                await pg.selectOption('[data-sp4-sim-st]', 'renonce'); await pg.waitForTimeout(400);
                const tb = await pg.textContent('table[data-sp4-sim]'); assert.match(tb, /Luc MAZAUD/); assert.match(tb, /1\/2/, 'la part des autres monte');
                assert.deepEqual((await get('get', { id: A })).overrides, {}, 'rien de gardé tant que rien n’est appliqué');
                await pg.click('[data-sp4-sim-apply]'); await waitToast(pg, /hypothèse appliquée/);
                assert.equal((await get('get', { id: A })).overrides['2']?.status, 'renonce');
                await undo(pg); assert.deepEqual((await get('get', { id: A })).overrides, {}, '↶ Annuler : comme avant');
                await shot(pg, 'etsi-applique-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🧾 l’actif net nourrit 👥 Héritiers en euros ; ＋ une ligne (fenêtre) puis « ↶ Annuler » ; ✍️ étape cochée puis ↶', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'inv');
                await pg.click('[data-sp4-euros]'); await pg.waitForSelector('[data-succ-eur-amount]', { timeout: 15000 });
                assert.match(await pg.inputValue('[data-succ-eur-amount]'), /^235\s?000,0\d$/, 'repris de l’inventaire');
                await pg.waitForSelector('[data-succ-eur-table]'); assert.match(await pg.textContent('[data-succ-eur-table]'), /78\s333,3\d/, 'un tiers chacun');
                assert.match(await pg.textContent('.succ-eur-box'), /Repris de l’inventaire/); await shot(pg, 'euros-1440');
                await onglet(pg, 'inv');
                await pg.click('[data-sp4-add="actif"]'); await pg.waitForSelector('dialog[open] [name=label]');
                await pg.fill('dialog[open] [name=label]', 'Voiture'); await pg.fill('dialog[open] [name=amount_cents]', '3 500,50');
                await pg.click('dialog[open] .modal-actions [type=submit]'); await waitToast(pg, /Ligne ajoutée/);
                assert.equal((await p4(A)).items.actif.find(x => x.label === 'Voiture').amount_cents, 350050);
                await undo(pg); assert.equal((await p4(A)).items.actif.some(x => x.label === 'Voiture'), false, '↶ Annuler : retirée');
                await tool(pg, 'protect'); const step = await pg.$('[data-sp4-step]:not(:checked)'); const k = await step.getAttribute('data-sp4-step');
                await step.check(); await waitToast(pg, /Étape cochée/);
                assert.ok((await p4(A)).items.protect[0].done.includes(k.split(':')[1]));
                await undo(pg); assert.deepEqual((await p4(A)).items.protect[0].done, ['jugement'], '↶ Annuler');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 📋 ouvrir un dossier avec un modèle, puis « ↶ Annuler » ; 📅 rappel ↶ ; la frise du journal', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await pg.evaluate(() => window.LCNDA_EXT.successoral.openCase(0)); await pg.waitForTimeout(500);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus4.tplDialog()); await pg.waitForSelector('dialog[open] [data-sp4-tpl-new="etranger"]');
                await pg.click('dialog[open] [data-sp4-tpl-new="etranger"]'); await pg.waitForSelector('dialog[open] [name=p4_tpl][value="etranger"]:checked', { timeout: 8000 });
                await pg.evaluate(() => { const f = document.querySelector('dialog[open] [name=deceased_id]'); f.value = '7'; });
                const before = (await get('list')).items?.length ?? null;
                await pg.click('dialog[open] .modal-actions [type=submit]'); await waitToast(pg, /Dossier ouvert avec le modèle/);
                const list = (await get('list')).items; const nw = list.reduce((a, c) => (c.id > a.id ? c : a), { id: 0 });
                const d = await get('get', { id: nw.id }); assert.equal(d.p4.tpl, 'etranger'); assert.equal(d.deadlines.filter(x => /^📋/.test(x.label)).length, 7);
                await shot(pg, 'modele-1440');
                await undo(pg); const after = (await get('list')).items; assert.equal(after.some(c => c.id === nw.id), false, '↶ Annuler : le dossier est retiré'); if (before !== null) assert.equal(after.length, before);
                await onglet(pg, 'rdv'); await pg.click('[data-sp4-remind]'); await pg.waitForSelector('dialog[open] [name=due]');
                await pg.click('dialog[open] .modal-actions [type=submit]'); await waitToast(pg, /Rappel ajouté/);
                const n = () => php(`echo (int) $pdo->query("SELECT count(*) FROM standalone_reminders WHERE title LIKE 'Succession %'")->fetchColumn();`).stdout.trim();
                assert.equal(n(), '1'); await undo(pg); assert.equal(n(), '0', '↶ Annuler : rappel retiré');
                await pg.evaluate(id => window.LCNDA_EXT.successoral.openCase(id, 'journal'), A); await pg.waitForSelector('[data-sp4-timeline]', { timeout: 15000 });
                assert.match(await pg.textContent('[data-sp4-timeline]'), /Premier appel/); await shot(pg, 'frise-1440');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 390 : 📊 rentabilité (barres, par dossier) et 📅 rapport annuel (CSV, imprimer) dans le menu ⋯', async () => {
                const { ctx, pg, errs, box } = await open(390, 844, false);
                await pg.evaluate(() => window.LCNDA_EXT.successoral.openCase(0)); await pg.waitForTimeout(500);
                assert.ok(await pg.$('[data-sp4-dash-open]') && await pg.$('[data-sp4-report-open]') && await pg.$('[data-sp4-tpls]'), 'dans le menu ⋯');
                await pg.evaluate(() => window.LCNDA_EXT.succPlus4.dashDialog('2026')); await pg.waitForSelector('dialog[open] table[data-sp4-dash]');
                const dt = await pg.textContent('dialog[open]'); assert.match(dt, /1\s500,00\s€/); assert.match(dt, /1 h 30/); assert.ok(await pg.$('dialog[open] svg.sp4-bars'));
                await noSide(pg); await shot(pg, 'rentabilite-390'); await closeDlg(pg);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus4.reportDialog()); await pg.waitForSelector('dialog[open] [data-sp4-rep-csv]');
                const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 8000 }), pg.click('dialog[open] [data-sp4-rep-csv]')]);
                assert.match(dl.suggestedFilename(), /^rapport-annuel-\d{4}\.csv$/);
                const csv = fs.readFileSync(await dl.path(), 'utf8'); assert.match(csv, /Dossiers ouverts;\d+/); assert.doesNotMatch(csv, /DURAND|LACOMBE/);
                await noSide(pg); await shot(pg, 'rapport-390');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur : ⚖️ le bloc dans une fiche (défunt, héritiers, état, actif net) ; en consultation : héritiers, montant et titre masqués', async () => {
                const sheet = await post({ title: 'Les MAZAUD de Tulle', subtitle: '', icon: '⚖️', color: '', blocks: [{ id: 'b_sd', type: 'kit', title: '', width: '12', kit: { id: 'c_sd', kind: 'succdos', title: '', icon: '', cid: A, cn: 'x' } }] }, 'save_topic_sheet');
                assert.equal(sheet.status, 200, JSON.stringify(sheet.body)); const SID = Number(sheet.body.result?.id ?? sheet.body.id);
                for (const [W, dark, kiosk] of [[1440, false, false], [390, true, false], [390, false, true]]) {
                    const { ctx, pg, errs, box } = await open(W, 844, dark, '#fiches');
                    if (kiosk) { await kioskIn(); await pg.evaluate(() => document.body.classList.add('is-kiosk')); }
                    try {
                        await pg.evaluate(i => { const A0 = window.LCNDA_APP; A0.state.ficheId = i; A0.setModule('fiches'); }, SID);
                        await pg.waitForSelector('#workspace [data-enq-cbody="c_sd"] .ks-sum', { timeout: 20000 });
                        const txt = await pg.textContent('#workspace [data-enq-cbody="c_sd"]');
                        assert.match(txt, /Jean MAZAUD/); assert.match(txt, /%/); assert.doesNotMatch(txt, /Personne #|fiche n°/);
                        if (kiosk) { assert.doesNotMatch(txt, /Luc MAZAUD|Claire DURAND|235\s000|Succession MAZAUD|Obtenir/); assert.ok(await pg.$('#workspace .ks-masked'), '🔒 masqués'); assert.equal(await pg.$('#workspace [data-ks-pick], #workspace [data-ks-open]'), null, 'rien à changer'); }
                        else { assert.match(txt, /Luc MAZAUD/); assert.match(txt, /Renonce/i); assert.match(txt, /235\s000,0\d/); }
                        await noSide(pg); await shot(pg, `bloc-${W}${dark ? '-sombre' : ''}${kiosk ? '-consultation' : ''}`);
                        assert.equal(await pg.evaluate(() => window.__xss), undefined);
                        assert.equal(box.dialogs, 0); assert.deepEqual(errs.filter(e => !/Mode consultation/.test(e)), []);
                    } finally { if (kiosk) await kioskOut(); await ctx.close(); }
                }
            });
            await t('navigateur : mode consultation — l’onglet 🧮 ne montre rien (et se dessine vide même si on l’appelle)', async () => {
                await kioskIn();
                try {
                    const { ctx, pg, errs } = await open(390, 844, false);
                    await pg.waitForTimeout(1500);
                    assert.doesNotMatch(await pg.content(), /Assurances VALOMBRE|EHPAD Les Tilleuls|Livret A/); assert.equal(await pg.$('.sp4'), null);
                    const empty = await pg.evaluate(() => { document.body.classList.add('is-kiosk'); const d = document.createElement('div'); window.LCNDA_EXT.succPlus4.render(d, {id: 1, p4: {items: {actif: [{id: 1, label: 'X', amount_cents: 5}]}}}); return d.innerHTML; });
                    assert.equal(empty, ''); await noSide(pg);
                    assert.deepEqual(errs.filter(e => !/Mode consultation/.test(e)), []); await ctx.close();
                } finally { await kioskOut(); }
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
