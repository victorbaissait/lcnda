#!/usr/bin/env node
/* ✨ Trésors — lot 30 « 9 idées de plus » (assets/js/heritage-tresors-lot30.js, lib/tresors_lot30.php ; le 🍾 millésime dans
 * heritage-tresors-lot21.js ; le tampon en un clic dans heritage-tresors-lot21ter-d.js) :   node tests/test-tresors-lot30.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE), plus une famille de 1905 (meunier, couturière,
 * instituteur, aubergiste, horloger, sage-femme), une vivante (Léa MAZAUD, « pilote », mariée en 2019), une fiche confidentielle
 * (Hortense DURAND, « confiseur »), 5 photos d'Augustin VALOMBRE à des âges différents et une photo de Léa ; des chansons du carnet
 * (une « écrite dans la famille », une pas marquée, une « ni l'un ni l'autre ») ; une visite passée du planning des aînés.
 *  1. les 8 nouveaux trésors sont dans l'onglet, chacun dans sa partie (pas de dossier « Fêtes »), sans clé en double ; « millésime »
 *     trouve 🏷️ Les étiquettes ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), a son 📐, et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 📐 Améliorer dans l'atelier de mise en page : le vrai contenu part dans l'atelier (textes en blocs modifiables) pour plusieurs ;
 *  4. ce que chacun fait : tombola (lots, ↶ Annuler, tirage sans remise, re-tirer), enquête (époque, rôles, coupable changeable,
 *     « inventé pour le jeu », prénoms jamais gardés), pronostics (bulletins, téléphone, classement par question), photomaton (4 photos,
 *     noir et blanc, légende), bande-annonce (scènes, titres modifiables, planche), karaoké (seulement les chansons permises, marquer,
 *     caler le rythme gardé avec la chanson), lettre de valeurs (étapes, questions, idées de l'arbre), millésime (mariage, prénoms tapés,
 *     petit arbre), carte à tampons (tampon, ↶ Annuler, un clic depuis le planning, la surprise à 10) ;
 *  5. ce qui reste sur cet ordinateur : jamais dans les réglages, rien en consultation ; 6. 390 px, clair et sombre ;
 *  7. consultation : lecture seule, rien n'est envoyé ; 8. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {tombola: 'jouer', 'soiree-enquete': 'jouer', 'pronostics-naissance': 'jouer', karaoke: 'jouer', photomaton: 'creer', 'bande-annonce': 'creer', 'lettre-valeurs': 'memoire', 'carte-tampons': 'memoire'};
const KEYS = [...Object.keys(GROUPS), 'etiquettes'];
const LIVING = ['tombola', 'pronostics-naissance', 'lettre-valeurs', 'carte-tampons'];
const LEAK = /\bLéa\b|Hortense|confiseur|\bpilote\b/;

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
            $rows = [[2001,'Augustin','VALOMBRE','male','1862-02-01','1931-05-05','meunier'],[2002,'Marie','LACOMBE','female','1866-08-14','1940-01-20','couturière'],[2003,'Firmin','DURAND','male','1858-03-03','1922-01-01','instituteur'],
                [2004,'Honorine','MAZAUD','female','1871-04-04','1955-07-07','aubergiste'],[2005,'Jules','VALOMBRE','male','1889-06-06','1960-02-02','horloger'],[2006,'Adèle','DURAND','female','1880-09-09','1949-03-03','sage-femme'],
                [2007,'Louis','MAZAUD','male','1879-01-01','1970-03-03','charron'],[2008,'Paul','MAZAUD','male','1925-12-01','2000-01-01','forgeron'],[2009,'Odette','LACOMBE','female','1928-03-03','2010-02-02',''],
                [2010,'Léa','MAZAUD','female','1993-06-15',null,'pilote'],[2011,'Marc','LACOMBE','male','1990-02-02',null,''],[2012,'Hortense','DURAND','female','1910-01-01','1990-01-01','confiseur']];
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $O = $t('OCCU'); $M = $tf('MARR');
            foreach ($rows as [$id, $f, $l, $g, $b, $d, $occ]) { $per->execute([$id, $f, $l, $g, $d ? 'deceased' : 'living', $id === 2010 ? 1 : 0, $id === 2012 ? 1 : 0]);
                $ev->execute(['person', $id, null, $B, $b, (int) substr($b, 0, 4), $b, 1, '']); if ($d) { $ev->execute(['person', $id, null, $D, $d, (int) substr($d, 0, 4), $d, 1, '']); }
                if ($occ) { $ev->execute(['person', $id, null, $O, '1900', 1900, '1900-01-01', 1, $occ]); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[901,2001,2002,[2005]],[902,2003,null,[2006]],[903,2007,2006,[2008,2012]],[904,2008,2009,[2010]],[905,2011,2010,[]]] as [$fid, $a, $b, $kids]) { $fam->execute([$fid, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$fid, $c, $k]); } }
            $ev->execute(['family', null, 903, $M, '1905-06-10', 1905, '1905-06-10', 1, '']); $ev->execute(['family', null, 905, $M, '2019-09-14', 2019, '2019-09-14', 1, '']);
            $mi = $p->prepare("INSERT INTO media(id,title,media_type,filename,thumbnail,date_text) VALUES(?,?,?,?,?,?)"); $ml = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES(?,'person',?,0)");
            foreach ([[801,'Augustin enfant','img001.png','1870'],[802,'Augustin au moulin','img002.png','1890'],[803,'Augustin et ses meules','img003.png','1900'],[804,'Augustin en 1920','img004.png','1920'],[805,'Augustin âgé','img005.png','1930'],[806,'Léa au lac','img006.png','2015']] as $i => [$id, $ti, $fn, $y]) {
                $mi->execute([$id, $ti, 'image', $fn, $fn, $y]); $ml->execute([$id, $id === 806 ? 2010 : 2001]); }
            $mi->execute([807, 'La berceuse enregistrée', 'audio', 'img007.png', '', '1987']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L30 && window.LCNDA_EXT?.tresors && window.LCNDA_EXT?.L21 && window.LCNDA_EXT?.L28d, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot30'); });
        // le carnet de chansons et le planning des visites, écrits comme le ferait l'écran
        await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T;
            await T.post('tresor_memory_write', {op: 'save', item: {kind: 'song', title: 'La berceuse du moulin', body: 'Dors, mon petit, la lune est là,\nle moulin tourne au fond du pré,\nle vent qui passe sur les toits\nchante le nom de nos aînés.', data: {from: '2001', rights: 'famille', media: [807]}}});
            await T.post('tresor_memory_write', {op: 'save', item: {kind: 'song', title: 'La chanson du lavoir', body: 'Au lavoir on chante,\nau lavoir on rit.', data: {}}});
            await T.post('tresor_memory_write', {op: 'save', item: {kind: 'song', title: 'Une chanson de la radio', body: 'Des paroles à ne pas montrer', data: {rights: 'non'}}});
            await T.save({kind: 'visit', title: 'Mamie Jeanne — 2026-01-10', body: '', data: {elder: 'Mamie Jeanne', date: '2026-01-10', who: 'Hugo', note: 'On a rangé le grenier'}});
            await T.save({kind: 'value', title: 'la parole donnée', body: '', data: {value: 'la parole donnée'}}); });
        const open = async key => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(1100); };
        const shown = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]').cloneNode(true); b.querySelectorAll('select').forEach(s => s.remove()); return b.textContent + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '); });
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const closePrint = () => p.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); if (!d) return; (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); });
        /** 🖨 l'aperçu (le premier choix du menu « 🖨 Imprimer ▾ » s'il y en a plusieurs, ou le n-ième) */
        const preview = async (nth = 0) => {
            await p.click('[data-tr-page] .page-header [data-tr-print]'); await sleep(250);
            const items = await p.$$('.ui-actmenu-i'); if (items.length) await items[Math.min(nth, items.length - 1)].click();
            await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 10000});
            await p.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, {timeout: 10000});
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return {pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ')}; });
            await closePrint(); await sleep(150); return r;
        };
        /** 📐 : ce qui part dans l'atelier de mise en page (le document, sans ouvrir l'atelier) */
        const toLayout = sel => p.evaluate(async sel => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; let got = null; K.openEditor = async x => { got = x.doc; };
            try { const b = sel ? document.querySelector(`[data-tr-page] ${sel}`) : null; const t3 = document.querySelector('.h-tr-page [data-t3-layout]'); if (b) b.click(); else if (t3) t3.click(); else await document.querySelector('.h-tr-page')._trLayout(); for (let i = 0; i < 80 && !got; i++) await new Promise(r => setTimeout(r, 100)); } finally { K.openEditor = o; }
            return got && {pages: got.pages.length, kinds: got.pages[0].items.map(i => i.type), text: got.pages.flatMap(q => q.items).filter(i => i.type === 'text').map(i => i.html.replace(/<[^>]+>/g, ' ')).join(' ')}; }, sel);
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(800); };
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900); };

        await t('les 8 nouveaux trésors sont dans l’onglet, chacun dans sa partie, sans clé en double ; « millésime » trouve les étiquettes', async () => {
            const got = await p.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), Object.keys(GROUPS));
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await p.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, []);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.tresorFeatures.some(f => /^f[eê]tes?$/.test(f.group))), false, 'pas de dossier « Fêtes »');
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('[data-tr-open]', {timeout: 20000});
            const tiles = await p.$$eval('[data-tr-open]', l => l.map(e => e.dataset.trOpen));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
            await p.fill('[data-tr-search]', 'millésime'); await sleep(500);
            const vis = await p.$$eval('[data-tr-cell]', l => l.filter(e => e.offsetParent && !e.hidden).map(e => e.dataset.trCell));
            assert.ok(vis.includes('etiquettes'), 'la recherche « millésime » mène aux étiquettes : ' + vis.join(','));
            await p.fill('[data-tr-search]', '');
        });

        await t('chaque trésor s’ouvre, dessine, s’imprime, a son 📐, sans la vivante ni la fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k); const txt = await shown();
                    if (txt.trim().length < 40) bad.push(`${k} : vide`);
                    noLeak(txt, k); if (/Personne #|fiche n°/.test(txt)) bad.push(`${k} : un numéro de fiche`);
                    if (!(await p.$('[data-tr-page] [data-tr-body] svg, [data-tr-page] [data-tr-body] canvas, [data-tr-page] [data-ka-lines]'))) bad.push(`${k} : aucun dessin`);
                    if (!(await p.evaluate(() => typeof document.querySelector('.h-tr-page')?._trLayout === 'function' || !!document.querySelector('.h-tr-page [data-t3-layout]')))) bad.push(`${k} : pas de 📐 mise en page`);
                    if (await p.waitForSelector('[data-tr-page] .page-header [data-tr-print]', {state: 'attached', timeout: 8000}).catch(() => null)) { const r = await preview(); if (!r.svg) bad.push(`${k} : aperçu vide`); noLeak(r.text, k + ' (impression)'); }
                    else bad.push(`${k} : rien à imprimer`);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🎟 la tombola : lots ajoutés, retirés puis ↶ remis, billets avec talon, tirage sans remise, re-tirer', async () => {
            await open('tombola');
            for (const lot of ['Le pot de confiture de mirabelles', 'Un tour en barque sur l’étang', 'La photo encadrée des cousins de 1998']) { await p.fill('[data-tb-add] input[name=lot]', lot); await p.click('[data-tb-add] button[type=submit]'); await sleep(300); }
            assert.equal(await p.$$eval('[data-tb-lots] li', l => l.length), 3);
            await p.click('[data-tb-del="1"]'); await sleep(400); assert.equal(await p.$$eval('[data-tb-lots] li', l => l.length), 2);
            await undo(); assert.match(await p.$eval('[data-tb-lots]', e => e.textContent), /barque/); assert.equal(await p.$$eval('[data-tb-lots] li', l => l.length), 3);
            await p.fill('[data-tb-form] [name=count]', '20'); await p.$eval('[data-tb-form] [name=count]', e => e.dispatchEvent(new Event('change', {bubbles: true}))); await sleep(700);
            const sheet = await p.$eval('[data-tb-prev] .h-l30-sheet', e => e.innerHTML); assert.match(sheet, /TALON/); assert.match(sheet, />010</); assert.match(sheet, /Pour le plaisir, sans argent/);
            const r = await preview(0); assert.equal(r.pages, 2, 'deux pages de 10 billets'); assert.match(r.text, /020/);
            await p.click('[data-tb-go]'); await sleep(400);
            const nums = [];
            for (let i = 0; i < 3; i++) { await p.click('[data-tb-draw]'); await sleep(2000); nums.push(await p.$eval('[data-tb-num]', e => e.textContent)); assert.match(await p.$eval('[data-tb-k]', e => e.textContent), new RegExp(`LOT ${i + 1} SUR 3`)); }
            assert.equal(new Set(nums).size, 3, 'un billet sorti ne ressort pas : ' + nums);
            assert.ok(nums.every(n => Number(n) >= 1 && Number(n) <= 20), nums.join(','));
            await p.click('[data-tb-redraw]'); await sleep(2000); const again = await p.$eval('[data-tb-num]', e => e.textContent); assert.ok(!nums.includes(again), 're-tirer : un autre billet');
            assert.equal(await p.$eval('[data-tb-draw]', e => e.disabled), true, 'tous les lots sont tirés');
            const doc = await p.evaluate(() => window.LCNDA_EXT.tresors.T.api('tresor30', {what: 'doc', kind: 'tombola'})); assert.equal(doc.data.drawn.length, 3); assert.equal(doc.data.absent.length, 1);
            const d = await toLayout('[data-l30-layout="lots"]'); assert.ok(d && d.kinds.includes('frame'), '📐 l’affiche des lots'); assert.match(d.text, /barque|Tombola/);
            await p.click('[data-tb-new]'); await sleep(500); assert.equal(await p.$$eval('[data-tb-drawn] li', l => l.length), 0); await undo(); assert.equal(await p.$$eval('[data-tb-drawn] li', l => l.length), 3);
        });

        await t('🕵️ la soirée enquête : des disparus de la même époque, coupable tiré puis changé, « inventé pour le jeu », prénoms jamais gardés', async () => {
            await open('soiree-enquete'); await p.selectOption('[data-tr-page] [name=year]', '1905'); await sleep(800);
            await seg('step', '2');
            const roles = await p.$$eval('[data-se-role]', l => l.map(s => s.options[s.selectedIndex].textContent));
            assert.equal(roles.length, 6); assert.ok(roles.every(r => !/Léa|Hortense|Paul|Odette|Marc/.test(r)), roles.join(' | '));
            await p.fill('[data-se-guest="0"]', 'Zoé'); await sleep(300);
            await p.click('[data-se-draw]'); await sleep(800);
            const ids = await p.$$eval('[data-se-culprit] option', l => l.map(o => o.value));
            await p.selectOption('[data-se-culprit]', ids[ids.length - 1]); await sleep(800);
            assert.equal(await p.evaluate(() => String(JSON.parse(localStorage.getItem('genealogie-tresors-lot30'))['soiree-enquete'].culprit)), ids[ids.length - 1]);
            const sheet = await p.$eval('[data-tr-page] .h-l30-sheet', e => e.textContent); assert.match(sheet, /inventé pour le jeu/); assert.match(sheet, /Ce qui est vrai/);
            await seg('step', '3'); assert.match(await p.$eval('[data-se-clues]', e => e.textContent), /Enveloppe 1/);
            const fiches = await preview(0); assert.equal(fiches.pages, 6, 'une fiche par invité'); assert.match(fiches.text, /Pour : Zoé/); assert.match(fiches.text, /inventé pour le jeu/);
            const book = await preview(1); assert.match(book.text, /La solution/); const env = await preview(2); assert.ok(env.pages >= 2, 'les enveloppes');
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot30')), /Zoé/, 'le prénom tapé n’est jamais gardé');
            const d = await toLayout('[data-l30-layout="fiche"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /Ce soir, tu es|inventé|Soirée enquête/);
            const l2 = await toLayout('[data-l30-layout="livret"]'); assert.ok(l2 && /histoire|personnages/i.test(l2.text), '📐 le livret : ' + (l2 && l2.text.slice(0, 80)));
        });

        await t('👶 les pronostics : bulletins (↶ Annuler), téléphone qu’on se passe, classement par question, rien en clair dans les réglages', async () => {
            await open('pronostics-naissance');
            await p.fill('[data-pr-form] [name=for]', 'Camille'); await p.fill('[data-pr-form] [name=due]', '2027-03-20'); await sleep(600);
            const add = async (who, date, kg, cm, name, like) => { await p.fill('[data-pr-add] [name=who]', who); await p.fill('[data-pr-add] [name=date]', date); await p.fill('[data-pr-add] [name=kg]', kg); await p.fill('[data-pr-add] [name=cm]', cm); await p.fill('[data-pr-add] [name=name]', name); await p.selectOption('[data-pr-add] [name=like]', like); await p.click('[data-pr-add] button[type=submit]'); await sleep(500); };
            await add('Tante Odile', '2027-03-18', '3.2', '50', 'Jeanne', 'maman'); await add('Lucien', '2027-03-25', '3.6', '52', 'Victor', 'papa'); await add('Inès', '2027-03-21', '3.4', '51', 'Rose', 'gp');
            await p.click('[data-pr-phonebtn]'); await sleep(300); await p.fill('[data-pr-phone] [name=who]', 'Paulo'); await p.fill('[data-pr-phone] [name=kg]', '3.3'); await p.click('[data-pr-phone] button[type=submit]'); await sleep(500);
            assert.equal(await p.$eval('[data-pr-phone] [name=who]', e => e.value), '', 'le formulaire se vide pour le suivant'); await p.click('[data-pr-done]'); await sleep(400);
            assert.equal(await p.$$eval('[data-pr-list] li', l => l.length), 4);
            await p.click('[data-pr-del="3"]'); await sleep(400); assert.equal(await p.$$eval('[data-pr-list] li', l => l.length), 3); await undo(); assert.equal(await p.$$eval('[data-pr-list] li', l => l.length), 4);
            const b = await preview(0); assert.match(b.text, /Pour le bébé de Camille/);
            await seg('prview', 'apres');
            await p.fill('[data-pr-res] [name=date]', '2027-03-22'); await p.fill('[data-pr-res] [name=kg]', '3.45'); await p.fill('[data-pr-res] [name=cm]', '51'); await p.fill('[data-pr-res] [name=name]', 'Rose');
            await p.$eval('[data-pr-res] [name=name]', e => e.dispatchEvent(new Event('change', {bubbles: true}))); await sleep(800);
            const rk = await p.$eval('[data-pr-ranking]', e => e.textContent);
            assert.match(rk, /La date : Inès/); assert.match(rk, /Le poids : Inès \(50 g d’écart\)/); assert.match(rk, /La taille : Inès/); assert.match(rk, /Le prénom : Inès/);
            const d = await toLayout('[data-l30-layout="resultats"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /résultats|Inès/);
            const s = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot30') || ''); assert.doesNotMatch(s, /Camille|Inès|Lucien/, 'pas dans les réglages (partagés)');
        });

        await t('📸 le photomaton : 4 photos d’une même personne, de la plus jeune à la plus âgée, noir et blanc, légende à la main', async () => {
            await open('photomaton'); await p.waitForSelector('[data-pm-thumbs] button');
            assert.equal(await p.$$eval('[data-pm-thumbs] button', l => l.length), 5); assert.equal(await p.$$eval('[data-pm-pick][aria-pressed=true]', l => l.length), 4);
            assert.match(await p.$eval('[data-pm-years]', e => e.textContent), /1870 · .* · 1930/);
            const svg = await p.$eval('[data-tr-page] .h-l30-sheet', e => e.innerHTML); assert.equal((svg.match(/<image/g) || []).length, 12, '3 bandes × 4 photos'); assert.match(svg, />Augustin · VALOMBRE ·</); assert.match(svg, /1862.1931/); assert.match(svg, /cursive/);
            await p.click('[data-pm-pick="801"]'); await sleep(900); assert.equal(await p.$$eval('[data-pm-pick][aria-pressed=true]', l => l.length), 3);
            await seg('proc', 'sepia'); assert.equal(await p.$eval('[data-seg="proc"] [aria-pressed=true]', e => e.dataset.v), 'sepia');
            const opts = await p.$$eval('[data-tr-page] [name=who] option', l => l.map(o => o.textContent).join('|')); assert.doesNotMatch(opts, /Léa/);
            const d = await toLayout('[data-l30-layout="bande"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /Augustin|découpe/);
        });

        await t('🎬 la bande-annonce : les scènes viennent de l’arbre, un titre modifié est gardé, la planche, 📐 une scène', async () => {
            await open('bande-annonce'); await p.waitForSelector('[data-ba-scenes] button');
            const sc = await p.$eval('[data-ba-scenes]', e => e.textContent); assert.match(sc, /EN 1\d{3}…/); assert.match(sc, /bientôt dans votre salon/); noLeak(sc, 'scènes');
            await p.click('[data-ba-sc="1"]'); await sleep(600); await p.fill('[data-ba-t]', 'UNE FAMILLE de meuniers'); await sleep(1400);
            assert.match(await p.$eval('[data-ba-scenes]', e => e.textContent), /UNE FAMILLE de meuniers/);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot30')), /UNE FAMILLE de meuniers/);
            assert.ok(await p.$eval('[data-ba-cv]', c => c.width === 960));
            const r = await preview(); assert.match(r.text, /UNE FAMILLE de meuniers/);
            const d = await toLayout('[data-l30-layout="scene"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /UNE FAMILLE de meuniers/);
            const hasRec = await p.evaluate(() => !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream); assert.ok(hasRec, 'la vidéo (WebM) peut s’enregistrer');
        });

        await t('🎤 le karaoké : seulement les chansons permises, marquer une chanson, caler le rythme (gardé avec la chanson)', async () => {
            await open('karaoke'); await p.waitForSelector('[data-ka-lines]');
            const opts = await p.$$eval('[data-ka-form] [name=song] option', l => l.map(o => o.textContent).join('|')); assert.match(opts, /La berceuse du moulin/); assert.doesNotMatch(opts, /radio|lavoir/);
            assert.match(await p.$eval('[data-ka-lines]', e => e.textContent), /le moulin tourne au fond du pré/);
            await p.click('[data-ka-mark]'); await sleep(400); await p.click('[data-ka-marks] [data-v="public"]'); await sleep(900);
            assert.match(await p.$$eval('[data-ka-form] [name=song] option', l => l.map(o => o.textContent).join('|')), /lavoir/);
            await p.click('[data-ka-play]'); await sleep(600); assert.equal(await p.$$eval('.h-l30-kl.is-on', l => l.length), 1); await p.click('[data-ka-pause]');
            await seg('sound', 'none'); await p.click('[data-ka-calib]'); await sleep(300);
            for (let i = 0; i < 4; i++) { await sleep(250); await p.keyboard.press('Space'); }
            await sleep(900);
            const songs = await p.evaluate(() => window.LCNDA_EXT.tresors.T.api('tresor_memories', {kind: 'song'}).then(r => r.items));
            const s = songs.find(x => x.title === 'La berceuse du moulin'); assert.equal((s.data.kara || []).length, 4, 'le rythme est gardé avec la chanson'); assert.deepEqual(s.data.media, [807], 'l’enregistrement reste joint');
            assert.match(await p.$eval('[data-ka-rhythm]', e => e.textContent), /calé/);
            const d = await toLayout('[data-l30-layout="paroles"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /moulin|berceuse/);
        });

        await t('💌 la lettre de valeurs : étapes, 3 questions, ↻, idées de l’arbre, brouillon gardé sur cet ordinateur, la lettre imprimée', async () => {
            await open('lettre-valeurs');
            await p.fill('[data-lv-form] [name=to]', 'mes petits-enfants'); await p.fill('[data-lv-form] [name=sign]', 'Jeanne'); await sleep(300);
            assert.equal(await p.$$eval('[data-lv-pick]', l => l.length), 2, '3 questions par étape (une en grand, deux à côté)');
            await p.fill('[data-lv-text]', 'Ne laissez jamais quelqu’un seul à table.'); await sleep(300);
            const ideas = await p.$eval('[data-lv-ideas]', e => e.textContent); assert.match(ideas, /forgeron \(votre père\)/); assert.match(ideas, /la parole donnée/);
            await p.click('[data-lv-idea]'); await sleep(300); assert.match(await p.$eval('[data-lv-text]', e => e.value), /seul à table\. forgeron/);
            const q0 = await p.$eval('[data-lv-q]', e => e.textContent); await p.click('[data-lv-more]'); await sleep(300); assert.equal(await p.$eval('[data-lv-q]', e => e.textContent), q0, '↻ garde la question en cours');
            await p.click('[data-lv-go="1"]'); await sleep(400); assert.match(await p.$eval('[data-seg="lstep"] [aria-pressed=true]', e => e.textContent), /Mes conseils/);
            await p.fill('[data-lv-text]', 'Apprenez un métier de vos mains.'); await sleep(1200);
            const doc = await p.evaluate(() => window.LCNDA_EXT.tresors.T.api('tresor30', {what: 'doc', kind: 'lettre'})); assert.equal(doc.data.to, 'mes petits-enfants'); assert.match(doc.data.steps[1].text, /métier de vos mains/);
            const r = await preview(); assert.match(r.text, /À mes petits-enfants/); assert.match(r.text, /métier de vos mains/); assert.match(r.text, /Jeanne/);
            const d = await toLayout('[data-l30-layout="lettre"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /lettre de valeurs|petits-enfants/);
            await p.click('[data-lv-seal]'); await p.waitForSelector('dialog[open] textarea[name=body]'); await sleep(700);
            assert.match(await p.$eval('dialog[open] textarea[name=body]', e => e.value), /métier de vos mains/); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('🍾 le millésime : le mariage par défaut, « Millésime 1905 », le petit arbre ; un couple vivant : l’année et les prénoms tapés seulement', async () => {
            await open('etiquettes'); await seg('kind', 'wine'); await seg('ymode', 'tree');
            assert.equal(await p.$eval('[data-seg="mof"] [aria-pressed=true]', e => e.dataset.v), 'mariage');
            await p.selectOption('[data-tr-page] [name=couple]', '903'); await sleep(800);
            let svg = await p.$eval('[data-l21-out] [data-l21-page="0"]', e => e.innerHTML); assert.match(svg, /Millésime 1905/); assert.match(svg, /Louis &amp; Adèle|Louis & Adèle/); assert.match(svg, /<ellipse/); assert.match(svg, />Firmin</);
            assert.doesNotMatch(svg, /Hortense/);
            await p.selectOption('[data-tr-page] [name=couple]', '905'); await sleep(800);
            svg = await p.$eval('[data-l21-out] [data-l21-page="0"]', e => e.innerHTML); assert.match(svg, /Millésime 2019/); assert.doesNotMatch(svg, /Léa|\bMarc\b/, 'les vivants : ni nom ni prénom de l’arbre');
            assert.match(svg, />Paul</, 'le père disparu de la mariée, dans le petit arbre');
            await p.fill('[data-tr-page] [name=names]', 'Jeanne & Pierre'); await sleep(800); assert.match(await p.$eval('[data-l21-out] [data-l21-page="0"]', e => e.innerHTML), /Jeanne &amp; Pierre/);
            const r = await preview(); assert.match(r.text, /Millésime 2019/); noLeak(r.text, 'millésime');
            const d = await toLayout(); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /Millésime 2019/);
        });

        await t('🃏 la carte à tampons : tampon posé, retiré puis ↶ remis, la visite du planning en un clic, la surprise à 10', async () => {
            await open('visites-aines'); await p.evaluate(() => document.querySelectorAll('[data-tr-page] details').forEach(d => { d.open = true; })); await p.waitForSelector('[data-l30-stamp]'); await p.click('[data-l30-stamp]'); await sleep(1200);
            await open('carte-tampons');
            assert.equal(await p.$eval('[data-ct-form] [name=elder]', e => e.value), 'Mamie Jeanne'); assert.equal(await p.$$eval('[data-ct-list] li', l => l.length), 1);
            assert.match(await p.$eval('[data-ct-list]', e => e.textContent), /Hugo/); assert.equal(await p.$('[data-ct-pending]'), null, 'la visite a déjà son tampon');
            for (let i = 0; i < 8; i++) { await p.fill('[data-ct-add] [name=d]', `2026-02-${String(i + 1).padStart(2, '0')}`); await p.fill('[data-ct-add] [name=who]', 'Lucie'); await p.click('[data-ct-add] button[type=submit]'); await sleep(350); }
            assert.match(await p.$eval('[data-ct-count]', e => e.textContent), /9 sur 10 — encore une visite/);
            await p.click('[data-ct-del="8"]'); await sleep(400); assert.match(await p.$eval('[data-ct-count]', e => e.textContent), /8 sur 10/); await undo(); assert.match(await p.$eval('[data-ct-count]', e => e.textContent), /9 sur 10/);
            await p.fill('[data-ct-add] [name=who]', 'Inès'); await p.click('[data-ct-add] button[type=submit]'); await sleep(500);
            assert.match(await p.$eval('[data-ct-count]', e => e.textContent), /10 visites ! La surprise : Un goûter/);
            await seg('sym', 'etoile'); assert.match(await p.$eval('[data-ct-card]', e => e.textContent), /★/);
            const r = await preview(); assert.equal(r.pages, 2, '4 cartes + la page souvenir'); assert.match(r.text, /Nos visites à Mamie Jeanne/);
            const d = await toLayout('[data-l30-layout="souvenir"]'); assert.ok(d && d.kinds.includes('frame')); assert.match(d.text, /Mamie Jeanne/);
        });

        await t('ce qui reste sur cet ordinateur : ni dans les réglages, ni dans les clés partagées', async () => {
            for (const f of ['assets/js/app.js', 'api.php']) { const src = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(src.split("'genealogie-tresors-lot30'").length - 1, 1, f + ' : une seule fois'); assert.doesNotMatch(src, /'genealogie-tresors-lot30-/); }
            const s = await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot30') || ''); assert.doesNotMatch(s, /Mamie Jeanne|Camille|petits-enfants|barque|Zoé/);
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
            const dark = await p.evaluate(() => getComputedStyle(document.querySelector('[data-tr-page] .h-l21-panel') || document.body).backgroundColor);
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1300, height: 950});
            assert.deepEqual(bad, []); assert.ok(dark, 'thème sombre lu');
        });

        await t('consultation : lecture seule, rien n’est envoyé, ni vivante, ni fiche confidentielle, ni ce qu’a écrit la famille', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L30 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`);
                    if (LIVING.includes(k) && !/Pas en mode consultation/.test(txt)) bad.push(`${k} : s’ouvre en consultation`);
                    if (/Mamie Jeanne|Camille|barque|petits-enfants/.test(txt)) bad.push(`${k} : ce qu’a écrit la famille`);
                    if (await p.$('[data-tr-page] [data-ka-calib], [data-tr-page] [data-ka-mark], [data-tr-page] [data-l30-layout]')) bad.push(`${k} : un bouton pour écrire`); }
                const doc = await p.evaluate(() => window.LCNDA_EXT.tresors.T.api('tresor30', {what: 'doc', kind: 'tampons'})); if (doc.data) bad.push('le serveur donne les tampons en consultation');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L30 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot30.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 250, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L30, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('carte-tampons')); await p2.waitForSelector('[data-ct-count]', {timeout: 20000});
            assert.match(await p2.$eval('[data-ct-count]', e => e.textContent), / of 10|10 visits/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 30 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
