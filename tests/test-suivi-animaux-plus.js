'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🐾 Suivi des animaux : six nouveautés (assets/js/app-suivi-plus-core.js, heritage-suivi-plus.js, lib/suivi_plus.php ;
 * maquette docs/design/suivi-animaux-plus.html) :   node tests/test-suivi-animaux-plus.js
 *  0. le moteur seul (Node) : 🐣 naissance prévue (jument saillie le 2 mai 2026 → 7 avril 2027, fenêtre 18 mars – 27 avril,
 *     rappel 14 j avant le 18 mars), saillie en attente / sans suite / suivie d'une mise bas, écart « 3 jours plus tôt » ;
 *     🧬 accouplement avec le VRAI calcul de Wright de heritage-pets.js (cousins germains → 3,125 %, mâle sans parenté → 0 %),
 *     niveaux et seuils ; 💶 centimes, parts égales (40 € / 3), totaux, CSV « ; » et virgule décimale ; 🐝 couleur de la reine
 *     d'après l'année ; 🌾 surface d'un dessin, rotation (prochaine parcelle conseillée) ; 🥕 texte « Alimentation » converti,
 *     total par jour, différences entre deux rations ;
 *  1. le serveur (base neuve) : chevaux en famille, plus_mating (mâles vivants seulement), dépenses partagées puis supprimer /
 *     ↶ remettre, coût d'un soin, ruche (reine remplacée, visites, récoltes, essaim avec sa fiche), parcelles (centre, surface),
 *     changer de parcelle (le séjour d'avant se ferme) puis ↶ Annuler, estive, rations datées, rappels (⏰ Rappels), mode consultation ;
 *  2. le navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : bloc 🐣 en haut de la fiche de la mère (date,
 *     frise, rappel), note sous la saillie, « 🐾 Elle a mis bas… », 🧬 comparer les mâles (jauge, pedigree), 💶 bloc de la fiche
 *     (＋ Dépense, 🗑 puis ↶ Annuler), 🩺 « 💶 Coût » du soin, 🐝 bloc Ruche à la place des marques (+ visite), 🌾 bloc du Suivi
 *     (dessiner une parcelle sur la carte hors ligne), 🥕 convertir le texte en ration puis retirer une ligne (↶ Annuler),
 *     ⚙️ réglages, 📐 vers l'atelier de mise en page (frise des parcelles, fiche de ration, récoltes de miel, accouplement : le visuel dans un cadre, le titre en texte), rien qui dépasse à 390 px, mode consultation sans POST, aucune erreur JS.
 * Captures : SHOTS=dossier node tests/test-suivi-animaux-plus.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const vm = require('node:vm');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const K = require('../assets/js/app-suivi-plus-core.js');
const SHOTS = process.env.SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/** le calcul de Wright du pedigree (heritage-pets.js), chargé tel quel : le simulateur n'en a pas d'autre */
function realCoi() {
    const noop = () => {}, doc = { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], documentElement: {}, body: { classList: { contains: () => false } } };
    const win = { LCNDA_EXT: {}, addEventListener: noop }; win.window = win;
    const sb = { window: win, document: doc, localStorage: { getItem: () => null, setItem: noop }, console, setTimeout, requestAnimationFrame: noop, MutationObserver: class { observe() {} } };
    vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-pets.js'), 'utf8'), sb);
    return win.LCNDA_EXT.petsInternals.coi;
}

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    const J = K.gestTable().jument;
    await t('🐣 jument saillie le 2 mai 2026 : naissance le 7 avril 2027, entre le 18 mars et le 27 avril, rappel le 4 mars ; jour 227 sur 340 au 15 déc.', () => {
        const p = K.birthPlan('2026-05-02', J, '2026-12-15');
        assert.equal(p.due, '2027-04-07'); assert.equal(p.early, '2027-03-18'); assert.equal(p.late, '2027-04-27');
        assert.equal(p.remind, '2027-03-04'); assert.equal(p.day, 227); assert.equal(p.total, 340); assert.equal(p.left, 113);
        assert.equal(K.toIso('02/05/2026'), '2026-05-02'); assert.equal(K.toIso('1er nov. 2026'), '2026-11-01');
        assert.equal(K.gestKind('cheval', 'Âne du Cotentin'), 'anesse'); assert.equal(K.gestKind('ferme', 'brebis'), 'brebis');
        // un réglage à soi (⚙️ Réglages des animaux) remplace la durée habituelle
        assert.equal(K.gestTable({ jument: { mean: 335, win: 15 } }).jument.mean, 335);
    });
    await t('🐣 la saillie en attente : la dernière sans suite ni mise bas après ; « pas de petits » la retire ; écart de 3 jours plus tôt', () => {
        const ev = [{ date: '01/04/2025', kind: 'saillie' }, { date: '10/03/2026', kind: 'mise bas / portée' }, { date: '02/05/2026', kind: 'saillie', mate: 'Tonnerre' }];
        assert.equal(K.pendingSaillie(ev).iso, '2026-05-02');
        assert.equal(K.pendingSaillie([...ev.slice(0, 2), { ...ev[2], outcome: 'none' }]), null);
        assert.equal(K.pendingSaillie([...ev, { date: '04/04/2027', kind: 'mise bas / portée' }]), null);
        assert.equal(K.birthGap('2027-04-07', '2027-04-04'), -3);
    });
    const coi = realCoi();
    await t('🧬 le vrai calcul de Wright (heritage-pets.js) : cousins germains → 3,125 %, ancêtre commun, chemin ; mâle sans parenté → 0 %', () => {
        const anc = { 1: { id: 1, title: 'Gaillard', sex: 'M' }, 2: { id: 2, title: 'Xérès', sire_id: 1, sex: 'M' }, 3: { id: 3, title: 'Ysée', sire_id: 1, sex: 'F' },
            4: { id: 4, title: 'Tonnerre', sire_id: 2, sex: 'M' }, 5: { id: 5, title: 'Belle', dam_id: 3, sex: 'F' }, 6: { id: 6, title: 'Ouragan', sex: 'M' } };
        const r = K.mating(anc, 4, 5, coi, 5);
        assert.equal(r.f, 0.03125); assert.equal(K.pct(r.f), '3,125 %');
        assert.deepEqual(r.common.map(c => [c.id, c.n1, c.n2]), [[1, 2, 2]]); assert.ok(r.path.includes(1) && r.path.includes(2) && r.path.includes(3));
        assert.equal(K.mating(anc, 6, 5, coi, 5).f, 0);
        assert.equal(K.level(0, 3.125, 6.25), 'low'); assert.equal(K.level(0.03125, 3.125, 6.25), 'mid'); assert.equal(K.level(0.125, 3.125, 6.25), 'high');
        assert.equal(K.kin(2, 'M'), 'grand-père');
    });
    await t('💶 centimes, 40 € partagés entre 3 (13,34 + 13,33 + 13,33), totaux par année, CSV « ; » et virgule décimale', () => {
        assert.equal(K.cents('42,50'), 4250); assert.equal(K.cents('1 635,5 €'), 163550); assert.equal(K.cents('abc'), null);
        assert.deepEqual(K.split(4000, 3), [1334, 1333, 1333]); assert.equal(K.euro(163500), '1 635,00 €');
        const rows = [{ pet_id: 1, iso: '2026-03-02', date: '02/03/2026', category: 'veto', amount_cents: 8500, note: 'Vaccin', health_id: 9 }, { pet_id: 1, iso: '2025-06-01', date: '01/06/2025', category: 'food', amount_cents: 1250, note: 'Foin; "bio"' }];
        const T = K.totals(rows, '2026'); assert.equal(T.total, 8500); assert.equal(K.totals(rows).byYear['2025'], 1250);
        const csv = K.expensesCSV(rows, () => 'Belle', c => (c === 'veto' ? 'Vétérinaire' : 'Nourriture'), r => (r.health_id ? 'Vaccin' : ''));
        const lines = csv.replace(/^﻿/, '').trim().split(/\r?\n/);
        assert.equal(lines[0], 'date;animal;catégorie;montant;note;soin lié');
        assert.match(lines[1], /^2026-03-02;Belle;Vétérinaire;85,00;Vaccin;Vaccin$/);
        assert.match(lines[2], /;12,50;"Foin; ""bio"""/);
    });
    await t('🐝 couleur de la reine d’après le dernier chiffre de l’année (2025 bleu, 2026 blanc, 2022 jaune)', () => {
        assert.equal(K.queenColor(2025).label, 'bleu'); assert.equal(K.queenColor(2026).label, 'blanc'); assert.equal(K.queenColor(2022).label, 'jaune'); assert.equal(K.queenColor(2023).label, 'rouge'); assert.equal(K.queenColor(2024).label, 'vert');
    });
    await t('🌾 surface d’un dessin (≈ 1 ha), rotation : séjour trop long, prochaine parcelle conseillée (la plus reposée)', () => {
        const sq = [[45, 5], [45, 5.0012745], [45.0009, 5.0012745], [45.0009, 5]]; const ha = K.areaHa(sq);
        assert.ok(ha > .95 && ha < 1.05, String(ha)); assert.match(K.haText(ha), /ha$/);
        const parcels = [{ id: 1, name: 'La Combe', rotate_days: 21 }, { id: 2, name: 'Le Pré long', rotate_days: 21 }, { id: 3, name: 'Les Vergnes', rotate_days: 21 }];
        const moves = [{ id: 1, site_id: 2, group_id: 7, start_iso: '2026-09-01', end_iso: '2026-10-01' }, { id: 2, site_id: 3, group_id: 7, start_iso: '2026-10-01', end_iso: '2026-11-24' }, { id: 3, site_id: 1, group_id: 7, start_iso: '2026-11-24', end_iso: '' }];
        const R = K.rotation(parcels, moves, '2026-12-20');
        assert.equal(R.stays.length, 1); assert.equal(R.stays[0].days, 26); assert.equal(R.stays[0].late, true);
        assert.equal(R.next.parcel.name, 'Le Pré long');
    });
    await t('🥕 le texte « Alimentation » proposé en lignes à vérifier, total par jour, différences entre deux rations', () => {
        const l = K.convertText('Foin matin et soir, un peu d’orge, carottes le midi');
        assert.deepEqual(l.map(x => [x.food, x.qty, x.moment]), [['Foin', '?', 'matin'], ['Foin', '?', 'soir'], ['Orge', 'un peu', ''], ['Carottes', '?', 'midi']]);
        const a = [{ food: 'Foin', qty: '4', unit: 'kg', moment: 'matin' }, { food: 'Foin', qty: '4', unit: 'kg', moment: 'soir' }, { food: 'Orge', qty: '0,5', unit: 'kg', moment: 'matin' }];
        assert.equal(K.perDay(a).find(x => x.food === 'Foin').units.kg, 8);
        const b = [{ food: 'Foin', qty: '5', unit: 'kg', moment: 'matin' }, { food: 'Foin', qty: '4', unit: 'kg', moment: 'soir' }, { food: 'Carottes', qty: '1', unit: 'kg', moment: 'midi' }];
        const d = K.rationDiff(a, b).map(c => c.kind).sort(); assert.deepEqual(d, ['+', '-', '~']);
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-suivi-plus-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Col de la Bastide','Lozère','France',44.52,3.62),(2,'Estive de la Serre','Lozère','France',44.55,3.68)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const get = async (action, q = {}) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).json();
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body) => { const r = await post('suivi_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const pet = async data => { const r = await post('save_pet', { data, make_person: true }); assert.equal(r.status, 200, JSON.stringify(r.body)); return Number(r.body.result?.id ?? r.body.id); };
    const ids = {};
    try {
        await t('chevaux en famille (Belle et Tonnerre cousins germains), Perle, Ouragan, un mâle mort, une ruche', async () => {
            ids.gaillard = await pet({ name: 'Gaillard', species: 'cheval', sex: 'M' });
            ids.xeres = await pet({ name: 'Xérès', species: 'cheval', sex: 'M', sire_id: ids.gaillard });
            ids.ysee = await pet({ name: 'Ysée', species: 'cheval', sex: 'F', sire_id: ids.gaillard });
            ids.tonnerre = await pet({ name: 'Tonnerre', species: 'cheval', sex: 'M', sire_id: ids.xeres });
            ids.ouragan = await pet({ name: 'Ouragan', species: 'cheval', sex: 'M' });
            ids.vieux = await pet({ name: 'Vieux Bastien', species: 'cheval', sex: 'M', deceased: true, death_date: '2020' });
            ids.belle = await pet({ name: 'Belle', species: 'cheval', sex: 'F', dam_id: ids.ysee, breed: 'Mérens', food: 'Foin matin et soir, un peu d’orge, carottes le midi',
                events: [{ date: '02/05/2026', kind: 'saillie', text: 'avec Tonnerre', place: 'Haras de VALOMBRE', mate_id: ids.tonnerre, mate: 'Tonnerre' }] });
            ids.perle = await pet({ name: 'Perle', species: 'cheval', sex: 'F', events: [{ date: '10/06/2026', kind: 'saillie', mate_id: ids.ouragan, mate: 'Ouragan' }] });
            const b = await get('pet', { id: ids.belle });
            assert.equal(b.data.events[0].mate_id, ids.tonnerre, 'les champs de la saillie sont gardés');
            ids.ruche = (await w('create_animal', { name: 'Ruche DURAND 1', species: 'abeilles' })).id;
            assert.equal((await get('pet', { id: ids.ruche })).data.species, 'abeilles');
        });
        await t('🧬 plus_mating : ancêtres de la femelle et des mâles ; « tous les mâles » = mâles vivants de l’espèce seulement', async () => {
            const r = await get('suivi', { op: 'plus_mating', dam: ids.belle, sires: String(ids.tonnerre), all: 1 });
            assert.ok(r.ancestors[ids.gaillard] && r.ancestors[ids.tonnerre] && r.ancestors[ids.ysee]);
            const males = r.males.map(m => m.id);
            assert.ok(males.includes(ids.tonnerre) && males.includes(ids.ouragan)); assert.ok(!males.includes(ids.vieux), 'pas les morts'); assert.ok(!males.includes(ids.belle));
            assert.equal(K.mating(r.ancestors, ids.tonnerre, ids.belle, coi, 5).f, 0.03125);
            assert.equal(K.mating(r.ancestors, ids.ouragan, ids.belle, coi, 5).f, 0);
        });
        await t('💶 dépense partagée entre 3 (40 €), totaux de tous les animaux, puis supprimer et ↶ remettre', async () => {
            const r = await w('expense_save', { pet_ids: [ids.belle, ids.tonnerre, ids.ouragan], date: '12/11/2026', amount: '40', category: 'food', note: 'Foin de la Combe' });
            assert.equal(r.ids.length, 3); assert.ok(r.share_key);
            const all = await get('suivi', { op: 'plus_expenses' });
            assert.deepEqual(all.expenses.map(e => e.amount_cents).sort(), [1333, 1333, 1334]);
            assert.equal(all.pets[ids.belle].title, 'Belle');
            const one = all.expenses.find(e => e.pet_id === ids.ouragan);
            await w('plus_delete', { type: 'animal_expense', id: one.id });
            assert.equal((await get('suivi', { op: 'plus_animal', id: ids.ouragan })).expenses.length, 0);
            await w('plus_restore', { type: 'animal_expense', id: one.id });
            assert.equal((await get('suivi', { op: 'plus_animal', id: ids.ouragan })).expenses[0].amount_cents, one.amount_cents);
            const bad = await post('suivi_write', { op: 'expense_save', pet_id: ids.belle, date: '01/01/2026', amount: 'beaucoup' }); assert.equal(bad.status, 422);
        });
        await t('🩺 le coût d’un soin : une dépense liée (lue par la fiche de santé)', async () => {
            const h = await w('save_health', { pet_id: ids.belle, date: '03/03/2026', what_kind: 'vaccin', what_text: 'Vaccin grippe', state: '' });
            await w('expense_save', { pet_id: ids.belle, date: '03/03/2026', amount: '85,00', category: 'veto', note: 'Vaccin grippe', health_id: h.id });
            const det = await get('suivi', { op: 'animal', id: ids.belle });
            assert.equal(det.expenses.find(e => e.health_id === h.id).amount_cents, 8500);
        });
        await t('🐝 ruche : reine 2025 (bleue), une nouvelle reine termine l’ancienne, visite, récolte, essaim avec sa fiche de ruche', async () => {
            await w('hive_queen_save', { pet_id: ids.ruche, year: 2025, origin: 'élevée sur place', introduced: 'juin 2025' });
            await w('hive_visit_save', { pet_id: ids.ruche, date: '28/09/2026', brood: 'Compact', brood_frames: 6, reserves: 'Bonnes', reserves_kg: '18', mood: '😌 Calme', queen_seen: true });
            await w('hive_harvest_save', { pet_id: ids.ruche, date: '20/06/2026', kg: '12,4', season: 'printemps' });
            const sw = await w('hive_swarm_save', { pet_id: ids.ruche, date: '15/05/2026', child_name: 'Ruche DURAND 2', create_child: true });
            assert.ok(sw.child_id); assert.equal((await get('pet', { id: sw.child_id })).data.species, 'abeilles');
            let info = await get('suivi', { op: 'plus_animal', id: ids.ruche });
            assert.equal(info.queens.length, 1); assert.equal(info.visits[0].queen_seen, true); assert.equal(info.harvests[0].kg, 12.4); assert.equal(info.swarms[0].child, 'Ruche DURAND 2');
            await w('hive_queen_save', { pet_id: ids.ruche, year: 2026 });
            info = await get('suivi', { op: 'plus_animal', id: ids.ruche });
            assert.equal(info.queens.filter(q => !q.ended).length, 1); assert.equal(info.queens.find(q => q.year === 2025).end_reason, 'remplacée');
            const none = await post('suivi_write', { op: 'hive_harvest_save', pet_id: ids.ruche, date: '01/07/2026', kg: '' }); assert.equal(none.status, 422);
        });
        await t('🌾 parcelles dessinées (centre, surface), changer de parcelle (le séjour d’avant se ferme) puis ↶ Annuler, estive avec étapes', async () => {
            const sq = [[44.5, 3.6], [44.5, 3.6025], [44.5018, 3.6025], [44.5018, 3.6]];
            ids.combe = (await w('parcel_save', { name: 'La Combe', outline: sq, area_ha: K.areaHa(sq), rotate_days: 21 })).id;
            ids.pre = (await w('parcel_save', { name: 'Le Pré long', outline: sq.map(([a, b]) => [a + .003, b]), rotate_days: 28 })).id;
            ids.troupeau = (await w('save_group', { name: 'Troupeau LACOMBE', kind: 'troupeau' })).id;
            await w('move_save', { site_id: ids.pre, group_id: ids.troupeau, date: '01/10/2026' });
            const m2 = await w('move_save', { site_id: ids.combe, group_id: ids.troupeau, date: '24/11/2026' });
            assert.equal(m2.closed.length, 1);
            let D = await get('suivi', { op: 'plus_pastures' });
            const combe = D.parcels.find(p => p.id === ids.combe);
            assert.ok(Math.abs(combe.lat - 44.5009) < 1e-3 && combe.outline.length === 4); assert.equal(combe.rotate_days, 21); assert.ok(combe.area_ha > 3 && combe.area_ha < 4.5, String(combe.area_ha));
            assert.equal(D.moves.filter(m => !m.end_iso).length, 1);
            await w('move_undo', { id: m2.id, closed: m2.closed });
            D = await get('suivi', { op: 'plus_pastures' }); assert.equal(D.moves.length, 1); assert.equal(D.moves[0].end_iso, '');
            await w('move_save', { site_id: ids.combe, group_id: ids.troupeau, date: '24/11/2026' });
            await w('trans_save', { name: 'Estive de la Serre', up_date: '14/06/2026', down_date: '20/09/2026', group_id: ids.troupeau, heads: 140, same_back: true, steps: [{ name: 'Col de la Bastide', time: '11:00', place_id: 1 }, { name: 'Estive de la Serre', time: '17:30', place_id: 2 }] });
            D = await get('suivi', { op: 'plus_pastures' });
            assert.equal(D.transhumances[0].steps.length, 2); assert.equal(D.transhumances[0].steps[0].lat, 44.52); assert.equal(D.groups.find(g => g.id === ids.troupeau).name, 'Troupeau LACOMBE');
        });
        await t('🥕 rations datées (deux versions), 🔔 rappels dans ⏰ Rappels (créé, déplacé, effacé)', async () => {
            await w('ration_save', { pet_id: ids.perle, date: '01/09/2026', lines: [{ food: 'Foin', qty: '4', unit: 'kg', moment: 'matin' }, { food: 'Foin', qty: '4', unit: 'kg', moment: 'soir' }], from_text: true });
            await w('ration_save', { pet_id: ids.perle, date: '15/11/2026', label: 'Rentrée à l’écurie', lines: [{ food: 'Foin', qty: '5', unit: 'kg', moment: 'matin' }, { food: 'Orge', qty: '0,5', unit: 'kg', moment: 'soir' }] });
            const info = await get('suivi', { op: 'plus_animal', id: ids.perle });
            assert.equal(info.rations.length, 2); assert.equal(info.rations[0].from_text, true); assert.equal(info.rations[1].lines[1].qty, '0,5');
            const key = `birth:${ids.perle}:20260610`;
            const r1 = await w('remind_set', { key, due: '2027-04-17', title: '🐣 Naissance attendue : Perle', notes: 'x' });
            const r2 = await w('remind_set', { key, due: '2027-04-20', title: '🐣 Naissance attendue : Perle' }); assert.equal(r1.reminder_id, r2.reminder_id, 'déplacé, pas doublé');
            assert.equal((await get('suivi', { op: 'plus_animal', id: ids.perle })).reminders[key].due, '2027-04-20');
            await w('remind_clear', { key });
            assert.equal((await get('suivi', { op: 'plus_animal', id: ids.perle })).reminders[key], undefined);
            const bad = await post('suivi_write', { op: 'remind_set', key: 'x', due: '2027-01-01' }); assert.equal(bad.status, 422);
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        const browser = await chromium.launch();
        const errors = [];
        const shot = async (p, name, full = false) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name), fullPage: full }); } };
        const noScroll = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'défilement de côté');
        const open = async (vp, dark = false) => {
            const ctx = await browser.newContext({ viewport: vp, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
            const p = await ctx.newPage();
            await p.clock.setFixedTime(new Date('2026-12-15T12:00:00')); // la date de la maquette : Belle au jour 227 sur 340
            p.on('pageerror', e => errors.push('pageerror ' + e.message));
            p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
            await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.suiviPlus?.openMating && window.LCNDA_EXT?.openPet);
            if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); }); await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.suiviPlus?.openMating); }
            return { ctx, p };
        };
        const fiche = async (p, id) => { await p.evaluate(i => window.LCNDA_EXT.openPet(i), id); await p.waitForSelector('[data-pblock="animal"]', { timeout: 10000 }); await p.waitForTimeout(400); };
        const reveal = async (p, key, sel) => { await p.locator(`[data-pblock="${key}"]`).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForSelector(`[data-pblock="${key}"] ${sel}`, { timeout: 10000 }); };
        // enregistrer, puis attendre la fiche redessinée (une machine chargée met plus d'une demi-seconde : on défilait dans l'ancienne)
        const submit = async p => {
            await p.evaluate(() => document.querySelector('#workspace > .person-page')?.setAttribute('data-avant', '1'));
            await p.click('dialog[open] button[type=submit]');
            await p.waitForFunction(() => document.querySelector('#workspace > .person-page:not([data-avant])'), null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(500);
        };
        const undoLast = p => p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [data-undo], .ui-toast button')].filter(x => /Annuler/.test(x.textContent)).at(-1); b?.click(); return !!b; });
        const widget = (p, type) => p.evaluate(tp => { const ws = document.querySelector('#workspace'); const box = document.createElement('div'); box.className = 'dashboard-grid sp-test'; box.innerHTML = window.LCNDA_EXT.dashboard[tp].render(0, { id: 'w-' + tp, config: {} }, 'span-12'); ws.prepend(box); }, type);
        try {
            for (const [name, vp, dark] of [['1440', { width: 1440, height: 950 }, false], ['390', { width: 390, height: 844 }, false], ['sombre', { width: 1440, height: 950 }, true]]) {
                const { ctx, p } = await open(vp, dark);
                const mare = name === '1440' ? ids.belle : ids.perle;
                await t(`[${name}] 🐣 bloc « Naissance attendue » en haut de la fiche de la mère : date, frise, rappel posé dans ⏰ Rappels`, async () => {
                    await fiche(p, mare);
                    await p.waitForSelector('[data-pblock="animal_birth"] .sp-frise', { timeout: 10000 });
                    const first = await p.$$eval('[data-pblock]', x => x.map(e => e.dataset.pblock).filter(k => k !== 'identity')[0]);
                    assert.equal(first, 'animal_birth', 'le bloc est le premier');
                    const txt = await p.textContent('[data-pblock="animal_birth"]');
                    if (mare === ids.belle) { assert.match(txt, /7 avril 2027/); assert.match(txt, /jour 227 sur 340/); assert.match(txt, /18 mars/); assert.match(txt, /4 mars 2027/); }
                    else assert.match(txt, /mai 2027/);
                    await p.waitForFunction(i => fetch(`api.php?action=suivi&op=plus_animal&id=${i}`).then(r => r.json()).then(j => Object.keys(j.reminders || {}).some(k => k.startsWith('birth:'))), mare, { timeout: 8000 });
                    if (name !== '1440') await noScroll(p);
                    await shot(p, `naissance-${name}.png`);
                });
                await t(`[${name}] 📅 la note « naissance prévue » sous la saillie (Sa vie)`, async () => {
                    await reveal(p, 'animal_life', '.sp-note');
                    assert.match(await p.textContent('[data-pblock="animal_life"] .sp-note'), /naissance prévue/);
                });
                await t(`[${name}] 🧬 simuler un accouplement : bouton du pedigree, « ＋ Tous les mâles », jauge, pedigree du futur petit en orange`, async () => {
                    await reveal(p, 'animal_parents', '[data-spl-mating]');
                    await p.click('[data-pblock="animal_parents"] [data-spl-mating]');
                    await p.waitForSelector('dialog[open] [data-spl-allmales]');
                    await p.click('dialog[open] [data-spl-allmales]');
                    await p.waitForSelector('dialog[open] .sp-mcard', { timeout: 8000 });
                    const cards = await p.$$eval('dialog[open] .sp-mcard', x => x.map(e => e.textContent));
                    assert.ok(cards.length >= 3, cards.join(' | ')); assert.ok(!cards.some(c => /Vieux Bastien/.test(c)), 'pas les morts');
                    if (mare === ids.belle) {
                        const ton = cards.find(c => /Tonnerre/.test(c)); assert.match(ton, /3,125\s%/); assert.match(ton, /moyen/); assert.match(ton, /Gaillard/);
                        await p.click('dialog[open] .sp-mcard:has-text("Tonnerre")'); await p.waitForTimeout(400);
                        assert.ok(await p.$('dialog[open] .sp-svgbox svg rect[stroke="#e8590c"]'), 'le chemin en orange');
                        assert.ok(await p.$('dialog[open] .sp-gauge i'));
                        assert.ok(await p.$('dialog[open] [data-spl-mnote]'), '« 💞 Noter une saillie avec Tonnerre »');
                    }
                    if (name !== '1440') await noScroll(p);
                    await shot(p, `accouplement-${name}.png`);
                    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
                });
                await t(`[${name}] 💶 bloc Dépenses de la fiche${name === '1440' ? ' : ＋ Dépense, 🗑 puis ↶ Annuler' : ''}`, async () => {
                    if (name === '390') { await p.evaluate(i => window.LCNDA_EXT.openPet(i, '', 'health'), mare); await p.waitForTimeout(800); } // sur téléphone : la partie 🩺 Santé de la fiche
                    await reveal(p, 'animal_expenses', '.sp-exp');
                    if (name === '1440') {
                        const n0 = await p.$$eval('[data-pblock="animal_expenses"] .sp-exp-row', x => x.length);
                        assert.ok(n0 >= 2, String(n0));
                        await p.click('[data-pblock="animal_expenses"] [data-spl-exp-new]'); await p.waitForSelector('dialog[open] input[name=amount]');
                        await p.fill('dialog[open] input[name=amount]', '12,5'); await p.click('dialog[open] [data-spl-cats] [data-v="gear"]'); await p.fill('dialog[open] input[name=note]', 'Licol');
                        await submit(p); await reveal(p, 'animal_expenses', '.sp-exp-row:has-text("Licol")');
                        assert.match(await p.textContent('[data-pblock="animal_expenses"]'), /12,50\s€/);
                        await p.click('[data-pblock="animal_expenses"] .sp-exp-row:has-text("Licol") [data-spl-exp-del]');
                        await p.waitForFunction(() => !document.querySelector('[data-pblock="animal_expenses"] .sp-exp-row') || ![...document.querySelectorAll('[data-pblock="animal_expenses"] .sp-exp-row')].some(r => /Licol/.test(r.textContent)), null, { timeout: 8000 });
                        assert.ok(await undoLast(p), 'le bouton ↶ Annuler');
                        await reveal(p, 'animal_expenses', '.sp-exp-row:has-text("Licol")');
                    }
                    if (name !== '1440') await noScroll(p);
                });
                if (name === '1440') {
                    await t('[1440] 🩺 la case « 💶 Coût » du soin : préremplie avec la dépense liée, modifiée', async () => {
                        await p.evaluate(() => { const det = null; void det; });
                        const hid = (await (await fetch(`${base}api.php?action=suivi&op=animal&id=${ids.belle}`, { headers: { Cookie: cookie } })).json()).health[0].id;
                        await p.evaluate(([i, h]) => fetch(`api.php?action=suivi&op=animal&id=${i}`).then(r => r.json()).then(det => window.LCNDA_EXT.suivi.openHealth({ petId: i, h: det.health.find(x => x.id === h) })), [ids.belle, hid]);
                        await p.waitForSelector('dialog[open] input[name=sp_cost]');
                        await p.waitForFunction(() => document.querySelector('dialog[open] input[name=sp_cost]').value === '85,00', null, { timeout: 5000 });
                        await p.fill('dialog[open] input[name=sp_cost]', '90'); await submit(p); await p.waitForTimeout(500);
                        const det = await get('suivi', { op: 'animal', id: ids.belle });
                        assert.equal(det.expenses.filter(e => e.health_id === hid).length, 1); assert.equal(det.expenses.find(e => e.health_id === hid).amount_cents, 9000);
                    });
                    await t('[1440] 🥕 convertir le texte « Alimentation » en ration (lignes à vérifier), retirer une ligne puis ↶ Annuler', async () => {
                        await fiche(p, ids.belle);
                        await reveal(p, 'animal_health', '[data-spl-convert]');
                        assert.match(await p.textContent('[data-pblock="animal_health"]'), /Foin matin et soir/, 'le texte d’avant reste');
                        await p.click('[data-pblock="animal_health"] [data-spl-convert]'); await p.waitForSelector('dialog[open] [data-spl-rrow]');
                        assert.equal(await p.$$eval('dialog[open] [data-spl-rrow]', x => x.length), 4);
                        assert.equal(await p.$$eval('dialog[open] input.is-ask', x => x.length), 3, 'les « ? » à compléter');
                        // la même fenêtre sur un écran de téléphone : l'aliment sur toute la largeur, chaque case assez large pour y écrire
                        const avant = p.viewportSize(); await p.setViewportSize({ width: 390, height: 844 });
                        const cases = await p.$eval('dialog[open] [data-spl-rrow]', r => Object.fromEntries([...r.children].map(c => [c.dataset.k || 'x', Math.round(c.getBoundingClientRect().width)])));
                        await p.setViewportSize(avant);
                        assert.ok(cases.food >= 220 && cases.qty >= 60 && cases.unit >= 45 && cases.moment >= 60, 'ration à 390 px : ' + JSON.stringify(cases));
                        await p.fill('dialog[open] [data-spl-rrow]:nth-child(1) [data-k=qty]', '4'); await p.fill('dialog[open] [data-spl-rrow]:nth-child(2) [data-k=qty]', '4');
                        await submit(p);
                        await reveal(p, 'animal_health', '.sp-rline');
                        assert.equal(await p.$$eval('[data-pblock="animal_health"] .sp-rline', x => x.length), 4);
                        assert.match(await p.textContent('[data-pblock="animal_health"] .sp-ration'), /Par jour : 8 kg foin/);
                        await p.click('[data-pblock="animal_health"] .sp-rline:nth-child(4) [data-spl-rdel]');
                        await p.waitForFunction(() => document.querySelectorAll('[data-pblock="animal_health"] .sp-rline').length === 3, null, { timeout: 8000 });
                        assert.ok(await undoLast(p));
                        await p.waitForFunction(() => document.querySelectorAll('[data-pblock="animal_health"] .sp-rline').length === 4, null, { timeout: 8000 });
                    });
                    await t('[1440] 🐾 « Elle a mis bas… » : la mise bas reliée à la saillie, le bloc 🐣 s’en va, l’écart s’affiche', async () => {
                        await fiche(p, ids.belle);
                        await p.click('[data-pblock="animal_birth"] [data-spl-born]'); await p.waitForSelector('dialog[open] input[name=n]');
                        await p.fill('dialog[open] input[name=date]', '04/04/2027'); await p.fill('dialog[open] input[name=n]', '1');
                        await p.locator('dialog[open] input[name=kid]').uncheck({ force: true });
                        await submit(p);
                        await p.waitForFunction(() => !document.querySelector('[data-pblock="animal_birth"]'), null, { timeout: 8000 });
                        const b = await get('pet', { id: ids.belle });
                        assert.equal(b.data.events.find(e => e.kind === 'saillie').outcome, 'born');
                        const mb = b.data.events.find(e => /mise bas/.test(e.kind)); assert.equal(mb.birth_ref, '2026-05-02'); assert.equal(mb.litter_n, '1');
                        await reveal(p, 'animal_life', '.sp-note.is-ok'); assert.match(await p.textContent('[data-pblock="animal_life"] .sp-note.is-ok'), /3 jours plus tôt/);
                        const info = await get('suivi', { op: 'plus_animal', id: ids.belle }); assert.equal(Object.keys(info.reminders).length, 0, 'le rappel est effacé');
                    });
                    await t('[1440] 🐝 la ruche : bloc 🐝 Ruche à la place des marques, reine bleue, ＋ Visite', async () => {
                        await fiche(p, ids.ruche);
                        assert.equal(await p.$('[data-pblock="animal_marks"]'), null);
                        await reveal(p, 'animal_hive', '.sp-hive');
                        assert.match(await p.textContent('[data-pblock="animal_hive"]'), /Née en 2026/);
                        await p.click('[data-pblock="animal_hive"] [data-spl-visit]'); await p.waitForSelector('dialog[open] [data-spl-seg="brood"]');
                        await p.click('dialog[open] [data-spl-seg="brood"] [data-v="Compact"]'); await p.click('dialog[open] [data-spl-seg="reserves"] [data-v="Moyennes"]');
                        await submit(p);
                        await p.waitForFunction(() => document.querySelectorAll('[data-pblock="animal_hive"] .sp-visit').length === 2, null, { timeout: 8000 });
                        await shot(p, 'ruche-1440.png', true);
                    });
                    await t('[1440] ⚙️ Réglages des animaux : durées de gestation (Jument 340 j), réglage gardé', async () => {
                        await p.evaluate(() => { window.LCNDA_APP.state.maintenancePanel = 'pet_prefs'; window.LCNDA_EXT.maintenance.pet_prefs(window.LCNDA_APP.state.workspaceToken); });
                        await p.waitForSelector('[data-spl-settings] [data-spl-g="jument"] [data-gm]', { timeout: 8000 });
                        assert.equal(await p.inputValue('[data-spl-g="jument"] [data-gm]'), '340');
                        await p.fill('[data-spl-g="jument"] [data-gm]', '335'); await p.dispatchEvent('[data-spl-g="jument"] [data-gm]', 'change');
                        assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-suivi-plus')).gest.jument.mean), 335);
                        await p.evaluate(() => localStorage.removeItem('genealogie-suivi-plus'));
                    });
                }
                await t(`[${name}] 🌾 et 💶 blocs du Suivi : tableau des dépenses, carte hors ligne des parcelles, rotation, estive, frise${name === '1440' ? ', dessiner une parcelle' : ''}`, async () => {
                    await p.evaluate(() => window.LCNDA_APP.setModule('suivi')); await p.waitForTimeout(1200);
                    await widget(p, 'sv_pastures'); await widget(p, 'sv_expenses');
                    await p.waitForSelector('.sp-test .sp-past .sv-map', { timeout: 10000 }); await p.waitForSelector('.sp-test .sp-exp-table', { timeout: 10000 });
                    const tiles = await p.$$eval('.sp-test .sv-map-tiles img', x => x.map(i => i.getAttribute('src')));
                    assert.ok(tiles.every(s => !/^https?:/.test(s)), 'aucune tuile en ligne : ' + tiles.slice(0, 2).join(' '));
                    const txt = await p.textContent('.sp-test .sp-past');
                    assert.match(txt, /La Combe/); assert.match(txt, /Troupeau LACOMBE/); assert.match(txt, /Estive/); assert.match(txt, /Col de la Bastide/);
                    assert.ok(await p.$('.sp-test [data-spl-occ] svg rect'), 'la frise d’occupation');
                    assert.match(await p.textContent('.sp-test .sp-exp-table'), /Belle/);
                    if (name === '1440') {
                        await p.click('.sp-test [data-spl-draw]');
                        const box = await (await p.$('.sp-test .sv-map')).boundingBox();
                        for (const [dx, dy] of [[.3, .3], [.6, .3], [.6, .6], [.3, .6]]) { await p.mouse.click(box.x + box.width * dx, box.y + box.height * dy); await p.waitForTimeout(120); }
                        assert.match(await p.textContent('.sp-test [data-spl-drawbar]'), /4 points/);
                        await p.click('.sp-test [data-spl-drawok]'); await p.waitForSelector('dialog[open] input[name=area]');
                        assert.notEqual(await p.inputValue('dialog[open] input[name=area]'), '', 'surface calculée');
                        await p.fill('dialog[open] input[name=name]', 'Les Vergnes'); await submit(p);
                        await p.waitForFunction(() => /Les Vergnes/.test(document.querySelector('.sp-test .sp-parcels')?.textContent || ''), null, { timeout: 8000 });
                    }
                    if (name === '390') { await noScroll(p); assert.equal(await p.$eval('.sp-test .sp-exp-table thead', e => getComputedStyle(e).display), 'none', 'sur téléphone : une liste, pas un tableau'); }
                    await shot(p, `suivi-blocs-${name}.png`, true);
                });
                if (name === '1440') {
                    // 📐 chaque visuel part dans l'atelier de mise en page : une page avec le titre, l'image du visuel (cadre), la légende — tout modifiable
                    const inWorkshop = async (title) => {
                        await p.waitForSelector('.ly-top', { timeout: 15000 });
                        await p.waitForFunction(() => window.LCNDA_EXT.layoutInternals?.doc?.pages?.length, null, { timeout: 10000 });
                        const d = await p.evaluate(() => { const doc = window.LCNDA_EXT.layoutInternals.doc; const items = doc.pages[0].items; return { title: doc.title, img: items.filter(i => /^data:image\/png/.test(i.src || '')).length, text: items.filter(i => /ps-chapter/.test(i.html || '')).map(i => i.html).join(' ') }; });
                        assert.match(d.title, title); assert.equal(d.img, 1, 'le visuel est dans un cadre de la page'); assert.match(d.text, title, 'le titre est un texte modifiable');
                        // on referme l'atelier (sans rien enregistrer) pour revenir aux fiches
                        await p.evaluate(() => document.querySelector('dialog.ly-editor [data-ly-cmd="close"]')?.click()); await p.waitForTimeout(400);
                        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(dl => dl.close())); await p.waitForTimeout(200);
                    };
                    await t('[1440] 📐 « Améliorer dans l’atelier de mise en page » : la frise d’occupation des parcelles', async () => {
                        await p.click('.sp-test [data-spl-layout="occ"]'); await inWorkshop(/Qui était où, en 2026/);
                    });
                    await t('[1440] 📐 la fiche de ration et le graphique des récoltes de miel partent aussi dans l’atelier', async () => {
                        await fiche(p, ids.belle); await reveal(p, 'animal_health', '[data-spl-layout^="ration-"]');
                        await p.click('[data-pblock="animal_health"] [data-spl-layout^="ration-"]'); await inWorkshop(/Ration · depuis le/);
                        await fiche(p, ids.ruche); await reveal(p, 'animal_hive', '[data-spl-layout^="harvest-"]');
                        await p.click('[data-pblock="animal_hive"] [data-spl-layout^="harvest-"]'); await inWorkshop(/Récoltes de Ruche DURAND 1/);
                    });
                    await t('[1440] 📐 le simulateur d’accouplement (pedigree du futur petit) part dans l’atelier', async () => {
                        await fiche(p, ids.belle); await reveal(p, 'animal_parents', '[data-spl-mating]');
                        await p.click('[data-pblock="animal_parents"] [data-spl-mating]'); await p.click('dialog[open] [data-spl-allmales]');
                        await p.waitForSelector('dialog[open] .sp-mcard'); await p.click('dialog[open] .sp-mcard:has-text("Tonnerre")'); await p.waitForTimeout(300);
                        await p.click('dialog[open] [data-spl-layout="mating"]'); await inWorkshop(/Tonnerre × Belle/);
                    });
                }
                await ctx.close();
            }
            await t('mode consultation : fiche de la mère et blocs sans aucun POST, sans bouton pour modifier ; écriture refusée (423)', async () => {
                const r = await post('kiosk_enter', { password: 'secret1' }); assert.equal(r.status, 200, JSON.stringify(r.body));
                const { ctx, p } = await open({ width: 1280, height: 900 });
                const posts = []; p.on('request', q => { if (q.method() !== 'GET' && !/save_settings|kiosk/.test(q.url())) posts.push(q.url()); });
                await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 8000 });
                await fiche(p, ids.perle);
                await p.waitForSelector('[data-pblock="animal_birth"] .sp-frise');
                assert.equal(await p.$('[data-spl-born], [data-spl-nolitter]'), null);
                await reveal(p, 'animal_expenses', '.sp-exp'); assert.equal(await p.$('[data-spl-exp-new], [data-spl-exp-del]'), null);
                await p.waitForTimeout(500);
                assert.deepEqual(posts, []);
                const w2 = await post('suivi_write', { op: 'expense_save', pet_id: ids.perle, date: '01/01/2026', amount: '3' }); assert.equal(w2.status, 423);
                await ctx.close();
            });
            await t('aucune erreur JavaScript', async () => { assert.deepEqual(errors, []); });
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})();
function finish() {
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTout est bon.');
}
