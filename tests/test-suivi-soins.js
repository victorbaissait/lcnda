'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🩺 🐣 🏡 📢 Suivi des animaux, ce qui manquait (assets/js/heritage-suivi-soins.js, lib/suivi_soins.php ;
 * maquette docs/design/suivi-animaux-complet.html) :   node tests/test-suivi-soins.js
 *  0. le moteur seul (Node) : parties par espèce (🥚 ponte cachée pour un chat, 🥛 traite pour une chèvre, lien I-CAD pour
 *     chien, chat, furet), ⏰ vaccins ajoutés ou changés (les anciens ne bougent pas), 🌡 prochaine chaleur (indicative puis
 *     d'après ses cycles), 💊 cases des prises, 🎂 âge exact et années humaines (fourchette du chien), 🛒 sac « bientôt vide »,
 *     🥚 œufs par mois, 🚶 semaine de promenades avec un trajet GPS, 🔒 export de la portée sans l'adoptant, 📢 affiche ;
 *  1. le serveur (base neuve) : une GET n'écrit rien (ni table créée, ni journal) ; lignes enregistrées, supprimées puis
 *     ↶ remises (l'adoptant aussi, sans passer par le journal) ; ⏰ rappel sans doublon (déplacé, pas doublé) et retrouvé par
 *     « links » ; 🔒 l'adoptant n'est ni dans data_json, ni dans le journal, ni dans export_json, ni dans le colis de la fiche
 *     de garde, ni en consultation ; 🐕 colis sans personnes tant que la case n'est pas cochée ; 🎂 anniversaire dans l'agenda ;
 *     mode consultation : écriture refusée (423).
 */
const RECENT = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10); // un traitement commencé il y a une semaine, quel que soit le jour de l'essai
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const S = require('../assets/js/heritage-suivi-soins.js');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('🥚 la ponte est cachée pour un chat (et un coq) ; montrée pour une poule ; 🥛 traite pour une chèvre ; I-CAD : chien, chat, furet', () => {
        assert.equal(S.parts({ species: 'chat', sex: 'F' }).eggs, false);
        assert.equal(S.parts({ species: 'chat', sex: 'F' }).milk, false);
        assert.equal(S.parts({ species: 'oiseau', sex: 'F', breed: 'Poule de Marans' }).eggs, true);
        assert.equal(S.parts({ species: 'oiseau', sex: 'M', breed: 'Coq' }).eggs, false);
        assert.equal(S.parts({ species: 'ferme', sex: 'F', breed: 'Chèvre alpine' }).milk, true);
        assert.equal(S.parts({ species: 'ferme', sex: 'F', breed: 'Chèvre alpine' }).heatKind, 'chevre');
        assert.equal(S.parts({ species: 'chien', sex: 'F' }).heat, true);
        assert.equal(S.parts({ species: 'chien', sex: 'M' }).heat, false);
        assert.equal(S.parts({ species: 'chien' }).icad, true);
        assert.equal(S.parts({ species: 'rongeur', breed: 'Furet' }).icad, true);
        assert.equal(S.parts({ species: 'cheval' }).icad, false);
        assert.equal(S.parts({ species: 'abeilles' }).care, false);
        assert.equal(S.parts({ species: 'chat' }).walk, false);
    });
    await t('⏰ seuls les vaccins ajoutés ou dont la date « Rappel » change donnent un rappel ; clé stable par nom', () => {
        const before = [{ date: '12/03/2025', vaccine: 'CHPPiL', next: '12/03/2026' }, { date: '01/01/2025', vaccine: 'Rage', next: '01/01/2026' }];
        const after = [...before, { date: '12/03/2026', vaccine: 'chppil', next: '12/03/2027' }, { date: '05/05/2026', vaccine: 'Toux du chenil', next: '05/05/2027' }];
        const ch = S.vacChanges(7, before, after);
        assert.deepEqual(ch.map(c => c.nextIso).sort(), ['2027-03-12', '2027-05-05']);
        assert.equal(S.vacKey(7, 'CHPPiL'), S.vacKey(7, ' chppil '));
        assert.match(S.vacKey(7, 'Rage'), /^vac:7:[0-9a-z]+$/);
        assert.equal(S.vacChanges(7, after, after).length, 0, 'rien de changé : rien');
    });
    await t('🌡 prochaine chaleur : indicative (chienne, 183 j), puis d’après ses cycles', () => {
        assert.deepEqual(S.nextHeat(['2026-03-01'], 'chienne'), { iso: '2026-08-31', cycle: 183, len: 21, basis: 'indicatif' });
        const n = S.nextHeat(['2025-03-01', '2025-09-10', '2026-03-15'], 'chienne'); assert.equal(n.basis, 'mine'); assert.equal(n.cycle, 190);
        assert.equal(S.nextHeat([], 'chienne'), null);
    });
    await t('💊 traitement : 2 prises par jour pendant 3 jours, 2 données → reste 4, fin le 3e jour', () => {
        const c = S.course({ per_day: 2, days: 3, start: '2026-12-20', doses: ['2026-12-20#1', '2026-12-20#2', 'bidon'] }, '2026-12-21');
        assert.equal(c.total, 6); assert.equal(c.left, 4); assert.equal(c.end, '2026-12-22'); assert.equal(c.active, true);
        assert.equal(S.course({ per_day: 1, days: 2, start: '2026-01-01', doses: ['2026-01-01#1', '2026-01-02#1'] }, '2026-12-21').active, false);
    });
    await t('🎂 âge exact, prochain anniversaire, années humaines (chat : un chiffre ; chien : une fourchette)', () => {
        assert.deepEqual(S.ageParts('2020-02-29', '2026-12-21').y, 6);
        const a = S.ageParts('2023-10-05', '2026-12-21'); assert.equal(a.y, 3); assert.equal(a.m, 2); assert.equal(a.d, 16);
        assert.deepEqual(S.nextBirthday('2023-12-25', '2026-12-21'), { iso: '2026-12-25', days: 4, age: 3 });
        assert.deepEqual(S.humanYears('chat', 1), { lo: 15, hi: 15 });
        assert.deepEqual(S.humanYears('chat', 4), { lo: 32, hi: 32 });
        assert.deepEqual(S.humanYears('chien', 10), { lo: 56, hi: 72 });
        assert.equal(S.humanYears('cheval', 10), null);
    });
    await t('🛒 un sac de 12 kg à 200 g par jour : 60 jours, « bientôt vide » 5 jours avant ; 🥚 œufs par mois ; 🚶 semaine avec un trajet GPS', () => {
        const f = S.foodState({ opened: '2026-11-01', kg: 12, g_day: 200 }, '2026-12-27', 5);
        assert.equal(f.days, 60); assert.equal(f.end, '2026-12-31'); assert.equal(f.soon, true); assert.equal(f.remind, '2026-12-26');
        assert.equal(S.foodState({ opened: '2026-11-01', kg: 12, g_day: 200 }, '2026-12-01', 5).soon, false);
        const y = S.eggsYear([{ iso: '2026-03-02', data: { n: 4 } }, { iso: '2026-03-03', data: { n: 5 } }, { iso: '2025-03-03', data: { n: 9 } }], 2026);
        assert.equal(y.months[2], 9); assert.equal(y.total, 9); assert.equal(y.avg, 4.5);
        const w = S.walkWeek([{ iso: '2026-12-20', data: { minutes: 40, km: 3 } }], [{ iso: '2026-12-19', minutes: 65, km: 5.2 }], '2026-12-21');
        assert.equal(w.minutes, 105); assert.equal(w.km, 8.2); assert.equal(w.n, 2);
    });
    await t('🔒 le tableau de la portée ne contient jamais l’adoptant ; 📢 l’affiche porte le contact écrit, jamais rien d’autre', () => {
        const csv = S.litterCsv([{ name: 'Pirouette', adopter: 'Famille LACOMBE', weights: [['2026-12-01', 310]] }]);
        assert.ok(!/LACOMBE/.test(csv)); assert.match(csv, /Pirouette;;;310/);
        const svg = S.posterSvg({ name: 'Rex', chip: '250269801234567', contact: '06 00 00 00 00', signs: 'tache blanche' });
        assert.match(svg, /250269801234567/); assert.match(svg, /06 00 00 00 00/); assert.match(svg, /^<svg/);
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-suivi-soins-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) }); return JSON.parse(r.stdout || '[]'); };
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const getRaw = async (action, q = {}) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).text();
    const get = async (action, q = {}) => JSON.parse(await getRaw(action, q));
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body) => { const r = await post('suivi_soins_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const sv = async (op, body) => { const r = await post('suivi_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const pet = async data => { const r = await post('save_pet', { data, make_person: true }); assert.equal(r.status, 200, JSON.stringify(r.body)); return Number(r.body.result?.id ?? r.body.id); };
    const ids = {};
    try {
        await t('une GET n’écrit rien : ni table créée, ni ligne au journal', async () => {
            ids.rex = await pet({ name: 'Rex', species: 'chien', sex: 'M', birth_date: '05/10/2023', microchip: '250269801234567', vet: 'Dr DURAND',
                owners: [{ person_id: 1, name: 'Jeanne MAZAUD', role: 'propriétaire' }], vaccines: [{ date: '12/03/2026', vaccine: 'CHPPiL', vet: 'Dr DURAND', next: '12/03/2027' }] });
            ids.lune = await pet({ name: 'Lune', species: 'chien', sex: 'F', birth_date: '01/02/2021' });
            const tables = () => sql("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").map(r => r.name).join(',');
            const logs = () => sql('SELECT count(*) AS n FROM change_log')[0].n;
            const t0 = tables(), l0 = logs();
            const a = await get('suivi_soins', { op: 'animal', id: ids.rex });
            assert.deepEqual(a.rows, []); assert.equal(a.pet.title, 'Rex');
            assert.deepEqual(await get('suivi_soins', { op: 'links' }), { links: {} });
            assert.deepEqual((await get('suivi_soins', { op: 'courses' })).courses, []);
            const ov0 = await get('suivi_soins', { op: 'overview' }); assert.deepEqual([ov0.eggs, ov0.walks, ov0.courses], [[], [], []], '🧩 widgets : vide, sans rien créer');
            assert.equal((await get('suivi_soins', { op: 'sitter', id: ids.rex })).sheet.title, 'Rex');
            const ag = await get('my_agenda');
            assert.ok(ag.items.some(i => i.src === 'pet_bday' && i.id === ids.rex && i.title.includes(`Rex (${new Date().getFullYear() - 2023})`)), '🎂 anniversaire dans l’agenda');
            assert.equal(tables(), t0, 'aucune table créée par une lecture'); assert.ok(!/animal_care_log/.test(tables()));
            assert.equal(logs(), l0, 'aucune ligne au journal');
        });
        await t('lignes : enregistrer, lire, supprimer puis ↶ remettre ; une sorte inconnue est refusée', async () => {
            const r = await w('save', { kind: 'walk', pet_id: ids.rex, date: '2026-12-20', data: { minutes: 40, km: 3.1, note: 'bois de VALOMBRE' } });
            assert.ok(r.id);
            const c = await w('save', { kind: 'course', pet_id: ids.rex, date: RECENT, data: { name: 'Antibiotique', per_day: 2, days: 5, start: RECENT, doses: [RECENT + '#1'] } });
            let a = await get('suivi_soins', { op: 'animal', id: ids.rex });
            assert.equal(a.rows.length, 2); assert.equal(a.rows.find(x => x.kind === 'walk').data.km, 3.1);
            assert.equal((await get('suivi_soins', { op: 'courses' })).courses[0].id, c.id);
            const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            await w('save', { kind: 'walk', pet_id: ids.rex, date: iso, data: { minutes: 25, km: 2 } });
            const ov = await get('suivi_soins', { op: 'overview' });
            assert.ok(ov.walks.some(x => x.minutes === 25) && ov.walks.every(x => x.iso >= ov.from), '🧩 seules les promenades des 7 derniers jours'); assert.equal(ov.pets[ids.rex].title, 'Rex'); assert.equal(ov.courses.length, 1);
            await w('delete', { id: r.id });
            a = await get('suivi_soins', { op: 'animal', id: ids.rex }); assert.equal(a.rows.length, 2);
            await w('restore', { id: r.id });
            a = await get('suivi_soins', { op: 'animal', id: ids.rex }); assert.equal(a.rows.length, 3);
            assert.equal((await post('suivi_soins_write', { op: 'save', kind: 'piège', pet_id: ids.rex, date: '2026-12-20' })).status, 422);
            assert.equal((await post('suivi_soins_write', { op: 'save', kind: 'egg', pet_id: ids.rex, date: '' })).status, 422);
        });
        await t('⏰ le rappel d’un vaccin : créé une seule fois (déplacé, pas doublé), retrouvé par « links » pour « Fait »', async () => {
            const key = S.vacKey(ids.rex, 'CHPPiL');
            const r1 = await sv('remind_set', { key, due: '2027-03-12', title: '💉 Rappel CHPPiL : Rex' });
            const r2 = await sv('remind_set', { key, due: '2027-03-15', title: '💉 Rappel CHPPiL : Rex' });
            assert.equal(r1.reminder_id, r2.reminder_id, 'pas de doublon');
            assert.equal(sql("SELECT count(*) AS n FROM standalone_reminders WHERE title LIKE '%CHPPiL%'")[0].n, 1);
            const a = await get('suivi_soins', { op: 'animal', id: ids.rex });
            assert.equal(a.reminders[key].due, '2027-03-15');
            const L = await get('suivi_soins', { op: 'links' });
            assert.deepEqual(L.links[String(r1.reminder_id)].key, key); assert.equal(L.links[String(r1.reminder_id)].pet_id, ids.rex);
            const ag = await get('my_agenda'); assert.ok(ag.items.some(i => i.src === 'reminder' && i.id === r1.reminder_id), 'aussi dans l’agenda');
        });
        await t('🔒 l’adoptant : rangé à part, ni dans data_json, ni au journal, ni dans export_json, ni dans le colis ; caché en consultation', async () => {
            const p = await w('save', { kind: 'pup', pet_id: ids.lune, date: '2026-11-02', data: { name: 'Pirouette', adopter: 'piège', weights: [['2026-11-10', 420]] }, adopter: 'Famille LACOMBE' });
            let a = await get('suivi_soins', { op: 'animal', id: ids.lune });
            const pup = a.rows.find(x => x.id === p.id); assert.equal(pup.adopter, 'Famille LACOMBE'); assert.equal(pup.data.adopter, undefined, 'jamais dans data');
            await w('save', { id: p.id, kind: 'pup', pet_id: ids.lune, date: '2026-11-02', data: { name: 'Pirouette', weights: [['2026-11-10', 420], ['2026-11-17', 610]] } });
            a = await get('suivi_soins', { op: 'animal', id: ids.lune }); assert.equal(a.rows[0].adopter, 'Famille LACOMBE', 'gardé quand on ne le renvoie pas');
            await w('delete', { id: p.id }); await w('restore', { id: p.id });
            a = await get('suivi_soins', { op: 'animal', id: ids.lune }); assert.equal(a.rows[0].adopter, 'Famille LACOMBE', '↶ Annuler le rend');
            assert.equal(sql("SELECT count(*) AS n FROM change_log WHERE before_json LIKE '%LACOMBE%' OR after_json LIKE '%LACOMBE%' OR summary LIKE '%LACOMBE%'")[0].n, 0, 'rien au journal');
            assert.equal(sql("SELECT count(*) AS n FROM animal_care_log WHERE data_json LIKE '%LACOMBE%'")[0].n, 0);
            assert.ok(!/LACOMBE/.test(await getRaw('export_json')), 'export_json');
            assert.ok(!/LACOMBE/.test(await getRaw('suivi_soins', { op: 'sitter', id: ids.lune, colis: 1 })), 'colis');
            assert.ok(!/LACOMBE/.test(await getRaw('suivi', { op: 'share', ids: String(ids.lune) })), 'partage du suivi');
        });
        await t('🐕 fiche de garde : le colis part sans personnes tant que la case n’est pas cochée', async () => {
            await w('save', { kind: 'sitter', pet_id: ids.rex, date: '2026-12-21', data: { meals: '2 fois par jour', contacts: 'Paul VALOMBRE 06 11 22 33 44', vet: 'Dr DURAND', consent: false } });
            let r = await get('suivi_soins', { op: 'sitter', id: ids.rex, colis: 1 });
            assert.equal(r.sheet.meals, '2 fois par jour'); assert.equal(r.sheet.people, false);
            assert.ok(!/VALOMBRE|DURAND|MAZAUD/.test(JSON.stringify(r)));
            await w('save', { kind: 'sitter', pet_id: ids.rex, date: '2026-12-21', data: { meals: '2 fois par jour', contacts: 'Paul VALOMBRE 06 11 22 33 44', consent: true } });
            r = await get('suivi_soins', { op: 'sitter', id: ids.rex, colis: 1 });
            assert.match(r.sheet.contacts, /VALOMBRE/); assert.deepEqual(r.sheet.owners, ['Jeanne MAZAUD']);
            assert.equal(sql("SELECT count(*) AS n FROM animal_care_log WHERE kind='sitter'")[0].n, 1, 'une seule fiche de garde');
        });
        await t('mode consultation : adoptant caché, écriture refusée (423), pas de colis', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            const raw = await getRaw('suivi_soins', { op: 'animal', id: ids.lune });
            assert.ok(!/LACOMBE/.test(raw)); assert.equal(JSON.parse(raw).rows[0].adopter_hidden, true);
            assert.equal((await post('suivi_soins_write', { op: 'save', kind: 'walk', pet_id: ids.rex, date: '2026-12-21', data: {} })).status, 423);
            assert.ok(/error/.test(await getRaw('suivi_soins', { op: 'sitter', id: ids.rex, colis: 1 })));
        });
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
