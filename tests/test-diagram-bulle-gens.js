'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔢 Générations au choix, 💬 bulle des données, ⏱ lecture De / À dans les diagrammes :
 *     node tests/test-diagram-bulle-gens.js            (BULLE_PORT=port ; SHOTS=dossier pour des captures)
 *  1. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND ; une vivante, une fiche confidentielle) :
 *     diagram_bulle masque les vivants et les fiches confidentielles ; 17 générations acceptées, 99 bornées à 50 ;
 *  2. navigateur (Playwright ; sinon sauté) :
 *     - « Générations » : − [17] + et les raccourcis rangés ; 17 envoyé au serveur, 99 borné à 50 ; un préréglage « Graphique » à 14 ;
 *       une valeur posée par un diagramme rouvert est gardée ; un diagramme enregistré garde son o.gens ;
 *     - carte en grille : un clic sur la case « 23 » ouvre la bulle avec les bonnes personnes ; la vivante n'y est jamais nommée ;
 *     - « 💬 Bulle » de Personnaliser : champs, ordre, texte à variables, cadre (LCNDA_EXT.cadres), ↶ Annuler ; gardé dans spec.o.bulle ;
 *     - clavier : Entrée sur une case ouvre, Échap ferme (l'éditeur reste ouvert), le focus revient sur la case ;
 *     - lecture dans le temps : De / À limitent les années lues, le pas (25 ans), la vidéo reçoit seulement ces années ;
 *     - 390 px en sombre : la bulle est une feuille en bas de l'écran, pas de défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
let chromium = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);
const SECRET = /Zoé|VIVANTE|Notaire|SECRET/;

// les lignes de la carte en grille : quatre naissances dans la Creuse (23), dont une vivante ; un décès en Corrèze
const AUB = 'Aubusson 45.957, 2.168', GUE = 'Guéret 46.171, 1.872', TUL = 'Tulle 45.2694, 1.768';
const ROWS = [
    { label: AUB, date: '1785', what: 'n', pid: 1, name: 'Jean MAZAUD', zone: '23' },
    { label: GUE, date: '1790', what: 'n', pid: 2, name: 'Marie LACOMBE', zone: '23' },
    { label: AUB, date: '1812', what: 'n', pid: 3, name: 'Paul DURAND', zone: '23' },
    { label: AUB, date: '1990', what: 'n', pid: 4, name: 'Zoé VIVANTE', zone: '23' },
    { label: TUL, date: '1861', what: 'd', pid: 2, name: 'Marie LACOMBE', zone: '19' },
    { label: TUL, date: '1800', what: 'n', pid: 5, name: 'Pierre MAZAUD', zone: '19' },
];

