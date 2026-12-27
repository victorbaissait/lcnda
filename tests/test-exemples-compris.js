'use strict';
/**
 * Ce que l'app donne en exemple, elle doit le comprendre, dans toutes les langues :   node tests/test-exemples-compris.js
 *  1. sans navigateur : les exemples affichés par la 🧮 Calculette (dont « e^(iπ) ») passent tous dans son moteur ;
 *     l'exemple de « Créer un panier par une recherche » est lu par app-paniers-core.js ;
 *  2. écran en russe (langue que « Poser une question » ne lit pas) : les questions toutes prêtes sont montrées en russe et
 *     posées en français, la case montre un exemple français, « je n'ai pas compris » cite des exemples français ;
 *     « Convertir » (calendrier républicain) de la calculette ; les heures et les durées refusées sont expliquées en russe ;
 *  3. écran en anglais (langue lue) : la question toute prête est posée en anglais.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const JS = path.join(__dirname, '../assets/js/');
let ko = 0; const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { ko++; console.log('✗ ' + nom + '\n  ' + String(e?.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const FR = 'Quels ancêtres étaient boulangers à Lille avant 1850 ?';

(async () => {
    /* ═════ 1. sans navigateur ═════ */
    global.window = {LCNDA_EXT: {}}; global.LCNDA_SHEET = require(JS + 'app-tableur-engine.js'); require(JS + 'heritage-calendar-more.js'); global.LCNDA_EXT = global.window.LCNDA_EXT; delete global.window;
    const calc = require(JS + 'app-calculette-engine.js');
    await t('🧮 les exemples de la calculette passent tous dans son moteur', () => {
        const ex = [...fs.readFileSync(JS + 'heritage-calculette.js', 'utf8').matchAll(/ex: \[((?:'[^']*'(?:, )?)+)\]/g)].flatMap(m => [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]));
        assert.ok(ex.length > 40 && ex.includes('e^(iπ)'), `${ex.length} exemples trouvés`);
        assert.deepEqual(ex.map(x => [x, calc.evaluate(x, {})]).filter(([, r]) => !r.ok).map(([x, r]) => `${x} : ${r.error}`), []);
        assert.equal(calc.evaluate('e^(iπ)', {}).text, '-1'); assert.equal(calc.evaluate('2iπ', {}).text, calc.evaluate('2 × i × π', {}).text);
        assert.equal(calc.evaluate('φ²', {}).text, calc.evaluate('φ × φ', {}).text);
    });
    await t('🔍 l’exemple de « Créer un panier par une recherche » est compris', () => {
        const x = /T\('ex\. \{x\}', \{x: '([^']+)'\}\)\)\}" data-i18n-off/.exec(fs.readFileSync(JS + 'app-paniers.js', 'utf8'))?.[1]; assert.ok(x, 'l’exemple reste en français');
        const u = require(JS + 'app-paniers-core.js').parseSmart(x); assert.equal(Number(u.around?.km ?? u.km), 10, JSON.stringify(u).slice(0, 200)); assert.match(JSON.stringify(u), /Tulle/);
    });

    /* ═════ 2 et 3. à l'écran ═════ */
    let R; try { require('playwright'); R = require('./robot-maladroit.js'); } catch (e) { console.log('(navigateur absent : écran non vérifié)'); process.exit(ko ? 1 : 0); }
    const ouvre = async lang => {
        const B = await R.start({base: 'famille', w: 1300, h: 950, lang}), p = B.page;
        await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const A = window.LCNDA_APP; A.state.researchKind = 'question'; A.state.hQuestion = ''; return A.setModule('recherche'); });
        await p.waitForSelector('[data-h-question-example]', {state: 'attached', timeout: 30000}); return B;
    };
    const B = await ouvre('ru'), p = B.page;
    try {
        await t('🔎 russe : les questions toutes prêtes, montrées en russe, posées en français, toutes comprises', async () => {
            const q = await p.$$eval('[data-h-question-example]', l => l.map(b => ({vu: b.textContent, pose: b.dataset.hQuestionExample})));
            assert.ok(q.length >= 20, `${q.length} questions`); assert.equal(q[0].pose, FR); assert.match(q[0].vu, /[а-я]{4}/); assert.ok(!q.some(x => /[а-я]/i.test(x.pose)), 'posées en français');
            const refus = await p.evaluate(async l => { const non = []; for (const x of l) { try { await window.LCNDA_APP.api('ask_question', {q: x}); } catch (e) { if (/Quels ancêtres étaient/.test(e.message)) non.push(x + ' : ' + e.message.slice(0, 60)); } } return non; }, q.map(x => x.pose));
            assert.deepEqual(refus, []);
        });
        await t('🔎 russe : la case montre un exemple français, et le clic l’écrit', async () => {
            await p.waitForTimeout(400); assert.equal(await p.getAttribute('#h-question-form [name=q]', 'placeholder'), FR);
            await p.locator('[data-h-question-example]').first().click(); assert.equal(await p.inputValue('#h-question-form [name=q]'), FR);
        });
        await t('🔎 russe : « je n’ai pas compris » cite des exemples français', async () => {
            const m = await p.evaluate(() => window.LCNDA_APP.api('ask_question', {q: 'абракадабра'}).then(() => '', e => e.message)); assert.match(m, /Quels ancêtres étaient boulangers/); assert.match(m, /[а-я]{4}/);
        });
        await t('🧮 russe : « Convertir » (calendrier républicain ↔ grégorien) répond', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openCalculator()); await p.click('[data-cm-tab="sci"]'); await p.click('[data-cm-group="dt"]');
            const out = () => p.evaluate(() => document.querySelector('.cm-win').innerText);
            await p.fill('[data-cm-rep] [name=d]', '3 frimaire an XII'); await p.click('[data-cm-rep] button'); assert.match(await out(), /25[^\n]{1,12}1803/);
            await p.fill('[data-cm-rep] [name=d]', '14/07/1794'); await p.click('[data-cm-rep] button'); assert.match(await out(), /messidor/);
        });
        await t('⏱ russe : une heure et une durée refusées sont expliquées en russe, avec des exemples à taper', async () => {
            const r = await p.evaluate(() => { const U = window.LCNDA_UI; return {h: U.readTime('abc').text, i: U.readTime('25:00').text, d: U.readDuration('abc').text, c: U.readDuration('1 s', {unit: 's', min: 5}).label, l: U.readDuration('9 h', {unit: 'min', max: 60}).label}; });
            assert.match(r.h, /[а-я]{4}/); assert.match(r.h, /14 h 30, 14:30, 9h05, midi/); assert.doesNotMatch(r.h, /comprends|exemples/);
            assert.match(r.i, /25/); assert.doesNotMatch(r.i, /impossible/); assert.match(r.d, /1 min 30, 2 h 15/); assert.doesNotMatch(r.d, /comprends|exemples/);
            for (const x of [r.c, r.l]) { assert.match(x, /\([а-я]/); assert.doesNotMatch(x, /ramené/); }
            await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.openDialog({eyebrow: 'X', title: 'X', body: '<div class="form-grid"><label>X<input data-ui-time name="t" value="09:05"></label></div>', onSubmit: () => true}); });
            const c = p.locator('dialog[open] .ui-hm.is-time .ui-hm-input'); await c.fill('abc'); await c.press('Tab');
            await p.waitForFunction(() => /^⚠️ [А-Я]/.test(document.querySelector('dialog[open] .ui-hm.is-time .ui-hm-help')?.textContent || ''), null, {timeout: 5000});
        });
        await t('aucune erreur à l’écran', () => { const e = B.take().filter(x => !/ask_question|422|400/.test(JSON.stringify(x))); assert.deepEqual(e, []); });
    } finally { await B.stop(); }
    const C = await ouvre('en');
    try {
        await t('🔎 anglais (langue lue) : la question toute prête se pose en anglais', async () => {
            await C.page.locator('[data-h-question-example]').first().click(); const v = await C.page.inputValue('#h-question-form [name=q]');
            assert.match(v, /baker/i); assert.equal(await C.page.locator('[data-h-question-example]').first().textContent(), v);
        });
    } finally { await C.stop(); }
    console.log(ko ? `${ko} étape(s) en échec` : 'Tout est bon.'); process.exit(ko ? 1 : 0);
})();
