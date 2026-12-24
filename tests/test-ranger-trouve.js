#!/usr/bin/env node
/* 📚 « Ranger ce qu'on a trouvé » (assets/js/app-ranger-trouve.js) : la page commune des trois parties.
 *  1. Branchement : les trois parties, leur groupe chargé à la demande et leurs fichiers existent ; la clé « dernière partie ouverte »
 *     reste sur cet ordinateur ; le serveur connaît les quatre préfixes (dlu_, rgt_, trv_, rla_) et refuse d'écrire en consultation.
 *  2. Navigateur : dans Listes (Recherche et organisation), chaque partie s'ouvre par son bouton, se dessine, et se retrouve au retour ;
 *     ⌘K et 🧭 Je veux… y mènent ; 390 px sombre sans débordement ; aucune erreur.
 *   node tests/test-ranger-trouve.js          SANS_NAVIGATEUR=1 : seulement 1          RT_SHOTS=<dossier> : garde des images */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
/** un petit PDF : une page par texte */
const pdf = pages => { const o = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    pages.forEach((x, i) => { const c = 'BT /F1 12 Tf 50 780 Td 16 TL ' + x.split('\n').map(l => `(${l}) Tj T*`).join(' ') + ' ET'; o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${Buffer.byteLength(c, 'latin1')} >>\nstream\n${c}\nendstream`); });
    let out = '%PDF-1.4\n'; const off = o.map((x, i) => { const at = Buffer.byteLength(out, 'latin1'); out += `${i + 1} 0 obj\n${x}\nendobj\n`; return at; }), at = Buffer.byteLength(out, 'latin1');
    return {name: 'Étude.pdf', mimeType: 'application/pdf', buffer: Buffer.from(out + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`, 'latin1')}; };
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const PARTS = [['ensemble', 'rangerEnsemble'], ['document', 'documentLu'], ['registre', 'registreEntier'], ['trouvailles', 'trouvailles']];

