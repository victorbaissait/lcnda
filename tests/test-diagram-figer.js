'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📌 « Figer » une bulle de diagramme, et pouvoir le défaire :
 *     node tests/test-diagram-figer.js            (FIGER_PORT=port ; SHOTS=dossier pour des captures)
 *  Sur la carte en grille des départements, les colonnes et le camembert (éditeur en fenêtre) :
 *   - Figer : l'annotation est dans spec.o.notes (reliée à sa case : n.pin) ET se voit dans le SVG, entière, dans le cadre du dessin
 *     (une case du bord, 06, et une part collée en haut du camembert ne sont plus coupées) ;
 *   - Figer puis ↶ Annuler (le message) ; Figer puis « 📌 Figé · Retirer » dans la bulle rouverte (↶ la remet) ;
 *     Figer puis clic sur la note → menu ✎ Modifier / ↕ Déplacer / 🗑 Retirer (clic droit : le même menu) ; Figer puis Suppr ;
 *   - l'astuce « Suppr pour la retirer » dans le <title> de la note (pas dans l'export) ;
 *   - le ↶ Annuler reste le temps des autres messages ↶ de l'app (le réglage « Messages ») ;
 *  Dans l'onglet (éditeur en ligne) : ⌘Z / Ctrl+Z (le ↶ général) défait « Figer », ⇧⌘Z le refait ;
 *  Mode consultation : pas de Figer, pas de menu ; la bulle au style de l'app (trait noir de 2 px, coins carrés, ombre sans flou) ;
 *  aucune erreur JavaScript. Familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.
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
// le navigateur fermé de l'extérieur (un autre essai qui tourne en même temps) : relancé, et l'essai refait une fois
let reboot = null, alive = async () => true, dossier = ''; // le dossier des données de l'essai
const t = async (name, fn) => { for (let k = 0; ; k++) { try { await fn(); passed++; console.log('✓', name); return; } catch (e) {
    if (k < 3 && reboot && (/has been closed|Target closed|browser has disconnected/i.test(String(e && e.message)) || !await alive() || (dossier && !fs.existsSync(path.join(dossier, 'genealogy.sqlite'))))) { console.log('… navigateur ou serveur arrêté de l’extérieur : relancé'); for (let r = 0; r < 4; r++) { try { await reboot(); break; } catch (e2) { if (r === 3) throw e2; } } continue; }
    failed++; console.error('✗', name, '\n ', e && e.stack || e); return; } } };
let chromium = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);

// la carte en grille : la Creuse (23), la Corrèze (19) et les Alpes-Maritimes (06, au bord droit de la grille)
const ROWS = [
    { label: 'Aubusson 45.957, 2.168', date: '1785', what: 'n', pid: 1, name: 'Jean MAZAUD' },
    { label: 'Guéret 46.171, 1.872', date: '1790', what: 'n', pid: 2, name: 'Marie LACOMBE' },
    { label: 'Ussel 45.554, 2.294', date: '1809', what: 'n', pid: 3, name: 'Paul DURAND' },
    { label: 'Nice 43.70, 7.26', date: '1850', what: 'n', pid: 4, name: 'Louise VALOMBRE' },
];
const PARTS = [{ label: 'MAZAUD', s0: '4' }, { label: 'LACOMBE', s0: '7' }, { label: 'DURAND', s0: '2' }, { label: 'VALOMBRE', s0: '1' }];
const DIAGRAMS = [
    { id: 'tilegrid', spec: { kind: 'tilegrid', o: { title: 'Naissances' }, rows: ROWS }, targets: ['[data-cq3-tile="19"] rect', '[data-cq3-tile="06"] rect'], text: [/Corrèze \(19\) : 1/, /Alpes-Maritimes \(06\) : 1/] },
    { id: 'columns', spec: { kind: 'columns', o: { title: 'Baptêmes' }, rows: PARTS, series: [{ name: 'Baptêmes' }] }, targets: ['title=MAZAUD'], text: [/MAZAUD : 4/] },
    { id: 'pie', spec: { kind: 'pie', o: { title: 'Les familles' }, rows: PARTS, series: [{ name: 'Personnes' }] }, targets: ['title=MAZAUD', 'title=LACOMBE'], text: [/MAZAUD : 4/, /LACOMBE : 7/] },
];

