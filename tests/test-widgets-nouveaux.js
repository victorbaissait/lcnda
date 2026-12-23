#!/usr/bin/env node
/* 🧩 Dix nouveaux widgets du tableau de bord (heritage-widgets-nouveaux.js, lib/widgets_nouveaux.php) :   node tests/test-widgets-nouveaux.js
 * Base : tests/prendre-depuis-seed.js + une petite famille inventée (MAZAUD, LACOMBE, DURAND), une vivante (Léa MAZAUD), une fiche
 * confidentielle (Hortense VALOMBRE), une cousinade, des dépenses, un livre de mise en page, des sons, un dépouillement.
 *  1. chacun des 10 widgets ajouté au tableau de bord se dessine, avec ses données (et une phrase claire quand il est vide) ;
 *  2. le serveur : jamais la fiche confidentielle (nom du jour, près d'ici, souvenir), aucune écriture en GET ;
 *  3. 390 px, clair et sombre : rien ne déborde ;
 *  4. consultation : ni vivante ni confidentielle, ni cousinade ni colis ; aucune erreur, aucune requête au-dehors. */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const TYPES = ['wn_records', 'wn_nom_jour', 'wn_pres', 'wn_souvenir', 'wn_journal', 'wn_cousinade', 'wn_budget', 'wn_colis', 'wn_rebours', 'wn_livre'];
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inDays = n => iso(new Date(Date.now() + n * 864e5));

