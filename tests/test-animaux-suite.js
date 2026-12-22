'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🐾 Animaux, la suite (maquette validée docs/design/animaux-suite.html, 19 idées ; assets/js/app-suivi-plus3-core.js,
 * assets/js/heritage-suivi-plus3.js, lib/suivi_plus3.php) :   node tests/test-animaux-suite.js
 *  0. le moteur seul (Node) : 🌡 début des symptômes, 🎯 « encore 1,2 kg à perdre » (aucun chiffre proposé), 🧻 « 3 fois plus que
 *     d'habitude », 💊 péremption, 🛡 « Reste 640 € de plafond », 🗂 papiers par espèce (lien Légifrance seulement pour chien et chat),
 *     💶 budget des 12 mois, 👨‍👩‍👧 chacun son tour, 🏃 charge de la semaine, 🏅 courbe d'un concours, 📖 récit, 🗺 lieux dans l'ordre,
 *     📸 une photo par an, 🐶 dossier sans la nouvelle famille, 🩺 visite ;
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table sp3_, journal inchangé) ; chaque idée enregistrée puis relue ;
 *     rappels (pharmacie un mois avant, visite) ; 🧑‍⚕️ le vétérinaire écrit à la main repris SANS effacer l'ancien champ, puis ↶ ;
 *     🔒 la nouvelle famille d'un petit absente du dossier, de l'export JSON, du journal ; professionnels et prénoms jamais
 *     dans le partage du suivi ni les colis ; mode consultation : rien de privé, écriture refusée (423) ;
 *  2. le navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les 4 blocs de la fiche, symptômes en deux clics,
 *     bande du poids visé sur la courbe, papiers (Légifrance « à vérifier »), 🐶 sur la portée, 🏠 Maison ▾ (pharmacie, carnet,
 *     qui fait quoi, budget), récit, carte, dernière demeure repliée, rien qui dépasse à 390 px, consultation sans POST, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const K = require('../assets/js/app-suivi-plus3-core.js');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); } console.log('\nTout est bon.'); };