(async () => {
    if (!phpPath) { console.log('— PHP absent : essai sauté'); process.exit(0); }
    if (!chromium) { console.log('— Playwright absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'figer-essai-')), dir = dossier = path.join(tmp, 'data');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seedBase = () => { fs.mkdirSync(path.join(dir, 'media'), { recursive: true }); return spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES (1,'Aubusson','Creuse','France',45.957,2.168,'23'),(2,'Guéret','Creuse','France',46.171,1.872,'23'),(3,'Ussel','Corrèze','France',45.554,2.294,'19'),(4,'Nice','Alpes-Maritimes','France',43.70,7.26,'06')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$ins->execute([1, 'Jean', 'MAZAUD', 'male', 'deceased', 1, 0]); $ev->execute(['person', 1, $t('BIRT'), '1785', 1785, 1]);
$ins->execute([2, 'Marie', 'LACOMBE', 'female', 'deceased', 0, 0]); $ev->execute(['person', 2, $t('BIRT'), '1790', 1790, 2]);
$ins->execute([3, 'Paul', 'DURAND', 'male', 'deceased', 0, 0]); $ev->execute(['person', 3, $t('BIRT'), '1809', 1809, 3]); $ev->execute(['person', 3, $t('DEAT'), '1898', 1898, 3]);
$ins->execute([4, 'Louise', 'VALOMBRE', 'female', 'deceased', 0, 0]); $ev->execute(['person', 4, $t('BIRT'), '1850', 1850, 4]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env }); };
    const seed = seedBase();
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = Number(process.env.FIGER_PORT) || await freePort(), base = `http://127.0.0.1:${port}/`;
    let proc = null, browser = null;
    const up = async () => { try { await fetch(base + 'api.php?action=kiosk_state'); return true; } catch (_) { return false; } };
    alive = up;
    const serve = async () => {
        if (dossier && !fs.existsSync(path.join(dossier, 'genealogy.sqlite'))) { try { proc?.kill(); } catch (_) {} proc = null; seedBase(); } // le dossier de l'essai effacé de l'extérieur : la base est refaite
        if (proc && await up()) return; try { proc?.kill(); } catch (_) {}
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
        for (let i = 0; i < 100 && !await up(); i++) await new Promise(r => setTimeout(r, 100)); };
    try {
        await serve();
        const errors = [];
        let p = null;
        reboot = async () => {
            try { await browser?.close(); } catch (_) {}
            await serve(); // le serveur aussi a pu être arrêté de l'extérieur
            browser = await chromium.launch();
            const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage();
            p.on('pageerror', e => errors.push(`${e.message} ${String(e.stack || '').split('\n').slice(1, 3).join(' ')}`));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
            p.on('dialog', d => d.dismiss());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramBulle && window.LCNDA_UI?.menuAt, null, { timeout: 25000 });
            await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(1200);
        };
        for (let r = 0; r < 4; r++) { try { await reboot(); break; } catch (e) { if (r === 3) throw e; } }
        const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };

        const ED = '.h-dg-dlg';
        const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.diagramBulle.close(); document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()); document.querySelectorAll('.toast').forEach(x => x.remove());
            document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); document.querySelectorAll('.h-dg-dlg').forEach(d => d.remove()); document.getElementById('figer-host')?.remove(); });
        const openSpec = async (spec, inline = false) => {
            await closeAll();
            await p.evaluate(([s, il]) => { let host = null; if (il) { host = document.createElement('div'); host.id = 'figer-host'; host.style.cssText = 'position:fixed;inset:0;z-index:50;background:#fff;overflow:auto'; document.body.appendChild(host); }
                return window.LCNDA_EXT.openDiagramEditor(null, { spec: s, name: 'Essai', ...(host ? { host } : {}) }); }, [spec, inline]);
            await p.waitForSelector(`${ED} [data-dg-preview] svg`); await p.waitForTimeout(250);
        };
        const notes = () => p.$eval(`${ED} [data-dg-preview]`, e => (e._blApi.spec().o?.notes || []).map(n => ({ ...n })));
        const center = sel => p.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        // une case de la grille : un vrai clic de souris ; une barre, une part (« title=MAZAUD ») : visée au clavier (Entrée), le centre d'une part n'est pas toujours dedans
        const openBulle = async sel => {
            if (sel.startsWith('title=')) {
                const ok = await p.evaluate(w => { const el = [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-bl-k]')].find(e => (e.getAttribute('aria-label') || '').startsWith(w + ' ')); if (!el) return false; el.focus(); return true; }, sel.slice(6));
                assert.ok(ok, 'élément visé : ' + sel); await p.keyboard.press('Enter');
            } else { const at = await center(`${ED} [data-dg-preview] svg ${sel}`); await p.mouse.click(at.x, at.y); }
            await p.waitForSelector('.h-bl[data-bl-pop] .h-bl-acts');
            await p.waitForFunction(() => !document.querySelector('.h-bl[data-bl-pop] .h-bl-load'), null, { timeout: 15000 })
                .catch(async e => { throw new Error(`bulle encore en lecture : « ${await p.$eval('.h-bl[data-bl-pop]', x => x.textContent.replace(/\s+/g, ' ')).catch(() => '?')} » (serveur ${await alive() ? 'là' : 'arrêté'}) — ${e.message.split('\n')[0]}`); });
        };
        /** l'annotation dessinée : son texte, et sa boîte à l'écran comparée à celle du dessin (en pixels) */
        const drawn = () => p.evaluate(() => { const svg = document.querySelector('.h-dg-dlg [data-dg-preview] svg'), gs = [...svg.querySelectorAll('.dg-note')];
            const s = svg.getBoundingClientRect();
            return gs.map(g => { const tx = g.querySelector('text'), b = tx.getBoundingClientRect(), bb = tx.getBBox();
                return { text: tx.textContent, title: g.querySelector('title')?.textContent || '', w: b.width, h: b.height, inside: b.left >= s.left - 1 && b.right <= s.right + 1 && b.top >= s.top - 1 && b.bottom <= s.bottom + 1, bbw: bb.width, box: [b.left - s.left, b.top - s.top, b.width, b.height].map(Math.round), svg: [s.width, s.height].map(Math.round) }; }); });
        const waitNotes = n => p.waitForFunction(k => { const e = document.querySelector('.h-dg-dlg [data-dg-preview]'); return (e?._blApi?.spec?.()?.o?.notes || []).length === k && document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg .dg-note').length === k; }, n, { timeout: 5000 })
            .catch(async e => { const got = await p.evaluate(() => { const e2 = document.querySelector('.h-dg-dlg [data-dg-preview]'); return { spec: (e2?._blApi?.spec?.()?.o?.notes || []).length, drawn: document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg .dg-note').length, editors: document.querySelectorAll('.h-dg-dlg').length }; }); throw new Error(`${n} annotation(s) attendue(s) : ${JSON.stringify(got)} — ${e.message.split('\n')[0]}`); });
        const pin = async sel => { await openBulle(sel); await p.click('.h-bl[data-bl-pop] [data-bl-pin]'); await p.waitForFunction(() => !document.querySelector('.h-bl[data-bl-pop]')); };
        const toastUndo = async re => { const tt = p.locator('.toast', { hasText: re }).last(); await tt.waitFor(); await tt.locator('button', { hasText: 'Annuler' }).click(); };

        for (const D of DIAGRAMS) {
            await t(`${D.id} : Figer → l’annotation est dans le diagramme ET se voit entière dans le dessin (mesurée dans le SVG)`, async () => {
                await openSpec(D.spec);
                for (let k = 0; k < D.targets.length; k++) {
                    await pin(D.targets[k]); await waitNotes(k + 1);
                    const ns = await notes(), n = ns[k]; assert.match(n.text, D.text[k]); assert.equal(n.t, 'text'); assert.ok(n.pin, 'reliée à sa case : ' + JSON.stringify(n));
                    const g = (await drawn())[k];
                    assert.match(g.text, D.text[k]); assert.ok(g.w > 20 && g.h > 5 && g.bbw > 20, 'une vraie taille : ' + JSON.stringify(g));
                    assert.ok(g.inside, 'entière, dans le cadre du dessin (pas coupée par un bord) : ' + JSON.stringify(g));
                    assert.match(g.title, /Suppr pour la retirer/, 'l’astuce dans le title de la note');
                }
                const svgSrc = await p.evaluate(async () => { const api = document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi; return window.LCNDA_EXT.diagramRender.svg(api.spec()); });
                assert.match(svgSrc, /dg-note/, 'elle part à l’export'); assert.doesNotMatch(svgSrc, /Suppr pour la retirer/, 'l’astuce, elle, n’y part pas');
                if (D.id === 'tilegrid') await shot('figee-grille');
            });
            await t(`${D.id} : Figer puis ↶ Annuler (le message) : plus de note ; ↷ Rétablir la remet`, async () => {
                await openSpec(D.spec); await pin(D.targets[0]); await waitNotes(1);
                const tt = p.locator('.toast', { hasText: 'Bulle figée' }).last(); await tt.waitFor();
                // la même durée que les autres messages ↶ de l'app (6 s de départ, réglable dans « Messages »)
                assert.ok(Number(await tt.getAttribute('data-lc-total')) >= 6000, 'le ↶ reste le temps des autres messages');
                await toastUndo('Bulle figée'); await waitNotes(0);
                const back = p.locator('.toast', { hasText: 'Annulé' }).last(); await back.waitFor(); await back.locator('button', { hasText: 'Rétablir' }).click(); await waitNotes(1);
            });
            await t(`${D.id} : Figer puis « 📌 Figé · Retirer » dans la bulle rouverte (↶ la remet)`, async () => {
                await openSpec(D.spec); await pin(D.targets[0]); await waitNotes(1);
                await openBulle(D.targets[0]);
                const b = p.locator('.h-bl[data-bl-pop] [data-bl-unpin]'); assert.match(await b.textContent(), /Figé · Retirer/);
                assert.equal(await p.$('.h-bl[data-bl-pop] [data-bl-pin]'), null, 'plus de « Figer » en double');
                if (D.id === 'tilegrid') await shot('bulle-fige-retirer');
                await b.click(); await waitNotes(0);
                await toastUndo('figée retirée'); await waitNotes(1);
                // une autre case n'est pas « figée »
                if (D.targets[1]) { await openBulle(D.targets[1]); assert.ok(await p.$('.h-bl[data-bl-pop] [data-bl-pin]')); await p.keyboard.press('Escape'); }
            });
            await t(`${D.id} : Figer puis clic sur la note → menu ✎ Modifier / ↕ Déplacer / 🗑 Retirer ; clic droit : le même menu`, async () => {
                await openSpec(D.spec); await pin(D.targets[0]); await waitNotes(1);
                let at = await center(`${ED} [data-dg-preview] svg .dg-note text`); await p.mouse.click(at.x, at.y);
                await p.waitForSelector('.ui-actmenu');
                const labels = await p.$$eval('.ui-actmenu [role=menuitem]', l => l.map(b => b.textContent.replace(/\s+/g, ' ').trim()));
                for (const re of [/✎\s*Modifier/, /↕\s*Déplacer/, /🗑\s*Retirer/]) assert.ok(labels.some(x => re.test(x)), `${re} dans ${labels}`);
                assert.ok(await p.$(`${ED} [data-dg-preview] svg .dg-note.is-sel`), 'la note est choisie');
                assert.equal(await p.$('.h-bl[data-bl-pop]'), null, 'pas de bulle par-dessus');
                if (D.id === 'tilegrid') await shot('menu-note');
                // ✎ Modifier
                p.once('dialog', () => {});
                await p.locator('.ui-actmenu [role=menuitem]', { hasText: 'Modifier' }).click();
                const ask = await p.waitForSelector('dialog[open] input[type="text"], dialog[open] textarea', { timeout: 4000 }).catch(() => null);
                if (ask) { await ask.fill('VALOMBRE : 9'); await ask.press('Enter'); await p.waitForFunction(() => /VALOMBRE : 9/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg .dg-note')?.textContent || '')); }
                // clic droit : le même menu, puis 🗑 Retirer
                at = await center(`${ED} [data-dg-preview] svg .dg-note text`); await p.mouse.click(at.x, at.y, { button: 'right' });
                await p.waitForSelector('.ui-actmenu'); assert.ok(await p.locator('.ui-actmenu [role=menuitem]', { hasText: 'Retirer' }).count());
                await p.locator('.ui-actmenu [role=menuitem]', { hasText: 'Retirer' }).click(); await waitNotes(0);
                await toastUndo('Annotation retirée'); await waitNotes(1);
                // ↕ glisser la note la déplace (un glisser n'ouvre pas le menu)
                at = await center(`${ED} [data-dg-preview] svg .dg-note text`); const x0 = (await notes())[0].x;
                await p.mouse.move(at.x, at.y); await p.mouse.down(); await p.mouse.move(at.x - 40, at.y + 10, { steps: 5 }); await p.mouse.up();
                await p.waitForFunction(x => (document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi.spec().o.notes[0].x) !== x, x0);
                await p.waitForTimeout(150); assert.equal(await p.$('.ui-actmenu'), null, 'pas de menu après un glisser');
            });
            await t(`${D.id} : Figer puis Suppr sur la note choisie (↶ la remet) ; les flèches la déplacent`, async () => {
                await openSpec(D.spec); await pin(D.targets[0]); await waitNotes(1);
                await p.$eval(`${ED} [data-dg-preview] svg .dg-note`, g => g.focus());
                const x0 = (await notes())[0].x; await p.keyboard.press('ArrowRight');
                await p.waitForFunction(x => document.querySelector('.h-dg-dlg [data-dg-preview]')._blApi.spec().o.notes[0].x > x, x0);
                await p.waitForFunction(() => document.activeElement?.classList?.contains('dg-note'), null, { timeout: 3000 });
                await p.keyboard.press('Delete'); await waitNotes(0);
                await toastUndo('Annotation retirée'); await waitNotes(1);
            });
        }

        await t('onglet (éditeur en ligne) : le ↶ général (Ctrl+Z / ⌘Z) défait « Figer », ⇧ le refait ; le ↶ du message marche encore après', async () => {
            await openSpec(DIAGRAMS[0].spec, true);
            await pin(DIAGRAMS[0].targets[0]); await waitNotes(1);
            await p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dg-undo]')?.disabled);
            await p.waitForTimeout(450); // l'instantané de l'historique (350 ms)
            await p.$eval(`${ED} [data-cq3-tile="23"]`, e => e.focus());
            // le ⌘Z de l'app (« Annuler la dernière modification d'une fiche ») ne doit pas passer avant celui du diagramme
            const asked = []; const onReq = q => { if (/action=undo_candidate/.test(q.url())) asked.push(q.url()); }; p.on('request', onReq);
            await p.keyboard.press('Control+z'); await waitNotes(0);
            await p.keyboard.press('Control+Shift+z'); await waitNotes(1);
            await p.click(`${ED} [data-dg-undo]`); await waitNotes(0);
            await p.click(`${ED} [data-dg-redo]`); await waitNotes(1);
            p.off('request', onReq); assert.deepEqual(asked, [], 'le ↶ des fiches n’a pas été appelé');
            // le diagramme a été remplacé par l'historique : le ↶ du message retrouve quand même sa note
            await toastUndo('Bulle figée'); await waitNotes(0);
        });
        await t('mode consultation : pas de « Figer », pas de menu sur une note', async () => {
            await openSpec({ ...DIAGRAMS[0].spec, o: { ...DIAGRAMS[0].spec.o, notes: [{ t: 'text', text: 'Corrèze (19) : 1', x: .5, y: .3, anchor: 'middle', pin: 'bl:Corrèze (19)' }] } });
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            try {
                await openBulle(DIAGRAMS[0].targets[0]);
                assert.equal(await p.$('.h-bl[data-bl-pop] [data-bl-pin], .h-bl[data-bl-pop] [data-bl-unpin]'), null);
                await p.keyboard.press('Escape');
                const at = await center(`${ED} [data-dg-preview] svg .dg-note text`); await p.mouse.click(at.x, at.y); await p.mouse.click(at.x, at.y, { button: 'right' });
                await p.waitForTimeout(300); assert.equal(await p.$('.ui-actmenu'), null, 'pas de menu');
            } finally { await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('la bulle au style de l’app : trait noir de 2 px, coins carrés, ombre sans flou', async () => {
            await openSpec(DIAGRAMS[0].spec); await openBulle(DIAGRAMS[0].targets[0]);
            const st = await p.$eval('.h-bl[data-bl-pop]', e => { const c = getComputedStyle(e); return { bw: c.borderTopWidth, bs: c.borderTopStyle, bc: c.borderTopColor, r: c.borderTopLeftRadius, sh: c.boxShadow }; });
            assert.equal(st.bw, '2px'); assert.equal(st.bs, 'solid'); assert.equal(st.r, '0px');
            const [r, g, b] = (st.bc.match(/\d+/g) || []).map(Number); assert.ok(r < 60 && g < 60 && b < 60, 'trait noir : ' + st.bc);
            const blur = st.sh.replace(/rgba?\([^)]*\)/g, '').trim().split(/\s+/).map(parseFloat); assert.equal(blur[2] || 0, 0, 'ombre sans flou : ' + st.sh);
            await p.keyboard.press('Escape');
        });
        await t('aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc?.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Figer une bulle, et le défaire : tout est bon (${passed})`);
    process.exit(failed ? 1 : 0);
})();
