#!/usr/bin/env node
/* ✨ Trésors — lot 26 (assets/js/heritage-tresors-lot26.js, -lot26b.js, -lot26c.js, lib/tresors_lot26.php) :   node tests/test-tresors-lot26.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE) ; un parrain, une langue, des animaux,
 * un vieux document, un objet de famille (« à qui il ira » : Bernard), une recette.
 *  1. les 22 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ; les 3 anciens sont améliorés ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. ce que chacun montre : vies jusqu'en 1789, bras, distances, boussole, parrain, animaux, langue, musée, recette, dictée corrigée,
 *     calcul vérifié, cartes de conversation, ⤓ CSV ;
 *  4. 📓 le carnet : une page, ↶ Annuler la suppression, ⤓ le fichier, fusion d'un fichier reçu sans doublon, ↶ Annuler la fusion ;
 *  5. les anciens améliorés : 🎁 à qui je transmets (↶), 🧑 l'ancêtre moyen, 🎵 la mélodie ;
 *  6. réglages gardés (genealogie-tresors-lot26, dans la liste des réglages) ; 7. 390 px, clair et sombre ;
 *  8. consultation : lecture seule, rien n'est envoyé, ni « à qui il ira » ni le carnet ; 9. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'theatre-papier': 'creer', 'tableau-periodique': 'creer', constellation: 'decouvrir', 'carte-tresor': 'lieux', 'frise-marcher': 'creer', 'cahier-ecriture': 'creer', 'cartes-conversation': 'jouer',
    'vies-de': 'decouvrir', 'bras-croises': 'decouvrir', 'distance-amour': 'lieux', 'jours-marche': 'lieux', 'boussole-origines': 'lieux', 'annee-travail': 'decouvrir', 'potager-autrefois': 'decouvrir',
    'dictee-certificat': 'jouer', 'calcul-ancien': 'jouer', 'arbre-parrains': 'decouvrir', 'arbre-animaux': 'memoire', 'langues-famille': 'lieux', 'musee-famille': 'memoire', 'carnet-cousins': 'memoire', 'arbre-recette': 'memoire'};
const KEYS = Object.keys(GROUPS), OLD = ['objets-famille', 'famille-chiffres', 'musique'];
const LEAK = /\bLéa\b|Hortense|\b1993\b/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/tresors.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $has = fn($tb) => (bool) $p->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$tb'")->fetchColumn();
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-01-01',1,'2015-01-01']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $ev->execute(['person', 1001, null, $O, '1890', 1890, '1890-01-01', 2, '', 'meunier', '']);
            $ev->execute(['person', 1006, null, $O, '1860', 1860, '1860-01-01', 2, '', 'cultivateur', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 503, $M, '12 mai 1862', 1862, '1862-05-12', 6, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            // 🤝 Antoine LACOMBE, parrain de son petit-fils Jean ; Léa (vivante) marraine de Paul : jamais montrée
            $jb = (int) $p->query("SELECT id FROM events WHERE person_id=1000 AND event_type_id=$B")->fetchColumn(); $pb = (int) $p->query("SELECT id FROM events WHERE person_id=1012 AND event_type_id=$B")->fetchColumn();
            if ($has('event_witnesses')) { $w = $p->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)'); $w->execute([$jb, 1008, 'parrain']); $w->execute([$pb, 1010, 'marraine']); }
            // 🗣 les langues
            if ($has('person_languages')) { $l = $p->prepare('INSERT INTO person_languages(person_id,language) VALUES(?,?)'); $l->execute([1001, 'occitan']); $l->execute([1010, 'breton']); }
            // 🐾 les animaux
            if ($has('pets')) { $pt = $p->prepare('INSERT INTO pets(id,data_json,sire_id,dam_id) VALUES(?,?,?,?)');
                $pt->execute([1, json_encode(['name' => 'Ramoneur', 'species' => 'chien', 'birth_date' => '1920', 'owners' => [['person_id' => 1000]]]), null, null]);
                $pt->execute([2, json_encode(['name' => 'Bergère', 'species' => 'chien', 'birth_date' => '1921', 'owners' => [['person_id' => 1010]]]), null, null]);
                $pt->execute([3, json_encode(['name' => 'Fidèle', 'species' => 'chien', 'birth_date' => '1926']), 1, 2]); }
            // 🏛 un vieux document relié à Pierre, un autre relié à Léa (jamais montré)
            $md = $p->prepare("INSERT INTO media(id,title,description,media_type,filename,thumbnail,date_text) VALUES(?,?,?,'image',?,?,?)");
            $md->execute([900, 'Acte de mariage de Pierre', 'Le registre de Treignac', 'img001.png', 'img001.png', '20 juin 1885']); $md->execute([901, 'Photo de Léa', '', 'img002.png', 'img002.png', '1800']);
            $ml = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)"); $ml->execute([900, 1001]); $ml->execute([901, 1010]);
            // 🏺 un objet de famille, et à qui il ira (Bernard : jamais en consultation)
            if ($has('family_objects')) { $p->exec("INSERT INTO family_objects(id,title,kind,description) VALUES(77,'Horloge comtoise','meuble','La grande horloge de la cuisine')");
                tresor_save($p, ['kind' => 'object_to', 'title' => 'Horloge comtoise', 'body' => 'pour ses 18 ans', 'data' => ['object_id' => 77, 'to_text' => 'Bernard']]); }
            // 🥘 une recette de Marie
            tresor_save($p, ['kind' => 'recipe', 'title' => 'Le clafoutis de Marie', 'body' => 'Battre les œufs.', 'data' => ['from' => '1002', 'story' => 'On le faisait en juin.']]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L26 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot26'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(700); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const body = () => p.$eval('[data-tr-page]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text')].map(x => x.textContent).join(' '));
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
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(700); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les 22 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double ; les anciens sont améliorés', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            assert.deepEqual(await p.evaluate(o => o.filter(k => !window.LCNDA_EXT.tresorFeatures.find(f => f.key === k)?.__l26), OLD), [], 'les anciens sont améliorés');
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
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('⏳ 🤱 💞 🥾 🧭 🗓 🥕 : ce que chacun montre, avec les vraies dates et les vrais lieux', async () => {
            await open('vies-de'); await p.fill('[data-lv-form] [name=y]', '1840'); await sleep(200);
            assert.match(await p.$eval('[data-lv-n]', e => e.textContent), /3 vies/); assert.match(await body(), /Pierre MAZAUD/); assert.ok(await p.$('[data-lv-all] tbody tr'));
            await open('bras-croises'); assert.match(await p.$eval('[data-arms-best]', e => e.textContent), /dans ses bras/); assert.match(await body(), /Jean MAZAUD|Louis MAZAUD|Paul MAZAUD/);
            let csv = String(await download('CSV', /vies-croisees\.csv/)); noLeak(csv, 'CSV des bras');
            await open('distance-amour'); assert.match(await body(), /km/); assert.match(await body(), /Pierre MAZAUD ♥ Marie LACOMBE/);
            csv = String(await download('CSV', /distance-amour\.csv/)); assert.match(csv, /Treignac|Chamberet|Eymoutiers/);
            await open('jours-marche'); assert.match(await body(), /jours? de marche|h de marche/);
            await open('boussole-origines'); assert.match(await body(), /ancêtres placés/);
            await open('annee-travail'); const b = await body(); assert.match(b, /janvier/i); assert.match(b, /Moudre|moudre|Battre|Labourer/);
            await open('potager-autrefois'); assert.match(await body(), /pomme de terre|chou/);
        });

        await t('🤝 🐾 🗣 🏛 🥘 : les données de l’app, sans la vivante', async () => {
            await open('arbre-parrains'); let b = await body(); assert.match(b, /Antoine LACOMBE/); assert.match(b, /son grand-père/); noLeak(b, 'parrains');
            await open('arbre-animaux'); b = await body(); assert.match(b, /Fidèle/); assert.match(b, /Ramoneur/); noLeak(b, 'animaux');
            await open('langues-famille'); b = await body(); assert.match(b, /occitan/); assert.doesNotMatch(b, /breton/);
            await open('musee-famille'); b = await body(); assert.match(b, /Acte de mariage de Pierre/); assert.match(b, /Horloge comtoise/); assert.doesNotMatch(b, /Photo de Léa/);
            const r = await preview(); assert.match(r.text, /Acte de mariage/);
            await open('arbre-recette'); b = await body(); assert.match(b, /Le clafoutis de Marie/); assert.match(b, /Marie LACOMBE/); assert.match(b, /Jean MAZAUD/); assert.match(b, /transmise/);
        });

        await t('📝 🧮 💬 ⚗️ ✨ ✒️ 🎭 👣 🏴‍☠️ : jouer et fabriquer', async () => {
            let csv; await open('dictee-certificat'); assert.ok(await p.$('[data-dc-source] a[href^="https://fr.wikisource.org/"]'), 'la source ↗');
            await p.fill('[data-dc-typed]', 'M. Seguin n’avait jamais eu de bonheur avec ses chevres.'); await p.click('[data-dc-check]'); await sleep(200);
            const res = await p.$eval('[data-dc-result]', e => e.innerHTML); assert.match(res, /h-l26-bad/); assert.match(res, /chèvres/); assert.match(res, /fautes/);
            await open('calcul-ancien'); const q = await p.$eval('[data-cc="1"]', e => e.textContent); const m = q.match(/font (\d+) livres et (\d+) sous/); assert.ok(m, q);
            await p.fill('[data-cc="1"] [data-cc-in]', String(m[1] * 240 + m[2] * 12)); await p.click('[data-cc="1"] [data-cc-check]'); assert.match(await p.$eval('[data-cc="1"] [data-cc-res]', e => e.textContent), /Juste/);
            await p.fill('[data-cc="1"] [data-cc-in]', '1'); await p.click('[data-cc="1"] [data-cc-check]'); assert.match(await p.$eval('[data-cc="1"] [data-cc-res]', e => e.textContent), /Pas tout à fait/);
            await open('cartes-conversation'); await p.click('[data-talk-draw]'); assert.ok(await p.$('[data-talk-card] .h-l26-card'));
            assert.match(await body(), /meunier|cultivateur|Autrefois/);
            await open('tableau-periodique'); assert.match(await body(), /Jm/); csv = String(await download('CSV', /tableau-periodique\.csv/)); assert.match(csv, /Jean MAZAUD/); noLeak(csv, 'CSV du tableau');
            await open('constellation'); assert.match(await body(), /étoiles/);
            await open('cahier-ecriture'); assert.match(await body(), /Pierre/);
            await open('theatre-papier'); assert.match(await body(), /personnages/i); assert.match(await body(), /Jean MAZAUD/);
            await open('frise-marcher'); assert.ok(await p.$('[data-walk-sum]')); assert.match(await body(), /Pas 1 sur/);
            await open('carte-tresor'); assert.ok(await p.$('[data-tm-list] li')); assert.match(await body(), /Treignac/);
        });

        await t('📓 le carnet : une page, ↶ Annuler, le fichier, la fusion sans doublon, ↶ Annuler la fusion', async () => {
            await open('carnet-cousins');
            await p.fill('[data-cb-form] [name=author]', 'Cousin Albert'); await p.fill('[data-cb-form] [name=body]', 'Les vacances à Treignac.'); await p.click('[data-cb-save]');
            await p.waitForSelector('[data-cb]'); assert.match(await body(), /Cousin Albert/);
            await p.click('[data-cb] [data-cb-del]'); await sleep(500); assert.equal(await p.$('[data-cb]'), null); await undo(); await p.waitForSelector('[data-cb]');
            const file = JSON.parse(String(await download('envoyer', /carnet-des-cousins-.*\.json/))); assert.equal(file.type, 'lcnda-carnet-cousins'); assert.equal(file.pages.length, 1);
            file.pages.push({uid: 'cousine-berthe-0001', author: 'Cousine Berthe', title: 'Le mariage', body: 'Il pleuvait.', color: '#ff0000', written_at: '2026-07-01'});
            const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'l26-')), 'carnet.json'); fs.writeFileSync(tmp, JSON.stringify(file));
            await p.setInputFiles('[data-cb-file]', tmp); await p.waitForFunction(() => document.querySelectorAll('[data-cb]').length === 2, null, {timeout: 10000});
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(e => /1 pages? ajoutée.*1 déjà là/.test(e.textContent)), null, {timeout: 10000});
            await undo(); await p.waitForFunction(() => document.querySelectorAll('[data-cb]').length === 1, null, {timeout: 10000});
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot26') || ''), /carnet-cousins/);
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot26') || ''), /Treignac\./, 'la page elle-même n’est pas dans les réglages');
        });

        await t('les anciens améliorés : 🎁 à qui je transmets (↶), 🧑 l’ancêtre moyen, 🎵 la mélodie', async () => {
            await open('objets-famille'); await p.waitForSelector('[data-transmets]'); assert.match(await p.$eval('[data-transmets]', e => e.textContent), /Bernard[\s\S]*Horloge comtoise/);
            await p.click('[data-tm-del]'); await p.waitForFunction(() => !/Bernard/.test(document.querySelector('[data-transmets]')?.textContent || 'Bernard'), null, {timeout: 10000});
            await undo(); await p.waitForFunction(() => /Bernard/.test(document.querySelector('[data-transmets]')?.textContent || ''), null, {timeout: 10000});
            await open('famille-chiffres'); await p.waitForSelector('[data-avg]'); assert.match(await p.$eval('[data-avg]', e => e.textContent), /Il s’appellerait/); noLeak(await p.$eval('[data-avg]', e => e.textContent), 'ancêtre moyen');
            await open('musique'); await p.waitForSelector('[data-mel-staff] svg'); assert.match(await p.$eval('[data-mel-staff]', e => e.textContent), /Jean/); noLeak(await p.$eval('[data-mel]', e => e.textContent), 'mélodie');
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('constellation'); await p.click('[data-seg="lab"] [data-v="ini"]'); await sleep(600);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot26') || ''), /"constellation":\{[^}]*"lab":"ini"/);
            await open('constellation'); assert.equal(await p.$eval('[data-seg="lab"] [aria-pressed="true"]', e => e.dataset.v), 'ini');
            for (const f of ['assets/js/app.js', 'api.php']) assert.match(fs.readFileSync(path.join(root, f), 'utf8'), /'genealogie-tresors-lot26'/, f);
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of [...KEYS, ...OLD]) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *, [data-l26-more] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante, ni « à qui il ira », ni carnet', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L26 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of [...KEYS, ...OLD]) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (/Bernard|Cousin Albert/.test(txt)) bad.push(`${k} : ce qui vient d’aujourd’hui`); }
                await open('objets-famille'); if (await p.$('[data-transmets], [data-obj-heir]')) bad.push('« à qui il ira » en consultation');
                await open('carnet-cousins'); if (await p.$('[data-cb-form], [data-cb]')) bad.push('le carnet en consultation');
                await open('cahier-ecriture'); if (await p.$('[data-l21-form] [name=own]')) bad.push('des mots à taper en consultation');
                const heirs = await p.evaluate(() => window.LCNDA_APP.api('tresors', {kind: 'object_to'}).then(r => r.items.length)); if (heirs) bad.push('le serveur donne « à qui il ira »');
                const cb = await p.evaluate(() => window.LCNDA_APP.api('tresor26', {what: 'carnet'}).then(r => r.pages.length)); if (cb) bad.push('le serveur donne le carnet');
                const w = await p.evaluate(() => window.LCNDA_APP.api('tresor26_write', {}, {method: 'POST', body: {op: 'save', page: {author: 'X', body: 'Y'}}}).then(() => 'écrit', e => e.message)); if (w === 'écrit') bad.push('le carnet s’écrit en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l.filter(u => !/tresor26_write/.test(u)), []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L26 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot26.js', 'heritage-tresors-lot26b.js', 'heritage-tresors-lot26c.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L26, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('vies-de')); await p2.waitForSelector('[data-lv-n]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /lives/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 26 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
