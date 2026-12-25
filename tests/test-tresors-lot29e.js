#!/usr/bin/env node
/* ✨ Trésors — lot 29, groupe E « comprendre leur vie » (assets/js/heritage-tresors-lot29e.js, lib/tresors_lot29e.php) :   node tests/test-tresors-lot29e.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE), plus une famille de Treignac sur quatre générations :
 * Antoine MAZAUD cultivateur (1820-1880, signe à son mariage à Tulle, inventaire en 1880), veuf de Marie LACOMBE en 1860, remarié en 1862
 * avec Odette VALOMBRE ; leurs enfants Pierre (apprenti menuisier à Limoges en 1864, installé à Paris) et Jeanne (orpheline de mère à 7 ans,
 * tutelle de Louis LACOMBE notaire, chez sa grand-mère au recensement de 1861, servante à Paris) ; Jean-Paul, mis en nourrice à Treignac,
 * qui épouse sa cousine germaine Lucie DURAND en 1905 ; Louis, mort tout petit loin de Paris ; une vivante (Léa MAZAUD, née en 1990, avec
 * un recensement) et une fiche confidentielle (Hortense VALOMBRE : servante, apprentie, en nourrice — jamais montrée).
 *  1. les 10 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), a sa 📐 mise en page, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 🏛️ la place dans la société ; 🧭 le rayon de sa vie ; 👨‍👩‍👧‍👦 la famille à chaque âge ; 🌩️ les crises (et « Sujets délicats ») ;
 *  4. 💔 veuvage et remariage ; 🕯️ orphelins et qui les a recueillis ; 🍼 nourrices ; 🔨 apprentissage ; 🧹 en service ; 🔗 cousins ;
 *  5. le serveur ne donne rien de la vivante ni de la confidentielle ; 6. réglages gardés (genealogie-tresors-lot29e) ;
 *  7. 390 px, clair et sombre ; 8. consultation : lecture seule, rien n'est envoyé ; 9. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'place-societe': 'decouvrir', 'rayon-vie': 'lieux', 'famille-chaque-age': 'decouvrir', 'ce-qu-il-a-traverse': 'memoire', 'veuvage-remariage': 'memoire',
    'orphelins-famille': 'memoire', nourrices: 'memoire', apprentissage: 'decouvrir', 'en-service': 'decouvrir', 'mariages-cousins': 'decouvrir'};
const KEYS = Object.keys(GROUPS);
const LEAK = /\bLéa\b|Hortense|\b1990\b/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/relations_reseau.php'; $p = db(); rs_schema($p);
            $t = function ($g, $scope = 'person') use ($p) { $id = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='$scope' LIMIT 1")->fetchColumn();
                if (!$id) { $p->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,is_custom,is_active) VALUES(?,?,?,?,1,1)")->execute([$scope, 'l29e-' . strtolower($g), ['APPR' => 'Apprentissage', 'RESI' => 'Résidence', 'OCCU' => 'Profession'][$g] ?? $g, $g]); $id = (int) $p->lastInsertId(); }
                return $id; };
            $p->exec('UPDATE persons SET is_start=0');
            $p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(9101,'Treignac','Corrèze','France',45.5367,1.7958),(9102,'Paris','Paris','France',48.8566,2.3522),(9103,'Limoges','Haute-Vienne','France',45.8336,1.2611),(9104,'Tulle','Corrèze','France',45.2658,1.7722)");
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[2001,'Antoine','MAZAUD','male',0,0],[2002,'Marie','LACOMBE','female',0,0],[2003,'Pierre','MAZAUD','male',0,0],[2004,'Jeanne','MAZAUD','female',0,0],[2005,'Odette','VALOMBRE','female',0,0],
                [2006,'Jean-Paul','MAZAUD','male',1,0],[2007,'Léa','MAZAUD','female',0,0],[2008,'Louise','DURAND','female',0,0],[2009,'Hortense','VALOMBRE','female',0,1],[2010,'Paul','DURAND','male',0,0],
                [2011,'Lucie','DURAND','female',0,0],[2012,'Jean','DURAND','male',0,0],[2013,'Louis','LACOMBE','male',0,0],[2014,'Louis','MAZAUD','male',0,0]] as [$id, $f, $l, $g, $st, $pr]) { $per->execute([$id, $f, $l, $g, $id === 2007 ? 'living' : 'deceased', $st, $pr]); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $t('MARR', 'family'); $R = $t('RESI'); $A = $t('APPR');
            foreach ([[2001,'1820-02-10',9101,'1880-05-04',9101],[2002,'1825-03-03',9101,'1860-03-01',9101],[2003,'1850-04-12',9101,'1920-01-01',9102],[2004,'1853-08-08',9101,'1930-01-01',9102],[2005,'1830-01-01',9104,'1900-01-01',9101],
                [2006,'1880-06-15',9102,'1950-03-03',9102],[2007,'1990-06-15',9102,null,null],[2008,'1855-05-05',9102,'1925-01-01',9102],[2009,'1860-01-01',9101,'1940-01-01',9102],[2010,'1850-01-01',9101,'1915-07-07',9102],
                [2011,'1882-02-02',9102,'1960-01-01',9102],[2012,'1825-01-01',9101,'1890-01-01',9101],[2013,'1815-01-01',9101,'1885-01-01',9101],[2014,'1882-02-01',9102,'1883-01-10',9101]] as [$id, $b, $pl, $d, $dpl]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $dpl, '']); } }
            foreach ([[2001,1850,9101,'cultivateur'],[2003,1875,9102,'menuisier'],[2004,1870,9102,'servante'],[2009,1880,9102,'servante'],[2012,1850,9101,'journalier'],[2013,1840,9101,'notaire'],[2010,1875,9102,'menuisier']] as [$id, $y, $pl, $w]) { $ev->execute(['person', $id, null, $O, (string) $y, $y, "$y-01-01", $pl, $w]); }
            $ev->execute(['person', 2003, null, $R, '1878', 1878, '1878-01-01', 9102, '']);
            foreach ([[2003,1864],[2010,1866],[2009,1874]] as [$id, $y]) { $ev->execute(['person', $id, null, $A, (string) $y, $y, "$y-10-01", 9103, 'menuisier']); }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[601,2001,2002,[2003,2004]],[602,2001,2005,[]],[603,2003,2008,[2006,2014]],[604,2010,2004,[2011]],[605,2006,2011,[2007]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            foreach ([[601,'1845-06-01',9104],[602,'1862-05-10',9101],[603,'1878-09-14',9102],[604,'1880-02-02',9102],[605,'1905-04-14',9102]] as [$f, $d, $pl]) { $ev->execute(['family', null, $f, $M, $d, (int) substr($d, 0, 4), $d, $pl, '']); }
            $p->exec("UPDATE events SET signed1=1, signed2=0 WHERE family_id=601");
            // 📜 l'inventaire d'Antoine
            $p->exec("INSERT INTO probate_inventories(id,person_id,date_text,year,notary,place_text,currency) VALUES(91,2001,'12 juin 1880',1880,'Maître Valombre','Treignac','franc')");
            $it = $p->prepare('INSERT INTO probate_items(inventory_id,room,category,description,quantity,value,position) VALUES(?,?,?,?,?,?,?)');
            foreach ([[91,'Étable','betail','Deux vaches','2',600,0],[91,'Chambre','meubles','Un lit garni','1',50,1]] as $r) { $it->execute($r); }
            // 🏠 les recensements : Jeanne chez sa grand-mère (1861), servante à Paris (1872) ; la vivante et la confidentielle
            $cr = $p->prepare('INSERT INTO census_records(id,year,place_id,address) VALUES(?,?,?,?)'); $cm = $p->prepare('INSERT INTO census_members(census_id,person_id,display_name,occupation,employer,household_position,is_primary) VALUES(?,?,?,?,?,?,?)');
            foreach ([[71,1861,9101,'Le bourg'],[72,1872,9102,'rue du Bac'],[73,2011,9102,''],[74,1881,9102,'']] as $r) { $cr->execute($r); }
            foreach ([[71,null,'Catherine LACOMBE','','','chef',1],[71,2004,'Jeanne MAZAUD','','','petite-fille',0],[72,2004,'Jeanne MAZAUD','servante','Maître LACOMBE','domestique',0],[73,2007,'Léa MAZAUD','','','fille',0],[74,2009,'Hortense VALOMBRE','servante','Maître DURAND','domestique',0]] as $r) { $cm->execute($r); }
            // 🤝 le réseau : la tutelle de Jeanne, le maître d'apprentissage de Pierre ; 🍼 les placements
            $p->exec("INSERT INTO person_relations(person_id,other_id,other_name,rel_type,year_from,place_id) VALUES(2004,2013,'','tuteur',1860,9101),(2003,NULL,'Étienne DURAND','maitre_apprentissage',1864,9103),(2009,NULL,'Maître DURAND','employeur',1881,9102)");
            $p->exec("INSERT INTO child_placements(person_id,kind,start_year,place_text,lat,lon,origin_text,origin_lat,origin_lon,nurse_name,wage_text) VALUES(2006,'nourrice',1880,'Treignac',45.5367,1.7958,'Paris',48.8566,2.3522,'Rose DURAND','25 francs par mois'),(2009,'nourrice',1860,'Tulle',45.2658,1.7722,'Treignac',45.5367,1.7958,'Hortense nourrice','')");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29e && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot29e'); localStorage.removeItem('genealogie-tresors-reglages'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(1000); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const download = async (label, re) => { const dl = p.waitForEvent('download', {timeout: 15000}); await p.click('[data-tr-page] .page-header [data-tr-export]'); await p.click(`.ui-actmenu-i:has-text("${label}")`); const d = await dl;
            assert.match(d.suggestedFilename(), re); return fs.readFileSync(await d.path()); };
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(700); };
        const pick = async id => { await p.selectOption('[data-l21-form] [name=p]', String(id)); await sleep(800); };
        const txt = sel => p.$$eval(sel, l => l.map(e => e.textContent).join(' | '));

        await t('les 10 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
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
                    await open(k); const tx = await allText();
                    if (tx.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(tx, k); if (/Personne #|fiche n°/.test(tx)) bad.push(`${k} : un numéro de fiche`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                    if (!await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function')) bad.push(`${k} : pas de 📐 mise en page`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('le serveur ne donne rien de la vivante ni de la fiche confidentielle', async () => {
            const r = await p.evaluate(() => window.LCNDA_APP.api('tresor29e', {what: 'life'}));
            const ids = JSON.stringify([...r.census.map(x => x.p), ...r.placements.map(x => x.p), ...r.relations.map(x => x.p), ...r.signed.map(x => x.p)]);
            assert.ok(!/2007|2009/.test(ids), 'ni Léa ni Hortense : ' + ids); noLeak(JSON.stringify(r), 'tresor29e');
            assert.ok(r.signed.some(x => x.p === 2001 && x.s === 1) && r.signed.some(x => x.p === 2002 && x.s === 0));
            assert.ok(r.crises.some(c => c.title === 'Choléra de 1832' && c.places.includes(9101)), 'le choléra de 1832 touche Treignac');
            assert.ok(r.crises.some(c => /Choléra de 1832 à Paris/.test(c.title) && c.places.includes(9102) && !c.places.includes(9101)), 'le choléra de Paris : Paris seulement');
            assert.equal(r.census.find(x => x.p === 2004 && x.y === 1861).head, 'Catherine LACOMBE');
        });

        await t('🏛️ la place dans la société : métier, signature, inventaire, village', async () => {
            await open('place-societe'); await pick(2001);
            assert.equal(await p.$eval('[data-soc-level]', e => e.dataset.socLevel), '2');
            const c = await txt('[data-soc-clues]'); assert.match(c, /cultivateur → « Les petits paysans et artisans »/); assert.match(c, /Il a signé son acte de mariage/); assert.match(c, /inventaire après décès \(1880\) : 650 F ≈ .*d’aujourd’hui/);
            assert.ok(await p.$('[data-soc-clues] a[href]'), 'la source du Convertisseur d’autrefois ↗');
            assert.match(await txt('[data-soc-village]'), /À Treignac, \d+ fiches de la famille[\s\S]*Ceux qui louent leurs bras : \d+[\s\S]*Les notables : \d+[\s\S]*Il était mieux placé que \d+ %/);
            assert.ok(await p.$('[data-l29e-chart] svg'));
            await pick(2002); assert.match(await txt('[data-soc-clues]'), /Elle n’a pas signé/);
            const csv = String(await download('Tableau (CSV)', /place-dans-la-societe\.csv/)); assert.match(csv, /Elle n’a pas signé/);
        });

        await t('🧭 le rayon de sa vie : le plus loin, comparé aux enfants', async () => {
            await open('rayon-vie'); await pick(2001);
            assert.match(await txt('[data-ray-head]'), /Le plus loin : Tulle, à 30 km de Treignac \(au sud\)/);
            assert.match(await txt('[data-ray-cmp]'), /Pierre MAZAUD est allé plus loin : 3\d\d km/);
            assert.match(await txt('[data-ray-others]'), /Jean-Paul MAZAUD \(petit-enfant\)/);
            await seg('cmp', 'enfants'); assert.doesNotMatch(await txt('[data-tr-body]'), /petit-enfant\)/);
        });

        await t('👨‍👩‍👧‍👦 la grande famille à chaque âge : le plus entouré, les noms à un âge', async () => {
            await open('famille-chaque-age'); await pick(2001);
            assert.match(await txt('[data-age-top]'), /Le plus entouré à \d+ ans \(1\d\d\d\) : \d+ proches en vie/);
            await p.$eval('[data-l21-form] [name=age]', e => { e.value = '35'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(800);
            assert.match(await txt('[data-age-at]'), /À 35 ans \(1855\) : 3 proches en vie/);
            const n = await txt('[data-age-names]'); assert.match(n, /Conjoint : Marie LACOMBE/); assert.match(n, /Enfants : Pierre MAZAUD, Jeanne MAZAUD/);
            const csv = String(await download('Tableau (CSV)', /famille-a-chaque-age\.csv/)); assert.match(csv, /Petits-enfants/);
        });

        await t('🌩️ ce qu’il a traversé : les crises de sa vie, son âge, et « Sujets délicats »', async () => {
            await open('ce-qu-il-a-traverse'); await pick(2001);
            const l = await txt('[data-cr-list]'); assert.match(l, /Choléra de 1832 \(1832\) : il avait 12 ans/); assert.match(l, /Guerre franco-prussienne[\s\S]*il avait 50 ans/); assert.doesNotMatch(l, /Choléra de 1832 à Paris/);
            assert.ok(await p.$('[data-cr="guerre"]')); assert.ok(await p.$('[data-cr-list] a[href^="http"]'), 'la source ↗');
            await pick(2003); assert.match(await txt('[data-cr-list]'), /Guerre franco-prussienne[\s\S]*il avait 20 ans — en âge d’être mobilisé/);
            await p.evaluate(() => window.LCNDA_EXT.tresorPrefs.write({'ce-qu-il-a-traverse': {wars: true, ills: true}}));
            await open('ce-qu-il-a-traverse'); await pick(2001);
            assert.equal(await p.$('[data-cr="guerre"]'), null); assert.equal(await p.$('[data-cr="épidémie"]'), null); assert.match(await txt('[data-cr-hidden]'), /les guerres et les épidémies/);
            assert.match(await txt('[data-cr-list]'), /Crise des subsistances/);
            await p.evaluate(() => window.LCNDA_EXT.tresorPrefs.write({}));
        });

        await t('💔 veuvage et remariage : une personne, puis toute la famille', async () => {
            await open('veuvage-remariage'); await pick(2001);
            assert.match(await txt('[data-wd-list]'), /Antoine MAZAUD devient veuf à 40 ans \(1860\), à la mort de Marie LACOMBE\. Il reste 2 enfants de moins de 15 ans : Pierre \(10 ans\) et Jeanne \(7 ans\)\. Il se remarie 2 ans plus tard avec Odette VALOMBRE\./);
            await pick(2005); assert.match(await txt('[data-wd-list]'), /Odette VALOMBRE devient veuve à 50 ans \(1880\)[\s\S]*Elle reste veuve 20 ans, jusqu’à sa mort/);
            await seg('mode', 'tous'); assert.match(await txt('[data-wd-head]'), /^\d+ veuvages dans la famille/); assert.match(await txt('[data-wd-stat]'), /Les veufs de la famille se remariaient en moyenne au bout de/);
            await seg('mode', 'un');
        });

        await t('🕯️ les orphelins : qui ils ont perdu, et qui les a recueillis', async () => {
            await open('orphelins-famille');
            const c = await txt('[data-or="2002"]');
            assert.match(c, /En 1860, à la mort de Marie LACOMBE, ses enfants perdent leur mère : Pierre MAZAUD \(10 ans\) et Jeanne MAZAUD \(7 ans\)/);
            assert.match(c, /Tuteur ou tutrice de Jeanne : Louis LACOMBE/); assert.match(c, /Recensement de 1861 : Jeanne vit chez Catherine LACOMBE \(petite-fille\)/);
            assert.match(c, /Son père, Antoine MAZAUD, était encore en vie et s’est remarié\(e\) en 1862 avec Odette VALOMBRE/);
            await seg('max', '15'); assert.match(await txt('[data-or-head]'), /^\d+ enfants de la famille ont perdu un parent avant 15 ans/);
        });

        await t('🍼 les nourrices : le placement, la distance, et la piste du tout-petit', async () => {
            await open('nourrices');
            assert.match(await txt('[data-nu="placed"]'), /Jean-Paul MAZAUD est mis en nourrice en 1880 à Treignac chez Rose DURAND\. À 3\d\d km de chez ses parents\. Salaire : 25 francs par mois/);
            assert.match(await txt('[data-nu="maybe"]'), /Louis MAZAUD, né à Paris, est mort tout petit à Treignac/);
            await seg('what', 'sur'); assert.equal(await p.$('[data-nu="maybe"]'), null);
            await seg('what', 'tout');
            await p.evaluate(() => window.LCNDA_EXT.tresorPrefs.write({nourrices: {kidsDead: true}}));
            await open('nourrices'); assert.equal(await p.$('[data-nu="maybe"]'), null, 'enfants morts jeunes cachés'); await p.evaluate(() => window.LCNDA_EXT.tresorPrefs.write({}));
        });

        await t('🔨 l’apprentissage : l’âge, le maître, le trajet, les compagnons', async () => {
            await open('apprentissage');
            const c = await txt('[data-ap="2003"]');
            assert.match(c, /Pierre MAZAUD entre en apprentissage en 1864 \(14 ans\) à Limoges\. Métier : menuisier\. Chez Étienne DURAND\. Le trajet : \d+ km au nord-ouest de Treignac/);
            assert.match(c, /Ses compagnons dans la famille : Paul DURAND/);
            assert.ok(await p.$('[data-l29e-chart] svg'), 'la petite carte');
        });

        await t('🧹 en service : la servante, la maison, le recensement', async () => {
            await open('en-service');
            assert.match(await txt('[data-sv-head]'), /^(Une personne de la famille a été en service\.|\d+ personnes de la famille ont été en service, dont \d+ femmes?\.)/);
            const c = await txt('[data-sv="2004"]'); assert.match(c, /1870 \(17 ans\) servante à Paris/); assert.match(c, /1872 \(19 ans\) servante, domestique chez Maître LACOMBE à Paris \(recensement\)/);
        });

        await t('🔗 les mariages entre cousins : le lien, les degrés, la dispense, le lien double', async () => {
            await open('mariages-cousins');
            const v = await p.$$eval('[data-l21-form] [name=c] option', l => l.find(o => /Jean-Paul MAZAUD & Lucie DURAND \(1905\)/.test(o.textContent))?.value); assert.ok(v, 'le couple de cousins est proposé');
            await p.selectOption('[data-l21-form] [name=c]', v); await sleep(800);
            const c = await txt('[data-co-text]');
            assert.match(c, /Jean-Paul MAZAUD et Lucie DURAND sont cousins germains : leur ancêtre commun est Antoine MAZAUD et Marie LACOMBE/);
            assert.match(c, /parents au 2e degré\. Au compte du Code civil : au 4e degré/); assert.match(c, /dispense de consanguinité/);
            assert.match(c, /3 générations plus haut, ils ont 6 ancêtres au lieu de 8/); assert.match(c, /0\.0625 \(1 chance sur 16/);
            assert.match(await p.$eval('[data-l29e-chart] svg', e => e.textContent), /Antoine MAZAUD[\s\S]*Pierre MAZAUD[\s\S]*Jeanne MAZAUD/);
            const r = await preview(); assert.equal(r.pages, 2); assert.match(r.text, /cousins germains/);
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('rayon-vie'); await seg('cmp', 'enfants'); await sleep(500);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29e') || ''), /"rayon-vie":\{[^}]*"cmp":"enfants"/);
            await open('rayon-vie'); assert.equal(await p.$eval('[data-seg="cmp"] [aria-pressed="true"]', e => e.dataset.v), 'enfants');
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(s.split("'genealogie-tresors-lot29e'").length, 2, f + ' : une seule fois'); }
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('.h-l29e-wrap') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29e && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const tx = await allText(), m = tx.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                const r = await p.evaluate(() => window.LCNDA_APP.api('tresor29e', {what: 'life'}).then(x => JSON.stringify(x))); if (LEAK.test(r)) bad.push('le serveur en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29e && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot29e.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 180, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29e, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('mariages-cousins')); await p2.waitForSelector('[data-co-text]', {timeout: 20000}); await p2.waitForTimeout(800);
            assert.match(await p2.$eval('[data-co-text]', e => e.textContent), /their common ancestor is/);
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('veuvage-remariage')); await p2.waitForSelector('[data-wd-list]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /became a widow/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 29 (E, comprendre leur vie) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
