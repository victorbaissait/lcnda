#!/usr/bin/env node
/* 🧩 Nouveaux widgets (2ᵉ moitié des 24 : heritage-widgets-nouveaux3.js, lib/widgets_nouveaux3.php) :   node tests/test-widgets-nouveaux3.js
 * Base : tests/prendre-depuis-seed.js + une petite ascendance inventée (Paul MAZAUD et ses parents, grands-parents), une fiche confidentielle
 * (Hortense VALOMBRE, grand-mère), une vivante (Léa MAZAUD, née en 1951), une « peut-être vivante » (Jeanne DURAND, née en 1927),
 * une enquête, un courrier, une visite d'archives, une transcription en cours, un questionnaire, un panier, deux partages.
 *  1. les 12 widgets sont au catalogue (famille, « i ») et chacun se dessine avec ses données ;
 *  2. le serveur : jamais la fiche confidentielle, les lieux avec une image écartés, « dans 2 ans » d'après la même règle que le serveur ;
 *  3. ✎ Noter la réponse ouvre la saisie existante ; ↻ donne une autre question ;
 *  4. 390 px, clair et sombre : rien ne déborde ;
 *  5. consultation : les widgets d'organisation sont fermés, ni vivante ni confidentielle, aucune écriture ;
 *  6. GET n'écrit rien ; base vide : une phrase claire partout ; aucune erreur, aucune requête au-dehors. */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const TYPES = ['w3_enquetes', 'w3_transcription', 'w3_courriers', 'w3_visite', 'w3_portraits', 'w3_lieux', 'w3_variantes', 'w3_panier', 'w3_question', 'w3_actes', 'w3_montrables', 'w3_partages'];
const PERSONAL = ['w3_enquetes', 'w3_transcription', 'w3_courriers', 'w3_visite', 'w3_variantes', 'w3_panier', 'w3_question', 'w3_montrables', 'w3_partages'];
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inDays = n => iso(new Date(Date.now() + n * 864e5));
const YEAR = new Date().getFullYear();

const watch = (B, errors, outside) => {
    const p = B.page;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/tile\.openstreetmap\.org/.test(u)) outside.push(u); /* les tuiles : la carte de l’accueil de la base vide, pas ces widgets */ });
};
const phpRunner = B => {
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    return code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1',
        D_SENT: inDays(-41), D_VISIT: inDays(9), D_SHARE: inDays(3), D_OLD: inDays(-2)}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
};
/** les widgets dans #workspace, un par un (sans passer par l'enregistrement : marche aussi en consultation) */
const renderAll = (p, types, cfg = {}) => p.evaluate(async ([types, cfg]) => { const E = window.LCNDA_EXT.dashboard, res = {};
    for (const k of types) { const ws = document.getElementById('workspace'); ws.innerHTML = `<div class="card-grid dashboard-grid">${E[k].render('01', {id: 'x-' + k, type: k, limit: 6, config: cfg[k] || {}}, 'span-6')}</div>`;
        for (let i = 0; i < 100 && ws.querySelector('.ui-skeleton'); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 50)); res[k] = ws.innerText; }
    return res; }, [types, cfg]);

