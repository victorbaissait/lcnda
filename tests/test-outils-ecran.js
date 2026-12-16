'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🛠️ Écran « Outils de modification » et outils en double (maquette validée : maquette-outils-ecran.html) :   node tests/test-outils-ecran.js
 *  serveur (lib/outils_ecran.php, routes oe_*) : ⭐ favoris, 🏷 étiquettes (créer, poser, retirer partout puis ↶), 🕘 ouverture,
 *    ⧉ dupliquer, ⤓ exporter / ⤒ importer un fichier .lcnda-projet (contrôlé : outil inconnu refusé) ;
 *  navigateur (Playwright ; sinon sauté), base neuve avec des projets :
 *    1. familles d'onglets (2 rangées) ⇄ « Tous à plat (comme avant) », un outil déplacé d'une famille dans ⚙️ Ranger ;
 *    2. 🕘 Récents et ⭐ Favoris (tous les outils), ⭐ en tête de la liste de son outil ;
 *    3. 🔎 « Chercher dans tous mes projets » (sélecteur commun) : outils (même l'ancien nom « traitements en lot ») et projets ;
 *    4. cases à cocher → barre (🗑 Supprimer avec ↶ Annuler, 🏷 Étiqueter, × Tout décocher), puces d'étiquettes, ⋯ → ⧉ Dupliquer ;
 *    5. A : « 🧰 Corrections en lot des fiches », sous-titres, « Voir aussi » ; F : icônes ✂️ 📽️ 🪄 ;
 *    6. C : 🎧 Son, Rapide / Simple / Studio (mode retenu) ; D : 🎬 Faire une vidéo (6 cartes) et ⤓ export commun ;
 *    7. E : 📖 Récit d'une vie (aperçu, Utiliser dans) et « 📖 » sur la fiche ; B : Carte ⇄ Cartes à dessiner (copie, même cadrage) ;
 *    8. 🧮 Calculette : Julien ↔ grégorien (selon le pays), Pâques et fêtes, Pouvoir d'achat (INSEE ↗), Sosa (le nom de l'ancêtre) ;
 *    9. 390 px en clair et en sombre, rien ne déborde ; aucune erreur JavaScript.
 *  Captures si OE_SHOTS=dossier.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const t = async (name, fn) => { await fn(); console.log(`  ✓ ${name}`); };

