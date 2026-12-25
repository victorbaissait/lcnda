#!/usr/bin/env node
/* ✨ Trésors — lot 23 (assets/js/heritage-tresors-lot23.js, heritage-tresors-lot23b.js ; lib/tresors_lot23.php) :   node tests/test-tresors-lot23.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE), des métiers, des expressions, une maison.
 *  1. les 7 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ; les 18 trésors qui existaient déjà ont leur partie en plus ;
 *  2. chacun s'ouvre, dessine, s'imprime, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 🃏 memory : retourner deux cartes compte un coup ; 📅 une année : les faits datés ; 🍽 plan de table : tables mélangées, chevalets, réglage gardé ;
 *     ✉️ la lettre dans 10 ans scellée puis ↶ Annuler ; ✏️ la grille à l'écran ✓ Vérifier ; 🎱 un tirage puis ↶ Annuler ;
 *     💡 le fait à l'ouverture : éteint au départ, allumé s'il est coché ; ⤓ un export ;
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
const GROUPS = {'memory-portraits': 'jouer', 'chanson-prenoms': 'creer', 'annee-vie': 'decouvrir', 'plan-table-cousins': 'memoire', 'motif-tissu': 'creer', 'affiche-origines': 'lieux', 'metiers-cartes': 'jouer'};
const KEYS = Object.keys(GROUPS);
/** les trésors qui existaient déjà → la partie ajoutée */
const PLUS = {'calendrier-perpetuel': 'souvenirs', 'mots-croises': 'grille-ecran', 'sept-familles': 'sept-variante', 'qui-a-dit': 'phrases-fiches', recettes: 'livre-mis-en-page', 'carte-postale': 'village-origine',
    lettres: 'capsule-10-ans', 'puzzle-imprimable': 'puzzle-ecran', blason: 'blason-invente', herbier: 'herbier-villages', 'bingo-cousinade': 'bingo-reunions', 'timbre-famille': 'timbres-ancetres',
    'cartes-voeux': 'voeux-arbre', 'saviez-vous': 'saviez-ouverture', 'oie-imprimable': 'oie-generations', 'coloriage-photo': 'coloriage-lieux', 'frise-geante': 'frise-generations', 'dictionnaire-famille': 'jeu-expressions'};
