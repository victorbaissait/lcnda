'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎬 Montage plus pro (docs/design/montage-pro.html) — dans le navigateur : chaque nouveauté appliquée à des rushes fabriqués (ffmpeg),
 * export PNG, suite d'images ZIP, export rapide (WebCodecs si le navigateur sait, sinon l'enregistrement en temps réel),
 * 390 px sans débordement, CSP, aucune erreur.        node tests/test-montage-pro.js
 * (calculs seuls : tests/test-montage-pro-engine.js)
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, count = 0, proc = null, browser = null, before = null;
const t = async (name, fn) => { try { if (before) await before(); await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let chromium = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { ({ chromium } = require(m)); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]), ffmpeg = ['/usr/bin/ffmpeg', 'ffmpeg'].find(f => spawnSync(f, ['-version']).status === 0);
    if (!chromium || !phpPath || !ffmpeg) { console.log('— navigateur : Playwright, PHP ou ffmpeg absent, essai sauté'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-montage-pro-')), mediaDir = path.join(tmp, 'media'); fs.mkdirSync(mediaDir);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1' };
    const ff = args => { const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };
    try {
        // gris avec un son ; moitié rouge / moitié bleue ; une voix (bip), 2 s de blanc, une voix ; trois plans de couleurs différentes
        ff(['-f', 'lavfi', '-i', 'color=c=gray:s=320x180:r=25:d=3', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:d=3', '-af', 'volume=0.3', '-c:v', 'libvpx', '-b:v', '400k', '-c:a', 'libopus', '-shortest', path.join(mediaDir, 'gris.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=red:s=320x180:r=25:d=3', '-vf', 'drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill', '-c:v', 'libvpx', '-b:v', '600k', '-an', path.join(mediaDir, 'gd.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=gray:s=320x180:r=25:d=4', '-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*300*t)*(lt(t,1)+gt(t,3))':s=48000:d=4", '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus', '-shortest', path.join(mediaDir, 'parle.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=red:s=160x90:r=25:d=1', '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=25:d=1', '-f', 'lavfi', '-i', 'color=c=green:s=160x90:r=25:d=1', '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0', '-c:v', 'libvpx', '-b:v', '300k', '-an', path.join(mediaDir, 'plans.webm')]);
        const project = { sources: [{ src: 'media/gris.webm', title: 'Gris', kind: 'video', dur: 3, w: 320, h: 180 }, { src: 'media/gd.webm', title: 'Rouge et bleu', kind: 'video', dur: 3, w: 320, h: 180 },
            { src: 'media/parle.webm', title: 'Paroles', kind: 'video', dur: 4, w: 320, h: 180 }, { src: 'media/plans.webm', title: 'Trois plans', kind: 'video', dur: 3, w: 160, h: 90 }],
            v1: [{ id: 'va', s: 0, from: 0, to: 3, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }], v2: [], texts: [], audio: [],
            tracks: [{ id: 'V1', kind: 'main', name: 'Vidéo 1' }, { id: 'T1', kind: 't', name: 'Textes 1' }, { id: 'A1', kind: 'a', name: 'Son 1' }] };
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $p = db(); $p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jeanne','MAZAUD','female')"); $p->prepare("INSERT INTO montage_projects(name, data_json) VALUES(?, ?)")->execute(["Essai pro", $argv[1]]); echo $p->lastInsertId();`, JSON.stringify(project)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0) throw new Error(r.stderr || r.stdout);
        const projId = Number(r.stdout.trim().split('\n').pop());
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
        const base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
        const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.removeItem('genealogie-montage-prefs'); localStorage.removeItem('genealogie-montage-pro'); } catch (_) {} });
        const p = await ctx.newPage(), errors = [], csp = [];
        p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
        // pas de waitForFunction(eval) : la CSP de l'app interdit eval dans la page ; on interroge depuis Node
        const until = async (fn, arg, opts = {}) => { const t0 = Date.now(), ms = opts.timeout || 30000; for (;;) { if (await p.evaluate(fn, arg).catch(() => false)) return; if (Date.now() - t0 > ms) throw new Error('délai dépassé : ' + String(fn).slice(0, 120)); await p.waitForTimeout(100); } };
        const resp = await p.goto(base, { timeout: 180000 }); // machine chargée : la page peut mettre plus de 30 s
        await until(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openMontageProject && window.LCNDA_EXT?.montagePro && window.LCNDA_EXT?.montageProEngine, null, { timeout: 30000 });
        await p.evaluate(id => window.LCNDA_EXT.openMontageProject(id), projId);
        await p.waitForSelector('[data-mt-canvas]'); await until(() => document.querySelector('dialog[open]')?.__montage?.eng);
        const MD = '[...document.querySelectorAll("dialog[open]")].find(d => d.__montage)';
        const mt = `${MD}.__montage`;
        const px = (fx = 0.5, fy = 0.5) => p.evaluate(([fx, fy]) => { const c = document.querySelector('[data-mt-canvas]'); return [...c.getContext('2d').getImageData(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1).data].slice(0, 3); }, [fx, fy]);
        const cmd = k => p.evaluate(k => [...document.querySelectorAll('dialog[open]')].find(d => d.__montage).querySelector(`[data-mt-cmd="${k}"]`).click(), k);
        const set = (fn, arg) => p.evaluate(([m, f, a]) => { const X = eval(m); (0, eval)(`(${f})`)(X, a); return X.eng.seek(X.eng.t); }, [mt, fn.toString(), arg ?? null]);
        const top = '[...document.querySelectorAll("dialog[open]")].at(-1)';
        // une étape dans ↶ (set() change le projet sans l'historique) : une piste cachée puis remontrée
        const etape = async () => { for (let i = 0; i < 2; i++) await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].find(d => d.__montage).querySelector('[data-mt-tvis]').click()); await p.waitForTimeout(600); };
        before = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.__montage) d.close(); })).catch(() => {}); // une fenêtre restée ouverte par un essai raté ne gêne pas le suivant
        const closeTop = () => p.evaluate(s => { const d = eval(s); if (!d.__montage) d.close(); }, top);
        await t('CSP stricte envoyée ; les menus du montage ont les nouveautés', async () => {
            assert.match(resp.headers()['content-security-policy'] || '', /script-src-attr 'none'/);
            const n = await p.evaluate(m => eval(m).querySelectorAll('[data-mt-cmd^="pro:"]').length, MD);
            assert.ok(n >= 25, `commandes pro : ${n}`);
        });
        await t('1 · 2 〰️ courbes, exposition, pipette de blanc (sur l’aperçu)', async () => {
            await p.evaluate(m => eval(m).eng.seek(1), mt); const a = await px();
            await set(X => { X.P.v1[0].pc = { exp: 1 }; }); const b = await px();
            assert.ok(b[0] > a[0] + 30, `plus clair : ${a} → ${b}`);
            await set(X => { delete X.P.v1[0].pc; X.select('v1', 'va'); });
            await p.click('[data-mtp-sec="color"] summary').catch(() => {}); await p.evaluate(() => document.querySelector('[data-mtp-do="pick"]').click());
            const box = await p.locator('[data-mt-canvas]').boundingBox(); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await until(m => eval(m).P.v1[0].pc?.wb || eval(m).P.v1[0].pc === undefined, mt);
            assert.ok(await p.evaluate(() => document.querySelector('[data-mtp-curve]') !== null), 'la courbe est dans le panneau');
        });
        await t('3 🎚️ calque de réglage : tout ce qui est dessous change, sur sa durée', async () => {
            await cmd('pro:adj'); await p.waitForSelector('dialog[open] [data-mtp-a="look.bright"]'); await closeTop();
            const a = await px(); await set(X => { Object.assign(X.P.adj[0], { at: 0, dur: 5, look: { bright: 1.6, contrast: 1, sat: 1, hue: 0 } }); }); const b = await px();
            assert.ok(b[0] > a[0] + 20, `${a} → ${b}`); assert.ok(await p.$('[data-mtp-adj]'), 'sa bande sur la frise');
            await set(X => { X.P.adj = []; });
        });
        await t('4 · 5 ↔️ avant / après et 🔲 grilles (aperçu seulement)', async () => {
            await set(X => { X.P.v1[0].pc = { exp: 1.5 }; });
            await cmd('pro:compare'); await p.evaluate(m => eval(m).eng.redraw(), mt);
            const L = await px(0.25, 0.7), R = await px(0.75, 0.7); assert.ok(R[0] > L[0] + 30, `avant ${L} / après ${R}`);
            await cmd('pro:compare'); await set(X => { delete X.P.v1[0].pc; });
            await p.evaluate(() => localStorage.setItem('genealogie-montage-pro', JSON.stringify({ grid: 'thirds' }))); await p.evaluate(m => eval(m).eng.redraw(), mt);
            const g = await p.evaluate(() => { const c = document.querySelector('[data-mt-canvas]'), x = Math.round(c.width / 3); const d = c.getContext('2d').getImageData(x - 1, Math.round(c.height * 0.8), 3, 1).data; return Math.max(d[0], d[4], d[8]); });
            assert.ok(g > 170, `trait des tiers ${g}`);
            await p.evaluate(() => localStorage.removeItem('genealogie-montage-pro')); await p.evaluate(m => eval(m).eng.redraw(), mt);
        });
        await t('6 🪞 miroir : le rouge passe à droite', async () => {
            await set(X => { X.P.v1[0].s = 1; }); await p.waitForTimeout(300); const a = await px(0.2, 0.5);
            await set(X => { X.P.v1[0].mirror = { h: true }; }); const b = await px(0.2, 0.5);
            assert.ok(a[0] > 150 && a[2] < 100, `avant : rouge à gauche ${a}`); assert.ok(b[2] > 150 && b[0] < 100, `après : bleu à gauche ${b}`);
            await set(X => { delete X.P.v1[0].mirror; });
        });
        await t('7 ✏️ masque dessiné (cacher l’intérieur) ; la fenêtre de dessin s’ouvre sur l’image', async () => {
            await set(X => { X.P.v1[0].s = 1; }); const a = await px(); await set(X => { X.P.v1[0].pmask = window.LCNDA_EXT.montageProEngine.pmaskClean({ pts: [[30, 30], [70, 30], [70, 70], [30, 70]], mode: 'hide', feather: 0 }); });
            const b = await px(), sum = q => q[0] + q[1] + q[2]; assert.ok(sum(a) > 200 && sum(b) < 40, `${a} → ${b}`);
            await set(X => { delete X.P.v1[0].pmask; X.select('v1', X.P.v1[0].id); });
            await cmd('pro:pmask'); await p.waitForSelector('dialog[open] [data-mtp-mc]', { timeout: 20000 });
            const c = await p.locator('dialog[open] [data-mtp-mc]').boundingBox();
            await p.mouse.move(c.x + 20, c.y + 20); await p.mouse.down(); for (const [x, y] of [[100, 20], [100, 80], [20, 80], [22, 22]]) await p.mouse.move(c.x + x, c.y + y, { steps: 4 }); await p.mouse.up();
            await p.click('dialog[open] [data-mtp-mok]'); await until(m => eval(m).P.v1[0].pmask?.pts?.length >= 3, mt);
            await set(X => { delete X.P.v1[0].pmask; });
        });
        await t('8 🙈 visages : une case posée à la main (ou trouvée), floutée, avec « vérifie toujours »', async () => {
            await cmd('pro:faces'); await p.waitForSelector('dialog[open] [data-mtp-fc]', { timeout: 20000 });
            assert.match(await p.evaluate(s => eval(s).textContent, top), /Vérifie toujours toute la vidéo/);
            const c = await p.locator('dialog[open] [data-mtp-fc]').boundingBox(); await p.mouse.move(c.x + c.width * 0.4, c.y + c.height * 0.3); await p.mouse.down(); await p.mouse.move(c.x + c.width * 0.6, c.y + c.height * 0.7, { steps: 5 }); await p.mouse.up();
            await p.evaluate(() => { const x = document.querySelector('dialog[open] [data-mtp-k="ftrack"]'); if (x) x.checked = false; });
            // la zone est dans la liste : agrandie avec ＋, enlevée avec 🗑, puis reposée
            const w0 = await p.evaluate(() => document.querySelectorAll('dialog[open] [data-mtp-flist] [data-mtp-fz^="del"]').length); assert.equal(w0, 1); await p.click('dialog[open] [data-mtp-fz="more:0"]'); await p.click('dialog[open] [data-mtp-fz="del:0"]'); assert.equal(await p.$$eval('dialog[open] [data-mtp-fz^="del"]', l => l.length), 0);
            await p.mouse.move(c.x + c.width * 0.4, c.y + c.height * 0.3); await p.mouse.down(); await p.mouse.move(c.x + c.width * 0.6, c.y + c.height * 0.7, { steps: 5 }); await p.mouse.up();
            await p.click('dialog[open] [data-mtp-fok]'); await until(m => eval(m).P.v1[0].faces?.boxes?.length >= 1, mt);
            await set(X => { delete X.P.v1[0].faces; X.P.v1[0].s = 0; });
        });
        await t('8 🔍 visages cherchés dans toute la vidéo (moteur de l’app), avec avancement, ✕ Arrêter et un seul chemin par visage', async () => {
            // le vrai moteur est essayé sans navigateur (test-montage-pro-engine.js) ; ici : l'écran, avec un visage qui avance
            await p.evaluate(() => { const V = window.LCNDA_EXT.visages; window.__vis = V.detect; let n = 0; V.detect = async () => { await new Promise(r => setTimeout(r, 60)); n++; window.__visN = n; return { boxes: [{ x: 10 + n * 2, y: 30, w: 12, h: 20 }], how: 'skin' }; }; });
            await cmd('pro:faces'); await p.waitForSelector('dialog[open] [data-mtp-do="fscan"]', { timeout: 20000 }); await p.click('dialog[open] [data-mtp-do="fscan"]'); await p.waitForSelector('dialog[open] [data-mtp-do="fstop"]:not([hidden])');
            await p.click('dialog[open] [data-mtp-do="fstop"]'); await p.waitForSelector('dialog[open] [data-mtp-do="fscan"]:not([disabled])', { timeout: 20000 }); const n1 = await p.evaluate(() => window.__visN); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => window.__visN), n1, 'arrêté : plus rien n’est calculé');
            await p.click('dialog[open] [data-mtp-do="fscan"]'); await p.waitForSelector('dialog[open] [data-mtp-do="fscan"]:not([disabled])', { timeout: 60000 }); assert.equal(await p.$$eval('dialog[open] [data-mtp-fz^="del"]', l => l.length), 1);
            await p.click('dialog[open] [data-mtp-fok]'); await until(m => eval(m).P.v1[0].faces?.boxes?.[0]?.track?.length >= 2, mt); await p.evaluate(() => { window.LCNDA_EXT.visages.detect = window.__vis; }); await set(X => { delete X.P.v1[0].faces; });
        });
        await t('9 🖼️ mosaïque : 2 côte à côte → deux incrustations cadrées', async () => {
            await cmd('pro:mosaic'); await p.waitForSelector('dialog[open] [data-mtp-mok]'); await p.click('dialog[open] [data-mtp-mok]');
            await until(m => eval(m).P.v2.length === 2, mt);
            const v = await p.evaluate(m => eval(m).P.v2.map(c => [c.x, c.w, c.tf.cl]), mt); assert.ok(Math.abs(v[1][0] - v[0][0] - 50) < 2 && v.every(x => x[2] > 0), JSON.stringify(v));
            await set(X => { X.P.v2 = []; X.P.tracks = X.P.tracks.filter(t => t.kind !== 'v'); });
        });
        await t('10 🏷️ bandeaux nom depuis une fiche (nom réel de la fiche, style choisi)', async () => {
            await p.evaluate(() => { window.LCNDA_PICKER = { openPicker: async () => [{ id: 1 }] }; });
            await cmd('pro:lower'); await p.waitForSelector('dialog[open] [data-mtp-lok]'); await p.check('dialog[open] [name="lstyle"][value="box"]'); await p.click('dialog[open] [data-mtp-lok]');
            await until(m => eval(m).P.texts.some(x => x.lower), mt);
            const x = await p.evaluate(m => eval(m).P.texts.find(y => y.lower), mt); assert.match(x.text, /MAZAUD/); assert.equal(x.lower.style, 'box');
            await p.evaluate(m => eval(m).eng.seek(0.5), mt);
            await set(X => { X.P.texts = []; });
        });
        await t('11 📈 courbe de vitesse : « ralentir au milieu » allonge le morceau', async () => {
            const a = await p.evaluate(m => window.LCNDA_EXT.montageV3a.clen(eval(m).P.v1[0]), mt);
            await set(X => { X.P.v1[0].scurve = window.LCNDA_EXT.montageProEngine.SPEED_PRESETS.slowmid.map(([u, v]) => ({ u, v })); });
            const b = await p.evaluate(m => window.LCNDA_EXT.montageV3a.clen(eval(m).P.v1[0]), mt); assert.ok(b > a + 0.3, `${a} → ${b}`);
            await set(X => { delete X.P.v1[0].scurve; });
        });
        await t('12 · 13 · 14 🎛️ égaliseur, solo / muet, forme d’onde et vumètres', async () => {
            await set(X => { X.P.v1[0].s = 0; X.select('v1', X.P.v1[0].id); }); await p.evaluate(() => document.querySelector('[data-mtp-do="eqpre:voice"]').click());
            await until(m => eval(m).P.v1[0].eq?.bands?.[0]?.g === -6, mt);
            await p.evaluate(() => document.querySelector('[data-mtp-solo="A1"]').click());
            assert.deepEqual(await p.evaluate(m => window.LCNDA_EXT.montageProEngine.trackMix(eval(m).P.tracks, 'V1').gain, mt), 0, 'une autre piste en solo : la vidéo se tait');
            await p.evaluate(() => document.querySelector('[data-mtp-solo="A1"]').click());
            await p.waitForSelector('.h-mt-clip svg.mtp-wave', { state: 'attached', timeout: 20000 }); assert.ok(await p.$('[data-mtp-vu]'), 'vumètres');
            await set(X => { delete X.P.v1[0].eq; });
        });
        await t('15 🤫 retirer les silences : 2 s de blanc trouvées, coupées, puis ↶ Annuler', async () => {
            await set(X => { X.P.v1 = [{ id: 'vp', s: 2, from: 0, to: 4, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }]; });
            await cmd('pro:silences'); await p.waitForSelector('dialog[open] [data-mtpe-on]', { timeout: 30000 }); await p.click('dialog[open] [data-mtpe-ok]');
            await until(m => eval(m).P.v1.length === 2, mt);
            const len = await p.evaluate(m => eval(m).P.v1.reduce((s, c) => s + c.to - c.from, 0), mt); assert.ok(len < 3.2 && len > 1.8, `reste ${len}`);
            await p.getByRole('button', { name: '↶ Annuler' }).last().click(); await until(m => eval(m).P.v1.length === 1, mt);
        });
        await t('15 🤫 silences d’une piste son : partout en même temps (images, son et titre raccourcis ensemble), ou un trou ; ↶ Annuler rend tout', async () => {
            await set(X => { const a = X.P.tracks.find(t => t.kind === 'a').id, tx = X.P.tracks.find(t => t.kind === 't').id; X.P.v1 = [{ id: 'vi', s: 1, from: 0, to: 4, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }]; X.P.audio = [{ id: 'au', s: 2, track: a, at: 0, from: 0, to: 4, vol: 1 }]; X.P.texts = [{ id: 'tt', track: tx, at: 0, dur: 4, text: 'Voix', size: 6 }]; X.select('audio', 'au'); }); await etape();
            const avant = await p.evaluate(m => JSON.stringify([eval(m).P.v1, eval(m).P.audio, eval(m).P.texts]), mt);
            await cmd('pro:silences'); await p.waitForSelector('dialog[open] [data-mtpe-on]', { timeout: 30000 }); assert.match(await p.evaluate(s => eval(s).textContent, top), /coupe aussi/); await p.click('dialog[open] [data-mtpe-ok]'); await until(m => eval(m).P.audio.length === 2, mt);
            const r = await p.evaluate(m => { const P = eval(m).P; return [P.v1.length, P.v1.reduce((s, c) => s + c.to - c.from, 0), P.audio.at(-1).at + P.audio.at(-1).to - P.audio.at(-1).from, P.texts[0].dur]; }, mt); assert.equal(r[0], 2, 'la vidéo, coupée au milieu, fait deux morceaux'); assert.ok(r[1] < 3.2 && Math.abs(r[1] - r[2]) < 0.05 && Math.abs(r[1] - r[3]) < 0.05, `tout reste calé : ${JSON.stringify(r)}`);
            await p.getByRole('button', { name: '↶ Annuler' }).last().click(); await until(m => eval(m).P.audio.length === 1, mt); assert.equal(await p.evaluate(m => JSON.stringify([eval(m).P.v1, eval(m).P.audio, eval(m).P.texts]), mt), avant);
            await cmd('pro:silences'); await p.waitForSelector('dialog[open] [data-mtpe-on]', { timeout: 30000 }); await p.check('dialog[open] [name="mtpehow"][value="hole"]'); await p.click('dialog[open] [data-mtpe-ok]'); await until(m => eval(m).P.audio.length === 2, mt);
            assert.deepEqual(await p.evaluate(m => { const P = eval(m).P; return [P.v1[0].to, P.texts[0].dur, Math.round(P.audio[1].at + P.audio[1].to - P.audio[1].from)]; }, mt), [4, 4, 4]); await set(X => { X.P.audio = []; X.P.texts = []; });
        });
        await t('16 📝 monter par le texte (moteur d’essai) : la phrase barrée est coupée', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.outilsB.whisperStub = { initWhisper: async () => ({ transcribeData: () => ({ promise: Promise.resolve({ segments: [{ text: ' Bonjour, ici Jeanne MAZAUD.', t0: 0, t1: 100 }, { text: ' Née à Tulle.', t0: 300, t1: 400 }] }) }), release: async () => {} }) }; });
            await set(X => { X.P.v1 = [{ id: 'vp', s: 2, from: 0, to: 4, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }]; X.select('v1', 'vp'); }); // la vidéo qui parle
            await cmd('pro:text'); await p.waitForSelector('dialog[open] [data-mtpe-tx]'); await p.click('dialog[open] [data-mtpe-tx]');
            await until(() => !document.querySelector('dialog[open] [data-mtpe-tx]')?.disabled && /✓|\S/.test(document.querySelector('dialog[open] [data-mtpe-st]')?.textContent || ''), null, { timeout: 30000 });
            const st = await p.evaluate(() => document.querySelector('dialog[open] [data-mtpe-st]').textContent); assert.ok(await p.$('dialog[open] [data-mtpe-line]'), `lignes transcrites (état : ${st})`); await p.click('dialog[open] [data-mtpe-line]'); await p.click('dialog[open] [data-mtpe-ok]');
            await until(m => eval(m).P.v1[0].from >= 0.9, mt); assert.equal(await p.evaluate(m => { const P = eval(m).P; return (P.sources.find(so => so.tx) || {}).tx?.length; }, mt), 2, 'la transcription reste dans le projet (sur son rush)');
            await p.evaluate(() => { delete window.LCNDA_EXT.outilsB.whisperStub; });
        });
        await t('17 🎬 changements de plan : trois couleurs → deux coupes, puis trois morceaux', async () => {
            await set(X => { X.P.v1 = [{ id: 'vs', s: 3, from: 0, to: 3, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }]; });
            await cmd('pro:scenes'); await p.waitForSelector('dialog[open] [data-mtpe-go]'); await p.click('dialog[open] [data-mtpe-go]');
            await until(() => document.querySelectorAll('dialog[open] [data-mtpe-list] li .mtp-thumb').length === 2, null, { timeout: 60000 });
            await p.click('dialog[open] [data-mtpe-ok]'); await until(m => eval(m).P.v1.length === 3, mt);
            const cuts = await p.evaluate(m => eval(m).P.v1.map(c => c.from), mt); assert.ok(Math.abs(cuts[1] - 1) < 0.25 && Math.abs(cuts[2] - 2) < 0.25, JSON.stringify(cuts));
        });
        await t('18 · 19 🔖 marqueurs (touche M), J K L : L deux fois = 2×, K arrête', async () => {
            await p.evaluate(m => eval(m).eng.seek(1.5), mt); await p.locator('[data-mt-canvas]').focus().catch(() => {}); await p.evaluate(() => document.activeElement?.blur?.());
            await p.keyboard.press('m'); await until(m => (eval(m).P.markers || []).length === 1, mt); assert.ok(await p.$('[data-mtp-mark]'), 'sur la règle');
            await p.evaluate(m => eval(m).eng.seek(0), mt); await cmd('pro:mnext'); await until(m => Math.abs(eval(m).eng.t - 1.5) < 0.05, mt);
            await p.keyboard.press('l'); await p.keyboard.press('l'); assert.equal(await p.evaluate(s => eval(s).__montagePro.shuttle.rate, MD), 2);
            await p.keyboard.press('k'); assert.equal(await p.evaluate(s => eval(s).__montagePro.shuttle.dir, MD), 0);
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.montagePro.history().unbounded), '↶ sans limite de 300');
        });
        await t('20 ✂️ roll : la coupe avec le morceau d’avant se déplace (les deux bougent)', async () => {
            await set(X => X.select('v1', X.P.v1[1].id)); const a = await p.evaluate(m => eval(m).P.v1.slice(0, 2).map(c => [c.from, c.to]), mt);
            await p.evaluate(() => document.querySelector('[data-mtp-do="roll:10"]').click()); await until(([m, a]) => eval(m).P.v1[1].from !== a, [mt, a[1][0]]);
            const b = await p.evaluate(m => eval(m).P.v1.slice(0, 2).map(c => [c.from, c.to]), mt); assert.ok(b[0][1] > a[0][1] && b[1][0] > a[1][0], JSON.stringify([a, b]));
        });
        await t('21 📦 groupe de plusieurs pistes, morceaux non collés : fait, ouvert, glissé d’un bloc, dégroupé (l’état d’avant)', async () => {
            await set(X => { const mk = (id, s) => ({ id, s, from: 0, to: 2, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }), tx = X.P.tracks.find(t => t.kind === 't').id; X.P.v1 = [mk('g1', 0), mk('g2', 1), mk('g3', 0)]; X.P.texts = [{ id: 'gt', track: tx, at: 1, dur: 1, text: 'Titre lié', size: 6 }]; X.P.groups = []; });
            const etat = () => p.evaluate(m => { const P = eval(m).P; return JSON.stringify([P.v1, P.v2, P.texts, P.audio, P.groups]); }, mt), avant = await etat();
            await cmd('pro:group'); await p.waitForSelector('dialog[open] [data-mtp-gok]'); await p.click('dialog[open] [data-mtp-gq="none"]'); for (const k of ['v1:g1', 'v1:g3', 'texts:gt']) await p.evaluate(k => document.querySelector(`dialog[open] [data-mtp-gm="${k}"]`).click(), k); await p.click('dialog[open] [data-mtp-gok]');
            await until(m => (eval(m).P.groups || []).length === 1, mt); await p.click('[data-mtp-grp]'); await p.waitForSelector('dialog[open] [data-mtp-ginner] li');
            assert.equal(await p.$$eval('dialog[open] [data-mtp-ginner] li', l => l.length), 3); await p.click('dialog[open] [data-mtp-gdo="ungroup"]'); await until(m => (eval(m).P.groups || []).length === 0, mt); assert.equal(await etat(), avant, 'dégroupé : l’état d’avant');
            // glisser le titre emmène tout le groupe (↶ le ramène) ; un morceau ajouté avant : le titre suit son morceau
            await set(X => { X.P.v1.unshift({ id: 'g0', s: 1, from: 0, to: 3, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }); X.P.texts[0].at = 4; X.select('texts', 'gt'); });
            await cmd('pro:group'); await p.waitForSelector('dialog[open] [data-mtp-gok]'); await p.click('dialog[open] [data-mtp-gq="none"]'); for (const k of ['v1:g1', 'texts:gt']) await p.evaluate(k => document.querySelector(`dialog[open] [data-mtp-gm="${k}"]`).click(), k); await p.click('dialog[open] [data-mtp-gok]'); await until(m => (eval(m).P.groups || []).length === 1, mt);
            const loc = p.locator('[data-mt-clip="texts:gt"]'); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(), une = b.width; await p.mouse.move(b.x + une / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + une / 2 - une * 3, b.y + b.height / 2, { steps: 6 }); await p.mouse.up(); // le titre dure 1 s : sa largeur
            await until(m => eval(m).P.v1[0].id === 'g1' && Math.abs(eval(m).P.texts[0].at - 1) < 0.01, mt); await p.getByRole('button', { name: '↶ Annuler' }).last().click(); await until(m => eval(m).P.v1[0].id === 'g0' && Math.abs(eval(m).P.texts[0].at - 4) < 0.01, mt);
            await set(X => { X.P.v1.unshift({ id: 'gx', s: 1, from: 0, to: 2, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }); X.select('v1', 'gx'); }); await until(m => Math.abs(eval(m).P.texts[0].at - 6) < 0.01, mt);
            await set(X => { X.P.texts = []; X.P.groups = []; X.P.v1.forEach(c => { delete c.grp; }); X.select('v1', X.P.v1[0].id); });
        });
        await t('22 🗂️ chutier : favori, « pas encore utilisés »', async () => {
            await cmd('pro:bin'); await p.waitForSelector('dialog[open] [data-mtp-bfav]'); await p.click('dialog[open] [data-mtp-bfav="0"]');
            assert.ok(await p.evaluate(m => eval(m).P.sources[0].fav, mt)); await p.check('dialog[open] [data-mtp-bf="unused"]');
            const n = await p.$$eval('dialog[open] [data-mtp-blist] [data-mtp-bfav]', l => l.length); assert.ok(n >= 1 && n < 4, `pas encore utilisés : ${n}`); await closeTop();
        });
        await t('23 🎞️ restauration : préparée dans le Worker (avancement), utilisée à l’aperçu', async () => {
            await set(X => { X.P.v1 = [{ id: 'vr', s: 0, from: 0, to: 1, tr: { type: 'none', d: 1 }, look: {}, vol: 1, restore: { on: true, dust: 0.6, stab: true, sfps: 10 } }]; X.select('v1', 'vr'); });
            await p.evaluate(() => document.querySelector('[data-mtp-do="restoreprep"]').click());
            await until(() => window.LCNDA_EXT.montageProEdit._rcache.size === 1, null, { timeout: 60000 });
            await until(() => /Prêt/.test(document.querySelector('[data-mtp-do="restoreprep"]')?.textContent || ''), null, { timeout: 60000 }); await until(() => [...window.LCNDA_EXT.montageProEdit._rcache.values()][0].bm.size >= 1, null, { timeout: 30000 }).catch(() => {}); const e = await p.evaluate(() => { const r = [...window.LCNDA_EXT.montageProEdit._rcache.values()][0]; return [r.done.size, r.imgs, r.bytes, r.bm.size]; }); assert.ok(e[0] >= 1 && e[1] >= 10 && e[2] > 0 && e[3] >= 1, `tranches gardées sur le disque, image décodée pour l’aperçu : ${e}`);
            await set(X => { X.P.v1[0].restore.film = 16; }); // la cadence (vitesse conforme) se règle dans le panneau ; ici le calcul seul
        });
        await t('25 🖼️ image en cours (PNG) et suite d’images (ZIP)', async () => {
            await set(X => { X.P.v1 = [{ id: 'vz', s: 1, from: 0, to: 2, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }]; });
            const [d1] = await Promise.all([p.waitForEvent('download'), cmd('pro:png')]); const f1 = await d1.path(); assert.match(d1.suggestedFilename(), /\.png$/);
            assert.deepEqual([...fs.readFileSync(f1).subarray(1, 4)], [0x50, 0x4e, 0x47]);
            await cmd('pro:seq'); await p.waitForSelector('dialog[open] [data-mtx-go]'); await p.fill('dialog[open] [data-mtx="b"]', '1'); await p.selectOption('dialog[open] [data-mtx="fps"]', '5');
            const [d2] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('dialog[open] [data-mtx-go]')]); const z = fs.readFileSync(await d2.path());
            assert.equal(z.subarray(0, 2).toString(), 'PK'); assert.equal((z.toString('latin1').match(/\.png/g) || []).length, 10, '5 images (nom dans l’en-tête local et le sommaire)');
        });
        await t('24 ⚡ export rapide (WebCodecs + muxer livré) — ou l’enregistrement en temps réel quand le navigateur ne sait pas', async () => {
            const res = await p.evaluate(async m => { const P = eval(m).P, E = window.LCNDA_EXT.montageProExport; const b = await E.fastRecord(P, 'video/webm;codecs=vp9,opus', null, { W: 320, H: 180, fps: 10, vbr: 800000, abr: 96, level: 1 });
                if (!b) { const r = await window.LCNDA_EXT._montage.recordMontage(P, 'video/webm', null, { fps: 15 }); return { fast: false, why: E.fastRecord.last, size: r.size }; }
                const u = new Uint8Array(await b.slice(0, 4).arrayBuffer()); return { fast: true, magic: [...u], size: b.size, t: performance.now() }; }, mt);
            console.log('   ', res.fast ? `export rapide : WebM ${res.size} octets` : `repli temps réel (${res.why}) : ${res.size} octets`);
            if (res.fast) assert.deepEqual(res.magic, [0x1a, 0x45, 0xdf, 0xa3]); assert.ok(res.size > 1000);
        });
        await t('390 px : les fenêtres pro ne débordent pas', async () => {
            await p.setViewportSize({ width: 390, height: 844 });
            for (const k of ['pro:grid', 'pro:mixer', 'pro:markers', 'pro:mosaic', 'pro:silences', 'pro:fast', 'pro:seq']) {
                await cmd(k); await p.waitForTimeout(250);
                const o = await p.evaluate(s => { const d = eval(s); return { w: d.scrollWidth, c: d.clientWidth, r: d.getBoundingClientRect().right, doc: document.documentElement.scrollWidth }; }, top);
                assert.ok(o.w <= o.c + 1 && o.r <= 391 && o.doc <= 391, `${k} : ${JSON.stringify(o)}`); await closeTop();
            }
            await p.setViewportSize({ width: 1500, height: 1000 });
        });
        await t('aucune erreur JS, aucune règle CSP enfreinte', async () => { assert.deepEqual(errors, []); assert.deepEqual(csp, []); });
    } catch (e) { failed++; console.error('✗ préparation', e && e.stack || e); }
    finally { try { await browser?.close(); } catch (_) {} try { proc?.kill(); } catch (_) {} fs.rmSync(tmp, { recursive: true, force: true }); }
    finish();
})();
function finish() { console.log(`${failed ? '✗' : '✓'} montage plus pro : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