(async () => {
    /* ═════════ 1. branchement ═════════ */
    await t('les quatre parties : leur groupe à la demande, des fichiers qui existent et qui se présentent par leur nom', async () => {
        const lazy = rd('assets/js/app-a-la-demande.js');
        for (const [part, group] of PARTS) {
            const m = lazy.match(new RegExp(`\\n\\s*${group}: \\[([^\\]]+)\\]`)); assert.ok(m, group); const files = [...m[1].matchAll(/'([\w-]+\.js)\?v=\d+'/g)].map(x => x[1]); assert.ok(files.length, group);
            const src = files.map(f => { assert.ok(fs.existsSync(path.join(root, 'assets/js', f)), f); return rd('assets/js/' + f); }).join('\n'); assert.ok(new RegExp(`rangerParts(\\.${part}\\b|\\['${part}'\\])`).test(src), `${group} dépose LCNDA_EXT.rangerParts.${part}`);
        }
    });
    await t('la dernière partie ouverte reste sur cet ordinateur (jamais dans la base, l’export ni les réglages du site)', async () => {
        for (const f of ['assets/js/app.js', 'lib/settings.php', 'assets/js/heritage-studio.js']) assert.ok(rd(f).includes("'genealogie-ranger-trouve'"), f); assert.ok(!rd('api.php').includes("'genealogie-ranger-trouve'"));
    });
    await t('le serveur : chaque préfixe mène à son fichier', async () => { const api = rd('api.php'); for (const [k, f] of [['dlu_', 'document_lu'], ['rgt_', 'registre_entier'], ['trv_', 'trouvailles'], ['rla_', 'regarde_la'], ['pfd_', 'dossiers_personnes']]) { assert.ok(new RegExp(`'${k}'\\)[^\\n]*${f}\\.php`).test(api), k); assert.ok(fs.existsSync(path.join(root, `lib/${f}.php`)), f); } });
    if (process.env.SANS_NAVIGATEUR === '1') { console.log(fails ? `\n${fails} échec(s)` : '\nTout passe (sans navigateur).'); process.exit(fails ? 1 : 0); }

    /* ═════════ 2. navigateur ═════════ */
    const R = require('./robot-maladroit.js'), shots = process.env.RT_SHOTS || ''; if (shots) fs.mkdirSync(shots, {recursive: true});
    for (const [w, h, dark] of [[1440, 900, false], [390, 844, true]]) {
        const B = await R.start({base: 'famille', w, h, dark, lang: 'fr'}), p = B.page, errors = []; p.setDefaultTimeout(20000);
        p.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
        const shot = async n => { if (shots) await p.screenshot({path: path.join(shots, `${w}-${n}.png`)}); };
        const fits = async what => { const r = await p.evaluate(() => { const W = innerWidth; const inScroll = e => { for (let x = e.parentElement; x && !x.matches('.rgx-page'); x = x.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX)) return true; return false; }; return {over: document.documentElement.scrollWidth - W, bad: [...document.querySelectorAll('.rgx-page *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > W + 1 && getComputedStyle(e).visibility !== 'hidden' && !inScroll(e) && !e.closest('.ui-page-more'); }).slice(0, 4).map(e => String(e.className || e.tagName).slice(0, 60))}; }); assert.ok(r.over <= 1 && !r.bad.length, `${what} déborde : ${JSON.stringify(r)}`); };
        await t(`${w} px : la page s’ouvre dans Listes, chaque partie se dessine par son bouton, sans débordement`, async () => {
            await B.go('#listes'); await p.waitForFunction(() => window.LCNDA_EXT?.rangerTrouve && window.LCNDA_APP?.state?.hasRendered); await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('document')); await p.waitForSelector('.rgx-page[data-rgx-part=document]');
            assert.strictEqual(await p.evaluate(() => window.LCNDA_APP.state.listType), 'ranger_trouve'); assert.strictEqual(await p.locator('[data-rgx-go]').count(), PARTS.length);
            for (const [part] of [...PARTS, PARTS[0]]) { if (await p.locator(`[data-rgx-go=${part}][aria-selected=true]`).count() === 0) await p.click(`[data-rgx-go=${part}]`); await p.waitForFunction(k => { const s = document.querySelector(`.rgx-page[data-rgx-part=${k}] [data-rgx-body]`); return s && s.textContent.trim().length > 40 && !s.querySelector('.loading-screen, .ui-spinner'); }, part); await p.waitForTimeout(300); await fits(part); await shot(part); }
        });
        await t(`${w} px : la dernière partie ouverte se retrouve ; ⌘K et « Je veux… » y mènent ; aucune erreur`, async () => {
            await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('trouvailles')); await p.waitForSelector('.rgx-page[data-rgx-part=trouvailles]'); await B.go('#dashboard'); await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open()); await p.waitForSelector('.rgx-page[data-rgx-part=trouvailles]');
            const found = await p.evaluate(() => window.LCNDA_EXT.quickSearchProviders.flatMap(f => { try { const r = f('ranger trouve'); return Array.isArray(r) ? r : []; } catch (_) { return []; } }).filter(x => /document|registre|trouvailles/i.test(x.label)).length); assert.ok(found >= 3, `⌘K : ${found}`); assert.ok(await p.evaluate(() => (window.LCNDA_EXT.intentsHand || []).length > 0)); assert.deepStrictEqual(errors, []);
        });
        /* 🗂 Tout d'un coup : des photos, un tableau, un PDF, une page web et une police, donnés ensemble et mélangés */
        const jpg = await p.evaluate(() => [0, 1, 2, 3].map(n => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, 300, 400); x.fillStyle = '#222'; for (let i = 0; i < 12; i++) x.fillRect(30, 40 + i * 26, 120 + ((i * 53 + n * 31) % 110), 3); return c.toDataURL('image/jpeg', .8).split(',')[1]; }));
        const donnes = [3196, 3197, 3198, 3199].map((n, i) => ({name: `IMG_${n}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(jpg[i], 'base64')}));
        const csv = {name: 'Noms du registre.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeffNom;Prénom;Photo\nMAZAUD;Jean;3196\nLACOMBE;Pierre;3197\nDURAND;Marie;3197\nVALOMBRE;Léonard;3199\n')};
        const page = {name: 'page.html', mimeType: 'text/html', buffer: Buffer.from('<!doctype html><meta charset="utf-8"><title>Le registre</title><h1>Le registre de Tulle en 1851</h1><figure><img src="photos/IMG_3199.jpg"><figcaption>Léonard VALOMBRE, tisserand à Tulle</figcaption></figure><p>Cette page montre les photos du registre, une par une, avec ce que l’on sait de chacun.</p>')};
        const etapes = () => p.evaluate(() => [...document.querySelectorAll('.rgx-etape')].map(x => x.innerText.replace(/\s+/g, ' ')));
        await t(`${w} px : 🗂 Tout d’un coup : l’app trie, dit l’ordre, et ne se sert pas d’une année comme d’une photo`, async () => {
            await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('ensemble')); await p.waitForSelector('[data-ens-depot]');
            await p.setInputFiles('[data-ens-in]', [page, donnes[2], csv, pdf(['Le registre de Tulle\nJean MAZAUD, sabotier, est inscrit sur la photo 3196.', 'Pierre LACOMBE figure sur les photos 3197 et 3198.']), ...donnes.filter((_, i) => i !== 2), {name: 'police.woff2', mimeType: 'font/woff2', buffer: Buffer.from('x')}]);
            await p.waitForSelector('.rgx-etape'); const E = await etapes(); assert.strictEqual(E.length, 3, E.join(' / ')); assert.match(E[0], /recueil.*4 photos.*Noms du registre\.csv/); const P2 = E.find(x => /Étude\.pdf/.test(x)), W = E.find(x => /page\.html/.test(x)); assert.match(P2, /2 pages.*3196, 3197, 3198/); assert.match(W, /parle de tes photos \(3199…\)/); assert.ok(!/1851/.test(W), 'une année n’est pas une photo');
            assert.match(await p.textContent('.rgx-tri'), /Je ne m’en sers pas.*police\.woff2/); await fits('trié'); await shot('ensemble');
        });
        await t(`${w} px : la première étape ouvre le recueil avec ces fichiers ; la barre rappelle les autres étapes`, async () => {
            await p.click('[data-ens-go="0"]'); await p.waitForSelector('.rgx-page[data-rgx-part=registre] .rgt'); await p.waitForFunction(() => /C’est lu/.test(document.querySelector('#rgt-lu')?.textContent || '')); assert.strictEqual(await p.locator('[data-rgx-plan] [data-ens-go]').count(), 3); assert.match(await p.textContent('[data-rgx-plan]'), /Le recueil/); await fits('barre des étapes');
        });
        await t(`${w} px : jusqu’au bout : le recueil se fait, l’étape est cochée ; le PDF s’ouvre avec les photos de ce recueil ; sur une photo, ce qu’en dit le PDF, et sa page`, async () => {
            const suite = async () => { await p.click('#rgt-suiv'); await p.waitForTimeout(250); };
            await suite(); await suite(); assert.match(await p.textContent('#rgt-suiv'), /Fabriquer/); await p.click('#rgt-suiv'); await p.waitForSelector('#rgt-fait:not([hidden])', {timeout: 60000}); assert.match(await p.textContent('[data-rgx-plan] [data-ens-go="0"]'), /✓/, 'la première étape est cochée');
            const i = await p.evaluate(() => window.LCNDA_EXT.rangerEnsemble.plan().steps.findIndex(x => x.e?.pdf)); await p.click(`[data-rgx-plan] [data-ens-go="${i}"]`); await p.waitForSelector('.pct-bilan', {timeout: 60000}); await p.waitForFunction(() => /sont dans l’app/.test(document.querySelector('.pct-bilan')?.textContent || ''), null, {timeout: 30000});
            const bilan = await p.textContent('.pct-bilan'); assert.match(bilan, /cite 3 photos\. 3 sont dans l’app \(/, bilan); assert.strictEqual(await p.locator('.pct-grille img').count(), 3); await fits('le PDF et ses photos'); await shot('pdf-photos');
            await p.waitForFunction(k => /✓/.test(document.querySelector(`[data-rgx-plan] [data-ens-go="${k}"]`)?.textContent || ''), i);
            await p.click('.pct-grille [data-pct-voir] >> nth=2'); await p.waitForSelector('#lightbox[open] .pct-dit .pct-un'); const dit = await p.textContent('#lightbox .pct-dit'); assert.match(dit, /Pierre LACOMBE figure sur les photos 3197 et 3198/, dit); assert.match(dit, /p\. 2/);
            await p.click('#lightbox .pct-dit [data-pct-page]'); await p.waitForFunction(() => { const X = window.LCNDA_EXT.documentLu; return !document.querySelector('#lightbox[open]') && X?.D?.step === 2 && /LACOMBE/.test(document.querySelector('.dlu')?.innerText || ''); }, null, {timeout: 20000}); await fits('la page du PDF'); await shot('page-du-pdf');
            assert.deepStrictEqual(errors, []);
        });
        await t(`${w} px : depuis le recueil déjà créé, il suffit du PDF et de la page web : les photos sont celles du recueil ; un tableau donné là met ses noms à jour`, async () => {
            const rc = Number((await B.sql("SELECT r.id FROM recueils r JOIN recueil_images i ON i.recueil_id=r.id JOIN media m ON m.id=i.media_id WHERE m.title LIKE '%3199%' ORDER BY r.id DESC LIMIT 1"))[0][0]);
            await B.go('#recueils/' + rc); await p.click('.h-rc-one .page-header [data-rgx-open]'); await p.waitForSelector('.rgx-pour'); assert.match(await p.textContent('.rgx-pour'), /Avec les photos du recueil/); await p.waitForFunction(() => /4 photos déjà là/.test(document.querySelector('.rgx-pour')?.textContent || ''));
            await p.setInputFiles('[data-ens-in]', [page]); await p.waitForSelector('.rgx-etape'); assert.strictEqual((await etapes()).length, 1); assert.match((await etapes())[0], /3199/); await p.click('[data-ens-go="0"]'); await p.waitForSelector('.pct-bilan', {timeout: 60000}); await p.waitForFunction(() => /1 est dans l’app/.test(document.querySelector('.pct-bilan')?.textContent || ''), null, {timeout: 30000});
            await B.go('#recueils/' + rc); await p.click('.h-rc-one .page-header [data-rgx-open]'); await p.waitForSelector('.rgx-pour');
            await p.setInputFiles('[data-ens-in]', [{...csv, name: 'Noms, deuxième version.csv', buffer: Buffer.from(csv.buffer.toString('utf8') + 'GRANDVAL;Rose;3198\n')}]); await p.waitForSelector('.rgx-etape'); await p.click('[data-ens-go="0"]'); await p.waitForFunction(() => /nouvelle|ligne/.test(document.querySelector('.rgt [data-pan="5"]:not([hidden])')?.textContent || ''), null, {timeout: 30000}); await fits('le tableau mis à jour'); await shot('mise-a-jour'); assert.deepStrictEqual(errors, []);
        });
        await t(`${w} px : le bouton est dans une enquête et dans un recueil déjà créés, et sait d’où il vient ; un tableau et des photos importés ensemble le proposent`, async () => {
            const inv = Number((await B.sql('SELECT id FROM investigations ORDER BY id LIMIT 1'))[0][0]), rc = Number((await B.sql('SELECT id FROM recueils ORDER BY id LIMIT 1'))[0][0]);
            await p.evaluate(i => window.LCNDA_EXT.openInvestigation(i), inv); await p.click('.investigation-detail .page-header [data-rgx-open]'); await p.waitForSelector('.rgx-pour'); assert.match(await p.textContent('.rgx-pour'), /Tout ira dans l’enquête/);
            await B.go('#recueils/' + rc); await p.click('.h-rc-one .page-header [data-rgx-open]'); await p.waitForSelector('.rgx-pour'); assert.match(await p.textContent('.rgx-pour'), /Avec les photos du recueil/); assert.strictEqual(await p.locator('.rgx-etape').count(), 0, 'un autre départ : la liste précédente ne reste pas'); await fits('depuis un recueil');
            await p.click('[data-ens=libre]'); await p.waitForFunction(() => !document.querySelector('.rgx-pour'));
            await B.go('#documents'); await p.waitForSelector('[data-ong-import]'); await p.waitForSelector('.page-header [data-rgx-open]');
            assert.strictEqual(await p.evaluate(() => ['a.jpg|b.pdf', 'a.jpg|b.jpg', 'b.html|c.xlsx', 'b.pdf'].map(x => window.LCNDA_EXT.rangerTrouve.meles(x.split('|').map(name => ({name})))).join()), 'true,false,true,false');
        });
        await B.stop();
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout passe.'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
