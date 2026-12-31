#!/usr/bin/env node
/* 🖼 « Les photos dont il parle » (📄 Un document) : un PDF ou une page web relié aux photos qu'il cite.
 *  1. moteur (assets/js/app-photos-citees-core.js) : listes et suites de numéros, années et cotes refusées, colonne de tableau, page web, vitesse ;
 *  2. serveur (lib/photos_citees.php) : écrire, relire, « ce n'est pas elle », annuler, invité, sans la table, photo jointe à l'info puis retirée ;
 *  3. écran, à 1300 px et à 390 px : la page web donnée avec 4 petites images, le cadre, une info prise avec sa photo, retrouvée sur la photo, annulée.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND…   node tests/test-photos-citees.js   (NO_BROWSER=1 : 1 et 2 ; PHOTOS=dossier) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const R = require('./robot-maladroit.js'), M = require('../assets/js/app-document-lu-core.js'), P = require('../assets/js/app-photos-citees-core.js');
const PH = process.env.PHOTOS || '';
let ok = 0, bad = 0; const t = async (n, f) => { try { await f(); ok++; console.log('✓ ' + n); } catch (e) { bad++; console.log('✗ ' + n + '\n    ' + String(e?.message || e).slice(0, 900)); } };
const doc = txt => M.fromNodes(M.nodesOfText(txt));
const photos = l => P.index(l.map((n, i) => ({id: i + 1, name: typeof n === 'number' ? 'IMG_' + n : n})));
const cles = (m, ix, f = () => true) => P.cites(m, ix).filter(f).map(c => c.key);

async function moteur() {
    await t('moteur : « photo(s) », listes, suites et noms de fichiers', async () => {
        const m = doc('Voir les photos 3213, 3369 et 3371. Les vues 3230 à 3232 aussi.\n\nLe fichier IMG_3196 montre la maison ; image n° 3400.'), ix = photos([3196, 3213, 3369, 3230, 3231, 3232, 3400]);
        assert.deepStrictEqual(cles(m, ix).sort(), ['3196', '3213', '3230', '3231', '3232', '3369', '3400']);
        assert.ok(P.cites(m, ix).every(c => c.sure)); assert.deepStrictEqual(P.missing(m, ix), ['3371']);
    });
    await t('moteur : années, cotes, pages, montants ne sont pas des photos', async () => {
        const m = doc('En 1793, Jean MAZAUD paie 3213 francs. Voir 3 E 3214, p. 3215, acte n° 3216. Il a 3217 ans.\n\nPhotos 3201, 3202, 3203, 3204, 3205.');
        const ix = photos([1793, 3213, 3214, 3215, 3216, 3217, 3201, 3202, 3203, 3204, 3205]);
        assert.deepStrictEqual(cles(m, ix).sort(), ['3201', '3202', '3203', '3204', '3205']);
    });
    await t('moteur : un nombre seul compte, mais « à vérifier », seulement quand le document cite des photos', async () => {
        const ix = photos([3201, 3202, 3203, 3204, 3205, 3240]);
        assert.deepStrictEqual(cles(doc('Sa maison (3240).'), ix), []);
        const c = P.cites(doc('Photos 3201 à 3205.\n\nSa maison (3240).'), ix).find(x => x.key === '3240'); assert.ok(c && c.how === 'nombre' && !c.sure);
    });
    await t('moteur : une suite écrite en court : « 3245-46 », « photos 3298-302 », « 3230 à 32 » ; ni une année, ni un petit bout', async () => {
        const ix = photos([3201, 3202, 3203, 3204, 3205, 3230, 3231, 3232, 3245, 3246, 3247, 3298, 3299, 3300, 3301, 3302, 1793, 1794]), P5 = 'Photos 3201 à 3205.\n\n', C = x => [...new Set(cles(doc(P5 + x), ix))].filter(k => Number(k) > 3205 || Number(k) < 2000).sort();
        assert.deepStrictEqual(C('Rose DURAND · 3245-46'), ['3245', '3246']); assert.deepStrictEqual(C('Voir les photos 3298-302.'), ['3298', '3299', '3300', '3301', '3302']); assert.deepStrictEqual(C('Les vues 3230 à 32 aussi.'), ['3230', '3231', '3232']);
        assert.deepStrictEqual(C('Rose DURAND · 3245-3247'), ['3245', '3246', '3247']); assert.deepStrictEqual(C('En 1793-94, rien.'), []); assert.deepStrictEqual(C('Rose DURAND · 3245-2'), ['3245']);
    });
    await t('moteur : une page d’index (« DURAND Rose · reg. 12 · 3245-46 ») : ses numéros sont sûrs ; ailleurs, un nombre seul reste à vérifier', async () => {
        const n = Array.from({length: 60}, (_, i) => 3300 + i), ix = photos([...n, 12]), li = (i, page, text) => ({i, t: 'tr', page, head: ['', ''], cells: [{text}, {text: 'reg. 12 · ' + n[(i + 7) % 60]}], text});
        const m = {blocks: [...Array.from({length: 30}, (_, i) => li(i, 1, `DURAND Rose · reg. 112 · ${n[i]}`)), {i: 30, t: 'p', page: 2, text: 'Une seule ici (3310).', cells: []}, {i: 31, t: 'p', page: 2, text: 'Photos 3301 à 3306.', cells: []}]}, c = P.cites(m, ix);
        assert.ok(c.filter(x => x.u === 1).length >= 60 && c.filter(x => x.u === 1).every(x => x.how === 'index' && x.sure)); const s = c.find(x => x.u === 2 && x.key === '3310'); assert.ok(s.how === 'nombre' && !s.sure);
    });
    await t('moteur : « image 315 » d’un autre registre n’est pas « manquante » quand toutes les photos ont quatre chiffres', async () => {
        const ix = photos([3201, 3202, 3203, 3204, 3205]); assert.deepStrictEqual(P.missing(doc('Photos 3201 à 3206.\n\nVoir aussi l’image 315 du registre voisin.'), ix), ['3206']); assert.deepStrictEqual(P.missing(doc('Voir l’image 315.'), ix), ['315']);
    });
    await t('moteur : une image d’archives (après une cote, une bobine, un registre) reste avec son acte : ni citée, ni « manquante » ; sauf si tu le dis', async () => {
        const vides = photos([]), sur4 = photos([3213, 3214, 3215, 88]);
        for (const s of ['AD, 3 E 214, image 188, acte 5.', 'Mariage, bobine 4512, vues 109 à 145.', 'Registre des décès de Montval, image 188.', 'Son baptême (2 E 91/22, images 171 et 177), lu en entier.', 'Le bail est à l’image 188 dr.']) { assert.deepStrictEqual(P.missing(doc(s), vides), [], s); assert.ok(P.archives(doc(s), vides).length > 0, s); }
        for (const [s, l] of [['Voir la photo 3213 du registre 3 E 214.', ['3213']], ['AD, 3 E 214, photos 3213 et 3214.', ['3213', '3214']], ['Le registre est abîmé. Voir l’image 3213.', ['3213']]]) assert.deepStrictEqual(P.missing(doc(s), vides), l, s);
        const m = doc('Photos 3213 et 3214.\n\nAD, 3 E 214, image 88.\n\nAD, 3 E 215, image 3215.'), c = P.cites(m, sur4); assert.deepStrictEqual(c.map(x => [x.key, x.sure]), [['3213', true], ['3214', true], ['3215', false]], 'un numéro long que tu as : gardé, à vérifier'); assert.deepStrictEqual(P.cites(m, sur4, true).map(x => [x.key, x.sure]), [['3213', true], ['3214', true], ['88', true], ['3215', true]]); assert.deepStrictEqual(P.cites(m, sur4).map(x => x.key), ['3213', '3214', '3215'], 'le réglage ne reste pas en mémoire');
        const T = doc('| Bobine | Ce qu’elle contient | Images utiles |\n|---|---|---|\n| 4512 | Les baptêmes de Montval | 163 à 179 |\n| 4513 | Les mariages | 212 |'); assert.deepStrictEqual(P.missing(T, vides), []); assert.strictEqual(P.archives(T, vides).length, 18);
        const L = doc('| Nom | Photo | Image, 004512678 |\n|---|---|---|\n| Jean Durand | 3213 | 301 |\n| Paul Lacombe | 3214 | 302 |'); assert.deepStrictEqual(P.missing(L, vides), ['3213', '3214']); assert.deepStrictEqual(P.archives(L, vides).map(x => x.key), ['301', '302']);
    });
    await t('moteur : la colonne « Photo » d’un tableau ; un titre « Registre — IMG_… » ; deux photos pour un numéro', async () => {
        const m = doc('| Nom | Photo |\n|---|---|\n| Jean MAZAUD | 3250, 3251 |\n| Rose DURAND | 3252 |'), ix = photos(['Registre 1793 — IMG_3250', 'IMG_3252', 'IMG_3252.jpg']), c = P.cites(m, ix);
        assert.deepStrictEqual(c.map(x => [x.key, x.how, x.sure]), [['3250', 'colonne', true], ['3252', 'colonne', false], ['3252', 'colonne', false]]); assert.deepStrictEqual(P.missing(m, ix), ['3251']);
    });
    await t('moteur : PDF, titre centré : la case « Photo » est vide, les numéros sont juste à côté', async () => {
        const c = l => l.map(text => ({text})), tr = (i, l) => ({i, t: 'tr', page: 1, head: ['', 'Nom', 'Photo'], cells: c(l), text: l.join(' · ')});
        assert.deepStrictEqual(P.cites({blocks: [tr(0, ['Jean MAZAUD', '3001', '']), tr(1, ['Rose DURAND', '3002, 3003', ''])]}, photos([3001, 3002, 3003])).map(x => [x.key, x.how, x.sure]), [['3001', 'colonne', true], ['3002', 'colonne', true], ['3003', 'colonne', true]]);
    });
    await t('moteur : les images d’une page web, avec leur légende', async () => {
        const ix = photos([3213, 3214]), m = doc('La maison de Jean MAZAUD.\n\nAutre chose.'), w = P.pageCites([{name: 'IMG_3213.webp', texte: 'La maison de Jean MAZAUD.'}, {name: 'IMG_9999.webp', texte: 'Le four'}, {name: 'logo.png', texte: 'logo'}], ix, m);
        assert.deepStrictEqual(w.cites.map(c => [c.key, c.how, c.sure, c.phrase, c.b >= 0]), [['3213', 'page', true, 'La maison de Jean MAZAUD.', true]]); assert.deepStrictEqual(w.missing.map(x => x.key), ['9999']);
    });
    await t('moteur : 200 000 mots et 1 000 photos en moins d’une seconde', async () => {
        const blocks = []; for (let i = 0; i < 5000; i++) blocks.push({i, t: 'p', page: 1 + Math.floor(i / 15), text: 'Jean MAZAUD laboureur à Tulle ' .repeat(7) + `voir photos ${3000 + i % 900}, ${3001 + i % 900} en 1793 et 12 francs`, cells: []});
        const ix = photos(Array.from({length: 1000}, (_, i) => 3000 + i)); P.cites({blocks: blocks.slice(0, 50)}, ix);
        const t0 = Date.now(); const c = P.cites({blocks}, ix); P.missing({blocks}, ix); const ms = Date.now() - t0; assert.ok(c.length >= 10000, c.length); assert.ok(ms < 1000, ms + ' ms');
    });
}

async function serveur() {
    const B = await R.start({base: 'famille', browser: false}), I = B.ids;
    try {
        const r0 = await fetch(B.url + 'api.php?action=bootstrap'), cookie = (r0.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; '), csrf = (await r0.json()).csrf;
        const get = async (a, q = {}) => { const r = await fetch(B.url + 'api.php?' + new URLSearchParams({action: a, ...q}), {headers: {Cookie: cookie}}); return {s: r.status, ...(await r.json())}; };
        const post = async (a, b) => { const r = await fetch(B.url + 'api.php?action=' + a, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Cookie: cookie}, body: JSON.stringify({...b, csrf})}), j = await r.json(); return {s: r.status, ...(j.result && typeof j.result === 'object' ? j.result : {}), ...j}; };
        const n = q => Number(B.sql(q)[0][0]), table = () => n("SELECT count(*) FROM sqlite_master WHERE name='photo_cites'");
        B.sql("UPDATE media SET title='IMG_3213' WHERE id=1"); B.sql("UPDATE media SET title='Registre de Tulle — IMG_3214' WHERE id=2");
        const d = await post('dlu_write', {op: 'open', media_id: 4, title: 'Recherche sur Antoine Mazaud', kind: 'gens', finger: '1-00000001', unit: 'page', pages: 2, person_id: I.antoine, source: 1}), D = d.id;
        await t('serveur : sans la table, lire ne crée rien', async () => {
            assert.deepStrictEqual((await get('pct_doc', {id: D})).cites, []); assert.deepStrictEqual((await get('pct_photo', {media: 1})).dits, []); await get('pct_sources');
            assert.deepStrictEqual((await get('pct_pool', {from: 'app', nums: '3213,3214,9'})).photos.map(p => p.id), [1, 2]); assert.deepStrictEqual((await get('pct_pool', {from: 'recueil:1'})).photos.map(p => p.id), [2]); assert.strictEqual(table(), 0);
        });
        const rows = [{media_id: 1, page: 2, page_text: 'p. 2', phrase: 'Sa maison, photo 3213.', how: 'mot'}, {media_id: 2, page: 2, page_text: 'p. 2', phrase: 'Le champ (3214).', how: 'nombre'}, {media_id: 999, page: 1, phrase: 'x', how: 'mot'}];
        const lire = async () => (await get('pct_doc', {id: D})).cites;
        await t('serveur : écrire, relire, ce que le document dit de la photo', async () => {
            const w = await post('pct_write', {op: 'set', id: D, cites: rows}); assert.strictEqual(w.s, 200, JSON.stringify(w).slice(0, 300)); assert.strictEqual(w.n, 2); assert.strictEqual((await lire()).length, 2);
            const x = (await get('pct_photo', {media: 2})).dits; assert.deepStrictEqual([x[0].title, x[0].page, x[0].phrase, x[0].sure], ['Recherche sur Antoine Mazaud', 2, 'Le champ (3214).', false]);
        });
        await t('serveur : « ce n’est pas elle », gardé à la réécriture, puis annulé', async () => {
            const id = (await lire())[1].id, w = await post('pct_write', {op: 'non', ids: [id]}); assert.deepStrictEqual((await get('pct_photo', {media: 2})).dits, []);
            await post('pct_write', {op: 'set', id: D, cites: rows}); assert.strictEqual((await lire())[1].state, 'non');
            await post('pct_write', {op: 'avis', avant: [{id: (await lire())[1].id, state: w.avant[0].state}]}); assert.strictEqual((await lire())[1].state, '');
        });
        await t('serveur : l’info prise emporte sa photo (fiche et source) ; la reprendre l’enlève', async () => {
            const L = () => n('SELECT count(*) FROM media_links'), l0 = L();
            const r = await post('dlu_write', {op: 'take', id: D, items: [{key: 'k1', status: 'pris', it: {dest: 'evt', person_id: I.antoine, title: 'Achat d’une maison', photos: [1, 2, 999], event: {tag: 'EVEN', date: '3 avril 1821', text: 'à Tulle'}}}]});
            assert.strictEqual(r.s, 200, JSON.stringify(r).slice(0, 300)); assert.ok(n(`SELECT count(*) FROM media_links WHERE media_id IN (1,2) AND entity_type='person' AND entity_id=${I.antoine}`) === 2, JSON.stringify(r).slice(0, 400)); assert.ok(n("SELECT count(*) FROM media_links WHERE media_id IN (1,2) AND entity_type='source'") === 2);
            const u = await post('dlu_write', {op: 'untake', id: D, keys: ['k1']}); assert.strictEqual(u.s, 200, JSON.stringify(u).slice(0, 300)); assert.strictEqual(L(), l0);
        });
        await t('serveur : un invité lit, ne change rien, et ne voit pas la photo d’une personne cachée', async () => {
            const f = B.php("require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();").trim(); B.sql(`INSERT OR IGNORE INTO media_links(media_id, entity_type, entity_id) VALUES(1,'person',${I.antoine})`); B.sql(`UPDATE persons SET is_private=1 WHERE id=${I.antoine}`);
            fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'}));
            try {
                const w = await post('pct_write', {op: 'set', id: D, cites: []}); assert.ok(w.s >= 400, w.s);
                assert.deepStrictEqual((await get('pct_photo', {media: 1})).dits || [], []); assert.ok(!((await get('pct_pool', {from: 'app', nums: '3213'})).photos || []).length, 'la photo d’une personne cachée');
                assert.ok(!((await get('pct_doc', {id: D})).photos || []).some(p => p.id === 1));
            } finally { fs.unlinkSync(f); }
        });
    } finally { await B.stop(); }
}

/* ═════ 3 · l'écran ═════ */
const PAGE = `<!doctype html><meta charset="utf-8"><title>Antoine Mazaud, tisserand</title><h1>Antoine Mazaud, tisserand</h1><h2>Chronologie</h2>
<table><tr><th>Date</th><th>Événement</th><th>Photo</th></tr><tr><td>3 avril 1821</td><td>Il achète une maison rue du Four, à Tulle</td><td>3213</td></tr><tr><td>17 juin 1824</td><td>Naissance de Rose, leur fille</td><td>3214, 3299</td></tr></table>
<figure><img src="photos/IMG_3213.png" alt=""><figcaption>La maison de la rue du Four</figcaption></figure><figure><img src="photos/IMG_3215.png"><figcaption>Le four banal de Tulle</figcaption></figure><p>L’acte de vente : AD, 3 E 214, vue 188.</p>`;

