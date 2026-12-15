'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Catalogue raisonné, en plus (maquette docs/design/catalogue-raisonne-plus.html) :   node tests/test-catalogue-raisonne-plus.js
 * Un vrai « php -S » sur une base neuve (une peintre MAZAUD, un peintre DURAND, un propriétaire LACOMBE, un vivant VALOMBRE), puis :
 *  1. serveur (lib/catalogue_plus.php, GET catplus / POST catplus_write) : « Seulement cette personne » (rôles, tous catalogues),
 *     lieux, personnes (« Mort pour la France »), vie de l'artiste, bibliographie (RIS, BibTeX), prêts qui reviennent, quiz,
 *     numéros « sautés exprès » ; en consultation : jamais un vivant ;
 *  2. navigateur : filtre et son bandeau (✕ avec « ↶ Annuler »), 🗺 Carte (5ᵉ vue), 🔢 numéros manquants (« 5 bis » à part),
 *     ✅ fiches à compléter, la boîte « En plus » d'une fiche (🕸 arbre, 💶 prix d'hier, 📄 prêts), 🔨 ventes aux enchères,
 *     🎨 Quiz des œuvres inscrit dans les jeux, 390 px sans débordement, thème sombre, consultation en lecture seule, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-crp-'));
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
const soon = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
const seed = String.raw`require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php';
$pdo = db();
art_ensure($pdo);
$ins = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)");
$person = function (string $f, string $l, string $g, string $living = 'deceased') use ($pdo, $ins): int { $ins->execute([$f, $l, $g, $living]); return (int) $pdo->lastInsertId(); };
$jm = $person('Jeanne', 'MAZAUD', 'female'); $ld = $person('Louis', 'DURAND', 'male'); $pl = $person('Paul', 'LACOMBE', 'male'); $vv = $person('Victor', 'VALOMBRE', 'male', 'living');
$bt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
$dt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='DEAT' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Rodez', 'France', 44.35, 2.57)"); $rodez = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Albi', 'France', 43.93, 2.15)"); $albi = (int) $pdo->lastInsertId();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[$jm, 1890, 1950, $rodez], [$ld, 1885, 1944, $albi], [$pl, 1870, 1940, null]] as [$p, $b, $d, $plc]) { $ev->execute([$p, $bt, $b, (string) $b, $plc]); $ev->execute([$p, $dt, $d, (string) $d, null]); }
art_make_artist($pdo, $jm, 'peintre'); art_make_artist($pdo, $ld, 'peintre');
$save = fn(int $pid, string $kind, array $data) => art_save_item($pdo, ['person_id' => $pid, 'kind' => $kind, 'data' => $data, 'parent_id' => 0])['id'];
$img = 'crp-seed.jpg';
if (function_exists('imagecreatetruecolor')) { $im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 40, 90, 160)); imagejpeg($im, MEDIA_DIR . '/' . $img); }
else { file_put_contents(MEDIA_DIR . '/' . $img, base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=')); }
$pdo->prepare("INSERT INTO media(title, filename, thumbnail, media_type) VALUES('Face', ?, ?, 'image')")->execute([$img, $img]); $mid = (int) $pdo->lastInsertId();
$ph = fn(string $k) => ['mid' => $mid, 'f' => $img, 'k' => $k];
$book = $save($jm, 'book', ['title' => 'Jeanne Mazaud, peintre du Rouergue', 'year' => '1975', 'authors' => [['pname' => 'Anne DURAND']]]);
$expo = $save($jm, 'exhibition', ['title' => 'Salon de Rodez', 'dates' => '1931', 'place' => ['plid' => $rodez, 'title' => 'Rodez']]);
$owner = ['pid' => $pl, 'title' => 'Paul LACOMBE'];
$etude = $save($jm, 'work', ['title' => 'Étude pour le Port', 'date' => '1929', 'catref' => 'CR 1', 'technique' => 'Crayon', 'h' => '20', 'w' => '30']);
$port = $save($jm, 'work', ['title' => 'Le Port', 'date' => '1930', 'catref' => 'CR 2', 'technique' => 'Huile sur toile', 'h' => '46', 'w' => '55', 'photos' => [$ph('face'), $ph('signature')],
    'location' => ['plid' => $rodez, 'title' => 'Rodez'], 'status' => 'prive', 'painted_at' => ['plid' => $albi, 'title' => 'Albi'],
    'provenance' => [['date' => '1931', 'mode' => 'achat', 'owner' => $owner, 'price' => '2000 F']], 'exhibitions' => [['ex' => ['iid' => $expo, 'title' => 'Salon de Rodez', 'kind' => 'exhibition'], 'catno' => 'n° 4']],
    'literature' => [['ref' => ['iid' => $book, 'title' => 'Jeanne Mazaud', 'kind' => 'book'], 'page' => 'p. 12']],
    'related' => [['w' => ['iid' => $etude, 'title' => 'Étude pour le Port', 'kind' => 'work'], 'rel' => 'etude']],
    'loans' => [['borrower' => 'Musée de Rodez', 'from' => '2026-01-01', 'to' => '${soon}', 'step' => 'away']]]);
$save($jm, 'work', ['title' => 'Barques', 'date' => '1932', 'catref' => 'CR 3', 'photos' => [$ph('face')], 'technique' => 'Gouache']);
$save($jm, 'work', ['title' => 'Mas', 'date' => '1935', 'catref' => 'CR 5', 'photos' => [$ph('face')], 'technique' => 'Huile sur bois', 'sale' => 'Vente Rodez 1987, lot 12']);
$save($jm, 'work', ['title' => 'Mas (variante)', 'date' => '1936', 'catref' => 'CR 5 bis', 'photos' => [$ph('face')], 'technique' => 'Aquarelle']);
$save($jm, 'work', ['title' => 'Le Pont', 'date' => '1938', 'catref' => 'CR 7', 'photos' => [$ph('face')], 'technique' => 'Pastel', 'owner' => ['pid' => $vv, 'title' => 'Victor VALOMBRE']]);
$save($ld, 'work', ['title' => 'Portrait de Paul', 'date' => '1925', 'sitters' => [$owner]]);
echo json_encode(['jm' => $jm, 'ld' => $ld, 'pl' => $pl, 'vv' => $vv, 'port' => $port, 'etude' => $etude]);
`;
const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', seed], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
if (r.status !== 0 || !/\{"jm"/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
const ids = JSON.parse(r.stdout.slice(r.stdout.indexOf('{"jm"')));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const kioskOn = on => { const f = path.join(dir, 'consultation.json'); if (on) fs.writeFileSync(f, JSON.stringify({ hash: 'x', since: '2026-10-28' })); else if (fs.existsSync(f)) fs.unlinkSync(f); };

(async () => {
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    const get = async q => (await fetch(base + 'api.php?action=catplus&' + q)).json();
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(x => setTimeout(x, 100)); } }
    let browser = null;
    try {
        /* 1. serveur */
        const P = await get('op=person&person_id=' + ids.pl);
        assert.equal(P.items.length, 2, 'Paul LACOMBE : une œuvre de MAZAUD (propriétaire) et une de DURAND (modèle)');
        assert.equal(P.catalogues, 2, 'deux catalogues');
        const roles = P.items.flatMap(i => i.roles);
        assert.ok(roles.includes('propriétaire') && roles.includes('modèle'), 'les rôles : ' + roles);
        const PE = await get(`op=people&ids=${ids.jm},${ids.vv}`);
        assert.equal(PE.people.find(p => p.id === ids.jm).death, 1950, 'année de mort');
        const AR = await get('op=artist&person_id=' + ids.jm);
        assert.ok(AR.life.some(e => e.name === 'Rodez'), 'les lieux de la vie de l’artiste');
        const PL = await get('op=places&ids=' + AR.life.map(e => e.place_id).join(','));
        assert.ok(PL.places.some(p => p.name === 'Rodez' && Math.abs(p.lat - 44.35) < 0.01), 'les lieux et leurs coordonnées');
        const B = await get('op=biblio&person_id=' + ids.jm);
        assert.equal(B.books.length, 1, 'un livre'); assert.ok(/TY {2}- BOOK/.test(B.ris), 'RIS'); assert.ok(/@book\{/.test(B.bibtex), 'BibTeX');
        assert.ok(B.refs.some(x => x.work === ids.port && /12/.test(x.page || x.fr)), 'l’œuvre citée p. 12');
        const LD = await get('op=loans_due');
        assert.equal(LD.loans.length, 1, 'un prêt revient dans 5 jours'); assert.equal(LD.loans[0].item, ids.port);
        const Q = await get('op=quiz');
        assert.ok(Q.works.length >= 5 && Q.works.every(w => /^media\//.test(w.img)), 'le quiz : œuvres avec photo');
        assert.deepEqual((await get('op=notes&person_id=' + ids.jm)).different, [], 'pas de note au départ');
        assert.ok((await get('op=nimporte')).error, 'demande inconnue refusée');
        kioskOn(true);
        assert.ok((await get('op=person&person_id=' + ids.vv)).error, 'consultation : pas un vivant');
        const PK = await get('op=person&person_id=' + ids.pl);
        assert.ok(!JSON.stringify(PK.people || []).includes('VALOMBRE'), 'consultation : le vivant n’est pas nommé');
        kioskOn(false);
        console.log('✓ serveur : filtre par personne, lieux, personnes, vie, bibliographie, prêts, quiz, consultation');

        let pw = null;
        for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const errors = [];
        const ready = () => window.LCNDA_APP?.api && window.LCNDA_EXT?.onglets?.catalogue && window.LCNDA_EXT?.catPlus?.mapHtml && window.LCNDA_ART?.defs?.auction;
        const open = async (vp, init = null) => {
            const ctx = await browser.newContext({ viewport: vp });
            await ctx.route(/cdn\.jsdelivr\.net|unpkg\.com|tile|openstreetmap|arcgis|ign\.fr/, x => x.abort());
            const page = await ctx.newPage();
            page.on('pageerror', e => errors.push(String(e.message)));
            page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
            await page.goto(base); await page.waitForFunction(ready);
            if (init) { await page.evaluate(init); await page.reload(); await page.waitForFunction(ready); }
            return { ctx, page };
        };
        const show = () => { localStorage.setItem('genealogie-menu-catalogue', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); };
        const home = async (page, pid) => { await page.evaluate(id => { location.hash = '#catalogue/' + id; }, pid); await page.waitForSelector('#workspace [data-ong-page="catalogue"]'); };
        let { ctx, page } = await open({ width: 1440, height: 900 }, show);
        await home(page, ids.jm);
        assert.ok(await page.locator('#workspace [data-crp="filter-menu"]').count(), 'le bouton « Filtrer ▾ »');

        /* 11a 👤 Seulement cette personne */
        await page.evaluate(id => window.LCNDA_EXT.catPlus.setFilter({ id, name: 'Paul LACOMBE' }), ids.pl);
        await page.waitForSelector('#workspace [data-crp-banner]');
        await page.waitForFunction(() => /2 œuvres/.test(document.querySelector('[data-crp-banner]')?.textContent || ''));
        const roleChips = await page.locator('#workspace .crp-roles .crp-chip.is-role').count();
        assert.ok(roleChips >= 2, 'les rôles en pastilles : ' + roleChips);
        await page.click('#workspace [data-crp="filter-clear"]');
        await page.waitForSelector('#workspace [data-crp-banner]', { state: 'detached' });
        assert.ok(await page.locator('.toast, [role=status]').filter({ hasText: 'Filtre retiré' }).count(), '« Filtre retiré » avec « ↶ Annuler »');
        console.log('✓ 👤 filtre « Seulement cette personne » : bandeau, rôles, ✕ avec annuler');

        /* 1 🗺 la carte */
        await page.click('#workspace [data-ong-homeview="map"]');
        await page.waitForSelector('#workspace [data-crp-map] .person-map-stage, #workspace [data-crp-map] .h-map-empty');
        assert.ok(await page.locator('#workspace [data-crp-map] .person-map-stage').count(), 'la carte est dessinée');
        await page.click('#workspace [data-crp="map-layer"][data-k="made"]');
        await page.waitForSelector('#workspace [data-crp-mapyear]:not([hidden])');
        console.log('✓ 🗺 la carte (5ᵉ vue), couche « Lieux de création »');

        /* 2 🔢 numéros, 10a ✅ à compléter */
        const nums = await page.evaluate(async () => { const C = window.LCNDA_EXT.catPlus, st = window.LCNDA_EXT.onglets.catalogue.store(); const n = C.numbers(st, await C.notes(st.pid)); return { gaps: n.gaps, extra: n.extra.map(x => x.it.data.catref) }; });
        assert.deepEqual(nums.gaps, [4, 6], 'les numéros manquants'); assert.deepEqual(nums.extra, ['CR 5 bis'], '« 5 bis » à part');
        await page.evaluate(() => window.LCNDA_EXT.catPlus.cmd.numbers());
        await page.waitForSelector('dialog .crp-numbers'); await page.keyboard.press('Escape');
        await page.evaluate(() => window.LCNDA_EXT.catPlus.cmd.complete());
        await page.waitForSelector('dialog .crp-todo'); await page.keyboard.press('Escape');
        console.log('✓ 🔢 numéros manquants, ✅ fiches à compléter');

        /* la fiche : arbre, prix d'hier, prêts */
        await page.evaluate(id => window.LCNDA_EXT.onglets.catalogue.select({ id }), ids.port);
        await page.waitForSelector('#workspace [data-crp-panel]');
        const panel = await page.evaluate(() => { const p = document.querySelector('#workspace [data-crp-panel]'); return { tree: !!p.querySelector('svg'), prix: /€/.test(p.textContent), pret: !!p.querySelector('.crp-loan'), steps: p.querySelectorAll('.crp-steps li').length }; });
        assert.deepEqual(panel, { tree: true, prix: true, pret: true, steps: 5 }, 'la boîte « En plus »');
        console.log('✓ fiche : 🕸 arbre, 💶 prix d’hier, 📄 prêt en 5 étapes');

        /* 📄 retour du prêt : constat copié dans « États et restaurations » */
        await page.click('#workspace [data-crp-panel] [data-crp="loan-next"]');
        await page.waitForSelector('dialog[open] [name="back"]'); await page.fill('dialog[open] [name="back"]', 'Petit éclat en bas à gauche');
        await page.locator('dialog[open]:has([name="back"]) [type=submit]').click();
        await page.waitForFunction(id => { const it = window.LCNDA_EXT.onglets.catalogue.store().get(id); return it?.data?.loans?.[0]?.step === 'back'; }, ids.port);
        const back = await page.evaluate(id => window.LCNDA_EXT.onglets.catalogue.store().get(id).data, ids.port);
        assert.equal(back.status, 'prive', 'le statut d’avant reste'); assert.ok(back.states.some(x => /éclat/.test(x.state)), 'constat copié');

        /* les outils en fenêtre : bibliographie, sosies, signatures, à l'échelle */
        for (const [cmd, sel] of [['biblio', 'dialog .crp-bib'], ['twins', 'dialog .crp-twins, dialog .ui-empty, dialog .empty-state'], ['signatures', 'dialog .crp-sigs'], ['scale', 'dialog .crp-scroll svg']]) {
            await page.evaluate(c => window.LCNDA_EXT.catPlus.cmd[c]({ dataset: {} }), cmd);
            await page.waitForSelector(sel); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
        }
        console.log('✓ 📄 retour de prêt, 📚 bibliographie, 🪞 sosies, ✍️ signatures, 📐 à l’échelle');

        /* 🔨 un lot vendu : une étape de provenance, avec « ↶ Annuler » */
        await page.evaluate(id => { const st = window.LCNDA_EXT.onglets.catalogue.store(); return window.LCNDA_ART.saveItem(st, 'auction', 0, { title: 'Tableaux modernes', house: 'Étude DURAND', date: '1987', lots: [{ lot: '12', w: { iid: id, title: 'Le Port', kind: 'work' }, price: '3000 F', sold: 'oui' }] }); }, ids.port);
        const prov = await (await fetch(base + 'api.php?action=art&op=item&id=' + ids.port)).json().catch(() => null);
        const steps = prov?.item?.data?.provenance || await page.evaluate(id => window.LCNDA_EXT.onglets.catalogue.store().get(id).data.provenance, ids.port);
        assert.ok(steps.some(p => /lot 12/.test(p.how) && p.mode === 'vente'), 'étape « vendue, lot 12 »');

        /* 📐 chaque dessin, chaque feuille s'améliore dans l'atelier de mise en page (même contenu) */
        const closeLy = () => page.evaluate(() => document.querySelectorAll('dialog.ly-editor, dialog.h-modal').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
        const inLayout = async (run, arg, want, label) => {
            await closeLy(); await page.evaluate(run, arg);
            // un dessin (SVG) passe par « 📐 Mettre dans un livre » (rangé dans les médias), une feuille s'ouvre tout de suite
            await page.waitForSelector('dialog.ly-editor[open], dialog[open] [name="to"]', { timeout: 15000 });
            if (await page.locator('dialog[open] [name="to"]').count()) await page.locator('dialog[open]:has([name="to"]) [type=submit]').click();
            await page.waitForSelector('dialog.ly-editor[open]', { timeout: 20000 });
            const got = await page.evaluate(() => { const d = document.querySelector('dialog.ly-editor[open]'); return { text: d.textContent + ' ' + (d.querySelector('[data-ly-name]')?.value || ''), img: d.querySelectorAll('img, image').length }; });
            assert.ok(want === 'img' ? got.img > 0 : got.text.includes(want), `📐 ${label} : l’atelier s’ouvre avec le contenu (${want}) : ${got.text.slice(0, 200)}`);
            await closeLy();
        };
        await inLayout(id => window.LCNDA_EXT.catPlus.cmd.certificate({ dataset: { id: String(id), layout: '1' } }), ids.port, 'Le Port', 'certificat');
        await inLayout(() => window.LCNDA_EXT.catPlus.cmd.cartels({ dataset: { layout: '1' } }), null, 'Barques', 'cartels');
        await inLayout(id => document.querySelector(`#workspace [data-crp-panel="${id}"] [data-crp="tree-layout"]`).click(), ids.port, 'img', 'arbre de l’œuvre');
        await inLayout(async () => { window.LCNDA_EXT.catPlus.cmd.scale({ dataset: {} }); await new Promise(r => setTimeout(r, 300)); document.querySelector('dialog[open] [data-crp="scale-layout"]').click(); }, null, 'img', 'à l’échelle');
        console.log('✓ 📐 certificat, cartels, arbre, à l’échelle : dans l’atelier de mise en page');

        /* 🔨 ventes aux enchères, 🎲 quiz inscrit */
        assert.equal(await page.evaluate(() => window.LCNDA_ART.defs.auction.label), 'Vente aux enchères');
        const quiz = await page.evaluate(async () => { await window.LCNDA_LAZY?.load?.('jeux'); return window.LCNDA_JEUX_FAMILLE?.KEYS || []; });
        assert.ok(quiz.includes('quiz_oeuvres'), 'le quiz des œuvres est un jeu de la famille');
        console.log('✓ 🔨 sorte « Vente aux enchères », 🎨 quiz des œuvres inscrit');
        await ctx.close();

        /* 390 px */
        ({ ctx, page } = await open({ width: 390, height: 844 }, show));
        await home(page, ids.jm);
        for (const v of ['map', 'stats', 'wall']) {
            await page.click(`#workspace [data-ong-homeview="${v}"]`).catch(() => {}); await page.waitForTimeout(600);
            const w = await page.evaluate(() => document.documentElement.scrollWidth);
            assert.ok(w <= 392, `390 px (${v}) : pas de débordement (${w})`);
        }
        await ctx.close();

        /* sombre */
        ({ ctx, page } = await open({ width: 1440, height: 900 }, () => { localStorage.setItem('genealogie-menu-catalogue', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('genealogie-design', JSON.stringify({ ...window.LCNDA_APP.readDesignSettings(), preset: 'dark' })); }));
        for (let i = 0; i < 3 && await page.evaluate(() => document.documentElement.dataset.theme !== 'dark'); i++) {
            await page.evaluate(() => localStorage.setItem('genealogie-design', JSON.stringify({ ...window.LCNDA_APP.readDesignSettings(), preset: 'dark' }))); await page.reload(); await page.waitForFunction(ready); await page.waitForTimeout(800);
        }
        await home(page, ids.jm);
        await page.evaluate(id => window.LCNDA_EXT.catPlus.setFilter({ id, name: 'Paul LACOMBE' }), ids.pl);
        await page.waitForSelector('#workspace .crp-chip.is-role');
        const dark = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.querySelector('#workspace .crp-chip.is-role')).backgroundColor }));
        const lum = c => { const m = c.match(/\d+/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; };
        assert.equal(dark.theme, 'dark'); assert.ok(lum(dark.bg) < 90, 'pastille sombre : ' + dark.bg);
        await page.evaluate(() => window.LCNDA_EXT.catPlus.setFilter(null, { undo: false }));
        await ctx.close();
        console.log('✓ 390 px, sombre');

        /* consultation : lecture seule, pas de vivant */
        kioskOn(true);
        ({ ctx, page } = await open({ width: 1440, height: 900 }, show));
        await home(page, ids.jm);
        await page.evaluate(id => window.LCNDA_EXT.onglets.catalogue.select({ id }), ids.port);
        await page.waitForSelector('#workspace [data-crp-panel]');
        const ro = await page.evaluate(() => ({ loan: !!document.querySelector('[data-crp="loan-new"], [data-crp="loan-next"]'), vivant: /VALOMBRE/.test(document.querySelector('#workspace').textContent) }));
        assert.deepEqual(ro, { loan: false, vivant: false }, 'consultation : lecture seule, vivant pas nommé');
        await ctx.close();
        kioskOn(false);
        console.log('✓ consultation');
        assert.deepEqual(errors, [], 'aucune erreur JS');
        console.log('✓ aucune erreur JS');
    } finally {
        kioskOn(false);
        if (browser) await browser.close();
        proc.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    }
})().catch(e => { console.error(e); process.exit(1); });
