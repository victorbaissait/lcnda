#!/usr/bin/env node
/* ✨ Trésors ↔ 📋 Listes (lot 32 : assets/js/heritage-tresors-listes-liens.js, lib/tresors_listes.php) :   node tests/test-tresors-listes-liens.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD vivante, Hortense VALOMBRE confidentielle).
 *  1. les paires connues ici (même chose / proche / partiel / données) ; le bandeau du trésor et celui de la liste, dans les deux sens, repliables ▴ ;
 *  2. 📒 le carnet du généalogiste = 📋 le Journal des recherches : une page écrite d'un côté se voit de l'autre, « sans fiche » permis ;
 *     deux versions → « Ta version / L'autre version / Garder les deux » ; supprimer puis ↶ Annuler ;
 *  3. « 📋 Mettre dans la liste ? » : un remède gardé dans les Trésors passe dans la Mémoire familiale, ligne par ligne, ↶ Annuler le remet ;
 *     un nouveau remède va directement dans la Mémoire familiale ; 🏛️ le carnet de visite aux archives écrit dans le planificateur ;
 *  4. 🧹 « En service » ouvre bien les Recensements ; 🪦 la nouvelle liste Sépultures ;
 *  5. consultation : lecture seule des deux côtés, aucune liste privée proposée, rien n'est envoyé ; 390 px ; aucune erreur. */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/tresors.php'; $p = db();
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[2001,'Pierre','LACOMBE','male','deceased',0,0],[2010,'Léa','MAZAUD','female','living',0,0],[2014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $p->prepare('INSERT INTO research_journal(person_id,title,body) VALUES(?,?,?)')->execute([2010, 'Note sur Léa', 'rien']);
            tresors_ensure($p);
            $p->prepare("INSERT INTO tresor_items(kind, person_id, title, body, data_json) VALUES('remedy', 2001, 'Tisane de thym', 'Faire infuser', ?)")->execute([json_encode(['forwhat' => 'la toux', 'ingredients' => 'thym'])]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresorLinks && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L32, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-liens'); });
        const api = (a, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const post = (a, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [a, body]);
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const list = async type => { await p.evaluate(ty => { const A = window.LCNDA_APP; A.state.listType = ty; A.setModule('listes'); }, type); await p.waitForSelector('#workspace .page-header', {timeout: 20000}); await sleep(1200); };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(1000); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les paires : même chose, proche, partiel et données, toutes vers des listes et des trésors qui existent', async () => {
            const c = await p.evaluate(() => { const L = window.LCNDA_EXT.tresorLinks.live(), n = {m: 0, p: 0, x: 0, d: 0}; L.forEach(x => { n[x[2]]++; }); return {n, total: window.LCNDA_EXT.tresorLinks.PAIRS.length, live: L.length}; });
            console.log('   paires connues ici :', JSON.stringify(c));
            assert.ok(c.n.m >= 30, 'au moins 30 « même chose »'); assert.ok(c.n.p >= 25, 'les « proche »'); assert.ok(c.n.x >= 10, 'les « partiel »');
        });
        await t('le bandeau du trésor → la liste ; le bandeau de la liste → le trésor ; repliable ▴ (gardé)', async () => {
            await open('recettes'); const band = await p.$('[data-tr-page] > [data-tl-band]'); assert.ok(band, 'le bandeau au-dessus de la page');
            assert.match(await band.innerText(), /Même chose que la liste.*Mémoire familiale/s);
            await p.click('[data-tr-page] [data-tl-list="family_memories"]'); await p.waitForSelector('#workspace [data-tl-lband="family_memories"]', {timeout: 15000});
            const txt = await p.$eval('#workspace [data-tl-lband]', e => e.textContent); assert.match(txt, /Aussi dans les Trésors/); assert.match(txt, /livre de recettes/); assert.match(txt, /remèdes/);
            const box = await p.$eval('#workspace [data-tl-lband]', e => { const h = e.previousElementSibling; return h && h.classList.contains('page-header'); }); assert.ok(box, 'juste sous l’en-tête de la liste');
            await p.click('#workspace [data-tl-lband] [data-tl-tr="recettes"]'); await p.waitForSelector('[data-tr-page="recettes"]', {timeout: 15000}); await sleep(700);
            await p.click('[data-tr-page] [data-tl-fold]'); await sleep(200);
            assert.ok(await p.$('[data-tr-page] [data-tl-band].is-folded'), 'replié'); assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-liens') || ''), /"fold":true/);
            await p.click('[data-tr-page] [data-tl-fold]'); await sleep(200); assert.equal(await p.$('[data-tr-page] [data-tl-band].is-folded'), null);
            await open('blind-test').catch(() => {}); // une paire « données » (si le jeu de données existe dans cette base)
            const d = await p.evaluate(() => window.LCNDA_EXT.tresorLinks.live().filter(x => x[2] === 'd').length);
            if (d) { const k = await p.evaluate(() => window.LCNDA_EXT.tresorLinks.live().find(x => x[2] === 'd')[0]); await open(k); assert.match(await p.$eval('[data-tr-page] [data-tl-band]', e => e.textContent), /Voir les données/); }
        });
        await t('🧹 « En service » ouvre les Recensements (et plus le recensement des animaux)', async () => {
            const ty = await p.evaluate(() => { const A = window.LCNDA_APP, set = A.setModule; let got = null; A.setModule = () => { got = A.state.listType; }; try { window.LCNDA_EXT.tresorRelated['en-service'][0][1](); } finally { A.setModule = set; } return got; });
            assert.equal(ty, 'census');
        });
        await t('📒 carnet ↔ 📋 Journal des recherches : écrit d’un côté, vu de l’autre ; « sans fiche » ; deux versions ; ↶', async () => {
            await open('carnet-genealogiste'); await p.fill('[data-cg-form] [name=title]', 'Cadastre de Naves'); await p.fill('[data-cg-form] [name=next_step]', 'Voir la matrice'); await p.click('[data-cg-form] [data-cg-save]'); await sleep(1200);
            let j = await api('research_journal', {with_notes: 1}); const row = j.rows.find(r => r.kind === 'note' && r.title === 'Cadastre de Naves'); assert.ok(row, 'dans le journal (sans fiche)');
            await list('research_journal'); await p.waitForFunction(() => /Cadastre de Naves/.test(document.querySelector('#workspace').textContent), null, {timeout: 15000});
            assert.match(await p.$eval('#workspace [data-tl-lband]', e => e.textContent), /carnet du généalogiste/);
            // l'autre sens : une note écrite sur la fiche (Journal de la personne) se voit dans le carnet
            const n = await post('save_research_note', {person_id: 2001, title: 'Recensement de 1872', body: 'Feuille 12', result: '', next_step: ''});
            await open('carnet-genealogiste'); assert.match(await p.$eval('[data-tr-page] [data-tr-body]', e => e.textContent), /Recensement de 1872/);
            // deux versions
            const nid = Number(n.id || n.result?.id); await p.click(`[data-cg="${nid}"] [data-cg-edit]`); await p.fill('[data-cg-form] [name=result]', 'Trouvé la famille');
            await sleep(1100); await post('save_research_note', {id: nid, person_id: 2001, title: 'Recensement de 1872', body: 'Feuille 12 et 13', result: '', next_step: ''});
            await p.click('[data-cg-form] [data-cg-save]'); await p.waitForSelector('dialog[open] [data-tl-pick="mine"]', {timeout: 10000});
            assert.match(await p.$eval('dialog[open]', e => e.textContent), /Ta version.*L’autre version.*Garder les deux/s);
            await p.click('dialog[open] [data-tl-pick="mine"]'); await sleep(1200);
            j = await api('tresor_listes', {op: 'notes'}); assert.equal(j.rows.find(r => r.id === nid).result, 'Trouvé la famille', 'ta version gardée');
            // supprimer puis ↶
            await p.click(`[data-cg="${row.id}"] [data-cg-del]`); await sleep(1000);
            j = await api('tresor_listes', {op: 'notes'}); assert.ok(!j.rows.some(r => r.id === row.id), 'supprimée des deux côtés');
            await undo(); j = await api('tresor_listes', {op: 'notes'}); assert.ok(j.rows.some(r => r.id === row.id), '↶ la remet');
        });
        await t('« 📋 Mettre dans la liste ? » : le remède passe dans la Mémoire familiale, ligne par ligne, et ↶ le remet', async () => {
            await open('remedes'); await p.waitForSelector('[data-tr-page] [data-tl-move]', {timeout: 10000});
            await p.click('[data-tr-page] [data-tl-move]'); await p.waitForSelector('dialog[open] [data-tl-prev] li', {timeout: 10000});
            assert.match(await p.$eval('dialog[open]', e => e.textContent), /Rien n’est effacé.*Tisane de thym/s);
            await p.click('dialog[open] button[type=submit]'); await sleep(1500);
            let m = await api('tresor_memories', {kind: 'remedy'}); assert.ok(m.items.some(x => x.title === 'Tisane de thym'), 'dans la Mémoire familiale');
            assert.equal((await p.$$eval('[data-tr-page] [data-rem]', l => l.filter(x => /Tisane de thym/.test(x.textContent)).length)), 1, 'une seule fois dans le trésor');
            await list('family_memories'); assert.match(await p.$eval('#workspace', e => e.textContent), /Tisane de thym/);
            await undo(); m = await api('tresor_memories', {kind: 'remedy'}); assert.ok(!m.items.some(x => x.title === 'Tisane de thym'), '↶ la retire de la liste');
            await open('remedes'); assert.ok(await p.$('[data-tr-page] [data-tl-move]'), 'de nouveau à mettre dans la liste');
            // un nouveau remède va directement dans la Mémoire familiale ; supprimé puis ↶
            await p.evaluate(() => window.LCNDA_EXT.tresors.T.save({kind: 'remedy', title: 'Miel et citron', body: 'Chaud', person_id: 2001, data: {forwhat: 'le rhume'}}));
            m = await api('tresor_memories', {kind: 'remedy'}); const it = m.items.find(x => x.title === 'Miel et citron'); assert.ok(it, 'dans la Mémoire familiale');
            const ids = await p.evaluate(() => window.LCNDA_EXT.tresors.T.items('remedy').then(l => l.map(x => [x.id, x.title])));
            assert.ok(ids.some(([id, ti]) => ti === 'Miel et citron' && id < 0), 'vu par le trésor');
            await p.evaluate(id => window.LCNDA_EXT.tresors.T.removeUndo(id, {label: 'Miel et citron'}), -it.mid); await sleep(600);
            assert.ok(!(await api('tresor_memories', {kind: 'remedy'})).items.some(x => x.title === 'Miel et citron'));
            await undo(); assert.ok((await api('tresor_memories', {kind: 'remedy'})).items.some(x => x.title === 'Miel et citron'), '↶');
        });
        await t('🏛️ le carnet de visite aux archives écrit dans le planificateur de visite (la liste est la source)', async () => {
            const r = await p.evaluate(async () => { const m = {cote: '4 E 12', vu: true}; await window.LCNDA_EXT.tresorLinks.archives.put(m, {key: '2001:birth::', title: 'Acte de naissance · Pierre LACOMBE', place: 'Naves', depot: 'Archives de la Corrèze'});
                const back = await window.LCNDA_EXT.tresorLinks.archives.load({items: {}}); return {id: m._id, back: back.items['2001:birth::']}; });
            assert.ok(r.id, 'une ligne dans le planificateur'); assert.equal(r.back.cote, '4 E 12'); assert.equal(r.back.vu, true);
            const plans = (await api('archive_visit_plans')).plans; assert.ok(plans.some(pl => pl.archive_center === 'Archives de la Corrèze' && pl.items.some(i => i.archive_reference === '4 E 12')));
            await list('archive_visits'); assert.match(await p.$eval('#workspace [data-tl-lband]', e => e.textContent), /carnet de visite aux archives/);
        });
        await t('🪦 la nouvelle liste Sépultures, avec son lien vers le carnet de visite au cimetière', async () => {
            await list('sepultures'); assert.match(await p.$eval('#workspace .page-header', e => e.textContent), /Sépultures/);
            assert.match(await p.$eval('#workspace [data-tl-lband]', e => e.textContent), /carnet de visite au cimetière/);
            assert.ok(await p.evaluate(() => window.LCNDA_APP.defaultListTypes.some(x => x[0] === 'sepultures')));
        });
        await t('390 px, clair et sombre : les bandeaux ne débordent pas', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) { await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const go of [() => open('recettes'), () => list('family_memories'), () => open('carnet-genealogiste')]) { await go();
                    const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = []; if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth}`);
                        document.querySelectorAll('.h-tl-band').forEach(b => { const r = b.getBoundingClientRect(); if (r.right > w + 1) out.push(`bandeau ${Math.round(r.right)}`); }); return out; });
                    if (o.length) bad.push(`${theme} : ${o.join(', ')}`); } }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });
        await t('consultation : bandeaux en lecture seule, pas de liste privée, pas de « Mettre dans la liste », rien n’est envoyé', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.tresorLinks && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts();
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.tresorLinks.live().filter(x => ['cousinades', 'living_contacts', 'health_family', 'help_requests'].includes(x[1])).length), 0);
                await open('remedes'); assert.equal(await p.$('[data-tl-move]'), null); assert.ok(await p.$('[data-tr-page] [data-tl-band]'), 'le bandeau reste');
                await open('carnet-genealogiste'); assert.doesNotMatch(await p.$eval('[data-tr-page]', e => e.innerText), /Léa|Hortense|VALOMBRE/);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.tresorLinks && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors ↔ listes : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