(async () => {
    if (!phpPath) { console.log('— PHP absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bulle-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES (1,'Aubusson','Creuse','France',45.957,2.168,'23'),(2,'Guéret','Creuse','France',46.171,1.872,'23'),(3,'Tulle','Corrèze','France',45.2694,1.768,'19')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$ins->execute([1, 'Jean', 'MAZAUD', 'male', 'deceased', 1, 0]); $ev->execute(['person', 1, $t('BIRT'), '12 mars 1785', 1785, 1]); $ev->execute(['person', 1, $t('DEAT'), '1850', 1850, 1]);
$ins->execute([2, 'Marie', 'LACOMBE', 'female', 'deceased', 0, 0]); $ev->execute(['person', 2, $t('BIRT'), '1790', 1790, 2]); $ev->execute(['person', 2, $t('DEAT'), '4 mai 1861', 1861, 3]);
$ins->execute([3, 'Paul', 'DURAND', 'male', 'deceased', 0, 0]); $ev->execute(['person', 3, $t('BIRT'), '1812', 1812, 1]);
$ins->execute([4, 'Zoé', 'VIVANTE', 'female', 'living', 0, 0]); $ev->execute(['person', 4, $t('BIRT'), '1990', 1990, 1]);
$ins->execute([5, 'Pierre', 'MAZAUD', 'male', 'deceased', 0, 0]); $ev->execute(['person', 5, $t('BIRT'), '1800', 1800, 3]);
$ins->execute([6, 'Notaire', 'SECRET', 'male', 'deceased', 0, 1]); $ev->execute(['person', 6, $t('BIRT'), '1700', 1700, 1]);
// Jean (1) a pour parents Pierre (5) et Marie (2) : une petite ascendance
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,5,2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = Number(process.env.BULLE_PORT) || await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    let browser = null;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (action, q) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).json();

        /* ═════ 1. Serveur ═════ */
        await t('serveur : la bulle relit les personnes, vivante et fiche confidentielle masquées', async () => {
            const r = await api('diagram_bulle', { ids: '1,4,6,2,abc,0,-3' });
            assert.deepEqual(r.people.map(p => p.ask), [1, 4, 6, 2]);
            const [jean, zoe, sec, marie] = r.people;
            assert.equal(jean.name, 'Jean MAZAUD'); assert.equal(jean.birth.place, 'Aubusson'); assert.equal(jean.birth.year, 1785); assert.equal(marie.death.place, 'Tulle');
            assert.deepEqual([zoe.id, zoe.hidden, zoe.birth, zoe.name], [0, 'living', null, 'Personne vivante']);
            assert.deepEqual([sec.id, sec.hidden, sec.name], [0, 'private', 'Fiche confidentielle']);
            assert.doesNotMatch(JSON.stringify(r), SECRET);
            assert.deepEqual((await api('diagram_bulle', { ids: '' })).people, []);
        });
        await t('serveur : « gens » accepte n’importe quel entier dans la borne (17), et borne le reste (99 → 50, -2 → 2)', async () => {
            assert.equal((await api('diagram_nouveaux3', { what: 'branches', root: 1, gens: 17 })).gens, 17);
            assert.equal((await api('diagram_nouveaux3', { what: 'branches', root: 1, gens: 99 })).gens, 50);
            assert.equal((await api('diagram_nouveaux3', { what: 'branches', root: 1, gens: 0 })).gens, 2);
            const areas = await api('cartes_plus2', { what: 'areas', group: 'gen', gens: 17, root: 1, ev: 'births' }); assert.ok(Array.isArray(areas.rows), JSON.stringify(areas).slice(0, 200));
            assert.ok((await api('cartes_plus2', { what: 'areas', group: 'gen', gens: 99, root: 1, ev: 'births' })).rows.length >= 1);
            assert.equal((await api('diagram_genea', { what: 'fan', gens: 99 })).gens, 10, 'l’éventail reste borné par son dessin');
        });

        /* ═════ 2. Navigateur ═════ */
        if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
        browser = await chromium.launch();
        const errors = [];
        const page = async (opts, label) => {
            const ctx = await browser.newContext(opts), p = await ctx.newPage();
            p.on('pageerror', e => errors.push(`${label} : ${e.message} ${String(e.stack || '').split('\n').slice(1, 3).join(' ')}`));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(`${label} : ${m.text()}`); });
            p.on('dialog', d => d.dismiss());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramBulle && window.LCNDA_EXT?.diagramGens, null, { timeout: 25000 });
            // l'app finit de démarrer (elle referme les fenêtres ouvertes trop tôt) : on attend qu'elle soit calme
            await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(1200);
            return p;
        };
        const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        // ferme l'éditeur et les fenêtres ouvertes par l'essai (les fenêtres de l'app, comme la visionneuse, restent dans la page)
        const closeAll = p => p.evaluate(() => { window.LCNDA_EXT.diagramBulle.close(); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); document.querySelectorAll('dialog.h-dg-dlg, dialog.dfa-people').forEach(d => d.remove()); });
        const openSpec = async (p, spec) => { await closeAll(p); await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, { spec: s, name: 'Essai' }), spec); await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg'); };
        const tileSpec = { kind: 'tilegrid', o: { title: 'Naissances' }, rows: ROWS };
        const center = (p, sel) => p.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        const bubbleText = p => p.$eval('.h-bl[data-bl-pop]', e => e.textContent.replace(/\s+/g, ' ').trim());

        const p = await page({ viewport: { width: 1280, height: 900 } }, '1280');
        await t('générations : un nombre libre (− [17] +), les raccourcis rangés ; 17 envoyé, 99 borné à 50', async () => {
            await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'lifearea' }));
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg'); await p.click('.h-dg-dlg [data-dg-tab="app"]');
            await p.waitForSelector('.h-dg-dlg .h-gens [data-cq="gens"]');
            const opts = await p.$$eval('.h-dg-dlg [data-cq="gens"] option', l => l.map(o => Number(o.value)));
            assert.deepEqual(opts, [...opts].sort((a, b) => a - b), 'rangés dans l’ordre : ' + opts); for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 15, 20]) assert.ok(opts.includes(n), 'raccourci ' + n);
            await p.fill('.h-dg-dlg .h-gens-n', '17'); await p.press('.h-dg-dlg .h-gens-n', 'Enter');
            assert.equal(await p.$eval('.h-dg-dlg [data-cq="gens"]', e => e.value), '17');
            const sent = new Promise(res => { const on = q => { if (/action=cartes_plus2/.test(q.url()) && /what=areas/.test(q.url())) { p.off('request', on); res(new URL(q.url()).searchParams.get('gens')); } }; p.on('request', on); });
            await p.click('.h-dg-dlg [data-cq-go]'); assert.equal(await sent, '17', 'envoyé au serveur');
            // les données prises, l'éditeur montre « Données » : retour à « Depuis l'app », la valeur est restée
            await p.waitForFunction(() => document.querySelector('.h-dg-dlg .h-dg-tabs .is-active')?.dataset.dgTab === 'data'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg .h-gens-n');
            await p.fill('.h-dg-dlg .h-gens-n', '99'); await p.press('.h-dg-dlg .h-gens-n', 'Enter');
            assert.equal(await p.$eval('.h-dg-dlg [data-cq="gens"]', e => e.value), '50', 'borné à 50'); assert.equal(await p.$eval('.h-dg-dlg .h-gens-n', e => e.value), '50');
            assert.equal(await p.$eval('.h-dg-dlg [data-gens-inc]', e => e.disabled), true, '＋ éteint à 50');
            await p.click('.h-dg-dlg [data-gens-dec]'); assert.equal(await p.$eval('.h-dg-dlg [data-cq="gens"]', e => e.value), '49');
            // un menu choisi comme avant (les essais, les préréglages) suit aussi
            await p.selectOption('.h-dg-dlg [data-cq="gens"]', '6'); assert.equal(await p.$eval('.h-dg-dlg .h-gens-n', e => e.value), '6');
        });
        await t('générations : un préréglage « Graphique » (14) et une valeur reposée par un diagramme rouvert (7, 33) sont gardés', async () => {
            const i = await p.evaluate(() => window.LCNDA_EXT.diagramGraphique.PANELS.lifearea.findIndex(x => x[1]['[data-cq="gens"]'] === '14'));
            assert.ok(i >= 0, 'le préréglage 14 existe');
            if (!await p.$('.h-dg-dlg [data-dgg]')) await p.click('.h-dg-dlg [data-dg-tab="app"]');
            await p.selectOption('.h-dg-dlg [data-dgg]', String(i)); await p.waitForTimeout(200);
            assert.equal(await p.$eval('.h-dg-dlg [data-cq="gens"]', e => e.value), '14'); assert.equal(await p.$eval('.h-dg-dlg .h-gens-n', e => e.value), '14');
            await p.$eval('.h-dg-dlg [data-cq="gens"]', e => { e.value = '33'; }); assert.equal(await p.$eval('.h-dg-dlg .h-gens-n', e => e.value), '33', 'une valeur qui n’était pas au menu');
            assert.ok(await p.$eval('.h-dg-dlg [data-cq="gens"]', e => [...e.options].some(o => o.value === '33')));
            // un ancien diagramme enregistré avec 7 générations : rouvert tel quel
            const id = await p.evaluate(async () => { const r = await window.LCNDA_APP.api('save_diagram', {}, { method: 'POST', body: { name: 'Éventail ancien', kind: 'fan', spec: { kind: 'fan', o: { gens: 7, title: 'Éventail ancien' }, rows: [{ sosa: 1, name: 'Jean MAZAUD', value: '50' }] } } }); return r.result?.id ?? r.id; });
            assert.ok(id > 0, 'enregistré : ' + JSON.stringify(id)); await closeAll(p); await p.evaluate(i2 => window.LCNDA_EXT.openDiagramEditor(i2), id);
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg');
            assert.equal(await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blSpec?.o?.gens), 7);
        });
        await t('carte en grille : un clic sur la case « 23 » ouvre la bulle avec les bonnes personnes ; la vivante n’est pas nommée', async () => {
            await openSpec(p, tileSpec); await p.waitForSelector('.h-dg-dlg [data-dg-preview] [data-cq3-tile="23"][data-bl]');
            assert.equal(await p.$eval('.h-dg-dlg [data-cq3-tile="23"]', e => e.dataset.n), '4');
            const at = await center(p, '.h-dg-dlg [data-cq3-tile="23"] rect'); await p.mouse.click(at.x, at.y);
            await p.waitForSelector('.h-dg-dlg .h-bl [data-bl-list]');
            const txt = await bubbleText(p);
            assert.match(txt, /Creuse \(23\)/); assert.equal(await p.$eval('.h-bl[data-bl-pop] .h-bl-v', e => e.textContent), '4');
            for (const n of ['Jean MAZAUD', 'Marie LACOMBE', 'Paul DURAND']) assert.match(txt, new RegExp(n));
            assert.doesNotMatch(txt, /Pierre MAZAUD/, 'pas une personne d’une autre case'); assert.doesNotMatch(txt, SECRET, 'la vivante jamais nommée'); assert.match(txt, /Personne vivante/);
            assert.match(txt, /Aubusson/); assert.match(txt, /Guéret/);
            assert.deepEqual(await p.$$eval('.h-bl[data-bl-pop] [data-bl-open]', l => l.map(b => Number(b.dataset.blOpen)).sort()), [1, 2, 3], 'chacun ouvre sa fiche (pas la vivante)');
            assert.ok(await p.$('.h-bl[data-bl-pop] [data-bl-take]'), '🧺 panier'); assert.ok(await p.$('.h-bl[data-bl-pop] [data-bl-copy]'), '⧉ copier'); assert.ok(await p.$('.h-bl[data-bl-pop] [data-bl-pin]'), '📌 figer');
            assert.equal(await p.$eval('.h-dg-dlg [data-dg-preview] svg', s => /h-bl/.test(s.outerHTML)), false, 'la bulle n’est pas dans le dessin (export)');
            await shot(p, 'bulle-1280');
            await p.mouse.click(10, 10); await p.waitForFunction(() => !document.querySelector('.h-bl[data-bl-pop]'));
            // la vivante, aussi en mode consultation
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await p.mouse.click(at.x, at.y); await p.waitForSelector('.h-bl[data-bl-pop] [data-bl-list]');
            assert.doesNotMatch(await bubbleText(p), SECRET); assert.equal(await p.$('.h-bl[data-bl-pop] [data-bl-take]'), null, 'pas de panier en consultation'); assert.equal(await p.$('.h-bl[data-bl-pop] [data-bl-pin]'), null);
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.diagramBulle.close(); });
        });
        await t('clavier : Entrée sur une case ouvre la bulle, Échap la ferme (pas l’éditeur), le focus revient sur la case', async () => {
            await p.focus('.h-dg-dlg [data-cq3-tile="23"]'); assert.equal(await p.$eval('.h-dg-dlg [data-cq3-tile="23"]', e => [e.getAttribute('role'), e.getAttribute('tabindex')].join()), 'button,0');
            await p.keyboard.press('Enter'); await p.waitForSelector('.h-bl[data-bl-pop] [data-bl-list]');
            assert.ok(await p.evaluate(() => !!document.activeElement.closest('.h-bl[data-bl-pop]')), 'le focus est dans la bulle');
            await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.h-bl[data-bl-pop]'));
            assert.ok(await p.$('dialog.h-dg-dlg[open]'), 'l’éditeur reste ouvert');
            assert.equal(await p.evaluate(() => document.activeElement?.dataset?.cq3Tile), '23');
            await p.keyboard.press(' '); await p.waitForSelector('.h-bl[data-bl-pop]'); await p.keyboard.press('Escape');
        });
        await t('💬 Bulle (Personnaliser) : champs, ordre, texte à variables, cadre, ↶ Annuler ; gardé dans spec.o.bulle', async () => {
            await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp-xsec="bulle"]');
            await p.$eval('.h-dg-dlg [data-dgp-xsec="bulle"]', d => { d.open = true; });
            await p.waitForSelector('.h-dg-dlg [data-bl-prev] .h-bl');
            await p.uncheck('.h-dg-dlg [data-bl-fon="place"]');
            await p.$eval('.h-dg-dlg [data-bl-up="dates"]', b => b.click()); // ↑ (heritage-dnd.js en fait aussi une poignée ⠿)
            await p.fill('.h-dg-dlg [data-bl-k="text"]', '{zone} : {valeur} ({pourcentage}), rang {rang}');
            await p.selectOption('.h-dg-dlg [data-bl-k="sort"]', 'date');
            await p.fill('.h-dg-dlg [data-bl-k="max"]', '2'); await p.press('.h-dg-dlg [data-bl-k="max"]', 'Tab');
            const b = await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blApi.spec().o.bulle);
            assert.deepEqual(b.fields, ['dates', 'name', 'event']); assert.equal(b.sort, 'date'); assert.equal(b.max, 2); assert.match(b.text, /\{pourcentage\}/);
            assert.match(await p.$eval('.h-dg-dlg [data-bl-prev]', e => e.textContent), /Creuse \(23\) : 7 \(17,5 %\), rang 3/, 'l’aperçu remplit les variables');
            // le cadre : le module commun (🖌 s'ouvre), puis un cadre posé
            await p.click('.h-dg-dlg [data-bl-cadre]'); await p.waitForSelector('.cadre-pop'); await p.keyboard.press('Escape').catch(() => {});
            await p.evaluate(() => document.querySelectorAll('.cadre-pop').forEach(x => x.remove()));
            await p.evaluate(() => { const a = document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi; a.spec().o.bulle.cadre = { bw: 3, bc: '#c0392b', br: 12 }; a.changed(); });
            await p.waitForTimeout(250);
            const at = await center(p, '.h-dg-dlg [data-cq3-tile="23"] rect'); await p.mouse.click(at.x, at.y); await p.waitForSelector('.h-bl[data-bl-pop] [data-bl-list]');
            const got = await p.$eval('.h-bl[data-bl-pop]', e => ({ text: e.querySelector('.h-bl-free')?.textContent, first: [...e.querySelector('.h-bl-it .h-bl-fs').children].map(c => c.className.replace(/.*h-bl-f-/, '')), n: e.querySelectorAll('[data-bl-list] li').length, more: e.querySelector('.h-bl-more')?.textContent || '', place: !!e.querySelector('.h-bl-f-place'), bw: getComputedStyle(e).borderTopWidth }));
            assert.match(got.text, /^Creuse \(23\) : 4 \(80 %\), rang 1$/, got.text); // 4 naissances sur 5 placées dans la grille
            assert.deepEqual(got.first.slice(0, 2), ['dates', 'name'], 'les dates avant le nom'); assert.equal(got.place, false, 'sans le lieu');
            assert.equal(got.n, 2, 'deux lignes'); assert.match(got.more, /2/, 'et 2 de plus'); assert.equal(got.bw, '3px', 'le cadre posé par LCNDA_EXT.cadres');
            assert.match(await p.$eval('.h-bl[data-bl-pop] [data-bl-list]', e => e.textContent), /1785[\s\S]*1790/, 'triée par date');
            await p.evaluate(() => window.LCNDA_EXT.diagramBulle.close());
            // ↶ Annuler : le dernier changement fait dans la section
            await p.click('.h-dg-dlg [data-bl-undo]'); await p.waitForTimeout(150);
            assert.notEqual(await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blApi.spec().o.bulle.max), 2, '↶ défait le nombre de lignes');
        });
        await t('📌 figer : la bulle devient une annotation du diagramme (elle part à l’export)', async () => {
            const n0 = await p.$eval('.h-dg-dlg [data-dg-preview]', e => (e._blApi.spec().o.notes || []).length);
            const at = await center(p, '.h-dg-dlg [data-cq3-tile="23"] rect'); await p.mouse.click(at.x, at.y); await p.waitForSelector('.h-bl[data-bl-pop] [data-bl-pin]');
            await p.click('.h-bl[data-bl-pop] [data-bl-pin]');
            const notes = await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blApi.spec().o.notes);
            assert.equal(notes.length, n0 + 1); assert.match(notes[notes.length - 1].text, /Creuse \(23\)/);
        });
        await t('⏱ lecture : De / À limitent les années lues, le pas 25 ans ; la vidéo ne reçoit que ces années', async () => {
            const years = Array.from({ length: 11 }, (_, i) => 1700 + i * 10);
            await openSpec(p, { kind: 'columns', o: { title: 'Baptêmes' }, rows: years.map((y, i) => ({ label: String(y), s0: String(5 + i) })), series: [{ name: 'Baptêmes' }] });
            await p.waitForSelector('.h-dg-dlg .h-dgp-play [data-dgp-from]');
            assert.equal((await p.$eval('.h-dg-dlg .h-dgp-play', e => e._years)).length, 11);
            await p.fill('.h-dg-dlg [data-dgp-from]', '1720'); await p.dispatchEvent('.h-dg-dlg [data-dgp-from]', 'change');
            await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi?.spec?.()?.o?.time?.from === 1720);
            await p.fill('.h-dg-dlg [data-dgp-to]', '1760'); await p.dispatchEvent('.h-dg-dlg [data-dgp-to]', 'change');
            await p.waitForFunction(() => (document.querySelector('.h-dg-dlg .h-dgp-play')?._years || []).join() === '1720,1730,1740,1750,1760');
            assert.equal(await p.$eval('.h-dg-dlg .h-dgp-play input[type=range]', e => e.max), '4');
            // la lecture : jamais hors de l'intervalle
            await p.selectOption('.h-dg-dlg [data-dgp-speed]', 'fast'); await p.click('.h-dg-dlg [data-dgp-p]');
            const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await p.$eval('.h-dg-dlg .h-dgp-play output', e => e.textContent)); await p.waitForTimeout(60); }
            assert.ok([...seen].every(y => Number(y.replace(/\s/g, '')) >= 1720 && Number(y.replace(/\s/g, '')) <= 1760), [...seen].join());
            await p.click('.h-dg-dlg [data-dgp-p]').catch(() => {});
            // le pas
            await p.selectOption('.h-dg-dlg [data-dgp-step]', '25');
            await p.waitForFunction(() => (document.querySelector('.h-dg-dlg .h-dgp-play')?._years || []).join() === '1720,1750,1760');
            assert.deepEqual(await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blApi.spec().o.time), { from: 1720, to: 1760, step: 25 });
            // la vidéo (et le Studio d'animation) : seulement ces années
            await p.selectOption('.h-dg-dlg [data-dgp-step]', '');
            await p.waitForFunction(() => (document.querySelector('.h-dg-dlg .h-dgp-play')?._years || []).length === 5);
            await p.evaluate(() => { window.LCNDA_EXT.diagramPerso.recordSvgs = async (frames, o) => { window.__vid = { n: frames.length, years: o.years }; return { blob: new Blob(['x'], { type: 'video/webm' }), ext: 'webm', mime: 'video/webm' }; }; });
            if (await p.$('.h-dg-dlg [data-dgp-video]')) {
                await p.click('.h-dg-dlg [data-dgp-video]'); await p.waitForFunction(() => window.__vid);
                assert.deepEqual(await p.evaluate(() => window.__vid), { n: 5, years: [1720, 1730, 1740, 1750, 1760] });
            }
            const studio = await p.evaluate(() => { const s = document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi.spec(), T = window.LCNDA_EXT.diagramPerso.timeInfo(s); return [T.from, T.to, T.years.length, T.full]; });
            assert.deepEqual(studio, [1720, 1760, 5, [1700, 1800]], 'le Studio d’animation lit le même intervalle (timeInfo)');
            // « À » avant « De » : refusé
            await p.fill('.h-dg-dlg [data-dgp-to]', '1710'); await p.dispatchEvent('.h-dg-dlg [data-dgp-to]', 'change');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-to]', e => e.getAttribute('aria-invalid')), 'true');
            assert.equal(await p.$eval('.h-dg-dlg [data-dg-preview]', e => e._blApi.spec().o.time.to), 1760);
        });
        await t('barres : un clic sur une barre ouvre la bulle (titre, valeur, part, rang, note de la ligne)', async () => {
            await openSpec(p, { kind: 'columns', o: { title: 'Baptêmes', bulle: { text: '{zone} : {pourcentage}, rang {rang}' } }, rows: [{ label: 'Naves', s0: '30', note: 'Registre abîmé' }, { label: 'Tulle', s0: '10' }], series: [{ name: 'Baptêmes' }] });
            const sel = '.h-dg-dlg [data-dg-preview] svg [data-bl-k]';
            await p.waitForSelector(sel); const at = await p.$$eval(sel, l => { const e = l.find(x => /Naves/.test(x.getAttribute('aria-label') || '')); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            await p.mouse.click(at.x, at.y); await p.waitForSelector('.h-bl[data-bl-pop]');
            const txt = await bubbleText(p); assert.match(txt, /Naves/); assert.match(txt, /30/); assert.match(txt, /Registre abîmé/); assert.match(txt, /Naves : 75 %, rang 1/);
            await p.evaluate(() => window.LCNDA_EXT.diagramBulle.close());
        });
        await t('générations : un diagramme de carte, les clics existants gardent leur action (pas de bulle sur un point qui a la sienne)', async () => {
            await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'dotmap' }));
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-c2-pids]');
            const tg = await p.evaluate(() => { const el = document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-c2-pids] *') || document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-c2-pids]'); return window.LCNDA_EXT.diagramBulle.targetOf(el, document.querySelector('.h-dg-dlg [data-dg-preview]')); });
            assert.equal(tg, null);
        });
        const p2 = await page({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', isMobile: true, hasTouch: true }, '390 sombre');
        await t('390 px en sombre : la bulle est une feuille en bas de l’écran, rien ne déborde', async () => {
            await openSpec(p2, tileSpec); await p2.waitForSelector('.h-dg-dlg [data-cq3-tile="23"]');
            // au téléphone, l'éditeur finit de se ranger et un message (« Pense à une copie… ») peut passer sur la case : on touche quand la case est vraiment dessous
            const TILE = '.h-dg-dlg [data-cq3-tile="23"]'; let at = null;
            for (let i = 0; i < 40 && !at; i++) {
                await p2.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click()));
                const q = await center(p2, `${TILE} rect`); await p2.waitForTimeout(150);
                if (await p2.evaluate(({q, TILE}) => !!document.elementFromPoint(q.x, q.y)?.closest(TILE), {q, TILE})) at = q;
            }
            assert.ok(at, 'la case de la Creuse se touche au téléphone'); await p2.mouse.click(at.x, at.y);
            await p2.waitForSelector('.h-bl.is-sheet[data-bl-pop] [data-bl-list]');
            const r = await p2.$eval('.h-bl[data-bl-pop]', e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, bottom: b.bottom, h: innerHeight, w: innerWidth, sw: document.documentElement.scrollWidth, bg: getComputedStyle(e).backgroundColor }; });
            assert.ok(r.l >= -1 && r.r <= r.w + 1, JSON.stringify(r)); assert.ok(Math.abs(r.bottom - r.h) < 2, 'collée en bas'); assert.ok(r.sw <= r.w + 1, 'pas de défilement de côté');
            assert.doesNotMatch(await bubbleText(p2), SECRET);
            await shot(p2, 'bulle-390-sombre');
            await p2.keyboard.press('Escape'); await p2.waitForFunction(() => !document.querySelector('.h-bl[data-bl-pop]'));
            // la barre de lecture et les générations tiennent dans 390 px
            await openSpec(p2, { kind: 'columns', o: {}, rows: [1700, 1710, 1720, 1730].map((y, i) => ({ label: String(y), s0: String(i + 1) })), series: [{ name: 'N' }] });
            await p2.waitForSelector('.h-dg-dlg .h-dgp-play [data-dgp-from]');
            assert.ok(await p2.$eval('.h-dg-dlg .h-dgp-play', e => e.scrollWidth <= e.clientWidth + 2), 'la barre ▶ tient');
            await shot(p2, 'lecture-390-sombre');
        });
        await t('aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally {
        if (browser) await browser.close();
        proc.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ générations, bulle et lecture De / À : tout est bon (${passed})`);
    process.exit(failed ? 1 : 0);
})();
