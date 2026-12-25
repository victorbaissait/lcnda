#!/usr/bin/env node
/* ✨ Trésors — lot 31 (les 33 trésors en plus : assets/js/heritage-tresors-lot31.js, lot31b, lot31c, lot31d) :   node tests/test-tresors-lot31.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993, « pilote ») et une fiche confidentielle (Hortense VALOMBRE, « confiseur »).
 *  1. les 28 nouveaux trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), a sa 📐 mise en page, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 📐 « Améliorer dans l'atelier de mise en page » : le document part bien vers l'atelier (plusieurs trésors, par le menu ⋯) ;
 *  4. les extensions : la remise des prix (🏅 trophées), « Dire bonjour » (🗣 langues), le coloriage magique (🖍️), le 4e dé des
 *     ancêtres (🎲), le mode « voix » du memory (🃏) ;
 *  5. ↶ Annuler (une raison retirée puis remise) ; les listes gardées sur l'ordinateur, jamais dans les réglages enregistrés ;
 *  6. 390 px, clair et sombre ; 7. consultation : lecture seule, rien n'est envoyé ; 8. traduit dans les 7 langues ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {olympiades: 'jouer', 'chamboule-tout': 'jouer', 'passe-tete': 'creer', 'spectacle-enfants': 'creer', 'veillee-roles': 'jouer', 'ni-oui-ni-non': 'jouer',
    'memory-voix': 'jouer', 'pochette-disque': 'creer', 'affiche-naissance': 'memoire', 'livre-tissu': 'creer', 'tapis-village': 'lieux', 'avions-bateaux': 'jouer',
    'pantin-ancetre': 'creer', 'bulletin-rigolo': 'creer', 'boule-neige': 'creer', 'pate-sel': 'creer', 'galets-prenoms': 'creer', 'arbre-photos': 'creer',
    'nichoir-naissance': 'creer', 'carte-planter': 'creer', 'cent-raisons': 'memoire', 'faire-grands-parents': 'memoire', 'contrat-grand-parent': 'creer',
    'charte-famille': 'memoire', 'cartes-fete': 'creer', 'liste-souhaits': 'jouer', 'defi-photo': 'jouer', 'siecles-vecus': 'decouvrir'};
const KEYS = Object.keys(GROUPS);
const SCREEN = ['olympiades', 'ni-oui-ni-non']; // à l'écran : le tableau des scores, le jeu de questions (le podium et les cartes s'impriment)
const NOPRINT = ['memory-voix']; // le memory des voix : un jeu à l'écran (les sons), il s'imprime par le 🃏 memory des portraits
const FILES = ['', 'b', 'c', 'd'].map(s => `assets/js/heritage-tresors-lot31${s}.js`);
const LEAK = /\bLéa\b|Hortense|VALOMBRE|confiseur|\bpilote\b/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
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
            foreach ([[1001,'meunier'],[1000,'instituteur'],[1008,'forgeron'],[1010,'pilote'],[1014,'confiseur']] as [$id, $occ]) { $ev->execute(['person', $id, null, $O, '1900', 1900, '1900-01-01', 2, '', $occ, '']); }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L31?.hello && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L21, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); ['', '-ici'].forEach(s => localStorage.removeItem('genealogie-tresors-lot31' + s)); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(900); };
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const preview = async () => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await sleep(300);
            if (await p.$('.ui-actmenu-i')) await p.click('.ui-actmenu-i >> nth=0'); // plusieurs choses à imprimer : un menu, on prend la première
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); }); await sleep(150);
            return r;
        };
        // 📐 : l'atelier de mise en page est remplacé le temps du test, on récupère le document qu'il aurait reçu
        const toAtelier = (viaMenu = true) => p.evaluate(async viaMenu => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; let got = null; K.openEditor = async x => { got = x.doc; };
            try { const m = document.querySelector('.h-tr-page [data-t3-layout]'); if (viaMenu && m) m.click(); else await document.querySelector('.h-tr-page')._trLayout(); for (let i = 0; i < 80 && !got; i++) await new Promise(r => setTimeout(r, 100)); } finally { K.openEditor = o; }
            return got ? {pages: got.pages.length, items: got.pages[0].items.length, img: got.pages[0].items.filter(i => i.type === 'image').length, w: got.page.w, h: got.page.h, menu: !!document.querySelector('.h-tr-page [data-t3-layout]')} : null; }, viaMenu);
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(900); };

        await t('les 28 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime avec 📐, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await shown();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (NOPRINT.includes(k)) continue;
                    if (!SCREEN.includes(k) && !(await p.$('[data-tr-page] [data-tr-body] svg'))) bad.push(`${k} : aucun dessin`);
                    if (!(await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function'))) bad.push(`${k} : pas de 📐 mise en page`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.pages && !r.svg && r.text.trim().length < 30) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('📐 « Améliorer dans l’atelier de mise en page » : chaque dessin part vers l’atelier, par le menu ⋯', async () => {
            const bad = [];
            for (const k of KEYS.filter(k => !NOPRINT.includes(k))) {
                await open(k); const d = await toAtelier();
                if (!d) bad.push(`${k} : rien n’arrive dans l’atelier`); else if (!d.items) bad.push(`${k} : une page vide dans l’atelier`);
            }
            assert.deepEqual(bad, []);
            await open('tapis-village'); const tv = await toAtelier(); assert.ok(tv.menu, 'le bouton 📐 dans le menu ⋯'); assert.ok(tv.items >= 3, 'le plan du village est modifiable');
            await open('carte-planter'); const cp = await toAtelier(); assert.ok(cp.w > cp.h, 'la carte à planter est en paysage');
        });

        await t('🛣 le tapis du village : le plan simplifié de l’app, jamais de tuiles de carte en ligne', async () => {
            const urls = []; const on = q => { if (/tile|overpass|openstreetmap/i.test(q.url())) urls.push(q.url()); };
            p.on('request', on); try { await open('tapis-village'); await sleep(800); } finally { p.off('request', on); }
            assert.deepEqual(urls, []); assert.equal(await p.$('[data-tr-page] [data-tr-body] .leaflet-container, [data-tr-page] [data-tr-body] img[src*="tile"]'), null);
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot31b.js'), 'utf8'); assert.doesNotMatch(src, /overpass|tile\.openstreetmap|\{z\}\/\{x\}/i);
        });

        await t('📒 le bulletin et 🤝 le contrat sont bien marqués « pour rire »', async () => {
            for (const k of ['bulletin-rigolo', 'contrat-grand-parent']) { await open(k); assert.match(await shown(), /POUR RIRE|pour rire/i, k); }
        });

        await t('💗 les 100 raisons : ajouter, retirer puis ↶ Annuler, gardé sur l’ordinateur seulement', async () => {
            await open('cent-raisons'); await p.waitForSelector('[data-cr-txt]');
            for (const s of ['tu fais les meilleures crêpes', 'tu racontes les histoires du moulin']) { await p.fill('[data-cr-txt]', s); await p.click('[data-cr-add]'); await sleep(700); }
            assert.match(await p.$eval('[data-cr-count]', e => e.textContent), /^2 \/ 100/);
            await p.click('[data-cr-del="0"]'); await sleep(700); assert.match(await p.$eval('[data-cr-count]', e => e.textContent), /^1 \/ 100/);
            await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(800);
            assert.match(await p.$eval('[data-cr-count]', e => e.textContent), /^2 \/ 100/); assert.match(await p.$eval('[data-cr-list]', e => e.textContent), /meilleures crêpes.*histoires du moulin/);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot31-ici') || ''), /meilleures crêpes/);
            assert.match((await preview()).text, /meilleures crêpes/);
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.doesNotMatch(src, /'genealogie-tresors-lot31-ici'/, f + ' : les listes tapées ne sont pas dans les réglages enregistrés'); assert.equal(src.split("'genealogie-tresors-lot31'").length - 1, 1, f + ' : les réglages du lot 31, une seule fois'); }
        });

        await t('🏅 trophées : l’onglet « La remise des prix », le déroulé et le tirage, 📐', async () => {
            await open('trophees'); await p.waitForSelector('[data-tr-page] [data-l31-tab="remise"]');
            await p.click('[data-tr-page] [data-l31-tab="remise"]'); await p.waitForSelector('[data-aw-list]'); await sleep(700);
            await p.fill('[data-aw-form] [name=who]', 'Paul\nJeanne'); await p.$eval('[data-aw-form] [name=who]', e => e.dispatchEvent(new Event('input', {bubbles: true}))); await sleep(500);
            assert.ok((await p.$$eval('[data-aw-list] li', l => l.length)) >= 3, 'le déroulé des prix');
            await p.click('[data-aw-next]'); await sleep(500); assert.ok((await p.$eval('[data-aw-say]', e => e.textContent)).length > 10, 'la phrase du présentateur');
            const d = await toAtelier(false); assert.ok(d && d.items, '📐 de la remise des prix');
            await p.click('[data-tr-page] [data-l31-tab="diplomes"]'); await sleep(900); assert.ok(await p.$('[data-tr-page] [data-l31-pane] svg, [data-tr-page] [data-l31-pane] form'), 'les diplômes restent là');
        });

        await t('🗣 les langues de la famille : l’onglet « 👋 Dire bonjour », le tableau, l’affiche, 📐', async () => {
            await open('langues-famille'); await p.waitForSelector('[data-tr-page] [data-l31-tab="bonjour"]');
            await p.click('[data-tr-page] [data-l31-tab="bonjour"]'); await p.waitForSelector('[data-hb-table]', {timeout: 15000}); await sleep(900);
            assert.ok((await p.$$eval('[data-hb-table] tbody tr', l => l.length)) >= 1); noLeak(await shown(), 'dire bonjour');
            assert.ok(await p.$('[data-tr-page] [data-tr-body] svg'), 'l’affiche'); const d = await toAtelier(false); assert.ok(d && d.items, '📐 de l’affiche');
            await seg('fmt', 'cartes'); assert.ok(await p.$('[data-tr-page] [data-tr-body] svg')); noLeak((await preview()).text, 'dire bonjour (impression)');
            await p.click('[data-tr-page] [data-l31-tab="carte"]'); await sleep(900);
        });

        await t('🖍️ le coloriage d’une photo : le mode « coloriage magique » avec les numéros et la légende, 📐', async () => {
            await open('coloriage-photo'); assert.ok(await p.$('[data-tr-page] [data-seg="mode"] [data-v="magique"]'), 'le choix du coloriage magique');
            const r = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#7ab'; g.fillRect(0, 0, 300, 200); g.fillStyle = '#c33'; g.fillRect(40, 40, 100, 80); g.fillStyle = '#3a3'; g.beginPath(); g.arc(220, 120, 50, 0, 7); g.fill();
                const o = window.LCNDA_EXT.L31.paintByNumber(c, {k: 8}); return {n: o.legend.length, line: o.line instanceof HTMLCanvasElement && o.line.width > 0 && o.model.width > 0, pages: window.LCNDA_EXT.L31.pbnPages(o, 'Test').length}; });
            assert.ok(r.n >= 3 && r.n <= 8, 'les couleurs de la photo'); assert.ok(r.line, 'les numéros dans les zones'); assert.ok(r.pages >= 1);
            await p.evaluate(() => document.querySelector('[data-tr-page] [data-seg="mode"] [data-v="magique"]').click()); await sleep(2500);
            assert.equal(await p.$eval('[data-tr-page] [data-col-pbn]', e => e.hidden), false, 'les réglages du coloriage magique');
            if (await p.$('[data-col-legend]')) { const d = await toAtelier(false); assert.ok(d && d.items, '📐 du coloriage magique'); }
            await p.evaluate(() => document.querySelector('[data-tr-page] [data-seg="mode"] [data-v="trait"]').click()); await sleep(900);
        });

        await t('🎲 les dés à raconter : le 4e dé des ancêtres, la fiche histoire, 📐', async () => {
            await open('des-raconter'); const box = await p.$('[data-tr-page] [data-dc-anc]');
            assert.ok(box, 'la case « le dé des ancêtres »'); if (!(await box.isChecked())) { await box.click(); await sleep(900); }
            const txt = await shown(); assert.ok(await p.$('[data-tr-page] [data-dc-ancdie]'), 'le 4e dé'); noLeak(txt, 'dé des ancêtres');
            const d = await toAtelier(false); assert.ok(d && d.items, '📐 du dé des ancêtres');
            await p.click('[data-tr-page] [data-dc-anc]'); await sleep(600);
        });

        await t('🃏 le memory des portraits : le mode « voix », et sa propre carte 🧠', async () => {
            await open('memory-portraits'); assert.ok(await p.$('[data-tr-page] [data-seg="kind"] [data-v="voix"]'), 'le mode voix');
            await open('memory-voix'); noLeak(await shown(), 'memory des voix');
        });

        await t('🏷️ les étiquettes : le modèle « Nominatives », 24 par A4 ou thermocollantes, le prénom jamais gardé, 📐', async () => {
            await open('etiquettes'); await seg('kind', 'nom');
            assert.equal(await p.$eval('[data-tr-page] [name=what]', e => e.closest('label').hidden), true, 'les réglages des confitures sont cachés');
            await p.fill('[data-tr-page] [name=nname]', 'Léo DURAND'); await sleep(900);
            const n = () => p.$$eval('[data-tr-page] [data-tr-body] svg text', l => l.filter(x => x.textContent === 'Léo DURAND').length);
            assert.equal(await n(), 24, 'une planche de 24 (70 × 37 mm)');
            await seg('ndeco', 'animal'); assert.equal(await n(), 24);
            await seg('nsheet', 'iron'); assert.equal(await n(), 54, 'les thermocollantes');
            assert.ok(await p.$('[data-tr-page] [data-tr-body] svg g[transform*="scale(-1 1)"]'), 'en miroir pour le papier transfert');
            assert.match((await preview()).text, /Léo DURAND/);
            const d = await toAtelier(); assert.ok(d && d.items, '📐 des étiquettes nominatives');
            await p.evaluate(() => window.LCNDA_EXT.tresors.open('cent-raisons')); await sleep(600);
            const kept = await p.evaluate(() => Object.keys(localStorage).filter(k => /Léo DURAND/.test(localStorage.getItem(k) || '')));
            assert.deepEqual(kept, [], 'le prénom tapé n’est gardé nulle part');
            await open('etiquettes'); await seg('kind', 'jam');
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of [...KEYS, 'trophees', 'langues-famille', 'etiquettes']) { await open(k); const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    pg?.querySelectorAll('[data-tr-body] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('.h-l31-wrap') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); }); if (o.length) bad.push(`${theme} ${k} : ${o.join(', ')}`); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : lecture seule, rien n’est envoyé ni gardé, ni vivante, ni fiche confidentielle', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L31 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [], before = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot31-ici'));
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                await open('cent-raisons'); if (await p.$('[data-cr-add], [data-cr-del]')) bad.push('ajouter ou retirer une raison en consultation'); if (/meilleures crêpes/.test(await allText())) bad.push('les raisons de cet ordinateur en consultation');
                await open('faire-grands-parents'); if (await p.$('[data-af-done]:not([disabled])')) bad.push('cocher en consultation');
                assert.deepEqual(bad, []);
                assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot31-ici')), before, 'rien n’est gardé en consultation');
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L31 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of FILES) { const src = fs.readFileSync(path.join(root, f), 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 400, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L31, null, {timeout: 60000});
            const title = await p2.evaluate(() => { const f = window.LCNDA_EXT.tresorFeatures.find(x => x.key === 'cent-raisons'); return window.i18n ? window.i18n(f.title) : f.title; });
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('cent-raisons')); await p2.waitForSelector('[data-cr-count]', {timeout: 20000});
            const txt = await p2.$eval('[data-tr-page]', e => e.textContent); assert.doesNotMatch(txt, /Une nouvelle liste pour|parce que/, 'en anglais : ' + title);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 31 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
