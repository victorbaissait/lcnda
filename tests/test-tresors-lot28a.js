#!/usr/bin/env node
/* ✨ Trésors — lot 28 (A, aînés et accessibilité : assets/js/heritage-tresors-lot28a.js) :   node tests/test-tresors-lot28a.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE, sa sœur), chacune avec une note ; une note
 * sur Pierre (« Il a sauvé le moulin de la crue de 1910. »), trois mariages datés ; deux sons rangés au mur des voix (un de Pierre,
 * un sans nom).
 *  1. les 6 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle sur ce qui s'imprime ;
 *  3. ce que chacun montre : le lien (« Ton père ») même depuis une vivante jamais nommée, les gros caractères et la suite, l'histoire
 *     qui s'allume et s'arrête, l'imagier qui parle, le jeu « Qui parle ? » (bonne réponse, voix nommée), les noces fêtées et à venir ;
 *  4. réglages gardés (genealogie-tresors-lot28a, dans la liste des réglages) ; 5. 390 px, clair et sombre ;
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
const GROUPS = {'cartes-souvenirs': 'memoire', 'livret-gros-caracteres': 'memoire', 'histoires-soir': 'memoire', imagier: 'creer', 'qui-parle': 'jouer', 'noces-carnet': 'memoire'};
const KEYS = Object.keys(GROUPS), PRINTED = KEYS.filter(k => k !== 'qui-parle');
const LEAK = /\bLéa\b|Hortense|\b1993\b|course de 2015|secret de famille/;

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
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 503, $M, '12 mai 1862', 1862, '1862-05-12', 6, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            $n = $p->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',?,?,?)");
            $n->execute([1001, '', 'Il a sauvé le moulin de la crue de 1910. Toute la vallée en parlait encore longtemps après.']);
            $n->execute([1010, '', 'Léa a gagné la course de 2015 à Treignac.']);
            $n->execute([1014, '', 'Un secret de famille bien gardé.']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28a && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L21b, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot28a'); });
        // 🎧 deux sons au mur des voix : un de Pierre, un sans nom (un petit son fabriqué ici, 3 secondes)
        const voices = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, rate = 8000, n = rate * 3, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
            w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
            for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(i / rate * 2 * Math.PI * 440) * 8000), true);
            const out = []; for (const [title, pid] of [['Pierre raconte le moulin', 1001], ['Chanson sans nom', 0]]) { const m = await T.upload(new Blob([buf], {type: 'audio/wav'}), 'audio', title, 'voix.wav'); await T.save({kind: 'voices', title, ...(pid ? {person_id: pid} : {}), data: {media_id: m.media_id}}); out.push(m.media_id); } return out; });
        assert.equal(voices.length, 2);
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        /** ce que montre la page, sans les menus de choix (la personne de départ peut y être une vivante, à l'écran seulement) */
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text')].map(x => x.textContent).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const svgText = () => p.$$eval('[data-tr-page] [data-tr-body] svg text', l => l.map(x => x.textContent).join(' '));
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
        const pick = async (sel, value) => { await p.selectOption(`[data-tr-page] ${sel}`, String(value)); await sleep(600); };

        await t('les 6 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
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

        await t('🗂 les cartes de souvenirs : le lien, et une vivante choisie n’est jamais nommée', async () => {
            await open('cartes-souvenirs'); await p.waitForSelector('[data-cs-list] li');
            const list = await p.$eval('[data-cs-list]', e => e.textContent); assert.match(list, /Pierre MAZAUD — Ton père/); assert.match(list, /Marie LACOMBE — Ta mère/); assert.match(list, /Ton grand-père/);
            let s = await svgText(); assert.match(s, /Ton père/); assert.match(s, /Te souviens-tu|Que te rappelle|Quelle chanson|Quel plat|Où passait|plus beau souvenir|Quel métier|son village/);
            await pick('[name=who]', 1010); await p.waitForSelector('[data-cs-list] li');
            const l2 = await p.$eval('[data-cs-list]', e => e.textContent); assert.match(l2, /Paul MAZAUD — Ton père/); assert.match(l2, /Odette LACOMBE — Ta mère/); noLeak(l2, 'cartes depuis Léa');
            s = await svgText(); noLeak(s, 'cartes depuis Léa (dessin)'); noLeak((await preview()).text, 'cartes depuis Léa (impression)');
            await p.click('[data-tr-page] [data-seg="size"] [data-v="4"]'); await sleep(500); assert.match(await svgText(), /Paul MAZAUD/);
            await p.click('[data-cs-say="0"]'); await sleep(200);
        });

        await t('🔠 le livret en gros caractères : la taille, la note de la fiche, la suite sur la page d’après', async () => {
            await open('livret-gros-caracteres'); await p.waitForSelector('[data-lg-sum]');
            const s20 = await p.$eval('[data-lg-sum]', e => e.textContent); assert.match(s20, /texte de 20 points/);
            assert.match(await svgText(), /moulin/); assert.match(await svgText(), /Notre famille/);
            const n20 = Number(s20.match(/^(\d+) pages/)[1]);
            await p.click('[data-tr-page] [data-seg="pt"] [data-v="28"]'); await sleep(700);
            const s28 = await p.$eval('[data-lg-sum]', e => e.textContent); assert.match(s28, /texte de 28 points \(environ 7,1 mm de haut\)/);
            assert.ok(Number(s28.match(/^(\d+) pages/)[1]) >= n20, `${s28} / ${s20}`);
            const sizes = await p.$$eval('[data-tr-page] [data-tr-body] svg text', l => l.map(x => Number(x.getAttribute('font-size'))).filter(Boolean)); assert.ok(Math.max(...sizes) >= 9.8, 'les noms en très gros');
        });

        await t('🌙 les histoires du soir : le texte s’allume, s’arrête ; pour les grands, la note de la fiche', async () => {
            await open('histoires-soir'); await p.waitForSelector('[data-hs-s]');
            assert.ok((await p.$$eval('[data-hs-s]', l => l.length)) >= 4); assert.match(await p.$eval('[data-hs-box]', e => e.textContent), /Il était une fois/); assert.match(await p.$eval('[data-hs-box]', e => e.textContent), /Bonne nuit/);
            await p.evaluate(() => { window.speechSynthesis.speak = () => {}; }); // la lecture ne finit jamais ici : on regarde seulement le texte allumé
            await p.click('[data-tr-page] .page-header [data-hs-play]'); await p.waitForSelector('[data-hs-s="0"].is-on', {timeout: 5000});
            await p.click('[data-hs-stop]'); assert.equal(await p.$$eval('[data-hs-s].is-on', l => l.length), 0);
            await pick('[name=who]', 1001); await p.click('[data-tr-page] [data-seg="kind"] [data-v="grands"]'); await sleep(600);
            const b = await p.$eval('[data-hs-box]', e => e.textContent); assert.match(b, /Ce soir, je vais te raconter l’histoire de Pierre MAZAUD/); assert.match(b, /moulin de la crue de 1910/);
            await p.click('[data-tr-page] [data-seg="n"] [data-v="3"]'); await sleep(600); assert.equal(await p.$$eval('[data-hs-box] article', l => l.length), 3);
        });

        await t('🧸 l’imagier : un mot par image, l’image touchée s’allume', async () => {
            await open('imagier'); await p.waitForSelector('[data-im-grid] [data-im-say]');
            const words = await p.$$eval('[data-im-grid] b', l => l.map(x => x.textContent)); assert.ok(words.includes('Papa Pierre'), words.join(', ')); assert.ok(words.includes('Maman Marie'), words.join(', ')); assert.ok(words.includes('Papi Pierre'), words.join(', '));
            assert.match(await svgText(), /Mon imagier/);
            await p.click('[data-tr-page] [data-seg="word"] [data-v="prenom"]'); await sleep(500); assert.ok((await p.$$eval('[data-im-grid] b', l => l.map(x => x.textContent))).includes('Pierre'));
            await p.click('[data-im-say="0"]'); assert.equal(await p.$eval('[data-im-say="0"]', e => e.classList.contains('is-on')), true);
            await pick('[name=who]', 1010); const w2 = await p.$$eval('[data-im-grid] b', l => l.map(x => x.textContent)); assert.ok(w2.length >= 2); noLeak(w2.join(' ') + await svgText(), 'imagier depuis Léa');
        });

        await t('🗣 Qui parle ? : la bonne réponse, et une voix sans nom qu’on nomme', async () => {
            await open('qui-parle'); await p.waitForSelector('[data-qp-choices] [data-qp-pick]');
            assert.ok(await p.$('[data-qp-choices] [data-qp-pick="1001"]'), 'Pierre est proposé');
            assert.equal(await p.$$eval('[data-qp-choices] [data-qp-pick]', l => l.length), 4);
            await p.click('[data-qp-play]'); await sleep(300);
            await p.click('[data-qp-pick="1001"]'); assert.equal(await p.$eval('[data-qp-pick="1001"]', e => e.classList.contains('is-good')), true);
            assert.match(await p.$eval('[data-qp-said]', e => e.textContent), /Bien joué.*Pierre raconte le moulin/);
            await p.click('[data-qp-next]'); assert.match(await p.$eval('[data-qp-score]', e => e.textContent), /Question 2 sur 5 · score : 1/);
            assert.match(await p.$eval('[data-qp-tag]', e => e.textContent), /Chanson sans nom/);
            await p.evaluate(() => { document.querySelector('[data-qp-tag]').open = true; });
            await p.selectOption('[data-qp-un] [data-qp-who]', '1002'); await p.click('[data-qp-un] [data-qp-save]'); await sleep(1200);
            assert.equal(await p.$('[data-qp-tag]'), null, 'plus de voix sans nom');
            const items = await p.evaluate(() => window.LCNDA_EXT.tresors.T.items('voices').then(l => l.filter(x => x.title === 'Chanson sans nom').map(x => x.person_id))); assert.deepEqual(items, [1002]);
            await p.click('[data-tr-page] [data-seg="n"] [data-v="10"]'); await sleep(300); assert.match(await p.$eval('[data-qp-score]', e => e.textContent), /Question 1 sur 10/);
        });

        await t('💍 le carnet des noces : années ensemble, noces fêtées, à venir, la page des noms, ⤓ CSV', async () => {
            await open('noces-carnet'); await p.waitForSelector('[data-nc-list] li');
            const l = await p.$eval('[data-nc-list]', e => e.textContent);
            assert.match(l, /Pierre MAZAUD et Marie LACOMBE/); assert.match(l, /Ensemble 45 ans/); assert.match(l, /noces d’argent \(1910\)/); assert.match(l, /noces de vermeil \(1930\)/);
            assert.match(l, /À venir : les 150 ans de leur mariage, le 20 juin 2035/); assert.match(l, /Jean MAZAUD et Jeanne DURAND/); assert.match(l, /Ensemble 41 ans/);
            assert.equal(await p.$$eval('[data-nc-names] li', x => x.length), 22);
            const s = await svgText(); assert.match(s, /Le carnet des anniversaires de mariage/); assert.match(s, /noces d’or/);
            const csv = String(await download('CSV', /carnet-des-noces\.csv/)); assert.match(csv, /noces d’argent/); noLeak(csv, 'CSV des noces');
            await p.click('[data-tr-page] [name=gold]'); await sleep(500); assert.match(await shown(), /Aucun couple n’a fêté ses noces d’or/);
            await p.click('[data-tr-page] [name=gold]'); await sleep(700); assert.ok(await p.$('[data-nc-list] li'), 'le réglage décoché : les couples reviennent');
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('imagier'); await p.click('[data-tr-page] [data-seg="n"] [data-v="1"]'); await sleep(600);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28a') || ''), /"imagier":\{[^}]*"n":"1"/);
            await open('imagier'); assert.equal(await p.$eval('[data-tr-page] [data-seg="n"] [aria-pressed="true"]', e => e.dataset.v), '1');
            await open('qui-parle'); assert.equal(await p.$eval('[data-tr-page] [data-seg="n"] [aria-pressed="true"]', e => e.dataset.v), '10');
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(src.split("'genealogie-tresors-lot28a'").length - 1, 1, f + ' : une seule fois'); }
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
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28a && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('livret-gros-caracteres'); if (await p.$('[data-tr-page] [name=title]')) bad.push('du texte à taper en consultation');
                await open('qui-parle'); if (await p.$('[data-qp-tag], [data-qp-save]')) bad.push('nommer une voix en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28a && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot28a.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 200, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28a, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('cartes-souvenirs')); await p2.waitForSelector('[data-cs-list]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /Your father/);
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('noces-carnet')); await p2.waitForSelector('[data-nc-list]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /silver anniversary/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 28 (A) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