(async () => {
    const B = await start({viewport: {width: 1440, height: 900}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u)) outside.push(u); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', COUS_DAY: inDays(54), MONTH: inDays(0).slice(0, 7)}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const api = (w, q = {}) => p.evaluate(([a, b]) => window.LCNDA_APP.api('widgets_nouveaux', {w: a, ...b}), [w, q]);
    try {
        runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/cousinade_v4b.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $tf = fn($g) => (int) ($p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn());
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?,?)");
            foreach ([[2001,'Pierre','MAZAUD','male','deceased',0],[2002,'Marguerite','LACOMBE','female','deceased',0],[2003,'Antoine','DURAND','male','deceased',0],[2004,'Anne','DURAND','female','deceased',0],
                [2010,'Léa','MAZAUD','female','living',0],[2014,'Hortense','VALOMBRE','female','deceased',1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT'); $M = $tf('MARR');
            foreach ([[2001,1790,1880,2],[2002,1812,1909,1],[2003,1800,1860,2],[2004,1830,1890,2],[2010,1990,null,1],[2014,1890,1970,1]] as [$id, $b, $d, $pl]) {
                $ev->execute(['person', $id, null, $B, (string) $b, $b, "$b-03-01", $pl]); if ($d) { $ev->execute(['person', $id, null, $D, (string) $d, $d, "$d-05-01", $pl]); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            $fam->execute([801, 2001, 2002]); $fam->execute([802, 2003, 2004]);
            foreach ([10, 11, 12, 13, 14, 15, 16] as $k => $c) { $ch->execute([801, $c, $k]); }
            $ev->execute(['family', null, 801, $M, '1829', 1829, '1829-06-20', 1]); // Pierre 39 ans, Marguerite 17 ans
            $ev->execute(['family', null, 802, $M, '1850', 1850, '1850-06-20', 2]);
            // 🎞 sons : un d'une fiche ordinaire, un de la vivante, un de la confidentielle
            $md = $p->prepare("INSERT INTO media(id,title,media_type,filename,date_text) VALUES(?,?,?,?,?)"); $ml = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)");
            foreach ([[100,'Grand-mère raconte la moisson','audio','son100.mp3',1],[101,'La voix de Hortense','audio','son101.mp3',2014],[102,'Léa chante','audio','son102.mp3',2010]] as [$id, $ti, $ty, $f, $pid]) { $md->execute([$id, $ti, $ty, $f, '1960']); $ml->execute([$id, 'person', $pid]); }
            // 🎉 une cousinade dans 54 jours, deux réponses, deux tâches dont une faite
            cousinade_v4b_ensure($p);
            $p->prepare("INSERT INTO cousinades(id,title,ancestor_id,date_text,place_text) VALUES(1,'Cousinade des MAZAUD',2001,?,'Treignac')")->execute([getenv('COUS_DAY')]);
            $g = $p->prepare("INSERT INTO cousinade_guests(cousinade_id,first_name,last_name,invited,answer) VALUES(1,?,?,1,?)");
            foreach ([['Jean','MAZAUD','yes'],['Anne','DURAND','yes'],['Paul','LACOMBE','']] as $r) { $g->execute($r); }
            $pl = $p->prepare("INSERT INTO cousinade_plan(cousinade_id,kind,position,data_json) VALUES(1,'task',?,?)");
            $pl->execute([1, json_encode(['title' => 'Réserver la salle', 'done' => false])]); $pl->execute([2, json_encode(['title' => 'Envoyer les invitations', 'done' => true])]);
            // 💶 deux dépenses ce mois-ci
            $bu = $p->prepare("INSERT INTO research_budget(title,category,amount,currency,expense_date) VALUES(?,?,?,'EUR',?)");
            $bu->execute(['Acte de mariage', 'acte_payant', 24, getenv('MONTH') . '-02']); $bu->execute(['Abonnement', 'abonnement', 14, getenv('MONTH') . '-05']);
            // 📖 un livre : 3 pages, un chapitre vide, un cadre sans photo
            $doc = ['page' => ['w' => 210, 'h' => 297], 'pages' => [
                ['id' => 'p1', 'items' => [['type' => 'text', 'y' => 10, 'html' => '<p data-ps="ps-chapter">Préface</p><p data-ps="ps-body">Il était une fois la famille MAZAUD.</p>']]],
                ['id' => 'p2', 'items' => [['type' => 'text', 'y' => 10, 'html' => '<p data-ps="ps-chapter">Les LACOMBE</p>'], ['type' => 'frame', 'y' => 40, 'src' => '', 'name' => 'Portrait']]],
                ['id' => 'p3', 'items' => []]]];
            $p->prepare("INSERT INTO layout_documents(name,is_design,data_json) VALUES('Le livre des MAZAUD',0,?)")->execute([json_encode($doc)]);
            // 🧾 un dépouillement
            $p->exec("INSERT INTO archive_digest_entries(place_id,archive_service,archive_reference,record_type,year_text,status) VALUES(1,'AD de la Corrèze','3 E 271/2','bapteme','1780-1790','done')");
            echo 'ok';`);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        await p.evaluate(day => {
            localStorage.setItem('genealogie-desk-countdown', JSON.stringify({label: 'Archives de Tulle', date: day}));
            localStorage.setItem('genealogie-colis', JSON.stringify({draft: {src: ['album:1', 'person:1'], extras: []}}));
        }, inDays(9));
        /** les 10 widgets sur une page du tableau de bord, réglés comme il faut pour l'essai */
        const addAll = async () => {
            await p.evaluate(types => {
                const A = window.LCNDA_APP, s = A.dashboardBlockSettings();
                const cfg = {wn_pres: {place: 1, placeName: 'Treignac', km: 20}, wn_budget: {planned: 60}, wn_souvenir: {kinds: ['audio']}};
                s.widgets = types.map(k => ({...A.dashboardNewWidget(k), config: cfg[k] || {}}));
                A.saveDashboardBlockSettings(s);
            }, TYPES);
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
            await p.waitForFunction(n => document.querySelectorAll('#workspace .dashboard-widget .wn-w').length >= n && ![...document.querySelectorAll('#workspace .wn-w')].some(b => b.querySelector('.ui-skeleton')), TYPES.length, {timeout: 30000});
            await sleep(400);
        };
        const text = k => p.$eval(`#workspace .wn-w[data-wn="${k}"]`, b => b.innerText);

        await t('les 10 widgets sont au catalogue, avec leur famille et leur « i »', async () => {
            const r = await p.evaluate(types => { const A = window.LCNDA_APP, F = window.LCNDA_EXT.widgetFamilies || {};
                return types.map(k => [k, !!A.defaultDashboardBlocks.find(x => x[0] === k), F[k] || '', !!A.dashboardWidgetInfo[k], !!window.LCNDA_EXT.dashboard[k]]); }, TYPES);
            for (const [k, cat, fam, info, ren] of r) { assert.ok(cat && info && ren, k); assert.match(fam, /^(family|dates|places|media|treasures|animals|check|tools)$/, k); }
        });
        await t('ajoutés au tableau de bord : chacun se dessine avec la base d’exemple', async () => {
            await addAll();
            assert.match(await text('wn_records'), /La plus longue vie[\s\S]*97 ans/);
            assert.match(await text('wn_records'), /Marguerite LACOMBE/);
            assert.match(await text('wn_records'), /La plus grande fratrie[\s\S]*7 enfants/);
            assert.match(await text('wn_records'), /17 ans/); // la plus jeune mariée
            assert.match(await text('wn_nom_jour'), /(MAZAUD|LACOMBE|DURAND)[\s\S]*personnes/);
            assert.match(await text('wn_pres'), /Autour de Treignac/); assert.match(await text('wn_pres'), /km/);
            assert.match(await text('wn_souvenir'), /Grand-mère raconte la moisson|Léa chante/);
            assert.match(await text('wn_journal'), /3 E 271\/2/); assert.match(await text('wn_journal'), /Noter/);
            const cous = await text('wn_cousinade'); assert.match(cous, /Cousinade des MAZAUD/); assert.match(cous, /Dans 54 jours/); assert.match(cous, /2 oui/); assert.match(cous, /1 tâche restante/); assert.match(cous, /Réserver la salle/);
            const bud = await text('wn_budget'); assert.match(bud, /38/); assert.match(bud, /60/); assert.match(bud, /Acte payant/);
            assert.match(await text('wn_colis'), /2[\s\S]*choses à envoyer/);
            const reb = await text('wn_rebours'); assert.match(reb, /Archives de Tulle/); assert.match(reb, /Dans 9 jours/);
            const liv = await text('wn_livre'); assert.match(liv, /Le livre des MAZAUD/); assert.match(liv, /3 pages/); assert.match(liv, /1 page faite/); // la page 2 n'a qu'un titre de chapitre et un cadre vide
            assert.match(liv, /1 chapitre vide/); assert.match(liv, /Les LACOMBE/); assert.match(liv, /1 photo à trouver/);
            const all = await p.$eval('#workspace', b => b.innerText); assert.doesNotMatch(all, /Hortense|VALOMBRE/);
        });
        await t('✎ les réglages de chaque widget se lisent et se relisent', async () => {
            const r = await p.evaluate(() => { const C = window.LCNDA_EXT.dashboardConfig, out = {};
                for (const k of ['wn_records', 'wn_nom_jour', 'wn_pres', 'wn_souvenir', 'wn_budget', 'wn_rebours', 'wn_livre']) {
                    const d = document.createElement('div'); d.innerHTML = C[k].html({id: 'c-' + k, type: k, config: {}}); document.body.appendChild(d); out[k] = C[k].read(d); d.remove(); }
                return out; });
            assert.equal(r.wn_records.records.length, 5); assert.equal(r.wn_pres.km, 20); assert.deepEqual(r.wn_souvenir.kinds, ['audio', 'video', 'document']); assert.equal(r.wn_rebours.own, false); assert.equal(r.wn_livre.book, 0);
        });
        if (process.env.WN_SHOT) { await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await addAll();
            await p.screenshot({path: process.env.WN_SHOT, fullPage: true}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900}); }
        await t('🎞 la lecture ne démarre que sur un clic', async () => {
            assert.equal(await p.$('#workspace .wn-w[data-wn="wn_souvenir"] audio'), null);
            await p.click('#workspace .wn-w[data-wn="wn_souvenir"] [data-wn-play]');
            assert.ok(await p.$('#workspace .wn-w[data-wn="wn_souvenir"] audio[controls]'));
        });
        await t('🎞 ↻ trois fois : une seule lecture par clic (un seul écouteur dans la boîte)', async () => {
            let n = 0; const on = q => { if (/action=widgets_nouveaux&/.test(q.url()) && /[?&]w=souvenir/.test(q.url())) n++; }; p.on('request', on);
            try {
                for (let k = 0; k < 3; k++) {
                    await p.click('#workspace .wn-w[data-wn="wn_souvenir"] [data-wn-reroll]');
                    await p.waitForFunction(() => { const b = document.querySelector('#workspace .wn-w[data-wn="wn_souvenir"]'); return b && !b.querySelector('.ui-skeleton') && b.querySelector('[data-wn-reroll]'); });
                    await sleep(150);
                }
            } finally { p.off('request', on); }
            assert.equal(n, 3);
            await p.click('#workspace .wn-w[data-wn="wn_souvenir"] [data-wn-play]');
            assert.equal(await p.$$eval('#workspace .wn-w[data-wn="wn_souvenir"] audio', l => l.length), 1);
        });
        await t('🎞 une graine extrême (PHP_INT_MIN) : un souvenir quand même, pas une erreur', async () => {
            const r = await api('souvenir', {kinds: 'audio', seed: '-9223372036854775808'}); assert.ok(r.media && r.media.id, JSON.stringify(r).slice(0, 200));
        });
        await t('serveur : jamais la fiche confidentielle, et la vivante seulement pour le propriétaire', async () => {
            const seen = new Set();
            for (let s = 1; s <= 30; s++) { const r = await api('souvenir', {kinds: 'audio', seed: s}); seen.add(r.media?.id); }
            assert.ok(!seen.has(101), 'le son de la fiche confidentielle'); assert.ok(seen.has(100) && seen.has(102));
            const first = await api('nom', {day: '2026-12-21', min: 1}); const names = new Set();
            for (let k = 0; k < first.total; k++) names.add((await api('nom', {day: '2026-12-21', min: 1, skip: k})).name?.name);
            assert.ok(!names.has('VALOMBRE'), [...names].join(',')); assert.ok(names.has('MAZAUD'));
            const near = await api('pres', {place_id: 1, km: 20}); const who = near.items.map(i => i.t).join(' | ');
            assert.doesNotMatch(who, /Hortense|VALOMBRE/); assert.match(who, /Léa/); assert.ok(near.items.every((x, i, a) => !i || a[i - 1].km <= x.km), 'du plus proche au plus loin');
            const none = await api('pres', {city: 'Valombre-les-Bains', km: 20}); assert.equal(none.reason, 'city_unknown');
            const tre = await api('pres', {city: 'treignac', km: 5}); assert.equal(tre.center?.id, 1, '« ma commune » retrouvée par son nom');
            const bad = await p.evaluate(() => window.LCNDA_APP.api('widgets_nouveaux', {w: 'rien'}).then(() => 'ok', e => e.message)); assert.notEqual(bad, 'ok');
        });
        await t('une phrase claire quand il est vide', async () => {
            await p.evaluate(() => { localStorage.removeItem('genealogie-desk-countdown'); localStorage.removeItem('genealogie-colis'); });
            const html = await p.evaluate(async () => { const E = window.LCNDA_EXT.dashboard, out = {};
                for (const [k, cfg] of [['wn_rebours', {}], ['wn_pres', {}], ['wn_souvenir', {kinds: ['video']}]]) {
                    const ws = document.getElementById('workspace'); ws.innerHTML = `<div class="card-grid dashboard-grid">${E[k].render('01', {id: 'x-' + k, type: k, limit: 6, config: cfg}, 'span-6')}</div>`;
                    for (let i = 0; i < 60 && ws.querySelector('.ui-skeleton'); i++) await new Promise(r => setTimeout(r, 100));
                    out[k] = ws.innerText; }
                return out; });
            assert.match(html.wn_rebours, /Aucune date réglée/); assert.match(html.wn_pres, /Choisis un lieu/); assert.match(html.wn_souvenir, /Aucun son, aucune vidéo/);
        });
        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); const bad = [];
            await p.evaluate(day => localStorage.setItem('genealogie-desk-countdown', JSON.stringify({label: 'Archives de Tulle', date: day})), inDays(9));
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                await addAll();
                const o = await p.evaluate(() => { const w = document.documentElement.clientWidth, out = [];
                    if (document.documentElement.scrollWidth > w + 1) out.push(`page ${document.documentElement.scrollWidth} > ${w}`);
                    document.querySelectorAll('#workspace .wn-w *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1) out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); });
                    return out.slice(0, 4); });
                if (o.length) bad.push(`${theme} : ${o.join(', ')}`);
                if (theme === 'dark') { const bg = await p.$eval('#workspace .wn-reb', el => getComputedStyle(el).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'fond sombre'); }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepEqual(bad, []);
        });
        await t('consultation : ni vivante ni confidentielle, ni cousinade ni colis', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.widgetsNouveaux && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                await addAll().catch(() => null); // en consultation, le tableau de bord se lit (rien n'y est ajouté par l'écran)
                const out = await p.evaluate(async types => { const E = window.LCNDA_EXT.dashboard, res = {};
                    for (const k of types) { const ws = document.getElementById('workspace'); ws.innerHTML = `<div class="card-grid dashboard-grid">${E[k].render('01', {id: 'k-' + k, type: k, limit: 20, config: k === 'wn_pres' ? {place: 1, km: 20} : {}}, 'span-6')}</div>`;
                        for (let i = 0; i < 80 && ws.querySelector('.ui-skeleton'); i++) await new Promise(r => setTimeout(r, 100)); res[k] = ws.innerText; }
                    return res; }, TYPES);
                for (const k of TYPES) assert.doesNotMatch(out[k], /Léa|Hortense|VALOMBRE/, k);
                assert.match(out.wn_cousinade, /Pas en consultation/); assert.match(out.wn_colis, /Pas en consultation/); assert.doesNotMatch(out.wn_journal, /Noter/);
                assert.deepEqual((await api('cousinade')).items, []);
                const seen = new Set(); for (let s = 1; s <= 30; s++) seen.add((await api('souvenir', {kinds: 'audio', seed: s})).media?.id);
                assert.ok(!seen.has(101) && !seen.has(102), [...seen].join(','));
                const near = await api('pres', {place_id: 1, km: 20}); assert.doesNotMatch(near.items.map(i => i.t).join(' '), /Léa|Hortense/);
                p.off('request', on); assert.deepEqual(posted, []);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
            }
        });
        await t('GET n’écrit rien : aucune table créée par une lecture', async () => {
            const before = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
            for (const w of ['nom', 'pres', 'souvenir', 'budget', 'cousinade', 'livre']) await api(w, {place_id: 1, km: 20});
            const after = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
            assert.equal(after, before);
        });
        await t('aucune erreur, aucune requête au-dehors', async () => {
            assert.deepEqual(errors, []); assert.deepEqual(outside, []);
        });
    } catch (e) { fails++; console.log('✗ préparation\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); }
    finally { await B.stop(); }
    console.log(`\n${count} essais réussis, ${fails} en échec`);
    process.exit(fails ? 1 : 0);
})();
