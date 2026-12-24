#!/usr/bin/env node
/* 🔗 « Lien web / vidéo » dans les 🧺 Paniers (maquette validée docs/design/paniers-videos-liens.html ; assets/js/app-paniers-liens.js,
 * app-paniers-liens-core.js, lib/paniers.php : pn_web_clean, pn_web_edit, pn_oembed, pn_person_web). Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  logique (node) : plateformes (YouTube + t=, PeerTube toute instance, Vimeo, Dailymotion, INA, Gallica, archives, autre site), javascript: / data:
 *    refusés, le moment, l'adresse au bon moment, les champs (5 intégrés jamais supprimés), l'export sans formule ;
 *  écran : « ＋ Coller un lien » (plateforme et moment reconnus, titre, Lier à une personne) ; ↶ Annuler ; PeerTube ; javascript: refusé (écran
 *    et serveur) ; ✎ modifier les moments (↶) ; un champ à soi (Réglages → il est dans le formulaire, sur la carte, dans l'export) ; ▶ Regarder
 *    à la suite (de vrais liens, Vu ✓, Suivant, aucune fenêtre ouverte toute seule) ; « Ce qui le concerne » ; 🔎 le titre seulement après
 *    un clic (aucune requête vers une plateforme avant) ; consultation refusée ; 390 px sombre, rien de collé ; aucune erreur.
 *   node tests/test-paniers-liens.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
const {detect} = require('./test-rien-de-colle.js');
const L = require('../assets/js/app-paniers-liens-core.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 10).join('\n  ')); } };

async function unit() {
    await t('YouTube avec t= : plateforme et moment reconnus, sans réseau ; l’adresse sans le moment', async () => {
        const d = L.detect('https://www.youtube.com/watch?v=VALOMBRE62&t=192');
        assert.deepStrictEqual([d.ok, d.platform, d.sec, d.video], [true, 'youtube', 192, true]);
        assert.strictEqual(L.detect('https://youtu.be/VALOMBRE62?t=3m12s').sec, 192);
        assert.strictEqual(L.detect('https://m.youtube.com/watch?v=x#t=1m5s').sec, 65);
        assert.strictEqual(L.stripMoment('https://www.youtube.com/watch?v=VALOMBRE62&t=192'), 'https://www.youtube.com/watch?v=VALOMBRE62');
        assert.strictEqual(L.fmtTime(192), '03:12'); assert.strictEqual(L.fmtTime(3730), '1:02:10');
        assert.strictEqual(L.parseTime('07:40'), 460); assert.strictEqual(L.parseTime('1:02:10'), 3730); assert.strictEqual(L.parseTime('ab'), null);
    });
    await t('PeerTube (toute instance, /w/ ou /videos/watch/), Vimeo, Dailymotion, INA, Gallica, archives, un autre site', async () => {
        assert.strictEqual(L.detect('https://tube.valombre.example/w/9kL2xAb?start=75').platform, 'peertube');
        assert.strictEqual(L.detect('https://tube.valombre.example/w/9kL2xAb?start=75').sec, 75);
        assert.strictEqual(L.detect('https://video.mazaud.example.org/videos/watch/5a1b-22cd#t=1m').platform, 'peertube');
        assert.strictEqual(L.detect('https://vimeo.com/123456#t=90s').platform, 'vimeo');
        assert.strictEqual(L.detect('https://www.dailymotion.com/video/x8abc').platform, 'dailymotion');
        assert.strictEqual(L.detect('https://www.ina.fr/ina-eclaire-actu/video/xyz').platform, 'ina');
        assert.strictEqual(L.detect('https://gallica.bnf.fr/ark:/12148/btv1b').platform, 'gallica');
        assert.strictEqual(L.detect('https://archives.valombre.example/cadastre/B').platform, 'archives');
        assert.strictEqual(L.detect('https://www.lacombe-famille.example/page').platform, 'web');
    });
    await t('javascript:, data:, file:, ftp: refusés', async () => {
        for (const u of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', ' data:text/html,<b>x</b>', 'file:///etc/passwd', 'ftp://x.example/a', 'https://a.example/<script>']) assert.strictEqual(L.detect(u).ok, false, u);
        assert.strictEqual(L.urlAt('javascript:alert(1)', 5), '');
    });
    await t('les moments ouvrent la bonne adresse (chaque plateforme)', async () => {
        assert.strictEqual(L.urlAt('https://www.youtube.com/watch?v=V', 192), 'https://www.youtube.com/watch?v=V&t=192s');
        assert.strictEqual(L.urlAt('https://youtu.be/V?t=10', 460), 'https://youtu.be/V?t=460s');
        assert.strictEqual(L.urlAt('https://vimeo.com/1', 90), 'https://vimeo.com/1#t=90s');
        assert.strictEqual(L.urlAt('https://www.dailymotion.com/video/x1', 5), 'https://www.dailymotion.com/video/x1?start=5');
        assert.strictEqual(L.urlAt('https://tube.valombre.example/w/abc', 75), 'https://tube.valombre.example/w/abc?start=75');
        assert.strictEqual(L.urlAt('https://www.ina.fr/v/1', 7), 'https://www.ina.fr/v/1#t=7');
    });
    await t('champs : les 5 intégrés jamais supprimés (cachés, rangés) ; les siens (30 au plus) ; l’export sans formule', async () => {
        const f = L.normFields([{key: 'links', on: false}, {label: 'Chaîne', type: 'text'}, {label: 'Qualité', type: 'select', choices: 'bonne\nmoyenne'}, {key: 'url', on: false}]);
        assert.deepStrictEqual(f.filter(x => x.builtin).map(x => x.key).sort(), ['basket', 'links', 'moments', 'title', 'url']);
        assert.strictEqual(f.find(x => x.key === 'links').on, false); assert.strictEqual(f.find(x => x.key === 'url').on, true, 'l’adresse se montre toujours');
        assert.deepStrictEqual(f.find(x => x.label === 'Qualité').choices, ['bonne', 'moyenne']);
        assert.strictEqual(L.normFields(Array.from({length: 50}, (_, i) => ({label: 'c' + i}))).filter(x => !x.builtin).length, 30);
        assert.strictEqual(L.formulaSafe('=HYPERLINK("x")'), '\'=HYPERLINK("x")'); assert.strictEqual(L.formulaSafe('@SUM(1)'), "'@SUM(1)"); assert.strictEqual(L.formulaSafe('-12'), '-12');
        const cols = L.exportCols([{kind: 'web', data: {platform: 'youtube', moments: [{s: 192, t: 'la place'}], fields: {c_chaine: 'Archives VALOMBRE'}}}], f);
        assert.deepStrictEqual(cols.head, ['Plateforme', 'Moments', 'Chaîne']);
        assert.deepStrictEqual(cols.row({kind: 'web', data: {platform: 'youtube', moments: [{s: 192, t: 'la place'}], fields: {c_chaine: 'Archives VALOMBRE'}}}), ['YouTube', '03:12 la place', 'Archives VALOMBRE']);
    });
}

function php(B, code) {
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const bin = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(bin, [...phpRuntimeArgs(bin), '-r', `require 'lib/paths.php'; $pdo = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); ${code}`], {cwd: path.join(__dirname, '..'), encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp}});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    return r.stdout;
}

(async () => {
    await unit();
    const B = await start();
    const p = B.page;
    // 📡 toute requête qui sort de l'app (une plateforme, une vignette…) ; et chaque demande de titre (pn_oembed) envoyée au serveur
    const outside = [], oembedPosts = [], popups = [];
    p.on('request', r => { const u = r.url(); if (!/^https?:\/\/127\.0\.0\.1[:/]/.test(u) && !/^(data|blob|about):/.test(u)) outside.push(u); if (/action=cx_write/.test(u) && /pn_oembed/.test(r.postData() || '')) oembedPosts.push(u); });
    p.on('popup', w => popups.push(w.url()));
    const cx = (op, body = {}) => p.evaluate(([o, b]) => window.LCNDA_APP.api('cx_write', {}, {method: 'POST', body: {op: o, ...b}}).then(r => r?.result ?? r), [op, body]);
    const itemsOf = async id => (await B.api('cx_basket', {basket_id: id})).items;
    const dlg = '.pl-dlg[open]';
    const closeAll = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); });
    const clickUndo = async () => { const u = p.locator('.toast button', {hasText: '↶'}).last(); await u.waitFor({timeout: 10000}); await u.click(); await sleep(1200); };
    const openBasket = async id => { await closeAll(); await B.go('paniers'); await p.waitForSelector('[data-pn] [data-pn-tree] .pn-tr', {timeout: 20000});
        await p.evaluate(x => { window.LCNDA_EXT.paniers._st.sel = {t: 'b', id: x}; return window.LCNDA_EXT.paniers.refresh(); }, id); await p.waitForSelector('[data-pn-a="link-add"]', {timeout: 10000}); };
    const openAdd = async () => { await p.click('[data-pn-main] [data-pn-a="link-add"]'); await p.waitForSelector(`${dlg} [data-pl-url]`); };
    try {
        let lacombe = Number(php(B, `echo (int) $pdo->query("SELECT id FROM persons WHERE last_name='LACOMBE' AND first_name='Jean' ORDER BY id LIMIT 1")->fetchColumn() ?: (int) $pdo->query("SELECT id FROM persons WHERE last_name='LACOMBE' ORDER BY id LIMIT 1")->fetchColumn();`));
        assert.ok(lacombe > 0, 'une personne LACOMBE dans la base d’essai');
        // l'onglet Paniers allumé (caché au départ), un dossier « Vidéos » et le panier « La vallée autrefois »
        await p.evaluate(() => localStorage.setItem('genealogie-menu-paniers', '1'));
        const f = await cx('folder_new', {name: 'Vidéos', basket_name: 'La vallée autrefois'}); const vallee = f.basket_id;
        const later = (await cx('basket_new', {name: 'À regarder plus tard', folder_id: f.id})).id;
        let yt;

        await t('« ＋ Coller un lien » : YouTube et 03:12 reconnus depuis l’adresse, titre, Lier à Jean LACOMBE, panier en cours ; carte ↗ noopener ; ↶ Annuler', async () => {
            await openBasket(vallee); await openAdd();
            assert.strictEqual(await p.$eval(`${dlg} [data-pl-basket]`, s => Number(s.value)), vallee, 'le panier en cours par défaut');
            await p.fill(`${dlg} [data-pl-url]`, 'https://www.youtube.com/watch?v=VALOMBRE62&t=192');
            await p.waitForFunction(d => /YouTube reconnu/.test(document.querySelector(`${d} [data-pl-found]`)?.textContent || ''), dlg);
            assert.match(await p.textContent(`${dlg} [data-pl-found]`), /moment\s*03:12\s*repris de l’adresse/);
            assert.strictEqual(await p.$eval(`${dlg} [data-pl-m] [data-pl-ms]`, i => i.value), '03:12', 'une ligne de moment à 03:12');
            await p.fill(`${dlg} [data-pl-m] [data-pl-mx]`, 'on voit la place de l’église');
            await p.fill(`${dlg} [data-pl-title]`, 'La foire aux bestiaux de Valombre, 1962');
            await p.click(`${dlg} [data-pl-links] .pk-input`); await p.keyboard.type('LACOMBE'); await p.waitForSelector('.pk-row', {timeout: 10000}); await p.locator('.pk-row').first().click(); await sleep(300);
            await p.click(`${dlg} [data-pl-st="chercher"]`);
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000});
            await sleep(800);
            const its = (await itemsOf(vallee)).filter(x => x.kind === 'web'); assert.strictEqual(its.length, 1); yt = its[0];
            assert.strictEqual(yt.title, 'La foire aux bestiaux de Valombre, 1962');
            assert.strictEqual(yt.value, 'https://www.youtube.com/watch?v=VALOMBRE62', 'l’adresse rangée sans son moment');
            assert.strictEqual(yt.data.platform, 'youtube'); assert.deepStrictEqual(yt.data.moments, [{s: 192, t: 'on voit la place de l’église'}]);
            assert.strictEqual(yt.status, 'chercher', 'le statut choisi');
            assert.ok((yt.data.links || []).some(l => l.type === 'person' && l.id > 0 && /LACOMBE/.test(l.label)), JSON.stringify(yt.data.links));
            lacombe = yt.data.links.find(l => l.type === 'person').id; // la personne LACOMBE vraiment choisie dans la liste
            const a = await p.$eval(`[data-pn-i="${yt.id}"] .pl-t a`, x => ({href: x.getAttribute('href'), target: x.target, rel: x.rel}));
            assert.deepStrictEqual(a, {href: 'https://www.youtube.com/watch?v=VALOMBRE62', target: '_blank', rel: 'noopener noreferrer'});
            const m = await p.$eval(`[data-pn-i="${yt.id}"] .pl-mom a`, x => ({href: x.getAttribute('href'), rel: x.rel, txt: x.textContent}));
            assert.deepStrictEqual(m, {href: 'https://www.youtube.com/watch?v=VALOMBRE62&t=192s', rel: 'noopener noreferrer', txt: '03:12 ↗'}, 'le moment ouvre la vidéo à 03:12');
            assert.match(await p.textContent(`[data-pn-i="${yt.id}"]`), /YouTube.*on voit la place.*👤.*LACOMBE.*À voir/s);
            await clickUndo();
            assert.strictEqual((await itemsOf(vallee)).filter(x => x.kind === 'web').length, 0, '↶ : le lien est retiré');
            const r = await cx('basket_add', {basket_id: vallee, items: [{kind: 'web', title: yt.title, value: yt.value, data: yt.data}]}); yt = (await itemsOf(vallee)).find(x => x.id === r.ids[0]);
        });

        await t('PeerTube (une instance quelconque) : reconnu, moment 01:15 ; le moment ouvre ?start=75', async () => {
            await openBasket(vallee); await openAdd();
            await p.fill(`${dlg} [data-pl-url]`, 'https://tube.valombre.example/w/9kL2xAb?start=75');
            await p.waitForFunction(d => /PeerTube reconnu/.test(document.querySelector(`${d} [data-pl-found]`)?.textContent || ''), dlg);
            await p.fill(`${dlg} [data-pl-title]`, 'Les moissons à la main');
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(800);
            const pt = (await itemsOf(vallee)).find(x => x.title === 'Les moissons à la main');
            assert.strictEqual(pt.data.platform, 'peertube'); assert.deepStrictEqual(pt.data.moments.map(x => x.s), [75]);
            assert.strictEqual(await p.$eval(`[data-pn-i="${pt.id}"] .pl-mom a`, x => x.getAttribute('href')), 'https://tube.valombre.example/w/9kL2xAb?start=75');
        });

        await t('javascript: refusé : à l’écran (la fenêtre reste ouverte, rien d’ajouté) et par le serveur (ajout, modification, restauration)', async () => {
            const before = (await itemsOf(vallee)).length;
            await openBasket(vallee); await openAdd();
            await p.fill(`${dlg} [data-pl-url]`, 'javascript:alert(document.cookie)');
            await p.waitForSelector(`${dlg} [data-pl-found].is-bad`); assert.match(await p.textContent(`${dlg} [data-pl-found]`), /Adresse refusée/);
            await p.fill(`${dlg} [data-pl-title]`, 'Piège');
            await p.click(`${dlg} .modal-actions [type=submit]`); await sleep(800);
            assert.ok(await p.$(dlg), 'la fenêtre reste ouverte'); await closeAll();
            for (const u of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:x', 'file:///etc/passwd']) {
                const e = await cx('basket_add', {basket_id: vallee, items: [{kind: 'web', title: 'Piège', value: u, data: {url: u}}]}).then(() => '', x => x.message);
                assert.match(e, /Adresse refusée/, u);
            }
            const e2 = await cx('pn_web_edit', {id: yt.id, title: 'x', data: {url: 'javascript:alert(1)'}}).then(() => '', x => x.message); assert.match(e2, /Adresse refusée/);
            const e3 = await cx('basket_restore', {rows: [{basket_id: vallee, kind: 'web', title: 'x', value: 'javascript:1', data_json: '{"url":"javascript:1"}'}]}).then(() => '', x => x.message); assert.match(e3, /Adresse refusée/);
            const e4 = await cx('basket_add', {basket_id: vallee, items: [{kind: 'web', title: 'Trop', value: 'https://a.example/', data: {url: 'https://a.example/', fields: Object.fromEntries(Array.from({length: 45}, (_, i) => ['c_f' + i, 'x']))}}]}).then(() => '', x => x.message);
            assert.match(e4, /Trop de champs/);
            const big = await cx('basket_add', {basket_id: vallee, items: [{kind: 'web', title: 'Beaucoup', value: 'https://b.example/', data: {url: 'https://b.example/', moments: Array.from({length: 150}, (_, i) => ({s: i, t: '<img src=x onerror=alert(1)>' + i}))}}]});
            const bi = (await itemsOf(vallee)).find(x => x.id === big.ids[0]);
            assert.strictEqual(bi.data.moments.length, 100, '100 moments au plus'); assert.ok(!/</.test(JSON.stringify(bi.data.moments)), 'pas de balise dans un moment');
            await cx('basket_remove', {ids: big.ids});
            assert.strictEqual((await itemsOf(vallee)).length, before);
        });

        await t('✎ Modifier : ajouter « 07:40 le moulin LACOMBE », en retirer, ↶ Annuler ; le titre affiché est échappé', async () => {
            await openBasket(vallee);
            await p.click(`[data-pn-i="${yt.id}"] [data-pl-edit]`); await p.waitForSelector(`${dlg} [data-pl-url]`);
            assert.strictEqual(await p.$eval(`${dlg} [data-pl-url]`, i => i.value), 'https://www.youtube.com/watch?v=VALOMBRE62');
            await p.click(`${dlg} [data-pl-madd]`); await p.fill(`${dlg} [data-pl-m]:last-child [data-pl-ms]`, '07:40'); await p.fill(`${dlg} [data-pl-m]:last-child [data-pl-mx]`, 'le moulin LACOMBE');
            await p.fill(`${dlg} [data-pl-title]`, 'La foire <b>aux</b> bestiaux');
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(800);
            let it = (await itemsOf(vallee)).find(x => x.id === yt.id);
            assert.deepStrictEqual(it.data.moments.map(x => [x.s, x.t]), [[192, 'on voit la place de l’église'], [460, 'le moulin LACOMBE']]);
            assert.strictEqual(await p.$$eval(`[data-pn-i="${yt.id}"] .pl-mom a`, l => l.map(x => x.getAttribute('href')).join(' ')), 'https://www.youtube.com/watch?v=VALOMBRE62&t=192s https://www.youtube.com/watch?v=VALOMBRE62&t=460s');
            assert.strictEqual(await p.$$eval(`[data-pn-i="${yt.id}"] .pl-t b`, l => l.length), 0, 'le titre est du texte, pas du HTML');
            await clickUndo(); it = (await itemsOf(vallee)).find(x => x.id === yt.id);
            assert.deepStrictEqual(it.data.moments.map(x => x.s), [192], '↶ : un seul moment'); assert.strictEqual(it.title, 'La foire aux bestiaux de Valombre, 1962');
            // retirer un moment
            await openBasket(vallee); await p.click(`[data-pn-i="${yt.id}"] [data-pl-edit]`); await p.waitForSelector(`${dlg} [data-pl-m]`);
            await p.click(`${dlg} [data-pl-m] [data-pl-mdel]`); await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(800);
            assert.strictEqual(((await itemsOf(vallee)).find(x => x.id === yt.id).data.moments || []).length, 0, 'moment retiré');
            await clickUndo(); assert.deepStrictEqual((await itemsOf(vallee)).find(x => x.id === yt.id).data.moments.map(x => x.s), [192], '↶ : revenu');
            const log = (await B.api('cx_basket', {basket_id: vallee, log: 1})).log; assert.ok(log.some(l => /Lien modifié/.test(l.label)), 'dans l’historique');
        });

        await t('un champ à soi : ajouté dans Réglages → dans le formulaire, sur la carte, dans l’export (sans formule) ; renommer, ranger, cacher, ↶ ; les intégrés ne se suppriment pas', async () => {
            await B.go('maintenance', {maintenanceTab: 'connexions'}); await p.waitForSelector('.pl-settings [data-pl-fe]', {timeout: 15000});
            assert.strictEqual(await p.$$eval('.pl-settings [data-pl-fk]', l => l.length), 5, 'les 5 intégrés');
            assert.strictEqual(await p.$$eval('.pl-settings [data-pl-fk] [data-pl-fdel]', l => l.length), 0, 'aucun intégré ne se supprime');
            await p.fill('.pl-settings [data-pl-nlab]', 'Chaîne'); await p.click('.pl-settings [data-pl-nadd]'); await sleep(300);
            await p.fill('.pl-settings [data-pl-nlab]', 'Qualité'); await p.selectOption('.pl-settings [data-pl-ntype]', 'select'); await p.fill('.pl-settings [data-pl-nch]', 'bonne\nmoyenne'); await p.click('.pl-settings [data-pl-nadd]'); await sleep(300);
            let saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-paniers-liens')).fields);
            assert.deepStrictEqual(saved.filter(x => !x.builtin).map(x => [x.label, x.type]), [['Chaîne', 'text'], ['Qualité', 'select']]);
            // renommer, ranger (↑), cacher puis ↶
            await p.fill('.pl-settings [data-pl-fk="c_qualite"] [data-pl-flab]', 'Qualité de l’image'); await p.press('.pl-settings [data-pl-fk="c_qualite"] [data-pl-flab]', 'Tab'); await sleep(300);
            await p.click('.pl-settings [data-pl-fk="c_qualite"] [data-pl-fup]'); await sleep(300);
            saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-paniers-liens')).fields);
            assert.deepStrictEqual(saved.filter(x => !x.builtin).map(x => x.label), ['Qualité de l’image', 'Chaîne'], 'renommé et monté');
            await p.uncheck('.pl-settings [data-pl-fk="links"] [data-pl-fon]'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-paniers-liens')).fields.find(x => x.key === 'links').on), false);
            await clickUndo(); assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-paniers-liens')).fields.find(x => x.key === 'links').on), true, '↶ : remontré');
            // retirer puis ↶
            await p.click('.pl-settings [data-pl-fk="c_qualite"] [data-pl-fdel]'); await sleep(300);
            assert.ok(!(await p.$('.pl-settings [data-pl-fk="c_qualite"]'))); await clickUndo(); assert.ok(await p.$('.pl-settings [data-pl-fk="c_qualite"]'), '↶ : revenu');
            // dans le formulaire
            await openBasket(vallee); await p.click(`[data-pn-i="${yt.id}"] [data-pl-edit]`); await p.waitForSelector(`${dlg} [data-pl-cf="c_chaine"]`);
            await p.fill(`${dlg} [data-pl-cf="c_chaine"] input`, '=HYPERLINK("http://evil.example","VALOMBRE")');
            await p.selectOption(`${dlg} [data-pl-cf="c_qualite"] select`, 'bonne');
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(800);
            const it = (await itemsOf(vallee)).find(x => x.id === yt.id);
            assert.deepStrictEqual(it.data.fields, {c_chaine: '=HYPERLINK("http://evil.example","VALOMBRE")', c_qualite: 'bonne'});
            assert.match(await p.textContent(`[data-pn-i="${yt.id}"] .pl-flds`), /Qualité de l’image\s*bonne.*Chaîne\s*=HYPERLINK/s);
            // dans l'export (tableur, PDF : les mêmes lignes)
            const m = await p.evaluate(id => window.LCNDA_EXT.paniers.matrix(id), vallee);
            const H = m[0]; ['Plateforme', 'Moments', 'Lien', 'Chaîne', 'Qualité de l’image'].forEach(h => assert.ok(H.includes(h), h + ' : ' + JSON.stringify(H)));
            const row = m.find(r => r[0] === 'La foire aux bestiaux de Valombre, 1962');
            assert.strictEqual(row[H.indexOf('Plateforme')], 'YouTube'); assert.strictEqual(row[H.indexOf('Lien')], 'https://www.youtube.com/watch?v=VALOMBRE62');
            assert.strictEqual(row[H.indexOf('Moments')], '03:12 on voit la place de l’église');
            assert.strictEqual(row[H.indexOf('Chaîne')], '\'=HYPERLINK("http://evil.example","VALOMBRE")', 'pas de formule dans le tableur');
        });

        await t('le champ « Lier à » caché : il n’est plus dans la fenêtre, mais les personnes liées restent ; ⚙️ Champs… depuis la fenêtre', async () => {
            await openBasket(vallee); await p.click(`[data-pn-i="${yt.id}"] [data-pl-edit]`); await p.waitForSelector(`${dlg} [data-pl-url]`);
            await p.click(`${dlg} .pl-adv > summary`); await p.click(`${dlg} [data-pl-fields]`); await p.waitForSelector('.pl-dlg[open] [data-pl-fe] [data-pl-fk="links"]');
            await p.locator('.pl-dlg[open] [data-pl-fk="links"] [data-pl-fon]').last().uncheck(); await sleep(400);
            await p.evaluate(() => { const ds = [...document.querySelectorAll('.pl-dlg[open]')]; ds[ds.length - 1].close(); }); await sleep(300);
            assert.ok(!(await p.$(`${dlg} [data-pl-links]`)), 'le champ caché a quitté la fenêtre ouverte');
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(800);
            assert.ok(((await itemsOf(vallee)).find(x => x.id === yt.id).data.links || []).length >= 1, 'les liens gardés');
            await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('genealogie-paniers-liens')); s.fields.find(x => x.key === 'links').on = true; localStorage.setItem('genealogie-paniers-liens', JSON.stringify(s)); });
        });

        await t('▶ Regarder à la suite : de vrais liens ↗ un par un, « Vu ✓ » (statut gardé, ↶), « Suivant » ; aucune fenêtre ouverte toute seule', async () => {
            await p.evaluate(() => { window.__opens = 0; const o = window.open; window.open = (...a) => { window.__opens++; return null; }; window.__o = o; });
            await openBasket(vallee); await p.click('[data-pn-main] [data-pn-a="link-watch"]'); await p.waitForSelector(`${dlg} [data-pl-watch] .pl-wopen`);
            assert.match(await p.textContent(`${dlg} .pl-wpos`), /1 sur 2/);
            const a = await p.$eval(`${dlg} .pl-wopen`, x => ({href: x.getAttribute('href'), target: x.target, rel: x.rel, tag: x.tagName}));
            assert.deepStrictEqual(a, {href: 'https://www.youtube.com/watch?v=VALOMBRE62', target: '_blank', rel: 'noopener noreferrer', tag: 'A'});
            await p.click(`${dlg} [data-pl-wseen]`); await p.waitForFunction(d => /2 sur 2/.test(document.querySelector(`${d} .pl-wpos`)?.textContent || ''), dlg);
            assert.match((await itemsOf(vallee)).find(x => x.id === yt.id).data.seen || '', /^\d{4}-\d{2}-\d{2}$/, 'vu, gardé');
            assert.match(await p.textContent(`${dlg} [data-pl-watch] .pl-wcur`), /Les moissons/);
            await p.click(`${dlg} [data-pl-wnext]`); assert.match(await p.textContent(`${dlg} [data-pl-watch]`), /Fini/);
            assert.strictEqual(await p.evaluate(() => window.__opens), 0, 'window.open jamais appelé'); assert.deepStrictEqual(popups, []);
            await closeAll(); await sleep(300);
            assert.match(await p.textContent(`[data-pn-i="${yt.id}"]`), /Vu ✓/);
            await clickUndo(); assert.ok(!(await itemsOf(vallee)).find(x => x.id === yt.id).data.seen, '↶ : plus « vu »');
            await p.evaluate(() => { window.open = window.__o; });
        });

        await t('👤 « Ce qui le concerne » : la fiche de Jean LACOMBE montre le lien ; GET n’écrit rien', async () => {
            const r = await B.api('pn_person_web', {person_id: lacombe});
            assert.deepStrictEqual(r.items.map(x => x.title), ['La foire aux bestiaux de Valombre, 1962']);
            const html = await p.evaluate(async pid => { const d = window.LCNDA_EXT.dataSources.find(x => x.id === 'pn_liens'); const host = document.createElement('div'); const ok = await d.run({person: {id: pid}}, host); return ok ? host.innerHTML : ''; }, lacombe);
            assert.match(html, /La foire aux bestiaux/); assert.match(html, /rel="noopener noreferrer"/); assert.match(html, /t=192s/);
            assert.deepStrictEqual((await B.api('pn_person_web', {person_id: 999999})).items, []);
            const n0 = php(B, `echo $pdo->query('SELECT count(*) FROM cx_basket_items')->fetchColumn() . '|' . $pdo->query('SELECT count(*) FROM cx_baskets')->fetchColumn();`);
            await B.api('pn_person_web', {person_id: lacombe});
            assert.strictEqual(php(B, `echo $pdo->query('SELECT count(*) FROM cx_basket_items')->fetchColumn() . '|' . $pdo->query('SELECT count(*) FROM cx_baskets')->fetchColumn();`), n0);
        });

        await t('🔎 le titre sur la plateforme : aucune requête avant le clic ; après le clic, le titre (service officiel) ; un site non pris : message honnête, formulaire utilisable', async () => {
            fs.writeFileSync(path.join(B.tmp, 'net', 'oembed.json'), JSON.stringify({title: 'Valombre : la fête des moissons, 1958', author_name: 'Archives VALOMBRE', provider_name: 'YouTube'}));
            await openBasket(later); await openAdd();
            await p.fill(`${dlg} [data-pl-url]`, 'https://www.youtube.com/watch?v=MOISSONS58'); await sleep(500);
            assert.strictEqual(oembedPosts.length, 0, 'rien demandé avant le clic');
            if (!(await p.$eval(`${dlg} .pl-adv`, d => d.open))) await p.click(`${dlg} .pl-adv > summary`); // la fenêtre se souvient si « Réglages avancés » était ouvert
            await p.click(`${dlg} [data-pl-oembed]`);
            await p.waitForFunction(d => /Titre trouvé/.test(document.querySelector(`${d} [data-pl-omsg]`)?.textContent || ''), dlg, {timeout: 10000});
            assert.strictEqual(await p.$eval(`${dlg} [data-pl-title]`, i => i.value), 'Valombre : la fête des moissons, 1958'); assert.strictEqual(oembedPosts.length, 1);
            await p.fill(`${dlg} [data-pl-url]`, 'https://gallica.bnf.fr/ark:/12148/btv1bVALOMBRE'); await p.click(`${dlg} [data-pl-oembed]`);
            await p.waitForSelector(`${dlg} [data-pl-omsg].is-bad`); assert.match(await p.textContent(`${dlg} [data-pl-omsg]`), /Pas de recherche de titre pour ce site.*le formulaire reste utilisable/s);
            await p.fill(`${dlg} [data-pl-title]`, 'Plan cadastral napoléonien, section B');
            await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 10000}); await sleep(600);
            assert.ok((await itemsOf(later)).some(x => x.title === 'Plan cadastral napoléonien, section B' && x.data.platform === 'gallica'));
            const plat = outside.filter(u => /youtube|youtu\.be|vimeo|dailymotion|valombre\.example|gallica|ina\.fr|ytimg|googlevideo/.test(u));
            assert.deepStrictEqual(plat, [], 'aucune requête du navigateur vers une plateforme (ni lecteur, ni vignette)');
            assert.strictEqual(await p.$$eval('iframe, video, img', l => l.filter(e => e.closest('[data-pn], .pl-dlg') || /youtube|youtu\.be|ytimg|vimeo|dailymotion|peertube|valombre\.example/.test(e.getAttribute('src') || '')).length), 0, 'aucun lecteur intégré, aucune vignette (l’iframe vide #lightbox-pdf de l’appli n’en est pas un)');
        });

        await t('🔒 consultation : ajouter, modifier, demander le titre refusés par le serveur ; ▶ et les liens restent', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.strictEqual(kin, true, String(kin));
            try {
                const e1 = await cx('basket_add', {basket_id: vallee, items: [{kind: 'web', title: 'x', value: 'https://a.example/', data: {url: 'https://a.example/'}}]}).then(() => '', x => x.message);
                const e2 = await cx('pn_web_edit', {id: yt.id, title: 'x', data: {url: 'https://a.example/'}}).then(() => '', x => x.message);
                const e3 = await cx('pn_oembed', {url: 'https://www.youtube.com/watch?v=x'}).then(() => '', x => x.message);
                [e1, e2, e3].forEach(e => assert.match(e, /consultation/i, e));
                assert.strictEqual((await B.api('pn_person_web', {person_id: lacombe})).items.length, 1, 'lire reste possible');
            } finally { await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); }
            const it = (await itemsOf(vallee)).find(x => x.id === yt.id); assert.strictEqual(it.title, 'La foire aux bestiaux de Valombre, 1962');
        });

        await t('390 px, sombre : le panier et la fenêtre « Coller un lien » sans rien de collé ni qui déborde', async () => {
            const page2 = await B.ctx.newPage();
            const errs2 = []; page2.on('pageerror', e => errs2.push(e.message));
            await page2.setViewportSize({width: 390, height: 860});
            await page2.addInitScript(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); });
            await page2.goto(B.base + '#paniers'); await page2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.paniers && window.LCNDA_EXT?.paniersLiens, null, {timeout: 60000});
            await page2.evaluate(() => { window.LCNDA_APP.applyDesign?.(); window.LCNDA_APP.setModule('paniers'); }); await page2.waitForSelector('[data-pn]', {timeout: 20000});
            await page2.evaluate(id => { window.LCNDA_EXT.paniers._st.sel = {t: 'b', id}; return window.LCNDA_EXT.paniers.refresh(); }, vallee); await page2.waitForSelector('[data-pn] .pl-t', {timeout: 10000}); await sleep(600);
            assert.strictEqual(await page2.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
            const noSide = async sel => assert.ok(await page2.evaluate(s => document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll(s)].every(e => e.getBoundingClientRect().right <= window.innerWidth + 1 || !e.getClientRects().length || e.closest('.pn-tree')), sel), `${sel} : rien ne dépasse à droite`);
            const scan = async (root, what) => { const f = await page2.evaluate(detect, {root, min: 4}); assert.deepStrictEqual(f.map(x => `${what} : ${x.bad.map(b => `${b.kind} ${b.side} ${b.gap}px`).join(', ')} — ${x.kind} « ${x.label} » dans ${x.box}`), []); };
            await scan('[data-pn-main]', 'le panier'); await noSide('[data-pn-main] *');
            await page2.click('[data-pn-main] [data-pn-a="link-add"]'); await page2.waitForSelector('.pl-dlg[open] [data-pl-url]');
            await page2.fill('.pl-dlg[open] [data-pl-url]', 'https://www.youtube.com/watch?v=UNETRESLONGUEADRESSEQUINEDOITPASDEBORDER&t=192'); await page2.click('.pl-dlg[open] .pl-adv > summary'); await sleep(400);
            await scan('.pl-dlg[open]', 'Coller un lien'); await noSide('.pl-dlg[open] *');
            await page2.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await page2.click('[data-pn-main] [data-pn-a="link-watch"]'); await page2.waitForSelector('.pl-dlg[open] .pl-wopen'); await sleep(300);
            await scan('.pl-dlg[open]', 'Regarder à la suite'); await noSide('.pl-dlg[open] *');
            assert.deepStrictEqual(errs2, []); await page2.close();
        });

        await t('aucune erreur dans la page', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
