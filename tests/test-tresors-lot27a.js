#!/usr/bin/env node
/* ✨ Trésors — lot 27, 1re moitié (assets/js/heritage-tresors-lot27.js, -lot27b.js, lib/tresors_lot27.php) :   node tests/test-tresors-lot27a.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE), chacune avec une note ; une note sur Pierre
 * (« Il a sauvé le moulin de la crue de 1910. »), des métiers (meunier, cultivateur).
 *  1. les 13 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. ce que chacun montre : l'anecdote vraie de Pierre, ⤓ CSV, les tailles réelles (boîtes, globe, planche, bandeau), les rabats qui se
 *     soulèvent, la légende de la carte et ses fils, le décor du diorama d'après les métiers, le carnet du village ;
 *  4. réglages gardés (genealogie-tresors-lot27, dans la liste des réglages) ; 5. 390 px, clair et sombre ;
 *  6. consultation : lecture seule, rien n'est envoyé, aucune note de vivante ; 7. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'marque-places': 'creer', 'sous-verres': 'creer', 'cadre-photo': 'creer', 'arbre-vivant': 'jouer', 'carte-murale': 'lieux', 'marionnettes-doigts': 'jouer', 'boites-gigognes': 'creer',
    'livre-rabats': 'jouer', 'carnet-explorateur': 'lieux', diorama: 'creer', 'globe-fuseaux': 'lieux', 'bandeau-tasse': 'creer', 'planche-autocollants': 'creer'};
const KEYS = Object.keys(GROUPS);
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
            $ev->execute(['person', 1006, null, $O, '1860', 1860, '1860-01-01', 2, '', 'cultivateur', '']);
            $ev->execute(['person', 1008, null, $O, '1870', 1870, '1870-01-01', 6, '', 'cultivateur', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 503, $M, '12 mai 1862', 1862, '1862-05-12', 6, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            // 🍽 les notes : celle de Pierre fait l'anecdote ; celles de Léa (vivante) et d'Hortense (confidentielle) ne sortent jamais
            $n = $p->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',?,?,?)");
            $n->execute([1001, '', 'Il a sauvé le moulin de la crue de 1910. Toute la vallée en parlait encore longtemps après.']);
            $n->execute([1010, '', 'Léa a gagné la course de 2015 à Treignac.']);
            $n->execute([1014, '', 'Un secret de famille bien gardé.']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L27 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot27'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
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
        const lastPages = () => p.evaluate(() => { const svg = document.querySelectorAll('[data-tr-page] [data-tr-body] svg'); return [...svg].map(s => s.getAttribute('viewBox') || ''); });
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les 13 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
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
                    if (!(await p.$('[data-tr-page] [data-tr-body] svg'))) bad.push(`${k} : aucun dessin`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🍽 🥤 🖼 🌳 🧤 📦 : l’anecdote vraie, les vraies tailles, le plan des rubans', async () => {
            await open('marque-places'); await p.waitForSelector('[data-mp-list] li');
            const list = await p.$eval('[data-mp-list]', e => e.textContent); assert.match(list, /Camille/); assert.match(list, /Pierre MAZAUD/); assert.match(list, /moulin de la crue de 1910/); noLeak(list, 'marque-places');
            assert.match(await body(), /Tu es assis à la place de/);
            const csv = String(await download('CSV', /marque-places\.csv/)); assert.match(csv, /moulin de la crue/); noLeak(csv, 'CSV des marque-places');
            await p.fill('[data-tr-page] [name=guests]', ''); await p.fill('[data-tr-page] [name=blank]', '0'); await p.dispatchEvent('[data-tr-page] [name=blank]', 'input'); await sleep(500);
            assert.match(await body(), /Écris au moins un prénom/);
            await p.fill('[data-tr-page] [name=guests]', 'Malo'); await p.dispatchEvent('[data-tr-page] [name=guests]', 'input'); await sleep(500);
            assert.equal(await p.$$eval('[data-mp-list] li', l => l.length), 1);
            assert.ok((await lastPages()).some(v => /0 0 210 297/.test(v)), 'une page A4 en millimètres');
            await open('sous-verres'); assert.match(await body(), /Famille MAZAUD/);
            await open('cadre-photo'); assert.match(await body(), /La cousinade MAZAUD/); assert.ok((await lastPages()).length >= 4, 'le cadre est en plusieurs feuilles');
            await open('arbre-vivant'); assert.match(await p.$eval('[data-lt-sum]', e => e.textContent), /\d+ joueurs, \d+ rubans/); const b = await body(); assert.match(b, /Pierre MAZAUD/); assert.match(b, /rubans?/);
            await open('marionnettes-doigts'); assert.match(await body(), /Jean MAZAUD|Pierre MAZAUD|Pierre|Jean/);
            await open('boites-gigognes'); assert.match(await p.$eval('[data-box-sizes]', e => e.textContent), /Côtés des boîtes : 32 ·/);
        });

        await t('📌 🌍 🧭 : la carte murale, le globe, le carnet du village, avec les vrais lieux', async () => {
            await open('carte-murale'); await p.waitForSelector('[data-wm-legend] li'); const lg = await p.$eval('[data-wm-legend]', e => e.textContent);
            assert.match(lg, /Treignac|Chamberet|Eymoutiers/); assert.ok(await p.$('[data-wm-threads] li'), 'les fils à tendre'); assert.ok(await p.$('[data-tr-page] a[href^="https://www.naturalearthdata.com"]'), 'la source ↗');
            await open('globe-fuseaux'); assert.match(await p.$eval('[data-globe-legend]', e => e.textContent), /Fuseaux de 21 × 126 mm, pour une balle de 8 cm/);
            await open('carnet-explorateur'); await p.waitForSelector('[data-ex-facts] li'); assert.match(await p.$eval('[data-ex-facts]', e => e.textContent), /MAZAUD|LACOMBE|DURAND/);
            const b = await body(); assert.match(b, /Carnet d’explorateur/); assert.match(b, /À trouver sur place/);
        });

        await t('🙈 🏠 ☕ 🏷 : les rabats se soulèvent, le décor suit les métiers, le bandeau et la planche à la bonne taille', async () => {
            await open('livre-rabats'); await p.waitForSelector('[data-flap]');
            assert.match(await p.$eval('[data-flap="0"]', e => e.textContent), /Je suis|J’ai/);
            await p.click('[data-flap="0"] > button'); assert.equal(await p.$eval('[data-flap="0"]', e => e.classList.contains('is-open')), true);
            assert.equal(await p.$eval('[data-flap="0"] > button', e => e.getAttribute('aria-expanded')), 'true');
            await p.click('[data-flap="0"] > button'); assert.equal(await p.$eval('[data-flap="0"]', e => e.classList.contains('is-open')), false);
            await open('diorama'); assert.match(await p.$eval('[data-dio-scene]', e => e.textContent), /cultivateur|meunier/); assert.match(await p.$eval('[data-dio-scene]', e => e.textContent), /La ferme|ferme/i);
            await open('bandeau-tasse'); assert.match(await body(), /200 × 90 mm/); assert.ok((await lastPages()).some(v => /0 0 297 210/.test(v)), 'A4 à l’italienne');
            await open('planche-autocollants'); assert.match(await p.$eval('[data-st-sum]', e => e.textContent), /21 étiquettes de 63,5 × 38,1 mm/);
            await p.selectOption('[data-tr-page] [name=fmt]', {index: 1}); await sleep(500); assert.match(await p.$eval('[data-st-sum]', e => e.textContent), /24 étiquettes de 70 × 37 mm/);
        });

        await t('réglages gardés, et dans la liste des réglages enregistrés', async () => {
            await open('livre-rabats'); await p.click('[data-tr-page] [data-seg="k"] [data-v="2"]'); await sleep(600);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot27') || ''), /"livre-rabats":\{[^}]*"k":"2"/);
            await open('livre-rabats'); assert.equal(await p.$eval('[data-tr-page] [data-seg="k"] [aria-pressed="true"]', e => e.dataset.v), '2');
            assert.equal(await p.$$eval('[data-flap="0"] > button > span', l => l.length), 2);
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.match(src, /'genealogie-tresors-lot27'/, f); assert.equal(src.split("'genealogie-tresors-lot27'").length - 1, 1, f + ' : une seule fois'); }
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
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L27 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('marque-places'); if (await p.$('[data-tr-page] [name=guests]')) bad.push('des prénoms à taper en consultation');
                await open('carnet-explorateur'); if (await p.$('[data-tr-page] [name=extra]')) bad.push('du texte à taper en consultation');
                const rows = await p.evaluate(() => window.LCNDA_APP.api('tresor27', {what: 'anecdotes'}).then(r => r.rows.map(x => x.text).join(' | '))); noLeak(rows, 'le serveur (anecdotes)');
                const w = await p.evaluate(() => window.LCNDA_APP.api('tresor27', {what: 'anecdotes'}, {method: 'POST', body: {}}).then(() => 'écrit', e => e.message)); if (w === 'écrit') bad.push('le serveur accepte un envoi en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l.filter(u => !/action=tresor27\b/.test(u)), []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L27 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('le serveur ne donne que les notes des disparus non confidentiels', async () => {
            const rows = await p.evaluate(() => window.LCNDA_APP.api('tresor27', {what: 'anecdotes'}).then(r => r.rows));
            assert.ok(rows.some(r => r.id === 1001 && /moulin de la crue de 1910\./.test(r.text)), JSON.stringify(rows).slice(0, 300));
            assert.ok(!rows.some(r => r.id === 1010 || r.id === 1014), 'ni Léa ni Hortense');
            const bad = await p.evaluate(() => window.LCNDA_APP.api('tresor27', {what: 'nimporte'}).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot27.js', 'heritage-tresors-lot27b.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L27, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('marque-places')); await p2.waitForSelector('[data-mp-list]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /You are sitting in the seat of|From a note on their record/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 27 (1re moitié) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
