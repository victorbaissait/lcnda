#!/usr/bin/env node
/* ✨ Trésors — lot 24 (assets/js/heritage-tresors-lot24.js, heritage-tresors-lot24b.js) :   node tests/test-tresors-lot24.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE).
 *  1. les 9 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 👶 le prénom du bébé n'est écrit que la case cochée, et n'est gardé nulle part ; ☁️ 🧱 ⤓ CSV ; 🪙 gratter, puis ↶ Annuler ;
 *     🖼 PNG ; 📗 le livre ; 🍽 la veille / le lendemain ;
 *  4. les trésors qui existaient déjà, améliorés : 🚶 GPX, 🍽️ l'époque (↗), 🎶 la jeunesse (↗), 🌦️ les mariages, ⚖️ les cartes, 🗝️ les cachettes ;
 *  5. réglages gardés (genealogie-tresors-lot24) ; 6. 390 px, clair et sombre ; 7. consultation : lecture seule ; 8. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'tes-ancetres': 'memoire', 'nuage-prenoms': 'decouvrir', 'mini-arbre': 'creer', 'arbre-accordeon': 'creer', 'arbre-briques': 'creer',
    'carte-gratter': 'lieux', 'fond-arbre': 'creer', 'livre-grands-parents': 'creer', 'ancetre-table': 'decouvrir'};
const KEYS = Object.keys(GROUPS), OLD = ['promenade', 'menu-noces', 'tubes-epoque', 'meteo-jour', 'plus-vieux', 'chasse'];
const LEAK = /\bLéa\b|Hortense|\b1993\b|Zoé/;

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
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L24 && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot24'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(600); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' ') + ' ' + [...b.querySelectorAll('img[src^="data:image/svg"]')].map(i => decodeURIComponent(i.src)).join(' '); });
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

        await t('les 9 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            assert.deepEqual(await p.evaluate(o => o.filter(k => !window.LCNDA_EXT.tresorFeatures.find(f => f.key === k)?.__l24), OLD), [], 'les anciens sont améliorés');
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

        await t('👶 le prénom du bébé : seulement la case cochée, gardé nulle part', async () => {
            await open('tes-ancetres');
            await p.fill('[data-l21-form] [name=baby]', 'Zoé'); await p.press('[data-l21-form] [name=baby]', 'Tab'); await sleep(700);
            let r = await preview(); assert.match(r.text, /Cher petit bébé/); assert.doesNotMatch(r.text, /Zoé/); assert.match(r.text, /Pierre MAZAUD/); noLeak(r.text, 'lettre');
            await p.check('[data-l21-form] [name=named]'); await sleep(600);
            r = await preview(); assert.match(r.text, /Zoé/, 'la case cochée : son prénom');
            const saved = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot24') || ''); assert.doesNotMatch(saved, /Zoé/); assert.doesNotMatch(saved, /"named"/);
        });

        await t('☁️ 🧱 🔘 🪗 📗 🍽 🖼 : ce que chacun montre ; ⤓ CSV et PNG', async () => {
            await open('nuage-prenoms'); assert.match(await body(), /Pierre/); assert.ok(await p.$('[data-cloud-top] li'));
            let csv = String(await download('CSV', /prenoms\.csv/)); assert.match(csv, /Pierre/); noLeak(csv, 'CSV des prénoms');
            await open('arbre-briques'); assert.match(await body(), /1×/); csv = String(await download('CSV', /briques\.csv/)); assert.match(csv, /1×8/);
            await open('mini-arbre'); assert.ok(await p.$('[data-l21-out] [data-l21-page] svg')); assert.match(await body(), /Jean/);
            await open('arbre-accordeon'); assert.match(await body(), /Jean MAZAUD/); assert.match(await body(), /Bande 1 sur/);
            await open('livre-grands-parents'); let b = await body(); assert.match(b, /Mes 4 grands-parents/); assert.match(b, /Pierre MAZAUD/); assert.match(b, /Antoine LACOMBE/);
            const r = await preview(); assert.ok(r.pages >= 3, 'trois feuilles : ' + r.pages);
            await open('ancetre-table'); const d0 = await p.$eval('[data-tab-date]', e => e.textContent); assert.ok(await p.$('[data-tab-q] li'), 'des questions');
            await p.click('[data-tab-next]'); await sleep(200); assert.notEqual(await p.$eval('[data-tab-date]', e => e.textContent), d0, 'le lendemain');
            await open('fond-arbre'); assert.ok(await p.$('[data-wt-img]')); await p.selectOption('[data-wt-form] [name=size]', 'tel'); await sleep(300);
            const png = await download('PNG', /fond-ecran-arbre-tel\.png/); assert.equal(png.slice(1, 4).toString(), 'PNG');
            b = await allText(); assert.match(b, /Jean MAZAUD/);
        });

        await t('🪙 la carte à gratter : un pays découvert, tout recouvert, puis ↶ Annuler', async () => {
            await open('carte-gratter');
            if (!(await p.$('[data-sc-map] svg'))) { assert.match(await body(), /pas installée|latitude/); return; }
            const n0 = await p.$$eval('[data-sc-chip].is-on', l => l.length); await p.click('[data-sc-chip]:not(.is-on)'); await sleep(200);
            assert.equal(await p.$$eval('[data-sc-chip].is-on', l => l.length), n0 + 1); assert.match(await body(), /France/);
            await p.click('[data-sc-reset]'); await sleep(200); assert.equal(await p.$$eval('[data-sc-chip].is-on', l => l.length), 0);
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(300); assert.equal(await p.$$eval('[data-sc-chip].is-on', l => l.length), n0 + 1, '↶ Annuler');
        });

        await t('les trésors qui existaient déjà, améliorés (GPX, époque ↗, jeunesse ↗, mariages, cartes, cachettes)', async () => {
            await open('promenade'); assert.ok(await p.$('[data-wk-foot]'), 'à pied');
            const gpx = String(await download('GPX', /promenade\.gpx/)); assert.match(gpx, /<gpx[\s\S]*<wpt lat=/); noLeak(gpx, 'GPX');
            await open('menu-noces'); assert.ok(await p.$('[data-menu-era] a[href^="https://"]'), 'l’époque, avec ses sources ↗');
            await open('tubes-epoque'); assert.ok(await p.$('[data-youth] li a[href^="https://"]'), 'la jeunesse, avec des liens ↗'); assert.match(await p.$eval('[data-youth]', e => e.textContent), /Les années 18/);
            noLeak(await p.$eval('[data-youth]', e => e.textContent), 'jeunesse');
            await open('meteo-jour'); await p.waitForSelector('[data-wxm-table], [data-wxm-noinstall], [data-wxm] .k-empty, [data-wxm] [class*=empty]', {timeout: 15000}); noLeak(await p.$eval('[data-wxm]', e => e.textContent), 'mariages');
            if (await p.$('[data-wxm-form]')) { await p.fill('[data-wxm-form] [name=d]', '2015-06-20'); await p.selectOption('[data-wxm-form] [name=pl]', {label: 'Auch'}); await p.click('[data-wxm-form] [type=submit]');
                await p.waitForFunction(() => document.querySelector('[data-wxm-mine], [data-wxm-noinstall]'), null, {timeout: 15000}); }
            await open('plus-vieux'); const r = await preview(); assert.ok(r.pages >= 1); assert.match(r.text, /Qui est né le premier/); noLeak(r.text, 'cartes plus vieux');
            await open('chasse'); await p.click('[data-l24-spot]'); assert.match(await p.$eval('[data-hu-form] textarea[name=spots]', e => e.value), /nappe|grenier|cave/);
        });

        await t('les réglages gardés (genealogie-tresors-lot24), la couleur de l’app', async () => {
            await open('arbre-accordeon'); await p.click('[data-l21-form] [data-seg="mode"] [data-v="pat"]'); await p.fill('[data-l21-form] [name=title]', 'Les MAZAUD'); await p.press('[data-l21-form] [name=title]', 'Tab'); await sleep(700);
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot24') || '{}')['arbre-accordeon']);
            assert.equal(saved && saved.mode, 'pat'); assert.equal(saved.title, 'Les MAZAUD');
            await open('arbre-accordeon'); assert.equal(await p.$eval('[data-l21-form] [name=title]', e => e.value), 'Les MAZAUD', 'le réglage revient');
            assert.ok(await p.$('[data-l21-form] .ui-color'), 'la couleur : le sélecteur de l’app');
            for (const f of ['assets/js/app.js', 'api.php']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes("'genealogie-tresors-lot24'"), f);
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of [...KEYS, ...OLD]) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *, [data-l24-more] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante ni fiche confidentielle, pas de prénom de bébé à taper', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L24 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of [...KEYS, ...OLD]) { await open(k); const m = (await allText()).match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('tes-ancetres'); if (await p.$('[data-l21-form] [name=baby]')) bad.push('le prénom du bébé se demande en consultation');
                await open('livre-grands-parents'); if (await p.$('[data-l21-form] [name=kid]')) bad.push('le prénom de l’enfant se demande en consultation');
                await open('meteo-jour'); if (await p.$('[data-wxm-form]')) bad.push('mon mariage se demande en consultation');
                await open('chasse'); if (await p.$('[data-l24-spots]')) bad.push('les cachettes en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L24 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of ['heritage-tresors-lot24.js', 'heritage-tresors-lot24b.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 150, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L24, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('ancetre-table')); await p2.waitForSelector('[data-tab-card]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /questions to ask/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 24 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
