'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🏷 Harmonisation des noms (maquette docs/design/harmonisation-32.html) :
 *     node tests/test-harmo-noms.js            (HARMO_NOMS_SHOTS=dossier pour garder des captures)
 * 1. Sans navigateur : D1/D2 nouveaux noms (📜 Héritages des ancêtres, ⚖️ Recherche d’héritiers, 🤔 Hypothèses, 🔬 Dossiers de
 *    preuve, ↔ Comparer) et anciens noms gardés comme mots de recherche ; D5 « 🧱 Je bloque ici (murs de brique) » ; D6
 *    « Enregistrer » ; C5 une seule icône 📅 et « Voir aussi » ; C3 un seul dictionnaire de vieux mots (aucun mot perdu) ;
 *    B8 UI.avatar ; textes traduits (7 langues) ; FAQ.
 * 2. Navigateur (si Playwright et PHP sont là), 1440 px puis 390 px sombre : 📤 Partager (5 façons, chacune mène à sa
 *    page), 🗑 Corbeille (filtre par sorte, ↶ Remettre puis ↶ Annuler, une ligne montrée depuis Tout chercher), un GET
 *    n'écrit rien, pas de débordement, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const js = f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8');
let failed = 0;
const steps = [];
const step = (name, fn) => steps.push([name, fn]);
const en = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/en.json'), 'utf8'));

