#!/usr/bin/env node
'use strict';
/**
 * 🧽 Une fenêtre rouverte ne garde rien de l'ouverture d'avant (« état collé ») — app.js, heritage-more.js, heritage-profils.js.
 *   node tests/test-etat-colle.js
 *
 * Les fenêtres de index.php (Identité, événement, note, source, média, fiche en ligne, hypothèse, preuve, recensement, membre,
 * sépulture, dossier militaire, lien familial, enquête, battue…) sont les mêmes <form> rouverts à chaque fois. Un champ caché
 * (id, person_id…) n'est PAS vidé par form.reset() : s'il n'est pas remis à la main, la fenêtre suivante enregistre sur la
 * mauvaise fiche. Pour chaque fenêtre :
 *  A. on l'ouvre en modification sur la fiche 1 (ou dans un mode particulier : animal, souvenir sonore, lettre…), on la ferme sans
 *     enregistrer ;
 *  B. on « salit » en plus tous ses champs cachés (valeur 987654, comme si une ouverture ancienne les avait remplis) ;
 *  C. on la rouvre en création sur la fiche 2 → aucun champ caché ne garde 987654 ni l'id de la fiche 1 ; id vide ; person_id = fiche 2 ;
 *     titre, boutons radio, libellés, choix de fichiers, lignes ajoutées : ceux de B, rien de A.
 * Puis les cas précis trouvés : la ligne « 🧩 Cette personne était… » et les cases des blocs perso de la fiche 1 restaient dans
 * « Nouvelle fiche » (un clic changeait les profils de la fiche 1) ; « 🐾 Un animal » restait coché ; un média de battue gardait
 * « sons seulement » d'un témoignage et les correspondants d'une lettre.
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
const infra = e => /has been closed|ERR_CONNECTION_REFUSED|ERR_ABORTED|ERR_EMPTY_RESPONSE|ECONNRESET|socket hang up|Target crashed|browser has disconnected|fetch failed/i.test(String(e && e.message || e));
let revive = async () => {};
/** un essai ; navigateur ou serveur fermés de l'extérieur (machine chargée, autres essais) : on relance et on le refait */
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
const DIRT = '987654';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-etat-colle-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,'deceased','Meunier')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$I = ['a' => $per('Antoine', 'PREMIER', 'male'), 'b' => $per('Berthe', 'SECONDE', 'female')];
$pdo->exec('UPDATE persons SET show_military_block=1');
$pdo->prepare("INSERT INTO places(name, country) VALUES('Tulle', 'France')")->execute(); $pl = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, place_id) VALUES('person',?,?,1890,'3 mai 1890',?)")->execute([$I['a'], $tag('BIRT'), $pl]); $I['ev_a'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text) VALUES('person',?,?,1895,'1895')")->execute([$I['b'], $tag('BIRT')]); $I['ev_b'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Note d’Antoine', 'texte')")->execute([$I['a']]); $I['note_a'] = (int) $pdo->lastInsertId();
echo json_encode($I);`], { cwd: root, encoding: 'utf8', env });
    if (seed.status !== 0 || !/"a"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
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

    let browser = await launchBrowser();
    let p = null;
    const errs = [];
    const boot = async () => {
        if (!browser.isConnected()) browser = await launchBrowser();
        if (p) await p.context().close().catch(() => {});
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.route(u => !u.href.startsWith(base), r => r.abort());
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; try { localStorage.setItem('genealogie-tour-done', '1'); } catch (_) {} });
        p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.goto(base + `#personnes/${ID.a}`, { timeout: 120000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PICKER, null, { timeout: 120000 }).catch(e => { throw new Error('browser has disconnected (l’app ne démarre pas : ' + e.message.split('\n')[0] + ')'); });
    };
    revive = async () => {
        for (let k = 0; ; k++) {
            try {
                if (proc.exitCode === null && !proc.signalCode) { try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) { proc.kill('SIGKILL'); } } // un serveur dont le navigateur a été tué garde des requêtes pendantes : on le relance aussi
                await startServer();
                await browser.close().catch(() => {}); browser = await launchBrowser(); p = null; // un navigateur à moitié tué (ses pages ne répondent plus) : un neuf
                await boot();
                return;
            } catch (e) { if (k > 8 || !infra(e)) throw e; await sleep(1500); } // tué encore pendant la relance : on recommence
        }
    };
    const openPerson = async id => {
        await p.evaluate(i => window.LCNDA_APP.openPersonById(i), id);
        await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('#workspace .person-page'), id, { timeout: 60000 });
        await sleep(400);
    };
    const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    /** salit tous les champs cachés d'un formulaire (comme une ouverture ancienne) */
    const dirty = sel => p.evaluate(([s, v]) => { const f = document.querySelector(s); [...f.querySelectorAll('input[type=hidden][name]')].forEach(i => { if (!/^(heritage_flags|config|module)$/.test(i.name)) i.value = v; }); }, [sel, DIRT]);
    /** l'état d'un formulaire ouvert : champs cachés, titre */
    const hiddenOf = sel => p.evaluate(s => { const f = document.querySelector(s); return Object.fromEntries([...f.querySelectorAll('input[type=hidden][name]')].map(i => [i.name, i.value])); }, sel);
    const clickOpen = async (attrSel, dlgSel) => {
        await p.waitForSelector(attrSel, { state: 'attached', timeout: 30000 });
        await p.evaluate(s => document.querySelector(s).click(), attrSel);
        await p.waitForSelector(`${dlgSel}[open]`, { timeout: 30000 });
        await sleep(250);
    };
    /** la fenêtre ouverte en création pour la fiche 2 ne garde aucun champ caché sali, ni l'id de la fiche 1 */
    const checkClean = (h, label, { personField = 'person_id', idField = 'id' } = {}) => {
        const left = Object.entries(h).filter(([, v]) => v === DIRT).map(([k]) => k);
        assert.deepEqual(left, [], `${label} : champs cachés restés d’une ouverture précédente : ${left.join(', ')}`);
        if (idField in h) assert.equal(h[idField], '', `${label} : « ${idField} » vide en création (sinon on modifie la fiche d’avant)`);
        if (personField in h) assert.equal(Number(h[personField]), ID.b, `${label} : « ${personField} » = la fiche ouverte`);
        assert.ok(!Object.entries(h).some(([k, v]) => /(^|_)id$/.test(k) && k !== personField && Number(v) === ID.a), `${label} : l’id de la fiche 1 ne traîne nulle part`);
    };

    try {
        for (let k = 0; ; k++) { try { await revive(); break; } catch (e) { if (k > 4 || !infra(e)) throw e; } }
        // A. les fenêtres de la fiche 1, en modification
        const CASES = [
            // [nom, bouton (fiche 1, modification), bouton (fiche 2, création), formulaire]
            ['Identité → Nouvelle fiche', `[data-edit-person-inline="${ID.a}"]`, null, '#person-form', { personField: '-' }],
            ['Note', `[data-edit-note="${ID.note_a}"]`, '[data-add-note-inline]', '#note-form'],
            ['Événement', '[data-edit-event]', '[data-add-event-inline]', '#event-form'],
            ['Source', '[data-add-source-inline]', '[data-add-source-inline]', '#source-form'],
            ['Média', '[data-add-correspondence-inline]', '[data-add-media-inline]', '#media-form'],
            ['Fiche en ligne', '[data-add-online-sheet]', '[data-add-online-sheet]', '#online-sheet-form'],
            ['Lien familial', '[data-add-relation="child"]', '[data-add-relation="parent"]', '#relation-form', { idField: 'related_id' }],
            ['Dossier militaire', '[data-edit-military]', '[data-edit-military]', '#military-form'],
            ['Sépulture', '[data-edit-grave]', '[data-edit-grave]', '#grave-form', { idField: 'grave_id' }],
            ['Enquête', '[data-new-investigation]', '[data-new-investigation]', '#investigation-form'],
        ];
        const seen = [];
        for (const [name, openA, openB, form, opt] of CASES) {
            await t(`${name} : rouverte pour la fiche 2, elle ne garde rien de la fiche 1`, async () => {
                await openPerson(ID.a);
                const dlg = await p.evaluate(s => '#' + document.querySelector(s).closest('dialog').id, form);
                const hasA = await p.locator(openA).count();
                if (!hasA) { seen.push(`${name} (bouton absent sur la fiche)`); return; }
                await clickOpen(openA, dlg); await closeAll();
                await openPerson(ID.b);
                await dirty(form);
                if (openB && !(await p.locator(openB).count())) { seen.push(`${name} (bouton absent sur la fiche 2)`); return; }
                if (openB) await clickOpen(openB, dlg);
                else { await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog()); await p.waitForSelector(`${dlg}[open]`); }
                const h = await hiddenOf(form);
                checkClean(h, name, opt || {});
                seen.push(name);
                await closeAll();
            });
        }

        await t('« Nouvelle fiche » après l’Identité de la fiche 1 : ni la ligne « 🧩 Cette personne était… », ni les cases des blocs perso de la fiche 1, ni « 🐾 Un animal » coché', async () => {
            await openPerson(ID.a);
            await p.evaluate(() => { const f = document.getElementById('person-form'); f.querySelector('.person-heritage-flags')?.insertAdjacentHTML('beforeend', '<div class="h-cb-flags" data-cb-person="' + window.LCNDA_APP.state.currentPersonId + '"><label><input type="checkbox" data-cb-flag="1" checked> essai</label></div>'); });
            await clickOpen(`[data-edit-person-inline="${ID.a}"]`, '#person-dialog');
            await p.waitForFunction(() => document.querySelector('#person-form [data-pf-formrow]') || true);
            await closeAll();
            // l'animal regardé puis refermé
            await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog());
            await p.evaluate(() => { const r = document.querySelector('#person-form [name=kind][value=animal]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
            await sleep(500); await closeAll();
            await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog());
            await p.waitForSelector('#person-dialog[open]');
            const s = await p.evaluate(() => { const f = document.getElementById('person-form'); return { pf: !!f.querySelector('[data-pf-formrow]'), cb: !!f.querySelector('.h-cb-flags'), kind: f.querySelector('[name=kind]:checked')?.value, title: document.getElementById('person-dialog-title').textContent, id: f.elements.id.value, first: f.elements.first_name.value, occ: f.elements.occupation.value }; });
            assert.equal(s.pf, false, 'la ligne des profils de la fiche 1 (son bouton modifiait les profils de la fiche 1)');
            assert.equal(s.cb, false, 'les cases des blocs perso de la fiche 1');
            assert.equal(s.kind, 'human'); assert.match(s.title, /^Nouvelle (fiche|personne)$/, 'titre d’une création de personne (pas « Modifier… », pas « Nouvel animal »)'); assert.equal(s.id, ''); assert.equal(s.first, ''); assert.equal(s.occ, '');
            await closeAll();
            // l'Identité de la fiche 2 après : ses champs à elle (l'ancienne erreur de commentaire laissait tout vide ou ceux de la fiche 1)
            await openPerson(ID.b);
            await clickOpen(`[data-edit-person-inline="${ID.b}"]`, '#person-dialog');
            const b = await p.evaluate(() => { const f = document.getElementById('person-form'); return { id: f.elements.id.value, first: f.elements.first_name.value, last: f.elements.last_name.value, g: f.elements.gender.value, kind: f.querySelector('[name=kind]:checked')?.value, title: document.getElementById('person-dialog-title').textContent, cb: f.querySelector('.h-cb-flags')?.dataset.cbPerson || '' }; });
            assert.deepEqual({ ...b, cb: b.cb && Number(b.cb) !== ID.b ? 'autre' : '' }, { id: String(ID.b), first: 'Berthe', last: 'SECONDE', g: 'female', kind: 'human', title: 'Modifier la personne', cb: '' });
            await closeAll();
        });

        await t('enregistrer une fiche neuve ne touche jamais les blocs perso cochés d’une autre fiche (heritage-more.js)', async () => {
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-more.js'), 'utf8');
            assert.match(src, /Number\(box\.dataset\.cbPerson\) !== Number\(saved\?\.id\)/);
        });

        await t('média d’une battue après « témoignage / souvenir » puis « correspondance » : tous les fichiers sont acceptés, aucun correspondant d’avant', async () => {
            await openPerson(ID.a);
            await clickOpen('[data-add-memory-inline]', '#media-dialog');
            assert.match(await p.evaluate(() => document.getElementById('media-files-input').getAttribute('accept')), /^audio/);
            await closeAll();
            await clickOpen('[data-add-correspondence-inline]', '#media-dialog');
            await p.evaluate(() => { document.getElementById('media-correspondent-value').value = JSON.stringify(['Jules LETTRE']); });
            await closeAll();
            await p.evaluate(() => window.LCNDA_APP.openBattueMediaDialog({ id: 5, title: 'Registre' }));
            await p.waitForSelector('#media-dialog[open]');
            const m = await p.evaluate(() => ({ accept: document.getElementById('media-files-input').getAttribute('accept'), corr: document.getElementById('media-correspondent-value').value, person: document.querySelector('#media-form [name=person_id]').value, title: document.getElementById('media-dialog-title').textContent }));
            assert.match(m.accept, /image/, 'les photos sont acceptées (avant : sons seulement, gardé du témoignage)');
            assert.equal(m.corr, '[]', 'aucun correspondant gardé de la lettre');
            assert.equal(m.person, ''); assert.equal(m.title, 'Ajouter des médias');
            await closeAll();
            await clickOpen('[data-add-correspondence-inline]', '#media-dialog');
            await p.evaluate(() => { document.getElementById('media-correspondent-value').value = JSON.stringify(['Jules LETTRE']); });
            await closeAll();
            await p.evaluate(id => window.LCNDA_APP.openInvestigationUploadDialog(1, id, [], []), ID.b);
            await p.waitForSelector('#media-dialog[open]');
            assert.equal(await p.evaluate(() => document.getElementById('media-correspondent-value').value), '[]');
            await closeAll();
        });

        await t('une note enregistrée après avoir regardé celle de la fiche 1 va bien sur la fiche 2 (et ne remplace pas la note 1)', async () => {
            await openPerson(ID.a);
            await clickOpen(`[data-edit-note="${ID.note_a}"]`, '#note-dialog'); await closeAll();
            await openPerson(ID.b);
            await clickOpen('[data-add-note-inline]', '#note-dialog');
            await p.evaluate(() => { const f = document.getElementById('note-form'); if (f.elements.title) f.elements.title.value = 'Note de Berthe'; const b = f.elements.body || f.querySelector('textarea'); b.value = 'texte de Berthe'; });
            await p.evaluate(() => document.getElementById('note-form').requestSubmit());
            await p.waitForFunction(() => !document.querySelector('#note-dialog[open]'), null, { timeout: 30000 });
            await sleep(500);
            const rows = sql("SELECT id, entity_id AS person_id, title FROM notes WHERE entity_type='person' ORDER BY id");
            assert.equal(rows.find(r => Number(r.id) === ID.note_a).title, 'Note d’Antoine', 'la note 1 n’est pas remplacée');
            assert.ok(rows.some(r => Number(r.person_id) === ID.b), 'la nouvelle note est sur la fiche 2');
        });

        await t('aucune erreur JavaScript ; au moins 9 des 10 fenêtres vraiment essayées', async () => { assert.deepEqual(errs, []); assert.ok(seen.filter(x => !/absent/.test(x)).length >= 9, seen.join(' · ')); });
        console.log(`  fenêtres vérifiées : ${seen.join(' · ')}`);
    } finally {
        done = true;
        await browser.close().catch(() => {});
        try { process.kill(-proc.pid, 'SIGTERM'); } catch (_) { proc?.kill(); }
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} essai(s) en échec` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