async function ecran(w, dark) {
    const B = await R.start({base: 'famille', w, h: w < 500 ? 844 : 900, dark}), p = B.page, I = B.ids, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pct-')), n = q => Number(B.sql(q)[0][0]);
    p.setDefaultTimeout(15000);
    const T = (nom, f) => t(`écran ${w}${dark ? ' sombre' : ''} : ${nom}`, f), J = (f, a) => p.evaluate(f, a);
    const calme = async () => { await p.waitForFunction(() => !document.querySelector('.dlu.is-busy')); await J(() => window.LCNDA_EXT.documentLu.flush()); };
    const net = () => J(() => document.querySelectorAll('.toast').forEach(e => e.remove()));
    const large = async nom => { const d = await J(() => ({w: document.documentElement.scrollWidth - innerWidth, l: [...document.querySelectorAll('.pct-cadre *, .pct-c *, .pct-dit *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(e => e.className || e.tagName)})); assert.ok(d.w <= 0 && !d.l.length, `${nom} déborde : ${d.w} ${d.l}`); };
    const photo = async nom => { if (PH) { await net(); await p.screenshot({path: path.join(PH, `${nom}-${w}.png`)}); } };
    try {
        const f = path.join(dir, 'antoine-mazaud.html'); fs.writeFileSync(f, PAGE);
        const imgs = [[3213, [200, 60, 40]], [3214, [40, 120, 200]], [3215, [60, 160, 60]], [3216, [120, 120, 120]]].map(([k, c]) => { const x = path.join(dir, `IMG_${k}.png`); fs.writeFileSync(x, R.png(80, 60, c)); return x; });
        await B.go('#listes'); await p.waitForFunction(() => window.LCNDA_EXT?.rangerTrouve && window.LCNDA_APP?.state?.csrf);
        await J(() => window.LCNDA_EXT.rangerTrouve.open('document', {})); await p.waitForSelector('.dlu [data-z="in"]', {state: 'attached'}); await p.waitForSelector('.dlu [data-z="docs"] *'); B.take();
        await T('la page web donnée : le cadre dit les photos qu’elle cite et celles qui manquent', async () => {
            await p.setInputFiles('.dlu [data-z="in"]', f); await p.waitForSelector('.pct-bilan', {timeout: 40000}); await calme();
            const s = await p.textContent('.pct-bilan'); assert.ok(/cite 4 photos/.test(s) && /3213/.test(s) && /3299/.test(s), s); assert.strictEqual(n('SELECT count(*) FROM media WHERE media_type=\'image\' AND title LIKE \'IMG_32%\''), 0); await large('étape 1'); await photo('cadre-vide');
        });
        await T('une image d’archives n’est pas une de ses photos ; le contraire se dit une fois', async () => {
            const L = '.pct-vues'; assert.ok(/1 image citée après une cote/.test(await p.textContent(L)), await p.textContent(L)); await p.check(L + ' input'); await p.waitForFunction(() => /cite 5 photos/.test(document.querySelector('.pct-bilan')?.textContent || '')); assert.ok(/188/.test(await p.textContent('.pct-bilan'))); await calme(); await photo('cadre-vues'); await large('avec les images d’archives');
            await p.uncheck(L + ' input'); await p.waitForFunction(() => /cite 4 photos/.test(document.querySelector('.pct-bilan')?.textContent || '')); await calme();
        });
        await T('les photos données : seules celles dont il parle sont rangées, et ↶ les retire', async () => {
            await net(); await p.setInputFiles('.pct-cadre [data-pct-in="f"]', imgs); await p.waitForSelector('.toast.undo'); await p.waitForFunction(() => document.querySelectorAll('.pct-grille img').length === 3);
            assert.strictEqual(n("SELECT count(*) FROM media WHERE title LIKE 'IMG_32%'"), 3, 'pas la 3216'); assert.strictEqual(n('SELECT count(*) FROM photo_cites WHERE media_id IS NOT NULL') >= 3, true);
            assert.ok(/3 sont dans l’app, 1 manque : 3299/.test(await p.textContent('.pct-bilan')), await p.textContent('.pct-bilan'));
            await p.click('.toast.undo .ui-toast-btn'); await p.waitForFunction(() => !document.querySelector('.pct-grille img')); assert.strictEqual(n("SELECT count(*) FROM media WHERE title LIKE 'IMG_32%'"), 0);
            await net(); await p.setInputFiles('.pct-cadre [data-pct-in="f"]', imgs); await p.waitForFunction(() => document.querySelectorAll('.pct-grille img').length === 3); await large('avec les photos'); await J(() => document.querySelector('.pct-cadre').scrollIntoView()); await photo('cadre');
        });
        await T('étape 2 : l’info montre sa photo, on la prend avec elle', async () => {
            await net(); await p.click('.dlu [data-pas="2"]'); await calme();
            await J(() => { const X = window.LCNDA_EXT.documentLu, x = X.D.all.find(x => /achète une maison/.test(x.titre + x.F.map(f => f.phrase || '').join(' ')) || x.ou.some(a => /achète/.test(X.D.model.blocks[a.b].text))); if (!x) throw new Error('pas de proposition : ' + X.D.all.map(x => x.titre).join(' | ')); X.allerA(x); });
            await p.waitForSelector('.pct-c .pct-img'); assert.ok(/3213/.test(await p.textContent('.pct-mini')));
            const moi = p.locator('.dlu [name="dlu-qui"][value="moi"], .dlu [data-f="moi"]'); if (await moi.count()) { await moi.first().click(); await p.waitForSelector('.pct-c [data-pct-joint]'); }
            assert.ok(await p.isChecked('.pct-c [data-pct-joint]')); await large('étape 2'); await J(() => document.querySelector('.pct-c').scrollIntoView({block: 'center'})); await photo('carte');
            await p.click('.dlu [data-f="pris"]'); const qui = p.locator('dialog[open] button', {hasText: 'C’est cette fiche'}); if (await qui.waitFor({timeout: 4000}).then(() => true, () => false)) await qui.click(); // le document dit un nom : on confirme que c’est bien sa fiche
            await p.waitForFunction(() => !document.querySelector('dialog[open]')); await calme();
            assert.strictEqual(n(`SELECT count(*) FROM media_links l JOIN media m ON m.id=l.media_id WHERE m.title='IMG_3213' AND l.entity_type='person' AND l.entity_id=${I.antoine}`), 1);
        });
        await T('sur la photo : ce qu’en dit le document, et « Voir la page » ; puis ↶', async () => {
            await net(); await p.locator('.dlu mark.ph', {hasText: '3213'}).first().click(); await p.waitForSelector('#lightbox[open] .pct-dit .pct-un');
            const s = await p.textContent('#lightbox .pct-dit'); assert.ok(/Antoine Mazaud/.test(s) && /achète une maison|maison de la rue du Four/.test(s), s); await p.waitForSelector('#lightbox [data-pct-page]'); await large('sur la photo'); await J(() => document.querySelector('#lightbox .pct-dit').scrollIntoView({block: 'nearest'})); await photo('photo');
            await J(() => document.querySelector('#lightbox').close()); await J(() => { const X = window.LCNDA_EXT.documentLu; X.allerA(X.D.all.find(x => X.D.st[x.key]?.s === 'pris')); }); await p.click('.dlu [data-f="retirer"]'); await calme();
            assert.strictEqual(n("SELECT count(*) FROM media_links l JOIN media m ON m.id=l.media_id WHERE m.title='IMG_3213'"), 0);
        });
        await T('aucune erreur dans la console', async () => assert.deepStrictEqual(B.take(), []));
    } catch (e) { bad++; console.log('✗ écran ' + w + ' arrêt : ' + String(e.stack || e).slice(0, 700)); if (PH) await p.screenshot({path: path.join(PH, `arret-${w}.png`)}).catch(() => {}); } finally { await B.stop(); fs.rmSync(dir, {recursive: true, force: true}); }
}

(async () => {
    await moteur(); await serveur();
    if (process.env.NO_BROWSER === '1') console.log('(sans navigateur)'); else { await ecran(1300, false); await ecran(390, true); }
    console.log(`\n${ok} bon(s), ${bad} raté(s)`); process.exit(bad ? 1 : 0);
})();