/* ── 1. Sans navigateur ── */
step('D1/D2 : les nouveaux noms dans les menus et les titres', () => {
    const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
    assert.match(idx, /⚖️ Recherche d’héritiers/, 'onglet du menu');
    assert.match(js('heritage-successions.js'), /'Héritages des ancêtres'/);
    assert.match(js('heritage-successoral.js'), /i18n\('Recherche d’héritiers'\)/);
    const plus = js('app-onglets-plus.js');
    assert.match(plus, /icon: '📜', name: 'Héritages des ancêtres'/);
    assert.match(plus, /name: 'Recherche d’héritiers'/);
    assert.match(js('heritage-hypotheses.js'), /'🤔 Hypothèses'/);
    assert.doesNotMatch(js('heritage-hypotheses.js'), /'⚖️ Hypothèses/);
    assert.match(js('heritage-preuve.js'), /🔬 DOSSIER DE PREUVE/);
    assert.match(js('app-comparaison.js'), /↔/);
});
step('D1/D2 : les anciens noms restent des mots de recherche (Je veux…, Tout chercher, FAQ)', () => {
    const plus = js('app-onglets-plus.js');
    assert.match(plus, /héritages et successions/);
    assert.match(plus, /dossiers de succession généalogiste successoral/);
    assert.match(js('app-je-veux-moteur.js'), /murs de brique/);
    assert.match(fs.readFileSync(path.join(appRoot, 'lib/tout_chercher.php'), 'utf8'), /'heritiers' => 'succession'/);
    assert.match(js('heritage-more.js'), /Où sont passés « Héritages et successions », « Dossiers de succession » et « Murs de brique » \?/);
});
step('D5 : « 🧱 Je bloque ici » partout, « (murs de brique) » en petit', () => {
    const ou = js('heritage-ou-chercher.js');
    assert.match(ou, /class="ouc-aka"/);
    assert.doesNotMatch(ou, /'🧱 Murs de brique'/);
    assert.match(js('app.js'), /'🧱 Je bloque ici \(murs de brique\)'/);
    assert.match(js('heritage-preuve.js'), /🧱 Je bloque ici/);
});
step('D6 : « Enregistrer » sur le bouton principal des fenêtres qui enregistrent', () => {
    assert.match(js('heritage-connexions.js'), /submitLabel: ok \|\| T\('OK'\)/);
    assert.match(js('heritage-connexions.js'), /T\('Enregistrer'\)/);
    for (const f of ['heritage-decennales.js', 'heritage-studio.js', 'heritage-tableur-outils.js', 'heritage-atelier-registre.js']) assert.match(js(f), /(submitLabel|okLabel)\s*:\s*[^,}]*Enregistrer/, f);
});
step('C5 : une seule icône 📅 pour « Ce jour-là », et « Voir aussi »', () => {
    for (const f of ['heritage-champs-plus-f.js', 'heritage-desk-widgets.js']) assert.doesNotMatch(js(f), /📆/, f);
    const cj = js('app-ce-jour-la.js');
    for (const w of ['dans la famille', 'dans le monde', 'météo et lune', 'anniversaires du jour', 'Voir aussi :']) assert.ok(cj.includes(w), w);
    assert.match(js('heritage-dates-feter.js'), /LCNDA_CE_JOUR/);
    assert.match(js('heritage-tresors-decouvrir.js'), /LCNDA_CE_JOUR/);
});
step('C3 : un seul dictionnaire de vieux mots, aucun mot du trésor perdu', () => {
    assert.doesNotMatch(js('heritage-tresors-decouvrir.js'), /const WORDS = \[/, 'plus de liste à part dans le trésor');
    assert.match(js('heritage-tresors-decouvrir.js'), /LCNDA_AIDE_LECTURE/);
    const AL = require('../assets/js/app-aide-lecture.js');
    const words = AL.tresorWords().map(w => (Array.isArray(w) ? w[0] : w.t || w).toLowerCase());
    const orig = ["ab intestat","aïeul","an de grâce","affin","bans","bâtard","bordier","brassier","bourgeois","cabaretier","charron","cens","clerc","colon","compère","consanguinité","contrat de mariage","cousin germain","curé","défunt","demeurant","dispense","domestique","dot","douaire","échevin","écuyer","émancipé","enfant trouvé","exposé","feu","fermier","fiançailles","fils naturel","légitimé","garçon","fille","icelui","inhumé","journalier","laboureur","ledit","majeur","manouvrier","marguillier","métayer","meunier","mineur","ondoyé","paroisse","parrain","marraine","posthume","puîné","quarteron","recteur","relevailles","sabotier","sage-femme","sieur","susdit","tabellion","tisserand","tonnelier","tuteur","veuf","vicaire","vigneron","an II","vendémiaire","brumaire","frimaire","nivôse","pluviôse","ventôse","germinal","floréal","prairial","messidor","thermidor","fructidor","décadi","officier public","comparant","témoin","a déclaré ne savoir signer","acte de notoriété","tables décennales","mention marginale","legs","inventaire après décès","censitaire","dîme","taille","corvée","feu fiscal","arpent","setier","toise","pied","pouce","aune","livre tournois","sou","denier","écu","louis d’or","conscrit","réfractaire","mort pour la France","remplaçant","matricule","signalement","passeport intérieur","livret ouvrier"];
    const missing = orig.filter(w => !words.includes(w.toLowerCase()));
    assert.deepEqual(missing, [], 'chaque mot de l’ancienne liste du trésor est dans le dictionnaire');
});
step('B8 : les ronds d’initiales des trésors et du tableur passent par UI.avatar', () => {
    for (const f of ['heritage-tableur.js', 'heritage-tresors-mes.js', 'heritage-tresors-lot27b.js', 'heritage-tresors-lot28a.js', 'heritage-tresors-memoire.js']) assert.match(js(f), /\.avatar\(/, f);
});
step('i18n : les nouveaux textes ont leur traduction', () => {
    for (const k of ['📜 Héritages des ancêtres', '⚖️ Recherche d’héritiers', '🧱 Je bloque ici (murs de brique)', '(murs de brique)', '🔬 DOSSIER DE PREUVE', '🤔 Hypothèses', '↔ Comparer plusieurs textes',
        'Enregistrer ces réglages', 'météo et lune', 'anniversaires du jour', '📤 Partager', 'Comptes de la famille', 'Un lien à envoyer', 'Réseau de la maison', 'Envoyer un panier', 'Un colis', 'Six façons de montrer ta généalogie : choisis celle qui convient, le bouton t’y mène. Chacune garde sa place habituelle.',
        '🗑 Corbeille', '↶ Remettre', '« {x} » est remis à sa place.', 'Cet élément n’est plus dans la corbeille.']) assert.ok(en[k], k);
    const faq = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/faq/en.json'), 'utf8'));
    assert.ok(JSON.stringify(faq).includes('Search for heirs'), 'FAQ en anglais');
});
step('index.php : les nouveaux fichiers sont chargés', () => {
    const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
    for (const f of ['assets/js/app-partager.js?v=', 'assets/js/app-corbeille.js?v=', 'assets/js/app-ce-jour-la.js?v=', 'assets/css/harmo-noms.css?v=']) assert.ok(idx.includes(f), f);
});

/* ── 2. Serveur et navigateur ── */
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-harmo-noms-'));
const shots = process.env.HARMO_NOMS_SHOTS || '';
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

(async () => {
    for (const [name, fn] of steps) { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } }
    if (!phpPath || !chromium) { console.log('— navigateur : PHP ou Playwright absent, partie sautée'); process.exit(failed ? 1 : 0); }
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jean','MAZAUD','male'),('Marie','LACOMBE','female')"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/notes_rapides.php'; qnote_ensure($pdo);
$pdo->exec("INSERT INTO quick_notes(body, deleted_at) VALUES('Note VALOMBRE jetée', datetime('now','-2 days'))");
$pdo->exec("INSERT INTO quick_notes(body, deleted_at) VALUES('Note DURAND trop vieille', datetime('now','-45 days'))");
require_once 'lib/preuve.php'; preuve_schema($pdo);
$pdo->exec("INSERT INTO proof_cases(person_id, question, deleted_at) VALUES(1, 'Jean MAZAUD est-il le fils de Pierre ?', datetime('now','-1 days'))");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) });
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = Number(process.env.HARMO_NOMS_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    const noteDeleted = () => { const q = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', "require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(\"SELECT deleted_at FROM quick_notes WHERE body='Note VALOMBRE jetée'\")->fetchColumn());"], { cwd: appRoot, encoding: 'utf8', env: envFor(tmp) }); return JSON.parse(q.stdout || 'null'); };
    await t('un GET n’écrit rien : corbeille_restore en GET ne remet rien', async () => {
        const list = await (await fetch(base + 'api.php?action=corbeille_list')).json();
        const it = (list.items || []).find(x => x.table === 'quick_notes');
        assert.ok(it, 'la note jetée est listée');
        assert.ok(!(list.items || []).some(x => /trop vieille/.test(x.title)), 'plus de 30 jours : pas listée');
        await fetch(base + `api.php?action=corbeille_restore&table=quick_notes&id=${it.id}`);
        assert.ok(noteDeleted(), 'toujours dans la corbeille');
    });
    const browser = await chromium.launch();
    try {
        for (const [w, dark] of [[1440, false], [390, true]]) {
            const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
            const p = await ctx.newPage(); const errors = [];
            p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(1800);
            if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const tag = `${w}${dark ? '-sombre' : ''}`;
            const maint = tab => p.evaluate(async tab => { const A = window.LCNDA_APP; document.querySelectorAll('dialog[open]').forEach(d => d.close()); A.state.maintenanceTab = tab; await A.setModule('maintenance'); }, tab);
            const overflow = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            await t(`${tag} D3 : 📤 Partager explique les 6 façons et mène à chacune`, async () => {
                await maint('partager'); await p.waitForSelector('[data-pt-page] .pt-card'); 
                const names = await p.$$eval('[data-pt-page] .pt-card h3', h => h.map(x => x.textContent.trim()));
                assert.deepEqual(names, ['Comptes de la famille', 'Un lien à envoyer', 'Mon site web', 'Réseau de la maison', 'Envoyer un panier', 'Un colis']);
                assert.equal(await p.$$eval('[data-pt-go]', b => b.length), 6);
                assert.ok(await overflow() <= 1, 'pas de débordement');
                if (shots) await p.screenshot({ path: path.join(shots, `partager-${tag}.png`), fullPage: true });
                await p.click('[data-pt-go="reseau"]'); await p.waitForTimeout(500);
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'reseau_local');
                await maint('partager'); await p.waitForSelector('[data-pt-go="comptes"]');
                await p.click('[data-pt-go="comptes"]'); await p.waitForTimeout(500);
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'site_familial');
                await maint('partager'); await p.waitForSelector('[data-pt-go="colis"]');
                await p.click('[data-pt-go="colis"]'); await p.waitForTimeout(500);
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'colis');
            });
            await t(`${tag} D4 : 🗑 Corbeille commune, filtre par sorte, ↶ Remettre puis ↶ Annuler`, async () => {
                await maint('corbeille'); await p.waitForSelector('[data-corb-row]', { timeout: 15000 });
                const rows = await p.$$eval('[data-corb-row]', r => r.map(x => x.dataset.table));
                assert.ok(rows.includes('quick_notes') && rows.includes('proof_cases'), 'note et dossier de preuve');
                assert.ok(!(await p.textContent('[data-corb-page]')).includes('Personne #'), 'jamais « Personne #id »');
                assert.ok(await overflow() <= 1, 'pas de débordement');
                if (shots) await p.screenshot({ path: path.join(shots, `corbeille-${tag}.png`), fullPage: true });
                await p.click('[data-corb-kind="preuves"]'); await p.waitForTimeout(150);
                assert.deepEqual(await p.$$eval('[data-corb-row]', r => r.map(x => x.dataset.table)), ['proof_cases'], 'filtre « Preuves »');
                await p.click('[data-corb-kind=""]'); await p.waitForTimeout(150);
                await p.click('[data-corb-row][data-table="quick_notes"] [data-corb-restore]'); await p.waitForTimeout(600);
                assert.equal(noteDeleted(), null, 'la note est remise');
                assert.equal(await p.$('[data-corb-row][data-table="quick_notes"]'), null, 'plus dans la liste');
                await p.click('.toast-region button:has-text("Annuler") >> nth=-1'); await p.waitForTimeout(700);
                assert.ok(noteDeleted(), '↶ Annuler la rejette');
                assert.ok(await p.$('[data-corb-row][data-table="quick_notes"]'), 'de nouveau dans la liste');
            });
            await t(`${tag} D4 : Tout chercher mène à la ligne d’un élément supprimé`, async () => {
                const id = (await (await fetch(base + 'api.php?action=corbeille_list')).json()).items.find(x => x.table === 'proof_cases').id;
                await p.evaluate(id => window.LCNDA_EXT.corbeille.open({ table: 'proof_cases', id }), id);
                await p.waitForSelector('[data-corb-row].is-focus', { timeout: 15000 });
                assert.equal(await p.getAttribute('[data-corb-row].is-focus', 'data-table'), 'proof_cases');
            });
            await t(`${tag} aucune erreur JavaScript`, async () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); }
    console.log(failed ? `✗ ${failed} échec(s)` : '✓ tout est bon');
    process.exit(failed ? 1 : 0);
})();
