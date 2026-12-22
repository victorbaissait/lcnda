'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔒 Trésors tirés au hasard : jamais une personne vivante ou confidentielle, quel que soit le tirage.
 *   node tests/test-tresors-confidentiel-hasard.js
 * Arbre d'essai : tests/tresors-creer-mon-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD et ses parents vivants,
 * Catherine VALOMBRE confidentielle ; chaque fiche cachée a un nom à elle, sans homonyme public).
 *  - un trésor à moi (assets/js/heritage-tresors-mes.js) plein de morceaux au hasard (quiz, question, devinette, listes, portraits,
 *    galerie, frise, nuage de mots, texte « {au hasard: …} », trésors de l'app posés tels quels) dessiné avec 200 graines :
 *    en partage / impression (out) puis en mode consultation (kiosque) ;
 *  - en consultation : les quiz des Trésors (📺 Le quiz du repas, ext.tresorQuiz ; 🏁 La course des générations, ext.L28c)
 *    tirés 200 fois, et l'arbre servi (tresor_tree) sans aucune fiche cachée ;
 *  - jamais un nom caché dans le texte, ni dans un attribut (alt, title, aria-label, data-…), ni un lien vers sa fiche.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-hasard-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
const SEEDS = Number(process.env.TCH_SEEDS) || 200;
let failed = 0, count = 0, srv = null;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { try { srv?.kill(); } catch (_) {} try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exitCode = failed ? 1 : 0; };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-creer-mon-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    // un contrôle fait DANS la page (aucun objet Playwright ne sort) → une liste de fuites (chaînes) ; posé avant le chargement (addInitScript), car la page refuse eval (🛡 CSP)
        const leaksIn = `(host, words, ids) => {
            const out = [], low = s => String(s || '').toLowerCase();
            const txt = low(host.innerText + ' ' + host.textContent);
            words.forEach(w => { if (txt.includes(low(w))) out.push('texte : ' + w); });
            host.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => { const v = low(a.value); words.forEach(w => { if (v.includes(low(w))) out.push('attribut ' + el.tagName.toLowerCase() + '[' + a.name + '] : ' + w); }); }));
            host.querySelectorAll('[data-h-person]').forEach(b => { if (ids.includes(Number(b.dataset.hPerson))) out.push('lien vers la fiche ' + b.dataset.hPerson); });
            return out;
        }`;
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        let page = null;
        const newPage = async () => {
            if (page) await page.close().catch(() => {});
            page = await ctx.newPage();
            await page.addInitScript({ content: 'window.__lcndaLeaksIn = ' + leaksIn + ';' });
            page.on('pageerror', e => errors.push(e.message));
            page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        };
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorMes && window.LCNDA_EXT.tresorQuiz && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await newPage(); await boot();

        // les fiches cachées (vivantes, confidentielles, vivantes probables) et leurs noms, lus hors consultation
        let hidden = null, mineId = 0;
        await t('l’arbre d’essai : des vivants et une fiche confidentielle, chacun avec un nom sans homonyme public', async () => {
            hidden = await page.evaluate(async () => {
                const tr = await window.LCNDA_EXT.tresors.T.tree(true), key = p => `${p.first} ${p.last}`.toLowerCase();
                const hid = tr.people.filter(p => p.living || p.priv || p.sh);
                return { ids: hid.map(p => p.id), names: hid.map(p => ({ full: `${p.first} ${p.last}`, rev: `${p.last} ${p.first}`, name: p.name, priv: !!p.priv, homonyms: tr.people.filter(q => q.id !== p.id && key(q) === key(p)).length })) };
            });
            assert.ok(hidden.names.some(n => n.priv && n.full === 'Catherine VALOMBRE'), JSON.stringify(hidden.names));
            assert.ok(hidden.names.some(n => n.full === 'Léa MAZAUD'), JSON.stringify(hidden.names));
            for (const n of hidden.names) assert.equal(n.homonyms, 0, `${n.full} a un homonyme public : le test ne saurait pas dire si c’est une fuite`);
        });
        const words = () => [...new Set(hidden.names.flatMap(n => [n.full, n.rev, n.name]).filter(s => s && s.length > 3))];

        await t('un trésor à moi plein de morceaux tirés au hasard (quiz, devinette, listes, portraits, trésors de l’app tels quels)', async () => {
            mineId = await page.evaluate(async () => {
                const M = window.LCNDA_EXT.tresorMes; await M.ready();
                const P = (k, extra = {}) => M.newPiece(k, extra);
                const rnd = { sort: 'random', who: 'all', filters: [], dir: 'asc', more: false };
                const pieces = [
                    P('quiz', { src: { ...rnd, limit: 500 }, opts: { n: 10 } }), P('question', { src: { ...rnd, limit: 500 } }), P('riddle', { src: { ...rnd, limit: 500 } }),
                    P('people', { src: { ...rnd, limit: 40 } }), P('portraits', { src: { ...rnd, limit: 40 } }), P('gallery', { src: { ...rnd, limit: 40 } }),
                    P('events', { src: { ...rnd, limit: 40 } }), P('timeline', { src: { ...rnd, limit: 40 } }), P('words', { src: { ...rnd, limit: 60 } }), P('record', { src: { ...rnd } }),
                    P('text', { opts: { text: '{au hasard: Il était une fois | Jadis | Autrefois}, {prénom} {nom}.' } }), P('person'),
                    ...['gazette', 'aton-age', 'coincidences', 'memory-lieux'].map(key => P('feature', { opts: { key } })),
                ];
                const it = await M.save({ id: 0, name: 'Hasard DURAND', icon: '🎲', data: { ...M.blank(), dailyRandom: false, refresh: 'open', about: { mode: 'base' }, pieces } });
                return it.id;
            });
            assert.ok(mineId > 0);
        });

        // 200 graines : Math.random aussi est rejoué pour chaque graine (les trésors de l'app posés tels quels)
        const drawMine = (o) => page.evaluate(async ({ id, seeds, words, ids, leaksIn, out }) => {
            const M = window.LCNDA_EXT.tresorMes; await M.ready(true);
            const it = M.byId(id), check = window.__lcndaLeaksIn, real = Math.random, found = [];
            const host = document.createElement('div'); host.dataset.tmOut = ''; document.body.appendChild(host);
            let quizzes = 0, riddles = 0;
            try {
                for (let s = 0; s < seeds; s++) {
                    let a = (s + 1) * 2654435761 >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
                    await M.renderInto(host, it, { out, seed: s * 7919 + 13 });
                    quizzes += host.querySelectorAll('.tm-q').length; riddles += host.querySelectorAll('[data-tm-riddle]').length;
                    check(host, words, ids).forEach(l => found.push(`graine ${s} : ${l}`));
                    if (found.length > 20) break;
                }
            } finally { Math.random = real; host.remove(); }
            return { found, quizzes, riddles };
        }, { id: mineId, seeds: SEEDS, words: words(), ids: hidden.ids, leaksIn, out: o.out });

        await t(`🖨 partage / impression : ${SEEDS} tirages, aucun nom caché (texte, attributs, liens)`, async () => {
            const res = await drawMine({ out: true });
            assert.deepEqual(res.found, []);
            assert.ok(res.quizzes > SEEDS, `des questions ont bien été tirées (${res.quizzes})`); assert.ok(res.riddles > 0);
        });

        await t('📺 Le quiz du repas : la fiche confidentielle reste de côté, sauf si on coche la case', async () => {
            const res = await page.evaluate(async seeds => {
                const E = window.LCNDA_EXT, T = E.tresors.T, tr = await T.tree(true), low = s => String(s || '').toLowerCase(), w = 'catherine valombre';
                let off = 0, on = 0;
                for (let s = 0; s < seeds; s++) { if (low(JSON.stringify(E.tresorQuiz.quizQuestions(T, tr, 15, s + 1))).includes(w)) off++; if (low(JSON.stringify(E.tresorQuiz.quizQuestions(T, tr, 15, s + 1, { priv: true }))).includes(w)) on++; }
                return { off, on };
            }, SEEDS);
            assert.equal(res.off, 0, 'case décochée : jamais la fiche confidentielle');
            assert.ok(res.on > 0, 'case cochée : la fiche confidentielle peut sortir');
            await page.evaluate(() => window.LCNDA_APP.setModule('tresors'));
            await page.waitForSelector('#workspace .h-tr-grid', { timeout: 15000 });
            await page.evaluate(() => window.LCNDA_EXT.tresors.open('quiz-tv'));
            await page.waitForSelector('[data-qz-form] [data-qz-priv]', { timeout: 15000 });
            assert.equal(await page.$eval('[data-qz-form] [data-qz-priv]', i => i.checked), false, 'décochée au départ');
        });

        await t('consultation (kiosque) : on y entre', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true);
            await newPage(); await boot(); await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 15000 });
        });

        await t('consultation : l’arbre servi aux Trésors ne contient aucune fiche cachée (ni par son numéro, ni par son nom)', async () => {
            const tr = await page.evaluate(() => window.LCNDA_APP.api('tresor_tree').then(d => JSON.stringify(d)));
            const d = JSON.parse(tr), ids = new Set(d.people.map(p => p.id));
            hidden.ids.forEach(id => assert.equal(ids.has(id), false, `fiche ${id} servie en consultation`));
            d.people.forEach(p => { assert.ok(!p.living && !p.priv && !p.sh, `fiche ${p.id} vivante ou confidentielle servie`); hidden.ids.forEach(h => assert.ok(p.father !== h && p.mother !== h, `lien vers ${h}`)); });
            d.families.forEach(f => [f.a, f.b, ...f.children].forEach(x => assert.ok(!hidden.ids.includes(x), `couple ${f.id} → ${x}`)));
            d.events.forEach(e => assert.ok(!hidden.ids.includes(e.p), `événement de ${e.p}`));
            words().forEach(w => assert.ok(!tr.toLowerCase().includes(w.toLowerCase()), `« ${w} » dans l’arbre servi`));
        });

        await t(`consultation : le trésor à moi, ${SEEDS} tirages, aucun nom caché`, async () => {
            const res = await drawMine({ out: false }); // en consultation, RO() suffit : out vient tout seul
            assert.deepEqual(res.found, []);
            assert.ok(res.quizzes > SEEDS, `des questions ont bien été tirées (${res.quizzes})`);
        });

        await t(`consultation : 📺 Le quiz du repas et 🏁 La course des générations, ${SEEDS} tirages, aucun nom caché`, async () => {
            const res = await page.evaluate(async ({ seeds, words }) => {
                const E = window.LCNDA_EXT, T = E.tresors.T, tr = await T.tree(true), found = [], low = s => String(s || '').toLowerCase();
                const scan = (s, what, txt) => words.forEach(w => { if (low(txt).includes(low(w))) found.push(`graine ${s} ${what} : ${w}`); });
                let n = 0; const real = Math.random;
                try {
                    for (let s = 0; s < seeds; s++) {
                        const qs = E.tresorQuiz.quizQuestions(T, tr, 15, s + 1); n += qs.length; scan(s, 'quiz du repas', JSON.stringify(qs)); scan(s, 'quiz du repas (case forcée)', JSON.stringify(E.tresorQuiz.quizQuestions(T, tr, 15, s + 1, { priv: true })));
                        if (E.L28c?.questions) { const R = T.rng(s + 1); const cq = E.L28c.questions(T, tr, R); n += cq.length; scan(s, 'course', JSON.stringify(cq)); }
                    }
                } finally { Math.random = real; }
                return { found, n };
            }, { seeds: SEEDS, words: words() });
            assert.deepEqual(res.found, []); assert.ok(res.n > SEEDS, String(res.n));
        });

        await t('consultation : 📺 Le quiz du repas n’offre pas la case des fiches confidentielles', async () => {
            await page.evaluate(() => window.LCNDA_APP.setModule('tresors'));
            await page.waitForSelector('#workspace .h-tr-grid', { timeout: 15000 });
            await page.evaluate(() => window.LCNDA_EXT.tresors.open('quiz-tv'));
            await page.waitForSelector('[data-qz-form]', { timeout: 15000 });
            assert.equal(await page.$('[data-qz-form] [data-qz-priv]'), null);
        });

        await t('consultation : la page du trésor ouverte dans ✨ Trésors, aucun nom caché', async () => {
            await page.evaluate(() => window.LCNDA_APP.setModule('tresors'));
            await page.waitForSelector('#workspace .h-tr-grid', { timeout: 15000 });
            await page.evaluate(id => window.LCNDA_EXT.tresors.open('mt-' + id), mineId);
            await page.waitForSelector(`[data-tr-page="mt-${mineId}"] .tm-blk`, { timeout: 15000 });
            await page.waitForFunction(id => !document.querySelector(`[data-tr-page="mt-${id}"] .tm-async`) || ![...document.querySelectorAll(`[data-tr-page="mt-${id}"] .tm-async`)].some(e => e.querySelector('.ui-spinner, .spinner')), mineId, { timeout: 15000 }).catch(() => {});
            const found = await page.evaluate(({ id, words, ids, leaksIn }) => window.__lcndaLeaksIn(document.querySelector(`[data-tr-page="mt-${id}"]`), words, ids), { id: mineId, words: words(), ids: hidden.ids, leaksIn });
            assert.deepEqual(found, []);
            await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
        });

        await t('aucune erreur dans la page', async () => { assert.deepEqual(errors.filter(e => !/favicon|ResizeObserver/.test(e)), []); });
    } finally { await browser.close(); finish(); }
})().catch(e => { console.error(e); failed++; finish(); });
