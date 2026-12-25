#!/usr/bin/env node
/* ✨ Trésors — lot 29 (H, biens, fêtes, enfants : assets/js/heritage-tresors-lot29h.js, lib/tresors_lot29h.php) :   node tests/test-tresors-lot29h.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993, métier « pilote », adresse « 12 rue Secrète ») et une fiche confidentielle (Hortense
 * VALOMBRE, sa sœur, « confiseur ») ; des métiers (meunier, instituteur, forgeron), une adresse de naissance (« 3 rue du Moulin ») ;
 * des actes de 🏠 Héritages et successions : un contrat de mariage de 1885 (dot en francs), un de 1919 avec Hortense en témoin,
 * un de 1950 avec un nom écrit à la main (Julie VALOMBRE, acte de moins de 100 ans), un de Léa (2015) ; un testament de 1925
 * (Pierre, pour son fils et pour Hortense, avec une note privée) et un de Léa ; un contrat de mariage noté dans l'arbre (MARC) ;
 * des livres (objets de famille, inventaire après décès, acte) ; les populations de Treignac (Fiche d'un village et Cassini).
 *  1. les 10 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu) avec 📐, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. ce que chacun montre (euros d'aujourd'hui, âge au testament, étagère et livre ajouté puis annulé, tournée et case cochée,
 *     populations, livre des décennies, discours, quiz, intrus, fiches métier) ; le serveur ne donne ni vivante ni note ;
 *  4. réglages gardés (genealogie-tresors-lot29h, dans la liste des réglages), jamais le prénom tapé ; 5. 390 px, clair et sombre ;
 *  6. consultation : lecture seule, rien n'est envoyé, ni vivante ni fiche confidentielle ; 7. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'dots-contrats': 'memoire', testaments: 'memoire', 'bibliotheque-famille': 'memoire', 'maisons-natales': 'lieux', 'village-chiffres': 'lieux',
    'livre-80-ans': 'creer', 'discours-fete': 'creer', 'quiz-fete': 'jouer', 'intrus-epoque': 'jouer', 'metiers-ecole': 'memoire'};
const KEYS = Object.keys(GROUPS), DRAWN = KEYS.filter(k => !['testaments', 'discours-fete', 'quiz-fete'].includes(k)); // ces trois-là sont du texte à l'écran (pages A4 à l'impression)
const LEAK = /\bLéa\b|Hortense|VALOMBRE|confiseur|\bpilote\b|rue Secrète|Note privée|secret de famille|Contrat de Léa/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/successions.php'; require_once 'lib/sources_ouvertes_4.php'; $p = db(); successions_schema($p); so4_schema($p);
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR'); $MC = $tf('MARC');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-01-01',1,'2015-01-01']] as [$id, $b, $pl, $d]) {
                $addr = $id === 1000 ? '3 rue du Moulin' : ($id === 1010 ? '12 rue Secrète' : '');
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, $addr, '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            foreach ([[1001,'meunier'],[1000,'instituteur'],[1008,'forgeron'],[1010,'pilote'],[1014,'confiseur']] as [$id, $occ]) { $ev->execute(['person', $id, null, $O, '1900', 1900, '1900-01-01', 2, '', $occ, '']); }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            $ev->execute(['family', null, 504, $MC, '2 mai 1919', 1919, '1919-05-02', 1, '', '', '']);
            // 🏠 Héritages et successions
            $ia = $p->prepare('INSERT INTO succession_acts(id,kind,title,date_text,year,notary_text,place_text,notes) VALUES(?,?,?,?,?,?,?,?)');
            $ip = $p->prepare('INSERT INTO succession_people(act_id,person_id,txt,role,zone,position) VALUES(?,?,?,?,?,?)');
            $ig = $p->prepare('INSERT INTO succession_goods(act_id,kind,label,value_amount,value_unit,value_text,share_text,to_json,position) VALUES(?,?,?,?,?,?,?,?,?)');
            $ia->execute([1, 'contrat', 'Contrat Mazaud-Lacombe', '18 juin 1885', 1885, 'Maître Roux', 'Treignac', '']);
            $ip->execute([1, 1001, '', 'futur époux', 'main', 0]); $ip->execute([1, 1002, '', 'future épouse', 'main', 1]); $ip->execute([1, null, 'Jacques ROUX', 'témoin', 'secondary', 2]);
            $ig->execute([1, 'money', 'dot en argent', 1200, 'franc', '', '', '[]', 0]); $ig->execute([1, 'furniture', 'trousseau et armoire', 300, 'franc', '', '', '[]', 1]);
            $ia->execute([2, 'contrat', 'Contrat avec secret de famille', '2 mai 1919', 1919, '', 'Treignac', 'secret de famille']);
            $ip->execute([2, 1000, '', 'futur époux', 'main', 0]); $ip->execute([2, 1011, '', 'future épouse', 'main', 1]); $ip->execute([2, 1014, '', 'témoin', 'secondary', 2]);
            $ig->execute([2, 'money', 'dot', 50000, 'franc', '', '', '[]', 0]);
            $ia->execute([3, 'contrat', '', '1950', 1950, '', '', '']);
            $ip->execute([3, 1012, '', 'futur époux', 'main', 0]); $ip->execute([3, 1013, '', 'future épouse', 'main', 1]); $ip->execute([3, null, 'Julie VALOMBRE', 'témoin', 'secondary', 2]);
            $ia->execute([4, 'contrat', 'Contrat de Léa', '2015', 2015, '', '', '']); $ip->execute([4, 1010, '', 'future épouse', 'main', 0]); $ig->execute([4, 'money', 'Contrat de Léa', 900, 'euro', '', '', '[]', 0]);
            $ia->execute([5, 'testament', 'Testament de Pierre', '3 mars 1925', 1925, 'Maître Roux', 'Chamberet', 'Note privée du testament']);
            $ip->execute([5, 1001, '', 'testateur', 'main', 0]); $ip->execute([5, 1000, '', 'fils', 'primary', 1]); $ip->execute([5, 1014, '', 'légataire', 'primary', 2]);
            $ig->execute([5, 'other', 'le moulin de Chamberet', 20000, 'franc', '', '', '["1000"]', 0]); $ig->execute([5, 'object', 'les livres de la bibliothèque', null, '', '50 francs', '', '["1014"]', 1]);
            $ia->execute([6, 'testament', 'Testament de Léa', '2020', 2020, '', '', '']); $ip->execute([6, 1010, '', 'testatrice', 'main', 0]);
            // 📚 des livres : objets de famille, inventaire après décès
            $o = $p->prepare('INSERT INTO family_objects(title,kind,description,origin_text,holder_person_id) VALUES(?,?,?,?,?)');
            $o->execute(['Le missel de Marie', 'livre', 'relié de cuir', 'vers 1880', 1002]); $o->execute(['Le dictionnaire de l’école', 'livre', '', '1950', 1010]); $o->execute(['La pendule', 'meuble', '', '', 1001]);
            $p->exec("INSERT INTO probate_inventories(id,person_id,date_text,year,currency) VALUES(1,1006,'1900',1900,'franc')");
            $p->exec("INSERT INTO probate_items(inventory_id,category,description,quantity,value,position) VALUES(1,'livres','douze volumes reliés','12',6,0),(1,'meubles','une armoire','1',40,1)");
            // 🏘️ Treignac : code INSEE, population d'aujourd'hui, populations relevées (Fiche d'un village, Cassini)
            $p->exec("UPDATE places SET admin4_code='19269', population=1300 WHERE id=1");
            $p->exec("INSERT INTO village_profiles(place_key,name,populations_json,population_source) VALUES('19269','Treignac','[[1836,2900],[1901,2600]]','Wikipédia')");
            $p->exec("INSERT INTO place_populations(place_id,year,population,origin) VALUES(1,1793,2400,'Cassini (EHESS)')");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29h && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L21 && window.LCNDA_AUTREFOIS, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot29h'); localStorage.removeItem('genealogie-tresors-lot29h-livres'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const body = () => p.$eval('[data-tr-page] [data-tr-body]', e0 => { const e = e0.cloneNode(true); e.querySelectorAll('select').forEach(x => x.remove()); return e.textContent + ' ' + [...e.querySelectorAll('svg text')].map(x => x.textContent).join(' ') + ' ' + [...e0.querySelectorAll('textarea')].map(x => x.value).join(' '); }); // sans les menus de choix (une vivante peut y être, à l'écran seulement)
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
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const pick = async (sel, value) => { await p.selectOption(`[data-tr-page] ${sel}`, String(value)); await sleep(700); };
        const type = async (sel, value) => { await p.fill(`[data-tr-page] ${sel}`, String(value)); await p.$eval(`[data-tr-page] ${sel}`, e => e.dispatchEvent(new Event('change', {bubbles: true}))); await sleep(700); };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(700); };

        await t('les 10 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('le serveur : ni acte de la vivante, ni personne cachée, ni note, ni nom écrit à la main dans un acte récent', async () => {
            const r = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T; return {c: await T.api('tresor29h', {what: 'acts', kind: 'contrat'}), w: await T.api('tresor29h', {what: 'acts', kind: 'testament'}), b: await T.api('tresor29h', {what: 'books'})}; });
            assert.deepEqual(r.c.rows.map(a => a.id), [1, 2, 3]); assert.deepEqual(r.w.rows.map(a => a.id), [5]);
            const raw = JSON.stringify(r); noLeak(raw, 'réponse du serveur'); assert.doesNotMatch(raw, /notes/);
            assert.equal(r.c.rows[1].title, '', 'un acte où une fiche est cachée perd son titre');
            assert.ok(r.c.rows[0].people.some(x => x.name === 'Jacques ROUX'), 'un nom écrit à la main dans un acte de plus de 100 ans');
            assert.deepEqual(r.w.rows[0].goods[1].to, [], 'le bien laissé à Hortense : son nom ne sort pas');
            assert.deepEqual(r.b.rows.map(b => b.title).sort(), ['Le dictionnaire de l’école', 'Le missel de Marie', 'douze volumes reliés', 'les livres de la bibliothèque']);
            assert.equal(r.b.rows.find(b => b.title === 'Le dictionnaire de l’école').who, null, 'le livre de la vivante n’a pas de propriétaire');
            const bad = await p.evaluate(() => window.LCNDA_EXT.tresors.T.api('tresor29h', {what: 'acts', kind: 'vente'}).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime avec 📐, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await shown();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (DRAWN.includes(k) && !(await p.$('[data-tr-page] [data-tr-body] svg'))) bad.push(`${k} : aucun dessin`);
                    if (!(await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function'))) bad.push(`${k} : pas de 📐 mise en page`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🪙 les dots : les biens, les euros d’aujourd’hui, le graphique, le contrat noté dans l’arbre, ⤓ CSV', async () => {
            await open('dots-contrats'); await p.waitForSelector('[data-dc-list] article');
            assert.match(await p.$eval('[data-dc-sum]', e => e.textContent), /3 contrats de mariage · de 1885 à 1950/);
            const l = await p.$eval('[data-dc-list]', e => e.textContent);
            assert.match(l, /Pierre MAZAUD et Marie LACOMBE/); assert.match(l, /dot en argent — 1[\s  ]?200 francs/); assert.match(l, /≈ .+ d’aujourd’hui/); assert.match(l, /En tout : ≈/); assert.doesNotMatch(l, /≈\s*≈/, 'un seul « ≈ »');
            assert.match(l, /Jean MAZAUD et Jeanne DURAND/); noLeak(l, 'dots');
            assert.ok(await p.$('[data-dc-chart] svg'), 'le graphique des dots'); assert.match(await body(), /Les dots en euros d’aujourd’hui/);
            assert.match(await p.$eval('[data-dc-marc]', e => e.textContent), /Contrat de mariage de Jean MAZAUD et Jeanne DURAND/);
            assert.ok(await p.$('[data-tr-page] [data-l29h-conv]'), 'le bouton du 🪙 Convertisseur d’autrefois');
            await seg('sort', 'valeur'); assert.match(await p.$eval('[data-dc-list] article', e => e.textContent), /Jean MAZAUD et Jeanne DURAND/, 'la plus grosse dot d’abord (50 000 francs de 1919 contre 1 500 francs de 1885, en euros d’aujourd’hui)');
            await p.click('[data-tr-page] [name=today]'); await sleep(700); assert.doesNotMatch(await p.$eval('[data-dc-list]', e => e.textContent), /d’aujourd’hui/); assert.equal(await p.$('[data-dc-chart]'), null);
            await p.click('[data-tr-page] [name=today]'); await sleep(700);
            const csv = String(await download('CSV', /dots-et-contrats\.csv/)); assert.match(csv, /dot en argent/); noLeak(csv, 'CSV des dots');
            await p.click('[data-tr-page] [data-l29h-conv]'); await sleep(900);
            assert.ok(await p.evaluate(() => !!document.querySelector('dialog[open]')), 'le Convertisseur d’autrefois s’ouvre');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('🖋 les testaments : l’âge, les années avant la mort, les biens et les euros, jamais la note', async () => {
            await open('testaments'); await p.waitForSelector('[data-tm-list] article');
            assert.match(await p.$eval('[data-tm-sum]', e => e.textContent), /1 testament · écrits? en moyenne à 65 ans/);
            const l = await p.$eval('[data-tm-list]', e => e.textContent);
            assert.match(l, /Testament de Pierre MAZAUD/); assert.match(l, /Il l’a écrit à 65 ans\. Il est mort 5 ans plus tard\./); assert.match(l, /Pour : Jean MAZAUD \(fils\)/);
            assert.match(l, /le moulin de Chamberet — 20[\s  ]?000 francs — à Jean MAZAUD/); assert.match(l, /les livres de la bibliothèque — 50 francs/); assert.doesNotMatch(l, /à tous ses héritiers/, 'le bien laissé à une fiche cachée : ni son nom ni « à tous »'); assert.match(l, /≈ .+ d’aujourd’hui/);
            noLeak(await shown(), 'testaments'); noLeak((await preview()).text, 'testaments (impression)');
            const csv = String(await download('CSV', /testaments\.csv/)); assert.match(csv, /moulin de Chamberet/); noLeak(csv, 'CSV des testaments');
        });

        await t('📚 la bibliothèque : l’étagère, un livre ajouté puis retiré (↶ Annuler), gardé à part', async () => {
            await open('bibliotheque-famille'); await p.waitForSelector('[data-bk-list] li');
            assert.match(await p.$eval('[data-bk-sum]', e => e.textContent), /4 livres/);
            const l = await p.$eval('[data-bk-list]', e => e.textContent); assert.match(l, /Le missel de Marie.*à Marie LACOMBE/); assert.match(l, /douze volumes reliés.*inventaire après décès/); noLeak(l, 'bibliothèque');
            assert.ok(await p.$('[data-bk-shelf] svg [data-bk]'), 'les livres sont sur l’étagère');
            await p.fill('[data-bk-add] [data-bk="t"]', 'Le livre de cuisine'); await p.fill('[data-bk-add] [data-bk="y"]', '1932'); await p.fill('[data-bk-add] [data-bk="w"]', 'Mamie');
            await p.click('[data-bk-save]'); await sleep(700);
            assert.match(await p.$eval('[data-bk-sum]', e => e.textContent), /5 livres/); assert.match(await p.$eval('[data-bk-list]', e => e.textContent), /Le livre de cuisine.*1932.*à Mamie.*ajouté à la main/);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29h-livres') || ''), /Le livre de cuisine/);
            await p.click('[data-bk-del]'); await sleep(600); assert.match(await p.$eval('[data-bk-sum]', e => e.textContent), /4 livres/);
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(800); assert.match(await p.$eval('[data-bk-sum]', e => e.textContent), /5 livres/);
            await seg('view', 'liste'); assert.equal(await p.$('[data-bk-shelf]'), null); await seg('view', 'etagere');
            for (const f of ['assets/js/app.js', 'api.php']) assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /genealogie-tresors-lot29h-livres/, f + ' : les livres tapés ne sont pas dans les réglages enregistrés');
        });

        await t('📷 les maisons natales : les villages, l’adresse, la tournée, une maison cochée', async () => {
            await open('maisons-natales'); await p.waitForSelector('[data-mn-list] li');
            assert.match(await p.$eval('[data-mn-sum]', e => e.textContent), /7 maisons dans 4 villages · 0 photographiée · environ \d+ km de tournée/);
            const l = await p.$eval('[data-mn-list]', e => e.textContent); assert.match(l, /Treignac/); assert.match(l, /Chamberet/); assert.match(l, /Auch/); assert.match(l, /3 rue du Moulin/); assert.match(l, /adresse inconnue/);
            assert.ok(await p.$('[data-mn-map] svg'), 'la carte');
            await p.check('[data-mn-done="1000"]'); await sleep(700); assert.match(await p.$eval('[data-mn-sum]', e => e.textContent), /1 photographiée(?!s)/);
            await p.click('[data-tr-page] [name=todo]'); await sleep(700); assert.match(await p.$eval('[data-mn-sum]', e => e.textContent), /6 maisons/);
            await p.click('[data-tr-page] [name=todo]'); await sleep(500);
            const r = await preview(); assert.match(r.text, /Colle la photo ici/); assert.match(r.text, /3 rue du Moulin/);
            await pick('[name=who]', 1010); const s = await p.$eval('[data-mn-list]', e => e.textContent); noLeak(s, 'maisons depuis Léa'); noLeak((await preview()).text, 'maisons depuis Léa (impression)');
        });

        await t('🏘️ le village en chiffres : hier, le plus peuplé, aujourd’hui, l’arbre, les sources', async () => {
            await open('village-chiffres'); await pick('[name=place]', 1); await p.waitForSelector('[data-vc-nums]');
            const n = await p.$eval('[data-vc-nums]', e => e.textContent);
            assert.match(n, /Hier2400habitants en 1793/); assert.match(n, /Le plus peuplé2900habitants en 1836/); assert.match(n, /Aujourd’hui1300habitants \(-46 % depuis 1793\)/);
            assert.match(await p.$eval('[data-vc-extra]', e => e.textContent), /Les noms de la famille ici : .*MAZAUD/);
            const b = await body(); assert.match(b, /Treignac en chiffres/); assert.match(b, /Wikipédia/); assert.match(b, /Cassini/);
            assert.ok(await p.$('[data-tr-page] a[href*="insee.fr"][href*="19269"]'), 'le lien INSEE ↗'); noLeak(b, 'village');
            await p.click('[data-vc-open]'); await p.waitForFunction(() => window.LCNDA_APP.state.listType === 'villages', null, {timeout: 10000});
        });

        await t('🎂 le livre « 80 ans » : une page par décennie, la famille, les nouveautés, le prénom tapé jamais gardé', async () => {
            await open('livre-80-ans'); await p.waitForSelector('[data-l8-list] li');
            assert.equal(await p.$$eval('[data-l8-list] > li', l => l.length), 8);
            assert.ok(Number((await p.$eval('[data-l8-sum]', e => e.textContent)).match(/(\d+) pages/)[1]) >= 9);
            const l = await p.$eval('[data-l8-list]', e => e.textContent);
            assert.match(l, /Naissance de Jean/); assert.match(l, /Naissance de Louis MAZAUD \(son frère\)/); assert.match(l, /Mariage avec Jeanne DURAND/); assert.match(l, /Décès de Pierre MAZAUD \(son père\)/);
            assert.match(await body(), /Les nouveautés de ces années-là/);
            await type('[name=prenom]', 'Mamie Jeanne'); assert.match(await body(), /Mamie Jeanne/);
            await seg('age', '90'); assert.equal(await p.$$eval('[data-l8-list] > li', l => l.length), 9);
            await sleep(600); assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29h') || ''), /Mamie Jeanne/, 'le prénom tapé n’est jamais gardé');
            await type('[name=prenom]', ''); await pick('[name=who]', 1010); const b = await body(); noLeak(b, 'livre pour Léa'); assert.match(b, /la personne fêtée/);
            noLeak((await preview()).text, 'livre pour Léa (impression)');
        });

        await t('🎤 le discours : les racines, le métier du père, la retraite, drôle, la voix, jamais la vivante', async () => {
            await open('discours-fete'); await p.waitForSelector('[data-ds-text]');
            let s = await p.$eval('[data-ds-text]', e => e.value);
            assert.match(s, /^Cher Jean,/); assert.match(s, /Ta famille vient de /); assert.match(s, /Pierre MAZAUD, ton père, était meunier/); assert.match(s, /en 1890, l’appareil photo était encore une nouveauté/);
            assert.match(await p.$eval('[data-ds-est]', e => e.textContent), /\d+ mots · environ \d+ min à lire/);
            await seg('occ', 'retraite'); await type('[name=years]', '40'); await type('[name=job]', 'instituteur');
            s = await p.$eval('[data-ds-text]', e => e.value); assert.match(s, /fêter ton départ à la retraite, après 40 ans de travail comme instituteur\./); assert.match(s, /Bonne retraite, Jean !/);
            await seg('tone', 'drole'); assert.match(await p.$eval('[data-ds-text]', e => e.value), /le réveil ne sonnera plus/);
            await p.fill('[data-ds-text]', 'Un texte à moi.'); await p.click('[data-ds-reset]'); assert.match(await p.$eval('[data-ds-text]', e => e.value), /Bonne retraite/);
            await p.evaluate(() => { window.speechSynthesis.speak = () => {}; }); await p.click('[data-ds-say]'); await sleep(200); await p.click('[data-ds-stop]');
            assert.match((await preview()).text, /Bonne retraite/);
            await pick('[name=who]', 1010); s = await p.$eval('[data-ds-text]', e => e.value); noLeak(s, 'discours pour Léa'); assert.match(s, /la personne fêtée/);
            noLeak((await preview()).text, 'discours pour Léa (impression)');
            const txt = String(await download('fichier texte', /discours\.txt/)); noLeak(txt, 'discours (fichier)');
        });

        await t('❓ le quiz : 4 réponses, la bonne compte, tes questions d’abord, ⤓ texte', async () => {
            await open('quiz-fete'); await p.waitForSelector('[data-qz-choices] [data-qz-pick]');
            assert.match(await p.$eval('[data-qz-score]', e => e.textContent), /Question 1 sur 10 · score : 0/);
            assert.ok((await p.$$eval('[data-qz-choices] [data-qz-pick]', l => l.length)) >= 3);
            await p.click('[data-qz-show]'); const a = (await p.$eval('[data-qz-said]', e => e.textContent)).replace(/^La bonne réponse : /, '');
            const k = await p.$$eval('[data-qz-pick]', (l, ans) => l.findIndex(b => b.textContent.slice(3) === ans), a); assert.ok(k >= 0, 'la bonne réponse est proposée : ' + a);
            await p.click(`[data-qz-pick="${k}"]`); assert.equal(await p.$eval(`[data-qz-pick="${k}"]`, e => e.classList.contains('h-l29h-ok')), true);
            assert.match(await p.$eval('[data-qz-score]', e => e.textContent), /score : 1/); await p.click('[data-qz-next]'); assert.match(await p.$eval('[data-qz-score]', e => e.textContent), /Question 2 sur 10/);
            const q = await p.$eval('[data-qz-q]', e => e.textContent); assert.match(q, /(le|la) (père|mère|grand-père|grand-mère|frère|sœur) de Jean/);
            await type('[name=mine]', 'Quel est son plat préféré ? le gratin'); assert.equal(await p.$eval('[data-qz-q]', e => e.textContent), 'Quel est son plat préféré ?');
            await p.click('[data-qz-show]'); assert.match(await p.$eval('[data-qz-said]', e => e.textContent), /le gratin/);
            await p.click('[data-tr-page] [data-qz-shuffle]'); await sleep(500); await seg('n', '5'); assert.match(await p.$eval('[data-qz-score]', e => e.textContent), /Question 1 sur 5/);
            const txt = String(await download('fichier texte', /quiz\.txt/)); assert.match(txt, /→ le gratin/); noLeak(txt, 'quiz (fichier)');
            await pick('[name=who]', 1010); noLeak(await shown(), 'quiz pour Léa'); noLeak((await preview()).text, 'quiz pour Léa (impression)');
        });

        await t('🕵 l’intrus d’époque : l’année des 20 ans, un bon objet, tous les intrus, la solution', async () => {
            await open('intrus-epoque'); await p.waitForSelector('[data-io-scene] [data-io]');
            assert.match(await p.$eval('[data-io-head]', e => e.textContent), /Jean MAZAUD a 20 ans : nous sommes en 1910/);
            await pick('[name=who]', 0); await type('[name=year]', '1900'); assert.match(await p.$eval('[data-io-head]', e => e.textContent), /Nous sommes en 1900/);
            const bad = await p.$$eval('[data-io-sol-list] li', l => l.map(x => [...x.textContent][0] + ([...x.textContent][1] === '️' ? '️' : '')));
            assert.equal(bad.length, 3);
            const marks = await p.$$eval('[data-io-scene] [data-io]', l => l.map(g => [g.dataset.io, g.querySelector('text').textContent]));
            const good = marks.find(([, e]) => !bad.includes(e)); await p.click(`[data-io-scene] [data-io="${good[0]}"]`); assert.match(await p.$eval('[data-io-said]', e => e.textContent), /existait déjà en 1900/);
            for (const [i, e] of marks) if (bad.includes(e)) { await p.click(`[data-io-scene] [data-io="${i}"]`); await sleep(100); }
            assert.match(await p.$eval('[data-io-score]', e => e.textContent), /Bravo, tous les intrus sont trouvés/);
            await p.click('[data-io-sol]'); assert.equal(await p.$eval('[data-io-sol-list]', e => e.hidden), false);
            await type('[name=year]', '2015'); await seg('scene', 'maison'); assert.match(await shown(), /Pas d’intrus possible|Trouve les/);
            await type('[name=year]', '1900'); const r = await preview(); assert.ok(r.svg >= 1);
        });

        await t('🧑‍🏫 les métiers pour l’école : une fiche par métier, la lignée ou toute la famille', async () => {
            await open('metiers-ecole'); await p.waitForSelector('[data-me-list] li');
            assert.match(await p.$eval('[data-me-sum]', e => e.textContent), /3 fiches métier/);
            const l = await p.$eval('[data-me-list]', e => e.textContent); assert.match(l, /meunier/i); assert.match(l, /forgeron/i); assert.match(l, /instituteur/i); noLeak(l, 'métiers');
            const b = await body(); assert.match(b, /Questions pour la classe/); assert.match(b, /Dessine ce métier ici/); assert.match(b, /Dans notre famille/);
            await p.click('[data-tr-page] [name=ask]'); await sleep(600); assert.doesNotMatch(await body(), /Questions pour la classe/);
            await seg('set', 'tous'); noLeak(await shown(), 'métiers de toute la famille');
            const r = await preview(); assert.ok(r.svg >= 3); noLeak(r.text, 'métiers (impression)');
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('dots-contrats'); assert.equal(await p.$eval('[data-tr-page] [data-seg="sort"] [aria-pressed="true"]', e => e.dataset.v), 'valeur');
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29h') || ''), /"dots-contrats":\{[^}]*"sort":"valeur"/);
            await open('livre-80-ans'); assert.equal(await p.$eval('[data-tr-page] [data-seg="age"] [aria-pressed="true"]', e => e.dataset.v), '90');
            assert.equal(await p.$eval('[data-tr-page] [name=prenom]', e => e.value), '', 'le prénom tapé ne revient pas');
            await open('maisons-natales'); assert.equal(await p.$eval('[data-mn-done="1000"]', e => e.checked), true, 'la maison cochée le reste');
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(src.split("'genealogie-tresors-lot29h'").length - 1, 1, f + ' : une seule fois'); }
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante, ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29h && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (await p.$('[data-tr-page] [name=prenom], [data-tr-page] [name=mine], [data-tr-page] [data-bk-add]')) bad.push(`${k} : du texte à taper en consultation`); }
                await open('bibliotheque-famille'); if (/Le livre de cuisine/.test(await allText())) bad.push('les livres ajoutés sur cet ordinateur en consultation');
                await open('maisons-natales'); if (await p.$('[data-mn-done]:not([disabled])')) bad.push('cocher une maison en consultation');
                await open('dots-contrats'); if (await p.$('[data-tr-page] [data-h-open-list]')) bad.push('ouvrir les héritages en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29h && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot29h.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 300, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29h, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('testaments')); await p2.waitForSelector('[data-tm-list]', {timeout: 20000});
            const t1 = await p2.$eval('[data-tr-body]', e => e.textContent); assert.match(t1, /Will of Pierre MAZAUD/); assert.match(t1, /He wrote it at 65\./);
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('quiz-fete')); await p2.waitForSelector('[data-qz-score]', {timeout: 20000});
            assert.match(await p2.$eval('[data-qz-score]', e => e.textContent), /Question 1 of/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 29 (H) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
