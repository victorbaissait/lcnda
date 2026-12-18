#!/usr/bin/env node
/* 🏷 Des étiquettes sur tout, comme le 🧺 panier (assets/js/app-etiquettes-partout.js, lib/etiquettes_partout.php, Listes → 👥 Étiquettes).
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une chose de chaque sorte nouvelle (famille, courrier, rappel,
 * album, recueil, texte, tableau, classeur, carte, musée, trésor à moi, enquête photo, mise en page, Atelier, dépouillement, diagramme).
 *  - chaque sorte nouvelle : une étiquette posée, sa carte dans Listes → Étiquettes (groupe au bon nom), un clic l'ouvre ;
 *  - « 🏷 Étiquettes… » dans le clic droit et le ⋯ ; la fenêtre : choisir une étiquette (menu de choix), retirer (×) puis « ↶ Annuler » ;
 *  - « 🏷 Étiqueter un élément… » (sorte, recherche, choix) ;
 *  - un élément confidentiel et une famille d'une personne vivante restent cachés en consultation (kiosque, lecture seule) ;
 *  - un nom d'étiquette « <img src=x onerror=alert(1)> » reste du texte ; GET n'écrit rien ; un élément supprimé ne s'affiche plus ;
 *  - 390 px sans débordement ; aucune erreur.
 *   flock …/browser.lock node tests/test-etiquettes-partout.js */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

