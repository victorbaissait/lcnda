#!/usr/bin/env node
/* 📦 Garder et transmettre, 🔎 chercher par le sens (maquette docs/design/ce-qui-manque.html) :
 *  1. 💾 clé USB : portableDataDir (electron/main.js) — portable.txt ou LCNDA-donnees à côté du programme (Windows portable, Mac .app,
 *     Linux AppImage), rien sinon, et jamais pendant les essais (CARNET_USER_DATA_DIR) ;
 *  2. 🕊 Transmettre : transm_plan (GET n'écrit rien), transm_save, transm_done + ↶ ; la page des Réglages (6 éléments du paquet,
 *     « Sans les vivants » coché, la sauvegarde complète décochée), l'enregistrement tout seul, la fenêtre « 💾 Préparer une clé USB » ;
 *  3. 🗓 jp_changes : « du … au … », regroupé par personne, sans les vivants (ligne laissée de côté, nom retiré) ou avec ; le cadre
 *     du Journal des modifications ;
 *  4. 🧠 par le sens avec un FAUX Ollama (127.0.0.1) : case désactivée avec sa phrase, ⤓ le modèle (avancement), ↻ l'index,
 *     « mort à la guerre » trouve « tombé au champ d'honneur », la case dans Tout chercher ;
 *  5. 390 px, sombre : rien ne déborde ; aucune erreur.
 * Base : tests/prendre-depuis-seed.js.   node tests/test-manques-garder.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

/* ── 1. le mode portable, sans Electron ── */
const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
const fnSrc = (mainSrc.match(/function portableDataDir\([\s\S]*?\n}\n/) || [])[0];

/* ── un faux Ollama : des « sens » rangés par mots (guerre, moulin…) ── */
const CONCEPTS = [['guerre', 'champ', 'honneur', 'soldat', 'front', 'tombé', 'tué', 'mort', 'bataille', 'verdun'], ['moulin', 'meunier', 'farine', 'grain'], ['mariage', 'noces', 'épouse', 'marié']];
const vec = text => { const w = String(text).toLowerCase().normalize('NFC').split(/[^a-zàâäéèêëïîôöùûüç]+/); const v = CONCEPTS.map(c => w.filter(x => c.includes(x)).length); v.push(0.05); return v; };
let pulled = false;
const fake = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
        const j = body ? JSON.parse(body) : {}, send = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
        if (req.url === '/api/version') return send({version: '0.0-essai'});
        if (req.url === '/api/tags') return send({models: pulled ? [{name: 'bge-m3:latest'}] : []});
        if (req.url === '/api/pull') { res.setHeader('Content-Type', 'application/x-ndjson'); let n = 0; const tick = () => { n++; res.write(JSON.stringify({status: 'pulling', total: 100, completed: n * 25}) + '\n'); if (n < 4) setTimeout(tick, 150); else { pulled = true; res.end(JSON.stringify({status: 'success'}) + '\n'); } }; return tick(); }
        if (req.url === '/api/embed') return send({model: j.model, embeddings: (j.input || []).map(vec)});
        res.statusCode = 404; send({error: 'inconnu'});
    });
});

