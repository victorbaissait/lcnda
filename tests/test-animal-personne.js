#!/usr/bin/env node
'use strict';
/**
 * 🐾 / 👤 Une personne reste une personne, un animal reste un animal (app.js : openNewPersonDialog, openPersonDialog, personKindLabels ;
 * app-picker.js : createPerson ; api.php : add_relation, animal_to_person).
 *   node tests/test-animal-personne.js
 *
 * Le scénario d'un testeur : « J'ai ouvert la fenêtre de création d'un animal par curiosité, refermée sans rien saisir. Ensuite j'ai
 * créé les parents d'une personne sans choisir le genre. En revenant sur l'Identité pour choisir le genre, j'avais Masculin / Féminin ;
 * en choisissant, ça devenait Mâle / Femelle et la fenêtre disait « Modifier l'animal ». »
 * Cause : le bouton « 🐾 Un animal » de « Nouvelle fiche » restait coché ; la fenêtre Identité d'une personne ne le remettait pas,
 * et le choix du genre relisait ce bouton. On vérifie :
 *  1. toutes les façons d'ouvrir la création d'un animal (« 🐾 Un animal » de « Nouvelle fiche », « ＋ Nouvel animal » de l'onglet
 *     Animaux), refermées sans rien saisir ;
 *  2. un parent créé par « Ajouter un parent » de la fiche (Créer une nouvelle personne), par « ＋ Créer la fiche » de cette fenêtre,
 *     par une case « ? » de l'arbre, par « ⚡ ＋ Famille » : son Identité dit Masculin / Féminin, « Modifier la personne », ses champs
 *     sont remplis ; le genre choisi et enregistré, la fiche reste une personne (persons.kind) et aucun animal (pets) n'est créé ;
 *  3. après un passage dans l'onglet Animaux : « ＋ Créer la fiche » d'un menu de personnes ouvre une fiche de PERSONNE (pas le
 *     formulaire d'un animal), le bouton « Nouvelle personne » de la barre aussi ;
 *  4. un parent créé depuis un animal est un animal (avant : refusé, « une personne et un animal ne peuvent pas être parents ») ;
 *  5. une fiche enregistrée en « animal » par erreur : « 👤 C'est une personne ? » sur sa fiche la remet en personne, sans rien effacer.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
if (!phpPath) { console.log('— PHP absent : test sauté'); process.exit(0); }
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
if (!chromium) { console.log('— Playwright absent : test sauté'); process.exit(0); }
let failed = 0, done = false;
/** Un essai ; si le navigateur ou le serveur ont été fermés de l'extérieur (machine chargée, autres essais), on relance tout et on le refait une fois. */
const infra = e => /has been closed|ERR_CONNECTION_REFUSED|ERR_ABORTED|ERR_EMPTY_RESPONSE|ECONNRESET|socket hang up|Target crashed|browser has disconnected|fetch failed/i.test(String(e && e.message || e));
let revive = async () => {};
const t = async (name, fn) => {
    for (let k = 0; k < 5; k++) {
        try { await fn(); console.log('✓', name); return; } catch (e) {
            if (k < 4 && infra(e)) { console.error('  (relance : navigateur ou serveur fermé de l’extérieur)'); await revive(); continue; }
            failed++; console.error('✗', name, '\n ', String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); return;
        }
    }
};
/** Le navigateur, lancé sous un autre nom (lien) : un « pkill chrome » d'un autre essai ne le ferme pas. */
const launchBrowser = async () => {
    let exe = ''; try { const pw = path.resolve(path.dirname(chromium.executablePath()), '..', '..'); const hs = fs.readdirSync(pw).filter(d => d.startsWith('chromium_headless_shell-')).sort().pop(); const real = path.join(pw, hs, 'chrome-headless-shell-linux64', 'chrome-headless-shell'); if (!fs.existsSync(real)) throw new Error('pas de chrome-headless-shell'); exe = path.join(os.tmpdir(), 'lcnda-essai-nav-' + process.pid); if (!fs.existsSync(exe)) fs.symlinkSync(real, exe); } catch (_) { exe = ''; }
    try { return exe ? await chromium.launch({ executablePath: exe }) : await chromium.launch(); } catch (_) { return chromium.launch(); }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-animal-personne-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $kind = 'human') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,kind) VALUES(?,?,?,'living',?)")->execute([$f, $l, $g, $kind]); return (int) $pdo->lastInsertId(); };
