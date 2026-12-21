'use strict';
/* 🎨 Couleurs des lignes de la liste Personnes et 📏 unité des distances (maquette validée docs/design/couleurs-lignes-distances.html).
 *     node tests/test-couleurs-distances.js        (COULEURS_SHOTS=dossier pour garder des captures)
 * A. code : clés rangées (défauts du site dans app.js et api.php, inventaire), fichiers chargés avec leur ?v=, ni on…=, ni confirm /
 *    prompt / alert, ni « Personne #id » ; le formateur commun LCNDA_DIST (selon la langue, km, miles, les deux ; wrap ; surfaces).
 * B. serveur : row_colors donne les branches du filtre « Branche » aux bonnes fiches ; un GET n'écrit rien ; un invité (consultation)
 *    ne reçoit rien pour une fiche confidentielle, ni, avec « Masquer les personnes vivantes », pour une personne vivante.
 * C. navigateur (Playwright, si présent) : « Selon la branche » colore les bonnes lignes (colonne de gauche et Listes → Personnes) ;
 *    mes propres règles : la première vraie gagne, ↑ change l'ordre ; teinte légère ; « ↶ Annuler » ; invité sans fuite ;
 *    l'unité (selon la langue / km / miles / les deux) dans l'outil de mesure et dans les distances entre lieux, et l'aperçu du réglage ;
 *    390 px en sombre sans débordement ; aucune erreur JavaScript.
 * Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = code => { console.log(`${failed ? '✗' : '✓'} couleurs des lignes et distances : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(code || (failed ? 1 : 0)); };
const KEYS = ['genealogie-row-colors', 'genealogie-distance-unit'];
const FILES = ['assets/js/app-couleurs-lignes.js', 'assets/js/app-distances.js', 'lib/couleurs_lignes.php'];

(async () => {
    /* ═════ A. le code ═════ */
    await t('A. les deux clés : défauts du site (app.js et api.php) et inventaire des réglages', () => {
        const sd = read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1];
        const al = read('api.php').match(/function site_defaults_allowed_keys\(\): array\s*\{[^\[]*return \[([\s\S]*?)\];/)[1];
        const inv = read('docs/reglages-inventaire.md');
        for (const k of KEYS) { assert.ok(sd.includes(`'${k}'`), `app.js ${k}`); assert.ok(al.includes(`'${k}'`), `api.php ${k}`); assert.ok(inv.includes(k), `inventaire ${k}`); }
        assert.ok(!/'genealogie-distance-unit', \/\/[^\n]*'/.test(al), 'api.php : le commentaire avec ’, jamais une apostrophe droite');
    });
    await t('A. fichiers chargés avec leur ?v= ; ni on…=, ni confirm / prompt / alert, ni « Personne #id », ni style en ligne', () => {
        const idx = read('index.php');
        for (const f of ['assets/js/app-couleurs-lignes.js', 'assets/js/app-distances.js', 'assets/css/couleurs-distances.css']) assert.match(idx, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(idx.indexOf('app-distances.js') < idx.indexOf('assets/js/app.js?v='), 'LCNDA_DIST avant app.js');
        for (const f of FILES) {
            const s = read(f);
            assert.ok(!/\bon(click|change|input|load|error|submit)\s*=/.test(s), `${f} : pas d’attribut on…=`);
            assert.ok(!/[^.\w](confirm|prompt|alert)\(/.test(s), `${f} : ni confirm, ni prompt, ni alert`);
            assert.ok(!/Personne #/.test(s), `${f} : jamais « Personne #id »`);
            assert.ok(!/\beval\(|new Function/.test(s), `${f} : ni eval, ni new Function`);
            if (f.endsWith('.js')) assert.ok(!/style="/.test(s), `${f} : pas de style en ligne`);
        }
        assert.match(read('api.php'), /'row_colors' => \(static function \(\) use \(\$pdo\) \{ require_once __DIR__ \. '\/lib\/couleurs_lignes\.php'; json_response\(cl_row_flags/);
        assert.ok(!/INSERT|UPDATE|DELETE|->exec\(/.test(read('lib/couleurs_lignes.php').replace(/\/\*[\s\S]*?\*\//g, '')), 'row_colors ne fait que lire');
    });
    await t('A. chaque choix montre « ✓ avantage · ✗ inconvénient », simple puis « ⚙️ Réglages avancés ▸ »', () => {
        for (const f of ['assets/js/app-couleurs-lignes.js', 'assets/js/app-distances.js']) {
            const s = read(f);
            assert.match(s, /⚙️ Réglages avancés ▸/, f);
            assert.match(s, /✓ \$\{[^}]+\}<\/span> · <span class="cd-n">✗ \$\{/, `${f} : la ligne ✓ · ✗`);
        }
    });
    const D = require('../assets/js/app-distances.js');
    await t('A. LCNDA_DIST : selon la langue (miles en anglais, km sinon), km, miles, les deux', () => {
        assert.equal(D.fmt(512, {s: {unit: 'auto'}, lang: 'fr'}), '512 km');
        assert.equal(D.fmt(512, {s: {unit: 'auto'}, lang: 'en'}), '318 mi');
        assert.equal(D.fmt(512, {s: {unit: 'auto'}, lang: 'de'}), '512 km');
        assert.equal(D.fmt(512, {s: {unit: 'km'}, lang: 'en'}), '512 km');
        assert.equal(D.fmt(512, {s: {unit: 'mi'}, lang: 'fr'}), '318 mi');
        assert.equal(D.fmt(512, {s: {unit: 'auto', both: true}, lang: 'fr'}), '512 km · 318 mi');
        assert.equal(D.fmt(512, {s: {unit: 'mi', both: true}, lang: 'fr'}), '318 mi · 512 km');
        assert.equal(D.fmt(5.4, {s: {unit: 'km'}, lang: 'fr'}), '5,4 km');
        assert.equal(D.fmt(0.012, {s: {unit: 'mi'}, lang: 'en', small: true}), '40 ft');
        assert.equal(D.unitOf({unit: 'auto'}, 'en'), 'mi'); assert.equal(D.unitOf({unit: 'auto'}, 'fr'), 'km');
        assert.deepEqual(D.clean({unit: 'yards', both: 'oui'}), {unit: 'auto', both: false}, 'une valeur inconnue revient au départ');
    });
    await t('A. LCNDA_DIST.wrap garde le texte de l’outil en km, le change en miles ou ajoute les miles ; surfaces', () => {
        assert.equal(D.wrap(12.34, '12,3 km', {s: {unit: 'km'}, lang: 'fr'}), '12,3 km', 'en km : rien ne change');
        assert.equal(D.wrap(12.34, '12,3 km', {s: {unit: 'mi'}, lang: 'fr'}), '7,7 mi');
        assert.equal(D.wrap(12.34, '12,3 km', {s: {unit: 'km', both: true}, lang: 'fr'}), '12,3 km · 7,7 mi');
        assert.equal(D.wrap(0.3, '300 m', {s: {unit: 'mi'}, lang: 'en'}), '0.2 mi');
        assert.equal(D.area(2, '2 km²', {s: {unit: 'km'}, lang: 'fr'}), '2 km²');
        assert.equal(D.area(2, '2 km²', {s: {unit: 'mi'}, lang: 'en'}), '0.77 sq mi');
        assert.match(D.area(0.01, '1 ha', {s: {unit: 'mi'}, lang: 'en'}), /acres$/);
        assert.equal(D.wrap(NaN, '—', {s: {unit: 'mi'}}), '—');
    });
    const outils = require('../assets/js/app-cartes-outils-core.js');
    await t('A. les distances entre lieux (app-cartes-outils-core) passent par LCNDA_DIST', () => {
        assert.match(read('assets/js/app-cartes-outils-core.js'), /root\.LCNDA_DIST\.wrap\(n, fmtKmFr\(n\)\)/);
        assert.equal(outils.fmtKm(181), '181 km', 'sans LCNDA_DIST (Node) : km comme avant');
    });

    /* ═════ B. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : serveur et navigateur sautés'); finish(); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-couleurs-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $living, $priv = 0) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $living, $priv]); return (int) $pdo->lastInsertId(); };
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)')->execute([$f, $k, $i]); } return $f; };
$I = [];
$I['paul'] = $per('Paul', 'DURAND', 'male', 'deceased');
$I['jean'] = $per('Jean', 'MAZAUD', 'male', 'deceased');
$I['louise'] = $per('Louise', 'LACOMBE', 'female', 'living');
$I['henri'] = $per('Henri', 'MAZAUD', 'male', 'deceased');
$I['rose'] = $per('Rose', 'VALOMBRE', 'female', 'deceased', 1);
$I['marc'] = $per('Marc', 'VALOMBRE', 'male', 'living');
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $I['paul']);
$fam($I['jean'], $I['louise'], [$I['paul']]);
$fam($I['henri'], null, [$I['jean']]);
$fam(null, $I['rose'], [$I['louise']]);
$pdo->exec("INSERT INTO labels(name, color) VALUES('Soldat', '#2f9e44')"); $I['lab'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO label_links(label_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$I['lab'], $I['henri']]);
echo json_encode($I);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/paul/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const ALL = [ID.paul, ID.jean, ID.louise, ID.henri, ID.rose, ID.marc];
    const kioskFile = php('echo kiosk_path();');
    const kioskHash = php(`echo password_hash('bon-mot-de-passe', PASSWORD_DEFAULT);`);
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: kioskHash, since: '2026-12-20'})); else fs.rmSync(kioskFile, {force: true}); };
    const dbSnap = () => php(`echo md5(json_encode([$pdo->query('SELECT * FROM app_settings ORDER BY key')->fetchAll(PDO::FETCH_ASSOC), $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn(), $pdo->query('SELECT COUNT(*) FROM label_links')->fetchColumn()]));`);

    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.COULEURS_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const flags = async () => { const r = await fetch(base + 'api.php?' + new URLSearchParams({action: 'row_colors', ids: ALL.join(','), root: String(ID.paul)})); const body = await r.text(); assert.equal(r.status, 200, body.slice(0, 300)); return JSON.parse(body); };
    let browser = null;
    try {
        await t('B. row_colors : branche paternelle, maternelle, ancêtre, vivante et étiquette sur les bonnes fiches', async () => {
            const j = await flags(); const R = j.rows;
            assert.equal(j.root, ID.paul);
            assert.deepEqual([R[ID.jean].f, R[ID.jean].m, R[ID.jean].s], [1, 0, 1], 'Jean MAZAUD : père');
            assert.deepEqual([R[ID.henri].f, R[ID.henri].m, R[ID.henri].s], [1, 0, 1], 'Henri MAZAUD : grand-père paternel');
            assert.deepEqual(R[ID.henri].l, [ID.lab], 'Henri porte l’étiquette');
            assert.deepEqual([R[ID.louise].f, R[ID.louise].m, R[ID.louise].v], [0, 1, 1], 'Louise LACOMBE : mère, vivante');
            assert.deepEqual([R[ID.rose].f, R[ID.rose].m], [0, 1], 'Rose VALOMBRE : grand-mère maternelle (le propriétaire voit tout)');
            assert.deepEqual([R[ID.marc].f, R[ID.marc].m, R[ID.marc].s, R[ID.marc].v], [0, 0, 0, 1], 'Marc VALOMBRE : hors des ancêtres');
        });
        await t('B. un GET row_colors n’écrit rien dans la base', async () => {
            const before = dbSnap(); await flags(); await flags(); assert.equal(dbSnap(), before);
        });
        await t('B. invité (consultation) : rien pour la fiche confidentielle ; avec « Masquer les vivants », rien pour les vivants non plus', async () => {
            kioskOn(true);
            try {
                let R = (await flags()).rows;
                assert.equal(R[ID.rose], undefined, 'fiche confidentielle : aucune couleur ne la trahit');
                assert.ok(R[ID.louise] && R[ID.jean], 'le reste comme le propriétaire');
                php(`$pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['lcnda-vis-guests', '{"hide":true}']); echo 'ok';`);
                R = (await flags()).rows;
                assert.equal(R[ID.louise], undefined, 'vivante masquée'); assert.equal(R[ID.marc], undefined, 'vivant masqué'); assert.equal(R[ID.rose], undefined);
                assert.equal(R[ID.henri].f, 1, 'les fiches visibles gardent leur couleur');
                assert.ok(!JSON.stringify(R).includes(`"${ID.louise}"`));
            } finally { kioskOn(false); php(`$pdo->exec("DELETE FROM app_settings WHERE key='lcnda-vis-guests'"); echo 'ok';`); }
        });

        /* ═════ C. le navigateur ═════ */
        let chromium = null;
        try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
        if (!chromium) { console.log('— navigateur : Playwright absent, partie sautée'); return; }
        browser = await chromium.launch();
        const shots = process.env.COULEURS_SHOTS || '';
        const errs = [];
        const watch = (page, tag) => {
            page.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
            page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile\.openstreetmap|Content Security Policy.*(tile|osm)/i.test(m.text())) errs.push(`${tag} console : ${m.text()}`); });
            page.on('dialog', d => { errs.push(`${tag} : une boîte du navigateur (${d.type()})`); d.dismiss(); });
        };
        const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, name)}); } };
        const ready = page => page.waitForFunction(() => window.LCNDA_APP?.state?.hasRendered && window.LCNDA_EXT?.rowColors && window.LCNDA_DIST, null, {timeout: 30000}).then(() => page.waitForTimeout(900));
        const toastUndo = async (page, re) => { const toast = page.locator('.toast', {hasText: re}).last(); await toast.waitFor({timeout: 5000}); await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(1000); };
        /** {id: couleur} des lignes ('' sans couleur) : la colonne de gauche (Personnes) ou le tableau de Listes → Personnes */
        const COL = '#person-list .person-list-item[data-person-id]', TAB = '#table-target tr[data-sel-id], #table-target .ui-card';
        const colors = (page, where) => page.evaluate(sel => Object.fromEntries([...document.querySelectorAll(sel)].map(el => [el.dataset.personId || el.dataset.selId || el.dataset.openPerson || el.querySelector('[data-open-person]')?.dataset.openPerson, el.hasAttribute('data-lc-rowc') ? el.style.getPropertyValue('--lc-rowc').trim().toLowerCase() : ''])), where);
        const side = page => colors(page, COL), table = page => colors(page, TAB);
        /** attend que la ligne de la fiche id ait la couleur c ('' : sans couleur) */
        const waitRow = (page, where, id, c) => page.waitForFunction(([sel, id, c]) => { const el = [...document.querySelectorAll(sel)].find(e => (e.dataset.personId || e.dataset.selId || e.dataset.openPerson || e.querySelector('[data-open-person]')?.dataset.openPerson) === String(id)); if (!el) return false; const v = el.hasAttribute('data-lc-rowc') ? el.style.getPropertyValue('--lc-rowc').trim().toLowerCase() : ''; return v === c; }, [where, id, c], {timeout: 10000});
        const rowEl = (page, where, id) => page.locator(where.split(', ').map(s => s.includes('.ui-card') ? `${s}:has([data-open-person="${id}"])` : s.includes('person-list') ? s.replace('[data-person-id]', `[data-person-id="${id}"]`) : s.replace('[data-sel-id]', `[data-sel-id="${id}"]`)).join(', ')).first();
        const openListe = async page => { await page.evaluate(() => { window.LCNDA_APP.state.listType = 'persons'; window.LCNDA_APP.setModule('listes'); }); await page.waitForSelector('#table-target [data-sel-id], #table-target [data-open-person]', {timeout: 15000}); await page.waitForTimeout(900); };
        const openCol = async page => { await page.evaluate(() => window.LCNDA_APP.setModule('personnes')); await page.waitForSelector(COL, {timeout: 15000}); await page.waitForTimeout(900); };
        const openDlg = async page => {
            const b = page.locator('[data-lc-rowc-open]').first();
            await b.waitFor({state: 'attached', timeout: 8000});
            if (!(await b.isVisible())) await page.evaluate(() => { const d = document.querySelector('[data-lc-rowc-open]')?.closest('details'); if (d) d.open = true; });
            await b.click();
            await page.waitForSelector('dialog[open].cd-modal [data-cd-pv] .cd-p', {timeout: 8000});
            return page.locator('dialog[open].cd-modal');
        };
        const closeDlg = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.evaluate(() => document.querySelectorAll('dialog[open].cd-modal').forEach(d => d.close())); await page.waitForTimeout(300); };
        const setRC = (page, v) => page.evaluate(v => { if (v === null) localStorage.removeItem('genealogie-row-colors'); else localStorage.setItem('genealogie-row-colors', JSON.stringify(v)); window.LCNDA_EXT.rowColors.repaintAll(); }, v);

        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, colorScheme: 'light'});
        const page = await ctx.newPage(); watch(page, '1440');
        await page.goto(base, {waitUntil: 'load'}); await ready(page);
        const C = await page.evaluate(() => { const R = window.LCNDA_EXT.rowColors; return {pat: R.defColor('pat').toLowerCase(), mat: R.defColor('mat').toLowerCase(), living: R.defColor('living').toLowerCase()}; });

        await t('C1. au départ « Pas de couleur » : aucune ligne colorée ; ⋯ → « Colorer les lignes… » dans Listes → Personnes', async () => {
            await openCol(page);
            assert.ok(Object.values(await side(page)).every(v => v === ''), JSON.stringify(await side(page)));
            await openListe(page);
            assert.ok(Object.values(await table(page)).every(v => v === ''));
            const dlg = await openDlg(page);
            assert.equal(await dlg.locator('[name="cd_mode"]:checked').getAttribute('value'), 'none');
            assert.equal(await dlg.locator('details[data-cd-adv]').evaluate(d => d.open), false, 'l’avancé est replié');
            const pm = await dlg.locator('.cd-pm').allTextContents();
            assert.ok(pm.length >= 2 && pm.filter(x => /✓ .+ · ✗ .+/.test(x)).length >= 2, pm.join(' | '));
        });
        await t('C1. « Selon la branche » : paternelle et maternelle sur les bonnes lignes de Listes → Personnes', async () => {
            const dlg = page.locator('dialog[open].cd-modal');
            await dlg.locator('[name="cd_mode"][value="branch"]').check();
            await waitRow(page, TAB, ID.jean, C.pat);
            const m = await table(page);
            assert.equal(m[ID.jean], C.pat, 'Jean : paternelle'); assert.equal(m[ID.henri], C.pat, 'Henri : paternelle');
            assert.equal(m[ID.louise], C.mat, 'Louise : maternelle'); assert.equal(m[ID.rose], C.mat, 'Rose : maternelle');
            assert.equal(m[ID.marc], '', 'Marc : hors des branches'); assert.equal(m[ID.paul], '', 'Paul : la personne de départ');
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-row-colors'))).mode, 'branch');
            await shot(page, 'c1-branche.png');
        });
        await t('C1. « ↶ Annuler » : de nouveau sans couleur, et la fenêtre suit', async () => {
            await toastUndo(page, /Couleurs des lignes/);
            await waitRow(page, TAB, ID.jean, '');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-row-colors')), null);
            assert.equal(await page.locator('dialog[open].cd-modal [name="cd_mode"]:checked').getAttribute('value'), 'none');
        });
        await t('C2. mes propres règles : la première vraie gagne ; ↑ change l’ordre ; couleur au nuancier ; teinte légère ; ↶ Annuler ; ↺ départ', async () => {
            const dlg = page.locator('dialog[open].cd-modal');
            await dlg.locator('details[data-cd-adv] > summary').click();
            const rows = dlg.locator('[data-cd-rule]');
            assert.equal(await rows.count(), 3, 'trois règles de départ : vivante, paternelle, maternelle');
            await rows.nth(0).locator('[data-cd-kind]').selectOption(`label:${ID.lab}`); // règle 1 : l'étiquette « Soldat »
            await waitRow(page, TAB, ID.henri, '#2f9e44');
            const st = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-row-colors')));
            assert.equal(st.mode, 'rules', 'toucher une règle choisit « mes propres règles »');
            assert.deepEqual(st.rules.map(r => r.k), ['label', 'pat', 'mat']);
            assert.equal(st.rules[0].c.toLowerCase(), '#2f9e44', 'la couleur de l’étiquette, déjà dans l’app');
            let m = await table(page);
            assert.equal(m[ID.henri], '#2f9e44', 'Henri : étiquette ET paternelle → la première règle gagne');
            assert.equal(m[ID.jean], C.pat); assert.equal(m[ID.louise], C.mat); assert.equal(m[ID.marc], '');
            // la paternelle passe devant : à la souris, la poignée ⠿ (Alt + ↑ au clavier) ; au doigt, la flèche ↑ (vérifiée à 390 px)
            await rows.nth(1).locator('.order-grip').focus(); await page.keyboard.press('Alt+ArrowUp');
            await waitRow(page, TAB, ID.henri, C.pat);
            assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-row-colors'))).rules.map(r => r.k), ['pat', 'label', 'mat']);
            assert.deepEqual(await dlg.locator('[data-cd-rule] .order-number').allTextContents(), ['01', '02', '03']);
            await page.evaluate(() => { const sw = document.querySelectorAll('dialog[open].cd-modal [data-cd-rule] [data-cd-sw]')[2]; sw._cdField.value = '#e8590c'; ['input', 'change'].forEach(ev => sw._cdField.input.dispatchEvent(new Event(ev, {bubbles: true}))); }); // comme le sélecteur de UI.colorField
            assert.equal(await dlg.locator('[data-cd-rule] [data-cd-sw] .ui-color').count(), 3, 'chaque règle a son UI.colorField');
            await waitRow(page, TAB, ID.louise, '#e8590c');
            assert.equal(await rowEl(page, TAB, ID.jean).evaluate(el => el.classList.contains('lc-rowc-tint')), false);
            await dlg.locator('[data-cd-tint]').check();
            await page.waitForFunction(id => document.querySelector(`#table-target tr[data-sel-id="${id}"], #table-target [data-open-person="${id}"]`)?.closest('tr, .ui-card')?.classList.contains('lc-rowc-tint'), ID.jean, {timeout: 8000});
            assert.equal(await rowEl(page, TAB, ID.marc).evaluate(el => el.classList.contains('lc-rowc-tint')), false, 'sans règle vraie, pas de teinte');
            await shot(page, 'c2-regles.png');
            // ↶ Annuler : au moins le dernier changement (la teinte) ; tous ceux de la fenêtre si le message était encore là
            await toastUndo(page, /Couleurs des lignes/);
            await page.waitForFunction(id => !document.querySelector(`#table-target tr[data-sel-id="${id}"], #table-target [data-open-person="${id}"]`)?.closest('tr, .ui-card')?.classList.contains('lc-rowc-tint'), ID.jean, {timeout: 8000});
            const back = await page.evaluate(() => localStorage.getItem('genealogie-row-colors'));
            assert.ok(back === null || JSON.parse(back).tint === false, `↶ Annuler retire la teinte (${back})`);
            assert.equal(await dlg.locator('[data-cd-tint]').isChecked(), false, 'la fenêtre suit');
            // « ↺ Remettre comme au départ » : plus aucune couleur, sans question
            await page.mouse.move(1000, 120); await page.waitForFunction(() => !document.querySelector('#toast-region .toast'), null, {timeout: 15000}).catch(() => {}); // les messages passent (ils couvrent le bas de la fenêtre)
            await dlg.locator('[data-ui-reset]').click();
            await waitRow(page, TAB, ID.jean, '');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-row-colors')), null);
            assert.equal(await dlg.locator('[name="cd_mode"]:checked').getAttribute('value'), 'none');
            await closeDlg(page);
        });
        await t('C2. la colonne de gauche suit le même réglage (première règle vraie, teinte) ; le tri ne change pas', async () => {
            await openCol(page);
            const order = () => page.evaluate(() => [...document.querySelectorAll('#person-list .person-list-item[data-person-id]')].map(el => el.dataset.personId).join(','));
            const o1 = await order();
            await setRC(page, {mode: 'branch'});
            await waitRow(page, COL, ID.jean, C.pat);
            let s = await side(page);
            assert.deepEqual([s[ID.jean], s[ID.henri], s[ID.louise], s[ID.rose], s[ID.marc], s[ID.paul]], [C.pat, C.pat, C.mat, C.mat, '', '']);
            assert.equal(await order(), o1, 'même ordre');
            await setRC(page, {mode: 'rules', rules: [{k: 'label', label: ID.lab, c: '#2f9e44'}, {k: 'living', c: '#20c56b'}, {k: 'pat', c: '#1971c2'}], tint: true});
            await waitRow(page, COL, ID.henri, '#2f9e44');
            s = await side(page);
            assert.deepEqual([s[ID.henri], s[ID.louise], s[ID.marc], s[ID.jean], s[ID.rose]], ['#2f9e44', '#20c56b', '#20c56b', '#1971c2', '']);
            assert.match(await rowEl(page, COL, ID.jean).evaluate(el => getComputedStyle(el).backgroundImage), /gradient/, 'un fond légèrement teinté');
            assert.equal(await order(), o1);
            await setRC(page, null);
            await waitRow(page, COL, ID.jean, '');
        });

        await t('C3. invité (consultation) : les mêmes couleurs, rien pour la fiche confidentielle ni les vivants masqués', async () => {
            php(`$pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['lcnda-vis-guests', '{"hide":true}']); $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['genealogie-row-colors', '{"mode":"rules","rules":[{"k":"living","c":"#20c56b"},{"k":"sosa","c":"#055dff"}]}']); echo 'ok';`);
            kioskOn(true);
            const g = await browser.newContext({viewport: {width: 1280, height: 860}});
            const gp = await g.newPage(); watch(gp, 'invité');
            try {
                await gp.goto(base, {waitUntil: 'load'}); await ready(gp);
                await setRC(gp, {mode: 'rules', rules: [{k: 'living', c: '#20c56b'}, {k: 'sosa', c: '#055dff'}]});
                await openCol(gp);
                await waitRow(gp, COL, ID.jean, '#055dff');
                const s = await side(gp);
                assert.equal(s[ID.henri], '#055dff', 'un ancêtre visible garde sa couleur');
                for (const id of [ID.rose, ID.louise, ID.marc]) assert.ok(!s[id], `fiche ${id} : aucune couleur ne dit « vivante » ou « ancêtre » (${s[id]})`);
                assert.equal(await gp.locator('[data-lc-rowc-open]').count(), 0, 'l’invité ne change pas le réglage');
                assert.equal(await gp.locator('#lc-distances').count(), 0);
            } finally { kioskOn(false); await g.close(); php(`$pdo->exec("DELETE FROM app_settings WHERE key IN ('lcnda-vis-guests','genealogie-row-colors')"); echo 'ok';`); }
        });

        /* ── 📏 unité ── */
        const units = () => page.evaluate(() => ({
            mesure: window.LCNDA_EXT.carteLibreSig.fmtLen(512), petite: window.LCNDA_EXT.carteLibreSig.fmtLen(0.25), surface: window.LCNDA_EXT.carteLibreSig.fmtArea(2),
            lieux: window.LCNDA_CARTES_OUTILS.fmtKm(181), apercu: document.querySelector('#lc-distances [data-cd-pv]')?.textContent || ''}));
        await t('C4. Réglages → Thème et couleurs : « 📏 Unité des distances », « Selon la langue de l’app » coché, km en français', async () => {
            await closeDlg(page);
            await page.goto(base + '#maintenance/look_theme'); await ready(page);
            await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Noms, dates, unités'}).first().click(); // l’onglet du cadre
            await page.waitForSelector('#lc-distances', {state: 'visible', timeout: 15000});
            const info = await page.$eval('#lc-distances', el => ({checked: el.querySelector('[name="cd_unit"]:checked')?.value, n: el.querySelectorAll('[name="cd_unit"]').length, adv: el.querySelector('details.cd-adv')?.open, both: el.querySelector('[data-cd="both"]')?.checked, pm: [...el.querySelectorAll('.cd-pm')].map(x => x.textContent)}));
            assert.deepEqual({checked: info.checked, n: info.n, adv: info.adv, both: info.both}, {checked: 'auto', n: 3, adv: false, both: false});
            assert.ok(info.pm.length >= 3 && info.pm.every(x => /^✓ .+ · ✗ .+/.test(x)), info.pm.join(' | '));
            const u = await units();
            assert.match(u.mesure, /^512\s?km$/); assert.match(u.lieux, /^181 km$/); assert.match(u.surface, /km²|ha/);
            assert.match(u.apercu, /181 km/); assert.match(u.apercu, /App en français → km/);
        });
        await t('C4. « Miles » : l’outil de mesure, les distances entre lieux et l’aperçu passent en miles ; ↶ Annuler', async () => {
            await page.check('#lc-distances [name="cd_unit"][value="mi"]'); await page.waitForTimeout(500);
            assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-distance-unit'))), {unit: 'mi', both: false});
            const u = await units();
            assert.equal(u.mesure, '318 mi'); assert.match(u.petite, /^0,2 mi$|^0\.2 mi$/); assert.match(u.surface, /sq mi/); assert.equal(u.lieux, '112 mi');
            assert.match(u.apercu, /112 mi/); assert.ok(!/181 km/.test(u.apercu));
            await toastUndo(page, /Distances/);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-distance-unit')), null);
            assert.match((await units()).mesure, /^512\s?km$/);
            assert.equal(await page.$eval('#lc-distances [name="cd_unit"]:checked', el => el.value), 'auto', 'le réglage suit');
        });
        await t('C4. « Kilomètres » puis avancé « Montrer les deux » : « 512 km · 318 mi »', async () => {
            await page.check('#lc-distances [name="cd_unit"][value="km"]'); await page.waitForTimeout(400);
            assert.match((await units()).mesure, /^512\s?km$/);
            await page.click('#lc-distances details.cd-adv > summary');
            await page.check('#lc-distances [data-cd="both"]'); await page.waitForTimeout(500);
            assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-distance-unit'))), {unit: 'km', both: true});
            const u = await units();
            assert.match(u.mesure, /^512\s?km · 318 mi$/); assert.equal(u.lieux, '181 km · 112 mi'); assert.match(u.apercu, /181 km · 112 mi/);
            await page.check('#lc-distances [name="cd_unit"][value="auto"]'); await page.uncheck('#lc-distances [data-cd="both"]'); await page.waitForTimeout(500);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-distance-unit')), null, 'au départ : la clé disparaît');
            await shot(page, 'c4-distances.png');
        });
        await ctx.close();

        await t('C5. 390 px, thème sombre : fenêtre des couleurs et réglage des distances sans débordement, lignes lisibles', async () => {
            const m = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark', isMobile: true, hasTouch: true});
            const mp = await m.newPage(); watch(mp, '390');
            try {
                await mp.goto(base + '#maintenance/look_theme', {waitUntil: 'load'}); await ready(mp);
                await mp.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Noms, dates, unités'}).first().click(); // l’onglet du cadre
                assert.equal(await mp.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); return document.documentElement.dataset.theme; }), 'dark');
                await setRC(mp, {mode: 'rules', rules: [{k: 'pat', c: '#1971c2'}, {k: 'mat', c: '#c2255c'}], tint: true});
                await mp.waitForSelector('#lc-distances', {state: 'attached', timeout: 15000});
                await mp.$eval('#lc-distances', el => el.scrollIntoView());
                await mp.$eval('#lc-distances details.cd-adv', d => { d.open = true; });
                const over = () => mp.evaluate(() => { const w = document.documentElement.clientWidth; return {doc: document.documentElement.scrollWidth - w, bad: [...document.querySelectorAll('#lc-distances *, dialog[open].cd-modal *')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).map(el => el.className || el.tagName).slice(0, 5)}; });
                let o = await over(); assert.ok(o.doc <= 1 && !o.bad.length, JSON.stringify(o));
                await shot(mp, 'c5-distances-390.png');
                await openListe(mp);
                const dlg = await openDlg(mp);
                await dlg.locator('details[data-cd-adv]').evaluate(d => { d.open = true; });
                await mp.waitForTimeout(400);
                assert.equal(await dlg.locator('[data-cd-rule]').nth(1).locator('[data-cd-up]').isVisible(), true, 'au doigt, les flèches ↑ ↓ se voient');
                const clash = await dlg.locator('[data-cd-rule]').first().evaluate(r => { const s = r.querySelector('select').getBoundingClientRect(), a = r.querySelector('.cd-rule-acts').getBoundingClientRect(), w = r.querySelector('[data-cd-sw]').getBoundingClientRect(); const hit = (x, y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1; return {acts: hit(s, a), sw: hit(s, w), selW: Math.round(s.width)}; });
                assert.deepEqual({acts: clash.acts, sw: clash.sw}, {acts: false, sw: false}, `rien ne se chevauche dans une règle (${JSON.stringify(clash)})`);
                assert.ok(clash.selW >= 150, `le menu garde de la place (${clash.selW} px)`);
                await dlg.locator('[data-cd-rule]').nth(1).locator('[data-cd-up]').tap();
                await mp.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-row-colors') || '{}').rules?.[0]?.k === 'mat', null, {timeout: 5000});
                await waitRow(mp, TAB, ID.jean, '#1971c2');
                o = await over(); assert.ok(o.doc <= 1 && !o.bad.length, JSON.stringify(o));
                const pv = await dlg.locator('[data-cd-pv] .cd-p').first().evaluate(el => { const cs = getComputedStyle(el); return {color: cs.color, bg: cs.backgroundColor}; });
                assert.notEqual(pv.color, 'rgb(0, 0, 0)', 'en sombre, le texte de l’aperçu reste clair');
                await shot(mp, 'c5-couleurs-390.png');
                await closeDlg(mp);
                await waitRow(mp, TAB, ID.jean, '#1971c2');
                assert.equal(await rowEl(mp, TAB, ID.jean).evaluate(el => el.classList.contains('lc-rowc-tint')), true, 'teinte en sombre');
                await setRC(mp, null);
            } finally { await m.close(); }
        });

        await t('C6. aucune erreur JavaScript, aucune boîte du navigateur', () => { assert.deepEqual(errs, []); });
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill();
        kioskOn(false);
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    finish();
})().catch(e => { console.error(e); finish(1); });
