#!/usr/bin/env node
/* ✨ Trésors — lot 29 (G, noms et lignées : assets/js/heritage-tresors-lot29g.js, lib/tresors_lot29g.php) :   node tests/test-tresors-lot29g.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE), plus une famille sur cinq générations : Jean MAZAUD
 * (la personne de départ), ses parents Pierre MAZAUD et Marie Jeanne LACOMBE (appelée Jeanne, couturière, une signature repérée), ses
 * grands-parents nés à Chamberet, Auch et Eymoutiers, un cousin germain (Henri VALOMBRE) ; une vivante (Léa MAZAUD, née en 1993, avec un
 * autre prénom noté et une signature) et une fiche confidentielle (Hortense VALOMBRE) ; les régions des lieux.
 *  1. les 9 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), sans jamais la vivante ni la fiche confidentielle ;
 *  3. ce que chacun montre : les noms et leurs variantes, les parts (75 % / 25 %), les femmes (nom de jeune fille, métier, signature),
 *     les cousins par rang, le lien (cousin germain, ancêtres communs ; une vivante sous le nom tapé), les pièges de prénoms, la carte
 *     d'une branche (comptés sans être nommés), le berceau du nom (Chamberet, 100 ans), les ressemblances (ajout, impression, ↶ Annuler) ;
 *  4. réglages gardés (genealogie-tresors-lot29g, dans la liste des réglages ; jamais les noms tapés) ; 5. 390 px, clair et sombre ;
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
const GROUPS = {'livre-noms': 'decouvrir', 'origines-parts': 'lieux', 'femmes-lignee': 'memoire', 'nombre-cousins': 'decouvrir', 'affiche-lien': 'creer', 'prenoms-usage': 'outils', 'carte-branche': 'creer', 'berceau-nom': 'lieux', ressemblances: 'memoire'};
const KEYS = Object.keys(GROUPS), PRINTED = KEYS.filter(k => k !== 'ressemblances');
const LEAK = /\bLéa\b|Léonie|Hortense|\b1993\b/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $p->exec("UPDATE places SET state='Nouvelle-Aquitaine' WHERE county IN ('Corrèze','Haute-Vienne')"); $p->exec("UPDATE places SET state='Occitanie' WHERE county='Gers'"); $p->exec("UPDATE places SET state='Centre-Val de Loire' WHERE county='Eure-et-Loir'");
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie Jeanne','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1004,'Marie Louise','LACOMBE','female','deceased',0,0],[1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1],
                [1015,'Émile','VALOMBRE','male','deceased',0,0],[1016,'Henri','VALOMBRE','male','deceased',0,0]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],[1004,'1867-09-09',3,'1945-02-02'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],
                [1012,'1920-12-01',1,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-01-01',1,'2015-01-01'],[1015,'1862-02-02',5,'1930-03-03'],[1016,'1895-05-05',5,'1975-06-06']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $ev->execute(['person', 1002, null, $O, '1890', 1890, '1890-01-01', 3, '', 'couturière', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002,1004]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]],[506,1015,1004,[1016]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $nv = $p->prepare("INSERT INTO name_variants(person_id,type,first_name,last_name,position) VALUES(?,?,?,?,0)");
            $nv->execute([1002, 'usage', 'Jeanne', 'LACOMBE']); $nv->execute([1001, 'variant', '', 'MAZEAUD']); $nv->execute([1010, 'usage', 'Léonie', 'MAZAUD']);
            $md = $p->prepare("INSERT INTO media(id,title,media_type,filename,thumbnail,date_text,document_reference) VALUES(?,?,?,?,?,?,?)");
            $md->execute([9000, 'Acte de mariage', 'image', 'img001.png', '', '1885', '']); $md->execute([9001, 'Portrait', 'image', 'img002.png', '', '', '']);
            $p->exec('UPDATE persons SET portrait_media_id=9001 WHERE id IN (1002,1009)');
            $tag = $p->prepare("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(9000,?,0,0,50,50,'signature')"); $tag->execute([1002]); $tag->execute([1010]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29g && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L21t, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot29g'); localStorage.removeItem('genealogie-tresors-lot29g-donnees'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        /** ce que montre la page, sans les menus de choix (une vivante peut y être choisie, à l'écran seulement) */
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text')].map(x => x.textContent).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const svgText = () => p.$$eval('[data-tr-page] [data-tr-body] svg text', l => l.map(x => x.textContent).join(' '));
        const body = () => p.$eval('[data-tr-page] [data-tr-body]', e => e.textContent);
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
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(700); };

        await t('les 9 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('le serveur : autres noms, régions, signatures — jamais la vivante', async () => {
            const d = await p.evaluate(() => window.LCNDA_APP.api('tresor29g', {what: 'names'}));
            assert.ok(d.variants.some(v => v.p === 1002 && v.first === 'Jeanne')); assert.ok(d.variants.some(v => v.p === 1001 && v.last === 'MAZEAUD'));
            assert.equal(d.variants.some(v => v.p === 1010), false, 'pas les autres noms d’une vivante');
            assert.ok(d.signatures.some(s => s.p === 1002)); assert.equal(d.signatures.some(s => s.p === 1010), false, 'pas la signature d’une vivante');
            assert.equal(d.places['6'].state, 'Occitanie'); noLeak(JSON.stringify(d), 'tresor29g');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await shown();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (!PRINTED.includes(k)) continue;
                    if (!(await p.$('[data-tr-page] [data-tr-body] svg'))) bad.push(`${k} : aucun dessin`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('📚 le livre des noms : les noms de l’ascendance, leurs variantes, leurs lieux, ⤓ CSV', async () => {
            await open('livre-noms'); await p.waitForSelector('[data-ln-list] li');
            const l = await p.$eval('[data-ln-list]', e => e.textContent), first = await p.$eval('[data-ln-list] li', e => e.dataset.ln);
            assert.equal(first, 'mazaud', 'le nom le plus proche d’abord'); assert.match(l, /LACOMBE/); assert.match(l, /DURAND/); assert.match(l, /MAZEAUD/, 'la variante notée sur une fiche');
            const s = await svgText(); assert.match(s, /Le livre des noms/); assert.match(s, /porteurs du nom dans l’arbre/); assert.match(s, /Chamberet/);
            assert.match(s, /Il entre dans la lignée avec Marie Jeanne LACOMBE \(1865 – 1940\), à la génération 1/);
            const csv = String(await download('CSV', /livre-des-noms\.csv/)); assert.match(csv, /MAZEAUD/); noLeak(csv, 'CSV des noms');
            await seg('set', 'all'); assert.ok(await p.$('[data-ln-list] li[data-ln="valombre"]'), 'tous les noms : VALOMBRE aussi');
        });

        await t('🧩 mes origines en parts : 75 % / 25 %, côté du père et de la mère, par département', async () => {
            await open('origines-parts'); await p.waitForSelector('[data-op-list] tbody tr');
            const rows = await p.$$eval('[data-op-list] tbody tr', l => l.map(r => [...r.cells].map(c => c.textContent.trim())));
            assert.deepEqual(rows.map(r => [r[0], r[1], r[2], r[3]]), [['Nouvelle-Aquitaine', '75 %', '50 %', '25 %'], ['Occitanie', '25 %', '0 %', '25 %']]);
            assert.match(await svgText(), /pas un test ADN/);
            await seg('level', 'dep'); const r2 = await p.$$eval('[data-op-list] tbody tr', l => l.map(r => `${r.cells[0].textContent.trim()} ${r.cells[1].textContent.trim()}`));
            assert.deepEqual(r2, ['Corrèze 50 %', 'Gers 25 %', 'Haute-Vienne 25 %']);
            await pick('[name=who]', 1010); const r3 = await p.$$eval('[data-op-list] tbody tr', l => l.map(r => r.cells[0].textContent.trim()));
            assert.ok(r3.includes('Corrèze'), r3.join(', ')); noLeak(await shown(), 'origines depuis Léa'); noLeak((await preview()).text, 'origines depuis Léa (impression)');
        });

        await t('👩 les femmes de la lignée : nom de jeune fille, épouse, métier, signature ; de mère en mère', async () => {
            await open('femmes-lignee'); await p.waitForSelector('[data-fl-list] li');
            const l = await p.$eval('[data-fl-list]', e => e.textContent);
            assert.match(l, /Marie Jeanne LACOMBE/); assert.match(l, /Née LACOMBE · épouse MAZAUD/); assert.match(l, /Métier : couturière/); assert.match(l, /Anne DURAND/); assert.match(l, /Rose DURAND/);
            assert.match(l, /2 enfants, le premier à 25 ans/);
            assert.equal(await p.$$eval('[data-fl-sig]', x => x.length), 1, 'la signature de Marie Jeanne, pas celle de la vivante');
            assert.match(await p.$eval('[data-fl-sum]', e => e.textContent), /3 femmes · 1 avec un métier noté · 1 avec une signature/);
            assert.ok(await p.$('[data-tr-page] [data-tr-body] svg image[href^="data:image/png"]'), 'la signature sur la page à imprimer');
            await seg('set', 'meres'); const l2 = await p.$$eval('[data-fl-list] li b', x => x.map(b => b.textContent)); assert.deepEqual(l2, ['Marie Jeanne LACOMBE', 'Rose DURAND']);
        });

        await t('🔢 le nombre de cousins : par rang, connus et estimés ; depuis une vivante, rien de nommé', async () => {
            await open('nombre-cousins'); await p.waitForSelector('[data-nc-rows] tbody tr');
            const known = await p.$$eval('[data-nc-rows] tbody tr', l => l.map(r => r.cells[1].textContent.trim().split(/\s/)[0]));
            assert.deepEqual(known.slice(0, 2), ['1', '1'], 'Louis, et le cousin germain Henri');
            assert.match(await p.$eval('[data-nc-g="2"]', e => e.textContent), /Cousins germains/);
            await p.evaluate(() => { document.querySelector('[data-nc-g="2"] details').open = true; }); assert.match(await p.$eval('[data-nc-g="2"]', e => e.textContent), /Henri VALOMBRE/);
            await seg('kids', '3'); assert.match(await p.$eval('[data-nc-g="2"]', e => e.textContent), /~12/, '2 × (3 − 1) × 3 cousins germains');
            await pick('[name=who]', 1010); const g1 = await p.$eval('[data-nc-g="1"]', e => e.textContent); assert.match(g1, /dont 1 d’aujourd’hui/); noLeak(await shown(), 'cousins de Léa');
        });

        await t('🔗 l’affiche de notre lien : cousins germains, les ancêtres communs, une vivante sous le nom tapé', async () => {
            await open('affiche-lien'); await p.waitForSelector('[data-al-term]');
            assert.equal(await p.$eval('[data-tr-page] [name=b]', e => e.value), '1016', 'par défaut, un cousin');
            assert.match(await p.$eval('[data-al-term]', e => e.textContent), /Henri VALOMBRE est cousin germain de Jean MAZAUD/);
            assert.match(await p.$eval('[data-al-why]', e => e.textContent), /descendent tous deux d’Antoine LACOMBE et Rose DURAND/);
            assert.match(await p.$eval('[data-al-why]', e => e.textContent), /parents au 4e degré/);
            assert.match(await svgText(), /Notre lien/); assert.match(await svgText(), /Marie Jeanne LACOMBE/);
            await pick('[name=b]', 1010); await p.fill('[data-tr-page] [name=lb]', 'Ma petite Lou'); await sleep(900);
            assert.match(await p.$eval('[data-al-term]', e => e.textContent), /Ma petite Lou est petite-fille de Jean MAZAUD/);
            const s = await svgText(); assert.match(s, /Ma petite Lou/); assert.match(s, /Paul MAZAUD/); noLeak(s, 'affiche avec Léa'); noLeak((await preview()).text, 'affiche avec Léa (impression)');
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29g') || ''), /petite Lou/, 'le nom tapé n’est pas dans les réglages');
        });

        await t('🏷 les prénoms d’usage : l’autre prénom noté, les sœurs qui s’appellent aussi Marie', async () => {
            await open('prenoms-usage'); await p.waitForSelector('[data-pu-list] li');
            const it = await p.$eval('[data-pu="1002"]', e => e.textContent);
            assert.match(it, /Aussi noté « Jeanne LACOMBE » \(prénom d’usage\)/); assert.match(it, /Ses sœurs s’appellent aussi Marie/); assert.match(it, /À chercher aussi sous : Jeanne LACOMBE/);
            assert.match(await svgText(), /Les conseils de recherche/);
            assert.equal(await p.$('[data-pu="1004"]'), null, 'l’ascendance seulement');
            await seg('set', 'all'); assert.ok(await p.$('[data-pu="1004"]'), 'tout l’arbre : sa sœur aussi');
            noLeak(await shown(), 'prénoms d’usage');
        });

        await t('🪪 la carte d’identité d’une branche : comptés sans être nommés, le berceau, recto et verso', async () => {
            await open('carte-branche'); await pick('[name=who]', 1008);
            const s = await p.$eval('[data-cb-sum]', e => e.textContent);
            assert.match(s, /LACOMBE/); assert.match(s, /9 dans l’arbre, dont 2 d’aujourd’hui/); assert.match(s, /Berceau : Treignac/); assert.match(s, /Générations : 5/);
            const sv = await svgText(); assert.match(sv, /CARTE D’IDENTITÉ DE BRANCHE/); assert.match(sv, /Document de fantaisie/); assert.match(sv, /<<BRANCHE<LACOMBE/); noLeak(sv, 'carte de branche');
        });

        await t('🏡 le berceau du nom : Chamberet, 100 ans, deux générations', async () => {
            await open('berceau-nom'); await seg('set', 'asc');
            assert.match(await p.$eval('[data-bn-place]', e => e.textContent), /Chamberet/);
            assert.match(await p.$eval('[data-bn-sentence]', e => e.textContent), /La lignée MAZAUD est restée environ 100 ans à Chamberet \(1830–1930\), sur 2 générations/);
            assert.match(await svgText(), /Treignac/);
        });

        await t('👀 les ressemblances : ajouter, voir côte à côte, imprimer sans la vivante, ↶ Annuler', async () => {
            await open('ressemblances'); assert.match(await body(), /Pas encore de ressemblance notée/);
            await pick('[name=a]', 1002); assert.ok(await p.$('[data-tr-page] [name=pa] option[value="portrait"]'), 'le portrait proposé');
            await pick('[name=b]', 1009); await p.click('[data-l29r-add]'); await p.waitForSelector('[data-l29r-list] .h-l29g-pair');
            assert.match(await p.$eval('[data-l29r-list]', e => e.textContent), /Marie Jeanne LACOMBE a les yeux de Rose DURAND/);
            assert.equal(await p.$$eval('[data-l29r-list] img[src^="data:image"]', l => l.length), 2, 'les deux photos');
            await pick('[name=a]', 1010); await pick('[name=b]', 1002); await p.fill('[data-tr-page] [name=words]', 'la même façon de rire'); await p.click('[data-l29r-add]'); await sleep(1200);
            assert.equal(await p.$$eval('[data-l29r-list] .h-l29g-pair', l => l.length), 2);
            const r = await preview(); assert.match(r.text.replace(/\s+/g, ' '), /Une personne d’aujourd’hui a la même façon de rire de Marie Jeanne ?LACOMBE/, 'la phrase, sur une ou deux lignes (tspan)'); noLeak(r.text, 'ressemblances (impression)');
            const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot29g-donnees') || '{}').ressemblances.pairs.length); assert.equal(kept, 2);
            await p.click('[data-l29r-list] .h-l29g-pair:last-child [data-l29r-del]'); await sleep(800); assert.equal(await p.$$eval('[data-l29r-list] .h-l29g-pair', l => l.length), 1);
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900);
            assert.equal(await p.$$eval('[data-l29r-list] .h-l29g-pair', l => l.length), 2, '↶ Annuler la remet');
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('origines-parts'); await seg('gens', '6');
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29g') || ''), /"origines-parts":\{[^}]*"gens":"6"/);
            await open('origines-parts'); assert.equal(await p.$eval('[data-tr-page] [data-seg="gens"] [aria-pressed="true"]', e => e.dataset.v), '6');
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(src.split("'genealogie-tresors-lot29g'").length - 1, 1, f + ' : une seule fois'); assert.equal(src.includes("'genealogie-tresors-lot29g-donnees'"), false, f + ' : pas les données tapées'); }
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
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29g && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('affiche-lien'); if (await p.$('[data-tr-page] [name=la]')) bad.push('un nom à taper en consultation');
                await open('ressemblances'); if (await p.$('[data-l29r-add], [data-l29r-del]')) bad.push('ajouter ou retirer en consultation');
                if ((await p.$$eval('[data-l29r-list] .h-l29g-pair', l => l.length).catch(() => 0)) !== 1) bad.push('la ressemblance avec la vivante ne doit pas paraître');
                await open('livre-noms'); if (await p.$('[data-ln-fetch]')) bad.push('chercher en ligne en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29g && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot29g.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 200, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29g, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('origines-parts')); await p2.waitForSelector('[data-op-list]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /Father’s side/);
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('affiche-lien')); await p2.waitForSelector('[data-al-term]', {timeout: 20000});
            await p2.selectOption('[data-tr-page] [name=b]', '1016'); await sleep(900); // l’étape d’avant a gardé la petite-fille dans les réglages
            assert.match(await p2.$eval('[data-al-term]', e => e.textContent), /Henri VALOMBRE is (the )?first cousin of Jean MAZAUD/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 29 (G) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
