#!/usr/bin/env node
/* 🧩 Douze widgets de plus (heritage-widgets-nouveaux2.js, lib/widgets_nouveaux2.php) :   node tests/test-widgets-nouveaux2.js
 * Base : tests/prendre-depuis-seed.js + une petite famille inventée (MAZAUD, LACOMBE, DURAND) autour d'une personne de départ,
 * un cousin germain (Jules DURAND), une vivante (Léa DURAND), une fiche confidentielle (Hortense VALOMBRE) ; une tombe, une signature,
 * une lettre, une maison, une église, une œuvre, deux livres.
 *  1. sur une base sans tout cela : chaque widget dit clairement qu'il est vide, et aucune lecture (GET) ne crée de table ;
 *  2. chacun des 12 widgets ajouté au tableau de bord se dessine avec ses données ; ↻ et ✎ se gardent ;
 *  3. le serveur : jamais la fiche confidentielle ;
 *  4. 390 px, clair et sombre : rien ne déborde ;
 *  5. consultation : ni vivante ni confidentielle, ni liste de lecture, ni lettre du mois ; aucun POST ;
 *  6. aucune erreur, aucune requête au-dehors. */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const TYPES = ['wn2_village', 'wn2_signature', 'wn2_lettre', 'wn2_maison', 'wn2_edifice', 'wn2_metier', 'wn2_oeuvre', 'wn2_cousin', 'wn2_histoire', 'wn2_mois', 'wn2_sepultures', 'wn2_lire'];
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inDays = n => iso(new Date(Date.now() + n * 864e5));

