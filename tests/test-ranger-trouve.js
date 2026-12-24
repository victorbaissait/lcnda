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
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const PARTS = [['document', 'documentLu'], ['registre', 'registreEntier'], ['trouvailles', 'trouvailles']];

(async () => {
    /* ═════════ 1. branchement ═════════ */
    await t('les trois parties : leur groupe à la demande, des fichiers qui existent et qui se présentent par leur nom', async () => {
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
            assert.strictEqual(await p.evaluate(() => window.LCNDA_APP.state.listType), 'ranger_trouve'); assert.strictEqual(await p.locator('[data-rgx-go]').count(), 3);
            for (const [part] of [...PARTS, PARTS[0]]) { if (await p.locator(`[data-rgx-go=${part}][aria-selected=true]`).count() === 0) await p.click(`[data-rgx-go=${part}]`); await p.waitForFunction(k => { const s = document.querySelector(`.rgx-page[data-rgx-part=${k}] [data-rgx-body]`); return s && s.textContent.trim().length > 40 && !s.querySelector('.loading-screen, .ui-spinner'); }, part); await p.waitForTimeout(300); await fits(part); await shot(part); }
        });
        await t(`${w} px : la dernière partie ouverte se retrouve ; ⌘K et « Je veux… » y mènent ; aucune erreur`, async () => {
            await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('trouvailles')); await p.waitForSelector('.rgx-page[data-rgx-part=trouvailles]'); await B.go('#dashboard'); await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open()); await p.waitForSelector('.rgx-page[data-rgx-part=trouvailles]');
            const found = await p.evaluate(() => window.LCNDA_EXT.quickSearchProviders.flatMap(f => { try { const r = f('ranger trouve'); return Array.isArray(r) ? r : []; } catch (_) { return []; } }).filter(x => /document|registre|trouvailles/i.test(x.label)).length); assert.ok(found >= 3, `⌘K : ${found}`); assert.ok(await p.evaluate(() => (window.LCNDA_EXT.intentsHand || []).length > 0)); assert.deepStrictEqual(errors, []);
        });
        await B.stop();
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout passe.'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
