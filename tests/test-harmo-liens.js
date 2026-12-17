'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔗 Harmonisation 32 — les liens entre outils (assets/js/app-liens-outils.js, lib/liens_outils.php) :
 *     node tests/test-harmo-liens.js
 * 1. Sans navigateur : fichiers chargés (index.php, ?v=), points d'accroche dans chaque outil, textes traduits, FAQ, aucune
 *    boîte du navigateur (confirm / prompt / alert), jamais « Personne #id ».
 * 2. Serveur + navigateur (si PHP et Playwright sont là) : un GET n'écrit rien (pas de table tool_links), puis chaque passage :
 *    📝 note → 📒 Journal / ⏰ rappel / 📌 piste (une seule fois, ↶ retire), 🤖 piste auto → 📌 piste d'enquête, 💶 pièce d'enquête → budget
 *    (sur clic, pas deux fois, ↗ dans la liste du budget), ⚖️ dossier d'héritiers ↔ 📜 actes anciens, 📚 Atelier « Enquête » ↔ 🔎 enquête
 *    (Relier / Non merci retenu), 🤔 hypothèse : « Montrée aussi dans » + ✅ dossier de preuve, 📇 modèles 🚗 / 🔎 / 📅 (le vrai outil
 *    d'abord, 📤 copie sans doublon), 👤 « C'est peut-être … ? » (jamais une fiche confidentielle). 1440 px clair et 390 px sombre,
 *    rien ne déborde, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0;
const steps = [];
const step = (name, fn) => steps.push([name, fn]);

/* ── 1. Sans navigateur ── */
const MOD = read('assets/js/app-liens-outils.js');
step('les fichiers sont chargés par index.php (avec ?v=) et le code est valide', () => {
    const idx = read('index.php');
    assert.match(idx, /assets\/js\/app-liens-outils\.js\?v=\d+/);
    assert.match(idx, /assets\/css\/liens-outils\.css\?v=\d+/);
    assert.ok(idx.indexOf('app-liens-outils.js') > idx.indexOf('app-notes-rapides.js'), 'après les notes rapides');
    assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-liens-outils.js')]).status, 0);
    assert.match(read('api.php'), /str_starts_with\(\$action, 'lio_'\).*lib\/liens_outils\.php/);
});
step('chaque outil a son point d’accroche (rien de recréé : les pièces communes sont reprises)', () => {
    const hooks = {
        'assets/js/app-notes-rapides.js': ['liensOutils?.noteMenuItems', 'liensOutils?.decorateNotes'],
        'assets/js/heritage-pistes-auto.js': ['liensOutils?.pisteAutoHtml'],
        'assets/js/heritage-enquete-perso.js': ['liensOutils?.budgetChip'],
        'assets/js/app-listes.js': ['data-lio-open="investigation:'],
        'assets/js/heritage-successoral.js': ['liensOutils?.succCase'],
        'assets/js/heritage-successions.js': ['liensOutils?.succAct'],
        'assets/js/heritage-research.js': ['liensOutils?.atelierBanner'],
        'assets/js/heritage-hypotheses.js': ['liensOutils?.hypoSlot'],
        'assets/js/heritage-preuve.js': ['liensOutils?.proofSlot'],
        'assets/js/heritage-more.js': ['liensOutils.templateGate'],
        'assets/js/heritage-records.js': ['liensOutils?.recordsCopy'],
        'lib/pistes_auto.php': ['lio_pistes_kept'],
        'api.php': ['lio_budget_from'],
    };
    for (const [f, list] of Object.entries(hooks)) for (const h of list) assert.ok(read(f).includes(h), `${f} : ${h}`);
    // les pièces communes : piste par ouc_make_lead, enquête choisie par chooseInvestigation, ↶ par undoToast, menus par menuAt
    const php = read('lib/liens_outils.php');
    for (const fn of ['ouc_make_lead(', 'save_research_budget_item(', 'save_standalone_reminder(', 'tl_note_save(', 'preuve_save_case(', 'save_atelier_item(', 'save_field_trip(', 'save_archive_visit_plan(', 'hypothesis_compare_data(']) assert.ok(php.includes(fn), fn);
    for (const fn of ['chooseInvestigation', 'undoToast', 'menuAt']) assert.ok(MOD.includes(fn), fn);
});
step('ni confirm(), ni prompt(), ni alert(), ni « Personne #id » ; la table n’est créée que dans un POST', () => {
    assert.ok(!/\b(confirm|prompt|alert)\s*\(/.test(MOD.replace(/confirmBox/g, '')), 'boîte du navigateur');
    assert.ok(!/Personne #|fiche n°/i.test(MOD + read('lib/liens_outils.php')));
    const php = read('lib/liens_outils.php');
    const creates = php.split('\n').map((l, i) => [i, l]).filter(([, l]) => /CREATE TABLE/.test(l));
    assert.equal(creates.length, 1); assert.ok(/lio_ensure\(\$pdo\);\n\s*json_response\(match \(\$action\) \{\n\s*'lio_note_to'/.test(php), 'lio_ensure seulement avant les POST');
});
step('tous les textes affichés sont dans les fichiers de langue (en, es, de, it, pt, pl, nl)', () => {
    const keys = new Set([...MOD.matchAll(/\bT\(\s*'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
    for (const c of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
        const j = JSON.parse(read(`assets/i18n/${c}.json`));
        const miss = [...keys].filter(k => j[k] == null);
        assert.deepEqual(miss, [], c);
    }
});
step('FAQ : une question par lien, traduite, et les versions montées ensemble', () => {
    const more = read('assets/js/heritage-more.js');
    for (const q of ['Comment faire d’une note rapide une page du Journal, un rappel ou une piste ?', 'Comment garder une piste trouvée automatiquement dans une enquête ?',
        'Comment mettre le coût d’une pièce d’enquête dans le Budget de recherche ?', 'Pourquoi un dossier d’héritiers me parle des actes anciens (et l’inverse) ?',
        'Que veut dire « Il y a aussi une enquête » dans un projet de l’Atelier ?', 'Où une même hypothèse est-elle montrée, et comment en faire un dossier de preuve ?',
        'Que veut dire « C’est peut-être … ? » sous un champ Qui, Personne ou Témoin ?']) assert.ok(more.includes(q), q);
    const v = Number(more.match(/FAQ_I18N_V = (\d+)/)[1]), w = Number(read('scripts/build-faq-i18n.js').match(/const VERSION = (\d+)/)[1]);
    assert.equal(v, w); assert.ok(v >= 94);
    for (const c of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) assert.equal(read(`assets/i18n/faq/src/${c}/liens-outils.tsv`).trim().split('\n').length, 8, c);
});

/* ── 2. Serveur et navigateur ── */
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-harmo-liens-'));
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const phpRun = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) });

(async () => {
    for (const [name, fn] of steps) { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } }
    if (!phpPath || !chromium) { console.log('— navigateur : PHP ou Playwright absent, partie sautée'); process.exit(failed ? 1 : 0); }
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const circuits = JSON.stringify({ fields: [{ key: 'a', type: 'text', label: 'Nom' }, { key: 'b', type: 'place', label: 'Point de départ' }, { key: 'c', type: 'date', label: 'Du' }, { key: 'd', type: 'date', label: 'Au' },
        { key: 'e', type: 'steps', label: 'Étapes', fields: [{ key: 's1', type: 'number', label: 'Jour' }, { key: 's2', type: 'text', label: 'Titre' }, { key: 's3', type: 'place', label: 'Lieu' }] }], record: { status: true } });
    const projets = JSON.stringify({ fields: [{ key: 'q', type: 'text', label: 'Question' }, { key: 'p', type: 'person', label: 'Personne concernée' },
        { key: 'st', type: 'steps', label: 'Pistes à suivre', fields: [{ key: 'pi', type: 'text', label: 'Piste' }, { key: 'oc', type: 'text', label: 'Où chercher' }, { key: 're', type: 'select', label: 'Résultat' }] }], record: { status: true } });
    const r = phpRun(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','Mazaud','male','deceased'),('Marie','Lacombe','female','deceased'),('Pierre','Durand','male','deceased')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Paul','Valombre','male','deceased',1)"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/notes_rapides.php'; qnote_ensure($pdo);
$pdo->exec("INSERT INTO investigations(person_id,title,question,status) VALUES(1,'Les parents de Jean MAZAUD','Qui sont ses parents ?','open')");
$pdo->exec("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(1,'lead','Copie d’acte aux archives de la Corrèze','to_explore')");
$pdo->exec("INSERT INTO quick_notes(body,ctx_module,ctx_person_id) VALUES('Chercher le mariage MAZAUD à Tulle'||char(10)||'vers 1840, registres paroissiaux','personnes',1)");
$pdo->exec("INSERT INTO quick_notes(body,ctx_module,ctx_investigation_id,ctx_title) VALUES('Écrire aux archives de Brive','enquetes',1,'Les parents de Jean MAZAUD')");
successions_schema($pdo); successoral_schema($pdo);
$pdo->exec("INSERT INTO succession_acts(kind,title,year,date_text) VALUES('testament','Testament de Jean MAZAUD',1908,'3 mars 1908')");
$pdo->exec("INSERT INTO succession_people(act_id,person_id,zone) VALUES(1,1,'main')");
$pdo->exec("INSERT INTO succ_cases(number,title,deceased_id,state) VALUES('1','Succession de Jean MAZAUD',1,'ouvert')");
$pdo->exec("INSERT INTO atelier_projects(title,kind,icon) VALUES('Les parents de Jean MAZAUD','enquete','🔎')");
hypothesis_compare_schema($pdo);
$pdo->exec("INSERT INTO hypotheses(person_id,type,title,status) VALUES(1,'other','Qui est le père de Jean ?','open'),(1,'other','Qui est le père de Jean ?','open')");
$pdo->exec("INSERT INTO hypothesis_options(hypothesis_id,label) VALUES(1,'Pierre DURAND'),(1,'Un VALOMBRE')");
$pdo->exec("INSERT INTO hypothesis_proofs(hypothesis_id,option_id,stance,weight,ref_text) VALUES(1,1,'for',3,'Acte de baptême de Tulle'),(1,1,'against',1,'Âge un peu juste'),(1,2,'for',1,'Tradition familiale')");
$pdo->exec("UPDATE hypotheses SET chosen_option_id=1, status='confirmed' WHERE id=1");
$s = $pdo->prepare("INSERT INTO custom_lists(name,icon,source,definition_json) VALUES(?,?,'records',?)");
$s->execute(['Mes circuits','🚗',${JSON.stringify(circuits)}]); $s->execute(['Mes projets','🔎',${JSON.stringify(projets)}]);
$pdo->exec("INSERT INTO custom_list_records(list_id,data_json) VALUES(1,'{\"a\":\"Sur les traces des MAZAUD\",\"b\":{\"text\":\"Brive\"},\"c\":\"2027-05-01\",\"e\":[{\"s1\":1,\"s2\":\"Église de Naves\",\"s3\":{\"text\":\"Naves\"},\"done\":true}]}')");
$pdo->exec("INSERT INTO custom_list_records(list_id,data_json) VALUES(2,'{\"q\":\"Qui est la mère de Marie LACOMBE ?\",\"p\":2,\"st\":[{\"pi\":\"Registres de Tulle\",\"re\":\"Trouvé\"}]}'),(2,'{\"q\":\"Sans personne\"}')");
require_once 'lib/pistes_auto.php'; pst_schema($pdo);
$pdo->exec("INSERT INTO pistes(person_id,src,rec_key,score,title,url,data) VALUES(1,'oa','k1',82,'Naissance de Jean MAZAUD','https://example.org/acte/1','{\"why\":[[\"ok\",\"même nom\"]],\"archive\":\"AD Corrèze\"}')");
echo 'ok';`);
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    const hasTable = () => phpRun(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo $p->query("SELECT count(*) FROM sqlite_master WHERE name='tool_links'")->fetchColumn();`).stdout.trim();
    const browser = await chromium.launch();
    try {
        for (const [w, dark] of [[1440, false], [390, true]]) {
            const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
            const p = await ctx.newPage(); const errors = [];
            p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|422|409/.test(m.text())) errors.push(m.text()); });
            await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(1800);
            if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const tag = `${w}${dark ? '-sombre' : ''}`;
            const api = (action, q = {}, body = null) => p.evaluate(async ([a, q, b]) => { try { return await window.LCNDA_APP.api(a, q, b ? { method: 'POST', body: b } : {}); } catch (e) { return { __error: e.message || String(e) }; } }, [action, q, body]);
            const L = () => p.evaluate(() => !!window.LCNDA_EXT?.liensOutils);
            const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const noOverflow = async what => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(o.sw <= o.iw + 1, `${what} : ${o.sw} > ${o.iw}`); };

            if (!dark) {
                await t(`${tag} les GET répondent vide et n’écrivent rien (pas de table tool_links)`, async () => {
                    assert.ok(await L());
                    const a = await api('lio_links', { src: 'note', keys: '1,2' }); assert.deepEqual(a.links, {});
                    await api('lio_succ', { case_id: 1 }); await api('lio_atelier', { project_id: 1 }); await api('lio_hypo', { hypothesis_id: 1 }); await api('lio_name', { q: 'Jean Mazaud' });
                    assert.equal(hasTable(), '0');
                });
                await t(`${tag} 📝 note → 📒 Journal, une seule fois ; ↶ retire la page ; ⏰ rappel ; 📌 piste de l’enquête où elle a été écrite`, async () => {
                    const j = await api('lio_note_to', {}, { note_id: 1, to: 'journal' });
                    assert.equal(j.link.kind, 'journal'); assert.equal(j.link.title, 'Chercher le mariage MAZAUD à Tulle');
                    const again = await api('lio_note_to', {}, { note_id: 1, to: 'journal' }); assert.match(again.__error || '', /déjà dans le Journal/);
                    assert.equal((await api('lio_links', { src: 'note', keys: '1' })).links['1'].length, 1);
                    await api('lio_undo', {}, { link_id: j.link.link_id });
                    assert.deepEqual((await api('lio_links', { src: 'note', keys: '1' })).links, {});
                    const bad = await api('lio_note_to', {}, { note_id: 1, to: 'reminder', due: 'demain' }); assert.match(bad.__error || '', /date du rappel/);
                    const rm = await api('lio_note_to', {}, { note_id: 1, to: 'reminder', due: '2027-03-15' }); assert.equal(rm.link.kind, 'reminder');
                    const ld = await api('lio_note_to', {}, { note_id: 2, to: 'lead' }); assert.match(ld.__error || '', /enquête/);
                    const ld2 = await api('lio_note_to', {}, { note_id: 2, to: 'lead', investigation_id: 1 }); assert.equal(ld2.link.investigation_id, 1); assert.equal(ld2.link.investigation_title, 'Les parents de Jean MAZAUD');
                    const qn = await api('qnote_list'); assert.equal(qn.notes.length, 2, 'les notes restent');
                });
                await t(`${tag} 📝 menu ⋯ d’une note : les trois choix, et « ↗ » vers ce qu’elle est devenue`, async () => {
                    await p.evaluate(() => window.LCNDA_EXT.notesRapides.open()); await p.waitForSelector('.qn-win [data-qn-id="1"]', { timeout: 15000 });
                    await p.waitForFunction(() => document.querySelector('.qn-win [data-qn-id="1"] .lio-became'), null, { timeout: 8000 });
                    assert.match(await p.textContent('.qn-win [data-qn-id="1"] .lio-became'), /Rappel/);
                    await p.click('.qn-win [data-qn-id="1"] [data-qn-more]'); await p.waitForTimeout(300);
                    const labels = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].filter(x => x.getBoundingClientRect().width).map(x => x.textContent.trim()));
                    assert.ok(labels.some(l => /Mettre dans le Journal/.test(l)), labels.join(' | '));
                    assert.ok(labels.some(l => /piste/.test(l)), labels.join(' | '));
                    assert.ok(!labels.some(l => /En faire un rappel/.test(l)), 'déjà un rappel : le choix ne revient pas');
                    await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => /Mettre dans le Journal/.test(x.textContent))?.click());
                    await p.waitForFunction(() => /Journal/.test(document.querySelector('.qn-win [data-qn-id="1"] .lio-became')?.textContent || ''), null, { timeout: 8000 });
                    await p.evaluate(() => window.LCNDA_EXT.notesRapides.close());
                });
                await t(`${tag} 🤖 piste auto → « 📌 Garder comme piste » dans l’enquête choisie ; la liste le dit ; ↶ retire`, async () => {
                    const k = await api('lio_auto_keep', {}, { piste_id: 1, investigation_id: 1 });
                    assert.equal(k.link.kind, 'lead'); assert.equal(k.link.investigation_id, 1);
                    const l = await api('pistes_list', { status: 'new' }); const row = l.rows.find(x => x.id === 1);
                    assert.equal(row.kept.investigation_title, 'Les parents de Jean MAZAUD');
                    assert.match(await p.evaluate(r => window.LCNDA_EXT.liensOutils.pisteAutoHtml(r), row), /Gardée comme piste/);
                    assert.match(await p.evaluate(r => window.LCNDA_EXT.liensOutils.pisteAutoHtml({ ...r, kept: null }), row), /data-lio-keep="1"/);
                    assert.match((await api('lio_auto_keep', {}, { piste_id: 1, investigation_id: 1 })).__error || '', /déjà gardée/);
                    await api('lio_undo', {}, { link_id: k.link.link_id });
                    assert.ok(!(await api('pistes_list', { status: 'new' })).rows.find(x => x.id === 1).kept);
                });
                await t(`${tag} 💶 pièce d’enquête → budget seulement sur clic, pas deux fois, et ↗ vers l’enquête dans la liste du budget`, async () => {
                    assert.match(await p.evaluate(() => { const d = document.createElement('div'); d.className = 'investigation-item'; d.innerHTML = '<div class="investigation-item-actions"></div>'; document.body.appendChild(d); window.LCNDA_EXT.liensOutils.budgetChip(d, { item_id: 1, cost: '12,50 €', depot: 'AD de la Corrèze' }); const h = d.innerHTML; d.remove(); return h; }), /Ajouter au budget/);
                    const b = await api('lio_budget_add', {}, { item_id: 1, cost: '12,50 €', depot: 'AD de la Corrèze' });
                    assert.equal(b.amount, 12.5); assert.equal(b.category, 'acte_payant');
                    assert.match((await api('lio_budget_add', {}, { item_id: 1, cost: '12,50 €' })).__error || '', /déjà dans le budget/);
                    await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.listType = 'research_budget'; await A.setModule('listes'); });
                    await p.waitForSelector('[data-lio-open="investigation:1"]', { timeout: 15000 });
                    const st = await p.evaluate(async () => { const d = document.createElement('div'); d.className = 'investigation-item'; d.innerHTML = '<div class="investigation-item-actions"></div>'; document.body.appendChild(d); window.LCNDA_EXT.liensOutils.budgetChip(d, { item_id: 1, cost: '12,50 €' }); await new Promise(r => setTimeout(r, 900)); const h = d.textContent; d.remove(); return h; });
                    assert.match(st, /Au budget/);
                });
                await t(`${tag} ⚖️ dossier d’héritiers ↔ 📜 actes anciens : une ligne avec ↗, des deux côtés`, async () => {
                    const c = await api('lio_succ', { case_id: 1 }); assert.equal(c.acts.length, 1); assert.equal(c.acts[0].kind, 'testament'); assert.equal(c.person.name, 'Jean MAZAUD');
                    const a = await api('lio_succ', { act_id: 1 }); assert.equal(a.cases.length, 1); assert.equal(a.cases[0].person, 'Jean MAZAUD');
                    await p.evaluate(() => { const s = document.createElement('section'); s.id = 'lio-t'; s.innerHTML = '<header>x</header>'; document.body.appendChild(s); window.LCNDA_EXT.liensOutils.succCase(s, { id: 1 }); });
                    await p.waitForSelector('#lio-t .lio-banner[data-lio-succ] [data-lio-open="succ_act:1"]', { timeout: 8000 });
                    assert.match(await p.textContent('#lio-t .lio-banner'), /un acte ancien pour Jean MAZAUD/);
                    await p.evaluate(() => document.getElementById('lio-t').remove());
                });
                await t(`${tag} 📚 Atelier « Enquête » : « Relier » met l’enquête dans le projet, ↶ défait, « Non merci » est retenu`, async () => {
                    const g = await api('lio_atelier', { project_id: 1 }); assert.equal(g.ask.id, 1);
                    const x = await api('lio_atelier_choice', {}, { project_id: 1, investigation_id: 1, choice: 'link' }); assert.ok(x.item_id > 0);
                    assert.equal((await api('lio_atelier', { project_id: 1 })).linked.id, 1);
                    await api('lio_undo', {}, { link_id: x.link_id });
                    assert.equal((await api('lio_atelier', { project_id: 1 })).ask.id, 1, 'de nouveau proposé');
                    const no = await api('lio_atelier_choice', {}, { project_id: 1, investigation_id: 1, choice: 'no' });
                    assert.equal((await api('lio_atelier', { project_id: 1 })).refused, true);
                    await api('lio_undo', {}, { link_id: no.link_id });
                    await p.evaluate(() => { const s = document.createElement('section'); s.id = 'lio-at'; s.innerHTML = '<header class="h-at-head">x</header>'; document.body.appendChild(s); window.LCNDA_EXT.liensOutils.atelierBanner(s.firstChild, { id: 1, kind: 'enquete' }); });
                    await p.waitForSelector('#lio-at [data-lio-atlink="1"]', { timeout: 8000 });
                    await p.evaluate(() => document.getElementById('lio-at').remove());
                });
                await t(`${tag} 🤔 hypothèse : « Montrée aussi dans », ✅ dossier de preuve avec la réponse retenue et ses preuves`, async () => {
                    const h = await api('lio_hypo', { hypothesis_id: 1 }); assert.ok(h.places.some(x => x.kind === 'hypothesis' && x.id === 2)); assert.equal(h.proof, null);
                    const pr = await api('lio_hypo_proof', {}, { hypothesis_id: 1 }); assert.equal(pr.items, 3); assert.equal(pr.link.kind, 'proof');
                    assert.match((await api('lio_hypo_proof', {}, { hypothesis_id: 1 })).__error || '', /déjà ouvert/);
                    assert.equal((await api('lio_from_proof', { case_id: pr.link.id })).hypothesis.id, 1);
                    assert.equal((await api('lio_hypo', { hypothesis_id: 1 })).proof.id, pr.link.id);
                    await p.evaluate(() => window.LCNDA_EXT.hypotheses.open(1));
                    await p.waitForSelector('dialog[open] [data-lio-hypo="1"] [data-lio-open^="proof:"]', { timeout: 15000 });
                    assert.match(await p.textContent('dialog[open] [data-lio-hypo="1"]'), /Montrée aussi dans/);
                    await closeAll();
                });
                await t(`${tag} 📇 modèles 🚗 / 🔎 / 📅 : le vrai outil d’abord ; 📤 copie sans doublon ; ↶ retire les copies`, async () => {
                    assert.deepEqual(await p.evaluate(() => window.LCNDA_EXT.recordTemplates().slice(0, 4).map(t => window.LCNDA_EXT.liensOutils.listKind(t))), ['field_trip', 'investigation', 'archive_visit', '']);
                    const shown = await p.evaluate(() => { const b = document.createElement('button'); document.body.appendChild(b); let started = 0; window.LCNDA_EXT.liensOutils.templateGate(window.LCNDA_EXT.recordTemplates()[0], b, () => { started++; }); const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); const txt = m?.textContent || ''; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); b.remove(); return { txt, started }; });
                    assert.match(shown.txt, /Circuits sur le terrain/); assert.match(shown.txt, /Faire quand même une liste/); assert.equal(shown.started, 0, 'rien ne part sans choix');
                    const c1 = await api('lio_list_copy', {}, { list_id: 1 }); assert.equal(c1.kind, 'field_trip'); assert.equal(c1.count, 1);
                    const c2 = await api('lio_list_copy', {}, { list_id: 1 }); assert.equal(c2.count, 0); assert.equal(c2.already, 1);
                    const c3 = await api('lio_list_copy', {}, { list_id: 2 }); assert.equal(c3.count, 1); assert.equal(c3.no_person, 1);
                    assert.equal((await api('lio_list_info', { list_id: 2 })).copied, 1);
                    await api('lio_undo', {}, { link_ids: c3.link_ids });
                    assert.equal((await api('lio_list_info', { list_id: 2 })).copied, 0);
                });
                await t(`${tag} 👤 « C’est peut-être … ? » sous un champ libre : Relier / Non, texte libre ; jamais une fiche confidentielle`, async () => {
                    assert.equal((await api('lio_name', { q: 'Paul VALOMBRE' })).people.length, 0, 'confidentielle');
                    assert.equal((await api('lio_name', { q: 'Jean' })).people.length, 0, 'un seul mot');
                    await p.evaluate(() => { const f = document.createElement('form'); f.id = 'lio-who'; f.innerHTML = '<label>Qui ?<input name="who" type="text"></label><label>Autre<input name="who2" type="text"></label>'; document.body.prepend(f); });
                    await p.fill('#lio-who input[name="who"]', 'jean mazaud'); await p.dispatchEvent('#lio-who input[name="who"]', 'focusout');
                    await p.waitForSelector('#lio-who .lio-who:not([hidden]) [data-lio-whoyes="1"]', { timeout: 8000 });
                    assert.match(await p.textContent('#lio-who .lio-who'), /Jean MAZAUD/);
                    await p.click('#lio-who [data-lio-whoyes="1"]'); await p.waitForTimeout(500);
                    assert.equal(await p.inputValue('#lio-who input[name="who"]'), 'Jean MAZAUD');
                    assert.equal((await api('lio_name', { q: 'jean mazaud' })).chosen.id, 1);
                    await p.fill('#lio-who input[name="who"]', 'Marie Lacombe'); await p.dispatchEvent('#lio-who input[name="who"]', 'focusout');
                    await p.waitForSelector('#lio-who [data-lio-whono]', { timeout: 8000 }); await p.click('#lio-who [data-lio-whono]'); await p.waitForTimeout(400);
                    assert.equal(await p.inputValue('#lio-who input[name="who"]'), 'Marie Lacombe', 'le texte libre reste');
                    assert.equal((await api('lio_name', { q: 'Marie Lacombe' })).free, true);
                    await p.fill('#lio-who input[name="who"]', 'Paul Valombre'); await p.dispatchEvent('#lio-who input[name="who"]', 'focusout'); await p.waitForTimeout(800);
                    assert.equal(await p.evaluate(() => document.querySelector('#lio-who .lio-who')?.hidden ?? true), true);
                    await p.fill('#lio-who input[name="who2"]', 'Jean Mazaud'); await p.dispatchEvent('#lio-who input[name="who2"]', 'focusout'); await p.waitForTimeout(800);
                    assert.equal(await p.evaluate(() => document.querySelectorAll('#lio-who .lio-who').length), 1, 'seulement les champs Qui / Personne / Témoin');
                    await p.evaluate(() => document.getElementById('lio-who').remove());
                });
            } else {
                await t(`${tag} 390 px sombre : la fenêtre d’hypothèse et ses liens tiennent dans l’écran`, async () => {
                    await p.evaluate(() => window.LCNDA_EXT.hypotheses.open(1));
                    await p.waitForSelector('dialog[open] [data-lio-hypo="1"] .lio-go', { timeout: 15000 });
                    const o = await p.evaluate(() => { const s = document.querySelector('dialog[open] [data-lio-hypo="1"]'); const r = s.getBoundingClientRect(); return { right: r.right, iw: innerWidth, sw: s.scrollWidth, cw: s.clientWidth }; });
                    assert.ok(o.right <= o.iw + 1 && o.sw <= o.cw + 1, JSON.stringify(o));
                    await closeAll();
                });
                await t(`${tag} 390 px sombre : bandeaux et « C’est peut-être … ? » sans débordement, couleurs des jetons du thème`, async () => {
                    await p.evaluate(() => { const s = document.createElement('section'); s.id = 'lio-t'; s.style.cssText = 'padding:0 16px'; s.innerHTML = '<header>x</header><input name="who" type="text">'; document.body.prepend(s); window.LCNDA_EXT.liensOutils.succCase(s, { id: 1 }); });
                    await p.waitForSelector('#lio-t .lio-banner', { timeout: 8000 });
                    await p.fill('#lio-t input[name="who"]', 'Pierre Durand'); await p.dispatchEvent('#lio-t input[name="who"]', 'focusout');
                    await p.waitForSelector('#lio-t .lio-who:not([hidden])', { timeout: 8000 });
                    const o = await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; return [...document.querySelectorAll('#lio-t .lio-banner, #lio-t .lio-who')].map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); const probe = document.createElement('div'); probe.style.background = e.classList.contains('lio-who') ? 'var(--blue-soft, #eaf2ff)' : 'var(--card-bg, #fff)'; document.body.appendChild(probe); const want = getComputedStyle(probe).backgroundColor; probe.remove();
                        return { cls: e.className, right: r.right, iw: innerWidth, bg: cs.backgroundColor, want, radius: cs.borderRadius }; }); });
                    for (const x of o) { assert.ok(x.right <= x.iw + 1, JSON.stringify(x)); assert.equal(x.radius, '0px'); assert.equal(x.bg, x.want, 'les couleurs suivent les jetons du thème ' + JSON.stringify(x)); }
                    await noOverflow('page');
                    await p.evaluate(() => document.getElementById('lio-t').remove());
                });
            }
            await t(`${tag} aucune erreur JavaScript`, async () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(failed ? `✗ ${failed} échec(s)` : '✓ tout est bon');
    process.exit(failed ? 1 : 0);
})();
