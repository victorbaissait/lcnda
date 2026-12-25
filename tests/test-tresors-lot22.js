#!/usr/bin/env node
/* ✨ Trésors — lot 22 (assets/js/heritage-tresors-lot22.js, heritage-tresors-lot22b.js ; lib/tresors_lot22.php) :   node tests/test-tresors-lot22.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations
 * (jumeaux, homonymes, prénom repris), une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE),
 * des surnoms, des lettres, des écoles, des adresses, une maison, des rues et des lieux-dits, un remède noté sur une fiche.
 *  1. les 12 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine quelque chose, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle
 *     (le gâteau-arbre : la vivante par son prénom seulement, sans son année) ;
 *  3. 🔐 la bonne réponse ouvre l'énigme suivante, une mauvaise non ; 🏷 un surnom ajouté va dans les autres noms (↶ Annuler) ;
 *     📖 une page du livre d'or est gardée (↶ Annuler) ; 🌿 l'avertissement médical, à l'écran et à l'impression ; 💃 une histoire gardée ;
 *     🗺 placer un ancêtre puis ✓ Vérifier ; 🛣 sources ↗ et « pas installé » honnête ; ⤓ un export ; les réglages gardés (genealogie-tresors-lot22) ;
 *  4. 390 px, clair et sombre : rien ne déborde ; 5. consultation : lecture seule, rien n'est envoyé ; 6. toutes les phrases traduites ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'escape-game': 'jouer', 'marque-page': 'creer', 'lettres-retrouvees': 'memoire', surnoms: 'memoire', homonymes: 'decouvrir', 'atlas-ecoles': 'lieux',
    'carnet-bal': 'memoire', 'livre-or-maison': 'memoire', 'qui-habitait': 'jouer', 'rues-nom': 'lieux', remedes: 'memoire', 'gateau-arbre': 'creer'};
const KEYS = Object.keys(GROUPS);
/** jamais : la vivante (Léa MAZAUD, 1993), son surnom, sa lettre, son lycée ; la fiche confidentielle (Hortense VALOMBRE) */
const LEAK = /\bLéa\b|Hortense|Lélé|Carte de Léa|Lycée Léa|\b1993\b/;
const LEAK_CAKE = /Léa MAZAUD|Hortense|\b1993\b|Lélé/; // le gâteau : « Léa » seule, c'est son prénom (comme le calendrier perpétuel)

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/art_engine.php'; require_once 'lib/houses.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],[1004,'Louise','MAZAUD','female','deceased',0,0],
                [1005,'Jean','MAZAUD','male','deceased',0,0],[1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE dit BARRAL','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $R = $t('RESI'); $E = $t('EDUC'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',1,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],[1004,'1892-07-01',1,'1975-09-09'],[1005,'1888-01-05',1,'1889-02-02'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',3,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',1,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-05-05',1,'2015-05-05']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1005,1000,1003,1004]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', 'Rencontrés au bal de la Saint-Jean', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            $p->exec("INSERT INTO notes(entity_type,entity_id,title,body,created_at) VALUES('family',504,'Leur rencontre','Ils se sont rencontrés à la fête du village, en dansant la bourrée.',datetime('now')),('person',1010,'Bal de Léa','Léa danse le rock au bal.',datetime('now'))");
            foreach ([[1000,'3 rue Haute',1925],[1001,'3 rue Haute',1890],[1011,'3 rue Haute',1925],[1012,'12 place de l’Église',1950],[1013,'12 place de l’Église',1950],[1006,'5 chemin du Moulin',1870],[1007,'5 chemin du Moulin',1870],[1010,'8 rue Neuve',2020]] as [$id, $a, $y]) { $ev->execute(['person', $id, null, $R, (string) $y, $y, "$y-01-01", 1, $a, '', '']); }
            $ev->execute(['person', 1012, null, $E, '1932', 1932, '1932-09-01', 2, '', 'Collège de Chamberet', '']);
            $p->exec("INSERT INTO name_variants(person_id,type,first_name,source_note) VALUES(1000,'nickname','Le Grand Jeannot','Il était le plus grand du village'),(1010,'nickname','Lélé','')");
            $p->exec("INSERT INTO media(id,title,media_type,filename,thumbnail,date_text,transcription,correspondence_type,correspondent_json) VALUES(31,'Lettre du front','image','img031.png','img031.png','12 mars 1916','Ma chère Jeanne, je pense à toi tous les jours.','lettre','[{\"id\":1011,\"name\":\"Jeanne DURAND\"}]'),(32,'Carte de Léa','image','img032.png','img032.png','2010','Bisous','carte_postale','[{\"id\":1010,\"name\":\"Léa MAZAUD\"}]')");
            $p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(31,'person',1000),(32,'person',1010)");
            art_ensure($p);
            $p->exec("INSERT INTO items(type_key,person_id,title,date_text,year,place_id,data) VALUES('school_step',1000,'École de Treignac','1896 – 1902',1896,1,'{\"stype\":\"ecole\",\"date\":\"1896 – 1902\"}'),('diploma',1000,'Certificat d’études primaires','1902',1902,1,'{}'),('school_step',1010,'Lycée Léa','2005 – 2008',2005,5,'{\"stype\":\"lycee\"}')");
            houses_ensure($p); $p->exec("INSERT INTO houses(name,place_id,place_text,data_json) VALUES('La maison de la rue Haute',1,'Treignac','{\"meta\":{\"people\":[{\"id\":1000},{\"id\":1001}]}}')");
            $p->exec("CREATE TABLE IF NOT EXISTS ban_addresses (id INTEGER PRIMARY KEY AUTOINCREMENT, insee TEXT, street TEXT, street_key TEXT, house_key TEXT, number TEXT, lat REAL, lon REAL, ban_id TEXT, voie_id TEXT)");
            $p->exec("INSERT INTO ban_addresses(insee,street,street_key,house_key,number,lat,lon) VALUES('19269','Rue Pierre Mazaud','rue pierre mazaud','1','1',45.537,1.796),('19269','Impasse des Lacombe','impasse lacombe','2','2',45.538,1.797),('19269','Rue Haute','rue haute','3','3',45.536,1.795)");
            if (!$p->query("SELECT 1 FROM pragma_table_info('custom_block_defs') WHERE name='builtin'")->fetchColumn()) { $p->exec("ALTER TABLE custom_block_defs ADD COLUMN builtin TEXT NOT NULL DEFAULT ''"); }
            $p->exec("INSERT INTO custom_block_defs(uid,name,fields_json,builtin) VALUES('rec1','Recettes et savoir-faire','[{\"key\":\"r0\",\"type\":\"select\",\"label\":\"Sorte\"},{\"key\":\"r1\",\"type\":\"text\",\"label\":\"Nom\"},{\"key\":\"r2\",\"type\":\"person\",\"label\":\"Qui la faisait\"},{\"key\":\"r3\",\"type\":\"longtext\",\"label\":\"Ingrédients\"},{\"key\":\"r4\",\"type\":\"longtext\",\"label\":\"Étapes\"}]','recettes')");
            $bid = (int) $p->lastInsertId(); $p->exec("INSERT INTO custom_block_entries(block_id,person_id,data_json) VALUES($bid,1002,'{\"r0\":\"remède de grand-mère\",\"r1\":\"Tisane de tilleul\",\"r3\":\"tilleul, miel\",\"r4\":\"Infuser dix minutes.\"}'),($bid,1010,'{\"r0\":\"remède de grand-mère\",\"r1\":\"Tisane Lélé\",\"r4\":\"x\"}')");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L22 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot22'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(500); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const body = () => p.$eval('[data-tr-body]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text')].map(x => x.textContent).join(' '));
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(300); };
        const noLeak = (txt, what, re = LEAK) => { const m = String(txt).match(re); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les 12 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
            const names = await p.$eval('[data-tr-hub]', e => e.innerText); assert.doesNotMatch(names, /Personne #|fiche n°/);
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k);
                    const re = k === 'gateau-arbre' ? LEAK_CAKE : LEAK, txt = await allText();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k, re); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)', re); }
                    else if (!['livre-or-maison'].includes(k)) bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('ce que chacun montre vraiment (lettres, écoles, surnoms, homonymes, bal, rues, remèdes, gâteau)', async () => {
            await open('lettres-retrouvees'); assert.match(await body(), /Lettre du front/); assert.match(await body(), /Jeanne DURAND/);
            await open('atlas-ecoles'); let b = await body(); assert.match(b, /École de Treignac/); assert.match(b, /Collège de Chamberet/); assert.ok(await p.$('[data-sc-map] svg'), 'la carte'); assert.ok(await p.$('[data-sc-frise] svg'), 'la frise');
            await open('surnoms'); b = await body(); assert.match(b, /Le Grand Jeannot/); assert.match(b, /LACOMBE dit BARRAL|BARRAL/); assert.match(await p.$eval('[data-nick-tree]', e => e.textContent), /Le Grand Jeannot/);
            await open('homonymes'); b = await body(); assert.match(b, /Louis MAZAUD/); assert.match(b, /Louise MAZAUD/); assert.match(b, /Jumeaux/); assert.match(b, /Prénom repris/); assert.ok(await p.$('[data-dbl] svg'));
            await open('carnet-bal'); b = await body(); assert.match(b, /bourrée/); assert.match(b, /bal de la Saint-Jean/); assert.doesNotMatch(b, /rock au bal/);
            await open('rues-nom'); b = await body(); assert.match(b, /Rue Pierre Mazaud/); assert.match(b, /Impasse des Lacombe/); assert.doesNotMatch(b, /Rue Haute/);
            assert.ok(await p.$('[data-rn-noinstall]'), 'les lieux-dits : « pas installés » dit franchement'); assert.ok(await p.$('[data-rn-install]'), 'le bouton pour les installer');
            const links = await p.$$eval('[data-tr-body] a[href^="https://"]', l => l.map(a => a.href + ' ' + a.textContent)); assert.ok(links.some(l => /adresse\.data\.gouv\.fr.*↗/.test(l)), 'la source BAN ↗'); assert.ok(links.some(l => /Licence Ouverte/.test(l)), 'la licence');
            await open('remedes'); b = await body(); assert.match(b, /À ne pas suivre comme un conseil médical/); assert.match(b, /Tisane de tilleul/); assert.doesNotMatch(b, /Tisane Lélé/);
            await open('gateau-arbre'); await p.fill('[data-l21-form] [name=gens]', '5'); await p.press('[data-l21-form] [name=gens]', 'Tab'); await sleep(600); const g = await body(); assert.match(g, /Léa/, 'la vivante par son prénom'); noLeak(g, 'gâteau', LEAK_CAKE); assert.doesNotMatch(g, /Hortense/);
            await open('marque-page'); assert.ok(await p.$('[data-l21-out] [data-l21-page] svg')); assert.match(await body(), /Jean MAZAUD/);
        });

        await t('🔐 l’escape game : une mauvaise réponse garde le cadenas, la bonne ouvre la suivante ; cartes et feuille du maître du jeu', async () => {
            await open('escape-game');
            const ans = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(), f = document.querySelector('[data-esc-form]'); return window.LCNDA_EXT.L22.riddles(T, tr, Number(f.elements.seed.value), Number(f.elements.n.value)).map(r => r.a); });
            assert.ok(ans.length >= 3, 'des énigmes : ' + ans.length);
            await p.fill('[data-esc-answer] input', 'zzzz'); await p.click('[data-esc-answer] [type=submit]'); await sleep(200);
            assert.equal(await p.$$eval('.h-l22-step.is-done', l => l.length), 0);
            await p.fill('[data-esc-answer] input', ans[0]); await p.click('[data-esc-answer] [type=submit]'); await sleep(250);
            assert.equal(await p.$$eval('.h-l22-step.is-done', l => l.length), 1, 'la première est ouverte');
            for (let i = 1; i < ans.length; i++) { await p.fill('[data-esc-answer] input', ans[i]); await p.click('[data-esc-answer] [type=submit]'); await sleep(150); }
            assert.ok(await p.$('[data-esc-win]'), 'le coffre est ouvert');
            const r = await preview(); assert.ok(r.pages >= 2, 'feuille du maître du jeu + cartes : ' + r.pages); assert.match(r.text, /ENVELOPPE DE DÉPART/);
        });

        await t('🏷 un surnom ajouté va dans les autres noms de la fiche ; supprimé, il revient avec ↶ Annuler', async () => {
            await open('surnoms');
            await p.selectOption('[data-nick-form] select[name=person]', '1001'); await p.fill('[data-nick-form] [name=nick]', 'Pierrot du Moulin'); await p.fill('[data-nick-form] [name=origin]', 'Il tenait le moulin');
            await p.click('[data-nick-form] [type=submit]'); await p.waitForFunction(() => /Pierrot du Moulin/.test(document.querySelector('[data-tr-body]').innerText), null, {timeout: 8000});
            const nv = () => B.api('tresor22', {what: 'nicknames'}).then(r => r.rows.filter(x => x.nick === 'Pierrot du Moulin').length);
            assert.equal(await nv(), 1);
            await p.click('[data-nick-del][data-nick-name="Pierrot du Moulin"]'); await p.waitForFunction(() => !/Pierrot du Moulin/.test(document.querySelector('[data-tr-body]').innerText), null, {timeout: 8000});
            assert.equal(await nv(), 0);
            await undo(); await p.waitForFunction(() => /Pierrot du Moulin/.test(document.querySelector('[data-tr-body]').innerText), null, {timeout: 8000});
            assert.equal(await nv(), 1, 'revenu');
        });

        await t('📖 le livre d’or : une page avec photo gardée dans la base, supprimée puis ↶ Annuler ; 🌿 💃 gardés', async () => {
            await open('livre-or-maison');
            await p.fill('[data-gb-form] [name=author]', 'Camille'); await p.fill('[data-gb-form] [name=when]', 'les étés 1975'); await p.fill('[data-gb-form] [name=text]', 'L’odeur des confitures dans la cuisine.');
            await p.setInputFiles('[data-gb-form] [name=file]', path.join(B.tmp, 'media', 'img010.png'));
            await p.click('[data-gb-form] [type=submit]'); await p.waitForSelector('[data-gb]', {timeout: 10000});
            assert.ok(await p.$('[data-gb] img'), 'la photo'); const n = () => B.api('tresors', {kind: 'guestbook'}).then(r => r.items.length); assert.equal(await n(), 1);
            const pr = await preview(); assert.match(pr.text, /confitures/);
            await p.click('[data-gb-del]'); await p.waitForFunction(() => !document.querySelector('[data-gb]'), null, {timeout: 8000}); assert.equal(await n(), 0);
            await undo(); await p.waitForSelector('[data-gb]', {timeout: 8000}); assert.equal(await n(), 1);
            await open('remedes'); await p.fill('[data-rem-form] [name=name]', 'Le grog de mémé'); await p.fill('[data-rem-form] [name=steps]', 'Du lait chaud et du miel.');
            await p.click('[data-rem-form] [type=submit]'); await p.waitForFunction(() => /grog de mémé/.test(document.querySelector('[data-tr-body]').innerText), null, {timeout: 8000});
            const r = await preview(); assert.match(r.text, /À ne pas suivre comme un conseil médical/, 'l’avertissement s’imprime');
            await open('carnet-bal'); await p.selectOption('[data-bal-form] [name=fam]', '502'); await p.fill('[data-bal-form] [name=dance]', 'Mazurka'); await p.fill('[data-bal-form] [name=story]', 'Ils ont dansé toute la nuit à la frairie.');
            await p.click('[data-bal-form] [type=submit]'); await p.waitForFunction(() => /toute la nuit/.test(document.querySelector('[data-tr-body]').innerText + [...document.querySelectorAll('[data-tr-body] svg text')].map(x => x.textContent).join(' ')), null, {timeout: 8000});
        });

        await t('🗺 « Qui habitait là ? » : choisir un nom, une maison, ✓ Vérifier ; ⤓ un export ; les réglages gardés', async () => {
            await open('qui-habitait');
            assert.match(await body(), /3 rue Haute/);
            const pid = await p.$eval('[data-qh-chip]', b => b.dataset.qhChip); await p.click(`[data-qh-chip="${pid}"]`);
            await p.click('[data-qh-house]'); await p.click('[data-qh-check]'); await sleep(150);
            assert.match(await p.$eval('[data-qh-score]', e => e.textContent), /sur/);
            await open('surnoms');
            const dl = p.waitForEvent('download', {timeout: 10000}); await p.click('[data-tr-export]'); await p.click('.ui-actmenu-i:has-text("CSV")'); const d = await dl;
            assert.match(d.suggestedFilename(), /surnoms\.csv/);
            await open('marque-page'); await p.click('[data-l21-form] [data-seg="line"] [data-v="mat"]'); await p.fill('[data-l21-form] [name=title]', 'La lignée DURAND'); await p.press('[data-l21-form] [name=title]', 'Tab'); await sleep(600);
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot22') || '{}')['marque-page']);
            assert.equal(saved && saved.line, 'mat'); assert.equal(saved.title, 'La lignée DURAND');
            await open('marque-page'); assert.equal(await p.$eval('[data-l21-form] [name=title]', e => e.value), 'La lignée DURAND', 'le réglage revient');
            assert.ok(await p.$('[data-l21-form] .ui-color'), 'la couleur : le sélecteur de l’app');
            const listed = await p.evaluate(() => fetch('assets/js/app.js', {cache: 'no-store'}).then(r => r.text()).then(s => s.includes("'genealogie-tresors-lot22'")));
            assert.ok(listed, 'dans les réglages enregistrés');
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni fiche confidentielle (le livre d’or n’est pas montré)', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L22 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const w = await p.evaluate(() => window.LCNDA_APP.api('tresor22_write', {}, {method: 'POST', body: {op: 'nick_add', person_id: 1000, nick: 'x'}}).then(() => 'écrit', e => e.message));
                assert.notEqual(w, 'écrit', 'aucune écriture');
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(); const m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (/confitures/.test(txt)) bad.push(`${k} : le livre d’or`);
                    if (await p.$('[data-tr-body] [data-nick-form], [data-tr-body] [data-bal-form], [data-tr-body] [data-gb-form], [data-tr-body] [data-rem-form], [data-tr-body] [data-nick-del], [data-tr-body] [data-rem-del], [data-tr-body] [data-bal-del], [data-tr-body] [data-gb-del]')) bad.push(`${k} : modifiable`); }
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L22 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot22.js', 'heritage-tresors-lot22b.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L22, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('remedes')); await p2.waitForSelector('[data-remede-warn]', {timeout: 20000});
            assert.match(await p2.$eval('[data-remede-warn]', e => e.textContent), /medical advice/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 22 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
