#!/usr/bin/env node
/* ✨ Trésors — lot 27, 2e moitié (assets/js/heritage-tresors-lot27c.js, -lot27d.js, lib/tresors_lot27b.php) :   node tests/test-tresors-lot27b.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE) ; une source avec son lien, deux objets de
 * famille avec photo, deux sépultures (dont une de Léa seule : jamais montrée), une inhumation, des causes de décès et la santé montrée.
 *  1. les 12 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. ce que chacun montre : le texte dans le code QR (sans lien), le CV (métier, compétence, source), l'interview (faits sourcés ↗,
 *     passages imaginés en italique et annoncés), la minute (3 versions, chrono), l'affiche (contact jamais gardé), la lettre ;
 *  4. 🧶 savoir-faire et 🪦 cimetière : gardés dans la base, ↶ Annuler ; un vivant n'est pas nommé à l'impression ;
 *  5. 🩺 santé (disparus seulement), 🕰 qui était là, 🔍 objets mystère, 🏃 relais ;
 *  6. réglages gardés (genealogie-tresors-lot27, dans la liste des réglages) ; 7. 390 px, clair et sombre ;
 *  8. consultation : lecture seule, rien n'est envoyé, ni santé, ni visites ; 9. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'qr-objets': 'creer', 'cv-ancetre': 'creer', 'interview-imaginaire': 'memoire', 'famille-minute': 'memoire', 'avez-vous-connu': 'creer', 'lettre-cousin': 'creer',
    'savoir-faire': 'memoire', 'carnet-cimetiere': 'lieux', 'sante-ancetres': 'decouvrir', 'qui-etait-la': 'decouvrir', 'objets-mystere': 'jouer', 'relais-generations': 'jouer'};
const KEYS = Object.keys(GROUPS);
const LEAK = /\bLéa\b|Hortense|\b1993\b|diabète/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/tresors.php'; require_once 'lib/sante.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $has = fn($tb) => (bool) $p->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$tb'")->fetchColumn();
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR'); $R = $t('RESI'); $U = $t('BURI');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-01-01',1,'2015-01-01']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $ev->execute(['person', 1001, null, $O, '1890', 1890, '1890-01-01', 2, '', 'meunier', '']);
            $ev->execute(['person', 1006, null, $O, '1860', 1860, '1860-01-01', 2, '', 'cultivateur', '']);
            $ev->execute(['person', 1001, null, $R, '1895', 1895, '1895-01-01', 1, '', '', '']);
            $ev->execute(['person', 1003, null, $U, '1970', 1970, '1970-03-05', 1, '', 'Cimetière du bourg', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 503, $M, '12 mai 1862', 1862, '1862-05-12', 6, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            // 📎 une source avec son lien sur la naissance de Jean, une autre sur le métier de Pierre
            $p->exec("INSERT INTO sources(id,title,url) VALUES(7001,'Registre des naissances de Treignac 1890','https://archives.example.org/treignac-1890'),(7002,'Recensement de Treignac 1891','')");
            $p->exec("UPDATE events SET source_id=7001 WHERE person_id=1000 AND event_type_id=$B");
            $p->exec("UPDATE events SET source_id=7002 WHERE person_id=1001 AND event_type_id=$O");
            // 🩺 des causes de décès et la santé montrée (Hortense, confidentielle : jamais)
            if ((bool) $p->query("SELECT 1 FROM pragma_table_info('events') WHERE name='cause'")->fetchColumn()) { $p->exec("UPDATE events SET cause='phtisie' WHERE person_id=1001 AND event_type_id=$D"); $p->exec("UPDATE events SET cause='diabète' WHERE person_id=1014 AND event_type_id=$D"); }
            $p->exec("INSERT OR REPLACE INTO app_settings(key,value) VALUES('genealogie-sante','{\"show\":true}')");
            sante_ensure($p); $p->exec("INSERT INTO health_records(person_id,kind,label,year) VALUES(1002,'maladie','rhumatismes',1930),(1014,'maladie','diabète',2000)");
            // 🏺 deux objets avec photo ; l'horloge est passée d'Antoine LACOMBE à Pierre MAZAUD
            $p->exec("INSERT INTO family_objects(id,title,kind,description,holder_person_id) VALUES(77,'Horloge comtoise','meuble','La grande horloge de la cuisine, remontée chaque dimanche.',NULL),(78,'Moulin à café','ustensile','Le moulin de Marie.',1002),(79,'Médaille de baptême','bijou','',1010)");
            $p->exec("INSERT INTO family_object_transfers(object_id,from_person_id,to_person_id,year) VALUES(77,1008,1001,1880)");
            $md = $p->prepare("INSERT INTO media(id,title,media_type,filename,thumbnail) VALUES(?,?,'image',?,?)"); foreach ([[902,'Horloge','img003.png'],[903,'Moulin','img004.png'],[904,'Médaille','img005.png']] as [$i, $ti, $fn]) { $md->execute([$i, $ti, $fn, $fn]); }
            $p->exec("INSERT INTO family_collection_media(collection_type,collection_id,media_id,position) VALUES('family_object',77,902,0),('family_object',78,903,0),('family_object',79,904,0)");
            // 🪦 deux sépultures : celle de Pierre et Marie, et celle de Léa seule (jamais montrée)
            $p->exec("INSERT INTO graves(id,cemetery_name,city,plan_ref,condition_state) VALUES(1,'Cimetière de Treignac','Treignac','Carré B, n° 12','bon'),(2,'Cimetière neuf','Tulle','Allée 3','moyen')");
            $p->exec("INSERT INTO grave_persons(grave_id,person_id,position) VALUES(1,1001,0),(1,1002,1),(2,1010,0)");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L27b && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot27'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(800); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const body = () => p.$eval('[data-tr-page]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '));
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const download = async (label, re) => { const dl = p.waitForEvent('download', {timeout: 15000}); await p.click('[data-tr-page] .page-header [data-tr-export]'); await p.click(`.ui-actmenu-i:has-text("${label}")`); const d = await dl;
            assert.match(d.suggestedFilename(), re); const f = await d.path(); return fs.readFileSync(f); };
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(800); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(500); };

        await t('les 12 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await allText();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { if (k === 'savoir-faire') continue; const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('▦ 📄 🎙 : le texte dans le code QR, le CV, l’interview sourcée et ses passages imaginés', async () => {
            await open('qr-objets'); let b = await body();
            assert.match(b, /Horloge comtoise \(meuble\)[\s\S]*remontée chaque dimanche[\s\S]*1880 : Antoine LACOMBE → Pierre MAZAUD/); assert.doesNotMatch(await p.$eval('[data-qr-list]', e => e.textContent), /https?:\/\//, 'aucun lien dans les codes');
            const ok = await p.evaluate(() => { const txt = document.querySelector('[data-qr-text]').textContent, q = window.LCNDA_EXT.qr.encode(txt); return q.size > 20 && document.querySelectorAll('[data-l21-page] path[shape-rendering]').length > 0; });
            assert.ok(ok, 'le code est dessiné');
            await p.selectOption('[data-l21-form] [name=obj]', '78'); await p.fill('[data-l21-form] [name=txt]', 'Le moulin de Marie LACOMBE, 1900.'); await sleep(700);
            assert.match(await p.$eval('[data-qr-text]', e => e.textContent), /^Le moulin de Marie LACOMBE, 1900\.$/);
            const txt = String(await download('textes', /etiquettes-qr\.txt/)); assert.match(txt, /Le moulin de Marie/);
            await open('cv-ancetre'); await p.selectOption('[data-l21-form] [name=who]', '1001'); await sleep(900); b = await body();
            assert.match(b, /meunier/); assert.match(b, /mouture du grain/); assert.match(b, /Recensement de Treignac 1891/); assert.ok(await p.$('[data-cv-sum]'));
            for (const v of ['moderne', 'ancien', 'classique']) { await seg('tpl', v); assert.match(await body(), /meunier/, v); }
            await open('interview-imaginaire'); await p.selectOption('[data-l21-form] [name=who]', '1000'); await sleep(900);
            b = await p.$eval('[data-iv]', e => e.textContent); assert.match(b, /Je suis né le 12 mars 1890/); assert.match(b, /Pierre MAZAUD et Marie LACOMBE/);
            assert.ok(await p.$('[data-iv] a[href="https://archives.example.org/treignac-1890"]'), 'la source ↗');
            assert.ok(await p.$('[data-iv-inv="1"] .h-l27b-inv'), 'un passage imaginé en italique'); assert.match(await p.$eval('[data-iv-inv="1"]', e => e.textContent), /imaginé/);
            assert.equal(await p.$eval('[data-iv-inv="1"] .h-l27b-inv', e => getComputedStyle(e).fontStyle), 'italic');
            const r = await preview(); assert.match(r.text, /\[imaginé\]/); assert.match(r.text, /Registre des naissances de Treignac 1890/);
            await p.click('[data-l21-form] [name=inv]'); await sleep(700); assert.equal(await p.$('[data-iv-inv="1"]'), null);
        });

        await t('⏱ 📢 💌 : la minute, l’affiche, la lettre', async () => {
            await open('famille-minute'); let b = await body(); assert.match(b, /La famille MAZAUD, en une minute/); assert.match(await p.$eval('[data-min-est]', e => e.textContent), /mots/);
            await seg('v', 'enfants'); assert.match(await p.$eval('[data-min-text]', e => e.value), /Il était une fois/);
            await seg('v', 'discours'); assert.match(await p.$eval('[data-min-text]', e => e.value), /Chers tous/);
            await p.click('[data-min-go]'); await sleep(400); await p.click('[data-min-stop]'); assert.match(await p.$eval('[data-min-res]', e => e.textContent), /rapide/);
            await open('avez-vous-connu'); assert.equal(await p.$eval('[data-l21-form] [name=contact]', e => e.value), '', 'rien de pré-rempli');
            await p.fill('[data-l21-form] [name=contact]', 'Tél. 05 00 00 00 00'); await sleep(900); assert.match(await body(), /Tél\. 05 00 00 00 00/);
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot27') || ''), /05 00 00/, 'le contact n’est pas gardé');
            await open('avez-vous-connu'); assert.equal(await p.$eval('[data-l21-form] [name=contact]', e => e.value), '');
            await open('lettre-cousin'); await p.selectOption('[data-l21-form] [name=cos]', '1003'); await p.fill('[data-l21-form] [name=moi]', 'Albert'); await p.fill('[data-l21-form] [name=cousin]', 'Bernadette'); await sleep(900);
            b = await p.$eval('[data-letter]', e => e.textContent); assert.match(b, /Cher Bernadette/); assert.match(b, /Je m’appelle Albert/); assert.match(b, /frères et sœurs/); assert.match(b, /Pierre MAZAUD/);
            assert.match(await p.$eval('[data-letter-tree]', e => e.textContent), /Notre petit arbre commun/);
            await p.fill('[data-l21-form] [name=plus]', '2'); await sleep(900); assert.match(await p.$eval('[data-letter]', e => e.textContent), /cousins éloignés|oncle/);
            const r = await preview(); assert.match(r.text, /Albert/); noLeak(r.text, 'lettre');
        });

        await t('🧶 savoir-faire et 🪦 cimetière : gardés, ↶ Annuler, un vivant jamais nommé à l’impression', async () => {
            await open('savoir-faire');
            const add = async (skill, from, to) => { await p.fill('[data-sk-form] [name=skill]', skill); await p.evaluate(([a, b]) => { const P = window.LCNDA_PICKER, f = document.querySelector('[data-sk-form]'); P.pickerSet(f.querySelector('[data-picker] input[name=from]') || f.querySelectorAll('.pk')[0], a); P.pickerSet(f.querySelector('[data-picker] input[name=to]') || f.querySelectorAll('.pk')[1], b); }, [from, to]);
                await sleep(300); await p.click('[data-sk-add]'); await sleep(900); };
            await add('le tricot', 1002, 1000); await add('le tricot', 1000, 1010); await add('le tricot', 'txt:Tante Lucie', 1003);
            await p.waitForFunction(() => document.querySelectorAll('[data-sk]').length === 3, null, {timeout: 10000});
            assert.match(await p.$eval('[data-sk-svg]', e => e.textContent), /Marie LACOMBE[\s\S]*Jean MAZAUD/);
            const r = await preview(); assert.match(r.text, /Marie LACOMBE/); assert.match(r.text, /une personne de la famille/); noLeak(r.text, 'savoir-faire (impression)'); assert.doesNotMatch(r.text, /Tante Lucie/);
            await p.click('[data-sk="' + await p.$eval('[data-sk]', e => e.dataset.sk) + '"] [data-sk-del]'); await p.waitForFunction(() => document.querySelectorAll('[data-sk]').length === 2, null, {timeout: 10000});
            await undo(); await p.waitForFunction(() => document.querySelectorAll('[data-sk]').length === 3, null, {timeout: 10000});
            await open('carnet-cimetiere'); let b = await body(); assert.match(b, /Cimetière de Treignac/); assert.match(b, /Carré B, n° 12/); assert.match(b, /Cimetière du bourg/); noLeak(b, 'cimetière'); assert.doesNotMatch(b, /Cimetière neuf/);
            await p.fill('[data-gv="g1"] [data-gv-date]', '2026-11-01'); await p.dispatchEvent('[data-gv="g1"] [data-gv-date]', 'change'); await p.waitForSelector('[data-gv="g1"] [data-gv-done]', {timeout: 10000});
            await open('carnet-cimetiere'); assert.equal(await p.$eval('[data-gv="g1"] [data-gv-date]', e => e.value), '2026-11-01', 'gardé');
            await p.click('[data-gv="g1"] [data-gv-clear]'); await p.waitForFunction(() => !document.querySelector('[data-gv="g1"] [data-gv-done]'), null, {timeout: 10000});
            await undo(); await p.waitForSelector('[data-gv="g1"] [data-gv-done]', {timeout: 10000});
            const csv = String(await download('CSV', /carnet-cimetiere\.csv/)); assert.match(csv, /Treignac/); noLeak(csv, 'CSV du cimetière');
        });

        await t('🩺 🕰 🔍 🏃 : santé des disparus, qui était là, objets mystère, relais', async () => {
            await open('sante-ancetres'); let b = await body(); assert.match(b, /phtisie/); assert.match(b, /rhumatismes/); assert.match(b, /le père/); assert.match(b, /prudence/); noLeak(b, 'santé');
            const r = await preview(); assert.match(r.text, /médecin/); noLeak(r.text, 'santé (impression)');
            await open('qui-etait-la'); await p.selectOption('[data-l21-form] [name=m]', '1918-11-11'); await sleep(600); b = await p.$eval('[data-wt-list]', e => e.textContent);
            assert.match(b, /Jean MAZAUD28 ans/); noLeak(b, 'qui était là');
            await p.selectOption('[data-l21-form] [name=m]', 'free'); await p.fill('[data-l21-form] [name=d]', '1850-06-01'); await sleep(700); assert.match(await p.$eval('[data-wt-list]', e => e.textContent), /Pierre MAZAUD20 ans/);
            await open('objets-mystere'); // (l’ordre est tiré au sort : on recommence tant que la médaille de la vivante, qui n’a pas de propriétaire à deviner, sort la première)
            for (let i = 0; i < 30; i++) { await p.click('[data-om-start]'); await p.waitForSelector('[data-om-stage] img'); if (!(await p.getAttribute('[data-om-stage] img', 'src')).includes('img005')) break; }
            assert.match(await p.$eval('[data-om-stage] img', e => e.style.transform), /scale\((\d|\.)/);
            const right = await p.evaluate(() => { const src = document.querySelector('[data-om-stage] img').getAttribute('src'); return src.includes('img003') ? 'Horloge comtoise' : 'Moulin à café'; });
            await p.click(`[data-om-what] button:has-text("${right}")`); await sleep(300); assert.match(await p.$eval('[data-om-score]', e => e.textContent), /^([5-9]|1\d) points/);
            assert.ok(await p.$('[data-om-p]'), 'à qui il appartenait'); noLeak(await body(), 'objets mystère');
            await open('relais-generations'); await p.selectOption('[data-rl-form] [name=who]', '1000'); await p.click('[data-rl-go]'); await p.waitForSelector('[data-rl-ch]');
            await p.click('[data-rl-ch] button:has-text("Pierre MAZAUD")'); await sleep(300); assert.match(await p.$eval('[data-rl-board]', e => e.textContent), /1 génération(?!s)/);
            await p.click('[data-rl-ch] button:not(:has-text("Pierre MAZAUD")):not(:has-text("Anne DURAND"))'); await p.waitForSelector('[data-rl-next]'); await p.click('[data-rl-next]'); await p.waitForSelector('[data-rl-ch]');
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('cv-ancetre'); await seg('tpl', 'moderne'); await sleep(500);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot27') || ''), /"cv-ancetre":\{[^}]*"tpl":"moderne"/);
            await open('cv-ancetre'); assert.equal(await p.$eval('[data-seg="tpl"] [aria-pressed="true"]', e => e.dataset.v), 'moderne');
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.match(s, /'genealogie-tresors-lot27'/, f); assert.equal(s.split("'genealogie-tresors-lot27'").length, 2, f + ' : une seule fois'); }
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('.h-l27b-stage') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante, ni santé, ni visites', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L27b && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (/Tante Lucie|phtisie|rhumatismes/.test(txt)) bad.push(`${k} : ce qui ne se montre pas en consultation`); }
                await open('savoir-faire'); if (await p.$('[data-sk-form], [data-sk-del]')) bad.push('le formulaire des savoir-faire en consultation');
                await open('carnet-cimetiere'); if (await p.$('[data-gv-date], [data-gv-done]')) bad.push('les visites en consultation');
                await open('avez-vous-connu'); if (await p.$('[data-l21-form] [name=contact]')) bad.push('un contact à taper en consultation');
                const v = await p.evaluate(() => window.LCNDA_APP.api('tresor27b', {what: 'visits'}).then(r => r.rows.length)); if (v) bad.push('le serveur donne les visites');
                const f = await p.evaluate(() => window.LCNDA_APP.api('tresor27b', {what: 'facts', person_id: 1014}).then(r => r.events.length)); if (f) bad.push('le serveur donne les faits d’une fiche confidentielle');
                const w = await p.evaluate(() => window.LCNDA_APP.api('tresor27b_write', {}, {method: 'POST', body: {op: 'skill_save', row: {skill: 'x', from_text: 'a', to_text: 'b'}}}).then(() => 'écrit', e => e.message)); if (w === 'écrit') bad.push('écrit en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l.filter(u => !/tresor27b_write/.test(u)), []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L27b && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
            // hors consultation : les faits d'une vivante ne sortent jamais non plus
            assert.equal(await p.evaluate(() => window.LCNDA_APP.api('tresor27b', {what: 'facts', person_id: 1010}).then(r => r.events.length)), 0);
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot27c.js', 'heritage-tresors-lot27d.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
                for (const m of src.matchAll(new RegExp(`\\bg\\(${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 200, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L27b, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('qui-etait-la')); await p2.waitForSelector('[data-wt-n]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /ancestors were there|moon/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 27 (2e moitié) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