/** jamais : la vivante (Léa MAZAUD, 1993), son métier, son expression ; la fiche confidentielle (Hortense VALOMBRE) */
const LEAK = /\bLéa\b|Hortense|VALOMBRE|Lycéenne|\b1993\b|Trop stylé/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],[1004,'Louise','MAZAUD','female','deceased',0,0],
                [1005,'Jean','MAZAUD','male','deceased',0,0],[1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',0,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            if ($p->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='occupation'")->fetchColumn()) { $o = $p->prepare('UPDATE persons SET occupation=? WHERE id=?');
                foreach ([[1000,'cultivateur'],[1001,'forgeron'],[1002,'couturière'],[1003,'marchand de bestiaux'],[1006,'meunier'],[1007,'lingère'],[1008,'charron'],[1011,'institutrice'],[1012,'boulanger'],[1010,'Lycéenne'],[1014,'notaire VALOMBRE']] as [$id, $occ]) { $o->execute([$occ, $id]); } }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',1,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],[1004,'1892-07-01',1,'1975-09-09'],[1005,'1888-01-05',1,'1889-02-02'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',3,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],[1012,'1920-12-01',1,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1014,'1950-05-05',1,'2015-05-05']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1005,1000,1003,1004]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            $p->exec("CREATE TABLE IF NOT EXISTS family_memories (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'other', title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', origin_text TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
            $p->exec("CREATE TABLE IF NOT EXISTS family_memory_people (id INTEGER PRIMARY KEY AUTOINCREMENT, memory_id INTEGER NOT NULL, person_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'transmitted', UNIQUE(memory_id, person_id, role))");
            $fm = $p->prepare("INSERT INTO family_memories(id,kind,title,content) VALUES(?,'expression',?,?)"); $fp = $p->prepare("INSERT INTO family_memory_people(memory_id,person_id) VALUES(?,?)");
            foreach ([[71,'Il pleut comme vache qui pisse','Il pleut très fort',1000],[72,'Être dans les choux','Être en retard, perdu',1002],[73,'Avoir un cœur d’artichaut','Tomber amoureux souvent',1011],[74,'Trop stylé','Très joli',1010]] as [$id, $ti, $co, $who]) { $fm->execute([$id, $ti, $co]); $fp->execute([$id, $who]); }
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L23 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot23'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(600); };
        const textOf = sel => p.evaluate(s => { const b = document.querySelector(s); if (!b) return ''; return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); }, sel);
        const allText = () => textOf('[data-tr-body]');
        const body = () => p.$eval('[data-tr-body]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text')].map(x => x.textContent).join(' '));
        const printed = async click => {
            await click(); await sleep(300);
            if (!await p.$('dialog.k-print[open]') && await p.$('.ui-actmenu-i')) await p.locator('.ui-actmenu-i').first().click(); // plusieurs impressions : un petit menu
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const preview = () => printed(() => p.click('[data-tr-page] .page-header [data-tr-print]'));
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(400); };
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les 7 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            const exist = await p.evaluate(k => k.filter(x => !window.LCNDA_EXT.tresorFeatures.some(f => f.key === x)), Object.keys(PLUS)); assert.deepEqual(exist, [], 'les trésors améliorés existent');
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
            const names = await p.$eval('[data-tr-hub]', e => e.innerText); assert.doesNotMatch(names, /Personne #|fiche n°/);
        });

        await t('chaque nouveau trésor s’ouvre, dessine, s’imprime, sans la vivante ni la fiche confidentielle', async () => {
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

        await t('les 18 trésors qui existaient déjà : l’original est là, la partie en plus aussi, sans fuite', async () => {
            const bad = [];
            for (const [k, id] of Object.entries(PLUS)) {
                try {
                    await open(k);
                    if (!await p.$(`[data-tr-body] [data-l23-orig="${k}"] > *`)) bad.push(`${k} : l’original a disparu`);
                    const sel = `[data-tr-body] [data-l23-plus="${id}"]`; if (!await p.$(sel)) { bad.push(`${k} : pas de partie « ${id} »`); continue; }
                    const txt = await textOf(sel); if (txt.trim().length < 30) bad.push(`${k} : partie vide`); if (/existait déjà|existaient déjà/.test(txt) === false) bad.push(`${k} : « existait déjà » non dit`);
                    noLeak(txt, k); if (/Personne #|fiche n°|Impossible de dessiner/.test(txt)) bad.push(`${k} : ${txt.match(/Personne #|fiche n°|Impossible de dessiner.*/)[0]}`);
                    const pb = await p.$(['7v', 'bg', 'bl', 'cap', 'cl', 'fg', 'og', 'rb', 'sv', 'ta', 'va', 'vo'].map(x => `${sel} button[data-${x}-print]`).join(', '));
                    if (pb) { const r = await printed(() => pb.click()); if (!r.pages && !r.svg && r.text.trim().length < 20) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('ce que chacun montre vraiment (métiers, origines, chanson, année, expressions)', async () => {
            await open('metiers-cartes'); let b = await body(); assert.match(b, /♣/); assert.match(b, /forgeron/i); assert.match(b, /Jean MAZAUD|Jean/);
            await open('affiche-origines'); b = await body(); assert.match(b, /Nous venons de/);
            await open('chanson-prenoms'); b = await body(); assert.match(b, /Jean|Pierre|Marie|Louis|Paul|Anne|Rose|Jeanne|Odette|Antoine/);
            await open('annee-vie'); await p.selectOption('[data-yr-form] [name=who]', '1000'); await sleep(300); await p.selectOption('[data-yr-form] [name=year]', '1919'); await sleep(500);
            b = await body(); assert.match(b, /1919/); assert.match(b, /29 ans/); assert.match(b, /Jeanne DURAND/);
            await open('dictionnaire-famille'); b = await textOf('[data-l23-plus="jeu-expressions"]'); assert.match(b, /Qu’est-ce que ça veut dire|Il pleut|choux|artichaut/);
        });

        await t('🃏 le memory : deux cartes retournées font un coup ; 🍽 le plan de table : tables, chevalets, réglage gardé', async () => {
            await open('memory-portraits');
            const n = await p.$$eval('[data-mem-card]', l => l.length); assert.ok(n >= 6, 'des cartes : ' + n);
            await p.click('[data-mem-card="0"]'); await sleep(150); await p.click('[data-mem-card="1"]'); await sleep(1500);
            assert.match(await p.$eval('[data-mem-score]', e => e.textContent), /Coups : 1\b|en 1 coup(?!s)/);
            await open('plan-table-cousins');
            await p.fill('[data-pt-form] [name=guests]', 'Camille ; Jean\nHugo ; Jean\nLina ; Louise\nNoé ; Louise\nRose ; Paul\nMalo ; Paul\nIris ; Paul\nTom ; Jean');
            await p.selectOption('[data-pt-form] [name=size]', '6'); await sleep(600);
            const tables = await p.$$eval('[data-pt-table]', l => l.map(e => e.innerText)); assert.equal(tables.length, 2, 'deux tables de six');
            assert.match(tables.join(' '), /Camille/); noLeak(tables.join(' '), 'plan de table');
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot23') || '{}')['plan-table']);
            assert.ok(saved && /Camille/.test(saved.guests), 'les invités gardés');
            const r = await preview(); assert.match(r.text, /Camille/, 'le plan imprimé');
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await sleep(300); await p.locator('.ui-actmenu-i').nth(1).click();
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000}); await sleep(500);
            const tent = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; const x = [...d.querySelectorAll('svg text')].map(e => e.textContent).join(' '); document.querySelector('dialog.k-print[open]').close(); return x; });
            assert.match(tent, /MAZAUD|DURAND|LACOMBE/, 'les chevalets'); noLeak(tent, 'chevalets');
            await open('plan-table-cousins'); assert.match(await p.$eval('[data-pt-form] [name=guests]', e => e.value), /Malo/, 'le réglage revient');
            const listed = await p.evaluate(() => fetch('assets/js/app.js', {cache: 'no-store'}).then(r => r.text()).then(s => s.includes("'genealogie-tresors-lot23'")));
            assert.ok(listed, 'dans les réglages enregistrés');
            await open('motif-tissu'); assert.ok(await p.$('[data-l23-color] .ui-color, .ui-color'), 'la couleur : le sélecteur de l’app');
        });

        await t('✉️ la lettre dans 10 ans : scellée, puis ↶ Annuler ; ✏️ la grille ✓ Vérifier ; 🎱 un tirage puis ↶ Annuler', async () => {
            const letters = () => B.api('tresors', {kind: 'letter'}).then(r => (r.items || []).filter(x => x.title === 'À ouvrir dans 10 ans').length);
            await open('lettres'); await p.fill('[data-cap-form] [name=body]', 'Chers enfants, voici la maison en 2026.'); await p.fill('[data-cap-form] [name=to]', 'Les petits');
            const env = await printed(() => p.click('[data-cap-print]')); assert.match(env.text, /À ouvrir le/);
            await p.click('[data-cap-seal]'); await p.waitForFunction(() => document.querySelector('[data-tr-page="lettres"]'), null, {timeout: 8000}); await sleep(800);
            assert.equal(await letters(), 1, 'la lettre est gardée');
            await undo(); await sleep(600); assert.equal(await letters(), 0, '↶ Annuler la retire');
            await open('mots-croises'); const cells = await p.$$('[data-cw]'); assert.ok(cells.length > 4, 'des cases : ' + cells.length);
            await cells[0].fill('A'); await p.click('[data-cw-check]'); await sleep(200); assert.match(await p.$eval('[data-cw-msg]', e => e.textContent), /sur/);
            await open('bingo-cousinade'); await p.click('[data-bg-draw]'); await sleep(250); const last = await p.$eval('[data-bg-last]', e => e.textContent); assert.match(last, /Tiré|\S/);
            assert.match(await textOf('[data-l23-plus="bingo-reunions"]'), /Tirés : 1 sur/);
            await undo(); assert.match(await textOf('[data-l23-plus="bingo-reunions"]'), /Pas encore de tirage|Tirés : 0/);
            await open('chanson-prenoms'); const [d] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.$eval('[data-song-txt]', b => b.click())]); assert.match(d.suggestedFilename(), /\.txt$/);
        });

        await t('💡 le fait à l’ouverture : éteint au départ ; coché, il paraît une fois à l’ouverture', async () => {
            await open('saviez-vous'); assert.equal(await p.$eval('[data-sv-boot]', e => e.checked), false, 'éteint par défaut');
            const p0 = await B.ctx.newPage(); await p0.addInitScript(() => { window.__toasts = []; const iv = setInterval(() => { const A = window.LCNDA_APP; if (A && A.toast && !A.__t23) { const o = A.toast; A.__t23 = 1; A.toast = (...a) => { window.__toasts.push(String(a[0])); return o(...a); }; clearInterval(iv); } }, 10); }); await p0.goto(B.base); await p0.waitForFunction(() => window.LCNDA_EXT?.L23, null, {timeout: 60000}); await sleep(5000);
            assert.equal(await p0.evaluate(() => window.__toasts.some(x => /Le saviez-vous/.test(x))), false, 'rien sans l’avoir coché'); await p0.close();
            await p.check('[data-sv-boot]'); await sleep(1800); // le réglage part dans la base (après 1 s) : la page suivante le reprend de là
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot23') || '{}')['saviez-vous']?.boot), true);
            const p2 = await B.ctx.newPage(); // on note les messages demandés à l'app
            await p2.addInitScript(() => { window.__toasts = []; const iv = setInterval(() => { const A = window.LCNDA_APP; if (A && A.toast && !A.__t23) { const o = A.toast; A.__t23 = 1; A.toast = (...a) => { window.__toasts.push(String(a[0])); return o(...a); }; clearInterval(iv); } }, 10); });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_EXT?.L23, null, {timeout: 60000});
            await p2.waitForFunction(() => window.__toasts.some(x => /Le saviez-vous/.test(x)), null, {timeout: 40000, polling: 250}).catch(async e => { throw new Error(e.message + ' ' + await p2.evaluate(() => JSON.stringify({ss: sessionStorage.getItem('lcnda-l23-fact'), pref: localStorage.getItem('genealogie-tresors-lot23'), t: window.__toasts, w: !!window.LCNDA_APP?.__t23, csrf: !!window.LCNDA_APP?.state?.csrf}))); });
            noLeak(await p2.evaluate(() => window.__toasts.join(' ')), 'le fait');
            await p2.close(); await p.uncheck('[data-sv-boot]'); await sleep(200);
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of [...KEYS, ...Object.keys(PLUS)]) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('.h-l23-plus *, [data-tr-body] > :not([data-l23-orig]) *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L23 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of [...KEYS, ...Object.keys(PLUS)]) { await open(k); const plus = PLUS[k] ? await textOf(`[data-l23-plus="${PLUS[k]}"]`) : await allText(); const m = plus.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`);
                    if (/Camille|Malo/.test(plus)) bad.push(`${k} : les invités tapés`);
                    if (await p.$('[data-tr-body] [data-cap-form], [data-tr-body] [data-cap-seal], [data-tr-body] [data-pt-form] textarea, [data-tr-body] [data-sv-boot]')) bad.push(`${k} : modifiable`); }
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L23 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot23.js', 'heritage-tresors-lot23b.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc|note): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L23, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('calendrier-perpetuel')); await p2.waitForSelector('[data-l23-plus="souvenirs"] h3', {timeout: 20000});
            assert.match(await p2.$eval('[data-l23-plus="souvenirs"]', e => e.textContent), /Days of remembrance|already existed/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 23 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