const ADOPTER = 'Famille VALOMBRE-NOUVELLE';
const PRO = 'Clinique DURAND-PRIVEE';

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('🌡 symptômes : « depuis le 18 » (écart de 2 jours toléré), rien en cours si le dernier jour est normal', () => {
        const rows = [{ iso: '2026-12-10', data: { cough: 'lot' } }, { iso: '2026-12-18', data: { appetite: 'less' } }, { iso: '2026-12-20', data: { vomit: '1' } }, { iso: '2026-12-21', data: { stool: 'diarrhea' } }];
        const o = K.symptomOnset(rows, '2026-12-22'); assert.equal(o.start, '2026-12-18'); assert.equal(o.days, 5); assert.equal(o.score, 2);
        assert.equal(K.symptomOnset([...rows, { iso: '2026-12-22', data: {} }], '2026-12-22').start, null);
        assert.equal(K.symptomSeries(rows, '2026-12-22', 30).length, 30);
        assert.equal(K.symptomScore({ appetite: 'none', energy: 'down' }), 4);
    });
    await t('🎯 poids cible : « Encore 1,2 kg à perdre », atteint dans la marge ; le moteur ne propose aucun chiffre', () => {
        assert.equal(K.targetText(K.targetGap(13200, 12000)), 'Encore 1,2 kg à perdre');
        assert.equal(K.targetText(K.targetGap(4100, 4500)), 'Encore 400 g à prendre');
        assert.equal(K.targetGap(12100, 12000, 2).dir, 'ok');
        assert.equal(K.targetGap(12100, null), null, 'sans poids visé, rien');
        assert.ok(!Object.keys(K).some(k => /suggest|ideal|propos/i.test(k)), 'aucune fonction de proposition');
        const b = K.growthBand([{ g: 10000 }, { g: 20000 }], K.targetBand(12000, 2)); assert.ok(b.y > 0 && b.h > 0);
    });
    await t('🧻 litière : « 3 fois plus que d’habitude » sur les 3 derniers jours, accidents comptés', () => {
        const rows = []; for (let i = 3; i < 20; i++) rows.push({ iso: K.addDays('2026-12-22', -i), data: { type: 'change', qty: 2 } });
        for (let i = 0; i < 3; i++) rows.push({ iso: K.addDays('2026-12-22', -i), data: { type: 'change', qty: 6 } });
        rows.push({ iso: '2026-12-21', data: { type: 'accident', qty: 1 } });
        const a = K.litterAlert(rows, '2026-12-22'); assert.equal(a.times, 3); assert.equal(a.alert, true); assert.equal(a.accidents, 1);
        assert.equal(K.litterAlert(rows.slice(0, 17), '2026-12-22').alert, false);
        assert.ok(K.SHOW_LITTER('chat') && !K.SHOW_LITTER('cheval'));
    });
    await t('💊 péremption : périmé, bientôt (30 jours), bon, sans date', () => {
        assert.equal(K.pharmaState({ expiry: '2026-12-01' }, '2026-12-22'), 'expired');
        assert.equal(K.pharmaState({ expiry: '2027-01-10' }, '2026-12-22'), 'soon');
        assert.equal(K.pharmaState({ expiry: '2027-06-10' }, '2026-12-22'), 'ok');
        assert.equal(K.pharmaState({}, '2026-12-22'), 'none');
    });
    await t('🛡 assurance : plafond 1 000 €, franchise 50 €, 80 % ; une demande payée 120 €, une envoyée de 300 € → « Reste 640 € »', () => {
        const y = K.insuranceYear({ ceiling_cents: 100000, rate: 80, deductible_cents: 5000, start: '2026-03-01' }, [{ iso: '2026-04-02', data: { amount_cents: 20000, state: 'paid', paid_cents: 12000 } }, { iso: '2026-06-02', data: { amount_cents: 30000, state: 'sent' } }, { iso: '2025-06-02', data: { amount_cents: 99999, state: 'sent' } }], '2026-12-22');
        assert.deepEqual([y.from, y.to, y.claims, y.paid, y.pending, y.left], ['2026-03-01', '2027-02-28', 2, 12000, 24000, 64000]);
        assert.equal(K.euroInt(y.left), '640 €');
    });
    await t('🗂 papiers : le certificat d’engagement et de connaissance (lien Légifrance) pour chien et chat seulement ; le livret pour le cheval', () => {
        const dog = K.papersFor('chien').map(p => p[0]), horse = K.papersFor('cheval').map(p => p[0]);
        assert.ok(dog.includes('ccec') && !horse.includes('ccec') && horse.includes('horsedoc'));
        assert.match(K.PAPERS.find(p => p[0] === 'ccec')[3], /^https:\/\/www\.legifrance\.gouv\.fr\//);
        assert.equal(K.PAPERS.filter(p => p[3]).length, 1, 'un seul lien, vers le texte officiel');
    });
    await t('💶 budget : l’habituel (moyenne, hors vétérinaire), un vaccin prévu en mars au prix moyen d’un soin, la cotisation', () => {
        const f = K.budgetForecast({ expenses: [{ pet_id: 1, iso: '2026-06-01', category: 'food', amount_cents: 12000 }, { pet_id: 1, iso: '2026-07-01', category: 'veto', amount_cents: 6000 }, { pet_id: 2, iso: '2026-07-01', category: 'food', amount_cents: 99900 }],
            planned: [{ kind: 'vac', pet_id: 1, iso: '2027-03-10', title: 'Rappel rage' }], insurance: [{ pet_id: 1, premium_cents: 1500 }] }, '2026-12-22', { petId: 1 });
        assert.equal(f.months.length, 12); assert.equal(f.months[0].ym, '2026-12'); assert.equal(f.months[0].habit, 1000); assert.equal(f.months[0].insurance, 1500);
        const mar = f.months.find(m => m.ym === '2027-03'); assert.equal(mar.planned[0].cents, 6000); assert.equal(mar.total, 1000 + 1500 + 6000);
    });
    await t('👨‍👩‍👧 qui fait quoi : chacun son tour une semaine, un jour chacun, toujours la même', () => {
        const wk = { mode: 'week', people: ['Léa', 'Hugo'] };
        assert.notEqual(K.choreWho(wk, '2026-12-22'), K.choreWho(wk, '2026-12-29')); assert.equal(K.choreWho(wk, '2026-12-22'), K.choreWho(wk, '2026-12-27'));
        assert.deepEqual(K.weekDays('2026-12-24').map(d => K.choreWho({ mode: 'day', people: ['A', 'B', 'C'] }, d)), ['A', 'B', 'C', 'A', 'B', 'C', 'A']);
        assert.equal(K.choreWho({ mode: 'same', people: ['Léa', 'Hugo'] }, '2026-12-29'), 'Léa');
    });
    await t('🏃 charge : minutes × intensité par semaine, jours de repos de la semaine en cours', () => {
        const L = K.trainingLoad([{ iso: '2026-12-21', data: { minutes: 40, intensity: 3 } }, { iso: '2026-12-22', data: { minutes: 20, intensity: 5 } }, { iso: '2026-12-15', data: { minutes: 60, intensity: 2 } }], '2026-12-22', 8);
        assert.deepEqual([L.thisWeek.sessions, L.thisWeek.minutes, L.thisWeek.load, L.restDays], [2, 60, 220, 0]); assert.equal(L.weeks[6].load, 120);
    });
    await t('🏅 concours : la courbe d’une colonne, dans l’ordre des dates, une discipline à la fois', () => {
        const s = K.contestSeries([{ iso: '2026-06-01', data: { discipline: 'agility', time: 41.2 } }, { iso: '2026-03-01', data: { discipline: 'agility', time: '44,5' } }, { iso: '2026-04-01', data: { discipline: 'obeissance', score: 280 } }], 'time', 'agility');
        assert.deepEqual(s.map(p => p.v), [44.5, 41.2]); assert.ok(K.DISCIPLINES.agility[1].includes('faults'));
    });
    await t('📖 récit : naissance d’abord, puis dans l’ordre, décès à la fin ; 🗺 points numérotés dans l’ordre, lieux sans position listés', () => {
        const life = { title: 'Rex', sex: 'M', events: [{ kind: 'deces', date: '2026' }, { kind: 'concours', date: '2018-05-01', text: 'CACS', place: 'Rodez', lat: 44.35, lon: 2.57 }, { kind: 'naissance', date: '03/04/2015', place: 'Mende', lat: 44.52, lon: 3.5 }, { kind: 'vacances', date: '2019', place: 'Nulle-Part' }] };
        const txt = K.lifeStory(life).split('\n'); assert.match(txt[0], /^Rex est né le 03\/04\/2015 à Mende\./); assert.match(txt[txt.length - 1], /nous a quittés en 2026/);
        const M = K.lifeMapPoints(life); assert.deepEqual(M.points.map(p => p.n), ['1', '2']); assert.match(M.points[0].label, /Mende/); assert.deepEqual(M.missing, ['Nulle-Part']); assert.equal(M.path.length, 1);
    });
    await t('📸 une photo par an : de la naissance à aujourd’hui ; la photo choisie gagne sur celle de l’année', () => {
        const ys = K.yearPhotos([{ id: 1, year: 2023 }, { id: 2, year: 2024 }, { id: 3, year: 2024 }], { 2024: 3 }, { birth: '2023', today: '2026-12-22' });
        assert.deepEqual(ys.map(y => [y.year, y.photo?.id || 0]), [[2023, 1], [2024, 3], [2025, 0], [2026, 0]]); assert.equal(ys[1].chosen, true);
    });
    await t('🐶 dossier du petit : jamais la nouvelle famille, même si elle traîne dans les données', () => {
        const m = K.pupKitModel({ pup: { litter: '2026-10-01', data: { name: 'Pirouette', vac: [['2026-11-20', 'CHPPiL']], adopter: ADOPTER, weights: [['2026-12-01', 1800]] }, adopter: ADOPTER }, mother: { title: 'Mina', species: 'chat' }, sire: 'Tigrou', adopter: ADOPTER }, { advice: 'Calme' });
        const s = JSON.stringify(m); assert.ok(!s.includes('VALOMBRE'), s); assert.equal(m.name, 'Pirouette'); assert.equal(m.vaccines[0].what, 'CHPPiL'); assert.equal(m.sire, 'Tigrou'); assert.equal(m.advice, 'Calme');
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-animaux-suite-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Mende','Lozère','France',44.518,3.501),(2,'Rodez','Aveyron','France',44.35,2.575)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1)");
echo 'ok';`);
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const getRaw = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const get = async (action, q = {}) => { const r = await getRaw(action, q); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body = {}) => { const r = await post('suivi_plus3_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const sw = async (op, body = {}) => { const r = await post('suivi_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const pet = async data => { const r = await post('save_pet', { data, make_person: true }); assert.equal(r.status, 200, JSON.stringify(r.body)); return Number(r.body.result?.id ?? r.body.id); };
    const ids = {};
    const iso = n => K.addDays(K.isoOf(new Date()), n);
    try {
        await t('des animaux : Rex (chien, vétérinaire et assurance écrits à la main, né à Mende, concours à Rodez), Mina (chatte, une portée), Pacha (parti), Bijou (cheval)', async () => {
            ids.rex = await pet({ name: 'Rex', species: 'chien', sex: 'M', vet: 'Dr DURAND', insurance: 'Assur LACOMBE', birth_date: '03/04/2018', birth_place: 'Mende', food: 'Croquettes 300 g',
                titles: [{ date: '01/05/2021', event: 'Expo', place: 'Rodez', title: 'CACS' }], owners: [{ person_id: 1, name: 'Jeanne MAZAUD', role: 'maître', from: '01/06/2018' }] });
            ids.mina = await pet({ name: 'Mina', species: 'chat', sex: 'F', vet: 'Dr DURAND', food: 'Pâtée' });
            ids.pacha = await pet({ name: 'Pacha', species: 'chien', sex: 'M', deceased: true, death_date: '12/03/2024', burial: 'Jardin' });
            ids.bijou = await pet({ name: 'Bijou', species: 'cheval', sex: 'F' });
            for (const [d, g] of [[-90, 14000], [-30, 13600], [-2, 13200]]) await sw('save_health', { pet_id: ids.rex, date: iso(d), what_kind: 'pesee', what_text: 'Pesée', weight_g: g, state: '' });
        });
        await t('🔒 une GET n’écrit jamais : toutes les lectures sur une base sans table, aucune table sp3_ créée, journal inchangé ; pas d’écriture par GET', async () => {
            const before = sql('SELECT count(*) AS n FROM change_log')[0].n;
            for (const [op, q] of [['animal', { id: ids.rex }], ['pharmacy', {}], ['pros', {}], ['chores', {}], ['budget', {}], ['visit_sheet', { id: ids.rex }], ['life', { id: ids.rex }], ['photos', { id: ids.rex }]]) {
                const r = await getRaw('suivi_plus3', { op, ...q }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`);
            }
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'sp3_%'"), []);
            assert.equal(sql('SELECT count(*) AS n FROM change_log')[0].n, before);
            assert.notEqual((await getRaw('suivi_plus3_write', { op: 'log_save' })).status, 200);
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'sp3_%'"), []);
        });
        await t('🩺 1 · visite préparée avec 2 questions → ⏰ rappel ; la page de la visite (poids depuis, symptômes) ; réponses notées → visite faite, rappel retiré', async () => {
            const v = await w('log_save', { pet_id: ids.rex, kind: 'visit', date: iso(5), data: { reason: 'contrôle', questions: [{ q: 'Faut-il changer sa nourriture ?', a: '' }, { q: 'Et ses dents ?', a: '' }], done: false }, remind: 'Visite de Rex' });
            assert.equal(v.reminder.due, iso(5));
            const S = await get('suivi_plus3', { op: 'visit_sheet', id: ids.rex });
            assert.equal(S.visits[0].data.questions.length, 2); assert.equal(S.weights.length, 3); assert.equal(S.title, 'Rex');
            await w('log_save', { id: v.id, pet_id: ids.rex, kind: 'visit', date: iso(5), data: { questions: [{ q: 'Faut-il changer sa nourriture ?', a: 'Non' }], done: true }, remind: '' });
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex }); assert.equal(A.log.find(r => r.kind === 'visit').data.questions[0].a, 'Non'); assert.equal(A.reminders[`vetvisit:${ids.rex}`], undefined);
        });
        await t('🌡 2 · symptômes : deux jours notés, relus dans l’ordre', async () => {
            await w('log_save', { pet_id: ids.rex, kind: 'symptom', date: iso(-1), data: { appetite: 'less', energy: 'n', stool: 'n', vomit: '0', cough: '0' } });
            await w('log_save', { pet_id: ids.rex, kind: 'symptom', date: iso(0), data: { appetite: 'less', energy: 'tired', stool: 'soft', vomit: '0', cough: '0', note: 'boit beaucoup' } });
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex }); const rows = A.log.filter(r => r.kind === 'symptom');
            assert.equal(rows.length, 2); assert.equal(K.symptomOnset(rows, iso(0)).start, iso(-1));
        });
        await t('🎯 3 · poids cible 12 kg (donné par le vétérinaire) : « encore 1,2 kg à perdre » d’après la dernière pesée ; un poids vide refusé', async () => {
            const r = await w('doc_save', { pet_id: ids.rex, kind: 'target', data: { g: 12000, by: 'Dr DURAND' } }); assert.equal(r.before, null);
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex }); assert.equal(A.docs.target.g, 12000);
            assert.equal(K.targetText(K.targetGap(A.weights[A.weights.length - 1].g, A.docs.target.g)), 'Encore 1,2 kg à perdre');
            assert.equal((await post('suivi_plus3_write', { op: 'doc_save', pet_id: ids.rex, kind: 'target', data: { g: 'beaucoup' } })).status, 422);
        });
        await t('🧻 4 · litière de Mina : changements et un accident', async () => {
            await w('log_save', { pet_id: ids.mina, kind: 'litter', date: iso(0), data: { type: 'change', qty: 4 } });
            await w('log_save', { pet_id: ids.mina, kind: 'litter', date: iso(0), data: { type: 'accident', qty: 1 } });
            assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.mina })).log.filter(r => r.kind === 'litter').length, 2);
        });
        await t('💊 5 · pharmacie : un vermifuge qui périme dans 60 jours → rappel 30 jours avant ; 🗑 retire le rappel, ↶ le remet', async () => {
            const r = await w('pharma_save', { name: 'Vermifuge', qty: '2 comprimés', expiry: iso(60), pet_ids: [ids.rex, ids.mina], remind_days: 30 });
            assert.equal(r.reminder.due, iso(30));
            const D = await get('suivi_plus3', { op: 'pharmacy' }); assert.equal(D.items[0].name, 'Vermifuge'); assert.ok(D.reminders[`pharma:${r.id}`]);
            assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.rex })).pharmacy.length, 1);
            await w('delete', { type: 'pharma', id: r.id }); assert.equal(Object.keys((await get('suivi_plus3', { op: 'pharmacy' })).reminders).length, 0);
            await w('restore', { type: 'pharma', id: r.id }); assert.ok((await get('suivi_plus3', { op: 'pharmacy' })).reminders[`pharma:${r.id}`]);
        });
        await t('🧠 6 · comportement : peur de l’orage notée', async () => {
            await w('log_save', { pet_id: ids.rex, kind: 'behavior', date: iso(-3), data: { trigger: 'storm', level: 3, reaction: 'se cache', helped: 'musique douce' } });
            assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.rex })).log.find(r => r.kind === 'behavior').data.helped, 'musique douce');
        });
        await t('🛡 7 · contrat (plafond 1 000 €, franchise 50 €, 80 %) et deux demandes : le champ « Assurance » de la fiche reste', async () => {
            const start = iso(-200);
            await w('doc_save', { pet_id: ids.rex, kind: 'insurance', data: { insurer: 'Assur LACOMBE', start, ceiling_cents: 100000, deductible_cents: 5000, rate: 80, premium_cents: 1500 } });
            await w('log_save', { pet_id: ids.rex, kind: 'claim', date: iso(-100), data: { label: 'Consultation', amount_cents: 20000, state: 'paid', paid_cents: 12000 } });
            await w('log_save', { pet_id: ids.rex, kind: 'claim', date: iso(-10), data: { label: 'Radio', amount_cents: 30000, state: 'sent' } });
            assert.equal((await post('suivi_plus3_write', { op: 'log_save', pet_id: ids.rex, kind: 'claim', date: iso(0), data: { label: 'x' } })).status, 422);
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex });
            assert.equal(K.insuranceYear(A.docs.insurance, A.log.filter(r => r.kind === 'claim'), iso(0)).left, 64000);
            assert.equal((await get('pet', { id: ids.rex })).data.insurance, 'Assur LACOMBE');
        });
        await t('🗂 8 · papiers : le certificat d’engagement coché ; aucune clé « adopter » ne peut entrer dans une page', async () => {
            await w('doc_save', { pet_id: ids.rex, kind: 'papers', data: { items: { ccec: { have: true, media: [] } }, adopter: 'x' } });
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex }); assert.equal(A.docs.papers.items.ccec.have, true); assert.equal(A.docs.papers.adopter, undefined);
        });
        await t('💶 9 · budget : dépenses, ⏰ soins prévus (vaccin) et cotisation lus ensemble', async () => {
            await sw('expense_save', { pet_id: ids.rex, date: K.frOf(iso(-40)), amount: '60', category: 'veto', note: 'Vaccin' });
            await sw('expense_save', { pet_id: ids.rex, date: K.frOf(iso(-20)), amount: '45', category: 'food', note: 'Croquettes' });
            await sw('remind_set', { key: `vac:${ids.rex}:rage`, due: iso(40), title: 'Rappel rage de Rex' });
            const B = await get('suivi_plus3', { op: 'budget' });
            assert.equal(B.expenses.length, 2); assert.ok(B.planned.some(p => p.kind === 'vac' && p.pet_id === ids.rex)); assert.equal(B.insurance[0].premium_cents, 1500);
            const f = K.budgetForecast(B, iso(0), { petId: ids.rex }); assert.ok(f.total > 0); assert.ok(f.months.some(m => m.planned.some(p => p.cents === 6000)));
        });
        await t('🧑‍⚕️ 10 · le vétérinaire écrit à la main repris dans le carnet (une fiche pour deux animaux), l’ancien champ reste ; ↶ défait', async () => {
            let D = await get('suivi_plus3', { op: 'pros' }); assert.equal(D.candidates.length, 2);
            const r = await w('pros_import', {}); assert.equal(r.created.length, 1); assert.equal(r.links.length, 2);
            D = await get('suivi_plus3', { op: 'pros' }); assert.equal(D.items[0].name, 'Dr DURAND'); assert.deepEqual(D.items[0].pet_ids.sort(), [ids.rex, ids.mina].sort()); assert.equal(D.candidates.length, 0);
            assert.equal((await get('pet', { id: ids.rex })).data.vet, 'Dr DURAND', 'le champ de la fiche reste');
            await w('pros_import_undo', { created: r.created, links: r.links }); assert.equal((await get('suivi_plus3', { op: 'pros' })).items.length, 0);
            const p = await w('pro_save', { role: 'groomer', name: PRO, phone: '05 00 00 00 00', pet_ids: [ids.rex] });
            assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.rex })).pros[0].id, p.id);
        });
        await t('👨‍👩‍👧 11 · qui fait quoi : « sortir Rex », Léa et Hugo chacun son tour ; sans prénom refusé', async () => {
            await w('chore_save', { task: 'Sortir Rex', people: ['Léa', 'Hugo'], mode: 'week', pet_ids: [ids.rex] });
            assert.equal((await post('suivi_plus3_write', { op: 'chore_save', task: 'x', people: [] })).status, 422);
            const C = await get('suivi_plus3', { op: 'chores' }); assert.deepEqual(C.items[0].people, ['Léa', 'Hugo']); assert.equal(C.pets[ids.rex].title, 'Rex');
        });
        await t('🏨 12 · séjour en pension (départ avant l’arrivée refusé)', async () => {
            await w('log_save', { pet_id: ids.rex, kind: 'stay', date: iso(-60), data: { end: iso(-50), place: 'Pension des Pins', cost_cents: 15000 } });
            assert.equal((await post('suivi_plus3_write', { op: 'log_save', pet_id: ids.rex, kind: 'stay', date: iso(-10), data: { end: iso(-20) } })).status, 422);
            assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.rex })).log.find(r => r.kind === 'stay').data.place, 'Pension des Pins');
        });
        await t('🏃 13 · 🏅 14 · une séance (sans durée refusée) et un résultat d’agility', async () => {
            await w('log_save', { pet_id: ids.rex, kind: 'training', date: iso(0), data: { minutes: 30, intensity: 4 } });
            assert.equal((await post('suivi_plus3_write', { op: 'log_save', pet_id: ids.rex, kind: 'training', date: iso(0), data: { minutes: 0 } })).status, 422);
            await w('log_save', { pet_id: ids.rex, kind: 'contest', date: iso(-7), data: { discipline: 'agility', event: 'Grade 1', time: 41.2, faults: 0, rank: 2, entrants: 18 } });
            const A = await get('suivi_plus3', { op: 'animal', id: ids.rex }); assert.equal(A.log.find(r => r.kind === 'contest').data.rank, 2);
        });
        await t('🐶 15 · 🔒 dossier du petit : la portée de Mina avec la nouvelle famille → le dossier, l’export JSON et le journal ne la contiennent jamais', async () => {
            const r = await post('suivi_soins_write', { op: 'save', kind: 'pup', pet_id: ids.mina, date: iso(-70), data: { name: 'Pirouette', sex: 'F', vac: [[iso(-10), 'Typhus coryza']], weights: [[iso(-5), 1500]] }, adopter: ADOPTER });
            assert.equal(r.status, 200, JSON.stringify(r.body)); ids.pup = r.body.result.id;
            const S = await get('suivi_plus3', { op: 'pupkit', id: ids.mina, care_id: ids.pup });
            assert.equal(S.pup.data.name, 'Pirouette'); assert.ok(!JSON.stringify(S).includes('VALOMBRE'), JSON.stringify(S));
            await w('doc_save', { pet_id: ids.mina, kind: S.key, data: { advice: 'Pas de lait de vache', adopter: ADOPTER } });
            const S2 = await get('suivi_plus3', { op: 'pupkit', id: ids.mina, care_id: ids.pup }); assert.equal(S2.kit.advice, 'Pas de lait de vache'); assert.ok(!JSON.stringify(S2).includes('VALOMBRE'));
            const ex = await fetch(`${base}api.php?action=export_json`, { headers: { Cookie: cookie } }); const exText = await ex.text();
            assert.ok(!exText.includes('VALOMBRE') && !exText.includes(PRO) && !exText.includes('Léa'), 'export JSON');
            assert.ok(!JSON.stringify(sql('SELECT summary, before_json, after_json FROM change_log')).match(/VALOMBRE|Léa|DURAND-PRIVEE/), 'journal');
            const src = fs.readFileSync(path.join(appRoot, 'lib/colis.php'), 'utf8') + fs.readFileSync(path.join(appRoot, 'lib/suivi_share.php'), 'utf8');
            assert.ok(!/sp3_/.test(src), 'le partage du suivi (.lcsuivi) et les colis ne lisent pas ces tables');
        });
        await t('📖 16 · 🗺 17 · sa vie : naissance à Mende, concours à Rodez, placés sur la carte ; le récit commence par la naissance', async () => {
            const L = await get('suivi_plus3', { op: 'life', id: ids.rex });
            const M = K.lifeMapPoints(L); assert.ok(M.points.length >= 2, JSON.stringify(L.events)); assert.match(M.points[0].label, /Mende/);
            assert.match(K.lifeStory(L).split('\n')[0], /^Rex est né le 03\/04\/2018 à Mende\./);
            await w('doc_save', { pet_id: ids.rex, kind: 'story', data: { text: 'Rex est né à Mende.' } });
        });
        await t('📸 18 · une photo par an : choix gardé ; 🕊 19 · dernière demeure de Pacha (lieu cherché dans les lieux de l’app)', async () => {
            await w('doc_save', { pet_id: ids.rex, kind: 'yearphotos', data: { years: { 2020: 5 } } });
            assert.equal((await get('suivi_plus3', { op: 'photos', id: ids.rex })).chosen['2020'], 5);
            const r = await w('doc_save', { pet_id: ids.pacha, kind: 'resting', data: { kind: 'burial', place: 'Mende', date: '2024-03-14', marker: 'plaque en ardoise', in_souvenir: false } });
            assert.equal(r.data.lat, 44.518); assert.equal(r.data.auto_place, true);
        });
        await t('🔒 mode consultation : rien de privé (comportement, visite, assurance, pension, professionnels, qui fait quoi, dossier, dernière demeure), le reste en lecture, écriture refusée (423)', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            try {
                const A = await get('suivi_plus3', { op: 'animal', id: ids.rex });
                assert.equal(A.locked, true); assert.deepEqual([...new Set(A.log.map(r => r.kind))].sort(), ['contest', 'symptom', 'training']);
                assert.deepEqual(Object.keys(A.docs).sort(), ['target', 'yearphotos']); assert.equal(A.docs.target.by, undefined, 'qui a donné le poids visé : jamais en consultation'); assert.deepEqual(A.pros, []); assert.deepEqual(A.pharmacy, []);
                for (const op of ['pros', 'chores', 'pharmacy', 'budget']) { const r = await get('suivi_plus3', { op }); assert.equal(r.locked, true, op); assert.ok(!JSON.stringify(r).match(/DURAND|Léa|Vermifuge/), op); }
                assert.equal((await get('suivi_plus3', { op: 'pupkit', id: ids.mina, care_id: ids.pup })).locked, true);
                assert.equal((await get('suivi_plus3', { op: 'animal', id: ids.pacha })).docs.resting, undefined);
                const r = await post('suivi_plus3_write', { op: 'log_save', pet_id: ids.rex, kind: 'symptom', date: iso(0), data: {} }); assert.equal(r.status, 423, JSON.stringify(r.body));
            } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); return; }
        const browser = await chromium.launch();
        const errors = [];
        const noScroll = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'défilement de côté');
        const open = async (vp, dark = false) => {
            const ctx = await browser.newContext({ viewport: vp, colorScheme: dark ? 'dark' : 'light' });
            const p = await ctx.newPage();
            p.on('pageerror', e => errors.push('pageerror ' + e.message));
            p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
            await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.suiviPlus3 && window.LCNDA_EXT?.openPet);
            if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); }); await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.suiviPlus3); }
            return { ctx, p };
        };
        const fiche = async (p, id, tab = '') => { await p.evaluate(([i, tb]) => window.LCNDA_EXT.openPet(i, '', tb), [id, tab]); await p.waitForSelector('[data-pblock="animal"], [data-pblock="animal_health"]', { timeout: 10000 }); await p.waitForTimeout(500); };
        const reveal = async (p, key, sel) => { await p.locator(`[data-pblock="${key}"]`).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForSelector(`[data-pblock="${key}"] ${sel}`, { timeout: 10000 }); };
        const submit = async p => { await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(600); };
        const closeDlg = async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(250); };
        try {
            for (const [name, vp, dark] of [['1440', { width: 1440, height: 950 }, false], ['390', { width: 390, height: 844 }, false], ['sombre', { width: 1440, height: 950 }, true]]) {
                const { ctx, p } = await open(vp, dark);
                const tab = name === '390' ? 'health' : '';
                await t(`[${name}] 🩺 bloc « Visite, symptômes, poids cible » : visite prévue, symptômes, poids visé, comportement, pharmacie, professionnels`, async () => {
                    await fiche(p, ids.rex, tab);
                    await reveal(p, 'animal_health3', '[data-sa3-sec="symptom"]');
                    const txt = await p.textContent('[data-pblock="animal_health3"]');
                    assert.match(txt, /Encore 1,2 kg à perdre/); assert.match(txt, /orage/i); assert.match(txt, /Vermifuge/); assert.match(txt, new RegExp(PRO));
                    if (name !== '1440') await noScroll(p);
                });
                await t(`[${name}] 🗂 bloc « Papiers, assurance et budget » : « Reste 640 € de plafond », Légifrance « à vérifier », budget`, async () => {
                    await reveal(p, 'animal_papers3', '[data-sa3-sec="papers"]');
                    const txt = await p.textContent('[data-pblock="animal_papers3"]');
                    assert.match(txt, /Reste 640\s€ de plafond cette année/); assert.match(txt, /à vérifier/);
                    assert.ok(await p.$('[data-pblock="animal_papers3"] a[href^="https://www.legifrance.gouv.fr/"][target="_blank"]'));
                    await p.waitForFunction(() => /12 mois à venir/.test(document.querySelector('[data-pblock="animal_papers3"]')?.textContent || ''), null, { timeout: 8000 });
                    if (name !== '1440') await noScroll(p);
                });
                if (name !== '390') {
                    await t(`[${name}] 🏨 bloc « Pension, entraînement et concours » ; 📖 bloc « Sa vie » : carte avec 2 lieux, récit`, async () => {
                        await reveal(p, 'animal_sport3', '[data-sa3-sec="contest"]');
                        const s = await p.textContent('[data-pblock="animal_sport3"]'); assert.match(s, /Pension des Pins/); assert.match(s, /Grade 1/); assert.match(s, /1 séance/);
                        await reveal(p, 'animal_memory3', '[data-sa3-lifemap] .sa3-legend li');
                        assert.ok((await p.$$('[data-pblock="animal_memory3"] .sa3-legend li')).length >= 2);
                        assert.match(await p.textContent('[data-pblock="animal_memory3"]'), /Rex est né à Mende/);
                    });
                }
                if (name === '1440') {
                    await t('[1440] 🌡 « ＋ Aujourd’hui » : boîtes radio empilées, « Rien mangé » en deux clics, la courbe se met à jour', async () => {
                        await p.click('[data-pblock="animal_health3"] [data-sa3-symptom]'); await p.waitForSelector('dialog[open] .sa3-radios');
                        await p.click('dialog[open] input[name="appetite"][value="none"] + span'); await submit(p);
                        await p.waitForFunction(() => /Depuis le/.test(document.querySelector('[data-pblock="animal_health3"] [data-sa3-sec="symptom"]')?.textContent || ''), null, { timeout: 8000 });
                        assert.ok(await p.$('[data-pblock="animal_health3"] .sa3-spark rect.is-bad'));
                    });
                    await t('[1440] 🎯 la bande bleue du poids visé sur la courbe « 📈 Poids et croissance »', async () => {
                        await reveal(p, 'animal_growth', 'svg.pa-growth-svg');
                        await p.waitForSelector('[data-pblock="animal_growth"] rect.sa3-band', { timeout: 8000 });
                        assert.match(await p.textContent('[data-pblock="animal_growth"]'), /Encore 1,2 kg à perdre/);
                    });
                    await t('[1440] 🩺 la page à emporter : ce qui a changé et les questions', async () => {
                        await w('log_save', { pet_id: ids.rex, kind: 'visit', date: iso(9), data: { reason: 'boite', questions: [{ q: 'Radio de la patte ?', a: '' }], done: false } });
                        await p.evaluate(i => window.LCNDA_EXT.suiviPlus3.refresh(i), ids.rex);
                        await reveal(p, 'animal_health3', '[data-sa3-visit-print]'); await p.click('[data-pblock="animal_health3"] [data-sa3-visit-print]');
                        await p.waitForSelector('dialog[open]', { timeout: 8000 });
                        const html = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const f = d.querySelector('iframe'); return (f?.srcdoc || f?.contentDocument?.documentElement?.outerHTML || d.innerHTML); });
                        assert.match(html, /Radio de la patte/); assert.match(html, /Ce qui a changé/);
                        await closeDlg(p);
                    });
                    await t('[1440] 🧑‍⚕️ ➜ « Dr DURAND » de la fiche devient une fiche du carnet (↶ Annuler proposé)', async () => {
                        await reveal(p, 'animal_health3', '[data-sa3-pro-import]'); await p.click('[data-pblock="animal_health3"] [data-sa3-pro-import]');
                        await p.waitForFunction(() => /Dr DURAND/.test(document.querySelector('[data-pblock="animal_health3"] [data-sa3-sec="pros"] .sa3-list')?.textContent || ''), null, { timeout: 8000 });
                        assert.ok(await p.evaluate(() => [...document.querySelectorAll('button')].some(b => /Annuler/.test(b.textContent))));
                        assert.equal((await get('pet', { id: ids.rex })).data.vet, 'Dr DURAND');
                    });
                    await t('[1440] 🏠 Suivi → « 🏠 Maison ▾ » : pharmacie, carnet, qui fait quoi (semaine, imprimer), budget', async () => {
                        await p.evaluate(() => window.LCNDA_APP.setModule('suivi')); await p.waitForSelector('[data-sa3-home]', { timeout: 10000 });
                        for (const [fn, re] of [['pharmacyDialog', /Vermifuge/], ['prosDialog', /DURAND/], ['choresDialog', /Sortir Rex/], ['budgetDialog', /12 mois à venir/]]) {
                            await p.evaluate(f => window.LCNDA_EXT.suiviPlus3[f](), fn);
                            await p.waitForFunction(r => new RegExp(r).test([...document.querySelectorAll('dialog[open]')].pop()?.textContent || ''), re.source, { timeout: 8000 });
                            if (fn === 'choresDialog') { const a = await p.textContent('dialog[open] .sa3-chores'); assert.match(a, /Léa|Hugo/); }
                            await closeDlg(p);
                        }
                    });
                    await t('[1440] 🐶 sur la portée de Mina, « Dossier » : prêt à remettre, sans la nouvelle famille', async () => {
                        await fiche(p, ids.mina);
                        await p.locator('[data-pblock="animal_repro"]').first().evaluate(e => e.scrollIntoView({ block: 'center' }));
                        await p.waitForSelector('[data-sa3-pupkit]', { timeout: 10000 });
                        await p.click('[data-sa3-pupkit]'); await p.waitForSelector('dialog[open] textarea[name="advice"]');
                        const txt = await p.textContent('dialog[open]'); assert.match(txt, /Pirouette/); assert.ok(!txt.includes('VALOMBRE'));
                        assert.equal(await p.inputValue('dialog[open] textarea[name="advice"]'), 'Pas de lait de vache');
                        await closeDlg(p);
                    });
                    await t('[1440] 🕊 la dernière demeure de Pacha : repliée (jamais montrée d’office), avec sa plaque une fois ouverte', async () => {
                        await fiche(p, ids.pacha);
                        await reveal(p, 'animal_memory3', 'details.sa3-resting');
                        assert.equal(await p.$eval('[data-pblock="animal_memory3"] details.sa3-resting', d => d.open), false);
                        await p.click('[data-pblock="animal_memory3"] details.sa3-resting > summary');
                        assert.match(await p.textContent('[data-pblock="animal_memory3"] details.sa3-resting'), /ardoise/);
                    });
                    await t('[1440] 📖 « ✎ Reprendre le récit » puis « ➜ Mettre dans son histoire » (↶ Annuler)', async () => {
                        await fiche(p, ids.rex); await reveal(p, 'animal_memory3', '[data-sa3-story]');
                        await p.click('[data-pblock="animal_memory3"] [data-sa3-story]'); await p.waitForSelector('dialog[open] textarea[name="text"]');
                        await p.click('dialog[open] [data-sa3-story-to-pet]'); await p.waitForTimeout(800);
                        assert.match((await get('pet', { id: ids.rex })).data.story || '', /Rex est né à Mende/);
                        await closeDlg(p);
                    });
                    await t('[1440] ⚙️ Réglages des animaux : la partie « Animaux, la suite » (✓/✗ puis ⚙️ Réglages avancés ▸)', async () => {
                        await p.evaluate(() => { const ws = document.querySelector('#workspace'); const box = document.createElement('div'); box.className = 'h-pp-cols sa3-test'; ws.prepend(box); });
                        await p.waitForSelector('[data-sa3-settings] [data-sa3-on="litter"]', { timeout: 8000 });
                        const txt = await p.textContent('[data-sa3-settings]'); assert.match(txt, /✓ .* · ✗ /); assert.match(txt, /Réglages avancés/);
                        await p.evaluate(() => document.querySelector('.sa3-test')?.remove());
                    });
                }
                await ctx.close();
            }
            await t('mode consultation : fiche de Rex lisible, rien de privé, aucun bouton pour modifier, aucun POST ; 🏠 Maison absent', async () => {
                const r = await post('kiosk_enter', { password: 'secret1' }); assert.equal(r.status, 200, JSON.stringify(r.body));
                try {
                    const { ctx, p } = await open({ width: 1280, height: 900 });
                    const posts = []; p.on('request', q => { if (q.method() !== 'GET' && !/save_settings|kiosk/.test(q.url())) posts.push(q.url()); });
                    await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 8000 });
                    await fiche(p, ids.rex);
                    await reveal(p, 'animal_health3', '[data-sa3-sec="symptom"]');
                    const txt = await p.textContent('[data-pblock="animal_health3"]');
                    assert.ok(!/orage|DURAND|Vermifuge|Radio de la patte/i.test(txt), txt); assert.match(txt, /Encore 1,2 kg à perdre/, 'le poids visé reste lisible');
                    assert.equal(await p.$('[data-pblock="animal_health3"] [data-sa3-symptom], [data-pblock="animal_health3"] [data-sa3-del], [data-pblock="animal_health3"] [data-sa3-target]'), null);
                    await p.evaluate(() => window.LCNDA_APP.setModule('suivi')); await p.waitForTimeout(1200);
                    assert.equal(await p.$('[data-sa3-home]'), null);
                    assert.deepEqual(posts, []);
                    await ctx.close();
                } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
            });
            await t('aucune erreur JavaScript', async () => { assert.deepEqual(errors, []); });
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})();