(async () => {
    const B = await start({viewport: {width: 1440, height: 900}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('pageerror', e => console.log('  (erreur de page : ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ') + ')'));
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/tile\.openstreetmap\.org/.test(u)) outside.push(u); }); // (les tuiles : la carte du tableau de bord de départ, pas ces widgets)
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', ANN: '1950' + inDays(5).slice(4)}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const tables = () => runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
    const api = (w, q = {}) => p.evaluate(([a, b]) => window.LCNDA_APP.api('widgets_nouveaux2', {w: a, ...b}), [w, q]);
    /** un widget seul dans #workspace, attendu jusqu'à la fin du chargement : son texte */
    const one = (k, cfg = {}) => p.evaluate(async ([k, cfg]) => { const E = window.LCNDA_EXT.dashboard, ws = document.getElementById('workspace');
        ws.innerHTML = `<div class="card-grid dashboard-grid">${E[k].render('01', {id: 'x-' + k, type: k, limit: 6, config: cfg}, 'span-6')}</div>`;
        await new Promise(r => setTimeout(r, 50)); for (let i = 0; i < 100 && ws.querySelector('.ui-skeleton'); i++) await new Promise(r => setTimeout(r, 100));
        return ws.innerText; }, [k, cfg]);
    try {
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux2 && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});

        await t('les 12 widgets sont au catalogue, avec leur famille et leur « i »', async () => {
            const r = await p.evaluate(types => { const A = window.LCNDA_APP, F = window.LCNDA_EXT.widgetFamilies || {};
                return types.map(k => [k, !!A.defaultDashboardBlocks.find(x => x[0] === k), F[k] || '', !!A.dashboardWidgetInfo[k], !!window.LCNDA_EXT.dashboard[k]]); }, TYPES);
            for (const [k, cat, fam, info, ren] of r) { assert.ok(cat && info && ren, k); assert.match(fam, /^(family|dates|places|media|treasures|animals|check|tools)$/, k); }
        });
        await t('base sans ces données : une phrase claire, et aucune lecture ne crée de table', async () => {
            const before = tables();
            for (const w of ['signature', 'lettre', 'maison', 'edifice', 'oeuvre', 'cousin', 'vivaient', 'sepultures', 'lire']) await api(w, {year: 1850});
            const out = {}; for (const k of ['wn2_signature', 'wn2_maison', 'wn2_edifice', 'wn2_oeuvre', 'wn2_lire', 'wn2_lettre']) out[k] = await one(k);
            assert.equal(tables(), before, 'une lecture a créé une table');
            assert.match(out.wn2_signature, /Aucune signature relevée[\s\S]*Identifier une signature/);
            assert.match(out.wn2_maison, /Aucune maison de famille/); assert.match(out.wn2_edifice, /Aucune fiche d’édifice/);
            assert.match(out.wn2_oeuvre, /Aucune création notée/); assert.match(out.wn2_lire, /Aucun livre/); assert.match(out.wn2_lettre, /Aucune lettre de famille/);
            const bad = await p.evaluate(() => window.LCNDA_APP.api('widgets_nouveaux2', {w: 'rien'}).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
        });

        runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/houses.php'; require_once 'lib/edifices.php'; require_once 'lib/art_engine.php'; require_once 'lib/periodicals.php'; require_once 'lib/plus_famille.php';
            $p = db(); houses_ensure($p); ed_tables($p); art_ensure($p); periodicals_ensure($p); pfam_schema($p);
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='person' LIMIT 1")->fetchColumn();
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start,occupation) VALUES(?,?,?,?,?,?,?,?)");
            foreach ([[3001,'Pierre','MAZAUD','male','deceased',0,0,''],[3002,'Marguerite','LACOMBE','female','deceased',0,0,''],[3003,'Jean','MAZAUD','male','deceased',0,0,''],[3004,'Marie','MAZAUD','female','deceased',0,0,''],
                [3005,'Rose','LACOMBE','female','deceased',0,0,''],[3006,'Antoine','DURAND','male','deceased',0,0,''],[3010,'Paul','MAZAUD','male','deceased',0,1,''],
                [3011,'Jules','DURAND','male','deceased',0,0,'tisserand'],[3012,'Léa','DURAND','female','living',0,0,''],[3014,'Hortense','VALOMBRE','female','deceased',1,0,'']] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,1)");
            $B = $t('BIRT'); $D = $t('DEAT');
            foreach ([[3001,1820,1890],[3002,1825,1895],[3003,1850,1920],[3004,1852,1925],[3010,1880,1950],[3011,1878,null],[3012,1990,null],[3014,1880,1951]] as [$id, $b, $d]) {
                $ev->execute([$id, $B, (string) $b, $b, "$b-03-01"]); if ($d) { $ev->execute([$id, $D, (string) $d, $d, "$d-05-01"]); } }
            $ann = getenv('ANN'); $ev->execute([3011, $D, $ann, 1950, $ann]); $ev->execute([3014, $D, '1951' . substr($ann, 4), 1951, '1951' . substr($ann, 4)]);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            $fam->execute([901, 3001, 3002]); $ch->execute([901, 3003, 0]); $ch->execute([901, 3004, 1]);
            $fam->execute([902, 3003, 3005]); $ch->execute([902, 3010, 0]);
            $fam->execute([903, 3006, 3004]); $ch->execute([903, 3011, 0]); $ch->execute([903, 3012, 1]); $ch->execute([903, 3014, 2]);
            // 🪦 une tombe pour Jules (anniversaire de décès dans 5 jours), une pour la confidentielle
            $p->exec("INSERT INTO graves(id,cemetery_name,city,plan_ref) VALUES(71,'Cimetière du bourg','Treignac','Carré B'),(72,'Cimetière de Valombre','Auch','')");
            $p->exec('INSERT INTO grave_persons(grave_id,person_id) VALUES(71,3011),(72,3014)');
            // ✍️ une signature de Jules, une de la confidentielle
            $p->prepare("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(2,3011,10,70,30,8,'signature'),(3,3014,10,70,30,8,'signature')")->execute();
            $p->exec("UPDATE media SET media_type='image', document_title='Mariage de Jules DURAND' WHERE id=2");
            // 💌 une lettre de Jules à son cousin Paul
            $p->exec("INSERT INTO media(id,title,media_type,filename,date_text,correspondence_type,correspondent_name,transcription) VALUES(950,'Lettre du front','document','lettre950.pdf','1916','lettre','Paul MAZAUD','Mon cher cousin, je t’écris depuis la Somme.')");
            $p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(950,'person',3011)");
            // 🏠 une maison, ⛪ une église et ses actes, 🎨 une œuvre, 📚 deux livres (un lu)
            $p->prepare("INSERT INTO houses(id,name,place_text,period,data_json) VALUES(5,'La maison du Moulin','Treignac','1880-1950',?)")->execute([json_encode(['floors' => [['rooms' => [['name' => 'Salle'], ['name' => 'Chambre']]]], 'meta' => ['people' => [['id' => 3011, 'label' => 'Jules DURAND'], ['id' => 3014, 'label' => 'Hortense VALOMBRE']]]])]);
            $p->exec("INSERT INTO sites(id,kind,name,commune,patron_saint) VALUES(8,'eglise','Église Saint-Martin','Treignac','saint Martin')");
            $p->exec("INSERT INTO site_events(event_id,site_id) SELECT id, 8 FROM events WHERE person_id IN (3010,3011) AND event_type_id=$B");
            $p->exec("INSERT INTO items(type_key,person_id,title,year) VALUES('painting',3011,'Le moulin au printemps',1910),('painting',3014,'Valombre en hiver',1930)");
            $p->exec("INSERT INTO periodicals(id,title,family) VALUES(1,'Généalogie limousine','revue')");
            $p->exec("INSERT INTO periodical_issues(periodical_id,number,title,status,family,data_json) VALUES(1,'12','Les meuniers de Treignac','have','revue','{\"priority\":2}'),(1,'13','Déjà lu','have','revue','{\"read\":true}')");
            $p->exec("INSERT INTO family_letters(month,title,number,body_html) VALUES('2026-11','La lettre de novembre',3,'<p>Bonjour à tous, Léa a eu 36 ans.</p>')");
            echo 'ok';`);

        const addAll = async () => {
            await p.evaluate(types => {
                const A = window.LCNDA_APP, s = A.dashboardBlockSettings();
                s.widgets = types.map(k => ({...A.dashboardNewWidget(k), config: k === 'wn2_lettre' ? {kinds: ['corr']} : {}}));
                A.saveDashboardBlockSettings(s);
            }, TYPES);
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
            await p.waitForFunction(n => document.querySelectorAll('#workspace .dashboard-widget .wn2-w').length >= n && ![...document.querySelectorAll('#workspace .wn2-w')].some(b => b.querySelector('.ui-skeleton')), TYPES.length, {timeout: 40000});
            await sleep(400);
        };
        const text = k => p.$eval(`#workspace .wn2-w[data-wn2="${k}"]`, b => b.innerText);

        await t('ajoutés au tableau de bord : chacun se dessine avec la base d’exemple', async () => {
            await addAll();
            assert.match(await text('wn2_village'), /personnes? de la famille/);
            const sig = await text('wn2_signature'); assert.match(sig, /Jules DURAND/); assert.match(sig, /Mariage de Jules DURAND/);
            assert.ok(await p.$('#workspace .wn2-w[data-wn2="wn2_signature"] .wn2-sig img'), 'la signature découpée');
            const let_ = await text('wn2_lettre'); assert.match(let_, /Lettre du front/); assert.match(let_, /Jules DURAND[\s\S]*↔[\s\S]*Paul MAZAUD/); assert.match(let_, /je t’écris depuis la Somme/);
            const mai = await text('wn2_maison'); assert.match(mai, /La maison du Moulin/); assert.match(mai, /2 pièces/); assert.match(mai, /Jules DURAND/);
            const edi = await text('wn2_edifice'); assert.match(edi, /Église Saint-Martin/); assert.match(edi, /2\s+Naissance/i);
            assert.match(await text('wn2_metier'), /personnes? de la famille/);
            const oe = await text('wn2_oeuvre'); assert.match(oe, /Le moulin au printemps/);
            const cou = await text('wn2_cousin'); assert.match(cou, /Jules DURAND|Léa DURAND/); assert.match(cou, /[Cc]ousin(e)? germain(e)? de Paul MAZAUD/);
            const his = await text('wn2_histoire'); assert.match(his, /\d{4}/); assert.match(his, /Le monde autour/);
            const moi = await text('wn2_mois'); assert.match(moi, /Les travaux/);
            const sep = await text('wn2_sepultures'); assert.match(sep, /Cimetière du bourg/); const dans5 = new Date(); dans5.setDate(dans5.getDate() + 5); assert.ok(sep.includes(`Jules DURAND : ${dans5.getFullYear() - 1950} ans de sa mort, dans 5 jours`), sep);
            const li = await text('wn2_lire'); assert.match(li, /Les meuniers de Treignac/); assert.doesNotMatch(li, /Déjà lu/);
            const all = await p.$eval('#workspace', b => b.innerText); assert.doesNotMatch(all, /Hortense|VALOMBRE|Valombre/);
        });
        await t('＋ Choisir un widget : l’aperçu se remplit vraiment (pas un squelette sans fin)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.widgetPicker.open({where: 'dashboard', onPick: () => {}}));
            await p.click('dialog[open] [data-wpk-t="wn2_edifice"]');
            await p.waitForFunction(() => /Église Saint-Martin/.test(document.querySelector('dialog[open] [data-wpk-render]')?.innerText || ''), null, {timeout: 15000});
            assert.equal(await p.$$eval('dialog[open] [data-wpk-render] [id]', l => l.length), 0, 'plus d’identifiant en double');
            await p.evaluate(() => document.querySelector('dialog[open]')?.close());
        });
        await t('↻ : un autre pour aujourd’hui, gardé dans le widget', async () => {
            const before = await text('wn2_cousin');
            await p.click('#workspace .wn2-w[data-wn2="wn2_cousin"] [data-wn2-reroll]');
            await p.waitForFunction(() => { const b = document.querySelector('#workspace .wn2-w[data-wn2="wn2_cousin"]'); return b && !b.querySelector('.ui-skeleton') && b.querySelector('[data-wn2-compare]'); });
            const after = await text('wn2_cousin'); assert.notEqual(after.split('\n')[0], before.split('\n')[0]);
            const cfg = await p.evaluate(() => window.LCNDA_APP.dashboardBlockSettings().widgets.find(w => w.type === 'wn2_cousin').config);
            assert.equal(cfg.skip, 1);
        });
        await t('après ↻, un clic sur la fiche l’ouvre une seule fois (un seul écouteur par boîte)', async () => {
            const n = await p.evaluate(() => { const A = window.LCNDA_APP, old = A.openPersonById; let k = 0; A.openPersonById = () => { k++; };
                try { document.querySelector('#workspace .wn2-w[data-wn2="wn2_cousin"] .wn2-big [data-wn2-person]').click(); } finally { A.openPersonById = old; } return k; });
            assert.equal(n, 1);
        });
        await t('un jour impossible (?day=2026-13-40) : le jour du serveur, pas une erreur', async () => {
            const sep = await api('sepultures', {day: '2026-13-40', days: 400}); assert.ok(Array.isArray(sep.soon), JSON.stringify(sep).slice(0, 200));
            const sig = await api('signature', {day: '2026-02-31'}); assert.ok('item' in sig);
        });
        await t('⚖️ Comparer ouvre le lien entre les deux personnes', async () => {
            await p.click('#workspace .wn2-w[data-wn2="wn2_cousin"] [data-wn2-compare]');
            const st = await p.evaluate(() => ({m: window.LCNDA_APP.state.module || window.LCNDA_APP.state.currentModule, c: window.LCNDA_APP.state.comparison}));
            assert.equal(st.c.left, 3010); assert.ok([3011, 3012].includes(st.c.right));
        });
        await t('✎ les réglages se lisent et se relisent', async () => {
            const r = await p.evaluate(() => { const C = window.LCNDA_EXT.dashboardConfig, out = {};
                for (const [k, cfg] of [['wn2_village', {min: 5}], ['wn2_lettre', {kinds: ['mois']}], ['wn2_cousin', {min: 'issu'}], ['wn2_sepultures', {days: 60}]]) {
                    const d = document.createElement('div'); d.innerHTML = C[k].html({id: 'c-' + k, type: k, config: cfg}); document.body.appendChild(d); out[k] = C[k].read(d); d.remove(); }
                return out; });
            assert.equal(r.wn2_village.min, 5); assert.deepEqual(r.wn2_lettre.kinds, ['mois']); assert.equal(r.wn2_cousin.min, 'issu'); assert.equal(r.wn2_sepultures.days, 60);
        });
        await t('serveur : jamais la fiche confidentielle', async () => {
            const sig = await api('signature'); assert.equal(sig.total, 1);
            const cou = await api('cousin', {min: 'all'}); const seen = new Set();
            for (let k = 0; k < cou.total; k++) seen.add((await api('cousin', {min: 'all', skip: k})).person?.id);
            assert.ok(!seen.has(3014), [...seen].join(',')); assert.ok(seen.has(3011) && seen.has(3012));
            const oe = await api('oeuvre'); assert.equal(oe.total, 1);
            const sep = await api('sepultures', {days: 400}); assert.doesNotMatch(JSON.stringify(sep), /VALOMBRE|Valombre/);
            const mai = await api('maison'); assert.doesNotMatch(JSON.stringify(mai), /VALOMBRE/);
            const viv = await api('vivaient', {year: 1900}); assert.ok(viv.count >= 3, String(viv.count)); assert.doesNotMatch(JSON.stringify(viv), /VALOMBRE/);
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                await addAll();
                const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    document.querySelectorAll('#workspace .wn2-w *').forEach(el => { if (el.closest('.wn2-sig')) return; const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1) out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); });
                if (o.length) bad.push(`${theme} : ${o.join(', ')}`);
                if (theme === 'dark') { const bg = await p.$eval('#workspace .wn2-grave', el => getComputedStyle(el).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'fond sombre'); }
            }
            if (process.env.WN2_SHOT) await p.screenshot({path: process.env.WN2_SHOT, fullPage: true});
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepEqual(bad, []);
        });
        // 🏘 🛠 🏠 ce que seule la vivante (Léa) porte : une commune, un métier écrit sur sa fiche, une maison
        runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $B = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' AND scope='person' LIMIT 1")->fetchColumn();
            $p->exec("INSERT INTO places(id,name,county) VALUES(9901,'Hameau-des-Vivants','Creuse')");
            $p->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',3012,$B,'1991',1991,'1991-01-01',9901)");
            $p->exec("UPDATE persons SET occupation='zorglubeur de comètes' WHERE id=3012");
            $p->prepare("INSERT INTO houses(id,name,place_text,period,data_json) VALUES(6,'Maison du Hameau','Hameau-des-Vivants','2000',?)")->execute([json_encode(['meta' => ['people' => [['id' => 3012, 'label' => 'L. D.']]]])]);
            echo 'ok';`);
        await t('🏘 🛠 🏠 le propriétaire voit tout (commune, métier, maison de la vivante)', async () => {
            const vil = await api('village'); assert.ok(vil.villages.some(v => v.name === 'Hameau-des-Vivants'));
            const met = await api('metier'); assert.ok(met.trades.some(x => /zorglubeur/i.test(x.name)));
            assert.equal((await api('maison')).total, 2);
        });
        await t('consultation : ni vivante ni confidentielle, ni liste de lecture, ni lettre du mois', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux2 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                const out = {}; for (const k of TYPES) out[k] = await one(k, k === 'wn2_sepultures' ? {days: 30} : {});
                for (const k of TYPES) assert.doesNotMatch(out[k], /Léa|Hortense|VALOMBRE/, k);
                assert.match(out.wn2_lire, /Pas en consultation/);
                // 🏘 🛠 🏠 comptés sans les personnes cachées : ni la commune, ni le métier, ni la maison que seule la vivante porte
                const vil = await api('village'); assert.ok(vil.villages.length > 0); assert.ok(!vil.villages.some(v => v.name === 'Hameau-des-Vivants'), 'la commune de la vivante');
                const met = await api('metier'); assert.ok(!met.trades.some(x => /zorglubeur/i.test(x.name)), 'le métier de la vivante');
                const tis = met.trades.find(x => /tisserand/i.test(x.name)); assert.ok(tis && tis.people >= 1, 'Jules le tisserand reste');
                const mai = await api('maison'); assert.equal(mai.total, 1, 'la maison de la vivante');
                for (let k = 0; k < 3; k++) assert.notEqual((await api('maison', {skip: k})).house?.name, 'Maison du Hameau');
                assert.equal((await api('lire')).items.length, 0);
                const lettres = await api('lettre', {kinds: 'mois'}); assert.equal(lettres.letter, null);
                const cou = await api('cousin', {min: 'all'}); const seen = new Set();
                for (let k = 0; k < cou.total; k++) seen.add((await api('cousin', {min: 'all', skip: k})).person?.id);
                assert.ok(!seen.has(3012) && !seen.has(3014), [...seen].join(','));
                p.off('request', on); assert.deepEqual(posted, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
            }
        });
        await t('aucune erreur, aucune requête au-dehors', async () => {
            assert.deepEqual(errors, []); assert.deepEqual(outside, []);
        });
    } catch (e) { fails++; console.log('✗ préparation\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); }
    finally { await B.stop(); }
    console.log(`\n${count} essais réussis, ${fails} en échec`);
    process.exit(fails ? 1 : 0);
})();