function php(B, code) {
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const bin = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(bin, [...phpRuntimeArgs(bin), '-r', code], {cwd: path.join(__dirname, '..'), encoding: 'utf8',
        env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'}});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

(async () => {
    const B = await start();
    const {page: p, api} = B;
    const consoleErrors = [];
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR/.test(m.text())) consoleErrors.push(m.text()); });
    p.on('dialog', d => { consoleErrors.push('dialogue natif : ' + d.message()); d.dismiss(); });
    const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);
    const get = (a, q) => p.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, y); } catch (e) { return {error: e.message}; } }, [a, q || {}]);
    try {
        /* ═════ la base : une chose de chaque sorte nouvelle ═════ */
        const ID = php(B, String.raw`
require 'lib/paths.php'; require 'lib/bootstrap.php'; foreach (['albums','textdocs','cartes_perso','tresors_mes','enquete_photo','diagrams','visibilite'] as $l) { require_once "lib/$l.php"; }
$pdo = db(); albums_install($pdo); textdocs_schema($pdo); cartes_perso_schema($pdo); tresor_mes_ensure($pdo); ep_install($pdo); diagrams_ensure($pdo); vis_ensure($pdo);
$id = function (string $sql, array $a = []) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($a); return (int) $pdo->lastInsertId(); };
$pdo->exec("UPDATE persons SET living_status='living' WHERE id=6");
$o = [];
$o['family'] = $id("INSERT INTO families(partner1_id,partner2_id) VALUES(1,2)");
$o['family_living'] = $id("INSERT INTO families(partner1_id,partner2_id) VALUES(3,6)");
$o['courrier'] = $id("INSERT INTO courriers(organisme,destinataire,objet,date_envoi) VALUES('mairie','Mairie de Treignac','Demande d’acte DURAND','2026-02-01')");
$o['reminder'] = $id("INSERT INTO standalone_reminders(title,reminder_due_at) VALUES('Relancer les archives VALOMBRE','2026-03-01')");
$o['album'] = $id("INSERT INTO photo_albums(title,date_text) VALUES('Album LACOMBE','1912')");
$o['album_conf'] = $id("INSERT INTO photo_albums(title,is_private) VALUES('Album secret VALOMBRE',1)");
$o['recueil'] = $id("INSERT INTO recueils(title,reference) VALUES('Registre de Treignac 1780','3 E 271/2')");
$o['textdoc'] = $id("INSERT INTO text_documents(name,kind,data_json) VALUES('Récit MAZAUD','doc','{}')");
$o['board'] = $id("INSERT INTO boards(title,data_json) VALUES('Tableau des DURAND','{}')");
$o['board_conf'] = $id("INSERT INTO boards(title,data_json) VALUES('Tableau confidentiel VALOMBRE','{}')");
$pdo->prepare("INSERT INTO element_visibility(entity_type,entity_id,confidential) VALUES('board',?,1)")->execute([$o['board_conf']]);
$o['workbook'] = $id("INSERT INTO workbooks(name,kind,data_json) VALUES('Comptes LACOMBE','book','{}')");
$o['custom_map'] = $id("INSERT INTO custom_maps(name,def_json) VALUES('Carte des MAZAUD','{}')");
$o['museum'] = $id("INSERT INTO museums(title) VALUES('Musée VALOMBRE')");
$o['tresor_mes'] = $id("INSERT INTO tresor_mes(name,icon,data_json) VALUES('Mon trésor DURAND','✨','{}')");
$o['inquiry'] = $id("INSERT INTO photo_inquiries(title) VALUES('Qui est sur la photo LACOMBE ?')");
$o['layout'] = $id("INSERT INTO layout_documents(name,data_json) VALUES('Livre MAZAUD','{}')");
$o['atelier_project'] = $id("INSERT INTO atelier_projects(title) VALUES('Projet DURAND')");
$o['atelier'] = $id("INSERT INTO atelier_items(project_id,type,title,data_json) VALUES(?,'note','Note de l’Atelier VALOMBRE','{}')", [$o['atelier_project']]);
$o['digest'] = $id("INSERT INTO archive_digest_entries(city_name,year_text,record_type,archive_reference) VALUES('Treignac','1785','Baptêmes','3 E 271/2')");
$o['act'] = 1;
$o['diagram'] = $id("INSERT INTO diagrams(name,kind,spec_json) VALUES('Éventail MAZAUD','fan','{}')");
$o['lab'] = $id("INSERT INTO labels(name,color) VALUES('Branche Treignac','#2e7d32')");
$o['xss'] = $id("INSERT INTO labels(name,color) VALUES('<img src=x onerror=alert(1)>','#cc0000')");
echo json_encode($o);`);
        const NEW = {family: 'Familles', act: 'Transcriptions d’actes', courrier: 'Courriers', reminder: 'Rappels', atelier: 'Éléments de l’Atelier', atelier_project: 'Projets de l’Atelier', digest: 'Dépouillements',
            album: 'Albums', recueil: 'Recueils', textdoc: 'Textes', board: 'Tableaux', workbook: 'Classeurs (tableur)', custom_map: 'Mes cartes', museum: 'Musées', tresor_mes: 'Trésors à moi', inquiry: 'Enquêtes photo', layout: 'Mises en page'};
        await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.etiquettesPartout && (window.LCNDA_UI?.ctxExtras || []).some(f => f._etq), null, {timeout: 60000});
        const goLabels = async () => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const s = window.LCNDA_APP.state; s.listType = 'labels'; window.LCNDA_APP.setModule('listes'); }); await p.waitForSelector('.label-list-row', {timeout: 20000}); await sleep(300); };

        await t('existait déjà : set_label_links accepte les sortes d’avant ; les nouvelles sont ajoutées ; GET n’écrit rien', async () => {
            const before = await get('list', {type: 'labels'}); assert.ok(!before.error, before.error);
            const types = await get('etq_types'); assert.ok(!types.error, types.error);
            for (const k of Object.keys(NEW)) assert.ok(types.types.some(x => x.type === k), k);
            const r = await get('etq_items', {type: 'board', q: 'DURAND'}); assert.deepStrictEqual(r.items.map(x => x.title), ['Tableau des DURAND']);
            assert.ok((await get('etq_items', {type: 'nimporte'})).error, 'une sorte inconnue est refusée');
            assert.ok((await post('etq_set', {type: 'board', id: 999999, label_ids: [ID.lab]})).error, 'un élément absent est refusé');
        });

        await t('chaque sorte nouvelle : étiquette posée → sa carte dans Listes → Étiquettes, au bon groupe', async () => {
            for (const k of Object.keys(NEW)) { const r = await post('etq_set', {type: k, id: ID[k], label_ids: [ID.lab]}); assert.ok(!r.error, k + ' : ' + r.error); assert.equal(r.labels.length, 1, k); }
            await goLabels();
            const row = p.locator('.label-list-row', {hasText: 'Branche Treignac'});
            for (const [k, g] of Object.entries(NEW)) {
                const sec = row.locator(`[data-etq-group="${k}"]`);
                assert.equal(await sec.count(), 1, k);
                const h = (await sec.locator('h4').textContent()).replace(/\s+/g, ' ').trim();
                assert.ok(h.startsWith(g), `${k} : « ${h} »`);
                assert.equal(await sec.locator(`[data-etq-go="${k}:${ID[k]}"]`).count(), 1, k);
            }
            const txt = await row.innerText();
            assert.ok(/^\S+ \S+ et \S+ \S+$/.test((await row.locator(`[data-etq-go="family:${ID.family}"] strong`).textContent()).trim()), 'la famille par les noms du couple');
            assert.ok(!/Personne #|fiche n°|#\d/.test(txt), 'jamais « Personne #id »');
        });

        await t('un clic sur chaque carte ouvre l’élément (un autre écran, une fenêtre ou la liste de sa sorte)', async () => {
            const sig = () => p.evaluate(() => { const s = window.LCNDA_APP.state; return JSON.stringify([s.module, s.listType, s.enquetesTab, s.currentBoardId, s.currentPersonId, s.ficheId, document.querySelectorAll('dialog[open]').length, location.hash, document.querySelector('#workspace')?.innerText.slice(0, 80)]); });
            const failed = [];
            for (const k of Object.keys(NEW)) {
                await goLabels();
                const before = await sig();
                await p.locator(`[data-etq-go="${k}:${ID[k]}"]`).first().click();
                let after = before; for (let i = 0; i < 30 && after === before; i++) { await sleep(150); after = await sig(); }
                if (after === before) failed.push(k);
                await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }));
            }
            assert.deepStrictEqual(failed, [], 'ne s’ouvrent pas : ' + failed.join(', '));
        });

        await t('« 🏷 Étiquettes… » : clic droit sur une carte, menu de choix pour en ajouter une, × puis « ↶ Annuler »', async () => {
            await goLabels();
            await p.locator(`[data-etq-go="board:${ID.board}"]`).first().click({button: 'right'}); await sleep(300);
            const item = p.locator('.ui-actmenu button, .ui-actmenu [role="menuitem"]', {hasText: 'Étiquettes…'});
            assert.ok(await item.count() > 0, 'l’entrée est dans le clic droit');
            await item.first().click();
            await p.waitForSelector('dialog.etq-dlg[open]');
            assert.equal(await p.locator('dialog.etq-dlg h2').innerText(), '🏷 Tableau des DURAND');
            // ajouter l'étiquette « XSS » par le menu de choix : elle reste du texte
            await p.locator('dialog.etq-dlg .pk-input').first().fill('onerror'); await sleep(700);
            await p.locator('dialog.etq-dlg .pk-item', {hasText: 'onerror=alert'}).first().click(); await sleep(700);
            assert.equal(await p.locator('dialog.etq-dlg [data-label-chip]').count(), 2);
            assert.ok((await p.locator('dialog.etq-dlg [data-etq-chips]').textContent()).includes('<img src=x onerror=alert(1)>'), 'le nom affiché tel quel');
            assert.equal(await p.locator('dialog.etq-dlg img[src="x"]').count(), 0, 'aucune image fabriquée');
            // retirer, puis annuler
            await p.locator(`dialog.etq-dlg [data-etq-remove="${ID.lab}"]`).click(); await sleep(600);
            assert.equal(await p.locator('dialog.etq-dlg [data-label-chip]').count(), 1);
            assert.equal((await get('etq_get', {type: 'board', id: ID.board})).labels.length, 1);
            await p.locator('button', {hasText: '↶ Annuler'}).last().click(); await sleep(900);
            assert.equal((await get('etq_get', {type: 'board', id: ID.board})).labels.length, 2, '↶ Annuler la remet');
            assert.equal(await p.locator('dialog.etq-dlg [data-label-chip]').count(), 2, 'et la fenêtre se redessine');
            await p.locator('dialog.etq-dlg [data-etq-close]').click(); await sleep(500);
        });

        await t('le ⋯ d’une ligne et le clic droit ailleurs : une fiche, un média', async () => {
            const has = async sel => { await p.locator(sel).first().click({button: 'right'}); await sleep(300); const n = await p.locator('.ui-actmenu', {hasText: 'Étiquettes…'}).count(); await p.keyboard.press('Escape'); await sleep(150); return n; };
            await goLabels();
            await post('etq_set', {type: 'person', id: 1, label_ids: [ID.lab]}); await goLabels();
            assert.ok(await has('.label-list-row [data-open-person="1"]') > 0, 'sur une fiche');
            await post('etq_set', {type: 'media', id: 4, label_ids: [ID.lab]}); await goLabels();
            assert.ok(await has('[data-etq-go="media:4"]') > 0, 'sur un média');
            assert.ok((await p.locator('[data-etq-group="media"] h4').textContent()).trim().startsWith('Photos et documents'));
        });

        await t('« 🏷 Étiqueter un élément… » : la sorte, la recherche, le choix', async () => {
            await goLabels();
            await p.locator('[data-etq-add]').click(); await p.waitForSelector('dialog.etq-chooser[open]');
            await p.selectOption('dialog.etq-chooser [data-etq-type]', 'workbook');
            await p.fill('dialog.etq-chooser [data-etq-q]', 'LACOMBE'); await sleep(700);
            await p.locator('dialog.etq-chooser [data-etq-pickit]', {hasText: 'Comptes LACOMBE'}).click();
            await p.waitForSelector('dialog.etq-dlg[open]:not(.etq-chooser)');
            assert.equal(await p.locator('dialog.etq-dlg h2').innerText(), '🏷 Comptes LACOMBE');
            await p.locator('dialog.etq-dlg [data-etq-close]').click(); await sleep(300);
        });

        await t('un élément supprimé ne s’affiche plus, et sa trace part à la prochaine écriture (pas à la lecture)', async () => {
            const gone = php(B, String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); $id = (int) $pdo->query("INSERT INTO museums(title) VALUES('Musée éphémère') RETURNING id")->fetchColumn(); $pdo->prepare("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(?,?,?)")->execute([${ID.lab}, 'museum', $id]); $pdo->prepare('DELETE FROM museums WHERE id=?')->execute([$id]); echo json_encode(['id' => $id]);`).id;
            await goLabels();
            assert.equal(await p.locator(`[data-etq-go="museum:${gone}"]`).count(), 0);
            const n = () => php(B, String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo json_encode(['n' => (int) db()->query("SELECT count(*) FROM label_links WHERE entity_type='museum' AND entity_id=${gone}")->fetchColumn()]);`).n;
            assert.equal(n(), 1, 'une lecture n’écrit rien');
            await post('etq_set', {type: 'museum', id: ID.museum, label_ids: [ID.lab]});
            assert.equal(n(), 0, 'l’écriture suivante l’efface');
        });

        await t('390 px : rien ne déborde, ni la page ni la fenêtre', async () => {
            await p.setViewportSize({width: 390, height: 800}); await goLabels();
            const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            assert.ok(over <= 1, 'débordement de la page : ' + over);
            await p.locator(`[data-etq-go="family:${ID.family}"]`).first().click({button: 'right'}); await sleep(300);
            await p.locator('.ui-actmenu', {hasText: 'Étiquettes…'}).locator('button, [role="menuitem"]', {hasText: 'Étiquettes…'}).first().click();
            await p.waitForSelector('dialog.etq-dlg[open]');
            const box = await p.evaluate(() => { const d = document.querySelector('dialog.etq-dlg'); const r = d.getBoundingClientRect(); return {l: r.left, r: r.right, w: window.innerWidth, inner: d.scrollWidth - d.clientWidth}; });
            assert.ok(box.l >= 0 && box.r <= box.w && box.inner <= 1, JSON.stringify(box));
            await p.locator('dialog.etq-dlg [data-etq-close]').click(); await sleep(200);
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('consultation (kiosque) : on voit, on ne change rien ; ni confidentiel ni vivant', async () => {
            await post('etq_set', {type: 'board', id: ID.board_conf, label_ids: [ID.lab]});
            await post('etq_set', {type: 'album', id: ID.album_conf, label_ids: [ID.lab]});
            await post('etq_set', {type: 'family', id: ID.family_living, label_ids: [ID.lab]});
            await post('etq_set', {type: 'person', id: 6, label_ids: [ID.lab]});
            await goLabels();
            assert.equal(await p.locator(`[data-etq-go="board:${ID.board_conf}"]`).count(), 1, 'pour moi, il est là');
            assert.ok(!(await post('kiosk_enter', {password: '1234'})).error);
            await p.goto(B.base); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.etiquettesPartout, null, {timeout: 30000}); await sleep(400);
            const data = JSON.stringify(await get('list', {type: 'labels'}));
            for (const s of ['Tableau confidentiel VALOMBRE', 'Album secret VALOMBRE']) assert.ok(!data.includes(s), s);
            assert.ok(!data.includes(`"id":${ID.family_living},"title"`), 'la famille d’une personne vivante');
            const p6 = await get('etq_get', {type: 'person', id: 6}); assert.ok(p6.error, 'une personne vivante : introuvable en consultation');
            assert.ok(data.includes('Tableau des DURAND'), 'le reste se voit');
            await goLabels();
            assert.equal(await p.locator('[data-etq-add]').count(), 0, 'pas de « Étiqueter un élément… »');
            await p.locator(`[data-etq-go="board:${ID.board}"]`).first().click({button: 'right'}); await sleep(300);
            await p.locator('.ui-actmenu button, .ui-actmenu [role="menuitem"]', {hasText: 'Étiquettes…'}).first().click();
            await p.waitForSelector('dialog.etq-dlg[open]');
            assert.equal(await p.locator('dialog.etq-dlg [data-etq-remove], dialog.etq-dlg .pk').count(), 0, 'lecture seule');
            assert.ok((await p.locator('dialog.etq-dlg').innerText()).includes('Mode consultation'));
            await p.locator('dialog.etq-dlg [data-etq-close]').click();
            assert.ok((await post('etq_set', {type: 'board', id: ID.board, label_ids: []})).error, 'écriture refusée');
            assert.equal((await get('etq_get', {type: 'board', id: ID.board})).labels.length, 2);
            await p.evaluate(async () => { await fetch('api.php?action=kiosk_exit', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({password: '1234', csrf: window.LCNDA_APP.state.csrf})}); });
            await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && !document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
        });

        await t('aucune erreur dans la console, aucun dialogue natif', async () => {
            assert.deepStrictEqual([...B.errs, ...consoleErrors].filter(e => !/ResizeObserver/.test(e)), []);
        });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\n✓ tout est bon');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