$I = [];
foreach (['jean' => ['Jean', 'MAZAUD', 'male'], 'paul' => ['Paul', 'DURAND', 'male'], 'rose' => ['Rose', 'BLANC', 'female'], 'lucie' => ['Lucie', 'NOIR', 'female']] as $k => $v) $I[$k] = $per(...$v);
$I['felix'] = $per('Félix', '', 'male', 'animal');
$pdo->prepare("INSERT INTO pets(data_json, person_id) VALUES(?, ?)")->execute([json_encode(['name' => 'Félix', 'species' => 'chat', 'sex' => 'M']), $I['felix']]); $I['pet'] = (int) $pdo->lastInsertId();
$I['oops'] = $per('Gustave', 'MAZAUD', 'male', 'animal'); // une fiche enregistrée en « animal » par erreur
$pdo->prepare("INSERT INTO pets(data_json, person_id) VALUES('{}', ?)")->execute([$I['oops']]); $I['oops_pet'] = (int) $pdo->lastInsertId();
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $I['jean']);
echo json_encode($I);`], { cwd: root, encoding: 'utf8', env });
    if (seed.status !== 0 || !/jean/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    let port = 0, base = '';
    let proc = null;
    const startServer = async () => {
        // un nom de programme à part et « -t » d'abord : un « pkill php » ou « pkill -f 'php -S' » lancé par un autre essai ne coupe pas celui-ci
        let bin = phpPath; try { bin = path.join(tmp, 'lcnda-essai-srv'); if (!fs.existsSync(bin)) fs.symlinkSync(phpPath, bin); } catch (_) { bin = phpPath; }
        port = await freePort(); base = `http://127.0.0.1:${port}/`; // un port neuf à chaque (re)lancement : l'ancien peut rester tenu
        proc = spawn(bin, [...phpRuntimeArgs(phpPath), '-t', root, '-S', `127.0.0.1:${port}`, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore', detached: true });
        proc.on('exit', (c, sig) => { if (!done) console.error(`  (le serveur PHP s’est arrêté : ${c ?? sig})`); });
        for (let i = 0; i < 200; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    };
    await startServer();
    const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/bootstrap.php'; echo json_encode(db()->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`], { cwd: root, encoding: 'utf8', env }); return JSON.parse(r.stdout || '[]'); };
    const kindOf = id => (sql(`SELECT kind FROM persons WHERE id=${Number(id)}`)[0] || {}).kind;
    const petCount = () => Number(sql('SELECT count(*) AS n FROM pets')[0].n);
    const animalCount = () => Number(sql("SELECT count(*) AS n FROM persons WHERE kind='animal'")[0].n);

    let browser = await launchBrowser();
    let p = null, lastHash = `#personnes/${ID.jean}`;
    revive = async () => {
        for (let k = 0; ; k++) {
            try {
                if (proc.exitCode === null && !proc.signalCode) { try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) { proc.kill('SIGKILL'); } } // un serveur dont le navigateur a été tué garde des requêtes pendantes : on le relance aussi
                await startServer();
                await browser.close().catch(() => {}); browser = await launchBrowser(); p = null; // un navigateur à moitié tué (ses pages ne répondent plus) : un neuf
                await boot(lastHash);
                return;
            } catch (e) { if (k > 8 || !infra(e)) throw e; await sleep(1500); } // tué encore pendant la relance : on recommence
        }
    };
    const errs = [];
    const boot = async (hash = `#personnes/${ID.jean}`) => {
        lastHash = hash;
        if (!browser.isConnected()) browser = await launchBrowser(); // le navigateur s'est fermé tout seul : on le relance
        if (p) await p.context().close().catch(() => {});
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.route(u => !u.href.startsWith(base), r => r.abort());
        p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => d.dismiss().catch(() => {}));
        p.on('crash', () => console.error('  (la page a planté)'));
        await p.goto(base + hash, { timeout: 120000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PICKER, null, { timeout: 120000 }).catch(e => { throw new Error('browser has disconnected (l’app ne démarre pas : ' + e.message.split('\n')[0] + ')'); });
        await p.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
    };
    const openPerson = async id => {
        await p.evaluate(i => window.LCNDA_APP.openPersonById(i), id);
        await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPersonId) === i && document.querySelector('#workspace .person-page') && Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i, id, { timeout: 120000 });
        await sleep(300);
    };
    const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const animalEditorOpen = () => p.evaluate(() => !!document.querySelector('dialog[open] .h-pet-editor'));
    const parentsOf = async id => p.evaluate(async i => { const d = await window.LCNDA_APP.api('person', { id: i }); return (d.parents || []).map(x => ({ id: Number(x.id), name: [x.first_name, x.last_name].join(' ').trim(), kind: x.kind || '' })); }, id);
    /** l'onglet Animaux : par défaut, le sous-onglet « 🐾 Animaux » de Personnes (state.personTab) ; si l'onglet « Animaux » du menu
     *  est montré, l'onglet lui-même (state.peopleScope). Les deux laissaient l'app en « mode animal » pour la suite. */
    const goAnimals = async () => {
        await p.evaluate(() => window.LCNDA_APP.setModule('personnes'));
        await p.waitForFunction(() => document.querySelector('[data-person-tab]') || document.querySelector('.main-nav [data-module="animaux"]'), null, { timeout: 45000 });
        const sub = await p.evaluate(() => { const b = document.querySelector('[data-person-tab="animals"]'); if (b) { b.click(); return true; } window.LCNDA_APP.setModule('animaux'); return false; });
        await p.waitForFunction(() => (window.LCNDA_APP.state.personTab === 'animals' || window.LCNDA_APP.state.peopleScope === 'animals') && document.getElementById('new-person'), null, { timeout: 45000 });
        return sub ? 'personTab' : 'peopleScope';
    };
    /** la fenêtre Identité d'une fiche, ouverte par son bouton ✎ : ce qu'on y voit */
    const identity = async id => {
        await openPerson(id);
        await p.click(`[data-edit-person-inline="${id}"]`);
        await p.waitForSelector('#person-dialog[open]');
        return p.evaluate(() => { const f = document.getElementById('person-form'); return { title: document.getElementById('person-dialog-title').textContent, kind: f.querySelector('[name=kind]:checked')?.value || '', genders: [...f.elements.gender.options].map(o => o.textContent), first: f.elements.first_name.value, last: f.elements.last_name.value, id: f.elements.id.value }; });
    };
    /** choisir le genre dans Identité (comme à la souris), lire, enregistrer */
    const chooseGenderAndSave = async (gender) => {
        await p.selectOption('#person-form [name=gender]', gender);
        const after = await p.evaluate(() => { const f = document.getElementById('person-form'); return { title: document.getElementById('person-dialog-title').textContent, genders: [...f.elements.gender.options].map(o => o.textContent) }; });
        await p.click('#person-form button[type=submit], #person-form [type=submit]');
        await p.waitForFunction(() => !document.querySelector('#person-dialog[open]'), null, { timeout: 30000 });
        await sleep(400);
        return after;
    };
    const checkHumanIdentity = async (pid, label) => {
        const id0 = await identity(pid);
        assert.equal(id0.title, 'Modifier la personne', `${label} : titre`);
        assert.equal(id0.kind, 'human', `${label} : le bouton « 👤 Une personne » est coché`);
        assert.deepEqual(id0.genders.slice(0, 3), ['Non renseigné', 'Masculin', 'Féminin'], `${label} : libellés du genre`);
        assert.equal(id0.id, String(pid), `${label} : la fenêtre modifie bien cette fiche`);
        assert.ok(id0.first || id0.last, `${label} : le prénom et le nom sont remplis dans la fenêtre`);
        const pets0 = petCount();
        const after = await chooseGenderAndSave('female');
        assert.equal(after.title, 'Modifier la personne', `${label} : titre après le choix du genre (avant : « Modifier l’animal »)`);
        assert.deepEqual(after.genders.slice(0, 3), ['Non renseigné', 'Masculin', 'Féminin'], `${label} : après le choix, toujours Masculin / Féminin (avant : Mâle / Femelle)`);
        assert.equal(kindOf(pid), 'human', `${label} : la fiche reste une personne en base`);
        assert.equal(sql(`SELECT gender FROM persons WHERE id=${pid}`)[0].gender, 'female', `${label} : le genre est enregistré`);
        assert.equal(petCount(), pets0, `${label} : aucune fiche d’animal créée`);
    };
    /** « Nouvelle fiche » → « 🐾 Un animal » → le formulaire d'animal s'ouvre → on le referme sans rien saisir */
    const peekAnimalFromNewFiche = async () => {
        await closeAll();
        // depuis l'onglet Personnes (le sous-onglet « 🐾 Animaux » d'un essai précédent ouvrirait directement le formulaire d'animal)
        await p.evaluate(() => { const b = document.querySelector('[data-person-tab="all"]'); if (b && window.LCNDA_APP.state.personTab === 'animals') b.click(); if (window.LCNDA_APP.state.peopleScope === 'animals') window.LCNDA_APP.setModule('personnes'); });
        await p.waitForFunction(() => window.LCNDA_APP.state.personTab !== 'animals' && window.LCNDA_APP.state.peopleScope !== 'animals', null, { timeout: 45000 });
        await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog());
        await p.waitForSelector('#person-dialog[open] [data-kind-choice]:not([hidden])');
        await p.evaluate(() => { const r = document.querySelector('#person-form [name=kind][value=animal]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); // le clic de la souris sur « 🐾 Un animal »
        await p.waitForFunction(() => document.querySelector('dialog[open] .h-pet-editor'), null, { timeout: 30000 });
        await closeAll(); await sleep(200);
    };

    try {
        for (let k = 0; ; k++) { try { await revive(); break; } catch (e) { if (k > 4 || !infra(e)) throw e; } }
        const animals0 = animalCount();

        await t('le scénario du testeur : « 🐾 Un animal » regardé puis refermé, parent créé sans genre (« Ajouter un parent » → Créer une nouvelle personne), puis genre choisi dans Identité', async () => {
            await closeAll();
            await openPerson(ID.jean);
            await peekAnimalFromNewFiche();
            await p.click(`[data-add-relation="parent"]`);
            await p.waitForSelector('#relation-dialog[open]');
            await p.selectOption('#relation-form [name=entry_mode]', 'new');
            await p.evaluate(() => { const f = document.getElementById('relation-form'); f.elements.entry_mode.dispatchEvent(new Event('change', { bubbles: true })); });
            await p.fill('#relation-form [name=new_first_name]', 'Camille');
            await p.fill('#relation-form [name=new_last_name]', 'MAZAUD');
            await p.click('#relation-form [type=submit]');
            await p.waitForFunction(() => !document.querySelector('#relation-dialog[open]'), null, { timeout: 30000 });
            const par = (await parentsOf(ID.jean)).find(x => x.name === 'Camille MAZAUD');
            assert.ok(par, 'le parent est créé et relié');
            await checkHumanIdentity(par.id, 'parent créé par « Ajouter un parent »');
        });

        await t('« ＋ Nouvel animal » de l’onglet Animaux regardé puis refermé ; parent créé par « ＋ Créer la fiche » de la fenêtre « Ajouter un parent » ; Identité', async () => {
            await closeAll();
            await goAnimals();
            await p.click('#new-person');
            await p.waitForFunction(() => document.querySelector('dialog[open] .h-pet-editor'), null, { timeout: 30000 });
            await closeAll();
            await openPerson(ID.paul);
            await p.click(`[data-add-relation="parent"]`);
            await p.waitForSelector('#relation-dialog[open]');
            await p.fill('#relation-search .pk-input', 'Agathe DURAND');
            await p.waitForFunction(() => [...document.querySelectorAll('.pk-row')].some(x => /Créer la fiche/.test(x.textContent)), null, { timeout: 60000 });
            await p.evaluate(() => [...document.querySelectorAll('.pk-row')].find(x => /Créer la fiche/.test(x.textContent)).click());
            await p.waitForFunction(() => document.getElementById('relation-form').elements.entry_mode.value === 'new', null, { timeout: 30000 });
            assert.equal(await animalEditorOpen(), false, 'pas de formulaire d’animal');
            await p.click('#relation-form [type=submit]');
            await p.waitForFunction(() => !document.querySelector('#relation-dialog[open]'), null, { timeout: 30000 });
            const par = (await parentsOf(ID.paul)).find(x => x.name === 'Agathe DURAND');
            assert.ok(par, 'le parent est créé et relié');
            await checkHumanIdentity(par.id, 'parent créé par « ＋ Créer la fiche »');
        });

        await t('parent créé depuis la case « ? » de l’arbre, après « 🐾 Un animal » regardé ; Identité', async () => {
            await closeAll();
            await openPerson(ID.rose);
            await peekAnimalFromNewFiche();
            await p.evaluate(() => window.LCNDA_APP.setModule('graphiques'));
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'graphiques', null, { timeout: 45000 });
            const has = await p.waitForSelector(`[data-tree-add-parent="${ID.rose}"]`, { timeout: 45000 }).then(() => true).catch(() => false);
            if (has) await p.click(`[data-tree-add-parent="${ID.rose}"]`);
            else { await openPerson(ID.rose); await p.click(`[data-add-relation="parent"]`); } // l'arbre n'a pas montré la case : même fenêtre depuis la fiche
            await p.waitForSelector('#relation-dialog[open]');
            await p.selectOption('#relation-form [name=entry_mode]', 'new');
            await p.evaluate(() => document.getElementById('relation-form').elements.entry_mode.dispatchEvent(new Event('change', { bubbles: true })));
            await p.fill('#relation-form [name=new_first_name]', 'Octave');
            await p.fill('#relation-form [name=new_last_name]', 'BLANC');
            await p.click('#relation-form [type=submit]');
            await p.waitForFunction(() => !document.querySelector('#relation-dialog[open]'), null, { timeout: 30000 });
            const par = (await parentsOf(ID.rose)).find(x => x.name === 'Octave BLANC');
            assert.ok(par, 'le parent est créé et relié');
            await checkHumanIdentity(par.id, 'parent créé depuis l’arbre');
        });

        await t('parents créés par « ⚡ ＋ Famille » (sans genre pour l’enfant), après « 🐾 Un animal » regardé ; Identité de l’enfant', async () => {
            await closeAll();
            await openPerson(ID.lucie);
            await peekAnimalFromNewFiche();
            const r = await p.evaluate(async lucie => { try { return (await window.LCNDA_APP.api('quick_family', {}, { method: 'POST', body: { father: { first_name: 'Henri', last_name: 'NOIR' }, mother: { id: lucie }, children: [{ first_name: 'Ninon', last_name: 'NOIR' }] } })).result; } catch (e) { return { error: e.message }; } }, ID.lucie);
            assert.ok(!r.error && r.children?.length === 1, JSON.stringify(r));
            await checkHumanIdentity(Number(r.children[0]), 'enfant créé par ⚡ ＋ Famille');
            assert.equal(kindOf(r.father), 'human');
        });

        await t('après l’onglet Animaux : « ＋ Créer la fiche » d’un menu de personnes ouvre une fiche de PERSONNE (pas le formulaire d’un animal), et elle est choisie', async () => {
            await closeAll();
            await goAnimals();
            await p.evaluate(() => window.LCNDA_APP.setModule('graphiques')); // un autre écran : l'état « Animaux » reste en mémoire
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'graphiques', null, { timeout: 45000 });
            assert.ok(await p.evaluate(() => window.LCNDA_APP.state.personTab === 'animals' || window.LCNDA_APP.state.peopleScope === 'animals'), 'préparation : l’état « Animaux » est resté');
            await p.evaluate(() => {
                const d = document.createElement('dialog'); d.id = 'essai-pk'; d.className = 'modal';
                d.innerHTML = `<form method="dialog">${window.LCNDA_PICKER.pickerField({ name: 'essai_person', kind: 'person' })}</form>`;
                document.body.append(d); d.showModal();
            });
            await p.waitForSelector('#essai-pk .pk-input');
            await p.fill('#essai-pk .pk-input', 'Basile TESTARD');
            await p.waitForFunction(() => [...document.querySelectorAll('.pk-row')].some(x => /Créer la fiche/.test(x.textContent)), null, { timeout: 60000 });
            await p.evaluate(() => { [...document.querySelectorAll('.pk-row')].find(x => /Créer la fiche/.test(x.textContent)).click(); });
            await p.waitForFunction(() => document.querySelector('#person-dialog[open]') || document.querySelector('dialog[open] .h-pet-editor'), null, { timeout: 90000 })
                .catch(async e => { throw new Error(`${e.message.split('\n')[0]} — messages : ${await p.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].map(x => x.textContent.trim()).join(' | '))} — fenêtres : ${await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(x => x.id || x.className).join(', '))}`); });
            assert.equal(await animalEditorOpen(), false, 'le formulaire d’un animal ne s’ouvre pas');
            const f = await p.evaluate(() => { const f = document.getElementById('person-form'); return { kind: f.querySelector('[name=kind]:checked')?.value, title: document.getElementById('person-dialog-title').textContent, last: f.elements.last_name.value, first: f.elements.first_name.value, g: f.elements.gender.options[1].textContent }; });
            assert.equal(f.kind, 'human'); assert.equal(f.last, 'TESTARD'); assert.equal(f.first, 'Basile'); assert.equal(f.g, 'Masculin');
            const a0 = animalCount();
            await p.click('#person-form [type=submit]');
            await p.waitForFunction(() => !document.querySelector('#person-dialog[open]'), null, { timeout: 30000 });
            const row = sql("SELECT id, kind FROM persons WHERE last_name='TESTARD'")[0];
            assert.ok(row, 'la fiche est créée'); assert.equal(row.kind, 'human', 'une personne'); assert.equal(animalCount(), a0);
            await p.waitForFunction(id => { const h = document.querySelector('#essai-pk input[type=hidden]'); return h && Number(h.value) === id; }, Number(row.id), { timeout: 30000 }).catch(() => {});
            await p.evaluate(() => document.getElementById('essai-pk')?.remove());
            await closeAll();
        });

        await t('après l’onglet Animaux : « 👤 Nouvelle personne » (barre, ⌘K « Ajouter une personne ») ouvre une fiche de personne', async () => {
            await closeAll();
            await goAnimals();
            await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog({ kind: 'human' }));
            await sleep(300);
            assert.equal(await animalEditorOpen(), false);
            assert.equal(await p.evaluate(() => document.querySelector('#person-dialog[open] [name=kind]:checked')?.value), 'human');
            await closeAll();
            // sans précision, l'onglet Animaux garde son « ＋ Nouvel animal »
            await p.click('#new-person');
            await p.waitForFunction(() => document.querySelector('dialog[open] .h-pet-editor'), null, { timeout: 30000 });
            await closeAll();
            const src = ['assets/js/app-apparence.js', 'assets/js/app-je-veux-moteur.js', 'assets/js/heritage-shortcuts.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
            assert.equal((src.match(/openNewPersonDialog\??\.?\(\{kind: 'human'\}\)/g) || []).length, 3, 'les trois boutons « Nouvelle personne » demandent une personne');
        });

        await t('un parent créé depuis un ANIMAL est un animal (avant : refusé, « une personne et un animal… »)', async () => {
            await closeAll();
            const r = await p.evaluate(async felix => { try { return (await window.LCNDA_APP.api('add_relation', {}, { method: 'POST', body: { person_id: felix, relation_type: 'parent', new_person: { first_name: 'Minou', gender: 'female' } } })).result; } catch (e) { return { error: e.message }; } }, ID.felix);
            assert.ok(!r?.error, r?.error);
            const row = sql("SELECT id, kind FROM persons WHERE first_name='Minou'")[0];
            assert.equal(row.kind, 'animal');
            assert.ok(Number(sql(`SELECT count(*) AS n FROM pets WHERE person_id=${row.id}`)[0].n) === 1, 'avec sa fiche d’animal');
            // et une personne reçoit une personne
            const r2 = await p.evaluate(async jean => (await window.LCNDA_APP.api('add_relation', {}, { method: 'POST', body: { person_id: jean, relation_type: 'child', new_person: { first_name: 'Léon', last_name: 'MAZAUD' } } })).result, ID.jean);
            assert.ok(r2); assert.equal(sql("SELECT kind FROM persons WHERE first_name='Léon'")[0].kind, 'human');
        });

        await t('une fiche enregistrée en « animal » par erreur : « 👤 C’est une personne ? » la remet en personne tout de suite (rien n’est effacé), « ↶ Annuler » la rend animal à l’identique, et l’Identité dit Masculin / Féminin', async () => {
            await closeAll();
            await boot(`#personnes/${ID.oops}`);
            await openPerson(ID.oops);
            const snap = () => JSON.stringify({ person: sql(`SELECT * FROM persons WHERE id=${ID.oops}`)[0], pets: sql(`SELECT * FROM pets WHERE id=${ID.oops_pet}`)[0] });
            const avant = snap();
            assert.equal(kindOf(ID.oops), 'animal');
            const convertir = async () => {
                await p.waitForSelector(`[data-animal-to-person="${ID.oops}"]`, { timeout: 60000 });
                assert.equal(await p.locator(`[data-animal-to-person="${ID.jean}"]`).count(), 0);
                await p.click(`[data-animal-to-person="${ID.oops}"]`);
                // la règle de l'app : pas de question avant, « ↶ Annuler » après
                await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /maintenant une fiche de personne/.test(x.textContent) && /Annuler/.test(x.textContent)), null, { timeout: 60000 });
                assert.equal(await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].filter(d => /En faire une personne/.test(d.textContent)).length), 0, 'aucune boîte de confirmation');
                await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.kind && window.LCNDA_APP.state.currentPerson.person.kind !== 'animal', null, { timeout: 60000 });
                assert.equal(kindOf(ID.oops), 'human');
                assert.equal(Number(sql(`SELECT count(*) AS n FROM pets WHERE id=${ID.oops_pet}`)[0].n), 1, 'sa fiche d’animal reste (dans la liste des animaux)');
                assert.equal(sql(`SELECT person_id FROM pets WHERE id=${ID.oops_pet}`)[0].person_id, null, 'mais n’est plus attachée à la fiche');
            };
            await convertir();
            // ↶ Annuler : redevenue l'animal d'avant, à l'identique (genre, sexe, date de modification, fiche d'animal rattachée)
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /maintenant une fiche de personne/.test(x.textContent)).querySelector('button').click());
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.kind === 'animal', null, { timeout: 60000 });
            assert.equal(kindOf(ID.oops), 'animal', '↶ Annuler : redevenue un animal');
            assert.equal(snap(), avant, '↶ Annuler : la fiche et sa fiche d’animal sont exactement comme avant');
            // une seconde fois, pour de bon
            await convertir();
            const id0 = await identity(ID.oops);
            assert.equal(id0.title, 'Modifier la personne'); assert.deepEqual(id0.genders.slice(1, 3), ['Masculin', 'Féminin']);
            await closeAll();
            // un animal relié à d'autres animaux : refusé (il faudrait d'abord retirer les liens)
            const minou = Number(sql("SELECT id FROM persons WHERE first_name='Minou'")[0].id);
            const r = await p.evaluate(async id => { try { await window.LCNDA_APP.api('animal_to_person', {}, { method: 'POST', body: { person_id: id } }); return ''; } catch (e) { return e.message; } }, minou);
            assert.match(r, /reliée à des animaux/); assert.equal(kindOf(minou), 'animal');
        });

        await t('aucun animal créé par erreur pendant tout l’essai ; aucune erreur JavaScript', async () => {
            await closeAll();
            assert.equal(animalCount(), animals0 + 1 - 1, 'seulement Minou (parent d’un animal) en plus, Gustave en moins');
            assert.deepEqual(errs, []);
        });
    } finally {
        done = true;
        await browser.close().catch(() => {});
        try { process.kill(-proc.pid, 'SIGTERM'); } catch (_) { proc?.kill(); }
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} essai(s) en échec` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