(async () => {
    await t('1. 💾 portableDataDir : à côté du programme seulement', async () => {
        assert.ok(fnSrc, 'portableDataDir introuvable dans electron/main.js');
        const f = new Function('path', fnSrc + '\nreturn portableDataDir;')(path.posix);
        const has = set => p => set.includes(p);
        assert.strictEqual(f('/media/cle/lcnda/lcnda', 'linux', {}, has(['/media/cle/lcnda/portable.txt'])), '/media/cle/lcnda/LCNDA-donnees');
        assert.strictEqual(f('/tmp/.mount_x/lcnda', 'linux', {APPIMAGE: '/media/cle/LCNDA.AppImage'}, has(['/media/cle/LCNDA-donnees'])), '/media/cle/LCNDA-donnees');
        assert.strictEqual(f('/Volumes/CLE/LCNDA.app/Contents/MacOS/LCNDA', 'darwin', {}, has(['/Volumes/CLE/portable.txt'])), '/Volumes/CLE/LCNDA-donnees');
        assert.strictEqual(f('/tmp/x/LCNDA.exe', 'win32', {PORTABLE_EXECUTABLE_DIR: '/E'}, has(['/E/portable.txt'])), '/E/LCNDA-donnees');
        assert.strictEqual(f('/usr/lib/lcnda/lcnda', 'linux', {}, has([])), '', 'sans repère : rien ne change');
        assert.strictEqual(f('/media/cle/lcnda', 'linux', {CARNET_USER_DATA_DIR: '/tmp/e'}, has(['/media/portable.txt'])), '', 'les essais passent avant');
        assert.ok(/PORTABLE_DIR \|\| path\.join\(app\.getPath\('appData'\)/.test(mainSrc), 'userData suit le dossier portable');
    });

    await new Promise(r => fake.listen(0, '127.0.0.1', r));
    process.env.LCNDA_OLLAMA_URL = `http://127.0.0.1:${fake.address().port}`;
    const {start, sleep} = require('./prendre-depuis-seed.js');
    const B = await start();
    const p = B.page;
    const post = (x, body) => p.evaluate(([y, b]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: b}), [x, body]);
    const errs = [];
    p.on('pageerror', e => errs.push(String(e.message || e)));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile|net::/i.test(m.text())) errs.push(m.text()); });
    const tab = async name => { await p.evaluate(n => { const A = window.LCNDA_APP; A.state.maintenanceTab = n; A.setModule('maintenance'); }, name); await sleep(400); };
    try {
        await t('2a. 🕊 transm_plan (lecture), transm_save, transm_done et ↶', async () => {
            const r0 = await B.api('transm_plan');
            assert.strictEqual(r0.plan.successor, ''); assert.strictEqual(r0.plan.no_living, true); assert.ok(!r0.plan.parts.includes('backup'));
            const r1 = await post('transm_save', {plan: {...r0.plan, successor: 'Claire VALOMBRE', link: 'ma nièce', parts: ['gedzip', 'readme', 'bidon'], depot: 'ad'}});
            assert.deepStrictEqual(r1.plan.parts, ['gedzip', 'readme']); assert.strictEqual(r1.plan.depot, 'ad');
            const r2 = await post('transm_done', {}); assert.ok(r2.plan.last_made);
            const r3 = await post('transm_done', {undo: ''}); assert.strictEqual(r3.plan.last_made, '');
            assert.strictEqual((await B.api('transm_plan')).plan.successor, 'Claire VALOMBRE');
        });
        await t('2b. 🕊 la page : 6 éléments, sans les vivants, enregistré tout seul, clé USB', async () => {
            await tab('transmettre');
            await p.waitForSelector('[data-tm-page] [data-tm-part]', {timeout: 20000});
            assert.strictEqual(await p.$$eval('[data-tm-part]', a => a.length), 6);
            assert.ok(await p.$eval('[data-tm="no_living"]', x => x.checked));
            assert.ok(!(await p.$eval('[data-tm-part="backup"]', x => x.checked)));
            assert.ok(await p.$eval('[data-tm="successor"]', x => x.value === 'Claire VALOMBRE'));
            await p.fill('[data-tm="where"]', 'une clé dans le secrétaire');
            await p.waitForFunction(() => /Enregistré/.test(document.querySelector('[data-tm-saved]')?.textContent || ''), null, {timeout: 6000});
            assert.strictEqual((await B.api('transm_plan')).plan.where, 'une clé dans le secrétaire');
            const readme = await p.evaluate(() => new Promise(res => { const orig = URL.createObjectURL; URL.createObjectURL = b => { b.text().then(res); URL.createObjectURL = orig; return orig.call(URL, b); }; document.querySelector('[data-tm-do="readme"]').click(); }));
            assert.ok(/LISEZ-MOI|GEDCOM/.test(readme) && !/Claire VALOMBRE/.test(readme), 'le nom n’est pas dans le LISEZ-MOI au départ');
            await p.click('[data-tm-do="usb"]');
            await p.waitForSelector('dialog[open] .tm-usb-steps li', {timeout: 6000});
            assert.ok(/portable\.txt/.test(await p.$eval('dialog[open]', d => d.textContent)));
            await p.click('dialog[open] [data-h-close]');
        });
        await t('3. 🗓 jp_changes : par personne, sans les vivants', async () => {
            const vivant = await post('save_person', {first_name: 'Paulette', last_name: 'VALOMBRE', gender: 'female', living_status: 'living'});
            const mort = await post('save_person', {first_name: 'Firmin', last_name: 'LACOMBE', gender: 'male', living_status: 'deceased'});
            const vid = Number(vivant.id || vivant.result?.id || vivant.person?.id), mid = Number(mort.id || mort.result?.id || mort.person?.id);
            assert.ok(vid && mid, JSON.stringify(vivant).slice(0, 200));
            await post('add_note', {person_id: mid, title: 'Souvenir', body: 'Firmin est tombé au champ d’honneur à Verdun en 1916.'});
            await post('add_note', {person_id: vid, title: 'Moulin', body: 'Paulette tenait le moulin du village avec le meunier.'});
            const today = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
            const a = await B.api('jp_changes', {from: today, to: today, no_living: '1'});
            const names = a.groups.map(g => g.name);
            assert.ok(names.includes('Firmin LACOMBE'), names.join(','));
            assert.ok(!names.some(n => /Paulette/.test(n)) && !JSON.stringify(a).includes('Paulette VALOMBRE'), 'le vivant ne sort pas');
            assert.ok(a.left_out >= 2, 'lignes laissées de côté : ' + a.left_out);
            const b = await B.api('jp_changes', {from: today, to: today, no_living: '0'});
            assert.ok(b.groups.some(g => /Paulette/.test(g.name)));
            await tab('changes');
            await p.waitForSelector('[data-jp] .jp-open summary', {timeout: 20000});
            await p.click('[data-jp] .jp-open summary');
            await p.click('[data-jp-range="month"]');
            await p.waitForSelector('[data-jp] .jp-group', {timeout: 10000});
            const txt = await p.$eval('[data-jp-res]', x => x.textContent);
            assert.ok(/Firmin LACOMBE/.test(txt) && !/Paulette/.test(txt), txt.slice(0, 300));
        });
        await t('4. 🧠 par le sens : phrase claire, ⤓ modèle, ↻ index, recherche', async () => {
            const s0 = await B.api('sens_status');
            assert.strictEqual(s0.ready, false); assert.ok(/modèle/.test(s0.reason), s0.reason);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.module = ''; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await sleep(600);
            await p.waitForSelector('[data-sens-opt] [data-sens-on]', {timeout: 20000});
            await p.waitForFunction(() => (document.querySelector('[data-sens-why]')?.textContent || '').length > 10, null, {timeout: 8000});
            assert.ok(await p.$eval('[data-sens-on]', x => x.disabled));
            const {id} = await post('sens_pull_start', {model: 'bge-m3'});
            p.evaluate(i => window.LCNDA_APP.api('sens_pull_run', {}, {method: 'POST', body: {id: i}}), id).catch(() => {});
            let j = {}; for (let k = 0; k < 40 && j.state !== 'done'; k++) { await sleep(250); j = await B.api('sens_pull_job', {id}); }
            assert.strictEqual(j.state, 'done', JSON.stringify(j));
            let s = await B.api('sens_status'); assert.ok(s.ready && s.left > 0, JSON.stringify(s).slice(0, 300));
            for (let k = 0; k < 50 && s.left > 0; k++) { const r = await post('sens_index_step', {model: 'bge-m3', batch: 32}); s = {...s, left: r.left}; }
            assert.strictEqual(s.left, 0);
            const r = await B.api('sens_search', {q: 'mort à la guerre'});
            assert.ok(r.results.length && /champ d’honneur/.test(r.results[0].snippet), JSON.stringify(r.results.slice(0, 2)));
            // la case, dans Tout chercher
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.module = ''; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await sleep(400);
            await p.evaluate(() => window.LCNDA_EXT.sensSearch.status() && null);
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.module = ''; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await sleep(600);
            await p.waitForFunction(() => document.querySelector('[data-sens-on]') && !document.querySelector('[data-sens-on]').disabled, null, {timeout: 10000});
            await p.check('[data-sens-on]');
            await p.fill('[data-tc-form] input[name=q]', 'soldat tué au front');
            await p.press('[data-tc-form] input[name=q]', 'Enter');
            await p.waitForSelector('[data-sens-res] .sens-list li', {timeout: 10000});
            assert.ok(/Souvenir/.test(await p.$eval('[data-sens-res] .sens-list li', x => x.textContent)));
        });
        await t('5. 390 px, sombre : rien ne déborde ; aucune erreur', async () => {
            await p.setViewportSize({width: 390, height: 800});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            for (const name of ['transmettre', 'changes']) {
                await tab(name); await sleep(600);
                const over = await p.evaluate(() => [...document.querySelectorAll('[data-tm-page] *, [data-jp] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5));
                assert.deepStrictEqual(over, [], name);
            }
            const bg = await p.$eval('[data-jp]', e => getComputedStyle(e).backgroundColor);
            assert.ok(bg !== 'rgb(255, 255, 255)', 'fond sombre : ' + bg);
            assert.deepStrictEqual(errs, []);
        });
    } finally { await B.stop(); fake.close(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
