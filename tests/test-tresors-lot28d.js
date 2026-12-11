#!/usr/bin/env node
/* ✨ Trésors — lot 28, groupe D (assets/js/heritage-tresors-lot28d.js) :   node tests/test-tresors-lot28d.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations
 * autour d'une personne de départ VIVANTE (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE) ; un portrait,
 * des prénoms rares pour compter (Philomène, Philomène-Rose, Célestin, Célestine).
 *  1. les 6 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), propose 📐 la mise en page, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 🪭 l'éventail (les ancêtres par génération, la feuille et la page de montage), 🎼 la boîte à musique (les notes, 15 / 30 notes,
 *     ▶ Écouter), 🎞 la photo ancienne (procédés, avant / après, PNG), 📔 l'almanach (l'année, la famille, 12 mois, dictons sans saint,
 *     sources ↗), 🂠 le jeu de cartes (32 / 52 cartes, figures avec les ancêtres, dos), 🔤 le prénom (exact, composé, même famille) ;
 *  4. réglages gardés (genealogie-tresors-lot28d, dans la liste des réglages) ; ce qui est tapé pour une personne n'est pas gardé ;
 *  5. 390 px, clair et sombre ; 6. consultation : lecture seule, rien n'est envoyé ; 7. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'eventail-famille': 'creer', 'boite-musique': 'creer', 'photo-ancienne': 'creer', 'almanach-annee': 'decouvrir', 'cartes-famille': 'jouer', 'prenom-origine': 'creer'};
const KEYS = Object.keys(GROUPS);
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
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1010,'Léa','MAZAUD','female','living',1,0],[1012,'Paul','MAZAUD','male','deceased',0,0],[1013,'Odette','LACOMBE','female','deceased',0,0],
                [1000,'Célestin','MAZAUD','male','deceased',0,0],[1011,'Philomène','DURAND','female','deceased',0,0],[1020,'Louis','LACOMBE','male','deceased',0,0],[1021,'Rose','DURAND','female','deceased',0,0],
                [1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Philomène','LACOMBE','female','deceased',0,0],[1008,'Antoine','DURAND','male','deceased',0,0],[1007,'Anne','VALADE','female','deceased',0,0],
                [1006,'Gaston','LACOMBE','male','deceased',0,0],[1009,'Célestine','DURAND','female','deceased',0,0],[1022,'Philomène-Rose','MAZAUD','female','deceased',0,0],[1014,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ([[1010,'1993-06-15',5,null],[1012,'1920-12-01',5,'2000-01-01'],[1013,'1925-03-03',2,'2010-02-02'],[1000,'1890-03-12',1,'1960-04-02'],[1011,'1895-10-10',1,'1980-11-11'],
                [1020,'1898-01-01',3,'1970-01-01'],[1021,'1900-02-02',3,'1985-02-02'],[1001,'1860-02-01',2,'1930-05-05'],[1002,'1865-08-14',3,'1940-01-20'],[1008,'1865-01-01',6,'1935-01-01'],
                [1007,'1870-04-04',2,'1950-07-07'],[1006,'1870-05-05',2,'1940-06-06'],[1009,'1872-02-02',3,'1945-02-02'],[1022,'1888-05-05',1,'1970-05-05'],[1014,'1950-01-01',1,'2015-01-01']] as [$id, $b, $pl, $d]) {
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, $pl, '', '', '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, $pl, '', '', '']); } }
            $ev->execute(['person', 1001, null, $O, '1890', 1890, '1890-01-01', 2, '', 'meunier', '']);
            $ev->execute(['person', 1008, null, $O, '1890', 1890, '1890-01-01', 6, '', 'cultivateur', '']);
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[601,1012,1013,[1010,1014]],[602,1000,1011,[1012]],[603,1020,1021,[1013]],[604,1001,1002,[1000,1022]],[605,1008,1007,[1011]],[606,1006,1009,[1020]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 602, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            $ev->execute(['family', null, 601, $M, '5 juin 1948', 1948, '1948-06-05', 5, '', '', '']);
            $p->exec("INSERT INTO media(id,title,media_type,filename,thumbnail) VALUES(951,'Portrait de Célestin','image','img006.png','img006.png'),(952,'Portrait de Léa','image','img007.png','img007.png')");
            $p->exec("UPDATE persons SET portrait_media_id=951 WHERE id=1000"); $p->exec("UPDATE persons SET portrait_media_id=952 WHERE id=1010");
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28d && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot28d'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const svgText = () => p.$$eval('[data-tr-page] .h-l21-sheet svg text', l => l.map(x => x.textContent).join(' | '));
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        const menuLabels = async () => { await p.click('[data-tr-page] .page-header [data-tr-export]'); await sleep(200); const l = await p.$$eval('.ui-actmenu-i', x => x.map(e => e.textContent.trim())); await p.keyboard.press('Escape'); await sleep(150); return l; };
        const download = async (label, re) => { const dl = p.waitForEvent('download', {timeout: 15000}); await p.click('[data-tr-page] .page-header [data-tr-export]'); await p.click(`.ui-actmenu-i:has-text("${label}")`); const d = await dl;
            assert.match(d.suggestedFilename(), re); const f = await d.path(); return fs.readFileSync(f); };
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(700); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };

        await t('les 6 trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime, propose 📐, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await allText();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (!await p.$('[data-tr-page] .h-l21-sheet svg, [data-tr-page] canvas')) bad.push(`${k} : rien de dessiné`);
                    const r = await preview(); if (!r.pages && !r.svg) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)');
                    const m = await menuLabels(); if (!m.some(l => /mise en page/.test(l))) bad.push(`${k} : pas de 📐 dans ⤓ Exporter (${m.join(', ')})`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🪭 l’éventail : les ancêtres par génération, le titre sur le bord, la feuille et la page de montage', async () => {
            await open('eventail-famille');
            const s = await svgText(); assert.match(s, /Paul MAZAUD/); assert.match(s, /Odette LACOMBE/); assert.match(s, /Célestin MAZAUD/); assert.match(s, /La famille /); noLeak(s, 'éventail');
            assert.ok(await p.$('[data-tr-page] .h-l21-sheet svg textPath'), 'le titre suit le bord');
            await p.fill('[data-tr-page] [name=g]', '2'); await p.dispatchEvent('[data-tr-page] [name=g]', 'change'); await sleep(600);
            assert.doesNotMatch(await svgText(), /Pierre MAZAUD/, '2 générations : pas les arrière-grands-parents');
            await p.fill('[data-tr-page] [name=g]', '4'); await p.dispatchEvent('[data-tr-page] [name=g]', 'change'); await sleep(600); assert.match(await svgText(), /Pierre/);
            await seg('pl', '20'); const n = await p.$$eval('[data-tr-page] .h-l21-sheet svg line[stroke-dasharray]', l => l.length); assert.equal(n, 19, '20 plis → 19 lignes de pli');
            const r = await preview(); assert.ok(r.pages >= 2 || r.svg >= 2, 'la feuille et la page de montage'); assert.match(r.text, /Comment monter l’éventail/);
        });

        await t('🎼 la boîte à musique : la mélodie des prénoms, 15 ou 30 notes, ▶ Écouter', async () => {
            await open('boite-musique');
            const names = await p.$eval('[data-tr-page] [name=names]', e => e.value); assert.match(names, /Paul/); noLeak(names, 'prénoms');
            const n = await p.$$eval('[data-mb-n]', l => l.length); assert.ok(n > 6, 'des notes : ' + n);
            const holes = await p.$$eval('[data-tr-page] .h-l21-sheet svg circle', l => l.length); assert.ok(holes >= n, 'un trou par note');
            assert.ok(await p.$$eval('[data-tr-page] .h-l21-sheet svg rect[width="41"]', l => l.length), 'la bande de 41 mm');
            await seg('kind', '30'); assert.ok(await p.$$eval('[data-tr-page] .h-l21-sheet svg rect[width="70"]', l => l.length), 'la bande de 70 mm');
            await p.fill('[data-tr-page] [name=names]', 'Ada'); await sleep(900); assert.equal(await p.$$eval('[data-mb-n]', l => l.length), 3 + 5, '3 lettres + l’accord final');
            await p.click('[data-mb-play]'); await sleep(700); await p.click('[data-mb-stop]');
            assert.equal(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('genealogie-tresors-lot28d') || '{}')['boite-musique'] || {}).includes('Ada')), false, 'les prénoms tapés ne sont pas gardés');
        });

        await t('🎞 la photo ancienne : procédés, cadre, avant / après, PNG', async () => {
            await open('photo-ancienne');
            const opts = await p.$$eval('[data-tr-page] [name=pic] option', l => l.map(o => o.textContent)); assert.ok(opts.some(o => /Célestin/.test(o)), opts.join(', ')); noLeak(opts.join(' '), 'photos');
            await p.waitForSelector('[data-op-after]'); await seg('proc', 'cyan');
            const px = await p.evaluate(() => { const c = document.querySelector('[data-op-after]'), d = c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data; return [...d]; });
            assert.ok(px[2] >= px[0], 'cyanotype : du bleu ' + px);
            await seg('frame', 'ovale'); assert.ok(await p.$('[data-op-before]'));
            await p.fill('[data-op-cmp-pos]', '50'); await p.dispatchEvent('[data-op-cmp-pos]', 'input'); assert.match(await p.$eval('[data-op-before]', e => e.style.clipPath), /50%/);
            const png = await download('La photo vieillie', /\.png$/); assert.equal(png.slice(1, 4).toString(), 'PNG');
            const ab = await download('Avant / après', /avant-apres\.png$/); assert.equal(ab.slice(1, 4).toString(), 'PNG');
            assert.ok(await p.$('[data-tr-page] [name=pic] option[value=local]'), 'une image de l’ordinateur (hors consultation)');
        });

        await t('📔 l’almanach : l’année, la famille, 12 mois, dictons sans saint, sources ↗', async () => {
            await open('almanach-annee');
            await p.fill('[data-tr-page] [name=y]', '1920'); await p.dispatchEvent('[data-tr-page] [name=y]', 'change'); await sleep(1500);
            const s = await svgText(); assert.match(s, /Almanach de 1920/); assert.match(s, /Naissance de Paul MAZAUD/); assert.match(s, /Les douze mois de 1920/);
            assert.match(s, /Le pain : environ/);
            const months = await p.$$eval('[data-tr-page] .h-l21-sheet:nth-child(2) svg rect[width="59.5"]', l => l.length); assert.equal(months, 12);
            const p2 = await p.$$eval('[data-tr-page] .h-l21-sheet:nth-child(2) svg text', l => l.map(x => x.textContent).join(' ')); assert.doesNotMatch(p2, /\bSainte?\b|Noël|Pâques/, 'pas de fête religieuse');
            assert.match(p2, /«/, 'au moins un dicton');
            const links = await p.$$eval('[data-al-src] a[target=_blank]', l => l.map(a => a.textContent)); assert.ok(links.length >= 2 && links.every(x => /↗/.test(x)), links.join(', '));
            await p.fill('[data-tr-page] [name=y]', '1948'); await p.dispatchEvent('[data-tr-page] [name=y]', 'change'); await sleep(1200); assert.match(await svgText(), /Mariage de Paul MAZAUD et Odette LACOMBE/);
        });

        await t('🂠 le jeu de cartes : 52 ou 32 cartes, figures des branches, dos', async () => {
            await open('cartes-famille');
            const n52 = await p.$$eval('[data-tr-page] .h-l21-sheet svg [data-card]', l => l.length); assert.equal(n52, 52);
            const s = await svgText(); assert.match(s, /La branche MAZAUD/); assert.match(s, /Célestin MAZAUD/); assert.match(s, /Roi/); noLeak(s, 'cartes');
            await seg('n', '32'); assert.equal(await p.$$eval('[data-tr-page] .h-l21-sheet svg [data-card]', l => l.length), 32);
            assert.ok(await p.$$eval('[data-tr-page] .h-l21-sheet svg image', l => l.length) >= 1, 'un portrait');
            const r = await preview(); assert.ok(r.pages >= 9 || r.svg >= 9, 'recto, verso et règles : ' + JSON.stringify([r.pages, r.svg])); assert.match(r.text, /La bataille/);
        });

        await t('🔤 le prénom : exact, composé, même famille ; « Pour » n’est pas gardé', async () => {
            await open('prenom-origine');
            await p.fill('[data-tr-page] [name=nm]', 'Philomène'); await sleep(800);
            assert.equal(await p.$$eval('[data-pn-list] li', l => l.length), 3, 'composé : Philomène ×2 et Philomène-Rose');
            await seg('how', 'exact'); assert.equal(await p.$$eval('[data-pn-list] li', l => l.length), 2);
            await p.fill('[data-tr-page] [name=nm]', 'Célestin'); await seg('how', 'famille'); assert.equal(await p.$$eval('[data-pn-list] li', l => l.length), 2, 'Célestin et Célestine');
            const li = await p.$eval('[data-pn-list]', e => e.innerText); assert.match(li, /grand-père|arrière/);
            await p.fill('[data-tr-page] [name=for]', 'Zoé'); await sleep(800); assert.match(await svgText(), /pour Zoé/); await seg('fmt', 'carte'); assert.match(await svgText(), /D’où vient ton prénom/);
            await sleep(600); const saved = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28d') || ''); assert.doesNotMatch(saved, /Zoé|Célestin/, 'le prénom et « pour » ne sont pas gardés'); assert.match(saved, /carte/);
        });

        await t('les réglages sont gardés et dans la liste des réglages enregistrés', async () => {
            await open('eventail-famille'); await seg('edge', 'bois'); await open('prenom-origine'); await open('eventail-famille');
            assert.equal(await p.$eval('[data-tr-page] [data-seg="edge"] [aria-pressed="true"]', e => e.dataset.v), 'bois');
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(s.split("'genealogie-tresors-lot28d'").length, 2, f + ' : une seule fois'); }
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

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante, ni image de l’ordinateur', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28d && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`);
                    const ml = await menuLabels(); if (ml.some(l => /médias/.test(l))) bad.push(`${k} : une copie dans les médias en consultation`); }
                await open('photo-ancienne'); if (await p.$('[data-tr-page] [name=pic] option[value=local], [data-op-file]')) bad.push('une image de l’ordinateur en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28d && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot28d.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 150, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28d, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('almanach-annee')); await p2.waitForSelector('[data-tr-page] .h-l21-sheet svg', {timeout: 20000}); await sleep(800);
            const s = await p2.$$eval('[data-tr-page] .h-l21-sheet svg text', l => l.map(x => x.textContent).join(' ')); assert.match(s, /Almanac of|twelve months/i);
            assert.match(await p2.$eval('[data-tr-page] .page-header h2', e => e.textContent), /almanac/i);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 28 (D) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
