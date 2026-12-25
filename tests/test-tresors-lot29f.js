#!/usr/bin/env node
/* ✨ Trésors — lot 29, groupe F, la recherche (assets/js/heritage-tresors-lot29f.js, lib/tresors_lot29f.php) :   node tests/test-tresors-lot29f.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une famille sur cinq générations ; la personne de
 * départ est vivante (Léa MAZAUD, née en 1993), sa sœur est une fiche confidentielle (Hortense VALOMBRE) ; trois actes transcrits
 * (l'un relié à Jean MAZAUD, l'un à Léa, l'un à Jean et Hortense).
 *  1. les 7 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 🌳 les racines : le plus ancien acte de chaque branche, les branches inconnues, l'affiche ;
 *  4. 🏛️ le carnet : le dépôt, la cote et « Vu » gardés sur cet ordinateur (↶ Annuler), le carnet imprimé ;
 *  5. 💬 le message : ce que l'arbre sait, sans vivant ni confidentielle, gardé dans « Demandes d'entraide » (↶ Annuler) ;
 *  6. 🏆 le défi : 31 cases, le score, la médaille, les prochaines cases, le diplôme ;
 *  7. 🧩 le mur des énigmes : les murs de brique en avis de recherche ;
 *  8. 📮 « Avez-vous ce document ? » : les papiers, décocher, ajouter, signer (cet ordinateur seulement) ;
 *  9. 📖 le livre des actes : l'acte de Jean seulement ; 10. réglages gardés ; 11. 390 px, clair et sombre ;
 * 12. consultation : lecture seule, rien n'est envoyé, rien de tapé ne se montre ; 13. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'racines-profondes': 'decouvrir', 'carnet-archives': 'outils', 'message-entraide': 'outils', 'defi-5-generations': 'jouer', 'mur-enigmes': 'decouvrir', 'avez-vous-ce-document': 'memoire', 'livre-actes': 'memoire'};
const KEYS = Object.keys(GROUPS);
const LEAK = /\bLéa\b|Hortense|\b1993\b|Secret de Léa/;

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
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',0,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',1,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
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
            $md = $p->prepare("INSERT INTO media(id,title,media_type,filename,date_text,document_reference,transcription) VALUES(?,?,?,?,?,?,?)"); $ml = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)");
            $md->execute([9001, 'Naissance de Jean', 'image', 'acte-jean.jpg', '12 mars 1890', '4 E 123', "L’an mil huit cent quatre-vingt-dix, le douze mars, est né Jean MAZAUD, fils de Pierre MAZAUD, meunier, et de Marie LACOMBE."]); $ml->execute([9001, 'person', 1000]);
            $md->execute([9002, 'Acte récent', 'document', '', '1993', '', 'Secret de Léa : un acte récent.']); $ml->execute([9002, 'person', 1010]);
            $md->execute([9003, 'Lettre', 'document', '', '1960', '', 'Une lettre de Jean à Hortense VALOMBRE.']); $ml->execute([9003, 'person', 1000]); $ml->execute([9003, 'person', 1014]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29f && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot29f'); localStorage.removeItem('genealogie-tresors-lot29f-donnees'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' ') + ' ' + [...b.querySelectorAll('[title]')].map(x => x.title).join(' '); });
        const body = () => p.$eval('[data-tr-page]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '));
        const preview = async (n = 0) => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await sleep(200);
            if (await p.$('.ui-actmenu-i')) { await p.locator('.ui-actmenu-i').nth(n).click(); }
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const download = async (label, re) => { const dl = p.waitForEvent('download', {timeout: 15000}); await p.click('[data-tr-page] .page-header [data-tr-export]'); await p.click(`.ui-actmenu-i:has-text("${label}")`); const d = await dl;
            assert.match(d.suggestedFilename(), re); const f = await d.path(); return fs.readFileSync(f); };
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(600); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(600); };
        const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot29f-donnees') || '{}'));
        const prefs = () => p.evaluate(() => localStorage.getItem('genealogie-tresors-lot29f') || '');

        await t('les 7 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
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
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('le serveur ne donne jamais la vivante ni la confidentielle (actes, murs, actes à chercher)', async () => {
            const r = await p.evaluate(async () => { const g = what => window.LCNDA_APP.api('tresor29f', {what}); return {acts: await g('acts'), walls: await g('walls'), gaps: await g('gaps'), wall: await window.LCNDA_APP.api('tresor29f', {what: 'wall', id: 1010})}; });
            assert.deepEqual(r.acts.rows.map(x => x.id), [9001], 'seul l’acte de Jean'); assert.match(r.acts.rows[0].text, /quatre-vingt-dix/);
            assert.ok(r.walls.items.length >= 4, 'des murs de brique'); assert.ok(!r.walls.items.some(w => [1010, 1014].includes(w.person_id)));
            assert.ok(r.gaps.items.length > 0 && r.gaps.archives.length > 0, 'des actes à chercher'); assert.ok(!r.gaps.items.some(w => [1010, 1014].includes(w.person_id)));
            assert.deepEqual(r.wall.tried, []); noLeak(JSON.stringify(r), 'serveur');
        });

        await t('🌳 les racines : le plus ancien acte de chaque branche, les branches inconnues, l’affiche', async () => {
            const br = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(); return window.LCNDA_EXT.L29f.roots(T, tr, 2).map(b => b.best ? `${b.sosa}:${b.best.y}:${b.best.p.first}` : `${b.sosa}:-`); });
            assert.deepEqual(br, ['4:1830:Pierre', '5:1895:Jeanne', '6:-', '7:-']);
            await open('racines-profondes'); const b = await body(); assert.match(b, /Branche MAZAUD/); assert.match(b, /1830/); assert.match(b, /branche à découvrir/); assert.match(b, /La racine la plus profonde : 1830, Pierre MAZAUD \(4 générations\)/);
            await seg('depth', '3'); assert.equal(await p.$$eval('[data-rp]', l => l.length), 8);
            const csv = String(await download('branches', /racines-profondes\.csv/)); assert.match(csv, /1830/); noLeak(csv, 'csv');
        });

        await t('🏛️ le carnet : le dépôt, la cote et « Vu » (↶ Annuler), gardés sur cet ordinateur ; le carnet imprimé', async () => {
            await open('carnet-archives'); const opts = await p.$$eval('[data-ca-depot] option', l => l.map(o => o.textContent));
            assert.ok(opts.length >= 1 && opts.some(o => /Corrèze/.test(o)), opts.join(' | '));
            await p.selectOption('[data-ca-depot]', {index: opts.findIndex(o => /Corrèze/.test(o))}); await sleep(300);
            const first = await p.$eval('[data-ca]', e => e.dataset.ca); const sel = `[data-ca="${first}"]`;
            await p.fill(`${sel} [data-ca-cote]`, '4 E 999'); await p.dispatchEvent(`${sel} [data-ca-cote]`, 'change'); await sleep(200);
            assert.equal((await data()).carnet.items[first].cote, '4 E 999');
            const r = await preview(); assert.match(r.text, /Carnet de visite/); assert.match(r.text, /4 E 999/); assert.match(r.text, /crayon à papier/); noLeak(r.text, 'carnet');
            await p.click(`${sel} [data-ca-vu]`); await sleep(300); assert.equal(await p.$(sel), null, 'vu : il quitte la liste « À voir »');
            await undo(); assert.ok(await p.$(sel), '↶ Annuler'); assert.equal((await data()).carnet.items[first].vu, false);
            await seg('show', 'all'); await seg('gen', '5'); assert.ok(await p.$('[data-ca]'));
            assert.doesNotMatch(await prefs(), /4 E 999/, 'la cote n’est pas un réglage du site'); assert.match(await prefs(), /"carnet-archives":\{[^}]*"gen":"5"/);
            const csv = String(await download('carnet', /carnet-archives\.csv/)); assert.match(csv, /4 E 999/);
        });

        await t('💬 le message : ce que l’arbre sait, sans vivant ni confidentielle ; gardé dans « Demandes d’entraide » (↶ Annuler)', async () => {
            await open('message-entraide'); await p.selectOption('[data-me-form] [name=pid]', '1012'); await sleep(700);
            let txt = await p.$eval('[data-me-text]', e => e.value);
            assert.match(txt, /Je cherche les parents de Paul MAZAUD/); assert.match(txt, /Né le 1er décembre 1920 à Tulle \(Corrèze\)/); assert.match(txt, /Père : Jean MAZAUD \(1890 – 1960\)/); assert.match(txt, /Marié avec Odette LACOMBE/);
            noLeak(txt, 'message'); assert.doesNotMatch(txt, /Enfants/, 'les enfants vivant ou confidentiel ne sont pas nommés');
            await p.selectOption('[data-me-form] [name=pid]', '1000'); await sleep(700); txt = await p.$eval('[data-me-text]', e => e.value);
            assert.match(txt, /Enfants : Paul MAZAUD \(1920\)/); assert.match(txt, /Marié le 10 mai 1919 à Treignac \(Corrèze\) avec Jeanne DURAND/);
            await seg('fmt', 'court'); txt = await p.$eval('[data-me-text]', e => e.value); assert.match(txt, /🙏/);
            await seg('want', 'death'); assert.match(await p.$eval('[data-me-text]', e => e.value), /Je cherche le décès \(date et lieu\) de Jean MAZAUD/);
            const before = await p.evaluate(() => window.LCNDA_APP.api('help_requests', {status: 'all'}).then(r => (r.rows || r.requests || r.items || []).length));
            await p.$eval('[data-tr-page] .page-header [data-me-keep]', b => b.click()); await sleep(800);
            const after = await p.evaluate(() => window.LCNDA_APP.api('help_requests', {status: 'all'}).then(r => (r.rows || r.requests || r.items || [])));
            assert.equal(after.length, before + 1); assert.match(after[0].message, /Jean MAZAUD/); noLeak(after[0].message, 'demande gardée');
            await undo(); assert.equal(await p.evaluate(() => window.LCNDA_APP.api('help_requests', {status: 'all'}).then(r => (r.rows || r.requests || r.items || []).length)), before);
            const r = await preview(); assert.match(r.text, /Jean MAZAUD/);
        });

        await t('🏆 le défi : 31 cases, le score, la médaille, les prochaines cases, le diplôme', async () => {
            const ch = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(), c = window.LCNDA_EXT.L29f.challenge(T, tr); return {n: c.slots.length, found: c.slots.filter(s => s.p).length, score: c.score, max: c.max, pct: c.pct, couples: c.couples.filter(x => x.ok).length}; });
            assert.deepEqual([ch.n, ch.found, ch.max, ch.couples], [31, 11, 170, 3]);
            await open('defi-5-generations'); assert.equal(await p.$$eval('[data-df]', l => l.length), 31);
            assert.match(await p.$eval('[data-df-pct]', e => e.textContent), new RegExp(`^${ch.pct} %`)); assert.match(await body(), /Trouver/);
            assert.match(await p.$eval('[data-df="1"]', e => e.title), /la personne de départ/);
            await seg('what', 'diplome'); assert.match(await body(), /décerné à la famille de Moi|Le jury des archives/);
            const r = await preview(); assert.match(r.text, /Le défi des 5 générations/); noLeak(r.text, 'défi');
            assert.equal((await data()).defi.score, ch.score);
        });

        await t('🧩 le mur des énigmes : les murs de brique en avis de recherche', async () => {
            await open('mur-enigmes'); const b = await body(); assert.match(b, /ÉNIGME N° 1/); assert.match(b, /Odette LACOMBE|Jeanne DURAND/); assert.match(b, /Père et mère inconnus/);
            assert.ok((await p.$$eval('[data-en]', l => l.length)) >= 4); await seg('per', '6'); await seg('st', 'all');
            const r = await preview(); assert.match(r.text, /Le mur des énigmes de la famille/); noLeak(r.text, 'énigmes');
        });

        await t('📮 « Avez-vous ce document ? » : décocher, ajouter, signer (cet ordinateur seulement)', async () => {
            await open('avez-vous-ce-document'); let b = await body(); assert.match(b, /le livret de famille de Jean MAZAUD et Jeanne DURAND \(mariés en 1919\)/); assert.match(b, /Chers cousins/);
            const k = 'fp:1012'; await p.uncheck(`[data-dv="${k}"]`); await sleep(500); assert.ok((await data()).documents.off.includes(k)); assert.doesNotMatch(await p.$eval('[data-l21-out]', e => e.textContent), /faire-part de décès de Paul/);
            await p.fill('[data-l21-form] [name=extra]', 'La recette du gâteau de Mamie'); await p.fill('[data-l21-form] [name=sign]', 'Cousine Zoé'); await sleep(800);
            b = await body(); assert.match(b, /La recette du gâteau de Mamie/); assert.match(b, /Merci ! Cousine Zoé/);
            const d = await data(); assert.equal(d.documents.sign, 'Cousine Zoé'); assert.doesNotMatch(await prefs(), /Zoé|gâteau/, 'pas dans les réglages du site');
            const txt = String(await download('liste', /avez-vous-ce-document\.txt/)); assert.match(txt, /☐ La recette du gâteau de Mamie/);
            await seg('gens', '5'); assert.match(await body(), /Antoine LACOMBE/);
        });

        await t('📖 le livre des actes : l’acte de Jean, sa transcription, la couverture et le sommaire', async () => {
            await open('livre-actes'); const b = await body(); assert.match(b, /Le livre des actes de la/); assert.match(b, /Sommaire/); assert.match(b, /quatre-vingt-dix/); assert.match(b, /4 E 123/);
            assert.ok(await p.$('[data-l21-out] image[href*="acte-jean"]'), 'l’image de l’acte');
            await p.uncheck('[data-l21-form] [name=img]'); await sleep(500); assert.equal(await p.$('[data-l21-out] image[href*="acte-jean"]'), null);
            const r = await preview(); assert.ok(r.pages >= 3, 'couverture, sommaire, acte'); noLeak(r.text, 'livre');
        });

        await t('réglages gardés (genealogie-tresors-lot29f, dans la liste des réglages, une seule fois)', async () => {
            await open('racines-profondes'); await seg('depth', '1'); await sleep(300);
            assert.match(await prefs(), /"racines-profondes":\{[^}]*"depth":"1"/);
            await open('racines-profondes'); assert.equal(await p.$eval('[data-seg="depth"] [aria-pressed="true"]', e => e.dataset.v), '1');
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(s.split("'genealogie-tresors-lot29f'").length, 2, f + ' : une seule fois'); assert.doesNotMatch(s, /'genealogie-tresors-lot29f-donnees'/, f + ' : les données tapées ne sont pas des réglages du site'); }
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *, [data-l26-more] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, rien de tapé ne se montre', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29f && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (/Cousine Zoé|4 E 999/.test(txt)) bad.push(`${k} : du texte tapé`); }
                await open('carnet-archives'); if (await p.$('[data-ca-cote], [data-ca-vu]')) bad.push('le carnet se modifie en consultation');
                await open('message-entraide'); if (await p.$('[data-tr-page] .page-header [data-me-keep]')) bad.push('le message se garde en consultation');
                await open('avez-vous-ce-document'); if (await p.$('[data-l21-form] [name=sign], [data-l21-form] [name=extra]')) bad.push('la lettre se signe en consultation');
                const r = await preview(); if (/Cousine Zoé|gâteau/.test(r.text)) bad.push('la lettre montre ce qui est tapé');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L29f && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot29f.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 200, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L29f, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('message-entraide')); await p2.waitForSelector('[data-me-text]', {timeout: 20000}); await p2.waitForFunction(() => document.querySelector('[data-me-text]')?.value, null, {timeout: 10000});
            assert.match(await p2.$eval('[data-me-text]', e => e.value), /I am looking for the parents of|What I know:/);
            await p2.close();
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 29 (F, recherche) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
