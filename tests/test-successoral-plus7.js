'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⚖️ Successoral, vingt ajouts (plus7) : l'onglet « 🧷 Compléments » d'un dossier et quatre outils de la page.
 *         node tests/test-successoral-plus7.js     (port SP7_PORT ou 20887 ; captures : SHOTS=/tmp/claude-0/sp/succ → sp7-*.png)
 *  1. sans serveur : 🌿 branche d'un héritier (sa part seule), 💬 pourquoi j'hérite (des noms), ⏰ relances (champs B6), 📮 numéros
 *     de recommandé lus, 📅 .ics, 🗒 point d'étape (sans montants en écran partagé), 🪪 expiration, ⚖️ adoption / renonciation (2007) /
 *     indignité / PACS / attribution / Alsace-Moselle, 🏛 lettres par mairie (adresse du carnet), 💱 francs, 🤝 fusion (doublons),
 *     🔒 avant de fermer, 🛡 registre RGPD (CSV sans formule), liens officiels ↗ ;
 *  2. le serveur : 🪪 pièce + échéance puis ↶, 🔒, 🥨, 💱, 🤝 notes et fusion (« apporté par », doublons, ↶), 📇 carnet (ajout, modif,
 *     retrait, ↶, recherche), 💸 coût par organisme et 🤝 notaires — jamais le dossier d'exemple, 🛡 RGPD puis ↶, refus, mode consultation ;
 *  3. le navigateur à 1440, 390 et 390 en sombre : les douze outils de l'onglet, l'OCR d'un accusé (moteur simulé) puis ↶, le .ics
 *     téléchargé, l'écran partagé, la fusion d'un fichier puis ↶, le carnet avec l'autocomplétion standard, 💸, 🤝, 🛡 puis ↶ ;
 *     pas de défilement de côté, aucune erreur, aucune fenêtre du navigateur.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/heritage-successoral-plus7-core.js');
const K = require('../assets/js/heritage-successoral-core.js');
const O = require('../assets/js/heritage-successoral-outils-core.js');

const appRoot = path.resolve(__dirname, '..');
const UX = process.env.SHOTS || '/tmp/claude-0/sp/succ';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`✗ ${failed} échec(s)`); process.exitCode = 1; } else console.log('✓ tout est bon'); };

