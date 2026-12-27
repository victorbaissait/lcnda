#!/usr/bin/env node
/* ✨ Trésors — lot 25 (assets/js/heritage-tresors-lot25.js, -lot25b.js, -lot25c.js, -lot25d.js ; lib/tresors_lot25.php) :   node tests/test-tresors-lot25.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND ; communes réelles), plus une petite famille sur quatre
 * générations, une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE).
 *  1. les 25 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. les jeux : 🪢 pendu, 🔀 anagrammes, 🧬 le lien de parenté expliqué, 🎡 la roue (et ↶ Annuler), 📍 les km d'écart, ⚓ la bataille
 *     à deux, 🗾 le puzzle (un département posé), 🧩 le taquin, 🔮 la magie des âges, 🎲 les dés, 🏷 les gentilés ;
 *  4. les créations : grandes feuilles avec repères (🧶 🖌), sceau en miroir (SVG), carte de visite avec la rue, panneau sans logo ;
 *  5. lib/tresors_lot25.php : départements et gentilés, rien de caché en consultation ;
 *  6. réglages gardés (genealogie-tresors-lot25) ; 7. 390 px, clair et sombre ; 8. consultation : lecture seule ; 9. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'pendu-noms': 'jouer', 'charades-noms': 'jouer', 'anagrammes-noms': 'jouer', 'devine-lien': 'jouer', 'roue-tirage': 'jouer', 'quiz-gentiles': 'jouer',
    'villages-carte': 'lieux', 'bataille-villages': 'jouer', 'puzzle-departements': 'lieux',
    'labyrinthe-arbre': 'jouer', 'relie-points': 'jouer', 'pions-portraits': 'jouer', 'taquin-portrait': 'jouer', 'des-raconter': 'jouer', 'cocotte-questions': 'jouer', 'magie-ages': 'jouer',
    'monogramme-sceau': 'creer', 'lettrine-coloriage': 'creer', 'calligramme-arbre': 'creer', 'guirlande-fanions': 'creer', 'string-art-arbre': 'creer', 'gabarit-pyrogravure': 'creer',
    'pochoir-arbre': 'creer', 'panneau-village': 'creer', 'carte-visite-ancetre': 'creer'};
const KEYS = Object.keys(GROUPS);
const LEAK = /\bLéa\b|Hortense|VALOMBRE|\b1993\b/;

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
            foreach ([[1000,'Jean','MAZAUD','male','deceased',0,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],[1003,'Louis','MAZAUD','male','deceased',0,0],
                [1006,'Pierre','MAZAUD','male','deceased',0,0],[1007,'Anne','DURAND','female','deceased',0,0],[1008,'Antoine','LACOMBE','male','deceased',0,0],[1009,'Rose','DURAND','female','deceased',0,0],
                [1010,'Léa','MAZAUD','female','living',1,0],[1011,'Jeanne','DURAND','female','deceased',0,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1],
                [1015,'Henri','MAZAUD','male','deceased',0,0],[1016,'Claire','MAZAUD','female','deceased',0,0]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $R = $t('RESI'); $M = $tf('MARR');
            foreach ([[1000,'1890-03-12',1,'1960-04-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1003,'1892-07-01',1,'1970-03-03'],
                [1006,'1830-05-05',2,'1900-06-06'],[1007,'1835-04-04',2,'1910-07-07'],[1008,'1835-01-01',6,'1905-01-01'],[1009,'1840-02-02',3,'1915-02-02'],[1010,'1993-06-15',5,null],[1011,'1895-10-10',1,'1980-11-11'],
                [1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',4,'2010-02-02'],[1014,'1950-01-01',1,'2015-01-01'],[1015,'1922-01-01',5,'1999-01-01'],[1016,'1918-04-04',6,'1990-05-05']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $ev->execute(['person', 1001, null, $O, '1890', 1890, '1890-01-01', 2, '', 'meunier', '']);
            $ev->execute(['person', 1001, null, $R, '1895', 1895, '1895-01-01', 2, '12 rue du Moulin', '', '']);
            $ev->execute(['person', 1014, null, $R, '1990', 1990, '1990-01-01', 1, '3 impasse Secrète', '', '']);
            // une commune dont les données connaissent le gentilé (aucun en Corrèze) : le quiz des gentilés a de quoi jouer et s'imprimer
            $p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1090,'Landerneau','Finistère','France',48.4497,-4.2665)");
            $ev->execute(['person', 1008, null, $R, '1870', 1870, '1870-01-01', 1090, '', '', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012,1015]],[505,1012,1013,[1010,1014]],[506,1003,null,[1016]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L25 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot25'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(700); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input, title')].map(x => x.textContent || x.value || '').join(' '); });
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
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const clickJs = sel => p.evaluate(s => { const b = document.querySelector(s); if (!b) throw new Error('introuvable : ' + s); b.click(); }, sel);

        await t('les 25 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
            assert.deepEqual(await p.evaluate(k => k.filter(x => !(window.LCNDA_EXT.tresorRelated[x] || []).length), KEYS), [], 'chacun renvoie vers un trésor proche');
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

        await t('🪢 le pendu, 🔀 les anagrammes, 🧩 les charades', async () => {
            await open('pendu-noms'); for (const c of 'EAIOURSTNLMZDCBP') { if (await p.$(`[data-pd-k="${c}"]:not([disabled])`)) await p.click(`[data-pd-k="${c}"]`); }
            assert.match(await p.$eval('[data-pd-state]', e => e.textContent), /Gagné|Perdu/); assert.match(await p.$eval("[data-pd-score]", e => e.textContent), /1 gagné(?!s)|1 perdu(?!s)/);
            await clickJs('[data-pd-next]'); await p.keyboard.press('e'); await sleep(100); assert.ok(await p.$('[data-pd-k="E"][disabled]'), 'le clavier joue');
            await open('anagrammes-noms'); for (let i = 0; i < 25 && !(await p.$eval('[data-an-state]', e => e.textContent.trim())); i++) await p.click('[data-an-hint]');
            assert.match(await p.$eval('[data-an-state]', e => e.textContent), /Bravo/);
            await open('charades-noms'); assert.match(await body(), /Mon premier/); await p.click('[data-ch-show]'); assert.ok(await p.$('[data-ch-show].is-on'));
        });

        await t('🧬 le lien de parenté, avec l’explication', async () => {
            await open('devine-lien'); assert.match(await p.$eval('[data-kin-q]', e => e.textContent), /est… (de |d’)/); await p.click('[data-kin-opts] button');
            const why = await p.$eval('[data-kin-why]', e => e.textContent); assert.match(why, /ancêtre commun/); assert.match(why, /génération/); noLeak(why, 'explication');
            assert.ok(await p.$('[data-kin-opts] .is-ok'), 'la bonne réponse est montrée');
            const names = await p.evaluate(() => { const X = window.LCNDA_EXT.L25; return [X.kinTerm({da: 3, db: 3}, false), X.kinTerm({da: 3, db: 2}, true), X.kinTerm({da: 1, db: 1, half: true}, false)]; });
            assert.deepEqual(names, ['cousin issu de germain', 'tante à la mode de Bretagne', 'demi-frère']);
        });

        await t('🎡 la roue tourne, se remet à zéro, puis ↶ Annuler', async () => {
            await open('roue-tirage'); await clickJs('[data-rw-spin]'); await p.waitForFunction(() => document.querySelector('[data-rw-out] h3'), null, {timeout: 6000});
            const n1 = await p.$$eval('[data-rw-rot] path', l => l.length); await clickJs('[data-rw-reset]'); await sleep(200);
            assert.ok(await p.$$eval('[data-rw-rot] path', l => l.length) > n1, 'remise à zéro');
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(300); assert.equal(await p.$$eval('[data-rw-rot] path', l => l.length), n1, '↶ Annuler');
        });

        await t('📍 les villages sur la carte (km), ⚓ la bataille à deux, 🗾 le puzzle des départements, 🏷 les gentilés', async () => {
            await open('villages-carte'); const name = await p.$eval('[data-vc-name]', e => e.textContent); assert.ok(name.length > 2);
            const box = await (await p.$('[data-vc-map]')).boundingBox(); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(200);
            assert.match(await body(), new RegExp(`${name.replace(/[-]/g, '.')} · \\d+ km`));
            await open('bataille-villages'); await p.click('[data-nv-ready]'); await p.click('[data-nv-go]'); await p.click('[data-nv-ready]'); await p.click('[data-nv-go]');
            await p.click('[data-nv-grid="shots"] [data-nv-c="0,0"]', {force: true}); assert.match(await p.$eval('[data-nv-msg]', e => e.textContent), /A1.*(à l’eau|touché|coulé)/);
            assert.ok(await p.$('[data-nv-pass]'), 'passer la main');
            await open('puzzle-departements'); const b0 = await body(); assert.match(b0, /Corrèze/); assert.match(b0, /Gers/);
            await p.evaluate(() => document.querySelector('[data-dp-hint]').click()); await sleep(150); assert.match(await p.$eval('[data-dp-score]', e => e.textContent), /^1 /);
            const csv = String(await download('CSV', /departements-famille\.csv/)); assert.match(csv, /Corrèze/);
            await open('quiz-gentiles'); const g = await body(); assert.match(g, /habitants (?:de |d’).+ \?/); /* « d’Ussel » quand la commune tirée au sort commence par une voyelle */ assert.ok(await p.$('a[href*="wikidata.org"]'), 'la source ↗');
            if (await p.$('[data-gt-c]')) { await p.click('[data-gt-c]'); assert.ok(await p.$('[data-gt-why]')); }
            const api = await p.evaluate(() => window.LCNDA_APP.api('tresor25', {what: 'places'})); assert.ok(api.rows.some(r => r.dep === '19' && r.dep_name), 'le département de Treignac'); assert.ok(api.near.length >= 1, 'des gentilés des mêmes départements');
        });

        await t('🌀 🧩 🔮 🎲 ♟ ✏️ 🐦 : labyrinthe, taquin, magie, dés, pions, points, cocotte', async () => {
            await open('labyrinthe-arbre'); let r = await preview(); assert.equal(r.pages, 2, 'le labyrinthe et sa solution'); assert.match(r.text, /Toi/);
            await open('taquin-portrait'); const m0 = await p.$eval('[data-tq-score]', e => e.textContent);
            const moved = await p.evaluate(() => { const g = [...document.querySelectorAll('[data-tq-i]')], n = Math.round(Math.sqrt(g.length)), b = g.findIndex(x => !x.style.backgroundImage), c = [b - 1, b + 1, b - n, b + n].find(i => i >= 0 && i < g.length && (Math.abs(i - b) === n || Math.floor(i / n) === Math.floor(b / n))); g[c].click(); return c; });
            assert.ok(moved >= 0); assert.notEqual(await p.$eval('[data-tq-score]', e => e.textContent), m0, 'un coup compté');
            await open('magie-ages'); await p.check('[data-mg-k="2"]'); await p.check('[data-mg-k="4"]'); await clickJs('[data-mg-go]'); await sleep(100); assert.match(await p.$eval('[data-mg-out]', e => e.textContent), /^20/);
            await open('des-raconter'); await clickJs('[data-dc-roll]'); assert.match(await p.$eval('[data-dc-story]', e => e.textContent), /Raconte une histoire avec/);
            r = await preview(); assert.equal(r.pages, 2, 'les trois dés sur deux feuilles');
            await open('pions-portraits'); assert.ok(await p.$$eval('[data-pp-tok]', l => l.length) >= 20); await p.click('[data-seg="game"] [data-v="echecs"]'); assert.equal(await p.$$eval('[data-pp-tok]', l => l.length), 32);
            await open('relie-points'); assert.match(await body(), /Relie les points de 1 à 40/);
            await open('cocotte-questions'); r = await preview(); assert.match(r.text, /Comment la plier/); assert.match(r.text, /Rouge/);
        });

        await t('🧶 🖌 les grandes feuilles et leurs repères, 🔏 le sceau en miroir, 📇 la rue, 🪧 le panneau', async () => {
            await open('pochoir-arbre'); let r = await preview(); assert.ok(r.pages >= 10, 'le pochoir sur plusieurs feuilles : ' + r.pages); assert.match(r.text, /Feuille A1/); assert.match(r.text, /aligner les croix rouges/);
            await open('string-art-arbre'); await p.waitForSelector('[data-l21-out] [data-l21-page]', {timeout: 10000}); r = await preview(); assert.ok(r.pages >= 2); assert.match(r.text, /clous, un tous les 12 mm/);
            await open('gabarit-pyrogravure'); assert.match(await body(), /MAZAUD/);
            await open('monogramme-sceau'); const svg = String(await download('miroir', /miroir\.svg/)); assert.match(svg, /scale\(-1,1\)/); assert.match(svg, /FAMILLE MAZAUD/i);
            await open('carte-visite-ancetre'); await p.selectOption('[data-l21-form] [name=who]', '1001'); await sleep(400); const b = await body(); assert.match(b, /12 rue du Moulin/); assert.match(b, /MEUNIER/); assert.doesNotMatch(b, /impasse Secrète/);
            await open('panneau-village'); assert.match(await body(), /MAZAUD-LES-BAINS/); await p.click('[data-seg="kind"] [data-v="out"]'); await sleep(300); assert.ok(await p.$('[data-l21-out] line'), 'le panneau de sortie, barré');
            await open('calligramme-arbre'); assert.match(await body(), /Pierre/); await open('guirlande-fanions'); assert.match(await body(), /Jean|Pierre/);
            await open('lettrine-coloriage'); assert.match(await body(), /AZAUD|ACOMBE|URAND/);
        });

        await t('les réglages gardés (genealogie-tresors-lot25), la couleur de l’app', async () => {
            await open('pochoir-arbre'); await p.fill('[data-l21-form] [name=w]', '60'); await p.press('[data-l21-form] [name=w]', 'Tab'); await p.click('[data-l21-form] [data-seg="leaves"] [data-v="3"]'); await sleep(700);
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot25') || '{}')['pochoir-arbre']);
            assert.equal(saved && saved.w, '60'); assert.equal(saved.leaves, '3');
            await open('pochoir-arbre'); assert.equal(await p.$eval('[data-l21-form] [name=w]', e => e.value), '60', 'le réglage revient');
            assert.ok(await p.$('[data-l21-form] .ui-color'), 'la couleur : le sélecteur de l’app');
            for (const f of ['assets/js/app.js', 'api.php']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes("'genealogie-tresors-lot25'"), f);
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

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L25 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const m = (await allText()).match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('relie-points'); if (await p.$('[data-l21-form] [name=file]')) bad.push('une photo de l’ordinateur en consultation');
                await open('monogramme-sceau'); if (await p.$('[data-mo-seal]')) bad.push('le dessin vectoriel en consultation');
                const api = await p.evaluate(() => window.LCNDA_APP.api('tresor25', {what: 'places'})); if (JSON.stringify(api).match(LEAK)) bad.push('lib/tresors_lot25.php');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L25 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot25.js', 'heritage-tresors-lot25b.js', 'heritage-tresors-lot25c.js', 'heritage-tresors-lot25d.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L25, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('devine-lien')); await p2.waitForSelector('[data-kin-q]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /common ancestor/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 25 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
