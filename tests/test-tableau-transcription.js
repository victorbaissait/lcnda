#!/usr/bin/env node
/* 🧩 Tableaux + 📜 Atelier de transcription, plusieurs médias, images lourdes (assets/js/heritage-board-tx.js, heritage-boards.js, lib/boards.php) :
 *  a) ＋ Ajouter → « 📜 Des lignes d'un acte transcrit » : la fenêtre liste les lignes de l'acte (une ligne sans zone signalée) ;
 *     « ✂ Une ligne » → une bande découpée dans l'image par ligne cochée (copie à la taille de la bande), son texte dessous ;
 *     « 🖼 L'image complète + un extrait » → l'image entière, les zones des lignes cochées surlignées et numérotées, le texte à côté
 *     (montré ou non depuis le panneau de droite, ↶) ; 📜 ouvre l'acte dans l'Atelier ; enregistré et relu (le serveur trie) ;
 *     dans l'Atelier : Fichier → « 🧩 Mettre des lignes dans un tableau… » (les lignes choisies dans le texte cochées d'avance) →
 *     📍 Mettre dans… → le tableau ouvert ; clic droit sur une zone de l'image → la même entrée ; mode consultation : rien.
 *  b) ＋ Ajouter → 🖼 « Choisir des médias… » : la fenêtre des médias à cases à cocher ; plusieurs images posées en grille,
 *     chacune ENTIÈRE à sa vraie forme (jamais l'aperçu rogné) ; un seul ↶ les retire.
 *  c) une image de 6000 × 4000 (JPEG lourd fabriqué ici) : à l'écran une copie ≤ 2048 px (entière) ; en la glissant, rien n'est
 *     redessiné (transform, une image par écran, le panneau de droite gardé) ; temps mesurés et affichés.
 * Base : tests/prendre-depuis-seed.js (noms fictifs MAZAUD, LACOMBE, DURAND).   node tests/test-tableau-transcription.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    /* ═════ Node : les fichiers ═════ */
    const js = f => fs.readFileSync(path.join(root, f), 'utf8');
    await t('fichiers : script chargé (?v=), type « txcrop » trié par le serveur, textes traduits dans les 7 langues', () => {
        const idx = js('index.php');
        assert.match(idx, /heritage-board-tx\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-boards.js?v=') < idx.indexOf('heritage-board-tx.js?v='));
        assert.match(js('lib/boards.php'), /'compare', 'txcrop'\]/);
        const X = require('../scripts/i18n-extract.js'), miss = [];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = X.loadDict(l); let m; const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g, src = js('assets/js/heritage-board-tx.js'); while ((m = rx.exec(src))) if (d[m[1].replace(/\\'/g, "'")] == null) miss.push(`${l} ${m[1]}`); }
        assert.deepStrictEqual(miss, []);
        assert.ok(fs.existsSync(path.join(root, 'assets/i18n/src/tableaux-plus.tsv')));
    });

    const B = await start();
    const p = B.page;
    const post = (x, body) => p.evaluate(([y, b]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: b}).then(r => r?.result ?? r), [x, body]);
    const cur = () => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.boardsInternals.current.items)));
    const C = (fn, arg) => p.evaluate(([f, a]) => new Function('c', 'a', `return (${f})(c, a)`)(window.LCNDA_EXT.boardsInternals.current, a), [String(fn), arg]);
    const clean = () => p.evaluate(() => { document.querySelectorAll('.ui-actmenu, .h-bd-pop').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.toast').forEach(x => x.remove()); });
    const undo = async () => { await p.click('.h-board [data-bd-undo]'); await sleep(400); };
    const addMenu = async () => { await clean(); await p.click('.h-board [data-bd-add]'); await p.waitForSelector('dialog[open] .h-bd-add'); };
    const php = (() => { const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js'); const bin = findPhp([devBundledPhp()]) || 'php'; return sql => { const r = spawnSync(bin, [...phpRuntimeArgs(bin), '-r', `$p=new PDO('sqlite:'.getenv('DBF'));$p->exec(getenv('SQL'));echo $p->lastInsertId();`], {env: {...process.env, DBF: path.join(B.tmp, 'genealogy.sqlite'), SQL: sql}, encoding: 'utf8'}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return Number(r.stdout); }; })();
    /** une image fabriquée dans la page (canevas) → un fichier des médias + sa ligne dans la base */
    const makeImage = async (name, title, w, h, kind) => {
        const b64 = await p.evaluate(async ([w, h, kind]) => {
            const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
            if (kind === 'heavy') { // un scan lourd : dégradé + grain (le JPEG ne se compresse presque pas)
                const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c9a46b'); g.addColorStop(1, '#2a4d7a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
                const id = x.getImageData(0, 0, w, h), d = id.data; let s = 7; for (let i = 0; i < d.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const n = (s >> 16) % 60 - 30; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(id, 0, 0);
            } else if (kind === 'act') { // un acte : 3 lignes d'écriture sur papier
                x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, w, h); x.fillStyle = '#3b2f20'; x.font = '64px serif';
                ['L’an mil sept cent quatre-vingt-dix, le vingt-trois mars,', 'a été baptisé Jean MAZAUD, fils de Pierre MAZAUD', 'et de Marie LACOMBE, son épouse ;'].forEach((l, i) => x.fillText(l, 110, 190 + i * 150));
            } else { x.fillStyle = '#8fb3d9'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d3557'; x.fillRect(w * .2, h * .1, w * .6, h * .8); }
            const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', kind === 'heavy' ? .95 : .85));
            return await new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
        }, [w, h, kind]);
        const buf = Buffer.from(b64, 'base64'); fs.writeFileSync(path.join(B.tmp, 'media', name), buf);
        return {id: php(`INSERT INTO media(title,media_type,filename,thumbnail) VALUES('${title}','image','${name}','${name}')`), bytes: buf.length};
    };
    try {
        const big = await makeImage('grand-scan-mazaud.jpg', 'Grand scan MAZAUD', 6000, 4000, 'heavy');
        const actImg = await makeImage('bapteme-mazaud.jpg', 'Baptême MAZAUD 1790', 1600, 1000, 'act');
        const portrait = await makeImage('portrait-lacombe.jpg', 'Portrait LACOMBE', 900, 1400, 'plain');
        const L = ['L’an mil sept cent quatre-vingt-dix, le vingt-trois mars,', 'a été baptisé Jean MAZAUD, fils de Pierre MAZAUD', 'et de Marie LACOMBE, son épouse ;', 'parrain Léonard DURAND, marraine Anne DURAND.'];
        const body = L.join('\n'), at = i => body.indexOf(L[i]);
        const zones = [0, 1, 2].map(i => ({id: `z${i + 1}`, x: 100, y: 125 + i * 150, w: 1400, h: 90, s: at(i), e: at(i) + L[i].length})); // la 4e ligne : sans zone
        const actId = Number((await post('save_act_transcription', {title: 'Baptême Jean MAZAUD', kind: 'bapteme', media_id: actImg.id, date_text: '23 mars 1790', place: 'Treignac', body, data: {zones}})).id);
        assert.ok(actId && big.bytes > 5e6, `acte ${actId}, scan ${big.bytes} octets`);
        const bid = Number((await post('save_board', {title: 'Recherches MAZAUD', data: {items: [{id: 'n1', type: 'note', x: 0, y: 0, w: 160, h: 100, text: 'Piste LACOMBE'}]}})).id);
        await clean();
        await p.evaluate(x => window.LCNDA_EXT.openBoardById(x), bid); await p.waitForSelector('.h-board-stage', {timeout: 20000});
        await p.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, {timeout: 20000}); await sleep(500);

        /* ═════ a) des lignes d'un acte transcrit ═════ */
        const lineDialog = async () => { await addMenu(); await p.fill('dialog[open] [data-btx-q]', 'Baptême'); await p.click('dialog[open] [data-btx-act]'); await p.waitForSelector('dialog[open] .h-btx-lines'); };
        await t('a) ＋ Ajouter → 📜 : la fenêtre liste les 4 lignes de l’acte (la 4e « sans zone »), « avec la transcription » coché', async () => {
            await addMenu();
            const ks = await p.$$eval('dialog[open] .h-bd-add > section[data-k]', a => a.map(x => x.dataset.k)); assert.ok(ks.indexOf('txact') === ks.indexOf('media') + 1, ks.join(','));
            await p.waitForSelector('dialog[open] [data-btx-act]'); await clean();
            await lineDialog();
            const rows = await p.$$eval('dialog[open] .h-btx-lines li', a => a.map(li => [li.querySelector('.h-btx-t').textContent, li.querySelector('label').classList.contains('is-nozone')]));
            assert.deepStrictEqual(rows, L.map((l, i) => [l, i === 3]));
            assert.strictEqual(await p.$eval('dialog[open] [name=btx_text]', i => i.checked), true);
            assert.strictEqual(await p.$eval('dialog[open] [name=btx_mode]:checked', i => i.value), 'line');
        });
        await t('a) « ✂ Une ligne » sans zone : refusé, la fenêtre reste ouverte ; lignes 1 et 2 → deux bandes découpées avec leur texte', async () => {
            await p.check('dialog[open] [data-btx-line="4"]'); await p.click('dialog[open] [type=submit]'); await sleep(300);
            assert.ok(await p.$('dialog[open] .h-btx-lines'), 'la fenêtre reste'); assert.ok(await p.$('dialog[open] .is-invalid, dialog[open] .ui-field-error, dialog[open] [aria-invalid="true"]'), 'le message est montré');
            await p.uncheck('dialog[open] [data-btx-line="4"]'); await p.check('dialog[open] [data-btx-line="1"]'); await p.check('dialog[open] [data-btx-line="2"]');
            await p.click('dialog[open] [type=submit]');
            await p.waitForFunction(() => document.querySelectorAll('.h-bi.is-type-txcrop').length === 2, null, {timeout: 15000});
            const its = (await cur()).filter(i => i.type === 'txcrop');
            assert.deepStrictEqual(its.map(i => [i.tx, i.act_id, i.media_id, i.showText, i.txl[0].n, i.txl[0].t]), [['line', actId, actImg.id, true, 1, L[0]], ['line', actId, actImg.id, true, 2, L[1]]]);
            const c0 = its[0].crop; assert.ok(c0[1] < 125 && c0[1] > 100 && c0[3] > 90 && c0[3] < 130 && c0[2] > 1400, 'la bande entoure la zone : ' + c0);
            assert.ok(its[1].x === its[0].x && its[1].y > its[0].y + its[0].h - 1, 'en colonne nette');
            await p.waitForFunction(() => [...document.querySelectorAll('.h-bi.is-type-txcrop img')].every(i => i.complete && i.naturalWidth > 0 && i.src.startsWith('blob:')), null, {timeout: 15000});
            const im = await p.$$eval('.h-bi.is-type-txcrop', a => a.map(el => { const i = el.querySelector('img'); return [i.naturalWidth, i.naturalHeight, el.querySelector('.h-bi-txtext')?.textContent || '', !!el.querySelector('[data-bd-openlink]')]; }));
            assert.ok(Math.abs(im[0][0] - Math.round(c0[2])) <= 1 && Math.abs(im[0][1] - Math.round(c0[3])) <= 1, 'la copie d’écran = la bande seulement : ' + im[0]);
            assert.deepStrictEqual(im.map(x => [x[2], x[3]]), [[L[0], true], [L[1], true]]);
        });
        let ex = null;
        await t('a) « 🖼 L’image complète + un extrait » (lignes 2 à 4, sans texte) : zones surlignées et numérotées ; texte montré depuis le panneau, ↶', async () => {
            await lineDialog();
            await p.check('dialog[open] [name=btx_mode][value=excerpt]'); await p.uncheck('dialog[open] [name=btx_text]');
            for (const n of [2, 3, 4]) await p.check(`dialog[open] [data-btx-line="${n}"]`);
            await p.click('dialog[open] [type=submit]');
            await p.waitForFunction(() => document.querySelectorAll('.h-bi.is-type-txcrop').length === 3, null, {timeout: 15000});
            ex = (await cur()).find(i => i.type === 'txcrop' && i.tx === 'excerpt');
            assert.deepStrictEqual([ex.iw, ex.ih, ex.showText, ex.txl.map(l => [l.n, l.z.length])], [1600, 1000, false, [[2, 1], [3, 1], [4, 0]]]);
            const S = `.h-bi[data-bi="${ex.id}"]`;
            assert.strictEqual(await p.$$eval(`${S} .h-bi-txmarks > rect`, a => a.length), 2);
            assert.deepStrictEqual(await p.$$eval(`${S} .h-bi-txnum text`, a => a.map(x => x.textContent)), ['2', '3']);
            assert.strictEqual(await p.$(`${S} .h-bi-txtext`), null, 'sans texte');
            assert.strictEqual(await p.$eval(`${S} svg`, s => s.getAttribute('viewBox')), '0 0 1600 1000', 'l’image entière, pas rognée');
            await p.waitForFunction(s => /^(blob:|media\/)/.test(document.querySelector(`${s} image`)?.getAttribute('href') || ''), S, {timeout: 15000});
            await C(c => c.select([c.items.find(i => i.tx === 'excerpt').id])); await sleep(200);
            const w0 = ex.w; await p.check('.h-board-inspector [data-bd-txtext]'); await sleep(300);
            const ex2 = (await cur()).find(i => i.id === ex.id);
            assert.ok(ex2.showText && ex2.w > w0, `le texte à côté : ${w0} → ${ex2.w}`);
            assert.deepStrictEqual(await p.$$eval(`${S} .h-bi-txtext li span`, a => a.map(x => x.textContent)), [L[1], L[2], L[3]]);
            await undo(); const ex3 = (await cur()).find(i => i.id === ex.id); assert.deepStrictEqual([ex3.showText, ex3.w], [false, w0], '↶');
        });
        await t('a) 📜 ouvre l’acte dans l’Atelier de transcription', async () => {
            await clean(); await p.click(`.h-bi[data-bi="${ex.id}"] [data-bd-openlink]`);
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] textarea')].some(a => a.value.includes('Jean MAZAUD')), null, {timeout: 20000});
            await p.keyboard.press('Escape'); await sleep(400); await clean(); await sleep(300);
        });
        await t('a) enregistré et relu : lignes, zones, bande, acte (le serveur trie le reste)', async () => {
            await p.click('.h-board [data-bd-save]'); await sleep(1500);
            const d = await B.api('board', {id: bid}), sv = d.data.items.filter(i => i.type === 'txcrop');
            assert.strictEqual(sv.length, 3); assert.ok(d.media[actImg.id]?.filename === 'bapteme-mazaud.jpg', 'le média de l’acte est servi avec le tableau');
            const e2 = sv.find(i => i.tx === 'excerpt'); assert.deepStrictEqual([e2.act_id, e2.iw, e2.txl[2].t, e2.txl[2].z], [actId, 1600, L[3], []]);
            const id2 = Number((await post('save_board', {title: 'Essai DURAND', data: {items: [{id: 'q', type: 'txcrop', tx: '<b>', act_id: -3, crop: [1, 2, 'x', 4], txl: [{n: 'a', t: {x: 1}, z: [[1, 2, 3], [1, 2, 3, 4]]}, 'zz'], showText: 'oui', x: 0, y: 0, w: 10, h: 10}]}})).id);
            const q = (await B.api('board', {id: id2})).data.items[0];
            assert.deepStrictEqual([q.tx, q.act_id, q.crop, q.txl, q.showText], ['line', 0, [1, 2, 0, 4], [{n: 0, t: '', z: [[1, 2, 3, 4]]}], true]);
        });
        await t('a) dans l’Atelier : Fichier → 🧩 (lignes choisies dans le texte cochées) → 📍 Mettre dans… → le tableau ouvert ; clic droit sur une zone', async () => {
            const before = (await cur()).filter(i => i.type === 'txcrop').length;
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({id}), actId);
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] textarea')].some(a => a.value.includes('Jean MAZAUD')), null, {timeout: 20000}); await sleep(600);
            await p.evaluate(([a, b]) => { const ta = [...document.querySelectorAll('dialog[open] textarea')].find(x => x.value.includes('Jean MAZAUD')); ta.focus(); ta.setSelectionRange(ta.value.indexOf(a), ta.value.indexOf(b) + 5); }, [L[1], L[2]]);
            await p.click('dialog[open] [data-ui-menu="Fichier"]'); await p.waitForSelector('.ui-actmenu');
            const labels = await p.$$eval('.ui-actmenu .ui-actmenu-i', a => a.map(x => x.textContent));
            assert.ok(labels.some(x => x.includes('Mettre des lignes dans un tableau')), labels.join(' | '));
            await p.click('.ui-actmenu .ui-actmenu-i:has-text("Mettre des lignes dans un tableau")');
            await p.waitForSelector('dialog[open] .h-btx-lines', {timeout: 15000});
            assert.deepStrictEqual(await p.$$eval('dialog[open] [data-btx-line]:checked', a => a.map(x => Number(x.dataset.btxLine))), [2, 3], 'cochées d’avance');
            assert.match(await p.textContent('dialog[open] [type=submit]'), /Choisir le tableau/);
            await p.click('dialog[open] [type=submit]');
            await p.waitForSelector('dialog.cx-put[open]', {timeout: 15000});
            assert.deepStrictEqual(await p.$$eval('dialog.cx-put [data-cx-dest]', a => [...new Set(a.map(x => x.dataset.cxDest))]), ['board'], 'seulement « Un tableau »');
            await p.waitForFunction(() => !document.querySelector('dialog.cx-put [data-cx-putgo]').disabled);
            await p.click('dialog.cx-put [data-cx-putgo]');
            await p.waitForFunction(n => window.LCNDA_EXT.boardsInternals.current.items.filter(i => i.type === 'txcrop').length === n + 2, before, {timeout: 15000});
            // clic droit sur une zone de l'image de l'Atelier : « 🧩 Mettre cette ligne dans… un tableau »
            await p.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()));
            const z = await p.waitForSelector('dialog[open] [data-tx-zone="z2"]', {state: 'attached', timeout: 10000});
            { await p.evaluate(el => { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4, button: 2})); }, z); await sleep(300);
                const ctx = await p.$$eval('.ui-actmenu .ui-actmenu-i', a => a.map(x => x.textContent)); assert.ok(ctx.some(x => x.includes('Mettre cette ligne dans… un tableau')), ctx.join(' | ')); }
            await p.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove())); await p.keyboard.press('Escape'); await sleep(500); await clean();
            assert.ok(await C(c => c.isOpen()), 'le tableau reste ouvert');
        });
        await t('a) mode consultation : rien n’est posé, l’entrée de l’Atelier disparaît', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            const n0 = (await cur()).length;
            assert.strictEqual(await C(c => c.placeActLines(1).then(r => r)), null);
            assert.strictEqual(await C(async (c, ids) => (await c.placeMedias(ids)), [portrait.id]), null);
            const menus = await p.evaluate(() => (window.LCNDA_EXT.txMenus || []).flatMap(f => { try { return f('Fichier', {}) || []; } catch (_) { return []; } }).filter(x => /tableau/.test(x?.label || '')).length);
            assert.strictEqual(menus, 0); assert.strictEqual((await cur()).length, n0);
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await clean();
        });

        await t('a) téléphone (390 px) : la fenêtre des lignes tient sans défiler de côté ; thème sombre : l’élément posé suit', async () => {
            await p.setViewportSize({width: 390, height: 800}); await sleep(300);
            await p.evaluate(id => { window.__pk = window.LCNDA_EXT.boardTx.loadAct(id).then(a => window.LCNDA_EXT.boardTx.pickLines(a)); }, actId);
            await p.waitForSelector('dialog[open] .h-btx-lines');
            const o = await p.$eval('dialog[open]', d => [d.scrollWidth, d.clientWidth, d.getBoundingClientRect().right, document.documentElement.scrollWidth]);
            assert.ok(o[0] <= o[1] + 1 && o[2] <= 391 && o[3] <= 391, 'pas de défilement de côté : ' + o);
            await clean(); await p.setViewportSize({width: 1440, height: 900}); await sleep(300);
            const bgOf = () => p.$eval('.h-bi.is-type-txcrop .h-bi-tx', el => getComputedStyle(el).backgroundColor);
            const was = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); const light = await bgOf(); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); const dark = await bgOf();
            await p.evaluate(w => { if (w == null) document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', w); }, was);
            assert.notStrictEqual(light, dark); assert.strictEqual(dark, 'rgb(31, 35, 40)');
        });
        /* ═════ b) plusieurs médias, chaque image entière ═════ */
        await t('b) ＋ Ajouter → 🖼 « Choisir des médias… » : la fenêtre des médias à cases à cocher', async () => {
            await addMenu();
            assert.strictEqual(await p.$('dialog[open] section[data-k="media"] [data-media-field]'), null, 'plus de champ à un seul média');
            await p.click('dialog[open] [data-bd-medias]');
            await p.waitForSelector('[data-mpk-grid][aria-multiselectable="true"]', {timeout: 15000});
            await clean();
        });
        let placed = [];
        await t('b) trois images posées en grille nette, chacune entière à sa vraie forme ; un seul ↶ les retire', async () => {
            const n0 = (await cur()).length;
            const r = await C(async (c, ids) => c.placeMedias(ids), [big.id, actImg.id, portrait.id]);
            assert.strictEqual(r.ids.length, 3);
            placed = (await cur()).filter(i => r.ids.includes(i.id));
            const ratio = i => i.w / i.h, byM = m => placed.find(i => i.media_id === m);
            assert.ok(Math.abs(ratio(byM(big.id)) - 1.5) < .02 && Math.abs(ratio(byM(actImg.id)) - 1.6) < .02 && Math.abs(ratio(byM(portrait.id)) - 900 / 1400) < .02, 'vraies formes : ' + placed.map(i => `${i.w}×${i.h}`));
            assert.ok(placed.every(i => i.w <= 420 && i.h <= 360), 'dans la boîte');
            const ov = (a, b2) => a.x < b2.x + b2.w && a.x + a.w > b2.x && a.y < b2.y + b2.h && a.y + a.h > b2.y;
            assert.ok(!placed.some((a, i) => placed.some((b2, j) => j > i && ov(a, b2))), 'rien ne se chevauche');
            assert.ok(new Set(placed.map(i => Math.round(i.y))).size <= 2, 'en rangées');
            await p.waitForFunction(id => { const i = document.querySelector(`.h-bi[data-bi="${id}"] img`); return i?.complete && i.naturalWidth > 0; }, byM(big.id).id, {timeout: 30000});
            const im = await p.$eval(`.h-bi[data-bi="${byM(big.id).id}"] img`, i => [i.naturalWidth, i.naturalHeight, i.src.slice(0, 5), getComputedStyle(i).objectFit, i.dataset.bdFull]);
            assert.deepStrictEqual([im[0], im[1], im[2], im[3]], [2048, 1365, 'blob:', 'contain'], 'copie d’écran entière ≤ 2048 px : ' + im);
            assert.match(im[4], /media\/grand-scan-mazaud\.jpg$/, 'l’original gardé pour l’export');
            await undo(); assert.strictEqual((await cur()).length, n0, '↶ retire les trois');
            await p.click('.h-board [data-bd-redo]'); await sleep(400); assert.strictEqual((await cur()).length, n0 + 3);
        });

        /* ═════ c) glisser une image lourde ═════ */
        await t('c) glisser l’image de 6000 × 4000 : seulement déplacée (transform), le panneau gardé ; remise à sa place au lâcher ; temps mesurés', async () => {
            const it = (await cur()).find(i => i.type === 'media' && i.media_id === big.id), S = `.h-bi[data-bi="${it.id}"]`;
            await C((c, id) => { c.focus([id]); }, it.id); await sleep(900); await clean();
            const bb = await p.locator(S).boundingBox(), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
            await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 2, cy + 2, {steps: 2}); await sleep(100);
            const left0 = await p.$eval(S, el => el.style.left);
            await p.evaluate(() => { const st = document.querySelector('.h-board-stage'), I = document.querySelector('.h-board-inspector'); I.firstElementChild?.setAttribute('data-keep', '1');
                window.__m = {js: [], fr: [], on: true}; let t0 = 0, last = performance.now();
                st.addEventListener('pointermove', () => { t0 = performance.now(); }, true); st.parentElement.addEventListener('pointermove', () => { if (window.__m.on) window.__m.js.push(performance.now() - t0); });
                const loop = tt => { window.__m.fr.push(tt - last); last = tt; if (window.__m.on) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
            const N = 60, T0 = Date.now();
            for (let i = 1; i <= N; i++) await p.mouse.move(cx + 2 + (i % 2) * 3, cy + 2 + i * 3);
            const perMove = (Date.now() - T0) / N;
            await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
            const mid = await p.$eval(S, el => [el.style.left, el.style.transform, el.classList.contains('is-moving'), !!document.querySelector('.h-board-inspector [data-keep]')]);
            const m = await p.evaluate(() => { window.__m.on = false; return window.__m; });
            await p.mouse.up(); await sleep(400);
            const after = await p.$eval(S, el => [el.style.left, el.style.transform, el.classList.contains('is-moving')]), it2 = (await cur()).find(i => i.id === it.id);
            assert.strictEqual(mid[0], left0, 'left inchangé pendant le glissé'); assert.match(mid[1], /^translate\(/); assert.ok(mid[2], 'will-change pendant le glissé');
            assert.ok(mid[3], 'le panneau de droite n’est pas refait à chaque mouvement');
            assert.ok(it2.y > it.y + 100 && after[0] === it2.x + 'px' && !after[1] && !after[2], 'remise à sa place au lâcher : ' + after);
            const js0 = [...m.js].sort((a, b) => a - b), fr = m.fr.slice(1).sort((a, b) => a - b), mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
            const stat = {moves: N, perMoveMs: +perMove.toFixed(1), handlerMeanMs: +mean(js0).toFixed(2), handlerP95Ms: +js0[Math.floor(js0.length * .95)].toFixed(2), frames: fr.length, frameMeanMs: +mean(fr).toFixed(1), frameP95Ms: +fr[Math.floor(fr.length * .95)].toFixed(1), screenCopy: '2048×1365'};
            console.log('  ⏱ glisser l’image de 6000×4000 : ' + JSON.stringify(stat));
            assert.ok(stat.handlerMeanMs < 1.5, 'le gestionnaire de mouvement reste minuscule : ' + stat.handlerMeanMs + ' ms');
            assert.ok(stat.frames <= N * 2.2, 'pas d’images perdues en masse : ' + stat.frames);
            await undo(); assert.strictEqual((await cur()).find(i => i.id === it.id).y, it.y, '↶ un seul pas');
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
