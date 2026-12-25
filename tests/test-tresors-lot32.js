#!/usr/bin/env node
/* ✨ Trésors — lot 32 (les 12 en plus, reliés aux listes : assets/js/heritage-tresors-lot32.js, lot32b.js) :   node tests/test-tresors-lot32.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), une petite famille, une vivante (Léa MAZAUD, « pilote »)
 * et une fiche confidentielle (Hortense VALOMBRE, « confiseur ») ; une page du journal, un album, un papier relié à la vivante, une cousinade.
 *  1. les nouveaux trésors sont dans l'onglet, chacun dans sa partie ; ✨ les photophores sont un onglet de la 🏮 lanterne ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu) et a sa 📐 mise en page, sans la vivante ni la fiche confidentielle sur le papier ;
 *  3. 🗃 un papier rangé va dans Papiers de famille (↶ Annuler l'enlève) ; 📸 un album avance page par page ; 💶 une ligne de budget va dans
 *     la cousinade, supprimée puis ↶ remise ; qui rembourse qui ; 🗝 jamais un mot de passe gardé ni imprimé ; 📞 la comparaison ; 🎖 le vrai numéro ;
 *     💐 l'avis de remerciements va dans les Petites annonces ; 🚗 un voyage préparé, une étape faite, renommée (↶) ;
 *  4. 390 px, clair et sombre ; 5. consultation : lecture seule, rien n'est envoyé ; 6. traduit dans les 7 langues ; aucune requête au-dehors ; aucune erreur.
 * Les liens Trésors ↔ Listes (bandeaux, « Mettre dans la liste ? », deux versions, Sépultures) : tests/test-tresors-listes-liens.js. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'classer-papiers': 'outils', 'numeriser-albums': 'outils', 'si-je-ne-suis-plus-la': 'outils', 'carnet-genealogiste': 'outils', 'budget-cousinade': 'outils',
    'frise-ordre': 'jouer', 'mots-interdits': 'jouer', 'telephone-generations': 'jouer', 'tirage-conscrit': 'decouvrir', 'livret-ceremonie': 'memoire', 'voyage-sources': 'lieux'};
const KEYS = Object.keys(GROUPS);
const FILES = ['assets/js/heritage-tresors-lot32.js', 'assets/js/heritage-tresors-lot32b.js', 'assets/js/heritage-tresors-listes-liens.js'];
const LEAK = /\bLéa\b|Hortense|VALOMBRE|confiseur|\bpilote\b|Permis de conduire/;
const SCREEN_OK = ['carnet-genealogiste']; // les pages du journal sur une vivante restent à l'écran (comme dans la liste), jamais sur le papier

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !u.startsWith(B.base.replace(/\/[^/]*$/, '')) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u)) outside.push(u); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-01-01',5,'2015-01-01']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            foreach ([[1001,'meunier'],[1000,'instituteur'],[1008,'forgeron'],[1010,'pilote'],[1014,'confiseur']] as [$id, $occ]) { $ev->execute(['person', $id, null, $O, '1900', 1900, '1900-01-01', 2, '', $occ, '']); }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $p->prepare('INSERT INTO research_journal(person_id,title,body,result,next_step) VALUES(?,?,?,?,?)')->execute([1001, 'Registres de Naves 1855-1865', 'Baptêmes et mariages', 'Le mariage de Pierre', 'Écrire à la mairie de Naves']);
            $p->prepare('INSERT INTO research_journal(person_id,title,body,result,next_step) VALUES(?,?,?,?,?)')->execute([1010, 'Note sur Léa la pilote', 'rien', '', '']);
            save_family_paper($p, ['title' => 'Album rouge', 'kind' => 'Album photo', 'description' => '📸 3 / 12', 'storage_location' => 'Boîte 6 — Photos et albums', 'people' => []]);
            save_family_paper($p, ['title' => 'Livret de famille MAZAUD', 'kind' => 'État civil', 'storage_location' => 'Boîte 1 — État civil', 'people' => [1001]]);
            save_family_paper($p, ['title' => 'Permis de conduire', 'kind' => 'Papiers', 'storage_location' => 'Boîte 1', 'people' => [1010]]);
            cousinade_schema($p); $p->prepare('INSERT INTO cousinades(title, ancestor_id, date_text) VALUES(?,?,?)')->execute(['Cousinade d’été', 1001, '2027']);
            $p->prepare('UPDATE persons SET military_data=? WHERE id=1001')->execute([json_encode(['notes_militaires' => 'Tirage au sort : numéro 87'])]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L32 && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.tresorLinks, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); ['', '-ici'].forEach(s => localStorage.removeItem('genealogie-tresors-lot32' + s)); });
        const api = (a, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await sleep(300);
            if (await p.$('.ui-actmenu-i')) await p.click('.ui-actmenu-i >> nth=0');
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const toAtelier = () => p.evaluate(async () => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; let got = null; K.openEditor = async x => { got = x.doc; };
            try { await document.querySelector('.h-tr-page')._trLayout(); for (let i = 0; i < 80 && !got; i++) await new Promise(r => setTimeout(r, 100)); } finally { K.openEditor = o; }
            return got ? {pages: got.pages.length, items: got.pages[0].items.length} : null; });
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900); };

        await t('les 11 nouveaux trésors sont dans l’onglet, chacun dans sa partie ; ✨ les photophores dans la 🏮 lanterne', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await open('lanterne-silhouettes'); assert.ok(await p.$('[data-tr-page] [data-l31-tab="photophores"]'), 'l’onglet des photophores');
            await p.click('[data-tr-page] [data-l31-tab="photophores"]'); await sleep(1200);
            assert.ok(await p.$('[data-tr-page] [data-tr-body] svg [data-pp]'), 'les portraits du photophore'); noLeak(await shown(), 'photophores');
            await p.click('[data-tr-page] [data-seg="d"] [data-v="10"]'); await sleep(900);
            assert.equal(await p.$$eval('[data-tr-page] [data-l31-sheets] svg', l => l.length), 2, 'un pot de 10 cm : la bande en deux morceaux (π × 10 cm + 1 cm > A4)');
            assert.match(await shown(), /LED/); const d = await toAtelier(); assert.ok(d && d.items, '📐 des photophores');
            noLeak((await preview()).text, 'photophores (impression)');
            await p.click('[data-tr-page] [data-l31-tab="lanterne"]'); await sleep(900);
        });
        await t('chaque trésor s’ouvre, dessine, s’imprime avec 📐, sans la vivante ni la fiche confidentielle sur le papier', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await shown();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    if (!SCREEN_OK.includes(k)) noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (!(await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function'))) bad.push(`${k} : pas de 📐 mise en page`);
                    if (k === 'voyage-sources') continue; // pas encore de voyage : imprimé plus bas
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                    const d = await toAtelier(); if (!d || !d.items) bad.push(`${k} : rien n’arrive dans l’atelier`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });
        await t('🗃 un papier rangé va dans 📋 Papiers de famille ; ↶ Annuler l’enlève ; l’étiquette d’un papier de la vivante ne s’imprime pas', async () => {
            await open('classer-papiers'); await p.click('[data-tr-page] [data-l31-tab="pochettes"]'); await p.waitForSelector('[data-cp]');
            assert.match(await shown(), /Album rouge/);
            await p.fill('[data-cp-form] [name=title]', 'Contrat de mariage DURAND'); await p.selectOption('[data-cp-form] [name=box]', '1'); await p.click('[data-cp-form] button[type=submit]'); await sleep(1200);
            let papers = (await api('family_papers')).papers; const mine = papers.find(x => x.title === 'Contrat de mariage DURAND');
            assert.ok(mine, 'dans la liste'); assert.match(mine.storage_location, /Boîte 2/);
            const r = await preview(); assert.match(r.text, /Contrat de mariage DURAND/); noLeak(r.text, 'étiquettes des pochettes');
            await undo(); papers = (await api('family_papers')).papers; assert.ok(!papers.some(x => x.title === 'Contrat de mariage DURAND'), '↶ l’enlève');
        });
        await t('📸 l’album avance page par page dans 📋 Papiers de famille ; « ✓ Fini » se défait', async () => {
            await open('numeriser-albums'); await p.waitForSelector('[data-al]');
            const album = async re => { let d = ''; for (const t0 = Date.now(); Date.now() - t0 < 15000; await sleep(250)) { d = (await api('family_papers')).papers.find(x => x.title === 'Album rouge').description; if (re.test(d)) break; } assert.match(d, re); }; // (attend l’enregistrement)
            await p.click('[data-al] [data-al-step="1"]'); await album(/📸 4 \/ 12/); await sleep(300);
            await p.click('[data-al] [data-al-step="all"]'); await album(/📸 12 \/ 12/); await sleep(300);
            await undo(); await album(/📸 4 \/ 12/);
        });
        await t('💶 le budget : une ligne va dans la cousinade, supprimée puis ↶ remise ; qui rembourse qui ; imprimé sans les noms', async () => {
            await open('budget-cousinade'); await p.waitForSelector('[data-bc-form]');
            for (const [label, amount, who] of [['Salle', '300', 'Paul'], ['Repas', '120', 'Jeanne']]) { await p.fill('[data-bc-form] [name=label]', label); await p.fill('[data-bc-form] [name=amount]', amount); await p.fill('[data-bc-form] [name=who]', who); await p.click('[data-bc-form] button[type=submit]'); await sleep(1000); }
            const cid = await p.$eval('[data-bc-pick] [name=cid]', e => Number(e.value));
            let plan = await api('cousinade_v4b', {op: 'plan', id: cid}); assert.equal(plan.items.filter(x => x.kind === 'budget').length, 2, 'dans la cousinade');
            assert.match(await shown(), /Jeanne donne 90 € à Paul/);
            const r = await preview(); assert.match(r.text, /Salle/); assert.doesNotMatch(r.text, /Jeanne|Paul/, 'sans les noms');
            await p.click('[data-bc] [data-bc-del] >> nth=0'); await sleep(1000); plan = await api('cousinade_v4b', {op: 'plan', id: cid}); assert.equal(plan.items.filter(x => x.kind === 'budget').length, 1);
            await undo(); plan = await api('cousinade_v4b', {op: 'plan', id: cid}); assert.equal(plan.items.filter(x => x.kind === 'budget').length, 2, '↶ la remet');
            assert.equal(await p.evaluate(() => /Jeanne/.test(localStorage.getItem('genealogie-tresors-lot32') || '')), false, 'le nom tapé n’est pas gardé dans les réglages');
        });
        await t('🗝 « Si je ne suis plus là » : un mot de passe n’est ni gardé ni imprimé ; le reste reste sur cet ordinateur', async () => {
            await open('si-je-ne-suis-plus-la'); await p.fill('[data-sj-form] [name=files]', 'Disque bleu, mot de passe : Soleil2024Bleu'); await sleep(700);
            assert.ok(await p.$('[data-sj-warn] [role=alert]'), 'l’alerte'); assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot32-ici') || ''), /Soleil2024/);
            assert.doesNotMatch((await preview()).text, /Soleil2024/);
            await p.fill('[data-sj-form] [name=files]', 'Le disque bleu du tiroir'); await sleep(700);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot32-ici') || ''), /disque bleu/);
            assert.match(await shown(), /Écrire à la mairie de Naves/, 'les prochaines étapes du carnet');
            for (const f of ['assets/js/app.js', 'api.php']) assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /'genealogie-tresors-lot32-ici'/, f);
        });
        await t('📞 le téléphone compare ; 🎖 le vrai numéro du conscrit ; 💐 l’avis de remerciements dans les Petites annonces (↶)', async () => {
            await open('telephone-generations'); await p.fill('[data-tg-heard]', 'il est né quelque part'); await p.click('[data-tg-cmp]'); await sleep(300);
            assert.match(await p.$eval('[data-tg-out]', e => e.textContent), /mots? sur/);
            for (const v of await p.$$eval('[data-tg-form] [name=who] option', l => l.map(o => o.value))) { // chaque ancêtre : la phrase ne nomme jamais un proche vivant ou confidentiel
                await p.selectOption('[data-tg-form] [name=who]', v); const say = await p.$eval('[data-tg-say]', e => e.textContent); assert.doesNotMatch(say, LEAK, `phrase de ${v}`); }
            await open('tirage-conscrit'); await p.selectOption('[data-tc-form] [name=who]', '1001'); await sleep(900); await p.click('[data-tc-draw]'); await sleep(1900);
            assert.match(await p.$eval('[data-tc-card]', e => e.textContent), /N° 87/);
            await open('livret-ceremonie'); assert.ok(!(await p.$$eval('[data-tr-page] [name=who] option', l => l.map(o => o.textContent).join(' '))).match(/Léa|Hortense/), 'seulement des disparus non confidentiels');
            await p.click('[data-lv-ad]'); await sleep(1000); let ads = (await api('press_ads')).ads || []; assert.ok(ads.some(a => a.kind === 'remerciements'), 'l’avis');
            await undo(); ads = (await api('press_ads')).ads || []; assert.ok(!ads.some(a => a.kind === 'remerciements'), '↶ l’enlève');
        });
        await t('🚗 le voyage aux sources : préparé, dans 📋 Circuits sur le terrain, une étape faite, renommée puis ↶', async () => {
            await open('voyage-sources'); await p.click('[data-vs-new]'); await sleep(2500);
            const trips = (await api('field_trips', {status: 'all'})).trips; assert.ok(trips.some(x => /Voyage aux sources/.test(x.title)), 'dans la liste');
            if (await p.$('[data-vs]')) {
                await p.click('[data-vs] [data-vs-done] >> nth=0'); await sleep(900); const id = Number(await p.$eval('[data-vs]', e => e.dataset.vs));
                let trip = (await api('field_trip', {id: trips[0].id})).trip; assert.equal(Number(trip.stops.find(s => s.id === id).done), 1);
                await p.click('[data-vs] [data-vs-ren] >> nth=0'); await p.fill('[data-vs-name]', 'Église du village'); await p.click('[data-vs-ok]'); await sleep(1000);
                trip = (await api('field_trip', {id: trips[0].id})).trip; assert.equal(trip.stops.find(s => s.id === id).title, 'Église du village');
                await undo(); trip = (await api('field_trip', {id: trips[0].id})).trip; assert.notEqual(trip.stops.find(s => s.id === id).title, 'Église du village');
                noLeak((await preview()).text, 'carnet de route');
            }
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of [...KEYS, 'lanterne-silhouettes']) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *, [data-tl-band]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('.h-l32-wrap, .h-l31-wrap, .h-tl-in') && getComputedStyle(el).position !== 'fixed') out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });
        await t('consultation : lecture seule, rien n’est envoyé ni gardé, ni vivante, ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L32 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [], before = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot32-ici'));
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`);
                    if (await p.$('[data-tr-page] [data-cg-form], [data-tr-page] [data-cp-form], [data-tr-page] [data-al-form], [data-tr-page] [data-bc-form], [data-tr-page] [data-vs-new], [data-tr-page] [data-al-step], [data-tr-page] [data-lv-ad], [data-tr-page] [data-tl-move]')) bad.push(`${k} : on peut écrire`); }
                await open('si-je-ne-suis-plus-la'); if (/disque bleu/.test(await allText())) bad.push('la lettre de cet ordinateur en consultation');
                assert.deepEqual(bad, []);
                assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot32-ici')), before, 'rien n’est gardé en consultation');
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L32 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });
        await t('toutes les phrases sont traduites dans les 7 langues', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of FILES) { const src = fs.readFileSync(path.join(root, f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
        });
        await t('aucune requête au-dehors', () => assert.deepEqual(outside.filter(u => !/tile\.openstreetmap/.test(u)), []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 32 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
