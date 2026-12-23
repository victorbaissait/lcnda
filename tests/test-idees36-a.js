#!/usr/bin/env node
/* 💡 36 idées nouvelles, lot « a » (heritage-idees36-a.js, -a2.js, lib/idees36_a.php) :   node tests/test-idees36-a.js
 * Base : tests/prendre-depuis-seed.js + une petite famille inventée (MAZAUD, LACOMBE, DURAND), une vivante (Léa MAZAUD) et une fiche
 * confidentielle (Hortense VALOMBRE).
 *  1. 🏠 📆 ce jour dans ta recherche, 🧊 fiches oubliées (💤 + ↶ Annuler), 🚪 archives fermées bientôt (la visite qui tombe dedans) ;
 *  2. 👤 🕳 années blanches (15 ans, la même règle que la Relecture) et « ＋ Ajouter une piste » (un rappel, ↶) ;
 *  3. 🕰 📚 un chapitre ajouté dans la Chronologie, repris dans la 📖 Biographie ; 🧒 le ton « pour un enfant » ;
 *  4. 🔤 Daitch-Mokotoff (Schmidt = Szmit = Smit) dans Tout chercher ; 👪 une famille par ses prénoms ; 🎲 contrôle au hasard ;
 *  5. 🧷 le lien colle-t-il ? ; ⚖ 🌳 branches et 🏘 villages côte à côte ;
 *  6. 390 px, clair et sombre ; consultation : lecture seule, rien n'est envoyé, ni vivante ni confidentielle ; traduit ; aucune requête au-dehors ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const LEAK = /\bLéa\b|Hortense|VALOMBRE/;
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inDays = n => iso(new Date(Date.now() + n * 864e5));

(async () => {
    const B = await start({viewport: {width: 1440, height: 900}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u)) outside.push(u); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', VISIT_DAY: inDays(12)}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $p->exec("INSERT INTO places(id,name,county,country) VALUES(90,'Valombre','Corrèze','France'),(91,'Saint-Lacombe','Cher','France')");
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,updated_at) VALUES(?,?,?,?,?,?,?,?)");
            foreach ([[2000,'Jean','MAZAUD','male','deceased',1,0,'2026-01-01'],[2001,'Pierre','MAZAUD','male','deceased',0,0,'2020-01-01'],[2002,'Marie','LACOMBE','female','deceased',0,0,'2020-01-01'],
                [2003,'Marie','MAZAUD','female','deceased',0,0,'2026-01-01'],[2004,'Pierre','MAZAUD','male','deceased',0,0,'2026-01-01'],[2005,'Anne','MAZAUD','female','deceased',0,0,'2026-01-01'],
                [2006,'Léonard','MAZAUD','male','deceased',0,0,'2019-01-01'],[2007,'Antoinette','DURAND','female','deceased',0,0,'2026-01-01'],[2008,'Antoine','LACOMBE','male','deceased',0,0,'2026-01-01'],
                [2010,'Léa','MAZAUD','female','living',0,0,'2026-01-01'],[2011,'Jeanne','DURAND','female','deceased',0,0,'2026-01-01'],[2014,'Hortense','VALOMBRE','female','deceased',0,1,'2026-01-01'],
                [2020,'Paul','SZMIT','male','deceased',0,0,'2026-01-01'],[2021,'Louis','SZMIT','male','deceased',0,0,'2026-01-01']] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,description) VALUES(?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ([[2000,1880,1950,90],[2001,1850,1920,90],[2002,1855,1930,91],[2003,1882,1960,90],[2004,1885,1950,90],[2005,1888,1955,90],[2006,1820,1880,90],[2007,1825,1890,90],[2008,1830,1900,91],
                [2010,1990,null,90],[2011,1885,1965,91],[2014,1890,1970,90],[2020,1905,1980,91],[2021,1878,1940,91]] as [$id, $b, $d, $pl]) {
                $ev->execute(['person', $id, null, $B, (string) $b, $b, "$b-03-01", $pl, '']); if ($d) { $ev->execute(['person', $id, null, $D, (string) $d, $d, "$d-05-01", $pl, '']); } }
            $ev->execute(['person', 2001, null, $O, '1900', 1900, '1900-01-01', 90, 'meunier']); $ev->execute(['person', 2008, null, $O, '1870', 1870, '1870-01-01', 91, 'forgeron']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[601,2001,2002,[2000,2003,2004,2005]],[602,2006,2007,[2001]],[603,2008,0,[2002]],[604,2000,2011,[2010,2014]],[605,2021,2003,[2020]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b ?: null]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 601, $M, '1879', 1879, '1879-06-20', 90, '']);
            $ev->execute(['family', null, 604, $M, '1910', 1910, '1910-06-20', 90, '']);
            $p->exec("INSERT INTO sources(id,title) VALUES(700,'Registres de Valombre')");
            $eid = (int) $p->query("SELECT id FROM events WHERE family_id=601")->fetchColumn();
            $p->prepare("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(700,'event',?,'f° 12')")->execute([$eid]);
            $p->prepare("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(700,'person',2001,'')")->execute();
            $md = date('m-d');
            foreach ([2025, 2023] as $y) { $p->prepare("INSERT INTO change_log(entity_type,entity_id,action,summary,created_at) VALUES('person',2003,'update',?,?)")->execute(["Baptême de Marie MAZAUD ajouté ($y)", "$y-$md 10:00:00"]); }
            $p->prepare("INSERT INTO change_log(entity_type,entity_id,action,summary,created_at) VALUES('person',2010,'update','Léa MAZAUD modifiée',?)")->execute(["2024-$md 11:00:00"]);
            $p->exec("UPDATE change_log SET created_at='2019-01-01 00:00:00' WHERE entity_type='person' AND entity_id IN (2002,2006)");
            $p->prepare("INSERT INTO archive_visit_plans(title,visit_date,archive_center) VALUES('Registres paroissiaux',?,'Archives de Valombre')")->execute([getenv('VISIT_DAY')]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.i36a && window.LCNDA_EXT?.cmp36, null, {timeout: 60000});
        const api = (a, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const post = (a, b) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [a, b]);
        const go = async (m, extra = {}) => { await p.evaluate(([m, e]) => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); Object.assign(window.LCNDA_APP.state, e); window.LCNDA_APP.setModule(m); }, [m, extra]); await sleep(900); };
        const widget = async key => { await p.evaluate(k => { const ws = document.getElementById('workspace'); ws.innerHTML = `<div class="dashboard-grid">${window.LCNDA_EXT.dashboard[k].render(1, {id: 'w-' + k, key: k, limit: 6, config: {}}, 'span-6')}</div>`; }, key);
            // le texte est lu dans la même attente : le widget peut se redessiner entre « chargé » et la lecture (machine chargée)
            const ready = k => { const b = document.querySelector(`[data-i36-w="${k}"]`); return b && !b.querySelector('.ui-skeleton, .skeleton') && b.textContent.trim().length > 3 ? b.closest('.card').innerText : false; };
            await p.waitForFunction(ready, key, {timeout: 15000}); await sleep(400);
            return (await p.waitForFunction(ready, key, {timeout: 15000})).jsonValue(); };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900); };
        const openPerson = async id => { await p.evaluate(i => window.LCNDA_APP.openPersonById(i), id); await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('#workspace .card'), id, {timeout: 20000}); await sleep(900); };

        await t('🏠 les trois widgets sont proposés dans « ＋ Ajouter un widget »', async () => {
            const keys = await p.evaluate(() => window.LCNDA_APP.defaultDashboardBlocks.map(b => b[0]));
            for (const k of ['i36_ce_jour', 'i36_oubliees', 'i36_fermetures']) assert.ok(keys.includes(k), k);
        });
        await t('📆 ce jour dans ta recherche : les années d’avant, à la même date ; « Voir le journal → »', async () => {
            const txt = await widget('i36_ce_jour');
            assert.match(txt, /2025/); assert.match(txt, /2023/); assert.match(txt, /Baptême de Marie MAZAUD ajouté/); assert.match(txt, /Voir le journal/);
        });
        await t('🧊 fiches oubliées : Léonard (Sosa 4, pas touché depuis 2019, sans parents ni mariage) ; une fiche complète n’y est pas ; 💤 6 mois puis ↶ Annuler', async () => {
            let txt = await widget('i36_oubliees');
            assert.match(txt, /Léonard MAZAUD/); assert.match(txt, /Sosa 4/); assert.match(txt, /pas touchée depuis \d+ ans/); assert.match(txt, /manque : parents, mariage/); assert.doesNotMatch(txt, LEAK);
            assert.doesNotMatch(txt, /Pierre MAZAUD/, 'Pierre a tout (naissance, parents, mariage, décès)');
            const all = await api('i36a_forgotten', {all: 1}); assert.ok(all.items.every(x => x.id !== 2010), 'jamais une vivante');
            await p.click('[data-i36-w="i36_oubliees"] [data-i36-snooze="2006"]'); await sleep(1200);
            txt = await p.$eval('[data-i36-w="i36_oubliees"]', b => b.innerText); assert.doesNotMatch(txt, /Léonard MAZAUD/, 'endormie pour 6 mois');
            await undo(); txt = await p.$eval('[data-i36-w="i36_oubliees"]', b => b.innerText); assert.match(txt, /Léonard MAZAUD/, '↶ la remet');
        });
        await t('🚪 une fermeture notée (feuille de mission) : le widget prévient 3 semaines avant, la visite qui tombe dedans ; ↶ après retrait', async () => {
            const r = await post('i36a_closure_save', {center: 'Archives de Valombre', from_text: inDays(5), to_text: inDays(20), reason: 'Travaux'});
            assert.ok(r.id, 'enregistrée');
            const txt = await widget('i36_fermetures');
            assert.match(txt, /Archives de Valombre/); assert.match(txt, /tombe dedans/); assert.match(txt, /Déplacer la visite/);
            const far = await post('i36a_closure_save', {center: 'Archives du Cher', from_text: inDays(60), to_text: inDays(70)});
            const soon = (await api('i36a_closures', {})).soon.map(c => c.center); assert.deepEqual(soon, ['Archives de Valombre'], 'pas celle dans 2 mois');
            await post('i36a_closure_delete', {id: far.id});
            const items = (await api('i36a_closures', {center: 'archives de valombre'})).items; assert.equal(items.length, 1, 'le même centre, sans tenir compte des majuscules');
        });
        await t('🚪 dans la feuille de mission : « Fermetures de ce centre » et l’avertissement', async () => {
            const opened = await p.evaluate(async () => { const d = document.createElement('dialog'); d.id = 'archive-visit-plan-dialog'; d.innerHTML = '<form id="archive-visit-plan-form"><div class="form-grid"><input name="archive_center" value="Archives de Valombre"><input name="visit_date" value=""></div><div class="modal-actions"></div></form>'; document.body.append(d); d.showModal(); return true; });
            assert.ok(opened);
            await p.waitForSelector('#archive-visit-plan-dialog [data-i36-clo] li', {timeout: 10000}); await sleep(500);
            await p.fill('#archive-visit-plan-dialog [name=visit_date]', inDays(12)); await p.dispatchEvent('#archive-visit-plan-dialog [name=visit_date]', 'change'); await sleep(200);
            const txt = await p.$eval('#archive-visit-plan-dialog [data-i36-clo]', b => b.innerText);
            assert.match(txt, /Travaux/); assert.match(txt, /tombe pendant la fermeture/);
            await p.evaluate(() => document.getElementById('archive-visit-plan-dialog').remove());
        });
        await t('🕳 années blanches : 15 ans ou plus, des pistes, « ＋ Ajouter une piste » → un rappel (↶)', async () => {
            await openPerson(2001); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.());
            await p.waitForSelector('#workspace [data-i36-blank]', {timeout: 10000}); await p.locator('#workspace [data-i36-blank]').scrollIntoViewIfNeeded();
            const txt = await p.$eval('#workspace [data-i36-blank]', b => b.closest('.card').textContent.replace(/\s+/g, ' '));
            assert.match(txt, /Années blanches/); assert.match(txt, /1850 – 1879/); assert.match(txt, /Recensements 1851, 1856/); assert.match(txt, /Tirage au sort, classe 1870|Registre matricule|Listes électorales/);
            assert.doesNotMatch(txt, /Personne #|fiche n°/);
            const nRem = () => p.evaluate(() => window.LCNDA_APP.api('list', {type: 'reminders'}).then(r => JSON.stringify(r).split('Chercher Pierre MAZAUD').length - 1, () => -1));
            const before = await nRem();
            await p.click('#workspace [data-i36-blank-piste="0"]'); await sleep(1200);
            assert.ok(await p.locator('.ui-toast', {hasText: 'Piste notée'}).count(), 'le toast');
            assert.equal(await nRem(), before + 1, 'le rappel est noté');
            await undo(); assert.equal(await nRem(), before, '↶ retire le rappel');
            await p.click('#workspace [data-i36-blank-more]'); await sleep(300);
            assert.ok(await p.locator('.ui-actmenu-i', {hasText: 'atelier de mise en page'}).count(), '📐 dans le menu'); await p.keyboard.press('Escape');
            const relu = await p.evaluate(() => window.LCNDA_EXT.anneesBlanches.GAP); assert.equal(relu, 15);
        });
        await t('📚 un chapitre ajouté dans la Chronologie (date libre, couleur), repris dans la 📖 Biographie ; 🧒 le ton pour un enfant', async () => {
            await go('chronologie', {currentPersonId: 2001});
            await p.waitForSelector('#chrono-body .i36-chap [data-i36-chap-add]', {timeout: 20000});
            await p.click('#chrono-body [data-i36-chap-add]'); await p.waitForSelector('dialog[open] [name=title]');
            await p.fill('dialog[open] [name=title]', 'Les années au moulin'); await p.fill('dialog[open] [name=from_text]', '1879'); await p.fill('dialog[open] [name=to_text]', '1900');
            await p.locator('dialog[open] button[type=submit]').last().click(); await sleep(1500);
            await p.waitForSelector('#chrono-body .i36-chap svg [data-i36-chap]', {timeout: 10000});
            const bio = await api('biography', {id: 2001}); assert.match(bio.text || JSON.stringify(bio), /Les années au moulin/);
            const kid = await api('biography', {id: 2001, tone: 'child'}); assert.ok((kid.text || '').length > 20); assert.match(kid.text, /Pierre/);
        });
        await t('🔤 Daitch-Mokotoff : Schmidt = Szmit = Smit (463000) ; « + Europe de l’Est » trouve SZMIT', async () => {
            for (const n of ['Schmidt', 'Szmit', 'Smit']) assert.ok((await api('i36a_dm', {name: n})).codes.includes('463000'), n);
            const off = await api('tout_chercher', {q: 'Schmidt', o: JSON.stringify({})}).catch(e => ({err: e.message}));
            const on = await api('tout_chercher', {q: 'Schmidt', o: JSON.stringify({phon_est: 1})}).catch(e => ({err: e.message}));
            assert.ok(!on.err, on.err); assert.match(JSON.stringify(on), /SZMIT/, 'avec la règle de l’Est'); assert.doesNotMatch(JSON.stringify(off), /SZMIT/, 'sans elle, rien');
        });
        await t('👪 une famille par ses prénoms : Pierre MAZAUD × Marie LACOMBE, 4 sur 4', async () => {
            await go('recherche', {researchKind: 'famille_prenoms'});
            await p.waitForSelector('#workspace [data-i36f-form]', {timeout: 15000});
            await p.fill('#workspace [data-i36f-form] [name=names]', 'Jean, Marie, Pierre, Anne'); await p.click('#workspace [data-i36f-form] button[type=submit]');
            await p.waitForSelector('#workspace .i36f-row', {timeout: 10000});
            const txt = await p.$eval('#workspace .i36f-list', b => b.textContent); assert.match(txt, /Pierre MAZAUD/); assert.match(txt, /Marie LACOMBE/); assert.match(txt, /4 sur 4/i);
            const opt = await p.evaluate(() => [...document.querySelectorAll('option')].some(o => o.value === 'famille_prenoms')); assert.ok(opt, 'dans la liste des recherches');
        });
        await t('🎲 contrôle au hasard (Données) : 5 au plus, ✓ conforme, le score « c’est une indication, pas une preuve »', async () => {
            await go('donnees'); await p.evaluate(() => window.LCNDA_EXT.donneesOnglet.open('data_hasard_i36')); await sleep(1500);
            await p.waitForSelector('#workspace .i36h-page .i36h-row', {timeout: 15000});
            assert.ok(await p.$('[data-side-value="data_hasard_i36"]'), 'dans la colonne de gauche');
            const n = await p.$$eval('#workspace .i36h-row', l => l.length); assert.ok(n >= 1 && n <= 5, String(n));
            await p.click('#workspace .i36h-row >> nth=0 >> [data-i36h-v="ok"]'); await sleep(1200);
            assert.match(await p.$eval('#workspace [data-i36h-score]', b => b.innerText), /1 sur 1 juste(?!s).*pas une preuve/);
            await p.click('#workspace [data-i36h-theme="births"]'); await p.waitForSelector('#workspace [data-i36h-theme="births"].is-active', {timeout: 10000});
        });
        await t('🧷 le lien colle-t-il ? les codes de parenté, la jauge et l’avertissement', async () => {
            const r = await p.evaluate(() => { const L = window.LCNDA_EXT.lienColle, SCP = [['Cousin germain (1C)', '1C', 866, 396, 1397], ['Cousin issu de germain (2C)', '2C', 229, 41, 592]];
                const guess = cm => [{name: 'Cousin issu de germain (2C)', code: '2C', avg: 229}];
                const d = document.createElement('div'); d.innerHTML = L.html({m: {id: 1}, link: [{sosa: 4, gen: 2, up: 2}, {sosa: 5, gen: 2, up: 2}], cm: 212, SCP, guess}); document.body.append(d);
                const out = {codes: [L.relCode(2, 2), L.relCode(1, 1), L.relCode(2, 3), L.relCode(3, 0), L.relCode(1, 2)], text: d.innerText, svg: !!d.querySelector('svg'), bad: d.querySelector('[data-i36-lien]').dataset.i36LienOk};
                d.innerHTML = L.html({m: {id: 1}, link: [{sosa: 4, gen: 2, up: 2}, {sosa: 5, gen: 2, up: 2}], cm: 800, SCP, guess}); out.ok = d.querySelector('[data-i36-lien]').dataset.i36LienOk; d.remove(); return out; });
            assert.deepEqual(r.codes, ['1C', 'FS', '1C1R', 'GGP', 'AU']);
            assert.match(r.text, /212 cM partagés/); assert.match(r.text, /396 – 1[\s ]?397 cM/); assert.match(r.text, /Très improbable/); assert.match(r.text, /moyenne 229 cM/);
            assert.ok(r.svg); assert.equal(r.bad, '0'); assert.equal(r.ok, '1');
            assert.match(fs.readFileSync(path.join(root, 'assets/js/heritage-dna.js'), 'utf8'), /ext\.lienColle \? ext\.lienColle\.html/);
        });
        await t('⚖ 🌳 deux branches côte à côte (le père et la mère d’abord) ; 🏘 deux villages', async () => {
            await go('comparaison', {comparisonMode: 'branches'});
            await p.waitForSelector('#workspace .i36c-page table', {timeout: 20000});
            let txt = await p.$eval('#workspace .i36c-page', b => b.innerText);
            assert.match(txt, /MAZAUD/); assert.match(txt, /LACOMBE/); assert.match(txt, /Avec une source/); assert.match(txt, /a le plus besoin de travail/); assert.match(txt, /meunier/);
            assert.ok(await p.$('[data-comparison-mode="villages"]'));
            await p.evaluate(() => { window.LCNDA_APP.state.cmp36.villages = [{id: 90, name: 'Valombre'}, {id: 91, name: 'Saint-Lacombe'}]; });
            await p.click('[data-comparison-mode="villages"]'); await p.waitForSelector('#workspace .i36c-page[data-i36c="villages"] table', {timeout: 20000});
            txt = await p.$eval('#workspace .i36c-page', b => b.innerText);
            assert.match(txt, /Valombre/); assert.match(txt, /Saint-Lacombe/); assert.match(txt, /Registres que tu as vus/); assert.match(txt, /1879/);
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            const check = async what => { const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = [];
                if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                document.querySelectorAll('#workspace .i36h-page *, #workspace .i36f-page *, #workspace .i36c-page *, #workspace .i36-w *, #workspace [data-i36-blank] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('.i36h-hist') && getComputedStyle(el).position !== 'fixed') out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); });
                return out.slice(0, 4); }); if (o.length) bad.push(`${what} : ${o.join(', ')}`); };
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                await go('comparaison', {comparisonMode: 'villages'}); await p.waitForSelector('#workspace .i36c-page table', {timeout: 20000}); await check(theme + ' villages');
                await go('recherche', {researchKind: 'famille_prenoms'}); await p.waitForSelector('#workspace [data-i36f-form]'); await p.click('#workspace [data-i36f-form] button[type=submit]'); await p.waitForSelector('#workspace .i36f-row'); await check(theme + ' familles');
                await go('donnees'); await p.evaluate(() => window.LCNDA_EXT.donneesOnglet.open('data_hasard_i36')); await p.waitForSelector('#workspace .i36h-row', {timeout: 15000}); await check(theme + ' hasard');
                for (const k of ['i36_oubliees', 'i36_fermetures', 'i36_ce_jour']) { await widget(k); await check(theme + ' ' + k); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepEqual(bad, []);
        });
        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.i36a && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                for (const k of ['i36_ce_jour', 'i36_oubliees', 'i36_fermetures']) { const txt = await widget(k); assert.match(txt, /Pas en consultation/, k); }
                assert.deepEqual((await api('i36a_this_day')).years, []); assert.deepEqual((await api('i36a_sample', {theme: 'births'})).items, []);
                await go('recherche', {researchKind: 'famille_prenoms'}); await p.waitForSelector('#workspace [data-i36f-form]', {timeout: 15000});
                await p.fill('#workspace [data-i36f-form] [name=names]', 'Léa, Hortense'); await p.click('#workspace [data-i36f-form] button[type=submit]'); await sleep(1500);
                assert.doesNotMatch(await p.$eval('#workspace .i36f-page', b => b.innerText.replace(/Léa, Hortense/, '')), LEAK);
                const fam = await api('i36a_family_names', {names: 'Léa, Hortense'}); assert.deepEqual(fam.items, [], 'la famille d’une vivante écartée');
                await go('donnees'); assert.equal(await p.$('[data-side-value="data_hasard_i36"]'), null, 'pas de 🎲 en consultation');
                await go('comparaison', {comparisonMode: 'branches'}); await p.waitForSelector('#workspace .i36c-page', {timeout: 20000}); await sleep(1500);
                assert.doesNotMatch(await p.$eval('#workspace .i36c-page', b => b.innerText), LEAK);
                await openPerson(2001); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); await sleep(800); assert.ok(await p.$('#workspace [data-i36-blank]'), 'le bloc se lit'); assert.equal(await p.$('#workspace [data-i36-blank-piste]'), null, 'pas de « ＋ Ajouter une piste »');
                const w = await p.evaluate(() => window.LCNDA_APP.api('i36a_chapter_save', {}, {method: 'POST', body: {person_id: 2001, title: 'x', from_text: '1900'}}).then(() => 'écrit', e => e.message));
                assert.notEqual(w, 'écrit', 'le serveur refuse');
                p.off('request', on); assert.deepEqual(posted.filter(u => !/i36a_chapter_save/.test(u)), []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.i36a && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });
        await t('toutes les phrases sont traduites dans les 7 langues', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`;
            for (const f of ['assets/js/heritage-idees36-a.js', 'assets/js/heritage-idees36-a2.js']) { const src = fs.readFileSync(path.join(root, f), 'utf8');
                for (const m of src.matchAll(new RegExp(`\\bT\\(${S}`, 'g'))) { const s = m[1].replace(/\\'/g, "'"); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 100, 'toutes les phrases sont lues : ' + keys.size);
        });
        // les vignettes Wikimedia Commons : le bloc 🧀 terroir d'un lieu de la fiche (un autre module, pas ce lot) ; les tuiles de carte
        await t('aucune requête au-dehors', () => assert.deepEqual(outside.filter(u => !/tile\.openstreetmap|(commons|thumb|upload)\.wikimedia\.org/.test(u)), []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} 36 idées, lot a : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