/** le défunt Jean (1), sa femme Rose (2), Luc (4) vivant, Paul (5) mort avant avec deux enfants Léa (6) et Tom (7), Claire (8) adoptée */
const P = (id, first, last, g, status, birth = null, death = null) => ({id, first, last, gender: g, status, birth: birth ? {date: birth, year: Number(birth.slice(0, 4))} : null, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, dead_event: !!death});
const GRAPH = {
    persons: {1: P(1, 'Jean', 'MAZAUD', 'male', 'deceased', '1940', '2026-03-12'), 2: P(2, 'Rose', 'LACOMBE', 'female', 'living', '1950-06-01'), 4: P(4, 'Luc', 'MAZAUD', 'male', 'living', '1970'),
        5: P(5, 'Paul', 'MAZAUD', 'male', 'deceased', '1965', '2000-01-01'), 6: P(6, 'Léa', 'MAZAUD', 'female', 'living', '1990'), 7: P(7, 'Tom', 'MAZAUD', 'male', 'living', '1992'),
        8: P(8, 'Claire', 'MAZAUD', 'female', 'living', '1975'), 9: P(9, 'Anne', 'DURAND', 'female', 'living', '1960')},
    parents: [[4, 1, 'biological'], [4, 2, 'biological'], [5, 1, 'biological'], [5, 2, 'biological'], [6, 5, 'biological'], [7, 5, 'biological'], [8, 1, 'adopted'], [8, 2, 'adopted']].map(([child, parent, rel]) => ({child, parent, rel})),
    unions: [{id: 51, a: 1, b: 2, married: true}, {id: 52, a: 1, b: 9, married: null, free: true}],
};
const noId = s => assert.doesNotMatch(s, /Personne #|fiche n°|#\d/);

(async () => {
    /* ═════ 1. sans serveur ═════ */
    const R = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12', overrides: {8: {adoption: 'pleniere'}}});
    await t('🌿 la branche d’un héritier : le chemin du défunt à lui, sa part seule, les autres de sa branche sans montant ; dessin sans numéro', () => {
        const B = C.branchOf(R, 6);
        assert.deepEqual(B.steps.map(s => [s.name, s.role]), [['Jean MAZAUD', 'dead'], ['Paul MAZAUD', 'repr'], ['Léa MAZAUD', 'heir']]);
        assert.equal(B.share, R.rows.find(r => r.id === 6).share); assert.deepEqual(B.others.map(o => o.name), ['Tom MAZAUD']);
        const svg = C.pathSvg(B.steps, {share: B.share, others: B.others});
        assert.match(svg, /Léa MAZAUD/); assert.match(svg, /Tom MAZAUD/); assert.ok(svg.includes(`part indicative : ${B.share}`)); noId(svg.replace(/<[^>]+>/g, ' '));
        const tomShare = R.rows.find(r => r.id === 7).share, luc = R.rows.find(r => r.id === 4).share;
        assert.equal((svg.match(/part indicative/g) || []).length, 1, 'une seule part : la sienne'); assert.doesNotMatch(svg, /Luc MAZAUD/, 'pas les autres branches');
        assert.ok(tomShare && luc);
        assert.deepEqual(C.branchOf(R, 2).steps.map(s => s.role), ['dead', 'spouse']);
        assert.equal(C.chainTo(R, 999), null);
    });
    await t('💬 pourquoi j’hérite : lien, ordre, représentation, chemin, part indicative ; le conjoint ; jamais un numéro', () => {
        const W = C.whyText(R, 6); const txt = W.lines.join('\n');
        assert.match(txt, /Léa MAZAUD hérite de Jean MAZAUD parce que Léa MAZAUD est petite-fille/); assert.match(txt, /représentation/); assert.match(txt, /Jean MAZAUD → Paul MAZAUD → Léa MAZAUD/);
        assert.match(txt, /Part indicative/); noId(txt);
        assert.match(C.whyText(R, 2).lines[0], /Rose LACOMBE hérite de Jean MAZAUD parce qu’ils étaient mariés/);
        assert.equal(C.whyText(R, 999), null);
    });
    const D0 = {id: 7, number: '2026-021', title: 'Succession MAZAUD', notary: 'Maître DURAND', death_iso: '2026-03-12', graph: GRAPH, deceased_id: 1, addresses: {4: {lines: ['3 rue des Lilas', '19000 Tulle']}}, fees: [],
        state: 'recherche', deadlines: [{id: 1, due: '2026-12-20', label: 'Remettre le tableau', kind: 'remise', done: false}, {id: 2, due: '2026-12-01', label: 'Fait', kind: 'autre', done: true}],
        courriers: [{id: 30, kind: 'contact', person_id: 4, objet: 'Premier contact', date_envoi: '2026-10-01', relance_date: '2026-11-01', reponse: '', signe_le: '', statut: 'envoye', destinataire: ''},
            {id: 31, kind: 'acte', person_id: null, objet: 'Acte de naissance de Luc', date_envoi: '2026-10-05', relance_date: '2026-11-05', reponse: '', signe_le: '', statut: 'envoye', destinataire: 'Mairie de Tulle'},
            {id: 32, kind: 'contact', person_id: 6, objet: 'Premier contact', date_envoi: '2026-10-01', relance_date: '2026-11-01', reponse: 'yes', signe_le: '2026-11-03', statut: 'envoye'},
            {id: 33, kind: 'contact', person_id: 7, objet: 'Premier contact', date_envoi: '2026-12-01', relance_date: '2027-01-15', reponse: '', signe_le: '', statut: 'envoye'}],
        pieces: {'N:4': {state: 'have'}}, journal: [{id: 1, at: '2026-12-02 10:00:00', kind: 'note', text: 'Appel à la mairie de Tulle, 25,00 € de frais'}, {id: 2, at: '2026-11-02 10:00:00', kind: 'note', text: 'Ancien'}],
        p7: {ids: {}, close: {}, notes: [{id: 'abc123', at: '2026-12-01 09:00:00', text: 'Vu Luc au téléphone', by: 'Moi'}], francs: []}};
    await t('⏰ relances prêtes : seulement les courriers en retard sans réponse ; lettre préremplie (champs B6, {envoyé_le}), jamais le nom du défunt', () => {
        const L = C.relancesDue(D0, '2026-12-11');
        assert.deepEqual(L.map(x => x.courrier.id), [30, 31]); assert.equal(L[0].late, 40); assert.equal(L[0].heir, true); assert.equal(L[1].heir, false);
        const a = C.relanceLetter(D0, L[0], {date: '11 déc. 2026', sender: 'Cabinet LACOMBE', fmt: s => s.split('-').reverse().join('/')});
        assert.match(a.text, /Monsieur Luc MAZAUD/); assert.match(a.text, /3 rue des Lilas/); assert.match(a.text, /courrier du 01\/10\/2026/); assert.match(a.text, /Cabinet LACOMBE/); assert.match(a.text, /2026-021/);
        assert.doesNotMatch(a.text, /Jean|\{/);
        const b = C.relanceLetter(D0, L[1], {date: '11 déc. 2026', sender: 'Cabinet LACOMBE'});
        assert.match(b.text, /^Mairie de Tulle/); assert.match(b.text, /Acte de naissance de Luc/); assert.doesNotMatch(b.text, /\{/);
        assert.deepEqual(O.unknownFields(C.RELANCE_HEIR), []);
    });
    await t('📮 le numéro d’un recommandé lu sur l’accusé : formats La Poste et international, espaces, plus sûrs d’abord', () => {
        assert.deepEqual(C.recNumbers('AVIS DE RÉCEPTION\nN° 1A 123 456 7890 1\nDistribué le 12/11'), ['1A12345678901']);
        assert.deepEqual(C.recNumbers('rr 123 456 789 fr'), ['RR123456789FR']);
        assert.ok(C.recNumbers('Réf : 2A-000-111-2222-3').includes('2A00011122223'));
        assert.deepEqual(C.recNumbers('Rien à lire ici 12/11/2026'), []);
        assert.equal(C.recPretty('1A12345678901'), '1A 123 456 7890 1');
    });
    await t('📅 .ics : échéances non faites et relances à venir ; jamais d’adresse ; uid stables', () => {
        const E = C.icsEvents(D0, {today: '2026-12-11'});
        assert.deepEqual(E.map(e => e.uid), ['lcnda-succ-7-dl-1@lcnda.local', 'lcnda-succ-7-rl-33@lcnda.local']);
        assert.deepEqual(E[0].date, {y: 2026, m: 12, d: 20}); assert.match(E[0].summary, /Dossier 2026-021 · Remettre le tableau/);
        assert.doesNotMatch(JSON.stringify(E), /Lilas|Tulle/);
    });
    await t('🗒 point d’étape : état, héritiers (en nombre), journal du mois, prochaines étapes ; écran partagé : sans montants', () => {
        const M = C.monthReport(D0, R, '2026-12', {money: c => `${(c / 100).toFixed(2)} €`, sender: 'Cabinet LACOMBE'});
        assert.match(M.text, /POINT D’ÉTAPE — DÉCEMBRE 2026/); assert.match(M.text, /Dossier 2026-021/); assert.match(M.text, /À l’attention de : Maître DURAND/);
        assert.match(M.text, /Appel à la mairie/); assert.doesNotMatch(M.text, /Ancien/); assert.match(M.text, /Remettre le tableau/); assert.match(M.text, /Temps passé/);
        assert.equal(M.counts.contacted, 3); assert.equal(M.counts.signed, 1);
        const mask = s => s.replace(/\d[\d\s.,]*\s?€/g, '••• €');
        const Mm = C.monthReport(D0, R, '2026-12', {masked: true, mask});
        assert.match(Mm.text, /masqués/); assert.doesNotMatch(Mm.text, /\d+,\d\d €/); assert.match(Mm.text, /••• €/);
    });
    await t('🪪 pièce d’identité : valide, bientôt expirée, expirée ; l’échéance 60 jours avant', () => {
        assert.deepEqual(C.idState('2027-06-01', '2026-12-11'), {state: 'ok', days: 172});
        assert.equal(C.idState('2027-01-15', '2026-12-11').state, 'soon'); assert.equal(C.idState('2026-12-01', '2026-12-11').state, 'expired'); assert.equal(C.idState('', '2026-12-11').state, 'none');
        assert.equal(C.idWarnDate('2027-03-01'), '2026-12-31');
    });
    await t('⚖️ cas particuliers : adoption plénière, renonçant représenté (et avant 2007), indigne, PACS ou concubin, attribution, Alsace-Moselle ; liens ↗ officiels', () => {
        const Rr = K.compute(GRAPH, {deceasedId: 1, deathDate: '2026-03-12', overrides: {5: {status: 'renonce'}, 8: {adoption: 'pleniere'}}});
        const D = {...D0, overrides: {5: {status: 'renonce'}, 8: {adoption: 'pleniere'}, 4: {status: 'indigne'}}, p4: {items: {immo: [{data: {label: 'Maison de Naves', nature: 'maison'}}]}}, death_place_text: 'Strasbourg (67)'};
        const S = C.special(D, Rr);
        assert.deepEqual(S.map(s => s.key), ['adoption', 'renonce', 'indigne', 'pacs', 'attrib', 'alsace']);
        assert.match(S[0].lines[0], /Claire MAZAUD : adoption plénière/);
        assert.match(S[1].lines[0], /Paul MAZAUD renonce : ses descendants le représentent \(Léa MAZAUD, Tom MAZAUD\)/); assert.doesNotMatch(S[1].lines.join(' '), /avant le 1er janvier 2007 : le renonçant/);
        assert.match(S[3].lines[0], /Anne DURAND .* n’hérite de RIEN/); assert.match(S[3].lines.join(' '), /testament/);
        assert.match(S[4].lines[0], /Maison de Naves/); assert.equal(S[5].check.length, C.ALSACE_CHECK.length);
        const old = C.special({...D, death_iso: '2005-04-01'}, Rr); assert.match(old.find(s => s.key === 'renonce').lines.join(' '), /avant le 1er janvier 2007/);
        assert.equal(C.special({...D0, overrides: {8: {}}}, R).find(s => s.key === 'adoption').level, 'warn', 'type d’adoption pas choisi');
        assert.equal(C.alsaceOf({last_address: '4 rue du Dôme, 67000 Strasbourg'}).on, true); assert.equal(C.alsaceOf({death_place_text: 'Metz'}).on, true);
        assert.equal(C.alsaceOf({death_place_text: 'Tulle', last_address: '19000 Tulle'}).on, false); assert.equal(C.alsaceOf({death_place_text: 'Metz', p7: {alsace: false}}).on, false);
        for (const s of S) for (const [u] of s.links) assert.match(u, /^https:\/\/(www\.legifrance\.gouv\.fr|www\.service-public\.gouv\.fr)\//);
        noId(JSON.stringify(S.map(s => s.lines)));
    });
    await t('🏛 une demande par mairie : les actes, le notaire, l’adresse du carnet ; « Service à préciser » écarté', () => {
        const groups = [{service: 'Mairie de Tulle', place: 'Tulle', keys: ['N:4', 'N:5'], items: [{what: 'Luc MAZAUD, fils de Jean MAZAUD', act: 'Naissance, Tulle, 1970'}, {what: 'La naissance de Paul MAZAUD', act: ''}]}, {service: 'Service à préciser', place: '', keys: ['D:5'], items: [{what: 'x'}]}];
        const L = C.mairieLetters(D0, groups, {book: [{kind: 'mairie', name: 'Mairie de Tulle', address: 'Place de la mairie\n19000 Tulle'}], sender: 'Cabinet LACOMBE', date: '11 déc. 2026'});
        assert.equal(L.length, 1); assert.equal(L[0].fromBook, true); assert.match(L[0].letter, /^Mairie de Tulle\nPlace de la mairie/); assert.match(L[0].letter, /– Luc MAZAUD, fils de Jean MAZAUD \(Naissance, Tulle, 1970\)/);
        assert.match(L[0].letter, /à la demande de Maître DURAND/); assert.match(L[0].letter, /Cabinet LACOMBE$/);
        assert.equal(C.mairieLetters(D0, groups, {book: []})[0].fromBook, false);
    });
    await t('💱 anciens francs : avant 1960 divisé par 100, puis 6,55957 ; bornes ; lien Insee', () => {
        assert.deepEqual(C.francs('12 500', 1950), {ok: true, old: true, nf: 125, eur: 19.06, inseeRange: true});
        assert.equal(C.francs(1000, 1990).eur, 152.45); assert.equal(C.francs('655957', 1999).eur, 100000);
        assert.equal(C.francs(10, 2002).ok, false); assert.equal(C.francs('abc', 1950).ok, false); assert.equal(C.francs(10, 1850).inseeRange, false);
        assert.equal(C.LINKS.insee, 'https://www.insee.fr/fr/information/2417794');
    });
    await t('🤝 travailler à deux : le fichier (sans adresse, sans numéro de fiche), le plan de fusion (doublons, autre dossier)', () => {
        const D = {...D0, p4: {items: {actif: [{id: 1, data: {kind: 'compte', label: 'Livret A', amount_cents: 100, person_id: 4}}]}}};
        const b = C.bundleOf(D, 'Anne DURAND');
        assert.equal(b.kind, 'lcnda-succ-p7'); assert.equal(b.by, 'Anne DURAND'); assert.equal(b.p4[0].data.person_id, undefined); assert.doesNotMatch(JSON.stringify(b), /Lilas/);
        const other = {...b, by: 'Hélène DURAND', deadlines: [...b.deadlines, {due: '2027-01-10', label: 'Écrire au consulat', kind: 'autre', done: false}], notes: [...b.notes, {text: 'Nouvelle piste à Naves'}], p4: [...b.p4, {tool: 'actif', data: {kind: 'dette', label: 'Facture EHPAD', amount_cents: 5000}}]};
        const M = C.mergePlan(D, other);
        assert.equal(M.ok, true); assert.equal(M.nAdd, 3); assert.equal(M.nDup, b.deadlines.length + 1 + 1); assert.equal(M.sameCase, true);
        assert.equal(C.mergePlan(D, {kind: 'autre'}).ok, false);
        assert.equal(C.mergePlan(D, {...other, case: {number: '1999-001'}}).sameCase, false);
        // une échéance déjà fusionnée (« apporté par ») reste un doublon
        assert.equal(C.mergePlan({...D, deadlines: [{due: '2027-01-10', label: 'Écrire au consulat (apporté par Hélène DURAND)'}]}, other).add.deadlines.some(x => x.label === 'Écrire au consulat'), false);
    });
    await t('🔒 avant de fermer : état, échéances, relances, contrats, actes, frais, cases à la main', () => {
        const L = C.closeList(D0, R, '2026-12-11');
        const lv = Object.fromEntries(L.items.map(i => [i.key, i.level]));
        assert.equal(lv.state, 'miss'); assert.equal(lv.deadlines, 'miss'); assert.equal(lv.relances, 'warn'); assert.equal(lv['m:originaux'], 'warn'); assert.equal(L.ready, false);
        const ok = C.closeList({...D0, state: 'remis', deadlines: [], courriers: [], fees: [{}], p7: {close: {originaux: '2026-12-11', honoraires: 'x', heritiers: 'x', notes: 'x'}}}, {rows: []}, '2026-12-11');
        assert.equal(ok.items.find(i => i.key === 'm:originaux').level, 'ok'); assert.equal(ok.items.find(i => i.key === 'state').level, 'ok');
    });
    await t('🛡 registre RGPD : modèle prérempli, CSV (pas de formule), page imprimable ; liens CNIL et EUR-Lex', () => {
        const rows = C.rgpdDefault({keepYears: 5});
        assert.equal(rows.length, 2); assert.match(rows[0].keep, /5 ans/);
        const csv = C.rgpdCsv([...rows, {name: '=HYPERLINK("x")', basis: 'legal'}]);
        assert.ok(csv.startsWith('﻿Traitement;')); assert.match(csv, /"'=HYPERLINK/); assert.match(csv, /Obligation légale/);
        assert.match(C.rgpdHtml(rows), /Article 30 du RGPD/); assert.doesNotMatch(C.rgpdHtml([{name: '<b>x</b>'}]), /<b>x<\/b>/);
        assert.match(C.LINKS.rgpd30, /^https:\/\/www\.cnil\.fr\//); assert.match(C.LINKS.rgpdText, /^https:\/\/eur-lex\.europa\.eu\//);
        assert.equal(C.TOOLS.length, 12);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-succ-plus7-'));
    const dir = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased'],[2,'Luc','MAZAUD','male','living'],[3,'Claire','DURAND','female','living'],[4,'Rose','LACOMBE','female','living'],[5,'Léa','MAZAUD','female','living']] as $r) { $ins->execute($r); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
$ev->execute([1, $tag('DEAT'), '12 mars 2026', 2026, '2026-03-12']); $ev->execute([4, $tag('BIRT'), '1 juin 1950', 1950, '1950-06-01']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,2),(100,3)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(101,2,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(101,5)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = Number(process.env.SP7_PORT) || 20887;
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
        await t('serveur : 🪪 une pièce d’identité → une échéance « à faire renouveler » 60 jours avant ; ↶ ; refus', async () => {
            A = (await w({ op: 'save', deceased_id: 1, title: 'Succession MAZAUD', number: '2026-021', notary_text: 'Étude DURAND' })).id;
            X = (await w({ op: 'p6_example_open' })).id;
            let D = await get('get', { id: A }); assert.deepEqual(D.p7, { ids: {}, close: {}, alsace: null, francs: [], notes: [] });
            const r = await w({ op: 'p7_id_set', case_id: A, person_id: 2, entry: { kind: 'passeport', expire: '2027-03-01', name: 'Luc MAZAUD' } });
            assert.equal(r.prev, null);
            D = await get('get', { id: A }); const e = D.p7.ids['2']; assert.equal(e.expire, '2027-03-01'); assert.equal(e.kind, 'passeport');
            const dl = D.deadlines.find(x => x.id === e.dl); assert.equal(dl.due, '2026-12-31'); assert.match(dl.label, /Pièce d’identité de Luc MAZAUD : expire le 01\/03\/2027/);
            // changer la date : l'ancienne échéance part, une nouvelle arrive
            const r2 = await w({ op: 'p7_id_set', case_id: A, person_id: 2, entry: { kind: 'passeport', expire: '2027-05-01', name: 'Luc MAZAUD' } });
            D = await get('get', { id: A }); assert.equal(D.deadlines.filter(x => /Pièce d’identité de Luc/.test(x.label)).length, 1); assert.equal(r2.prev.expire, '2027-03-01');
            await w({ op: 'p7_id_set', case_id: A, person_id: 2, entry: r2.prev, undo: 1 });
            D = await get('get', { id: A }); assert.equal(D.p7.ids['2'].expire, '2027-03-01', '↶');
            await w({ op: 'p7_id_set', case_id: A, person_id: 2, entry: null }); D = await get('get', { id: A });
            assert.deepEqual(D.p7.ids, {}); assert.equal(D.deadlines.some(x => /Pièce d’identité/.test(x.label)), false, 'retirée avec son échéance');
            await bad({ op: 'p7_id_set', case_id: A, person_id: 2, entry: { expire: '2027-02-31', name: 'Luc' } }, /Date d’expiration incorrecte/);
            await bad({ op: 'p7_id_set', case_id: A, person_id: 2, entry: { expire: '2027-02-01', name: '' } }, /nom/);
            await bad({ op: 'p7_id_set', case_id: A, person_id: 0, entry: null }, /héritier/);
            // l'exemple : les fiches fictives marchent aussi
            await w({ op: 'p7_id_set', case_id: X, person_id: 2000000004, entry: { kind: 'cni', expire: '2027-01-20', name: 'Marc VALOMBRE' } });
            assert.equal((await get('get', { id: X })).p7.ids['2000000004'].name, 'Marc VALOMBRE');
        });
        await t('serveur : 🔒 cases à la main, 🥨 Alsace-Moselle, 💱 anciens francs, 🤝 notes — chacun avec ↶ ; refus', async () => {
            const c = await w({ op: 'p7_close_tick', case_id: A, key: 'originaux', value: '2026-12-11' }); assert.equal(c.prev, '');
            assert.equal((await get('get', { id: A })).p7.close.originaux, '2026-12-11');
            await w({ op: 'p7_close_tick', case_id: A, key: 'originaux', value: c.prev }); assert.deepEqual((await get('get', { id: A })).p7.close, {});
            await bad({ op: 'p7_close_tick', case_id: A, key: 'pirate', value: '' }, /Case inconnue/);
            const al = await w({ op: 'p7_alsace', case_id: A, value: true }); assert.equal(al.prev, null); assert.equal((await get('get', { id: A })).p7.alsace, true);
            await w({ op: 'p7_alsace', case_id: A, value: al.prev }); assert.equal((await get('get', { id: A })).p7.alsace, null);
            const f = await w({ op: 'p7_francs_set', case_id: A, items: [{ label: 'Vente de la maison', value: '12 500,50', year: 1950 }] }); assert.deepEqual(f.prev, []);
            assert.deepEqual((await get('get', { id: A })).p7.francs, [{ label: 'Vente de la maison', value: 12500.5, year: 1950 }]);
            await bad({ op: 'p7_francs_set', case_id: A, items: [{ value: '10', year: 2005 }] }, /Année incorrecte/);
            await bad({ op: 'p7_francs_set', case_id: A, items: [{ value: 'abc', year: 1950 }] }, /Montant incorrect/);
            const n = await w({ op: 'p7_notes_set', case_id: A, notes: [{ text: 'Vu Luc au téléphone', by: 'Moi' }] });
            const N = (await get('get', { id: A })).p7.notes; assert.equal(N.length, 1); assert.match(N[0].id, /^[a-z0-9]{6,24}$/);
            await w({ op: 'p7_notes_set', case_id: A, notes: n.prev }); assert.deepEqual((await get('get', { id: A })).p7.notes, []);
            await w({ op: 'p7_notes_set', case_id: A, notes: [{ text: 'Vu Luc au téléphone', by: 'Moi' }] });
        });
        await t('serveur : 🤝 fusion d’un fichier — ajouts « apporté par … », doublons écartés (aussi côté serveur), journal ; ↶ retire tout', async () => {
            await w({ op: 'deadline_save', case_id: A, due: '2027-01-05', label: 'Écrire à la mairie de Tulle', kind: 'autre' });
            const r = await w({ op: 'p7_merge', case_id: A, by: 'Hélène DURAND', deadlines: [{ due: '2027-01-05', label: 'Écrire à la mairie de Tulle' }, { due: '2027-01-10', label: 'Écrire au consulat', kind: 'autre' }],
                p4: [{ tool: 'actif', data: { kind: 'compte', label: 'Livret A', amount_cents: 4500, person_id: 99 } }, { tool: 'pirate', data: {} }], notes: [{ text: 'Vu Luc au téléphone' }, { text: 'Nouvelle piste à Naves' }] });
            assert.equal(r.added, 3); assert.equal(r.dup, 2);
            let D = await get('get', { id: A });
            assert.ok(D.deadlines.some(x => x.label === 'Écrire au consulat (apporté par Hélène DURAND)'));
            const it = D.p4.items.actif.find(x => (x.data || x).label === 'Livret A'); assert.match((it.data || it).note, /Apporté par Hélène DURAND/); assert.equal((it.data || it).person_id, undefined);
            assert.ok(D.p7.notes.some(x => x.text === 'Nouvelle piste à Naves' && x.by === 'Hélène DURAND'));
            assert.match(D.journal.map(j => j.text).join('\n'), /Fichier de Hélène DURAND fusionné : 3 ajout\(s\), 2 doublon\(s\)/);
            const again = await w({ op: 'p7_merge', case_id: A, by: 'Hélène DURAND', deadlines: [{ due: '2027-01-10', label: 'Écrire au consulat' }], p4: [], notes: [] }); assert.equal(again.added, 0, 'deux fois : doublon');
            await w({ op: 'p7_merge_undo', case_id: A, ids: r.ids });
            D = await get('get', { id: A });
            assert.equal(D.deadlines.some(x => /apporté par/.test(x.label)), false); assert.equal((D.p4.items.actif || []).length, 0); assert.equal(D.p7.notes.length, 1, '↶ : seule la note d’avant reste');
            await bad({ op: 'p7_merge', case_id: A, by: '', deadlines: [] }, /qui a apporté/);
        });
        await t('serveur : 📇 carnet d’adresses commun — ajout, recherche, modification, retrait puis ↶ ; courriel refusé', async () => {
            const a = await w({ op: 'p7_book_save', kind: 'mairie', name: 'Mairie de Tulle', address: 'Place de la mairie\n19000 Tulle', email: 'etat-civil@tulle.example' });
            await w({ op: 'p7_book_save', kind: 'notaire', name: 'Étude DURAND', address: '1 rue du Palais\n19100 Brive' });
            assert.equal((await get('p7_book')).items.length, 2); assert.deepEqual((await get('p7_book', { q: 'brive' })).items.map(x => x.name), ['Étude DURAND']);
            assert.deepEqual((await get('p7_book', { q: 'etude' })).items.map(x => x.name), ['Étude DURAND'], 'sans accent');
            const e = await w({ op: 'p7_book_save', id: a.id, kind: 'mairie', name: 'Mairie de Tulle', address: 'Place Saint-Martin\n19000 Tulle' }); assert.match(e.prev.address, /Place de la mairie/);
            await w({ op: 'p7_book_save', ...e.prev }); assert.match((await get('p7_book', { q: 'tulle' })).items[0].address, /Place de la mairie/, '↶ la modification');
            await w({ op: 'p7_book_delete', id: a.id }); assert.equal((await get('p7_book')).items.length, 1);
            await w({ op: 'p7_book_restore', id: a.id }); assert.equal((await get('p7_book')).items.length, 2);
            await bad({ op: 'p7_book_save', name: 'X', email: 'pas un courriel' }, /Courriel incorrect/);
            await bad({ op: 'p7_book_save', name: '' }, /Écris le nom/);
        });
        await t('serveur : 💸 coût moyen par organisme et 🤝 qui m’envoie des dossiers — jamais le dossier d’exemple', async () => {
            const ok = php(`require_once 'lib/successoral.php';
$f = $pdo->prepare("INSERT INTO succ_fees(case_id, kind, day, label, amount_cents) VALUES(?, 'cost', '2026-11-02', ?, ?)");
$f->execute([${A}, 'Mairie de Tulle — copie intégrale', 1500]); $f->execute([${A}, 'Frais postaux mairie de tulle', 500]); $f->execute([${A}, 'Archives de la Corrèze : reproduction', 800]);
$f->execute([${X}, 'Mairie de Tulle — exemple VALOMBRE', 99900]);
$k = $pdo->prepare("INSERT INTO courriers(organisme, destinataire, objet, date_envoi, statut, succ_case_id, succ_kind) VALUES('mairie', ?, 'Acte', '2026-11-01', 'envoye', ?, 'acte')");
$k->execute(['Mairie de Tulle', ${A}]); $k->execute(['Mairie de Tulle', ${A}]); $k->execute(['Mairie de Tulle', ${X}]);
$pdo->prepare("INSERT INTO succ_fees(case_id, kind, day, minutes) VALUES(?, 'time', '2026-11-02', 90)")->execute([${A}]);
echo 'ok';`);
            assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
            const c = await get('p7_costs');
            const tulle = c.items.find(o => o.who === 'Mairie de Tulle'); assert.deepEqual([tulle.total, tulle.fees, tulle.asks, tulle.avg], [2000, 2, 2, 1000]);
            assert.ok(c.items.some(o => o.who === 'Archives de la Corrèze' && o.total === 800)); assert.equal(c.total, 2800, 'l’exemple n’est pas compté');
            assert.doesNotMatch(JSON.stringify(c), /VALOMBRE|99900|999,00/);
            const p = await get('p7_partners');
            assert.equal(p.cases, 1); assert.deepEqual(p.items.map(x => [x.who, x.cases, x.open, x.minutes]), [['Étude DURAND', 1, 1, 90]]);
            assert.doesNotMatch(JSON.stringify(p), /LACOMBE \(fictive\)|EXEMPLE/);
        });
        await t('serveur : 🛡 registre RGPD — vide, enregistré, puis ↶ (retour au modèle) ; mode consultation : rien ne se lit ni ne s’écrit', async () => {
            assert.equal((await get('p7_rgpd')).rows, null);
            const s = await w({ op: 'p7_rgpd_save', rows: [{ name: 'Recherche d’héritiers', basis: 'interet', keep: '5 ans' }, { name: '' }] }); assert.equal(s.prev, null);
            const g = await get('p7_rgpd'); assert.equal(g.rows.length, 1); assert.equal(g.rows[0].keep, '5 ans');
            await w({ op: 'p7_rgpd_save', undo: 1, rows: s.prev }); assert.equal((await get('p7_rgpd')).rows, null);
            const v = php(`echo (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE name IN ('succ_p7_book','succ_p7_store')")->fetchColumn();`).stdout.trim(); assert.equal(v, '2', 'tables créées sans migration numérotée');
            await kioskIn();
            try {
                for (const [op, q] of [['p7_book', {}], ['p7_costs', {}], ['p7_partners', {}], ['p7_rgpd', {}], ['p7_case', { case_id: A }]]) { const r = await api('successoral', { op, ...q }); assert.ok(r.error, op); assert.doesNotMatch(JSON.stringify(r), /Tulle|DURAND/); }
                for (const b of [{ op: 'p7_book_save', name: 'X' }, { op: 'p7_id_set', case_id: A, person_id: 2, entry: null }, { op: 'p7_merge', case_id: A, by: 'x' }, { op: 'p7_rgpd_save', rows: [] }]) { const k = await post(b); assert.ok([403, 423].includes(k.status), `${b.op} : ${k.status}`); }
            } finally { await kioskOut(); }
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        // un courrier en retard (relance), une échéance à venir, un dossier en Alsace
        const ok = php(`require_once 'lib/successoral.php';
$pdo->prepare("INSERT INTO courriers(organisme, destinataire, objet, date_envoi, statut, succ_case_id, succ_kind, person_id, relance_date) VALUES('autre', '', 'Premier contact', '2026-10-01', 'envoye', ?, 'contact', 2, '2026-11-01')")->execute([${A}]);
$pdo->prepare("UPDATE succ_cases SET last_address='4 rue du Dôme, 67000 Strasbourg' WHERE id=?")->execute([${A}]);
echo 'ok';`);
        assert.equal(ok.stdout.trim(), 'ok', ok.stderr);
        await w({ op: 'deadline_save', case_id: A, due: '2027-02-15', label: 'Rendez-vous chez le notaire', kind: 'rdv' });
        await w({ op: 'override', case_id: A, person_id: 3, field: 'status', value: 'renonce' }).catch(() => {});
        const browser = await chromium.launch();
        fs.mkdirSync(UX, { recursive: true });
        const open = async (w0, h0, dark, hash = '#successoral') => {
            await post({ set: { 'genealogie-usage': JSON.stringify({ usages: ['genealogie', 'successoral'], start: 'last' }), 'genealogie-menu-hidden': '[]', 'genealogie-menu-successoral': '1', ...(dark ? { 'genealogie-design': JSON.stringify({ preset: 'dark' }) } : {}) }, remove: [...(dark ? [] : ['genealogie-design'])] }, 'save_settings');
            const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
            await ctx.addInitScript(([dk]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); if (dk) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('lcnda-succ-view', '"cases"'); } } catch (_) {} }, [dark]);
            const pg = await ctx.newPage(); const errs = []; const box = { dialogs: 0 };
            pg.on('dialog', d => { box.dialogs++; d.dismiss().catch(() => {}); });
            pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|ERR_|net::/.test(m.text())) errs.push('console ' + m.text()); });
            await pg.goto(base + hash); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral?.openCase && window.LCNDA_EXT?.succPlus7?.render && window.LCNDA_APP?.setModule, null, { timeout: 30000 });
            return { ctx, pg, errs, box };
        };
        const noSide = async pg => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
        const shot = async (pg, name) => { await pg.waitForTimeout(200); return pg.screenshot({ path: path.join(UX, `sp7-${name}.png`) }); };
        const onglet = async (pg, k = 'branch', id = A) => {
            await pg.evaluate(([i, x]) => { window.LCNDA_EXT.succPlus7.setTool(x); window.LCNDA_EXT.successoral.openCase(i, 'succ7'); }, [id, k]);
            await pg.waitForSelector(`.sp7-panel[data-sp7-panel="${k}"]`, { timeout: 15000 }); await pg.waitForTimeout(200);
        };
        const tool = async (pg, k) => { await pg.click(`[data-sp7-tool="${k}"]`); await pg.waitForSelector(`.sp7-panel[data-sp7-panel="${k}"]`); await pg.waitForTimeout(150); return pg.textContent('.sp7-panel'); };
        const undo = async pg => { await pg.locator('.toast-region button:has-text("Annuler")').last().click(); await pg.waitForTimeout(800); };
        const waitToast = (pg, re) => pg.waitForFunction(s => new RegExp(s).test(document.querySelector('.toast-region')?.textContent || ''), re.source, { timeout: 8000 });
        try {
            for (const [W, Hh, dark, tag] of [[1440, 900, false, '1440'], [390, 844, false, '390'], [390, 844, true, '390-sombre']]) {
                await t(`navigateur ${tag} : 🧷 les douze outils de l’onglet — noms et jamais de numéro, liens ↗, pas de défilement de côté, aucune erreur`, async () => {
                    const { ctx, pg, errs, box } = await open(W, Hh, dark);
                    await onglet(pg, 'branch');
                    let txt = await pg.textContent('.sp7-panel'); assert.match(txt, /Jean MAZAUD/); assert.ok(await pg.$('.sp7-panel svg.sp7-path')); noId(txt); await noSide(pg); await shot(pg, `branche-${tag}`);
                    txt = await tool(pg, 'why'); assert.match(txt, /hérite de Jean MAZAUD parce qu/); assert.match(txt, /Le chemin de parenté/); noId(txt); await noSide(pg); await shot(pg, `pourquoi-${tag}`);
                    txt = await tool(pg, 'relance'); assert.match(txt, /Relances à faire : 1/); assert.match(await pg.inputValue('[data-sp7-relance] [data-sp7-text]'), /Monsieur Luc MAZAUD[\s\S]*resté sans réponse/); await noSide(pg); await shot(pg, `relances-${tag}`);
                    txt = await tool(pg, 'ar'); assert.match(txt, /Premier contact/); await noSide(pg);
                    txt = await tool(pg, 'ics'); assert.match(txt, /Rendez-vous chez le notaire/); await noSide(pg);
                    txt = await tool(pg, 'point'); assert.match(await pg.inputValue('[data-sp7-point]'), /POINT D’ÉTAPE/); await noSide(pg); await shot(pg, `point-${tag}`);
                    txt = await tool(pg, 'ids'); assert.match(txt, /Luc MAZAUD/); await noSide(pg);
                    txt = await tool(pg, 'cas'); assert.match(txt, /Alsace-Moselle : certificat d’héritier/); assert.match(txt, /renonce/);
                    const links = await pg.$$eval('.sp7-panel a.sp7-out', as => as.map(a => [a.href, a.target, a.rel])); assert.ok(links.length >= 3); assert.ok(links.every(([h, tg, rl]) => /^https:\/\/(www\.legifrance\.gouv\.fr|www\.service-public\.gouv\.fr)\//.test(h) && tg === '_blank' && /noopener/.test(rl)));
                    await noSide(pg); await shot(pg, `cas-${tag}`);
                    txt = await tool(pg, 'mairies'); assert.ok(txt.length > 10); await noSide(pg);
                    txt = await tool(pg, 'francs'); assert.match(txt, /Vente de la maison/); assert.match(txt, /19,06/); assert.ok(await pg.$('.sp7-panel a[href="https://www.insee.fr/fr/information/2417794"]')); await noSide(pg);
                    txt = await tool(pg, 'share'); assert.match(txt, /Notes partagées/); assert.match(txt, /Vu Luc au téléphone/); await noSide(pg);
                    txt = await tool(pg, 'close'); assert.match(txt, /Points prêts/); assert.ok(await pg.$('.sp7-panel [data-succ-state="clos"]')); await noSide(pg); await shot(pg, `fermer-${tag}`);
                    assert.equal(box.dialogs, 0, 'aucune fenêtre du navigateur'); assert.deepEqual(errs, []); await ctx.close();
                });
            }
            await t('navigateur 1440 : 📮 l’accusé lu (moteur simulé, image qui reste sur l’ordinateur) → numéro proposé, confirmé, puis ↶ ; 📅 le .ics téléchargé ; 🗒 écran partagé sans montants', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'ar');
                await pg.evaluate(() => { window.LCNDA_EXT.succOcr = { recognize: async () => ({ data: { text: 'LA POSTE\nAVIS DE RÉCEPTION\nN° 1A 123 456 7890 1\nPrésenté le 12/11/2026' } }) }; });
                const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
                await pg.setInputFiles('[data-sp7-ar-file]', { name: 'accuse.png', mimeType: 'image/png', buffer: png });
                await pg.waitForSelector('[data-sp7-ocr]'); assert.equal(await pg.inputValue('[data-sp7-ocr-num]'), '1A12345678901');
                await shot(pg, 'ocr-1440');
                await pg.click('[data-sp7-ocr-ok]'); await waitToast(pg, /Numéro du recommandé noté : 1A 123 456 7890 1/);
                const kid = (await get('get', { id: A })).courriers[0].id;
                assert.equal((await get('p2_rec_list')).items[String(kid)].num, '1A12345678901');
                await undo(pg); assert.equal((await get('p2_rec_list')).items[String(kid)]?.num || '', '', '↶ Annuler');
                await onglet(pg, 'ics');
                const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-sp7-ics-dl]')]);
                const ics = fs.readFileSync(await dl.path(), 'utf8'); assert.match(ics, /BEGIN:VCALENDAR/); assert.match(ics, /Rendez-vous chez le notaire/); assert.doesNotMatch(ics, /Strasbourg|Dôme/); assert.match(dl.suggestedFilename(), /\.ics$/);
                await onglet(pg, 'point'); assert.doesNotMatch(await pg.inputValue('[data-sp7-point]'), /masqués/);
                await pg.evaluate(() => sessionStorage.setItem('lcnda-succ-share', '1')); await onglet(pg, 'point');
                const pt = await pg.inputValue('[data-sp7-point]'); assert.match(pt, /masqués \(écran partagé\)/); assert.doesNotMatch(pt, /\d+,\d\d\s?€/);
                await pg.evaluate(() => sessionStorage.removeItem('lcnda-succ-share'));
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🪪 une date d’expiration → échéance, puis ↶ ; 💱 une valeur ajoutée puis ↶ ; 🔒 une case cochée puis ↶ ; 🤝 un fichier fusionné (doublons écartés) puis ↶', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'ids');
                await pg.fill('[data-sp7-id-exp="2"]', '2027-01-20'); await waitToast(pg, /Pièce d’identité notée/);
                let D = await get('get', { id: A }); assert.equal(D.p7.ids['2'].expire, '2027-01-20'); assert.ok(D.deadlines.some(x => /Pièce d’identité de Luc MAZAUD/.test(x.label)));
                await pg.waitForFunction(() => /Bientôt expirée/.test(document.querySelector('[data-sp7-ids]')?.textContent || ''));
                await undo(pg); D = await get('get', { id: A }); assert.deepEqual(D.p7.ids, {}, '↶'); assert.equal(D.deadlines.some(x => /Pièce d’identité/.test(x.label)), false);
                await onglet(pg, 'francs');
                await pg.fill('[data-sp7-f-label]', 'Livret de caisse d’épargne'); await pg.fill('[data-sp7-f-value]', '1000'); await pg.fill('[data-sp7-f-year]', '1990');
                await pg.click('[data-sp7-franc-add]'); await waitToast(pg, /Valeur ajoutée/); assert.equal((await get('get', { id: A })).p7.francs.length, 2);
                await pg.waitForFunction(() => /152,45/.test(document.querySelector('[data-sp7-francs]')?.textContent || ''));
                await undo(pg); assert.equal((await get('get', { id: A })).p7.francs.length, 1);
                await onglet(pg, 'close');
                await pg.locator('[data-sp7-close="honoraires"]').check(); await waitToast(pg, /Coché/); assert.ok((await get('get', { id: A })).p7.close.honoraires);
                await undo(pg); assert.equal((await get('get', { id: A })).p7.close.honoraires, undefined);
                await onglet(pg, 'share');
                const Dn = await get('get', { id: A });
                const file = path.join(tmp, 'collegue.json');
                fs.writeFileSync(file, JSON.stringify({ kind: 'lcnda-succ-p7', v: 1, by: 'Hélène DURAND', case: { number: Dn.number }, deadlines: [{ due: '2027-02-15', label: 'Rendez-vous chez le notaire', kind: 'rdv' }, { due: '2027-03-01', label: 'Relancer le consulat', kind: 'autre' }], p4: [], notes: [{ text: 'Vu Luc au téléphone' }, { text: 'Piste : cousins à Naves' }] }));
                await pg.setInputFiles('[data-sp7-import]', file); await pg.waitForSelector('[data-sp7-merge]');
                assert.match(await pg.textContent('[data-sp7-merge]'), /À ajouter : 2 · doublons écartés : 2/); await shot(pg, 'fusion-1440');
                await pg.click('[data-sp7-merge-go]'); await waitToast(pg, /Fusion faite : 2 ajout\(s\), 0 doublon/);
                D = await get('get', { id: A }); assert.ok(D.deadlines.some(x => x.label === 'Relancer le consulat (apporté par Hélène DURAND)')); assert.ok(D.p7.notes.some(n => n.text === 'Piste : cousins à Naves'));
                await undo(pg); D = await get('get', { id: A }); assert.equal(D.deadlines.some(x => /apporté par/.test(x.label)), false, '↶'); assert.equal(D.p7.notes.some(n => /cousins/.test(n.text)), false);
                await pg.fill('[data-sp7-by]', ''); await pg.click('[data-sp7-export]'); await waitToast(pg, /Écris ton nom/);
                await pg.fill('[data-sp7-by]', 'Rose LACOMBE');
                const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-sp7-export]')]);
                const b = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); assert.equal(b.kind, 'lcnda-succ-p7'); assert.equal(b.by, 'Rose LACOMBE'); assert.doesNotMatch(JSON.stringify(b), /Strasbourg|Dôme/);
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 390 : 📇 carnet (autocomplétion standard, ajout puis ↶), 💸, 🤝, 🛡 enregistré puis ↶ — sans défilement de côté', async () => {
                const { ctx, pg, errs, box } = await open(390, 844, false);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus7.bookDialog()); await pg.waitForSelector('dialog[open] [data-sp7-book]');
                await pg.click('dialog[open] [data-sp7-book-q]'); await pg.keyboard.type('tul'); await pg.waitForSelector('.pk-suggest:not([hidden]) .pk-row', { timeout: 8000 });
                assert.match(await pg.textContent('.pk-suggest:not([hidden])'), /Mairie de Tulle/); await shot(pg, 'carnet-390'); await pg.keyboard.press('Escape');
                await pg.fill('dialog[open] [name=b_name]', 'Archives de la Corrèze'); await pg.selectOption('dialog[open] [name=b_kind]', 'archives'); await pg.fill('dialog[open] [name=b_address]', 'Rue Souham\n19000 Tulle');
                await pg.click('dialog[open] [data-sp7-book-save]'); await waitToast(pg, /Adresse ajoutée au carnet/);
                assert.ok((await get('p7_book')).items.some(x => x.name === 'Archives de la Corrèze')); await noSide(pg);
                await undo(pg); assert.equal((await get('p7_book')).items.some(x => x.name === 'Archives de la Corrèze'), false, '↶');
                await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
                // le formulaire a été touché : la fenêtre commune demande « Fermer sans enregistrer » (pas de confirm() du navigateur)
                if (await pg.$('dialog[open] [data-cb-ok]')) { await pg.click('dialog[open] [data-cb-ok]'); await pg.waitForTimeout(300); }
                assert.equal(await pg.$('dialog[open] [data-sp7-book]'), null, 'carnet fermé');
                await pg.evaluate(() => window.LCNDA_EXT.succPlus7.costsDialog()); await pg.waitForSelector('dialog[open] [data-sp7-costs]');
                const ct = await pg.textContent('dialog[open] [data-sp7-costs-box]'); assert.match(ct, /Mairie de Tulle/); assert.match(ct, /10,00/); assert.doesNotMatch(ct, /VALOMBRE|999/); await noSide(pg); await shot(pg, 'couts-390');
                await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus7.partnersDialog()); await pg.waitForSelector('dialog[open] [data-sp7-partners]');
                assert.match(await pg.textContent('dialog[open] [data-sp7-partners-box]'), /Étude DURAND/); assert.doesNotMatch(await pg.textContent('dialog[open] [data-sp7-partners-box]'), /fictive/); await noSide(pg); await shot(pg, 'notaires-390');
                await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
                await pg.evaluate(() => window.LCNDA_EXT.succPlus7.rgpdDialog()); await pg.waitForSelector('dialog[open] [data-sp7-rgpd]');
                assert.match(await pg.inputValue('dialog[open] [data-sp7-rgpd-row="0"] [data-k="name"]'), /Recherche d’héritiers/); await noSide(pg); await shot(pg, 'rgpd-390');
                await pg.waitForTimeout(400); await pg.click('dialog[open]:has([data-sp7-rgpd]) [type=submit]'); await waitToast(pg, /Registre RGPD enregistré/);
                assert.equal((await get('p7_rgpd')).rows.length, 2); await undo(pg); assert.equal((await get('p7_rgpd')).rows, null, '↶');
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
            await t('navigateur 1440 : 🎓 le dossier d’exemple — l’onglet marche avec ses fiches fictives (des noms), sans « Ranger » au Registre', async () => {
                const { ctx, pg, errs, box } = await open(1440, 900, false);
                await onglet(pg, 'why', X);
                const txt = await pg.textContent('.sp7-panel'); assert.match(txt, /VALOMBRE|LACOMBE/); noId(txt); assert.doesNotMatch(txt, /2000000/);
                await tool(pg, 'ids'); assert.match(await pg.textContent('.sp7-panel'), /Marc VALOMBRE/);
                assert.equal(await pg.$('[data-sp7-relance-file], [data-sp7-mairie-file]'), null);
                assert.equal(box.dialogs, 0); assert.deepEqual(errs, []); await ctx.close();
            });
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
