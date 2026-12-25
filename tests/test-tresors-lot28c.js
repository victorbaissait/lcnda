#!/usr/bin/env node
/* ✨ Trésors — lot 28, groupe C, des jeux (assets/js/heritage-tresors-lot28c.js) :   node tests/test-tresors-lot28c.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND), plus une petite famille sur quatre générations,
 * une vivante (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE), toutes deux enfants du même couple.
 *  1. les 6 trésors sont dans l'onglet, chacun dans sa partie, sans clé en double ;
 *  2. chacun s'ouvre, dessine, s'imprime (aperçu), et ne montre jamais la vivante ni la fiche confidentielle ;
 *  3. 🔎 l'apprenti archiviste : l'année en toutes lettres, les réponses justes et fausses, l'indice ;
 *  4. 🗝️ le message chiffré : les trois codes se codent et se décodent, le message n'est pas gardé ;
 *  5. 🏁 la course des générations : le dé, les questions, une équipe gagne ;
 *  6. 🗳️ le sondage : voter, ↶ Annuler, ajouter une réponse, l'affiche ; gardé sur cet ordinateur, pas dans les réglages du site ;
 *  7. 🎟️ le passeport : le livret, les tampons, le diplôme, les branches sans la vivante ni la confidentielle ;
 *  8. 🤝 le parrainage : adopter, la fiche mission, le suivi de ce qui a été trouvé, ↶ Annuler ;
 *  9. réglages gardés (genealogie-tresors-lot28c, dans la liste des réglages) ; 10. 390 px, clair et sombre ;
 * 11. consultation : lecture seule, rien n'est envoyé, les prénoms tapés ne se montrent pas ; 12. traduit ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const GROUPS = {'apprenti-archiviste': 'jouer', 'message-chiffre': 'jouer', 'course-generations': 'jouer', 'sondage-famille': 'jouer', 'passeport-cousinade': 'jouer', 'parrainage-recherche': 'decouvrir'};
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
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/tresors.php'; $p = db();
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
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000,1003]],[502,1006,1007,[1001]],[503,1008,1009,[1002]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $ev->execute(['family', null, 501, $M, '20 juin 1885', 1885, '1885-06-20', 1, '', '', '']);
            $ev->execute(['family', null, 503, $M, '12 mai 1862', 1862, '1862-05-12', 6, '', '', '']);
            $ev->execute(['family', null, 504, $M, '10 mai 1919', 1919, '1919-05-10', 1, '', '', '']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28c && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.removeItem('genealogie-tresors-lot28c'); localStorage.removeItem('genealogie-tresors-lot28c-donnees'); });
        const open = async key => { await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await p.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, {timeout: 20000}); await sleep(800); };
        const allText = () => p.evaluate(() => { const b = document.querySelector('[data-tr-page]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const body = () => p.$eval('[data-tr-page]', b => b.innerText + ' ' + [...b.querySelectorAll('svg text, textarea')].map(x => x.textContent || x.value).join(' '));
        /** l'aperçu d'impression (n : le n-ième choix du menu « 🖨 Imprimer ▾ » quand il y en a plusieurs) */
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
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(500); };
        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) l.push(q.url()); }; p.on('request', on); return {l, off: () => p.off('request', on)}; };
        const seg = async (name, v) => { await p.click(`[data-tr-page] [data-seg="${name}"] [data-v="${v}"]`); await sleep(500); };
        const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-lot28c-donnees') || '{}'));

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
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🔎 l’apprenti archiviste : l’année en toutes lettres, les réponses, l’indice, l’impression', async () => {
            const w = await p.evaluate(() => { const C = window.LCNDA_EXT.L28c; return [1890, 1871, 1880, 1901, 1999, 2004, 1777].map(C.yearWords); });
            assert.deepEqual(w, ['mil huit cent quatre-vingt-dix', 'mil huit cent soixante et onze', 'mil huit cent quatre-vingts', 'mil neuf cent un', 'mil neuf cent quatre-vingt-dix-neuf', 'deux mille quatre', 'mil sept cent soixante-dix-sept']);
            const acts = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(); return window.LCNDA_EXT.L28c.acts(T, tr).map(a => `${a.kind}:${a.p.first}`); });
            assert.ok(acts.includes('BIRT:Jean') && acts.includes('MARR:Pierre') && acts.includes('DEAT:Marie'), acts.join(', '));
            assert.ok(!acts.some(a => /Léa|Hortense/.test(a)), 'ni la vivante ni la confidentielle');
            await open('apprenti-archiviste'); await seg('kind', 'MARR'); await seg('lvl', 'ancien');
            const act = await p.$eval('[data-ar-act]', e => e.textContent); assert.match(act, /^L’an mil (huit|neuf) cent/); assert.match(act, /maison commune de (Treignac|Auch)/);
            assert.ok(await p.$('[data-ar-act].is-old'));
            // de mauvaises réponses
            const n = await p.$$eval('[data-ar-qs] input', l => l.length); for (let i = 0; i < n; i++) await p.fill(`[data-ar-qs] [name=q${i}]`, 'zzz');
            await p.click('[data-ar-check]'); await sleep(200);
            assert.match(await p.$eval('[data-ar-score]', e => e.textContent), /^0 bonnes réponses sur 3/); assert.equal(await p.$$eval('[data-ar-qs] .is-no', l => l.length), 3);
            await p.click('[data-ar-hint]'); await sleep(200); assert.ok(await p.$('[data-ar-act] mark.is-hint'), 'l’indice surligne');
            // les bonnes réponses (tapées comme un joueur : le prénom seul, l'année, le lieu en minuscules)
            const ans = await p.evaluate(() => { const c = window.LCNDA_EXT.L28c.cur; return [c.a.q.first, String(c.a.y), c.a.place.toLowerCase()]; });
            for (let i = 0; i < 3; i++) await p.fill(`[data-ar-qs] [name=q${i}]`, ans[i]);
            await p.click('[data-ar-check]'); await sleep(200); assert.match(await p.$eval('[data-ar-score]', e => e.textContent), /Bravo.*3 sur 3/);
            await p.click('[data-ar-next]'); await sleep(300); assert.equal(await p.$eval('[data-ar-qs] [name=q0]', e => e.value), '', 'un autre acte : des cases vides');
            await seg('kind', 'BIRT'); await seg('lvl', 'facile'); assert.match(await p.$eval('[data-ar-act]', e => e.textContent), /^L’an \d{4}/);
            const r = await preview(); assert.ok(r.pages >= 2, 'l’acte, puis les réponses'); assert.match(r.text, /Les réponses/);
        });

        await t('🗝️ le message chiffré : trois codes, coder et décoder, le message n’est pas gardé', async () => {
            const rt = await p.evaluate(() => { const C = window.LCNDA_EXT.L28c, msg = 'Rendez-vous à MIDI, près du puits !';
                return ['grille', 'decalage', 'alphabet'].map(code => { const enc = C.encode(msg, code, 'Marie', C.shiftOf(1865)).map(u => u.c).join(code === 'grille' ? ' ' : ''); return [enc, C.decode(enc, code, 'Marie', C.shiftOf(1865)).replace(/\s+/g, ' ')]; }); });
            assert.equal(rt[0][1].replace(/[^A-Z]/g, ''), 'RENDEZVOUSAMIDIPRESDUPUITS'.replace(/J/g, 'I'));
            assert.equal(rt[1][1], 'RENDEZ-VOUS A MIDI, PRES DU PUITS !'); assert.equal(rt[2][1], 'RENDEZ-VOUS A MIDI, PRES DU PUITS !');
            assert.notEqual(rt[1][0], rt[1][1]); assert.match(rt[0][0], /^[1-5]{2} /);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.L28c.shiftOf(1890)), 19);
            await open('message-chiffre'); await p.selectOption('[data-l21-form] [name=who]', '1002'); await p.fill('[data-l21-form] [name=msg]', 'Le trésor est au grenier'); await sleep(600);
            await seg('code', 'decalage'); const coded = await p.$eval('[data-mc-out]', e => e.textContent);
            assert.equal(coded, await p.evaluate(() => window.LCNDA_EXT.L28c.encode('Le trésor est au grenier', 'decalage', '', window.LCNDA_EXT.L28c.shiftOf(1865)).map(u => u.c).join('')));
            assert.match(await p.$eval('[data-mc-clue]', e => e.textContent), /Eymoutiers.*M/);
            await seg('mode', 'decoder'); await p.fill('[data-l21-form] [name=msg]', coded); await sleep(700);
            assert.equal(await p.$eval('[data-mc-out]', e => e.textContent), 'LE TRESOR EST AU GRENIER');
            await seg('mode', 'coder'); await seg('code', 'grille'); await p.fill('[data-l21-form] [name=msg]', 'Le trésor est au grenier'); await sleep(700);
            const r = await preview(); assert.match(r.text, /Message secret/); assert.match(r.text, /La solution/); assert.match(r.text, /I\/J/, 'la grille imprimée');
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28c') || ''), /grenier|GRENIER/, 'le message n’est pas gardé');
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28c') || ''), /"message-chiffre":\{[^}]*"code":"grille"/);
        });

        await t('🏁 la course des générations : le dé, les questions, une équipe gagne ; le plateau et les cartes s’impriment', async () => {
            const qs = await p.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(); return window.LCNDA_EXT.L28c.questions(T, tr).map(q => q.q + ' ' + q.opts.join(' ')); });
            assert.ok(qs.length >= 6, qs.length); assert.ok(qs.some(q => /métier de Pierre MAZAUD/.test(q))); qs.forEach(q => noLeak(q, 'question'));
            await open('course-generations'); await p.fill('[data-cg-form] [name=n]', '3'); await p.dispatchEvent('[data-cg-form] [name=n]', 'change'); await p.fill('[data-cg-form] [name=t0]', 'Les Écureuils'); await sleep(300);
            assert.equal(await p.$$eval('[data-cg-board] circle', l => l.length), 3);
            assert.match(await p.$eval('[data-cg-turn]', e => e.textContent), /Les Écureuils/);
            let asked = 0;
            for (let i = 0; i < 400 && !(await p.$('[data-cg-win]')); i++) {
                if (await p.$('[data-cg-opt]')) { asked++; const k = await p.evaluate(() => { const q = window.LCNDA_EXT.L28c.race.q; return q.opts.indexOf(q.a); }); await p.click(`[data-cg-opt="${asked % 3 ? k : (k + 1) % 3}"]`); }
                else await p.click('[data-cg-roll]');
            }
            assert.ok(asked > 0, 'au moins une question'); assert.match(await p.$eval('[data-cg-win]', e => e.textContent), /a gagné/);
            const r = await preview(0); assert.match(r.text, /Aujourd’hui/); const c = await preview(1); assert.match(c.text, /Réponse :/); noLeak(c.text, 'cartes');
        });

        await t('🗳️ le sondage : voter, ↶ Annuler, ajouter une réponse, l’affiche ; gardé sur cet ordinateur seulement', async () => {
            await open('sondage-famille');
            const q2 = '[data-sd-q="2"]'; await p.click(`${q2} [data-sd-vote="0"]`); await p.click(`${q2} [data-sd-vote="0"]`); await sleep(200);
            assert.match(await p.$eval(`${q2} [data-sd-vote="0"]`, e => e.textContent), /Le gratin 2/);
            await undo(); assert.match(await p.$eval(`${q2} [data-sd-vote="0"]`, e => e.textContent), /Le gratin 1/);
            await p.fill('[data-sd-q="1"] [data-sd-new]', 'Tante Lucie'); await p.click('[data-sd-q="1"] [data-sd-add]'); await sleep(200);
            await p.click('[data-sd-q="1"] [data-sd-vote="0"]'); await sleep(200);
            await p.fill('[data-sd-newq] [name=q]', 'Qui fait les meilleures crêpes ?'); await p.click('[data-sd-newq] button[type=submit]'); await sleep(200);
            assert.equal(await p.$$eval('[data-sd-q]', l => l.length), 7);
            await p.click('[data-sd-q="7"] [data-sd-del]'); await sleep(200); assert.equal(await p.$$eval('[data-sd-q]', l => l.length), 6); await undo(); assert.equal(await p.$$eval('[data-sd-q]', l => l.length), 7);
            const r = await preview(0); assert.match(r.text, /Le grand sondage de la famille/); assert.match(r.text, /Tante Lucie \(1 voix\)/);
            const b = await preview(1); assert.match(b.text, /Qui ronfle le plus fort/);
            const d = await data(); assert.equal(d.sondage.qs[0].opts[0].t, 'Tante Lucie');
            assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28c') || ''), /Tante Lucie/, 'pas dans les réglages du site');
            await p.$eval('[data-tr-page] .page-header [data-sd-reset]', b => b.click()); /* rangé dans le menu « ⋯ » de l'en-tête */ await sleep(200); assert.match(await p.$eval('[data-sd-q="1"] [data-sd-vote="0"]', e => e.textContent), /Tante Lucie 0/);
            await undo(); assert.match(await p.$eval('[data-sd-q="1"] [data-sd-vote="0"]', e => e.textContent), /Tante Lucie 1/);
        });

        await t('🎟️ le passeport : le livret, les tampons, le diplôme ; les branches sans la vivante ni la confidentielle', async () => {
            await open('passeport-cousinade'); await p.selectOption('[data-l21-form] [name=fam]', '501'); await sleep(600);
            let b = await body(); assert.match(b, /PASSEPORT/); assert.match(b, /Branche Jean/); assert.match(b, /Branche Louis/); assert.match(b, /Mes rencontres/); assert.match(b, /La photo de groupe/);
            await p.selectOption('[data-l21-form] [name=fam]', '505'); await sleep(600); b = await body(); noLeak(b, 'branches'); assert.match(b, /Branche 1/); assert.match(b, /Branche 2/);
            await p.fill('[data-l21-form] [name=acts]', Array.from({length: 9}, (_, i) => `Activité ${i + 1}`).join('\n')); await sleep(600);
            assert.equal(await p.$$eval('[data-l21-page]', l => l.length), 2, 'les tampons de plus sur une 2e page');
            await seg('what', 'tampons'); assert.match(await body(), /Activité 9/);
            await seg('what', 'diplome'); assert.match(await body(), /Diplôme du grand voyageur/); assert.match(await body(), /9 tampons/);
            const r = await preview(); assert.match(r.text, /Diplôme/);
        });

        await t('🤝 le parrainage : adopter, la fiche mission, le suivi, ↶ Annuler', async () => {
            await open('parrainage-recherche'); const jean = '[data-pr="1000"]';
            assert.match(await p.$eval(jean, e => e.textContent), /le métier/); assert.equal(await p.$('[data-pr="1010"], [data-pr="1014"]'), null);
            await p.click(`${jean} [data-pr-adopt]`); await sleep(200); assert.equal(await p.$(`${jean} [data-pr-who]`), null, 'il faut un prénom');
            await p.fill(`${jean} [data-pr-who-in]`, 'Tante Lucie'); await p.click(`${jean} [data-pr-adopt]`); await sleep(300);
            assert.match(await p.$eval(`${jean} [data-pr-who]`, e => e.textContent), /Adopté par Tante Lucie/); assert.match(await p.$eval(`${jean} [data-pr-progress]`, e => e.textContent), /0 trouvés sur 2/);
            // ce qui manquait à l'adoption et qui est trouvé depuis : la date de naissance
            await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('genealogie-tresors-lot28c-donnees')); o.parrainage.rows[0].gaps.push('bd'); localStorage.setItem('genealogie-tresors-lot28c-donnees', JSON.stringify(o)); });
            await open('parrainage-recherche'); assert.match(await p.$eval(`${jean} [data-pr-progress]`, e => e.textContent), /1 trouvé sur 3/); assert.ok(await p.$(`${jean} .h-l28c-chip.is-done`));
            await p.fill(`${jean} [data-pr-note]`, 'Voir les recensements de Treignac'); await p.dispatchEvent(`${jean} [data-pr-note]`, 'change'); await sleep(200);
            assert.equal((await data()).parrainage.rows[0].note, 'Voir les recensements de Treignac');
            const r = await preview(); assert.match(r.text, /MISSION DE RECHERCHE/); assert.match(r.text, /Agent : Tante Lucie/); assert.match(r.text, /archives départementales/); noLeak(r.text, 'missions');
            const csv = String(await download('suivi', /parrainage-recherche\.csv/)); assert.match(csv, /Tante Lucie/); assert.match(csv, /Jean MAZAUD/);
            await p.click(`${jean} [data-pr-end]`); await sleep(200); assert.equal(await p.$(`${jean} [data-pr-who]`), null); await undo(); assert.ok(await p.$(`${jean} [data-pr-who]`));
        });

        await t('réglages gardés (genealogie-tresors-lot28c, dans la liste des réglages, une seule fois)', async () => {
            await open('apprenti-archiviste'); await seg('lvl', 'ancien'); await sleep(300);
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-tresors-lot28c') || ''), /"apprenti-archiviste":\{[^}]*"lvl":"ancien"/);
            await open('apprenti-archiviste'); assert.equal(await p.$eval('[data-seg="lvl"] [aria-pressed="true"]', e => e.dataset.v), 'ancien'); assert.ok(await p.$('[data-ar-act].is-old'));
            for (const f of ['assets/js/app.js', 'api.php']) { const s = fs.readFileSync(path.join(root, f), 'utf8'); assert.equal(s.split("'genealogie-tresors-lot28c'").length, 2, f + ' : une seule fois'); assert.doesNotMatch(s, /'genealogie-tresors-lot28c-donnees'/, f + ' : les données tapées ne sont pas des réglages du site'); }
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

        await t('consultation : lecture seule, rien n’est envoyé, les prénoms tapés ne se montrent pas', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28c && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(), m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); if (/Tante Lucie/.test(txt)) bad.push(`${k} : un prénom tapé`); }
                await open('sondage-famille'); if (await p.$('[data-sd-vote], [data-sd-newq], [data-sd-add]')) bad.push('le sondage se modifie en consultation');
                const r = await preview(); if (/Tante Lucie/.test(r.text)) bad.push('le bulletin montre une réponse tapée');
                await open('parrainage-recherche'); if (await p.$('[data-pr-adopt], [data-pr-end], [data-pr-note]')) bad.push('le parrainage se modifie en consultation');
                const m = await preview(); if (/Tante Lucie/.test(m.text)) bad.push('la fiche mission nomme le parrain');
                assert.deepEqual(bad, []);
                await sleep(300); P.off(); assert.deepEqual(P.l, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.L28c && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues, et l’app les affiche en anglais', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-tresors-lot28c.js'), 'utf8');
            for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
            for (const m of src.matchAll(new RegExp(`\\bT\\.g\\(\\w+(?:\\.\\w+)?, ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 180, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await B.ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await p2.goto(B.base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L28c, null, {timeout: 60000});
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('apprenti-archiviste')); await p2.waitForSelector('[data-ar-act]', {timeout: 20000});
            assert.match(await p2.$eval('[data-tr-body]', e => e.textContent), /In the year \d{4}|Read the record aloud/);
            await p2.close();
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} trésors lot 28 (C, jeux) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