(async () => {
    const B = await start({viewport: {width: 1440, height: 900}});
    const p = B.page, errors = B.errs, outside = [];
    watch(B, errors, outside);
    const runPhp = phpRunner(B);
    const api = (w, q = {}) => p.evaluate(([a, b]) => window.LCNDA_APP.api('widgets_nouveaux3', {w: a, ...b}), [w, q]);
    const tables = () => runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
    try {
        runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/transcriptions.php'; require_once 'lib/connexions.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $B = $t('BIRT'); $D = $t('DEAT');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?,?)");
            foreach ([[3001,'Paul','MAZAUD','male','living',0],[3002,'Pierre','MAZAUD','male','deceased',0],[3003,'Marie','LACOMBE','female','deceased',0],[3004,'Jean','MAZAUD','male','deceased',0],
                [3005,'Hortense','VALOMBRE','female','deceased',1],[3006,'Léonard','DURAND','male','deceased',0],[3007,'Anne','DURAND','female','deceased',0],
                [3008,'André','DURAND','male','deceased',0],[3009,'Léa','MAZAUD','female','living',0],[3010,'Jeanne','DURAND','female','unknown',0],[3011,'Jacques','Mazaud','male','deceased',0]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
            $an = (int) date('Y') - 2026; /* les années d'exemple avancent avec l'année en cours */ $trois = 1951 + $an; foreach ([[3001,1980,null,5],[3002,1950,2015,5],[3003,1952,2020,1],[3004,1920,1990,4],[3005,1922,1999,6],[3006,1925,1995,3],[3007,1926,2001,2],[3008,1951,2010,5],[3009,1951,null,5],[3010,1927,null,null],[3011,1800,1860,5]] as [$id, $b, $d, $pl]) { if ($b > 1900) { $b += $an; if ($d) { $d += $an; } }
                $ev->execute([$id, $B, $b === $trois ? "3 mars $trois" : (string) $b, $b, $b === $trois ? "$trois-03-03" : "$b-06-01", $pl]); if ($d) { $ev->execute([$id, $D, (string) $d, $d, "$d-05-01", $pl]); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)');
            foreach ([[901,3002,3003,3001],[902,3004,3005,3002],[903,3006,3007,3003]] as [$f, $a, $b, $c]) { $fam->execute([$f, $a, $b]); $ch->execute([$f, $c]); }
            // 🖼 Pierre a un portrait ; 📷 Tulle a déjà une image
            $p->exec("INSERT INTO media(id,title,media_type,filename) VALUES(900,'Pierre MAZAUD','image','img001.png'),(901,'Tulle, la cathédrale','image','img002.png')");
            $p->exec("UPDATE persons SET portrait_media_id=900 WHERE id=3002"); $p->exec("UPDATE media SET place_id=5 WHERE id=901");
            // 🕵️ une enquête et sa piste
            $p->exec("INSERT INTO investigations(id,person_id,title,status) VALUES(950,3002,'L’origine des MAZAUD','open')");
            $p->exec("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(950,'lead','Écrire aux AD 18','to_explore')");
            // 📬 un courrier sans réponse depuis 41 jours
            $p->prepare("INSERT INTO courriers(organisme,destinataire,objet,date_envoi,statut) VALUES('mairie','Mairie de Tulle','Acte de naissance',?,'envoye')")->execute([getenv('D_SENT')]);
            // 🏛 une visite dans 9 jours, deux cotes
            $p->prepare("INSERT INTO archive_visit_plans(id,title,visit_date,archive_center) VALUES(77,'Registres de Tulle',?,'AD de la Corrèze')")->execute([getenv('D_VISIT')]);
            $p->exec("INSERT INTO archive_visit_items(visit_id,archive_reference,title) VALUES(77,'3 E 271/2','BMS 1780'),(77,'2 E 45','Notaires')");
            // 🧾 une transcription en cours, deux lignes écrites
            act_transcriptions_ensure($p);
            $p->prepare("INSERT INTO act_transcriptions(id,title,kind,date_text,place,body,data_json) VALUES(60,'Mariage MAZAUD – LACOMBE','mariage','1782','Treignac',?,?)")->execute(["L’an mil sept cent quatre-vingt-deux\nle douze janvier", json_encode(['status' => 'doing'])]);
            // 🎙 un questionnaire préparé
            $p->prepare("INSERT INTO family_questionnaires(uid,title,recipient_text,person_id,questions_json,status) VALUES('w3test','Souvenirs de famille','Cousine Anne',3002,?,'prepared')")
                ->execute([json_encode([['id' => 'q1', 'text' => 'Où se sont rencontrés tes parents ?', 'kind' => 'text'], ['id' => 'q2', 'text' => 'Quel métier faisait ton grand-père ?', 'kind' => 'text']])]);
            // 🧺 un panier : 2 fiches, 1 acte
            cx_basket_add($p, ['items' => [['kind' => 'person', 'ref_id' => 3002, 'title' => 'Pierre MAZAUD'], ['kind' => 'person', 'ref_id' => 3003, 'title' => 'Marie LACOMBE'], ['kind' => 'act', 'title' => 'Mariage 1782']]]);
            // 🔗 deux partages : un se ferme dans 3 jours, l'autre est fermé
            $s = $p->prepare("INSERT INTO tresor_items(kind,title,data_json,open_at) VALUES('share',?,?,?)");
            $s->execute(['Branche MAZAUD', json_encode(['people' => 12]), getenv('D_SHARE')]); $s->execute(['Branche fermée', '{}', getenv('D_OLD')]);
            echo 'ok';`);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux3 && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        await p.evaluate(() => { localStorage.setItem('genealogie-sosa-root', '3001'); });
        const addAll = async () => {
            await p.evaluate(types => {
                const A = window.LCNDA_APP, s = A.dashboardBlockSettings();
                s.widgets = types.map(k => ({...A.dashboardNewWidget(k), config: k === 'w3_lieux' ? {place: 1, placeName: 'Treignac'} : {}}));
                A.saveDashboardBlockSettings(s);
            }, TYPES);
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
            await p.waitForFunction(n => document.querySelectorAll('#workspace .dashboard-widget .wn-w[data-wn^="w3_"]').length >= n && ![...document.querySelectorAll('#workspace .wn-w')].some(b => b.querySelector('.ui-skeleton')), TYPES.length, {timeout: 40000});
            await sleep(400);
        };
        const text = k => p.$eval(`#workspace .wn-w[data-wn="${k}"]`, b => b.innerText);

        await t('les 12 widgets sont au catalogue, avec leur famille et leur « i »', async () => {
            const r = await p.evaluate(types => { const A = window.LCNDA_APP, F = window.LCNDA_EXT.widgetFamilies || {};
                return types.map(k => [k, !!A.defaultDashboardBlocks.find(x => x[0] === k), F[k] || '', !!A.dashboardWidgetInfo[k], !!window.LCNDA_EXT.dashboard[k]]); }, TYPES);
            for (const [k, cat, fam, info, ren] of r) { assert.ok(cat && info && ren, k); assert.match(fam, /^(family|dates|places|media|treasures|animals|check|tools)$/, k); }
        });
        await t('ajoutés au tableau de bord : chacun se dessine avec la base d’exemple', async () => {
            await addAll();
            const enq = await text('w3_enquetes'); assert.match(enq, /L’origine des MAZAUD/); assert.match(enq, /Explorer la piste « Écrire aux AD 18 »/);
            const tx = await text('w3_transcription'); assert.match(tx, /Mariage MAZAUD – LACOMBE/); assert.match(tx, /2 lignes écrites/); assert.match(tx, /Reprendre/);
            const co = await text('w3_courriers'); assert.match(co, /Mairie de Tulle/); assert.match(co, /41 jours/);
            const vi = await text('w3_visite'); assert.match(vi, /AD de la Corrèze/); assert.match(vi, /Dans 9 jours/); assert.match(vi, /2 cotes à voir/); assert.match(vi, /3 E 271\/2/);
            const po = await text('w3_portraits'); assert.match(po, /Marie LACOMBE/); assert.match(po, /Sosa 3/); assert.match(po, /Jean MAZAUD/); assert.match(po, /Léonard DURAND/);
            assert.doesNotMatch(po, /Pierre MAZAUD/, 'Pierre a un portrait');
            const li = await text('w3_lieux'); assert.match(li, /Treignac/); assert.match(li, /Chamberet/); assert.match(li, /Eymoutiers/); assert.match(li, /2 lieux à moins de 20 km de Treignac/);
            assert.doesNotMatch(li, /Tulle/, 'Tulle a déjà une image'); assert.doesNotMatch(li, /Auch/, 'Auch : seulement la fiche confidentielle');
            const va = await text('w3_variantes'); assert.match(va, /MAZAUD/); assert.match(va, /Mazaud/); assert.match(va, /Noms de famille/);
            const pa = await text('w3_panier'); assert.match(pa, /2 fiches/); assert.match(pa, /1 acte/); assert.match(pa, /Ouvrir le panier/);
            const qu = await text('w3_question'); assert.match(qu, /Où se sont rencontrés tes parents|Quel métier faisait ton grand-père/); assert.match(qu, /Cousine Anne/); assert.match(qu, /Noter la réponse/);
            const ac = await text('w3_actes'); assert.match(ac, /André DURAND/); assert.match(ac, /Léa MAZAUD/); assert.match(ac, /consultable (depuis )?le 3 mars/ /* avant ou après le 3 mars */); assert.match(ac, /délais légaux/);
            const mo = await text('w3_montrables'); assert.match(mo, /Jeanne DURAND/); assert.match(mo, new RegExp(String(YEAR + 2)));
            const sh = await text('w3_partages'); assert.match(sh, /Branche MAZAUD/); assert.match(sh, /se ferme dans 3 jours/); assert.doesNotMatch(sh, /Branche fermée/);
            const all = await p.$eval('#workspace', b => b.innerText); assert.doesNotMatch(all, /Hortense|VALOMBRE/);
        });
        await t('✎ les réglages se lisent et se relisent', async () => {
            const r = await p.evaluate(() => { const C = window.LCNDA_EXT.dashboardConfig, out = {};
                for (const k of ['w3_lieux', 'w3_variantes', 'w3_actes', 'w3_montrables']) {
                    const d = document.createElement('div'); d.innerHTML = C[k].html({id: 'c-' + k, type: k, config: {}}); document.body.appendChild(d); out[k] = C[k].read(d); d.remove(); }
                return out; });
            assert.equal(r.w3_variantes.fields.length, 4); assert.equal(r.w3_actes.next, false); assert.equal(r.w3_montrables.years, 5); assert.equal(r.w3_lieux.place, 0);
        });
        await t('serveur : jamais la fiche confidentielle, et l’année de sortie d’après la règle du serveur', async () => {
            const po = await api('portraits', {root: 3001, limit: 30}); assert.ok(!po.items.some(x => x.id === 3005)); assert.deepEqual(po.items.map(x => x.sosa), [3, 4, 6, 7]);
            const li = await api('lieux', {root: 3001, limit: 30, city: 'treignac'}); assert.equal(li.center?.id, 1); assert.ok(li.items.every((x, i, a) => !i || a[i - 1].km <= x.km), 'du plus proche au plus loin');
            assert.ok(!li.items.some(x => x.id === 6 || x.id === 5));
            const nolieu = await api('lieux', {root: 3001, city: 'Valombre-les-Bains'}); assert.equal(nolieu.city_unknown, true); assert.ok(nolieu.items.length, 'rangés par ancêtre');
            const mo = await api('montrables', {years: 5, limit: 30}); const j = mo.items.find(x => x.id === 3010); assert.equal(j?.year, YEAR + 2);
            assert.ok(!mo.items.some(x => x.id === 3009 || x.id === 3005), 'vivante déclarée et confidentielle : jamais');
            const one = await api('montrables', {years: 1}); assert.ok(!one.items.some(x => x.id === 3010), 'pas encore dans un an');
            const ac = await api('actes', {year: YEAR}); assert.ok(ac.items.some(a => a.people.some(x => x.id === 3008)));
            const bad = await p.evaluate(() => window.LCNDA_APP.api('widgets_nouveaux3', {w: 'rien'}).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
        });
        await t('🎙 ↻ une autre question, puis ✎ Noter la réponse ouvre la saisie existante', async () => {
            const before = await text('w3_question');
            await p.click('#workspace .wn-w[data-wn="w3_question"] [data-w3-qnext]');
            await p.waitForFunction(b => { const el = document.querySelector('#workspace .wn-w[data-wn="w3_question"]'); return el && !el.querySelector('.ui-skeleton') && el.innerText !== b; }, before, {timeout: 10000});
            await p.click('#workspace .wn-w[data-wn="w3_question"] [data-w3-qnote]');
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /Coller une réponse reçue/.test(d.innerText)), null, {timeout: 15000});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                await addAll();
                const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    document.querySelectorAll('#workspace .wn-w[data-wn^="w3_"] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1) out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); });
                if (o.length) bad.push(`${theme} : ${o.join(', ')}`);
                if (theme === 'dark') { const bg = await p.$eval('#workspace .wn-w[data-wn="w3_visite"] .wn-reb', el => getComputedStyle(el).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'fond sombre'); }
                if (process.env.W3_SHOT) await p.screenshot({path: process.env.W3_SHOT.replace('.png', `-${theme}.png`), fullPage: true});
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepEqual(bad, []);
        });
        await t('GET n’écrit rien : aucune table créée par une lecture', async () => {
            const before = tables();
            for (const w of ['enquetes', 'courriers', 'visite', 'portraits', 'lieux', 'question', 'actes', 'montrables']) await api(w, {root: 3001});
            assert.equal(tables(), before);
        });
        await t('dates tapées de travers (2099-13-01) : la visite et le courrier ne font pas planter le widget ; LIMIT lié', async () => {
            const out = JSON.parse(runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/widgets_nouveaux3.php'; $p = db(); $p->beginTransaction();
                try { $p->exec("UPDATE archive_visit_plans SET visit_date='2099-13-01'"); $p->exec("UPDATE courriers SET date_envoi='2026-13-40'");
                    echo json_encode(['v' => w3_visite($p), 'c' => w3_courriers($p, ['limit' => '1'])]); } finally { $p->rollBack(); }`));
            assert.equal(out.v.visit, null); assert.equal(out.c.items.length, 1); assert.equal(out.c.items[0].days, null);
            assert.match((await api('visite')).visit?.center || '', /AD de la Corrèze/, 'la base est revenue comme avant');
        });
        await t('consultation : organisation fermée, ni vivante ni confidentielle, aucune écriture', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux3 && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                await p.evaluate(() => { try { localStorage.setItem('genealogie-sosa-root', '3001'); } catch (_) {} }); // la séance de consultation repart des réglages de la base
                const out = await renderAll(p, TYPES, {w3_lieux: {place: 1}});
                for (const k of TYPES) assert.doesNotMatch(out[k], /Léa|Hortense|VALOMBRE/, k);
                for (const k of PERSONAL) assert.match(out[k], /Pas en consultation/, k);
                assert.match(out.w3_actes, /André DURAND/); assert.match(out.w3_portraits, /Marie LACOMBE/);
                for (const w of ['enquetes', 'courriers', 'visite', 'question', 'montrables']) assert.equal((await api(w)).locked, true, w);
                const ac = await api('actes', {year: YEAR}); assert.ok(!ac.items.some(a => a.people.some(x => x.id === 3009)));
                p.off('request', on); assert.deepEqual(posted, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
            }
        });
        await t('aucune erreur, aucune requête au-dehors', async () => { assert.deepEqual(errors, []); assert.deepEqual(outside, []); });
    } catch (e) { fails++; console.log('✗ préparation\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); }
    finally { await B.stop(); }

    // base vide : une phrase claire dans chaque widget
    const E = await start({empty: true});
    const errors2 = E.errs, outside2 = [];
    watch(E, errors2, outside2);
    try {
        await E.page.goto(E.base); await E.page.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux3 && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        await E.page.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await sleep(1500); // l'accueil a fini de se dessiner : il ne remplace plus #workspace
        await t('base vide : une phrase claire dans chaque widget, sans erreur', async () => {
            const out = await renderAll(E.page, TYPES);
            const want = {w3_enquetes: /Aucune enquête ouverte/, w3_transcription: /Aucune transcription d’acte en cours/, w3_courriers: /Aucun courrier en attente/, w3_visite: /Aucune visite d’archives prévue/,
                w3_portraits: /Pas encore d’ancêtres directs/, w3_lieux: /Aucun lieu d’ancêtre direct sans image/, w3_variantes: /Aucune variante à harmoniser/, w3_panier: /Ton panier est vide/,
                w3_question: /Aucune question préparée/, w3_actes: /Aucun acte de la famille/, w3_montrables: /Aucune fiche ne sort/, w3_partages: /Aucun partage temporaire/};
            for (const k of TYPES) assert.match(out[k], want[k], `${k} : ${out[k].slice(0, 120)}`);
            assert.deepEqual(errors2, []); assert.deepEqual(outside2, []);
        });
    } catch (e) { fails++; console.log('✗ base vide\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); }
    finally { await E.stop(); }
    console.log(`\n${count} essais réussis, ${fails} en échec`);
    process.exit(fails ? 1 : 0);
})();
