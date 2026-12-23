/* 💬 Réglages → Messages après une action → « Plus de choix » : rien ne sort du cadre (large, téléphone sombre), le nombre de messages affichés
 * en même temps (1 à 6), les sons prêts, le volume, et « Mon son à moi » pris dans les Médias (ou apporté de l'ordinateur), même s'il disparaît ensuite.
 * node tests/test-messages-choix.js — MC_SHOTS=<dossier> garde les images. */
'use strict';
const assert = require('assert'), path = require('path'), R = require('./robot-maladroit.js');
let ok = 0, ko = 0; const T = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { ko++; console.log('  ✗ ' + n + '\n      ' + String(e.message || e).split('\n').slice(0, 4).join('\n      ')); } };
/** un petit « bip » d'une demi-seconde (WAV, 8 000 Hz) */
function wav() { const n = 4000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(9000 * Math.sin(i * 0.35)), 44 + i * 2); return b; }
const compte = () => { // ce que l'app demande au haut-parleur, sans l'entendre
    window.__sons = {notes: 0, souffles: 0, fichiers: []}; const C = window.AudioContext?.prototype; if (!C) return;
    const o = C.createOscillator, s = C.createBufferSource; C.createOscillator = function () { window.__sons.notes++; return o.call(this); }; C.createBufferSource = function () { window.__sons.souffles++; return s.call(this); };
    const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__sons.fichiers.push({src: decodeURIComponent(this.src.split('/media/')[1] || ''), volume: Math.round(this.volume * 100)}); return pl.call(this); };
};
(async () => {
    const shots = process.env.MC_SHOTS || '';
    const B = await R.start({base: 'famille', w: 1440, h: 900}), p = B.page; await B.ctx.addInitScript(compte); await p.evaluate(compte);
    const ouvrir = async () => { await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'look_msgs'; A.setModule('maintenance'); }); await p.locator('#workspace .toast-more [data-toast-sound]').waitFor(); await B.quiet(400).catch(() => {}); };
    const pref = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-messages') || '{}')), sons = () => p.evaluate(() => { const v = window.__sons; window.__sons = {notes: 0, souffles: 0, fichiers: []}; return v; });
    const dehors = () => p.evaluate(() => { const c = document.querySelector('#workspace .toast-more'), f = c.getBoundingClientRect(); return [...c.querySelectorAll('select,input,button,label,span,p')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > f.right - 8 || r.left < f.left + 8); }).map(e => e.outerHTML.slice(0, 60)); });
    const net = () => p.evaluate(() => document.querySelectorAll('.toast-region .toast').forEach(t => t.close?.())), nb = () => p.evaluate(() => document.querySelectorAll('.toast-region .toast:not(.is-leaving)').length);
    await T('la carte prend la largeur et rien n’en sort ; une ancienne valeur « un seul à la fois » reste comprise', async () => {
        await p.evaluate(() => localStorage.setItem('genealogie-messages', '{"stack":"one"}')); await ouvrir();
        assert.deepStrictEqual(await dehors(), []); assert.strictEqual(await p.locator('[data-toast-max]').inputValue(), '1');
        const w = await p.evaluate(() => [document.querySelector('.toast-more').getBoundingClientRect().width, document.querySelector('.toast-prefs-grid').getBoundingClientRect().width]); assert.ok(Math.abs(w[0] - w[1]) < 2, 'toute la largeur : ' + w);
        if (shots) await p.locator('.toast-more').screenshot({path: path.join(shots, 'plus-1440.png')});
    });
    await T('le nombre affiché en même temps : 1, 4 au départ, 6 au plus', async () => {
        for (const n of ['1', '3', '6']) { await net(); await p.evaluate(() => { document.querySelector('[data-toast-max]').value = '0'; }); await p.locator('[data-toast-max]').selectOption(n); await p.locator('.toast-region .toast', {hasText: 'en même temps'}).waitFor(); /* « Réglage changé … ↶ Annuler » arrive juste après l’exemple */ await p.evaluate(() => { for (let i = 0; i < 8; i++) window.LCNDA_APP.toast('Message ' + i); }); assert.strictEqual(await nb(), Number(n)); assert.strictEqual((await pref()).max, Number(n));
            assert.strictEqual(await p.evaluate(() => [...document.querySelectorAll('.toast-region .toast:not(.is-leaving) .ui-toast-text')].pop().textContent), 'Message 7', 'le dernier reste'); }
        await p.evaluate(() => localStorage.setItem('genealogie-messages', '{"max":99}')); await net(); await p.evaluate(() => { for (let i = 0; i < 9; i++) window.LCNDA_APP.toast('x' + i); }); assert.strictEqual(await nb(), 6, 'jamais plus de 6');
        await p.evaluate(() => localStorage.removeItem('genealogie-messages')); await net(); await p.evaluate(() => { for (let i = 0; i < 9; i++) window.LCNDA_APP.toast('y' + i); }); assert.strictEqual(await nb(), 4, '4 au départ'); await net();
    });
    await T('chaque son prêt joue des notes, un seul son pour plusieurs messages d’un coup ; « Aucun » se tait', async () => {
        await ouvrir(); await sons(); const list = await p.evaluate(() => [...document.querySelectorAll('[data-toast-sound] option')].map(o => o.value)); assert.ok(list.length >= 9 && list[0] === 'none' && list.at(-1) === 'moi', list.join());
        for (const k of list.slice(1, -1)) { await p.locator('[data-toast-sound]').selectOption(k); const s = await sons(); assert.ok(s.notes + s.souffles > 0, k); assert.strictEqual((await pref()).sound, k); await net(); }
        await p.locator('[data-toast-sound]').selectOption('tic'); await p.waitForTimeout(1200); await sons(); await p.evaluate(() => { for (let i = 0; i < 5; i++) window.LCNDA_APP.toast('z' + i); }); assert.strictEqual((await sons()).notes, 1, 'un seul « tic »');
        await p.locator('[data-toast-sound]').selectOption('none'); await sons(); await p.evaluate(() => window.LCNDA_APP.toast('chut')); const s = await sons(); assert.strictEqual(s.notes + s.souffles, 0); assert.ok(await p.locator('[data-toast-son]').isHidden(), 'pas de volume sans son'); await net();
    });
    await T('« Mon son à moi » : fermer sans choisir ne change rien ; un fichier apporté est gardé, joué au volume choisi', async () => {
        await p.locator('[data-toast-sound]').selectOption('bois'); await p.locator('[data-toast-sound]').selectOption('moi'); await p.locator('dialog.mpk-dialog').waitFor(); await p.keyboard.press('Escape'); await p.locator('dialog.mpk-dialog').waitFor({state: 'detached'});
        assert.strictEqual(await p.locator('[data-toast-sound]').inputValue(), 'bois'); assert.strictEqual((await pref()).sound, 'bois');
        await p.locator('[data-toast-sound]').selectOption('moi'); await p.locator('dialog.mpk-dialog').waitFor();
        // « Importer… » passe par la fenêtre commune de l'app (K13) : le fichier s'y dépose, puis « ⤒ Importer 1 son »
        await p.locator('dialog.mpk-dialog .mpk-foot [data-mp="import"]').click(); const k = p.locator('dialog.k-import'); await k.waitFor(); await k.locator('input[type=file]').setInputFiles({name: 'cloche-de-saint-priest.wav', mimeType: 'audio/wav', buffer: wav()}); await k.locator('[data-k-go]:not([disabled])').click(); await k.waitFor({state: 'detached'});
        for (let i = 0; i < 60 && await p.locator('dialog.mpk-dialog').count(); i++) { const b = p.locator('dialog.mpk-dialog [data-mp="ok"]'); if (await b.isEnabled({timeout: 500}).catch(() => false)) await b.click({timeout: 1000}).catch(() => {}); await p.waitForTimeout(250); }
        const v = await pref(); assert.strictEqual(v.sound, 'moi'); assert.ok(/\.wav$|\.mp3$|\.ogg$/.test(v.own.filename), JSON.stringify(v.own)); assert.ok((await p.locator('.toast-own b').textContent()).includes(v.own.title));
        await p.waitForTimeout(900); await sons(); await p.locator('[data-toast-vol]').evaluate(e => { e.value = '65'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }); const s = await sons(); assert.deepStrictEqual(s.fichiers, [{src: v.own.filename, volume: 65}]); assert.strictEqual((await pref()).vol, 65);
        assert.deepStrictEqual(await dehors(), []); if (shots) await p.locator('.toast-more').screenshot({path: path.join(shots, 'plus-moi-1440.png')});
    });
    await T('un son retiré des Médias : « ▶ Écouter » le dit, un message garde un petit « tic »', async () => {
        await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('genealogie-messages')); v.own.filename = 'plus-la.wav'; localStorage.setItem('genealogie-messages', JSON.stringify(v)); }); await net(); await sons();
        await p.locator('[data-toast-listen]').click(); await p.locator('.toast-region .toast.error').waitFor(); assert.ok(/plus dans tes médias/.test(await p.locator('.toast-region .toast.error').textContent())); await net(); await p.waitForTimeout(1100); await sons();
        await p.evaluate(() => window.LCNDA_APP.toast('bonjour')); let n = 0; for (let i = 0; i < 20 && !n; i++) { await p.waitForTimeout(150); n = (await p.evaluate(() => window.__sons.notes)); } assert.strictEqual(n, 1);
    });
    await T('↺ Remettre comme au départ enlève tout, ↶ Annuler le remet', async () => {
        const av = await pref(); await net(); await p.locator('[data-toast-reset]').click(); for (let i = 0; i < 40 && await p.locator('.toast-more [data-toast-sound]').inputValue({timeout: 2000}).catch(() => 'moi') !== 'none'; i++) await p.waitForTimeout(150); assert.strictEqual(await p.locator('[data-toast-sound]').inputValue(), 'none'); assert.strictEqual(await p.locator('[data-toast-max]').inputValue(), '4');
        await p.locator('.toast-region .ui-toast-btn').first().click(); for (let i = 0; i < 20 && (await pref()).sound !== 'moi'; i++) await p.waitForTimeout(150); assert.deepStrictEqual(await pref(), av);
    });
    await T('sur un téléphone en thème sombre, rien ne sort du cadre', async () => {
        await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await ouvrir(); assert.deepStrictEqual(await dehors(), []);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'pas de défilement de côté'); if (shots) { await net(); await p.evaluate(() => document.querySelector('.toast-more').scrollIntoView({block: 'center'})); await p.waitForTimeout(400); await p.screenshot({path: path.join(shots, 'plus-moi-390.png')}); }
    });
    await B.stop(); console.log(`\n${ok} réussis, ${ko} en échec`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