// les sources : clés de réglages listées des deux côtés, aucune « Personne #id »
const SRC = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-outils-ecran.js'), 'utf8') + fs.readFileSync(path.join(appRoot, 'assets/js/heritage-edittools.js'), 'utf8');
const APPJS = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), APIPHP = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
for (const k of ['genealogie-edittools-display', 'genealogie-video-export', 'genealogie-recit-vie', 'genealogie-calculette-genealogie']) {
    ok(APPJS.includes(`'${k}'`) && APIPHP.includes(`'${k}'`), `${k} : dans SITE_DEFAULT_KEYS et site_defaults_allowed_keys`);
}
ok(!/Personne #|fiche n°/.test(SRC), 'jamais « Personne #id »');
ok(!/\bconfirm\s*\(/.test(SRC.replace(/confirmBox/g, '')), 'jamais confirm()');
ok(/data-oe-goto/.test(SRC) && /Corrections en lot des fiches/.test(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-rapports.js'), 'utf8')), 'A : le nouveau nom et « Voir aussi »');

const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); console.log(`✓ outils-ecran : ${n} vérifications`); return; }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-ecran-'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Marie-Louise','DURAND','female','deceased',1)");
$p->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(2,'Joseph','MAZAUD','male','deceased')"); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
      if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); } }
    const port = Number(process.env.OE_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const SHOTS = process.env.OE_SHOTS || '';
    const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); } };
    const browser = await pw.chromium.launch();
    const watch = page => { const errors = []; page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console ' + m.text()); }); return errors; };
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base.replace(/\/$/, '') });
        const page = await ctx.newPage(); const errors = watch(page);
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.outilsEcran && window.LCNDA_EXT?.lists?.edit_tools);
        const api = (action, params = {}, body = null) => page.evaluate(([a, p, b]) => window.LCNDA_APP.api(a, p, b ? {method: 'POST', body: b} : {}).then(r => r?.result ?? r), [action, params, body]);
        // des projets : 2 dessins, une Carte située, une carte libre, un rapport
        const geo = {n: 45.9, s: 45.7, w: 1.1, e: 1.4, lat: 45.8, lon: 1.25, name: 'Valombre'};
        const d1 = await api('save_vector_doc', {}, {name: 'Blason des MAZAUD', doc: {w: 800, h: 600, bg: '#ffffff', objs: []}});
        const d2 = await api('save_vector_doc', {}, {name: 'Plan de la ferme VALOMBRE', doc: {w: 800, h: 600, bg: '#ffffff', objs: []}});
        const mp = await api('save_vector_doc', {}, {name: 'Lieux de vie des LACOMBE', doc: {w: 1000, h: 800, bg: '#ffffff', kind: 'map', objs: [{id: 'a1', type: 'msym', name: 'Moulin', x: 490, y: 380, w: 20, h: 20, map: {k: 'pin', name: 'Moulin de Valombre'}}], map: {on: true, style: 'modern', geo, bm: {lat: 45.8, lon: 1.25, km: 20, bg: 'osm', name: 'Valombre'}}}});
        const ids = {d1: Number(d1.id), d2: Number(d2.id), mp: Number(mp.id)};
        ok(ids.d1 && ids.d2 && ids.mp, 'projets de départ créés');

        await t('serveur : ⭐ 🏷 🕘, ⧉ dupliquer, ⤓ ⤒ fichier de projet', async () => {
            await api('oe_write', {}, {op: 'fav', items: [{tool: 'vector', pid: ids.d2}], fav: true});
            await api('oe_write', {}, {op: 'tag', items: [{tool: 'vector', pid: ids.d1}, {tool: 'vector', pid: ids.d2}], add: 'Cousinade 2027', color: '#c0392b'});
            await api('oe_write', {}, {op: 'opened', tool: 'vector', pid: ids.d1});
            let m = await api('oe_meta');
            const it = k => m.items.find(x => x.tool === 'vector' && x.pid === k) || {};
            eq([it(ids.d2).fav, it(ids.d1).tags, !!it(ids.d1).opened_at, m.tags.map(x => x.name)], [true, ['Cousinade 2027'], true, ['Cousinade 2027']], 'favori, étiquette, ouverture gardés');
            const del = await api('oe_write', {}, {op: 'tagdel', name: 'Cousinade 2027'});
            m = await api('oe_meta'); eq([m.tags.length, it(ids.d1).tags], [0, []], 'étiquette retirée partout');
            await api('oe_write', {}, {op: 'tagback', name: del.name, color: del.color, items: del.items});
            m = await api('oe_meta'); eq([m.tags.map(x => x.name), it(ids.d2).tags], [['Cousinade 2027'], ['Cousinade 2027']], '↶ l’étiquette revient sur les mêmes projets');
            const cp = await api('oe_dup', {}, {tool: 'vector', id: ids.d1});
            ok(cp.id && cp.id !== ids.d1 && / \(copie\)$/.test(cp.name), '⧉ une copie, nommée « (copie) »');
            const pkg = await api('oe_export', {tool: 'maps', id: ids.mp});
            eq([pkg.format, pkg.tool], ['lcnda-projet', 'maps'], '⤓ un fichier .lcnda-projet');
            const im = await api('oe_import', {}, {json: JSON.stringify(pkg)});
            ok(im.id && im.tool === 'maps', '⤒ réimporté : un nouveau projet');
            const bad = await page.evaluate(p => window.LCNDA_APP.api('oe_import', {}, {method: 'POST', body: {json: JSON.stringify({...p, tool: 'inconnu'})}}).then(() => 'ok', e => e.message), pkg);
            ok(bad !== 'ok', '⤒ un outil inconnu est refusé');
            ids.cp = Number(cp.id);
        });

        const openList = async (tab = null) => {
            await page.evaluate(k => { if (k) localStorage.setItem('genealogie-edittools-tab', k); const S = window.LCNDA_APP.state; S.listType = 'edit_tools'; return window.LCNDA_APP.setModule('listes'); }, tab);
            await page.waitForSelector('.h-et-page'); await page.waitForTimeout(400);
        };
        await t('1 · familles d’onglets ⇄ tous à plat ; un outil change de famille', async () => {
            await openList('vector');
            ok(await page.$('.h-et-fams [data-et-fam="img"].is-active'), 'Image active (Dessin vectoriel)');
            const fams = await page.$$eval('.h-et-fams [data-et-fam]', b => b.map(x => x.dataset.etFam));
            eq(fams.slice(0, 2), ['_recent', '_fav'], '🕘 Récents et ⭐ Favoris en tête');
            ok(['img', 'av', 'txt', 'map', 'data', 'fam'].every(k => fams.includes(k)), 'les 6 familles');
            ok(await page.isVisible('.h-et-subtabs [data-et-tab="vector"].is-active'), 'la 2e rangée : les outils de la famille');
            ok(!await page.isVisible('.h-et-subtabs [data-et-tab="montage"]'), 'les autres familles restent cachées');
            await page.click('[data-et-fam="av"]'); await page.waitForTimeout(300);
            ok(await page.isVisible('.h-oe-hub'), '🎬 Faire une vidéo en tête de « Son et vidéo »');
            eq(await page.$$eval('.h-oe-hubcard', x => x.length), 6, '6 cartes qui orientent');
            ok(/✂️/.test(await page.textContent('[data-et-tab="montage"]')) && /📽️/.test(await page.textContent('[data-et-tab="slideshow"]')) && /🪄/.test(await page.textContent('[data-et-tab="anim"]')), 'F : ✂️ Montage, 📽️ Diaporama, 🪄 Studio d’animation');
            await page.click('[data-oe-disp="flat"]'); await page.waitForTimeout(200);
            ok(await page.$('.h-et-tabs [data-et-tab="vector"]') && await page.$('.h-et-tabs [data-et-tab="_recent"]') && !await page.$('.h-et-fams'), '« Tous à plat (comme avant) » : la rangée d’avant, avec Récents');
            eq(await page.evaluate(() => localStorage.getItem('genealogie-edittools-display')), 'flat', 'choix retenu');
            await page.click('[data-oe-disp="fam"]'); await page.waitForTimeout(200);
            // ⚙️ Ranger : choix de l'affichage + titres des familles ; ↑ fait passer un outil dans la famille d'avant
            await page.evaluate(() => document.querySelector('[data-et-arrange]').click()); await page.waitForSelector('dialog[open] [data-list] .h-oe-arr-fam');
            ok(await page.$('dialog[open] input[name="disp"][value="flat"]'), 'Ranger : « Par familles / Tous à plat »');
            await page.evaluate(() => document.querySelector('dialog[open] [data-k="rapports"] [data-up]').click()); // Rapports : premier de « Données » → passe dans la famille d'avant (Cartes)
            await page.evaluate(() => document.querySelector('dialog[open] form').requestSubmit());
            await page.waitForTimeout(300);
            const fam = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-edit-tools-order') || '{}').fam || {});
            eq(fam.rapports, 'map', 'Rapports déplacé dans la famille d’avant');
            // ↑ sur le titre d'une famille : toute la famille passe avant sa voisine (son ordre est gardé, ses outils la suivent)
            await page.evaluate(() => document.querySelector('[data-et-arrange]').click()); await page.waitForSelector('dialog[open] [data-list] .h-oe-arr-fam');
            await page.evaluate(() => document.querySelector('dialog[open] [data-fam="fam"] [data-fup]').click());
            const inDlg = await page.$$eval('dialog[open] [data-list] > li', l => l.map(x => x.dataset.fam || x.dataset.k));
            ok(inDlg.indexOf('fam') < inDlg.indexOf('data') && inDlg.indexOf('cousinade') > inDlg.indexOf('fam') && inDlg.indexOf('cousinade') < inDlg.indexOf('data'), 'Ranger : « Famille et événements » passe avant « Données », avec ses outils');
            await page.evaluate(() => document.querySelector('dialog[open] [data-fam="img"] [data-fdown]').click());
            const inDlg2 = await page.$$eval('dialog[open] [data-list] > li', l => l.map(x => x.dataset.fam || x.dataset.k));
            eq(inDlg2[0], 'av', '↓ sur la première famille : la suivante devient la première (une famille reste en tête)');
            await page.evaluate(() => document.querySelector('dialog[open] form').requestSubmit()); await page.waitForTimeout(400);
            const pr = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-edit-tools-order') || '{}'));
            eq(pr.famOrder.slice(0, 5), ['av', 'img', 'txt', 'map', 'fam'], 'l’ordre des familles est retenu');
            eq(pr.fam.rapports, 'map', 'Rapports reste dans Cartes');
            eq(await page.$$eval('.h-et-fams [data-et-fam]', b => b.map(x => x.dataset.etFam).slice(2, 7)), ['av', 'img', 'txt', 'map', 'fam'], 'les onglets suivent le nouvel ordre');
            const w = await page.evaluate(() => { const r = document.querySelector('.h-et-fams'), last = [...r.querySelectorAll('button')].pop(); return Math.round(r.getBoundingClientRect().right - last.getBoundingClientRect().right); });
            ok(w <= 3, `la rangée s’arrête au dernier onglet (pas de vide étiré : ${w} px)`);
            await page.evaluate(() => localStorage.removeItem('genealogie-edit-tools-order'));
        });

        await t('2 · ⭐ Favoris et 🕘 Récents, tous les outils ; ⭐ en tête', async () => {
            await openList('vector');
            const names = await page.$$eval('[data-et-list] tbody tr', r => r.map(x => x.querySelector('[data-et-open].table-link')?.textContent));
            eq(names[0], 'Plan de la ferme VALOMBRE', 'le favori en tête de la liste de son outil');
            await page.click('[data-et-fam="_fav"]');
            ok(await page.waitForFunction(() => /Plan de la ferme VALOMBRE/.test(document.querySelector('[data-et-list]')?.textContent || ''), null, {timeout: 8000}), 'onglet ⭐ Favoris');
            await page.click('[data-et-fam="_recent"]'); await page.waitForFunction(() => /Lieux de vie des LACOMBE/.test(document.querySelector('[data-et-list]')?.textContent || ''), null, {timeout: 8000});
            const txt = await page.textContent('[data-et-list]');
            ok(/Blason des MAZAUD/.test(txt) && /Lieux de vie des LACOMBE/.test(txt) && /Dessin vectoriel/.test(txt), '🕘 Récents : projets de plusieurs outils, avec le nom de l’outil');
            ok(!await page.$('.h-et-bar [data-et-new]'), 'pas de « ＋ Nouveau » dans un onglet commun');
        });

        await t('3 · 🔎 Chercher dans tous mes projets (sélecteur commun)', async () => {
            await page.fill('#h-oe-gq', 'mazaud'); await page.waitForSelector('.pk-suggest:not([hidden])', {timeout: 8000});
            await page.waitForTimeout(600);
            const pop = await page.evaluate(() => [...document.querySelectorAll('body > *')].filter(e => /Blason des MAZAUD/.test(e.textContent || '') && !e.closest('#workspace')).map(e => e.className).join('|'));
            ok(pop.length > 0, 'la liste commune propose « Blason des MAZAUD »');
            await page.fill('#h-oe-gq', 'traitements en lot'); await page.waitForTimeout(700);
            const hasOld = await page.evaluate(() => [...document.querySelectorAll('body > *')].some(e => !e.closest('#workspace') && /Corrections en lot des fiches/.test(e.textContent || '')));
            ok(hasOld, 'l’ancien nom « traitements en lot » trouve « Corrections en lot des fiches »');
            ok(/Corrections en lot des fiches.*Traitements par lot \(fichiers\)/.test(await page.textContent('.pk-suggest:not([hidden])')), 'les deux outils « en lot », chacun avec son sous-titre'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
            ok(await page.$('[data-et-tab="traitements"].is-active'), 'choisir l’outil ouvre son onglet');
            ok(/Fiches : changer une date/.test(await page.textContent('.h-oe-sub')) && await page.$('.h-oe-sub [data-oe-goto="bulk"]') && await page.$('.h-oe-sub [data-oe-goto="harmonize"]'), 'A : sous-titre et « Voir aussi »');
            ok(/Fichiers : redresser/.test(await page.evaluate(() => window.LCNDA_EXT.editToolsList().find(x => x.key === 'lot').subtitle)), 'A : sous-titre des traitements par lot (fichiers)');
        });

        await t('4 · cases à cocher, barre, étiquettes, ⋯ Dupliquer, 🗑 avec ↶ Annuler', async () => {
            await openList('vector');
            ok(!await page.isVisible('[data-oe-batch]'), 'sans rien cocher, pas de barre');
            ok(/Cousinade 2027/.test(await page.textContent('[data-oe-chips]')), 'les puces d’étiquettes');
            await page.click('[data-oe-chips] [data-oe-tagf="Cousinade 2027"]'); await page.waitForTimeout(200);
            eq(await page.$$eval('[data-et-list] tbody tr', r => r.length), 2, 'filtre par étiquette');
            await page.click('[data-oe-chips] [data-oe-tagf=""]'); await page.waitForTimeout(200);
            const rows = await page.$$eval('[data-et-list] tbody tr', r => r.length);
            await page.check(`[data-oe-sel="vector:${ids.d1}"]`); await page.check(`[data-oe-sel="vector:${ids.cp}"]`);
            ok(await page.isVisible('[data-oe-batch]') && /2 projets cochés/.test(await page.textContent('[data-oe-batch]')), 'la barre : 2 projets cochés');
            await page.click('[data-oe-btag]'); await page.waitForSelector('dialog[open] [name="newtag"]');
            await page.fill('dialog[open] [name="newtag"]', 'À finir');
            await page.evaluate(() => document.querySelector('dialog[open] form')?.requestSubmit()); await page.waitForTimeout(600);
            let m = await api('oe_meta');
            ok(m.items.filter(x => (x.tags || []).includes('À finir')).length === 2, '🏷 Étiqueter : les deux projets');
            await page.click('[data-oe-bnone]'); await page.waitForTimeout(150);
            ok(!await page.isVisible('[data-oe-batch]'), '× Tout décocher');
            // ⋯ → Dupliquer
            await page.click(`tr:has([data-et-open="${ids.d2}"]) [data-oe-more]`); await page.waitForSelector('.ui-actmenu');
            const items = await page.$$eval('.ui-actmenu [role="menuitem"]', b => b.map(x => x.textContent.trim()));
            ok(['Ouvrir', 'Renommer', 'Dupliquer', 'Étiqueter', 'Exporter le projet', 'Supprimer le projet'].every(w => items.some(i => i.includes(w))), '⋯ : Ouvrir, Renommer, Dupliquer, Étiqueter, Exporter, Supprimer');
            await page.click('.ui-actmenu [role="menuitem"]:has-text("Dupliquer")'); await page.waitForTimeout(800);
            eq(await page.$$eval('[data-et-list] tbody tr', r => r.length), rows + 1, '⧉ une ligne de plus');
            ok(/Plan de la ferme VALOMBRE \(copie\)/.test(await page.textContent('[data-et-list]')), 'la copie est là');
            // 🗑 Supprimer les cochés puis ↶ Annuler
            await page.check(`[data-oe-sel="vector:${ids.d1}"]`); await page.check(`[data-oe-sel="vector:${ids.cp}"]`);
            await page.click('[data-oe-bdel]'); await page.waitForTimeout(800);
            eq(await page.$$eval('[data-et-list] tbody tr', r => r.length), rows - 1, '🗑 2 projets supprimés tout de suite');
            const undo = page.locator('.toast button, [class*="toast"] button').filter({hasText: 'Annuler'}).first();
            await undo.click(); await page.waitForTimeout(1200);
            eq(await page.$$eval('[data-et-list] tbody tr', r => r.length), rows + 1, '↶ Annuler : ils reviennent');
            await openList('maps');
            await page.click(`tr:has([data-et-open="${ids.mp}"]) [data-oe-more]`); await page.waitForSelector('.ui-actmenu');
            ok(/Ouvrir dans Cartes à dessiner/.test(await page.textContent('.ui-actmenu')), 'B : ⋯ d’une Carte → « Ouvrir dans Cartes à dessiner »');
            await page.keyboard.press('Escape');
        });

        await t('5 · B : Carte ⇄ Cartes à dessiner, même cadrage et mêmes lieux', async () => {
            const r = await page.evaluate(async id => {
                const B = window.LCNDA_EXT.mapBridge, d = (await window.LCNDA_APP.api('vector_doc', {id})).doc;
                const spec = await B.mapDocToSpec(d, 'Lieux'); const pts = spec.layers.flatMap(L => L.params?.points || []);
                const back = B.specToMapDoc(spec); const sym = back.objs.find(o => o.type === 'msym');
                return {bbox: spec.view.bbox, pt: pts[0], geo: back.map.geo, sym: sym?.map?.name, tools: !!window.LCNDA_EXT.carteLibre.tools['oe-tomap']};
            }, ids.mp);
            eq(r.bbox, [1.1, 45.7, 1.4, 45.9], 'le même cadrage');
            ok(Math.abs(r.pt.lon - 1.25) < 0.01 && Math.abs(r.pt.lat - 45.8) < 0.02 && r.pt.label === 'Moulin de Valombre', 'le lieu posé au bon endroit');
            eq([r.geo.n, r.geo.s, r.geo.w, r.geo.e, r.sym], [45.9, 45.7, 1.1, 1.4, 'Moulin de Valombre'], 'et dans l’autre sens');
            ok(r.tools, 'Cartes à dessiner : « ↗ Ouvrir dans Carte » parmi ses outils');
            await page.evaluate(() => window.LCNDA_EXT.mapBridge.basemaps()); await page.waitForSelector('dialog[open] .h-oe-bm input[type=checkbox]');
            ok(await page.$$eval('dialog[open] .h-oe-bm input', x => x.length) > 10, 'la liste commune des fonds de carte');
            await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        });

        await t('6 · C : 🎧 Son en trois modes ; D : export vidéo commun', async () => {
            await openList('audio');
            ok(await page.$$eval('[data-oe-sonpick]', b => b.map(x => x.textContent.trim()).join('|')).then(s => /Rapide/.test(s) && /Simple/.test(s) && /Studio/.test(s)), 'Rapide | Simple | Studio');
            await page.click('[data-oe-sonpick="rapide"]');
            eq(await page.evaluate(() => [localStorage.getItem('genealogie-audio-mode'), localStorage.getItem('genealogie-audio-quick-design')]), ['quick', 'new'], 'Rapide retenu');
            await page.click('[data-oe-sonpick="studio"]');
            eq(await page.evaluate(() => localStorage.getItem('genealogie-audio-mode')), 'studio', 'Studio retenu');
            ok(await page.$('[data-et-x="quick"]') && await page.$('[data-et-x="cassette"]'), 'les anciens boutons restent');
            await page.evaluate(() => localStorage.setItem('genealogie-edittools-tab', '_video')); await openList();
            await page.click('[data-oe-vexport]'); await page.waitForSelector('dialog[open] [name="format"]');
            eq(await page.$$eval('dialog[open] [name="format"] option', o => o.map(x => x.value)), ['mp4', 'gif', 'mp3'], 'Format : MP4, GIF, MP3');
            await page.selectOption('dialog[open] [name="size"]', '720'); await page.selectOption('dialog[open] [name="subs"]', 'burn');
            await page.evaluate(() => document.querySelector('dialog[open] form')?.requestSubmit()); await page.waitForTimeout(300);
            eq(await page.evaluate(() => window.LCNDA_EXT.videoExportPrefs()), {format: 'mp4', size: 720, subs: 'burn', duck: true, saved: true}, 'réglages communs gardés');
        });

        await t('7 · E : 📖 Récit d’une vie, un seul générateur', async () => {
            const pid = await page.evaluate(async () => (await window.LCNDA_APP.api('people', {q: 'DURAND'})).people?.[0]?.id || (await window.LCNDA_APP.api('search', {q: 'DURAND'})).people?.[0]?.id);
            ok(pid, 'la personne existe');
            await page.evaluate(id => window.LCNDA_EXT.lifeStory.open({personId: id}), pid);
            await page.waitForFunction(() => /DURAND|Marie-Louise/.test(document.querySelector('dialog[open] [data-oe-recit-out]')?.textContent || ''), null, {timeout: 15000});
            ok(await page.$$eval('dialog[open] [data-oe-use]', b => b.map(x => x.dataset.oeUse).join(',')) === 'slideshow,text,film,copy', 'Utiliser dans : Diaporama, Texte, Film (et copier)');
            eq(await page.$$eval('dialog[open] [name="length"] option', o => o.map(x => x.value)), ['short', 'normal', 'long'], 'longueur');
            await page.selectOption('dialog[open] [name="length"]', 'short'); await page.waitForTimeout(500);
            eq(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-recit-vie'))).length, 'short', 'réglage retenu');
            await page.keyboard.press('Escape'); await page.waitForTimeout(200);
            await page.evaluate(id => window.LCNDA_APP.openPersonById(id), pid); await page.waitForSelector('[data-oe-recit-person]', {timeout: 15000});
            ok(true, 'sur la fiche : « 📖 Raconter sa vie »');
        });

        await t('8 · 🧮 Calculette : julien, Pâques, pouvoir d’achat, Sosa', async () => {
            await page.evaluate(() => window.LCNDA_EXT.calculator.open({mode: 'simple'})); await page.waitForSelector('.cm-win:not([hidden])');
            await page.click('[data-cm-tab="jul"]');
            await page.fill('[data-cm-g="jd"]', '4'); await page.selectOption('[data-cm-g="jm"]', '10'); await page.fill('[data-cm-g="jy"]', '1582');
            const ju = await page.textContent('[data-cm-out="jul"]');
            ok(/jeudi 4 octobre 1582.*jeudi 14 octobre 1582/.test(ju) && /10 jours/.test(ju) && /en France, on écrivait alors la date julienne/.test(ju), '4 octobre 1582 julien = jeudi 14 octobre grégorien ; la France change en décembre');
            await page.selectOption('[data-cm-g="jc"]', 'gb'); await page.fill('[data-cm-g="jy"]', '1700'); await page.selectOption('[data-cm-g="jm"]', '3'); await page.fill('[data-cm-g="jd"]', '1');
            ok(/Écart : 11 jours/.test(await page.textContent('[data-cm-out="jul"]')) && /julienne/.test(await page.textContent('[data-cm-out="jul"]')), '1700 en Grande-Bretagne : 11 jours, date julienne');
            await page.click('[data-cm-tab="pq"]'); await page.fill('[data-cm-g="py"]', '1789');
            ok(/Pâques\s*dimanche 12 avril 1789/.test(await page.textContent('[data-cm-out="pq"]')) && /Lundi de Pentecôte\s*lundi 1er juin 1789/.test(await page.textContent('[data-cm-out="pq"]')), 'Pâques 1789 : 12 avril ; lundi de Pentecôte : 1er juin');
            await page.click('[data-cm-tab="pa"]'); await page.fill('[data-cm-g="pam"]', '100'); await page.fill('[data-cm-g="pay"]', '1950');
            const pa = await page.textContent('[data-cm-out="pa"]');
            ok(/€/.test(pa) && /INSEE/.test(pa) && await page.$('[data-cm-out="pa"] a[href*="insee.fr"]'), 'pouvoir d’achat : en euros, source INSEE ↗');
            await page.click('[data-cm-tab="sosa"]');
            await page.evaluate(id => localStorage.setItem('genealogie-sosa-map', JSON.stringify({[id]: 13})), await page.evaluate(async () => (await window.LCNDA_APP.api('people', {q: 'MAZAUD'})).people?.[0]?.id || 2));
            await page.fill('[data-cm-g="sn"]', '6'); await page.waitForTimeout(800);
            const so = await page.textContent('[data-cm-out="sosa"]');
            ok(/Génération\s*3/.test(so) && /Père\s*12/.test(so) && /Mère\s*13/.test(so) && /côté de la mère/.test(so), 'Sosa 6 : génération 3, père 12, mère 13, côté de la mère');
            ok(/MAZAUD/.test(so) && !/#\d/.test(so), 'le nom de l’ancêtre à côté de son numéro');
            await page.click('[data-cm-close]');
        });
        eq(errors, [], 'aucune erreur JavaScript (1440 px)');
        await shot(page, 'outils-ecran-1440');
        await ctx.close();

        // 390 px, clair puis sombre
        for (const scheme of ['light', 'dark']) {
            const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: scheme });
            const p2 = await c2.newPage(); const err2 = watch(p2);
            await p2.goto(base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.outilsEcran);
            if (scheme === 'dark') await p2.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
            for (const tab of ['vector', '_recent', '_video', 'traitements']) {
                await p2.evaluate(k => { localStorage.setItem('genealogie-edittools-tab', k); const S = window.LCNDA_APP.state; S.listType = 'edit_tools'; return window.LCNDA_APP.setModule('listes'); }, tab);
                await p2.waitForSelector('.h-et-page'); await p2.waitForTimeout(500);
                const over = await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
                eq(over, 0, `390 px ${scheme} (${tab}) : rien ne déborde`);
            }
            if (scheme === 'dark') {
                const bg = await p2.evaluate(() => getComputedStyle(document.querySelector('.h-et-fams')).backgroundColor.match(/\d+/g).slice(0, 3).map(Number).reduce((a, b) => a + b, 0));
                ok(bg < 300, 'sombre : la rangée des familles est sombre');
            }
            await shot(p2, `outils-ecran-390-${scheme}`);
            await p2.evaluate(() => window.LCNDA_EXT.calculator.open({mode: 'sosa'})); await p2.waitForSelector('.cm-win:not([hidden])'); await p2.waitForTimeout(200);
            eq(await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `390 px ${scheme} : la calculette (Sosa) ne déborde pas`);
            await shot(p2, `outils-ecran-390-calc-${scheme}`);
            eq(err2, [], `aucune erreur (390 px ${scheme})`);
            await c2.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(`✓ outils-ecran : ${n} vérifications`);
})().catch(e => { console.error(e); process.exit(1); });
