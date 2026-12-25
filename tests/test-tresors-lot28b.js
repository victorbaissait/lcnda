#!/usr/bin/env node
/* ✨ Trésors — lot 28, groupe B « raconter » (assets/js/heritage-tresors-lot28b.js, lib/tresors_lot28b.php) :   node tests/test-tresors-lot28b.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une famille sur quatre générations (Antoine MAZAUD
 * cultivateur, son fils Pierre instituteur bachelier en 1884, installé à Paris, qui vote en 1890 ; Jeanne, qui vote en 1945 et meurt à 95 ans ;
 * Jean-Paul né à Paris en 1900 ; Paul DURAND qui émigre), une vivante (Léa MAZAUD, née en 1993, avec un vote) et une fiche confidentielle
 * (Hortense VALOMBRE, avec un inventaire « bague en diamant ») ; l'inventaire après décès d'Antoine (lit, vache, faux, draps).
 *  1. les 6 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 💌 lettres de la même époque (salutation, nouvelles) et à travers le temps (générations, la lignée), version croisée ;
 *  4. 📺 journal : les nouvelles de la famille, le nom selon l'époque, voix, micro et Studio son ; 📜 inventaire dessiné et estimé ;
 *  5. 📸 la photo d'une année (lignée, âges, légende) ; 😀 les émojis (métier, à la main, ↶ Annuler, le jeu) ; 🥇 les « premières » ;
 *  6. réglages gardés (genealogie-tresors-lot28b, dans la liste des réglages) ; 7. 390 px, clair et sombre ;
 *  8. consultation : lecture seule, rien n'est envoyé, pas de micro ; 9. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'lettres-croisees': 'memoire', 'jt-epoque': 'creer', 'inventaire-illustre': 'memoire', 'photo-famille-imaginaire': 'creer', 'vie-3-emojis': 'jouer', 'livre-premieres': 'memoire'};
const KEYS = Object.keys(GROUPS);
const LEAK = /\bLéa\b|Hortense|\b1993\b|diamant/;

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
            $t = function ($g, $scope = 'person') use ($p) { $id = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='$scope' LIMIT 1")->fetchColumn();
                if (!$id) { $p->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag,is_custom,is_active) VALUES(?,?,?,?,1,1)")->execute([$scope, 'l28b-' . strtolower($g), ['EDUC' => 'Diplôme', 'EMIG' => 'Émigration', 'RESI' => 'Résidence', 'OCCU' => 'Profession'][$g] ?? $g, $g]); $id = (int) $p->lastInsertId(); }
                return $id; };
            $p->exec('UPDATE persons SET is_start=0');
            $p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(9001,'Paris','Paris','France',48.8566,2.3522),(9002,'Marseille','Bouches-du-Rhône','France',43.2965,5.3698)");
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[2001,'Antoine','MAZAUD','male','deceased',0,0],[2002,'Marie','LACOMBE','female','deceased',0,0],[2003,'Pierre','MAZAUD','male','deceased',0,0],[2004,'Jeanne','MAZAUD','female','deceased',0,0],
                [2005,'Louise','DURAND','female','deceased',0,0],[2006,'Jean-Paul','MAZAUD','male','deceased',1,0],[2007,'Léa','MAZAUD','female','living',0,0],[2008,'Odette','LACOMBE','female','deceased',0,0],
                [2009,'Hortense','VALOMBRE','female','deceased',0,1],[2010,'Paul','DURAND','male','deceased',0,0],[2011,'Paul','MAZAUD','male','deceased',0,0]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $t('MARR', 'family'); $R = $t('RESI'); $E = $t('EDUC'); $X = $t('EMIG');
            foreach ([[2001,'1840-02-10',1,'1910-05-04'],[2002,'1845-03-03',1,'1930-01-01'],[2003,'1866-04-12',1,'1950-06-01'],[2004,'1870-08-08',1,'1965-09-09'],[2005,'1872-01-20',1,'1940-02-02'],
                [2006,'1900-06-15',9001,'1975-03-03'],[2007,'1993-06-15',9001,null],[2008,'1905-05-05',9001,'1990-01-01'],[2009,'1950-01-01',9001,'2015-01-01'],[2010,'1874-07-07',1,'1930-07-07'],[2011,'1930-03-03',9001,'2010-10-10']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '']); } }
            $ev->execute(['person', 2001, null, $O, '1870', 1870, '1870-01-01', 1, 'cultivateur']);
            $ev->execute(['person', 2003, null, $O, '1890', 1890, '1890-01-01', 9001, 'instituteur']);
            $ev->execute(['person', 2003, null, $E, '1884', 1884, '1884-07-01', 1, 'baccalauréat']);
            $ev->execute(['person', 2003, null, $R, '1890', 1890, '1890-01-01', 9001, '']);
            $ev->execute(['person', 2010, null, $X, '1898', 1898, '1898-01-01', 9002, '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[601,2001,2002,[2003,2004]],[602,2003,2005,[2006]],[603,2006,2008,[2007,2009,2011]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 601, $M, '1865', 1865, '1865-05-20', 1, '']);
            $ev->execute(['family', null, 602, $M, '1895', 1895, '1895-09-14', 9001, '']);
            $ev->execute(['family', null, 603, $M, '1928', 1928, '1928-04-14', 9001, '']);
            // 📜 l'inventaire d'Antoine, et celui d'Hortense (confidentielle : jamais montré)
            $p->exec("INSERT INTO probate_inventories(id,person_id,date_text,year,notary,place_text,currency) VALUES(81,2001,'12 juin 1910',1910,'Maître Valombre','Treignac','franc'),(82,2009,'2015',2015,'','','franc')");
            $it = $p->prepare('INSERT INTO probate_items(inventory_id,room,category,description,quantity,value,position) VALUES(?,?,?,?,?,?,?)');
            foreach ([[81,'Chambre','meubles','Un lit garni de sa paillasse','1',40,0],[81,'Étable','betail','Une vache rouge','1',300,1],[81,'Grange','outils','Une faux et sa pierre','1',3,2],[81,'Chambre','linge','Six draps de toile','6',25,3],[82,'Salon','bijoux','Une bague en diamant','1',5000,0]] as $r) { $it->execute($r); }
            // 🗳 des votes : Pierre en 1890, Jeanne en 1945, Léa (vivante) en 2012
            $p->exec("INSERT INTO voter_votes(person_id,date_text,year,election,place_text) VALUES(2003,'1890',1890,'','Paris'),(2004,'1945',1945,'','Treignac'),(2007,'2012',2012,'','Paris')");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28b && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot28b'); });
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

        await t('les 6 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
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
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                    if (!await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function')) bad.push(`${k} : pas de 📐 mise en page`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('💌 les lettres croisées : la même époque, puis à travers le temps, et la version croisée', async () => {
            await open('lettres-croisees');
            assert.equal(await p.$eval('[data-lc-mode]', e => e.dataset.lcMode), 'same');
            const a = await p.$eval('[data-lc-a]', e => e.value), b = await p.$eval('[data-lc-b]', e => e.value);
            assert.match(a, /Ma chère Louise,/); assert.match(a, /instituteur/); assert.match(b, /Mon cher Pierre,/); assert.match(b, /J’ai bien reçu ta lettre/);
            await p.selectOption('[data-l21-form] [name=a]', '2001'); await p.selectOption('[data-l21-form] [name=b]', '2011'); await sleep(900);
            assert.equal(await p.$eval('[data-lc-mode]', e => e.dataset.lcMode), 'time');
            const tb = await p.$eval('[data-lc-b]', e => e.value);
            assert.match(tb, /3 générations nous séparent/); assert.match(tb, /Pierre MAZAUD et Jean-Paul MAZAUD, puis moi/); assert.match(await p.$eval('[data-lc-a]', e => e.value), /À toi qui liras cette lettre un jour/);
            await p.fill('[data-lc-b]', 'Cher Antoine,\n\nUne réponse récrite à la main.'); await sleep(300);
            assert.match(await p.$eval('[data-lc-svg]', e => e.textContent), /Une réponse récrite/);
            const r = await preview(); assert.equal(r.pages, 3, 'la version croisée et les deux lettres'); assert.match(r.text, /Une réponse récrite/);
            assert.ok(await p.evaluate(() => !!document.querySelector('[data-lc-svg] g[transform^="rotate(90"]')), 'la réponse écrite en travers');
            await seg('look', 'cote'); const r2 = await preview(); assert.equal(r2.pages, 2);
            const txt = String(await download('Les deux lettres', /lettres-croisees\.txt/)); assert.match(txt, /Une réponse récrite/);
        });

        await t('📺 le journal d’époque : la famille, le nom selon l’époque, la voix, le micro et le Studio son', async () => {
            await open('jt-epoque'); await p.fill('[data-l21-form] [name=y]', '1900'); await sleep(1500);
            const s = await p.$eval('[data-jt-text]', e => e.value);
            assert.match(s, /PRÉSENTATEUR : Mesdames, messieurs, bonsoir\. Nous sommes en 1900/); assert.match(s, /Jean-Paul MAZAUD est né le 15 juin 1900 à Paris/); assert.match(s, /Pierre MAZAUD et Louise DURAND/);
            assert.match(await p.$eval('[data-jt-title]', e => e.textContent), /Les actualités filmées de 1900/); noLeak(s, 'journal');
            assert.ok(await p.$('[data-jt-say]')); assert.ok(await p.$('[data-jt-rec]')); assert.ok(await p.$('[data-jt-studio]'));
            assert.ok(await p.evaluate(() => typeof window.LCNDA_EXT.openAudioStudio === 'function'), 'le Studio son est là');
            await p.click('[data-jt-studio]'); await p.waitForFunction(() => /Enregistre-toi/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 4000}).catch(() => {}); assert.match(await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), /Enregistre-toi d’abord/);
            await p.fill('[data-l21-form] [name=y]', '1880'); await sleep(1500); assert.match(await p.$eval('[data-jt-title]', e => e.textContent), /Le journal parlé de 1880/);
            assert.match(await p.$eval('[data-jt-text]', e => e.value), /Imaginons que la télévision existe déjà/);
            await p.click('[data-l21-form] [name=inv]'); await sleep(1500); assert.doesNotMatch(await p.$eval('[data-jt-text]', e => e.value), /\[imaginé\]/);
            const txt = String(await download('Le texte', /journal-epoque\.txt/)); assert.match(txt, /PRÉSENTATEUR/);
        });

        await t('📜 l’inventaire dessiné et estimé, jamais celui de la fiche confidentielle', async () => {
            await open('inventaire-illustre');
            const opts = await p.$$eval('[data-l21-form] [name=inv] option', l => l.map(o => o.value)); assert.deepEqual(opts, ['81']);
            const kinds = await p.$$eval('[data-inv-item]', l => l.map(e => e.dataset.invItem)); assert.deepEqual(kinds.sort(), ['bed', 'cow', 'linen', 'tool']);
            const b = await p.$eval('[data-tr-body]', e => e.textContent); assert.match(b, /Une vache rouge/); assert.match(b, /Étable/); assert.match(b, /Inventaire après décès d’Antoine MAZAUD/); assert.match(b, /Total : 368 F/);
            assert.match(await p.$eval('[data-inv-total]', e => e.textContent), /€ d’aujourd’hui/); assert.ok(await p.$('[data-tr-body] a[href*="insee.fr"]'), 'la source de l’estimation ↗');
            await seg('est', 'jours'); assert.match(await p.$eval('[data-inv-total]', e => e.textContent), /journées de travail/);
            const csv = String(await download('Tableau (CSV)', /inventaire-illustre\.csv/)); assert.match(csv, /vache/); noLeak(csv, 'CSV');
            const rows = await p.evaluate(() => window.LCNDA_APP.api('tresor28b', {what: 'inventories'}).then(r => r.rows.map(x => x.id))); assert.deepEqual(rows, [81]);
        });

        await t('📸 la photo d’une année : la lignée, les âges, la légende', async () => {
            await open('photo-famille-imaginaire'); await p.fill('[data-l21-form] [name=y]', '1900'); await seg('who', 'lignee');
            await p.selectOption('[data-l21-form] [name=root]', '2006'); await sleep(900);
            assert.match(await p.$eval('[data-ph-count]', e => e.textContent), /^6 personnes/);
            const svg = await p.$eval('[data-ph-svg]', e => e.textContent); assert.match(svg, /Antoine \(60 ans\)/); assert.match(svg, /Jean-Paul \(0 ans\)/); assert.match(svg, /La famille en 1900/);
            await p.fill('[data-l21-form] [name=y]', '2000'); await sleep(900); noLeak(await allText(), 'photo de 2000');
            await seg('who', 'tous'); await p.fill('[data-l21-form] [name=y]', '1890'); await sleep(900); assert.ok(await p.$('[data-ph-svg] svg'));
        });

        await t('😀 les émojis : le métier, à la main (↶ Annuler), le jeu', async () => {
            await open('vie-3-emojis');
            assert.match(await p.$eval('[data-em="2003"] [data-em-show]', e => e.textContent), /📚/); assert.match(await p.$eval('[data-em="2001"] [data-em-show]', e => e.textContent), /🌾/);
            assert.match(await p.$eval('[data-em="2003"] [data-em-why]', e => e.textContent), /instituteur/);
            await p.fill('[data-em-in="2001"]', '🐄🌳🏡'); await p.dispatchEvent('[data-em-in="2001"]', 'change'); await sleep(400);
            assert.equal(await p.$eval('[data-em="2001"] [data-em-show]', e => e.textContent), '🐄🌳🏡');
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28b') || ''), /"vie-3-emojis-perso":\{"2001":"🐄🌳🏡"\}/);
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900);
            assert.match(await p.$eval('[data-em="2001"] [data-em-show]', e => e.textContent), /🌾/);
            await seg('mode', 'jeu'); await p.waitForSelector('[data-em-pick]');
            await p.click('[data-em-pick]'); await sleep(300); assert.match(await p.$eval('[data-em-score]', e => e.textContent), /^[01] sur 1$/);
            await p.click('[data-em-next]'); await p.waitForSelector('[data-em-pick]'); await seg('mode', 'liste');
        });

        await t('🥇 les « premières » : bachelier, votes, ville, mariage loin, émigration, métier, 90 ans, XXe siècle', async () => {
            await open('livre-premieres');
            const card = k => p.$eval(`[data-fi="${k}"]`, e => e.textContent);
            assert.match(await card('bac'), /Le premier bachelier[\s\S]*Pierre MAZAUD — 1884[\s\S]*baccalauréat/);
            assert.match(await card('vote'), /Pierre MAZAUD — 1890/); assert.match(await card('vote-f'), /La première femme à voter[\s\S]*Jeanne MAZAUD — 1945/);
            assert.match(await card('ville'), /Pierre MAZAUD — 1890[\s\S]*Paris/); assert.match(await card('mariage-loin'), /Pierre MAZAUD et Louise DURAND — 1895/);
            assert.match(await card('emig'), /Paul DURAND — 1898/); assert.match(await card('metier'), /instituteur, quand ses parents travaillaient la terre/);
            assert.match(await card('90'), /La première à fêter ses 90 ans[\s\S]*Jeanne MAZAUD/); assert.match(await card('xxe'), /Jean-Paul MAZAUD — 1900/); assert.match(await card('compose'), /Jean-Paul/);
            noLeak(await allText(), 'premières');
            const votes = await p.evaluate(() => window.LCNDA_APP.api('tresor28b', {what: 'votes'}).then(r => r.rows.map(x => x.p))); assert.ok(!votes.includes(2007), 'le vote de la vivante ne sort pas');
            await p.click('[data-l21-form] [name=f_compose]'); await sleep(600); assert.equal(await p.$('[data-fi="compose"]'), null);
            const r = await preview(); assert.match(r.text, /Le livre des premières de\s*la famille/) /* titre sur deux lignes (tspan) */; assert.match(r.text, /Pierre MAZAUD/);
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('lettres-croisees'); await seg('look', 'cote'); await sleep(500);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28b') || ''), /"lettres-croisees":\{[^}]*"look":"cote"/);
            await open('lettres-croisees'); assert.equal(await p.$eval('[data-seg="look"] [aria-pressed="true"]', e => e.dataset.v), 'cote');
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(s.split("'genealogie-tresors-lot28b'").length, 2, f + ' : une seule fois'); }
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

        await t('consultation : lecture seule, rien n’est envoyé, pas de micro, ni vivante ni confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28b && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('jt-epoque'); if (await p.$('[data-jt-rec], [data-jt-studio]')) bad.push('le micro en consultation');
                await open('vie-3-emojis'); if (await p.$('[data-em-in]')) bad.push('les émojis à changer en consultation');
                const v = await p.evaluate(() => window.LCNDA_APP.api('tresor28b', {what: 'votes'}).then(r => r.rows.map(x => x.p))); if (v.includes(2007)) bad.push('le serveur donne le vote de la vivante');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28b && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot28b.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 200, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28b, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('jt-epoque')); await p2.waitForSelector('[data-jt-text]', {timeout: 20000}); await p2.waitForTimeout(800);
            assert.match(await p2.$eval('[data-jt-text]', e => e.value), /PRESENTER : Good evening/);
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('livre-premieres')); await p2.waitForSelector('[data-fi]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /The first to pass the baccalaureate/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 28 (B, raconter) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
