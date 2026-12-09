'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * La mémoire des sections repliables (app-ui.js, « genealogie-ui-sections-auto ») ne plante pas dans un <form>
 * qui a un champ nommé « id » (form.id est alors ce champ, pas un texte) :  node tests/test-details-memoire-formulaire.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), net = require('node:net'), path = require('node:path');
const { spawn } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-details-form-'));
fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent, test sauté'); fs.rmSync(tmp, { recursive: true, force: true }); return; }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await pw.chromium.launch();
    let failed = 0;
    try {
        const p = await browser.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto(base, { timeout: 120000 });
        await p.waitForFunction(() => window.LCNDA_UI?.sectionMemoryKey, null, { timeout: 60000 });
        await p.evaluate(() => {
            const f = document.createElement('form'); f.id = 'formulaire-essai';
            f.innerHTML = '<input name="id" value="7"><input name="className" value="x"><details class="essai-plus"><summary>Plus d’options</summary><p>contenu</p></details>';
            document.body.append(f);
        });
        await p.waitForTimeout(200);
        const key = await p.evaluate(() => window.LCNDA_UI.sectionMemoryKey(document.querySelector('#formulaire-essai details')));
        await p.click('#formulaire-essai summary'); await p.waitForTimeout(300);
        const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-ui-sections-auto') || '{}'));
        try {
            assert.deepEqual(errors, [], 'aucune erreur JavaScript');
            assert.match(key, /^#formulaire-essai\|/, 'la clé vient de l’identifiant du formulaire');
            assert.equal(saved[key], true, 'la section ouverte est retenue');
            console.log('✓ un <details> dans un formulaire avec un champ « id » : pas de plantage, la clé est', key);
        } catch (e) { failed++; console.error('✗', e.message); }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
